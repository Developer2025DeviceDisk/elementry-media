'use client';
import { useEffect, useState } from 'react';
import { Provider } from 'react-redux';
import { setupListeners } from '@reduxjs/toolkit/query';
import { makeStore } from '@/store';
import { usePathname } from 'next/navigation';
export default function Providers({ children }: { children: React.ReactNode }) {
  const [stores] = useState(() => ({ customer: makeStore(), admin: makeStore() }));
  const pathname = usePathname();
  const panel = pathname === '/admin' || pathname.startsWith('/admin/') ? 'admin' : 'customer';
  const store = stores[panel];
  useEffect(() => setupListeners(store.dispatch), [store]);
  return (
    <Provider key={panel} store={store}>
      {children}
    </Provider>
  );
}
