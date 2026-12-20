// Section 1: the hero machine. Geometry from the approved preview 01-hero.png.
import { World, C, V, THREE, seat, ride as rideOn, hop, drop } from './kit.mjs';

const R = 0.46; // marble radius

export function hero() {
  const W = new World();
  const hx = [];
  for (let i = 0; i <= 44; i++) { const a = (i / 44) * Math.PI * 2 * 2.6 + 0.9; hx.push([Math.cos(a) * 3.1, 9.6 - i * 0.135, Math.sin(a) * 3.1]); }
  W.add(new THREE.CylinderGeometry(0.55, 0.55, 10.6, 40, 60), C.white, V(0, 5.3, 0));
  W.lathe([[0, 0.5], [0.6, 0.5], [1.5, 0.22], [1.6, 0]], C.white, V(0, 0, 0));
  W.add(new THREE.SphereGeometry(0.95, 48, 32), C.green, V(0, 11.1, 0));
  const helix = W.track(hx, C.cobalt, { ro: 0.6, ri: 0.48 });
  for (let i = 2; i < 44; i += 5) { const e = V(...hx[i]); e.y -= 0.55; e.x *= 0.955; e.z *= 0.955; W.rod(V(0, e.y, 0), e, 0.09, C.white); }
  const e = hx[44], d = hx[43];
  const runway = W.track([e, [e[0] + (e[0] - d[0]) * 3, 3.5, e[2] + (e[2] - d[2]) * 3], [-5.4, 3.1, 3.6], [-7.2, 2.7, 2.2]], C.cobalt, { ro: 0.6, ri: 0.48, pillars: [0.75], pc: C.white });
  W.puck(-8.1, 2.2, 1.6, C.white, C.green, 1.35);
  W.gate(-8.1, 2.2, 1.4, C.green, C.white, 0.95);
  const tube = W.tube([[-8.6, 3.0, 0.7], [-9.3, 5.4, -1.4], [-8.2, 9.2, -3.4], [-5, 12, -3.8], [-0.5, 13, -3.2], [3.2, 12.4, -1.2], [3.7, 10.9, 1], [2.5, 10.15, 2.2]], C.white, { r: 0.6, rings: 17 });
  const exit = W.track([[-8.2, 2.3, 2.8], [-7.6, 1.95, 4.6], [-5, 1.5, 5.8], [-1.5, 1.15, 6]], C.green, { ro: 0.6, ri: 0.48, pillars: [0.35, 0.8], pc: C.white });
  W.bowl(0.1, 0, 6.1, C.white, 1.6, 1);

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
      ride(helix, top, 1, 5.2), ride(runway, 0, 1, 1),
      hop([seat(runway, 1, R), onPuck, V(-8.18, 2.64, 2.5), seat(exit, 0.12, R)], 1.2, 'pause'),
      ride(exit, 0.12, 1, 1.5), drop(seat(exit, 1, R), intoBowl, 0.5),
    ],
    [
      { at: () => V(0.2, 0.62, 6.2), time: 12.5 },
      { at: (u) => V(0.2 + 0.39 * u, 0.62 + 0.05 * u, 6.2 - 0.12 * u), time: 0.3 },
    ],
  ];
  return { world: W, radius: R, clips: [routes], shadow: ['#8a5200', 0.47], glass: [1.75, 1.4, 1.35], floor: { x: [-14, 18], z: [-18, 10] }, sun: [-9, 16, 9], flood: C.ochre };
}
