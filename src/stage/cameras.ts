// Camera per scene, for wide (1440x900) and tall (390x844) frames. Values from the approved images.
export type Shot = { fov: number; from: [number, number, number]; to: [number, number, number] };
export const shots: Record<string, { wide: Shot; tall: Shot }> = {
  hero: {
    wide: { fov: 26.5, from: [-8.5, 17.4, 41], to: [-7.55, 5.5, 0] },
    tall: { fov: 54, from: [-10, 16, 37], to: [-0.9, 10.3, 0] },
  },
  rag: {
    wide: { fov: 24.4, from: [2.8, 18, 40.5], to: [2.75, 5.2, 0] },
    // Wider than the approved phone image, so every node of the graph stays on screen.
    tall: { fov: 65, from: [1.2, 19, 40], to: [1, 10, 0] },
  },
  gig: {
    wide: { fov: 25.5, from: [7, 15, 33], to: [1.5, 5.7, 0] },
    tall: { fov: 64, from: [4.2, 15, 33], to: [2.6, 6.2, 0] },
  },
  money: {
    wide: { fov: 23, from: [3, 18, 36.5], to: [0.9, 5.5, 0] },
    // Turned, so the machine runs down the height of a phone.
    tall: { fov: 54, from: [28, 22, 22], to: [0.6, 7.4, 0] },
  },
  teach: {
    wide: { fov: 25, from: [-8, 17, 33], to: [1, 4.6, 0] },
    tall: { fov: 48, from: [-6, 19, 30], to: [4.1, 6, 0] },
  },
  story: {
    wide: { fov: 24.5, from: [4, 11.5, 42], to: [-0.9, 6.75, 0] },
    tall: { fov: 37, from: [5.5, 11, 46], to: [5.9, 8.9, 0] },
  },
  ask: {
    wide: { fov: 24, from: [3, 10.5, 31], to: [5.7, 4.55, 0] },
    tall: { fov: 60, from: [2, 9, 28], to: [0.3, -3.9, 0] },
  },
  end: {
    wide: { fov: 24, from: [2, 19, 31], to: [-0.3, 2.6, 0] },
    tall: { fov: 40, from: [2, 19, 31], to: [6.3, 7.2, 0] },
  },
};
export const WIDE = 1440 / 900, TALL = 390 / 844;

/** Vertical field of view that keeps the whole design frame visible at any screen shape. */
export function fitFov(shot: Shot, aspect: number, frame: number) {
  if (aspect >= frame) return shot.fov;
  return (Math.atan((Math.tan((shot.fov * Math.PI) / 360) * frame) / aspect) * 360) / Math.PI;
}

/** The marble that waits in the hero's bowl. The opening lands its own marble exactly there. */
export const inBowl = {
  at: [0.2, 0.62, 6.2] as [number, number, number],
  radius: 0.46,
  /** Its diameter on screen, as a part of the frame's height. */
  size({ from, to, fov }: Shot) {
    const d = to.map((x, i) => x - from[i]), far = this.at.reduce((a, x, i) => a + (x - from[i]) * d[i], 0) / Math.hypot(...d);
    return this.radius / far / Math.tan((fov * Math.PI) / 360);
  },
};
