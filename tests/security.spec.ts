import { expect, test } from '@playwright/test';
import { goTo } from './helpers';

test('the page works under its own security rules', async ({ page }) => {
  const errors: string[] = [];
  page.on('console', (m) => { if (m.type() === 'error') errors.push(m.text()); });
  page.on('pageerror', (e) => errors.push(e.message));
  await page.route('**/api/phone', (r) => r.fulfill({ json: { number: '+216 00 000 000' } }));
  await page.goto('/');
  for (const [id, scene] of [['top', 'hero'], ['work', 'rag'], ['ask', 'ask'], ['contact', 'end']]) await goTo(page, id, scene);
  await page.getByRole('button', { name: 'Show number' }).click();
  await expect(page.getByRole('link', { name: '+216 00 000 000' })).toBeVisible();
  expect(errors).toEqual([]);
  const ran = await page.evaluate(async () => {
    const s = document.createElement('script');
    s.textContent = 'window.hacked = 1';
    document.body.append(s);
    const away = await fetch('https://example.com').then(() => true, () => false);
    return [(window as unknown as { hacked?: number }).hacked, away];
  });
  expect(ran).toEqual([undefined, false]);
});

test('an unknown address gets a friendly page', async ({ page }) => {
  expect((await page.goto('/nothing-here'))!.status()).toBe(404);
  await expect(page.getByRole('link', { name: 'Back to the start' })).toBeVisible();
});
