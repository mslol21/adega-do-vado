import { DataContext } from './useData';
import React, { useState, useEffect, useCallback } from 'react';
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

const CACHE_VERSION = 'v2';
const MAX_CACHED_INLINE_IMAGE_LEN = 32_000;
const productsCacheKey = (storeId: string) => `vado_cached_products_${CACHE_VERSION}_${storeId}`;
const categoriesCacheKey = (storeId: string) => `vado_cached_categories_${CACHE_VERSION}_${storeId}`;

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

export const DataProvider: React.FC<DataProviderProps> = ({ children, storeConfig }) => {
  const [products, setProducts] = useState<Product[]>(() => readInitialProducts(storeConfig));
  const [categories, setCategories] = useState<Category[]>(() => readInitialCategories(storeConfig));
  const [globalOptions, setGlobalOptions] = useState<GlobalOption[]>([]);
  const [settings, setSettings] = useState<ShopSettings>({
    name: storeConfig.name,
    whatsapp: storeConfig.whatsapp,
    niche: storeConfig.niche,
    instagram: storeConfig.instagram,
    tiktok: storeConfig.tiktok,
    slogan: storeConfig.slogan,
    storeCep: storeConfig.storeCep,
    deliveryFeePerKm: storeConfig.deliveryFeePerKm,
    deliveryBaseFee: storeConfig.deliveryBaseFee,
  });
  const [loading, setLoading] = useState(false);
  const [loadError, setLoadError] = useState<string | null>(null);
  const [productsLoaded, setProductsLoaded] = useState(() => {
    if (isOfflineMode) return true;
    return readInitialProducts(storeConfig).length > 0;
  });

  const fetchData = useCallback(() => {
    if (isOfflineMode) return Promise.resolve();
    return Promise.all([
      catalogPages<RawDbProduct>(
        (from, to, signal) => supabase.from('products').select('*').eq('store_id', storeConfig.id).order('id').range(from, to).abortSignal(signal),
        25,
        (partialRows) => {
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
        }
      ),
      catalogQuery<ShopSettings>(signal => supabase.from('settings').select('*').eq('store_id', storeConfig.id).abortSignal(signal).maybeSingle()),
      catalogQuery<Category[]>(signal => supabase.from('categories').select('*').eq('store_id', storeConfig.id).order('name').abortSignal(signal)),
      catalogQuery<RawDbGlobalOption[]>(signal => supabase.from('global_options').select('*').order('name').abortSignal(signal)),
    ]).then(([
      { data: productsData, error: productsError },
      { data: settingsData, error: settingsError },
      { data: catData, error: categoriesError },
      { data: optData, error: optionsError },
    ]) => {
      const failures = [
        ['produtos', productsError], ['categorias', categoriesError],
        ['configurações', settingsError], ['opções', optionsError],
      ].filter(([, error]) => error);
      failures.forEach(([resource, error]) => console.error(`Erro ao carregar ${resource}:`, error));
      setLoadError(failures.length
        ? `Não foi possível atualizar: ${failures.map(([name]) => name).join(', ')}. Os dados anteriores, quando disponíveis, foram mantidos. Tente novamente.`
        : null);

      if (!productsError) {
        if (productsData && productsData.length > 0) {
          const mappedProducts: Product[] = productsData.map(mapRawProduct);
          setProducts(mappedProducts);
          try {
            localStorage.setItem(productsCacheKey(storeConfig.id), JSON.stringify(stripHeavyBase64ForCache(mappedProducts)));
          } catch {
            // Quota do localStorage indisponível; segue em memória
          }
        } else if (storeConfig.products && storeConfig.products.length > 0) {
          setProducts(sanitizeCachedProducts(storeConfig.products));
        }
        setProductsLoaded(true);
      }

      if (!settingsError && settingsData) setSettings(settingsData);

      if (!categoriesError) {
        if (catData && catData.length > 0) {
          const sanitizedCats = sanitizeCachedCategories(catData);
          setCategories(sanitizedCats);
          try {
            localStorage.setItem(categoriesCacheKey(storeConfig.id), JSON.stringify(sanitizedCats));
          } catch {
            // Ignora falha de escrita em localStorage
          }
        } else if (storeConfig.categories && storeConfig.categories.length > 0) {
          setCategories(sanitizeCachedCategories(storeConfig.categories));
        }
      }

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
        setGlobalOptions(mappedOptions);
      }
    }).catch(error => {
      console.warn('⚠️ Erro ao consultar dados no Neon (ativando contingência local):', error);
      const fallbackProducts = sanitizeCachedProducts(storeConfig.products || []);
      const fallbackCategories = sanitizeCachedCategories(storeConfig.categories || []);
      setProducts(prev => (prev && prev.length > 0 ? prev : fallbackProducts));
      setCategories(prev => (prev && prev.length > 0 ? prev : fallbackCategories));

      const hasAnyProduct = fallbackProducts.length > 0 || readInitialProducts(storeConfig).length > 0;
      if (!hasAnyProduct) {
        setLoadError('Não foi possível carregar os produtos. Verifique sua conexão.');
      }
    }).finally(() => setLoading(false));
  }, [storeConfig]);

  useEffect(() => { void fetchData(); }, [fetchData]);

  const addProduct = async (product: Omit<Product, 'id'>) => {
    if (isOfflineMode) {
      const newProduct = { ...product, id: Math.random().toString(36).substr(2, 9) } as Product;
      setProducts([newProduct, ...products]);
      return;
    }

    // Garante existência da categoria no Neon para evitar violação de chave estrangeira (23503)
    if (product.category) {
      const cat =
        categories.find(c => c.id === product.category) ||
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
    await fetchData();
  };

  const updateProduct = async (product: Product) => {
    if (isOfflineMode) {
      setProducts(products.map(p => p.id === product.id ? product : p));
      return;
    }

    if (product.category) {
      const cat =
        categories.find(c => c.id === product.category) ||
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
    await fetchData();
  };

  const deleteProduct = async (id: string) => {
    if (isOfflineMode) {
      setProducts(products.filter(p => p.id !== id));
      return;
    }
    const { error } = await supabase.from('products').delete().eq('id', id);
    if (error) throw error;
    await fetchData();
  };

  const updateSettings = async (newSettings: ShopSettings) => {
    if (isOfflineMode) {
      setSettings(newSettings);
      return;
    }
    const { error } = await supabase
      .from('settings')
      .upsert({ store_id: storeConfig.id, ...newSettings });
    if (error) throw error;
    setSettings(newSettings);
  };

  const fileToBase64 = (file: File): Promise<string> => {
    return new Promise((resolve, reject) => {
      const reader = new FileReader();
      reader.readAsDataURL(file);
      reader.onload = () => resolve(reader.result as string);
      reader.onerror = error => reject(error);
    });
  };

  const uploadFile = async (file: File) => {
    if (isOfflineMode) {
      return await fileToBase64(file);
    }
    if (file.size > 3 * 1024 * 1024) throw new Error('A imagem precisa ter no máximo 3 MB.');
    const { data: { session }, error: authError } = await supabase.auth.getSession();
    if (authError || !session?.access_token) throw new Error('Faça login como administrador para enviar imagens.');
    const form = new FormData();
    form.append('file', file);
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
  };

  const addCategory = async (category: Partial<Category>) => {
    const newId = category.name?.toLowerCase().replace(/\s+/g, '-').replace(/[^a-z0-9-]/g, '') || Math.random().toString(36).substr(2, 9);
    if (isOfflineMode) {
      setCategories([...categories, { id: newId, name: category.name || '', image: category.image || '', subcategories: category.subcategories || ['Todos'] }]);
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
    if (data) setCategories([...categories, data[0]]);
  };

  const updateCategory = async (category: Category) => {
    if (isOfflineMode) {
      setCategories(categories.map(c => c.id === category.id ? category : c));
      return;
    }
    const { error } = await supabase.from('categories').update({
      name: category.name,
      image: category.image,
      subcategories: category.subcategories
    }).eq('id', category.id);
    if (error) console.error(error);
    setCategories(categories.map(c => c.id === category.id ? category : c));
  };

  const deleteCategory = async (id: string) => {
    if (isOfflineMode) {
      setCategories(categories.filter(c => c.id !== id));
      return;
    }
    const { error } = await supabase.from('categories').delete().eq('id', id);
    if (error) console.error(error);
    setCategories(categories.filter(c => c.id !== id));
  };

  const addGlobalOption = async (option: Partial<GlobalOption>) => {
    if (isOfflineMode) {
      setGlobalOptions([...globalOptions, { ...option, id: Math.random().toString(36).substr(2, 9) } as GlobalOption]);
      return;
    }
    const { categoryIds, ...fields } = option;
    const dbOption = { ...fields, category_ids: categoryIds };
    const { data, error } = await supabase.from('global_options').insert([dbOption]).select();
    if (error) console.error(error);
    if (data) {
      const mapped = { ...data[0], categoryIds: data[0].category_ids };
      setGlobalOptions([...globalOptions, mapped]);
    }
  };

  const updateGlobalOption = async (option: GlobalOption) => {
    if (isOfflineMode) {
      setGlobalOptions(globalOptions.map(o => o.id === option.id ? option : o));
      return;
    }
    const { categoryIds, ...fields } = option;
    const dbOption = { ...fields, category_ids: categoryIds };
    const { error } = await supabase.from('global_options').update(dbOption).eq('id', option.id);
    if (error) console.error(error);
    setGlobalOptions(globalOptions.map(o => o.id === option.id ? option : o));
  };

  const deleteGlobalOption = async (id: string) => {
    if (isOfflineMode) {
      setGlobalOptions(globalOptions.filter(o => o.id !== id));
      return;
    }
    const { error } = await supabase.from('global_options').delete().eq('id', id);
    if (error) console.error(error);
    setGlobalOptions(globalOptions.filter(o => o.id !== id));
  };

  const applyStockSnapshot = useCallback((stock: { id: string; stock_quantity: number }[]) => {
    setProducts(prev => prev.map(p => {
      const updated = stock.find(item => item.id === p.id);
      return updated ? { ...p, stockQuantity: updated.stock_quantity } : p;
    }));
  }, []);

  return (
    <DataContext.Provider value={{
      products, settings, loading, categories, globalOptions,
      addProduct, updateProduct, deleteProduct, updateSettings, uploadFile,
      addCategory, updateCategory, deleteCategory,
      addGlobalOption, updateGlobalOption, deleteGlobalOption, applyStockSnapshot
    }}>
      {loadError && products.length === 0 && (
        <div role="alert" className="bg-red-950 text-white p-4">
          {loadError} <button type="button" onClick={() => void fetchData()} className="underline">Tentar novamente</button>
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
