// One canvas for the whole page. Each section's machine is drawn into the part of the screen its
// section covers, loaded shortly before it is reached and thrown away when it is far behind.
import { useEffect, useRef, useState } from 'react';
import { Canvas, useFrame, useThree } from '@react-three/fiber';
import * as THREE from 'three';
import { fitFov, shots, TALL, WIDE } from './cameras';
import { loadBaked, Machine, studio } from './machine';
import { getPose, onPose, REST } from './progress';

// scripts/posters.mjs asks for spare room around the frame (dev server only).
const room = import.meta.env.DEV ? Number(new URLSearchParams(location.search).get('room')) : 0;
// And for the hero without the marble in its bowl.
const without = import.meta.env.DEV ? new URLSearchParams(location.search).get('without') : null;

class Actor {
  readonly scene = new THREE.Scene();
  readonly cam = new THREE.PerspectiveCamera(30, 1, 5, 120);
  readonly pin: HTMLElement;
  readonly name: string;
  machine?: Machine;
  private env?: THREE.WebGLRenderTarget;
  private state: 'idle' | 'loading' | 'failed' = 'idle';
  private size = '';

  constructor(section: HTMLElement) {
    this.name = section.dataset.scene!;
    this.pin = section.querySelector<HTMLElement>('.scene-pin')!;
  }

  async load(gl: THREE.WebGLRenderer, done: () => void) {
    if (this.machine || this.state !== 'idle') return;
    this.state = 'loading';
    try {
      const picture = (kind: string) => new THREE.TextureLoader().loadAsync(`/scenes/${this.name}-${kind}.webp`);
      const [baked, map] = await Promise.all([loadBaked(`/scenes/${this.name}.mesh`), picture('floor')]);
      const painting = baked.head.paint ? await picture('paint') : undefined;
      this.env = studio(gl, baked.head.flood, baked.head.sun);
      this.scene.environment = this.env.texture;
      this.scene.environmentIntensity = 0.42;
      const m = new Machine(baked, map, painting);
      this.scene.add(m.group);
      await gl.compileAsync(this.scene, this.cam);
      this.machine = m;
      this.state = 'idle';
      done();
    } catch (e) {
      this.state = 'failed';
      console.warn('3D scene unavailable, keeping the poster.', e);
    }
  }

  draw(gl: THREE.WebGLRenderer, r: DOMRect, height: number) {
    const key = `${r.width}x${r.height}`;
    if (key !== this.size) {
      this.size = key;
      const aspect = r.width / r.height, tall = aspect <= 1, shot = shots[this.name][tall ? 'tall' : 'wide'];
      this.cam.position.set(...shot.from);
      this.cam.lookAt(...shot.to);
      this.cam.fov = fitFov(shot, aspect, tall ? TALL : WIDE);
      if (room) this.cam.fov = (Math.atan(Math.tan((this.cam.fov * Math.PI) / 360) * room) * 360) / Math.PI;
      this.cam.aspect = aspect;
      this.cam.updateProjectionMatrix();
    }
    this.machine!.move(room ? REST[this.name] : getPose(this.name));
    if (without) this.machine!.hide(Number(without));
    const y = height - r.bottom;
    gl.setViewport(r.left, y, r.width, r.height);
    gl.setScissor(r.left, y, r.width, r.height);
    gl.render(this.scene, this.cam);
    this.live(true);
  }
  live(on: boolean) { this.pin.querySelector('.stage')?.classList.toggle('live', on); }

  dispose() {
    if (!this.machine) return;
    this.live(false);
    this.scene.clear();
    this.machine.dispose();
    this.env?.dispose();
    this.scene.environment = null;
    this.machine = this.env = undefined;
  }
}

function Director({ onSlow }: { onSlow: () => void }) {
  const gl = useThree((s) => s.gl), invalidate = useThree((s) => s.invalidate);
  const actors = useRef<Actor[]>([]), slow = useRef(0), still = useRef(0), last = useRef('');

  useEffect(() => {
    const list = [...document.querySelectorAll<HTMLElement>('[data-scene]')].map((el) => new Actor(el));
    actors.current = list;
    const wake = () => { still.current = 0; invalidate(); };
    const off = onPose(wake);
    addEventListener('scroll', wake, { passive: true });
    addEventListener('resize', wake);
    wake();
    return () => { off(); removeEventListener('scroll', wake); removeEventListener('resize', wake); list.forEach((a) => a.dispose()); };
  }, [invalidate]);

  // Priority 1: this callback does the drawing, not React Three Fiber.
  useFrame(({ size }, dt) => {
    const vh = innerHeight;
    gl.setScissorTest(false);
    gl.autoClear = false;
    gl.clear();
    gl.setScissorTest(true);
    let sign = '';
    for (const a of actors.current) {
      const r = a.pin.getBoundingClientRect();
      if (!r.height) continue;
      if (r.top < vh * 2.5 && r.bottom > -vh * 1.5) void a.load(gl, () => { still.current = 0; invalidate(); });
      else if (r.top > vh * 5 || r.bottom < -vh * 4) a.dispose();
      if (!a.machine || r.bottom <= 0 || r.top >= size.height || r.right <= 0 || r.left >= size.width) continue;
      a.draw(gl, r, size.height);
      const pose = getPose(a.name);
      sign += `${a.name}${r.left},${r.top}:${pose.clip}:${pose.p};`;
    }
    gl.setScissorTest(false);
    // Keep the loop running while something moves. Waiting for the next event would skip every other frame.
    still.current = sign === last.current ? still.current + 1 : 0;
    last.current = sign;
    if (still.current < 4) invalidate();
    // Long gaps are pauses, not slow frames.
    if (dt < 0.12) slow.current = Math.max(0, slow.current + (dt > 0.024 ? 1 : -0.5));
    if (slow.current > 24) { slow.current = 0; onSlow(); }
  }, 1);
  return null;
}

export default function Stage() {
  const [dpr, setDpr] = useState(() => Math.min(devicePixelRatio, matchMedia('(pointer: coarse)').matches ? 1.5 : 2));
  return (
    <Canvas flat frameloop="demand" dpr={dpr} gl={{ antialias: true, alpha: true }} style={{ pointerEvents: 'none' }}>
      <Director onSlow={() => setDpr((d) => Math.max(1, d - 0.25))} />
    </Canvas>
  );
}
