# Bible `CHUB` — Tome 2 : Données Utilisateur, Formulaires & Traçabilité (`S6 → S4 → S1`)

> **Statut** : Ossature normative (Série A · Tome 2/9) — Complément de [DOCUMENTATION-CHUB.md](./DOCUMENTATION-CHUB.md) (Socle `00`) et du [Tome 1](./DOCUMENTATION-CHUB-INTERFACES-ET-EMETTEURS.md).
> **Strates couvertes** : **`S6` Saisie & Restitution** ↔ **`S4` Classes `1` & `2`** ↔ **`S1` Colonnes SQL (`FORECAST-CHAMPS.csv`)**.

---

## 1. Choix de structuration (Double entrée justifiée)

Pour relier le sens humain d'une donnée à son ancrage moteur sans redondance :
1. **Entrée principale par les 16 gestes & formulaires utilisateur** : un même champ technique (`amount`, `date`, `note`) change radicalement de signification fonctionnelle selon le geste qui le collecte (une dépense réelle, un plafond non bloquant, une enveloppe de réservation ou un objectif à 10 ans).
2. **Index transversal unique de traçabilité** : une table compacte relie d'un seul coup d'œil les 5 référentiels aujourd'hui séparés (`TS_*` · `saisies.mjs` · `champs.mjs` · `m_flux.mjs` · `FORECAST-CHAMPS.csv`).

### Quatre principes de sens sur les données utilisateur (`S6` ↔ `S1`)
- **`null ≠ 0` (« Rien n'est inventé »)** : absence de valeur = inconnu (`null` / `unavailable`), jamais converti en `0 €` (stock initial, objectif, heures prévues, rendement annuel).
- **Réservation ≠ Flux financier** : enveloppes, parts de tâches, dépassements et facturations de dépassements ne créent **aucun flux** ; seules les opérations réglées (`status = 'realized'`) pèsent sur le cycle ou le patrimoine.
- **Triple date** : `date` (prévue) ≠ `realizedDate` (paiement bancaire) ≠ `accountingDate` (imputation comptable projet).
- **Champ figé (`M_EXT_G_PointDepartFige`)** : `openingStock` et `openingDate` sont saisissables une seule fois, puis protégés contre toute modification utilisateur (`409 FROZEN_FIELD`, correction admin uniquement dans `PT_corrections`).

---

## 2. Ossature des 16 gestes & formulaires utilisateur (`S6 → S4`)

| # | Geste / Formulaire | Émetteur(s) principal(aux) (`Tome 1`) | Champs Classe 2 essentiels | Aperçus temps réel (`S4`) | Demande(s) `CHUB` cible(s) |
| :-: | --- | --- | --- | --- | --- |
| 1 | **Saisir / modifier une opération ou récurrence** | `formulaire-modal` (`barre-titre:+`, `ecran`) | `direction`, `label`, `amount`, `cadence`, `date`/`firstDate`, `endDate?`, `costCenterRef`, `budgetId?`, `taskId?`, `fundingSource?`, `status`, `realizedDate?`, `realizedAmount?`, `accountingDate?`, `fund?`, `note?` | `MOUVEMENTS.APERCU.SIMULER` + `PLAFONDS.APERCU.SIMULER` (350 ms) | `ENTREE.CREER`, `OPERATION.MODIFIER`, `RECURRENCE.MODIFIER` |
| 2 | **Pointer rapidement (1 clic)** | `geste-rapide-1clic` (`ecran`) | `id` ou `(recurrenceId, occurrenceDate)`, `realizedDate = today()` | Confirmation 2 temps si `capAlerts` (`4f`) | `OPERATION.REGLER`, `RECURRENCE.REGLER_ECHEANCE` |
| 3 | **Gérer le cycle de vie d'une ligne** | `formulaire-modal` (`?ligne=`) | `realizedAmount`, `realizedDate`, `accountingDate`, `fundingSource`, `fund?`, `reason?` | `MOUVEMENTS.APERCU.SIMULER` | `MOUVEMENTS.LIGNE.DETAIL`, `OPERATION.{REGLER,ANNULER_REGLEMENT,ANNULER}`, `RECURRENCE.{REGLER,ECARTER,RETABLIR,ANNULER}` |
| 4 | **Maintenir le budget récurrent en lot** | `edition-lot-inline` (`ecran`) | `label`, `amount`, `cadence`, `costCenterRef`, `alsoSettled?`, `removeIn?` | — | `BUDGET.TYPE.LIRE`, `ENTREE.CREER`, `RECURRENCE.{MODIFIER,ANNULER}` |
| 5 | **Fixer / retirer un plafond de poste** | `jauge-interactive` (`ecran` Registre MPV / Plafonds) | `merge`, `caps: { [costCenterRef]: amount \| null }` | Calcul direct *Reste / Dépassement* | `PLAFONDS.LIRE`, `PLAFONDS.DEFINIR` |
| 6 | **Créer un poste personnel** | `edition-lot-inline` / inline dans formulaire #1 | `label` (≤ 120), `direction` (`charge`\|`income`) | — | `POSTES.CATALOGUE.LIRE`, `POSTES.CREER` |
| 7 | **Créer / adopter / abandonner / reprendre un projet** | `formulaire-modal` (`barre-titre:+`, `ecran`, `rail-droit`) | `title`, `description?`, `priority?`, `startDate?`, `dueDate?`, `amount?`, `fundingSource?`, `taskCostMode?`, `hourlyRate?`, `essential?`, `reason?` | `abandonPreview` (`PROJETS.DETAIL.LIRE`) | `PROJETS.{CREER,ADOPTER_NOYAU}`, `PROJET.{ABANDONNER,REPRENDRE}` |
| 8 | **Allouer / ajuster l'enveloppe projet** | `jauge-interactive` / `edition-lot-inline` | `budgetId`, `amount`, `fundingSource?` (verrouillé dès 1er réglé) | Contrôle parts accordées vs enveloppe | `PROJET.ENVELOPPE.ALLOUER`, `PROJET.REGLES_COUT.MODIFIER` |
| 9 | **Créer / faire avancer / rattacher une tâche** | `formulaire-modal` / `geste-rapide-1clic` (kanban) | `title`, `projectId?`, `description?`, `status`, `plannedHours?`, `spentHours?`, `startDate?`, `dueDate?` | — | `TACHES.CREER` *(+ `N1 core` : `PUT /api/core/tasks/:id`, `attach`/`detach`)* |
| 10 | **Ventiler / demander / libérer une part de tâche** | `jauge-interactive` / `formulaire-modal` | `budgetId`, `taskId`, `amount \| null`, `authorizeOverrun?`, `decision`, `note?` | Contrôle disponible d'enveloppe | `TACHE.PART.{DEFINIR,LIBERER}`, `TACHE.BUDGET.{DEMANDER,DECIDER}` |
| 11 | **Demander / arbitrer / facturer un dépassement** | `formulaire-modal` / `arbitrage-cloture` | `budgetId`, `reason` (`ventilation`\|`reglement`), `amount`, `taskId?`, `approve?`, `decision` (`approve`\|`refuse`) | `cycleChecks` | `PROJET.DEPASSEMENT.{DEMANDER,DECIDER}`, `PROJET.DEPASSEMENTS.FACTURER` |
| 12 | **Programmer un retour financier de tâche** | `edition-lot-inline` (`modale` tâche) | `budgetId`, `taskId`, `amount \| null`, `label?`, `cadence?` | — | `TACHE.RETOUR.CONFIGURER` *(déclenchement auto via `M_EXT_H_RetourTacheTerminee`)* |
| 13 | **Arbitrer et finaliser la clôture du cycle** | `arbitrage-cloture` (`ecran`, `modale`) | `periodKey`, `defer: { pointId, toPeriodKey \| null }`, `expectedResultCents` | `impacts` + 6 `closingChecks` | `CLOTURE.{PARCOURS.LIRE,DECIDER,FINALISER}`, `BILANS.*` |
| 14 | **Fixer l'ancrage du cycle** | `edition-lot-inline` (`ecran`) | `anchorDay` (`1..28 \| null`), `startDate?` | Verrouillé dès 1re clôture | `CYCLE.CONFIGURER`, `CLOTURES.LISTER` |
| 15 | **Fixer le cap patrimonial, projeter & gérer les objectifs datés** | `apercu-temps-reel` + `edition-lot-inline` + `formulaire-modal` | `objective`, `savingsTarget`, `surplus`, `horizonYears`, `annualReturnPct`, `inflationPct`, `contribution`, `extra` ; Objectif : `label`, `type`, `date`, `targetToday` | `PROJECTION.CALCULER` en direct sans écriture | `PROJECTION.CALCULER`, `VISION.MODIFIER`, `PATRIMOINE.MODIFIER`, `OBJECTIFS.*` |
| 16 | **Initialiser le profil & consulter le calendrier** | `formulaire-modal` / `selecteur-contexte` | `label`, `userType`, `openingStock` (obligatoire), `openingDate`, `objective?`, `anchorDay?`, vue calendrier | — | *(Services `N0 users` + `N2 calendar` — voir [Tome 3](./DOCUMENTATION-CHUB-CANAL-ET-SERVICES-SOCLE.md))* |

---

## 3. Table unique de traçabilité bout-en-bout (`TS_* ↔ Saisie ↔ Champ ↔ Flux ↔ CHUB ↔ SQL`)

| Famille métier | Termes `TS_*` (`dictionnaire-du-socle`) | Saisies Classe 2 (`saisies.mjs`) | Champs affichés Classe 1 (`champs.mjs`) | Classes `4` associées | Demandes `CHUB` clés | Tables & colonnes SQL maîtresses (`S1`) |
| --- | --- | --- | --- | :---: | --- | --- |
| **Cycle & temps** | `TS_ProjetDeVie`, `TS_Cycle`, `TS_Periode`, `TS_JourDAncrage`, `TS_Cloture`, `TS_Resultat`, `TS_Bilan`, `TS_EpargneVisee` | `anchorDay`, `startDate`, `from`, `to`, `until`, `decision` | `receivedCents`, `spentCents`, `netCents`, `expectedCents`, `savingsRatePct`, `closedAt`, `percent`, `daysLeft` | `4a` (`cycleLinkId`, `closureId`, `idCycle`), `4c` (`verrou`, `canClose`), `4d` (`snapshotId`) | `CYCLE.*`, `CLOTURE.*`, `BILANS.*`, `PILOTAGE.*` | `M_cycle_links`, `M_cycles`, `M_closures`, `M_closing_decisions`, `M_snapshots`, `M_snapshot_items`, `CL_bpm_compositions` |
| **Mouvements & récurrences** | `TS_Entree`, `TS_Depense`, `TS_Echeance`, `TS_Indispensable` | `direction`, `label`, `amount`, `cadence`, `date`, `firstDate`, `endDate`, `occurrenceDate`, `realizedAmount`, `realizedDate`, `accountingDate`, `dateBasis`, `status`, `nature`, `famille`, `scope`, `groupBy`, `note`, `reason`, `entries` | `amountCents`, `realizedAmountCents`, `paidCents`, `remainingCents`, `varianceCents`, `monthlyAverageCents` | `4a` (`operationId`, `recurrenceId`, `lineId`, `revision`), `4c` (`actions`, `editable`), `4f` (`capAlerts`, `unavailableReason`) | `MOUVEMENTS.*`, `BUDGET.*`, `ENTREE.CREER`, `OPERATION.*`, `RECURRENCE.*` | `MQ_operations` (`amountCents`, `realizedAmountCents`, `date`, `realizedDate`, `accountingDate`, `status`), `MB_recurrences` (`amountCents`, `cadence`, `firstDate`, `endDate`) |
| **Postes & plafonds** | `TS_Poste` *(refusé : « centre de coût »)*, `TS_Plafond` | `costCenterRef`, `cap`, `caps`, `label`, `direction` | `capCents`, `engagedCents`, `headroomCents`, `overCents`, `sharePct` | `4a` (`costCenterId`, `budgetId`, `revision`), `4e` (`levels`), `4f` (`capAlerts`) | `POSTES.*`, `PLAFONDS.*` | `MB_cost_centers`, `M_budget_caps` (`state`, `amountCents`), `M_snapshot_items` (`kind='cap'`), `MB_budgets` |
| **Projets, tâches & financement** | `TS_ProjetDeLaVie`, `TS_Enveloppe`, `TS_Tache`, `TS_Part`, `TS_Accord`, `TS_Depassement`, `TS_Preleve` | `title`, `description`, `priority`, `dueDate`, `plannedHours`, `spentHours`, `allocationDate`, `fundingSource`, `source`, `taskCostMode`, `hourlyRate`, `mode`, `triggeredAt`, `reason`, `note` | `allocationCents`, `ceilingCents`, `sharesCents`, `unallocatedCents`, `budgetGaugeCents`, `cashRemainingCents`, `unusedCents`, `billedOverrunCents`, `overrunCents` | `4a` (`coreProjectId`, `budgetId`, `envelopeId`, `taskId`, `requestId`, `overrunId`), `4c` (`regime`, `fundingSourceLocked`, `abandoned`, `taskFundingRequired`) | `PROJETS.*`, `PROJET.*`, `TACHES.*`, `TACHE.*` | `MP_core_projects`, `MP_tasks` (`allocatedShareCents`, `budgetGaugeCents`), `M_envelopes`, `FN_envelope_rules`, `M_envelope_{requests,overruns,returns,abandonments}` |
| **Patrimoine, cap & objectifs** | `TS_Patrimoine`, `TS_PointDeDepart`, `TS_Cap`, `TS_ObjectifDate` | `openingStock`, `openingDate`, `objective`, `savingsTarget`, `horizonYears`, `contribution`, `contributionCadence`, `inflationSource`, `targetToday`, `type`, `motif`, `userId` | `openingStockCents`, `capitalizedCents`, `stockCents`, `objectiveCents`, `futureCostCents`, `provisionPerPeriodCents`, `progressPct` | `4a` (`patrimoineId`, `goalId`, `capitalizationId`), `4f` (`FROZEN_FIELD`) | `PATRIMOINE.*`, `VISION.*`, `PROJECTION.*`, `OBJECTIFS.*` | `PT_patrimoines`, `PT_capitalizations`, `PT_corrections`, `PT_life_goals`, `MB_budgets` (`savingsTargetCents`, `surplus*`) |
| **Plateforme & pilotage** | `TS_GrandNoyau`, `TS_ApplicationAutonome`, `TS_CalculDeBase`, `TS_Meteo` | `name`, `mode` | `formula`, `value`, `status` | `4a` (`activeId`, `defaultId`), `4b` (`target`, `link`), `4d` (`replayed`, `resync`), `4e` (`formats`, `termes`, `ton`) | `CHUB.INTERFACE.*` + `N0`/`N2` | `M_interfaces`, `REG_parameters`, `M_formules`, `M_etats`, `M_diagnostics` |

---

## 4. Registre des points lexicaux laissés ouverts (Arbitrage Q5)

Constat factuel enregistré sans trancher prématurément (à arbitrer à l'usage) :
- **Paires synonymes en circulation** : *Dépense / Charge*, *Entrée / Revenu*, *Budget récurrent / Budget type*, *Cap / Objectif*.
- **Ton** : mélange actuel vouvoiement (`180`) / tutoiement (`20`) dans le catalogue `standard`.
- **Verbes** : `16` verbes autorisés en code (`15` lignes dans `LORE-BPM.md`), contrôle actuel par liste noire des `14` verbes écartés (plafond de dette `30/30`).
- **Listes & champs** : `15` des `19` listes d'états (`etats.mjs`) non reliées à `listes.mjs` ; bilinguisme technique dans `champs.mjs` (`paidCents` BPM vs `payeCents` AA) ; fork `mon-projet-de-vie` sans surcharge `TS_*` (0 terme réécrit, 3 clés de texte MPV manquantes et surtitre *« BPM-Astra »* hérité sur `profile-picker`).
