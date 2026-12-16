<?php
// Copier ce fichier sous le nom demande-config.php, puis le remplir. Ne jamais le publier sur GitHub (il est dans .gitignore).
return [
  // Sites autorisés à envoyer une demande : protocole et domaine, sans chemin ni barre finale.
  'origines' => ['https://antemic3d.github.io'],
  // Adresse qui reçoit l'avis de nouvelle demande.
  'destinataire' => '',
  // Expéditeur : une adresse du domaine de l'hébergement, sinon l'e-mail part souvent en indésirable.
  'expediteur' => '',
  // Dossier d'enregistrement. Idéalement hors du dossier web, par exemple '/home/compte/demandes-maillots'.
  'dossier' => __DIR__ . '/demandes',
  'taille_max_mo' => 60,
  'max_par_heure' => 10,
];
