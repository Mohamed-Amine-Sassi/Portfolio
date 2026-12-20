import { expect, test, type Page } from '@playwright/test';
import { clashes, diff, goTo, hideText, shot, showPosters, sizes } from './helpers';

const open = async (page: Page) => { await page.goto('/'); await goTo(page, 'ask', 'ask'); };
const stream = (...events: object[]) => ({ contentType: 'text/event-stream', body: events.map((e) => `data: ${JSON.stringify(e)}\n\n`).join('') });
const send = async (page: Page, q: string) => { await page.getByLabel('Your question').fill(q); await page.keyboard.press('Enter'); await expect(page.getByRole('button', { name: 'Send' })).toBeEnabled({ timeout: 10_000 }); };

test('a suggested question is answered without calling the server', async ({ page }) => {
  let calls = 0;
  await page.route('**/api/ask', (r) => { calls++; return r.abort(); });
  await open(page);
  await page.getByRole('button', { name: 'Which projects use RAG?' }).click();
  await expect(page.locator('[data-scene=ask] .label')).toHaveText('GradeDocuments');
  await expect(page.locator('.ask-a').last()).toContainText('StudentChatBot', { timeout: 10_000 });
  await expect(page.locator('.ask-a').last()).toContainText('From:');
  expect(calls).toBe(0);
});

test('a typed question shows the answer as plain text, with safe links, and remembers the question', async ({ page }) => {
  const bodies: { question: string; earlier: string[] }[] = [];
  await page.route('**/api/ask', (r) => {
    bodies.push(r.request().postDataJSON());
    return r.fulfill(stream({ node: 'Retrieve', note: '' }, { node: 'Retrieve', note: '6 facts found' }, { answer: '<img src=x onerror=alert(1)> héllo', sources: [{ label: 'Good', link: '#about' }, { label: 'Bad', link: 'javascript:alert(1)' }] }));
  });
  await open(page);
  await send(page, 'First one?');
  const a = page.locator('.ask-a').last();
  await expect(a).toContainText('<img src=x onerror=alert(1)> héllo');
  expect(await a.locator('img').count()).toBe(0);
  await expect(a.getByRole('link')).toHaveText(['Good']);
  await send(page, 'And then?');
  expect(bodies.map((b) => b.earlier)).toEqual([[], ['First one?']]);
});

test('limits and breakdowns get a clear message and a way to write', async ({ page }) => {
  let reply: Parameters<import('@playwright/test').Route['fulfill']>[0] = stream({ error: 'busy' });
  await page.route('**/api/ask', (r) => r.fulfill(reply));
  await open(page);
  await send(page, 'Anything?');
  await expect(page.locator('.ask-a').last()).toContainText('used up my free answers');
  await expect(page.locator('.ask-a').last().getByRole('link', { name: 'Contact' })).toBeVisible();
  reply = { status: 500, body: 'secret trace' };
  await send(page, 'Again?');
  await expect(page.locator('.ask-a').last()).toContainText('Something went wrong');
});

test('with reduced motion the chat still works', async ({ page }) => {
  await page.emulateMedia({ reducedMotion: 'reduce' });
  await page.goto('/');
  await page.getByRole('button', { name: 'What does the course cover?' }).click();
  await expect(page.locator('.ask-a').last()).toContainText('LangGraph', { timeout: 10_000 });
});

for (const [w, h] of sizes) test(`ask ${w}x${h}: nothing overlaps, poster lines up with the 3D`, async ({ page }) => {
  await page.setViewportSize({ width: w, height: h });
  await open(page);
  expect(await clashes(page, 'ask', '.ask-title,.ask-text,.ask-log,.ask-chips,.ask-form,.ask-note')).toEqual([]);
  expect(await page.locator('.ask-chips').evaluate((e) => e.scrollHeight - e.clientHeight)).toBeLessThanOrEqual(1);
  await hideText(page);
  const a = await shot(page);
  await showPosters(page);
  await page.waitForFunction(() => document.querySelector<HTMLImageElement>('[data-scene=ask] .poster img')!.complete);
  expect(diff(a, await shot(page))).toBeLessThan(2.5);
});
