// Section 9: the last marble lands in the bowl. Geometry from the approved preview 09.
import { World, C, V, seat, ride, hop } from './kit.mjs';

const r = 1.15;

export function end() {
  const W = new World();
  W.bowl(6.2, 0, 0, C.white, 4.2, 2.9);
  const t = W.track([[38, 13.2, -8], [28, 10.8, -6.8], [20, 8.6, -5.5], [14.5, 7.1, -4.8], [10.6, 5.8, -3.7], [8.3, 4.8, -2.3]], C.cobalt, { ro: 1.15, ri: 0.95 });
  const lip = seat(t, 1, r), home = V(6.2, 1.45, 0);
  return {
    world: W, radius: r, marble: C.ochre,
    clips: [[[ride(t, 0.45, 1, r, 1.1), hop([lip, V(7, 4.3, -1.2), V(5.4, 2, 0.9), V(5.2, 1.85, 1), V(6.6, 1.5, -0.3), home], 1.2)]]],
    anchors: {}, shadow: ['#6d0700', 0.55], glass: [1, 1, 1],
    floor: { x: [-10, 30], z: [-16, 13] }, sun: [-9, 16, 9], flood: '#D8301B',
  };
}
