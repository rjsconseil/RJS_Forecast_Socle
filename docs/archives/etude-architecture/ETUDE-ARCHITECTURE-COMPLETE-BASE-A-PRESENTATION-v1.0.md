# Étude forensique complète d’architecture — de PostgreSQL aux couches de présentation

> **Refonte intégrale menée directement sur le code source et la base en service** — dépôt `RJS_Forecast_Socle`, commit `81c2481` (post-PR #207), base locale `rjs_forecast` (version d’installation `72aec9b0ac9c6b9e9065ac82161d9d0e1c231984f90afb90bd8338123c7871b6`) — **18 décembre 2026**.
>
> **Méthode appliquée** : aucun chiffre ni diagnostic de ce document n’a été repris passivement d’une documentation antérieure. Chaque métrique provient d’une inspection directe des fichiers (`base-de-donnees/`, `api/src/`, `shared/`, `web/src/app/`, `scripts/`, `.github/`), d’un chargement réel du registre (`createSocle({ sansBase: true })`), d’un `diff` normalisé des arborescences front et d’un **benchmark `READ ONLY` (médiane sur 5 passes)** exécuté directement sur les 39 lectures SQL de `rjs_forecast`. Les écarts relevés entre ce code réel et les documents existants (`docs/ARCHITECTURE.md`, `docs/PROCEDURES.md`, `docs/bascule-des-calculs-en-base.md`) sont recensés explicitement en [Partie 5](#5-comparaisons-croisées-et-plan-de-réalignement) pour tout réaligner.

---

## Sommaire

1. [Étude générale — cartographie mesurée de bas en haut](#1-étude-générale--cartographie-mesurée-de-bas-en-haut)
2. [Axe 1 — Bascule des calculs en base et modèle réinstallation vierge avec rechargement systématique](#2-axe-1--bascule-des-calculs-en-base-et-modèle-réinstallation-vierge-avec-rechargement-systématique)
3. [Axe 2 — Architecture en couches centrée sur la base et évaluation mesurée du pattern Procédures à empreinte](#3-axe-2--architecture-en-couches-centrée-sur-la-base-et-évaluation-mesurée-du-pattern-procédures-à-empreinte)
4. [Axe 3 — Étude descendante des liens entre couches et standardisation de la couche de présentation](#4-axe-3--étude-descendante-des-liens-entre-couches-et-standardisation-de-la-couche-de-présentation)
5. [Comparaisons croisées et plan de réalignement](#5-comparaisons-croisées-et-plan-de-réalignement)
6. [Manuel normatif de cohérence et protocole de livraison](#6-manuel-normatif-de-cohérence-et-protocole-de-livraison)

---

## 1. Étude générale — cartographie mesurée de bas en haut

### 1.1 Empreinte réelle de toute la plateforme (mesurée fichier par fichier)

| Strate | Répertoire / Périmètre | Fichiers (code hors tests) | Volume mesuré | Rôle structurel exact |
| --- | --- | :---: | ---: | --- |
| **Base SQL** | `base-de-donnees/objets/*.sql` | 20 | 5 863 lignes | 120 fonctions cataloguées (+1 générée = 121 dans `pg_proc`), 33 procédures, 24 vues, 56 tables `ent`/`res`/`PARAM_*`, 39 lectures nommées, 0 trigger. |
| **Installation PG** | `base-de-donnees/{schema,installation,scripts}/` | 7 | ~1 550 lignes | Déclaration des 43 collections + 10 `PARAM_*`, 755 colonnes, 22 `CHECK`, installateur atomique, rechargeur MD5, schémas jetables `essai_*`, CLI `base.mjs`. |
| **Contrat neutre** | `shared/` | 11 | 1 053 lignes | Seul code partagé `api/` ↔ `web/` (`shared/sections.json`, `shared/targets.mjs`, `shared/calc/formula.mjs`, `shared/calc/formula-sql.mjs`, `shared/rjsf-texte/moteur.mjs`, `shared/api/contracts.d.mts`, CSP). |
| **Socle API** | `api/src/socle/` | 64 | 34 155 lignes *(dont ~8 781 L de JS + 25 374 L de JSON textes)* | Moteur `SgbdEngine` (unique import `pg` du runtime), `DataManager`, `ObjectManager`, `Registry`, `scope.mjs`, `Parameters` (649), `MetricEngine` (36), `calculs-serveur`, `auth`, RJSF Texte. |
| **Modules API** | `api/src/modules/` (11 modules N0–N3) | 76 | 13 451 lignes | 68 commandes `om.command()`, 19 extensions (23 fournisseurs) + 1 composition, 39 lectures déclarées, 188 routes de modules (dont 81 pour `bpm`). |
| **Transport HTTP** | `api/src/{server,http,config}.mjs` | 3 | ~700 lignes | 10 routes HTTP transverses (`health`, `changes` SSE, `auth/*`, `admin/runtime`, `metrics`), CSRF/Host/Origin, RBAC familles, `x-interface`. |
| **Front Angular** | `web/src/app/` (18 sous-dossiers) | 684 | 119 837 lignes | `platform/` (850 L), `core/` (9 168 L), `presentation/` (5 135 L), `reglages/` (6 578 L), `calendar/` (9 430 L), `sections/` (4 712 L), `astra/` (1 510 L), `bpm/` (31 513 L), `mon-projet-de-vie/` (34 405 L dont **31 513 L** de copie `bpm/` + **2 892 L** de présentation propre). |
| **Qualité & CI** | `api/test/`, `web/src/**/*.spec.ts`, `e2e/`, `scripts/` | 92 API · 176 Web · 13 E2E · 34 scripts | — | 4 jobs GitHub Actions (`.github/workflows/ci.yml`), 15 garde-fous statiques/ratchets. |

```mermaid
flowchart BT
  subgraph S0["Strate 0 — PostgreSQL rjs_forecast (18 Mo · 109 tables · 177 index · 121 fonctions · 33 procédures · 24 vues)"]
    T_MET["43 tables de collections\nMQ_ (2) · MP_ (4) · AA_MP_ (18) · MB_ (4)\nPT_ (3) · CL_ (4) · REG_ (5) · SY_ (3)"]
    T_TEC["12 tables PARAM_* + 54 tables SEC_ent_* / SEC_res_*\n104 formules SQL · 496 réglages simples"]
    O_SQL["20 scripts base-de-donnees/objets/*.sql\n00-filtres..18-reglements-cycles + outils.*"]
    T_MET --- O_SQL
    T_TEC --- O_SQL
  end

  subgraph S1["Strate 1 — Persistance & Noyau transverse (api/src/socle/ + shared/)"]
    SGBD["SgbdEngine (sgbd.mjs — seul import pg de api/src/)\npg-payload · pg-screens · LISTEN/NOTIFY"]
    DM["DataManager (data-manager.mjs)\nPartitions userId · LRU 2000 · Lazy CoW\nRelecture brouillon & aperçu par ROLLBACK"]
    OM["Registry · scope.mjs (P1–P6) · ObjectManager (om.command)\ncreateLectures (39 lots) · Parameters · MetricEngine · calculs-serveur"]
    SGBD --> DM --> OM
  end

  subgraph S2["Strate 2 — Modules N0, N1 & Middlewares N2 (api/src/modules/)"]
    N01["N0 : users · administration · object-management\nN1 : core (projects, tasks)"]
    N2T["N2 technique : cycle (réservé N2 metier)"]
    N2X["N2 transverses : calendar · navigation · applications"]
    N2M["N2 métier (étanches P6) : budget (3039L, 27 cmds) · patrimoine (753L, 4 cmds)"]
    N01 --> N2M
    N2T --> N2M
  end

  subgraph S3["Strate 3 — Module applicatif N3 & Couche HTTP/SSE"]
    BPM["bpm (N3 · 33 fichiers · 6 345L · 81 routes · 24 lectures · 36 métriques)"]
    HTTP["api/src/http.mjs (198 routes · 4 couches sécurité · SSE /api/changes · x-interface)"]
    BPM --> HTTP
  end

  subgraph S4["Strate 4 — Front Angular 22 (web/src/app/ · 684 fichiers · 119 837L)"]
    CORE_F["Socle front : platform/ · core/ (4 intercepteurs, DataChanges)\npresentation/styles/ · reglages/ · calendar/"]
    ASTRA["BPM-Astra (archive · role: standard)\nastra/ (1 510L) + bpm/ (31 513L)"]
    MPV["Mon Projet de Vie (actif · role: specifique)\nmon-projet-de-vie/ (2 892L) + copie bpm/ (31 513L)"]
    SECS["Applications autonomes\nsections/{quotidien,projets,budget,patrimoine,cycles} (4 712L)"]
    CORE_F --> ASTRA
    CORE_F --> MPV
    CORE_F --> SECS
  end

  S0 --> S1 --> S2 --> S3 --> S4
  S1 --> S3
```

### 1.2 Lecture rapide couche par couche

1. **Base de données (`base-de-donnees/`)** : PostgreSQL 17 en local (`postgres:16` en CI), **109 tables** dans `public` (`43` collections métier/système/AA, `12` tables `PARAM_*`, `54` tables d’entrées/résultats des procédures), **177 index**, **22 garanties `CHECK`** (`g_<table>_<champ>_<sorte>`, toutes validées), **0 lien cassé** (`VIEW_PARAM_orphelins`). Le code applicatif `api/` ne fait **zéro DDL** et refuse de démarrer si `PARAM_store['@installation']` ne correspond pas au SHA-256 courant de `base-de-donnees/{objets,schema,installation}`.
2. **Noyau transverse (`api/src/socle/` & `shared/`)** :
   - `SgbdEngine` (`sgbd.mjs`, 562 L) est le **seul fichier runtime** qui importe `pg`. Il ouvre un `pg.Pool` (max 10, `typeParsers` préservant `date` en `AAAA-MM-JJ` sans dérive de fuseau) + 1 `pg.Client` dédié pour `LISTEN "rjs_changes_<schema>"`.
   - `DataManager` (`data-manager.mjs`, 671 L) cloisonne la RAM par partition `userId` (cache LRU de 2 000 partitions), sérialise les écritures par partition, rejoue sur `PERSISTENCE_CONFLICT` (`MAX_ATTEMPTS = 12`), et implémente la **relecture mi-commande sur brouillon modifié** (`RelectureNecessaire` + `avecIdentifiants` de `rejeu-ids.mjs` + `ROLLBACK`, jusqu’à `MAX_RELECTURES = 24`) ainsi que les aperçus sans écriture (`store.apercu`).
   - `ObjectManager` (`object-manager.mjs`, 416 L) applique P2 (propriété stricte + audit profond `isDeepStrictEqual` / `UNTRACKED_WRITE`) et P4 (lectures déclarées contrôlées à l’exécution).
   - `scope.mjs` (81 L) et `registry.mjs` (177 L) isolent mécaniquement chaque module dans sa portée (`P1`, `P4`, `P6`).
   - `calculs-serveur.mjs` (354 L) + `shared/calc/formula-sql.mjs` (61 L) maintiennent en base la traduction SQL des **104 formules** (`PARAM_formules`) et **496 réglages simples** (`PARAM_reglages`) à l’ouverture et à chaque modification transactionnelle (`sgbd.ecrituresDerivees`).
3. **Les 11 modules backend (`api/src/modules/`)** :
   - **N0 (Transverse)** : `users` (268 L, 6 cmds, 4 routes), `administration` (915 L, 10 cmds, 43 routes), `object-management` (74 L, 11 routes).
   - **N1 (Noyau)** : `core` (540 L, 4 cmds, 12 routes, 2 lectures SQL).
   - **N2 (Middlewares)** : `cycle` (`technique`, 262 L, 1 route), `calendar` (`transverse`, 913 L, 1 cmd, 6 routes), `navigation` (`transverse`, 101 L, 1 cmd, 3 routes), `applications` (`transverse`, 241 L, 3 cmds, 8 routes, 18 natures `AA_MP_*`), `budget` (`metier`, 3 039 L, 27 cmds, 17 routes, 11 lectures SQL), `patrimoine` (`metier`, 753 L, 4 cmds, 2 routes, 2 lectures SQL).
   - **N3 (Application)** : `bpm` (33 fichiers, **6 345 L**, 12 cmds, **81 routes**, **24 lectures SQL**, **36 métriques**, **7 variables**). C’est le **seul module** appelant les services d’autres modules via `socle.modules.*` (`budget`, `core`, `patrimoine`, `calendar`, `users`).
4. **Couches de présentation Angular (`web/src/app/`)** :
   - **BPM-Astra** (`astra/` 14 fichiers / 1 510 L + `bpm/` 178 fichiers / 31 513 L) : archive historique (`role: 'standard'`), plus testée en CI, conservée compilable.
   - **Mon Projet de Vie** (`mon-projet-de-vie/` : 39 fichiers propres / 2 892 L + copie `mon-projet-de-vie/bpm/` 178 fichiers / 31 513 L) : interface active (`role: 'specifique'`), orientée parcours en 5 étapes autour de « Mon quotidien ».
   - **Applications autonomes** (`sections/`, 43 fichiers / 4 712 L) : 5 sections dont `projets` (PRINCE2 `/mes-projets`), reliées au socle via `platform/grand-noyau.ts` (165 exports) et `/api/aa/*`.

---

## 2. Axe 1 — Bascule des calculs en base et modèle réinstallation vierge avec rechargement systématique

### 2.1 Ce que l’inspection directe du code prouve sur la bascule des calculs en PostgreSQL

L’analyse directe des 20 fichiers de `base-de-donnees/objets/` (**5 863 lignes de SQL**) et de l’outil `scripts/controle-calculs-js.mjs --detail` établit la situation exacte après la PR #207 :

#### Répartition mesurée des 20 fichiers SQL

| Fichier SQL | Lignes | Proc. | Fonc. | Vues | Tables | SQL dyn. (`EXECUTE`) | Rôle |
| --- | ---: | :---: | :---: | :---: | :---: | :---: | --- |
| `00-filtres.sql` | 70 | 0 | 15 | 0 | 0 | 0 | Prédicats métier standard (`FUNC_MB_*`, `FUNC_MP_*`, `FUNC_MQ_*`, `FUNC_PT_*`, `outils.FUNC_dans_periode`) |
| `00-regles.sql` | 54 | 0 | 8 | 0 | 0 | 0 | Règles scalaires unitaires (moyenne mensuelle, réf. poste, coût projet, source financement, date imputation, écart, trésorerie) |
| `01-relations.sql` | 106 | 0 | 0 | 7 | 0 | 0 | Vues relationnelles de jointure par section (`VIEW_CL_*`, `VIEW_MB_*`, `VIEW_MP_*`, `VIEW_MQ_*`) |
| `02-calculs.sql` | 141 | 0 | 0 | 12 | 0 | 0 | Vues d’agrégation légère (`VIEW_CL_bilans`, `VIEW_CL_flux_cycle`, `VIEW_MB_parts/plafonds`, `VIEW_MP_*`, `VIEW_MQ_*`, `VIEW_PT_*`) |
| `03-lectures.sql` | 198 | 0 | 0 | 0 | 0 | 0 | **39 lectures nommées** (`12` `SELECT` + `27` `CALL "PROC_*"`) chargées dans `PARAM_lectures` |
| `04-application-projets.sql` | 23 | 0 | 0 | 3 | 0 | 0 | Extension conditionnelle PRINCE2 (`VIEW_MP_dossiers`, `VIEW_MP_livrables`, `VIEW_MP_qualite`) |
| `05-controles.sql` | 65 | 0 | 0 | 2 | 0 | 0 | Auto-contrôle modèle : `VIEW_PARAM_orphelins` (18 relations contrôlées) et `VIEW_PARAM_garanties` (`pg_constraint`) |
| `06-echeances.sql` | 65 | 0 | 5 | 0 | 0 | 0 | Génération des occurrences récurrentes dans la fenêtre `[-3 ans ; +3 ans]` (`FUNC_MB_echeances`) |
| `07-cycles.sql` | 56 | 0 | 7 | 0 | 0 | 0 | Génération des périodes et identifiants `ID_CYCLE` (`FUNC_CL_periodes`) |
| `08-procedures.sql` | 222 | 5 | 6 | 0 | 4 | 0 | Noyau procédures : schéma `outils`, `PARAM_empreintes`, `PARAM_lancements`, `PROC_CL_periodes`, `PROC_CL_lot` |
| `09-reglages.sql` | 103 | 0 | 11 | 0 | 0 | 1 | Pont Réglages/SQL : `FUNC_reglage_*` (5), `FUNC_formule_sql/appliquee/arrondie/decimales`, `FUNC_calcul`, `FUNC_arrondi` |
| `10-financement.sql` | 785 | 5 | 9 | 0 | 8 | 3 | Financement projets & tâches (`PROC_MP_financement*` ×4 + `PROC_MP_lot`), 18 formules SQL |
| `11-budget.sql` | 395 | 3 | 5 | 0 | 4 | 1 | Sommes par période & progression excédent (`PROC_MB_sommes_periodes`, `PROC_MB_progression_excedent`, `PROC_MB_lot`) |
| `12-bilans.sql` | 993 | 5 | 15 | 0 | 10 | 5 | Bilans complets de cycle (`PROC_CL_bilans*` ×5), 11 formules SQL, 2 réglages |
| `13-cloture.sql` | 620 | 3 | 9 | 0 | 6 | 1 | Points, synthèse et impacts de clôture (`PROC_CL_cloture*` ×3), 3 formules, `seuil.report.cycles` |
| `14-projet-de-vie.sql` | 843 | 5 | 13 | 0 | 10 | 2 | Pilotage projet de vie (`PROC_CL_vie_*` ×5), 3 formules, 3 réglages |
| `15-projets-finances.sql` | 335 | 2 | 5 | 0 | 4 | 1 | Synthèse & financement par période des projets de la vie (`PROC_MP_vie_synthese`, `PROC_MP_vie_financement`) |
| `16-postes.sql` | 371 | 2 | 5 | 0 | 4 | 1 | Postes & totaux plafonnés par période (`PROC_MB_postes`, `PROC_MB_postes_totaux`), 6 formules, `budget.centresStandards` |
| `17-perspectives.sql` | 306 | 2 | 5 | 0 | 4 | 1 | Impact par budget & perspectives (`PROC_MB_impact`, `PROC_MB_perspectives`), 4 formules |
| `18-reglements-cycles.sql` | 112 | 1 | 2 | 0 | 2 | 0 | Règlements des projets par source et par période (`PROC_MP_reglements_cycles`) |
| **Total** | **5 863** | **33** | **120** *(+1)* | **24** | **56** | **16** | **+ `outils."FUNC_version_code"()` injectée par `installer.mjs` → 121 fonctions dans `pg_proc`** |

#### Ce qui reste exactement en JavaScript (vérifié via `controle-calculs-js.mjs --detail`)

- **1 seul calcul métier sur les données** : `horizon(days)` dans `api/src/modules/bpm/meteo.mjs:256-265`, qui appelle `agregat('budget.entreesAttendues', xs)` et `agregat('budget.sortiesAttendues', xs)` sur les évènements renvoyés par le module `calendar` (explicitement laissé hors programme SQL par décision du 18/12).
- **94 fonctions pures** (listées et classées par famille) : purement déterministes sur leurs seuls arguments sans accès au `state`/`store` (arithmétique de dates dans `cycle/periods.mjs`, projection mathématique pure `patrimoine/projection.mjs`, totaux d’écran sur listes déjà filtrées côté `reads-register.mjs` / `reglements-par-cycle.mjs` / `cycle-actions.mjs`).
- **0 contrôle de type métier (`isNumber…`)** dans les 7 familles.

#### Bénéfices mesurés de la bascule en base

1. **Élimination définitive des « jumeaux JS » (même pendant une écriture ou un aperçu)** :
   - Dans `sgbd.mjs:417-430`, `commit(changes, catalog, { lots: jour })` exécute `lireLots()` **dans la transaction d’écriture, avant le `COMMIT`**. La vue publiée en RAM reçoit donc directement les chiffres recalculés par PostgreSQL sur l’état fraîchement écrit.
   - Dans `data-manager.mjs:483-560`, lorsqu’une commande modifie un brouillon puis appelle `socle.lecture(tx.draft, nom)` (ex. `settlementGuard` vérifiant `financementReglements` juste après un règlement), `enregistrerBrouillon` intercepte l’appel, lève `RelectureNecessaire`, exécute un `commit(..., { lots, apercu: true })` qui écrit le delta, relit les lots en base puis fait **`ROLLBACK`**, et rejoue la commande de façon déterministe avec les **mêmes UUID** (`rejeu-ids.mjs`, 29 lignes !). Les aperçus d’écran (`POST /api/bpm/operations/preview`, `/caps/preview`) utilisent exactement le même `store.apercu` par `ROLLBACK`.
2. **Double garantie de typage : schéma + sortie** :
   - En entrée : `declarations.mjs:486-520` impose `date`, `timestamptz`, `bigint`, `integer` et **22 contraintes `CHECK`** (`LISTES_GARANTIES` + `positif`). `sgbd.mjs:320-325` refuse toute écriture avant même le `BEGIN` si un champ n’existe pas dans `PARAM_colonnes` ou a un type incompatible (`BASE_NON_INSTALLEE`).
   - En sortie : `pg-screens.mjs:16-41` (`typedRows`) contrôle l’OID PostgreSQL de chaque colonne renvoyée par une lecture et lève `TypeError`/`RangeError` si un entier `int8`/`numeric` dépasse `Number.isSafeInteger`.
3. **Formules dynamiques exécutées en SQL ensembliste (58 formules actives, 5 réglages lus en base)** :
   - `shared/calc/formula-sql.mjs` (60 lignes) traduit l’AST des formules administrables (`calcul.*`) en expressions SQL `numeric` strictement isomorphes au JS (propagation `NULL`, `NULLIF(..., 0)`, `LEAST/GREATEST` protégés contre `NULL`, `arrondi` aligné sur `Math.round`).
   - Les 15 fonctions métier dynamiques (`10-financement` à `17-perspectives`) compilent ces expressions **une seule fois par requête** dans `RETURN QUERY EXECUTE format(...)` via `outils."FUNC_formule_appliquee"`, traitant l’ensemble des lignes en un seul plan PostgreSQL au lieu d’appeler une fonction PL/pgSQL par ligne.
   - La synchro `PARAM_formules` est **transactionnelle** : toute modification de `calcul.<clé>` dans `REG_parameters` met à jour `PARAM_formules` dans la **même transaction PostgreSQL** via `sgbd.ecrituresDerivees` (`calculs-serveur.mjs:345-353`).
4. **Latence basse et prédictible** : sur nos propres mesures `READ ONLY` (section 3.2), l’ensemble des **12 lectures `SELECT` prend 3,11 ms** et l’ensemble des **27 procédures prend 21,24 ms à chaud** (vs ~80 ms à froid).

---

### 2.2 Analyse forensique du modèle « Réinstallation vierge + rechargement systématique »

Contrairement à une approche classique à migrations empilées (`ALTER TABLE` successifs), toute la définition de la base vit dans `base-de-donnees/` et est rejouée **de zéro dans une seule transaction** :
- À chaque livraison/modification de la base (`npm run base:mettre-a-jour`) ;
- En CI sur une base vierge (`npm run base:installer` + `npm run base:verifier` dans `.github/workflows/ci.yml:69-73`) ;
- À **chaque exécution de test API (92 suites), de seed (`seeds:check`) et d’E2E (13 scripts)** via `base-de-donnees/installation/base-essai.mjs` (qui crée un schéma éphémère `essai_<uuid>`, y exécute `installer.mjs` en entier, refuse automatiquement la base de `api/data/site.env`, et fait `DROP SCHEMA CASCADE` à la sortie).

```mermaid
flowchart LR
  V0["Vérif. 0 connexion\npg_stat_activity"] --> DUMP["pg_dump --no-owner\nbase-de-donnees/sauvegardes/\nnom-avant-mise-a-jour-date.sql"]
  DUMP --> NEWDB["CREATE DATABASE nom_neuve\nTEMPLATE template0"]
  NEWDB --> TX["Transaction unique BEGIN (installer.mjs)\n1. TABLES_DE_BASE (10 PARAM_*)\n2. scriptDesTables (43 tables + index + PARAM_tables/colonnes)\n3. rechargerDepuis() : copie PAQUET=2000 + setval + vérif MD5\n4. poserGaranties() : ADD CHECK NOT VALID + SAVEPOINT VALIDATE\n5. installerObjets() : 18+1 fichiers SQL + PARAM_objets_sql/lectures\n6. PARAM_store['@installation'] = SHA-256\nCOMMIT"]
  TX --> VER["verifier(nom_neuve)\naJour=true · 0 table manquante"]
  VER --> SWAP["Échange atomique (sur postgres)\nALTER DB nom RENAME TO nom_avant_date\nALTER DB nom_neuve RENAME TO nom"]
  TX -. "Toute erreur\n(colonne non vide perdue,\ndivergence MD5, SQL KO)" .-> ABORT["ROLLBACK +\nDROP DATABASE nom_neuve\n(base de prod intacte)"]
```

#### Comparaison objective : Migrations incrémentales classiques vs Modèle « Réinstaller + Recharger »

| Critère comparable | Migrations SQL incrémentales (`001.sql`…`N.sql`) | Modèle RJS Forecast (`base-de-donnees/` + `recharger.mjs`) |
| --- | --- | --- |
| **Preuve que les scripts d’installation collent au code** | Faible : une base ancienne qui a subi 80 migrations diverge souvent d’une base installée à neuf. | **Totale et continue** : chaque test unitaire, chaque E2E et chaque livraison réinstalle **100 % des scripts à neuf**, et `SgbdEngine` bloque le boot si `@installation` ≠ SHA-256 courant. |
| **Gestion des dépendances entre vues/fonctions/procédures** | Complexe (`DROP VIEW CASCADE` risqué, ordre fragile entre correctifs). | **Triviale** : recréation propre dans l’ordre fixe `FICHIERS` (`00` → `18` + `04`), aucune scorie ni objet orphelin possible. |
| **Intégrité des données lors d’une évolution** | Dépend du soin écrit dans chaque migration ponctuelle. | **Preuve mécanique par table** : refus immédiat si une colonne supprimée porte ≥ 1 valeur non nulle (`recharger.mjs:77-80`), contrôle d’identité `field_key → column_name` (`83-88`), puis comparaison **nombre de lignes + empreinte MD5 après cast dans les nouveaux types** (`44-50`, `110-112`). |
| **Rollback en cas d’échec** | Souvent partiel (DDL partiellement appliquée) et périlleux. | **Atomique et sans risque** : échec = `DROP DATABASE <nom>_neuve`, la base d’origine n’a jamais été touchée ; succès = l’ancienne base reste archivée sur PG sous `<nom>_avant_<date>` + `pg_dump` sur disque. |
| **Contraintes `CHECK` sur données historiques** | Bloquent souvent la migration ou doivent être désactivées manuellement. | **Hybride non bloquant** (`installer.mjs:124-141`) : posées `NOT VALID` (actives pour les futures écritures) puis validées dans un `SAVEPOINT` (erreur `23514` capturée → signalée dans `VIEW_PARAM_garanties` sans perte ni blocage). |
| **Coût / limites d’exploitation** | Quasi zéro downtime pour un simple `ADD COLUMN`. | **3 limites réelles constatées dans le code** (ci-dessous). |

#### Les 3 limites techniques réelles relevées dans `recharger.mjs` et `base.mjs`

1. **Interruption obligatoire pendant la bascule** (`base.mjs:79-81`) : `mettreAJour` exige `0` autre connexion active sur la base. À volume actuel (`18 Mo`, ~3 200 lignes au total), l’opération dure ~2 s — acceptable en local ou en petite fenêtre de maintenance, mais nécessitera un passage en mode lecture seule (`draining`) ou une réplication logique si la base atteint plusieurs gigaoctets en ligne.
2. **Pagination par `OFFSET` dans `recharger.mjs:95-97`** : la copie par paquets (`PAQUET = 2000`) utilise `ORDER BY pk LIMIT 2000 OFFSET ${depuis}`. Sur des tables de quelques milliers de lignes c’est instantané, mais sur une future table de plusieurs millions de lignes (`PARAM_journal`), `OFFSET` devient quadratique (`O(N²)`) ; une pagination par curseur de clé primaire (*keyset pagination*) ou `COPY` rendrait la copie linéaire (`O(N)`).
3. **Évolutions non triviales de schéma et exemption de `PARAM_store`** :
   - `recharger.mjs` associe les colonnes par nom identique : un **renommage de colonne** ou une **scission de champ** exige d’ajouter explicitement une règle de mappage dans `recharger.mjs` (sinon il bloque par sécurité dès que l’ancienne colonne contient une valeur).
   - `PARAM_store` est volontairement exclu de la vérification MD5 (`if (table !== 'PARAM_store')`, ligne 109) car les clés `@installation` et `@payloadSchemaVersion` changent.

---

## 3. Axe 2 — Architecture en couches centrée sur la base et évaluation mesurée du pattern Procédures à empreinte

### 3.1 Le cœur PostgreSQL réplique les sections métier ; les couches supérieures les recomposent

La base de données ne suit pas le découpage visuel d’un écran (qui change quand on passe de BPM-Astra à Mon Projet de Vie) : elle réplique les **7 sections propriétaires** définies dans `shared/sections.json` (plus `PARAM_` pour la technique et `AA_<SEC>_` pour les applications autonomes). Chaque objet a **une seule section propriétaire** et **9 flux inter-sections** relient ces domaines.

| Section (`shared/sections.json`) | Préfixe PG | Tables métier (`PARAM_tables`) | Tables `ent`/`res` ou techniques | Procédures & lots | Modules backend propriétaires |
| --- | :---: | --- | :---: | --- | --- |
| **Mon quotidien** | `MQ_` | `MQ_operations`, `MQ_calendar_preferences` (2) | 0 | *(vues `VIEW_MQ_*`)* | `budget` (`operation`), `calendar` (`calendarPreference`) |
| **Mes projets** | `MP_` | `MP_core_projects`, `MP_tasks`, `MP_project_overruns`, `MP_task_budget_requests` (4) | 14 `MP_{ent,res}_*` | **7** procédures + **`PROC_MP_lot`** | `core` (`coreProject`, `task`), `budget` (`projectOverrun`, `taskBudgetRequest`) |
| **App autonome Mes projets** | `AA_MP_` | 9 référentiels `AA_MP_ref_*` + 9 instances `AA_MP_*` (18) | 0 | *(3 vues `04-application-projets.sql`)* | `applications` (N2 transverse, 18 natures) |
| **Mon budget** | `MB_` | `MB_budgets`, `MB_cost_centers`, `MB_charge_categories`, `MB_recurrences` (4) | 12 `MB_{ent,res}_*` | **6** procédures + **`PROC_MB_lot`** | `budget` (N2 métier) |
| **Patrimoine** | `PT_` | `PT_patrimoines`, `PT_capitalizations`, `PT_life_goals` (3) | 0 | *(vues `VIEW_PT_*`)* | `patrimoine` (N2 métier) |
| **Cycles** | `CL_` | `CL_bpm_compositions`, `CL_cycle_links`, `CL_cycles`, `CL_closures` (4) | 28 `CL_{ent,res}_*` | **14** procédures + **`PROC_CL_lot`** | `bpm` (N3 application) |
| **Réglages** *(technique)* | `REG_` | `REG_parameters`, `REG_settings_snapshots`, `REG_settings_journal`, `REG_settings_rights`, `REG_profile_parameters` (5) | 0 | *(11 fonctions `09-reglages.sql`)* | `administration` (N0) |
| **Système** | `SY_` | `SY_users`, `SY_credentials`, `SY_creation_requests` (3) | 0 | — | `users` (N0), `ObjectManager` |
| **Technique plateforme** | `PARAM_` | — | **12** tables (`store`, `tables`, `journal`, `limites`, `partitions`, `colonnes`, `objets_sql`, `lectures`, `formules`, `reglages`, `empreintes`, `lancements`) | **3** procédures `outils.PROC_*` | `api/src/socle/` |

**Constat architectural clé** : dans cette organisation, **les couches au-dessus du cœur ne sont pas empilées « une table = un module = un écran »** :
- Le **noyau transverse (N0–N1)** (`users`, `administration`, `object-management`, `core` + `api/src/socle/`) garantit identité, partitions, transactions, sécurité et catalogues.
- Les **middlewares techniques (N2 `technique`)** (`cycle`) servent **uniquement** les middlewares métier (vérifié par `Registry.register:59`).
- Les **middlewares transverses (N2 `transverse`)** (`calendar`, `navigation`, `applications`) servent aussi bien les middlewares métier que les applications N3.
- Les **middlewares métier (N2 `metier`)** (`budget`, `patrimoine`) portent les règles d’écriture de leurs domaines et restent **strictement étanches entre eux** (`Registry.register:57`), ne dialoguant que via `lifeAnchor` et `rootHolders`.
- Le **module applicatif BPM (N3)** est le premier assembleur multi-sections : il croise `MQ_`, `MP_`, `MB_`, `PT_` et `CL_` en s’appuyant sur **39 lectures nommées** (24 propres + 15 des couches inférieures) pour fabriquer les vues de pilotage que les interfaces (Astra, Mon Projet de Vie, ou demain d’autres fronts) mettront en scène selon leur propre parcours.

---

### 3.2 Étude forensique et benchmarks mesurés du pattern Procédures à empreinte / cache résultat

#### Vérification sur le code : où vit exactement ce pattern ?

L’audit des 20 scripts SQL répond avec certitude à la question procédures vs fonctions :
- **0 fonction (`FUNC_*`)** et **0 trigger (`TRIG_*`)** n’implémentent le cache à modes (`entrees` / `total` / `enregistrer`). En PostgreSQL, le mécanisme repose sur le couple indissociable :
  - **27 procédures de traitement `PROC_<SEC>_<traitement>`** (plus **3 lots de section** `PROC_CL_lot`, `PROC_MB_lot`, `PROC_MP_lot` et **3 utilitaires** `outils.PROC_*` = **33 procédures**), qui portent l’orchestration, le contrôle d’empreinte, le verrou consultatif, les écritures en `<SEC>_ent_*` / `<SEC>_res_*` et la sortie par `INOUT resultat refcursor, issue text, empreinte text` ;
  - **Des fonctions SQL `STABLE` complémentaires** : `FUNC_<SEC>_<traitement>_entrees(profil)` (souvent factorisée via `FUNC_<SEC>_…_entrees_communes`) pour collecter les entrées dans un ordre déterministe, et `FUNC_<SEC>_<traitement>(profil, jour)` pour le calcul ensembliste pur.
- **Paramètres externes `input_…`** : prévus dans la convention (`08-procedures.sql:3`), **0 procédure** n’y recourt aujourd’hui car les 27 procédures lisent directement données, réglages (`09-reglages.sql`) et formules en base.

#### Mécanisme exact étape par étape (`08-procedures.sql` + `pg-screens.mjs`)

```mermaid
sequenceDiagram
  autonumber
  participant HTTP as GET /api/bpm/* (DataManager.within)
  participant PGS as pg-screens.mjs (readScreens / apresLecture)
  participant PG as PostgreSQL (PROC_SEC_*)
  participant ENT as FUNC_*_entrees + outils.*
  participant RES as Tables SEC_res_* et PARAM_empreintes

  HTTP->>PGS: prepareScreens(lots demandés pour la route)
  PGS->>PG: BEGIN ISOLATION LEVEL REPEATABLE READ READ ONLY
  PGS->>PG: Vérif PARAM_partitions (user_id, revision)
  loop Pour chaque lecture CALL de la route (13 à 26 lots sur /api/bpm/*)
    PGS->>PG: CALL "PROC_SEC_traitement"(userId, day, 'total', NULL, NULL, NULL)
    PG->>ENT: empreinte = md5(FUNC_version_code() § params § string_agg(FUNC_*_entrees))
    PG->>RES: outils.FUNC_resultat_a_jour(nom, userId, empreinte) ?
    alt Empreinte identique (CHAUD)
      RES-->>PG: true → OPEN cursor SELECT FROM SEC_res_* (0 calcul)
      PG-->>PGS: issue = 'reutilise'
    else Empreinte absente ou différente (FROID)
      RES-->>PG: false → OPEN cursor SELECT FROM FUNC_*(userId, day)
      PG-->>PGS: issue = 'recalcule'
    end
    PGS->>PG: FETCH ALL FROM cursor + CLOSE cursor
  end
  PGS->>PG: COMMIT
  PGS-->>HTTP: Lots typés (typedRows) → Réponse HTTP immédiate

  Note over PGS,RES: Hors chemin critique — file sérialisée par pool (fileDuPool, 1 connexion PG)
  loop Pour chaque lancement de procédure
    opt issue == 'recalcule'
      PGS->>PG: BEGIN ISOLATION LEVEL REPEATABLE READ
      PGS->>PG: CALL "PROC_SEC_traitement"(userId, day, 'enregistrer', ...)
      PG->>PG: pg_advisory_xact_lock(hashtext(schema:nom:profil))
      PG->>RES: Si non encore à jour : DELETE/INSERT SEC_ent_* + SEC_res_* + PROC_noter_resultat
      PGS->>PG: COMMIT (issue = 'enregistre' ou 'deja_enregistre')
    end
    PGS->>PG: CALL outils."PROC_journaliser"(nom, userId, 'total', params, empreinte, issue, dureeMs, lignes)
  end
```

- **Les 3 modes** : `'entrees'` (collecte seule, enregistre `<SEC>_ent_*` uniquement si `outils."FUNC_peut_ecrire"()` est vrai), `'total'` (lecture seule pour les écrans : `reutilise` si empreinte identique, sinon `recalcule` servi immédiatement), `'enregistrer'` (en arrière-plan ou par lot : verrou `outils."FUNC_verrou"`, re-vérification sous `REPEATABLE READ` pour garantir que l’empreinte et le résultat viennent du même instantané MVCC, puis `enregistre` ou `deja_enregistre`).
- **Pourquoi `REPEATABLE READ` en mode `'enregistrer'` est vital** (`pg-screens.mjs:66-76`) : en `READ COMMITTED`, une écriture concurrente entre la lecture des entrées et le calcul aurait stocké un résultat de l’état `T+1` sous l’empreinte de l’état `T`, provoquant ensuite un faux hit de cache si l’état `T` revenait.

#### Nos propres mesures réelles sur `rjs_forecast` (médiane sur 5 passes, `BEGIN TRANSACTION READ ONLY; … ROLLBACK;`)

Comparatif mesuré le 18/12/2026 sur le profil **Roosevelt** (`usr_c01073f3-…`, 24 ops, 14 récurrences, 2 budgets, 6 tâches, 1 clôture — **27/27 procédures en cache chaud**) et sur le profil **Camille Martin** (`usr_a31d57e7-…`, 39 ops, 13 projets, 21 tâches, 2 clôtures — **27/27 à froid**) :

| Procédure (`PROC_*`) | Issue (R) | Chaud total (R) | dont Empreinte `FUNC_*_entrees` | dont Lecture `<SEC>_res_*` | Calcul pur `FUNC_*` (R) | Froid estimé `Empr + Calc` (R) | Gain mesuré (R) | Froid réel Camille | Lignes (R/C) |
| --- | :---: | ---: | ---: | ---: | ---: | ---: | :---: | ---: | :---: |
| `PROC_CL_cloture` | `reutilise` | 0,65 ms | 0,41 ms | 0,22 ms | 6,37 ms | 6,79 ms | **×10,4** | 6,72 ms | 1 / 1 |
| `PROC_CL_bilans_totaux` | `reutilise` | 0,71 ms | 0,53 ms | 0,12 ms | 6,68 ms | 7,21 ms | **×10,2** | 7,85 ms | 1 / 1 |
| `PROC_CL_cloture_impacts` | `reutilise` | 0,70 ms | 0,44 ms | 0,13 ms | 5,50 ms | 5,94 ms | **×8,5** | 5,90 ms | 6 / 6 |
| `PROC_CL_vie_natures` | `reutilise` | 0,59 ms | 0,38 ms | 0,13 ms | 2,91 ms | 3,29 ms | **×5,6** | 3,66 ms | 15 / 28 |
| `PROC_MP_financement_taches` | `reutilise` | 0,63 ms | 0,41 ms | 0,21 ms | 3,03 ms | 3,44 ms | **×5,4** | 3,24 ms | 5 / 5 |
| `PROC_CL_cloture_points` | `reutilise` | 0,73 ms | 0,42 ms | 0,18 ms | 3,18 ms | 3,60 ms | **×4,9** | 3,41 ms | 15 / 0 |
| `PROC_MP_vie_synthese` | `reutilise` | 1,15 ms | 0,95 ms | 0,15 ms | 4,68 ms | 5,63 ms | **×4,9** | 4,64 ms | 1 / 1 |
| `PROC_MP_financement_reglements` | `reutilise` | 0,61 ms | 0,41 ms | 0,14 ms | 2,17 ms | 2,58 ms | **×4,2** | 2,46 ms | 0 / 0 |
| `PROC_MP_financement` | `reutilise` | 0,56 ms | 0,40 ms | 0,14 ms | 1,63 ms | 2,03 ms | **×3,6** | 1,98 ms | 1 / 2 |
| `PROC_CL_bilans` | `reutilise` | 2,43 ms | 1,61 ms | 0,17 ms | 6,92 ms | 8,52 ms | **×3,5** | 8,35 ms | 1 / 3 |
| `PROC_MB_postes_totaux` | `reutilise` | 0,72 ms | 0,49 ms | 0,12 ms | 2,04 ms | 2,53 ms | **×3,5** | 2,67 ms | 2 / 5 |
| `PROC_CL_bilans_registre` | `reutilise` | 0,69 ms | 0,52 ms | 0,09 ms | 1,77 ms | 2,29 ms | **×3,3** | 2,50 ms | 1 / 0 |
| `PROC_CL_vie_a_traiter` | `reutilise` | 0,55 ms | 0,42 ms | 0,08 ms | 1,39 ms | 1,81 ms | **×3,3** | 1,75 ms | 1 / 1 |
| `PROC_CL_vie_cycle` | `reutilise` | 0,61 ms | 0,36 ms | 0,10 ms | 1,66 ms | 2,02 ms | **×3,3** | 2,08 ms | 2 / 5 |
| `PROC_CL_vie_projets` | `reutilise` | 1,13 ms | 0,82 ms | 0,12 ms | 2,81 ms | 3,63 ms | **×3,2** | 3,29 ms | 1 / 1 |
| `PROC_MP_financement_abandon` | `reutilise` | 0,62 ms | 0,39 ms | 0,09 ms | 1,61 ms | 2,01 ms | **×3,2** | 1,90 ms | 0 / 0 |
| `PROC_MB_postes` | `reutilise` | 0,78 ms | 0,48 ms | 0,22 ms | 1,96 ms | 2,44 ms | **×3,1** | 2,72 ms | 20 / 40 |
| `PROC_CL_bilans_postes` | `reutilise` | 0,86 ms | 0,58 ms | 0,11 ms | 2,05 ms | 2,62 ms | **×3,0** | 2,66 ms | 5 / 8 |
| `PROC_MB_sommes_periodes` | `reutilise` | 1,23 ms | 0,32 ms | 0,27 ms | 2,64 ms | 2,96 ms | **×2,4** | 2,20 ms | 78 / 126 |
| `PROC_MB_impact` | `reutilise` | 0,70 ms | 0,52 ms | 0,10 ms | 1,09 ms | 1,61 ms | **×2,3** | 1,44 ms | 4 / 15 |
| `PROC_MB_perspectives` | `reutilise` | 0,68 ms | 0,50 ms | 0,08 ms | 1,08 ms | 1,58 ms | **×2,3** | 1,45 ms | 1 / 1 |
| `PROC_CL_bilans_projets` | `reutilise` | 0,83 ms | 0,55 ms | 0,10 ms | 1,22 ms | 1,76 ms | **×2,1** | 1,69 ms | 1 / 0 |
| `PROC_MP_reglements_cycles` | `reutilise` | 0,36 ms | 0,24 ms | 0,06 ms | 0,50 ms | 0,74 ms | **×2,0** | 0,69 ms | 0 / 0 |
| `PROC_CL_vie_resultats` | `reutilise` | 0,78 ms | 0,56 ms | 0,13 ms | 0,81 ms | 1,36 ms | **×1,7** | 1,38 ms | 2 / 3 |
| `PROC_MB_progression_excedent` | `reutilise` | 0,48 ms | 0,32 ms | 0,08 ms | 0,45 ms | 0,77 ms | **×1,6** | 0,71 ms | 0 / 0 |
| `PROC_CL_periodes` | `reutilise` | 0,30 ms | 0,14 ms | 0,10 ms | 0,31 ms | 0,45 ms | **×1,5** | 0,47 ms | 2 / 5 |
| `PROC_MP_vie_financement` | `reutilise` | 1,16 ms | 0,94 ms | 0,06 ms | 0,65 ms | 1,58 ms | **×1,4** | 1,48 ms | 4 / 15 |
| **TOTAL 27 PROCÉDURES** | **27/27** | **21,24 ms** | **14,11 ms (66,4 %)** | **3,51 ms (16,5 %)** | **67,09 ms** | **81,21 ms** | **×3,82** | **79,31 ms** | **166 / 267** |
| *Complément : 12 lectures `SELECT`* | *direct* | **3,11 ms** | — | — | — | — | — | — | *397 lignes (dont 360 échéances en 1,11 ms)* |

#### Conclusions critiques issues de nos propres mesures

1. **Verdict positif sans ambiguïté sur le pattern** : le mécanisme apporte déjà un **gain réel de ×3,82 globalement** (de **81,21 ms → 21,24 ms** pour l’ensemble des 27 procédures) et **×5 à ×10,4** sur les calculs lourds (clôture, bilans, financement des tâches, charges par nature), avec **zéro verrou d’écriture sur le chemin critique HTTP** et **zéro risque de cache périmé** (invalidation automatique sur données, jour, réglages, formules et version du code). Plus le volume historique d’un utilisateur grandira (cycles clos, opérations, tâches), plus le ratio `Calc / Res` augmentera en faveur du cache.
2. **Découverte #1 — Le vrai goulot du cache chaud est le recalcul répété des empreintes (`66,4 %` du temps chaud)** :
   - Sur `21,24 ms` à chaud, **`14,11 ms`** partent dans `FUNC_*_entrees` + `string_agg` + `md5`, contre seulement **`3,51 ms`** pour lire les 27 tables `<SEC>_res_*` !
   - Raison directe constatée dans le SQL : les procédures d’une même famille appellent indépendamment la même fonction `*_entrees_communes` (ex. `FUNC_CL_bilans_entrees_communes` est réévaluée **5 fois** de suite, `FUNC_MP_financement_entrees` **4 fois**, `FUNC_CL_cloture_entrees_communes` **3 fois**, `FUNC_CL_vie_entrees_communes` **3 fois**). Sur `PROC_MP_vie_financement`, l’empreinte (`0,94 ms`) coûte même plus cher que le calcul pur (`0,65 ms`) !
   - **Piste d’optimisation à fort levier** : si la révision de partition `(user_id, revision)` + révision de `REG_parameters` + `jour` + `FUNC_version_code()` sert un jour de pré-vérification (ou si une empreinte commune par famille est mémoïsée dans une variable temporaire de transaction `set_config`), les 27 procédures à chaud tomberaient autour de **5–7 ms** (**×12 à ×15** vs le froid).
3. **Découverte #2 — Surcharge cachée des `pages` sur `/api/bpm/*` (13 à 26 lots préparés par GET)** :
   - En appelant `socle.store.lotsDe(path)` sur toutes les routes GET de BPM, on constate que **13 lectures** déclarent le préfixe générique `pages: ['/api/bpm']`. Conséquence : même les routes légères (`/api/bpm/setup`, `/api/bpm/cycle/clock`, `/api/bpm/cost-centers`, `/api/bpm/preparation`) préparent **au minimum 13 lots** (moyenne **17,0 lots/GET**, pic à **26 lots** sur `/api/bpm/life-management`). Affiner la liste `pages` de ces 13 lectures réduit mécaniquement le nombre d’appels `CALL` par requête.
4. **Découverte #3 — Démarrage à froid concurrent et observabilité de `PARAM_lancements`** :
   - Lors d’un chargement initial à froid sur 3 requêtes HTTP simultanées (observé dans `PARAM_lancements` le 18/12 à 16 h 58 : `81` lignes `recalcule` = `3 × 27` en `382 ms`), la file asynchrone `fileDuPool` absorbe proprement la concurrence (`enregistre` puis `deja_enregistre`), mais `apresLecture` ne journalise dans `PARAM_lancements` que l’appel `'total'`, jamais la durée ni l’issue du `'enregistrer'` asynchrone.

> **Règle d’adoption pour la suite du développement** : ce pattern est **validé et obligatoire** pour tout futur calcul métier en base, en veillant à (a) cibler précisément `pages` dans `lectures.mjs` au lieu d’utiliser `'/api/bpm'` par défaut, et (b) ne projeter dans `FUNC_*_entrees` que les colonnes strictement consommées par le calcul.

---

## 4. Axe 3 — Étude descendante des liens entre couches et standardisation de la couche de présentation

```mermaid
flowchart TD
  subgraph L1["ÉTAGE 1 (Haut) — Couches de présentation utilisateur (web/src/app/)"]
    MPV["Mon Projet de Vie (actif · 2 892L propres)\nmpv.application.ts · MpvCadre · 19 fichiers pages/\nparcours/ (6) · fork RJSF x-interface: mon-projet-de-vie"]
    ASTRA["BPM-Astra (archive · 1 510L propres)\nastra.application.ts · AstraPartFrame · astra-parts.ts"]
    SEC["5 Applications autonomes (4 712L)\nsections/{quotidien,projets,budget,patrimoine,cycles}"]
  end

  subgraph L2["ÉTAGE 2 — Frontière Front ↔ Back (Gabarit spécialisable BPM & Transport)"]
    BPM_COPY["Modèle de spécialisation par copie (règle 11/12/2026)\nbpm/ (Astra, 31 513L) · mon-projet-de-vie/bpm/ (MPV, 31 513L)\nChaque copie regroupe connexion BpmApi (359L) + modèles + 8 contrôleurs + écrans\n→ autonomie totale d'évolution par interface · contrat commun = API HTTP additive"]
    GN["Grand noyau front : platform/grand-noyau.ts (165 exports)\n+ core/api.service.ts (Api, 485L) + platform/target.ts"]
    INT["4 Intercepteurs Angular (app.config.ts)\nuserContext · dataChanges · authRequired · interface (x-interface)"]
    SSE["DataChanges (/api/changes SSE) → BpmRefresh (debounce 250ms)"]
  end

  subgraph L3["ÉTAGE 3 — Couche HTTP & Module applicatif BPM (api/src/)"]
    HTTP["api/src/http.mjs (198 routes · CSRF/Host/Origin · Auth · RBAC\nwithin(userId, { screens: path }) · dansLInterface · announce)"]
    BPM["api/src/modules/bpm/ (N3 · 33 fichiers · 6 345L)\n81 routes · 24 lectures · 36 métriques · 12 om.command"]
  end

  subgraph L4["ÉTAGE 4 — Middlewares (N2) & Noyau transverse (N0–N1)"]
    MW["Middlewares N2\ncycle (technique) · calendar / navigation / applications (transverses)\nbudget (metier, 3 039L) · patrimoine (metier, 753L)\nFaçades P3 api.mjs + 19 extensions (23 fournisseurs) + 1 composition"]
    NOY["Noyau N0–N1 : api/src/socle/ (8 781L JS) + users/admin/om/core\nRegistry · scope.mjs · ObjectManager · DataManager · createLectures"]
  end

  subgraph L5["ÉTAGE 5 (Bas) — Interfaces directes PostgreSQL"]
    PG_RT["Runtime : 1 seul import pg → api/src/socle/data/engines/sgbd.mjs\n+ pg-payload.mjs + pg-screens.mjs + tables.mjs (4 canaux PG)"]
    PG_OPS["Hors runtime : base-de-donnees/{scripts/base,installation/*}\n(installer · mettre-a-jour · verifier · base-essai)"]
    DB[("PostgreSQL rjs_forecast\n109 tables · 121 fonctions · 33 procédures · 24 vues · 39 lectures")]
  end

  MPV --> BPM_COPY
  ASTRA --> BPM_COPY
  SEC --> GN
  BPM_COPY --> INT
  GN --> INT
  INT --> HTTP
  HTTP -. "SSE /api/changes" .-> SSE -.-> BPM_COPY
  HTTP --> BPM
  HTTP --> MW
  HTTP --> NOY
  BPM --> MW
  BPM --> NOY
  MW --> NOY
  NOY --> PG_RT --> DB
  PG_OPS -. "DDL & reload" .-> DB
```

---

### 4.1 Niveau 1 (Sommet) — Rôle architectural du dossier `bpm/` par interface, audit réel Astra vs MPV et standardisation

#### Comprendre le choix fondateur : pourquoi `bpm/` est volontairement copié par interface

Dans l’architecture de RJS Forecast, **`bpm/` côté Angular joue un rôle double très précis** : c’est le **dossier qui regroupe à la fois la connexion API (`BpmApi` + modèles DTO) et la base d’écrans/contrôleurs d’interface**. Il est **volontairement dupliqué pour chaque interface spécialisée** (`web/src/app/bpm/` pour l’archive **BPM-Astra**, `web/src/app/mon-projet-de-vie/bpm/` pour **Mon Projet de Vie**, et demain `web/src/app/<nouvelle-interface>/bpm/` pour toute autre interface) afin de garantir un principe clé :

- **Chaque interface est souveraine dans sa spécialisation** : elle peut retirer, simplifier, réagencer ou réécrire ses écrans, ses filtres, ses parcours et même son sous-ensemble de vues sans jamais risquer de casser BPM-Astra ni de gêner les autres interfaces.
- **Le seul contrat partagé immuable entre toutes les interfaces et le back office est l’API HTTP (`/api/*`)**, qui est **strictement additive** (`api/scripts/contrat-additif.mjs`, `npm run contrat`) : le back office n’est jamais dupliqué, et aucune route ni aucun champ d’écriture n’est jamais retiré.
- Chaque copie consigne son point de départ (`origine: { interface: 'bpm-astra', commit: '4780bd1983d2' }`) et `api/test/application-isolation.test.mjs` verrouille mécaniquement que seule cette copie `<id>/bpm/` parle HTTP et qu’une interface n’importe jamais une autre interface.

#### Constat forensique exact sur `web/src/app/bpm/`, `astra/` et `mon-projet-de-vie/`

Notre `diff` normalisé sur l’intégralité des **215 fichiers** communs entre `web/src/app/bpm/` et `web/src/app/mon-projet-de-vie/bpm/` éclaire précisément **où en est** cette spécialisation aujourd’hui :

1. **La copie `mon-projet-de-vie/bpm/` n’a pas encore commencé sa spécialisation interne (`0 / 178` fichier de code différent)** :
   - Sur `215` fichiers communs (`178` code + `37` specs) : `107` sont identiques octet pour octet, `107` ne diffèrent **que** par la profondeur des chemins relatifs (`../core/` → `../../core/`, `../../projects/` → `../../../projects/`), et **un seul fichier de test** (`life/life-volets.spec.ts`) présente un écart sémantique.
   - Toute la spécialisation de **Mon Projet de Vie** réalisée jusqu’ici vit **à l’extérieur** de sa copie `bpm/`, dans les **39 fichiers / 2 892 lignes** de `mon-projet-de-vie/{mpv.application.ts,mpv-parcours.ts,cadre/,pages/,parcours/}` (contre **14 fichiers / 1 510 lignes** pour `astra/`).
   - Ce constat prouve que le mécanisme de spécialisation par copie a parfaitement protégé l’archive Astra, mais qu’à l’intérieur de `mon-projet-de-vie/bpm/` les 31 513 lignes restent encore intactes (avec des écrans et du code hérités d’Astra qui ne sont pas encore épurés).
2. **Audit réel des 19 fichiers de pages MPV (`web/src/app/mon-projet-de-vie/pages/`)** :
   - **11 pages façades ultra-fines (12 à 37 lignes)** délèguent le rendu complet à un composant `<app-bpm-*>` ou `<bpm-*>` de sa copie locale en injectant uniquement `BPM_PAGE_PATH = mpvPagePath`, `BPM_CORE_LINKS = false` et quelques `@Input()` (`mpv-bilans`, `mpv-cloture`, `mpv-objectif`, `mpv-patrimoine`, `mpv-projet`, `mpv-projets`, `mpv-reglements`, `mpv-calendrier`, `mpv-plafonds`, `mpv-poste`, `mpv-registre`, `mpv-taches`).
   - **2 fichiers de composition de volets** (`mpv-mouvements.page.ts` 64 L, `mpv-volets.ts` 18 L) regroupent `registre`, `plafonds`, `postes` et `poste` sous une route unique `?volet=…`.
   - **5 pages MPV avec présentation propre (87 à 224 lignes)** — `mpv-quotidien.page.ts` (87 L), `mpv-budget.page.ts` (110 L), `mpv-postes.page.ts` (125 L), `mpv-objectifs-dates.page.ts` (196 L), `mpv-cycle-reglages.page.ts` (224 L) — **appellent directement `BpmApi` + `bpmLoader`** dans le composant visuel faute de contrôleur headless dédié pour ces 5 écrans.
   - **0 page MPV** n’étend directement l’un des 8 `Bpm*Controller` : aujourd’hui, ces 8 contrôleurs ne sont étendus *que* par les 8 `Bpm*Page` internes à `bpm/` (vérifié par `grep "extends Bpm.*Controller"`).
3. **Audit réel d’Astra (`web/src/app/astra/`, 14 fichiers / 1 510 L)** :
   - `astra.application.ts` (348 L) + `astra-part.ts` (447 L, cadre) + `astra-parts.ts` (220 L) + 3 wrappers de 14 L (`astra-goal`, `astra-reglements`, `astra-wealth`) + accueil `astra.page.ts` (72 L).
   - Point de couplage résiduel repéré : `web/src/app/sections/inscriptions.ts` (les 5 applications autonomes) importe encore son type `InscriptionApplication` depuis `../astra/cadre`, couplant les applications autonomes au nom historique de l’archive.

#### Comment standardiser la séparation « Connexion API/fonctions » vs « Présentation pure » SANS perdre l’autonomie de spécialisation

Le vrai enjeu mis en lumière par notre audit est **orthogonal à la question « copier ou partager les écrans »** : aujourd’hui, **dans le gabarit `bpm/` lui-même**, trois responsabilités de natures différentes sont entremêlées et réexportées en bloc par `contrat-interface/ecrans.ts` (154 exports) :
1. **La couche Connexion API (protocole pur, 0 UI)** : `data/bpm-api.service.ts` (359 L, 81 endpoints) + les 8 fichiers `bpm-*.models.ts` + les 4 intercepteurs `core/` + `DataChanges`.
2. **La couche Logique d’écran Headless (état réactif, 0 HTML/SCSS)** : les 8 `Bpm*Controller` (+ les 5 manquants de MPV : `Quotidien`, `BudgetType`, `Postes`, `ObjectifsDates`, `CycleReglages`), `bpmLoader`, `BpmPageContext`, `BpmRefresh`, `BpmDrafts`, `ProjectWriteFlow`.
3. **La couche Présentation Visuelle (DOM, HTML, SCSS, parcours)** : `*.page.ts/.html/.scss`, cadre (`MpvCadre` / `AstraPartFrame`), `mpv-parcours.ts`, fork de textes RJSF.

Deux options propres et compatibles avec la souveraineté de chaque interface se dégagent pour standardiser ce mécanisme :

- **Architecture standard recommandée (Hybride « Connecteur additif unique + Présentations souveraines »)** :
  - **Conserver intégralement la liberté de spécialisation par interface** : chaque interface (`astra/`, `mon-projet-de-vie/`, `<future-ui>/`) possède son propre dossier autonome de présentation (cadre, parcours, pages HTML/SCSS, volets, fork RJSF, `resolveTarget`, `sources`), qu’elle peut spécialiser, épurer ou refondre librement sans jamais toucher aux autres interfaces.
  - **Isoler la couche Connexion API (`BpmApi` + DTOs + `bpmLoader`/`BpmRefresh`) dans un connecteur technique additif unique** (au même titre que `core/api.service.ts` et l’API HTTP `/api/*` qui ne font déjà qu’ajouter) : quand le backend ajoute une route ou un champ, **un seul client HTTP typé** est mis à jour, figé par `npm run contrat` ; **quand on crée ou spécialise une présentation, on n’y touche jamais**.
  - **Compléter les 5 contrôleurs headless manquants** (soit **13 contrôleurs headless** couvrant 100 % des écrans BPM) : chaque page de présentation (Astra, MPV ou future interface) se limite alors soit à étendre un contrôleur headless avec son propre HTML/SCSS, soit à composer une vue de base clonable qu’elle spécialise librement.
- **Variante strictement 100 % copiée (si l’on souhaite conserver `bpm-api.service.ts` dans chaque interface)** :
  - Conserver la copie complète `<interface>/bpm/` (zéro partage entre interfaces), mais **scinder clairement l’intérieur de chaque copie en deux sous-dossiers verrouillés par test AST** : `<interface>/bpm/connexion/` (`BpmApi`, modèles DTO, 13 contrôleurs headless — **jamais modifié lors des évolutions purement visuelles**) et `<interface>/presentation/` (pages HTML/SCSS, cadre, parcours — **seule zone touchée pour la spécialisation UX**).

> En complément, déplacer `InscriptionApplication` de `astra/cadre.ts` vers `platform/inscription.ts` supprime le dernier lien résiduel des applications autonomes (`sections/`) vers l’archive `astra/`.

#### Protocole standard en 5 gestes pour créer une nouvelle couche de présentation demain

1. Créer `web/src/app/<id>/<id>.application.ts` implémentant `ApplicationDeclaration` (`resolveTarget`, `sources`, `routes`, `zone`, `presentation: 'forecast'`) et inscrire 1 ligne dans `platform/applications.ts`.
2. Créer `api/src/socle/rjsf-texte/contenus/<id>/` (détecté automatiquement par `contenus.mjs:40`, `interfaceInterceptor` envoie alors `x-interface: <id>`).
3. Écrire le cadre visuel `<id>-cadre.ts` portant `host: { 'data-interface-frame': '' }` et fournissant `BpmPageContext`, `BPM_PAGE_PATH`, `PAGE_GUIDANCE`.
4. Brancher chaque page de présentation sur la couche connexion/headless (sans jamais toucher au code d’appel HTTP ni aux règles métier), en spécialisant librement le HTML, le SCSS, les filtres et le parcours — et en pouvant retirer tout écran superflu sans impacter les autres interfaces.
5. Valider avec `api/test/application-isolation.test.mjs`, `controle:calculs`, `lint`, `test:web` et `e2e`. **Zéro modification backend, zéro impact sur Astra ou Mon Projet de Vie.**

---

### 4.2 Niveau 2 — Liens Présentations ↔ BPM ↔ API et fonctions backend

#### Trajet vertical complet d’une interaction utilisateur

1. **Client Angular (`app.config.ts`)** : l’appel `BpmApi` (ou `Api`) traverse dans cet ordre strict les **4 intercepteurs** :
   - `userContextInterceptor` (`core/api.service.ts:82`) : pose `x-user-id` (en mode `local`) et court-circuite les GET exigeant un profil sans appel réseau inutile (`USER_BOUND_READS`).
   - `dataChangesInterceptor` (`core/data-changes.ts:102`) : pose `x-client-id` (`CLIENT_ID` par onglet) et avance `localVersion` après toute écriture réussie hors `/preview` et `SILENT_WRITE`.
   - `authRequiredInterceptor` (`core/auth-session.ts:83`) : traite les `401 AUTH_REQUIRED`.
   - `interfaceInterceptor` (`core/rjsf-texte/textes.ts:105`) : pose `x-interface` pour activer le fork de textes de l’interface côté serveur.
2. **Routeur & sécurité HTTP (`api/src/http.mjs`)** :
   - `createRequestGuard` (`Host`, `Origin`, `Sec-Fetch-Site`, `Content-Type: application/json`, limite 1 Mo) → `contextOf` (cookie `rjs_session` / `Bearer` HMAC vérifié contre `sessionsFrom` et `revokedSessions`, sinon `x-user-id` en local) → `guard` + RBAC par famille de réglages (`familleDeLaRoute` / `permet`).
   - Entrée dans la partition : `socle.store.within(targetUserId, fn, { screens: req.method === 'GET' && url.pathname })` (ou `withinSystem` pour les routes publiques comme `GET /api/users/types`).
   - Exécution de la route dans `dansLInterface(req.headers['x-interface'], ...)`.
   - Après écriture modifiant la révision user ou système : `announce()` diffuse en SSE sur `/api/changes` + `pg_notify` vers les autres instances. Côté client, `DataChanges.remoteVersion` déclenche `BpmRefresh` (debounce `250 ms`, différé si onglet caché).
3. **Orchestration interne de BPM (`api/src/modules/bpm/`, 33 fichiers, 6 345 L, 81 routes)** :
   - BPM n’effectue aucun accès direct à PostgreSQL et n’embarque aucun nom d’interface (`astra` ou `mpv`).
   - Ses 81 routes se répartissent entre :
     - **Routes servies par BPM** (`life.mjs`, `reads*.mjs`, `projects.mjs`, `reglements-par-cycle.mjs`, `closing.mjs`, `bilans.mjs`, `meteo.mjs`, `principal.mjs`) qui lisent les **24 lectures propres + 15 lectures des couches inférieures** (`socle.lecture`) et les **36 métriques** (`metrics.evaluateMany`, figées dans `CL_closures.figures` à la clôture).
     - **Routes déléguées aux middlewares N2** (`routes.mjs:54-64, 106-111`) : opérations, récurrences, postes, plafonds et patrimoine délèguent directement à `socle.modules.budget.*` et `socle.modules.patrimoine.*`, en ajoutant simplement `withCapAlerts` (information non bloquante sur les plafonds dépassés).
   - **Garantie de compatibilité multi-interfaces** : `scripts/contrat-socle.mjs` + `api/scripts/contrat-additif.mjs` bloquent tout retrait ou renommage parmi les **198 routes** (`routes-api.json`) et **39 contrats `POST`/`PUT`** (`ecritures-api.json`).

---

### 4.3 Niveau 3 — Interfaces entre Middlewares (N2) et Noyau transverse (N0–N1)

| Mécanisme d’interface | Emplacement | Règle vérifiée (statique + runtime) | Résultat mesuré sur le code |
| --- | --- | --- | --- |
| **Ordre d’enregistrement & niveaux** | `api/src/socle/registry.mjs:43-104` | P1 (pas de dépendance ni référence vers un niveau supérieur), P4 (`reads` déclarés dans `dependsOn`), P6 (`technique` interdit au N3, deux `metier` ne dépendent jamais l’un de l’autre). | 11 modules assemblés dans `SOCLE_MODULES` sans cycle ; `cycle` inaccessible depuis `bpm`. |
| **Portée isolée par module** | `api/src/socle/scope.mjs` | Proxy `modules` restreint à `[mod.id, ...dependsOn]`, `om.for(mod.id)` restreint aux `kinds` possédés en écriture et `kinds + reads` en lecture, `store` lecture seule hors N0, `lecture()` filtrée par dépendances. | 10 modules sur 11 ont `calls: []` ; seul `bpm` appelle `socle.modules.{budget,core,patrimoine,calendar,users}`. |
| **Façades publiques inter-modules** | `api/src/modules/*/api.mjs` + `principles.test.mjs` | P3 : seuls les imports `../<dep>/api.mjs` sont admis entre modules (AST récursif incluant `import()` dynamiques). | **0 violation** sur les 76 fichiers de `api/src/modules/` : uniquement `../cycle/api.mjs`, `../budget/api.mjs`, `../patrimoine/api.mjs`. |
| **Extensions & composition inversées** | `registry.extensions(name)` / `composition(name)` + `inScope` | Permet aux couches supérieures ou frères d’enrichir/garder une couche inférieure sans inverser les dépendances. | **19 extensions distinctes (23 fournisseurs)** + **1 composition** (`initialUserBundle`) — y compris `recurringIncomeCents` (`bpm` → `budget`). |
| **Enveloppe de partition hors HTTP** | `inPartition()` (`api/src/socle/index.mjs:139-171`) | Tout service asynchrone appelé hors requête (scripts, tests) entre automatiquement dans `store.within(userId, …)`. | Élimine toute lecture sur état ambiant non rafraîchi. |
| **Contrat front des applications autonomes** | `web/src/app/platform/grand-noyau.ts` | Point d’entrée unique des 5 dossiers `sections/` (contrôlé par `application-isolation.test.mjs`). | **165 exports figés** dans `api/test/contrat/interface-site.json`. |

---

### 4.4 Niveau 4 (Fondation) — Interfaces entre la Base de données, ses connecteurs directs et ce qu’ils servent

#### A. Cartographie exhaustive des connexions directes à PostgreSQL (vérifiée par grep global)

| Catégorie | Fichiers important `pg` | Droits / DDL | Consommateurs directs au-dessus |
| --- | --- | :---: | --- |
| **Runtime applicatif (`api/src/`)** | **Uniquement `api/src/socle/data/engines/sgbd.mjs`** *(collaborateurs directs : `pg-screens.mjs`, `pg-payload.mjs`, `tables.mjs`)* | **0 DDL** (lecture/écriture données, appels procédures, `LISTEN`/`NOTIFY`) | `DataManager`, `http.mjs`, `socle/index.mjs`, `calculs-serveur.mjs` |
| **Cycle de vie base (`base-de-donnees/`)** | `base-de-donnees/scripts/base.mjs`, `base-de-donnees/installation/{installer,recharger,base-essai}.mjs` | **Seuls détenteurs de DDL** (`CREATE`/`ALTER`/`DROP DATABASE`, schémas, tables, objets SQL) | CLI `npm run base:*`, CI, tests/seeds/E2E (schémas `essai_*`) |
| **Tests d’intégration (`api/test/`)** | `sgbd.test.mjs`, `multi-instance.test.mjs`, `formula-sql.test.mjs`, `helpers.mjs` | Schémas `essai_*` sur `SOCLE_PG_URL_ESSAIS` uniquement | Suite `npm test` (92 fichiers) |

#### B. Les 4 canaux `SgbdEngine ↔ PostgreSQL` et ce qu’ils servent de l’autre côté

| Canal PostgreSQL | Implémentation côté base (`sgbd.mjs` / `pg-*`) | Ce qui est servi de l’autre côté (vers le noyau et l’API) |
| --- | --- | --- |
| **1. Partitions, CRUD & verrous optimistes** | `readPartition(key)` (`BEGIN REPEATABLE READ READ ONLY`, `UNION ALL` des tables non-système), `commit(changes, catalog, opts)` (tri déterministe anti-deadlock, batch `unnest + jsonb_to_record`, `UPDATE PARAM_partitions WHERE revision = $4`, `40P01`/`40001`/`23505` → `PERSISTENCE_CONFLICT`, `23514`/`22xxx` → `VALIDATION`), `findObject`/`findBy`/`findAll`, `throttleStore()` (`PARAM_limites`), `ping()`. | **`DataManager`** (cache LRU de partitions gelées, sérialisation par `userId`, rejeu `MAX_ATTEMPTS = 12`, `apercu()` par `ROLLBACK`), **`ObjectManager`** (`om.command`, idempotence `SY_creation_requests`, audit `UNTRACKED_WRITE`), **`http.mjs`** (`/api/health`, `/api/admin/runtime`, `/metrics`, anti-bruteforce login/register). |
| **2. Lectures nommées & Procédures** | `readScreens(pool, lectures, userId, rev, day, names)` (`REPEATABLE READ READ ONLY`), `lireLots` (12 `SELECT` + 27 `CALL PROC_*('total')` + `FETCH ALL`), `typedRows` (contrôle OID + `isSafeInteger`), `apresLecture` (`fileDuPool` → `enregistrer` en `REPEATABLE READ` + `PROC_journaliser`). | **`screen-data.mjs`** (`WeakMap` liant chaque vue gelée et chaque brouillon à ses lots SQL, avec invalidation `perimes` si `REG_parameters` bouge) → **`createLectures`** (`socle.lecture(state, nom)` et `lectureEnVigueur`, erreur explicite `LOTS_ABSENTS` sans aucun repli JS) → **Modules `core`, `budget`, `patrimoine`, `bpm`**. |
| **3. Vérification boot & catalogues synchrones** | `#verifierInstallation()` (`@installation` SHA-256), chargement `PARAM_tables`, `PARAM_colonnes`, `PARAM_lectures` ; `enUneTransaction()` au boot ; hook `ecrituresDerivees` dans `commit()`. | **`socle/index.mjs`** (synchronisation des **496** valeurs d’origine dans `PARAM_reglages` et **104** formules dans `PARAM_formules` au démarrage) + **`calculs-serveur.mjs`** (traduction SQL atomique dans `PARAM_formules` dès qu’un admin modifie une formule `calcul.*`). |
| **4. Bus temps réel inter-instances** | `publishChange()` (`pg_notify` plafonné à 7 500 octets) + `subscribeChanges()` (`pg.Client` dédié `LISTEN`, `keepAlive`, backoff exponentiel `500 ms → 30 s`, évènement synthétique `resync`). | **`http.mjs`** (`announce()` vers tous les flux SSE `/api/changes` de toutes les instances Node) → **`DataChanges`** côté Angular → **`BpmRefresh`** (rafraîchissement automatique multi-onglets / multi-appareils sans double GET sur l’onglet émetteur). |

---

## 5. Comparaisons croisées et plan de réalignement

### 5.1 Comparatif n° 1 — Les 3 modèles d’interface coexistant sur le même socle

| Critère comparable | BPM-Astra (`astra/` + `bpm/`) | Mon Projet de Vie (`mon-projet-de-vie/`) | Applications autonomes (`sections/`, ex. PRINCE2) |
| --- | --- | --- | --- |
| **Statut** | Archive historique (non testée en CI, compilable) | Présentation active principale | Extensions autonomes par section (mode PR `application`) |
| **Code présentation propre** | 14 fichiers · **1 510 lignes** | 39 fichiers · **2 892 lignes** | 43 fichiers · **4 712 lignes** (pour 5 sections) |
| **Gabarit `bpm/` (connexion + écrans)** | `bpm/` : 178 fichiers · **31 513 lignes** (base de référence) | Copie souveraine `mon-projet-de-vie/bpm/` : 178 fichiers · **31 513 lignes** (*copiée pour spécialisation autonome, 0 diff code à date*) | Aucun (`0` ligne de `bpm/`) |
| **Point d’entrée vers le back** | `bpm/data/bpm-api.service.ts` (`/api/bpm/*`, 81 routes) | `mon-projet-de-vie/bpm/data/bpm-api.service.ts` (`/api/bpm/*`, 81 routes) | `platform/grand-noyau.ts` (165 exports) → `/api/aa/*` (8 routes) + `/api/projects`, `/api/tasks` |
| **Friction constatée** | Mélange connexion HTTP, contrôleurs headless et vues dans `bpm/`. | Même mélange dans la copie locale + 5 pages MPV appelant `BpmApi` sans contrôleur headless (et copie non encore épurée des écrans inutiles à MPV). | `sections/inscriptions.ts` importe encore `InscriptionApplication` depuis `../astra/cadre`. |
| **Textes & routage neutre** | Contenu `standard/`, `resolveAstraTarget` | Fork `contenus/mon-projet-de-vie/` (`x-interface`), `resolveMpvTarget` | Contenu standard + réglages `aa.<appli>.*` |

### 5.2 Comparatif n° 2 — Les 3 stratégies d’organisation Front pour multiplier les présentations

| Critère comparable | Stratégie actuelle : copie intégrale `<id>/bpm/` (connexion + vues mêlées) | Option A : copie autonome par interface, mais scindée en `connexion/` vs `presentation/` | Option B (recommandée) : Connecteur API additif unique + Présentations souveraines par interface |
| --- | --- | --- | --- |
| **Autonomie de spécialisation visuelle** | **Totale** (chaque interface modifie/retire ses écrans librement) | **Totale** (idem, avec frontière claire interne) | **Totale** (chaque interface a son propre dossier de présentation, ses vues et son parcours) |
| **Risque de gêner ou casser Astra / une autre UI** | **Nul** | **Nul** | **Nul** (le connecteur HTTP est strictement additif comme `/api/*`, garanti par `npm run contrat`) |
| **Maintenance quand l’API ajoute une route ou un champ** | Reporter `BpmApi` + modèles DTO dans **chaque** interface copiée | Reporter `connexion/bpm-api.service.ts` dans **chaque** interface | **1 seul endroit** (`connecteurs/bpm/`), disponible aussitôt pour toutes les interfaces |
| **Clarté lors d’un travail purement présentation** | Moyenne (`ecrans.ts` mêle transport, contrôleurs et pages ; 5 pages MPV appellent `BpmApi` en direct) | **Très bonne** (les pages ne touchent jamais `connexion/`, 13/13 contrôleurs headless) | **Maximale** (connecteur hors interface, 13/13 contrôleurs headless, 0 code HTTP dans les dossiers de présentation) |
| **Empreinte sur disque pour *N* interfaces** | `N × 31 513 L` + présentations (avant épuration) | `N × (connexion + vues utiles)` | `1 × connecteur/headless` + `N × présentations pures` |

### 5.3 Comparatif n° 3 — Écarts relevés entre le code réel (`81c2481`) et la documentation existante (plan de réalignement)

Notre audit direct du code a mis en évidence **9 écarts factuels** à réaligner dans la documentation et les commentaires du dépôt :

| # | Document / Fichier concerné | Ce que dit le document aujourd’hui | Réalité mesurée sur le code (`81c2481`) | Action de réalignement recommandée |
| :---: | --- | --- | --- | --- |
| **1** | `docs/ARCHITECTURE.md` (en-tête, §2, §5, §7.4, §10) | Daté du 15/12/2026 ; cite `647` paramètres, `32` métriques, `22` collections, `320` exports contrat, et conserve au §7.4 des paragraphes décrivant des colonnes/index créés au boot. | **649** paramètres, **36** métriques, **23** variables, **43** collections (`PARAM_tables`), **334** exports dans `interface-site.json`, **0 DDL** au boot. | Mettre à jour `docs/ARCHITECTURE.md` sur l’état post-PR #207 et retirer les paragraphes pré-installateur du §7.4. |
| **2** | `docs/ARCHITECTURE.md` §4 | Annonce **18 hooks** d’extension. | **19 extensions distinctes** (**23 fournisseurs**) : `recurringIncomeCents` (`bpm/extensions.mjs:21`, consommée par `budget`) manque dans le tableau. | Ajouter `recurringIncomeCents` dans `docs/ARCHITECTURE.md` §4. |
| **3** | `docs/ARCHITECTURE.md` §2 | Liste 5 éléments dans `shared/`. | `shared/` contient **11 fichiers** dont **`shared/api/contracts.d.mts`** (58 L) et **`shared/calc/formula-sql.mjs`** (60 L), absents de l’inventaire. | Compléter §2 avec ces deux contrats partagés. |
| **4** | `docs/ARCHITECTURE.md` §9 | Décrit MPV comme « 8 façades `OnPush` déléguant logique et styles au contrat d’interface ». | MPV a **11 façades** wrappant `<app-bpm-*Page>`, **2** pages de volets et **5 pages** appelant `BpmApi` directement (**0 page** n’étend directement un `Bpm*Controller`). | Aligner la description et extraire les 5 contrôleurs headless manquants. |
| **5** | `docs/bascule-des-calculs-en-base.md` §5 | Annonce **40 lectures nommées** (avec `liste` en 1er élément). | `PARAM_lectures` et `installer.mjs` installent exactement **39 lectures** (`liste` venait du commentaire ligne 3 de `03-lectures.sql`). | Corriger `40 → 39` (et retirer `liste`) dans le bilan. |
| **6** | `docs/bascule-des-calculs-en-base.md` §5 | Annonce **120 fonctions**. | `120` dans `PARAM_objets_sql`, mais **121 fonctions** réelles dans PostgreSQL (`pg_proc`), la 121e étant `outils."FUNC_version_code"()` créée par `installer.mjs:202`. | Distinguer explicitement `120` cataloguées (`objets/*.sql`) + `1` générée (`FUNC_version_code`). |
| **7** | `docs/bascule-des-calculs-en-base.md` §4 | Mentionne « 11 bases archivées » sur le Mac. | **12 bases archivées** depuis la mise à jour PR #207 (`rjs_forecast_avant_20261218_1556`). | Actualiser lors du prochain bilan. |
| **8** | `bpm/contrat-interface/declaration.ts` vs `scripts/mode-pr.mjs:33-35` | `declaration.ts` décrit encore l’ancien modèle (« seule BPM-Astra fait évoluer `bpm/contrat-interface/` partagé ») ; `mode-pr.mjs` documente le nouveau modèle du 11/12/2026 (« chaque interface copie `bpm/` pour se spécialiser librement, seul `/api/*` est contrat commun »). | La copie `mon-projet-de-vie/bpm/` est en place conformément au choix du 11/12/2026, mais l’ancien commentaire de `declaration.ts` n’a pas été mis à jour. | Mettre à jour l’en-tête de `declaration.ts` et trancher entre Option A et Option B (§ 5.2) pour isoler proprement `BpmApi` + 13 contrôleurs headless des vues spécialisées. |
| **9** | `web/src/app/sections/inscriptions.ts` | Importe `InscriptionApplication` depuis `../astra/cadre`. | Lie les 5 applications autonomes (`sections/`) au dossier de l’archive historique Astra. | Déplacer `InscriptionApplication` dans `platform/` lors d’une PR socle. |

---

## 6. Manuel normatif de cohérence et protocole de livraison

### 6.1 Matrice de décision : « Je veux faire évoluer X → où agir / quoi ne jamais toucher »

| Évolution visée | Fichiers à modifier | Interdictions absolues | Contrôles obligatoires |
| --- | --- | --- | --- |
| **Présentation UI (MPV ou future interface)** | `web/src/app/<interface>/`, `platform/applications.ts`, `api/src/socle/rjsf-texte/contenus/<id>/` | Toucher `BpmApi` ou `api/` pour un besoin purement visuel ; faire un appel `fetch`/`HttpClient` dans une page ; calculer un chiffre métier dans Angular ; casser `astra/`. | `application-isolation.test.mjs`, `controle:calculs`, `controle:textes`, `controle:formats`, `controle:couleurs`, `lint`, `test:web`, `e2e:ci`. |
| **Route API ou champ JSON** | `api/src/modules/<mod>/routes.mjs` + service + `BpmApi` + modèles DTO + `npm run contrat -- --maj` (PR mode `socle`). | Retirer ou renommer une route ou un champ `POST`/`PUT` (`contrat-additif.mjs` bloque) ; mixer mode `socle` et `application`. | `npm run mode`, `npm run contrat`, `test:api:coverage`, `api:check`. |
| **Calcul métier sur les données** | `base-de-donnees/objets/<NN>-*.sql` (`FUNC_*_entrees`, `FUNC_*`, `<SEC>_{ent,res}_*`, `PROC_*`, ajout au `PROC_<SEC>_lot`), `03-lectures.sql`, `FICHIERS` (`installer.mjs`), `<mod>/lectures.mjs` (**avec `pages` ciblées, pas `'/api/bpm'` générique**), appel `socle.lecture()`. | Calculer sur les données en JS (`controle:calculs-js` bloque) ; DDL dans `api/` ; `SELECT *` ; contourner l’empreinte. | `controle:calculs-js`, `controle:procedures`, `controle:acces`, relevés avant/après (0 écart, 2 dates) + `EXPLAIN ANALYZE`, test `base:installer` + `base:mettre-a-jour` sur copie. |
| **Table, colonne, index ou `CHECK`** | `base-de-donnees/schema/declarations.mjs` (ou `tables-de-base.mjs`), règle de correspondance dans `recharger.mjs` si renommage/migration de valeur, `05-controles.sql` si nouvelle référence. | Toute DDL dans `api/src/`. | `base:installer` + `base:verifier` sur base vierge, `base:mettre-a-jour` sur copie de `rjs_forecast`, `VIEW_PARAM_garanties` (`0` non validée), `VIEW_PARAM_orphelins` (`0`). |
| **Coopération entre middlewares N2** | Déclarer une extension dans `Registry` + implémenter `api.mjs` si export pur requis. | Dépendance entre deux middlewares `metier` (P6) ; appel de `cycle` depuis `bpm` ; import interne hors `api.mjs` (P3). | `api/test/principles.test.mjs`, `api/test/bpm-boundaries.test.mjs`. |
| **Application autonome (`sections/`)** | `web/src/app/sections/<cle>/{fonctionnalites,application}/`, `sections/inscriptions.ts`, `docs/sections/<cle>.md` (PR mode `application`). | Importer hors `platform/grand-noyau.ts` et `fonctionnalites/` ; modifier le socle dans la même PR. | `npm run mode`, `application-isolation.test.mjs`, `test:web`, `e2e:projets`. |

### 6.2 Protocole complet de validation avant PR et mise à jour du Mac

> **Règle absolue** : aucun test, seed ni E2E ne touche jamais `rjs_forecast` (`api/data/site.env`). Tout s’exécute sur `SOCLE_PG_URL_ESSAIS` (schémas jetables `essai_*`).

1. **Installation & rechargement à blanc (si `base-de-donnees/` change)** :
   - `npm run base:installer -- --url <base_essai>` puis `npm run base:verifier -- --url <base_essai>`.
   - Test de `base:mettre-a-jour` sur une **copie jetable** de `rjs_forecast` + relevés avant/après (0 écart, 2 dates) + `EXPLAIN ANALYZE`.
2. **Miroir intégral de la CI GitHub (`.github/workflows/ci.yml`)** :
   - `node scripts/mode-pr.mjs --base origin/main`
   - `npm run test:api:coverage && npm run api:check && npm run contrat && npm run seeds:check`
   - Garde-fous : `controle:calculs`, `controle:calculs-js`, `controle:acces`, `controle:procedures`, `vocabulaire`, `controle:formats`, `controle:couleurs`, `controle:listes`, `controle:noms`, `controle:pilotage`, `controle:seuils`, `controle:textes`, `controle:carte`, `styles:audit`, `styles:extract -- --check`
   - Front & build : `npm --prefix web run lint && npm --prefix web run test:coverage && npm run build`
   - E2E sur le site construit : `SOCLE_USE_MANIFEST=1 npm run e2e:auth && SOCLE_USE_MANIFEST=1 npm run e2e:ci`
3. **Commit → PR GitHub → 4 checks CI verts → Fusion → Synchronisation du Mac** :
   - Sauvegarde `pg_dump` dans `output/sauvegardes/base-avant-<sujet>-<date>.sql`
   - `git pull --ff-only origin main`
   - Arrêt propre de `node scripts/start.mjs` (vérifier `0` connexion active dans `pg_stat_activity`)
   - `npm run base:mettre-a-jour` *(2e sauvegarde auto + réinstallation + rechargement MD5 + archivage conservé sous `rjs_forecast_avant_<date>`, jamais supprimé)* puis `npm run base:verifier`
   - Relance détachée macOS de `node scripts/start.mjs` (`PPID 1`) + contrôles finaux HTTP (`/api/health`, `/`) et `psql` en `READ ONLY`.

### 6.3 Feuille de route priorisée des chantiers issus de cet audit

1. **P1 — Standardiser la séparation Connexion API / Headless vs Présentation (Axe 3, sans perdre l’autonomie par interface)** :
   - Extraire les **5 contrôleurs headless manquants** de MPV (`Quotidien`, `BudgetType`, `Postes`, `ObjectifsDates`, `CycleReglages`) pour qu’aucune page de présentation n’appelle plus `BpmApi` en direct (**13/13**).
   - Appliquer l’option retenue (§ 5.2) : soit **Option B** (partager uniquement le connecteur HTTP additif `BpmApi` + modèles DTO tout en gardant les présentations 100 % souveraines par interface), soit **Option A** (garder la copie complète `<id>/bpm/` mais la scinder formellement en `connexion/` figée vs `presentation/` spécialisable et épurer dans `mon-projet-de-vie/bpm/` les écrans devenus inutiles à MPV).
   - Déplacer `InscriptionApplication` hors de `astra/cadre.ts` vers `platform/` pour découpler les 5 applications autonomes (`sections/`) du nom de l’archive Astra.
2. **P2 — Réduire la latence SQL chaude d’un facteur ×3 supplémentaire (Axe 2)** :
   - Affiner `pages` des 13 lectures déclarées sur `'/api/bpm'` pour ne plus préparer 13 lots sur `/api/bpm/setup` ou `/api/bpm/cycle/clock` ;
   - Éviter le recalcul répété (jusqu’à 5× par requête) des mêmes `FUNC_*_entrees_communes` qui consomme aujourd’hui **66,4 % (`14,11 ms`)** du temps chaud.
3. **P3 — Réaligner la documentation du dépôt (Partie 5.3)** : mettre à jour `docs/ARCHITECTURE.md` (19 extensions, 649 paramètres, 36 métriques, 43 collections, `shared/api/contracts.d.mts`, `formula-sql.mjs`, §7.4 sans DDL au boot) et corriger les 2 compteurs mineurs (`39` lectures, `120+1` fonctions) dans le bilan.
4. **P4 — Préparation à la montée en charge (sur validation explicite)** : pré-calcul planifié des lots `PROC_CL_lot` / `PROC_MB_lot` / `PROC_MP_lot` en heures creuses, pagination par clé primaire dans `recharger.mjs` (remplacement d’`OFFSET`), et journalisation du mode `'enregistrer'` dans `PARAM_lancements`.
