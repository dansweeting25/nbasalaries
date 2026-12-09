// Build-time US map for the team maps: lower-48 outline and state borders (simplified, projected once), and
// each arena placed on it. Logos that would overlap are nudged apart and keep a leader line to their city.
import { geoAlbers, geoPath } from 'd3-geo';
import { feature, mesh, merge } from 'topojson-client';
import { presimplify, simplify } from 'topojson-simplify';
import states from 'us-atlas/states-10m.json';

export const W = 975, H = 610;
// Arena coordinates [lon, lat].
export const ARENAS: Record<string, [number, number]> = {
  'atlanta-hawks': [-84.396, 33.757], 'boston-celtics': [-71.062, 42.366], 'brooklyn-nets': [-73.975, 40.683],
  'charlotte-hornets': [-80.839, 35.225], 'chicago-bulls': [-87.674, 41.881], 'cleveland-cavaliers': [-81.688, 41.496],
  'dallas-mavericks': [-96.81, 32.79], 'denver-nuggets': [-105.008, 39.749], 'detroit-pistons': [-83.055, 42.341],
  'golden-state-warriors': [-122.388, 37.768], 'houston-rockets': [-95.362, 29.751], 'indiana-pacers': [-86.155, 39.764],
  'los-angeles-clippers': [-118.341, 33.945], 'los-angeles-lakers': [-118.267, 34.043], 'memphis-grizzlies': [-90.051, 35.138],
  'miami-heat': [-80.188, 25.781], 'milwaukee-bucks': [-87.917, 43.045], 'minnesota-timberwolves': [-93.276, 44.979],
  'new-orleans-pelicans': [-90.082, 29.949], 'new-york-knicks': [-73.993, 40.751], 'oklahoma-city-thunder': [-97.515, 35.463],
  'orlando-magic': [-81.384, 28.539], 'philadelphia-76ers': [-75.172, 39.901], 'phoenix-suns': [-112.071, 33.446],
  'portland-trail-blazers': [-122.667, 45.532], 'sacramento-kings': [-121.5, 38.58], 'san-antonio-spurs': [-98.437, 29.427],
  'toronto-raptors': [-79.379, 43.643], 'utah-jazz': [-111.901, 40.768], 'washington-wizards': [-77.021, 38.898],
};

const topo = presimplify(states as any);
const simple = simplify(topo, 0.6) as any;
const lower48 = (simple.objects.states.geometries as any[]).filter((g) => !['02', '15', '60', '66', '69', '72', '78'].includes(g.id));
const land = merge(simple, lower48 as any);
const borders = mesh(simple, { type: 'GeometryCollection', geometries: lower48 } as any, (a: any, b: any) => a !== b);
const projection = geoAlbers().fitExtent([[20, 30], [W - 20, H - 20]], feature(simple, { type: 'GeometryCollection', geometries: lower48 } as any) as any);
const round = (d: string | null) => (d || '').replace(/(\d+\.\d)\d+/g, '$1');
const path = geoPath(projection);
export const LAND = round(path(land as any));
export const BORDERS = round(path(borders as any));

export const project = (slug: string) => {
  const p = projection(ARENAS[slug]);
  return p ? { x: p[0], y: p[1] } : { x: 0, y: 0 };
};

// Place logos of radius r: start at the city, push overlapping logos apart, pull each back towards its city.
export function place(slugs: string[], r: number, iterations = 240) {
  const pts = slugs.map((s) => { const a = project(s); return { s, ax: a.x, ay: a.y, x: a.x, y: a.y }; });
  const min = r * 2 + 4;
  for (let it = 0; it < iterations; it++) {
    for (let i = 0; i < pts.length; i++) for (let j = i + 1; j < pts.length; j++) {
      const a = pts[i], b = pts[j];
      let dx = b.x - a.x, dy = b.y - a.y, d = Math.hypot(dx, dy);
      if (d >= min) continue;
      if (d < .01) { dx = 1; dy = .3; d = 1; }
      const push = (min - d) / 2;
      a.x -= (dx / d) * push; a.y -= (dy / d) * push;
      b.x += (dx / d) * push; b.y += (dy / d) * push;
    }
    for (const p of pts) { p.x += (p.ax - p.x) * .04; p.y += (p.ay - p.y) * .04; }
  }
  return pts.map((p) => ({ ...p, moved: Math.hypot(p.x - p.ax, p.y - p.ay) > r * .6 }));
}
