// SOLAR SPLASH KARTS — tiny WebAudio synth: engine hum, countdown,
// item jingles, hits and a finish fanfare. No audio files, no network.
'use strict';
window.SSK = window.SSK || {};

SSK.audio = (() => {
  let ctx = null;
  let engineOsc = null;
  let engineGain = null;
  function ensure() {
    if (ctx) { if (ctx.state === 'suspended') ctx.resume(); return ctx; }
    try {
      ctx = new (window.AudioContext || window.webkitAudioContext)();
    } catch (e) {
      return null;
    }
    engineOsc = ctx.createOscillator();
    engineOsc.type = 'sawtooth';
    engineGain = ctx.createGain();
    engineGain.gain.value = 0;
    const filter = ctx.createBiquadFilter();
    filter.type = 'lowpass';
    filter.frequency.value = 900;
    engineOsc.connect(filter).connect(engineGain).connect(ctx.destination);
    engineOsc.start();
    return ctx;
  }
  function tone(freq, dur, type, vol, delay, slideTo) {
    if (!ensure()) return;
    const t0 = ctx.currentTime + (delay || 0);
    const osc = ctx.createOscillator();
    const gain = ctx.createGain();
    osc.type = type || 'square';
    osc.frequency.setValueAtTime(freq, t0);
    if (slideTo) osc.frequency.exponentialRampToValueAtTime(slideTo, t0 + dur);
    gain.gain.setValueAtTime(vol || 0.12, t0);
    gain.gain.exponentialRampToValueAtTime(0.001, t0 + dur);
    osc.connect(gain).connect(ctx.destination);
    osc.start(t0);
    osc.stop(t0 + dur + 0.02);
  }
  return {
    unlock() { ensure(); },
    engine(speedPct, racing) {
      if (!ctx || !engineOsc) return;
      engineOsc.frequency.value = 55 + speedPct * 165;
      engineGain.gain.value = racing ? 0.028 + speedPct * 0.03 : 0;
    },
    count(final) { tone(final ? 880 : 440, final ? 0.4 : 0.18, 'square', 0.14); },
    go() { tone(880, 0.45, 'square', 0.16); tone(1320, 0.45, 'square', 0.08, 0.02); },
    pickup() { tone(660, 0.1, 'square', 0.12); tone(990, 0.14, 'square', 0.12, 0.09); },
    coin() { tone(1568, 0.09, 'square', 0.08); tone(2093, 0.16, 'square', 0.08, 0.07); },
    boost() { tone(300, 0.35, 'sawtooth', 0.10, 0, 1200); },
    hit() { tone(220, 0.3, 'sawtooth', 0.16, 0, 60); },
    lap() { tone(784, 0.14, 'square', 0.12); tone(1047, 0.2, 'square', 0.12, 0.13); },
    item(kind) {
      if (kind === 'rocket') tone(500, 0.5, 'sawtooth', 0.12, 0, 1800);
      else if (kind === 'star') [1047, 1319, 1568, 2093].forEach((f, i) => tone(f, 0.16, 'square', 0.11, i * 0.09));
      else if (kind === 'mushroom') tone(400, 0.4, 'sawtooth', 0.11, 0, 1400);
      else tone(520, 0.18, 'square', 0.11);
    },
    fanfare() {
      [523, 659, 784, 1047, 784, 1047].forEach((f, i) => tone(f, 0.34, 'square', 0.13, i * 0.17));
    },
  };
})();
