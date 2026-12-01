// Tout le dessin : décors en parallaxe, obstacles, l'Aspi et Brutus, les chats, le HUD.
(function (AV) {
  'use strict';

  const { W, H, TAU, C, hash, clamp, lerp } = AV;
  const D = (AV.Draw = {});
  const IMG = (n) => AV.IMG[n];

  // Répète un élément de décor le long du parcours avec un effet de profondeur (k = vitesse relative).
  function layer(dist, k, spacing, fn) {
    const off = dist * k;
    const i0 = Math.floor(off / spacing) - 1;
    const n = Math.ceil(W / spacing) + 3;
    for (let i = i0; i < i0 + n; i++) fn(i * spacing - off, i, hash(i * 3.17 + k * 101));
  }

  const grads = new Map();
  function vgrad(ctx, key, y0, y1, stops) {
    let g = grads.get(key);
    if (!g) {
      g = ctx.createLinearGradient(0, y0, 0, y1);
      stops.forEach((s, i) => g.addColorStop(i / (stops.length - 1), s));
      grads.set(key, g);
    }
    return g;
  }

  function cloud(ctx, x, y, s, fill, lw) {
    ctx.beginPath();
    ctx.arc(x, y, 30 * s, 0, TAU);
    ctx.arc(x + 34 * s, y - 14 * s, 36 * s, 0, TAU);
    ctx.arc(x + 74 * s, y, 30 * s, 0, TAU);
    ctx.rect(x, y - 4 * s, 74 * s, 34 * s);
    AV.fillStroke(ctx, fill, 0);
    if (lw) {
      ctx.beginPath();
      ctx.moveTo(x - 30 * s, y + 30 * s);
      ctx.lineTo(x + 104 * s, y + 30 * s);
      ctx.strokeStyle = 'rgba(0,0,0,0.08)';
      ctx.lineWidth = lw;
      ctx.stroke();
    }
  }

  // ======================================================================
  // Décors
  // ======================================================================
  const HOUSE_COLS = ['#f4a261', '#e9c46a', '#8ecae6', '#f28482', '#cdb4db', '#90be6d'];
  const ROOF_COLS = ['#9e2a2b', '#5a3e8a', '#2f6fdb', '#7a4a22'];

  D.background = function (ctx, theme, dist, t) {
    if (theme === 'house') return bgHouse(ctx, dist, t);
    if (theme === 'roofs') return bgRoofs(ctx, dist, t);
    return bgGarden(ctx, dist, t);
  };

  function bgGarden(ctx, dist, t) {
    ctx.fillStyle = vgrad(ctx, 'garden', 0, H, ['#3fa6ff', '#9ad8ff', '#e3f6ff']);
    ctx.fillRect(0, 0, W, H);
    // soleil
    ctx.save();
    ctx.translate(1120, 110);
    ctx.rotate(t * 0.15);
    ctx.fillStyle = 'rgba(255,240,150,0.35)';
    for (let i = 0; i < 12; i++) {
      ctx.rotate(TAU / 12);
      ctx.beginPath();
      ctx.moveTo(0, -60);
      ctx.lineTo(14, -120);
      ctx.lineTo(-14, -120);
      ctx.fill();
    }
    ctx.restore();
    AV.toonCircle(ctx, 1120, 110, 52, '#ffe066', 5);
    AV.shine(ctx, 1102, 92, 16, 10, 0.6);
    // nuages lointains
    layer(dist, 0.06, 430, (x, i, r) => cloud(ctx, x, 70 + r * 140, 0.8 + r * 0.6, 'rgba(255,255,255,0.9)', 0));
    // collines
    ctx.fillStyle = '#a8de8f';
    ctx.beginPath();
    ctx.moveTo(0, H);
    for (let x = 0; x <= W + 20; x += 20) {
      const wx = x + dist * 0.14;
      ctx.lineTo(x, 470 + Math.sin(wx * 0.004) * 34 + Math.sin(wx * 0.0113) * 16);
    }
    ctx.lineTo(W, H);
    ctx.fill();
    // maisons et arbres du quartier
    layer(dist, 0.32, 280, (x, i, r) => {
      const base = 580;
      if (r < 0.3) {
        AV.toonRect(ctx, x + 60, base - 90, 18, 90, 4, '#8b5a2b', 3);
        AV.toonCircle(ctx, x + 69, base - 120, 44, '#4caf50', 3);
        AV.toonCircle(ctx, x + 40, base - 100, 30, '#5cc24a', 3);
        AV.toonCircle(ctx, x + 100, base - 104, 32, '#43a047', 3);
        return;
      }
      const w = 150 + r * 80, h = 110 + hash(i + 5) * 70;
      const col = HOUSE_COLS[Math.floor(hash(i + 9) * HOUSE_COLS.length)];
      const roof = ROOF_COLS[Math.floor(hash(i + 13) * ROOF_COLS.length)];
      AV.toonRect(ctx, x, base - h, w, h, 4, col, 3);
      ctx.beginPath();
      ctx.moveTo(x - 14, base - h + 2);
      ctx.lineTo(x + w / 2, base - h - 70);
      ctx.lineTo(x + w + 14, base - h + 2);
      ctx.closePath();
      AV.fillStroke(ctx, roof, 3);
      AV.toonRect(ctx, x + w / 2 - 14, base - 50, 28, 50, 4, '#7a4a22', 3);
      for (const wx of [x + 18, x + w - 48]) {
        AV.toonRect(ctx, wx, base - h + 26, 30, 30, 3, '#bfe6ff', 3);
        ctx.fillStyle = 'rgba(255,255,255,0.6)';
        ctx.fillRect(wx + 4, base - h + 30, 8, 8);
      }
    });
    // palissade blanche
    const fo = (dist * 0.62) % 28;
    ctx.fillStyle = '#fffaf0';
    ctx.strokeStyle = C.ink;
    ctx.lineWidth = 2.5;
    for (let x = -fo - 28; x < W + 28; x += 28) {
      ctx.beginPath();
      ctx.moveTo(x, 650);
      ctx.lineTo(x, 598);
      ctx.lineTo(x + 9, 588);
      ctx.lineTo(x + 18, 598);
      ctx.lineTo(x + 18, 650);
      ctx.fill();
      ctx.stroke();
    }
    AV.toonRect(ctx, -10, 612, W + 20, 10, 3, '#efe6d4', 2.5);
    groundStrip(ctx, dist, '#5cc24a', '#3a8f33', (x, r) => {
      if (r < 0.25) {
        ctx.fillStyle = ['#ff5f7e', '#ffd23a', '#ffffff', '#b98cff'][Math.floor(r * 16) % 4];
        ctx.beginPath();
        ctx.arc(x, AV.GROUND + 14, 5, 0, TAU);
        ctx.fill();
      }
    });
  }

  function bgHouse(ctx, dist, t) {
    // mur et papier peint
    ctx.fillStyle = '#f2d4a4';
    ctx.fillRect(0, 0, W, H);
    const so = (dist * 0.5) % 64;
    ctx.fillStyle = '#e8c28e';
    for (let x = -so; x < W; x += 64) ctx.fillRect(x, 0, 22, 480);
    ctx.fillStyle = 'rgba(138,63,214,0.12)';
    for (let x = -so; x < W; x += 64) {
      for (let y = 60; y < 470; y += 90) {
        ctx.beginPath();
        ctx.arc(x + 43, y + ((x + so) % 128 ? 45 : 0), 6, 0, TAU);
        ctx.fill();
      }
    }
    // plafond et moulure
    AV.toonRect(ctx, -10, -10, W + 20, 46, 0, '#d9b38c', 4);
    // fenêtres et portraits de chats
    layer(dist, 0.5, 620, (x, i, r) => {
      if (r < 0.45) {
        AV.toonRect(ctx, x, 110, 190, 230, 8, '#7ec8ff', 6);
        ctx.fillStyle = vgrad(ctx, 'win', 110, 340, ['#5fb8ff', '#d6f1ff']);
        ctx.fillRect(x + 6, 116, 178, 218);
        cloud(ctx, x + 40, 200, 0.5, '#ffffff', 0);
        ctx.strokeStyle = C.ink;
        ctx.lineWidth = 5;
        ctx.strokeRect(x, 110, 190, 230);
        ctx.beginPath();
        ctx.moveTo(x + 95, 110);
        ctx.lineTo(x + 95, 340);
        ctx.moveTo(x, 225);
        ctx.lineTo(x + 190, 225);
        ctx.stroke();
        // rideaux
        for (const s of [0, 1]) {
          ctx.beginPath();
          const cx = s ? x + 190 : x;
          ctx.moveTo(cx, 96);
          ctx.quadraticCurveTo(cx + (s ? -50 : 50), 220, cx + (s ? -18 : 18), 360);
          ctx.lineTo(cx + (s ? 16 : -16), 360);
          ctx.lineTo(cx + (s ? 16 : -16), 96);
          ctx.closePath();
          AV.fillStroke(ctx, C.red, 4);
        }
        AV.toonRect(ctx, x - 34, 88, 258, 14, 7, '#7a4a22', 4);
      } else {
        const name = AV.CATS[Math.floor(hash(i + 3) * AV.CATS.length)];
        AV.toonRect(ctx, x + 20, 140, 150, 170, 8, '#d4a017', 6);
        AV.toonRect(ctx, x + 34, 154, 122, 142, 4, '#5a2399', 3);
        AV.sprite(ctx, IMG(name), x + 95, 228, 120);
      }
    });
    // boiserie basse
    ctx.fillStyle = '#a8693a';
    ctx.fillRect(0, 470, W, AV.GROUND - 470);
    ctx.strokeStyle = C.ink;
    ctx.lineWidth = 4;
    ctx.beginPath();
    ctx.moveTo(0, 470);
    ctx.lineTo(W, 470);
    ctx.stroke();
    layer(dist, 0.5, 160, (x) => AV.toonRect(ctx, x + 14, 492, 132, 160, 6, '#b97a46', 3));
    // meubles
    layer(dist, 0.78, 760, (x, i, r) => {
      if (r < 0.5) {
        // canapé
        AV.toonRect(ctx, x, 560, 260, 90, 18, '#6a3fb0', 4);
        AV.toonRect(ctx, x + 10, 520, 240, 60, 18, '#7d4fd0', 4);
        AV.toonRect(ctx, x - 16, 550, 40, 100, 14, '#5a2399', 4);
        AV.toonRect(ctx, x + 236, 550, 40, 100, 14, '#5a2399', 4);
        AV.toonCircle(ctx, x + 70, 548, 20, '#f07ca6', 3);
      } else {
        // lampadaire
        AV.toonRect(ctx, x + 40, 400, 10, 270, 4, '#4a4f58', 3);
        ctx.beginPath();
        ctx.moveTo(x + 10, 400);
        ctx.lineTo(x + 80, 400);
        ctx.lineTo(x + 62, 340);
        ctx.lineTo(x + 28, 340);
        ctx.closePath();
        AV.fillStroke(ctx, '#ffe066', 4);
        ctx.fillStyle = 'rgba(255,230,120,0.18)';
        ctx.beginPath();
        ctx.moveTo(x + 10, 400);
        ctx.lineTo(x - 50, 670);
        ctx.lineTo(x + 140, 670);
        ctx.lineTo(x + 80, 400);
        ctx.fill();
      }
    });
    groundStrip(ctx, dist, '#9c6235', '#6e3f1e', (x, r) => {
      ctx.strokeStyle = 'rgba(0,0,0,0.25)';
      ctx.lineWidth = 2;
      ctx.beginPath();
      ctx.moveTo(x, AV.GROUND + 6);
      ctx.lineTo(x, H);
      ctx.stroke();
    });
  }

  function bgRoofs(ctx, dist, t) {
    ctx.fillStyle = vgrad(ctx, 'roofs', 0, H, ['#120a2a', '#2c1b52', '#5a3a7a']);
    ctx.fillRect(0, 0, W, H);
    // étoiles
    for (let i = 0; i < 70; i++) {
      const x = (hash(i) * W * 1.3 - dist * 0.02) % (W * 1.3);
      const xx = x < 0 ? x + W * 1.3 : x;
      ctx.globalAlpha = 0.4 + 0.6 * Math.abs(Math.sin(t * 2 + i));
      ctx.fillStyle = '#fff6c8';
      ctx.fillRect(xx, hash(i + 50) * 330, 2.5, 2.5);
    }
    ctx.globalAlpha = 1;
    // lune
    AV.toonCircle(ctx, 1080, 120, 62, '#fff3b0', 5);
    ctx.fillStyle = 'rgba(200,180,100,0.35)';
    ctx.beginPath();
    ctx.arc(1060, 105, 12, 0, TAU);
    ctx.arc(1100, 140, 8, 0, TAU);
    ctx.fill();
    // ville lointaine
    layer(dist, 0.1, 90, (x, i, r) => {
      const h = 120 + r * 160;
      ctx.fillStyle = '#24173f';
      ctx.fillRect(x, 560 - h, 84, h + 120);
      ctx.fillStyle = '#ffd86b';
      for (let wy = 560 - h + 14; wy < 540; wy += 26) {
        for (let wx = 10; wx < 74; wx += 22) {
          if (hash(i * 31 + wy * 0.7 + wx) < 0.35) ctx.fillRect(x + wx, wy, 9, 12);
        }
      }
    });
    // nuages d'orage qui passent
    layer(dist, 0.18, 520, (x, i, r) => cloud(ctx, x, 60 + r * 90, 1.2 + r * 0.6, 'rgba(70,55,110,0.85)', 0));
    // toits du quartier
    layer(dist, 0.38, 240, (x, i, r) => {
      const base = 620, h = 70 + r * 90;
      ctx.beginPath();
      ctx.moveTo(x - 10, base);
      ctx.lineTo(x + 30, base - h);
      ctx.lineTo(x + 200, base - h);
      ctx.lineTo(x + 240, base);
      ctx.closePath();
      AV.fillStroke(ctx, '#3b2a5c', 3);
      AV.toonRect(ctx, x + 150, base - h - 50, 30, 54, 3, '#5a3a5c', 3);
      if (r > 0.4) {
        AV.toonRect(ctx, x + 70, base - h * 0.55, 34, 30, 3, '#ffd86b', 3);
      }
    });
    // faîtage en tuiles au premier plan
    groundStrip(ctx, dist, '#8a3b3b', '#5a2020', (x) => {
      ctx.strokeStyle = 'rgba(0,0,0,0.3)';
      ctx.lineWidth = 2;
      ctx.beginPath();
      ctx.arc(x + 20, AV.GROUND + 12, 20, 0, Math.PI);
      ctx.arc(x + 20, AV.GROUND + 34, 20, 0, Math.PI);
      ctx.stroke();
    });
  }

  // Bande de sol au premier plan, qui défile à la vitesse du parcours
  function groundStrip(ctx, dist, fill, edge, deco) {
    const g = AV.GROUND;
    ctx.fillStyle = fill;
    ctx.fillRect(0, g, W, H - g);
    ctx.fillStyle = edge;
    ctx.fillRect(0, g, W, 8);
    ctx.strokeStyle = C.ink;
    ctx.lineWidth = 4;
    ctx.beginPath();
    ctx.moveTo(0, g);
    ctx.lineTo(W, g);
    ctx.stroke();
    const off = dist % 40;
    for (let x = -off; x < W + 40; x += 40) deco(x, hash(Math.round((x + dist) / 40)));
  }

  // Éléments qui passent très vite devant l'action : sensation de vitesse
  D.foreground = function (ctx, theme, dist, t) {
    if (theme === 'roofs') {
      ctx.strokeStyle = 'rgba(190,200,255,0.35)';
      ctx.lineWidth = 2;
      ctx.beginPath();
      for (let i = 0; i < 70; i++) {
        const x = (hash(i) * 1500 - (t * 900 + dist * 0.3) * (0.8 + hash(i + 9) * 0.4)) % 1500;
        const xx = x < 0 ? x + 1500 : x;
        const y = (hash(i + 3) * 800 + t * 700) % 800 - 40;
        ctx.moveTo(xx, y);
        ctx.lineTo(xx - 12, y + 30);
      }
      ctx.stroke();
      return;
    }
    // traits de vent
    ctx.strokeStyle = theme === 'house' ? 'rgba(255,255,255,0.25)' : 'rgba(255,255,255,0.55)';
    ctx.lineWidth = 3;
    ctx.lineCap = 'round';
    ctx.beginPath();
    for (let i = 0; i < 9; i++) {
      const sp = 1.6 + hash(i) * 1.4;
      const x = W + 200 - ((dist * sp + hash(i + 4) * 3000) % (W + 400));
      const y = 80 + hash(i + 7) * 520;
      ctx.moveTo(x, y);
      ctx.lineTo(x + 60 + hash(i + 2) * 80, y);
    }
    ctx.stroke();
    ctx.lineCap = 'butt';
    // brins d'herbe flous en bas
    if (theme === 'garden') {
      const off = (dist * 1.6) % 90;
      for (let x = -off; x < W + 90; x += 90) {
        const r = hash(Math.round((x + dist * 1.6) / 90));
        ctx.fillStyle = r < 0.5 ? '#3a8f33' : '#2f7a2a';
        ctx.beginPath();
        ctx.moveTo(x, H);
        ctx.quadraticCurveTo(x + 10, H - 40 - r * 40, x + 22 + r * 10, H - 60 - r * 50);
        ctx.quadraticCurveTo(x + 22, H - 30, x + 30, H);
        ctx.fill();
      }
    }
  };

  // ======================================================================
  // Obstacles
  // ======================================================================
  D.obstacle = function (ctx, o, theme, t) {
    const x = o.x;
    if (o.kind === 'pole') {
      const top = AV.GROUND - o.h;
      if (theme === 'garden') {
        ctx.beginPath();
        ctx.moveTo(x - o.w / 2, AV.GROUND + 4);
        ctx.lineTo(x - o.w / 2, top + 14);
        ctx.lineTo(x, top);
        ctx.lineTo(x + o.w / 2, top + 14);
        ctx.lineTo(x + o.w / 2, AV.GROUND + 4);
        ctx.closePath();
        AV.fillStroke(ctx, C.wood, 4);
        ctx.fillStyle = 'rgba(0,0,0,0.15)';
        ctx.fillRect(x + o.w / 6, top + 16, o.w / 3 - 4, o.h - 16);
        if (o.h > 180) {
          // nichoir
          AV.toonRect(ctx, x - 26, top - 30, 52, 44, 5, '#f28482', 4);
          ctx.beginPath();
          ctx.moveTo(x - 34, top - 26);
          ctx.lineTo(x, top - 56);
          ctx.lineTo(x + 34, top - 26);
          ctx.closePath();
          AV.fillStroke(ctx, '#9e2a2b', 4);
          AV.toonCircle(ctx, x, top - 8, 8, C.ink, 0);
        }
      } else if (theme === 'house') {
        if (o.w >= 80) {
          // bibliothèque
          AV.toonRect(ctx, x - o.w / 2, top, o.w, o.h + 4, 6, '#7a4a22', 4);
          const books = ['#d7263d', '#2f6fdb', '#f6b40e', '#3a8f33', '#8a3fd6', '#f07ca6'];
          for (let sy = top + 12; sy < AV.GROUND - 30; sy += 62) {
            let bx = x - o.w / 2 + 8;
            let k = Math.floor(sy);
            while (bx < x + o.w / 2 - 14) {
              const bw = 9 + hash(k) * 8, bh = 34 + hash(k + 1) * 16;
              ctx.fillStyle = books[Math.floor(hash(k + 2) * books.length)];
              ctx.fillRect(bx, sy + 48 - bh, bw, bh);
              ctx.strokeStyle = C.ink;
              ctx.lineWidth = 2;
              ctx.strokeRect(bx, sy + 48 - bh, bw, bh);
              bx += bw + 2;
              k += 7;
            }
            AV.toonRect(ctx, x - o.w / 2, sy + 48, o.w, 8, 2, '#5a3416', 3);
          }
          if (o.h > 250) AV.sprite(ctx, IMG('cat-crown'), x, top - 34, 76);
        } else {
          // arbre à chat
          AV.toonRect(ctx, x - 12, top, 24, o.h + 4, 6, '#e6c39a', 4);
          ctx.strokeStyle = 'rgba(122,74,34,0.5)';
          ctx.lineWidth = 2;
          for (let y = top + 10; y < AV.GROUND; y += 10) {
            ctx.beginPath();
            ctx.moveTo(x - 12, y);
            ctx.lineTo(x + 12, y + 5);
            ctx.stroke();
          }
          AV.toonRect(ctx, x - o.w / 2 - 10, top - 10, o.w + 20, 16, 6, C.catPurple, 4);
        }
      } else if (o.w < 30) {
        // antenne de télé
        AV.toonRect(ctx, x - 5, top, 10, o.h + 4, 3, '#8a93a0', 3);
        for (let k = 0; k < 3; k++) {
          const yy = top + 14 + k * 26, hw = 50 - k * 12;
          AV.toonRect(ctx, x - hw, yy, hw * 2, 7, 3, '#b8c0ca', 3);
        }
      } else {
        // cheminée en briques
        AV.toonRect(ctx, x - o.w / 2, top, o.w, o.h + 4, 4, '#b5523b', 4);
        ctx.strokeStyle = 'rgba(0,0,0,0.25)';
        ctx.lineWidth = 2;
        for (let y = top + 22, row = 0; y < AV.GROUND; y += 18, row++) {
          ctx.beginPath();
          ctx.moveTo(x - o.w / 2, y);
          ctx.lineTo(x + o.w / 2, y);
          for (let bx = x - o.w / 2 + (row % 2 ? 14 : 28); bx < x + o.w / 2; bx += 28) {
            ctx.moveTo(bx, y);
            ctx.lineTo(bx, y + 18);
          }
          ctx.stroke();
        }
        AV.toonRect(ctx, x - o.w / 2 - 10, top - 4, o.w + 20, 22, 4, '#7a3b2b', 4);
        for (let k = 0; k < 3; k++) {
          const ph = (t * 0.6 + k / 3) % 1;
          ctx.globalAlpha = 0.5 * (1 - ph);
          AV.toonCircle(ctx, x - 10 - ph * 60, top - 20 - ph * 90, 14 + ph * 22, '#9a8fb0', 0);
        }
        ctx.globalAlpha = 1;
      }
    } else if (o.kind === 'hang') {
      if (theme === 'garden') {
        // grosse branche feuillue venue du haut
        ctx.beginPath();
        ctx.moveTo(x - 20, -10);
        ctx.quadraticCurveTo(x + 10, o.h * 0.5, x - 6, o.h - 30);
        ctx.lineWidth = 26;
        ctx.strokeStyle = C.ink;
        ctx.stroke();
        ctx.lineWidth = 18;
        ctx.strokeStyle = '#8b5a2b';
        ctx.stroke();
        const n = Math.max(3, Math.round(o.h / 55));
        for (let k = 0; k < n; k++) {
          const yy = 20 + (k / (n - 1)) * (o.h - 50);
          const xx = x + Math.sin(k * 2.1) * (o.w * 0.28);
          AV.toonCircle(ctx, xx, yy, o.w * 0.36 + (k % 2) * 6, k % 2 ? '#4caf50' : '#5cc24a', 4);
        }
      } else if (theme === 'house') {
        // lustre
        AV.toonRect(ctx, x - 4, -10, 8, o.h - 50, 2, '#c9a227', 3);
        ctx.beginPath();
        ctx.moveTo(x - o.w / 2, o.h - 44);
        ctx.quadraticCurveTo(x, o.h + 10, x + o.w / 2, o.h - 44);
        ctx.closePath();
        AV.fillStroke(ctx, '#f5b700', 4);
        AV.toonRect(ctx, x - o.w / 2 - 6, o.h - 52, o.w + 12, 14, 7, '#d4a017', 4);
        for (let k = -2; k <= 2; k++) {
          const cx = x + k * (o.w / 5);
          AV.toonRect(ctx, cx - 4, o.h - 76, 8, 24, 2, '#fffaf0', 3);
          AV.toonEllipse(ctx, cx, o.h - 82, 4, 7 + Math.sin(t * 12 + k) * 1.5, '#ffb02e', 2);
        }
        for (let k = -1; k <= 1; k++) {
          ctx.beginPath();
          ctx.moveTo(x + k * 26, o.h - 20);
          ctx.lineTo(x + k * 26 - 6, o.h - 6);
          ctx.lineTo(x + k * 26, o.h + 6);
          ctx.lineTo(x + k * 26 + 6, o.h - 6);
          ctx.closePath();
          AV.fillStroke(ctx, '#bfe6ff', 2);
        }
      } else {
        // nuage d'orage bas
        const n = Math.max(2, Math.round(o.w / 70));
        for (let k = 0; k < n; k++) {
          const xx = x - o.w / 2 + 35 + (k / Math.max(1, n - 1)) * (o.w - 70);
          AV.toonCircle(ctx, xx, o.h - 40, 46, '#4b3f6b', 4);
        }
        AV.toonRect(ctx, x - o.w / 2, -10, o.w, o.h - 30, 0, '#4b3f6b', 0);
        ctx.strokeStyle = C.ink;
        ctx.lineWidth = 4;
        ctx.beginPath();
        ctx.moveTo(x - o.w / 2, -10);
        ctx.lineTo(x - o.w / 2, o.h - 40);
        ctx.moveTo(x + o.w / 2, -10);
        ctx.lineTo(x + o.w / 2, o.h - 40);
        ctx.stroke();
        for (let k = 0; k < n; k++) {
          const xx = x - o.w / 2 + 35 + (k / Math.max(1, n - 1)) * (o.w - 70);
          AV.toonCircle(ctx, xx, o.h - 40, 42, '#4b3f6b', 0);
        }
        AV.shine(ctx, x - o.w / 4, o.h - 60, 20, 8, 0.15);
      }
    } else if (o.kind === 'fan') {
      const cols = theme === 'house' ? ['#cfd6de', '#9aa3ad'] : theme === 'roofs' ? ['#ffd23a', '#c9a227'] : ['#ff5f7e', '#ffd23a', '#7ec8ff', '#90be6d'];
      if (o.stand) {
        AV.toonRect(ctx, x - 7, o.y, 14, AV.GROUND - o.y + 4, 4, theme === 'garden' ? C.wood : '#4a4f58', 4);
      }
      const a0 = o.angle;
      for (let k = 0; k < 4; k++) {
        const a = a0 + (k * TAU) / 4;
        ctx.save();
        ctx.translate(x, o.y);
        ctx.rotate(a);
        ctx.beginPath();
        ctx.moveTo(0, -6);
        ctx.quadraticCurveTo(o.r * 0.6, -26, o.r, -10);
        ctx.lineTo(o.r, 8);
        ctx.quadraticCurveTo(o.r * 0.5, 10, 0, 6);
        ctx.closePath();
        AV.fillStroke(ctx, cols[k % cols.length], 4);
        ctx.restore();
      }
      AV.toonCircle(ctx, x, o.y, 14, '#4a4f58', 4);
      AV.shine(ctx, x - 4, o.y - 4, 5, 3, 0.6);
    } else if (o.kind === 'mine') {
      const y = o.y + Math.sin(t * 2 + o.seed) * 8;
      if (theme === 'garden') {
        // ruche, avec ses abeilles
        for (let k = 0; k < 4; k++) {
          AV.toonEllipse(ctx, x, y - 22 + k * 14, 26 - Math.abs(k - 1.5) * 4, 10, k % 2 ? '#f6b40e' : '#ffd54a', 3);
        }
        AV.toonCircle(ctx, x, y + 10, 6, C.ink, 0);
        for (let k = 0; k < 3; k++) {
          const a = t * 4 + k * 2.1 + o.seed;
          const bx = x + Math.cos(a) * 44, by = y + Math.sin(a * 1.3) * 34;
          AV.toonEllipse(ctx, bx, by, 7, 5, '#ffd23a', 2);
          ctx.fillStyle = C.ink;
          ctx.fillRect(bx - 1, by - 5, 3, 10);
          ctx.fillStyle = 'rgba(255,255,255,0.8)';
          ctx.beginPath();
          ctx.ellipse(bx - 2, by - 7, 4, 3, -0.4 + Math.sin(t * 40) * 0.4, 0, TAU);
          ctx.fill();
        }
      } else if (theme === 'house') {
        // pelote d'épingles en forme de tomate
        AV.toonCircle(ctx, x, y, 28, '#e63946', 4);
        ctx.strokeStyle = 'rgba(0,0,0,0.25)';
        ctx.lineWidth = 2;
        for (let k = -1; k <= 1; k++) {
          ctx.beginPath();
          ctx.ellipse(x, y, Math.abs(k) * 14 + 4, 27, 0, 0, TAU);
          ctx.stroke();
        }
        for (let k = 0; k < 8; k++) {
          const a = k * 0.8 + 0.3;
          const ex = x + Math.cos(a) * 42, ey = y + Math.sin(a) * 42;
          ctx.strokeStyle = '#cfd6de';
          ctx.lineWidth = 3;
          ctx.beginPath();
          ctx.moveTo(x + Math.cos(a) * 22, y + Math.sin(a) * 22);
          ctx.lineTo(ex, ey);
          ctx.stroke();
          AV.toonCircle(ctx, ex, ey, 4.5, ['#ffd23a', '#2f6fdb', '#ffffff'][k % 3], 2);
        }
        AV.toonEllipse(ctx, x, y - 26, 12, 6, '#3a8f33', 3);
      } else {
        // pelote piquante
        ctx.save();
        ctx.translate(x, y);
        ctx.rotate(t * 1.5 + o.seed);
        ctx.beginPath();
        for (let k = 0; k < 24; k++) {
          const a = (k / 24) * TAU, r = k % 2 ? 22 : 36;
          ctx.lineTo(Math.cos(a) * r, Math.sin(a) * r);
        }
        ctx.closePath();
        AV.fillStroke(ctx, C.catPurple, 4);
        ctx.restore();
        AV.toonCircle(ctx, x - 7, y - 3, 5, '#ffe066', 2);
        AV.toonCircle(ctx, x + 7, y - 3, 5, '#ffe066', 2);
      }
    } else if (o.kind === 'zap') {
      drawZap(ctx, o, theme, t);
    }
  };

  function drawZap(ctx, o, theme, t) {
    const x = o.x;
    const top = o.from === 'top';
    const y0 = top ? 0 : AV.GROUND - o.h;
    const y1 = top ? AV.GROUND : AV.GROUND;
    // la source : un arroseur, une bouilloire ou un nuage qui charge
    if (top) {
      const glow = o.state === 'warn' ? 0.5 + 0.5 * Math.sin(t * 40) : 0;
      AV.toonCircle(ctx, x - 50, 30, 46, glow > 0.5 ? '#8a7ad0' : '#4b3f6b', 4);
      AV.toonCircle(ctx, x + 30, 20, 56, glow > 0.5 ? '#8a7ad0' : '#4b3f6b', 4);
      AV.toonCircle(ctx, x + 80, 40, 36, glow > 0.5 ? '#8a7ad0' : '#4b3f6b', 4);
      AV.toonRect(ctx, x - 70, 30, 170, 40, 20, glow > 0.5 ? '#8a7ad0' : '#4b3f6b', 0);
    } else if (theme === 'house') {
      AV.toonRect(ctx, x - 34, AV.GROUND - 46, 68, 50, 16, '#cfd6de', 4);
      AV.toonRect(ctx, x - 8, AV.GROUND - 60, 16, 18, 4, '#4a4f58', 3);
      AV.toonRect(ctx, x + 30, AV.GROUND - 40, 26, 10, 4, '#4a4f58', 3);
    } else {
      AV.toonRect(ctx, x - 20, AV.GROUND - 24, 40, 28, 6, '#2f6fdb', 4);
      AV.toonCircle(ctx, x, AV.GROUND - 28, 9, '#4a4f58', 3);
    }
    if (o.state === 'warn') {
      ctx.save();
      ctx.globalAlpha = 0.25 + 0.2 * Math.sin(t * 30);
      ctx.fillStyle = '#ff3b3b';
      ctx.fillRect(x - o.w / 2, y0, o.w, y1 - y0);
      ctx.restore();
      ctx.save();
      ctx.setLineDash([12, 10]);
      ctx.strokeStyle = 'rgba(255,59,59,0.9)';
      ctx.lineWidth = 3;
      ctx.strokeRect(x - o.w / 2, y0, o.w, y1 - y0);
      ctx.restore();
    } else if (o.state === 'active') {
      if (top) {
        // éclair en zigzag
        ctx.beginPath();
        let yy = 60, xx = x;
        ctx.moveTo(xx, yy);
        let k = 0;
        while (yy < AV.GROUND) {
          yy += 50;
          xx = x + (hash(k + Math.floor(t * 20)) - 0.5) * o.w;
          ctx.lineTo(xx, Math.min(yy, AV.GROUND));
          k++;
        }
        ctx.lineJoin = 'miter';
        ctx.strokeStyle = C.ink;
        ctx.lineWidth = 16;
        ctx.stroke();
        ctx.strokeStyle = '#fff6a8';
        ctx.lineWidth = 9;
        ctx.stroke();
        ctx.strokeStyle = '#ffffff';
        ctx.lineWidth = 3;
        ctx.stroke();
        ctx.lineJoin = 'round';
      } else {
        // colonne d'eau ou de vapeur
        const steam = theme === 'house';
        for (let k = 0; k < 9; k++) {
          const ph = (t * 3 + k / 9) % 1;
          const yy = AV.GROUND - 30 - ph * (o.h - 30);
          const r = steam ? 22 + ph * 18 : 16 + Math.sin(k) * 4;
          ctx.globalAlpha = steam ? 0.85 - ph * 0.4 : 0.9;
          AV.toonCircle(ctx, x + Math.sin(t * 10 + k) * 6, yy, r, steam ? '#ffffff' : '#7ec8ff', 3);
        }
        ctx.globalAlpha = 1;
        AV.toonRect(ctx, x - o.w / 2 + 10, y0, o.w - 20, AV.GROUND - y0 - 20, 14, steam ? 'rgba(255,255,255,0.75)' : 'rgba(126,200,255,0.75)', 3);
      }
    }
  }

  // ======================================================================
  // L'Aspi Volant, avec Brutus dessus
  // ======================================================================
  D.player = function (ctx, p, t) {
    if (p.inv > 0 && !p.dead && Math.floor(t * 12) % 2) return;
    ctx.save();
    ctx.translate(p.x, p.y);
    ctx.rotate(p.tilt);
    if (p.dead) ctx.rotate(p.deadT * 8);
    const bulge = p.held ? 1.08 + Math.sin(t * 16) * 0.03 : 1;
    const suck = p.inhaling ? 1 : 0;

    // écharpe de Brutus qui flotte au vent
    ctx.beginPath();
    ctx.moveTo(-18, -62);
    for (let k = 1; k <= 6; k++) ctx.lineTo(-18 - k * 13, -64 + Math.sin(t * 14 - k) * (2 + k * 1.6));
    for (let k = 6; k >= 1; k--) ctx.lineTo(-18 - k * 13, -52 + Math.sin(t * 14 - k) * (2 + k * 1.6));
    ctx.lineTo(-14, -50);
    ctx.closePath();
    AV.fillStroke(ctx, C.red, 3.5);

    // turbine arrière
    AV.toonRect(ctx, -84, -12, 30, 30, 8, '#4a4f58', 4);
    AV.toonCircle(ctx, -86, 3, 24, '#8a93a0', 4);
    AV.toonCircle(ctx, -86, 3, 15, '#2a2f38', 3);
    ctx.save();
    ctx.translate(-86, 3);
    ctx.rotate(t * 30);
    ctx.strokeStyle = '#cfd6de';
    ctx.lineWidth = 4;
    for (let k = 0; k < 3; k++) {
      ctx.rotate(TAU / 3);
      ctx.beginPath();
      ctx.moveTo(0, 0);
      ctx.lineTo(13, 0);
      ctx.stroke();
    }
    ctx.restore();

    // tuyau (la trompe) : de l'avant du bidon jusqu'au suceur
    const wob = suck ? Math.sin(t * 40) * 2 : Math.sin(t * 4) * 3;
    const hx0 = 44, hy0 = 18, hx1 = 104, hy1 = 30 + wob;
    ctx.beginPath();
    ctx.moveTo(hx0, hy0);
    ctx.quadraticCurveTo(80, 64, hx1, hy1);
    ctx.lineCap = 'round';
    ctx.strokeStyle = C.ink;
    ctx.lineWidth = 22;
    ctx.stroke();
    ctx.strokeStyle = '#6b7380';
    ctx.lineWidth = 14;
    ctx.stroke();
    ctx.lineCap = 'butt';
    ctx.strokeStyle = 'rgba(0,0,0,0.35)';
    ctx.lineWidth = 2.5;
    for (let k = 1; k < 8; k++) {
      const s = k / 8;
      const bx = (1 - s) * (1 - s) * hx0 + 2 * (1 - s) * s * 80 + s * s * hx1;
      const by = (1 - s) * (1 - s) * hy0 + 2 * (1 - s) * s * 64 + s * s * hy1;
      ctx.beginPath();
      ctx.arc(bx, by, 7, 0, TAU);
      ctx.stroke();
    }
    // suceur évasé
    const fl = 1 + suck * 0.35 + (p.spitT > 0 ? p.spitT * 2 : 0);
    ctx.beginPath();
    ctx.moveTo(hx1 - 4, hy1 - 9);
    ctx.lineTo(hx1 + 26, hy1 - 16 * fl);
    ctx.lineTo(hx1 + 26, hy1 + 16 * fl);
    ctx.lineTo(hx1 - 4, hy1 + 9);
    ctx.closePath();
    AV.fillStroke(ctx, '#4a4f58', 4);
    AV.toonEllipse(ctx, hx1 + 26, hy1, 5, 15 * fl, suck ? '#120a1a' : '#2a2f38', 3);

    // roulettes (train d'atterrissage)
    AV.toonCircle(ctx, -34, 44, 9, '#2a2f38', 3);
    AV.toonCircle(ctx, 28, 44, 9, '#2a2f38', 3);

    // bidon de l'aspirateur
    ctx.save();
    ctx.scale(bulge, bulge);
    AV.toonEllipse(ctx, 0, 0, 66, 44, C.vacuumRed, 5);
    AV.toonRect(ctx, -60, 14, 120, 22, 11, '#4a4f58', 4);
    AV.shine(ctx, -26, -22, 22, 9, 0.5);
    // poche à poussière transparente : on voit ce qu'on a aspiré
    if (p.held) {
      AV.toonCircle(ctx, -14, -2, 26, 'rgba(255,255,255,0.35)', 3);
      ctx.save();
      ctx.beginPath();
      ctx.arc(-14, -2, 24, 0, TAU);
      ctx.clip();
      if (p.held.yarn) AV.yarnBall(ctx, -14 + Math.sin(t * 9) * 3, 0, 15, p.held.color, t * 3);
      else AV.sprite(ctx, IMG(p.held.img), -14 + Math.sin(t * 9) * 3, 2, 44, { rot: Math.sin(t * 7) * 0.4 });
      ctx.restore();
      AV.shine(ctx, -24, -14, 8, 4, 0.7);
    }
    // les yeux rouges de l'Aspi
    for (const [ex, ey] of [[30, -10], [50, -6]]) {
      AV.toonEllipse(ctx, ex, ey, 9, 11, '#ffffff', 3);
      AV.toonCircle(ctx, ex + 3, ey + 1, 5.5, '#ff2a2a', 0);
      AV.toonCircle(ctx, ex + 4, ey + 1, 2.5, C.ink, 0);
    }
    ctx.strokeStyle = C.ink;
    ctx.lineWidth = 4;
    ctx.lineCap = 'round';
    ctx.beginPath();
    ctx.moveTo(20, -24);
    ctx.lineTo(38, -18);
    ctx.moveTo(44, -20);
    ctx.lineTo(60, -16);
    ctx.stroke();
    ctx.lineCap = 'butt';
    ctx.restore();

    // poignée
    ctx.beginPath();
    ctx.moveTo(-34, -36);
    ctx.quadraticCurveTo(-14, -78, 18, -38);
    ctx.lineCap = 'round';
    ctx.strokeStyle = C.ink;
    ctx.lineWidth = 13;
    ctx.stroke();
    ctx.strokeStyle = '#8a93a0';
    ctx.lineWidth = 7;
    ctx.stroke();
    ctx.lineCap = 'butt';

    // Brutus à califourchon
    AV.toonEllipse(ctx, -14, -46, 19, 20, C.dogYellow, 4);
    AV.toonEllipse(ctx, 0, -38, 9, 7, C.dogYellow, 3);
    AV.sprite(ctx, IMG('dog-shades'), -10, -86, 86, { flip: true, rot: Math.sin(t * 3) * 0.05 + (p.hurtT > 0 ? -0.3 : 0) });
    AV.toonCircle(ctx, 6, -58, 7, C.dogYellow, 3);
    ctx.restore();
  };

  // Le cône d'aspiration devant le suceur
  D.inhaleCone = function (ctx, p, t, cone) {
    const nx = p.x + 130, ny = p.y + 30;
    ctx.save();
    ctx.globalAlpha = 0.18;
    ctx.fillStyle = '#ffffff';
    ctx.beginPath();
    ctx.moveTo(nx, ny - 14);
    ctx.lineTo(nx + cone.len, ny - cone.spread - 30);
    ctx.lineTo(nx + cone.len, ny + cone.spread + 30);
    ctx.lineTo(nx, ny + 14);
    ctx.closePath();
    ctx.fill();
    ctx.globalAlpha = 0.7;
    ctx.strokeStyle = '#ffffff';
    ctx.lineWidth = 3;
    ctx.lineCap = 'round';
    for (let k = 0; k < 10; k++) {
      const ph = 1 - ((t * 2.2 + k / 10) % 1);
      const lane = (hash(k) - 0.5) * 2;
      const x = nx + ph * cone.len;
      const y = ny + lane * (14 + ph * (cone.spread + 20));
      ctx.beginPath();
      ctx.moveTo(x, y);
      ctx.lineTo(x + 26 * ph + 6, y + lane * 10 * ph);
      ctx.stroke();
    }
    ctx.restore();
    ctx.lineCap = 'butt';
  };

  // ======================================================================
  // Chats
  // ======================================================================
  function catHead(ctx, e, size, o) {
    const img = e.flash > 0 && AV.FLASH[e.img] ? AV.FLASH[e.img] : IMG(e.img);
    AV.sprite(ctx, img, 0, 0, size, o);
  }

  D.enemy = function (ctx, e, t) {
    ctx.save();
    ctx.translate(e.x, e.y);
    const sq = e.flash > 0 ? 1 + e.flash * 0.6 : 1;
    if (e.pulled) {
      ctx.rotate(Math.sin(t * 30) * 0.25);
      ctx.scale(1.15 * e.scale, 0.85 * e.scale);
    } else if (e.scale !== 1) {
      ctx.scale(e.scale, e.scale);
    }
    switch (e.kind) {
      case 'balloon': {
        const cols = ['#ff5f7e', '#7ec8ff', '#ffd23a'];
        for (let k = 0; k < 3; k++) {
          const bx = (k - 1) * 26, by = -96 - (k === 1 ? 16 : 0) + Math.sin(t * 3 + k) * 3;
          ctx.strokeStyle = C.ink;
          ctx.lineWidth = 2;
          ctx.beginPath();
          ctx.moveTo(0, -30);
          ctx.lineTo(bx, by + 26);
          ctx.stroke();
          AV.toonEllipse(ctx, bx, by, 21, 26, cols[(k + e.seed) % 3], 3.5);
          AV.shine(ctx, bx - 7, by - 9, 6, 4, 0.7);
        }
        catHead(ctx, e, 74, { sx: sq, sy: 1 / sq });
        break;
      }
      case 'plane': {
        // avion en papier
        ctx.beginPath();
        ctx.moveTo(-70, 10);
        ctx.lineTo(46, 4);
        ctx.lineTo(-40, 34);
        ctx.closePath();
        AV.fillStroke(ctx, '#ffffff', 3.5);
        ctx.beginPath();
        ctx.moveTo(-70, 10);
        ctx.lineTo(46, 4);
        ctx.lineTo(-30, 18);
        ctx.closePath();
        AV.fillStroke(ctx, '#e3e8ef', 3);
        ctx.save();
        ctx.translate(-6, -16);
        catHead(ctx, e, 60, { sx: sq, sy: 1 / sq });
        ctx.restore();
        break;
      }
      case 'heli': {
        // bonnet à hélice
        ctx.save();
        ctx.translate(0, -40);
        AV.toonRect(ctx, -3, -14, 6, 14, 2, '#4a4f58', 2.5);
        const s = Math.cos(t * 30);
        AV.toonEllipse(ctx, 0, -16, 44 * Math.abs(s) + 6, 6, '#ffd23a', 3);
        ctx.restore();
        catHead(ctx, e, 74, { sx: sq, sy: 1 / sq });
        if (e.state === 'aim') {
          ctx.globalAlpha = 0.6 + 0.4 * Math.sin(t * 30);
          AV.text(ctx, '!', -48, -30, 34, '#ff3b3b');
          ctx.globalAlpha = 1;
        }
        break;
      }
      case 'shooter': {
        // coussin volant
        AV.toonEllipse(ctx, 0, 40, 54, 16, C.red, 4);
        AV.toonEllipse(ctx, 0, 34, 46, 10, '#e63946', 0);
        for (const s of [-1, 1]) AV.toonCircle(ctx, s * 52, 44, 7, C.gold, 3);
        catHead(ctx, e, 80, { sx: sq, sy: 1 / sq });
        if (e.windup > 0) AV.yarnBall(ctx, -40, 10, 16, e.color, t * 6);
        break;
      }
      case 'tank': {
        // Gros Matou dans sa caisse en carton à hélices
        for (const s of [-1, 1]) {
          ctx.save();
          ctx.translate(s * 62, -70);
          AV.toonRect(ctx, -3, 0, 6, 26, 2, '#4a4f58', 2.5);
          AV.toonEllipse(ctx, 0, 0, 40 * Math.abs(Math.cos(t * 26 + s)) + 6, 6, '#cfd6de', 3);
          ctx.restore();
        }
        AV.toonRect(ctx, -80, -50, 160, 110, 8, '#c9965a', 5);
        ctx.fillStyle = 'rgba(0,0,0,0.12)';
        ctx.fillRect(-76, 20, 152, 36);
        AV.toonRect(ctx, -80, -6, 160, 16, 2, '#e6c39a', 3);
        AV.text(ctx, 'FRAGILE', 0, 34, 20, '#d7263d', { lw: 3 });
        ctx.save();
        ctx.translate(0, -58);
        catHead(ctx, e, 96, { sx: sq, sy: 1 / sq });
        ctx.restore();
        if (e.windup > 0) AV.yarnBall(ctx, -84, -30, 18, e.color, t * 6);
        break;
      }
      case 'monocle':
        drawMonocleBoss(ctx, e, t, sq);
        break;
      case 'moustache':
        drawMoustacheBoss(ctx, e, t, sq);
        break;
      default:
    }
    ctx.restore();
    // trop lourd pour être aspiré
    if (e.resist > 0) {
      AV.text(ctx, 'TROP LOURD !', e.x, e.y - e.r - 30, 22, '#ffffff', { alpha: Math.min(1, e.resist * 3) });
    }
  };

  function drawMonocleBoss(ctx, e, t, sq) {
    // le fort en carton volant du Baron Monocle
    for (const s of [-1, 0, 1]) {
      ctx.save();
      ctx.translate(s * 90, -150);
      AV.toonRect(ctx, -4, 0, 8, 34, 2, '#4a4f58', 3);
      AV.toonEllipse(ctx, 0, 0, 56 * Math.abs(Math.cos(t * 24 + s)) + 6, 7, '#cfd6de', 3);
      ctx.restore();
    }
    AV.toonRect(ctx, -130, -116, 260, 200, 10, '#c9965a', 6);
    for (let k = 0; k < 5; k++) AV.toonRect(ctx, -130 + k * 56, -140, 36, 30, 4, '#c9965a', 5);
    AV.toonRect(ctx, -130, 30, 260, 18, 2, '#e6c39a', 4);
    AV.toonRect(ctx, -60, -84, 120, 104, 50, '#3a2a1a', 5);
    ctx.save();
    ctx.translate(0, -34);
    const img = e.flash > 0 && AV.FLASH[e.img] ? AV.FLASH[e.img] : IMG(e.img);
    AV.sprite(ctx, img, 0, 0, 120, { sx: sq, sy: 1 / sq });
    ctx.restore();
    // canons
    for (const s of [-1, 1]) {
      AV.toonRect(ctx, -170, s * 46 + 6, 60, 30, 10, '#4a4f58', 5);
      AV.toonCircle(ctx, -170, s * 46 + 21, 12, C.ink, 0);
    }
    AV.text(ctx, 'FORT MONOCLE', 0, 66, 22, '#d7263d', { lw: 4 });
  }

  function drawMoustacheBoss(ctx, e, t, sq) {
    // Duc Moustache dans son fauteuil volant sous une montgolfière
    ctx.strokeStyle = C.ink;
    ctx.lineWidth = 3;
    for (const s of [-1, 1]) {
      ctx.beginPath();
      ctx.moveTo(s * 70, -70);
      ctx.lineTo(s * 110, -190);
      ctx.stroke();
    }
    AV.toonEllipse(ctx, 0, -270, 150, 110, C.catPurple, 6);
    ctx.save();
    ctx.beginPath();
    ctx.ellipse(0, -270, 150, 110, 0, 0, TAU);
    ctx.clip();
    ctx.fillStyle = C.catDark;
    for (let k = -3; k <= 3; k += 2) ctx.fillRect(k * 40 - 14, -390, 28, 240);
    ctx.restore();
    ctx.strokeStyle = C.ink;
    ctx.lineWidth = 6;
    ctx.beginPath();
    ctx.ellipse(0, -270, 150, 110, 0, 0, TAU);
    ctx.stroke();
    // croissant de lune doré, l'emblème du Duc
    AV.toonCircle(ctx, 0, -280, 40, C.gold, 5);
    AV.toonCircle(ctx, 16, -290, 32, C.catPurple, 0);
    AV.shine(ctx, -60, -320, 30, 14, 0.25);
    // fauteuil
    AV.toonRect(ctx, -110, -60, 220, 150, 30, '#b0233a', 6);
    AV.toonRect(ctx, -96, 40, 192, 50, 16, '#d7263d', 5);
    AV.toonRect(ctx, -128, 10, 40, 90, 16, '#9e1b2a', 5);
    AV.toonRect(ctx, 88, 10, 40, 90, 16, '#9e1b2a', 5);
    for (const s of [-1, 1]) AV.toonRect(ctx, s * 80 - 6, 86, 12, 26, 4, C.gold, 3);
    const img = e.flash > 0 && AV.FLASH[e.img] ? AV.FLASH[e.img] : IMG(e.img);
    AV.sprite(ctx, img, 0, -20, 190, { sx: sq, sy: 1 / sq, flip: false });
    if (e.state === 'dashWarn') {
      ctx.globalAlpha = 0.6 + 0.4 * Math.sin(t * 30);
      AV.text(ctx, '!!', -150, -40, 60, '#ff3b3b');
      ctx.globalAlpha = 1;
    }
  }

  // ======================================================================
  // Projectiles, objets, particules
  // ======================================================================
  D.shot = function (ctx, s, t) {
    if (s.kind === 'kibble') {
      ctx.strokeStyle = 'rgba(255,230,180,0.5)';
      ctx.lineWidth = 6;
      ctx.lineCap = 'round';
      ctx.beginPath();
      ctx.moveTo(s.x - 30, s.y);
      ctx.lineTo(s.x - 8, s.y);
      ctx.stroke();
      ctx.lineCap = 'butt';
      AV.croquette(ctx, s.x, s.y, 10, t * 12 + s.seed);
    } else {
      // ce qu'on recrache, en tourbillonnant
      ctx.save();
      ctx.globalAlpha = 0.5;
      for (let k = 1; k <= 3; k++) AV.star(ctx, s.x - k * 34, s.y + Math.sin(t * 20 + k) * 10, 9 - k * 2, C.goldLight, t * 8);
      ctx.restore();
      if (s.yarn) AV.yarnBall(ctx, s.x, s.y, 22, s.color, t * 14);
      else AV.sprite(ctx, IMG(s.img), s.x, s.y, 74, { rot: t * 14 });
    }
  };

  D.bullet = function (ctx, b, t) {
    if (b.pulled) {
      ctx.save();
      ctx.globalAlpha = 0.9;
    }
    AV.yarnBall(ctx, b.x, b.y, b.r, b.color, t * 5 + b.seed);
    if (b.pulled) ctx.restore();
  };

  D.pickup = function (ctx, k, t) {
    const bob = Math.sin(t * 4 + k.seed) * 4;
    if (k.type === 'kib') {
      AV.croquette(ctx, k.x, k.y + bob, 12, k.seed + t * 1.5);
    } else if (k.type === 'bone') {
      ctx.save();
      ctx.globalAlpha = 0.35 + 0.15 * Math.sin(t * 5);
      AV.toonCircle(ctx, k.x, k.y + bob, 44, '#fff3b0', 0);
      ctx.restore();
      AV.bone(ctx, k.x, k.y + bob, 64, Math.sin(t * 2) * 0.3, C.gold);
      AV.star(ctx, k.x + 30 * Math.cos(t * 3), k.y + bob + 30 * Math.sin(t * 3), 6, '#ffffff', t * 4);
    } else if (k.type === 'heart') {
      AV.heart(ctx, k.x, k.y + bob, 46 + Math.sin(t * 8) * 3);
    } else if (k.type === 'finish') {
      // arche d'arrivée en damier
      for (const px of [k.x - 6, k.x + 6]) AV.toonRect(ctx, px - 8, 90, 16, AV.GROUND - 86, 4, '#fffaf0', 4);
      const bw = 300, bx = k.x - bw / 2, by = 60 + Math.sin(t * 3) * 4;
      AV.toonRect(ctx, bx, by, bw, 70, 10, '#ffffff', 5);
      ctx.save();
      AV.rr(ctx, bx, by, bw, 70, 10);
      ctx.clip();
      ctx.fillStyle = AV.C.ink;
      for (let i = 0; i < 20; i++) for (let j = 0; j < 5; j++) if ((i + j) % 2) ctx.fillRect(bx + i * 15, by + j * 15, 15, 15);
      ctx.restore();
      AV.toonRect(ctx, k.x - 120, by + 18, 240, 36, 18, C.red, 4);
      AV.text(ctx, 'ARRIVÉE', k.x, by + 38, 28, '#ffffff');
    } else if (k.type === 'cp') {
      // Coco le perroquet passe avec le drapeau du point de contrôle
      const y = 140 + Math.sin(t * 3) * 10;
      ctx.strokeStyle = C.ink;
      ctx.lineWidth = 5;
      ctx.beginPath();
      ctx.moveTo(k.x + 30, y + 10);
      ctx.lineTo(k.x + 30, y + 120);
      ctx.stroke();
      ctx.beginPath();
      ctx.moveTo(k.x + 30, y + 120);
      ctx.quadraticCurveTo(k.x + 70, y + 110 + Math.sin(t * 10) * 6, k.x + 100, y + 125);
      ctx.lineTo(k.x + 100, y + 165);
      ctx.quadraticCurveTo(k.x + 70, y + 150 + Math.sin(t * 10 + 1) * 6, k.x + 30, y + 160);
      ctx.closePath();
      AV.fillStroke(ctx, k.taken ? C.gold : '#ffffff', 4);
      AV.bone(ctx, k.x + 64, y + 140, 32, 0, k.taken ? '#fffaf0' : C.gold);
      AV.sprite(ctx, IMG('hero-coco'), k.x, y, 130, { flip: true });
    }
  };

  D.particle = function (ctx, q) {
    const a = clamp(q.life / q.max, 0, 1);
    ctx.globalAlpha = q.fade === false ? 1 : a;
    if (q.kind === 'star') AV.star(ctx, q.x, q.y, q.size, q.color, q.rot);
    else if (q.kind === 'text') AV.text(ctx, q.text, q.x, q.y, q.size, q.color);
    else if (q.kind === 'ring') {
      ctx.strokeStyle = q.color;
      ctx.lineWidth = 4 * a;
      ctx.beginPath();
      ctx.arc(q.x, q.y, q.size * (1.6 - a), 0, TAU);
      ctx.stroke();
    } else if (q.kind === 'kib') AV.croquette(ctx, q.x, q.y, q.size, q.rot);
    else if (q.kind === 'puff') AV.toonCircle(ctx, q.x, q.y, q.size * (1.4 - a * 0.4), q.color, 0);
    else {
      ctx.fillStyle = q.color;
      ctx.beginPath();
      ctx.arc(q.x, q.y, q.size * (0.4 + a * 0.6), 0, TAU);
      ctx.fill();
    }
    ctx.globalAlpha = 1;
  };

  // ======================================================================
  // HUD
  // ======================================================================
  D.hud = function (ctx, g, t) {
    const p = g.p;
    // vies
    AV.toonRect(ctx, 14, 12, 170, 56, 28, 'rgba(26,16,32,0.55)', 0);
    for (let k = 0; k < 3; k++) {
      const full = k < p.hp;
      AV.heart(ctx, 46 + k * 50, 42, full ? 40 + (k === p.hp - 1 ? Math.sin(t * 6) * 2 : 0) : 32, full ? C.red : '#5a4a60');
    }
    // croquettes
    AV.toonRect(ctx, 194, 12, 150, 56, 28, 'rgba(26,16,32,0.55)', 0);
    AV.croquette(ctx, 226, 40, 16, t);
    AV.text(ctx, String(g.kib), 254, 42, 32, g.kibPop > 0 ? C.goldLight : '#ffffff', { align: 'left' });
    // os dorés
    AV.toonRect(ctx, W - 214, 12, 200, 56, 28, 'rgba(26,16,32,0.55)', 0);
    for (let k = 0; k < g.L.boneTotal; k++) {
      AV.bone(ctx, W - 174 + k * 60, 40, 46, -0.3, g.bones.has(k) ? C.gold : '#5a4a60', 2.5);
    }
    // progression ou vie du boss
    if (g.boss && g.boss.entered) {
      const b = g.boss;
      AV.text(ctx, b.title, W / 2, 30, 24, '#ffffff');
      AV.toonRect(ctx, W / 2 - 240, 48, 480, 22, 11, '#2a1a30', 4);
      const k = clamp(b.hp / b.maxHp, 0, 1);
      if (k > 0) AV.toonRect(ctx, W / 2 - 236, 52, 472 * k, 14, 7, k > 0.5 ? C.catPurple : C.red, 0);
    } else {
      const x0 = W / 2 - 220, w = 440;
      AV.toonRect(ctx, x0, 32, w, 16, 8, 'rgba(26,16,32,0.55)', 3);
      const pr = clamp(g.dist / g.L.length, 0, 1);
      AV.toonRect(ctx, x0 + 3, 35, (w - 6) * pr, 10, 5, C.goldLight, 0);
      for (const cpx of g.cpMarks) {
        const mx = x0 + w * clamp(cpx / g.L.length, 0, 1);
        AV.toonRect(ctx, mx - 3, 26, 6, 28, 3, cpx <= g.dist ? C.gold : '#ffffff', 2.5);
      }
      AV.toonCircle(ctx, x0 + w * pr, 40, 13, C.vacuumRed, 3);
      AV.toonCircle(ctx, x0 + w * pr + 4, 37, 3, '#ffffff', 0);
    }
    // ce que l'Aspi a dans le ventre
    if (p.held && !p.dead) {
      const a = 0.7 + 0.3 * Math.sin(t * 8);
      AV.text(ctx, g.labels.SHOOT + ' : recracher !', p.x + 20, p.y - 136, 20, C.goldLight, { alpha: a });
    }
    // bulle de Coco
    if (g.tip && g.tipT > 0) {
      const a = Math.min(1, g.tipT * 2, (g.tipMax - g.tipT) * 4 + 0.001);
      ctx.save();
      ctx.globalAlpha = clamp(a, 0, 1);
      const tx = 130, ty = H - 120;
      ctx.font = '24px ' + AV.FONT;
      const tw = Math.min(860, ctx.measureText(g.tip).width + 50);
      AV.toonRect(ctx, tx, ty - 34, tw, 68, 20, '#fffaf0', 4);
      ctx.beginPath();
      ctx.moveTo(tx + 4, ty - 6);
      ctx.lineTo(tx - 18, ty + 6);
      ctx.lineTo(tx + 4, ty + 16);
      AV.fillStroke(ctx, '#fffaf0', 0);
      AV.text(ctx, g.tip, tx + 25, ty + 2, 24, C.ink, { align: 'left', lw: 0 });
      AV.sprite(ctx, IMG('hero-coco'), 66, H - 112, 140, { flip: true });
      ctx.restore();
    }
    // annonces au centre
    if (g.banner && g.bannerT > 0) {
      const k = g.bannerT;
      const s = k > g.bannerMax - 0.25 ? 1 + (k - (g.bannerMax - 0.25)) * 2 : 1;
      AV.text(ctx, g.banner, W / 2, 230, 64 * s, g.bannerColor || C.goldLight, { alpha: Math.min(1, k * 3) });
    }
  };
})(window.AV);
