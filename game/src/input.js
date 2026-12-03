// input.js — keyboard and pointer for Ember Circuit: arrows/WASD drive,
// Space or click fires the nitro boost, Enter starts, P pauses, M mutes.
// The pointer steers toward where it sits on screen and holds the
// throttle while pressed, so touch and mouse can drive too.
import { VIEW } from './config.js';

export function createInput(canvas) {
  const keys = new Set();
  const input = { mx: 0, my: 0, pointer: null, pointerHeld: false, boost: false };
  let lastPointer = null;

  function updateVector() {
    let mx = 0;
    let my = 0;
    if (keys.has('ArrowLeft') || keys.has('a') || keys.has('A')) mx -= 1;
    if (keys.has('ArrowRight') || keys.has('d') || keys.has('D')) mx += 1;
    if (keys.has('ArrowUp') || keys.has('w') || keys.has('W')) my -= 1;
    if (keys.has('ArrowDown') || keys.has('s') || keys.has('S')) my += 1;
    input.mx = mx;
    input.my = my;
    // Pointer steering only when no steering key is held.
    input.pointer = (mx === 0 && my === 0 && lastPointer) ? lastPointer : null;
  }

  function toView(e) {
    const r = canvas.getBoundingClientRect();
    return {
      x: (e.clientX - r.left) * (VIEW.width / r.width),
      y: (e.clientY - r.top) * (VIEW.height / r.height),
    };
  }

  canvas.addEventListener('pointermove', (e) => { lastPointer = toView(e); updateVector(); });
  canvas.addEventListener('pointerdown', (e) => {
    lastPointer = toView(e);
    input.pointerHeld = true;
    updateVector();
  });
  window.addEventListener('pointerup', () => { input.pointerHeld = false; });

  return {
    input,
    keys,
    attach(onBoost, onStart, onPause, onMute) {
      window.addEventListener('keydown', (e) => {
        if (e.target && (e.target.tagName === 'INPUT' || e.target.tagName === 'TEXTAREA')) return;
        if (['ArrowUp', 'ArrowDown', 'ArrowLeft', 'ArrowRight', ' '].includes(e.key)) e.preventDefault();
        if (e.repeat) { keys.add(e.key); updateVector(); return; }
        keys.add(e.key);
        updateVector();
        if (e.key === ' ' || e.key === 'Spacebar') { input.boost = true; onBoost(); }
        else if (e.key === 'Enter') onStart();
        else if (e.key.toLowerCase() === 'p') onPause();
        else if (e.key.toLowerCase() === 'm') onMute();
      });
      window.addEventListener('keyup', (e) => {
        keys.delete(e.key);
        if (e.key === ' ' || e.key === 'Spacebar') input.boost = false;
        updateVector();
      });
      window.addEventListener('blur', () => { keys.clear(); input.boost = false; updateVector(); });
      canvas.addEventListener('pointerdown', () => { input.boost = true; onBoost(); });
      window.addEventListener('pointerup', () => { input.boost = false; });
    },
  };
}
