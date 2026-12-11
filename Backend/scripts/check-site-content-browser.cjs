// Saved owner credentials, current application data, new local API/frontend. Read-only UI checks.
const { spawn, spawnSync } = require("node:child_process");
const { readFileSync } = require("node:fs");
const { mkdir, writeFile } = require("node:fs/promises");
const { resolve } = require("node:path");
const { randomUUID } = require("node:crypto");
const { createClient } = require("redis");
const {
  chromium,
  expect,
} = require("../../Frontend/node_modules/@playwright/test");
const web = "http://localhost:3207",
  api = "http://localhost:4207/api/v1",
  prefix = `commerce:verify:cms:${randomUUID()}:`;
const backend = resolve(__dirname, ".."),
  frontend = resolve(__dirname, "../../Frontend"),
  artifacts = resolve(backend, "test-results/site-content");
const children = [],
  checks = [],
  errors = [];
let browser,
  context,
  loggedIn = false;
function pass(message) {
  checks.push(message);
  console.log(`PASS: ${message}`);
}
function start(cwd, args, env) {
  const p = spawn(process.execPath, args, {
    cwd,
    env,
    windowsHide: true,
    stdio: "ignore",
  });
  children.push(p);
}
async function ready(url) {
  for (let i = 0; i < 90; i++) {
    try {
      if ((await fetch(url, { signal: AbortSignal.timeout(2000) })).ok) return;
    } catch {}
    await new Promise((r) => setTimeout(r, 1000));
  }
  throw new Error("Local verification server did not start");
}
async function main() {
  const source = readFileSync(
    resolve(backend, ".admin-credentials.txt"),
    "utf8",
  );
  const email = source.match(
      /^\s*(?:email|username)\s*[:=]\s*(\S+)\s*$/im,
    )?.[1],
    password = source.match(/^\s*password\s*[:=]\s*(.+?)\s*$/im)?.[1];
  if (!email || !password)
    throw new Error("Saved owner credentials unavailable");
  const common = {
    ...process.env,
    NODE_ENV: "development",
    PORT: "4207",
    REDIS_PREFIX: prefix,
    LOG_LEVEL: "silent",
    AUTH_RATE_LIMIT_MAX: "100",
    RATE_LIMIT_MAX: "10000",
    COOKIE_SAME_SITE: "lax",
    TRUST_PROXY: "",
  };
  start(backend, ["dist/main.js"], common);
  await ready(`${api}/health/ready`);
  start(frontend, ["node_modules/next/dist/bin/next", "dev", "-p", "3207"], {
    ...common,
    NEXT_TEST_BUILD: "e2e",
    NEXT_PUBLIC_API_URL: api,
    NEXT_PUBLIC_APP_URL: web,
    NEXT_PUBLIC_ADMIN_API_ENABLED: "true",
  });
  await ready(`${web}/admin/login`);
  browser = await chromium.launch({ headless: true });
  context = await browser.newContext({
    viewport: { width: 1440, height: 1000 },
  });
  const page = await context.newPage();
  page.on("pageerror", (e) => errors.push(e.message));
  page.on("response", (r) => {
    if (r.url().startsWith(web) && r.status() >= 500)
      errors.push(`${r.status()} ${new URL(r.url()).pathname}`);
  });
  await page.goto(`${web}/admin/login`);
  await page.getByLabel("Email address").fill(email);
  await page.getByLabel("Password", { exact: true }).fill(password);
  await page.getByRole("button", { name: "Sign in", exact: true }).click();
  await expect(page).toHaveURL(`${web}/admin`, { timeout: 30000 });
  loggedIn = true;
  await page.reload();
  await expect(
    page.getByRole("navigation", { name: "Admin", exact: true }),
  ).toBeVisible();
  pass("Saved owner login and reload retain the independent admin session");
  const contentResponse = await context.request.get(
    `${web}/api/v1/content?version=2`,
  );
  if (!contentResponse.ok()) throw new Error("Content API failed");
  const content = await contentResponse.json();
  for (const [kind, min] of [
    ["products", 3],
    ["brands", 43],
    ["categories", 1],
    ["banners", 3],
    ["sections", 13],
    ["blogs", 3],
    ["videos", 3],
    ["menus", 1],
    ["footer", 3],
    ["pages", 2],
  ]) {
    const r = await context.request.get(`${web}/api/v1/admin/${kind}`);
    if (!r.ok()) throw new Error(`Owner cannot read ${kind}`);
    const body = await r.json(),
      records = Array.isArray(body) ? body : body.data;
    if (records.length < min) throw new Error(`Missing migrated ${kind}`);
    const path =
      kind === "products"
        ? "/admin/products"
        : kind === "categories"
          ? "/admin/categories"
          : `/admin/manage/${kind}`;
    await page.goto(web + path);
    await expect(page.locator("main")).not.toContainText("No records yet.");
    pass(
      `Current database ${kind}: ${records.length} existing records available to the owner`,
    );
  }
  const products = Object.values(content.productCollections).flat();
  if (!products.length) throw new Error("Migrated product selection is empty");
  const product = products[0];
  const slug =
    product.slug ||
    `${product.name
      .toLowerCase()
      .replace(/[^a-z0-9]+/g, "-")
      .replace(/^-|-$/g, "")}--${product.id}`;
  const routes = [
    "/",
    "/products",
    "/blog",
    "/pages/about",
    "/pages/contact",
    "/categories/show",
    `/blog/${content.blogs[0].slug}`,
    `/products/${slug}`,
    "/login",
    "/register",
  ];
  for (const path of routes) {
    await page.goto(web + path);
    await expect(page.locator("main")).toBeVisible();
    await expect(
      page.getByRole("heading", { name: "Page not found", exact: true }),
    ).toHaveCount(0);
    for (const width of [360, 768, 1440]) {
      await page.setViewportSize({ width, height: 1000 });
      await expect
        .poll(() =>
          page.evaluate(
            () => document.documentElement.scrollWidth <= innerWidth,
          ),
        )
        .toBe(true);
    }
    pass(`Current content renders without overflow: ${path}`);
  }
  await page.goto(web);
  await page
    .locator("img")
    .evaluateAll((images) => images.forEach((i) => (i.loading = "eager")));
  await expect
    .poll(
      () =>
        page
          .locator("img")
          .evaluateAll((images) =>
            images
              .filter((i) => !i.complete || !i.naturalWidth)
              .map((i) => i.src),
          ),
      { timeout: 30000 },
    )
    .toEqual([]);
  for (const menu of content.menus)
    for (const item of menu.items) {
      if (item.href.startsWith("/#")) {
        const target = item.href.slice(2);
        if ((await page.locator(`[id="${target}"]`).count()) !== 1)
          throw new Error("Navigation anchor has no published section");
      }
    }
  await mkdir(artifacts, { recursive: true });
  await page.screenshot({
    path: resolve(artifacts, "current-home-desktop.png"),
    fullPage: true,
  });
  await page.screenshot({
    path: resolve(artifacts, "current-home-viewport.png"),
  });
  await page.setViewportSize({ width: 360, height: 800 });
  await page.screenshot({
    path: resolve(artifacts, "current-home-mobile.png"),
    fullPage: true,
  });
  pass("All current homepage images and navigation anchors resolve");
  await context.request.post(`${web}/api/v1/auth/admin/logout`);
  loggedIn = false;
  const after = await context.request.get(`${web}/api/v1/auth/admin/me`);
  if (after.status() !== 401) throw new Error("Admin logout failed");
  if (errors.length) throw new Error(errors.join("; "));
  pass(
    "No browser exceptions or local 5xx; owner verification made no content/order changes",
  );
  await writeFile(
    resolve(artifacts, "results.json"),
    JSON.stringify({ checks, errors }, null, 2),
  );
}
main()
  .catch((e) => {
    console.error(`Site content browser verification failed: ${e.message}`);
    process.exitCode = 1;
  })
  .finally(async () => {
    if (loggedIn && context)
      try {
        await context.request.post(`${web}/api/v1/auth/admin/logout`);
      } catch {}
    if (browser) await browser.close();
    for (const p of children.reverse())
      if (p.pid)
        spawnSync("taskkill", ["/pid", String(p.pid), "/t", "/f"], {
          windowsHide: true,
          stdio: "ignore",
        });
    const redis = createClient({ url: process.env.REDIS_URL });
    try {
      await redis.connect();
      for await (const key of redis.scanIterator({
        MATCH: `${prefix}*`,
        COUNT: 100,
      }))
        await redis.del(key);
    } finally {
      if (redis.isOpen) await redis.quit();
    }
  });
