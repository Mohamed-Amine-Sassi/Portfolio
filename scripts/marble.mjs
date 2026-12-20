// Draws public/marble.webp, the marble beside the tiles. Needs `npm run dev` running. Only re-run to change its look.
import { writeFileSync } from 'node:fs';
import { chromium } from '@playwright/test';
import sharp from 'sharp';

const browser = await chromium.launch({ channel: 'chrome', args: ['--use-angle=gl', '--ignore-gpu-blocklist'] });
const page = await browser.newPage();
await page.goto('http://localhost:4321/');
const url = await page.evaluate(async () => {
  const file = '/src/stage/machine.ts', three = (await (await fetch(file)).text()).match(/from "([^"]*three[^"]*)"/)[1];
  const THREE = await import(three), { studio } = await import(file);
  const gl = new THREE.WebGLRenderer({ antialias: true, alpha: true, preserveDrawingBuffer: true });
  gl.setSize(1280, 1280);
  const scene = new THREE.Scene(), sun = [-0.54, 0.78, 0.3];
  scene.environment = studio(gl, '#F5B324', sun).texture;
  scene.environmentIntensity = 0.42;
  scene.add(new THREE.HemisphereLight('#fff', '#d99a1c', 1.5));
  const light = new THREE.DirectionalLight('#fff', 2.1);
  light.position.set(...sun);
  scene.add(light, new THREE.Mesh(new THREE.SphereGeometry(1, 128, 96), new THREE.MeshPhysicalMaterial({ color: '#F0402A', roughness: 0.2, clearcoat: 1, clearcoatRoughness: 0.07 })));
  const cam = new THREE.PerspectiveCamera(4, 1, 1, 100);
  cam.position.set(0, 24.2, 16);
  cam.lookAt(0, 0, 0);
  cam.fov = (2 * Math.asin(1 / cam.position.length()) * 180) / Math.PI;
  cam.updateProjectionMatrix();
  gl.render(scene, cam);
  return gl.domElement.toDataURL();
});
await browser.close();
writeFileSync('public/marble.webp', await sharp(Buffer.from(url.split(',')[1], 'base64')).resize(320).webp({ quality: 88 }).toBuffer());
