'use client';
import { useEffect } from 'react';
import { usePathname, useRouter } from 'next/navigation';
import { useGetCurrentUserQuery, useGetAdminUserQuery } from '@/store/api/authApi';
import { useAppSelector } from '@/store/hooks';
import { ErrorState, LoadingSpinner } from '@/components/common/states';
export function RouteGuard({
  children,
  admin = false,
}: {
  children: React.ReactNode;
  admin?: boolean;
}) {
  const router = useRouter();
  const pathname = usePathname();
  const expired = useAppSelector((state) =>
    admin ? state.auth.adminSessionExpired : state.auth.sessionExpired,
  );
  const customer = useGetCurrentUserQuery(undefined, {
    skip: admin,
    refetchOnMountOrArgChange: true,
  });
  const staff = useGetAdminUserQuery(undefined, { skip: !admin, refetchOnMountOrArgChange: true });
  const { data, error, isLoading, refetch } = admin ? staff : customer;
  const unauthorized = expired || (error && 'status' in error && error.status === 401);
  useEffect(() => {
    if (unauthorized)
      router.replace(admin ? '/admin/login' : `/login?next=${encodeURIComponent(pathname)}`);
  }, [unauthorized, router, pathname, admin]);
  if (isLoading || unauthorized) return <LoadingSpinner />;
  if (error) return <ErrorState error={error} retry={refetch} />;
  if (!data) return <LoadingSpinner />;
  if (admin && data.user.role === 'CUSTOMER') return <ErrorState error={{ status: 403 }} />;
  return children;
}
