// Chargement des dessins Chats contre Chiens (dossier art/).
(function (AV) {
  'use strict';

  AV.CATS = ['cat-bow', 'cat-glasses', 'cat-crown', 'cat-monocle', 'cat-headphones', 'cat-beanie', 'cat-scar', 'cat-moustache'];
  const NAMES = AV.CATS.concat(['dog-shades', 'hero-moustache', 'hero-coco', 'yarn']);

  AV.IMG = {};
  AV.FLASH = {}; // versions blanches des chats, pour le flash quand ils sont touchés

  AV.loadAssets = function () {
    const imgs = NAMES.map((n) => new Promise((resolve) => {
      const img = new Image();
      img.onload = () => {
        AV.IMG[n] = img;
        try { AV.FLASH[n] = AV.tinted(img, '#ffffff', 0.85); } catch (e) { /* page ouverte en file:// sur certains navigateurs */ }
        resolve();
      };
      img.onerror = () => resolve(); // un dessin manquant ne bloque pas le jeu
      img.src = 'art/' + n + '.png';
    }));
    const font = (document.fonts && document.fonts.load ? document.fonts.load('40px "Luckiest Guy"') : Promise.resolve()).catch(() => {});
    return Promise.all(imgs.concat([font]));
  };
})(window.AV);
