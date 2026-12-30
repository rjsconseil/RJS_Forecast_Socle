---
titre: Flux inter-outils, pivot EP_OUT_tool_states, 2IAM et clés pivots PF-*
chapeau: Comment EP-INS alimente le score de santé SQL, dialogue avec EP-EXP et EP-PRF, remonte ses indicateurs via mnt-sync et se cartographie en 2IAM et PF-*.
pieces: EP_OUT_tool_states, EP_INS_deployments, EP_INS_checks, FUNC_EP_EXP_synthese
---
## Flux inter-outils dans la Suite Exploitation

`EP-INS` s’inscrit au croisement de trois échanges opérationnels directs sur le Moteur `#2` :

- **Vers `EP-EXP` (`FUNC_EP_EXP_synthese`)** : les tables `EP_INS_deployments` et `EP_INS_checks` sont relues en SQL pur par `PROC_EP_EXP_synthese` (`dernierDeploiementStatut` et `dernierControleStatut`). Un déploiement en `echec` retire `15` points ; un contrôle en `fail` retire `15` points et force `niveauSante = 'critique'` ; un contrôle `warning` retire `5` points.
- **Depuis `EP-PRF` (Simulateur capacitaire `T1–T4`)** : lorsqu’un dimensionnement capacitaire génère un brouillon `forecast-instance.yaml` (`store.brouillonYamlCapacite()`), la vue `/exploitation/installation` propose son chargement en un clic dans l’éditeur YAML avant enregistrement du déploiement.
- **Avec `EP-MCO` (`nuit.json`)** : la 4e vérification de `controle_local` lit le dernier bilan de nuit local afin de détecter immédiatement un échec de sauvegarde nocturne lors d’une réception d’instance.

## Remontée vers `EP_OUT_tool_states` via `mnt-sync`

L’adaptateur unique de la Famille 1 (`maintenance`), **`mnt-sync`**, consolide les faits de `EP-INS` vers les fiches **`OUT-MNT-01`** (*Installation, Déploiement & Configuration*) et **`OUT-MNT-03`** (*Administration Base, Moteurs & Socle*) dans `"Operations"."EP_OUT_tool_states"` selon le contrat `RJSF-TOOL-EXCHANGE-1.0` :

| Champ `familyMetrics` (`maintenance`) | Origine dans `EP-INS` | Règle d’alerte pivot |
| :--- | :--- | :--- |
| `deploymentsTotal30d` | Volume des lignes `EP_INS_deployments` sur 30 jours glissants | Requis maturité `L3` |
| `deploymentSuccessRatePct` | Ratio `status = 'reussi'` / déploiements terminés | Alerte si `< 95 %` |
| `pgSchemasIntegrityOk` | Synthèse `CHUB.EXP.CORE.TOPOLOGIE.LIRE` (`4/4` schémas `ok` + `moteur*Ok`) | Alerte si `false` |
| `lastDeploymentAt` | `max(startedAt)` de `EP_INS_deployments` | Traçabilité ISO 8601 |
| `lastIntegrityCheckAt` | `max(checkedAt)` de `EP_INS_checks` (attesté SHA-256) | Traçabilité ISO 8601 |

En cas de passage en santé `crit` (ex. `pgSchemasIntegrityOk = false` ou série d’échecs de déploiement), `ops-etats-outils` notifie les hooks `onToolStateChange` de `ops-tickets` (ouverture automatique de ticket dédupliqué dans `EP_TCK_tickets`) et de `ops-gouvernance` (lacune bloquante dans `PRG_gaps`).

## Pré-structuration `2IAM` (`2M_*`)

Les artefacts de `EP-INS` se projettent directement dans le modèle à deux tables `"Operations"."2M_mapping_pivots"` et `"Operations"."2M_elements_detail"` (`RJSF-ST-03`) :

| Élément `EP-INS` | `type_element` (`2M_types_elements`) | Emplacement (`localisation_archi`) | Identifiant cible pré-structuré |
| :--- | :--- | :--- | :--- |
| Vue Installation & Réception | `ecran` | `N3/front/cadre1_mpv` | `N3INS_ECR_INSTALLATION_END` |
| Bouton `Contrôle local` | `bouton_action_back` | `N3/front/cadre1_mpv` | `N3INS_BTN_CTRL_LOCAL_END` |
| Formulaire journal déploiement | `formulaire` | `N3/front/cadre1_mpv` | `N3INS_FRM_DEPLOIEMENT_END` |
| Services `ep_ins_*` (P1 + V2) | `ligne_service_n2` | `N3/back/sous_module_exp` | `N3INS_SVC_INSTALL_V2_END` |
| Contrats `CHUB.EXP.INSTALL.*` + `TOPOLOGIE` | `demande_chub` | `N3/back/chub_contrat` | `N3INS_CHB_INSTALL_01..05_END` |
| Tables `EP_INS_deployments` / `checks` | `table_sql` | `M2/sql/operations` | `N2INS_TBL_DEPLOIEMENTS_END` |

## Récapitulatif des Clés Pivots `PF-*` vérifiées

| Clé Pivot `PF-*` | Objet référencé | Nature & Fichier source | Onglet `.xlsx` |
| :--- | :--- | :--- | :--- |
| `PF-J2A-0557` | `EP_INS_DEMANDES_V2` | Contrat exporté · `api/src/modules/exp/demandes-maintenance-v2.mjs` | `04b_J2_Apps_N3_Exp_Forge` |
| `PF-J2A-0573` | `CHUB.EXP.CORE.TOPOLOGIE.LIRE` | Demande CHUB (`GET /core/topologie`) · `demandes-maintenance-v2.mjs` | `04b_J2_Apps_N3_Exp_Forge` |
| `PF-J2A-0591` | `CHUB.EXP.INSTALL.CONTROLES.EXECUTER_LOCAL` | Demande CHUB · `api/src/modules/exp/demandes.mjs` | `04b_J2_Apps_N3_Exp_Forge` |
| `PF-J2A-0592` | `CHUB.EXP.INSTALL.CONTROLES.LISTER` | Demande CHUB · `api/src/modules/exp/demandes.mjs` | `04b_J2_Apps_N3_Exp_Forge` |
| `PF-J2A-0593` | `CHUB.EXP.INSTALL.DEPLOIEMENTS.ENREGISTRER` | Demande CHUB · `api/src/modules/exp/demandes.mjs` | `04b_J2_Apps_N3_Exp_Forge` |
| `PF-J2A-0594` | `CHUB.EXP.INSTALL.DEPLOIEMENTS.LISTER` | Demande CHUB · `api/src/modules/exp/demandes.mjs` | `04b_J2_Apps_N3_Exp_Forge` |
| `PF-J2A-0631` | `ep_ins_creerServiceInstall` | Fonction exportée · `api/src/modules/exp/install/index.mjs` | `04b_J2_Apps_N3_Exp_Forge` |
| `PF-J2A-0632` | `ep_ins_creerServiceMaintenanceV2` | Fonction exportée · `api/src/modules/exp/demandes-maintenance-v2.mjs` | `04b_J2_Apps_N3_Exp_Forge` |
| `PF-J2A-0633` | `ep_ins_routesMaintenanceV2` | Fonction exportée · `api/src/modules/exp/demandes-maintenance-v2.mjs` | `04b_J2_Apps_N3_Exp_Forge` |
| `PF-J2M-0710` | `Operations.EP_INS_checks` | Table SQL · `programme-exploitation.mjs` | `04e_J2_Moteur2_Prg_Ops` |
| `PF-J2M-0711` | `Operations.EP_INS_deployments` | Table SQL · `programme-exploitation.mjs` | `04e_J2_Moteur2_Prg_Ops` |
