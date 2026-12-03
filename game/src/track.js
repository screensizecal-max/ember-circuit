// track.js — the closed-loop circuit: a Catmull-Rom spline through the
// control points, sampled densely so the game can ask "where on the track
// is this point?" and "how far along the lap is it?" in constant time.
import { TRACK_POINTS, TRACK } from './config.js';

function catmullRom(p0, p1, p2, p3, t) {
  const t2 = t * t;
  const t3 = t2 * t;
  return [
    0.5 * ((2 * p1[0]) + (-p0[0] + p2[0]) * t + (2 * p0[0] - 5 * p1[0] + 4 * p2[0] - p3[0]) * t2 + (-p0[0] + 3 * p1[0] - 3 * p2[0] + p3[0]) * t3),
    0.5 * ((2 * p1[1]) + (-p0[1] + p2[1]) * t + (2 * p0[1] - 5 * p1[1] + 4 * p2[1] - p3[1]) * t2 + (-p0[1] + 3 * p1[1] - 3 * p2[1] + p3[1]) * t3),
  ];
}

/** Build the sampled centreline: points, tangents, cumulative length. */
export function buildTrack() {
  const pts = TRACK_POINTS;
  const n = pts.length;
  const raw = [];
  const per = 24; // samples per segment
  for (let i = 0; i < n; i++) {
    const p0 = pts[(i - 1 + n) % n];
    const p1 = pts[i];
    const p2 = pts[(i + 1) % n];
    const p3 = pts[(i + 2) % n];
    for (let j = 0; j < per; j++) raw.push(catmullRom(p0, p1, p2, p3, j / per));
  }
  // Resample to exactly TRACK.samples evenly-spaced points.
  const total = raw.length;
  const cum = [0];
  for (let i = 1; i <= total; i++) {
    const a = raw[i - 1];
    const b = raw[i % total];
    cum.push(cum[i - 1] + Math.hypot(b[0] - a[0], b[1] - a[1]));
  }
  const length = cum[total];
  const samples = [];
  let seg = 0;
  for (let s = 0; s < TRACK.samples; s++) {
    const d = (s / TRACK.samples) * length;
    while (seg < total - 1 && cum[seg + 1] < d) seg++;
    const a = raw[seg];
    const b = raw[(seg + 1) % total];
    const span = cum[seg + 1] - cum[seg] || 1;
    const t = (d - cum[seg]) / span;
    samples.push([a[0] + (b[0] - a[0]) * t, a[1] + (b[1] - a[1]) * t]);
  }
  const tangents = samples.map((p, i) => {
    const q = samples[(i + 1) % samples.length];
    const r = samples[(i - 1 + samples.length) % samples.length];
    const dx = q[0] - r[0];
    const dy = q[1] - r[1];
    const len = Math.hypot(dx, dy) || 1;
    return [dx / len, dy / len];
  });
  return { samples, tangents, length, count: samples.length };
}

/**
 * Nearest centreline sample to (x, y), searching a window around `hint`
 * (the last known index). Cars move continuously, so the window is plenty.
 * Returns { index, dist, lateral } where lateral is signed distance from
 * the centreline (positive = left of the driving direction).
 */
export function nearestOnTrack(track, x, y, hint) {
  const { samples, tangents, count } = track;
  let best = hint;
  let bestD = Infinity;
  const W = 40;
  for (let k = -W; k <= W; k++) {
    const i = (((hint + k) % count) + count) % count;
    const dx = x - samples[i][0];
    const dy = y - samples[i][1];
    const d = dx * dx + dy * dy;
    if (d < bestD) { bestD = d; best = i; }
  }
  const t = tangents[best];
  const dx = x - samples[best][0];
  const dy = y - samples[best][1];
  // Left normal of the tangent is (-ty, tx).
  const lateral = dx * -t[1] + dy * t[0];
  return { index: best, dist: Math.sqrt(bestD), lateral };
}

/** Point and tangent at a fraction (0..1) of the lap. */
export function pointAt(track, frac) {
  const f = ((frac % 1) + 1) % 1;
  const i = Math.floor(f * track.count) % track.count;
  return { p: track.samples[i], t: track.tangents[i], index: i };
}

/** Curvature ahead: how sharply the track turns in the next `ahead` px. */
export function turnAhead(track, index, aheadPx) {
  const step = Math.max(1, Math.round(aheadPx / (track.length / track.count)));
  const a = track.tangents[index];
  const b = track.tangents[(index + step) % track.count];
  return Math.atan2(a[0] * b[1] - a[1] * b[0], a[0] * b[0] + a[1] * b[1]);
}
