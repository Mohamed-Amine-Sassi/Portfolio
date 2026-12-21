import { expect, test, type Page } from '@playwright/test';
import { diff, live, shot } from './helpers';

const intro = (page: Page) => page.evaluate(() => document.documentElement.classList.contains('intro'));
/** Holds the opening at a moment (ms), so a test can look at it. */
const hold = (page: Page) => page.addInitScript(() => {
  const later = window.setTimeout;
  window.setTimeout = ((f: TimerHandler, ms?: number, ...a: unknown[]) => (ms === 4000 ? 0 : later(f, ms, ...a))) as typeof setTimeout;
  const pause = () => { document.getAnimations().forEach((a) => a.pause()); requestAnimationFrame(pause); };
  pause();
});
const at = (page: Page, ms: number) => page.evaluate((ms) => document.getAnimations().forEach((a) => { a.currentTime = ms; }), ms);

test('the opening plays once per visit, then the 3D takes over', async ({ page }) => {
  const errors: string[] = [];
  page.on('pageerror', (e) => errors.push(e.message));
  page.on('console', (m) => { if (m.type() === 'error' && /Content Security/.test(m.text())) errors.push(m.text()); });
  await page.goto('/', { waitUntil: 'commit' });
  await page.waitForFunction(() => document.documentElement?.classList.contains('intro'));
  await page.waitForFunction(() => !document.documentElement.classList.contains('intro'), undefined, { timeout: 5000 });
  await live(page, 'hero');
  await expect(page.locator('.opening')).toBeHidden();
  await expect(page.locator('.tabs')).toHaveAttribute('data-tone', 'light');
  await page.reload();
  expect(await intro(page)).toBe(false);
  expect(errors).toEqual([]);
});

for (const [name, act] of Object.entries({
  wheel: (p: Page) => p.mouse.wheel(0, 40), click: (p: Page) => p.mouse.click(300, 300), key: (p: Page) => p.keyboard.press('Shift'),
})) test(`a ${name} ends the opening`, async ({ page }) => {
  await hold(page);
  await page.goto('/');
  expect(await intro(page)).toBe(true);
  await act(page);
  await expect.poll(() => intro(page)).toBe(false);
});

test('no opening with a link to a section or with reduced motion', async ({ browser }) => {
  const a = await browser.newPage();
  await a.goto('/#contact');
  expect(await intro(a)).toBe(false);
  const b = await browser.newPage({ reducedMotion: 'reduce' });
  await b.goto('/');
  expect(await intro(b)).toBe(false);
});

for (const [w, h] of [[1440, 900], [390, 844], [768, 1024], [844, 390]] as const) test(`opening ${w}x${h}: ends exactly on the page`, async ({ page }) => {
  await page.setViewportSize({ width: w, height: h });
  await hold(page);
  await page.goto('/', { waitUntil: 'networkidle' });
  await at(page, 480);
  // The marble lands inside the screen.
  const ball = (await page.locator('.op-ball').boundingBox())!;
  expect(Math.abs(ball.x + ball.width / 2 - w / 2)).toBeLessThan(12);
  expect(ball.y + ball.height).toBeLessThan(h);
  await at(page, 1599);
  await page.waitForTimeout(150);
  const last = await shot(page);
  await page.addStyleTag({ content: '.stage-layer{display:none}.poster{visibility:visible!important}' });
  await page.keyboard.press('Shift');
  await page.waitForTimeout(400);
  expect(diff(last, await shot(page))).toBeLessThan(0.6);
});
