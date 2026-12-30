---
titre: Flux inter-outils, pivot EP_OUT_tool_states, 2IAM et clés pivots PF-*
chapeau: Comment EP-EXP fédère les données des autres outils, alimente la recherche globale Cmd+K et le pivot 360°, et s’inscrit dans le graphe 2IAM et les clés pivots PF-*.
pieces: EP_OUT_tool_states, EP_EXP_instances, EP_EXP_manifests, FUNC_EP_EXP_synthese
---
## Flux inter-outils et intégration recherche globale `Cmd+K`

En tant que table mère des instances, **`EP_EXP_instances`** irrigue l’ensemble de la Suite Exploitation et dialogue avec le Pool N2 `#1` :

- **Fournisseur de contexte pour les 6 autres sous-modules `exp`** : `EP-INS` (déploiements et contrôles), `EP-MCO` (nuits, sauvegardes 3-2-1, rituels, rotations), `EP-INC` (incidents et exercices Game Day), `EP-SUP` (métriques, alertes, sondes, SLO), `EP-PRF` (bancs et baselines) et `EP-DST` (matrice flotte et vérifications de compatibilité sur `appVersion`) référencent tous `EP_EXP_instances.id`.
- **Agrégation retour dans `CHUB.EXP.CORE.SYNTHESE.LIRE`** : la méthode `lireSynthese` croise en un seul appel trois lectures SQL nommées (`epExpSynthese`, `epMcoEtat` et `epIncStatistiques`) pour hydrater l’écran d’accueil `/exploitation`.
- **Branchement `Cmd+K` (`extensions.opsRechercheFournisseurs`)** : dans `api/src/modules/exp/index.mjs`, le module `exp` déclare un fournisseur d’extension consommé par `ops-savoir` (`CHUB.OPS.RECHERCHE.LIRE`). Toute recherche globale dans le bandeau `Cmd+K` remonte instantanément les instances `ep_exp_instance` (`entityType: 'instance'`, sous-titre `environment · installMode`, route directe `/exploitation?instance=<id>`, score `1.95` sur correspondance de code).

## Remontée vers le pivot 360° `EP_OUT_tool_states` (`mnt-sync`)

Conformément au contrat canonique **`RJSF-TOOL-EXCHANGE-1.0`** (`shared/produit/contrat-echange-outils.mjs`), l’outil `EP-EXP` alimente les indicateurs de parc et de dérive de configuration de la **Famille 1 (`maintenance`)** (`OUT-MNT-01` et `OUT-MNT-03`) via l’adaptateur unique de famille **`mnt-sync`** vers `"Operations"."EP_OUT_tool_states"` (`ops-etats-outils`) :

| Métrique `familyMetrics` (contrat `maintenance`) | Source dans `EP-EXP` | Seuil d’alerte pivot |
| :--- | :--- | :--- |
| `instancesManagedCount` | Décompte des lignes actives de `EP_EXP_instances` | Requis maturité `L3` |
| `instancesHealthyCount` | Instances dont `niveauSante = 'en_ordre'` (`epExpSynthese`) | Requis maturité `L3` |
| `configDriftCount` | Écarts ou manifestes `EP_EXP_manifests` en `validationOk = false` | Alerte si `> 0` |
| `activeInstancesCount` (tronc commun) | Instances `status = 'actif'` remontées dans le bloc D | Consolidé par `FUNC_EP_OUT_pivot_360` |

## Pré-structuration `2IAM` (`2M_*`)

Pour préparer le basculement vers la technologie **`2IAM`** en V3 (`RJSF-ST-03`), chaque composant significatif de l’outil `EP-EXP` correspond à un `type_element` canonique du modèle PostgreSQL `"Operations"."2M_*"` (`2M_mapping_pivots` + `2M_elements_detail`) :

| Couche `EP-EXP` | `type_element` (`2M_types_elements`) | Emplacement (`localisation_archi`) | Identifiant cible pré-structuré |
| :--- | :--- | :--- | :--- |
| Vue Inventaire & Parc | `ecran` | `N3/front/cadre1_mpv` | `N3EXP_ECR_INVENTAIRE_END` |
| Tiroir création/édition instance | `formulaire` | `N3/front/cadre1_mpv` | `N3EXP_FRM_INSTANCE_END` |
| Bouton valider manifeste YAML | `bouton_action_back` | `N3/front/cadre1_mpv` | `N3EXP_BTN_VALIDER_YAML_END` |
| Service `ep_exp_creerServiceCore` | `ligne_service_n2` | `N3/back/sous_module_exp` | `N3EXP_SVC_CORE_END` |
| Demandes `CHUB.EXP.CORE.*` | `demande_chub` | `N3/back/chub_contrat` | `N3EXP_CHB_CORE_01..07_END` |
| Tables `EP_EXP_instances` / `manifests` | `table_sql` | `M2/sql/operations` | `N2EXP_TBL_INSTANCES_END` |
| Fonction `FUNC_EP_EXP_synthese` | `routine_sql` | `M2/sql/program` | `N2EXP_FNC_SYNTHESE_END` |

## Récapitulatif des Clés Pivots `PF-*` vérifiées

| Clé Pivot `PF-*` | Objet référencé | Nature & Fichier source | Onglet `.xlsx` |
| :--- | :--- | :--- | :--- |
| `PF-J2A-0590` | `CHUB.EXP.INITIALISER` | Demande CHUB · `api/src/modules/exp/demandes.mjs` | `04b_J2_Apps_N3_Exp_Forge` |
| `PF-J2A-0566..0568` | `CHUB.EXP.CORE.INSTANCES.*` | 3 Demandes CHUB (créer, lister, modifier) · `demandes.mjs` | `04b_J2_Apps_N3_Exp_Forge` |
| `PF-J2A-0569..0571` | `CHUB.EXP.CORE.MANIFESTES.*` | 3 Demandes CHUB (enregistrer, lister, valider) · `demandes.mjs` | `04b_J2_Apps_N3_Exp_Forge` |
| `PF-J2A-0572` | `CHUB.EXP.CORE.SYNTHESE.LIRE` | Demande CHUB · `api/src/modules/exp/demandes.mjs` | `04b_J2_Apps_N3_Exp_Forge` |
| `PF-J2A-0629` | `ep_exp_creerServiceCore` | Fonction exportée · `api/src/modules/exp/core/index.mjs` | `04b_J2_Apps_N3_Exp_Forge` |
| `PF-J2M-0702` | `Operations.EP_EXP_instances` | Table SQL · `programme-exploitation.mjs` | `04e_J2_Moteur2_Prg_Ops` |
| `PF-J2M-0703` | `Operations.EP_EXP_manifests` | Table SQL · `programme-exploitation.mjs` | `04e_J2_Moteur2_Prg_Ops` |
| `PF-J2M-0771` | `Program.EP_res_EXP_synthese` | Table résultat SQL · `exp-moteur2.sql` | `04e_J2_Moteur2_Prg_Ops` |
| `PF-J2M-0475` / `1033` | `FUNC_EP_EXP_synthese` | Fonction SQL (calcul) · `exp-moteur2.sql` | `04e_J2_Moteur2_Prg_Ops` |
| `PF-J2M-0522` / `1068` | `PROC_EP_EXP_synthese` | Procédure SQL (section `EP`) · `exp-moteur2.sql` | `04e_J2_Moteur2_Prg_Ops` |
| `PF-J2M-1135` | `M_TRIG_transition_status` | Trigger SQL (`EP_EXP_instances`) · `m_noyau.sql` | `04e_J2_Moteur2_Prg_Ops` |
