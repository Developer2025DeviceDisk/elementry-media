# Customer and admin panel separation

Current policy update: CSRF enforcement and frontend token bootstrapping were subsequently removed, and credentialed CORS now accepts every origin, at the user's explicit request. The separate login cookies, Redis session namespaces, frontend stores and role permissions documented here remain active. Earlier CSRF/origin protections in this report describe the policy before that change; see [current production policy](production-cors.md).

Verified locally on 11 December 2026. See [the earlier project audit](project-test-report.md) for broader feature coverage and production limitations.

## Changes

The panels previously shared a cookie and Redux authentication cache. They now use independent session transports and frontend stores:

| Concern | Customer | Admin |
| --- | --- | --- |
| Sign-in / signup | `/login`, `/register` | `/admin/login`; staff creation is restricted to an authorized owner |
| Dashboard | `/account` | `/admin` |
| Navigation | Customer account/store layout | Admin layout and permission-filtered sidebar |
| Session APIs | `/auth/csrf`, `/auth/login`, `/auth/register`, `/auth/me`, `/auth/logout` | `/auth/admin/csrf`, `/auth/admin/login`, `/auth/admin/me`, `/auth/admin/logout` |
| Development cookie | `sid` | `admin-sid` |
| Production cookie | `__Host-sid` | `__Host-admin-sid` |
| Redis session namespace | `session:` under the configured prefix | `admin-session:` under the configured prefix |
| Password/session settings | `/account/settings` | `/admin/security` |

Both cookies are HttpOnly with the existing Secure/SameSite/expiry policy. CSRF bootstrapping and expiry flags are separate. The root provider preserves two independent Redux stores during client navigation. Staff credentials are rejected at customer sign-in, and customer credentials are rejected at staff sign-in. Public registration cannot create staff. Customer return URLs are normalized and cannot lead into admin routes, including encoded paths and parent-directory traversal.

Customer sessions cannot authorize admin APIs, even by renaming their cookie. Admin sessions cannot authorize customer APIs. Every request still loads the current account role, disabled state and session version from MongoDB. Role permissions remain enforced by the existing management services.

Admin password changes and explicit device revocation apply to the staff account and clear only the admin cookie. Customer password changes apply to that customer account. Ordinary logout destroys only the chosen panel session. Staff who want a personal shopping account need a separate customer account.

Customer order responses now include fulfillment status and refresh on entry so admin processing/shipping updates are visible in the customer panel. Cancellation controls respect fulfillment stages.

## Verification

- Backend unit tests: 68 passed across 11 suites. Frontend unit tests: 53 passed.
- Backend/frontend builds and typechecks, frontend lint and formatting: passed.
- Desktop/mobile customer/admin commerce and responsive regressions: 22 passed after correcting a mobile test to open the collapsed admin navigation.
- Real MongoDB/Redis integration: all 46 tests passed across four suites after cleanup restored Atlas capacity.
- Final shared-browser audit: all 35 checks passed, including both password changes and re-login, with zero captured application console errors, page exceptions or local server 5xx responses. Results are saved in `Backend/test-results/real-browser/panels-results.json`.
- The saved owner credentials were checked through the real authentication service against the configured database. Admin authentication passed; customer sign-in rejected those staff credentials. Application records and the saved password were unchanged; no credentials were printed.
- Real browser checks use valid, persisted test accounts with actual passwords and the real API. No request interception or fixture API is used by that runner. Application data is not used for CRUD tests.

The shared-browser audit exercises two tabs in one cookie jar, correct dashboard redirects, client navigation across panels, profile/address/UPI management, wishlist/cart/COD checkout, signup, both logout directions, both password changes and subsequent sign-ins. Admin product/media/CMS updates are checked against public pages, and admin order updates against the customer order page. The broader run also exercised all 24 admin destinations at mobile/tablet/desktop widths and browser CRUD for nine content types.

## Infrastructure fixes and limits

Repeated historical tests left empty schemas and reached Atlas's 500-collection limit. A guarded cleanup removed 37 verified-empty generated test databases, preserving the application database and all seven nonempty test databases. The integration suites now drop their own generated databases, including import fixtures and partial setup failures. A separate cleanup script defaults to a read-only inventory, excludes configured databases, recognizes exact generated test-name patterns and rechecks every collection for data before any explicit removal. Run it only while other test runners are stopped.

The final read-only inventory after the passing suites found seven nonempty test databases preserved and zero empty test databases left behind.

Transient MongoDB DNS failures and collection-limit failures occurred during intermediate reruns. The final complete integration run passed after capacity was restored. An earlier browser-run assertion was corrected to accept a customer returning to `/account/settings` after re-login; the focused audit then passed completely.

No remote deployment was performed. Admin-to-customer propagation was tested on local servers backed by real MongoDB/Redis; propagation on remote production deployments remains unverified. Online payments, automated refund transfers, email recovery and broader unfinished management capabilities remain as documented in the admin audit. These checks do not establish that every previously unimplemented feature is complete or that either panel is production-ready.

## Reproduce

From `Backend` with Node 22.14 or newer:

```text
node --env-file=.env scripts/test-admin.cjs --all
node --env-file=.env scripts/check-admin-browser.cjs
node --env-file=.env scripts/check-admin-browser.cjs --panels-only
node --env-file=.env scripts/check-owner-credentials.cjs
```

Browser screenshots and JSON outcomes are written to `Backend/test-results/real-browser`. Use `panels-results.json` for the focused shared-browser audit and `results.json` for a complete run. From `Frontend`, `npm run test:e2e -- commerce.spec.ts responsive.spec.ts` runs the 22 fixture-based browser regressions separately.
