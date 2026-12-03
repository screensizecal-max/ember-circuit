// world.js — Ember Circuit's race simulation: car physics, the AI
// rivals, laps and checkpoints, boost pads, nitro and the finish.
import { STEP, LAPS, CAR, TRACK, BOOST, RIVALS, PLAYER } from './config.js';
import { buildTrack, nearestOnTrack, pointAt, turnAhead } from './track.js';
import { createState, makeCar, saveBest } from './state.js';
import { mulberry32 } from './rng.js';

export const EVENT_BEEP = 'beep';
export const EVENT_GO = 'go';
export const EVENT_CHECKPOINT = 'checkpoint';
export const EVENT_LAP = 'lap';
export const EVENT_FINISH = 'finish';
export const EVENT_BOOST = 'boost';
export const EVENT_BUMP = 'bump';

const TAU = Math.PI * 2;

function angleDiff(a, b) {
  let d = (a - b) % TAU;
  if (d > Math.PI) d -= TAU;
  if (d < -Math.PI) d += TAU;
  return d;
}

export function createWorld(seed) {
  const track = buildTrack();
  const state = createState();
  state.seed = seed;
  const rng = mulberry32(seed);
  const world = { state, track, rng };

  function gridSpot(i, behind) {
    // Cars line up just behind the start/finish line, two abreast.
    const idx = (track.count - behind) % track.count;
    const p = track.samples[idx];
    const t = track.tangents[idx];
    const lat = i % 2 === 0 ? -34 : 34;
    const x = p[0] + -t[1] * lat;
    const y = p[1] + t[0] * lat;
    return { x, y, heading: Math.atan2(t[1], t[0]), index: idx };
  }

  world.reset = function reset() {
    const defs = [PLAYER, ...RIVALS];
    state.cars = defs.map((d, i) => {
      const spot = gridSpot(i, 26 + Math.floor(i / 2) * 56);
      const car = makeCar(d, spot.x, spot.y, spot.heading);
      car.trackIndex = spot.index;
      return car;
    });
    state.player = state.cars[0];
    state.screen = 'title';
    state.countdown = 0;
    state.raceTime = 0;
    state.position = 4;
    state.newBest = false;
    state.time = 0;
    state.skids = [];
    state.particles = [];
    state.message = null;
    state.goFlash = 0;
  };

  world.begin = function begin() {
    world.reset();
    state.screen = 'countdown';
    state.countdown = 3.6;
  };

  function onPad(car) {
    const lapFrac = car.lapDist / track.length;
    for (const f of BOOST.pads) {
      const d = Math.abs(lapFrac - f) * track.length;
      if (d < BOOST.padLength / 2 && Math.abs(car.lateral) < TRACK.halfWidth) return true;
    }
    return false;
  }

  function noteCheckpoint(car, events) {
    const frac = car.lapDist / track.length;
    const marks = [0.25, 0.5, 0.75];
    for (let i = 0; i < 3; i++) {
      if (!car.checkpoints[i] && frac >= marks[i]) {
        car.checkpoints[i] = true;
        if (car.isPlayer) {
          car.nitro = Math.min(BOOST.nitroMax, car.nitro + BOOST.checkpointBonus);
          events.push(EVENT_CHECKPOINT);
        }
      }
    }
  }

  function crossLine(car, events) {
    // lapDist wrapped past the line: count the lap only if the car drove
    // the whole lap (all three checkpoints), so cutting the line backwards
    // or spinning across it cannot farm laps.
    if (car.checkpoints.every(Boolean)) {
      car.lap += 1;
      const lapTime = state.raceTime - car.lapStart;
      car.lapStart = state.raceTime;
      car.lastLap = lapTime;
      if (!car.bestLap || lapTime < car.bestLap) car.bestLap = lapTime;
      if (car.isPlayer) events.push(EVENT_LAP);
    }
    car.checkpoints = [false, false, false];
  }

  function driveCar(car, dt, steer, throttle, brake, nitro, events) {
    const fx = Math.cos(car.heading);
    const fy = Math.sin(car.heading);
    // Forward speed along the car's nose.
    let fwd = car.vx * fx + car.vy * fy;
    const rx = -fy;
    const ry = fx;
    let lat = car.vx * rx + car.vy * ry;

    const pad = onPad(car);
    const boosting = (nitro && car.nitro > 0) || pad;
    car.boosting = boosting;
    if (nitro && car.nitro > 0) car.nitro = Math.max(0, car.nitro - BOOST.nitroDrain * dt);
    else car.nitro = Math.min(BOOST.nitroMax, car.nitro + BOOST.nitroGain * dt);

    const top = boosting ? CAR.boostMaxSpeed : CAR.maxSpeed;
    const accel = boosting ? CAR.boostAccel : CAR.accel;
    if (throttle > 0 && fwd < top) {
      car.vx += fx * accel * throttle * dt;
      car.vy += fy * accel * throttle * dt;
    }
    if (brake > 0) {
      if (fwd > 5) {
        car.vx -= fx * CAR.brake * dt;
        car.vy -= fy * CAR.brake * dt;
      } else {
        car.vx -= fx * CAR.reverseAccel * dt;
        car.vy -= fy * CAR.reverseAccel * dt;
      }
    }
    // Steering bites harder at speed, and a hard steer at speed drifts.
    const speed = Math.hypot(car.vx, car.vy);
    const steerAuthority = Math.min(1, speed / 180) * (speed > top * 0.92 ? 0.75 : 1);
    car.heading += steer * CAR.steer * steerAuthority * dt * (fwd < 0 ? -1 : 1);
    const hardSteer = Math.abs(steer) > 0.7 && speed > 300;
    car.drift = hardSteer ? Math.min(1, car.drift + dt * 3) : Math.max(0, car.drift - dt * 4);
    // Grip: kill lateral velocity, less so while drifting (the slide reads).
    const grip = CAR.grip * (car.drift > 0.3 ? 0.45 : 1);
    lat *= Math.exp(-grip * dt);
    fwd = car.vx * fx + car.vy * fy;
    car.vx = fx * fwd + rx * lat;
    car.vy = fy * fwd + ry * lat;
    // Off-track: grass drags hard and caps speed.
    const off = Math.abs(car.lateral) > TRACK.halfWidth - 8;
    car.offTrack = off;
    const drag = off ? CAR.offTrackDrag : 0.35;
    const damp = Math.exp(-drag * dt);
    car.vx *= damp;
    car.vy *= damp;
    car.speed = Math.hypot(car.vx, car.vy);
    car.x += car.vx * dt;
    car.y += car.vy * dt;

    // Track progress: nearest sample, signed delta, wrapped.
    const near = nearestOnTrack(track, car.x, car.y, car.trackIndex);
    let delta = near.index - car.trackIndex;
    if (delta > track.count / 2) delta -= track.count;
    if (delta < -track.count / 2) delta += track.count;
    car.trackIndex = near.index;
    car.lateral = near.lateral;
    const sampleLen = track.length / track.count;
    car.lapDist = (car.lapDist || 0) + delta * sampleLen;
    if (car.lapDist >= track.length) {
      car.lapDist -= track.length;
      crossLine(car, events);
    } else if (car.lapDist < 0) {
      car.lapDist += track.length;
    }
    car.progress = car.lap * track.length + car.lapDist;
    noteCheckpoint(car, events);

    if (car.drift > 0.4 && speed > 200) {
      state.skids.push({ x: car.x - fx * 14, y: car.y - fy * 14, heading: car.heading, life: 1 });
      if (state.skids.length > 220) state.skids.shift();
    }
    if (car.offTrack && speed > 120) {
      state.particles.push({ x: car.x, y: car.y, vx: -car.vx * 0.1, vy: -car.vy * 0.1, life: 0.5, maxLife: 0.5, color: '#a1887f', size: 5 });
    }
    if (car.boosting && speed > 200) {
      state.particles.push({ x: car.x - fx * 26, y: car.y - fy * 26, vx: -fx * 120, vy: -fy * 120, life: 0.3, maxLife: 0.3, color: '#00e5ff', size: 4 });
    }
  }

  function driveAI(car, dt, events) {
    // Chase a point ahead on the centreline, at this rival's own line.
    const look = 14 + Math.round(car.speed / 40);
    const target = pointAt(track, (car.trackIndex + look) / track.count);
    const tx = target.p[0] + -target.t[1] * car.offset;
    const ty = target.p[1] + target.t[0] * car.offset;
    const want = Math.atan2(ty - car.y, tx - car.x);
    const steer = Math.max(-1, Math.min(1, angleDiff(want, car.heading) * 2.2));
    // Brake for sharp corners: the tighter the turn ahead, the slower.
    const turn = Math.abs(turnAhead(track, car.trackIndex, 260));
    let skill = car.skill;
    const gap = state.player.progress - car.progress;
    if (gap > 400) skill += 0.07;       // rubber band: catch up
    else if (gap < -400) skill -= 0.06; // and ease off when ahead
    const cornerSpeed = 1 - Math.min(0.55, turn * 1.1);
    const targetSpeed = CAR.maxSpeed * skill * cornerSpeed;
    const throttle = car.speed < targetSpeed ? 1 : 0;
    const brake = car.speed > targetSpeed * 1.08 && Math.abs(steer) > 0.4 ? 1 : 0;
    driveCar(car, dt, steer, throttle, brake, false, events);
  }

  function collideCars(events) {
    const cars = state.cars;
    let bumped = false;
    for (let i = 0; i < cars.length; i++) {
      for (let j = i + 1; j < cars.length; j++) {
        const a = cars[i];
        const b = cars[j];
        const dx = b.x - a.x;
        const dy = b.y - a.y;
        const d = Math.hypot(dx, dy);
        const min = CAR.radius * 2 - 4;
        if (d > 0.01 && d < min) {
          const push = (min - d) / 2;
          const nx = dx / d;
          const ny = dy / d;
          a.x -= nx * push; a.y -= ny * push;
          b.x += nx * push; b.y += ny * push;
          const av = a.vx * nx + a.vy * ny;
          const bv = b.vx * nx + b.vy * ny;
          const swap = (av - bv) * 0.4;
          a.vx -= nx * swap; a.vy -= ny * swap;
          b.vx += nx * swap; b.vy += ny * swap;
          bumped = true;
        }
      }
    }
    if (bumped && state.screen === 'play') events.push(EVENT_BUMP);
  }

  world.step = function step(dt, input) {
    state.time += dt;
    const events = [];
    // Fade particles and skid marks.
    for (const p of state.particles) { p.x += p.vx * dt; p.y += p.vy * dt; p.life -= dt; }
    state.particles = state.particles.filter((p) => p.life > 0);
    for (const s of state.skids) s.life -= dt * 0.25;
    state.skids = state.skids.filter((s) => s.life > 0);
    if (state.message && state.time > state.message.until) state.message = null;
    if (state.goFlash > 0) state.goFlash -= dt;

    if (state.screen === 'countdown') {
      const prev = Math.ceil(state.countdown);
      state.countdown -= dt;
      const now = Math.ceil(state.countdown);
      if (now !== prev && now >= 1) events.push(EVENT_BEEP);
      if (state.countdown <= 0) {
        state.screen = 'play';
        state.goFlash = 1;
        events.push(EVENT_GO);
      }
      return events;
    }
    if (state.screen !== 'play') return events;

    state.raceTime += dt;
    const p = state.player;
    // Keyboard: Up/W throttle, Down/S brake/reverse, Left/Right steer.
    // Pointer: hold to throttle, steer toward the pointer's x position.
    let steer = input.mx;
    let throttle = input.my < 0 ? 1 : 0;
    let brake = input.my > 0 ? 1 : 0;
    if (input.pointerHeld && input.pointer && input.mx === 0 && input.my === 0) {
      steer = Math.max(-1, Math.min(1, (input.pointer.x - 640) / 320));
      throttle = 1;
    }
    driveCar(p, dt, steer, throttle, brake, input.boost || false, events);
    for (const car of state.cars) {
      if (!car.isPlayer) driveAI(car, dt, events);
    }
    collideCars(events);

    // Position: finished cars first (by finish time), then by progress.
    const ranked = [...state.cars].sort((a, b) => {
      if (a.finished && b.finished) return a.finishTime - b.finishTime;
      if (a.finished) return -1;
      if (b.finished) return 1;
      return b.progress - a.progress;
    });
    state.position = ranked.indexOf(p) + 1;

    // Finish: player completes the laps.
    if (!p.finished && p.lap >= LAPS) {
      p.finished = true;
      p.finishTime = state.raceTime;
      state.screen = 'finish';
      if (!state.best || state.raceTime < state.best) {
        state.best = state.raceTime;
        state.newBest = true;
        saveBest(state.raceTime);
      }
      events.push(EVENT_FINISH);
    }
    return events;
  };

  /** Space / click: nitro boost (the input layer sets input.boost). */
  world.boost = function boost() {};

  world.reset();
  return world;
}
