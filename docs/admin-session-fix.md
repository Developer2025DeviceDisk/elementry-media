# Admin session 401 after successful login

Investigated on 11 December 2026.

## Confirmed live behavior

The deployed Render API accepted the saved owner's credentials: login returned HTTP 200 and issued an admin cookie. Sending that exact cookie back to `/api/v1/auth/admin/me` returned HTTP 200. The diagnostic session was then logged out with HTTP 204; no website records or saved credentials were changed.

The deployed cookie was HttpOnly but lacked Secure and SameSite=None. The frontend was fetching Render directly from a Vercel origin. That cross-site cookie transport is consistent with login succeeding while the browser's next `/me` request has no usable session cookie. The explicit-cookie test confirms the credentials/session store work; authentication must remain enforced.

## Fix

- Browser requests now use `/api/v1/` on the frontend origin.
- Next.js rewrites `/api/v1/:path*` to the configured absolute backend API URL, forwarding request cookies and response Set-Cookie headers.
- Because the backend's cookies have no Domain attribute, proxied cookies belong to the frontend host and can be sent on subsequent same-origin requests, including after reload.
- Server catalog reads still use the absolute upstream directly and never forward private customer/admin cookies.
- Customer/admin cookies, Redux stores, role permissions and logout behavior remain separate. The requested no-CSRF/all-origin backend policy is unchanged.

## Deployment

Push/deploy the updated `Frontend` to Vercel. Keep:

```dotenv
NEXT_PUBLIC_API_URL=https://elementry-media.onrender.com/api/v1
NEXT_PUBLIC_APP_URL=https://elementry-media-indol.vercel.app
NEXT_PUBLIC_ADMIN_API_ENABLED=true
```

Do not change the API setting to the frontend URL or `/api/v1`; it configures the proxy's upstream and server catalog requests. The existing deployed Render backend already passed login/session checks. This fix does not require database changes or disabling authentication.

After the Vercel build completes, sign in again. The browser Network panel should show:

```text
POST https://elementry-media-indol.vercel.app/api/v1/auth/admin/login  200
GET  https://elementry-media-indol.vercel.app/api/v1/auth/admin/me     200
```

A direct request to Render without the new frontend-hosted cookie can still return 401 normally. Check the frontend-hosted API request when verifying the application.

For production hardening, the backend should also use `NODE_ENV=production`, Secure cookies and trusted ingress configuration. The first-party transport supports SameSite=Lax and does not rely on third-party-cookie permission. Existing direct-cross-site diagnostics can still report cookie-attribute failures even when the first-party proxy login works; those results describe the direct transport, not the proxy path.

## Actual verification

- Frontend unit tests: 55 passed, including browser-vs-server URL selection and upstream rewrite configuration.
- Frontend lint, formatting, typecheck and production build passed. The production manifest maps `/api/v1/:path*` to `https://elementry-media.onrender.com/api/v1/:path*` when built with deployment configuration.
- Real browser against the deployed Render API through both development and production frontend builds: owner login succeeded, a first-party HttpOnly admin cookie was retained, dashboard reload `/me` returned 200, the protected product list loaded, and logout `/me` returned 401. No direct browser API requests to Render occurred and no website records changed.
- All 22 desktop/mobile commerce and responsive regressions passed.
- All 35 independent customer/admin browser checks passed against real isolated MongoDB/Redis data through the proxy, including uploads, cart, wishlist, COD checkout, order updates, signup, both logout directions and both password changes. Zero browser exceptions, captured application console errors or local API 5xx responses were recorded. The runner rejects any direct browser API request to the backend origin.

The local proxy implementation has been tested against the live API; the updated Vercel deployment itself has not been published or verified here.

## Repeat diagnostics

From `Backend`, with Node 22.14+:

```text
node scripts/check-live-admin-session.cjs
node scripts/check-live-admin-browser.cjs
node --env-file=.env scripts/check-admin-browser.cjs --panels-only
```

The first command verifies the live API session by explicitly replaying only its new cookie. The second runs a real browser through the local frontend proxy against the live API. Add `--production` after building `Frontend` with `NEXT_PUBLIC_API_URL=https://elementry-media.onrender.com/api/v1` to verify the production build. The third exercises both panels and commerce against isolated MongoDB/Redis test data. Run the browser scripts sequentially to avoid shared ports/build caches.

Credentials, session IDs and cookie values are never printed. Only diagnostic sessions are logged out. Reference: [Next.js rewrites](https://nextjs.org/docs/app/api-reference/config/next-config-js/rewrites), [cookie attributes](https://developer.mozilla.org/en-US/docs/Web/HTTP/Reference/Headers/Set-Cookie).
