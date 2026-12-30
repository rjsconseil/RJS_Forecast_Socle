// Schémas vectoriels de RJSF-J2-EP-05 (Outil EP-MCO : Nuits, Sauvegardes 3-2-1, Rituels & Ordonnanceur PG 17).
import { Iso } from '../outils/iso.mjs';
import { Scene } from '../outils/scene.mjs';

export function coverEp05() {
  const iso = new Iso(540, 295, { ox: 185, oy: 242, echelle: 0.86 });
  const tDb = ['#d97706', '#b45309', '#78350f', '#fef3c7'];
  const tSql = ['#f59e0b', '#d97706', '#92400e', '#fde68a'];
  const tCron = ['#0ea5e9', '#0284c7', '#0c4a6e', '#e0f2fe'];
  const tUi = ['#10b981', '#059669', '#064e3b', '#d1fae5'];

  iso.volume(-120, -60, 0, 240, 120, 24, tDb);
  iso.texte('gauche', 0, 60, 12, '6 Tables EP_MCO_*', { taille: 8.2 });

  iso.volume(-100, -52, 38, 200, 104, 24, tSql);
  iso.texte('gauche', 0, 52, 50, 'FUNC_EP_MCO_etat · 3-2-1', { taille: 8.2 });

  iso.volume(-80, -44, 76, 160, 88, 24, tCron);
  iso.texte('gauche', 0, 44, 88, 'ops-mco · Verrou PG 17', { taille: 8.2 });

  iso.volume(-62, -34, 114, 124, 68, 22, tUi);
  iso.texte('gauche', 0, 34, 125, 'MPV · mco-sync', { taille: 8.4 });

  iso.legende([62, -34, 125], 368, 74, 'Cockpit & Escalade', 'Runbook I-11 · EP_TCK_tickets', { couleur: '#a7f3d0', taille: 9.5 });
  iso.legende([80, -44, 88], 368, 134, 'Ordonnanceur PG 17', 'pg_try_advisory_lock + execFile', { couleur: '#bae6fd', taille: 9.5 });
  iso.legende([100, -52, 50], 368, 194, 'Lecture epMcoEtat', 'RPO · Nuits 30 j · Règle 3-2-1', { couleur: '#fde68a', taille: 9.5 });
  iso.legende([120, -60, 12], 368, 254, '6 Tables EP_MCO_*', 'Nuits · 3-2-1 · Rituels · Secrets', { couleur: '#fed7aa', taille: 9.5 });

  return iso.html();
}

export default () => ({
  pipelineMco321EtSecrets() {
    const s = new Scene(620, 322);
    s.zone(8, 8, 604, 306, 'Chaîne MCO applicative (ep_mco_*) : nuit.json, règle 3-2-1, rituels, zéro-secret et calcul SQL epMcoEtat', { ton: 'n' });

    s.boite('nuit', 22, 36, 180, 62, 'Nuits `EP_MCO_nights` (emn)', 'Synchro `nuit.json` · dédup (ranAt|backupFile)', { ton: 'm', forme: 'base', taille: 'petit' });
    s.boite('bkp', 22, 106, 180, 62, 'Sauvegardes 3-2-1 (emb)', '`EP_MCO_backups` · local + ext chiffré + vérifié', { ton: 'f', forme: 'base', taille: 'petit' });
    s.boite('rit', 22, 176, 180, 62, 'Rituels `EP_MCO_rituals` (emr)', 'RIT-01..06 · quotidien / hebdo / mensuel / trim.', { ton: 'p', forme: 'base', taille: 'petit' });
    s.boite('sec', 22, 246, 180, 58, 'Rotations Secrets (ems)', '`EP_MCO_secret_rotations` · zéro secret · 14 j', { ton: 'r', forme: 'base', taille: 'petit' });

    s.boite('sql', 240, 100, 164, 134, 'FUNC_EP_MCO_etat', 'Lecture epMcoEtat (`EP_res_MCO_etat`) · RPO effectif (h) · Taux nuits 30 j % · regle321Conforme · retards & dues', { ton: 'o', plein: true, taille: 'petit' });

    s.boite('mpv', 440, 40, 158, 76, 'Vue MPV (/exploitation/mco)', 'KPI RPO/3-2-1 · Liste/Calendrier · bouton Runbook I-11', { ton: 'f', taille: 'petit' });
    s.boite('syn', 440, 132, 158, 74, 'FUNC_EP_EXP_synthese', 'Score santé global (-20 nuit echec, -10 hors 3-2-1)', { ton: 'm', taille: 'petit' });
    s.boite('piv', 440, 222, 158, 74, 'Pivot EP_OUT_tool_states', '`mco-sync` · 13 `familyMetrics` MCO (OUT-MCO-01/03)', { ton: 'v', taille: 'petit' });

    s.fleche('nuit', 'sql', { par: 'd g0.18', ton: 'm', via: 220 });
    s.fleche('bkp', 'sql', { par: 'd g0.40', ton: 'f', via: 224 });
    s.fleche('rit', 'sql', { par: 'd g0.64', ton: 'p', via: 224 });
    s.fleche('sec', 'sql', { par: 'd g0.86', ton: 'r', via: 220 });

    s.fleche('sql', 'mpv', { par: 'd0.22 g', ton: 'f', via: 420 });
    s.fleche('sql', 'syn', { par: 'd0.52 g', ton: 'm', via: 422 });
    s.fleche('sql', 'piv', { par: 'd0.82 g', ton: 'v', via: 420 });
    return s;
  },

  ordonnanceurVerrouEtEscalade() {
    const s = new Scene(620, 295);
    s.zone(8, 8, 604, 279, 'Ordonnanceur MCO autonome (ops-mco) : verrou consultatif PG 17, liste blanche 7 commandes et escalade ticket', { ton: 'n' });

    s.boite('tasks', 22, 42, 168, 68, 'EP_MCO_tasks (mco)', 'nextDueAt <= jour · status = active · autoOpenTicketOnFail', { ton: 'p', forme: 'base', taille: 'petit' });
    s.boite('cron', 22, 144, 168, 68, 'Cron Serveur (timer .unref)', 'piloterOrdonnanceur · intervalle 1..1440 min · tick manuel', { ton: 'm', plein: true, taille: 'petit' });
    s.boite('lock', 224, 42, 176, 82, 'Verrou PG 17 Anti-Chevauchement', '`FUNC_EP_MCO_cle_verrou` → `pg_try_advisory_lock` · unlock garanti en finally', { ton: 'v', plein: true, taille: 'petit' });
    s.boite('wl', 224, 146, 176, 84, 'Liste Blanche Fermée (execFile)', '7 cmds npm (`base:verifier`, `nuit`, `sbom`…) · `shell:false` · masquage secrets', { ton: 'f', taille: 'petit' });

    s.boite('runs', 434, 42, 164, 66, 'EP_MCO_runs (run)', 'outcome ok|warning|fail · linkedTicketId · details jsonb', { ton: 'p', forme: 'base', taille: 'petit' });
    s.boite('tck', 434, 122, 164, 68, 'Escalade EP_TCK_tickets', 'Si fail + autoOpenTicketOnFail : alerte P1 `ops-savoir` + ticket lié', { ton: 'r', taille: 'petit' });
    s.boite('out', 434, 204, 164, 68, 'Signal EP_OUT_tool_states', '`enregistrerSignalN2` (`mco_run`) · santé ok / warn / crit', { ton: 'g', taille: 'petit' });

    s.fleche('cron', 'tasks', { par: 'h b', ton: 'm' });
    s.fleche('tasks', 'lock', { par: 'd g', ton: 'p' });
    s.fleche('lock', 'wl', { par: 'b h', ton: 'v' });
    s.fleche('wl', 'runs', { par: 'd0.25 g0.70', ton: 'f', via: 416 });
    s.fleche('wl', 'tck', { par: 'd0.55 g0.50', ton: 'r', via: 416 });
    s.fleche('wl', 'out', { par: 'd0.85 g0.45', ton: 'g', via: 416 });
    return s;
  },
});
