---
titre: Standard de nommage EP_‹TRIGRAMME›_* et inventaire des 37 tables
courant: Standard EP_‹TRIG›_* & 37 tables
chapeau: La convention universelle qui élimine toute ambiguïté dans la Suite d’Outils d’Exploitation : 12 trigrammes N3, 37 tables dans le schéma `"Operations"`, 12 tables résultats `EP_res_<TRIG>_*`, 12 lectures nommées `ep<Trig>*`, et schéma dédié `"2IAM"` (31 tables `2M_*`) sur le Pivot Autonome `:3430`.
image: un dictionnaire normatif strict où chaque table, routine, collection et lecture affiche immédiatement son trigramme d’outil
pieces: `EP_EXP_*`, `EP_INS_*`, `EP_DST_*`, `EP_MCO_*`, `EP_INC_*`, `EP_SUP_*`, `EP_PRF_*`, `EP_TCK_*`, `EP_OUT_*`, `EP_NTF_*`, `EP_FID_*`, `EP_IAM_*`
---
## La grammaire unifiée `EP_<TRIGRAMME>_*` (SQL) et `ep_<trig>_*` (JS/TS)

Adoptée dans le cadre de la standardisation V2 → V3 (`RJSF-ST-01`) et **déjà déployée en intégralité dans le code et PostgreSQL 17**, la règle de nommage de la Suite d’Outils d’Exploitation est d’une simplicité absolue :

- **Périmètre couvert** : **tous** les outils d’exploitation de la Jambe 2 portent le préfixe top-level **`EP_`** (2 caractères, comme `M_`, `F_` et `2M_`), immédiatement suivi du **trigramme en 3 lettres** de l’outil ou du domaine.
- **Deux exclusions explicites et définitives** :
  1. **L’Outil de Gestion du Programme** conserve **`PRG_*`** dans `"Program"` (`15` tables, `RJSF-J2-EP-00`) car il gouverne toute la plateforme Forecast et non la seule exploitation technique ;
  2. **Le Moteur `2IAM`** et ses modules cibles portent **`2M_*`** et **`2M_<TRIG>_*`** (`RJSF-J2-2M-01`).

| Artefact | Forme canonique | Exemple réel dans le dépôt |
| :--- | :--- | :--- |
| **Table (`"Operations"`)** | `EP_<TRIG>_<nom>` | `EP_EXP_instances`, `EP_SUP_alerts`, `EP_OUT_tool_states` |
| **Table résultat SQL** | `EP_res_<TRIG>_*` | `EP_res_TCK_sla`, `EP_res_MCO_etat`, `EP_res_SUP_slo` |
| **Fonction / Procédure** | `FUNC_EP_*` / `PROC_EP_*` | `FUNC_EP_OUT_pivot_360`, `PROC_EP_EXP_synthese` |
| **Collection / Service JS** | `ep_<trig>_*` | `ep_exp_instances`, `ep_tck_ticket`, `ep_mco_creerServiceMco` |
| **Lecture `M_lectures`** | `ep<Trig><Nom>` *(camelCase)* | `epExpSynthese`, `epTckSla`, `epOutPivot`, `epDstMatriceFlotte` |

## Table complète des 12 trigrammes N3 et des 37 tables `"Operations"`

Le schéma PostgreSQL 17 **`"Operations"`** compte exactement **37 tables physiques** : **`35` tables `EP_*`** déclarées via `M_EXT_C_schema` (Object Management) et **`2` tables de séquences SQL** (`EP_FID_seq_n3`, `EP_FID_seq_n2` dans `forge-moteur2.sql`), avec **`0` table `2M_*`**. Le Moteur Autonome **`2IAM` v2.0.0** (`:3430`, installé par `base-de-donnees/installation/moteur-2iam.mjs` + `2m_moteur/base-de-donnees/`) dispose désormais de son propre schéma PostgreSQL 17 dédié **`"2IAM"`** (**31 tables `2M_*`**, `14` vues, `27` fonctions, `12` procédures).

| # | Trigramme | Statut V2 → V3 | Famille / Outil (Fiche v0.1) | Nb | Tables physiques exactes dans `"Operations"` |
| :---: | :---: | :--- | :--- | :---: | :--- |
| 1 | **`EXP`** | Pérenne | Fam. 1 · Socle Parc & Manifestes (`EP-02`) | `2` | `EP_EXP_instances`, `EP_EXP_manifests` |
| 2 | **`INS`** | Pérenne | Fam. 1 · Installation & Réception (`EP-03`) | `2` | `EP_INS_deployments`, `EP_INS_checks` |
| 3 | **`DST`** | Pérenne | Fam. 1 · Catalogue & Distrib. N3 (`EP-04`) | `4` | `EP_DST_packages`, `EP_DST_releases`, `EP_DST_installations`, `EP_DST_compat_checks` |
| 4 | **`MCO`** | Pérenne | Fam. 2 · Nuits, 3-2-1, Rituels & Ordo (`EP-05`) | `6` | `EP_MCO_nights`, `EP_MCO_backups`, `EP_MCO_rituals`, `EP_MCO_secret_rotations`, `EP_MCO_tasks`, `EP_MCO_runs` |
| 5 | **`INC`** | Pérenne | Fam. 2 · Incidents & 12 Runbooks (`EP-06`) | `2` | `EP_INC_runbooks`, `EP_INC_tickets` |
| 6 | **`SUP`** | Pérenne | Fam. 3 · Supervision, Sondes & SLO (`EP-07`) | `6` | `EP_SUP_metric_catalog`, `EP_SUP_snapshots`, `EP_SUP_alerts`, `EP_SUP_probes`, `EP_SUP_slo_targets`, `EP_SUP_checks` |
| 7 | **`PRF`** | Pérenne | Fam. 3 · Perf, Baselines & Capacité (`EP-08`) | `3` | `EP_PRF_baselines`, `EP_PRF_benchmarks`, `EP_PRF_sql_health` |
| 8 | **`TCK`** | Pérenne | Fam. 0 · Ticketing Unifié (`EP-00`) | `2` | `EP_TCK_tickets`, `EP_TCK_events` |
| 9 | **`OUT`** | Pérenne | Transverse · Portail & Pivot 360° (`EP-09`) | `4` | `EP_OUT_tools`, `EP_OUT_tool_states`, `EP_OUT_tool_capabilities`, `EP_OUT_tool_state_history` |
| 10 | **`NTF`** | Pérenne | Transverse · Alerting Externe (`EP-09`) | `2` | `EP_NTF_channels`, `EP_NTF_logs` |
| 11 | **`FID`** | **Transitoire V2** *(→ `2M_FID_*` V3)* | Atelier · Fabrique IDs `2IAM` — Forge (`EP-10`) | `3` | `EP_FID_ids` *(OM · 94 IDs)* + `EP_FID_seq_n3`, `EP_FID_seq_n2` *(séquences `forge-moteur2.sql`)* |
| 12 | **`IAM`** | **Transitoire V2** *(→ `2M_IAM_*` V3)* | Atelier · Journal d’actions `2IAM` — Forge (`EP-10`) | `1` | `EP_IAM_action_logs` |

:::note Cohérence exacte des totaux `"Operations"` et schéma dédié `"2IAM"`
`2 + 2 + 4 + 6 + 2 + 6 + 3 + 2 + 4 + 2 + 3 + 1 = 37` tables dans **`"Operations"`** (`35` tables `EP_*` OM + `2` séquences SQL `EP_FID_seq_n3`/`n2`, `0` table `2M_*`). En parallèle, le schéma autonome **`"2IAM"`** (Pivot Autonome `:3430`, installé par `base-de-donnees/installation/moteur-2iam.mjs` + `2m_moteur/base-de-donnees/`) porte **`31` tables `2M_*`** hermétiques (`0` dépendance externe). En V3, les deux trigrammes transitoires `EP_FID_*` et `EP_IAM_*` convergeront vers `"2IAM"`.
:::

## Inventaire des 12 tables résultats `EP_res_<TRIG>_*` et des 12 lectures `ep<Trig>*`

Chaque agrégat de la Suite d’Outils d’Exploitation est enregistré par `M_PROC_declarer_procedure('EP', ...)` : PostgreSQL 17 génère automatiquement la table résultat matérialisée **`EP_res_<TRIG>_*`**, la procédure de recalcul **`PROC_EP_<TRIG>_*`** et la lecture nommée **`ep<Trig>*`** à invalidation `O(1)` :

| # | Table résultat SQL (`EP_res_*`) | Fonction SQL source | Lecture nommée (`M_lectures`) | Script SQL |
| :---: | :--- | :--- | :--- | :--- |
| 1 | **`EP_res_EXP_synthese`** | `FUNC_EP_EXP_synthese` | `epExpSynthese` | `exp-moteur2.sql` |
| 2 | **`EP_res_MCO_etat`** | `FUNC_EP_MCO_etat` | `epMcoEtat` | `exp-moteur2.sql` |
| 3 | **`EP_res_INC_statistiques`** | `FUNC_EP_INC_statistiques` | `epIncStatistiques` | `exp-moteur2.sql` |
| 4 | **`EP_res_SUP_slo`** | `FUNC_EP_SUP_slo` | `epSupSlo` | `exp-p2-moteur2.sql` |
| 5 | **`EP_res_SUP_evaluer_alertes`** | `FUNC_EP_SUP_evaluer_alertes` | `epSupAlertesEval` | `exp-p2-moteur2.sql` |
| 6 | **`EP_res_PRF_comparer_baselines`** | `FUNC_EP_PRF_comparer_baselines` | `epPrfBaselinesComp` | `exp-p2-moteur2.sql` |
| 7 | **`EP_res_TCK_sla`** | `FUNC_EP_TCK_sla` | `epTckSla` | `ops-n2-moteur2.sql` |
| 8 | **`EP_res_OUT_sante_live`** | `FUNC_EP_OUT_sante_live` | `epOutSanteLive` | `ops-n2-moteur2.sql` |
| 9 | **`EP_res_OUT_pivot_360`** | `FUNC_EP_OUT_pivot_360` | `epOutPivot` | `ops-n2-moteur2.sql` |
| 10 | **`EP_res_OUT_avancement_familles`** | `FUNC_EP_OUT_avancement_familles` | `epOutAvancementFamilles` | `ops-n2-moteur2.sql` |
| 11 | **`EP_res_DST_compatibilite`** | `FUNC_EP_DST_compatibilite` | `epDstCompatibilite` | `exp-p3-moteur2.sql` |
| 12 | **`EP_res_DST_matrice_flotte`** | `FUNC_EP_DST_matrice_flotte` | `epDstMatriceFlotte` | `exp-p3-moteur2.sql` |

En complément de ces 12 lectures matérialisées `EP_res_*`, le Moteur `#2` exécute **`11` lectures `PRG_res_*`** (`programme-moteur2.sql` et `ops-n2-moteur2.sql`), des **fonctions SQL paramétrées directes** (`FUNC_EP_PRF_dimensionner`, `FUNC_EP_SAV_kb_rechercher`, `FUNC_EP_SAV_kb_suggerer`, `FUNC_EP_SAV_recherche_globale`, `FUNC_EP_TCK_incidents_unifies`, `FUNC_EP_OUT_matrice_croisee_n2`, `FUNC_EP_MCO_cle_verrou`, `FUNC_EP_FID_*`, `FUNC_EP_IAM_*`) et les **`27` lectures du socle N1/N2 greffé** : **aucune statistique métier n’est calculée en JavaScript**.
