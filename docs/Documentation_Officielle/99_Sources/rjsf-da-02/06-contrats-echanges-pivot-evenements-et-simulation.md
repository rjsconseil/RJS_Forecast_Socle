---
titre: Contrats d’échange — Table pivot, bus d’événements, RBAC et simulation
courant: Contrats Pivot, OPS-EVENT, RBAC et simulation
chapeau: Synthèse normative des deux protocoles universels de la Jambe 2 (RJSF-TOOL-EXCHANGE-1.0 sur la table pivot EP_OUT_tool_states et RJSF-OPS-EVENT v1.0 sur CHUB.OPS.EMETTRE), de la matrice RBAC sur cinq rôles et du cycle simulation → réel.
image: deux contrats complémentaires formant le langage commun de toute la Jambe 2 — le premier photographie l’état vivant des outils, le second transporte les événements et les actions
pieces: `EP_OUT_tool_states`, `EP_OUT_tool_capabilities`, `EP_OUT_tool_state_history`, `FUNC_EP_OUT_pivot_360`, `FUNC_EP_OUT_avancement_familles`, `CHUB.OPS.ETATS_OUTILS.COMMUNIQUER`, `CHUB.OPS.ETATS_OUTILS.PILOTER`, `CHUB.OPS.ETATS_OUTILS.SIMULER`, `CHUB.OPS.EMETTRE`
---
## Deux contrats complémentaires pour tout gouverner

L’ensemble des échanges normalisés de la Jambe 2 repose sur **deux contrats versionnés, strictement typés et vérifiés en base**, qui se complètent sans jamais se recouvrir :

{{figure: protocoles-echanges-table-pivot-event | Articulation entre le contrat d’état RJSF-TOOL-EXCHANGE-1.0 (table pivot) et le contrat d’événement RJSF-OPS-EVENT v1.0 (guichet CHUB.OPS.EMETTRE). :: Le premier consolide l’état courant et les directives de chaque outil ; le second transporte les événements discrets (bugs, alertes, incidents, preuves, savoir) émis par les outils, les humains ou les agents IA.}}

:::detail Clés Pivots `PF-*` (section)
`PF-J2N-0001..PF-J2N-1055` (04c_J2_MW_N2_Exp_Forge) — Onglet(s) : `04c_J2_MW_N2_Exp_Forge`.
:::

## Contrat 1 · `RJSF-TOOL-EXCHANGE-1.0` (Zone d’échange pivot)

Défini dans `shared/produit/contrat-echange-outils.mjs` et détaillé champ par champ dans {{DE-03 § 3}}, ce contrat structure la zone d’échange portée par `ops-etats-outils` dans `"Operations"` autour de **trois tables PostgreSQL 17** :

1. **`"Operations"."EP_OUT_tool_states"`** (`1` ligne unique par `toolCode` et par locataire) organisée en **7 blocs normatifs** : **A** Identité & Provenance (`dataOrigin`: `simule|reel|mixte`, `n2ProviderModuleId`, `contractCompletenessPct`), **B** Pilotage Programme (`projectId`, `deliverableId`, `lifecyclePhase`, jalons), **C** Qualité & Conformité (CHUB, SQL, tests, doc, sécurité, isolation, CI), **D** Santé Live & SLO (`availabilityPct`, `sloTargetPct`, `errorBudgetRemainingPct`, `latencyP95Ms`, `blockers[]`), **E** `familyMetrics` (`jsonb` validé sur les **`48` champs typés des 5 familles**), **F** `programDirectives` (`requestedActions`, `requiredCapabilities`, `maintenanceWindow`, `freezeActive`, `priorityNote`), **G** Réconciliation (`hasDiscrepancy`, `discrepancyNote`).
2. **`"Operations"."EP_OUT_tool_capabilities"`** : suivi granulaire par capacité/service N2 attendu et livré.
3. **`"Operations"."EP_OUT_tool_state_history"`** : journal chronologique append-only de tous les échanges et transitions (`bascule_reel`, `simulation`, `communication_outil`, `pilotage_programme`).

- **Consolidation 100 % SQL (`0` calcul JS)** : `FUNC_EP_OUT_pivot_360` (`expOutilsPivot`), `FUNC_EP_OUT_avancement_familles` (`expOutilsAvancementFamilles`) et `FUNC_EP_OUT_matrice_croisee_n2` croisent en direct **12 tables** de `"Program"` et `"Operations"` pour calculer `effectiveProgressPct`, `consolidatedHealth`, `hasDiscrepancy`, `sloBreached`, `isStale` et `readinessScorePct`.
- **Surface CHUB** : **`16` demandes `CHUB.OPS.ETATS_OUTILS.*`** (référence complète dans l’Annexe B de `RJSF-DE-03`), plus `6` réglages `M_app_module_params`.

:::detail Clés Pivots `PF-*` (section)
`shared/produit/contrat-echange-outils.mjs` (`PF-J2S-0901`) ; `ops-etats-outils` (`PF-J2N-0140`) — Onglet(s) : `04d_J2_m_shell`, `04c_J2_MW_N2_Exp_Forge`.
:::

## Contrat 2 · `RJSF-OPS-EVENT v1.0` (Bus d’événements & boucle IA)

Porté par `ops-tickets` (`CHUB.OPS.EMETTRE`, hook P6 `onOpsEvent`), ce contrat offre **un format de sortie universel** lisible de la même manière par le Pilotage Programme quel que soit l’émetteur (un outil N3, un synchroniseur `*-sync`, un opérateur humain, un script CI ou un **agent IA**) :

| Nature `RJSF-OPS-EVENT` | Usage principal | Effet automatique dans le Pool N2 #1 |
|---|---|---|
| **`bug`** | Défaut logiciel ou régression détectée (y compris sur `PRG-00` lui-même) | Crée ou déduplique un ticket `EP_TCK_tickets`, trace `lastEventNature` dans `EP_OUT_tool_states`. |
| **`evolution`** | Demande d’amélioration ou nouveau besoin fonctionnel | Enregistre la demande suivie dans le backlog du programme et la lie à l’outil cible. |
| **`incident`** | Dégradation ou panne de service en production | Ouvre un incident P1/P2 rattaché au runbook `I-01..I-12`, déclenche le calcul SLA/MTTR. |
| **`alerte`** | Franchissement de seuil (métrique, SLO, 3-2-1, nuit KO) | Déclenche l’alerte consolidée, la mise à jour santé et l’escalade vers MCO si critique. |
| **`rapport_execution`** | Compte-rendu de déploiement, tâche cron MCO ou contrôle nuit | Journalise le run, met à jour la fraîcheur et valide la continuité opérationnelle. |
| **`preuve_terrain`** | Résultat de Game Day, restauration PRA, audit ou banc de charge | Alimente `PRG_evidences` dans `ops-gouvernance` pour la Porte de promotion 8/8. |
| **`connaissance`** | Post-mortem, procédure validée ou leçon apprise | Prépare ou publie un article révisé dans la Base KB (`ops-savoir`). |

:::detail Clés Pivots `PF-*` (section)
`ops-tickets` (`PF-J2N-0314`) ; `CHUB.OPS.EMETTRE` (`PF-J2S-0026`) ; `EP_TCK_tickets` (`PF-J2M-0710`) ; `EP_OUT_tool_states` (`PF-J2M-0713`) ; `PRG_evidences` (`PF-J2M-0718`) ; `ops-gouvernance` (`PF-J2N-0241`) ; `ops-savoir` (`PF-J2N-0163`) — Onglet(s) : `04c_J2_MW_N2_Exp_Forge`, `04d_J2_m_shell`, `04e_J2_Moteur2_Prg_Ops`.
:::

## Matrice RBAC sur 5 rôles et souveraineté de pilotage

L’extension P6 `opsRbacVerifier` (`shared/produit/rbac-ops.mjs`) sépare rigoureusement qui peut **observer**, qui peut **communiquer des faits** et qui peut **piloter/promouvoir** :

| Rôle OPS | Lecture 360° | `etats_outils.communiquer` & `OPS.EMETTRE` | `etats_outils.piloter`, `PHASE`, Porte 8/8, `SIMULER` |
|---|:---:|:---:|:---:|
| **`admin_programme`** | Oui | Oui | **Oui** |
| **`chef_projet`** | Oui | Oui | **Oui** |
| **`exploitant_mco`** | Oui | Oui | Non (`403`) |
| **`agent_ia`** | Oui | Oui *(faits, bugs, preuves, états)* | Non (`403` · jamais de promotion souveraine) |
| **`observateur`** | Oui | Non (`403`) | Non (`403`) |

:::detail Clés Pivots `PF-*` (section)
`shared/produit/rbac-ops.mjs` (`PF-J2S-0905`) — Onglet(s) : `04d_J2_m_shell`.
:::

## Mode simulation de conception et bascule transparente `simule → reel`

Pour permettre de développer et livrer les familles **une par une** tout en disposant immédiatement d’un Pilotage Programme vivant sur l’ensemble des `11` outils :
1. **`CHUB.OPS.ETATS_OUTILS.SIMULER`** peuple les outils non encore connectés avec `dataOrigin = 'simule'` et `n2ProviderConnected = false`, sans déclencher ni ticket ni lacune ni alerte externe.
2. **Dès le premier push réel** du module `<famille>-sync` d’une famille (`dataOrigin = 'reel'`), le pivot bascule automatiquement l’outil (`basculeVersReel: true`), préserve 100 % des liens Programme et journalise `bascule_reel`.
3. **Verrou anti-écrasement (`protegerDonneesReellesContreSimulation = true`)** : toute simulation ultérieure place les outils réels dans `ignoresReels` et ne peut jamais écraser de la télémétrie réelle.

:::retenir
Avec `RJSF-TOOL-EXCHANGE-1.0` + `RJSF-OPS-EVENT v1.0`, la Jambe 2 dispose d’un langage unique, typé et réversible qui relie sans rupture la phase de conception simulée, la production réelle et la collaboration avec les agents IA.
:::

:::detail Clés Pivots `PF-*` (section)
`CHUB.OPS.ETATS_OUTILS.SIMULER` (`PF-J2S-0040`) — Onglet(s) : `04d_J2_m_shell`.
:::
