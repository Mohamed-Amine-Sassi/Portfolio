import { readFileSync, readdirSync } from 'node:fs';
import { expect, test } from '@playwright/test';
import { parse } from 'yaml';

const files = readdirSync('content/projects').map((f) => [f.replace('.yaml', ''), parse(readFileSync(`content/projects/${f}`, 'utf8'))]);
const cases = files.filter(([, p]) => p.case);

for (const [id, p] of cases) test(`case study ${id}: linked from the page, complete, fits every screen`, async ({ page }) => {
  const errors: string[] = [];
  page.on('console', (m) => { if (m.type() === 'error') errors.push(m.text()); });
  await page.goto('/');
  await expect(page.locator(`a[href="/work/${id}"]`).first()).toBeAttached();
  await page.goto(`/work/${id}`);
  await expect(page.getByRole('heading', { level: 1 })).toHaveText(p.name);
  for (const d of p.case.decisions) await expect(page.getByRole('heading', { name: d.title })).toBeVisible();
  for (const w of [1440, 768, 390, 320]) {
    await page.setViewportSize({ width: w, height: 800 });
    expect(await page.evaluate(() => document.documentElement.scrollWidth)).toBeLessThanOrEqual(w);
  }
  await page.getByRole('link', { name: 'All projects' }).click();
  await expect(page).toHaveURL(/\/#work$/);
  expect(errors).toEqual([]);
});

test('the CV is a PDF, linked from the first page and the contact section', async ({ page, request }) => {
  await page.goto('/');
  const links = page.locator('a[href$="-CV.pdf"]');
  await expect(links).toHaveCount(2);
  const res = await request.get((await links.first().getAttribute('href'))!);
  expect((await res.body()).subarray(0, 5).toString()).toBe('%PDF-');
});

test('search engines get a sitemap and a description of the person', async ({ page, request }) => {
  const map = await (await request.get('/sitemap.xml')).text();
  for (const [id] of cases) expect(map).toContain(`/work/${id}<`);
  expect(await (await request.get('/robots.txt')).text()).toContain('Disallow: /api/');
  await page.goto('/');
  const person = JSON.parse((await page.locator('script[type="application/ld+json"]').textContent())!);
  expect(person).toMatchObject({ '@type': 'Person', name: 'Mohamed Amine Sassi' });
});
