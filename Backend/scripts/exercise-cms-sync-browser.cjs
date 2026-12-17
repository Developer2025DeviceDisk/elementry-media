// Run by check-admin-browser.cjs against real isolated MongoDB/Redis and API.
const { expect } = require("../../Frontend/node_modules/@playwright/test");
const { resolve } = require("node:path");
module.exports = async function ({
  page,
  context,
  db,
  web,
  managed,
  frontendRoot,
  monitor,
  passed,
}) {
  const visitors = await context
    .browser()
    .newContext({ viewport: { width: 1440, height: 1000 } });
  const shopper = await context.browser().newContext();
  const open = async (path) => {
    const tab = await visitors.newPage();
    monitor(tab);
    await tab.goto(web + path);
    return tab;
  };
  const save = async () => {
    await page
      .getByRole("button", { name: "Save changes", exact: true })
      .click();
    await expect(
      page.getByRole("button", { name: "Cancel", exact: true }),
    ).toHaveCount(0, { timeout: 45000 });
  };
  const edit = async (kind, search) => {
    await page.goto(`${web}/admin/manage/${kind}`);
    await page
      .getByRole("searchbox", { name: "Search records", exact: true })
      .fill(search);
    await page
      .locator("main article")
      .getByRole("button", { name: "Edit", exact: true })
      .click();
  };
  const editProduct = async () => {
    await page.goto(`${web}/admin/products`);
    await page
      .getByRole("row")
      .filter({ hasText: managed.sku })
      .getByRole("button", { name: "Edit", exact: true })
      .click();
  };
  const fresh = { timeout: 45000 };
  try {
    const home = await open("/");
    const about = await open("/pages/about");
    await edit("pages", "about");
    await page
      .getByLabel("Page content", { exact: true })
      .fill(
        "## Synchronized About Us\nAdmin page edit reaches both public locations.",
      );
    await save();
    await expect(about.locator("main")).toContainText(
      "Admin page edit reaches both public locations.",
      fresh,
    );
    await expect(home.locator("#about")).toContainText(
      "Admin page edit reaches both public locations.",
      fresh,
    );
    for (const tab of [home, about]) {
      await tab.reload();
      await expect(tab.locator("main")).toContainText(
        "Admin page edit reaches both public locations.",
      );
    }
    const savedAbout = await db
      .collection("adminRecords")
      .findOne({ kind: "pages", "data.slug": "about" });
    if (!savedAbout.data.content.includes("Synchronized About Us"))
      throw new Error("About edit did not persist");
    passed(
      "Actual About Us page edit updates an already-open page and linked homepage, and survives reload",
    );
    await edit("sections", "about");
    await page
      .getByLabel("Page content source", { exact: true })
      .selectOption("");
    await page
      .getByLabel("Content", { exact: true })
      .fill("Explicit independent section copy");
    await save();
    await expect(home.locator("#about")).toContainText(
      "Explicit independent section copy",
      fresh,
    );
    await expect(about.locator("main")).toContainText(
      "Admin page edit reaches both public locations.",
    );
    await edit("sections", "about");
    await page
      .getByLabel("Page content source", { exact: true })
      .selectOption(savedAbout._id);
    await expect(page.getByLabel("Content", { exact: true })).toHaveCount(0);
    await save();
    await expect(home.locator("#about")).toContainText(
      "Admin page edit reaches both public locations.",
      fresh,
    );
    passed(
      "The admin source selector detaches and reconnects page content without changing the source page",
    );

    await edit("pages", "about");
    await page
      .getByLabel("Page content", { exact: true })
      .fill(
        "## Second saved revision\nThe rendered snapshot catches up after another admin save.",
      );
    await save();
    await expect(
      home.getByRole("heading", { name: "Second saved revision" }),
    ).toBeVisible(fresh);
    await expect(about.locator("main")).toContainText(
      "The rendered snapshot catches up after another admin save.",
      fresh,
    );
    passed(
      "Repeated About Us saves continue to update both already-open public views",
    );

    const productPath = `/products/browser-managed-product--${managed._id}`;
    const detail = await open(productPath);
    const catalog = await open("/products");
    const search = await open("/search?q=Browser");
    await expect(search.locator("main")).toContainText(
      "Browser managed product",
    );
    const original = await db
      .collection("products")
      .findOne({ _id: managed._id });
    const signedIn = await shopper.request.post(`${web}/api/v1/auth/login`, {
      data: {
        email: "customer@browser-test.invalid",
        password: "isolated browser test password",
      },
    });
    if (signedIn.status() !== 200) throw new Error("Shopper login failed");
    for (const path of ["wishlist/items", "cart/items"]) {
      const result = await shopper.request.post(`${web}/api/v1/${path}`, {
        data: {
          productId: managed._id,
          ...(path === "cart/items" ? { quantity: 1 } : {}),
        },
      });
      if (!result.ok()) throw new Error(`Shopper setup failed: ${path}`);
    }
    const wishlist = await shopper.newPage();
    monitor(wishlist);
    await wishlist.goto(`${web}/account/wishlist`);
    const cart = await shopper.newPage();
    monitor(cart);
    await cart.goto(`${web}/cart`);
    await expect(wishlist.locator("main")).toContainText(original.name);
    await expect(cart.locator("main")).toContainText(original.name);
    await editProduct();
    await page
      .getByLabel("Product name", { exact: true })
      .fill("Browser synchronized product");
    await page.getByLabel("Selling price", { exact: true }).fill("48.25");
    await page
      .getByLabel("Images (first image is the main image)", { exact: true })
      .fill("");
    await page
      .getByLabel("Upload image", { exact: true })
      .first()
      .setInputFiles(
        resolve(frontendRoot, "public/images/products/mine-a320h/front.jpg"),
      );
    await expect(
      page.getByLabel("Images (first image is the main image)", {
        exact: true,
      }),
    ).toHaveValue(/\/media\//, { timeout: 60000 });
    await expect(
      page.getByRole("button", { name: "Save changes", exact: true }),
    ).toBeEnabled();
    await save();
    const updated = await db
      .collection("products")
      .findOne({ _id: managed._id });
    if (
      updated.name !== "Browser synchronized product" ||
      updated.price.toString() !== "48.25" ||
      updated.images[0] === original.images[0]
    )
      throw new Error("Product update not persisted");
    for (const tab of [detail, catalog, search, wishlist, cart]) {
      await expect(
        tab.getByRole("heading", {
          name: "Browser synchronized product",
          exact: true,
        }),
      ).toBeVisible(fresh);
      await expect(tab.locator("main")).toContainText("48.25", fresh);
      if (tab !== cart) {
        const image = tab
          .getByRole("img", { name: /Browser synchronized product/ })
          .first();
        await expect(image).toHaveAttribute(
          "src",
          new RegExp(encodeURIComponent(updated.images[0])),
          fresh,
        );
        await expect
          .poll(
            () => image.evaluate((i) => i.complete && i.naturalWidth > 0),
            fresh,
          )
          .toBe(true);
      }
      await tab.reload();
      await expect(tab.locator("main")).toContainText(
        "Browser synchronized product",
      );
    }
    passed(
      "Admin product name/price/image update reaches open detail, server catalog and RTK search, with loaded images and reload persistence",
    );
    const latestCart = await (
      await shopper.request.get(`${web}/api/v1/cart`)
    ).json();
    if (latestCart.subtotal !== "48.25")
      throw new Error("Cart subtotal did not use the updated price");
    await expect(
      cart.getByText("Subtotal", { exact: true }).locator(".."),
    ).toContainText("48.25");
    await expect(
      cart.getByText("Total", { exact: true }).locator(".."),
    ).toContainText(latestCart.total);
    passed(
      "Open customer wishlist and cart refresh saved product names, prices, wishlist photos and cart totals, including after reload",
    );
    await editProduct();
    await page.getByLabel("Product name", { exact: true }).fill(original.name);
    await page
      .getByLabel("Selling price", { exact: true })
      .fill(original.price.toString());
    await page
      .getByLabel("Images (first image is the main image)", { exact: true })
      .fill(original.images.join("\n"));
    await save();
    await Promise.all([
      detail.close(),
      catalog.close(),
      search.close(),
      wishlist.close(),
      cart.close(),
    ]);

    await edit("banners", "Broadcast control room");
    await page
      .getByLabel("Heading", { exact: true })
      .fill("Synchronized banner headline");
    await page
      .getByLabel("Image alternative text", { exact: true })
      .fill("Synchronized banner image");
    await page
      .getByLabel("Desktop image", { exact: true })
      .fill(updated.images[0]);
    await page
      .getByLabel("Mobile image", { exact: true })
      .fill(updated.images[0]);
    await save();
    await expect(
      home.getByRole("heading", {
        name: "Synchronized banner headline",
        exact: true,
      }),
    ).toBeVisible(fresh);
    const hero = home.getByRole("img", {
      name: "Synchronized banner image",
      exact: true,
    });
    await expect(hero).toHaveAttribute("src", updated.images[0]);
    await expect
      .poll(() => hero.evaluate((i) => i.complete && i.naturalWidth > 0), fresh)
      .toBe(true);
    await home.reload();
    await expect(
      home.getByRole("heading", {
        name: "Synchronized banner headline",
        exact: true,
      }),
    ).toBeVisible();
    await home.setViewportSize({ width: 360, height: 800 });
    await expect
      .poll(() => hero.evaluate((i) => new URL(i.currentSrc).pathname), fresh)
      .toBe(updated.images[0]);
    await home.setViewportSize({ width: 1440, height: 1000 });
    passed(
      "Admin homepage banner text and image update automatically, load at desktop/mobile sizes, and persist on reload",
    );

    // Hidden/deleted page sources never fall back to an obsolete duplicate.
    await edit("pages", "about");
    await page.getByLabel("Visible / enabled", { exact: true }).uncheck();
    await save();
    await expect(home.locator("#about")).toHaveCount(0, fresh);
    await expect(
      about.getByRole("heading", { name: "Page not found", exact: true }),
    ).toBeVisible(fresh);
    await edit("pages", "about");
    await page.getByLabel("Visible / enabled", { exact: true }).check();
    await save();
    await expect(home.locator("#about")).toContainText(
      "Second saved revision",
      fresh,
    );
    await about.reload();
    await expect(about.locator("main")).toContainText("Second saved revision");
    passed(
      "About Us unpublish/republish controls both locations without restoring stale copy",
    );
  } finally {
    await shopper.close();
    await visitors.close();
  }
};
