import React, { lazy, Suspense, useState, useRef, useMemo, useCallback } from 'react';
import { Plus, ChevronLeft, ChevronRight, Sparkles } from 'lucide-react';
import type { Product } from '../types';
import { useCart } from '../context/useCart';
import { useStore } from '../context/useStore';
import { getProductFlavors } from '../utils/flavors';
import { IMAGE_PLACEHOLDER_SVG, handleImageError, sanitizeImageUrl, sanitizeImageList } from '../utils/imageFallback';

const ProductFlavorModal = lazy(() =>
  import('./ProductFlavorModal').then(module => ({ default: module.ProductFlavorModal }))
);

interface ProductCardProps {
  product: Product;
  onAdd?: (productName: string) => void;
  isPromo?: boolean;
}

export const ProductCard: React.FC<ProductCardProps> = React.memo(({ product, onAdd, isPromo }) => {
  const { addToCart } = useCart();
  const { theme } = useStore();

  const flavorOptions = useMemo(() => getProductFlavors(product), [product]);
  const [isFlavorModalOpen, setIsFlavorModalOpen] = useState(false);

  const [imgIndex, setImgIndex] = useState(0);
  const [sliderInteracted, setSliderInteracted] = useState(false);
  const scrollRef = useRef<HTMLDivElement>(null);

  const safeMainImage = useMemo(() => sanitizeImageUrl(product.image), [product.image]);
  const allImages = useMemo(
    () => [safeMainImage, ...sanitizeImageList(product.images)].filter(Boolean),
    [safeMainImage, product.images]
  );

  const scrollToIndex = useCallback((index: number, e?: React.MouseEvent) => {
    e?.stopPropagation();
    setSliderInteracted(true);
    setImgIndex(index);
    if (scrollRef.current) {
      scrollRef.current.scrollTo({ left: index * scrollRef.current.offsetWidth, behavior: 'smooth' });
    }
  }, []);

  const handleCardClick = useCallback(() => {
    if (product.stockQuantity === 0) return;
    if (flavorOptions.length > 0) {
      setIsFlavorModalOpen(true);
    }
  }, [product.stockQuantity, flavorOptions.length]);

  const handleAdd = useCallback((e: React.MouseEvent) => {
    e.stopPropagation();
    if (product.stockQuantity === 0) return;

    if (flavorOptions.length > 0) {
      setIsFlavorModalOpen(true);
      return;
    }

    addToCart(product, 1);
    onAdd?.(product.name);
  }, [product, flavorOptions.length, addToCart, onAdd]);

  const handleCloseFlavorModal = useCallback(() => setIsFlavorModalOpen(false), []);
  const handleConfirmFlavor = useCallback(() => onAdd?.(product.name), [onAdd, product.name]);

  return (
    <>
      <div
        onClick={handleCardClick}
        className={`neon-card product-card-contain group relative flex flex-col rounded-2xl sm:rounded-3xl overflow-hidden border transition-transform duration-300 h-full hover:-translate-y-1.5 cursor-pointer ${
          isPromo ? 'promo-glow' : ''
        }`}
        style={{
          backgroundColor: theme.bgSecondary,
          borderColor: isPromo ? theme.accent : `${theme.accent}15`,
          boxShadow: isPromo ? `0 0 25px ${theme.accent}40` : '0 10px 30px -15px rgba(0,0,0,0.5)',
        }}
      >
        {/* Shimmer effect for promo */}
        {isPromo && (
          <div className="absolute inset-0 z-20 pointer-events-none opacity-0 group-hover:opacity-100 transition-opacity duration-500 overflow-hidden rounded-2xl sm:rounded-3xl">
            <div className="absolute inset-0 bg-gradient-to-r from-transparent via-white to-transparent opacity-20 transform -skew-x-12 translate-x-[-150%] group-hover:animate-shimmer" style={{ width: '50%' }} />
          </div>
        )}

        {/* Imagem do Produto */}
        <div className="aspect-square overflow-hidden relative group/slider">
          {allImages.length > 1 ? (
            <>
              <div
                ref={scrollRef}
                className="flex w-full h-full overflow-x-auto snap-x snap-mandatory scrollbar-none"
                onPointerEnter={() => setSliderInteracted(true)}
                onTouchStart={() => setSliderInteracted(true)}
                onScroll={(e) => {
                  if (!sliderInteracted) setSliderInteracted(true);
                  const scrollLeft = (e.target as HTMLDivElement).scrollLeft;
                  const width = (e.target as HTMLDivElement).offsetWidth;
                  if (width > 0) setImgIndex(Math.round(scrollLeft / width));
                }}
              >
                {allImages.map((img, i) => {
                  const shouldLoad = i === 0 || sliderInteracted || Math.abs(i - imgIndex) <= 1 && sliderInteracted;
                  return (
                    <div key={i} className="w-full h-full flex-shrink-0 snap-center relative">
                      {shouldLoad ? (
                        <img
                          src={img || IMAGE_PLACEHOLDER_SVG}
                          width={400}
                          height={400}
                          loading="lazy"
                          decoding="async"
                          alt={`${product.name} - ${i + 1}`}
                          className="w-full h-full object-cover"
                          onError={handleImageError}
                        />
                      ) : (
                        <div className="w-full h-full bg-black/20" aria-hidden="true" />
                      )}
                    </div>
                  );
                })}
              </div>
              {/* Dots */}
              <div className="absolute bottom-1 left-0 right-0 flex justify-center gap-0.5 z-10">
                {allImages.map((_, i) => (
                  <button
                    key={i}
                    type="button"
                    aria-label={`Ver imagem ${i + 1}`}
                    onClick={(e) => scrollToIndex(i, e)}
                    className="p-2 flex items-center justify-center cursor-pointer"
                  >
                    <span
                      className={`block w-2 h-2 rounded-full transition-transform ${i === imgIndex ? 'bg-white scale-125' : 'bg-white/60'}`}
                    />
                  </button>
                ))}
              </div>
              {/* Arrows (Desktop hover only) */}
              <button
                type="button"
                aria-label="Imagem anterior"
                onClick={(e) => scrollToIndex(Math.max(0, imgIndex - 1), e)}
                className={`absolute left-1 sm:left-2 top-1/2 -translate-y-1/2 p-1 rounded-full bg-black/70 text-white opacity-0 group-hover/slider:opacity-100 transition-opacity z-10 ${imgIndex === 0 ? 'hidden' : ''}`}
              >
                <ChevronLeft size={16} />
              </button>
              <button
                type="button"
                aria-label="Próxima imagem"
                onClick={(e) => scrollToIndex(Math.min(allImages.length - 1, imgIndex + 1), e)}
                className={`absolute right-1 sm:right-2 top-1/2 -translate-y-1/2 p-1 rounded-full bg-black/70 text-white opacity-0 group-hover/slider:opacity-100 transition-opacity z-10 ${imgIndex === allImages.length - 1 ? 'hidden' : ''}`}
              >
                <ChevronRight size={16} />
              </button>
            </>
          ) : (
            <img
              src={safeMainImage || IMAGE_PLACEHOLDER_SVG}
              width={400}
              height={400}
              loading="lazy"
              decoding="async"
              alt={product.name}
              className="w-full h-full object-cover transition-transform duration-500 group-hover:scale-105"
              onError={handleImageError}
            />
          )}

          <div
            className="absolute inset-0 opacity-0 group-hover:opacity-100 transition-opacity duration-300 pointer-events-none"
            style={{ background: `linear-gradient(to top, ${theme.bgPrimary}CC, transparent)` }}
          />

          {/* Badges de Categoria / Oferta / Esgotado */}
          <div className="absolute top-2 left-2 sm:top-3 sm:left-3 flex flex-col gap-1 sm:gap-2 pointer-events-none">
            {product.subcategory && (
              <span
                className="px-2 py-1 rounded-full text-[10px] font-black uppercase tracking-widest self-start"
                style={{ background: `${theme.bgPrimary}D9`, color: theme.accent, border: `1px solid ${theme.accent}30` }}
              >
                {product.subcategory}
              </span>
            )}
            {product.stockQuantity === 0 && (
              <span
                className="px-2 py-1 rounded-full text-[10px] font-black uppercase tracking-widest self-start bg-red-600/90 text-white"
              >
                Esgotado
              </span>
            )}
            {product.promotionalPrice && Number(product.promotionalPrice) > 0 && product.stockQuantity !== 0 && (
              <span
                className="px-2 py-1 rounded-full text-[10px] font-black uppercase tracking-widest self-start"
                style={{ background: '#EF4444', color: '#fff', border: '1px solid #DC2626' }}
              >
                Oferta
              </span>
            )}
          </div>
        </div>

        {/* Informações */}
        <div className="p-3 sm:p-5 space-y-2 sm:space-y-3 flex-1 flex flex-col justify-between">
          <div>
            <h3 className="font-serif font-bold text-sm sm:text-lg leading-tight line-clamp-1 group-hover:text-amber-400 transition-colors" style={{ color: '#fff' }}>
              {product.name}
            </h3>
            <p className="text-[10px] sm:text-xs mt-1 line-clamp-2" style={{ color: theme.textMuted }}>
              {product.description}
            </p>

            {/* Badge de Sabores Disponíveis */}
            {flavorOptions.length > 0 && (
              <div
                className="mt-2 flex items-center gap-1.5 px-2 py-1 rounded-lg w-fit transition-transform group-hover:scale-105"
                style={{ background: `${theme.accent}15`, border: `1px solid ${theme.accent}30`, color: theme.accent }}
              >
                <Sparkles size={12} />
                <span className="text-[9px] sm:text-[10px] font-bold">
                  {flavorOptions.length} {flavorOptions.length === 1 ? 'Sabor disponível' : 'Sabores disponíveis'}
                </span>
              </div>
            )}
          </div>

          <div className="flex items-center justify-between pt-1 sm:pt-2">
            <div className="flex flex-col">
              <span className="text-[8px] sm:text-[10px] uppercase font-bold tracking-widest" style={{ color: theme.textMuted }}>Unidade</span>
              {product.promotionalPrice && Number(product.promotionalPrice) > 0 ? (
                <div className="flex flex-col">
                  <span className="text-[10px] sm:text-xs line-through" style={{ color: theme.textMuted }}>
                    R$ {Number(product.price).toFixed(2)}
                  </span>
                  <span className="text-base sm:text-xl font-bold" style={{ color: '#EF4444' }}>
                    R$ {Number(product.promotionalPrice).toFixed(2)}
                  </span>
                </div>
              ) : (
                <span className="text-base sm:text-xl font-bold" style={{ color: theme.accent }}>
                  R$ {Number(product.price).toFixed(2)}
                </span>
              )}
              {product.wholesalePrice && Number(product.wholesalePrice) > 0 && (
                <span className="text-[8px] sm:text-[10px] font-black leading-tight mt-0.5" style={{ color: theme.accentLight }}>
                  Atacado: R$ {Number(product.wholesalePrice).toFixed(2)} <br className="sm:hidden" />({product.wholesaleMinQuantity || 1}+ un)
                </span>
              )}
            </div>

            <button
              type="button"
              onClick={handleAdd}
              disabled={product.stockQuantity === 0}
              aria-label={flavorOptions.length > 0 ? `Escolher sabor de ${product.name}` : `Adicionar ${product.name} ao carrinho`}
              title={flavorOptions.length > 0 ? 'Escolher Sabor' : 'Adicionar ao Carrinho'}
              className={`neon-cta h-9 sm:h-12 rounded-xl sm:rounded-2xl flex items-center justify-center transition-transform shadow-lg cursor-pointer ${
                flavorOptions.length > 0 ? 'px-3 sm:px-4 gap-1.5' : 'w-9 sm:w-12'
              } ${
                product.stockQuantity === 0
                  ? 'opacity-20 cursor-not-allowed scale-90'
                  : 'hover:scale-105 active:scale-95'
              }`}
              style={{
                background: product.stockQuantity === 0 ? '#444' : theme.gradientAccent,
                color: product.stockQuantity === 0 ? '#888' : theme.bgPrimary,
                boxShadow: product.stockQuantity === 0 ? 'none' : theme.shadowAccent
              }}
            >
              {flavorOptions.length > 0 ? (
                <>
                  <span className="text-[10px] sm:text-xs font-black uppercase tracking-wider hidden sm:inline">
                    Escolher
                  </span>
                  <Plus size={18} strokeWidth={3} />
                </>
              ) : (
                <Plus size={22} strokeWidth={2.5} />
              )}
            </button>
          </div>
        </div>

        {/* Borda de Destaque no Hover */}
        <div
          className="absolute inset-0 pointer-events-none border-2 border-transparent group-hover:border-accent/30 rounded-2xl sm:rounded-3xl transition-colors duration-300"
          style={{ borderColor: `${theme.accent}25` }}
        />
      </div>

      {/* Modal de Seleção de Sabor (carregado sob demanda) */}
      {isFlavorModalOpen && flavorOptions.length > 0 && (
        <Suspense fallback={null}>
          <ProductFlavorModal
            product={product}
            isOpen={isFlavorModalOpen}
            onClose={handleCloseFlavorModal}
            onConfirm={handleConfirmFlavor}
          />
        </Suspense>
      )}
    </>
  );
});
ProductCard.displayName = 'ProductCard';
