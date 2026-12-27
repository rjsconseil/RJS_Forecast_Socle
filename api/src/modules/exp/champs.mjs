// Suite Exploitation (`exp`, EXP-P1 + EXP-P3) : indicateurs calculés par PROC_EXP_* (`champs`) et saisies opérateur (`saisies`).
import { CHAMPS_EXP_P3, SAISIES_EXP_P3 } from './champs-p3.mjs';

const n = (nom, nature = null) => ({ nom, nature });
const s = (nom, description) => ({ nom, description });

export const champs = {
  scoreSante: n('Score de santé d’instance', 'registre'),
  tauxReussiteNuits30jPct: n('Taux de réussite des nuits (30 j)', 'registre'),
  couvertureRunbooksPct: n('Couverture des runbooks éprouvés', 'registre'),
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
  ...SAISIES_EXP_P3,
};
