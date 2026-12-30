---
titre: Le SSOT "2IAM" v2.0.0, Pivot :3430 et Modèle à 2 Tables (360°)
courant: SSOT "2IAM", Pivot :3430 & 360°
chapeau: Dans le schéma dédié PG 17 "2IAM" (31 tables, 2 projets · 209 séquences actives : BPM 115 + Forge 94, 96 pivots, 260 mappings, 23 écrans, 124 sections 3D) exposé par le service autonome :3430, la Table 1 relie PF-* aux IDs 2IAM et la Table 2 impose le codage par exception.
image: un noyau autonome "2IAM" à 31 tables et 209 séquences servi sur :3430 où PF-*, détail typé et seqCode s’emboîtent en O(1)
---
## Pourquoi le modèle à 2 tables dans le SSOT `"2IAM"` change d’échelle

Pour relier durablement **toutes les documentations du projet** (les **`53` PDF**, les **18 `.md`** d’extraction d’objets et le classeur **`.xlsx`**) à l’**intérieur fin du code**, le modèle de données de la technologie `2IAM` est **livré en boîte noire autonome `2m_moteur/ v2.0.0`** dans le **SSOT unique PostgreSQL 17 `"2IAM"`** (installé par `base-de-donnees/installation/moteur-2iam.mjs`, avec **0 doublon** dans `"Operations"`). Au sein de ses **31 tables** (`19` tables Partie I `2M1–2M5` + `12` tables Partie II `2M6–2M10`), le cœur sémantique s’articule autour de **deux tables complémentaires** couplées à la table d’indirection non recyclable **`"2IAM"."2M_seq_mapping"`** :

1. **Table 1 — Mapping d’appartenance (`"2IAM"."2M_mapping_pivots"`) : `Clé Pivot (PF-*)` `1:N` `ID 2IAM`**
   - La **Clé Pivot `PF-<CODE>-<NUM4>`** (enregistrée dans `"2IAM"."2M_pivots_registre"`) est l’**élément englobant** : elle pointe l’objet (fichier source / table / module / écran) et fait directement le lien avec la chaîne documentaire complète (`PDF ↔ .md ↔ .xlsx`).
   - Elle recense **tous les IDs `2IAM`** contenus à l’intérieur de cet objet (`FK` composite `(id_projet, id_2iam)` vers la Table 2).
2. **Table 2 — Détail typé & Propriétés strictes (`"2IAM"."2M_elements_detail"`) : `ID 2IAM` → `type_element` + `attribut attaché` + `propriétés intrinsèques` + `exceptions_acceptees`**
   - Part directement de l’**`ID 2IAM`** (déjà rattaché à sa Clé Pivot via la Table 1 et à son entier court immuable `seq_code` dans `"2IAM"."2M_seq_mapping"`) ;
   - Pose l’information la plus structurante de chaque élément : **son `type_element` canonique neutre** (référencé dans `"2IAM"."2M_types_elements"` — **19 types** en bijection `19 ↔ 19` avec Forecast) et l’**attribut fortement attaché** dans le code ;
   - Résout automatiquement son contrat strict dans `"2IAM"."2M_contrats_proprietes"` (**28 contrats actifs** = **19 `'GLOBAL' v0.1`** neutres + **9 spécialisés Forecast `v1.0`**) selon `(type_element, localisation_archi)` et porte ses propriétés d’instance (hors configuration) ainsi que ses éventuelles **`exceptions_acceptees`** motivées.

{{figure: boucle360Mapping | Boucle complète à 360° adossée au SSOT "2IAM" v2.0.0 & Pivot :3430 : Table 1 (PF-* ↔ ID), Table 2 (19 types / 28 contrats), 2M_seq_mapping (209 IDs : 115 BPM + 94 Forge) et projection O(1) (< 0,001 ms). :: L’IA et Forge Forecast disposent d’un graphe sémantique complet reliant les 53 PDF aux 209 éléments live en O(1).}}

## L’effet multiplicateur sur la standardisation du code

Formaliser dans la **Table 2** les propriétés intrinsèques de chaque élément en fonction du couple **`(type_element, emplacement)`** — sans les mélanger avec des paramètres de configuration (`REG_parameters`) — crée un levier de standardisation exceptionnel :

- **Parcours exhaustif à l’intérieur de tout objet et par type** : depuis une Clé Pivot `PF-*`, le piston **`2M_EXT_3_graphe_360`** parcourt instantanément tous les éléments contenus dans l’objet ; inversement, on interroge tous les éléments d’un même `type_element` sur toute la plateforme.
- **Contrat strict de propriétés par `(type_element, localisation_archi)`** : chaque type d’élément placé à un endroit précis hérite automatiquement d’un **jeu de propriétés obligatoire, normé et vérifiable** — zéro propriété oubliée, zéro divergence locale d’un outil à l’autre.
- **Distinction absolue Propriétés vs Configuration** : les propriétés de la Table 2 décrivent **ce qu’est intrinsèquement l’élément dans le code** (nature, attribut attaché, cible de navigation, incidence back, contrat CHUB, statut de retour) ; la configuration dynamique reste isolée dans `REG_parameters`.
- **Exécution ISO `IHM ≡ 2IAM` sans Bassine ni Catalogue de Modes** : le moteur `2IAM` lit sa surface exécutable en `O(1)` (`2M_EXT_4_surface_execution` + RAM `entries[0..N] < 0,001 ms`), vérifie ses captures de référence (`2M_EXT_5_couverture_iso`) et opère directement en amont de `CHUB`. La **Bassine** et le **Catalogue de Modes stocké** sont **définitivement retirés hors protocole** (`0` table `2M_BAS_*` ou `2M_MOD_*` dans `"2IAM"`).

### Coder par exception : standard de facto et surcharge contrôlée

Ce contrat strict de propriétés par `(type_element, localisation_archi)` fait basculer toute la plateforme dans un mode d’ingénierie supérieur : **le codage par exception** :

- **Le standard s’applique de facto** : dès qu’un élément d’un `type_element` donné est créé à un emplacement donné par Forge Forecast, il hérite automatiquement de 100 % de ses propriétés intrinsèques standard via `2M_EXT_1_contrats_resolus` — sans rien réécrire.
- **Surcharge réservée aux seules exceptions acceptées** : pour déroger légitimement au standard, on ne casse pas la règle ; on **surcharge uniquement les clés autorisées** (`cles_surchargeables`) dans `exceptions_acceptees` avec un `motif_exceptions` explicite (`>= 8` caractères).
- **Zéro dérive silencieuse** : toute différence non déclarée dans `exceptions_acceptees` est bloquée nativement en base par le trigger **`2M_TRIG_BEF_valider_detail`** et remontée par **`2M_EXT_6_audit_coherence`**.

| Exemple de `type_element` | Emplacement (contexte `PF-*`) | Propriétés intrinsèques strictes (Table 2 · hors configuration) |
| :--- | :--- | :--- |
| `bouton_navigation` | Front `N3` (`N3/front/cadre1_mpv`) | `attribut_code`, `id_page_depart`, `id_page_arrivee`, `incidence_back: false`, `renvoie_page_arrivee: true` |
| `bouton_action_back` | Front `N3` (`N3/front/ecran_metier`) | `attribut_code`, `id_back_actionne`, `demande_chub`, `incidence_back: true`, `journalise_2iam: true`, `idempotence_requise` |
| `liste_selection` / `case_a_cocher` | Front `N3` (`N3/front/ecran_metier`) | `nom_champ`, `lecture_seule`, `lisible_si_inactif: true`, `selection_multiple` |
| `service_metier` (`ligne_service_n2`) | Back `N2` (`N2/back/ligne_service`) | `regle_unicite_ligne: true`, `exposition_chub: "mw-n2"`, `exige_utilisateur: true` |
| `entree_passerelle` (`demande_chub`) | Back `N2` (`N2/chub/catalogue`) | `exposition: "mw-n2"`, `contrat_strict: true`, `exige_utilisateur: true` |

## SSOT PostgreSQL 17 livré `v2.0.0` : Schéma `"2IAM"` (`2m_moteur/` via `moteur-2iam.mjs`)

L’intégralité du Moteur `2IAM` est installée de manière atomique et idempotente par **`base-de-donnees/installation/moteur-2iam.mjs`** dans le schéma dédié **`"2IAM"`** (isolé automatiquement en `"2IAM_<sch>"` en tests parallèles, avec **0 doublon** dans `"Operations"`) et vérifiée par `npm run base:verifier` et `npm run base:verifier:jambe2`.

### Architecture des 31 tables (`19` Partie I + `12` Partie II) et des 10 pistons SQL `2M_EXT_{1..6}_*`

| Objet SQL (`"2IAM"."2M_*"`) | Rôle dans le SSOT `2IAM` (`v2.0.0`) |
| :--- | :--- |
| **Partie I · Général (`19` tables)** | Organes `2M1–2M5` : registre (`2M_objets`, `2M_etats`, `2M_transitions`), stockage (`2M_versions`, `2M_recus`, `2M_journal`), moteur de calculs & caches DAG (`2M_reglages*`, `2M_formules*`, `2M_traitements`, `2M_procedures`, `2M_empreintes` + 5 caches matérialisés de pistons) |
| **`"2M_projets_hotes"` & `"2M_seq_mapping"`** | Multi-projets + indirection **`0..N` non recyclable (tombstone)** : **`2` projets hôtes / `209` séquences actives** (`211` lignes avec les 2 sentinelles `0`) : **`forecast-bpm`** (`115` IDs `Σ = 6 670`, `2iam-mapping-bpm.lock.json`) + **`forecast-forge`** (`94` IDs `Σ = 4 465`, `2iam-mapping.lock.json`) |
| **`"2M_types_elements"`** | Référentiel canonique des **19 types d’éléments neutres** en bijection stricte **`19 ↔ 19`** avec Forecast (`ecran`, `bouton_navigation`, `bouton_action_back`, `liste_selection`, `case_a_cocher`, `service_metier`, `service_transverse`, `entree_passerelle`, `table_stockage`, `routine_calcul`, `variable_structurante`…) |
| **`"2M_contrats_proprietes"`** | **28 contrats actifs** = **19 contrats neutres `'GLOBAL' v0.1`** + **9 contrats spécialisés Forecast `v1.0`** (`proprietes_defacto`, `cles_obligatoires`, `cles_surchargeables`) |
| **`"2M_pivots_registre"`** | Registre persistant et immuable des **Clés Pivots `PF-<CODE>-<NUM4>`** (`96` lignes live en PG 17, `PDF ↔ .md ↔ .xlsx`, zéro décalage à vie) |
| **`"2M_elements_detail"`** *(Table 2)* | Détail typé par `(id_projet, id_2iam)` (**`209` lignes live**) : `type_element`, `localisation_archi`, `attribut_attache`, `id_contrat`, `proprietes_element`, `exceptions_acceptees` et `motif_exceptions` |
| **`"2M_mapping_pivots"`** *(Table 1)* | Appartenance `1:N` entre `cle_pivot` (`PF-*`) et `id_2iam` (**`260` lignes live**), avec `relation_type`, `onglet_xlsx`, `fichier_source`, `doc_archi_ref`, `statut_sync` |
| **Cartographie & Protocole (`5` tables)** | `2M_DOC_sections_ia` (**`124` sections 3D BPM**), `2M_sitemap_noeuds` (**`23` écrans** : `18` BPM + `5` Forge), `2M_sitemap_liens`, `2M_ecrans_elements`, `2M_ihm_captures` (total Partie II = **12 tables**, **0** table Bassine ou Modes) |
| **`"2M_TRIG_BEF_valider_detail"`** | **Garde-fou natif du codage par exception** (+ `2M_TRIG_BEF_proteger_seq` anti-recyclage) : résout le contrat, bloque toute dérive silencieuse, impose `motif_exceptions >= 8 car.` |
| **`"2M_EXT_1_contrats_resolus"`** | Piston étage 1 : fusionne `proprietes_defacto \|\| proprietes_element \|\| exceptions_acceptees`, expose `est_exception` et contrôle `est_conforme_contrat` (couplé à `2M_EXT_1_table_transcodage` & `2M_EXT_2_elements_complets`) |
| **`"2M_EXT_3_graphe_360"`** | Piston étage 3 : jointure 360° complète `2M_pivots_registre ↔ 2M_mapping_pivots ↔ 2M_EXT_1_contrats_resolus ↔ 2M_EXT_1_table_transcodage` (complété par `2M_EXT_3_ecrans_annotes` et `2M_EXT_3_plan_du_site`) |
| **`"2M_EXT_4_surface_execution"`** | Piston étage 4 : surface exécutable `O(1)` par écran/contrôle, distinguant Classe A (lecture/nav) et Classe B (écriture back + capture amont requise) |
| **`"2M_EXT_5_couverture_iso"`** | Piston étage 5 : mesure exacte des taux de couverture contrats et captures ISO `IHM ≡ 2IAM` par projet |
| **`"2M_EXT_6_audit_coherence"`** | Piston étage 6 : audit unifié (`0` ligne erreur = 100 % sain · exécuté par `base:verifier` et `base:verifier:jambe2`) |
| **`"2M_EXT_6_projection_o1"`** | Piston étage 6 : projection consolidée `O(1)` (`209` séquences sur `2` projets : `Σ = 6 670` BPM / `Σ = 4 465` Forge, couverture ISO, anomalies et tableau `entries[0..N]`) chargée en RAM **`< 0,001 ms`** |

### Table 1 — `"2IAM"."2M_mapping_pivots"` (Mapping Documentation/Objet ↔ IDs `2IAM`)

| Colonne SQL | Type | Rôle |
| :--- | :--- | :--- |
| `id_projet` | `text NOT NULL FK` | Projet hôte (`forecast-bpm` ou `forecast-forge`, `FK → "2M_projets_hotes"`) |
| `cle_pivot` | `text NOT NULL FK` | Clé Pivot englobante `PF-<CODE>-<NUM4>` (`FK → "2M_pivots_registre"`) |
| `id_2iam` | `text NOT NULL FK` | Identifiant `2IAM` contenu dans l’objet (`FK → "2M_elements_detail"`) |
| `relation_type` | `text NOT NULL` | `contient_element` · `pilote_action` · `expose_route` · `stocke_table` · `reference_doc` |
| `onglet_xlsx` / `fichier_source` | `text NOT NULL` | Onglet exact `.xlsx` et fichier code/SQL extrait dans le `.md` correspondant |
| `doc_archi_ref` / `statut_sync` | `text NOT NULL` | Document parent + `valide` · `a_verifier` · `archive` (contrôlé par `2M_EXT_6_audit_coherence`) |

### Table 2 — `"2IAM"."2M_elements_detail"` (Détail Typé, Attribut, Propriétés & Exceptions)

| Colonne SQL | Type | Rôle |
| :--- | :--- | :--- |
| `(id_projet, id_2iam)` | `PRIMARY KEY` | Identifiant canonique `2IAM` par projet (`N3...END/AND` ou `N2...END/AND`) |
| `espace_2iam` / `trigramme` | `text NOT NULL` | Espace (`N3` / `N2`, extensible) et trigramme (`CHECK` cohérent avec `id_2iam`) |
| `type_element` | `text NOT NULL FK` | **Type canonique neutre** parmi les **19 types** (`FK → "2M_types_elements"`) |
| `localisation_archi` | `text NOT NULL` | Emplacement architectural exact (`N3/front/cadre1_mpv`, `N2/back/ligne_service`, `GLOBAL`…) |
| `attribut_attache` | `text NOT NULL` | Attribut fortement attaché à l’élément dans le code (`attribut="..."` / `rjs2iam="<seqCode>"`) |
| `id_contrat` | `text FK` | Contrat strict auto-résolu parmi les **28 contrats** de `"2M_contrats_proprietes"` |
| `proprietes_element` | `jsonb NOT NULL` | **Propriétés intrinsèques d’instance** (hors configuration) fusionnées avec `proprietes_defacto` |
| `exceptions_acceptees` | `jsonb NOT NULL` | **Surcharges par exception** sur `cles_surchargeables` uniquement (`{}` = 100 % standard) |
| `motif_exceptions` | `text NOT NULL` | Justification explicite / ADR obligatoire (`>= 8 car.`) dès que `exceptions_acceptees <> '{}'` |

### Service HTTP Autonome `:3430` (Option B · Pivot `rjs-moteur-autonome-v1`)

Depuis le 30 décembre 2026, le Moteur `2IAM` tourne en **service HTTP autonome hors-jambe** sur le port **`:3430`** (`scripts/serveur-2iam.mjs` + `shared/moteurs-autonomes/adaptateur-2iam.mjs`, contrat universel **`rjs-moteur-autonome-v1`**, préfixe `/api/moteurs/2iam`). Le Dispatcheur Bi-CHUB `:3400` y route en priorité **`8 / 13` demandes `CHUB.2IAM.*`** (`PROJECTION.LIRE`, `SITEMAP.LIRE`, `ECRANS.LIRE`, `COUVERTURE_ISO.LIRE`, `COHERENCE.AUDITER`, `PROTOCOLE.EXECUTER`, `MANUEL.LIRE`, `IDS.POOL.LIRE`), en totale indépendance des Jambes 1 (`:3410`) et 2 (`:3420`) — permettant de piloter BPM sur `:3410` même Jambe 2 éteinte (`2iam-pivot-autonome-option-b.test.mjs`). Supervisé dans `/healthz` (**`4/4` healthy** aux côtés du Moteur Autonome de Financement Option 3A **`:3440`**).

### Projections RAM `O(1)`, Lockfiles Git & Retrait définitif Bassine / Modes

- **`"2IAM"."2M_seq_mapping"` → Lockfiles SHA-256** : `api/data/2iam/2iam-mapping.lock.json` (`forecast-forge` : `1..94`, `Σ = 4 465`) et `api/data/2iam/2iam-mapping-bpm.lock.json` (`forecast-bpm` : `1..115`, `Σ = 6 670`) scellent les **`209` séquences actives** et alimentent l’Anneau 1 pur Angular (`33` vues / `174` attributs).
- **`"2IAM"."2M_EXT_6_projection_o1"()` → Projection RAM `entries[0..N]` (`< 0,001 ms`)** : indexation directe en mémoire sans requête SQL pour le pilotage protocole, combinée aux `10` pistons `2M_EXT_{1..6}_*` compilés en DAG strict `j < k` au-dessus des `8` prises `2M_EXT_0_*` (`18` objets DAG au total).
- **Audit natif `"2IAM"."2M_EXT_6_audit_coherence"` + `"2IAM"."2M_VIEW_integrite"`** : certifie `0` anomalie structurelle, `0` séquence orpheline, `0` contrat violé et `0` table Bassine ou Catalogue de Modes stocké (`2M_BAS_*` / `2M_MOD_*` retirés hors protocole).

## Table de correspondance des Clés Pivots (`PF-*`)

| Plage / Clé Pivot | Élément d’architecture rattaché à la boucle GIAM / 2IAM / SSOT `"2IAM"` | Onglet `.xlsx` |
| :--- | :--- | :--- |
| `PF-IF1-0001..PF-IF1-0051` | **Cadre 1 MPV & Directives `2IAM` Front (Anneau 1 pur)** | `01b_IFACE_Cadre1_MPV_2IAM` |
| `PF-J2A-0001..PF-J2A-0907` | **Applications N3 (`forge`, `programme`, `exp`)** | `04b_J2_Apps_N3_Exp_Forge` |
| `PF-J2N-0001..PF-J2N-1006` | **Middlewares N2 (`dev-fab-*`, `ops-2iam`, `VCI`)** | `04c_J2_MW_N2_Exp_Forge` |
| `PF-J2M-0001..PF-J2M-1999` | **SSOT `"2IAM"` (`31` tables `v2.0.0`) & Moteur 2 (`"Operations"` `EP_<TRIG>_*`, `0` doublon `2M_*`)** | `04e_J2_Moteur2_Prg_Ops` |
| `PF-GOU-0001..PF-GOU-0343` | **Gouvernance CI, Registres, Lockfile & Garde-fous** | `05_Gouvernance_CI_Liv` |
