// Smooth scrolling, the menu colour, and how far the visitor has scrolled through each scene.
import gsap from 'gsap';
import { ScrollTrigger } from 'gsap/ScrollTrigger';
import Lenis from 'lenis';
import { getPose, setPose } from './progress';

const sections = [...document.querySelectorAll<HTMLElement>('.scene')];
const scenes = sections.filter((s) => s.dataset.scene);

// The name takes the text colour of the section under it. The tabs look after themselves (tabs.ts).
const nav = document.querySelector<HTMLElement>('.nav')!;
const tone = () => {
  const y = nav.offsetHeight * 0.6;
  const under = sections.find((s) => { const r = s.getBoundingClientRect(); return r.top <= y && r.bottom > y; });
  // Between two sections text passes behind the menu: the name steps aside.
  nav.classList.toggle('away', sections.some((s) => { const t = (s.querySelector('.scene-pin') ?? s).getBoundingClientRect(); return t.top < innerHeight * 0.98 && t.bottom > y && Math.abs(t.top) > 24 && (t.top < 0 || t.top < y * 1.6); }));
  if (under && nav.dataset.tone !== under.dataset.tone) nav.dataset.tone = under.dataset.tone;
};
addEventListener('scroll', tone, { passive: true });
addEventListener('resize', tone);
tone();

if (!matchMedia('(prefers-reduced-motion: reduce)').matches) {
  gsap.registerPlugin(ScrollTrigger);
  const lenis = new Lenis({ lerp: 0.12 });
  lenis.on('scroll', ScrollTrigger.update);
  gsap.ticker.add((t) => lenis.raf(t * 1000));
  gsap.ticker.lagSmoothing(0);

  // Links to a section. The browser's own jump is stopped, or the two would fight over the position.
  document.addEventListener('click', (e) => {
    const link = (e.target as Element).closest<HTMLAnchorElement>('a[href^="#"]'), to = link && document.getElementById(link.hash.slice(1));
    if (!to || e.defaultPrevented || e.ctrlKey || e.metaKey || e.shiftKey) return;
    e.preventDefault();
    history.pushState(null, '', link.hash);
    to.tabIndex = -1; // so the keyboard continues from there
    to.focus({ preventScroll: true });
    lenis.scrollTo(to.getBoundingClientRect().top + scrollY, { force: true });
  });

  for (const el of scenes) {
    const name = el.dataset.scene!, enter = el.dataset.drive === 'enter';
    const s = { p: 0 };
    if (enter) setPose(name, 0);
    gsap.to(s, {
      p: 1,
      ease: 'none',
      // A replay in progress owns the marble.
      onUpdate: () => { if (getPose(name).clip === 0) setPose(name, s.p); },
      // pin: the marbles run while the scene is pinned. enter: they roll into place as it arrives.
      scrollTrigger: { trigger: el, start: enter ? 'top 85%' : 'top top', end: enter ? 'top top' : 'bottom bottom', scrub: 0.5 },
    });
  }

  // The marble rolls in beside the tiles.
  gsap.from('.marble', { x: () => -innerWidth * 0.35, ease: 'none', scrollTrigger: { trigger: '.tiles', start: 'top 70%', end: 'top top', scrub: 0.5, invalidateOnRefresh: true } });

  // "Follow the marble" plays the whole scene, then carries on to the next section.
  document.querySelector('[data-follow]')?.addEventListener('click', (e) => {
    const next = document.querySelector<HTMLElement>((e.currentTarget as HTMLAnchorElement).hash);
    if (!next) return;
    e.preventDefault();
    e.stopPropagation();
    lenis.scrollTo(next.offsetTop, { duration: 9, easing: (t) => (t < 0.5 ? 2 * t * t : 1 - (2 - 2 * t) ** 2 / 2) });
  });
}
