// Paints public/scenes/hero-paint.webp: the tower's tiles and, under them, the "Made in Nabeul" plaque.
// Only re-run to change the painting. The parts that show it are in scripts/bake/hero.mjs.
import { readFileSync } from 'node:fs';
import { chromium } from '@playwright/test';
import sharp from 'sharp';

const W = 512, TILES = 1152, PLAQUE = 201, H = 1408; // 4 x 9 tiles of 128 px, a gap, the plaque
const font = readFileSync('node_modules/@fontsource-variable/mona-sans/files/mona-sans-latin-standard-normal.woff2').toString('base64');
const petal = (i) => `<path d="M0 0Q17-25 0-49Q-17-25 0 0" fill="${i % 2 ? '#2140B5' : '#12705A'}" transform="rotate(${i * 45})"/>`;
const corner = (x, y) => [[31, '#2140B5'], [22.5, '#fffef6'], [14, '#F5B324']].map(([r, c]) => `<circle cx="${x}" cy="${y}" r="${r}" fill="${c}"/>`).join('');
const tile = `<pattern id="t" width="128" height="128" patternUnits="userSpaceOnUse"><rect width="128" height="128" fill="#fffef6"/>${corner(0, 0) + corner(128, 0) + corner(0, 128) + corner(128, 128)}<g transform="translate(64 64)">${Array.from({ length: 8 }, (_, i) => petal(i)).join('')}<circle r="12" fill="#F5B324"/><circle r="5.5" fill="#F0402A"/></g><path d="M0 0H128V128H0Z" fill="none" stroke="#c9cfdc" stroke-width="1.5"/></pattern>`;
const y = H - PLAQUE;
const svg = `<svg xmlns="http://www.w3.org/2000/svg" width="${W}" height="${H}"><defs>${tile}</defs><rect width="${W}" height="${H}" fill="#fffef6"/><rect width="${W}" height="${TILES}" fill="url(#t)"/>
  <rect x="17" y="${y + 16}" width="${W - 34}" height="${PLAQUE - 32}" rx="28" fill="none" stroke="#2140B5" stroke-width="9"/>
  <g font-family="M" font-size="58" font-weight="800" fill="#2140B5" text-anchor="middle"><text x="256" y="${y + 90}">Made in</text><text x="256" y="${y + 152}">Nabeul</text></g></svg>`;
const browser = await chromium.launch({ channel: 'chrome' });
const page = await browser.newPage({ viewport: { width: W, height: H } });
await page.setContent(`<style>@font-face{font-family:M;src:url(data:font/woff2;base64,${font});font-weight:200 900}body{margin:0}svg{display:block}</style>${svg}`);
await page.evaluate(() => document.fonts.ready);
await sharp(await page.screenshot()).webp({ quality: 86 }).toFile('public/scenes/hero-paint.webp');
await browser.close();
