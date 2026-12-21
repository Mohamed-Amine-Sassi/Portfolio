// The human_review step of Gig Scanner: the visitor approves or discards three waiting drafts.
import baked from './baked/gig.json';
import { setPose } from './progress';

const root = document.querySelector<HTMLElement>('[data-scene="gig"]')!;
const $ = <T extends HTMLElement>(s: string) => root.querySelector<T>(s)!;
const yes = $<HTMLButtonElement>('[data-approve]'), no = $<HTMLButtonElement>('[data-discard]'), status = $('.gig-status');
const labels = [...root.querySelectorAll<HTMLElement>('[data-node]')];
const calm = matchMedia('(prefers-reduced-motion: reduce)');
const TOTAL = 3, words = ['No drafts', 'One draft', 'Two drafts', 'Three drafts'];
const first = status.textContent!;
let done = 0, sent = 0, frame = 0, busy = false;

const light = (node: string) => labels.forEach((l) => l.classList.toggle('on', l.dataset.node === node));

/** Play a clip. `free` is when the next decision may be made, in seconds. */
function play(clip: number, seconds: number, free: number, each: (t: number) => void, ready: () => void) {
  cancelAnimationFrame(frame);
  busy = true;
  const release = () => { if (busy) { busy = false; ready(); } };
  if (calm.matches) { setPose('gig', 1, clip); each(seconds); return release(); }
  const t0 = performance.now();
  const tick = (now: number) => {
    const t = Math.min(seconds, Math.max(0, now - t0) / 1000);
    setPose('gig', t / seconds, clip);
    each(t);
    if (t >= free) release();
    if (t < seconds) frame = requestAnimationFrame(tick);
  };
  frame = requestAnimationFrame(tick);
}

function decide(approved: boolean) {
  if (busy) return;
  if (done === TOTAL) return restart();
  const clip = 1 + done * 2 + (approved ? 0 : 1), { seconds } = baked.clips[clip];
  done += 1;
  if (approved) sent += 1;
  const left = TOTAL - done;
  status.textContent = (approved ? 'Approved. The graph resumes and send_email runs.' : 'Discarded. No email goes out for this one.')
    + (left ? ` ${words[left]} left.` : ` That was the last one: ${sent} approved, ${TOTAL - sent} discarded.`);
  play(clip, seconds, approved ? 1.8 : 1.55,
    (t) => light(approved && t > 0.3 && (left === 0 || t < 2.9) ? 'send_email' : left || t < 0.3 ? 'human_review' : ''),
    () => { if (!left) { yes.textContent = 'Start again'; no.hidden = true; } });
}

function restart() {
  done = sent = 0;
  yes.textContent = 'Approve';
  no.hidden = false;
  status.textContent = first;
  light('human_review');
  play(0, 1.1, 1.1, () => {}, () => {});
}

/** For the sideways track (run.ts), which moves the drafts when the visitor scrolls. */
export const review = {
  done: () => done,
  busy: () => busy,
  untouched: () => !done && !busy,
  /** Ends an animation that is still running. */
  settle() { cancelAnimationFrame(frame); if (busy) { busy = false; if (done === TOTAL) { yes.textContent = 'Start again'; no.hidden = true; } } },
  /** Back to three waiting drafts. */
  reset() {
    if (!done && !busy) return;
    cancelAnimationFrame(frame);
    busy = false;
    done = sent = 0;
    yes.textContent = 'Approve';
    no.hidden = false;
    status.textContent = first;
    light('human_review');
  },
};

yes.addEventListener('click', () => decide(true));
no.addEventListener('click', () => decide(false));
