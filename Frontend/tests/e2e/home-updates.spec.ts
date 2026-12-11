import { test, expect } from '@playwright/test';
import { posts } from '../fixtures/legacy-content';

test('banner automatically cycles all slides while hovered or focused without navigation controls', async ({
  page,
}) => {
  test.setTimeout(45000);
  await page.goto('/', { waitUntil: 'domcontentloaded' });
  const carousel = page.getByRole('region', { name: 'Broadcast solutions', exact: true });
  await expect(carousel.getByRole('button')).toHaveCount(0);
  await expect(carousel).toHaveAttribute('data-active-slide', '1', { timeout: 17000 });
  const initial = await carousel.boundingBox();
  await carousel.hover();
  await expect(carousel).toHaveAttribute('data-active-slide', '2', { timeout: 8000 });
  await carousel.getByRole('link', { name: 'Digital Classroom Solutions', exact: true }).focus();
  await expect(carousel).toHaveAttribute('data-active-slide', '3', { timeout: 8000 });
  await expect(
    carousel.getByRole('heading', { name: 'Audio-Video Studios, Built End to End' }),
  ).toBeVisible();
  await expect(carousel).toHaveAttribute('data-active-slide', '1', { timeout: 8000 });
  const final = await carousel.boundingBox();
  expect(final!.height).toBeCloseTo(initial!.height, 1);
  expect(final!.width).toBeCloseTo(initial!.width, 1);
  await expect(carousel.getByRole('link')).toHaveCount(2);
});

test('banner slides share one stable frame at phone, tablet and desktop widths', async ({
  page,
}, testInfo) => {
  test.setTimeout(60000);
  await page.clock.install();
  await page.goto('/');
  const carousel = page.getByRole('region', { name: 'Broadcast solutions', exact: true });
  for (const width of [320, 375, 768, 1024, 1440]) {
    await page.setViewportSize({ width, height: 900 });
    const initial = await carousel.boundingBox();
    for (let step = 0; step < 3; step++) {
      const active = carousel.locator('[aria-roledescription="slide"][aria-hidden="false"]');
      const frame = await carousel.boundingBox();
      expect(frame!.height).toBeCloseTo(initial!.height, 1);
      expect(frame!.width).toBeLessThanOrEqual(width);
      const bounds = await active.locator('h1, h2, p, a, img').evaluateAll((items) =>
        items.map((item) => {
          const { left, right, top, bottom } = item.getBoundingClientRect();
          return { left, right, top, bottom };
        }),
      );
      for (const box of bounds) {
        expect(box.left).toBeGreaterThanOrEqual(-1);
        expect(box.right).toBeLessThanOrEqual(width + 1);
        expect(box.top).toBeGreaterThanOrEqual(frame!.y - 1);
        expect(box.bottom).toBeLessThanOrEqual(frame!.y + frame!.height + 1);
      }
      await page.clock.fastForward(5000);
    }
    await expect
      .poll(() => page.evaluate(() => document.documentElement.scrollWidth <= innerWidth))
      .toBe(true);
    if (width === 375 || width === 1440)
      await carousel.screenshot({ path: testInfo.outputPath('banner-' + width + '.png') });
  }
});

test('announcements scroll and pause, contact links work, and products open details', async ({
  page,
}) => {
  await page.goto('/');
  const strip = page.getByLabel('Contact information', { exact: true });
  await expect(strip.getByRole('link', { name: 'Sales: 9811017755' })).toHaveAttribute(
    'href',
    'tel:+919811017755',
  );
  await expect(strip.getByRole('link', { name: 'Support: 7974320339' })).toHaveAttribute(
    'href',
    'tel:+917974320339',
  );
  await expect(strip.getByRole('link', { name: 'sales@emt.com' })).toHaveAttribute(
    'href',
    'mailto:sales@emt.com',
  );
  const track = page.locator('.announcement-track');
  await expect
    .poll(() => track.evaluate((el) => getComputedStyle(el).animationName))
    .toBe('announcement-scroll');
  await page.getByRole('button', { name: 'Pause announcements' }).click();
  await expect
    .poll(() => track.evaluate((el) => getComputedStyle(el).animationPlayState))
    .toBe('paused');
  await page.getByRole('button', { name: 'Play announcements' }).click();
  await page.mouse.move(0, 0);
  await expect
    .poll(() => track.evaluate((el) => getComputedStyle(el).animationPlayState))
    .toBe('running');
  const trending = page.getByRole('region', { name: 'Trending Products', exact: true });
  const card = trending.locator('article a').first();
  const href = await card.getAttribute('href');
  await card.click();
  await expect(page).toHaveURL(href!);
  await expect(page.getByRole('heading', { level: 1, name: 'Wireless Microphone' })).toBeVisible();
});

test('all blog previews open complete articles and unknown posts show a noindex not-found page', async ({
  page,
}, testInfo) => {
  test.setTimeout(60000);
  await page.goto('/');
  const mobile = testInfo.project.name.startsWith('mobile');
  if (mobile) await page.getByRole('button', { name: 'Toggle navigation' }).click();
  const nav = page.getByRole('navigation', { name: mobile ? 'Mobile' : 'Main', exact: true });
  await nav.getByRole('link', { name: 'Blog', exact: true }).click();
  await expect(page).toHaveURL('/blog');
  for (const post of posts) {
    await page
      .getByRole('link')
      .filter({ has: page.getByRole('heading', { name: post.title, exact: true }) })
      .click();
    await expect(page.getByRole('heading', { level: 1, name: post.title })).toBeVisible();
    for (const section of post.sections)
      await expect(page.getByRole('heading', { name: section.title, exact: true })).toBeVisible();
    await expect(page.getByText(post.sections[0].paragraphs[0], { exact: true })).toBeVisible();
    await page.getByRole('link', { name: 'Back to Blog', exact: true }).click();
  }
  await page.goto('/blog/not-a-real-post');
  await expect(page.getByRole('heading', { name: 'Page not found', exact: true })).toBeVisible();
  await expect(page.locator('meta[name="robots"]').first()).toHaveAttribute('content', /noindex/);
});

test('fictional endorsements stay unpublished, stored brand logos render, and videos are responsive', async ({
  page,
}) => {
  await page.goto('/');
  await expect(page.getByText(/Sample reviews with fictional names/)).toHaveCount(0);
  await expect(page.getByText(/Sample client profiles for illustration/)).toHaveCount(0);
  await expect(page.getByRole('heading', { name: 'Our Partners', exact: true })).toBeVisible();
  const directory = page.getByRole('list', { name: 'Brands and product lines' });
  for (const name of ['Ross Video', 'NewTek', 'Tannoy', 'ATC Labs', 'Crown Audio', 'Crown Media'])
    await expect(
      directory.getByRole('link', { name: `Browse ${name} products`, exact: true }),
    ).toHaveCount(0);
  for (const name of ['Accsoon', 'Synco', 'X-Talk']) {
    const brand = directory.getByRole('link', { name: `Browse ${name} products`, exact: true });
    await brand.scrollIntoViewIfNeeded();
    await expect(brand).toBeVisible();
    await expect(brand.locator('img')).toHaveCount(name === 'X-Talk' ? 0 : 1);
  }
  const video = page.locator('iframe[title="Mine A5 in action: outdoor sports live streaming"]');
  await expect(video).toHaveAttribute('src', 'https://www.youtube-nocookie.com/embed/vuLrTGTWGJ8');
  const box = await video.boundingBox();
  expect(box).not.toBeNull();
  expect(box!.width / box!.height).toBeCloseTo(16 / 9, 1);
  await page.goto(
    '/products/mine-a5-4k-network-bonding-streaming-camera--a5c34b17-4d83-4d4d-a8fe-cf86be01c906',
  );
  await expect(video).toHaveCount(1);
});

test('home and blog fit mobile, tablet and desktop, including reduced motion', async ({
  page,
}, testInfo) => {
  test.setTimeout(90000);
  for (const width of [320, 375, 768, 1024, 1280, 1440]) {
    await page.setViewportSize({ width, height: 900 });
    await page.goto('/');
    await expect
      .poll(() => page.evaluate(() => document.documentElement.scrollWidth <= innerWidth))
      .toBe(true);
    const overflowing = await page
      .locator('main section')
      .evaluateAll((sections) =>
        sections
          .filter((el) => el.getBoundingClientRect().right > innerWidth + 1)
          .map((el) => el.id),
      );
    expect(overflowing).toEqual([]);
    if (width === 375 || width === 1440) {
      await page.screenshot({ path: testInfo.outputPath(`home-${width}.png`), fullPage: true });
    }
    await page.goto(`/blog/${posts[0].slug}`);
    await expect
      .poll(() => page.evaluate(() => document.documentElement.scrollWidth <= innerWidth))
      .toBe(true);
  }
  await page.emulateMedia({ reducedMotion: 'reduce' });
  await page.goto('/');
  await expect
    .poll(() =>
      page.locator('.announcement-track').evaluate((el) => getComputedStyle(el).animationName),
    )
    .toBe('none');
  await page.mouse.move(0, 0);
  await page.waitForTimeout(6000);
  await expect(
    page.getByRole('region', { name: 'Broadcast solutions', exact: true }),
  ).toHaveAttribute('data-active-slide', '2');
});
