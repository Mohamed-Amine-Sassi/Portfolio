// Lights up the step the marble is in while the visitor scrolls through a pinned scene.
import { getPose, onPose } from './progress';

export function trace(scene: string, { clips: [{ seconds, marks }] }: { clips: { seconds: number; marks: (string | number)[][] }[] }) {
  const spots = [...document.querySelectorAll<HTMLElement>(`[data-scene="${scene}"] [data-node]`)];
  let lit: unknown = '';
  onPose(() => {
    // Other clips bring the marble in (1) and take it away (2).
    const { clip, p } = getPose(scene), t = clip === 0 ? p * seconds : clip === 1 ? -1 : seconds;
    const node = marks.findLast(([, at]) => (at as number) <= t)?.[0];
    if (node === lit) return;
    lit = node;
    spots.forEach((l) => l.classList.toggle('on', l.dataset.node === node));
  });
}
