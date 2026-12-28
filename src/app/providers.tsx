import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import { RouterProvider } from 'react-router-dom';
import { EcosystemToastProvider } from '@/features/teacher-ecosystem/components/EcosystemUiPrimitives';
import { router } from './router';

const queryClient = new QueryClient({
  defaultOptions: {
    queries: {
      staleTime: 60_000,
      retry: 1,
    },
  },
});

export function AppProviders() {
  return (
    <QueryClientProvider client={queryClient}>
      <EcosystemToastProvider>
        <RouterProvider router={router} />
      </EcosystemToastProvider>
    </QueryClientProvider>
  );
}
