# Étude d’architecture — de la base PostgreSQL aux présentations (BPM-Astra, Mon projet de vie)

> **Version 4.0 · 19 décembre 2026 · référence active**
> **État audité** : branche `main` au commit `296a000` — après l’intégralité de la bascule des calculs en base (PR #180–#207), les optimisations procédures/cache (PR #208), le cadre commun autonome et la séparation connexion/contrôleurs/présentation de Mon projet de vie (PR #209–#215), la **Technologie Financement transverse `FN_`** (Jalons F1 à F5, PR #216–#220), la **normalisation des derniers JSONB structurés** (PR #221) et le **verrouillage intégral du cœur PostgreSQL** (PR #222 : 38 FK composites multi-tenant, 16 uniques métier, 56 CHECKs, index partiels sans surcoût d’écriture). Base locale `rjs_forecast` installée par les scripts du dépôt (`version 411b04a1…954f6d8`, `aJour: true`, `94/94` garanties validées, `0` orphelin, `486` empreintes préchauffées).
> **Méthode** : chaque chiffre, objet SQL, route, dépendance et temps d’exécution de cette étude provient d’un inventaire automatique sur le commit `296a000` ou d’une mesure en lecture seule (`BEGIN TRANSACTION READ ONLY … ROLLBACK`) sur la base réelle, entièrement rejouables (annexe D). Les documents existants ont éclairé le métier et l’historique ; aucun n’a été recopié.
> **Lecteurs** : Roosevelt, tout développeur et tout agent IA qui reprend ou fait évoluer le site.

## Historique des versions

| Version | Date | Statut | Fichier | Contenu |
|---|---|---|---|---|
| **4.0** | 2026-12-19 | Active | `docs/ETUDE-ARCHITECTURE-COMPLETE-BASE-A-PRESENTATION.md` | Refonte complète post-PR #215 à #222 (`main` @ `296a000`) : intégration de la Technologie Financement transverse `FN_` (Jalons F1–F5, `10-financement-fn.sql`, 12e module `financement`, 213 routes, 21 extensions / 26 fournisseurs), normalisation des derniers JSONB structurés (49 collections, 844 colonnes, `text[]`, **0 JSONB métier en SQL**), verrouillage intégral du cœur PostgreSQL (38 FK composites `DEFERRABLE`, 16 uniques métier, 56 CHECKs, index partiels) avec benchmark Avant/Après, nouveaux relevés des 27 procédures à chaud avec mémoïsation familiale (`5,50` à `8,55 ms` vs `67`–`73 ms` à froid), architecture front post-PR #211–#214 (`platform/connexion/`, 49 fichiers élagués dans MPV, 0 appel `BpmApi` dans les pages de présentation) et guide pratique de création d’une 3e interface. |
| 3.1 | 2026-12-18 | Archivée | `docs/archives/etude-architecture/ETUDE-ARCHITECTURE-COMPLETE-BASE-A-PRESENTATION-v3.1.md` | Mise à jour post-PR #208 (mémoïsation d’empreintes par famille), post-PR #209/#210 (`platform/cadre.ts`, PRINCE2 dans MPV), post-PR #211 (`connexion.ts`/`composants.ts`) et clôture des écarts E1–E10. |
| 3.0 | 2026-12-18 | Archivée | `docs/archives/etude-architecture/ETUDE-ARCHITECTURE-COMPLETE-BASE-A-PRESENTATION-v3.0.md` | Refonte sur inventaires automatiques (état `81c2481`, PR #207) ; découverte des deux étages de cache ; matrice des dépendances des 27 procédures ; protocole de livraison aligné sur `CLAUDE.md` et la CI. |
| 2.0 | 2026-12-18 | Archivée | `docs/archives/etude-architecture/ETUDE-ARCHITECTURE-COMPLETE-BASE-A-PRESENTATION-v2.0.md` | Vision fonctionnelle étoffée, 6 chaînes verticales (contenait des routes et noms d’objets obsolètes, corrigés dès la v3.0). |
| 1.0 | 2026-12-18 | Archivée | `docs/archives/etude-architecture/ETUDE-ARCHITECTURE-COMPLETE-BASE-A-PRESENTATION-v1.0.md` | Première étude ascendante et descendante, premier banc de mesure. |

## Comment se servir de ce document

| Tu veux… | Va à |
|---|---|
| Comprendre le métier, la pile de technologies (cœur technique → API service → technologies fonctionnelles) et les chiffres exacts | [Partie 1](#partie-1--étude-générale) |
| Comprendre ce que la bascule des calculs en base, le zéro JSONB métier et l’installation rejouée ont apporté | [Partie 2](#partie-2--axe-1--les-calculs-en-base-le-zéro-jsonb-métier-et-linstallation-rejouée) |
| Maîtriser l’architecture en couches autour de la base par sections, les procédures à empreinte, le cache à deux étages et l’équilibre intégrité / performance | [Partie 3](#partie-3--axe-2--les-couches-autour-de-la-base-les-procédures-à-empreinte-et-léquilibre-intégrité--performance) |
| Standardiser ou créer une nouvelle interface sans toucher à la connexion API, et tracer tous les liens de haut en bas jusqu’à PostgreSQL | [Partie 4](#partie-4--axe-3--les-liens-entre-couches-en-partant-du-haut) |
| Vérifier la cohérence de la documentation du dépôt après les PR #216–#222 | [Partie 5](#partie-5--audit-documentaire-et-écarts-v40) |
| **Livrer une évolution** (code, SQL, schéma/données, scripts d’installation, tests, benchmark, CI 4/4, PR, mise à jour du Mac) | [Partie 6](#partie-6--manuel-dévolution-et-protocole-de-livraison) |

## Sommaire

- [Partie 1 · Étude générale](#partie-1--étude-générale)
  - [1.1 Vision fonctionnelle et pile de technologies](#11-vision-fonctionnelle-et-pile-de-technologies)
  - [1.2 Les couches en chiffres (commit `296a000`)](#12-les-couches-en-chiffres-commit-296a000)
  - [1.3 La base de données PostgreSQL : cœur normalisé et verrouillé](#13-la-base-de-données-postgresql--cœur-normalisé-et-verrouillé)
  - [1.4 Le socle technique (niveau 0) et le dossier `shared/`](#14-le-socle-technique-niveau-0-et-le-dossier-shared)
  - [1.5 Le noyau transverse `core` (niveau 1)](#15-le-noyau-transverse-core-niveau-1)
  - [1.6 Les middlewares (niveau 2), la zone `financement` et les 21 extensions](#16-les-middlewares-niveau-2-la-zone-financement-et-les-21-extensions)
  - [1.7 Le module applicatif BPM (niveau 3)](#17-le-module-applicatif-bpm-niveau-3)
  - [1.8 La couche HTTP et le temps réel multi-instances](#18-la-couche-http-et-le-temps-réel-multi-instances)
  - [1.9 Le site Angular 22](#19-le-site-angular-22)
  - [1.10 Sept chaînes verticales de bout en bout](#110-sept-chaînes-verticales-de-bout-en-bout)
  - [1.11 Gouvernance automatisée, tests et intégration continue](#111-gouvernance-automatisée-tests-et-intégration-continue)
- [Partie 2 · Axe 1 — Les calculs en base, le zéro JSONB métier et l’installation rejouée](#partie-2--axe-1--les-calculs-en-base-le-zéro-jsonb-métier-et-linstallation-rejouée)
- [Partie 3 · Axe 2 — Les couches autour de la base, les procédures à empreinte et l’équilibre intégrité / performance](#partie-3--axe-2--les-couches-autour-de-la-base-les-procédures-à-empreinte-et-léquilibre-intégrité--performance)
- [Partie 4 · Axe 3 — Les liens entre couches, en partant du haut](#partie-4--axe-3--les-liens-entre-couches-en-partant-du-haut)
- [Partie 5 · Audit documentaire et écarts (v4.0)](#partie-5--audit-documentaire-et-écarts-v40)
- [Partie 6 · Manuel d’évolution et protocole de livraison](#partie-6--manuel-dévolution-et-protocole-de-livraison)
- [Annexes](#annexes)

---

# Partie 1 · Étude générale

## 1.1 Vision fonctionnelle et pile de technologies

### Le projet de vie

RJS Forecast pilote la vie financière d’une personne ou d’une famille comme un projet structuré. Chaque utilisateur possède **un seul projet de vie**, qui englobe tout le reste :

- un **projet racine** du noyau (`MP_core_projects`) ;
- un **budget de vie** (`MB_budgets`, rôle `life`, unicité garantie par `MB_budgets_life_uniq`), rythmé par un **cycle** calé sur un jour d’ancrage (souvent le jour du salaire) plutôt que sur le mois civil ;
- un **patrimoine** unique (`PT_patrimoines`, garanti par `PT_patrimoines_user_uniq`), qui reçoit à chaque clôture le résultat signé du cycle via `PT_capitalizations` ;
- une **composition BPM** unique (`CL_bpm_compositions`, garantie par `CL_bpm_compositions_user_uniq`) qui relie les trois, et une **liaison de cycle** unique (`CL_cycle_links`, `CL_cycle_links_comp_uniq` : jour d’ancrage, date de début, état `active | to_configure`).

Ces cinq objets naissent ensemble, dans une seule écriture atomique, par la composition `initialUserBundle` (`api/src/modules/bpm/extensions.mjs`), invoquée à la création d’un utilisateur ou à l’inscription (`api/src/modules/users/index.mjs`). Les **projets de la vie** (rénovation, voyage, formation…) sont des projets du noyau (`MP_core_projects`) dotés 1-à-1 d’une enveloppe générique dans la zone Financement (`FN_envelopes`) et reliés à un budget `standard` enfant du budget de vie ; ils sont découpés en **tâches** (`MP_tasks`, heures prévues/passées et jauge financière non bornée).

### Une architecture en trois étages de technologies

Depuis les jalons F1–F5 (PR #216–#220) et le durcissement du cœur (PR #221–#222), le système s’articule explicitement en trois étages cohérents :

1. **La technologie technique du cœur (PostgreSQL + Socle N0)** : un schéma relationnel intégralement typé et verrouillé (49 collections, 844 colonnes, 38 FK composites multi-tenant `DEFERRABLE`, 16 uniques métier, 56 CHECKs, zéro JSONB métier en SQL), un moteur de calculs à empreinte (35 procédures, 24 vues, 126 fonctions SQL, 39 lectures nommées), un installeur transactionnel rejoué de zéro et `ObjectManager` (écriture unique, atomicité, idempotence, partitionnement par utilisateur).
2. **La couche API service & middlewares transverses (N1 `core` + N2 `cycle`, `financement`, `calendar`, `navigation`, `applications`)** : elle reflète fidèlement la technologie du cœur et expose des briques réutilisables sans connaissance des écrans. La première brique transverse métier achevée est la **Technologie Financement `FN_`** : gestion générique d’enveloppes, de ventilations, de dépassements, de demandes et de retours, consommable par n’importe quel type d’objet éligible (`targetType = 'coreProject'` aujourd’hui, d’autres objets demain) sans mélanger projets et financement.
3. **Les technologies fonctionnelles & présentations (N2 métier `budget`/`patrimoine`, N3 applicatif `bpm`, et fronts Angular)** : elles spécialisent les briques techniques (par exemple, `budget` spécialise `financement` pour les projets de la vie et leurs tâches), orchestrent le parcours du cycle, exposent 213 routes HTTP strictement additives et servent des interfaces spécialisées souveraines (**Mon projet de vie** active, **BPM-Astra** archivée, applications autonomes comme **Mes projets PRINCE2**) à travers un connecteur mutualisé (`platform/connexion/`).

### Les principes métier appliqués par le code et la base

| Principe | Ce que vit l’utilisateur | Où le code et la base l’imposent |
|---|---|---|
| Rien n’est inventé | Un stock d’ouverture ou un objectif absent reste « à renseigner », jamais `0 €`. Les suggestions de départ n’ont pas de montant. | Variables à `value: null` (`api/src/modules/bpm/variables.mjs`, `guarded()`), `setupProfile` (`api/src/modules/bpm/principal.mjs`). |
| Date réelle | Un flux compte dans le cycle où il est réellement réglé, jamais dans le futur. Une échéance réglée d’avance ne compte pas deux fois. | `realizedDateOf` → `FUTURE_REALIZATION` (`api/src/modules/budget/guards.mjs`) ; métriques `bpm.recuAvance`, `bpm.payeAvance`, `bpm.soldeAvecAvances`. |
| Réserver n’est pas dépenser | Attribuer une enveloppe, ventiler une part sur une tâche ou autoriser un dépassement n’écrit rien dans le cycle. Seule une charge validée au niveau d’une tâche décrémente sa jauge et impute le cycle ou le patrimoine. | `FN_envelopes`, `FN_envelope_overruns`, `FN_envelope_requests`, `MP_tasks.allocatedShareCents` ; seules les lignes de `VIEW_MP_imputations` imputent. |
| Jauge de tâche non bornée | La jauge d’une tâche (`allocatedShareCents − effectiveSpentCents`) peut descendre sous zéro sans limite en base ; ce sont les règles métier qui gouvernent les droits de dépassement. | `MP_tasks.budgetGaugeCents` volontairement sans contrainte `>= 0` (vérifié par `api/test/financement-schema.test.mjs`). |
| Un seul accord par tâche | Pour changer le montant accordé à une tâche, on retire l’accord puis on en refait un. | `assertNoAccord` → `ONE_ACCORD_PER_TASK` (`api/src/modules/budget/funding-commands.mjs`). |
| Clôture irréversible et figée | Le résultat d’un cycle rejoint le patrimoine une seule fois ; bilan, plafonds (`CL_closure_caps`), projets figés (`CL_closure_projects`) et épargne visée sont figés à la clôture. | `finalizeClosing` (`api/src/modules/bpm/closing.mjs`), unicité `CL_closures_link_period_uniq` + `CL_closures_capitalizationId_uniq`, lecture directe par `12-bilans.sql`. |
| Calculs réglables et uniques | Chaque formule, seuil ou texte se règle dans Réglages, jamais en dur dans un écran. | 104 formules (`PARAM_formules`), 500 réglages simples (`PARAM_reglages`), RJSF Texte Management. |
| Écrans simples, réglages techniques | Les pages des sections restent épurées ; la richesse se pilote dans Réglages. | Mémoire `interface-simple-reglages-techniques`, 18 pages Réglages chargées paresseusement. |

### Les cinq sections métier et les trois zones techniques / transverses

Le catalogue unique `shared/sections.json` (lu par l’API, la base et Angular via `web/src/app/platform/sections.ts`) définit **5 sections utilisateur** (reliées par 9 flux inter-sections) et **3 zones techniques/transverses** :

| Zone / Section | Préfixe | Nature | Ce qu’elle possède (tables de collection) | Module serveur propriétaire |
|---|---|---|---|---|
| Mon quotidien | `MQ_` | Section | `MQ_operations`, `MQ_calendar_preferences` | `budget` (opérations), `calendar` |
| Mes projets | `MP_`, `AA_MP_` | Section | `MP_core_projects`, `MP_tasks` + 18 tables `AA_MP_*` (PRINCE2) | `core`, `applications` |
| Mon budget | `MB_` | Section | `MB_budgets`, `MB_budget_caps`, `MB_recurrences`, `MB_cost_centers`, `MB_charge_categories` | `budget` |
| Patrimoine | `PT_` | Section | `PT_patrimoines`, `PT_capitalizations`, `PT_life_goals` | `patrimoine` |
| Cycles | `CL_` | Section | `CL_bpm_compositions`, `CL_cycle_links`, `CL_cycles`, `CL_closures`, `CL_closure_caps`, `CL_closure_projects`, `CL_closing_decisions` | `bpm` (espace `application.bpm`) |
| **Financement** | **`FN_`** | **Transverse technique** | `FN_envelopes`, `FN_envelope_overruns`, `FN_envelope_requests`, `FN_envelope_returns` | **`financement`** |
| Réglages | `REG_` | Technique | `REG_parameters`, `REG_profile_parameters`, `REG_settings_journal`, `REG_settings_rights`, `REG_settings_snapshots` | `administration` |
| Système | `SY_` | Système | `SY_users`, `SY_credentials`, `SY_creation_requests` | `users`, `object-management` |

### Le cycle, les plafonds, la clôture et le patrimoine

- **Périodes** : clé `AAAA-MM` et identifiant lisible `MMMAA_NNNNN` (`api/src/modules/bpm/cycle-ids.mjs`, table `CL_cycles`). Avant toute clôture, reconfigurer le cycle renumérote les lignes existantes dans une même transaction grâce à la contrainte `CL_cycles_link_period_uniq DEFERRABLE INITIALLY DEFERRED` ; après la première clôture, l’ancrage et l’identifiant sont figés.
- **Prévu, réglé, non réalisé** : une échéance prévue compte dans le reste à payer / à recevoir ; réglée, elle passe dans le reçu ou le dépensé de la période de sa date réelle ; tombée dans une période close sans règlement, elle devient « non réalisée » et sort du résultat (`FUNC_MB_lignes_prevues`, `FUNC_CL_vie_lignes`).
- **Natures de charges** : `indispensable` (poste listé dans `bpm.chargesIndispensables`), `courante` ou `projet` (`FUNC_MB_lignes_reglees`, `12-bilans.sql`).
- **Plafonds par poste (normalisés en PR #221)** : stockés dans `MB_budget_caps` (`(user_id, budgetId, costCenterRef)` unique, états `active | pending | removed`, sans suppression Object Management). Le premier plafond d’un poste récurrent s’initialise au revenu type mensuel (`recurringIncomeCents`) ; un poste sans revenu reste `pending` ; un retrait explicite passe en `removed` et n’est jamais recréé automatiquement (`api/src/modules/budget/structure.mjs`). À la clôture, les plafonds actifs sont figés dans `CL_closure_caps` avec `CL_closures.capsFrozen = true` : un cycle clos se relit toujours avec ses plafonds d’époque.
- **Clôture (décisions normalisées en PR #221)** : en phase `running`, la page « Clôture du cycle » suit les points en quatre groupes (entrées, charges, flux de projets imputés au cycle, décisions de financement). En phase `to_close`, les points se figent (`CYCLE_IN_CLOSING`), le cycle suivant attend (`CYCLE_AWAITING_CLOSURE`) et les reports choisis par l’utilisateur s’enregistrent dans `CL_closing_decisions` (`active | cancelled | applied`). À 100 % et sans contrôle bloquant en échec (`api/src/modules/bpm/closing-checks.mjs`), `finalizeClosing` écrit en une transaction la clôture (scalaires figés, `CL_closure_caps`, `CL_closure_projects`), la capitalisation (`sourceKind = 'closure'`, `sourceId = closure.id`), les opérations reportées (`carriedFrom*` / `carriedTo*`), passe les décisions en `applied` et lève le verrou.
- **Trois chiffres du patrimoine** (`api/src/modules/bpm/metrics.mjs`) : point de départ du cycle (`bpm.patrimoineConstitue`), patrimoine à date (`bpm.patrimoineDisponible`, qui intègre les dépenses validées des projets financés par le patrimoine mais jamais le résultat du cycle en cours) et patrimoine après clôture (`bpm.patrimoineFinPeriode`). Stock d’ouverture (`openingStockCents`, signé) et `openingDate` sont des **champs figés** (`api/src/socle/champs-figes.mjs`, correction par `corrigerChampFige`). Les hypothèses de projection vivent en 6 colonnes scalaires typées sur `PT_patrimoines` (`horizonYears`, `annualReturnPct`, `inflationPct`, `inflationSource`, `contributionCents` signé, `contributionCadence`).

### La Technologie Financement transverse `FN_` et le financement des projets de la vie

La zone **`FN_`** (PR #216–#220) découple complètement le mécanisme d’enveloppe des objets financés :

1. **Enveloppe 1-à-1 (`FN_envelopes`)** : une seule ligne dans `FN_envelopes` représente l’enveloppe attribuée à un objet (`targetType = 'coreProject'`, `funderType = 'budget'`, `funderId`, `fundingSource = 'cycle' | 'patrimoine'`, `amountCents`, `allocationDate`, `status = 'active' | 'abandoned' | 'closed'`). À la création d’un projet de la vie (`core.buildProject`), l’extension `provisionProjectEnvelope` crée son enveloppe et descend `envelopeId` + `envelopeAmountCents` sur la ligne `MP_core_projects` (unicité garantie par `MP_core_projects_envelopeId_uniq`, intégrité par `fk_MP_core_projects_envelopeId`).
2. **Ventilation sur les tâches & jauge non bornée (`MP_tasks`)** : une tâche ne possède pas d’enveloppe ; elle reçoit une part (`allocatedShareCents`) depuis l’enveloppe du projet. Chaque charge validée décrémente sa jauge (`budgetGaugeCents = allocatedShareCents − effectiveSpentCents`, librement négative) et incrémente `effectiveSpentCents`. Le budget restant du projet vaut l’enveloppe moins la somme des parts des tâches (`PROC_FN_enveloppes`, `PROC_FN_ventilations`).
3. **Demandes, dépassements et retours (`FN_envelope_requests`, `FN_envelope_overruns`, `FN_envelope_returns`)** : une demande de part (`requesterType = 'task'`) qui dépasse le disponible passe en `awaiting-life` et ouvre une demande de dépassement liée en croisé (`requestId ↔ overrunId`, contrôlé par FK `DEFERRABLE`). Un seul dépassement `pending` par enveloppe (`FN_envelope_overruns_pending_uniq`), une seule demande ouverte par demandeur (`FN_envelope_requests_open_uniq`), un seul retour par source (`FN_envelope_returns_source_uniq`).
4. **Règlement, facturation et abandon (`PROC_FN_reglements`, `PROC_FN_abandon`)** : `settlementGuard` relit `fnReglements` sur le brouillon modifié avant de valider un règlement ; en fin de cycle, `billProjectOverruns` consolide les dépassements approuvés dans l’enveloppe ; à l’abandon (`abandonProject`), `PROC_FN_abandon` conserve les dépassements nécessaires au déjà réglé et annule le surplus.

### Les applications autonomes et PRINCE2

Trois étages (`docs/sections/README.md`, `docs/APPLICATIONS.md`) : le **grand noyau** (`web/src/app/platform/grand-noyau.ts`), le **cadre commun neutre** (`web/src/app/platform/cadre.ts`, PR #209) et les **applications autonomes** (`web/src/app/sections/<clé>/`). **Mes projets (PRINCE2)** (7 thèmes, 7 processus, 29 produits, 18 tables `AA_MP_*`, 3 vues `04-application-projets.sql`) s’inscrit dans la palette **Mon projet de vie** sur `/mes-projets` (PR #210) sans aucune dépendance vers `astra/`.

### Les moteurs transverses

- **Réglages** (`api/src/modules/administration/`, `web/src/app/reglages/`) : 500 réglages simples, 104 formules, droits par famille, journal, clichés restaurables et réglages par profil (`REG_*`).
- **Formules** : syntaxe lisible (`pourcentage(bpm.resultatPeriode, bpm.revenus)`), moteur partagé `shared/calc/formula.mjs`, compilateur SQL à liste blanche `shared/calc/formula-sql.mjs`, exécuté nativement dans les procédures (§ 2.2) — formules financement renommées de façon pérenne sous `financement.*` (Jalon F2).
- **RJSF Texte Management** : moteur pur `shared/rjsf-texte/moteur.mjs`, catalogues JSON `api/src/socle/rjsf-texte/`, phrases entières à trous typés, variantes par interface via l’en-tête `x-interface`.
- **Calendrier** (`api/src/modules/calendar/`) : trois instances (`budgetPatrimoine`, `noyau`, `patrimoine`) déclarées par `calendarDefaults`.
- **Météo** (`api/src/modules/bpm/meteo.mjs`) et **parcours du cycle** (`api/src/modules/bpm/parcours.mjs`) : cinq étapes (`preparer`, `vivre`, `projets`, `cloturer`, `patrimoine`) calculées côté serveur pour toutes les interfaces.

---

## 1.2 Les couches en chiffres (commit `296a000`)

```mermaid
flowchart TB
  P["Présentations Angular 22<br/>Mon projet de vie (active) · BPM-Astra (archive) · Mes projets PRINCE2"]
  CONN["Connecteur mutualisé platform/connexion/<br/>contrôlé AST contre routes-api.json en CI"]
  H["Couche HTTP et temps réel<br/>213 routes (110 GET, 103 écritures) · SSE /api/changes · LISTEN/NOTIFY"]
  B["N3 · module applicatif BPM<br/>7 natures · 36 métriques · 24 lectures · 12 commandes · 81 routes"]
  M["N2 · middlewares<br/>métier : budget, patrimoine · technique : cycle<br/>transverses : financement (FN_), calendar, navigation, applications"]
  C["N1 · noyau transverse core<br/>projets (MP_core_projects) et tâches (MP_tasks)"]
  S["N0 · socle : Object Management, DataManager, réglages, textes<br/>users · administration · object-management"]
  D[("PostgreSQL rjs_forecast<br/>115 tables · 49 collections · 844 colonnes · 24 vues · 127 fonctions<br/>35 procédures · 38 FK composites · 16 uniques · 56 CHECK · 0 JSONB métier SQL")]
  P --> CONN --> H --> B --> M --> C --> S --> D
  B --> C
  B --> S
  M --> S
```

| Couche | Emplacement | Mesures exactes (inventaire du 19/12/2026 @ `296a000`) |
|---|---|---|
| Base PostgreSQL | `base-de-donnees/` + `rjs_forecast` | 20 fichiers SQL (**6 256 lignes**) ; **115 tables** (49 collections dans `PARAM_tables` + 12 `PARAM_` + 54 `<SEC>_ent_*`/`<SEC>_res_*`) ; **844 colonnes** cataloguées ; **24 vues** ; **126 fonctions déclarées** (**127** en base avec `outils."FUNC_version_code"()`) ; **35 procédures** ; **0 déclencheur** ; **242 objets** dans `PARAM_objets_sql` ; **39 lectures nommées** (27 `CALL`, 12 `SELECT`) ; **225 index** ; **94 garanties validées** (**56 `CHECK` + 38 FK composites `DEFERRABLE`**) + **16 index/contraintes uniques métier** ; `0` non validée, `0` orphelin ; `486` empreintes préchauffées ; `24 Mo` |
| Scripts d’installation | `base-de-donnees/{schema,installation,scripts}/` | 8 fichiers, **2 753 lignes** : `recharger.mjs` 1 061, `declarations.mjs` 929, `installer.mjs` 293, `base.mjs` 149, `preparer.mjs` 142, `base-essai.mjs` 112, `tables-de-base.mjs` 34, `version.mjs` 33 |
| Contrats partagés | `shared/` | formules (`shared/calc/`), textes (`shared/rjsf-texte/`), sections (`shared/sections.json`), cibles sémantiques (`shared/targets.mjs`), `navigation-preview-csp.json`, contrat TypeScript `shared/api/contracts.d.mts` |
| Socle N0 | `api/src/socle/` | Object Management, `DataManager` + `sgbd.mjs` + `pg-payload.mjs` + `pg-screens.mjs`, réglages, calculs, textes, authentification, manifeste de build |
| Modules | `api/src/modules/` | **12 modules**, **84 fichiers**, **15 679 lignes** ; **21 extensions** (**26 fournisseurs**) ; **1 composition** ; **23 variables** ; **36 métriques** |
| HTTP | `api/src/http.mjs` (521 lignes) | **213 routes** (203 de modules + 10 de la couche HTTP : 110 GET, 103 écritures) ; **39 écritures** sous contrat exécutable (`ecritures-api.json`) |
| Site Angular | `web/src/app/` | **343 exports** sous contrat (`interface-site.json`) ; `platform/connexion/` mutualisé (13 fichiers) ; Mon projet de vie élagué (182 fichiers hors specs) ; archive BPM-Astra gelée (177 + 14 fichiers) |
| Tests & outillage | `api/test/`, `web/src/`, `e2e/`, `scripts/` | **99 fichiers** de tests API (`96,30 %` lignes) ; **172** fichiers de specs Angular dont 39 archivés (**133 exécutés**) ; **4 parcours E2E** en CI ; **35 scripts** `.mjs` |

---

## 1.3 La base de données PostgreSQL : cœur normalisé et verrouillé

### Tables par préfixe (base vivante `rjs_forecast`, 115 tables)

| Préfixe | Tables | Détail exact |
|---|---:|---|
| `AA_` | 18 | 9 catalogues `AA_MP_ref_*` + 9 tables d’instance PRINCE2 (`AA_MP_dossiers` … `AA_MP_roles`) |
| `CL_` | 35 | **7 collections** (`CL_bpm_compositions`, `CL_cycle_links`, `CL_cycles`, `CL_closures`, `CL_closure_caps`, `CL_closure_projects`, `CL_closing_decisions`) + 28 tables `CL_ent_*` / `CL_res_*` (14 procédures) |
| `FN_` | 12 | **4 collections** (`FN_envelopes`, `FN_envelope_overruns`, `FN_envelope_requests`, `FN_envelope_returns`) + 8 tables `FN_ent_*` / `FN_res_*` (4 procédures) |
| `MB_` | 17 | **5 collections** (`MB_budgets`, `MB_budget_caps`, `MB_recurrences`, `MB_cost_centers`, `MB_charge_categories`) + 12 tables `MB_ent_*` / `MB_res_*` (6 procédures) |
| `MP_` | 8 | **2 collections** (`MP_core_projects`, `MP_tasks`) + 6 tables `MP_ent_*` / `MP_res_*` (3 procédures) |
| `MQ_` | 2 | **2 collections** (`MQ_operations`, `MQ_calendar_preferences`) |
| `PT_` | 3 | **3 collections** (`PT_patrimoines`, `PT_capitalizations`, `PT_life_goals`) |
| `REG_` | 5 | **5 collections** (`REG_parameters`, `REG_profile_parameters`, `REG_settings_journal`, `REG_settings_rights`, `REG_settings_snapshots`) |
| `SY_` | 3 | **3 collections** (`SY_users`, `SY_credentials`, `SY_creation_requests`) |
| `PARAM_` | 12 | `PARAM_store`, `PARAM_tables`, `PARAM_colonnes`, `PARAM_journal`, `PARAM_limites`, `PARAM_partitions`, `PARAM_objets_sql`, `PARAM_lectures`, `PARAM_formules`, `PARAM_reglages` (déclarées par `tables-de-base.mjs`) + `PARAM_empreintes`, `PARAM_lancements` (créées par `08-procedures.sql`) |
| **Total** | **115** | dont **49 collections** inscrites dans `PARAM_tables` |

Chaque table de collection porte les colonnes techniques `id` (clé primaire), `user_id`, `revision`, `ord` et `_forecast_json_nulls`, puis une colonne typée par champ métier (`date`, `timestamptz`, `bigint`, `integer`, `numeric`, `boolean`, `text`, `text[]` natif pour `sourceOperationIds` et `tags`). Les seuls JSONB résiduels sont purement techniques (traces `provenance`/`lastChange`, snapshots d’audit `bilan`/`figures`/`calculation`/`journey` de `CL_closures`, payloads système `REG_*` / `SY_*` / `MQ_calendar_preferences`) : **plus aucun JSONB métier n’est parsé dans aucun des 20 fichiers SQL**.

### Les vingt fichiers d’objets SQL (`base-de-donnees/objets/`)

| Fichier | Lignes | Proc. | Fonct. | Vues | Tables | Rôle |
|---|---:|---:|---:|---:|---:|---|
| `00-filtres.sql` | 72 | | 16 | | | Prédicats standard (`FUNC_MQ_mouvement_regle`, `FUNC_FN_enveloppe_active`, `FUNC_MP_tache_terminee`…) et `outils."FUNC_dans_periode"` |
| `00-regles.sql` | 61 | | 9 | | | Règles unitaires : date d’imputation, écart, référence de poste, source de financement (`MP` et `FN`), trésorerie, moyenne mensuelle |
| `01-relations.sql` | 108 | | | 7 | | Vues de jointure (`VIEW_MB_budgets`, `VIEW_MP_taches`, `VIEW_MQ_mouvements`, `VIEW_CL_clotures` sur `CL_closure_projects`…) |
| `02-calculs.sql` | 141 | | | 12 | | Vues de calcul (`VIEW_MP_imputations`, `VIEW_MB_plafonds` sur `MB_budget_caps`, `VIEW_PT_patrimoine`, `VIEW_CL_bilans`…) |
| `03-lectures.sql` | 201 | | | | | 39 lectures nommées (27 `CALL`, 12 `SELECT`) ; lu par l’installateur vers `PARAM_lectures` |
| `04-application-projets.sql` | 23 | | | 3 | | Vues PRINCE2 (`VIEW_MP_dossiers`, `VIEW_MP_livrables`, `VIEW_MP_qualite`), installées si les tables `AA_MP_*` existent |
| `05-controles.sql` | 126 | | | 2 | | `VIEW_PARAM_garanties` (`CHECK` + `FK`), `VIEW_PARAM_orphelins` (couvre l’ensemble des 38 liens du cœur) |
| `06-echeances.sql` | 65 | | 5 | | | Échéancier : occurrences des récurrences, fenêtre jusqu’à `jour + 3 ans` |
| `07-cycles.sql` | 56 | | 7 | | | Arithmétique des périodes (rang, début, fin, clé, identifiant `MMMAA_NNNNN`) |
| `08-procedures.sql` | 313 | 6 | 9 | | 4 | Mécanisme commun, boîte à outils (`FUNC_entrees_famille`, `FUNC_jeton_memoisation`, `FUNC_figer_entrees`, `PROC_nettoyer_cache`), `PROC_CL_periodes`, `PROC_CL_lot` |
| `09-reglages.sql` | 103 | | 11 | | | Réglages typés (`FUNC_reglage_*`) et formules traduites en SQL (`FUNC_formule_appliquee`, `FUNC_formule_arrondie`) |
| `10-financement-fn.sql` | 834 | 5 | 10 | | 8 | Moteur générique zone Financement (`FN_`) : enveloppes, ventilations/jauges, abandon, règlements ; `PROC_FN_lot` |
| `11-budget.sql` | 408 | 3 | 5 | | 4 | Sommes par période (`SET jit = off`), progression de l’excédent ; `PROC_MB_lot` |
| `12-bilans.sql` | 1 030 | 5 | 15 | | 10 | Lignes du registre et cinq facettes des bilans (100 % relationnel sur `CL_closure_caps` / `CL_closure_projects` / scalaires) |
| `13-cloture.sql` | 638 | 3 | 9 | | 6 | Cadre, points, comptes et impacts de clôture (sur `CL_closing_decisions` et `MQ_operations.carriedFrom*`/`carriedTo*`) |
| `14-projet-de-vie.sql` | 886 | 5 | 13 | | 10 | Page projet de vie : cycle, natures, échéances à traiter, résultats, projets |
| `15-projets-finances.sql` | 372 | 2 | 5 | | 4 | Synthèse des projets de la vie, financement sur 12 cycles |
| `16-postes.sql` | 380 | 2 | 5 | | 4 | Postes, plafonds courants (`MB_budget_caps`) et figés (`CL_closure_caps`), totaux |
| `17-perspectives.sql` | 314 | 2 | 5 | | 4 | `PROC_MB_impact`, `PROC_MB_perspectives` |
| `18-reglements-cycles.sql` | 125 | 2 | 2 | | 2 | `PROC_MP_reglements_cycles`, `PROC_MP_lot` |
| **Total** | **6 256** | **35** | **126** | **24** | **56** | + 1 index (`PARAM_lancements_procedure`) ; **242 objets** dans `PARAM_objets_sql` ; **127 fonctions** en base avec `outils."FUNC_version_code"()` |

### Intégrité native PostgreSQL (PR #222)

- **38 clés étrangères composites multi-tenant `DEFERRABLE INITIALLY DEFERRED`** (`(user_id, col) → parent(user_id, id)`) couvrant toutes les sections (`SY_`, `MQ_`, `MB_`, `MP_`, `PT_`, `CL_`, `FN_`) : une transaction peut écrire dans n’importe quel ordre (y compris références croisées `FN_envelope_requests ↔ FN_envelope_overruns` et `CL_closures ↔ PT_capitalizations`) et PostgreSQL rejette au `COMMIT` tout lien cassé ou inter-utilisateurs (`23503`).
- **16 index / contraintes uniques métier** garantissant nativement les invariants (`MB_budgets_life_uniq`, `MB_budgets_coreProjectId_uniq`, `PT_patrimoines_user_uniq`, `CL_bpm_compositions_user_uniq`, `CL_cycle_links_comp_uniq`, `CL_cycles_link_period_uniq` en `DEFERRABLE INITIALLY DEFERRED`, `CL_closures_link_period_uniq`, `CL_closures_capitalizationId_uniq`, etc.).
- **56 garanties `CHECK`** (listes fermées synchronisées avec le code par `api/test/garanties.test.mjs`, montants positifs, plage `anchorDay BETWEEN 1 AND 31`, ordre chronologique `firstDate <= endDate` et `periodStart <= periodEnd`), posées `NOT VALID` puis validées par l’installateur.
- **État mesuré** : **94/94** garanties validées dans `VIEW_PARAM_garanties`, **0** lien cassé dans `VIEW_PARAM_orphelins`. Inventaire complet par table en annexe C.

---

## 1.4 Le socle technique (niveau 0) et le dossier `shared/`

### La gestion des données (`api/src/socle/data/`)

- **Partitions par utilisateur** : une requête ne charge que sa partition et la partition système (`DataManager.within`, `api/src/socle/data/data-manager.mjs`), en cache LRU borné (`SOCLE_PARTITION_CACHE`, 2 000 par défaut), avec `withinSystem` pour les lectures système seules.
- **État immuable & sérialisation** : l’état publié est gelé en profondeur ; les écritures sont sérialisées par partition, avec rejeu jusqu’à 12 tentatives sur `PERSISTENCE_CONFLICT` (y compris conversion du code PostgreSQL `40P01` deadlock).
- **Un seul import de `pg` dans tout `api/src/`** : exclusivement `api/src/socle/data/engines/sgbd.mjs`. Les lectures nommées passent par `pg-screens.mjs` sur le même pool ; le typage bidirectionnel (dont `text[]` natif depuis la PR #221) vit dans `pg-payload.mjs`.
- **Vérification stricte à l’ouverture** : aucune DDL au runtime ; refus de démarrer si `@installation` dans `PARAM_store` diffère de `versionInstallation()`, ou si une table/colonne manque dans `PARAM_tables` / `PARAM_colonnes`.

### Object Management (`api/src/socle/object-management/object-manager.mjs`)

Toute écriture métier passe par `om.command(action, ctx, input, fn, { creation })` : idempotence obligatoire des créations (`requestKey` 8–200 car. + SHA-256 dans `SY_creation_requests`, purge 30 jours), contrôle propriétaire (`om.owned`) et concurrence optimiste (`expectedRevision`), brouillon paresseux CoW, audit profond `isDeepStrictEqual` (`UNTRACKED_WRITE`, principe P2), contrôle runtime des lectures déclarées (`P4`), journalisation séquencée (`PARAM_journal`) et mode simulation sans écriture (`om.simulate`). Object Management est **append-only** : les entités normalisées évoluent par états (`MB_budget_caps.state`, `CL_closing_decisions.state`) plutôt que par suppression physique.

### Réglages, formules, textes et manifeste

- À l’ouverture, `api/src/socle/index.mjs` synchronise (sans DDL) les traductions SQL d’origine dans `PARAM_formules` (104 formules) et les réglages simples dans `PARAM_reglages` (500 réglages).
- `api/src/socle/manifest.mjs` consomme `api/generated/socle-manifest.json` (`SOCLE_USE_MANIFEST=1` ou production, gelé en RAM) pour un découplage complet API ↔ sources Angular (DEC-02).

### Le dossier `shared/`

Contrats neutres partagés sans import `web/ → api/` : `shared/calc/{formula,formula-sql}.mjs`, `shared/rjsf-texte/{moteur.mjs,dictionnaire-du-socle.json}`, `shared/sections.json`, `shared/targets.mjs`, `shared/navigation-preview-csp.json`, `shared/api/contracts.d.mts`.

---

## 1.5 Le noyau transverse `core` (niveau 1)

`api/src/modules/core/` (4 fichiers, 586 lignes) gère exclusivement `coreProject` (`MP_core_projects`, portant `envelopeId` et `envelopeAmountCents` depuis F1/F4) et `task` (`MP_tasks`, portant `allocatedShareCents`, `effectiveSpentCents`, `budgetGaugeCents`). Il ignore budgets, cycles, financement et patrimoine ; les niveaux supérieurs s’y branchent par **6 extensions** sans dépendance ascendante :

- `provisionProjectEnvelope` (`budget`) : provisionne 1-à-1 l’enveloppe `FN_envelopes` à la naissance de tout projet hors racine de vie ;
- `coreProjectContext` (`budget`, `patrimoine`, `bpm`) : enrichit les vues projet et leurs parcours ;
- `taskContext` (`bpm`) : qualifie une tâche ;
- `taskMoveGuard` (`budget`) : refuse de déplacer une tâche qui porte des engagements financiers ;
- `onTaskStatusChange` (`budget`) : déclenche le retour attendu vers le budget de vie lorsqu’une tâche passe à `done` ;
- `onCoreProjectChange` (`budget`) : synchronise le nom du budget standard quand le projet est renommé.

Commandes : `createCoreProject`, `updateCoreProject`, `createTask`, plus 5 mutations de tâche via `mutateTask` (`updateTask`, `changeTaskStatus`, `setTaskTime`, `attachTask`, `detachTask`). Lectures nommées : `operations` / `tasks` (`core` déclare `tasks` et `projects`).

---

## 1.6 Les middlewares (niveau 2), la zone `financement` et les 21 extensions

| Module | Niveau | Rôle (P6) | Dépend de | Natures | Lectures | Variables | Commandes | Fichiers / Lignes |
|---|---:|---|---|---:|---:|---:|---:|---:|
| `users` | 0 | transverse | — | 2 | 0 | 0 | 6 | 1 / 268 |
| `administration` | 0 | transverse | — | 0 *(5 `REG_*`)* | 0 | 0 | 10 | 3 / 915 |
| `object-management` | 0 | transverse | — | 0 | 0 | 0 | 0 | 1 / 74 |
| `core` | 1 | noyau | users | 2 | 2 | 0 | 3 *(+5 tâche)* | 4 / 586 |
| `cycle` | 2 | `technique` | — | 0 | 0 | 0 | 0 | 5 / 262 |
| **`financement`** | **2** | **`transverse`** | **users** | **4** | **4** | **0** | **12** | **7 / 1 513** |
| `calendar` | 2 | `transverse` | users | 1 | 0 | 0 | 2 | 5 / 913 |
| `navigation` | 2 | `transverse` | — | 0 | 0 | 0 | 1 | 1 / 101 |
| `applications` | 2 | `transverse` | users, core | 18 | 0 | 0 | 3 | 1 / 241 |
| `budget` | 2 | `metier` | users, core, cycle, financement | 6 | 7 | 13 | 27 | 17 / 3 562 |
| `patrimoine` | 2 | `metier` | users, core, cycle | 3 | 2 | 3 | 4 | 6 / 775 |
| `bpm` | 3 | application | users, core, budget, patrimoine, calendar, financement | 7 | 24 | 7 *(36 métr.)* | 12 | 33 / 6 469 |
| **Total** | | | | **43 natures** *(+5 `REG_*` + `SY_creation_requests` = 49 tables)* | **39** | **23** *(36 métr.)* | **80** | **84 / 15 679** |

Règles P1–P6 vérifiées à l’enregistrement (`Registry.register`) et par AST (`api/test/principles.test.mjs`) : aucune dépendance ascendante, deux middlewares `metier` (`budget`, `patrimoine`) ne dépendent jamais l’un de l’autre, le middleware `technique` (`cycle`) ne sert que les middlewares métier, et tout import inter-modules passe par la façade publique `../<dep>/api.mjs` (P3).

### Les 21 extensions distinctes et leurs 26 fournisseurs

| Extension | Consommée par | Fournie par | Rôle |
|---|---|---|---|
| `provisionProjectEnvelope` | `core` | `budget` | Crée l’enveloppe `FN_envelopes` 1-à-1 à la naissance d’un projet |
| `financementTargets` | `financement` | `budget` | Adaptateur `coreProject` : cible, descente `envelopeId`/`envelopeAmountCents`, parts de tâches, déclenchement des retours |
| `financementPeriod` | `financement` | `bpm` | Période du cycle contenant une date pour dater la facturation `FN_` |
| `coreProjectContext` | `core` | `budget`, `patrimoine`, `bpm` | Enrichit les vues projet et leurs parcours |
| `taskContext` | `core` | `bpm` | Qualifie une tâche |
| `taskMoveGuard` | `core` | `budget` | Refuse de déplacer une tâche financée |
| `onTaskStatusChange` | `core` | `budget` | Effets de complétion (retour attendu au budget de vie) |
| `onCoreProjectChange` | `core` | `budget` | Synchronise le nom du budget standard |
| `operationGuard` | `budget` | `budget`, `bpm` | Bloque écriture sur projet abandonné, période close ou cycle en clôture |
| `recurrenceGuard` | `budget` | `bpm` | Bloque récurrence touchant un cycle verrouillé |
| `settlementGuard` | `budget` | `budget` | Contrôle part de tâche et enveloppe au règlement via `fnReglements` |
| `fundingPeriod` | `budget` | `bpm` | Période du cycle pour la datation des dépassements et `PRJ-03` |
| `recurringIncomeCents` | `budget` | `bpm` | Revenu type mensuel pour initialiser `MB_budget_caps` |
| `rootHolders` | `budget` | `patrimoine` | Objets tenant une racine `coreProject` (`BUD-BR-01`) |
| `lifeAnchor` | `patrimoine` | `budget` | Expose `{ id, coreProjectId }` du budget de vie sans dépendance P6 |
| `champsFiges` | socle (`champs-figes.mjs`) | `patrimoine` | Déclare `openingStock` et `openingDate` comme champs figés |
| `calendarDefaults` | `calendar` | `core`, `patrimoine`, `bpm` | Configurations livrées des trois calendriers |
| `calendarSources` | `calendar` | `bpm` | Natures virtuelles (`bpmReglement`, `bpmTache`, `bpmRendezVous`) |
| `metricContext` | `administration` | `bpm` | Contexte de calcul des métriques |
| `compteDuUser` | `administration` | `users` | Rôle et libellé d’un compte sans dépendance vers `users` |
| `userSummary` | `users` | `bpm` | Résumé utilisateur enrichi (composition, état du cycle) |

**Composition** : `initialUserBundle` (fournie par `bpm`, appelée par `users`).

---

## 1.7 Le module applicatif BPM (niveau 3)

`api/src/modules/bpm/` (33 fichiers, 6 469 lignes) compose `users`, `core`, `financement`, `budget`, `patrimoine` et `calendar`. Il possède **7 natures** (`bpmComposition`, `cycleLink`, `cyclePeriod`, `closure`, plus les 3 natures normalisées `closureCap`, `closureProject`, `closingDecision`), déclare **24 lectures**, **7 variables**, les **36 métriques**, **11 extensions** et la composition `initialUserBundle`, et expose **81 routes** (38 % de l’API).

- **12 commandes** : `setupProject`, `prepareComposition`, `configureCycle`, `openCycles`, `closePeriod`, `closingDecision`, `finalizeClosing`, `updateVision`, `createLifeProject`, `createBpmProject`, `createBpmTask`, `adoptProject`.
- **36 métriques** évaluées sur **23 variables** (13 `budget`, 3 `patrimoine`, 7 `bpm`) : Période (12), Budget initial (9), Budget récurrent (3), Plafonds (2), Projets de la vie (4), Patrimoine (6). Chaque variable lit un lot préparé par la base ; aucune ne recalcule.
- **Grandes lectures composées** : `lifeManagement` (`life.mjs`), parcours, météo, clôture, bilans, projets, règlements par cycle, perspectives — elles assemblent les lignes issues de PostgreSQL, les métriques et les phrases RJSF (**0 calcul métier JS** dans `bpm`, vérifié par `controle:calculs-js`).

---

## 1.8 La couche HTTP et le temps réel multi-instances

- **213 routes** (`api/test/contrat/routes-api.json`) : `users` 4, `administration` 43, `object-management` 11, `core` 12, `cycle` 1, `calendar` 6, `navigation` 3, **`financement` 15**, `budget` 17, `patrimoine` 2, `bpm` 81, `applications` 8, couche HTTP 10 (**110 GET**, **103 écritures**, dont **39 écritures critiques** sous contrat exécutable `api/test/contrat/ecritures-api.json`).
- **Contexte & sécurité** : `within(userId, handler, { screens: chemin })` et `withinSystem` ; en-têtes `x-user-id`, `x-interface`, `x-client-id` ; `requestKey` et `expectedRevision` dans le corps ; contrôle `Host` / `Origin` / `Sec-Fetch-Site`, cookie de session `HttpOnly; SameSite=Lax; Secure` ou `Bearer` HMAC-SHA256, `scrypt` + `verifyDecoy`, throttling partagé `PARAM_limites`, CSP à nonce cryptographique par requête dans `scripts/site-server.mjs`, métriques admin `/api/admin/runtime`.
- **Temps réel multi-instances (DEC-01)** : `GET /api/changes` (SSE), diffusion `SYSTEM_PARTITION` (`userId: null`) à tous les flux, relais inter-instances PostgreSQL `LISTEN`/`NOTIFY` par schéma (client dédié `keepAlive`, reconnexion exponentielle + `resync`), plafonds `SOCLE_MAX_SSE = 1 000` et `SOCLE_MAX_SSE_PER_USER = 10`, fermeture automatique à la révocation de session.

---

## 1.9 Le site Angular 22

Angular 22.2 (100 % standalone, zoneless natif, signaux, TypeScript strict, Vitest). Volumes hors tests (`.ts`, `.html`, `.scss`) au commit `296a000` :

| Dossier (`web/src/app/`) | Fichiers | Lignes | Rôle |
|---|---:|---:|---|
| `bpm/` | 177 | 28 360 | **Archive BPM-Astra** : gelée, exclue des tests (39 specs), doit seulement compiler |
| `mon-projet-de-vie/` | 182 | 22 689 | **Interface active** : sa copie élaguée de `bpm/` (136 fichiers de code, −49 fichiers retirés en PR #212) + **46 fichiers propres** (cadre, parcours, 6 contrôleurs sans rendu, pages) |
| `calendar/` | 49 | 9 430 | Calendrier paramétrable |
| `reglages/` | 36 | 6 578 | Section technique Réglages (18 pages chargées paresseusement) |
| `presentation/` | 28 | 5 135 | Couche de styles partagée (`[data-interface-frame]`) |
| `plan/` | 20 | 4 025 | Plan du site et espaces de travail |
| `core/` | 24 | 3 954 | Client `Api` (485 lignes), session, `DataChanges`, formats, textes RJSF |
| **`platform/`** | **25** | **3 358** | Contrats d’application, `grand-noyau.ts`, `cadre.ts` (PR #209), **`connexion/`** (connecteur BPM mutualisé, PR #214), `sections.ts`, `target.ts`, `source-link.ts` |
| `navigation/` | 19 | 3 255 | Navigation system |
| `shared/` | 19 | 3 169 | Composants transverses |
| `sections/` | 38 | 2 317 | 5 applications autonomes (`quotidien`, `projets` PRINCE2, `budget`, `patrimoine`, `cycles`) |
| `admin/` | 7 | 1 799 | Administration |
| `astra/` | 14 | 1 448 | Cadre et 5 parties de l’archive BPM-Astra |
| `middleware/`, `projects/`, `tasks/`, `object-management/`, `home/`, racine | 22 | 5 246 | Interfaces techniques du socle et point d’entrée |

---

## 1.10 Sept chaînes verticales de bout en bout

1. **Inscription et naissance du projet de vie** : `POST /api/auth/register` (`requestKey`) → `users.register` → `om.command('register', …, { creation: true })` → `initialUserBundle` crée en une transaction `SY_users`, `SY_credentials`, `MP_core_projects`, `MB_budgets` (`life`), `PT_patrimoines`, `CL_bpm_compositions`, `CL_cycle_links`, `CL_cycles` initial → toutes les FK composites vérifiées au `COMMIT` → lots relus → SSE/NOTIFY.
2. **Création d’un projet de la vie et cycle de vie d’enveloppe `FN_`** *(nouvelle chaîne F1–F5)* : `POST /api/bpm/life-projects` → `core.buildProject` → extension `provisionProjectEnvelope` crée `FN_envelopes` (`targetType = 'coreProject'`) et descend `envelopeId` sur `MP_core_projects` → `budget.buildStandardBudget` crée le budget standard → `allocateProjectBudget` / `PUT /api/financement/envelopes/:id` met à jour `FN_envelopes.amountCents` et `MP_core_projects.envelopeAmountCents` sans écrire dans le cycle → ventilation sur tâche (`setTaskShare`) met à jour `MP_tasks.allocatedShareCents` et recalcule `budgetGaugeCents` → `PROC_FN_lot` rafraîchit `fnEnveloppes` et `fnVentilations`.
3. **Saisie d’une dépense de tâche au-delà de sa part** : aperçu optionnel `POST /api/bpm/operations/preview` (`ROLLBACK`) → `POST /api/bpm/operations` → `createOperation` → `operationGuard` → `settlementGuard` relit le **seul lot** `financementReglements` (`fnReglements`) sur le brouillon modifié via `#apercuDe` (`[nom]`, PR #208) → sans `fund: true`, refus `OVERRUN_AUTHORIZATION_REQUIRED` avec le manque exact ; avec `fund: true`, part et dépassement créés dans `FN_envelope_requests` / `FN_envelope_overruns` dans la même transaction → décrément de `MP_tasks.budgetGaugeCents` (librement négative) et cumul `effectiveSpentCents` → `COMMIT` + relecture lots + SSE.
4. **Ouverture de « Mon quotidien »** : `GET /api/bpm/life-management` (`x-interface: mon-projet-de-vie`) → `within(userId, …, { screens: '/api/bpm/life-management' })` → si la vue possède déjà les lots de cette révision/jour, **0 requête SQL** ; sinon `BEGIN REPEATABLE READ READ ONLY`, `FUNC_figer_entrees()`, `CALL PROC_*` en mode `total` avec mémoïsation familiale (`outils."FUNC_entrees_famille"`) → `lifeManagement` assemble 6 volets sans calcul → `mpv-quotidien.controller.ts` alimente `mpv-quotidien.page.ts` qui ne fait qu’afficher.
5. **Clôture du cycle** : `GET /api/bpm/closing` (`cloturePoints`, `cloture`, `clotureImpacts`) → reports écrits dans `CL_closing_decisions` (`POST /api/bpm/closing/decisions`) → `POST /api/bpm/closing/finalize` contrôle 100 % et les checks bloquants, puis écrit en une transaction `CL_closures` (scalaires figés + `sourceOperationIds text[]`), `CL_closure_caps`, `CL_closure_projects`, `PT_capitalizations` (`sourceKind = 'closure'`, `sourceId`), opérations reportées (`carriedFrom*`/`carriedTo*`), passe les `CL_closing_decisions` en `applied` et lève le verrou.
6. **Changement d’une formule dans Réglages** : `PUT /api/admin/parameters/:key` → validation, compilation SQL (`shared/calc/formula-sql.mjs`) et écriture dans `PARAM_formules` dans la même transaction → vues en mémoire marquées périmées → seules les procédures dont l’empreinte consomme cette formule recalculent.
7. **Demande de part, dépassement, facturation, abandon** : `POST /api/bpm/project-budgets/:id/requests/:taskId` → `POST /api/bpm/task-budget-requests/:id/decision` (si manque, crée `FN_envelope_overruns` lié en croisé `requestId ↔ overrunId` grâce aux FK `DEFERRABLE`) → `POST /api/bpm/overruns/:id/decision` → `POST /api/bpm/overruns/bill` → `POST /api/bpm/project-budgets/:id/abandon` (`fnAbandon` conserve le nécessaire au réglé et annule le surplus).

---

## 1.11 Gouvernance automatisée, tests et intégration continue

### CI GitHub (`.github/workflows/ci.yml`) : 4 jobs obligatoires sur `main`

| Job | Durée observée (PR #222) | Contenu |
|---|---:|---|
| **Mode de la PR** | ~7 s | `scripts/mode-pr.mjs` : séparation stricte `socle` vs `application` (sauf étiquette `transition-socle`) |
| **Site** | ~1 min 29 s | `npm run lint`, `npm run test:web` (133 specs exécutées, plancher couverture), `npm run build` + `socle:manifest` |
| **Interface** | ~7 min 26 s | Serveur de production (`SOCLE_USE_MANIFEST=1`), Chromium : `e2e:auth` (5/5) + `e2e:ci` (31/31) |
| **API** | ~19 min 43 s | PostgreSQL 16 : installation base vide (`base:installer` + `base:verifier`), 99 fichiers tests API + couverture (`96,30 %` lignes / `86,96 %` branches / `92,58 %` fonctions), `api:check`, `contrat`, 15 garde-fous `controle:*` / `vocabulaire` / `styles:*`, `seeds:check` (5/5) |

### Dossiers de travail sur le Mac

| Dossier | Rôle | Règle impérative |
|---|---|---|
| `~/Developer/RJS_Forecast_Socle` (`main`) | **Site réel** (`api/data/site.env` → `rjs_forecast`) | Uniquement `git pull`, `base:sauvegarder`, `base:mettre-a-jour`, `base:verifier`, `base:preparer`, `build` et relance détachée. **Jamais de tests, seeds ni E2E ici.** |
| `~/Developer/RJS_Forecast_Travail/*` | **Worktrees isolés** (sans `site.env`) | Tous les développements, tests (`SOCLE_PG_URL_ESSAIS`), répétitions sur copie jetable, builds et PRs. |

---

# Partie 2 · Axe 1 — Les calculs en base, le zéro JSONB métier et l’installation rejouée

## 2.1 Parcours complet : de la bascule SQL au cœur relationnel verrouillé (PR #180 → #222)

| Vague | PRs | Ce qui a été transformé |
|---|---|---|
| **Vague 1 · Bascule des calculs en base** (16–18/12) | #180 → #207 | Lectures nommées (`socle.lecture`), PostgreSQL seul moteur (#191), installation à part sans DDL dans `api/` (#193), garde-fou `controle:calculs-js` (#194), formules compilées en SQL (#195), bascule complète des familles (`10` à `18`) : **113 calculs JS ramenés à 1** (horizon météo), **70 contrôles de type ramenés à 0**. |
| **Vague 2 · Optimisations cache & présentations** (18/12) | #208 → #215 | Mémoïsation familiale des empreintes (−37 % à chaud), relecture brouillon ciblée (`[nom]`), `base:preparer` / `base:nettoyer`, cadre autonome `platform/cadre.ts`, scission `connexion.ts`/`composants.ts`, connecteur mutualisé `platform/connexion/` contrôlé en CI, abandon définitif du Lot 4. |
| **Vague 3 · Technologie Financement `FN_`** (19/12) | #216 → #220 | Zone transverse `FN_` (4 tables, `10-financement-fn.sql`, `PROC_FN_lot`, module N2 `financement`, 15 routes `/api/financement/*`), enveloppe 1-à-1 projet, jauge tâche non bornée, retrait complet des tables/colonnes legacy (`MP_project_overruns`, `MP_task_budget_requests`, 12 colonnes de `MB_budgets`). |
| **Vague 4 · Normalisation JSONB & verrouillage cœur** (19/12) | #221 → #222 | 4 nouvelles tables normalisées (`MB_budget_caps`, `CL_closure_caps`, `CL_closure_projects`, `CL_closing_decisions`), scalaires typés, `text[]` natif, retrait de 15 colonnes mortes, **0 JSONB métier en SQL**, puis **38 FK composites multi-tenant**, **16 uniques métier**, **56 CHECKs** et index partiels sans perte de perf. |

## 2.2 Ce que la bascule en base + le zéro JSONB métier ont fait gagner

1. **Une seule vérité calculée pour toutes les couches et toutes les interfaces.** BPM-Astra, Mon projet de vie, les 36 métriques, les gardes de commandes et les applications autonomes lisent les mêmes lignes produites par les 27 procédures. Aucune divergence de formule ou d’arrondi n’est possible entre deux écrans.
2. **Des formules administrables exécutées nativement en SQL.** `outils."FUNC_formule_appliquee"` et `outils."FUNC_formule_arrondie"` injectent la traduction SQL en vigueur (produite par le compilateur à liste blanche `shared/calc/formula-sql.mjs`) dans une seule requête ensembliste — environ 250× plus rapide qu’un appel ligne à ligne, vérifiée en concordance JS/SQL par `api/test/formules-en-base.test.mjs`.
3. **Zéro parsing JSONB métier dans le moteur SQL (PR #221).** Avant la PR #221, `01-relations`, `02-calculs`, `11-budget`, `12-bilans`, `13-cloture`, `14-projet-de-vie`, `16-postes` et `17-perspectives` désérialisaient `capsCents`, `objectives`, `closingPlan`, `carriedFrom`/`carriedTo` et `bilan -> 'projects'` à chaque exécution via `jsonb_each_text` et `jsonb_array_elements`. Désormais, 100 % des requêtes SQL travaillent sur des colonnes scalaires typées et des jointures indexées (`MB_budget_caps`, `CL_closure_caps`, `CL_closure_projects`, `CL_closing_decisions`), avec 0 écart bit-à-bit prouvé sur 14 vues/fonctions × 18 profils réels.
4. **Des gardes transactionnelles qui voient l’état futur sans le valider.** Une commande qui consulte un lot sur son brouillon modifié obtient le calcul exact de PostgreSQL sur cet état via une transaction annulée (`#apercuDe`, 1 seul lot relu), sans aucun simulateur JavaScript parallèle.
5. **Un contrat de types et d’intégrité appliqué par le SGBD lui-même.** 56 `CHECK`, 38 FK composites multi-tenant `DEFERRABLE` et 16 uniques métier garantissent qu’aucune écriture (API, script, migration) ne peut créer d’orphelin, de fuite inter-utilisateurs, de doublon de clôture/cycle/budget de vie ou de montant négatif interdit.
6. **Observabilité et diagnostic hors du site.** Chaque procédure s’exécute directement depuis `psql` ou DBeaver ; `PARAM_empreintes`, `PARAM_lancements`, `VIEW_PARAM_garanties` et `VIEW_PARAM_orphelins` exposent toute la santé du moteur en lecture seule.
7. **Prêt pour le multi-instances.** Les résultats calculés et l’invalidation par empreinte vivent en PostgreSQL : toutes les instances d’API partagent le même cache et survivent instantanément à un redémarrage.

## 2.3 Coûts réels et parades en place

| Coût | Réalité mesurée | Parade active |
|---|---|---|
| Volume SQL | 6 256 lignes sur 20 fichiers (`12-bilans.sql` : 1 030 lignes, `10-financement-fn.sql` : 834) | Commentaire fonctionnel obligatoire par requête (`CLAUDE.md`), filtres mutualisés (`00-filtres.sql`), relevés bit-à-bit à chaque PR |
| SQL dynamique (`format()`) | Assemblage de formules dans les procédures | Compilateur strict à liste blanche (`shared/calc/formula-sql.mjs`), longueur/profondeur bornées, 0 concaténation de saisie utilisateur |
| Rechargement à chaque changement de schéma | La mise à jour demande l’arrêt bref du site (~5–15 s sur `24 Mo`) | `base:mettre-a-jour` atomique avec sauvegarde `pg_dump` préalable et conservation de l’ancienne base (`rjs_forecast_avant_*`) |
| Dépendance complète à PostgreSQL | Toute la logique calculée est en PL/pgSQL 16 | Choix architectural assumé (PostgreSQL seul moteur depuis la PR #191) |

## 2.4 L’installation rejouée de zéro en une transaction (`installer.mjs`)

`base-de-donnees/installation/installer.mjs` (293 lignes) refuse toute base non vide et exécute l’installation complète en **une seule transaction `BEGIN … COMMIT`** (tout ou rien) :

1. Création des 10 tables techniques `PARAM_` (`tables-de-base.mjs`).
2. Création des **49 tables de collection** (`declarations.mjs`), de leurs colonnes métier typées, de leurs index (`CORE_INDEXES`, partiels `WHERE col IS NOT NULL` sur FK clairsemées), des contraintes `UNIQUE (user_id, id)` sur les 15 parents de FK (`CORE_TENANT_UNIQUE`), des 16 index/contraintes uniques métier (`CORE_BUSINESS_INDEXES`, dont `DEFERRABLE INITIALLY DEFERRED` sur `CL_cycles`), et peuplement de `PARAM_tables`, `PARAM_colonnes` (844 colonnes) et `COMMENT ON COLUMN`.
3. *(En mise à jour uniquement)* Exécution de `rechargerDepuis(ancienneUrl, client, plan)` (`recharger.mjs`, 1 061 lignes) **dans la même transaction**.
4. Pose et validation des **94 garanties** (`poserGaranties` : 56 `CHECK` + 38 `FOREIGN KEY … DEFERRABLE INITIALLY DEFERRED`), posées `NOT VALID` puis validées sous `SAVEPOINT` : toute donnée historique fautive reste visible dans `VIEW_PARAM_garanties` (`validee = false`) sans perdre une ligne ni bloquer la reprise.
5. Installation des **20 fichiers SQL** dans l’ordre de `FICHIERS` sous verrou consultatif (`pg_advisory_xact_lock`), réglage d’autovacuum agressif (`scale_factor = 0.05`, `threshold = 20`) sur toutes les tables de cache (`*_ent_*`, `*_res_*`, `PARAM_empreintes`), et peuplement de `PARAM_objets_sql` (242) et `PARAM_lectures` (39).
6. Écriture de la **version d’installation** (SHA-256 de tous les `.sql` et `.mjs` de `base-de-donnees/{objets,schema,installation}`) dans `PARAM_store` (`@installation`) et `outils."FUNC_version_code"()`.

Conséquence directe : **un octet modifié dans un objet SQL ou un script d’installation change la version**, oblige la réinstallation propre (refus au démarrage sinon) et invalide automatiquement toutes les empreintes de cache.

## 2.5 Mise à jour d’une base vivante : réinstaller puis recharger (`recharger.mjs`)

`npm run base:mettre-a-jour` (`base-de-donnees/scripts/base.mjs`) :
1. Refuse si une autre connexion active tient la base (le site doit être arrêté).
2. Sauvegarde la base via `pg_dump` dans `base-de-donnees/sauvegardes/` (hors Git).
3. Installe `<base>_neuve` à partir de zéro avec les scripts à jour et recharge toutes les données métier + `PARAM_partitions`, `PARAM_journal`, `PARAM_store` dans la même transaction :
   - **Garde-fou anti-perte** : toute colonne supprimée qui porte encore une valeur non nulle (et n’est pas explicitement migrée par une transformation déclarée comme `COLONNES_MIGREES_FN` ou `COLONNES_NORMALISEES_JSONB`) **interrompt immédiatement le rechargement** (prouvé par les tests `financement-schema.test.mjs` et `normalisation-jsonb.test.mjs`).
   - **Migrations idempotentes intégrées** : backfill `FN_*` depuis une sauvegarde pré-F1 ou F4 (`peuplerFinancement`), normalisation des anciens JSONB vers les 4 tables + colonnes scalaires + `text[]` (`peuplerNormalisationJsonb`). Sur une base déjà à jour, aucun backfill ne s’exécute (copie directe).
   - **Vérification cryptographique par table** : après copie de chaque table, `recharger.mjs` compare le nombre de lignes et l’empreinte `md5` de toutes les valeurs (avec conversion `jsonb → text[]` si le type a évolué), puis resynchronise les séquences `ord`.
   - **Exclusion des caches** : `PARAM_empreintes`, `PARAM_lancements`, `PARAM_formules`, `PARAM_reglages` et les 54 tables `<SEC>_ent_*` / `<SEC>_res_*` ne sont pas recopiés (les formules/réglages sont réécrits à l’ouverture et les caches préchauffés par `base:preparer`).
4. Vérifie `<base>_neuve` (`base:verifier`), puis échange atomiquement les noms : l’ancienne base est **toujours conservée** sous `rjs_forecast_avant_<AAAAMMJJ_HHMM>` (20 bases archivées aujourd’hui sur le Mac).

## 2.6 Où l’installation est rejouée et verdict sur l’axe 1

```mermaid
flowchart LR
  SRC["base-de-donnees/<br/>20 SQL + 8 scripts d'installation"]
  CI["CI GitHub (job API)<br/>base vide : base:installer + base:verifier"]
  ESSAI["99 tests API + 5 seeds + 4 E2E<br/>schémas jetables essai_* via base-essai.mjs"]
  REPET["Répétition avant PR<br/>copie jetable de rjs_forecast + diff bit-à-bit"]
  MAC["Mac production après fusion<br/>base:mettre-a-jour + base:verifier + base:preparer"]
  BOOT["Démarrage de l'API<br/>contrôle SHA-256 @installation"]
  SRC --> CI
  SRC --> ESSAI
  SRC --> REPET
  SRC --> MAC
  SRC --> BOOT
```

**Verdict axe 1.** Rejouer l’installation complète sur base vierge à chaque test, chaque CI et chaque livraison supprime toute dérive entre scripts d’installation, code SQL et code applicatif : il n’existe aucune « migration historique empilée » susceptible de diverger d’une installation neuve. L’angle mort identifié en v3.0 (tester le rechargement sur les données réelles avant fusion) est désormais couvert par le protocole systématique de **répétition sur copie jetable de `rjs_forecast`** appliqué sur toutes les PRs schéma/SQL (#216 à #222).

---

# Partie 3 · Axe 2 — Les couches autour de la base, les procédures à empreinte et l’équilibre intégrité / performance

## 3.1 La base réplique les sections ; les interfaces les mélangent

La base de données ne suit jamais la géométrie d’un écran : elle réplique les **5 sections métier** (`MQ_`, `MP_`, `MB_`, `PT_`, `CL_`) et les **3 zones techniques/transverses** (`FN_`, `REG_`, `SY_`). Une page comme « Mon quotidien » ou « Clôture du cycle » combine les données de 4 à 6 sections à la fois ; ajouter une nouvelle présentation (ou réorganiser Mon projet de vie) ne touche donc **jamais** le schéma de stockage.

Les procédures respectent la même règle de propriété : leur préfixe (`PROC_CL_*`, `PROC_FN_*`, `PROC_MB_*`, `PROC_MP_*`) désigne la section propriétaire du résultat produit, même quand leur fonction d’entrées lit des tables de plusieurs sections.

## 3.2 Les couches au-dessus du cœur

```mermaid
flowchart BT
  D[("Cœur PostgreSQL par sections<br/>49 tables · 94 garanties · 35 procédures · 39 lectures")]
  E["sgbd.mjs · pg-payload.mjs · pg-screens.mjs<br/>unique import de pg dans api/src"]
  DM["DataManager (N0)<br/>partitions LRU · vues immuables · cache lots RAM · brouillons CoW"]
  OM["Object Management (N0)<br/>om.command · atomicité · idempotence · audit P2 · contrôle P4"]
  L["socle.lecture(state, nom)<br/>seul accès aux données calculées"]
  C["N1 · core (projets, tâches)"]
  MT["N2 transverses & technique<br/>financement (FN_) · cycle · calendar · navigation · applications"]
  MM["N2 middlewares métier<br/>budget · patrimoine"]
  B["N3 applicatif<br/>BPM (36 métriques, 24 lectures, 81 routes)"]
  D --> E --> DM
  DM --> OM
  DM --> L
  OM --> C
  OM --> MT
  OM --> MM
  OM --> B
  L --> C
  L --> MT
  L --> MM
  L --> B
```

- **Écriture** : exclusivement via `om.command` (0 DDL dans `api/`, contrôlé par `controle:procedures`).
- **Lecture calculée** : exclusivement via `socle.lecture(state, nom)` (`.get()`, `.par()`, `.toutes()`). Un lot manquant lève `LOTS_ABSENTS` : zéro calcul de repli en JavaScript.
- **Déclaration des 39 lectures** : `bpm` (24), `budget` (7), `financement` (4 : `fnEnveloppes`, `fnVentilations`, `fnAbandon`, `fnReglements`), `core` (2), `patrimoine` (2). Leurs requêtes SQL résident dans `03-lectures.sql` et sont cataloguées dans `PARAM_lectures`.

## 3.3 Anatomie d’une procédure à empreinte (35 procédures)

Chacune des **27 procédures de traitement** (14 `PROC_CL_*`, 4 `PROC_FN_*`, 6 `PROC_MB_*`, 3 `PROC_MP_*`) suit rigoureusement le même patron :

| Composant | Rôle |
|---|---|
| `FUNC_<SEC>_<traitement>(profil, jour)` | Le calcul pur en une requête ensembliste ; mêmes colonnes typées que la table de résultats |
| `FUNC_<SEC>_<traitement>_entrees(profil)` | Liste exhaustive et ordonnée (`sorte`, `id`, `valeurs`) de tout ce dont le calcul dépend : lignes/colonnes utiles, `outils."FUNC_formule_sql"(clé)` pour chaque formule et réglages lus |
| `FUNC_<SEC>_<famille>_entrees_communes(profil)` | Entrées partagées d’une famille, mémoïsées le temps de la transaction par `outils."FUNC_entrees_famille"` (PR #208) |
| `<SEC>_ent_<traitement>` / `<SEC>_res_<traitement>` | Tables d’entrées et de résultats enregistrés (autovacuum réglé `0.05 / 20`) |
| `PROC_<SEC>_<traitement>(profil, jour, mode, INOUT resultat refcursor, INOUT issue, INOUT empreinte)` | Orchestre les 3 modes : `entrees`, `total` (`reutilise` ou `recalcule`), `enregistrer` (`deja_enregistre` ou `enregistre` sous verrou consultatif `FUNC_verrou`) |
| `PROC_<SEC>_lot` | 4 lots de section (`PROC_CL_lot`, `PROC_FN_lot`, `PROC_MB_lot`, `PROC_MP_lot`), invoqués par `base:preparer` |

**Calcul d’empreinte** : `outils."FUNC_empreinte"(params, entrees)` = `md5(version_code § 'jour=' || jour § agrégat_entrées)`. Elle est **infaillible** : dès que le code SQL, le jour, une ligne lue, une formule ou un réglage change, l’empreinte diffère et un résultat périmé ne peut jamais être servi.

## 3.4 Cycle de lecture, d’écriture et des deux étages de cache

```mermaid
sequenceDiagram
  autonumber
  participant H as http.mjs
  participant DM as DataManager.within
  participant SD as screen-data (Étage 1 RAM)
  participant PG as pg-screens · PostgreSQL (Étage 2 Disque)
  H->>DM: within(userId, handler, screens = chemin GET)
  DM->>SD: lots déclarés pour ce chemin déjà attachés (même révision + jour) ?
  alt Étage 1 chaud (cas courant)
    SD-->>DM: 0 requête SQL
  else Étage 1 froid (redémarrage, autre instance, après écriture/réglage)
    SD->>PG: BEGIN REPEATABLE READ READ ONLY + FUNC_figer_entrees()
    loop chaque lecture manquante
      PG->>PG: CALL PROC_* 'total' (FUNC_entrees_famille mémoïsé → reutilise ou recalcule)
    end
    PG-->>SD: lots typés attachés à la vue immuable
    PG-)PG: arrière-plan groupé 1 TX REPEATABLE READ : 'enregistrer' + PROC_journaliser
  end
  DM->>H: handler lit socle.lecture(state, nom)
```

- **Étage 1 (RAM par instance, `screen-data.mjs`)** : clé `(vue immuable / révision, jour)`. Absorbe 100 % des GET répétés sur une même révision (**0 requête SQL**). Invalidé à l’écriture, au changement de jour, à l’éviction LRU ou à un changement de réglage (`perimes`).
- **Étage 2 (PostgreSQL partagé, `<SEC>_res_*` + `PARAM_empreintes`)** : clé `(procédure, profil, empreinte)`. Sert instantanément après un redémarrage, sur une autre instance HTTP, après éviction LRU, ou après une écriture qui ne touche pas la famille de la procédure.
- **Écritures & brouillons** : depuis la PR #208, une garde qui lit un lot sur un brouillon modifié (`#apercuDe`) ne relit que **ce seul lot `[nom]`** (au lieu des 39). Au `COMMIT`, `sgbd.commit` relit les 39 lots dans la même transaction avec `outils."FUNC_figer_entrees"()` (mémoïsation familiale active), attache le résultat à la nouvelle vue, puis regroupe tous les enregistrements `enregistrer` d’un profil dans **une seule transaction `REPEATABLE READ` en arrière-plan** (dédupliquée par `(userId, day, procedure, empreinte)` et journalisée dans `PARAM_lancements`).

## 3.5 Mesures v4.0 des 27 procédures à empreinte (post-PR #208, #220, #221, #222)

**Protocole reproductible (lecture seule)** : le 19/12/2026 sur `rjs_forecast`, 5 transactions indépendantes `BEGIN TRANSACTION READ ONLY` + `SELECT outils."FUNC_figer_entrees"()` appelant les **27 procédures** dans l’ordre (exactement comme `prepareScreens` / `commit`), suivi d’un `ROLLBACK` (0 écriture, 0 modification de `PARAM_lancements`). Médiane des 5 passes, aller-retour local (`0,084 ms`) retiré. Deux profils réels : **Roosevelt** (`170` lignes de résultats) et **Camille Martin** (`39` opérations, `21` tâches, `2` clôtures, `296` lignes de résultats), tous deux préchauffés (`issue = 'reutilise'` sur 27/27).

> **Lecture du tableau** : grâce à la mémoïsation familiale (PR #208), la **première** procédure d’une famille calcule l’agrégat d’entrées communes (~`0,5` à `1,1 ms`), puis les suivantes de la même famille le lisent en mémoire GUC (`0,01` à `0,08 ms`, soit **×30 à ×200** par rapport au calcul pur !).

| Procédure (triée par coût de calcul pur décroissant) | Chaud TX Roosevelt (ms) | Lecture `res` (ms) | Calcul pur Roosevelt (ms) | Gain Roosevelt | Chaud TX Camille (ms) | Calcul pur Camille (ms) | Gain Camille | Lignes (R / C) |
|---|---:|---:|---:|---:|---:|---:|---:|---:|
| `PROC_CL_bilans_totaux` *(famille bilans)* | 0,04 | 0,03 | 8,02 | ×200,5 | 0,00 | 9,11 | >×200 | 1 / 1 |
| `PROC_CL_bilans` *(1re famille bilans)* | 0,86 | 0,04 | 7,01 | ×8,2 | 0,63 | 8,00 | ×12,7 | 1 / 3 |
| `PROC_CL_cloture_impacts` *(famille clôture)* | 0,04 | 0,07 | 5,82 | ×145,5 | 0,00 | 5,56 | >×200 | 6 / 6 |
| `PROC_MP_vie_synthese` *(famille vie projets)* | 0,06 | 0,08 | 5,49 | ×91,5 | 0,00 | 5,04 | >×200 | 1 / 1 |
| `PROC_FN_ventilations` *(famille `FN_`)* | 0,11 | 0,06 | 3,43 | ×31,2 | 0,07 | 4,43 | ×63,3 | 5 / 19 |
| `PROC_CL_vie_projets` *(charge `FN_`)* | 1,11 | 0,06 | 3,32 | ×3,0 | 0,89 | 3,93 | ×4,4 | 1 / 1 |
| `PROC_CL_cloture_points` *(famille clôture)* | 0,15 | 0,09 | 3,25 | ×21,7 | 0,00 | 3,20 | >×200 | 15 / 0 |
| `PROC_CL_vie_natures` *(famille vie)* | 0,08 | 0,09 | 2,94 | ×36,8 | 0,06 | 3,20 | ×53,3 | 15 / 28 |
| `PROC_MB_sommes_periodes` *(1re famille budget)* | 0,56 | 0,06 | 2,66 | ×4,8 | 0,59 | 1,85 | ×3,1 | 78 / 126 |
| `PROC_FN_reglements` *(famille `FN_`)* | 0,05 | 0,03 | 2,55 | ×51,0 | 0,00 | 3,02 | >×200 | 0 / 0 |
| `PROC_MB_postes_totaux` *(famille postes)* | 0,03 | 0,08 | 2,28 | ×76,0 | 0,01 | 2,76 | ×276,0 | 2 / 5 |
| `PROC_CL_bilans_registre` *(famille bilans)* | 0,02 | 0,00 | 2,16 | ×108,0 | 0,00 | 2,18 | >×200 | 1 / 0 |
| `PROC_MB_postes` *(1re famille postes)* | 0,99 | 0,04 | 2,14 | ×2,2 | 0,75 | 2,67 | ×3,6 | 20 / 40 |
| `PROC_CL_bilans_postes` *(famille bilans)* | 0,06 | 0,01 | 2,04 | ×34,0 | 0,00 | 2,52 | >×200 | 5 / 8 |
| `PROC_FN_abandon` *(famille `FN_`)* | 0,05 | 0,04 | 1,94 | ×38,8 | 0,00 | 2,38 | >×200 | 0 / 0 |
| `PROC_FN_enveloppes` *(famille `FN_`)* | 0,09 | 0,04 | 1,86 | ×20,7 | 0,04 | 2,28 | ×57,0 | 1 / 12 |
| `PROC_CL_cloture` *(1re famille clôture)* | 0,76 | 0,03 | 1,83 | ×2,4 | 0,49 | 1,95 | ×4,0 | 1 / 1 |
| `PROC_CL_bilans_projets` *(famille bilans)* | 0,05 | 0,01 | 1,49 | ×29,8 | 0,00 | 1,58 | >×200 | 1 / 0 |
| `PROC_CL_vie_a_traiter` *(1re famille vie)* | 0,52 | 0,05 | 1,44 | ×2,8 | 0,35 | 1,38 | ×3,9 | 1 / 1 |
| `PROC_CL_vie_cycle` *(famille vie)* | 0,05 | 0,06 | 1,36 | ×27,2 | 0,00 | 1,36 | >×200 | 2 / 5 |
| `PROC_MB_perspectives` *(famille perspectives)* | 0,01 | 0,03 | 1,08 | ×108,0 | 0,00 | 1,11 | >×200 | 1 / 1 |
| `PROC_MP_vie_financement` *(1re famille vie projets)* | 0,45 | 0,02 | 0,75 | ×1,7 | 0,32 | 0,82 | ×2,6 | 4 / 15 |
| `PROC_CL_vie_resultats` | 0,73 | 0,03 | 0,66 | ×0,9 | 0,55 | 0,67 | ×1,2 | 2 / 3 |
| `PROC_MP_reglements_cycles` | 0,48 | 0,01 | 0,65 | ×1,4 | 0,04 | 0,72 | ×18,0 | 0 / 0 |
| `PROC_MB_impact` *(1re famille perspectives)* | 1,06 | 0,03 | 0,51 | ×0,5 | 0,71 | 0,52 | ×0,7 | 4 / 15 |
| `PROC_MB_progression_excedent` *(famille budget)* | 0,01 | 0,00 | 0,35 | ×35,0 | 0,00 | 0,37 | >×200 | 0 / 0 |
| `PROC_CL_periodes` | 0,13 | 0,04 | 0,17 | ×1,3 | 0,00 | 0,13 | >×200 | 2 / 5 |
| **Total (27 procédures)** | **8,55** | **1,13** | **67,20** | **×7,9** | **5,50** | **72,74** | **×13,2** | **170 / 296** |

**Progrès mesuré depuis la v3.0** : le coût total à chaud des 27 procédures est passé de **13,25 ms** (v3.0, gain ×5,5) à **8,55 ms** sur Roosevelt (**×7,9**, temps mur transaction `15,35 ms` avec 81 allers-retours réseau inclus) et **5,50 ms** sur Camille (**×13,2**, temps mur `12,07 ms`), soit une **baisse supplémentaire de 35 % à 58 %** grâce à la mémoïsation familiale (PR #208) et à la suppression du parsing JSONB en SQL (PR #221).

## 3.6 Matrice des dépendances des 27 procédures (inventaire automatique @ `296a000`)

Tables et vues lues par la fonction d’entrées de chaque procédure (récursivement via `FUNC_entrees_famille`) :

| Famille | Procédures | Tables / vues lues | Formules | Réglages |
|---|---|---|---:|---|
| Bilans | `PROC_CL_bilans`, `_postes`, `_projets`, `_registre`, `_totaux` | `CL_bpm_compositions`, `CL_closure_caps`, `CL_closure_projects`, `CL_closures`, `CL_cycle_links`, `FN_envelope_overruns`, `FN_envelope_requests`, `FN_envelopes`, `MB_budget_caps`, `MB_budgets`, `MB_cost_centers`, `MB_recurrences`, `MP_core_projects`, `MP_tasks`, `MQ_operations`, `SY_users` | 16 | — |
| Clôture | `PROC_CL_cloture`, `_points`, `_impacts` | `CL_bpm_compositions`, `CL_closing_decisions`, `CL_closures`, `CL_cycle_links`, `FN_envelope_overruns`, `FN_envelope_requests`, `FN_envelopes`, `MB_budgets`, `MB_cost_centers`, `MB_recurrences`, `MP_core_projects`, `MQ_operations` | 4 | — |
| Projet de vie | `PROC_CL_vie_a_traiter`, `_cycle`, `_natures` | `CL_bpm_compositions`, `CL_closures`, `CL_cycle_links`, `FN_envelopes`, `MB_budget_caps`, `MB_budgets`, `MB_cost_centers`, `MB_recurrences`, `MP_core_projects`, `MQ_operations`, `SY_users` | 2 | — |
| | `PROC_CL_vie_resultats` | `CL_bpm_compositions`, `CL_closures`, `CL_cycle_links`, `CL_cycles`, `FN_envelopes`, `MB_budgets`, `MB_recurrences`, `MP_core_projects`, `MP_tasks`, `MQ_operations` | 9 | `seuil.epargne.atteinte` |
| | `PROC_CL_vie_projets` | Famille Projet de vie + Famille `FN_` + `VIEW_MP_imputations` | 19 | `seuil.horizon.engage` |
| **Financement `FN_`** | `PROC_FN_enveloppes`, `_ventilations`, `_abandon`, `_reglements` | `FN_envelopes`, `FN_envelope_overruns`, `FN_envelope_requests`, `FN_envelope_returns`, `MB_budgets`, `MB_recurrences`, `MP_core_projects`, `MP_tasks`, `MQ_operations` | 16 | `seuil.horizon.engage` |
| Projets financés | `PROC_MP_vie_synthese`, `_financement` | Famille `FN_` + Famille Sommes + `CL_bpm_compositions`, `VIEW_MP_imputations` | 30 | `seuil.horizon.engage` |
| Sommes budget | `PROC_MB_sommes_periodes`, `_progression_excedent` | `CL_closures`, `CL_cycle_links`, `CL_cycles`, `FN_envelopes`, `MB_budgets`, `MB_recurrences`, `MP_core_projects`, `MP_tasks`, `MQ_operations` | 7 | — |
| Postes | `PROC_MB_postes`, `_totaux` | `CL_bpm_compositions`, `CL_closure_caps`, `CL_closures`, `CL_cycle_links`, `CL_cycles`, `MB_budget_caps`, `MB_budgets`, `MB_cost_centers`, `MB_recurrences`, `MQ_operations`, `SY_users`, `VIEW_MP_imputations` | 8 | — |
| Perspectives | `PROC_MB_impact`, `_perspectives` | Famille Postes + `PT_life_goals` | 6 | — |
| Isolées | `PROC_CL_periodes` (`CL_cycle_links`, `CL_cycles`, 0 formule) ; `PROC_MP_reglements_cycles` (`CL_bpm_compositions`, `CL_closures`, `CL_cycle_links`, `CL_cycles`, `VIEW_MP_imputations`, 0 formule) | | | |

Notice : les fonctions d’entrées filtrent aux **lignes utiles** (une dépense du budget de vie ne touche pas les empreintes des 4 procédures `PROC_FN_*` ni `PROC_CL_periodes`).

## 3.7 Équilibre intégrité / performance (benchmark Avant / Après PR #222)

Pour verrouiller tout le cœur (`+27` FK composites, `+8` uniques métier, `+15` CHECKs) **sans dégrader les performances**, quatre choix techniques ont été appliqués dans `declarations.mjs` et `installer.mjs` :

1. **Aucune contrainte `UNIQUE (user_id, id)` superflue** sur les tables feuilles chaudes qui ne sont jamais parentes d’une FK (`MQ_operations`, `PT_life_goals`, `CL_cycles`, `MB_budget_caps`, `CL_closure_*`, `FN_envelope_returns`).
2. **Suppression de 4 index redondants** (`MP_core_projects_envelopeId`, `MB_budgets_coreProjectId`, `CL_cycles_cycleLinkId`, `CL_closures_cycleLinkId`), déjà couverts par le préfixe gauche de leur index unique métier.
3. **Index partiels `WHERE col IS NOT NULL`** sur toutes les FK nullables clairsemées (`MQ_operations.{taskId, recurrenceId, costCenterId, categoryId}`, `MB_recurrences.{taskId, costCenterId, categoryId}`, `MB_budgets.parentBudgetId`, `MB_cost_centers.budgetId`, `FN_envelope_overruns.requestId`, `FN_envelope_requests.overrunId`) : zéro entrée B-tree écrite pour les `NULL`.
4. **Contraintes `CHECK` purement CPU (zéro I/O)** et FK / unicité de cycles en `DEFERRABLE INITIALLY DEFERRED`.

| Indicateur mesuré (copie jetable de `rjs_forecast`, 18 profils réels) | Avant PR #222 | Après PR #222 | Évolution |
|---|---:|---:|---:|
| Garanties validées (`CHECK` + FK composites `DEFERRABLE`) | 41 + 11 (52) | **56 + 38 (94)** | **×3,5 FK, +15 CHECK** |
| Index sur `MQ_operations` (table la plus chaude) | 7 (112 Ko) | **7 (104 Ko)** | **0 index ajouté, −8 Ko** |
| Taille totale de tous les index de la base | 4 960 Ko | **3 200 Ko** | **−35,5 %** |
| Préchauffage complet `PROC_*_lot` (18 profils) | 271,5 ms | **273,7 ms** | +0,8 % (neutre) |
| `FUNC_CL_bilans` / `FUNC_MB_postes` (plus gros profil, médiane) | 7,59 / 2,45 ms | **7,64 / 2,55 ms** | Neutre |
| **500 INSERT `MQ_operations` en 1 TX (avec 5 FK)** | **4,87 ms** | **4,49 ms** | **−7,8 % (plus rapide)** |
| **500 UPDATE hors-FK sur `MQ_operations`** | **5,20 ms** | **3,68 ms** | **−29,2 % (plus rapide)** |
| **500 UPDATE colonne FK sur `MQ_operations`** | **5,99 ms** | **2,96 ms** | **−50,6 % (plus rapide)** |
| **1 INSERT unitaire + COMMIT (moyenne 50 TX)** | **0,26 ms** | **0,25 ms** | **−3,8 % (plus rapide)** |
| Durée CI GitHub (API / E2E) | 21m11s / 8m41s | **19m43s / 7m26s** | **−88 s / −75 s** |

**Enseignement clé** : les index partiels sur les 4 FK clairsemées de `MQ_operations` ont supprimé jusqu’à 4 écritures B-tree par opération courante, ce qui compense largement la vérification B-tree de `u_MB_budgets_user_id` au `COMMIT` : **on gagne simultanément en sécurité des données et en vitesse d’écriture**.

## 3.8 Règles impératives à suivre pour toute évolution

1. Tout nouveau calcul sur les données est une procédure `PROC_<SEC>_<traitement>` au mécanisme commun, ajoutée au lot de sa section (`PROC_CL_lot`, `PROC_FN_lot`, `PROC_MB_lot`, `PROC_MP_lot`).
2. La fonction d’entrées lit **tout** ce dont le calcul dépend (colonnes, `outils."FUNC_formule_sql"`, `outils."FUNC_reglage_*"`), et **rien d’autre**, dans un ordre déterministe ; les entrées communes d’une famille passent par `outils."FUNC_entrees_famille"`.
3. Zéro parsing JSONB métier en SQL : toute structure métier requêtée en SQL vit dans des colonnes scalaires typées, `text[]` ou une table dédiée avec FK composite `DEFERRABLE`.
4. Toute nouvelle table de liaison suit la discipline d’indexation : `UNIQUE (user_id, id)` uniquement sur les parents de FK, index unique métier comme préfixe gauche (zéro doublon), index partiel `WHERE col IS NOT NULL` sur les FK clairsemées.
5. Déclaration de la lecture nommée avec ses routes exactes (jamais de préfixe large inutile).
6. Aucune écriture hors du mode `enregistrer` ; aucun `SELECT *` ; paramètres typés (`$2::date`) ; filtres de `00-filtres.sql` ; commentaire fonctionnel au-dessus de chaque requête.
7. Aucun déclencheur sans justification écrite (l’empreinte rend les triggers d’invalidation inutiles ; 0 déclencheur aujourd’hui).

---

# Partie 4 · Axe 3 — Les liens entre couches, en partant du haut

## 4.1 La révolution v4.0 côté présentations : connecteur mutualisé + copies souveraines élaguées

Pour répondre au besoin de créer et spécialiser des présentations (**Mon projet de vie**, puis de futures interfaces) **sans jamais dupliquer ni casser la connexion à l’API**, l’architecture a évolué en trois PRs décisives (#209, #211, #212, #214) vers un modèle propre à **trois étages strictement séparés** :

```mermaid
flowchart TB
  subgraph PRES["Étage 3 · Présentation souveraine (propre à chaque interface)"]
    MPV_P["mon-projet-de-vie/pages/ & cadre/<br/>46 fichiers propres · 0 appel BpmApi dans les pages"]
    FUTURE["Future interface <nom>/pages/ & cadre/<br/>écrit uniquement sa présentation"]
  end
  subgraph CTRL["Étage 2 · Contrôleurs & composants de l'interface"]
    MPV_C["6 contrôleurs MPV sans rendu (mpv-*.controller.ts)<br/>+ baril bpm/contrat-interface/composants.ts (copie élaguée)"]
  end
  subgraph CONN["Étage 1 · Connecteur additif mutualisé (platform/connexion/)"]
    PC["BpmApi (359 L) · modèles · BpmRefresh · bpmLoader · BpmDrafts<br/>réexporté par contrat-interface/connexion.ts<br/>contrôlé AST en CI contre routes-api.json"]
  end
  subgraph ARCH["Archive gelée (non testée, compilation seule)"]
    ASTRA["astra/ (14 f) + bpm/ (177 f) — référence historique intacte"]
  end
  MPV_P --> MPV_C --> PC
  FUTURE --> PC
  PC --> HTTP["API HTTP additive (213 routes, 39 écritures sous contrat)"]
  ASTRA -.->|"copie historique indépendante"| HTTP
```

## 4.2 Constat mesuré au commit `296a000` (évolution depuis la v3.0)

| Indicateur | État v3.0 (18/12) | État v4.0 (19/12 @ `296a000`) |
|---|---|---|
| Connecteur HTTP BPM | Dupliqué dans chaque copie (`bpm/data/bpm-api.service.ts`) | **Mutualisé** dans `web/src/app/platform/connexion/` (13 fichiers, `api.service.ts` 359 L), contrôlé par AST dans `api/test/connecteur-bpm.test.mjs` |
| Fichiers dans `mon-projet-de-vie/bpm/` (code + specs) | 215 (0 diff de fond avec l’archive) | **169** (**49 écrans orphelins élagués** en PR #212, 2 barils nets `connexion.ts` + `composants.ts`, 80 fichiers spécialisés/branchés sur `platform/connexion/`) |
| Fichiers propres `mon-projet-de-vie/` hors `bpm/` | 39 | **46** (dont 6 contrôleurs sans rendu : `mpv-cadre.controller.ts`, `mpv-quotidien.controller.ts`, `mpv-budget.controller.ts`, `mpv-postes.controller.ts`, `mpv-objectifs-dates.controller.ts`, `mpv-cycle-reglages.controller.ts`) |
| Pages de présentation MPV injectant `BpmApi` directement | 5 pages (`mpv-quotidien`, `mpv-budget`, `mpv-postes`, `mpv-objectifs-dates`, `mpv-cycle-reglages`) | **0 page** (seuls les contrôleurs `.controller.ts` injectent `BpmApi` via `connexion.ts`) |
| Couplage `sections/**` → `astra/cadre` | Présent | **0** : tout passe par le cadre neutre `web/src/app/platform/cadre.ts` (PR #209/#210) ; seul `platform/applications.ts` enregistre l’archive `astra/` |
| Imports `mon-projet-de-vie/` → archive `bpm/` | 0 | **0** (vérifié par `api/test/application-isolation.test.mjs`) |

## 4.3 Standardiser la création d’une nouvelle interface (mode d’emploi concret)

Pour créer une 3e présentation (par exemple *« Mon pilotage simplifié »*) sans toucher à la couche API ni casser Mon projet de vie ou BPM-Astra :

1. **Ne jamais réécrire la connexion** : importer `BpmApi`, les modèles, `bpmLoader`, `BpmRefresh`, `BpmDrafts`, `bpmQueryState` et `newRequestKey` depuis `web/src/app/platform/connexion/` (ou via un baril local `<interface>/contrat-interface/connexion.ts` comme le fait Mon projet de vie en 3 lignes). Toute route ajoutée au back-office enrichit ce seul connecteur, protégé par `api/test/connecteur-bpm.test.mjs` (refuse tout appel à une route non publiée dans `routes-api.json` ou tout transport direct `this.http.*`).
2. **Séparer contrôleurs sans rendu et pages de présentation** :
   - chaque écran natif place ses appels `BpmApi`, son `bpmLoader`, son `BpmRefresh` et son état de formulaire dans un contrôleur dédié (`*.controller.ts`) ;
   - les pages (`*.page.ts` / `.html` / `.scss`) ne consomment que les signaux et méthodes du contrôleur : **aucune page n’importe `BpmApi`**.
3. **Réutiliser sélectivement ou recréer les composants** : si la nouvelle interface veut réutiliser des briques existantes (dialogues, cockpit projet, clôture), elle part d’une copie ciblée de l’archive `web/src/app/bpm/` en notant son origine (`origine: { interface: 'bpm-astra', commit }`), puis élague ce dont elle n’a pas besoin sans toucher aux autres interfaces.
4. **Déclarer l’interface dans la plateforme** : un fichier `<interface>.application.ts` implémentant `SiteApplication` (`id`, `role: 'specifique'`, `routes`, `sources`, `resolveTarget` pour résoudre les `SemanticTarget` de DEC-03) + une variante de textes optionnelle `api/src/socle/rjsf-texte/contenus/<id>/` activée automatiquement par l’en-tête `x-interface`.
5. **Respecter les 4 frontières automatisées** : (a) l’API HTTP reste 100 % additive (`npm run contrat`, `web-fixtures.test.mjs`) ; (b) aucune interface n’importe une autre interface (`application-isolation.test.mjs`) ; (c) l’archive `bpm/` + `astra/` reste intacte et non testée ; (d) les applications autonomes (`sections/**`) s’inscrivent via `platform/cadre.ts`.

## 4.4 Cartographie descendante complète : tous les liens de haut en bas

| Niveau amont → Niveau aval | Contrat / Mécanisme exact | Garde-fou qui vérifie la frontière |
|---|---|---|
| **Présentation** (`pages/*.page.ts`) → **Contrôleurs** (`*.controller.ts` / `composants.ts`) | Signaux Angular, `BPM_PAGE_PATH`, `resolveTarget` (DEC-03) | `controle:calculs` (0 calcul à l’écran), `controle:textes` (0 texte en dur), `styles:audit` |
| **Contrôleurs** → **Connecteur** (`platform/connexion/`) | `BpmApi`, `bpmLoader`, `BpmRefresh` (debounce `250 ms` + `visibilitychange`), `BpmDrafts` | `api/test/application-isolation.test.mjs`, `api/test/connecteur-bpm.test.mjs` (AST sur `routes-api.json`) |
| **Connecteur** → **Transport HTTP** (`core/api.service.ts` + 4 intercepteurs) | `userContextInterceptor` (`x-user-id`), `dataChangesInterceptor` (`x-client-id`), `authRequiredInterceptor`, `interfaceInterceptor` (`x-interface`) ; `requestKey` & `expectedRevision` dans le corps | Contrat additif : 213 routes figées, 39 écritures exécutées (`npm run contrat`, `api/test/contrat-additif.test.mjs`) |
| **API HTTP** (`api/src/http.mjs`) → **Temps réel** (`DataChanges`) | `GET /api/changes` (SSE), `remoteVersion` / `localVersion`, relais `LISTEN`/`NOTIFY` | `api/test/multi-instance.test.mjs`, `api/test/http-hardening.test.mjs` |
| **Routes HTTP** → **Modules N3 / N2 / N1 / N0** | `within(userId, handler, { screens: chemin })` ou `withinSystem` | Isolation `scope.mjs` (masque `store`/`data`/`close` hors N0) |
| **BPM (N3)** → **Middlewares (N2)** → **Noyau (N1)** | Appels directs descendants sur `socle.modules.<dep>` + imports limités à `../<dep>/api.mjs` ; **21 extensions** + 1 composition pour remonter | `Registry.register`, `api/test/principles.test.mjs` (AST P1–P6), `api/test/bpm-boundaries.test.mjs` |
| **Modules** → **Socle Données (N0)** | `om.command` (écriture atomique) ; `socle.lecture(state, nom)` (lecture calculée) ; `om.get/list/owned/by` (lecture brute) | `controle:acces`, `controle:calculs-js`, `controle:procedures`, audit P2 `UNTRACKED_WRITE`, contrôle runtime P4 |
| **Socle Données** → **Moteur PostgreSQL** | `DataManager` → `sgbd.mjs` (écritures + `LISTEN`/`NOTIFY`) + `pg-payload.mjs` + `pg-screens.mjs` (39 lectures nommées) | 1 seul import de `pg` dans tout `api/src/`, 0 DDL (`controle:procedures`), `api/test/sgbd.test.mjs` |
| **Scripts d’installation** → **PostgreSQL** | `base-de-donnees/` (`installer.mjs`, `recharger.mjs`, `preparer.mjs`, `base-essai.mjs`, `base.mjs`) | Vérification SHA-256 `@installation` au démarrage, `base:verifier`, CI job API sur base vierge |

### Inventaire exact de tout ce qui se connecte directement à PostgreSQL

| Point de connexion directe à PostgreSQL | Contexte | Ce qu’il sert de l’autre côté |
|---|---|---|
| `api/src/socle/data/engines/sgbd.mjs` | Runtime serveur | Toute l’application : `DataManager`, partitions LRU, écritures atomiques, `PARAM_journal`, `PARAM_limites`, `LISTEN`/`NOTIFY` pour le SSE multi-instances |
| `api/src/socle/data/engines/pg-screens.mjs` *(via le pool de `sgbd.mjs`)* | Runtime serveur | `socle.lecture(state, nom)` → les 39 lectures nommées, les 23 variables, les 36 métriques, les gardes sur brouillon (`#apercuDe`) et l’enregistrement en arrière-plan |
| `api/src/socle/index.mjs` *(via `sgbd.mjs`)* | Boot serveur | Synchronisation sans DDL de `PARAM_formules` (104) et `PARAM_reglages` (500) |
| `base-de-donnees/installation/{installer,recharger,preparer,base-essai}.mjs` et `base-de-donnees/scripts/base.mjs` | Hors runtime (CLI, CI, tests) | Installation base vierge, mise à jour avec sauvegarde et rechargement, vérification, préchauffage (`base:preparer`), nettoyage cache (`base:nettoyer`), schémas jetables `essai_*` |
| `scripts/e2e-ci.mjs`, `api/scripts/seed*.mjs`, `scripts/seeds-check.mjs` | Hors runtime (**bases d’essai uniquement**) | Jeux d’essai et parcours E2E Chromium (jamais autorisés sur `api/data/site.env`) |

## 4.5 Mon projet de vie vs BPM-Astra (état `296a000`)

| Dimension | BPM-Astra (archive gelée) | Mon projet de vie (active) |
|---|---|---|
| Organisation | 5 parties (`ASTRA_PARTS` : quotidien, projets, budget, patrimoine, cycles), une couleur par partie | Page centrale « Mon quotidien » + 5 étapes (`MPV_ETAPES`) + 3 rubriques (`MPV_RUBRIQUES`) |
| Connexion API | Copie historique figée dans `web/src/app/bpm/` | Connecteur mutualisé `platform/connexion/` via `mon-projet-de-vie/bpm/contrat-interface/connexion.ts` + 6 contrôleurs sans rendu |
| Ponts chiffrés | `astraBridges()` (sur `GET /api/bpm/life-management`) | `mpvPonts()` (sur la même réponse `GET /api/bpm/life-management`, zéro recalcul) |
| Créations | Boutons répartis par page | `MpvActions` : fenêtre unifiée accessible de partout (raccourcis D / E / P / T / O) |
| Adresses & cibles | `/bpm-astra/…`, `resolveAstraTarget` | `/mon-projet-de-vie/…`, `mpvPagePath` (> 50 routes), `resolveMpvTarget` |
| Textes | Catalogue standard | Variante `x-interface: mon-projet-de-vie` |
| Applications autonomes | Ancienne inscription `astra/` | Cadre commun `platform/cadre.ts` ; **Mes projets (PRINCE2)** sur `/mes-projets` dans la palette MPV |
| Tests & maintenance | Exclue des tests (39 specs archivées), compilation seule | Couverture complète (Vitest + `e2e:mpv` + `e2e:ci`) |

---

# Partie 5 · Audit documentaire et écarts (v4.0)

## 5.1 Bilan des écarts v3.0 / v3.1 (tous résolus)

Les 10 écarts E1–E10 relevés en v3.0 avaient tous été corrigés par les PR #209, #210, #211 et #213.

## 5.2 Nouveaux écarts détectés après la vague PR #216–#222 (et résolus en v4.0)

L’audit automatique de tout le dossier `docs/` au commit `296a000` a repéré **4 écarts résiduels** apparus après les PR #216–#222 :

| # | Fichier | Écart détecté | Résolution v4.0 |
|---|---|---|---|
| **E11** | `docs/ARCHITECTURE.md` § 7.4 | Mentionne `125 fonctions déclarées` alors que `00-regles.sql` porte désormais **9 fonctions** (`FUNC_FN_source_financement` ajoutée au Jalon F2), soit **126 fonctions déclarées** (**127** en base avec `outils."FUNC_version_code"()`). | **Corrigé** dans la PR v4.0. |
| **E12** | `docs/bascule-des-calculs-en-base.md` § 4–§ 5 | Mentionne `125 fonctions déclarées` / `126 en base`, `8` fonctions dans `00-regles.sql` et `13` anciennes bases `rjs_forecast_avant_*` (20 aujourd’hui). | **Corrigé** dans la PR v4.0. |
| **E13** | `docs/MON-PROJET-DE-VIE.md` ligne 35 | Cite encore `pendingCapRefs` et `removedCapRefs` (retirés en PR #221 au profit de la table `MB_budget_caps` et de sa colonne `state`). | **Corrigé** dans la PR v4.0. |
| **E14** | `docs/FORECAST-CHAMPS.csv` | Export CSV ponctuel pré-F5 qui contenait encore `MP_project_overruns` et `MP_task_budget_requests`. | À noter comme cliché historique (ou régénérer si réutilisé ; la source de vérité vivante est `PARAM_colonnes` en base et `base-de-donnees/schema/declarations.mjs`). |

*(Rappel : le Lot 4 historique a été définitivement écarté en PR #215 et ne figure plus dans aucun plan d’action.)*

---

# Partie 6 · Manuel d’évolution et protocole de livraison

## 6.1 Table de routage : où placer chaque type d’évolution

| Besoin | Fichiers à toucher | À ne jamais faire |
|---|---|---|
| **Nouvelle donnée persistée** | `base-de-donnees/schema/declarations.mjs` (colonnes, `CORE_INDEXES` partiels si nullable, `CORE_TENANT_UNIQUE` si parent de FK, `CORE_BUSINESS_INDEXES`, `CORE_FOREIGN_KEYS`, `CORE_GARANTIES`), `shared/sections.json`, nature dans le module, `05-controles.sql` (`VIEW_PARAM_orphelins`), `recharger.mjs` si migration d’existant, `web/src/app/platform/source-link.ts` | DDL dans `api/` ; JSONB métier parsé en SQL ; index redondant ; `UNIQUE(user_id, id)` sur une table feuille chaude |
| **Nouveau mécanisme de financement** | Zone transverse `FN_` (`api/src/modules/financement/`, `10-financement-fn.sql`) + spécialisation par extension `financementTargets` dans le module consommateur | Mélanger colonnes financières directement dans `MP_*` (hors descente explicite `envelopeId`/`envelopeAmountCents` et jauge tâche) ou `MB_budgets` |
| **Nouveau calcul sur les données** | `FUNC_<SEC>_…` + `FUNC_<SEC>_…_entrees` (via `FUNC_entrees_famille` si famille existante) + `_ent_`/`_res_` + `PROC_<SEC>_…` + ligne dans `PROC_<SEC>_lot` + `03-lectures.sql` + `lectures.mjs` du module | Calcul en JavaScript ; `SELECT *` ; préfixe `pages` trop large |
| **Règle / formule administrable** | `PARAM_formules` / `parameters` + `outils."FUNC_reglage_*"` + page dans Réglages (`controle:pilotage`) | Constante codée en dur dans un écran ou une requête SQL |
| **Nouvelle écriture API** | `om.command` dans le module propriétaire ; `requestKey` (création) ; `expectedRevision` (modification) ; route additive ; ajout à `api/scripts/ecritures-contrat.mjs` si critique + `npm run contrat -- --maj` (Mode socle) ; méthode typée dans `platform/connexion/api.service.ts` | Écrire hors `om` ; retirer ou renommer une route ou un champ |
| **Réaction d’une couche basse vers une couche haute** | Extension déclarée et consommée via `socle.registry.extensions(...)` | Import ascendant (bloqué par `principles.test.mjs`) |
| **Phrase affichée** | RJSF Texte Management : phrase entière à trous, variante dans `contenus/<interface>/` | Phrase coupée autour d’une valeur dans un gabarit |
| **Écran de Mon projet de vie** | Contrôleur dans `mon-projet-de-vie/` (via `connexion.ts`) + page mince (Mode socle) | Toucher à l’archive `web/src/app/bpm/` ou `astra/` ; injecter `BpmApi` dans une page |
| **Application autonome** | `web/src/app/sections/<clé>/` (Mode application, worktree `app-<clé>`), cadre via `platform/cadre.ts` | Mêler socle et application dans une PR ; importer `astra/` |

## 6.2 Protocole de livraison complet (10 étapes vérifiées)

> **Règle de sécurité absolue** : **ne jamais lancer tests, seeds, E2E ou développements dans `~/Developer/RJS_Forecast_Socle`** (checkout réel avec `api/data/site.env`). Tout le travail et les validations s’exécutent dans un worktree isolé (`~/Developer/RJS_Forecast_Travail/...`) sur la base jetable `SOCLE_PG_URL_ESSAIS`.

1. **Annoncer le mode** (`socle` ou `application`) et créer une branche fraîche depuis `origin/main` dans un worktree isolé (`git fetch origin main && git checkout -B <branche> origin/main`).
2. **Développer** : code applicatif, objets SQL (`base-de-donnees/objets/`), déclaration du schéma (`declarations.mjs`), migration sans perte (`recharger.mjs` si changement de table/colonne), tests unitaires et tests de schéma/contraintes, documentation (`ARCHITECTURE.md` / étude).
3. **Si le schéma ou le SQL change — répétition sur copie réelle** : restaurer un dump lecture seule de `rjs_forecast` dans une base jetable temporaire, rejouer `installer + rechargerDepuis` vers une seconde base jetable, vérifier `garantiesNonValidees = 0`, `liensCasses = 0`, **0 écart bit-à-bit** des fonctions SQL sur les 18 profils réels, mesurer Avant/Après (`EXPLAIN ANALYZE`, `PROC_*_lot`, latence d’écriture) si des contraintes/index changent, puis supprimer les deux bases temporaires.
4. **Exécuter tous les garde-fous statiques et contrats** : `api:check`, `contrat`, `vocabulaire -- --verifier`, `controle:acces`, `controle:procedures`, `controle:calculs`, `controle:calculs-js`, `controle:carte`, `controle:couleurs`, `controle:formats`, `controle:listes`, `controle:noms`, `controle:pilotage`, `controle:seuils`, `controle:textes`, `styles:audit`, `styles:extract -- --check`, `npm run mode -- --base origin/main`.
5. **Exécuter les suites complètes** : `npm run lint`, `npm run test:web`, `npm run build` (inclut `socle:manifest`, indispensable avant E2E), `npm run test:api:coverage`, `npm run seeds:check`, `npm run e2e:auth`, `SOCLE_USE_MANIFEST=1 npm run e2e:ci`.
6. **Commit, push et ouverture de PR** (`gh pr create --base main`) avec le détail des vérifications et benchmarks.
7. **Attendre 4/4 jobs CI verts** (`Mode de la PR`, `Site`, `Interface`, `API`) via `gh pr checks <n> --watch`, puis fusionner en squash (`gh pr merge <n> --squash --delete-branch`).
8. **Synchroniser le Mac (`~/Developer/RJS_Forecast_Socle`)** :
   - arrêter proprement le serveur local (`:3410` / `:4300`) ;
   - `git pull --ff-only origin main` ;
   - `npm run base:sauvegarder` ;
   - si la base a changé : `npm run base:mettre-a-jour` (garde `rjs_forecast_avant_*` intacte) → `npm run base:verifier` (`aJour: true`, `garantiesNonValidees: 0`, `liensCasses: 0`) → `npm run base:preparer` (`486` empreintes préchauffées) ;
   - `npm run build` (bundle Angular + manifeste de production).
9. **Relancer le site détaché** (`start_new_session=True`, `PPID = 1`, `npm run start:production`, logs dans `api/data/site.log`).
10. **Vérifier indépendamment** dans une commande séparée : `ps -o pid,ppid,stat,command`, `lsof -i :3410 -i :4300`, `HTTP 200` sur `http://127.0.0.1:3410/api/health` et `http://127.0.0.1:4300/`, et `npm run base:verifier`. Ne jamais supprimer les bases `rjs_forecast_avant_*`.

---

# Annexes

## A · Les 35 procédures en base

- **Traitement (27)** :
  - `PROC_CL_*` (14) : `bilans`, `bilans_postes`, `bilans_projets`, `bilans_registre`, `bilans_totaux`, `cloture`, `cloture_impacts`, `cloture_points`, `periodes`, `vie_a_traiter`, `vie_cycle`, `vie_natures`, `vie_projets`, `vie_resultats`.
  - `PROC_FN_*` (4) : `abandon`, `enveloppes`, `reglements`, `ventilations`.
  - `PROC_MB_*` (6) : `impact`, `perspectives`, `postes`, `postes_totaux`, `progression_excedent`, `sommes_periodes`.
  - `PROC_MP_*` (3) : `reglements_cycles`, `vie_financement`, `vie_synthese`.
- **Lots de section (4)** : `PROC_CL_lot`, `PROC_FN_lot`, `PROC_MB_lot`, `PROC_MP_lot`.
- **Boîte à outils (4)** : `outils."PROC_noter_entrees"`, `outils."PROC_noter_resultat"`, `outils."PROC_journaliser"`, `outils."PROC_nettoyer_cache"`.

## B · Les 39 lectures nommées (`03-lectures.sql`)

- **12 en `SELECT`** : `monthly`, `projects`, `wealth`, `running`, `cycles`, `allocations`, `operations`, `tasks`, `overruns`, `payments`, `postings`, `echeances`.
- **27 en `CALL`** : `periodes`, `fnEnveloppes`, `fnVentilations`, `fnAbandon`, `fnReglements`, `sommesPeriodes`, `progressionExcedent`, `postes`, `postesTotaux`, `impactBudgets`, `perspectives`, `bilans`, `bilansProjets`, `bilansPostes`, `bilansTotaux`, `bilansRegistre`, `cloturePoints`, `cloture`, `clotureImpacts`, `vieCycle`, `vieNatures`, `vieATraiter`, `vieResultats`, `vieProjets`, `vieSynthese`, `vieFinancement`, `reglementsCycles`.

## C · Cartographie des garanties PostgreSQL (38 FK composites, 16 uniques métier, 56 CHECKs)

| Table | FK composites `DEFERRABLE` | `CHECK` | Index / contraintes uniques métier |
|---|---:|---:|---|
| `SY_credentials` | 1 (`userId`) | 1 (`role`) | `SY_credentials_login` |
| `MQ_operations` | 5 (`budgetId`, `taskId`, `recurrenceId`, `costCenterId`, `categoryId`) | 8 (`direction`, `status`, `entryStatus`, `cancelledFrom`, `fundingSource`, `plannedFundingSource`, `amountCents`, `realizedAmountCents`) | *(0 `UNIQUE(user_id, id)`, 4 FK partielles)* |
| `MP_core_projects` | 1 (`envelopeId`) | 1 (`envelopeAmountCents`) | `MP_core_projects_envelopeId_uniq` (partiel) |
| `MP_tasks` | 1 (`projectId`) | 4 (`status`, `plannedHours`, `spentHours`, `allocatedShareCents` ; `budgetGaugeCents` non bornée) | — |
| `MB_budgets` | 2 (`coreProjectId`, `parentBudgetId`) | 4 (`role`, `savingsTargetCents`, `surplusTargetCents`, `surplusPeriods`) | `MB_budgets_life_uniq`, `MB_budgets_coreProjectId_uniq` (partiels) |
| `MB_budget_caps` | 1 (`budgetId`) | 2 (`state`, `capCents`) | `MB_budget_caps_budget_ref_uniq` |
| `MB_recurrences` | 4 (`budgetId`, `costCenterId`, `categoryId`, `taskId`) | 4 (`direction`, `cadence`, `amountCents`, `firstDate <= endDate`) | *(3 FK partielles)* |
| `MB_cost_centers` | 1 (`budgetId`) | 1 (`direction`) | *(FK partielle)* |
| `MB_charge_categories` | 0 | 2 (`direction`, `capCents`) | — |
| `PT_patrimoines` | 2 (`coreProjectId`, `principalBudgetId`) | 2 (`contributionCadence`, `objectiveCents` ; `openingStockCents` & `contributionCents` signés) | `PT_patrimoines_user_uniq` (partiel) |
| `PT_capitalizations` | 1 (`patrimoineId`) | 0 | — |
| `PT_life_goals` | 2 (`patrimoineId`, `coreProjectId`) | 2 (`type`, `targetTodayCents`) | — |
| `CL_bpm_compositions` | 3 (`budgetId`, `patrimoineId`, `coreProjectId`) | 0 | `CL_bpm_compositions_user_uniq` (partiel) |
| `CL_cycle_links` | 1 (`bpmCompositionId`) | 3 (`state`, `frequency`, `anchorDay 1..31`) | `CL_cycle_links_comp_uniq` (partiel) |
| `CL_cycles` | 1 (`cycleLinkId`) | 2 (`rank`, `periodStart <= periodEnd`) | `CL_cycles_link_period_uniq` (`DEFERRABLE INITIALLY DEFERRED`) |
| `CL_closures` | 4 (`cycleLinkId`, `budgetId`, `patrimoineId`, `capitalizationId`) | 2 (`deferredCount`, `periodStart <= periodEnd`) | `CL_closures_link_period_uniq`, `CL_closures_capitalizationId_uniq` (partiel) |
| `CL_closure_caps` | 1 (`closureId`) | 1 (`capCents`) | `CL_closure_caps_closure_ref_uniq` |
| `CL_closure_projects` | 1 (`closureId`) | 4 (`fundingSource`, `allocationCents`, `paymentCount`, `rang`) | `CL_closure_projects_closure_rang_uniq` |
| `CL_closing_decisions` | 1 (`cycleLinkId`) | 1 (`state`) | `CL_closing_decisions_link_period_point_uniq` |
| `FN_envelopes` | 0 | 5 (`fundingSource`, `taskCostMode`, `status`, `amountCents`, `hourlyRateCents`) | — |
| `FN_envelope_overruns` | 2 (`envelopeId`, `requestId`) | 3 (`status`, `reason`, `amountCents`) | `FN_envelope_overruns_pending_uniq` (partiel) |
| `FN_envelope_requests` | 2 (`envelopeId`, `overrunId`) | 2 (`status`, `amountCents`) | `FN_envelope_requests_open_uniq` (partiel) |
| `FN_envelope_returns` | 1 (`envelopeId`) | 2 (`cadence`, `amountCents`) | `FN_envelope_returns_source_uniq` |
| **Total** | **38** | **56** | **16 index/contraintes uniques métier** (+ 15 `u_*_user_id` parents de FK) |

## D · Rejouer les inventaires et mesures (lecture seule)

Scripts d’audit conservés dans le dossier de travail de la conversation (`~/.gemini/antigravity/brain/0d4f9423-c2b1-49d5-9179-8faab18b3852/scratch/`) :

| Script | Ce qu’il mesure |
|---|---|
| `inventaire-sql.mjs` | Lignes, procédures, fonctions, vues, tables et index par fichier SQL dans `base-de-donnees/objets/` |
| `inventaire-code.mjs` | 12 modules, 21 extensions / 26 fournisseurs, 80 commandes, 213 routes, 39 écritures, volumes Angular, contrôleurs et garde-fous d’isolation |
| `dependances.mjs` | Matrice récursive des tables, formules et réglages lus par chaque procédure (y compris via `outils."FUNC_entrees_famille"`) |
| `bench-procedures.mjs` | Banc en lecture seule (`BEGIN TRANSACTION READ ONLY … ROLLBACK`) sur les 27 procédures |
| `bench-coeur.mjs` | Benchmark reproductible sur copie jetable : taille des index, `PROC_*_lot`, `EXPLAIN ANALYZE`, écritures massives & unitaires sur `MQ_operations` |

Commandes de contrôle directes sur la base (lecture seule) :
- `npm run base:verifier` → version d’installation, 49 tables, 844 colonnes, 242 objets SQL, 39 lectures, 94 garanties (0 non validée), 0 lien cassé, état du cache.
- `psql rjs_forecast -c 'SELECT count(*) FILTER (WHERE garantie LIKE '\''g\_%'\'') AS checks, count(*) FILTER (WHERE garantie LIKE '\''fk\_%'\'') AS fks, count(*) FILTER (WHERE NOT validee) AS non_validees FROM "VIEW_PARAM_garanties";'`
