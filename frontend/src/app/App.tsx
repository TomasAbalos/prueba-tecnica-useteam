import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import { lazy, Suspense } from 'react';
import { BrowserRouter, Navigate, Route, Routes } from 'react-router-dom';
import { IncidentDetailPage } from '../features/incidents/pages/IncidentDetailPage';
import { IncidentsBoardPage } from '../features/incidents/pages/IncidentsBoardPage';
import { ApiError } from '../shared/api/httpClient';
import { Layout } from './Layout';

const VoiceAgentPage = lazy(() =>
  import('../features/voice-agent/pages/VoiceAgentPage').then((m) => ({
    default: m.VoiceAgentPage,
  })),
);

const queryClient = new QueryClient({
  defaultOptions: {
    queries: {
      retry: (failureCount, error) => {
        if (
          error instanceof ApiError &&
          error.statusCode >= 400 &&
          error.statusCode < 500
        ) {
          return false;
        }
        return failureCount < 1;
      },
      refetchOnWindowFocus: false,
    },
  },
});

function RouteFallback() {
  return (
    <div className="flex h-64 items-center justify-center text-sm text-slate-400">
      Cargando módulo...
    </div>
  );
}

export function App() {
  return (
    <QueryClientProvider client={queryClient}>
      <BrowserRouter>
        <Routes>
          <Route element={<Layout />}>
            <Route path="/" element={<Navigate to="/incidencias" replace />} />
            <Route path="/incidencias" element={<IncidentsBoardPage />} />
            <Route path="/incidencias/:id" element={<IncidentDetailPage />} />
            <Route
              path="/agents"
              element={
                <Suspense fallback={<RouteFallback />}>
                  <VoiceAgentPage />
                </Suspense>
              }
            />
            <Route path="*" element={<Navigate to="/incidencias" replace />} />
          </Route>
        </Routes>
      </BrowserRouter>
    </QueryClientProvider>
  );
}
