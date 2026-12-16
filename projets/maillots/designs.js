// Designs paramétriques du configurateur textile.
// dessiner(g, piece, c) : g = contexte 2D en centimètres, origine au point d'encolure de la pièce
// (x = 0 au milieu, y vers le bas), déjà découpé au contour de la pièce avec fond perdu.
// c = [principale, secondaire, accent]. Pièces : devant, dos, mancheG, mancheD (porteur), bordG, bordD, col.
// Raccord des côtés : le bord x = +TOUR du devant touche le bord x = −TOUR du dos, à la même hauteur y.
// Un motif continu s'écrit donc avec s = x sur le devant et s = x + 2·TOUR sur le dos, périodique sur 4·TOUR.

const TOUR = 23.8;
const corps = (p) => p === 'devant' || p === 'dos';
const bord = (p) => p === 'bordG' || p === 'bordD' || p === 'col';
const fond = (g, c) => { g.fillStyle = c; g.fillRect(-80, -30, 160, 160); };
const S = (p, x) => (p === 'dos' ? x + 2 * TOUR : x);
function poly(g, c, pts) {
  g.fillStyle = c; g.beginPath();
  pts.forEach(([x, y], i) => (i ? g.lineTo(x, y) : g.moveTo(x, y)));
  g.closePath(); g.fill();
}
// suite pseudo-aléatoire fixe : même dessin à chaque affichage
function alea(graine) { let a = graine; return () => { a = (a * 16807) % 2147483647; return a / 2147483647; }; }

export const DESIGNS = [
  {
    id: 'mariniere', nom: 'Marinière', couleurs: ['#1b1b45', '#ffffff', '#e83f8e'],
    dessiner(g, p, c) {
      if (bord(p)) return fond(g, c[1]);
      fond(g, c[0]);
      if (p !== 'devant') return;
      for (let i = 0; i < 8; i++) { g.fillStyle = i === 4 ? c[2] : c[1]; g.fillRect(-40, 2 + i * 4.15, 80, 2); }
    },
  },
  {
    id: 'classique', nom: 'Classique', couleurs: ['#c8102e', '#ffffff', '#10163f'],
    dessiner(g, p, c) { fond(g, bord(p) ? c[2] : corps(p) ? c[0] : c[1]); },
  },
  {
    id: 'rayures', nom: 'Rayures', couleurs: ['#ffffff', '#0b5fd0', '#10163f'],
    dessiner(g, p, c) {
      if (bord(p)) return fond(g, c[2]);
      fond(g, corps(p) ? c[0] : c[1]);
      if (!corps(p)) return;
      const pas = (2 * TOUR) / 6;
      g.fillStyle = c[1];
      for (let i = -5; i <= 5; i++) g.fillRect(i * pas - pas / 4, -5, pas / 2, 95);
    },
  },
  {
    id: 'chevron', nom: 'Chevron', couleurs: ['#111111', '#f7c600', '#ffffff'],
    dessiner(g, p, c) {
      if (bord(p)) return fond(g, c[1]);
      fond(g, c[0]);
      if (!corps(p)) return;
      const v = (y, h, col) => poly(g, col, [[-34, y - 15.3], [0, y], [34, y - 15.3], [34, y + h - 15.3], [0, y + h], [-34, y + h - 15.3]]);
      v(27, 7.5, c[1]); v(36.3, 1.7, c[2]); v(39.8, 0.8, c[2]);
    },
  },
  {
    id: 'echarpe', nom: 'Écharpe', couleurs: ['#ffffff', '#c8102e', '#10163f'],
    dessiner(g, p, c) {
      if (bord(p)) return fond(g, c[1]);
      fond(g, c[0]);
      if (!corps(p)) return;
      const m = p === 'dos' ? -1 : 1, pente = 1.18;
      const bande = (d0, d1, col) => poly(g, col, [[-40, d0 - 40 * pente], [40, d0 + 40 * pente], [40, d1 + 40 * pente], [-40, d1 - 40 * pente]].map(([x, y]) => [x * m, y]));
      bande(20, 46, c[2]); bande(22.4, 43.6, c[1]);
    },
  },
  {
    id: 'eclats', nom: 'Éclats', couleurs: ['#07483f', '#0c8a68', '#f5cb3a'],
    dessiner(g, p, c) {
      if (bord(p)) return fond(g, c[2]);
      fond(g, corps(p) ? c[0] : c[1]);
      if (!corps(p)) return;
      // symétrique autour de la couture de côté : les éclats se rejoignent en pointe
      const m = p === 'dos' ? -1 : 1, r = alea(77);
      for (let i = 0; i < 25; i++) {
        const y = 8 + i * 3.6, e = 0.6 + r() * 2, x1 = -8 + r() * 34, y1 = y - 2 - r() * 7;
        poly(g, i % 3 ? c[1] : c[2], [[-30 * m, y + 18], [x1 * m, y1], [-30 * m, y + 18 + e * 2]]);
      }
    },
  },
  {
    id: 'degrade', nom: 'Dégradé', couleurs: ['#e83f8e', '#f6a12b', '#ffffff'],
    dessiner(g, p, c) {
      if (bord(p)) return fond(g, c[2]);
      fond(g, c[0]);
      if (!corps(p)) return;
      // trame de points qui grossissent vers le bas ; pas entier sur le tour pour le raccord des côtés
      const n = 34, pas = (4 * TOUR) / n, ph = pas * 0.87;
      g.fillStyle = c[1]; g.beginPath();
      for (let j = 0; j < 42; j++) {
        const y = 14 + j * ph, r = Math.min(1.75, Math.max(0, (y - 16) / 46) * 1.75);
        if (r < 0.06) continue;
        for (let i = -11; i <= 11; i++) { const x = (i + (j % 2) / 2) * pas; g.moveTo(x + r, y); g.arc(x, y, r, 0, 7); }
      }
      g.fill();
    },
  },
  {
    id: 'damier', nom: 'Damier', couleurs: ['#c8102e', '#ffffff', '#1b4fa8'],
    dessiner(g, p, c) {
      if (bord(p)) return fond(g, c[2]);
      fond(g, c[0]);
      if (!corps(p)) return;
      const t = (2 * TOUR) / 8;
      g.fillStyle = c[1];
      for (let j = 0; j < 14; j++) for (let i = -5; i < 5; i++) if ((i + j) & 1) g.fillRect(i * t, j * t - 0.8, t + 0.02, t + 0.02);
    },
  },
  {
    id: 'miparti', nom: 'Mi-parti', couleurs: ['#6b1030', '#8fc7ea', '#ffffff'],
    dessiner(g, p, c) {
      if (bord(p)) return fond(g, c[2]);
      if (p === 'mancheG') return fond(g, c[0]);
      if (p === 'mancheD') return fond(g, c[1]);
      const m = p === 'dos' ? -1 : 1;   // moitié droite du porteur en principale, devant et dos
      fond(g, c[1]); g.fillStyle = c[0]; g.fillRect(m > 0 ? -60 : 0, -10, 60, 110);
    },
  },
  {
    id: 'courbes', nom: 'Courbes', couleurs: ['#ffffff', '#f0532d', '#10163f'],
    dessiner(g, p, c) {
      if (bord(p)) return fond(g, c[1]);
      fond(g, c[0]);
      g.strokeStyle = c[1]; g.lineWidth = 0.55; g.lineCap = 'round';
      const w = (2 * Math.PI) / (4 * TOUR);
      for (let k = -1; k < 26; k++) {
        g.beginPath();
        for (let x = -30; x <= 30; x += 0.5) {
          const s = S(p, x), y = 2 + k * 3.2 + 1.7 * Math.sin(3 * w * s + k * 0.42) + 0.9 * Math.sin(5 * w * s - k * 0.27);
          if (x === -30) g.moveTo(x, y); else g.lineTo(x, y);
        }
        g.stroke();
      }
    },
  },
  {
    id: 'epaules', nom: 'Épaules', couleurs: ['#0c8a4a', '#ffffff', '#111111'],
    dessiner(g, p, c) {
      if (bord(p)) return fond(g, c[2]);
      fond(g, corps(p) ? c[0] : c[1]);
      if (!corps(p)) return;
      poly(g, c[2], [[-40, -9], [0, 21.6], [40, -9], [40, -20], [-40, -20]]);
      poly(g, c[1], [[-40, -11], [0, 19.4], [40, -11], [40, -20], [-40, -20]]);
    },
  },
  {
    id: 'alveoles', nom: 'Alvéoles', couleurs: ['#111111', '#5b2a86', '#a6cf2c'],
    dessiner(g, p, c) {
      if (bord(p)) return fond(g, c[2]);
      fond(g, corps(p) ? c[0] : c[1]);
      if (!corps(p)) return;
      // hexagones pleins en haut, qui rétrécissent vers le bas ; pas entier sur le tour
      const pas = (4 * TOUR) / 16, ph = pas * Math.sqrt(3) / 2, R = pas / Math.sqrt(3);
      for (let j = -1; j < 14; j++) {
        const y = j * ph + 2, k = Math.min(0.93, 1.08 - y / 62);
        if (k < 0.12) continue;
        for (let i = -6; i <= 6; i++) {
          const x = (i + (((j % 2) + 2) % 2) / 2) * pas;
          poly(g, (i * 7 + j * 5) % 11 === 0 && y > 8 ? c[2] : c[1], [0, 1, 2, 3, 4, 5].map((n) => [x + R * k * Math.sin((n * Math.PI) / 3), y + R * k * Math.cos((n * Math.PI) / 3)]));
        }
      }
    },
  },
  {
    id: 'planches', nom: 'Planches manga', couleurs: ['#ffffff', '#111111', '#e83f8e'],
    dessiner(g, p, c, police) {
      if (bord(p)) return fond(g, c[1]);
      if (!corps(p)) return fond(g, c[2]);
      planche(g, c, p === 'dos' ? PAGE_DOS : PAGE_DEVANT, police);
    },
  },
];

// ---- « Planches manga » : création originale, sans personnage ni texte existant ------------------
// Chaque case : [type, x0, y0, x1, y1, décalage bas] en cm ; le décalage incline le bord inférieur.
const PAGE_DEVANT = [
  ['focus', -27, -4, 4, 15, 2], ['trame', 5, -4, 27, 13, -2], ['volcan', -27, 18, 7, 37, -3], ['vitesse', 8, 14, 27, 33, 3],
  ['cri', -27, 35, -3, 55, 2], ['ballon', -2, 37, 27, 58, -2], ['but', -27, 58, 9, 79, 0], ['eclair', 10, 57, 27, 79, 0],
];
const PAGE_DOS = [
  ['vitesse', -27, -4, 0, 16, -2], ['volcan', 1, -4, 27, 18, 2], ['ballon', -27, 17, 3, 38, 2], ['eclair', 4, 21, 27, 40, -3],
  ['focus', -27, 41, 6, 58, -2], ['cri', 7, 41, 27, 60, 1], ['trame', -27, 59, -4, 79, 0], ['but', -3, 60, 27, 79, 0],
];
function planche(g, c, page, police) {
  fond(g, c[0]);
  page.forEach(([type, x0, y0, x1, y1, d], n) => {
    const r = alea(31 + n * 97 + Math.round(x0 * 7 + y1)), cx = (x0 + x1) / 2, cy = (y0 + y1) / 2, l = x1 - x0, h = y1 - y0;
    const cadre = () => { g.beginPath(); g.moveTo(x0, y0); g.lineTo(x1, y0); g.lineTo(x1, y1 + d); g.lineTo(x0, y1); g.closePath(); };
    g.save(); cadre(); g.clip();
    CASES[type](g, c, { r, cx, cy, l, h, x0, y0, x1, y1: y1 + Math.max(0, d), police });
    g.restore();
    cadre(); g.strokeStyle = c[1]; g.lineWidth = 0.42; g.lineJoin = 'miter'; g.stroke();
  });
}
const points = (g, col, x0, y0, x1, y1, taille) => {   // trame de points, dégradée vers le haut
  g.fillStyle = col; g.beginPath();
  for (let j = 0, y = y1; y > y0; y -= 0.62, j++) {
    const t = taille * (0.15 + 0.85 * (y - y0) / (y1 - y0));
    for (let x = x0 + (j % 2) * 0.36; x < x1; x += 0.72) { g.moveTo(x + t, y); g.arc(x, y, t, 0, 7); }
  }
  g.fill();
};
const rayons = (g, col, cx, cy, trou, n, r) => {        // lignes de concentration autour d'un centre
  for (let i = 0; i < n; i++) {
    const a = ((i + r() * 0.7) / n) * 2 * Math.PI, e = 0.006 + r() * 0.03, d = trou * (0.85 + r() * 0.8);
    poly(g, col, [[cx + Math.cos(a) * d, cy + Math.sin(a) * d * 0.8], [cx + Math.cos(a - e) * 50, cy + Math.sin(a - e) * 50], [cx + Math.cos(a + e) * 50, cy + Math.sin(a + e) * 50]]);
  }
};
const etoile = (g, col, cx, cy, R, n, r, plat = 0.75) => poly(g, col, Array.from({ length: n * 2 }, (_, i) => {
  const a = (i / (n * 2)) * 2 * Math.PI, k = i % 2 ? R * (0.58 + r() * 0.1) : R * (0.88 + r() * 0.3); return [cx + Math.cos(a) * k, cy + Math.sin(a) * k * plat];
}));
function mot(g, c, t, x, y, h, angle, police, lmax) {
  g.save(); g.translate(x, y); g.rotate(angle); g.font = `100px ${police}`; g.textAlign = 'center'; g.lineJoin = 'round';
  const k = Math.min(h / 100, lmax / g.measureText(t).width); g.scale(k, k);
  g.strokeStyle = c[1]; g.lineWidth = 22; g.strokeText(t, 0, 36); g.strokeStyle = c[0]; g.lineWidth = 9; g.strokeText(t, 0, 36); g.fillStyle = c[2]; g.fillText(t, 0, 36); g.restore();
}
function balle(g, c, x, y, R, a0) {
  g.save(); g.beginPath(); g.arc(x, y, R, 0, 7); g.fillStyle = c[0]; g.fill(); g.clip();
  const pent = (px, py, k, a) => poly(g, c[1], [0, 1, 2, 3, 4].map((i) => [px + R * k * Math.cos(a + i * 1.2566), py + R * k * Math.sin(a + i * 1.2566)]));
  pent(x, y, 0.34, a0); g.strokeStyle = c[1]; g.lineWidth = R * 0.05;
  for (let i = 0; i < 5; i++) {
    const a = a0 + i * 1.2566; pent(x + R * 0.98 * Math.cos(a), y + R * 0.98 * Math.sin(a), 0.33, a + Math.PI);
    g.beginPath(); g.moveTo(x + R * 0.34 * Math.cos(a), y + R * 0.34 * Math.sin(a)); g.lineTo(x + R * 0.66 * Math.cos(a), y + R * 0.66 * Math.sin(a)); g.stroke();
  }
  g.restore(); g.beginPath(); g.arc(x, y, R, 0, 7); g.strokeStyle = c[1]; g.lineWidth = R * 0.08; g.stroke();
}
const CASES = {
  focus(g, c, k) { rayons(g, c[1], k.cx, k.cy, 5, 110, k.r); etoile(g, c[2], k.cx, k.cy, 3.4, 11, k.r, 0.9); etoile(g, c[0], k.cx, k.cy, 1.9, 9, k.r, 0.9); },
  trame(g, c, k) { points(g, c[2], k.x0, k.y0, k.x1, k.y1, 0.34); g.strokeStyle = c[1]; g.lineWidth = 0.3; for (let i = 0; i < 4; i++) { g.beginPath(); g.ellipse(k.cx, k.y1 + 1, 4 + i * 4, 3 + i * 3.6, 0, Math.PI, 0); g.stroke(); } },
  vitesse(g, c, k) {
    for (let i = 0; i < 46; i++) { const y = k.y0 + k.r() * (k.h + 10) - 2, e = 0.06 + k.r() * 0.4, x = k.x0 + k.r() * k.l * 0.7; poly(g, i % 6 ? c[1] : c[2], [[x, y], [k.x1 + 2, y - 6 - e], [k.x1 + 2, y - 6 + e]]); }
  },
  volcan(g, c, k) {      // chaîne des volcans, soleil et fumée
    points(g, c[1], k.x0, k.y0, k.x1, k.y1, 0.16);
    g.fillStyle = c[2]; g.beginPath(); g.arc(k.cx + k.l * 0.2, k.y0 + k.h * 0.36, k.h * 0.24, 0, 7); g.fill();
    const b = k.y1 + 1, mont = (x, l, h, col) => { g.beginPath(); g.moveTo(x - l, b); g.quadraticCurveTo(x - l * 0.35, b - h * 0.45, x - l * 0.13, b - h); g.lineTo(x - l * 0.04, b - h * 0.93); g.lineTo(x + l * 0.06, b - h * 0.97); g.lineTo(x + l * 0.14, b - h); g.quadraticCurveTo(x + l * 0.4, b - h * 0.4, x + l, b); g.closePath(); g.fillStyle = col; g.fill(); g.strokeStyle = c[1]; g.lineWidth = 0.35; g.stroke(); };
    mont(k.cx + k.l * 0.34, k.l * 0.42, k.h * 0.42, c[0]); mont(k.cx - k.l * 0.14, k.l * 0.5, k.h * 0.72, c[1]);
    g.strokeStyle = c[0]; g.lineWidth = 0.22; for (let i = 0; i < 9; i++) { const x = k.cx - k.l * 0.14 + (i - 4) * k.l * 0.022; g.beginPath(); g.moveTo(x, b - k.h * 0.6); g.quadraticCurveTo(x + (i - 4) * 0.4, b - k.h * 0.35, x + (i - 4) * 1.5, b); g.stroke(); }
    g.fillStyle = c[0]; g.strokeStyle = c[1]; g.lineWidth = 0.3;
    for (const [x, y, R] of [[0, 1, 1.1], [-1.2, 2.5, 1.5], [0.8, 3.6, 1.7], [-1, 5.2, 2]]) { g.beginPath(); g.arc(k.cx - k.l * 0.14 + x, b - k.h * 0.74 - y, R, 0, 7); g.fill(); g.stroke(); }
  },
  cri(g, c, k) { g.fillStyle = c[1]; g.fillRect(k.x0, k.y0, k.l, k.h + 6); k.cx -= Math.sign(k.cx) * 4; rayons(g, c[0], k.cx, k.cy, 7, 60, k.r); etoile(g, c[0], k.cx, k.cy, Math.min(k.l, k.h) * 0.55, 12, k.r); mot(g, c, 'ALLEZ !', k.cx, k.cy, 7, -0.12, k.police, Math.min(k.l * 0.62, 15)); },
  ballon(g, c, k) {
    points(g, c[2], k.x0, k.cy, k.x1, k.y1, 0.3);
    const R = k.h * 0.3, x = k.cx + k.l * 0.12, y = k.cy - k.h * 0.04;
    for (let i = 0; i < 24; i++) { const o = (i / 23 - 0.5) * 2 * R, e = 0.05 + k.r() * 0.22; poly(g, c[1], [[x, y + o - e], [x, y + o + e], [k.x0 - 2 + k.r() * 6, y + o * 1.5 + 5]]); }
    balle(g, c, x, y, R, 0.4);
  },
  but(g, c, k) { k.cx -= Math.sign(k.cx) * 2; rayons(g, c[2], k.cx, k.cy, 4, 70, k.r); etoile(g, c[1], k.cx, k.cy, Math.min(k.l, k.h * 1.3) * 0.6, 14, k.r, 0.62); mot(g, c, 'BUUUT !', k.cx, k.cy, 10, -0.1, k.police, k.l * 0.7); },
  eclair(g, c, k) {
    g.fillStyle = c[1]; g.fillRect(k.x0, k.y0, k.l, k.h + 6);
    const z = [[0.55, -0.1], [0.2, 0.52], [0.46, 0.5], [0.3, 1.1], [0.86, 0.38], [0.56, 0.42], [0.8, -0.1]].map(([a, b]) => [k.x0 + a * k.l, k.y0 + b * k.h]);
    g.lineJoin = 'miter'; g.strokeStyle = c[0]; g.lineWidth = 1.1; g.beginPath(); z.forEach(([a, b], i) => (i ? g.lineTo(a, b) : g.moveTo(a, b))); g.closePath(); g.stroke(); poly(g, c[2], z);
  },
};
