---
titre: Anatomie de la table de communication pivot et du modèle SQL 360°
courant: Table pivot et modèle SQL 360°
chapeau: Spécification complète des trois tables du pivot dans le schéma Operations, des sept blocs de champs d’EP_OUT_tool_states, du cycle de vie verrouillé par trigger SQL et des trois fonctions PostgreSQL 17 qui assurent la consolidation 360° sans aucun calcul JavaScript.
image: une table centrale structurée en sept compartiments typés, encadrée par son registre de capacités et son journal chronologique, où PostgreSQL assemble douze tables en temps réel
pieces: `EP_OUT_tool_states`, `EP_OUT_tool_capabilities`, `EP_OUT_tool_state_history`, `FUNC_EP_OUT_pivot_360`, `FUNC_EP_OUT_avancement_familles`, `FUNC_EP_OUT_matrice_croisee_n2`, `M_transitions`, `M_states`
---
## Trois tables dédiées dans le schéma `"Operations"`

La zone d’échange pivot est portée par **trois tables** du schéma `"Operations"` (Moteur `#2`), créées par `api/src/modules/exploitation/schemas.mjs` et détenues en écriture exclusive P2 par `ops-etats-outils` :

1. **`"Operations"."EP_OUT_tool_states"`** *(préfixe `tst`, collection `toolStates`)* : **une ligne unique par `toolCode` et par locataire** (`INDEX UNIQUE (user_id, toolCode)`). Elle constitue le tableau d’échange instantané entre le Programme et chaque outil d’exploitation.
2. **`"Operations"."EP_OUT_tool_capabilities"`** *(préfixe `tcp`, collection `toolCapabilities`, FK `toolStateId`)* : **registre granulaire des fonctionnalités, services N2, sondes, runbooks et exigences de conformité** attendus et livrés pour chaque outil.
3. **`"Operations"."EP_OUT_tool_state_history"`** *(préfixe `tse`, collection `toolStateEvents`, FK `toolStateId`)* : **journal chronologique append-only** de toutes les communications entrantes et sortantes (`actorSide`, `dataOrigin`, `eventType`, phase/santé avant→après, charge utile).

{{figure: anatomie-table-communication-pivot | Anatomie en sept blocs de la table de communication pivot EP_OUT_tool_states et de ses deux tables satellites. :: Chaque bloc possède une responsabilité claire et des types PostgreSQL stricts ; aucun champ critique n’est laissé dans un JSON non validé.}}

:::detail Clés Pivots `PF-*` (section)
`api/src/modules/exploitation/schemas.mjs` (`PF-J2S-0895`) ; `ops-etats-outils` (`PF-J2N-0140`) — Onglet(s) : `04d_J2_m_shell`, `04c_J2_MW_N2_Exp_Forge`.
:::

## Les sept blocs fonctionnels de `"Operations"."EP_OUT_tool_states"`

| Bloc | Champs PostgreSQL | Producteur principal | Consommateurs N2 |
|---|---|---|---|
| **A · Identité & Provenance** | `toolCode`, `toolTitle`, `familyCode`, `subFamily`, `toolRole`, `routePath`, `chubPrefix`, `schemaName`, `contractVersion`, `dataOrigin` (`simule\|reel\|mixte`), `simulatedScenario`, `n2ProviderModuleId`, `n2ProviderConnected`, `contractCompletenessPct` | Programme & N2 `*-sync` | Tous les N2 + Portail |
| **B · Pilotage Programme** | `programId`, `projectId`, `projectCode`, `deliverableId`, `deliverableCode`, `streamCode`, `ownerRole`, `toolVersion`, `targetVersion`, `targetMaturity`, `currentMaturity`, `lifecyclePhase`, `progressPct`, `plannedFeaturesCount`, `completedFeaturesCount`, `programNotes`, `nextMilestone`, `nextMilestoneDate`, `programUpdatedAt` | `Pilotage_Programme` (`PILOTER`, `PHASE`) | `ops-gouvernance`, N2 `*-sync` |
| **C · Qualité & Conformité** | `chubCompliancePct`, `sqlCompliancePct`, `testCoveragePct`, `docSyncStatus`, `securityAuditStatus`, `isolationStatus`, `ciPipelineStatus`, `lastReleaseAt` | N2 `*-sync` & CI | `ops-gouvernance` (Porte 8/8, `PRG_gaps`) |
| **D · Santé Live & SLO** | `operationalStatus`, `healthStatus`, `healthSummary`, `reportedVersion`, `reportedProgressPct`, `availabilityPct`, `sloTargetPct`, `errorBudgetRemainingPct`, `latencyP95Ms`, `errorRatePct`, `activeInstancesCount`, `capabilitiesDeclared[]`, `capabilitiesActive[]`, `blockers[]`, `alertsCount`, `lastEventNature`, `lastEventAt`, `lastReportedBy`, `lastHeartbeatAt` | N2 `*-sync` (`COMMUNIQUER`, `BATTEMENT`, `BLOCAGES`) | `ops-savoir`, `ops-tickets`, `ops-mco`, `ops-gouvernance` |
| **E · Métriques Famille** | `familyMetrics` (`jsonb` **strictement validé** par `validerMetriquesFamille()` sur les `48` champs typés des 5 familles) | N2 `*-sync` unique | Tous les N2 Pilotage + SQL |
| **F · Directives Programme** | `programDirectives` (`jsonb` : `requestedActions[]`, `requiredCapabilities[]`, `maintenanceWindow`, `freezeActive`, `priorityNote`) | `Pilotage_Programme` (`PILOTER`) | N2 `*-sync` (`DIRECTIVES.LIRE`) |
| **G · Réconciliation** | `toolPayload`, `syncDirection` (`programme\|outil\|systeme_n2\|simulateur`), `hasDiscrepancy`, `discrepancyNote` | `ops-etats-outils` & SQL 360° | Cockpit, Comité, Audit |

:::detail Clés Pivots `PF-*` (section)
`ops-gouvernance` (`PF-J2N-0241`) ; `PRG_gaps` (`PF-J2M-0719`) ; `ops-savoir` (`PF-J2N-0163`) ; `ops-tickets` (`PF-J2N-0314`) ; `ops-mco` (`PF-J2N-0367`) ; `validerMetriquesFamille` (`PF-J2S-1000`) ; `ops-etats-outils` (`PF-J2N-0140`) — Onglet(s) : `04c_J2_MW_N2_Exp_Forge`, `04e_J2_Moteur2_Prg_Ops`, `04d_J2_m_shell`.
:::

## Cycle de vie verrouillé en base (`M_transitions` · `SQLSTATE 23514`)

La progression de création et d’exploitation de chaque outil (`EP_OUT_tool_states.lifecyclePhase`) est inscrite dans `M_states` et verrouillée directement dans PostgreSQL 17 par le trigger `M_TRIG_transition_lifecyclePhase` (`api/src/modules/exploitation/etats.mjs`) :

| Phase courante | Transitions autorisées en base (`UPDATE`) | Maturité par défaut | Interdictions bloquées (`23514`) |
|---|---|---|---|
| `non_demarre` | `conception` | `L0_concept` | Saut direct vers `developpement` ou `operationnel` |
| `conception` | `developpement`, `non_demarre` | `L1_specifie` | Saut direct vers `qualification` ou `operationnel` |
| `developpement` | `integration`, `conception` | `L1_specifie` | Passage direct en production sans intégration/qualification |
| `integration` | `qualification`, `developpement` | `L2_prototype` | Saut direct vers `operationnel` |
| `qualification` | `operationnel`, `integration`, `developpement` | `L2_prototype` | Passage en `deprecie` sans mise en service préalable |
| `operationnel` | `maintenance`, `qualification`, `deprecie` | `L3_operationnel` | Retour arrière sauvage vers `non_demarre` |
| `maintenance` | `operationnel`, `qualification`, `deprecie` | `L3_operationnel` | Retour arrière vers `conception` |
| `deprecie` *(terminal)* | `maintenance` *(réactivation contrôlée uniquement)* | `L3_operationnel` | Saut direct vers `operationnel` |

:::detail Clés Pivots `PF-*` (section)
`M_transitions` (`PF-J2M-0668`) ; `M_states` (`PF-J2M-0649`) ; `M_TRIG_transition_lifecyclePhase` (`PF-J2M-1120`) ; `api/src/modules/exploitation/etats.mjs` (`PF-J2S-0903`) — Onglet(s) : `04e_J2_Moteur2_Prg_Ops`, `04d_J2_m_shell`.
:::

## Moteur de consolidation 100 % PostgreSQL 17 (zéro calcul JS)

Conformément à la règle absolue du socle (`controle:calculs-js = 0`), **aucune agrégation métier n’est calculée en JavaScript**. Les trois fonctions SQL de `base-de-donnees/installation/ops-n2-moteur2.sql` croisent en direct la table pivot avec l’ensemble des tables des deux schémas `"Program"` et `"Operations"` :

1. **`FUNC_EP_OUT_pivot_360`** *(lecture nommée `expOutilsPivot`, invalidation O(1))* : relie chaque ligne de `EP_OUT_tool_states` aux capacités (`EP_OUT_tool_capabilities`), aux tables `PRG_*`, aux tickets (`EP_TCK_tickets`, `EP_INC_tickets`), au MCO (`EP_MCO_tasks`, `EP_MCO_runs`) et au savoir (`PRG_kb_articles`, `PRG_attachments`, `EP_OUT_tools`). Elle calcule nativement en SQL `effectiveProgressPct`, `consolidatedHealth` (`crit`/`warn`/`ok`/`unknown`), `hasDiscrepancy` + `discrepancyReason` (écart de version, d’avancement `>= 15` pts ou contradiction statut/incident), `sloBreached`, `isStale` (`> 7` j) et `readinessScorePct` (`0..100`).
2. **`FUNC_EP_OUT_avancement_familles`** *(lecture nommée `expOutilsAvancementFamilles`)* : agrège `FUNC_EP_OUT_pivot_360` pour chacune des **5 familles** et produit une ligne globale (`id = 'global'`) exposant les compteurs `toolsReal` vs `toolsSimulated`, `toolsProviderConnected`, `avgAvailabilityPct`, `avgCompliancePct`, `avgContractCompletenessPct`, `capabilitiesOperational/Total` et `familyHealth`.
3. **`FUNC_EP_OUT_matrice_croisee_n2`** *(appel direct SQL lecture seule)* : restitue pour un outil donné la liste détaillée des enregistrements reliés dans chacun des 4 domaines N2 (`ops-gouvernance`, `ops-tickets`, `ops-mco`, `ops-savoir`) afin d’alimenter la fiche 360° `CHUB.OPS.ETATS_OUTILS.DETAIL_360`.

:::retenir
La table `EP_OUT_tool_states` n’est ni un sac JSON opaque ni un simple indicateur feu tricolore : c’est un **contrat relationnel strict à 7 blocs**, audité dans `EP_OUT_tool_state_history`, détaillé par capacité dans `EP_OUT_tool_capabilities` et consolidé en 360° à 100 % en PostgreSQL 17.
:::

:::detail Clés Pivots `PF-*` (section)
`ops-n2-moteur2.sql` (`PF-J2N-0351`) ; `FUNC_EP_OUT_pivot_360` (`PF-J2N-0356`) ; `EP_OUT_tool_states` (`PF-J2M-0713`) ; `EP_OUT_tool_capabilities` (`PF-J2M-0711`) ; `EP_TCK_tickets` (`PF-J2M-0710`) ; `EP_INC_tickets` (`PF-J2M-0691`) ; `EP_MCO_tasks` (`PF-J2M-0697`) ; `EP_MCO_runs` (`PF-J2M-0696`) ; *+11 autre(s) clé(s) en récapitulatif* — Onglet(s) : `04c_J2_MW_N2_Exp_Forge`, `04e_J2_Moteur2_Prg_Ops`.
:::
