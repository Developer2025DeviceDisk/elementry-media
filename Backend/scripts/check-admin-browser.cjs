// Real browser + real API + isolated MongoDB. No request interception or fixture API.
const { spawn, spawnSync } = require("node:child_process");
const { randomUUID } = require("node:crypto");
const { resolve } = require("node:path");
const { mkdir, writeFile } = require("node:fs/promises");
const { MongoClient } = require("mongodb");
const {
  chromium,
  expect,
} = require("../../Frontend/node_modules/@playwright/test");
const { setupMongoSchema } = require("../dist/infrastructure/mongodb/schema");
const { PasswordService } = require("../dist/modules/auth/password.service");
const { resourceSchemas } = require("../dist/modules/admin/admin.schemas");
const { moneyToDecimal } = require("../dist/infrastructure/mongodb/money");
const { createClient } = require("redis");
const suffix = randomUUID().replaceAll("-", "").slice(0, 16);
const database = `browser_test_${suffix}`;
const prefix = `commerce:test:browser:${suffix}:`;
const api = "http://localhost:4204/api/v1";
const web = "http://localhost:3204";
const password = "isolated browser test password";
const backendRoot = resolve(__dirname, "..");
const frontendRoot = resolve(__dirname, "../../Frontend");
const artifactRoot = resolve(backendRoot, "test-results/real-browser");
const children = [];
let browser;
let mongo;
const logs = [];
const checks = [];
const panelsOnly = process.argv.includes("--panels-only");
const cmsOnly = process.argv.includes("--cms-only");
const syncOnly = process.argv.includes("--sync-only");
const isolatedBuild = syncOnly || process.argv.includes("--isolated-build");
const productsOnly = process.argv.includes("--products-only");
const production = process.argv.includes("--production");
const errors = [];
const expectedHttpErrors = new Set();
const thirdPartyDiagnostics = [];
function passed(message) {
  checks.push(message);
  console.log(`PASS: ${message}`);
}
function monitor(page) {
  page.on("request", (request) => {
    if (request.url().startsWith(api))
      errors.push("Browser bypassed the same-origin API proxy");
    if (/\/auth\/(?:admin\/)?csrf(?:\?|$)/.test(request.url()))
      errors.push("Frontend unexpectedly requested CSRF bootstrap");
    if (request.headers()["x-csrf-token"])
      errors.push("Frontend unexpectedly sent a CSRF token");
  });
  page.on("pageerror", (e) => errors.push(e.message));
  page.on("console", (message) => {
    const status = message
      .text()
      .match(
        /Failed to load resource: the server responded with a status of (\d+)/,
      )?.[1];
    if (status && expectedHttpErrors.has(`${status}:${message.location().url}`))
      return;
    if (/Permissions policy violation: compute-pressure/.test(message.text())) {
      thirdPartyDiagnostics.push({
        message: message.text(),
        source: message.location().url,
      });
      return;
    }
    if (
      message.type() === "error" &&
      !/Failed to load resource: the server responded with a status of (401|403|404)/.test(
        message.text(),
      )
    )
      errors.push(message.text());
  });
  page.on("response", (r) => {
    if (
      r.status() >= 500 &&
      (r.url().startsWith(api) || r.url().startsWith(web))
    )
      errors.push(`${r.status()} ${new URL(r.url()).pathname}`);
  });
}
async function inspectLayout(page, path) {
  await expect(
    page.locator("main"),
    `Main content at ${path}; current URL ${page.url()}`,
  ).toBeVisible({ timeout: 20000 });
  await expect(page.getByText("Loading…", { exact: true })).toHaveCount(0, {
    timeout: 20000,
  });
  for (const width of [360, 768, 1440]) {
    await page.setViewportSize({ width, height: 900 });
    await expect
      .poll(() =>
        page.evaluate(() => document.documentElement.scrollWidth <= innerWidth),
      )
      .toBe(true);
  }
  const text = await page.locator("main").innerText();
  if (/Something went wrong|Please try again|Application error/.test(text))
    throw new Error(`Error state at ${path}`);
  passed(`Rendered ${path} at mobile, tablet and desktop widths`);
}
function start(cwd, args, env) {
  const p = spawn(process.execPath, args, {
    cwd,
    env,
    windowsHide: true,
    stdio: ["ignore", "pipe", "pipe"],
  });
  p.stdout.on("data", (d) => logs.push(d.toString()));
  p.stderr.on("data", (d) => logs.push(d.toString()));
  children.push(p);
  return p;
}
async function ready(url) {
  for (let i = 0; i < 90; i++) {
    try {
      if ((await fetch(url, { signal: AbortSignal.timeout(2000) })).ok) return;
    } catch {}
    await new Promise((r) => setTimeout(r, 1000));
  }
  throw new Error(`Server did not become ready: ${url}`);
}
async function main() {
  if (!process.env.MONGODB_URI || !process.env.REDIS_URL)
    throw new Error("Run with --env-file=.env");
  mongo = new MongoClient(process.env.MONGODB_URI, {
    serverSelectionTimeoutMS: 5000,
  });
  await mongo.connect();
  console.log("Connected to isolated browser test database");
  const db = mongo.db(database);
  await setupMongoSchema(db);
  const passwordHash = await new PasswordService().hash(password);
  const now = new Date();
  const ownerId = randomUUID();
  const customerId = randomUUID();
  const productId = randomUUID();
  await db.collection("users").insertMany(
    [
      {
        _id: ownerId,
        email: "owner@browser-test.invalid",
        name: "Browser Owner",
        role: "SUPER_ADMIN",
      },
      {
        _id: customerId,
        email: "customer@browser-test.invalid",
        name: "Browser Customer",
        role: "CUSTOMER",
      },
    ].map((u) => ({
      ...u,
      passwordHash,
      disabledAt: null,
      createdAt: now,
      updatedAt: now,
    })),
  );
  await db.collection("products").insertOne({
    _id: productId,
    name: "Browser checkout camera",
    sku: `BROWSER-${suffix}`,
    description: "Real API browser check",
    price: moneyToDecimal("100.00"),
    currency: "INR",
    stock: 3,
    active: true,
    images: ["/images/products/mine-a5/camera.png"],
    createdAt: now,
    updatedAt: now,
  });
  const settings = resourceSchemas.settings.parse({
    name: "Browser Test Store",
    email: "store@browser-test.invalid",
    currency: "INR",
    codEnabled: true,
    shippingMethods: [
      { id: "standard", name: "Standard", charge: "20", active: true },
    ],
  });
  await db.collection("adminRecords").insertOne({
    _id: "site",
    kind: "settings",
    data: settings,
    createdAt: now,
    updatedAt: now,
  });
  const common = {
    ...process.env,
    NODE_ENV: "development",
    PORT: "4204",
    MONGODB_DATABASE: database,
    REDIS_PREFIX: prefix,
    APP_ORIGINS: web,
    SESSION_SECRET: "isolated-browser-session-secret-with-32-characters",
    LOG_LEVEL: "silent",
    AUTH_RATE_LIMIT_MAX: "100",
    RATE_LIMIT_MAX: "10000",
    COOKIE_SAME_SITE: "lax",
    TRUST_PROXY: "",
  };
  start(backendRoot, ["dist/main.js"], common);
  await ready(`${api}/health/ready`);
  start(
    frontendRoot,
    [
      "node_modules/next/dist/bin/next",
      production ? "start" : "dev",
      "-p",
      "3204",
    ],
    {
      ...common,
      NODE_ENV: production ? "production" : "development",
      NEXT_TEST_BUILD: production && !isolatedBuild ? "" : "browser",
      NEXT_PUBLIC_API_URL: api,
      NEXT_PUBLIC_APP_URL: web,
      NEXT_PUBLIC_ADMIN_API_ENABLED: "true",
      NEXT_PUBLIC_COMMERCE_API_ENABLED: "true",
      NEXT_PUBLIC_SEARCH_API_ENABLED: "true",
    },
  );
  await ready(`${web}/admin/login`);
  browser = await chromium.launch({ headless: true });
  const context = await browser.newContext({
    viewport: { width: 1440, height: 1000 },
  });
  const page = await context.newPage();
  monitor(page);
  await page.goto(`${web}/admin/products`);
  await expect(page).toHaveURL(/\/admin\/login$/);
  await page.getByLabel("Email address").fill("owner@browser-test.invalid");
  await page.getByLabel("Password", { exact: true }).fill(password);
  await page.getByRole("button", { name: "Sign in", exact: true }).click();
  await expect(page).toHaveURL(`${web}/admin`, { timeout: 20000 });
  await page
    .getByRole("navigation", { name: "Admin", exact: true })
    .getByRole("link", { name: "Products", exact: true })
    .click();
  if (productsOnly) {
    await mkdir(artifactRoot, { recursive: true });
    await require("./exercise-products-browser.cjs")({
      page,
      context,
      db,
      web,
      frontendRoot,
      artifactRoot,
      monitor,
      passed,
      password,
      inspectLayout,
      expectHttpError: (url, status) =>
        expectedHttpErrors.add(`${status}:${url}`),
    });
    if (errors.length) throw new Error(`Browser errors: ${errors.join("; ")}`);
    await writeFile(
      resolve(artifactRoot, "products-results.json"),
      JSON.stringify(
        {
          mode: production ? "products-production" : "products",
          checks,
          errors,
          thirdPartyDiagnostics,
        },
        null,
        2,
      ),
    );
    passed(
      "No browser exceptions, failed image loads or local server 5xx responses in product flows",
    );
    return;
  }
  await page.getByRole("button", { name: "Create product" }).click();
  await page
    .getByLabel("Product name", { exact: true })
    .fill("Browser managed product");
  await page.getByLabel("SKU", { exact: true }).fill(`MANAGED-${suffix}`);
  await page.getByLabel("Selling price").fill("49.50");
  await page.getByLabel("Stock quantity", { exact: true }).fill("4");
  await page
    .getByLabel("Upload image", { exact: true })
    .first()
    .setInputFiles(
      resolve(frontendRoot, "public/images/products/mine-a5/camera.png"),
    );
  await expect(
    page.getByLabel("Images (first image is the main image)", { exact: true }),
  ).toHaveValue(/\/media\//, { timeout: 20000 });
  await page.getByRole("button", { name: "Save changes" }).click();
  await expect(
    page.getByRole("row").filter({ hasText: "Browser managed product" }),
  ).toBeVisible();
  await page
    .getByRole("row")
    .filter({ hasText: "Browser managed product" })
    .getByRole("button", { name: "Edit", exact: true })
    .click();
  await page.getByLabel("Selling price").fill("39.50");
  await page.getByRole("button", { name: "Save changes" }).click();
  await expect(
    page.getByRole("row").filter({ hasText: "Browser managed product" }),
  ).toContainText("39.50");
  const managed = await db
    .collection("products")
    .findOne({ sku: `MANAGED-${suffix}` });
  if (!managed || managed.price.toString() !== "39.50")
    throw new Error("Edited price was not persisted");
  const storefront = await context.newPage();
  monitor(storefront);
  await storefront.goto(
    `${web}/products/browser-managed-product--${managed._id}`,
  );
  await expect(
    storefront.getByRole("heading", {
      name: "Browser managed product",
      exact: true,
    }),
  ).toBeVisible();
  await expect(storefront.locator("main")).toContainText("39.50");
  const uploaded = storefront.locator("main img").first();
  await expect
    .poll(() =>
      uploaded.evaluate((img) => img.complete && img.naturalWidth > 0),
    )
    .toBe(true);
  passed(
    "Product create/edit, browser image upload, database price and rendered public image",
  );
  await storefront.close();
  await mkdir(artifactRoot, { recursive: true });
  await page.screenshot({
    path: resolve(artifactRoot, "admin-desktop.png"),
    fullPage: true,
  });
  await page.setViewportSize({ width: 390, height: 844 });
  await page.reload();
  await expect(
    page.getByRole("button", { name: "Toggle admin navigation" }),
  ).toBeVisible();
  await expect(
    page.getByRole("row").filter({ hasText: "Browser managed product" }),
  ).toBeVisible();
  const overflow = await page.evaluate(
    () => document.documentElement.scrollWidth > innerWidth,
  );
  if (overflow) throw new Error("Admin product list overflows on mobile");
  await page.screenshot({
    path: resolve(artifactRoot, "admin-mobile.png"),
    fullPage: true,
  });
  await page.setViewportSize({ width: 1440, height: 1000 });
  await page.goto(`${web}/admin/manage/pages`);
  await page.getByRole("button", { name: "Add new", exact: true }).click();
  await page.getByLabel("Page title", { exact: true }).fill("Browser CMS page");
  await page.getByLabel("URL slug", { exact: true }).fill("browser-cms-page");
  await page
    .getByLabel("Page content", { exact: true })
    .fill("## Published from admin\nThis page is persisted in MongoDB.");
  await page.getByRole("button", { name: "Save changes" }).click();
  await expect(page.getByText("Changes saved.", { exact: true })).toBeVisible();
  await page.goto(`${web}/pages/browser-cms-page`);
  await expect(
    page.getByRole("heading", { name: "Published from admin" }),
  ).toBeVisible();
  passed("CMS publication appears on the public website");
  if (syncOnly) {
    await require("./exercise-cms-sync-browser.cjs")({
      page,
      context,
      db,
      web,
      managed,
      frontendRoot,
      monitor,
      passed,
    });
    if (errors.length) throw new Error(`Browser errors: ${errors.join("; ")}`);
    await writeFile(
      resolve(artifactRoot, "sync-results.json"),
      JSON.stringify(
        {
          mode: production ? "sync-production" : "sync",
          checks,
          errors,
          thirdPartyDiagnostics,
        },
        null,
        2,
      ),
    );
    return;
  }
  if (cmsOnly) {
    await require("./exercise-cms-browser.cjs")({
      page,
      context,
      db,
      web,
      managed,
      frontendRoot,
      artifactRoot,
      monitor,
      passed,
    });
    if (errors.length) throw new Error(`Browser errors: ${errors.join("; ")}`);
    await writeFile(
      resolve(artifactRoot, "cms-results.json"),
      JSON.stringify(
        {
          mode: production ? "cms-production" : "cms",
          checks,
          errors,
          thirdPartyDiagnostics,
        },
        null,
        2,
      ),
    );
    if (thirdPartyDiagnostics.length)
      console.log(
        `NOTE: ${thirdPartyDiagnostics.length} external player compute-pressure diagnostic(s) recorded.`,
      );
    return;
  }
  // Exercise every admin destination against the real API, including empty states.
  await page.goto(`${web}/admin`);
  await expect
    .poll(() =>
      page
        .getByRole("navigation", { name: "Admin", exact: true })
        .getByRole("link")
        .count(),
    )
    .toBeGreaterThan(20);
  const destinations = await page
    .getByRole("navigation", { name: "Admin", exact: true })
    .getByRole("link")
    .evaluateAll((links) => links.map((a) => a.getAttribute("href")));
  for (const path of panelsOnly
    ? []
    : [...destinations, "/admin/inventory-history"]) {
    await page.goto(`${web}${path}`);
    await inspectLayout(page, path);
  }
  const resources = [
    [
      "categories",
      "Category name",
      { "Category name": "Browser category", "URL slug": "browser-category" },
    ],
    [
      "brands",
      "Brand name",
      { "Brand name": "Browser brand", "URL slug": "browser-brand" },
    ],
    [
      "banners",
      "Internal name",
      {
        "Internal name": "Browser banner",
        Heading: "Browser promotion",
        "Desktop image": "/images/products/mine-a5/camera.png",
      },
    ],
    [
      "sections",
      "Internal name",
      {
        "Internal name": "Browser section",
        "Section anchor": "browser-section",
        Heading: "Browser section heading",
        Content: "Browser content",
      },
    ],
    ["menus", "Menu name", { "Menu name": "Browser menu" }],
    ["footer", "Column heading", { "Column heading": "Browser footer" }],
    [
      "socials",
      "Platform / accessible label",
      {
        "Platform / accessible label": "Browser social",
        "HTTPS URL": "https://example.com",
      },
    ],
    [
      "coupons",
      "Coupon code",
      { "Coupon code": "BROWSER", "Discount value": "5" },
    ],
    ["campaigns", "Campaign name", { "Campaign name": "Browser campaign" }],
  ];
  for (const [kind, label, fields] of panelsOnly ? [] : resources) {
    const path = ["categories", "coupons"].includes(kind)
      ? `/admin/${kind}`
      : `/admin/manage/${kind}`;
    await page.goto(`${web}${path}`);
    await page.getByRole("button", { name: "Add new", exact: true }).click();
    for (const [field, value] of Object.entries(fields))
      await page.getByLabel(field, { exact: true }).fill(value);
    if (["menus", "footer"].includes(kind)) {
      await page
        .getByRole("button", { name: "Add links item", exact: true })
        .click();
      await page.getByLabel("Label", { exact: true }).fill("Browser shop link");
      await page.getByLabel("Destination", { exact: true }).fill("/products");
    }
    await page
      .getByRole("button", { name: "Save changes", exact: true })
      .click();
    await expect(
      page.getByText("Changes saved.", { exact: true }),
    ).toBeVisible();
    let article = page
      .locator("main article")
      .filter({ hasText: fields[label] });
    await article.getByRole("button", { name: "Edit", exact: true }).click();
    const edited =
      kind === "coupons" ? "BROWSEREDIT" : `${fields[label]} edited`;
    await page.getByLabel(label, { exact: true }).fill(edited);
    await page
      .getByRole("button", { name: "Save changes", exact: true })
      .click();
    article = page.locator("main article").filter({ hasText: edited });
    await expect(article).toBeVisible();
    await page
      .getByRole("searchbox", { name: "Search records", exact: true })
      .fill(edited);
    await expect(page.locator("main article")).toHaveCount(1);
    page.once("dialog", (dialog) => dialog.accept());
    await article.getByRole("button", { name: "Delete", exact: true }).click();
    await expect(article).toHaveCount(0);
    passed(`Browser create/edit/search/delete for ${kind}`);
  }
  await page.goto(`${web}/admin/customers`);
  const downloadPromise = page.waitForEvent("download");
  await page
    .getByRole("button", { name: "Export CSV / Excel", exact: true })
    .click();
  if (!(await downloadPromise).suggestedFilename().endsWith(".csv"))
    throw new Error("CSV export failed");
  passed("Customer CSV export downloads successfully");
  // Both pages share a single cookie jar, as real admin/customer tabs do.
  const customerContext = context;
  const customer = await customerContext.newPage();
  monitor(customer);
  await customer.setViewportSize({ width: 390, height: 844 });
  await customer.goto(`${web}/login?next=%2Fadmin%2Fproducts`);
  await customer
    .getByLabel("Email address")
    .fill("customer@browser-test.invalid");
  await customer.getByLabel("Password", { exact: true }).fill(password);
  await customer.getByRole("button", { name: "Sign in", exact: true }).click();
  await expect(customer).toHaveURL(`${web}/account`, { timeout: 20000 });
  await page.reload();
  await expect(page).not.toHaveURL(/\/admin\/login$/);
  if (
    (await (await context.request.get(`${api}/auth/admin/me`)).json()).user
      .id !== ownerId
  )
    throw new Error("Customer login replaced the admin identity");
  if (
    (await (await context.request.get(`${api}/auth/me`)).json()).user.id !==
    customerId
  )
    throw new Error("Customer identity is incorrect");
  passed(
    "Real customer/admin logins coexist in one browser and customer next=admin stays in customer panel",
  );
  await page
    .locator("#admin-sidebar")
    .getByRole("link", { name: "Elementry.MEDIA", exact: true })
    .click();
  await expect(page).toHaveURL(`${web}/`);
  await page.locator('header a[href="/account"]').click();
  await expect(
    page.getByText("Welcome back, Browser Customer.", { exact: true }),
  ).toBeVisible();
  await page.goBack();
  await page.goBack();
  await expect(
    page.getByRole("navigation", { name: "Admin", exact: true }),
  ).toBeVisible();
  passed(
    "SPA navigation between panels restores the correct independent identity/store",
  );
  await customer.goto(`${web}/products/browser-checkout-camera--${productId}`);
  await customer
    .getByRole("button", { name: "Save to wishlist", exact: true })
    .click();
  await expect(
    customer.getByRole("button", { name: "Saved to wishlist", exact: true }),
  ).toBeVisible();
  await customer.goto(`${web}/account/wishlist`);
  await expect(
    customer.getByRole("heading", {
      name: "Browser checkout camera",
      exact: true,
    }),
  ).toBeVisible();
  await customer
    .getByRole("button", { name: "Remove from wishlist", exact: true })
    .click();
  await expect(
    customer.getByRole("heading", { name: "Nothing saved yet", exact: true }),
  ).toBeVisible();
  passed("Customer wishlist add/list/remove works with the real database");
  await customer.goto(`${web}/products/browser-checkout-camera--${productId}`);
  await customer
    .getByRole("button", { name: "Add to cart", exact: true })
    .click();
  await expect(customer.getByText("Added to your cart.")).toBeVisible();
  await customer.goto(`${web}/cart`);
  await customer
    .getByRole("button", {
      name: "Increase Browser checkout camera quantity",
      exact: true,
    })
    .click();
  await expect
    .poll(
      async () =>
        (await (await context.request.get(`${api}/cart`)).json()).items[0]
          .quantity,
    )
    .toBe(2);
  await customer
    .getByRole("button", {
      name: "Decrease Browser checkout camera quantity",
      exact: true,
    })
    .click();
  await expect
    .poll(
      async () =>
        (await (await context.request.get(`${api}/cart`)).json()).items[0]
          .quantity,
    )
    .toBe(1);
  passed("Customer cart quantity controls persist before checkout");
  await customer.goto(`${web}/checkout`);
  await customer.getByLabel("Recipient name").fill("Browser Customer");
  await customer.getByLabel("Phone number").fill("9999999999");
  await customer
    .getByLabel("Address line 1", { exact: true })
    .fill("123 Test Road");
  await customer.getByLabel("City", { exact: true }).fill("Delhi");
  await customer.getByLabel("State / region").fill("Delhi");
  await customer.getByLabel("Postal code").fill("110001");
  await customer.getByRole("button", { name: "Continue to shipping" }).click();
  await customer.getByRole("button", { name: "Continue to payment" }).click();
  await expect(
    customer.getByText("Payment method: cash on delivery.", { exact: false }),
  ).toBeVisible();
  await customer
    .getByRole("button", { name: "Place cash on delivery order" })
    .click();
  await expect(customer).toHaveURL(/\/account\/orders\/[a-f0-9-]+$/, {
    timeout: 20000,
  });
  await expect(
    customer.getByRole("heading", { name: "Order details", exact: true }),
  ).toBeVisible();
  if ((await db.collection("products").findOne({ _id: productId })).stock !== 2)
    throw new Error("Browser checkout did not decrement stock");
  const orderId = new URL(customer.url()).pathname.split("/").at(-1);
  passed("Customer COD checkout, order details and database stock reservation");
  for (const path of [
    "/account",
    "/account/profile",
    "/account/addresses",
    "/account/payment-methods",
    "/account/wishlist",
    "/account/tracking",
    "/account/returns",
    "/account/settings",
    "/account/orders",
    "/cart",
    "/products",
    "/search?q=Browser",
  ]) {
    await customer.goto(`${web}${path}`);
    await inspectLayout(customer, path);
  }
  await customer.goto(`${web}/account/profile`);
  await customer
    .getByLabel("Full name", { exact: true })
    .fill("Browser Customer Updated");
  await customer
    .getByRole("button", { name: "Save profile", exact: true })
    .click();
  await expect(
    customer.getByText("Profile saved.", { exact: true }),
  ).toBeVisible();
  if (
    (await db.collection("users").findOne({ _id: customerId })).name !==
    "Browser Customer Updated"
  )
    throw new Error("Customer profile was not persisted");
  await customer.goto(`${web}/account/addresses`);
  await customer
    .getByRole("button", { name: "Add address", exact: true })
    .click();
  for (const [label, value] of Object.entries({
    "Address label": "Browser Home",
    "Recipient name": "Browser Customer",
    "Phone number": "9999999999",
    "Address line 1": "123 Browser Road",
    City: "Delhi",
    "State / region": "Delhi",
    "Postal code": "110001",
    "Country code": "IN",
  }))
    await customer.getByLabel(label, { exact: true }).fill(value);
  await customer
    .getByRole("button", { name: "Save address", exact: true })
    .click();
  await expect(
    customer.getByText("Address saved.", { exact: true }),
  ).toBeVisible();
  await customer.getByRole("button", { name: "Edit", exact: true }).click();
  await customer
    .getByLabel("Address line 1", { exact: true })
    .fill("456 Updated Browser Road");
  await customer
    .getByRole("button", { name: "Save address", exact: true })
    .click();
  await expect(
    customer.getByText("456 Updated Browser Road", { exact: false }),
  ).toBeVisible();
  await customer.getByRole("button", { name: "Remove", exact: true }).click();
  await customer
    .getByRole("alertdialog")
    .getByRole("button", { name: "Confirm", exact: true })
    .click();
  await expect(
    customer.getByText("No saved addresses", { exact: true }),
  ).toBeVisible();
  passed(
    "Customer profile and saved-address create/edit/delete persist independently",
  );
  await customer.goto(`${web}/account/payment-methods`);
  await customer
    .getByRole("button", { name: "Add UPI ID", exact: true })
    .click();
  await customer
    .getByLabel("Payment label", { exact: true })
    .fill("Browser UPI");
  await customer.getByLabel("UPI ID", { exact: true }).fill("browser@bank");
  await customer
    .getByRole("button", { name: "Save UPI details", exact: true })
    .click();
  await expect(
    customer.getByText("browser@bank", { exact: true }),
  ).toBeVisible();
  await customer.getByRole("button", { name: "Remove", exact: true }).click();
  await customer
    .getByRole("alertdialog")
    .getByRole("button", { name: "Confirm", exact: true })
    .click();
  await expect(customer.getByText("browser@bank", { exact: true })).toHaveCount(
    0,
  );
  passed("Customer UPI detail save/remove works without making a payment");
  await page.goto(`${web}/admin/orders/${orderId}`);
  await expect(
    page.getByRole("combobox", { name: "Fulfillment status", exact: true }),
  ).toBeVisible();
  for (const status of ["CONFIRMED", "PROCESSING"]) {
    await page
      .getByRole("combobox", { name: "Fulfillment status", exact: true })
      .selectOption(status);
    await page.getByRole("button", { name: "Save order", exact: true }).click();
    await expect
      .poll(
        async () =>
          (await db.collection("orders").findOne({ _id: orderId }))
            .fulfillmentStatus,
      )
      .toBe(status);
  }
  await page.goto(`${web}/admin/orders/${orderId}/invoice`);
  await inspectLayout(page, "invoice");
  passed("Admin order transitions persist and invoice renders");
  await customer.goto(`${web}/account/orders/${orderId}`);
  await expect(customer.locator("main")).toContainText("processing", {
    ignoreCase: true,
  });
  passed("Admin order update is rendered in the customer panel");
  await page.goto(`${web}/admin/products`);
  await page
    .getByRole("searchbox", { name: "Search products", exact: true })
    .fill("Browser managed product");
  const deleteRow = page
    .getByRole("row")
    .filter({ hasText: "Browser managed product" });
  await deleteRow.getByRole("button", { name: "Delete", exact: true }).click();
  await page
    .getByRole("alertdialog")
    .getByRole("button", { name: "Confirm", exact: true })
    .click();
  await expect(deleteRow).toHaveCount(0);
  if (await db.collection("products").findOne({ _id: managed._id }))
    throw new Error("Browser product deletion was not persisted");
  passed(
    "Product deletion through browser confirmation and database verification",
  );
  await page.getByRole("button", { name: "Sign out", exact: true }).click();
  await expect(page).toHaveURL(`${web}/admin/login`, { timeout: 20000 });
  await customer.reload();
  await expect(
    customer.getByRole("heading", { name: "Order details", exact: true }),
  ).toBeVisible();
  passed("Admin logout preserves the signed-in customer and order access");
  await page.getByLabel("Email address").fill("owner@browser-test.invalid");
  await page.getByLabel("Password", { exact: true }).fill(password);
  await page.getByRole("button", { name: "Sign in", exact: true }).click();
  await expect(page).toHaveURL(`${web}/admin`, { timeout: 20000 });
  await customer.setViewportSize({ width: 1440, height: 1000 });
  await customer.getByRole("button", { name: "Sign out", exact: true }).click();
  await expect(customer).toHaveURL(/\/login/, { timeout: 20000 });
  await page.reload();
  await expect(
    page.getByRole("navigation", { name: "Admin", exact: true }),
  ).toBeVisible();
  passed("Customer logout preserves the signed-in administrator");
  await customer.goto(`${web}/register`);
  await customer.getByLabel("Full name").fill("Registered browser customer");
  await customer
    .getByLabel("Email address")
    .fill(`registered-${suffix}@browser-test.invalid`);
  await customer.getByLabel("Password", { exact: true }).fill(password);
  await customer
    .getByRole("button", { name: "Create account", exact: true })
    .click();
  await expect(customer).toHaveURL(`${web}/account`, { timeout: 20000 });
  await page.reload();
  await expect(
    page.getByRole("navigation", { name: "Admin", exact: true }),
  ).toBeVisible();
  passed("Customer signup and dashboard do not replace the admin session");
  await customer.goto(`${web}/account/settings`);
  await customer.getByLabel("Offers and product news", { exact: true }).check();
  await customer
    .getByRole("button", { name: "Save preferences", exact: true })
    .click();
  await expect(
    customer.getByText("Preferences saved.", { exact: true }),
  ).toBeVisible();
  await customer.getByLabel("Current password", { exact: true }).fill(password);
  await customer
    .getByLabel("New password", { exact: true })
    .fill(`${password} customer changed`);
  await customer
    .getByRole("button", { name: "Change password", exact: true })
    .click();
  await expect(customer).toHaveURL(/\/login/, { timeout: 20000 });
  await page.reload();
  await expect(
    page.getByRole("navigation", { name: "Admin", exact: true }),
  ).toBeVisible();
  await customer
    .getByLabel("Email address")
    .fill(`registered-${suffix}@browser-test.invalid`);
  await customer
    .getByLabel("Password", { exact: true })
    .fill(`${password} customer changed`);
  await customer.getByRole("button", { name: "Sign in", exact: true }).click();
  await expect(customer).toHaveURL(/\/account(?:\/settings)?$/, {
    timeout: 20000,
  });
  passed(
    "Customer preferences/password change and re-login preserve admin access",
  );
  for (const role of [
    "ADMIN",
    "PRODUCT_MANAGER",
    "ORDER_MANAGER",
    "CONTENT_MANAGER",
  ]) {
    await db.collection("users").insertOne({
      _id: randomUUID(),
      email: `${role.toLowerCase()}@browser-test.invalid`,
      name: role,
      role,
      passwordHash,
      disabledAt: null,
      createdAt: now,
      updatedAt: now,
    });
    const roleContext = await browser.newContext({
      viewport: { width: 390, height: 844 },
    });
    const rolePage = await roleContext.newPage();
    monitor(rolePage);
    await rolePage.goto(`${web}/admin/login`);
    await rolePage
      .getByLabel("Email address")
      .fill(`${role.toLowerCase()}@browser-test.invalid`);
    await rolePage.getByLabel("Password", { exact: true }).fill(password);
    await rolePage
      .getByRole("button", { name: "Sign in", exact: true })
      .click();
    await expect(rolePage).toHaveURL(`${web}/admin`, { timeout: 20000 });
    const blocked =
      role === "PRODUCT_MANAGER" || role === "CONTENT_MANAGER"
        ? "/admin/orders"
        : role === "ORDER_MANAGER"
          ? "/admin/products"
          : "/admin/staff";
    await rolePage.goto(`${web}${blocked}`);
    await expect(
      rolePage.getByText("You do not have permission to perform this action."),
    ).toBeVisible({ timeout: 20000 });
    passed(`Real browser sign-in and restricted access for ${role}`);
    await roleContext.close();
  }
  await page.goto(`${web}/admin/security`);
  await page.getByLabel("Current password", { exact: true }).fill(password);
  await page
    .getByLabel("New password", { exact: true })
    .fill(`${password} admin changed`);
  await page
    .getByRole("button", { name: "Change password", exact: true })
    .click();
  await expect(page).toHaveURL(`${web}/admin/login`, { timeout: 20000 });
  await customer.reload();
  await expect(
    customer.getByRole("navigation", { name: "Customer account", exact: true }),
  ).toBeVisible();
  await page.getByLabel("Email address").fill("owner@browser-test.invalid");
  await page
    .getByLabel("Password", { exact: true })
    .fill(`${password} admin changed`);
  await page.getByRole("button", { name: "Sign in", exact: true }).click();
  await expect(page).toHaveURL(`${web}/admin`, { timeout: 20000 });
  passed("Admin password change and re-login preserve the customer session");
  if (errors.length) throw new Error(`Browser errors: ${errors.join("; ")}`);
  await writeFile(
    resolve(artifactRoot, panelsOnly ? "panels-results.json" : "results.json"),
    JSON.stringify(
      {
        mode: panelsOnly ? "panels" : "full",
        checks,
        errors,
        thirdPartyDiagnostics,
      },
      null,
      2,
    ),
  );
  passed(
    "No browser exceptions or local server 5xx responses during checked flows",
  );
}
main()
  .catch(async (e) => {
    console.error(e.message);
    if (browser) {
      await mkdir(artifactRoot, { recursive: true });
      for (const [index, failedPage] of browser
        .contexts()
        .flatMap((c) => c.pages())
        .entries()) {
        console.error(`Browser page at failure: ${failedPage.url()}`);
        await failedPage
          .screenshot({
            path: resolve(artifactRoot, `failure-${index}.png`),
            fullPage: true,
          })
          .catch(() => undefined);
      }
    }
    if (errors.length)
      console.error(`Captured browser errors: ${errors.join("; ")}`);
    if (logs.length)
      console.error(
        logs
          .slice(-8)
          .join("")
          .replace(/mongodb(?:\+srv)?:\/\/\S+/g, "[redacted]"),
      );
    process.exitCode = 1;
  })
  .finally(async () => {
    if (browser) await browser.close();
    for (const child of children.reverse())
      if (child.pid) {
        if (process.platform === "win32")
          spawnSync("taskkill", ["/pid", String(child.pid), "/t", "/f"], {
            windowsHide: true,
            stdio: "ignore",
          });
        else child.kill("SIGTERM");
      }
    if (mongo) {
      if (
        database.startsWith("browser_test_") &&
        mongo.db(database).databaseName === database
      )
        await mongo.db(database).dropDatabase();
      await mongo.close();
    }
    if (process.env.REDIS_URL) {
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
    }
  });
