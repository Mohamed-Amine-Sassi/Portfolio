// Section 8: the clay-pot robot. Geometry from the approved preview 08.
import { FLOOD, SHADOW, World, C, V, THREE, drop, hop } from './kit.mjs';

const r = 0.5;

export function ask() {
  const W = new World();
  W.lathe([[0, 0], [1.5, 0], [1.62, 0.1], [1.6, 0.25], [1.75, 0.6], [2.25, 1.5], [2.5, 2.5], [2.4, 3.5], [1.9, 4.5], [1.5, 5.1], [1.45, 5.5], [1.75, 5.9], [2.15, 6.1], [2.2, 6.2], [2.1, 6.24], [1.65, 6], [1.3, 5.6], [1.3, 5.1]].flatMap((a, i, A) => {
    if (i < 4 || i >= A.length - 1) return [a];
    const n = A[i + 1], p = A[i - 1], m = A[i + 2] || n;
    return Array.from({ length: 8 }, (_, k) => { const t = k / 8, f = (j) => 0.5 * (2 * a[j] + (n[j] - p[j]) * t + (2 * p[j] - 5 * a[j] + 4 * n[j] - m[j]) * t * t + (-p[j] + 3 * a[j] - 3 * n[j] + m[j]) * t * t * t); return [f(0), f(1)]; });
  }), C.brass, V(0, 0, 0), 96);
  for (const [y, R, c] of [[0.95, 1.95, C.steel], [1.3, 2.15, C.porcelain], [4.75, 1.75, C.steel], [5.08, 1.52, C.porcelain]]) W.add(new THREE.TorusGeometry(R, 0.11, 16, 96), c, V(0, y, 0), [Math.PI / 2, 0, 0]);
  for (const q of [-1, 1]) {
    const a = 0.32 + q * 0.36, d = V(Math.sin(a), 0, Math.cos(a)).multiplyScalar(2.12).setY(3.35);
    W.add(new THREE.SphereGeometry(0.6, 48, 36), C.porcelain, d);
    W.add(new THREE.SphereGeometry(0.32, 40, 30), C.ink, d.clone().addScaledVector(V(Math.sin(a + 0.16), 0.06, Math.cos(a + 0.16)), 0.38));
  }
  const horn = V(1.75, 2.25, 1.25), out = V(0.86, 0.2, 0.46).normalize();
  const wall = (o, up) => Array.from({ length: 41 }, (_, i) => { const t = i / 40; return [o + 1.05 * t ** 3, t * 2 + up]; });
  const tilt = new THREE.Euler().setFromQuaternion(new THREE.Quaternion().setFromUnitVectors(V(0, 1, 0), out));
  W.lathe([...wall(0.26, 0), ...wall(0.16, 0.03).reverse()], C.rust, horn, 56, [tilt.x, tilt.y, tilt.z]);
  W.chunks(-3.5, 0, 0.2, C.porcelain, C.steel, 5);
  W.chunks(-3.9, 0, -2, C.mist, C.porcelain, 3);

  const home = V(0, 6.95, 0);
  // A lap of the funnel. The page repeats it for as long as the graph is thinking.
  const lap = (a, R = 1.34, y = 6.39) => V(Math.sin(a) * R, y, Math.cos(a) * R);
  const smooth = (u) => u * u * (3 - 2 * u);
  const from = (k) => horn.clone().addScaledVector(out, k);
  return {
    world: W, radius: r,
    clips: [
      [[drop(V(0, 14, 0), home, 1), hop([home, V(0, 7.7, 0), home], 0.5)]],
      [[
        { at: (u) => home.clone().lerp(lap(-1 + u), smooth(u)), time: 0.4, node: 'in' },
        { at: (u) => lap(u * Math.PI * 2), time: 1.1, node: 'lap' },
        { at: (u) => lap(u * Math.PI * 1.5, 1.34 * (1 - smooth(Math.min(1, u * 1.15))), 6.39 - 3.4 * u * u), time: 0.7, node: 'fall' },
        { ...hop([from(1.55), from(3.2).add(V(0, 0.6, 0)), V(4, 6.4, 1.8), V(2, 8.3, 0.8), V(0.4, 8.1, 0.1), home], 1.2), node: 'out' },
        { at: () => home, time: 0.1 },
      ]],
    ],
    anchors: { step: [0, 8.25, 0] }, tallAnchors: { step: [4.7, 6.95, 0] },
    shadow: SHADOW.dark, glass: [1, 1, 1],
    floor: { x: [-13, 26], z: [-15, 13] }, sun: [-9, 16, 9], flood: FLOOD.deep,
  };
}
