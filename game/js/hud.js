// SOLAR SPLASH KARTS — four-corner HUD, at most ~15% of the frame.
// Top-left: item slot with icon + label. Top-right: circuit minimap
// with all 12 racers. Bottom-left: LAP + timer + coins. Bottom-right:
// giant position + speedometer arc. Every glyph carries a dark
// outline so it survives contact-sheet shrinking.
'use strict';
window.SSK = window.SSK || {};

SSK.ordinal = function ordinal(n) {
  if (n === 1) return '1st';
  if (n === 2) return '2nd';
  if (n === 3) return '3rd';
  return n + 'th';
};

SSK.formatTime = function formatTime(t) {
  const m = Math.floor(t / 60);
  const s = t - m * 60;
  return m + ':' + (s < 10 ? '0' : '') + s.toFixed(1);
};

function hudText(ctx, text, x, y, size, fill, align) {
  ctx.font = `900 ${Math.round(size)}px Arial, sans-serif`;
  ctx.textAlign = align || 'left';
  ctx.textBaseline = 'alphabetic';
  ctx.lineWidth = Math.max(3, size * 0.16);
  ctx.strokeStyle = 'rgba(12,16,28,0.92)';
  ctx.lineJoin = 'round';
  ctx.strokeText(text, x, y);
  ctx.fillStyle = fill;
  ctx.fillText(text, x, y);
}

SSK.drawHUD = function drawHUD(ctx, W, H, race) {
  const p = race.player;
  const u = H / 800; // HUD unit, authored at 1280x800
  // --- Top-left: item slot (filled, labelled, never blank) -----------
  const slot = 104 * u;
  const sx = 22 * u, sy = 20 * u;
  ctx.save();
  ctx.fillStyle = 'rgba(10,14,26,0.62)';
  SSK.roundRect(ctx, sx, sy, slot, slot, 18 * u);
  ctx.fill();
  ctx.strokeStyle = p.item ? '#ffd21a' : 'rgba(255,255,255,0.75)';
  ctx.lineWidth = 4 * u;
  SSK.roundRect(ctx, sx, sy, slot, slot, 18 * u);
  ctx.stroke();
  if (p.item && p.itemRoulette <= 0) {
    SSK.drawItemIcon(ctx, sx + slot / 2, sy + slot * 0.44, slot * 0.78, p.item);
    hudText(ctx, SSK.ITEM_LABEL[p.item], sx + slot / 2, sy + slot * 0.94, 21 * u, '#ffffff', 'center');
  } else if (p.item) {
    const kinds = SSK.ITEM_KINDS;
    const kind = kinds[Math.floor(race.time * 14) % kinds.length];
    SSK.drawItemIcon(ctx, sx + slot / 2, sy + slot * 0.46, slot * 0.78, kind);
    hudText(ctx, '···', sx + slot / 2, sy + slot * 0.94, 21 * u, '#ffffff', 'center');
  } else {
    ctx.fillStyle = 'rgba(255,255,255,0.85)';
    ctx.font = `900 ${Math.round(58 * u)}px Arial, sans-serif`;
    ctx.textAlign = 'center'; ctx.textBaseline = 'middle';
    ctx.fillText('?', sx + slot / 2, sy + slot * 0.46);
    hudText(ctx, 'ITEM', sx + slot / 2, sy + slot * 0.94, 21 * u, '#ffffff', 'center');
  }
  ctx.restore();
  // Active-effect chips under the slot.
  let chipY = sy + slot + 14 * u;
  const chip = (label, color) => {
    ctx.font = `900 ${Math.round(19 * u)}px Arial, sans-serif`;
    const w = ctx.measureText(label).width + 22 * u;
    ctx.fillStyle = 'rgba(10,14,26,0.62)';
    SSK.roundRect(ctx, sx, chipY, w, 30 * u, 15 * u);
    ctx.fill();
    hudText(ctx, label, sx + 11 * u, chipY + 22 * u, 19 * u, color, 'left');
    chipY += 38 * u;
  };
  if (p.star > 0) chip('★ STAR ' + p.star.toFixed(0), '#ffd21a');
  if (p.shield > 0) chip('◉ SHIELD', '#5ee6ff');
  if (p.drift > 0.12) chip(p.drift > 1.1 ? 'DRIFT MAX!' : 'DRIFT…', p.drift > 1.1 ? '#ff8a1a' : '#5ee6ff');
  if (p.inSplash) chip(p.boost > 0 ? '☀ SPLASH BOOST!' : 'SPLASH CHARGING…', p.boost > 0 ? '#ffd21a' : '#5ee6ff');
  else if (p.boost > 0) chip('☀ SOLAR BOOST', '#ffd21a');
  // Solar meter: splash + pads fill it, full fires the boost.
  ctx.save();
  ctx.fillStyle = 'rgba(10,14,26,0.62)';
  SSK.roundRect(ctx, sx, chipY, 210 * u, 34 * u, 10 * u); ctx.fill();
  const mg = ctx.createLinearGradient(sx, 0, sx + 210 * u, 0);
  mg.addColorStop(0, '#22b6ff'); mg.addColorStop(0.6, '#ffd21a'); mg.addColorStop(1, '#ff8a1a');
  ctx.fillStyle = mg;
  if (p.meter > 1) { SSK.roundRect(ctx, sx + 4 * u, chipY + 4 * u, 202 * u * Math.min(1, p.meter / 100), 26 * u, 7 * u); ctx.fill(); }
  hudText(ctx, '☀ SOLAR ' + Math.round(p.meter) + '%', sx + 105 * u, chipY + 25 * u, 19 * u, '#ffffff', 'center');
  ctx.restore();

  // --- Top-right: minimap outline + 12 racer dots ---------------------
  const mapW = 150 * u, mapH = 172 * u;
  const mx = W - mapW - 22 * u, my = 18 * u;
  ctx.save();
  ctx.fillStyle = 'rgba(10,14,26,0.48)';
  SSK.roundRect(ctx, mx - 10 * u, my - 8 * u, mapW + 20 * u, mapH + 34 * u, 16 * u);
  ctx.fill();
  const pts = race.minimap;
  ctx.strokeStyle = 'rgba(0,0,0,0.55)';
  ctx.lineWidth = 13 * u;
  ctx.lineJoin = 'round';
  ctx.beginPath();
  pts.forEach((pt, i) => {
    const x = mx + pt.x * mapW, y = my + pt.y * mapH;
    if (i === 0) ctx.moveTo(x, y); else ctx.lineTo(x, y);
  });
  ctx.closePath(); ctx.stroke();
  ctx.strokeStyle = '#ffffff';
  ctx.lineWidth = 8 * u;
  ctx.stroke();
  // Finish marker at segment 0.
  const fp = pts[0];
  ctx.fillStyle = '#14141c';
  ctx.fillRect(mx + fp.x * mapW - 8 * u, my + fp.y * mapH - 8 * u, 16 * u, 16 * u);
  ctx.fillStyle = '#ffffff';
  ctx.fillRect(mx + fp.x * mapW - 8 * u, my + fp.y * mapH - 8 * u, 8 * u, 8 * u);
  ctx.fillRect(mx + fp.x * mapW, my + fp.y * mapH, 8 * u, 8 * u);
  const dot = (dist, color, r, ring) => {
    const n = race.segments.length;
    const idx = ((Math.floor(dist / SSK.SEG_LEN) % n) + n) % n;
    const pt = pts[idx];
    const x = mx + pt.x * mapW, y = my + pt.y * mapH;
    ctx.fillStyle = color;
    ctx.beginPath(); ctx.arc(x, y, r, 0, Math.PI * 2); ctx.fill();
    if (ring) {
      ctx.strokeStyle = '#ffffff';
      ctx.lineWidth = 3 * u;
      ctx.stroke();
    }
  };
  for (const r of race.rivals) dot(r.dist, r.racer.body, 6.5 * u, false);
  const blink = 0.5 + 0.5 * Math.sin(race.time * 7);
  dot(p.dist, '#ff3b1f', (10 + blink * 2.5) * u, true);
  hudText(ctx, race.theme.name, mx + mapW / 2, my + mapH + 24 * u, 17 * u, '#ffffff', 'center');
  ctx.restore();
  // --- Bottom corners on backing panels: never cut or overlapped ----
  ctx.save();
  ctx.fillStyle = 'rgba(10,14,26,0.55)';
  SSK.roundRect(ctx, 12 * u, H - 140 * u, 300 * u, 128 * u, 16 * u); ctx.fill();
  SSK.roundRect(ctx, W - 372 * u, H - 140 * u, 360 * u, 128 * u, 16 * u); ctx.fill();
  ctx.restore();
  // --- Bottom-left: LAP + timer + coins -------------------------------
  const lapLabel = 'LAP ' + p.lap + '/' + SSK.LAPS;
  hudText(ctx, lapLabel, 24 * u, H - 78 * u, 56 * u, p.lap === 3 ? '#ffd21a' : '#ffffff', 'left');
  hudText(ctx, SSK.formatTime(race.raceTime), 26 * u, H - 34 * u, 34 * u, '#c8f4ff', 'left');
  SSK.drawCoin(ctx, 168 * u, H - 46 * u, 34 * u, race.time);
  hudText(ctx, '×' + p.coins, 190 * u, H - 34 * u, 32 * u, '#ffd21a', 'left');

  // --- Bottom-right: giant position + speedometer arc -----------------
  const kmh = Math.round((p.speed / SSK.MAX_SPEED) * 168);
  const posText = SSK.ordinal(p.position);
  hudText(ctx, posText, W - 24 * u, H - 92 * u, 92 * u, p.position === 1 ? '#ffd21a' : '#ffffff', 'right');
  hudText(ctx, '/ 12', W - 24 * u, H - 58 * u, 30 * u, '#c8f4ff', 'right');
  // Speed arc gauge.
  const gx = W - 292 * u, gy = H - 62 * u, gr = 46 * u;
  const frac = Math.min(1, kmh / 225);
  ctx.save();
  ctx.lineCap = 'round';
  ctx.strokeStyle = 'rgba(10,14,26,0.65)';
  ctx.lineWidth = 15 * u;
  ctx.beginPath();
  ctx.arc(gx, gy, gr, Math.PI * 0.85, Math.PI * 2.15);
  ctx.stroke();
  const arcGrad = ctx.createLinearGradient(gx - gr, gy, gx + gr, gy);
  arcGrad.addColorStop(0, '#22e6ff');
  arcGrad.addColorStop(0.6, '#ffd21a');
  arcGrad.addColorStop(1, '#ff3b1f');
  ctx.strokeStyle = arcGrad;
  ctx.lineWidth = 11 * u;
  ctx.beginPath();
  ctx.arc(gx, gy, gr, Math.PI * 0.85, Math.PI * (0.85 + 1.3 * frac));
  ctx.stroke();
  ctx.restore();
  hudText(ctx, String(kmh), gx, gy + 16 * u, 42 * u, '#ffffff', 'center');
  hudText(ctx, 'km/h', gx, gy + 42 * u, 19 * u, '#c8f4ff', 'center');

  // --- Centre banner (GO! / FINAL LAP! / FINISH!) ----------------------
  if (race.banner && race.time < race.bannerUntil) {
    const remain = race.bannerUntil - race.time;
    const pop = Math.min(1, (1.6 - Math.min(1.6, remain)) * 4 + 0.6);
    const size = 118 * u * Math.min(1.12, pop);
    ctx.save();
    ctx.translate(W / 2, H * 0.42);
    ctx.rotate(-0.03);
    ctx.font = `900 ${Math.round(size)}px Arial, sans-serif`;
    ctx.textAlign = 'center'; ctx.textBaseline = 'middle';
    ctx.lineJoin = 'round';
    ctx.lineWidth = size * 0.20;
    ctx.strokeStyle = 'rgba(12,16,28,0.95)';
    ctx.strokeText(race.banner, 0, 0);
    const bg = ctx.createLinearGradient(0, -size / 2, 0, size / 2);
    bg.addColorStop(0, '#fff6a6');
    bg.addColorStop(0.55, '#ffd21a');
    bg.addColorStop(1, '#ff8a1a');
    ctx.fillStyle = bg;
    ctx.fillText(race.banner, 0, 0);
    ctx.restore();
  }
};
