// main.js — wires Ember Circuit together: the fixed-step loop, keyboard
// and pointer input, engine sound, the best-time save, and the ?shot=
// staging used for the screenshots.
import { STEP, VIEW } from './config.js';
import { createWorld, EVENT_BEEP, EVENT_GO, EVENT_CHECKPOINT, EVENT_LAP, EVENT_FINISH, EVENT_BOOST, EVENT_BUMP } from './world.js';
import { render, W, H } from './render.js';
import { sfx, setMuted, isMuted, engineStart, engineUpdate, engineStop } from './audio.js';
import { createInput } from './input.js';
import { stageShot } from './shots.js';
import { loadBest, fmtTime } from './state.js';

const $ = (id) => document.getElementById(id);
const canvas = $('game');
const ctx = canvas.getContext('2d');
canvas.width = W;
canvas.height = H;

const params = new URLSearchParams(location.search);
const shotName = params.get('shot');
const isShot = !!shotName && ['title', 'start', 'play', 'finish'].includes(shotName);

const world = createWorld(isShot ? 1 : (Date.now() % 2147483647));
const state = world.state;
window.__ember = { world, state };
state.best = loadBest();
if (isShot) setMuted(true);

const { input, attach } = createInput(canvas);

function playEvents(events) {
  for (const e of events) {
    if (e === EVENT_BEEP) sfx.beep();
    else if (e === EVENT_GO) { sfx.go(); engineStart(); }
    else if (e === EVENT_CHECKPOINT) sfx.checkpoint();
    else if (e === EVENT_LAP) sfx.lap();
    else if (e === EVENT_BOOST) sfx.boost();
    else if (e === EVENT_BUMP) sfx.bump();
    else if (e === EVENT_FINISH) { sfx.finish(); engineStop(); }
  }
}

function setStatus() {
  const el = $('status');
  if (!el) return;
  el.textContent = state.screen === 'finish'
    ? `Finished. Total time ${fmtTime(state.player.finishTime)}. Best lap ${fmtTime(state.player.bestLap)}. Press Enter to race again.`
    : state.screen === 'title'
      ? 'Ember Circuit. Press Enter to start the race.'
      : state.screen === 'countdown'
        ? 'Get ready…'
        : `Lap ${Math.min(state.player.lap + 1, 3)} of 3. Position ${state.position}. Speed ${Math.round((state.player.speed / 560) * 201)} km/h.`;
}

if (isShot) {
  const staged = stageShot(shotName, world);
  render(ctx, state, world.track, 1.2);
  setStatus();
  document.title = `Ember Circuit — ${shotName}`;
  window.__shotReady = true;
} else {
  attach(
    () => { // Space or click: nitro (the boost itself is in world.step)
      if (state.screen === 'title' || state.screen === 'finish') { world.begin(); setStatus(); return; }
    },
    () => { // Enter: start / restart
      if (state.screen === 'title' || state.screen === 'finish') { world.begin(); setStatus(); }
    },
    () => { // P: pause
      if (state.screen === 'play') state.screen = 'paused';
      else if (state.screen === 'paused') state.screen = 'play';
      setStatus();
    },
    () => { // M: mute
      setMuted(!isMuted());
      const btn = $('soundBtn');
      if (btn) btn.textContent = isMuted() ? 'Sound off' : 'Sound on';
    },
  );
  const soundBtn = $('soundBtn');
  if (soundBtn) {
    soundBtn.addEventListener('click', () => {
      setMuted(!isMuted());
      soundBtn.textContent = isMuted() ? 'Sound off' : 'Sound on';
    });
  }
  const startBtn = $('startBtn');
  if (startBtn) startBtn.addEventListener('click', () => { world.begin(); setStatus(); });

  setStatus();
  let last = performance.now();
  let acc = 0;
  function loop(now) {
    const dt = Math.min(0.1, (now - last) / 1000);
    last = now;
    if (state.screen === 'play' || state.screen === 'countdown' || state.screen === 'title') {
      acc += dt;
      let guard = 0;
      while (acc >= STEP && guard < 8) {
        const events = world.step(STEP, input);
        playEvents(events);
        acc -= STEP;
        guard++;
      }
      if (guard >= 8) acc = 0;
    }
    if (state.screen === 'play' || state.screen === 'countdown') {
      engineUpdate(Math.min(1, state.player.speed / 560), state.player.boosting);
    }
    render(ctx, state, world.track, now / 1000);
    setStatus();
    requestAnimationFrame(loop);
  }
  requestAnimationFrame(loop);
}
