// The chat. Suggested questions replay recorded answers; anything else goes to the graph in agent/graph.py.
// The marble circles the pot while the graph works, and the label names the real step.
import baked from './baked/ask.json';
import { setPose } from './progress';

type Source = { label: string; link: string };
type Event = { node?: string; note?: string; answer?: string; sources?: Source[]; error?: string };
type Saved = { steps: string[][]; answer: string; sources: Source[] };

const root = document.querySelector<HTMLElement>('[data-scene="ask"]')!;
const $ = <T extends HTMLElement>(s: string) => root.querySelector<T>(s)!;
const log = $('.ask-log'), form = $<HTMLFormElement>('.ask-form'), input = $<HTMLInputElement>('input'), label = $('.label');
const buttons = [...root.querySelectorAll<HTMLButtonElement>('.ask-chat button')];
const tidy = (q: string) => q.trim().toLowerCase().replace(/[’‘]/g, "'").replace(/\s*[?.!]*$/, '');
const saved = new Map(Object.entries(JSON.parse($('[data-saved]').textContent!) as Record<string, Saved>).map(([q, a]) => [tidy(q), a]));
const calm = matchMedia('(prefers-reduced-motion: reduce)');
const wait = (ms: number) => new Promise((r) => setTimeout(r, ms));
const make = (tag: string, text = '', cls = '') => { const e = document.createElement(tag); e.textContent = text; e.className = cls; return e; };
const earlier: string[] = [];
const PROBLEMS: Record<string, string> = {
  slow: 'That was quick! Give me a minute, then ask again.',
  enough: 'That is all I can answer for you today. For more, write to Mohamed Amine.',
  busy: 'I have used up my free answers for now. The suggested questions still work, or you can write to Mohamed Amine.',
  broken: 'Something went wrong on my side. Try again, or write to Mohamed Amine.',
};

const tall = matchMedia('(max-aspect-ratio: 1/1)'), long = input.placeholder;
const hint = () => (input.placeholder = tall.matches ? input.dataset.short! : long);
tall.addEventListener('change', hint);
hint();

// The marble: in, laps for as long as needed, then down the pot and out of the horn.
const clip = baked.clips[1], mark = Object.fromEntries(clip.marks) as Record<string, number>;
const lap = mark.fall - mark.lap;
let thinking = false, frame = 0;
function spin() {
  if (calm.matches) return;
  cancelAnimationFrame(frame);
  let t = 0, last = performance.now();
  const tick = (now: number) => {
    t += Math.min(0.05, (now - last) / 1000);
    last = now;
    if (thinking && t >= mark.fall) t -= lap;
    if (t >= clip.seconds) return setPose('ask', 1, 0);
    setPose('ask', t / clip.seconds, 1);
    frame = requestAnimationFrame(tick);
  };
  frame = requestAnimationFrame(tick);
}

async function* replay(a: Saved): AsyncGenerator<Event> {
  for (const [node, note] of a.steps) { yield { node, note: '' }; await wait(380); yield { node, note }; await wait(120); }
  yield a;
}

async function* live(question: string): AsyncGenerator<Event> {
  const res = await fetch('/api/ask', {
    method: 'POST', headers: { 'content-type': 'application/json', 'x-portfolio': '1' },
    body: JSON.stringify({ question, earlier: earlier.slice(-2) }), signal: AbortSignal.timeout(60_000),
  });
  if (!res.ok || !res.body) throw new Error(String(res.status));
  const reader = res.body.pipeThrough(new TextDecoderStream()).getReader();
  for (let text = ''; ;) {
    const { value, done } = await reader.read();
    if (done) return;
    const parts = (text + value).split('\n\n');
    text = parts.pop()!;
    for (const p of parts) if (p.startsWith('data: ')) yield JSON.parse(p.slice(6));
  }
}

// A long conversation scrolls inside its own box; smooth page scrolling must leave it alone.
const fit = () => log.toggleAttribute('data-lenis-prevent', log.scrollHeight > log.clientHeight + 1);
log.addEventListener('scroll', () => log.classList.toggle('cut', log.scrollTop > 2), { passive: true });
new ResizeObserver(fit).observe(log);
const follow = (q: HTMLElement) => { fit(); log.scrollTo({ top: Math.min(q.offsetTop - log.offsetTop, log.scrollHeight), behavior: calm.matches ? 'auto' : 'smooth' }); };

function from(sources: Source[]) {
  const p = make('p', sources.length ? 'From: ' : 'No source found, so no guess', 'ask-from');
  sources.filter((s) => /^(#|https:\/\/)/.test(s.link)).forEach((s, i) => {
    const a = make('a', s.label) as HTMLAnchorElement;
    a.href = s.link;
    p.append(i ? ', ' : '', a);
  });
  return p;
}

async function ask(question: string) {
  if (thinking || question.length < 2) return;
  thinking = true;
  buttons.forEach((b) => (b.disabled = true));
  const q = make('p', question, 'ask-q'), a = make('div', '', 'ask-a'), steps = make('ol', '', 'ask-steps');
  steps.ariaHidden = 'true';
  a.append(steps);
  log.append(q, a);
  follow(q);
  spin();
  const started = performance.now();
  let end: Event = { error: 'broken' };
  try {
    const known = saved.get(tidy(question));
    for await (const e of known ? replay(known) : live(question)) {
      if (!e.node) { end = e; continue; }
      label.textContent = e.node;
      label.classList.add('on');
      if (e.note) steps.lastElementChild?.append(make('span', e.note));
      else { const li = make('li'); li.append(make('b', e.node)); steps.append(li); }
      follow(q);
    }
  } catch { /* shown below as "broken" */ }
  await wait(Math.max(0, 500 - (performance.now() - started)));
  thinking = false;
  label.classList.remove('on');
  if (end.answer) {
    a.replaceChildren(make('p', end.answer), from(end.sources ?? []));
    earlier.push(question);
  } else {
    const mail = make('a', 'Contact') as HTMLAnchorElement, p = make('p', '', 'ask-from');
    mail.href = '#contact';
    p.append(mail);
    a.replaceChildren(make('p', PROBLEMS[end.error!] ?? PROBLEMS.broken), p);
  }
  buttons.forEach((b) => (b.disabled = false));
  follow(q);
}

form.addEventListener('submit', (e) => {
  e.preventDefault();
  const question = input.value.trim();
  if (thinking || question.length < 2) return;
  input.value = '';
  void ask(question);
});
$('.ask-chips').addEventListener('click', (e) => { if (e.target instanceof HTMLButtonElement) void ask(e.target.textContent!); });
