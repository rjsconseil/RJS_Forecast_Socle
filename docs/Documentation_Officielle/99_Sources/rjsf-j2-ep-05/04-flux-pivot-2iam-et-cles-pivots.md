---
titre: Flux inter-outils, pivot EP_OUT_tool_states, 2IAM et clés pivots PF-*
chapeau: Comment EP-MCO interagit avec EP-EXP, EP-INC, ops-tickets et ops-savoir, publie ses signaux dans EP_OUT_tool_states et s’ancre dans 2IAM et PF-*.
pieces: EP_OUT_tool_states, EP_TCK_tickets, EP_MCO_tasks, EP_MCO_runs, FUNC_EP_MCO_etat, FUNC_EP_MCO_cle_verrou
---
## Flux inter-outils et boucle de résilience MCO

`EP-MCO` est au centre de la boucle opérationnelle de continuité d’activité de la Jambe 2 :

- **Vers `EP-EXP` (`FUNC_EP_EXP_synthese`)** : les tables `EP_MCO_nights`, `EP_MCO_backups` et `EP_MCO_rituals` pèsent jusqu’à `65` points sur le `scoreSante` d’une instance (`-20` nuit `echec`, `-15` retard `> 36 h`, `-10` règle 3-2-1 non conforme, `-20` max sur rituels en retard).
- **Vers `EP-INC` (Runbook `I-11`)** : toute nuit en anomalie ou en échec dans `/exploitation/mco` ouvre en un clic la procédure de remédiation `I-11` (*Travail de nuit en échec ou en retard > 36 h*).
- **Vers `ops-tickets` (`EP_TCK_tickets`) et `ops-savoir`** : tout échec MCO (`autoOpenTicketOnFail`) déclenche une alerte externe `P1` via `ops-savoir.notifierAlerte`, l’ouverture d’un ticket `EP_TCK_tickets` relié par `EP_MCO_runs.linkedTicketId`, puis la capitalisation éventuelle en Base de Connaissance (`CHUB.EXP.INCIDENTS.CAPITALISER_KB`).

## Remontée vers le pivot 360° `EP_OUT_tool_states` (`mco-sync` & `ops-mco`)

La remontée vers `"Operations"."EP_OUT_tool_states"` fonctionne dans les deux sens pour la **Famille 2 (`mco` · `OUT-MCO-01` et `OUT-MCO-03`)** :

1. **Signal temps réel depuis `ops-mco`** : à la fin de `executerTacheMco`, si `task.sourceToolCode` désigne un outil inscrit dans `EP_OUT_tool_states`, `ops-mco` appelle directement `ops-etats-outils.enregistrerSignalN2` (`actorSide: 'n2_mco'`, `eventType: 'mco_run'`, santé `ok|warn|crit`). Inversement, le hook P6 `extensions.onToolStateChange` évalue la couverture MCO active de tout outil publié.
2. **Métriques contractuelles `RJSF-TOOL-EXCHANGE-1.0` via `mco-sync`** :

| Champ `familyMetrics` (`mco`) | Source dans `EP-MCO` | Seuil d’alerte pivot |
| :--- | :--- | :--- |
| `backup321Compliant` | `FUNC_EP_MCO_etat.regle321Conforme` | Alerte si `false` |
| `lastBackupAgeHours` / `rpoMinutes` | `FUNC_EP_MCO_etat.rpoEffectifHeures` (× 60 pour `rpoMinutes`) | Alerte si `> 26 h` |
| `lastRestoreTestOk` | `EP_MCO_nights.restoreOk` / `EP_MCO_backups.verifiedRestore` | Alerte si `false` |
| `ritualsOverdueCount` | `FUNC_EP_MCO_etat.rituelsEnRetard` | Alerte si `> 0` |
| `secretsExpiringSoonCount` | `rotationsDues` + `secretsEnAttenteRetrait` | Alerte si `> 0` |
| `lastNightStatus` | Dernier `EP_MCO_nights.nightState` (`ok\|anomalies\|fail\|unknown`) | Alerte si `fail` |

## Pré-structuration `2IAM` (`2M_*`)

Les composants de `EP-MCO` se cartographient directement dans `"Operations"."2M_mapping_pivots"` et `"Operations"."2M_elements_detail"` (`RJSF-ST-03`) :

| Élément `EP-MCO` | `type_element` (`2M_types_elements`) | Emplacement (`localisation_archi`) | Identifiant cible pré-structuré |
| :--- | :--- | :--- | :--- |
| Vue MCO Nuits, 3-2-1 & Secrets | `ecran` | `N3/front/cadre1_mpv` | `N3MCO_ECR_MCO_END` |
| Bouton `Synchroniser nuits` | `bouton_action_back` | `N3/front/cadre1_mpv` | `N3MCO_BTN_SYNC_NUITS_END` |
| Tiroir Rotation de secret (zéro-secret) | `formulaire` | `N3/front/cadre1_mpv` | `N3MCO_FRM_ROTATION_SECRET_END` |
| Middleware Pool N2 `ops-mco` | `ligne_service_n2` | `N2/back/pool_n2_1` | `N2MCO_SVC_ORDONNANCEUR_END` |
| Contrats `CHUB.EXP.MCO.*` & `CHUB.OPS.MCO.*` | `demande_chub` | `N2/back/chub_contrat` | `N2MCO_CHB_MCO_01..17_END` |
| 6 tables `EP_MCO_nights..runs` | `table_sql` | `M2/sql/operations` | `N2MCO_TBL_NIGHTS_RUNS_END` |
| `FUNC_EP_MCO_etat` & `FUNC_EP_MCO_cle_verrou` | `routine_sql` | `M2/sql/program` | `N2MCO_FNC_ETAT_VERROU_END` |

## Récapitulatif des Clés Pivots `PF-*` vérifiées

| Clé Pivot `PF-*` | Objet référencé | Nature & Fichier source | Onglet `.xlsx` |
| :--- | :--- | :--- | :--- |
| `PF-J2A-0558` | `EP_MCO_DEMANDES_V2` | Contrat exporté · `api/src/modules/exp/demandes-mco-v2.mjs` | `04b_J2_Apps_N3_Exp_Forge` |
| `PF-J2A-0595..0603` | `CHUB.EXP.MCO.*` (9 demandes) | Demandes CHUB · `demandes.mjs` & `demandes-mco-v2.mjs` | `04b_J2_Apps_N3_Exp_Forge` |
| `PF-J2A-0634..0636` | `ep_mco_creerServiceMco`, `McoV2`, `routesMcoV2` | Fonctions exportées · `mco/index.mjs` & `demandes-mco-v2.mjs` | `04b_J2_Apps_N3_Exp_Forge` |
| `PF-J2M-0712..0717` | `EP_MCO_backups`, `nights`, `rituals`, `runs`, `secret_rotations`, `tasks` | 6 Tables SQL (`"Operations"`) · `programme-exploitation.mjs` | `04e_J2_Moteur2_Prg_Ops` |
| `PF-J2M-0773` | `Program.EP_res_MCO_etat` | Table résultat SQL · `exp-moteur2.sql` | `04e_J2_Moteur2_Prg_Ops` |
| `PF-J2M-0488` / `0905` | `FUNC_EP_MCO_etat` | Fonction SQL · `exp-moteur2.sql` | `04e_J2_Moteur2_Prg_Ops` |
| `PF-J2M-0524` / `1071` | `PROC_EP_MCO_etat` | Procédure SQL (section `EP` #2) · `exp-moteur2.sql` | `04e_J2_Moteur2_Prg_Ops` |
| `PF-J2M-0487` / `0904` | `FUNC_EP_MCO_cle_verrou` | Fonction SQL (verrou PG 17) · `ops-n2-moteur2.sql` | `04e_J2_Moteur2_Prg_Ops` |
| `PF-J2N-0351` | `FUNC_EP_MCO_cle_verrou` (N2) | Fonction SQL référencée N2 · `ops-n2-moteur2.sql` | `04c_J2_MW_N2_Exp_Forge` |
| `PF-J2N-0368..0372` | 5 paramètres `opsMco.*` | Paramètres `REG_parameters` · `ops-mco/index.mjs` | `04c_J2_MW_N2_Exp_Forge` |
| `PF-J2N-0381..0390` | 10 routes `/api/ops/mco/*` | Routes HTTP N2 · `ops-mco/index.mjs` | `04c_J2_MW_N2_Exp_Forge` |
