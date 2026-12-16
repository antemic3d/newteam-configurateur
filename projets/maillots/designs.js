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
];
