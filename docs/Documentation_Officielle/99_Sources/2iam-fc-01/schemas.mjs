// Schémas vectoriels de 2IAM-FC-01 v0.2 (Anneau 1 pur, EN AMONT de CHUB, SSOT "2IAM" 31 tables, 3 crans, 0 Bassine / Mode / EXP_2iam).
import { Iso } from '../outils/iso.mjs';
import { Scene } from '../outils/scene.mjs';

export function cover2iamFc() {
  const iso = new Iso(560, 290, { ox: 185, oy: 210, echelle: 0.84 });
  const tPg = ['#1e293b', '#0f172a', '#020617', '#64748b'];
  const tN2 = ['#5eead4', '#0d9488', '#0f766e', '#ccfbf1'];
  const tChub = ['#38bdf8', '#0284c7', '#0369a1', '#e0f2fe'];
  const tFront = ['#e2e8f0', '#94a3b8', '#64748b', '#ffffff'];
  const tIa = ['#c4b5fd', '#7c3aed', '#5b21b6', '#ede9fe'];

  iso.volume(-145, -62, 0, 290, 124, 22, tPg);
  iso.texte('gauche', 0, 62, 11, 'PG 17 "2IAM" (31 tables) + "Operations" (EP_FID/IAM)', { taille: 8.0 });

  iso.volume(-140, -56, 32, 280, 112, 24, tN2);
  iso.texte('gauche', 0, 56, 44, '4 Modules N2 + 2 Relais 2m_shell (2m_moteur v2.0)', { taille: 8.1 });

  iso.volume(-136, -50, 66, 272, 100, 22, tChub);
  iso.texte('gauche', 0, 50, 77, 'Bi-CHUB :3400 · 13 CHUB.2IAM.* (sur 563)', { taille: 8.3 });

  // Double voie EN AMONT de CHUB : IHM Angular & Client 2IAM en parallèle exact
  iso.volume(-130, -44, 98, 126, 88, 22, tFront);
  iso.texte('gauche', -67, 44, 109, 'Forge Anneau 1 (69 séq.)', { taille: 7.8, couleur: '#0f172a' });

  iso.volume(4, -44, 98, 126, 88, 22, tIa);
  iso.texte('gauche', 67, 44, 109, 'Client 2IAM (Amont)', { taille: 8.0 });

  iso.legende([130, -44, 110], 376, 54, 'EN AMONT de CHUB', 'IHM ≡ 2IAM · 3 crans · 4/4 ISO', { couleur: '#ddd6fe', taille: 9.5 });
  iso.legende([-130, -44, 110], 376, 114, 'Anneau 1 Pur (Lot 4A)', '69 séq. · 0 ID long · ForgeStore', { couleur: '#f1f5f9', taille: 9.5 });
  iso.legende([136, -24, 78], 376, 174, '13 Demandes CHUB.2IAM.*', 'RAM O(1) · Anti-boucle 422', { couleur: '#bae6fd', taille: 9.5 });
  iso.legende([145, 42, 11], 376, 234, 'SSOT "2IAM" (31 tables)', '18 pistons SQL · 0 EXP_2iam_*', { couleur: '#99f6e4', taille: 9.5 });

  return iso.html();
}

export default () => ({
  ancrageForecast2iam() {
    const s = new Scene(620, 382);
    s.zone(8, 8, 604, 102, 'STRICTEMENT EN AMONT DE CHUB · Parallèle exact IHM Angular ≡ Client 2IAM (zéro contournement)', { ton: 'v' });
    s.boite('comp', 20, 36, 186, 62, 'Front Angular · Anneau 1', 'rjs-2iam.directive.ts · 69 séq.\n0 ID long · zone 49 · insp. 21', { ton: 'b', taille: 'mini' });
    s.boite('zt', 218, 36, 186, 62, 'Zone Tampon · ForgeStore', 'FORGE_SEQ (1..94) · Double index\nstatutDe(\'46\') · 0 RJSF TM', { ton: 'm', taille: 'mini' });
    s.boite('ia', 416, 36, 184, 62, 'IA / Client 2IAM (3 crans)', 'Appelle CHUB en amont (ISO)\nPropagation AsyncLocalStorage', { ton: 'p', plein: true, taille: 'mini' });

    s.boite('chub', 20, 126, 580, 48, 'Dispatcheur Bi-CHUB (:3400 → :3410 J1 / :3420 J2 / :3430 2IAM / :3440 Fin.) · 13 CHUB.2IAM.*', '8/13 CHUB.2IAM.* sur Pivot Autonome :3430 · 5/13 sur ops-2iam :3420 · Anti-boucle 422 · RBAC', { ton: 'm', plein: true, taille: 'mini' });

    s.zone(8, 190, 604, 184, 'Aval du Goulet CHUB · Jambe 2 : 4 Modules N2, 2 Relais 2m_shell & Double Schéma PG 17 (Gel J1 intact)', { ton: 'f' });
    s.boite('m1', 20, 218, 136, 64, 'ops-2iam (Transv.)', '13 CHUB.2IAM.* · RAM O(1)\nEP_IAM_action_logs', { ton: 'v', plein: true, taille: 'mini' });
    s.boite('m2', 168, 218, 136, 64, 'dev-fab-2iam-ids', 'EP_FID_ids/seq_n3/n2\nInjecte seqCode (3 JSON)', { ton: 'f', plein: true, taille: 'mini' });
    s.boite('m3', 316, 218, 136, 64, 'dev-fab-maj-code', 'Propagation mono-passe\nEP_FID_ids → sources', { ton: 'f', taille: 'mini' });
    s.boite('m4', 464, 218, 136, 64, 'dev-val-coherence', 'Bijection Base ↔ Code\n(IDs & 1..94) ↔ JSON', { ton: 'p', taille: 'mini' });

    s.boite('relais', 20, 298, 190, 62, '2 Relais 2m_shell (Règle 8)', 'pont-moteur-2iam.mjs (live)\nmoteur-2iam.mjs (Phase 4)', { ton: 'v', taille: 'mini' });
    s.boite('ssot', 224, 298, 192, 62, 'SSOT PG 17 "2IAM" (31 t.)', '19 + 12 tables · 19 types · 28 ctr.\n18 pistons · 2M_EXT_4 (1,79 ms)', { ton: 'g', plein: true, taille: 'mini' });
    s.boite('ops', 430, 298, 170, 62, 'Frontière "Operations"', 'EP_FID_ids/seq_n3/n2\nEP_IAM_action_logs · 0 EXP_2iam', { ton: 'n', taille: 'mini' });

    s.fleche('comp', 'zt', { par: 'd g', ton: 'm', double: true });
    s.fleche('zt', 'chub', { par: 'b h0.5', ton: 'm', double: true });
    s.fleche('ia', 'chub', { par: 'b h0.84', ton: 'p', double: true });
    s.fleche('chub', 'm1', { par: 'b0.117 h', ton: 'v' });
    s.fleche('chub', 'm2', { par: 'b0.372 h', ton: 'f' });
    s.fleche('chub', 'm3', { par: 'b0.628 h', ton: 'f' });
    s.fleche('chub', 'm4', { par: 'b0.883 h', ton: 'p' });
    s.fleche('m1', 'relais', { par: 'b h0.36', ton: 'v' });
    s.fleche('relais', 'ssot', { par: 'd g', ton: 'g' });
    s.fleche('m2', 'ops', { par: 'b0.85 h0.2', via: 290, ton: 'n', tirets: true });
    return s;
  },

  chaineBiChubEtPilote() {
    const s = new Scene(620, 260);
    s.zone(8, 8, 604, 244, 'Topologie Bi-CHUB 4/4 (:4300 / :3400 → :3410 / :3420 / :3430 / :3440), Forge+BPM & CI', { ton: 'n' });

    s.boite('web', 20, 40, 108, 72, 'Façade :4300', 'Angular Forge + BPM\n33 vues · 174 séq.', { ton: 'm', plein: true, taille: 'mini' });
    s.boite('disp', 142, 40, 114, 72, 'Bi-CHUB :3400', 'Dispatcheur amont\nhealthz 4/4 · 563 req.', { ton: 'p', plein: true, taille: 'mini' });
    s.boite('j1', 270, 40, 100, 72, 'Jambe 1 :3410', 'public (BPM)\nGel 1 381/1 381', { ton: 'n', taille: 'mini' });
    s.boite('j2', 384, 40, 102, 72, 'Jambe 2 :3420', 'Program + Ops\n5/13 CHUB.2IAM', { ton: 'f', taille: 'mini' });
    s.boite('m2', 500, 40, 100, 72, 'Pivots :3430/:40', '2IAM (8/13) :3430\nFin. 3A :3440', { ton: 'v', plein: true, taille: 'mini' });

    s.boite('pil', 20, 144, 286, 92, '2 Projets Live dans SSOT "2IAM" (209 séq.)', '• Forge : 94 IDs (Σ=4 465) · 6 vues / 69 attr.\n• BPM : 115 IDs (Σ=6 670) · 27 vues / 105 attr.\n• 23 écrans · 124 sections 3D · 4/4 ISO + Option B', { ton: 'g', taille: 'mini', align: 'gauche' });
    s.boite('ci', 322, 144, 278, 92, 'Portes CI Bloquantes (0 anomalie)', '• controle:moteur2iam = 0 (73 moteur / 1 342 hôte)\n• controle:chub = 0 (563 demandes · 0 contournement)\n• controle:gel-jambe1 = 1 381/1 381 SHA-256 intact', { ton: 'v', taille: 'mini', align: 'gauche' });

    s.fleche('web', 'disp', { par: 'd g', ton: 'm', double: true });
    s.fleche('disp', 'j1', { par: 'd0.3 g0.3', ton: 'n' });
    s.fleche('disp', 'j2', { par: 'b0.65 b0.35', via: 124, ton: 'f' });
    s.fleche('disp', 'm2', { par: 'b0.85 b0.5', via: 132, ton: 'v' });
    return s;
  },
});
