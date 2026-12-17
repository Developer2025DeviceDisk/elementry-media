# Product/category synchronization

Investigated 17 December 2026.

## Observed cause

The configured MongoDB database contains the newly created **Sony 4K Professional Video Camera** in category `show` with `status: inactive` and `active: false`. Its absence is caused by its publication state, not a failed database insert or a category mismatch. The live Render API and Vercel API proxy both return the same three active products; the live `/categories/show` page also excludes the inactive product.

The product editor exposed both **Visible / enabled** and **Product status**. Either could make a saved product inactive. A successful save closed the editor without explaining whether the product had been published. An active product could also be submitted without a category.

## Changes

- Products now have one publication control: **Product status**. New products default to **Active — published**. Draft and Inactive remain intentional unpublished states.
- Publishing through the editor requires selecting a category. The editor waits for category options to load and reports an options-fetch error before allowing a save.
- The editor explains publication behavior and warns if the selected category is hidden.
- Save confirmation uses the backend's saved result, states whether the product was published, and offers **View on website** for published products. Errors never show a success message.
- Product mutations invalidate product lists/details, managed content, inventory and the dashboard as appropriate.
- Existing database-backed category filtering, uncached public reads and storefront revision polling are preserved. An open storefront checks for changes every ten seconds and refreshes server-rendered pages and mounted product queries. Updates depend on a healthy backend/network; hidden tabs refresh when visible again.

Admin save and public catalog reads use the same MongoDB `products` collection. Prices are stored as BSON Decimal128. Categories/subcategories use category slugs, with descendants included when querying a parent category. Product images remain backend-managed upload paths. No product fixtures or frontend SKU lists supply newly created catalog records.

## Repeatable verification

Use Node 22.14 or newer. From `Backend`, build the API and run:

```powershell
npm run test:admin -- --all
```

For real production browser testing, first build `Frontend` with `NEXT_TEST_BUILD=browser`, `NEXT_PUBLIC_API_URL=http://localhost:4204/api/v1`, `NEXT_PUBLIC_APP_URL=http://localhost:3204`, and admin/commerce/search flags set to `true`. Then from `Backend`:

```powershell
node --env-file=.env scripts/check-admin-browser.cjs --products-only --production --isolated-build
```

The browser runner uses a unique disposable database and Redis prefix. It does not mutate the configured live product database. The new `exercise-product-sync-browser.cjs` checks default publication, required category, exact database values, appearance on an already-open category page, and editing name/description/price/image/category across separate customer sessions without navigation or manual reload. The remaining product flow covers real uploads, drafts, publishing, subcategories, search, homepage collections, inventory, checkout, duplicate/stale-save errors and responsive layouts.

Verified in this investigation: backend production build and 68 unit tests; frontend production build, TypeScript, ESLint and 51 unit tests; all six real MongoDB/Redis integration suites (59 tests). The first restricted run hit DNS/service-access errors; rerunning with network access passed all integration tests.

The targeted admin create/update/order/deletion regression also passed on desktop Chromium and mobile Chromium (2 tests using the fixture API). These fixture tests supplement the real database checks above.

The final rebuilt production browser run passed all 12 grouped product checks, including the new open-category creation and category-move/update checks. It recorded zero browser errors and zero third-party diagnostics in `Backend/test-results/real-browser/products-results.json`. Responsive checks covered 360, 768 and 1440 pixels. The runner also confirmed real uploaded image persistence, exact edited prices, draft exclusion/publication, checkout stock reservation, permanent deletion, duplicate SKU rejection and stale-editor conflict protection.

## Deployment and the existing product

These working-tree changes have not been deployed. Deploy the reviewed Backend from `Backend` and Frontend from `Frontend` so the current synchronization implementation reaches production. Preserve the existing backend MongoDB/Redis configuration. Set the production frontend's `NEXT_PUBLIC_API_URL=https://elementry-media.onrender.com/api/v1` and canonical `NEXT_PUBLIC_APP_URL=https://elementry-media-indol.vercel.app` before building. The browser proxy and server catalog reads must target the same upstream; local `.env.local` points at localhost and must not be used as production configuration.

To publish the existing Sony product, edit it in Admin, keep category **Show**, choose **Active — published**, and save. This investigation did not change the publication state of existing live records. After deployment, subsequent Active product additions and edits require only an admin save; no frontend product edits or redeployment are needed per product.
