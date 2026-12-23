// SOLAR SPLASH KARTS — the one polished circuit: Sunset Bay.
// A pseudo-3D segment road: every segment carries a curve (how hard the
// road bends sideways) and an elevation. The same geometry is re-skinned
// by three palettes (bright day, neon night, lava dusk) so the course
// stays readable while the mood changes between laps and screenshots.
'use strict';
window.SSK = window.SSK || {};

SSK.SEG_LEN = 100;          // world units per road segment
SSK.ROAD_HALF = 1000;       // half the road width in world units
SSK.CAM_HEIGHT = 820;       // chase camera height above the road
SSK.CAM_DEPTH = 0.95;       // 1 / tan(field-of-view / 2)
SSK.PLAYER_Z = SSK.CAM_HEIGHT * SSK.CAM_DEPTH; // camera to player kart
SSK.MAX_SPEED = 2850;       // world units per second at full throttle
SSK.DRAW_SEGMENTS = 110;    // how far ahead the road is drawn
SSK.LAPS = 3;

// Palette variants of the same Sunset Bay geometry.
SSK.THEMES = {
  day: {
    name: 'SUNSET BAY',
    skyTop: '#1478c8', skyMid: '#3fb6e8', skyLow: '#ffd9a0',
    sun: '#fff3a6', sunGlow: 'rgba(255,214,110,0.65)',
    farHill: '#2e9e8f', nearHill: '#1f7a5c', sea: '#18b8c9',
    groundA: '#37c25e', groundB: '#2fb254', sand: '#f7dc9a',
    roadA: '#5b6472', roadB: '#545c69', lane: '#f4f7fa',
    rumbleA: '#e83a3a', rumbleB: '#ffffff',
    fog: 'rgba(160,225,250,', crowd: true, stars: false,
    signBg: '#ff7a1a', signFg: '#ffffff', palm: '#1e9e4a', trunk: '#8a5a33',
  },
  neon: {
    name: 'SUNSET BAY · NEON',
    skyTop: '#12082e', skyMid: '#2b1055', skyLow: '#7a1e6e',
    sun: '#ffd7f4', sunGlow: 'rgba(255,80,200,0.45)',
    farHill: '#1c1440', nearHill: '#140e33', sea: '#123a6e',
    groundA: '#1d2b52', groundB: '#182444', sand: '#2a3a66',
    roadA: '#3a3f52', roadB: '#343949', lane: '#7df9ff',
    rumbleA: '#ff2e88', rumbleB: '#22e6ff',
    fog: 'rgba(40,20,90,', crowd: true, stars: true,
    signBg: '#ff2e88', signFg: '#ffffff', palm: '#0f7a6e', trunk: '#3a2a55',
  },
  lava: {
    name: 'SUNSET BAY · EMBER',
    skyTop: '#3d0f2e', skyMid: '#8a2440', skyLow: '#ff8a3d',
    sun: '#ffe9a8', sunGlow: 'rgba(255,150,60,0.6)',
    farHill: '#4a1e2e', nearHill: '#33131f', sea: '#ff6a1a',
    groundA: '#5c3a2e', groundB: '#52332a', sand: '#8a5a3a',
    roadA: '#4c4448', roadB: '#453d41', lane: '#ffd9a0',
    rumbleA: '#ffb01a', rumbleB: '#2b2b2b',
    fog: 'rgba(120,50,50,', crowd: true, stars: false,
    signBg: '#ffb01a', signFg: '#331a00', palm: '#7a4a22', trunk: '#4a2c18',
  },
};

// Build the circuit from eased sections: [segments, curve, rise].
// Curve sign: positive bends right. Net curve is positive so the
// minimap outline closes into a loop.
SSK.buildTrack = function buildTrack() {
  const sections = [
    [26, 0, 0],      // start straight under the arch
    [34, 2.2, 6],    // gentle right, climbing past the palms
    [30, -3.4, 4],   // left sweep over the bay
    [22, 0, 14],     // hill crest, sea on both sides
    [38, 5.2, -8],   // hairpin right around the lighthouse
    [24, 0, -6],     // boost straight
    [34, -4.4, -10], // fast left downhill
    [30, 3.2, 2],    // right kink by the grandstand
    [18, -5.4, 0],   // chicane in
    [18, 5.6, 0],    // chicane out
    [34, 2.6, 8],    // rising right toward the banners
    [28, -2.0, -4],  // settling left
    [40, 1.2, -6],   // long run home
    [30, 0, 0],      // finish straight
  ];
  const segments = [];
  let y = 0;
  const ease = (a, b, t) => a + (b - a) * (t * t * (3 - 2 * t));
  let prevCurve = 0;
  for (const [count, curve, rise] of sections) {
    const startY = y;
    for (let i = 0; i < count; i++) {
      const t = i / count;
      const c = i < count / 3 ? ease(prevCurve, curve, i / (count / 3)) : curve;
      const segY = ease(startY, startY + rise * 22, t);
      const nextY = ease(startY, startY + rise * 22, (i + 1) / count);
      segments.push({
        index: segments.length,
        curve: c,
        y1: segY, y2: nextY,
        sprites: [],       // roadside dressing {kind, offset}
        decals: [],        // road paint {kind, offset}
        p1: { x: 0, y: segY, z: segments.length * SSK.SEG_LEN },
        p2: { x: 0, y: nextY, z: (segments.length + 1) * SSK.SEG_LEN },
        screen: null,
      });
    }
    y = startY + rise * 22;
    prevCurve = curve;
  }
  // Flatten the seam so the loop joins smoothly at the start line.
  const seamY = segments[0].y1;
  for (let i = 0; i < 24; i++) {
    const seg = segments[segments.length - 1 - i];
    const t = i / 24;
    seg.y2 = seg.y2 * t + seamY * (1 - t);
    seg.p2.y = seg.y2;
    if (i > 0) { const n = segments[segments.length - i]; n.y1 = seg.y2; n.p1.y = seg.y2; }
  }
  SSK.decorateTrack(segments);
  return segments;
};

// Roadside dressing, painted decals, item rows, coins and boost pads.
// Deterministic pattern (no randomness) so every screenshot staging
// shows the same readable circuit.
SSK.decorateTrack = function decorateTrack(segments) {
  const n = segments.length;
  const at = (i) => segments[((i % n) + n) % n];
  for (let i = 0; i < n; i++) {
    const seg = segments[i];
    const side = i % 2 === 0 ? 1 : -1;
    if (i % 7 === 0) seg.sprites.push({ kind: 'palm', offset: side * (1.55 + (i % 3) * 0.35) });
    if (i % 11 === 5) seg.sprites.push({ kind: 'palm', offset: -side * 1.9 });
    if (i % 13 === 4) seg.sprites.push({ kind: 'tires', offset: side * 1.28 });
    if (i % 17 === 8) seg.sprites.push({ kind: 'cone', offset: -side * 1.18 });
    if (i % 29 === 12 && i > 44 && i < n - 44) seg.sprites.push({ kind: 'sign', offset: side * 1.95 });
    if (i % 23 === 3) seg.sprites.push({ kind: 'lamp', offset: -side * 1.35 });
    if (i % 31 === 20) seg.sprites.push({ kind: 'balloon', offset: side * 2.6 });
  }
  // Grandstands + crowd flanking the start/finish straight.
  for (let i = -16; i <= 16; i += 5) {
    at(i).sprites.push({ kind: 'stand', offset: -2.85 });
    at(i + 2).sprites.push({ kind: 'stand', offset: 2.85 });
  }
  // Painted start grid slots on the asphalt behind the line.
  for (let row = 0; row < 6; row++) {
    at(-3 - row * 3).decals.push({ kind: 'grid', offset: row % 2 === 0 ? -0.45 : 0.45, num: row * 2 + 1 });
    at(-3 - row * 3).decals.push({ kind: 'grid', offset: row % 2 === 0 ? 0.45 : -0.45, num: row * 2 + 2 });
  }
  at(0).decals.push({ kind: 'finish', offset: 0 });
  // Solar boost pads on straights and corner exits: gold panels that
  // charge the kart. Splash shallows flood whole stretches of road:
  // cross them on solar boost and the spray extends the boost, cross
  // them cold and the water drags. That pair is the game's hook.
  for (const i of [128, 172, 236, 300, 372]) {
    at(i).decals.push({ kind: 'boost', offset: i % 2 ? -0.45 : 0.45 });
    at(i + 1).decals.push({ kind: 'boost', offset: i % 2 ? -0.45 : 0.45 });
  }
  for (const start of [3, 140, 252, 330]) {
    for (let i = 0; i < 7; i++) at(start + i).decals.push({ kind: 'splash', offset: 0 });
  }
  // Item box rows across the road + coin arcs on the racing line.
  SSK.ITEM_ROWS = [16, 96, 188, 268, 344];
  SSK.COIN_ARCS = [34, 150, 224, 318, 392];
};

// Minimap outline: integrate heading from segment curves, normalised
// so the loop closes, then fit into a unit box.
SSK.minimapPoints = function minimapPoints(segments) {
  // Smooth the curve signal first (the road's lateral bend is not a
  // heading), integrate it into a loop, then distribute the closure
  // error so the outline joins cleanly at the start line.
  const n = segments.length;
  const smooth = segments.map((s, i) => {
    let sum = 0;
    for (let j = -14; j <= 14; j++) sum += segments[((i + j) % n + n) % n].curve;
    return sum / 29;
  });
  let total = 0;
  for (const c of smooth) total += c;
  const k = (Math.PI * 2) / Math.max(1, total);
  let heading = -Math.PI / 2, x = 0, y = 0;
  const pts = [];
  for (let i = 0; i < n; i++) {
    pts.push({ x, y });
    heading += smooth[i] * k;
    x += Math.cos(heading); y += Math.sin(heading);
  }
  for (let i = 0; i < n; i++) {
    pts[i].x -= (x * i) / n;
    pts[i].y -= (y * i) / n;
  }
  let minX = 1e9, maxX = -1e9, minY = 1e9, maxY = -1e9;
  for (const p of pts) {
    minX = Math.min(minX, p.x); maxX = Math.max(maxX, p.x);
    minY = Math.min(minY, p.y); maxY = Math.max(maxY, p.y);
  }
  const w = maxX - minX || 1, h = maxY - minY || 1;
  return pts.map((p) => ({ x: (p.x - minX) / w, y: (p.y - minY) / h }));
};
