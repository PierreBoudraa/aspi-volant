// Logique d'une partie : défilement automatique, l'Aspi (voler, tirer, aspirer, recracher),
// les chats, les obstacles, les boss, les points de contrôle.
(function (AV) {
  'use strict';

  const { W, H, clamp, rand, pick, hash } = AV;
  const CONE = { len: 360, spread: 140 };
  const P_R = 34; // rayon de collision de l'Aspi (généreux pour le joueur)
  const SHOUTS = ['Miaou !', 'Pfff !', 'Ffffsss !', 'Mraaow !', 'Kaï !'];
  const YARN_COLS = ['#ff5fa2', '#7ec8ff', '#ffd23a', '#b98cff'];

  const FOES = {
    balloon: { hp: 2, r: 42, inhale: true, imgs: ['cat-bow', 'cat-crown', 'cat-glasses', 'cat-moustache'] },
    plane: { hp: 1, r: 36, inhale: true, imgs: ['cat-glasses', 'cat-bow'] },
    heli: { hp: 2, r: 38, inhale: true, imgs: ['cat-beanie'] },
    shooter: { hp: 4, r: 44, inhale: true, imgs: ['cat-headphones', 'cat-monocle'] },
    tank: { hp: 18, r: 74, inhale: false, imgs: ['cat-scar'] },
  };
  const BOSSES = {
    monocle: { hp: 110, r: 120, img: 'cat-monocle', title: 'Baron Monocle' },
    moustache: { hp: 170, r: 110, img: 'hero-moustache', title: 'Duc Moustache' },
  };

  class Game {
    constructor(L, opts) {
      this.L = L;
      this.labels = opts.labels;
      this.onEnd = opts.onEnd || (() => {});
      this.t = 0;
      this.time = 0;
      this.kibTaken = new Set();
      this.bones = new Set();
      this.boneIdx = new Map();
      L.events.filter((e) => e.type === 'bone').forEach((e, i) => this.boneIdx.set(e.id, i));
      this.cpMarks = L.events.filter((e) => e.type === 'cp').map((e) => e.wx);
      this.cpWx = 0;
      this.defeated = 0;
      this.deaths = 0;
      this.kibPop = 0;
      this.shake = 0;
      this.flash = 0;
      this.tip = '';
      this.tipT = 0;
      this.tipMax = 1;
      this.banner = '';
      this.bannerT = 0;
      this.bannerMax = 1;
      this.state = 'play';
      this.endT = 0;
      this.p = { x: 250, y: 360, vx: 0, vy: 0, hp: 3, inv: 0, held: null, inhaling: false, shootCd: 0, tilt: 0, dead: false, deadT: 0, hurtT: 0, spitT: 0 };
      this.restart(0);
      this.say(L.name, 2.6, '#ffffff');
    }

    get kib() { return this.kibTaken.size; }

    // Repart d'un endroit du parcours (début ou point de contrôle)
    restart(cpWx) {
      this.foes = [];
      this.bullets = [];
      this.shots = [];
      this.items = [];
      this.obs = [];
      this.parts = [];
      this.boss = null;
      this.dist = cpWx > 0 ? cpWx - W + 100 : 0;
      this.ev = 0;
      if (cpWx > 0) while (this.ev < this.L.events.length && this.L.events[this.ev].wx <= cpWx) this.ev++;
      const p = this.p;
      Object.assign(p, { x: 250, y: 360, vx: 0, vy: 0, hp: 3, held: null, dead: false, deadT: 0, inv: 1.5, tilt: 0 });
    }

    say(text, dur, color) {
      this.banner = text;
      this.bannerT = this.bannerMax = dur || 1.6;
      this.bannerColor = color || null;
    }

    showTip(text) {
      this.tip = text.replace(/\{(\w+)\}/g, (m, k) => this.labels[k] || m);
      this.tipT = this.tipMax = 5.5;
    }

    burst(x, y, n, o) {
      o = o || {};
      for (let i = 0; i < n; i++) {
        const a = rand(0, AV.TAU), s = rand(o.min || 80, o.max || 320);
        this.parts.push({
          x, y, vx: Math.cos(a) * s, vy: Math.sin(a) * s - (o.up || 0),
          life: o.life || rand(0.4, 0.8), max: o.life || 0.8, size: o.size ? rand(o.size * 0.6, o.size) : rand(4, 9),
          color: Array.isArray(o.color) ? pick(o.color) : o.color || '#ffffff', kind: o.kind || 'dot',
          rot: rand(0, 6), vr: rand(-8, 8), grav: o.grav === undefined ? 300 : o.grav,
        });
      }
    }

    popText(x, y, text, color, size) {
      this.parts.push({ x, y, vx: 0, vy: -70, life: 1, max: 1, size: size || 28, color: color || '#ffffff', kind: 'text', text, grav: 0 });
    }

    // ------------------------------------------------------------------
    spawn(e) {
      const x = e.wx - this.dist;
      switch (e.type) {
        case 'kib':
          if (!this.kibTaken.has(e.id)) this.items.push({ type: 'kib', id: e.id, x, y: e.y, seed: hash(e.id) * 6 });
          break;
        case 'bone':
          if (!this.bones.has(this.boneIdx.get(e.id))) this.items.push({ type: 'bone', id: e.id, x, y: e.y, seed: 0 });
          break;
        case 'heart':
          this.items.push({ type: 'heart', id: e.id, x, y: e.y, seed: 1 });
          break;
        case 'cp':
          this.items.push({ type: 'cp', id: e.id, wx: e.wx, x, y: 0, seed: 0 });
          break;
        case 'finish':
          this.items.push({ type: 'finish', id: e.id, x, y: 0, seed: 0 });
          break;
        case 'tip':
          this.showTip(e.text);
          break;
        case 'foe':
          this.addFoe(e.kind, x, e.y, e.o);
          break;
        case 'ob':
          this.obs.push(Object.assign({}, e, { x, angle: 0, seed: hash(e.id) * 6, w: e.w || (e.kind === 'zap' ? (e.from === 'top' ? 64 : 70) : 60), r: e.r || 0 }));
          break;
        case 'boss':
          this.addBoss(e.kind);
          break;
        default:
      }
    }

    addFoe(kind, x, y, o) {
      const d = FOES[kind];
      const f = {
        kind, x: Math.max(x, W + 60), y, y0: y, hp: d.hp, maxHp: d.hp, r: d.r, inhale: d.inhale,
        img: pick(d.imgs), t: 0, seed: Math.floor(rand(0, 3)), state: 'enter', flash: 0, scale: 1,
        fire: rand(0.6, 1.2), shots: 0, windup: 0, color: pick(YARN_COLS), resist: 0, tx: W - rand(170, 300),
      };
      Object.assign(f, o || {});
      this.foes.push(f);
      return f;
    }

    addBoss(kind) {
      const d = BOSSES[kind];
      const b = {
        kind, boss: true, x: W + 320, y: 340, y0: 340, hp: d.hp, maxHp: d.hp, r: d.r, img: d.img, title: d.title,
        t: 0, state: 'enter', flash: 0, scale: 1, atk: 2.2, step: 0, entered: false, resist: 0, tx: W - 230,
        queue: [], dying: 0,
      };
      this.boss = b;
      this.foes.push(b);
      this.say('ATTENTION !', 2.2, '#ff5f7e');
      this.showTip(kind === 'moustache'
        ? 'Duc Moustache en personne ! Aspire ses pelotes et renvoie-les-lui !'
        : 'Le Baron Monocle ! Recrache-lui ses pelotes et ses chats dessus !');
      AV.Audio.play('warn');
      AV.Audio.music('boss');
    }

    shootYarn(x, y, ang, speed) {
      this.bullets.push({ x, y, vx: Math.cos(ang) * speed, vy: Math.sin(ang) * speed, r: 17, color: pick(YARN_COLS), seed: rand(0, 6) });
    }

    aimAt(x, y) { return Math.atan2(this.p.y - y, this.p.x - x); }

    // ------------------------------------------------------------------
    update(dt, inp) {
      this.t += dt;
      if (this.state === 'play') this.time += dt;
      const L = this.L, p = this.p;
      const scroll = L.speed * (this.state === 'win' ? 1.4 : 1);
      this.dist += scroll * dt;
      this.scroll = scroll;

      // nouveaux événements qui arrivent par la droite
      if (!this.boss) {
        while (this.ev < L.events.length && L.events[this.ev].wx - this.dist <= W + 150) this.spawn(L.events[this.ev++]);
      }

      this.updatePlayer(dt, inp);
      this.updateInhale(dt);
      this.updateShots(dt);
      this.updateFoes(dt);
      this.updateBullets(dt);
      this.updateObstacles(dt);
      this.updateItems(dt);

      // particules
      for (const q of this.parts) {
        q.life -= dt;
        q.x += q.vx * dt;
        q.y += q.vy * dt;
        q.vy += q.grav * dt;
        q.rot += q.vr * dt;
      }
      this.parts = this.parts.filter((q) => q.life > 0);
      if (this.parts.length > 500) this.parts.splice(0, this.parts.length - 500);

      this.shake = Math.max(0, this.shake - dt * 30);
      this.flash = Math.max(0, this.flash - dt * 2.5);
      this.kibPop = Math.max(0, this.kibPop - dt);
      this.tipT = Math.max(0, this.tipT - dt);
      this.bannerT = Math.max(0, this.bannerT - dt);
      if (L.theme === 'roofs' && Math.random() < dt * 0.12) this.flash = Math.max(this.flash, 0.35);

      if (this.state === 'win') {
        this.endT -= dt;
        if (this.endT <= 0 && !this.ended) {
          this.ended = true;
          this.onEnd(this.result());
        }
      }
    }

    updatePlayer(dt, inp) {
      const p = this.p;
      p.inv = Math.max(0, p.inv - dt);
      p.hurtT = Math.max(0, p.hurtT - dt);
      p.spitT = Math.max(0, p.spitT - dt);
      p.shootCd -= dt;
      if (p.dead) {
        p.deadT += dt;
        p.vy += 900 * dt;
        p.y += p.vy * dt;
        p.x -= 60 * dt;
        p.inhaling = false;
        AV.Audio.suck(0);
        if (p.deadT > 1.6) this.respawn();
        return;
      }
      if (this.state === 'win') {
        p.inhaling = false;
        AV.Audio.suck(0);
        p.vx += (500 - p.vx) * Math.min(1, dt * 3);
        p.vy += (360 - p.y) * dt * 2 - p.vy * dt * 2;
        p.x += p.vx * dt;
        p.y += p.vy * dt;
        p.tilt += (-0.1 - p.tilt) * dt * 5;
        if (Math.random() < dt * 30) this.trail();
        return;
      }
      const slow = p.inhaling ? 0.72 : 1;
      const max = 430 * slow;
      const k = Math.min(1, dt * 9);
      p.vx += (inp.mx * max - p.vx) * k;
      p.vy += (inp.my * max - p.vy) * k;
      p.x = clamp(p.x + p.vx * dt, 80, W - 290);
      p.y = clamp(p.y + p.vy * dt, 125, AV.GROUND - 52);
      p.tilt += (clamp(p.vy * 0.0007, -0.22, 0.22) - p.tilt) * Math.min(1, dt * 8);
      if (Math.random() < dt * 22) this.trail();

      // tirer, aspirer, recracher
      if (p.held && (inp.shootHit || inp.inhaleHit)) {
        this.spit();
        p.inhaling = false;
      } else {
        p.inhaling = !!inp.inhale && !p.held;
        if (inp.inhale && p.held && inp.inhaleHit) AV.Audio.play('full');
        if (!p.inhaling && !p.held && inp.shoot && p.shootCd <= 0) {
          p.shootCd = 0.13;
          this.shots.push({ kind: 'kibble', x: p.x + 132, y: p.y + 30, vx: 920, vy: p.vy * 0.15, r: 11, dmg: 1, seed: rand(0, 6), hit: new Set() });
          AV.Audio.play('shoot');
        }
      }
      AV.Audio.suck(p.inhaling ? 1 : 0);
    }

    trail() {
      const p = this.p;
      this.parts.push({
        x: p.x - 110, y: p.y + 3 + rand(-8, 8), vx: rand(-260, -160), vy: rand(-20, 20), life: 0.45, max: 0.45,
        size: rand(8, 13), color: 'rgba(255,255,255,0.75)', kind: 'puff', rot: 0, vr: 0, grav: 0,
      });
    }

    spit() {
      const p = this.p, h = p.held;
      p.held = null;
      p.spitT = 0.2;
      p.vx -= 160;
      this.shots.push({
        kind: 'spit', x: p.x + 140, y: p.y + 30, vx: 1000, vy: 0, r: 36, dmg: h.yarn ? 12 : 16, pierce: h.yarn ? 2 : 5,
        img: h.img, yarn: h.yarn, color: h.color, hit: new Set(),
      });
      this.burst(p.x + 150, p.y + 30, 10, { color: ['#ffffff', AV.C.goldLight], kind: 'star', size: 9, grav: 0 });
      this.shake = Math.max(this.shake, 5);
      AV.Audio.play('spit');
    }

    // Le cône d'aspiration : attire les chats légers, les pelotes et les objets
    updateInhale(dt) {
      const p = this.p;
      for (const e of this.foes) { e.pulled = false; e.resist = Math.max(0, e.resist - dt); }
      for (const b of this.bullets) b.pulled = false;
      for (const it of this.items) it.pulled = false;
      if (!p.inhaling || p.dead) return;
      const nx = p.x + 130, ny = p.y + 30;
      const inCone = (x, y, r) => {
        const dx = x - nx, dy = y - ny;
        return dx > -40 && dx < CONE.len && Math.abs(dy) < 34 + (Math.max(0, dx) / CONE.len) * CONE.spread + r * 0.5;
      };
      const pull = (o, k) => {
        const dx = nx - o.x, dy = ny - o.y, d = Math.hypot(dx, dy) || 1;
        const sp = (380 + (1 - Math.min(1, d / CONE.len)) * 700) * k;
        o.x += (dx / d) * sp * dt;
        o.y += (dy / d) * sp * dt;
        return d;
      };
      for (const e of this.foes) {
        if (e.dead || e.dying || !inCone(e.x, e.y, e.r)) continue;
        if (!e.inhale || e.boss) { e.resist = 0.4; continue; }
        e.pulled = true;
        e.scale = Math.max(0.35, e.scale - dt * 1.2);
        if (pull(e, 1) < 40 && !p.held) {
          e.dead = true;
          p.held = { img: e.img };
          this.defeated++;
          this.burst(nx, ny, 8, { color: ['#ffffff', AV.C.catBelly], size: 7, grav: 0 });
          AV.Audio.play('capture');
        }
      }
      for (const b of this.bullets) {
        if (b.dead || !inCone(b.x, b.y, b.r)) continue;
        b.pulled = true;
        if (pull(b, 1.2) < 34 && !p.held) {
          b.dead = true;
          p.held = { yarn: true, color: b.color };
          AV.Audio.play('capture');
        }
      }
      for (const it of this.items) {
        if (it.type === 'cp' || it.type === 'finish' || !inCone(it.x, it.y, 20)) continue;
        it.pulled = true;
        pull(it, 1.3);
      }
    }

    updateShots(dt) {
      for (const s of this.shots) {
        s.x += s.vx * dt;
        s.y += s.vy * dt;
        if (s.x > W + 100) s.dead = true;
        if (s.dead) continue;
        for (const e of this.foes) {
          if (e.dead || e.dying || s.hit.has(e) || (e.boss && !e.entered)) continue;
          const er = e.boss ? e.r : e.r * 0.85;
          if (Math.hypot(e.x - s.x, (e.boss ? e.y - 10 : e.y) - s.y) > er + s.r) continue;
          s.hit.add(e);
          if (s.kind === 'kibble') {
            this.damage(e, s.dmg);
            s.dead = true;
            this.burst(s.x, s.y, 3, { color: '#e09a4f', size: 5 });
            break;
          }
          // ce qu'on recrache : traverse les petits chats, cogne fort sur les gros
          if (e.boss || !e.inhale) {
            this.damage(e, s.dmg);
            s.dead = true;
            this.shake = Math.max(this.shake, 8);
            this.burst(s.x, s.y, 16, { color: ['#ffffff', AV.C.goldLight, AV.C.catBelly], kind: 'star', size: 12, grav: 100 });
            AV.Audio.play('clang');
            break;
          }
          this.damage(e, 99);
          if (--s.pierce <= 0) { s.dead = true; break; }
        }
        if (s.dead || s.kind !== 'kibble') continue;
        for (const o of this.obs) {
          if (this.obHit(o, s.x, s.y, s.r)) {
            s.dead = true;
            this.burst(s.x, s.y, 3, { color: '#e09a4f', size: 5 });
            break;
          }
        }
      }
      this.shots = this.shots.filter((s) => !s.dead);
    }

    damage(e, n) {
      e.hp -= n;
      e.flash = 0.12;
      if (e.hp > 0) { AV.Audio.play(e.boss || !e.inhale ? 'clang' : 'hit'); return; }
      if (e.boss) { this.bossDown(e); return; }
      e.dead = true;
      this.defeated++;
      this.burst(e.x, e.y, 14, { color: [AV.C.catPurple, AV.C.catBelly, '#ffffff'], size: 9 });
      this.burst(e.x, e.y, 5, { kind: 'star', color: AV.C.goldLight, size: 10, grav: 200 });
      this.popText(e.x, e.y - 50, pick(SHOUTS), '#ffffff', 26);
      AV.Audio.play('pop');
    }

    bossDown(b) {
      b.dying = 3;
      b.state = 'dying';
      this.bullets.forEach((x) => { x.dead = true; });
      this.foes.forEach((f) => { if (!f.boss) f.dead = true; });
      this.defeated++;
      this.say(b.kind === 'moustache' ? 'DUC MOUSTACHE EST VAINCU !' : 'LE FORT EST TOMBÉ !', 3, AV.C.goldLight);
      this.popText(b.x, b.y - 160, b.kind === 'moustache' ? 'Je reviendrai !!' : 'Mon monocle !!', '#ffffff', 34);
      AV.Audio.play('boom');
      this.shake = 20;
    }

    hurt() {
      const p = this.p;
      if (p.inv > 0 || p.dead || this.state !== 'play') return;
      p.hp--;
      p.inv = 1.6;
      p.hurtT = 0.4;
      p.vx = -380;
      this.shake = 14;
      this.burst(p.x, p.y, 12, { color: ['#ffffff', AV.C.dogYellow], size: 8 });
      AV.Audio.play('hurt');
      if (p.hp <= 0) {
        p.dead = true;
        p.deadT = 0;
        p.vy = -400;
        p.held = null;
        this.deaths++;
        this.say('AÏE !', 1.4, '#ff5f7e');
        AV.Audio.play('fall');
      }
    }

    respawn() {
      const p = this.p;
      if (this.boss) {
        // pendant un boss : on repart sur place, le boss garde ses dégâts
        this.bullets = [];
        this.foes = this.foes.filter((f) => f.boss);
        Object.assign(p, { x: 250, y: 360, vx: 0, vy: 0, hp: 3, dead: false, deadT: 0, inv: 2.2, held: null });
        return;
      }
      this.restart(this.cpWx);
      this.say(this.cpWx > 0 ? 'Retour au drapeau !' : 'C\'est reparti !', 1.4, '#ffffff');
    }

    updateFoes(dt) {
      const p = this.p, sc = this.scroll;
      for (const e of this.foes) {
        if (e.dead) continue;
        e.t += dt;
        e.flash = Math.max(0, e.flash - dt);
        if (e.pulled) continue;
        if (!e.boss && e.scale < 1) e.scale = Math.min(1, e.scale + dt * 2);
        if (e.boss) { this.updateBoss(e, dt); continue; }
        switch (e.kind) {
          case 'balloon':
            e.x -= (sc + 30) * dt;
            e.y = e.y0 + Math.sin(e.t * 2 + e.seed) * 30;
            break;
          case 'plane':
            e.x -= (sc + 240) * dt;
            e.y = e.y0 + Math.sin(e.t * 3 + e.seed) * 22;
            break;
          case 'heli':
            if (e.state === 'enter') {
              e.x -= 170 * dt;
              e.y += (e.y0 - e.y) * dt * 2;
              if (e.x < W - 260) { e.state = 'aim'; e.t = 0; }
            } else if (e.state === 'aim') {
              e.y += (p.y - e.y) * Math.min(1, dt * 2.5);
              if (e.t > 1) { e.state = 'dash'; AV.Audio.play('meow'); }
            } else e.x -= 720 * dt;
            break;
          case 'shooter':
          case 'tank': {
            const tank = e.kind === 'tank';
            if (e.state === 'enter') {
              e.x -= (tank ? 130 : 210) * dt;
              if (e.x < (tank ? W - 230 : e.tx)) { e.state = 'stay'; e.t = 0; }
            } else if (e.state === 'stay') {
              e.y = e.y0 + Math.sin(e.t * (tank ? 0.8 : 1.4)) * (tank ? 70 : 40);
              e.fire -= dt;
              if (e.windup > 0) {
                e.windup -= dt;
                if (e.windup <= 0) {
                  const a = this.aimAt(e.x - 40, e.y);
                  if (tank) [-0.28, 0, 0.28].forEach((da) => this.shootYarn(e.x - 84, e.y - 30, a + da, 300));
                  else this.shootYarn(e.x - 40, e.y + 10, a, 340);
                  e.shots++;
                }
              } else if (e.fire <= 0) {
                e.windup = 0.45;
                e.fire = tank ? 2.3 : 1.5;
              }
              if (e.shots >= (tank ? 6 : 3) && e.windup <= 0) e.state = 'leave';
            } else {
              e.x += 200 * dt;
              e.y -= 60 * dt;
              if (e.x > W + 200) e.dead = true;
            }
            break;
          }
          default:
        }
        if (e.x < -180) e.dead = true;
        if (!p.dead && Math.hypot(e.x - p.x, e.y - p.y) < e.r * 0.72 + P_R) {
          this.hurt();
          if (e.inhale) this.damage(e, 99);
        }
      }
      this.foes = this.foes.filter((e) => !e.dead);
    }

    // Les deux boss : entrée, attaques en boucle, plus agressifs à la moitié de leur vie
    updateBoss(b, dt) {
      const p = this.p;
      if (b.state === 'dying') {
        b.dying -= dt;
        b.y += (b.kind === 'moustache' ? -160 : 140) * dt;
        b.x += 40 * dt;
        if (Math.random() < dt * 14) {
          this.burst(b.x + rand(-120, 120), b.y + rand(-120, 80), 10, { color: [AV.C.catPurple, '#ffffff', AV.C.goldLight, '#c9965a'], size: 12 });
          AV.Audio.play('hit');
        }
        if (b.dying <= 0 && this.state === 'play') {
          b.dead = true;
          this.win();
        }
        return;
      }
      if (b.state === 'enter') {
        b.x -= 180 * dt;
        if (b.x <= b.tx) { b.x = b.tx; b.state = 'fight'; b.entered = true; b.t = 0; }
        return;
      }
      const angry = b.hp < b.maxHp * 0.5;
      if (b.state === 'fight') {
        b.y += ((b.kind === 'moustache' ? 320 : 350) + Math.sin(b.t * (angry ? 1.2 : 0.75)) * (b.kind === 'moustache' ? 150 : 170) - b.y) * Math.min(1, dt * 3);
        // salves en attente
        if (b.queue.length) {
          b.queue[0].t -= dt;
          if (b.queue[0].t <= 0) b.queue.shift().fn();
        } else {
          b.atk -= dt;
          if (b.atk <= 0) this.bossAttack(b, angry);
        }
      } else if (b.state === 'dashWarn') {
        b.y += (p.y - b.y) * Math.min(1, dt * 2.2);
        if ((b.t -= dt) <= 0) { b.state = 'dash'; AV.Audio.play('spit'); }
      } else if (b.state === 'dash') {
        b.x -= 1150 * dt;
        if (b.x < -320) { b.x = W + 320; b.state = 'return'; }
      } else if (b.state === 'return') {
        b.x -= 260 * dt;
        if (b.x <= b.tx) { b.x = b.tx; b.state = 'fight'; b.atk = 1.2; }
      }
      if (!p.dead && Math.hypot(b.x - p.x, b.y - 10 - p.y) < b.r * 0.8 + P_R) this.hurt();
    }

    bossAttack(b, angry) {
      const kind = b.kind;
      const n = b.step++;
      const q = (t, fn) => b.queue.push({ t, fn });
      const gun = () => (kind === 'monocle' ? { x: b.x - 175, y: b.y + (n % 2 ? -40 : 52) } : { x: b.x - 90, y: b.y - 10 });
      if (kind === 'monocle') {
        const pat = n % 4;
        if (pat === 0 || pat === 2) {
          for (let i = 0; i < (angry ? 7 : 5); i++) q(0.22, () => { const g = gun(); this.shootYarn(g.x, g.y, this.aimAt(g.x, g.y), angry ? 380 : 330); AV.Audio.play('shoot'); });
        } else if (pat === 1) {
          q(0.1, () => { this.addFoe('balloon', b.x - 60, 180, { x: b.x - 60 }); this.addFoe('balloon', b.x - 60, 540, { x: b.x - 60 }); });
        } else {
          q(0.1, () => [-100, 0, 100].forEach((dy) => this.addFoe('plane', b.x - 120, clamp(b.y + dy, 140, 600), { x: b.x - 120 })));
        }
        b.atk = angry ? 1.4 : 2.1;
      } else {
        const pat = n % (angry ? 4 : 3);
        if (pat === 0) {
          for (let i = 0; i < 3; i++) {
            q(0.35, () => {
              const g = gun(), a = this.aimAt(g.x, g.y);
              (angry ? [-0.3, -0.1, 0.1, 0.3] : [-0.22, 0, 0.22]).forEach((da) => this.shootYarn(g.x, g.y, a + da, 330));
              AV.Audio.play('shoot');
            });
          }
        } else if (pat === 1) {
          q(0.1, () => { this.addFoe('heli', b.x - 80, 170, { x: b.x - 80 }); this.addFoe('heli', b.x - 80, 550, { x: b.x - 80 }); });
          if (angry) q(0.6, () => this.addFoe('balloon', b.x - 80, 360, { x: b.x - 80 }));
        } else if (pat === 2) {
          // couronne de pelotes
          q(0.1, () => { for (let i = 0; i < (angry ? 12 : 8); i++) this.shootYarn(b.x - 60, b.y - 20, (i / (angry ? 12 : 8)) * AV.TAU + b.t, 250); AV.Audio.play('spit'); });
        } else {
          // la charge des griffes
          b.state = 'dashWarn';
          b.t = 1.1;
          AV.Audio.play('warn');
        }
        b.atk = angry ? 1.3 : 2;
      }
    }

    updateBullets(dt) {
      const p = this.p;
      for (const b of this.bullets) {
        if (b.dead || b.pulled) continue;
        b.x += b.vx * dt;
        b.y += b.vy * dt;
        if (b.x < -60 || b.x > W + 80 || b.y < -60 || b.y > H + 60) b.dead = true;
        else if (!p.dead && Math.hypot(b.x - p.x, b.y - p.y) < b.r + P_R - 4) { b.dead = true; this.hurt(); }
      }
      this.bullets = this.bullets.filter((b) => !b.dead);
    }

    // Parties qui font mal, en coordonnées écran
    obHit(o, x, y, r) {
      const G = AV.GROUND;
      switch (o.kind) {
        case 'pole': return AV.circleRect(x, y, r, o.x - o.w / 2, G - o.h, o.w, o.h + 60);
        case 'hang':
          if (this.L.theme === 'house') {
            return AV.circleRect(x, y, r, o.x - 6, -20, 12, o.h) || AV.circleRect(x, y, r, o.x - o.w / 2, o.h - 58, o.w, 62);
          }
          return AV.circleRect(x, y, r, o.x - o.w * 0.55, -20, o.w * 1.1, o.h + 14);
        case 'mine': return Math.hypot(x - o.x, y - (o.y + Math.sin(this.t * 2 + o.seed) * 8)) < r + 30;
        case 'fan': {
          if (o.stand && AV.circleRect(x, y, r, o.x - 7, o.y, 14, G - o.y)) return true;
          if (Math.hypot(x - o.x, y - o.y) < r + 14) return true;
          for (let k = 0; k < 4; k++) {
            const a = o.angle + (k * AV.TAU) / 4;
            if (AV.circleSeg(x, y, r + 8, o.x, o.y, o.x + Math.cos(a) * o.r, o.y + Math.sin(a) * o.r)) return true;
          }
          return false;
        }
        case 'zap': {
          if (o.state !== 'active') return false;
          const y0 = o.from === 'top' ? -20 : G - o.h;
          return AV.circleRect(x, y, r, o.x - o.w / 2 + 6, y0, o.w - 12, G - y0);
        }
        default: return false;
      }
    }

    updateObstacles(dt) {
      const p = this.p;
      for (const o of this.obs) {
        o.x = o.wx - this.dist;
        if (o.kind === 'fan') o.angle += (o.speed || 1.6) * dt;
        if (o.kind === 'zap') {
          const per = o.period || 2.6, act = 0.75, warn = 0.85;
          const ph = (((this.t + (o.offset || 0)) % per) + per) % per;
          const prev = o.state;
          o.state = ph > per - act ? 'active' : ph > per - act - warn ? 'warn' : 'idle';
          if (o.state === 'active' && prev !== 'active' && o.x > -50 && o.x < W + 50) {
            AV.Audio.play('zap');
            if (o.from === 'top') { this.flash = Math.max(this.flash, 0.5); this.shake = Math.max(this.shake, 6); }
          }
        }
        if (!p.dead && this.obHit(o, p.x, p.y, P_R - 4)) this.hurt();
      }
      this.obs = this.obs.filter((o) => o.x > -400);
    }

    updateItems(dt) {
      const p = this.p, sc = this.scroll;
      for (const it of this.items) {
        if (!it.pulled) it.x -= sc * dt;
        if (it.type === 'cp') {
          if (!it.taken && it.x < p.x + 20) {
            it.taken = true;
            this.cpWx = it.wx;
            p.hp = 3;
            this.say('POINT DE CONTRÔLE !', 1.6, AV.C.goldLight);
            AV.Audio.play('checkpoint');
          }
          continue;
        }
        if (it.type === 'finish') {
          if (it.x < p.x && this.state === 'play') this.win();
          continue;
        }
        if (p.dead) continue;
        const d = Math.hypot(it.x - p.x, it.y - p.y);
        const near = d < (it.type === 'kib' ? 56 : 64) || Math.hypot(it.x - p.x - 130, it.y - p.y - 30) < 34;
        if (!near) continue;
        it.dead = true;
        if (it.type === 'kib') {
          this.kibTaken.add(it.id);
          this.kibPop = 0.15;
          this.parts.push({ x: it.x, y: it.y, vx: 0, vy: -120, life: 0.35, max: 0.35, size: 14, color: '#ffffff', kind: 'kib', rot: 0, vr: 10, grav: 0 });
          AV.Audio.play('kibble');
        } else if (it.type === 'bone') {
          this.bones.add(this.boneIdx.get(it.id));
          this.say('OS DORÉ !', 1.6, AV.C.gold);
          this.burst(it.x, it.y, 18, { kind: 'star', color: [AV.C.goldLight, '#ffffff'], size: 12, grav: 0 });
          AV.Audio.play('bone');
        } else if (it.type === 'heart') {
          p.hp = Math.min(3, p.hp + 1);
          this.popText(it.x, it.y - 30, '+1', '#ff5f7e', 30);
          AV.Audio.play('heart');
        }
      }
      this.items = this.items.filter((it) => !it.dead && it.x > -260);
    }

    win() {
      if (this.state !== 'play') return;
      this.state = 'win';
      this.endT = 3;
      this.p.inv = 99;
      this.say('BRAVO BRUTUS !', 3, AV.C.goldLight);
      AV.Audio.play('win');
    }

    result() {
      return {
        id: this.L.id, kib: this.kib, kibTotal: this.L.kibTotal, bones: Array.from(this.bones),
        boneTotal: this.L.boneTotal, defeated: this.defeated, deaths: this.deaths, time: this.time,
      };
    }

    // ------------------------------------------------------------------
    draw(ctx) {
      const D = AV.Draw, t = this.t, th = this.L.theme;
      ctx.save();
      if (this.shake > 0) ctx.translate(rand(-1, 1) * this.shake, rand(-1, 1) * this.shake);
      D.background(ctx, th, this.dist, t);
      for (const o of this.obs) D.obstacle(ctx, o, th, t);
      for (const it of this.items) D.pickup(ctx, it, t);
      if (this.p.inhaling) D.inhaleCone(ctx, this.p, t, CONE);
      for (const e of this.foes) D.enemy(ctx, e, t);
      for (const s of this.shots) D.shot(ctx, s, t);
      if (!(this.state === 'win' && this.p.x > W + 200)) D.player(ctx, this.p, t);
      for (const b of this.bullets) D.bullet(ctx, b, t);
      for (const q of this.parts) D.particle(ctx, q);
      D.foreground(ctx, th, this.dist, t);
      ctx.restore();
      if (this.flash > 0) {
        ctx.fillStyle = 'rgba(255,255,255,' + Math.min(0.6, this.flash) + ')';
        ctx.fillRect(0, 0, W, H);
      }
      D.hud(ctx, this, t);
    }
  }

  AV.Game = Game;
})(window.AV);
