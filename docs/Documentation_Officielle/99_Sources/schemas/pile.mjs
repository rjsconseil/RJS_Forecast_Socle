// La vue éclatée commune aux documents V3 : des couches empilées en perspective, de bas en haut.
// Sur la couverture (fond sombre) avec ses légendes ; sur une page de partie (fond clair) avec une couche mise en avant.
import { Iso } from '../outils/iso.mjs';

const TONS = {
  indigo: ['#a5b4fc', '#6366f1', '#4f46e5', '#e0e7ff'], nuit: ['#312e81', '#1e1b4b', '#17153b', '#6366f1'], bleu: ['#8fb0fa', '#4a74dd', '#3458bd', '#dbeafe'],
  vert: ['#8fd5cb', '#2a9d8f', '#1f7f74', '#d8f3ee'], orange: ['#fdba74', '#ea580c', '#c2410c', '#ffedd5'], violet: ['#c4b5fd', '#7c3aed', '#6d28d9', '#ede9fe'],
  rose: ['#f0abfc', '#c026d3', '#a21caf', '#fae8ff'], ambre: ['#fcd34d', '#d97706', '#b45309', '#fef3c7'], gris: ['#cbd5e1', '#64748b', '#475569', '#f1f5f9'],
  pomme: ['#86efac', '#16a34a', '#15803d', '#dcfce7'], ciel: ['#7dd3fc', '#0284c7', '#0369a1', '#e0f2fe'], rouge: ['#fda4af', '#e11d48', '#be123c', '#ffe4e6'],
};

/**
 * @param {{ cle: string, blocs: [string, string][], retrait?: number, titre?: string, sous?: string }[]} couches de bas en haut ;
 *   un bloc = [nom, ton] ; `retrait` rétrécit la couche (le collier CHUB).
 */
export function pile(couches, { clair = false, avant = null } = {}) {
  const n = couches.length;
  const f = clair ? 0.5 : 0.88;
  const ecart = Math.min(84, 380 / n);
  const haut = ecart * 0.52;
  const d = new Iso(clair ? 390 : 794, clair ? 400 : 640, { ox: clair ? 142 : 244, oy: clair ? 258 : 400, echelle: f });
  const fil = clair ? 'rgba(30,27,75,' : 'rgba(255,255,255,';
  const pale = ['rgba(255,255,255,.72)', 'rgba(255,255,255,.52)', 'rgba(255,255,255,.38)', `${fil}.22)`];
  couches.forEach((c, i) => {
    const vif = !avant || avant.includes(c.cle);
    const z = i * ecart - 24;
    const r = c.retrait ?? 0;
    const total = 320 - 2 * r;
    const l = total / c.blocs.length;
    if (i) for (const x of [96, 224]) d.trait([[x, 86, z - ecart + haut], [x, 86, z]], clair ? 'rgba(67,56,202,.45)' : 'rgba(255,255,255,.5)', { epais: 1.2 });
    c.blocs.forEach(([nom, ton], k) => {
      const jeu = c.blocs.length > 1 ? 4 : 0;
      const x = r + k * l + jeu;
      d.volume(x, r / 2, z, l - 2 * jeu, 172 - r, haut, vif ? TONS[ton] : pale, { epais: 1 });
      const taille = Math.min(17, ((l - 14) / nom.length) * 1.65);
      d.texte('gauche', x + (l - 2 * jeu) / 2, 172 - r / 2, z + haut / 2, nom, { taille: taille * f, graisse: 700, couleur: vif ? 'rgba(255,255,255,.97)' : `${fil}.3)` });
    });
  });
  if (!clair) {
    const bas = 596;
    couches.forEach((c, i) => {
      if (!c.titre) return;
      const y = Math.round(bas - i * ((bas - 60) / Math.max(1, n - 1)));
      d.legende([320 - (c.retrait ?? 0), 86, i * ecart - 24 + haut / 2], 540, y, c.titre, c.sous ?? '', { taille: 12.2 });
    });
  }
  return d.html({ style: 'margin:0;' });
}

/** Couverture et repères de partie d'un document, à partir de la même pile. */
export const vues = (couches) => ({
  couverture: () => pile(couches),
  repere: (...avant) => () => pile(couches, { clair: true, avant: avant.length ? avant : null }),
});

/** La plateforme, de la base aux applications : la pile de DA-01. */
export const PLATEFORME = [
  { cle: 'base', blocs: [['PostgreSQL 17', 'nuit']], titre: 'PostgreSQL 17', sous: 'la seule base ; un schéma par ensemble' },
  { cle: 'moteurs', blocs: [['M_', 'bleu'], ['F_', 'vert'], ['2M_', 'rose']], titre: 'Trois moteurs séparés', sous: 'site, Financement, 2IAM' },
  { cle: 'serveur', blocs: [['CHUB et ses modules', 'indigo'], ['Jambe 2', 'gris']], titre: 'Modules N0 à N3', sous: 'applications d’un côté, exploitation de l’autre' },
  { cle: 'chub', retrait: 46, blocs: [['Façade · CHUB', 'orange']], titre: 'Façade et CHUB', sous: 'le passage unique des demandes' },
  { cle: 'coquille', blocs: [['Coquille du site', 'violet']], titre: 'Coquille neutre', sous: 'elle charge l’interface active' },
  { cle: 'applis', blocs: [['Vie', 'indigo'], ['Famille', 'indigo'], ['Financ.', 'indigo'], ['Outils', 'gris']], titre: 'Applications', sous: 'six, chacune avec son lot d’écrans' },
];
