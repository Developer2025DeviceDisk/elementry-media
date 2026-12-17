// Real admin writes and independent, already-open storefront pages. No API fixtures.
const { expect } = require('../../Frontend/node_modules/@playwright/test');

module.exports = async function ({ page, context, db, web, monitor, passed }) {
  const customers = await context.browser().newContext();
  try {
    const original = await customers.newPage();
    const destination = await customers.newPage();
    const detail = await customers.newPage();
    for (const tab of [original, destination, detail]) monitor(tab);
    const save = async () => {
      await page.getByRole('button', { name: 'Save changes', exact: true }).click();
      await expect(page.getByRole('button', { name: 'Cancel', exact: true })).toHaveCount(0, { timeout: 30000 });
    };
    await page.goto(web + '/admin/categories');
    await page.getByRole('button', { name: 'Add new', exact: true }).click();
    await page.getByLabel('Category name', { exact: true }).fill('Sync cameras');
    await page.getByLabel('URL slug', { exact: true }).fill('sync-cameras');
    await save();
    await original.goto(web + '/categories/show');
    await destination.goto(web + '/categories/sync-cameras');
    await page.goto(web + '/admin/products');
    await page.getByRole('button', { name: 'Create product', exact: true }).click();
    await expect(page.getByLabel('Product status', { exact: true })).toHaveValue('active');
    await expect(page.getByLabel('Visible / enabled', { exact: true })).toHaveCount(0);
    for (const [label, value] of Object.entries({
      'Product name': 'Automatic sync camera', SKU: 'AUTOMATIC-SYNC',
      'URL slug': 'automatic-sync-camera', 'Selling price': '321.45',
      'Stock quantity': '4', 'Detailed description': 'Saved sync description',
      'Images (first image is the main image)': '/images/products/mine-a5/camera.png',
    })) await page.getByLabel(label, { exact: true }).fill(value);
    await page.getByRole('button', { name: 'Save changes', exact: true }).click();
    expect(await db.collection('products').findOne({ sku: 'AUTOMATIC-SYNC' })).toBeNull();
    await page.getByLabel('Category slug', { exact: true }).selectOption('show');
    await save();
    await expect(page.getByRole('link', { name: 'View on website', exact: true })).toBeVisible();
    const product = await db.collection('products').findOne({ sku: 'AUTOMATIC-SYNC' });
    expect(product).toMatchObject({ active: true, status: 'active', category: 'show', stock: 4,
      description: 'Saved sync description', images: ['/images/products/mine-a5/camera.png'] });
    expect(product.price.toString()).toBe('321.45');
    const card = original.locator('article').filter({ hasText: 'Automatic sync camera' });
    await expect(card).toBeVisible({ timeout: 35000 });
    await expect(card).toContainText('321.45');
    expect(new URL(original.url()).pathname).toBe('/categories/show');
    await detail.goto(web + '/products/automatic-sync-camera');
    passed('Default Active publication has one status control; category is required; database fields and an already-open category synchronize after create');

    await page.getByRole('row').filter({ hasText: 'Automatic sync camera' })
      .getByRole('button', { name: 'Edit', exact: true }).click();
    await page.getByLabel('Product name', { exact: true }).fill('Edited automatic sync camera');
    await page.getByLabel('Selling price', { exact: true }).fill('234.56');
    await page.getByLabel('Detailed description', { exact: true }).fill('Updated synchronized description');
    await page.getByLabel('Category slug', { exact: true }).selectOption('sync-cameras');
    await page.getByLabel('Images (first image is the main image)', { exact: true }).fill('/images/products/mine-a320h/front.jpg');
    await save();
    await expect(original.getByRole('heading', { name: /automatic sync camera/i })).toHaveCount(0, { timeout: 35000 });
    const moved = destination.locator('article').filter({ hasText: 'Edited automatic sync camera' });
    await expect(moved).toBeVisible({ timeout: 35000 });
    await expect(moved).toContainText('234.56');
    await expect(detail.getByRole('heading', { name: 'Edited automatic sync camera', exact: true })).toBeVisible({ timeout: 35000 });
    await expect(detail.locator('main')).toContainText('Updated synchronized description');
    await expect(detail.locator('main')).toContainText('234.56');
    await expect.poll(() => moved.locator('img').first().evaluate(img => img.complete && img.naturalWidth > 0)).toBe(true);
    const updated = await db.collection('products').findOne({ _id: product._id });
    expect(updated).toMatchObject({ active: true, status: 'active', category: 'sync-cameras',
      name: 'Edited automatic sync camera', description: 'Updated synchronized description',
      images: ['/images/products/mine-a320h/front.jpg'] });
    expect(updated.price.toString()).toBe('234.56');
    // Read public responses through the same proxy used by live browsers.
    for (const category of ['show', 'sync-cameras']) {
      const response = await customers.request.get(web + '/api/v1/products?category=' + category);
      expect(response.status()).toBe(200);
      expect((await response.json()).data.some(p => p.id === product._id)).toBe(category === 'sync-cameras');
    }
    passed('Saved edits move the product between already-open category pages and update open details, image and exact price automatically in a separate customer session');
  } finally {
    await customers.close();
  }
};
