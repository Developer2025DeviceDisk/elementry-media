# Current API integration

Updated 11 December 2026. The original proposed-contract checklist has been replaced by the implemented contracts below. See [admin controls](../../docs/admin-panel-status.md) and [verification](../../docs/admin-cms-test-report.md).

## Transport and authentication

`NEXT_PUBLIC_API_URL` is an absolute upstream URL ending in `/api/v1`. Browsers request the frontend's `/api/v1/...`; Next.js forwards cookies and Set-Cookie through its rewrite. Public server reads call the upstream without forwarding private browser cookies. Do not set the upstream to the frontend domain or a relative path.

Customer authentication uses `/auth/register`, `/auth/login`, `/auth/me`, `/auth/logout`; staff use `/auth/admin/login`, `/auth/admin/me`, `/auth/admin/logout`. Cookies, Redis namespaces and frontend stores are independent. Roles and record ownership are checked on the backend. A logged-out `/me` returns 401 normally. Login returns 200; registration returns 201; logout returns 204. Password/session operations stay in the appropriate panel.

Sessions are rolling HttpOnly cookies, not JWT refresh tokens. Mutations are not automatically replayed after 401. The user-requested policy permits credentialed CORS from all origins and does not enforce CSRF tokens; legacy CSRF routes are compatibility-only. See [production cookie/proxy configuration](../../docs/production-cors.md).

## Public products and content

- `GET /products`: `page`, `limit`, literal `q`, exact case-insensitive `brand`, `category`, `minPrice`, `maxPrice`, `rating`, `sort` (`newest`, `price-asc`, `price-desc`, `rating`). Returns `{data, page, limit}`. Money is an exact decimal string.
- `GET /products/:uuid`, `GET /products/slug/:slug`: active product details, optional rich metadata, local image URLs, videos, variants, availability, merchandising flags and SEO. Hidden/deleted products return 404.
- `GET /search/suggestions?q=...`: labels and canonical product slugs.
- `GET /categories`, `GET /categories/slug/:slug`: active database taxonomy. No static category fallback.
- `GET /content?version=2`: active settings, banners, ordered homepage sections, brands, categories, menus, footer, social links, campaigns in their active schedule, blogs and videos; also `productCollections` keyed by section ID and a content/product revision. Drafts are excluded.
- `GET /content/pages/:slug`, `GET /content/blogs/:slug`: published pages/articles. Unknown/hidden records return API 404. The Next.js not-found UI can use a streamed HTTP 200 with `noindex` after rendering has already begun.
- `GET /content/sitemap`: active page/category/article paths and update timestamps. The frontend adds active products and its fixed public index routes.

Product reads bypass catalog result caching. Public server fetches use no-store; open customer pages check content every 10 seconds and on focus. RTK Query handles private account/cart/admin data. Admin edits wait for fresh list data so a cached row cannot restore older image/content values.

The frontend contains no fallback catalog snapshot, static brand/category directory, blog list, company content or video registry. Migration input is `Backend/content/site-content.json`; editable data lives in MongoDB. WhatsApp and sign-in marketing content are Website Settings, not environment variables.

## Admin writes and media

`/admin/access` supplies permissions. Management CRUD is under `/admin/{products,categories,brands,banners,sections,pages,blogs,videos,menus,footer,socials,coupons,campaigns,settings,roles}`. Product lists support search, visibility/stock filters, sort and pagination. Generic content lists support search and client pagination. PATCH preserves omitted stored fields; explicitly supplied empty fields clear them. Referenced category/brand identifiers and product/order history are protected.

Media upload protocol:

1. `POST /admin/uploads/init` with `{name,mime,size}` returns `{id,chunkSize}`.
2. `POST /admin/uploads/:id/chunks/:index` with multipart field `file`, using the returned chunk size and zero-based index.
3. `POST /admin/uploads/:id/complete` returns the immutable `/media/:id` URL.

Uploads require a permitted staff session and the original upload owner. PNG/JPEG/WebP images are limited to 5 MB; MP4/WebM videos to 64 MB. Types/signatures, sizes and parts are validated. Temporary upload records expire; completed files use MongoDB GridFS. `GET /content/media/:id` is public; the frontend `/media/:id` handler forwards approved MIME types and byte ranges for playback/seeking. The older JSON image upload and direct multipart endpoint remain compatible.

## Customer accounts and commerce

The account panel includes profile, orders, wishlist, addresses, saved UPI details, tracking, returns and settings. These do not depend on the commerce gate. Account endpoints enforce ownership. See [backend account details](../../Backend/docs/customer-account.md).

The real checkout flow is authenticated cart → `/checkout/quote` → `POST /orders` with quote hash and idempotency key → customer order. It recalculates totals, checks business shipping/tax/coupon policy, reserves stock transactionally, and supports COD. Admin order operations handle fulfillment, tracking, payment references and return/refund records. Saving UPI details or recording an external refund does not initiate a financial transfer.

`NEXT_PUBLIC_COMMERCE_API_ENABLED`, `NEXT_PUBLIC_SEARCH_API_ENABLED` and `NEXT_PUBLIC_ADMIN_API_ENABLED` are deployment capability gates. Basic catalog search/brand/category filtering remains available independently of advanced search. Enable commerce only with real configured business policy. Gateway payments and email/password recovery delivery remain unconfigured; fixture payment/recovery UI tests do not prove a real payment/email service.

## Local and release configuration

Use Node 22.14+. Local frontend/API defaults are `http://localhost:3001` and `http://localhost:4000/api/v1`. Keep credentials in ignored backend environment files. Deploy both applications for the expanded CMS. Run backend schema setup during deployment; startup imports missing legacy content once without restoring deliberate deletions. Keep the migration content directory in the runtime image.

For production cookies behind Render's HTTPS ingress, configure the trusted proxy addresses/CIDRs so secure cookies can be issued. The same-origin frontend transport supports SameSite=Lax. Preserve the existing database/Redis credentials and use the provider's TLS configuration for production.
