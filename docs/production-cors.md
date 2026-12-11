# Render / Vercel CORS configuration

Frontend: `https://elementry-media-indol.vercel.app`
API: `https://elementry-media.onrender.com/api/v1`

Live checks on 11 December 2026 confirmed that both the admin CSRF response (HTTP 200) and login preflight (HTTP 204) omitted `Access-Control-Allow-Origin` for this frontend. The API's session cookie also lacked Secure and SameSite=None. HTTP success alone does not make the response readable by a cross-origin browser request.

## Render backend

Open the backend service's **Environment** settings and set these runtime variables there, rather than only changing a local `.env`:

```dotenv
APP_ORIGINS=https://elementry-media-indol.vercel.app
NODE_ENV=production
COOKIE_SAME_SITE=none
```

`APP_ORIGINS` accepts comma-separated exact origins. Use no trailing slash, `/api` path, wildcard or surrounding quotes. If a custom frontend domain is added later, include its exact HTTPS origin as well. `NEXT_PUBLIC_APP_URL` on Vercel does not configure this backend allowlist.

Preserve the existing database/session secrets. Production validation requires MongoDB TLS, a TLS `REDIS_URL` beginning with `rediss://`, and a `REDIS_PREFIX` distinct from `commerce:dev:`. Use the TLS Redis URL supplied by the provider; do not simply change the URI scheme against a non-TLS port.

The backend must trust the TLS-terminating ingress so Express recognizes HTTPS and issues Secure cookies. `TRUST_PROXY` accepts trusted ingress IPs/CIDRs or Express's named ranges. For a private ingress deployment, the supported setting is:

```dotenv
TRUST_PROXY=loopback,linklocal,uniquelocal
```

This trusts loopback/link-local/private ranges, not all internet addresses. Confirm it matches the service's ingress; if the transport check still reports no Secure cookie, inspect the Render ingress configuration and narrow `TRUST_PROXY` to its actual addresses/CIDRs. Do not use `true`, `*` or `1`; this application rejects those values. Express documentation: https://expressjs.com/en/guide/behind-proxies/ and https://expressjs.com/en/resources/middleware/session/.

Save the environment changes and redeploy the backend. Keep the root directory `Backend`, use Node 22.14+, build with `npm ci --include=dev && npm run build`, and start with `npm start`.

## Vercel frontend

Set these project variables for Production:

```dotenv
NEXT_PUBLIC_API_URL=https://elementry-media.onrender.com/api/v1
NEXT_PUBLIC_APP_URL=https://elementry-media-indol.vercel.app
NEXT_PUBLIC_ADMIN_API_ENABLED=true
```

Redeploy Vercel if these public values changed; they are embedded in the frontend build. Existing browser requests already use `credentials: include`. Customer/admin cookies remain independent, with production names `__Host-sid` and `__Host-admin-sid`.

## Verify after deployment

From `Backend`, run:

```text
npm run check:production-cors
```

The script checks customer and admin CSRF responses, login preflights, exact allowed origin, credentials permission, allowed POST/CSRF headers and Secure/HttpOnly/SameSite=None host-only session cookies. It prints no tokens or cookie values, sends no login credentials, and exits nonzero if any check fails.

Expected response headers include:

```http
Access-Control-Allow-Origin: https://elementry-media-indol.vercel.app
Access-Control-Allow-Credentials: true
```

Then reload the frontend and test `/admin/login` and `/login`. A green transport check verifies headers, not authenticated purchase/admin workflows. Browser third-party-cookie restrictions can still affect direct cross-site sessions even with correct CORS; a same-origin API proxy or same-site custom domains are alternatives if the browser explicitly blocks those cookies.

No Render/Vercel environment change or production redeploy was performed by this local change. The detected live issue remains until the hosting configuration is updated.
