import { readdirSync, readFileSync } from 'node:fs';
import { expect, test } from '@playwright/test';
import { clashes, diff, goTo, hideText, shot, showPosters, sizes } from './helpers';

for (const [id, scene, steps] of [['teaching', 'teach', ['Chatbot', 'RAG', 'LangChain', 'LangGraph']], ['about', 'story', ['0', '1', '2', '3', '4']]] as const) {
  test(`${id}: scrolling lights every step in order`, async ({ page }) => {
    await page.goto('/');
    await goTo(page, id, scene);
    const seen = new Set<string>();
    for (let i = 0; i <= 20; i++) {
      await page.evaluate(([id, k]) => { const s = document.getElementById(id as string)!; scrollTo(0, s.offsetTop + (s.offsetHeight - innerHeight) * (k as number)); }, [id, i / 20]);
      await page.waitForTimeout(650);
      seen.add((await page.locator(`[data-scene=${scene}] .on`).getAttribute('data-node'))!);
    }
    expect([...seen]).toEqual(steps);
  });
}

test('every menu link leads to its section', async ({ page }) => {
  await page.goto('/');
  for (const [name, id] of [['Work', 'work'], ['Teaching', 'teaching'], ['About', 'about'], ['Contact', 'contact']]) {
    await page.locator('.nav nav').getByRole('link', { name }).focus();
    await page.keyboard.press('Enter');
    await expect.poll(() => page.evaluate((id) => Math.abs(document.getElementById(id)!.getBoundingClientRect().top), id), { timeout: 8000 }).toBeLessThan(4);
  }
});

test('the lit tab follows the section, and the first page has none', async ({ page }) => {
  await page.goto('/');
  const lit = page.locator('.tabs a[aria-current]');
  await expect(lit).toHaveCount(0);
  for (const [id, name] of [['gig-scanner', 'Work'], ['more', 'Work'], ['teaching', 'Teaching'], ['ask', 'About'], ['contact', 'Contact']]) {
    await page.evaluate((id) => scrollTo(0, document.getElementById(id)!.offsetTop + 2), id);
    await expect(lit).toHaveText([name]);
    await expect.poll(() => page.evaluate(() => {
      const a = document.querySelector('.tabs a[aria-current]')!.getBoundingClientRect(), d = document.querySelector('.tabs-drop')!.getBoundingClientRect();
      return Math.max(Math.abs(a.left - d.left), Math.abs(a.right - d.right));
    })).toBeLessThan(1);
  }
});

test('on a phone the tabs are at the bottom and work', async ({ page }) => {
  await page.setViewportSize({ width: 390, height: 844 });
  await page.goto('/');
  await page.waitForFunction(() => !document.documentElement.classList.contains('intro')); // they slide in with the opening
  const box = (await page.locator('.tabs').boundingBox())!;
  expect(box.y).toBeGreaterThan(740);
  expect(box.y + box.height).toBeLessThan(844);
  await page.locator('.tabs').getByRole('link', { name: 'About' }).click();
  await expect.poll(() => page.evaluate(() => Math.abs(document.getElementById('about')!.getBoundingClientRect().top)), { timeout: 8000 }).toBeLessThan(4);
});

test('a phone number and the Groq key are not in the built site', () => {
  const env = (() => { try { return readFileSync('.env', 'utf8'); } catch { return ''; } })();
  const digits = env.match(/PHONE_NUMBER=(.*)/)?.[1].replace(/\D/g, '').slice(-8);
  test.skip(!env, 'no .env on this machine');
  const leaks = readdirSync('dist', { recursive: true, encoding: 'utf8' }).filter((f) => /\.(html|js|css|json|txt|xml)$/.test(f)).filter((f) => digits && readFileSync(`dist/${f}`, 'utf8').replace(/[\s.-]/g, '').includes(digits));
  expect(leaks.length).toBe(0);
  const key = env.match(/GROQ_API_KEY=["']?([^"'\s]+)/)?.[1];
  const keys = key ? readdirSync('dist', { recursive: true, withFileTypes: true }).filter((f) => f.isFile() && readFileSync(`${f.parentPath}/${f.name}`).includes(key)) : [];
  expect(keys.length).toBe(0);
});

const texts = { teach: '.teach-title,.teach-text', story: '.story-copy,.story-line li,.story-facts', end: '.end-copy h2,.end-copy p,.end-email,.end-reach .btn' };
for (const [w, h] of sizes) for (const [id, scene] of [['teaching', 'teach'], ['about', 'story'], ['contact', 'end']] as const) {
  test(`${id} ${w}x${h}: nothing overlaps, poster lines up with the 3D`, async ({ page }) => {
    await page.setViewportSize({ width: w, height: h });
    await page.goto('/');
    await goTo(page, id, scene);
    expect(await clashes(page, scene, texts[scene])).toEqual([]);
    const underMenu = await page.evaluate((sel) => {
      const menu = [...document.querySelectorAll('.nav-name, .tabs')].map((e) => e.getBoundingClientRect()).filter((r) => r.width);
      return [...document.querySelectorAll(sel)].filter((e) => { const a = e.getBoundingClientRect(); return a.width && menu.some((b) => a.left < b.right && a.right > b.left && a.top < b.bottom - 8 && a.bottom > b.top + 4); }).map((e) => e.textContent);
    }, texts[scene]);
    expect(underMenu).toEqual([]);
    await hideText(page);
    const a = await shot(page);
    await showPosters(page);
    await page.waitForFunction((s) => document.querySelector<HTMLImageElement>(`[data-scene=${s}] .poster img`)!.complete, scene);
    expect(diff(a, await shot(page))).toBeLessThan(2.5);
  });
}
