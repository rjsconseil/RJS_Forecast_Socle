// Schémas vectoriels de RJSF-J2-EP-10 (Outil EP_FRG : Forge Forecast — Atelier de Construction N3).
import { Iso } from '../outils/iso.mjs';
import { Scene } from '../outils/scene.mjs';

export function coverEpFrg() {
  const iso = new Iso(540, 295, { ox: 185, oy: 242, echelle: 0.86 });
  const tSocle = ['#312e81', '#1e1b4b', '#0f172a', '#818cf8'];
  const tTr = ['#06b6d4', '#0891b2', '#164e63', '#cffafe'];
  const tLig = ['#8b5cf6', '#6d28d9', '#4c1d95', '#ede9fe'];
  const tN3 = ['#fbbf24', '#d97706', '#78350f', '#fef3c7'];

  iso.volume(-110, -54, 28, 220, 108, 20, tSocle);
  iso.texte('gauche', 0, 54, 38, 'PG 17 · EP_FID_* / EP_IAM_* → 2M_*', { taille: 8.0, couleur: '#e0e7ff' });

  iso.volume(-102, -46, 58, 96, 92, 26, tTr);
  iso.texte('gauche', -54, 46, 71, 'INT · GEN · VCI', { taille: 8.4 });

  iso.volume(2, -46, 58, 100, 92, 26, tLig);
  iso.texte('gauche', 52, 46, 71, '5 Lignes 1:1 N2', { taille: 8.4 });

  iso.volume(-80, -38, 96, 160, 76, 24, tN3);
  iso.texte('gauche', 0, 38, 108, 'Forge Forecast · /forge (N3)', { taille: 8.4 });

  iso.legende([80, -38, 108], 358, 62, 'Atelier N3 /forge', '5 écrans · Porte V2 → V3', { couleur: '#fde68a', taille: 9.4 });
  iso.legende([102, -16, 71], 358, 122, '5 Lignes 1:1 (FAP..FCH)', 'Apps · N2 · IDs · MAJ · CHUB', { couleur: '#ddd6fe', taille: 9.4 });
  iso.legende([-6, -46, 71], 358, 182, 'Transverses Communes', 'Introsp. · Gén. · VCI · 2IAM', { couleur: '#a5f3fc', taille: 9.4 });
  iso.legende([110, 0, 38], 358, 242, 'Triggers SQL & 2M_*', 'Séquences N3/N2 · Sync 0→1', { couleur: '#c7d2fe', taille: 9.4 });

  return iso.html();
}

export default () => ({
  bassinForgeN3N2() {
    const s = new Scene(620, 300);
    s.zone(8, 8, 162, 284, 'N3 forge (Loi R2)', { ton: 'p' });
    s.boite('n3', 18, 40, 142, 236, 'Application N3\nforge (/forge)', 'N3FRG252END\n\n5 écrans :\n• Catalogue\n• Créer / Modif.\n• Manuel 2IAM\n• Console CHUB\n• Journal 2IAM\n\n0 appel direct\ntransverse', { ton: 'p', plein: true, taille: 'petit' });

    s.zone(198, 8, 200, 284, '5 Lignes N2 (Loi R1 · 1:1)', { ton: 'v' });
    s.boite('fap', 208, 36, 180, 42, '1. FAP · dev-fab-applications', 'Apps N3 · Manuel · Logs', { ton: 'v', taille: 'petit' });
    s.boite('flg', 208, 86, 180, 42, '2. FLG · dev-fab-lignes-n2', 'Lignes 1:1 · Conformité', { ton: 'v', taille: 'petit' });
    s.boite('fid', 208, 136, 180, 42, '3. FID · dev-fab-2iam-ids', 'IDs PG17 (0) → JSON (1)', { ton: 'v', taille: 'petit' });
    s.boite('fmi', 208, 186, 180, 42, '4. FMI · dev-fab-maj-code-ids', 'Réinit seq · MAJ code', { ton: 'v', taille: 'petit' });
    s.boite('fch', 208, 236, 180, 42, '5. FCH · dev-fab-chub', '4 col. · Cellules 1k–100k', { ton: 'v', taille: 'petit' });

    s.zone(426, 8, 186, 284, '4 Transverses Ordonnés', { ton: 'f' });
    s.boite('int', 436, 40, 166, 50, 'dev-introspection (INT)', 'Commune · Cache RAM <1ms\nAudit Living Mirror', { ton: 'f', taille: 'petit' });
    s.boite('gen', 436, 102, 166, 50, 'dev-generateur (GEN)', 'Commune · Dry-Run 3 temps\nBouclier Gel Jambe 1', { ton: 'f', taille: 'petit' });
    s.boite('vci', 436, 164, 166, 50, 'dev-val-coherence (VCI)', 'Commune · Audit Base↔Code\n0 orphelin 2IAM', { ton: 'f', taille: 'petit' });
    s.boite('iam', 436, 226, 166, 52, 'ops-2iam (IAM)', 'Plateforme · Pool RAM\nEP_IAM_action_logs', { ton: 'm', taille: 'petit' });

    s.fleche('n3', 'fap', { par: 'd0.12 g', ton: 'p' });
    s.fleche('n3', 'flg', { par: 'd0.30 g', ton: 'p' });
    s.fleche('n3', 'fid', { par: 'd0.50 g', ton: 'p' });
    s.fleche('n3', 'fmi', { par: 'd0.70 g', ton: 'p' });
    s.fleche('n3', 'fch', { par: 'd0.88 g', ton: 'p' });

    s.fleche('fap', 'int', { par: 'd g', ton: 'f' });
    s.fleche('flg', 'gen', { par: 'd g', ton: 'f' });
    s.fleche('fmi', 'vci', { par: 'd g', ton: 'f' });
    s.fleche('fch', 'iam', { par: 'd g', ton: 'm' });
    return s;
  },

  cycle2iamEtValidationV3() {
    const s = new Scene(620, 280);
    s.zone(8, 8, 604, 124, 'Chaîne IDs 2IAM V2 : Base PostgreSQL 17 (0) → Extraction Pool JSON RAM (1) → Audit VCI', { ton: 'm' });
    s.boite('seq', 20, 36, 174, 82, 'EP_FID_ids + Triggers', 'EP_FID_seq_n3 / seq_n2\nTRIG_AFT_EP_FID_forger\nsynchroniseJson = 0', { ton: 'm', plein: true, taille: 'petit' });
    s.boite('json', 222, 36, 176, 82, 'Pool JSON Serveur RAM', 'api/data/2iam/ids/*.json\nforge.manuel-2iam.json\nBascule base 0 → 1', { ton: 'f', taille: 'petit' });
    s.boite('aud', 426, 36, 172, 82, 'FMI + VCI + Logs IAM', 'MAJ code mono-passe\n0 orphelin Base↔Code\nEP_IAM_action_logs', { ton: 'v', taille: 'petit' });

    s.zone(8, 148, 604, 124, 'Validation Ultime V2 → V3 & Pivot Autonome 2IAM (:3430 · "2IAM" · 31 tables 2M_*)', { ton: 'p', place: 'bas' });
    s.boite('v2', 20, 160, 268, 76, 'Critère Ultime de Validation Forge', 'Générer 100 % de la structure des outils\nJambe 2 (EP-00, EP-02..10 · FORGE_SEQ 1..94)\n0 écart Living Mirror · 0 violation Gel J1', { ton: 'p', taille: 'petit' });
    s.boite('v3', 326, 160, 272, 76, 'Pivot Autonome 2IAM Live (:3430)', 'Schéma "2IAM" (31 tables · 209 séq.)\n2M_EXT_3_graphe_360 · 2M_VIEW_integrite\n2M_EXT_6_projection_o1 / PROC_projectionO1', { ton: 'v', plein: true, taille: 'petit' });

    s.fleche('seq', 'json', { par: 'd g', ton: 'm' });
    s.fleche('json', 'aud', { par: 'd g', ton: 'f' });
    s.fleche('aud', 'v2', { par: 'b0.25 h', via: 140, ton: 'p' });
    s.fleche('v2', 'v3', { par: 'd g', ton: 'v' });
    return s;
  },
});
