// SOLAR SPLASH KARTS — race state, driving physics, rival AI and items.
// One player kart against 11 named rivals over 3 laps: drift to charge
// a mini-turbo, grab item boxes (rocket / banana / turbo mushroom /
// bubble shield / star), charge on gold solar pads, then blast through
// the flooded splash shallows — on boost the spray extends it, cold
// the water drags — and cross the finish first.
'use strict';
window.SSK = window.SSK || {};

SSK.ITEM_KINDS = ['rocket', 'banana', 'mushroom', 'shield', 'star'];

SSK.newRace = function newRace(themeKey) {
  const segments = SSK.buildTrack();
  const trackLen = segments.length * SSK.SEG_LEN;
  const race = {
    segments,
    trackLen,
    themeKey: themeKey || 'day',
    theme: SSK.THEMES[themeKey || 'day'],
    minimap: SSK.minimapPoints(segments),
    state: 'menu',           // menu | countdown | racing | finished | podium
    time: 0,
    raceTime: 0,
    countdown: 3.6,
    banner: '',
    bannerUntil: 0,
    player: {
      dist: -900, x: -0.45, speed: 0, steer: 0,
      item: null, itemRoulette: 0, coins: 0,
      drift: 0, driftDir: 0, boost: 0, star: 0, shield: 0,
      spin: 0, lap: 1, position: 12, finished: false, finishTime: 0, inSplash: false,
      meter: 0, padCooldown: 0, meterBoosts: 0, splashSeconds: 0,
      offroad: false, autopilot: false,
    },
    rivals: [],
    boxes: [], coins: [], bananas: [], rockets: [], particles: [], confetti: [],
    skyShift: 0,
    pickups: 0,
    lapEvents: [],
  };
  // Grid: two columns behind the line, player last (12th) at the back.
  for (let i = 0; i < 11; i++) {
    const row = Math.floor(i / 2);
    race.rivals.push({
      racer: SSK.RACERS[i + 1],
      dist: -300 - row * 300,
      x: i % 2 === 0 ? 0.45 : -0.45,
      speed: 0,
      skill: 0.845 + ((i * 37) % 10) * 0.008,  // 0.845 .. 0.917 of top speed
      wobble: i * 1.7,
      spin: 0, shield: 0, itemTimer: 6 + i * 2.3,
      finished: false, finishTime: 0,
    });
  }
  SSK.resetPickups(race);
  SSK.updatePositions(race);
  return race;
};

// Item boxes in rows across the road and coin arcs on the racing line.
// They respawn each lap so the pickup game never runs dry.
SSK.resetPickups = function resetPickups(race) {
  race.boxes = [];
  race.coins = [];
  for (const segIdx of SSK.ITEM_ROWS) {
    for (const x of [-0.66, -0.22, 0.22, 0.66]) {
      race.boxes.push({ seg: segIdx, x, taken: false });
    }
  }
  for (const segIdx of SSK.COIN_ARCS) {
    for (let i = 0; i < 6; i++) {
      race.coins.push({ seg: segIdx + i * 2, x: Math.sin(i * 0.9) * 0.45, taken: false });
    }
  }
};

SSK.segmentAt = function segmentAt(race, dist) {
  const n = race.segments.length;
  const idx = ((Math.floor(dist / SSK.SEG_LEN) % n) + n) % n;
  return race.segments[idx];
};

SSK.lapOf = function lapOf(race, dist) {
  if (dist < race.trackLen) return 1;
  if (dist < race.trackLen * 2) return 2;
  return 3;
};

// Live standings by total race distance.
SSK.updatePositions = function updatePositions(race) {
  const entries = [{ who: 'player', dist: race.player.dist }];
  race.rivals.forEach((r, i) => entries.push({ who: i, dist: r.dist }));
  entries.sort((a, b) => b.dist - a.dist);
  entries.forEach((e, i) => {
    if (e.who === 'player') race.player.position = i + 1;
    else race.rivals[e.who].position = i + 1;
  });
  race.standings = entries;
  return entries;
};

SSK.showBanner = function showBanner(race, text, seconds) {
  race.banner = text;
  race.bannerUntil = race.time + (seconds || 1.6);
};

// Grant a random item, weighted toward comebacks when trailing.
SSK.grantItem = function grantItem(race) {
  const pos = race.player.position;
  const pool = pos <= 3
    ? ['banana', 'shield', 'mushroom', 'banana', 'shield']
    : pos <= 7
      ? ['rocket', 'mushroom', 'shield', 'banana', 'rocket']
      : ['star', 'rocket', 'mushroom', 'rocket', 'star'];
  race.player.item = pool[Math.floor(Math.random() * pool.length)];
  race.player.itemRoulette = 0.55;
  race.pickups++;
};

SSK.useItem = function useItem(race) {
  const p = race.player;
  if (!p.item || p.itemRoulette > 0 || race.state !== 'racing') return;
  const kind = p.item;
  p.item = null;
  if (kind === 'mushroom') {
    p.boost = Math.max(p.boost, 1.6);
    SSK.burst(race, p, '#22b6ff', 18);
  } else if (kind === 'star') {
    p.star = 5.5;
    p.boost = Math.max(p.boost, 5.5);
    SSK.showBanner(race, 'STAR POWER!', 1.2);
  } else if (kind === 'shield') {
    p.shield = 9;
  } else if (kind === 'banana') {
    race.bananas.push({ dist: p.dist - 260, x: p.x, owner: 'player' });
  } else if (kind === 'rocket') {
    race.rockets.push({ dist: p.dist + 320, x: p.x, speed: p.speed + 1500, owner: 'player' });
    SSK.burst(race, p, '#ffb01a', 12);
  }
  if (SSK.audio) SSK.audio.item(kind);
};

SSK.burst = function burst(race, kart, color, count) {
  for (let i = 0; i < count; i++) {
    race.particles.push({
      dist: kart.dist - 120, x: kart.x,
      vx: (Math.random() - 0.5) * 1.6, vy: Math.random() * 1.4,
      life: 0.5 + Math.random() * 0.5, color,
      size: 14 + Math.random() * 26,
    });
  }
};

SSK.spawnConfetti = function spawnConfetti(race, count) {
  const cols = ['#ff3b1f', '#ffd21a', '#1450ff', '#12b76a', '#ff2e88', '#22e6ff'];
  for (let i = 0; i < count; i++) {
    race.confetti.push({
      x: Math.random(), y: -0.05 - Math.random() * 0.35,
      vx: (Math.random() - 0.5) * 0.08, vy: 0.14 + Math.random() * 0.20,
      rot: Math.random() * Math.PI, vr: (Math.random() - 0.5) * 9,
      color: cols[i % cols.length], size: 7 + Math.random() * 8,
    });
  }
};

// One simulation step. input: {left,right,gas,brake,drift,useItem}
SSK.stepRace = function stepRace(race, input, dt) {
  race.time += dt;
  const p = race.player;
  if (race.state === 'countdown') {
    race.countdown -= dt;
    if (race.countdown <= 0) {
      race.state = 'racing';
      SSK.showBanner(race, 'GO!', 1.1);
      if (SSK.audio) SSK.audio.go();
    }
    return;
  }
  if (race.state !== 'racing') return;
  race.raceTime += dt;
  const seg = SSK.segmentAt(race, p.dist);
  const speedPct = p.speed / SSK.MAX_SPEED;

  // --- Player driving -------------------------------------------------
  if (p.autopilot) {
    input = { gas: true, left: p.x > 0.15, right: p.x < -0.15, drift: false };
  }
  const steerInput = (input.right ? 1 : 0) - (input.left ? 1 : 0);
  p.steer += (steerInput - p.steer) * Math.min(1, dt * 9);
  const drifting = input.drift && Math.abs(steerInput) > 0 && speedPct > 0.45 && p.spin <= 0;
  if (drifting) {
    if (p.driftDir === 0) p.driftDir = steerInput;
    p.drift = Math.min(1.6, p.drift + dt);
  } else {
    if (p.drift > 0.55 && p.driftDir !== 0) {
      // Mini-turbo release: longer drift, bigger boost.
      p.boost = Math.max(p.boost, p.drift > 1.1 ? 1.5 : 0.8);
      SSK.burst(race, p, p.drift > 1.1 ? '#ff8a1a' : '#22b6ff', 16);
      if (SSK.audio) SSK.audio.boost();
    }
    p.drift = 0;
    p.driftDir = 0;
  }
  const latSpeed = (drifting ? 3.1 : 2.25) * (0.35 + speedPct * 0.85);
  p.x += p.steer * latSpeed * dt;
  // Centrifugal push throws the kart wide in fast corners.
  p.x -= seg.curve * speedPct * speedPct * 0.16 * dt * (drifting ? 0.45 : 1);
  p.x = Math.max(-1.85, Math.min(1.85, p.x));
  p.offroad = Math.abs(p.x) > 1.02;

  let topSpeed = SSK.MAX_SPEED * (p.offroad ? 0.46 : 1);
  if (p.boost > 0) { topSpeed = SSK.MAX_SPEED * 1.34; p.boost -= dt; }
  if (p.star > 0) p.star -= dt;
  if (p.shield > 0) p.shield -= dt;
  if (p.itemRoulette > 0) p.itemRoulette -= dt;
  if (p.spin > 0) {
    p.spin -= dt;
    p.speed = Math.max(0, p.speed - SSK.MAX_SPEED * 1.6 * dt);
  } else if (input.gas) {
    p.speed += SSK.MAX_SPEED * 0.42 * dt * (1 - (p.speed / (SSK.MAX_SPEED * 1.4)) * 0.55);
  } else if (input.brake) {
    p.speed -= SSK.MAX_SPEED * 0.85 * dt;
  } else {
    p.speed -= SSK.MAX_SPEED * 0.16 * dt;
  }
  if (p.speed > topSpeed) p.speed = Math.max(topSpeed, p.speed - SSK.MAX_SPEED * 0.7 * dt);
  p.speed = Math.max(0, Math.min(SSK.MAX_SPEED * 1.38, p.speed));
  const prevDist = p.dist;
  p.dist += p.speed * dt;
  race.skyShift += seg.curve * speedPct * dt * 260;

  // Lap + finish crossings (the line is dist multiples of trackLen).
  const prevLap = SSK.lapOf(race, prevDist);
  p.lap = SSK.lapOf(race, p.dist);
  if (p.lap > prevLap) {
    race.lapEvents.push(p.lap);
    SSK.resetPickups(race);
    if (p.lap === 3) SSK.showBanner(race, 'FINAL LAP!', 1.8);
    else SSK.showBanner(race, 'LAP ' + p.lap + ' / 3', 1.4);
    if (SSK.audio) SSK.audio.lap();
  }
  if (p.dist >= race.trackLen * SSK.LAPS && !p.finished) {
    p.finished = true;
    p.finishTime = race.raceTime;
    race.state = 'finished';
    SSK.showBanner(race, 'FINISH!', 3);
    SSK.spawnConfetti(race, 170);
    if (SSK.audio) SSK.audio.fanfare();
  }

  // The hook, as a loop: splash shallows fill the solar meter, gold
  // solar pads fill it faster, a full meter fires the solar boost.
  // Crossing the water cold drags — charge first, then blast through.
  p.inSplash = false;
  if (p.padCooldown > 0) p.padCooldown -= dt;
  for (const d of seg.decals) {
    if (d.kind === 'boost' && Math.abs(p.x - d.offset) < 0.38 && p.speed > 400 && p.padCooldown <= 0) {
      p.padCooldown = 1.2;
      p.meter = Math.min(100, p.meter + 25);
      SSK.burst(race, p, '#ffd21a', 10);
      if (SSK.audio) SSK.audio.pickup();
    }
    if (d.kind === 'splash' && Math.abs(p.x) < 1.02 && p.speed > 400) {
      p.inSplash = true;
      p.splashSeconds += dt;
      p.meter = Math.min(100, p.meter + 34 * dt);
      if (p.boost > 0) {
        if (race.time % 0.05 < dt) SSK.burst(race, p, '#aef4ff', 6);
      } else {
        p.speed = Math.max(SSK.MAX_SPEED * 0.62, p.speed - SSK.MAX_SPEED * 0.22 * dt);
      }
    }
  }
  if (p.meter >= 100 && p.spin <= 0) {
    p.meter = 0;
    p.meterBoosts++;
    p.boost = Math.max(p.boost, 1.4);
    SSK.showBanner(race, 'SOLAR BOOST!', 1.1);
    SSK.burst(race, p, '#ffd21a', 22);
    if (SSK.audio) SSK.audio.boost();
  }
  // Item boxes + coins on this segment.
  const segIdx = seg.index;
  for (const box of race.boxes) {
    if (!box.taken && box.seg === segIdx && Math.abs(p.x - box.x) < 0.34) {
      box.taken = true;
      if (!p.item) { SSK.grantItem(race); if (SSK.audio) SSK.audio.pickup(); }
      SSK.burst(race, p, '#ffd21a', 10);
    }
  }
  for (const coin of race.coins) {
    if (!coin.taken && coin.seg === segIdx && Math.abs(p.x - coin.x) < 0.30) {
      coin.taken = true;
      p.coins++;
      if (SSK.audio) SSK.audio.coin();
    }
  }
  if (input.useItem) SSK.useItem(race);

  // --- Rival AI --------------------------------------------------------
  for (const r of race.rivals) {
    const rSeg = SSK.segmentAt(race, r.dist);
    let target = SSK.MAX_SPEED * r.skill;
    // Gentle rubber-banding keeps the pack — and the fight — together.
    const gap = r.dist - p.dist;
    if (gap > 5200) target *= 0.96;
    else if (gap < -5200) target *= 1.03;
    target *= 1 - Math.min(0.30, Math.abs(rSeg.curve) * 0.038);
    if (r.spin > 0) { r.spin -= dt; target = SSK.MAX_SPEED * 0.18; }
    if (r.shield > 0) r.shield -= dt;
    r.speed += Math.sign(target - r.speed) * Math.min(Math.abs(target - r.speed), SSK.MAX_SPEED * 0.35 * dt);
    r.dist += r.speed * dt;
    // Racing line: lean into corners, wander a little, avoid the player.
    const lineX = Math.max(-0.72, Math.min(0.72, -rSeg.curve * 0.10 + Math.sin(race.time * 0.6 + r.wobble) * 0.30));
    r.x += (lineX - r.x) * Math.min(1, dt * 1.4);
    if (!r.finished && r.dist >= race.trackLen * SSK.LAPS) {
      r.finished = true;
      r.finishTime = race.raceTime;
    }
    // Occasional rival items keep the race honest.
    r.itemTimer -= dt;
    if (r.itemTimer <= 0) {
      r.itemTimer = 9 + Math.random() * 10;
      const roll = Math.random();
      if (roll < 0.4) race.bananas.push({ dist: r.dist - 260, x: r.x, owner: r.racer.name });
      else if (roll < 0.62) r.shield = 7;
      else if (roll < 0.8 && gap < -900 && gap > -9000) {
        race.rockets.push({ dist: r.dist + 320, x: r.x, speed: r.speed + 1500, owner: r.racer.name });
      }
    }
    // Kart-to-kart contact: bump, don't ghost through.
    const dz = r.dist - p.dist;
    if (Math.abs(dz) < 240 && Math.abs(r.x - p.x) < 0.42) {
      if (p.star > 0 && r.spin <= 0) {
        r.spin = 1.6;
        SSK.burst(race, r, '#ffd21a', 20);
      } else {
        p.x += (p.x < r.x ? -1 : 1) * dt * 1.8;
        if (dz > 0) p.speed = Math.min(p.speed, r.speed * 0.96);
      }
    }
  }

  // --- Rockets + bananas ----------------------------------------------
  for (const rocket of race.rockets) {
    rocket.dist += rocket.speed * dt;
    // Homing: steer toward the nearest kart ahead of the owner.
    const targets = rocket.owner === 'player'
      ? race.rivals.filter((r) => r.dist > rocket.dist - 200)
      : (p.dist > rocket.dist - 200 ? [{ dist: p.dist, x: p.x, isPlayer: true }] : []);
    targets.sort((a, b) => a.dist - b.dist);
    const t = targets[0];
    if (t) {
      rocket.x += Math.sign(t.x - rocket.x) * Math.min(Math.abs(t.x - rocket.x), dt * 2.6);
      if (Math.abs(t.dist - rocket.dist) < 260 && Math.abs(t.x - rocket.x) < 0.45) {
        rocket.dead = true;
        if (t.isPlayer) {
          if (p.shield > 0) { p.shield = 0; SSK.showBanner(race, 'SHIELD BLOCKED IT!', 1.2); }
          else if (p.star <= 0) { p.spin = 1.5; SSK.showBanner(race, 'ROCKET HIT!', 1.2); }
        } else if (t.shield > 0) t.shield = 0;
        else { t.spin = 1.7; SSK.burst(race, t, '#ff8a1a', 22); }
        if (SSK.audio) SSK.audio.hit();
      }
    }
    if (race.time % 0.03 < dt) {
      race.particles.push({
        dist: rocket.dist - 140, x: rocket.x, vx: 0, vy: 0.5,
        life: 0.45, color: 'rgba(240,240,240,0.8)', size: 20,
      });
    }
  }
  race.rockets = race.rockets.filter((r) => !r.dead && Math.abs(r.dist - p.dist) < 26000);
  for (const banana of race.bananas) {
    if (banana.dead) continue;
    if (Math.abs(banana.dist - p.dist) < 200 && Math.abs(banana.x - p.x) < 0.34 && banana.owner !== 'player') {
      banana.dead = true;
      if (p.shield > 0) { p.shield = 0; SSK.showBanner(race, 'SHIELD BLOCKED IT!', 1.2); }
      else if (p.star <= 0) { p.spin = 1.4; SSK.showBanner(race, 'BANANA SLIP!', 1.2); }
      if (SSK.audio) SSK.audio.hit();
    }
    for (const r of race.rivals) {
      if (Math.abs(banana.dist - r.dist) < 200 && Math.abs(banana.x - r.x) < 0.34 && banana.owner !== r.racer.name) {
        banana.dead = true;
        if (r.shield > 0) r.shield = 0;
        else { r.spin = 1.6; SSK.burst(race, r, '#ffd21a', 16); }
      }
    }
  }
  race.bananas = race.bananas.filter((b) => !b.dead);

  // Particles + confetti drift.
  for (const pt of race.particles) {
    pt.life -= dt;
    pt.x += pt.vx * dt;
    pt.dist -= 320 * dt;
  }
  race.particles = race.particles.filter((pt) => pt.life > 0);
  for (const c of race.confetti) {
    c.x += c.vx * dt; c.y += c.vy * dt; c.rot += c.vr * dt;
  }
  race.confetti = race.confetti.filter((c) => c.y < 1.1);

  SSK.updatePositions(race);
};

// Screenshot staging: legal race states reached through the same
// simulation variables a player produces — never a composite.
// shot 1 cover (GO, crossing the line 4th), 2 drift+rocket lap 2,
// 3 final-lap finish 1st, 4 podium.
SSK.stageShot = function stageShot(race, shot) {
  const p = race.player;
  const place = (i, dist, x, speed) => {
    race.rivals[i].dist = dist;
    race.rivals[i].x = x;
    race.rivals[i].speed = speed || SSK.MAX_SPEED * 0.82;
  };
  if (shot === 1) {
    race.themeKey = 'day'; race.theme = SSK.THEMES.day;
    race.state = 'racing';
    race.raceTime = 3.2; race.time = 3.2;
    p.dist = -80; p.x = -0.18; p.speed = SSK.MAX_SPEED * 0.96;
    p.item = 'rocket'; p.itemRoulette = 0; p.coins = 3; p.boost = 1.4;
    p.steer = 0.55; p.inSplash = true; p.meter = 72;
    // Three rivals ahead crossing the line through the splash
    // shallows, the rest of the pack behind — 4th of 12, on the grid,
    // solar boost spraying through the water under the arch.
    place(0, 820, 0.42); place(1, 610, -0.48); place(2, 400, 0.10);
    place(3, -760, 0.62); place(4, -850, -0.72); place(5, -980, 0.30);
    place(6, -1090, -0.88); place(7, -1240, 0.30); place(8, -1420, -0.95);
    place(9, -1360, 0.62); place(10, -1560, -0.30);
    SSK.burst(race, p, '#aef4ff', 26);
    SSK.burst(race, race.rivals[2], '#aef4ff', 14);
    SSK.showBanner(race, 'GO!', 10);
  } else if (shot === 2) {
    race.themeKey = 'day'; race.theme = SSK.THEMES.day;
    race.state = 'racing';
    race.raceTime = 41.7; race.time = 41.7;
    p.dist = race.trackLen + 143 * SSK.SEG_LEN; // inside the splash shallows
    p.x = 0.28; p.speed = SSK.MAX_SPEED * 0.94;
    p.item = 'mushroom'; p.itemRoulette = 0; p.coins = 11;
    p.drift = 1.25; p.driftDir = 1; p.steer = 1.45; p.boost = 1.2;
    p.inSplash = true; p.meter = 94;
    place(0, p.dist + 1150, -0.35);
    race.rivals[0].spin = 1.2; // rocket just connected
    place(1, p.dist - 700, -0.62); place(2, p.dist - 1250, 0.55);
    place(3, p.dist - 2100, -0.2); place(4, p.dist - 2900, 0.7);
    place(5, p.dist - 3800, -0.7); place(6, p.dist - 4700, 0.1);
    place(7, p.dist - 5600, -0.45); place(8, p.dist - 6500, 0.6);
    place(9, p.dist - 7500, -0.1); place(10, p.dist - 8600, 0.35);
    // Rocket just fired at the leader, banana dropped behind.
    race.rockets.push({ dist: p.dist + 600, x: -0.08, speed: p.speed + 1500, owner: 'player' });
    race.bananas.push({ dist: p.dist - 480, x: -0.35, owner: 'player' });
    SSK.burst(race, p, '#aef4ff', 22);
    SSK.burst(race, race.rivals[0], '#ff8a1a', 18);
    SSK.showBanner(race, 'SPLASH BOOST!', 10);
  } else if (shot === 3) {
    race.themeKey = 'lava'; race.theme = SSK.THEMES.lava;
    race.state = 'racing';
    race.raceTime = 74.9; race.time = 74.9;
    p.dist = race.trackLen * 3 - 90;
    p.x = -0.10; p.speed = SSK.MAX_SPEED * 1.05;
    p.item = 'star'; p.itemRoulette = 0; p.coins = 17; p.boost = 1.2; p.meter = 58;
    place(0, p.dist - 300, 0.54);
    place(1, p.dist - 1400, -0.6); place(2, p.dist - 2300, 0.25);
    place(3, p.dist - 3400, -0.35); place(4, p.dist - 4600, 0.65);
    place(5, p.dist - 5800, -0.7); place(6, p.dist - 7100, 0.05);
    place(7, p.dist - 8400, -0.5); place(8, p.dist - 9800, 0.55);
    place(9, p.dist - 11300, -0.15); place(10, p.dist - 12900, 0.4);
    SSK.spawnConfetti(race, 150);
    for (const c of race.confetti) c.y = Math.random() * 0.75;
    SSK.showBanner(race, 'FINISH!', 10);
  } else if (shot === 4) {
    race.themeKey = 'day'; race.theme = SSK.THEMES.day;
    race.state = 'podium';
    race.raceTime = 75.4; race.time = 75.4;
    p.dist = race.trackLen * 3; p.finished = true; p.finishTime = 75.4; p.coins = 17;
    const gaps = [1.8, 3.1, 4.6, 6.0, 7.7, 9.2, 11.0, 12.8, 14.5, 16.9, 19.4];
    race.rivals.forEach((r, i) => {
      r.dist = race.trackLen * 3 - gaps[i] * 900;
      r.finished = i < 2;
      r.finishTime = 75.4 + gaps[i];
    });
    SSK.spawnConfetti(race, 160);
    for (const c of race.confetti) c.y = Math.random() * 0.8;
  }
  p.lap = SSK.lapOf(race, Math.min(p.dist, race.trackLen * 3 - 1));
  SSK.updatePositions(race);
  return race;
};
