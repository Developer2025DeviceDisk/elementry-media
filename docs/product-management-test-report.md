# Product management verification — 11 December 2026

Product management uses the existing admin panel, NestJS API, MongoDB database and GridFS storage. Source changes are local; Render/Vercel have not been redeployed.

## Delivered functionality

- The product editor saves name, unique SKU/URL slug, brand, category/subcategory, short/rich descriptions, exact regular/sale prices, currency, images, videos, specifications, features, use cases, FAQs, accessories, dimensions, weight, material, stock, variation attributes, tags, related products, merchandising labels and SEO metadata.
- Products have independent Active, Draft and Inactive states. Legacy records without a status remain compatible. Admins can privately preview drafts. Customer reads, search, related items, wishlist and homepage collections exclude unpublished products.
- The product table includes thumbnails, SKU, category, price, stock and status, with View/Edit/Delete, search, status/stock/category/brand filters, sorting and pagination. Selection supports up to 100 products across pages for publish/draft/deactivate/delete actions.
- Multiple image uploads persist in MongoDB GridFS. The first image is the main image; gallery controls reorder/remove images and accept replacements. Images remain available after both panels reload.
- Automatic availability uses stock. Manual unavailable and confirm-availability modes block purchasing even when physical stock is positive. The API enforces these rules independently of the buttons. Transactional checkout reserves total and selected-variation inventory; idempotent retries do not reduce stock twice.
- Parent-category listings include descendant subcategories. Related products retain the selected order and show only published records. Featured, Trending, Best Seller and New Arrival labels feed automatic homepage collections.
- Editors load a fresh private record and submit its version with `If-Match`. A later inventory/product change causes a conflict instead of overwriting newer data. Known conflict messages explain duplicate SKU/slug, stale editing and protected deletion; unknown server diagnostics stay hidden.
- Permanent deletion requires confirmation. Products with order history must be deactivated instead. Bulk deletion is atomic: an ordered item prevents the entire batch from being deleted. Deleting unused products removes their related-product and curated-section references.

## Issues corrected

Previously there was no distinct draft state, private draft preview, explicit subcategory/related-product selection or bulk product workflow. Public queries and wishlist serialization did not consistently handle all product metadata. A direct API request could purchase an on-request product with positive stock despite the disabled storefront button. These paths now share publication/availability rules.

Other fixes include automatic creation of missing merchandising collections without inserting inventory, the previously unimplemented featured-products API, manual out-of-stock dashboard counts, product filter accessibility names, editor closure after deleting its product, and actionable product conflict messages. Product actions now wait for the debounced search and matching results; previously a search could finish while a confirmation was open and unmount it. Empty homepage product groups retain their navigation anchors.

## Executed checks

| Check                                                    | Result                                                                                                  |
| -------------------------------------------------------- | ------------------------------------------------------------------------------------------------------- |
| Backend unit tests                                       | 68 passed                                                                                               |
| Backend MongoDB/Redis integration                        | 58 passed across six suites                                                                             |
| Final product integration rerun                          | All six passed, including featured reads, dashboard availability and migration idempotency              |
| Frontend unit tests                                      | 51 passed                                                                                               |
| Desktop/mobile Playwright regressions                    | 68 passed                                                                                               |
| Backend typecheck and build                              | Passed                                                                                                  |
| Frontend lint, formatting and production builds          | Passed                                                                                                  |
| Production product browser flow with actual API/database | 10 grouped checks passed; no captured unexpected console errors, browser exceptions or application 5xx  |
| Production CMS/media regression                          | 13 grouped checks passed, including uploaded WebM playback, stock-zero enforcement and open-tab updates |
| Saved owner login and current application database       | 23 read-only browser checks passed                                                                      |

The complete production admin/customer run passed all **70 grouped checks** with zero captured application errors. It covered every admin destination, generic content CRUD, both simultaneous panel identities, wishlist/cart, COD orders and stock, invoices/order updates, profile/address/UPI management, signup, both logout directions, both password changes and restricted access for all four staff roles. The delayed-search deletion regression also passed separately on desktop and mobile with simulated API latency. The final build was restored to the normal local environment after verification.

The production product flow created a fully populated draft with two real image uploads, previewed it, published it, verified catalog/category/subcategory/brand/search/related/homepage rendering, edited metadata and images, refreshed both panels, tested both manual availability modes, and completed a customer COD order. It also exercised filters, bulk deactivation/republishing/deletion, confirmation cancellation, historical-order protection, duplicate SKU errors and stale-editor conflicts. Product table, editor and detail geometry passed at 360/768/1440 pixels. Loaded product images were checked for nonzero natural dimensions.

The integration suites use real MongoDB/Redis, disposable database names and separate Redis prefixes. The browser product flow also uses actual admin/customer logins and real servers without API interception. The 68-case desktop/mobile suite uses fixtures; its payment-provider scenarios do not prove real provider integration.

Desktop product-table and full-editor screenshots were visually inspected. The CMS run recorded one compute-pressure permissions-policy diagnostic inside the external YouTube player, with no application errors. The fixture development-server run logged one interrupted stream write during navigation and development-only image/performance warnings; all 68 cases passed. Those diagnostics were absent from the production product flow.

## Application database

Applied the additive validators/indexes and one-time `product-collections-v1` migration to the configured application database. Repeating the migration added no duplicates. A before/after comparison verified that all three existing product documents were unchanged, including stock, prices, images and IDs. There are now 16 managed homepage sections. No test product, customer, order or inventory was inserted into that database. The saved owner check submitted no content/order changes.

Product updates are read from MongoDB without stale catalog caching. Existing customer pages check the content/product revision every 10 seconds and on focus; new navigation/refresh reads current data. Empty collections contain no invented products. Explicitly hidden or deleted homepage sections are respected on restart.

## Repeating the checks

Use Node 22.14+ and installed dependencies/Chromium. From Backend, `node --env-file=.env scripts/test-admin.cjs --all` runs all integration suites using the configured service connections and isolated test databases. Run `npm run typecheck`, `npm test` and `npm run build` there. From Frontend, run `npm test`, `npm run lint`, `npm run format:check`, `npm run typecheck`, `npm run build` and `npm run test:e2e`.

For the production product browser flow, first build Frontend with `NEXT_PUBLIC_API_URL=http://localhost:4204/api/v1`, `NEXT_PUBLIC_APP_URL=http://localhost:3204`, and the admin/commerce/search feature flags set to `true`. Then run `node --env-file=.env scripts/check-admin-browser.cjs --products-only --production` from Backend. Do not change the normal `.env.local` for this check; pass temporary process environment variables. The runner starts/stops its own servers and removes its test database and Redis namespace. Screenshots/results are in ignored `Backend/test-results/real-browser/`; the current-owner check uses `scripts/check-site-content-browser.cjs`.

## Deployment and remaining limits

Deploy both applications to expose these source changes on the public site. The database upgrade is already applied to the configured database. For another deployment/database, run the compiled `node scripts/setup-mongodb.cjs` before starting the backend; content/product collection migration runs at startup. The source-checkout equivalent is `npm run content:migrate`.

On Vercel keep the absolute Render API URL, canonical frontend URL and `NEXT_PUBLIC_ADMIN_API_ENABLED=true`, then rebuild. Product content edits after deployment require only saving in Admin. Retain the existing cookie/proxy configuration described in [production-cors.md](production-cors.md).

The normal local configuration still has commerce disabled; it was not silently enabled. Checkout requires `NEXT_PUBLIC_COMMERCE_API_ENABLED=true` plus valid business shipping/tax/COD settings. The real checkout test used isolated COD settings. External payment charges, email delivery and provider refunds remain unconfigured and were not exercised. No real money transfer was attempted. No remaining failure is known in the tested product-management flows; the deployed Render/Vercel version remains unverified for this release.
