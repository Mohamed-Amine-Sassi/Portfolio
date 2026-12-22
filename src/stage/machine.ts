// A baked machine: one mesh with light stored per vertex, glass, a floor shadow and live marbles.
// There are no real-time lights or shadow maps. Marbles shade their surroundings analytically.
import * as THREE from 'three';
import { unpack } from './pack';
import type { Pose } from './progress';

type Head = {
  v: number; i: number; groups: [number, number][]; mid: [number, number, number]; half: number;
  balls: number; movers: number; glassGroup: number; paint?: number; clips: number; radius: number; samples: number; sun: [number, number, number];
  floor: { x: [number, number]; z: [number, number] }; flood: string; marble?: string;
  shadow: [string, number]; glass: [number, number, number];
};
export type Baked = { head: Head; buf: ArrayBuffer; at: number };

export async function loadBaked(url: string): Promise<Baked> {
  const res = await fetch(url);
  if (!res.ok || !res.body) throw new Error(`${url}: ${res.status}`);
  let buf = await res.arrayBuffer();
  const b = new Uint8Array(buf);
  // Some hosts unpack gzip on the way; only unpack if it still is gzip.
  if (b[0] === 0x1f && b[1] === 0x8b) buf = await new Response(new Blob([buf]).stream().pipeThrough(new DecompressionStream('gzip'))).arrayBuffer();
  const len = new DataView(buf).getUint32(0, true);
  const head: Head = JSON.parse(new TextDecoder().decode(new Uint8Array(buf, 4, len)));
  // Position, normal, colour, index: see pack.ts.
  let at = 4 + len;
  for (const [Kind, n, stride] of [[Int16Array, head.v * 4, 4], [Int8Array, head.v * 4, 4], [Uint8Array, head.v * 4, 4], [Uint32Array, head.i, 3]] as const) {
    const to = new Kind(buf, at, n);
    unpack(new Uint8Array(buf.slice(at, at + to.byteLength)), to, stride);
    at += to.byteLength;
  }
  return { head, buf, at: 4 + len };
}

const SUN = 2.15, SKY = 1.35;

// How much a nearby marble blocks the sun and the sky at a point.
const marbleShade = (n: number, r: number) => /* glsl */ `
uniform vec3 uBall[${n}];
uniform vec3 uSun;
vec2 marbleShade(vec3 p, vec3 n) {
  vec2 s = vec2(1.);
  for (int i = 0; i < ${n}; i++) {
    vec3 d = uBall[i] - p;
    float l2 = dot(d, d), b = dot(d, uSun);
    if (b > 0.) {
      float w = .05 + .05 * b, q = sqrt(max(l2 - b * b, 0.));
      s.x *= smoothstep(${r} - w, ${r} + w, q);
    }
    s.y *= 1. - clamp(dot(n, d) / sqrt(l2), 0., 1.) * min(${(r * r).toFixed(4)} / l2, 1.);
  }
  return s;
}`;

function ceramic(opts: THREE.MeshPhysicalMaterialParameters, key: string, patch: (s: THREE.WebGLProgramParametersWithUniforms) => void) {
  const m = new THREE.MeshPhysicalMaterial({ roughness: 0.34, clearcoat: 1, clearcoatRoughness: 0.07, ...opts });
  m.onBeforeCompile = patch;
  m.customProgramCacheKey = () => key;
  return m;
}

export class Machine {
  readonly group = new THREE.Group();
  private balls: THREE.Mesh[] = [];
  private uBall: { value: THREE.Vector3[] };
  private light: THREE.Vector2[] = [];
  private path: Float32Array;
  private trash: { dispose(): void }[] = [];

  constructor({ head, buf, at }: Baked, floorMap: THREE.Texture, painting?: THREE.Texture) {
    const { v, i, mid, half, balls, movers, clips, radius, samples } = head;
    this.rows = balls + movers;
    let o = at;
    const pos = new Int16Array(buf, o, v * 4); o += v * 8;
    const nor = new Int8Array(buf, o, v * 4); o += v * 4;
    const col = new Uint8Array(buf, o, v * 4); o += v * 4;
    const idx = new Uint32Array(buf, o, i); o += i * 4;
    this.path = new Float32Array(buf, o, clips * this.rows * samples * 5); o += this.path.byteLength;
    this.samples = samples;

    const uSun = { value: new THREE.Vector3(...head.sun) };
    this.uBall = { value: Array.from({ length: balls }, () => new THREE.Vector3()) };
    const shade = marbleShade(balls, radius);

    const geo = new THREE.BufferGeometry();
    const ib = new THREE.InterleavedBuffer(pos, 4);
    geo.setAttribute('position', new THREE.InterleavedBufferAttribute(ib, 3, 0, true));
    geo.setAttribute('aSun', new THREE.InterleavedBufferAttribute(ib, 1, 3, true));
    geo.setAttribute('normal', new THREE.InterleavedBufferAttribute(new THREE.InterleavedBuffer(nor, 4), 3, 0, true));
    geo.setAttribute('aCol', new THREE.BufferAttribute(col, 4, true));
    if (head.paint) geo.setAttribute('uv', new THREE.BufferAttribute(new Uint16Array(buf, o, v * 2), 2, true));
    geo.setIndex(new THREE.BufferAttribute(idx, 1));
    geo.boundingSphere = new THREE.Sphere(new THREE.Vector3(), 1.75);
    head.groups.slice(0, 1 + head.glassGroup).forEach(([a, n], g) => geo.addGroup(a, n, g));
    if (head.paint) geo.addGroup(...head.groups.at(-1)!, 2);

    const bakedLight = (s: THREE.WebGLProgramParametersWithUniforms) => {
      s.uniforms.uBall = this.uBall;
      s.uniforms.uSun = uSun;
      s.vertexShader = s.vertexShader
        .replace('#include <common>', '#include <common>\nattribute float aSun;attribute vec4 aCol;varying float vSun;varying vec4 vCol;varying vec3 vW;varying vec3 vWN;')
        .replace('#include <begin_vertex>', '#include <begin_vertex>\nvSun=aSun;vCol=aCol;vW=(modelMatrix*vec4(position,1.)).xyz;vWN=normal;');
      s.fragmentShader = s.fragmentShader
        .replace('#include <common>', `#include <common>\nvarying float vSun;varying vec4 vCol;varying vec3 vW;varying vec3 vWN;${shade}`)
        .replace('#include <color_fragment>', 'diffuseColor.rgb*=sRGBTransferEOTF(vec4(vCol.rgb,1.)).rgb;')
        .replace('#include <lights_fragment_maps>', `#include <lights_fragment_maps>
          vec2 ms = marbleShade(vW, normalize(vWN));
          irradiance += vec3(vSun * ms.x * ${SUN} + vCol.a * ms.y * ${SKY});`);
    };
    const key = `baked-${balls}-${radius}`;
    const solid = ceramic({}, key, bakedLight);
    const glass = ceramic({ roughness: 0.04, transparent: true, opacity: 0.36, color: new THREE.Color(...head.glass), depthWrite: false, side: THREE.DoubleSide }, key, bakedLight);
    // Painted parts: the same glaze over a picture.
    const paint = ceramic({ map: painting ?? null }, `${key}-paint`, bakedLight);
    if (painting) { painting.colorSpace = THREE.SRGBColorSpace; painting.anisotropy = 8; this.trash.push(painting); }
    const body = new THREE.Mesh(geo, [solid, glass, paint]);
    body.position.set(...mid);
    body.scale.setScalar(half);

    // Moving parts share the same buffers and draw their own slice.
    for (const [a, n] of head.groups.slice(1 + head.glassGroup, 1 + head.glassGroup + movers)) {
      const g = new THREE.BufferGeometry();
      for (const [k, v] of Object.entries(geo.attributes)) g.setAttribute(k, v);
      g.setIndex(geo.index);
      g.setDrawRange(a, n);
      const m = new THREE.Mesh(g, solid);
      m.frustumCulled = false;
      m.scale.setScalar(half);
      this.movers.push(m);
      this.home.set(...mid);
      this.group.add(m);
      this.trash.push(g);
    }

    const [x0, x1] = head.floor.x, [z0, z1] = head.floor.z;
    const floor = new THREE.Mesh(
      new THREE.PlaneGeometry(x1 - x0, z1 - z0).rotateX(-Math.PI / 2),
      new THREE.ShaderMaterial({
        transparent: true, depthWrite: false,
        uniforms: { uMap: { value: floorMap }, uBall: this.uBall, uSun, uColor: { value: new THREE.Color(head.shadow[0]) }, uOpacity: { value: head.shadow[1] } },
        vertexShader: 'varying vec2 vUv;varying vec3 vW;void main(){vUv=uv;vW=(modelMatrix*vec4(position,1.)).xyz;gl_Position=projectionMatrix*viewMatrix*vec4(vW,1.);}',
        fragmentShader: `varying vec2 vUv;varying vec3 vW;uniform sampler2D uMap;uniform vec3 uColor;uniform float uOpacity;${shade}
          void main(){
            vec2 ms=marbleShade(vW,vec3(0.,1.,0.));
            float dark=1.-(1.-texture2D(uMap,vUv).r)*ms.x*ms.y;
            float grain=fract(52.9829189*fract(dot(gl_FragCoord.xy,vec2(.06711056,.00583715))))-.5;
            gl_FragColor=vec4(uColor,dark*uOpacity+grain/255.);
            #include <colorspace_fragment>
          }`,
      }),
    );
    floor.position.set((x0 + x1) / 2, 0, (z0 + z1) / 2);
    floor.renderOrder = -1;
    this.group.add(floor, body);

    const sphere = new THREE.SphereGeometry(radius, 40, 28);
    for (let r = 0; r < balls; r++) {
      const lit = new THREE.Vector2(1, 1);
      this.light.push(lit);
      const red = ceramic({ color: head.marble ?? '#F0402A', roughness: 0.18, transparent: true }, 'marble', (s) => {
        s.uniforms.uLit = { value: lit };
        s.uniforms.uSun = uSun;
        s.vertexShader = s.vertexShader.replace('#include <common>', '#include <common>\nvarying vec3 vWN;').replace('#include <begin_vertex>', '#include <begin_vertex>\nvWN=normal;');
        s.fragmentShader = s.fragmentShader
          .replace('#include <common>', '#include <common>\nvarying vec3 vWN;uniform vec2 uLit;uniform vec3 uSun;')
          .replace('#include <lights_fragment_maps>', `#include <lights_fragment_maps>
            irradiance += vec3(max(dot(normalize(vWN), uSun), 0.) * uLit.x * ${SUN} + (.27 + .25 * normalize(vWN).y) * uLit.y * ${SKY});`);
      });
      const b = new THREE.Mesh(sphere, red);
      b.renderOrder = 5; // after the glass, so a marble stays bright inside the tube
      this.balls.push(b);
      this.group.add(b);
      this.trash.push(red);
    }
    this.trash.push(geo, solid, glass, paint, floor.geometry, floor.material, sphere, floorMap);
  }
  private samples: number;
  private rows: number;
  private movers: THREE.Mesh[] = [];
  private home = new THREE.Vector3();

  /** Place every marble at p (0 to 1) of a clip. */
  move({ clip, p }: Pose) {
    const f = Math.min(Math.max(p, 0), 1) * (this.samples - 1), a = Math.floor(f), b = Math.min(a + 1, this.samples - 1), t = f - a;
    const reader = (row: number) => {
      const k0 = (clip * this.rows + row) * this.samples, i = (k0 + a) * 5, j = (k0 + b) * 5;
      // A jump between two samples means "gone": never draw the in-between.
      const s = Math.abs(this.path[j + 1] - this.path[i + 1]) > 5 ? 0 : t;
      return (k: number) => this.path[i + k] + (this.path[j + k] - this.path[i + k]) * s;
    };
    this.movers.forEach((m, r) => { const at = reader(this.balls.length + r); m.position.set(at(0), at(1), at(2)).add(this.home); });
    this.balls.forEach((ball, r) => {
      const at = reader(r);
      ball.position.set(at(0), at(1), at(2));
      this.uBall.value[r].copy(ball.position);
      this.light[r].set(at(3), at(4));
    });
  }
  /** Take one marble away, with its shadow. */
  hide(ball: number) { this.balls[ball].visible = false; this.uBall.value[ball].set(0, -99, 0); }
  dispose() { this.trash.forEach((x) => x.dispose()); }
}

/** Softbox studio that the glaze reflects. Same boxes as the mockup, plus a small sun. */
export function studio(gl: THREE.WebGLRenderer, flood: string, sun: [number, number, number]) {
  const s = new THREE.Scene();
  s.background = new THREE.Color(flood).multiplyScalar(0.55).lerp(new THREE.Color('#fff'), 0.18);
  const box = (x: number, y: number, z: number, w: number, h: number, i: number) => {
    const m = new THREE.Mesh(new THREE.PlaneGeometry(w, h), new THREE.MeshBasicMaterial({ color: new THREE.Color(i, i, i), side: THREE.DoubleSide }));
    m.position.set(x, y, z);
    m.lookAt(0, 0, 0);
    s.add(m);
  };
  box(-6, 9, 5, 6, 3, 9);
  box(8, 6, 3, 1.4, 7, 6);
  box(0, 10, -5, 9, 1.6, 5);
  box(sun[0] * 12, sun[1] * 12, sun[2] * 12, 0.9, 0.9, 40);
  const pm = new THREE.PMREMGenerator(gl);
  const rt = pm.fromScene(s, 0.012);
  pm.dispose();
  s.traverse((o) => { if (o instanceof THREE.Mesh) { o.geometry.dispose(); o.material.dispose(); } });
  return rt;
}
