# Project testing report

Verified on 11 December 2026 with Node 22.14.0.

The implemented local admin, account, catalog and COD flows were exercised against real MongoDB/Redis, as well as through the existing fixture-based browser suite. This is not a production deployment sign-off. The outstanding capabilities in [the admin audit](admin-panel-status.md) still apply.

## Results

| Check | Result |
| --- | --- |
| Backend `npm test` | 56 passed across 10 suites |
| Backend `npm run typecheck` and `npm run build` | Passed |
| Backend real integration runner, `node --env-file=.env scripts/test-admin.cjs --all` | 44 passed across four suites |
| Frontend `npm test` | 43 passed |
| Frontend `npm run lint` and `npm run format:check` | Passed |
| Frontend final production build and typecheck | Passed after the final search dropdown fix |
| Frontend Playwright suite and targeted reruns | First full run: 66/68; second full run: 67/68. After fixes, all eight affected login/search/checkout/blog desktop/mobile scenarios passed. No single fully green 68-test run was recorded after the final fixes. |
| Real Chromium/API/database runner, `node --env-file=.env scripts/check-admin-browser.cjs` | 55 checks passed; no captured application console errors, page exceptions or local server 5xx responses |
| Read-only database/Redis connection check | Both reachable |
| Read-only `scripts/check-catalog-assets.cjs` | Three active products; 16 published image references and 16 fallback image assets checked; none missing |
| `npm audit --omit=dev`, both applications | Zero reported production dependency vulnerabilities |
| `git diff --check` | Passed |

The backend has no configured lint script. Unit tests deliberately simulate unavailable Redis; their cache fallback warnings are expected. Browser permission tests deliberately produce 401/403 responses, which are excluded from console-error failures.

## Actual flow coverage

- Authentication: registration, login/logout, session rotation/revocation, password changes, CSRF, account isolation, customer access denial, all five staff roles, staff creation and role changes, configurable permissions and self-block protection.
- Products: create/edit/delete, field preservation, strict input validation, public price/visibility updates, browser image upload and public rendering, image signatures/bytes, deletion protection for order history, exact monetary values and database uniqueness constraints.
- Content: browser create/edit/search/delete for categories, brands, banners, sections, menus, footer, social links, coupons and campaigns; CMS publication rendered on the public website; real API CRUD round trips and notification read updates.
- Commerce: authenticated cart operations, quote validation, shipping/tax/coupon totals, COD order creation, retries/idempotency, concurrent stock reservation, overselling prevention, variation inventory, cancellation/restoration, order ownership, fulfillment transitions, tracking, invoice rendering, returns and externally recorded refunds, review eligibility/moderation and public ratings.
- Layout and navigation: 23 admin destinations and 12 account/store destinations at 360, 768 and 1440 pixels with no document overflow. The real product table was also checked at 390 pixels. Existing regressions cover homepage/blog/products, brand links, search, cart, navigation, FAQ, carousel keyboard/touch behavior, reduced motion and phone/tablet/desktop geometry.
- Export: real customer CSV download and invoice rendering. Desktop/mobile admin and desktop storefront screenshots were visually inspected. This does not replace exhaustive accessibility or physical-device testing.

All integration writes used randomly named test databases and Redis namespaces. Application catalog asset verification was read-only. No real payment, refund transfer, customer purchase or production deployment was performed.

## Issues fixed

1. Added missing backend price/rating filters, sorting and search suggestions. Invalid and reversed price bounds are rejected. Advanced search is enabled in local frontend configuration.
2. Calculated approved-review averages for public product list/detail reads, including rating filtering and sorting. Pending/rejected reviews are excluded.
3. Preserved filter input values through navigation/sorting and cleared them correctly; price inputs accept decimal amounts. Search suggestions now close on submission, loss of focus and Escape, preventing the dropdown from covering mobile filter controls.
4. Linked payment confirmation directly to the canonical account order route, removing an extra redirect.
5. Prevented referenced category slugs and brand names from being changed in ways that disconnect existing products. Reassign products before changing these identifiers.
6. Adjusted browser-test readiness waits for cold Next.js routes and corrected formatting.
7. Expanded the reusable real browser runner to cover all admin destinations, content CRUD, uploads, exports, order updates, deletion and role restrictions. Its future artifacts are kept under `Backend/test-results/real-browser` so Playwright frontend cleanup cannot remove them.

## Remaining limits

- Remote production frontend/backend deployments and admin-to-production propagation have not been verified or deployed. Public changes were verified against temporary local servers using the real database services.
- Payment gateways, automated refund transfers and email-based password recovery remain unconfigured. Fixture tests of provider redirects/recovery only verify frontend behavior. COD is the real tested checkout method.
- Local `NEXT_PUBLIC_COMMERCE_API_ENABLED` remains false. Review and approve business shipping/tax/currency/country/COD settings before enabling customer checkout.
- Legacy static brand/blog/homepage content is not fully migrated into CMS management. Managed homepage product collections do not yet include calculated ratings. The broader unimplemented items remain listed in the admin audit.
- This audit did not perform load/stress, disaster recovery, exhaustive accessibility, Safari/Firefox, physical-device or real external provider testing. Development-mode image LCP and color-environment warnings remain non-blocking.

## Reproduce

Run frontend checks from `Frontend` and backend checks from `Backend`, using Node 22.14 or newer. Preserve `.env` credentials. Use `node --env-file=.env scripts/test-admin.cjs --all` for the real integration suite and `node --env-file=.env scripts/check-admin-browser.cjs` for real browser flows. The Playwright suite starts its own fixture API and Next.js server; it does not establish database correctness by itself.
