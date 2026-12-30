// Schémas vectoriels de RJSF-J2-EP-03 (Outil EP-INS : Installation, Déploiement & Réception).
import { Iso } from '../outils/iso.mjs';
import { Scene } from '../outils/scene.mjs';

export function coverEp03() {
  const iso = new Iso(540, 295, { ox: 185, oy: 242, echelle: 0.86 });
  const tCli = ['#64748b', '#475569', '#1e293b', '#e2e8f0'];
  const tDb = ['#2563eb', '#1d4ed8', '#1e3a8a', '#dbeafe'];
  const tChk = ['#0ea5e9', '#0284c7', '#0c4a6e', '#e0f2fe'];
  const tUi = ['#14b8a6', '#0d9488', '#115e59', '#ccfbf1'];

  iso.volume(-120, -60, 0, 240, 120, 24, tCli);
  iso.texte('gauche', 0, 60, 12, 'CLI instance:setup · matrix', { taille: 8.0 });

  iso.volume(-100, -52, 38, 200, 104, 24, tDb);
  iso.texte('gauche', 0, 52, 50, 'EP_INS_deployments · checks', { taille: 8.2 });

  iso.volume(-80, -44, 76, 160, 88, 24, tChk);
  iso.texte('gauche', 0, 44, 88, 'Topologie · SBOM · SHA', { taille: 8.2 });

  iso.volume(-62, -34, 114, 124, 68, 22, tUi);
  iso.texte('gauche', 0, 34, 125, 'MPV · mnt-sync', { taille: 8.4 });

  iso.legende([62, -34, 125], 368, 74, 'Cockpit & mnt-sync', 'Assistant M1..M6 & pivot 360°', { couleur: '#99f6e4', taille: 9.5 });
  iso.legende([80, -44, 88], 368, 134, 'Réception & Topologie', 'Lecture seule sûre + SBOM 1.5', { couleur: '#bae6fd', taille: 9.5 });
  iso.legende([100, -52, 50], 368, 194, 'Tables EP_INS_*', 'eid déploiements · eic contrôles', { couleur: '#bfdbfe', taille: 9.5 });
  iso.legende([120, -60, 12], 368, 254, 'Passerelle CLI', 'Zéro shell arbitraire serveur', { couleur: '#cbd5e1', taille: 9.5 });

  return iso.html();
}

export default () => ({
  chaineDeploiementReception() {
    const s = new Scene(620, 295);
    s.zone(8, 8, 604, 279, 'Chaîne sécurisée de déploiement et contrôle de réception lecture seule sûre (EP-INS)', { ton: 'n' });

    s.boite('dep', 22, 40, 178, 70, 'Journal Déploiements (EP-INS)', '`CHUB.EXP.INSTALL` · github|local · dryRun · dbMigrated', { ton: 'm', plein: true, taille: 'petit' });
    s.boite('chk', 22, 134, 178, 134, '5 Contrôles Lecture Seule Sûre', '1. node_runtime · 2. process_memory (< 1 Go) · 3. package.json · 4. nuit.json · 5. moteur2_operations', { ton: 'f', taille: 'petit' });

    s.boite('tdep', 236, 40, 166, 70, 'EP_INS_deployments (eid)', 'startedAt · finishedAt auto si terminal · details jsonb', { ton: 'p', forme: 'base', taille: 'petit' });
    s.boite('sha', 236, 134, 166, 62, 'Empreinte SHA-256 (16 hex)', 'attestationSha256 · passedCount / failedCount', { ton: 'v', taille: 'petit' });
    s.boite('tchk', 236, 210, 166, 62, 'EP_INS_checks (eic)', 'deploy_check · base_verifier · controle_local', { ton: 'p', forme: 'base', taille: 'petit' });

    s.boite('syn', 438, 84, 158, 132, 'FUNC_EP_EXP_synthese', 'dernierDeploiementStatut (echec : -15 pts) · dernierControleStatut (fail : -15 / warn : -5) · niveauSante', { ton: 'f', plein: true, taille: 'petit' });

    s.fleche('dep', 'tdep', { par: 'd g', ton: 'm' });
    s.fleche('chk', 'sha', { par: 'd0.25 g', ton: 'f' });
    s.fleche('sha', 'tchk', { par: 'b h', ton: 'v' });
    s.fleche('tdep', 'syn', { par: 'd g0.25', ton: 'p', via: 420 });
    s.fleche('tchk', 'syn', { par: 'd g0.78', ton: 'p', via: 420 });
    return s;
  },

  topologieEtMntSync() {
    const s = new Scene(620, 275);
    s.zone(8, 8, 604, 259, 'Topologie live 4 schémas + SBOM CycloneDX 1.5, passerelle CLI et remontée mnt-sync', { ton: 'n' });

    s.boite('pg', 22, 40, 168, 96, '4 Schémas PostgreSQL 17', 'public (M1) · Financement · Program (M2) · Operations (M2) + états moteurs', { ton: 'p', forme: 'base', taille: 'petit' });
    s.boite('sbom', 22, 154, 168, 94, 'SBOM CycloneDX 1.5 & CLI', '`.livraison/sbom-cyclonedx-1.5.json` · `instance:setup` · `install:matrix`', { ton: 'n', taille: 'petit' });

    s.boite('v2', 224, 68, 184, 134, 'Service Maintenance V2 (`ep_ins_*`)', '`CHUB.EXP.CORE.TOPOLOGIE.LIRE` · lecture seule observabilité + disque · liens `/admin`, `/reglages`, `/programme/portail`', { ton: 'm', plein: true, taille: 'petit' });

    s.boite('mpv', 442, 40, 156, 94, 'Vues MPV (/exploitation)', 'Bandeau Topologie + Onglets Déploiements, Contrôles & Assistant CLI M1..M6', { ton: 'f', taille: 'petit' });
    s.boite('piv', 442, 154, 156, 94, 'Pivot EP_OUT_tool_states', 'Adaptateur `mnt-sync` · OUT-MNT-01 & OUT-MNT-03 · `familyMetrics`', { ton: 'v', plein: true, taille: 'petit' });

    s.fleche('pg', 'v2', { par: 'd g0.30', ton: 'p', via: 206 });
    s.fleche('sbom', 'v2', { par: 'd g0.72', ton: 'n', via: 206 });
    s.fleche('v2', 'mpv', { par: 'd0.30 g', ton: 'm', via: 424 });
    s.fleche('v2', 'piv', { par: 'd0.72 g', ton: 'v', via: 424 });
    return s;
  },
});
