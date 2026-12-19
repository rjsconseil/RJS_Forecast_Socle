# Étude d’architecture — de la base PostgreSQL aux présentations (BPM-Astra, Mon projet de vie)

> **Version 3.1 · 18 décembre 2026 · référence active**
> **État audité** : branche `main` au commit `1633a78` (PR #208 optimisations procédures/cache, PR #209/#210 cadre commun E9 et PRINCE2 dans MPV, PR #211/#212/#214 séparation connexion/composants, élagage MPV et connecteur partagé contrôlé en CI, PR #213 alignement documentaire et tests API multi-cœurs), base locale `rjs_forecast` installée par les scripts du dépôt (`version 8b194e79…e3e430e`, `aJour: true`, `486` empreintes préchauffées).
> **Méthode** : chaque chiffre de ce document vient d’un inventaire automatique du dépôt ou d’une requête en lecture seule
> (`BEGIN TRANSACTION READ ONLY … ROLLBACK`) sur la base, rejouable (annexe C). Les documents existants ont servi à
> comprendre le métier et l’histoire ; aucun n’est recopié.
> **Lecteurs** : Roosevelt, tout développeur et tout agent IA qui reprend une évolution du site.

## Historique des versions

| Version | Date | Statut | Fichier | Contenu |
|---|---|---|---|---|
| **3.1** | 2026-12-18 | Active | `docs/ETUDE-ARCHITECTURE-COMPLETE-BASE-A-PRESENTATION.md` | Mise à jour post-PR #208 (mémoïsation d’empreintes par famille `-37,1 %`, relecture brouillon ciblée, `enregistrerLot` groupé/dédupliqué, `base:preparer`, `base:nettoyer`, `PARAM_lancements` complet, préfixes BPM resserrés), post-PR #209/#210 (cadre commun `platform/cadre.ts`, `343` exports, PRINCE2 inscrit dans la palette MPV), post-PR #211 (`connexion.ts`/`composants.ts` et 6 contrôleurs MPV sans rendu) et clôture complète des écarts E1–E10. |
| 3.0 | 2026-12-18 | Archivée | `docs/archives/etude-architecture/ETUDE-ARCHITECTURE-COMPLETE-BASE-A-PRESENTATION-v3.0.md` | Refonte sur inventaires automatiques (état `81c2481`, PR #207) ; correction des erreurs de la 2.0 ; découverte des deux étages de cache ; matrice des dépendances des 27 procédures ; protocole de livraison aligné sur `CLAUDE.md` et la CI. |
| 2.0 | 2026-12-18 | Archivée | `docs/archives/etude-architecture/ETUDE-ARCHITECTURE-COMPLETE-BASE-A-PRESENTATION-v2.0.md` | Vision fonctionnelle étoffée, 6 chaînes verticales. Contenait des routes inexistantes, des noms d’objets faux et des règles contraires à `CLAUDE.md` (voir § 5.3). |
| 1.0 | 2026-12-18 | Archivée | `docs/archives/etude-architecture/ETUDE-ARCHITECTURE-COMPLETE-BASE-A-PRESENTATION-v1.0.md` | Première étude ascendante et descendante, premier banc de mesure. |

## Comment se servir de ce document

| Tu veux… | Va à |
|---|---|
| Comprendre ce que fait l’application et pourquoi elle est construite ainsi | [Partie 1](#partie-1--étude-générale) |
| Savoir ce que la bascule des calculs en base a apporté, et comment la base est installée et rechargée | [Partie 2](#partie-2--axe-1--les-calculs-en-base-et-linstallation-rejouée) |
| Comprendre le cœur (la base qui réplique les sections), les couches et le mécanisme des procédures à empreinte | [Partie 3](#partie-3--axe-2--les-couches-autour-de-la-base-et-les-procédures-à-empreinte) |
| Créer ou spécialiser une interface (Mon projet de vie, une future interface) sans toucher à la connexion à l’API | [Partie 4](#partie-4--axe-3--les-liens-entre-couches-en-partant-du-haut) |
| Corriger la documentation existante | [Partie 5](#partie-5--écarts-entre-la-documentation-et-le-code) |
| **Livrer une évolution** (code, objets SQL, données, scripts d’installation, tests, CI, PR, mise à jour du Mac) | [Partie 6](#partie-6--manuel-dévolution-et-protocole-de-livraison) |

## Sommaire

- [Partie 1 · Étude générale](#partie-1--étude-générale)
  - [1.1 Ce que fait l’application](#11-ce-que-fait-lapplication)
  - [1.2 Les couches en chiffres](#12-les-couches-en-chiffres)
  - [1.3 La base de données](#13-la-base-de-données)
  - [1.4 Le socle technique (niveau 0) et le dossier shared](#14-le-socle-technique-niveau-0-et-le-dossier-shared)
  - [1.5 Le noyau transverse (niveau 1)](#15-le-noyau-transverse-niveau-1)
  - [1.6 Les middlewares (niveau 2) et les extensions](#16-les-middlewares-niveau-2-et-les-extensions)
  - [1.7 Le module applicatif BPM (niveau 3)](#17-le-module-applicatif-bpm-niveau-3)
  - [1.8 La couche HTTP et le temps réel](#18-la-couche-http-et-le-temps-réel)
  - [1.9 Le site Angular](#19-le-site-angular)
  - [1.10 Six chaînes verticales de bout en bout](#110-six-chaînes-verticales-de-bout-en-bout)
  - [1.11 Gouvernance, tests et intégration continue](#111-gouvernance-tests-et-intégration-continue)
- [Partie 2 · Axe 1 — Les calculs en base et l’installation rejouée](#partie-2--axe-1--les-calculs-en-base-et-linstallation-rejouée)
- [Partie 3 · Axe 2 — Les couches autour de la base et les procédures à empreinte](#partie-3--axe-2--les-couches-autour-de-la-base-et-les-procédures-à-empreinte)
- [Partie 4 · Axe 3 — Les liens entre couches, en partant du haut](#partie-4--axe-3--les-liens-entre-couches-en-partant-du-haut)
- [Partie 5 · Écarts entre la documentation et le code](#partie-5--écarts-entre-la-documentation-et-le-code)
- [Partie 6 · Manuel d’évolution et protocole de livraison](#partie-6--manuel-dévolution-et-protocole-de-livraison)
- [Annexes](#annexes)

---

# Partie 1 · Étude générale

## 1.1 Ce que fait l’application

### Le projet de vie

RJS Forecast pilote la vie financière d’une personne comme un projet. Chaque utilisateur possède **un seul projet de vie**,
qui englobe tout le reste :

- un **projet racine** du noyau (`MP_core_projects`) ;
- un **budget de vie** (`MB_budgets`, rôle `life`), rythmé par un **cycle** calé sur un jour d’ancrage (souvent le jour du
  salaire) plutôt que sur le mois civil ;
- un **patrimoine** unique (`PT_patrimoines`), qui reçoit à chaque clôture le résultat signé du cycle ;
- une **composition BPM** (`CL_bpm_compositions`) qui relie les trois, et une **liaison de cycle** (`CL_cycle_links` :
  jour d’ancrage, date de début, plan de clôture).

Ces cinq objets naissent ensemble, dans une seule écriture, par la composition `initialUserBundle`
(`api/src/modules/bpm/extensions.mjs`), appelée à la création d’un utilisateur ou à l’inscription
(`api/src/modules/users/index.mjs`). Les **projets de la vie** (travaux, voyage, formation…) sont des projets du noyau
reliés à un budget de rôle `standard`, enfant du budget de vie ; ils sont découpés en **tâches** (`MP_tasks`, heures
prévues et passées).

### Les principes métier, tels que le code les applique

| Principe | Ce que vit l’utilisateur | Où le code l’impose |
|---|---|---|
| Rien n’est inventé | Un stock d’ouverture ou un objectif absent reste « à renseigner », jamais 0 €. Les suggestions de départ n’ont pas de montant. | Variables à `value: null` (`api/src/modules/bpm/variables.mjs`, `guarded()`), `setupProfile` (`api/src/modules/bpm/principal.mjs`). |
| Date réelle | Un flux compte dans le cycle où il est réellement réglé, jamais dans le futur. Une échéance réglée d’avance ne compte pas deux fois. | `realizedDateOf` → `FUTURE_REALIZATION` (`api/src/modules/budget/guards.mjs`) ; métriques `bpm.recuAvance`, `bpm.payeAvance`, `bpm.soldeAvecAvances`. |
| Réserver n’est pas dépenser | Une enveloppe, une part de tâche ou un dépassement accordé ne prélève rien. Seul un règlement validé touche le cycle ou le patrimoine. | Montants réservés dans la zone transverse `FN_` (`FN_envelopes`, `FN_envelope_overruns`, `FN_envelope_requests`) et `MP_tasks.allocatedShareCents` ; seules les lignes de `VIEW_MP_imputations` imputent. |
| Un seul accord par tâche | Pour changer le montant accordé à une tâche, on retire l’accord puis on en refait un. | `assertNoAccord` → `ONE_ACCORD_PER_TASK` (`api/src/modules/budget/funding-commands.mjs`). |
| Clôture irréversible | Le résultat d’un cycle rejoint le patrimoine une seule fois, à la clôture ; le bilan, les plafonds et l’épargne visée sont figés. | `finalizeClosing` (`api/src/modules/bpm/closing.mjs`) ; bilan figé relu tel quel par `12-bilans.sql`. |
| Calculs réglables et uniques | Chaque formule, seuil ou texte se règle dans Réglages, jamais dans un écran. | 104 formules (`PARAM_formules`), 496 réglages simples (`PARAM_reglages`), RJSF Texte Management. |
| Écrans simples, réglages techniques | Les pages des sections restent épurées ; la richesse se pilote dans Réglages (décision du 10/12/2026). | Mémoire Claude Code `interface-simple-reglages-techniques`. |

### Les cinq sections et ce qu’elles possèdent

Le site est découpé en **cinq sections** (`shared/sections.json`, `web/src/app/platform/sections.ts`, `docs/sections/`).
Une section **possède** ses données ; une interface **mélange** librement les sections dans ses écrans.

| Section | Préfixe | Ce qu’elle possède | Module serveur principal |
|---|---|---|---|
| Mes projets | `MP_`, `AA_MP_` | Projets du noyau, tâches, demandes de part, dépassements ; application autonome PRINCE2 | `core`, `budget` (financement), `applications` |
| Mon budget | `MB_` | Budgets (vie et projets), récurrences, postes, catégories, plafonds, objectif d’excédent | `budget` |
| Mon quotidien | `MQ_` | Opérations (prévues, réglées, annulées, reportées), préférences du calendrier | `budget` (opérations), `calendar` |
| Cycles | `CL_` | Compositions BPM, liaisons de cycle, périodes nommées, clôtures et bilans figés | `bpm` (espace `application.bpm`) |
| Patrimoine | `PT_` | Patrimoine, capitalisations, objectifs datés | `patrimoine` |

Deux familles techniques complètent : `SY_` (utilisateurs, identifiants, reçus de création) et `REG_` (réglages du site,
réglages par profil, droits, journal, clichés).

### Le cycle, la clôture, le patrimoine

- **Périodes** : clé `AAAA-MM` et identifiant lisible `MMMAA_NNNNN` (`api/src/modules/bpm/cycle-ids.mjs`, table
  `CL_cycles`). Le jour d’ancrage et la date de début se figent dès la première clôture.
- **Prévu, réglé, non réalisé** : une échéance prévue compte dans le « reste à payer / à recevoir » ; réglée, elle passe
  dans le reçu ou le dépensé de la période de sa date réelle ; tombée dans une période close sans règlement, elle devient
  « non réalisée » et sort du résultat (`FUNC_MB_lignes_prevues`, `FUNC_CL_vie_lignes`).
- **Natures de charges** : `indispensable` (poste listé dans le réglage `bpm.chargesIndispensables`), `courante`, ou
  `projet` (`FUNC_MB_lignes_reglees`, `12-bilans.sql`).
- **Plafonds par poste** : le premier plafond d’un poste est initialisé au revenu type mensuel (extension
  `recurringIncomeCents`) ; un poste en attente d’entrées va dans `pendingCapRefs` ; un plafond retiré par l’utilisateur
  est mémorisé dans `removedCapRefs` et n’est jamais recréé (`api/src/modules/budget/structure.mjs`). À la clôture, les
  plafonds sont copiés dans `CL_closures.capsCents` : un ancien cycle se relit avec ses plafonds de l’époque.
- **Clôture** : tant que la période court (`phase = 'running'`), la page « Clôture du cycle » est un suivi des points
  en quatre groupes (entrées, charges, flux des projets imputés au cycle, décisions de financement). Après le dernier jour
  (`phase = 'to_close'`), les points se figent (`CYCLE_IN_CLOSING`) et le cycle suivant attend
  (`CYCLE_AWAITING_CLOSURE`) ; un point non bloquant peut être reporté dans la fenêtre du réglage `seuil.report.cycles`
  (`FUNC_CL_cloture_cadre`, `FUNC_CL_cloture_points`). À 100 % et sans contrôle bloquant en échec
  (`api/src/modules/bpm/closing-checks.mjs`), `finalizeClosing` écrit en une fois la clôture, sa capitalisation, les
  échéances reportées et lève le verrou.
- **Trois chiffres du patrimoine** (`api/src/modules/bpm/metrics.mjs`) : point de départ du cycle
  (`bpm.patrimoineConstitue`), patrimoine à date (`bpm.patrimoineDisponible`, qui intègre les dépenses validées des
  projets financés par le patrimoine mais jamais le résultat du cycle en cours) et patrimoine après la clôture
  (`bpm.patrimoineFinPeriode`). Le stock d’ouverture et sa date sont des **champs figés** (`api/src/socle/champs-figes.mjs`,
  correction par la seule commande `corrigerChampFige`).

### Le financement des projets de la vie

1. **Enveloppe** (`allocateProjectBudget`) : montant, date d’attribution et source par défaut (`cycle` ou `patrimoine`).
   Dès qu’un règlement a servi l’enveloppe, la source par défaut se verrouille ; chaque mouvement peut toujours choisir
   la sienne.
2. **Parts des tâches** : une demande (`requestTaskBudget`) qui tient dans le plafond est accordée ; sinon, à la
   décision, elle passe en `awaiting-life` et crée une **demande de dépassement** du seul manque (`reason: 'ventilation'`),
   à décider par le budget de vie (une seule demande en attente par projet).
3. **Reste d’une tâche** (`FUNC_MP_financement_taches`, `10-financement.sql`) : selon le mode du projet, reste selon le
   temps restant (`time-left`, formule `projets.resteSelonLeTemps`, négatif si les heures dépassent) ou coût du temps passé
   (`time-spent`, `projets.coutDuTempsPasse`) ; la trésorerie de la tâche (part − payé) est suivie à part.
4. **Règlement** : date réelle, date d’imputation (jamais avant la date réelle, jamais dans le futur) et source. La garde
   `settlementGuard` relit `financementReglements` **pour l’état du brouillon** (voir § 3.4) : un règlement qui dépasse
   la part ou le plafond est refusé avec le montant manquant, sauf s’il est financé dans le même geste (`fund: true`).
5. **Facturation** des dépassements accordés à la fin du cycle (`billProjectOverruns`) ; **abandon** d’un projet :
   `FUNC_MP_financement_abandon` garde, du plus ancien au plus récent, les dépassements nécessaires au réglé, réduit le
   dernier et annule les suivants.

### Les applications autonomes et PRINCE2

Trois étages (`docs/sections/README.md`, `docs/APPLICATIONS.md`) : le **grand noyau** (`web/src/app/platform/grand-noyau.ts`),
les **fonctionnalités par section**, sans écran (`web/src/app/sections/<clé>/fonctionnalites/`), et les **applications
autonomes** (`web/src/app/sections/<clé>/application/`). La première est **Mes projets (PRINCE2)** : 7 thèmes,
7 processus, 29 produits de management (`web/src/app/sections/projets/fonctionnalites/prince2.ts`), et 18 collections en
base (9 catalogues `AA_MP_ref_*`, 9 tables d’instance), servies par le module générique `applications`
(commandes `aa.<app>.<collection>.create|update`, `aa.<app>.provision`) et 3 vues (`04-application-projets.sql`).

### Les moteurs transverses

- **Réglages** (`api/src/modules/administration/`, `web/src/app/reglages/`) : paramètres administrés avec droits par
  famille, journal, clichés restaurables et réglages par profil (`REG_*`).
- **Formules** : syntaxe lisible (`pourcentage(bpm.resultatPeriode, bpm.revenus)`), moteur partagé
  `shared/calc/formula.mjs`, traduction SQL `shared/calc/formula-sql.mjs`, exécutée par les procédures (§ 2.3).
- **RJSF Texte Management** : moteur pur `shared/rjsf-texte/moteur.mjs`, catalogues JSON sous
  `api/src/socle/rjsf-texte/`, phrases entières à trous typés, variantes par interface choisies par l’en-tête
  `x-interface` (`dansLInterface`, `api/src/socle/rjsf-texte/contenus.mjs`).
- **Calendrier** : moteur `api/src/modules/calendar/`, trois instances (`budgetPatrimoine`, `noyau`, `patrimoine`)
  déclarées par extension `calendarDefaults` ; source unique des dates d’évènements pour la météo et les échéances à
  traiter (`docs/calendar/INSTANCES.md`).
- **Météo** (`api/src/modules/bpm/meteo.mjs`) et **parcours du cycle** (`api/src/modules/bpm/parcours.mjs`) : cinq étapes
  (`preparer`, `vivre`, `projets`, `cloturer`, `patrimoine`) avec un état, une phrase et la prochaine étape, calculés côté
  serveur pour toutes les interfaces.

## 1.2 Les couches en chiffres

```mermaid
flowchart TB
  P["Présentations Angular<br/>Mon projet de vie (active) · BPM-Astra (archive) · applications autonomes"]
  H["Couche HTTP et temps réel<br/>198 routes (107 GET, 91 écritures) · SSE /api/changes"]
  B["N3 · module applicatif BPM<br/>36 métriques · 24 lectures · 12 commandes · 81 routes"]
  M["N2 · middlewares<br/>métier : budget, patrimoine · technique : cycle · transverses : calendar, navigation, applications"]
  C["N1 · noyau transverse core<br/>projets et tâches"]
  S["N0 · socle : Object Management, gestion des données, réglages, textes<br/>users · administration · object-management"]
  D[("PostgreSQL rjs_forecast<br/>109 tables · 24 vues · 124 fonctions · 34 procédures · 0 déclencheur")]
  P --> H --> B --> M --> C --> S --> D
  B --> C
  B --> S
  M --> S
```

| Couche | Emplacement | Mesures (inventaire du 18/12/2026) |
|---|---|---|
| Base | `base-de-donnees/` + base `rjs_forecast` | 20 fichiers SQL (6 031 lignes) ; 109 tables (43 collections + 12 `PARAM_` + 54 tables d’entrées et de résultats) ; 24 vues ; 124 fonctions (123 déclarées + `outils."FUNC_version_code"()` écrite par l’installateur) ; 34 procédures ; 0 déclencheur ; 177 index ; 22 garanties CHECK (toutes validées) ; 755 colonnes cataloguées ; 39 lectures nommées ; 238 objets catalogués dans `PARAM_objets_sql` |
| Code d’installation | `base-de-donnees/{schema,installation,scripts}/` | 1 460 lignes : `base-de-donnees/schema/declarations.mjs` 608, `base-de-donnees/installation/installer.mjs` 262, `base-de-donnees/installation/preparer.mjs` 142, `base-de-donnees/installation/recharger.mjs` 120, `base-de-donnees/installation/base-essai.mjs` 112, `base-de-donnees/scripts/base.mjs` 149, `base-de-donnees/schema/tables-de-base.mjs` 34, `base-de-donnees/installation/version.mjs` 33 (+ `deploy/preparer-nuit.sh`) |
| Contrats partagés | `shared/` | formules (`shared/calc/`), textes (`shared/rjsf-texte/`), sections, cibles sémantiques, contrat TypeScript `shared/api/contracts.d.mts` |
| Socle N0 | `api/src/socle/` | Object Management, gestion des données (`api/src/socle/data/`), paramètres, calculs, textes, authentification |
| Modules | `api/src/modules/` | 11 modules, 76 fichiers, 13 451 lignes ; 18 extensions (23 fournisseurs) ; 1 composition ; 23 variables ; 36 métriques |
| HTTP | `api/src/http.mjs` (520 lignes) | 198 routes, dont 188 de modules et 10 de la couche HTTP ; 39 écritures sous contrat exécutable |
| Site | `web/src/app/` | voir § 1.9 |
| Tests | `api/test/`, `web/src/`, `e2e/` | 92 fichiers de tests API ; 176 fichiers de tests Angular, dont 39 de l’archive exclus de l’exécution ; 4 parcours de bout en bout lancés en CI |

## 1.3 La base de données

### Tables par préfixe (base vivante)

| Préfixe | Tables | Détail |
|---|---:|---|
| `AA_` | 18 | `AA_MP_ref_*` (9 catalogues) et 9 tables d’instance PRINCE2 |
| `CL_` | 32 | 4 collections (`CL_bpm_compositions`, `CL_cycle_links`, `CL_cycles`, `CL_closures`) + 28 tables `CL_ent_*` / `CL_res_*` (14 procédures) |
| `FN_` | 12 | 4 collections (`FN_envelopes`, `FN_envelope_overruns`, `FN_envelope_requests`, `FN_envelope_returns`) + 8 tables d’entrées et de résultats (4 procédures, Technologie Financement F1–F5) |
| `MB_` | 16 | 4 collections (`MB_budgets`, `MB_recurrences`, `MB_cost_centers`, `MB_charge_categories`) + 12 tables d’entrées et de résultats (6 procédures) |
| `MP_` | 8 | 2 collections (`MP_core_projects`, `MP_tasks`) + 6 tables d’entrées et de résultats (3 procédures) |
| `MQ_` | 2 | `MQ_operations`, `MQ_calendar_preferences` |
| `PT_` | 3 | `PT_patrimoines`, `PT_capitalizations`, `PT_life_goals` |
| `REG_` | 5 | `REG_parameters`, `REG_profile_parameters`, `REG_settings_journal`, `REG_settings_rights`, `REG_settings_snapshots` |
| `SY_` | 3 | `SY_users`, `SY_credentials`, `SY_creation_requests` |
| `PARAM_` | 12 | `PARAM_store`, `PARAM_tables`, `PARAM_colonnes`, `PARAM_journal`, `PARAM_limites`, `PARAM_partitions`, `PARAM_objets_sql`, `PARAM_lectures`, `PARAM_formules`, `PARAM_reglages` (déclarées par `base-de-donnees/schema/tables-de-base.mjs`), `PARAM_empreintes`, `PARAM_lancements` (créées par `08-procedures.sql`) |
| **Total** | **111** | dont **45 collections** inscrites dans `PARAM_tables` |

Chaque table de collection a les colonnes techniques `id` (clé primaire), `user_id`, `revision`, `ord` et la liste des
nulls JSON, puis une colonne typée par champ métier (contrat de stockage : `docs/PASSATION-POSTGRESQL-COLONNES-METIER.md`).
Les collections de la section Cycles vivent dans l’espace `application.bpm`, les autres dans l’espace `socle`.

### Les vingt fichiers d’objets SQL

| Fichier | Lignes | Proc. | Fonct. | Vues | Tables | Rôle |
|---|---:|---:|---:|---:|---:|---|
| `00-filtres.sql` | 70 | | 15 | | | Prédicats standard (mouvement réglé, récurrence active, tâche terminée…) et `outils."FUNC_dans_periode"` |
| `00-regles.sql` | 54 | | 8 | | | Règles unitaires : date d’imputation, écart, référence de poste, source de financement, trésorerie |
| `01-relations.sql` | 106 | | | 7 | | Vues de jointure (`VIEW_MB_budgets`, `VIEW_MP_taches`, `VIEW_MQ_mouvements`…) |
| `02-calculs.sql` | 141 | | | 12 | | Vues de calcul (`VIEW_MP_imputations`, `VIEW_PT_patrimoine`, `VIEW_CL_bilans`…) |
| `03-lectures.sql` | 198 | | | | | 39 lectures nommées (27 `CALL`, 12 `SELECT`) ; non exécuté : lu par l’installateur vers `PARAM_lectures` |
| `04-application-projets.sql` | 23 | | | 3 | | Vues PRINCE2, installées seulement si les tables de l’application existent |
| `05-controles.sql` | 65 | | | 2 | | `VIEW_PARAM_garanties`, `VIEW_PARAM_orphelins` |
| `06-echeances.sql` | 65 | | 5 | | | Échéancier : occurrences des récurrences, fenêtre jusqu’à jour + 3 ans |
| `07-cycles.sql` | 56 | | 7 | | | Arithmétique des périodes (rang, début, fin, clé, identifiant) |
| `08-procedures.sql` | 312 | 6 | 9 | | 4 | Mécanisme commun, boîte à outils (`FUNC_entrees_famille`, `FUNC_jeton_memoisation`, `FUNC_figer_entrees`, `PROC_nettoyer_cache`), `PROC_CL_periodes`, `PROC_CL_lot` |
| `09-reglages.sql` | 102 | | 11 | | | Réglages typés et formules traduites en SQL |
| `10-financement-fn.sql` | 833 | 5 | 10 | | 8 | Financement transverse (`FN_`) : enveloppes, ventilations/jauges, abandon, règlements ; `PROC_FN_lot` |
| `11-budget.sql` | 399 | 3 | 5 | | 4 | Sommes par période, progression de l’excédent ; `PROC_MB_lot` |
| `12-bilans.sql` | 997 | 5 | 15 | | 10 | Lignes du registre et cinq facettes des bilans |
| `13-cloture.sql` | 622 | 3 | 9 | | 6 | Cadre, points, comptes et impacts de la clôture |
| `14-projet-de-vie.sql` | 879 | 5 | 13 | | 10 | Page projet de vie : cycle, natures, échéances à traiter, résultats, projets |
| `15-projets-finances.sql` | 370 | 2 | 5 | | 4 | Synthèse des projets de la vie, financement sur 12 cycles |
| `16-postes.sql` | 372 | 2 | 5 | | 4 | Postes, plafonds courants et figés, totaux |
| `17-perspectives.sql` | 307 | 2 | 5 | | 4 | `PROC_MB_impact`, `PROC_MB_perspectives` |
| `18-reglements-cycles.sql` | 124 | 2 | 2 | | 2 | `PROC_MP_reglements_cycles`, `PROC_MP_lot` |
| **Total** | **6 151** | **35** | **125** | **24** | **56** | + 1 index (`PARAM_lancements_procedure`) ; 242 objets catalogués dans `PARAM_objets_sql` (avec `outils."FUNC_version_code"()`) |

Les 35 procédures : **27 procédures de traitement** (14 `PROC_CL_*`, 4 `PROC_FN_*`, 6 `PROC_MB_*`, 3 `PROC_MP_*`), **4 lots de section**
(`PROC_CL_lot`, `PROC_FN_lot`, `PROC_MB_lot`, `PROC_MP_lot`) et **4 outils** (`outils."PROC_noter_entrees"`, `outils."PROC_noter_resultat"`,
`outils."PROC_journaliser"`, `outils."PROC_nettoyer_cache"`). Liste complète en annexe A.

### Contrôles d’intégrité en base

- **36 garanties CHECK**, posées `NOT VALID` puis validées par l’installateur ; une donnée rechargée qui viole une règle
  laisse sa garantie non validée, visible dans `VIEW_PARAM_garanties`, sans rien bloquer ni perdre. Aujourd’hui : 36/36 validées.
- **7 clés étrangères composites multi-tenant `DEFERRABLE`** (`FN_*` ↔ `FN_envelopes`, `MP_core_projects.envelopeId` → `FN_envelopes`).
- **Liens cassés** : `VIEW_PARAM_orphelins`, 0 aujourd’hui.
- **Typage strict** : une valeur qui ne tient pas dans le type de sa colonne fait refuser l’écriture (`VALIDATION`), une
  violation de garantie aussi (code `23514`), un conflit de concurrence devient `PERSISTENCE_CONFLICT`
  (`api/src/socle/data/engines/sgbd.mjs`).

## 1.4 Le socle technique (niveau 0) et le dossier shared

### La gestion des données (`api/src/socle/data/`)

- **Partitions par utilisateur** : une requête ne charge que la partition de son utilisateur et la partition système
  (`DataManager.within`, `api/src/socle/data/data-manager.mjs`). Les partitions vivent dans un cache LRU
  (`SOCLE_PARTITION_CACHE`) ; chaque partition a une révision (`PARAM_partitions`).
- **État immuable** : l’état publié n’est jamais modifié en place ; une écriture remplace puis gèle les partitions écrites.
- **Écritures en série par utilisateur** ; une partition modifiée entre-temps par une autre instance est relue et la
  transaction rejouée (jusqu’à 12 tentatives).
- **Un seul pilote PostgreSQL** : dans tout `api/src`, seul `api/src/socle/data/engines/sgbd.mjs` importe `pg`. Les
  lectures nommées passent par `api/src/socle/data/engines/pg-screens.mjs`, qui utilise le pool de ce moteur.
- **Vérification à l’ouverture** : le moteur refuse de démarrer si la base n’a pas été installée par les scripts du dépôt
  (version lue dans `PARAM_store`, clé `@installation`, comparée à `versionInstallation()`), et refuse toute collection
  sans table.

### Object Management (`api/src/socle/object-management/object-manager.mjs`)

Toute écriture métier passe par `om.command(action, ctx, input, fn, { creation })` :

1. **Idempotence** des créations : `requestKey` obligatoire dans le corps de la requête (8 à 200 caractères) ; même clé
   et même contenu renvoient le même résultat (`replayed: true`) ; même clé et autre contenu donnent
   `IDEMPOTENCY_CONFLICT`. Les reçus vivent dans `SY_creation_requests` (purge après 30 jours).
2. **Propriété et concurrence** : `om.owned` (l’objet appartient à l’utilisateur) et `om.checkRevision`
   (`expectedRevision` du corps de la requête).
3. **Brouillon** : la commande travaille sur une copie paresseuse de la vue ; `tx.unchanged` évite une écriture inutile.
4. **Journal** : chaque commande est ajoutée au journal (`PARAM_journal`), avec provenance (`command`, `requestKey`, `at`).
5. **Audit** des seuls objets modifiés, puis écriture par `DataManager.mutate` (§ 3.4 pour les lectures sur brouillon).

### Réglages, formules, textes

`api/src/socle/parameters.mjs`, `api/src/socle/calc/` (moteur de métriques et `calculs-serveur.mjs`),
`api/src/socle/rjsf-texte/`. À l’ouverture, le site **réécrit** (sans DDL) les traductions SQL d’origine des formules
dans `PARAM_formules` et les valeurs d’origine des réglages simples dans `PARAM_reglages` (`api/src/socle/index.mjs`) ;
une formule réglée s’enregistre avec sa traduction SQL dans la même transaction.

### Le dossier `shared/`

Contrats neutres partagés par l’API et le site, sans import de `web` vers `api` (décision DEC-02) : `shared/calc/formula.mjs`,
`shared/calc/formula-sql.mjs`, `shared/rjsf-texte/moteur.mjs`, `shared/sections.json`, `shared/targets.mjs` (cibles
sémantiques, DEC-03), `shared/api/contracts.d.mts`.

## 1.5 Le noyau transverse (niveau 1)

Le module `core` (4 fichiers, 540 lignes) ne connaît que deux natures : `coreProject` (collection `coreProjects`, table
`MP_core_projects`) et `task` (`MP_tasks`). Il ignore budgets, cycles et patrimoine. Les niveaux supérieurs l’enrichissent
par extensions sans qu’il les connaisse :

- `coreProjectContext` (fournie par `budget`, `patrimoine`, `bpm`) : enrichissement et parcours d’un projet ;
- `taskContext` (`bpm`) : qualification d’une tâche ;
- `taskMoveGuard` (`budget`) : refus de déplacer une tâche qui porte des données financières ;
- `onTaskStatusChange` (`budget`) : effets d’un changement d’état (retour au budget de vie quand une tâche passe à `done`) ;
- `onCoreProjectChange` (`budget`) : synchronisation du nom du budget.

Commandes : `createCoreProject`, `updateCoreProject`, `createTask`, et cinq mutations de tâche passées par
`mutateTask` (`updateTask`, `changeTaskStatus`, `setTaskTime`, `attachTask`, `detachTask`). Lectures : `projects`, `tasks`.

## 1.6 Les middlewares (niveau 2) et les extensions

| Module | Rôle | Dépend de | Natures | Lectures | Variables | Commandes |
|---|---|---|---:|---:|---:|---|
| `cycle` | technique | — | 0 | 0 | 0 | aucune : arithmétique des périodes, politique de cycle |
| `budget` | métier | users, core, cycle | 7 | 11 | 13 | 27 : opérations, récurrences, plafonds, postes, catégories, tout le financement |
| `patrimoine` | métier | users, core, cycle | 3 | 2 | 3 | 4 : `updatePatrimoine`, `createGoal`, `updateGoal`, `removeGoal` |
| `calendar` | transverse | users | 1 | 0 | 0 | `saveCalendarPreferences`, `saveCalendarFormats` |
| `navigation` | transverse | — | 0 | 0 | 0 | `configureNavigation` |
| `applications` | transverse | users, core | 18 | 0 | 0 | `aa.<app>.<collection>.create`, `.update`, `aa.<app>.provision` |

Règles contrôlées par `Registry.register` : un module ne dépend que de niveaux inférieurs ou égaux ; deux middlewares
métier ne dépendent jamais l’un de l’autre (ils se parlent par extension) ; le middleware technique ne sert que les
middlewares métier. Chaque module expose une façade (`api.mjs`) et déclare ce qu’il lit (`reads`).

### Les 18 extensions et leurs 23 fournisseurs

Une couche basse qui a besoin d’une couche haute appelle `socle.registry.extensions(nom)` ; elle ne l’importe jamais.

| Extension | Consommée par | Fournie par | Rôle |
|---|---|---|---|
| `coreProjectContext` | core | budget, patrimoine, bpm | Enrichit un projet du noyau |
| `taskContext` | core | bpm | Qualifie une tâche |
| `taskMoveGuard` | core | budget | Refuse un déplacement de tâche financée |
| `onTaskStatusChange` | core | budget | Effets d’un changement d’état de tâche |
| `onCoreProjectChange` | core | budget | Synchronise le nom du budget standard |
| `operationGuard` | budget | budget, bpm | Bloque une écriture sur projet abandonné, période close, cycle en clôture |
| `recurrenceGuard` | budget | bpm | Bloque une récurrence qui touche un cycle verrouillé |
| `settlementGuard` | budget | budget | Contrôle part et plafond au règlement |
| `fundingPeriod` | budget | bpm | Période du cycle d’une date (datation des dépassements) |
| `recurringIncomeCents` | budget | bpm | Revenu type mensuel pour initialiser les plafonds |
| `rootHolders` | budget | patrimoine | Objets qui tiennent un projet du noyau pour racine |
| `lifeAnchor` | patrimoine | budget | Budget de vie, sans dépendance patrimoine → budget |
| `champsFiges` | socle (`api/src/socle/champs-figes.mjs`) | patrimoine | Stock d’ouverture et sa date figés |
| `calendarDefaults` | calendar | core, patrimoine, bpm | Configurations livrées des trois calendriers |
| `calendarSources` | calendar | bpm | Natures virtuelles du calendrier (règlements, tâches, rendez-vous) |
| `metricContext` | administration | bpm | Contexte de calcul des métriques |
| `compteDuUser` | administration | users | Rôle et libellé d’un compte |
| `userSummary` | users | bpm | Résumé utilisateur enrichi (composition, état du cycle) |

**Composition** : `initialUserBundle` (fournie par `bpm`, appelée par `users`).

## 1.7 Le module applicatif BPM (niveau 3)

`api/src/modules/bpm/` : 33 fichiers, 6 345 lignes ; dépend de users, core, budget, patrimoine, calendar ; possède
4 natures (`bpmComposition`, `cycleLink`, `cyclePeriod`, `closure`) ; déclare **24 lectures**, **7 variables**, les
**36 métriques**, **10 extensions** et la composition ; expose **81 routes** (41 % de l’API).

**Commandes (12)** : `setupProject` (assistant de départ en une écriture rejouable), `prepareComposition`,
`configureCycle`, `openCycles`, `closePeriod`, `closingDecision`, `finalizeClosing`, `updateVision`,
`createLifeProject`, `createBpmProject`, `createBpmTask`, `adoptProject`.

**Les 36 métriques** (`api/src/modules/bpm/metrics.mjs`), toutes évaluées par le moteur de formules sur les 23 variables :

| Groupe | Nombre | Métriques |
|---|---:|---|
| Période | 12 | `bpm.revenus`, `bpm.charges`, `bpm.revenusProjets`, `bpm.chargesProjets`, `bpm.resultatPeriode`, `bpm.resteARecevoir`, `bpm.resteAPayer`, `bpm.soldeAttendu`, `bpm.recuAvance`, `bpm.payeAvance`, `bpm.soldeAvecAvances`, `bpm.tauxEpargne` |
| Budget initial | 9 | `bpm.revenusPrevus`, `bpm.chargesPrevues`, `bpm.resultatPrevu`, `bpm.ecartResultat`, `bpm.engageBudgetVie`, `bpm.resteBudgetVie`, `bpm.nonEngageBudgetVie`, `bpm.chargesHorsParts`, `bpm.consommationCharges` |
| Budget récurrent | 3 | `bpm.entreesType`, `bpm.chargesType`, `bpm.soldeType` |
| Plafonds | 2 | `bpm.plafondsTotal`, `bpm.plafondsEngage` |
| Projets de la vie | 4 | `bpm.enveloppes`, `bpm.partsAccordees`, `bpm.aRepartir`, `bpm.regleEnveloppes` |
| Patrimoine | 6 | `bpm.patrimoineConstitue`, `bpm.patrimoineDisponible`, `bpm.patrimoineFinPeriode`, `bpm.prelevementsProjets`, `bpm.progressionObjectif`, `bpm.resteObjectif` |

**Les 23 variables** : 13 de `budget` (`budget.revenusRealises`, `budget.chargesRealisees`, `budget.revenusPrevus`,
`budget.chargesPrevues`, `budget.resteARecevoir`, `budget.resteAPayer`, `budget.revenusAnticipes`,
`budget.chargesAnticipees`, `projets.chargesReglees`, `projets.revenusRegles`, `projets.prelevementsCumules`,
`projets.prelevementsPatrimoine`, `projets.prelevementsAvant`), 3 de `patrimoine` (`patrimoine.stockOuverture`,
`patrimoine.resultatsCapitalises`, `patrimoine.objectif`), 7 de `bpm` (`budget.entreesMensuelles`,
`budget.chargesMensuelles`, `plafonds.total`, `plafonds.engage`, `projets.enveloppes`, `projets.partsAccordees`,
`projets.regleEnveloppes`). Chaque variable relit une lecture nommée ; elle ne recalcule rien.

**Les grandes lectures composées** : `lifeManagement` (`api/src/modules/bpm/life.mjs`, six volets de la page projet de
vie), parcours, météo, clôture, bilans, projets, perspectives. Elles assemblent des lignes déjà calculées par la base, des
métriques et des phrases RJSF ; elles ne font **aucune somme** sur les données (contrôle `controle:calculs-js`).

## 1.8 La couche HTTP et le temps réel

- **198 routes** (`api/test/contrat/routes-api.json`) : users 4, administration 43, object-management 11, core 12,
  cycle 1, calendar 6, navigation 3, budget 17, patrimoine 2, bpm 81, applications 8, couche HTTP 10. **107 GET**,
  **91 écritures**, dont **39** sous contrat exécutable (`api/test/contrat/ecritures-api.json`, plancher 35).
- **Contexte de requête** (`api/src/http.mjs`) : `socle.store.within(userId, handler, { screens: chemin du GET })` ; les
  routes publiques passent par `withinSystem` (partition système seule).
- **En-têtes lus** : `x-user-id` (profil, mode d’authentification `local`), `x-interface` (variante des textes),
  `x-client-id` (évite le double rechargement de l’onglet qui a écrit). La clé d’idempotence et la révision attendue
  voyagent dans le **corps** (`requestKey`, `expectedRevision`).
- **Sécurité** : contrôle `Host` et `Origin`, cookie de session signé en mode `required`, chemins d’administration
  (`/api/admin`, `/api/om`, `/api/_recette`), droits par famille de réglages, limitation des tentatives de connexion
  (registre `SEC-01` à `SEC-07`, `docs/REGISTRE-DECISIONS-ARCHITECTURE.md`).
- **Temps réel** : `GET /api/changes` (Server-Sent Events). Après chaque écriture, `announce()` publie la nouvelle
  révision aux onglets de l’utilisateur et aux autres instances (`pg_notify` / `LISTEN` dans `sgbd.mjs`). Plafonds
  `SOCLE_MAX_SSE` (1 000) et `SOCLE_MAX_SSE_PER_USER` (10) ; une session révoquée ferme ses flux.

## 1.9 Le site Angular

Angular 22, composants autonomes, signaux, sans zone, tests Vitest. Volumes hors tests (fichiers `.ts`, `.html`, `.scss`) :

| Dossier | Fichiers | Lignes | Rôle |
|---|---:|---:|---|
| `mon-projet-de-vie/` | 216 | 31 393 | Interface active : sa copie de `bpm/` (177 fichiers) + 39 fichiers propres |
| `bpm/` | 177 | 28 501 | Archive BPM-Astra : connexion à l’API, écrans, contrat d’interface (plus testée) |
| `astra/` | 14 | 1 510 | Cadre et parties de BPM-Astra (archive) |
| `calendar/` | 49 | 9 430 | Calendrier réutilisable |
| `reglages/` | 36 | 6 578 | Section Réglages (18 pages chargées à la demande) |
| `presentation/` | 28 | 5 135 | Styles partagés |
| `plan/` | 20 | 4 025 | Plan du site, espaces de travail |
| `core/` | 24 | 3 954 | Client `Api`, session, `DataChanges`, formats, textes |
| `navigation/` | 19 | 3 255 | Navigation system |
| `shared/` | 19 | 3 169 | Composants partagés |
| `sections/` | 38 | 2 317 | Applications autonomes et fonctionnalités par section |
| `admin/` | 7 | 1 799 | Administration |
| `middleware/`, `projects/`, `tasks/`, `object-management/`, `home/`, `platform/` | 28 | 5 138 | Interfaces de test du socle, contrats d’application |

Règles des fronts (`docs/ARCHITECTURE.md` § 9) : **l’API ne fait qu’ajouter** ; **l’archive n’est plus testée** (les
tests excluent `bpm/**/*.spec.ts` et `astra/*.spec.ts`, l’e2e ne lance plus `astra.e2e` ni `bpm-navigation.e2e`) ;
**chaque copie note son origine** (`origine: { interface: 'bpm-astra', commit: '4780bd1983d2' }` dans
`web/src/app/mon-projet-de-vie/mpv.application.ts`). Détail en partie 4.

## 1.10 Six chaînes verticales de bout en bout

Les routes citées sont celles du contrat ; les mécanismes sont ceux du code.

### Chaîne 1 · Inscription et naissance du projet de vie

`POST /api/auth/register` (avec `requestKey`) → `users.register` → `om.command('register', …, { creation: true })` →
composition `initialUserBundle` : utilisateur, identifiants, projet racine, budget de vie, patrimoine (stock inconnu),
composition BPM, liaison de cycle, dans **une seule écriture** → `COMMIT` → lots relus pour le nouvel utilisateur.
En mode `required`, `POST /api/users` est refusé : la création passe par l’inscription (`api/src/http.mjs`).

### Chaîne 2 · Saisie d’une dépense de tâche au-delà de sa part

1. L’écran peut demander un aperçu : `POST /api/bpm/operations/preview` → `DataManager.apercu` → la commande s’exécute sur
   un brouillon, la base calcule les lots de l’état simulé dans une écriture **annulée** (`ROLLBACK`) : rien n’est
   enregistré.
2. `POST /api/bpm/operations` → `createOperation` (`api/src/modules/budget/operations.mjs`) : contrôles de dates, garde
   `operationGuard` (période close, cycle en clôture), écriture de l’opération dans le brouillon.
3. La garde `settlementGuard` lit `financementReglements` sur le brouillon **modifié** : la passe s’arrête, la base écrit
   les changements, calcule le lot dans la même transaction puis l’annule (`#apercuDe`), et la commande est **rejouée**
   avec ce lot, mêmes identifiants (`api/src/socle/data/rejeu-ids.mjs`).
4. Dépassement sans financement : refus `OVERRUN_AUTHORIZATION_REQUIRED` avec le montant ; rien n’est écrit. Avec
   `fund: true` : la part et le dépassement nécessaires sont accordés dans la même écriture.
5. Écriture : `sgbd.commit` insère les changements, **relit les 39 lots** du profil dans la même transaction, valide,
   puis annonce le changement (SSE, `pg_notify`) ; les procédures qui ont recalculé enregistrent leur résultat en
   arrière-plan.

### Chaîne 3 · Ouverture de « Mon quotidien »

`GET /api/bpm/life-management` avec `x-interface: mon-projet-de-vie` → `within(userId, …, { screens: '/api/bpm/life-management' })`
→ préparation des lots déclarés pour cette adresse (26) **s’ils ne sont pas déjà attachés à la vue** (§ 3.4) → pour une
procédure : empreinte des entrées, résultat enregistré servi (`reutilise`) ou calcul direct (`recalcule`) →
`lifeManagement` assemble six volets, métriques, parcours et phrases → l’écran `mpv-quotidien.page.ts` affiche sans calcul
(les ponts `mpvPonts` relisent la même réponse).

### Chaîne 4 · Clôture du cycle

`GET /api/bpm/closing` (lots `cloturePoints`, `cloture`, `clotureImpacts`) → l’utilisateur décide les points
(`POST /api/bpm/closing/decisions`) → `POST /api/bpm/closing/finalize` → `finalizeClosing` refuse sous 100 % ou avec un
contrôle bloquant en échec, puis écrit en une fois : clôture (bilan, plafonds et épargne visée figés, actions et contrôles
du cycle), capitalisation du résultat signé, échéances reportées au premier jour de leur cycle, plan de clôture vidé.
Au calcul suivant, `FUNC_CL_cloture_cadre` passe en `running` et les bilans relisent le bilan figé.

### Chaîne 5 · Changement d’une formule dans Réglages

`PUT /api/admin/parameters/:key` → `setParameter` (`api/src/modules/administration/`) → la formule est validée,
traduite en SQL (`shared/calc/formula-sql.mjs`) et écrite dans `PARAM_formules` **dans la même transaction**. Les vues
dont les paramètres ont changé sont marquées périmées (`reprendreLots(…, { perimes })`) : au prochain accès, leurs lots
sont relus. Chaque procédure qui consomme cette formule voit son empreinte changer (la traduction SQL fait partie des
entrées) et recalcule ; les autres servent leur résultat enregistré.

### Chaîne 6 · Demande de part, dépassement, abandon

`POST /api/bpm/project-budgets/:id/requests/:taskId` (`requestTaskBudget`) → `POST /api/bpm/task-budget-requests/:id/decision`
(`decideTaskBudget`) : si `requestOverCeilingCents` (lu dans `financementTaches`) est positif, la demande passe en
`awaiting-life` et crée la demande de dépassement → `POST /api/bpm/overruns/:id/decision` (`decideProjectOverrun`,
facturation datée par `fundingPeriod`) → `POST /api/bpm/overruns/bill` → éventuellement
`POST /api/bpm/project-budgets/:id/abandon` (`abandonProject`, plan d’abandon de `financementAbandon`).

## 1.11 Gouvernance, tests et intégration continue

### La CI (`.github/workflows/ci.yml`) : quatre contrôles obligatoires sur `main`

| Job | Contenu |
|---|---|
| **Mode de la PR** | `scripts/mode-pr.mjs` : une PR est **socle** ou **application**, jamais les deux (étiquette `transition-socle` pour l’exception) |
| **API** | PostgreSQL 16 ; **installation complète d’une base vide** (`base:installer` puis `base:verifier`) ; tests API avec couverture ; `api:check` ; contrat (`npm run contrat`) ; contrôles `calculs`, `calculs-js`, `acces`, `procedures`, `vocabulaire`, `formats`, `couleurs`, `listes`, `noms`, `pilotage`, `seuils`, `textes`, `carte` ; audit et extraction des styles ; quatre jeux d’essai (`seeds:check`) |
| **Site** | lint, tests Vitest avec plancher de couverture, build de production, artefact (site + manifeste) |
| **Interface** | site construit servi comme en production (`SOCLE_USE_MANIFEST=1`), Chromium : `e2e:auth` puis `e2e:ci` (navigation system, Mon projet de vie, projets de la vie de mai à novembre) |

`main` est protégée : les quatre contrôles sont exigés, la branche doit être à jour avec `main`, la règle vaut aussi pour
les administrateurs (mémoire `dossiers-de-travail`).

### Garde-fous qui ne peuvent que baisser

`controle:calculs-js` (calculs métier en JavaScript par famille, objectif 0), `controle:procedures` (calcul en base hors
procédure, noms, aucune DDL dans `api/`), `controle:acces` (accès aux données hors `om` et `socle.lecture`),
`controle:calculs` (chiffre calculé à l’écran hors registre), et les contrôles de présentation (formats, couleurs,
listes, noms, seuils, textes).

### Tests

- **API** : 92 fichiers `api/test/*.test.mjs` ; chacun ouvre une **base d’essai jetable** (un schéma `essai_…` dans
  `SOCLE_PG_URL_ESSAIS`) installée par les mêmes scripts (`base-de-donnees/installation/base-essai.mjs`).
- **Site** : 176 fichiers de tests, dont 39 de l’archive exclus (`web/angular.json`) : **137 exécutés**.
- **Bout en bout** : `e2e/auth-required.e2e.mjs`, `e2e/navigation-system.e2e.mjs`, `e2e/mon-projet-de-vie.e2e.mjs`,
  `e2e/projets.e2e.mjs`, lancés par `scripts/e2e-ci.mjs` sur une base d’essai avec une API de recette.

### Dossiers de travail (mémoire Claude Code `dossiers-de-travail`)

| Dossier | Branche | Usage |
|---|---|---|
| `~/Developer/RJS_Forecast_Socle` | `main` | **Site réel** (`api/data/site.env` pointe sur `rjs_forecast`) : uniquement `git pull`, mise à jour de la base et relance. **Aucun test, e2e ni jeu d’essai** (incident du 28/11/2026 : base réelle remise à zéro). |
| `~/Developer/RJS_Forecast_Travail/socle` | `socle/travail` | Développement en mode socle |
| `~/Developer/RJS_Forecast_Travail/app-<clé>` | `app/<clé>/travail` | Développement d’une application autonome (`npm run app -- <clé>` sur les ports 3510 / 4500) |

Les dossiers de travail sont aujourd’hui au commit `4780bd1`, en retard sur `main` : chaque PR démarre par
`git switch -c <branche> origin/main`.

---

# Partie 2 · Axe 1 — Les calculs en base et l’installation rejouée

## 2.1 Ce qui a été fait (PR #180 à #207, 16 → 18 décembre 2026)

Le programme « zéro calcul métier en JavaScript » a été mené par Claude Code en mode socle, une PR par famille :

| Étape | PR | Résultat |
|---|---|---|
| Revue du modèle | #180 → #185 | Lectures nommées (`socle.lecture`, seul standard d’accès aux données calculées), règles en SQL, index, garanties CHECK, vrais types, fin de `data_obsolete` |
| Traitements en base | #186 → #189 | Filtres standard, échéancier et cycles en SQL, **mécanisme commun des procédures** |
| Domaine technique | #190 | Tables `PARAM_` |
| PostgreSQL seul | #191 | Moteur SQLite retiré (ancienne base archivée) |
| Calculs relus en base | #192 | Plus de jumeaux JavaScript : lots relus avant le `COMMIT`, aperçus par écriture annulée |
| **Installation à part** | #193 | Dossier `base-de-donnees/` ; le site ne fait **aucune DDL** ; noms par sorte puis section |
| Garde-fou | #194 | `controle:calculs-js` |
| Réglages | #195 | Formules traduites en SQL (`FUNC_formule_appliquee`, environ 250 fois plus rapide qu’un appel par ligne), réglages typés lus en base |
| Familles | #197 → #207 | Financement (`10`), budget (`11`), bilans (`12`), clôture (`13`), patrimoine, BPM 7a → 7f (`14` à `18`) |

Pour chaque PR : repérer les calculs avec le garde-fou ; écrire la `FUNC_<SEC>_…` (le calcul, une requête) et sa
`PROC_<SEC>_…` ; l’ajouter au lot de la section et déclarer la lecture ; faire lire le résultat au JavaScript et abaisser
le plafond ; **relevés** sur la copie de la base et sur un foyer d’essai à deux dates simulées (18/12/2026 et
05/01/2027), valeur par valeur — **0 écart à chaque PR** — puis `EXPLAIN ANALYZE` ; non-régression, fusion, mise à jour du
Mac.

| Famille | Calculs JS sur les données le 17/12 | Après la PR #207 |
|---|---:|---:|
| Budget | 16 | 0 |
| Financement | 14 | 0 |
| Cycle | 19 | 1 (horizon de la météo, gardé avec l’accord de Roosevelt) |
| Patrimoine | 4 | 0 |
| Réglages | 7 | 0 |
| BPM | 49 | 0 |
| Calendrier | 4 | hors programme (module d’affichage, décision du 18/12) |
| **Total** | **113** | **1** |
| Contrôles de type (`isNumber`…) | 70 | 0 (le type est forcé par le SQL) |

**Ce qui reste en JavaScript** : la fonction `horizon(days)` de `api/src/modules/bpm/meteo.mjs`, qui additionne les
évènements déjà filtrés par le calendrier en passant par les agrégats réglables `budget.entreesAttendues` et
`budget.sortiesAttendues` ; 94 fonctions pures (dates, conversions, arrondis, totaux de listes déjà renvoyées par la base,
qui doivent suivre les filtres de l’écran) ; 72 fonctions techniques (validation, formats, routes).

## 2.2 Ce que la bascule a apporté

1. **Une seule vérité pour toutes les interfaces.** BPM-Astra, Mon projet de vie, les variables des métriques, les gardes
   des commandes et les tests lisent les mêmes lignes, calculées par les mêmes fonctions. Le dépensé d’un bilan, d’un
   poste et de la page projet de vie vient des mêmes `FUNC_MB_lignes_reglees` et `VIEW_MP_imputations` : il ne peut plus
   diverger d’un écran à l’autre.
2. **Des formules réglables exécutées dans le SQL.** Une procédure insère la traduction SQL de la formule en vigueur
   (`outils."FUNC_formule_appliquee"`, `outils."FUNC_formule_arrondie"`) dans sa requête et l’exécute une fois sur
   toutes ses lignes (`EXECUTE format(…)`). Changer une formule dans Réglages change le calcul en base, sans livraison.
   Un test de concordance compare JavaScript et SQL sur toutes les formules (`docs/PROCEDURES.md`).
3. **Des gardes qui voient l’état après écriture, sans le valider.** Une commande qui lit un chiffre sur son brouillon
   modifié obtient le chiffre calculé par la base pour cet état, par une écriture annulée (§ 3.4). Aucun simulateur
   JavaScript ne duplique la logique.
4. **Des types forcés à la source.** 70 contrôles de type ont disparu : le pilote ne laisse passer que des entiers exacts,
   des décimaux arrondis par la base, du texte, des listes de textes, des booléens, des jours et des horodatages
   (`typedRows`, `api/src/socle/data/engines/pg-screens.mjs`), et refuse une clé absente ou dupliquée.
5. **Des calculs vérifiables hors du site.** Chaque procédure s’appelle depuis DBeaver
   (`CALL "PROC_CL_periodes"('usr_…', current_date, 'total', NULL, NULL, NULL); FETCH ALL …`) ; ses entrées, son résultat
   et ses lancements sont dans des tables.
6. **Une performance pilotable avec les outils de PostgreSQL.** Exemple : `FUNC_MB_sommes_periodes` porte `SET jit = off`
   parce que l’estimation par défaut de l’échéancier déclenchait la compilation JIT (environ 100 ms de compilation pour
   10 ms de calcul, relevé `EXPLAIN ANALYZE` cité dans `11-budget.sql`).
7. **Un socle prêt pour plusieurs instances.** Les résultats enregistrés en base sont partagés par toutes les instances
   de l’API et survivent aux redémarrages (§ 3.6).

## 2.3 Ce que la bascule coûte (à garder en tête)

| Coût | Constat | Parade en place ou à prévoir |
|---|---|---|
| SQL dynamique | Les procédures assemblent leur requête avec `format()` et des traductions de formules | Traductions produites par un compilateur à liste blanche (`shared/calc/formula-sql.mjs`), jamais de texte saisi brut ; longueur et profondeur des formules bornées |
| Volume SQL | 5 863 lignes, fonctions de plusieurs centaines de lignes (`12-bilans.sql` : 993) | Un bloc de commentaire fonctionnel au-dessus de chaque requête (`CLAUDE.md`), relevés à chaque PR |
| Calcul en double sur un résultat absent | En mode `total`, un résultat périmé est calculé pour l’écran, puis recalculé en mode `enregistrer` en arrière-plan | Accepté (l’écran n’attend pas l’enregistrement) ; voir § 3.8 |
| Lectures à chaque écriture | Une commande peut relire plusieurs fois les lots de son profil (§ 3.4) | Cache par empreinte en base (§ 3.5) |
| Dépendance forte à PostgreSQL | Les règles vivent en PL/pgSQL | Choix assumé (« PostgreSQL est le seul moteur », `CLAUDE.md`) |

## 2.4 L’installation : une base neuve, en une transaction

L’installateur (`base-de-donnees/installation/installer.mjs`) refuse une base non vide et fait tout en **une seule
transaction** (tout ou rien) :

1. les tables techniques `PARAM_` (`base-de-donnees/schema/tables-de-base.mjs`) ;
2. une table par collection, avec ses colonnes typées, ses index, son inscription dans `PARAM_tables` et `PARAM_colonnes`,
   et un commentaire par colonne qui donne le nom du champ métier (`base-de-donnees/schema/declarations.mjs`) ;
3. **(mise à jour seulement)** le rechargement des données de l’ancienne base (`base-de-donnees/installation/recharger.mjs`) ;
4. les garanties CHECK, posées `NOT VALID` puis validées sur les données présentes ;
5. les objets SQL, dans l’ordre de la liste `FICHIERS` (`00-filtres` … `18-reglements-cycles`, puis `04-application-projets`
   si les tables de l’application existent), sous un verrou consultatif car le schéma `outils` est commun ; le catalogue
   des objets (`PARAM_objets_sql`) et des lectures nommées (`PARAM_lectures`, lu dans `03-lectures.sql`) ;
6. la **version de l’installation** : empreinte SHA-256 de tous les fichiers `.sql` et `.mjs` de
   `base-de-donnees/{objets,schema,installation}` (`base-de-donnees/installation/version.mjs`), écrite dans `PARAM_store` (clé
   `@installation`) et dans `outils."FUNC_version_code"()`.

Conséquences :

- **Le site refuse une base installée par d’autres scripts** (comparaison de version à l’ouverture, `sgbd.mjs`).
  Modifier un seul fichier d’installation oblige donc à réinstaller la base.
- **Une modification du code SQL invalide tous les résultats enregistrés** : la version entre dans chaque empreinte.
- `PARAM_formules` et `PARAM_reglages` ne sont pas rechargés : le site les réécrit à l’ouverture (§ 1.4).

## 2.5 La mise à jour d’une base existante : réinstaller puis recharger

`npm run base:mettre-a-jour` (`base-de-donnees/scripts/base.mjs`) :

1. **refuse** s’il existe une autre connexion à la base : **le site doit être arrêté** ;
2. sauvegarde la base (`pg_dump`, `base-de-donnees/sauvegardes/<base>-avant-mise-a-jour-<date>.sql`, hors Git) ;
3. crée `<base>_neuve` et l’installe avec les scripts à jour en y rechargeant, **dans la même transaction**, chaque table
   de collection, `PARAM_partitions`, `PARAM_journal` et `PARAM_store` (sauf la version). Règles du rechargement :
   - une colonne qui disparaît et porte une valeur **arrête tout** ; un champ rangé dans une autre colonne aussi ;
   - chaque table est comparée après la copie (nombre de lignes et empreinte md5 de toutes les valeurs) ;
   - les compteurs repartent après la plus grande valeur reprise ;
   - ne sont pas repris : les catalogues de l’installateur, `PARAM_empreintes`, `PARAM_lancements`, `PARAM_limites`,
     `PARAM_formules`, `PARAM_reglages` et toutes les tables `<SEC>_ent_*` / `<SEC>_res_*` (les résultats se recalculent) ;
   - une table de l’ancienne base qu’aucune collection ne déclare est signalée et reste dans l’ancienne base ;
4. vérifie la base neuve (`verifier`), puis échange les noms : la neuve prend le nom, l’ancienne est **gardée** sous
   `<base>_avant_<AAAAMMJJ_HHMM>` (12 bases gardées sur le Mac au 18/12/2026 ; rien n’est supprimé sans ta demande).
   `--sans-bascule` s’arrête avant l’échange.

`npm run base:verifier` rend aujourd’hui : `aJour: true`, 0 table manquante, 755 colonnes, 238 objets SQL, 39 lectures,
22 garanties dont 0 non validée, 0 lien cassé, plus un bloc `cache` (`empreintes`, `lancements`, `tuplesMorts`,
`tailleOctets`). Il ne lance aucune procédure. Deux commandes complémentaires sont disponibles depuis la PR #208 :
`npm run base:preparer` (préchauffe à chaud `PROC_{CL,MB,MP}_lot` en `REPEATABLE READ`, 1,30 s pour 18 profils / 486
empreintes) et `npm run base:nettoyer` (`outils."PROC_nettoyer_cache"`, purge du journal et des caches orphelins).
13 anciennes bases `rjs_forecast_avant_*` sont conservées sur le Mac après la mise à jour de la PR #208.

## 2.6 Où l’installation est rejouée

```mermaid
flowchart LR
  SRC["base-de-donnees/<br/>objets · schema · installation"]
  CI["CI, job API<br/>base vide : base:installer + base:verifier"]
  ESSAI["Chaque test API, jeu d'essai et e2e<br/>schéma essai_… installé par base-essai.mjs"]
  MAC["Mac de Roosevelt après fusion<br/>base:mettre-a-jour : sauvegarde, base neuve, rechargement, échange"]
  SITE["Site au démarrage<br/>refuse une version différente"]
  SRC --> CI
  SRC --> ESSAI
  SRC --> MAC
  SRC --> SITE
```

Ce que cela prouve : à chaque PR, les scripts reconstruisent une base complète à partir de rien, et toute l’application
(tests API, jeux d’essai, parcours de bout en bout) tourne sur des bases installées par ces mêmes scripts. Au Mac, le
rechargement prouve que les **données réelles** respectent la nouvelle version (comparaison ligne à ligne, garanties
validées).

Ce que cela ne prouve pas avant la fusion : le rechargement des **données réelles** n’est exercé qu’au moment de la mise à
jour du Mac. Quand une PR change une table (colonne retirée, renommée ou retypée), il faut l’exercer avant : restaurer la
dernière sauvegarde dans une base de copie et y lancer `base:mettre-a-jour --sans-bascule --url <copie>` depuis le dossier
de travail (Partie 6).

## 2.7 Verdict sur l’axe 1

La bascule est un succès net : 113 calculs JavaScript ramenés à 1, sans un seul écart mesuré, avec des formules qui
restent réglables. Le modèle « réinstaller puis recharger » est la bonne réponse à la taille du projet (18 Mo, quelques
secondes) : pas de scripts de montée de version à maintenir, une installation prouvée à chaque PR, un retour arrière
immédiat. Son seul angle mort est le rechargement des données réelles avant fusion quand une table change : il se couvre
par une répétition sur copie.

---

# Partie 3 · Axe 2 — Les couches autour de la base et les procédures à empreinte

## 3.1 La base réplique les sections ; les interfaces les mélangent

La base est rangée **par section propriétaire** (préfixes `MP_`, `MB_`, `MQ_`, `CL_`, `PT_`, plus `SY_`, `REG_`,
`PARAM_`, `AA_`), pas par écran. Un écran comme « Mon quotidien » mélange les cinq sections ; s’il fallait un schéma par
écran, chaque nouvelle interface (Mon projet de vie, puis d’autres) imposerait une migration. Ici le cœur reste fixe :
seules les procédures de lecture et les présentations s’adaptent.

Les procédures suivent la même règle de propriété : elles portent le préfixe de la section qui possède le résultat
(`PROC_CL_vie_*` pour la page projet de vie, qui est un objet du cycle ; `PROC_MB_postes` pour les postes du budget ;
`PROC_MP_financement*` pour le financement des projets), même quand elles lisent les tables de plusieurs sections.

## 3.2 Les couches au-dessus du cœur

```mermaid
flowchart BT
  D[("Base : tables par section<br/>procédures à empreinte · lectures nommées")]
  E["sgbd.mjs · pg-screens.mjs<br/>seul accès au pilote PostgreSQL"]
  DM["DataManager : partitions, vues immuables,<br/>lots attachés, brouillons, relectures"]
  OM["Object Management : commandes"]
  L["socle.lecture(state, nom) : lots calculés par la base"]
  C["N1 core"]
  M["N2 middlewares"]
  B["N3 BPM"]
  D --> E --> DM
  DM --> OM
  DM --> L
  OM --> C
  OM --> M
  OM --> B
  L --> C
  L --> M
  L --> B
```

- **Écriture** : uniquement par `om.command` (contrôle `controle:procedures` : aucune DDL dans `api/` ; contrôle
  `controle:acces` : aucun parcours direct de l’état au-delà du plafond).
- **Lecture d’un chiffre calculé** : uniquement par `socle.lecture(state, nom)` (`.get(clé)`, `.par(champ, valeur)`,
  `.toutes()`). Un lot absent est une erreur (`LOTS_ABSENTS`) : il n’existe aucun calcul de secours.
- **Déclaration** : chaque lecture est déclarée une fois par le module qui en possède les règles
  (`{ nom, cle, pages }`, dans le `lectures.mjs` du module) ; son SQL est dans `03-lectures.sql` sous l’en-tête
  `-- lecture <nom>`. Répartition : `bpm` 24, `budget` 11, `core` 2, `patrimoine` 2.

## 3.3 Anatomie d’une procédure à empreinte

Pour chaque traitement (27 aujourd’hui) :

| Objet | Rôle |
|---|---|
| `FUNC_<SEC>_<traitement>(profil, jour)` | Le calcul, en une requête ; même colonnes que la table de résultats |
| `FUNC_<SEC>_<traitement>_entrees(profil)` | Tout ce dont le calcul dépend, une ligne par objet lu (`sorte`, `id`, `valeurs`), dans un ordre fixe, y compris la traduction SQL des formules consommées et les réglages lus |
| `FUNC_<SEC>_<famille>_entrees_communes(profil)` | Entrées partagées par plusieurs procédures d’une famille (jamais une fonction qui s’appelle elle-même) |
| `<SEC>_ent_<traitement>` | Entrées enregistrées (clé primaire, colonnes typées) |
| `<SEC>_res_<traitement>` | Résultat enregistré, mêmes colonnes que la fonction de calcul |
| `PROC_<SEC>_<traitement>(profil, jour, mode, INOUT resultat refcursor, INOUT issue, INOUT empreinte)` | Le mécanisme commun |
| Ligne dans `PROC_<SEC>_lot` | Lancement de toute la section |
| Lecture dans `03-lectures.sql` + déclaration dans le module | `CALL "PROC_…"($1::text,$2::date,$3::text,NULL,NULL,NULL);` |

Paramètres externes : la règle prévoit des entrées `input_…` typées (`docs/PROCEDURES.md`) ; aucune procédure n’en
utilise aujourd’hui.

**Empreinte** : `outils."FUNC_empreinte"(params, entrees)` = `md5(version du code § params § entrées)`, où `params`
vaut `jour=<date>` et `entrees` est l’agrégat texte de toutes les lignes de la fonction d’entrées. Elle change donc quand :
le code SQL change (nouvelle version d’installation), le jour change, une ligne lue change, une formule consommée change,
un réglage lu change.

**Les trois modes** :

| Mode | Ce que fait la procédure | Issue |
|---|---|---|
| `entrees` | Calcule l’empreinte ; si la transaction peut écrire, enregistre les entrées (`PROC_noter_entrees`) ; rend les entrées | `entrees` |
| `total` | Si `FUNC_resultat_a_jour(nom, profil, empreinte)` : rend la table de résultats **sans calcul** ; sinon rend le calcul direct | `reutilise` ou `recalcule` |
| `enregistrer` | Verrou consultatif (`FUNC_verrou`, par schéma, procédure et profil) ; si déjà à jour, ne fait rien ; sinon remplace entrées et résultat et note l’empreinte (`PROC_noter_resultat`) ; rend la table de résultats | `deja_enregistre` ou `enregistre` |

**Traces** : `PARAM_empreintes` (empreinte des dernières entrées et du résultat enregistré, par procédure et profil) et
`PARAM_lancements` (depuis la PR #208 : chaque lancement `total` **et** `enregistrer`, avec empreinte, issue, durée et
lignes). `sgbd.poolStats()` expose également le compteur `enArrierePlan`.

## 3.4 Ce qui se passe à la lecture et à l’écriture

### Lecture d’un écran (GET)

```mermaid
sequenceDiagram
  autonumber
  participant H as http.mjs
  participant DM as DataManager.within
  participant SD as prepareScreens
  participant PG as pg-screens · PostgreSQL
  H->>DM: within(userId, handler, screens = chemin)
  DM->>DM: partition à jour (révision) ?
  DM->>SD: lots déclarés pour ce chemin
  alt lots déjà attachés à cette vue (même révision, même jour)
    SD-->>DM: rien à lire (0 requête SQL)
  else lots manquants
    SD->>PG: BEGIN REPEATABLE READ READ ONLY + contrôle de révision
    loop chaque lecture manquante
      PG->>PG: CALL PROC_… 'total' (empreinte puis reutilise ou recalcule) ou SELECT
    end
    PG-->>SD: lots typés, attachés à la vue
    PG-)PG: après la réponse, file du pool : 'enregistrer' pour chaque recalcule, puis PROC_journaliser
  end
  DM->>H: handler lit socle.lecture(state, nom)
```

### Écriture (commande)

1. La vue de l’utilisateur reçoit **tous ses lots** s’ils ne sont pas déjà attachés (`#lotsDeLaVue`, 39 lectures).
2. La commande s’exécute sur un brouillon. Tant qu’il n’est pas modifié, ses lectures prennent les lots de la vue.
3. Une lecture faite sur le brouillon **modifié** arrête la passe : la base écrit les changements, relit **le seul lot
   demandé** (`[nom]` au lieu des 39 depuis la PR #208) dans la même transaction puis l’**annule** (`#apercuDe`,
   `commit(…, { apercu: true, noms: [nom] })`) ; la commande est rejouée avec ce lot et les mêmes identifiants. Au plus
   24 relectures par commande (`stats.relecturesBrouillon` et `stats.lotsRelusBrouillon`).
4. Écriture : `sgbd.commit` insère, **relit les 39 lots** des profils écrits dans la transaction (avec jeton figé
   `outils."FUNC_figer_entrees"()`), valide ; les lots relus sont attachés à la nouvelle vue, puis les procédures
   recalculées d’un même profil sont regroupées dans **une seule transaction `REPEATABLE READ`** en arrière-plan
   (dédupliquées par `(userId, day, procedure, empreinte)`).
5. `announce()` publie la nouvelle révision (SSE et `pg_notify`).

## 3.5 Les deux étages de cache

| Étage | Où | Clé | Ce qu’il évite | Durée de vie |
|---|---|---|---|---|
| **Lots attachés à la vue** | mémoire de l’instance (`api/src/socle/data/screen-data.mjs`) | vue immuable (révision de la partition) + jour | toute requête SQL pour un GET sur une révision déjà lue | jusqu’à la prochaine écriture, au changement de jour, au changement de réglages (vue périmée) ou à l’éviction de la partition |
| **Résultats enregistrés** | base (`<SEC>_res_*`, `PARAM_empreintes`) | procédure + profil + empreinte | le calcul d’une procédure dont les entrées n’ont pas changé | jusqu’au changement d’une entrée, du jour ou de la version du code |

Le premier étage absorbe la grande majorité des lectures d’écran ; le second sert dans les cas où le premier est vide :
redémarrage, autre instance de l’API, partition évincée, vue périmée par un réglage, vue complète d’administration, et
relectures après écriture (seules les procédures dont les entrées ont changé recalculent).

## 3.6 Mesures

Méthode : `BEGIN TRANSACTION READ ONLY … ROLLBACK` sur `rjs_forecast` le 18/12/2026, aucune écriture (journal des
lancements inchangé à 108 lignes avant et après). Pour chaque procédure : médiane de 5 passes, aller-retour réseau local
(0,1 ms) retiré. Colonnes : appel complet en mode `total` (avec lecture du curseur), calcul de l’empreinte seul, lecture
de la table de résultats seule, calcul pur (`FUNC_…`). Profil Roosevelt : 27 résultats enregistrés (cache chaud). Profil
Camille Martin (39 opérations, 21 tâches, 2 clôtures) : aucun résultat enregistré (cache froid). Les composantes sont
mesurées séparément : leur somme n’égale pas exactement l’appel complet. Script : annexe C.

| Procédure | Chaud (ms) | dont empreinte | dont lecture `res` | Calcul pur | Froid estimé (empreinte + calcul) | Gain | Froid réel, autre profil | Lignes |
|---|---:|---:|---:|---:|---:|---:|---:|---:|
| `PROC_CL_cloture_impacts` | 0,44 | 0,39 | 0,02 | 5,89 | 6,28 | ×14,3 | 6,03 | 6 / 6 |
| `PROC_CL_bilans_totaux` | 0,60 | 0,54 | 0,04 | 7,38 | 7,92 | ×13,2 | 7,95 | 1 / 1 |
| `PROC_CL_vie_natures` | 0,33 | 0,31 | 0,02 | 2,72 | 3,02 | ×9,1 | 3,84 | 15 / 28 |
| `PROC_MP_financement_reglements` | 0,32 | 0,34 | 0,00 | 2,13 | 2,46 | ×7,7 | 2,37 | 0 / 0 |
| `PROC_CL_bilans` | 0,90 | 0,65 | 0,05 | 6,18 | 6,83 | ×7,6 | 8,58 | 1 / 3 |
| `PROC_CL_cloture_points` | 0,52 | 0,42 | 0,06 | 3,44 | 3,86 | ×7,4 | 3,86 | 15 / 0 |
| `PROC_MP_financement_taches` | 0,44 | 0,33 | 0,03 | 2,88 | 3,21 | ×7,2 | 3,43 | 5 / 5 |
| `PROC_MP_financement_abandon` | 0,31 | 0,36 | 0,00 | 1,54 | 1,89 | ×6,1 | 1,75 | 0 / 0 |
| `PROC_MB_postes_totaux` | 0,41 | 0,42 | 0,00 | 1,88 | 2,30 | ×5,6 | 2,60 | 2 / 5 |
| `PROC_MP_financement` | 0,33 | 0,32 | 0,00 | 1,50 | 1,81 | ×5,4 | 1,81 | 1 / 2 |
| `PROC_CL_vie_cycle` | 0,29 | 0,31 | 0,00 | 1,24 | 1,55 | ×5,3 | 2,32 | 2 / 5 |
| `PROC_MP_vie_synthese` | 1,07 | 0,93 | 0,04 | 4,49 | 5,42 | ×5,1 | 4,90 | 1 / 1 |
| `PROC_CL_vie_a_traiter` | 0,35 | 0,30 | 0,00 | 1,36 | 1,66 | ×4,7 | 1,73 | 1 / 1 |
| `PROC_CL_bilans_registre` | 0,52 | 0,50 | 0,01 | 1,90 | 2,41 | ×4,6 | 2,25 | 1 / 0 |
| `PROC_CL_bilans_postes` | 0,56 | 0,54 | 0,04 | 1,98 | 2,53 | ×4,5 | 2,59 | 5 / 8 |
| `PROC_CL_cloture` | 0,60 | 0,46 | 0,08 | 2,24 | 2,70 | ×4,5 | 7,24 | 1 / 1 |
| `PROC_MB_sommes_periodes` | 0,57 | 0,28 | 0,00 | 2,24 | 2,52 | ×4,4 | 2,23 | 78 / 126 |
| `PROC_CL_vie_projets` | 0,78 | 0,75 | 0,00 | 2,63 | 3,38 | ×4,4 | 4,15 | 1 / 1 |
| `PROC_CL_periodes` | 0,04 | 0,06 | 0,00 | 0,13 | 0,19 | ×4,2 | 0,26 | 2 / 5 |
| `PROC_MB_postes` | 0,56 | 0,44 | 0,00 | 1,81 | 2,25 | ×4,0 | 2,66 | 20 / 40 |
| `PROC_MB_perspectives` | 0,40 | 0,43 | 0,00 | 1,06 | 1,48 | ×3,7 | 1,67 | 1 / 1 |
| `PROC_CL_bilans_projets` | 0,57 | 0,57 | 0,01 | 1,34 | 1,91 | ×3,3 | 1,68 | 1 / 0 |
| `PROC_MB_progression_excedent` | 0,18 | 0,24 | 0,00 | 0,35 | 0,59 | ×3,2 | 0,54 | 0 / 0 |
| `PROC_MP_reglements_cycles` | 0,22 | 0,20 | 0,02 | 0,48 | 0,69 | ×3,1 | 0,76 | 0 / 0 |
| `PROC_CL_vie_resultats` | 0,48 | 0,48 | 0,00 | 0,73 | 1,21 | ×2,5 | 1,40 | 2 / 3 |
| `PROC_MB_impact` | 0,43 | 0,43 | 0,00 | 0,49 | 0,92 | ×2,1 | 1,82 | 4 / 15 |
| `PROC_MP_vie_financement` | 0,98 | 0,92 | 0,02 | 0,64 | 1,57 | ×1,6 | 1,77 | 4 / 15 |
| **Total (27)** | **13,25** | **11,92** | **0,32** | **60,65** | **72,56** | **×5,5** | **82,19** | **170 / 272** |

Ce qu’on en retient :

1. **Le cache divise par 5,5 le coût des 27 procédures** d’un profil (13 ms au lieu de 73 ms), jusqu’à ×14 sur les
   calculs lourds (impacts de clôture, totaux des bilans). Le gain grandira avec l’historique : le calcul pur croît avec
   le nombre de périodes et de lignes, la lecture d’un résultat enregistré reste sous 0,1 ms.
2. **90 % du coût à chaud est le calcul de l’empreinte** (11,9 ms sur 13,3), lire le résultat ne coûte que 0,3 ms. La
   raison est dans le SQL : les procédures d’une famille relisent chacune les mêmes entrées communes
   (`FUNC_CL_bilans_entrees_communes` cinq fois, `FUNC_MP_financement_entrees` quatre fois, les entrées de clôture et du
   projet de vie trois fois, `FUNC_MP_vie_entrees_communes` relit à la fois les entrées du financement et celles des
   sommes). Sur `PROC_MP_vie_financement`, l’empreinte (0,92 ms) coûte plus que le calcul (0,64 ms).
3. **Mesure faite sur une petite base** (18 Mo, 18 profils) : les valeurs absolues sont faibles, l’ordre de grandeur des
   rapports est ce qui compte.

## 3.7 Quand le cache sert vraiment : la matrice des dépendances

Tables lues par la fonction d’entrées de chaque procédure (calcul automatique, annexe C) :

| Famille | Procédures | Tables lues (en plus des formules et réglages) |
|---|---|---|
| Bilans | `PROC_CL_bilans`, `_projets`, `_postes`, `_totaux`, `_registre` | `CL_bpm_compositions`, `CL_closures`, `CL_cycle_links`, `FN_envelopes`, `FN_envelope_overruns`, `FN_envelope_requests`, `MB_budgets`, `MB_cost_centers`, `MB_recurrences`, `MP_core_projects`, `MP_tasks`, `MQ_operations`, `SY_users` (16 formules) |
| Clôture | `PROC_CL_cloture`, `_points`, `_impacts` | mêmes tables sans `SY_users` (4 formules) |
| Projet de vie | `PROC_CL_vie_cycle`, `_natures`, `_a_traiter` | compositions, clôtures, liaisons, budgets, postes, récurrences, opérations, utilisateurs |
| | `PROC_CL_vie_resultats` | + `CL_cycles`, `MP_tasks` ; réglage `seuil.epargne.atteinte` |
| | `PROC_CL_vie_projets` | + financement `FN_` (`FUNC_FN_enveloppes_entrees`), `VIEW_MP_imputations` ; réglage `seuil.horizon.engage` |
| Financement (`FN_`) | `PROC_FN_enveloppes`, `_ventilations`, `_abandon`, `_reglements` | `FN_envelopes`, `FN_envelope_overruns`, `FN_envelope_requests`, `FN_envelope_returns`, `MB_budgets`, `MB_recurrences`, `MP_core_projects`, `MP_tasks`, `MQ_operations` (16 formules) |
| Projets financés | `PROC_MP_vie_synthese`, `_financement` | entrées du financement + entrées des sommes + compositions + imputations (30 formules) |
| Sommes | `PROC_MB_sommes_periodes`, `_progression_excedent` | budgets, récurrences, tâches, opérations, liaisons, cycles, clôtures (7 formules) |
| Postes | `PROC_MB_postes`, `_totaux` | + postes, utilisateurs, compositions, imputations (8 formules) |
| Perspectives | `PROC_MB_impact`, `PROC_MB_perspectives` | + `PT_life_goals` (6 formules) |
| Seules | `PROC_CL_periodes` (liaisons, cycles) ; `PROC_MP_reglements_cycles` (cycles, clôtures, imputations) | |

`MQ_operations` entre dans 25 procédures sur 27. Mais les fonctions d’entrées ne lisent que les **lignes utiles** : par
exemple, `FUNC_MP_financement_entrees` ne lit que les mouvements des budgets de projet. Une dépense du budget de vie ne
change donc pas l’empreinte des quatre procédures du financement, ni celle de `PROC_CL_periodes`.

| Situation | Premier étage (lots en mémoire) | Second étage (empreinte) |
|---|---|---|
| GET sur une révision déjà lue le même jour | sert tout, 0 requête | — |
| Redémarrage, autre instance, partition évincée | vide | `reutilise` pour tout ce qui n’a pas changé (×5,5) |
| Réglage modifié | vue périmée | seules les procédures qui consomment ce réglage ou cette formule recalculent |
| Écriture d’une opération du budget de vie | relu dans la transaction d’écriture | la plupart des familles recalculent ; financement et périodes réutilisent |
| Changement de jour | vide | **tout recalcule** (le jour fait partie de l’empreinte) |
| Nouvelle version du code SQL | — | tout recalcule |

## 3.8 Améliorations livrées (PR #208)

Les améliorations retenues en v3.0 ont été livrées par la **PR #208** (`696bccc`, 18/12/2026). Aucun chantier complémentaire n’est conservé sur le moteur de lots :

| # | Sujet | Statut | Résultat livré |
|---|---|---|---|
| 1 | **Empreinte commune par famille** | **Fait** | `outils."FUNC_entrees_famille"`, `FUNC_jeton_memoisation` et `FUNC_figer_entrees` (GUC `rjs_entrees.<famille>` isolé par schéma, profil et jeton monotone). Sur copie réelle (`972` combinaisons, `3 376` lignes, **0 écart**) : 27 procédures à chaud **12,79 ms → 8,04 ms (-37,1 %)** (min 7,71 ms), à froid **45,66 ms → 38,31 ms (-16,1 %)** ; `EXPLAIN (ANALYZE, BUFFERS)` : 1er appel `7,781 ms` (`1 717` blocs) → 2e appel `0,080 ms` (`19` blocs, **×97**). |
| 2 | **Relectures ciblées sur brouillon** | **Fait** | `#apercuDe` ne relit plus que `[nom]` (1 lot au lieu de 39). La relecture avant `COMMIT` reste complète (accélérée par `FUNC_figer_entrees()`), afin de préserver l’invariant simple du socle. |
| 3 | **Enregistrement en arrière-plan** | **Fait** | L’enregistrement est regroupé dans 1 transaction `REPEATABLE READ` (avec jeton figé et déduplication en file). |
| 4 | **Préparation des lots à la demande** | **Fait** | `npm run base:preparer` (18 profils / 486 empreintes en **1,30 s**), disponible à la demande sans planification automatique. |
| 5 | **Observabilité** | **Fait** | `PARAM_lancements` journalise `'total'` et `'enregistrer'` (durée, issue, lignes) ; `poolStats()` expose `enArrierePlan`. |
| 6 | **Préfixe large `'/api/bpm'`** | **Fait** | Les 13 lectures ciblent désormais leurs routes exactes (0 lot préparé sur `/api/bpm/cost-centers`). |
| 7 | **Entretien du cache `<SEC>_res_*`** | **Fait** | `outils."PROC_nettoyer_cache"`, `npm run base:nettoyer`, autovacuum réglé (`scale_factor=0.05`, `threshold=20`) sur toutes les tables de cache et métriques `cache` dans `base:verifier`. |

## 3.9 Verdict et règles pour les évolutions

Le mécanisme est **juste** (l’empreinte inclut code, jour, données, formules et réglages : un résultat périmé ne peut pas
être servi ; l’enregistrement en `REPEATABLE READ` garantit que l’empreinte et le résultat viennent du même état),
**efficace** (×5,5 mesuré, plus le premier étage qui supprime la plupart des lectures), **observable** et **vérifiable
hors du site**. Je le suivrai pour toute évolution :

1. Tout calcul sur les données est une procédure de section au mécanisme commun ; une fonction ne sert que de complément
   (`docs/PROCEDURES.md`, `CLAUDE.md`).
2. Une procédure par fonctionnalité de page, ajoutée au lot de sa section.
3. La fonction d’entrées lit **tout** ce dont le calcul dépend (y compris `outils."FUNC_formule_sql"(clé)` pour chaque
   formule et chaque réglage lu), **et rien d’autre** : seulement les lignes et colonnes utiles, dans un ordre fixe.
4. Entrées partagées : une fonction `…_entrees_communes` au nom distinct.
5. Lecture déclarée dans le module avec des `pages` précises.
6. Aucune écriture hors du mode `enregistrer`. Les déclencheurs sont permis par la convention de noms
   (`TRIG_PRE_`, `TRIG_AFT_`, `TRIG_UPD_`) mais il n’y en a aucun : le mécanisme d’empreinte rend inutile l’invalidation
   par déclencheur ; en ajouter un demande une raison écrite.
7. SQL : jamais `SELECT *`, paramètres typés (`$2::date`), filtres de `00-filtres.sql`, `LEFT JOIN` seulement pour garder
   des lignes, un commentaire fonctionnel au-dessus de chaque requête, vrais types.
8. Relevés sur la copie (lignes, valeurs avant/après, `EXPLAIN ANALYZE`) joints à la PR.

---

# Partie 4 · Axe 3 — Les liens entre couches, en partant du haut

## 4.1 Ce qu’est `bpm/` côté site : une copie souveraine par interface

`bpm/` regroupe **la connexion à l’API et les écrans de base**. Il est **volontairement copié par interface** : `web/src/app/bpm/` (archive BPM-Astra) et `web/src/app/mon-projet-de-vie/bpm/` (Mon projet de vie), demain `<nouvelle-interface>/bpm/`. Chaque interface peut ainsi retirer, simplifier ou réécrire ses écrans sans jamais gêner les autres. Le **seul invariant commun** est l’**API HTTP, qui ne fait qu’ajouter** (`npm run contrat`, `api/scripts/contrat-additif.mjs`, photos `api/test/contrat/*.json`).

Garde-fous en place :

- chaque copie note son origine (`origine: { interface: 'bpm-astra', commit: '4780bd1983d2' }`, `web/src/app/mon-projet-de-vie/mpv.application.ts`) ; `git diff <commit> -- web/src/app/<interface>` montre sa spécialisation ;
- seule la copie `<interface>/bpm/` parle HTTP, et une interface n’importe jamais une autre interface (`api/test/application-isolation.test.mjs`) ;
- l’archive n’est plus testée : les tests excluent `bpm/**/*.spec.ts` et `astra/*.spec.ts` (`web/angular.json`) ; elle doit seulement compiler ;
- une PR est **socle** ou **application**, jamais les deux (`scripts/mode-pr.mjs`) ; le contrat figé de l’interface standard (`bpm/contrat-interface/`) ne se modifie que par une PR du socle.

## 4.2 Constat mesuré le 18/12/2026

| Mesure | Valeur |
|---|---|
| Fichiers communs aux deux copies de `bpm/` | 215 (178 de code, 37 de tests) |
| Identiques octet pour octet | 107 |
| Ne diffèrent que par la profondeur des chemins relatifs | 108 |
| Différences de fond | **0** |
| Spécialisation de Mon projet de vie | tout est **hors de sa copie** : 39 fichiers propres (`mpv.application.ts`, `mpv-parcours.ts`, `mpv-types.ts`, `cadre/` 4 fichiers, `parcours/` 6 fichiers, `pages/` 19 fichiers) |
| Connexion HTTP | `BpmApi` (`web/src/app/mon-projet-de-vie/bpm/data/bpm-api.service.ts`, 360 lignes) ; `Api` du site (`web/src/app/core/api.service.ts`, 485 lignes) |
| Rafraîchissement temps réel | `BpmRefresh` (`web/src/app/mon-projet-de-vie/bpm/ui/page-context.ts`) : relecture après 250 ms de calme et au retour de visibilité de l’onglet |

Les 19 fichiers de `web/src/app/mon-projet-de-vie/pages/` :

- **12 façades minces (13 à 37 lignes)** : elles affichent un écran de leur copie de `bpm/` en lui fournissant `BPM_PAGE_PATH` (traduction des adresses métier vers celles de l’interface, `mpvPagePath`) ;
- **2 compositions de volets** (`mpv-mouvements.page.ts`, `mpv-volets.ts`) ;
- **5 pages propres qui appellent `BpmApi` directement** : `mpv-quotidien` (87 lignes), `mpv-budget` (110), `mpv-postes` (125), `mpv-objectifs-dates` (196) et `mpv-cycle-reglages` (224) ;
- **aucune page de Mon projet de vie n’étend l’un des 8 contrôleurs partagés** (`BpmBilansController`, `BpmCapsController`, `BpmCenterController`, `BpmClosingController`, `BpmExpensesController`, `BpmProjectController`, `BpmProjectsController`, `BpmTasksController`). Dans chaque copie, ils ne sont étendus que par les pages internes de `bpm/`.

## 4.3 Standardiser sans verrouiller : trois niveaux dans chaque copie

Pour créer une interface en ne gérant que la présentation, il faut distinguer trois responsabilités aujourd’hui mêlées dans `bpm/` et réexportées en bloc par `web/src/app/mon-projet-de-vie/bpm/contrat-interface/ecrans.ts` (154 exports) :

| Niveau | Contenu | Stabilité | Qui y touche |
|---|---|---|---|
| **1 · Connexion** | `BpmApi`, modèles de données, `bpmLoader`, `BpmRefresh`, `BpmDrafts`, `bpmQueryState`, `BpmPageContext` | Suit le contrat HTTP additif | Personne, sauf ajout d’une route |
| **2 · Logique d’écran sans rendu** | Les contrôleurs (`@Directive()`) : chargement, filtres, soumission, erreurs | Stable par écran | Rarement |
| **3 · Présentation** | Gabarits, styles, bandeaux, parcours, ponts, fenêtres de création | Propre à chaque interface | Chaque interface librement |

Trois options comparées :

| Critère | A · état actuel (copie mêlée) | B · scinder **dans chaque copie** (`connexion/` et `presentation/`) | C · connecteur additif partagé + présentations souveraines |
|---|---|---|---|
| Souveraineté d’une interface | Totale | Totale | Totale sur la présentation |
| Coût d’une 3e interface | Copier 31 000 lignes et démêler | Copier `connexion/`, écrire `presentation/` | Importer le connecteur, écrire la présentation |
| Nouvelle route additive | À reporter dans chaque copie | Idem | **Un seul endroit** |
| Risque pour l’archive | Nul | Nul | Nul si l’archive garde sa copie |
| Effort | 0 | Faible | Progressif, plusieurs PR socle |

Cheminement réalisé (chaque jalon livré par une PR socle séparée, sans jamais toucher à l’archive) :

1. **Dans la copie de Mon projet de vie — fait (PR #211, `6edef8c`)** : `ecrans.ts` scindé en deux barils explicites (`connexion.ts` et `composants.ts`) ; les 5 pages propres (`mpv-quotidien`, `mpv-budget`, `mpv-postes`, `mpv-objectifs-dates`, `mpv-cycle-reglages`) et le cadre (`mpv-cadre`) délèguent les accès à `BpmApi` à 6 contrôleurs sans rendu (aucune page de présentation n’appelle l’API directement).
2. **Élagage de la copie et découplage d’`astra/cadre` — fait (PR #209/#210 et PR #212, `0c6ee15`)** : `InscriptionApplication` et le cadre commun déplacés dans `platform/cadre.ts`, et anciens écrans sans consommateur retirés de la copie MPV.
3. **Connecteur mutualisé contrôlé en CI — fait (PR #214, `47ed177`)** : connecteur MPV mutualisé avec contrôle automatique des routes et erreurs HTTP en CI (`api/test/connecteur-bpm.test.mjs`).

## 4.4 Les liens, de haut en bas

| De → Vers | Mécanisme | Ce qui garantit la frontière |
|---|---|---|
| Page de l’interface → connexion de sa copie | injection de `BpmApi` ou d’un contrôleur ; `bpmLoader` | seule la copie parle HTTP (`application-isolation.test.mjs`) |
| Copie `bpm/` → API | `Api` du site + 4 intercepteurs (`userContextInterceptor`, `dataChangesInterceptor`, `authRequiredInterceptor`, `interfaceInterceptor`, `web/src/app/app.config.ts`) : `x-user-id`, `x-client-id`, `x-interface` ; `requestKey` et `expectedRevision` dans le corps | contrat additif : 198 routes figées, 39 écritures exécutées en test |
| API → temps réel | `GET /api/changes` (SSE) ; `DataChanges` côté site (`web/src/app/core/data-changes.ts`) | plafonds par utilisateur et au total ; fermeture à la révocation de session |
| Route → module | handler déclaré par le module ; `within(userId, …, { screens })` | périmètre déclaré (`reads`), façades `api.mjs` |
| Module N3 → N2 → N1 | appels directs vers les niveaux inférieurs ; **extensions** pour remonter | `Registry.register` refuse les dépendances ascendantes ; tests de principes (`api/test/principles.test.mjs`) |
| Module → données | `om.command` (écriture), `socle.lecture` (lecture calculée) | `controle:acces`, `controle:procedures` |
| Données → PostgreSQL | `sgbd.mjs` (écritures, relecture avant `COMMIT`), `pg-screens.mjs` (lectures nommées) | un seul import de `pg` dans `api/src` |
| Installation → PostgreSQL | `base-de-donnees/` (installateur, rechargement, vérification, bases d’essai) | version d’installation vérifiée au démarrage |

### Qui est connecté directement à PostgreSQL, et ce que cela sert

| Connecté | Mode | Sert |
|---|---|---|
| `api/src/socle/data/engines/sgbd.mjs` | exécution | tout le site : écritures, partitions, journal, `LISTEN` / `pg_notify` |
| `api/src/socle/data/engines/pg-screens.mjs` | exécution (pool de `sgbd.mjs`) | `socle.lecture` et donc toutes les lectures calculées |
| `api/src/socle/index.mjs` (écritures d’ouverture via le moteur) | exécution | `PARAM_formules`, `PARAM_reglages` réécrits à l’ouverture |
| `base-de-donnees/installation/installer.mjs`, `base-de-donnees/installation/recharger.mjs`, `base-de-donnees/installation/base-essai.mjs`, `base-de-donnees/scripts/base.mjs` | hors exécution (ligne de commande, tests, CI) | installation, mise à jour du Mac, bases d’essai des tests et de la CI |
| `scripts/e2e-ci.mjs`, `api/scripts/seed*.mjs`, `scripts/seeds-check.mjs` | hors exécution, **bases d’essai seulement** | parcours de bout en bout, jeux d’essai |

## 4.5 Mon projet de vie et BPM-Astra face à face

| | BPM-Astra (archive) | Mon projet de vie (active) |
|---|---|---|
| Organisation | 5 parties (`ASTRA_PARTS` : quotidien, projets, budget, patrimoine, cycles), une couleur chacune | Page centrale « Mon quotidien » + 5 étapes numérotées (`MPV_ETAPES` : préparer, vivre, projets, clôturer, patrimoine) ; 3 rubriques de menu (`MPV_RUBRIQUES`) |
| Ponts chiffrés entre parties | `astraBridges()` | `mpvPonts()` |
| Créations | boutons par page | `MpvActions` : fenêtre unique depuis toute page (D dépense, E entrée, P projet, T tâche, O objectif) |
| Adresses | `/bpm-astra/…` | `/mon-projet-de-vie/…` ; `mpvPagePath` traduit plus de cinquante adresses métier |
| Textes | catalogue standard | variante `x-interface: mon-projet-de-vie` |
| Applications autonomes | inscrites dans les parties (`web/src/app/sections/inscriptions.ts`) | **Mes projets (PRINCE2)** inscrit dans la palette MPV sur `/mes-projets` (PR #209/#210, cadre neutre `platform/cadre.ts`) |
| Maintenance | gelée | développement actif |

Les deux lisent **la même réponse** de `GET /api/bpm/life-management` pour leurs ponts : aucun chiffre n’est recalculé côté présentation.

---

# Partie 5 · Écarts entre la documentation et le code

Écarts relevés en v3.0 (18/12/2026) et statut de résolution après les PR #208, #209, #210 et le Lot 1 :

## 5.1 Suivi des écarts E1–E10

| # | Document / fichier | Écart initial (v3.0) | Statut (v3.1) |
|---|---|---|---|
| E1 | `docs/ARCHITECTURE.md`, en-tête | vérifié le 15/12/2026, avant les PR #193 à #207 | **Corrigé** (daté du 18/12/2026 post-PR #208/#209/#210 + renvois vers `PROCEDURES.md`, `bascule-des-calculs-en-base.md` et l’étude) |
| E2 | `docs/ARCHITECTURE.md` § 7.4 | « 22 collections » | **Corrigé** (`43 collections` dans `PARAM_tables`, 238 objets SQL, 34 procédures, 39 lectures) |
| E3 | `docs/ARCHITECTURE.md` § 10 | « 320 exports » | **Corrigé** (`343 exports` dans `api/test/contrat/interface-site.json` = 165 + 9 + 9 + 6 + 154 après ajout de `platform/cadre.ts` par la PR #209) |
| E4 | `docs/ARCHITECTURE.md` § 9 | « 8 façades `OnPush` » | **Corrigé** (structure réelle des 19 fichiers de `mon-projet-de-vie/pages/`) |
| E5 | `docs/bascule-des-calculs-en-base.md` § 5 | « 40 lectures nommées » (faux mot `liste`) | **Corrigé** (`39` lectures nommées : 12 `SELECT` + 27 `CALL`) |
| E6 | idem § 5 | « 120 fonctions » | **Corrigé** (`123` déclarées dans `objets/` + `outils."FUNC_version_code"()` = `124` en base, `34` procédures) |
| E7 | idem § 4 | « 11 anciennes bases » | **Corrigé** (`13` bases `rjs_forecast_avant_*` après la PR #208) |
| E8 | `web/src/app/mon-projet-de-vie/bpm/contrat-interface/declaration.ts` | en-tête hérité décrivant un contrat partagé unique | **Corrigé** (en-tête harmonisé post-PR #211 : copie souveraine + `connexion.ts`/`composants.ts` + HTTP additif) |
| E9 | `web/src/app/sections/**`, `platform/applications.ts` | imports depuis `astra/cadre` | **Corrigé** par PR #209 (`platform/cadre.ts`) et PR #210 (migration des 5 sections + PRINCE2 dans MPV) |
| E10 | Mémoire Claude Code `applications-declarees` | « BPM-Astra est la seule application BPM » | **Corrigé** (BPM-Astra archivée + Mon projet de vie active + `platform/cadre.ts`) |

## 5.2 Contrôles qui ne bougent pas

18 extensions, 11 modules, 198 routes, 39 écritures sous contrat, 22 garanties : concordent avec `docs/ARCHITECTURE.md`.
Le nombre de **fournisseurs** d’extensions est de **23** (et non 22) : `calendarDefaults` (3), `coreProjectContext` (3),
`operationGuard` (2), les 15 autres extensions en ayant chacune un.

## 5.3 Corrections par rapport à la version 2.0 (archivée)

| 2.0 disait | Réalité |
|---|---|
| `POST /api/operations`, `POST /api/budget/funding/requests` | Routes inexistantes : `POST /api/bpm/operations`, `POST /api/budget/operations`, `POST /api/bpm/project-budgets/:id/requests/:taskId` |
| `POST /api/users` crée un utilisateur (administrateur) | Refusé en mode `required` : la création passe par `POST /api/auth/register` |
| `SY_events`, sessions et préférences sous `SY_` | `SY_` n’a que `SY_users`, `SY_credentials`, `SY_creation_requests` ; la famille **`REG_`** (5 tables) était omise |
| `PROC_CL_perspectives*` (3), `PROC_CL_reglements_cycles` | `PROC_MB_impact`, `PROC_MB_perspectives` (fichier `17`), `PROC_MP_reglements_cycles` (fichier `18`) |
| Invariant « zéro déclencheur » | C’est un constat (0 déclencheur) : la convention de noms `TRIG_PRE_`, `TRIG_AFT_`, `TRIG_UPD_` existe dans `CLAUDE.md` |
| Le cache sert `SELECT * FROM <SEC>_res_*` | Le code liste ses colonnes (`CLAUDE.md` interdit `SELECT *`) |
| « 5 contrôleurs partagés » (DEC-04) | 8 (DEC-04 puis ARCH-02) |
| Un seul cache (l’empreinte) | **Deux étages** (§ 3.5) ; le premier évite la plupart des lectures SQL |
| Gain ×3,82 et 66 % d’empreinte | Mesures refaites : ×5,5 et 90 % (§ 3.6) ; la 2.0 reprenait les chiffres de la 1.0 |
| Protocole de livraison sans les règles de `CLAUDE.md` | Voir partie 6 |
| `<br/>` remplacés par `\n` dans les diagrammes | Rétabli : `<br/>` est le saut de ligne de Mermaid |

---

# Partie 6 · Manuel d’évolution et protocole de livraison

## 6.1 Où mettre une évolution

| Besoin | Où | À ne pas faire |
|---|---|---|
| Nouvelle donnée persistée | `base-de-donnees/schema/declarations.mjs` (colonnes, index, garanties), nature du module, `05-controles.sql` si un lien ou une règle doit être contrôlé, `recharger.mjs` si une colonne change de nom ou de type | DDL dans `api/`, table hors préfixe de section |
| Nouveau calcul sur les données | `FUNC_<SEC>_…` + `FUNC_<SEC>_…_entrees` + tables `_ent_` / `_res_` + `PROC_<SEC>_…` + ligne du lot + lecture dans `03-lectures.sql` et déclaration du module (§ 3.9) | Calcul en JavaScript ; `SELECT *` |
| Règle ou formule réglable | `PARAM_formules` / réglage déclaré, lecture par `outils."FUNC_reglage_*"` ; une page de Réglages (`controle:pilotage`) | Constante dans un écran |
| Nouvelle écriture | `om.command` dans le module propriétaire ; `requestKey` pour une création ; `expectedRevision` pour une modification ; route additive ; ajouter la route à `api/scripts/ecritures-contrat.mjs` si elle est critique | Écrire hors `om` ; retirer ou renommer une route ou un champ |
| Couche basse qui doit réagir à une couche haute | extension fournie par la couche haute | Import ascendant |
| Phrase affichée | RJSF Texte Management : phrase entière à trous, variante dans `contenus/<interface>/` si le vocabulaire diffère | Phrase coupée en morceaux dans un écran |
| Écran de Mon projet de vie | `web/src/app/mon-projet-de-vie/` (mode socle) | Modifier `web/src/app/bpm/` ou `astra/` ; importer une autre interface |
| Application autonome | `web/src/app/sections/<clé>/` (mode application), dossier de travail `app-<clé>` | Mêler socle et application dans une PR |

## 6.2 Protocole de livraison (le même que Claude Code, en dix étapes)

> Règle d’or (`CLAUDE.md`, mémoire `jamais-de-tests-dans-le-dossier-du-site`) : **ne jamais lancer tests, e2e ou jeux
> d’essai depuis `~/Developer/RJS_Forecast_Socle`** (le site réel, avec `api/data/site.env`). Ils tournent dans un dossier de
> travail sans `site.env`, sur des bases d’essai jetables (`SOCLE_PG_URL_ESSAIS`). Le site réel ne fait que `git pull`, mise à
> jour de la base et relance.

1. **Annoncer le mode** (socle ou application) et créer la branche depuis `origin/main` dans le dossier de travail du niveau
   (`git switch -c <branche> origin/main`).
2. **Modifier** : code, objets SQL (`base-de-donnees/objets/`), déclaration du schéma, liste `FICHIERS` si un fichier est
   ajouté, catalogues, scripts de rechargement si une table change, textes, contrat si l’API ou l’interface change, ligne du
   `CHANGELOG.md`.
3. **Contrôles locaux** (dossier de travail) : `npm run check` (contrôle statique, contrat, vocabulaire, accès, procédures,
   calculs, calculs JS, textes, audit des styles, tests API), `npm run test:web`, `npm run lint`, `npm run mode`.
4. **Installer** une base vide et la vérifier : `npm run base:installer -- --url <base vide>` puis
   `npm run base:verifier -- --url <base vide>` (reproduit le début du job API).
5. **Si une table change** : répéter la mise à jour sur une **copie des données réelles** (restaurer la dernière
   sauvegarde dans une base de copie, `npm run base:mettre-a-jour -- --sans-bascule --url <copie>`), et vérifier que
   le rechargement s’arrête proprement ou que chaque table concorde.
6. **Si le SQL change** : relevés sur la copie (lignes et valeurs avant/après, à deux dates simulées) et `EXPLAIN ANALYZE`,
   joints à la PR ; abaisser les plafonds des garde-fous (`controle:procedures -- --abaisser`, `controle:calculs-js`).
7. **Construire puis tester l’interface** : `cd web && npx ng build`, puis `npm run e2e:auth` et `npm run e2e:ci`, plus
   `npm run seeds:check` (`e2e:ci` sert `web/dist` tel quel : sans build préalable, c’est un faux vert).
8. **Commit, push, PR** (`gh`) ; attendre les **4 contrôles** (Mode de la PR, API, Site, Interface) ; si la branche est en
   retard, `gh pr update-branch` ; fusionner.
9. **Mettre à jour le Mac** (sans redemander) : sauvegarde `pg_dump` dans `output/sauvegardes/base-avant-<sujet>-<date>.sql` ;
   arrêter le site ; `git pull --ff-only origin main` ; `npm ci` (et `npm ci --prefix web`) seulement si un fichier
   `package-lock.json` a changé ; `npm run base:mettre-a-jour` ; `npm run base:verifier` (`aJour: true`).
10. **Relancer et contrôler** : `nohup npm start` détaché (journal dans `~/Library/Logs/rjs-forecast/`), vérifier
    `http://localhost:3410/api/health` et `http://localhost:4300`, un chargement réel des pages concernées et des relevés
    `psql` en lecture seule. Ne jamais supprimer les bases `rjs_forecast_avant_*`.

## 6.3 Réponse à ta question : saurai-je faire tout cela ?

**Oui**, en suivant ce protocole, et les six garanties sont réunies dans le dépôt :

| Tu demandes | Comment c’est couvert |
|---|---|
| Modifier le code et, quand il faut, les objets de la base | Parties 2 et 3 : objets dans `base-de-donnees/objets/`, mécanisme des procédures, règles du § 3.9 |
| Modifier la **structure et les données** des tables, et les scripts d’installation | `base-de-donnees/schema/declarations.mjs`, `base-de-donnees/installation/recharger.mjs` (arrêt si une colonne qui porte des valeurs disparaît, comparaison ligne à ligne), répétition sur copie des données réelles (étape 5) |
| Repasser tous les tests, dont les tests GitHub | Étapes 3 et 7 : les mêmes contrôles que `.github/workflows/ci.yml` ; la CI rejoue le tout sur PostgreSQL 16 |
| Tester l’installation complète de la base, avec les données | Étapes 4 et 5, puis étape 9 (rechargement réel avec vérification) |
| Tester toute l’application et les parcours de bout en bout avant de livrer | Étape 7, dans un dossier de travail, jamais dans le site réel |
| Commit, PR, fusion, puis rester synchro avec GitHub sur le Mac | Étapes 8 à 10 (`gh` est installé et connecté, mémoire `environnement-nouveau-mac-rjs-forecast`) |

Limites honnêtes : (a) je ne rejoue pas les 4 contrôles de GitHub à ta place, j’attends leur verdict ; (b) l’étape 5 est la
seule qui n’est pas exécutée automatiquement par la CI, je la ferai donc à chaque changement de table ; (c) la mise à jour
du Mac exige que le site soit arrêté ; (d) une évolution touche le socle **ou** une application, jamais les deux dans la
même PR.

---

# Annexes

## A · Les 34 procédures

**Traitement (27)** — `PROC_CL_*` (14) : `bilans`, `bilans_postes`, `bilans_projets`, `bilans_registre`, `bilans_totaux`,
`cloture`, `cloture_impacts`, `cloture_points`, `periodes`, `vie_a_traiter`, `vie_cycle`, `vie_natures`, `vie_projets`,
`vie_resultats`. `PROC_MB_*` (6) : `impact`, `perspectives`, `postes`, `postes_totaux`, `progression_excedent`,
`sommes_periodes`. `PROC_MP_*` (7) : `financement`, `financement_abandon`, `financement_reglements`, `financement_taches`,
`reglements_cycles`, `vie_financement`, `vie_synthese`.
**Lots (3)** : `PROC_CL_lot`, `PROC_MB_lot`, `PROC_MP_lot`.
**Outils (4)** : `outils."PROC_noter_entrees"`, `outils."PROC_noter_resultat"`, `outils."PROC_journaliser"`, `outils."PROC_nettoyer_cache"`.

## B · Les 39 lectures nommées

**12 en `SELECT`** : `monthly`, `projects`, `wealth`, `running`, `cycles`, `allocations`, `operations`, `tasks`,
`overruns`, `payments`, `postings`, `echeances`.
**27 en `CALL`** : `periodes`, `financement`, `financementTaches`, `financementAbandon`, `financementReglements`,
`sommesPeriodes`, `progressionExcedent`, `postes`, `postesTotaux`, `impactBudgets`, `perspectives`, `bilans`,
`bilansProjets`, `bilansPostes`, `bilansTotaux`, `bilansRegistre`, `cloturePoints`, `cloture`, `clotureImpacts`,
`vieCycle`, `vieNatures`, `vieATraiter`, `vieResultats`, `vieProjets`, `vieSynthese`, `vieFinancement`,
`reglementsCycles`.

## C · Rejouer les mesures (lecture seule)

Scripts de l’étude, rangés dans le dossier de travail de la conversation
(`~/.gemini/antigravity/brain/0d4f9423-c2b1-49d5-9179-8faab18b3852/scratch/`) :

| Script | Produit |
|---|---|
| `inventaire-sql.mjs` | procédures, fonctions, vues, tables et lignes par fichier SQL |
| `inventaire-code.mjs` | modules, extensions, commandes, lectures et leurs `pages`, volumes du site, contrôleurs, pages, routes |
| `dependances.mjs` | tables, formules et réglages lus par chaque procédure |
| `bench-procedures.mjs <userId> [passes]` | mesures du § 3.6 (`BEGIN TRANSACTION READ ONLY` … `ROLLBACK`) |

Requêtes de contrôle de la base (à lancer dans une transaction en lecture seule) :
`SELECT count(*) FROM pg_proc …` (fonctions, procédures), `SELECT count(*) FROM "PARAM_tables"` (43),
`npm run base:verifier` (version, tables, garanties, liens).
