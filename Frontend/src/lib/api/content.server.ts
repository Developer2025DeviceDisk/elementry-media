import 'server-only';
import { cache } from 'react';
import { env } from '@/config/env';
import type { StoreContent } from '@/types/content';
export const getStoreContent = cache(async (): Promise<StoreContent | null> => {
  if (!env.apiUrl) return null;
  const response = await fetch(`${env.apiUrl}/content?version=2`, {
    cache: 'no-store',
    signal: AbortSignal.timeout(10000),
  });
  if (response.status === 404) return null;
  if (!response.ok) throw new Error('Website content is unavailable');
  return response.json() as Promise<StoreContent>;
});
