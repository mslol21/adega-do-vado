import React, { useState, useRef } from 'react';
import { ShoppingCart, Search, X } from 'lucide-react';
import { useCart } from '../context/useCart';
import { useStore } from '../context/useStore';

interface NavbarProps {
  onCartClick: () => void;
  searchQuery: string;
  onSearchChange: (query: string) => void;
}

export const Navbar: React.FC<NavbarProps> = React.memo(({ onCartClick, searchQuery, onSearchChange }) => {
  const { totalItems } = useCart();
  const store = useStore();
  const { theme } = store;
  const [isSearchExpanded, setIsSearchExpanded] = useState(false);
  const inputRef = useRef<HTMLInputElement>(null);

  const handleExpandMobileSearch = () => {
    setIsSearchExpanded(true);
    requestAnimationFrame(() => inputRef.current?.focus());
  };

  return (
    <nav
      aria-label="Barra de navegação da loja"
      className="fixed top-0 left-0 right-0 z-40 border-b"
      style={{
        background: `${theme.bgPrimary}EE`,
        backdropFilter: 'blur(12px)',
        WebkitBackdropFilter: 'blur(12px)',
        borderColor: `${theme.accent}15`,
      }}
    >
      <div className="max-w-7xl mx-auto px-4 h-16 flex items-center justify-between gap-4">
        {/* Logo & Name - Hidden when search is expanded on mobile */}
        <div className={`flex items-center gap-4 ${isSearchExpanded ? 'hidden md:flex' : 'flex'}`}>
          <img
            src={store.logo || '/logo.png'}
            alt={store.name}
            width={40}
            height={40}
            decoding="async"
            className="h-10 w-10 object-contain"
          />
          <div className="flex flex-col">
            <span
              className="font-serif font-bold text-base md:text-lg leading-none uppercase tracking-wider"
              style={{ color: theme.accent }}
            >
              {store.name}
            </span>
            <span
              className="text-[8px] uppercase tracking-[0.2em] font-medium"
              style={{ color: `${theme.accent}60` }}
            >
              {store.slogan}
            </span>
          </div>
        </div>

        {/* Search Bar */}
        <div className={`flex-grow max-w-md flex items-center ${isSearchExpanded ? 'w-full' : 'w-10 md:w-full'}`}>
          <div className="relative w-full flex items-center">
            <div
              className={`absolute left-3 transition-colors pointer-events-none ${searchQuery ? 'text-accent' : 'text-white/30'}`}
              style={{ color: searchQuery ? theme.accent : undefined }}
            >
              <Search size={18} aria-hidden="true" />
            </div>
            <input
              ref={inputRef}
              type="search"
              aria-label="Buscar produtos"
              placeholder="Buscar produtos..."
              value={searchQuery}
              onChange={(e) => onSearchChange(e.target.value)}
              onFocus={() => setIsSearchExpanded(true)}
              onBlur={() => !searchQuery && setIsSearchExpanded(false)}
              className={`w-full bg-white/5 border rounded-2xl py-2 pl-10 pr-10 text-sm outline-none transition-colors focus:bg-white/10 ${isSearchExpanded ? 'opacity-100' : 'opacity-0 md:opacity-100 pointer-events-none md:pointer-events-auto'}`}
              style={{
                borderColor: isSearchExpanded ? `${theme.accent}40` : 'transparent',
                color: '#fff'
              }}
            />
            {(searchQuery || isSearchExpanded) && (
              <button
                type="button"
                aria-label={searchQuery ? 'Limpar busca' : 'Fechar busca'}
                onMouseDown={(e) => e.preventDefault()}
                onClick={() => {
                  onSearchChange('');
                  setIsSearchExpanded(false);
                  inputRef.current?.blur();
                }}
                className="absolute right-3 text-white/40 hover:text-white transition-colors"
              >
                <X size={16} />
              </button>
            )}

            {/* Mobile Search Toggle */}
            {!isSearchExpanded && (
              <button
                type="button"
                aria-label="Abrir busca de produtos"
                onClick={handleExpandMobileSearch}
                className="md:hidden p-2 text-white/60 hover:text-white transition-colors"
              >
                <Search size={24} />
              </button>
            )}
          </div>
        </div>

        {/* Actions - Hidden when search is expanded on mobile */}
        <div className={`flex items-center gap-2 ${isSearchExpanded ? 'hidden md:flex' : 'flex'}`}>
          <button
            type="button"
            onClick={onCartClick}
            aria-label={`Abrir carrinho (${totalItems} ${totalItems === 1 ? 'item' : 'itens'})`}
            className="relative p-2 rounded-full transition-colors hover:bg-white/10"
            style={{ color: theme.accent }}
          >
            <ShoppingCart size={24} />
            {totalItems > 0 && (
              <span
                className="absolute top-0 right-0 text-[10px] font-bold w-5 h-5 flex items-center justify-center rounded-full border-2"
                style={{
                  background: theme.gradientAccent,
                  color: theme.bgPrimary,
                  borderColor: theme.bgPrimary,
                }}
              >
                {totalItems}
              </span>
            )}
          </button>
        </div>
      </div>
    </nav>
  );
});
Navbar.displayName = 'Navbar';
