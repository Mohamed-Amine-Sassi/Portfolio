import type { Page } from '@playwright/test';
import sharp from 'sharp';

export const sizes = [[1440, 900], [1024, 768], [1920, 1080], [390, 844], [360, 640], [768, 1024], [844, 390]] as const;
export const shot = async (page: Page) => sharp(await page.screenshot()).removeAlpha().resize(360).raw().toBuffer();
export const diff = (a: Buffer, b: Buffer) => { let s = 0; for (let i = 0; i < a.length; i++) s += Math.abs(a[i] - b[i]); return s / a.length; };
export const hideText = (page: Page) => page.addStyleTag({ content: '.nav,.scene-pin>:not(.stage){visibility:hidden!important}' });
export const showPosters = (page: Page) => page.addStyleTag({ content: '.stage-layer{display:none}.stage.live .poster{visibility:visible!important}' });
export const live = (page: Page, scene: string) => page.locator(`[data-scene=${scene}] .stage.live`).waitFor({ state: 'attached' });
/** Where a section starts, and how much scrolling happens while it is on the screen. The projects lie sideways on wide screens. */
export const place = (page: Page, id: string) => page.evaluate((id) => {
  const s = document.getElementById(id)!;
  return s.dataset.at ? { at: Number(s.dataset.at), stay: Number(s.dataset.stay) } : { at: s.getBoundingClientRect().top + scrollY, stay: s.offsetHeight - innerHeight };
}, id);
export const scrollToSection = async (page: Page, id: string, part = 0) => { const { at, stay } = await place(page, id); await page.evaluate((y) => scrollTo(0, y), at + stay * part); };
export async function goTo(page: Page, id: string, scene: string) {
  await scrollToSection(page, id);

  await live(page, scene);
  await page.waitForTimeout(1500);
}

/** Labels that leave the screen or touch visible text. */
export const clashes = (page: Page, scene: string, texts: string) => page.evaluate(([scene, texts]) => {
  const root = document.querySelector(`[data-scene=${scene}]`)!;
  const shown = (e: Element) => e.checkVisibility({ visibilityProperty: true, opacityProperty: true });
  const hit = (a: DOMRect, b: DOMRect) => a.left < b.right - 1 && a.right > b.left + 1 && a.top < b.bottom - 1 && a.bottom > b.top + 1;
  const labels = [...root.querySelectorAll<HTMLElement>('.label')], boxes = [...labels, ...root.querySelectorAll<HTMLElement>(texts)].filter(shown);
  const name = (e: HTMLElement) => e.dataset.node ?? (e.className || e.tagName);
  const out: string[] = [];
  boxes.forEach((e, i) => {
    const a = e.getBoundingClientRect();
    if (a.left < 0 || a.right > innerWidth || a.bottom > innerHeight) out.push(`${name(e)} off screen`);
    for (const f of boxes.slice(i + 1)) if (!e.contains(f) && !f.contains(e) && hit(a, f.getBoundingClientRect())) out.push(`${name(e)} x ${name(f)}`);
  });
  return out;
}, [scene, texts]);
