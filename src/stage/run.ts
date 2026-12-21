// The projects slide past sideways while the visitor scrolls down, and one marble travels through all of them.
// Scrolling alternates between a stay at a project and a slide to the next. On a slide the 3D marble hops off its machine,
// a picture of it crosses the gap, and it becomes the 3D marble of the next machine.
import type { ScrollTrigger as Trigger } from 'gsap/ScrollTrigger';
import gig from './baked/gig.json';
import money from './baked/money.json';
import rag from './baked/rag.json';
import { getPose, setPose } from './progress';
import { stopReplay } from './replay';
import { review } from './review';

/** Wide screens. The posters script needs the plain page. */
export const SIDEWAYS = import.meta.env.DEV && new URLSearchParams(location.search).has('room') ? 'not all' : '(min-aspect-ratio: 1001/1000) and (min-height: 521px)';

// In screen heights of scrolling: how long each project stays, and how long a slide takes.
const STAY = [1.5, 0.9, 1.9, 0.4], SLIDE = 1;
// Parts of a slide: the marble has left its machine, and reaches the next one.
const OFF = 0.2, ON = 0.75;
// Part of a stay at Gig Scanner in which the drafts still roll into place.
const SETTLE = 0.4;
const LEAVE = rag.clips.length - 1, END = rag.clips[LEAVE].marks.find(([n]) => n === 'leave')![1] as number / rag.clips[LEAVE].seconds;
const ARRIVE = 7;

const part = (a: number, b: number, x: number) => Math.min(1, Math.max(0, (x - a) / (b - a)));
const smooth = (x: number) => x * x * (3 - 2 * x);
const root = document.documentElement, run = document.querySelector<HTMLElement>('.run')!;
const view = run.querySelector<HTMLElement>('.run-view')!, rails = [...run.querySelectorAll<HTMLElement>('.run-rail')];
const panels = [...run.querySelectorAll<HTMLElement>('.scene')], ball = run.querySelector<HTMLElement>('.run-ball')!;
const links = [...run.querySelectorAll<HTMLElement>('.run-steps a')], count = run.querySelector<HTMLElement>('.run-steps span')!;
const tiles = run.querySelector<HTMLElement>('.tiles-in')!, last = tiles.querySelector<HTMLElement>('.marble')!;

/** Where to scroll to for a section, sideways or not. */
export const placeOf = (el: HTMLElement) => root.classList.contains('sideways') && panels.includes(el) ? Number(el.dataset.at) : el.getBoundingClientRect().top + scrollY;
/** The section seen at a point of the screen. */
export const isAt = (el: Element, x: number, y: number) => { const r = el.getBoundingClientRect(); return r.top <= y && r.bottom > y && r.left <= x && r.right > x; };

/** True while the edge between two projects passes behind a box. */
export const isCut = (box: DOMRect, room = 6) => root.classList.contains('sideways') && isAt(run, box.left, box.top + box.height / 2)
  && panels.slice(1).some((p) => { const x = p.getBoundingClientRect().left; return x > box.left - room && x < box.right + room; });

type Spot = { x: number; y: number; d: number };

/** Turns the track on. Returns how to turn it off. */
export function sideways(ScrollTrigger: typeof Trigger, jump: (y: number) => void) {
  let W = 0, H = 0, over = 0;
  const starts: number[] = []; // of each stay, in px from the start of the run

  const measure = () => {
    W = view.clientWidth; H = innerHeight;
    // More tiles than fit: the last project continues downwards.
    over = Math.max(0, tiles.offsetHeight - H);
    let y = 0;
    STAY.forEach((s, i) => { starts[i] = y; y += (s + (i < 3 ? SLIDE : 0)) * H; });
    run.style.height = `${y + over + H}px`;
    const top = run.getBoundingClientRect().top + scrollY;
    panels.forEach((p, i) => {
      // A link to Gig Scanner arrives when its drafts are in place.
      p.dataset.at = String(Math.round(top + starts[i] + (i === 1 ? STAY[1] * SETTLE * H + 2 : 0)));
      p.dataset.stay = String(STAY[i] * H);
    });
  };

  /** A handover point of a machine, in the track's own pixels. */
  const spot = (i: number, [x, y, d]: number[]): Spot => {
    const fw = Math.min(W, 1.6 * H), fh = fw / 1.6;
    return { x: (i + 0.5) * W + x * fw, y: H / 2 + y * fh, d: d * fh };
  };
  const landing = (): Spot => {
    const r = last.getBoundingClientRect(), p = panels[3].getBoundingClientRect();
    return { x: 3 * W + r.left - p.left + r.width / 2, y: r.top - p.top + r.height / 2, d: r.width };
  };

  const fly = (i: number, s: number, rail: number) => {
    const shown = s > OFF && s < (i === 2 ? 0.94 : ON);
    ball.classList.toggle('on', shown);
    if (i === 2) last.classList.toggle('here', s >= 0.94);
    if (!shown) return;
    const [out, into] = [rag.hand.out, gig.hand.out, money.hand.out].map((h, k) => [spot(k, h), [() => spot(1, gig.hand.in), () => spot(2, money.hand.in), landing][k]] as const)[i];
    const a = i === 1 && review.done() === 3 ? { ...out, y: -out.d } : out, b = into(); // every draft decided: the next one drops in from above
    const u = part(OFF, i === 2 ? 0.94 : ON, s), top = Math.min(a.y, b.y) - 0.2 * H;
    // Past the highest point it falls; `top` pulls the arc up without ever leaving the screen.
    const y = (1 - u) ** 2 * a.y + 2 * u * (1 - u) * Math.max(top, -0.1 * H) + u * u * b.y;
    const x = a.x + (b.x - a.x) * u, d = a.d + (b.d - a.d) * u;
    ball.style.transform = `translate(${x - rail - d / 2}px, ${y - d / 2}px) scale(${d / 320})`;
  };

  let now = -1;
  const update = () => {
    const y = scrollY - (run.getBoundingClientRect().top + scrollY);
    // How far each stay and each slide is, 0 to 1.
    const stay = STAY.map((s, i) => part(starts[i], starts[i] + s * H, y));
    const slide = [0, 1, 2].map((i) => part(starts[i + 1] - SLIDE * H, starts[i + 1], y));
    const moved = slide.reduce((a, s) => a + smooth(s), 0), rail = moved * W;
    rails.forEach((r) => { r.style.transform = `translateX(${-rail}px)`; });
    tiles.style.transform = over ? `translateY(${-part(starts[3] + STAY[3] * H, starts[3] + STAY[3] * H + over, y) * over}px)` : '';

    // Self-Correcting RAG. A replay started by the visitor owns the marble until the slide begins.
    const { clip } = getPose('rag');
    if (y <= 0) { if (clip === 0 || clip === LEAVE) setPose('rag', part(-0.85 * H, 0, y)); }
    else if (slide[0] > 0) { stopReplay(); setPose('rag', END + (1 - END) * part(0, OFF, slide[0]), LEAVE); }
    else if (clip === 0 || clip === LEAVE) setPose('rag', END * part(0.06, 0.97, stay[0]), LEAVE);

    // Gig Scanner. The visitor's decisions own the drafts, until the page moves on.
    if (slide[1] > 0) { review.settle(); if (review.done() < 3) setPose('gig', part(0, OFF, slide[1]), 8 + review.done()); }
    else if (slide[0] < 1) { review.reset(); setPose('gig', 0.3 * part(ON, 1, slide[0]), ARRIVE); }
    else if (review.untouched()) setPose('gig', 0.3 + 0.7 * part(0, SETTLE, stay[1]), ARRIVE);
    else if (!review.busy() && getPose('gig').clip >= 8) setPose('gig', 0, 8 + review.done());
    if (slide[1] === 1) review.reset();

    // MoneyPersona: scrolling runs the machine.
    if (slide[2] > 0) setPose('money', part(0, OFF, slide[2]), 2);
    else if (slide[1] < 1) setPose('money', part(ON, 1, slide[1]), 1);
    else setPose('money', part(0.03, 0.95, stay[2]));

    const i = slide.findLastIndex((s) => s > 0);
    if (i < 0) { ball.classList.remove('on'); last.classList.remove('here'); } else fly(i, slide[i], rail);

    const here = Math.round(moved);
    if (here !== now) {
      now = here;
      links.forEach((a, k) => { if (k === here) a.setAttribute('aria-current', 'true'); else a.removeAttribute('aria-current'); });
      count.textContent = `${here + 1} / ${panels.length}`;
      panels.forEach((p, k) => p.classList.toggle('aside', k !== here));
    }
    const steps = links[0].parentElement!, r = steps.getBoundingClientRect();
    steps.dataset.tone = panels.find((p) => isAt(p, r.left + r.width / 2, 1))?.dataset.tone ?? steps.dataset.tone;
    steps.classList.toggle('cut', isCut(r));
  };

  root.classList.add('sideways');
  measure();
  const trigger = ScrollTrigger.create({ trigger: run, start: 'top bottom', end: 'bottom top', onUpdate: update, onRefreshInit: measure, onRefresh: update });
  update();

  // The keyboard can reach a project that is still off the screen: go there.
  const focus = (e: FocusEvent) => {
    const i = panels.findIndex((p) => p !== e.target && p.contains(e.target as Node));
    if (i >= 0 && i !== now) jump(Number(panels[i].dataset.at));
  };
  view.addEventListener('focusin', focus);

  return () => {
    trigger.kill();
    view.removeEventListener('focusin', focus);
    root.classList.remove('sideways');
    run.style.height = tiles.style.transform = ball.style.transform = '';
    rails.forEach((r) => { r.style.transform = ''; });
    panels.forEach((p) => { p.classList.remove('aside'); delete p.dataset.at; delete p.dataset.stay; });
    review.reset();
    stopReplay();
    setPose('rag', 1); setPose('gig', 1); setPose('money', 0);
    now = -1;
  };
}
