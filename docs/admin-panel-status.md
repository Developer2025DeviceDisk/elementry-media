# Admin panel completion audit

Reviewed against the supplied 20-section brief on 11 December 2026.

Current security policy: CSRF enforcement was removed and credentialed requests from all origins were enabled at the user's request. Authentication, permissions and independent customer/admin sessions remain active. Earlier CSRF/strict-origin descriptions are historical; see [the current policy](production-cors.md).

The latest panel isolation checks are recorded in the [panel separation report](panel-separation-test-report.md). Broader feature checks are in the [project test report](project-test-report.md). The older recorded results below describe the earlier implementation audit.

**The complete production-ready brief is not finished.** The original project had an authenticated catalog and customer accounts, but its admin screens called unimplemented endpoints. This change adds persistent admin operations and a real COD checkout. The remaining items below must not be represented as complete.

## Requirement status

| Brief | Implemented in this change | Remaining work |
| --- | --- | --- |
| 1. Dashboard | Revenue grouped by currency, order counts/statuses, customers/products/categories, stock counts, recent orders, top sellers and quick links; separate analytics periods | Recent customer activities are not displayed; quick links do not hide individually for restricted roles |
| 2. Products | Create/edit/delete; main/gallery image paths and uploads; descriptions, exact prices, SKU, slug, category, brand, stock, specifications, dimensions/weight/material, variation attributes/stock, merchandising flags, tags, SEO, visibility and search | Filter/sort UI is incomplete; category/brand fields are text fields; images use newline ordering; existing use cases/FAQ/accessories are preserved but lack editor controls |
| 3. Categories/brands | Persistent CRUD, subcategory validation, images/icons/logos, order and visibility; referenced deletion and identifier renames are protected | Existing static brand directory and brand manufacturer links still need migration; reassign products before changing a referenced category slug or brand name |
| 4. Homepage | Managed desktop/mobile banners, autoplay interval, announcements, ordered content/product/FAQ/video/brand sections, campaigns, visibility, selected products and flags | Existing homepage content is not imported automatically; video sections are links/cards rather than the existing embedded video carousel; legacy section designs need migration |
| 5. CMS | Published `/pages/:slug`, safe formatted text with toolbar/preview, reusable menus/footer/social/contact settings | Existing blog, services, testimonials and legacy homepage copy remain in source; required policy/about/contact pages must be authored and approved |
| 6. Orders | Search/date/status filters, complete details, payment references, controlled fulfillment transitions, courier/tracking, cancellation, return/refund decisions, CSV export and printable invoice | PDF uses browser Print/Save PDF rather than direct generated downloads; no automated refund transfers; invoice legal/tax layout needs business review |
| 7. Customers | Search, profiles/contact/addresses, order history, purchases per currency, blocking/reactivation, session revocation and CSV export | Customer profile history is currently capped at 100 orders; exhaustive UI/accessibility checks are outstanding |
| 8. Discounts | Coupon CRUD, fixed/percentage discounts, minimums, expiry, usage limit, product/category restrictions, activation, checkout enforcement and campaign content | Campaigns are promotional content; no independent automatic campaign pricing engine |
| 9. Inventory | Transactional stock updates, variation stock totals, thresholds, notifications, history, order reservation, cancellation restoration and overselling prevention | One variation per product may be in a cart at once because the existing unique order/product item constraint is retained; return restocking is not implemented |
| 10. Reviews | Delivered-purchase eligibility, pending moderation, approve/reject/delete, approved public reviews and calculated catalog/detail ratings with rating filters | Managed homepage product collections do not yet include calculated ratings |
| 11. Navigation/footer | Editable menu links/dropdowns/order, footer columns, social URLs and contact settings | Static navigation remains until managed menus are configured; arbitrary social icon uploads/selection are not implemented |
| 12. SEO | Stored product/category/page/home metadata, product slugs, Open Graph images, canonical links, favicon, managed pages/categories in sitemap and robots disallow paths | Brand SEO has no dedicated public route; sitemap index for more than 49,999 URLs is not implemented; static brand/category fallback can still supply legacy content |
| 13. Payment/shipping | COD, shipping methods/charges, currency, tax, free-shipping threshold, allowed countries, tracking and quote confirmation | Regional/postcode delivery zones, transaction ledger UI and gateway integrations are absent; gateway payments were explicitly deferred |
| 14. Admin permissions | Separate admin sign-in, Super Admin/Admin/Product/Order/Content roles, stored policies, server authorization, staff creation/blocking/role edits and self/last-owner protection | Full browser coverage of every role and individual action is outstanding |
| 15. Reports | Daily/weekly/monthly/yearly revenue/order chart, CSV exports usable in Excel, printable PDF, dashboard best sellers, order/customer/inventory exports | Dedicated product/customer/inventory/status report dashboards, native XLSX and directly generated PDF reports are absent; charts need a multi-currency selection control |
| 16. Settings | Store identity, logo/favicon/contact/address/currency, tax/shipping/COD, announcement, carousel, footer, robots and maintenance | Email/gateway configuration and complete legacy content migration remain; commerce still has a deployment feature flag |
| 17. Notifications | Persisted new orders, low stock, payment changes and cancellations; read/unread UI | New customer registration and comprehensive admin activity notifications are absent; email delivery is deferred |
| 18. Security/logs | Sessions/CSRF/rate limits, admin authorization, account blocking, activity/stock logs, strict request schemas, upload type/size/signature checks and protected API routes | Password recovery is not implemented without an email service; tracking/refund operations through older account endpoints lack complete admin auditing; uploaded images are not re-encoded/optimized |
| 19. Technical | Existing NestJS/MongoDB/Redis/Next.js architecture, database validators/indexes, transactional writes, existing accounts preserved, errors/loading and pagination on large transactional lists | Content lists are capped at 2,000 with client pagination; full responsive/accessibility/load/recovery testing and operational backups remain |
| 20. Frontend integration | Managed products/prices/visibility, CMS pages, managed homepage, menus/footer/contact/settings and media are read from the backend | Migration of all existing hardcoded manageable content is not complete; public content is refreshed on navigation/reload rather than pushed to already-open tabs |

## Important operating behavior

- Product catalog reads deliberately bypass Redis result caching so old prices, stock or visibility cannot be served after an admin write. Redis remains responsible for sessions and rate limits.
- Main product image is the first gallery path. Uploads accept PNG/JPEG/WebP up to 5 MB, validate the actual signature, and store binary data in MongoDB. `/media/:id` on Next.js forwards only approved image types from the configured backend.
- Editing a product preserves fields the older form does not submit. Products with historical order items cannot be deleted; disable visibility instead.
- The first **enabled** homepage banner or section activates the managed homepage. Hidden drafts can be prepared first. Existing legacy sections are not automatically imported. Once activated, hiding/deleting all sections leaves the managed homepage empty; legacy content will not unexpectedly reappear.
- CMS formatted text is a restricted Markdown-style document rendered as React elements. Raw HTML is not executed.
- Financial status stays compatible with existing records: `PENDING`, `PAID`, `FULFILLED`, `CANCELLED`. Fulfillment separately tracks pending/confirmed/processing/shipped/delivered/cancelled. Each forward stage requires the previous stage. COD collection must have a reference before delivery. Existing externally recorded orders do not restore inventory they never reserved.
- COD creation requires an authenticated cart, `POST /checkout/quote` and that quote's `quoteHash`. The server recalculates totals, rejects changed quotes, reserves stock and consumes coupon usage in a MongoDB transaction. Repeating an order key with the same request returns its original order. Reusing it for different details is rejected.
- Reports currently describe gross paid/fulfilled order totals. Completed external refunds are separate records and are not subtracted from this chart.
- MongoDB must be a replica set or Atlas deployment for admin writes and checkout. A standalone server is insufficient.

## Setup and access

Use Node 22.14 or newer. The repository's `.node-version` records the tested runtime. MongoDB driver 7 and Zod 4 replace vulnerable versions; see the [MongoDB upgrade guide](https://www.mongodb.com/docs/drivers/node/current/reference/upgrade/) and [Zod migration guide](https://zod.dev/v4/changelog).

From `Backend`, install dependencies, run `npm run db:setup`, and start `npm run start:dev`. Schema setup is idempotent and does not delete data. Startup verifies required collections and indexes. From `Frontend`, install dependencies and run `npm run dev` (port 3001). Preserve existing `.env` files.

The requested `elementarymedia05@gmail.com` account has Super Admin access in the configured database. Its generated password is saved in `Backend/.admin-credentials.txt`, which is Git-ignored. Passwords and hashes are not printed in logs. Sign in at `/admin/login` and change the password at `/admin/security`. Customer sign-in/signup and settings are separate at `/login`, `/register`, and `/account/settings`.

`NEXT_PUBLIC_ADMIN_API_ENABLED=true` is enabled in local frontend configuration. Commerce remains behind `NEXT_PUBLIC_COMMERCE_API_ENABLED`. Before enabling it for customers, save real Website Settings, review currency/tax/shipping charges and allowed countries, and enable COD. No business shipping/tax policy has been invented or silently approved. Gateway and email service setup remain deferred by the user.

The local frontend API target is `http://localhost:4000/api/v1`. The earlier Render-targeted local configuration was preserved in the Git-ignored `Frontend/.env.local.before-admin`. This change has not been deployed to Render or Vercel.

For a separate environment, `npm run admin:bootstrap` uses `ADMIN_BOOTSTRAP_EMAIL`, `ADMIN_BOOTSTRAP_NAME`, and `ADMIN_BOOTSTRAP_PASSWORD`. It refuses to overwrite an existing account. To explicitly promote an existing owner account, build first and use `node --env-file=.env scripts/bootstrap-admin.cjs --promote-existing` with its exact `ADMIN_BOOTSTRAP_EMAIL`. New staff accounts can then be managed in the dashboard.

## APIs added

- `/auth/admin/login`; `/admin/access`, `/admin/dashboard`, `/admin/analytics`.
- `/admin/products`, `/admin/inventory/:id`, `/admin/inventory-history`.
- `/admin/orders`, `/admin/orders/:id`; existing `/admin/account/returns/:id` permission integration.
- `/admin/customers`, `/admin/customers/:id`, `/admin/admins`, `/admin/admins/:id`.
- CRUD for `/admin/categories`, `/admin/brands`, `/admin/banners`, `/admin/sections`, `/admin/pages`, `/admin/menus`, `/admin/footer`, `/admin/socials`, `/admin/coupons`, `/admin/campaigns`, `/admin/settings`, `/admin/roles`.
- `/admin/activity`, `/admin/notifications`, `/admin/uploads`, `/admin/reviews`.
- `/content`, `/content/pages/:slug`, `/content/media/:id`, `/content/sitemap`, `/categories`, `/categories/slug/:slug`, `/products/slug/:slug`.
- `/cart` and item/coupon mutations; `/checkout/quote`; `POST /orders`; public/submitted `/products/:id/reviews`.

## Verification

Run `npm test`, `npm run typecheck`, `npm run build` in Backend and `npm test`, `npm run typecheck`, `npm run lint`, `npm run build`, `npm run test:e2e` in Frontend.

`node --env-file=.env scripts/test-admin.cjs --all` runs the real integration suites. Every test uses its own explicitly named test database and Redis prefix. The admin suite covers authorization/CSRF, CRUD/preservation, immediate catalog visibility, stock history, CMS, COD calculations, coupon enforcement, retries, concurrent stock reservation, cancellation restoration, media, shipment transitions, review moderation and session revocation.

`node --env-file=.env scripts/check-admin-browser.cjs` runs real Chromium against temporary Next.js and NestJS servers with an isolated MongoDB database. It does not intercept requests or use the fixture API. It covers admin sign-in, product creation/editing, CMS publishing, rendered desktop/mobile product lists and customer COD checkout. The existing 68-test Playwright regression suite uses a fixture API and is a separate check; it cannot prove real database integration.

Passing these checks does not close the remaining requirements in the table or prove production deployment. No deployment or real customer purchase/refund was performed.

### Recorded results

- Backend: 56 unit tests; 41 real integration tests across four suites; typecheck and build passed.
- Frontend: 43 unit tests; typecheck, lint and production build passed.
- Existing Playwright regressions: 65 of 68 passed in the full run. The three failures were resolved through selectors for the new admin controls and cold-route readiness checks; the four affected desktop/mobile checkout/admin scenarios then passed in a targeted rerun.
- Real API/browser runner: passed, including the rendered mobile table and customer order detail; desktop/mobile screenshots were visually inspected.
- Security: frontend full dependency audit and backend production dependency audit reported zero vulnerabilities. Backend development-only tooling still has moderate advisory chains; no forced tooling downgrade was applied.
- The configured Super Admin's generated credentials were verified both through the real authentication service and a browser sign-in to the running local production build at `http://localhost:3001/admin/login`. The local backend runs on port 4000.
