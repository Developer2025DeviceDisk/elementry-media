'use client';
import { createContext, useContext } from 'react';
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
  return <ContentContext.Provider value={content}>{children}</ContentContext.Provider>;
}
