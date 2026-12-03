// render.js — draws Ember Circuit: the grass and asphalt, the cars,
// the dust and tyre marks, and the HUD (lap, position, speed, nitro,
// times and a minimap). The camera follows the player; the title screen
// pulls back to show the whole circuit.
import { VIEW, WORLD, TRACK, CAR, LAPS, BOOST } from './config.js';
import { fmtTime, ordinal } from './state.js';
import { pointAt } from './track.js';

export const W = VIEW.width;
export const H = VIEW.height;

let grassCanvas = null;

function buildGrass(track) {
  const c = document.createElement('canvas');
  c.width = WORLD.width;
  c.height = WORLD.height;
  const g = c.getContext('2d');
  g.fillStyle = '#2e7d32';
  g.fillRect(0, 0, WORLD.width, WORLD.height);
  // Mow stripes.
  g.fillStyle = '#2a722e';
  for (let x = 0; x < WORLD.width; x += 260) g.fillRect(x, 0, 130, WORLD.height);
  // Speckles for texture.
  let seed = 12345;
  const rnd = () => { seed = (seed * 1664525 + 1013904223) >>> 0; return seed / 4294967296; };
  for (let i = 0; i < 2600; i++) {
    g.fillStyle = rnd() > 0.5 ? 'rgba(0,0,0,0.08)' : 'rgba(255,255,255,0.05)';
    g.fillRect(rnd() * WORLD.width, rnd() * WORLD.height, 3 + rnd() * 5, 3 + rnd() * 5);
  }
  // A few trees outside the circuit for depth.
  for (let i = 0; i < 46; i++) {
    const x = 60 + rnd() * (WORLD.width - 120);
    const y = 60 + rnd() * (WORLD.height - 120);
    g.fillStyle = '#1d5c22';
    g.beginPath(); g.arc(x, y, 16 + rnd() * 14, 0, Math.PI * 2); g.fill();
    g.fillStyle = '#2f8f38';
    g.beginPath(); g.arc(x - 5, y - 6, 12 + rnd() * 10, 0, Math.PI * 2); g.fill();
  }
  grassCanvas = c;
}

function trackPath(ctx, track) {
  ctx.beginPath();
  ctx.moveTo(track.samples[0][0], track.samples[0][1]);
  for (let i = 1; i < track.samples.length; i++) ctx.lineTo(track.samples[i][0], track.samples[i][1]);
  ctx.closePath();
}

function drawCar(ctx, car, time) {
  ctx.save();
  ctx.translate(car.x, car.y);
  ctx.rotate(car.heading);
  const L = CAR.length;
  const Wd = CAR.width;
  // Shadow.
  ctx.fillStyle = 'rgba(0,0,0,0.35)';
  ctx.beginPath();
  ctx.roundRect(-L / 2 + 3, -Wd / 2 + 4, L, Wd, 8);
  ctx.fill();
  // Body.
  ctx.fillStyle = car.color;
  ctx.beginPath();
  ctx.roundRect(-L / 2, -Wd / 2, L, Wd, 8);
  ctx.fill();
  // Nose stripe and spoiler.
  ctx.fillStyle = car.trim;
  ctx.fillRect(L / 2 - 10, -Wd / 2 + 3, 6, Wd - 6);
  ctx.fillStyle = '#16181d';
  ctx.fillRect(-L / 2 - 2, -Wd / 2 - 1, 5, Wd + 2);
  // Cockpit and driver helmet.
  ctx.fillStyle = '#101318';
  ctx.beginPath();
  ctx.roundRect(-4, -7, 14, 14, 5);
  ctx.fill();
  ctx.fillStyle = car.trim;
  ctx.beginPath();
  ctx.arc(3, 0, 4.5, 0, Math.PI * 2);
  ctx.fill();
  // Headlights.
  ctx.fillStyle = '#fff8c4';
  ctx.fillRect(L / 2 - 2, -Wd / 2 + 2, 3, 4);
  ctx.fillRect(L / 2 - 2, Wd / 2 - 6, 3, 4);
  // Nitro flame.
  if (car.boosting) {
    const flick = 10 + Math.sin(time * 40) * 4;
    ctx.fillStyle = '#00e5ff';
    ctx.beginPath();
    ctx.moveTo(-L / 2 - 2, -6);
    ctx.lineTo(-L / 2 - 12 - flick, 0);
    ctx.lineTo(-L / 2 - 2, 6);
    ctx.closePath();
    ctx.fill();
  }
  ctx.restore();
  // Name tag above the car.
  if (car.isPlayer) {
    ctx.save();
    ctx.font = 'bold 13px "Segoe UI", system-ui, sans-serif';
    ctx.textAlign = 'center';
    ctx.fillStyle = '#fff3c4';
    ctx.strokeStyle = 'rgba(0,0,0,0.7)';
    ctx.lineWidth = 3;
    const label = 'YOU';
    ctx.strokeText(label, car.x, car.y - 30);
    ctx.fillText(label, car.x, car.y - 30);
    ctx.restore();
  }
}

function drawHud(ctx, state, track) {
  const p = state.player;
  ctx.save();
  // Top-left: lap, position, race time.
  ctx.fillStyle = 'rgba(8,10,16,0.72)';
  ctx.strokeStyle = 'rgba(255,183,3,0.5)';
  ctx.lineWidth = 1.5;
  ctx.beginPath(); ctx.roundRect(16, 14, 250, 92, 10); ctx.fill(); ctx.stroke();
  ctx.fillStyle = '#f5f7fa';
  ctx.textAlign = 'left';
  ctx.font = 'bold 34px "Segoe UI", system-ui, sans-serif';
  ctx.fillText(`LAP ${Math.min(p.lap + 1, LAPS)}/${LAPS}`, 30, 52);
  ctx.font = 'bold 26px "Segoe UI", system-ui, sans-serif';
  ctx.fillStyle = '#ffb703';
  ctx.fillText(ordinal(state.position), 180, 52);
  ctx.font = '16px "Consolas", monospace';
  ctx.fillStyle = '#b8c4d4';
  ctx.fillText(`TIME ${fmtTime(state.raceTime)}`, 30, 82);
  ctx.fillText(p.bestLap ? `BEST LAP ${fmtTime(p.bestLap)}` : 'BEST LAP --:--.---', 30, 102 - 8);

  // Top-right: speed readout + nitro.
  ctx.fillStyle = 'rgba(8,10,16,0.72)';
  ctx.strokeStyle = 'rgba(0,229,255,0.5)';
  ctx.beginPath(); ctx.roundRect(W - 216, 14, 200, 92, 10); ctx.fill(); ctx.stroke();
  ctx.textAlign = 'right';
  ctx.font = 'bold 44px "Consolas", monospace';
  ctx.fillStyle = '#00e5ff';
  ctx.fillText(String(Math.round((p.speed / 560) * 201)), W - 66, 60);
  ctx.font = 'bold 15px "Segoe UI", system-ui, sans-serif';
  ctx.fillStyle = '#b8c4d4';
  ctx.fillText('km/h', W - 30, 60);
  // Nitro bar.
  ctx.fillStyle = 'rgba(255,255,255,0.15)';
  ctx.beginPath(); ctx.roundRect(W - 200, 74, 168, 12, 6); ctx.fill();
  ctx.fillStyle = p.nitro > 25 ? '#00e5ff' : '#ff5c5c';
  ctx.beginPath(); ctx.roundRect(W - 200, 74, 168 * (p.nitro / 100), 12, 6); ctx.fill();
  ctx.font = 'bold 12px "Segoe UI", system-ui, sans-serif';
  ctx.fillStyle = '#f5f7fa';
  ctx.textAlign = 'left';
  ctx.fillText('NITRO  [SPACE]', W - 200, 72 - 4 + 4);

  // Bottom-right: minimap.
  const mw = 190;
  const mh = 110;
  const mx = W - mw - 16;
  const my = H - mh - 16;
  ctx.fillStyle = 'rgba(8,10,16,0.6)';
  ctx.beginPath(); ctx.roundRect(mx - 8, my - 8, mw + 16, mh + 16, 10); ctx.fill();
  const sx = mw / WORLD.width;
  const sy = mh / WORLD.height;
  ctx.strokeStyle = '#8a929e';
  ctx.lineWidth = 5;
  ctx.beginPath();
  track.samples.forEach(([x, y], i) => {
    const px = mx + x * sx;
    const py = my + y * sy;
    if (i === 0) ctx.moveTo(px, py); else ctx.lineTo(px, py);
  });
  ctx.closePath();
  ctx.stroke();
  for (const car of state.cars) {
    ctx.fillStyle = car.color;
    ctx.beginPath();
    ctx.arc(mx + car.x * sx, my + car.y * sy, car.isPlayer ? 5 : 3.5, 0, Math.PI * 2);
    ctx.fill();
    if (car.isPlayer) { ctx.strokeStyle = '#fff'; ctx.lineWidth = 1.5; ctx.stroke(); }
  }

  // Bottom-left: last lap + overall best.
  ctx.textAlign = 'left';
  ctx.font = '15px "Consolas", monospace';
  ctx.fillStyle = '#b8c4d4';
  ctx.fillText(p.lastLap ? `LAST LAP  ${fmtTime(p.lastLap)}` : 'LAST LAP  --:--.---', 20, H - 38);
  ctx.fillText(state.best ? `TRACK BEST  ${fmtTime(state.best)}` : 'TRACK BEST  --:--.---', 20, H - 16);

  // Centre flash message.
  if (state.message) {
    ctx.font = 'bold 30px "Segoe UI", system-ui, sans-serif';
    ctx.textAlign = 'center';
    ctx.fillStyle = '#ffe45e';
    ctx.strokeStyle = 'rgba(0,0,0,0.75)';
    ctx.lineWidth = 5;
    ctx.strokeText(state.message.text, W / 2, 150);
    ctx.fillText(state.message.text, W / 2, 150);
  }
  ctx.restore();
}

function drawCard(ctx, title, lines, accent) {
  ctx.save();
  const w = 560;
  const h = 130 + lines.length * 36;
  const x = (W - w) / 2;
  const y = (H - h) / 2;
  ctx.fillStyle = 'rgba(8,10,16,0.85)';
  ctx.strokeStyle = accent;
  ctx.lineWidth = 2;
  ctx.beginPath(); ctx.roundRect(x, y, w, h, 14); ctx.fill(); ctx.stroke();
  ctx.textAlign = 'center';
  ctx.fillStyle = accent;
  ctx.font = 'bold 40px "Segoe UI", system-ui, sans-serif';
  ctx.fillText(title, W / 2, y + 58);
  ctx.fillStyle = '#f5f7fa';
  ctx.font = '20px "Segoe UI", system-ui, sans-serif';
  lines.forEach((line, i) => ctx.fillText(line, W / 2, y + 104 + i * 36));
  ctx.restore();
}

export function render(ctx, state, track, time) {
  if (!grassCanvas) buildGrass(track);
  const p = state.player;
  ctx.clearRect(0, 0, W, H);

  // Camera: follow the player; title screen pulls back to the whole track.
  let scale = 1;
  let camX = 0;
  let camY = 0;
  if (state.screen === 'title' || state.screen === 'finish') {
    scale = Math.min(W / WORLD.width, H / WORLD.height) * 0.96;
    camX = (WORLD.width - W / scale) / 2;
    camY = (WORLD.height - H / scale) / 2;
  } else if (p) {
    camX = Math.max(0, Math.min(WORLD.width - W, p.x - W / 2));
    camY = Math.max(0, Math.min(WORLD.height - H, p.y - H / 2));
  }
  ctx.save();
  ctx.scale(scale, scale);
  ctx.translate(-camX, -camY);

  ctx.drawImage(grassCanvas, 0, 0);
  // Kerbs: wide white, then red dashes over the top.
  ctx.lineJoin = 'round';
  ctx.lineCap = 'round';
  trackPath(ctx, track);
  ctx.strokeStyle = '#e8e8e8';
  ctx.lineWidth = TRACK.halfWidth * 2 + TRACK.kerb * 2;
  ctx.stroke();
  trackPath(ctx, track);
  ctx.strokeStyle = '#d23b3b';
  ctx.lineWidth = TRACK.halfWidth * 2 + TRACK.kerb * 2;
  ctx.setLineDash([44, 44]);
  ctx.stroke();
  ctx.setLineDash([]);
  // Asphalt.
  trackPath(ctx, track);
  ctx.strokeStyle = '#3a3f46';
  ctx.lineWidth = TRACK.halfWidth * 2;
  ctx.stroke();
  trackPath(ctx, track);
  ctx.strokeStyle = '#2c3036';
  ctx.lineWidth = TRACK.halfWidth * 2 - 10;
  ctx.stroke();
  // Centre dashed line.
  trackPath(ctx, track);
  ctx.strokeStyle = 'rgba(245,245,245,0.55)';
  ctx.lineWidth = 3;
  ctx.setLineDash([26, 34]);
  ctx.stroke();
  ctx.setLineDash([]);

  // Boost pads: cyan strips across the asphalt.
  for (const f of BOOST.pads) {
    const { p: cp, t } = pointAt(track, f);
    ctx.save();
    ctx.translate(cp[0], cp[1]);
    ctx.rotate(Math.atan2(t[1], t[0]));
    ctx.fillStyle = 'rgba(0,229,255,0.35)';
    ctx.fillRect(-BOOST.padLength / 2, -TRACK.halfWidth, BOOST.padLength, TRACK.halfWidth * 2);
    ctx.fillStyle = '#00e5ff';
    ctx.fillRect(-BOOST.padLength / 2, -TRACK.halfWidth, 6, TRACK.halfWidth * 2);
    ctx.fillRect(BOOST.padLength / 2 - 6, -TRACK.halfWidth, 6, TRACK.halfWidth * 2);
    ctx.restore();
  }
  // Start/finish: checkered band across the track at sample 0.
  {
    const { p: sp, t: st } = pointAt(track, 0);
    ctx.save();
    ctx.translate(sp[0], sp[1]);
    ctx.rotate(Math.atan2(st[1], st[0]));
    const cell = 13;
    for (let ri = 0; ri < 12; ri++) {
      for (let ci = 0; ci < 2; ci++) {
        ctx.fillStyle = (ri + ci) % 2 === 0 ? '#f5f5f5' : '#16181d';
        ctx.fillRect(-cell + ci * cell, -TRACK.halfWidth + ri * cell, cell, cell);
      }
    }
    ctx.restore();
  }

  // Skid marks.
  for (const s of state.skids) {
    ctx.save();
    ctx.translate(s.x, s.y);
    ctx.rotate(s.heading);
    ctx.fillStyle = `rgba(20,20,24,${0.45 * s.life})`;
    ctx.fillRect(-16, -9, 30, 4);
    ctx.fillRect(-16, 5, 30, 4);
    ctx.restore();
  }
  // Particles.
  for (const pt of state.particles) {
    ctx.fillStyle = pt.color;
    ctx.globalAlpha = Math.max(0, pt.life / pt.maxLife) * 0.8;
    ctx.beginPath();
    ctx.arc(pt.x, pt.y, pt.size * (1.6 - pt.life / pt.maxLife), 0, Math.PI * 2);
    ctx.fill();
  }
  ctx.globalAlpha = 1;

  // Cars, slowest first so the leader draws on top.
  const ordered = [...state.cars].sort((a, b) => a.progress - b.progress);
  for (const car of ordered) drawCar(ctx, car, time);

  ctx.restore();

  // HUD and overlays are drawn in screen space.
  if (state.screen === 'play' || state.screen === 'paused' || state.screen === 'countdown') {
    drawHud(ctx, state, track);
  }
  if (state.screen === 'countdown') {
    const n = Math.ceil(state.countdown);
    ctx.save();
    ctx.textAlign = 'center';
    ctx.font = 'bold 120px "Segoe UI", system-ui, sans-serif';
    ctx.fillStyle = n === 0 ? '#39d98a' : '#ffb703';
    ctx.strokeStyle = 'rgba(0,0,0,0.8)';
    ctx.lineWidth = 8;
    const label = state.countdown > 3 ? '3' : state.countdown > 0.6 ? String(Math.max(1, Math.ceil(state.countdown))) : 'GO!';
    ctx.strokeText(label, W / 2, H / 2 - 40);
    ctx.fillText(label, W / 2, H / 2 - 40);
    ctx.font = '22px "Segoe UI", system-ui, sans-serif';
    ctx.fillStyle = '#f5f7fa';
    ctx.fillText('Hold UP to launch — Space for nitro', W / 2, H / 2 + 20);
    ctx.restore();
  }
  if (state.screen === 'title') {
    drawCard(ctx, 'EMBER CIRCUIT', [
      '3 laps · 4 cars · nitro boosts on the cyan pads',
      'Arrows / WASD to drive · Space: nitro · P: pause · M: sound',
      'Press Enter or click Start to race',
    ], '#ffb703');
  }
  if (state.screen === 'paused') {
    drawCard(ctx, 'PAUSED', ['Press P to keep racing'], '#b8c4d4');
  }
  if (state.screen === 'finish') {
    const p2 = state.player;
    const lines = [
      `Finished ${ordinal(state.position)} — total ${fmtTime(p2.finishTime)}`,
      `Best lap ${fmtTime(p2.bestLap)}`,
      state.newBest ? '★ NEW TRACK BEST ★' : `Track best ${fmtTime(state.best)}`,
      'Press Enter to race again',
    ];
    drawCard(ctx, 'FINISH!', lines, '#39d98a');
  }
}
