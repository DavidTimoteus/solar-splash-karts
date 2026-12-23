// SOLAR SPLASH KARTS — game loop, scene rendering, input and screens.
// Keyboard (arrows/WASD, Shift drift, Space item), mouse (steer +
// click item) and touch buttons all drive the same kart. URL staging
// (?shot=1..4) freezes legal race states for screenshots; ?selftest=1
// runs the headless full-race proof.
'use strict';
window.SSK = window.SSK || {};

const W = 1280;
const H = 800;
const canvas = document.getElementById('game');
const ctx = canvas.getContext('2d');
canvas.width = W;
canvas.height = H;

const params = new URLSearchParams(location.search);
const shotParam = params.get('shot');
let race = SSK.newRace('day');
if (shotParam) SSK.stageShot(race, parseInt(shotParam, 10));
window.__race = race;

const input = { left: false, right: false, gas: false, brake: false, drift: false, useItem: false };
let paused = false;
let lastCountShown = 4;
let finishedAt = 0;

function startRace() {
  race = SSK.newRace('day');
  window.__race = race;
  race.state = 'countdown';
  race.countdown = 3.6;
  lastCountShown = 4;
  paused = false;
  SSK.audio.unlock();
}

// Project any race-distance entity into screen space using the drawn
// segment it sits on (interpolated between segment ends).
function entityScreen(dist, x) {
  const dz = dist - race.camZ;
  if (dz < 90 || dz > SSK.DRAW_SEGMENTS * SSK.SEG_LEN) return null;
  const n = race.segments.length;
  const idx = ((Math.floor(dist / SSK.SEG_LEN) % n) + n) % n;
  const seg = race.segments[idx];
  if (!seg.screen1 || !seg.screen2) return null;
  const frac = (dist - Math.floor(dist / SSK.SEG_LEN) * SSK.SEG_LEN) / SSK.SEG_LEN;
  const s1 = seg.screen1, s2 = seg.screen2;
  const scale = s1.scale + (s2.scale - s1.scale) * frac;
  const roadX = s1.x + (s2.x - s1.x) * frac;
  const roadW = s1.w + (s2.w - s1.w) * frac;
  const y = s1.y + (s2.y - s1.y) * frac;
  return {
    x: roadX + x * roadW,
    y,
    scale,
    unit: scale * (W / 2),
    clipY: seg.clipY,
    dz,
  };
}

function drawEntities() {
  const items = [];
  const lapBase = Math.floor(race.player.dist / race.trackLen) * race.trackLen;
  for (const box of race.boxes) {
    if (box.taken) continue;
    for (const base of [lapBase, lapBase + race.trackLen]) {
      const dist = base + box.seg * SSK.SEG_LEN + 50;
      if (dist > race.player.dist - 400) { items.push({ kind: 'box', dist, x: box.x }); break; }
    }
  }
  for (const coin of race.coins) {
    if (coin.taken) continue;
    for (const base of [lapBase, lapBase + race.trackLen]) {
      const dist = base + coin.seg * SSK.SEG_LEN + 50;
      if (dist > race.player.dist - 400) { items.push({ kind: 'coin', dist, x: coin.x }); break; }
    }
  }
  for (const b of race.bananas) items.push({ kind: 'banana', dist: b.dist, x: b.x });
  for (const r of race.rockets) items.push({ kind: 'rocket', dist: r.dist, x: r.x });
  for (const pt of race.particles) items.push({ kind: 'particle', dist: pt.dist, x: pt.x, pt });
  for (const r of race.rivals) items.push({ kind: 'kart', dist: r.dist, x: r.x, rival: r });
  items.sort((a, b) => b.dist - a.dist);
  // Roadside dressing + arch share the far-to-near pass.
  const drawn = race.drawnSegments || [];
  for (let i = drawn.length - 1; i >= 0; i--) {
    const seg = drawn[i];
    if (seg.hidden) continue;
    SSK.drawRoadside(ctx, seg, race.theme, race.time, W);
    if (seg.index === 9) SSK.drawArch(ctx, seg, race.theme, race.time, W);
    // Entities whose segment this is, in far-to-near order.
    for (const it of items) {
      if (it.drawn) continue;
      const segIdx = ((Math.floor(it.dist / SSK.SEG_LEN) % race.segments.length) + race.segments.length) % race.segments.length;
      if (segIdx !== seg.index) continue;
      if (Math.abs(it.dist - race.player.dist) > SSK.DRAW_SEGMENTS * SSK.SEG_LEN) continue;
      it.drawn = true;
      drawEntity(it);
    }
  }
  // Anything left (behind the drawn window edge) still gets a chance.
  for (const it of items) if (!it.drawn) drawEntity(it);
}

function drawEntity(it) {
  const s = entityScreen(it.dist, it.x);
  if (!s) return;
  ctx.save();
  ctx.beginPath();
  ctx.rect(0, 0, W, Math.min(H, s.clipY + 6));
  ctx.clip();
  if (it.kind === 'box') {
    const size = Math.min(165, 330 * s.unit);
    if (size > 7) {
      ctx.fillStyle = 'rgba(0,0,0,0.30)';
      ctx.beginPath();
      ctx.ellipse(s.x, s.y, size * 0.42, size * 0.10, 0, 0, Math.PI * 2);
      ctx.fill();
      SSK.drawItemBox(ctx, s.x, s.y - size * 0.85, size, race.time);
    }
  } else if (it.kind === 'coin') {
    const size = Math.min(64, 170 * s.unit);
    if (size > 5) SSK.drawCoin(ctx, s.x, s.y - size * 0.75, size, race.time);
  } else if (it.kind === 'banana') {
    const size = 240 * s.unit;
    if (size > 6) SSK.drawItemIcon(ctx, s.x, s.y - size * 0.32, size, 'banana');
  } else if (it.kind === 'rocket') {
    const size = 330 * s.unit;
    if (size > 8) {
      ctx.save();
      ctx.translate(s.x, s.y - size * 0.55);
      ctx.rotate(Math.PI / 2 - 0.7);
      ctx.translate(-s.x, -(s.y - size * 0.55));
      SSK.drawItemIcon(ctx, s.x, s.y - size * 0.55, size, 'rocket');
      ctx.restore();
    }
  } else if (it.kind === 'particle') {
    const size = it.pt.size * s.unit * 2.2;
    ctx.globalAlpha = Math.max(0, Math.min(1, it.pt.life * 1.6));
    ctx.fillStyle = it.pt.color;
    ctx.beginPath();
    ctx.arc(s.x, s.y - size * 0.8, Math.max(1.5, size * 0.5), 0, Math.PI * 2);
    ctx.fill();
    ctx.globalAlpha = 1;
  } else if (it.kind === 'kart') {
    const r = it.rival;
    const wdt = 345 * s.unit;
    if (wdt > 9) {
      const spinLean = r.spin > 0 ? Math.sin(race.time * 22) * 0.9 : 0;
      SSK.drawKart(ctx, s.x, s.y, wdt, r.racer, {
        lean: spinLean,
        number: race.rivals.indexOf(r) + 2,
        flame: r.speed > SSK.MAX_SPEED * 0.97 ? 1 : 0,
        shield: r.shield > 0,
        time: race.time,
        bounce: Math.abs(Math.sin(race.time * 9 + r.wobble)) * wdt * 0.012,
      });
      // Name plate for nearby rivals.
      if (wdt > 150 && wdt < 330 && s.x > 110 && s.x < W - 110) {
        ctx.font = `900 ${Math.round(Math.max(15, wdt * 0.11))}px Arial, sans-serif`;
        ctx.textAlign = 'center'; ctx.textBaseline = 'alphabetic';
        ctx.lineWidth = 4;
        ctx.strokeStyle = 'rgba(12,16,28,0.9)';
        ctx.lineJoin = 'round';
        const label = SSK.ordinal(r.position || 0) + ' ' + r.racer.name;
        const labelX = Math.max(96, Math.min(W - 96, s.x));
        ctx.strokeText(label, labelX, s.y - wdt * 0.92);
        ctx.fillStyle = '#ffffff';
        ctx.fillText(label, labelX, s.y - wdt * 0.92);
      }
    }
  }
  ctx.restore();
}

function drawPlayerKart() {
  const p = race.player;
  const speedPct = p.speed / SSK.MAX_SPEED;
  const wdt = 308;
  const cx = W / 2 + p.steer * 26;
  const groundY = H * 0.952 + Math.sin(race.time * 26) * speedPct * 2.2;
  // Drift sparks at the rear wheels.
  if (p.drift > 0.1) {
    const cols = p.drift > 1.1 ? ['#ff8a1a', '#ffd21a'] : ['#22e6ff', '#aef4ff'];
    for (let i = 0; i < 26; i++) {
      const side = i % 2 ? 1 : -1;
      const t = Math.random();
      ctx.fillStyle = cols[i % 2];
      ctx.globalAlpha = 0.9 - t * 0.6;
      ctx.beginPath();
      ctx.arc(
        cx + side * wdt * (0.40 + t * 0.38) - p.driftDir * t * 70,
        groundY - 26 - t * 74 * Math.random(),
        3 + Math.random() * 5, 0, Math.PI * 2);
      ctx.fill();
    }
    ctx.globalAlpha = 1;
    // Tyre smoke.
    ctx.fillStyle = 'rgba(240,240,245,0.35)';
    for (const side of [-1, 1]) {
      ctx.beginPath();
      ctx.ellipse(cx + side * wdt * 0.48, groundY - 38, 46, 19, 0, 0, Math.PI * 2);
      ctx.fill();
    }
  }
  // Splash spray roostertails off both rear wheels.
  if (p.inSplash && speedPct > 0.3) {
    for (let i = 0; i < 34; i++) {
      const side = i % 2 ? 1 : -1;
      const t = Math.random();
      ctx.fillStyle = i % 3 ? 'rgba(174,244,255,0.9)' : 'rgba(255,255,255,0.95)';
      ctx.beginPath();
      ctx.arc(cx + side * wdt * (0.42 + t * 0.55), groundY - 8 - t * 120 * Math.random(),
        3 + Math.random() * 7, 0, Math.PI * 2);
      ctx.fill();
    }
  }
  if (p.offroad && speedPct > 0.25) {
    ctx.fillStyle = 'rgba(190,160,90,0.5)';
    for (let i = 0; i < 14; i++) {
      ctx.beginPath();
      ctx.arc(cx + (Math.random() - 0.5) * wdt, groundY - Math.random() * 34, 4 + Math.random() * 9, 0, Math.PI * 2);
      ctx.fill();
    }
  }
  const spinLean = p.spin > 0 ? Math.sin(race.time * 20) * 0.95 : 0;
  SSK.drawKart(ctx, cx, groundY, wdt, SSK.RACERS[0], {
    lean: p.steer * 0.85 + spinLean,
    number: 1,
    flame: p.boost > 0 ? (p.star > 0 ? 2 : 1) : 0,
    shield: p.shield > 0,
    time: race.time,
  });
  if (p.star > 0) {
    for (let i = 0; i < 10; i++) {
      const a = race.time * 6 + (i * Math.PI) / 5;
      SSK.drawItemIcon(ctx, cx + Math.cos(a) * wdt * 0.58, groundY - wdt * 0.36 + Math.sin(a) * wdt * 0.34, 30, 'star');
    }
  }
  // Speed lines at boost.
  if (p.boost > 0 && speedPct > 0.55) {
    ctx.strokeStyle = 'rgba(255,255,255,0.5)';
    ctx.lineWidth = 3;
    for (let i = 0; i < 12; i++) {
      const y = (i * 173 + race.time * 900) % H;
      const side = i % 2 ? 1 : -1;
      const x0 = side > 0 ? W - 30 - (i % 3) * 46 : 30 + (i % 3) * 46;
      ctx.beginPath();
      ctx.moveTo(x0, y);
      ctx.lineTo(x0 - side * 74, y + 16);
      ctx.stroke();
    }
  }
}

function drawConfetti() {
  for (const c of race.confetti) {
    ctx.save();
    ctx.translate(c.x * W, c.y * H);
    ctx.rotate(c.rot);
    ctx.fillStyle = c.color;
    ctx.fillRect(-c.size / 2, -c.size / 4, c.size, c.size / 2);
    ctx.restore();
  }
}

function drawMenu() {
  ctx.save();
  ctx.fillStyle = 'rgba(8,18,38,0.34)';
  ctx.fillRect(0, 0, W, H);
  ctx.textAlign = 'center';
  ctx.font = '900 104px Arial, sans-serif';
  ctx.lineJoin = 'round';
  ctx.lineWidth = 18;
  ctx.strokeStyle = 'rgba(12,16,28,0.95)';
  ctx.strokeText('SOLAR SPLASH', W / 2, 196);
  const g = ctx.createLinearGradient(0, 110, 0, 210);
  g.addColorStop(0, '#fff6a6'); g.addColorStop(0.55, '#ffd21a'); g.addColorStop(1, '#ff8a1a');
  ctx.fillStyle = g;
  ctx.fillText('SOLAR SPLASH', W / 2, 196);
  ctx.font = '900 72px Arial, sans-serif';
  ctx.lineWidth = 14;
  ctx.strokeText('K A R T S', W / 2, 282);
  ctx.fillStyle = '#5ef2ff';
  ctx.fillText('K A R T S', W / 2, 282);
  ctx.font = '700 30px Arial, sans-serif';
  ctx.lineWidth = 7;
  const lines = [
    '12 racers · 3 laps · items, drifts and boost pads',
    'Arrows / WASD drive · SHIFT drift · SPACE item',
    'Mouse steers, click uses item · touch buttons on mobile',
  ];
  lines.forEach((line, i) => {
    ctx.strokeText(line, W / 2, 356 + i * 44);
    ctx.fillStyle = '#ffffff';
    ctx.fillText(line, W / 2, 356 + i * 44);
  });
  const pulse = 0.72 + 0.28 * Math.sin(race.time * 5);
  ctx.globalAlpha = pulse;
  ctx.font = '900 46px Arial, sans-serif';
  ctx.lineWidth = 10;
  ctx.strokeText('PRESS ENTER OR TAP TO RACE', W / 2, H - 96);
  ctx.fillStyle = '#2ee66a';
  ctx.fillText('PRESS ENTER OR TAP TO RACE', W / 2, H - 96);
  ctx.restore();
}

function drawCountdown() {
  const n = Math.ceil(race.countdown - 0.6);
  ctx.save();
  ctx.textAlign = 'center'; ctx.textBaseline = 'middle';
  // Light gantry readout.
  const lr = 30;
  ctx.fillStyle = 'rgba(10,14,26,0.85)';
  SSK.roundRect(ctx, W / 2 - lr * 7.4, 118, lr * 14.8, lr * 3, lr);
  ctx.fill();
  for (let i = 0; i < 5; i++) {
    const lit = race.countdown < 3.6 - i * 0.72;
    ctx.fillStyle = lit ? '#ff3b1f' : '#3a3f4a';
    if (lit) { ctx.shadowColor = 'rgba(255,59,31,0.95)'; ctx.shadowBlur = 26; }
    ctx.beginPath();
    ctx.arc(W / 2 + (i - 2) * lr * 2.7, 118 + lr * 1.5, lr, 0, Math.PI * 2);
    ctx.fill();
    ctx.shadowBlur = 0;
  }
  if (n >= 1 && n <= 3) {
    ctx.font = '900 190px Arial, sans-serif';
    ctx.lineJoin = 'round';
    ctx.lineWidth = 30;
    ctx.strokeStyle = 'rgba(12,16,28,0.95)';
    ctx.strokeText(String(n), W / 2, H * 0.42);
    ctx.fillStyle = '#ffd21a';
    ctx.fillText(String(n), W / 2, H * 0.42);
  }
  ctx.restore();
}

// Podium scene: three karts on steps, trophy, standings panel.
function drawPodium() {
  const theme = race.theme;
  SSK.drawSky(ctx, W, H, theme, race.skyShift, race.time);
  // Plaza floor.
  const floor = ctx.createLinearGradient(0, H * 0.52, 0, H);
  floor.addColorStop(0, theme.sand);
  floor.addColorStop(1, '#e8b96a');
  ctx.fillStyle = floor;
  ctx.fillRect(0, H * 0.52, W, H * 0.48);
  ctx.fillStyle = 'rgba(255,255,255,0.35)';
  for (let i = 0; i < 9; i++) ctx.fillRect(0, H * (0.56 + i * 0.05), W, 3);
  // Crowd band.
  for (let row = 0; row < 3; row++) {
    for (let i = 0; i < 64; i++) {
      const seed = row * 131 + i * 17;
      const cols = ['#ff3b1f', '#ffd21a', '#1450ff', '#12b76a', '#ff2e88', '#ffffff'];
      ctx.fillStyle = cols[seed % cols.length];
      const bounce = Math.abs(Math.sin(race.time * 5 + seed)) * 7;
      ctx.beginPath();
      ctx.arc(24 + i * 20, H * 0.545 - row * 26 - bounce, 8, 0, Math.PI * 2);
      ctx.fill();
    }
  }
  ctx.textAlign = 'center';
  ctx.font = '900 74px Arial, sans-serif';
  ctx.lineJoin = 'round';
  ctx.lineWidth = 14;
  ctx.strokeStyle = 'rgba(12,16,28,0.95)';
  ctx.strokeText('🏆 PODIUM 🏆', W * 0.36, 104);
  const g = ctx.createLinearGradient(0, 40, 0, 110);
  g.addColorStop(0, '#fff6a6'); g.addColorStop(1, '#ff8a1a');
  ctx.fillStyle = g;
  ctx.fillText('🏆 PODIUM 🏆', W * 0.36, 104);
  // Standings order.
  const order = SSK.updatePositions(race).slice();
  const racerOf = (e) => (e.who === 'player' ? SSK.RACERS[0] : race.rivals[e.who].racer);
  const timeOf = (e) => {
    if (e.who === 'player') return race.player.finishTime;
    const r = race.rivals[e.who];
    return r.finishTime || race.player.finishTime + (race.player.dist - r.dist) / 900;
  };
  // Steps: 2nd left, 1st centre tall, 3rd right.
  const steps = [
    { place: 1, cx: W * 0.20, top: H * 0.66, hgt: H * 0.20 },
    { place: 0, cx: W * 0.375, top: H * 0.56, hgt: H * 0.30 },
    { place: 2, cx: W * 0.55, top: H * 0.72, hgt: H * 0.14 },
  ];
  for (const st of steps) {
    const entry = order[st.place];
    const racer = racerOf(entry);
    const sw = 218;
    const grad = ctx.createLinearGradient(0, st.top, 0, st.top + st.hgt);
    grad.addColorStop(0, st.place === 0 ? '#ffd21a' : '#e8ecf4');
    grad.addColorStop(1, st.place === 0 ? '#e09a00' : '#aab4c8');
    ctx.fillStyle = grad;
    SSK.roundRect(ctx, st.cx - sw / 2, st.top, sw, st.hgt, 12);
    ctx.fill();
    ctx.strokeStyle = 'rgba(12,16,28,0.55)';
    ctx.lineWidth = 4;
    SSK.roundRect(ctx, st.cx - sw / 2, st.top, sw, st.hgt, 12);
    ctx.stroke();
    ctx.fillStyle = '#1a1a22';
    ctx.font = '900 64px Arial, sans-serif';
    ctx.fillText(String(st.place + 1), st.cx, st.top + 72);
    SSK.drawKart(ctx, st.cx, st.top + 6, st.place === 0 ? 252 : 208, racer, {
      number: entry.who === 'player' ? 1 : entry.who + 2,
      time: race.time,
      bounce: Math.abs(Math.sin(race.time * 4 + st.place)) * 5,
    });
    ctx.font = '900 34px Arial, sans-serif';
    ctx.lineWidth = 8;
    ctx.strokeStyle = 'rgba(12,16,28,0.95)';
    const label = SSK.ordinal(st.place + 1) + ' ' + racer.name;
    ctx.strokeText(label, st.cx, st.top - (st.place === 0 ? 196 : 168));
    ctx.fillStyle = '#ffffff';
    ctx.fillText(label, st.cx, st.top - (st.place === 0 ? 196 : 168));
  }
  // Trophy above the winner.
  const tx = W * 0.375, ty = H * 0.56 - 318;
  ctx.fillStyle = '#ffd21a';
  ctx.beginPath();
  ctx.moveTo(tx - 34, ty);
  ctx.lineTo(tx + 34, ty);
  ctx.quadraticCurveTo(tx + 30, ty + 52, tx, ty + 58);
  ctx.quadraticCurveTo(tx - 30, ty + 52, tx - 34, ty);
  ctx.fill();
  ctx.strokeStyle = '#e09a00'; ctx.lineWidth = 5; ctx.stroke();
  for (const d of [-1, 1]) {
    ctx.beginPath();
    ctx.arc(tx + d * 40, ty + 18, 17, Math.PI * 0.5, Math.PI * 1.5, d > 0);
    ctx.stroke();
  }
  ctx.fillRect(tx - 7, ty + 58, 14, 22);
  ctx.fillRect(tx - 26, ty + 80, 52, 10);
  // Standings panel, right side, eight big rows.
  const px = W * 0.685, pw = W * 0.295, py = 138;
  ctx.fillStyle = 'rgba(10,14,26,0.82)';
  SSK.roundRect(ctx, px, py, pw, 8 * 62 + 66, 18);
  ctx.fill();
  ctx.strokeStyle = '#ffd21a'; ctx.lineWidth = 4;
  SSK.roundRect(ctx, px, py, pw, 8 * 62 + 66, 18);
  ctx.stroke();
  ctx.textAlign = 'left';
  ctx.font = '900 34px Arial, sans-serif';
  ctx.fillStyle = '#ffd21a';
  ctx.fillText('TOP 8 OF 12', px + 24, py + 46);
  order.slice(0, 8).forEach((e, i) => {
    const racer = racerOf(e);
    const y = py + 66 + i * 62;
    if (e.who === 'player') {
      ctx.fillStyle = 'rgba(255,210,26,0.28)';
      SSK.roundRect(ctx, px + 10, y + 6, pw - 20, 54, 10);
      ctx.fill();
    }
    ctx.fillStyle = racer.body;
    ctx.beginPath(); ctx.arc(px + 40, y + 34, 17, 0, Math.PI * 2); ctx.fill();
    ctx.strokeStyle = '#ffffff'; ctx.lineWidth = 3; ctx.stroke();
    ctx.font = '900 32px Arial, sans-serif';
    ctx.fillStyle = '#ffffff';
    ctx.fillText((i + 1) + '. ' + racer.name, px + 68, y + 45);
    ctx.textAlign = 'right';
    ctx.fillStyle = '#c8f4ff';
    ctx.fillText(SSK.formatTime(timeOf(e)), px + pw - 22, y + 45);
    ctx.textAlign = 'left';
  });
  ctx.textAlign = 'center';
  ctx.font = '900 30px Arial, sans-serif';
  ctx.lineWidth = 7;
  ctx.strokeStyle = 'rgba(12,16,28,0.95)';
  const again = 'ENTER — RACE AGAIN';
  ctx.strokeText(again, W * 0.36, H - 34);
  ctx.fillStyle = '#2ee66a';
  ctx.fillText(again, W * 0.36, H - 34);
  drawConfetti();
}

function render() {
  if (race.state === 'podium') {
    drawPodium();
    return;
  }
  const bankSeg = SSK.segmentAt(race, race.player.dist);
  const bank = race.state === 'racing'
    ? -bankSeg.curve * 0.0035 * Math.min(1, race.player.speed / SSK.MAX_SPEED) : 0;
  ctx.save();
  if (bank) { ctx.translate(W / 2, H / 2); ctx.rotate(bank); ctx.scale(1.04, 1.04); ctx.translate(-W / 2, -H / 2); }
  SSK.drawSky(ctx, W, H, race.theme, race.skyShift, race.time);
  SSK.drawRoad(ctx, W, H, race);
  drawEntities();
  drawPlayerKart();
  ctx.restore();
  drawConfetti();
  SSK.drawHUD(ctx, W, H, race);
  if (race.state === 'menu') drawMenu();
  if (race.state === 'countdown') drawCountdown();
  if (paused) {
    ctx.fillStyle = 'rgba(8,12,24,0.55)';
    ctx.fillRect(0, 0, W, H);
    ctx.textAlign = 'center';
    ctx.font = '900 84px Arial, sans-serif';
    ctx.lineWidth = 16;
    ctx.strokeStyle = 'rgba(12,16,28,0.95)';
    ctx.strokeText('PAUSED', W / 2, H / 2);
    ctx.fillStyle = '#ffffff';
    ctx.fillText('PAUSED', W / 2, H / 2);
  }
}

// --- Input -------------------------------------------------------------
const KEYMAP = {
  ArrowLeft: 'left', KeyA: 'left',
  ArrowRight: 'right', KeyD: 'right',
  ArrowUp: 'gas', KeyW: 'gas',
  ArrowDown: 'brake', KeyS: 'brake',
  ShiftLeft: 'drift', ShiftRight: 'drift',
};
window.addEventListener('keydown', (e) => {
  if (KEYMAP[e.code]) { input[KEYMAP[e.code]] = true; e.preventDefault(); }
  if (e.code === 'Space') { input.useItem = true; e.preventDefault(); }
  if (e.code === 'Enter') {
    if (race.state === 'menu' || race.state === 'podium' || race.state === 'finished') startRace();
  }
  if (e.code === 'KeyP' && (race.state === 'racing' || race.state === 'countdown')) paused = !paused;
  if (e.code === 'KeyR') startRace();
  SSK.audio.unlock();
});
window.addEventListener('keyup', (e) => {
  if (KEYMAP[e.code]) input[KEYMAP[e.code]] = false;
  if (e.code === 'Space') input.useItem = false;
});
let mouseSteer = 0;
canvas.addEventListener('pointermove', (e) => {
  const rect = canvas.getBoundingClientRect();
  const fx = (e.clientX - rect.left) / rect.width;
  mouseSteer = Math.max(-1, Math.min(1, (fx - 0.5) * 2.6));
});
canvas.addEventListener('pointerdown', (e) => {
  SSK.audio.unlock();
  if (race.state === 'menu' || race.state === 'podium') { startRace(); return; }
  if (e.pointerType === 'mouse') input.useItem = true;
});
canvas.addEventListener('pointerup', () => { input.useItem = false; });

// Touch buttons (shown by CSS on coarse pointers).
for (const btn of document.querySelectorAll('[data-hold]')) {
  const key = btn.getAttribute('data-hold');
  const on = (e) => { e.preventDefault(); input[key] = true; SSK.audio.unlock(); };
  const off = (e) => { e.preventDefault(); input[key] = false; };
  btn.addEventListener('pointerdown', on);
  btn.addEventListener('pointerup', off);
  btn.addEventListener('pointerleave', off);
  btn.addEventListener('pointercancel', off);
}
const itemBtn = document.querySelector('[data-item]');
if (itemBtn) {
  itemBtn.addEventListener('pointerdown', (e) => {
    e.preventDefault();
    if (race.state === 'menu' || race.state === 'podium') startRace();
    else input.useItem = true;
  });
  itemBtn.addEventListener('pointerup', () => { input.useItem = false; });
}

// --- Main loop -----------------------------------------------------------
let lastTs = performance.now();
function frame(ts) {
  requestAnimationFrame(frame);
  let dt = Math.min(0.05, (ts - lastTs) / 1000);
  lastTs = ts;
  if (shotParam) { render(); return; } // frozen staging state
  if (paused) { render(); return; }
  if (race.state === 'menu' || race.state === 'podium') {
    race.time += dt;
    for (const c of race.confetti) { c.y += c.vy * dt; c.x += c.vx * dt; c.rot += c.vr * dt; }
    race.confetti = race.confetti.filter((c) => c.y < 1.1);
    if (race.state === 'podium' && race.confetti.length < 40) SSK.spawnConfetti(race, 30);
    render();
    return;
  }
  // Mouse steering blends in only while racing and no keys held.
  const eff = { ...input };
  if (!input.left && !input.right && Math.abs(mouseSteer) > 0.22) {
    if (mouseSteer < 0) eff.left = true; else eff.right = true;
  }
  if (race.state === 'racing' && !input.gas && !input.brake) eff.gas = true; // karts roll on
  const prevCountdown = race.countdown;
  SSK.stepRace(race, eff, dt);
  if (race.state === 'countdown') {
    const n = Math.ceil(race.countdown - 0.6);
    if (n !== lastCountShown && n >= 1 && n <= 3) { lastCountShown = n; SSK.audio.count(false); }
  }
  if (prevCountdown > 0 && race.state === 'racing') SSK.audio.count(true);
  if (race.state === 'finished') {
    if (!finishedAt) finishedAt = race.time;
    race.player.speed = Math.max(0, race.player.speed - SSK.MAX_SPEED * 0.5 * dt);
    race.player.dist += race.player.speed * dt;
    for (const c of race.confetti) { c.y += c.vy * dt; c.rot += c.vr * dt; }
    if (race.time - finishedAt > 3.2) {
      race.state = 'podium';
      finishedAt = 0;
    }
  }
  SSK.audio.engine(race.player.speed / SSK.MAX_SPEED, race.state === 'racing');
  render();
}
requestAnimationFrame(frame);

if (params.get('selftest')) SSK.runSelfTest();
