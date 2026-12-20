// Draws the still images shown before (or instead of) the live 3D.
// Needs `npm run dev` running. Run after `npm run bake`.
import { chromium } from '@playwright/test';
import sharp from 'sharp';

const sizes = {
  wide: { width: 1280, height: 750, scale: 2, room: 1.5, out: 2200 },
  tall: { width: 640, height: 750, scale: 2, room: 1.3, out: 1200 },
};
const browser = await chromium.launch({ channel: 'chrome', args: ['--use-angle=gl', '--ignore-gpu-blocklist'] });
const only = process.argv[2];
for (const scene of ['hero', 'rag', 'gig', 'money', 'teach', 'story', 'ask', 'end'].filter((s) => !only || s === only)) for (const [name, s] of Object.entries(sizes)) {
  const page = await browser.newPage({ viewport: { width: s.width, height: s.height }, deviceScaleFactor: s.scale });
  await page.goto(`http://localhost:4321/?room=${s.room}`);
  await page.waitForSelector('.stage.live', { state: 'attached' });
  await page.waitForTimeout(500);
  await page.addStyleTag({ content: `.scene:not([data-scene=${scene}]),.scene-pin>:not(.stage),.poster,.nav{display:none!important} body,.scene{background:none!important}` });
  await page.setViewportSize({ width: s.width, height: s.height - 1 });
  await page.setViewportSize({ width: s.width, height: s.height });
  await page.waitForSelector(`[data-scene=${scene}] .stage.live`, { state: 'attached' });
  await page.waitForTimeout(400);
  const png = await page.screenshot({ omitBackground: true });
  await sharp(png).resize(s.out).webp({ quality: 80, alphaQuality: 90 }).toFile(`public/posters/${scene}-${name}.webp`);
  await page.close();
}
await browser.close();
