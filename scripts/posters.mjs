// Draws the still images shown before (or instead of) the live 3D.
// Needs `npm run dev` running. Run after `npm run bake`.
import { writeFileSync } from 'node:fs';
import { chromium } from '@playwright/test';
import sharp from 'sharp';
import hero from '../src/stage/baked/hero.json' with { type: 'json' };
import { inBowl, shots, TALL, WIDE } from '../src/stage/cameras.ts';

const sizes = {
  wide: { width: 1280, height: 750, scale: 2, room: 1.5, out: 2200 },
  tall: { width: 640, height: 750, scale: 2, room: 1.3, out: 1200 },
};
const browser = await chromium.launch({ channel: 'chrome', args: ['--use-angle=gl', '--ignore-gpu-blocklist'] });
const only = process.argv[2];
const bowl = {}; // where the opening's patch lies on the hero poster: left, top, width in %, and its shape

async function draw(scene, s, more = '') {
  const page = await browser.newPage({ viewport: { width: s.width, height: s.height }, deviceScaleFactor: s.scale, reducedMotion: 'no-preference' });
  await page.addInitScript(() => sessionStorage.setItem('opened', '1'));
  await page.goto(`http://localhost:4321/?room=${s.room}${more}`);
  await page.waitForSelector('.stage.live', { state: 'attached' });
  await page.waitForTimeout(500);
  await page.addStyleTag({ content: `.scene:not([data-scene=${scene}]),.scene-pin>:not(.stage),.poster,.nav{display:none!important} body,.scene{background:none!important}` });
  await page.setViewportSize({ width: s.width, height: s.height - 1 });
  await page.setViewportSize({ width: s.width, height: s.height });
  await page.waitForSelector(`[data-scene=${scene}] .stage.live`, { state: 'attached' });
  await page.waitForTimeout(400);
  const png = await page.screenshot({ omitBackground: true });
  await page.close();
  return png;
}

// The opening hides the marble in the bowl until its own marble lands there: a small picture of the empty bowl,
// see-through wherever it equals the poster.
async function patch(name, s, png) {
  const load = (p) => sharp(p).resize(s.out).ensureAlpha().raw().toBuffer({ resolveWithObject: true });
  const [{ data: a, info }, { data: b }] = await Promise.all([load(png), load(await draw('hero', s, '&without=2'))]);
  const { width: w, height: h } = info, seen = Buffer.alloc(w * h);
  // Only inside the bowl: its shadow on the floor may stay.
  const fw = w / { wide: 1.6, tall: 2.4 }[name], fh = fw / { wide: WIDE, tall: TALL }[name];
  const cx = w / 2 + hero[name].Bowl[0] * fw, cy = h / 2 + hero[name].Bowl[1] * fh, reach = inBowl.size(shots.hero[name]) * fh * 1.15;
  let x0 = w, y0 = h, x1 = 0, y1 = 0;
  for (let i = 0; i < w * h; i++) {
    if (Math.abs(a[i * 4] - b[i * 4]) + Math.abs(a[i * 4 + 1] - b[i * 4 + 1]) + Math.abs(a[i * 4 + 2] - b[i * 4 + 2]) < 12) continue;
    const x = i % w, y = (i - x) / w;
    if (Math.hypot(x - cx, y - cy) > reach) continue;
    seen[i] = 255;
    x0 = Math.min(x0, x); x1 = Math.max(x1, x); y0 = Math.min(y0, y); y1 = Math.max(y1, y);
  }
  const area = { left: x0 - 8, top: y0 - 8, width: x1 - x0 + 17, height: y1 - y0 + 17 };
  const mask = await sharp(seen, { raw: { width: w, height: h, channels: 1 } }).blur(3).linear(6, 0).toColourspace('b-w').raw().toBuffer();
  for (let i = 0; i < w * h; i++) b[i * 4 + 3] = Math.min(b[i * 4 + 3], mask[i]);
  await sharp(b, { raw: { width: w, height: h, channels: 4 } }).extract(area).webp({ quality: 84 }).toFile(`public/posters/hero-bowl-${name}.webp`);
  bowl[name] = [area.left / w, area.top / h, area.width / w].map((v) => +(v * 100).toFixed(3)).concat(+(area.width / area.height).toFixed(4));
  if (bowl.wide && bowl.tall) writeFileSync('src/stage/baked/opening.json', JSON.stringify({ wide: bowl.wide, tall: bowl.tall }) + '\n');
}

for (const scene of ['hero', 'rag', 'gig', 'money', 'teach', 'story', 'ask', 'end'].filter((s) => !only || s === only)) for (const [name, s] of Object.entries(sizes)) {
  const png = await draw(scene, s);
  await sharp(png).resize(s.out).webp({ quality: 80, alphaQuality: 90 }).toFile(`public/posters/${scene}-${name}.webp`);
  if (scene === 'hero') await patch(name, s, png);
}
await browser.close();
