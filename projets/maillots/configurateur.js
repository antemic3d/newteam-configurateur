// Configurateur textile (module du moteur « visionneuse-3d », chargé par config.module).
// Trois parcours : choisir un design de la liste, importer le sien, demander un design sur mesure.
// Principe : les UV du maillot sont le patron à plat (150 × 90 cm). Tout est dessiné sur un plan 2D
// (fond, design, textes, logos, calque de coutures) posé comme texture sur « Tissu_exterieur ».
// Réglages : textile.json (chemins relatifs à ce dossier). Aspect : theme.css. Designs : designs.js.
//
// API iframe (postMessage) — reçoit { type:'design', id } · { type:'couleurs', valeurs:[c1,c2,c3] } ·
//   { type:'points', valeur:true|false } · { type:'textes', valeurs:{ club, nom, numero } } · { type:'parcours', id:'liste'|'import'|'perso' } ;
//   émet { source:'visionneuse', type:'textile', … } à chaque changement et { …, type:'demande', reference, statut }.

const ici = new URL(import.meta.url);
const rel = (p) => new URL(p, ici).href;
const avecVersion = (p) => rel(p + ici.search);
const { DESIGNS } = await import(avecVersion('./designs.js'));
const { suivreStyles, preparerEditeur, publiable } = await import(avecVersion('./editeur.js'));
const { reference, recapitulatif, construireZip, telecharger, envoyer } = await import(avecVersion('./dossier.js'));

const IMPRIMABLES = ['devant', 'dos', 'mancheG', 'mancheD'];
const LIBELLE_PIECE = { devant: 'devant', dos: 'dos', mancheG: 'manche gauche', mancheD: 'manche droite' };
const EMPLACEMENTS = {
  coeur: { libelle: 'Poitrine gauche (cœur)', piece: 'devant', x: 9, y: 19, l: 7, vue: 'face' },
  droite: { libelle: 'Poitrine droite', piece: 'devant', x: -9, y: 19, l: 7, vue: 'face' },
  ventre: { libelle: 'Devant, centre', piece: 'devant', x: 0, y: 42, l: 24, vue: 'face' },
  basDos: { libelle: 'Bas du dos', piece: 'dos', x: 0, y: 60, l: 22, vue: 'dos' },
  mancheG: { libelle: 'Manche gauche', piece: 'mancheG', x: 0, y: 11, l: 7, vue: 'mancheG' },
  mancheD: { libelle: 'Manche droite', piece: 'mancheD', x: 0, y: 11, l: 7, vue: 'mancheD' },
};
const ROLES = ['Principale', 'Secondaire', 'Accent', 'Textes', 'Contour'];
const IMAGES = ['image/png', 'image/jpeg', 'image/webp', 'image/svg+xml'];
const ICO = {
  plus: '<path d="M12 5v14M5 12h14"/>', croix: '<path d="M6 6l12 12M18 6 6 18"/>', charger: '<path d="M12 16V5M7.5 9 12 4.5 16.5 9"/><path d="M5 15v4h14v-4"/>',
  fleche: '<path d="M5 12h14M13 6l6 6-6 6"/>', bas: '<path d="M12 5v11M7.5 12 12 16.5 16.5 12"/><path d="M5 19h14"/>',
};
const ico = (n) => `<svg viewBox="0 0 24 24" aria-hidden="true">${ICO[n]}</svg>`;
const clamp = (x, a, b) => Math.min(b, Math.max(a, x));
const canevas = (w, h) => Object.assign(document.createElement('canvas'), { width: w, height: h });
const versBlob = (c, type = 'image/png', q) => new Promise((ok, ko) => c.toBlob((b) => (b ? ok(b) : ko(new Error('image non générée'))), type, q));

async function json(p) {
  const r = await fetch(avecVersion(p), { cache: 'no-cache' });
  if (!r.ok) throw new Error(`${p} : ${r.status}`);
  return r.json();
}
async function image(src) { const i = new Image(); i.decoding = 'async'; i.src = src; await i.decode(); return i; }

// Image choisie par le client → canevas (4096 px au plus). L'original est conservé pour le dossier.
async function lireImage(fichier, maxMo) {
  if (!IMAGES.includes(fichier.type)) throw new Error('Format non pris en charge pour l’aperçu. Utilisez un fichier PNG, JPG, WebP ou SVG.');
  if (fichier.size > maxMo * 1048576) throw new Error(`Fichier trop lourd : ${maxMo} Mo au maximum.`);
  let src, w, h;
  try {
    if (fichier.type === 'image/svg+xml') {
      const url = URL.createObjectURL(fichier);
      try { src = await image(url); } finally { setTimeout(() => URL.revokeObjectURL(url), 5000); }
      w = src.naturalWidth || 1000; h = src.naturalHeight || 1000;
      const k = 2400 / Math.max(w, h); w *= k; h *= k;          // vectoriel : rendu net quelle que soit sa taille déclarée
    } else { src = await createImageBitmap(fichier); w = src.width; h = src.height; }
  } catch { throw new Error('Cette image est illisible. Essayez de l’enregistrer de nouveau en PNG.'); }
  const vectoriel = fichier.type === 'image/svg+xml';
  const k = Math.min(1, 4096 / Math.max(w, h));
  const c = canevas(Math.max(1, Math.round(w * k)), Math.max(1, Math.round(h * k)));
  c.getContext('2d').drawImage(src, 0, 0, c.width, c.height);
  return { img: c, l: w, h, vectoriel, fichier };
}
// Fond blanc d'un logo : effacé depuis les bords seulement, le blanc intérieur est gardé
function sansFondBlanc(source) {
  const k = Math.min(1, 1600 / Math.max(source.width, source.height));
  const c = canevas(Math.max(1, Math.round(source.width * k)), Math.max(1, Math.round(source.height * k)));
  const g = c.getContext('2d', { willReadFrequently: true });
  g.drawImage(source, 0, 0, c.width, c.height);
  const d = g.getImageData(0, 0, c.width, c.height), a = d.data, w = c.width, h = c.height;
  const vu = new Uint8Array(w * h), pile = [];
  const clair = (i) => a[i * 4 + 3] < 8 || Math.min(a[i * 4], a[i * 4 + 1], a[i * 4 + 2]) > 232;
  const voir = (i) => { if (!vu[i] && clair(i)) { vu[i] = 1; pile.push(i); } };
  for (let x = 0; x < w; x++) { voir(x); voir((h - 1) * w + x); }
  for (let y = 0; y < h; y++) { voir(y * w); voir(y * w + w - 1); }
  while (pile.length) {
    const i = pile.pop(), x = i % w;
    a[i * 4 + 3] = 0;
    if (x > 0) voir(i - 1); if (x < w - 1) voir(i + 1); if (i >= w) voir(i - w); if (i < w * (h - 1)) voir(i + w);
  }
  g.putImageData(d, 0, 0);
  return c;
}

export async function demarrer(api) {
  const { THREE, stage, renderer, rendu, camera, canvas, parNom, allerVue, surImage } = api;
  const T = await json('./textile.json');
  const [patron, coutures] = await Promise.all([json(T.patron), image(avecVersion(T.coutures))]);
  await Promise.all(T.polices.map(async (p) => {
    try { document.fonts.add(await new FontFace(`Maillot ${p.nom}`, `url(${rel(p.fichier)})`).load()); }
    catch { console.warn('[textile] police absente', p.fichier); }
  }));

  // ------------------------------------------------------------------ designs
  const designs = new Map();
  for (const id of T.designs) { const d = DESIGNS.find((x) => x.id === id); if (d) designs.set(id, d); else console.warn('[textile] design inconnu', id); }
  // designs en image : seule la vignette est chargée au départ, le visuel complet l'est au premier choix
  await Promise.all((T.designsImages ?? []).map(async (d) => {
    const e = { ...d, enImage: true, couleurs: d.couleurs ?? ['#ffffff', '#111111', '#c8102e'], img: null };
    designs.set(d.id, e);
    try { if (d.vignette) e.mini = await image(avecVersion(d.vignette)); } catch { console.warn('[textile] vignette absente', d.vignette); }
  }));
  const chargerImage = async (d) => { if (d.enImage && !d.img) {
    const c = d.motifTexte?.calque;
    [d.img, d.calque] = await (d.attente ??= Promise.all([image(avecVersion(d.image)), c && image(avecVersion(c.image))]));
  } return d; };
  const premier = designs.get(T.designOuverture) ?? [...designs.values()][0];
  await chargerImage(premier).catch(() => { console.warn('[textile] design d’ouverture absent'); });

  // ------------------------------------------------------------------ état
  const etat = {
    parcours: 'liste', design: premier.id,
    couleurs: [...premier.couleurs, '#ffffff', premier.couleurs[2]],
    police: T.polices[0].nom, textes: { club: '', nom: '', numero: '', ...T.textes },
    importe: null, cibleImport: 'deux', echelleImport: 1, importX: 0, importY: 0,
    brief: '', inspirations: [], selection: null, role: 0,
  };
  const textes = [
    { id: 'club', cle: 'club', nom: 'Nom du club', piece: 'dos', x: 0, y: 13, h: 3.2, rot: 0, max: 34 },
    { id: 'nom', cle: 'nom', nom: 'Prénom', piece: 'dos', x: 0, y: 20, h: 4.6, rot: 0, max: 34 },
    { id: 'numDos', cle: 'numero', nom: 'Numéro au dos', piece: 'dos', x: 0, y: 37, h: 22, rot: 0, max: 36 },
    { id: 'numDevant', cle: 'numero', nom: 'Numéro devant', piece: 'devant', x: 0, y: 27, h: 5, rot: 0, max: 12 },
  ];
  const placesTextes = structuredClone(textes);   // positions d'origine, reprises à chaque changement de design
  const logos = [], logosRetires = [];
  // logo de la maison (vectoriel) : posé d'office, le client peut le déplacer, le retirer ou le remettre
  let logoMaison = null;
  if (T.logoMaison) {
    try {
      const i = await image(avecVersion(T.logoMaison.image)), c = canevas(1400, Math.round((1400 * i.naturalHeight) / i.naturalWidth));
      c.getContext('2d').drawImage(i, 0, 0, c.width, c.height);
      logoMaison = { id: 'maison', maison: true, rot: 0, px: Infinity, img: c, ...T.logoMaison };
      logoMaison.depart = { piece: logoMaison.piece, x: logoMaison.x, y: logoMaison.y, l: logoMaison.l, rot: 0 };
      logos.push({ ...logoMaison });
    } catch { console.warn('[textile] logo de la maison absent', T.logoMaison.image); }
  }
  const elements = () => [...textes.filter((t) => !t.masque && String(etat.textes[t.cle]).trim()), ...logos];

  // ------------------------------------------------------------------ plan 2D
  const [LP, HP] = patron.plan;
  const traces = {};
  for (const [nom, p] of Object.entries(patron.pieces)) {
    const t = {};
    for (const cle of ['contour', 'debord']) {
      const a = p[cle], c = new Path2D();
      for (let i = 0; i < a.length; i += 2) (i ? c.lineTo(a[i], a[i + 1]) : c.moveTo(a[i], a[i + 1]));
      c.closePath(); t[cle] = c;
    }
    traces[nom] = { ...t, o: p.origine };
  }
  const POLICE_TITRE = `"Maillot ${T.polices[0].nom}"`;
  const mesureur = canevas(8, 8).getContext('2d');
  const pieceA = (X, Y) => Object.keys(traces).find((n) => mesureur.isPointInPath(traces[n].contour, X, Y));

  function dansPiece(g, nom, f) {
    const t = traces[nom];
    g.save(); g.clip(t.debord); g.translate(t.o[0], t.o[1]); f(); g.restore();
  }
  function couvrir(g, img, cx, cy, l, h, k = 1, dx = 0, dy = 0) {
    const e = Math.max(l / img.width, h / img.height) * k, w = img.width * e, H = img.height * e;
    g.drawImage(img, cx - w / 2 + dx, cy - H / 2 + dy, w, H);
  }
  // fond du maillot : design paramétrique, image de design, ou design importé
  function dessinerFond(g, d, c, imp) {
    g.fillStyle = c[0]; g.fillRect(0, 0, LP, HP);
    if (imp?.type === 'gabarit') { g.drawImage(imp.img, 0, 0, LP, HP); return; }
    if (!imp && d.enImage) { if (d.img) g.drawImage(d.img, 0, 0, LP, HP); if (d.motifTexte) dessinerMotif(g, d); return; }
    for (const nom of Object.keys(traces)) {
      dansPiece(g, nom, () => {
        if (!imp) { d.dessiner(g, nom, c, POLICE_TITRE); return; }
        const bord = !IMPRIMABLES.includes(nom), manche = nom.startsWith('manche');
        g.fillStyle = bord ? c[1] : c[0]; g.fillRect(-60, -20, 120, 120);
        const oui = { devant: ['devant', 'deux', 'tout'], dos: ['dos', 'deux', 'tout'] }[nom] ?? (manche ? ['tout'] : []);
        if (!oui.includes(etat.cibleImport)) return;
        if (manche) couvrir(g, imp.img, 0, 10, 38, 21, etat.echelleImport, etat.importX * 0.5, etat.importY * 0.3);
        else couvrir(g, imp.img, 0, 37.3, 51, 76, etat.echelleImport, etat.importX, etat.importY);
      });
    }
  }
  // motif fait d'un texte du client, répété en diagonale (design « Movember »)
  function dessinerMotif(g, d) {
    const m = d.motifTexte, s = String(etat.textes[m.cle]).trim().toUpperCase();
    if (s) {
      const f = `${U}px "Maillot ${etat.police}"`;
      mesureur.font = f;
      const e = m.h / (mesureur.measureText('H').actualBoundingBoxAscent || 70), l = mesureur.measureText(s).width * e + m.h * 0.75;
      for (const z of m.zones) dansPiece(g, z.piece, () => {
        g.beginPath(); g.rect(-60, z.depuis ?? -20, 120, 130); g.clip();
        g.translate(0, 37); g.rotate((m.angle * Math.PI) / 180);
        g.font = f; g.fillStyle = z.couleur;
        for (let i = -8; i <= 8; i++) for (let x = -((((i * 0.5) % 1) + 1) % 1) * l - Math.ceil(60 / l) * l; x < 60; x += l) {
          g.save(); g.translate(x, i * m.pas); g.scale(e, e); g.fillText(s, 0, 0); g.restore();
        }
      });
    }
    const c = m.calque;
    if (c && d.calque) dansPiece(g, c.piece, () => { const h = (c.l * d.calque.height) / d.calque.width; g.drawImage(d.calque, c.x - c.l / 2, c.y - h / 2, c.l, h); });
  }
  // textes : mesurés puis dessinés à grande taille réduite, pour éviter les arrondis de police
  const U = 100;
  const INTERLIGNE = 1.32;
  function mesurerTexte(t) {
    const s = String(etat.textes[t.cle]).trim().replace(/\s+/g, ' ').toUpperCase();
    mesureur.font = `${U}px "Maillot ${etat.police}"`;
    const cap = mesureur.measureText('H').actualBoundingBoxAscent || 70, e = t.h / cap;
    const mesure = (x) => { const m = mesureur.measureText(x); return { s: x, g: m.actualBoundingBoxLeft, larg: m.actualBoundingBoxLeft + m.actualBoundingBoxRight }; };
    let lignes = [mesure(s)];
    if (lignes[0].larg * e > t.max * 1.2 && s.includes(' ')) {   // texte long : deux lignes, coupées au plus équilibré
      const mots = s.split(' ');
      lignes = mots.slice(1).map((_, i) => [mots.slice(0, i + 1), mots.slice(i + 1)].map((x) => mesure(x.join(' '))))
        .sort((a, b) => Math.max(a[0].larg, a[1].larg) - Math.max(b[0].larg, b[1].larg))[0];
    }
    const larg = Math.max(...lignes.map((l) => l.larg));
    return { lignes, e, cap, larg, serre: Math.min(1, t.max / (larg * e)) };   // encore trop long : resserré
  }
  function boite(el) {
    if (el.img) return [el.l, (el.l * el.img.height) / el.img.width];
    const m = mesurerTexte(el);
    return [m.larg * m.e * m.serre, el.h * (1 + (m.lignes.length - 1) * INTERLIGNE)];
  }
  function dessinerElement(g, el) {
    g.translate(el.x, el.y); g.rotate((el.rot * Math.PI) / 180);
    if (el.img) { const [l, h] = boite(el); g.drawImage(el.img, -l / 2, -h / 2, l, h); return; }
    const m = mesurerTexte(el);
    g.scale(m.e * m.serre, m.e);
    g.font = `${U}px "Maillot ${etat.police}"`; g.lineJoin = 'round';
    const pose = (f) => m.lignes.forEach((l, i) => f.call(g, l.s, l.g - l.larg / 2, m.cap / 2 + (i - (m.lignes.length - 1) / 2) * m.cap * INTERLIGNE));
    g.strokeStyle = etat.couleurs[4]; g.lineWidth = Math.max(0.55, el.h * 0.075) / m.e; pose(g.strokeText);
    g.fillStyle = etat.couleurs[3]; pose(g.fillText);
  }
  function dessinerSelection(g, el, k) {
    const [l, h] = boite(el), m = 0.8;
    g.translate(el.x, el.y); g.rotate((el.rot * Math.PI) / 180);
    g.lineWidth = 0.28; g.strokeStyle = '#fff'; g.strokeRect(-l / 2 - m, -h / 2 - m, l + 2 * m, h + 2 * m);
    g.setLineDash([1, 0.7]); g.strokeStyle = '#1672ff'; g.strokeRect(-l / 2 - m, -h / 2 - m, l + 2 * m, h + 2 * m); g.setLineDash([]);
  }
  const mobile = matchMedia('(max-width: 760px)');
  const LT = Math.min(mobile.matches ? T.resolutionMobile : T.resolution, renderer.capabilities.maxTextureSize);
  const plan = canevas(LT, Math.round((LT * HP) / LP)), cache = canevas(plan.width, plan.height);
  const gp = plan.getContext('2d'), gc = cache.getContext('2d');
  const designCourant = () => (etat.parcours === 'perso' ? DESIGNS.find((d) => d.id === 'classique') : designs.get(etat.design));
  const importCourant = () => (etat.parcours === 'import' ? etat.importe : null);
  const elementsVisibles = () => (etat.parcours === 'perso' ? [] : elements());
  function composer(g, w, h, { fond, coutures: avecCoutures = true, selection = false }) {
    const k = w / LP;
    g.setTransform(1, 0, 0, 1, 0, 0);
    if (fond) g.drawImage(fond, 0, 0, w, h); else { g.setTransform(k, 0, 0, k, 0, 0); dessinerFond(g, designCourant(), etat.couleurs, importCourant()); }
    g.setTransform(k, 0, 0, k, 0, 0);
    for (const el of elementsVisibles()) dansPiece(g, el.piece, () => dessinerElement(g, el));
    if (avecCoutures) g.drawImage(coutures, 0, 0, LP, HP);
    const s = selection && elementsVisibles().find((e) => e.id === etat.selection);
    if (s) dansPiece(g, s.piece, () => dessinerSelection(g, s, k));
  }
  // deux images intermédiaires : le fond n'est redessiné que si design ou couleurs changent
  let fondSale = true, planSale = true;
  const texture = new THREE.CanvasTexture(plan);
  texture.flipY = false; texture.colorSpace = THREE.SRGBColorSpace; texture.anisotropy = renderer.capabilities.getMaxAnisotropy();
  const exterieur = parNom.get(T.objetExterieur);
  if (!exterieur) throw new Error(`objet « ${T.objetExterieur} » absent du GLB`);
  const mailles = [];
  exterieur.traverse((o) => { if (o.isMesh) mailles.push(o); });
  for (const m of mailles) { texture.channel = m.material.map?.channel ?? 0; m.material.map = texture; m.material.needsUpdate = true; }
  function rafraichir() {
    if (!planSale && !fondSale) return;
    if (fondSale) {
      const k = cache.width / LP;
      gc.setTransform(k, 0, 0, k, 0, 0); dessinerFond(gc, designCourant(), etat.couleurs, importCourant());
    }
    composer(gp, plan.width, plan.height, { fond: cache, selection: true });
    texture.needsUpdate = true; fondSale = planSale = false;
  }
  let cleMotif = '';
  function changer(f = false) {
    const m = designCourant().motifTexte, k = m ? `${etat.textes[m.cle]}|${etat.police}` : '';
    if (f || k !== cleMotif) fondSale = true;
    cleMotif = k; planSale = true; emettre(); }

  // ------------------------------------------------------------------ scène
  for (const o of mailles) { o.castShadow = o.receiveShadow = true; }
  // ombre douce sous le maillot (le moteur n'a pas de sol dans ce projet)
  {
    const c = canevas(256, 256), g = c.getContext('2d'), d = g.createRadialGradient(128, 128, 0, 128, 128, 128);
    d.addColorStop(0, 'rgba(12,18,40,.34)'); d.addColorStop(0.55, 'rgba(12,18,40,.12)'); d.addColorStop(1, 'rgba(12,18,40,0)');
    g.fillStyle = d; g.fillRect(0, 0, 256, 256);
    const o = new THREE.Mesh(new THREE.PlaneGeometry(0.8, 0.56), new THREE.MeshBasicMaterial({ map: new THREE.CanvasTexture(c), transparent: true, depthWrite: false, toneMapped: false }));
    o.rotation.x = -Math.PI / 2; o.position.y = -0.05; stage.scene.add(o);
  }
  function reglerOmbres() {   // zone d'ombre resserrée sur le maillot
    stage.scene.traverse((o) => {
      if (!o.isDirectionalLight || !o.castShadow) return;
      Object.assign(o.shadow.camera, { left: -0.7, right: 0.7, top: 0.7, bottom: -0.7 }); o.shadow.camera.updateProjectionMatrix();
      o.shadow.bias = -0.0003; o.shadow.normalBias = 0.004;
    });
  }
  reglerOmbres();
  addEventListener('visionneuse:rendu', () => setTimeout(reglerOmbres, 0));

  // ------------------------------------------------------------------ interface
  const scene = document.querySelector('.scene');
  const racine = document.createElement('div');
  racine.className = 'tx';
  racine.innerHTML = `
  <section class="tx-panneau verre" aria-label="Configurateur de maillot">
    <div class="tx-onglets" role="tablist" aria-label="Votre design">
      <button role="tab" id="tx-o-liste" data-p="liste" aria-controls="tx-p-liste">Nos designs</button>
      <button role="tab" id="tx-o-import" data-p="import" aria-controls="tx-p-import">Le vôtre</button>
      <button role="tab" id="tx-o-perso" data-p="perso" aria-controls="tx-p-perso">Sur mesure</button>
    </div>
    <div class="tx-corps">
      <div id="tx-p-liste" role="tabpanel" aria-labelledby="tx-o-liste">
        <div id="tx-grille" role="radiogroup" aria-label="Designs"></div>
        <p class="tx-message erreur" id="tx-message0" role="status" hidden></p>
      </div>
      <div id="tx-p-import" role="tabpanel" aria-labelledby="tx-o-import" hidden>
        <label class="tx-depot" id="tx-depot"><input type="file" id="tx-fichier" accept=".png,.jpg,.jpeg,.webp,.svg">
          ${ico('charger')}<strong>Déposez votre design</strong><span>PNG, JPG, WebP ou SVG</span></label>
        <p class="tx-message" id="tx-message" role="status" hidden></p>
        <div id="tx-reglages-import" hidden>
          <div class="tx-fichier-actif"><span id="tx-nom-fichier"></span><button class="tx-lien" id="tx-retirer">Retirer</button></div>
          <div id="tx-placement-import">
            <p class="tx-label">Placer l’image sur</p>
            <div class="tx-choix" id="tx-cible" role="radiogroup" aria-label="Placer l’image sur">
              <button role="radio" data-c="devant">Devant</button><button role="radio" data-c="dos">Dos</button><button role="radio" data-c="deux">Les deux</button><button role="radio" data-c="tout">Tout</button></div>
            <div id="tx-regles-import"></div>
            <button class="tx-lien" id="tx-i-origine">Valeurs de départ</button>
          </div>
        </div>
        <p class="tx-aide">Vous avez un graphiste ? Le gabarit donne l’emplacement exact de chaque pièce. Un fichier rendu au format du gabarit est reconnu et posé automatiquement.</p>
        <div class="tx-gabarits"><a class="tx-lien" id="tx-gab-png" download>${ico('bas')}Gabarit PNG</a><a class="tx-lien" id="tx-gab-svg" download>${ico('bas')}Gabarit SVG</a></div>
      </div>
      <div id="tx-p-perso" role="tabpanel" aria-labelledby="tx-o-perso" hidden>
        <label class="tx-champ">Décrivez le maillot que vous imaginez
          <textarea id="tx-brief" rows="6" maxlength="3000" placeholder="Ambiance, symboles du club, ce que vous aimez ou pas, date du premier match…"></textarea></label>
        <label class="tx-depot tx-petit" id="tx-depot2"><input type="file" id="tx-inspi" multiple accept=".png,.jpg,.jpeg,.webp,.svg,.pdf,.ai,.eps">
          ${ico('charger')}<strong>Joindre logos et inspirations</strong><span>Images, PDF, AI ou EPS</span></label>
        <ul class="tx-liste-fichiers" id="tx-liste-inspi"></ul>
        <p class="tx-message" id="tx-message2" role="status" hidden></p>
      </div>
      <div class="tx-bloc" id="tx-bloc-couleurs">
        <h3>Couleurs</h3>
        <div class="tx-roles" id="tx-roles" role="radiogroup" aria-label="Couleur à modifier"></div>
        <div class="tx-palette" id="tx-palette"></div>
      </div>
      <div class="tx-bloc" id="tx-bloc-textes">
        <h3>Nom et numéro</h3>
        <label class="tx-champ">Nom du club ou message<input id="tx-t-club" data-t="club" maxlength="44" autocomplete="off"></label>
        <div class="tx-deux"><label class="tx-champ">Prénom<input id="tx-t-nom" data-t="nom" maxlength="24" autocomplete="off"></label>
          <label class="tx-champ">Numéro<input id="tx-t-numero" data-t="numero" maxlength="2" inputmode="numeric" autocomplete="off"></label></div>
        <label class="tx-champ">Police<select id="tx-police"></select></label>
      </div>
      <div class="tx-bloc" id="tx-bloc-logos">
        <h3>Logos</h3>
        <div class="tx-ajout"><label class="tx-champ">Emplacement<select id="tx-emplacement"></select></label>
          <label class="tx-bouton tx-secondaire"><input type="file" id="tx-logo" accept=".png,.jpg,.jpeg,.webp,.svg">${ico('plus')}<span id="tx-logo-libelle">Ajouter</span></label></div>
        <p class="tx-aide" id="tx-logo-aide"></p>
        <p class="tx-message" id="tx-message3" role="status" hidden></p>
        <div class="tx-elements" id="tx-elements"></div>
        <div id="tx-retires" hidden><p class="tx-label">Éléments retirés, cliquez pour remettre</p><div class="tx-elements"></div></div>
        <div class="tx-edition" id="tx-edition" hidden>
          <div id="tx-regles-element"></div>
          <label class="tx-case" id="tx-ligne-blanc"><input type="checkbox" id="tx-e-blanc">Effacer le fond blanc</label>
          <p class="tx-avert" id="tx-e-dpi" hidden></p>
          <div class="tx-actions"><button class="tx-lien" id="tx-e-centrer">Centrer</button><button class="tx-lien" id="tx-e-origine">Valeurs de départ</button><button class="tx-lien" id="tx-e-retirer">Retirer</button></div>
        </div>
        <p class="tx-aide">Faites glisser un logo, un nom ou un numéro directement sur le maillot.</p>
      </div>
    </div>
    <div class="tx-pied"><button class="tx-bouton tx-principal" id="tx-demander"></button></div>
  </section>
  <dialog class="tx-dialogue" id="tx-dialogue" aria-labelledby="tx-d-titre">
    <form id="tx-formulaire" novalidate>
      <header><h2 id="tx-d-titre"></h2><button type="button" class="tx-fermer" id="tx-d-fermer" aria-label="Fermer">${ico('croix')}</button></header>
      <div class="tx-d-corps">
        <div class="tx-apercus" id="tx-apercus"></div>
        <div class="tx-d-champs">
          <div id="tx-options" class="tx-deux"></div>
          <fieldset><legend>Quantités par taille <span id="tx-total"></span></legend><div id="tx-tailles"></div></fieldset>
          <div class="tx-deux"><label class="tx-champ">Votre nom *<input name="nom" required maxlength="80" autocomplete="name"></label>
            <label class="tx-champ">Club ou entreprise<input name="club" maxlength="80" autocomplete="organization"></label>
            <label class="tx-champ">E-mail *<input name="email" type="email" required maxlength="120" autocomplete="email"></label>
            <label class="tx-champ">Téléphone<input name="telephone" type="tel" maxlength="30" autocomplete="tel"></label></div>
          <label class="tx-champ">Message<textarea name="message" rows="3" maxlength="2000"></textarea></label>
          <label class="tx-piege" aria-hidden="true">Ne pas remplir<input name="piege" tabindex="-1" autocomplete="off"></label>
          <label class="tx-case" id="tx-droits"><input type="checkbox" name="droits">J’ai le droit d’utiliser les visuels, logos et images que je transmets.</label>
          <p class="tx-aide" id="tx-confid"></p>
          <p class="tx-erreur" id="tx-erreur" role="alert" hidden></p>
        </div>
      </div>
      <footer><button type="submit" class="tx-bouton tx-principal" id="tx-envoyer">Envoyer la demande</button></footer>
    </form>
    <div class="tx-fin" id="tx-fin" hidden><h2 id="tx-fin-titre" tabindex="-1"></h2><p id="tx-fin-texte"></p><p class="tx-ref" id="tx-fin-ref"></p>
      <div class="tx-actions"><button class="tx-bouton tx-secondaire" id="tx-fin-zip">${ico('bas')}Télécharger le dossier</button><button class="tx-bouton tx-principal" id="tx-fin-fermer">Revenir au maillot</button></div></div>
  </dialog>`;
  scene.append(racine);
  const $ = (id) => racine.querySelector(`#tx-${id}`);
  // réglage = curseur + valeur exacte au clavier (virgule acceptée, flèches haut et bas, valeur bornée)
  function regle(parent, { libelle, unite, pas, lire, ecrire, bornes }) {
    const d = document.createElement('div'), l = document.createElement('span'), c = document.createElement('input'), v = document.createElement('span'), n = document.createElement('input'), u = document.createElement('span');
    d.className = 'tx-regle'; l.textContent = libelle; v.className = 'tx-valeur'; u.textContent = unite; v.append(n, u); d.append(l, c, v); parent.append(d);
    c.type = 'range'; c.step = pas; c.setAttribute('aria-label', libelle);
    n.type = 'text'; n.inputMode = 'text'; n.autocomplete = 'off'; n.setAttribute('aria-label', `${libelle}, en ${{ '°': 'degrés', '%': 'pour cent' }[unite] ?? unite}`);
    const deci = pas < 1 ? 1 : 0, texte = (x) => (Math.round(x * 10 ** deci) / 10 ** deci || 0).toString().replace('.', ',');
    const maj = () => { [c.min, c.max] = bornes(); c.value = lire(); if (document.activeElement !== n) n.value = texte(lire()); };
    const poser = (x) => { const [a, b] = bornes(); ecrire(clamp(x, a, b)); };
    const valider = () => { const x = parseFloat(n.value.replace(',', '.').replace('−', '-')); if (Number.isFinite(x)) poser(x); n.value = texte(lire()); c.value = lire(); };
    c.addEventListener('input', () => { poser(+c.value); n.value = texte(lire()); });
    n.addEventListener('focus', () => n.select());
    n.addEventListener('change', valider);
    n.addEventListener('keydown', (e) => {
      if (e.key === 'Enter') { e.preventDefault(); valider(); n.select(); }
      const k = { ArrowUp: 1, ArrowDown: -1 }[e.key];
      if (k) { e.preventDefault(); valider(); poser(lire() + k * pas * (e.shiftKey ? 10 : 1)); n.value = texte(lire()); c.value = lire(); }
    });
    return maj;
  }
  const option = (v, t = v) => Object.assign(document.createElement('option'), { value: v, textContent: t });
  const message = (id, texte, erreur = false) => { const m = $(id); m.hidden = !texte; m.textContent = texte || ''; m.classList.toggle('erreur', erreur); };

  // --- vignettes : silhouette du maillot, devant réduit à sa place
  const silhouette = new Path2D();
  patron.silhouette.forEach((v, i, a) => { if (i % 2 === 0) (i ? silhouette.lineTo(v, a[i + 1]) : silhouette.moveTo(v, a[i + 1])); });
  silhouette.closePath();
  const pipette = canevas(8, 8).getContext('2d', { willReadFrequently: true });
  function vignette(c, d, col) {
    const g = c.getContext('2d'), k = c.height / 80, t = traces.devant;
    g.setTransform(1, 0, 0, 1, 0, 0); g.clearRect(0, 0, c.width, c.height);
    g.setTransform(k, 0, 0, k, c.width / 2, 3 * k);
    if (d.enImage) { if (d.mini) { const e = 79 / d.mini.height; g.drawImage(d.mini, (-d.mini.width * e) / 2, -2, d.mini.width * e, 79); } return; }
    const piece = (nom) => d.dessiner(g, nom, col, POLICE_TITRE);
    g.save(); g.clip(silhouette);
    for (const s of [-1, 1]) {   // manches puis bords de manche
      g.save(); g.beginPath(); g.rect(s < 0 ? -40 : 0, 0, 40, 40); g.clip(); g.translate(s * 22, 8); piece(s < 0 ? 'mancheD' : 'mancheG');
      g.restore(); g.save(); g.beginPath(); const f = s; g.moveTo(f * 12, 34.5); g.lineTo(f * 31, 27.2); g.lineTo(f * 31, 36); g.lineTo(f * 12, 40); g.clip(); piece(s < 0 ? 'bordD' : 'bordG'); g.restore();
    }
    g.restore();
    g.save(); g.clip(silhouette);
    g.save(); g.scale(0.74, 0.985); g.translate(-t.o[0], -t.o[1]); g.clip(t.contour); g.translate(t.o[0], t.o[1]); piece('devant'); g.restore(); g.restore();
    // encolure et col
    g.save(); g.clip(silhouette); g.beginPath(); g.ellipse(0, -0.5, 8.6, 9.6, 0, 0, 7); g.fillStyle = '#d5d8de'; g.fill(); g.restore();
    g.save(); g.beginPath(); g.ellipse(0, -0.5, 9.8, 11, 0, 0.1, Math.PI - 0.1); g.lineWidth = 2.4;
    g.strokeStyle = couleurDe(d, 'col', col); g.stroke(); g.restore();
    g.strokeStyle = 'rgba(16,22,63,.28)'; g.lineWidth = 0.45; g.stroke(silhouette);
  }
  function couleurDe(d, nom, col) { const g = pipette; g.save(); g.setTransform(1, 0, 0, 1, 4, 4); d.dessiner(g, nom, col); g.restore(); const p = g.getImageData(4, 4, 1, 1).data; return `rgb(${p[0]},${p[1]},${p[2]})`; }

  // deux groupes : visuels du catalogue, puis designs recolorables
  const groupe = (titre, cle) => {
    const t = document.createElement('p'), g = document.createElement('div');
    t.className = 'tx-titre-groupe'; t.textContent = titre; g.className = 'tx-grille'; $(cle).append(t, g); return g;
  };
  const enImages = [...designs.values()].some((d) => d.enImage);
  const grilleImages = enImages ? groupe(T.titreImages ?? 'Catalogue', 'grille') : null, grilleListe = groupe(T.titreListe ?? 'Designs', 'grille');
  for (const d of [...designs.values()].sort((a, b) => !!b.enImage - !!a.enImage)) {
    const b = document.createElement('button');
    b.className = 'tx-design'; b.dataset.d = d.id; b.setAttribute('role', 'radio');
    const c = canevas(190, 200), s = document.createElement('span');
    s.textContent = d.nom; b.append(c, s);
    b.addEventListener('click', () => choisirDesign(d.id));
    (d.enImage ? grilleImages : grilleListe).append(b);
  }
  function majVignettes() {
    for (const b of $('grille').querySelectorAll('.tx-design')) {
      const d = designs.get(b.dataset.d), actif = d.id === etat.design;
      b.setAttribute('aria-checked', String(actif)); b.tabIndex = actif ? 0 : -1;
      vignette(b.firstChild, d, actif ? etat.couleurs : d.couleurs);
    }
  }
  let demandeDesign = 0, clubPropose = etat.textes.club;
  const texteDepart = (cle) => designs.get(etat.design)?.textes?.[cle] ?? T.textes[cle];
  async function choisirDesign(id) {
    const d = designs.get(id);
    if (!d) return;
    const n = ++demandeDesign;
    if (d.enImage && !d.img) {
      const b = $('grille').querySelector(`[data-d="${CSS.escape(id)}"]`); b.classList.add('charge');
      try { await chargerImage(d); message('message0', ''); }
      catch { d.attente = null; message('message0', 'Ce design n’a pas pu être chargé. Vérifiez votre connexion, puis réessayez.', true); return; }
      finally { b.classList.remove('charge'); }
      if (n !== demandeDesign) return;   // un autre design a été choisi entre-temps
    }
    etat.design = id;
    // texte proposé par le design, tant que le client n'a pas saisi le sien
    if (etat.textes.club === clubPropose) { clubPropose = etat.textes.club = texteDepart('club'); $('t-club').value = clubPropose; }
    // place des textes propre au design, sauf pour ceux que le client a déplacés
    // (choix : retiré ou remis par le client, il l'emporte sur le réglage du design)
    textes.forEach((t, i) => {
      if (!t.touche) Object.assign(t, placesTextes[i], d.mise?.[t.id]);
      t.masque = t.choix ?? !!d.mise?.[t.id]?.masque;
    });
    const [a, b, c] = d.couleurs;
    const texte = contraste(a, ['#ffffff', '#111111']);
    etat.couleurs = [a, b, c, d.texte ?? texte, d.contour ?? contraste(texte, [a, b, c])];   // contour : la couleur du maillot qui tranche le plus avec le texte
    majCouleurs(); majVignettes(); majElements(); changer(true);
  }
  const lum = (h) => { const n = parseInt(h.slice(1), 16); return [n >> 16, (n >> 8) & 255, n & 255].map((v) => ((v / 255) ** 2.2)).reduce((s, v, i) => s + v * [0.2126, 0.7152, 0.0722][i], 0); };
  const rapport = (a, b) => { const [x, y] = [lum(a), lum(b)].sort((p, q) => q - p); return (x + 0.05) / (y + 0.05); };
  const contraste = (ref, choix) => [...choix].sort((p, q) => rapport(ref, q) - rapport(ref, p))[0];
  // flèches du clavier dans les groupes de choix
  for (const [g, sel] of [[$('grille'), '.tx-design'], [$('roles'), 'button'], [$('cible'), 'button'], [racine.querySelector('.tx-onglets'), 'button']]) {
    g.addEventListener('keydown', (e) => {
      const d = { ArrowRight: 1, ArrowDown: 1, ArrowLeft: -1, ArrowUp: -1 }[e.key];
      if (!d) return;
      e.preventDefault(); e.stopPropagation();
      const l = [...g.querySelectorAll(sel)].filter((b) => !b.hidden), i = l.indexOf(document.activeElement), n = l[(i + d + l.length) % l.length];
      n.focus(); n.click();
    });
  }

  // --- couleurs
  ROLES.forEach((r, i) => {
    const b = document.createElement('button');
    b.setAttribute('role', 'radio'); b.innerHTML = '<i></i>'; b.append(r);
    b.addEventListener('click', () => { etat.role = i; majCouleurs(); });
    $('roles').append(b);
  });
  for (const p of T.palette) {
    const b = document.createElement('button');
    b.className = 'tx-teinte'; b.style.setProperty('--t', p.hex); b.title = p.nom; b.setAttribute('aria-label', p.nom); b.dataset.h = p.hex.toLowerCase();
    b.addEventListener('click', () => poserCouleur(p.hex));
    $('palette').append(b);
  }
  const libre = document.createElement('label');
  libre.className = 'tx-teinte tx-libre'; libre.title = 'Autre couleur';
  libre.innerHTML = '<input type="color" aria-label="Autre couleur">';
  libre.firstChild.addEventListener('input', (e) => poserCouleur(e.target.value));
  $('palette').append(libre);
  function poserCouleur(h) {
    etat.couleurs[etat.role] = h.toLowerCase();
    majCouleurs(); if (etat.role < 3) majVignettes(); changer(etat.role < 3);
  }
  function rolesUtiles() {
    if (etat.parcours === 'perso') return [0, 1, 2];
    if (etat.parcours === 'import') return etat.importe?.type === 'gabarit' ? [3, 4] : [0, 1, 3, 4];
    return designs.get(etat.design).enImage ? [3, 4] : [0, 1, 2, 3, 4];
  }
  function majCouleurs() {
    const u = rolesUtiles();
    if (!u.includes(etat.role)) etat.role = u[0];
    const noms = etat.parcours === 'import' ? ['Fond', 'Col et bords', '', 'Textes', 'Contour'] : ROLES;
    [...$('roles').children].forEach((b, i) => {
      b.hidden = !u.includes(i); b.setAttribute('aria-checked', String(i === etat.role)); b.tabIndex = i === etat.role ? 0 : -1;
      b.firstChild.style.background = etat.couleurs[i]; b.lastChild.textContent = noms[i];
    });
    for (const b of $('palette').querySelectorAll('button')) b.setAttribute('aria-pressed', String(b.dataset.h === etat.couleurs[etat.role]));
    libre.firstChild.value = etat.couleurs[etat.role];
  }

  // --- parcours
  function choisirParcours(p) {
    if (!['liste', 'import', 'perso'].includes(p)) return;
    etat.parcours = p; etat.selection = null;
    for (const b of racine.querySelectorAll('.tx-onglets button')) { const on = b.dataset.p === p; b.setAttribute('aria-selected', String(on)); b.tabIndex = on ? 0 : -1; $(`p-${b.dataset.p}`).hidden = !on; }
    $('bloc-textes').hidden = $('bloc-logos').hidden = p === 'perso';
    $('demander').innerHTML = `${p === 'perso' ? 'Demander mon design' : 'Demander un devis'}${ico('fleche')}`;
    racine.querySelector('.tx-corps').scrollTop = 0;
    if (p === 'perso') allerVue('trois');
    majCouleurs(); majElements(); changer(true);
  }
  for (const b of racine.querySelectorAll('.tx-onglets button')) b.addEventListener('click', () => choisirParcours(b.dataset.p));

  // --- import d'un design
  $('gab-png').href = rel(T.gabarits.png); $('gab-svg').href = rel(T.gabarits.svg);
  function depot(zone, entree, f) {
    entree.addEventListener('change', () => { const l = [...entree.files]; entree.value = ''; if (l.length) f(l); });
    if (!zone) return;
    for (const t of ['dragenter', 'dragover']) zone.addEventListener(t, (e) => { e.preventDefault(); zone.classList.add('survol'); });
    for (const t of ['dragleave', 'drop']) zone.addEventListener(t, () => zone.classList.remove('survol'));
    zone.addEventListener('drop', (e) => { e.preventDefault(); const l = [...e.dataTransfer.files]; if (l.length) f(l); });
  }
  for (const t of ['dragover', 'drop']) addEventListener(t, (e) => e.preventDefault());   // un fichier lâché à côté ne quitte pas la page
  depot($('depot'), $('fichier'), async ([f]) => {
    message('message', 'Lecture du fichier…');
    try {
      const i = await lireImage(f, T.tailleMaxFichierMo);
      const gabarit = Math.abs(i.l / i.h / (LP / HP) - 1) < 0.01 && (i.vectoriel || i.l >= 1400);
      etat.importe = { ...i, type: gabarit ? 'gabarit' : 'image' };
      etat.echelleImport = 1; etat.importX = etat.importY = 0;
      const dpi = i.vectoriel ? 999 : i.l / ((gabarit ? LP : 51) / 2.54);
      message('message', gabarit ? 'Format du gabarit reconnu : le design est posé sur tout le maillot.'
        : dpi < 75 ? `Image de ${Math.round(i.l)} px de large : suffisante pour l’aperçu, trop petite pour une impression nette. Prévoyez un fichier plus grand.` : '');
      majImport(); majCouleurs(); changer(true);
    } catch (e) { message('message', e.message, true); }
  });
  function majImport() {
    const i = etat.importe;
    $('reglages-import').hidden = !i; $('placement-import').hidden = i?.type === 'gabarit';
    if (!i) return;
    $('nom-fichier').textContent = i.fichier.name;
    for (const b of $('cible').children) { const on = b.dataset.c === etat.cibleImport; b.setAttribute('aria-checked', String(on)); b.tabIndex = on ? 0 : -1; }
    reglesImport.forEach((f) => f());
  }
  for (const b of $('cible').children) b.addEventListener('click', () => { etat.cibleImport = b.dataset.c; majImport(); changer(true); if (b.dataset.c === 'dos') allerVue('dos'); else if (b.dataset.c === 'devant') allerVue('face'); });
  const reglesImport = [['Taille', '%', 1, 'echelleImport', 30, 300, 100], ['Gauche, droite', 'cm', 0.5, 'importX', -40, 40, 1], ['Haut, bas', 'cm', 0.5, 'importY', -50, 50, 1]]
    .map(([libelle, unite, pas, cle, a, b, k]) => regle($('regles-import'), { libelle, unite, pas, bornes: () => [a, b], lire: () => etat[cle] * k, ecrire: (x) => { etat[cle] = x / k; changer(true); } }));
  $('i-origine').addEventListener('click', () => { etat.echelleImport = 1; etat.importX = etat.importY = 0; majImport(); changer(true); });
  $('retirer').addEventListener('click', () => { etat.importe = null; message('message', ''); majImport(); majCouleurs(); changer(true); });

  // --- demande sur mesure
  $('brief').addEventListener('input', (e) => { etat.brief = e.target.value; });
  depot($('depot2'), $('inspi'), (l) => {
    const refus = [];
    for (const f of l) {
      if (!/\.(png|jpe?g|webp|svg|pdf|ai|eps)$/i.test(f.name)) refus.push(`${f.name} : format non accepté`);
      else if (f.size > T.tailleMaxFichierMo * 1048576) refus.push(`${f.name} : plus de ${T.tailleMaxFichierMo} Mo`);
      else if (etat.inspirations.length >= 8) refus.push(`${f.name} : 8 fichiers au maximum`);
      else etat.inspirations.push(f);
    }
    message('message2', refus.join('. '), true); majInspi();
  });
  function majInspi() {
    $('liste-inspi').replaceChildren(...etat.inspirations.map((f, i) => {
      const li = document.createElement('li'), s = document.createElement('span'), b = document.createElement('button');
      s.textContent = f.name; b.className = 'tx-lien'; b.textContent = 'Retirer'; b.setAttribute('aria-label', `Retirer ${f.name}`);
      b.addEventListener('click', () => { etat.inspirations.splice(i, 1); majInspi(); });
      li.append(s, b); return li;
    }));
  }

  // --- textes
  for (const cle of ['club', 'nom', 'numero']) {
    const i = $(`t-${cle}`);
    i.value = etat.textes[cle];
    i.addEventListener('input', () => { if (cle === 'numero') i.value = i.value.replace(/\D/g, ''); etat.textes[cle] = i.value; const l = textes.filter((t) => t.cle === cle); if (l.every((t) => t.masque)) for (const t of l) t.masque = t.choix = false; majElements(); changer(); });
    i.addEventListener('focus', () => { if (cle === 'club' && i.value === clubPropose) i.select(); voirPiece(textes.find((t) => t.cle === cle)); });
  }
  $('police').append(...T.polices.map((p) => option(p.nom)));
  $('police').addEventListener('change', (e) => { etat.police = e.target.value; changer(); });

  // --- logos et éléments posés
  $('emplacement').append(...Object.entries(EMPLACEMENTS).map(([v, e]) => option(v, e.libelle)));
  $('emplacement').prepend(Object.assign(option('', 'Position libre'), { hidden: true, disabled: true }));
  let compteur = 0, placeVoulue = 'coeur';
  // logo que la liste déplace : celui qui est sélectionné, sinon le dernier posé
  const logoVise = () => logos.find((l) => l.id === etat.selection) ?? logos.at(-1);
  const placeDe = (l) => Object.keys(EMPLACEMENTS).find((k) => { const e = EMPLACEMENTS[k]; return e.piece === l.piece && Math.hypot(e.x - l.x, e.y - l.y) < 1.5; }) ?? '';
  const tailleA = (img, l) => { const h = (l * img.height) / img.width, hMax = l * 1.25; return h > hMax ? (l * hMax) / h : l; };   // logo très haut : on limite la hauteur
  function majEmplacement() {
    const l = logoVise(), exemple = logos.some((x) => x.maison);
    $('emplacement').value = l ? placeDe(l) : placeVoulue;
    $('logo-libelle').textContent = exemple ? 'Votre logo' : 'Ajouter';
    $('logo-aide').textContent = exemple ? 'Le logo New Team est un exemple : le vôtre prendra sa place.' : l ? `La liste déplace « ${l.nom} ».` : '';
  }
  $('emplacement').addEventListener('change', (ev) => {
    const e = EMPLACEMENTS[ev.target.value], l = logoVise();
    placeVoulue = ev.target.value;
    if (l) {
      Object.assign(l, { piece: e.piece, x: e.x, y: e.y, l: tailleA(l.img, e.l), rot: 0, touche: true });
      l.depart = { piece: l.piece, x: l.x, y: l.y, l: l.l, rot: 0 };
      etat.selection = l.id; majElements(); changer();
    }
    allerVue(e.vue);
  });
  depot(null, $('logo'), async ([f]) => {
    message('message3', 'Lecture du fichier…');
    try {
      const i = await lireImage(f, T.tailleMaxFichierMo), m = logos.findIndex((l) => l.maison), libre = (k) => !logos.some((o) => o.piece === EMPLACEMENTS[k].piece && Math.hypot(o.x - EMPLACEMENTS[k].x, o.y - EMPLACEMENTS[k].y) < 5);
      // premier logo du client : il remplace l'exemple, à la même place ; les suivants vont au premier emplacement libre
      const exemple = m >= 0 ? logos.splice(m, 1)[0] : null;
      if (exemple) logosRetires.push(exemple);
      const e = exemple ?? EMPLACEMENTS[logos.length ? Object.keys(EMPLACEMENTS).find(libre) ?? placeVoulue : placeVoulue];
      const el = { id: `logo${++compteur}`, nom: f.name, piece: e.piece, x: e.x, y: e.y, l: tailleA(i.img, e.l), rot: e.rot ?? 0, img: i.img, origine: i.img, fichier: f, px: i.vectoriel ? Infinity : i.l, blanc: false };
      el.depart = { piece: el.piece, x: el.x, y: el.y, l: el.l, rot: 0 };
      logos.push(el); etat.selection = el.id;
      message('message3', ''); majElements(); changer(); voirPiece(el);
    } catch (e) { message('message3', e.message, true); }
  });
  const selection = () => elementsVisibles().find((e) => e.id === etat.selection);
  function selectionner(id) { if (etat.selection === id) return; etat.selection = id; majElements(); changer(); }
  function majElements() {
    $('elements').replaceChildren(...elements().map((el) => {
      const b = document.createElement('button');
      b.className = 'tx-puce'; b.textContent = el.nom; b.title = `${el.nom} (${LIBELLE_PIECE[el.piece]})`;
      b.setAttribute('aria-pressed', String(el.id === etat.selection));
      b.addEventListener('click', () => { const on = etat.selection !== el.id; selectionner(on ? el.id : null); if (on) allerVue({ devant: 'face', dos: 'dos' }[el.piece] ?? el.piece); });
      return b;
    }));
    const absents = etat.parcours === 'perso' ? [] : [...textes.filter((t) => t.masque || !String(etat.textes[t.cle]).trim()), ...logosRetires];
    $('retires').hidden = !absents.length;
    $('retires').lastElementChild.replaceChildren(...absents.map((el) => {
      const b = document.createElement('button');
      b.className = 'tx-puce tx-absent'; b.innerHTML = ico('plus'); b.append(el.nom); b.setAttribute('aria-label', `Remettre : ${el.nom}`);
      b.addEventListener('click', () => remettre(el));
      return b;
    }));
    majEmplacement();
    const s = selection();
    $('edition').hidden = !s;
    if (!s) return;
    reglesElement.forEach((f) => f());
    $('ligne-blanc').hidden = !s.img || !!s.maison; $('e-blanc').checked = !!s.blanc;
    majDpi(s);
  }
  function majDpi(s) {
    const dpi = s.img ? s.px / (s.l / 2.54) : Infinity, p = $('e-dpi');
    p.hidden = dpi >= 150;
    if (dpi < 150) p.textContent = `Logo peu défini à cette taille (${Math.round(dpi)} dpi). Réduisez-le ou fournissez un fichier plus grand.`;
  }
  const surManche = (el) => el.piece.startsWith('manche');
  const modifier = (f) => (x) => { const el = selection(); if (!el) return; f(el, x); el.touche = true; majDpi(el); changer(); };
  const lu = (f) => () => { const el = selection(); return el ? f(el) : 0; };
  const reglesElement = [
    { libelle: 'Taille', unite: 'cm', pas: 0.1, bornes: lu((e) => (e.img ? [2, surManche(e) ? 20 : 44] : [1.5, 30])), lire: lu((e) => (e.img ? e.l : e.h)), ecrire: modifier((e, x) => { if (e.img) e.l = x; else e.h = x; }) },
    { libelle: 'Rotation', unite: '°', pas: 1, bornes: () => [-180, 180], lire: lu((e) => e.rot), ecrire: modifier((e, x) => { e.rot = x; }) },
    { libelle: 'Gauche, droite', unite: 'cm', pas: 0.1, bornes: lu((e) => (surManche(e) ? [-18, 18] : [-25, 25])), lire: lu((e) => e.x), ecrire: modifier((e, x) => { e.x = x; }) },
    { libelle: 'Haut, bas', unite: 'cm', pas: 0.1, bornes: lu((e) => (surManche(e) ? [0, 20] : [0, 75])), lire: lu((e) => e.y), ecrire: modifier((e, x) => { e.y = x; }) },
  ].map((o) => regle($('regles-element'), { ...o, bornes: () => o.bornes() || [0, 1] }));
  $('e-blanc').addEventListener('change', (e) => { const s = selection(); if (!s?.img) return; s.blanc = e.target.checked; s.img = s.blanc ? sansFondBlanc(s.origine) : s.origine; changer(); });
  $('e-centrer').addEventListener('click', () => { const s = selection(); if (s) { s.x = 0; s.touche = true; majElements(); changer(); } });
  $('e-origine').addEventListener('click', () => {   // place, taille et rotation d'origine
    const s = selection(); if (!s) return;
    if (s.img) Object.assign(s, s.depart);
    else { const i = textes.indexOf(s); const { masque, ...mise } = designs.get(etat.design).mise?.[s.id] ?? {}; Object.assign(s, placesTextes[i], mise); s.touche = false; }
    majElements(); changer(); voirPiece(s);
  });
  $('e-retirer').addEventListener('click', () => {
    const s = selection(); if (!s) return;
    if (s.img) { logos.splice(logos.indexOf(s), 1); logosRetires.push(s); } else s.masque = s.choix = true;
    etat.selection = null; majElements(); changer();
  });

  const voirPiece = (el) => allerVue({ devant: 'face', dos: 'dos' }[el.piece] ?? el.piece);
  function remettre(el) {   // retrouve la place, la taille et la rotation qu'il avait
    if (el.img) { logosRetires.splice(logosRetires.indexOf(el), 1); logos.push(el); }
    else {
      el.masque = el.choix = false;
      if (!String(etat.textes[el.cle]).trim()) { etat.textes[el.cle] = texteDepart(el.cle); if (el.cle === 'club') clubPropose = etat.textes.club; $(`t-${el.cle}`).value = etat.textes[el.cle]; }
    }
    etat.selection = el.id; majElements(); changer(); voirPiece(el);
  }

  // ------------------------------------------------------------------ glisser sur le maillot
  const rayon = new THREE.Raycaster(), souris = new THREE.Vector2();
  function viser(e) {
    const r = canvas.getBoundingClientRect();
    souris.set(((e.clientX - r.left) / r.width) * 2 - 1, -((e.clientY - r.top) / r.height) * 2 + 1);
    rayon.setFromCamera(souris, camera);
    const h = rayon.intersectObjects(mailles, false)[0];
    if (!h?.uv) return null;
    const X = h.uv.x * LP, Y = h.uv.y * HP, piece = pieceA(X, Y);
    return piece ? { piece, x: X - traces[piece].o[0], y: Y - traces[piece].o[1] } : null;
  }
  function elementA(p) {
    if (!p) return null;
    return elementsVisibles().reverse().find((el) => {
      if (el.piece !== p.piece) return false;
      const a = (-el.rot * Math.PI) / 180, dx = p.x - el.x, dy = p.y - el.y, [l, h] = boite(el), m = 0.6;
      return Math.abs(dx * Math.cos(a) - dy * Math.sin(a)) <= l / 2 + m && Math.abs(dx * Math.sin(a) + dy * Math.cos(a)) <= h / 2 + m;
    });
  }
  let prise = null, survol = null, appui = null;
  // L'éditeur attend un clic sur le modèle (placer un point, choisir un pivot), ou la souris est sur une de ses flèches :
  // les logos et les textes ne réagissent plus, tout le clic revient à l'éditeur.
  const clicEditeur = () => !!document.querySelector('#rg-pt-placer.actif, #rg-pt-pivot.actif, .rg-vm-pivot.actif');
  const flechesEditeur = () => stage.scene.children.some((o) => o.isTransformControlsRoot && o.visible && (o.controls.dragging || o.controls.axis));
  scene.addEventListener('pointerdown', (e) => {
    if (e.target !== canvas || e.button !== 0 || !e.isPrimary || clicEditeur() || flechesEditeur()) { appui = null; return; }
    const p = viser(e), el = elementA(p);
    appui = { x: e.clientX, y: e.clientY };
    if (!el) return;
    e.stopImmediatePropagation();   // avant OrbitControls : la caméra ne tourne pas
    e.preventDefault(); document.activeElement?.blur?.();
    selectionner(el.id); prise = { el, dx: el.x - p.x, dy: el.y - p.y, id: e.pointerId };
    canvas.setPointerCapture(e.pointerId); canvas.style.cursor = 'grabbing';
  }, true);
  scene.addEventListener('pointermove', (e) => {
    if (prise && e.pointerId === prise.id) {
      e.stopImmediatePropagation();
      const p = viser(e);
      if (!p || !IMPRIMABLES.includes(p.piece)) return;
      const el = prise.el; el.touche = true;
      if (p.piece !== el.piece) { el.piece = p.piece; prise.dx = prise.dy = 0; }
      el.x = p.x + prise.dx; el.y = p.y + prise.dy;
      if (Math.abs(el.x) < 0.6) el.x = 0;   // aimant sur l'axe
      reglesElement.forEach((f) => f());
      changer();
    } else if (e.pointerType === 'mouse' && !e.buttons && e.target === canvas) survol = e;
  }, true);
  const lacher = (e) => {
    if (prise && e.pointerId === prise.id) { prise = null; canvas.style.cursor = ''; majElements(); return; }
    if (appui && e.target === canvas && Math.hypot(e.clientX - appui.x, e.clientY - appui.y) < 4) selectionner(null);
    appui = null;
  };
  scene.addEventListener('pointerup', lacher, true); scene.addEventListener('pointercancel', lacher, true);

  // ------------------------------------------------------------------ points d'intérêt (créés dans l'éditeur)
  const { pastilles, activerPoint, config } = api;
  const btnPoints = document.createElement('button');
  btnPoints.id = 'tx-btn-points'; btnPoints.className = 'outil';
  btnPoints.innerHTML = '<svg viewBox="0 0 24 24"><path d="M12 21s6.5-6 6.5-11a6.5 6.5 0 1 0-13 0c0 5 6.5 11 6.5 11Z"/><circle cx="12" cy="10" r="2.4"/></svg>';
  document.querySelector('#reinit').before(btnPoints);
  let pointsVisibles = T.pointsVisibles !== false;
  function montrerPoints(oui) {
    pointsVisibles = !!oui;
    if (!pointsVisibles && api.etat.point) activerPoint(null);
    document.body.classList.toggle('tx-sans-points', !pointsVisibles);
    btnPoints.setAttribute('aria-pressed', String(pointsVisibles));
    btnPoints.dataset.info = pointsVisibles ? 'Masquer les points d’intérêt' : 'Afficher les points d’intérêt';
    btnPoints.setAttribute('aria-label', btnPoints.dataset.info);
  }
  btnPoints.addEventListener('click', () => montrerPoints(!pointsVisibles));
  let nombrePoints = config.points?.length ?? 0;
  const suivrePoints = () => {
    const n = config.points?.length ?? 0;
    btnPoints.hidden = !n;
    if (n > nombrePoints && !pointsVisibles) montrerPoints(true);   // point ajouté dans l'éditeur : il doit se voir
    nombrePoints = n; derniereVue = '';
  };
  new MutationObserver(suivrePoints).observe(document.querySelector('#liste-points'), { childList: true });
  // un point placé de l'autre côté du maillot ne se voit pas au travers
  let derniereVue = '', prochain = 0;
  const rayonPt = new THREE.Raycaster(), posPt = new THREE.Vector3(), dirPt = new THREE.Vector3();
  const lieu = (e) => (e.noeud ? e.noeud.getWorldPosition(posPt).add(e.decalage) : posPt.copy(e.point));
  function derriere(e) {
    dirPt.copy(lieu(e)).sub(camera.position);
    const d = dirPt.length();
    rayonPt.set(camera.position, dirPt.normalize()); rayonPt.far = d - 0.015;
    return rayonPt.intersectObjects(mailles, false).length > 0;
  }
  function cacherPointsDerriere() {
    if (!pastilles.size || !pointsVisibles || performance.now() < prochain) return;
    const cle = `${camera.position.toArray().map((v) => v.toFixed(3))}|${[...pastilles.values()].map((e) => lieu(e).toArray().map((v) => v.toFixed(3))).join()}`;
    if (cle === derniereVue) return;
    derniereVue = cle; prochain = performance.now() + 90;
    for (const e of pastilles.values()) e.el.classList.toggle('tx-derriere', derriere(e));
  }
  // point sans vue propre, caché par le maillot : la caméra passe du bon côté
  addEventListener('visionneuse:point', (ev) => {
    const e = ev.detail && pastilles.get(ev.detail);
    if (!e || e.p.vue || !derriere(e)) return;
    const p = lieu(e);
    allerVue(Math.abs(p.x) > 0.19 ? (p.x > 0 ? 'mancheG' : 'mancheD') : p.z < 0 ? 'dos' : 'face');
  });
  // apparence des points (client et éditeur), puis panneau de l'éditeur adapté au configurateur
  suivreStyles(api.rendu);
  const depart = publiable(config, api.rendu);
  addEventListener('visionneuse:editeur', (e) => preparerEditeur({ ...e.detail, api, depart }));
  suivrePoints(); montrerPoints(pointsVisibles);

  // ------------------------------------------------------------------ cadrage : maillot centré dans la zone libre
  let cadre = '';
  function cadrer() {
    const w = canvas.clientWidth, h = canvas.clientHeight, p = racine.querySelector('.tx-panneau').getBoundingClientRect();
    const ed = document.querySelector('.reglages:not(.ferme)'), droite = ed ? w - ed.offsetLeft : 0;   // éditeur ouvert : zone libre entre les deux panneaux
    const cle = `${w}|${h}|${droite}|${Math.round(p.width)}|${Math.round(p.height)}|${mobile.matches}`;
    if (cle === cadre) return;
    cadre = cle;
    if (mobile.matches) camera.setViewOffset(w, h, 0, (h - p.top) / 2, w, h); else camera.setViewOffset(w, h, (droite - p.right) / 2, 0, w, h);
  }
  surImage(() => {
    cadrer(); rafraichir();
    if (survol) {
      if (!clicEditeur()) canvas.style.cursor = !flechesEditeur() && elementA(viser(survol)) ? 'grab' : '';   // sinon le curseur est celui de l'éditeur
      survol = null;
    }
    cacherPointsDerriere();
  });

  // ------------------------------------------------------------------ visuels du dossier
  async function photographier(vues, l = 900, h = 1080) {
    const sel = etat.selection; etat.selection = null; planSale = true; rafraichir();
    const garde = { p: camera.position.clone(), q: camera.quaternion.clone(), a: camera.aspect, v: camera.view && { ...camera.view }, r: renderer.getPixelRatio() };
    const sorties = [];
    renderer.setPixelRatio(1); renderer.setSize(l, h, false);
    camera.clearViewOffset(); camera.aspect = l / h;
    for (const id of vues) {
      const v = api.config.vues[id];
      camera.position.set(...v.position); camera.lookAt(new THREE.Vector3(...v.cible)); camera.updateProjectionMatrix(); camera.updateMatrixWorld();
      rendu.rendre(stage.scene, camera);
      const c = canevas(l, h), g = c.getContext('2d');
      g.fillStyle = '#eef1f6'; g.fillRect(0, 0, l, h); g.drawImage(canvas, 0, 0);   // lecture dans la même tâche que le rendu
      sorties.push(c);
    }
    renderer.setPixelRatio(garde.r); renderer.setSize(canvas.clientWidth, canvas.clientHeight, false);
    camera.position.copy(garde.p); camera.quaternion.copy(garde.q); camera.aspect = garde.a; camera.updateProjectionMatrix();
    cadre = ''; etat.selection = sel; planSale = true;
    return sorties;
  }
  function planImpression() {
    const l = Math.min(T.resolutionExport, 8192), c = canevas(l, Math.round((l * HP) / LP));
    composer(c.getContext('2d'), c.width, c.height, { coutures: false });
    return versBlob(c);
  }

  // ------------------------------------------------------------------ demande
  const D = $('dialogue'), F = $('formulaire'), conf = T.demande;
  $('confid').textContent = conf.confidentialite ?? '';
  for (const o of T.options ?? []) {
    const l = document.createElement('label'), s = document.createElement('select');
    l.className = 'tx-champ'; l.textContent = o.libelle; s.name = `opt_${o.id}`; s.append(...o.choix.map((c) => option(c))); l.append(s); $('options').append(l);
  }
  if (T.noteOptions) { const p = document.createElement('p'); p.className = 'tx-aide tx-note'; p.textContent = T.noteOptions; $('options').append(p); }
  for (const g of T.tailles) {
    const d = document.createElement('div'), t = document.createElement('p'); d.className = 'tx-groupe-tailles'; t.textContent = g.groupe; d.append(t);
    for (const x of g.tailles) {
      const l = document.createElement('label'), i = document.createElement('input');
      l.textContent = x; Object.assign(i, { type: 'number', min: 0, max: 999, inputMode: 'numeric', placeholder: '0' }); i.dataset.g = g.groupe; i.dataset.x = x; l.append(i); d.append(l);
    }
    $('tailles').append(d);
  }
  const quantites = () => [...$('tailles').querySelectorAll('input')].map((i) => ({ groupe: i.dataset.g, taille: i.dataset.x, nombre: clamp(Math.floor(+i.value) || 0, 0, 999) })).filter((q) => q.nombre);
  const total = () => quantites().reduce((s, q) => s + q.nombre, 0);
  $('tailles').addEventListener('input', () => { const n = total(); $('total').textContent = n ? `(${n} maillot${n > 1 ? 's' : ''})` : ''; });

  let apercus = [], dernier = null;
  $('demander').addEventListener('click', async () => {
    const perso = etat.parcours === 'perso';
    if (etat.parcours === 'import' && !etat.importe) { message('message', 'Ajoutez d’abord votre design, ou choisissez « Sur mesure » si vous n’en avez pas encore.', true); racine.querySelector('.tx-corps').scrollTop = 0; return; }
    if (perso && etat.brief.trim().length < 10 && !etat.inspirations.length) { message('message2', 'Décrivez votre idée en quelques mots, ou joignez au moins un fichier.', true); $('brief').focus(); return; }
    message('message2', '');
    $('d-titre').textContent = perso ? 'Votre demande de design' : 'Votre demande de devis';
    F.hidden = false; $('fin').hidden = true; $('erreur').hidden = true;
    $('droits').hidden = !fichiersClient().length;
    if (!F.elements.club.value && etat.textes.club !== clubPropose) F.elements.club.value = etat.textes.club;
    apercus = perso ? [] : await photographier(['face', 'dos']);
    $('apercus').replaceChildren(...apercus); $('apercus').hidden = !apercus.length; D.classList.toggle('sans-apercu', !apercus.length);
    D.showModal();
  });
  const fermer = () => D.close();
  $('d-fermer').addEventListener('click', fermer); $('fin-fermer').addEventListener('click', fermer);
  function fichiersClient() {
    if (etat.parcours === 'perso') return [...etat.inspirations];
    const l = logos.filter((o) => o.fichier).map((o) => o.fichier);
    if (etat.parcours === 'import' && etat.importe) l.unshift(etat.importe.fichier);
    return [...new Set(l)];
  }
  const nomCouleur = (h) => T.palette.find((p) => p.hex.toLowerCase() === h)?.nom ?? '';
  function decrire() {
    const p = etat.parcours, v = new FormData(F), val = (n) => String(v.get(n) ?? '').trim(), u = rolesUtiles();
    return {
      reference: reference(), date: new Date().toISOString(), type: p,
      typeLibelle: { liste: 'Design de la liste', import: 'Design fourni par le client', perso: 'Création sur mesure' }[p],
      modele: T.modele,
      design: p === 'liste' ? `${designs.get(etat.design).nom}${designs.get(etat.design).enImage ? ' (catalogue New Team)' : ''}` : p === 'import' ? `${etat.importe.fichier.name} (${etat.importe.type === 'gabarit' ? 'au format du gabarit' : `image placée : ${etat.cibleImport}`})` : 'à créer',
      couleurs: u.map((i) => ({ role: ROLES[i], nom: nomCouleur(etat.couleurs[i]), hex: etat.couleurs[i] })),
      textes: p === 'perso' ? undefined : { ...etat.textes, police: etat.police },
      elements: p === 'perso' ? undefined : elements().map((e) => ({ nom: e.nom, piece: e.piece, x_cm: +e.x.toFixed(1), y_cm: +e.y.toFixed(1), [e.img ? 'largeur_cm' : 'hauteur_cm']: +(e.img ? e.l : e.h).toFixed(1), rotation: e.rot })),
      logoMaison: p === 'perso' || !logoMaison ? undefined : { nom: logoMaison.nom, present: logos.some((l) => l.maison) },
      options: (T.options ?? []).map((o) => ({ libelle: o.libelle, valeur: val(`opt_${o.id}`) })),
      quantites: quantites(), total: total(), brief: p === 'perso' ? etat.brief.trim() : undefined,
      contact: { nom: val('nom'), club: val('club'), email: val('email'), telephone: val('telephone'), message: val('message') },
      droitsConfirmes: fichiersClient().length ? v.get('droits') === 'on' : undefined, piege: val('piege'),
    };
  }
  F.addEventListener('submit', async (e) => {
    e.preventDefault();
    const er = $('erreur'), dire = (t, champ) => { er.textContent = t; er.hidden = false; champ?.focus(); };
    er.hidden = true;
    for (const c of F.querySelectorAll('[aria-invalid]')) c.removeAttribute('aria-invalid');
    const { nom, email, droits } = F.elements;
    if (!nom.value.trim()) { nom.setAttribute('aria-invalid', 'true'); return dire('Indiquez votre nom.', nom); }
    if (!email.value.trim() || !email.checkValidity()) { email.setAttribute('aria-invalid', 'true'); return dire('Indiquez une adresse e-mail valide, pour recevoir la réponse.', email); }
    const fichiers = fichiersClient();
    if (fichiers.length && !droits.checked) return dire('Confirmez que vous avez le droit d’utiliser les visuels transmis.', droits);
    const b = $('envoyer'); b.disabled = true; b.textContent = 'Préparation…';
    try {
      if (!dernier || dernier.echec !== true) dernier = { d: decrire() };
      else { const ref = dernier.d.reference; dernier = { d: { ...decrire(), reference: ref } }; }   // nouvel essai : même référence
      const visuels = {};
      if (apercus.length) {
        visuels['apercu_face.png'] = await versBlob(apercus[0]); visuels['apercu_dos.png'] = await versBlob(apercus[1]);
        visuels['plan_provisoire.png'] = await planImpression();
      }
      dernier.zip = await construireZip(dernier.d, { visuels, fichiers });
      b.textContent = 'Envoi…';
      const r = await envoyer(conf, dernier.d, dernier.zip);
      finir(r.statut);
    } catch (err) {
      console.error('[textile] envoi', err);
      if (dernier) dernier.echec = true;
      dire(`L’envoi n’a pas abouti (${err.message}). Vos choix sont conservés : réessayez dans un instant.`);
    } finally { b.disabled = false; b.textContent = 'Envoyer la demande'; }
  });
  function finir(statut) {
    const t = {
      envoye: ['Demande envoyée', 'Nous revenons vers vous avec une réponse. Gardez cette référence :'],
      email: ['Il reste une étape', 'Votre messagerie s’ouvre avec un message prêt. Joignez-y le dossier ZIP qui vient d’être téléchargé, puis envoyez.'],
      demo: ['Démonstration : rien n’a été envoyé', 'L’envoi n’est pas encore raccordé. Le dossier ci-dessous contient exactement ce que l’équipe recevra.'],
    }[statut];
    $('fin-titre').textContent = t[0]; $('fin-texte').textContent = t[1]; $('fin-ref').textContent = dernier.d.reference;
    F.hidden = true; $('fin').hidden = false; $('fin-titre').focus();
    emettre('demande', { reference: dernier.d.reference, statut });
  }
  $('fin-zip').addEventListener('click', () => telecharger(dernier.zip, `${dernier.d.reference}.zip`));

  // ------------------------------------------------------------------ API iframe
  let attente = 0;
  function emettre(type = 'textile', extra) {
    if (window.parent === window) return;
    const envoi = () => window.parent.postMessage({ source: 'visionneuse', type, parcours: etat.parcours, design: etat.design, couleurs: [...etat.couleurs], textes: { ...etat.textes }, ...extra }, '*');
    if (type !== 'textile') { envoi(); return; }
    clearTimeout(attente); attente = setTimeout(envoi, 150);
  }
  addEventListener('message', (e) => {
    if (e.source !== window.parent || window.parent === window) return;
    const m = e.data;
    if (!m || typeof m !== 'object') return;
    if (m.type === 'design') { choisirParcours('liste'); choisirDesign(m.id); }
    else if (m.type === 'parcours') choisirParcours(m.id);
    else if (m.type === 'points') montrerPoints(!!m.valeur);
    else if (m.type === 'couleurs' && Array.isArray(m.valeurs)) {
      m.valeurs.slice(0, 5).forEach((h, i) => { if (/^#[0-9a-f]{6}$/i.test(h)) etat.couleurs[i] = h.toLowerCase(); });
      majCouleurs(); majVignettes(); changer(true);
    } else if (m.type === 'textes' && m.valeurs) {
      for (const k of ['club', 'nom', 'numero']) if (typeof m.valeurs[k] === 'string') { etat.textes[k] = m.valeurs[k].slice(0, $(`t-${k}`).maxLength); $(`t-${k}`).value = etat.textes[k]; }
      majElements(); changer();
    }
  });

  await choisirDesign(premier.id); choisirParcours('liste'); majImport();
  cadrer(); rafraichir();
  window.textile = { etat, textes, logos, photographier, planImpression, decrire, recapitulatif };   // contrôle et tests
}
