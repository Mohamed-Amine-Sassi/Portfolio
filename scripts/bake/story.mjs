// Section 7: the timeline track, one level per milestone in content/timeline/timeline.yaml. From the approved preview 07.
import { readFileSync } from 'node:fs';
import { parse } from 'yaml';
import { FLOOD, SHADOW, World, LIGHT, V, seat, ride, hop } from './kit.mjs';

const r = 0.42;

export function story() {
  const { milestones } = parse(readFileSync(new URL('../../content/timeline/timeline.yaml', import.meta.url), 'utf8'));
  const W = new World(), L = milestones.length, A = 0.8, B = 10.2;
  const gap = 11 / (L - 1), k = gap / 2.75; // the track keeps its height, levels get closer
  const level = (i) => [13.2 - i * gap, -4 + (i * 6) / (L - 1)];
  const pts = [], starts = [];
  for (let i = 0; i < L; i++) {
    const [y, z] = level(i), a = i % 2 ? B : A, b = i % 2 ? A : B, d = Math.sign(b - a);
    starts.push(V(a, y, z));
    pts.push([a, y, z], [(a + b) / 2, y - 0.42 * k, z], [b, y - 0.84 * k, z]);
    if (i < L - 1) pts.push([b + d * 1.25, y - 1.6 * k, z + 0.7]);
  }
  const t = W.track(pts, LIGHT.main, { ro: 0.5, ri: 0.39 });
  for (let i = 0; i < L; i++) {
    const [y, z] = level(i);
    if (i < L - 1) W.pillar(i % 2 ? A - 1.25 : B + 1.25, y - 2.42 * k + (k < 1 ? 0.3 * (1 - k) : 0), z + 0.7, i % 2 ? LIGHT.brass : LIGHT.main, 0.13);
    else { W.pillar(A + 0.1, y - 0.5, z, LIGHT.main, 0.13); W.pillar(B - 0.5, y - 1.25, z, LIGHT.main, 0.13); }
  }
  W.bowl(11.7, 0, 2.1, LIGHT.brass, 1.35, 0.95);
  const at = starts.map((p) => { let best = 0, d = Infinity; for (let i = 0; i <= 3000; i++) { const q = t.getPointAt(i / 3000).distanceTo(p); if (q < d) { d = q; best = i / 3000; } } return best; });
  const route = [];
  at.forEach((a, i) => route.push({ ...ride(t, a || 0.012, at[i + 1] ?? 0.985, r, 2), node: String(i) }));
  const edge = seat(t, 0.985, r), home = V(11.7, 0.66, 2.1);
  route.push({ at: () => edge, time: 0.6, rest: true }, hop([edge, V(11.2, 1.75, 2), V(11.95, 0.72, 2.15), home], 0.7), { at: () => home, time: 0.5 });
  return {
    world: W, radius: r, clips: [[route]],
    anchors: Object.fromEntries(milestones.map((_, i) => { const [y, z] = level(i); return [i, [A + 0.15, y + 0.72, z]]; })),
    shadow: SHADOW.light, glass: [1, 1, 1],
    floor: { x: [-14, 32], z: [-19, 15] }, sun: [-9, 16, 9], flood: FLOOD.ivory,
  };
}
