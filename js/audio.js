// Sons et musique fabriqués avec Web Audio (aucun fichier à charger).
(function (AV) {
  'use strict';

  let ctx = null, master = null, sfxBus = null, musicBus = null;
  let muted = false;
  let suckNode = null, suckGain = null;

  function init() {
    if (ctx) { if (ctx.state === 'suspended') ctx.resume(); return; }
    const AC = window.AudioContext || window.webkitAudioContext;
    if (!AC) return;
    ctx = new AC();
    master = ctx.createGain();
    master.gain.value = muted ? 0 : 0.8;
    master.connect(ctx.destination);
    sfxBus = ctx.createGain();
    sfxBus.gain.value = 0.55;
    sfxBus.connect(master);
    musicBus = ctx.createGain();
    musicBus.gain.value = 0.22;
    musicBus.connect(master);
    // souffle de l'aspiration : bruit filtré qu'on monte et descend
    const len = ctx.sampleRate * 2;
    const buf = ctx.createBuffer(1, len, ctx.sampleRate);
    const d = buf.getChannelData(0);
    for (let i = 0; i < len; i++) d[i] = Math.random() * 2 - 1;
    noiseBuf = buf;
    suckNode = ctx.createBufferSource();
    suckNode.buffer = buf;
    suckNode.loop = true;
    const bp = ctx.createBiquadFilter();
    bp.type = 'bandpass';
    bp.frequency.value = 900;
    bp.Q.value = 0.8;
    suckGain = ctx.createGain();
    suckGain.gain.value = 0;
    suckNode.connect(bp).connect(suckGain).connect(sfxBus);
    suckNode.start();
    suckFilter = bp;
  }
  let noiseBuf = null, suckFilter = null;

  function tone(type, f0, f1, dur, vol, delay) {
    if (!ctx) return;
    const t = ctx.currentTime + (delay || 0);
    const o = ctx.createOscillator();
    const g = ctx.createGain();
    o.type = type;
    o.frequency.setValueAtTime(f0, t);
    if (f1) o.frequency.exponentialRampToValueAtTime(Math.max(20, f1), t + dur);
    g.gain.setValueAtTime(0.0001, t);
    g.gain.exponentialRampToValueAtTime(vol, t + 0.01);
    g.gain.exponentialRampToValueAtTime(0.0001, t + dur);
    o.connect(g).connect(sfxBus);
    o.start(t);
    o.stop(t + dur + 0.05);
  }

  function noise(dur, vol, freq, q, delay) {
    if (!ctx || !noiseBuf) return;
    const t = ctx.currentTime + (delay || 0);
    const s = ctx.createBufferSource();
    s.buffer = noiseBuf;
    const f = ctx.createBiquadFilter();
    f.type = 'bandpass';
    f.frequency.value = freq || 1200;
    f.Q.value = q || 1;
    const g = ctx.createGain();
    g.gain.setValueAtTime(vol, t);
    g.gain.exponentialRampToValueAtTime(0.0001, t + dur);
    s.connect(f).connect(g).connect(sfxBus);
    s.start(t, Math.random());
    s.stop(t + dur + 0.05);
  }

  // Miaulement : montée puis descente de hauteur, un peu nasillard
  function meow(pitch, vol) {
    if (!ctx) return;
    const t = ctx.currentTime;
    const o = ctx.createOscillator();
    const f = ctx.createBiquadFilter();
    const g = ctx.createGain();
    o.type = 'sawtooth';
    const p = pitch || 1;
    o.frequency.setValueAtTime(500 * p, t);
    o.frequency.linearRampToValueAtTime(820 * p, t + 0.1);
    o.frequency.linearRampToValueAtTime(380 * p, t + 0.32);
    f.type = 'bandpass';
    f.frequency.setValueAtTime(1100, t);
    f.frequency.linearRampToValueAtTime(1800, t + 0.12);
    f.frequency.linearRampToValueAtTime(900, t + 0.32);
    f.Q.value = 3;
    g.gain.setValueAtTime(0.0001, t);
    g.gain.exponentialRampToValueAtTime(vol || 0.25, t + 0.03);
    g.gain.exponentialRampToValueAtTime(0.0001, t + 0.34);
    o.connect(f).connect(g).connect(sfxBus);
    o.start(t);
    o.stop(t + 0.4);
  }

  const SFX = {
    shoot() { tone('square', 900, 500, 0.06, 0.05); },
    spit() { tone('sawtooth', 220, 900, 0.18, 0.18); noise(0.2, 0.25, 700, 0.7); },
    capture() { tone('triangle', 300, 1200, 0.16, 0.22); tone('square', 1200, 1600, 0.08, 0.06, 0.12); },
    hit() { noise(0.06, 0.18, 2200, 1.5); },
    pop() { meow(AV.rand(0.85, 1.3), 0.22); noise(0.12, 0.2, 1500, 0.8); },
    meow() { meow(1.35, 0.16); },
    clang() { tone('square', 180, 120, 0.12, 0.12); noise(0.08, 0.2, 3000, 2); },
    kibble() { tone('triangle', 1300 + Math.random() * 200, 1900, 0.07, 0.09); },
    bone() { [0, 0.08, 0.16, 0.24].forEach((d, i) => tone('triangle', [784, 988, 1175, 1568][i], 0, 0.22, 0.16, d)); },
    heart() { tone('sine', 523, 1046, 0.25, 0.2); },
    hurt() { tone('sawtooth', 300, 80, 0.35, 0.22); noise(0.3, 0.3, 500, 0.6); },
    fall() { tone('triangle', 700, 90, 1.1, 0.2); },
    checkpoint() { [0, 0.1, 0.2].forEach((d, i) => tone('square', [659, 784, 1046][i], 0, 0.16, 0.09, d)); },
    warn() { [0, 0.25, 0.5].forEach((d) => tone('square', 440, 330, 0.18, 0.12, d)); },
    zap() { noise(0.35, 0.35, 2500, 0.5); tone('sawtooth', 1600, 100, 0.3, 0.12); },
    boom() { noise(0.6, 0.5, 300, 0.5); tone('sine', 120, 40, 0.6, 0.35); },
    win() { [0, 0.12, 0.24, 0.36, 0.6].forEach((d, i) => tone('square', [523, 659, 784, 1046, 1318][i], 0, 0.25, 0.12, d)); },
    click() { tone('triangle', 700, 900, 0.05, 0.12); },
    full() { tone('square', 200, 160, 0.1, 0.08); },
  };

  // ---------- Musique : petite boucle par niveau ----------
  const SONGS = {
    menu: { bpm: 112, root: 60, bass: [0, 0, 5, 5, 7, 7, 5, 5], lead: [12, 16, 19, 16, 17, 21, 19, 16], wave: 'triangle' },
    garden: { bpm: 132, root: 62, bass: [0, 0, 7, 7, 9, 9, 5, 7], lead: [12, 14, 16, 19, 21, 19, 16, 14], wave: 'square' },
    house: { bpm: 124, root: 57, bass: [0, 0, 3, 3, 5, 5, 7, 3], lead: [12, 15, 19, 15, 17, 20, 19, 15], wave: 'triangle' },
    roofs: { bpm: 146, root: 55, bass: [0, 0, 3, 5, 7, 7, 10, 8], lead: [12, 15, 17, 19, 22, 19, 17, 15], wave: 'sawtooth' },
    boss: { bpm: 156, root: 52, bass: [0, 0, 1, 1, 0, 0, 3, 1], lead: [12, 13, 16, 13, 19, 18, 16, 13], wave: 'sawtooth' },
  };
  let song = null, step = 0, nextTime = 0, timer = null;
  const hz = (n) => 440 * Math.pow(2, (n - 69) / 12);

  function note(type, freq, t, dur, vol) {
    const o = ctx.createOscillator();
    const g = ctx.createGain();
    o.type = type;
    o.frequency.value = freq;
    g.gain.setValueAtTime(0.0001, t);
    g.gain.exponentialRampToValueAtTime(vol, t + 0.01);
    g.gain.exponentialRampToValueAtTime(0.0001, t + dur);
    o.connect(g).connect(musicBus);
    o.start(t);
    o.stop(t + dur + 0.02);
  }

  function tick() {
    if (!ctx || !song) return;
    while (nextTime < ctx.currentTime + 0.2) {
      const s = song, eighth = 60 / s.bpm / 2;
      const bar = Math.floor(step / 8) % 4;
      const shift = [0, 0, 5, 7][bar];
      const i = step % 8;
      if (i % 2 === 0) note('triangle', hz(s.root - 12 + s.bass[i] + shift), nextTime, eighth * 1.8, 0.5);
      if (step % 16 < 12 || i % 2 === 0) note(s.wave, hz(s.root + s.lead[(i + bar * 3) % 8] + shift), nextTime, eighth * 0.9, 0.16);
      // petite batterie : grosse caisse et charleston
      if (i % 4 === 0) {
        const o = ctx.createOscillator(), g = ctx.createGain();
        o.frequency.setValueAtTime(140, nextTime);
        o.frequency.exponentialRampToValueAtTime(40, nextTime + 0.12);
        g.gain.setValueAtTime(0.6, nextTime);
        g.gain.exponentialRampToValueAtTime(0.0001, nextTime + 0.14);
        o.connect(g).connect(musicBus);
        o.start(nextTime);
        o.stop(nextTime + 0.16);
      }
      if (noiseBuf) {
        const n = ctx.createBufferSource(), f = ctx.createBiquadFilter(), g = ctx.createGain();
        n.buffer = noiseBuf;
        f.type = 'highpass';
        f.frequency.value = 7000;
        g.gain.setValueAtTime(i % 2 ? 0.08 : 0.15, nextTime);
        g.gain.exponentialRampToValueAtTime(0.0001, nextTime + 0.04);
        n.connect(f).connect(g).connect(musicBus);
        n.start(nextTime, Math.random());
        n.stop(nextTime + 0.05);
      }
      nextTime += eighth;
      step++;
    }
  }

  AV.Audio = {
    init,
    play(name) { if (ctx && !muted && SFX[name]) SFX[name](); },
    // intensité de l'aspiration (0 = arrêt)
    suck(k) {
      if (!ctx || !suckGain) return;
      suckGain.gain.setTargetAtTime(muted ? 0 : k * 0.35, ctx.currentTime, 0.05);
      suckFilter.frequency.setTargetAtTime(600 + k * 900, ctx.currentTime, 0.1);
    },
    music(name) {
      if (!ctx) return;
      const s = SONGS[name] || null;
      if (s === song) return;
      song = s;
      step = 0;
      nextTime = ctx.currentTime + 0.1;
      if (!timer) timer = setInterval(tick, 50);
    },
    get muted() { return muted; },
    toggleMute() {
      muted = !muted;
      if (master) master.gain.setTargetAtTime(muted ? 0 : 0.8, ctx.currentTime, 0.05);
      return muted;
    },
  };
})(window.AV);
