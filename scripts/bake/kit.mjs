// Ceramic parts kit, ported from mockup-source/engine.js. Runs offline in Node only.
// Every part is added to one static mesh; light is then baked per vertex by bake.mjs.
import * as THREE from 'three';
import { RoundedBoxGeometry } from 'three/addons/geometries/RoundedBoxGeometry.js';
import { mergeVertices } from 'three/addons/utils/BufferGeometryUtils.js';

export { THREE };
// Midnight and brass. C is for machines on a dark section, LIGHT for machines on an ivory one.
export const C = { main: '#E9E2D2', brass: '#C79A4B', steel: '#5D7196', porcelain: '#F3EEE2', rust: '#8A3B32', ink: '#121A2C', mist: '#8EA3C4' };
export const LIGHT = { ...C, main: '#2F4270' };
export const FLOOD = { night: '#121A2C', deep: '#0D1322', ivory: '#EFE8DA' }; // same as in src/styles/base.css
export const SHADOW = { dark: ['#04070E', 0.55], light: ['#3A2F1C', 0.36] };
export const V = (x, y, z) => new THREE.Vector3(x, y, z);

/** Flip a (near-)closed geometry if its faces point inwards. */
function orientOutward(g) {
  g.computeBoundingBox();
  const b = g.boundingBox;
  const o = V((b.min.x + b.max.x) / 2, b.min.y, (b.min.z + b.max.z) / 2);
  const P = g.attributes.position, I = g.index.array;
  const a = V(0, 0, 0), c = V(0, 0, 0), d = V(0, 0, 0);
  let vol = 0;
  for (let i = 0; i < I.length; i += 3) {
    a.fromBufferAttribute(P, I[i]).sub(o);
    c.fromBufferAttribute(P, I[i + 1]).sub(o);
    d.fromBufferAttribute(P, I[i + 2]).sub(o);
    vol += a.dot(c.cross(d));
  }
  if (vol < 0) for (let i = 0; i < I.length; i += 3) [I[i + 1], I[i + 2]] = [I[i + 2], I[i + 1]];
  // Shading normals must agree with the winding.
  const N = g.attributes.normal;
  const sum = new Float32Array(P.count * 3);
  for (let i = 0; i < I.length; i += 3) {
    a.fromBufferAttribute(P, I[i]);
    c.fromBufferAttribute(P, I[i + 1]).sub(a);
    d.fromBufferAttribute(P, I[i + 2]).sub(a);
    c.cross(d);
    for (let k = 0; k < 3; k++) { const v = I[i + k] * 3; sum[v] += c.x; sum[v + 1] += c.y; sum[v + 2] += c.z; }
  }
  for (let i = 0; i < P.count; i++) {
    if (sum[i * 3] * N.getX(i) + sum[i * 3 + 1] * N.getY(i) + sum[i * 3 + 2] * N.getZ(i) < 0) N.setXYZ(i, -N.getX(i), -N.getY(i), -N.getZ(i));
  }
  return g;
}

export class World {
  solids = []; // {geometry, color}
  glass = [];
  painted = []; // {geometry, color}, textured with public/scenes/<name>-paint.webp
  movers = []; // parts that slide as one piece; their offset comes from the clip
  mover() { const m = []; this.movers.push(m); return m; }

  add(geometry, color, p, r) {
    const o = new THREE.Object3D();
    if (p) o.position.copy(p);
    if (r) o.rotation.set(...r);
    return this.#push(this.solids, geometry, color, o);
  }
  #push(list, geometry, color, o) {
    o.updateMatrixWorld(true);
    let g = geometry.index ? geometry.clone() : mergeVertices(geometry.clone());
    for (const k of Object.keys(g.attributes)) if (k !== 'position' && k !== 'normal') g.deleteAttribute(k);
    g = mergeVertices(g, 1e-5);
    if (list !== this.glass) orientOutward(g);
    list.push({ geometry: g.applyMatrix4(o.matrixWorld), color });
    return o;
  }
  /** Add a part that shows a piece of the scene's painting: [x0, y0, x1, y1] from the top left, 0 to 1. */
  paint(geometry, [x0, y0, x1, y1], p, r) {
    const o = new THREE.Object3D();
    if (p) o.position.copy(p);
    if (r) o.rotation.set(...r);
    o.updateMatrixWorld(true);
    const g = geometry.clone(), uv = g.attributes.uv;
    for (let i = 0; i < uv.count; i++) uv.setXY(i, x0 + (x1 - x0) * uv.getX(i), 1 - y1 + (y1 - y0) * uv.getY(i));
    this.painted.push({ geometry: g.applyMatrix4(o.matrixWorld), color: '#ffffff' });
  }
  /** Add a part whose transform is computed by `place(object3d)`. */
  put(geometry, color, place, list = this.solids) {
    const o = new THREE.Object3D();
    place(o);
    return this.#push(list, geometry, color, o);
  }
  rod(a, b, r, color, seg = 12) {
    const d = b.clone().sub(a);
    this.put(new THREE.CylinderGeometry(r, r, d.length(), seg, Math.max(1, Math.ceil(d.length() / 0.4))), color, (o) => {
      o.position.copy(a).addScaledVector(d, 0.5);
      o.quaternion.setFromUnitVectors(V(0, 1, 0), d.clone().normalize());
    });
  }

  curve(pts) { return new THREE.CatmullRomCurve3(pts.map((p) => V(...p)), false, 'centripetal'); }

  track(pts, color, { ro = 0.46, ri = 0.36, pillars = [], pc, step = 0.16 } = {}) {
    const cv = this.curve(pts);
    cv.arcLengthDivisions = 1200;
    const N = Math.ceil(cv.getLength() / step), K = 10, prof = [];
    for (let i = 0; i <= K; i++) { const a = Math.PI + (Math.PI * i) / K; prof.push([Math.cos(a) * ro, Math.sin(a) * ro]); }
    for (let i = K; i >= 0; i--) { const a = Math.PI + (Math.PI * i) / K; prof.push([Math.cos(a) * ri, Math.sin(a) * ri]); }
    const M = prof.length, pos = [], idx = [], up = V(0, 1, 0);
    for (let i = 0; i <= N; i++) {
      const p = cv.getPointAt(i / N), t = cv.getTangentAt(i / N);
      const sd = t.clone().cross(up).normalize(), n = sd.clone().cross(t).normalize();
      for (const [a, b] of prof) pos.push(p.x + sd.x * a + n.x * b, p.y + sd.y * a + n.y * b, p.z + sd.z * a + n.z * b);
    }
    for (let i = 0; i < N; i++) for (let j = 0; j < M; j++) {
      const a = i * M + j, b = i * M + ((j + 1) % M), d = a + M, e = b + M;
      idx.push(a, d, b, b, d, e);
    }
    for (const o of [0, N * M]) for (let j = 0; j < K; j++) {
      const a = o + j, b = o + j + 1, d = o + M - 1 - j, e = o + M - 2 - j;
      if (o) idx.push(a, d, b, b, d, e); else idx.push(a, b, d, b, e, d);
    }
    let g = new THREE.BufferGeometry();
    g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3));
    g.setIndex(idx);
    g = g.toNonIndexed();
    g.computeVertexNormals();
    // Smooth across the surface but keep the rims crisp.
    const P = g.attributes.position, Q = g.attributes.normal, key = new Map(), ks = [];
    for (let i = 0; i < P.count; i++) {
      const k = `${P.getX(i).toFixed(3)},${P.getY(i).toFixed(3)},${P.getZ(i).toFixed(3)}`;
      ks.push(k);
      if (!key.has(k)) key.set(k, []);
      key.get(k).push(V(Q.getX(i), Q.getY(i), Q.getZ(i)));
    }
    for (let i = 0; i < P.count; i++) {
      const n = V(Q.getX(i), Q.getY(i), Q.getZ(i)), s = V(0, 0, 0);
      for (const m of key.get(ks[i])) if (m.dot(n) > 0.7) s.add(m);
      s.normalize();
      Q.setXYZ(i, s.x, s.y, s.z);
    }
    this.add(g, color);
    for (const t of pillars) { const p = cv.getPointAt(t); this.pillar(p.x, p.y - ro + 0.03, p.z, pc || color); }
    cv.ri = ri;
    return cv;
  }
  pillar(x, y, z, color, r = 0.1) {
    this.add(new THREE.CylinderGeometry(r, r, y, 16, Math.ceil(y / 0.3)), color, V(x, y / 2, z));
    this.add(new THREE.CylinderGeometry(r * 3, r * 3.6, 0.14, 28), color, V(x, 0.07, z));
  }
  tube(pts, color, { r = 0.5, rings = 9 } = {}) {
    const cv = this.curve(pts);
    this.put(new THREE.TubeGeometry(cv, 110, r, 24), color, () => {}, this.glass);
    for (let i = 0; i <= rings; i++) {
      const t = i / rings;
      this.put(new THREE.TorusGeometry(r + 0.03, 0.065, 10, 36), color, (o) => {
        o.position.copy(cv.getPointAt(t));
        o.lookAt(cv.getPointAt(t).add(cv.getTangentAt(t)));
      });
    }
    cv.ri = r;
    return cv;
  }
  lathe(profile, color, p, seg = 56, r) {
    // Subdivide long profile edges so baked light has vertices to live on.
    const out = [];
    profile.forEach((a, i) => {
      out.push(new THREE.Vector2(...a));
      const b = profile[i + 1];
      if (!b) return;
      const n = Math.ceil(Math.hypot(b[0] - a[0], b[1] - a[1]) / 0.2);
      for (let k = 1; k < n; k++) out.push(new THREE.Vector2(a[0] + ((b[0] - a[0]) * k) / n, a[1] + ((b[1] - a[1]) * k) / n));
    });
    return this.add(new THREE.LatheGeometry(out, seg), color, p, r);
  }
  puck(x, y, z, color, column, R = 1.15) {
    const h = 0.42, b = 0.09, pr = [[0, -h]];
    for (let i = 0; i <= 5; i++) { const a = -Math.PI / 2 + ((i / 5) * Math.PI) / 2; pr.push([R - b + Math.cos(a) * b, -h + b + Math.sin(a) * b]); }
    for (let i = 0; i <= 5; i++) { const a = ((i / 5) * Math.PI) / 2; pr.push([R - b + Math.cos(a) * b, -b + Math.sin(a) * b]); }
    pr.push([0, 0]);
    this.lathe(pr, color, V(x, y, z));
    const H = y - h;
    if (H > 0.05) {
      this.add(new THREE.CylinderGeometry(R * 0.34, R * 0.34, H, 36, Math.ceil(H / 0.25)), column, V(x, H / 2, z));
      this.lathe([[0, 0.26], [R * 0.36, 0.26], [R * 0.72, 0.16], [R * 0.8, 0.05], [R * 0.8, 0]], column, V(x, 0, z));
    }
  }
  gate(x, y, z, c, c2, ry = Math.PI / 2) {
    const g = new THREE.Object3D();
    g.position.set(x, y, z);
    g.rotation.y = ry;
    g.updateMatrixWorld(true);
    const place = (px, py) => (o) => g.matrixWorld.clone().multiply(new THREE.Matrix4().makeTranslation(px, py, 0)).decompose(o.position, o.quaternion, o.scale);
    this.put(new THREE.TorusGeometry(0.92, 0.17, 18, 56), c, place(0, 0.8));
    for (let i = -2; i <= 2; i++) {
      const h = Math.sqrt(0.8 - (i * 0.3) ** 2) - 0.12;
      this.put(new THREE.CylinderGeometry(0.045, 0.045, h, 12, 4), c2, place(i * 0.3, 0.92 + h / 2));
    }
  }
  // One physical metaphor per kind of node.
  chunks(x, y, z, c1, c2, n = 7) {
    for (let i = 0; i < n; i++) this.add(new RoundedBoxGeometry(1.25, 0.15, 0.85, 3, 0.05), i % 2 ? c1 : c2, V(x + Math.sin(i * 1.7) * 0.07, y + 0.085 + i * 0.185, z), [0, Math.sin(i * 2.3) * 0.28, 0]);
  }
  twist(x, y, z, color, h = 2) {
    const g = new THREE.BoxGeometry(0.85, h, 0.85, 10, 48, 10), P = g.attributes.position;
    for (let i = 0; i < P.count; i++) {
      let a = P.getX(i), b = P.getZ(i);
      const yy = P.getY(i), q = 0.425;
      const k = Math.pow(Math.abs(a / q) ** 5 + Math.abs(b / q) ** 5, 0.2) || 1, mx = Math.max(Math.abs(a), Math.abs(b)) / q;
      a *= mx / k;
      b *= mx / k;
      const th = (yy / h + 0.5) * Math.PI * 1.1;
      P.setXYZ(i, a * Math.cos(th) - b * Math.sin(th), yy, a * Math.sin(th) + b * Math.cos(th));
    }
    g.computeVertexNormals();
    this.add(g, color, V(x, y + h / 2, z));
  }
  horn(x, y, z, c, c2, rz = 0) {
    const pr = [];
    for (let i = 0; i <= 24; i++) { const t = i / 24; pr.push([0.2 + 0.95 * t ** 3.2, t * 1.7]); }
    for (let i = 24; i >= 0; i--) { const t = i / 24; pr.push([0.12 + 0.95 * t ** 3.2, t * 1.7 + 0.03]); }
    pr.push(pr[0]);
    this.lathe(pr, c, V(x, y + 0.25, z), 56, [0, 0, rz]);
    this.add(new THREE.SphereGeometry(0.38, 32, 24), c2, V(x, y + 0.28, z));
  }
  scale(x, y, z, c, c2, tilt = 0.14, ry = 0.35) {
    const g = new THREE.Object3D();
    g.position.set(x, y, z);
    g.rotation.y = ry;
    g.updateMatrixWorld(true);
    const put = (geo, color, p, r = [0, 0, 0]) => {
      const local = new THREE.Matrix4().makeRotationFromEuler(new THREE.Euler(...r)).setPosition(...p);
      this.put(geo, color, (o) => g.matrixWorld.clone().multiply(local).decompose(o.position, o.quaternion, o.scale));
    };
    put(new THREE.ConeGeometry(0.42, 1.5, 36, 10), c, [0, 0.75, 0]);
    put(new THREE.SphereGeometry(0.15, 20, 16), c2, [0, 1.58, 0]);
    put(new THREE.CapsuleGeometry(0.07, 2, 6, 16, 8), c2, [0, 1.58, 0], [0, 0, Math.PI / 2 + tilt]);
    const pan = [[0, 0], [0.3, 0.04], [0.46, 0.2], [0.5, 0.2], [0.33, -0.02], [0, -0.06]].map((a) => new THREE.Vector2(...a));
    for (const s of [-1, 1]) {
      const yy = 1.58 + s * Math.sin(tilt) * 1.03;
      put(new THREE.CylinderGeometry(0.03, 0.03, 0.45, 10), c2, [s * 1.03, yy - 0.24, 0]);
      put(new THREE.LatheGeometry(pan, 40), c, [s * 1.03, yy - 0.5, 0]);
    }
  }
  bowl(x, y, z, color, R = 1.3, H = 0.9) {
    const pr = [];
    for (let i = 0; i <= 18; i++) { const a = ((i / 18) * Math.PI) / 2; pr.push([Math.sin(a) * R, H - Math.cos(a) * H]); }
    for (let i = 18; i >= 0; i--) { const a = ((i / 18) * Math.PI) / 2; pr.push([Math.sin(a) * (R - 0.12), H + 0.02 - Math.cos(a) * (H - 0.13)]); }
    this.lathe(pr, color, V(x, y + 0.08, z), 64);
    this.lathe([[R * 0.5, 0], [R * 0.5, 0.12], [R * 0.36, 0.2], [0, 0.2]], color, V(x, y, z));
  }
}

/** Where a marble of radius r rests on a track or in a tube, at arc position t. */
export function seat(cv, t, r) {
  const p = cv.getPointAt(t), tg = cv.getTangentAt(t);
  const n = tg.clone().cross(V(0, 1, 0)).normalize().cross(tg).normalize();
  return p.addScaledVector(n, -(cv.ri - r));
}

export const AWAY = V(0, -60, 0); // out of sight
/** Between two projects the marble is a picture on the page (src/stage/run.ts). These legs lift it off a machine and set it
    down on one; before and after them it is away. `hand` in the scene's result says where the picture takes over. */
export const lift = (a, b, time = 0.6) => [{ at: (u) => a.clone().lerp(b, u).setY(a.y + (b.y - a.y) * u * (1.5 - 0.5 * u)), time }, { at: () => AWAY, time: 0.001 }];
export const land = (a, b, time = 0.6) => [{ at: () => AWAY, time: 0.001 }, { at: (u) => a.clone().lerp(b, u).setY(a.y + (b.y - a.y) * u * (0.4 + 0.6 * u)), time }];

/** Legs of a marble route: `at(u)` gives the position, `time` its duration, `node` the graph node it is in. */
export const ride = (cv, a, b, r, time, ease) => ({ at: (u) => seat(cv, a + (b - a) * u, r), time, ease });
export const hop = (pts, time, ease) => { const c = new THREE.CatmullRomCurve3(pts, false, 'centripetal'); return { at: (u) => c.getPointAt(u), time, ease }; };
export const drop = (p0, p1, time) => ({ at: (u) => p0.clone().lerp(p1, u).setY(p0.y + (p1.y - p0.y) * u * u), time });
