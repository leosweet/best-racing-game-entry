// EMBER CIRCUIT track: a closed Catmull-Rom loop baked into evenly spaced
// centreline samples, with checkpoint gates that stop shortcutting.
import { TRACK } from './config.js';

function catmullRom(p0, p1, p2, p3, t) {
  const t2 = t * t;
  const t3 = t2 * t;
  return [
    0.5 * (2 * p1[0] + (-p0[0] + p2[0]) * t + (2 * p0[0] - 5 * p1[0] + 4 * p2[0] - p3[0]) * t2 + (-p0[0] + 3 * p1[0] - 3 * p2[0] + p3[0]) * t3),
    0.5 * (2 * p1[1] + (-p0[1] + p2[1]) * t + (2 * p0[1] - 5 * p1[1] + 4 * p2[1] - p3[1]) * t2 + (-p0[1] + 3 * p1[1] - 3 * p2[1] + p3[1]) * t3),
  ];
}

/** Bake the control points into centreline samples ~sampleStep px apart. */
function bakeCentreline(points, step) {
  const raw = [];
  const n = points.length;
  for (let i = 0; i < n; i += 1) {
    const p0 = points[(i - 1 + n) % n];
    const p1 = points[i];
    const p2 = points[(i + 1) % n];
    const p3 = points[(i + 2) % n];
    for (let t = 0; t < 1; t += 0.02) raw.push(catmullRom(p0, p1, p2, p3, t));
  }
  // Resample by arc length so every sample is `step` px from the last.
  const samples = [raw[0]];
  let carry = 0;
  for (let i = 1; i < raw.length; i += 1) {
    const a = raw[i - 1];
    const b = raw[i];
    let d = Math.hypot(b[0] - a[0], b[1] - a[1]);
    let x = a[0];
    let y = a[1];
    while (carry + d >= step) {
      const f = (step - carry) / d;
      x += (b[0] - x) * f;
      y += (b[1] - y) * f;
      samples.push([x, y]);
      d = Math.hypot(b[0] - x, b[1] - y);
      carry = 0;
    }
    carry += d;
  }
  // Heading (tangent) per sample, and cumulative distance.
  const count = samples.length;
  const headings = new Array(count);
  const dist = new Array(count);
  let total = 0;
  for (let i = 0; i < count; i += 1) {
    const a = samples[(i - 1 + count) % count];
    const b = samples[(i + 1) % count];
    headings[i] = Math.atan2(b[1] - a[1], b[0] - a[0]);
    dist[i] = total;
    total += Math.hypot(samples[(i + 1) % count][0] - samples[i][0], samples[(i + 1) % count][1] - samples[i][1]);
  }
  return { samples, headings, dist, total };
}

export const CENTRELINE = bakeCentreline(TRACK.controlPoints, TRACK.sampleStep);
export const LAP_LENGTH = CENTRELINE.total;
export const SAMPLE_COUNT = CENTRELINE.samples.length;

/** Index of the centreline sample nearest to (x, y). */
export function nearestSample(x, y) {
  let best = 0;
  let bestD = Infinity;
  for (let i = 0; i < SAMPLE_COUNT; i += 1) {
    const s = CENTRELINE.samples[i];
    const dx = s[0] - x;
    const dy = s[1] - y;
    const d = dx * dx + dy * dy;
    if (d < bestD) {
      bestD = d;
      best = i;
    }
  }
  return { index: best, distance: Math.sqrt(bestD) };
}

/** Signed progress delta (px along the lap) between two sample indices. */
export function sampleDelta(from, to) {
  let d = CENTRELINE.dist[to] - CENTRELINE.dist[from];
  const half = LAP_LENGTH / 2;
  if (d > half) d -= LAP_LENGTH;
  if (d < -half) d += LAP_LENGTH;
  return d;
}

/** Gate (checkpoint) index 0..checkpointCount-1 for a sample index. */
export function gateOf(sampleIndex) {
  return Math.floor((sampleIndex / SAMPLE_COUNT) * TRACK.checkpointCount);
}

/** World position + heading of a sample index (for the start grid). */
export function samplePose(index) {
  const s = CENTRELINE.samples[index];
  return { x: s[0], y: s[1], heading: CENTRELINE.headings[index] };
}

/** Start line: sample 0, just before the first control point. */
export function startPose(laneOffset = 0) {
  const p = samplePose(0);
  const nx = Math.cos(p.heading + Math.PI / 2);
  const ny = Math.sin(p.heading + Math.PI / 2);
  return { x: p.x + nx * laneOffset, y: p.y + ny * laneOffset, heading: p.heading };
}
