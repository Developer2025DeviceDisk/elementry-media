import { test, expect } from '@playwright/test';
import { mockApi } from './api-fixture';

test('FAQ operates without leaving the storefront', async ({ page }) => {
  await mockApi(page);
  await page.goto('/');
  await page.locator('summary').filter({ hasText: 'When was Elementry Media founded?' }).click();
  await expect(
    page.getByText('Elementry Media Technology was founded in 2016.', { exact: true }),
  ).toBeVisible();
});

test('catalog search renders server API results and a real empty state', async ({ page }) => {
  await page.goto('/products');
  await page.getByRole('searchbox', { name: 'Search products', exact: true }).fill('microphone');
  await page.getByRole('button', { name: 'Search', exact: true }).click();
  await expect(page).toHaveURL(/q=microphone/);
  await expect(page.getByRole('heading', { name: 'Wireless Microphone' })).toBeVisible();
  await page
    .getByRole('searchbox', { name: 'Search products', exact: true })
    .fill('no-such-equipment');
  await page.getByRole('button', { name: 'Search', exact: true }).click();
  await expect(page.getByRole('heading', { name: 'No products found' })).toBeVisible();
  await page.getByRole('link', { name: 'Clear', exact: true }).click();
  await expect(page.getByRole('heading', { name: 'Wireless Microphone' })).toBeVisible();
});
