# Admin/storefront synchronization — 17 December 2026

## Confirmed cause

The deployed Vercel same-origin API proxy and Render public API returned the same content revision and settings. A read-only owner login confirmed that Admin > Pages > About Us, the public `/content/pages/about` endpoint, and the configured `elementry` MongoDB database contained the same saved edit. Neither the database connection nor the proxy was losing the save.

The homepage's About navigation points to `/#about`. That section was an independent imported record retaining the original copy, while `/pages/about` used the edited page. In addition, pages were excluded from the public content response's change detection, so editing a page could not refresh an already-open page. The provider refreshed server components without invalidating mounted RTK Query product/search results, and acknowledged a change before its server refresh succeeded. Category images were accepted and saved but omitted from the public category UI. Brand descriptions were missing from filtered catalog introductions.

## Implemented behavior

- Link the original imported About section to the managed About Us page. An idempotent startup upgrade connects existing records without changing their text, recreating deletions, or overriding an explicitly independent source. New installations receive the same link.
- Any homepage section can select a managed page as its content source in its editor. The editor explains the source and hides its independent content field while linked. Hiding/deleting the source removes the linked section instead of restoring old copy. Choosing the section's own content explicitly detaches it.
- Include pages, product identities/update timestamps, and review changes in a deterministic revision fingerprint. Deleting an older record is detectable even when another record retains the greatest timestamp.
- Keep public server reads and browser API requests uncached. Refetch mounted catalog, search, cart, wishlist and review queries when CMS changes are detected; refetch queries when a view mounts. Recheck content on navigation, focus, visibility restoration, reconnection, and every ten seconds while visible. Compare with the rendered snapshot until a server refresh commits, allowing retry after interruption.
- Render saved category images in category pages and homepage category cards; render saved brand descriptions on filtered catalog views. Uploaded assets retain immutable media IDs, so replacing a photo changes its URL.
- Retain database-backed banners, sections, products, descriptions, galleries, video library, categories, brands, pages, blogs, navigation, footer columns, socials, promotions and settings. The archival import file remains a one-time migration source rather than a storefront fallback.

An open visible tab normally catches a save within the next ten-second check plus API/render time. Returning to a hidden tab checks immediately. A fresh page request fetches current data. During an outage the last rendered content remains until requests recover.

## Verification

The new production browser exercises perform actual admin UI saves, uploads, visibility changes and deletions against Nest, MongoDB and Redis. Visitor tabs use a separate anonymous browser context for the About/product/banner synchronization checks. Test data lives in generated `browser_test_*` databases and isolated Redis prefixes, which the runner removes. These are real API/database tests, distinct from fixture regressions.

The suite verifies:

| Managed content   | Functional assertions                                                                                                                     |
| ----------------- | ----------------------------------------------------------------------------------------------------------------------------------------- |
| About Us          | Page edit updates both already-open `/pages/about` and `/#about`; repeated saves; reload persistence; unpublish/republish                 |
| Products          | Name, exact price and uploaded photo reach open detail, server catalog and RTK search; actual image loading; reload persistence; deletion |
| Product details   | Rich descriptions, features, FAQs, accessories, galleries/reordering/removal, stock blocking and uploaded video playback                  |
| Banners           | Saved headline and media appear without reload, image loads at desktop/mobile widths, reload persistence                                  |
| Categories        | Parent/child assignment, product filtering, name/description/image updates on an open category page and after reload                      |
| Homepage sections | Services, About, statistics, FAQs, featured collections, display order, hiding and republishing                                           |
| Videos            | Real uploaded WebM playback, library assignment, source selection, deduplication and visibility                                           |
| Blogs             | Article create/edit/hide/delete and actual public routes                                                                                  |
| Brands            | Saved name, logo, description and public catalog destinations                                                                             |
| Header/navigation | Saved logo and nested destinations                                                                                                        |
| Settings/contact  | Phone, announcement, footer copy and SEO title                                                                                            |
| Footer columns    | Create/edit/delete with live links on an already-open storefront                                                                          |
| Social links      | Create/edit/delete with updated destinations on an already-open storefront                                                                |
| Campaigns         | Create/edit/delete, description and image on an already-open homepage                                                                     |
| Pages             | Dynamic publication and deletion of an already-open route                                                                                 |

The real CMS API integration suite additionally checks the existing-record link upgrade, preservation of explicit independent content, invalid source rejection, blank content, revision changes, deleted/hidden pages, migration idempotence, upload ownership, exact media bytes and range requests.

Final executed results:

| Check                                                                                             | Result                                                                                   |
| ------------------------------------------------------------------------------------------------- | ---------------------------------------------------------------------------------------- |
| Backend unit tests                                                                                | 68 passed                                                                                |
| Frontend unit tests                                                                               | 51 passed                                                                                |
| Real MongoDB/Redis CMS integration                                                                | 7 passed                                                                                 |
| Real MongoDB/Redis admin and product integration                                                  | 21 passed                                                                                |
| Full desktop/mobile fixture browser regression                                                    | 68 passed                                                                                |
| Real API/database CMS browser suite, production frontend                                          | 24 grouped checks passed; no captured application errors or third-party diagnostics      |
| Final production synchronization suite, including customer cart/wishlist and page source selector | 9 grouped checks passed; no captured application errors or third-party diagnostics       |
| Backend typecheck/build                                                                           | Passed                                                                                   |
| Frontend lint/typecheck/format check                                                              | Passed                                                                                   |
| Production frontend builds, isolated test configuration and restored normal local configuration   | Passed                                                                                   |
| Existing local application, saved owner and current About data                                    | Browser verified homepage/page after reload and matching admin editor; no runtime errors |

Production browser evidence is in `cms-results.json` and `sync-results.json`. Desktop/mobile homepage screenshots were generated, and the mobile screenshot was visually inspected. Each visible homepage image loaded; layouts fit 320/360/768/1440 pixels. The fixture development server logged stream-write diagnostics during canceled client navigation and image-loading recommendations; its 68 assertions passed. Both real production browser suites captured no application errors.

An initial added category assertion used the wrong field label; the selector was corrected to `Category image`, and the complete 24-check production suite then passed. The initial restricted build/Vitest attempts could not spawn workers (`EPERM`); both passed when run with the required process permissions. These were harness/environment issues, and no functional assertion was removed or weakened.

The existing local backend had retained its previously loaded code. The verified Elementry processes on ports 4000 and 3001 were restarted on the corrected source/build. Backend startup linked the existing About section to its page in the configured database. The user's saved text, prices and catalog records were preserved. The frontend's normal `.env.local` values were preserved and its production build was restored after the isolated tests. The local site is running at `http://localhost:3001`.

## Release

The source fix requires an initial deployment of **both Backend and Frontend**. Backend startup applies the About source upgrade automatically. Content edits after that release require only Save in Admin; no rebuild/redeployment is needed for subsequent content changes.

Keep Vercel's Root Directory at `Frontend` and `NEXT_PUBLIC_API_URL=https://elementry-media.onrender.com/api/v1`. The same configured upstream supplies server rendering, media and the browser API proxy. Deploy Backend from `Backend`, preserving the existing MongoDB database and Redis configuration. Deploy the backend first so it accepts `sourcePageId` before the new editor is used.

These repository changes have not been deployed to the public Vercel/Render services. Deployed HTTP endpoints were inspected read-only; mutable functional checks used isolated data. The local backend startup applied the About reference upgrade to the configured database, as described above.

Repeat the real production browser test by building Frontend with `NEXT_TEST_BUILD=browser`, `NEXT_PUBLIC_API_URL=http://localhost:4204/api/v1`, `NEXT_PUBLIC_APP_URL=http://localhost:3204` and admin/search/commerce flags enabled, then running from Backend:

```text
npm run build
node --env-file=.env scripts/check-admin-browser.cjs --cms-only --production --isolated-build
```

Run `--sync-only --production` for the focused synchronization suite; that mode also uses the separate `.next-browser` build. Restore the normal frontend build environment afterward. Browser evidence is written to the ignored `Backend/test-results/real-browser/cms-results.json`, `sync-results.json` and desktop/mobile screenshots in the same directory. No credentials or cookies are included.
