// Production transport checks. Invalid login data verifies token-free validation without authenticating.
// Never prints session cookies or compatibility tokens.
const api = (process.argv[2] || 'https://elementry-media.onrender.com/api/v1').replace(/\/$/, '');
const origin = process.argv[3] || 'https://elementry-media-indol.vercel.app';
async function main() {
  const results = [];
  for (const panel of ['', '/admin']) {
    const base = `${api}/auth${panel}`;
    const csrf = await fetch(`${base}/csrf`, { headers: { Origin: origin }, signal: AbortSignal.timeout(45000), redirect: 'error' });
    const cookies = csrf.headers.getSetCookie();
    const cookie = cookies.find(c => /^(?:__Host-)?(?:admin-)?sid=/.test(c)) || '';
    const expectedName = panel ? '__Host-admin-sid=' : '__Host-sid=';
    const preflight = await fetch(`${base}/login`, { method: 'OPTIONS', headers: { Origin: origin, 'Access-Control-Request-Method': 'POST', 'Access-Control-Request-Headers': 'content-type,x-csrf-token' }, signal: AbortSignal.timeout(45000), redirect: 'error' });
    const tokenFree = await fetch(`${base}/login`, { method: 'POST', headers: { Origin: origin, 'Content-Type': 'application/json' }, body: JSON.stringify({ email: 'not-an-email', password: '' }), signal: AbortSignal.timeout(45000), redirect: 'error' });
    const row = {
      panel: panel ? 'admin' : 'customer',
      csrfStatus: csrf.status,
      allowOrigin: csrf.headers.get('access-control-allow-origin'),
      allowCredentials: csrf.headers.get('access-control-allow-credentials') === 'true',
      preflightStatus: preflight.status,
      preflightOrigin: preflight.headers.get('access-control-allow-origin'),
      preflightCredentials: preflight.headers.get('access-control-allow-credentials') === 'true',
      preflightAllowsPost: /(?:^|,)\s*POST\s*(?:,|$)/i.test(preflight.headers.get('access-control-allow-methods') || ''),
      preflightAllowsCsrf: /(?:^|,)\s*x-csrf-token\s*(?:,|$)/i.test(preflight.headers.get('access-control-allow-headers') || ''),
      tokenFreeValidationStatus: tokenFree.status,
      tokenFreeOrigin: tokenFree.headers.get('access-control-allow-origin'),
      hostCookie: cookie.startsWith(expectedName) && /;\s*Path=\/(?:;|$)/i.test(cookie) && !/;\s*Domain=/i.test(cookie),
      secureCookie: /;\s*Secure(?:;|$)/i.test(cookie),
      httpOnlyCookie: /;\s*HttpOnly(?:;|$)/i.test(cookie),
      sameSiteNone: /;\s*SameSite=None(?:;|$)/i.test(cookie),
    };
    row.pass = row.csrfStatus === 200 && row.allowOrigin === origin && row.allowCredentials && preflight.ok && row.preflightOrigin === origin && row.preflightCredentials && row.preflightAllowsPost && row.preflightAllowsCsrf && row.tokenFreeValidationStatus === 400 && row.tokenFreeOrigin === origin && row.hostCookie && row.secureCookie && row.httpOnlyCookie && row.sameSiteNone;
    results.push(row);
  }
  console.log(JSON.stringify({ api, origin, results }, null, 2));
  if (results.some(r => !r.pass)) process.exitCode = 1;
}
main().catch(() => { console.error('Production CORS check could not complete. Check connectivity and service availability.'); process.exitCode = 1; });
