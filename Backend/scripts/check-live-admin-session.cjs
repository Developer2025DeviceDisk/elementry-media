// Uses the saved owner credentials without printing them or changing website records.
// Only the newly created diagnostic session is logged out.
const { readFileSync } = require('node:fs');
const { resolve } = require('node:path');
const api = (process.argv[2] || 'https://elementry-media.onrender.com/api/v1').replace(/\/$/, '');
async function main() {
  const source = readFileSync(resolve(__dirname, '../.admin-credentials.txt'), 'utf8');
  const email = source.match(/^\s*(?:email|username)\s*[:=]\s*(\S+)\s*$/im)?.[1];
  const password = source.match(/^\s*password\s*[:=]\s*(.+?)\s*$/im)?.[1];
  if (!email || !password) throw new Error('Saved credentials unavailable');
  let cookie;
  const result = {};
  try {
    const login = await fetch(`${api}/auth/admin/login`, { method: 'POST', headers: { 'Content-Type': 'application/json', Origin: 'https://elementry-media-indol.vercel.app' }, body: JSON.stringify({ email, password }), signal: AbortSignal.timeout(30000) });
    const raw = login.headers.getSetCookie().find(c => /^(?:__Host-)?admin-sid=/.test(c));
    cookie = raw?.split(';')[0];
    result.loginStatus = login.status;
    result.setsAdminCookie = !!cookie;
    result.secureCookie = !!raw && /;\s*Secure(?:;|$)/i.test(raw);
    result.sameSiteNone = !!raw && /SameSite=None/i.test(raw);
    if (login.ok && cookie) {
      const me = await fetch(`${api}/auth/admin/me`, { headers: { Cookie: cookie }, signal: AbortSignal.timeout(30000) });
      result.explicitCookieMeStatus = me.status;
      if (!me.ok) process.exitCode = 1;
    } else process.exitCode = 1;
  } finally {
    if (cookie) result.testSessionLogoutStatus = (await fetch(`${api}/auth/admin/logout`, { method: 'POST', headers: { Cookie: cookie }, signal: AbortSignal.timeout(30000) })).status;
    console.log(JSON.stringify(result, null, 2));
  }
}
main().catch(() => { console.error('Live admin session check failed; no credentials or cookie values were logged.'); process.exitCode = 1; });
