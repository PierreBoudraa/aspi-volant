// Clavier (QWERTY et AZERTY : on lit la position des touches), manette et écran tactile.
(function (AV) {
  'use strict';

  const down = new Set();
  const hits = new Set();
  const KEYS = {
    up: ['ArrowUp', 'KeyW'],
    down: ['ArrowDown', 'KeyS'],
    left: ['ArrowLeft', 'KeyA'],
    right: ['ArrowRight', 'KeyD'],
    shoot: ['KeyX', 'KeyJ', 'Space'],
    inhale: ['KeyC', 'KeyK', 'ShiftLeft', 'ShiftRight'],
  };
  const GAME_KEYS = new Set([].concat(...Object.values(KEYS), ['Escape', 'KeyP', 'Enter']));

  window.addEventListener('keydown', (e) => {
    if (GAME_KEYS.has(e.code)) e.preventDefault();
    if (!down.has(e.code)) hits.add(e.code);
    down.add(e.code);
  });
  window.addEventListener('keyup', (e) => down.delete(e.code));
  window.addEventListener('blur', () => down.clear());

  const any = (list) => list.some((k) => down.has(k));
  const anyHit = (list) => list.some((k) => hits.has(k));

  // ---------- Tactile : joystick à gauche, boutons à droite ----------
  const touch = { id: null, ox: 0, oy: 0, x: 0, y: 0, shoot: false, inhale: false, shootHit: false, inhaleHit: false };
  const isTouch = ('ontouchstart' in window) || navigator.maxTouchPoints > 0;

  function bindTouch() {
    const zone = document.getElementById('t-zone');
    const knob = document.getElementById('t-knob');
    const stick = document.getElementById('t-stick');
    if (!zone) return;
    const place = () => {
      const dx = touch.x - touch.ox, dy = touch.y - touch.oy;
      const d = Math.hypot(dx, dy), max = 56;
      const k = d > max ? max / d : 1;
      stick.style.left = touch.ox + 'px';
      stick.style.top = touch.oy + 'px';
      knob.style.transform = 'translate(' + dx * k + 'px,' + dy * k + 'px)';
    };
    zone.addEventListener('touchstart', (e) => {
      e.preventDefault();
      const t = e.changedTouches[0];
      touch.id = t.identifier;
      touch.ox = touch.x = t.clientX;
      touch.oy = touch.y = t.clientY;
      stick.classList.add('on');
      place();
    }, { passive: false });
    zone.addEventListener('touchmove', (e) => {
      e.preventDefault();
      for (const t of e.changedTouches) {
        if (t.identifier !== touch.id) continue;
        touch.x = t.clientX;
        touch.y = t.clientY;
        place();
      }
    }, { passive: false });
    const end = (e) => {
      for (const t of e.changedTouches) {
        if (t.identifier === touch.id) { touch.id = null; stick.classList.remove('on'); }
      }
    };
    zone.addEventListener('touchend', end);
    zone.addEventListener('touchcancel', end);
    document.querySelectorAll('[data-btn]').forEach((b) => {
      const k = b.dataset.btn;
      b.addEventListener('touchstart', (e) => { e.preventDefault(); touch[k] = true; touch[k + 'Hit'] = true; b.classList.add('on'); }, { passive: false });
      const up = (e) => { e.preventDefault(); touch[k] = false; b.classList.remove('on'); };
      b.addEventListener('touchend', up, { passive: false });
      b.addEventListener('touchcancel', up, { passive: false });
    });
  }

  // ---------- Manette ----------
  let padPrev = { a: false, b: false, start: false };
  function pad() {
    const gp = navigator.getGamepads ? Array.from(navigator.getGamepads()).find((g) => g && g.connected) : null;
    if (!gp) return null;
    const b = (i) => !!(gp.buttons[i] && gp.buttons[i].pressed);
    const ax = Math.abs(gp.axes[0]) > 0.2 ? gp.axes[0] : 0;
    const ay = Math.abs(gp.axes[1]) > 0.2 ? gp.axes[1] : 0;
    const st = {
      mx: ax + (b(15) ? 1 : 0) - (b(14) ? 1 : 0),
      my: ay + (b(13) ? 1 : 0) - (b(12) ? 1 : 0),
      a: b(0) || b(7), bb: b(1) || b(2) || b(6), start: b(9),
    };
    st.aHit = st.a && !padPrev.a;
    st.bHit = st.bb && !padPrev.b;
    st.startHit = st.start && !padPrev.start;
    padPrev = { a: st.a, b: st.bb, start: st.start };
    return st;
  }

  AV.Input = {
    isTouch,
    bindTouch,
    // état des commandes de jeu pour cette image
    read() {
      let mx = (any(KEYS.right) ? 1 : 0) - (any(KEYS.left) ? 1 : 0);
      let my = (any(KEYS.down) ? 1 : 0) - (any(KEYS.up) ? 1 : 0);
      let shoot = any(KEYS.shoot), inhale = any(KEYS.inhale);
      let shootHit = anyHit(KEYS.shoot), inhaleHit = anyHit(KEYS.inhale);
      let pause = hits.has('Escape') || hits.has('KeyP');
      if (touch.id !== null) {
        const dx = touch.x - touch.ox, dy = touch.y - touch.oy;
        const d = Math.hypot(dx, dy);
        if (d > 8) {
          const k = Math.min(1, d / 56) / d;
          mx = dx * k;
          my = dy * k;
        }
      }
      if (touch.shoot) shoot = true;
      if (touch.inhale) inhale = true;
      if (touch.shootHit) shootHit = true;
      if (touch.inhaleHit) inhaleHit = true;
      touch.shootHit = touch.inhaleHit = false;
      const p = pad();
      if (p) {
        if (Math.abs(p.mx) > Math.abs(mx)) mx = AV.clamp(p.mx, -1, 1);
        if (Math.abs(p.my) > Math.abs(my)) my = AV.clamp(p.my, -1, 1);
        shoot = shoot || p.a;
        inhale = inhale || p.bb;
        shootHit = shootHit || p.aHit;
        inhaleHit = inhaleHit || p.bHit;
        pause = pause || p.startHit;
      }
      const len = Math.hypot(mx, my);
      if (len > 1) { mx /= len; my /= len; }
      return { mx, my, shoot, inhale, shootHit, inhaleHit, pause };
    },
    hit(code) { return hits.has(code); },
    // à appeler à la fin de chaque image
    endFrame() { hits.clear(); },
  };
})(window.AV);
