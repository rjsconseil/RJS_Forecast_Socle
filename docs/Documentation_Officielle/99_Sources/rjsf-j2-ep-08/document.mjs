// RJSF-J2-EP-08 · Fiche Outil d'Exploitation EP_PRF — Performances, Baselines PG 17 & Capacité T1–T4 (v0.1, Jambe 2).
import { coverEpPrf } from './schemas.mjs';

export default {
  cle: 'rjsf-j2-ep-08',
  dossier: '04_Forecast_Exploitation_v0.1/2_Suite_Outils_Exploitation/2_Fiches_Outils_Exploitation',
  fichier: 'RJSF-J2-EP-08_Outil-EP-PRF_Performances-Baselines-PG17-et-Capacite_v0.1',
  serie: 'RJS Forecast d’Exploitation (Jambe 2) · Base v0.1 · Fiches Outils',
  reference: 'RJSF-J2-EP-08',
  genre: 'Fiche Outil d’Exploitation — Trigramme EP_PRF (Famille 3 · Supervision)',
  titre: 'EP_PRF : Perf, PG 17 & Capacité',
  tailleTitre: 32,
  sousTitre: '5 baselines officielles, détection SQL de régression, santé PostgreSQL 17, corrélation x-request-id, simulateur T1–T4 et brouillon YAML.',
  courant: 'Fiche Outil EP_PRF · Performances, Baselines PG 17 & Capacité (RJSF-J2-EP-08 v0.1)',
  version: '0.1',
  etat: 'base de travail intermédiaire v0.1 (Jambe 2)',
  date: '29 décembre 2026',
  couleurs: { a: '#b45309', fonce: '#451a03', fond: '#fffbeb', trait: '#fcd34d' },
  schemas: ['../rjsf-j2-ep-08/schemas.mjs'],
  identite: [
    ['Référence', 'RJSF-J2-EP-08 (Code catalogue : `OUT-SUP-03` · Trigramme : `EP_PRF`)'],
    ['Famille', 'Famille 3 — Supervision, Disponibilité & Performances (`supervision`)'],
    ['Route UI', '`/exploitation/performances` (application N3 `exp` · Suite Exploitation)'],
    ['Trigramme SQL / JS', '`EP_PRF_*` / `ep_prf_*` · Lecture `epPrfBaselinesComp` (`FUNC_EP_PRF_comparer_baselines`) & `FUNC_EP_PRF_dimensionner`'],
    ['Tables `"Operations"`', '`EP_PRF_baselines` (`epb`), `EP_PRF_benchmarks` (`epc`), `EP_PRF_sql_health` (`epq`)'],
    ['Préfixe CHUB', '`CHUB.EXP.PERF.*` (7 demandes sur CHUB #2, port 3420)'],
    ['Version', '0.1 — base de travail intermédiaire Jambe 2'],
    ['Date', '29 décembre 2026'],
  ],
  objet: 'Cette fiche documente l’outil **`EP_PRF`** (`OUT-SUP-03`) de la Jambe 2 dédié à la gouvernance des performances, de la santé PostgreSQL 17 et du dimensionnement capacitaire. Il gère les **5 baselines officielles**, détecte automatiquement toute régression en SQL pur, surveille le cache hit, le bloat et l’autovacuum PostgreSQL 17, corrèle chaque `x-request-id` dans `pg_stat_activity`, exécute le **simulateur capacitaire 100 % SQL T1–T4** et génère directement un brouillon déclaratif `forecast-instance.yaml`.',
  public: 'Aux DBA PostgreSQL 17, ingénieurs SRE/performance, architectes capacité, développeurs N2/N3 et agents IA qui suivent la tenue en charge et dimensionnent les déploiements Forecast.',
  perimetre: [
    ['5 Baselines & Bancs', 'Tables `EP_PRF_baselines` (`epb`) et `EP_PRF_benchmarks` (`epc`), 5 bancs officiels, verdict SQL `ok|regression` (`FUNC_EP_PRF_comparer_baselines`)'],
    ['Santé PostgreSQL 17', 'Table `EP_PRF_sql_health` (`epq`), collecte live `pgSante()` (`cacheHitPctX100`, `deadTuplesTotal`, `topBloat`, `topQueries`, connexions)'],
    ['Corrélation x-request-id', 'Traçage bout-en-bout HTTP → `pg_stat_activity` (`application_name = rjs:<reqId>`) croisé avec `EP_SUP_snapshots.rawMetrics`'],
    ['Simulateur T1–T4 & YAML', 'Fonction SQL pure `FUNC_EP_PRF_dimensionner(users, opsTotal, replicas)` et projection 1-clic en brouillon `forecast-instance.yaml`'],
  ],
  historique: [
    ['0.1', '29 décembre 2026', 'Création de la fiche d’outil d’exploitation `RJSF-J2-EP-08` (Jambe 2 · v0.1), alignée sur `api/src/modules/exp/perf/index.mjs`, `exp-p2-moteur2.sql` et `exp-performances.page.ts`'],
  ],
  lies: [
    ['RJSF-J2-EP-00', 'Vue d’ensemble de la Suite d’Outils d’Exploitation Jambe 2 (`EP_<TRIG>_*`, v0.1)'],
    ['RJSF-J2-EP-04', 'Outil `EP_INS` — destination du brouillon `forecast-instance.yaml` (`/exploitation/installation`)'],
    ['RJSF-J2-EP-06', 'Outil `EP_INC` — runbooks `I-09` (Performances PG) et `I-10` (Mémoire RSS / LRU)'],
    ['RJSF-J2-EP-07', 'Outil `EP_SUP` — alimentation conjointe de `EP_PRF_sql_health` et évaluation d’alertes SQL'],
    ['RJSF-J2-EP-10', 'Outil `EP_FRG` — extraction V3 en ligne N2 `sup-perf-capacite` et dimensionnement cellulaire CHUB'],
  ],
  couverture: () => coverEpPrf(),
  parties: [
    { hors: true, liminaire: true, chapitres: ['00-avant-de-commencer'] },
    {
      rang: 'I',
      titre: 'Baselines et santé PG 17',
      texte: 'Comment EP_PRF compare automatiquement chaque campagne de banc aux 5 baselines officielles en SQL pur, surveille la santé interne de PostgreSQL 17 et corrèle les requêtes lentes via x-request-id.',
      chapitres: ['01-baselines-officielles-et-detection-regression', '02-sante-postgresql-17-et-correlation-reqid'],
    },
    {
      rang: 'II',
      titre: 'Capacité T1–T4 et YAML',
      texte: 'Comment la fonction SQL FUNC_EP_PRF_dimensionner calcule l’architecture cible T1–T4 sans calcul JS, prépare le brouillon forecast-instance.yaml et s’articule avec la supervision et la V3.',
      chapitres: ['03-simulateur-capacitaire-t1-t4-et-brouillon-yaml', '04-contrats-chub-exploitation-et-trajectoire-v3'],
    },
  ],
};
