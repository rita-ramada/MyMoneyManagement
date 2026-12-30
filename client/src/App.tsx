import { Skeleton } from '@mantine/core';
import { lazy, Suspense } from 'react';
import { Route, Routes } from 'react-router-dom';
import NotFound from './pages/NotFound';
import { ImportDraftProvider } from './pages/import/ImportDraft';
import { AppLayout } from './ui/AppLayout';
import { PageErrorBoundary } from './ui/PageErrorBoundary';

// Loaded when first opened, so only pages with charts bring in the chart library.
const Home = lazy(() => import('./pages/Home'));
const Import = lazy(() => import('./pages/Import'));
const Investments = lazy(() => import('./pages/Investments'));
const NetWorth = lazy(() => import('./pages/NetWorth'));
const Settings = lazy(() => import('./pages/Settings'));
const Spending = lazy(() => import('./pages/Spending'));
const Transactions = lazy(() => import('./pages/Transactions'));

export default function App() {
  return (
    <ImportDraftProvider>
      <AppLayout>
        <PageErrorBoundary>
          <Suspense fallback={<Skeleton height={320} radius="lg" />}>
            <Routes>
              <Route path="/" element={<Home />} />
              <Route path="/spending" element={<Spending />} />
              <Route path="/transactions" element={<Transactions />} />
              <Route path="/import" element={<Import />} />
              <Route path="/investments" element={<Investments />} />
              <Route path="/net-worth" element={<NetWorth />} />
              <Route path="/settings" element={<Settings />} />
              <Route path="*" element={<NotFound />} />
            </Routes>
          </Suspense>
        </PageErrorBoundary>
      </AppLayout>
    </ImportDraftProvider>
  );
}
