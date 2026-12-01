// Boucle principale, écrans, sauvegarde.
(function (AV) {
  'use strict';

  const { W, H } = AV;
  const $ = (id) => document.getElementById(id);
  const SAVE_KEY = 'aspi-volant-save-v1';
  const I = AV.Input;
  const A = AV.Audio;

  // ---------- Canvas net et à l'échelle de la fenêtre ----------
  const canvas = $('game');
  const ctx = canvas.getContext('2d');
  function resize() {
    const k = Math.min(window.innerWidth / W, window.innerHeight / H);
    const dpr = Math.min(window.devicePixelRatio || 1, 2);
    canvas.style.width = Math.floor(W * k) + 'px';
    canvas.style.height = Math.floor(H * k) + 'px';
    canvas.width = Math.floor(W * k * dpr);
    canvas.height = Math.floor(H * k * dpr);
  }
  window.addEventListener('resize', resize);
  resize();

  // ---------- Sauvegarde ----------
  let save = { unlocked: 1, best: {} };
  try {
    const s = JSON.parse(localStorage.getItem(SAVE_KEY));
    if (s && s.best) save = s;
  } catch (e) { /* sauvegarde illisible : on repart de zéro */ }
  const debug = /[?&]debug/.test(location.search);
  function writeSave() {
    try { localStorage.setItem(SAVE_KEY, JSON.stringify(save)); } catch (e) { /* navigation privée */ }
  }
  const unlocked = (i) => debug || i < save.unlocked;

  const LABELS = I.isTouch
    ? { MOVE: 'Glisse à gauche', SHOOT: 'TIRER', INHALE: 'ASPIRER' }
    : { MOVE: 'Flèches / ZQSD', SHOOT: 'X', INHALE: 'C' };
  if (I.isTouch) document.body.classList.add('touch');

  // ---------- Écrans ----------
  let mode = 'title';
  let game = null;
  let levelIdx = 0;
  const screens = ['screen-title', 'screen-levels', 'screen-pause', 'screen-end'];
  function show(id) {
    screens.forEach((s) => $(s).classList.toggle('hidden', s !== id));
    const playing = id === null;
    $('touch').classList.toggle('hidden', !(playing && I.isTouch));
    $('btn-pause').classList.toggle('hidden', !playing);
  }

  function medalOf(r) {
    const k = r.kibTotal ? r.kib / r.kibTotal : 0;
    return k >= 0.9 ? 'or' : k >= 0.7 ? 'argent' : 'bronze';
  }
  const MEDAL_NAME = { or: 'Médaille d\'or', argent: 'Médaille d\'argent', bronze: 'Médaille de bronze' };

  function buildLevels() {
    const grid = $('level-grid');
    grid.innerHTML = '';
    AV.LEVELS.forEach((L, i) => {
      const b = save.best[L.id];
      const card = document.createElement('div');
      card.className = 'card ' + L.theme + (unlocked(i) ? '' : ' locked');
      card.innerHTML = '<div class="num">' + L.id + '</div><div class="name">' + L.name + '</div>' +
        '<div class="desc">' + L.desc + '</div>' +
        '<div class="best">' + (unlocked(i)
          ? (b ? '🦴 ' + b.bones.length + '/' + L.boneTotal + ' · ' + b.kib + '/' + L.kibTotal + ' croquettes' : 'Pas encore joué')
          : '🔒 Termine le niveau ' + (i)) + '</div>';
      card.addEventListener('click', () => {
        if (!unlocked(i)) return;
        A.play('click');
        start(i);
      });
      grid.appendChild(card);
    });
  }

  function start(i) {
    levelIdx = i;
    const L = AV.LEVELS[i];
    game = new AV.Game(L, { labels: LABELS, onEnd: finish });
    mode = 'play';
    show(null);
    A.music(L.music);
  }

  function finish(r) {
    mode = 'end';
    A.suck(0);
    const L = AV.LEVELS[levelIdx];
    const prev = save.best[L.id];
    const medal = medalOf(r);
    const order = { bronze: 0, argent: 1, or: 2 };
    const bones = Array.from(new Set((prev ? prev.bones : []).concat(r.bones)));
    save.best[L.id] = {
      kib: Math.max(prev ? prev.kib : 0, r.kib),
      bones,
      time: prev ? Math.min(prev.time, r.time) : r.time,
      medal: prev && order[prev.medal] > order[medal] ? prev.medal : medal,
    };
    const wasUnlocked = save.unlocked;
    save.unlocked = Math.max(save.unlocked, Math.min(AV.LEVELS.length, levelIdx + 2));
    writeSave();
    const last = levelIdx === AV.LEVELS.length - 1;
    $('end-title').textContent = last ? 'Duc Moustache est battu !' : 'Niveau terminé !';
    $('end-medal').className = 'medal ' + medal;
    $('end-medal').textContent = MEDAL_NAME[medal];
    const row = (k, v) => '<span>' + k + '</span><span class="v">' + v + '</span>';
    $('end-stats').innerHTML =
      row('Croquettes', r.kib + ' / ' + r.kibTotal) +
      row('Os dorés', '🦴'.repeat(r.bones.length) + (r.bones.length < r.boneTotal ? ' ' + r.bones.length + '/' + r.boneTotal : '')) +
      row('Chats vaincus', r.defeated) +
      row('Chutes', r.deaths) +
      row('Temps', AV.fmtTime(r.time));
    $('end-unlock').textContent = save.unlocked > wasUnlocked && !last
      ? 'Niveau ' + (levelIdx + 2) + ' débloqué !'
      : last ? 'Le quartier est sauvé… pour l\'instant !' : '';
    $('btn-next').classList.toggle('hidden', last);
    show('screen-end');
    A.music('menu');
  }

  function pause() {
    if (mode !== 'play') return;
    mode = 'pause';
    A.suck(0);
    show('screen-pause');
  }

  function updateMuteLabels() {
    document.querySelectorAll('.mute-label').forEach((el) => { el.textContent = A.muted ? 'OFF' : 'ON'; });
    document.querySelectorAll('[data-act="mute"].icon-btn').forEach((el) => { el.textContent = A.muted ? '🔇' : '🔊'; });
  }

  function act(a) {
    A.init();
    A.play('click');
    switch (a) {
      case 'play': {
        // premier niveau pas encore terminé
        let i = AV.LEVELS.findIndex((L, k) => unlocked(k) && !save.best[L.id]);
        if (i < 0) i = Math.min(save.unlocked, AV.LEVELS.length) - 1;
        start(i);
        break;
      }
      case 'levels':
        mode = 'levels';
        buildLevels();
        show('screen-levels');
        A.music('menu');
        break;
      case 'title':
        mode = 'title';
        show('screen-title');
        break;
      case 'resume':
        mode = 'play';
        show(null);
        break;
      case 'restart':
        start(levelIdx);
        break;
      case 'next':
        start(Math.min(levelIdx + 1, AV.LEVELS.length - 1));
        break;
      case 'mute':
        A.toggleMute();
        updateMuteLabels();
        break;
      default:
    }
  }

  document.querySelectorAll('[data-act]').forEach((b) => b.addEventListener('click', () => act(b.dataset.act)));
  $('btn-pause').addEventListener('click', () => { A.play('click'); pause(); });
  // le son ne peut démarrer qu'après un geste du joueur
  const unlockAudio = () => { A.init(); if (mode === 'title' || mode === 'levels') A.music('menu'); };
  window.addEventListener('pointerdown', unlockAudio, { once: true });
  window.addEventListener('keydown', unlockAudio, { once: true });
  document.addEventListener('visibilitychange', () => { if (document.hidden) pause(); });

  // ---------- Écran titre animé : l'Aspi qui file au-dessus du jardin ----------
  const demo = { dist: 0, p: { x: 420, y: 340, tilt: 0, inv: 0, held: null, inhaling: false, hp: 3, spitT: 0, hurtT: 0 }, puffs: [] };
  function drawDemo(dt, t) {
    demo.dist += 170 * dt;
    const p = demo.p;
    p.y = 330 + Math.sin(t * 1.3) * 40;
    p.x = 380 + Math.sin(t * 0.7) * 60;
    p.tilt = Math.cos(t * 1.3) * 0.08;
    p.inhaling = Math.sin(t * 0.9) > 0.6;
    p.held = Math.sin(t * 0.9 - 1.2) > 0.7 ? { img: 'cat-crown' } : null;
    AV.Draw.background(ctx, 'garden', demo.dist, t);
    if (p.inhaling) AV.Draw.inhaleCone(ctx, p, t, { len: 360, spread: 140 });
    if (Math.random() < dt * 22) demo.puffs.push({ x: p.x - 110, y: p.y + 3, vx: -220, life: 0.45 });
    demo.puffs.forEach((q) => { q.life -= dt; q.x += q.vx * dt; });
    demo.puffs = demo.puffs.filter((q) => q.life > 0);
    demo.puffs.forEach((q) => AV.Draw.particle(ctx, { x: q.x, y: q.y, life: q.life, max: 0.45, size: 11, color: 'rgba(255,255,255,0.75)', kind: 'puff' }));
    AV.Draw.player(ctx, p, t);
    AV.Draw.foreground(ctx, 'garden', demo.dist, t);
    ctx.fillStyle = 'rgba(26,16,32,0.25)';
    ctx.fillRect(0, 0, W, H);
  }

  // ---------- Boucle ----------
  let last = performance.now();
  let clock = 0;
  function frame(now) {
    const dt = Math.max(0, Math.min(0.05, (now - last) / 1000));
    last = now;
    clock += dt;
    const k = canvas.width / W;
    ctx.setTransform(k, 0, 0, k, 0, 0);
    const inp = I.read();
    if (I.hit('KeyM')) { A.toggleMute(); updateMuteLabels(); }
    if (mode === 'play') {
      if (inp.pause) pause();
      else game.update(dt, inp);
      game.draw(ctx);
    } else if (mode === 'pause' || mode === 'end') {
      if (mode === 'pause' && inp.pause) act('resume');
      if (mode === 'end' && I.hit('Enter')) act($('btn-next').classList.contains('hidden') ? 'levels' : 'next');
      if (game) game.draw(ctx);
    } else {
      if (mode === 'title' && I.hit('Enter')) act('play');
      if (mode === 'levels' && I.hit('Escape')) act('title');
      drawDemo(dt, clock);
    }
    I.endFrame();
    requestAnimationFrame(frame);
  }

  AV.loadAssets().then(() => {
    $('loading').classList.add('hidden');
    I.bindTouch();
    updateMuteLabels();
    show('screen-title');
    // ?level=2 : lance directement un niveau (pour tester)
    const lv = (location.search.match(/[?&]level=(\d)/) || [])[1];
    if (lv && AV.LEVELS[lv - 1]) { A.init(); start(lv - 1); }
    requestAnimationFrame(frame);
  });

  // accès pour les tests automatiques
  AV.debug = {
    get game() { return game; },
    start,
  };
})(window.AV);
