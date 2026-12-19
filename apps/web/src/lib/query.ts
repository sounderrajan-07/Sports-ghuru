import { QueryClient } from '@tanstack/react-query';

/**
 * Single shared cache for all server data.
 * - Deduplicates identical GETs (ticker + home + score centre all ask for
 *   /scores/live and /news/breaking — previously each polled independently).
 * - TanStack Query pauses interval refetching while the tab is hidden by
 *   default (refetchIntervalInBackground: false), which saves battery/data
 *   for scorers with the screen off.
 */
export const queryClient = new QueryClient({
  defaultOptions: {
    queries: {
      staleTime: 30_000,
      gcTime: 5 * 60_000,
      refetchOnWindowFocus: false,
      retry: 1,
    },
  },
});

/** True when the document is currently visible to the user. */
export const isDocumentVisible = () =>
  typeof document === 'undefined' || document.visibilityState === 'visible';
