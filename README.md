# L'Aspi Volant · Chats contre Chiens

Shoot'em up horizontal à défilement automatique. Brutus enfourche l'Aspi Volant, un aspirateur
à turbine dont le tuyau sert de trompe : il tire des croquettes, **aspire** les chats légers et
leurs pelotes de laine, puis les **recrache** comme un gros projectile qui traverse les petits
ennemis et cogne fort sur les blindés et les boss.

## Lancer

Ouvrir `index.html` dans un navigateur (aucune installation). Si le navigateur bloque la police
en local, servir le dossier : `npx serve .` ou `python -m http.server`.

- `?debug` : tous les niveaux débloqués
- `?level=2` : lance directement un niveau

## Commandes

| Action | Clavier | Manette | Tactile |
|---|---|---|---|
| Voler | Flèches / ZQSD | Stick gauche, croix | Glisser sur la moitié gauche |
| Tirer | X (ou J, Espace) | A | TIRER |
| Aspirer (maintenu) | C (ou K, Maj) | B / gâchette gauche | ASPIRER |
| Recracher | X ou C | A ou B | TIRER |
| Pause / son | P ou Échap / M | Start | bouton II |

## Niveaux

1. **Le Jardin des Voisins** : apprentissage (voler, tirer, aspirer, recracher), arroseurs, ruches.
2. **Le Salon de Duc Moustache** : lustres, bibliothèques, ventilos, bouilloires, puis le
   **Baron Monocle** et son fort en carton volant.
3. **Les Toits sous l'Orage** : cheminées, antennes, éclairs, puis **Duc Moustache** dans son
   fauteuil-montgolfière (charge des griffes, couronnes de pelotes).

Chaque niveau : croquettes à ramasser (médaille bronze / argent / or selon le pourcentage),
3 os dorés cachés, points de contrôle tenus par Coco le perroquet, 3 cœurs.

## Technique

HTML + Canvas 2D + JavaScript sans dépendance. Sons et musiques générés avec Web Audio.

- `js/levels.js` : les niveaux, décrits avec un petit constructeur (`b.go()`, `b.kib()`, `b.foe()`, `b.ob()`…)
- `js/game.js` : logique (défilement, aspiration, ennemis, boss, collisions, points de contrôle)
- `js/draw.js` : décors en parallaxe, l'Aspi, les chats, le HUD
- `art/` : personnages Chats contre Chiens (copiés depuis Brutus Croquettes)

## Crédits

- Personnages : planches « Chats contre Chiens ».
- Police : Luckiest Guy, Astigmatic, licence Apache 2.0 (`fonts/LuckiestGuy-LICENSE.txt`).
