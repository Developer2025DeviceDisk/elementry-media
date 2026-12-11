import {
  createApi,
  fetchBaseQuery,
  type BaseQueryFn,
  type FetchArgs,
  type FetchBaseQueryError,
} from '@reduxjs/toolkit/query/react';
import { env } from '@/config/env';
import {
  setCsrfToken,
  sessionExpired,
  setAdminCsrfToken,
  adminSessionExpired,
} from '@/store/slices/authSlice';

interface TransportState {
  auth: { csrfToken: string | null; adminCsrfToken?: string | null };
}
const rawQuery = fetchBaseQuery({
  baseUrl: env.apiUrl ? `${env.apiUrl.replace(/\/$/, '')}/` : undefined,
  credentials: 'include',
  timeout: 15000,
  prepareHeaders(headers) {
    headers.set('Accept', 'application/json');
    return headers;
  },
});
// Single-flight per store prevents parallel writes creating competing anonymous sessions.
const csrfRequests = new WeakMap<object, Map<string, Promise<string | FetchBaseQueryError>>>();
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
  const method = typeof args === 'string' ? 'GET' : (args.method ?? 'GET').toUpperCase();
  const url = typeof args === 'string' ? args : args.url;
  const admin = /^(?:admin(?:\/|$)|auth\/admin(?:\/|$))/.test(url);
  const tokenKey = admin ? 'adminCsrfToken' : 'csrfToken';
  const tokenAction = admin ? setAdminCsrfToken : setCsrfToken;
  const withToken = (input: string | FetchArgs): FetchArgs => {
    const request = typeof input === 'string' ? { url: input } : input;
    const headers = new Headers(request.headers as HeadersInit | undefined);
    const token = (api.getState() as TransportState).auth[tokenKey];
    if (token) headers.set('X-CSRF-Token', token);
    return { ...request, headers };
  };
  if (
    !['GET', 'HEAD', 'OPTIONS'].includes(method) &&
    !(api.getState() as TransportState).auth[tokenKey]
  ) {
    let requests = csrfRequests.get(api.dispatch);
    if (!requests) {
      requests = new Map();
      csrfRequests.set(api.dispatch, requests);
    }
    let pending = requests.get(tokenKey);
    if (!pending) {
      pending = (async (): Promise<string | FetchBaseQueryError> => {
        const csrf = await rawQuery(admin ? 'auth/admin/csrf' : 'auth/csrf', api, options);
        if (csrf.error) return csrf.error;
        if (
          !csrf.data ||
          typeof csrf.data !== 'object' ||
          !('csrfToken' in csrf.data) ||
          typeof csrf.data.csrfToken !== 'string'
        )
          return { status: 'CUSTOM_ERROR', error: 'Invalid session response' };
        return csrf.data.csrfToken;
      })();
      requests.set(tokenKey, pending);
    }
    const csrf = await pending;
    requests.delete(tokenKey);
    if (typeof csrf !== 'string') return { error: csrf };
    api.dispatch(tokenAction(csrf));
  }
  const result = await rawQuery(withToken(args), api, options);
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
  endpoints: () => ({}),
});
