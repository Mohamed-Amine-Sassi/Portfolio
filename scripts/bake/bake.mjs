// Bakes every scene to public/scenes/<name>.mesh (geometry + light) and <name>-floor.webp (shadow).
// Run `npm run bake` after changing geometry. Text changes never need it.
import { mkdirSync, writeFileSync } from 'node:fs';
import { gzipSync } from 'node:zlib';
import sharp from 'sharp';
import { MeshBVH } from 'three-mesh-bvh';
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js';
import { THREE } from './kit.mjs';
import { gig } from './gig.mjs';
import { hero } from './hero.mjs';
import { money } from './money.mjs';
import { rag } from './rag.mjs';
import { teach } from './teach.mjs';
import { story } from './story.mjs';
import { ask } from './ask.mjs';
import { end } from './end.mjs';
import { shots, TALL, WIDE } from '../../src/stage/cameras.ts';
import { pack } from '../../src/stage/pack.ts';

const scenes = { hero, rag, gig, money, teach, story, ask, end };
const only = process.argv[2];
const SUN = 24, SKY = 96, FLOOR = 512, ROUTE = 700;
const out = new URL('../../public/scenes/', import.meta.url);
mkdirSync(out, { recursive: true });

let seed = 1;
const rnd = () => ((seed = (seed * 16807) % 2147483647) / 2147483647);

for (const [name, make] of Object.entries(scenes)) {
  if (only && only !== name) continue;
  const t0 = Date.now();
  const { world, radius, clips, balls = clips[0].length, anchors, tallAnchors, shadow, glass, floor, sun, flood, marble, hand } = make();
  const solid = mergeGeometries(world.solids.map((s) => s.geometry));
  // What blocks light needs positions only, so painted parts (which also have a uv) can join in.
  const bare = (g) => { const c = g.clone(); c.deleteAttribute('uv'); return c; };
  const still = [solid, ...world.painted.map((s) => s.geometry)];
  const bvh = new MeshBVH(mergeGeometries([...still, ...world.movers.flat().map((s) => s.geometry)].map(bare)));
  const fixed = new MeshBVH(mergeGeometries(still.map(bare))); // what shades a marble: movers are out of its way by then
  let shadeWith = bvh;
  const ray = new THREE.Ray();
  const hit = (o, d) => { ray.origin.copy(o); ray.direction.copy(d); return shadeWith.raycastFirst(ray, THREE.DoubleSide) !== null; };

  // Light matches the mockup: a slightly soft sun, plus a sky dome sampled uniformly by height.
  const S = new THREE.Vector3(...sun);
  const sunDir = S.clone().normalize();
  const d = new THREE.Vector3();
  const light = (p, n) => {
    const spin = rnd() * Math.PI * 2;
    let s = 0, k = 0, open = 0;
    for (let i = 0; i < SUN; i++) {
      const g = i * 2.39996 + spin, r = Math.sqrt((i + 0.5) / SUN) * 1.5;
      d.set(S.x + Math.cos(g) * r, S.y, S.z + Math.sin(g) * r).normalize();
      const c = n ? n.dot(d) : 1;
      if (c > 0 && !hit(p, d)) s += c;
    }
    for (let i = 0; i < SKY; i++) {
      const a = i * 2.39996 + spin, y = Math.sqrt(1 - ((i + 0.5) / SKY) * 0.94), q = Math.sqrt(1 - y * y);
      d.set(Math.cos(a) * q, y, Math.sin(a) * q);
      const c = n ? n.dot(d) : 1;
      if (c > 0 && !hit(p, d)) { k += c; open++; }
    }
    return [s / SUN, k / SKY, open / SKY];
  };

  const groups = [];
  const build = (parts, g) => {
    const colors = [];
    for (const s of parts) { const c = new THREE.Color(s.color).convertLinearToSRGB(); for (let i = 0; i < s.geometry.attributes.position.count; i++) colors.push(c.r, c.g, c.b); }
    return { P: g.attributes.position, N: g.attributes.normal, I: g.index.array, uv: g.attributes.uv, colors };
  };
  const parts = [build(world.solids, solid)];
  if (world.glass.length) parts.push(build(world.glass, mergeGeometries(world.glass.map((s) => s.geometry))));

  for (const m of world.movers) parts.push(build(m, mergeGeometries(m.map((s) => s.geometry))));

  if (world.painted.length) parts.push(build(world.painted, mergeGeometries(world.painted.map((s) => s.geometry)))); // always last

  const box = new THREE.Box3();
  for (const q of parts) box.union(new THREE.Box3().setFromBufferAttribute(q.P));
  const mid = box.getCenter(new THREE.Vector3()), half = Math.max(...box.getSize(new THREE.Vector3()).toArray()) / 2;

  const total = parts.reduce((a, q) => a + q.P.count, 0), nIdx = parts.reduce((a, q) => a + q.I.length, 0);
  const pos = new Int16Array(total * 4), nor = new Int8Array(total * 4), col = new Uint8Array(total * 4), idx = new Uint32Array(nIdx), uvs = new Uint16Array(world.painted.length ? total * 2 : 0);
  let v = 0, i0 = 0;
  const p = new THREE.Vector3(), n = new THREE.Vector3();
  for (const q of parts) {
    const base = v;
    for (let i = 0; i < q.P.count; i++, v++) {
      p.fromBufferAttribute(q.P, i);
      n.fromBufferAttribute(q.N, i).normalize();
      // pos.w = sun light, color.a = sky light
      const [s, k] = light(p.clone().addScaledVector(n, 0.02), n);
      pos.set([(p.x - mid.x) / half, (p.y - mid.y) / half, (p.z - mid.z) / half, s].map((x) => Math.round(x * 32767)), v * 4);
      if (q.uv && uvs.length) uvs.set([q.uv.getX(i), q.uv.getY(i)].map((x) => Math.round(x * 65535)), v * 2);
      nor.set([n.x, n.y, n.z].map((x) => Math.round(x * 127)), v * 4);
      col.set([q.colors[i * 3], q.colors[i * 3 + 1], q.colors[i * 3 + 2], k].map((x) => Math.round(Math.min(1, Math.max(0, x)) * 255)), v * 4);
    }
    for (let i = 0; i < q.I.length; i++) idx[i0 + i] = q.I[i] + base;
    groups.push([i0, q.I.length]);
    i0 += q.I.length;
  }

  // Clips hold one route per marble. Routes are evenly spaced in time, so a marble's place is one lookup. x y z sun sky
  const eases = {
    dwell: (u) => { const v = 2 * u - 1; return 0.5 + 0.5 * (0.15 * v + 0.85 * v ** 3); },
    pause: (u) => u + Math.sin(u * Math.PI * 2) * 0.13,
  };
  const routes = clips.flat();
  shadeWith = fixed;
  const path = new Float32Array(routes.length * ROUTE * 5);
  routes.forEach((legs, r) => {
    const T = legs.reduce((a, l) => a + l.time, 0);
    for (let i = 0; i < ROUTE; i++) {
      let t = (i / (ROUTE - 1)) * T, j = 0;
      while (j < legs.length - 1 && t > legs[j].time) t -= legs[j++].time;
      const u = Math.min(1, t / legs[j].time), leg = legs[j];
      const q = leg.at(leg.ease ? eases[leg.ease](u) : u);
      const [s, , o] = light(q.clone().add(new THREE.Vector3(0, radius * 0.65, 0)), null);
      path.set([q.x, q.y, q.z, s, o], (r * ROUTE + i) * 5);
    }
  });

  shadeWith = bvh;

  const head = Buffer.from(JSON.stringify({ v: total, i: nIdx, groups, mid: mid.toArray(), half, balls, movers: world.movers.length, glassGroup: world.glass.length ? 1 : 0, paint: world.painted.length ? 1 : 0, clips: clips.length, radius, shadow, glass, samples: ROUTE, sun: sunDir.toArray(), floor, flood, marble }));
  const pad = Buffer.alloc((4 - ((4 + head.length) % 4)) % 4, 32);
  const len = Buffer.alloc(4);
  len.writeUInt32LE(head.length + pad.length);
  const bin = gzipSync(Buffer.concat([len, head, pad, pack(pos, 4), pack(nor, 4), pack(col, 4), pack(idx, 3), ...[path, uvs].map((a) => Buffer.from(a.buffer))]), { level: 9 });
  writeFileSync(new URL(`${name}.mesh`, out), bin);

  // What the page itself needs: label positions inside the design frame, and when each node is reached.
  if (anchors) {
    const project = (shot, aspect, anchors) => {
      const cam = new THREE.PerspectiveCamera(shot.fov, aspect, 1, 200);
      cam.position.set(...shot.from);
      cam.lookAt(...shot.to);
      cam.updateMatrixWorld();
      return Object.fromEntries(Object.entries(anchors).map(([k, a]) => { const q = new THREE.Vector3(...a).project(cam); return [k, [+(q.x / 2).toFixed(4), +(-q.y / 2).toFixed(4)]]; }));
    };
    const marks = clips.map(([legs]) => {
      let t = 0, rest;
      const list = [];
      for (const l of legs) { if (l.rest) rest = +(t + l.time / 2).toFixed(2); if (l.node) list.push([l.node, +t.toFixed(2)]); t += l.time; }
      return { seconds: +t.toFixed(2), marks: list, rest };
    });
    // Where the marble is handed over between projects (wide screens only): x, y, and its size as a part of the frame's height.
    const spots = hand && Object.fromEntries(Object.entries(hand).map(([k, p]) => {
      const { from, to, fov } = shots[name].wide, eye = new THREE.Vector3(...from), look = new THREE.Vector3(...to).sub(eye).normalize();
      return [k, [...project(shots[name].wide, WIDE, { p: p.toArray() }).p, +(radius / p.clone().sub(eye).dot(look) / Math.tan((fov * Math.PI) / 360)).toFixed(4)]];
    }));
    writeFileSync(new URL(`../../src/stage/baked/${name}.json`, import.meta.url), JSON.stringify({ wide: project(shots[name].wide, WIDE, anchors), tall: project(shots[name].tall, TALL, { ...anchors, ...tallAnchors }), clips: marks, hand: spots }, null, 1));
  }

  // Floor: how much light is missing, faded to nothing at the edges.
  const img = Buffer.alloc(FLOOR * FLOOR);
  for (let y = 0; y < FLOOR; y++) for (let x = 0; x < FLOOR; x++) {
    const u = (x + 0.5) / FLOOR, w = (y + 0.5) / FLOOR;
    p.set(floor.x[0] + (floor.x[1] - floor.x[0]) * u, 0.01, floor.z[0] + (floor.z[1] - floor.z[0]) * w);
    const [s, , o] = light(p, null);
    const edge = Math.min(u, 1 - u, w, 1 - w) / 0.12, f = edge >= 1 ? 1 : edge * edge * (3 - 2 * edge);
    img[y * FLOOR + x] = Math.round((1 - s * o) * f * 255);
  }
  await sharp(img, { raw: { width: FLOOR, height: FLOOR, channels: 1 } }).blur(1.1).webp({ quality: 88 }).toFile(new URL(`${name}-floor.webp`, out).pathname);
  console.log(name, total, 'verts', nIdx / 3, 'tris', (bin.length / 1024).toFixed(0), 'KB', ((Date.now() - t0) / 1000).toFixed(1), 's');
}
