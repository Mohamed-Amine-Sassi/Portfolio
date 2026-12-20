import { expect, test } from '@playwright/test';
import { clashes, diff, goTo, hideText, shot, showPosters, sizes } from './helpers';

test('scrolling carries the marble through every step of the graph', async ({ page }) => {
  await page.goto('/');
  await goTo(page, 'moneypersona', 'money');
  const lit = page.locator('[data-scene=money] .label.on'), seen = new Set<string>();
  for (let i = 0; i <= 24; i++) {
    await page.evaluate((k) => { const s = document.getElementById('moneypersona')!; scrollTo(0, s.offsetTop + (s.offsetHeight - innerHeight) * k); }, i / 24);
    await page.waitForTimeout(650);
    seen.add((await lit.textContent())!);
  }
  expect([...seen]).toEqual(['FetchFeatures', 'ClassifyPersona', 'EnrichContext', 'GenerateNarrative', 'GenerateVisualSpec']);
});

for (const [w, h] of sizes) {
  test(`money ${w}x${h}: nothing overlaps, poster lines up with the 3D`, async ({ page }) => {
    await page.setViewportSize({ width: w, height: h });
    await page.goto('/');
    await goTo(page, 'moneypersona', 'money');
    expect(await clashes(page, 'money', '.money-copy h2,.money-copy>p')).toEqual([]);
    await hideText(page);
    const a = await shot(page);
    await showPosters(page);
    await page.waitForFunction(() => document.querySelector<HTMLImageElement>('[data-scene=money] .poster img')!.complete);
    expect(diff(a, await shot(page))).toBeLessThan(2.5);
  });
}
