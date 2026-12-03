// config.js — every tunable fact about Ember Circuit: the world, the
// track, the cars, the race format and the look. Data only; no logic.
export const VIEW = { width: 1280, height: 720 };
export const WORLD = { width: 2600, height: 1500 };

/** Fixed simulation step, in seconds: 60 updates a second. */
export const STEP = 1 / 60;

/** Laps in a race. */
export const LAPS = 3;

/**
 * Track centreline control points (world coordinates). A closed loop with
 * a long main straight, a hairpin, an S-bend and a fast sweeper — a shape
 * you can recognise from one screenshot.
 */
export const TRACK_POINTS = [
  [330, 1180], [760, 1300], [1180, 1240], [1560, 1330], [1980, 1240],
  [2280, 1080], [2360, 800], [2200, 560], [1900, 420], [1620, 560],
  [1380, 360], [1040, 300], [760, 460], [560, 380], [330, 560],
  [240, 860],
];

export const TRACK = {
  halfWidth: 78,
  samples: 720,
  kerb: 14,
};

export const CAR = {
  length: 46,
  width: 24,
  radius: 20,
  accel: 620,       // px/s^2 on the throttle
  brake: 900,
  reverseAccel: 320,
  maxSpeed: 560,    // px/s (~200 km/h on the readout)
  maxReverse: 160,
  steer: 2.9,       // rad/s at full lock, scaled down with speed
  grip: 6.5,        // lateral velocity damping per second
  offTrackDrag: 2.6, // extra drag multiplier when off the asphalt
  boostAccel: 900,
  boostMaxSpeed: 720,
};

export const BOOST = {
  pads: [0.18, 0.52, 0.84], // fractions of lap length
  padLength: 90,            // px along the track
  nitroMax: 100,
  nitroDrain: 55,           // per second while boosting
  nitroGain: 7,             // per second, +25 per checkpoint
  checkpointBonus: 25,
};

export const RIVALS = [
  { name: 'Vex', color: '#ff5c5c', trim: '#ffd166', offset: -34, skill: 0.97 },
  { name: 'Juno', color: '#7c5cff', trim: '#e0aaff', offset: 34, skill: 0.93 },
  { name: 'Pip', color: '#39d98a', trim: '#d8ffe9', offset: -12, skill: 0.89 },
];

export const PLAYER = { name: 'You', color: '#ffb703', trim: '#fff3c4' };

export const PALETTE = {
  grass: '#2e7d32',
  grassDark: '#276b2b',
  asphalt: '#3a3f46',
  asphaltEdge: '#2c3036',
  kerbA: '#e8e8e8',
  kerbB: '#d23b3b',
  line: '#f5f5f5',
  boost: '#00e5ff',
  boostGlow: 'rgba(0,229,255,0.35)',
  hud: 'rgba(8, 10, 16, 0.72)',
  hudBorder: 'rgba(255, 183, 3, 0.5)',
  text: '#f5f7fa',
  muted: '#b8c4d4',
  gold: '#ffb703',
  speed: '#00e5ff',
  red: '#ff5c5c',
  green: '#39d98a',
};

export const FONT = '"Segoe UI", system-ui, -apple-system, sans-serif';
export const FONT_MONO = '"Consolas", "SF Mono", ui-monospace, monospace';

/** Where the best total race time is kept between visits (this browser). */
export const BEST_KEY = 'ember-circuit.best';

/** px/s shown as km/h: maxSpeed 560 px/s reads as 201 km/h. */
export function kmh(speed) { return Math.round((speed / 560) * 201); }
