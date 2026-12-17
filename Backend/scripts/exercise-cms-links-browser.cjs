const { expect } = require("../../Frontend/node_modules/@playwright/test");
module.exports = async function ({
  page,
  publicPage,
  context,
  web,
  managed,
  monitor,
  passed,
  save,
  editRecord,
}) {
  const fresh = { timeout: 45000 };
  const add = async (kind) => {
    await page.goto(`${web}/admin/manage/${kind}`);
    await page.getByRole("button", { name: "Add new", exact: true }).click();
  };
  const remove = async (kind, name) => {
    await page.goto(`${web}/admin/manage/${kind}`);
    await page
      .getByRole("searchbox", { name: "Search records", exact: true })
      .fill(name);
    page.once("dialog", (dialog) => dialog.accept());
    await page
      .locator("main article")
      .getByRole("button", { name: "Delete", exact: true })
      .click();
    await expect(page.locator("main article")).toHaveCount(0, fresh);
  };
  // Existing open views stay mounted during every admin operation.
  await publicPage.goto(web);
  await add("socials");
  await page
    .getByLabel("Platform / accessible label", { exact: true })
    .fill("CMS social link");
  await page
    .getByLabel("HTTPS URL", { exact: true })
    .fill("https://example.com/social");
  await save();
  await expect(
    publicPage
      .locator("footer")
      .getByRole("link", { name: "CMS social link", exact: true }),
  ).toHaveAttribute("href", "https://example.com/social", fresh);
  await editRecord("socials", "CMS social link");
  await page
    .getByLabel("HTTPS URL", { exact: true })
    .fill("https://example.com/social-edited");
  await save();
  await expect(
    publicPage
      .locator("footer")
      .getByRole("link", { name: "CMS social link", exact: true }),
  ).toHaveAttribute("href", "https://example.com/social-edited", fresh);
  await remove("socials", "CMS social link");
  await expect(
    publicPage
      .locator("footer")
      .getByRole("link", { name: "CMS social link", exact: true }),
  ).toHaveCount(0, fresh);
  passed("Social link create/edit/delete synchronizes an already-open footer");

  await add("footer");
  await page
    .getByLabel("Column heading", { exact: true })
    .fill("CMS footer column");
  await page
    .getByRole("button", { name: "Add links item", exact: true })
    .click();
  await page
    .getByLabel("Label", { exact: true })
    .fill("CMS footer destination");
  await page.getByLabel("Destination", { exact: true }).fill("/pages/about");
  await save();
  await expect(
    publicPage
      .locator("footer")
      .getByRole("link", { name: "CMS footer destination", exact: true }),
  ).toHaveAttribute("href", "/pages/about", fresh);
  await editRecord("footer", "CMS footer column");
  await page
    .getByLabel("Column heading", { exact: true })
    .fill("CMS footer column edited");
  await save();
  await expect(
    publicPage
      .locator("footer")
      .getByRole("heading", { name: "CMS footer column edited", exact: true }),
  ).toBeVisible(fresh);
  await remove("footer", "CMS footer column edited");
  await expect(
    publicPage
      .locator("footer")
      .getByRole("link", { name: "CMS footer destination", exact: true }),
  ).toHaveCount(0, fresh);
  passed(
    "Footer column/link create/edit/delete synchronizes an already-open storefront",
  );

  await add("campaigns");
  await page
    .getByLabel("Campaign name", { exact: true })
    .fill("CMS synchronized campaign");
  await page
    .getByLabel("Description", { exact: true })
    .fill("CMS campaign description");
  await page
    .getByLabel("Campaign image", { exact: true })
    .fill("/images/products/mine-a320h/front.jpg");
  await page.getByLabel("Destination", { exact: true }).fill("/products");
  await save();
  await expect(
    publicPage.getByRole("heading", {
      name: "CMS synchronized campaign",
      exact: true,
    }),
  ).toBeVisible(fresh);
  await expect(
    publicPage.getByRole("img", {
      name: "CMS synchronized campaign",
      exact: true,
    }),
  ).toHaveAttribute("src", /mine-a320h/);
  await editRecord("campaigns", "CMS synchronized campaign");
  await page
    .getByLabel("Description", { exact: true })
    .fill("CMS campaign edited");
  await save();
  await expect(publicPage.locator("main")).toContainText(
    "CMS campaign edited",
    fresh,
  );
  await remove("campaigns", "CMS synchronized campaign");
  await expect(
    publicPage.getByRole("heading", {
      name: "CMS synchronized campaign",
      exact: true,
    }),
  ).toHaveCount(0, fresh);
  passed(
    "Campaign create/edit/delete updates text and images in an already-open homepage",
  );

  const category = await context.newPage();
  monitor(category);
  await category.goto(`${web}/categories/cms-child-category`);
  await page.goto(`${web}/admin/categories`);
  await page
    .getByRole("searchbox", { name: "Search records", exact: true })
    .fill("cms-child-category");
  await page
    .locator("main article")
    .getByRole("button", { name: "Edit", exact: true })
    .click();
  await page
    .getByLabel("Category name", { exact: true })
    .fill("CMS category updated");
  await page
    .getByLabel("Description", { exact: true })
    .fill("CMS category updated description");
  await page
    .getByLabel("Category image", { exact: true })
    .fill("/images/products/mine-a5/camera.png");
  await save();
  await expect(
    category.getByRole("heading", {
      name: "CMS category updated",
      exact: true,
    }),
  ).toBeVisible(fresh);
  await expect(category.locator("main")).toContainText(
    "CMS category updated description",
  );
  await expect(
    category.getByRole("img", { name: "CMS category updated", exact: true }),
  ).toHaveAttribute("src", /mine-a5/);
  await category.reload();
  await expect(category.locator("main")).toContainText(
    "CMS category updated description",
  );
  await category.close();
  passed(
    "Category name/description/image edits update an open category page and survive reload",
  );

  const dynamic = await context.newPage();
  monitor(dynamic);
  await dynamic.goto(`${web}/pages/browser-cms-page`);
  await remove("pages", "browser-cms-page");
  await expect(
    dynamic.getByRole("heading", { name: "Page not found", exact: true }),
  ).toBeVisible(fresh);
  await dynamic.close();
  passed("Deleting a managed page invalidates its already-open public route");

  const product = await context.newPage();
  monitor(product);
  await product.goto(`${web}/products/browser-managed-product--${managed._id}`);
  await page.goto(`${web}/admin/products`);
  await page
    .getByRole("row")
    .filter({ hasText: "Browser managed product" })
    .getByRole("button", { name: "Delete", exact: true })
    .click();
  await page
    .getByRole("alertdialog")
    .getByRole("button", { name: "Confirm", exact: true })
    .click();
  await expect(page.getByText("Product deleted.", { exact: true })).toBeVisible(
    fresh,
  );
  await expect(
    product.getByRole("heading", { name: "Page not found", exact: true }),
  ).toBeVisible(fresh);
  await expect(
    publicPage.getByRole("heading", {
      name: "Browser managed product",
      exact: true,
    }),
  ).toHaveCount(0, fresh);
  await product.reload();
  await expect(
    product.getByRole("heading", { name: "Page not found", exact: true }),
  ).toBeVisible();
  await product.close();
  passed(
    "Admin product deletion removes open detail and homepage collections and persists after refresh",
  );
};
