---
titre: Cycle de vie, bascule simulé → réel et consolidation SQL
chapeau: Transitions verrouillées de EP_OUT_tool_states, simulation de conception, protection des données réelles, directives descendantes et 3 moteurs SQL 360°.
pieces: EP_OUT_tool_states, M_transitions, FUNC_EP_OUT_pivot_360, FUNC_EP_OUT_avancement_familles, FUNC_EP_OUT_matrice_croisee_n2
---

## Cycle de vie verrouillé par `M_transitions` (`8` phases)

La colonne `EP_OUT_tool_states.lifecyclePhase` suit une progression industrielle en **8 phases** verrouillée par trigger PostgreSQL (`SQLSTATE 23514`, `api/src/modules/exploitation/etats.mjs`) :

`non_demarre → conception → developpement → integration → qualification → operationnel → maintenance → deprecie`

Des retours encadrés sont autorisés entre étapes voisines (ex. `qualification → integration | developpement`, `operationnel ↔ maintenance`, `deprecie → maintenance` en cas de réactivation), mais tout saut brutal (ex. `non_demarre → operationnel`) est rejeté par la base. Chaque transition via `CHUB.OPS.ETATS_OUTILS.PHASE.TRANSITIONNER` exige `expectedRevision`, met à jour la maturité `L0_concept..L4_eprouve_officiel` et inscrit un événement `jalon` dans `EP_OUT_tool_state_history`.

## Mode conception simulé et bascule protégée `simule → reel`

Tant que les futurs modules N2 spécialisés d’une famille ne sont pas encore raccordés, `CHUB.OPS.ETATS_OUTILS.SIMULER` injecte via `genererSimulationSuiteOutils` un jeu déterministe et réaliste de **11 outils** (5 familles + capacités détaillées) selon **3 scénarios** :

- **`nominal_complet`** : suite complète opérationnelle à `100 %` sans alerte ;
- **`montee_v2_en_cours`** (défaut) : reflet fidèle de l’avancement progressif des chantiers V2 ;
- **`tension_exploitation`** : injecte dérive YAML, secret expirant `< 14 j`, rituel en retard et blocage Game Day pour éprouver l’ensemble des alertes 360°.

La bascule vers le réel obéit à deux garanties fortes :

1. **Bascule automatique `simule → reel`** : dès qu’un vrai fournisseur N2 appelle `COMMUNIQUER` ou `BATTEMENT` avec `dataOrigin = 'reel'`, la fiche passe en `dataOrigin = 'reel'`, `n2ProviderConnected = true`, vide `simulatedScenario` et journalise un événement `bascule_reel`.
2. **Protection anti-écrasement** : le paramètre `opsEtatsOutils.protegerDonneesReellesContreSimulation` (actif par défaut) garantit qu’une relance ultérieure du simulateur ignore tout outil ou capacité déjà passé en `reel` (`ignoresReels`), sauf demande explicite `forcerRemplacementReel = true`.

## Volet descendant (`programDirectives`) et détection d’écarts

L’échange est réellement **bidirectionnel** : le Programme pilote ses attendus (`targetVersion`, `targetMaturity`, `nextMilestone`, `programDirectives`: `requestedActions`, `requiredCapabilities`, `maintenanceWindow`, `freezeActive`, `priorityNote`) que chaque futur N2 relit en une requête via **`CHUB.OPS.ETATS_OUTILS.DIRECTIVES.LIRE`**.

À chaque mise à jour (côté Programme ou côté Outil), `detecterEcartProgrammeOutil` et PostgreSQL vérifient quatre causes de divergence (`hasDiscrepancy`) : version remontée différente de la version attendue, écart d’avancement supérieur ou égal au seuil (`seuilEcartAvancementPct = 15 %`), contradiction entre `lifecyclePhase = 'operationnel'` et statut `bloque`/`hors_ligne`, ou santé `ok` contredite par des tickets critiques ou échecs MCO.

## Les trois moteurs SQL de consolidation (`ops-n2-moteur2.sql`)

| Procédure / Fonction SQL | Lecture nommée | Consolidation effectuée en PostgreSQL 17 |
| --- | --- | --- |
| **`FUNC_EP_OUT_pivot_360`** | `epOutPivot` | Croise `EP_OUT_tool_states` + `EP_OUT_tool_capabilities` avec `PRG_*`, `EP_TCK_tickets`, `EP_INC_tickets`, `EP_MCO_tasks/runs`, `PRG_kb_articles` et `EP_OUT_tools`. Calcule `consolidatedHealth`, `sloBreached`, `isStale` (`> 7 j`), `hasDiscrepancy` et `readinessScorePct` (`0..100`) |
| **`FUNC_EP_OUT_avancement_familles`** | `epOutAvancementFamilles` | Agrège `FUNC_EP_OUT_pivot_360` pour chacune des 5 familles **plus une ligne `'global'`** (`toolsReal`, `toolsSimulated`, `weightedFeaturesPct`, `avgCompliancePct`, `avgContractCompletenessPct`, `familyHealth`) |
| **`FUNC_EP_OUT_matrice_croisee_n2`** | Appel direct SQL | Liste jusqu’à 200 objets liés à un outil sur les **4 domaines N2** (`ops-gouvernance`, `ops-tickets`, `ops-mco`, `ops-savoir`) pour la fiche détail 360° |
