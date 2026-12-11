# Admin/CMS verification — 11 December 2026

This records the earlier CMS audit. See [the subsequent product management report](product-management-test-report.md) for the current product features, database counts and latest verification.

The existing storefront is now managed through the real admin API and MongoDB. The configured application database was migrated; these source changes have **not** been deployed to Render/Vercel.

## Changes and fixes

- Imported existing products' missing metadata and all existing website content into editable records. The application database contains three products, 43 brands, one category, three banners, 13 sections, three videos, three articles, two pages, a menu, three footer columns and settings. Prices, stock, IDs and existing edits were preserved. Fictional endorsements remain hidden drafts.
- Removed frontend business-content registries and product/image fallbacks. Clearing images/content, hiding records and deleting records no longer restores source defaults. Migration does not recreate deliberate deletions on restart.
- Completed product controls, multiple-image uploads, gallery previews/reordering/removal, availability/visibility, brand/category selection, FAQs, use cases, accessories, videos and merchandising flags.
- Connected homepage templates, banners, announcements, brands/logos, navigation/dropdowns, footer/contact, pages, blogs, videos, WhatsApp, sign-in copy and SEO to saved data. New pages/articles need no build. Open customer tabs check for updates every 10 seconds/on focus.
- Added chunked uploads, GridFS storage, file/owner validation, temporary-upload expiry and ranged media playback. Increased the database socket timeout for larger transfers.
- Fixed a production-only timing exposure: changing a product filter immediately after saving could reopen stale cached data and restore an older gallery. Product/content list editing now waits for fresh data. CMS PATCH also preserves omitted fields from older editors. Duplicate direct/library video assignments render once.
- Kept customer/admin session separation, role checks and the previously requested same-origin transport/no-CSRF/all-origin policy.

## Executed checks

| Check                                                       | Result                                                                                          |
| ----------------------------------------------------------- | ----------------------------------------------------------------------------------------------- |
| Backend unit tests                                          | 68 passed                                                                                       |
| Backend typecheck/build                                     | Passed                                                                                          |
| Backend real MongoDB/Redis integration                      | All 52 cases verified across five suites; the six CMS cases passed on their standalone rerun    |
| Frontend unit tests                                         | 51 passed; obsolete environment-number tests removed because WhatsApp is now a database setting |
| Frontend lint/typecheck/production builds                   | Passed                                                                                          |
| Complete desktop/mobile Playwright regression suite         | 68 passed                                                                                       |
| Affected commerce/admin/video regressions after final fixes | 28 passed                                                                                       |
| Real API/browser admin and customer flow                    | 70 grouped checks passed, zero captured application errors                                      |
| Production frontend + real isolated API/database CMS flow   | 13 grouped checks passed, zero captured errors/5xx                                              |
| Saved owner credentials + migrated application database     | 23 read-only browser checks passed                                                              |

The full real browser flow included staff/customer login, signup, both logout directions, both password changes, restricted roles, every admin destination, product CRUD/upload, generic content CRUD, wishlist/cart, COD checkout, inventory reservation, order updates/invoice, profile, addresses and saved UPI details. Staff/customer identities coexist in one cookie jar.

The production CMS flow added a new product, uploaded multiple images and a real generated WebM clip, played it in Chromium, edited rich details/prices/gallery, set stock to zero, verified purchase blocking, hid/republished the product, and verified the database and rendered image. It also created a subcategory and featured collection; edited imported services/about/statistics/FAQs; tested banners, section ordering/visibility, open-tab updates, video source selection, duplicate video assignments, blog CRUD, logos, nested navigation, contact/footer/announcement/SEO settings, loaded images and responsive geometry at 320/360/768/1440 pixels.

The saved-owner check used the credentials in the ignored backend credential file. It verified existing records and public home/catalog/category/blog/page/product/login/register rendering at mobile/tablet/desktop widths. All current homepage images and internal navigation anchors resolved. Desktop and mobile screenshots were visually inspected. That verification did not submit content/order changes.

The last combined backend run passed 51/52 cases; its 5 MB transfer case exceeded the time budget while other database/browser work ran concurrently. The six-case CMS suite then passed alone in 85.6 seconds with a suitable transfer-test deadline. Bulk remote CRUD also uses a longer test budget. These harness timing adjustments do not relax API response, data-integrity, authorization or file-byte assertions.

The fixture suite is separate from the real database tests. Its payment/recovery scenarios validate frontend behavior against fixtures; they do not prove a live gateway or email provider. Disposable test databases, Redis prefixes and diagnostic sessions are cleaned up.

## Diagnostics and limits

An earlier development CMS run logged a third-party YouTube `compute-pressure` permission-policy diagnostic. It is recorded separately from application errors; the final production CMS run captured none. The fixture development server also emitted a stream-write diagnostic during client navigation cancellation and image LCP recommendations; the assertions passed. The real production CMS run had no captured application exceptions or local 5xx responses.

No live gateway charge, automatic refund transfer or email was attempted. Those providers remain unconfigured/deferred; actual COD operations were tested in isolated data. Existing shipping/tax/COD policy must be configured before enabling commerce. Native XLSX/generated PDF reports and unrestricted arbitrary component/layout creation are outside this CMS completion.

Deploy both Backend and Frontend to activate the new code publicly. Backend schema setup and the runtime content directory are required; startup performs the idempotent content import. Keep Vercel's API URL pointed at the absolute Render backend. See [admin setup/release instructions](admin-panel-status.md).

## Repeat commands

Use Node 22.14+. From Backend:

```text
npm run typecheck
npm test
npm run build
node --env-file=.env scripts/test-admin.cjs --all
node --env-file=.env scripts/check-admin-browser.cjs
node --env-file=.env scripts/check-admin-browser.cjs --cms-only
node --env-file=.env scripts/check-site-content-browser.cjs
```

The site-content checker uses real saved owner credentials and application records read-only. Other integration/browser runners use isolated databases. Run browser scripts sequentially when they share a build directory/port.

For production CMS verification, first build Frontend with API `http://localhost:4204/api/v1`, app URL `http://localhost:3204`, and admin/commerce/search flags enabled, then run `node --env-file=.env scripts/check-admin-browser.cjs --cms-only --production` from Backend. Restore the normal frontend build configuration afterwards.

From Frontend:

```text
npm run lint
npm run typecheck
npm test
npm run build
npm run test:e2e
```

Ignored evidence is under `Backend/test-results/real-browser/`, `Backend/test-results/site-content/` and the frontend Playwright report directory. No credentials/cookies are printed in those reports.
