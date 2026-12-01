// Espace de noms, outils de calcul et dessin « cartoon » (gros contours, aplats vifs),
// dans le même style que les planches Chats contre Chiens.
window.AV = window.AV || {};

(function (AV) {
  'use strict';

  AV.W = 1280;
  AV.H = 720;
  AV.TAU = Math.PI * 2;
  AV.clamp = (v, a, b) => (v < a ? a : v > b ? b : v);
  AV.lerp = (a, b, t) => a + (b - a) * t;
  AV.rand = (a, b) => a + Math.random() * (b - a);
  AV.pick = (arr) => arr[Math.floor(Math.random() * arr.length)];
  AV.hash = (n) => {
    const s = Math.sin(n * 127.1 + 311.7) * 43758.5453;
    return s - Math.floor(s);
  };
  AV.fmtTime = (t) => {
    const m = Math.floor(t / 60);
    const s = Math.floor(t - m * 60);
    return m + ':' + (s < 10 ? '0' : '') + s;
  };

  const C = (AV.C = {
    ink: '#1a1020',
    white: '#fffaf0',
    catPurple: '#8a3fd6',
    catDark: '#5a2399',
    catBelly: '#e2a3f2',
    dogYellow: '#f6b40e',
    dogLight: '#ffd54a',
    dogBrown: '#8b4a1f',
    red: '#d7263d',
    redDark: '#9e1b2a',
    gold: '#f5b700',
    goldLight: '#ffe066',
    pink: '#f07ca6',
    blue: '#2f6fdb',
    sky: '#7ec8ff',
    grass: '#5cc24a',
    grassDark: '#3a8f33',
    wood: '#b9773f',
    woodDark: '#7a4a22',
    metal: '#4a4f58',
    metalLight: '#8a93a0',
    vacuumRed: '#ff2a2a',
  });

  AV.FONT = '"Luckiest Guy", "Arial Black", system-ui, sans-serif';

  // ---------- Formes de base ----------
  AV.rr = function (ctx, x, y, w, h, r) {
    const rad = Math.max(0, Math.min(r, w / 2, h / 2));
    ctx.beginPath();
    ctx.moveTo(x + rad, y);
    ctx.arcTo(x + w, y, x + w, y + h, rad);
    ctx.arcTo(x + w, y + h, x, y + h, rad);
    ctx.arcTo(x, y + h, x, y, rad);
    ctx.arcTo(x, y, x + w, y, rad);
    ctx.closePath();
  };

  AV.fillStroke = function (ctx, fill, lw, stroke) {
    if (fill) {
      ctx.fillStyle = fill;
      ctx.fill();
    }
    lw = lw === undefined ? 4 : lw;
    if (lw > 0) {
      ctx.lineWidth = lw;
      ctx.strokeStyle = stroke || C.ink;
      ctx.lineJoin = 'round';
      ctx.stroke();
    }
  };

  AV.toonRect = function (ctx, x, y, w, h, r, fill, lw) {
    AV.rr(ctx, x, y, w, h, r);
    AV.fillStroke(ctx, fill, lw);
  };

  AV.toonCircle = function (ctx, x, y, r, fill, lw) {
    ctx.beginPath();
    ctx.arc(x, y, Math.max(0.1, r), 0, AV.TAU);
    AV.fillStroke(ctx, fill, lw);
  };

  AV.toonEllipse = function (ctx, x, y, rx, ry, fill, lw, rot) {
    ctx.beginPath();
    ctx.ellipse(x, y, Math.max(0.1, rx), Math.max(0.1, ry), rot || 0, 0, AV.TAU);
    AV.fillStroke(ctx, fill, lw);
  };

  // Petit reflet blanc qui donne du volume aux aplats.
  AV.shine = function (ctx, x, y, rx, ry, alpha) {
    ctx.save();
    ctx.globalAlpha *= alpha === undefined ? 0.45 : alpha;
    ctx.fillStyle = '#ffffff';
    ctx.beginPath();
    ctx.ellipse(x, y, rx, ry, -0.5, 0, AV.TAU);
    ctx.fill();
    ctx.restore();
  };

  AV.text = function (ctx, str, x, y, size, fill, o) {
    o = o || {};
    ctx.save();
    ctx.font = size + 'px ' + AV.FONT;
    ctx.textAlign = o.align || 'center';
    ctx.textBaseline = o.baseline || 'middle';
    if (o.alpha !== undefined) ctx.globalAlpha *= o.alpha;
    ctx.lineJoin = 'round';
    ctx.miterLimit = 2;
    const lw = o.lw === undefined ? Math.max(3, size * 0.18) : o.lw;
    if (lw > 0) {
      ctx.strokeStyle = o.stroke || C.ink;
      ctx.lineWidth = lw;
      ctx.strokeText(str, x, y);
    }
    ctx.fillStyle = fill || '#ffffff';
    ctx.fillText(str, x, y);
    ctx.restore();
  };

  // Image à une hauteur donnée, centrée, avec miroir, rotation et étirement.
  AV.sprite = function (ctx, img, x, y, h, o) {
    if (!img || !img.width || !img.height) return;
    o = o || {};
    const w = (img.width / img.height) * h;
    ctx.save();
    ctx.translate(x, y);
    if (o.rot) ctx.rotate(o.rot);
    ctx.scale((o.flip ? -1 : 1) * (o.sx || 1), o.sy || 1);
    if (o.alpha !== undefined) ctx.globalAlpha *= o.alpha;
    ctx.drawImage(img, -w * (o.ax === undefined ? 0.5 : o.ax), -h * (o.ay === undefined ? 0.5 : o.ay), w, h);
    ctx.restore();
  };

  // Copie teintée d'une image (flash blanc quand un chat est touché).
  AV.tinted = function (img, color, amount) {
    const c = document.createElement('canvas');
    c.width = img.width;
    c.height = img.height;
    const g = c.getContext('2d');
    g.drawImage(img, 0, 0);
    g.globalCompositeOperation = 'source-atop';
    g.globalAlpha = amount;
    g.fillStyle = color;
    g.fillRect(0, 0, c.width, c.height);
    return c;
  };

  // ---------- Objets de l'univers ----------
  AV.croquette = function (ctx, x, y, r, rot) {
    ctx.save();
    ctx.translate(x, y);
    ctx.rotate(rot || 0);
    ctx.beginPath();
    for (let i = 0; i < 6; i++) {
      const a = (i / 6) * AV.TAU;
      const r2 = i % 2 ? r * 0.78 : r;
      ctx.lineTo(Math.cos(a) * r2, Math.sin(a) * r2);
    }
    ctx.closePath();
    ctx.fillStyle = '#b5651d';
    ctx.fill();
    ctx.lineWidth = Math.max(1.5, r * 0.32);
    ctx.strokeStyle = C.ink;
    ctx.lineJoin = 'round';
    ctx.stroke();
    ctx.fillStyle = '#e09a4f';
    ctx.beginPath();
    ctx.arc(-r * 0.2, -r * 0.2, r * 0.32, 0, AV.TAU);
    ctx.fill();
    ctx.restore();
  };

  AV.bone = function (ctx, x, y, len, rot, fill, lw) {
    const r = len * 0.17;
    const hl = len / 2 - r;
    ctx.save();
    ctx.translate(x, y);
    ctx.rotate(rot || 0);
    ctx.lineJoin = 'round';
    const w = lw === undefined ? Math.max(2, len * 0.09) : lw;
    const shapes = () => {
      ctx.beginPath();
      ctx.rect(-hl, -r * 0.55, hl * 2, r * 1.1);
      ctx.moveTo(-hl + r, -r * 0.7);
      ctx.arc(-hl, -r * 0.7, r, 0, AV.TAU);
      ctx.moveTo(-hl + r, r * 0.7);
      ctx.arc(-hl, r * 0.7, r, 0, AV.TAU);
      ctx.moveTo(hl + r, -r * 0.7);
      ctx.arc(hl, -r * 0.7, r, 0, AV.TAU);
      ctx.moveTo(hl + r, r * 0.7);
      ctx.arc(hl, r * 0.7, r, 0, AV.TAU);
    };
    shapes();
    ctx.lineWidth = w * 2;
    ctx.strokeStyle = C.ink;
    ctx.stroke();
    shapes();
    ctx.fillStyle = fill || C.white;
    ctx.fill();
    ctx.fillStyle = 'rgba(0,0,0,0.08)';
    ctx.fillRect(-hl, r * 0.1, hl * 2, r * 0.45);
    ctx.restore();
  };

  AV.heart = function (ctx, x, y, s, fill) {
    ctx.save();
    ctx.translate(x, y);
    ctx.beginPath();
    ctx.moveTo(0, s * 0.35);
    ctx.bezierCurveTo(-s * 0.6, -s * 0.05, -s * 0.5, -s * 0.6, 0, -s * 0.3);
    ctx.bezierCurveTo(s * 0.5, -s * 0.6, s * 0.6, -s * 0.05, 0, s * 0.35);
    ctx.closePath();
    ctx.fillStyle = fill || C.red;
    ctx.fill();
    ctx.lineWidth = Math.max(2, s * 0.12);
    ctx.strokeStyle = C.ink;
    ctx.lineJoin = 'round';
    ctx.stroke();
    AV.shine(ctx, -s * 0.22, -s * 0.22, s * 0.1, s * 0.06, 0.7);
    ctx.restore();
  };

  // Pelote de laine (le projectile des chats).
  AV.yarnBall = function (ctx, x, y, r, color, t) {
    ctx.save();
    ctx.translate(x, y);
    ctx.rotate(t || 0);
    AV.toonCircle(ctx, 0, 0, r, color || '#ff5fa2', Math.max(2, r * 0.18));
    ctx.strokeStyle = 'rgba(0,0,0,0.25)';
    ctx.lineWidth = Math.max(1, r * 0.1);
    for (let i = -2; i <= 2; i++) {
      ctx.beginPath();
      ctx.ellipse(0, 0, r * 0.95, r * Math.abs(i) * 0.22 + 0.01, 0.6, 0, AV.TAU);
      ctx.stroke();
    }
    AV.shine(ctx, -r * 0.35, -r * 0.4, r * 0.25, r * 0.14, 0.6);
    ctx.restore();
  };

  AV.star = function (ctx, x, y, r, fill, rot, lw) {
    ctx.save();
    ctx.translate(x, y);
    ctx.rotate(rot || 0);
    ctx.beginPath();
    for (let i = 0; i < 10; i++) {
      const a = -Math.PI / 2 + (i / 10) * AV.TAU;
      const r2 = i % 2 ? r * 0.45 : r;
      ctx.lineTo(Math.cos(a) * r2, Math.sin(a) * r2);
    }
    ctx.closePath();
    ctx.fillStyle = fill || C.goldLight;
    ctx.fill();
    ctx.lineWidth = lw === undefined ? Math.max(1.5, r * 0.18) : lw;
    ctx.strokeStyle = C.ink;
    ctx.lineJoin = 'round';
    ctx.stroke();
    ctx.restore();
  };

  // ---------- Collisions ----------
  AV.circleRect = function (cx, cy, r, x, y, w, h) {
    const nx = AV.clamp(cx, x, x + w);
    const ny = AV.clamp(cy, y, y + h);
    const dx = cx - nx, dy = cy - ny;
    return dx * dx + dy * dy < r * r;
  };

  AV.circleSeg = function (cx, cy, r, ax, ay, bx, by) {
    const vx = bx - ax, vy = by - ay;
    const len2 = vx * vx + vy * vy || 1;
    const t = AV.clamp(((cx - ax) * vx + (cy - ay) * vy) / len2, 0, 1);
    const dx = cx - (ax + vx * t), dy = cy - (ay + vy * t);
    return dx * dx + dy * dy < r * r;
  };
})(window.AV);
