// Harbor circuit: segment list with curves, hills, item rows and scenery,
// plus the minimap outline integrated from the same curves.
import { SEG_LEN } from './config.js';

export const segments = [];
export let trackLength = 0;
export const itemBoxes = [];   // {seg, x, taken, respawn}
export const scenery = [];     // {seg, x, kind, seed}
export const minimap = [];     // {x, y} normalized 0..1

function lastY() { return segments.length ? segments[segments.length - 1].y2 : 0; }

function addSegment(curve, y) {
  const n = segments.length;
  segments.push({
    index: n, curve,
    y1: lastY(), y2: y,
    z1: n * SEG_LEN, z2: (n + 1) * SEG_LEN,
    color: Math.floor(n / 3) % 2,
    fog: 0,
  });
}

function addRoad(enter, hold, leave, curve, hill) {
  const startY = lastY();
  const endY = startY + hill * SEG_LEN;
  const total = enter + hold + leave;
  for (let n = 0; n < enter; n++)
    addSegment(curve * (n / enter), startY + (endY - startY) * (n / total));
  for (let n = 0; n < hold; n++)
    addSegment(curve, startY + (endY - startY) * ((enter + n) / total));
  for (let n = 0; n < leave; n++)
    addSegment(curve * (1 - n / leave), startY + (endY - startY) * ((enter + hold + n) / total));
}

export function buildTrack() {
  segments.length = 0; itemBoxes.length = 0; scenery.length = 0; minimap.length = 0;
  // Start straight past the grandstand, then a harbor tour: dock sweepers,
  // a lighthouse hairpin, a bridge climb, neon esses and the home straight.
  addRoad(25, 25, 25, 0, 0);        // start / finish straight
  addRoad(30, 30, 30, 2.2, 4);      // dock sweeper right, gentle climb
  addRoad(25, 25, 25, -3.4, -6);    // container-yard left
  addRoad(20, 20, 20, 0, 10);       // bridge climb
  addRoad(35, 35, 35, 4.6, -12);    // lighthouse hairpin right
  addRoad(25, 25, 25, -2.0, 2);     // marina esses
  addRoad(25, 25, 25, 2.6, 2);
  addRoad(30, 30, 30, -4.2, 8);     // crane corner left, uphill
  addRoad(20, 20, 20, 0, -14);      // drop to the quay
  addRoad(30, 30, 30, 3.2, 0);      // neon market bend
  addRoad(25, 25, 25, -2.8, 4);     // ferry terminal left
  addRoad(30, 30, 30, 0, -4);       // home straight approach
  // Close the loop vertically so the last segment meets the first.
  const dy = -lastY() / segments.length;
  segments.forEach((s, i) => { s.y1 += dy * i; s.y2 += dy * (i + 1); });
  trackLength = segments.length * SEG_LEN;

  // 12 item-box rows of 3, spread around the lap (36 boxes in all).
  for (let row = 0; row < 12; row++) {
    const seg = Math.floor((row + 0.5) * segments.length / 12);
    for (const x of [-0.55, 0, 0.55])
      itemBoxes.push({ seg, x, taken: false, respawn: 0, spin: row });
  }
  // Scenery: lamps, containers, cranes, boats, signs, palms on both verges.
  const kinds = ['lamp', 'container', 'sign', 'lamp', 'crane', 'boat', 'palm', 'container'];
  for (let i = 4; i < segments.length; i += 4) {
    const side = (i / 4) % 2 === 0 ? -1 : 1;
    scenery.push({ seg: i, x: side * (2.1 + ((i * 37) % 10) / 8),
                   kind: kinds[(i / 4) % kinds.length], seed: i * 7919 });
    if (i % 12 === 0)
      scenery.push({ seg: i + 2, x: -side * 2.6, kind: 'lamp', seed: i * 104729 });
  }
  buildMinimap();
}

function buildMinimap() {
  let x = 0, y = 0, heading = -Math.PI / 2;
  const pts = [];
  for (const s of segments) {
    heading += s.curve * 0.011;
    x += Math.cos(heading); y += Math.sin(heading);
    pts.push({ x, y });
  }
  // Distribute the closure error so the outline is a proper loop.
  const ex = pts[pts.length - 1].x, ey = pts[pts.length - 1].y;
  pts.forEach((p, i) => { const f = i / pts.length; p.x -= ex * f; p.y -= ey * f; });
  const xs = pts.map(p => p.x), ys = pts.map(p => p.y);
  const minX = Math.min(...xs), maxX = Math.max(...xs);
  const minY = Math.min(...ys), maxY = Math.max(...ys);
  const span = Math.max(maxX - minX, maxY - minY) || 1;
  for (const p of pts)
    minimap.push({ x: 0.5 + (p.x - (minX + maxX) / 2) / span,
                   y: 0.5 + (p.y - (minY + maxY) / 2) / span });
}

export function segmentAt(z) {
  const n = segments.length;
  const idx = Math.floor(z / SEG_LEN) % n;
  return segments[idx < 0 ? idx + n : idx];
}
export function wrapZ(z) {
  return ((z % trackLength) + trackLength) % trackLength;
}
// Signed distance from a to b along the loop, in (-L/2, L/2].
export function deltaZ(a, b) {
  let d = wrapZ(b) - wrapZ(a);
  if (d > trackLength / 2) d -= trackLength;
  if (d < -trackLength / 2) d += trackLength;
  return d;
}
