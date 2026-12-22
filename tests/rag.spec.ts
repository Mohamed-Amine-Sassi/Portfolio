import { expect, test } from '@playwright/test';
import { readFileSync } from 'node:fs';
import { parse } from 'yaml';
import baked from '../src/stage/baked/rag.json' with { type: 'json' };
import { clashes, diff, goTo, hideText, shot, showPosters, sizes } from './helpers';

const project = parse(readFileSync('content/projects/self-correcting-rag.yaml', 'utf8'));

test('baked marble routes match the recorded runs (if not: npm run bake)', () => {
  project.runs.forEach((run: { steps: [string, string][] }, i: number) => {
    expect(baked.clips[i + 1].marks.map(([node]) => node)).toEqual([...run.steps.map(([n]) => n), 'END']);
  });
});

test('the scores compare plain and self-correcting RAG', async ({ page }) => {
  for (const [url, table] of [['/', '.rag-scores table'], ['/work/self-correcting-rag', '.case-text table']]) {
    await page.goto(url);
    await expect(page.locator(`${table} thead th`)).toHaveText(['plain RAG', 'self-correcting']);
    await expect(page.locator(`${table} tbody tr`)).toHaveText(project.scores.values.map(([what, ...n]: [string, ...number[]]) => what + n.map((x) => x.toFixed(2)).join('')));
  }
});

test('a run lights every node in order, shows the recorded answer, then offers another', async ({ page }) => {
  test.setTimeout(60_000);
  await page.goto('/');
  await goTo(page, 'work', 'rag');
  await page.evaluate(() => {
    const seen: string[] = ((window as unknown as { seen: string[] }).seen = []);
    new MutationObserver(() => { const n = document.querySelector<HTMLElement>('.label.on')?.dataset.node; if (n && seen.at(-1) !== n) seen.push(n); }).observe(document.querySelector('[data-scene=rag] .frame')!, { subtree: true, attributeFilter: ['class'] });
  });
  await page.getByRole('button', { name: 'Run a question' }).click();
  await expect(page.locator('.rag-question')).toHaveText(project.runs[0].question);
  await expect(page.locator('.rag-answer li')).toHaveText(project.runs[0].answer, { timeout: 20_000 });
  expect(await page.evaluate(() => (window as unknown as { seen: string[] }).seen)).toEqual(baked.clips[1].marks.map(([n]) => n));
  await page.getByRole('button', { name: 'Run another' }).click();
  await expect(page.locator('.rag-question')).toHaveText(project.runs[1].question);
});

for (const [w, h] of sizes) {
  test(`rag ${w}x${h}: nothing overlaps, poster lines up with the 3D`, async ({ page }) => {
    await page.setViewportSize({ width: w, height: h });
    await page.goto('/');
    await goTo(page, 'work', 'rag');
    const overlaps = () => clashes(page, 'rag', '.rag-copy h2,.rag-about,.rag-question,.rag-answer li,.rag-path,.rag-note,[data-run],.rag-scores');
    expect(await overlaps()).toEqual([]);
    const style = await hideText(page);
    const a = await shot(page);
    const posters = await showPosters(page);
    await page.waitForFunction(() => [...document.querySelectorAll<HTMLImageElement>('[data-scene=rag] .poster img')].every((i) => i.complete));
    expect(diff(a, await shot(page))).toBeLessThan(2.5);
    for (const s of [style, posters]) await s.evaluate((e) => (e as Element).remove());
    for (let i = 0; i < 2; i++) {
      await page.locator('[data-run]').click();
      await page.locator('[data-run]').click();
      await page.waitForTimeout(350);
      expect(await overlaps()).toEqual([]);
    }
  });
}
