import { SUITE_NIGHTS, SUITE_SEVERITIES, type SuiteStates } from '../suite-cadre';
import type {
  ExpAlertSeverity,
  ExpAlertStatus,
  ExpBackupLocation,
  ExpBenchKind,
  ExpBenchStatus,
  ExpCheckStatus,
  ExpCheckType,
  ExpDeploymentRow,
  ExpDeploymentStatus,
  ExpEnvironment,
  ExpHealthLevel,
  ExpIncidentStatus,
  ExpInstanceStatus,
  ExpMatriceStatus,
  ExpMetricAxis,
  ExpMetricComparator,
  ExpNightRow,
  ExpPackageCategory,
  ExpProbeType,
  ExpRitualCadence,
  ExpSeverity,
  ExpSloParcItem,
  ExpSloState,
  ExpTopologieSchemaRow,
} from './tampon/exp.types';

/** Les états de Maintenance, MCO et Supervision : comment chacun se dit et se colore, une fois pour tous ses écrans. */
export const EXP_ETATS = {
  environnement: {
    local: { key: 'libelle.exp.inv.env-local', tone: 'info' },
    staging: { key: 'libelle.exp.inv.env-staging', tone: 'warn' },
    prod: { key: 'libelle.exp.inv.env-prod', tone: 'accent' },
  } satisfies SuiteStates<ExpEnvironment>,
  instance: {
    actif: { key: 'libelle.exp.inv.statut-actif', tone: 'ok' },
    maintenance: { key: 'libelle.exp.inv.statut-maintenance', tone: 'warn' },
    hors_ligne: { key: 'libelle.exp.inv.statut-hors-ligne', tone: 'danger' },
    archive: { key: 'libelle.exp.inv.statut-archive', tone: 'neutral' },
  } satisfies SuiteStates<ExpInstanceStatus>,
  sante: {
    en_ordre: { key: 'libelle.exp.sante.en-ordre', tone: 'ok' },
    attention: { key: 'libelle.exp.sante.attention', tone: 'warn' },
    critique: { key: 'libelle.exp.sante.critique', tone: 'danger' },
  } satisfies SuiteStates<ExpHealthLevel>,
  schema: {
    ok: { key: 'libelle.exp.v2.mnt.topo-schema-ok', tone: 'ok' },
    warning: { key: 'libelle.exp.v2.mnt.topo-schema-warn', tone: 'warn' },
    missing: { key: 'libelle.exp.v2.mnt.topo-schema-missing', tone: 'danger' },
  } satisfies SuiteStates<ExpTopologieSchemaRow['status']>,
  deploiement: {
    planifie: { key: 'libelle.exp.inst.dep-planifie', tone: 'info' },
    en_cours: { key: 'libelle.exp.inst.dep-en-cours', tone: 'info' },
    reussi: { key: 'libelle.exp.inst.dep-reussi', tone: 'ok' },
    echec: { key: 'libelle.exp.inst.dep-echec', tone: 'danger' },
    rollback: { key: 'libelle.exp.inst.dep-rollback', tone: 'warn' },
    annule: { key: 'libelle.exp.inst.dep-annule', tone: 'neutral' },
  } satisfies SuiteStates<ExpDeploymentStatus>,
  source: {
    github: { key: 'libelle.exp.inst.source-github' },
    local: { key: 'libelle.exp.inst.source-local' },
  } satisfies SuiteStates<ExpDeploymentRow['source']>,
  controle: {
    ok: { key: 'libelle.exp.inst.controle-conforme', tone: 'ok' },
    warning: { key: 'libelle.exp.inst.controle-a-verifier', tone: 'warn' },
    fail: { key: 'libelle.exp.inst.controle-en-echec', tone: 'danger' },
  } satisfies SuiteStates<ExpCheckStatus>,
  natureControle: {
    deploy_check: { key: 'libelle.exp.inst.controle-deploiement' },
    base_verifier: { key: 'libelle.exp.inst.controle-base' },
    certifier_installation: { key: 'libelle.exp.inst.controle-installation' },
    controle_local: { key: 'libelle.exp.inst.controle-poste' },
  } satisfies SuiteStates<ExpCheckType>,
  paquet: {
    metier: { key: 'libelle.exp.dist.cat-metier', tone: 'ok' },
    programme: { key: 'libelle.exp.dist.cat-programme', tone: 'info' },
    exploitation: { key: 'libelle.exp.dist.cat-exploitation', tone: 'accent' },
  } satisfies SuiteStates<ExpPackageCategory>,
  installation: {
    installe: { key: 'libelle.exp.dist.statut-installe', tone: 'ok' },
    maj_dispo: { key: 'libelle.exp.dist.statut-maj-dispo', tone: 'warn' },
    planifie: { key: 'libelle.exp.dist.statut-planifie', tone: 'info' },
    desinstalle_code: { key: 'libelle.exp.dist.statut-desinstalle-code', tone: 'accent' },
    retire: { key: 'libelle.exp.dist.statut-retire', tone: 'neutral' },
    non_installe: { key: 'libelle.exp.dist.statut-non-installe', tone: 'neutral' },
  } satisfies SuiteStates<ExpMatriceStatus>,
  nuit: SUITE_NIGHTS satisfies SuiteStates<ExpNightRow['nightState']>,
  support: {
    local: { key: 'libelle.exp.mco.loc-local' },
    external_disk: { key: 'libelle.exp.mco.loc-external' },
    s3: { key: 'libelle.exp.mco.loc-s3' },
  } satisfies SuiteStates<ExpBackupLocation>,
  cadence: {
    quotidien: { key: 'libelle.exp.v2.mco.cadence-quotidien' },
    hebdomadaire: { key: 'libelle.exp.v2.mco.cadence-hebdomadaire' },
    mensuel: { key: 'libelle.exp.v2.mco.cadence-mensuel' },
    trimestriel: { key: 'libelle.exp.v2.mco.cadence-trimestriel' },
  } satisfies SuiteStates<ExpRitualCadence>,
  /** Un incident d'exploitation va de P1 à P3 ; P4 est réservé aux tickets de Pilotage Programme. */
  gravite: { P1: SUITE_SEVERITIES.P1, P2: SUITE_SEVERITIES.P2, P3: SUITE_SEVERITIES.P3 } satisfies SuiteStates<ExpSeverity>,
  incident: {
    ouvert: { key: 'libelle.exp.inc.statut-ouvert', tone: 'danger' },
    diagnostic: { key: 'libelle.exp.inc.statut-diagnostic', tone: 'info' },
    remediation: { key: 'libelle.exp.inc.statut-remediation', tone: 'warn' },
    resolu: { key: 'libelle.exp.inc.statut-resolu', tone: 'ok' },
    clos: { key: 'libelle.exp.inc.statut-clos', tone: 'neutral' },
  } satisfies SuiteStates<ExpIncidentStatus>,
  /** Ce que vaut une mesure face à ses seuils : règle d'alerte, objectif de service. */
  mesure: {
    ok: { key: 'libelle.exp.sup.etat-ok', tone: 'ok' },
    warning: { key: 'libelle.exp.sup.etat-warning', tone: 'warn' },
    critical: { key: 'libelle.exp.sup.etat-critical', tone: 'danger' },
  } satisfies SuiteStates<ExpSloState | ExpAlertSeverity>,
  alerte: {
    active: { key: 'libelle.exp.sup.statut-active', tone: 'danger' },
    acknowledged: { key: 'libelle.exp.sup.statut-acquittee', tone: 'info' },
    resolved: { key: 'libelle.exp.sup.statut-resolue', tone: 'ok' },
  } satisfies SuiteStates<ExpAlertStatus>,
  axe: {
    perf: { key: 'libelle.exp.sup.axe-performance' },
    mco: { key: 'libelle.exp.sup.axe-mco' },
    dispo: { key: 'libelle.exp.sup.axe-disponibilite' },
  } satisfies SuiteStates<ExpMetricAxis>,
  famille: {
    http_chub: { key: 'libelle.exp.sup.famille-http' },
    process_lru: { key: 'libelle.exp.sup.famille-lru' },
    postgresql: { key: 'libelle.exp.sup.famille-pg' },
    mco: { key: 'libelle.exp.sup.famille-mco' },
  } satisfies SuiteStates,
  comparateur: {
    gt: { key: 'libelle.exp.v2.sup.comp-gt' },
    lt: { key: 'libelle.exp.v2.sup.comp-lt' },
    eq: { key: 'libelle.exp.v2.sup.comp-eq' },
  } satisfies SuiteStates<ExpMetricComparator>,
  budgetErreur: {
    normal: { key: 'libelle.exp.v2.sup.politique-normal', tone: 'ok' },
    vigilance: { key: 'libelle.exp.v2.sup.politique-vigilance', tone: 'warn' },
    gel_recommande: { key: 'libelle.exp.v2.sup.politique-gel', tone: 'danger' },
  } satisfies SuiteStates<ExpSloParcItem['politiqueBudget']>,
  sonde: {
    healthz: { key: 'libelle.exp.dispo.sonde-service' },
    api_health: { key: 'libelle.exp.dispo.sonde-base' },
    chub_session_etat: { key: 'libelle.exp.dispo.sonde-chub' },
    etancheite_hors_chub_404: { key: 'libelle.exp.dispo.sonde-etancheite' },
    csp_nonce_headers: { key: 'libelle.exp.dispo.sonde-en-tetes' },
  } satisfies SuiteStates<ExpProbeType>,
  banc: {
    volumetrie_10k: { key: 'libelle.exp.v2.sup.banc-volumetrie-dix-mille' },
    volumetrie_50k: { key: 'libelle.exp.v2.sup.banc-volumetrie-cinquante-mille' },
    chub_bench: { key: 'libelle.exp.v2.sup.banc-chub' },
    charge_haute: { key: 'libelle.exp.v2.sup.banc-charge-haute' },
    build_budgets: { key: 'libelle.exp.v2.sup.banc-poids-du-site' },
  } satisfies SuiteStates<ExpBenchKind>,
  verdict: {
    ok: { key: 'libelle.exp.perf.verdict-ok', tone: 'ok' },
    regression: { key: 'libelle.exp.perf.verdict-regression', tone: 'danger' },
  } satisfies SuiteStates<ExpBenchStatus>,
} as const;
