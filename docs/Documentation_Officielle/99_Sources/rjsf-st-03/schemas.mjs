// Schémas vectoriels de RJSF-ST-03 (GIAM, 2IAM Anneau 1, SSOT "2IAM" v2.0.0 · 31 tables · 94 IDs · 2M_EXT_6_projection_o1).
import { Iso } from '../outils/iso.mjs';
import { Scene } from '../outils/scene.mjs';

export function coverSt03() {
  const iso = new Iso(540, 295, { ox: 185, oy: 242, echelle: 0.86 });
  const tCode = ['#1e293b', '#0f172a', '#020617', '#94a3b8'];
  const tMap = ['#8b5cf6', '#6d28d9', '#4c1d95', '#ede9fe'];
  const tPiv = ['#3b82f6', '#2563eb', '#1e3a8a', '#dbeafe'];
  const tGiam = ['#f59e0b', '#d97706', '#78350f', '#fef3c7'];

  iso.volume(-120, -60, 0, 240, 120, 24, tCode);
  iso.texte('gauche', 0, 60, 12, 'Code Anneau 1 · 209 IDs (2 projets)', { taille: 8.8 });

  iso.volume(-100, -52, 38, 200, 104, 24, tMap);
  iso.texte('gauche', 0, 52, 50, 'SSOT "2IAM" · 31 tables · :3430', { taille: 8.8 });

  iso.volume(-80, -44, 76, 160, 88, 24, tPiv);
  iso.texte('gauche', 0, 44, 88, 'Triptyque PDF ↔ .md ↔ .xlsx', { taille: 8.8 });

  iso.volume(-62, -34, 114, 124, 68, 22, tGiam);
  iso.texte('gauche', 0, 34, 125, 'GIAM · Concepts & Lois', { taille: 8.8 });

  iso.legende([62, -34, 125], 368, 74, 'GIAM dans le code', 'Concepts & noms technologiques', { couleur: '#fde68a', taille: 9.6 });
  iso.legende([80, -44, 88], 368, 134, 'Clés Pivots PF-* (12 659)', '53 PDF ↔ 18 .md ↔ .xlsx', { couleur: '#93c5fd', taille: 9.6 });
  iso.legende([100, -52, 50], 368, 194, 'SSOT "2IAM" & Pivot :3430', '31 tables · 8/13 CHUB.2IAM.*', { couleur: '#ddd6fe', taille: 9.4 });
  iso.legende([120, -60, 12], 368, 254, '2 Projets (209 IDs)', 'BPM 115 + Forge 94 · RAM O(1)', { couleur: '#e2e8f0', taille: 9.6 });

  return iso.html();
}

export default () => ({
  boucle360Mapping() {
    const s = new Scene(620, 296);
    s.zone(8, 8, 604, 280, 'Boucle 360° SSOT "2IAM" & Pivot :3430 : 53 PDF → T1 (PF-*) → T2 (19 types / 28 ctr.) → 209 IDs O(1)', { ton: 'n' });

    s.boite('pdf', 20, 38, 166, 68, '1. Documentation PDF (53)', 'Architecture & Pourquoi · porte les PF-*', { ton: 'p', taille: 'petit' });
    s.boite('mdxl', 226, 38, 168, 68, '2. 18 .md & .xlsx Bicolore', 'Recense les objets · 12 659 Clés PF-*', { ton: 'm', taille: 'petit' });
    s.boite('t1', 434, 38, 166, 68, '3. T1 · "2IAM".2M_mapping', 'PF-* 1:N ID + 2M_seq_mapping (209)', { ton: 'v', plein: true, taille: 'petit' });

    s.boite('ia', 20, 180, 166, 82, '6. Pivot :3430 · O(1)', '8/13 CHUB.2IAM.* · RAM < 0,001 ms', { ton: 'p', plein: true, taille: 'petit' });
    s.boite('forge', 226, 180, 168, 82, '5. Forge & BPM (2 Projets)', 'Forge 94 + BPM 115 = 209 IDs live', { ton: 'm', plein: true, taille: 'petit' });
    s.boite('t2', 434, 180, 166, 82, '4. T2 · 2M_elements_detail', '19 types · 28 contrats · exceptions', { ton: 'f', plein: true, taille: 'petit' });

    s.fleche('pdf', 'mdxl', { par: 'd g', ton: 'p' });
    s.fleche('mdxl', 't1', { par: 'd g', ton: 'm' });
    s.fleche('t1', 't2', { par: 'b h', ton: 'v' });
    s.fleche('t2', 'forge', { par: 'g d', ton: 'f' });
    s.fleche('forge', 'ia', { par: 'g d', ton: 'm' });
    s.fleche('ia', 'pdf', { par: 'h b', ton: 'p' });
    return s;
  },

  doubleInfluenceExterne() {
    const s = new Scene(620, 215);
    s.zone(8, 8, 604, 199, 'Double Alimentation du Code via Forge Forecast (Point de Contrôle Ultime)', { ton: 'n' });

    s.boite('giam', 22, 42, 174, 142, 'Apport GIAM (Concepts)', 'Nomme strates, moteurs, technologies internes & transverses · Entre dans les noms d’objets & de variables', { ton: 'p', taille: 'petit' });
    s.boite('forge', 223, 42, 174, 142, 'Forge Forecast (V2→V3)', 'Contrôle interne (lois + mots-clés) + contrôle externe (GIAM + SSOT "2IAM") · Validée par 100 % outils V1', { ton: 'm', plein: true, taille: 'petit' });
    s.boite('iam', 424, 42, 174, 142, 'Apport 2IAM (Anneau 1)', 'Structure le code en V2 (rjs2iam=seq, 209 IDs, Pivot :3430, 2M_EXT_6_projection_o1) pour exécution ISO', { ton: 'v', taille: 'petit' });

    s.fleche('giam', 'forge', { par: 'd g', ton: 'p' });
    s.fleche('iam', 'forge', { par: 'g d', ton: 'v' });
    return s;
  },
});
