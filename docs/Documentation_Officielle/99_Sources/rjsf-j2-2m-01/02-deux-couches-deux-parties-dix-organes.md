---
titre: Deux couches, deux parties, dix organes
courant: Deux couches · Dix organes
chapeau: Exact calque géométrique de RJSF-MR-01 et RJSF-MR-02 : deux couches séparent la base SSOT "2IAM" de la coquille 2m_shell, deux parties étanches isolent le socle général du protocole pur, et dix organes ordonnés portent toute la mécanique.
image: un bloc moteur à deux étages reposant sur le schéma PostgreSQL 17 "2IAM" et coiffé de sa coquille de verre 2m_shell
---
## Deux couches : le SSOT PostgreSQL 17 `"2IAM"` et la coquille `2m_shell`

Comme le Moteur de Financement (`RJSF-MR-02`), le Moteur `2IAM` (`v2.0.0`) se déploie sur **deux couches** à frontière stricte :

1. **La base du moteur (`"2IAM"` dans PostgreSQL 17 — 31 tables)** : regroupe toutes les tables, vues, fonctions, procédures, triggers et index préfixés `2M_`. Le schéma **`"2IAM"`** est l’unique source de vérité (SSOT) en base Forecast — exact miroir de `"Financement"`, commun aux deux jambes, et isolable par suffixe `"2IAM_<essai>"` dans les tests parallèles. Chaque référence SQL y est explicitement qualifiée par `2m_names.mjs` : le moteur fonctionne intégralement avec `search_path=""` vide.
2. **La couche JavaScript (boîte noire encapsulée vs relais hôte)** :
   - **Le moteur `2m_moteur/` derrière sa porte unique `2m_shell/2m_shell.mjs`** : 73 fichiers ES Modules (`node >= 22`, 0 dépendance externe), identifiants JS nus préfixés `_2m_*` / `_2M_*`. Un **Proxy d’isolation runtime** (`api/2m_engine.mjs`) garantit à l’exécution que chaque organe ne voit que ses dépendances déclarées dans `requires` / `together`. La Règle 8 CI interdit à tout fichier hôte d’importer un sous-module profond de `2m_moteur/`.
   - **Le relais mince côté hôte** (sur Forecast : `api/src/modules/exploitation/ops-2iam/pont-moteur-2iam.mjs` + façade `CHUB.2IAM.*` + Anneau 1 Angular `[rjs2iam]`) : vit **hors** du moteur, branche le transport amont (`2M_EXT_T_host` → `CHUB`) et ne réécrit aucune règle de `2m_moteur/`.

{{figure: carteOrganes2m | Anatomie complète du Moteur 2IAM (2M_ v2.0.0) : deux couches, deux parties strictement étanches (Partie I 2M1–2M5 à 19 tables noyau et Partie II 2M6–2M10 à 12 tables métier) et la coquille publique 2m_shell. :: La Partie I ignore tout du protocole 2IAM ; la Partie II s’appuie sur elle en suivant le principe 1 organe = 1 pilier pur, avec les 3 prises R comme seules intrusions extérieures.}}

## Deux parties strictement étanches

Le manifeste `2m_moteur/shared/2m_manifest.mjs` (`_2M_PARTS`) et le contrôleur statique `2m_control.mjs` (Règle 4) verrouillent l’étanchéité entre deux parties :

- **Partie I — Moteur Général Agnostique (`part: 'general'`, `2M1` à `2M5`, 19 tables noyau)** : **parité 100 % avec `M1–M5` et `F1–F5`**. Elle gère registre, grammaire, erreurs neutres, stockage cloisonné, compteurs `O(1)`, reçus d’idempotence, journal ACID, boîtes d’entrée (`intake`), hôte objets natif, 3 gardes structurelles, formules `@formula` compilées en SQL, lectures 2-RTT à empreintes, capteurs automatiques, DAG SQL `0..9` et routeur de leviers. **Aucun symbole ni vocabulaire de `2M6–2M10` n’y est toléré.**
- **Partie II — Protocole Pur `2IAM` (`part: 'protocole2iam'`, `2M6` à `2M10`, 12 tables métier)** : respecte strictement le principe **1 organe = 1 pilier pur**. Elle porte les tables de mapping/travail, les **3 seules prises d’intrusion `R`** (`parseurAttributs`, `indexerArchitecture3d`, `capturerIhm`), le Versant 1 complet (`2M8`), le Versant 2 complet (`2M9`) et la cohérence/projection consolidée (`2M10`). Elle s’appuie sur la Partie I ; **l’inverse bloque instantanément l’assemblage et la CI**.

## Les dix organes dans leur ordre topologique strict (`v2.0.0`)

Chaque organe `2Mk` ne peut déclarer dans `requires` que des organes `2Mj` déjà montés (`j < k`). Ce tableau reflète exactement `_2M_ENGINE_ORGANS` dans `2m_moteur/shared/2m_manifest.mjs` :

| Code | Organe (`id`) | Partie | Tables | Pistons / Prises clés | Responsabilité unique (1 organe = 1 pilier pur) |
| :---: | :--- | :---: | :---: | :--- | :--- |
| **`2M1`** | **Registre** (`registry`) | I · Général | 3 | `T_vocabulary`, `T_messages`, `T_error`, `2M_VIEW_integrite` | Assemblage, grammaire `2M_EXT_*`, erreurs neutres, contrôles d’entrée, registre `2M_objets` |
| **`2M2`** | **Stockage** (`storage`) | I · Général | 3 | `feed` (`2M_EXT_0_versions`), `L_feed`, `L_purgeJournal` | Stockage PG 17, compteurs O(1) `2M_versions`, reçus `2M_recus`, journal ACID `2M_journal`, `intake` |
| **`2M3`** | **Objets** (`objects`) | I · Général | 0 | `C_host`, `C_schema`, `G_schema`, `G_references`, `G_transitions`, `L_mutate` | Hôte objets natif/externe, révision optimiste `409 STALE_VERSION`, transitions, 3 gardes & suites |
| **`2M4`** | **Calculs** (`calculations`) | I · Général | 13* | `2M_EXT_sql`, 3 prises `0` (`versions`, `reglages`, `formules`), `C_readings`, `C_settings` | Formules `@formula`, lectures 2-RTT (`2M_PROC_ouvrir_lot`), capteurs `2M_PROC_surveiller_tables`, DAG `0..9` |
| **`2M5`** | **Services** (`services`) | I · Général | 0 | `T_host`, `T_texts`, `E_trace`, `L_describe`, `L_inspect` | Routeur neutre des 40 leviers (`L`), introspection moteur, traducteurs hôte & émetteur trace |
| **`2M6`** | **Mapping** (`mapping`) | II · Protocole | **7** | 4 prises `0`, `P_projection`, étages `1..2` (`elementsComplets` 2-RTT) | Indirection `0..N` (*tombstone*), 19 types, 19 contrats `GLOBAL v0.1`, Codage par Exception, pivots 3D, `Σ(seq)`, RAM O(1) |
| **`2M7`** | **Réconciliation** (`reconciliation`) | II · Protocole | **0** | `R_parseurAttributs`, `G_preuveAllerRetour`, `reconciliation.auto_allouer` | Seule frontière Code Hôte ↔ `2M6` : parseur, Shadow Workspace + verrou SHA-256 `409`, preuve A/R, `2iam-mapping.lock.json` |
| **`2M8`** | **Cartographie** (`cartographie`) | II · Protocole | **4** | `R_indexerArchitecture3d`, étage `3` (`graphe_360`, `plan_du_site`, `ecrans_annotes`) | **Versant 1 complet** : indexation Markdown 3D, sections ancrées, Plan du Site BFS (prérequis `#2`), écrans annotés JSON/MD/SVG |
| **`2M9`** | **Protocole** (`protocole`) | II · Protocole | **1** | `2M_EXT_0_captures`, `R_capturerIhm`, étages `4..5` (`surface_execution`, `couverture_iso`) | **Versant 2 complet** : captures amont, preuve `100 % ISO`, hot path O(1), parcours guidés à la volée, verrou `protocole.iso_strict` |
| **`2M10`** | **Cohérence** (`coherence`) | II · Protocole | **0** | `2M_VIEW_integrite`, étage `6` (`audit_coherence`, `projection_o1` 2-RTT) | Intégrité SQL schéma, audit unifié 5 anomalies (dont `CONTROLE_BACK_SANS_CONTRAT_AMONT`) et projection consolidée O(1) |

Note (`*`) : `2M4` porte `8` tables de catalogues de calcul (`2M_reglages*`, `2M_formules*`, `2M_traitements`, `2M_procedures`, `2M_empreintes`) plus les `5` tables de résultats matérialisés 2-RTT (`2M_res_elementsComplets`, `2M_res_planDuSite`, `2M_res_ecransAnnotes`, `2M_res_couvertureIso`, `2M_res_projectionO1`), soit **19 tables noyau** + **12 tables métier** = **31 tables** dans `"2IAM"`.

:::retenir
**100 % livré, monté et prouvé en PG 17** : les 10 organes (`2M1` à `2M10`), leurs 31 tables, leurs 18 pistons SQL et leurs 40 leviers sont actifs dans `2m_moteur/` **`v2.0.0`** (`v2.0.0+8f16939ff3c5`), avec `0` anomalie CI et `0` anomalie d’intégrité `"2M_VIEW_integrite"`.
:::
