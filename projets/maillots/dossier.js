// Dossier de demande : archive ZIP (visuels, fichiers d'origine, récapitulatif) et envoi.
import { zipSync, strToU8 } from 'three/addons/libs/fflate.module.js';

const net = (s) => String(s ?? '').normalize('NFD').replace(/[̀-ͯ]/g, '').replace(/[^\w.-]+/g, '_').replace(/^[_.]+|_+$/g, '').slice(0, 80) || 'fichier';
const octets = async (b) => new Uint8Array(await b.arrayBuffer());

export function reference() {
  const d = new Date(), z = (n) => String(n).padStart(2, '0');
  const lettres = 'ABCDEFGHJKLMNPQRSTUVWXYZ23456789';
  const h = [...crypto.getRandomValues(new Uint8Array(4))].map((x) => lettres[x % lettres.length]).join('');
  return `NT-${z(d.getFullYear() % 100)}${z(d.getMonth() + 1)}${z(d.getDate())}-${h}`;
}

export function recapitulatif(d) {
  const l = [`DEMANDE ${d.reference}`, `Créée le ${new Date(d.date).toLocaleString('fr-FR')}`, ''];
  const ajout = (t, v) => { if (v !== undefined && v !== null && v !== '') l.push(`${t} : ${v}`); };
  ajout('Type', d.typeLibelle); ajout('Club', d.contact.club); ajout('Contact', d.contact.nom);
  ajout('E-mail', d.contact.email); ajout('Téléphone', d.contact.telephone);
  l.push('');
  ajout('Modèle', d.modele); ajout('Design', d.design);
  if (d.couleurs?.length) ajout('Couleurs', d.couleurs.map((c) => `${c.role} ${c.nom ? `${c.nom} ` : ''}${c.hex}`).join(' · '));
  for (const o of d.options ?? []) ajout(o.libelle, o.valeur);
  ajout('Nom du club au dos', d.textes?.club); ajout('Exemple de prénom', d.textes?.nom); ajout('Exemple de numéro', d.textes?.numero);
  ajout('Police', d.textes?.police);
  if (d.logoMaison) ajout(d.logoMaison.nom, d.logoMaison.present ? 'conservé' : 'retiré par le client');
  l.push('', `QUANTITÉS (total ${d.total})`);
  for (const q of d.quantites) l.push(`  ${q.groupe} ${q.taille} : ${q.nombre}`);
  if (!d.quantites.length) l.push('  non précisées');
  if (d.brief) l.push('', 'BRIEF', d.brief);
  if (d.contact.message) l.push('', 'MESSAGE', d.contact.message);
  if (d.fichiers?.length) l.push('', 'FICHIERS JOINTS', ...d.fichiers.map((f) => `  ${f}`));
  l.push('', 'Les visuels sont des aperçus. Le placement définitif se fait sur le patron du fabricant.');
  return l.join('\r\n');
}

export async function construireZip(d, { visuels, fichiers }) {
  const z = {}, pris = new Set();
  d.fichiers = [];
  for (const f of fichiers) {
    let n = net(f.name), i = 2;
    while (pris.has(n.toLowerCase())) n = net(`${i++}_${f.name}`);
    pris.add(n.toLowerCase());
    z[`fichiers_client/${n}`] = [await octets(f), { level: 0 }];
    d.fichiers.push(n);
  }
  for (const [n, b] of Object.entries(visuels)) if (b) z[n] = [await octets(b), { level: 0 }];
  z['recapitulatif.txt'] = strToU8(`﻿${recapitulatif(d)}`);
  z['demande.json'] = strToU8(JSON.stringify(d, null, 1));
  return new Blob([zipSync(z)], { type: 'application/zip' });
}

export function telecharger(blob, nom) {
  const a = document.createElement('a');
  a.href = URL.createObjectURL(blob); a.download = nom;
  document.body.append(a); a.click(); a.remove();
  setTimeout(() => URL.revokeObjectURL(a.href), 60000);
}

export async function envoyer(conf, d, zip) {
  if (conf.mode === 'http') {
    const f = new FormData();
    f.append('demande', JSON.stringify(d));
    f.append('dossier', zip, `${d.reference}.zip`);
    f.append('site_web', d.piege ?? '');
    const stop = new AbortController(), t = setTimeout(() => stop.abort(), 120000);
    try {
      const r = await fetch(conf.url, { method: 'POST', body: f, signal: stop.signal });
      const j = await r.json().catch(() => ({}));
      if (!r.ok || !j.ok) throw new Error(j.erreur || `réponse ${r.status}`);
      return { statut: 'envoye' };
    } finally { clearTimeout(t); }
  }
  if (conf.mode === 'email' && conf.email) {
    telecharger(zip, `${d.reference}.zip`);
    const corps = `${recapitulatif(d).slice(0, 1500)}\r\n\r\nMerci de joindre le fichier ${d.reference}.zip qui vient d'être téléchargé.`;
    location.href = `mailto:${encodeURIComponent(conf.email)}?subject=${encodeURIComponent(`Demande de maillots ${d.reference}`)}&body=${encodeURIComponent(corps)}`;
    return { statut: 'email' };
  }
  return { statut: 'demo' };
}
