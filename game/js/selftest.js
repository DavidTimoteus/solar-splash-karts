// SOLAR SPLASH KARTS — headless full-race proof (?selftest=1).
// An autopilot drives the player kart through the real simulation:
// countdown, item pickups, lap crossings only at the line, rival AI,
// and the finish. The verdict is written to the DOM + title so a
// headless browser dump can assert the whole loop works.
'use strict';
window.SSK = window.SSK || {};

SSK.runSelfTest = function runSelfTest() {
  const race = SSK.newRace('day');
  race.state = 'countdown';
  race.countdown = 0.01;
  race.player.autopilot = false; // steering is computed below, per step
  const dt = 1 / 60;
  let steps = 0;
  let sawItem = false;
  let usedItem = false;
  let maxSpeedSeen = 0;
  const lapTimes = [];
  let lastLap = 1;
  while (race.state !== 'finished' && steps < 60 * 240) {
    const input = { gas: true, left: false, right: false, drift: false, useItem: false };
    // Autopilot: aim at the nearest item box, else hold the centre.
    const segIdx = SSK.segmentAt(race, race.player.dist).index;
    let targetX = 0;
    let bestAhead = 1e9;
    for (const box of race.boxes) {
      if (box.taken) continue;
      let ahead = box.seg - segIdx;
      if (ahead < 0) ahead += race.segments.length;
      if (ahead < bestAhead) { bestAhead = ahead; targetX = box.x; }
    }
    if (race.player.x < targetX - 0.08) input.right = true;
    else if (race.player.x > targetX + 0.08) input.left = true;
    if (race.player.item && race.player.itemRoulette <= 0) {
      sawItem = true;
      input.useItem = true;
      usedItem = true;
    }
    SSK.stepRace(race, input, dt);
    maxSpeedSeen = Math.max(maxSpeedSeen, race.player.speed);
    if (race.player.lap > lastLap) {
      lapTimes.push(Math.round(race.raceTime * 10) / 10);
      lastLap = race.player.lap;
    }
    steps++;
  }
  const positions = SSK.updatePositions(race);
  const result = {
    finished: race.state === 'finished',
    raceSeconds: Math.round(race.raceTime * 10) / 10,
    lapEvents: race.lapEvents,
    lapTimes,
    pickups: race.pickups,
    sawItem,
    usedItem,
    coins: race.player.coins,
    finalPosition: race.player.position,
    standingsCount: positions.length,
    splashSeconds: Math.round(race.player.splashSeconds * 10) / 10,
    meterBoosts: race.player.meterBoosts,
    rivalsMoved: race.rivals.every((r) => r.dist > race.trackLen),
    maxSpeedPct: Math.round((maxSpeedSeen / SSK.MAX_SPEED) * 100),
    trackSegments: race.segments.length,
  };
  result.pass = result.finished
    && result.raceSeconds > 40 && result.raceSeconds < 150
    && result.lapEvents.join(',') === '2,3'
    && result.pickups >= 2 && result.sawItem && result.usedItem
    && result.standingsCount === 12 && result.rivalsMoved
    && result.splashSeconds > 1 && result.meterBoosts >= 1;
  window.__selftest = result;
  document.title = 'SELFTEST ' + (result.pass ? 'PASS' : 'FAIL') + ' ' + JSON.stringify(result);
  const pre = document.createElement('pre');
  pre.id = 'selftest-result';
  pre.textContent = JSON.stringify(result, null, 2);
  document.body.appendChild(pre);
  return result;
};
