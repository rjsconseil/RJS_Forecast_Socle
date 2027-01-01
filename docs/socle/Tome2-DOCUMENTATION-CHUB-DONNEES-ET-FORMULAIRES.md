# Bible `CHUB` — Tome 2 : Données Utilisateur, Formulaires & Traçabilité (`S6 → S4 → S1`)

> **Statut** : Ossature normative (Série A · Tome 2/9) — Complément de [Tome0-DOCUMENTATION-CHUB.md](./Tome0-DOCUMENTATION-CHUB.md) (Socle `00`) et du [Tome 1](./Tome1-DOCUMENTATION-CHUB-INTERFACES-ET-EMETTEURS.md).
> **Strates couvertes** : **`S6` Saisie & Restitution** ↔ **`S4` Classes `1` & `2`** ↔ **`S1` Colonnes SQL (`FORECAST-CHAMPS.csv`)**.
> **Principe de rédaction** : le corps expose la méthode de structuration retenue, les invariants de sens des données utilisateur, l'ossature des 4 grandes familles de gestes et le registre des points lexicaux ouverts. Les matrices complètes (16 formulaires et table de traçabilité `TS_* → SQL`) sont rangées en **Annexes**.

---

## 1. Choix de structuration justifié : la double entrée sans duplication

RJS Forecast manipule aujourd'hui cinq référentiels de données séparés : les **29 termes standard `TS_*`** (`dictionnaire-du-socle.json`), les **229 champs saisis** (`saisies.mjs`), les **288 champs affichés** (`champs.mjs`), les **4 classes de flux `CHUB`** (`m_flows.mjs`) et les **1 857 colonnes SQL** (`FORECAST-CHAMPS.csv`).

Pour structurer ce lien de façon immédiatement exploitable sans redondance, ce tome tranche en faveur d'une **double entrée complémentaire** :
- **Entrée fonctionnelle par gestes et formulaires (section 3 & Annexe A)** : un champ technique isolé n'a pas de sens univoque hors de son contexte. Un même champ `amount` représente un flux bancaire réel dans un pointage, une limite de vigilance non bloquante dans un plafond, une réservation sans flux dans une enveloppe projet ou un cap cible en euros d'aujourd'hui dans un objectif daté. Partir des **16 gestes réels** ancre immédiatement la signification et la plus-value utilisateur de chaque donnée.
- **Index transversal unique de traçabilité (Annexe B)** : regroupe par famille métier la chaîne complète `Terme TS_* → Saisie Classe 2 → Champ affiché Classe 1 → Métadonnées Classe 4 → Demande CHUB → Table SQL`, afin de retrouver en quelques secondes l'ancrage moteur de n'importe quelle notion.

---

## 2. Les quatre invariants de sens des données utilisateur (`S6` ↔ `S1`)

Toute donnée collectée par un formulaire ou affichée sur un écran obéit à quatre lois invariantes qui traversent toutes les strates jusqu'à PostgreSQL.

### 2.1 Règle « Rien n'est inventé » (`null ≠ 0`)
Une valeur non saisie par l'utilisateur — stock patrimonial initial absent, objectif patrimonial non fixé, heures prévues non renseignées, rendement annuel non choisi — reste **strictement inconnue (`null`, `status: 'unavailable'`)**. Le système ne la convertit jamais silencieusement en `0 €` ou `0 %`. En écriture partielle, **clé omise** signifie *inchangé*, **`null`** signifie *effacement explicite*, et **`0`** signifie *montant nul effectif*.

### 2.2 Séparation stricte entre réservation de moyens et flux financier
Attribuer une enveloppe à un projet, ventiler une part à une tâche, autoriser un dépassement ou facturer un dépassement en fin de cycle sont exclusivement des **réservations comptables de moyens**. Aucune de ces données ne crée de flux financier et aucune ne modifie le résultat du cycle ni le patrimoine disponible. Seule une opération passée au statut `realized` génère un flux effectif.

### 2.3 La triple date et la prévention du double comptage
Une donnée de mouvement peut porter jusqu'à trois dates au sens distinct : la **date prévue (`date`)** qui fixe l'échéance attendue, la **date bancaire réelle (`realizedDate`)** qui détermine la période d'impact pour le budget de vie, et la **date d'imputation comptable (`accountingDate`)** qui positionne les mouvements de projets dans le cycle ou sur le patrimoine. Lorsqu'un mouvement est réglé dans un cycle mais imputé à un autre, des lignes de trace (`paymentTrace` / `announcementTrace`) préservent la lisibilité sans jamais compter le montant deux fois.

### 2.4 Immutabilité des données fondatrices (`M_EXT_G_FrozenStartPoint`)
Certaines données posent l'origine historique de toute la comptabilité : le stock d'ouverture (`openingStock`) et la date d'ouverture (`openingDate`) du patrimoine, ainsi que l'ancrage du cycle une fois la première clôture passée. Elles ne sont plus modifiables par l'utilisateur final (`409 FROZEN_FIELD` / `422 FORBIDDEN_BY_RULE`) ; seul l'administrateur dispose d'un canal de correction tracé (`PT_corrections`).

---

## 3. Ossature des quatre grandes familles de gestes utilisateur (`S6 → S4`)

Les **16 formulaires et gestes réels** des interfaces se regroupent en quatre pôles fonctionnels homogènes (détail exhaustif en **Annexe A**).

### 3.1 Pôle Trésorerie quotidienne et budget récurrent (gestes #1 à #6)
Ce pôle collecte tous les flux du quotidien : la saisie complète d'une opération ponctuelle ou d'une série récurrente (systématiquement éclairée en amont par les aperçus temps réel `MOUVEMENTS.APERCU.SIMULER` et `PLAFONDS.APERCU.SIMULER`), le pointage rapide en 1 clic, la gestion complète du cycle de vie d'une ligne (règlement, annulation de règlement, écartement/rétablissement d'occurrence, annulation), l'édition en lot du budget récurrent, le réglage visuel des plafonds non bloquants par jauge-curseur et la création de postes personnels.

### 3.2 Pôle Projets de la vie, tâches et financement (gestes #7 à #12)
Ce pôle distingue l'intention projet (création, adoption d'un projet noyau, abandon avec aperçu exact des restitutions, reprise), la dotation d'enveloppe et le choix de source (`cycle` ou `patrimoine`, verrouillé au premier règlement), la gestion des tâches et de leur temps, la ventilation des parts et demandes de budget de tâche, l'arbitrage et la facturation sans flux des dépassements, et la programmation d'un retour financier déclenché automatiquement à l'achèvement de la tâche.

### 3.3 Pôle Cycle, clôture et bilans historiques (gestes #13 et #14)
Ce pôle encadre la frontière temporelle du système : la fixation de l'ancrage mensuel (`1..28`) tant qu'aucun cycle n'est clos, puis le parcours de clôture (résolution sur place des points ouverts, décisions de report vers les cycles cibles, validation des contrôles de cohérence et finalisation atomique qui fige le bilan et capitalise le résultat).

### 3.4 Pôle Patrimoine, cap long terme et transversalité (gestes #15 et #16)
Ce pôle relie l'effort mensuel à l'horizon pluriannuel : réglage live et simulation de la courbe patrimoniale (rendement, inflation, horizon, épargne visée, excédent, objectif final), gestion des objectifs datés (consommateurs ou réservants de capital), initialisation atomique du profil (`initialUserBundle`) et consultation du calendrier unifié.

---

## 4. Registre des points lexicaux laissés ouverts (`[Question ouverte]`)

Conformément à l'arbitrage retenu, les choix purement éditoriaux et lexicaux restent volontairement ouverts pour être tranchés à l'usage. Quatre constats factuels sont consignés ici comme repères :
- **Paires de synonymes coexistant dans l'existant** : *Dépense / Charge*, *Entrée / Revenu*, *Budget récurrent / Budget type*, *Cap / Objectif* (un seul terme est aujourd'hui formellement interdit dans le dictionnaire : *« centre de coût »* au profit de *Poste*).
- **Ton rédactionnel** : le catalogue standard mêle vouvoiement majoritaire (180 occurrences) et tutoiement ponctuel (20 occurrences).
- **Discipline des verbes** : le code définit 16 verbes autorisés (`15` lignes documentées car *Accorder / Refuser* sont groupés), tandis que le contrôle automatisé (`npm run vocabulaire -- --verifier`) vérifie la liste noire des 14 verbes écartés — la dette historique a été entièrement soldée (**plafond à `0 / 0`**).
- **Alignement des référentiels annexes** : 15 des 19 listes d'états (`etats.mjs`) restent non reliées aux listes réglables (`listes.mjs`), et `champs.mjs` conserve quelques noms techniques anglais (`paidCents`) et français (`payeCents`). Côté textes, `npm run controle:textes` est verrouillé à **`0 / 0`** (`textesEnDur: 0`, `phrasesCoupees: 0`) et les références héritées de l'ancienne interface `BPM-Astra` (supprimée) ont été purgées.

---

# Annexes

## Annexe A — Inventaire synthétique des 16 gestes & formulaires utilisateur

| # | Geste / Formulaire | Émetteur(s) (`Tome 1`) | Champs Classe 2 principaux | Aperçu pré-écriture | Demandes `CHUB` cibles |
| :-: | --- | --- | --- | --- | --- |
| 1 | Saisir / modifier opération ou récurrence | `formulaire-modal` | `direction`, `label`, `amount`, `cadence`, `date`/`firstDate`, `endDate?`, `costCenterRef`, `budgetId?`, `taskId?`, `fundingSource?`, `status`, `realized*`, `accountingDate?`, `fund?`, `note?` | `MOUVEMENTS.APERCU` + `PLAFONDS.APERCU` (350 ms) | `ENTREE.CREER`, `OPERATION.MODIFIER`, `RECURRENCE.MODIFIER` |
| 2 | Pointer rapidement (1 clic) | `geste-rapide-1clic` | `id` ou `(recurrenceId, occurrenceDate)`, `realizedDate = today()` | Confirmation 2 temps si `capAlerts` (`4f`) | `OPERATION.REGLER`, `RECURRENCE.REGLER_ECHEANCE` |
| 3 | Gérer le cycle de vie d'une ligne | `formulaire-modal` (`?ligne=`) | `realizedAmount`, `realizedDate`, `accountingDate`, `fundingSource`, `fund?`, `reason?` | `MOUVEMENTS.APERCU` | `LIGNE.DETAIL`, `OPERATION.*`, `RECURRENCE.*` |
| 4 | Maintenir le budget récurrent en lot | `edition-lot-inline` | `label`, `amount`, `cadence`, `costCenterRef`, `alsoSettled?`, `removeIn?` | — | `BUDGET.TYPE.LIRE`, `ENTREE.CREER`, `RECURRENCE.{MODIFIER,ANNULER}` |
| 5 | Fixer / retirer un plafond de poste | `jauge-interactive` | `merge`, `caps: { [costCenterRef]: amount \| null }` | Calcul direct Reste / Dépassement | `PLAFONDS.LIRE`, `PLAFONDS.DEFINIR` |
| 6 | Créer un poste personnel | `edition-lot-inline` / inline #1 | `label` (≤ 120), `direction` (`charge`\|`income`) | — | `POSTES.CATALOGUE.LIRE`, `POSTES.CREER` |
| 7 | Créer / adopter / abandonner / reprendre un projet | `formulaire-modal` | `title`, `description?`, `priority?`, `startDate?`, `dueDate?`, `amount?`, `fundingSource?`, `taskCostMode?`, `hourlyRate?`, `essential?`, `reason?` | `abandonPreview` (`PROJETS.DETAIL`) | `PROJETS.{CREER,ADOPTER_NOYAU}`, `PROJET.{ABANDONNER,REPRENDRE}` |
| 8 | Allouer / ajuster l'enveloppe & règles coût | `jauge-interactive` / `edition-lot-inline` | `budgetId`, `amount`, `fundingSource?`, `mode?`, `hourlyRate?`, `essential?` | Contrôle parts vs enveloppe | `PROJET.ENVELOPPE.ALLOUER`, `PROJET.REGLES_COUT.MODIFIER` |
| 9 | Créer / faire avancer / rattacher une tâche | `formulaire-modal` / `geste-rapide-1clic` | `title`, `projectId?`, `description?`, `status`, `plannedHours?`, `spentHours?`, `startDate?`, `dueDate?` | — | `TACHES.CREER` + `N1 core` (`CHUB.NOYAU.TACHES.MODIFIER`, cible interne `PUT /api/tasks/:id`, `attach`/`detach`) |
| 10 | Ventiler / demander / libérer une part de tâche | `jauge-interactive` / `formulaire-modal` | `budgetId`, `taskId`, `amount \| null`, `authorizeOverrun?`, `decision`, `note?` | Contrôle disponible d'enveloppe | `TACHE.PART.{DEFINIR,LIBERER}`, `TACHE.BUDGET.{DEMANDER,DECIDER}` |
| 11 | Demander / arbitrer / facturer un dépassement | `formulaire-modal` / `arbitrage-cloture` | `budgetId`, `reason`, `amount`, `taskId?`, `approve?`, `decision` | `cycleChecks` | `PROJET.DEPASSEMENT.{DEMANDER,DECIDER}`, `PROJET.DEPASSEMENTS.FACTURER` |
| 12 | Programmer un retour financier de tâche | `edition-lot-inline` (`modale` tâche) | `budgetId`, `taskId`, `amount \| null`, `label?`, `cadence?` | — | `TACHE.RETOUR.CONFIGURER` |
| 13 | Arbitrer et finaliser la clôture du cycle | `arbitrage-cloture` | `periodKey`, `defer: { pointId, toPeriodKey \| null }`, `expectedResultCents` | `impacts` + 6 `closingChecks` | `CLOTURE.{PARCOURS.LIRE,DECIDER,FINALISER}`, `BILANS.*` |
| 14 | Fixer l'ancrage du cycle | `edition-lot-inline` | `anchorDay` (`1..28 \| null`), `startDate?` | Verrou dès 1re clôture | `CYCLE.CONFIGURER`, `CLOTURES.LISTER` |
| 15 | Fixer le cap, projeter & gérer les objectifs datés | `apercu-temps-reel`, `edition-lot-inline`, `formulaire-modal` | `objective`, `savingsTarget`, `surplus`, `horizonYears`, `annualReturnPct`, `inflationPct`, `contribution`, `extra`, `label`, `type`, `date`, `targetToday` | `PROJECTION.CALCULER` en direct | `PROJECTION.CALCULER`, `VISION.MODIFIER`, `PATRIMOINE.MODIFIER`, `OBJECTIFS.*` |
| 16 | Initialiser le profil & consulter le calendrier | `formulaire-modal` / `selecteur-contexte` | `label`, `userType`, `openingStock`, `openingDate`, `objective?`, `anchorDay?`, vue calendrier | — | Services `N0 users` + `N2 calendar` ([Tome 3](./Tome3-DOCUMENTATION-CHUB-CANAL-ET-SERVICES-SOCLE.md)) |

## Annexe B — Table unique de traçabilité (`TS_* ↔ Saisie ↔ Champ ↔ Flux ↔ CHUB ↔ SQL`)

| Famille | Termes `TS_*` (29) | Saisies Classe 2 (`saisies.mjs`, 212) | Champs affichés Classe 1 (`champs.mjs`) | Pilotage Classe 4 | Demandes `CHUB` | Tables SQL maîtresses (`S1`) |
| --- | --- | --- | --- | --- | --- | --- |
| Cycle & temps | `TS_ProjetDeVie`, `TS_Cycle`, `TS_Periode`, `TS_JourDAncrage`, `TS_Cloture`, `TS_Resultat`, `TS_Bilan`, `TS_EpargneVisee` | `anchorDay`, `startDate`, `from`, `to`, `until`, `decision` | `receivedCents`, `spentCents`, `netCents`, `expectedCents`, `savingsRatePct`, `closedAt`, `percent`, `daysLeft` | `4a` (`cycleLinkId`, `closureId`, `idCycle`), `4c` (`verrou`, `canClose`), `4d` (`snapshotId`) | `CYCLE.*`, `CLOTURE.*`, `BILANS.*`, `PILOTAGE.*` | `M_cycle_links`, `M_cycles`, `M_closures`, `M_closing_decisions`, `M_snapshots`, `M_snapshot_items`, `CL_bpm_compositions` |
| Mouvements & récurrences | `TS_Entree`, `TS_Depense`, `TS_Echeance`, `TS_Indispensable` | `direction`, `label`, `amount`, `cadence`, `date`, `firstDate`, `endDate`, `occurrenceDate`, `realizedAmount`, `realizedDate`, `accountingDate`, `dateBasis`, `status`, `nature`, `famille`, `scope`, `groupBy`, `note`, `reason`, `entries` | `amountCents`, `realizedAmountCents`, `paidCents`, `remainingCents`, `differenceCents`, `monthlyAverageCents` | `4a` (`operationId`, `recurrenceId`, `lineId`, `revision`), `4c` (`actions`, `editable`), `4f` (`capAlerts`, `unavailableReason`) | `MOUVEMENTS.*`, `BUDGET.*`, `ENTREE.CREER`, `OPERATION.*`, `RECURRENCE.*` | `MQ_operations`, `MB_recurrences` |
| Postes & plafonds | `TS_Poste`, `TS_Plafond` | `costCenterRef`, `cap`, `caps`, `label`, `direction` | `capCents`, `engagedCents`, `headroomCents`, `overCents`, `sharePct` | `4a` (`costCenterId`, `budgetId`, `revision`), `4e` (`levels`), `4f` (`capAlerts`) | `POSTES.*`, `PLAFONDS.*` | `MB_cost_centers`, `M_budget_caps`, `M_snapshot_items` (`kind='cap'`), `MB_budgets` |
| Projets, tâches & financement | `TS_ProjetDeLaVie`, `TS_Enveloppe`, `TS_Tache`, `TS_Part`, `TS_Accord`, `TS_Depassement`, `TS_Preleve` | `title`, `description`, `priority`, `dueDate`, `plannedHours`, `spentHours`, `allocationDate`, `fundingSource`, `source`, `taskCostMode`, `hourlyRate`, `mode`, `triggeredAt`, `reason`, `note` | `allocationCents`, `ceilingCents`, `sharesCents`, `availableCents`, `budgetGaugeCents`, `cashRemainingCents`, `unusedCents`, `billedOverrunCents`, `overrunCents` | `4a` (`coreProjectId`, `budgetId`, `envelopeId`, `taskId`, `requestId`, `overrunId`), `4c` (`regime`, `fundingSourceLocked`, `abandoned`, `taskFundingRequired`) | `PROJETS.*`, `PROJET.*`, `TACHES.*`, `TACHE.*` | `MP_core_projects`, `MP_tasks`, `M_envelopes`, `FN_envelope_rules`, `M_envelope_{requests,overruns,returns,abandonments}` |
| Patrimoine & objectifs | `TS_Patrimoine`, `TS_PointDeDepart`, `TS_Cap`, `TS_ObjectifDate` | `openingStock`, `openingDate`, `objective`, `savingsTarget`, `horizonYears`, `contribution`, `contributionCadence`, `inflationSource`, `targetToday`, `type`, `motif`, `userId` | `openingStockCents`, `capitalizedCents`, `stockCents`, `objectiveCents`, `futureCostCents`, `provisionPerPeriodCents`, `progressPct` | `4a` (`patrimoineId`, `goalId`, `capitalizationId`), `4f` (`FROZEN_FIELD`) | `PATRIMOINE.*`, `VISION.*`, `PROJECTION.*`, `OBJECTIFS.*` | `PT_patrimoines`, `PT_capitalizations`, `PT_corrections`, `PT_life_goals`, `PT_assets`, `PT_asset_valuations`, `MB_budgets` |
| Plateforme & pilotage | `TS_GrandNoyau`, `TS_ApplicationAutonome`, `TS_CalculDeBase`, `TS_Meteo` | `name`, `mode` | `formula`, `value`, `status` | `4a` (`activeId`, `defaultId`), `4b` (`target`, `link`), `4d` (`replayed`, `resync`), `4e` (`formats`, `termes`, `ton`) | `CHUB.INTERFACE.*` + `N0`/`N2` | `M_interfaces`, `REG_parameters`, `M_formulas`, `M_states`, `M_diagnostics` |
