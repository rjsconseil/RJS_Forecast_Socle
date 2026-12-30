// Schémas vectoriels de RJSF-DE-03 v1.0 (Bassin N2 bipolaire, Pivot 360°, N2 transverses uniques et 5 familles).
// Chaque scène mesure exactement 627 px de large (166 mm imprimés) et passe le contrôle géométrique Chrome 0 défaut.
import path from 'node:path';
import { fileURLToPath, pathToFileURL } from 'node:url';

const ICI = path.dirname(fileURLToPath(import.meta.url));
const OFFICIELLE_OUTILS = path.resolve(ICI, '../outils');
const { Scene } = await import(pathToFileURL(path.join(OFFICIELLE_OUTILS, 'scene.mjs')).href);
const { Iso } = await import(pathToFileURL(path.join(OFFICIELLE_OUTILS, 'iso.mjs')).href);

/** Couverture isométrique 3D : Orchestrateur Pilotage (5 N2) → Pivot EP_OUT_tool_states → 4 N2 Transverses uniques → N2 Métier des familles. */
export function bassinN2PivotCover({ clair = false, avant = null } = {}) {
  const L = clair ? 390 : 794;
  const d = new Iso(L, clair ? 400 : 640, { ox: clair ? 146 : 248, oy: clair ? 236 : 356, echelle: clair ? 0.49 : 0.86 });
  const f = clair ? 0.49 : 0.86;
  const vif = (nom) => !avant || avant.includes(nom);
  const fil = clair ? 'rgba(15,41,66,' : 'rgba(255,255,255,';
  const pale = ['rgba(255,255,255,.72)', 'rgba(255,255,255,.52)', 'rgba(255,255,255,.38)', `${fil}.22)`];
  const ton = (nom, t) => (vif(nom) ? t : pale);
  const encre = (nom, o) => (vif(nom) ? `rgba(255,255,255,${o})` : `${fil}.28)`);

  // Socle PostgreSQL 17 ("Program" + "Operations")
  d.volume(-14, -14, -54, 348, 206, 16, ton('pivot', ['#312e81', '#1e1b4b', '#0f172a', '#a5b4fc']), { epais: 1 });

  // Niveau 1 (bas) : Les modules N2 MÉTIER spécialisés des familles (11+ fournisseurs)
  const metiers = ['mnt-*', 'mco-*', 'sup-*', 'metier'];
  const wm = 320 / metiers.length;
  metiers.forEach((nom, i) => {
    d.volume(i * wm + 2, 0, -24, wm - 4, 174, 42, ton('metiers', ['#93c5fd', '#2563eb', '#1d4ed8', '#dbeafe']), { epais: 1 });
    d.texte('gauche', i * wm + wm / 2, 174, -3, nom, { taille: 12.2 * f, graisse: 700, couleur: encre('metiers', 0.96) });
  });

  // Niveau 2 : Les 4 Modules N2 TRANSVERSES UNIQUES de synchronisation par famille (`*-sync`)
  const syncs = ['mnt-sync', 'mco-sync', 'sup-sync', 'met-sync'];
  syncs.forEach((nom, i) => {
    d.volume(i * wm + 2, 10, 52, wm - 4, 154, 44, ton('syncs', ['#5eead4', '#0d9488', '#0f766e', '#ccfbf1']), { epais: 1 });
    d.texte('gauche', i * wm + wm / 2, 164, 74, nom, { taille: 11.4 * f, graisse: 700, couleur: encre('syncs', 0.98) });
  });

  // Niveau 3 (Cœur) : La Table de Communication Pivot `EP_OUT_tool_states` (`ops-etats-outils`)
  d.volume(12, 18, 134, 296, 138, 46, ton('pivot', ['#a5b4fc', '#4f46e5', '#3730a3', '#e0e7ff']), { epais: 1.2 });
  d.texte('gauche', 160, 156, 157, 'PIVOT · EP_OUT_tool_states', { taille: 13.8 * f, graisse: 700, couleur: encre('pivot', 0.99) });

  // Niveau 4 : Les 4 autres middlewares N2 du Pool #1 Pilotage Programme
  const pool = ['savoir', 'gouv', 'tickets', 'mco'];
  const wp = 296 / pool.length;
  pool.forEach((nom, i) => {
    d.volume(12 + i * wp + 2, 20, 214, wp - 4, 134, 38, ton('pilotage', ['#fdba74', '#ea580c', '#c2410c', '#ffedd5']), { epais: 1 });
    d.texte('gauche', 12 + i * wp + wp / 2, 154, 233, nom, { taille: 11.8 * f, graisse: 700, couleur: encre('pilotage', 0.98) });
  });

  // Niveau 5 (Sommet) : Application N3 Maîtresse Pilotage_Programme_Core
  d.volume(36, 26, 286, 248, 122, 36, ton('pilotage', ['#c4b5fd', '#7c3aed', '#6d28d9', '#ede9fe']), { epais: 1 });
  d.texte('gauche', 160, 148, 304, 'N3 · Pilotage Programme', { taille: 13.0 * f, graisse: 700, couleur: encre('pilotage', 0.98) });

  // Connexions en entonnoir strict
  const cable = clair ? 'rgba(55,48,163,.55)' : 'rgba(255,255,255,.62)';
  for (let i = 0; i < 4; i += 1) {
    const cx = i * wm + wm / 2;
    d.trait([[cx, 87, 18], [cx, 87, 52]], cable, { epais: 1.2 });
    d.trait([[cx, 87, 96], [160, 87, 134]], cable, { epais: 1.3 });
    d.trait([[160, 87, 180], [12 + i * wp + wp / 2, 87, 214]], cable, { epais: 1.2 });
  }
  d.trait([[160, 87, 252], [160, 87, 286]], cable, { epais: 1.4 });

  if (!clair) {
    const legendes = [
      { pt: [284, 87, 304], y: 66, titre: 'N3 Maître · Orchestrateur', sous: 'Pilotage_Programme_Core · Vue 360°' },
      { pt: [308, 87, 233], y: 150, titre: 'Pool N2 #1 · Pilotage', sous: 'savoir · gouvernance · tickets · mco' },
      { pt: [308, 87, 157], y: 244, titre: 'Zone d’échange Pivot', sous: 'ops-etats-outils · EP_OUT_tool_states' },
      { pt: [318, 87, 74], y: 344, titre: '1 N2 Transverse / Famille', sous: 'mnt-sync · mco-sync · sup-sync · metier-sync' },
      { pt: [318, 87, -3], y: 446, titre: 'N2 Métier des Familles', sous: '14 fournisseurs · 48 familyMetrics' },
    ];
    for (const lg of legendes) d.legende(lg.pt, 540, lg.y, lg.titre, lg.sous, { taille: 12 });
  }
  return d.html({ style: 'margin:0;' });
}

export default () => ({
  // Figure 1 · Chapitre 1 — Topologie bipolaire du bassin N2 et règle de l'entonnoir unique par famille
  'topologie-bipolaire-bassin-n2': () => {
    const s = new Scene(627, 488);

    // Versant A (Haut) : Orchestrateur Pilotage Programme (Pool N2 #1)
    s.zone(0, 0, 627, 134, 'Versant A — Orchestrateur Maître : Pilotage_Programme_Core & Pool N2 #1', { ton: 'v' });
    s.boite('n3prg', 152, 28, 323, 34, 'Application N3 Maîtresse : `Pilotage_Programme_Core`', 'Ordonnance, arbitre, consolide les 5 familles · Zéro logique métier locale', { ton: 'v', plein: true, taille: 'mini' });
    s.boite('sav', 14, 76, 142, 46, '`ops-savoir` (transv.)', 'KB · RBAC 5 rôles · Portail · Cmd+K · Alerting', { ton: 'b', taille: 'mini' });
    s.boite('gouv', 166, 76, 142, 46, '`ops-gouvernance` (mét.)', 'Projets · Gantt · Risques · Porte 8/8 · Comité', { ton: 'b', taille: 'mini' });
    s.boite('tck', 318, 76, 142, 46, '`ops-tickets` (mét.)', 'Tickets · Incidents unifiés · SLA · `OPS-EVENT`', { ton: 'b', taille: 'mini' });
    s.boite('mco', 470, 76, 143, 46, '`ops-mco` (mét.)', 'Ordonnanceur cron PG · Whitelist · Supervision', { ton: 'b', taille: 'mini' });

    // Frontière centrale : Table de communication Pivot
    s.boite('piv', 40, 158, 547, 54, 'ZONE D’ÉCHANGE PIVOT · `ops-etats-outils` (N2 transverse · Propriétaire P2 unique)', 'Tables `"Operations"."EP_OUT_tool_states"` + `EP_OUT_tool_capabilities` + `EP_OUT_tool_state_history` · Contrat `RJSF-TOOL-EXCHANGE-1.0`', { ton: 'f', plein: true, taille: 'mini' });

    // Versant B (Bas) : Les 4 Familles Fournisseurs avec 1 UNIQUE N2 transverse + N2 Métier + N3 groupés par M_app_groups
    s.zone(0, 236, 627, 250, 'Versant B — Familles Fournisseurs : 1 N2 transverse *-sync + N2 métier + 1 N3/outil groupés par M_app_groups', { ton: 'g', place: 'bas' });

    s.boite('s1', 14, 250, 142, 46, '`mnt-sync` (transv.)', 'Porte unique Famille 1 · 10 `familyMetrics`', { ton: 'g', plein: true, taille: 'mini' });
    s.boite('s2', 166, 250, 142, 46, '`mco-sync` (transv.)', 'Porte unique Famille 2 · 13 `familyMetrics`', { ton: 'g', plein: true, taille: 'mini' });
    s.boite('s3', 318, 250, 142, 46, '`sup-sync` (transv.)', 'Porte unique Famille 3 · 12 `familyMetrics`', { ton: 'g', plein: true, taille: 'mini' });
    s.boite('s4', 470, 250, 143, 46, '`metier-sync` (transv.)', 'Porte unique Famille 4 · 5 `familyMetrics`', { ton: 'g', plein: true, taille: 'mini' });

    s.boite('m1', 14, 314, 142, 62, 'N2 Métier Maintenance', '`mnt-deploiement` · `mnt-distribution-n3` · `mnt-admin-socle`', { ton: 'p', taille: 'mini' });
    s.boite('m2', 166, 314, 142, 62, 'N2 Métier MCO', '`mco-sauvegardes-rituels` · `mco-incidents-runbooks` · `ops-mco`', { ton: 'p', taille: 'mini' });
    s.boite('m3', 318, 314, 142, 62, 'N2 Métier Supervision', '`sup-metriques-prometheus` · `sup-sondes-slo` · `sup-perf-capacite`', { ton: 'p', taille: 'mini' });
    s.boite('m4', 470, 314, 143, 62, 'N2 Métier Forecast', '`budget` · `patrimoine` · `financement` (unique `F_`)', { ton: 'p', taille: 'mini' });

    s.boite('g1', 14, 394, 142, 54, 'Groupe `grp_maintenance`', '3 N3 reliés inter-N3 : `OUT-MNT-01`, `02`, `03`', { ton: 'm', taille: 'mini' });
    s.boite('g2', 166, 394, 142, 54, 'Groupe `grp_mco`', '3 N3 reliés inter-N3 : `OUT-MCO-01`, `02`, `03`', { ton: 'm', taille: 'mini' });
    s.boite('g3', 318, 394, 142, 54, 'Groupe `grp_supervision`', '3 N3 reliés inter-N3 : `OUT-SUP-01`, `02`, `03`', { ton: 'm', taille: 'mini' });
    s.boite('g4', 470, 394, 143, 54, 'Groupe `grp_metier`', 'N3 métier DSI / démos (`APP-METIER-*`)', { ton: 'm', taille: 'mini' });

    // Flèches propres sans traverser aucune boîte
    s.fleche('n3prg', 'sav', { par: 'b0.12 h', ton: 'v' });
    s.fleche('n3prg', 'gouv', { par: 'b0.38 h', ton: 'v' });
    s.fleche('n3prg', 'tck', { par: 'b0.62 h', ton: 'v' });
    s.fleche('n3prg', 'mco', { par: 'b0.88 h', ton: 'v' });

    s.fleche('sav', 'piv', { par: 'b h0.12', double: true, ton: 'f' });
    s.fleche('gouv', 'piv', { par: 'b h0.37', double: true, ton: 'f' });
    s.fleche('tck', 'piv', { par: 'b h0.63', double: true, ton: 'f' });
    s.fleche('mco', 'piv', { par: 'b h0.88', double: true, ton: 'f' });

    s.fleche('s1', 'piv', { par: 'h b0.12', double: true, ton: 'g' });
    s.fleche('s2', 'piv', { par: 'h b0.37', double: true, ton: 'g' });
    s.fleche('s3', 'piv', { par: 'h b0.63', double: true, ton: 'g' });
    s.fleche('s4', 'piv', { par: 'h b0.88', double: true, ton: 'g' });

    s.fleche('m1', 's1', { par: 'h b', double: true, ton: 'p' });
    s.fleche('m2', 's2', { par: 'h b', double: true, ton: 'p' });
    s.fleche('m3', 's3', { par: 'h b', double: true, ton: 'p' });
    s.fleche('m4', 's4', { par: 'h b', double: true, ton: 'p' });

    s.fleche('g1', 'm1', { par: 'h b', ton: 'm' });
    s.fleche('g2', 'm2', { par: 'h b', ton: 'm' });
    s.fleche('g3', 'm3', { par: 'h b', ton: 'm' });
    s.fleche('g4', 'm4', { par: 'h b', ton: 'm' });
    return s;
  },

  // Figure 2 · Chapitre 2 — Maillage bidirectionnel 360° des 5 middlewares N2 du Pool #1 Pilotage
  'maillage-360-pool-pilotage': () => {
    const s = new Scene(627, 344);
    s.boite('piv', 184, 124, 259, 96, 'PIVOT · `ops-etats-outils`', 'N2 `transverse` · Propriétaire P2 de `EP_OUT_tool_states`, `EP_OUT_tool_capabilities`, `EP_OUT_tool_state_history` · Émet `onToolStateChange` · 3 SQL 360°', { ton: 'f', plein: true, taille: 'mini' });

    s.boite('sav', 0, 0, 294, 92, '`ops-savoir` (N2 `transverse`)', 'Entrant : synchronise météo `EP_OUT_tools` + alerte externe P1 · Sortant : fournit `opsRbacVerifier` & `opsCatalogueOutilsSource` · Reçoit `Cmd+K` & `PortalCardContract`', { ton: 'v', taille: 'mini' });
    s.boite('gouv', 333, 0, 294, 92, '`ops-gouvernance` (N2 `metier`)', 'Entrant : ouvre `PRG_gaps` bloquant sur blocage/non-conformité outil · Intègre `avancementOutilsFamilles` dans Cockpit & Comité · Sortant : pousse preuves terrain', { ton: 'b', taille: 'mini' });
    s.boite('tck', 0, 252, 294, 92, '`ops-tickets` (N2 `metier`)', 'Entrant : ouvre/déduplique ticket P1/P2 sur outil critique/bloqué · Enrichit `detailTicket` (`toolState`) · Sortant : `ticket_sync` & `onOpsEvent` vers le pivot', { ton: 'o', taille: 'mini' });
    s.boite('mco', 333, 252, 294, 92, '`ops-mco` (N2 `metier`)', 'Entrant : évalue couverture MCO (`mco_coverage_evaluated`) · Expose `etatsOutils` dans liste MCO · Sortant : pousse chaque `mco_run` vers le pivot', { ton: 'g', taille: 'mini' });

    s.fleche('sav', 'piv', { par: 'b0.72 h0.20', double: true, ton: 'v' });
    s.fleche('gouv', 'piv', { par: 'b0.28 h0.80', double: true, ton: 'b' });
    s.fleche('tck', 'piv', { par: 'h0.72 b0.20', double: true, ton: 'o' });
    s.fleche('mco', 'piv', { par: 'h0.28 b0.80', double: true, ton: 'g' });
    return s;
  },

  // Figure 3 · Chapitre 3 — Anatomie en 7 blocs de la table de communication pivot et ses 2 satellites
  'anatomie-table-communication-pivot': () => {
    const s = new Scene(627, 360);
    s.zone(0, 0, 627, 258, 'Table centrale `"Operations"."EP_OUT_tool_states"` (1 ligne unique par `toolCode` · 7 blocs normatifs)', { ton: 'f' });

    s.boite('ba', 12, 30, 194, 68, 'Bloc A · Identité & Origine', '`toolCode`, `familyCode`, `contractVersion`, `dataOrigin` (`simule|reel|mixte`), `n2ProviderModuleId`, `n2ProviderConnected`', { ton: 'f', plein: true, taille: 'mini' });
    s.boite('bb', 216, 30, 195, 68, 'Bloc B · Pilotage Programme', '`projectCode`, `deliverableCode`, `lifecyclePhase` (`23514`), `currentMaturity`/`targetMaturity`, `progressPct`, jalons', { ton: 'v', taille: 'mini' });
    s.boite('bc', 421, 30, 194, 68, 'Bloc C · Qualité & Conformité', '`chubCompliancePct`, `sqlCompliancePct`, `testCoveragePct`, `docSyncStatus`, `securityAuditStatus`, `ciPipelineStatus`', { ton: 'b', taille: 'mini' });

    s.boite('bd', 12, 110, 194, 68, 'Bloc D · Santé Live & SLO', '`operationalStatus`, `healthStatus`, `availabilityPct`, `sloTargetPct`, `errorBudgetRemainingPct`, `latencyP95Ms`, `blockers[]`', { ton: 'o', taille: 'mini' });
    s.boite('be', 216, 110, 195, 68, 'Bloc E · `familyMetrics` (JSONB)', 'Validé par contrat de famille (`48` champs typés répartis sur les `5` familles) · `contractCompletenessPct`', { ton: 'g', plein: true, taille: 'mini' });
    s.boite('bf', 421, 110, 194, 68, 'Bloc F · `programDirectives`', 'Volet descendant : `requestedActions`, `requiredCapabilities`, `maintenanceWindow`, `freezeActive`, `priorityNote`', { ton: 'm', taille: 'mini' });

    s.boite('bg', 12, 190, 603, 56, 'Bloc G · Réconciliation & Moteur SQL 360° (`expOutilsPivot` · `expOutilsAvancementFamilles` · `FUNC_EP_OUT_matrice_croisee_n2`)', 'Détection d’écarts `hasDiscrepancy`, obsolescence `isStale`, dépassement `sloBreached`, score `readinessScorePct` et jointure sur 12 tables PG 17', { ton: 'b', taille: 'mini' });

    s.boite('sat1', 0, 282, 304, 78, 'Satellite 1 · `"Operations"."EP_OUT_tool_capabilities"`', 'Suivi granulaire des capacités & services N2 par outil (`expectedN2Module`, `chubDemand`, `status`, `progressPct`, `dataOrigin`, `verifiedByEvidence`)', { ton: 'g', forme: 'base', taille: 'mini' });
    s.boite('sat2', 323, 282, 304, 78, 'Satellite 2 · `"Operations"."EP_OUT_tool_state_history"`', 'Journal chronologique immuable des échanges (`actorSide`, `dataOrigin`, `eventType`, phase/santé avant→après, `bascule_reel`, `simulation`)', { ton: 'p', forme: 'base', taille: 'mini' });

    s.fleche('bg', 'sat1', { par: 'b0.25 h', double: true, ton: 'g' });
    s.fleche('bg', 'sat2', { par: 'b0.75 h', double: true, ton: 'p' });
    return s;
  },

  // Figure 4 · Chapitre 4 — Flux bidirectionnels, mode simulation et bascule simulé → réel
  'flux-bidirectionnels-bascule-reel': () => {
    const s = new Scene(627, 328);

    s.zone(0, 0, 627, 102, 'Flux Montant (Fournisseur → Synchroniseur Famille → Table Pivot → 4 N2 du Pilotage)', { ton: 'g' });
    s.boite('f1', 12, 30, 128, 58, '1 · N2 Métier', 'Collecte faits réels (instances, 3-2-1, SLO)', { ton: 'p', taille: 'mini' });
    s.boite('f2', 156, 30, 146, 58, '2 · N2 `*-sync` unique', 'Agrège, normalise `familyMetrics`, signe', { ton: 'g', plein: true, taille: 'mini' });
    s.boite('f3', 318, 30, 146, 58, '3 · `ops-etats-outils`', 'Valide contrat, écrit PG, bascule `simule→reel`', { ton: 'f', plein: true, taille: 'mini' });
    s.boite('f4', 480, 30, 135, 58, '4 · 4 N2 Pilotage', 'Gaps, Tickets, Portail, Couverture MCO', { ton: 'v', taille: 'mini' });

    s.zone(0, 118, 627, 100, 'Flux Descendant (Programme → Directives Pivot → Synchroniseur Famille → N2 Métier)', { ton: 'm' });
    s.boite('d1', 12, 146, 146, 58, '1 · Pilotage Programme', '`PILOTER` · jalons, gel, capacités attendues', { ton: 'v', plein: true, taille: 'mini' });
    s.boite('d2', 174, 146, 146, 58, '2 · `DIRECTIVES.LIRE`', 'Expose cibles, écarts, tickets/lacunes ouverts', { ton: 'f', taille: 'mini' });
    s.boite('d3', 336, 146, 138, 58, '3 · N2 `*-sync` unique', 'Relit et ventile par outil de sa famille', { ton: 'g', taille: 'mini' });
    s.boite('d4', 490, 146, 125, 58, '4 · N2 Métier', 'Adapte fenêtres, gel & priorités', { ton: 'p', taille: 'mini' });

    s.zone(0, 234, 627, 94, 'Cycle de vie de la provenance : Conception (`simule`) → Bascule automatique (`reel`) → Protection', { ton: 'o' });
    s.boite('s1', 12, 262, 184, 52, 'Phase 1 · `SIMULER`', '`dataOrigin = simule` · `n2ProviderConnected = false` · 11 outils cohérents', { ton: 'o', taille: 'mini' });
    s.boite('s2', 222, 262, 184, 52, 'Phase 2 · 1er push réel', '`COMMUNIQUER` (`reel`) → `basculeVersReel = true` · trace `bascule_reel`', { ton: 'g', plein: true, taille: 'mini' });
    s.boite('s3', 432, 262, 183, 52, 'Phase 3 · Verrou réel', 'Toute re-simulation place l’outil dans `ignoresReels` (0 écrasement)', { ton: 'f', taille: 'mini' });

    s.fleche('f1', 'f2', { par: 'd g', ton: 'g' });
    s.fleche('f2', 'f3', { par: 'd g', ton: 'f' });
    s.fleche('f3', 'f4', { par: 'd g', ton: 'v' });

    s.fleche('d1', 'd2', { par: 'd g', ton: 'v' });
    s.fleche('d2', 'd3', { par: 'd g', ton: 'g' });
    s.fleche('d3', 'd4', { par: 'd g', ton: 'p' });

    s.fleche('s1', 's2', { par: 'd g', ton: 'g' });
    s.fleche('s2', 's3', { par: 'd g', ton: 'f' });
    return s;
  },

  // Figure 5 · Chapitre 5 — Anatomie interne normative d'un module N2 transverse unique de famille
  'anatomie-n2-transverse-famille': () => {
    const s = new Scene(627, 298);
    s.zone(0, 0, 174, 298, 'N2 Métier de la famille', { ton: 'p' });
    s.boite('nm1', 12, 36, 150, 62, 'N2 Métier #1', 'Faits bruts outil A (`dependsOn: <fam>-sync`)', { ton: 'p', taille: 'mini' });
    s.boite('nm2', 12, 118, 150, 62, 'N2 Métier #2', 'Faits bruts outil B (`dependsOn: <fam>-sync`)', { ton: 'p', taille: 'mini' });
    s.boite('nm3', 12, 200, 150, 62, 'N2 Métier #3', 'Faits bruts outil C (`dependsOn: <fam>-sync`)', { ton: 'p', taille: 'mini' });

    s.zone(198, 0, 234, 298, 'UNIQUE N2 Transverse (`<fam>-sync`)', { ton: 'g' });
    s.boite('c1', 210, 36, 210, 52, '1 · Collecte & Réconciliation', 'Reçoit les signaux typés de chaque N2 métier · Déduplique', { ton: 'g', plein: true, taille: 'mini' });
    s.boite('c2', 210, 100, 210, 52, '2 · Validation Contrat Famille', '`validerMetriquesFamille()` · Calcul `contractCompletenessPct`', { ton: 'b', taille: 'mini' });
    s.boite('c3', 210, 164, 210, 52, '3 · Porte d’écriture unique', 'Pousse vers `ops-etats-outils` (`opsPivotEchange` ou `CHUB`)', { ton: 'f', plein: true, taille: 'mini' });
    s.boite('c4', 210, 228, 210, 52, '4 · Relais Descendant', 'Relit `DIRECTIVES.LIRE` · Cache & distribue gel/fenêtres', { ton: 'm', taille: 'mini' });

    s.zone(456, 0, 171, 298, 'Pivot & Programme', { ton: 'f' });
    s.boite('pv1', 468, 44, 147, 94, '`ops-etats-outils`', 'Écriture exclusive P2 dans `EP_OUT_tool_states` + `EP_OUT_tool_capabilities`', { ton: 'f', plein: true, taille: 'mini' });
    s.boite('pv2', 468, 160, 147, 116, 'Pool N2 #1 Pilotage', '`ops-gouvernance`, `ops-tickets`, `ops-mco`, `ops-savoir` réagissent en 360°', { ton: 'v', taille: 'mini' });

    s.fleche('nm1', 'c1', { par: 'd g0.35', ton: 'p' });
    s.fleche('nm2', 'c1', { par: 'd g0.65', ton: 'p' });
    s.fleche('nm3', 'c4', { par: 'd g', double: true, ton: 'm' });
    s.fleche('c1', 'c2', { par: 'b h', ton: 'g' });
    s.fleche('c2', 'c3', { par: 'b h', ton: 'b' });
    s.fleche('c3', 'pv1', { par: 'd g0.75', ton: 'f' });
    s.fleche('pv1', 'c4', { par: 'g0.88 d', ton: 'm', tirets: true });
    s.fleche('pv1', 'pv2', { par: 'b h', double: true, ton: 'v' });
    return s;
  },

  // Figure 6 · Chapitre 6 — Chaîne d'alimentation des Familles 1 (Maintenance) et 2 (MCO)
  'chaine-familles-maintenance-mco': () => {
    const s = new Scene(627, 404);

    s.zone(0, 0, 627, 194, 'Famille 1 · Maintenance & Déploiement (`10` champs `familyMetrics` · Porte unique `mnt-sync`)', { ton: 'b' });
    s.boite('mn1', 12, 28, 194, 96, '`mnt-deploiement` → `OUT-MNT-01`', '`instancesManagedCount`, `instancesHealthyCount`, `deploymentsTotal30d`, `deploymentSuccessRatePct`, `configDriftCount`', { ton: 'p', taille: 'mini' });
    s.boite('mn2', 216, 28, 195, 96, '`mnt-distribution-n3` → `OUT-MNT-02`', '`n3PackagesPublishedCount`, `n3CompatibilityCollisionsCount`, `lastDeploymentAt`', { ton: 'p', taille: 'mini' });
    s.boite('mn3', 421, 28, 194, 96, '`mnt-admin-socle` → `OUT-MNT-03`', '`pgSchemasIntegrityOk`, `lastIntegrityCheckAt`, intégrité 5 schémas PG 17', { ton: 'p', taille: 'mini' });
    s.boite('mns', 12, 142, 603, 42, 'UNIQUE N2 Transverse de Famille : `mnt-sync`', 'Agrège les `3` N2 métier Maintenance, valide les `10` champs et écrit `OUT-MNT-01/02/03` dans `EP_OUT_tool_states` (`dataOrigin = reel`)', { ton: 'g', plein: true, taille: 'mini' });

    s.zone(0, 210, 627, 194, 'Famille 2 · Maintien en Condition Opérationnelle (`13` champs `familyMetrics` · Porte unique `mco-sync`)', { ton: 'o' });
    s.boite('mc1', 12, 238, 194, 96, '`mco-sauvegardes-rituels` → `OUT-MCO-01`', '`backup321Compliant`, `lastBackupAgeHours`, `lastRestoreTestOk`, `rpoMinutes`, `rtoMinutes`, `ritualsOverdueCount`, `secretsExpiringSoonCount`', { ton: 'p', taille: 'mini' });
    s.boite('mc2', 216, 238, 195, 96, '`mco-incidents-runbooks` → `OUT-MCO-02`', '`runbooksTestedCount`, `runbooksTotalCount`, `gameDaysCompletedCount`, `mttaMinutes`, `mttrMinutes`', { ton: 'p', taille: 'mini' });
    s.boite('mc3', 421, 238, 194, 96, '`ops-mco` (Pool #1) → `OUT-MCO-03`', '`lastNightStatus`, exécutions cron PG (`pg_try_advisory_lock`), whitelist `execFile`', { ton: 'b', taille: 'mini' });
    s.boite('mcs', 12, 352, 603, 42, 'UNIQUE N2 Transverse de Famille : `mco-sync`', 'Agrège les `3` N2 MCO, valide les `13` champs et écrit `OUT-MCO-01/02/03` dans `EP_OUT_tool_states` (`dataOrigin = reel`)', { ton: 'g', plein: true, taille: 'mini' });

    s.fleche('mn1', 'mns', { par: 'b h0.16', ton: 'b' });
    s.fleche('mn2', 'mns', { par: 'b h0.50', ton: 'b' });
    s.fleche('mn3', 'mns', { par: 'b h0.84', ton: 'b' });
    s.fleche('mc1', 'mcs', { par: 'b h0.16', ton: 'o' });
    s.fleche('mc2', 'mcs', { par: 'b h0.50', ton: 'o' });
    s.fleche('mc3', 'mcs', { par: 'b h0.84', ton: 'o' });
    return s;
  },

  // Figure 7 · Chapitre 7 — Chaîne d'alimentation des Familles 3 (Supervision) et 4 (Métier Forecast)
  'chaine-familles-supervision-metier': () => {
    const s = new Scene(627, 404);

    s.zone(0, 0, 627, 194, 'Famille 3 · Supervision, Disponibilité & Performances (`12` champs `familyMetrics` · Porte unique `sup-sync`)', { ton: 'v' });
    s.boite('sp1', 12, 28, 194, 96, '`sup-metriques-prometheus` → `OUT-SUP-01`', '`metricsCollectedCount`, `metricsExpectedCount`, `alertsFiringCount`, `alertsCriticalCount`', { ton: 'p', taille: 'mini' });
    s.boite('sp2', 216, 28, 195, 96, '`sup-sondes-slo` → `OUT-SUP-02`', '`probesActiveCount`, `probesPassingCount`, `sloBreachedCount`, `availabilityPct`, `errorBudgetRemainingPct`', { ton: 'p', taille: 'mini' });
    s.boite('sp3', 421, 28, 194, 96, '`sup-perf-capacite` → `OUT-SUP-03`', '`pgDeadTuplesRatioPct`, `pgCacheHitRatioPct`, `capacityHeadroomPct`, `activeCapacityTier`, `baselinesDriftCount`', { ton: 'p', taille: 'mini' });
    s.boite('sps', 12, 142, 603, 42, 'UNIQUE N2 Transverse de Famille : `sup-sync`', 'Agrège les `3` N2 Supervision, valide les `12` champs et écrit `OUT-SUP-01/02/03` dans `EP_OUT_tool_states` (`dataOrigin = reel`)', { ton: 'g', plein: true, taille: 'mini' });

    s.zone(0, 210, 627, 194, 'Famille 4 · Applications Métier Forecast (`5` champs `familyMetrics` · Porte unique `metier-sync`)', { ton: 'm' });
    s.boite('mt1', 12, 238, 194, 96, '`budget` (N2 greffé / Jambe 1)', '`activeUsersCount`, `chubRequests24h`, intégrité des cycles & mouvements', { ton: 'p', taille: 'mini' });
    s.boite('mt2', 216, 238, 195, 96, '`patrimoine` (N2 greffé / Jambe 1)', '`dataIntegrityOk`, cohérence des actifs et de la valorisation patrimoniale', { ton: 'p', taille: 'mini' });
    s.boite('mt3', 421, 238, 194, 96, '`financement` (Relais unique `F_`)', '`financementEngineLinked`, `functionalRegressionCount`, `F_VIEW_integrity = 0`', { ton: 'b', taille: 'mini' });
    s.boite('mts', 12, 352, 603, 42, 'Cible N2 Transverse de Famille : `metier-sync`', 'Observe J1 (`:3410`) & Pivot `F_` (`:3440`) via Bi-CHUB (J2 détachée) → `EP_OUT_tool_states`', { ton: 'g', plein: true, taille: 'mini' });

    s.fleche('sp1', 'sps', { par: 'b h0.16', ton: 'v' });
    s.fleche('sp2', 'sps', { par: 'b h0.50', ton: 'v' });
    s.fleche('sp3', 'sps', { par: 'b h0.84', ton: 'v' });
    s.fleche('mt1', 'mts', { par: 'b h0.16', ton: 'm' });
    s.fleche('mt2', 'mts', { par: 'b h0.50', ton: 'm' });
    s.fleche('mt3', 'mts', { par: 'b h0.84', ton: 'm' });
    return s;
  },
});
