import { expect, test, type Page } from '@playwright/test';
import { goTo, live, place } from './helpers';

const wide = { width: 1440, height: 900 };
const left = (page: Page, id: string) => page.evaluate((id) => Math.round(document.getElementById(id)!.getBoundingClientRect().left), id);
const ids = ['work', 'gig-scanner', 'moneypersona', 'more'];
/** Scrolls to a part (0 to 1) of the slide that leads to a project. */
const slide = async (page: Page, to: string, part: number) => {
  const y = await page.evaluate((to) => { const s = document.getElementById(to)!; return Number(s.dataset.at); }, to);
  const settle = to === 'gig-scanner' ? 0.9 * 0.4 * 900 + 2 : 0;
  await page.evaluate((y) => scrollTo(0, y), y - settle - 900 * (1 - part));
  await page.waitForTimeout(300);
};

test('scrolling down slides the projects past sideways, and stops at each', async ({ page }) => {
  await page.setViewportSize(wide);
  await page.goto('/');
  for (const [i, id] of ids.entries()) {
    const { at, stay } = await place(page, id);
    for (const y of [at + 1, at + stay * 0.5]) {
      await page.evaluate((y) => scrollTo(0, y), y);
      await expect.poll(() => left(page, id)).toBe(0);
    }
    await expect(page.locator('.run-steps')).toContainText(`${i + 1} / 4`);
  }
  expect(await page.evaluate(() => document.documentElement.scrollWidth)).toBeLessThanOrEqual(1440);
  await page.locator('.tabs').getByRole('link', { name: 'Teaching' }).click();
  await expect.poll(() => page.evaluate(() => Math.abs(document.getElementById('teaching')!.getBoundingClientRect().top)), { timeout: 8000 }).toBeLessThan(4);
});

test('one marble crosses every gap and ends beside the tiles', async ({ page }) => {
  await page.setViewportSize(wide);
  await page.goto('/');
  await goTo(page, 'work', 'rag');
  const ball = page.locator('.run-ball');
  for (const id of ids.slice(1)) {
    await slide(page, id, 0.1);
    await expect(ball).toBeHidden(); // still the 3D marble
    const xs: number[] = [];
    for (const p of [0.25, 0.45, 0.7]) {
      await slide(page, id, p);
      await expect(ball).toBeVisible();
      const b = (await ball.boundingBox())!, edge = await left(page, id);
      expect(b.x + b.width).toBeGreaterThan(0);
      expect(b.x).toBeLessThan(1440);
      expect(b.y).toBeGreaterThan(-b.height);
      xs.push(b.x - edge);
    }
    expect(xs).toEqual(xs.toSorted((a, b) => a - b)); // always towards the next project
    await slide(page, id, 0.99);
    await expect(ball).toBeHidden();
  }
  await expect(page.locator('.tiles .marble')).toBeVisible();
});

test('the marks and direct links open a project', async ({ page }) => {
  await page.setViewportSize(wide);
  await page.goto('/#moneypersona');
  await expect.poll(() => left(page, 'moneypersona'), { timeout: 8000 }).toBe(0);
  await page.getByRole('link', { name: 'Gig Scanner', exact: true }).click();
  await expect.poll(() => left(page, 'gig-scanner'), { timeout: 8000 }).toBe(0);
  await page.goBack();
  await expect.poll(() => left(page, 'moneypersona'), { timeout: 8000 }).toBe(0);
});

test('the keyboard reaches projects that are still off the screen', async ({ page }) => {
  await page.setViewportSize(wide);
  await page.goto('/');
  await goTo(page, 'work', 'rag');
  await page.locator('[data-approve]').focus();
  await expect.poll(() => left(page, 'gig-scanner')).toBe(0);
  await expect(page.locator('[data-approve]')).toBeFocused();
});

test('a replay and decisions survive sliding away and back', async ({ page }) => {
  const errors: string[] = [];
  page.on('pageerror', (e) => errors.push(e.message));
  await page.setViewportSize(wide);
  await page.goto('/');
  await goTo(page, 'work', 'rag');
  await page.locator('[data-run]').click();
  await page.waitForTimeout(500);
  await slide(page, 'gig-scanner', 0.5);
  await expect(page.locator('.run-ball')).toBeVisible();
  await goTo(page, 'gig-scanner', 'gig');
  await page.locator('[data-approve]').click();
  await page.waitForTimeout(2200);
  await slide(page, 'moneypersona', 0.5);
  await expect(page.locator('.run-ball')).toBeVisible();
  await goTo(page, 'gig-scanner', 'gig');
  await page.locator('[data-discard]').click();
  await expect(page.locator('.gig-status')).toContainText(/left/);
  expect(errors).toEqual([]);
});

test('phones and reduced motion keep the projects under each other', async ({ browser }) => {
  for (const options of [{ viewport: { width: 390, height: 844 } }, { viewport: { width: 844, height: 390 } }, { viewport: wide, reducedMotion: 'reduce' as const }]) {
    const page = await browser.newPage(options);
    await page.goto('/');
    await expect(page.locator('.run-steps')).toBeHidden();
    const tops = await page.evaluate((ids) => ids.map((id) => document.getElementById(id)!.getBoundingClientRect().top), ids);
    expect(tops).toEqual([...new Set(tops)].toSorted((a, b) => a - b));
    await page.close();
  }
});

test('turning a tablet switches between the two layouts', async ({ page }) => {
  await page.setViewportSize({ width: 1024, height: 768 });
  await page.goto('/');
  await goTo(page, 'gig-scanner', 'gig');
  await page.setViewportSize({ width: 768, height: 1024 });
  await expect(page.locator('html')).not.toHaveClass(/sideways/);
  await goTo(page, 'moneypersona', 'money');
  await page.setViewportSize({ width: 1024, height: 768 });
  await expect(page.locator('html')).toHaveClass(/sideways/);
  await goTo(page, 'work', 'rag');
  await live(page, 'rag');
  expect(await left(page, 'work')).toBe(0);
});
