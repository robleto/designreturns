/**
 * Generates lib/us-dots.json: a dot-matrix US map for the sector explorer.
 *
 * us-atlas ships states pre-projected with geoAlbersUsa into a 975×610 plane
 * (Alaska and Hawaii inset), so this is plain planar point-in-polygon on a
 * grid. Run once with `npm run build:map`; the output is committed.
 */
import fs from "node:fs";
import path from "node:path";
import { feature } from "topojson-client";
import type { Topology, GeometryCollection } from "topojson-specification";
import { STATE_CODES, US_STATES } from "../lib/us-states";

const STEP = 9; // grid spacing in map units
const WIDTH = 975;
const HEIGHT = 610;

const topo = JSON.parse(
  fs.readFileSync(path.join(process.cwd(), "node_modules/us-atlas/states-albers-10m.json"), "utf8"),
) as Topology<{ states: GeometryCollection<{ name: string }> }>;

const states = feature(topo, topo.objects.states).features;

type Ring = number[][];
function inRing([x, y]: number[], ring: Ring): boolean {
  let inside = false;
  for (let i = 0, j = ring.length - 1; i < ring.length; j = i++) {
    const [xi, yi] = ring[i];
    const [xj, yj] = ring[j];
    if (yi > y !== yj > y && x < ((xj - xi) * (y - yi)) / (yj - yi) + xi) inside = !inside;
  }
  return inside;
}
function inPolygon(pt: number[], rings: Ring[]): boolean {
  if (!inRing(pt, rings[0])) return false;
  for (let k = 1; k < rings.length; k++) if (inRing(pt, rings[k])) return false;
  return true;
}

const byFips = new Map<string, number>(STATE_CODES.map((code, i) => [US_STATES[code].fips, i]));
const polys: { idx: number; polygons: Ring[][] }[] = [];
for (const f of states) {
  const idx = byFips.get(String(f.id));
  if (idx === undefined) continue; // territories
  const g = f.geometry;
  const polygons = g.type === "Polygon" ? [g.coordinates] : g.type === "MultiPolygon" ? g.coordinates : [];
  polys.push({ idx, polygons: polygons as Ring[][] });
}

const dots: [number, number, number][] = [];
for (let y = STEP / 2; y < HEIGHT; y += STEP) {
  for (let x = STEP / 2; x < WIDTH; x += STEP) {
    const hit = polys.find((p) => p.polygons.some((rings) => inPolygon([x, y], rings)));
    if (hit) dots.push([x, y, hit.idx]);
  }
}

// Anchor each state at the dot nearest its dot-mean, so the anchor always sits
// inside the state (Michigan, Florida). Tiny states with no dot fall back to
// the centroid of their first ring.
const anchors = STATE_CODES.map((code, idx) => {
  const own = dots.filter((d) => d[2] === idx);
  if (own.length) {
    const mx = own.reduce((s, d) => s + d[0], 0) / own.length;
    const my = own.reduce((s, d) => s + d[1], 0) / own.length;
    const best = own.reduce((a, d) => (Math.hypot(d[0] - mx, d[1] - my) < Math.hypot(a[0] - mx, a[1] - my) ? d : a));
    return { code, x: best[0], y: best[1] };
  }
  const ring = polys.find((p) => p.idx === idx)!.polygons[0][0];
  const x = ring.reduce((s, p) => s + p[0], 0) / ring.length;
  const y = ring.reduce((s, p) => s + p[1], 0) / ring.length;
  return { code, x: Math.round(x * 10) / 10, y: Math.round(y * 10) / 10 };
});

const out = { width: WIDTH, height: HEIGHT, step: STEP, states: STATE_CODES, anchors, dots };
fs.writeFileSync(path.join(process.cwd(), "lib/us-dots.json"), JSON.stringify(out));
console.log(`Wrote lib/us-dots.json — ${dots.length} dots, ${anchors.length} state anchors`);
