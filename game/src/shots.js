// shots.js — deterministic staged scenes for the 4 screenshots. Each shot
// is a real race state reached by driving the real physics forward with a
// fixed seed and an autopilot, so the pictures are true renders of the
// game, not mock-ups.
//   ?shot=title   Title card over the whole circuit
//   ?shot=start   Cars on the grid, countdown showing
//   ?shot=play    Lap 2, mid-corner at speed, rivals close
//   ?shot=finish  Finish card with total time and best lap
import { STEP, CAR } from './config.js';
import { pointAt, turnAhead } from './track.js';
import { EVENT_FINISH } from './world.js';

const TAU = Math.PI * 2;

function angleDiff(a, b) {
  let d = (a - b) % TAU;
  if (d > Math.PI) d -= TAU;
  if (d < -Math.PI) d += TAU;
  return d;
}

/** Drive the player's car like a good racer: chase the centreline ahead. */
function autopilotInput(world) {
  const { state, track } = world;
  const car = state.player;
  const look = 16 + Math.round(car.speed / 40);
  const target = pointAt(track, (car.trackIndex + look) / track.count);
  const want = Math.atan2(target.p[1] - car.y, target.p[0] - car.x);
  const steer = Math.max(-1, Math.min(1, angleDiff(want, car.heading) * 2.4));
  const turn = Math.abs(turnAhead(track, car.trackIndex, 260));
  const targetSpeed = CAR.maxSpeed * (1 - Math.min(0.5, turn * 1.0));
  const throttle = car.speed < targetSpeed ? 1 : 0;
  const brake = car.speed > targetSpeed * 1.1 && Math.abs(steer) > 0.4 ? 1 : 0;
  return { mx: steer, my: throttle ? -1 : brake ? 1 : 0, pointer: null, pointerHeld: false, boost: car.nitro > 60 && turn < 0.1 };
}

function stepFor(world, seconds, inputFn) {
  const steps = Math.round(seconds / STEP);
  let events = [];
  for (let i = 0; i < steps; i++) {
    events = world.step(STEP, inputFn ? inputFn(world) : { mx: 0, my: 0, pointer: null, pointerHeld: false, boost: false });
    if (events.includes(EVENT_FINISH)) break;
  }
  return events;
}

/**
 * Set `world` to the named scene and return the screen to draw.
 * `world` is the object createWorld returns; its state is mutated in place.
 */
export function stageShot(name, world) {
  const { state } = world;
  state.best = 95.432;
  if (name === 'title') {
    world.reset();
    state.best = 95.432;
    return { screen: 'title' };
  }
  world.begin();
  if (name === 'start') {
    // Cars on the grid, countdown at "3" — the cover shot.
    state.countdown = 2.9;
    return { screen: 'countdown' };
  }
  // Drive through the countdown, then race with the autopilot.
  stepFor(world, 4, () => ({ mx: 0, my: 0, pointer: null, pointerHeld: false, boost: false }));
  if (name === 'play') {
    // Race until lap 2 and past 25 seconds: mid-corner, at speed, with
    // the field still close.
    let guard = 0;
    while ((state.player.lap < 1 || state.raceTime < 26) && guard < 9000) {
      world.step(STEP, autopilotInput(world));
      guard++;
    }
    return { screen: state.screen };
  }
  if (name === 'finish') {
    // Race the full 3 laps to the finish card.
    let guard = 0;
    while (state.screen !== 'finish' && guard < 20000) {
      world.step(STEP, autopilotInput(world));
      guard++;
    }
    return { screen: state.screen };
  }
  world.reset();
  return { screen: 'title' };
}
