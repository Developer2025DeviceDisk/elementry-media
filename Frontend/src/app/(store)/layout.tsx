import { StoreHeader } from '@/components/layout/store-header';
import { StoreFooter } from '@/components/layout/store-footer';
import { getStoreContent } from '@/lib/api/content.server';
import { ContentProvider } from '@/components/layout/content-provider';
export default async function StoreLayout({ children }: { children: React.ReactNode }) {
  const content = await getStoreContent();
  return (
    <ContentProvider content={content}>
      <StoreHeader />
      <main id="main-content" className="min-h-[60vh]">
        {content?.settings[0]?.maintenance ? (
          <div className="container py-24 text-center">
            <h1 className="text-3xl font-bold">We’ll be back soon</h1>
            <p className="mt-4">Our store is undergoing maintenance.</p>
          </div>
        ) : (
          children
        )}
      </main>
      <StoreFooter />
    </ContentProvider>
  );
}
