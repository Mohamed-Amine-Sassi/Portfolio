// Tiny shared store between the page scripts and the 3D stage.
// A clip is one set of marble routes; p is how far along it we are (0 to 1).
import money from './baked/money.json';
import story from './baked/story.json';

export type Pose = { clip: number; p: number };
/** The pose shown in the poster of each scene. */
export const REST: Record<string, Pose> = { hero: { clip: 0, p: 0 }, rag: { clip: 0, p: 1 }, gig: { clip: 0, p: 1 }, money: { clip: 0, p: money.clips[0].rest! / money.clips[0].seconds }, teach: { clip: 0, p: 0 }, story: { clip: 0, p: story.clips[0].rest / story.clips[0].seconds }, ask: { clip: 0, p: 1 }, end: { clip: 0, p: 1 } };

const poses = new Map<string, Pose>();
const listeners = new Set<() => void>();
export const getPose = (scene: string) => poses.get(scene) ?? REST[scene];
export const setPose = (scene: string, p: number, clip = 0) => { poses.set(scene, { clip, p }); listeners.forEach((f) => f()); };
export const onPose = (f: () => void) => { listeners.add(f); return () => void listeners.delete(f); };
