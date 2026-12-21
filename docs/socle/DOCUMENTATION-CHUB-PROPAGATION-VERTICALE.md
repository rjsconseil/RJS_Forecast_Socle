# Bible `CHUB` — Tome 4 : Propagation Verticale & Graphe Fini des Conséquences (`S6 → S1 → SSE`)

> **Statut** : Référence architecturale (Série B · Tome 4/9) — Complément de [DOCUMENTATION-CHUB.md](./DOCUMENTATION-CHUB.md) (Socle `00`).
> **Strates couvertes** : traversée verticale intégrale **`S6` Interface → `S5` Tampon → `S4` CHUB → `S3` N3/N2/N1/N0 → `S2` Moteur N-1 → `S1` Cœur SQL `M_` → `SSE` → `S6`**.
> **Objet** : démontrer que la puissance de RJS Forecast repose sur un **ensemble fini, maîtrisé et déterministe de propagations** — 8 archétypes couvrant 100 % des 85 demandes `CHUB`, 1 exemple canonique complexe déroulé bout-en-bout (*« dépenser 10 € »*), puis la définition dense et systématique de toutes les autres chaînes finies.

---

## 1. Les 8 Archétypes Finis de Propagation (`A1` → `A8`) : 100 % des 85 appels `CHUB`

Toute demande exécutée par `CHUB` (`41 GET`, `32 POST`, `12 PUT`) emprunte **exactement l'un des 8 archétypes finis** ci-dessous. Aucun 9e chemin caché n'existe dans le socle.

| Archétype | Nb | Profil HTTP & Classe 3 | Traversée `S2 N-1` / `S1 SQL` | Cache & Invalidation | SSE sortant |
| :-: | --: | --- | --- | --- | --- |
| **A1 · Lecture système live publique** | **1** | `GET` · `PUBLIC_PATHS` · `0` Classe 3 | `withinSystem` → 1 `SELECT` direct (`< 1 ms`) sur `M_interfaces`, **bypass total du cache LRU** | Aucune écriture | Aucun |
| **A2 · Lecture utilisateur simple** | **12** | `GET` · `0` Classe 3 | `within(userId)` → état OM partition + `0..2` lots SQL | Cache RAM Étage 1 (`M_partitions.revision`) | Aucun |
| **A3 · Lecture analytique composée (Live-or-Frozen)** | **28** | `GET` · `0` Classe 3 | `within(userId, { screens })` → `REPEATABLE READ READ ONLY` → **2 RTT** (`M_PROC_ouvrir_lots` de 5 à 29 lots + `FETCH ALL; CLOSE;`) + Live-or-Frozen (`M_snapshots`) / simulateur `M10b` | Cache RAM Étage 1 + `M_versions` O(1) Étage 2 (`<SEC>_res_*`) + file `apresLecture` | Aucun |
| **A4 · Aperçu simulé annulé** | **2** | `POST .../preview` · `0` Classe 3 | `om.simulate` → `SAVEPOINT rjs_apercu` → écriture brouillon temporaire → `PROC_*` en mode `'total'` → **`ROLLBACK TO SAVEPOINT`** | **0 écriture SQL**, 0 invalidation | Aucun |
| **A5 · Création / Mutation standard** | **26** | `POST` (`requestKey` : 10) ou `PUT/POST` (`expectedRevision` : 16) | `om.command` / `M_EXT_L_muter` + gardes `M_EXT_G_*` / `M_transitions` + hooks `M_EXT_H_*` + 0–1 relecture brouillon (`fn*`) → `UniteSql REPEATABLE READ` | `M_TRIG_ver_*` O(1) + **`planRelecture` sélectif 2-RTT** avant `COMMIT` | `change` (`userId`) |
| **A6 · Flux financier à gardes multi-passes `SAVEPOINT` + plafonds** | **5** | `POST` (`requestKey` : 2) ou `PUT/POST` (`expectedRevision` : 3) | `operationGuard`/`recurrenceGuard` + **`settlementGuard` multi-passes `SAVEPOINT`** (`PROC_FN_reglements`/`ventilations`, `fund: true`, `syncTasksGauges`) + `initRecurringCaps` + post-commit **`withCapAlerts` (`4f`)** | `M_TRIG_ver_*` O(1) sur 1 à 5 tables + `planRelecture` 2-RTT + `apresLecture` | `change` (`userId`) |
| **A7 · Orchestration atomique multi-tables / gel d'instantané** | **6** | `POST` (`requestKey` : 4) ou `PUT/POST` (`expectedRevision` / `expectedRevisions` : 2) | Transaction unique multi-entités : leviers **`M_EXT_L_figer`** (`M_PROC_figer_instantane` → `M_snapshots`/`M_snapshot_items`), **`M_EXT_L_cloturer`** (reports glissants), **`FUNC_FN_abandon`** (plan 8 étapes), double verrou optimiste | Large invalidation `M_versions` + `planRelecture` 2-RTT + `COMMIT` atomique | `change` (`userId`) |
| **A8 · État sans verrou/clé (`3`) & Admin système global (`2`)** | **5** | • 3 `POST` sans `requestKey`/`revision` (`tx.unchanged` ou `M_EXT_L_reporter`)<br>• 2 admin (`expectedRevision >= 0`, `SYSTEM_PARTITION`) | • État : `M_cycles`, `M_closing_decisions`, `M_envelope_overruns`<br>• Admin : `REG_parameters` + **écriture dérivée atomique `CALL "M_PROC_activer_interface"($1)`** sur `M_interfaces` | • État : user partition<br>• Admin : **`M_versions('*', ...)`** invalide les vues de tous les utilisateurs | • État : `change` (`userId`)<br>• Admin : **SSE global (`userId: null`)** |

### Attribution exhaustive des 85 demandes `CHUB` aux 8 archétypes

- **A1 (`1`)** : `INTERFACE.RESOUDRE`.
- **A2 (`12`)** : `COMPOSITION.PREPARATION.LIRE`, `DEMARRAGE.PROFIL.LIRE`, `CYCLE.HORLOGE.LIRE`, `CYCLE.PERIODES.LISTER`, `CYCLE.PERIODE_PAR_DATE.LIRE`, `BUDGET.RECURRENCES.LISTER`, `POSTES.CATALOGUE.LIRE`, `CLOTURE.RESUME_CADRE.LIRE`, `CLOTURE.APERCU.LIRE`, `CLOTURES.LISTER`, `OBJECTIFS.LISTER`, `PROJETS.BRANCHES_VIE.LISTER`.
- **A3 (`28`)** : `PILOTAGE.{TABLEAU_BORD,SYNTHESE,CHIFFRE,GESTION_VIE,METEO,DIRECTIVES,PERSPECTIVE_TRESORERIE,IMPACT_BUDGETS}.LIRE` (8), `MOUVEMENTS.{REGISTRE,LIGNE.DETAIL,REVENUS,ECHEANCES_DUES,FLUX_PROJETS,REGLEMENTS_PAR_CYCLE,HISTORIQUE}` (7), `BUDGET.TYPE.LIRE`, `POSTES.{SYNTHESE,DETAIL}.LIRE`, `PLAFONDS.{LIRE,REVUE.LIRE}`, `CLOTURE.PARCOURS.LIRE`, `BILANS.{LISTER,DETAIL.LIRE}`, `PROJECTION.CALCULER`, `OBJECTIFS.PROVISIONS.LIRE`, `PROJETS.{VUE_ENSEMBLE,DETAIL}.LIRE`, `TACHES.VUE_ENSEMBLE.LIRE`.
- **A4 (`2`)** : `MOUVEMENTS.APERCU.SIMULER`, `PLAFONDS.APERCU.SIMULER`.
- **A5 (`26`)** : `CYCLE.CONFIGURER`, `OPERATION.{ANNULER_REGLEMENT,ANNULER}`, `RECURRENCE.{ECARTER_ECHEANCE,RETABLIR_ECHEANCE,ANNULER}`, `POSTES.CREER`, `PLAFONDS.DEFINIR`, `PATRIMOINE.MODIFIER`, `OBJECTIFS.{CREER,MODIFIER,SUPPRIMER}`, `PROJETS.{CREER,ADOPTER_NOYAU,BRANCHE_VIE.CREER}`, `TACHES.CREER`, `PROJET.{ENVELOPPE.ALLOUER,REGLES_COUT.MODIFIER,DEPASSEMENT.DEMANDER,DEPASSEMENT.DECIDER,REPRENDRE}`, `TACHE.{PART.DEFINIR,PART.LIBERER,RETOUR.CONFIGURER,BUDGET.DEMANDER,BUDGET.DECIDER}`.
- **A6 (`5`)** : `ENTREE.CREER`, `OPERATION.MODIFIER`, `OPERATION.REGLER`, `RECURRENCE.MODIFIER`, `RECURRENCE.REGLER_ECHEANCE`.
- **A7 (`6`)** : `COMPOSITION.PREPARER`, `DEMARRAGE.EXECUTER`, `CLOTURE.FINALISER`, `CLOTURE.DIRECTE.EXECUTER`, `VISION.MODIFIER`, `PROJET.ABANDONNER`.
- **A8 (`5`)** : `CYCLE.OUVRIR`, `CLOTURE.DECIDER`, `PROJET.DEPASSEMENTS.FACTURER` · `INTERFACE.CONFIGURER`, `INTERFACE.REINITIALISER`.

---

## 2. Exemple canonique complet d'un processus complexe : « Dépenser 10 € » (Archétype `A6`)

Un geste élémentaire pour l'utilisateur (*« saisir ou régler une dépense de 10 € »*) illustre la mécanique complète des 6 strates. Les 10 € tombent toujours dans un champ SQL typé (`1000` centimes dans `MQ_operations` ou `MB_recurrences`), mais **leurs conséquences de `S6` à `S1` sont entièrement gouvernées par un espace fini de 7 dimensions**.

```mermaid
sequenceDiagram
  participant S6 as S6 · Interface (Émetteur)
  participant S5 as S5 · Zone Tampon
  participant S4 as S4 · CHUB / HTTP
  participant S3 as S3 · BPM (N3) → Budget/Financement (N2) → Core (N1)
  participant S2 as S2 · Moteur N-1 (OM / UniteSql)
  participant S1 as S1 · Cœur SQL M_ (PostgreSQL)

  Note over S6,S5: Phase 0 · Aperçu avant validation (Archétype A4 · 350 ms · 0 écriture)
  S6->>S5: Saisie 10 € (Collecte Classe 2)
  S5->>S4: APERCU.SIMULER + PLAFONDS.APERCU.SIMULER
  S4->>S2: om.simulate → SAVEPOINT rjs_apercu → PROC_*('total') → ROLLBACK
  S2-->>S6: Avant/Après (Solde, Patrimoine, Jauge plafond)

  Note over S6,S1: Phase 1 · Validation atomique (Archétype A6)
  S6->>S5: Valider 10 € (Collecte Classe 2)
  S5->>S4: CHUB.ENTREE.CREER + Classe 3 (requestKey, x-interface, x-client-id)
  S4->>S3: Injection lifeBudgetId si omis → budget.createEntry()
  S3->>S2: om.command (creation:true) + operationGuard + settlementGuard
  opt Dépense réglée sur projet (multi-passes SAVEPOINT)
    S2->>S1: SAVEPOINT rjs_apercu → PROC_FN_reglements / PROC_FN_ventilations → ROLLBACK
    S2->>S3: Rejeu déterministe (mêmes IDs) · si fund:true → part/overrun + MP_tasks.budgetGaugeCents
  end
  S2->>S1: BEGIN REPEATABLE READ → INSERT MQ_operations (1000) / MB_recurrences + M_journal + SY_creation_requests
  S1->>S1: Triggers M_TRIG_ver_* → M_versions O(1) + planRelecture sélectif 2-RTT + CHECK & 36 FK DEFERRABLE → COMMIT
  S3->>S4: Post-commit : withCapAlerts → Classe 4f (jamais bloquant)
  S4-->>S5: 201 Created { vueUtilisateur (1), pilotage (4a/4d/4f) }
  S2-->>S5: SSE event:change (userId, revision, clientId) + pg_notify inter-instances
  S5-->>S6: Onglet émetteur ignore son clientId · Autres onglets rechargent (cache RAM → 0 SQL)
```

### Matrice finie des 7 dimensions de conséquence pour « Dépenser 10 € »

| # | Dimension | Cas finis possibles | Strates déclenchées (`N3 → S1`) | Objets SQL écrits / relus | Conséquence exacte sur le système |
| :-: | --- | --- | --- | --- | --- |
| **1** | **Cadence** | **`once`** *(ponctuelle)* vs **`weekly\|monthly\|yearly`** *(récurrente)* | `N2 budget` → `M3 OM` → `M6 Temps` / `M9 Plafonds` | • `once` : `INSERT MQ_operations` (`op_*`)<br>• récurrente : `INSERT MB_recurrences` (`rec_*`) + `initRecurringCaps` → `M_EXT_L_plafond` sur `M_budget_caps` + bump `MB_budgets.revision` | • `once` : 1 ligne isolée<br>• récurrente : 0 `MQ_operations` avant règlement ; occurrences projetées par `M_EXT_0_series → M_FUNC_occurrences → M_EXT_1_flux` ; **piège** : peut incrémenter `MB_budgets.revision` en arrière-plan |
| **2** | **Statut** | **`planned`** *(prévue)* vs **`realized`** *(réglée)* | `N2 budget` (`realizedDateOf`) → `N3 bpm` | `MQ_operations.status`, `realizedDate`, `realizedAmountCents` | • `planned` : entre dans `resteAPayer`, `chargesPrevues`, `engage` (`PROC_MB_postes`), ouvre un point de clôture ; **0 impact** sur `resultatPeriode`<br>• `realized` : `realizedDate <= today()` (`422 FUTURE_REALIZATION`), entre dans `chargesRealisees` et baisse `resultatPeriode` de 10 € |
| **3** | **Destination** | **Budget de vie** vs **Projet · source `cycle`** vs **Projet · source `patrimoine`** | `N3 bpm` → `N2 budget` + `N2 financement` → `N1 core` (`MP_tasks`) | • Vie : `MQ_operations` (`taskId` interdit `422`)<br>• Projet : `MQ_operations` (`taskId` obligatoire) + `MP_tasks.{effectiveSpentCents,budgetGaugeCents}` | • Vie : pèse sur le cycle de `realizedDate`<br>• Projet `cycle` : verrouille `fundingSourceLocked` au 1er règlement ; `VIEW_MP_imputations` impute 10 € au cycle de `accountingDate` (`realizedDate <= accountingDate <= today()`) → pèse sur `projets.chargesReglees`, `resultatPeriode` et plafonds<br>• Projet `patrimoine` : **0 impact cycle ni plafond** (`capAlerts: []`) ; baisse **`bpm.patrimoineDisponible`** ; les lignes prévues restent ouvertes même après clôture du cycle |
| **4** | **Plafond de poste (`M_budget_caps`)** | **Poste non plafonné** vs **Plafonné sous seuil** vs **Plafonné dépassé** | `N3 routes` (`withCapAlerts`) → `M9` (`M_EXT_2_plafonds` / `PROC_MB_postes`) | Lecture `M_budget_caps` (ou `M_snapshot_items` si clos) | **Jamais bloquant** côté serveur ; retourne `capAlerts[]` en Classe `4f` (confirmation 2 temps côté Tampon) ; toujours `[]` sur projet `patrimoine` |
| **5** | **Régime tâche / enveloppe (`FN_`)** | **Hors régime** vs **Couvert par part** vs **Part/Enveloppe insuffisante (`fund=false`)** vs **Financement atomique (`fund=true`)** | `N2 financement` (`settlementGuard` / `fundSettlement`) → `M8 Enveloppes` → `N1 core` | Multi-passes `SAVEPOINT` sur `PROC_FN_{reglements,ventilations}` + éventuel `INSERT M_envelope_overruns` + `UPDATE MP_tasks` | • `fund=false` insuffisant → `422 FORBIDDEN_BY_RULE` (`task-share`) ou `422 OVERRUN_AUTHORIZATION_REQUIRED`<br>• `fund=true` : accorde part initiale (ou autorise dépassement tâche sans modifier part existante > 0) + dépassement global `'approved'` si plafond enveloppe franchi ; `MP_tasks.budgetGaugeCents = part - netPaid` (non bornée, peut être négative) ; **reste budgétaire temps (`FN_envelope_rules`) inchangé** |
| **6** | **État du cycle (`M7`)** | **Ouvert (`running`)** vs **En clôture (`to_close` + verrou)** vs **Clos** | `N3 bpm` (`operationGuard` / `M_EXT_G_verifierEcriture`) → `M7 Cycles` | Lecture `M_cycle_links`, `M_cycles`, `M_closures` | • Ouvert : libre<br>• En clôture (`bpm.verrouCycleSuivant=true`) : date `>= current.start` → `409 CYCLE_AWAITING_CLOSURE` (sauf `carried:true`) ; prévision dans cycle terminé → `409 CYCLE_IN_CLOSING` ; **dépense déjà réglée dans cycle terminé → AUTORISÉE**<br>• Clos : `409 PERIOD_CLOSED` (sur projet, c'est `accountingDate` qui est contrôlée, pas `realizedDate` !) |
| **7** | **Invalidation & Relecture (`S2/S1`)** | **Ponctuelle vie** vs **Récurrente vie** vs **Projet financé** | `M2 Stockage` (`M_TRIG_ver_*` → `M_versions` → `planRelecture` via `M_FUNC_graphe_sql`) | `M_versions(user_id, table)` incrémenté en O(1) ; `M_PROC_ouvrir_lots` 2-RTT | Seuls les lots dépendant des tables réellement écrites sont relus avant `COMMIT` (ex. pour `MQ_operations` seule, `periodes`, `monthly`, `projects`, `tasks`, `running`, `cycles`, `overruns` restent en RAM sans requête SQL) |

---

## 3. Définition systématique des 4 autres chaînes finies de propagation

### 3.1 Chaîne « Cycle, Verrou & Clôture irréversible » (`A2` → `A8` → `A7`)
1. **Détection temporelle (`S5 → N3 → M7`)** : dès que `today() > firstOpen.end`, `phase` bascule de `running` à `to_close` (`CYCLE.HORLOGE.LIRE`), `CYCLE.OUVRIR` matérialise les périodes manquantes dans `M_cycles` (`idCycle = MMMAA_NNNNN`), et `bpm.verrouCycleSuivant = true` active le double verrou (`CYCLE_AWAITING_CLOSURE` / `CYCLE_IN_CLOSING`).
2. **Collecte des points à arbitrer (`M7` DAG SQL)** : `M_EXT_0_points` (`UNION ALL` de 3 branches : opérations/occurrences ouvertes ou écartées + `M_envelope_overruns` ouverts + `M_envelope_requests` où `overrunId IS NULL`) alimente `M_EXT_2_points` → `PROC_CL_cloture_points`.
3. **Arbitrages pré-clôture (`CLOTURE.DECIDER`, `A8`)** : `M_EXT_L_reporter` inscrit/annule dans `M_closing_decisions` (`active` / `cancelled`). Borne finie : **24 cycles (`targets[0..23]`)** pour une ligne budgétaire ; **cycle immédiatement suivant (`targets[0]`) uniquement** pour un point `overrun`/`request`.
4. **Contrôles de cohérence (`closing-checks.mjs`)** : **3 bloquants** (`points` `percent === 100`, `integrity` exception = échec, `result` `preview.resultCents === netCents`), **1 avertissement** (`centers`), **2 informatifs** (`variances`, `late`).
5. **Finalisation atomique (`CLOTURE.FINALISER`, `A7`)** — en **une seule transaction `REPEATABLE READ`** :
   - Vérifie `requestKey`, `percent === 100` (`422 CLOSING_INCOMPLETE`), 0 bloquant (`422 CLOSING_INCOHERENT`), `expectedResultCents` (`409 CLOSING_PREVIEW_STALE`).
   - Matérialise `M_cycles` jusqu'à `index + 1`.
   - Écrit `M_closures` (24 colonnes scalaires + `sourceOperationIds text[]`, fige irrévocablement `M_cycle_links.anchorDay`/`startDate`).
   - Crée l'unique `PT_capitalizations` (`sourceKind = 'closure'`, même si le résultat est `0` ou négatif).
   - Exécute **`M_EXT_L_figer`** → `CALL "M_PROC_figer_instantane"` → persiste `M_snapshots` (36 métriques, bilan, parcours) et `M_snapshot_items` (`kind = 'cap'`, `kind = 'project'`). Bascule définitivement le cycle en mode **Live-or-Frozen** (`source: 'enregistré'`, `comparison[]` si une formule évolue plus tard).
   - Exécute **`M_EXT_L_cloturer`** → applique les reports glissants (`carriedFrom*`, `carried: true` pour franchir le verrou) et passe `M_closing_decisions` à `'applied'`.
   - Lève le verrou si aucune autre période antérieure ne reste ouverte → SSE `change` retire le bandeau de clôture sur tous les onglets.

### 3.2 Chaîne « Financement Projets, Tâches & Retours » (`A5` / `A6` / `A7`)
1. **Invariant absolu** : aucune opération sur `M_envelopes`, `M_envelope_requests`, `M_envelope_overruns` ou `PROJET.DEPASSEMENTS.FACTURER` ne crée de flux financier ni ne modifie `bpm.resultatPeriode` / `bpm.patrimoineDisponible`.
2. **Séparation Temps vs Trésorerie** : `PROJET.REGLES_COUT.MODIFIER` écrit `FN_envelope_rules` (`taskCostMode`, `hourlyRateCents`, `essential`) et invalide uniquement `PROC_FN_ventilations` en O(1) — le reste budgétaire d'une tâche dépend **exclusivement du temps**, jamais des achats réglés (suivis dans `MP_tasks.budgetGaugeCents`).
3. **Couplage fini Demandes ↔ Dépassements (`M8`)** :
   - `TACHE.BUDGET.DEMANDER` impose `ONE_ACCORD_PER_TASK` (`422`) et 1 demande ouverte max (`409`).
   - `TACHE.BUDGET.DECIDER` (`approve`) vérifie **2 révisions** (`M_envelope_requests.revision` + `MB_budgets.revision`) ; si `over > 0`, crée un `M_envelope_overruns` (`reason = 'ventilation'`, `pending`) et bascule la demande en **`awaiting-life`**.
   - `PROJET.DEPASSEMENT.DECIDER` (`approve` uniquement sur `1 pending` max par enveloppe) relève `ceilingCents` et approuve la demande liée — **cas limite concurrence** : si d'autres parts ont réduit le disponible entre-temps (`over > 0` persistant), le dépassement reste `approved` et la demande revient à **`pending` (`overrunId: null`) avec `notice`**.
   - `PROJET.DEPASSEMENTS.FACTURER` consolide en `'billed'` dans `M_envelopes.amountCents` uniquement les dépassements `'approved'` dont `!billingDate || billingDate <= today()` (sinon `422` + `nextBillingDate`), à **0 flux financier**.
4. **Pont `N1 core ↔ M8 Enveloppes` (Hooks & Gardes `M_EXT_`)** :
   - Passage d'une tâche à `status = 'done'` (`PUT /api/core/tasks/:id`) → **`M_EXT_H_RetourTacheTerminee`** déclenche `M_envelope_returns` en revenu sur le budget de vie et verrouille le retour (`entryId != null`). *(Si la tâche est déjà `done` au moment de `TACHE.RETOUR.CONFIGURER`, déclenchement immédiat dans la même transaction.)*
   - Changement de `projectId` sur tâche financée → bloqué par **`M_EXT_G_DeplacementTacheFinancee`**.
   - Renommage projet noyau → **`M_EXT_H_SyncNomBudgetSurProjet`** synchronise `MB_budgets.name`.
5. **Abandon atomique (`PROJET.ABANDONNER`, `A7`)** : `FUNC_FN_abandon` calcule le plan 8 étapes (trim/annulation chronologique `approved` overruns → refus `pending` overruns → annulation requests/returns/planned ops → troncature récurrences au dernier réglé → ramène `M_envelopes.amountCents` au réglé + trace `M_envelope_abandonments` → statut `abandoned`, écritures/tâches verrouillées). `PROJET.REPRENDRE` rouvre `active` sans restaurer l'ancien état.

### 3.3 Chaîne « Patrimoine, Capitalisation & Projection `M10b` » (`A3` / `A5` / `A7`)
1. **Trois chiffres patrimoniaux orthogonaux** (`M4` formules) :
   - `bpm.patrimoineConstitue` = `stockOuverture + resultatsCapitalises - prelevementsAvant` (photo fin cycle précédent, C09).
   - `bpm.patrimoineDisponible` = `stockOuverture + resultatsCapitalises - prelevementsCumules` (à date, hors résultat du cycle en cours).
   - `bpm.patrimoineFinPeriode` = `patrimoineConstitue + resultatPeriode - prelevementsProjets`.
2. **Gel du point de départ (`M_EXT_G_PointDepartFige`)** : `openingStock` / `openingDate` non modifiables après 1re pose (`409 FROZEN_FIELD`) ; seule la correction administrée écrit `PT_corrections` (auditée).
3. **Double verrou sur `VISION.MODIFIER` (`A7`)** : mute atomiquement `CL_bpm_compositions`, `MB_budgets` (`savingsTarget`, `surplus`) et `PT_patrimoines` (si `wealthTarget`, vérifie aussi `PT_patrimoines.revision`).
4. **Simulateur `M10b` (`PROJECTION.CALCULER`, `A3`, 0 écriture)** :
   - `annualReturnPct === null` sans `rate` → `status: 'missing-hypothesis'` (`null ≠ 0`).
   - Objectifs **consommateurs** (`etudes`, `achat`, `autre`) déduisent le capital ajusté d'inflation ; objectifs **réservants** (`retraite`, `securite`, `transmission`) verrouillent une réserve avec passe **LIFO `recheckReservations()`** pouvant marquer `revised: true`.
   - `extra ≠ 0` produit `baseline` + `difference[]` ; `closures.length >= 2` active `comparison` sur moyenne réelle.

### 3.4 Chaîne « Pilotage Global, Formules & Réglages (`userId: null`) » (`A8` / `N0`)
1. Toute mutation sur `REG_parameters` (`chub.interfaceActive`, seuils, paramètres de calcul) ou `M_formules` s'exécute sur **`SYSTEM_PARTITION ('')`** avec `expectedRevision >= 0`.
2. **Effets dérivés synchrones dans la même transaction PostgreSQL** :
   - Si `key = 'chub.interfaceActive'` → `requetesSyncChubInterface` appelle **`CALL "M_PROC_activer_interface"($1)`** sur `M_interfaces` (index unique partiel `WHERE actif`, trigger `M_versions('*', 'M_interfaces')`).
   - Si changement de formule/paramètre lié à un traitement → trigger SQL recompile sélectivement la fonction PL/pgSQL `@formule` (`STABLE`, `jit = off`, `force_generic_plan`) dans `M_traitements`.
3. **Propagation globale** : `systemChanged === true` déclenche un **SSE global `{ userId: null, module: 'administration' }`** + `pg_notify('rjs_changes_<schema>')`. Chaque partition utilisateur compare `precedente.parameters !== part.view.parameters` et rafraîchit proprement son cache Étage 1.

---

## 4. Mécanique unifiée de fin de chaîne (`S2 N-1 → S1 SQL → SSE`)

Toutes les écritures (`A5`–`A8`) partagent **exactement la même mécanique ACID de sortie** :
1. **Audit `UNTRACKED_WRITE`** (`om.command` compare par `isDeepStrictEqual` toute mutation hors `om.create`/`om.update`).
2. **Verrou système & concurrence optimiste** : `BEGIN ISOLATION LEVEL REPEATABLE READ` → `SELECT 1 FROM "M_partitions" WHERE user_id = '' AND revision = $2 FOR SHARE` → incrément `M_partitions.revision` (jusqu'à **12 rejeux automatiques** sur `PERSISTENCE_CONFLICT` / `40001` / `40P01`).
3. **Multi-passes brouillon** : jusqu'à **24 `SAVEPOINT rjs_apercu`** dans la même `UniteSql` pour évaluer les gardes SQL sans jumeau de calcul JS.
4. **Invalidation O(1) & Relecture sélective 2-RTT** : écritures groupées (`unnest`/`jsonb_array_elements`) → `M_TRIG_ver_ins/upd/del/trunc` incrémentent `M_versions` en O(1) → `planRelecture` consulte `M_FUNC_graphe_sql` et ne relit en **2 RTT** (`M_PROC_ouvrir_lots` trié alphabétiquement anti-deadlock + `FETCH ALL; CLOSE;`) que les lots touchés → `COMMIT` valide les **36 FK composites `DEFERRABLE`**, les `CHECK` et les index uniques partiels.
5. **Persistance asynchrone & diffusion temps réel** : file coalescente `apresLecture` par `(userId, day, procedure)` pour `<SEC>_res_*`/`M_empreintes`/`M_lancements` ; diffusion SSE locale + `pg_notify` ; déduplication par `x-client-id` côté onglet émetteur ; debounce `250 ms` (ou `visibilitychange`) côté autres onglets.


---

## 5. Matrice d'invalidation `Table écrite → M_versions → planRelecture (2-RTT)` (`S1` / `S2`)

Lors d'un `COMMIT`, `M_TRIG_ver_*` incrémente `M_versions(user_id, table_name)` en O(1) et `planRelecture` consulte `M_FUNC_graphe_sql` pour ne relire que le sous-ensemble minimal de lots impactés :

| Table(s) SQL écrite(s) (`S1`) | Compteur `M_versions` touché | Lots SQL relus avant `COMMIT` (2-RTT) | Lots épargnés en RAM (`0` SQL) |
| --- | --- | --- | --- |
| `MQ_operations` *(vie ponctuelle)* | `(user_id, 'MQ_operations')` | `operations`, `postings`, `echeances`, `sommesPeriodes`, `postes`, `postesTotaux`, `vie*`, `cloturePoints`, `bilans*` | `periodes`, `monthly`, `projects`, `tasks`, `running`, `cycles`, `overruns`, `fnEnveloppes` |
| `MB_recurrences` *(+ `M_budget_caps` via `initRecurringCaps`)* | `(user_id, 'MB_recurrences')` + `M_budget_caps` | `monthly`, `echeances`, `sommesPeriodes`, `perspectives`, `postes`, `postesTotaux`, `vie*` | `periodes`, `projects`, `tasks`, `running`, `overruns` |
| `M_budget_caps` *(seule, via `PLAFONDS.DEFINIR`)* | `(user_id, 'M_budget_caps')` | `postes`, `postesTotaux`, `vie*` *(cycles ouverts uniquement ; cycles clos inchangés via `M_snapshots`)* | `operations`, `echeances`, `sommesPeriodes`, `projects`, `tasks`, `running`, `periodes` |
| `FN_envelope_rules` *(via `REGLES_COUT.MODIFIER`)* | `(user_id, 'FN_envelope_rules')` | `fnVentilations`, `projects` | `operations`, `postes`, `sommesPeriodes`, `periodes`, `running`, `cloture*` |
| `M_envelopes` / `M_envelope_{requests,overruns,returns}` | `(user_id, 'M_envelope*')` | `fnEnveloppes`, `fnVentilations`, `fnReglements`, `fnAbandon`, `projects`, `overruns`, `cloturePoints`, `vieFinancement` | `monthly`, `running`, `periodes` |
| `M_closures` + `PT_capitalizations` + `M_snapshots` *(Clôture)* | `(user_id, 'M_closures' / 'PT_capitalizations' / 'M_snapshots' / 'M_cycles')` | **Large invalidation** : `periodes`, `cycles`, `running`, `cloture*`, `bilans*`, `postes`, `vie*`, `perspectives` | `projects`, `tasks`, `monthly` *(si inchangés)* |
| `PT_patrimoines` / `PT_life_goals` | `(user_id, 'PT_*')` | `running`, `perspectives`, `vieResultats`, `progressionExcedent` | `operations`, `postes`, `fn*`, `cloturePoints`, `periodes` |
| `REG_parameters` / `M_formules` / `M_interfaces` *(Admin)* | **`('*', table)` (partition système)** | Recompilation sélective `@formule` + invalidation cache Étage 1 de **tous les utilisateurs** + SSE `userId: null` | `M_interfaces` lue hors cache LRU (`< 1 ms`) |

## 6. Ordre déterministe des gardes à l'intérieur d'une commande (`S4 → S1`)

Toute écriture (`A5`–`A8`) traverse **exactement 7 barrières dans cet ordre strict** (tout rejet stoppe immédiatement sans écriture partielle) :
1. **Barrière HTTP / Sécurité (`S4`)** : `Host`, `Origin`/`Sec-Fetch-Site`, `Content-Type: application/json`, `BODY_LIMIT` (`403`/`413`/`415`), session (`401`), droits RBAC (`403`).
2. **Barrière Résolution `CHUB` & Validation syntaxique (`S4`/`S3`)** : existence de la demande (`404`), paramètres de chemin (`400`), validation types/dates civiles/montants `> 0` (`400 VALIDATION`).
3. **Barrière Idempotence (`S2` `M3`)** : contrôle `requestKey` (`8..200`) et empreinte SHA-256 dans `SY_creation_requests` (`200 replayed:true` ou `409 IDEMPOTENCY_CONFLICT`).
4. **Barrière Propriété & Concurrence optimiste (`S2` `M3`)** : isolation partition `user_id` (`404 NOT_FOUND`) + vérification `expectedRevision(s)` (`409 STALE_VERSION`).
5. **Barrière Gardes Métier & Transitions (`S3` + `M_EXT_G_*` + `M_transitions`)** : `assertOpenDates` (`409 PERIOD_CLOSED`), verrou cycle (`409 CYCLE_AWAITING_CLOSURE` / `CYCLE_IN_CLOSING`), `realizedDate <= today()` (`422 FUTURE_REALIZATION`), `M_EXT_G_PointDepartFige` (`409 FROZEN_FIELD`), `M_EXT_G_DeplacementTacheFinancee` (`422`), transitions légales OM (`422`), `settlementGuard` via `SAVEPOINT` (`422 task-share` / `OVERRUN_AUTHORIZATION_REQUIRED`).
6. **Barrière Audit & Intégrité Relationnelle (`S2` / `S1`)** : `UNTRACKED_WRITE` (`500`), `P2`/`P5` (`500`), puis au `COMMIT` : 56 `CHECK`, index uniques partiels (`409 UNIQUENESS_VIOLATION`) et **36 FK composites `DEFERRABLE`**.
7. **Post-Commit non bloquant (`S3` / `S4`)** : `withCapAlerts` (`4f`), file coalescente `apresLecture`, diffusion SSE + `pg_notify`.
