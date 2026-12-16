# Configurateur de maillots New Team

Le club crée son maillot en 3D dans le navigateur, de trois façons : choisir un design (catalogue New Team ou recolorable), importer le sien,
ou demander un design sur mesure. Base : moteur `visionneuse-3d` d'ANTEMIC, inchangé, plus un module textile.

## Mettre en ligne sur GitHub Pages

1. Sur GitHub, dans l'organisation `antemic3d`, créer un dépôt **public** nommé `newteam-configurateur`, vide (sans README).
2. Envoyer les fichiers, au choix :
   - **GitHub Desktop** : File > Add local repository, choisir ce dossier, accepter la création du dépôt, puis Publish.
   - **Ligne de commande**, depuis ce dossier :

     ```
     git init -b main
     git add .
     git commit -m "Configurateur de maillots New Team"
     git remote add origin https://github.com/antemic3d/newteam-configurateur.git
     git push -u origin main
     ```
3. Dépôt > Settings > Pages > Source : *Deploy from a branch*, branche `main`, dossier `/ (root)`, Save.
4. Attendre 1 à 2 minutes, puis ouvrir l'adresse client. Le maillot apparaît : c'est en ligne.

| Pour qui | Adresse |
| --- | --- |
| Client | https://antemic3d.github.io/newteam-configurateur/ |
| Équipe (éditeur de rendu) | https://antemic3d.github.io/newteam-configurateur/visionneuse/?projet=../projets/maillots-edition-f1ea18/maillots.json#reglages |
| Exemple d'intégration | https://antemic3d.github.io/newteam-configurateur/exemple-iframe.html |

Autre nom de dépôt : corriger `publication.depot` dans `projets/maillots-edition-f1ea18/maillots.json`, sinon l'éditeur publierait au mauvais endroit.
L'éditeur demande un jeton GitHub limité à ce dépôt (Contents : lecture et écriture).
Le lien d'édition n'est pas secret dans un dépôt public : c'est le jeton qui protège la publication.

**Ouvrir `index.html` par double-clic ne marche pas** (les navigateurs bloquent les modules en `file://`).
Pour essayer en local : `python -m http.server 8000` dans ce dossier, puis http://localhost:8000/.

## Raccorder l'envoi des demandes

À la livraison, `projets/maillots/textile.json` contient `"mode": "demo"` : le client peut télécharger son dossier, **rien n'est envoyé**,
et l'écran le dit. GitHub Pages ne peut pas recevoir de fichiers. Deux possibilités :

| `demande.mode` | Fonctionnement | À remplir |
| --- | --- | --- |
| `"email"` | Télécharge le ZIP et ouvre la messagerie du client, qui joint le fichier lui-même | `demande.email` |
| `"http"` | Envoi direct, demande enregistrée et signalée par e-mail (recommandé) | `demande.url`, voir `docs/DEMANDES.md` |

## Modifier le contenu

| Besoin | Fichier |
| --- | --- |
| Palette, polices, tailles, options, ordre des designs, envoi | `projets/maillots/textile.json` |
| Ajouter un design | `docs/DESIGNS.md` |
| Couleurs de l'interface | `projets/maillots/theme.css` |
| Lumières, logo, textes du bandeau | éditeur (`#reglages`) |

Après une modification du module, du thème ou de `textile.json`, augmenter `"version"` dans **les deux** `maillots.json`,
sinon un navigateur peut garder l'ancienne version.

## Intégrer dans un site

```html
<iframe src="https://antemic3d.github.io/newteam-configurateur/visionneuse/?projet=../projets/maillots/maillots.json&embed=1"
        title="Configurateur de maillot" allow="fullscreen" style="width:100%;height:82vh;min-height:640px;border:0"></iframe>
```

Messages acceptés par `postMessage` : `{type:'design', id}`, `{type:'couleurs', valeurs:[…]}`, `{type:'textes', valeurs:{club,nom,numero}}`,
`{type:'parcours', id:'liste'|'import'|'perso'}`. `{type:'points', valeur:true|false}` affiche ou masque les points d'intérêt. Messages émis : `textile` (à chaque changement) et `demande` (référence et statut).

## Limites connues

- **Patron provisoire**, déduit des visuels du catalogue. Le fichier `plan_provisoire.png` du dossier ne doit pas partir en impression.
- L'aperçu montre un seul modèle : manches courtes, col R. Les autres choix sont transmis en texte.
- Les couleurs à l'écran ne remplacent pas un nuancier d'impression.

## Contenu

```
visionneuse/                 moteur (copie de antemic3d/visionneuse-3d), ne pas modifier
projets/maillots/            module textile, maillot.glb, patron, gabarits, polices, configuration
projets/maillots-edition-f1ea18/    même projet, éditeur ouvert
serveur/                     réception des demandes (PHP), à déposer sur un hébergement
docs/                        designs, demandes, référence du moteur
```

Polices sous licence SIL OFL (`projets/maillots/fonts/licences/`) ; three.js sous licence MIT.

## Points d'intérêt
Créés dans l'éditeur (`#reglages`, rubrique « Points d'intérêt ») puis publiés. Pendant « Placer d'un clic », logos et textes ne se déplacent plus.
Côté client, le bouton repère (colonne de droite) les affiche ou les masque ; il n'apparaît que si le projet contient au moins un point.
`pointsVisibles` dans `projets/maillots/textile.json` fixe l'état au chargement (`true` : affichés). Apparence (pastilles, étiquettes, barre du bas, fiche) : éditeur, rubrique « Apparence des points » ; valeurs de départ dans `projets/maillots/editeur.js`, réglages publiés dans `rendu.points`.

## Éditeur : brouillon et publication
Toute modification reste dans le navigateur (brouillon) jusqu'au bouton « Publier », qui écrit les deux `maillots.json` sur GitHub. Il faut un jeton GitHub limité à ce dépôt, avec le droit « Contents : read and write ».
L'éditeur règle les points, le bandeau, l'apparence et l'éclairage. Design, textes et logos du panneau de gauche sont le choix de chaque visiteur : leurs valeurs de départ sont dans `textile.json`.

## Textes proposés par un design
`designsImages[].textes.club` préremplit le champ « Nom du club ou message » tant que le client n'a rien saisi. `motifTexte` compose un motif répété avec ce texte (design « Movember »).
