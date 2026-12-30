---
titre: Flux inter-outils, pivot EP_OUT_tool_states, 2IAM et clés pivots PF-*
chapeau: Intégration de `EP-DST` avec `EP-EXP`, Forge Forecast, le pivot `EP_OUT_tool_states` (`mnt-sync`), le modèle `2IAM` (`2M_*`) et le registre complet des clés pivots `PF-*`.
pieces: EP_OUT_tool_states, EP_DST_packages, EP_DST_releases, EP_DST_installations, EP_DST_compat_checks
---
## Flux inter-outils sur la Jambe 2

L’outil `EP-DST` coopère directement avec trois briques majeures de la Jambe 2 sans jamais rompre l’isolation N3 :

- **Lecture du parc `EP-EXP`** : `FUNC_EP_DST_compatibilite` lit `EP_EXP_instances.appVersion` pour vérifier la plage `requires.socle` de chaque paquet ; `FUNC_EP_DST_matrice_flotte` effectue le produit cartésien sur `EP_EXP_instances` trié par `isLocal DESC, code`.
- **Chaîne aval `EP-INS` et `Forge Forecast`** : lorsqu’une nouvelle application N3 est fabriquée par le Bassin Forge (`dev-fab-applications`, `dev-fab-lignes-n2`, `dev-fab-chub`), son manifeste `rjs-forecast-app-package/1.0` est publié dans `EP-DST`, sa compatibilité est vérifiée contre la liste des 20 services N2, puis son installation est journalisée dans `EP_DST_installations` et complétée par un contrôle de réception `EP-INS`.
- **Protection de la Jambe 1** : la constante `APP_STANDARD_PROTEGEE = 'mon-projet-de-vie'` et la garde `DROP TABLE ... RESTRICT` (`SQLSTATE 2BP01`) garantissent qu’aucune opération Jambe 2 ne peut supprimer l’interface standard ni casser en cascade une table partagée du socle.

## Remontée vers le pivot 360° `EP_OUT_tool_states` (`mnt-sync`)

Dans le contrat canonique **`RJSF-TOOL-EXCHANGE-1.0`** (`shared/produit/contrat-echange-outils.mjs`), l’outil `EP-DST` correspond à la fiche **`OUT-MNT-02`** (*Catalogue & Distribution Applications N3*) de la **Famille 1 (`maintenance`)** et publie ses métriques via `mnt-sync` :

| Champ `familyMetrics` (`maintenance`) | Source dans `EP-DST` | Seuil d’alerte pivot |
| :--- | :--- | :--- |
| `n3PackagesPublishedCount` | Décompte des paquets publiés dans `EP_DST_packages` | Suivi d’adoption du catalogue |
| `n3CompatibilityCollisionsCount` | Nombre de contrôles `EP_DST_compat_checks` où `jsonb_array_length(conflicts) > 0` | **Alerte immédiate si `> 0`** |
| `capabilitiesActive` (bloc D) | Capacités opérationnelles : catalogue, compatibilité SQL, matrice flotte, plan 2 temps | Consolidé par `FUNC_EP_OUT_pivot_360` |

## Pré-structuration `2IAM` (`2M_*`)

Les éléments structurants de `EP-DST` s’insèrent nativement dans `"Operations"."2M_mapping_pivots"` et `"Operations"."2M_elements_detail"` (`RJSF-ST-03`) :

| Élément `EP-DST` | `type_element` (`2M_types_elements`) | Emplacement (`localisation_archi`) | Identifiant cible pré-structuré |
| :--- | :--- | :--- | :--- |
| Vue Catalogue & Matrice Flotte | `ecran` | `N3/front/cadre1_mpv` | `N3DST_ECR_CATALOGUE_N3_END` |
| Bouton simulation désinstallation 2 temps | `bouton_action_back` | `N3/front/cadre1_mpv` | `N3DST_BTN_SIM_DESINSTALL_END` |
| Formulaire publication paquet / import JSON | `formulaire` | `N3/front/cadre1_mpv` | `N3DST_FRM_PAQUET_N3_END` |
| Service `ep_dst_creerServiceDistrib` | `ligne_service_n2` | `N3/back/sous_module_exp` | `N3DST_SVC_DISTRIB_END` |
| 8 demandes `CHUB.EXP.DISTRIB.*` | `demande_chub` | `N3/back/chub_contrat` | `N3DST_CHB_DISTRIB_01..08_END` |
| Tables `EP_DST_packages..compat_checks` | `table_sql` | `M2/sql/operations` | `N2DST_TBL_PACKAGES_END` |
| Fonctions `FUNC_EP_DST_compatibilite` / `matrice` | `routine_sql` | `M2/sql/program` | `N2DST_FNC_COMPATIBILITE_END` |

## Récapitulatif des Clés Pivots `PF-*` vérifiées

| Clé Pivot `PF-*` | Objet référencé | Nature & Fichier source | Onglet `.xlsx` |
| :--- | :--- | :--- | :--- |
| `PF-J2A-0574..0581` | `CHUB.EXP.DISTRIB.*` (8 demandes) | Demandes CHUB · `api/src/modules/exp/demandes-p3.mjs` | `04b_J2_Apps_N3_Exp_Forge` |
| `PF-J2A-0627` | `ep_dst_creerServiceDistrib` | Fonction exportée · `api/src/modules/exp/distrib/index.mjs` | `04b_J2_Apps_N3_Exp_Forge` |
| `PF-J2A-0628` | `ep_dst_peuplerCatalogue` | Fonction exportée · `api/src/modules/exp/seed-exp-p3.mjs` | `04b_J2_Apps_N3_Exp_Forge` |
| `PF-J2M-0698` | `Operations.EP_DST_compat_checks` | Table SQL (`edc`) · `programme-exploitation.mjs` | `04e_J2_Moteur2_Prg_Ops` |
| `PF-J2M-0699` | `Operations.EP_DST_installations` | Table SQL (`edi`) · `programme-exploitation.mjs` | `04e_J2_Moteur2_Prg_Ops` |
| `PF-J2M-0700` | `Operations.EP_DST_packages` | Table SQL (`edp`) · `programme-exploitation.mjs` | `04e_J2_Moteur2_Prg_Ops` |
| `PF-J2M-0701` | `Operations.EP_DST_releases` | Table SQL (`edr`) · `programme-exploitation.mjs` | `04e_J2_Moteur2_Prg_Ops` |
| `PF-J2M-0769` | `Program.EP_res_DST_compatibilite` | Table résultat SQL · `exp-p3-moteur2.sql` | `04e_J2_Moteur2_Prg_Ops` |
| `PF-J2M-0770` | `Program.EP_res_DST_matrice_flotte` | Table résultat SQL · `exp-p3-moteur2.sql` | `04e_J2_Moteur2_Prg_Ops` |
| `PF-J2M-0473` / `0890` / `0891` | `FUNC_EP_DST_compatibilite` | Fonction SQL (3 params + 2 params) · `exp-p3-moteur2.sql` | `04e_J2_Moteur2_Prg_Ops` |
| `PF-J2M-0474` / `0892` | `FUNC_EP_DST_matrice_flotte` | Fonction SQL · `exp-p3-moteur2.sql` | `04e_J2_Moteur2_Prg_Ops` |
| `PF-J2M-0520..0521` / `1066..1067` | `PROC_EP_DST_compatibilite` & `matrice_flotte` | Procédures SQL (section `EP` #20–21) · `exp-p3-moteur2.sql` | `04e_J2_Moteur2_Prg_Ops` |
