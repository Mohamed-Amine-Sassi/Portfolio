// "Run a question": replays recorded runs of the Self-Correcting RAG. Nothing is sent anywhere.
import baked from './baked/rag.json';
import { getPose, onPose, setPose } from './progress';

type Run = { question: string; steps: [string, string][]; answer: string[] };

const root = document.querySelector<HTMLElement>('[data-scene="rag"]')!;
const $ = <T extends HTMLElement>(s: string) => root.querySelector<T>(s)!;
const runs: Run[] = JSON.parse($('[data-runs]').textContent!);
const button = $<HTMLButtonElement>('[data-run]'), about = $('.rag-about'), panel = $('.rag-run');
const list = $('.rag-steps'), note = $('.rag-note'), result = $('.rag-answer');
const labels = [...root.querySelectorAll<HTMLElement>('[data-node]')];
const calm = matchMedia('(prefers-reduced-motion: reduce)');
let next = 0, frame = 0, finish: (() => void) | null = null;

const light = (node?: string) => labels.forEach((l) => l.classList.toggle('on', l.dataset.node === node));
const line = (tag: string, text: string, cls = '') => { const e = document.createElement(tag); e.textContent = text; e.className = cls; return e; };

function play(i: number) {
  const run = runs[i], clip = baked.clips[i + 1], t0 = performance.now();
  about.classList.add('gone');
  panel.classList.remove('gone');
  note.hidden = false;
  $('.rag-question').textContent = run.question;
  const rows = run.steps.map(([node, what]) => { const li = document.createElement('li'); li.append(line('b', node), line('span', what)); return li; });
  list.replaceChildren(...rows);
  list.hidden = false;
  result.hidden = true;
  button.textContent = 'Skip to answer';

  finish = () => {
    cancelAnimationFrame(frame);
    finish = null;
    setPose('rag', 1, i + 1);
    light('END');
    list.hidden = true;
    const ul = document.createElement('ul');
    ul.append(...run.answer.map((a) => line('li', a)));
    result.replaceChildren(ul, line('p', `Path: ${run.steps.map(([n, what]) => (n === 'GradeDocuments' ? `${n} (${what})` : n)).join(', ')}.`, 'rag-path'));
    result.hidden = false;
    next = (i + 1) % runs.length;
    button.textContent = runs.length > 1 ? 'Run another' : 'Run it again';
  };
  if (calm.matches) return finish();

  const tick = (now: number) => {
    const t = Math.max(0, now - t0) / 1000;
    if (t >= clip.seconds) return finish?.();
    setPose('rag', t / clip.seconds, i + 1);
    const at = clip.marks.findLastIndex((m) => (m[1] as number) <= t);
    light(clip.marks[at]?.[0] as string);
    // A step shows up when the marble arrives; its result when the marble leaves.
    rows.forEach((r, k) => { r.classList.toggle('seen', k <= at); r.classList.toggle('done', k < at || (k === at && t > (clip.marks[k][1] as number) + 0.8)); });
    frame = requestAnimationFrame(tick);
  };
  frame = requestAnimationFrame(tick);
}

button.addEventListener('click', () => (finish ? finish() : play(next)));

/** Ends a replay that is still running. */
export const stopReplay = () => finish?.();

// On wide screens scrolling carries the marble too (the last clip, see run.ts): light the steps it passes.
const tour = baked.clips.length - 1;
let lit: unknown;
onPose(() => {
  const { clip, p } = getPose('rag');
  if (clip !== tour && lit === undefined) return;
  const t = p * baked.clips[tour].seconds, node = clip === tour ? baked.clips[tour].marks.findLast(([, at]) => (at as number) <= t)?.[0] : undefined;
  if (node === lit) return;
  lit = node;
  if (clip === tour || clip === 0) light(node as string);
});

// Back to the introduction once the visitor has moved on.
new IntersectionObserver(([e]) => {
  if (e.isIntersecting || panel.classList.contains('gone')) return;
  finish?.();
  panel.classList.add('gone');
  note.hidden = true;
  about.classList.remove('gone');
  light();
  button.textContent = 'Run a question';
  setPose('rag', scrollY > root.offsetTop ? 1 : 0);
}).observe(root);
