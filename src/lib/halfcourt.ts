// A half court (50 × 47 ft) seen from behind the half-court line, projected at build time so the SVG lines and the
// player spots share one perspective. u runs across the court (0-50 ft), v from the baseline (0) to half court (47).
export const W = 1000;
// K narrows the court a touch so the painted border fits inside the frame on both sides.
const F = 1200, Z0 = 60, CAM = 62, K = 0.88, NEAR = 48.6;
const zOf = (v: number) => Z0 + (47 - v);
const horizon = 84 - (CAM * F) / zOf(0);
export const H = Math.round(horizon + (CAM * F) / zOf(NEAR)) + 2;
export const project = (u: number, v: number) => {
  const z = zOf(v);
  return { x: W / 2 + (K * (u - 25) * F) / z, y: horizon + (CAM * F) / z, s: 0.7 + 0.3 * (Z0 / z) };
};
const pt = (u: number, v: number) => { const p = project(u, v); return `${p.x.toFixed(1)} ${p.y.toFixed(1)}`; };
const poly = (pts: [number, number][], close = false) => 'M' + pts.map(([u, v]) => pt(u, v)).join('L') + (close ? 'Z' : '');
const arc = (cu: number, cv: number, r: number, a0: number, a1: number, n = 48): [number, number][] =>
  Array.from({ length: n + 1 }, (_, i) => { const a = ((a0 + ((a1 - a0) * i) / n) * Math.PI) / 180; return [cu + r * Math.cos(a), cv + r * Math.sin(a)]; });

const HOOP: [number, number] = [25, 5.25];
// Three-point line: straight 14 ft from the baseline in the corners (3 ft from the sideline), then a 23.75 ft arc.
const a3 = (Math.asin((25 - 3) / 23.75) * 180) / Math.PI;
const threeArc = arc(HOOP[0], HOOP[1], 23.75, 90 + a3, 90 - a3, 64);
export const LINES = {
  floor: poly([[0, 0], [50, 0], [50, 47], [0, 47]], true),
  paint: poly([[17, 0], [33, 0], [33, 19], [17, 19]], true),
  lane: poly([[17, 0], [17, 19], [33, 19], [33, 0]]),
  ft: poly(arc(25, 19, 6, 0, 180)),
  ftBack: poly(arc(25, 19, 6, 180, 360)),
  three: poly([[3, 0], [3, 14] as [number, number], ...threeArc.filter(([, v]) => v >= 14), [47, 14], [47, 0]]),
  ra: poly(arc(HOOP[0], HOOP[1], 4, 0, 180)),
  half: poly([[0, 47], [50, 47]]),
  center: poly(arc(25, 47, 6, 180, 360)),
  centerFill: poly([...arc(25, 47, 6, 180, 360)], true),
  board: poly([[22, 4], [28, 4]]),
  rim: poly(arc(HOOP[0], HOOP[1], 0.75, 0, 360, 24), true),
  ticks: [7, 8, 11, 14].map((v) => poly([[17, v], [16.4, v]]) + poly([[33, v], [33.6, v]])).join(''),
  // Painted border round the whole half court: behind the baseline, down both sidelines and a lip past half court.
  apron: poly([[-3, -4], [53, -4], [53, NEAR], [-3, NEAR]], true),
  // Floorboards: a seam every 9 inches along the length of the court, and one staggered end joint per board.
  planks: Array.from({ length: 66 }, (_, i) => {
    const u = (i + 1) * 0.75, j = ((i * 37) % 41) + 3;
    return poly([[u, 0], [u, 47]]) + poly([[u - 0.75, j], [u, j]]);
  }).join(''),
};
// Five spots: a center on the baseline, a forward on the right block, wings wide on both sides and the point guard
// up top. They are spread so no name label sits under another player from a 360px phone to a wide desktop.
export const SPOTS: { key: string; u: number; v: number }[] = [
  { key: 'PG', u: 25, v: 41 },
  { key: 'SG', u: 47, v: 36 },
  { key: 'SF', u: 3, v: 34.5 },
  { key: 'PF', u: 41.5, v: 10 },
  { key: 'C', u: 16, v: 4 },
];
export const spotXY = SPOTS.map((s) => { const p = project(s.u, s.v); return { key: s.key, x: (p.x / W) * 100, y: (p.y / H) * 100, s: p.s }; });
