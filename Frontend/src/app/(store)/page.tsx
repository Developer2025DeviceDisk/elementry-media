import type { Metadata } from 'next';
import { connection } from 'next/server';
import { getStoreContent } from '@/lib/api/content.server';
import { ManagedHome } from '@/components/home/managed-home';
export async function generateMetadata(): Promise<Metadata> {
  const settings = (await getStoreContent())?.settings[0];
  return { alternates: { canonical: settings?.seo?.canonical || '/' } };
}
export default async function HomePage() {
  await connection();
  const content = await getStoreContent();
  if (!content)
    return (
      <div className="container py-20" role="status">
        Website content is unavailable. Please try again shortly.
      </div>
    );
  return <ManagedHome content={content} />;
}
