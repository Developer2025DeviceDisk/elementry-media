import { test, expect } from '@playwright/test';
import { featuredProductVideos } from '../../src/lib/constants/product-videos';

test.beforeEach(async ({ page }) => {
  // Keep interaction/geometry checks independent of the external player's network.
  await page.route('https://www.youtube-nocookie.com/embed/**', (route) =>
    route.fulfill({ contentType: 'text/html', body: '<html><body>Video player</body></html>' }),
  );
});

test('video arrows and previews browse all clips and unmount the previous player', async ({
  page,
}) => {
  await page.goto('/');
  const gallery = page.getByRole('region', { name: 'Product videos', exact: true });
  const frame = gallery.locator('iframe');
  await expect(gallery.getByRole('button', { name: /^Show video/ })).toHaveCount(3);
  await expect(frame).toHaveCount(1);
  await expect(frame).toHaveAttribute('title', featuredProductVideos[0].title);
  await gallery.getByRole('button', { name: 'Next product video', exact: true }).click();
  await expect(frame).toHaveAttribute(
    'src',
    `https://www.youtube-nocookie.com/embed/${featuredProductVideos[1].youtubeId}`,
  );
  await expect(gallery.locator(`iframe[title="${featuredProductVideos[0].title}"]`)).toHaveCount(0);
  await gallery
    .getByRole('button', { name: `Show video 3: ${featuredProductVideos[2].title}`, exact: true })
    .click();
  await expect(gallery).toHaveAttribute('data-active-video', '3');
  await expect(
    gallery.getByRole('button', {
      name: `Show video 3: ${featuredProductVideos[2].title}`,
      exact: true,
    }),
  ).toHaveAttribute('aria-pressed', 'true');
  await gallery.getByRole('button', { name: 'Next product video', exact: true }).click();
  await expect(gallery).toHaveAttribute('data-active-video', '1');
  await gallery.getByRole('button', { name: 'Previous product video', exact: true }).click();
  await expect(gallery).toHaveAttribute('data-active-video', '3');
  await expect(frame).toHaveCount(1);
  await expect(gallery.getByRole('link', { name: /Watch on YouTube/ })).toHaveAttribute(
    'href',
    `https://www.youtube.com/watch?v=${featuredProductVideos[2].youtubeId}`,
  );
});

test('keyboard and touch gestures navigate without interfering with vertical scrolling', async ({
  page,
}) => {
  await page.goto('/');
  const gallery = page.getByRole('region', { name: 'Product videos', exact: true });
  const slides = gallery.getByRole('group', { name: 'Product video slides', exact: true });
  await slides.focus();
  await page.keyboard.press('End');
  await expect(gallery).toHaveAttribute('data-active-video', '3');
  await page.keyboard.press('ArrowRight');
  await expect(gallery).toHaveAttribute('data-active-video', '1');
  await page.keyboard.press('ArrowLeft');
  await expect(gallery).toHaveAttribute('data-active-video', '3');
  await page.keyboard.press('Home');
  await expect(gallery).toHaveAttribute('data-active-video', '1');
  await slides.dispatchEvent('touchstart', {
    touches: [{ identifier: 1, clientX: 250, clientY: 200 }],
  });
  await slides.dispatchEvent('touchend', {
    changedTouches: [{ identifier: 1, clientX: 100, clientY: 205 }],
  });
  await expect(gallery).toHaveAttribute('data-active-video', '2');
  await slides.dispatchEvent('touchstart', {
    touches: [{ identifier: 1, clientX: 100, clientY: 200 }],
  });
  await slides.dispatchEvent('touchend', {
    changedTouches: [{ identifier: 1, clientX: 110, clientY: 400 }],
  });
  await expect(gallery).toHaveAttribute('data-active-video', '2');
  await slides.dispatchEvent('touchstart', {
    touches: [{ identifier: 1, clientX: 100, clientY: 200 }],
  });
  await slides.dispatchEvent('touchend', {
    changedTouches: [{ identifier: 1, clientX: 250, clientY: 205 }],
  });
  await expect(gallery).toHaveAttribute('data-active-video', '1');
  await page.emulateMedia({ reducedMotion: 'reduce' });
  await gallery.getByRole('button', { name: 'Next product video', exact: true }).click();
  await expect(gallery).toHaveAttribute('data-active-video', '2');
});

test('video carousel and uniformly styled brand cards fit phone, tablet and desktop', async ({
  page,
}, testInfo) => {
  test.setTimeout(90000);
  await page.goto('/');
  const gallery = page.getByRole('region', { name: 'Product videos', exact: true });
  const directory = page.getByRole('list', { name: 'Brands and product lines' });
  for (const width of [320, 375, 640, 768, 1024, 1440]) {
    await page.setViewportSize({ width, height: 900 });
    for (const video of featuredProductVideos) {
      await gallery
        .getByRole('button', {
          name: new RegExp(
            `^Show video \\d: ${video.title.replace(/[.*+?^${}()|[\]\\]/g, '\\$&')}$`,
          ),
        })
        .click();
      const box = await gallery.locator('iframe').boundingBox();
      expect(box!.width / box!.height).toBeCloseTo(16 / 9, 1);
      expect(box!.width).toBeLessThan(width);
      await expect
        .poll(() => page.evaluate(() => document.documentElement.scrollWidth <= innerWidth))
        .toBe(true);
    }
    const boxes = await directory.getByRole('listitem').evaluateAll((items) =>
      items.map((item) => {
        const { width, height } = item.getBoundingClientRect();
        return { width, height };
      }),
    );
    expect(
      Math.max(...boxes.map((box) => box.width)) - Math.min(...boxes.map((box) => box.width)),
    ).toBeLessThan(1);
    expect(
      Math.max(...boxes.map((box) => box.height)) - Math.min(...boxes.map((box) => box.height)),
    ).toBeLessThan(1);
    await expect(directory.locator('img')).toHaveCount(0);
    if (width === 375 || width === 1440) {
      await gallery.screenshot({
        path: testInfo.outputPath(`videos-${width}.png`),
        animations: 'disabled',
      });
      await directory.screenshot({
        path: testInfo.outputPath(`brands-${width}.png`),
        animations: 'disabled',
      });
    }
  }
});

test('product pages retain only their own videos and hide navigation for a single clip', async ({
  page,
}) => {
  await page.goto(
    '/products/mine-a5-4k-network-bonding-streaming-camera--a5c34b17-4d83-4d4d-a8fe-cf86be01c906',
  );
  const gallery = page.getByRole('region', { name: 'Product videos', exact: true });
  await expect(gallery.locator('iframe')).toHaveCount(1);
  await expect(gallery.locator('iframe')).toHaveAttribute('title', featuredProductVideos[0].title);
  await expect(gallery.getByRole('button')).toHaveCount(0);
  await page.goto('/products/wireless-microphone--11111111-1111-4111-8111-111111111111');
  await expect(gallery).toHaveCount(0);
});
