// Suite Exploitation (`exp`, EXP-P1 + EXP-P2 + EXP-P3) : indicateurs calculés par PROC_EXP_* / FUNC_EXP_* (`champs`) et saisies opérateur (`saisies`).
import { CHAMPS_EXP_P3, SAISIES_EXP_P3 } from './champs-p3.mjs';
const n = (nom, nature = null) => ({ nom, nature });
const s = (nom, description) => ({ nom, description });

export const champs = {
  scoreSante: n('Score de santé d’instance', 'registre'),
  tauxReussiteNuits30jPct: n('Taux de réussite des nuits (30 j)', 'registre'),
  couvertureRunbooksPct: n('Couverture des runbooks éprouvés', 'registre'),
  disponibilite1jPct: n('Disponibilité synthétique (24 h)', 'registre'),
  disponibilite7jPct: n('Disponibilité synthétique (7 j)', 'registre'),
  disponibilite30jPct: n('Disponibilité synthétique (30 j)', 'registre'),
  disponibilite90jPct: n('Disponibilité synthétique (90 j)', 'registre'),
  objectifDispoPct: n('Objectif de disponibilité SLO', 'registre'),
  budgetTotalMin: n('Budget d’erreur mensuel (min)', 'registre'),
  budgetConsommeMin: n('Budget d’erreur consommé (min)', 'registre'),
  budgetRestantMin: n('Budget d’erreur restant (min)', 'registre'),
  budgetConsommePct: n('Consommation du budget d’erreur', 'registre'),
  tauxConformiteLatencePct: n('Conformité latence p95 (30 j)', 'registre'),
  ecartPct: n('Écart face à la baseline officielle', 'registre'),
  cacheHitPct: n('Taux de succès du cache PostgreSQL', 'registre'),
  regressionPctLimit: n('Tolérance de régression', 'saisi'),
  ...CHAMPS_EXP_P3,
};

export const saisies = {
  instanceId: s('Instance Forecast', 'L’identifiant de l’instance Forecast ciblée par l’opération d’exploitation.'),
  installMode: s('Méthode d’installation', 'Le mode d’installation de l’instance Forecast (M1 à M6).'),
  versionLabel: s('Version du manifeste', 'L’étiquette de version identifiant une révision de forecast-instance.yaml (ex. v1.3.0-local).'),
  yamlContent: s('Manifeste YAML', 'Le contenu déclaratif du fichier forecast-instance.yaml (sans aucun secret en clair).'),
  targetRef: s('Référence cible', 'La branche, le tag Git ou la version de paquet déployée sur l’instance.'),
  fileName: s('Fichier de sauvegarde', 'Le nom de l’archive de sauvegarde PostgreSQL recensée pour la règle 3-2-1.'),
  secretCategory: s('Famille de secret', 'La catégorie du secret tourné (SOCLE_AUTH_SECRET, SOCLE_METRICS_TOKEN, TLS_CERT ou PG_PASSWORD), sans jamais stocker sa valeur.'),
  postmortem: s('Bilan post-mortem', 'L’analyse des causes, de l’impact et des actions préventives rédigée à la clôture d’un incident ou d’un exercice.'),
  warnThreshold: s('Seuil Warning', 'Le seuil de vigilance déclenchant une alerte de niveau warning pour cette métrique.'),
  critThreshold: s('Seuil Critical', 'Le seuil critique déclenchant une alerte de niveau critical pour cette métrique.'),
  availabilityPctX100: s('Objectif disponibilité (×100)', 'L’objectif de disponibilité SLO exprimé en centièmes de point (ex. 9990 pour 99,90 %).'),
  readP95Ms: s('Objectif latence p95 lecture', 'La latence p95 maximale visée en millisecondes pour les lectures CHUB.'),
  writeP95Ms: s('Objectif latence p95 écriture', 'La latence p95 maximale visée en millisecondes pour les écritures CHUB.'),
  maxNightAgeH: s('Âge maximal dernière nuit', 'L’âge maximal en heures de la dernière sauvegarde nocturne vérifiée.'),
  benchKind: s('Type de banc de performance', 'La famille de banc mesurée (volumetrie_10k, volumetrie_50k, chub_bench, charge_haute ou build_budgets).'),
  referenceVal: s('Valeur de référence baseline', 'La mesure contractuelle de référence utilisée pour détecter une régression.'),
  regressionPctLimit: s('Tolérance de régression (%)', 'Le pourcentage maximal de dérive admis au-dessus de la baseline avant verdict de régression.'),
  measuredVal: s('Valeur mesurée du banc', 'La valeur principale mesurée lors de la campagne de test de performance.'),
  reqId: s('Identifiant x-request-id', 'L’identifiant de corrélation propagé dans PostgreSQL via application_name = rjs:<reqId>.'),
  opsTotal: s('Volumétrie d’opérations simulée', 'Le nombre total d’opérations estimé pour le dimensionnement capacitaire T1–T4.'),
  comparator: s('Comparateur de seuil', 'L’opérateur de comparaison appliqué pour déclencher une alerte de supervision (gt, lt ou eq).'),
  metricKey: s('Indicateur de baseline', 'Le nom de la métrique mesurée servant de référence pour détecter une régression de performance.'),
  replicas: s('Répliques API simulées', 'Le nombre de processus Node.js API envisagé dans le simulateur capacitaire T1–T4.'),
  runbookCode: s('Code de fiche runbook', 'Le code de la fiche d’intervention guidée associée (I-01 à I-12).'),
  deliverableCode: s('Code de livrable Programme', 'Le code du livrable ciblé dans Pilotage Programme pour rattacher une preuve terrain (ex. RJSF-ME-02).'),
  users: s('Utilisateurs actifs simulés', 'Le nombre d’utilisateurs simultanés saisi dans le simulateur capacitaire T1–T4.'),
  ...SAISIES_EXP_P3,
};
