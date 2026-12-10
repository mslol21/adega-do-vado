import React, { useEffect, useState } from 'react';
import { StoreProvider } from '../context/StoreContext';
import { AuthProvider } from '../context/AuthContext';
import { DataProvider } from '../context/DataContext';
import { OrderProvider } from '../context/OrderContext';
import { CartProvider } from '../context/CartContext';
import { CatalogSkeleton, PageSkeleton } from './PageSkeleton';
import type { StoreConfig } from '../types/store';

type StoreKey = 'adega' | 'tabacaria';

// Cache em memória dos módulos de configuração carregados sob demanda
const loadedConfigs = new Map<StoreKey, StoreConfig>();

async function loadStoreConfig(storeKey: StoreKey): Promise<StoreConfig> {
  const cached = loadedConfigs.get(storeKey);
  if (cached) return cached;
  if (storeKey === 'adega') {
    const mod = await import('../data/adega');
    loadedConfigs.set('adega', mod.ADEGA_CONFIG);
    return mod.ADEGA_CONFIG;
  }
  const mod = await import('../data/tabacaria');
  loadedConfigs.set('tabacaria', mod.TABACARIA_CONFIG);
  return mod.TABACARIA_CONFIG;
}

interface StoreProvidersProps {
  storeKey: StoreKey;
  enableOrderSync?: boolean;
  skeletonVariant?: 'catalog' | 'page';
  children: React.ReactNode;
}

export const StoreProviders: React.FC<StoreProvidersProps> = ({
  storeKey,
  enableOrderSync = false,
  skeletonVariant = 'catalog',
  children,
}) => {
  const [loadedState, setLoadedState] = useState<{
    key: StoreKey;
    config: StoreConfig | null;
    error: string | null;
  }>(() => ({
    key: storeKey,
    config: loadedConfigs.get(storeKey) ?? null,
    error: null,
  }));

  const activeConfig = loadedState.key === storeKey
    ? loadedState.config
    : (loadedConfigs.get(storeKey) ?? null);
  const loadError = loadedState.key === storeKey ? loadedState.error : null;

  useEffect(() => {
    if (loadedConfigs.has(storeKey)) return;

    let cancelled = false;
    loadStoreConfig(storeKey)
      .then((resolved) => {
        if (!cancelled) {
          setLoadedState({ key: storeKey, config: resolved, error: null });
        }
      })
      .catch((err) => {
        if (!cancelled) {
          console.error(`Falha ao carregar configuração da loja ${storeKey}:`, err);
          setLoadedState({
            key: storeKey,
            config: null,
            error: 'Não foi possível carregar os dados desta loja. Verifique sua conexão e tente novamente.',
          });
        }
      });

    return () => {
      cancelled = true;
    };
  }, [storeKey]);

  if (loadError) {
    return (
      <div role="alert" className="min-h-screen flex items-center justify-center p-6 bg-[#080508] text-white text-center">
        <div className="max-w-md space-y-4">
          <p className="text-sm text-red-300">{loadError}</p>
          <button
            type="button"
            onClick={() => window.location.reload()}
            className="px-5 py-2.5 rounded-xl font-bold text-sm text-black"
            style={{ background: 'linear-gradient(135deg, #F2BC1B, #FFD700)' }}
          >
            Recarregar
          </button>
        </div>
      </div>
    );
  }

  if (!activeConfig) {
    return skeletonVariant === 'catalog'
      ? <CatalogSkeleton />
      : <PageSkeleton label="Carregando ambiente..." />;
  }

  return (
    <StoreProvider config={activeConfig}>
      <AuthProvider storeId={activeConfig.id}>
        <DataProvider key={activeConfig.id} storeConfig={activeConfig}>
          <OrderProvider key={activeConfig.id} storeId={activeConfig.id} enableSync={enableOrderSync}>
            <CartProvider key={activeConfig.id}>
              {children}
            </CartProvider>
          </OrderProvider>
        </DataProvider>
      </AuthProvider>
    </StoreProvider>
  );
};
