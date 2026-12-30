// Schémas vectoriels de RJSF-ST-02 (Bascule Incrémentale Maîtrisée · Paliers 2.1 à 2.7 → V3).
import { Iso } from '../outils/iso.mjs';
import { Scene } from '../outils/scene.mjs';

export function coverSt02() {
  const iso = new Iso(540, 295, { ox: 215, oy: 235, echelle: 0.96 });
  const tP1 = ['#334155', '#1e293b', '#0f172a', '#94a3b8'];
  const tP2 = ['#3b82f6', '#2563eb', '#1d4ed8', '#dbeafe'];
  const tP3 = ['#14b8a6', '#0d9488', '#115e59', '#ccfbf1'];
  const tP4 = ['#10b981', '#059669', '#065f46', '#d1fae5'];
  const tV3 = ['#fbbf24', '#d97706', '#78350f', '#fef3c7'];

  // Escalier de paliers incrémentaux sûrs
  iso.volume(-140, -60, 0, 120, 120, 22, tP1);
  iso.texte('gauche', -80, 60, 11, '2.1 · Lois & Pivot', { taille: 8.6 });

  iso.volume(-90, -52, 28, 125, 110, 22, tP2);
  iso.texte('gauche', -28, 58, 39, '2.2 · Forge V1', { taille: 8.6 });

  iso.volume(-40, -44, 56, 130, 100, 22, tP3);
  iso.texte('gauche', 25, 56, 67, '2.3..2.6 · Bootstrap', { taille: 8.6 });

  iso.volume(10, -36, 84, 120, 90, 22, tP4);
  iso.texte('gauche', 70, 54, 95, '2.7 · Porte V2', { taille: 8.6 });

  iso.volume(52, -28, 114, 95, 76, 24, tV3);
  iso.texte('gauche', 99, 48, 126, 'V3 · Maturité', { taille: 9.0 });

  iso.legende([147, -28, 126], 378, 50, 'Version 3 (Cible)', 'Outils matures + Extension 2IAM', { couleur: '#fde68a', taille: 9.8 });
  iso.legende([130, -36, 95], 378, 115, 'Palier 2.7 (Porte V2)', 'Alignement + Triptyque + Gel', { couleur: '#6ee7b7', taille: 9.8 });
  iso.legende([90, -44, 67], 378, 180, 'Paliers 2.3 à 2.6', 'Forge code 100 % outils V1', { couleur: '#99f6e4', taille: 9.8 });
  iso.legende([-20, 60, 11], 378, 245, 'Paliers 2.1 & 2.2', 'Normes + Forge V1 + .1/.2/.3', { couleur: '#93c5fd', taille: 9.8 });

  return iso.html();
}

export default () => ({
  escalierSeptPaliers() {
    const s = new Scene(620, 275);
    s.zone(8, 8, 604, 259, 'Trajectoire Optimale en 7 Paliers Maîtrisés (2.1 → 2.7) + 2 Paliers de Réserve (2.8–2.9) → V3', { ton: 'n' });

    s.boite('p1', 20, 38, 134, 62, '2.1 · Normes & Pivot', 'Revue .xlsx · Registre PF-* · CI · Table Map', { ton: 'p', taille: 'petit' });
    s.boite('p2', 170, 38, 134, 62, '2.2 · Forge V1', '5 vues UI · Mots-clés · Pré-struct. 2IAM', { ton: 'm', plein: true, taille: 'petit' });
    s.boite('p3', 320, 38, 134, 62, '2.3 · Famille 0', 'Bootstrap Programme & Pool #1 (V1 basique)', { ton: 'v', taille: 'petit' });
    s.boite('p4', 470, 38, 130, 62, '2.4 · Famille 1', 'Bootstrap Maintenance MNT-01..03 (V1)', { ton: 'v', taille: 'petit' });

    s.boite('p5', 20, 128, 134, 62, '2.5 · Famille 2', 'Bootstrap MCO-01..03 (V1 basique)', { ton: 'v', taille: 'petit' });
    s.boite('p6', 170, 128, 134, 62, '2.6 · Famille 3', 'Bootstrap SUP-01..03 → Forge Validée 100 %', { ton: 'f', plein: true, taille: 'petit' });
    s.boite('p7', 320, 128, 134, 62, '2.7 · Porte V2→V3', 'Harmonisation · Synchro 3-voies · Go V3', { ton: 'g', taille: 'petit' });
    s.boite('v3', 470, 128, 130, 62, 'V3 · Maturité', 'Outils à maturité + Extension 2IAM', { ton: 'p', plein: true, taille: 'petit' });

    s.boite('res', 20, 210, 580, 44, 'Réserve de Sécurité : Paliers 2.8 et 2.9 (non consommés par défaut)', 'Disponibles pour scinder tout chantier qui risquerait de toucher trop de fichiers simultanément · Chaque palier = .1 / .2 / .3', { ton: 'n', taille: 'petit' });

    s.fleche('p1', 'p2', { par: 'd g', ton: 'p' });
    s.fleche('p2', 'p3', { par: 'd g', ton: 'm' });
    s.fleche('p3', 'p4', { par: 'd g', ton: 'v' });
    s.fleche('p5', 'p6', { par: 'd g', ton: 'v' });
    s.fleche('p6', 'p7', { par: 'd g', ton: 'f' });
    s.fleche('p7', 'v3', { par: 'd g', ton: 'p' });
    return s;
  },

  mecaniqueTroisSousEtapes() {
    const s = new Scene(620, 185);
    s.zone(8, 8, 604, 169, 'Anatomie Standard de Chaque Palier 2.x (3 États Intermédiaires Nommés et Réversibles)', { ton: 'n' });

    s.boite('s1', 22, 46, 174, 108, 'Sous-étape 2.x.1 · Structure', 'Contrat, schéma SQL, génération Forge, 0 impact fonctionnel destructif', { ton: 'm', taille: 'petit' });
    s.boite('s2', 223, 46, 174, 108, 'Sous-étape 2.x.2 · Noyau V1', 'Branchement N2/CHUB, fonctionnalités basiques, tags 2IAM posés', { ton: 'v', taille: 'petit' });
    s.boite('s3', 424, 46, 174, 108, 'Sous-étape 2.x.3 · UI & Preuve', 'Interface V1 basique MPV, E2E PG 17, synchro PF-* & Mapping 2IAM', { ton: 'f', plein: true, taille: 'petit' });

    s.fleche('s1', 's2', { par: 'd g', ton: 'm' });
    s.fleche('s2', 's3', { par: 'd g', ton: 'v' });
    return s;
  },
});
