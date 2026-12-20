import { expect, test } from '@playwright/test';
import { clashes, diff, goTo, hideText, shot, showPosters, sizes } from './helpers';

test('three decisions, then a fresh start', async ({ page }) => {
  await page.goto('/');
  await goTo(page, 'gig-scanner', 'gig');
  const status = page.locator('.gig-status'), approve = page.locator('[data-approve]'), discard = page.locator('[data-discard]');
  await expect(status).toContainText('nothing is sent');
  await expect(page.locator('[data-scene=gig] .label.on')).toHaveText('human_review');
  await approve.click();
  await expect(status).toContainText('Two drafts left');
  await discard.click(); // too early: the next draft is still rolling up
  await expect(status).toContainText('Two drafts left');
  await page.waitForTimeout(2000);
  await discard.click();
  await expect(status).toContainText('One draft left');
  await page.waitForTimeout(1800);
  await approve.click();
  await expect(status).toContainText('2 approved, 1 discarded');
  await expect(approve).toHaveText('Start again');
  await expect(discard).toBeHidden();
  await approve.click();
  await expect(status).toContainText('Three drafts are waiting');
  await expect(discard).toBeVisible();
});

test('decisions work with reduced motion', async ({ browser }) => {
  const page = await browser.newPage({ reducedMotion: 'reduce' });
  await page.goto('/');
  for (const left of ['Two drafts left', 'One draft left', '0 approved, 3 discarded']) {
    await page.locator('[data-discard]').click();
    await expect(page.locator('.gig-status')).toContainText(left);
  }
});

for (const [w, h] of sizes) {
  test(`gig ${w}x${h}: nothing overlaps, poster lines up with the 3D`, async ({ page }) => {
    await page.setViewportSize({ width: w, height: h });
    await page.goto('/');
    await goTo(page, 'gig-scanner', 'gig');
    expect(await clashes(page, 'gig', '.gig-copy h2,.gig-copy>p,.gig-review .btn,.gig-status,.gig-stack')).toEqual([]);
    await hideText(page);
    const a = await shot(page);
    await showPosters(page);
    await page.waitForFunction(() => document.querySelector<HTMLImageElement>('[data-scene=gig] .poster img')!.complete);
    expect(diff(a, await shot(page))).toBeLessThan(2.5);
  });
}
