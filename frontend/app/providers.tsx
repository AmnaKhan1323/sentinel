'use client';

import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import { useEffect, useState } from 'react';
import { wakeBackend } from '@/lib/api';

export default function Providers({ children }: { children: React.ReactNode }) {
  const [queryClient] = useState(
    () =>
      new QueryClient({
        defaultOptions: {
          queries: {
            refetchOnWindowFocus: false,
            retry: 3,
            retryDelay: (attempt) => Math.min(2000 * 2 ** attempt, 15000),
            staleTime: 5000,
          },
        },
      })
  );

  // Prefetch /health immediately so a sleeping free-tier backend starts
  // waking in parallel with first paint instead of after it.
  useEffect(() => {
    void wakeBackend();
  }, []);

  return <QueryClientProvider client={queryClient}>{children}</QueryClientProvider>;
}
