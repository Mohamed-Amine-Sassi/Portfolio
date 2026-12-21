// Section 1: the hero machine, a portrait: study on the tower, build at the gate, teach at the end. From preview 12-hero-v2.png.
import { RoundedBoxGeometry } from 'three/addons/geometries/RoundedBoxGeometry.js';
import { inBowl } from '../../src/stage/cameras.ts';
import { FLOOD, SHADOW, World, C, V, THREE, seat, ride as rideOn, hop, drop } from './kit.mjs';

const { radius: R, at: BOWL } = inBowl;
// How the painting is divided, top to bottom: the tower's tiles, then the plaque. Same numbers in scripts/paint.mjs.
const TILES = 1152 / 1408, PLAQUE = 201 / 1408;

export function hero() {
  const W = new World();
  const hx = [];
  for (let i = 0; i <= 44; i++) { const a = (i / 44) * Math.PI * 2 * 2.6 + 0.9; hx.push([Math.cos(a) * 3.1, 9.6 - i * 0.135, Math.sin(a) * 3.1]); }
  // The tower wears painted tiles, like the pottery of Nabeul. The painting is made by scripts/paint.mjs.
  W.paint(new THREE.CylinderGeometry(0.8, 0.8, 10.6, 48, 60, true), [0, 0, 1, TILES], V(0, 5.3, 0));
  W.lathe([[0, 0.6], [0.85, 0.6], [1.8, 0.26], [1.95, 0]], C.porcelain, V(0, 0, 0));
  W.lathe([[0, 0], [1.5, 0], [1.62, 0.1], [1.62, 0.22], [1.5, 0.32], [0, 0.32]], C.porcelain, V(0, 10.55, 0));
  // Study: three books and a graduation cap.
  const place = (m) => (geo, color, p, r = [0, 0, 0]) => W.put(geo, color, (o) => m.clone().multiply(new THREE.Matrix4().makeRotationFromEuler(new THREE.Euler(...r)).setPosition(...p)).decompose(o.position, o.quaternion, o.scale));
  const at = (y, r) => new THREE.Matrix4().makeRotationFromEuler(new THREE.Euler(...r)).setPosition(0, y, 0);
  let y = 10.87;
  for (const [cover, pages, l, t, turn] of [[C.steel, '#fffef6', 2.3, 0.42, 0.25], [C.porcelain, C.brass, 2.1, 0.34, -0.12], [C.rust, '#fffef6', 1.9, 0.4, 0.4]]) {
    const part = place(at(y, [0, turn, 0])), w = l * 0.72;
    part(new RoundedBoxGeometry(l, 0.07, w, 3, 0.03), cover, [0, 0.035, 0]);
    part(new RoundedBoxGeometry(l, 0.07, w, 3, 0.03), cover, [0, t - 0.035, 0]);
    part(new RoundedBoxGeometry(0.09, t, w, 3, 0.04), cover, [-l / 2 + 0.045, t / 2, 0]);
    part(new THREE.BoxGeometry(l - 0.16, t - 0.12, w - 0.14, 8, 2, 6), pages, [-0.02, t / 2, 0]);
    y += t + 0.01;
  }
  const cap = place(at(y, [0.1, -0.3, -0.06]));
  cap(new THREE.CylinderGeometry(0.62, 0.68, 0.5, 40, 3), C.main, [0, 0.25, 0]);
  cap(new RoundedBoxGeometry(1.9, 0.1, 1.9, 6, 0.04), C.main, [0, 0.55, 0], [0, 0.75, 0]);
  cap(new THREE.SphereGeometry(0.1, 16, 12), C.brass, [0, 0.64, 0]);
  cap(new THREE.CylinderGeometry(0.035, 0.035, 1.25, 8), C.brass, [0.6, 0.63, 0.12], [0, -0.2, Math.PI / 2]);
  cap(new THREE.CylinderGeometry(0.035, 0.035, 0.6, 8), C.brass, [1.21, 0.34, 0.24]);
  cap(new THREE.ConeGeometry(0.13, 0.36, 16), C.brass, [1.21, -0.02, 0.24]);
  const helix = W.track(hx, C.main, { ro: 0.6, ri: 0.48 });
  for (let i = 2; i < 44; i += 5) { const e = V(...hx[i]); e.y -= 0.55; e.x *= 0.955; e.z *= 0.955; W.rod(V(0, e.y, 0), e, 0.09, C.porcelain); }
  const e = hx[44], d = hx[43];
  const runway = W.track([e, [e[0] + (e[0] - d[0]) * 3, 3.5, e[2] + (e[2] - d[2]) * 3], [-5.4, 3.1, 3.6], [-7.2, 2.7, 2.2]], C.main, { ro: 0.6, ri: 0.48, pillars: [0.75], pc: C.porcelain });
  W.puck(-8.1, 2.2, 1.6, C.porcelain, C.steel, 1.35);
  W.gate(-8.1, 2.2, 1.4, C.steel, C.porcelain, 0.95);
  const tube = W.tube([[-8.6, 3.0, 0.7], [-9.3, 5.4, -1.4], [-8.2, 9.2, -3.4], [-5, 12, -3.8], [-0.5, 13, -3.2], [3.2, 12.4, -1.2], [3.7, 10.9, 1], [2.5, 10.15, 2.2]], C.porcelain, { r: 0.6, rings: 17 });
  const exit = W.track([[-8.2, 2.3, 2.8], [-7.6, 1.95, 4.6], [-5, 1.5, 5.8], [-1.5, 1.15, 6]], C.steel, { ro: 0.6, ri: 0.48, pillars: [0.35, 0.8], pc: C.porcelain });
  W.bowl(0.1, 0, 6.1, C.porcelain, 1.6, 1);
  // Teach: the students.
  [[2.9, 3.2, C.main], [4.5, 2.7, C.porcelain], [6.1, 2.3, C.steel], [3.3, 5.1, C.mist], [4.9, 4.6, C.porcelain], [6.5, 4.2, C.main]].forEach(([x, z, color]) => {
    W.puck(x, 0.5, z, C.porcelain, C.steel, 0.62);
    W.add(new THREE.SphereGeometry(0.43, 32, 24), color, V(x, 0.93, z));
  });
  // The "Made in Nabeul" plaque.
  W.add(new RoundedBoxGeometry(3, 0.24, 1.23, 4, 0.07), C.porcelain, V(-5, 0.13, 8), [0, 0.22, 0]);
  W.paint(new THREE.PlaneGeometry(2.86, 1.12, 12, 5).rotateX(-Math.PI / 2), [0, 1 - PLAQUE, 1, 1], V(-5, 0.254, 8), [0, 0.22, 0]);

  // Marble routes. Each leg is [curve or points, from, to, duration].
  // First marble: down the helix, stopped at the gate, sent back up the glass loop.
  // Second marble: finishes its loop, runs the helix again, and this time it is let through to the bowl.
  const onPuck = V(-8.1, 2.66, 1.6);
  const top = 0.02;
  const ride = (cv, a, b, time, ease) => rideOn(cv, a, b, R, time, ease);
  const intoBowl = V(-0.36, 0.66, 6.15);
  const routes = [
    [
      ride(helix, 0.5, 1, 5), ride(runway, 0, 1, 1.5),
      hop([seat(runway, 1, R), onPuck, seat(tube, 0.03, R)], 1.3, 'pause'),
      ride(tube, 0.03, 0.72, 5),
    ],
    [
      ride(tube, 0.38, 1, 3), drop(seat(tube, 1, R), seat(helix, top, R), 0.4),
      { ...ride(helix, top, 1, 5.2), node: 'Study' }, ride(runway, 0, 1, 1),
      { ...hop([seat(runway, 1, R), onPuck, V(-8.18, 2.64, 2.5), seat(exit, 0.12, R)], 1.2, 'pause'), node: 'Build' },
      { ...ride(exit, 0.12, 1, 1.5), node: 'Teach' }, drop(seat(exit, 1, R), intoBowl, 0.5),
    ],
    [
      { at: () => V(...BOWL), time: 12.5 },
      { at: (u) => V(0.2 + 0.39 * u, 0.62 + 0.05 * u, 6.2 - 0.12 * u), time: 0.3 },
    ],
  ];
  return { world: W, radius: R, clips: [[routes[1], routes[0], routes[2]]], // the first route lights the labels
    anchors: { Study: [-4.7, 11, 0], Build: [-7, 4.7, 1.4], Teach: [3.1, 2.9, 1.6], Bowl: BOWL }, tallAnchors: { Teach: [1.9, 3.4, 1.6] },
    shadow: SHADOW.dark, glass: [1.1, 1.2, 1.4], floor: { x: [-14, 18], z: [-18, 10] }, sun: [-9, 16, 9], flood: FLOOD.night };
}
