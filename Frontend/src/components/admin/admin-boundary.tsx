'use client';
import { usePathname } from 'next/navigation';
import { RouteGuard } from '@/lib/auth/route-guard';
import { AdminShell } from './admin-shell';
export function AdminBoundary({ children }: { children: React.ReactNode }) {
  const pathname = usePathname();
  if (pathname === '/admin/login')
    return (
      <main
        id="main-content"
        className="mx-auto my-16 max-w-lg rounded-xl border bg-background p-8"
      >
        {children}
      </main>
    );
  return (
    <RouteGuard admin>
      <AdminShell>{children}</AdminShell>
    </RouteGuard>
  );
}
