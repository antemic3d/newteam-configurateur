# Recevoir les demandes

`serveur/demande.php` reçoit chaque demande, l'enregistre et prévient par e-mail. Il faut un hébergement **PHP 8 ou plus en HTTPS**
(OVH, o2switch…). La page du configurateur peut rester sur GitHub Pages.

## Installer

1. Copier `demande-config.exemple.php` sous le nom `demande-config.php` et le remplir :
   `origines` (le site où tourne le configurateur), `destinataire`, `expediteur`, `dossier`.
2. Déposer `demande.php`, `demande-config.php` et `.user.ini` dans un dossier de l'hébergement, par exemple `/maillots/`.
3. Dans `projets/maillots/textile.json` :
   `"demande": { "mode": "http", "url": "https://www.exemple.fr/maillots/demande.php", … }`, puis augmenter `version` dans les deux `maillots.json`.
4. Envoyer une demande d'essai avec un logo.

## Vérifier

- L'écran affiche « Demande envoyée » et une référence `NT-…`.
- Un dossier du même nom existe sur le serveur, avec un ZIP et `demande.json`.
- L'e-mail arrive. Sinon, lire `.erreurs.log` dans le dossier des demandes et contrôler `expediteur` (adresse du même domaine).
- L'adresse `https://…/demandes/` répond « interdit ». Sous Nginx, `.htaccess` est ignoré : placer `dossier` hors du site.

| Message | Cause |
| --- | --- |
| site non autorisé | l'adresse du configurateur manque dans `origines` (sans barre finale) |
| dossier trop volumineux pour le serveur | limites PHP : `.user.ini` absent ou pas encore pris en compte (5 minutes environ) |
| trop de demandes | `max_par_heure` atteint pour cette adresse |

## Contenu du ZIP

`apercu_face.png`, `apercu_dos.png`, `plan_provisoire.png` (4500 × 2700, sans les coutures), `fichiers_client/` (originaux),
`recapitulatif.txt` et `demande.json`. Une demande sur mesure ne contient que les fichiers joints et le récapitulatif.

## Données personnelles

Les demandes contiennent des coordonnées. New Team doit fixer une durée de conservation, supprimer les dossiers ensuite,
et compléter `demande.confidentialite` avec un lien vers sa politique de confidentialité. Rien n'est supprimé automatiquement.
Les fichiers viennent d'inconnus : les ouvrir avec un antivirus à jour.
