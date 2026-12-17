// Reproducible full product flow with real browser uploads, API and isolated database.
const { expect } = require("../../Frontend/node_modules/@playwright/test");
const { resolve } = require("node:path");
module.exports = async function ({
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
  expectHttpError,
}) {
  await require('./exercise-product-sync-browser.cjs')({ page, context, db, web, monitor, passed });
  const customer = await context.newPage();
  monitor(customer);
  const products = db.collection("products");
  const save = async () => {
    await page
      .getByRole("button", { name: "Save changes", exact: true })
      .click();
    await expect(
      page.getByRole("button", { name: "Cancel", exact: true }),
    ).toHaveCount(0, { timeout: 30000 });
  };
  let name = "Product system camera",
    id;
  const row = () => page.getByRole("row").filter({ hasText: name });
  const edit = async () => {
    await page.goto(web + "/admin/products");
    await page.getByLabel("Search products", { exact: true }).fill(name);
    await expect(row()).toBeVisible();
    await row().getByRole("button", { name: "Edit", exact: true }).click();
    await expect(page.getByLabel("Product name", { exact: true })).toHaveValue(
      name,
    );
  };
  const detail = () => web + "/products/product-system-camera";
  await page.goto(web + "/admin/categories");
  await page.getByRole("button", { name: "Add new", exact: true }).click();
  await page
    .getByLabel("Category name", { exact: true })
    .fill("Product system subcategory");
  await page
    .getByLabel("URL slug", { exact: true })
    .fill("product-system-subcategory");
  const parent = await db
    .collection("adminRecords")
    .findOne({ kind: "categories", "data.slug": "show" });
  await page
    .getByLabel("Parent category ID (optional)", { exact: true })
    .selectOption(parent._id);
  await save();
  await page.goto(web + "/admin/products");
  await page
    .getByRole("button", { name: "Create product", exact: true })
    .click();
  for (const [label, value] of Object.entries({
    "Product name": name,
    SKU: "SYSTEM-CAMERA",
    "URL slug": "product-system-camera",
    "Short description": "A complete saved camera summary.",
    "Detailed description":
      "## Product system overview\nDatabase managed technical details.",
    "Selling price": "125.50",
    "Regular price": "150.00",
    "Stock quantity": "99",
    "Features (one per line)": "4K recording\nLightweight body",
    Dimensions: "10 x 20 x 30 cm",
    Weight: "1 kg",
    Material: "Aluminium",
    "Tags (one per line)": "broadcast\ncamera",
    "SEO title": "Product system camera SEO",
    "Meta description": "Saved product search description",
  }))
    await page.getByLabel(label, { exact: true }).fill(value);
  await page.getByLabel("Category slug", { exact: true }).selectOption("show");
  await page
    .getByLabel("Subcategory", { exact: true })
    .selectOption("product-system-subcategory");
  await page
    .getByLabel("Brand name", { exact: true })
    .selectOption("MiNE Media");
  await page
    .getByLabel("Product status", { exact: true })
    .selectOption("draft");
  for (const flag of ["Featured", "Trending", "Best Seller", "New Arrival"])
    await page.getByLabel(flag, { exact: true }).check();
  await page
    .getByRole("button", {
      name: "Add technical specifications item",
      exact: true,
    })
    .click();
  await page.getByLabel("Specification", { exact: true }).fill("Resolution");
  await page.getByLabel("Value", { exact: true }).fill("4K");
  for (const [index, variant] of [
    { name: "Black / Large", sku: "SYSTEM-BLACK", stock: "3", colour: "Black" },
    { name: "White / Small", sku: "SYSTEM-WHITE", stock: "2", colour: "White" },
  ].entries()) {
    await page
      .getByRole("button", { name: "Add variations item", exact: true })
      .click();
    const group = page.getByRole("group", { name: "Variations", exact: true });
    await group
      .getByLabel("Variation name", { exact: true })
      .nth(index)
      .fill(variant.name);
    await group
      .getByLabel("Variation SKU", { exact: true })
      .nth(index)
      .fill(variant.sku);
    await group
      .getByLabel("Stock", { exact: true })
      .nth(index)
      .fill(variant.stock);
    await group
      .getByRole("button", { name: "Add attributes item", exact: true })
      .nth(index)
      .click();
    await group
      .getByLabel("Attribute (size, colour, etc.)", { exact: true })
      .nth(index)
      .fill("Colour");
    await group
      .getByLabel("Value", { exact: true })
      .nth(index)
      .fill(variant.colour);
  }
  await page
    .getByRole("group", { name: "Related products", exact: true })
    .getByRole("checkbox", { name: /Browser checkout camera/ })
    .check();
  await page
    .getByLabel("Upload image", { exact: true })
    .first()
    .setInputFiles([
      resolve(frontendRoot, "public/images/products/mine-a5/camera.png"),
      resolve(frontendRoot, "public/images/products/mine-a320h/front.jpg"),
    ]);
  await expect
    .poll(
      async () =>
        (
          await page
            .getByLabel("Images (first image is the main image)", {
              exact: true,
            })
            .inputValue()
        )
          .split("\n")
          .filter(Boolean).length,
      { timeout: 90000 },
    )
    .toBe(2);
  await save();
  await expect(row()).toBeVisible();
  let saved = await products.findOne({ sku: "SYSTEM-CAMERA" });
  id = saved._id;
  expect(saved).toMatchObject({
    name,
    status: "draft",
    active: false,
    stock: 5,
    category: "show",
    subcategory: "product-system-subcategory",
    dimensions: "10 x 20 x 30 cm",
    weight: "1 kg",
    material: "Aluminium",
    features: ["4K recording", "Lightweight body"],
    specifications: [{ label: "Resolution", value: "4K" }],
    seo: {
      title: "Product system camera SEO",
      description: "Saved product search description",
    },
  });
  expect(saved.images).toHaveLength(2);
  expect(saved.relatedProductIds).toHaveLength(1);
  expect(saved.flags).toHaveLength(4);
  expect(saved.variants).toHaveLength(2);
  expect(
    (await context.request.get(web + "/api/v1/products/" + id)).status(),
  ).toBe(404);
  await row().getByRole("button", { name: "View", exact: true }).click();
  await expect(
    page.getByRole("region", { name: "Product preview", exact: true }),
  ).toContainText("Status: draft");
  await expect(
    page.getByRole("region", { name: "Product preview", exact: true }),
  ).toContainText("Resolution");
  await page
    .getByRole("button", { name: "Close preview", exact: true })
    .click();
  await page.reload();
  await expect(row()).toContainText("draft");
  passed(
    "Created a fully populated draft through the admin form, uploaded two persistent images and verified private preview/database refresh",
  );
  await edit();
  await page
    .getByLabel("Product status", { exact: true })
    .selectOption("active");
  await save();
  for (const path of [
    detail(),
    web + "/categories/show",
    web + "/categories/product-system-subcategory",
    web + "/products?brand=MiNE%20Media",
    web + "/search?q=Product%20system",
  ]) {
    await customer.goto(path);
    await expect(
      customer.getByRole("heading", { name, exact: true }),
    ).toBeVisible({ timeout: 20000 });
  }
  await customer.goto(web);
  const publicContent = await (
    await context.request.get(web + "/api/v1/content?version=2")
  ).json();
  for (const flag of saved.flags) {
    const section = publicContent.sections.find(
      (s) => s.productFlag === flag && !s.productIds.length,
    );
    expect(section).toBeTruthy();
    await expect(
      customer
        .locator("section")
        .filter({
          has: customer.locator(`[id="section-${section.id}-heading"]`),
        })
        .getByRole("heading", { name, exact: true }),
    ).toBeVisible();
  }
  await customer.goto(detail());
  await expect(
    customer.getByRole("region", { name: "Related products", exact: true }),
  ).toContainText("Browser checkout camera");
  for (const image of await customer.locator("main img").all()) {
    await image.scrollIntoViewIfNeeded();
    await expect
      .poll(() => image.evaluate((img) => img.complete && img.naturalWidth > 0))
      .toBe(true);
  }
  await inspectLayout(customer, detail());
  passed(
    "Publishing populated category and subcategory pages, brand catalog, search, related products and all four homepage merchandising groups",
  );
  const initialImages = [...saved.images];
  await edit();
  name = "Updated product system camera";
  await page.getByLabel("Product name", { exact: true }).fill(name);
  await page.getByLabel("Selling price", { exact: true }).fill("110.25");
  await page
    .getByLabel("Detailed description", { exact: true })
    .fill("## Updated system description\nSaved customer-facing update.");
  await page
    .getByRole("group", { name: "Technical specifications", exact: true })
    .getByLabel("Value", { exact: true })
    .fill("8K");
  const previews = page
    .locator("div.rounded-lg.border.p-2")
    .filter({ has: page.locator("img") });
  await previews
    .nth(1)
    .getByRole("button", { name: "Move up", exact: true })
    .click();
  await previews
    .nth(1)
    .getByRole("button", { name: "Remove image 2", exact: true })
    .click();
  await page
    .getByLabel("Upload image", { exact: true })
    .first()
    .setInputFiles(
      resolve(frontendRoot, "public/images/products/mine-a5/camera.png"),
    );
  await expect
    .poll(
      async () =>
        (
          await page
            .getByLabel("Images (first image is the main image)", {
              exact: true,
            })
            .inputValue()
        )
          .split("\n")
          .filter(Boolean).length,
      { timeout: 60000 },
    )
    .toBe(2);
  await save();
  saved = await products.findOne({ _id: id });
  expect(saved.images[0]).toBe(initialImages[1]);
  expect(saved.images).not.toContain(initialImages[0]);
  await page.reload();
  await expect(row()).toContainText("110.25");
  await customer.goto(detail());
  await expect(
    customer.getByRole("heading", { name, exact: true }),
  ).toBeVisible();
  await expect(customer.locator("main")).toContainText("110.25");
  await expect(
    customer.getByRole("heading", {
      name: "Updated system description",
      exact: true,
    }),
  ).toBeVisible();
  await expect(customer.locator("main")).toContainText("8K");
  await expect(customer.locator("main img").first()).toHaveAttribute(
    "src",
    new RegExp(encodeURIComponent(saved.images[0])),
  );
  await customer.reload();
  await expect(
    customer.getByRole("heading", { name, exact: true }),
  ).toBeVisible();
  passed(
    "Edited name, price, description, specifications and main/gallery images; confirmed customer rendering and refresh persistence",
  );
  for (const [availability, label] of [
    ["out-of-stock", "Out of stock"],
    ["on-request", "Availability: confirm with us"],
  ]) {
    await edit();
    await page
      .getByLabel("Availability", { exact: true })
      .selectOption(availability);
    await save();
    await customer.goto(detail());
    await expect(customer.getByText(label, { exact: true })).toBeVisible();
    await customer
      .getByLabel("Choose an option", { exact: true })
      .selectOption(saved.variants[0].id);
    await expect(
      customer.getByRole("button", { name: "Add to cart", exact: true }),
    ).toBeDisabled();
    await expect(
      customer.getByRole("button", { name: "Buy now", exact: true }),
    ).toBeDisabled();
  }
  await edit();
  await page.getByLabel("Availability", { exact: true }).selectOption("");
  await page
    .getByRole("group", { name: "Variations", exact: true })
    .getByLabel("Stock", { exact: true })
    .first()
    .fill("4");
  await save();
  expect((await products.findOne({ _id: id })).stock).toBe(6);
  await customer.goto(web + "/login");
  await customer
    .getByLabel("Email address", { exact: true })
    .fill("customer@browser-test.invalid");
  await customer.getByLabel("Password", { exact: true }).fill(password);
  await customer.getByRole("button", { name: "Sign in", exact: true }).click();
  await expect(customer).toHaveURL(web + "/account");
  await customer.goto(detail());
  await customer
    .getByLabel("Choose an option", { exact: true })
    .selectOption(saved.variants[0].id);
  await customer.getByRole("button", { name: "Buy now", exact: true }).click();
  await expect(customer).toHaveURL(web + "/checkout");
  for (const [label, value] of Object.entries({
    "Recipient name": "Product Customer",
    "Phone number": "9999999999",
    "Address line 1": "123 Test Road",
    City: "Delhi",
    "State / region": "Delhi",
    "Postal code": "110001",
  }))
    await customer.getByLabel(label, { exact: true }).fill(value);
  await customer
    .getByRole("button", { name: "Continue to shipping", exact: true })
    .click();
  await customer
    .getByRole("button", { name: "Continue to payment", exact: true })
    .click();
  await customer
    .getByRole("button", { name: "Place cash on delivery order", exact: true })
    .click();
  await expect(customer).toHaveURL(/\/account\/orders\/[a-f0-9-]+$/, {
    timeout: 30000,
  });
  saved = await products.findOne({ _id: id });
  expect(saved.stock).toBe(5);
  expect(saved.variants[0].stock).toBe(3);
  await customer.reload();
  expect((await products.findOne({ _id: id })).stock).toBe(5);
  passed(
    "Manual availability blocks both purchase buttons; real customer checkout reduced total and selected-variation stock exactly once",
  );
  await page.goto(web + "/admin/products");
  await page.getByLabel("Search products", { exact: true }).fill(name);
  await expect(row()).toBeVisible();
  await page
    .getByLabel("Visibility / stock", { exact: true })
    .selectOption("active");
  await page
    .getByLabel("Filter category", { exact: true })
    .selectOption("product-system-subcategory");
  await page
    .getByLabel("Filter brand", { exact: true })
    .selectOption("MiNE Media");
  await page
    .getByLabel("Sort products", { exact: true })
    .selectOption("price-asc");
  await expect(row()).toBeVisible();
  await page.getByLabel("Select " + name, { exact: true }).check();
  await page
    .getByLabel("Bulk action", { exact: true })
    .selectOption("inactive");
  await page
    .getByRole("button", { name: "Apply to selected", exact: true })
    .click();
  await expect(
    page.getByText("1 product set to inactive.", { exact: true }),
  ).toBeVisible();
  expect(
    (await context.request.get(web + "/api/v1/products/" + id)).status(),
  ).toBe(404);
  await customer.goto(web + "/search?q=Updated%20product%20system");
  await expect(
    customer.getByRole("heading", { name, exact: true }),
  ).toHaveCount(0);
  await customer.goto(web);
  await expect(
    customer.getByRole("heading", { name, exact: true }),
  ).toHaveCount(0);
  await page
    .getByLabel("Visibility / stock", { exact: true })
    .selectOption("inactive");
  await expect(row()).toBeVisible();
  await page.getByLabel("Select " + name, { exact: true }).check();
  await page.getByLabel("Bulk action", { exact: true }).selectOption("active");
  await page
    .getByRole("button", { name: "Apply to selected", exact: true })
    .click();
  await expect(
    page.getByText("1 product set to active.", { exact: true }),
  ).toBeVisible();
  await customer.goto(detail());
  await expect(
    customer.getByRole("heading", { name, exact: true }),
  ).toBeVisible();
  await page
    .getByLabel("Visibility / stock", { exact: true })
    .selectOption("active");
  await expect(row()).toBeVisible();
  await row().getByRole("button", { name: "Delete", exact: true }).click();
  await expect(page.getByRole("alertdialog")).toBeVisible();
  await page.getByRole("button", { name: "Cancel", exact: true }).click();
  expect(await products.findOne({ _id: id })).toBeTruthy();
  expectHttpError(web + "/api/v1/admin/products/" + id, 409);
  await row().getByRole("button", { name: "Delete", exact: true }).click();
  await page.getByRole("button", { name: "Confirm", exact: true }).click();
  await expect(
    page.getByText(
      "This product has order history. Deactivate it instead of deleting it.",
      { exact: true },
    ),
  ).toBeVisible();
  passed(
    "Admin search/category/brand/status/sort and bulk deactivate/republish update public pages; delete confirmation and order-history protection work",
  );
  await page.goto(web + "/admin/products");
  await page
    .getByRole("button", { name: "Create product", exact: true })
    .click();
  await page
    .getByLabel("Product name", { exact: true })
    .fill("Delete this unused product");
  await page.getByLabel("SKU", { exact: true }).fill("SYSTEM-CAMERA");
  await page.getByLabel("Selling price", { exact: true }).fill("20.00");
  await page.getByLabel("Stock quantity", { exact: true }).fill("1");
  await page.getByLabel("Category slug", { exact: true }).selectOption("show");
  expectHttpError(web + "/api/v1/admin/products", 409);
  await page.getByRole("button", { name: "Save changes", exact: true }).click();
  await expect(
    page.getByText(
      "A product with this SKU or URL slug already exists. Use a unique value.",
      { exact: true },
    ),
  ).toBeVisible();
  await page.getByLabel("SKU", { exact: true }).fill("SYSTEM-DELETE");
  await save();
  const disposable = await products.findOne({ sku: "SYSTEM-DELETE" });
  await page
    .getByLabel("Search products", { exact: true })
    .fill("Delete this unused product");
  await expect(
    page.getByRole("row").filter({ hasText: "Delete this unused product" }),
  ).toBeVisible();
  await page
    .getByLabel("Select Delete this unused product", { exact: true })
    .check();
  await page.getByLabel("Bulk action", { exact: true }).selectOption("delete");
  await page
    .getByRole("button", { name: "Apply to selected", exact: true })
    .click();
  await page.getByRole("button", { name: "Confirm", exact: true }).click();
  await expect(
    page.getByText("1 product deleted.", { exact: true }),
  ).toBeVisible();
  await page.reload();
  await expect(
    page.getByRole("row").filter({ hasText: "Delete this unused product" }),
  ).toHaveCount(0);
  expect(await products.findOne({ _id: disposable._id })).toBeNull();
  expect(
    (
      await context.request.get(web + "/api/v1/products/" + disposable._id)
    ).status(),
  ).toBe(404);
  await page.getByLabel("Search products", { exact: true }).fill("");
  await inspectLayout(page, "/admin/products");
  await page.screenshot({
    path: resolve(artifactRoot, "products-admin.png"),
    fullPage: true,
  });
  await edit();
  await inspectLayout(page, "/admin/products editor");
  await page.screenshot({
    path: resolve(artifactRoot, "products-editor.png"),
    fullPage: true,
  });
  const newer = await context.request.patch(
    web + "/api/v1/admin/products/" + id,
    { data: { shortDescription: "A newer saved description" } },
  );
  expect(newer.status()).toBe(200);
  await page
    .getByLabel("Short description", { exact: true })
    .fill("Stale unsaved copy");
  await page.getByRole("button", { name: "Save changes", exact: true }).click();
  await expect(
    page.getByText(
      "Another change was saved after you opened this product. Cancel and reopen the editor before saving again.",
      { exact: true },
    ),
  ).toBeVisible();
  expect((await products.findOne({ _id: id })).shortDescription).toBe(
    "A newer saved description",
  );
  await page.getByRole("button", { name: "Cancel", exact: true }).click();
  await edit();
  await expect(
    page.getByLabel("Short description", { exact: true }),
  ).toHaveValue("A newer saved description");
  await page.getByRole("button", { name: "Cancel", exact: true }).click();
  passed(
    "Confirmed permanent deletion and refresh persistence; product table, full editor and detail page fit mobile, tablet and desktop widths",
  );
  passed(
    "Duplicate SKU and stale-editor conflicts show actionable messages and preserve the newer database state",
  );
  await customer.close();
};
