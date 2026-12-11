'use client';
import { createContext, useContext, useEffect } from 'react';
import { useRouter } from 'next/navigation';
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
  useEffect(() => {
    let baseline = JSON.stringify(content);
    let pending = false;
    const controller = new AbortController();
    async function check() {
      if (document.hidden || pending) return;
      pending = true;
      try {
        const response = await fetch('/api/v1/content?version=2', {
          cache: 'no-store',
          credentials: 'omit',
          signal: controller.signal,
        });
        if (!response.ok) return;
        const next = JSON.stringify(await response.json());
        if (next !== baseline) {
          baseline = next;
          router.refresh();
        }
      } catch {
        /* Keep the last successful content during a connection interruption. */
      } finally {
        pending = false;
      }
    }
    const timer = window.setInterval(() => void check(), 10000);
    window.addEventListener('focus', check);
    return () => {
      controller.abort();
      window.clearInterval(timer);
      window.removeEventListener('focus', check);
    };
  }, [content, router]);
  return <ContentContext.Provider value={content}>{children}</ContentContext.Provider>;
}
