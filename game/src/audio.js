// audio.js — tiny WebAudio sounds for Ember Circuit. No audio files, no
// network: every sound is synthesized. Created lazily on first user
// interaction so browsers never block it. The engine hum is a continuous
// oscillator whose pitch follows the player's speed.
let ctx = null;
let muted = false;
let engine = null;

export function setMuted(m) { muted = m; if (engine) engine.gain.gain.value = m ? 0 : 0.05; }
export function isMuted() { return muted; }

function ac() {
  if (!ctx) {
    try { ctx = new (window.AudioContext || window.webkitAudioContext)(); } catch { return null; }
  }
  if (ctx && ctx.state === 'suspended') ctx.resume();
  return ctx;
}

function tone(freq, dur, type, vol, slideTo) {
  if (muted) return;
  const c = ac();
  if (!c) return;
  const t0 = c.currentTime;
  const osc = c.createOscillator();
  const gain = c.createGain();
  osc.type = type;
  osc.frequency.setValueAtTime(freq, t0);
  if (slideTo) osc.frequency.exponentialRampToValueAtTime(slideTo, t0 + dur);
  gain.gain.setValueAtTime(vol, t0);
  gain.gain.exponentialRampToValueAtTime(0.0001, t0 + dur);
  osc.connect(gain);
  gain.connect(c.destination);
  osc.start(t0);
  osc.stop(t0 + dur + 0.02);
}

function noise(dur, vol, low) {
  if (muted) return;
  const c = ac();
  if (!c) return;
  const t0 = c.currentTime;
  const len = Math.floor(c.sampleRate * dur);
  const buf = c.createBuffer(1, len, c.sampleRate);
  const data = buf.getChannelData(0);
  for (let i = 0; i < len; i++) data[i] = (Math.random() * 2 - 1) * (1 - i / len);
  const src = c.createBufferSource();
  src.buffer = buf;
  const gain = c.createGain();
  gain.gain.setValueAtTime(vol, t0);
  gain.gain.exponentialRampToValueAtTime(0.0001, t0 + dur);
  src.connect(gain);
  gain.connect(c.destination);
  src.start(t0);
  void low;
}

export function engineStart() {
  const c = ac();
  if (!c || engine) return;
  const osc = c.createOscillator();
  const osc2 = c.createOscillator();
  const gain = c.createGain();
  osc.type = 'sawtooth';
  osc2.type = 'square';
  osc.frequency.value = 60;
  osc2.frequency.value = 120;
  gain.gain.value = muted ? 0 : 0.05;
  const filter = c.createBiquadFilter();
  filter.type = 'lowpass';
  filter.frequency.value = 900;
  osc.connect(filter);
  osc2.connect(filter);
  filter.connect(gain);
  gain.connect(c.destination);
  osc.start();
  osc2.start();
  engine = { osc, osc2, gain };
}

export function engineUpdate(speed01, boosting) {
  if (!engine) return;
  const f = 55 + speed01 * 160 + (boosting ? 40 : 0);
  engine.osc.frequency.setTargetAtTime(f, ctx.currentTime, 0.05);
  engine.osc2.frequency.setTargetAtTime(f * 2, ctx.currentTime, 0.05);
  engine.gain.gain.setTargetAtTime(muted ? 0 : 0.03 + speed01 * 0.04, ctx.currentTime, 0.1);
}

export function engineStop() {
  if (!engine) return;
  try { engine.osc.stop(); engine.osc2.stop(); } catch { /* already stopped */ }
  engine = null;
}

export const sfx = {
  beep() { tone(660, 0.12, 'square', 0.14); },
  go() {
    tone(880, 0.12, 'square', 0.16);
    setTimeout(() => tone(1320, 0.3, 'square', 0.16), 110);
  },
  checkpoint() { tone(990, 0.09, 'sine', 0.16); setTimeout(() => tone(1320, 0.12, 'sine', 0.14), 70); },
  lap() {
    tone(523, 0.1, 'triangle', 0.18);
    setTimeout(() => tone(659, 0.1, 'triangle', 0.18), 100);
    setTimeout(() => tone(784, 0.18, 'triangle', 0.18), 200);
  },
  boost() { noise(0.3, 0.12); tone(220, 0.3, 'sawtooth', 0.1, 880); },
  bump() { noise(0.15, 0.2); tone(140, 0.15, 'sawtooth', 0.14, 70); },
  finish() {
    const notes = [523, 659, 784, 1047];
    notes.forEach((n, i) => setTimeout(() => tone(n, 0.22, 'triangle', 0.18), i * 140));
  },
};
