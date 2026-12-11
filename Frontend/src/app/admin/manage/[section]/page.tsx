import { notFound } from 'next/navigation';
import { Management } from '@/features/admin/management';
import { managementFields } from '@/features/admin/management-fields';
export default async function ManagementPage({ params }: { params: Promise<{ section: string }> }) {
  const { section } = await params;
  if (!Object.hasOwn(managementFields, section)) notFound();
  return <Management section={section} />;
}
