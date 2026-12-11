import { notFound } from 'next/navigation';
import { People } from '@/features/admin/people';
import { History } from '@/features/admin/history';
import { AccountSettings } from '@/features/account/settings';
export default async function AdminWorkspace({
  params,
}: {
  params: Promise<{ workspace: string }>;
}) {
  const { workspace } = await params;
  if (workspace === 'security') return <AccountSettings admin />;
  if (workspace === 'staff') return <People staff />;
  if (['activity', 'notifications', 'inventory-history'].includes(workspace))
    return <History section={workspace} />;
  notFound();
}
