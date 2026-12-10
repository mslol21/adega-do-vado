import { lazy, Suspense } from 'react';
import { Routes, Route, Navigate, useLocation } from 'react-router-dom';
import { Landing } from './pages/Landing';
import { PWAInstallPrompt } from './components/PWAInstallPrompt';
import { ErrorBoundary } from './components/ErrorBoundary';
import { ScrollToTop } from './components/ScrollToTop';
import { PageSkeleton, CatalogSkeleton } from './components/PageSkeleton';

const StoreProviders = lazy(() =>
  import('./components/StoreProviders').then(module => ({ default: module.StoreProviders }))
);
const StoreView = lazy(() =>
  import('./pages/StoreView').then(module => ({ default: module.StoreView }))
);
const AdminLogin = lazy(() =>
  import('./pages/AdminLogin').then(module => ({ default: module.AdminLogin }))
);
const AdminPanel = lazy(() =>
  import('./pages/AdminPanel').then(module => ({ default: module.AdminPanel }))
);
const LayoutOperacao = lazy(() =>
  import('./pages/operacao/Layout').then(module => ({ default: module.LayoutOperacao }))
);
const Dashboard = lazy(() =>
  import('./pages/operacao/Dashboard').then(module => ({ default: module.Dashboard }))
);
const Atendimento = lazy(() =>
  import('./pages/operacao/Atendimento').then(module => ({ default: module.Atendimento }))
);
const Recebimento = lazy(() =>
  import('./pages/operacao/Recebimento').then(module => ({ default: module.Recebimento }))
);
const Preparacao = lazy(() =>
  import('./pages/operacao/Preparacao').then(module => ({ default: module.Preparacao }))
);
const Separacao = lazy(() =>
  import('./pages/operacao/Separacao').then(module => ({ default: module.Separacao }))
);
const Prontos = lazy(() =>
  import('./pages/operacao/Prontos').then(module => ({ default: module.Prontos }))
);
const Entregas = lazy(() =>
  import('./pages/operacao/Entregas').then(module => ({ default: module.Entregas }))
);
const NotFound = lazy(() =>
  import('./pages/NotFound').then(module => ({ default: module.NotFound }))
);

function App() {
  const { pathname } = useLocation();

  return (
    <ErrorBoundary resetKey={pathname}>
      <ScrollToTop />
      <Suspense fallback={<PageSkeleton />}>
        <Routes>
          <Route path="/" element={<Landing />} />

          <Route
            path="/tabacaria"
            element={
              <Suspense fallback={<CatalogSkeleton />}>
                <StoreProviders storeKey="tabacaria" skeletonVariant="catalog">
                  <StoreView />
                </StoreProviders>
              </Suspense>
            }
          />
          <Route
            path="/adega"
            element={
              <Suspense fallback={<CatalogSkeleton />}>
                <StoreProviders storeKey="adega" skeletonVariant="catalog">
                  <StoreView />
                </StoreProviders>
              </Suspense>
            }
          />

          <Route
            path="/operacao/tabacaria"
            element={
              <StoreProviders storeKey="tabacaria" enableOrderSync skeletonVariant="page">
                <LayoutOperacao />
              </StoreProviders>
            }
          >
            <Route index element={<Dashboard />} />
            <Route path="atendimento" element={<Atendimento />} />
            <Route path="recebimento" element={<Recebimento />} />
            <Route path="preparacao" element={<Preparacao />} />
            <Route path="separacao" element={<Separacao />} />
            <Route path="prontos" element={<Prontos />} />
            <Route path="entregas" element={<Entregas />} />
          </Route>

          <Route
            path="/operacao/adega"
            element={
              <StoreProviders storeKey="adega" enableOrderSync skeletonVariant="page">
                <LayoutOperacao />
              </StoreProviders>
            }
          >
            <Route index element={<Dashboard />} />
            <Route path="atendimento" element={<Atendimento />} />
            <Route path="recebimento" element={<Recebimento />} />
            <Route path="preparacao" element={<Preparacao />} />
            <Route path="separacao" element={<Separacao />} />
            <Route path="prontos" element={<Prontos />} />
            <Route path="entregas" element={<Entregas />} />
          </Route>

          <Route
            path="/admin/tabacaria"
            element={
              <StoreProviders storeKey="tabacaria" enableOrderSync skeletonVariant="page">
                <AdminPanel />
              </StoreProviders>
            }
          />
          <Route
            path="/admin/adega"
            element={
              <StoreProviders storeKey="adega" enableOrderSync skeletonVariant="page">
                <AdminPanel />
              </StoreProviders>
            }
          />
          <Route path="/admin" element={<AdminLogin />} />
          <Route path="/login" element={<Navigate to="/admin" replace />} />
          <Route path="*" element={<NotFound />} />
        </Routes>
      </Suspense>

      {/* Banner / Prompt de Instalação do App (PWA) */}
      <PWAInstallPrompt />
    </ErrorBoundary>
  );
}

export default App;
