# RJS Forecast — Architecture du socle et des trois niveaux

[Mon projet de vie, navigation, réglages et plafonds du budget récurrent](MON-PROJET-DE-VIE.md) · 15 décembre 2026.

Référence de conception : *Socle, règles et écrans v0.4* et *J1 v0.2*. Ce document fixe les **contrats
entre modules** du code. Les questions ouvertes (A, contextes C01‑C18) ne sont pas tranchées ici : quand le
code a besoin d'un comportement provisoire, il est marqué **[P]** (proposition) et rendu administrable ou
réversible.

## 1. Niveaux et modules

| Module (dossier `api/src/modules/…`) | Niveau | Dépend de | Natures d'objets (préfixe ID) |
|---|---|---|---|
| `users` — Gestion des utilisateurs | 0 transverse | — | `user` (usr) |
| `administration` — Administration | 0 transverse | — | (paramètres, journal : collections système) |
| `object-management` — Object Management (routes de debug) | 0 transverse | — | — |
| `calendar` — Calendrier (service paramétrable) | 0 transverse | users | — (lit les natures déclarées au registre) |
| `core` — Noyau transverse | 1 | users | `coreProject` (prj), `task` (tsk) |
| `budget` — Budget Management (middleware) | 2 | core | `budget` (bud), `costCenter` (cc), `operation` (op), `recurrence`, `projectOverrun` (ovr), `taskBudgetRequest` (dmt) |
| `patrimoine` — Patrimoine Management (middleware) | 2 | core, budget | `patrimoine` (pat), `capitalization` (cap), `lifeGoal` (obj) |
| `bpm` — Budget/Patrimoine Management (application) | 3 | core, budget, patrimoine | `bpmComposition` (bpm), `cycleLink` (cyc), `closure` (clo) |

Règle : un module ne dépend que de modules de niveau inférieur ou égal (vérifié par `Registry.register`).
Un niveau supérieur **enrichit** un niveau inférieur par des **extensions** (inversion de dépendance) : le
noyau ne connaît ni Budget ni BPM.

**Répartition des responsabilités.** Le noyau est la colle des trois niveaux (projets, tâches, Object Management) et
reste minimal. Les deux middlewares portent **toutes** les règles métier et fonctionnelles de leur domaine (Budget :
opérations, récurrences, règlements, plafonds, financement des projets de la vie ; Patrimoine : stock, capitalisations, objectifs datés et projections). BPM est le module applicatif : il compose les objets, porte le cycle et les clôtures, et prend en
charge la complexité de l'interface — présentation, facilitation (raccourcis, parcours guidés), enchaînements de cause à
conséquence. Il ne réécrit pas une règle d'un middleware : il appelle ses commandes et affiche ses refus. Côté site,
les gestes de financement passent par un seul service (`web/src/app/bpm/ui/project-funding.ts` : `ProjectFunding`,
vocabulaire `FUNDING`, libellés d'actions `FUNDING_ACTIONS`), partagé par la fiche d'échéance, la page projet, la
gestion des projets et la page projet de vie.

## 2. Socle technique (`api/src/socle`)

- `registry.mjs` — `Registry` : modules, natures d'objets, préfixes, `collect(field)`, `extensions(name)`, `composition(name)`.
- `data/data-manager.mjs` — `DataManager` (`socle.store`, alias `socle.data`) : la couche de gestion des données, **partitionnée par user** (voir §9 et §16). `store.mjs` ne fait plus que réexporter ses outils pour les scripts. Écritures en série par partition, en parallèle entre partitions ; une écriture concurrente venue d'une autre instance sur la même base est détectée par la révision (`PERSISTENCE_CONFLICT`), relue puis rejouée, sans rien écraser.
- `indexes.mjs` — index mémorisés par version de partition (`memo`, `indexBy`, `objectsWith`, `positions`) : voir §16.
- Migrations : chaque module déclare `migrations: [{ from, id, description, apply(draft, tx, socle) }]` ; au chargement d'un schéma ancien (`j1-store/0.2`, `socle-store/0.3`, `socle-store/0.4`), elles s'exécutent dans une seule mutation, conservent les IDs et sont tracées dans `state.migrations`. Schéma courant : `socle-store/0.6` (migration depuis 0.5 incluse).
- `clock.mjs` — `today()` : date du jour du socle (`SOCLE_TODAY` en recette).
- `object-management/object-manager.mjs` — `ObjectManager` (`socle.om`) ; le brouillon `tx.draft` est copié objet par objet, à la lecture (voir §16.3) :
  - `om.command(action, ctx, input, fn, { creation?, anonymous? })` → **seul chemin d'écriture**. Une écriture atomique ; `creation: true` exige `input.requestKey` (idempotence) ; journal automatique.
  - dans la fonction synchrone `fn(tx)`, utiliser `om.create(tx, kind, fields)`, `om.update(tx, obj, patch)`, `om.checkRevision(obj, n)`, `om.owned(tx.draft, kind, id, tx.userId)`, `om.reference(tx.draft, {field, id, kinds, userId})`. `tx.before` conserve l’état gelé au début de la tentative. `tx.draft` contient les changements en cours.
  - `om.completeReference(tx, obj, field, id)` complète une référence vide à la création quand deux objets se désignent mutuellement. Voir [Intégrité des commandes](socle/integrite-des-commandes.md).
  - les références déclarées dans `kinds[k].references` sont contrôlées à chaque `create`/`update` (existence, nature, même user).
- `object-management/inspect.mjs` — `Inspector` (`socle.inspector`) : inventaire, inspection, relations, contrôles, `exportDebug`, CSV. Les modules contribuent `debug.views`, `debug.csv`, `debug.derivedRelations`, `debug.inspect`, `checks`.
- `parameters.mjs` — `Parameters` (`socle.parameters`) : paramètres déclarés par les modules, valeur effective (défaut du code / administration), révision, historique.
- `calc/formula.mjs` + `calc/metrics.mjs` — `MetricEngine` (`socle.metrics`) : **chaque chiffre présenté est une métrique** dont la formule est le paramètre administrable `metric.<clé>`. `metrics.evaluate(ctx, key)` renvoie valeur, formule, révision du paramètre, explication substituée, entrées (variables avec leurs objets sources, ou métriques imbriquées). Valeur inconnue = `null`, propagée, jamais remplacée par 0 sans `siInconnu(x, 0)` explicite.
- `validation.mjs` — `text`, `date`, `money` (euros → centimes entiers), `integer`, `oneOf`, `expectedRevisionOf`, `pick`.

## 3. Contrat d'un module

```js
export default {
  id, label, level, dependsOn: [],
  kinds: { kind: { collection, prefix, label, references: { field: { kind, required? } } } },
  parameters: [{ key, label, type: 'formula'|'number'|'integer'|'text'|'list'|'boolean', default, group, description, min?, max?, validate? }],
  variables:  [{ name, label, unit, description, resolve(ctx, socle) => ({ value: number|null, sources: [{ id, kind, label, amount, date }], note? }) }],
  metrics:    [{ key, label, unit: 'EUR'|'%', decimals, group, description, formula }],
  extensions: { /* voir §4 */ },
  compositions: { name: (tx, input, socle) => result },
  checks(state, socle) => [{ rule, category: 'integrity'|'pathway'|'not-implemented', description, expected, observed, result: 'passed'|'failed'|'warning'|'not-run', ids }],
  debug: { views(state, scope, socle) => ({ viewName: rows }), csv: { 'file.csv': { view, columns } }, derivedRelations(state) , inspect(state, obj, socle) },
  setup(socle) => service,          // exposé sous socle.modules[id]
  routes(socle) => [[method, path, async ({ ctx, params, body, query }) => result]],
};
```

Contexte de métrique : `ctx = { state, userId, period: { key, start, end } | null, budgetId, patrimoineId }`,
fourni par l'extension `metricContext` du niveau 3.

## 4. Extensions (niveaux supérieurs → inférieurs)

| Extension | Fournie par | Consommée par | Signature |
|---|---|---|---|
| `coreProjectContext` | budget, patrimoine, bpm | core | `(state, projectId, socle) => partial { enrichment?, pathways? }` fusionnés |
| `taskContext` | bpm | core | `(state, task, socle) => { qualification }` |
| `operationGuard` | bpm | budget | `(state, { userId, budgetId, date, previousDate }, socle) => void` (lève `PERIOD_CLOSED`) |
| `metricContext` | bpm | administration (aperçu de formule) | `(state, userId, socle, { periodKey? }) => ctx` |
| `taskMoveGuard` | budget (financement) | core | `(state, { task, fromProjectId, toProjectId }, socle) => void` : peut refuser un changement de projet (`FORBIDDEN_BY_RULE`, `details.links`) |
| `onTaskStatusChange` | budget (financement) | core | `(tx, { task, previousStatus }, socle) => effects[]` : dans la même écriture que le changement d'état ; effets rendus par la commande (`effects`) |
| `settlementGuard` | budget (financement) | budget | `(state, { userId, budgetId, direction, amountCents, realizedDate, taskId, operationId, recurrenceId, occurrenceDate }, socle) => void` : validation d'un règlement (lève `OVERRUN_AUTHORIZATION_REQUIRED`) |
| `fundingPeriod` | bpm | budget (financement) | `(state, userId, ymd, socle) => { key, start, end } \| null` : période du cycle qui contient la date (datation de la facturation des dépassements) |

Compositions enregistrées : `initialUserBundle` (bpm) déclenchée par `users.createUser` ; dans une seule
transaction : user → projet noyau principal → Budget « Projet de vie » → Patrimoine → composition BPM → liaison de cycle.

## 5. Services exposés (signatures fixées)

### users (`socle.modules.users`)
- `createUser(input{requestKey, label, userType, ...bundle})` — commande `createUser` (anonyme, création). Appelle la composition `initialUserBundle` si enregistrée. Renvoie `{ userId, ...résultat composition, replayed }`.
- `updateUser(ctx, id, {label?, userType?, expectedRevision})`, `listUsers()`, `buildUser(tx, {label, userType})`.

### core (`socle.modules.core`) — niveau 1
- Builders : `buildProject(tx, {title, description, priority, startDate, dueDate})`, `buildTask(tx, {..., projectId})`.
- Commandes J1 conservées : `createCoreProject`, `updateCoreProject`, `createTask`, `updateTask`, `attachTask`, `detachTask`, `changeTaskStatus`, `setTaskTime`.
- Lectures : `listProjects(ctx)`, `readProjectDetail(ctx, id)`, `listTasks(ctx)`, `readTask(ctx, id)`.

### budget (`socle.modules.budget`) — niveau 2
- Builders : `buildLifeBudget(tx, { coreProjectId })` (unicité VIE-01, nom « Projet de vie », `role: 'life'`), `buildStandardBudget(tx, { coreProjectId, parentBudgetId, name })`.
- Lectures : `lifeBudgetOf(state, userId)`, `costCentersOf(state, userId)` (standards du type de user + personnalisés), `operationsOf(state, budgetId, { from, to })`.
- Commandes : `createOperation(ctx, {requestKey, budgetId?, direction, label, amount, date, status, costCenterRef})`, `realizeOperation(ctx, id, {expectedRevision, amount?, date?})`, `updateOperation(ctx, id, {...})`, `addCustomCostCenter(ctx, {requestKey, label, direction})`.
- Opération : `direction: 'income'|'charge'`, `amountCents` (prévu), `status: 'planned'|'realized'`, `realizedAmountCents`, `realizedDate`, `costCenterRef: 'std:<clé>' | <id costCenter>`, `recurrenceId`/`occurrenceDate` (règlement d'une occurrence), `note`, `taskId`. Une réalisation datée du futur est refusée (`FUTURE_REALIZATION`).
- Récurrences (`recurrence.mjs`) : définition `recurrence` (cadence `weekly|monthly|yearly`, `firstDate`, `endDate?`, montant, centre, note, tâche) ; occurrences virtuelles de clé `rec_…@AAAA-MM-JJ` (mensuelle bornée à la fin de mois) ; `settleOccurrence` crée l'opération réglée (double règlement refusé : `ALREADY_SETTLED`) ; `updateRecurrence` s'applique aux occurrences encore attendues, les règlements restent intacts et la première date/cadence sont figées dès le premier règlement.
- Moteur unique de lignes : `budgetLines(state, budgetIds, { from, to, by: 'planned'|'realized' })` — le registre sélectionne par date prévue, les sommes du réalisé par date réelle ; les six variables `budget.*` en dérivent.
- `setCaps(ctx, { caps, expectedRevision })` : plafonds facultatifs par centre de charge (`capsCents`).
- Financement des projets de la vie (`funding.mjs`, `socle.modules.budget.funding`) : règles et commandes de
  l'enveloppe attribuée par le budget de vie à ses Budgets standards, des parts des tâches, des retours, des demandes
  de part et des dépassements. Chiffres purs `fundingFigures(state, budget)` et `taskFunding(state, figures, taskId)`
  (part, engagé, réglé, reste, `openCents`, `paidBeforeCents`, `unusedCents` d'une tâche terminée) ; commandes
  `allocate`, `setTaskShare` (`authorizeOverrun: true` : le manque au-delà de l'enveloppe est autorisé dans la même
  écriture), `releaseTaskShare` (part non consommée d'une tâche terminée rendue à l'enveloppe), `setTaskReturn`,
  `requestTaskBudget`, `decideTaskBudget`, `requestOverrun` (`approve: true` : demandé et autorisé d'une écriture),
  `decideOverrun` (rend `notice` quand la demande liée revient au projet), `billOverruns` ; règlement financé
  `fundSettlement` : un règlement (`createOperation`, `updateOperation`, `realizeOperation`, `settleOccurrence`) passé
  avec `fund: true` porte d'abord la part de la tâche au nécessaire et autorise le dépassement éventuel, puis subit la
  garde ; builder `startTaskFunding(tx, budget, cents|null)` (enveloppe de 0 € refusée) ; extensions `settlementGuard`
  (part de tâche et enveloppe ; ses refus disent `grantOverrunCents` et `pendingCovers`), `taskMoveGuard`,
  `onTaskStatusChange` (retour au budget de vie). Les commandes rendent l'essentiel ; la fiche du projet est relue par
  BPM. Un geste de l'interface = une commande : l'interface n'enchaîne plus demande, décision et écriture rejouée.

### patrimoine (`socle.modules.patrimoine`) — niveau 2
- Builders : `buildPatrimoine(tx, { coreProjectId, principalBudgetId, openingStock?, openingDate?, objective? })` (unicité PAT-01), `buildCapitalization(tx, { patrimoineId, amountCents, date, source })`.
- Lectures : `patrimoineOf(state, userId)`, `stockOf(state, patrimoineId)` (sources détaillées).
- Commandes : `setOpeningStock(ctx, {amount|null, date, expectedRevision})`, `setObjective(ctx, {amount|null, expectedRevision})`.

### bpm (`socle.modules.bpm`) — niveau 3
- Composition `initialUserBundle`, commande `createLifeSubproject` (branche : Budget standard + projet noyau propre + ≥ 1 tâche).
- Projets de la vie (`projects.mjs`, `s.projects`) — les projets et tâches restent ceux du noyau (création et
  édition dans le noyau ; rattachement et état par ses commandes) ; leur financement (champs `allocationCents`,
  `allocationDate`, `taskSharesCents`, `taskReturns` des Budgets standards, natures `projectOverrun` et
  `taskBudgetRequest`) est exécuté par le middleware Budget (`budget/funding.mjs`) ; BPM compose les créations, ajoute
  le réglé de la période du cycle (`projectBudget`), rend les fiches et les contrôles de fin de cycle, et expose : `overview(ctx)`, `tasksOverview(ctx)`, `projectDetail(ctx, coreProjectId)`,
  `adoptProject(ctx, {requestKey, coreProjectId, name?})`, `allocate(ctx, budgetId, {amount, expectedRevision})`,
  `setTaskShare(ctx, budgetId, taskId, {amount|null, expectedRevision})`, `setTaskReturn(ctx, budgetId, taskId,
  {label, amount|null, cadence, expectedRevision})`, `requestOverrun(ctx, budgetId, {requestKey, taskId?, reason,
  amount})`, `decideOverrun(ctx, id, {decision, expectedRevision})`, `billOverruns(ctx, {budgetId?})`. Règles [P] :
  le budget attribué est une charge non récurrente spéciale du budget de vie (présentée, jamais totalisée) ; les
  charges d'un projet comptent dans le Dépensé du budget de vie à la validation de leur règlement, depuis la date
  d'attribution (`projets.chargesReglees`) ; tout dépassement (part ou règlement) attend l'accord du budget de vie,
  puis il est facturé à la fin de la période en cours du cycle et intégré au budget attribué ; contrôles PRJ-01 à 03.
- `dashboard(ctx)`, `explainFigure(ctx, key, {periodKey?})`, `configureCycle(ctx, {anchorDay, startDate, expectedRevision})`, `closePeriod(ctx, {requestKey, periodKey, expectedResultCents})` (aperçu partagé `closingContract`, refus `CLOSING_PREVIEW_STALE`), `closures(ctx)`. Une clôture enregistre `figures` (chiffres de la période) et `stockBeforeCents` ; `figuresFor` relit une période close avec ses chiffres enregistrés et une comparaison séparée.
- Parcours de clôture (`bpm/closing.mjs`, page « Clôture du cycle ») : suivi des **points** du cycle, puis clôture. Un point est un évènement qui demande une revue : échéance prévue du budget de vie (récurrente, ou saisie comme prévision : `entryStatus: 'planned'`), flux prévu d'un projet financé par le cycle, décision de financement en attente (`projectOverrun`, `taskBudgetRequest`). L'étape « Vérifier le compte » (point, contrôle, page `cloture/compte` et lecture `GET /api/bpm/balance`) est retirée le 28 novembre 2026. Il s'ouvre quand l'évènement entre dans le cycle (`enteredOn`, ou premier jour du cycle) et se clôt là où il vit (`closedAt` / `closedOn` posés par Budget au règlement ou à l'écart ; `decidedAt` d'une décision). `closingJourney(ctx)` : phase `running` (suivi, sans action de clôture) / `to_close` (mode clôture), points ouverts / clos / reportés / hérités, complétude = (clos + reportés) / points, impacts sur le cycle suivant ; `closingBrief(ctx)` (`GET /api/bpm/closing/brief`) : résumé lu par le cadre Astra (bandeau du mode clôture, point clos signalé à l'instant). `closingDecision(ctx, {periodKey, defer?: {pointId, toPeriodKey}})` (décisions gardées sur la liaison de cycle, `closingPlan`, valables seulement en clôture) : un point non bloquant non validé se revoit dans le cycle choisi (le suivant pour une décision, jusqu'à 24 cycles pour une échéance). `finalizeClosing(ctx, {requestKey, periodKey, expectedResultCents})` : refusée sous 100 % (`CLOSING_INCOMPLETE`) ; en une écriture, clôture (marques des points reportés dans `journey.deferred`) + reports inscrits au premier jour de leur cycle (`budget.carryOverLine`, `carriedFrom` / `carriedTo`). Paramètre `bpm.verrouCycleSuivant` (actif par défaut) : tant qu'un cycle terminé attend sa clôture, il est en clôture (aucune prévision n'y entre : `CYCLE_IN_CLOSING`, gardes `operationGuard` via `opens` et `recurrenceGuard` via `opens`) et le cycle suivant attend (toute entrée datée de lui ou après : `CYCLE_AWAITING_CLOSURE`). `closePeriod` reste la clôture comptable seule (reprises de données, scénarios).
  - **Actions du cycle** (`bpm/cycle-actions.mjs`) : tout ce qui a été enregistré sur Astra et touche le cycle, classé en catégories (argent du quotidien, projets de la vie, budget récurrent, plafonds et postes, cap et patrimoine, cycle et clôture, autres). Sources : le journal du socle (limité aux 2 000 dernières commandes, tous users) et, avant son début, la création (`provenance`) et la dernière modification (`lastChange`) de chaque objet. Une écriture datée touche le cycle par ses dates (même faite en clôture) ; un réglage, s'il a été fait pendant le cycle. **Catalogue** : une commande du site = une ligne (objet principal, catégorie, verbe) ; une commande inconnue paraît dans « Autres actions », les commandes sans effet sur un cycle sont écartées. Toute nouvelle action du site s'ajoute au catalogue.
  - **Contrôles de cohérence** (`bpm/closing-checks.mjs`) : bloquants (points traités, compte vérifié, données intègres via l'inspecteur du socle, résultat recalculé à l'identique), à voir (mouvements sans poste, plafonds dépassés), pour information (écarts au prévu, règlements après le dernier jour). `finalizeClosing` est refusée tant qu'un contrôle bloquant échoue (`CLOSING_INCOHERENT`) et fige dans la clôture `journey.actions` (actions compactes) et `journey.checks` (historisation du cycle).
  - Page (état du 26 novembre 2026) : **plus de synthèse en tête** ; quatre sections, du plus important au moins crucial : 1 à valider, 2 cohérence du cycle, 3 **synthèse** du résultat et de ce que le cycle laisse au suivant (encadrés de chiffres clés et répartition par nature, provisoire tant que le cycle n'est pas clos ; le détail reste dans le bilan, « Lire le bilan détaillé → »), 4 clôturer. Dans la section 4, le bouton « Clôturer le cycle » reste **grisé** (avec l'explication en bulle) tant que la clôture n'est pas débloquée, c'est-à-dire tant que tous ses critères ne sont pas réunis ; il ouvre alors le détail de la clôture ; les actions du cycle, consultatives, tiennent sur une ligne dépliable (`closing-journal.ts`). La page s'ouvre repliée : chaque section garde ses encadrés de chiffres clés et son tableau sur deux lignes (`closing-kit.ts`), le détail se déplie. Code couleur d'alerte commun (`AlertTone`) : vert pour ce qui est bon, puis bleu, jaune, orange et rouge selon la gravité. Chaque contrôle porte sa résolution (`resolution` : ce qui ne va pas, pourquoi, étapes avec l'endroit où agir, progression ; éléments avec leur cible), présentée par `closing-resolution.ts` ; l'état au dernier passage (stockage de session) dit, au retour, ce que l'action a changé. Partout où un problème s'affiche (points à valider, compte, étapes et éléments de la cohérence, barre d'actions), « Régler le problème », à gauche du lien vers la page qui le corrige, ouvre le formulaire du site **en fenêtre sur la page de clôture même** (`closing-dialogs.ts`), pour continuer à vérifier et corriger ce qui reste : fiche de l'échéance (`bpm-line-detail`, échéances et flux des projets), carte de décision du projet (`bpm-overrun-request`, `bpm-task-requests`, gestes `ProjectFunding`), comparaison du Rapprochement bancaire (`bpm-bank-reconciliation`, confirmation du compte en clôture), plafond du poste (`bpm-cap-dialog`), saisie d'un mouvement manquant déjà réglé (`bpm-entry-flow`, `defaults.status: realized`). Une page de liste sans formulaire unique garde seulement son lien ; ses éléments ont chacun leur fenêtre.
- Préparation (C06) : `preparation(ctx)` (prêt / à préparer / incohérent, sans écriture) et `prepareComposition(ctx)` ; contrôle BPM-01 « exactement un » ensemble principal.
- Lectures communes (`reads.mjs`, `s.reads`, assemblée depuis `reads-shared`, `reads-register`, `reads-centers` et `reads-outlook` : voir §16.4) : `summary`, `register`, `lineDetail`, `centers`, `centerDetail`, `incomes`, `balance` (avec rapprochement), `history` (paginé), `impact`, `budgetType`, `due`, `events`, `directives`, `projection` (+ simulation `extra`, comparaison des apports), `previewEntry` (aucune mutation). Chaque lecture porte le contexte commun (user, périmètre, budgets, période début inclus/fin exclue, date de calcul, révision).
- Partir de zéro : `setupProfile(ctx)` et `setupProject(ctx, input)` — une commande rejouable ; mode `principal` (configure l'ensemble existant, met à jour les lignes du budget type sans les recréer) ou `branch` (Budget standard + projet noyau + ≥ 1 tâche, sans second Patrimoine).
- Vision et objectifs : `updateVision`, `goals`, `createGoal`, `updateGoal`, `removeGoal` (archivage `removed`) ; projection déléguée à `patrimoine/projection.mjs` (convention annuelle de la spec, objectifs consommant/réservant le capital).

### calendar (`socle.modules.calendar`) — transverse
- Moteur unique (`engine.mjs`) piloté par une configuration ; aucune extension à déclarer par les autres modules.
  `read(ctx, id, {from, to})` lit le calendrier nommé (paramètre `calendrier.<id>`), `preview(ctx, {configuration,
  from, to})` une configuration fournie à l'appel (contrôlée par `validateConfiguration`), `list()`, `catalog()`.
- Lecture seule des objets **du user du contexte**, par nature du registre (collection déclarée) ; fenêtre bornée
  (400 jours). Références (`reference`), paramètres (`parametre`), objets reliés (`relies`) et répétitions
  (`repetition`) sont résolus par le moteur, sans code propre à un module.
- Replanifier n'est jamais une écriture du calendrier : la configuration nomme la commande de l'API du module
  propriétaire (`replanifier: { methode, route, champ, si }`) ; le site l'appelle avec la révision lue, et les
  règles, refus et conflits restent ceux de ce module.
- Repère produit : `{ key, element, nature, objectId, revision, date, title, done, status, statusLabel, urgent,
  groupId, groupLabel, amountCents, direction, link, details[], reschedule }`.

## 6. Ce qui reste ouvert (non tranché par le code)

C03 (paramètres obligatoires à la création), C05 (flux père/enfants : tranché le 4 novembre 2026 pour les projets
auxquels le budget de vie attribue un montant — voir `projects.mjs` ; les projets sans montant attribué restent
présentés séparément, sans consolidation),
C06 (réalisation automatique : non implémentée, réalisation manuelle [P] ; une échéance d'une période close peut être réglée plus tard, à sa date réelle, sans modifier l'historique clos [P]), C07 (cycle mensuel seul et clôture
explicite d'une période terminée [P] ; source d'une période close refusée [P]), C08 (centres standards
administrables [P]), C09 (stock = ouverture + résultats capitalisés, formule administrable [P]), C10
(objectif = montant, information seule [P]), C04 (pas d'authentification : contexte user par en-tête).
Consolidation père/enfants : non définie — les lectures présentent chaque Budget séparément (`impact.consolidated.status = 'not-defined'`). Allocations patrimoniales, versements entre actifs et phases : aucun contrat — non exposés. Cycles hebdomadaire/annuel et rattrapage automatique : non activés.


## 7. Frontières renforcées — 7 novembre 2026

Le noyau reste propriétaire des projets et des tâches. Les middlewares enrichissent ces racines ;
BPM assemble les réponses pour les pages et compose leurs commandes dans une transaction unique.

| Responsabilité | Propriétaire | Consommation par BPM |
|---|---|---|
| Création et validation des projets/tâches | Noyau | Builders et commandes du noyau ; aucune écriture directe |
| Opérations, récurrences, centres, plafonds | Budget | Builders et fonctions transactionnelles communes avec les routes du middleware |
| Enveloppes, parts, contrôles financiers, charges consolidées | Budget (`funding`, `project-analysis`) | Présentation des chiffres, messages et actions retournés |
| Dates et politique du cycle | Budget (`periods`, `cycle-policy`) | Contexte fourni par BPM, sans réimplémentation des interdictions |
| Épargne visée et objectif d’excédent | Budget (`budget.objectives`) | Formulaire agrégé et présentation de progression |
| Stock, capitalisations, hypothèses et objectifs datés | Patrimoine (`projectionSettings`, `lifeGoal`) | Façade `/api/bpm/vision` et `/api/bpm/goals`, contrats HTTP conservés |
| Navigation, regroupements, libellés, graphes, filtres | BPM | Modèles de lecture et composants Angular |
| Composition, lien de cycle et reçu de clôture | BPM | Coordination des deux middlewares, pas une deuxième comptabilité |

Les objets `lifeGoal` ont deux références obligatoires : `patrimoineId` et `coreProjectId`.
Leur projet noyau est celui du patrimoine unique. Un projet de la vie possède sa propre racine et un
budget standard ; son budget père le rattache à la composition BPM du projet de vie et au patrimoine
unique. Aucun patrimoine supplémentaire n’est créé pour une branche. Les contrôles `PAT-OBJ-01` et
`BPM-02` vérifient ces liens, en plus des contrôles Object Management existants.

L’assistant BPM emploie `core.patchProject`, `budget.buildCostCenter`, `budget.patchRecurrence`,
`budget.patchCaps` et `patrimoine.patchPatrimoine`. Ces fonctions acceptent la transaction du socle :
il n’y a ni écritures imbriquées ni enregistrement partiel. Les routes autonomes appellent les mêmes
fonctions après contrôle de révision. Une récurrence d’un autre budget ne peut plus être modifiée par
le parcours courant ; une date de fin invalide ou un plafond sur un poste inconnu annule toute la commande.

La migration 0.6 déplace les réglages `bpmComposition.vision` vers les objets Budget et Patrimoine,
rattache les objectifs à leur racine et conserve leurs IDs, montants et dates. La révision de la
composition continue à protéger le formulaire agrégé. Une clôture BPM reste un reçu d’orchestration
avec les chiffres enregistrés et la référence de capitalisation exécutée par Patrimoine.

Les tests `api/test/bpm-boundaries.test.mjs` couvrent les écritures autorisées, l’absence d’import
ascendant, l’autonomie des middlewares sans BPM, la migration et sa reprise, les références et les
refus atomiques. Le contrôle des frontières doit être étendu à chaque nouvelle fonction transactionnelle.


## 8. Organisation du site Angular — 12 novembre 2026

| Dossier `web/src/app` | Rôle |
|---|---|
| `navigation/` | Moteur générique : configuration, surfaces, libellés (`navigationLabel`), réglages `/navigation`. Aucune connaissance des pages. |
| `plan/` | Plan du site (zones → sections → pages, `locate`) et ses projections : adaptateur vers le moteur, espaces et onglets de page, menu de section, libellés d'objet (`publishObjectLabel`), parcours unifié (`Journey`, barre Retour/Mon parcours/Suivant, bloc « Reprendre »). |
| `core/` | Clients HTTP : `ApiService` (transverse, noyau, middlewares) et `BpmApi` (seul client des routes `/api/bpm/*`). |
| `bpm/` | Pages et composants du niveau 3 : présentation et interaction, aucune règle métier. |

Le parcours couvre toute page appartenant à une zone du plan (noyau, middlewares, BPM, administration) ;
le portail et les adresses externes n'en font pas partie. Les fiches d'objet publient leur nom via
`publishObjectLabel` pour que le parcours, le fil et les onglets l'affichent. Une fiche BPM renvoie à sa
racine noyau (« Racine noyau ↗ ») et la fiche noyau à son enrichissement Budget/Patrimoine.

Parité des parcours (audit ARCH-01, 02, 03, 10) : l'aperçu d'une saisie exécute les constructeurs Budget sur
une copie de l'état (`om.simulate`) puis lit les mêmes métriques que la synthèse ; le règlement d'une
échéance passe par un seul contrôleur web (`bpm/ui/settlement.ts`) depuis la ligne rapide comme depuis la
fiche ; `setupProject` accepte `expectedRevisions` ; le seuil « proche du plafond » n'existe que dans Budget.
Il en va de même des niveaux de consommation d'un plafond (`CAP_LEVEL_PCT` : 50, 75 et 90 % ; « proche » à 90 %) : Budget
rend le niveau de chaque poste et les seuils, et le site colore ses jauges avec eux sans écrire aucun seuil.
Le relief et les effets visuels viennent des jetons d'ombre (`_tokens.scss`) et de `_elevation.scss`.

## 9. Principes d'architecture appliqués par le socle — 16 novembre 2026

Cinq principes nommés (`api/src/socle/principles.mjs`, exposés par `GET /api/om/architecture`). Ce ne sont pas des
conventions : le socle refuse leur contournement et `api/test/principles.test.mjs` les vérifie.

| | Principe | Règle | Mécanisme | Refus |
|---|---|---|---|---|
| P1 | **Sens unique** | Un module ne voit que ses dépendances déclarées de niveau inférieur ou égal. | Les services, routes, extensions, compositions, diagnostics, résolveurs et migrations utilisent la portée de leur fournisseur. Les services de changement de partition restent au niveau 0. | `LAYER_VIOLATION` |
| P2 | **Écriture unique** | Le module propriétaire effectue les changements de ses objets dans une commande. | L’état publié est gelé. Object Management compare les changements effectifs à ceux qu’il a autorisés, y compris les champs imbriqués. | `WRITE_OUTSIDE_DOMAIN`, `UNTRACKED_WRITE` |
| P3 | **Façade publique** | Seul `api.mjs` d’une dépendance déclarée est accessible entre modules. | L’analyse syntaxique vérifie les chemins des imports, des chargements différés et des réexports. | test |
| P4 | **Lecture déclarée** | Toute lecture d’une nature externe se déclare dans `reads` et suppose une dépendance envers le propriétaire. | Le registre vérifie les déclarations. La façade contrôle `get`, `find`, `list`, `owned` et `by` à l’exécution. Les tests vérifient aussi les accès directs usuels. | refus à l’enregistrement, `LAYER_VIOLATION`, test |
| P5 | **Données gérées** | Les données passent par un système de gestion à deux étages ; chaque module a son schéma ; l'applicatif est séparé du technique. | `socle/data/` (voir ci-dessous). | `DATA_ENGINE_UNAVAILABLE` |

Budget et Patrimoine dépendent tous les deux de Cycle. Les extensions et la composition BPM assurent les
échanges entre eux. Le [guide des commandes](socle/integrite-des-commandes.md) suit une sauvegarde du cap et une
clôture à travers ces couches.
Les tests qui modifiaient l'état en place passent par la voie d'administration (`socle.store.mutate`, réservée à
l'assemblage du socle, aux scripts et aux tests ; absente de la portée des modules).

### Système de gestion des données (`api/src/socle/data/`)

- **Couche de gestion** — `data-manager.mjs`, `DataManager` (`socle.data`, alias `socle.store`) : catalogue des schémas,
  état logique publié (gelé), transactions en série, révision, schéma de version et migrations. Elle ignore la façon
  dont les données sont stockées.
- **Catalogue** — `schemas.mjs`, dérivé du registre : `technique.socle` (journal, paramètres, reçus, migrations),
  puis un schéma par module (`technique.users`, `noyau.core`, `middleware.budget`, `middleware.patrimoine`,
  `application.bpm`). Chaque schéma appartient à un **espace de stockage** : `socle` pour le technique, le noyau et
  les middlewares ; un espace propre par application (`application.bpm`).
- **Couche de stockage** — `engines/`, choisie par `SOCLE_DATA_ENGINE` ou `createSocle({ dataEngine })` :
  - `sqlite` (en service depuis le 24 novembre 2026, SQLite intégré à Node, `engines/sqlite.mjs`) : une base, un
    fichier (`api/data/store.sqlite`). Une table par collection, **préfixée par la section du site** qui la porte :
    `MQ_` Mon quotidien (operations, imports, calendarPreferences), `MP_` Mes projets (coreProjects, tasks,
    projectOverruns, taskBudgetRequests), `MB_` Mon budget (budgets, recurrences, costCenters, chargeCategories),
    `PT_` Patrimoine (patrimoines, capitalizations, lifeGoals), `CL_` Cycles (cycleLinks, cycles — un par cycle ouvert, avec son ID_CYCLE MMMAA_NNNNN —, closures, bpmCompositions),
    `SY_` système (users, parameters, creationRequests et toute collection hors de ces sections). Colonnes : `id`,
    `user_id`, `revision` de la dernière écriture, `data` (objet complet en JSON). `SY_tables` note la table, la
    section et l'espace de chaque collection ; `SY_store` les valeurs simples (version, révision, migrations…) ;
    `SY_journal` le journal, où l'on ne fait qu'ajouter (toute l'histoire est gardée, l'état n'en lit que la fin).
    Une écriture est une transaction qui n'écrit que les objets créés, modifiés ou supprimés. Verrou d'écrivain unique
    (`store.sqlite.lock`) et refus `PERSISTENCE_CONFLICT` si la révision enregistrée a changé ailleurs.
    **Reprise des fichiers JSON** : au premier démarrage sans base, un stockage JSON (`store.json`, toutes dispositions)
    est copié dans une base neuve, relu et comparé clé par clé, puis rangé dans `store.archives/json-avant-sqlite-<date>/`.
    Les fichiers JSON ne sont plus un moteur (`json-files.mjs` ne sert qu'à cette reprise et aux copies d'un bloc).
  - **Partitions par user** (`DataManager`, depuis le 26 novembre 2026) : chaque user est une partition ; une requête
    ne charge que la sienne et la partition système. Détail au §16.
  - **Copie à la demande, objet par objet** (`DataManager.mutate`) : une transaction ne copie que les objets qu'elle lit,
    puis `DataManager` calcule les changements (§16.3). Le contrôle de sortie (P2) examine ce que le moteur
    va réellement écrire. Une collection remplacée en bloc passe elle aussi par ce contrôle.
  - **Outils d'administration** (`socle/store.mjs`, réservés aux scripts) : `readStoredState` (lire l'état de la base, ou d'un
    stockage JSON pas encore repris), `snapshotStore` (copie d'un seul bloc, rouvrable telle quelle comme stockage),
    `removeStore` (effacer la base). Les scripts d'import et de jeux d'essai les utilisent.
  - `sgbd` (PostgreSQL, pour un site hébergé à plusieurs, `engines/sgbd.mjs`) : **en service depuis le 26 novembre 2026**
    (§17). Même contrat que le moteur SQLite partitionné, en asynchrone (`sync` faux) : `SOCLE_DATA_ENGINE=sgbd` et
    `SOCLE_PG_URL` ; pilote `pg`. Sans adresse ou sans pilote : `DATA_ENGINE_UNAVAILABLE`.
- Non traité à ce stade : historique des objets. L'identité des utilisateurs est en place depuis le 26 novembre 2026 (§17).
  La copie mémoire de chaque collection lue par une commande est supprimée depuis le 26 novembre 2026 (§16.3).

### Limites connues

- Le contrôle des accès directs aux collections dans le code reste statique. Les accès dynamiques par alias
  demandent une relecture. La portée aide les développeurs à respecter le contrat au sein d’un même processus.
- Le contrôle des objets métier s’applique aux commandes. Les migrations, les reprises de données et la remise à
  zéro de recette disposent de primitives distinctes. Les collections système suivent leurs règles propres.
- Côté site, la structure de navigation reste déclarée dans des fichiers centraux.

## 10. Middlewares typés et indépendants (P6) — 16 novembre 2026

Le niveau 2 distingue trois rôles, portés par le champ `role` du contrat de module et contrôlés par le registre :

| Rôle | Sert | S'appuie sur | Modules |
|---|---|---|---|
| **Middleware métier** (`metier`, défaut) | les applications | noyau, transverses, middlewares techniques et transverses ; **jamais un autre middleware métier** | `budget`, `patrimoine`, `navigation` (Navigation system : l'organisation de l'information) |
| **Middleware technique** (`technique`) | les middlewares métier uniquement | le niveau du dessous uniquement | `cycle` (Cycle et temps : périodes, politique de clôture, cadences) |
| **Middleware transverse** (`transverse`) | les middlewares métier et les applications | le niveau du dessous uniquement | `calendar` |

- Le cycle, les périodes et les cadences sont sortis de Budget (`modules/cycle/`). Budget et Patrimoine en dépendent
  tous deux ; une application y accède par la façade du middleware métier qu'elle utilise.
- Patrimoine ne dépend plus de Budget et ne lit plus ses données. La règle « le Patrimoine partage la racine du
  Budget de vie » passe par l'extension `lifeAnchor`, fournie par Budget ; Budget connaît les autres tenants d'une
  racine par l'extension `rootHolders`, fournie par Patrimoine. Deux middlewares métier se parlent par extension.
- Limite : `patrimoine.principalBudgetId` reste une référence d'identité vers la nature `budget`, vérifiée par le
  noyau (existence, même utilisateur), sans dépendance de module.
- Les modules de niveau 0 (`users`, `administration`, `object-management`) restent le socle technique commun.

## 11. Applications déclarées — 16 novembre 2026

Une application de niveau 3 s'ajoute par deux déclarations (module serveur, déclaration d'application
du site) et deux lignes d'inscription (`SOCLE_MODULES`, `APPLICATIONS`). L'application BPM est déclarée
par BPM-Astra (`web/src/app/astra/astra.application.ts`) ; le plan, les sous-pages, les actions, les sections de
contenu, les fiches et les routes sont assemblés par la plateforme (`web/src/app/platform/`).
Mode d'emploi, contrôles et limites : `docs/APPLICATIONS.md`.

## 12. Feuille de styles globale — 24 novembre 2026

Une seule feuille globale, `web/src/styles.scss`, réunit dans l'ordre de la cascade toutes les couches de
`web/src/styles/` (socle visuel, calendrier, habillages, présentation BPM, passerelle des composants, module
Calendrier et projets, cadres et niveaux, cadre des applications et BPM-Astra). Elle remplace les huit feuilles du
découpage du 17 novembre (`styles`, `styles-calendar`, `styles-rest`, `-b`, `-c`, `styles-pages-a/b/c`) et
leurs chargeurs à la demande (`platform/page-styles.ts`, `loadCalendarStyles`) : BPM-Astra étant l'application
par défaut, toutes les pages s'en servaient. Le rendu a été comparé élément par élément sur 15 pages : identique.
Chargement initial : environ 1,17 Mo (200 Ko transférés) ; limite dans `angular.json` : avertissement à 1,3 Mo,
échec à 1,5 Mo. Les styles propres à un composant restent dans leur fichier, à côté du composant.

Sans utilisateur choisi, le site n'envoie plus les lectures qui en exigent un : il répond lui-même
`CONTEXT_REQUIRED` (`core/api.service.ts`, liste gardée par `api/test/anonymous-reads.test.mjs`).

## 13. Vue d'ensemble recentrée et présentation sobre — 17 novembre 2026

L'accueil de BPM (`/zones/bpm`, `bpm/pages/overview.ts`) est la synthèse des deux visions, toujours dans
cet ordre : 1 · Ma vision budgétaire (entrées, sorties, solde prévu, santé), 2 · Mes projets de la vie
(ce que le budget finance : enveloppes, projets, décisions), 3 · Calendrier (les prochains événements,
lus tels quels dans le calendrier de l'application), puis le patrimoine. Aucun calcul métier dans la page.
La présentation sobre des applications tient dans une seule feuille, dernière de la cascade
(`styles/_bpm-sober.scss`) : angles nets, étiquettes rectangulaires, chiffres alignés ; couleurs inchangées.

## 14. BPM en cockpit — 17 novembre 2026

Règle d'interface : toute information présentée s'accompagne du geste qui permet d'agir dessus, sur
place. Première page convertie : la Synthèse (`/zones/bpm`, page « Synthèse », onglet « Ma synthèse »).
Elle ouvre sur « À faire maintenant » (échéances, décisions, clôtures, santé), puis offre : régler une
échéance en ligne (`bpm-act-due-row`, même règlement que partout), saisir une entrée ou une dépense,
accorder ou refuser une demande (`ProjectFunding`), la prochaine action de chaque projet, traiter ou
reporter un événement du calendrier, régler le cap patrimonial. Aucune règle métier nouvelle : la page
appelle les commandes existantes. Pages modèles : Projets par statut et Tâches des projets.
Ordre prévu pour la suite : Tableau de bord, Gestion du projet de vie, Plafonds, Objectifs et avenir,
Projets et financement, Calendrier.

### Cockpit : pages converties (17 novembre 2026, suite)

Un geste commun, `bpm-quick-settle` (`bpm/ui/quick-settle.ts`) : régler une échéance là où elle est
affichée, à la date du jour et au montant prévu, par le service `Settlement` (mêmes vérifications de
plafonds, même confirmation, mêmes refus). Il accepte la ligne du registre ou sa forme allégée, dont il
relit la ligne complète avant d'écrire. La place des gestes sur les lignes est dans `styles/_bpm-cockpit.scss`.

| Page | Gestes ajoutés |
| --- | --- |
| Tableau de bord | Payé / Reçu sur chaque échéance ; « Budget et décisions » et « Tâches » par projet ; « Ajuster les plafonds » sur l'alerte |
| Registre de flux, détail d'un poste | Payé / Reçu sur chaque échéance ouverte |
| Gestion du projet de vie | Colonne « Action » (Payé / Reçu) dans tous ses tableaux d'échéances |
| Plafonds et catégories | « Ajuster ce plafond » et « Voir ses dépenses » sur chaque marge de compensation |
| Objectifs et avenir | Selon l'état : « Reporter d'un an », « Ajuster l'épargne », « Revoir le scénario », « En faire un projet » |
| Projets et financement | Accorder / Refuser une demande sur place ; attribuer une enveloppe dans le tableau ; prochaine action par projet |
| Calendrier | Inchangé : il reflète les événements ; ouvrir et replanifier un repère existaient déjà |

## 15. BPM-Astra devient l'application BPM — 21 novembre 2026

L'ancienne application BPM (zone « Budget/Patrimoine Management », sections MPV, tableau de bord, cockpit
« Mon projet de vie », page Financement, pages de création) est retirée du site. **BPM-Astra est la seule
application BPM** et l'application par défaut : la racine du site l'ouvre (`defaultApplicationHome()`),
le portail des zones est à `/modules`.

- `web/src/app/bpm/` ne déclare plus d'application : `bpm.screens.ts` est le **catalogue des écrans
  métier** (chargement, données de route, sous-pages, sections de contenu) qu'Astra présente, sous la clé
  de leur ancienne adresse. BPM ne nomme pas Astra ; la dépendance va d'Astra vers BPM (`builtOn: 'bpm'`).
- `web/src/app/astra/` déclare l'application : les trois parties, la navigation, le cadre, les actions
  (N4), les sections de contenu traduites à ses adresses et les actions rapides de la palette.
- `web/src/app/mon-projet-de-vie/` (11 décembre 2026) déclare une **autre interface** des mêmes écrans et
  fonctions de BPM, sœur d'Astra (`builtOn: 'bpm'`, aucune des deux n'importe l'autre) : toutes ses pages dans
  la section « Mon quotidien », en parcours (Mon quotidien, puis 1. Préparer, 2. Vivre, 3. Mener mes projets,
  4. Clôturer, 5. Faire grandir mon patrimoine). Une déclaration par étape (`parcours/<etape>.ts`) ; chaque
  page montre l'écran métier partagé (`source`) ou sa copie réorganisée (`ecran`, dans `pages/<etape>/`).
  Même couche de présentation qu'Astra (`presentation: 'astra'`) ; Réglages et Fonctionnalités transverses
  restent ceux de BPM-Astra (liens du menu).
- Toutes les anciennes adresses BPM (`BPM_LEGACY_PATHS`) sont des redirections vers leur équivalent Astra,
  en gardant la lecture (période, filtres, fragment). Vérifié par `app.routes.spec.ts`.
- L'atelier `/navigation` et son aperçu travaillent sur l'application par défaut (plus de zone écrite en dur).
- Écrans BPM devenus inatteignables supprimés (tableau de bord, cockpit, financement, création, gestion de
  projet, et leurs composants) ; la compilation et l'atteignabilité sont vérifiées.
- L'API ne change pas : `/api/bpm/*` reste l'API de l'application BPM, servie à BPM-Astra.

## 16. Noyau partitionné et montée en charge — 26 novembre 2026

Le parti pris du noyau : **chaque user est une partition** de données. Tout ce qui sert un grand nombre d'utilisateurs
en découle : une requête ne coûte que la taille des données de son user, et deux users n'attendent jamais l'un
l'autre. Les couches du dessus lisent « l'état » de leur contexte, `socle.stateOf(ctx)` (vue de la partition de
`ctx.userId` et de la partition système, sinon vue complète), et écrivent par `om.command`. Depuis le 27/11/2026, le
contexte est toujours passé : `socle.state` n'est plus que la vue complète des scripts et des tests, refusée pendant
une requête (`AMBIENT_STATE`), et `stateOf` refuse un contexte qui n'est pas celui de la requête en cours.

### 16.1 Partitions (`api/src/socle/data/data-manager.mjs`, `engines/tables.mjs`)

- **Ce qu'est une partition.** Les objets d'un user (`partitionOf(objet)` : son `userId`), son journal et sa révision.
  La **partition système** (clé `''`) porte les paramètres, les valeurs simples du socle (version, migrations) et les
  objets sans user. En base SQLite, chaque table garde la colonne `user_id` ; la révision de chaque partition est notée.
- **Lecture.** `store.within(userId, fn)` revalide la partition du user et la partition système contre la base
  (révisions), puis exécute `fn` dans un contexte asynchrone (`AsyncLocalStorage`) : pendant la requête, l'état lu par
  les modules est la **vue de cette partition** (`viewOf(userId)`), gelée et mémorisée tant que sa révision et celle
  de la partition système ne changent pas. Le serveur (`api/src/server.mjs`) ouvre chaque requête par `within`.
  Hors requête (scripts, tests, administration), l'état est la **vue complète** (`fullView`), réunion de toutes les
  partitions : pratique, mais elle ne passe pas à l'échelle et ne sert pas aux pages.
- **Cache borné.** Les partitions en mémoire sont gardées au plus `SOCLE_PARTITION_CACHE` (2 000 par défaut) ; les
  moins récemment utilisées en sortent, jamais la partition système ni une partition en cours d'écriture. Une
  partition sortie est relue à la demande.
- **Écriture.** `mutate(fn, { partition })` : en série sur une même partition, **en parallèle entre partitions**.
  Une commande d'un user n'écrit que sa partition, la partition système et des partitions neuves (création d'un
  user) ; toucher la partition d'un autre user est refusé (`WRITE_OUTSIDE_PARTITION`), comme faire changer un objet
  de user. Sans `partition`, l'écriture porte sur toute la base (administration, migrations) et passe seule.
- **Plusieurs instances sur une base.** Chaque écriture annonce la révision attendue de chaque partition ; si une
  autre instance l'a changée entre-temps, l'écriture est refusée par le moteur (`PERSISTENCE_CONFLICT`), la partition
  relue et la transaction rejouée (4 essais au plus). Rien n'est jamais écrasé.
- **Reprise.** Une base d'avant le partitionnement (un seul écrivain) est partitionnée au premier démarrage, sans
  changer ses données (`partitions.test.mjs`).
- **Ce que voit l'administration.** `describe()` rend, en plus des schémas, l'état du cache : partitions en mémoire,
  chargements, écritures, rejeux, évictions. `directory()` rend l'annuaire des users sans charger leurs partitions ;
  `receipt(clé)` retrouve un reçu de création dans toute la base (idempotence d'une clé, quelle que soit la partition).

### 16.2 Index mémorisés (`api/src/socle/indexes.mjs`)

Une vue publiée est gelée et **remplacée** dès que sa partition change : un calcul fait sur une collection gelée reste
juste tant que c'est la même collection. `memo(collection, nom, calcul)` mémorise un calcul contre l'objet collection
lui-même (il disparaît avec lui) ; `indexBy` range les objets par la valeur d'un champ, `objectsWith` en rend une
liste, `positions` donne le rang de chaque objet. `om.by(state, nature, champ, valeur)` s'appuie dessus. Budget et
BPM lisent ainsi les opérations d'un Budget, d'une récurrence ou d'une tâche (lignes, postes, coûts des projets,
lignes et points de clôture) sans parcourir toute la collection. Sur un brouillon, rien n'est mémorisé (§16.3).

### 16.3 Lecture sans copie dans Object Management (chantier 4)

Avant, une commande copiait (`structuredClone`) toute collection qu'elle lisait, puis comparait au JSON tous ses
objets. Désormais :

- chaque collection du brouillon (`tx.draft.<collection>`) est une **façade** (Proxy) posée sur la collection publiée,
  gelée. Un objet n'est copié qu'à sa **première lecture** (la même copie revient ensuite) ; un objet écrit ou supprimé
  est noté dans le carnet du brouillon ;
- à la fin de la transaction, **seuls les objets copiés, écrits ou supprimés** sont comparés à la vue publiée ; seuls
  ceux qui ont changé sont écrits, puis gelés. Les autres objets gardent leur référence d'avant ;
- `om.list` et `om.by` sur un brouillon **filtrent sur les originaux gelés** et ne copient que les objets retenus ;
- le gestionnaire conserve une copie de la dernière écriture autorisée par objet. Avant la persistance, il compare
  cette copie aux modifications effectives et refuse toute suppression ou écriture non suivie. Il ne refait aucun
  parcours complet de la collection pour ce contrôle.
- `om.simulate` (aperçu d'une saisie) suit la même copie à la demande, puis rend un brouillon figé que les métriques
  et les index relisent sans recopier.

Une commande ne parcourt jamais toute une collection du brouillon : `api/test/draft-reads.test.mjs` refuse
`Object.values(tx.draft.x)` et ses variantes hors des migrations. Les lectures des modules ne recopient plus les objets
publiés (`structuredClone`) : ils sont gelés, une réponse les décompose ou les sérialise sans risque.

Contrat inchangé pour les modules : la façade se lit et s'écrit comme l'objet d'avant (`draft.x[id]`, `in`,
`Object.keys/values/entries`, `for…in`, décomposition, JSON, affectation, `delete`). Un parcours complet écrit par un
module (`Object.values(tx.draft.x)`) copie encore chaque objet lu : préférer `om.list` ou `om.by` dans les commandes.
Tests : `api/test/lecture-sans-copie.test.mjs`.

### 16.4 Découpage des gros fichiers d'entrée (chantier 1)

Mêmes façades, mêmes services, fichiers par sujet ; réponses de l'API identiques avant et après.

| Fichier d'entrée | Avant → après | Fichiers par sujet |
|---|---|---|
| `modules/budget/index.mjs` | 1 087 → 345 lignes | `views`, `guards`, `operations`, `recurrence-commands`, `structure` |
| `modules/bpm/index.mjs` | 916 → 269 lignes | `cycle-state`, `extensions`, `principal`, `inspection` |
| `modules/bpm/reads.mjs` | 894 → 160 lignes | `reads-shared`, `reads-register`, `reads-centers`, `reads-outlook` |
| `modules/budget/funding.mjs` | 698 → 141 lignes | `funding-extensions` (gardes, retour au budget de vie), `funding-commands` (enveloppes, parts, demandes, règlements financés), `funding-project` (dépassements, abandon, reprise) |
| `modules/calendar/engine.mjs` | 636 → 267 lignes | `constants`, `dates`, `config-validation` ; `engine.mjs` garde la lecture et réexporte le reste |

`npm run api:check` (`scripts/api-check.mjs`) contrôle tout le code de l'API avec le vérificateur TypeScript du site,
en mode JavaScript : aucun nom inconnu, aucune importation ni variable inutilisée.

### 16.5 Tests des écrans BPM les plus utilisés (chantier 2)

Les écrans sont testés sur les **réponses de la vraie API** : `npm run fixtures:web` (`api/scripts/web-fixtures.mjs`)
construit un profil de recette par les vraies commandes et enregistre les réponses des lectures dans
`web/src/app/bpm/testing/api-fixtures.json` ; `api/test/web-fixtures.test.mjs` vérifie qu'elles sont à jour. Écrans
couverts : Mouvements (`bpm/pages/expenses.spec.ts` : registre, filtres par l'adresse, fiche d'une ligne), Budget
récurrent (`act-budget-type.contract.spec.ts` : lecture figée, montants), fiche d'un projet
(`projects/project-contract.spec.ts` : enveloppe, tâches, règlements), Bilans (`life/bilans.page.spec.ts` :
historique, équation du cycle, cycle demandé). Une évolution d'une réponse de l'API se voit donc dans les tests
du site.

### 16.6 Menu latéral

Le menu latéral montre, sous la page ouverte, ses **sous-pages lues dans le plan du site** (`pageChildren`, premier
niveau seulement, sans fiche d'objet ni adresse à paramètre : `App.subpagesOf`, `web/src/app/app.ts`). Le cadre
commun n'importe plus rien d'Astra ; les libellés des sous-pages sont ceux des titres de leurs pages
(`astra.application.ts`). Style : filet et trait de couleur de la section (`presentation/styles/_shell.scss`).

### 16.7 Mesure de charge

`node api/scripts/bench-noyau.mjs [users] [opérations par user]` (base temporaire, aucune donnée réelle) : écritures en
parallèle sur plusieurs partitions, écriture sur une grosse partition, lecture du registre avec un cache borné.

| Mesure (20 users × 20 opérations) | Avant le chantier 4 | Après |
|---|---|---|
| Écriture sur une partition de 2 070 opérations (poste de travail) | environ 11,5 ms | 1,8 ms |
| Écritures en parallèle, 50 users (poste de travail) | environ 4 000 par seconde | environ 4 550 par seconde |
| Lecture du registre, cache de 100 partitions (poste de travail) | 0,4 ms | 0,4 ms |
| Même mesure, machine de développement en ligne (plus lente) | 37 à 49 ms | 7 à 9 ms |
| Écritures en parallèle, 50 users (machine en ligne) | 700 à 800 par seconde | environ 950 par seconde |
| Lecture du registre (cache de 100 partitions) | environ 1 ms | environ 1 ms |

Le coût d'une écriture suit désormais ce que la commande touche ; il reste une part proportionnelle à la taille de la
partition (copie superficielle de la collection publiée écrite, écriture SQLite).

### 16.8 Limites et suite

- Authentification et moteur PostgreSQL : faits (§17).
- La vue complète (`fullView`) réunit toutes les partitions pour les scripts et l’administration. Les contrôles
  de clôture s’appliquent à la vue de la tentative dans le contexte de l’utilisateur.
- Le journal en mémoire est limité aux 2 000 dernières entrées par partition (toute l'histoire reste en base) ; les
  actions du cycle qui le lisent en tiennent compte.

## 17. Authentification et moteur PostgreSQL

### 17.1 Comptes et sessions

- **Comptes** (module `users`, nature `credential`, table `SY_credentials`, dans la partition de leur user) : adresse
  e-mail unique sur tout le site (vérifiée avant l'écriture, garantie par un index unique de la base), empreinte scrypt
  salée du mot de passe (au moins 10 caractères), rôle (`member`, `admin`), `sessionsFrom`. Aucune lecture des autres
  modules ne voit ces objets. Commandes : `register` (user, composition initiale et compte en une écriture),
  `setCredentials` (le mot de passe actuel est exigé s'il y en a un), `authenticate`, `revokeSessions`.
- **Sessions** (`socle/auth.mjs`) : jeton `<charge>.<signature HMAC-SHA256>` (user, émission, expiration, 14 jours par
  défaut, `SOCLE_SESSION_HOURS`), dans un cookie `rjs_session` HttpOnly, SameSite=Lax (Secure derrière HTTPS ou avec
  `SOCLE_COOKIE_SECURE=1`) ou en `Authorization: Bearer`. Vérifié sans lire la base : plusieurs serveurs partagent le
  secret `SOCLE_AUTH_SECRET` (sinon un secret tiré au hasard, gardé à côté de la base, lisible du seul propriétaire).
  « Se déconnecter partout » refuse les jetons émis avant `sessionsFrom`.
- **Protections** : 8 échecs par adresse ou par adresse IP sur 15 minutes bloquent la connexion (`AUTH_THROTTLED`, 429) ;
  une adresse inconnue et un mot de passe faux reçoivent le même refus, au même coût (empreinte factice).

### 17.2 Modes (`SOCLE_AUTH`) et couche HTTP (`api/src/http.mjs`)

| Mode | Identité d'une requête | Annuaire `/api/users` | Administration (`/api/admin`, `/api/om`, `/api/_recette`) |
|---|---|---|---|
| `local` (défaut, poste de travail) | le jeton s'il y en a un, sinon l'en-tête `x-user-id` (choix du profil, comme avant) | tous les profils | ouverte |
| `required` (site en ligne) | le jeton seul ; sans jeton : `AUTH_REQUIRED` (401) | son propre profil | rôle `admin` (`node api/scripts/make-admin.mjs <email>`) |

Routes : `GET /api/auth/status`, `POST /api/auth/register`, `/login`, `/logout`, `/logout-all`, `/credentials`.
Site : page `/connexion` (connexion et inscription), service `AuthSession` ; en mode `required`, toute page sans
session mène à la connexion et le profil actif est celui du compte. Tests : `api/test/auth.test.mjs` (jetons falsifiés,
expirés, d'une autre clé ; profil d'un autre inaccessible ; limitation ; déconnexion partout ; mode local).

### 17.3 Moteur PostgreSQL (`engines/sgbd.mjs`)

- Chaque collection a sa table par section, avec `id`, `user_id`, `revision`, `ord` et ses colonnes métier.
  Le moteur `pg-payload.mjs` conserve les valeurs structurées en JSONB et distingue les valeurs nulles explicites
  des clés absentes. La colonne historique `data_obsolete`, si elle existe, reste hors du chemin de lecture courant.
- Une transaction de lecture en `REPEATABLE READ` réunit révision, schéma, objets et journal. Les objets des
  différentes tables sont lus ensemble par `UNION ALL`. Une écriture est une transaction qui vérifie la
  révision attendue de chaque partition touchée (`UPDATE … WHERE revision = attendue`) : écrite ailleurs entre-temps →
  relue puis rejouée par la couche de gestion (jusqu'à 12 fois, attente croissante tirée au hasard).
- Reprise d'une base SQLite : `SOCLE_PG_URL=… node api/scripts/sqlite-to-pg.mjs [base.sqlite]` (base PostgreSQL vide).
- Vérifié : `api/test/sgbd.test.mjs` sur PostgreSQL 17 (partitions, redémarrage, idempotence, deux serveurs écrivant la
  même partition en même temps, comptes) ; la base réelle reprise dans PostgreSQL donne des réponses identiques
  octet pour octet à SQLite (synthèse, registre, clôture, projets, bilans, annuaire) et le test d'interface Astra passe.

## 18. Sections du site — notion commune du socle (27 novembre 2026)

Vision : cinq sections (Mon quotidien, Mes projets, Mon budget, Patrimoine, Cycles) **autonomes dans ce qu'elles
décident**, **interdépendantes par ce qu'elles reçoivent et donnent** ; le code reste **un seul site**.

| Élément | Où | Rôle |
|---|---|---|
| Catalogue | `api/src/socle/sections.json`, `sections.mjs` | Sections (clé, préfixe de table, nom, verbe, teinte, promesse, responsabilité exclusive, collections) et neuf flux. Seule source : base, API et site le lisent. |
| Section propriétaire | `Registry` (`kind.section`, `sectionOf`, `sections()`) | Section de chaque nature, déduite de sa collection ; une déclaration contraire est refusée. |
| Tables | `engines/tables.mjs` | Préfixes dérivés du catalogue (noms inchangés). |
| Catalogue exposé | `GET /api/navigation/sections` | Sections, natures de chacune, flux. |
| Horloge commune | `GET /api/bpm/cycle/clock` | Phase, période, période courante, jours restants, verrou : la même lecture pour toutes les sections. Le verrou reste une garde d'écriture. |
| Site | `platform/sections.ts`, `source-link.ts`, `section-home.ts` | Catalogue typé, ouverture d'un fait à sa source (`sources` d'une application), accueil générique d'une section. |

Règles de cohabitation : une responsabilité exclusive par section ; un fait, une section propriétaire (les autres le
montrent et renvoient à elle) ; chaque dépendance est visible ; chaque section tient debout seule quand ce qu'elle
reçoit est vide. Une nouvelle collection se range dans `sections.json` (test `sections.test.mjs`).

## 19. Trois étages : grand noyau, fonctionnalités par section, applications autonomes (27 novembre 2026)

Le site s'organise en trois étages, pour accueillir des applications autonomes par section sans découper le code :

1. **Le grand noyau (socle)**, légende « les fonctionnalités communes à tout le site » : noyau technique et middlewares communs (Budget, Patrimoine, Cycle, Calendrier, Navigation),
   derrière une seule interface. Côté serveur, c'est l'API ; côté site, `web/src/app/platform/grand-noyau.ts`, qui
   rassemble l'accès à l'API, les modèles, la mise en forme et les éléments communs des sections (catalogue, flux,
   ouverture d'un fait à sa source, accueil de section).
2. **Les fonctionnalités par section** (couche middleware), légende « zones de fonctionnalités par section » : `web/src/app/sections/<clé>/fonctionnalites/`. Des fonctions sans écran,
   qui n'appellent que le grand noyau et d'autres fonctionnalités par section.
3. **Les applications autonomes** (couche présentation), légende « les applications autonomes ou hybrides » : de section (`web/src/app/sections/<clé>/application/`) ou hybrides
   (`web/src/app/hybrides/<nom>/`). Elles appellent le grand noyau, les fonctionnalités d'une ou plusieurs sections, et le cadre d'accueil
   BPM-Astra (`web/src/app/astra/cadre.ts` : contexte de page, rafraîchissement, adresses) ; jamais une autre application.

C'est la même architecture que le grand noyau, un étage au-dessus : noyau ↔ grand noyau (socle), couche middleware ↔
fonctionnalités par section, couche présentation BPM-Astra ↔ applications autonomes. Les fonctionnalités par section sont
pour l'instant côté site ; une section qui aura ses propres données (tables `<préfixe>_`) aura besoin d'un emplacement
côté serveur, à créer en mode socle.

Les gardes sont dans `api/test/application-isolation.test.mjs`. Les fonctionnalités par section et les applications autonomes vivent dans
BPM-Astra et relèvent de cette application pour les règles d'isolation. Les écrans existants restent en place ; ils
rejoignent ces étages au fil du développement de chaque section. Deux modes de développement : **mode section** (fonctionnalités et
application autonome d'une section, libres, sans toucher au grand noyau) et **mode socle** (le grand noyau seul, PR à part,
non-régression complète). Plan de documentation : `docs/socle/` et `docs/sections/`.

## 20. Le socle à l'abri : développer les applications autonomes (27 novembre 2026)

Le développement se fait désormais en **mode application autonome**. Six protections gardent le grand noyau remanié :

| # | Protection | Où | Ce qu'elle garantit |
|---|---|---|---|
| P1 | Mode de chaque PR | `scripts/mode-pr.mjs`, tâche « Mode de la PR » de la CI | Chaque fichier modifié est rangé : application (`web/src/app/sections/**`, `web/src/app/hybrides/**`, fiche `docs/sections/<clé>.md`), sans mode (`CHANGELOG.md`) ou socle (tout le reste). Une PR qui touche les deux passe au rouge. Exception rare et visible : l'étiquette `transition-socle` |
| P2 | Point d'inscription des applications | `astra/inscription.ts` (types, par le cadre), `sections/<clé>/application/inscription.ts`, registre `sections/inscriptions.ts` | Une application déclare ses pages (après celles du socle dans sa partie), ses gestes et ses jeux d'essai ; le menu, les onglets, la palette et les tests d'interface la reprennent. Une PR d'application ne touche plus au menu du socle |
| P3 | Contrat figé du grand noyau | `scripts/contrat-socle.mjs`, photo `api/test/contrat/`, test `api/test/contrat-socle.test.mjs` | Toute modification de l'interface côté site (`grand-noyau.ts`, `cadre.ts` : exports et leur forme) ou des routes de l'API fait échouer le test ; la photo ne se met à jour qu'en mode socle (`npm run contrat -- --maj`) |
| P4 | Repère de version | étiquette Git `socle-v1`, puis `socle-v1.1`… | L'état validé du socle, pour y revenir ou s'y comparer |
| P5 | Protection de `main` | réglages du dépôt sur GitHub | Fusion seulement par PR, vérifications au vert |
| P6 | Poste de travail d'une application | `npm run app -- <clé>`, `npm run test:app -- <clé>`, `npm run e2e:app -- <clé>` | Le site sur une base temporaire avec les jeux d'essai de l'application ; seulement ses tests et les gardes ; seulement ses parcours |

### 20.1 L'espace propre d'une application autonome, et le nommage de ses tables (27 novembre 2026)

- **Espace propre.** Une application autonome peut déclarer, dans son inscription, un `espace` : son adresse
  (`/mes-projets` pour Mes projets), son titre, sa description et son écran d'accueil. Le site la sert dans son interface
  habituelle (`platform/applications-autonomes.ts`, routes ajoutées par `app.routes.ts`), **hors de BPM-Astra** qui reste
  intact. Les applications autonomes ont **leur propre zone, « Applications autonomes » (AA)**, au même niveau que les
  autres zones : une bande de l'accueil des modules (`/modules`, entre le socle commun et les modules techniques), une
  entrée des zones principales du menu et une section par application, qui s'ouvre directement sur son espace. Sans
  application inscrite, la zone n'apparaît pas. Dans cette zone, le site n'affiche **pas la barre de parcours** (Début, Retour,
  Suivant, Reprendre) : l'application garde sa propre interface (`ZONE_APPLICATIONS_AUTONOMES`, `showJourney` de `app.ts`).
- **Tables des applications autonomes.** Une collection propre à une application autonome prend **« AA_ »** devant le
  préfixe de sa section : `AA_MP_…` pour Mes projets, `AA_MQ_…`, `AA_MB_…`, `AA_PT_…`, `AA_CL_…`, et `AA_SY_…` pour un
  système autonome (`tableName`, `tableOf` dans `engines/tables.mjs`). Les tables du grand noyau gardent leurs noms.

### 20.2 La base commune des données des applications autonomes (27 novembre 2026)

- **Déclaration dans le dossier de l'application** : `sections/<clé>/application/donnees.json` (ou
  `hybrides/<nom>/donnees.json`). Elle liste les collections (nature, préfixe d'identifiant `aa…`, champs typés : texte,
  nombre, entier, date, booleen, choix, liste, json ; liens vers le noyau, champs uniques), le **catalogue** de référence
  (version et lignes, chacune avec un `code`) et la collection qui porte les **règles d'instanciation**. Lue et vérifiée
  au démarrage par `api/src/socle/applications.mjs` ; ajouter ou modifier ce fichier est une PR d'application.
- **Module « Données des applications autonomes »** (`api/src/modules/applications/`, middleware transverse) : chaque
  collection devient une nature d'objet, avec identifiants, révisions, journal et cloisonnement par user du grand
  noyau. Champs communs : `application`, `refCode`, `catalogue`, plus ceux posés par l'Object Management.
- **Catalogue** : partition système, commun à tous, en lecture seule ; resynchronisé depuis la déclaration à chaque
  démarrage (rien n'est écrit s'il n'a pas changé).
- **Instanciation** : `POST /api/aa/<app>/instanciation` `{declencheur, projectId, etapeId?}` applique les règles du
  catalogue de ce déclencheur (`cible`, `refCode`, `multiplicite` projet ou étape, `valeurs`) ; une ligne déjà créée
  par une règle n'est jamais recréée. Catalogue et instances ne sont pas un pour un.
- **Routes, réutilisables par les applications hybrides** : `GET /api/aa`, `GET|POST /api/aa/<app>/<collection>`
  (filtres par paramètres, ex. `?projectId=`), `GET|PUT /api/aa/<app>/<collection>/<id>` (`expectedRevision`).
- Côté site : `Api.aaList`, `aaCreate`, `aaUpdate`, `aaInstancier` et le type `LigneApplication`, par `platform/grand-noyau.ts`.
- Tests : `api/test/applications-donnees.test.mjs` (application d'essai, sans fichier d'application réel).

## 20 bis. Interface standard et interfaces spécifiques (11 décembre 2026)

Le site a **une interface standard**, BPM-Astra (`role: 'standard'`), et autant d'**interfaces spécifiques** qu'on veut
(`role: 'specifique'`, aujourd'hui Mon projet de vie). Toutes présentent les mêmes écrans et fonctions de BPM ; elles
diffèrent par leur organisation et leur contenu.

- **Contrat d'interface** : `web/src/app/bpm/contrat-interface/` (`declaration.ts`, chargé tôt, et `ecrans.ts`) donne la façon standard d'utiliser le back office
  (écrans métier, `BpmApi`, modèles, briques d'écran). Une interface spécifique n'atteint `bpm/` que par lui et
  n'appelle jamais l'API elle-même (`api/test/application-isolation.test.mjs`). Le contrat est figé dans la photo du
  grand noyau (`npm run contrat`).
- **Seule l'interface standard fait évoluer le contrat** : une PR qui le modifie ne touche aucune interface spécifique
  (`scripts/mode-pr.mjs`). Un besoin nouveau d'une interface spécifique passe d'abord par une PR du contrat.
- **Contenu** : un contenu standard et un fork par interface spécifique (`api/src/socle/rjsf-texte/contenus/`, voir
  `docs/socle/rjsf-texte-management.md`). Le moteur de texte est unique.

### Fronts spécialisés sur un back office unique (règles validées le 11/12/2026)

BPM-Astra devient l'archive de la base : on en repart pour un nouveau front (ex. professionnel). Chaque front copie la
connexion au back office et les écrans, puis se spécialise en **retirant pour préciser, au niveau de l'interface
seulement** ; le back office n'est jamais dupliqué. Trois règles :

1. **L'API ne fait qu'ajouter** : on ne retire ni ne renomme une route ou un champ ; on en ajoute un à côté.
   `npm run contrat` refuse un retrait de route, `npm run fixtures:web` un retrait de champ des réponses de recette
   (`api/scripts/contrat-additif.mjs`).
2. **L'archive n'est plus testée** (Roosevelt, 11/12) : BPM-Astra reste l'héritage dont on est parti, consultable, et la
   base d'une nouvelle spécialisation. Elle doit seulement continuer à compiler (le code reste un seul site) ; si cela
   gêne un jour, elle se fige en étiquette Git `archive-bpm-astra` et sort du site.
3. **Chaque copie note son origine** : `origine: { interface, commit }` dans sa déclaration
   (`platform/interfaces.spec.ts` le vérifie) ; `git diff <commit> -- web/src/app/<interface>` montre sa spécialisation.

BPM-Astra est la vitrine neutre de tout ce que sait faire le back office, sans parti pris d'usage. Si une évolution d'un
front spécialisé la rend obsolète, c'est que la base allait trop loin dans son rôle : la capacité revient au back office
(en ajout) et le choix d'usage au front spécialisé.

## 20 ter. De l’écran à la commande (15 décembre 2026)

Le [guide de passation](socle/integrite-des-commandes.md) décrit les contrats, les cas de concurrence et les tests.
Lorsqu’un même geste modifie le budget et le patrimoine, `BpmApi.saveCap` transmet les champs modifiés en une
seule requête. BPM orchestre la commande et chaque middleware écrit ses propres objets. Lors d’une clôture,
le bilan, ses sources, les plafonds et la capitalisation reposent sur la même tentative de transaction.

## 21. Journal des changements

Le détail daté des PR (intégration continue, corrections des rapports successifs, retrait du centre de commande,
mise en ligne) est tenu dans [`CHANGELOG.md`](../CHANGELOG.md) à la racine. Ce document ne garde que la référence.
