// Section 4: the MoneyPersona graph. Geometry from the approved preview 04.
// Seven bowls, one per rule in classifyPersonaLogic.py. The marble tries some, then settles in one.
import { FLOOD, SHADOW, World, C, V, THREE, seat, ride, hop, lift, land } from './kit.mjs';

const r = 0.31;

export function money() {
  const W = new World();
  const F = [-9.5, 6.2, -1], cl = [-2.6, 4.4, -2.6], en = [2.6, 3.4, -2.2], na = [7, 2.2, 0.2], vi = [11, 0.9, 1.6], co = [-3.2, 3.8, 3.2];
  W.puck(...F, C.main, C.steel); W.chunks(F[0], F[1], F[2] - 0.2, C.brass, C.porcelain, 5);
  W.puck(...cl, C.brass, C.main, 1.9);
  const spot = (i) => { const a = (i / 7) * 6.283 + 0.3; return [cl[0] + Math.cos(a) * 1.3, cl[2] + Math.sin(a) * 1.3]; };
  for (let i = 0; i < 7; i++) { const [x, z] = spot(i); W.bowl(x, cl[1] - 0.02, z, [C.steel, C.main, C.porcelain][i % 3], 0.46, 0.4); }
  W.puck(...co, C.mist, C.main); W.add(new THREE.IcosahedronGeometry(0.72, 0), C.porcelain, V(co[0], co[1] + 0.62, co[2]));
  W.puck(...en, C.main, C.steel); W.twist(en[0], en[1], en[2] - 0.2, C.brass, 1.5);
  W.puck(...na, C.brass, C.main); W.horn(na[0], na[1], na[2] - 0.2, C.steel, C.porcelain, -0.3);
  W.puck(...vi, C.main, C.steel, 1.3);
  [[0.7, C.porcelain], [1.25, C.brass], [1.8, C.rust]].forEach(([h, color], i) => W.add(new THREE.CylinderGeometry(0.24, 0.24, h, 40, 8), color, V(vi[0] - 0.65 + i * 0.65, vi[1] + h / 2, vi[2] - 0.1)));
  const track = (pts, pillars = [0.5]) => W.track(pts, C.steel, { pillars });
  const fc = track([[F[0] + 0.95, F[1] + 0.45, F[2] - 0.2], [-6.8, 5.6, -1.7], [cl[0] - 1.85, cl[1] + 0.4, cl[2] + 0.2]]);
  track([[F[0] + 0.7, F[1] + 0.45, F[2] + 0.8], [-7.3, 5.5, 1.6], [-5.5, 4.6, 2.9], [co[0] - 0.95, co[1] + 0.47, co[2]]], [0.55]);
  const ce = track([[cl[0] + 1.8, cl[1] + 0.44, cl[2]], [0.4, 4.1, -2.2], [en[0] - 0.95, en[1] + 0.47, en[2]]]);
  const eg = track([[en[0] + 0.95, en[1] + 0.45, en[2] + 0.1], [4.8, 3, -1.4], [na[0] - 1, na[1] + 0.47, na[2] - 0.5]]);
  track([[co[0] + 0.95, co[1] + 0.45, co[2]], [0.6, 3.5, 3.4], [4, 2.9, 2.2], [na[0] - 1, na[1] + 0.47, na[2] + 0.6]], [0.3, 0.7]);
  const gv = track([[na[0] + 0.95, na[1] + 0.45, na[2] + 0.2], [9, 1.8, 1], [vi[0] - 1.1, vi[1] + 0.47, vi[2]]]);

  const bowl = (i) => { const [x, z] = spot(i); return V(x, cl[1] + 0.5, z); };
  const jump = (a, b, up, time, more) => ({ at: (u) => a.clone().lerp(b, u).setY(a.y + (b.y - a.y) * u + 4 * up * u * (1 - u)), time, ...more });
  const front = (p, z = 0.92) => V(p[0], p[1] + r + 0.01, p[2] + z);
  const bend = (a, m, b, node) => ({ at: (u) => a.clone().multiplyScalar((1 - u) ** 2).addScaledVector(m, 2 * u * (1 - u)).addScaledVector(b, u * u), time: 1.1, ease: 'dwell', node });
  const on = (cv, speed = 6) => ride(cv, 0, 1, r, cv.getLength() / speed);
  const start = V(F[0] + 0.5, F[1] + r + 0.01, F[2] + 0.75), end = V(vi[0] - 0.2, vi[1] + r + 0.01, vi[2] + 0.75);
  const IN = start.clone().add(V(-0.9, 3, 0.6)), OUT = end.clone().add(V(0.7, 2.6, 0.6));
  const route = [
    { ...bend(start, start, seat(fc, 0, r), 'FetchFeatures'), time: 0.9 }, on(fc),
    jump(seat(fc, 1, r), bowl(3), 0.35, 0.35, { node: 'ClassifyPersona' }),
    jump(bowl(3), bowl(2), 0.75, 0.5), jump(bowl(2), bowl(1), 0.75, 0.5),
    { at: () => bowl(1), time: 1, rest: true },
    jump(bowl(1), seat(ce, 0, r), 1, 0.6), on(ce),
    bend(seat(ce, 1, r), front(en), seat(eg, 0, r), 'EnrichContext'), on(eg),
    bend(seat(eg, 1, r), front(na), seat(gv, 0, r), 'GenerateNarrative'), on(gv),
    { ...hop([seat(gv, 1, r), V(vi[0] - 0.75, end.y + 0.12, vi[2] + 0.45), end], 0.5), node: 'GenerateVisualSpec' }, { at: () => end, time: 0.6 },
  ];

  return {
    world: W, radius: r, clips: [[route], [land(IN, start)], [lift(end, OUT)]], // 1 and 2: from the last project, to the next
    hand: { in: IN, out: OUT },
    anchors: {
      FetchFeatures: [F[0] + 0.1, F[1] + 2.1, F[2] - 0.2], ClassifyPersona: [cl[0] + 0.3, cl[1] + 1.9, cl[2] - 1.6], ColdStartPersona: [co[0], co[1] - 0.95, co[2] + 1.2],
      EnrichContext: [en[0] + 0.1, en[1] + 2.35, en[2] - 0.2], GenerateNarrative: [na[0], na[1] - 0.9, na[2] + 1.25], GenerateVisualSpec: [vi[0] - 0.6, -0.5, vi[2] + 1.6],
    },
    tallAnchors: { ClassifyPersona: [cl[0] + 1, cl[1] + 1.9, cl[2] - 2], ColdStartPersona: [co[0], co[1] - 1.5, co[2]], EnrichContext: [en[0] + 0.5, en[1] + 2.1, en[2] - 1.6], GenerateNarrative: [na[0], na[1] - 1.5, na[2] + 1.6], GenerateVisualSpec: [vi[0], -0.9, vi[2] + 0.4] },
    shadow: SHADOW.dark, glass: [1, 1, 1],
    floor: { x: [-18, 20], z: [-17, 14] }, sun: [-9, 16, 9], flood: FLOOD.night,
  };
}
