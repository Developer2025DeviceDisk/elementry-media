import { afterEach, describe, expect, it, vi } from 'vitest';
import { makeStore } from '@/store';
import { baseApi } from '@/store/api/baseApi';
import { cartApi } from '@/store/api/cartApi';
import { authApi } from '@/store/api/authApi';
import { productApi } from '@/store/api/productApi';
import { setCsrfToken, setAdminCsrfToken } from '@/store/slices/authSlice';
import { managementApi } from '@/store/api/managementApi';
import { setAddress } from '@/store/slices/checkoutSlice';
import { apiErrorMessage } from '@/lib/api/errors';
import { safeRedirect, customerRedirect, jsonLd } from '@/lib/utils';
import { validatedPaymentUrl } from '@/lib/constants/payment';
import { env } from '@/config/env';

const stores: ReturnType<typeof makeStore>[] = [];
function testStore() {
  const store = makeStore();
  stores.push(store);
  return store;
}
afterEach(() => {
  stores.forEach((store) => store.dispatch(baseApi.util.resetApiState()));
  stores.length = 0;
  vi.unstubAllGlobals();
});
const json = (data: unknown, status = 200) =>
  new Response(JSON.stringify(data), { status, headers: { 'Content-Type': 'application/json' } });
describe('RTK Query session and cache behavior', () => {
  it('bootstraps separate CSRF tokens for concurrent customer and admin writes', async () => {
    vi.stubGlobal(
      'fetch',
      vi.fn(async (request: Request) => {
        const admin = request.url.includes('/admin/');
        if (request.url.endsWith('/csrf'))
          return json({ csrfToken: admin ? 'admin-token' : 'customer-token' });
        expect(request.headers.get('X-CSRF-Token')).toBe(admin ? 'admin-token' : 'customer-token');
        return json({ id: 'test', items: [] });
      }),
    );
    const store = testStore();
    await Promise.all([
      store
        .dispatch(cartApi.endpoints.addToCart.initiate({ productId: 'p1', quantity: 1 }))
        .unwrap(),
      store
        .dispatch(
          managementApi.endpoints.managementWrite.initiate({ path: 'admin/pages', body: {} }),
        )
        .unwrap(),
    ]);
    expect(store.getState().auth.csrfToken).toBe('customer-token');
    expect(store.getState().auth.adminCsrfToken).toBe('admin-token');
  });
  it('an expired admin session leaves customer session metadata intact', async () => {
    vi.stubGlobal(
      'fetch',
      vi.fn(async () => json({}, 401)),
    );
    const store = testStore();
    store.dispatch(setCsrfToken('customer-token'));
    store.dispatch(setAdminCsrfToken('admin-token'));
    await store.dispatch(authApi.endpoints.getAdminUser.initiate());
    expect(store.getState().auth.adminSessionExpired).toBe(true);
    expect(store.getState().auth.sessionExpired).toBe(false);
    expect(store.getState().auth.csrfToken).toBe('customer-token');
  });
  it('admin logout clears only the admin store and preserves the customer cache', async () => {
    vi.stubGlobal(
      'fetch',
      vi.fn(async (request: Request) => {
        expect(request.url).toMatch(/auth\/admin\/logout$/);
        expect(request.headers.get('X-CSRF-Token')).toBe('admin-token');
        return new Response(null, { status: 204 });
      }),
    );
    const customer = testStore();
    const admin = testStore();
    customer.dispatch(setCsrfToken('customer-token'));
    admin.dispatch(setAdminCsrfToken('admin-token'));
    await customer.dispatch(
      authApi.util.upsertQueryData('getCurrentUser', undefined, {
        user: { id: 'customer', name: 'Customer', email: 'user@example.test', role: 'CUSTOMER' },
      }),
    );
    await admin.dispatch(authApi.endpoints.adminLogout.initiate()).unwrap();
    expect(authApi.endpoints.getCurrentUser.select()(customer.getState()).data?.user.id).toBe(
      'customer',
    );
    expect(customer.getState().auth.csrfToken).toBe('customer-token');
  });
  it('returns a connection error without network or CSRF requests when the API URL is missing', async () => {
    const configuredUrl = env.apiUrl;
    env.apiUrl = undefined;
    const fetch = vi.fn();
    vi.stubGlobal('fetch', fetch);
    try {
      const store = testStore();
      const read = await store.dispatch(
        productApi.endpoints.getProducts.initiate({ page: 1, limit: 12 }),
      );
      const write = await store.dispatch(
        cartApi.endpoints.addToCart.initiate({ productId: 'p1', quantity: 1 }),
      );
      expect(read.error).toMatchObject({ status: 'FETCH_ERROR' });
      expect(write.error).toMatchObject({ status: 'FETCH_ERROR' });
      expect(fetch).not.toHaveBeenCalled();
      expect(store.getState().auth.csrfToken).toBeNull();
    } finally {
      env.apiUrl = configuredUrl;
    }
  });
  it('sends catalog text and category filters while advanced search is disabled', async () => {
    const advancedSearch = env.search;
    env.search = false;
    const requests: Request[] = [];
    vi.stubGlobal(
      'fetch',
      vi.fn(async (request: Request) => {
        requests.push(request);
        return json({ data: [], page: 1, limit: 12 });
      }),
    );
    try {
      await testStore()
        .dispatch(
          productApi.endpoints.getProducts.initiate({
            page: 1,
            limit: 12,
            q: 'PTZ camera',
            category: 'cameras',
          }),
        )
        .unwrap();
      const params = new URL(requests[0].url).searchParams;
      expect(params.get('q')).toBe('PTZ camera');
      expect(params.get('category')).toBe('cameras');
      expect(requests[0].credentials).toBe('include');
    } finally {
      env.search = advancedSearch;
    }
  });
  it('restores local Mine A5 images when an older API omits them without changing live product values', async () => {
    const liveProduct = {
      id: '609c5620-43fc-4e39-be91-2bcdab49d268',
      sku: 'MINE-A5',
      name: 'Mine A5',
      price: '68000.00',
      currency: 'INR',
      stock: 7,
      active: true,
      description: null,
      createdAt: '2026-10-22T00:00:00Z',
      updatedAt: '2026-10-22T00:00:00Z',
    };
    vi.stubGlobal(
      'fetch',
      vi.fn(async (request: Request) =>
        request.url.includes('/products?')
          ? json({ data: [liveProduct], page: 1, limit: 12, total: 1 })
          : json(liveProduct),
      ),
    );
    const store = testStore();
    const listing = await store
      .dispatch(productApi.endpoints.getProducts.initiate({ page: 1, limit: 12 }))
      .unwrap();
    const detail = await store
      .dispatch(productApi.endpoints.getProductBySlug.initiate(`mine-a5--${liveProduct.id}`))
      .unwrap();
    const byId = await store
      .dispatch(productApi.endpoints.getProductById.initiate(liveProduct.id))
      .unwrap();
    expect(listing).toMatchObject({ page: 1, limit: 12, total: 1 });
    for (const product of [listing.data[0], detail, byId]) {
      expect(product).toMatchObject(liveProduct);
      expect(product.images).toHaveLength(8);
      expect(product.images?.[0]).toBe('/images/products/mine-a5/camera.png');
    }
  });
  it('preserves API-provided images and leaves unrelated products without invented images', async () => {
    const { withProductImages } = await import('@/lib/constants/product-images');
    const product = {
      id: 'live-id',
      sku: 'MINE-A5',
      name: 'Mine A5',
      price: '69000.00',
      currency: 'INR',
      stock: 10,
      active: true,
      description: null,
      createdAt: '',
      updatedAt: '',
    };
    const apiProduct = { ...product, images: ['/images/custom-camera.png'] };
    expect(withProductImages(apiProduct)).toBe(apiProduct);
    const unrelated = { ...product, sku: 'OTHER-SKU' };
    expect(withProductImages(unrelated)).toBe(unrelated);
    expect(withProductImages({ ...product, images: [] }).images).toHaveLength(8);
  });
  it('shares a single CSRF bootstrap for parallel writes', async () => {
    let bootstraps = 0;
    vi.stubGlobal(
      'fetch',
      vi.fn(async (request: Request) => {
        if (request.url.endsWith('/auth/csrf')) {
          bootstraps++;
          await new Promise((resolve) => setTimeout(resolve, 20));
          return json({ csrfToken: 'shared' });
        }
        expect(request.headers.get('X-CSRF-Token')).toBe('shared');
        return json({ id: 'cart', items: [] });
      }),
    );
    const store = testStore();
    await Promise.all(
      [1, 2].map((quantity) =>
        store
          .dispatch(cartApi.endpoints.addToCart.initiate({ productId: 'p1', quantity }))
          .unwrap(),
      ),
    );
    expect(bootstraps).toBe(1);
  });
  it('isolates stores so session metadata never leaks between requests', () => {
    const first = testStore();
    const second = testStore();
    first.dispatch(setCsrfToken('first-session'));
    expect(second.getState().auth.csrfToken).toBeNull();
  });
  it('bootstraps CSRF before a write and includes cookies without storing cart data in a slice', async () => {
    const requests: Request[] = [];
    vi.stubGlobal(
      'fetch',
      vi.fn(async (request: Request) => {
        requests.push(request);
        return request.url.endsWith('/auth/csrf')
          ? json({ csrfToken: 'csrf-1' })
          : json({ id: 'cart', items: [] });
      }),
    );
    const store = testStore();
    await store
      .dispatch(cartApi.endpoints.addToCart.initiate({ productId: 'p1', quantity: 1 }))
      .unwrap();
    expect(requests.map((request) => new URL(request.url).pathname)).toEqual([
      '/api/v1/auth/csrf',
      '/api/v1/cart/items',
    ]);
    expect(requests[1].headers.get('X-CSRF-Token')).toBe('csrf-1');
    expect(requests[1].credentials).toBe('include');
    expect(store.getState().cartUi).toEqual({ drawerOpen: false });
  });
  it('invalidates cart after writes without invalidating unrelated products', async () => {
    let cartReads = 0;
    let productReads = 0;
    vi.stubGlobal(
      'fetch',
      vi.fn(async (request: Request) => {
        if (request.url.includes('/products')) {
          productReads++;
          return json({ data: [], page: 1, limit: 12 });
        }
        if (request.method === 'GET') {
          cartReads++;
          return json({ id: 'cart', items: [] });
        }
        return json({ id: 'cart', items: [] });
      }),
    );
    const store = testStore();
    store.dispatch(setCsrfToken('csrf'));
    const cart = store.dispatch(cartApi.endpoints.getCart.initiate());
    const products = store.dispatch(
      productApi.endpoints.getProducts.initiate({ page: 1, limit: 12 }),
    );
    await Promise.all([cart.unwrap(), products.unwrap()]);
    await store
      .dispatch(cartApi.endpoints.addToCart.initiate({ productId: 'p1', quantity: 1 }))
      .unwrap();
    await vi.waitFor(() => expect(cartReads).toBe(2));
    expect(productReads).toBe(1);
    cart.unsubscribe();
    products.unsubscribe();
  });
  it('expires a session on 401 without replaying a non-idempotent mutation', async () => {
    const fetch = vi.fn(async () => json({}, 401));
    vi.stubGlobal('fetch', fetch);
    const store = testStore();
    store.dispatch(setCsrfToken('old'));
    await store.dispatch(cartApi.endpoints.addToCart.initiate({ productId: 'p1', quantity: 1 }));
    expect(fetch).toHaveBeenCalledTimes(1);
    expect(store.getState().auth.sessionExpired).toBe(true);
    expect(store.getState().auth.csrfToken).toBeNull();
  });
  it('logout clears user-specific caches and checkout drafts after server success', async () => {
    vi.stubGlobal(
      'fetch',
      vi.fn(async () => new Response(null, { status: 204 })),
    );
    const store = testStore();
    store.dispatch(setCsrfToken('csrf'));
    store.dispatch(
      setAddress({
        name: 'Customer',
        phone: '9999999999',
        line1: '1 Main Road',
        city: 'Delhi',
        region: 'Delhi',
        postalCode: '110001',
        country: 'IN',
      }),
    );
    await store.dispatch(
      authApi.util.upsertQueryData('getCurrentUser', undefined, {
        user: { id: 'u1', name: 'Customer', email: 'user@example.test', role: 'CUSTOMER' },
      }),
    );
    await store.dispatch(authApi.endpoints.logout.initiate()).unwrap();
    await vi.waitFor(() => expect(store.getState().checkoutUi.address).toBeNull());
    expect(authApi.endpoints.getCurrentUser.select()(store.getState()).data).toBeUndefined();
  });
});
describe('safe display and navigation', () => {
  it.each([
    '/admin',
    '/admin/products',
    '/admin?tab=orders',
    '/account/../admin',
    '/%61dmin',
    '/%2fexample.com',
    '/%ZZ',
  ])('keeps customer login out of %s', (target) => {
    expect(customerRedirect(target)).toBe('/account');
  });
  it.each([400, 401, 403, 404, 409, 422, 429, 500, 'FETCH_ERROR', 'TIMEOUT_ERROR'])(
    'sanitizes %s responses',
    (status) => {
      const message = apiErrorMessage({ status, data: { message: 'secret database stack' } });
      expect(message).not.toContain('secret');
      expect(message.length).toBeGreaterThan(5);
    },
  );
  it('rejects external sign-in redirects and embedded script markup', () => {
    expect(safeRedirect('//evil.test')).toBe('/account');
    expect(safeRedirect('/\\evil.test')).toBe('/account');
    expect(safeRedirect('/orders')).toBe('/orders');
    expect(jsonLd({ name: '</script><script>' })).not.toContain('<');
  });
  it('only opens approved HTTPS provider hosts', () => {
    expect(validatedPaymentUrl('https://checkout.stripe.com/pay/test')).toContain(
      'checkout.stripe.com',
    );
    expect(() => validatedPaymentUrl('https://checkout.stripe.com.evil.test/pay')).toThrow();
    expect(() => validatedPaymentUrl('javascript:alert(1)')).toThrow();
  });
});
