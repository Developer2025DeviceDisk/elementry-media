'use client';
import { createContext, useContext, useEffect } from 'react';
import { usePathname, useRouter } from 'next/navigation';
import { useAppDispatch } from '@/store/hooks';
import { baseApi } from '@/store/api/baseApi';
import type { StoreContent } from '@/types/content';
const ContentContext = createContext<StoreContent | null>(null);
export const useStoreContent = () => useContext(ContentContext);
export function ContentProvider({
  content,
  children,
}: {
  content: StoreContent | null;
  children: React.ReactNode;
}) {
  const router = useRouter();
  const pathname = usePathname();
  const dispatch = useAppDispatch();
  useEffect(() => {
    const baseline = JSON.stringify(content);
    let pending = false;
    const controller = new AbortController();
    async function check() {
      if (document.hidden || pending) return;
      pending = true;
      try {
        const response = await fetch('/api/v1/content?version=2', {
          cache: 'no-store',
          credentials: 'omit',
          signal: AbortSignal.any([controller.signal, AbortSignal.timeout(15000)]),
        });
        if (!response.ok) return;
        const next = JSON.stringify(await response.json());
        if (next !== baseline) {
          // Server refresh alone cannot update mounted RTK Query consumers.
          dispatch(
            baseApi.util.invalidateTags([
              'Product',
              'ProductList',
              'Category',
              'Review',
              'Cart',
              'Wishlist',
            ]),
          );
          // Keep comparing with the rendered snapshot until refresh commits.
          // A failed/cancelled refresh is retried on the next check.
          router.refresh();
        }
      } catch {
        /* Keep the last successful content during a connection interruption. */
      } finally {
        pending = false;
      }
    }
    const timer = window.setInterval(() => void check(), 10000);
    void check();
    window.addEventListener('focus', check);
    window.addEventListener('online', check);
    document.addEventListener('visibilitychange', check);
    return () => {
      controller.abort();
      window.clearInterval(timer);
      window.removeEventListener('focus', check);
      window.removeEventListener('online', check);
      document.removeEventListener('visibilitychange', check);
    };
  }, [content, router, pathname, dispatch]);
  return <ContentContext.Provider value={content}>{children}</ContentContext.Provider>;
}
