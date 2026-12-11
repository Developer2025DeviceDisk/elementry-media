# Production CORS and session policy

Updated on 11 December 2026 at the user's request.

Frontend: `https://elementry-media-indol.vercel.app`
API: `https://elementry-media.onrender.com/api/v1`

**Latest session fix:** browser API requests now go to `https://elementry-media-indol.vercel.app/api/v1/...` through a Next.js rewrite to Render. Cookies are first-party on Vercel. Keep `NEXT_PUBLIC_API_URL` pointing to the absolute Render API URL and redeploy the frontend. Server catalog reads continue to access Render directly. The former direct-cross-site cookie requirements below apply only to clients that still call Render from another site. See [the verified login/session fix](admin-session-fix.md).

## Current implementation

- CORS accepts every requesting origin and permits credentials. The response reflects the requesting origin; it does not send the literal `*`, which browsers reject for credentialed requests. Requested preflight headers are reflected as well.
- CSRF enforcement has been removed. The frontend sends mutations directly with `credentials: include`, without a token bootstrap or `X-CSRF-Token` header.
- `APP_ORIGINS` is optional and ignored by CORS. Existing values, an empty value, or `*` do not restrict requests.
- Login, roles, panel-specific cookies/Redis sessions, ownership checks, validation, rate limits and password/session revocation remain active.
- Legacy `/auth/csrf` and `/auth/admin/csrf` endpoints and token response fields remain for compatibility with older deployed clients. Tokens are never required or validated by the new backend.

This intentionally removes the previous origin and CSRF protection: arbitrary websites can make credentialed requests using an existing browser session when browser cookie policies permit. This policy was explicitly requested; the previous exact-origin deployment instructions no longer apply.

## Deploy the changes

1. Push/deploy the updated backend to Render first. Keep root directory `Backend`, Node 22.14+, build `npm ci --include=dev && npm run build`, and start `npm start`.
2. Deploy the updated frontend to Vercel with root directory `Frontend`. Its public API URL remains `NEXT_PUBLIC_API_URL=https://elementry-media.onrender.com/api/v1`. Use `NEXT_PUBLIC_APP_URL=https://elementry-media-indol.vercel.app` for the canonical site URL.
3. Reload the website after both deployments. The new frontend will no longer request a CSRF token before sign-in or other mutations. Deploying the frontend before the new backend would leave it calling an older backend that still requires tokens.

## Cross-site cookies still require production configuration

Removing CORS/CSRF checks does not override browser cookie rules. The direct Vercel-to-Render cookie login flow still requires HTTPS, `NODE_ENV=production`, and `COOKIE_SAME_SITE=none`. The backend must recognize HTTPS behind its trusted Render ingress via `TRUST_PROXY` so it emits Secure cookies. Configure trusted ingress IPs/CIDRs; for a private ingress, the supported Express range list is `loopback,linklocal,uniquelocal`. Confirm it matches the ingress rather than trusting arbitrary internet addresses. The application rejects `TRUST_PROXY=true`, `*` or `1`.

Production validation also requires MongoDB TLS, the Redis provider's TLS URL (`rediss://`) and a non-development Redis prefix. Preserve existing credentials; do not change the URI scheme against a non-TLS Redis port.

Customer and admin production cookies remain separate: `__Host-sid` and `__Host-admin-sid`.

## Verify the deployed backend

From local `Backend`, run:

```text
npm run check:production-cors
```

To test another origin:

```text
node scripts/check-production-cors.cjs https://elementry-media.onrender.com/api/v1 https://another-origin.example
```

The checker verifies both panels' origin reflection, credentials, preflight support, and cookie flags. It also submits deliberately invalid login fields without any token: HTTP 400 demonstrates request validation is reached instead of CSRF rejection. No real credentials, cookies or tokens are printed. Transport checks do not replace authenticated user-flow tests.

Browser third-party-cookie restrictions can still affect direct cross-site sessions even when CORS and cookie attributes are correct. Same-origin proxying or same-site custom domains are alternatives if the browser explicitly blocks these cookies.

## Verification and deployment limits

Unit, integration, browser and build results are recorded in the task report/conversation. The real browser runner checks that frontend requests contain no CSRF bootstrap calls or token headers. The backend integration suites use disposable databases and retain permission/session-isolation checks.

Local code changes do not change Render/Vercel settings or deployments. The new policy takes effect only after the updated backend is deployed; token-free frontend behavior takes effect after the new frontend build is deployed.

References: [Express CORS](https://expressjs.com/en/resources/middleware/cors/), [MDN CORS](https://developer.mozilla.org/en-US/docs/Web/HTTP/Guides/CORS), [Express proxy configuration](https://expressjs.com/en/guide/behind-proxies/).
