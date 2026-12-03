// state.js — the race state: cars, laps, times, checkpoints, boost and
// the screen the game is on. Pure data plus the best-time save.
import { BEST_KEY } from './config.js';

export function loadBest() {
  try {
    const v = Number(localStorage.getItem(BEST_KEY));
    return Number.isFinite(v) && v > 0 ? v : null;
  } catch { return null; }
}

export function saveBest(t) {
  try { localStorage.setItem(BEST_KEY, String(t)); } catch { /* private mode */ }
}

/** A car: position, heading, velocity, lap bookkeeping, boost. */
export function makeCar(def, x, y, heading) {
  return {
    name: def.name,
    color: def.color,
    trim: def.trim,
    x, y,
    heading,
    vx: 0, vy: 0,
    speed: 0,
    trackIndex: 0,
    lateral: 0,
    lap: 0,
    lapStart: 0,
    lastLap: null,
    bestLap: null,
    checkpoints: [false, false, false],
    progress: 0,      // laps * trackLength + distance along current lap
    finished: false,
    finishTime: null,
    nitro: 100,
    boosting: false,
    offTrack: false,
    drift: 0,         // 0..1, how hard the car is sliding
    skill: def.skill || 1,
    offset: def.offset || 0,
    isPlayer: def.name === 'You',
  };
}

export function createState() {
  return {
    screen: 'title', // title | countdown | play | paused | finish
    cars: [],
    player: null,
    countdown: 0,
    raceTime: 0,
    position: 4,
    best: loadBest(),
    newBest: false,
    time: 0,
    seed: 1,
    skids: [],      // fading tyre marks {x,y,heading,life}
    particles: [],  // dust / smoke puffs {x,y,vx,vy,life,maxLife,color,size}
    message: null,  // centre-screen flash {text, until}
    goFlash: 0,
  };
}

/** Format seconds as M:SS.mmm — the race clock and lap times. */
export function fmtTime(t) {
  if (t === null || t === undefined) return '--:--.---';
  const m = Math.floor(t / 60);
  const s = t - m * 60;
  return `${m}:${s.toFixed(3).padStart(6, '0')}`;
}

export function ordinal(n) {
  return n === 1 ? '1st' : n === 2 ? '2nd' : n === 3 ? '3rd' : `${n}th`;
}
