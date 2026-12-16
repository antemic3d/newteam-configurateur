<?php
// Réception des demandes du configurateur textile (ANTEMIC).
// À déposer sur un hébergement PHP 8+ avec demande-config.php. La page du configurateur peut rester sur GitHub Pages :
// les sites autorisés à envoyer sont listés dans la configuration (CORS).
// Chaque demande est enregistrée dans un dossier (ZIP + JSON) puis signalée par e-mail. Aucun fichier du client n'est exécuté ni publié.
declare(strict_types=1);

header('Content-Type: application/json; charset=utf-8');
header('Cache-Control: no-store');
header('X-Content-Type-Options: nosniff');

function repondre(int $code, array $corps): void {
  http_response_code($code);
  echo json_encode($corps, JSON_UNESCAPED_UNICODE | JSON_UNESCAPED_SLASHES);
  exit;
}
function champ(array $t, string $cle, int $max): string {
  $v = $t[$cle] ?? '';
  if (!is_scalar($v)) return '';
  $v = preg_replace('/[^\P{C}\n\t]/u', '', (string) $v) ?? '';   // sans caractères de contrôle
  return trim(mb_substr($v, 0, $max));
}

$fichierConfig = __DIR__ . '/demande-config.php';
if (!is_file($fichierConfig)) repondre(500, ['erreur' => 'service non configuré']);
$conf = require $fichierConfig;

// Origine : seuls les sites listés peuvent envoyer une demande.
$origine = $_SERVER['HTTP_ORIGIN'] ?? '';
if (!in_array($origine, $conf['origines'] ?? [], true)) repondre(403, ['erreur' => 'site non autorisé']);
header("Access-Control-Allow-Origin: $origine");
header('Vary: Origin');
$methode = $_SERVER['REQUEST_METHOD'] ?? '';
if ($methode === 'OPTIONS') { header('Access-Control-Allow-Methods: POST'); http_response_code(204); exit; }
if ($methode !== 'POST') repondre(405, ['erreur' => 'méthode non autorisée']);

$maxOctets = (int) ($conf['taille_max_mo'] ?? 60) * 1048576;
// PHP vide $_POST quand l'envoi dépasse post_max_size : on le dit clairement.
if (!$_POST && (int) ($_SERVER['CONTENT_LENGTH'] ?? 0) > 0) repondre(413, ['erreur' => 'dossier trop volumineux pour le serveur']);
if (trim((string) ($_POST['site_web'] ?? '')) !== '') repondre(200, ['ok' => true]);   // piège à robots : rien n'est enregistré

$brut = (string) ($_POST['demande'] ?? '');
$d = strlen($brut) <= 200000 ? json_decode($brut, true) : null;
if (!is_array($d) || !is_array($d['contact'] ?? null)) repondre(400, ['erreur' => 'demande illisible']);
$ref = (string) ($d['reference'] ?? '');
if (!preg_match('/^NT-\d{6}-[A-Z2-9]{4}$/', $ref)) repondre(400, ['erreur' => 'référence invalide']);
$nom = champ($d['contact'], 'nom', 80);
$email = champ($d['contact'], 'email', 120);
if ($nom === '' || !filter_var($email, FILTER_VALIDATE_EMAIL)) repondre(400, ['erreur' => 'nom ou adresse e-mail invalide']);

$f = $_FILES['dossier'] ?? null;
if (!$f || is_array($f['error']) || $f['error'] !== UPLOAD_ERR_OK) {
  $gros = $f && in_array($f['error'], [UPLOAD_ERR_INI_SIZE, UPLOAD_ERR_FORM_SIZE], true);
  repondre($gros ? 413 : 400, ['erreur' => $gros ? 'dossier trop volumineux pour le serveur' : 'dossier absent']);
}
if ($f['size'] > $maxOctets) repondre(413, ['erreur' => 'dossier trop volumineux']);
if (file_get_contents($f['tmp_name'], false, null, 0, 4) !== "PK\x03\x04") repondre(400, ['erreur' => 'dossier invalide']);

// Stockage : de préférence hors du dossier web. Un .htaccess bloque l'accès si ce n'est pas le cas (Apache).
$base = rtrim((string) ($conf['dossier'] ?? (__DIR__ . '/demandes')), '/');
if (!is_dir($base) && !@mkdir($base, 0750, true)) repondre(500, ['erreur' => 'stockage indisponible']);
if (!is_file("$base/.htaccess")) @file_put_contents("$base/.htaccess", "Require all denied\n");

// Limite d'envois par adresse et par heure. L'adresse n'est gardée que sous forme d'empreinte.
$cle = substr(hash('sha256', ($_SERVER['REMOTE_ADDR'] ?? '') . '|' . __FILE__), 0, 24);
$journal = fopen("$base/.limites.json", 'c+');
if (!$journal) repondre(500, ['erreur' => 'stockage indisponible']);
flock($journal, LOCK_EX);
$t = json_decode(stream_get_contents($journal) ?: '[]', true) ?: [];
foreach ($t as $k => $l) { $t[$k] = array_values(array_filter($l, fn($x) => $x > time() - 3600)); if (!$t[$k]) unset($t[$k]); }
$bloque = count($t[$cle] ?? []) >= (int) ($conf['max_par_heure'] ?? 10);
if (!$bloque) $t[$cle][] = time();
ftruncate($journal, 0); rewind($journal); fwrite($journal, json_encode($t)); flock($journal, LOCK_UN); fclose($journal);
if ($bloque) repondre(429, ['erreur' => 'trop de demandes, réessayez plus tard']);

// Une même référence renvoyée (nouvel essai après une coupure) ne crée pas de doublon.
$dossier = "$base/$ref";
if (is_file("$dossier/demande.json")) repondre(200, ['ok' => true, 'reference' => $ref]);
if (!is_dir($dossier) && !@mkdir($dossier, 0750)) repondre(500, ['erreur' => 'stockage indisponible']);
if (!move_uploaded_file($f['tmp_name'], "$dossier/$ref.zip")) repondre(500, ['erreur' => 'enregistrement impossible']);
unset($d['piege']);
if (file_put_contents("$dossier/demande.json", json_encode($d, JSON_UNESCAPED_UNICODE | JSON_PRETTY_PRINT), LOCK_EX) === false) repondre(500, ['erreur' => 'enregistrement impossible']);

// Signalement par e-mail. La demande est déjà enregistrée : un échec d'envoi est noté, pas renvoyé au client.
$dest = (string) ($conf['destinataire'] ?? '');
if ($dest !== '') {
  $l = ["Demande $ref", '', 'Type : ' . champ($d, 'typeLibelle', 60), 'Design : ' . champ($d, 'design', 160),
    'Quantité : ' . (int) ($d['total'] ?? 0), '', "Contact : $nom", 'Club : ' . champ($d['contact'], 'club', 80), "E-mail : $email",
    'Téléphone : ' . champ($d['contact'], 'telephone', 30), '', champ($d, 'brief', 3000), champ($d['contact'], 'message', 2000), '',
    "Dossier complet sur le serveur : $ref/$ref.zip"];
  $entetes = ['From' => (string) ($conf['expediteur'] ?? $dest), 'Reply-To' => $email, 'Content-Type' => 'text/plain; charset=utf-8'];
  $sujet = '=?UTF-8?B?' . base64_encode("Nouvelle demande de maillots $ref") . '?=';
  if (!@mail($dest, $sujet, implode("\n", $l), $entetes)) @file_put_contents("$base/.erreurs.log", date('c') . " e-mail non envoyé pour $ref\n", FILE_APPEND);
}
repondre(200, ['ok' => true, 'reference' => $ref]);
