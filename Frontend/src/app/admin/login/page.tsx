import { Suspense } from 'react';
import { LoginForm } from '@/features/auth/login-form';
export default function AdminLoginPage() {
  return (
    <Suspense fallback={<p>Loading sign in…</p>}>
      <LoginForm admin />
    </Suspense>
  );
}
