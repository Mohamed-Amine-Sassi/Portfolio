import { isAt, isCut } from './run';

// The glass menu: which tab is lit, the drop that slides to it, and the bent edges of the glass.
const bar = document.querySelector<HTMLElement>('.tabs')!, drop = bar.querySelector<HTMLElement>('.tabs-drop')!, glass = bar.querySelector<HTMLElement>('.tabs-glass')!;
const links = [...bar.querySelectorAll('a')], sections = [...document.querySelectorAll<HTMLElement>('.scene')];
let here: HTMLAnchorElement | undefined, over: HTMLAnchorElement | undefined, shown: HTMLAnchorElement | undefined;

function slide() {
  const to = over ?? here;
  drop.classList.toggle('on', !!to);
  if (!to) { shown = undefined; return; }
  const set = () => { drop.style.left = `${to.offsetLeft}px`; drop.style.right = `${bar.clientWidth - to.offsetLeft - to.offsetWidth}px`; };
  if (shown) {
    // The front edge leaves first and the back edge follows, so the drop stretches on the way.
    if (shown !== to) drop.dataset.way = to.offsetLeft > shown.offsetLeft ? 'right' : 'left';
    set();
  } else {
    // Appears in place instead of flying in.
    drop.style.transition = 'none'; set(); void drop.offsetWidth; drop.style.transition = '';
  }
  shown = to;
}

function look() {
  // A section without its own tab belongs to the tab before it. The first page has none.
  const starts = links.map((a) => document.getElementById(a.hash.slice(1))!.getBoundingClientRect().top);
  const now = links[starts.findLastIndex((top) => top <= innerHeight / 2)];
  if (now !== here) {
    here?.removeAttribute('aria-current');
    here = now;
    here?.setAttribute('aria-current', 'true');
    slide();
  }
  const r = bar.getBoundingClientRect(), y = r.top + r.height / 2, x = r.left + r.width / 2;
  const under = sections.find((s) => isAt(s, x, y));
  if (!under) return;
  if (bar.dataset.tone !== under.dataset.tone) bar.dataset.tone = under.dataset.tone;
  // Where text slides past behind the tabs, the glass turns frosted so they stay readable.
  const pin = under.querySelector('.scene-pin');
  bar.classList.toggle('frosted', !pin || isCut(r, 0) || Math.abs(pin.getBoundingClientRect().top) > 24);
}

const enter = (e: Event) => { over = (e.target as Element).closest('a') ?? undefined; slide(); };
const leave = () => { over = undefined; slide(); };
// A finger has no hover: without this the drop would stay on the last tab touched.
if (matchMedia('(hover: hover)').matches) { bar.addEventListener('pointerover', enter); bar.addEventListener('pointerleave', leave); }
addEventListener('scroll', look, { passive: true });
addEventListener('intro-end', look); // during the opening the tabs are off the screen

// Real refraction: the backdrop is pushed inwards near the rim. Only Chromium browsers can do this; the others keep the frosted glass.
function bend() {
  const w = bar.offsetWidth, h = bar.offsetHeight, R = h / 2, rim = h * 0.36;
  const c = document.createElement('canvas');
  c.width = w; c.height = h;
  const g = c.getContext('2d')!, im = g.createImageData(w, h);
  for (let j = 0; j < h; j++) for (let i = 0; i < w; i++) {
    const x = i + 0.5, dx = x - Math.min(Math.max(x, R), w - R), dy = j + 0.5 - R, l = Math.hypot(dx, dy) || 1, deep = Math.max(0, R - l);
    const k = deep < rim ? (1 - deep / rim) ** 2 * 127 : 0;
    im.data.set([128 - (dx / l) * k, 128 - (dy / l) * k, 128, 255], (j * w + i) * 4);
  }
  g.putImageData(im, 0, 0);
  document.getElementById('lens-svg')?.remove();
  document.body.insertAdjacentHTML('beforeend', `<svg id="lens-svg" width="0" height="0" aria-hidden="true" style="position:absolute"><filter id="lens" x="0" y="0" width="${w}" height="${h}" filterUnits="userSpaceOnUse" color-interpolation-filters="sRGB"><feImage href="${c.toDataURL()}" x="0" y="0" width="${w}" height="${h}" preserveAspectRatio="none" result="map"/><feGaussianBlur in="SourceGraphic" stdDeviation="1" result="soft"/><feDisplacementMap in="soft" in2="map" scale="${h * 0.6}" xChannelSelector="R" yChannelSelector="G"/></filter></svg>`);
  glass.classList.add('bent');
}
const chromium = 'userAgentData' in navigator;
new ResizeObserver(() => { if (bar.offsetWidth) { shown = undefined; slide(); look(); if (chromium) bend(); } }).observe(bar);
look();
