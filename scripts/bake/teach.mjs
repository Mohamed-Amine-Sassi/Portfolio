// Section 6: the course as a staircase, one step per topic in content/teaching/course.yaml. From the approved preview 06.
import { readFileSync } from 'node:fs';
import { parse } from 'yaml';
import { FLOOD, SHADOW, World, C, V, THREE } from './kit.mjs';

const r = 0.68;

export function teach() {
  const { topics } = parse(readFileSync(new URL('../../content/teaching/course.yaml', import.meta.url), 'utf8'));
  const W = new World(), n = topics.length, R = Math.min(1.75, 7.4 / n);
  // The staircase keeps its size and gets finer steps as topics are added.
  const step = topics.map((_, i) => { const k = (i * 3) / Math.max(1, n - 1); return [-1.4 + k * 4.3, 1.5 + k * 1.3, -3.2 - k * 0.8]; });
  const shapes = {
    horn: ([x, y, z]) => W.horn(x + 0.55, y, z - 0.5, C.brass, C.main, -0.3),
    books: ([x, y, z]) => W.chunks(x, y, z, C.brass, C.main, 7),
    chain: ([x, y, z]) => { for (let i = 0; i < 4; i++) W.add(new THREE.TorusGeometry(0.48, 0.15, 20, 48), [C.brass, C.main][i % 2], V(x, y + 0.62 + i * 0.62, z), [0, i % 2 ? Math.PI / 2 + 0.5 : 0.5, 0]); },
    graph: ([x, y, z]) => {
      const q = [[-0.95, 0.45, 0.3], [0, 1.35, 0], [0.95, 0.5, 0.35], [0.75, 2.2, -0.2], [-0.7, 2.35, 0]].map((o) => V(x + o[0], y + o[1], z + o[2]));
      q.forEach((p, i) => W.add(new THREE.SphereGeometry(i === 1 ? 0.42 : 0.33, 32, 24), [C.brass, C.rust, C.brass, C.main, C.main][i], p));
      for (const [i, j] of [[0, 1], [1, 2], [1, 3], [1, 4], [3, 4]]) W.rod(q[i], q[j], 0.07, C.porcelain, 16);
    },
    twist: ([x, y, z]) => W.twist(x, y, z, C.brass, 1.7),
  };
  step.forEach((p, i) => { W.puck(...p, C.porcelain, i % 2 ? C.mist : C.brass, R); shapes[topics[i].shape ?? 'twist'](p); });
  // The students.
  const cs = [C.brass, C.porcelain, C.mist, C.main, C.brass, C.mist, C.porcelain];
  let s = 0;
  for (let j = 0; j < 3; j++) {
    const D = 7 + j * 2.3, k = 5 + j;
    for (let i = 0; i < k; i++) {
      const a = 0.62 + (i / (k - 1)) * 1.72, x = 5.2 + Math.cos(a) * D * 1.12, z = -3.6 + Math.sin(a) * D;
      W.puck(x, 0.62, z, C.porcelain, C.steel, 0.72);
      W.add(new THREE.SphereGeometry(0.5, 32, 24), cs[(s++ * 3) % 7], V(x, 1.12, z));
    }
  }
  // The marble takes the course: it climbs one step per topic.
  const stand = step.map(([x, y, z], i) => (i ? V(x - 0.25, y + r, z + Math.min(1.12, R - 0.5)) : V(x - 0.65, y + r, z + 0.6)));
  const route = [];
  stand.forEach((p, i) => {
    route.push({ at: () => p, time: i && i < n - 1 ? 0.7 : 0.5, node: topics[i].name });
    const q = stand[i + 1];
    if (q) route.push({ at: (u) => p.clone().lerp(q, u).setY(p.y + (q.y - p.y) * u + 4 * 1.5 * u * (1 - u)), time: 1 });
  });
  return {
    world: W, radius: r, clips: [[route]],
    anchors: Object.fromEntries(step.map(([x, y, z], i) => [topics[i].name, [x, y - 0.95, z + 1.8]])),
    shadow: SHADOW.dark, glass: [1, 1, 1],
    floor: { x: [-15, 28], z: [-21, 17] }, sun: [-9, 16, 9], flood: FLOOD.night,
  };
}
