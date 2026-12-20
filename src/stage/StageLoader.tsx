// Decides whether this visitor gets live 3D. If not, the poster simply stays.
import { Component, lazy, Suspense, useEffect, useState, type ReactNode } from 'react';

const Stage = lazy(() => import('./Stage'));

function can3D() {
  if (matchMedia('(prefers-reduced-motion: reduce)').matches) return false;
  const c = (navigator as { connection?: { saveData?: boolean } }).connection;
  if (c?.saveData) return false;
  const gl = document.createElement('canvas').getContext('webgl2', { failIfMajorPerformanceCaveat: true });
  gl?.getExtension('WEBGL_lose_context')?.loseContext();
  return !!gl;
}

class Fallback extends Component<{ children: ReactNode }, { failed: boolean }> {
  state = { failed: false };
  static getDerivedStateFromError() { return { failed: true }; }
  componentDidCatch(e: unknown) { console.warn('3D stage unavailable, keeping the poster.', e); document.querySelectorAll('.stage.live').forEach((x) => x.classList.remove('live')); }
  render() { return this.state.failed ? null : this.props.children; }
}

export default function StageLoader() {
  const [on, setOn] = useState(false);
  useEffect(() => setOn(can3D()), []);
  return on ? <Fallback><Suspense fallback={null}><Stage /></Suspense></Fallback> : null;
}
