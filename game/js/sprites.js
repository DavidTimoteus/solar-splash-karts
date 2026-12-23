// SOLAR SPLASH KARTS — procedural kart + object art.
// Every kart is drawn from shapes (body, spoiler, wheels, helmeted
// driver, exhaust) so 12 racers can wear 12 saturated liveries with
// contact shadows, boost flames and drift lean. No image assets.
'use strict';
window.SSK = window.SSK || {};

SSK.RACERS = [
  { name: 'YOU',  body: '#ff3b1f', trim: '#ffd21a', suit: '#ffffff', skin: '#f2b183' },
  { name: 'MIA',  body: '#ff2e88', trim: '#ffffff', suit: '#ffe3f1', skin: '#c97e56' },
  { name: 'KAI',  body: '#1450ff', trim: '#7df9ff', suit: '#dbe9ff', skin: '#8a5632' },
  { name: 'ZOE',  body: '#ffb01a', trim: '#7a2e00', suit: '#fff3d6', skin: '#f2b183' },
  { name: 'REX',  body: '#12b76a', trim: '#eaffea', suit: '#e2ffe9', skin: '#6e4426' },
  { name: 'IVY',  body: '#8a2be2', trim: '#ffd7ff', suit: '#f3e2ff', skin: '#f7c9a0' },
  { name: 'LEO',  body: '#00b8c9', trim: '#ffffff', suit: '#e0fbff', skin: '#c97e56' },
  { name: 'NIA',  body: '#ff6a00', trim: '#2b2b2b', suit: '#ffe9d6', skin: '#5a3a22' },
  { name: 'SAM',  body: '#e8e8f0', trim: '#ff3b1f', suit: '#ffffff', skin: '#f2b183' },
  { name: 'TARA', body: '#d90452', trim: '#ffd21a', suit: '#ffe3ec', skin: '#8a5632' },
  { name: 'JUDE', body: '#2e5e1e', trim: '#c6ff5e', suit: '#ecffd6', skin: '#f7c9a0' },
  { name: 'PIP',  body: '#5e3bff', trim: '#5ef2ff', suit: '#e6e0ff', skin: '#c97e56' },
];

function shade(hex, f) {
  const n = parseInt(hex.slice(1), 16);
  const r = Math.min(255, Math.max(0, Math.round(((n >> 16) & 255) * f)));
  const g = Math.min(255, Math.max(0, Math.round(((n >> 8) & 255) * f)));
  const b = Math.min(255, Math.max(0, Math.round((n & 255) * f)));
  return `rgb(${r},${g},${b})`;
}
SSK.shade = shade;

// Draw one kart from behind, centred at (cx, groundY), width w.
// lean: -1..1 steering/drift tilt. flame: 0 none, 1 boost, 2 star.
SSK.drawKart = function drawKart(ctx, cx, groundY, w, racer, opts = {}) {
  const h = w * 0.72;
  const lean = opts.lean || 0;
  const bounce = opts.bounce || 0;
  ctx.save();
  ctx.translate(cx, groundY - bounce);
  // Contact shadow first: nothing floats.
  ctx.fillStyle = 'rgba(0,0,0,0.35)';
  ctx.beginPath();
  ctx.ellipse(0, 2, w * 0.52, w * 0.10, 0, 0, Math.PI * 2);
  ctx.fill();
  ctx.rotate(lean * 0.16);
  const wheelW = w * 0.20, wheelH = w * 0.30;
  // Rear wheels (big, chunky) + hubs.
  for (const s of [-1, 1]) {
    const wx = s * w * 0.40;
    ctx.fillStyle = '#16181d';
    SSK.roundRect(ctx, wx - wheelW / 2, -wheelH, wheelW, wheelH, wheelW * 0.32);
    ctx.fill();
    ctx.fillStyle = '#3a3f4a';
    SSK.roundRect(ctx, wx - wheelW / 2, -wheelH, wheelW * 0.45, wheelH, wheelW * 0.3);
    ctx.fill();
    ctx.fillStyle = racer.trim;
    ctx.beginPath();
    ctx.arc(wx, -wheelH * 0.42, wheelW * 0.20, 0, Math.PI * 2);
    ctx.fill();
  }
  // Front wheels peeking out.
  for (const s of [-1, 1]) {
    ctx.fillStyle = '#1d2026';
    SSK.roundRect(ctx, s * w * 0.34 - w * 0.055, -w * 0.30, w * 0.11, w * 0.20, w * 0.04);
    ctx.fill();
  }
  // Body: rounded two-tone shell with a glossy highlight.
  const bodyGrad = ctx.createLinearGradient(0, -h * 0.62, 0, -h * 0.05);
  bodyGrad.addColorStop(0, shade(racer.body, 1.25));
  bodyGrad.addColorStop(0.55, racer.body);
  bodyGrad.addColorStop(1, shade(racer.body, 0.62));
  ctx.fillStyle = bodyGrad;
  ctx.beginPath();
  ctx.moveTo(-w * 0.40, -h * 0.10);
  ctx.quadraticCurveTo(-w * 0.44, -h * 0.52, -w * 0.24, -h * 0.60);
  ctx.lineTo(w * 0.24, -h * 0.60);
  ctx.quadraticCurveTo(w * 0.44, -h * 0.52, w * 0.40, -h * 0.10);
  ctx.quadraticCurveTo(0, h * 0.02, -w * 0.40, -h * 0.10);
  ctx.fill();
  ctx.strokeStyle = 'rgba(0,0,0,0.35)';
  ctx.lineWidth = Math.max(1.5, w * 0.012);
  ctx.stroke();
  // Racing stripe + number roundel.
  ctx.fillStyle = racer.trim;
  ctx.fillRect(-w * 0.055, -h * 0.60, w * 0.11, h * 0.50);
  if (opts.number != null && w > 46) {
    ctx.fillStyle = '#ffffff';
    ctx.beginPath();
    ctx.arc(0, -h * 0.33, w * 0.105, 0, Math.PI * 2);
    ctx.fill();
    ctx.fillStyle = '#1a1a22';
    ctx.font = `900 ${Math.round(w * 0.13)}px Arial, sans-serif`;
    ctx.textAlign = 'center'; ctx.textBaseline = 'middle';
    ctx.fillText(String(opts.number), 0, -h * 0.32);
  }
  // Side pods.
  for (const s of [-1, 1]) {
    ctx.fillStyle = shade(racer.body, 0.8);
    SSK.roundRect(ctx, s * w * 0.30 - w * 0.09, -h * 0.34, w * 0.18, h * 0.22, w * 0.05);
    ctx.fill();
  }
  // Driver: suit torso, arms to the wheel, helmet + visor stripe.
  ctx.fillStyle = racer.suit;
  ctx.beginPath();
  ctx.moveTo(-w * 0.17, -h * 0.52);
  ctx.quadraticCurveTo(-w * 0.19, -h * 0.86, 0, -h * 0.88);
  ctx.quadraticCurveTo(w * 0.19, -h * 0.86, w * 0.17, -h * 0.52);
  ctx.closePath(); ctx.fill();
  ctx.strokeStyle = racer.suit;
  ctx.lineWidth = w * 0.075; ctx.lineCap = 'round';
  for (const s of [-1, 1]) {
    ctx.beginPath();
    ctx.moveTo(s * w * 0.15, -h * 0.78);
    ctx.quadraticCurveTo(s * w * 0.27, -h * 0.66, s * w * 0.20, -h * 0.56);
    ctx.stroke();
  }
  // Scarf streaming behind the driver, in trim colour: identity you
  // can read from the chase camera at contact-sheet size.
  ctx.fillStyle = racer.trim;
  ctx.beginPath();
  const wave = Math.sin((opts.time || 0) * 9 + w) * h * 0.03;
  ctx.moveTo(-w * 0.06, -h * 0.84);
  ctx.quadraticCurveTo(-w * 0.30, -h * 0.80 + wave, -w * 0.42, -h * 0.66 + wave);
  ctx.quadraticCurveTo(-w * 0.28, -h * 0.62 + wave, -w * 0.05, -h * 0.70);
  ctx.closePath(); ctx.fill();
  // Gloves on the wheel.
  ctx.fillStyle = racer.body;
  for (const s of [-1, 1]) {
    ctx.beginPath(); ctx.arc(s * w * 0.20, -h * 0.56, w * 0.045, 0, Math.PI * 2); ctx.fill();
  }
  // Helmet.
  const helmR = w * 0.165;
  const helmGrad = ctx.createRadialGradient(-helmR * 0.4, -h * 1.02, helmR * 0.2, 0, -h * 0.96, helmR * 1.25);
  helmGrad.addColorStop(0, shade(racer.body, 1.45));
  helmGrad.addColorStop(1, shade(racer.body, 0.7));
  ctx.fillStyle = helmGrad;
  ctx.beginPath();
  ctx.arc(0, -h * 0.96, helmR, 0, Math.PI * 2);
  ctx.fill();
  ctx.strokeStyle = 'rgba(0,0,0,0.3)';
  ctx.lineWidth = Math.max(1.2, w * 0.01);
  ctx.stroke();
  ctx.fillStyle = racer.trim;
  ctx.fillRect(-helmR * 0.28, -h * 0.96 - helmR, helmR * 0.56, helmR * 1.15);
  // Helmet fin.
  ctx.beginPath();
  ctx.moveTo(-helmR * 0.16, -h * 0.96 - helmR * 0.92);
  ctx.lineTo(0, -h * 0.96 - helmR * 1.45);
  ctx.lineTo(helmR * 0.16, -h * 0.96 - helmR * 0.92);
  ctx.closePath(); ctx.fill();
  ctx.fillStyle = 'rgba(255,255,255,0.75)';
  ctx.beginPath();
  ctx.ellipse(-helmR * 0.45, -h * 0.96 - helmR * 0.45, helmR * 0.28, helmR * 0.16, -0.6, 0, Math.PI * 2);
  ctx.fill();
  // Spoiler on two struts, above and behind the driver.
  ctx.fillStyle = '#22242c';
  ctx.fillRect(-w * 0.17, -h * 0.86, w * 0.04, h * 0.28);
  ctx.fillRect(w * 0.13, -h * 0.86, w * 0.04, h * 0.28);
  const wingGrad = ctx.createLinearGradient(0, -h * 1.0, 0, -h * 0.85);
  wingGrad.addColorStop(0, shade(racer.body, 1.3));
  wingGrad.addColorStop(1, shade(racer.body, 0.75));
  ctx.fillStyle = wingGrad;
  SSK.roundRect(ctx, -w * 0.34, -h * 1.0, w * 0.68, h * 0.13, w * 0.04);
  ctx.fill();
  ctx.strokeStyle = 'rgba(0,0,0,0.35)';
  ctx.stroke();
  ctx.fillStyle = racer.trim;
  ctx.fillRect(-w * 0.34, -h * 0.90, w * 0.68, h * 0.03);
  for (const s of [-1, 1]) {
    ctx.fillStyle = shade(racer.body, 0.8);
    ctx.fillRect(s * w * 0.34 - (s > 0 ? w * 0.035 : 0), -h * 1.06, w * 0.035, h * 0.19);
  }
  // Exhausts + boost flame.
  for (const s of [-1, 1]) {
    ctx.fillStyle = '#9aa3b2';
    ctx.beginPath();
    ctx.arc(s * w * 0.17, -h * 0.10, w * 0.045, 0, Math.PI * 2);
    ctx.fill();
    ctx.fillStyle = '#2b2e36';
    ctx.beginPath();
    ctx.arc(s * w * 0.17, -h * 0.10, w * 0.028, 0, Math.PI * 2);
    ctx.fill();
    if (opts.flame) {
      const fl = w * (0.44 + 0.12 * Math.sin((opts.time || 0) * 40 + s));
      const fg = ctx.createLinearGradient(0, -h * 0.10, 0, -h * 0.10 + fl);
      fg.addColorStop(0, '#fff6a6');
      fg.addColorStop(0.4, opts.flame === 2 ? '#ffb01a' : '#ff8a1a');
      fg.addColorStop(1, 'rgba(255,90,0,0)');
      ctx.fillStyle = fg;
      ctx.beginPath();
      ctx.moveTo(s * w * 0.17 - w * 0.05, -h * 0.10);
      ctx.lineTo(s * w * 0.17, -h * 0.10 + fl);
      ctx.lineTo(s * w * 0.17 + w * 0.05, -h * 0.10);
      ctx.closePath(); ctx.fill();
    }
  }
  // Bubble shield.
  if (opts.shield) {
    ctx.strokeStyle = 'rgba(120,230,255,0.9)';
    ctx.lineWidth = Math.max(2, w * 0.02);
    ctx.fillStyle = 'rgba(120,230,255,0.16)';
    ctx.beginPath();
    ctx.ellipse(0, -h * 0.52, w * 0.58, h * 0.66, 0, 0, Math.PI * 2);
    ctx.fill(); ctx.stroke();
  }
  ctx.restore();
};

SSK.roundRect = function roundRect(ctx, x, y, w, h, r) {
  r = Math.min(r, w / 2, h / 2);
  ctx.beginPath();
  ctx.moveTo(x + r, y);
  ctx.arcTo(x + w, y, x + w, y + h, r);
  ctx.arcTo(x + w, y + h, x, y + h, r);
  ctx.arcTo(x, y + h, x, y, r);
  ctx.arcTo(x, y, x + w, y, r);
  ctx.closePath();
};

// Item icons, drawn big enough to read at contact-sheet size.
// kind: rocket | banana | mushroom | shield | star
SSK.drawItemIcon = function drawItemIcon(ctx, cx, cy, size, kind) {
  const s = size;
  ctx.save();
  ctx.translate(cx, cy);
  if (kind === 'rocket') {
    ctx.rotate(0.7);
    ctx.fillStyle = '#e8ecf4';
    ctx.beginPath();
    ctx.moveTo(0, -s * 0.5);
    ctx.quadraticCurveTo(s * 0.30, -s * 0.1, s * 0.22, s * 0.32);
    ctx.lineTo(-s * 0.22, s * 0.32);
    ctx.quadraticCurveTo(-s * 0.30, -s * 0.1, 0, -s * 0.5);
    ctx.fill();
    ctx.fillStyle = '#ff3b1f';
    ctx.beginPath();
    ctx.moveTo(0, -s * 0.5);
    ctx.quadraticCurveTo(s * 0.20, -s * 0.28, s * 0.24, -s * 0.05);
    ctx.lineTo(-s * 0.24, -s * 0.05);
    ctx.quadraticCurveTo(-s * 0.20, -s * 0.28, 0, -s * 0.5);
    ctx.fill();
    ctx.fillStyle = '#1450ff';
    ctx.beginPath(); ctx.arc(0, s * 0.08, s * 0.13, 0, Math.PI * 2); ctx.fill();
    ctx.fillStyle = '#ffffff';
    ctx.beginPath(); ctx.arc(-s * 0.04, s * 0.04, s * 0.05, 0, Math.PI * 2); ctx.fill();
    ctx.fillStyle = '#ff2e88';
    for (const d of [-1, 1]) {
      ctx.beginPath();
      ctx.moveTo(d * s * 0.20, s * 0.12);
      ctx.lineTo(d * s * 0.44, s * 0.44);
      ctx.lineTo(d * s * 0.18, s * 0.40);
      ctx.closePath(); ctx.fill();
    }
    const fg = ctx.createLinearGradient(0, s * 0.32, 0, s * 0.62);
    fg.addColorStop(0, '#fff6a6'); fg.addColorStop(1, 'rgba(255,90,0,0)');
    ctx.fillStyle = fg;
    ctx.beginPath();
    ctx.moveTo(-s * 0.14, s * 0.34); ctx.lineTo(0, s * 0.64); ctx.lineTo(s * 0.14, s * 0.34);
    ctx.closePath(); ctx.fill();
  } else if (kind === 'banana') {
    ctx.rotate(-0.4);
    ctx.fillStyle = '#ffd21a';
    ctx.beginPath();
    ctx.moveTo(-s * 0.42, -s * 0.30);
    ctx.quadraticCurveTo(-s * 0.30, s * 0.42, s * 0.38, s * 0.40);
    ctx.quadraticCurveTo(s * 0.05, s * 0.18, -s * 0.16, -s * 0.34);
    ctx.closePath(); ctx.fill();
    ctx.strokeStyle = '#c99700'; ctx.lineWidth = s * 0.05; ctx.stroke();
    ctx.fillStyle = '#7a4a00';
    ctx.fillRect(-s * 0.46, -s * 0.42, s * 0.14, s * 0.16);
  } else if (kind === 'mushroom') {
    ctx.fillStyle = '#fff3d6';
    SSK.roundRect(ctx, -s * 0.18, -s * 0.02, s * 0.36, s * 0.42, s * 0.10); ctx.fill();
    ctx.fillStyle = '#ff3b1f';
    ctx.beginPath();
    ctx.moveTo(-s * 0.5, s * 0.02);
    ctx.quadraticCurveTo(-s * 0.48, -s * 0.48, 0, -s * 0.48);
    ctx.quadraticCurveTo(s * 0.48, -s * 0.48, s * 0.5, s * 0.02);
    ctx.quadraticCurveTo(0, s * 0.14, -s * 0.5, s * 0.02);
    ctx.fill();
    ctx.fillStyle = '#ffffff';
    for (const [x, y, r] of [[-0.26, -0.24, 0.11], [0.05, -0.36, 0.13], [0.30, -0.16, 0.09]]) {
      ctx.beginPath(); ctx.arc(x * s, y * s, r * s, 0, Math.PI * 2); ctx.fill();
    }
    ctx.fillStyle = '#2b2b2b';
    ctx.beginPath(); ctx.arc(-s * 0.08, s * 0.20, s * 0.035, 0, Math.PI * 2); ctx.fill();
    ctx.beginPath(); ctx.arc(s * 0.08, s * 0.20, s * 0.035, 0, Math.PI * 2); ctx.fill();
  } else if (kind === 'shield') {
    ctx.strokeStyle = '#5ee6ff'; ctx.lineWidth = s * 0.09;
    ctx.fillStyle = 'rgba(94,230,255,0.25)';
    ctx.beginPath(); ctx.arc(0, 0, s * 0.42, 0, Math.PI * 2); ctx.fill(); ctx.stroke();
    ctx.strokeStyle = 'rgba(255,255,255,0.9)'; ctx.lineWidth = s * 0.07;
    ctx.beginPath(); ctx.arc(0, 0, s * 0.42, Math.PI * 1.05, Math.PI * 1.55); ctx.stroke();
    ctx.fillStyle = '#ffffff';
    ctx.font = `900 ${Math.round(s * 0.5)}px Arial, sans-serif`;
    ctx.textAlign = 'center'; ctx.textBaseline = 'middle';
    ctx.fillText('S', 0, s * 0.02);
  } else if (kind === 'star') {
    ctx.fillStyle = '#ffd21a';
    ctx.strokeStyle = '#e09a00'; ctx.lineWidth = s * 0.05;
    ctx.beginPath();
    for (let i = 0; i < 10; i++) {
      const r = i % 2 === 0 ? s * 0.5 : s * 0.22;
      const a = -Math.PI / 2 + (i * Math.PI) / 5;
      const x = Math.cos(a) * r, y = Math.sin(a) * r;
      if (i === 0) ctx.moveTo(x, y); else ctx.lineTo(x, y);
    }
    ctx.closePath(); ctx.fill(); ctx.stroke();
    ctx.fillStyle = '#2b2b2b';
    ctx.beginPath(); ctx.arc(-s * 0.11, -s * 0.04, s * 0.04, 0, Math.PI * 2); ctx.fill();
    ctx.beginPath(); ctx.arc(s * 0.11, -s * 0.04, s * 0.04, 0, Math.PI * 2); ctx.fill();
    ctx.strokeStyle = '#2b2b2b'; ctx.lineWidth = s * 0.045;
    ctx.beginPath(); ctx.arc(0, s * 0.04, s * 0.13, 0.15 * Math.PI, 0.85 * Math.PI); ctx.stroke();
  }
  ctx.restore();
};

SSK.ITEM_LABEL = {
  rocket: 'ROCKET', banana: 'BANANA', mushroom: 'TURBO',
  shield: 'SHIELD', star: 'STAR',
};

// Floating item box: glowing cube with a huge "?" — the pickup promise.
SSK.drawItemBox = function drawItemBox(ctx, cx, cy, size, time) {
  const bob = Math.sin(time * 3 + cx * 0.01) * size * 0.06;
  const squish = 0.82 + 0.18 * Math.abs(Math.sin(time * 2.2 + cx * 0.02));
  ctx.save();
  ctx.translate(cx, cy + bob);
  ctx.shadowColor = 'rgba(255,210,26,0.95)';
  ctx.shadowBlur = size * 0.45;
  const g = ctx.createLinearGradient(-size / 2, -size / 2, size / 2, size / 2);
  g.addColorStop(0, '#5ef2ff'); g.addColorStop(0.5, '#ff2e88'); g.addColorStop(1, '#ffb01a');
  ctx.fillStyle = g;
  SSK.roundRect(ctx, (-size / 2) * squish, -size / 2, size * squish, size, size * 0.16);
  ctx.fill();
  ctx.shadowBlur = 0;
  ctx.strokeStyle = 'rgba(255,255,255,0.95)';
  ctx.lineWidth = Math.max(2, size * 0.055);
  SSK.roundRect(ctx, (-size / 2) * squish, -size / 2, size * squish, size, size * 0.16);
  ctx.stroke();
  ctx.fillStyle = '#ffffff';
  ctx.font = `900 ${Math.round(size * 0.78)}px Arial, sans-serif`;
  ctx.textAlign = 'center'; ctx.textBaseline = 'middle';
  ctx.strokeStyle = 'rgba(90,0,60,0.65)';
  ctx.lineWidth = Math.max(2, size * 0.06);
  ctx.strokeText('?', 0, size * 0.04);
  ctx.fillText('?', 0, size * 0.04);
  ctx.restore();
};

// Spinning gold coin.
SSK.drawCoin = function drawCoin(ctx, cx, cy, size, time) {
  const squish = 0.25 + 0.75 * Math.abs(Math.sin(time * 4 + cx * 0.03));
  ctx.save();
  ctx.translate(cx, cy);
  ctx.fillStyle = 'rgba(0,0,0,0.25)';
  ctx.beginPath(); ctx.ellipse(0, size * 0.62, size * 0.4, size * 0.1, 0, 0, Math.PI * 2); ctx.fill();
  const g = ctx.createRadialGradient(-size * 0.15, -size * 0.15, size * 0.1, 0, 0, size * 0.55);
  g.addColorStop(0, '#fff6a6'); g.addColorStop(0.6, '#ffd21a'); g.addColorStop(1, '#e09a00');
  ctx.fillStyle = g;
  ctx.beginPath(); ctx.ellipse(0, 0, size * 0.5 * squish, size * 0.5, 0, 0, Math.PI * 2); ctx.fill();
  ctx.strokeStyle = '#b97e00'; ctx.lineWidth = Math.max(1.5, size * 0.06); ctx.stroke();
  if (squish > 0.55) {
    ctx.fillStyle = '#b97e00';
    ctx.font = `900 ${Math.round(size * 0.55)}px Arial, sans-serif`;
    ctx.textAlign = 'center'; ctx.textBaseline = 'middle';
    ctx.fillText('★', 0, size * 0.02);
  }
  ctx.restore();
};
