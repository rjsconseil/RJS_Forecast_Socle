// Contrat canonique d'échange bidirectionnel `RJSF-TOOL-EXCHANGE v1.0` pour la Zone d'Échange Pivot 360°
// (`ops-etats-outils` · `EP_OUT_tool_states` + `EP_OUT_tool_capabilities` + `EP_OUT_tool_state_history`).
//
// Ce module pur partagé (P3-conforme, importable par TOUT middleware N2 et TOUTE application N3 présente ou future) :
//   1. Spécifie de manière formelle, typée et auto-documentée les champs attendus de chaque famille d'outils
//      (`pilotage_programme`, `maintenance`, `mco`, `supervision`, `metier`) afin que leurs futurs modules N2
//      fournissent des données 100 % cohérentes et immédiatement exploitables par tous les N2 du Programme ;
//   2. Valide et normalise les métriques spécialisées par famille (`validerMetriquesFamille`) et calcule le taux
//      de complétude contractuelle (`contractCompletenessPct`) ;
//   3. Fournit un générateur déterministe de données simulées réalistes (`genererSimulationSuiteOutils`) pour
//      les 11 outils des 5 familles et leurs capacités détaillées, en attendant que chaque module N2 spécialisé
//      prenne le relais en mode réel (`dataOrigin: 'simule'` → bascule automatique en `'reel'`).

export const CONTRAT_ECHANGE_OUTILS_VERSION = 'RJSF-TOOL-EXCHANGE-1.0';

export const ORIGINES_DONNEES_OUTIL = Object.freeze(['simule', 'reel', 'mixte']);

export const SCENARIOS_SIMULATION_OUTILS = Object.freeze([
  'nominal_complet',
  'montee_v2_en_cours',
  'tension_exploitation',
]);

/** Spécification canonique des métriques spécialisées par famille d'outils (contrat pour les futurs N2). */
export const CONTRATS_FAMILLES_OUTILS = Object.freeze({
  pilotage_programme: Object.freeze({
    familyCode: 'pilotage_programme',
    ordre: 0,
    libelle: '0 · Pilotage Programme',
    n2FournisseursAttendus: Object.freeze(['ops-gouvernance', 'ops-savoir', 'ops-tickets', 'ops-mco', 'ops-etats-outils']),
    n2ConsommateursCibles: Object.freeze(['ops-gouvernance', 'ops-savoir']),
    champsMetriques: Object.freeze({
      programsManagedCount: Object.freeze({ type: 'integer', min: 0, unite: 'programmes', requisL3: true, description: 'Nombre de programmes actifs ou suivis.' }),
      projectsActiveCount: Object.freeze({ type: 'integer', min: 0, unite: 'projets', requisL3: true, description: 'Nombre de projets actifs dans le portefeuille.' }),
      deliverablesPromotedCount: Object.freeze({ type: 'integer', min: 0, unite: 'livrables', requisL3: true, description: 'Livrables promus en Documentation Officielle (8/8).' }),
      deliverablesTotalCount: Object.freeze({ type: 'integer', min: 0, unite: 'livrables', requisL3: true, description: 'Total des livrables inscrits au programme.' }),
      promotionGatePassRatePct: Object.freeze({ type: 'number', min: 0, max: 100, unite: '%', requisL3: true, description: 'Taux moyen de validation des 8 critères de promotion.' }),
      openAdrCount: Object.freeze({ type: 'integer', min: 0, unite: 'arbitrages', requisL3: false, description: 'Décisions d’architecture encore en attente d’arbitrage.' }),
      toolsTrackedCount: Object.freeze({ type: 'integer', min: 0, unite: 'outils', requisL3: true, description: 'Nombre d’outils consolidés dans le pivot 360°.' }),
      kbArticlesPublishedCount: Object.freeze({ type: 'integer', min: 0, unite: 'articles', requisL3: false, description: 'Articles publiés dans la Base de Connaissance.' }),
    }),
  }),

  maintenance: Object.freeze({
    familyCode: 'maintenance',
    ordre: 1,
    libelle: '1 · Maintenance & Déploiement',
    n2FournisseursAttendus: Object.freeze(['mnt-deploiement', 'mnt-distribution-n3', 'mnt-admin-socle']),
    n2ConsommateursCibles: Object.freeze(['ops-gouvernance', 'ops-tickets', 'ops-mco', 'ops-savoir']),
    champsMetriques: Object.freeze({
      instancesManagedCount: Object.freeze({ type: 'integer', min: 0, unite: 'instances', requisL3: true, description: 'Nombre d’instances Forecast recensées dans le parc.' }),
      instancesHealthyCount: Object.freeze({ type: 'integer', min: 0, unite: 'instances', requisL3: true, description: 'Instances du parc en état sain.' }),
      deploymentsTotal30d: Object.freeze({ type: 'integer', min: 0, unite: 'deploiements', requisL3: true, description: 'Déploiements exécutés sur les 30 derniers jours.' }),
      deploymentSuccessRatePct: Object.freeze({ type: 'number', min: 0, max: 100, unite: '%', requisL3: true, seuilAlerte: '< 95', description: 'Taux de réussite des déploiements.' }),
      configDriftCount: Object.freeze({ type: 'integer', min: 0, unite: 'derives', requisL3: true, seuilAlerte: '> 0', description: 'Écarts détectés entre manifestes YAML et état déployé.' }),
      n3PackagesPublishedCount: Object.freeze({ type: 'integer', min: 0, unite: 'paquets', requisL3: false, description: 'Paquets .rjs-app.tgz publiés dans le catalogue N3.' }),
      n3CompatibilityCollisionsCount: Object.freeze({ type: 'integer', min: 0, unite: 'collisions', requisL3: false, seuilAlerte: '> 0', description: 'Collisions de schémas/routes détectées à la distribution N3.' }),
      pgSchemasIntegrityOk: Object.freeze({ type: 'boolean', unite: 'booleen', requisL3: true, seuilAlerte: 'false', description: 'Intégrité vérifiée des 4 schémas PostgreSQL (0 orphelin, 0 garantie rompue).' }),
      lastDeploymentAt: Object.freeze({ type: 'string', unite: 'iso8601', requisL3: false, description: 'Horodatage du dernier déploiement.' }),
      lastIntegrityCheckAt: Object.freeze({ type: 'string', unite: 'iso8601', requisL3: false, description: 'Horodatage du dernier contrôle d’intégrité socle/base.' }),
    }),
  }),

  mco: Object.freeze({
    familyCode: 'mco',
    ordre: 2,
    libelle: '2 · Maintien en Condition Opérationnelle (MCO)',
    n2FournisseursAttendus: Object.freeze(['mco-sauvegardes-rituels', 'mco-incidents-runbooks', 'ops-mco']),
    n2ConsommateursCibles: Object.freeze(['ops-mco', 'ops-tickets', 'ops-gouvernance', 'ops-savoir']),
    champsMetriques: Object.freeze({
      backup321Compliant: Object.freeze({ type: 'boolean', unite: 'booleen', requisL3: true, seuilAlerte: 'false', description: 'Conformité prouvée à la règle de sauvegarde 3-2-1.' }),
      lastBackupAgeHours: Object.freeze({ type: 'number', min: 0, unite: 'heures', requisL3: true, seuilAlerte: '> 26', description: 'Âge de la dernière sauvegarde SHA-256 vérifiée.' }),
      lastRestoreTestOk: Object.freeze({ type: 'boolean', unite: 'booleen', requisL3: true, seuilAlerte: 'false', description: 'Résultat de la dernière épreuve de restauration sur base jetable.' }),
      rpoMinutes: Object.freeze({ type: 'integer', min: 0, unite: 'minutes', requisL3: true, description: 'Perte maximale de données mesurée (RPO).' }),
      rtoMinutes: Object.freeze({ type: 'integer', min: 0, unite: 'minutes', requisL3: true, description: 'Temps de reprise d’activité mesuré (RTO).' }),
      ritualsOverdueCount: Object.freeze({ type: 'integer', min: 0, unite: 'rituels', requisL3: true, seuilAlerte: '> 0', description: 'Rituels MCO périodiques arrivés à échéance non acquittés.' }),
      secretsExpiringSoonCount: Object.freeze({ type: 'integer', min: 0, unite: 'secrets', requisL3: true, seuilAlerte: '> 0', description: 'Secrets ou certificats TLS expirant sous 14 jours.' }),
      runbooksTestedCount: Object.freeze({ type: 'integer', min: 0, unite: 'runbooks', requisL3: false, description: 'Nombre de runbooks I-01..I-12 éprouvés sur le terrain.' }),
      runbooksTotalCount: Object.freeze({ type: 'integer', min: 0, unite: 'runbooks', requisL3: false, description: 'Nombre total de runbooks inscrits au catalogue MCO.' }),
      gameDaysCompletedCount: Object.freeze({ type: 'integer', min: 0, unite: 'exercices', requisL3: false, description: 'Nombre d’exercices PRA / Game Day complétés.' }),
      mttaMinutes: Object.freeze({ type: 'integer', min: 0, unite: 'minutes', requisL3: false, description: 'Temps moyen de prise en charge d’un incident (MTTA).' }),
      mttrMinutes: Object.freeze({ type: 'integer', min: 0, unite: 'minutes', requisL3: false, description: 'Temps moyen de résolution d’un incident (MTTR).' }),
      lastNightStatus: Object.freeze({ type: 'enum', values: Object.freeze(['ok', 'anomalies', 'fail', 'unknown']), unite: 'statut', requisL3: true, seuilAlerte: 'fail', description: 'Verdict du dernier bilan de nuit vérifié.' }),
    }),
  }),

  supervision: Object.freeze({
    familyCode: 'supervision',
    ordre: 3,
    libelle: '3 · Supervision, Disponibilité & Performances',
    n2FournisseursAttendus: Object.freeze(['sup-metriques-prometheus', 'sup-sondes-slo', 'sup-perf-capacite']),
    n2ConsommateursCibles: Object.freeze(['ops-mco', 'ops-tickets', 'ops-gouvernance', 'ops-savoir']),
    champsMetriques: Object.freeze({
      metricsCollectedCount: Object.freeze({ type: 'integer', min: 0, unite: 'metriques', requisL3: true, description: 'Nombre de métriques Prometheus/MCO collectées.' }),
      metricsExpectedCount: Object.freeze({ type: 'integer', min: 0, unite: 'metriques', requisL3: true, description: 'Nombre de métriques attendues par le référentiel.' }),
      probesActiveCount: Object.freeze({ type: 'integer', min: 0, unite: 'sondes', requisL3: true, description: 'Nombre de sondes synthétiques SLO actives.' }),
      probesPassingCount: Object.freeze({ type: 'integer', min: 0, unite: 'sondes', requisL3: true, description: 'Sondes synthétiques actuellement au vert.' }),
      alertsFiringCount: Object.freeze({ type: 'integer', min: 0, unite: 'alertes', requisL3: true, seuilAlerte: '> 0', description: 'Alertes SQL / Prometheus actives à l’instant T.' }),
      alertsCriticalCount: Object.freeze({ type: 'integer', min: 0, unite: 'alertes', requisL3: true, seuilAlerte: '> 0', description: 'Alertes de sévérité critique actives.' }),
      sloBreachedCount: Object.freeze({ type: 'integer', min: 0, unite: 'slo', requisL3: true, seuilAlerte: '> 0', description: 'Nombre de SLO en dépassement de budget d’erreur.' }),
      pgDeadTuplesRatioPct: Object.freeze({ type: 'number', min: 0, max: 100, unite: '%', requisL3: false, seuilAlerte: '> 10', description: 'Part de tuples morts MVCC dans PostgreSQL 17.' }),
      pgCacheHitRatioPct: Object.freeze({ type: 'number', min: 0, max: 100, unite: '%', requisL3: false, seuilAlerte: '< 95', description: 'Taux de succès du cache tampon PostgreSQL.' }),
      capacityHeadroomPct: Object.freeze({ type: 'number', min: 0, max: 100, unite: '%', requisL3: true, seuilAlerte: '< 20', description: 'Marge de capacité disponible avant changement de palier.' }),
      activeCapacityTier: Object.freeze({ type: 'enum', values: Object.freeze(['T1', 'T2', 'T3', 'T4']), unite: 'palier', requisL3: true, description: 'Palier de dimensionnement actif (T1 à T4).' }),
      baselinesDriftCount: Object.freeze({ type: 'integer', min: 0, unite: 'derives', requisL3: false, seuilAlerte: '> 0', description: 'Nombre de dérives de latence par rapport aux baselines.' }),
    }),
  }),

  metier: Object.freeze({
    familyCode: 'metier',
    ordre: 4,
    libelle: '4 · Applications Métier Forecast',
    n2FournisseursAttendus: Object.freeze(['budget', 'patrimoine', 'financement']),
    n2ConsommateursCibles: Object.freeze(['ops-gouvernance', 'ops-savoir']),
    champsMetriques: Object.freeze({
      activeUsersCount: Object.freeze({ type: 'integer', min: 0, unite: 'utilisateurs', requisL3: true, description: 'Utilisateurs actifs sur le périmètre applicatif.' }),
      chubRequests24h: Object.freeze({ type: 'integer', min: 0, unite: 'requetes', requisL3: true, description: 'Volume de demandes CHUB servies sur 24 heures.' }),
      financementEngineLinked: Object.freeze({ type: 'boolean', unite: 'booleen', requisL3: true, description: 'Branchement actif sur l’unique moteur de Financement.' }),
      functionalRegressionCount: Object.freeze({ type: 'integer', min: 0, unite: 'anomalies', requisL3: true, seuilAlerte: '> 0', description: 'Régressions fonctionnelles ouvertes.' }),
      dataIntegrityOk: Object.freeze({ type: 'boolean', unite: 'booleen', requisL3: true, seuilAlerte: 'false', description: 'Intégrité comptable et relationnelle vérifiée.' }),
    }),
  }),
});

/** Descripteur complet auto-documenté du contrat d'échange (servi par `CHUB.OPS.ETATS_OUTILS.CONTRAT.LIRE`). */
export const SPECIFICATION_CONTRAT_ECHANGE = Object.freeze({
  version: CONTRAT_ECHANGE_OUTILS_VERSION,
  tablePivot: 'Operations.EP_OUT_tool_states',
  tableCapacites: 'Operations.EP_OUT_tool_capabilities',
  tableHistorique: 'Operations.EP_OUT_tool_state_history',
  originesDonnees: ORIGINES_DONNEES_OUTIL,
  scenariosSimulation: SCENARIOS_SIMULATION_OUTILS,
  troncCommun: Object.freeze({
    identite: ['toolCode', 'toolTitle', 'familyCode', 'subFamily', 'toolRole', 'routePath', 'chubPrefix', 'schemaName', 'n2ProviderModuleId'],
    avancementProgramme: ['programId', 'projectId', 'projectCode', 'deliverableId', 'deliverableCode', 'streamCode', 'ownerRole', 'toolVersion', 'targetVersion', 'targetMaturity', 'currentMaturity', 'lifecyclePhase', 'progressPct', 'plannedFeaturesCount', 'completedFeaturesCount', 'nextMilestone', 'nextMilestoneDate'],
    qualiteConformite: ['chubCompliancePct', 'sqlCompliancePct', 'testCoveragePct', 'docSyncStatus', 'securityAuditStatus', 'isolationStatus', 'ciPipelineStatus', 'lastReleaseAt'],
    exploitationSante: ['operationalStatus', 'healthStatus', 'healthSummary', 'reportedVersion', 'reportedProgressPct', 'availabilityPct', 'sloTargetPct', 'errorBudgetRemainingPct', 'latencyP95Ms', 'errorRatePct', 'activeInstancesCount', 'alertsCount', 'capabilitiesDeclared', 'capabilitiesActive', 'blockers', 'lastHeartbeatAt'],
    directivesDescendantes: ['requestedActions', 'requiredCapabilities', 'maintenanceWindow', 'freezeActive', 'priorityNote'],
  }),
  familles: CONTRATS_FAMILLES_OUTILS,
});

/**
 * Valide et normalise `familyMetrics` contre le contrat canonique de la famille concernée.
 * Fonction pure : ne touche ni base ni état.
 * @param {string} familyCode
 * @param {Record<string, any> | null | undefined} brut
 * @param {{ strict?: boolean }} [options]
 */
export function validerMetriquesFamille(familyCode, brut, { strict = false } = {}) {
  const contrat = CONTRATS_FAMILLES_OUTILS[familyCode];
  if (!contrat) {
    return {
      valid: false,
      errors: [`Famille d’outil inconnue pour le contrat d’échange : ${familyCode}`],
      warnings: [],
      normalized: {},
      filledKeys: [],
      expectedKeys: [],
      requiredMissing: [],
      completenessPct: 0,
    };
  }
  const champs = contrat.champsMetriques;
  const expectedKeys = Object.keys(champs);
  if (brut === undefined || brut === null) {
    return {
      valid: !strict,
      errors: strict ? [`familyMetrics requis en mode strict pour la famille ${familyCode}.`] : [],
      warnings: [],
      normalized: {},
      filledKeys: [],
      expectedKeys,
      requiredMissing: expectedKeys.filter((k) => champs[k].requisL3),
      completenessPct: 0,
    };
  }
  if (typeof brut !== 'object' || Array.isArray(brut)) {
    return {
      valid: false,
      errors: ['familyMetrics doit être un objet JSON clé/valeur.'],
      warnings: [],
      normalized: {},
      filledKeys: [],
      expectedKeys,
      requiredMissing: expectedKeys.filter((k) => champs[k].requisL3),
      completenessPct: 0,
    };
  }

  const errors = [];
  const warnings = [];
  const normalized = {};
  const filledKeys = [];

  for (const [k, v] of Object.entries(brut)) {
    const spec = champs[k];
    if (!spec) {
      warnings.push(`Clé hors contrat canonique ${familyCode} conservée en extension : ${k}`);
      normalized[k] = v;
      continue;
    }
    if (v === null || v === undefined || v === '') continue;

    if (spec.type === 'integer') {
      const n = Number(v);
      if (!Number.isInteger(n)) {
        errors.push(`familyMetrics.${k} doit être un entier.`);
        continue;
      }
      if (spec.min !== undefined && n < spec.min) {
        errors.push(`familyMetrics.${k} doit être >= ${spec.min}.`);
        continue;
      }
      if (spec.max !== undefined && n > spec.max) {
        errors.push(`familyMetrics.${k} doit être <= ${spec.max}.`);
        continue;
      }
      normalized[k] = n;
      filledKeys.push(k);
    } else if (spec.type === 'number') {
      const n = Number(v);
      if (!Number.isFinite(n)) {
        errors.push(`familyMetrics.${k} doit être un nombre fini.`);
        continue;
      }
      if (spec.min !== undefined && n < spec.min) {
        errors.push(`familyMetrics.${k} doit être >= ${spec.min}.`);
        continue;
      }
      if (spec.max !== undefined && n > spec.max) {
        errors.push(`familyMetrics.${k} doit être <= ${spec.max}.`);
        continue;
      }
      normalized[k] = Math.round(n * 100) / 100;
      filledKeys.push(k);
    } else if (spec.type === 'boolean') {
      if (typeof v !== 'boolean') {
        errors.push(`familyMetrics.${k} doit être un booléen.`);
        continue;
      }
      normalized[k] = v;
      filledKeys.push(k);
    } else if (spec.type === 'enum') {
      const s = String(v).trim();
      if (!spec.values.includes(s)) {
        errors.push(`familyMetrics.${k} invalide (« ${s} »). Valeurs autorisées : ${spec.values.join(', ')}.`);
        continue;
      }
      normalized[k] = s;
      filledKeys.push(k);
    } else if (spec.type === 'string') {
      normalized[k] = String(v).trim();
      filledKeys.push(k);
    }
  }

  const requiredMissing = expectedKeys.filter((k) => champs[k].requisL3 && !filledKeys.includes(k));
  if (strict && requiredMissing.length > 0) {
    errors.push(`Champs requis L3 manquants pour ${familyCode} : ${requiredMissing.join(', ')}.`);
  }
  const completenessPct = expectedKeys.length === 0
    ? 100
    : Math.round((filledKeys.length / expectedKeys.length) * 100);

  return {
    valid: errors.length === 0,
    errors,
    warnings,
    normalized,
    filledKeys,
    expectedKeys,
    requiredMissing,
    completenessPct,
  };
}

/**
 * Génère un jeu complet, cohérent et réaliste de données simulées (`dataOrigin: 'simule'`) pour les 11 outils
 * répartis sur les 5 familles (et leurs capacités détaillées), permettant de valider et exploiter tout le pivot 360°
 * en attendant le branchement progressif des modules N2 réels de chaque famille.
 * @param {{ scenario?: string, programId?: string | null }} [options]
 */
export function genererSimulationSuiteOutils({ scenario = 'montee_v2_en_cours', programId = null } = {}) {
  const estTension = scenario === 'tension_exploitation';
  const estNominal = scenario === 'nominal_complet';
  const maintenant = new Date().toISOString();

  const outils = [
    // --- Famille 0 : Pilotage Programme ---
    {
      toolCode: 'PRG-00',
      toolTitle: 'Pilotage Programme & Poste de Commandement Exploitation',
      familyCode: 'pilotage_programme',
      subFamily: '0_Pilotage_Programme',
      toolRole: 'socle_pilotage',
      routePath: '/programme',
      chubPrefix: 'CHUB.PRG.*, CHUB.OPS.*',
      schemaName: 'Program + Operations',
      n2ProviderModuleId: 'ops-gouvernance',
      projectCode: 'PRG-V2',
      deliverableCode: 'APP-PRG-00',
      streamCode: 'V5',
      ownerRole: 'Responsable Programme',
      toolVersion: '2.0.0',
      targetVersion: '2.1.0',
      reportedVersion: '2.0.0',
      targetMaturity: 'L4_eprouve_officiel',
      currentMaturity: 'L3_operationnel',
      lifecyclePhase: 'operationnel',
      progressPct: estNominal ? 100 : 92,
      reportedProgressPct: estNominal ? 100 : 92,
      nextMilestone: 'Brancher les façades N3 V2 sur le Pool N2 #1 et le Pivot 360°',
      nextMilestoneDate: '2026-12-30',
      chubCompliancePct: 100,
      sqlCompliancePct: 100,
      testCoveragePct: 95,
      docSyncStatus: 'synchronise',
      securityAuditStatus: 'conforme',
      isolationStatus: 'conforme',
      ciPipelineStatus: 'vert',
      operationalStatus: 'nominal',
      healthStatus: 'ok',
      healthSummary: 'Pool N2 #1 opérationnel (5 middlewares transverses & métier) + Pivot 360° actif.',
      availabilityPct: 99.98,
      sloTargetPct: 99.9,
      errorBudgetRemainingPct: 96.0,
      latencyP95Ms: 42,
      errorRatePct: 0.02,
      activeInstancesCount: 1,
      alertsCount: 0,
      capabilitiesDeclared: ['gouvernance_gantt_sql', 'risques_5x5_residuel', 'tickets_sla_mtta_mttr', 'kb_tsvector_diff', 'pivot_etats_outils_360'],
      capabilitiesActive: ['gouvernance_gantt_sql', 'risques_5x5_residuel', 'tickets_sla_mtta_mttr', 'kb_tsvector_diff', 'pivot_etats_outils_360'],
      blockers: [],
      familyMetrics: {
        programsManagedCount: 1,
        projectsActiveCount: 8,
        deliverablesPromotedCount: 5,
        deliverablesTotalCount: 18,
        promotionGatePassRatePct: estNominal ? 92 : 68,
        openAdrCount: 1,
        toolsTrackedCount: 11,
        kbArticlesPublishedCount: 14,
      },
      programDirectives: {
        requestedActions: ['synchroniser_portail_v2', 'valider_adr_V7'],
        requiredCapabilities: ['pivot_etats_outils_360', 'export_comite_sql'],
        maintenanceWindow: '02:00-04:00 CET',
        freezeActive: false,
        priorityNote: 'Consolider 100 % des familles sur la table pivot EP_OUT_tool_states.',
      },
      capabilities: [
        { capabilityCode: 'PRG-CAP-01', title: 'Gouvernance Gantt, Charge & Risques 5×5 résiduel', category: 'n2_service', expectedN2Module: 'ops-gouvernance', chubDemand: 'CHUB.OPS.GOUVERNANCE.GANTT.LIRE', targetPhase: 'V1', status: 'operationnel', progressPct: 100, verifiedByEvidence: true },
        { capabilityCode: 'PRG-CAP-02', title: 'Pivot 360° États & Avancement des Outils par Famille', category: 'n2_service', expectedN2Module: 'ops-etats-outils', chubDemand: 'CHUB.OPS.ETATS_OUTILS.FAMILLES.LIRE', targetPhase: 'V2', status: 'operationnel', progressPct: 100, verifiedByEvidence: true },
        { capabilityCode: 'PRG-CAP-03', title: 'Interface N3 V2 branchée sur le Pool N2 #1', category: 'fonctionnalite', expectedN2Module: 'programme', chubDemand: 'CHUB.PRG.COCKPIT.LIRE', targetPhase: 'V2', status: estNominal ? 'operationnel' : 'en_cours', progressPct: estNominal ? 100 : 75, verifiedByEvidence: estNominal },
      ],
    },

    // --- Famille 1 : Maintenance & Déploiement (3 outils) ---
    {
      toolCode: 'OUT-MNT-01',
      toolTitle: 'Installation, Déploiement & Configuration',
      familyCode: 'maintenance',
      subFamily: '1_Maintenance',
      toolRole: 'maintenance_deploiement',
      routePath: '/exploitation/installation',
      chubPrefix: 'CHUB.EXP.CORE.*, CHUB.EXP.INSTALL.*',
      schemaName: 'Operations',
      n2ProviderModuleId: 'mnt-deploiement',
      projectCode: 'EXP-V2-MNT',
      deliverableCode: 'RJSF-ME-01',
      streamCode: 'V5',
      ownerRole: 'DevOps',
      toolVersion: '1.0.0',
      targetVersion: '2.0.0',
      reportedVersion: '1.0.0',
      targetMaturity: 'L4_eprouve_officiel',
      currentMaturity: 'L3_operationnel',
      lifecyclePhase: 'operationnel',
      progressPct: estNominal ? 100 : 80,
      reportedProgressPct: estNominal ? 100 : 80,
      nextMilestone: 'Brancher le module N2 mnt-deploiement avec diff YAML temps réel',
      nextMilestoneDate: '2026-12-29',
      chubCompliancePct: 100,
      sqlCompliancePct: 100,
      testCoveragePct: 88,
      docSyncStatus: 'synchronise',
      securityAuditStatus: 'conforme',
      isolationStatus: 'conforme',
      ciPipelineStatus: 'vert',
      operationalStatus: estTension ? 'degrade' : 'nominal',
      healthStatus: estTension ? 'warn' : 'ok',
      healthSummary: estTension ? '1 dérive YAML détectée sur instance préprod.' : 'Parc multi-instances sain et manifestes YAML alignés.',
      availabilityPct: estTension ? 99.65 : 99.95,
      sloTargetPct: 99.9,
      errorBudgetRemainingPct: estTension ? 42.0 : 91.5,
      latencyP95Ms: 68,
      errorRatePct: estTension ? 0.35 : 0.05,
      activeInstancesCount: 3,
      alertsCount: estTension ? 1 : 0,
      capabilitiesDeclared: ['inventaire_instances', 'editeur_yaml_declaratif', 'diff_yaml_env', 'deploiement_controle'],
      capabilitiesActive: ['inventaire_instances', 'editeur_yaml_declaratif', 'deploiement_controle'],
      blockers: [],
      familyMetrics: {
        instancesManagedCount: 3,
        instancesHealthyCount: estTension ? 2 : 3,
        deploymentsTotal30d: 14,
        deploymentSuccessRatePct: estTension ? 92.8 : 100,
        configDriftCount: estTension ? 1 : 0,
        n3PackagesPublishedCount: 5,
        n3CompatibilityCollisionsCount: 0,
        pgSchemasIntegrityOk: true,
        lastDeploymentAt: maintenant,
        lastIntegrityCheckAt: maintenant,
      },
      programDirectives: {
        requestedActions: ['implementer_n2_mnt_deploiement', 'ajouter_diff_yaml'],
        requiredCapabilities: ['inventaire_instances', 'diff_yaml_env'],
        maintenanceWindow: '02:00-04:00 CET',
        freezeActive: false,
        priorityNote: 'Basculer la télémétrie d’inventaire en dataOrigin=reel dès livraison du N2 Maintenance.',
      },
      capabilities: [
        { capabilityCode: 'MNT01-CAP-01', title: 'Inventaire multi-instances & états de santé', category: 'fonctionnalite', expectedN2Module: 'mnt-deploiement', chubDemand: 'CHUB.EXP.CORE.INSTANCES.LISTER', targetPhase: 'V1', status: 'operationnel', progressPct: 100, verifiedByEvidence: true },
        { capabilityCode: 'MNT01-CAP-02', title: 'Éditeur YAML forecast-instance.yaml & diff multi-environnements', category: 'fonctionnalite', expectedN2Module: 'mnt-deploiement', chubDemand: 'CHUB.EXP.INSTALL.YAML.DIFF', targetPhase: 'V2', status: estNominal ? 'operationnel' : 'en_cours', progressPct: estNominal ? 100 : 60, verifiedByEvidence: estNominal },
        { capabilityCode: 'MNT01-CAP-03', title: 'Alimentation temps réel du pivot EP_OUT_tool_states par N2 Maintenance', category: 'n2_service', expectedN2Module: 'mnt-deploiement', chubDemand: 'CHUB.OPS.ETATS_OUTILS.COMMUNIQUER', targetPhase: 'V2', status: estNominal ? 'operationnel' : 'planifie', progressPct: estNominal ? 100 : 20, verifiedByEvidence: false },
      ],
    },
    {
      toolCode: 'OUT-MNT-02',
      toolTitle: 'Catalogue & Distribution Applications N3',
      familyCode: 'maintenance',
      subFamily: '1_Maintenance',
      toolRole: 'maintenance_deploiement',
      routePath: '/exploitation/catalogue-n3',
      chubPrefix: 'CHUB.EXP.DISTRIB.*',
      schemaName: 'Operations',
      n2ProviderModuleId: 'mnt-distribution-n3',
      projectCode: 'EXP-LOT3',
      deliverableCode: 'RJSF-ME-04',
      streamCode: 'V3',
      ownerRole: 'Architecte Plateforme',
      toolVersion: '1.0.0',
      targetVersion: '2.0.0',
      reportedVersion: '1.0.0',
      targetMaturity: 'L4_eprouve_officiel',
      currentMaturity: 'L3_operationnel',
      lifecyclePhase: 'operationnel',
      progressPct: estNominal ? 100 : 85,
      reportedProgressPct: estNominal ? 100 : 85,
      nextMilestone: 'Publier le N2 mnt-distribution-n3 et éprouver la matrice Flotte',
      nextMilestoneDate: '2026-12-30',
      chubCompliancePct: 100,
      sqlCompliancePct: 100,
      testCoveragePct: 91,
      docSyncStatus: 'synchronise',
      securityAuditStatus: 'conforme',
      isolationStatus: 'conforme',
      ciPipelineStatus: 'vert',
      operationalStatus: 'nominal',
      healthStatus: 'ok',
      healthSummary: 'Catalogue .rjs-app.tgz et contrôles anti-collisions SQL (0 collision).',
      availabilityPct: 99.96,
      sloTargetPct: 99.9,
      errorBudgetRemainingPct: 94.0,
      latencyP95Ms: 55,
      errorRatePct: 0.03,
      activeInstancesCount: 3,
      alertsCount: 0,
      capabilitiesDeclared: ['catalogue_paquets_n3', 'verification_collisions_sql', 'matrice_flotte', 'desinstallation_2_temps'],
      capabilitiesActive: ['catalogue_paquets_n3', 'verification_collisions_sql', 'matrice_flotte', 'desinstallation_2_temps'],
      blockers: [],
      familyMetrics: {
        instancesManagedCount: 3,
        instancesHealthyCount: 3,
        deploymentsTotal30d: 8,
        deploymentSuccessRatePct: 100,
        configDriftCount: 0,
        n3PackagesPublishedCount: 6,
        n3CompatibilityCollisionsCount: 0,
        pgSchemasIntegrityOk: true,
        lastDeploymentAt: maintenant,
        lastIntegrityCheckAt: maintenant,
      },
      programDirectives: {
        requestedActions: ['finaliser_rjsf_me_04'],
        requiredCapabilities: ['catalogue_paquets_n3', 'matrice_flotte'],
        maintenanceWindow: '02:00-04:00 CET',
        freezeActive: false,
        priorityNote: 'Garantir 0 collision de schéma/préfixe à chaque publication de paquet N3.',
      },
      capabilities: [
        { capabilityCode: 'MNT02-CAP-01', title: 'Packaging .rjs-app.tgz & contrôles SQL anti-collisions', category: 'fonctionnalite', expectedN2Module: 'mnt-distribution-n3', chubDemand: 'CHUB.EXP.DISTRIB.COMPATIBILITE.LIRE', targetPhase: 'V1', status: 'operationnel', progressPct: 100, verifiedByEvidence: true },
        { capabilityCode: 'MNT02-CAP-02', title: 'Matrice Flotte croisée multi-instances', category: 'fonctionnalite', expectedN2Module: 'mnt-distribution-n3', chubDemand: 'CHUB.EXP.DISTRIB.MATRICE_FLOTTE.LIRE', targetPhase: 'V2', status: 'operationnel', progressPct: 90, verifiedByEvidence: true },
      ],
    },
    {
      toolCode: 'OUT-MNT-03',
      toolTitle: 'Administration Base, Moteurs & Socle',
      familyCode: 'maintenance',
      subFamily: '1_Maintenance',
      toolRole: 'maintenance_deploiement',
      routePath: '/admin',
      chubPrefix: 'CHUB.ADMIN.*, CHUB.REGLAGES.*',
      schemaName: 'public + Financement + Program + Operations',
      n2ProviderModuleId: 'mnt-admin-socle',
      projectCode: 'MOTEUR-02',
      deliverableCode: 'RJSF-PE-01',
      streamCode: 'V0',
      ownerRole: 'Architecte Socle',
      toolVersion: '1.3.0',
      targetVersion: '2.0.0',
      reportedVersion: '1.3.0',
      targetMaturity: 'L4_eprouve_officiel',
      currentMaturity: 'L3_operationnel',
      lifecyclePhase: 'operationnel',
      progressPct: estNominal ? 100 : 90,
      reportedProgressPct: estNominal ? 100 : 90,
      nextMilestone: 'Brancher la remontée automatique base:verifier vers le pivot 360°',
      nextMilestoneDate: '2026-12-31',
      chubCompliancePct: 100,
      sqlCompliancePct: 100,
      testCoveragePct: 94,
      docSyncStatus: 'synchronise',
      securityAuditStatus: 'conforme',
      isolationStatus: 'conforme',
      ciPipelineStatus: 'vert',
      operationalStatus: 'nominal',
      healthStatus: 'ok',
      healthSummary: 'Intégrité 4 schémas PG 17 validée (0 orphelin, 0 anomalie garanties).',
      availabilityPct: 99.99,
      sloTargetPct: 99.95,
      errorBudgetRemainingPct: 98.0,
      latencyP95Ms: 38,
      errorRatePct: 0.01,
      activeInstancesCount: 1,
      alertsCount: 0,
      capabilitiesDeclared: ['base_verifier_4_schemas', 'empaquetage_moteurs', 'sbom_cyclonedx', 'reglages_chub'],
      capabilitiesActive: ['base_verifier_4_schemas', 'empaquetage_moteurs', 'sbom_cyclonedx', 'reglages_chub'],
      blockers: [],
      familyMetrics: {
        instancesManagedCount: 1,
        instancesHealthyCount: 1,
        deploymentsTotal30d: 6,
        deploymentSuccessRatePct: 100,
        configDriftCount: 0,
        n3PackagesPublishedCount: 5,
        n3CompatibilityCollisionsCount: 0,
        pgSchemasIntegrityOk: true,
        lastDeploymentAt: maintenant,
        lastIntegrityCheckAt: maintenant,
      },
      programDirectives: {
        requestedActions: ['exposer_n2_mnt_admin_socle'],
        requiredCapabilities: ['base_verifier_4_schemas', 'sbom_cyclonedx'],
        maintenanceWindow: '02:00-04:00 CET',
        freezeActive: false,
        priorityNote: 'Maintenir le gel Jambe 1 intact (0 anomalie SHA-256).',
      },
      capabilities: [
        { capabilityCode: 'MNT03-CAP-01', title: 'Chaîne PG 17 base:* & vérification 4 schémas', category: 'conformite', expectedN2Module: 'mnt-admin-socle', chubDemand: 'CHUB.ADMIN.CONTROLES.LIRE', targetPhase: 'V1', status: 'operationnel', progressPct: 100, verifiedByEvidence: true },
        { capabilityCode: 'MNT03-CAP-02', title: 'SBOM CycloneDX 1.5 & contrôle licences', category: 'conformite', expectedN2Module: 'mnt-admin-socle', chubDemand: 'CHUB.OPS.MCO.EXECUTER_REEL', targetPhase: 'V2', status: 'operationnel', progressPct: 90, verifiedByEvidence: true },
      ],
    },

    // --- Famille 2 : Maintien en Condition Opérationnelle (MCO) (3 outils) ---
    {
      toolCode: 'OUT-MCO-01',
      toolTitle: 'Nuits, Sauvegardes 3-2-1, Rituels & Secrets',
      familyCode: 'mco',
      subFamily: '2_MCO',
      toolRole: 'mco_exploitation',
      routePath: '/exploitation/mco',
      chubPrefix: 'CHUB.EXP.MCO.*',
      schemaName: 'Operations',
      n2ProviderModuleId: 'mco-sauvegardes-rituels',
      projectCode: 'EXP-V2-MCO',
      deliverableCode: 'RJSF-ME-02',
      streamCode: 'V5',
      ownerRole: 'Exploitant MCO',
      toolVersion: '1.0.0',
      targetVersion: '2.0.0',
      reportedVersion: '1.0.0',
      targetMaturity: 'L4_eprouve_officiel',
      currentMaturity: 'L3_operationnel',
      lifecyclePhase: 'operationnel',
      progressPct: estNominal ? 100 : 78,
      reportedProgressPct: estNominal ? 100 : 78,
      nextMilestone: 'Brancher le N2 mco-sauvegardes-rituels + alertes rotation secrets < 14j',
      nextMilestoneDate: '2026-12-29',
      chubCompliancePct: 100,
      sqlCompliancePct: 100,
      testCoveragePct: 86,
      docSyncStatus: 'synchronise',
      securityAuditStatus: estTension ? 'avertissement' : 'conforme',
      isolationStatus: 'conforme',
      ciPipelineStatus: 'vert',
      operationalStatus: estTension ? 'degrade' : 'nominal',
      healthStatus: estTension ? 'warn' : 'ok',
      healthSummary: estTension ? '1 secret arrive à échéance < 14 jours et 1 rituel MCO en retard.' : 'Règle 3-2-1 prouvée, dernière nuit OK, rituels à jour.',
      availabilityPct: 99.94,
      sloTargetPct: 99.9,
      errorBudgetRemainingPct: estTension ? 55.0 : 90.0,
      latencyP95Ms: 62,
      errorRatePct: estTension ? 0.2 : 0.04,
      activeInstancesCount: 3,
      alertsCount: estTension ? 2 : 0,
      capabilitiesDeclared: ['synchro_nuit_json', 'preuve_sauvegarde_321', 'calendrier_6_rituels', 'registre_rotation_secrets'],
      capabilitiesActive: ['synchro_nuit_json', 'preuve_sauvegarde_321', 'calendrier_6_rituels', 'registre_rotation_secrets'],
      blockers: [],
      familyMetrics: {
        backup321Compliant: true,
        lastBackupAgeHours: estTension ? 27.5 : 6.2,
        lastRestoreTestOk: true,
        rpoMinutes: 15,
        rtoMinutes: 12,
        ritualsOverdueCount: estTension ? 1 : 0,
        secretsExpiringSoonCount: estTension ? 1 : 0,
        runbooksTestedCount: 6,
        runbooksTotalCount: 12,
        gameDaysCompletedCount: 1,
        mttaMinutes: 12,
        mttrMinutes: 38,
        lastNightStatus: estTension ? 'anomalies' : 'ok',
      },
      programDirectives: {
        requestedActions: ['automatiser_preuve_321_reelle', 'anticiper_rotation_tls_14j'],
        requiredCapabilities: ['preuve_sauvegarde_321', 'registre_rotation_secrets'],
        maintenanceWindow: '01:00-03:00 CET',
        freezeActive: false,
        priorityNote: 'Zéro secret stocké en clair ; alerte automatique J-14 vers ops-savoir.',
      },
      capabilities: [
        { capabilityCode: 'MCO01-CAP-01', title: 'Preuve SQL règle 3-2-1 & contrôle SHA-256 des sauvegardes', category: 'n2_service', expectedN2Module: 'mco-sauvegardes-rituels', chubDemand: 'CHUB.EXP.MCO.ETAT.LIRE', targetPhase: 'V1', status: 'operationnel', progressPct: 100, verifiedByEvidence: true },
        { capabilityCode: 'MCO01-CAP-02', title: 'Calendrier des 6 rituels acquittables & rotations de secrets', category: 'fonctionnalite', expectedN2Module: 'mco-sauvegardes-rituels', chubDemand: 'CHUB.EXP.MCO.SECRETS.CLORE_ROTATION', targetPhase: 'V2', status: estNominal ? 'operationnel' : 'en_cours', progressPct: estNominal ? 100 : 70, verifiedByEvidence: estNominal },
      ],
    },
    {
      toolCode: 'OUT-MCO-02',
      toolTitle: 'Incidents, 12 Runbooks I-01..I-12 & Game Day',
      familyCode: 'mco',
      subFamily: '2_MCO',
      toolRole: 'mco_exploitation',
      routePath: '/exploitation/incidents',
      chubPrefix: 'CHUB.EXP.INCIDENTS.*',
      schemaName: 'Operations',
      n2ProviderModuleId: 'mco-incidents-runbooks',
      projectCode: 'EXT-DOC-04',
      deliverableCode: 'EXT-GAMEDAYS',
      streamCode: 'V4',
      ownerRole: 'Exploitant MCO',
      toolVersion: '1.0.0',
      targetVersion: '2.0.0',
      reportedVersion: '1.0.0',
      targetMaturity: 'L4_eprouve_officiel',
      currentMaturity: 'L2_prototype',
      lifecyclePhase: estNominal ? 'operationnel' : 'qualification',
      progressPct: estNominal ? 100 : 65,
      reportedProgressPct: estNominal ? 100 : 65,
      nextMilestone: 'Éprouver les 6 derniers runbooks I-07..I-12 en Game Day PRA',
      nextMilestoneDate: '2027-01-05',
      chubCompliancePct: 100,
      sqlCompliancePct: 100,
      testCoveragePct: 82,
      docSyncStatus: 'synchronise',
      securityAuditStatus: 'conforme',
      isolationStatus: 'conforme',
      ciPipelineStatus: 'vert',
      operationalStatus: estTension ? 'bloque' : 'nominal',
      healthStatus: estTension ? 'crit' : 'ok',
      healthSummary: estTension ? 'Blocage Game Day : environnement de chaos isolé en attente.' : '6/12 runbooks éprouvés, synchronisation tickets unifiée active.',
      availabilityPct: 99.9,
      sloTargetPct: 99.9,
      errorBudgetRemainingPct: estTension ? 25.0 : 88.0,
      latencyP95Ms: 74,
      errorRatePct: estTension ? 0.5 : 0.06,
      activeInstancesCount: 2,
      alertsCount: estTension ? 1 : 0,
      capabilitiesDeclared: ['arbre_triage_rapide', 'runbooks_I01_I12', 'game_day_pra', 'capitalisation_kb_1clic'],
      capabilitiesActive: ['arbre_triage_rapide', 'capitalisation_kb_1clic'],
      blockers: estTension ? ['Environnement isolé de Game Day PRA non provisionné pour I-07..I-12'] : [],
      familyMetrics: {
        backup321Compliant: true,
        lastBackupAgeHours: 8.0,
        lastRestoreTestOk: true,
        rpoMinutes: 15,
        rtoMinutes: 20,
        ritualsOverdueCount: 0,
        secretsExpiringSoonCount: 0,
        runbooksTestedCount: estNominal ? 12 : 6,
        runbooksTotalCount: 12,
        gameDaysCompletedCount: estNominal ? 4 : 1,
        mttaMinutes: 10,
        mttrMinutes: 34,
        lastNightStatus: 'ok',
      },
      programDirectives: {
        requestedActions: ['eprouver_runbooks_I07_I12', 'enregistrer_preuves_game_day'],
        requiredCapabilities: ['runbooks_I01_I12', 'game_day_pra'],
        maintenanceWindow: '02:00-05:00 CET',
        freezeActive: false,
        priorityNote: 'Chaque exercice Game Day doit déposer une preuve dans ops-gouvernance.',
      },
      capabilities: [
        { capabilityCode: 'MCO02-CAP-01', title: 'Synchronisation bidirectionnelle INC ↔ TCK & capitalisation KB', category: 'n2_service', expectedN2Module: 'ops-tickets', chubDemand: 'CHUB.OPS.TICKETS.SYNCHRONISER_INCIDENTS', targetPhase: 'V1', status: 'operationnel', progressPct: 100, verifiedByEvidence: true },
        { capabilityCode: 'MCO02-CAP-02', title: 'Validation terrain des 12 runbooks I-01..I-12 (Game Day)', category: 'runbook', expectedN2Module: 'mco-incidents-runbooks', chubDemand: 'CHUB.EXP.INCIDENTS.GAMEDAY.CREER', targetPhase: 'V2', status: estNominal ? 'operationnel' : 'en_cours', progressPct: estNominal ? 100 : 50, verifiedByEvidence: estNominal },
      ],
    },
    {
      toolCode: 'OUT-MCO-03',
      toolTitle: 'Ordonnanceur MCO, Tickets & Base KB',
      familyCode: 'mco',
      subFamily: '2_MCO',
      toolRole: 'mco_exploitation',
      routePath: '/programme/exploitation',
      chubPrefix: 'CHUB.OPS.MCO.*, CHUB.OPS.TICKETS.*, CHUB.OPS.KB.*',
      schemaName: 'Program + Operations',
      n2ProviderModuleId: 'ops-mco',
      projectCode: 'PRG-V2',
      deliverableCode: 'APP-PRG-00',
      streamCode: 'V5',
      ownerRole: 'Exploitant MCO',
      toolVersion: '2.0.0',
      targetVersion: '2.0.0',
      reportedVersion: '2.0.0',
      targetMaturity: 'L4_eprouve_officiel',
      currentMaturity: 'L3_operationnel',
      lifecyclePhase: 'operationnel',
      progressPct: 100,
      reportedProgressPct: 100,
      nextMilestone: 'Activer la planification cron autonome en production Mac',
      nextMilestoneDate: '2026-12-29',
      chubCompliancePct: 100,
      sqlCompliancePct: 100,
      testCoveragePct: 96,
      docSyncStatus: 'synchronise',
      securityAuditStatus: 'conforme',
      isolationStatus: 'conforme',
      ciPipelineStatus: 'vert',
      operationalStatus: 'nominal',
      healthStatus: 'ok',
      healthSummary: 'Ordonnanceur cron PG advisory lock, SLA MTTA/MTTR et KB tsvector opérationnels.',
      availabilityPct: 99.97,
      sloTargetPct: 99.9,
      errorBudgetRemainingPct: 95.0,
      latencyP95Ms: 49,
      errorRatePct: 0.02,
      activeInstancesCount: 1,
      alertsCount: 0,
      capabilitiesDeclared: ['ordonnanceur_cron_pg_lock', 'whitelist_execfile_7_cmd', 'sla_mtta_mttr_sql', 'kb_tsvector_diff'],
      capabilitiesActive: ['ordonnanceur_cron_pg_lock', 'whitelist_execfile_7_cmd', 'sla_mtta_mttr_sql', 'kb_tsvector_diff'],
      blockers: [],
      familyMetrics: {
        backup321Compliant: true,
        lastBackupAgeHours: 5.0,
        lastRestoreTestOk: true,
        rpoMinutes: 15,
        rtoMinutes: 10,
        ritualsOverdueCount: 0,
        secretsExpiringSoonCount: 0,
        runbooksTestedCount: 12,
        runbooksTotalCount: 12,
        gameDaysCompletedCount: 2,
        mttaMinutes: 8,
        mttrMinutes: 25,
        lastNightStatus: 'ok',
      },
      programDirectives: {
        requestedActions: ['activer_cron_mco_nuit'],
        requiredCapabilities: ['ordonnanceur_cron_pg_lock', 'sla_mtta_mttr_sql'],
        maintenanceWindow: '02:00-04:00 CET',
        freezeActive: false,
        priorityNote: 'Déjà motorisé par le Pool N2 #1 (ops-mco, ops-tickets, ops-savoir).',
      },
      capabilities: [
        { capabilityCode: 'MCO03-CAP-01', title: 'Ordonnanceur Cron autonome avec verrou consultatif PG', category: 'n2_service', expectedN2Module: 'ops-mco', chubDemand: 'CHUB.OPS.MCO.ORDONNANCEUR.TICK', targetPhase: 'V1', status: 'operationnel', progressPct: 100, verifiedByEvidence: true },
        { capabilityCode: 'MCO03-CAP-02', title: 'Alerting externe HMAC/Spool sur échec MCO', category: 'n2_service', expectedN2Module: 'ops-savoir', chubDemand: 'CHUB.OPS.NOTIFICATIONS.TESTER', targetPhase: 'V1', status: 'operationnel', progressPct: 100, verifiedByEvidence: true },
      ],
    },

    // --- Famille 3 : Supervision, Disponibilité & Performances (3 outils) ---
    {
      toolCode: 'OUT-SUP-01',
      toolTitle: 'Supervision Temps Réel, 29 Métriques & Alertes',
      familyCode: 'supervision',
      subFamily: '3_Supervision',
      toolRole: 'supervision_slo',
      routePath: '/exploitation/supervision',
      chubPrefix: 'CHUB.EXP.SUP.*',
      schemaName: 'Operations',
      n2ProviderModuleId: 'sup-metriques-prometheus',
      projectCode: 'EXP-V2-SUP',
      deliverableCode: 'RJSF-PE-02',
      streamCode: 'V5',
      ownerRole: 'SRE',
      toolVersion: '1.0.0',
      targetVersion: '2.0.0',
      reportedVersion: '1.0.0',
      targetMaturity: 'L4_eprouve_officiel',
      currentMaturity: 'L3_operationnel',
      lifecyclePhase: 'operationnel',
      progressPct: estNominal ? 100 : 82,
      reportedProgressPct: estNominal ? 100 : 82,
      nextMilestone: 'Brancher le N2 sup-metriques-prometheus et l’escalade 1-clic alerte→ticket',
      nextMilestoneDate: '2026-12-29',
      chubCompliancePct: 100,
      sqlCompliancePct: 100,
      testCoveragePct: 89,
      docSyncStatus: 'synchronise',
      securityAuditStatus: 'conforme',
      isolationStatus: 'conforme',
      ciPipelineStatus: 'vert',
      operationalStatus: estTension ? 'degrade' : 'nominal',
      healthStatus: estTension ? 'warn' : 'ok',
      healthSummary: estTension ? '2 alertes actives sur latence CHUB P95.' : '29/29 métriques collectées, 0 alerte critique active.',
      availabilityPct: estTension ? 99.82 : 99.97,
      sloTargetPct: 99.9,
      errorBudgetRemainingPct: estTension ? 38.0 : 93.0,
      latencyP95Ms: estTension ? 215 : 58,
      errorRatePct: estTension ? 0.42 : 0.03,
      activeInstancesCount: 3,
      alertsCount: estTension ? 2 : 0,
      capabilitiesDeclared: ['collecte_29_metriques', 'alertes_sql_12_regles', 'escalade_alerte_ticket', 'flux_prometheus_v2'],
      capabilitiesActive: ['collecte_29_metriques', 'alertes_sql_12_regles', 'flux_prometheus_v2'],
      blockers: [],
      familyMetrics: {
        metricsCollectedCount: 29,
        metricsExpectedCount: 29,
        probesActiveCount: 5,
        probesPassingCount: estTension ? 4 : 5,
        alertsFiringCount: estTension ? 2 : 0,
        alertsCriticalCount: 0,
        sloBreachedCount: 0,
        pgDeadTuplesRatioPct: 2.1,
        pgCacheHitRatioPct: 99.4,
        capacityHeadroomPct: 72.0,
        activeCapacityTier: 'T1',
        baselinesDriftCount: estTension ? 1 : 0,
      },
      programDirectives: {
        requestedActions: ['brancher_n2_sup_metriques', 'relier_alertes_vers_ops_event'],
        requiredCapabilities: ['collecte_29_metriques', 'escalade_alerte_ticket'],
        maintenanceWindow: '03:00-04:00 CET',
        freezeActive: false,
        priorityNote: 'Relayer toute alerte critique sur CHUB.OPS.EMETTRE (nature=alerte).',
      },
      capabilities: [
        { capabilityCode: 'SUP01-CAP-01', title: 'Collecte 29 métriques Prometheus & MCO', category: 'sonde', expectedN2Module: 'sup-metriques-prometheus', chubDemand: 'CHUB.EXP.SUP.ALERTES.EVALUER', targetPhase: 'V1', status: 'operationnel', progressPct: 100, verifiedByEvidence: true },
        { capabilityCode: 'SUP01-CAP-02', title: 'Escalade automatique alerte critique → ticket OPS-EVENT', category: 'n2_service', expectedN2Module: 'sup-metriques-prometheus', chubDemand: 'CHUB.OPS.EMETTRE', targetPhase: 'V2', status: estNominal ? 'operationnel' : 'en_cours', progressPct: estNominal ? 100 : 65, verifiedByEvidence: estNominal },
      ],
    },
    {
      toolCode: 'OUT-SUP-02',
      toolTitle: 'Sondes Synthétiques, Disponibilité & Error Budget SLO',
      familyCode: 'supervision',
      subFamily: '3_Supervision',
      toolRole: 'supervision_slo',
      routePath: '/exploitation/supervision',
      chubPrefix: 'CHUB.EXP.SUP.SLO.*',
      schemaName: 'Operations',
      n2ProviderModuleId: 'sup-sondes-slo',
      projectCode: 'OBS-04',
      deliverableCode: 'RJSF-PE-02',
      streamCode: 'V2',
      ownerRole: 'SRE',
      toolVersion: '1.0.0',
      targetVersion: '2.0.0',
      reportedVersion: '1.0.0',
      targetMaturity: 'L4_eprouve_officiel',
      currentMaturity: 'L3_operationnel',
      lifecyclePhase: 'operationnel',
      progressPct: estNominal ? 100 : 84,
      reportedProgressPct: estNominal ? 100 : 84,
      nextMilestone: 'Brancher le N2 sup-sondes-slo et l’historique Uptime Bar 30j',
      nextMilestoneDate: '2026-12-30',
      chubCompliancePct: 100,
      sqlCompliancePct: 100,
      testCoveragePct: 87,
      docSyncStatus: 'synchronise',
      securityAuditStatus: 'conforme',
      isolationStatus: 'conforme',
      ciPipelineStatus: 'vert',
      operationalStatus: 'nominal',
      healthStatus: 'ok',
      healthSummary: '5/5 sondes synthétiques OK, budget d’erreur SLO préservé à 94 %.',
      availabilityPct: 99.96,
      sloTargetPct: 99.9,
      errorBudgetRemainingPct: 94.0,
      latencyP95Ms: 45,
      errorRatePct: 0.04,
      activeInstancesCount: 3,
      alertsCount: 0,
      capabilitiesDeclared: ['sondes_synthetiques_5', 'calcul_slo_sql', 'error_budget_30j', 'uptime_bar_30j'],
      capabilitiesActive: ['sondes_synthetiques_5', 'calcul_slo_sql', 'error_budget_30j'],
      blockers: [],
      familyMetrics: {
        metricsCollectedCount: 15,
        metricsExpectedCount: 15,
        probesActiveCount: 5,
        probesPassingCount: 5,
        alertsFiringCount: 0,
        alertsCriticalCount: 0,
        sloBreachedCount: 0,
        pgDeadTuplesRatioPct: 1.8,
        pgCacheHitRatioPct: 99.6,
        capacityHeadroomPct: 76.0,
        activeCapacityTier: 'T1',
        baselinesDriftCount: 0,
      },
      programDirectives: {
        requestedActions: ['brancher_n2_sup_sondes_slo'],
        requiredCapabilities: ['sondes_synthetiques_5', 'error_budget_30j'],
        maintenanceWindow: '03:00-04:00 CET',
        freezeActive: false,
        priorityNote: 'Publier le pourcentage exact de budget d’erreur dans EP_OUT_tool_states.',
      },
      capabilities: [
        { capabilityCode: 'SUP02-CAP-01', title: '5 sondes synthétiques rjs-probe-uptime & calcul SLO SQL', category: 'sonde', expectedN2Module: 'sup-sondes-slo', chubDemand: 'CHUB.EXP.SUP.SLO.LIRE', targetPhase: 'V1', status: 'operationnel', progressPct: 100, verifiedByEvidence: true },
        { capabilityCode: 'SUP02-CAP-02', title: 'Barre d’historique Uptime 30 jours', category: 'fonctionnalite', expectedN2Module: 'sup-sondes-slo', chubDemand: 'CHUB.EXP.SUP.SLO.LIRE', targetPhase: 'V2', status: estNominal ? 'operationnel' : 'en_cours', progressPct: estNominal ? 100 : 70, verifiedByEvidence: estNominal },
      ],
    },
    {
      toolCode: 'OUT-SUP-03',
      toolTitle: 'Performances, Baselines PG 17 & Dimensionnement T1–T4',
      familyCode: 'supervision',
      subFamily: '3_Supervision',
      toolRole: 'supervision_slo',
      routePath: '/exploitation/performances',
      chubPrefix: 'CHUB.EXP.PERF.*',
      schemaName: 'Operations',
      n2ProviderModuleId: 'sup-perf-capacite',
      projectCode: 'EXP-LOT2',
      deliverableCode: 'RJSF-ME-03',
      streamCode: 'V2',
      ownerRole: 'SRE',
      toolVersion: '1.0.0',
      targetVersion: '2.0.0',
      reportedVersion: '1.0.0',
      targetMaturity: 'L4_eprouve_officiel',
      currentMaturity: 'L3_operationnel',
      lifecyclePhase: estNominal ? 'operationnel' : 'integration',
      progressPct: estNominal ? 100 : 72,
      reportedProgressPct: estNominal ? 100 : 72,
      nextMilestone: 'Brancher le N2 sup-perf-capacite & simulateur T1–T4 vers YAML',
      nextMilestoneDate: '2027-01-03',
      chubCompliancePct: 100,
      sqlCompliancePct: 100,
      testCoveragePct: 84,
      docSyncStatus: 'synchronise',
      securityAuditStatus: 'conforme',
      isolationStatus: 'conforme',
      ciPipelineStatus: 'vert',
      operationalStatus: 'nominal',
      healthStatus: 'ok',
      healthSummary: 'Cache PG 99,5 %, dead tuples 1,9 %, marge capacité palier T1 : 74 %.',
      availabilityPct: 99.95,
      sloTargetPct: 99.9,
      errorBudgetRemainingPct: 92.0,
      latencyP95Ms: 52,
      errorRatePct: 0.02,
      activeInstancesCount: 1,
      alertsCount: 0,
      capabilitiesDeclared: ['comparateur_baselines_sql', 'sante_pg17_mvcc', 'simulateur_paliers_T1_T4', 'export_brouillon_yaml'],
      capabilitiesActive: ['comparateur_baselines_sql', 'sante_pg17_mvcc'],
      blockers: [],
      familyMetrics: {
        metricsCollectedCount: 18,
        metricsExpectedCount: 20,
        probesActiveCount: 3,
        probesPassingCount: 3,
        alertsFiringCount: 0,
        alertsCriticalCount: 0,
        sloBreachedCount: 0,
        pgDeadTuplesRatioPct: 1.9,
        pgCacheHitRatioPct: 99.5,
        capacityHeadroomPct: 74.0,
        activeCapacityTier: 'T1',
        baselinesDriftCount: 0,
      },
      programDirectives: {
        requestedActions: ['finaliser_simulateur_T1_T4', 'brancher_n2_sup_perf_capacite'],
        requiredCapabilities: ['comparateur_baselines_sql', 'simulateur_paliers_T1_T4'],
        maintenanceWindow: '03:00-04:00 CET',
        freezeActive: false,
        priorityNote: 'Relier les projections T1–T4 à la génération YAML de OUT-MNT-01.',
      },
      capabilities: [
        { capabilityCode: 'SUP03-CAP-01', title: 'Comparateur SQL des baselines & santé MVCC PostgreSQL 17', category: 'n2_service', expectedN2Module: 'sup-perf-capacite', chubDemand: 'CHUB.EXP.PERF.BASELINES.COMPARER', targetPhase: 'V1', status: 'operationnel', progressPct: 100, verifiedByEvidence: true },
        { capabilityCode: 'SUP03-CAP-02', title: 'Simulateur de capacité T1–T4 → brouillon forecast-instance.yaml', category: 'fonctionnalite', expectedN2Module: 'sup-perf-capacite', chubDemand: 'CHUB.EXP.PERF.CAPACITE.SIMULER', targetPhase: 'V2', status: estNominal ? 'operationnel' : 'en_cours', progressPct: estNominal ? 100 : 45, verifiedByEvidence: estNominal },
      ],
    },

    // --- Famille 4 : Applications Métier Forecast (suivi de référence) ---
    {
      toolCode: 'APP-METIER-MPV',
      toolTitle: 'Mon projet de vie (Application Métier Jambe 1 · Gelée)',
      familyCode: 'metier',
      subFamily: '4_Metier_Forecast',
      toolRole: 'application_metier',
      routePath: '/mon-projet-de-vie',
      chubPrefix: 'CHUB.MPV.*',
      schemaName: 'public + Financement',
      n2ProviderModuleId: 'budget',
      projectCode: 'MOTEUR-02',
      deliverableCode: 'RJSF-PRG-00',
      streamCode: 'V0',
      ownerRole: 'Architecte Socle',
      toolVersion: '1.3.0',
      targetVersion: '1.3.0',
      reportedVersion: '1.3.0',
      targetMaturity: 'L4_eprouve_officiel',
      currentMaturity: 'L4_eprouve_officiel',
      lifecyclePhase: 'operationnel',
      progressPct: 100,
      reportedProgressPct: 100,
      nextMilestone: 'Raccrochage paramétrable Jambe 1 ↔ Jambe 2',
      nextMilestoneDate: '2027-01-15',
      chubCompliancePct: 100,
      sqlCompliancePct: 100,
      testCoveragePct: 97,
      docSyncStatus: 'synchronise',
      securityAuditStatus: 'conforme',
      isolationStatus: 'conforme',
      ciPipelineStatus: 'vert',
      operationalStatus: 'nominal',
      healthStatus: 'ok',
      healthSummary: 'Jambe 1 scellée (1 383 fichiers SHA-256, 0 anomalie).',
      availabilityPct: 99.99,
      sloTargetPct: 99.9,
      errorBudgetRemainingPct: 99.0,
      latencyP95Ms: 36,
      errorRatePct: 0.0,
      activeInstancesCount: 1,
      alertsCount: 0,
      capabilitiesDeclared: ['budget_cycles', 'patrimoine_actifs', 'moteur_financement'],
      capabilitiesActive: ['budget_cycles', 'patrimoine_actifs', 'moteur_financement'],
      blockers: [],
      familyMetrics: {
        activeUsersCount: 1,
        chubRequests24h: 420,
        financementEngineLinked: true,
        functionalRegressionCount: 0,
        dataIntegrityOk: true,
      },
      programDirectives: {
        requestedActions: [],
        requiredCapabilities: ['budget_cycles', 'patrimoine_actifs', 'moteur_financement'],
        maintenanceWindow: '02:00-04:00 CET',
        freezeActive: true,
        priorityNote: 'Périmètre gelé (controle:gel-jambe1) jusqu’à maturité complète de la Jambe 2.',
      },
      capabilities: [
        { capabilityCode: 'MET-CAP-01', title: 'Socle métier Jambe 1 scellé & unique moteur de Financement', category: 'conformite', expectedN2Module: 'financement', chubDemand: 'CHUB.FINANCEMENT.ENVELOPPES.LIRE', targetPhase: 'V1', status: 'operationnel', progressPct: 100, verifiedByEvidence: true },
      ],
    },
  ];

  return {
    scenario,
    contractVersion: CONTRAT_ECHANGE_OUTILS_VERSION,
    generatedAt: maintenant,
    programId,
    outils: outils.map((o) => ({
      ...o,
      programId,
      dataOrigin: 'simule',
      simulatedScenario: scenario,
      n2ProviderConnected: false,
    })),
  };
}
