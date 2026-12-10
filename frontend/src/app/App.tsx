import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import { BrowserRouter, Navigate, Route, Routes } from 'react-router-dom';
import { IncidentDetailPage } from '../features/incidents/pages/IncidentDetailPage';
import { IncidentsBoardPage } from '../features/incidents/pages/IncidentsBoardPage';
import { VoiceAgentPage } from '../features/voice-agent/pages/VoiceAgentPage';
import { Layout } from './Layout';

const queryClient = new QueryClient({
  defaultOptions: {
    queries: {
      retry: 1,
      refetchOnWindowFocus: false,
    },
  },
});

export function App() {
  return (
    <QueryClientProvider client={queryClient}>
      <BrowserRouter>
        <Routes>
          <Route element={<Layout />}>
            <Route path="/" element={<Navigate to="/incidencias" replace />} />
            <Route path="/incidencias" element={<IncidentsBoardPage />} />
            <Route path="/incidencias/:id" element={<IncidentDetailPage />} />
            <Route path="/agents" element={<VoiceAgentPage />} />
            <Route path="*" element={<Navigate to="/incidencias" replace />} />
          </Route>
        </Routes>
      </BrowserRouter>
    </QueryClientProvider>
  );
}
