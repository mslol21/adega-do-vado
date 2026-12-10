import { DataContext } from './useData';
import React, { useState, useEffect, useCallback, useMemo, useRef } from 'react';
import type { Product, Category, GlobalOption, ShopSettings, Variation, CustomizationList } from '../types';
import { supabase, isOfflineMode } from '../lib/supabase';
import type { StoreConfig } from '../types/store';
import { catalogQuery, catalogPages } from '../utils/catalogQuery';
import { sanitizeImageUrl, sanitizeImageList } from '../utils/imageFallback';

interface DataProviderProps {
  children: React.ReactNode;
  storeConfig: StoreConfig;
}

interface RawDbProduct {
  id: string;
  store_id?: string;
  name: string;
  description?: string | null;
  price?: number | string | null;
  image?: string | null;
  images?: unknown;
  category?: string | null;
  subcategory?: string | null;
  is_customizable?: boolean | null;
  is_active?: boolean | null;
  available_colors?: string | string[] | null;
  has_name_option?: boolean | null;
  name_price?: number | string | null;
  variations?: Variation[] | null;
  customization_lists?: CustomizationList[] | null;
  wholesale_price?: number | string | null;
  wholesale_min_quantity?: number | string | null;
  stock_quantity?: number | string | null;
  promotional_price?: number | string | null;
  barcode?: string | null;
}

interface RawDbGlobalOption {
  id: string;
  type: 'color' | 'assembly';
  name: string;
  price?: number;
  image?: string | null;
  category_ids?: string[] | null;
  group?: string;
}

interface StoreMemoryCacheEntry {
  fetchedAt: number;
  products: Product[];
  categories: Category[];
  settings: ShopSettings | null;
  globalOptions: GlobalOption[];
}

const CACHE_VERSION = 'v2';
const MAX_CACHED_INLINE_IMAGE_LEN = 32_000;
const MEMORY_CACHE_TTL_MS = 30_000;
const CATALOG_PAGE_SIZE = 100;
const productsCacheKey = (storeId: string) => `vado_cached_products_${CACHE_VERSION}_${storeId}`;
const categoriesCacheKey = (storeId: string) => `vado_cached_categories_${CACHE_VERSION}_${storeId}`;

// Cache curto em memória e deduplicação de requisições por loja durante a troca de rotas
const storeMemoryCache = new Map<string, StoreMemoryCacheEntry>();
const inFlightStoreFetches = new Map<string, Promise<void>>();

function isAbortError(error: unknown): boolean {
  return error instanceof DOMException && error.name === 'AbortError';
}

function mapRawProduct(p: RawDbProduct): Product {
  return {
    id: p.id,
    name: p.name,
    description: p.description ?? '',
    image: sanitizeImageUrl(p.image),
    images: sanitizeImageList(p.images),
    category: p.category ?? undefined,
    subcategory: p.subcategory ?? undefined,
    barcode: p.barcode ?? undefined,
    isCustomizable: p.is_customizable ?? false,
    isActive: p.is_active ?? true,
    flavors: p.available_colors ?? undefined,
    hasNameOption: p.has_name_option ?? false,
    namePrice: p.name_price !== null && p.name_price !== undefined ? parseFloat(String(p.name_price).replace(',', '.')) : undefined,
    variations: p.variations || [],
    customizationLists: p.customization_lists || [],
    price: p.price !== null && p.price !== undefined ? parseFloat(String(p.price).replace(',', '.')) : 0,
    wholesalePrice: p.wholesale_price !== null && p.wholesale_price !== undefined && p.wholesale_price !== '' ? parseFloat(String(p.wholesale_price).replace(',', '.')) : undefined,
    wholesaleMinQuantity: p.wholesale_min_quantity !== null && p.wholesale_min_quantity !== undefined && p.wholesale_min_quantity !== '' ? parseInt(String(p.wholesale_min_quantity), 10) : undefined,
    stockQuantity: p.stock_quantity !== null && p.stock_quantity !== undefined && p.stock_quantity !== '' ? parseInt(String(p.stock_quantity), 10) : 0,
    promotionalPrice: p.promotional_price !== null && p.promotional_price !== undefined && p.promotional_price !== '' ? parseFloat(String(p.promotional_price).replace(',', '.')) : undefined,
  };
}

/**
 * Prepara lista de produtos para cache no localStorage sem estourar o limite de 5 MB:
 * mantém 100% das URLs de storage e omite apenas strings Base64 gigantes (> 32 KB).
 */
function stripHeavyBase64ForCache(items: Product[]): Product[] {
  return items.map(p => ({
    ...p,
    image: p.image && p.image.startsWith('data:') && p.image.length > MAX_CACHED_INLINE_IMAGE_LEN ? '' : p.image,
    images: (p.images || []).filter(img => !(img.startsWith('data:') && img.length > MAX_CACHED_INLINE_IMAGE_LEN)),
  }));
}

function sanitizeCachedProducts(items: Product[]): Product[] {
  return items.map(p => ({
    ...p,
    image: sanitizeImageUrl(p.image),
    images: sanitizeImageList(p.images),
  }));
}

function sanitizeCachedCategories(items: Category[]): Category[] {
  return items.map(c => ({
    ...c,
    image: sanitizeImageUrl(c.image),
  }));
}

function readInitialProducts(storeConfig: StoreConfig): Product[] {
  const mem = storeMemoryCache.get(storeConfig.id);
  if (mem && mem.products.length > 0) {
    return mem.products;
  }
  try {
    // Limpa cache v1 legado que pode conter URLs mortas do antigo Supabase Storage
    localStorage.removeItem(`vado_cached_products_${storeConfig.id}`);
    const cached = localStorage.getItem(productsCacheKey(storeConfig.id));
    if (cached) {
      const parsed: unknown = JSON.parse(cached);
      if (Array.isArray(parsed) && parsed.length > 0) {
        return sanitizeCachedProducts(parsed as Product[]);
      }
    }
  } catch {
    // Ignora falha de leitura de localStorage em modo privado ou storage corrompido
  }
  return sanitizeCachedProducts(storeConfig.products || []);
}

function readInitialCategories(storeConfig: StoreConfig): Category[] {
  const mem = storeMemoryCache.get(storeConfig.id);
  if (mem && mem.categories.length > 0) {
    return mem.categories;
  }
  try {
    localStorage.removeItem(`vado_cached_categories_${storeConfig.id}`);
    const cached = localStorage.getItem(categoriesCacheKey(storeConfig.id));
    if (cached) {
      const parsed: unknown = JSON.parse(cached);
      if (Array.isArray(parsed) && parsed.length > 0) {
        return sanitizeCachedCategories(parsed as Category[]);
      }
    }
  } catch {
    // Ignora falha de leitura de localStorage
  }
  return sanitizeCachedCategories(storeConfig.categories || []);
}

function defaultSettingsFromConfig(storeConfig: StoreConfig): ShopSettings {
  return {
    name: storeConfig.name,
    whatsapp: storeConfig.whatsapp,
    niche: storeConfig.niche,
    instagram: storeConfig.instagram,
    tiktok: storeConfig.tiktok,
    slogan: storeConfig.slogan,
    storeCep: storeConfig.storeCep,
    deliveryFeePerKm: storeConfig.deliveryFeePerKm,
    deliveryBaseFee: storeConfig.deliveryBaseFee,
  };
}

export const DataProvider: React.FC<DataProviderProps> = ({ children, storeConfig }) => {
  const [products, setProducts] = useState<Product[]>(() => readInitialProducts(storeConfig));
  const [categories, setCategories] = useState<Category[]>(() => readInitialCategories(storeConfig));
  const [globalOptions, setGlobalOptions] = useState<GlobalOption[]>(() => storeMemoryCache.get(storeConfig.id)?.globalOptions ?? []);
  const [settings, setSettings] = useState<ShopSettings>(() => storeMemoryCache.get(storeConfig.id)?.settings ?? defaultSettingsFromConfig(storeConfig));
  const [loading, setLoading] = useState(false);
  const [loadError, setLoadError] = useState<string | null>(null);
  const [productsLoaded, setProductsLoaded] = useState(() => isOfflineMode || products.length > 0);

  const mountedRef = useRef(true);
  const categoriesRef = useRef(categories);
  const hasProductsRef = useRef(products.length > 0);
  useEffect(() => { categoriesRef.current = categories; }, [categories]);
  useEffect(() => { hasProductsRef.current = products.length > 0; }, [products]);

  useEffect(() => {
    mountedRef.current = true;
    return () => { mountedRef.current = false; };
  }, []);

  const fetchData = useCallback((options?: { force?: boolean; signal?: AbortSignal }) => {
    if (isOfflineMode) return Promise.resolve();
    const force = options?.force ?? false;
    const signal = options?.signal;
    const storeId = storeConfig.id;

    // Reaproveita cache recente em memória ao alternar entre rotas da mesma loja
    const cached = storeMemoryCache.get(storeId);
    if (!force && cached && Date.now() - cached.fetchedAt < MEMORY_CACHE_TTL_MS) {
      return Promise.resolve().then(() => {
        if (!mountedRef.current || signal?.aborted) return;
        if (cached.products.length > 0) setProducts(cached.products);
        if (cached.categories.length > 0) setCategories(cached.categories);
        if (cached.settings) setSettings(cached.settings);
        setGlobalOptions(cached.globalOptions);
        setProductsLoaded(true);
        setLoading(false);
      });
    }

    // Deduplica leituras simultâneas da mesma loja
    if (!force && inFlightStoreFetches.has(storeId)) {
      return inFlightStoreFetches.get(storeId)!.then(() => {
        const fresh = storeMemoryCache.get(storeId);
        if (fresh && mountedRef.current) {
          if (fresh.products.length > 0) setProducts(fresh.products);
          if (fresh.categories.length > 0) setCategories(fresh.categories);
          if (fresh.settings) setSettings(fresh.settings);
          setGlobalOptions(fresh.globalOptions);
          setProductsLoaded(true);
          setLoading(false);
        }
      });
    }

    const request = Promise.all([
      catalogPages<RawDbProduct>(
        (from, to, reqSignal) => supabase.from('products').select('*').eq('store_id', storeId).order('id').range(from, to).abortSignal(reqSignal),
        CATALOG_PAGE_SIZE,
        (partialRows) => {
          if (!mountedRef.current || signal?.aborted) return;
          const partialMapped = partialRows.map(mapRawProduct);
          setProducts(prev => {
            if (!prev.length) return partialMapped;
            const incomingById = new Map(partialMapped.map(item => [item.id, item]));
            const merged = prev.map(existing => incomingById.get(existing.id) ?? existing);
            const existingIds = new Set(prev.map(item => item.id));
            partialMapped.forEach(item => {
              if (!existingIds.has(item.id)) merged.push(item);
            });
            return merged;
          });
          setProductsLoaded(true);
        },
        signal
      ),
      catalogQuery<ShopSettings>(reqSignal => supabase.from('settings').select('*').eq('store_id', storeId).abortSignal(reqSignal).maybeSingle(), 15000, signal),
      catalogQuery<Category[]>(reqSignal => supabase.from('categories').select('*').eq('store_id', storeId).order('name').abortSignal(reqSignal), 15000, signal),
      catalogQuery<RawDbGlobalOption[]>(reqSignal => supabase.from('global_options').select('*').order('name').abortSignal(reqSignal), 15000, signal),
    ]).then(([
      { data: productsData, error: productsError },
      { data: settingsData, error: settingsError },
      { data: catData, error: categoriesError },
      { data: optData, error: optionsError },
    ]) => {
      if (!mountedRef.current || signal?.aborted) return;
      if ([productsError, settingsError, categoriesError, optionsError].some(isAbortError)) return;

      const failures = [
        ['produtos', productsError], ['categorias', categoriesError],
        ['configurações', settingsError], ['opções', optionsError],
      ].filter(([, error]) => error);
      failures.forEach(([resource, error]) => console.error(`Erro ao carregar ${resource}:`, error));
      setLoadError(failures.length
        ? `Não foi possível atualizar: ${failures.map(([name]) => name).join(', ')}. Os dados anteriores, quando disponíveis, foram mantidos. Tente novamente.`
        : null);

      let nextProducts: Product[] | null = null;
      if (!productsError) {
        if (productsData && productsData.length > 0) {
          const mappedProducts: Product[] = productsData.map(mapRawProduct);
          nextProducts = mappedProducts;
          setProducts(mappedProducts);
          try {
            localStorage.setItem(productsCacheKey(storeId), JSON.stringify(stripHeavyBase64ForCache(mappedProducts)));
          } catch {
            // Quota do localStorage indisponível; segue em memória
          }
        } else if (storeConfig.products && storeConfig.products.length > 0) {
          nextProducts = sanitizeCachedProducts(storeConfig.products);
          setProducts(nextProducts);
        }
        setProductsLoaded(true);
      }

      if (!settingsError && settingsData) setSettings(settingsData);

      let nextCategories: Category[] | null = null;
      if (!categoriesError) {
        if (catData && catData.length > 0) {
          const sanitizedCats = sanitizeCachedCategories(catData);
          nextCategories = sanitizedCats;
          setCategories(sanitizedCats);
          try {
            localStorage.setItem(categoriesCacheKey(storeId), JSON.stringify(sanitizedCats));
          } catch {
            // Ignora falha de escrita em localStorage
          }
        } else if (storeConfig.categories && storeConfig.categories.length > 0) {
          nextCategories = sanitizeCachedCategories(storeConfig.categories);
          setCategories(nextCategories);
        }
      }

      let nextOptions: GlobalOption[] | null = null;
      if (!optionsError) {
        const mappedOptions: GlobalOption[] = (optData || []).map(o => ({
          id: o.id,
          type: o.type,
          name: o.name,
          price: o.price,
          image: sanitizeImageUrl(o.image),
          group: o.group,
          categoryIds: o.category_ids || [],
        }));
        nextOptions = mappedOptions;
        setGlobalOptions(mappedOptions);
      }

      if (failures.length === 0) {
        const prevCache = storeMemoryCache.get(storeId);
        storeMemoryCache.set(storeId, {
          fetchedAt: Date.now(),
          products: nextProducts ?? prevCache?.products ?? [],
          categories: nextCategories ?? prevCache?.categories ?? [],
          settings: (!settingsError && settingsData) ? settingsData : (prevCache?.settings ?? null),
          globalOptions: nextOptions ?? prevCache?.globalOptions ?? [],
        });
      }
    }).catch(error => {
      if (!mountedRef.current || signal?.aborted || isAbortError(error)) return;
      console.warn('⚠️ Erro ao consultar dados no Neon (ativando contingência local):', error);
      const fallbackProducts = sanitizeCachedProducts(storeConfig.products || []);
      const fallbackCategories = sanitizeCachedCategories(storeConfig.categories || []);
      setProducts(prev => (prev && prev.length > 0 ? prev : fallbackProducts));
      setCategories(prev => (prev && prev.length > 0 ? prev : fallbackCategories));

      if (fallbackProducts.length === 0 && !hasProductsRef.current) {
        setLoadError('Não foi possível carregar os produtos. Verifique sua conexão.');
      }
    }).finally(() => {
      inFlightStoreFetches.delete(storeId);
      if (mountedRef.current) setLoading(false);
    });

    inFlightStoreFetches.set(storeId, request);
    return request;
  }, [storeConfig]);

  useEffect(() => {
    const controller = new AbortController();
    void fetchData({ signal: controller.signal });
    return () => {
      controller.abort();
    };
  }, [fetchData]);

  const addProduct = useCallback(async (product: Omit<Product, 'id'>) => {
    if (isOfflineMode) {
      const newProduct = { ...product, id: Math.random().toString(36).slice(2, 11) } as Product;
      setProducts(prev => [newProduct, ...prev]);
      return;
    }

    // Garante existência da categoria no Neon para evitar violação de chave estrangeira (23503)
    if (product.category) {
      const cat =
        categoriesRef.current.find(c => c.id === product.category) ||
        storeConfig.categories.find(c => c.id === product.category);

      if (cat) {
        const { error: catError } = await supabase.from('categories').upsert(
          {
            id: cat.id,
            name: cat.name,
            image: cat.image ?? '',
            subcategories: cat.subcategories || ['Todos'],
            store_id: storeConfig.id,
          },
          { onConflict: 'id' }
        );
        if (catError) {
          console.error('Erro ao sincronizar categoria antes do produto:', catError);
        }
      }
    }

    const { error } = await supabase.from('products').insert([{
      store_id: storeConfig.id,
      name: product.name,
      description: product.description,
      price: product.price,
      image: product.image,
      images: product.images || [],
      category: product.category,
      subcategory: product.subcategory,
      is_customizable: product.isCustomizable ?? false,
      is_active: product.isActive ?? true,
      available_colors: product.flavors ?? null,
      has_name_option: product.hasNameOption ?? false,
      variations: product.variations || [],
      customization_lists: product.customizationLists || [],
      name_price: product.namePrice ?? null,
      wholesale_price: product.wholesalePrice ?? null,
      wholesale_min_quantity: product.wholesaleMinQuantity ?? null,
      stock_quantity: product.stockQuantity ?? 0,
      promotional_price: product.promotionalPrice ?? null,
    }]).select();

    if (error) {
      const msg = `Código: ${error.code}\nMensagem: ${error.message}\nDetalhes: ${error.details ?? ''}\nDica: ${error.hint ?? ''}`;
      console.error('Erro detalhado do Neon (addProduct):', error);
      throw new Error(msg);
    }
    storeMemoryCache.delete(storeConfig.id);
    await fetchData({ force: true });
  }, [storeConfig, fetchData]);

  const updateProduct = useCallback(async (product: Product) => {
    if (isOfflineMode) {
      setProducts(prev => prev.map(p => p.id === product.id ? product : p));
      return;
    }

    if (product.category) {
      const cat =
        categoriesRef.current.find(c => c.id === product.category) ||
        storeConfig.categories.find(c => c.id === product.category);

      if (cat) {
        const { error: catError } = await supabase.from('categories').upsert(
          {
            id: cat.id,
            name: cat.name,
            image: cat.image ?? '',
            subcategories: cat.subcategories || ['Todos'],
            store_id: storeConfig.id,
          },
          { onConflict: 'id' }
        );
        if (catError) console.error('Erro ao sincronizar categoria antes de updateProduct:', catError);
      }
    }

    const { error } = await supabase.from('products').upsert({
      id: product.id,
      store_id: storeConfig.id,
      name: product.name,
      description: product.description,
      price: product.price,
      image: product.image,
      images: product.images || [],
      category: product.category,
      subcategory: product.subcategory,
      is_customizable: product.isCustomizable ?? false,
      is_active: product.isActive ?? true,
      available_colors: product.flavors ?? null,
      has_name_option: product.hasNameOption ?? false,
      variations: product.variations || [],
      customization_lists: product.customizationLists || [],
      name_price: product.namePrice ?? null,
      wholesale_price: product.wholesalePrice ?? null,
      wholesale_min_quantity: product.wholesaleMinQuantity ?? null,
      stock_quantity: product.stockQuantity ?? 0,
      promotional_price: product.promotionalPrice ?? null,
    });
    if (error) {
      const msg = `Código: ${error.code}\nMensagem: ${error.message}\nDetalhes: ${error.details ?? ''}\nDica: ${error.hint ?? ''}`;
      console.error('Erro detalhado do Neon (updateProduct):', error);
      throw new Error(msg);
    }
    storeMemoryCache.delete(storeConfig.id);
    await fetchData({ force: true });
  }, [storeConfig, fetchData]);

  const deleteProduct = useCallback(async (id: string) => {
    if (isOfflineMode) {
      setProducts(prev => prev.filter(p => p.id !== id));
      return;
    }
    const { error } = await supabase.from('products').delete().eq('id', id);
    if (error) throw error;
    storeMemoryCache.delete(storeConfig.id);
    await fetchData({ force: true });
  }, [storeConfig.id, fetchData]);

  const updateSettings = useCallback(async (newSettings: ShopSettings) => {
    if (isOfflineMode) {
      setSettings(newSettings);
      return;
    }
    const { error } = await supabase
      .from('settings')
      .upsert({ store_id: storeConfig.id, ...newSettings });
    if (error) throw error;
    storeMemoryCache.delete(storeConfig.id);
    setSettings(newSettings);
  }, [storeConfig.id]);

  const fileToBase64 = (file: File): Promise<string> => {
    return new Promise((resolve, reject) => {
      const reader = new FileReader();
      reader.readAsDataURL(file);
      reader.onload = () => resolve(reader.result as string);
      reader.onerror = error => reject(error);
    });
  };

  /**
   * Redimensiona e comprime imagens grandes no navegador (máx. 800px WebP) antes do upload,
   * evitando envio de fotos 4K (3–5 MB) para cards exibidos em 320–400px.
   */
  const optimizeImageBeforeUpload = async (file: File): Promise<File> => {
    if (!file.type.startsWith('image/') || file.size <= 90 * 1024) return file;
    const objectUrl = URL.createObjectURL(file);
    try {
      const img = await new Promise<HTMLImageElement>((resolve, reject) => {
        const el = new Image();
        el.onload = () => resolve(el);
        el.onerror = reject;
        el.src = objectUrl;
      });
      const maxDim = 800;
      const scale = Math.min(1, maxDim / Math.max(img.naturalWidth || 1, img.naturalHeight || 1));
      const width = Math.max(1, Math.round((img.naturalWidth || 1) * scale));
      const height = Math.max(1, Math.round((img.naturalHeight || 1) * scale));
      const canvas = document.createElement('canvas');
      canvas.width = width;
      canvas.height = height;
      const ctx = canvas.getContext('2d');
      if (!ctx) return file;
      ctx.drawImage(img, 0, 0, width, height);
      const blob = await new Promise<Blob | null>(resolve =>
        canvas.toBlob(resolve, 'image/webp', 0.82)
      );
      if (!blob || blob.size === 0 || blob.size >= file.size) return file;
      const baseName = file.name.replace(/\.[^.]+$/, '') || 'product';
      return new File([blob], `${baseName}.webp`, { type: 'image/webp' });
    } catch {
      return file;
    } finally {
      URL.revokeObjectURL(objectUrl);
    }
  };

  const uploadFile = useCallback(async (file: File) => {
    const preparedFile = await optimizeImageBeforeUpload(file);
    if (isOfflineMode) {
      return await fileToBase64(preparedFile);
    }
    if (preparedFile.size > 3 * 1024 * 1024) throw new Error('A imagem precisa ter no máximo 3 MB.');
    const { data: { session }, error: authError } = await supabase.auth.getSession();
    if (authError || !session?.access_token) throw new Error('Faça login como administrador para enviar imagens.');
    const form = new FormData();
    form.append('file', preparedFile);
    form.append('storeId', storeConfig.id);
    const response = await fetch('/api/upload', {
      method: 'POST',
      headers: { Authorization: `Bearer ${session.access_token}` },
      body: form,
      cache: 'no-store',
    });
    const result = await response.json() as { url?: string; error?: string };
    if (!response.ok || !result.url) throw new Error(result.error || 'Falha ao enviar a imagem ao Neon.');
    return result.url;
  }, [storeConfig.id]);

  const addCategory = useCallback(async (category: Partial<Category>) => {
    const newId = category.name?.toLowerCase().replace(/\s+/g, '-').replace(/[^a-z0-9-]/g, '') || Math.random().toString(36).slice(2, 11);
    if (isOfflineMode) {
      setCategories(prev => [...prev, { id: newId, name: category.name || '', image: category.image || '', subcategories: category.subcategories || ['Todos'] }]);
      return;
    }
    const { data, error } = await supabase
      .from('categories')
      .insert([{
        id: newId,
        name: category.name,
        image: category.image ?? '',
        subcategories: category.subcategories || ['Todos'],
        store_id: storeConfig.id
      }])
      .select();
    if (error) {
      const msg = `Código: ${error.code}\nMensagem: ${error.message}\nDetalhes: ${error.details ?? ''}`;
      console.error('Erro ao adicionar categoria:', error);
      throw new Error(msg);
    }
    storeMemoryCache.delete(storeConfig.id);
    if (data) setCategories(prev => [...prev, data[0]]);
  }, [storeConfig.id]);

  const updateCategory = useCallback(async (category: Category) => {
    if (isOfflineMode) {
      setCategories(prev => prev.map(c => c.id === category.id ? category : c));
      return;
    }
    const { error } = await supabase.from('categories').update({
      name: category.name,
      image: category.image,
      subcategories: category.subcategories
    }).eq('id', category.id);
    if (error) console.error(error);
    storeMemoryCache.delete(storeConfig.id);
    setCategories(prev => prev.map(c => c.id === category.id ? category : c));
  }, [storeConfig.id]);

  const deleteCategory = useCallback(async (id: string) => {
    if (isOfflineMode) {
      setCategories(prev => prev.filter(c => c.id !== id));
      return;
    }
    const { error } = await supabase.from('categories').delete().eq('id', id);
    if (error) console.error(error);
    storeMemoryCache.delete(storeConfig.id);
    setCategories(prev => prev.filter(c => c.id !== id));
  }, [storeConfig.id]);

  const addGlobalOption = useCallback(async (option: Partial<GlobalOption>) => {
    if (isOfflineMode) {
      setGlobalOptions(prev => [...prev, { ...option, id: Math.random().toString(36).slice(2, 11) } as GlobalOption]);
      return;
    }
    const { categoryIds, ...fields } = option;
    const dbOption = { ...fields, category_ids: categoryIds };
    const { data, error } = await supabase.from('global_options').insert([dbOption]).select();
    if (error) console.error(error);
    storeMemoryCache.delete(storeConfig.id);
    if (data) {
      const mapped = { ...data[0], categoryIds: data[0].category_ids };
      setGlobalOptions(prev => [...prev, mapped]);
    }
  }, [storeConfig.id]);

  const updateGlobalOption = useCallback(async (option: GlobalOption) => {
    if (isOfflineMode) {
      setGlobalOptions(prev => prev.map(o => o.id === option.id ? option : o));
      return;
    }
    const { categoryIds, ...fields } = option;
    const dbOption = { ...fields, category_ids: categoryIds };
    const { error } = await supabase.from('global_options').update(dbOption).eq('id', option.id);
    if (error) console.error(error);
    storeMemoryCache.delete(storeConfig.id);
    setGlobalOptions(prev => prev.map(o => o.id === option.id ? option : o));
  }, [storeConfig.id]);

  const deleteGlobalOption = useCallback(async (id: string) => {
    if (isOfflineMode) {
      setGlobalOptions(prev => prev.filter(o => o.id !== id));
      return;
    }
    const { error } = await supabase.from('global_options').delete().eq('id', id);
    if (error) console.error(error);
    storeMemoryCache.delete(storeConfig.id);
    setGlobalOptions(prev => prev.filter(o => o.id !== id));
  }, [storeConfig.id]);

  const applyStockSnapshot = useCallback((stock: { id: string; stock_quantity: number }[]) => {
    if (!stock.length) return;
    const stockMap = new Map(stock.map(item => [item.id, item.stock_quantity]));
    setProducts(prev => {
      const next = prev.map(p => {
        const updatedQty = stockMap.get(p.id);
        return updatedQty !== undefined ? { ...p, stockQuantity: updatedQty } : p;
      });
      const cached = storeMemoryCache.get(storeConfig.id);
      if (cached) {
        cached.products = next;
      }
      return next;
    });
  }, [storeConfig.id]);

  const contextValue = useMemo(() => ({
    products, settings, loading, categories, globalOptions,
    addProduct, updateProduct, deleteProduct, updateSettings, uploadFile,
    addCategory, updateCategory, deleteCategory,
    addGlobalOption, updateGlobalOption, deleteGlobalOption, applyStockSnapshot
  }), [
    products, settings, loading, categories, globalOptions,
    addProduct, updateProduct, deleteProduct, updateSettings, uploadFile,
    addCategory, updateCategory, deleteCategory,
    addGlobalOption, updateGlobalOption, deleteGlobalOption, applyStockSnapshot
  ]);

  return (
    <DataContext.Provider value={contextValue}>
      {loadError && products.length === 0 && (
        <div role="alert" className="bg-red-950 text-white p-4">
          {loadError} <button type="button" onClick={() => void fetchData({ force: true })} className="underline">Tentar novamente</button>
        </div>
      )}
      {!loading && !productsLoaded && products.length === 0 ? (
        <div role="status" className="p-8 text-center text-white">
          Catálogo indisponível no momento. Não foi possível consultar os produtos cadastrados.
        </div>
      ) : children}
    </DataContext.Provider>
  );
};
