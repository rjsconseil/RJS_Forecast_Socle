// Schémas vectoriels de 2IAM-FC-02 (EP_FID_*, SSOT "2IAM"."2M_seq_mapping", 94 IDs, Σ(seq) = 4 465, Anneau 1 pur).
import { Iso } from '../outils/iso.mjs';
import { Scene } from '../outils/scene.mjs';

export function cover2iamIds() {
  const iso = new Iso(540, 350, { ox: 205, oy: 258, echelle: 0.85 });
  const tSeq = ['#334155', '#1e293b', '#0f172a', '#94a3b8'];
  const tTrig = ['#5eead4', '#0d9488', '#0f766e', '#ccfbf1'];
  const tSsot = ['#38bdf8', '#0284c7', '#0369a1', '#e0f2fe'];
  const tJson = ['#fbbf24', '#d97706', '#b45309', '#fef3c7'];
  const tCode = ['#e2e8f0', '#94a3b8', '#64748b', '#ffffff'];

  iso.volume(-145, -65, 0, 140, 130, 18, tSeq);
  iso.texte('gauche', -75, 65, 9, 'EP_FID_seq_n3', { taille: 8.4 });
  iso.volume(5, -65, 0, 140, 130, 18, tSeq);
  iso.texte('gauche', 75, 65, 9, 'EP_FID_seq_n2', { taille: 8.4 });

  iso.volume(-140, -58, 26, 280, 116, 22, tTrig);
  iso.texte('gauche', 0, 58, 37, 'Triggers PG 17 · EP_FID_ids (N3/N2 seul)', { taille: 8.8 });

  iso.volume(-136, -54, 56, 272, 108, 20, tSsot);
  iso.texte('gauche', 0, 54, 66, 'SSOT "2IAM" · 2M_seq_mapping (1..94)', { taille: 8.8 });

  iso.volume(-132, -48, 84, 264, 96, 20, tJson);
  iso.texte('gauche', 0, 48, 94, 'Lockfile & RAM (Σ(seq) = 4 465 · < 0,001 ms)', { taille: 8.5, couleur: '#0f172a' });

  iso.volume(-126, -42, 112, 252, 84, 20, tCode);
  iso.texte('gauche', 0, 42, 122, 'Code Anneau 1 & Back (94 IDs · 0 orphelin)', { taille: 8.6, couleur: '#0f172a' });

  iso.legende([126, -42, 122], 362, 108, 'Code Certifié VCI (94 IDs)', 'Anneau 1 pur (rjs2iam=seq) · 0 orph.', { couleur: '#f1f5f9', taille: 9.4 });
  iso.legende([132, -48, 94], 362, 164, 'Lockfile & RAM O(1)', 'Σ(seq) = 4 465 · < 0,001 ms', { couleur: '#fde68a', taille: 9.4 });
  iso.legende([136, -54, 66], 362, 220, 'SSOT "2IAM" (v2.0.0)', '2M_seq_mapping (0 sentinelle, 1..94)', { couleur: '#bae6fd', taille: 9.4 });
  iso.legende([145, -65, 9], 362, 276, '2 Tables Séquences PG 17', 'EP_FID_seq_n3/n2 · 0 trigramme', { couleur: '#99f6e4', taille: 9.4 });

  return iso.html();
}

export default () => ({
  pipelineIdsBaseJson() {
    const s = new Scene(620, 336);
    s.zone(10, 10, 600, 130, 'Étape 1 · PostgreSQL 17 ("Operations") — Fabrication EP_FID_* par Espace Seul (N3 / N2)', { ton: 'f' });
    s.boite('fid', 34, 34, 164, 48, 'Lignes FID & FMI', 'Génération & Réinit à 0', { ton: 'm', taille: 'petit' });
    s.boite('tab', 216, 34, 184, 48, 'EP_FID_ids (sync = 0)', 'INSERT / REINIT → triggers', { ton: 'f', taille: 'petit' });
    s.boite('trig', 418, 34, 178, 48, 'TRIG_AFT_EP_FID_*', 'ID continu N3 / N2 + logs', { ton: 'o', taille: 'petit' });

    s.boite('sn3', 244, 100, 166, 28, 'EP_FID_seq_n3 (0..51)', '', { ton: 'n', taille: 'petit' });
    s.boite('sn2', 426, 100, 170, 28, 'EP_FID_seq_n2 (0..41)', '', { ton: 'n', taille: 'petit' });

    s.zone(10, 156, 600, 170, 'Étape 2 · MAJ Code (FMI) → Pont SSOT "2IAM" & Lockfile (1) → Audit Cohérence (VCI)', { ton: 'v' });
    s.boite('sync', 34, 182, 170, 54, 'Ligne #4 FMI · MAJ Code', 'Anneau 1 pur + Back ESM', { ton: 'b', taille: 'petit' });
    s.boite('pool', 222, 182, 180, 54, 'SSOT "2IAM" & Pool JSON', '2M_seq_mapping · lockfile · 1', { ton: 'v', taille: 'petit' });
    s.boite('ack', 420, 182, 176, 54, 'Transverse VCI · Audit', 'Base ↔ "2IAM" ↔ Code (0 orph.)', { ton: 'f', taille: 'petit' });

    s.boite('ia', 34, 254, 562, 56, 'Projection RAM O(1) · 2M_EXT_6_projection_o1 (entries[0..94] < 0,001 ms · Σ(seq) = 4 465)', '94 IDs certifiés (52 N3 + 42 N2 · 35 Front Anneau 1 + 59 Back · 5 Lignes + 4 Transverses)', { ton: 'p', taille: 'petit' });

    s.fleche('fid', 'tab', { par: 'd g', ton: 'm' });
    s.fleche('tab', 'trig', { par: 'd g', ton: 'o' });
    s.fleche('trig', 'sn3', { par: 'b0.2 h', ton: 'n', tirets: true });
    s.fleche('trig', 'sn2', { par: 'b0.8 h', ton: 'n', tirets: true });
    s.fleche('fid', 'sync', { par: 'g g', ton: 'b' });
    s.fleche('sync', 'pool', { par: 'd g', ton: 'v' });
    s.fleche('pool', 'ack', { par: 'd g', ton: 'f' });
    s.fleche('pool', 'ia', { par: 'b h', ton: 'p' });
    return s;
  },
});
