import type { Metadata } from 'next';
import { AdminBoundary } from '@/components/admin/admin-boundary';
export const metadata: Metadata = {
  title: 'Administration',
  robots: { index: false, follow: false },
};
export default function AdminLayout({ children }: { children: React.ReactNode }) {
  return <AdminBoundary>{children}</AdminBoundary>;
}
