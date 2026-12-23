// SOLAR SPLASH KARTS — sky, parallax coast and the pseudo-3D road.
// Segments are projected from the chase camera; road polygons are
// painted near-to-far with a horizon clip, then karts, item boxes and
// roadside dressing are painted far-to-near on top.
'use strict';
window.SSK = window.SSK || {};

SSK.project = function project(p, camX, camY, camZ, W, H) {
  const dz = Math.max(1, p.z - camZ);
  const scale = SSK.CAM_DEPTH / dz;
  return {
    scale,
    x: W / 2 + (scale * (p.x - camX) * W) / 2,
    y: H / 2 - (scale * (p.y - camY) * H) / 2,
    w: (scale * SSK.ROAD_HALF * W) / 2,
    dz,
  };
};

function poly(ctx, x1, y1, x2, y2, x3, y3, x4, y4, color) {
  ctx.fillStyle = color;
  ctx.beginPath();
  ctx.moveTo(x1, y1); ctx.lineTo(x2, y2); ctx.lineTo(x3, y3); ctx.lineTo(x4, y4);
  ctx.closePath(); ctx.fill();
}

// Sky gradient, sun/moon, clouds, two parallax hill layers and the sea.
SSK.drawSky = function drawSky(ctx, W, H, theme, skyShift, time) {
  const g = ctx.createLinearGradient(0, 0, 0, H * 0.62);
  g.addColorStop(0, theme.skyTop);
  g.addColorStop(0.55, theme.skyMid);
  g.addColorStop(1, theme.skyLow);
  ctx.fillStyle = g;
  ctx.fillRect(0, 0, W, H);
  if (theme.stars) {
    ctx.fillStyle = 'rgba(255,255,255,0.85)';
    for (let i = 0; i < 90; i++) {
      const x = ((i * 173.3) % W + W) % W;
      const y = (i * 97.7) % (H * 0.42);
      ctx.fillRect(x, y, i % 5 === 0 ? 3 : 2, i % 5 === 0 ? 3 : 2);
    }
  }
  // Sun with glow, drifting slowly against the steering.
  const sunX = W * 0.68 - skyShift * 0.35;
  const sunY = H * 0.17;
  const glow = ctx.createRadialGradient(sunX, sunY, 10, sunX, sunY, H * 0.34);
  glow.addColorStop(0, theme.sunGlow);
  glow.addColorStop(1, 'rgba(255,255,255,0)');
  ctx.fillStyle = glow;
  ctx.fillRect(0, 0, W, H * 0.62);
  ctx.fillStyle = theme.sun;
  ctx.beginPath(); ctx.arc(sunX, sunY, H * 0.075, 0, Math.PI * 2); ctx.fill();
  // Chunky clouds (two parallax speeds).
  ctx.fillStyle = theme.stars ? 'rgba(90,60,160,0.55)' : 'rgba(255,255,255,0.92)';
  for (let i = 0; i < 7; i++) {
    const speed = i % 2 ? 6 : 11;
    const cx = (((i * 331 + time * speed - skyShift * (i % 2 ? 0.5 : 0.9)) % (W + 360)) + W + 360) % (W + 360) - 180;
    const cy = H * (0.07 + (i % 3) * 0.075);
    const s = 46 + (i % 3) * 22;
    ctx.beginPath();
    ctx.ellipse(cx, cy, s * 1.5, s * 0.42, 0, 0, Math.PI * 2);
    ctx.ellipse(cx - s * 0.7, cy + s * 0.12, s * 0.9, s * 0.34, 0, 0, Math.PI * 2);
    ctx.ellipse(cx + s * 0.75, cy + s * 0.10, s, s * 0.36, 0, 0, Math.PI * 2);
    ctx.fill();
  }
  // Far hills + lighthouse landmark, then nearer headland.
  const horizon = H * 0.52;
  ctx.fillStyle = theme.farHill;
  ctx.beginPath();
  ctx.moveTo(0, horizon);
  for (let x = 0; x <= W; x += 32) {
    const t = (x + skyShift * 0.45) / W;
    ctx.lineTo(x, horizon - H * (0.10 + 0.07 * Math.sin(t * 9.2) + 0.04 * Math.sin(t * 23)));
  }
  ctx.lineTo(W, horizon); ctx.closePath(); ctx.fill();
  // Lighthouse on the far headland — the track's landmark.
  const lhX = W * 0.16 - skyShift * 0.45;
  const lhBase = horizon - H * 0.13;
  ctx.fillStyle = '#ffffff';
  ctx.beginPath();
  ctx.moveTo(lhX - 13, lhBase); ctx.lineTo(lhX - 8, lhBase - H * 0.17);
  ctx.lineTo(lhX + 8, lhBase - H * 0.17); ctx.lineTo(lhX + 13, lhBase);
  ctx.closePath(); ctx.fill();
  ctx.fillStyle = '#e83a3a';
  for (let i = 0; i < 3; i++) ctx.fillRect(lhX - 11 + i, lhBase - H * (0.045 + i * 0.05), 22 - i * 2, H * 0.026);
  ctx.fillStyle = '#2b2b3a';
  ctx.fillRect(lhX - 10, lhBase - H * 0.195, 20, H * 0.028);
  ctx.fillStyle = '#ffe97a';
  ctx.beginPath(); ctx.arc(lhX, lhBase - H * 0.181, 6, 0, Math.PI * 2); ctx.fill();
  ctx.fillStyle = theme.nearHill;
  ctx.beginPath();
  ctx.moveTo(0, horizon + 4);
  for (let x = 0; x <= W; x += 32) {
    const t = (x + skyShift * 0.8) / W;
    ctx.lineTo(x, horizon - H * (0.035 + 0.045 * Math.sin(t * 13.7 + 2)));
  }
  ctx.lineTo(W, horizon + 4); ctx.closePath(); ctx.fill();
  // Sea band glittering at the horizon edges.
  ctx.fillStyle = theme.sea;
  ctx.fillRect(0, horizon, W, 5);
};

// Paint the road and return the projected segments for sprite passes.
SSK.drawRoad = function drawRoad(ctx, W, H, race) {
  const segments = race.segments;
  const N = segments.length;
  const theme = race.theme;
  const camZ = race.player.dist - SSK.PLAYER_Z;
  const baseIndex = Math.floor(camZ / SSK.SEG_LEN);
  const baseSeg = segments[((baseIndex % N) + N) % N];
  const basePercent = (camZ - baseIndex * SSK.SEG_LEN) / SSK.SEG_LEN;
  const playerSeg = segments[((Math.floor(race.player.dist / SSK.SEG_LEN) % N) + N) % N];
  const playerPercent = (race.player.dist % SSK.SEG_LEN) / SSK.SEG_LEN;
  const playerY = playerSeg.y1 + (playerSeg.y2 - playerSeg.y1) * playerPercent;
  const camY = playerY + SSK.CAM_HEIGHT;
  const camX = race.player.x * SSK.ROAD_HALF;

  let x = 0;
  let dx = -(baseSeg.curve * basePercent);
  let maxY = H;
  const drawn = [];
  for (let n = 0; n < SSK.DRAW_SEGMENTS; n++) {
    const seg = segments[(((baseIndex + n) % N) + N) % N];
    const looped = baseIndex + n >= N * Math.ceil((baseIndex + 1) / N) && seg.index < ((baseIndex % N) + N) % N;
    const z1 = (baseIndex + n) * SSK.SEG_LEN;
    const p1 = { x: x, y: seg.y1, z: z1 };
    const p2 = { x: x + dx, y: seg.y2, z: z1 + SSK.SEG_LEN };
    x += dx;
    dx += seg.curve;
    seg.screen1 = SSK.project(p1, camX, camY, camZ, W, H);
    seg.screen2 = SSK.project(p2, camX, camY, camZ, W, H);
    seg.clipY = maxY;
    seg.fog = Math.pow(n / SSK.DRAW_SEGMENTS, 2) * 0.82;
    seg.looped = looped;
    drawn.push(seg);
    if (seg.screen1.dz <= SSK.CAM_DEPTH || seg.screen2.y >= seg.screen1.y || seg.screen2.y >= maxY) {
      seg.hidden = true;
      continue;
    }
    seg.hidden = false;
    const alt = Math.floor(seg.index / 3) % 2 === 0;
    const s1 = seg.screen1, s2 = seg.screen2;
    // Ground, sea glittering beyond the sand, rumble, asphalt.
    ctx.fillStyle = alt ? theme.groundA : theme.groundB;
    ctx.fillRect(0, s2.y, W, s1.y - s2.y);
    const r1 = s1.w * 0.14, r2 = s2.w * 0.14;
    poly(ctx, s1.x - s1.w * 3.4, s1.y, s1.x - s1.w - r1 * 2.2, s1.y, s2.x - s2.w - r2 * 2.2, s2.y, s2.x - s2.w * 3.4, s2.y, theme.sea);
    poly(ctx, s1.x + s1.w + r1 * 2.2, s1.y, s1.x + s1.w * 3.4, s1.y, s2.x + s2.w * 3.4, s2.y, s2.x + s2.w + r2 * 2.2, s2.y, theme.sea);
    poly(ctx, s1.x - s1.w - r1 * 2.2, s1.y, s1.x - s1.w, s1.y, s2.x - s2.w, s2.y, s2.x - s2.w - r2 * 2.2, s2.y, theme.sand);
    poly(ctx, s1.x + s1.w + r1 * 2.2, s1.y, s1.x + s1.w, s1.y, s2.x + s2.w, s2.y, s2.x + s2.w + r2 * 2.2, s2.y, theme.sand);
    const rumble = alt ? theme.rumbleA : theme.rumbleB;
    poly(ctx, s1.x - s1.w - r1, s1.y, s1.x - s1.w, s1.y, s2.x - s2.w, s2.y, s2.x - s2.w - r2, s2.y, rumble);
    poly(ctx, s1.x + s1.w + r1, s1.y, s1.x + s1.w, s1.y, s2.x + s2.w, s2.y, s2.x + s2.w + r2, s2.y, rumble);
    poly(ctx, s1.x - s1.w, s1.y, s1.x + s1.w, s1.y, s2.x + s2.w, s2.y, s2.x - s2.w, s2.y, alt ? theme.roadA : theme.roadB);
    // Lane dashes.
    if (alt) {
      for (const laneX of [-0.34, 0.34]) {
        const lw1 = s1.w * 0.022, lw2 = s2.w * 0.022;
        poly(ctx,
          s1.x + laneX * s1.w - lw1, s1.y, s1.x + laneX * s1.w + lw1, s1.y,
          s2.x + laneX * s2.w + lw2, s2.y, s2.x + laneX * s2.w - lw2, s2.y, theme.lane);
      }
    }
    SSK.drawDecals(ctx, seg, theme, race.time);
    if (seg.fog > 0.02) {
      ctx.fillStyle = theme.fog + seg.fog.toFixed(3) + ')';
      ctx.fillRect(0, s2.y, W, s1.y - s2.y);
    }
    maxY = s1.y;
  }
  race.drawnSegments = drawn;
  race.camZ = camZ;
  return drawn;
};

// Painted road decals: finish checker, grid slots, boost chevrons.
SSK.drawDecals = function drawDecals(ctx, seg, theme, time) {
  const s1 = seg.screen1, s2 = seg.screen2;
  for (const d of seg.decals) {
    if (d.kind === 'finish') {
      const cols = 10;
      for (let c = 0; c < cols; c++) {
        const fx1 = -1 + (c * 2) / cols, fx2 = -1 + ((c + 1) * 2) / cols;
        poly(ctx,
          s1.x + fx1 * s1.w, s1.y, s1.x + fx2 * s1.w, s1.y,
          s2.x + fx2 * s2.w, s2.y, s2.x + fx1 * s2.w, s2.y,
          c % 2 === 0 ? '#ffffff' : '#14141c');
      }
    } else if (d.kind === 'grid') {
      const half = 0.30;
      ctx.strokeStyle = 'rgba(255,255,255,0.95)';
      ctx.lineWidth = Math.max(2, s1.w * 0.018);
      ctx.beginPath();
      ctx.moveTo(s1.x + (d.offset - half) * s1.w, s1.y);
      ctx.lineTo(s1.x + (d.offset + half) * s1.w, s1.y);
      ctx.lineTo(s2.x + (d.offset + half) * s2.w, s2.y);
      ctx.lineTo(s2.x + (d.offset - half) * s2.w, s2.y);
      ctx.closePath(); ctx.stroke();
      if (s1.w > 130) {
        ctx.fillStyle = 'rgba(255,255,255,0.9)';
        ctx.font = `900 ${Math.round(s1.w * 0.11)}px Arial, sans-serif`;
        ctx.textAlign = 'center'; ctx.textBaseline = 'middle';
        ctx.save();
        ctx.translate(s1.x + d.offset * s1.w, (s1.y + s2.y) / 2);
        ctx.scale(1, 0.45);
        ctx.fillText(String(d.num), 0, 0);
        ctx.restore();
      }
    } else if (d.kind === 'splash') {
      // Flooded shallows across the whole road: bright water, foam
      // chevrons pointing the way through.
      const wave = 0.72 + 0.28 * Math.sin(time * 6 + seg.index * 1.7);
      poly(ctx,
        s1.x - s1.w, s1.y, s1.x + s1.w, s1.y,
        s2.x + s2.w, s2.y, s2.x - s2.w, s2.y,
        `rgba(24,170,230,${0.62 * wave})`);
      ctx.fillStyle = `rgba(255,255,255,${0.75 * wave})`;
      const midY = (s1.y + s2.y) / 2;
      for (const fx of [-0.55, 0, 0.55]) {
        const cx = (s1.x + fx * s1.w + s2.x + fx * s2.w) / 2;
        const cw = s1.w * 0.16, ch = Math.max(2, (s1.y - s2.y) * 0.5);
        ctx.beginPath();
        ctx.moveTo(cx - cw, midY + ch * 0.5);
        ctx.lineTo(cx, midY - ch * 0.5);
        ctx.lineTo(cx + cw, midY + ch * 0.5);
        ctx.lineTo(cx + cw * 0.5, midY + ch * 0.5);
        ctx.lineTo(cx, midY);
        ctx.lineTo(cx - cw * 0.5, midY + ch * 0.5);
        ctx.closePath(); ctx.fill();
      }
    } else if (d.kind === 'boost') {
      // Solar panel pad: gold cells, sun-bright chevron.
      const pulse = 0.8 + 0.2 * Math.sin(time * 8);
      const half = 0.34;
      poly(ctx,
        s1.x + (d.offset - half) * s1.w, s1.y, s1.x + (d.offset + half) * s1.w, s1.y,
        s2.x + (d.offset + half) * s2.w, s2.y, s2.x + (d.offset - half) * s2.w, s2.y,
        `rgba(255,176,26,${0.85 * pulse})`);
      ctx.fillStyle = `rgba(255,255,255,${0.9 * pulse})`;
      const midY = (s1.y + s2.y) / 2;
      const midX = (s1.x + d.offset * s1.w + s2.x + d.offset * s2.w) / 2;
      const cw = s1.w * 0.20, ch = Math.max(3, (s1.y - s2.y) * 0.42);
      ctx.beginPath();
      ctx.moveTo(midX - cw, midY + ch * 0.5);
      ctx.lineTo(midX, midY - ch * 0.5);
      ctx.lineTo(midX + cw, midY + ch * 0.5);
      ctx.lineTo(midX + cw * 0.55, midY + ch * 0.5);
      ctx.lineTo(midX, midY - ch * 0.05);
      ctx.lineTo(midX - cw * 0.55, midY + ch * 0.5);
      ctx.closePath(); ctx.fill();
    }
  }
};

// Roadside dressing sprites, scaled by the segment projection.
SSK.drawRoadside = function drawRoadside(ctx, seg, theme, time, W) {
  const s = seg.screen1;
  for (const spr of seg.sprites) {
    const scale = s.scale;
    const destX = s.x + scale * spr.offset * SSK.ROAD_HALF * (W / 2);
    const destY = s.y;
    const unit = scale * (W / 2); // pixels per world unit at this depth
    if (destY > seg.clipY + 4) continue;
    ctx.save();
    ctx.beginPath();
    ctx.rect(0, 0, W, seg.clipY);
    ctx.clip();
    if (spr.kind === 'palm') {
      const hgt = 780 * unit;
      if (hgt < 6) { ctx.restore(); continue; }
      ctx.fillStyle = 'rgba(0,0,0,0.28)';
      ctx.beginPath(); ctx.ellipse(destX, destY, hgt * 0.30, hgt * 0.05, 0, 0, Math.PI * 2); ctx.fill();
      ctx.strokeStyle = theme.trunk;
      ctx.lineWidth = Math.max(2, hgt * 0.055);
      ctx.lineCap = 'round';
      const sway = Math.sin(time * 1.3 + seg.index) * hgt * 0.02;
      ctx.beginPath();
      ctx.moveTo(destX, destY);
      ctx.quadraticCurveTo(destX + hgt * 0.10, destY - hgt * 0.55, destX + hgt * 0.22 + sway, destY - hgt);
      ctx.stroke();
      const topX = destX + hgt * 0.22 + sway, topY = destY - hgt;
      ctx.strokeStyle = theme.palm;
      ctx.lineWidth = Math.max(2, hgt * 0.045);
      for (let i = 0; i < 7; i++) {
        const a = Math.PI * (0.08 + i * 0.14);
        ctx.beginPath();
        ctx.moveTo(topX, topY);
        ctx.quadraticCurveTo(
          topX + Math.cos(a) * hgt * 0.34, topY - Math.sin(a) * hgt * 0.30,
          topX + Math.cos(a) * hgt * 0.52, topY - Math.sin(a) * hgt * 0.16 + hgt * 0.10);
        ctx.stroke();
      }
      ctx.fillStyle = '#8a5a33';
      ctx.beginPath(); ctx.arc(topX, topY + hgt * 0.03, hgt * 0.045, 0, Math.PI * 2); ctx.fill();
    } else if (spr.kind === 'tires') {
      const wdt = 300 * unit;
      if (wdt < 5) { ctx.restore(); continue; }
      const cols = ['#e83a3a', '#ffffff', '#1450ff', '#ffd21a'];
      for (let i = 0; i < 4; i++) {
        ctx.fillStyle = cols[(i + seg.index) % 4];
        SSK.roundRect(ctx, destX - wdt / 2, destY - wdt * 0.34 * (i + 1), wdt, wdt * 0.36, wdt * 0.10);
        ctx.fill();
        ctx.strokeStyle = 'rgba(0,0,0,0.3)';
        ctx.lineWidth = Math.max(1, wdt * 0.03);
        ctx.stroke();
      }
    } else if (spr.kind === 'cone') {
      const hgt = 260 * unit;
      if (hgt < 4) { ctx.restore(); continue; }
      ctx.fillStyle = '#ff6a00';
      ctx.beginPath();
      ctx.moveTo(destX - hgt * 0.34, destY);
      ctx.lineTo(destX, destY - hgt);
      ctx.lineTo(destX + hgt * 0.34, destY);
      ctx.closePath(); ctx.fill();
      ctx.fillStyle = '#ffffff';
      ctx.fillRect(destX - hgt * 0.20, destY - hgt * 0.52, hgt * 0.40, hgt * 0.18);
    } else if (spr.kind === 'lamp') {
      const hgt = 900 * unit;
      if (hgt < 8 || hgt > 540) { ctx.restore(); continue; }
      ctx.strokeStyle = '#2b2e3a';
      ctx.lineWidth = Math.max(2, hgt * 0.03);
      ctx.beginPath();
      ctx.moveTo(destX, destY);
      ctx.lineTo(destX, destY - hgt);
      ctx.lineTo(destX + (spr.offset < 0 ? 1 : -1) * hgt * 0.22, destY - hgt);
      ctx.stroke();
      const lampX = destX + (spr.offset < 0 ? 1 : -1) * hgt * 0.22;
      ctx.fillStyle = '#ffe97a';
      ctx.shadowColor = 'rgba(255,233,122,0.9)';
      ctx.shadowBlur = hgt * 0.12;
      ctx.beginPath(); ctx.arc(lampX, destY - hgt + hgt * 0.02, hgt * 0.045, 0, Math.PI * 2); ctx.fill();
      ctx.shadowBlur = 0;
    } else if (spr.kind === 'sign') {
      const wdt = 720 * unit;
      if (wdt < 26) { ctx.restore(); continue; }
      const hgt = wdt * 0.42;
      ctx.fillStyle = '#4a4a55';
      ctx.fillRect(destX - wdt * 0.04, destY - hgt * 1.5, wdt * 0.08, hgt * 1.5);
      ctx.fillStyle = theme.signBg;
      SSK.roundRect(ctx, destX - wdt / 2, destY - hgt * 2.15, wdt, hgt, wdt * 0.06);
      ctx.fill();
      ctx.strokeStyle = '#ffffff';
      ctx.lineWidth = Math.max(2, wdt * 0.025);
      SSK.roundRect(ctx, destX - wdt / 2, destY - hgt * 2.15, wdt, hgt, wdt * 0.06);
      ctx.stroke();
      ctx.fillStyle = theme.signFg;
      const words = ['SOLAR SPLASH', 'TURBO!', 'SUNSET BAY', 'GO GO GO!'];
      const word = words[seg.index % words.length];
      let signSize = hgt * 0.52;
      ctx.font = `900 ${Math.round(signSize)}px Arial, sans-serif`;
      while (ctx.measureText(word).width > wdt * 0.9 && signSize > 8) {
        signSize *= 0.92;
        ctx.font = `900 ${Math.round(signSize)}px Arial, sans-serif`;
      }
      ctx.textAlign = 'center'; ctx.textBaseline = 'middle';
      ctx.fillText(word, destX, destY - hgt * 1.64);
    } else if (spr.kind === 'balloon') {
      const r = Math.min(95, 340 * unit);
      if (r < 6) { ctx.restore(); continue; }
      const cols = ['#ff2e88', '#ffd21a', '#22e6ff', '#12b76a'];
      const bobY = Math.sin(time * 1.6 + seg.index * 2) * r * 0.12;
      ctx.strokeStyle = 'rgba(255,255,255,0.7)';
      ctx.lineWidth = Math.max(1, r * 0.03);
      ctx.beginPath();
      ctx.moveTo(destX, destY);
      ctx.lineTo(destX, destY - r * 2.6 + bobY);
      ctx.stroke();
      ctx.fillStyle = cols[seg.index % cols.length];
      ctx.beginPath();
      ctx.ellipse(destX, destY - r * 3.1 + bobY, r * 0.62, r * 0.78, 0, 0, Math.PI * 2);
      ctx.fill();
      ctx.fillStyle = 'rgba(255,255,255,0.55)';
      ctx.beginPath();
      ctx.ellipse(destX - r * 0.22, destY - r * 3.35 + bobY, r * 0.16, r * 0.26, -0.4, 0, Math.PI * 2);
      ctx.fill();
    } else if (spr.kind === 'stand') {
      const wdt = 1080 * unit;
      if (wdt < 30) { ctx.restore(); continue; }
      const hgt = wdt * 0.46;
      ctx.fillStyle = 'rgba(0,0,0,0.25)';
      ctx.beginPath(); ctx.ellipse(destX, destY, wdt * 0.52, hgt * 0.08, 0, 0, Math.PI * 2); ctx.fill();
      // Tiered bleachers with a dotted crowd.
      for (let row = 0; row < 4; row++) {
        const ry = destY - hgt * (0.18 + row * 0.20);
        ctx.fillStyle = row % 2 ? '#dfe6f2' : '#c9d4e8';
        ctx.fillRect(destX - wdt / 2, ry - hgt * 0.20, wdt, hgt * 0.20);
        const dots = Math.floor(wdt / Math.max(7, wdt * 0.045));
        for (let d = 0; d < dots; d++) {
          const seed = seg.index * 31 + row * 101 + d * 17;
          const cols = ['#ff3b1f', '#ffd21a', '#1450ff', '#12b76a', '#ff2e88', '#ffffff', '#00b8c9'];
          ctx.fillStyle = cols[seed % cols.length];
          const bounce = Math.abs(Math.sin(time * 5 + seed)) * hgt * 0.03;
          ctx.beginPath();
          ctx.arc(destX - wdt / 2 + ((d + 0.5) / dots) * wdt, ry - hgt * 0.10 - bounce, Math.max(1.6, wdt * 0.016), 0, Math.PI * 2);
          ctx.fill();
        }
      }
      // Roof + banner.
      ctx.fillStyle = '#e83a3a';
      ctx.beginPath();
      ctx.moveTo(destX - wdt * 0.56, destY - hgt * 1.02);
      ctx.lineTo(destX, destY - hgt * 1.24);
      ctx.lineTo(destX + wdt * 0.56, destY - hgt * 1.02);
      ctx.closePath(); ctx.fill();
      ctx.fillStyle = '#ffffff';
      ctx.font = `900 ${Math.round(hgt * 0.20)}px Arial, sans-serif`;
      ctx.textAlign = 'center'; ctx.textBaseline = 'middle';
      ctx.fillText('SOLAR SPLASH', destX, destY - hgt * 1.04);
    }
    ctx.restore();
  }
};

// Start/finish gantry arch carrying the game name, just past the line
// so it frames the pack in the cover shot.
SSK.drawArch = function drawArch(ctx, seg, theme, time, W) {
  const s = seg.screen1;
  if (!s || s.dz < 60) return;
  const unit = s.scale * (W / 2);
  const halfSpan = SSK.ROAD_HALF * 1.10 * unit;
  const pillarH = 1180 * unit;
  if (pillarH < 24) return;
  const groundY = s.y;
  const topY = groundY - pillarH;
  ctx.save();
  ctx.beginPath();
  ctx.rect(0, 0, W, seg.clipY);
  ctx.clip();
  for (const d of [-1, 1]) {
    const px = s.x + d * halfSpan;
    const pw = Math.max(8, 150 * unit);
    const g = ctx.createLinearGradient(px - pw / 2, 0, px + pw / 2, 0);
    g.addColorStop(0, '#2b2e3a'); g.addColorStop(0.5, '#565e70'); g.addColorStop(1, '#22242e');
    ctx.fillStyle = g;
    ctx.fillRect(px - pw / 2, topY, pw, pillarH);
    // Checker band on each pillar.
    const bandH = pillarH * 0.16;
    const cells = 4;
    for (let i = 0; i < cells; i++) {
      ctx.fillStyle = i % 2 ? '#14141c' : '#ffffff';
      ctx.fillRect(px - pw / 2, groundY - bandH + (bandH / cells) * i, pw / 2, bandH / cells);
      ctx.fillStyle = i % 2 ? '#ffffff' : '#14141c';
      ctx.fillRect(px, groundY - bandH + (bandH / cells) * i, pw / 2, bandH / cells);
    }
  }
  // Banner beam with the game name.
  const beamH = pillarH * 0.30;
  const beamGrad = ctx.createLinearGradient(0, topY, 0, topY + beamH);
  beamGrad.addColorStop(0, '#ff8a1a');
  beamGrad.addColorStop(0.55, '#ff5e1a');
  beamGrad.addColorStop(1, '#e83a3a');
  ctx.fillStyle = beamGrad;
  SSK.roundRect(ctx, s.x - halfSpan - 60 * unit, topY, halfSpan * 2 + 120 * unit, beamH, beamH * 0.22);
  ctx.fill();
  ctx.strokeStyle = '#ffffff';
  ctx.lineWidth = Math.max(2, beamH * 0.06);
  SSK.roundRect(ctx, s.x - halfSpan - 60 * unit, topY, halfSpan * 2 + 120 * unit, beamH, beamH * 0.22);
  ctx.stroke();
  ctx.fillStyle = '#ffffff';
  let nameSize = beamH * 0.58;
  ctx.font = `900 ${Math.round(nameSize)}px Arial, sans-serif`;
  const beamW = halfSpan * 2 + 120 * unit;
  while (ctx.measureText('SOLAR SPLASH KARTS').width > beamW * 0.92 && nameSize > 10) {
    nameSize *= 0.94;
    ctx.font = `900 ${Math.round(nameSize)}px Arial, sans-serif`;
  }
  ctx.textAlign = 'center'; ctx.textBaseline = 'middle';
  ctx.shadowColor = 'rgba(90,0,0,0.55)';
  ctx.shadowBlur = 0;
  ctx.shadowOffsetY = Math.max(2, beamH * 0.06);
  ctx.fillText('SOLAR SPLASH KARTS', s.x, topY + beamH * 0.54);
  ctx.shadowOffsetY = 0;
  // Start lights row under the beam.
  const lightY = topY + beamH + pillarH * 0.075;
  const lr = Math.max(4, pillarH * 0.045);
  ctx.fillStyle = '#1a1c24';
  SSK.roundRect(ctx, s.x - lr * 7.4, lightY - lr * 1.5, lr * 14.8, lr * 3, lr);
  ctx.fill();
  for (let i = 0; i < 5; i++) {
    ctx.fillStyle = '#2ee66a';
    ctx.shadowColor = 'rgba(46,230,106,0.95)';
    ctx.shadowBlur = lr * 1.6;
    ctx.beginPath();
    ctx.arc(s.x + (i - 2) * lr * 2.7, lightY, lr, 0, Math.PI * 2);
    ctx.fill();
  }
  ctx.shadowBlur = 0;
  // Flags on top.
  for (const d of [-1, 1]) {
    const fx = s.x + d * halfSpan;
    ctx.strokeStyle = '#ffffff';
    ctx.lineWidth = Math.max(2, pillarH * 0.012);
    ctx.beginPath();
    ctx.moveTo(fx, topY);
    ctx.lineTo(fx, topY - pillarH * 0.20);
    ctx.stroke();
    const wave = Math.sin(time * 6 + d) * pillarH * 0.02;
    ctx.fillStyle = d < 0 ? '#ffd21a' : '#22e6ff';
    ctx.beginPath();
    ctx.moveTo(fx, topY - pillarH * 0.20);
    ctx.lineTo(fx + d * pillarH * 0.20, topY - pillarH * 0.155 + wave);
    ctx.lineTo(fx, topY - pillarH * 0.11);
    ctx.closePath(); ctx.fill();
  }
  ctx.restore();
};
