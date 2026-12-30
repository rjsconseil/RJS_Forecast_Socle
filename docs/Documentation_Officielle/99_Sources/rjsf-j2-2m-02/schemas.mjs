// Schémas vectoriels de RJSF-J2-2M-02 v0.3 (Couverture 3D Iso, SSOT "2IAM" 31 tables, Anatomie ID, Boucle 360° & O(1)).
import { Iso } from '../outils/iso.mjs';
import { Scene } from '../outils/scene.mjs';

export function coverModele2m() {
  const iso = new Iso(560, 290, { ox: 185, oy: 210, echelle: 0.84 });
  const tSocle = ['#3b0764', '#2e1065', '#1e1b4b', '#8b5cf6'];
  const tRef = ['#a78bfa', '#7c3aed', '#5b21b6', '#ede9fe'];
  const tT2 = ['#38bdf8', '#0284c7', '#0369a1', '#e0f2fe'];
  const tT1 = ['#5eead4', '#0d9488', '#0f766e', '#ccfbf1'];
  const tO1 = ['#e2e8f0', '#94a3b8', '#64748b', '#ffffff'];

  iso.volume(-145, -62, 0, 290, 124, 22, tSocle);
  iso.texte('gauche', 0, 62, 11, 'PG 17 · SSOT "2IAM" (31 tables · 0 doublon)', { taille: 8.4 });

  iso.volume(-140, -56, 32, 280, 112, 24, tRef);
  iso.texte('gauche', 0, 56, 44, '19 Types · 28 Contrats · Pivots PF-*', { taille: 8.6 });

  iso.volume(-138, -50, 68, 134, 98, 26, tT2);
  iso.texte('gauche', -71, 48, 81, '2M6 · Détail & Seq', { taille: 8.6 });

  iso.volume(4, -50, 68, 134, 98, 26, tT1);
  iso.texte('gauche', 71, 48, 81, '2M8/2M9 · 3D & ISO', { taille: 8.6 });

  iso.volume(-90, -38, 108, 180, 76, 18, tO1);
  iso.texte('gauche', 0, 38, 117, 'Projection O(1) · 10 Pistons', { taille: 8.4, couleur: '#0f172a' });

  iso.legende([90, -38, 118], 378, 54, 'Projection O(1) & 2-RTT', 'entries[0..N] < 0,001 ms', { couleur: '#f1f5f9', taille: 9.8 });
  iso.legende([138, -50, 82], 378, 114, '12 Tables Métier Partie II', '7 (2M6) + 4 (2M8) + 1 (2M9)', { couleur: '#99f6e4', taille: 9.8 });
  iso.legende([140, 0, 44], 378, 174, '19 Types & 28 Contrats', '19 GLOBAL v0.1 + 9 Forecast', { couleur: '#ddd6fe', taille: 9.8 });
  iso.legende([145, 42, 11], 378, 234, 'SSOT "2IAM" · 31 Tables', '0 doublon "Operations"', { couleur: '#bae6fd', taille: 9.8 });

  return iso.html();
}

export default () => ({
  modeleSsot2iam() {
    const s = new Scene(620, 360);
    s.zone(8, 8, 604, 344, 'SSOT Unique "2IAM" (PostgreSQL 17 · v2.0.0) — 31 Tables (19 Partie I + 12 Partie II) · 0 Doublon "Operations"', { ton: 'n' });

    s.boite('p1', 20, 36, 580, 48, 'Partie I · Moteur Général (2M1–2M5 · 19 tables)', '2M1 (3) · 2M2 (3) · 2M4 catalogues (8) + 5 tables 2-RTT 2M_res_* (0 table fixe en 2M3 et 2M5)', { ton: 'n', taille: 'petit' });

    s.boite('ref', 20, 100, 184, 64, '2M6 · Types & Contrats (2)', '2M_types_elements (19)\n2M_contrats_proprietes (28)', { ton: 'm', plein: true, taille: 'petit' });
    s.boite('piv', 218, 100, 184, 64, '2M6 · Projets & Pivots (2)', '2M_projets_hotes (1 Forge)\n2M_pivots_registre (16 PF-*)', { ton: 'f', plein: true, taille: 'petit' });
    s.boite('seq', 416, 100, 184, 64, '2M6 · Indirection 0..N (1)', '2M_seq_mapping (sentinelle 0)\n1..94 tombstone · Σ = 4 465', { ton: 'v', plein: true, taille: 'petit' });

    s.boite('det', 20, 186, 184, 74, '2M_elements_detail (T2)', 'Trigger Codage par Exception\n94 éléments · 0 dérive\nMotif >= 8 car. si surcharge', { ton: 'p', plein: true, taille: 'petit' });
    s.boite('map', 218, 186, 184, 74, '2M_mapping_pivots (T1)', 'Relation 1:N Pivot ↔ ID 2IAM\n94 mappings valides\n2M_EXT_3_graphe_360', { ton: 'v', plein: true, taille: 'petit' });
    s.boite('c2m', 416, 186, 184, 74, '2M8 (4) & 2M9 (1) · 5 tables', 'DOC_sections · sitemap (2)\necrans_elements (5 / 25)\nihm_captures (16) · iso_strict', { ton: 'f', plein: true, taille: 'petit' });

    s.boite('ops', 20, 276, 580, 62, '10 Pistons SQL (2M_EXT_{1..6}_*) · Retrait définitif 2M_BAS_intentions & 2M_MOD_catalogue', '"Operations" (0 table 2M_*) : EP_FID_ids, EP_FID_seq_n3/n2 & EP_IAM_action_logs (humain|ia|systeme)', { ton: 'n', taille: 'petit' });

    s.fleche('ref', 'det', { par: 'b h', ton: 'p' });
    s.fleche('piv', 'map', { par: 'b h', ton: 'f' });
    s.fleche('seq', 'c2m', { par: 'b h', ton: 'v' });
    s.fleche('det', 'map', { par: 'd g', ton: 'v' });
    s.fleche('map', 'c2m', { par: 'd g', ton: 'f' });
    return s;
  },

  anatomieId2iam() {
    const s = new Scene(620, 206);
    s.zone(8, 8, 604, 190, 'Grammaire Auto-Délimitée d’un Identifiant 2IAM — Exemple : N3FRG452ANDACT_CHUB_SIMULER (seq 46)', { ton: 'n' });

    s.boite('e1', 20, 44, 74, 64, 'N3 / N2', '2 car.\nEspace', { ton: 'm', plein: true, taille: 'petit' });
    s.boite('e2', 102, 44, 82, 64, 'FRG', '3 car.\nTrigramme', { ton: 'm', plein: true, taille: 'petit' });
    s.boite('e3', 192, 44, 88, 64, '45', 'N chiffres\nSéquence', { ton: 'p', plein: true, taille: 'petit' });
    s.boite('e4', 288, 44, 72, 64, '2', '1 chiffre\nNb digits', { ton: 'p', taille: 'petit' });
    s.boite('e5', 368, 44, 80, 64, 'END/AND', '3 car.\nCharnière', { ton: 'f', plein: true, taille: 'petit' });
    s.boite('e6', 456, 44, 144, 64, 'ACT_CHUB_SIMULER', 'Obligatoire si AND\nAttribut code', { ton: 'v', plein: true, taille: 'petit' });

    s.boite('seq', 20, 126, 580, 58, 'Double indirection : EP_FID_seq_n3 / EP_FID_seq_n2 ("Operations") ↔ 2M_seq_mapping ("2IAM")', 'Sentinelle 0 immuable + 1..N tombstone · Forge : 94 séq. actives · Σ(seq) = 4 465 · 01..91 → 102..992', { ton: 'n', taille: 'petit' });
    return s;
  },

  boucle360EtO1() {
    const s = new Scene(620, 224);
    s.zone(8, 8, 604, 208, 'Boucle de Traçabilité 360° (PDF ↔ .md ↔ .xlsx ↔ SSOT "2IAM") & Projection O(1)', { ton: 'n' });

    s.boite('doc', 20, 40, 130, 62, '37+ PDF Officiels', 'Clés PF-* au paragraphe', { ton: 'f', taille: 'petit' });
    s.boite('md', 170, 40, 130, 62, 'Hiérarchie .md 3D', '2M_DOC_sections_ia', { ton: 'f', taille: 'petit' });
    s.boite('xl', 320, 40, 130, 62, 'Excel & Lockfile', 'PF-* · Σ(seq) = 4 465', { ton: 'm', plein: true, taille: 'petit' });
    s.boite('db', 470, 40, 130, 62, 'PG 17 : "2IAM"', 'T1 Mapping + T2 Détail', { ton: 'p', plein: true, taille: 'petit' });

    s.boite('o1', 20, 134, 276, 68, 'Projection O(1) SQL (2-RTT) + RAM', '2M_EXT_6_projection_o1 → entries[0..N]\nAccès < 0,001 ms · 0 hit SQL en lecture', { ton: 'v', plein: true, taille: 'petit' });
    s.boite('ia', 324, 134, 276, 68, 'Surface O(1) & Audit Étage 6', '2M_EXT_4_surface_execution · couverture_iso\n2M_EXT_6_audit_coherence = 0 anomalie', { ton: 'p', taille: 'petit' });

    s.fleche('doc', 'md', { par: 'd g', ton: 'f' });
    s.fleche('md', 'xl', { par: 'd g', ton: 'm' });
    s.fleche('xl', 'db', { par: 'd g', ton: 'p' });
    s.fleche('db', 'o1', { par: 'b h', ton: 'v' });
    s.fleche('o1', 'ia', { par: 'd g', ton: 'p' });
    return s;
  },
});
