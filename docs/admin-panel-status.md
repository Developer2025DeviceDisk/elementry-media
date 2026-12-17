# Admin and website content management

See the [17 December synchronization fix and functional test report](cms-synchronization-report.md) for the shared About Us source, automatic refresh behavior, category images and latest verification.

Updated 11 December 2026. See [the product management report](product-management-test-report.md) for the latest product functionality and verification, and [the CMS test report](admin-cms-test-report.md) for the earlier full-content audit.

## Editing the website

| Content                         | Admin destination                                                      | Controls                                                                                                                                                                                                                                                                                                      |
| ------------------------------- | ---------------------------------------------------------------------- | ------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| Products                        | `/admin/products`                                                      | Names, SKU, slug, brand/category selectors, descriptions, exact prices/discounts, stock, availability, visibility, multiple images, main/gallery image order/removal, uploaded/linked videos, features, specifications, use cases, FAQs, accessories, dimensions, variants, tags, merchandising flags and SEO |
| Banners                         | `/admin/manage/banners`                                                | Desktop/mobile images, alternative text, copy, buttons, captions, icons, visibility and display order                                                                                                                                                                                                         |
| All homepage sections           | `/admin/manage/sections`                                               | Statistics, selected/flagged products, videos, about copy, partner/client cards, services/values, brands, testimonials, blog, FAQ, categories and contact blocks; headings, descriptions, content, cards, links, supported layouts, backgrounds, order and visibility                                         |
| Announcements and site identity | `/admin/manage/settings`                                               | Multiline scrolling announcements, pause control, autoplay interval, logo/brand text, favicon, contact details, WhatsApp number, footer/copyright, catalog/blog headings, customer sign-in marketing copy, SEO and maintenance                                                                                |
| Video library                   | `/admin/manage/videos`                                                 | Upload MP4/WebM or use YouTube/Vimeo/direct video links; thumbnail, source, associated product SKUs, homepage inclusion, visibility and order                                                                                                                                                                 |
| Brands                          | `/admin/manage/brands`                                                 | Names, logos, official links, descriptions, visibility, order and SEO used by brand catalog pages                                                                                                                                                                                                             |
| Categories                      | `/admin/categories`                                                    | Categories/subcategories, parent selector, description, image, visibility, order and SEO                                                                                                                                                                                                                      |
| Pages                           | `/admin/manage/pages`                                                  | Rich content, dynamic `/pages/:slug` routes, contact template, visibility, order and SEO                                                                                                                                                                                                                      |
| Blog                            | `/admin/manage/blogs`                                                  | Articles, images, excerpt, category/read-time labels, rich content, dynamic article routes, visibility, order and SEO                                                                                                                                                                                         |
| Navigation/footer/socials       | `/admin/manage/menus`, `/admin/manage/footer`, `/admin/manage/socials` | Links, nested links/dropdowns, ordering, visibility, footer columns and social destinations                                                                                                                                                                                                                   |
| Promotions                      | `/admin/manage/campaigns`, `/admin/coupons`                            | Campaign content, image, destination and schedule; existing coupon rules and checkout enforcement                                                                                                                                                                                                             |

The existing teal/navy design, hero carousel, product gallery and video carousel remain. Rich content supports headings, paragraphs, emphasis, lists and safe links; raw HTML does not execute. Functional interface labels and supported component templates remain application code. Adding or changing website content within these templates needs no code change or rebuild.

## Existing data and persistence

The configured application database now contains the existing three products plus 43 brands, one category, three banners, 16 homepage sections, three videos, three articles, two pages, a main menu, three footer columns and website settings. No fake inventory, orders, social accounts or promotions were inserted.

The previously fictional client/testimonial examples are editable **hidden drafts**, with disclosures retained. They are excluded from public content until explicitly enabled.

`Backend/content/site-content.json` is an archival migration input, not a frontend fallback. Startup imports it once and records `site-content-v1`. Existing matching records and commercial data are preserved; missing optional metadata on the three known products is backfilled. Explicitly empty arrays are preserved. Deleted content is not recreated on restart. Older CMS PATCH clients retain fields they omit instead of erasing newer data.

The storefront reads the database through the public API. Deleted/hidden records disappear from public reads; hidden product/article/page routes show not-found. Newly created blog/pages are dynamic routes and need no deployment. Open customer pages check for changed content every 10 seconds and on focus; updates refresh server data while retaining client state. Product reads bypass stale catalog caching.

Products support Active, Draft and Inactive status, private previews, explicit subcategories and related products. The product table supports search, category/brand/status/stock filters, sorting, pagination and bulk publish/draft/deactivate/delete. Manual unavailable/on-request settings block cart and checkout APIs even when physical stock is positive. Variation stock determines total stock. Fresh-record editing and version checks prevent an older editor from restoring stale stock or content.

Products with order history cannot be deleted; deactivate them instead. Permanent deletion requires confirmation and cleans related/curated product references. Referenced brands/categories require reassignment before deletion or changing identifiers. These checks protect existing relationships.

The additive product migration preserves all three existing product records and provides the missing Trending, Best Seller and New Arrival homepage collections, bringing the managed-section count to 16. All four merchandising labels populate their respective published homepage collections automatically. Empty groups keep navigation anchors and show no dummy inventory. Existing section visibility/deletion choices remain respected.

## Media and video behavior

Uploads accept PNG/JPEG/WebP up to 5 MB each and MP4/WebM up to 64 MB. The browser sends 2 MB parts through the same-origin proxy; the server verifies ownership, size and file signatures, stores completed media in MongoDB GridFS and expires temporary parts. Video responses support byte ranges and seeking. New upload URLs are immutable; selecting a new image changes the stored URL.

For homepage video sections, choose **Video collection source**: homepage entries from the library, or only the section's custom list. Clearing a custom list keeps it empty. Product-specific videos and active library videos assigned to the SKU render on the product page. Only the active carousel player mounts.

## Authentication and access

Customer routes are `/login`, `/register` and `/account`; staff routes are `/admin/login` and `/admin`. They use separate cookies, Redis namespaces and client stores. Customer credentials cannot authorize admin operations. Staff role permissions are enforced by the backend, including the new blog/video resources. Logout and password changes stay within the intended panel.

The saved owner credentials remain in the Git-ignored `Backend/.admin-credentials.txt`. Use `/admin/security` to change the owner password. Credentials are excluded from the Docker build context and test reports.

The previously requested all-origin credentialed CORS policy and removal of CSRF enforcement remain in effect. Browser API requests use `/api/v1/` on the frontend origin; the Next.js rewrite forwards to the configured backend. Keep `NEXT_PUBLIC_API_URL` an absolute backend URL, not the frontend URL or `/api/v1`.

## Release and operating limits

These code changes have not been deployed to Render/Vercel. Deploy both applications before using the new editors on the public site. On Render, build the backend and run `node scripts/setup-mongodb.cjs` to update validators/indexes, then start `node dist/main.js`; content migration runs automatically. The equivalent local command is `npm run content:migrate` from Backend. The Docker runtime now includes the content snapshot.

On Vercel set `NEXT_PUBLIC_API_URL=https://elementry-media.onrender.com/api/v1`, the canonical frontend URL, and `NEXT_PUBLIC_ADMIN_API_ENABLED=true`, then redeploy. Content changes thereafter require only Save in Admin.

When using production Secure cookies behind Render, configure trusted ingress addresses/CIDRs in `TRUST_PROXY` so the API recognizes HTTPS. The same-origin transport supports SameSite=Lax; see [the cookie/proxy guide](production-cors.md). The old `NEXT_PUBLIC_WHATSAPP_NUMBER` setting is no longer used; change the number in Website Settings.

COD, order/inventory management, customer accounts and panel isolation were exercised against the real API/database. Existing payment gateways, email/password recovery delivery and automatic external refund transfers remain unconfigured/deferred. No real charge, refund transfer or email was sent. Review actual shipping/tax/COD policy before enabling checkout; migration did not invent business policies. Broader reporting limits remain: CSV/print-to-PDF rather than native XLSX/generated PDF, and management content lists capped at 2,000 records.
