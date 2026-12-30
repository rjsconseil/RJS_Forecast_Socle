// Schémas vectoriels de RJSF-J2-2M-04 v0.3 (Couverture 3D Iso, Chaîne live Anneau 1 → Bi-CHUB → 4 N2 + Relais 2m_shell → SSOT "2IAM", Cap Greffe BPM Lot 7B / V3).
import { Iso } from '../outils/iso.mjs';
import { Scene } from '../outils/scene.mjs';

export function coverIntegration2iam() {
  const iso = new Iso(560, 290, { ox: 185, oy: 210, echelle: 0.84 });
  const tPg = ['#1e293b', '#0f172a', '#020617', '#64748b'];
  const tN2 = ['#5eead4', '#0d9488', '#0f766e', '#ccfbf1'];
  const tChub = ['#38bdf8', '#0284c7', '#0369a1', '#e0f2fe'];
  const tFront = ['#e2e8f0', '#94a3b8', '#64748b', '#ffffff'];

  iso.volume(-145, -62, 0, 290, 124, 22, tPg);
  iso.texte('gauche', 0, 62, 11, 'PG 17 "2IAM" (SSOT 31 tables) + "Operations"', { taille: 8.2 });

  iso.volume(-140, -56, 32, 280, 112, 24, tN2);
  iso.texte('gauche', 0, 56, 44, '4 Modules N2 + 2 Relais 2m_shell (2m_moteur)', { taille: 8.2 });

  iso.volume(-136, -50, 66, 272, 100, 22, tChub);
  iso.texte('gauche', 0, 50, 77, 'Bi-CHUB :3400 · 13 CHUB.2IAM.* + J1/J2', { taille: 8.4 });

  iso.volume(-130, -44, 98, 260, 88, 22, tFront);
  iso.texte('gauche', 0, 44, 109, 'Forge (69) & BPM (105) · Anneau 1 pur', { taille: 8.2, couleur: '#0f172a' });

  iso.legende([130, -44, 110], 376, 54, 'Frontière #1 · Anneau 1', '33 vues · 174 séq. · 0 ID long', { couleur: '#f1f5f9', taille: 9.6 });
  iso.legende([136, -30, 78], 376, 114, 'Pivot :3430 (8/13) & J2', '8/13 CHUB.2IAM · Anti-boucle 422', { couleur: '#bae6fd', taille: 9.6 });
  iso.legende([140, 0, 44], 376, 174, 'Bi-CHUB Live (4/4) & N2', ':3410/:3420/:3430/:3440', { couleur: '#99f6e4', taille: 9.6 });
  iso.legende([145, 42, 11], 376, 234, 'SSOT "2IAM" (31 tables)', '2 projets · 209 IDs · BPM livré', { couleur: '#cbd5e1', taille: 9.6 });

  return iso.html();
}

export default () => ({
  architecture2iamForecast() {
    const s = new Scene(620, 366);
    s.zone(8, 8, 604, 350, 'Chaîne live 2IAM Forecast (Lots 1–4) : Anneau 1 → Bi-CHUB → 4 N2 + 2m_shell → SSOT "2IAM"', { ton: 'n' });

    s.boite('ui', 20, 40, 276, 72, 'Front Angular · Anneau 1 pur (6 vues Forge)', '69 séquences 1..94 (0 ID long) · [rjs2iam] / [rjs2iamStatusFor] · data-2iam-seq & data-2iam-attribut', { ton: 'm', plein: true, taille: 'mini' });
    s.boite('zt', 324, 40, 276, 72, 'Zone Tampon · ForgeStore & FORGE_SEQ', 'Double index statutDe(\'46\') & triggerUiId · _2iamResult (triggerSeq, targetSeq, backendSeq) · 0 couplage RJSF TM', { ton: 'm', taille: 'mini' });

    s.boite('chub', 20, 128, 580, 54, 'Dispatcheur Bi-CHUB (:3400) → Pivot :3430 (8/13) & CHUB #2 :3420 (5/13) · healthz 4/4', '2IAM strictement EN AMONT de CHUB · Propagation AsyncLocalStorage · Double garde anti-boucle 422 · Financement :3440', { ton: 'p', plein: true, taille: 'mini' });

    s.boite('m1', 20, 198, 136, 78, 'ops-2iam (Transv.)', 'RAM O(1) < 0,005 ms · EP_IAM_action_logs · 6 routes Moteur v2.0', { ton: 'v', plein: true, taille: 'mini' });
    s.boite('m2', 168, 198, 136, 78, 'dev-fab-2iam-ids', 'EP_FID_ids (0→1) · séq. N3/N2 · injecte seqCode (3 JSON)', { ton: 'f', plein: true, taille: 'mini' });
    s.boite('m3', 316, 198, 136, 78, 'dev-fab-maj-code', 'Propagation mono-passe EP_FID_ids → sources TS/JS', { ton: 'f', taille: 'mini' });
    s.boite('m4', 464, 198, 136, 78, 'dev-val-coherence', 'Bijection Base ↔ Code (IDs & 1..94) ↔ Pool JSON', { ton: 'p', taille: 'mini' });

    s.boite('pont', 20, 294, 276, 52, '2 Relais 2m_shell autorisés (Règle 8 CI)', 'pont-moteur-2iam.mjs (live) · moteur-2iam.mjs (Phase 4)', { ton: 'v', taille: 'mini' });
    s.boite('ssot', 324, 294, 276, 52, 'PG 17 SSOT "2IAM" (31 tables · 209 IDs)', 'Forge (94) + BPM (115) · 23 écrans · 124 sections 3D', { ton: 'g', plein: true, taille: 'mini' });

    s.fleche('ui', 'zt', { par: 'd g', ton: 'm' });
    s.fleche('zt', 'chub', { par: 'b h0.762', ton: 'p' });
    s.fleche('chub', 'm1', { par: 'b0.117 h', ton: 'v' });
    s.fleche('chub', 'm2', { par: 'b0.372 h', ton: 'f' });
    s.fleche('chub', 'm3', { par: 'b0.628 h', ton: 'f' });
    s.fleche('chub', 'm4', { par: 'b0.883 h', ton: 'p' });
    s.fleche('m1', 'pont', { par: 'b h0.246', ton: 'v' });
    s.fleche('pont', 'ssot', { par: 'd g', ton: 'g' });
    return s;
  },

  migrationV2VersV3() {
    const s = new Scene(620, 234);
    s.zone(8, 8, 604, 218, 'Socle SSOT "2IAM" Livré (Forge + BPM + Pivot :3430) → Finitions Prod & Cap V3', { ton: 'n' });

    s.boite('v2', 20, 42, 248, 172, 'Acquis V2.0 · Forge + BPM + Pivot :3430', '• SSOT "2IAM" (31 tables · 2 projets · 209 IDs : 94 Forge + 115 BPM) · • Anneau 1 pur : 69 séq. Forge + 105 séq. BPM (27 vues, 0 ID long) · • Pivot :3430 (8/13 CHUB.2IAM.*) + Bi-CHUB 4/4 (:3410/:3420/:3430/:3440) · • CI 0 anomalie (73 moteur / 1 342 hôte · Gel J1 1 381/1 381)', { ton: 'f', plein: true, taille: 'mini', align: 'gauche' });
    s.boite('v3', 352, 42, 248, 172, 'Dernières Finitions Prod & Cap V3', '• Campagne live ISO sur rjs_forecast puis protocole.iso_strict = true · • Bascule des tables EP_FID_* / EP_IAM_* vers 2M_FID / 2M_IAM · • Extension Anneau 1 aux autres applications N3 (Famille, Financer) · • Promotion officielle 2IAM-01 / 2IAM-FC-01 en v1.0', { ton: 'p', plein: true, taille: 'mini', align: 'gauche' });

    s.fleche('v2', 'v3', { par: 'd g', ton: 'v', texte: 'Prod / V3' });
    return s;
  },
});
