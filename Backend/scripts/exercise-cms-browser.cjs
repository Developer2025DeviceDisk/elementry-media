const { expect } = require("../../Frontend/node_modules/@playwright/test");
const { resolve } = require("node:path");
module.exports = async function ({
  page,
  context,
  db,
  web,
  managed,
  frontendRoot,
  artifactRoot,
  monitor,
  passed,
}) {
  const publicPage = await context.newPage();
  monitor(publicPage);
  const editProduct = async () => {
    await page.goto(`${web}/admin/products`);
    await page
      .getByRole("row")
      .filter({ hasText: "Browser managed product" })
      .getByRole("button", { name: "Edit", exact: true })
      .click();
  };
  const save = async () => {
    await page
      .getByRole("button", { name: "Save changes", exact: true })
      .click();
    await expect(
      page.getByRole("button", { name: "Cancel", exact: true }),
    ).toHaveCount(0, { timeout: 30000 });
  };
  const productPath = `/products/browser-managed-product--${managed._id}`;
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
  await editProduct();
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
        ).split("\n").length,
      { timeout: 60000 },
    )
    .toBe(3);
  await expect(
    page.getByRole("button", { name: "Save changes", exact: true }),
  ).toBeEnabled();
  await page.getByLabel("Stock quantity", { exact: true }).fill("0");
  await page.getByLabel("Regular price", { exact: true }).fill("55.00");
  await page
    .getByLabel("Short description", { exact: true })
    .fill("CMS short description");
  await page
    .getByLabel("Detailed description", { exact: true })
    .fill("## CMS product overview\nSaved detailed product copy.");
  await page
    .getByLabel("Features (one per line)", { exact: true })
    .fill("CMS feature one\nCMS feature two");
  await page
    .getByRole("button", { name: "Add use cases item", exact: true })
    .click();
  await page
    .getByRole("group", { name: "Use cases", exact: true })
    .getByLabel("Title", { exact: true })
    .fill("CMS use case");
  await page
    .getByRole("group", { name: "Use cases", exact: true })
    .getByLabel("Description", { exact: true })
    .fill("Persisted product use case");
  await page
    .getByRole("button", { name: "Add product faqs item", exact: true })
    .click();
  await page
    .getByRole("group", { name: "Product FAQs", exact: true })
    .getByLabel("Question", { exact: true })
    .fill("CMS product question?");
  await page
    .getByRole("group", { name: "Product FAQs", exact: true })
    .getByLabel("Answer", { exact: true })
    .fill("CMS product answer");
  await page
    .getByLabel("Included accessories (one per line)", { exact: true })
    .fill("CMS accessory");
  const clip = await page.evaluate(async () => {
    const canvas = document.createElement("canvas");
    canvas.width = 320;
    canvas.height = 180;
    const ctx = canvas.getContext("2d");
    const stream = canvas.captureStream(12);
    const recorder = new MediaRecorder(stream, {
      mimeType: "video/webm;codecs=vp8",
    });
    const parts = [];
    const done = new Promise((resolve) => {
      recorder.onstop = async () => {
        const reader = new FileReader();
        reader.onload = () => resolve(String(reader.result).split(",")[1]);
        reader.readAsDataURL(new Blob(parts, { type: "video/webm" }));
      };
    });
    recorder.ondataavailable = (e) => parts.push(e.data);
    recorder.start();
    for (let i = 0; i < 12; i++) {
      ctx.fillStyle = `hsl(${i * 30} 60% 40%)`;
      ctx.fillRect(0, 0, 320, 180);
      ctx.fillStyle = "white";
      ctx.font = "24px sans-serif";
      ctx.fillText("CMS video playback", 20, 95);
      await new Promise((r) => setTimeout(r, 80));
    }
    recorder.stop();
    stream.getTracks().forEach((t) => t.stop());
    return done;
  });
  await page
    .getByRole("button", { name: "Add product videos item", exact: true })
    .click();
  await page
    .getByLabel("Video title", { exact: true })
    .fill("CMS uploaded product video");
  await page.getByLabel("Upload video", { exact: true }).setInputFiles({
    name: "cms-playback.webm",
    mimeType: "video/webm",
    buffer: Buffer.from(clip, "base64"),
  });
  await expect(
    page.getByLabel("Video URL or upload", { exact: true }),
  ).toHaveValue(/\/media\//, { timeout: 30000 });
  await expect(
    page.getByRole("button", { name: "Save changes", exact: true }),
  ).toBeEnabled();
  const sent = page.waitForRequest(
    (r) => r.url().includes("/admin/products/") && r.method() === "PATCH",
  );
  await save();
  const body = (await sent).postDataJSON();
  let product = await db.collection("products").findOne({ _id: managed._id });
  if (
    product.images.length !== 3 ||
    product.stock !== 0 ||
    product.videos.length !== 1
  )
    throw new Error(
      `Expanded product fields differ: sent ${JSON.stringify({ images: body.images?.length, stock: body.stock, videos: body.videos?.length })}; saved ${JSON.stringify({ images: product.images?.length, stock: product.stock, videos: product.videos?.length })}`,
    );
  const originalImages = [...product.images],
    video = product.videos[0];
  await publicPage.goto(web + productPath);
  await expect(
    publicPage.getByText("Out of stock", { exact: true }),
  ).toBeVisible();
  await expect(
    publicPage.getByRole("button", { name: "Add to cart", exact: true }),
  ).toBeDisabled();
  await expect(
    publicPage.getByText("CMS feature one", { exact: true }),
  ).toBeVisible();
  await expect(
    publicPage.getByRole("heading", {
      name: "CMS product overview",
      exact: true,
    }),
  ).toBeVisible();
  await publicPage.getByText("CMS product question?", { exact: true }).click();
  await expect(
    publicPage.getByText("CMS product answer", { exact: true }),
  ).toBeVisible();
  await expect(
    publicPage.getByRole("button", { name: /^View image \d+$/ }),
  ).toHaveCount(3);
  const player = publicPage.locator("main video");
  await player.scrollIntoViewIfNeeded();
  await expect
    .poll(() => player.evaluate((v) => v.readyState), { timeout: 30000 })
    .toBeGreaterThanOrEqual(2);
  await player.evaluate(async (v) => {
    v.muted = true;
    await v.play();
  });
  await expect
    .poll(() => player.evaluate((v) => v.currentTime))
    .toBeGreaterThan(0);
  passed(
    "Product rich content, gallery, real uploaded video playback and stock-zero purchasing restriction",
  );
  await editProduct();
  await page
    .getByRole("img", { name: "Preview 2", exact: true })
    .locator("..")
    .getByRole("button", { name: "Move up", exact: true })
    .click();
  await page
    .getByRole("button", { name: "Remove image 3", exact: true })
    .click();
  await page
    .getByRole("button", { name: "Remove image 2", exact: true })
    .click();
  await page.getByLabel("Stock quantity", { exact: true }).fill("4");
  await page.getByLabel("Visible / enabled", { exact: true }).uncheck();
  await save();
  product = await db.collection("products").findOne({ _id: managed._id });
  if (
    product.images.length !== 1 ||
    product.images[0] !== originalImages[1] ||
    product.active
  )
    throw new Error("Gallery order/removal or visibility was not persisted");
  await publicPage.goto(web + productPath);
  await expect(
    publicPage.getByRole("heading", { name: "Page not found", exact: true }),
  ).toBeVisible();
  await page
    .getByLabel("Visibility / stock", { exact: true })
    .selectOption("inactive");
  await expect(
    page.getByRole("row").filter({ hasText: "Browser managed product" }),
  ).toBeVisible();
  await page
    .getByRole("row")
    .filter({ hasText: "Browser managed product" })
    .getByRole("button", { name: "Edit", exact: true })
    .click();
  await page.getByLabel("Visible / enabled", { exact: true }).check();
  await save();
  const republished = await db
    .collection("products")
    .findOne({ _id: managed._id });
  if (
    republished.images[0] !== originalImages[1] ||
    republished.images.length !== 1
  )
    throw new Error("Republishing restored stale gallery data");
  await publicPage.goto(web + productPath);
  await expect(
    publicPage.getByRole("heading", {
      name: "Browser managed product",
      exact: true,
    }),
  ).toBeVisible();
  await expect(publicPage.locator("main img").first()).toHaveAttribute(
    "src",
    new RegExp(encodeURIComponent(originalImages[1])),
  );
  passed(
    "Main image reorder/removal, hidden-product 404, admin visibility filter and republishing",
  );
  await page.goto(`${web}/admin/categories`);
  await page.getByRole("button", { name: "Add new", exact: true }).click();
  await page
    .getByLabel("Category name", { exact: true })
    .fill("CMS child category");
  await page.getByLabel("URL slug", { exact: true }).fill("cms-child-category");
  await page
    .getByLabel("Description", { exact: true })
    .fill("CMS saved category description");
  await page
    .getByLabel("Category image", { exact: true })
    .fill("/images/products/mine-a320h/front.jpg");
  const parent = await db
    .collection("adminRecords")
    .findOne({ kind: "categories", "data.slug": "show" });
  await page
    .getByLabel("Parent category ID (optional)", { exact: true })
    .selectOption(parent._id);
  await save();
  await editProduct();
  await page.getByLabel("Category slug", { exact: true }).selectOption("show");
  await page
    .getByLabel("Subcategory", { exact: true })
    .selectOption("cms-child-category");
  await page
    .getByLabel("Brand name", { exact: true })
    .selectOption("MiNE Media");
  await page.getByLabel("Featured", { exact: true }).check();
  await save();
  await publicPage.goto(`${web}/categories/cms-child-category`);
  await expect(publicPage.locator("main")).toContainText(
    "CMS saved category description",
  );
  await expect(
    publicPage.getByRole("img", { name: "CMS child category", exact: true }),
  ).toHaveAttribute("src", /mine-a320h/);
  await expect(
    publicPage.getByRole("heading", {
      name: "Browser managed product",
      exact: true,
    }),
  ).toBeVisible();
  await page.goto(`${web}/admin/manage/sections`);
  await page.getByRole("button", { name: "Add new", exact: true }).click();
  await page
    .getByLabel("Internal name", { exact: true })
    .fill("CMS featured selection");
  await page.getByLabel("Section anchor", { exact: true }).fill("cms-featured");
  await page
    .getByLabel("Section type", { exact: true })
    .selectOption("products");
  await page
    .getByLabel("Heading", { exact: true })
    .fill("CMS featured products");
  await page
    .getByLabel("Product selection", { exact: true })
    .selectOption("featured");
  await page.locator("#record-sortOrder").fill("1000");
  await save();
  await publicPage.goto(web);
  await expect(
    publicPage
      .getByRole("region", { name: "CMS featured products", exact: true })
      .getByRole("heading", { name: "Browser managed product", exact: true }),
  ).toBeVisible();
  passed(
    "New subcategory, product category/brand selection and merchandising flags populate the correct public pages",
  );
  async function editRecord(kind, search) {
    await page.goto(`${web}/admin/manage/${kind}`);
    await page
      .getByRole("searchbox", { name: "Search records", exact: true })
      .fill(search);
    await page
      .locator("main article")
      .getByRole("button", { name: "Edit", exact: true })
      .click();
  }
  for (const [slug, field, value] of [
    ["services", "Heading", "CMS services heading"],
    ["about", "Content", "## CMS about section\nUpdated about copy."],
    ["statistics", "Statistic value", "9"],
    ["faq", "Question", "CMS homepage question?"],
  ]) {
    await editRecord(slug === "about" ? "pages" : "sections", slug);
    await page
      .getByLabel(slug === "about" ? "Page content" : field, { exact: true })
      .first()
      .fill(value);
    await save();
    if (slug === "services")
      await expect(
        publicPage.getByRole("heading", { name: value, exact: true }),
      ).toBeVisible({ timeout: 30000 });
    else {
      await publicPage.reload();
      await expect(publicPage.locator(`#${slug}`)).toContainText(
        slug === "about" ? "Updated about copy." : value,
      );
    }
  }
  passed(
    "Imported services/about/statistics/FAQ edits persist and an already-open storefront refreshes automatically",
  );
  await editRecord("banners", "Broadcast control room");
  await page.getByLabel("Heading", { exact: true }).fill("CMS banner headline");
  await save();
  await publicPage.reload();
  await expect(
    publicPage.getByRole("heading", {
      name: "CMS banner headline",
      exact: true,
    }),
  ).toBeVisible({ timeout: 20000 });
  await editRecord("sections", "services");
  await page.locator("#record-active").uncheck();
  await save();
  await publicPage.reload();
  await expect(publicPage.locator("#services")).toHaveCount(0);
  await editRecord("sections", "services");
  await page.locator("#record-active").check();
  await save();
  await editRecord("sections", "cms-featured");
  await page.locator("#record-sortOrder").fill("0");
  await save();
  await publicPage.reload();
  if (
    (await publicPage.locator("#cms-featured").boundingBox()).y >=
    (await publicPage.locator("#trending").boundingBox()).y
  )
    throw new Error("Section display order did not update");
  passed(
    "Banner editing and section hide/republish control actual homepage rendering",
  );
  await page.goto(`${web}/admin/manage/videos`);
  await page.getByRole("button", { name: "Add new", exact: true }).click();
  await page
    .getByLabel("Video title", { exact: true })
    .fill("CMS library video");
  await page.getByLabel("Video URL or upload", { exact: true }).fill(video.url);
  await page
    .getByLabel("Associated product SKUs (one per line)", { exact: true })
    .fill(managed.sku);
  await page
    .getByLabel("Show in homepage video collection", { exact: true })
    .check();
  await save();
  await publicPage.reload();
  await publicPage
    .getByRole("button", {
      name: /^Show video \d+: CMS library video$/,
      exact: true,
    })
    .click();
  await expect(publicPage.locator("#product-videos video")).toHaveAttribute(
    "src",
    video.url,
  );
  await publicPage.goto(web + productPath);
  await expect(publicPage.locator("main video")).toHaveCount(1);
  await expect(
    publicPage.getByRole("button", { name: /^Show video/ }),
  ).toHaveCount(0);
  await publicPage.goto(web);
  await editRecord("videos", "CMS library video");
  await page.getByLabel("Visible / enabled", { exact: true }).uncheck();
  await save();
  await publicPage.reload();
  await expect(
    publicPage.getByRole("button", { name: /CMS library video/ }),
  ).toHaveCount(0);
  passed(
    "Independent video library publication and visibility control the homepage carousel",
  );
  await editRecord("sections", "product-videos");
  await page
    .getByLabel("Video collection source", { exact: true })
    .selectOption("inline");
  await save();
  await publicPage.reload();
  await expect(
    publicPage.locator("#product-videos iframe, #product-videos video"),
  ).toHaveCount(0);
  await editRecord("sections", "product-videos");
  await page
    .getByLabel("Video collection source", { exact: true })
    .selectOption("library");
  await save();
  await publicPage.reload();
  await expect(publicPage.locator("#product-videos iframe")).toHaveCount(1);
  passed(
    "Clearing custom section videos does not restore library videos without selecting the library source",
  );
  await page.goto(`${web}/admin/manage/blogs`);
  await page.getByRole("button", { name: "Add new", exact: true }).click();
  await page
    .getByLabel("Article title", { exact: true })
    .fill("CMS published article");
  await page
    .getByLabel("URL slug", { exact: true })
    .fill("cms-published-article");
  await page
    .getByLabel("Article content", { exact: true })
    .fill("## CMS article heading\nCMS article body.");
  await save();
  await publicPage.goto(`${web}/blog/cms-published-article`);
  await expect(
    publicPage.getByRole("heading", {
      name: "CMS article heading",
      exact: true,
    }),
  ).toBeVisible();
  await editRecord("blogs", "CMS published article");
  await page
    .getByLabel("Article content", { exact: true })
    .fill("## CMS article edited\nPersisted revised article.");
  await save();
  await publicPage.reload();
  await expect(
    publicPage.getByRole("heading", {
      name: "CMS article edited",
      exact: true,
    }),
  ).toBeVisible();
  await editRecord("blogs", "CMS published article");
  await page.getByLabel("Visible / enabled", { exact: true }).uncheck();
  await save();
  await publicPage.reload();
  await expect(
    publicPage.getByRole("heading", { name: "Page not found", exact: true }),
  ).toBeVisible();
  page.once("dialog", (d) => d.accept());
  await page
    .locator("main article")
    .getByRole("button", { name: "Delete", exact: true })
    .click();
  await expect(page.locator("main article")).toHaveCount(0);
  passed(
    "Blog create/edit/hide/delete controls real article routes and database records",
  );
  await editRecord("brands", "Accsoon");
  await page.getByLabel("Brand name", { exact: true }).fill("Accsoon updated");
  await page
    .getByLabel("Brand logo", { exact: true })
    .fill("/images/brands/synco.png");
  await page
    .getByLabel("Description", { exact: true })
    .fill("CMS saved brand description");
  await save();
  await publicPage.goto(web);
  const brand = publicPage.getByRole("link", {
    name: "Browse Accsoon updated products",
    exact: true,
  });
  await expect(brand).toBeVisible();
  await expect(brand.locator("img")).toHaveAttribute(
    "src",
    "/images/brands/synco.png",
  );
  await expect(brand.locator("..")).toContainText(
    "CMS saved brand description",
  );
  await editRecord("menus", "Main");
  await page
    .getByRole("button", { name: "Add links item", exact: true })
    .click();
  await page.getByLabel("Label", { exact: true }).last().fill("CMS navigation");
  await page
    .getByLabel("Destination", { exact: true })
    .last()
    .fill("/pages/browser-cms-page");
  await page
    .getByRole("button", { name: "Add dropdown links item", exact: true })
    .last()
    .click();
  await page.getByLabel("Label", { exact: true }).last().fill("CMS child link");
  await page
    .getByLabel("Destination", { exact: true })
    .last()
    .fill("/products");
  await save();
  await publicPage.reload();
  await publicPage
    .locator("header summary")
    .filter({ hasText: "CMS navigation" })
    .click();
  await expect(
    publicPage.getByRole("link", { name: "CMS child link", exact: true }),
  ).toHaveAttribute("href", "/products");
  passed(
    "Brand names/logos and nested navigation links are driven by saved admin records",
  );
  await page.goto(`${web}/admin/manage/settings`);
  await page
    .getByRole("button", { name: "Edit settings", exact: true })
    .click();
  await page.getByLabel("Sales phone", { exact: true }).fill("+919876543210");
  await page
    .getByLabel("Logo", { exact: true })
    .fill("/images/brands/synco.png");
  await page
    .getByLabel("Marquee announcement", { exact: true })
    .fill("CMS saved announcement");
  await page
    .getByLabel("Footer description / copyright", { exact: true })
    .fill("CMS saved footer");
  await page
    .getByLabel("SEO title", { exact: true })
    .fill("CMS saved website title");
  await save();
  await publicPage.reload();
  await expect(
    publicPage.getByLabel("Contact information", { exact: true }),
  ).toContainText("9876543210");
  await expect(publicPage.locator("footer")).toContainText("CMS saved footer");
  await expect(publicPage.locator("header img").first()).toHaveAttribute(
    "src",
    "/images/brands/synco.png",
  );
  await expect(publicPage.locator(".announcement-track")).toContainText(
    "CMS saved announcement",
  );
  await expect(publicPage).toHaveTitle(/CMS saved website title/);
  passed("Settings update contact details, marquee, footer and page metadata");
  await require("./exercise-cms-links-browser.cjs")({
    page,
    publicPage,
    context,
    web,
    managed,
    monitor,
    passed,
    save,
    editRecord,
  });
  for (const width of [320, 360, 768, 1440]) {
    await publicPage.setViewportSize({ width, height: 900 });
    await expect
      .poll(() =>
        publicPage.evaluate(
          () => document.documentElement.scrollWidth <= innerWidth,
        ),
      )
      .toBe(true);
    await page.setViewportSize({ width, height: 900 });
    await expect
      .poll(() =>
        page.evaluate(() => document.documentElement.scrollWidth <= innerWidth),
      )
      .toBe(true);
  }
  await publicPage
    .locator("img")
    .evaluateAll((images) => images.forEach((i) => (i.loading = "eager")));
  await expect
    .poll(
      () =>
        publicPage
          .locator("img")
          .evaluateAll((images) =>
            images
              .filter((i) => !i.complete || i.naturalWidth === 0)
              .map((i) => i.currentSrc || i.src),
          ),
      { timeout: 30000 },
    )
    .toEqual([]);
  await publicPage.screenshot({
    path: resolve(artifactRoot, "cms-home-desktop.png"),
    fullPage: true,
  });
  await publicPage.setViewportSize({ width: 360, height: 800 });
  await publicPage.screenshot({
    path: resolve(artifactRoot, "cms-home-mobile.png"),
    fullPage: true,
  });
  passed(
    "All published homepage images load and CMS/storefront layouts fit 320/360/768/1440 widths",
  );
  await publicPage.close();
};
