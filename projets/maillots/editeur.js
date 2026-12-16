// Éditeur du configurateur New Team (adresse terminée par #reglages).
// - STYLES : apparence des quatre vignettes des points d'intérêt, enregistrée dans rendu.points.<groupe>.<clé>,
//   traduite en variables CSS --v-<groupe>-<clé> (theme.css), pour l'éditeur comme pour le client.
// - preparerEditeur : range le panneau du moteur en rubriques repliables et retire ce qui ne concerne pas un maillot.

const MARINE = '#10163f', ROUGE = '#c8102e', BLANC = '#ffffff';
const POLICES = {
  Montserrat: '"Montserrat", "Segoe UI", Arial, sans-serif', Anton: '"Anton", "Arial Narrow", Impact, sans-serif',
  'Bebas Neue': '"Maillot Bebas Neue", Impact, sans-serif', Teko: '"Maillot Teko", Impact, sans-serif', Graduate: '"Maillot Graduate", Georgia, serif',
  'Russo One': '"Maillot Russo One", Arial, sans-serif', Saira: '"Maillot Saira", Arial, sans-serif', Arial: 'Arial, sans-serif', Georgia: 'Georgia, serif',
};
// [clé, libellé, type, valeur de départ, min, max, pas] ; un texte seul = intertitre
export const STYLES = {
  pastille: { titre: 'Pastilles sur le maillot', aide: 'Les repères numérotés posés sur le maillot.', champs: [
    ['taille', 'Diamètre', 'px', 32, 16, 64, 1], ['coins', 'Arrondi (%)', '%', 50, 0, 50, 1],
    ['fond', 'Fond', 'couleur', ROUGE], ['texte', 'Numéro', 'couleur', BLANC], ['police', 'Police', 'police', 'Anton'], ['corps', 'Taille du numéro', 'px', 16, 8, 36, 0.5],
    ['bordure', 'Liseré', 'couleur', BLANC], ['trait', 'Épaisseur du liseré', 'px', 2.5, 0, 8, 0.5], ['contour', 'Contour', 'couleur', MARINE], ['traitContour', 'Épaisseur du contour', 'px', 2, 0, 8, 0.5],
    'Point ouvert', ['actifFond', 'Fond', 'couleur', MARINE], ['actifTexte', 'Numéro', 'couleur', BLANC], ['actifContour', 'Contour', 'couleur', ROUGE],
  ] },
  etiquette: { titre: 'Étiquettes à côté des pastilles', aide: 'Le titre du point, à côté de sa pastille. Sur téléphone, seule la barre du bas porte les noms.', champs: [
    ['affichage', 'Affichage', 'choix', 'survol', { survol: 'Au survol et point ouvert', toujours: 'Toujours', jamais: 'Jamais' }],
    ['fond', 'Fond', 'couleur', MARINE], ['texte', 'Texte', 'couleur', BLANC], ['police', 'Police', 'police', 'Montserrat'], ['corps', 'Taille du texte', 'px', 13.5, 8, 32, 0.5],
    ['bordure', 'Bordure', 'couleur', MARINE], ['trait', 'Épaisseur', 'px', 0, 0, 6, 0.5], ['coins', 'Arrondi', 'px', 6, 0, 30, 1], ['marge', 'Marge intérieure', 'px', 11, 2, 30, 1],
  ] },
  barre: { titre: 'Barre du bas', aide: 'La barre qui liste les points, sous le maillot.', champs: [
    ['affichage', 'Affichage', 'choix', 'oui', { oui: 'Visible', non: 'Masquée' }],
    ['fond', 'Fond de la barre', 'couleur', BLANC], ['coins', 'Arrondi', 'px', 12, 0, 40, 1],
    ['police', 'Police', 'police', 'Montserrat'], ['corps', 'Taille du texte', 'px', 14, 8, 30, 0.5],
    'Boutons', ['boutonFond', 'Fond', 'couleur', BLANC], ['boutonTexte', 'Texte', 'couleur', MARINE], ['boutonCoins', 'Arrondi', 'px', 8, 0, 30, 1],
    'Numéros', ['numFond', 'Fond', 'couleur', ROUGE], ['numTexte', 'Numéro', 'couleur', BLANC], ['numPolice', 'Police', 'police', 'Anton'], ['numTaille', 'Taille', 'px', 28, 14, 56, 1], ['numCoins', 'Arrondi', 'px', 6, 0, 28, 1],
    'Bouton du point ouvert', ['actifFond', 'Fond', 'couleur', MARINE], ['actifTexte', 'Texte', 'couleur', BLANC], ['actifNumFond', 'Fond du numéro', 'couleur', ROUGE], ['actifNumTexte', 'Numéro', 'couleur', BLANC],
  ] },
  fiche: { titre: 'Fiche de texte', aide: 'Le panneau qui s’ouvre avec le titre et le texte du point.', champs: [
    ['fond', 'Fond', 'couleur', BLANC], ['largeur', 'Largeur', 'px', 340, 220, 560, 5], ['coins', 'Arrondi', 'px', 14, 0, 40, 1],
    ['filet', 'Filet du haut', 'couleur', ROUGE], ['filetTrait', 'Épaisseur du filet', 'px', 5, 0, 16, 1],
    'Titre', ['titreTexte', 'Couleur', 'couleur', MARINE], ['titrePolice', 'Police', 'police', 'Anton'], ['titreCorps', 'Taille', 'px', 24, 10, 48, 0.5], ['titreCasse', 'Casse', 'choix', 'uppercase', { uppercase: 'Majuscules', none: 'Comme saisi' }],
    'Sous-titre', ['sousTexte', 'Couleur', 'couleur', '#5a5f7d'], ['sousPolice', 'Police', 'police', 'Montserrat'], ['sousCorps', 'Taille', 'px', 14, 8, 30, 0.5],
    'Texte', ['texte', 'Couleur', 'couleur', MARINE], ['police', 'Police', 'police', 'Montserrat'], ['corps', 'Taille', 'px', 15, 8, 30, 0.5], ['interligne', 'Interligne', 'nombre', 1.5, 1, 2.4, 0.05],
    'Compteur et boutons', ['numTexte', 'Compteur', 'couleur', ROUGE], ['boutons', 'Flèches et croix', 'couleur', MARINE],
  ] },
};

/** Complète rendu.points et pose les variables CSS ; suit chaque changement de l'éditeur. */
export function suivreStyles(rendu) {
  const racine = document.documentElement.style, duMoteur = rendu.surPoints;
  const poser = (v) => {
    for (const [g, { champs }] of Object.entries(STYLES)) {
      v[g] ??= {};
      for (const c of champs) {
        if (typeof c === 'string') continue;
        const [cle, , type, depart] = c, x = (v[g][cle] ??= depart);
        racine.setProperty(`--v-${g}-${cle}`, type === 'px' || type === '%' ? `${x}${type}` : type === 'police' ? POLICES[x] ?? POLICES.Montserrat : String(x));
      }
    }
    document.body.dataset.etiquettes = v.etiquette.affichage;
    document.body.dataset.barre = v.barre.affichage;
  };
  rendu.surPoints = (v) => { duMoteur?.(v); poser(rendu.etat.points ??= {}); };
  rendu.surPoints(rendu.etat.points ??= {});
}

const publiable = (config, rendu) => JSON.stringify({ rendu: rendu.exporter(), points: config.points ?? [], marque: config.marque ?? {}, vues: config.vues ?? {} });

export function preparerEditeur({ el, curseur, api, depart }) {
  const { config, rendu, activerPoint, etat } = api;
  const $ = (s) => el.querySelector(s);
  const bloc = (s) => $(s)?.closest('fieldset');
  const noeud = (html) => { const t = document.createElement('template'); t.innerHTML = html.trim(); return t.content.firstChild; };

  // ---- sans objet pour un maillot : masqué (le moteur garde ses liaisons)
  for (const n of [bloc('[data-k="sol.echelle"]'), bloc('[data-k="tissu.echelle"]'), bloc('[data-k="vigne.opacite"]'), $('#rg-mesures'), bloc('#rg-variantes'), $('#rg-cameras'),
    bloc('[data-raz-niveau]'), bloc('[data-k="points.fond"]'), $('#rg-defaut'), $('#rg-copier'), $('#rg-json'), $('h2 + .aide')]) if (n) n.style.display = 'none';
  for (const n of [$('[data-pt="etat"]')?.closest('label'), $('[data-pt="effets"]')?.closest('label'), $('#rg-pt-effets')]) if (n) n.style.display = 'none';
  $('h2').firstChild.textContent = 'Éditeur ';
  $('[data-pt="court"]').placeholder = 'Nom dans la barre du bas';
  bloc('#rg-telecharger').querySelector('.aide').textContent = 'Copie de secours de la configuration, au format JSON. Pour mettre le site à jour, utilisez « Publier » en haut du panneau.';
  $('#rg-config').textContent = 'Abandonner mon brouillon';
  $('#rg-publier-gh').textContent = 'Publier pour les clients';
  $('#rg-pub-aide').textContent = 'Publier met à jour la page client en 1 à 2 minutes. Le jeton GitHub reste dans ce navigateur ; il lui faut le droit « Contents : read and write » sur le dépôt ' + (config.publication?.depot ?? '') + '. Le lien d’invitation contient ce jeton : à envoyer en privé.';

  // ---- vignettes des points
  const champ = (g, [cle, nom, type, , a, b, pas]) => {
    const k = `points.${g}.${cle}`;
    if (type === 'couleur') return `<label class="ligne">${nom} <input type="color" data-k="${k}"></label>`;
    if (type === 'police' || type === 'choix') return `<label class="ligne">${nom} <select data-k="${k}">${Object.entries(type === 'choix' ? a : POLICES).map(([v, t]) => `<option value="${v}">${type === 'choix' ? t : v}</option>`).join('')}</select></label>`;
    return curseur(k, nom, a, b, pas);
  };
  const vignettes = Object.entries(STYLES).map(([g, s]) => noeud(`<fieldset data-vignette="${g}"><legend>${s.titre}</legend><p class="aide">${s.aide}</p>
    ${s.champs.map((c) => (typeof c === 'string' ? `<p class="sous-titre">${c}</p>` : champ(g, c))).join('')}
    <div class="boutons"><button type="button" data-charte="${g}">Revenir à la charte New Team</button></div></fieldset>`));

  // ---- rubriques repliables
  const CLE = 'newteam-editeur-rubriques';
  let ouvertes; try { ouvertes = new Set(JSON.parse(localStorage.getItem(CLE)) ?? ['points']); } catch { ouvertes = new Set(['points']); }
  const ouvrir = (f, oui) => {
    f.classList.toggle('nt-ferme', !oui); f.querySelector('.nt-tete').setAttribute('aria-expanded', String(oui));
    if (oui) ouvertes.add(f.dataset.rub); else ouvertes.delete(f.dataset.rub);
    try { localStorage.setItem(CLE, JSON.stringify([...ouvertes])); } catch { /* stockage indisponible */ }
  };
  const groupes = [
    ['Contenu', [['points', $('#rg-points'), 'Points d’intérêt'], ['marque', $('#rg-marque'), 'Logo et titre de la page']]],
    ['Apparence des points', vignettes.map((f) => [f.dataset.vignette, f, STYLES[f.dataset.vignette].titre])],
    ['Rendu du maillot', [['couleurs', bloc('[data-k="exposition"]'), 'Couleurs et exposition'], ['ambiance', bloc('[data-k="hdri.nom"]'), 'Fond et reflets'], ['lumieres', bloc('#rg-liste'), 'Lumières']]],
    ['Mise en ligne', [['publier', $('#rg-pub'), 'Jeton et lien client'], ['fichier', bloc('#rg-telecharger'), 'Copie de secours']]],
  ];
  for (const [titre, liste] of groupes) {
    el.append(noeud(`<p class="nt-groupe">${titre}</p>`));
    for (const [id, f, nom] of liste) {
      f.dataset.rub = id; f.classList.add('nt-rub');
      f.querySelector('legend').style.display = 'none';
      const t = noeud(`<button type="button" class="nt-tete">${nom}</button>`);
      t.addEventListener('click', () => ouvrir(f, f.classList.contains('nt-ferme')));
      f.prepend(t); el.append(f); ouvrir(f, ouvertes.has(id));
    }
  }

  // ---- état de publication, toujours visible
  const tete = noeud(`<div class="nt-etat"><p role="status"></p><div class="boutons"><button type="button" class="principal" id="nt-publier">Publier</button><button type="button" id="nt-client">Voir la page client</button></div></div>`);
  $('h2').after(tete); tete.append($('#rg-statut')); tete.after($('.histo'));
  let publie = depart, avant = '', premier = true;
  const majEtat = () => {
    const brouillon = publiable(config, rendu) !== publie;
    const t = `${brouillon}`;
    if (t === avant) return;
    avant = t; tete.classList.toggle('nt-brouillon', brouillon);
    tete.firstChild.textContent = brouillon ? 'Modifications non publiées : vous seul les voyez.' : premier ? 'À jour : identique à la version publiée.' : 'Publié. Page client à jour dans 1 à 2 minutes.';
    $('#nt-publier').disabled = !brouillon;
  };
  setInterval(majEtat, 700);
  $('#nt-publier').addEventListener('click', () => {
    if (!$('#rg-jeton').value.trim()) ouvrir($('#rg-pub'), true);
    $('#rg-publier-gh').click();
    if (!$('#rg-jeton').value.trim()) { $('#rg-jeton').scrollIntoView({ block: 'center' }); $('#rg-jeton').focus(); $('#rg-statut').textContent = 'Publication impossible sans jeton GitHub : collez-le ci-dessous, puis cliquez « Publier ».'; }
  });
  $('#nt-client').addEventListener('click', () => window.open(new URL('../../', import.meta.url).href, '_blank', 'noopener'));
  let envoi = null;
  $('#rg-publier-gh').addEventListener('click', () => { envoi = publiable(config, rendu); }, true);
  new MutationObserver(() => {
    if (envoi && $('#rg-statut').textContent.startsWith('Enregistré')) { publie = envoi; envoi = null; premier = false; avant = ''; $('#rg-statut').textContent = ''; majEtat(); }
    else if ($('#rg-statut').textContent.startsWith('Échec')) envoi = null;
  }).observe($('#rg-statut'), { childList: true, characterData: true, subtree: true });
  addEventListener('beforeunload', (e) => { if (envoi) e.preventDefault(); });   // publication en cours

  // ---- régler une vignette la montre ; retour à la charte
  el.addEventListener('input', (e) => {
    if (!/^points\.(fiche|etiquette|barre)\./.test(e.target.dataset?.k ?? e.target.closest('.couleur')?.querySelector('[data-k]')?.dataset.k ?? '')) return;
    if (!etat.point && config.points?.length) activerPoint(config.points[0].id);
  });
  el.addEventListener('click', async (e) => {
    const g = e.target.closest('[data-charte]')?.dataset.charte;
    if (!g) return;
    await rendu.appliquer({ points: { [g]: Object.fromEntries(STYLES[g].champs.filter(Array.isArray).map((c) => [c[0], c[3]])) } });
    dispatchEvent(new CustomEvent('visionneuse:rendu'));   // l'éditeur relit et enregistre le brouillon
  });
  return majEtat;
}
export { publiable };
