# API integration status

**Session transport update:** browser requests now use the frontend's same-origin `/api/v1` proxy. `NEXT_PUBLIC_API_URL` stays an absolute upstream backend URL for rewrites and server catalog reads. This keeps cookies on the frontend domain instead of relying on cross-site Vercel/Render cookies. Admin/customer cookie names and role checks remain separate; the existing no-CSRF/all-origin backend policy is unchanged. See [verification](../../docs/admin-session-fix.md).

**Current CORS/CSRF policy:** the backend accepts credentialed requests from every origin and no longer enforces CSRF tokens or an origin allowlist. Frontend mutations send cookies directly without CSRF bootstrap requests or token headers. Legacy `/auth/csrf` routes/response fields remain only for compatibility. Panel isolation, login, role permissions and session revocation remain enforced. Earlier references to CSRF enforcement and exact CORS origins below describe the previous configuration.

**Panel separation:** customer sessions use `/auth/csrf`, `/auth/login`, `/auth/register`, `/auth/me` and `/auth/logout`. Staff sessions use `/auth/admin/csrf`, `/auth/admin/login`, `/auth/admin/me` and `/auth/admin/logout`, with a separate HttpOnly cookie, Redis namespace, CSRF token and frontend store. Customer sign-in accepts customer accounts only; staff sign-in accepts authorized staff roles only. Staff self-service password/session actions use `/admin/security/password` and `/admin/security/sessions/revoke`. Customer login redirects cannot enter `/admin`. Ordinary login/logout in either panel leaves the other identity intact.

**Admin/COD/search update:** the admin management APIs, carts, quote-confirmed COD order creation, category/slug APIs, managed content, review moderation and advanced public search are implemented. Search supports `q`, `category`, `brand`, `minPrice`, `maxPrice`, `rating`, and `sort` (`newest`, `price-asc`, `price-desc`, `rating`); `/search/suggestions?q=` returns product labels and slugs. Public product reads calculate ratings from approved reviews. See [the current completion audit](../../docs/admin-panel-status.md) and [test report](../../docs/project-test-report.md) for verified coverage and unresolved requirements. The older proposed-contract sections below describe the original scaffolding and are superseded for these implemented routes. Gateway payments, password recovery/email and complete legacy content migration remain unimplemented.

All HTTP requests live in the injected RTK Query services. The frontend never connects directly to MongoDB or Redis. Server catalog reads also dispatch those services, using isolated stores and request-scoped React caching. Public catalog pages use SSR: the backend currently sets `Cache-Control: no-store`; ISR should be introduced only with an agreed public cache and revalidation policy. MongoDB uses UUID strings as document IDs and returns the existing `id` and decimal-string price contract.

## Implemented in this checkout

Base: `NEXT_PUBLIC_API_URL` (local backend default: `http://localhost:4000/api/v1`).

Customer accounts are wired at `/account`, with profile, orders, wishlist, addresses, saved UPI methods, tracking, return/refund records and settings. Login/register open the dashboard; legacy links redirect into it. `accountApi` injects endpoints into the existing RTK Query base API. These features do not depend on the commerce flag. See [customer account API details](../../Backend/docs/customer-account.md) for routes, ownership and operations. Shipping events and externally reconciled refunds are recorded by administrators; payment transfers and saved cards await provider selection.

| Endpoint                         | Contract                                                                                               |
| -------------------------------- | ------------------------------------------------------------------------------------------------------ |
| GET /auth/csrf                   | `{ csrfToken: string }`, creates session cookie                                                        |
| POST /auth/register              | `{ name, email, password }` → `{ user, csrfToken }`                                                    |
| POST /auth/login                 | `{ email, password }` → `{ user, csrfToken }`                                                          |
| POST /auth/logout                | 204, clears session                                                                                    |
| GET /auth/me                     | `{ user: { id, name, email, role } }`                                                                  |
| GET /products?page=1&limit=12&q= | `{ data: Product[], page, limit }`; optional q searches name, SKU and description (max 100 characters) |
| GET /products/:uuid              | `Product` (price serialized as a decimal string)                                                       |

The backend uses rolling Redis-backed HttpOnly sessions, not JWT refresh tokens. `refreshSession` revalidates `/auth/me`; a 401 expires the UI session without automatically replaying mutations. CSRF bootstrap runs before writes and every write sends `X-CSRF-Token`. Login/register rotate that token. Logout and identity changes clear query caches and checkout drafts. No credentials are persisted in localStorage. A production auth deployment must configure exact CORS origins and cookie settings in NestJS. Backend authorization and CSRF checks remain authoritative.

Products support an optional stored `brand` and an exact, case-insensitive `brand` query filter (maximum 100 characters), combined with `q` and pagination. Homepage and catalog share all 43 store-supplied brands and official URLs; see [brand maintenance](../../Backend/docs/product-brands.md). Unbranded products remain visible in the unfiltered catalog. Optional `regularPrice`, `category`, local `images`, `features`, `useCases`, `faqs`, `accessories`, `manufacturerUrl`, and `availability: 'on-request'` are persisted and returned by product list/detail endpoints. Prices remain exact decimal strings. The basic `category` filter is supported independently of the advanced search flag; Show uses `/categories/show` and `GET /products?category=show`. Category navigation metadata is maintained in `src/lib/constants/categories.ts`; category directory APIs, slug lookup, ratings, and variants remain proposed. URLs currently use `/products/product-name--uuid`, resolved through the implemented UUID endpoint. An optional canonical backend `slug` is supported via `/products/slug/:slug`. Do not remove UUID suffixes until this endpoint exists. Only same-origin product images are accepted; add an explicit `next/image` host allowlist and update image validation when a storage contract exists. No fabricated product data is displayed. See [Mine A5 import and business configuration](../../Backend/docs/mine-a5-catalog.md).

## Elementry Media storefront

The provided HTML theme is implemented as native Next.js components with the existing RTK Query transport. Its generated demo products and localStorage cart are not imported. Homepage and product detail reads use the real public catalog; search on `/products?q=` supports name, SKU, and description independently of the advanced search capability flag. Basic brand and category filtering are also implemented independently of that flag. Additional advanced filters, suggestions, category directory APIs, and checkout still require the proposed contracts below. The wishlist is available through the account APIs. Header cart controls remain gated by commerce. Product Add to cart and Buy now controls also require confirmed stock; Buy now adds the selected quantity before opening checkout. WhatsApp orders use a configured `NEXT_PUBLIC_WHATSAPP_NUMBER` and an encoded product/quantity message, without submitting an order automatically. Marketing copy and statistics come from the supplied reference, not database counts. Product photos use local assets with recorded manufacturer sources.

Local development uses frontend `http://localhost:3001` and API `http://localhost:4000/api/v1`. Include `http://localhost:3001` in backend `APP_ORIGINS` for credentialed browser requests. Keep database and Redis credentials in `Backend/.env`.

## Proposed contracts: not implemented in NestJS yet

These services and corresponding UI flows are provided as integration scaffolding. Their flags default to **false**. Enabling a flag does not implement an API. Implement and validate every relevant backend contract first.

| Flag                                    | Endpoints required                                                                                                                               |
| --------------------------------------- | ------------------------------------------------------------------------------------------------------------------------------------------------ |
| `NEXT_PUBLIC_SEARCH_API_ENABLED`        | GET /products supporting q/category/brand/minPrice/maxPrice/rating/sort; GET /search/suggestions?q=; GET /categories; GET /categories/slug/:slug |
| `NEXT_PUBLIC_COMMERCE_API_ENABLED`      | Cart/checkout, order creation, provider payments and reviews listed below                                                                        |
| `NEXT_PUBLIC_ADMIN_API_ENABLED`         | All /admin endpoints listed below with enforced ADMIN role                                                                                       |
| `NEXT_PUBLIC_PASSWORD_RECOVERY_ENABLED` | POST /auth/forgot-password, POST /auth/reset-password                                                                                            |

Additional public catalog services: GET `/products/featured`, `/products/:id/related`, and `/products/slug/:slug`. Featured/related services are unused until supported. The home page shows the latest product page, rather than labelling products as backend-selected featured items.

### Commerce

- GET /cart → `Cart`; POST /cart/items `{ productId, quantity, variantId? }`; PATCH /cart/items/:id `{ quantity }`; DELETE /cart/items/:id; DELETE /cart. Mutations return the canonical Cart and invalidate only Cart.
- POST /cart/coupon `{ code }`; DELETE /cart/coupon → Cart. These services are available for coupon UI integration.
- Wishlist read/add/remove endpoints are implemented independently of the commerce flag. Profile editing uses `PATCH /account/profile` with `{ name, phone }`.
- Order read/cancel/return endpoints are implemented under `/account/orders`, with `/orders` aliases. Their purchase snapshot contract is `CustomerOrder` in `src/types/account.ts`.
- `POST /orders` for checkout creation remains proposed. It must enforce authoritative totals, ownership, transactions, inventory and idempotency; reusing a key with different input must return 409. Checkout/admin scaffolding in `src/types/order.ts` must be mapped to the purchase snapshot contract when these APIs are implemented.
- POST /payments/session `{ orderId }` → `{ id, orderId, checkoutUrl }`; POST /payments/verify `{ orderId, paymentId }` → `{ verified, orderId }`. Backend chooses provider, verifies signatures/webhooks, checks payment amount/currency and ownership, and confirms the order. Session creation must also be idempotent for each order. Hosted provider redirects are validated against `lib/constants/payment.ts`. Configure provider success callback to `/checkout/success?orderId=...&paymentId=...`. Browser return parameters never prove payment success. Secrets belong only in NestJS.
- GET /products/:id/reviews?page=&limit= → PageResult<Review>; POST same path `{ rating, comment }` → Review. Backend validates purchase eligibility/moderation as needed.
- Cart totals `{ subtotal, discount, tax, shipping, total, currency }` are decimal strings calculated by NestJS. The checkout summary is the cart estimate; address-dependent shipping and tax must be reconciled in the backend order/payment provider before charging. Add a backend quote endpoint and UI confirmation if final prices can materially differ.

### Admin

- GET /admin/dashboard → `{ revenue, currency, orders, customers, lowStock }`.
- GET /admin/products?page=&limit=&q= → PageResult<Product>; POST /admin/products → Product; PATCH/DELETE /admin/products/:id. Payload: ProductInput in `src/types/product.ts`.
- GET /admin/orders?page=&limit=&status= → PageResult<Order>; PATCH /admin/orders/:id `{ status }`. Enforce allowed status transitions and verified payment state in the backend.
- PATCH /admin/inventory/:id `{ stock }` → Product. Inventory list uses the paginated admin products endpoint.
- GET/POST /admin/categories → Category[]/Category.
- GET /admin/customers?page=&limit= → PageResult<User>.
- GET/POST /admin/coupons → Coupon[]/Coupon.
- GET /admin/reviews?page=&limit= → PageResult<Review>; DELETE /admin/reviews/:id.
- GET /admin/analytics → `{ date, revenue: number, orders: number }[]`. Numbers here are chart values, not authoritative money calculations.

All collections should add `total` to PageResult when available. Current pagination uses a full-page heuristic because the implemented catalog has no total count. For large catalogs, add a cursor or dedicated sitemap export API; the sitemap currently stops at 49,900 product URLs to stay within protocol limits. Add category sitemap entries when categories exist.

Password recovery must use expiring single-use tokens and non-enumerating responses. No speculative `/auth/refresh` call is made against this session backend.
