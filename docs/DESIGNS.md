# Ajouter un design

## Depuis une image (aucun code)

1. Le graphiste travaille sur `projets/maillots/gabarit/` (PNG 4500 × 2700, ou SVG à l'échelle 1), en débordant de 5 à 7 mm,
   puis **masque les tracés du gabarit** avant d'exporter.
2. Exporter au format 5:3, 4500 × 2700 px, en WebP ou PNG. Déposer le fichier dans `projets/maillots/designs/`.
3. Dans `projets/maillots/textile.json` :

   ```json
   "designsImages": [
     { "id": "volcan", "nom": "Volcan", "image": "designs/volcan.webp", "vignette": "designs/vignette-volcan.webp",
       "texte": "#ffffff", "contour": "#1b1b45", "mise": { "nom": { "y": 20, "h": 3.6 } } }
   ]
   ```
   `vignette` : petite image du maillot vu de face, fond transparent (152 × 192 px). `texte` et `contour` : couleurs du nom et du numéro.
   `mise` (facultatif) déplace `club`, `nom`, `numDos` ou `numDevant` pour ce design : `y` et `h` en cm, `masque: true` pour retirer.
4. Augmenter `version` dans les deux `maillots.json`.

Les dix designs « Catalogue New Team » viennent des visuels du catalogue 2026 (page 52), repris à environ 10 px par cm : suffisant pour
une démonstration, insuffisant pour l'impression. Les remplacer par les fichiers d'origine de New Team.

Le logo New Team a été retiré de ces visuels. `logoMaison` dans `textile.json` le pose d'office sur tous les designs depuis
`logo-new-team.svg` ; le client peut le déplacer, le retirer ou le remettre. Supprimer `logoMaison` pour ne plus le proposer.

« Planches manga » est une création originale, sans personnage existant.

## Design recolorable (code)

Ajouter un objet dans `projets/maillots/designs.js`, puis son `id` dans `designs` de `textile.json`.
`dessiner(g, piece, c)` dessine en centimètres, origine au point d'encolure de la pièce.
Pièces : `devant`, `dos`, `mancheG`, `mancheD`, `bordG`, `bordD`, `col`.
Pour qu'un motif se raccorde sur les côtés : x = +23,8 du devant touche x = −23,8 du dos, à la même hauteur.

## Changer de patron

Remplacer ensemble `maillot.glb`, `patron.json`, `coutures.webp` et les gabarits : les quatre décrivent les mêmes pièces.
