// Ember Circuit — the track. A closed Catmull-Rom spline through the
// control points in config.js, sampled into a lookup table the car, the
// rivals, the checkpoints and the renderer all share.
import { TRACK } from './config.js';

// One Catmull-Rom segment between p1 and p2, guided by p0 and p3.
function splinePoint(p0, p1, p2, p3, t) {
  const t2 = t * t;
  const t3 = t2 * t;
  return [
    0.5 * (2 * p1[0] + (-p0[0] + p2[0]) * t + (2 * p0[0] - 5 * p1[0] + 4 * p2[0] - p3[0]) * t2 + (-p0[0] + 3 * p1[0] - 3 * p2[0] + p3[0]) * t3),
    0.5 * (2 * p1[1] + (-p0[1] + p2[1]) * t + (2 * p0[1] - 5 * p1[1] + 4 * p2[1] - p3[1]) * t2 + (-p0[1] + 3 * p1[1] - 3 * p2[1] + p3[1]) * t3),
  ];
}

// Sample the closed loop into N evenly spaced points with a heading each.
// Returns { x, y, angle } per sample, angle along the direction of travel.
function buildSamples() {
  const pts = TRACK.points;
  const n = pts.length;
  const per = Math.ceil(TRACK.samples / n);
  const raw = [];
  for (let i = 0; i < n; i += 1) {
    const p0 = pts[(i - 1 + n) % n];
    const p1 = pts[i];
    const p2 = pts[(i + 1) % n];
    const p3 = pts[(i + 2) % n];
    for (let k = 0; k < per; k += 1) raw.push(splinePoint(p0, p1, p2, p3, k / per));
  }
  // Resample by arc length so every sample is the same driving distance.
  const cum = [0];
  for (let i = 1; i <= raw.length; i += 1) {
    const a = raw[i - 1];
    const b = raw[i % raw.length];
    cum.push(cum[i - 1] + Math.hypot(b[0] - a[0], b[1] - a[1]));
  }
  const total = cum[raw.length];
  const out = [];
  let j = 0;
  for (let i = 0; i < TRACK.samples; i += 1) {
    const target = (total * i) / TRACK.samples;
    while (j < raw.length - 1 && cum[j + 1] < target) j += 1;
    const span = cum[j + 1] - cum[j] || 1;
    const f = (target - cum[j]) / span;
    const a = raw[j];
    const b = raw[(j + 1) % raw.length];
    const x = a[0] + (b[0] - a[0]) * f;
    const y = a[1] + (b[1] - a[1]) * f;
    const nx = raw[(j + 2) % raw.length];
    out.push({ x, y, angle: Math.atan2(nx[1] - a[1], nx[0] - a[0]), dist: total });
  }
  return out;
}

export const SAMPLES = buildSamples();
export const TRACK_LENGTH = SAMPLES[0].dist;
export const CHECKPOINTS = TRACK.checkpoints.map((f) => Math.floor(f * SAMPLES.length));

// Nearest sample to a point, with the lateral distance from the centreline.
// The search starts from a hint (the last known index) and scans a window,
// which keeps it cheap and stops it jumping across the loop.
export function nearestSample(x, y, hint) {
  const n = SAMPLES.length;
  let best = hint;
  let bestD = Infinity;
  for (let k = -40; k <= 40; k += 1) {
    const i = (hint + k + n) % n;
    const s = SAMPLES[i];
    const d = (s.x - x) * (s.x - x) + (s.y - y) * (s.y - y);
    if (d < bestD) { bestD = d; best = i; }
  }
  // If the window found nothing close (teleport or first frame), scan all.
  if (bestD > 120 * 120) {
    for (let i = 0; i < n; i += 1) {
      const s = SAMPLES[i];
      const d = (s.x - x) * (s.x - x) + (s.y - y) * (s.y - y);
      if (d < bestD) { bestD = d; best = i; }
    }
  }
  return { index: best, distance: Math.sqrt(bestD) };
}

export function sampleAt(progress) {
  const n = SAMPLES.length;
  const i = ((Math.floor(progress) % n) + n) % n;
  return SAMPLES[i];
}

// Point at a lateral offset from a sample (negative = left of travel).
export function offsetPoint(sample, offset) {
  const nx = -Math.sin(sample.angle);
  const ny = Math.cos(sample.angle);
  return { x: sample.x + nx * offset, y: sample.y + ny * offset };
}

export function isOnTrack(x, y, hint) {
  return nearestSample(x, y, hint).distance <= TRACK.halfWidth;
}
