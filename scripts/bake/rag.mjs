// Section 2: the Self-Correcting RAG graph. Geometry from the approved preview 02.
// Marble routes are built from the recorded runs in content/projects/self-correcting-rag.yaml.
import { readFileSync } from 'node:fs';
import { parse } from 'yaml';
import { FLOOD, SHADOW, World, C, V, seat, ride, drop, lift } from './kit.mjs';

const r = 0.42;

export function rag() {
  const W = new World();
  const R = [-9.6, 6.2, 0], G = [-4.4, 4.9, 0.6], N = [1.6, 3.6, 0.6], A = [7, 2.4, 0.4], E = [11.6, 0, 1.6], Q = [-5.6, 8.2, -5.2];
  const puck = (p) => W.puck(...p, C.porcelain, C.brass);
  puck(R); W.chunks(R[0], R[1], R[2] - 0.35, C.brass, C.porcelain);
  puck(G); W.gate(G[0], G[1], G[2], C.brass, C.porcelain, 1.25);
  puck(N); W.horn(N[0], N[1], N[2] - 0.3, C.brass, C.porcelain, -0.3);
  puck(A); W.scale(A[0], A[1], A[2] - 0.35, C.brass, C.porcelain);
  puck(Q); W.twist(Q[0], Q[1], Q[2], C.brass, 1.7);
  const track = (pts, t = 0.5) => W.track(pts, C.porcelain, { pillars: [t] });
  const rg = track([[R[0] + 0.95, R[1] + 0.45, 0.2], [-7.2, 5.85, 0.75], [G[0] - 0.95, G[1] + 0.47, G[2] + 0.1]]);
  const gn = track([[G[0] + 0.95, G[1] + 0.45, G[2]], [-1.5, 4.45, 1.1], [N[0] - 0.95, N[1] + 0.47, N[2]]]);
  const na = track([[N[0] + 0.95, N[1] + 0.45, N[2]], [4.3, 3.1, 1.0], [A[0] - 0.95, A[1] + 0.47, A[2]]]);
  const ae = track([[A[0] + 0.95, A[1] + 0.45, A[2]], [9.4, 1.85, 0.9], [10.7, 1.35, 1.4]]);
  W.bowl(...E, C.brass, 1.35, 0.95);
  const qr = track([[Q[0] - 0.9, Q[1] + 0.46, Q[2] + 0.1], [-8, 7.7, -4.6], [-9.6, 7, -2.6], [R[0] - 0.1, R[1] + 0.47, R[2] - 0.95]], 0.45);
  const gx = track([[G[0] + 0.1, G[1] + 0.2, G[2] + 1.1], [-4.1, 4, 2.9], [-3.2, 2.4, 4.6], [-2.2, 1.3, 5.2]], 0.6);
  W.bowl(-1.2, 0, 5.5, C.porcelain, 1.1, 0.8);
  const gq = W.tube([[G[0] + 0.3, G[1] + 0.5, G[2] - 1], [-3.6, 6.2, -1.8], [-3.9, 8, -3.6], [Q[0] + 1, Q[1] + 0.55, Q[2] + 0.3]], C.brass, { rings: 7 });
  const aq = W.tube([[A[0] + 0.2, A[1] + 0.5, A[2] - 1.1], [7.4, 5, -2.6], [5, 8.4, -4.6], [0, 10, -5.8], [-3.2, 9.6, -5.8], [Q[0] + 1, Q[1] + 0.8, Q[2] - 0.2]], C.brass, { rings: 15 });
  const an = W.tube([[A[0] - 0.5, A[1] + 0.5, A[2] + 1], [5.6, 4.1, 2.6], [3.6, 5.1, 2.5], [N[0] + 0.4, N[1] + 0.5, N[2] + 1]], C.brass, { rings: 5 });

  const OUT = V(12.3, 4.4, 2.6);
  const at = { Retrieve: R, GradeDocuments: G, Generate: N, GradeAnswer: A, RewriteQuery: Q };
  const bowls = { END: V(E[0], 0.62, E[2]), NoAnswer: V(-1.2, 0.56, 5.5) };
  // The edges of the real graph (Correction/Graph.py).
  const edges = {
    'Retrieve>GradeDocuments': rg, 'GradeDocuments>Generate': gn, 'GradeDocuments>RewriteQuery': gq, 'GradeDocuments>NoAnswer': gx,
    'RewriteQuery>Retrieve': qr, 'Generate>GradeAnswer': na, 'GradeAnswer>END': ae, 'GradeAnswer>RewriteQuery': aq, 'GradeAnswer>Generate': an,
  };
  const route = (steps, from) => {
    const names = steps.map(([n]) => n);
    if (names.at(-1) === 'GradeAnswer') names.push('END');
    const legs = [];
    names.forEach((name, i) => {
      if (bowls[name]) {
        legs.push({ ...drop(from, bowls[name], 0.35), node: name }, { at: () => bowls[name], time: 0.6 });
        return;
      }
      const edge = edges[`${name}>${names[i + 1]}`];
      if (!edge) throw new Error(`The RAG graph has no edge ${name} > ${names[i + 1]}`);
      const c = at[name], stop = V(c[0], c[1] + r + 0.01, c[2] + 0.9), out = seat(edge, 0, r);
      if (!from) legs.push({ ...drop(stop.clone().setY(stop.y + 7), stop, 0.6), node: name }), from = stop;
      const a = from;
      const bend = { at: (u) => a.clone().multiplyScalar((1 - u) ** 2).addScaledVector(stop, 2 * u * (1 - u)).addScaledVector(out, u * u), time: 1.05, ease: 'dwell' };
      legs.push(legs.length === 1 ? bend : { ...bend, node: name });
      legs.push(ride(edge, 0, 1, r, Math.max(0.45, edge.getLength() / 7.5)));
      from = seat(edge, 1, r);
    });
    return legs;
  };
  const { runs } = parse(readFileSync(new URL('../../content/projects/self-correcting-rag.yaml', import.meta.url), 'utf8'));

  return {
    world: W, radius: r,
    // Clip 0 rolls into the approved still while the section scrolls in. Then one clip per recorded run.
    // Last: scrolling carries the marble on from the still, around the graph to END, and out of the bowl to the next project.
    clips: [[[ride(aq, 0.12, 0.46, r, 1)]], ...runs.map((run) => [route(run.steps)]), [[
      ride(aq, 0.46, 1, r, 1.2), ...route(['RewriteQuery', 'Retrieve', 'GradeDocuments', 'Generate', 'GradeAnswer'].map((n) => [n]), seat(aq, 1, r)),
      ...lift(bowls.END, OUT).map((l, i) => (i ? l : { ...l, node: 'leave' })),
    ]]],
    hand: { out: OUT },
    anchors: {
      Retrieve: [R[0] - 0.2, R[1] - 0.9, R[2] + 1.2], GradeDocuments: [G[0] - 0.9, G[1] - 1.0, G[2] + 1.2], Generate: [N[0], N[1] - 0.9, N[2] + 1.2],
      GradeAnswer: [A[0], A[1] - 0.9, A[2] + 1.2], RewriteQuery: [Q[0] - 0.3, Q[1] + 2.45, Q[2]], NoAnswer: [-1.2, -0.35, 6.9], END: [E[0] + 0.1, -0.35, E[2] + 1.6],
    },
    tallAnchors: { Generate: [N[0] - 0.5, N[1] - 1.6, N[2] + 1.2], GradeAnswer: [A[0] + 0.3, A[1] - 1.3, A[2] + 1.2] },
    shadow: SHADOW.dark, glass: [1.1, 1.2, 1.4],
    floor: { x: [-17, 23], z: [-20, 13] }, sun: [-9, 16, 9], flood: FLOOD.deep,
  };
}
