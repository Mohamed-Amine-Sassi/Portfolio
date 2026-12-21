// Section 3: Gig Scanner's human_review gate, a close-up. Geometry from the approved preview 03.
// Three drafts wait. Each decision is a clip: approve lifts the gate, discard tips the marble off the track.
import { FLOOD, SHADOW, World, LIGHT, V, THREE, seat } from './kit.mjs';

const r = 0.7;
const smooth = (a, b, t) => { const u = Math.min(1, Math.max(0, (t - a) / (b - a))); return u * u * (3 - 2 * u); };
const ramp = (a, b, t) => Math.min(1, Math.max(0, (t - a) / (b - a)));
const AWAY = V(0, -60, 0);

export function gig() {
  const W = new World();
  const base = [[-17, 5.9, -7], [-10.5, 4.9, -3.4], [-5.4, 4.1, -0.6], [0, 3.35, 0.9], [5.4, 2.65, 1.2], [9.6, 2, 1]];
  // The approved track, continued to the left so very wide screens never see where it starts.
  const pts = [[-36, 8.9, -17.8], [-23.5, 6.9, -10.6], ...base];
  const design = W.curve(base), full = W.curve(pts);
  full.arcLengthDivisions = 1200;
  const find = (t) => {
    const p = design.getPointAt(t);
    let best = 0, d = Infinity;
    for (let i = 0; i <= 4000; i++) { const q = full.getPointAt(i / 4000).distanceTo(p); if (q < d) { d = q; best = i / 4000; } }
    return best;
  };
  const cv = W.track(pts, LIGHT.main, { ro: 0.95, ri: 0.78, pillars: [0.2, 0.4, 0.9].map(find), pc: LIGHT.brass, step: 0.2 });
  const gateAt = find(0.665), p = cv.getPointAt(gateAt), tg = cv.getTangentAt(gateAt), ry = Math.atan2(-tg.z, tg.x);
  const frame = new THREE.Object3D();
  frame.position.copy(p);
  frame.rotation.y = ry;
  frame.updateMatrixWorld(true);
  const put = (geo, color, pos, rot = [0, 0, 0], mover) => {
    const local = new THREE.Matrix4().makeRotationFromEuler(new THREE.Euler(...rot)).setPosition(...pos);
    W.put(geo, color, (o) => frame.matrixWorld.clone().multiply(local).decompose(o.position, o.quaternion, o.scale), mover);
  };
  for (const s of [-1, 1]) put(new THREE.CapsuleGeometry(0.24, 6.2, 8, 28, 20), LIGHT.brass, [0, -0.2, s * 1.45]);
  put(new THREE.CapsuleGeometry(0.3, 2.9, 8, 28, 10), LIGHT.brass, [0, 3.05, 0], [Math.PI / 2, 0, 0]);
  const stop = W.mover();
  put(new THREE.CylinderGeometry(1.02, 1.02, 0.2, 56), LIGHT.rust, [0, 0.42, 0], [0, 0, Math.PI / 2], stop);
  put(new THREE.CylinderGeometry(0.09, 0.09, 2.2, 16, 8), LIGHT.porcelain, [0, 2.1, 0], [0, 0, 0], stop);

  W.puck(11, 1.35, 0.9, LIGHT.brass, LIGHT.porcelain, 1.9);
  const letter = W.mover(), tilt = [-0.25, -0.35, 0];
  const at = (pos) => (o) => { o.position.set(...pos); o.rotation.set(...tilt); };
  W.put(new THREE.BoxGeometry(2.1, 1.35, 0.14, 10, 8, 1), LIGHT.porcelain, at([11, 2.1, 0.6]), letter);
  const sh = new THREE.Shape();
  sh.moveTo(-1.05, 0.68); sh.lineTo(1.05, 0.68); sh.lineTo(0, -0.18); sh.closePath();
  W.put(new THREE.ExtrudeGeometry(sh, { depth: 0.07, bevelEnabled: true, bevelSize: 0.02, bevelThickness: 0.02 }), LIGHT.main, at([10.98, 2.12, 0.68]), letter);

  const slot = [0.6, 0.515, 0.43].map(find);
  const on = (t) => seat(cv, t, r);
  const timed = (T, f) => [{ at: (u) => f(u * T), time: T }];
  const behind = V(11.1, 2.06, -0.6), end = on(1);

  const approve = (k) => {
    const T = 3.4;
    const fly = (t) => V(5 * smooth(2.1, 2.9, t) ** 2, 15 * smooth(2.1, 2.9, t) ** 1.6, -2 * smooth(2.1, 2.9, t));
    const balls = [0, 1, 2].map((b) => timed(T, (t) => {
      if (b < k) return AWAY;
      if (b > k) return on(slot[b - k] + (slot[b - k - 1] - slot[b - k]) * smooth(1.0, 1.75, t));
      if (t >= 2.95) return AWAY;
      if (t < 1.55) return on(slot[0] + (1 - slot[0]) * ramp(0.25, 1.55, t) ** 1.7);
      const u = ramp(1.55, 2.05, t); // over the top, then down behind the letter
      return end.clone().lerp(behind, u).add(V(0, Math.sin(u * Math.PI) * 2.5, 0)).add(fly(t));
    }));
    const gate = timed(T, (t) => V(0, 1.55 * (smooth(0, 0.35, t) - smooth(0.85, 1.15, t)), 0));
    const mail = timed(T, (t) => { if (t < 2.95) return fly(t); const u = ramp(2.95, 3.35, t); return V(0, 12 * (1 - u * u), 0); });
    return [...balls, gate, mail];
  };
  const discard = (k) => {
    const T = 2.2, a = on(slot[0]);
    const balls = [0, 1, 2].map((b) => timed(T, (t) => {
      if (b < k) return AWAY;
      if (b > k) return on(slot[b - k] + (slot[b - k - 1] - slot[b - k]) * smooth(0.75, 1.5, t));
      if (t >= 2.15) return AWAY;
      const air = ramp(0.05, 0.85, t), roll = ramp(0.85, 2.15, t);
      const y = roll > 0 ? r + Math.abs(Math.sin(roll * Math.PI * 2)) * 0.5 * (1 - roll) ** 2 : a.y + 4.4 * air - (a.y + 4.4 - r) * air * air;
      return V(a.x - 0.5 * air - 1.2 * roll, y, a.z + 3.6 * air + 11 * roll);
    }));
    const still = timed(T, () => V(0, 0, 0));
    return [...balls, still, still];
  };
  const enter = [...slot.map((s, b) => timed(1, (t) => on(s - 0.2 * (1 - t) * (1 + b * 0.12)))), timed(1, () => V(0, 0, 0)), timed(1, () => V(0, 0, 0))];

  return {
    world: W, radius: r, balls: 3,
    // 0: the drafts roll in. Then approve and discard for the first, second and third draft.
    clips: [enter, ...[0, 1, 2].flatMap((k) => [approve(k), discard(k)])],
    anchors: { draft_pitch: [-10.3, 6.7, -3.4], human_review: [p.x - 0.4, p.y + 4.0, p.z], send_email: [11, 3.55, 0.6] },
    tallAnchors: { draft_pitch: [-5.2, 1.9, 0.8] },
    shadow: SHADOW.light, glass: [1, 1, 1],
    floor: { x: [-32, 24], z: [-20, 15] }, sun: [-9, 16, 9], flood: FLOOD.ivory,
  };
}
