import {
  createApi,
  fetchBaseQuery,
  type BaseQueryFn,
  type FetchArgs,
  type FetchBaseQueryError,
} from '@reduxjs/toolkit/query/react';
import { env } from '@/config/env';
import { apiTransportBaseUrl } from '@/config/api-transport';
import { sessionExpired, adminSessionExpired } from '@/store/slices/authSlice';
const rawQuery = fetchBaseQuery({
  baseUrl: apiTransportBaseUrl(env.apiUrl, typeof window !== 'undefined'),
  credentials: 'include',
  timeout: 15000,
  cache: 'no-store',
  prepareHeaders(headers) {
    headers.set('Accept', 'application/json');
    return headers;
  },
});
const baseQuery: BaseQueryFn<string | FetchArgs, unknown, FetchBaseQueryError> = async (
  args,
  api,
  options,
) => {
  // A frontend-only deployment can render while its backend URL is being configured.
  // Never send account requests to an invented host or the frontend's own routes.
  if (!env.apiUrl) {
    return { error: { status: 'FETCH_ERROR', error: 'Backend API is not configured' } };
  }
  const url = typeof args === 'string' ? args : args.url;
  const admin = /^(?:admin(?:\/|$)|auth\/admin(?:\/|$))/.test(url);
  // Mutations go directly to their endpoint; no CSRF bootstrap or token header.
  const result = await rawQuery(args, api, options);
  if (result.error?.status === 401 && !/^auth\/(?:admin\/)?(?:login|register)$/.test(url)) {
    // This backend uses rolling sessions, not bearer/refresh tokens. Never replay mutations.
    api.dispatch(admin ? adminSessionExpired() : sessionExpired());
  }
  return result;
};
export const baseApi = createApi({
  reducerPath: 'api',
  baseQuery,
  tagTypes: [
    'Management',
    'Content',
    'Product',
    'ProductList',
    'Category',
    'Cart',
    'Wishlist',
    'Order',
    'OrderList',
    'User',
    'Review',
    'Coupon',
    'Dashboard',
    'Customer',
    'Inventory',
    'Analytics',
    'Account',
    'Address',
    'PaymentMethod',
    'AccountSettings',
    'Return',
  ],
  keepUnusedDataFor: 60,
  refetchOnFocus: true,
  refetchOnReconnect: true,
  refetchOnMountOrArgChange: true,
  endpoints: () => ({}),
});
