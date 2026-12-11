// Read-only browser login against the deployed API through the local frontend proxy.
// Does not print credentials, cookies, user profiles or website records.
const { spawn, spawnSync } = require('node:child_process');
const { readFileSync } = require('node:fs');
const { resolve } = require('node:path');
const { chromium, expect } = require('../../Frontend/node_modules/@playwright/test');
const web = 'http://localhost:3206';
const api = 'https://elementry-media.onrender.com/api/v1';
const production = process.argv.includes('--production');
let child, browser, context;
let phase = 'startup';
let signedIn = false;
async function main() {
  const source = readFileSync(resolve(__dirname, '../.admin-credentials.txt'), 'utf8');
  const email = source.match(/^\s*(?:email|username)\s*[:=]\s*(\S+)\s*$/im)?.[1];
  const password = source.match(/^\s*password\s*[:=]\s*(.+?)\s*$/im)?.[1];
  if (!email || !password) throw new Error('Credentials unavailable');
  child = spawn(process.execPath, ['node_modules/next/dist/bin/next', production ? 'start' : 'dev', '-p', '3206'], {
    cwd: resolve(__dirname, '../../Frontend'), windowsHide: true, stdio: 'ignore',
    env: { ...process.env, NODE_ENV: production ? 'production' : 'development', NEXT_TEST_BUILD: production ? '' : 'browser', NEXT_PUBLIC_API_URL: api, NEXT_PUBLIC_APP_URL: web, NEXT_PUBLIC_ADMIN_API_ENABLED: 'true', NEXT_PUBLIC_COMMERCE_API_ENABLED: 'false', NEXT_PUBLIC_SEARCH_API_ENABLED: 'false' },
  });
  let ready = false;
  for (let i = 0; i < 90; i++) {
    try { if ((await fetch(`${web}/admin/login`, { signal: AbortSignal.timeout(2000) })).ok) { ready = true; break; } } catch {}
    await new Promise(r => setTimeout(r, 1000));
  }
  if (!ready) throw new Error('Frontend unavailable');
  browser = await chromium.launch({ headless: true });
  context = await browser.newContext();
  const page = await context.newPage();
  const failures = [];
  page.on('request', req => { if (req.url().startsWith(api)) failures.push('cross-site API request'); });
  page.on('pageerror', () => failures.push('browser runtime exception'));
  phase = 'admin login';
  await page.goto(`${web}/admin/login`);
  await page.getByLabel('Email address').fill(email);
  await page.getByLabel('Password', { exact: true }).fill(password);
  const loginResponse = page.waitForResponse(r => r.url() === `${web}/api/v1/auth/admin/login` && r.request().method() === 'POST', { timeout: 30000 });
  await page.getByRole('button', { name: 'Sign in', exact: true }).click();
  const login = await loginResponse;
  if (login.status() !== 200) throw new Error('Login rejected');
  signedIn = true;
  await expect(page).toHaveURL(`${web}/admin`, { timeout: 30000 });
  phase = 'cookie persistence after reload';
  await page.reload();
  await expect(page.getByRole('navigation', { name: 'Admin', exact: true })).toBeVisible({ timeout: 30000 });
  const me = await page.evaluate(async () => (await fetch('/api/v1/auth/admin/me', { credentials: 'include' })).status);
  if (me !== 200) throw new Error('Session not retained');
  const cookies = (await context.cookies(web)).filter(c => /^(?:__Host-)?admin-sid$/.test(c.name));
  if (cookies.length !== 1 || cookies[0].domain !== 'localhost' || !cookies[0].httpOnly) throw new Error('Cookie is not first-party HttpOnly');
  phase = 'protected product list';
  await page.goto(`${web}/admin/products`);
  await expect(page.getByRole('button', { name: 'Create product', exact: true })).toBeVisible({ timeout: 30000 });
  phase = 'logout';
  await page.getByRole('button', { name: 'Sign out', exact: true }).click();
  await expect(page).toHaveURL(`${web}/admin/login`, { timeout: 30000 });
  const after = await page.evaluate(async () => (await fetch('/api/v1/auth/admin/me', { credentials: 'include' })).status);
  if (after !== 401 || failures.length) throw new Error('Session isolation or browser check failed');
  signedIn = false;
  console.log(`PASS (${production ? 'production frontend' : 'development frontend'}): saved owner login against deployed Render API through same-origin proxy; first-party HttpOnly cookie, reload /me=200, protected product list, logout /me=401; no direct browser requests to Render and no website records changed.`);
}
main().catch(e => { console.error(`Live browser session check failed at ${phase} (${e.name}). No credentials or cookies were logged.`); process.exitCode = 1; }).finally(async () => {
  if (signedIn && context) try { await context.request.post(`${web}/api/v1/auth/admin/logout`); } catch {}
  if (browser) await browser.close();
  if (child?.pid) {
    if (process.platform === 'win32') spawnSync('taskkill', ['/pid', String(child.pid), '/t', '/f'], { windowsHide: true, stdio: 'ignore' });
    else child.kill('SIGTERM');
  }
});
