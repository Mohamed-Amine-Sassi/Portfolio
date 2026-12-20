import { expect, test } from '@playwright/test';
import { diff, hideText, live, shot, showPosters, sizes } from './helpers';

test('all text is in the HTML without JavaScript', async ({ browser }) => {
  const page = await browser.newPage({ javaScriptEnabled: false });
  await page.goto('/');
  await expect(page.getByRole('heading', { level: 1 })).toHaveText('I build AI that checks its own work.');
  await expect(page.getByRole('heading', { name: 'Self-Correcting RAG' })).toBeVisible();
  await expect(page.locator('.poster img').first()).toBeVisible();
  await expect(page.locator('[data-run]')).toBeHidden();
});

test('reduced motion keeps the posters and loads no 3D', async ({ browser }) => {
  const page = await browser.newPage({ reducedMotion: 'reduce' });
  const asked: string[] = [];
  page.on('request', (r) => asked.push(r.url()));
  await page.goto('/', { waitUntil: 'networkidle' });
  await page.waitForTimeout(800);
  expect(asked.filter((u) => u.includes('/scenes/'))).toEqual([]);
  await expect(page.locator('canvas')).toHaveCount(0);
  await page.locator('[data-run]').click();
  await expect(page.locator('.rag-answer')).toContainText('Medical databases');
});

test('a failed 3D download leaves the posters, and the replay still works', async ({ page }) => {
  await page.route('**/scenes/**', (r) => r.abort());
  await page.goto('/', { waitUntil: 'networkidle' });
  await expect(page.locator('.poster img').first()).toBeVisible();
  await expect(page.locator('.stage.live')).toHaveCount(0);
  await page.locator('[data-run]').click();
  await page.getByRole('button', { name: 'Skip to answer' }).click();
  await expect(page.locator('.rag-answer')).toContainText('Medical databases');
});

for (const [w, h] of sizes) {
  test(`hero ${w}x${h}: layout holds and the poster lines up with the 3D`, async ({ page }) => {
    await page.setViewportSize({ width: w, height: h });
    await page.goto('/');
    await live(page, 'hero');
    expect(await page.evaluate(() => document.documentElement.scrollWidth)).toBeLessThanOrEqual(w);
    const nav = (await page.locator('.nav-name').boundingBox())!, h1 = (await page.locator('h1').boundingBox())!;
    expect(h1.y).toBeGreaterThanOrEqual(nav.y + nav.height - 4);
    const button = (await page.locator('.hero-copy .btn').first().boundingBox())!;
    expect(button.height).toBeGreaterThanOrEqual(43);
    expect(button.y + button.height).toBeLessThan(h);
    await hideText(page);
    const a = await shot(page);
    await showPosters(page);
    expect(diff(a, await shot(page))).toBeLessThan(2.5);
  });
}

test('"Follow the marble" runs the machine and arrives at the work section', async ({ page }) => {
  const errors: string[] = [];
  page.on('pageerror', (e) => errors.push(e.message));
  await page.goto('/');
  await live(page, 'hero');
  const before = await shot(page);
  await page.getByRole('link', { name: 'Follow the marble' }).click();
  await page.waitForTimeout(4000);
  expect(diff(before, await shot(page))).toBeGreaterThan(0.2);
  await page.waitForTimeout(6500);
  expect(await page.evaluate(() => Math.abs(document.querySelector('#work')!.getBoundingClientRect().top))).toBeLessThan(3);
  await expect(page.locator('.nav')).toHaveAttribute('data-tone', 'light');
  expect(errors).toEqual([]);
});
