// Les 3 niveaux. Un niveau est une suite d'événements placés le long du parcours :
// le curseur avance avec b.go(distance) et chaque appel pose quelque chose à cet endroit.
(function (AV) {
  'use strict';

  const { W } = AV;
  AV.GROUND = 676; // haut de la bande de sol en bas de l'écran
  AV.LEVELS = [];

  function Builder(meta) {
    this.meta = meta;
    this.x = W + 120;
    this.events = [];
    this.n = 0;
  }
  const B = Builder.prototype;
  B.push = function (type, data, dx) {
    this.events.push(Object.assign({ id: this.n++, type, wx: this.x + (dx || 0) }, data));
    return this;
  };
  B.go = function (dx) { this.x += dx; return this; };

  // Croquettes : 'line', 'arc' (bosse), 'dip' (creux), 'wave', 'diag', 'col', 'ring'
  B.kib = function (shape, y, n, o) {
    o = o || {};
    const gap = o.gap || 46, dx0 = o.dx || 0;
    for (let i = 0; i < n; i++) {
      const k = n > 1 ? i / (n - 1) : 0;
      let x = i * gap, yy = y;
      if (shape === 'arc') yy = y - Math.sin(k * Math.PI) * (o.h || 110);
      else if (shape === 'dip') yy = y + Math.sin(k * Math.PI) * (o.h || 110);
      else if (shape === 'wave') yy = y + Math.sin(i * 0.75) * (o.amp || 80);
      else if (shape === 'diag') yy = y + i * (o.dy || 30);
      else if (shape === 'col') { x = 0; yy = y + i * gap; }
      else if (shape === 'ring') {
        const a = (i / n) * AV.TAU;
        x = Math.cos(a) * (o.r || 120);
        yy = y + Math.sin(a) * (o.r || 120);
      }
      this.push('kib', { y: yy }, dx0 + x);
    }
    return this;
  };
  B.bone = function (y, dx) { return this.push('bone', { y }, dx); };
  B.heart = function (y, dx) { return this.push('heart', { y }, dx); };
  B.foe = function (kind, y, o) { return this.push('foe', { kind, y, o: o || {} }, o && o.dx); };
  // plusieurs ennemis décalés : [[dx, y], ...]
  B.squad = function (kind, list, o) {
    list.forEach((p) => this.foe(kind, p[1], Object.assign({}, o || {}, { dx: p[0] })));
    return this;
  };
  B.ob = function (kind, o) { return this.push('ob', Object.assign({ kind }, o || {}), o && o.dx); };
  // passage entre un obstacle du haut et un du bas : ouverture de gapY à gapY + gapH
  B.gate = function (gapY, gapH, o) {
    o = o || {};
    this.ob('hang', { h: gapY, w: o.w || 70, dx: o.dx });
    this.ob('pole', { h: AV.GROUND - gapY - gapH, w: o.w || 70, dx: o.dx });
    return this;
  };
  B.tip = function (text) { return this.push('tip', { text }); };
  B.cp = function () { return this.push('cp', {}); };
  B.boss = function (kind) { return this.push('boss', { kind }); };
  B.finish = function () { return this.push('finish', {}); };

  AV.addLevel = function (meta, build) {
    const b = new Builder(meta);
    build(b);
    const L = Object.assign({}, meta, { events: b.events.sort((a, c) => a.wx - c.wx) });
    L.length = b.x;
    L.kibTotal = L.events.filter((e) => e.type === 'kib').length;
    L.boneTotal = L.events.filter((e) => e.type === 'bone').length;
    AV.LEVELS.push(L);
  };

  // ======================================================================
  // Niveau 1 : le jardin, pour apprendre à voler, tirer, aspirer et recracher
  // ======================================================================
  AV.addLevel({
    id: 1, name: 'Le Jardin des Voisins', theme: 'garden', music: 'garden', speed: 210,
    desc: 'Les chats de Duc Moustache ont envahi le jardin. Brutus enfourche l\'Aspi Volant !',
  }, (b) => {
    b.tip('{MOVE} : pilote l\'Aspi. Ramasse les croquettes !');
    b.go(100).kib('line', 360, 8);
    b.go(650).kib('arc', 470, 9, { h: 150 });
    b.go(750).ob('pole', { h: 210, w: 46 }).kib('arc', 400, 7, { h: 110, dx: -140 });
    b.go(650).ob('hang', { h: 230, w: 90 }).kib('line', 500, 6, { dx: -110 });
    b.go(600).ob('pole', { h: 260, w: 46 }).ob('hang', { h: 150, w: 90, dx: 330 }).kib('dip', 260, 9, { h: 120, dx: -40 });

    b.go(800).tip('{SHOOT} : tire des croquettes sur les chats !');
    b.go(250).foe('balloon', 300).go(280).foe('balloon', 470).go(260).foe('balloon', 230).go(260).foe('balloon', 520);
    b.go(450).kib('wave', 360, 12, { amp: 90 });
    b.go(750).squad('plane', [[0, 220], [110, 300], [220, 380]]);
    b.go(500).squad('plane', [[0, 520], [110, 440], [220, 360]]).kib('line', 220, 6, { dx: 100 });

    b.go(700).cp();
    b.go(250).tip('Maintiens {INHALE} pour aspirer un chat… puis {SHOOT} pour le recracher !');
    b.go(250).foe('balloon', 360).go(350).foe('balloon', 260).foe('balloon', 470, { dx: 120 });
    b.go(600).kib('arc', 420, 8, { h: 100 });
    b.go(500).tip('Le Gros Matou est blindé : recrache-lui un chat dessus !');
    b.go(150).foe('tank', 330).foe('balloon', 160, { dx: 200 }).foe('balloon', 560, { dx: 420 }).foe('balloon', 200, { dx: 900 });
    b.go(1100).kib('line', 600, 6);

    b.go(700).gate(210, 230).kib('col', 245, 4, { gap: 50 });
    b.go(480).gate(110, 230).kib('col', 145, 4, { gap: 50 });
    b.go(480).gate(330, 230).kib('col', 365, 4, { gap: 50 });
    // os doré n°1 : tout en haut, juste derrière la grosse branche
    b.go(600).ob('hang', { h: 190, w: 110 }).bone(85, 170).kib('diag', 300, 5, { dy: -30, dx: -240 });

    b.go(800).cp();
    b.go(250).tip('Les arroseurs ! Passe quand le jet s\'arrête.');
    b.go(250).ob('zap', { from: 'bottom', h: 470, period: 2.6, offset: 0 }).kib('line', 160, 3, { dx: -46 });
    b.go(420).ob('zap', { from: 'bottom', h: 470, period: 2.6, offset: 0.85 }).kib('line', 160, 3, { dx: -46 });
    b.go(420).ob('zap', { from: 'bottom', h: 470, period: 2.6, offset: 1.7 }).kib('line', 160, 3, { dx: -46 });
    b.go(650).squad('heli', [[0, 250], [260, 480]]);
    b.go(600).kib('ring', 360, 12, { r: 150 }).ob('fan', { y: 360, r: 85, speed: 1.6, stand: true });
    // os doré n°2 : au ras du sol, entre deux piquets
    b.go(700).ob('pole', { h: 120, w: 46 }).ob('hang', { h: 330, w: 90, dx: 160 }).bone(615, 160).ob('pole', { h: 120, w: 46, dx: 320 });
    b.go(750).foe('shooter', 300).kib('wave', 520, 8, { amp: 50 });
    b.go(500).ob('mine', { y: 220 }).ob('mine', { y: 500, dx: 260 }).kib('line', 360, 8);

    b.go(900).cp().heart(360, 200);
    b.go(450).squad('plane', [[0, 180], [100, 260], [200, 340], [300, 420], [400, 500]]);
    b.go(800).foe('tank', 420).foe('balloon', 200, { dx: 150 }).foe('heli', 560, { dx: 400 }).foe('balloon', 300, { dx: 750 });
    b.go(1000).kib('arc', 500, 10, { h: 200 });
    // os doré n°3 : au centre d'un cercle de ruches
    b.go(800).ob('mine', { y: 220 }).ob('mine', { y: 500 }).ob('mine', { y: 360, dx: -140 }).ob('mine', { y: 360, dx: 140 }).bone(360);
    b.go(650).squad('heli', [[0, 200], [200, 520], [400, 360]]);
    b.go(700).gate(250, 240).kib('col', 290, 4, { gap: 50 });
    b.go(450).ob('zap', { from: 'bottom', h: 400, period: 2.2, offset: 0.4 }).kib('arc', 300, 6, { h: 80, dx: -120 });
    b.go(700).kib('line', 360, 10);
    b.go(700).finish();
  });

  // ======================================================================
  // Niveau 2 : la maison, puis le Baron Monocle et son fort en carton
  // ======================================================================
  AV.addLevel({
    id: 2, name: 'Le Salon de Duc Moustache', theme: 'house', music: 'house', speed: 230,
    desc: 'Lustres, bibliothèques, ventilos… et le Baron Monocle qui garde la porte.',
  }, (b) => {
    b.tip('Le salon de Duc Moustache ! Attention aux lustres.');
    b.go(100).kib('line', 380, 8);
    b.go(600).ob('hang', { h: 260, w: 120 }).kib('dip', 330, 7, { h: 160, dx: -120 });
    b.go(500).ob('pole', { h: 300, w: 100 }).kib('arc', 330, 7, { h: 120, dx: -100 });
    b.go(600).squad('plane', [[0, 200], [120, 280], [240, 360], [360, 440]]);
    b.go(650).squad('heli', [[0, 260], [240, 470]]).kib('wave', 360, 10, { amp: 100, dx: 100 });
    b.go(800).ob('fan', { y: 330, r: 95, speed: 2, stand: true }).kib('arc', 240, 5, { h: 140, dx: -110 });
    b.go(500).ob('hang', { h: 200, w: 120 }).ob('pole', { h: 230, w: 100, dx: 260 }).kib('diag', 300, 8, { dy: 25, dx: -100 });

    b.go(900).cp();
    b.go(300).foe('shooter', 220).foe('shooter', 500, { dx: 200 }).tip('Les pelotes de laine s\'aspirent aussi : renvoie-les !');
    b.go(900).squad('balloon', [[0, 200], [180, 360], [360, 520]]);
    b.go(700).ob('mine', { y: 260 }).ob('mine', { y: 470, dx: 200 }).ob('mine', { y: 260, dx: 400 }).kib('wave', 360, 12, { amp: 90 });
    // os doré n°1 : sous le lustre, entre deux pelotes d'épingles
    b.go(800).ob('hang', { h: 300, w: 130 }).ob('mine', { y: 470, dx: 120 }).bone(620, 120).ob('mine', { y: 470, dx: 300 });
    b.go(800).foe('tank', 360).foe('balloon', 180, { dx: 200 }).foe('balloon', 540, { dx: 200 }).foe('heli', 300, { dx: 700 });
    b.go(1100).kib('line', 220, 8);

    b.go(700).cp();
    b.go(250).tip('La bouilloire siffle : passe quand la vapeur s\'arrête !');
    b.go(250).ob('zap', { from: 'bottom', h: 520, period: 2.4, offset: 0 }).kib('line', 120, 3, { dx: -46 });
    b.go(380).ob('zap', { from: 'bottom', h: 520, period: 2.4, offset: 0.8 }).kib('line', 120, 3, { dx: -46 });
    b.go(380).ob('zap', { from: 'bottom', h: 520, period: 2.4, offset: 1.6 }).kib('line', 120, 3, { dx: -46 });
    b.go(700).gate(160, 220, { w: 100 }).kib('col', 200, 4, { gap: 45 });
    b.go(420).gate(380, 220, { w: 100 }).kib('col', 420, 4, { gap: 45 });
    b.go(420).gate(240, 220, { w: 100 }).kib('col', 280, 4, { gap: 45 });
    // os doré n°2 : dans le ventilo double
    b.go(700).ob('fan', { y: 210, r: 90, speed: -2.2 }).ob('fan', { y: 520, r: 90, speed: 2.2 }).bone(365, 0);
    b.go(700).squad('plane', [[0, 520], [100, 440], [200, 360], [300, 280], [400, 200]]);
    b.go(700).foe('shooter', 360).squad('heli', [[300, 200], [500, 540]]);
    b.go(900).kib('ring', 360, 12, { r: 140 }).heart(360);

    b.go(800).cp();
    b.go(250).squad('balloon', [[0, 150], [150, 300], [300, 450], [450, 600]]);
    b.go(900).foe('tank', 260).foe('shooter', 520, { dx: 100 }).foe('balloon', 400, { dx: 500 });
    b.go(1000).ob('hang', { h: 230, w: 120 }).ob('pole', { h: 200, w: 100, dx: 280 }).ob('hang', { h: 230, w: 120, dx: 560 });
    // os doré n°3 : derrière la dernière bibliothèque, tout en haut
    b.go(700).ob('pole', { h: 480, w: 100 }).bone(120, 180).kib('col', 100, 3, { gap: 46, dx: -170 });
    b.go(700).kib('line', 360, 10);
    b.go(600).cp().heart(250, 200).heart(470, 200);
    b.go(700).boss('monocle');
  });

  // ======================================================================
  // Niveau 3 : les toits sous l'orage, puis Duc Moustache en personne
  // ======================================================================
  AV.addLevel({
    id: 3, name: 'Les Toits sous l\'Orage', theme: 'roofs', music: 'roofs', speed: 250,
    desc: 'Cheminées, antennes, éclairs… Duc Moustache s\'enfuit par les toits !',
  }, (b) => {
    b.tip('L\'orage gronde : un nuage qui clignote va lancer un éclair !');
    b.go(100).kib('line', 360, 8);
    b.go(600).ob('pole', { h: 220, w: 90 }).kib('arc', 400, 7, { h: 120, dx: -120 });
    b.go(500).ob('zap', { from: 'top', period: 2.6, offset: 0.2 }).kib('line', 360, 3, { dx: -46 });
    b.go(500).ob('pole', { h: 380, w: 18 }).ob('hang', { h: 180, w: 200, dx: 300 }).kib('dip', 300, 8, { h: 140, dx: -60 });
    b.go(700).squad('heli', [[0, 200], [160, 360], [320, 520]]);
    b.go(700).squad('plane', [[0, 180], [90, 260], [180, 340], [270, 420], [360, 500], [450, 580]]);
    b.go(800).ob('zap', { from: 'top', period: 2.2, offset: 0 }).ob('zap', { from: 'top', period: 2.2, offset: 1.1, dx: 380 }).kib('wave', 360, 12, { amp: 120 });

    b.go(900).cp();
    b.go(300).foe('tank', 300).foe('shooter', 540, { dx: 150 }).foe('balloon', 180, { dx: 400 }).foe('balloon', 560, { dx: 650 });
    b.go(1100).gate(200, 210, { w: 90 }).kib('col', 235, 4, { gap: 46 });
    b.go(400).gate(330, 210, { w: 90 }).kib('col', 365, 4, { gap: 46 });
    b.go(400).gate(150, 210, { w: 90 }).kib('col', 185, 4, { gap: 46 });
    // os doré n°1 : coincé entre l'antenne et le nuage
    b.go(600).ob('hang', { h: 190, w: 220 }).ob('pole', { h: 360, w: 18, dx: 200 }).bone(262, 120);
    b.go(700).ob('mine', { y: 250 }).ob('mine', { y: 480, dx: 180 }).ob('mine', { y: 300, dx: 380 }).ob('mine', { y: 540, dx: 560 }).kib('wave', 380, 14, { amp: 110 });

    b.go(1100).cp();
    b.go(250).squad('shooter', [[0, 200], [250, 520]]).squad('heli', [[500, 360], [700, 220]]);
    b.go(1200).ob('fan', { y: 360, r: 100, speed: 2.4, stand: true }).kib('ring', 360, 14, { r: 160 });
    b.go(700).ob('zap', { from: 'top', period: 1.8, offset: 0 }).ob('zap', { from: 'top', period: 1.8, offset: 0.6, dx: 330 }).ob('zap', { from: 'top', period: 1.8, offset: 1.2, dx: 660 });
    b.kib('line', 330, 16, { gap: 46, dx: -40 });
    // os doré n°2 : derrière la grosse cheminée, au ras des tuiles
    b.go(1100).ob('pole', { h: 300, w: 110 }).ob('hang', { h: 330, w: 200, dx: 260 }).bone(630, 240);
    b.go(800).foe('tank', 420).foe('tank', 220, { dx: 500 }).squad('balloon', [[200, 150], [400, 580], [700, 360]]);
    b.go(1300).kib('arc', 520, 10, { h: 220 }).heart(300, 230);

    b.go(800).cp();
    b.go(250).squad('plane', [[0, 560], [100, 480], [200, 400], [300, 320], [400, 240], [500, 160]]);
    b.go(800).squad('heli', [[0, 180], [150, 540], [300, 360]]).foe('shooter', 360, { dx: 500 });
    // os doré n°3 : au milieu d'un couloir d'éclairs et de pelotes piquantes
    b.go(1000).ob('zap', { from: 'top', period: 2, offset: 0.5 }).ob('mine', { y: 200, dx: 220 }).ob('mine', { y: 520, dx: 220 }).bone(360, 220)
      .ob('zap', { from: 'top', period: 2, offset: 0.3, dx: 440 });
    b.go(900).kib('line', 360, 10);
    b.go(600).cp().heart(250, 200).heart(470, 200);
    b.go(700).boss('moustache');
  });
})(window.AV);
