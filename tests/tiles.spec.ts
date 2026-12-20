import { expect, test } from '@playwright/test';
import { sizes } from './helpers';

test('tiles link to the right repositories', async ({ page }) => {
  await page.goto('/');
  const links = await page.locator('.tiles a').evaluateAll((l) => l.map((a) => [a.querySelector('h3')!.textContent, (a as HTMLAnchorElement).href]));
  const me = 'https://github.com/Mohamed-Amine-Sassi';
  expect(links).toEqual([['StudentChatBot', `${me}/StudentChatBot`], ['OCR', `${me}/OCR`], ['GymApp', `${me}/GymApp`], ['FarmMarket', `${me}/FarmMarket`], ['ChatApp', `${me}/ChatApp`], ['Everything else', me]]);
});

test('a tile lifts for the keyboard as well as the mouse', async ({ page }) => {
  await page.goto('/');
  await page.evaluate(() => scrollTo(0, document.getElementById('more')!.offsetTop));
  await page.waitForTimeout(2500);
  const lift = () => page.locator('.tiles a .tile').first().evaluate((e) => Number(getComputedStyle(e).getPropertyValue('--lift')));
  expect(await lift()).toBe(0);
  await page.locator('.tiles a').first().focus();
  await page.keyboard.press('Shift+Tab');
  await page.keyboard.press('Tab');
  await expect.poll(lift).toBe(1);
});

for (const [w, h] of sizes) {
  test(`tiles ${w}x${h}: nothing overlaps or leaves the page`, async ({ page }) => {
    await page.setViewportSize({ width: w, height: h });
    await page.goto('/');
    await page.evaluate(() => scrollTo(0, document.getElementById('more')!.offsetTop));
    await page.waitForTimeout(2200);
    // On a phone the tabs float over the scrolling tiles on purpose, on frosted glass.
    if (w < h) await expect(page.locator('.tabs')).toHaveClass(/frosted/);
    const bad = await page.evaluate(() => {
      const all = [...document.querySelectorAll('.tiles h2, .tiles h3, .tiles p, .tiles .marble img, .nav-name, .tabs a')].filter((e) => !(innerWidth < innerHeight && e.closest('.tabs')) && e.checkVisibility({ visibilityProperty: true }));
      const box = (e: Element) => { const r = document.createRange(); r.selectNodeContents(e); return (e.tagName === 'IMG' ? e : r).getBoundingClientRect(); };
      const out: string[] = [];
      all.forEach((e, i) => {
        const a = box(e);
        if (a.left < 0 || a.right > innerWidth) out.push(`${e.textContent} off page`);
        for (const f of all.slice(i + 1)) { const b = box(f); if (a.left < b.right - 1 && a.right > b.left + 1 && a.top < b.bottom - 3 && a.bottom > b.top + 3) out.push(`${e.textContent} x ${f.textContent}`); }
      });
      if (document.documentElement.scrollWidth > innerWidth) out.push('page scrolls sideways');
      return out;
    });
    expect(bad).toEqual([]);
  });
}
