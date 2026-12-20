// Lights up the step the marble is in while the visitor scrolls through a pinned scene.
import { getPose, onPose } from './progress';

export function trace(scene: string, { clips: [{ seconds, marks }] }: { clips: { seconds: number; marks: (string | number)[][] }[] }) {
  const spots = [...document.querySelectorAll<HTMLElement>(`[data-scene="${scene}"] [data-node]`)];
  let lit: unknown = '';
  onPose(() => {
    const t = getPose(scene).p * seconds;
    const node = marks.findLast(([, at]) => (at as number) <= t)?.[0];
    if (node === lit) return;
    lit = node;
    spots.forEach((l) => l.classList.toggle('on', l.dataset.node === node));
  });
}
