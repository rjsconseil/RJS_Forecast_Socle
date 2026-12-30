// Schémas vectoriels de RJSF-ST-00 (Stratégie Globale V2 → V3 · Vue d'ensemble).
import { Iso } from '../outils/iso.mjs';
import { Scene } from '../outils/scene.mjs';

export function coverSt00() {
  const iso = new Iso(540, 295, { ox: 185, oy: 242, echelle: 0.86 });
  const tSocle = ['#334155', '#1e293b', '#0f172a', '#94a3b8'];
  const tForge = ['#3b82f6', '#1d4ed8', '#1e3a8a', '#dbeafe'];
  const t2iam = ['#a78bfa', '#7c3aed', '#5b21b6', '#ede9fe'];
  const tGiam = ['#fbbf24', '#d97706', '#92400e', '#fef3c7'];

  iso.volume(-120, -60, 0, 240, 120, 24, tSocle);
  iso.texte('gauche', 0, 60, 12, 'Plateforme V2 + 10 Outils V1', { taille: 9.0 });

  iso.volume(-100, -52, 38, 200, 104, 24, tForge);
  iso.texte('gauche', 0, 52, 50, 'Forge Forecast · Contrôle Ultime', { taille: 9.0 });

  iso.volume(-80, -44, 76, 160, 88, 24, t2iam);
  iso.texte('gauche', 0, 44, 88, '2IAM + Mapping PF-*', { taille: 9.0 });

  iso.volume(-62, -34, 114, 124, 68, 22, tGiam);
  iso.texte('gauche', 0, 34, 125, 'GIAM · Norme Forecast', { taille: 8.8 });

  iso.legende([62, -34, 125], 368, 74, 'GIAM + Nommage (ST-01)', 'Forecast → Objets → Variables', { couleur: '#fde68a', taille: 9.6 });
  iso.legende([80, -44, 88], 368, 134, '2IAM & Mapping (ST-03)', 'PDF ↔ PF-* ↔ IDs 2IAM', { couleur: '#ddd6fe', taille: 9.6 });
  iso.legende([100, -52, 50], 368, 194, 'Forge Forecast (Point Ultime)', 'Génère 100 % structure outils', { couleur: '#93c5fd', taille: 9.6 });
  iso.legende([120, -60, 12], 368, 254, 'Paliers 2.1..2.7 → V3 (ST-02)', 'V2 Basique → V3 Maturité', { couleur: '#e2e8f0', taille: 9.6 });

  return iso.html();
}

export default () => ({
  chaineGiam2iamForge() {
    const s = new Scene(620, 250);
    s.zone(8, 8, 604, 234, 'Chaîne Directrice V2 → V3 : de GIAM jusqu’au code vivant et au triptyque documentaire', { ton: 'n' });

    s.boite('giam', 22, 42, 132, 74, '1. GIAM Forecast', 'Nomme les concepts, les strates et les technologies', { ton: 'p', taille: 'petit' });
    s.boite('iam', 172, 42, 132, 74, '2. Tags 2IAM', 'Structure le code et ajoute les attributs d’adressage', { ton: 'v', taille: 'petit' });
    s.boite('forge', 322, 42, 132, 74, '3. Forge Forecast', 'Point de contrôle ultime · Génère le code standard', { ton: 'm', plein: true, taille: 'petit' });
    s.boite('code', 472, 42, 126, 74, '4. Code Plateforme', 'Objets + Variables (1–2 l.) + 10 Outils V1', { ton: 'f', taille: 'petit' });

    s.boite('trip', 22, 152, 282, 72, 'Triptyque Pilotage (Clé Pivot PF-*)', '32+ PDF Architecture ↔ 18 .md Objets ↔ .xlsx Bicolore (12 659 clés)', { ton: 'g', taille: 'petit' });
    s.boite('map', 322, 152, 276, 72, 'Table de Mapping PF-* ↔ ID 2IAM', 'Relie la documentation PDF au code vivant exécuté en V3', { ton: 'm', taille: 'petit' });

    s.fleche('giam', 'iam', { par: 'd g', ton: 'p' });
    s.fleche('iam', 'forge', { par: 'd g', ton: 'v' });
    s.fleche('forge', 'code', { par: 'd g', ton: 'm' });
    s.fleche('trip', 'map', { par: 'd g', ton: 'g' });
    s.fleche('map', 'code', { par: 'h0.75 b', ton: 'm' });
    s.fleche('giam', 'trip', { par: 'b h0.25', ton: 'p' });
    return s;
  },

  capV2versV3() {
    const s = new Scene(620, 230);
    s.zone(8, 8, 290, 214, 'Objectif Final V2 (Paliers 2.1 → 2.7)', { ton: 'm' });
    s.zone(316, 8, 296, 214, 'Objectif V3 (Maturité Complète)', { ton: 'f' });

    s.boite('v2a', 22, 38, 262, 48, '1. Forge Forecast Opérationnelle', 'Norme Objets/Variables + mots-clés + pré-structures 2IAM', { ton: 'm', plein: true, taille: 'petit' });
    s.boite('v2b', 22, 98, 262, 48, '2. Validation Forge par Bootstrap 100 %', 'La Forge code 100 % de la structure des outils d’exploitation', { ton: 'v', taille: 'petit' });
    s.boite('v2c', 22, 158, 262, 48, '3. Outils & Interfaces V1 Basiques', 'Fonctionnalités essentielles + écrans V1 conformes & branchés', { ton: 'g', taille: 'petit' });

    s.boite('v3a', 330, 38, 268, 52, '1. Tous les Outils à Maturité', 'Même niveau de maturité industrielle que la plateforme', { ton: 'f', plein: true, taille: 'petit' });
    s.boite('v3b', 330, 102, 268, 52, '2. Moteur d’Exécution 2IAM Codé', 'Pilote le code préparé en V2 via la boucle PDF ↔ PF-* ↔ 2IAM', { ton: 'p', taille: 'petit' });
    s.boite('v3c', 330, 166, 268, 42, '3. Plateforme Technologique DSI', 'Vocabulaire technologique unifié, livrable en production', { ton: 'g', taille: 'petit' });

    s.fleche('v2b', 'v3a', { par: 'd g', ton: 'm' });
    s.fleche('v2c', 'v3b', { par: 'd g', ton: 'p' });
    return s;
  },
});
