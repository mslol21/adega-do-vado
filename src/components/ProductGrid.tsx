import React, { useState, useMemo, useRef, useEffect, useCallback, useDeferredValue } from 'react';
import { ProductCard } from './ProductCard';
import { useData } from '../context/useData';
import { useStore } from '../context/useStore';
import { ChevronLeft, ChevronRight, ArrowRight } from 'lucide-react';
import type { Product } from '../types';
import { isCategoryMatch } from '../utils/categoryMatch';

interface ProductGridProps {
  searchQuery?: string;
  onAddItem?: (name: string) => void;
}

const CategoryRow = React.memo(({ title, products, onAdd, onSeeMore, isPromo = false }: {
  title: string;
  products: Product[];
  onAdd?: (name: string) => void;
  onSeeMore?: () => void;
  isPromo?: boolean;
}) => {
  const { theme } = useStore();
  const scrollRef = useRef<HTMLDivElement>(null);

  const scroll = useCallback((dir: number) => {
    if (scrollRef.current) {
      scrollRef.current.scrollBy({ left: dir * 300, behavior: 'smooth' });
    }
  }, []);

  if (products.length === 0) return null;

  return (
    <div className="mb-12 relative group">
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4 mb-6 px-1">
        <div className="flex items-center gap-2">
          <span className="w-6 h-1 rounded-full" style={{ background: isPromo ? '#EF4444' : theme.accent }} />
          <h3 className="text-xl sm:text-2xl font-serif font-bold" style={{ color: isPromo ? '#fff' : theme.accent }}>{title}</h3>
        </div>

        <div className="flex items-center gap-4 self-end sm:self-auto">
          {onSeeMore && (
            <button
              type="button"
              onClick={onSeeMore}
              className="text-[10px] sm:text-xs font-bold uppercase tracking-widest flex items-center gap-1.5 px-3 py-1.5 rounded-full border transition-colors hover:bg-white/5"
              style={{ color: theme.accent, borderColor: `${theme.accent}30` }}
            >
              Ver Todos <ArrowRight size={14} />
            </button>
          )}
          <div className="hidden sm:flex gap-2">
            <button
              type="button"
              aria-label={`Rolar ${title} para a esquerda`}
              onClick={() => scroll(-1)}
              className="p-2 rounded-full border transition-colors hover:bg-white/10 active:scale-95"
              style={{ borderColor: `${theme.accent}30`, color: theme.accent }}
            >
              <ChevronLeft size={16} />
            </button>
            <button
              type="button"
              aria-label={`Rolar ${title} para a direita`}
              onClick={() => scroll(1)}
              className="p-2 rounded-full border transition-colors hover:bg-white/10 active:scale-95"
              style={{ borderColor: `${theme.accent}30`, color: theme.accent }}
            >
              <ChevronRight size={16} />
            </button>
          </div>
        </div>
      </div>

      <div
        ref={scrollRef}
        className="grid grid-flow-col auto-cols-[calc(50%-6px)] sm:auto-cols-[calc(33.333%-16px)] md:auto-cols-[calc(33.333%-21px)] lg:auto-cols-[calc(25%-24px)] gap-3 sm:gap-6 md:gap-8 overflow-x-auto pb-4 snap-x snap-mandatory scrollbar-none"
      >
        {products.map(product => (
          <div key={product.id} className="snap-start relative h-full">
            <ProductCard product={product} onAdd={onAdd} isPromo={isPromo} />
          </div>
        ))}
      </div>
    </div>
  );
});
CategoryRow.displayName = 'CategoryRow';

export const ProductGrid: React.FC<ProductGridProps> = React.memo(({ searchQuery = '', onAddItem }) => {
  const { products, categories } = useData();
  const { theme } = useStore();

  const [selectedCategory, setSelectedCategory] = useState<string | null>(null);
  const [selectedSubcategory, setSelectedSubcategory] = useState('Todos');
  const scrollTimerRef = useRef<ReturnType<typeof setTimeout> | null>(null);

  useEffect(() => {
    return () => {
      if (scrollTimerRef.current) clearTimeout(scrollTimerRef.current);
    };
  }, []);

  const deferredSearchQuery = useDeferredValue(searchQuery);
  const activeCategory = useMemo(
    () => categories.find(c => c.id === selectedCategory),
    [categories, selectedCategory]
  );

  const promoProducts = useMemo(() =>
    products.filter(p => p.promotionalPrice && p.promotionalPrice > 0 && p.isActive !== false),
  [products]);

  const filteredProducts = useMemo(() => {
    const query = deferredSearchQuery.toLowerCase().trim();

    return products.filter(p => {
      const active = p.isActive !== false;

      // If there's a search query, search across everything
      if (query) {
        const nameMatch = p.name.toLowerCase().includes(query);
        const descMatch = p.description?.toLowerCase().includes(query);
        const catMatch = p.category?.toLowerCase().includes(query);
        return active && (nameMatch || descMatch || catMatch);
      }

      // Normal navigation
      if (!selectedCategory) return active;

      const catMatch = isCategoryMatch(p.category, selectedCategory, activeCategory?.name);
      const subMatch =
        selectedSubcategory === 'Todos' ||
        selectedSubcategory === 'Monte seu Kit' ||
        p.subcategory === selectedSubcategory;

      return active && catMatch && subMatch;
    });
  }, [products, selectedCategory, selectedSubcategory, deferredSearchQuery, activeCategory]);

  const handleSelectCategory = useCallback((id: string | null) => {
    setSelectedCategory(id);
    setSelectedSubcategory('Todos');

    if (scrollTimerRef.current) clearTimeout(scrollTimerRef.current);
    scrollTimerRef.current = setTimeout(() => {
      const el = document.getElementById('catalog');
      if (el) {
        const y = el.getBoundingClientRect().top + window.scrollY - 80;
        window.scrollTo({ top: y, behavior: 'smooth' });
      }
    }, 10);
  }, []);

  const isSearching = deferredSearchQuery.trim().length > 0;

  // Se está na tela inicial sem busca, mostramos as fileiras. Caso contrário, mostramos a grade de resultados/categoria.
  const isHomeView = !isSearching && !selectedCategory;

  // Track uncategorized or unmatched products in home view to guarantee no product is ever omitted
  const { categoryGroups, otherProducts, totalHomeProducts } = useMemo(() => {
    const matchedIds = new Set<string>();
    const groups = categories.map(category => {
      const catProducts = products.filter(p => {
        const match = isCategoryMatch(p.category, category.id, category.name) && p.isActive !== false;
        if (match) matchedIds.add(p.id);
        return match;
      });
      return { category, products: catProducts };
    });

    const others = products.filter(p => !matchedIds.has(p.id) && p.isActive !== false);
    const total = groups.reduce((acc, g) => acc + g.products.length, 0) + others.length;

    return { categoryGroups: groups, otherProducts: others, totalHomeProducts: total };
  }, [categories, products]);

  const allActiveProducts = useMemo(() => products.filter(p => p.isActive !== false), [products]);

  return (
    <section id="catalog" className="py-12 md:py-20 px-4 min-h-screen" style={{ backgroundColor: theme.bgPrimary }}>
      <div className="max-w-7xl mx-auto">

        {/* ── Header ─────────────────────────────────── */}
        {!isHomeView && (
          <div className="flex items-center justify-between mb-10">
            <div>
              <h2 className="text-3xl md:text-4xl font-serif font-bold" style={{ color: theme.accent }}>
                {isSearching ? 'Resultados da Busca' : (activeCategory?.name || 'Categoria')}
              </h2>
              <p className="mt-2 text-sm" style={{ color: theme.textMuted }}>
                {isSearching
                  ? `${filteredProducts.length} produto${filteredProducts.length !== 1 ? 's' : ''} encontrado${filteredProducts.length !== 1 ? 's' : ''} para "${deferredSearchQuery}"`
                  : `${filteredProducts.length} itens disponíveis nesta categoria`}
              </p>
            </div>
            {selectedCategory && (
              <button
                type="button"
                onClick={() => handleSelectCategory(null)}
                className="text-[10px] md:text-xs font-black uppercase tracking-widest px-4 py-2 md:px-5 md:py-2.5 rounded-full border transition-colors hover:bg-white/5"
                style={{ color: theme.textMuted, borderColor: `${theme.accent}20` }}
              >
                Voltar
              </button>
            )}
          </div>
        )}

        {/* ── HOME VIEW (CAROUSEL ROWS) ────────────── */}
        {isHomeView && (
          <div className="space-y-4">
            {promoProducts.length > 0 && (
              <CategoryRow
                title="Ofertas Especiais"
                products={promoProducts}
                onAdd={onAddItem}
                isPromo={true}
              />
            )}

            {categoryGroups.map(({ category, products: catProducts }) => (
              <CategoryRow
                key={category.id}
                title={category.name}
                products={catProducts}
                onAdd={onAddItem}
                onSeeMore={() => handleSelectCategory(category.id)}
              />
            ))}

            {otherProducts.length > 0 && (
              <CategoryRow
                title="Mais Opções"
                products={otherProducts}
                onAdd={onAddItem}
              />
            )}

            {/* If categories have 0 matched products but products exist, render grid fallback */}
            {totalHomeProducts === 0 && allActiveProducts.length > 0 && (
              <div className="space-y-6">
                <div className="flex items-center gap-2 mb-6">
                  <span className="w-6 h-1 rounded-full" style={{ background: theme.accent }} />
                  <h3 className="text-xl sm:text-2xl font-serif font-bold" style={{ color: theme.accent }}>
                    Todos os Produtos
                  </h3>
                </div>
                <div className="grid grid-cols-2 lg:grid-cols-3 xl:grid-cols-4 gap-3 sm:gap-6 md:gap-8">
                  {allActiveProducts.map(product => (
                    <div key={product.id} className="h-full">
                      <ProductCard product={product} onAdd={onAddItem} />
                    </div>
                  ))}
                </div>
              </div>
            )}
          </div>
        )}

        {/* ── CATEGORY VIEW OR SEARCH RESULTS (GRID) ── */}
        {!isHomeView && (
          <div>
            {/* Subcategory pills - only if category is explicitly selected */}
            {selectedCategory && !isSearching && activeCategory?.subcategories && activeCategory.subcategories.length > 1 && (
              <div className="flex flex-wrap gap-2 mb-8">
                {activeCategory.subcategories.map(sub => (
                  <button
                    key={sub}
                    type="button"
                    onClick={() => setSelectedSubcategory(sub)}
                    className="px-4 py-2 rounded-full text-xs font-bold border transition-colors"
                    style={selectedSubcategory === sub
                      ? { background: theme.gradientAccent, color: theme.bgPrimary, borderColor: 'transparent' }
                      : { background: 'transparent', color: theme.textMuted, borderColor: `${theme.accent}20` }
                    }
                  >
                    {sub}
                  </button>
                ))}
              </div>
            )}

            {/* Products Grid */}
            <div className="grid grid-cols-2 lg:grid-cols-3 xl:grid-cols-4 gap-3 sm:gap-6 md:gap-8">
              {filteredProducts.map(product => (
                <div key={product.id} className="h-full">
                  <ProductCard product={product} onAdd={onAddItem} />
                </div>
              ))}
            </div>

            {filteredProducts.length === 0 && (
              <div className="text-center py-24 border rounded-3xl" style={{ borderColor: `${theme.accent}15`, background: 'rgba(0,0,0,0.2)' }}>
                <p className="text-lg font-serif italic" style={{ color: `${theme.accent}40` }}>
                  Nenhum produto encontrado.
                </p>
              </div>
            )}
          </div>
        )}

      </div>
    </section>
  );
});
ProductGrid.displayName = 'ProductGrid';

