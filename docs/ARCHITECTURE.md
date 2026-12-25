# RJS Forecast — Architecture de référence

> **Photo du 19 décembre 2026.** Les chapitres ci-dessous décrivent le dépôt à cette date. Pour l'état d'aujourd'hui, la
> [Bible](socle/README.md) fait foi, et ses [chiffres](socle/CHIFFRES-DE-LA-BIBLE.md) sont comparés au code à chaque PR.

> **Refonte Moteur Unifié V2 (`M_` / `M_EXT_`, 21 décembre 2026)** : extraction et assemblage des **10 organes moteur
> (`M1` à `M10`)** 100 % agnostiques des domaines produit sous le préfixe absolu **`M_`** / **`m_`** (schéma unique
> `current_schema()`, zéro schéma `outils`), transmission 3 niveaux **`M_EXT_`** (`M_EXT_0_*` → `M_EXT_1_*` → `M_EXT_2_*`
> + extensions typées `M_EXT_{C|G|H|T|L}_*`), invalidation O(1) via `M_versions`, pré-compilateur `@formule` (`M_traitements`
> → `LANGUAGE sql STABLE`), auto-génération `M_PROC_declarer_procedure`, centralisation des instantanés figés Live-or-Frozen
> sur `M_snapshots` / `M_snapshot_items` (suppression de `CL_closure_caps` et `CL_closure_projects`),
> migration des organes techniques (`M_envelopes`, `M_envelope_*`, `M_cycle_links`, `M_cycles`, `M_closures`,
> `M_closing_decisions`, `M_budget_caps`, `M_calendar_preferences`), garde-fou `npm run controle:moteur -- --verifier` et
> preuve d'exécution autonome sur moteur nu (`api/test/moteur-autonome.test.mjs`). Voir [`socle/MOTEUR-M-EXT.md`](socle/MOTEUR-M-EXT.md), [`socle/MANUEL-TECHNIQUE-MOTEUR.md`](socle/MANUEL-TECHNIQUE-MOTEUR.md) et la **Bible `CHUB` (`1 socle + 9 tomes`)** : [`socle/Tome0-DOCUMENTATION-CHUB.md`](socle/Tome0-DOCUMENTATION-CHUB.md) (socle `00`) et [`socle/Tome9-DOCUMENTATION-CHUB-GOUVERNANCE-BIBLE.md`](socle/Tome9-DOCUMENTATION-CHUB-GOUVERNANCE-BIBLE.md) (index maître des 9 tomes — Séries A, B et C).
>
> **Périmètre et date de vérification** : 19 décembre 2026, reflétant l'état exact du dépôt `RJS_Forecast_Socle` après
> intégration de la série `3e0d3bc`, des décisions **DEC-01 à DEC-07**, de la remédiation **REV-01 à REV-12**
> ([`REGISTRE-DECISIONS-ARCHITECTURE.md`](REGISTRE-DECISIONS-ARCHITECTURE.md)), de la bascule des calculs métier en
> base PostgreSQL (PR #180 à #207, [`PROCEDURES.md`](PROCEDURES.md), [`bascule-des-calculs-en-base.md`](bascule-des-calculs-en-base.md)),
> des optimisations des procédures et du cache (PR #208), du cadre commun des applications autonomes (PR #209 et #210),
> de la séparation connexion/contrôleurs/présentation de Mon projet de vie (PR #211 à #214), de la **Technologie
> Financement transverse `FN_`** (Jalons F1 à F5 : PR #216 à #220), de la **normalisation des derniers JSONB
> structurés** (PR #221 : 4 tables relationnelles `MB_budget_caps`, `CL_closure_caps`, `CL_closure_projects`,
> `CL_closing_decisions`, colonnes scalaires typées, tableaux natifs `text[]`, retrait de 15 colonnes mortes et zéro
> parsing JSONB métier dans les 20 fichiers SQL) et du **verrouillage intégral du cœur PostgreSQL** (38 clés
> étrangères composites multi-tenant `DEFERRABLE`, 16 index uniques métier, 56 garanties `CHECK`, index partiels sur
> les FK clairsemées et suppression des index redondants).
> Voir l'étude historique complète de bout en bout dans [`archives/etude-architecture/ETUDE-ARCHITECTURE-COMPLETE-BASE-A-PRESENTATION-v4.0.md`](archives/etude-architecture/ETUDE-ARCHITECTURE-COMPLETE-BASE-A-PRESENTATION-v4.0.md).

Références historiques de conception : *Socle, règles et écrans v0.4* et *J1 v0.2*. Les comportements provisoires
marqués **[P]** dans le code sont administrables ou réversibles.

---

## 1. Niveaux, rôles (P6) et modules (`api/src/modules/`)

Le serveur assemble **12 modules** dans l'ordre déclaré par `api/src/modules/index.mjs` (`SOCLE_MODULES`) :
`users`, `administration`, `object-management`, `core`, `cycle`, `calendar`, `navigation`, `financement`, `budget`, `patrimoine`, `bpm`, `applications`.

| Module (`api/src/modules/…`) | Niveau | Rôle (P6) | Dépend de (`dependsOn`) | Lectures déclarées (`reads`) | Natures d'objets (préfixe → collection, section) |
| --- | :---: | --- | --- | --- | --- |
| `users` — Utilisateurs & comptes | 0 | transverse | — | — | `user` (`usr`→`users`, `SY`), `credential` (`crd`→`credentials`, `SY`) |
| `administration` — Administration & Réglages | 0 | transverse | — | — | *(collections système `REG_*` : `parameters`, `settingsSnapshots`, `settingsJournal`, `settingsRights`, `profileParameters`)* |
| `object-management` — Object Management (debug & recette) | 0 | transverse | — | — | — |
| `core` — Noyau transverse | 1 | noyau | `users` | — | `coreProject` (`prj`→`coreProjects`, `MP`, porte `envelopeId` et `envelopeAmountCents`), `task` (`tsk`→`tasks`, `MP`, porte `allocatedShareCents`, `effectiveSpentCents`, `budgetGaugeCents` non bornée) |
| `cycle` — Cycle et temps | 2 | `technique` | — | — | — *(périodes, cadences, politique de cycle)* |
| `calendar` — Calendrier paramétrable | 2 | `transverse` | `users` | *(lit les collections par configuration)* | `calendarPreference` (`calp`→`calendarPreferences`, `MQ`) |
| `navigation` — Navigation system | 2 | `transverse` | — | — | — *(paramètre global `navigation.presentation`)* |
| `financement` — Financement transverse (`FN_`) | 2 | `transverse` | `users`, `core` | `user`, `coreProject`, `task` | `envelope` (`env`→`envelopes`, `FN`), `envelopeOverrun` (`fno`→`envelopeOverruns`, `FN`), `envelopeRequest` (`fnr`→`envelopeRequests`, `FN`), `envelopeReturn` (`fnx`→`envelopeReturns`, `FN`) |
| `budget` — Budget Management | 2 | `metier` | `users`, `core`, `cycle`, `financement` | `user`, `coreProject`, `task`, `envelope`, `envelopeOverrun`, `envelopeRequest`, `envelopeReturn` | `budget` (`bud`→`budgets`, `MB`), `budgetCap` (`bcap`→`budgetCaps`, `MB`), `costCenter` (`cc`→`costCenters`, `MB`), `chargeCategory` (`cat`→`chargeCategories`, `MB`), `operation` (`op`→`operations`, `MQ`), `recurrence` (`rec`→`recurrences`, `MB`) |
| `patrimoine` — Patrimoine Management | 2 | `metier` | `users`, `core`, `cycle` | `user` | `patrimoine` (`pat`→`patrimoines`, `PT`), `capitalization` (`cap`→`capitalizations`, `PT`), `lifeGoal` (`obj`→`lifeGoals`, `PT`) |
| `applications` — Données des applications autonomes | 2 | `transverse` | `users`, `core` | dérivé de `donnees.json` (`user`, `coreProject`) | **18 natures dynamiques** issues de `sections/projets/application/donnees.json` (9 catalogues `mpRef*` + 9 instances `mpDossier`…`mpJournal`, préfixes `aamp*`, tables `AA_MP_*`) |
| `bpm` — Budget/Patrimoine Management | 3 | application | `users`, `core`, `financement`, `budget`, `patrimoine`, `calendar` | `user`, `coreProject`, `task`, `envelope`, `envelopeOverrun`, `envelopeRequest`, `envelopeReturn`, `budget`, `budgetCap`, `operation`, `recurrence`, `costCenter`, `patrimoine`, `capitalization`, `lifeGoal` | `bpmComposition` (`bpm`→`bpmCompositions`, `CL`), `cycleLink` (`cyc`→`cycleLinks`, `CL`), `cyclePeriod` (`cyp`→`cycles`, `CL`), `closure` (`clo`→`closures`, `CL`), `closureCap` (`clcp`→`closureCaps`, `CL`), `closureProject` (`clpr`→`closureProjects`, `CL`), `closingDecision` (`cldc`→`closingDecisions`, `CL`) |

**Règles de niveaux et rôles (contrôlées par `Registry.register`) :**
- Un module ne dépend que de modules déjà enregistrés de niveau inférieur ou égal (`d.level <= mod.level || d.level === 0`).
- Au niveau 2 (P6), trois rôles coexistent :
  - **`metier`** (`budget`, `patrimoine`) : sert les applications ; ne dépend jamais d'un autre middleware `metier`. Deux middlewares métier communiquent par extensions (`lifeAnchor`, `rootHolders`).
  - **`technique`** (`cycle`) : sert les middlewares métier uniquement ; ne dépend que du niveau inférieur et ne peut être appelé directement par le niveau 3.
  - **`transverse`** (`calendar`, `navigation`, `financement`, `applications`) : sert les middlewares métier et les applications ; ne dépend que du niveau inférieur.

---

## 2. Socle technique (`api/src/socle/`) et contrats partagés (`shared/`)

### Contrat partagé neutre (`shared/`, DEC-02 & DEC-03)
Pour supprimer tout import direct `web/ → api/` tout en conservant une source unique de vérité :
- `shared/sections.json` — catalogue unique des 8 zones (`MQ`, `MP`, `MB`, `PT`, `CL`, et les zones techniques/transverses `FN`, `REG`, `SY`) et des flux inter-sections, lu par l'API (`api/src/socle/sections.mjs`), la base et Angular (`web/src/app/platform/sections.ts`).
- `shared/rjsf-texte/moteur.mjs` (+ `moteur.d.mts`) et `shared/rjsf-texte/dictionnaire-du-socle.json` — moteur pur de phrases à trous et dictionnaire standard `TS_*`, partagés entre l'API et Angular.
- `shared/targets.mjs` (+ `targets.d.mts`) — vocabulaire des cibles sémantiques neutres (`SemanticTarget` : `page`, `line`, `project`, `task`, `center`, `decisions`, `goal`, `core-project`, `core-tasks`) renvoyées de manière additive par l'API (`calendar`, `bpm/meteo`, `bpm/metrics`, détails d'erreur) et résolues par chaque interface via `TargetNavigation` (`web/src/app/platform/target.ts`).
- `shared/calc/formula.mjs` (+ `formula.d.mts`) — parseur et évaluateur pur de formules métier (borné à 4 096 caractères et profondeur 64), partagé entre `api/src/socle/calc/` (avec cache d'AST dans `metrics.mjs`) et Angular (`web/src/app/core/calculs-du-site.ts`).
- `shared/navigation-preview-csp.json` — empreinte SHA-256 unique du script d'aperçu navigation, consommée par `scripts/site-server.mjs` et Angular sans aucun couplage disque `site-server → web/src/app`.

### Découplage API ↔ sources Angular au build (`manifest.mjs`, DEC-02 & REV-04)
- `scripts/socle-manifest.mjs` (`npm run socle:manifest`, chaîné dans `npm run build`) génère `api/generated/socle-manifest.json` (non versionné) contenant les applications autonomes (`donnees.json`), la carte des réglages, les écrans de saisie, les appels des textes et le rapport de contrôle des écrans.
- `api/src/socle/manifest.mjs` résout automatiquement : manifeste gelé en profondeur en RAM (zéro `structuredClone` par requête) si `SOCLE_USE_MANIFEST=1`, `NODE_ENV=production` ou si `web/src/app` est absent du disque ; sinon scan direct en développement local ; sinon repli propre sans erreur `ENOENT`.
- `api/src/server.mjs` charge `site.env` avant d'importer dynamiquement les modules ESM (`socle`, `modules`, `http`) afin que toutes les variables d'environnement soient effectives dès le boot.

### Noyau d'assemblage, Object Management et réglages (`api/src/socle/`)
- `index.mjs`, `registry.mjs`, `scope.mjs`, `principles.mjs`, `errors.mjs`, `validation.mjs`, `clock.mjs` — assemblage par niveaux, isolation stricte de `scope.mjs` (objet dédié masquant `store`/`data`/`close` aux modules hors niveau 0), `inScope(registry, moduleId, fn)`.
- `data/data-manager.mjs`, `data/schemas.mjs`, `data/engines/{tables,sgbd,pg-payload,pg-screens}.mjs` (la mise en place de la base et les bases d'essai jetables sont dans `base-de-donnees/installation/`, notamment `base-essai.mjs`) — persistance P5 partitionnée par user dans PostgreSQL, seul moteur (détail au §7).
- `object-management/object-manager.mjs` — `om.command(...)` atomique, idempotent (`requestKey` + SHA-256), `tx.before`, `om.completeReference(...)`, audit profond `isDeepStrictEqual` (`UNTRACKED_WRITE`), contrôle runtime P4 des lectures (`get`/`find`/`list`/`owned`/`by`), journalisation et `om.simulate(...)`. Voir `docs/socle/integrite-des-commandes.md`.
- `object-management/inspect.mjs` — `Inspector` exécuté dans `scopeOf(m.id)`, contrôles `OM-ID-01`, `OM-REF-01`, `OM-REQ-01` + contrôles des modules, export debug (`socle-debug/0.3`), CSV et ZIP (`zipStore`).
- `parameters.mjs`, `runtime-context.mjs`, `calc/{formula,metrics,calculs-serveur,champs,champs-saisis,controle-ecrans}.mjs`, `carte-des-reglages.mjs`, `rjsf-texte/*`, `droits-reglages.mjs`, `champs-figes.mjs`, `applications.mjs`, `auth.mjs` — pilotage complet des réglages (649 paramètres, 38 métriques, 25 variables, 169 champs nommés, RBAC par famille, RJSF Texte Management et tables vivantes `formats`/`seuils`/`listes-systeme`/`calculs-serveur` isolés par instance `socle` via `AsyncLocalStorage`, authentification `scrypt` + HMAC-SHA256).

---

## 3. Contrat d'un module

```js
export default {
  id, label, level, role, // role (niveau 2) : 'metier' (défaut) | 'technique' | 'transverse'
  dependsOn: [],
  reads: [],              // natures externes lues (appartenant aux dépendances déclarées)
  kinds: {
    kind: {
      collection, prefix, label, section?,
      references: { field: { kind, required?, crossUser? } },
    },
  },
  parameters: [{ key, label, type, scope?, default, group, description, min?, max?, choices?, validate? }],
  variables:  [{ name, label, unit, description, resolve(ctx, socle) => ({ value, sources?, note? }) }],
  metrics:    [{ key, label, unit, decimals, group, description, formula }],
  extensions: { /* voir §4 */ },
  compositions: { name: (tx, input, socle) => result },
  migrations: [{ from, id, description, apply(draft, tx, socle) => changes[] }],
  checks(state, socle) => [{ rule, category, description, expected, observed, result, ids }],
  debug: { views(state, scope, socle), csv, derivedRelations(state), inspect(state, obj, socle) },
  setup(socle) => service,          // exposé sous socle.modules[id]
  routes(socle) => [[method, path, async ({ ctx, params, body, query }) => result]],
};
```

---

## 4. Extensions (21 hooks) et composition (1)

Toutes les extensions et la composition sont invoquées via `Registry` dans la portée de leur fournisseur (`inScope`).

| Extension / Composition | Fournie par | Consommée par | Rôle |
| --- | --- | --- | --- |
| `compteDuUser` | `users` | `administration` | Lit rôle et libellé d'un compte sans dépendance vers `users` |
| `userSummary` | `bpm` | `users` | Enrichit le résumé user (`bpmCompositionId`, `cycleState`, `bpmPreparation`, `entryCount`) |
| `initialUserBundle` *(composition)* | `bpm` | `users` (`createUser`, `register`) | Création atomique user → `coreProject` → Budget « Projet de vie » → Patrimoine → `bpmComposition` → `cycleLink` → `cyclePeriod` initial |
| `metricContext` | `bpm` | `administration` | Construit le contexte de calcul des métriques pour un user et une période |
| `recurringIncomeCents` | `bpm` | `patrimoine` / `administration` | Expose le revenu récurrent de référence du foyer sans dépendance ascendante |
| `champsFiges` | `patrimoine` | `socle/champs-figes` (`administration`) | Déclare `openingStock` et `openingDate` comme champs figés après première saisie |
| `provisionProjectEnvelope` | `budget` | `core` | Provisionne 1-à-1 une enveloppe `FN_envelopes` à la naissance de chaque `MP_core_projects` (hors racine de vie) |
| `financementTargets` | `budget` | `financement` | Adaptateur `coreProject` : résolution de cible, descente `envelopeId`/`envelopeAmountCents`, approbation de part de tâche et déclenchement de retour |
| `financementPeriod` | `bpm` | `financement` | Donne la période du cycle contenant une date pour dater la facturation des dépassements `FN_` |
| `coreProjectContext` | `budget`, `patrimoine`, `bpm` | `core` | Enrichit les vues projet et calcule leurs `pathways` |
| `taskContext` | `bpm` | `core` | Qualifie une tâche (`budgetedProjectTask`, `principalRootTask`, etc.) |
| `taskMoveGuard` | `budget` (`funding`) | `core` | Refuse le déplacement d'une tâche liée à des parts/dépenses/retours/demandes (`FORBIDDEN_BY_RULE`) |
| `onTaskStatusChange` | `budget` (`funding`) | `core` | Enregistre le retour ponctuel/récurrent au budget de vie quand une tâche passe à `done` |
| `onCoreProjectChange` | `budget` | `core` | Synchronise le `name` d'un Budget standard quand le `title` de son `coreProject` change |
| `lifeAnchor` | `budget` | `patrimoine` | Expose `{ id, coreProjectId }` du Budget de vie sans dépendance P6 `patrimoine → budget` |
| `rootHolders` | `patrimoine` | `budget` | Indique les objets détenant une racine `coreProject` (contrôle `BUD-BR-01`) |
| `operationGuard` | `budget` (`funding`), `bpm` | `budget` | Bloque les écritures sur projet abandonné, période close ou cycle verrouillé/en clôture |
| `recurrenceGuard` | `bpm` | `budget` | Bloque les récurrences touchant un cycle verrouillé/en clôture |
| `settlementGuard` | `budget` (`funding`) | `budget` | Vérifie la part de tâche et l'enveloppe au règlement (`OVERRUN_AUTHORIZATION_REQUIRED`) |
| `fundingPeriod` | `bpm` | `budget` (`funding`, `project-analysis`) | Donne la période du cycle contenant une date (datation des dépassements et `PRJ-03`) |
| `calendarDefaults` | `core`, `patrimoine`, `bpm` | `calendar` | Déclare les configurations livrées (`noyau`, `patrimoine`, `budgetPatrimoine`) sans couplage statique de `calendar/` vers les autres modules |
| `calendarSources` | `bpm` (`calendar-sources`) | `calendar` | Fournit les natures virtuelles `bpmReglement`, `bpmTache`, `bpmRendezVous` |

---

## 5. Services et routes exposés (213 routes)

- `users` (`/api/users/*`, 4 routes) : comptes, authentification, annuaire paginé, types.
- `administration` (`/api/admin/*`, 28 routes ; `/api/reglages/*`, 15 routes) : paramètres, bootstrap groupé `GET /api/reglages/bootstrap` (avec les seuls textes de l'interface ouverte), préférences, droits par famille (contrôlés par famille y compris sur `export`/`import`/`restore`), journal, points de restauration (élagage auto `MAX_AUTO_SNAPSHOTS = 30`), calculs, contrôle des écrans, champs saisis, sources, carte des réglages, RJSF Texte Management.
- `object-management` (`/api/om/*`, 9 routes ; `/api/_recette/*`, 2 routes) : inspection, architecture, export debug, recette (ciblage `?userId=` autorisé aux administrateurs en mode `required`).
- `core` (`/api/projects/*`, 4 routes ; `/api/tasks/*`, 8 routes) : projets et tâches du noyau.
- `cycle` (`/api/cycle`, 1 route) : sonde du cycle ; façade pure `cycle/api.mjs`.
- `calendar` (`/api/calendar/*`, 6 routes) : 3 calendriers paramétrés (`noyau`, `budgetPatrimoine`, `patrimoine`), préférences/formats utilisateur, cibles sémantiques `target` + `link` (DEC-03).
- `navigation` (`/api/navigation/*`, 3 routes) : réglages de présentation (`PUT` réservé admin) et catalogue des sections.
- `financement` (`/api/financement/*`, 15 routes) : enveloppes génériques (`FN_envelopes`), dépassements (`FN_envelope_overruns`), demandes de part (`FN_envelope_requests`), retours (`FN_envelope_returns`), abandon/reprise/clôture et cibles enregistrées.
- `budget` (`/api/budget/*`, 17 routes) : opérations, récurrences, postes, plafonds et spécialisation projets de la vie appuyée sur `financement`.
- `patrimoine` (`/api/patrimoine*`, 2 routes) : stock, capitalisations, hypothèses de projection, objectifs datés.
- `applications` (`/api/aa/*`, 7 routes ; `/api/reglages/applications`, 1 route) : CRUD et instanciation des applications autonomes.
- `bpm` (`/api/bpm/*`, 81 routes) : lectures, projets de la vie, cycle, clôture atomique (bilan figé dans la même tentative), bilans, météo (avec `target`), cap combiné `BpmApi.saveCap`.
- Couche HTTP (`api/src/http.mjs`, 10 routes) : `/api/health`, `/api/admin/runtime` (diagnostics pool PG, LRU, SSE et compteurs HTTP réservés admin), `/api/changes` (SSE), `/api/auth/*`, surcharge `GET /api/users`.

---

## 6. Principes d'architecture (P1–P6)

Six principes sont déclarés dans `api/src/socle/principles.mjs` et vérifiés par `api/test/principles.test.mjs`, `api/test/bpm-boundaries.test.mjs` et l'analyseur AST `api/test/helpers/source-dependencies.mjs` :

- **P1 · Sens unique** : `Registry.register` bloque les dépendances et références (`kinds.references`) ascendantes ; `scope.mjs` construit un objet dédié masquant `store`/`data`/`close` hors niveau 0 ; `inScope` et `Inspector` isolent les extensions et contrôles.
- **P2 · Écriture unique** : état gelé en profondeur ; `om.for(mod.id)` contrôle la propriété ; `tx.before` + `om.completeReference` + audit profond `isDeepStrictEqual` empêchent toute mutation furtive (`UNTRACKED_WRITE`).
- **P3 · Façade publique** : entre modules, seuls les imports `../<dep>/api.mjs` sont autorisés (contrôle AST récursif incluant `import()` dynamiques et réexports).
- **P4 · Lecture déclarée** : contrôlée à l'enregistrement ET à l'exécution dans `om.for(mod.id)` sur `get`, `find`, `list`, `owned`, `by`.
- **P5 · Données gérées** : `DataManager` sépare gestion (partitions, révisions, brouillons lazy CoW, rejeux) et moteur PostgreSQL (`sgbd`, le seul depuis le 17/12/2026).
- **P6 · Middlewares typés** : rôles `metier`, `technique`, `transverse` vérifiés à l'enregistrement.

---

## 7. Système de gestion des données (P5), partitions et moteurs

### 7.1 Couche de gestion (`api/src/socle/data/data-manager.mjs`)
- **Partitionnement par user** : `partitionOf(obj) = obj.userId || ''`. Partition système `''` pour paramètres globaux, réglages et catalogues `AA_*`.
- **Contexte & cache LRU** : `store.within(userId, fn)` et `store.withinSystem(fn)` (lecture seule de `SYSTEM_PARTITION` sans jamais activer `fullMode` ni charger les partitions utilisateur) via `AsyncLocalStorage`, cache LRU borné (`SOCLE_PARTITION_CACHE`, 64 par défaut ; un profil lu par une requête en cours ne sort jamais du cache), brouillons lazy CoW (`lazyDraft`), files sérialisées par partition, rejeu jusqu'à `MAX_ATTEMPTS = 12` sur `PERSISTENCE_CONFLICT`, historique `vocabulaire.textes*` stocké en diff compact (`#compactHistoryDiff`).
- **Schéma & journal** : `socle-store/0.6`, journal `PARAM_journal` départagé par séquence SQL (`JOURNAL_WINDOW = 2000` en mémoire).

### 7.2 Tables préfixées par section (`shared/sections.json`, `engines/tables.mjs`)
`MQ_` (Mon quotidien), `MP_` (Mes projets), `MB_` (Mon budget), `PT_` (Patrimoine), `CL_` (Cycles), `FN_` (Financement transverse), `REG_` (Réglages), `SY_` (Système + tables techniques `PARAM_store`, `PARAM_tables`, `PARAM_partitions`, `PARAM_journal`, `PARAM_limites`, `PARAM_colonnes`), `AA_<SEC>_` (Applications autonomes, ex. 18 tables `AA_MP_*` PRINCE2).

### 7.3 Bases d'essai (`base-de-donnees/installation/base-essai.mjs`, installées par l'installateur de la base)
PostgreSQL est le seul moteur (en local comme en ligne ; SQLite et les fichiers JSON ont été retirés le 17/12/2026). Tests, jeux d'essai, e2e, contrôles et poste de travail d'application ouvrent chacun un schéma jetable `essai_<hasard>` dans la base de test `SOCLE_PG_URL_ESSAIS` (désigné par le `search_path` de l'adresse), effacé à la fin ; la base du site (`api/data/site.env`) est toujours refusée, comme la remise à zéro de recette sur elle. Les scripts qui n'ont besoin que de l'assemblage (manifeste, contrat, carte, pilotage) appellent `createSocle({ sansBase: true })`, sans base.

### 7.4 Moteur PostgreSQL (`engines/sgbd.mjs`, `engines/pg-payload.mjs`, `engines/pg-screens.mjs`, DEC-01, DEC-05 & REV-03)
- **Installation à part (PR #193, 17/12/2026)** : le moteur ne fait **aucune DDL**. La base est installée de bout en bout par `base-de-donnees/` (déclaration du schéma, objets SQL, installateur, rechargement, préparation nocturne `base:preparer` et nettoyage du cache `base:nettoyer`) ; à l'ouverture, le moteur vérifie la version d'installation (`@installation` dans `PARAM_store`) et lit les catalogues installés (`PARAM_tables`, `PARAM_colonnes`, `PARAM_lectures`).
- **Schéma déclaratif complet (`base-de-donnees/schema/declarations.mjs`)** : colonnes métier typées (dont `text[]` natif pour `sourceOperationIds` et `tags`), **16 index uniques métier** (zéro index redondant), index partiels `WHERE col IS NOT NULL` sur les FK nullables clairsemées, **56 garanties `CHECK`** (listes fermées, montants positifs, plages, ordre de dates) et **38 clés étrangères composites multi-tenant `DEFERRABLE`** couvrant l'ensemble du cœur (`SY_`, `MQ_`, `MB_`, `MP_`, `PT_`, `CL_`, `FN_`) pour les **49 collections** inscrites dans `PARAM_tables` — **aucun `CREATE INDEX` dans `findBy()`** et **aucun parsing JSONB métier dans les 20 fichiers SQL**.
- **Procédures à empreinte et lectures nommées (`base-de-donnees/objets/`, `pg-screens.mjs`)** : **242 objets SQL** catalogués (**35 procédures** dont 27 de traitement, 4 lots de section `PROC_CL_lot` / `PROC_FN_lot` / `PROC_MB_lot` / `PROC_MP_lot` et 4 outils `outils.PROC_*` ; **126 fonctions déclarées** + `outils."FUNC_version_code"()` = **127** en base ; **24 vues** ; **56 tables** d'entrées/résultats et de suivi ; **1 index**), **39 lectures nommées** (27 `CALL` dont `fnEnveloppes`/`fnVentilations`/`fnAbandon`/`fnReglements`, 12 `SELECT`), deux étages de cache (lots en mémoire par révision + tables `<SEC>_res_*` / `PARAM_empreintes`), mémoïsation transactionnelle des empreintes par famille (`outils."FUNC_entrees_famille"`), enregistrement en arrière-plan groupé/dédupliqué en `REPEATABLE READ` et journalisation complète (`'total'` + `'enregistrer'`) dans `PARAM_lancements`. Voir [`PROCEDURES.md`](PROCEDURES.md).
- **Résilience pool (`sgbd.mjs`)** : gestionnaire `pool.on('error')`, timeouts (`connectionTimeoutMillis`, `idleTimeoutMillis`, `statement_timeout`), diagnostic `poolStats()` (incluant `enArrierePlan`).
- **Table de métadonnées durable (`PARAM_colonnes`)** : enregistre `(table_name, field_key, column_name, column_type)` (**844 colonnes**) en parallèle des `COMMENT ON COLUMN`, relu à l'ouverture sans aucun verrou DDL.
- **Lectures optimisées** : `readPartition()` dans une transaction `REPEATABLE READ READ ONLY` excluant les tables catalogue (`AA_MP_ref_*`) et les tables purement système (`REG_*`) du `UNION ALL` des partitions utilisateur.
- **Écritures sûres** : tri déterministe des partitions avant `UPDATE PARAM_partitions` (prévention des deadlocks) et conversion du code PostgreSQL `40P01` (deadlock) en `PERSISTENCE_CONFLICT` rejouable.
- **Temps réel multi-serveurs (DEC-01 & REV-03)** : `publishChange()` / `subscribeChanges()` sur canal PostgreSQL `LISTEN`/`NOTIFY` par schéma (connexion `pg.Client` dédiée avec `keepAlive`, reconnexion exponentielle réinitialisée après connexion réussie, notification synthétique `resync` à la reprise et garde de taille payload 7 500 octets).

---

## 8. Couche HTTP (`api/src/http.mjs`), SSE, observabilité et déploiement (`scripts/site-server.mjs`)

- **Authentification & hardening** : modes `local` et `required` (cookie `rjs_session` `HttpOnly; SameSite=Lax; Secure` ou `Bearer` HMAC-SHA256, `scrypt` + `verifyDecoy`, throttling `PARAM_limites` sur `login`, `register` et `credentials`, `clientAddress()` compatible multi-proxy via `SOCLE_TRUSTED_HOPS`, `try/catch` strict sur URL/cookies → `400`, `PUT /api/navigation/settings` admin-only).
- **Sécurité & observabilité** : en-têtes stricts, `x-request-id` par requête, `BODY_LIMIT = 1 Mo`, garde `Host` / `Origin` / `Sec-Fetch-Site` / `Content-Type: application/json`, CSP à nonce cryptographique par requête dans `scripts/site-server.mjs` (incluant `<style id="couleurs-des-signaux">` et MIME `.webp`), journalisation structurée JSON optionnelle (`api/src/socle/logger.mjs`, `SOCLE_LOG_JSON=1`) et métriques runtime admin (`GET /api/admin/runtime`).
- **Canal temps réel SSE (`GET /api/changes`, DEC-01 & REV-05)** :
  - `openChanges()` sans fenêtre de perte de révision, `announce()` durci (`try/catch`, retrait sockets morts), diffusion des écritures `SYSTEM_PARTITION` (`userId: null`) à tous les flux, `x-client-id` borné à 128 caractères, plafonds (`SOCLE_MAX_SSE` = 1 000, `SOCLE_MAX_SSE_PER_USER` = 10), relais inter-instances `LISTEN`/`NOTIFY`.
  - Côté Angular : `DataChanges` expose `remoteVersion` (changements distants / reprise SSE → `BpmRefresh` avec debounce `250 ms` et `visibilitychange`, branché sur tous les écrans `bpmLoader()` + 3 contrôleurs projets + `registre-projet`) et `localVersion` (écritures locales uniquement → zéro double GET).

---

## 9. Organisation du site Angular 22 (`web/src/app/`)

Angular 22.2 (100 % standalone, zoneless natif, signaux, TypeScript strict, Vitest).

| Dossier | Rôle |
| --- | --- |
| `platform/` | Contrats d'application (`application.ts`, `install-application.ts`), `APPLICATIONS` (`applications.ts`), façade `grand-noyau.ts`, cadre commun des applications autonomes (`cadre.ts`, `inscription.ts`, `page-context.ts`, PR #209), `sections.ts` (lit `shared/sections.json`), `target.ts` (`TargetNavigation` & `resolveSemanticTarget`, DEC-03), `source-link.ts`, `reglage-du-site.ts` |
| `core/` | Client `Api`, `AuthSession`, `SiteBootstrapService` (1 GET groupé `/api/reglages/bootstrap`, textes de l'interface ouverte ; ceux d'une autre se lisent à l'entrée, `plan/interface-du-contenu.ts`), `RecetteContext`, `DataChanges` (`localVersion` & `remoteVersion`), formats/seuils (avec propagation `CSP_NONCE`)/listes/calculs (importe `shared/calc/formula.mjs`)/droits/apparence, `rjsf-texte/` (importe `shared/rjsf-texte/moteur.mjs` et `dictionnaire-du-socle.json` — zéro import `web → api`) |
| `presentation/styles/` | Couche de présentation partagée (`presentation: 'forecast'`), découplée des noms d'interfaces par `[data-interface-frame]` (`_tokens.scss`, DEC-04) ; feuilles Réglages et Calendrier chargées paresseusement (−89 Ko sur le CSS global) |
| `reglages/` | Section technique Réglages (extraite hors d'`astra/`), dont les **18 pages + feuilles SCSS** sont chargées paresseusement à la demande (`REGLAGES_LOADERS` + `chargerOriginaux()` restreint aux 9 routes textes/RJSF) |
| `bpm/` | **Archive BPM-Astra** (plus testée, doit seulement compiler) : écrans métier, `BpmApi`, **contrat d'interface** (`bpm/contrat-interface/{declaration,ecrans}.ts` + `styles/`) exposant **8 contrôleurs headless réutilisables** (`BpmCapsController`, `BpmTasksController`, `BpmProjectsController`, `BpmClosingController`, `BpmProjectController`, `BpmExpensesController`, `BpmCenterController`, `BpmBilansController`) et 6 feuilles SCSS factorisées |
| `astra/` | Interface standard **BPM-Astra** (`role: 'standard'`, `resolveTarget: resolveAstraTarget`), 5 parties (`astra-parts.ts`), cadre `AstraPartFrame` (`data-interface-frame`) |
| `mon-projet-de-vie/` | Interface spécifique **Mon projet de vie** (`role: 'specifique'`, `origine: { interface: 'bpm-astra', commit }`, `resolveTarget: resolveMpvTarget`), parcours en 5 étapes, `textesALaLecture()`, cadre `MpvCadre` (`data-interface-frame` + `mpv-cadre.controller.ts`) et `pages/` structuré en 12 façades minces, 2 compositions de volets (`mpv-mouvements`/`mpv-volets`) et 5 pages natives (`mpv-quotidien`, `mpv-budget`, `mpv-postes`, `mpv-objectifs-dates`, `mpv-cycle-reglages`) déléguant l'accès à `BpmApi` à leurs contrôleurs sans rendu via les deux barils `mon-projet-de-vie/bpm/contrat-interface/{connexion,composants}.ts` (PR #211) |
| `sections/` | 5 applications autonomes (`quotidien`, `projets` PRINCE2 `/mes-projets` inscrit dans la palette MPV, `budget`, `patrimoine`, `cycles`), séparées en `fonctionnalites/` et `application/`, rattachées au cadre commun `platform/cadre` (PR #209/#210) |
| `calendar/`, `plan/`, `navigation/`, `projects/`, `tasks/`, `middleware/`, `object-management/`, `admin/`, `home/`, `shared/` | Services transverses et interfaces du Socle |


**Fronts spécialisés (Roosevelt, 11/12).** BPM-Astra (`astra/` + `bpm/`) est l'archive de la base : consultable, plus
testée, on en repart pour un nouveau front. Chaque front copie la connexion au back office et les écrans, puis se
spécialise en **retirant pour préciser, au niveau de l'interface seulement** ; le back office n'est jamais dupliqué.
Trois règles : (1) **l'API HTTP ne fait qu'ajouter** (`npm run contrat` et `npm run fixtures:web` refusent un retrait,
`api/scripts/contrat-additif.mjs`) ; (2) **l'archive n'est plus testée** (les tests du site excluent `bpm/**/*.spec.ts`
et `astra/*.spec.ts`, l'e2e ne lance plus `astra.e2e` ni `bpm-navigation.e2e`) ; (3) **chaque copie note son origine**
(`origine: { interface, commit }`), et `git diff <commit> -- web/src/app/<interface>` montre sa spécialisation.

**Mon projet de vie, premier front spécialisé.** Sa copie de BPM vit dans `web/src/app/mon-projet-de-vie/bpm/` :
connexion au back office (`data/`, `BpmApi`), écrans, contrat d'interface, modèles et leurs tests. Ses pages, son cadre et
sa déclaration n'importent que cette copie, jamais `bpm/` ni `astra/`, et seule cette copie parle HTTP
(`api/test/application-isolation.test.mjs`). Le contenu (textes, dictionnaire), les Réglages et RJSF TM restent des
fonctions transverses partagées. `npm run controle:mpv` garde la copie spécialisée : aucun fichier jamais chargé, aucun
membre ni style inemployé, aucun fichier de plus de 400 lignes (aucune exception depuis le 23 décembre ; `scripts/controle-mpv-plafond.json` est vide).

---

## 10. Gouvernance automatisée, tests et CI (`.github/workflows/ci.yml`)

- **Mode de la PR (`scripts/mode-pr.mjs`)** : séparation stricte `socle` vs `application` et protection de `bpm/contrat-interface/`.
- **Contrat figé (`npm run contrat`, `api/scripts/contrat-additif.mjs`)** : photo TypeScript de l'interface du grand noyau / cadre autonome / contrat d'interface (membres publics **et `protected`** des contrôleurs partagés : **343 exports** dans `api/test/contrat/interface-site.json` = 165 + 9 + 9 + 6 + 154), **213 routes API** (dont 15 `/api/financement/*`) et **51 contrats d'écriture `POST`/`PUT` critiques** (`api/test/contrat/ecritures-api.json`, incluant les 12 écritures `/api/financement/*`), et **champs envoyés et reçus des 216 demandes CHUB** (`api/test/contrat/champs-chub.json`, version lisible : [`socle/CHAMPS-DES-DEMANDES.md`](socle/CHAMPS-DES-DEMANDES.md)).
- **Pipeline de certification (`npm run livrer:certifier`)** : porte sécurité (`--securite` en CI : garde `site.env`, 0 secret suivi dans Git, `npm audit --omit=dev`, intégrité `deploy-check.mjs`), garde-fous statiques, installation de base vierge, tests API/Site, build, seeds et E2E.
- **Contrôles statiques (`npm run api:check`, `npm run lint`, `controle:*`, `vocabulaire`, `styles:audit`, `styles:extract -- --check`)** : vérification JS/TS sur `api/src` + `shared/`, garde anti-import `web/src/app/ → api/`, 10 ratchets de conformité (calculs écran 0, textes en dur 0, classes mortes 0, carte des réglages suivie à travers `@Component` et `@Directive`).
- **Dictionnaire SQL maintenu automatiquement (`npm run base:champs`, `api/test/champs-base.test.mjs`)** : `docs/FORECAST-CHAMPS.csv` est régénéré depuis une installation vierge (`base-de-donnees/scripts/champs.mjs`) et vérifié octet pour octet en CI (`npm run base:champs -- --verifier`) ; les requêtes de contrôle de `docs/FORECAST-CONTROLES.sql` sont exécutées dans le même test.
- **Tests** : suite Node `npm test` sur bases d'essai PostgreSQL (`SOCLE_PG_URL_ESSAIS`, dont boot autonome API sans `web/src/app`), suite Vitest avec plancher de couverture (`coverage-threshold.mjs` : 74/71/65/64 %), jeux d'essai (`npm run seeds:check`), E2E Chromium (`npm run e2e:ci`).

---

## 11. Documents complémentaires

- [`socle/MOTEUR-M-EXT.md`](socle/MOTEUR-M-EXT.md) — architecture de référence du moteur unifié `M_`, transmission 3 niveaux `M_EXT_`, 10 organes `M1`→`M10` et règles d'isolation (décisions A1–A8).
- [`archives/etude-architecture/ETUDE-ARCHITECTURE-COMPLETE-BASE-A-PRESENTATION-v4.0.md`](archives/etude-architecture/ETUDE-ARCHITECTURE-COMPLETE-BASE-A-PRESENTATION-v4.0.md) — étude d'architecture complète (v4.0, archivée) de la base PostgreSQL aux présentations, mesures et protocole de livraison.
- [`PROCEDURES.md`](PROCEDURES.md) — règles et mécanisme commun des procédures de calcul en base.
- [`FORECAST-SQL.md`](FORECAST-SQL.md) & [`FORECAST-CHAMPS.csv`](FORECAST-CHAMPS.csv) — guide SQL, contrôles DBeaver ([`FORECAST-CONTROLES.sql`](FORECAST-CONTROLES.sql)) et dictionnaire du schéma auto-généré (`npm run base:champs`).
- [`bascule-des-calculs-en-base.md`](bascule-des-calculs-en-base.md) — bilan de la bascule des calculs métier en base (PR #180 à #208).
- [`REGISTRE-DECISIONS-ARCHITECTURE.md`](REGISTRE-DECISIONS-ARCHITECTURE.md) — registre complet des décisions tranchées (`DEC-01` à `DEC-07`) et pistes d'évolution P0/P1/P2.
- [`DEPLOIEMENT.md`](DEPLOIEMENT.md) — mise en ligne, variables d'environnement, manifeste de build, SSE et exploitation.
- [`base-de-donnees/README.md`](../base-de-donnees/README.md) — cycle d'installation, mise à jour (`base:mettre-a-jour`), préparation nocturne et dictionnaire SQL.
- [`socle/integrite-des-commandes.md`](socle/integrite-des-commandes.md) — règles d'intégrité `ObjectManager`.
- [`CHANGELOG.md`](../CHANGELOG.md) — journal daté des livraisons.
