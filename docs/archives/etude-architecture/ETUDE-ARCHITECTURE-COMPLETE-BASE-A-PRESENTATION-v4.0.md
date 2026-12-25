# Étude d’architecture — de la base PostgreSQL aux présentations (BPM-Astra, Mon projet de vie)

> **Archive (v4.0 archivée dans `docs/archives/etude-architecture/`).** Étude faite le 19 décembre 2026, avant le moteur `M_` V3, le moteur de Financement `F_` et CHUB. Ses noms et ses chiffres ne sont plus à jour : voir la [Bible](../../socle/README.md).
>
> **Version 4.0 · 19 décembre 2026**
> **État audité** : branche `main` au commit `296a000`, soit la v3.1 complétée de tout ce qui a été livré depuis : la
> **Technologie Financement transverse `FN_`** (Jalons F1 à F5, PR #216 à #220), la **normalisation des derniers JSONB
> structurés** (PR #221) et le **verrouillage du cœur PostgreSQL** (PR #222 : 38 clés étrangères composites, 16 uniques
> métier, 56 garanties CHECK, index partiels). Base locale `rjs_forecast` installée par les scripts du dépôt
> (`version 411b04a1…954f6d8`, `aJour: true`, 94 garanties validées sur 94, 0 lien cassé, 486 empreintes préchauffées).
> **Méthode** : chaque chiffre vient d’un inventaire automatique du dépôt au commit `296a000` ou d’une requête en lecture
> seule (`BEGIN TRANSACTION READ ONLY … ROLLBACK`) sur la base, rejouable (annexe D). Les documents existants ont servi à
> comprendre le métier et l’histoire ; aucun n’est recopié.
> **Lecteurs** : Roosevelt, tout développeur et tout agent IA qui reprend une évolution du site.

## Historique des versions

| Version | Date | Statut | Fichier | Contenu |
|---|---|---|---|---|
| **4.0** | 2026-12-19 | Active | `docs/ETUDE-ARCHITECTURE-COMPLETE-BASE-A-PRESENTATION.md` | Reprise intégrale de la v3.1 (structure, chaînes, règles, protocole) et mise à jour de chaque partie au commit `296a000` : zone `FN_` et 12e module `financement`, 4 tables normalisées et zéro JSONB métier dans le SQL, 38 FK / 16 uniques / 56 CHECK avec mesures avant et après, nouvelles mesures des 27 procédures (mémoïsation par famille), connecteur partagé `platform/connexion/`, septième chaîne verticale (financement), guide d’une troisième interface, correction des incohérences restées dans la v3.1 (Partie 5). |
| 3.1 | 2026-12-18 | Archivée | `docs/archives/etude-architecture/ETUDE-ARCHITECTURE-COMPLETE-BASE-A-PRESENTATION-v3.1.md` | Post-PR #208 (mémoïsation `-37,1 %`, `base:preparer`, `base:nettoyer`), post-PR #209/#210 (cadre commun, PRINCE2 dans MPV), post-PR #211 à #214 (connexion/composants, élagage, connecteur contrôlé en CI), écarts E1 à E10 clos. Partiellement retouchée pour `FN_` : plusieurs chiffres et noms y restaient antérieurs au Jalon F5 (voir § 5.2). |
| 3.0 | 2026-12-18 | Archivée | `docs/archives/etude-architecture/ETUDE-ARCHITECTURE-COMPLETE-BASE-A-PRESENTATION-v3.0.md` | Refonte sur inventaires automatiques (état `81c2481`, PR #207) ; deux étages de cache ; matrice des dépendances ; protocole aligné sur `CLAUDE.md` et la CI. |
| 2.0 | 2026-12-18 | Archivée | `docs/archives/etude-architecture/ETUDE-ARCHITECTURE-COMPLETE-BASE-A-PRESENTATION-v2.0.md` | Vision fonctionnelle étoffée, 6 chaînes verticales. Contenait des routes inexistantes et des noms d’objets faux (voir § 5.4). |
| 1.0 | 2026-12-18 | Archivée | `docs/archives/etude-architecture/ETUDE-ARCHITECTURE-COMPLETE-BASE-A-PRESENTATION-v1.0.md` | Première étude ascendante et descendante, premier banc de mesure. |

## Comment se servir de ce document

| Tu veux… | Va à |
|---|---|
| Comprendre ce que fait l’application et pourquoi elle est construite ainsi | [Partie 1](#partie-1--étude-générale) |
| Savoir ce que la bascule des calculs en base a apporté, et comment la base est installée et rechargée | [Partie 2](#partie-2--axe-1--les-calculs-en-base-et-linstallation-rejouée) |
| Comprendre le cœur (la base qui réplique les sections), les couches, les procédures à empreinte et l’équilibre intégrité / performance | [Partie 3](#partie-3--axe-2--les-couches-autour-de-la-base-et-les-procédures-à-empreinte) |
| Créer ou spécialiser une interface sans toucher à la connexion à l’API | [Partie 4](#partie-4--axe-3--les-liens-entre-couches-en-partant-du-haut) |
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
  - [1.10 Sept chaînes verticales de bout en bout](#110-sept-chaînes-verticales-de-bout-en-bout)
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

RJS Forecast pilote la vie financière d’une personne ou d’un foyer comme un projet. Chaque utilisateur possède **un seul
projet de vie**, qui englobe tout le reste :

- un **projet racine** du noyau (`MP_core_projects`) ;
- un **budget de vie** (`MB_budgets`, rôle `life`, un seul par utilisateur garanti par l’index `MB_budgets_life_uniq`),
  rythmé par un **cycle** calé sur un jour d’ancrage (souvent le jour du salaire) plutôt que sur le mois civil ;
- un **patrimoine** unique (`PT_patrimoines`, `PT_patrimoines_user_uniq`), qui reçoit à chaque clôture le résultat signé
  du cycle ;
- une **composition BPM** (`CL_bpm_compositions`, `CL_bpm_compositions_user_uniq`) qui relie les trois, et une **liaison
  de cycle** (`CL_cycle_links`, `CL_cycle_links_comp_uniq` : jour d’ancrage, date de début, état `active` ou
  `to_configure`).

Ces cinq objets naissent ensemble, dans une seule écriture, par la composition `initialUserBundle`
(`api/src/modules/bpm/extensions.mjs`), appelée à la création d’un utilisateur ou à l’inscription
(`api/src/modules/users/index.mjs`). Les **projets de la vie** (travaux, voyage, formation…) sont des projets du noyau,
dotés chacun d’**une enveloppe** dans la zone Financement (`FN_envelopes`) et reliés à un budget de rôle `standard`,
enfant du budget de vie ; ils sont découpés en **tâches** (`MP_tasks` : heures prévues et passées, part reçue, dépensé,
jauge).

### Trois étages de technologies

Depuis les jalons F1 à F5 et les PR #221 et #222, le site s’organise en trois étages, chacun bâti sur le précédent :

1. **La technologie technique du cœur** : PostgreSQL (schéma typé et verrouillé, procédures à empreinte, lectures
   nommées, installateur rejoué de zéro) et le socle de niveau 0 (Object Management, gestion des données par partition).
2. **La couche de services qui reflète ce cœur** : le noyau `core` (niveau 1) et les middlewares transverses et techniques
   (`financement`, `cycle`, `calendar`, `navigation`, `applications`). Ils exposent des briques réutilisables sans
   connaître les écrans. La première brique transverse terminée est la **zone Financement `FN_`** : enveloppes,
   ventilations, demandes, dépassements et retours, attribuables à tout type d’objet (`targetType`), aujourd’hui aux
   projets du noyau.
3. **Les technologies fonctionnelles** : les middlewares métier (`budget`, `patrimoine`), le module applicatif `bpm`
   (niveau 3) et les interfaces Angular. `budget` spécialise `financement` pour les projets de la vie ; `bpm` orchestre le
   cycle et sert les présentations.

### Les principes métier, tels que le code et la base les appliquent

| Principe | Ce que vit l’utilisateur | Où le code et la base l’imposent |
|---|---|---|
| Rien n’est inventé | Un stock d’ouverture ou un objectif absent reste « à renseigner », jamais 0 €. Les suggestions de départ n’ont pas de montant. | Variables à `value: null` (`api/src/modules/bpm/variables.mjs`, `guarded()`), `setupProfile` (`api/src/modules/bpm/principal.mjs`). |
| Date réelle | Un flux compte dans le cycle où il est réellement réglé, jamais dans le futur. Une échéance réglée d’avance ne compte pas deux fois. | `realizedDateOf` → `FUTURE_REALIZATION` (`api/src/modules/budget/guards.mjs`) ; métriques `bpm.recuAvance`, `bpm.payeAvance`, `bpm.soldeAvecAvances`. |
| Réserver n’est pas dépenser | Une enveloppe, une part de tâche ou un dépassement accordé ne prélève rien. Seul un règlement validé touche le cycle ou le patrimoine. | Montants réservés dans `FN_envelopes`, `FN_envelope_overruns`, `FN_envelope_requests` et `MP_tasks.allocatedShareCents` ; seules les lignes de `VIEW_MP_imputations` imputent. |
| La jauge d’une tâche peut passer sous zéro | Une tâche dépense sur sa part ; la base ne bloque pas un solde négatif, ce sont les règles du code qui décident. | `MP_tasks.budgetGaugeCents` volontairement sans borne basse (vérifié par `api/test/financement-schema.test.mjs`) ; garde `settlementGuard`. |
| Un seul accord par tâche | Pour changer le montant accordé à une tâche, on retire l’accord puis on en refait un. | `assertNoAccord` → `ONE_ACCORD_PER_TASK` (`api/src/modules/budget/funding-commands.mjs`). |
| Clôture irréversible | Le résultat d’un cycle rejoint le patrimoine une seule fois ; le bilan, les plafonds, les projets et l’épargne visée sont figés. | `finalizeClosing` (`api/src/modules/bpm/closing.mjs`) ; `CL_closures_link_period_uniq`, `CL_closures_capitalizationId_uniq` ; tables figées `CL_closure_caps` et `CL_closure_projects`. |
| Calculs réglables et uniques | Chaque formule, seuil ou texte se règle dans Réglages, jamais dans un écran. | 104 formules (`PARAM_formules`), 500 réglages simples (`PARAM_reglages`), RJSF Texte Management. |
| Écrans simples, réglages techniques | Les pages des sections restent épurées ; la richesse se pilote dans Réglages (décision du 10/12/2026). | Mémoire Claude Code `interface-simple-reglages-techniques`. |

### Les cinq sections, la zone Financement et ce qu’elles possèdent

Le site est découpé en **cinq sections** (`shared/sections.json`, `web/src/app/platform/sections.ts`, `docs/sections/`),
complétées par la **zone transverse Financement** et deux familles techniques. Une section **possède** ses données ; une
interface **mélange** librement les sections dans ses écrans.

| Section ou zone | Préfixe | Ce qu’elle possède (tables de collection) | Module serveur propriétaire |
|---|---|---|---|
| Mes projets | `MP_`, `AA_MP_` | `MP_core_projects`, `MP_tasks` ; application autonome PRINCE2 (18 tables `AA_MP_*`) | `core`, `applications` |
| Mon budget | `MB_` | `MB_budgets`, `MB_budget_caps`, `MB_recurrences`, `MB_cost_centers`, `MB_charge_categories` | `budget` |
| Mon quotidien | `MQ_` | `MQ_operations` (prévues, réglées, annulées, reportées), `MQ_calendar_preferences` | `budget` (opérations), `calendar` |
| Cycles | `CL_` | `CL_bpm_compositions`, `CL_cycle_links`, `CL_cycles`, `CL_closures`, `CL_closure_caps`, `CL_closure_projects`, `CL_closing_decisions` | `bpm` (espace `application.bpm`) |
| Patrimoine | `PT_` | `PT_patrimoines`, `PT_capitalizations`, `PT_life_goals` | `patrimoine` |
| **Financement** (zone transverse) | `FN_` | `FN_envelopes`, `FN_envelope_overruns`, `FN_envelope_requests`, `FN_envelope_returns` | `financement` |
| Système | `SY_` | `SY_users`, `SY_credentials`, `SY_creation_requests` | `users`, `object-management` |
| Réglages | `REG_` | `REG_parameters`, `REG_profile_parameters`, `REG_settings_journal`, `REG_settings_rights`, `REG_settings_snapshots` | `administration` |

### Le cycle, la clôture, le patrimoine

- **Périodes** : clé `AAAA-MM` et identifiant lisible `MMMAA_NNNNN` (`api/src/modules/budget/cycles.mjs`, table
  `CL_cycles`). Avant la première clôture, une reconfiguration renumérote les cycles enregistrés dans la même transaction
  (l’unicité `CL_cycles_link_period_uniq` est `DEFERRABLE INITIALLY DEFERRED` pour le permettre) ; après la première
  clôture, jour d’ancrage, date de début et identifiants sont figés.
- **Prévu, réglé, non réalisé** : une échéance prévue compte dans le « reste à payer / à recevoir » ; réglée, elle passe
  dans le reçu ou le dépensé de la période de sa date réelle ; tombée dans une période close sans règlement, elle devient
  « non réalisée » et sort du résultat (`FUNC_MB_lignes_prevues`, `FUNC_CL_vie_lignes`).
- **Natures de charges** : `indispensable` (poste listé dans le réglage `bpm.chargesIndispensables`), `courante`, ou
  `projet` (`FUNC_MB_lignes_reglees`, `12-bilans.sql`).
- **Plafonds par poste** (normalisés par la PR #221) : une ligne par poste dans `MB_budget_caps`
  (`(user_id, budgetId, costCenterRef)` unique), avec un état `active`, `pending` ou `removed` ; Object Management ne
  supprime jamais, il change l’état. Le premier plafond d’un poste est initialisé au revenu type mensuel (extension
  `recurringIncomeCents`) ; un poste en attente d’entrées reste `pending` ; un plafond retiré par l’utilisateur passe
  `removed` et n’est jamais recréé (`api/src/modules/budget/structure.mjs`). À la clôture, les plafonds actifs sont
  copiés dans `CL_closure_caps` et la clôture porte `capsFrozen = true` : un ancien cycle se relit avec ses plafonds de
  l’époque, même s’il n’en avait aucun.
- **Clôture** : tant que la période court (`phase = 'running'`), la page « Clôture du cycle » est un suivi des points en
  quatre groupes (entrées, charges, flux des projets imputés au cycle, décisions de financement). Après le dernier jour
  (`phase = 'to_close'`), les points se figent (`CYCLE_IN_CLOSING`) et le cycle suivant attend
  (`CYCLE_AWAITING_CLOSURE`) ; un point non bloquant peut être reporté dans la fenêtre du réglage `seuil.report.cycles`.
  Chaque report est une ligne de `CL_closing_decisions` (état `active`, `cancelled` ou `applied`) — il remplace l’ancien
  objet `closingPlan`. À 100 % et sans contrôle bloquant en échec (`api/src/modules/bpm/closing-checks.mjs`),
  `finalizeClosing` écrit en une fois la clôture (chiffres figés en colonnes), ses plafonds et ses projets figés, la
  capitalisation (`sourceKind = 'closure'`, `sourceId`), les échéances reportées (colonnes `carriedFrom*` et
  `carriedTo*` de `MQ_operations`), passe les décisions en `applied` et lève le verrou.
- **Trois chiffres du patrimoine** (`api/src/modules/bpm/metrics.mjs`) : point de départ du cycle
  (`bpm.patrimoineConstitue`), patrimoine à date (`bpm.patrimoineDisponible`, qui intègre les dépenses validées des
  projets financés par le patrimoine mais jamais le résultat du cycle en cours) et patrimoine après la clôture
  (`bpm.patrimoineFinPeriode`). Le stock d’ouverture (signé) et sa date sont des **champs figés**
  (`api/src/socle/champs-figes.mjs`, correction par la seule commande `corrigerChampFige`). Les hypothèses de projection
  sont six colonnes de `PT_patrimoines` (`horizonYears`, `annualReturnPct`, `inflationPct`, `inflationSource`,
  `contributionCents` signé, `contributionCadence`).

### Le financement des projets de la vie (zone `FN_`)

1. **Une enveloppe par projet** : à la création d’un projet de la vie, l’extension `provisionProjectEnvelope` crée une
   ligne dans `FN_envelopes` (`targetType = 'coreProject'`, `funderType = 'budget'`, source `cycle` ou `patrimoine`,
   montant, date d’attribution, état `active`, `abandoned` ou `closed`) et descend `envelopeId` et
   `envelopeAmountCents` sur la ligne du projet (`MP_core_projects_envelopeId_uniq`). Changer le montant de l’enveloppe
   n’écrit rien dans le cycle. Dès qu’un règlement a servi l’enveloppe, la source par défaut se verrouille.
2. **Parts des tâches** : une tâche n’a pas d’enveloppe ; elle reçoit une part (`allocatedShareCents`) de l’enveloppe de
   son projet. Une demande (`requestTaskBudget`) qui tient dans le disponible est accordée ; sinon, à la décision, elle
   passe en `awaiting-life` et crée une **demande de dépassement** du seul manque (`reason: 'ventilation'`), reliée en
   croisé (`requestId` ↔ `overrunId`), à décider par le budget de vie. Une seule demande ouverte par demandeur
   (`FN_envelope_requests_open_uniq`), un seul dépassement en attente par enveloppe (`FN_envelope_overruns_pending_uniq`).
3. **Jauge et reste d’une tâche** (`PROC_FN_ventilations`, `10-financement-fn.sql`) : chaque charge validée augmente
   `effectiveSpentCents` et baisse `budgetGaugeCents` (part − dépensé, peut être négative). Selon le mode de l’enveloppe,
   reste selon le temps restant (`time-left`) ou coût du temps passé (`time-spent`), par des formules réglables
   `financement.*`.
4. **Règlement** : date réelle, date d’imputation (jamais avant la date réelle, jamais dans le futur) et source. La garde
   `settlementGuard` relit la lecture `fnReglements` **pour l’état du brouillon** (§ 3.4) : un règlement qui dépasse la
   part ou l’enveloppe est refusé avec le montant manquant, sauf s’il est financé dans le même geste (`fund: true`).
5. **Facturation** des dépassements accordés à la fin du cycle (`billProjectOverruns`) ; **abandon** d’un projet
   (`PROC_FN_abandon`) : garde, du plus ancien au plus récent, les dépassements nécessaires au réglé, réduit le dernier et
   annule les suivants. **Retours** de tâche (prime, revente) : `FN_envelope_returns`, un seul par source
   (`FN_envelope_returns_source_uniq`).

### Les applications autonomes et PRINCE2

Trois étages (`docs/sections/README.md`, `docs/APPLICATIONS.md`) : le **grand noyau** (`web/src/app/platform/grand-noyau.ts`),
le **cadre commun neutre** (`web/src/app/platform/cadre.ts`, PR #209) et les **applications autonomes**
(`web/src/app/sections/<clé>/application/`). La première est **Mes projets (PRINCE2)** : 7 thèmes, 7 processus,
29 produits de management, 18 collections en base (9 catalogues `AA_MP_ref_*`, 9 tables d’instance), servies par le module
générique `applications` (commandes `aa.<app>.<collection>.create|update`, `aa.<app>.provision`) et 3 vues
(`04-application-projets.sql`). Elle est inscrite dans la palette de Mon projet de vie sur `/mes-projets` (PR #210).

### Les moteurs transverses

- **Réglages** (`api/src/modules/administration/`, `web/src/app/reglages/`) : paramètres administrés avec droits par
  famille, journal, clichés restaurables et réglages par profil (`REG_*`).
- **Formules** : syntaxe lisible (`pourcentage(bpm.resultatPeriode, bpm.revenus)`), moteur partagé
  `shared/calc/formula.mjs`, traduction SQL `shared/calc/formula-sql.mjs`, exécutée par les procédures (§ 2.2). Les
  formules du financement sont nommées `financement.*` depuis le Jalon F2.
- **RJSF Texte Management** : moteur pur `shared/rjsf-texte/moteur.mjs`, catalogues JSON sous
  `api/src/socle/rjsf-texte/`, phrases entières à trous typés, variantes par interface choisies par l’en-tête
  `x-interface`.
- **Calendrier** : moteur `api/src/modules/calendar/`, trois instances (`budgetPatrimoine`, `noyau`, `patrimoine`)
  déclarées par l’extension `calendarDefaults` ; source unique des dates d’évènements pour la météo et les échéances.
- **Météo** (`api/src/modules/bpm/meteo.mjs`) et **parcours du cycle** (`api/src/modules/bpm/parcours.mjs`) : cinq étapes
  (`preparer`, `vivre`, `projets`, `cloturer`, `patrimoine`) avec un état, une phrase et la prochaine étape, calculés côté
  serveur pour toutes les interfaces.

## 1.2 Les couches en chiffres

```mermaid
flowchart TB
  P["Présentations Angular<br/>Mon projet de vie (active) · BPM-Astra (archive) · applications autonomes"]
  CX["Connecteur partagé platform/connexion/<br/>BpmApi contrôlé contre le contrat des routes"]
  H["Couche HTTP et temps réel<br/>213 routes (110 GET, 103 écritures) · SSE /api/changes"]
  B["N3 · module applicatif BPM<br/>7 natures · 38 métriques · 24 lectures · 12 commandes · 81 routes"]
  M["N2 · middlewares<br/>métier : budget, patrimoine · technique : cycle<br/>transverses : financement, calendar, navigation, applications"]
  C["N1 · noyau transverse core<br/>projets et tâches"]
  S["N0 · socle : Object Management, gestion des données, réglages, textes<br/>users · administration · object-management"]
  D[("PostgreSQL rjs_forecast<br/>115 tables · 24 vues · 127 fonctions · 35 procédures · 0 déclencheur<br/>38 FK composites · 16 uniques métier · 56 CHECK")]
  P --> CX --> H --> B --> M --> C --> S --> D
  B --> C
  B --> S
  M --> S
```

| Couche | Emplacement | Mesures (inventaire du 19/12/2026, commit `296a000`) |
|---|---|---|
| Base | `base-de-donnees/` + base `rjs_forecast` | 20 fichiers SQL (6 256 lignes) ; **115 tables** (49 collections + 12 `PARAM_` + 54 tables d’entrées et de résultats) ; 24 vues ; **127 fonctions** (126 déclarées + `outils."FUNC_version_code"()` écrite par l’installateur) ; **35 procédures** ; 0 déclencheur ; 225 index ; **94 garanties validées** (56 CHECK + 38 clés étrangères) ; 16 index uniques métier ; **844 colonnes** cataloguées ; 39 lectures nommées ; **242 objets** dans `PARAM_objets_sql` ; 24 Mo |
| Code d’installation | `base-de-donnees/{schema,installation,scripts}/` | **2 951 lignes** : `installation/recharger.mjs` 1 061, `schema/declarations.mjs` 929, `installation/installer.mjs` 293, `scripts/champs.mjs` 198, `scripts/base.mjs` 149, `installation/preparer.mjs` 142, `installation/base-essai.mjs` 112, `schema/tables-de-base.mjs` 34, `installation/version.mjs` 33 |
| Contrats partagés | `shared/` | formules (`shared/calc/`), textes (`shared/rjsf-texte/`), sections, cibles sémantiques, contrat TypeScript `shared/api/contracts.d.mts` |
| Socle N0 | `api/src/socle/` | Object Management, gestion des données (`api/src/socle/data/`), paramètres, calculs, textes, authentification |
| Modules | `api/src/modules/` | **12 modules**, 84 fichiers, 15 679 lignes ; **21 extensions** (26 fournisseurs) ; 1 composition ; 25 variables ; 38 métriques ; 80 commandes nommées |
| HTTP | `api/src/http.mjs` (521 lignes) | **213 routes**, dont 203 de modules et 10 de la couche HTTP ; 39 écritures sous contrat exécutable |
| Site | `web/src/app/` | voir § 1.9 ; 343 exports sous contrat (`api/test/contrat/interface-site.json`) |
| Tests | `api/test/`, `web/src/`, `e2e/` | **99 fichiers** de tests API ; 172 fichiers de tests Angular, dont 39 de l’archive exclus (**133 exécutés**) ; 4 parcours de bout en bout lancés en CI ; 35 scripts `scripts/*.mjs` |

## 1.3 La base de données

### Tables par préfixe (base vivante)

| Préfixe | Tables | Détail |
|---|---:|---|
| `AA_` | 18 | `AA_MP_ref_*` (9 catalogues) et 9 tables d’instance PRINCE2 |
| `CL_` | 35 | 7 collections (`CL_bpm_compositions`, `CL_cycle_links`, `CL_cycles`, `CL_closures`, `CL_closure_caps`, `CL_closure_projects`, `CL_closing_decisions`) + 28 tables `CL_ent_*` / `CL_res_*` (14 procédures) |
| `FN_` | 12 | 4 collections (`FN_envelopes`, `FN_envelope_overruns`, `FN_envelope_requests`, `FN_envelope_returns`) + 8 tables d’entrées et de résultats (4 procédures) |
| `MB_` | 17 | 5 collections (`MB_budgets`, `MB_budget_caps`, `MB_recurrences`, `MB_cost_centers`, `MB_charge_categories`) + 12 tables d’entrées et de résultats (6 procédures) |
| `MP_` | 8 | 2 collections (`MP_core_projects`, `MP_tasks`) + 6 tables d’entrées et de résultats (3 procédures) |
| `MQ_` | 2 | `MQ_operations`, `MQ_calendar_preferences` |
| `PT_` | 3 | `PT_patrimoines`, `PT_capitalizations`, `PT_life_goals` |
| `REG_` | 5 | `REG_parameters`, `REG_profile_parameters`, `REG_settings_journal`, `REG_settings_rights`, `REG_settings_snapshots` |
| `SY_` | 3 | `SY_users`, `SY_credentials`, `SY_creation_requests` |
| `PARAM_` | 12 | `PARAM_store`, `PARAM_tables`, `PARAM_colonnes`, `PARAM_journal`, `PARAM_limites`, `PARAM_partitions`, `PARAM_objets_sql`, `PARAM_lectures`, `PARAM_formules`, `PARAM_reglages` (déclarées par `base-de-donnees/schema/tables-de-base.mjs`), `PARAM_empreintes`, `PARAM_lancements` (créées par `08-procedures.sql`) |
| **Total** | **115** | dont **49 collections** inscrites dans `PARAM_tables` |

Chaque table de collection a les colonnes techniques `id` (clé primaire), `user_id`, `revision`, `ord` et la liste des
nulls JSON, puis une colonne typée par champ métier : `date`, `timestamptz`, `bigint` (centimes, révisions), `integer`
(rangs, compteurs, jour d’ancrage), `numeric`, `boolean`, `text`, et `text[]` natif depuis la PR #221
(`CL_closures.sourceOperationIds`, `MP_core_projects.tags`, `MP_tasks.tags`). Les collections de la section Cycles vivent
dans l’espace `application.bpm`, les autres dans l’espace `socle`.

**Plus aucun JSONB métier n’est lu par le SQL.** Les colonnes JSONB qui restent sont des traces ou des clichés que le SQL
n’interroge pas : `provenance` et `lastChange` (Object Management), `figures`, `calculation`, `bilan` et `journey` de
`CL_closures` (cliché complet de la clôture, relu par le code pour l’affichage), et des charges utiles système
(`REG_*`, `SY_creation_requests`, `MQ_calendar_preferences`). Tout ce qu’un calcul doit lire est en colonne typée ou en
table dédiée.

### Les vingt fichiers d’objets SQL

| Fichier | Lignes | Proc. | Fonct. | Vues | Tables | Rôle |
|---|---:|---:|---:|---:|---:|---|
| `00-filtres.sql` | 72 | | 16 | | | Prédicats standard (mouvement réglé, récurrence active, tâche terminée, enveloppe active, demande ouverte…) et `outils."FUNC_dans_periode"` |
| `00-regles.sql` | 61 | | 9 | | | Règles unitaires : date d’imputation, écart, référence de poste, source de financement (`MP` et `FN`), trésorerie, moyenne mensuelle |
| `01-relations.sql` | 108 | | | 7 | | Vues de jointure (`VIEW_MB_budgets`, `VIEW_MP_taches`, `VIEW_MQ_mouvements`, `VIEW_CL_clotures` sur `CL_closure_projects`…) |
| `02-calculs.sql` | 141 | | | 12 | | Vues de calcul (`VIEW_MP_imputations`, `VIEW_MB_plafonds` sur `MB_budget_caps`, `VIEW_PT_patrimoine`, `VIEW_CL_bilans`…) |
| `03-lectures.sql` | 201 | | | | | 39 lectures nommées (27 `CALL`, 12 `SELECT`) ; non exécuté : lu par l’installateur vers `PARAM_lectures` |
| `04-application-projets.sql` | 23 | | | 3 | | Vues PRINCE2, installées seulement si les tables de l’application existent |
| `05-controles.sql` | 126 | | | 2 | | `VIEW_PARAM_garanties` (CHECK et clés étrangères), `VIEW_PARAM_orphelins` (les 38 liens du cœur) |
| `06-echeances.sql` | 65 | | 5 | | | Échéancier : occurrences des récurrences, fenêtre jusqu’à jour + 3 ans |
| `07-cycles.sql` | 56 | | 7 | | | Arithmétique des périodes (rang, début, fin, clé, identifiant) |
| `08-procedures.sql` | 313 | 6 | 9 | | 4 | Mécanisme commun, boîte à outils (`FUNC_entrees_famille`, `FUNC_jeton_memoisation`, `FUNC_figer_entrees`, `PROC_nettoyer_cache`), `PROC_CL_periodes`, `PROC_CL_lot` |
| `09-reglages.sql` | 103 | | 11 | | | Réglages typés et formules traduites en SQL |
| `10-financement-fn.sql` | 834 | 5 | 10 | | 8 | Zone `FN_` : enveloppes, ventilations et jauges, abandon, règlements ; `PROC_FN_lot` |
| `11-budget.sql` | 408 | 3 | 5 | | 4 | Sommes par période (`SET jit = off`), progression de l’excédent ; `PROC_MB_lot` |
| `12-bilans.sql` | 1 030 | 5 | 15 | | 10 | Lignes du registre et cinq facettes des bilans (sur `CL_closure_caps`, `CL_closure_projects` et les chiffres figés en colonnes) |
| `13-cloture.sql` | 638 | 3 | 9 | | 6 | Cadre, points, comptes et impacts de la clôture (sur `CL_closing_decisions` et `MQ_operations.carriedFrom*`) |
| `14-projet-de-vie.sql` | 886 | 5 | 13 | | 10 | Page projet de vie : cycle, natures, échéances à traiter, résultats, projets |
| `15-projets-finances.sql` | 372 | 2 | 5 | | 4 | Synthèse des projets de la vie, financement sur 12 cycles |
| `16-postes.sql` | 380 | 2 | 5 | | 4 | Postes, plafonds courants (`MB_budget_caps`) et figés (`CL_closure_caps`), totaux |
| `17-perspectives.sql` | 314 | 2 | 5 | | 4 | `PROC_MB_impact`, `PROC_MB_perspectives` |
| `18-reglements-cycles.sql` | 125 | 2 | 2 | | 2 | `PROC_MP_reglements_cycles`, `PROC_MP_lot` |
| **Total** | **6 256** | **35** | **126** | **24** | **56** | + 1 index (`PARAM_lancements_procedure`) ; 242 objets catalogués dans `PARAM_objets_sql` |

Les 35 procédures : **27 procédures de traitement** (14 `PROC_CL_*`, 4 `PROC_FN_*`, 6 `PROC_MB_*`, 3 `PROC_MP_*`),
**4 lots de section** (`PROC_CL_lot`, `PROC_FN_lot`, `PROC_MB_lot`, `PROC_MP_lot`) et **4 outils**
(`outils."PROC_noter_entrees"`, `outils."PROC_noter_resultat"`, `outils."PROC_journaliser"`,
`outils."PROC_nettoyer_cache"`). Liste complète en annexe A.

### Contrôles d’intégrité en base (PR #222)

- **38 clés étrangères composites multi-tenant** `(user_id, champ) → parent (user_id, id)`, toutes
  `DEFERRABLE INITIALLY DEFERRED` : une transaction peut écrire dans n’importe quel ordre (y compris les liens croisés
  `FN_envelope_requests` ↔ `FN_envelope_overruns` et `CL_closures` ↔ `PT_capitalizations`) ; PostgreSQL refuse au
  `COMMIT` tout lien vers un objet absent **ou d’un autre utilisateur** (code `23503`). Elles couvrent `SY_`, `MQ_`,
  `MB_`, `MP_`, `PT_`, `CL_` et `FN_` (détail par table en annexe C).
- **16 index uniques métier** qui portent les invariants du domaine (un budget de vie, un budget par projet, un
  patrimoine, une composition et une liaison par utilisateur, un cycle et une clôture par période, une capitalisation
  par clôture, un plafond par poste, une décision par point…).
- **56 garanties CHECK**, posées `NOT VALID` puis validées par l’installateur : listes fermées (identiques à celles du
  code, contrôlé par `api/test/garanties.test.mjs`), montants positifs, plage du jour d’ancrage (1 à 31), ordre des dates
  (`firstDate <= endDate`, `periodStart <= periodEnd`). Une donnée rechargée qui viole une règle laisse sa garantie non
  validée, visible dans `VIEW_PARAM_garanties`, sans rien bloquer ni perdre. Aujourd’hui : **94/94 validées**.
- **Liens cassés** : `VIEW_PARAM_orphelins` couvre les 38 liens ; 0 aujourd’hui.
- **Typage strict** : une valeur qui ne tient pas dans le type de sa colonne fait refuser l’écriture (`VALIDATION`), une
  violation de garantie aussi (`23514`, `23505`, `23503`), un conflit de concurrence devient `PERSISTENCE_CONFLICT`
  (`api/src/socle/data/engines/sgbd.mjs`).

## 1.4 Le socle technique (niveau 0) et le dossier shared

### La gestion des données (`api/src/socle/data/`)

- **Partitions par utilisateur** : une requête ne charge que la partition de son utilisateur et la partition système
  (`DataManager.within`, `api/src/socle/data/data-manager.mjs`). Les partitions vivent dans un cache LRU
  (`SOCLE_PARTITION_CACHE`, 64 par défaut) ; chaque partition a une révision (`PARAM_partitions`).
- **État immuable** : l’état publié n’est jamais modifié en place ; une écriture remplace puis gèle les partitions écrites.
- **Écritures en série par utilisateur** ; une partition modifiée entre-temps par une autre instance est relue et la
  transaction rejouée (jusqu’à 12 tentatives, y compris sur un interblocage PostgreSQL `40P01`).
- **Un seul pilote PostgreSQL** : dans tout `api/src`, seul `api/src/socle/data/engines/sgbd.mjs` importe `pg`. Les
  lectures nommées passent par `api/src/socle/data/engines/pg-screens.mjs`, qui utilise le pool de ce moteur ; la
  conversion des types (dont `text[]`) est dans `api/src/socle/data/engines/pg-payload.mjs`.
- **Vérification à l’ouverture** : le moteur refuse de démarrer si la base n’a pas été installée par les scripts du dépôt
  (version lue dans `PARAM_store`, clé `@installation`, comparée à `versionInstallation()`), et refuse toute collection
  sans table ou tout champ sans colonne (`PARAM_tables`, `PARAM_colonnes`).

### Object Management (`api/src/socle/object-management/object-manager.mjs`)

Toute écriture métier passe par `om.command(action, ctx, input, fn, { creation })` :

1. **Idempotence** des créations : `requestKey` obligatoire dans le corps de la requête (8 à 200 caractères) ; même clé
   et même contenu renvoient le même résultat (`replayed: true`) ; même clé et autre contenu donnent
   `IDEMPOTENCY_CONFLICT`. Les reçus vivent dans `SY_creation_requests` (purge après 30 jours).
2. **Propriété et concurrence** : `om.owned` (l’objet appartient à l’utilisateur) et `om.checkRevision`
   (`expectedRevision` du corps de la requête).
3. **Brouillon** : la commande travaille sur une copie paresseuse de la vue ; `tx.unchanged` évite une écriture inutile.
4. **Journal** : chaque commande est ajoutée au journal (`PARAM_journal`), avec provenance (`command`, `requestKey`, `at`).
5. **Audit** des seuls objets modifiés (une mutation non déclarée donne `UNTRACKED_WRITE`, principe P2), puis écriture par
   `DataManager.mutate` (§ 3.4 pour les lectures sur brouillon).
6. **Pas de suppression** : les objets normalisés évoluent par état (`MB_budget_caps.state`,
   `CL_closing_decisions.state`) ; aucune commande métier ne supprime une ligne.

### Réglages, formules, textes

`api/src/socle/parameters.mjs`, `api/src/socle/calc/` (moteur de métriques et `calculs-serveur.mjs`),
`api/src/socle/rjsf-texte/`. À l’ouverture, le site **réécrit** (sans DDL) les traductions SQL d’origine des formules
dans `PARAM_formules` (104) et les valeurs d’origine des réglages simples dans `PARAM_reglages` (500)
(`api/src/socle/index.mjs`) ; une formule réglée s’enregistre avec sa traduction SQL dans la même transaction.
`api/src/socle/manifest.mjs` lit le manifeste de construction (`api/generated/socle-manifest.json`) en production : l’API
ne lit pas les sources Angular (décision DEC-02).

### Le dossier `shared/`

Contrats neutres partagés par l’API et le site, sans import de `web` vers `api` (DEC-02) : `shared/calc/formula.mjs`,
`shared/calc/formula-sql.mjs`, `shared/rjsf-texte/moteur.mjs`, `shared/sections.json`, `shared/targets.mjs` (cibles
sémantiques, DEC-03), `shared/navigation-preview-csp.json`, `shared/api/contracts.d.mts`.

## 1.5 Le noyau transverse (niveau 1)

Le module `core` (4 fichiers, 586 lignes) ne connaît que deux natures : `coreProject` (`MP_core_projects`, qui porte
`envelopeId` et `envelopeAmountCents`) et `task` (`MP_tasks`, qui porte `allocatedShareCents`, `effectiveSpentCents`,
`budgetGaugeCents`). Il ignore budgets, cycles, financement et patrimoine. Les niveaux supérieurs l’enrichissent par
extensions sans qu’il les connaisse :

- `provisionProjectEnvelope` (fournie par `budget`) : crée l’enveloppe `FN_envelopes` d’un nouveau projet ;
- `coreProjectContext` (`budget`, `patrimoine`, `bpm`) : enrichissement et parcours d’un projet ;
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
| **`financement`** | **transverse** | users | 4 | 4 | 0 | 12 : `createEnvelope`, `updateEnvelope`, `abandonEnvelope`, `resumeEnvelope`, `closeEnvelope`, `createEnvelopeRequest`, `decideEnvelopeRequest`, `createEnvelopeOverrun`, `decideEnvelopeOverrun`, `billEnvelopeOverruns`, `setEnvelopeReturn`, `triggerEnvelopeReturn` |
| `budget` | métier | users, core, cycle, financement | 6 | 7 | 13 | 27 : opérations, récurrences, plafonds, postes, catégories, et la spécialisation du financement pour les projets de la vie |
| `patrimoine` | métier | users, core, cycle | 3 | 2 | 3 | 4 : `updatePatrimoine`, `createGoal`, `updateGoal`, `removeGoal` |
| `calendar` | transverse | users | 1 | 0 | 0 | `saveCalendarPreferences`, `saveCalendarFormats` |
| `navigation` | transverse | — | 0 | 0 | 0 | `configureNavigation` |
| `applications` | transverse | users, core | 18 | 0 | 0 | `aa.<app>.<collection>.create`, `.update`, `aa.<app>.provision` |

Volumes : `budget` 17 fichiers / 3 562 lignes, `financement` 7 / 1 513, `calendar` 5 / 913, `patrimoine` 6 / 775,
`cycle` 5 / 262, `applications` 1 / 241, `navigation` 1 / 101.

Règles contrôlées par `Registry.register` : un module ne dépend que de niveaux inférieurs ou égaux ; deux middlewares
métier ne dépendent jamais l’un de l’autre (ils se parlent par extension) ; le middleware technique ne sert que les
middlewares métier ; un middleware transverse sert les métiers et l’applicatif. Chaque module expose une façade
(`api.mjs`) et déclare ce qu’il lit (`reads`). `budget` dépend de `financement` (transverse), jamais l’inverse :
`financement` atteint les projets par l’extension `financementTargets` fournie par `budget`.

### Les 21 extensions et leurs 26 fournisseurs

Une couche basse qui a besoin d’une couche haute appelle `socle.registry.extensions(nom)` ; elle ne l’importe jamais.

| Extension | Consommée par | Fournie par | Rôle |
|---|---|---|---|
| `provisionProjectEnvelope` | core | budget | Crée l’enveloppe `FN_` d’un nouveau projet |
| `financementTargets` | financement | budget | Adaptateur `coreProject` : cible, descente de l’enveloppe, parts de tâches, retours |
| `financementPeriod` | financement | bpm | Période du cycle d’une date (facturation des dépassements `FN_`) |
| `coreProjectContext` | core | budget, patrimoine, bpm | Enrichit un projet du noyau |
| `taskContext` | core | bpm | Qualifie une tâche |
| `taskMoveGuard` | core | budget | Refuse un déplacement de tâche financée |
| `onTaskStatusChange` | core | budget | Effets d’un changement d’état de tâche |
| `onCoreProjectChange` | core | budget | Synchronise le nom du budget standard |
| `operationGuard` | budget | budget, bpm | Bloque une écriture sur projet abandonné, période close, cycle en clôture |
| `recurrenceGuard` | budget | bpm | Bloque une récurrence qui touche un cycle verrouillé |
| `settlementGuard` | budget | budget | Contrôle part et enveloppe au règlement (`fnReglements`) |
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

Fournisseurs : `calendarDefaults` (3), `coreProjectContext` (3), `operationGuard` (2), les 18 autres en ont chacune un :
**26**. **Composition** : `initialUserBundle` (fournie par `bpm`, appelée par `users`).

## 1.7 Le module applicatif BPM (niveau 3)

`api/src/modules/bpm/` : 33 fichiers, 6 469 lignes ; dépend de users, core, budget, patrimoine, calendar et financement ;
possède **7 natures** (`bpmComposition`, `cycleLink`, `cyclePeriod`, `closure`, et depuis la PR #221 `closureCap`,
`closureProject`, `closingDecision`) ; déclare **24 lectures**, **7 variables**, les **38 métriques**, **11 extensions**
et la composition ; expose **81 routes** (38 % de l’API).

**Commandes (12)** : `setupProject` (assistant de départ en une écriture rejouable), `prepareComposition`,
`configureCycle`, `openCycles`, `closePeriod`, `closingDecision`, `finalizeClosing`, `updateVision`,
`createLifeProject`, `createBpmProject`, `createBpmTask`, `adoptProject`.

**Les 38 métriques** (`api/src/modules/bpm/metrics.mjs`), toutes évaluées par le moteur de formules sur les 25 variables :

| Groupe | Nombre | Métriques |
|---|---:|---|
| Période | 14 | `bpm.revenus`, `bpm.charges`, `bpm.revenusProjets`, `bpm.chargesProjets`, `bpm.resultatPeriode`, `bpm.resteARecevoir`, `bpm.resteAPayer`, `bpm.resteARecevoirProjets`, `bpm.resteAPayerProjets`, `bpm.soldeAttendu`, `bpm.recuAvance`, `bpm.payeAvance`, `bpm.soldeAvecAvances`, `bpm.tauxEpargne` |
| Budget initial | 9 | `bpm.revenusPrevus`, `bpm.chargesPrevues`, `bpm.resultatPrevu`, `bpm.ecartResultat`, `bpm.engageBudgetVie`, `bpm.resteBudgetVie`, `bpm.nonEngageBudgetVie`, `bpm.chargesHorsParts`, `bpm.consommationCharges` |
| Budget récurrent | 3 | `bpm.entreesType`, `bpm.chargesType`, `bpm.soldeType` |
| Plafonds | 2 | `bpm.plafondsTotal`, `bpm.plafondsEngage` |
| Projets de la vie | 4 | `bpm.enveloppes`, `bpm.partsAccordees`, `bpm.aRepartir`, `bpm.regleEnveloppes` |
| Patrimoine | 6 | `bpm.patrimoineConstitue`, `bpm.patrimoineDisponible`, `bpm.patrimoineFinPeriode`, `bpm.prelevementsProjets`, `bpm.progressionObjectif`, `bpm.resteObjectif` |

**Les 25 variables** : 15 de `budget` (`budget.revenusRealises`, `budget.chargesRealisees`, `budget.revenusPrevus`,
`budget.chargesPrevues`, `budget.resteARecevoir`, `budget.resteAPayer`, `budget.revenusAnticipes`,
`budget.chargesAnticipees`, `projets.chargesReglees`, `projets.revenusRegles`, `projets.prelevementsCumules`,
`projets.prelevementsPatrimoine`, `projets.prelevementsAvant`, `projets.resteAPayer`, `projets.resteARecevoir`), 3 de `patrimoine` (`patrimoine.stockOuverture`,
`patrimoine.resultatsCapitalises`, `patrimoine.objectif`), 7 de `bpm` (`budget.entreesMensuelles`,
`budget.chargesMensuelles`, `plafonds.total`, `plafonds.engage`, `projets.enveloppes`, `projets.partsAccordees`,
`projets.regleEnveloppes`). Chaque variable relit une lecture nommée ; elle ne recalcule rien.

**Les grandes lectures composées** : `lifeManagement` (`api/src/modules/bpm/life.mjs`, six volets de la page projet de
vie), parcours, météo, clôture, bilans, projets, perspectives, règlements par cycle. Elles assemblent des lignes déjà
calculées par la base, des métriques et des phrases RJSF ; elles ne font **aucune somme** sur les données (contrôle
`controle:calculs-js` : famille `bpm` à 0).

## 1.8 La couche HTTP et le temps réel

- **213 routes** (`api/test/contrat/routes-api.json`) : users 4, administration 43, object-management 11, core 12,
  cycle 1, calendar 6, navigation 3, **financement 15**, budget 17, patrimoine 2, bpm 81, applications 8, couche HTTP 10.
  **110 GET**, **103 écritures**, dont **39** sous contrat exécutable (`api/test/contrat/ecritures-api.json`).
- **Contexte de requête** (`api/src/http.mjs`, 521 lignes) : `socle.store.within(userId, handler, { screens: chemin du GET })` ;
  les routes publiques passent par `withinSystem` (partition système seule).
- **En-têtes lus** : `x-user-id` (profil, mode d’authentification `local`), `x-interface` (variante des textes),
  `x-client-id` (évite le double rechargement de l’onglet qui a écrit). La clé d’idempotence et la révision attendue
  voyagent dans le **corps** (`requestKey`, `expectedRevision`).
- **Sécurité** : contrôle `Host`, `Origin` et `Sec-Fetch-Site`, cookie de session signé en mode `required`, chemins
  d’administration (`/api/admin`, `/api/om`, `/api/_recette`), droits par famille de réglages, limitation des tentatives
  de connexion partagée entre instances (`PARAM_limites`), CSP à nonce par requête (`scripts/site-server.mjs`).
- **Temps réel** : `GET /api/changes` (Server-Sent Events). Après chaque écriture, `announce()` publie la nouvelle
  révision aux onglets de l’utilisateur et aux autres instances (`pg_notify` / `LISTEN` dans `sgbd.mjs`, reconnexion avec
  `resync`). Plafonds `SOCLE_MAX_SSE` (1 000) et `SOCLE_MAX_SSE_PER_USER` (10) ; une session révoquée ferme ses flux.

## 1.9 Le site Angular

Angular 22, composants autonomes, signaux, sans zone, tests Vitest. Volumes hors tests (fichiers `.ts`, `.html`, `.scss`) :

| Dossier | Fichiers | Lignes | Rôle |
|---|---:|---:|---|
| `bpm/` | 177 | 28 360 | Archive BPM-Astra : écrans et contrat d’interface (plus testée) |
| `mon-projet-de-vie/` | 182 | 22 689 | Interface active : sa copie **élaguée** de `bpm/` (136 fichiers de code) + 46 fichiers propres |
| `calendar/` | 49 | 9 430 | Calendrier réutilisable |
| `reglages/` | 36 | 6 578 | Section Réglages (18 pages chargées à la demande) |
| `presentation/` | 28 | 5 135 | Styles partagés |
| `plan/` | 20 | 4 025 | Plan du site, espaces de travail |
| `core/` | 24 | 3 954 | Client `Api` (485 lignes), session, `DataChanges`, formats, textes |
| `platform/` | 25 | 3 358 | Contrats d’application, `grand-noyau.ts`, `cadre.ts`, **`connexion/`** (connecteur partagé, 13 fichiers), sections, cibles |
| `navigation/` | 19 | 3 255 | Navigation system |
| `shared/` | 19 | 3 169 | Composants partagés |
| `sections/` | 38 | 2 317 | Applications autonomes et fonctionnalités par section |
| `admin/` | 7 | 1 799 | Administration |
| `astra/` | 14 | 1 448 | Cadre et parties de BPM-Astra (archive) |
| `middleware/`, `projects/`, `tasks/`, `object-management/`, `home/`, racine | 22 | 5 246 | Interfaces de test du socle, point d’entrée |

Règles des fronts (`docs/ARCHITECTURE.md` § 9) : **l’API ne fait qu’ajouter** ; **l’archive n’est plus testée** (les
tests excluent `bpm/**/*.spec.ts` et `astra/*.spec.ts`, l’e2e ne lance plus `astra.e2e` ni `bpm-navigation.e2e`) ;
**chaque copie note son origine** (`origine: { interface: 'bpm-astra', commit: '4780bd1983d2' }` dans
`web/src/app/mon-projet-de-vie/mpv.application.ts`) ; **la connexion HTTP est partagée** (`platform/connexion/`).
Détail en partie 4.

## 1.10 Sept chaînes verticales de bout en bout

Les routes citées sont celles du contrat ; les mécanismes sont ceux du code.

### Chaîne 1 · Inscription et naissance du projet de vie

`POST /api/auth/register` (avec `requestKey`) → `users.register` → `om.command('register', …, { creation: true })` →
composition `initialUserBundle` : utilisateur, identifiants, projet racine, budget de vie, patrimoine (stock inconnu),
composition BPM, liaison de cycle, premier cycle, dans **une seule écriture** → au `COMMIT`, PostgreSQL vérifie les clés
étrangères et les uniques (un seul budget de vie, un seul patrimoine…) → lots relus pour le nouvel utilisateur. En mode
`required`, `POST /api/users` est refusé : la création passe par l’inscription (`api/src/http.mjs`).

### Chaîne 2 · Création d’un projet de la vie et de son enveloppe

`POST /api/bpm/life-projects` → `createLifeProject` → `core.buildProject` → extension `provisionProjectEnvelope` : ligne
`FN_envelopes` (`targetType = 'coreProject'`) et descente de `envelopeId` sur `MP_core_projects` → budget `standard`
enfant du budget de vie → montant de l’enveloppe (`allocateProjectBudget`, ou `PUT /api/financement/envelopes/:id`) sans
écriture dans le cycle → part d’une tâche (`setTaskShare`) qui met à jour `allocatedShareCents` et la jauge → au
`COMMIT`, relecture des lots `fnEnveloppes` et `fnVentilations`.

### Chaîne 3 · Saisie d’une dépense de tâche au-delà de sa part

1. L’écran peut demander un aperçu : `POST /api/bpm/operations/preview` → `DataManager.apercu` → la commande s’exécute sur
   un brouillon, la base calcule les lots de l’état simulé dans une écriture **annulée** (`ROLLBACK`) : rien n’est
   enregistré.
2. `POST /api/bpm/operations` → `createOperation` (`api/src/modules/budget/operations.mjs`) : contrôles de dates, garde
   `operationGuard` (période close, cycle en clôture), écriture de l’opération dans le brouillon.
3. La garde `settlementGuard` lit `fnReglements` sur le brouillon **modifié** : la passe s’arrête, la base écrit les
   changements, calcule **ce seul lot** dans la même transaction puis l’annule (`#apercuDe`), et la commande est
   **rejouée** avec ce lot, mêmes identifiants (`api/src/socle/data/rejeu-ids.mjs`).
4. Dépassement sans financement : refus `OVERRUN_AUTHORIZATION_REQUIRED` avec le montant ; rien n’est écrit. Avec
   `fund: true` : la part et le dépassement nécessaires sont accordés dans la même écriture (`FN_envelope_requests`,
   `FN_envelope_overruns`, liés en croisé).
5. Écriture : `sgbd.commit` insère les changements, **relit les 39 lots** du profil dans la même transaction (entrées
   communes figées par famille), valide, puis annonce le changement (SSE, `pg_notify`) ; les procédures qui ont
   recalculé enregistrent leur résultat en arrière-plan, groupées dans une transaction.

### Chaîne 4 · Ouverture de « Mon quotidien »

`GET /api/bpm/life-management` avec `x-interface: mon-projet-de-vie` → `within(userId, …, { screens: '/api/bpm/life-management' })`
→ préparation des lots déclarés pour cette adresse **s’ils ne sont pas déjà attachés à la vue** (§ 3.4) → pour une
procédure : empreinte des entrées (entrées communes calculées une fois par famille), résultat enregistré servi
(`reutilise`) ou calcul direct (`recalcule`) → `lifeManagement` assemble six volets, métriques, parcours et phrases → le
contrôleur `mpv-quotidien.controller.ts` alimente la page `mpv-quotidien.page.ts`, qui affiche sans calcul (les ponts
`mpvPonts` relisent la même réponse).

### Chaîne 5 · Clôture du cycle

`GET /api/bpm/closing` (lots `cloturePoints`, `cloture`, `clotureImpacts`) → l’utilisateur décide les points
(`POST /api/bpm/closing/decisions` : une ligne `CL_closing_decisions` par report) → `POST /api/bpm/closing/finalize` →
`finalizeClosing` refuse sous 100 % ou avec un contrôle bloquant en échec, puis écrit en une fois : clôture (chiffres
figés en colonnes, `sourceOperationIds` en `text[]`, cliché du bilan), `CL_closure_caps`, `CL_closure_projects`,
capitalisation du résultat signé, échéances reportées au premier jour de leur cycle, décisions passées en `applied`. Au
calcul suivant, `FUNC_CL_cloture_cadre` passe en `running` et les bilans relisent les tables figées.

### Chaîne 6 · Changement d’une formule dans Réglages

`PUT /api/admin/parameters/:key` → `setParameter` (`api/src/modules/administration/`) → la formule est validée,
traduite en SQL (`shared/calc/formula-sql.mjs`) et écrite dans `PARAM_formules` **dans la même transaction**. Les vues
dont les paramètres ont changé sont marquées périmées : au prochain accès, leurs lots sont relus. Chaque procédure qui
consomme cette formule voit son empreinte changer (la traduction SQL fait partie des entrées) et recalcule ; les autres
servent leur résultat enregistré.

### Chaîne 7 · Demande de part, dépassement, facturation, abandon

`POST /api/bpm/project-budgets/:id/requests/:taskId` (`requestTaskBudget`) → `POST /api/bpm/task-budget-requests/:id/decision`
(`decideTaskBudget`) : si le manque lu dans `fnVentilations` est positif, la demande passe en `awaiting-life` et crée la
demande de dépassement → `POST /api/bpm/overruns/:id/decision` (`decideProjectOverrun`, facturation datée par
`fundingPeriod`) → `POST /api/bpm/overruns/bill` → éventuellement `POST /api/bpm/project-budgets/:id/abandon`
(`abandonProject`, plan d’abandon lu dans `fnAbandon`). Les mêmes opérations existent en accès générique sous
`/api/financement/*`.

## 1.11 Gouvernance, tests et intégration continue

### La CI (`.github/workflows/ci.yml`) : quatre contrôles obligatoires sur `main`

| Job | Durée observée (PR #222) | Contenu |
|---|---:|---|
| **Mode de la PR** | ~7 s | `scripts/mode-pr.mjs` : une PR est **socle** ou **application**, jamais les deux (étiquette `transition-socle` pour l’exception) |
| **API** | ~19 min 43 s | PostgreSQL 16 ; **installation complète d’une base vide** (`base:installer`, `base:verifier`, `base:champs -- --verifier`) ; tests API avec couverture (≥ 96 % des lignes) ; `api:check` ; contrat ; contrôles `calculs`, `calculs-js`, `acces`, `procedures`, `vocabulaire`, `formats`, `couleurs`, `listes`, `noms`, `pilotage`, `seuils`, `textes`, `carte` ; audit et extraction des styles ; jeux d’essai (`seeds:check`) |
| **Site** | ~1 min 29 s | lint, tests Vitest avec plancher de couverture, build de production, artefact (site + manifeste) |
| **Interface** | ~7 min 26 s | site construit servi comme en production (`SOCLE_USE_MANIFEST=1`), Chromium : `e2e:auth` (5 étapes) puis `e2e:ci` (31 vérifications) |

`main` est protégée : les quatre contrôles sont exigés, la branche doit être à jour avec `main`, la règle vaut aussi pour
les administrateurs (mémoire `dossiers-de-travail`).

### Garde-fous qui ne peuvent que baisser

`controle:calculs-js` (calculs métier en JavaScript par famille : 1 au total, l’horizon de la météo), `controle:procedures`
(31 procédures repérées, 12 lectures sans procédure, 24 vues, aucune DDL dans `api/`), `controle:acces` (110 accès
directs, plafond 112), `controle:calculs` (0 chiffre calculé à l’écran), `controle:textes` (0 texte en dur, 110 phrases
coupées sur un plafond de 145), et les contrôles de présentation (formats, couleurs, listes, noms, seuils).

### Tests

- **API** : 99 fichiers `api/test/*.test.mjs` ; chacun ouvre une **base d’essai jetable** (un schéma `essai_…` dans
  `SOCLE_PG_URL_ESSAIS`) installée par les mêmes scripts (`base-de-donnees/installation/base-essai.mjs`). Les tests de
  schéma (`financement-schema`, `normalisation-jsonb`, `coeur-contraintes`, `garanties`) vérifient les clés étrangères,
  les uniques, les CHECK et le rechargement d’une ancienne base.
- **Site** : 172 fichiers de tests, dont 39 de l’archive exclus (`web/angular.json`) : **133 exécutés**.
- **Bout en bout** : `e2e/auth-required.e2e.mjs`, `e2e/navigation-system.e2e.mjs`, `e2e/mon-projet-de-vie.e2e.mjs`,
  `e2e/projets.e2e.mjs`, lancés par `scripts/e2e-ci.mjs` sur une base d’essai avec une API de recette.

### Dossiers de travail (mémoire Claude Code `dossiers-de-travail`)

| Dossier | Branche | Usage |
|---|---|---|
| `~/Developer/RJS_Forecast_Socle` | `main` | **Site réel** (`api/data/site.env` pointe sur `rjs_forecast`) : uniquement `git pull`, sauvegarde, mise à jour de la base, construction et relance. **Aucun test, e2e ni jeu d’essai** (incident du 28/11/2026 : base réelle remise à zéro). |
| `~/Developer/RJS_Forecast_Travail/<dossier>` | branche de la PR | Développement et tests, sans `site.env`, sur bases d’essai |
| `~/Developer/RJS_Forecast_Travail/app-<clé>` | `app/<clé>/travail` | Développement d’une application autonome (`npm run app -- <clé>` sur les ports 3510 / 4500) |

Chaque PR démarre par une branche neuve depuis `origin/main`.

---

# Partie 2 · Axe 1 — Les calculs en base et l’installation rejouée

## 2.1 Ce qui a été fait (PR #180 à #222, 16 → 19 décembre 2026)

Quatre vagues, toutes en mode socle, une PR par famille :

| Vague | PR | Résultat |
|---|---|---|
| Revue du modèle | #180 → #185 | Lectures nommées (`socle.lecture`, seul standard d’accès aux données calculées), règles en SQL, index, garanties CHECK, vrais types, fin de `data_obsolete` |
| Traitements en base | #186 → #189 | Filtres standard, échéancier et cycles en SQL, **mécanisme commun des procédures** |
| Domaine technique | #190 | Tables `PARAM_` |
| PostgreSQL seul | #191 | Moteur SQLite retiré (ancienne base archivée) |
| Calculs relus en base | #192 | Plus de jumeaux JavaScript : lots relus avant le `COMMIT`, aperçus par écriture annulée |
| **Installation à part** | #193 | Dossier `base-de-donnees/` ; le site ne fait **aucune DDL** ; noms par sorte puis section |
| Garde-fou | #194 | `controle:calculs-js` |
| Réglages | #195 | Formules traduites en SQL (`FUNC_formule_appliquee`, environ 250 fois plus rapide qu’un appel par ligne), réglages typés lus en base |
| Familles | #197 → #207 | Financement, budget (`11`), bilans (`12`), clôture (`13`), patrimoine, BPM 7a → 7f (`14` à `18`) |
| Cache et présentations | #208 → #215 | Mémoïsation des entrées par famille, relecture ciblée sur brouillon, `base:preparer`, `base:nettoyer` ; cadre commun, séparation connexion / présentation, connecteur partagé |
| **Zone Financement `FN_`** | #216 → #220 | 4 tables, `10-financement-fn.sql`, `PROC_FN_lot`, module `financement`, 15 routes ; retrait des anciennes tables (`MP_project_overruns`, `MP_task_budget_requests`) et de 12 colonnes de `MB_budgets` |
| **Zéro JSONB métier** | #221 | 4 tables normalisées, colonnes typées, `text[]`, 15 colonnes mortes retirées |
| **Cœur verrouillé** | #222 | 38 clés étrangères composites, 16 uniques métier, 56 CHECK, index partiels |

Pour chaque PR : repérer les calculs avec le garde-fou ; écrire la `FUNC_<SEC>_…` (le calcul, une requête) et sa
`PROC_<SEC>_…` ; l’ajouter au lot de la section et déclarer la lecture ; faire lire le résultat au JavaScript et abaisser
le plafond ; **relevés** sur une copie de la base réelle, valeur par valeur — **0 écart à chaque PR** — puis
`EXPLAIN ANALYZE` ; non-régression, fusion, mise à jour du Mac. Pour les PR #221 et #222, la copie a été rechargée par
les nouveaux scripts et comparée sur 14 vues et fonctions pour les 18 profils réels : 0 écart.

| Famille | Calculs JS sur les données le 17/12 | Aujourd’hui |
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
évènements déjà filtrés par le calendrier ; 94 fonctions pures (dates, conversions, arrondis, totaux de listes déjà
renvoyées par la base) ; 74 fonctions techniques (validation, formats, routes) ; 14 fonctions du calendrier.

## 2.2 Ce que la bascule a apporté

1. **Une seule vérité pour toutes les interfaces.** BPM-Astra, Mon projet de vie, les variables des métriques, les gardes
   des commandes et les tests lisent les mêmes lignes, calculées par les mêmes fonctions. Le dépensé d’un bilan, d’un
   poste et de la page projet de vie vient des mêmes `FUNC_MB_lignes_reglees` et `VIEW_MP_imputations` : il ne peut plus
   diverger d’un écran à l’autre.
2. **Des formules réglables exécutées dans le SQL.** Une procédure insère la traduction SQL de la formule en vigueur
   (`outils."FUNC_formule_appliquee"`, `outils."FUNC_formule_arrondie"`) dans sa requête et l’exécute une fois sur
   toutes ses lignes (`EXECUTE format(…)`). Changer une formule dans Réglages change le calcul en base, sans livraison.
   Un test de concordance compare JavaScript et SQL sur toutes les formules (`api/test/formules-en-base.test.mjs`).
3. **Des gardes qui voient l’état après écriture, sans le valider.** Une commande qui lit un chiffre sur son brouillon
   modifié obtient le chiffre calculé par la base pour cet état, par une écriture annulée (§ 3.4). Aucun simulateur
   JavaScript ne duplique la logique.
4. **Des types forcés à la source.** 70 contrôles de type ont disparu : le pilote ne laisse passer que des entiers exacts,
   des décimaux arrondis par la base, du texte, des listes de textes, des booléens, des jours et des horodatages
   (`typedRows`, `api/src/socle/data/engines/pg-screens.mjs`), et refuse une clé absente ou dupliquée.
5. **Un SQL qui ne déballe plus de JSON** (PR #221). Avant, huit fichiers SQL dépliaient à chaque calcul les plafonds,
   les objectifs, le plan de clôture, les reports et les projets du bilan (`jsonb_each_text`, `jsonb_array_elements`).
   Aujourd’hui, tout passe par des colonnes typées et des jointures indexées. Le plan d’exécution est lisible et les
   statistiques de PostgreSQL s’appliquent.
6. **Une intégrité tenue par la base elle-même** (PR #222). Aucun chemin (API, script, rechargement) ne peut créer un
   lien vers un objet absent ou d’un autre utilisateur, deux clôtures pour une période, deux budgets de vie, un montant
   négatif interdit. Ce que le code contrôlait seul, PostgreSQL le garantit aussi.
7. **Des calculs vérifiables hors du site.** Chaque procédure s’appelle depuis DBeaver
   (`CALL "PROC_CL_periodes"('usr_…', current_date, 'total', NULL, NULL, NULL); FETCH ALL …`) ; ses entrées, son résultat
   et ses lancements sont dans des tables.
8. **Une performance pilotable avec les outils de PostgreSQL.** Exemple : `FUNC_MB_sommes_periodes` porte `SET jit = off`
   parce que l’estimation par défaut de l’échéancier déclenchait la compilation JIT (environ 100 ms de compilation pour
   10 ms de calcul, relevé cité dans `11-budget.sql`).
9. **Un socle prêt pour plusieurs instances.** Les résultats enregistrés en base sont partagés par toutes les instances
   de l’API et survivent aux redémarrages (§ 3.5).

## 2.3 Ce que la bascule coûte (à garder en tête)

| Coût | Constat | Parade en place |
|---|---|---|
| SQL dynamique | Les procédures assemblent leur requête avec `format()` et des traductions de formules | Traductions produites par un compilateur à liste blanche (`shared/calc/formula-sql.mjs`), jamais de texte saisi brut ; longueur et profondeur des formules bornées |
| Volume SQL | 6 256 lignes, fonctions de plusieurs centaines de lignes (`12-bilans.sql` : 1 030, `10-financement-fn.sql` : 834) | Un bloc de commentaire fonctionnel au-dessus de chaque requête (`CLAUDE.md`), relevés à chaque PR |
| Calcul en double sur un résultat absent | En mode `total`, un résultat périmé est calculé pour l’écran, puis recalculé en mode `enregistrer` en arrière-plan | Accepté (l’écran n’attend pas l’enregistrement) |
| Lectures à chaque écriture | Une commande relit les 39 lots de son profil avant le `COMMIT` | Entrées communes figées par famille, cache par empreinte (§ 3.5) |
| Mise à jour avec arrêt | `base:mettre-a-jour` demande que le site soit arrêté (quelques secondes pour 24 Mo) | Sauvegarde préalable, ancienne base gardée |
| Dépendance forte à PostgreSQL | Les règles vivent en PL/pgSQL | Choix assumé (« PostgreSQL est le seul moteur », `CLAUDE.md`) |

## 2.4 L’installation : une base neuve, en une transaction

L’installateur (`base-de-donnees/installation/installer.mjs`) refuse une base non vide et fait tout en **une seule
transaction** (tout ou rien) :

1. les tables techniques `PARAM_` (`base-de-donnees/schema/tables-de-base.mjs`) ;
2. une table par collection (`base-de-donnees/schema/declarations.mjs`), avec ses colonnes typées, ses index (partiels
   `WHERE champ IS NOT NULL` pour les liens rarement remplis), une contrainte `UNIQUE (user_id, id)` sur les 15 tables
   parentes de clés étrangères, les 16 index uniques métier (dont un en contrainte `DEFERRABLE` sur `CL_cycles`), son
   inscription dans `PARAM_tables` et `PARAM_colonnes`, et un commentaire par colonne qui donne le nom du champ métier ;
3. **(mise à jour seulement)** le rechargement des données de l’ancienne base (`base-de-donnees/installation/recharger.mjs`) ;
4. les **94 garanties** : 56 CHECK et 38 clés étrangères `DEFERRABLE INITIALLY DEFERRED`, posées `NOT VALID` puis
   validées sur les données présentes ;
5. les objets SQL, dans l’ordre de la liste `FICHIERS` (`00-filtres` … `18-reglements-cycles`, puis
   `04-application-projets` si les tables de l’application existent), sous un verrou consultatif car le schéma `outils`
   est commun ; l’autovacuum renforcé des tables de cache ; le catalogue des objets (`PARAM_objets_sql`) et des lectures
   nommées (`PARAM_lectures`, lu dans `03-lectures.sql`) ;
6. la **version de l’installation** : empreinte SHA-256 de tous les fichiers `.sql` et `.mjs` de
   `base-de-donnees/{objets,schema,installation}` (`base-de-donnees/installation/version.mjs`), écrite dans `PARAM_store`
   (clé `@installation`) et dans `outils."FUNC_version_code"()`.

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
   - une colonne qui disparaît et porte une valeur **arrête tout**, sauf si elle est explicitement migrée (listes
     `COLONNES_MIGREES_FN` pour le financement, `COLONNES_NORMALISEES_JSONB` pour la PR #221) ;
   - migrations intégrées et rejouables : peuplement de `FN_*` depuis une base antérieure au Jalon F1 ou de transition
     F1–F4 ; dépliage des anciens JSONB vers `MB_budget_caps`, `CL_closure_caps`, `CL_closure_projects`,
     `CL_closing_decisions`, les colonnes typées et les `text[]`. Sur une base déjà à jour, ces migrations ne font rien ;
   - chaque table est comparée après la copie (nombre de lignes et empreinte md5 de toutes les valeurs, avec conversion
     `jsonb` → `text[]` quand le type a changé) ;
   - les compteurs repartent après la plus grande valeur reprise ;
   - ne sont pas repris : les catalogues de l’installateur, `PARAM_empreintes`, `PARAM_lancements`, `PARAM_limites`,
     `PARAM_formules`, `PARAM_reglages` et toutes les tables `<SEC>_ent_*` / `<SEC>_res_*` (les résultats se recalculent) ;
   - une table de l’ancienne base qu’aucune collection ne déclare est signalée et reste dans l’ancienne base ;
4. vérifie la base neuve (`verifier`), puis échange les noms : la neuve prend le nom, l’ancienne est **gardée** sous
   `<base>_avant_<AAAAMMJJ_HHMM>` (20 bases gardées sur le Mac au 19/12/2026 ; rien n’est supprimé sans ta demande).
   `--sans-bascule` s’arrête avant l’échange.

`npm run base:verifier` rend aujourd’hui : `aJour: true`, 0 table manquante, 844 colonnes, 242 objets SQL, 39 lectures,
94 garanties dont 0 non validée, 0 lien cassé, plus un bloc `cache` (`empreintes`, `lancements`, `tuplesMorts`,
`tailleOctets`). Il ne lance aucune procédure. `npm run base:preparer` préchauffe les quatre lots
(`PROC_{CL,FN,MB,MP}_lot`) en `REPEATABLE READ` : 18 profils, 486 empreintes, environ 1,26 s. `npm run base:nettoyer`
purge le journal et les caches orphelins (`outils."PROC_nettoyer_cache"`).

## 2.6 Où l’installation est rejouée

```mermaid
flowchart LR
  SRC["base-de-donnees/<br/>objets · schema · installation"]
  CI["CI, job API<br/>base vide : base:installer + base:verifier"]
  ESSAI["Chaque test API, jeu d'essai et e2e<br/>schéma essai_… installé par base-essai.mjs"]
  REP["Avant la PR, si le schéma ou le SQL change<br/>copie de rjs_forecast rechargée et comparée"]
  MAC["Mac de Roosevelt après fusion<br/>base:mettre-a-jour : sauvegarde, base neuve, rechargement, échange"]
  SITE["Site au démarrage<br/>refuse une version différente"]
  SRC --> CI
  SRC --> ESSAI
  SRC --> REP
  SRC --> MAC
  SRC --> SITE
```

Ce que cela prouve : à chaque PR, les scripts reconstruisent une base complète à partir de rien, et toute l’application
(tests API, jeux d’essai, parcours de bout en bout) tourne sur des bases installées par ces mêmes scripts. Les tests de
schéma rechargent en plus une base ancienne fabriquée (avant F1, F4, avant la PR #221) et vérifient l’absence de perte.
Au Mac, le rechargement prouve que les **données réelles** respectent la nouvelle version.

L’angle mort relevé en v3.0 (le rechargement des données réelles n’était exercé qu’à la mise à jour du Mac) est couvert
depuis les PR #216 : chaque PR qui touche une table ou le SQL est **répétée sur une copie de `rjs_forecast`** avant
ouverture (Partie 6, étape 5).

## 2.7 Verdict sur l’axe 1

La bascule est un succès net : 113 calculs JavaScript ramenés à 1, sans un seul écart mesuré, avec des formules qui
restent réglables. Les PR #221 et #222 l’ont prolongée jusqu’au bout : le SQL ne lit plus que des colonnes typées, et la
base garantit elle-même ses liens et ses invariants. Le modèle « réinstaller puis recharger » reste la bonne réponse à la
taille du projet (24 Mo, quelques secondes) : pas de scripts de montée de version à maintenir, une installation prouvée à
chaque PR, un retour arrière immédiat, et des migrations de données écrites une fois dans `recharger.mjs` et rejouables.

---

# Partie 3 · Axe 2 — Les couches autour de la base et les procédures à empreinte

## 3.1 La base réplique les sections ; les interfaces les mélangent

La base est rangée **par section propriétaire** (préfixes `MP_`, `MB_`, `MQ_`, `CL_`, `PT_`, la zone `FN_`, plus `SY_`,
`REG_`, `PARAM_`, `AA_`), pas par écran. Un écran comme « Mon quotidien » mélange les cinq sections et le financement ;
s’il fallait un schéma par écran, chaque nouvelle interface imposerait une migration. Ici le cœur reste fixe : seules les
procédures de lecture et les présentations s’adaptent.

Les procédures suivent la même règle de propriété : elles portent le préfixe de la section qui possède le résultat
(`PROC_CL_vie_*` pour la page projet de vie, qui est un objet du cycle ; `PROC_MB_postes` pour les postes du budget ;
`PROC_FN_*` pour le financement ; `PROC_MP_vie_*` pour la synthèse des projets), même quand elles lisent les tables de
plusieurs sections.

La zone `FN_` illustre la règle « réserver une zone à une technologie » : elle ne connaît ni projets ni tâches ; elle sait
à quel type d’objet chaque enveloppe est attribuée (`targetType`), et c’est le code au-dessus (extension
`financementTargets`) qui va chercher l’objet. Un autre type d’objet éligible (un objectif patrimonial, un budget…)
pourra recevoir une enveloppe sans changer la zone.

## 3.2 Les couches au-dessus du cœur

```mermaid
flowchart BT
  D[("Base : tables par section et zone FN_<br/>94 garanties · procédures à empreinte · lectures nommées")]
  E["sgbd.mjs · pg-payload.mjs · pg-screens.mjs<br/>seul accès au pilote PostgreSQL"]
  DM["DataManager : partitions, vues immuables,<br/>lots attachés, brouillons, relectures"]
  OM["Object Management : commandes"]
  L["socle.lecture(state, nom) : lots calculés par la base"]
  C["N1 core"]
  MT["N2 transverses et technique<br/>financement · cycle · calendar · navigation · applications"]
  MM["N2 métier<br/>budget · patrimoine"]
  B["N3 BPM"]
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

- **Écriture** : uniquement par `om.command` (contrôle `controle:procedures` : aucune DDL dans `api/` ; contrôle
  `controle:acces` : aucun parcours direct de l’état au-delà du plafond).
- **Lecture d’un chiffre calculé** : uniquement par `socle.lecture(state, nom)` (`.get(clé)`, `.par(champ, valeur)`,
  `.toutes()`). Un lot absent est une erreur (`LOTS_ABSENTS`) : il n’existe aucun calcul de secours.
- **Déclaration** : chaque lecture est déclarée une fois par le module qui en possède les règles
  (`{ nom, cle, pages }`, dans le `lectures.mjs` du module) ; son SQL est dans `03-lectures.sql` sous l’en-tête
  `-- lecture <nom>`. Répartition : `bpm` 24, `budget` 7, `financement` 4 (`fnEnveloppes`, `fnVentilations`,
  `fnAbandon`, `fnReglements`), `core` 2, `patrimoine` 2.

## 3.3 Anatomie d’une procédure à empreinte

Pour chaque traitement (27 aujourd’hui) :

| Objet | Rôle |
|---|---|
| `FUNC_<SEC>_<traitement>(profil, jour)` | Le calcul, en une requête ; mêmes colonnes que la table de résultats |
| `FUNC_<SEC>_<traitement>_entrees(profil)` | Tout ce dont le calcul dépend, une ligne par objet lu (`sorte`, `id`, `valeurs`), dans un ordre fixe, y compris la traduction SQL des formules consommées et les réglages lus |
| `FUNC_<SEC>_<famille>_entrees_communes(profil)` | Entrées partagées par plusieurs procédures d’une famille ; appelée par `outils."FUNC_entrees_famille"`, qui la calcule **une fois par transaction** et la garde en mémoire (PR #208) |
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

**Mémoïsation par famille** : `outils."FUNC_figer_entrees"()` pose un jeton pour la transaction ;
`outils."FUNC_entrees_famille"(famille, profil)` calcule l’agrégat des entrées communes au premier appel et le garde
dans une variable de session isolée par schéma, profil et jeton. Les procédures suivantes de la même famille le relisent.

**Traces** : `PARAM_empreintes` (empreinte des dernières entrées et du résultat enregistré, par procédure et profil) et
`PARAM_lancements` (chaque lancement `total` et `enregistrer`, avec empreinte, issue, durée et lignes).
`sgbd.poolStats()` expose également le compteur `enArrierePlan`.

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
    SD->>PG: BEGIN REPEATABLE READ READ ONLY + FUNC_figer_entrees()
    loop chaque lecture manquante
      PG->>PG: CALL PROC_… 'total' (entrées communes une fois par famille, puis reutilise ou recalcule) ou SELECT
    end
    PG-->>SD: lots typés, attachés à la vue
    PG-)PG: après la réponse : 'enregistrer' groupé pour les recalculs, puis PROC_journaliser
  end
  DM->>H: handler lit socle.lecture(state, nom)
```

### Écriture (commande)

1. La vue de l’utilisateur reçoit **tous ses lots** s’ils ne sont pas déjà attachés (39 lectures).
2. La commande s’exécute sur un brouillon. Tant qu’il n’est pas modifié, ses lectures prennent les lots de la vue.
3. Une lecture faite sur le brouillon **modifié** arrête la passe : la base écrit les changements, relit **le seul lot
   demandé** dans la même transaction puis l’**annule** (`#apercuDe`, `commit(…, { apercu: true, noms: [nom] })`) ; la
   commande est rejouée avec ce lot et les mêmes identifiants. Au plus 24 relectures par commande.
4. Écriture : `sgbd.commit` insère, **relit les 39 lots** des profils écrits dans la transaction (avec
   `outils."FUNC_figer_entrees"()`), valide ; PostgreSQL vérifie au même moment les clés étrangères et les uniques
   différés ; les lots relus sont attachés à la nouvelle vue, puis les procédures recalculées d’un même profil sont
   enregistrées dans **une seule transaction `REPEATABLE READ`** en arrière-plan (dédupliquées par
   `(userId, day, procedure, empreinte)`).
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

Méthode : le 19/12/2026 sur `rjs_forecast`, 5 transactions `BEGIN TRANSACTION READ ONLY` qui posent
`outils."FUNC_figer_entrees"()` puis appellent les 27 procédures dans leur ordre réel, chacune lue jusqu’au bout, puis
`ROLLBACK` : aucune écriture. Médiane des 5 passes, aller-retour local (0,08 ms) retiré. Colonnes : appel complet à chaud
dans la transaction (empreinte + lecture du résultat), lecture seule de la table de résultats, calcul pur
(`FUNC_…`, coût d’un appel sans cache). Deux profils réels, tous deux avec résultats enregistrés (`reutilise` sur
27/27) : **Roosevelt** (170 lignes de résultats) et **Camille Martin** (39 opérations, 21 tâches, 2 clôtures, 296 lignes).
Script : annexe D.

| Procédure | Chaud (ms) | Lecture `res` | Calcul pur | Gain | Chaud, Camille | Calcul pur, Camille | Lignes (R / C) |
|---|---:|---:|---:|---:|---:|---:|---:|
| `PROC_CL_bilans_totaux` | 0,04 | 0,03 | 8,02 | ×200 | 0,00 | 9,11 | 1 / 1 |
| `PROC_CL_bilans` (1re de sa famille) | 0,86 | 0,04 | 7,01 | ×8 | 0,63 | 8,00 | 1 / 3 |
| `PROC_CL_cloture_impacts` | 0,04 | 0,07 | 5,82 | ×146 | 0,00 | 5,56 | 6 / 6 |
| `PROC_MP_vie_synthese` | 0,06 | 0,08 | 5,49 | ×92 | 0,00 | 5,04 | 1 / 1 |
| `PROC_FN_ventilations` | 0,11 | 0,06 | 3,43 | ×31 | 0,07 | 4,43 | 5 / 19 |
| `PROC_CL_vie_projets` | 1,11 | 0,06 | 3,32 | ×3 | 0,89 | 3,93 | 1 / 1 |
| `PROC_CL_cloture_points` | 0,15 | 0,09 | 3,25 | ×22 | 0,00 | 3,20 | 15 / 0 |
| `PROC_CL_vie_natures` | 0,08 | 0,09 | 2,94 | ×37 | 0,06 | 3,20 | 15 / 28 |
| `PROC_MB_sommes_periodes` (1re) | 0,56 | 0,06 | 2,66 | ×5 | 0,59 | 1,85 | 78 / 126 |
| `PROC_FN_reglements` | 0,05 | 0,03 | 2,55 | ×51 | 0,00 | 3,02 | 0 / 0 |
| `PROC_MB_postes_totaux` | 0,03 | 0,08 | 2,28 | ×76 | 0,01 | 2,76 | 2 / 5 |
| `PROC_CL_bilans_registre` | 0,02 | 0,00 | 2,16 | ×108 | 0,00 | 2,18 | 1 / 0 |
| `PROC_MB_postes` (1re) | 0,99 | 0,04 | 2,14 | ×2 | 0,75 | 2,67 | 20 / 40 |
| `PROC_CL_bilans_postes` | 0,06 | 0,01 | 2,04 | ×34 | 0,00 | 2,52 | 5 / 8 |
| `PROC_FN_abandon` | 0,05 | 0,04 | 1,94 | ×39 | 0,00 | 2,38 | 0 / 0 |
| `PROC_FN_enveloppes` | 0,09 | 0,04 | 1,86 | ×21 | 0,04 | 2,28 | 1 / 12 |
| `PROC_CL_cloture` (1re) | 0,76 | 0,03 | 1,83 | ×2 | 0,49 | 1,95 | 1 / 1 |
| `PROC_CL_bilans_projets` | 0,05 | 0,01 | 1,49 | ×30 | 0,00 | 1,58 | 1 / 0 |
| `PROC_CL_vie_a_traiter` (1re) | 0,52 | 0,05 | 1,44 | ×3 | 0,35 | 1,38 | 1 / 1 |
| `PROC_CL_vie_cycle` | 0,05 | 0,06 | 1,36 | ×27 | 0,00 | 1,36 | 2 / 5 |
| `PROC_MB_perspectives` | 0,01 | 0,03 | 1,08 | ×108 | 0,00 | 1,11 | 1 / 1 |
| `PROC_MP_vie_financement` (1re) | 0,45 | 0,02 | 0,75 | ×2 | 0,32 | 0,82 | 4 / 15 |
| `PROC_CL_vie_resultats` | 0,73 | 0,03 | 0,66 | ×1 | 0,55 | 0,67 | 2 / 3 |
| `PROC_MP_reglements_cycles` | 0,48 | 0,01 | 0,65 | ×1 | 0,04 | 0,72 | 0 / 0 |
| `PROC_MB_impact` (1re) | 1,06 | 0,03 | 0,51 | ×0,5 | 0,71 | 0,52 | 4 / 15 |
| `PROC_MB_progression_excedent` | 0,01 | 0,00 | 0,35 | ×35 | 0,00 | 0,37 | 0 / 0 |
| `PROC_CL_periodes` | 0,13 | 0,04 | 0,17 | ×1 | 0,00 | 0,13 | 2 / 5 |
| **Total (27)** | **8,55** | **1,13** | **67,20** | **×7,9** | **5,50** | **72,74** | **170 / 296** |

Temps mur de la transaction complète (81 allers-retours compris) : 15,35 ms pour Roosevelt, 12,07 ms pour Camille.

Ce qu’on en retient :

1. **Le cache divise par 7,9 (Roosevelt) à 13,2 (Camille) le coût des 27 procédures** d’un profil. En v3.0, le gain était
   de ×5,5 (13,25 ms à chaud) : la mémoïsation par famille (PR #208) et la fin du dépliage JSON (PR #221) ont retiré
   35 à 58 % du coût à chaud restant.
2. **Le coût à chaud est porté par la première procédure de chaque famille** (0,5 à 1,1 ms : elle calcule les entrées
   communes) ; les suivantes coûtent 0,01 à 0,1 ms. Mesurée seule, sans jeton, l’empreinte des 27 procédures coûte
   21,7 ms (relevé `bench-procedures.mjs`) : la mémoïsation en économise près des deux tiers.
3. Trois procédures restent plus chères à chaud qu’en calcul pur (`PROC_MB_impact`, `PROC_CL_vie_resultats`,
   `PROC_MP_reglements_cycles`) : leur calcul est déjà sous la milliseconde ; l’écart est sans effet pratique.
4. **Mesure faite sur une petite base** (24 Mo, 18 profils) : les valeurs absolues sont faibles, l’ordre de grandeur des
   rapports est ce qui compte. Le calcul pur croît avec l’historique ; la lecture d’un résultat enregistré reste sous
   0,1 ms.

## 3.7 Quand le cache sert vraiment : la matrice des dépendances

Tables lues par la fonction d’entrées de chaque procédure (calcul automatique au commit `296a000`, en suivant les entrées
communes de famille, annexe D) :

| Famille | Procédures | Tables lues (en plus des formules et réglages) |
|---|---|---|
| Bilans | `PROC_CL_bilans`, `_projets`, `_postes`, `_totaux`, `_registre` | `CL_bpm_compositions`, `CL_closure_caps`, `CL_closure_projects`, `CL_closures`, `CL_cycle_links`, `FN_envelopes`, `FN_envelope_overruns`, `FN_envelope_requests`, `MB_budget_caps`, `MB_budgets`, `MB_cost_centers`, `MB_recurrences`, `MP_core_projects`, `MP_tasks`, `MQ_operations`, `SY_users` (16 formules) |
| Clôture | `PROC_CL_cloture`, `_points`, `_impacts` | `CL_bpm_compositions`, `CL_closing_decisions`, `CL_closures`, `CL_cycle_links`, `FN_envelopes`, `FN_envelope_overruns`, `FN_envelope_requests`, `MB_budgets`, `MB_cost_centers`, `MB_recurrences`, `MP_core_projects`, `MQ_operations` (4 formules) |
| Projet de vie | `PROC_CL_vie_cycle`, `_natures`, `_a_traiter` | compositions, clôtures, liaisons, `FN_envelopes`, `MB_budget_caps`, budgets, postes, récurrences, projets, opérations, utilisateurs (2 formules) |
| | `PROC_CL_vie_resultats` | compositions, clôtures, liaisons, `CL_cycles`, `FN_envelopes`, budgets, récurrences, projets, `MP_tasks`, opérations (9 formules) ; réglage `seuil.epargne.atteinte` |
| | `PROC_CL_vie_projets` | projet de vie + zone `FN_` complète + `VIEW_MP_imputations` (19 formules) ; réglage `seuil.horizon.engage` |
| Financement (`FN_`) | `PROC_FN_enveloppes`, `_ventilations`, `_abandon`, `_reglements` | `FN_envelopes`, `FN_envelope_overruns`, `FN_envelope_requests`, `FN_envelope_returns`, `MB_budgets`, `MB_recurrences`, `MP_core_projects`, `MP_tasks`, `MQ_operations` (16 formules) ; réglage `seuil.horizon.engage` |
| Projets financés | `PROC_MP_vie_synthese`, `_financement` | entrées du financement + entrées des sommes + compositions + imputations (30 formules) |
| Sommes | `PROC_MB_sommes_periodes`, `_progression_excedent` | `CL_closures`, `CL_cycle_links`, `CL_cycles`, `FN_envelopes`, budgets, récurrences, projets, tâches, opérations (7 formules) |
| Postes | `PROC_MB_postes`, `_totaux` | compositions, `CL_closure_caps`, clôtures, liaisons, cycles, `MB_budget_caps`, budgets, postes, récurrences, opérations, utilisateurs, imputations (8 formules) |
| Perspectives | `PROC_MB_impact`, `PROC_MB_perspectives` | postes + `PT_life_goals` (6 formules) |
| Seules | `PROC_CL_periodes` (liaisons, cycles) ; `PROC_MP_reglements_cycles` (compositions, cycles, clôtures, imputations) | |

`MQ_operations` entre dans 25 procédures sur 27. Mais les fonctions d’entrées ne lisent que les **lignes utiles** : par
exemple, les entrées du financement ne lisent que les mouvements des budgets de projet. Une dépense du budget de vie ne
change donc pas l’empreinte des quatre procédures `PROC_FN_*`, ni celle de `PROC_CL_periodes`.

| Situation | Premier étage (lots en mémoire) | Second étage (empreinte) |
|---|---|---|
| GET sur une révision déjà lue le même jour | sert tout, 0 requête | — |
| Redémarrage, autre instance, partition évincée | vide | `reutilise` pour tout ce qui n’a pas changé (×7,9 à ×13,2) |
| Réglage modifié | vue périmée | seules les procédures qui consomment ce réglage ou cette formule recalculent |
| Écriture d’une opération du budget de vie | relu dans la transaction d’écriture | la plupart des familles recalculent ; financement et périodes réutilisent |
| Changement de jour | vide | **tout recalcule** (le jour fait partie de l’empreinte) ; `base:preparer` peut préchauffer |
| Nouvelle version du code SQL | — | tout recalcule |

## 3.8 Intégrité et performance : les mesures de la PR #222

Ajouter 27 clés étrangères, 8 uniques et 15 CHECK au cœur pouvait ralentir les écritures. Quatre choix l’ont évité
(`base-de-donnees/schema/declarations.mjs`, `base-de-donnees/installation/installer.mjs`) :

1. **Pas de contrainte `UNIQUE (user_id, id)` inutile** : elle n’est posée que sur les 15 tables réellement parentes
   d’une clé étrangère. Les tables feuilles très écrites (`MQ_operations`, `PT_life_goals`, `CL_cycles`, les tables
   figées de clôture) n’en ont pas.
2. **Quatre index supprimés** car redondants (`MP_core_projects_envelopeId`, `MB_budgets_coreProjectId`,
   `CL_cycles_cycleLinkId`, `CL_closures_cycleLinkId`) : le début de leur index unique métier sert déjà les jointures.
3. **Index partiels `WHERE champ IS NOT NULL`** sur les liens rarement remplis (`MQ_operations.taskId`, `recurrenceId`,
   `costCenterId`, `categoryId` ; `MB_recurrences.taskId`, `costCenterId`, `categoryId` ; `MB_budgets.parentBudgetId` ;
   `MB_cost_centers.budgetId` ; `FN_envelope_overruns.requestId` ; `FN_envelope_requests.overrunId`) : une ligne sans
   lien n’écrit rien dans l’index.
4. **CHECK sans lecture** (calcul sur la ligne seule) et clés étrangères `DEFERRABLE`, vérifiées une fois au `COMMIT`.

Mesures sur une copie jetable de `rjs_forecast` (18 profils), avant et après la PR #222 :

| Indicateur | Avant | Après | Évolution |
|---|---:|---:|---:|
| Garanties validées (CHECK + clés étrangères) | 41 + 11 | **56 + 38** | 0 non validée, 0 orphelin |
| Index de `MQ_operations` | 7 (112 Ko) | **7 (104 Ko)** | aucun index ajouté |
| Taille de tous les index | 4 960 Ko | **3 200 Ko** | **−35,5 %** |
| Préparation des 4 lots (18 profils) | 271,5 ms | 273,7 ms | +0,8 % (neutre) |
| `FUNC_CL_bilans` / `FUNC_MB_postes` (profil le plus chargé) | 7,59 / 2,45 ms | 7,64 / 2,55 ms | neutre |
| 500 insertions dans `MQ_operations`, 1 transaction | 4,87 ms | **4,49 ms** | −7,8 % |
| 500 mises à jour d’un montant | 5,20 ms | **3,68 ms** | −29 % |
| 500 mises à jour d’un lien (`budgetId`) | 5,99 ms | **2,96 ms** | −51 % |
| 1 insertion + `COMMIT` (moyenne de 50) | 0,26 ms | **0,25 ms** | −3,8 % |
| CI GitHub (API / Interface) | 21 min 11 s / 8 min 41 s | 19 min 43 s / 7 min 26 s | −88 s / −75 s |

Les index partiels ont supprimé jusqu’à quatre écritures d’index par opération courante, ce qui compense largement les
vérifications ajoutées : **la base est plus sûre et écrit plus vite**.

## 3.9 Verdict et règles pour les évolutions

Le mécanisme est **juste** (l’empreinte inclut code, jour, données, formules et réglages : un résultat périmé ne peut pas
être servi ; l’enregistrement en `REPEATABLE READ` garantit que l’empreinte et le résultat viennent du même état),
**efficace** (×7,9 à ×13,2 mesuré, plus le premier étage qui supprime la plupart des lectures), **observable** et
**vérifiable hors du site**. Je le suivrai pour toute évolution :

1. Tout calcul sur les données est une procédure de section au mécanisme commun ; une fonction ne sert que de complément
   (`docs/PROCEDURES.md`, `CLAUDE.md`).
2. Une procédure par fonctionnalité de page, ajoutée au lot de sa section (`PROC_CL_lot`, `PROC_FN_lot`, `PROC_MB_lot`,
   `PROC_MP_lot`).
3. La fonction d’entrées lit **tout** ce dont le calcul dépend (y compris `outils."FUNC_formule_sql"(clé)` pour chaque
   formule et chaque réglage lu), **et rien d’autre** : seulement les lignes et colonnes utiles, dans un ordre fixe.
4. Entrées partagées : une fonction `…_entrees_communes` au nom distinct, appelée par `outils."FUNC_entrees_famille"`.
5. Lecture déclarée dans le module avec des `pages` précises.
6. Aucune écriture hors du mode `enregistrer`. Les déclencheurs sont permis par la convention de noms
   (`TRIG_PRE_`, `TRIG_AFT_`, `TRIG_UPD_`) mais il n’y en a aucun : le mécanisme d’empreinte rend inutile l’invalidation
   par déclencheur ; en ajouter un demande une raison écrite.
7. **Aucun JSONB métier lu par le SQL** : une donnée qu’un calcul doit lire est une colonne typée, un `text[]` ou une table
   dédiée reliée par clé étrangère composite.
8. **Toute nouvelle table** suit la discipline de la PR #222 : clé étrangère composite `DEFERRABLE` pour chaque lien,
   `UNIQUE (user_id, id)` seulement si la table est parente, index unique métier qui sert aussi de jointure, index partiel
   pour un lien rarement rempli, CHECK pour les listes fermées et les montants.
9. SQL : jamais `SELECT *`, paramètres typés (`$2::date`), filtres de `00-filtres.sql`, `LEFT JOIN` seulement pour garder
   des lignes, un commentaire fonctionnel au-dessus de chaque requête, vrais types.
10. Relevés sur la copie (lignes, valeurs avant/après, `EXPLAIN ANALYZE`, et mesures d’écriture si des index ou
    contraintes changent) joints à la PR.

---

# Partie 4 · Axe 3 — Les liens entre couches, en partant du haut

## 4.1 Ce qu’est `bpm/` côté site : une copie souveraine par interface, une connexion partagée

`bpm/` regroupe **les écrans de base et la logique d’écran**. Il est **volontairement copié par interface** :
`web/src/app/bpm/` (archive BPM-Astra) et `web/src/app/mon-projet-de-vie/bpm/` (Mon projet de vie), demain
`<nouvelle-interface>/bpm/`. Chaque interface peut ainsi retirer, simplifier ou réécrire ses écrans sans jamais gêner les
autres.

Depuis la PR #214, **la connexion HTTP n’est plus copiée** : elle vit une seule fois dans `web/src/app/platform/connexion/`
(`BpmApi`, modèles, `bpmLoader`, `BpmRefresh`, `BpmDrafts`, `bpmQueryState`, `newRequestKey`). Une interface l’importe
par un baril de trois lignes (`mon-projet-de-vie/bpm/contrat-interface/connexion.ts`). Les invariants communs sont donc
deux : **l’API HTTP, qui ne fait qu’ajouter** (`npm run contrat`, `api/scripts/contrat-additif.mjs`, photos
`api/test/contrat/*.json`), et **le connecteur, qui n’appelle que des routes publiées**
(`api/test/connecteur-bpm.test.mjs`, qui analyse `api.service.ts` et refuse toute route absente du contrat ou tout appel
direct à `this.http`).

Garde-fous en place :

- chaque copie note son origine (`origine: { interface: 'bpm-astra', commit: '4780bd1983d2' }`,
  `web/src/app/mon-projet-de-vie/mpv.application.ts`) ; `git diff <commit> -- web/src/app/<interface>` montre sa
  spécialisation ;
- une interface n’importe jamais une autre interface (`api/test/application-isolation.test.mjs`) ;
- l’archive n’est plus testée : les tests excluent `bpm/**/*.spec.ts` et `astra/*.spec.ts` (`web/angular.json`) ; elle doit
  seulement compiler ;
- une PR est **socle** ou **application**, jamais les deux (`scripts/mode-pr.mjs`) ; le contrat figé de l’interface
  standard (`bpm/contrat-interface/`) ne se modifie que par une PR du socle.

## 4.2 Constat mesuré le 19/12/2026

| Mesure | v3.0 (18/12) | v4.0 (19/12, `296a000`) |
|---|---|---|
| Fichiers de `mon-projet-de-vie/bpm/` (code et tests) | 215 | **169** : 49 fichiers sans consommateur retirés (PR #212), 2 barils ajoutés (`connexion.ts`, `composants.ts`) |
| Fichiers communs avec l’archive | 215, 0 différence de fond | 167 : 68 identiques, 19 diffèrent par les chemins, **80 spécialisés** (branchés sur `platform/connexion/`, en-têtes, élagage) |
| Fichiers propres de Mon projet de vie (hors `bpm/`) | 39 | **46** (cadre 5 fichiers, parcours, types, `pages/` 24 fichiers `.ts` dont 6 contrôleurs sans rendu) |
| Connexion HTTP | copiée dans chaque `bpm/data/` | **une seule** : `web/src/app/platform/connexion/api.service.ts` (359 lignes) ; `Api` du site (`web/src/app/core/api.service.ts`, 485 lignes) |
| Pages de présentation qui injectent `BpmApi` | 5 | **0** : seuls les 5 contrôleurs `mpv-quotidien`, `mpv-budget`, `mpv-postes`, `mpv-objectifs-dates`, `mpv-cycle-reglages` (et le contrôleur du cadre) l’utilisent |
| Imports de `astra/` hors archive | sections et plateforme | **1** : `platform/applications.ts`, qui enregistre l’archive |
| Imports de Mon projet de vie vers l’archive `bpm/` | 0 | 0 |

Les 8 contrôleurs partagés (`BpmBilansController`, `BpmCapsController`, `BpmCenterController`, `BpmClosingController`,
`BpmExpensesController`, `BpmProjectController`, `BpmProjectsController`, `BpmTasksController`) restent dans chaque copie
et sont réexportés par `composants.ts`.

## 4.3 Standardiser sans verrouiller : trois niveaux

| Niveau | Contenu | Où | Stabilité | Qui y touche |
|---|---|---|---|---|
| **1 · Connexion** | `BpmApi`, modèles de données, `bpmLoader`, `BpmRefresh`, `BpmDrafts`, `bpmQueryState`, `BpmPageContext` | `platform/connexion/` (partagé) | Suit le contrat HTTP additif | Personne, sauf ajout d’une route |
| **2 · Logique d’écran sans rendu** | Les contrôleurs : chargement, filtres, soumission, erreurs | `<interface>/bpm/` et `<interface>/pages/**/*.controller.ts` | Stable par écran | Rarement |
| **3 · Présentation** | Gabarits, styles, bandeaux, parcours, ponts, fenêtres de création | `<interface>/pages/`, `<interface>/cadre/` | Propre à chaque interface | Chaque interface librement |

Cheminement réalisé (chaque jalon par une PR socle séparée, sans toucher à l’archive) :

1. **Barils séparés et contrôleurs sans rendu (PR #211)** : `ecrans.ts` scindé en `connexion.ts` et `composants.ts` ; les
   5 pages propres et le cadre délèguent l’accès à l’API à 6 contrôleurs.
2. **Cadre neutre et élagage (PR #209/#210, PR #212)** : `platform/cadre.ts` remplace `astra/cadre` ; 49 fichiers sans
   consommateur retirés de la copie MPV.
3. **Connecteur partagé contrôlé en CI (PR #214)** : la connexion quitte les copies pour `platform/connexion/`, avec le
   test des routes `api/test/connecteur-bpm.test.mjs`.

### Créer une troisième interface, pas à pas

1. **Connexion** : importer depuis `web/src/app/platform/connexion/` (ou un baril local `connexion.ts` de trois lignes).
   Ne jamais réécrire `BpmApi`. Une route nouvelle s’ajoute dans ce seul fichier.
2. **Contrôleurs sans rendu** : pour chaque écran propre, un `*.controller.ts` porte `BpmApi`, `bpmLoader`,
   `BpmRefresh` et l’état du formulaire. La page (`*.page.ts`, `.html`, `.scss`) ne lit que les signaux et méthodes du
   contrôleur.
3. **Écrans réutilisés** : copier depuis l’archive `web/src/app/bpm/` les seuls écrans utiles (ou depuis la copie de Mon
   projet de vie), noter l’origine, élaguer le reste.
4. **Déclaration** : `<interface>.application.ts` (identifiant, `role: 'specifique'`, routes, `sources`,
   `resolveTarget` pour les cibles sémantiques de DEC-03) ; variante de textes facultative dans
   `api/src/socle/rjsf-texte/contenus/<id>/`, choisie par `x-interface`.
5. **Frontières automatiques** : API additive (`npm run contrat`, `api/test/web-fixtures.test.mjs`), aucune importation
   entre interfaces (`application-isolation.test.mjs`), archive intacte, applications autonomes par `platform/cadre.ts`.

## 4.4 Les liens, de haut en bas

| De → Vers | Mécanisme | Ce qui garantit la frontière |
|---|---|---|
| Page de l’interface → contrôleur | signaux, `BPM_PAGE_PATH`, `resolveTarget` | `controle:calculs` (0 calcul à l’écran), `controle:textes`, `styles:audit` |
| Contrôleur → connecteur partagé | `BpmApi`, `bpmLoader`, `BpmRefresh` (relecture après 250 ms de calme et au retour de visibilité), `BpmDrafts` | `application-isolation.test.mjs`, `connecteur-bpm.test.mjs` |
| Connecteur → API | `Api` du site + 4 intercepteurs (`userContextInterceptor`, `dataChangesInterceptor`, `authRequiredInterceptor`, `interfaceInterceptor`, `web/src/app/app.config.ts`) : `x-user-id`, `x-client-id`, `x-interface` ; `requestKey` et `expectedRevision` dans le corps | contrat additif : 213 routes figées, 39 écritures exécutées en test |
| API → temps réel | `GET /api/changes` (SSE) ; `DataChanges` côté site (`web/src/app/core/data-changes.ts`) | plafonds par utilisateur et au total ; fermeture à la révocation de session ; relais entre instances |
| Route → module | handler déclaré par le module ; `within(userId, …, { screens })` | périmètre déclaré (`reads`), façades `api.mjs`, `scope.mjs` |
| Module N3 → N2 → N1 | appels directs vers les niveaux inférieurs ; **21 extensions** pour remonter | `Registry.register` refuse les dépendances ascendantes ; `api/test/principles.test.mjs`, `api/test/bpm-boundaries.test.mjs` |
| Module → données | `om.command` (écriture), `socle.lecture` (lecture calculée) | `controle:acces`, `controle:procedures`, audit P2 |
| Données → PostgreSQL | `sgbd.mjs` (écritures, relecture avant `COMMIT`), `pg-screens.mjs` (lectures nommées), `pg-payload.mjs` (types) | un seul import de `pg` dans `api/src` ; 94 garanties en base |
| Installation → PostgreSQL | `base-de-donnees/` (installateur, rechargement, préparation, vérification, bases d’essai) | version d’installation vérifiée au démarrage |

### Qui est connecté directement à PostgreSQL, et ce que cela sert

| Connecté | Mode | Sert |
|---|---|---|
| `api/src/socle/data/engines/sgbd.mjs` | exécution | tout le site : écritures, partitions, journal, limites de connexion, `LISTEN` / `pg_notify` |
| `api/src/socle/data/engines/pg-screens.mjs` | exécution (pool de `sgbd.mjs`) | `socle.lecture` et donc toutes les lectures calculées : 39 lectures, 25 variables, 38 métriques, gardes sur brouillon |
| `api/src/socle/index.mjs` (écritures d’ouverture via le moteur) | exécution | `PARAM_formules`, `PARAM_reglages` réécrits à l’ouverture |
| `base-de-donnees/installation/installer.mjs`, `recharger.mjs`, `preparer.mjs`, `base-essai.mjs`, `base-de-donnees/scripts/{base,champs}.mjs` | hors exécution (ligne de commande, tests, CI) | installation, mise à jour du Mac, préparation/nettoyage du cache, dictionnaire SQL (`FORECAST-CHAMPS.csv`), bases d’essai |
| `scripts/e2e-ci.mjs`, `api/scripts/seed*.mjs`, `scripts/seeds-check.mjs` | hors exécution, **bases d’essai seulement** | parcours de bout en bout, jeux d’essai |

## 4.5 Mon projet de vie et BPM-Astra face à face

| | BPM-Astra (archive) | Mon projet de vie (active) |
|---|---|---|
| Organisation | 5 parties (`ASTRA_PARTS` : quotidien, projets, budget, patrimoine, cycles), une couleur chacune | Page centrale « Mon quotidien » + 5 étapes numérotées (`MPV_ETAPES` : préparer, vivre, projets, clôturer, patrimoine) ; 3 rubriques de menu (`MPV_RUBRIQUES`) |
| Connexion à l’API | sa copie historique, figée | connecteur partagé `platform/connexion/` + 6 contrôleurs sans rendu |
| Ponts chiffrés entre parties | `astraBridges()` | `mpvPonts()` |
| Créations | boutons par page | `MpvActions` : fenêtre unique depuis toute page (D dépense, E entrée, P projet, T tâche, O objectif) |
| Adresses | `/bpm-astra/…` | `/mon-projet-de-vie/…` ; `mpvPagePath` traduit plus de cinquante adresses métier |
| Textes | catalogue standard | variante `x-interface: mon-projet-de-vie` |
| Applications autonomes | ancienne inscription par `astra/` | **Mes projets (PRINCE2)** dans la palette MPV sur `/mes-projets`, par `platform/cadre.ts` |
| Maintenance | gelée, non testée | développement actif, testée (Vitest, `e2e:mpv`, `e2e:ci`) |

Les deux lisent **la même réponse** de `GET /api/bpm/life-management` pour leurs ponts : aucun chiffre n’est recalculé
côté présentation.

---

# Partie 5 · Écarts entre la documentation et le code

## 5.1 Suivi des écarts E1–E10 (v3.0)

Tous corrigés par les PR #209, #210, #211 et #213 (détail dans la v3.1 archivée) : en-tête et chiffres de
`docs/ARCHITECTURE.md`, comptes de `docs/bascule-des-calculs-en-base.md`, en-tête de `declaration.ts`, imports de
`astra/cadre`, mémoire `applications-declarees`.

## 5.2 Incohérences restées dans la v3.1, corrigées par cette version

La v3.1 avait été partiellement retouchée pour la zone `FN_`, sans que tous les passages suivent. Relevé fait sur la v3.1
archivée, comparé au code `296a000` :

| Passage de la v3.1 | Ce qu’il disait | Réalité (`296a000`) |
|---|---|---|
| § 1.2 (schéma et tableau) | 109 tables, 124 fonctions, 34 procédures, 11 modules, 198 routes, 755 colonnes, 22 garanties | 115 tables, 127 fonctions, 35 procédures, 12 modules, 213 routes, 844 colonnes, 94 garanties |
| § 1.3 | 111 tables, 45 collections, 36 CHECK, 7 clés étrangères ; § 1.2 disait 109 | 115 tables, 49 collections, 56 CHECK, 38 clés étrangères |
| § 1.1, plafonds | `pendingCapRefs`, `removedCapRefs`, `CL_closures.capsCents`, « plan de clôture » | `MB_budget_caps.state`, `CL_closure_caps`, `CL_closing_decisions` |
| § 1.1, financement | `FUNC_MP_financement_taches`, `10-financement.sql`, `financementReglements` | `PROC_FN_ventilations`, `10-financement-fn.sql`, `fnReglements` |
| § 1.6 | `budget` : 7 natures, 11 lectures ; pas de module `financement` ; 18 extensions, 23 fournisseurs | `budget` : 6 natures, 7 lectures ; `financement` : 4 natures, 4 lectures, 12 commandes ; 21 extensions, 26 fournisseurs |
| § 1.7 | BPM : 4 natures, 10 extensions, 6 345 lignes | 7 natures, 11 extensions, 6 469 lignes |
| § 3.6 | tableau de mesures avec `PROC_MP_financement*` | procédures `PROC_FN_*` (tableau refait) |
| Annexes A et B | 34 procédures, lectures `financement`, `financementTaches`… | 35 procédures, lectures `fnEnveloppes`, `fnVentilations`, `fnAbandon`, `fnReglements` |
| § 4.2 | 215 fichiers communs, 5 pages qui appellent `BpmApi`, `BpmApi` dans `mon-projet-de-vie/bpm/data/` | 169 fichiers, 0 page, `platform/connexion/` |

## 5.3 Écarts dans les autres documents (corrigés dans la même PR que cette version)

| # | Document | Écart | Statut |
|---|---|---|---|
| E11 | `docs/ARCHITECTURE.md` § 7.4 | « 125 fonctions déclarées » | **Corrigé** : 126 déclarées (`FUNC_FN_source_financement` ajoutée au Jalon F2), 127 en base |
| E12 | `docs/bascule-des-calculs-en-base.md` § 4 et § 5 | « 125 / 126 fonctions », « 8 fonctions » dans `00-regles.sql`, « 13 anciennes bases » | **Corrigé** : 126 / 127, 9 fonctions, 20 bases |
| E13 | `docs/MON-PROJET-DE-VIE.md` | `pendingCapRefs`, `removedCapRefs` | **Corrigé** : états `pending` et `removed` de `MB_budget_caps` |
| E14 | `docs/FORECAST-CHAMPS.csv` | export antérieur au Jalon F5 (contient `MP_project_overruns`, `MP_task_budget_requests`) | **Corrigé et automatisé** : régénéré depuis une installation vierge par `npm run base:champs` (139 objets, 1 992 champs, catégorisés) et verrouillé en CI (`npm run base:champs -- --verifier`, `api/test/champs-base.test.mjs`) ; `docs/FORECAST-SQL.md`, `docs/FORECAST-CONTROLES.sql` (exécuté en test) et `base-de-donnees/README.md` alignés |

## 5.4 Corrections par rapport à la version 2.0 (archivée)

| 2.0 disait | Réalité |
|---|---|
| `POST /api/operations`, `POST /api/budget/funding/requests` | Routes inexistantes : `POST /api/bpm/operations`, `POST /api/budget/operations`, `POST /api/bpm/project-budgets/:id/requests/:taskId` |
| `POST /api/users` crée un utilisateur (administrateur) | Refusé en mode `required` : la création passe par `POST /api/auth/register` |
| `SY_events`, sessions et préférences sous `SY_` | `SY_` n’a que `SY_users`, `SY_credentials`, `SY_creation_requests` ; la famille **`REG_`** (5 tables) était omise |
| `PROC_CL_perspectives*` (3), `PROC_CL_reglements_cycles` | `PROC_MB_impact`, `PROC_MB_perspectives` (fichier `17`), `PROC_MP_reglements_cycles` (fichier `18`) |
| Invariant « zéro déclencheur » | C’est un constat (0 déclencheur) : la convention de noms `TRIG_PRE_`, `TRIG_AFT_`, `TRIG_UPD_` existe dans `CLAUDE.md` |
| Le cache sert `SELECT * FROM <SEC>_res_*` | Le code liste ses colonnes (`CLAUDE.md` interdit `SELECT *`) |
| « 5 contrôleurs partagés » (DEC-04) | 8 (DEC-04 puis ARCH-02) |
| Un seul cache (l’empreinte) | **Deux étages** (§ 3.5) |
| Gain ×3,82 et 66 % d’empreinte | Mesures refaites : ×7,9 à ×13,2 en v4.0 (§ 3.6) |
| Protocole de livraison sans les règles de `CLAUDE.md` | Voir partie 6 |
| `<br/>` remplacés par `\n` dans les diagrammes | Rétabli : `<br/>` est le saut de ligne de Mermaid |

---

# Partie 6 · Manuel d’évolution et protocole de livraison

## 6.1 Où mettre une évolution

| Besoin | Où | À ne pas faire |
|---|---|---|
| Nouvelle donnée persistée | `base-de-donnees/schema/declarations.mjs` (colonnes, index partiels, `CORE_BUSINESS_INDEXES`, `CORE_FOREIGN_KEYS`, `CORE_GARANTIES`), `shared/sections.json`, nature du module, `schema/entites.mjs` (relations, parents et `VIEW_PARAM_orphelins` générés), `recharger.mjs` si une colonne change de nom ou de type, `npm run base:champs` (`docs/FORECAST-CHAMPS.csv`), préfixe d’identifiant dans `web/src/app/platform/source-link.ts` | DDL dans `api/` ; table hors préfixe de section ; JSONB métier lu par le SQL ; index redondant ; oublier `npm run base:champs` |
| Nouveau mécanisme de financement | zone `FN_` (`api/src/modules/financement/`, `10-financement-fn.sql`) et spécialisation par extension (`financementTargets`) dans le module consommateur | Ajouter des colonnes de financement sur `MB_budgets` ou les tables `MP_` hors descente explicite de l’enveloppe |
| Nouveau calcul sur les données | `FUNC_<SEC>_…` + `FUNC_<SEC>_…_entrees` (entrées communes par `FUNC_entrees_famille`) + tables `_ent_` / `_res_` + `PROC_<SEC>_…` + ligne du lot + lecture dans `03-lectures.sql` et déclaration du module (§ 3.9) | Calcul en JavaScript ; `SELECT *` ; `pages` trop larges |
| Règle ou formule réglable | `PARAM_formules` / réglage déclaré, lecture par `outils."FUNC_reglage_*"` ; une page de Réglages (`controle:pilotage`) | Constante dans un écran |
| Nouvelle écriture | `om.command` dans le module propriétaire ; `requestKey` pour une création ; `expectedRevision` pour une modification ; route additive ; méthode dans `platform/connexion/api.service.ts` ; ajouter la route à `api/scripts/ecritures-contrat.mjs` si elle est critique | Écrire hors `om` ; retirer ou renommer une route ou un champ |
| Couche basse qui doit réagir à une couche haute | extension fournie par la couche haute | Import ascendant |
| Phrase affichée | RJSF Texte Management : phrase entière à trous, variante dans `contenus/<interface>/` si le vocabulaire diffère | Phrase coupée en morceaux dans un écran |
| Écran de Mon projet de vie | contrôleur et page dans `web/src/app/mon-projet-de-vie/` (mode socle) | Modifier `web/src/app/bpm/` ou `astra/` ; importer une autre interface ; injecter `BpmApi` dans une page |
| Application autonome | `web/src/app/sections/<clé>/` (mode application), dossier de travail `app-<clé>` | Mêler socle et application dans une PR |

## 6.2 Protocole de livraison (dix étapes)

> Règle d’or (`CLAUDE.md`, mémoire `jamais-de-tests-dans-le-dossier-du-site`) : **ne jamais lancer tests, e2e ou jeux
> d’essai depuis `~/Developer/RJS_Forecast_Socle`** (le site réel, avec `api/data/site.env`). Ils tournent dans un dossier de
> travail sans `site.env`, sur des bases d’essai jetables (`SOCLE_PG_URL_ESSAIS`). Le site réel ne fait que `git pull`,
> sauvegarde, mise à jour de la base, construction et relance.

1. **Annoncer le mode** (socle ou application) et créer la branche depuis `origin/main` dans un dossier de travail
   (`git fetch origin main && git checkout -B <branche> origin/main`).
2. **Modifier** : code, objets SQL (`base-de-donnees/objets/`), déclaration du schéma, liste `FICHIERS` si un fichier est
   ajouté, migrations de `recharger.mjs` si une table change, `npm run base:champs` si une table, colonne ou vue change,
   textes, contrat si l’API ou l’interface change, tests (dont un test de schéma pour toute nouvelle contrainte),
   documentation (`docs/ARCHITECTURE.md`, cette étude), ligne du `CHANGELOG.md`.
3. **Contrôles statiques** : `api:check`, `contrat`, `vocabulaire -- --verifier`, `controle:acces`, `controle:procedures`,
   `controle:calculs`, `controle:calculs-js`, `controle:carte`, `controle:couleurs`, `controle:formats`,
   `controle:listes`, `controle:noms`, `controle:pilotage`, `controle:seuils`, `controle:textes`, `styles:audit`,
   `styles:extract -- --check`, `lint`, `mode -- --base origin/main`.
4. **Installer** une base vide et la vérifier : `npm run base:installer -- --url <base vide>`,
   `npm run base:verifier -- --url <base vide>` puis `npm run base:champs -- --verifier --url <base vide>` (reproduit
   le début du job API).
5. **Si une table ou le SQL change : répétition sur copie réelle** : restaurer une copie de `rjs_forecast` dans une base
   jetable, recharger vers une seconde base jetable avec les nouveaux scripts (`installer` + `rechargerDepuis`), vérifier
   `garantiesNonValidees = 0`, `liensCasses = 0`, **0 écart** valeur par valeur sur les vues et fonctions touchées pour
   tous les profils réels, `EXPLAIN ANALYZE`, et mesures d’écriture si des index ou contraintes changent ; supprimer les
   bases jetables.
6. **Tests** : `npm run test:web`, `npm run test:api:coverage`, `npm run seeds:check` ; abaisser les plafonds des
   garde-fous si un calcul a quitté le JavaScript.
7. **Construire puis tester l’interface** : `npm run build` (site et manifeste), puis `npm run e2e:auth` et
   `SOCLE_USE_MANIFEST=1 npm run e2e:ci` (`e2e:ci` sert `web/dist` tel quel : sans build préalable, c’est un faux vert).
8. **Commit, push, PR** (`gh pr create`) avec les relevés ; attendre les **4 contrôles** (`gh pr checks <n> --watch`) ;
   si la branche est en retard, `gh pr update-branch` ; fusionner (`gh pr merge <n> --squash --delete-branch`).
9. **Mettre à jour le Mac** (sans redemander) : arrêter le site (ports 3410 et 4300) ; `git pull --ff-only origin main` ;
   `npm ci` (et `npm ci --prefix web`) seulement si un `package-lock.json` a changé ; `npm run base:sauvegarder` ;
   si la base a changé, `npm run base:mettre-a-jour` puis `npm run base:verifier` (`aJour: true`, 0 garantie non validée,
   0 lien cassé) et `npm run base:preparer` ; `npm run build`.
10. **Relancer et contrôler** : relance détachée (`npm run start:production`, nouvelle session, parent 1, journal
    `api/data/site.log`), puis, dans une commande séparée : processus et ports, `http://127.0.0.1:3410/api/health` et
    `http://127.0.0.1:4300/` en HTTP 200, `npm run base:verifier`. Ne jamais supprimer les bases `rjs_forecast_avant_*`.

## 6.3 Réponse à ta question : saurai-je faire tout cela ?

**Oui**, en suivant ce protocole, et je l’ai appliqué sur les PR #216 à #222 :

| Tu demandes | Comment c’est couvert |
|---|---|
| Modifier le code et, quand il faut, les objets de la base | Parties 2 et 3 : objets dans `base-de-donnees/objets/`, mécanisme des procédures, règles du § 3.9 |
| Modifier la **structure et les données** des tables, et les scripts d’installation | `base-de-donnees/schema/declarations.mjs`, `base-de-donnees/installation/recharger.mjs` (migrations rejouables, arrêt si une colonne qui porte des valeurs disparaît, comparaison ligne à ligne), répétition sur copie réelle (étape 5) |
| Repasser tous les tests, dont les tests GitHub | Étapes 3, 6 et 7 : les mêmes contrôles que `.github/workflows/ci.yml` ; la CI rejoue le tout sur PostgreSQL 16 |
| Tester l’installation complète de la base, avec les données | Étapes 4 et 5, puis étape 9 (rechargement réel avec vérification) |
| Tester toute l’application et les parcours de bout en bout avant de livrer | Étape 7, dans un dossier de travail, jamais dans le site réel |
| Commit, PR, fusion, puis rester synchro avec GitHub sur le Mac | Étapes 8 à 10 |

Limites honnêtes : (a) je ne rejoue pas les 4 contrôles de GitHub à ta place, j’attends leur verdict ; (b) la mise à jour
du Mac exige que le site soit arrêté quelques secondes ; (c) une évolution touche le socle **ou** une application, jamais
les deux dans la même PR.

---

# Annexes

## A · Les 35 procédures

**Traitement (27)** — `PROC_CL_*` (14) : `bilans`, `bilans_postes`, `bilans_projets`, `bilans_registre`, `bilans_totaux`,
`cloture`, `cloture_impacts`, `cloture_points`, `periodes`, `vie_a_traiter`, `vie_cycle`, `vie_natures`, `vie_projets`,
`vie_resultats`. `PROC_FN_*` (4) : `abandon`, `enveloppes`, `reglements`, `ventilations`. `PROC_MB_*` (6) : `impact`,
`perspectives`, `postes`, `postes_totaux`, `progression_excedent`, `sommes_periodes`. `PROC_MP_*` (3) :
`reglements_cycles`, `vie_financement`, `vie_synthese`.
**Lots (4)** : `PROC_CL_lot`, `PROC_FN_lot`, `PROC_MB_lot`, `PROC_MP_lot`.
**Outils (4)** : `outils."PROC_noter_entrees"`, `outils."PROC_noter_resultat"`, `outils."PROC_journaliser"`,
`outils."PROC_nettoyer_cache"`.

## B · Les 39 lectures nommées

**12 en `SELECT`** : `monthly`, `projects`, `wealth`, `running`, `cycles`, `allocations`, `operations`, `tasks`,
`overruns`, `payments`, `postings`, `echeances`.
**27 en `CALL`** : `periodes`, `fnEnveloppes`, `fnVentilations`, `fnAbandon`, `fnReglements`, `sommesPeriodes`,
`progressionExcedent`, `postes`, `postesTotaux`, `impactBudgets`, `perspectives`, `bilans`, `bilansProjets`,
`bilansPostes`, `bilansTotaux`, `bilansRegistre`, `cloturePoints`, `cloture`, `clotureImpacts`, `vieCycle`,
`vieNatures`, `vieATraiter`, `vieResultats`, `vieProjets`, `vieSynthese`, `vieFinancement`, `reglementsCycles`.

## C · Garanties par table

| Table | Clés étrangères | CHECK | Index uniques métier |
|---|---:|---:|---|
| `SY_credentials` | 1 (`userId`) | 1 (`role`) | (`SY_credentials_login`, technique) |
| `MQ_operations` | 5 (`budgetId`, `taskId`, `recurrenceId`, `costCenterId`, `categoryId`) | 8 | — (4 liens en index partiel) |
| `MP_core_projects` | 1 (`envelopeId`) | 1 | `MP_core_projects_envelopeId_uniq` |
| `MP_tasks` | 1 (`projectId`) | 4 (jauge non bornée) | — |
| `MB_budgets` | 2 (`coreProjectId`, `parentBudgetId`) | 4 | `MB_budgets_life_uniq`, `MB_budgets_coreProjectId_uniq` |
| `MB_budget_caps` | 1 (`budgetId`) | 2 | `MB_budget_caps_budget_ref_uniq` |
| `MB_recurrences` | 4 (`budgetId`, `costCenterId`, `categoryId`, `taskId`) | 4 (dont `firstDate <= endDate`) | — |
| `MB_cost_centers` | 1 (`budgetId`) | 1 | — |
| `MB_charge_categories` | 0 | 2 | — |
| `PT_patrimoines` | 2 (`coreProjectId`, `principalBudgetId`) | 2 (stock et apport signés) | `PT_patrimoines_user_uniq` |
| `PT_capitalizations` | 1 (`patrimoineId`) | 0 | — |
| `PT_life_goals` | 2 (`patrimoineId`, `coreProjectId`) | 2 | — |
| `CL_bpm_compositions` | 3 (`budgetId`, `patrimoineId`, `coreProjectId`) | 0 | `CL_bpm_compositions_user_uniq` |
| `CL_cycle_links` | 1 (`bpmCompositionId`) | 3 (dont jour d’ancrage 1 à 31) | `CL_cycle_links_comp_uniq` |
| `CL_cycles` | 1 (`cycleLinkId`) | 2 (dont ordre des dates) | `CL_cycles_link_period_uniq` (`DEFERRABLE`) |
| `CL_closures` | 4 (`cycleLinkId`, `budgetId`, `patrimoineId`, `capitalizationId`) | 2 | `CL_closures_link_period_uniq`, `CL_closures_capitalizationId_uniq` |
| `CL_closure_caps` | 1 (`closureId`) | 1 | `CL_closure_caps_closure_ref_uniq` |
| `CL_closure_projects` | 1 (`closureId`) | 4 | `CL_closure_projects_closure_rang_uniq` |
| `CL_closing_decisions` | 1 (`cycleLinkId`) | 1 | `CL_closing_decisions_link_period_point_uniq` |
| `FN_envelopes` | 0 | 5 | — |
| `FN_envelope_overruns` | 2 (`envelopeId`, `requestId`) | 3 | `FN_envelope_overruns_pending_uniq` |
| `FN_envelope_requests` | 2 (`envelopeId`, `overrunId`) | 2 | `FN_envelope_requests_open_uniq` |
| `FN_envelope_returns` | 1 (`envelopeId`) | 2 | `FN_envelope_returns_source_uniq` |
| **Total** | **38** | **56** | **16** |

## D · Rejouer les mesures (lecture seule)

Scripts de l’étude, rangés dans le dossier de travail de la conversation
(`~/.gemini/antigravity/brain/0d4f9423-c2b1-49d5-9179-8faab18b3852/scratch/`) :

| Script | Produit |
|---|---|
| `inventaire-sql.mjs` | procédures, fonctions, vues, tables et lignes par fichier SQL |
| `inventaire-code.mjs` | modules, extensions, commandes, lectures et leurs `pages`, volumes du site, contrôleurs, pages, routes |
| `dependances.mjs` | tables, formules et réglages lus par chaque procédure (entrées communes de famille comprises) |
| `bench-procedures.mjs <userId> [passes]` | coût de chaque composante isolée (`BEGIN TRANSACTION READ ONLY` … `ROLLBACK`) |
| `bench-coeur.mjs` | sur une copie jetable : index, préparation des lots, `EXPLAIN ANALYZE`, écritures en masse et unitaires |

Les mesures du § 3.6 (transactions complètes avec `FUNC_figer_entrees`) sont produites par le banc intégré à la session
d’audit, dont le résultat brut est `v4-bench-clean.json` dans le même dossier.

Requêtes de contrôle de la base (dans une transaction en lecture seule) : `npm run base:verifier` (version, tables,
colonnes, garanties, liens, cache) ; `SELECT count(*) FROM "PARAM_tables"` (49) ;
`SELECT count(*) FILTER (WHERE NOT validee) FROM "VIEW_PARAM_garanties"` (0) ; `SELECT count(*) FROM "VIEW_PARAM_orphelins"` (0).
