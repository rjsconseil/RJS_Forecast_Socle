# `OUT-SUP-03` — Outil Performances, Baselines PG 17, Corrélation & Capacité T1–T4 (v2.0)

| Propriété | Valeur |
|---|---|
| **Famille** | `3_Supervision` — Supervision, Disponibilité & Performances |
| **Statut actuel** | **Opérationnel (v2.0)** — Livré sur `main` (`PR #350`, `#352`, `#355` @ `0a33e29e`) & Vague 2 (`socle/v2-outils-mpv`) |
| **Interface Web** | `/exploitation/performances` (Phases MPV `01/02`, Comparateur 10 bancs SVG, Remédiation MVCC 1-clic, T1–T4 → Brouillon YAML) |
| **Habillage UI** | Cadre 1 MPV (`rjs-suite-shell`, rubrique `3_Supervision` `patrimoine`, `.astra-closing-banner` régression/cache hit, `.astra-rail` 5 modules) |
| **Moteur & Schéma PG 17** | Moteur #2 (`exploitation`) · Tables dans `"Operations"` |
| **Préfixes SQL / OM** | `EXP_P_baselines` (`epb`), `EXP_P_benchmarks` (`epc`), `EXP_P_sql_health` (`epq`) |
| **Procédure & Fonction SQL** | `PROC_EXP_P_comparer_baselines` (`expBaselinesComp`, `p_ordre = 6`) · `FUNC_EXP_P_dimensionner` (`STABLE`) |
| **Domaine CHUB** | `CHUB.EXP.PERF.*` (`7` demandes) |
| **Bancs CLI** | `bench:volumetrie`, `chub:bench`, `charge:haute`, `build:budgets` |
| **Doc Architecture Parent** | `RJSF-DA-02 · RJSF-MR-01` |
| **Clés Pivots `PF-*`** | `PF-IF1-0001..PF-IF1-0051` · `PF-J2A-0001..PF-J2A-0907` · `PF-J2M-0001..PF-J2M-1977` · `PF-GOU-0001..PF-GOU-0343` (`00_PILOTAGE-REVUE-PLATEFORME-FORECAST.xlsx`) |

---

## 1. Mission et périmètre fonctionnel actuel

`OUT-SUP-03` regroupe dans une console unique l'ensemble de l'**ingénierie performance et capacité** de RJS Forecast (spécifiée dans `RJSF-ME-03`) :

1. **Référentiel des 5 baselines officielles & détection SQL des régressions** (`EXP_P_baselines` + `EXP_P_benchmarks`) :
   - Pré-peuplé avec les **5 campagnes de référence** mesurées sur la plateforme :
     - `volumetrie_10k` : lecture complète 10 000 opérations — cible **`9,03 ms`** (`903` centièmes de ms).
     - `volumetrie_50k` : lecture complète 50 000 opérations — cible **`17,94 ms`** (`1794`).
     - `chub_bench` : traversée nominale CHUB — cible **`4,03 ms`** (`403`).
     - `charge_haute` : débit haute concurrence — cible **`204,0 req/s`** (`20400`).
     - `build_budgets` : budget bundle initial Angular (`main-*.js`) — plafond **`197 Ko`** (`197`).
   - Import de nouveaux résultats de campagnes (`CHUB.EXP.PERF.BANCS.IMPORTER`) et comparaison automatique en PostgreSQL (`PROC_EXP_P_comparer_baselines`) retournant l'écart absolu, l'écart en pourcentage et le verdict **`ok`**, **`attention`** ou **`regression`**.
2. **Santé interne PostgreSQL 17 en lecture seule** (`EXP_P_sql_health` + `m_sgbd.pgHealthStats`) :
   - Interroge en lecture seule strictement encadrée les catalogues système PostgreSQL 17 (`pg_stat_database`, `pg_stat_user_tables`, `pg_stat_statements` si actif, `pg_stat_activity`).
   - Affiche la **jauge SVG de Cache Hit Ratio** (`rjs-suite-gauge`, objectif `>= 99 %`), le top des tables à plus fort **bloat MVCC** (`n_dead_tup` / ratio de tuples morts) et le top des requêtes les plus coûteuses.
3. **Corrélation HTTP → PostgreSQL par `x-request-id`** (`CHUB.EXP.PERF.REQID.RECHERCHER`) :
   - Exploite l'instrumentation native du socle qui propage `application_name = 'rjs:<reqId>'` sur chaque requête PostgreSQL (`m_sgbd.pgActivitySearch`), permettant à un opérateur d'entrer un identifiant de requête HTTP et de retrouver immédiatement la session SQL active ou récente associée.
4. **Simulateur de capacité SQL `T1` à `T4`** (`FUNC_EXP_P_dimensionner`) :
   - Fonction PostgreSQL pure `STABLE` (`FUNC_EXP_P_dimensionner(p_users, p_ops_total, p_replicas)`) appliquant les abaques officiels `RJSF-ME-03 §4` : détermine la taille cible (`T1 Foyer`, `T2 Multi-foyers`, `T3 SaaS PME`, `T4 Haute volumétrie`), la taille recommandée du pool PG (`SOCLE_PG_POOL_MAX`), le budget mémoire RAM, la taille du cache LRU et déclenche automatiquement la recommandation **PgBouncer** au-delà du seuil de connexions simultanées.

---

> **Clés Pivots `PF-*` (section)** : `EXP_P_baselines` (`PF-J2M-0700`) ; `EXP_P_benchmarks` (`PF-J2M-0701`) ; `CHUB.EXP.PERF.BANCS.IMPORTER` (`PF-J2A-0604`) ; `PROC_EXP_P_comparer_baselines` (`PF-J2A-0905`) ; `EXP_P_sql_health` (`PF-J2M-0702`) ; `CHUB.EXP.PERF.REQID.RECHERCHER` (`PF-J2A-0608`) ; `FUNC_EXP_P_dimensionner` (`PF-J2A-0897`) — Onglet(s) : `04e_J2_Moteur2_Prg_Ops`, `04b_J2_Apps_N3_Exp_Forge`.

## 2. Modèle de données et fonctions SQL (`exp-p3-performances.sql`)

| Objet SQL | Schéma | Préfixe OM | Rôle |
|---|---|---|---|
| `"Operations"."EXP_P_baselines"` | `"Operations"` | `epb` | Les 5 baselines officielles de référence et tolérances (`code`, `unit`, `direction`, `referenceValue`, `warningDeltaPct`, `regressionDeltaPct`) |
| `"Operations"."EXP_P_benchmarks"` | `"Operations"` | `epc` | Campagnes de bancs importées par version/commit/instance (`baselineCode`, `measuredValue`, `commitSha`, `measuredAt`) |
| `"Operations"."EXP_P_sql_health"` | `"Operations"` | `epq` | Instantanés persistés de santé PG 17 (`cacheHitPct`, `deadTuplesTotal`, `activeConnections`, `topBloatJson`, `topSlowJson`) |
| `PROC_EXP_P_comparer_baselines` | `"Operations"` | — | Compare le dernier banc à chaque baseline officielle (`p_ordre = 6`, verdict SQL `ok` / `attention` / `regression`) |
| `FUNC_EXP_P_dimensionner` | `"Operations"` | — | Calcule en SQL le palier `T1–T4`, pool PG, RAM, LRU et recommandation PgBouncer |

---

> **Clés Pivots `PF-*` (section)** : `PROC_EXP_P_comparer_baselines` (`PF-J2A-0905`) ; `FUNC_EXP_P_dimensionner` (`PF-J2A-0897`) — Onglet(s) : `04b_J2_Apps_N3_Exp_Forge`.

## 3. Contrat CHUB (`7` demandes)

| Demande CHUB | Nature | Effet |
|---|---|---|
| `CHUB.EXP.PERF.BASELINES.LISTER` | Lecture | Exécute `PROC_EXP_P_comparer_baselines` et renvoie les 5 baselines avec leur dernier verdict SQL |
| `CHUB.EXP.PERF.BASELINES.MODIFIER` | Écriture | Met à jour la valeur de référence ou les tolérances d'une baseline |
| `CHUB.EXP.PERF.BANCS.LISTER` | Lecture | Liste l'historique des campagnes importées par baseline |
| `CHUB.EXP.PERF.BANCS.IMPORTER` | Écriture | Enregistre le résultat d'une campagne (`bench:volumetrie`, `chub:bench`, `charge:haute`, `build:budgets`) |
| `CHUB.EXP.PERF.SQL_SANTE.LIRE` | Lecture | Interroge PostgreSQL 17 en direct (`pgHealthStats`) et renvoie cache hit, bloat MVCC et top requêtes |
| `CHUB.EXP.PERF.REQID.RECHERCHER` | Lecture | Recherche une trace `rjs:<reqId>` dans `pg_stat_activity` (`pgActivitySearch`) |
| `CHUB.EXP.PERF.SIMULER_CAPACITE` | Lecture | Exécute `FUNC_EXP_P_dimensionner(users, opsTotal, replicas)` en PostgreSQL |

---

> **Clés Pivots `PF-*` (section)** : `CHUB.EXP.PERF.BASELINES.LISTER` (`PF-J2A-0606`) ; `PROC_EXP_P_comparer_baselines` (`PF-J2A-0905`) ; `CHUB.EXP.PERF.BASELINES.MODIFIER` (`PF-J2A-0607`) ; `CHUB.EXP.PERF.BANCS.LISTER` (`PF-J2A-0605`) ; `CHUB.EXP.PERF.BANCS.IMPORTER` (`PF-J2A-0604`) ; `CHUB.EXP.PERF.SQL_SANTE.LIRE` (`PF-J2A-0610`) ; `CHUB.EXP.PERF.REQID.RECHERCHER` (`PF-J2A-0608`) ; `CHUB.EXP.PERF.SIMULER_CAPACITE` (`PF-J2A-0609`) — Onglet(s) : `04b_J2_Apps_N3_Exp_Forge`.

## 4. Évolutions livrées en Version 2.0 (Grammaire *Mon projet de vie* & Passerelles inter-outils)

La mise à niveau **v2.0** (`socle/v2-outils-mpv`, Thread `T2C`) ferme la boucle entre diagnostic performance, remédiation MCO et dimensionnement d'instance :

1. **Grammaire Cockpit MPV `01 / 02` & Bandeau `.astra-closing-banner`** :
   - Rubrique `3_Supervision` (`data-part="patrimoine"`), alerte `.astra-closing-banner` immédiate si une baseline bascule en `regression` ou si le Cache Hit Ratio PG 17 passe sous `98 %`, filtres dans `.astra-rail` (`Affiner`), actions rapides dans `+ Nouveau` (`<kbd>+</kbd>`) et ponts chiffrés dans `Aller vers`.
2. **Comparateur multi-campagnes SVG (10 derniers bancs vs référence) & Copie JSON** :
   - Pour chaque baseline officielle (`volumetrie_10k`, `50k`, `chub_bench`, `charge_haute`, `build_budgets`), trace la courbe vectorielle des **10 derniers bancs** face à la ligne de référence officielle afin de détecter toute dérive progressive avant le franchissement du seuil de régression.
   - Bouton dédié de **copie JSON des campagnes** pour archivage, comparaison hors ligne ou pièce justificative.
3. **Remédiation MVCC 1-clic (`/programme/exploitation` + `?runbook=I-09`)** :
   - Depuis le tableau « Top bloat MVCC » de la santé PG 17, déclenche directement l'ouverture de l'ordonnanceur MCO (`OUT-MCO-03`, tâche whitelist `base:nettoyer`) ou du runbook **`/exploitation/incidents?runbook=I-09`** (`OUT-MCO-02`).
4. **Simulateur `T1–T4` → Brouillon `forecast-instance.yaml` vers `OUT-MNT-01`** :
   - Un bouton dédié convertit le résultat SQL de `FUNC_EXP_P_dimensionner` (`SOCLE_PG_POOL_MAX`, `SOCLE_MEM_LRU_MAX`, RAM, `pgbouncer`) en brouillon **`forecast-instance.yaml`** et transfère l'opérateur directement vers `/exploitation/installation` (`OUT-MNT-01`) avec le YAML pré-chargé prêt à valider.

---

> **Clés Pivots `PF-*` (section)** : `FUNC_EXP_P_dimensionner` (`PF-J2A-0897`) — Onglet(s) : `04b_J2_Apps_N3_Exp_Forge`.

## 5. Preuves vérifiées en v2.0

- **Composants & hooks** : `web/src/app/exp/vues/exp-performances.page.ts`, `m_moteur/api/m_storage/m_sgbd.mjs` (`callReadOnlyFunction`, `pgHealthStats`, `pgActivitySearch`).
- **Tests** : `api/test/exp-p3-performances.test.mjs`, Vitest `exp.spec.ts`, E2E Chromium `--exp`, `npm run build:budgets`.

> **Clés Pivots `PF-*` (section)** : `exp-performances.page.ts` (`PF-J2A-0734`) ; `m_moteur/api/m_storage/m_sgbd.mjs` (`PF-J2M-0058`) — Onglet(s) : `04b_J2_Apps_N3_Exp_Forge`, `04e_J2_Moteur2_Prg_Ops`.

---

## Annexe — Table de correspondance des Clés Pivots (`PF-*`)

Chaque clé pivot `PF-<CODE>-<NUM4>` ci-dessous assure la réconciliation exacte avec le classeur `00_PILOTAGE-REVUE-PLATEFORME-FORECAST.xlsx` (colonne `A`) et les 18 fichiers `.md` de `docs/Documentation_Officielle/98_Travail/Plateforme_Forecast/`.

| Plage / Clé Pivot | Élément d’architecture ou pièce ciblée | Onglet `.xlsx` |
| :--- | :--- | :--- |
| `PF-IF1-0001..PF-IF1-0051` | **Interface · Cadre 1 MPV (suite-cadre) & Direc…** | `01b_IFACE_Cadre1_MPV_2IAM` |
| `PF-J2A-0001..PF-J2A-0907` | **Jambe 2 · Applications N3 (forge, programme,…** | `04b_J2_Apps_N3_Exp_Forge` |
| `PF-J2M-0001..PF-J2M-1977` | **Jambe 2 · Moteur 2 (M_ #2 · Schémas PostgreSQ…** | `04e_J2_Moteur2_Prg_Ops` |
| `PF-GOU-0001..PF-GOU-0343` | **Transverse · Gouvernance, Garde-fous CI, Benc…** | `05_Gouvernance_CI_Liv` |
| `PF-IFS-0001..PF-IFS-1410` | **Interface · Socle Front (Core, Platform, RJSF…** | `01c_IFACE_Socle_Front` |
| `PF-CHC-0001..PF-CHC-0099` | **CHUB · Catalogue des Demandes, Interfaces M_i…** | `02c_CHUB_Catalogue_Client` |
| `PF-J2M-0700` | `EXP_P_baselines` | `04e_J2_Moteur2_Prg_Ops` |
| `PF-J2M-0701` | `EXP_P_benchmarks` | `04e_J2_Moteur2_Prg_Ops` |
| `PF-J2A-0604` | `CHUB.EXP.PERF.BANCS.IMPORTER` | `04b_J2_Apps_N3_Exp_Forge` |
| `PF-J2A-0905` | `PROC_EXP_P_comparer_baselines` | `04b_J2_Apps_N3_Exp_Forge` |
| `PF-J2M-0702` | `EXP_P_sql_health` | `04e_J2_Moteur2_Prg_Ops` |
| `PF-J2A-0608` | `CHUB.EXP.PERF.REQID.RECHERCHER` | `04b_J2_Apps_N3_Exp_Forge` |
| `PF-J2A-0897` | `FUNC_EXP_P_dimensionner` | `04b_J2_Apps_N3_Exp_Forge` |
| `PF-J2A-0606` | `CHUB.EXP.PERF.BASELINES.LISTER` | `04b_J2_Apps_N3_Exp_Forge` |
| `PF-J2A-0607` | `CHUB.EXP.PERF.BASELINES.MODIFIER` | `04b_J2_Apps_N3_Exp_Forge` |
| `PF-J2A-0605` | `CHUB.EXP.PERF.BANCS.LISTER` | `04b_J2_Apps_N3_Exp_Forge` |
| `PF-J2A-0610` | `CHUB.EXP.PERF.SQL_SANTE.LIRE` | `04b_J2_Apps_N3_Exp_Forge` |
| `PF-J2A-0609` | `CHUB.EXP.PERF.SIMULER_CAPACITE` | `04b_J2_Apps_N3_Exp_Forge` |
| `PF-J2A-0734` | `exp-performances.page.ts` | `04b_J2_Apps_N3_Exp_Forge` |
| `PF-J2M-0058` | `m_moteur/api/m_storage/m_sgbd.mjs` | `04e_J2_Moteur2_Prg_Ops` |
