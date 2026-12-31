---
titre: Le schéma unique "2IAM" (32 tables), les 12 tables Partie II et "Operations"
courant: Schéma SSOT "2IAM" (32 tables)
chapeau: En v2.0.0, le schéma dédié "2IAM" devient l’unique source de vérité (SSOT) avec exactement 32 tables PostgreSQL 17 (20 Général + 12 Métier), zéro doublon dans "Operations" et retrait définitif de la Bassine et du Catalogue de Modes.
image: un schéma relationnel unifié "2IAM" montrant les 19 tables Partie I, les 12 tables métier Partie II et la frontière nette avec "Operations"
---
## Unification SSOT : `"2IAM"` unique, zéro doublon `"Operations"."2M_*"`

En v2.0.0, la dualité transitoire V2 a été définitivement supprimée : le script historique `base-de-donnees/installation/2iam-modele-moteur2.sql` a été retiré du dépôt et remplacé par l’installateur autonome **`base-de-donnees/installation/moteur-2iam.mjs`** (exact miroir de `financement.mjs` pour le schéma `"Financement"` de `F_*`).

- **Production (`hostSchema = 'public'`)** : un seul schéma dédié **`"2IAM"`** partagé entre Jambe 1 et Jambe 2 ;
- **Bases d’essai isolées (`hostSchema = 'essai_...'`)** : schéma dédié **`"2IAM_<hostSchema>"`** créé et détruit sans `CASCADE` à chaque test parallèle ;
- **Contrôle automatique permanent** : `verifierMoteurExploitation` (`npm run base:verifier:jambe2`) et `api/test/2iam-modele-2m.test.mjs` prouvent systématiquement **`32` tables** dans `"2IAM"`, **`0` table `"2M_*"`** dans `"Operations"`, et **`0` anomalie** d’intégrité et de cohérence.

{{figure: modeleSsot2iam | Architecture SSOT unique du schéma "2IAM" en PostgreSQL 17 (v2.0.0) : 19 tables Partie I Général (2M1–2M5), 12 tables métier persistantes Partie II (7 en 2M6, 4 en 2M8, 1 en 2M9), 10 pistons SQL natifs et frontière étanche avec "Operations". :: Aucune table 2M_* n’est dupliquée dans "Operations" ; 2M_BAS_intentions et 2M_MOD_catalogue ont été définitivement retirés.}}

## Inventaire exact des `32` tables du schéma `"2IAM"` (`20` Partie I + `12` Partie II)

### Partie I — Moteur Général (`2M1–2M5` · `20` tables)

Calquée à 100 % sur `M1–M5` et `F1–F5` (sans couplage `RJSF TM`), la Partie I installe exactement **`20` tables** d’infrastructure moteur dans `"2IAM"` :

| Organe | Nb tables | Tables PostgreSQL 17 dans `"2IAM"` | Persistance (`keeps_data`) & Rôle |
| :--- | :---: | :--- | :--- |
| **`2M1` Registre** | **`3`** | `"2M_objets"`, `"2M_etats"`, `"2M_transitions"` | Inventaire auto-vérifié des objets (`2M_VIEW_integrite`), machines à états et transitions licites (`2m_script.mjs`, `2m_registry.sql`) |
| **`2M2` Stockage** | **`4`** | `"2M_versions"`, `"2M_recus"`, `"2M_journal"`, `"2M_journal_stats"` | **`keeps_data = true`** · Compteurs `O(1)` par `(scope_id, table_name)`, reçus d’idempotence (`request_key`), journal ACID et compteurs statistiques sharded `2M_journal_stats` (16 buckets, `0 seq_scan` sur `2M_journal`) (`2m_storage.sql`) |
| **`2M3` Objets** | **`0`** | *(générateur déclaratif `2m_schema.mjs`)* | Hôte natif d’objets, révision optimiste et 3 gardes structurelles `G` (sans table fixe) |
| **`2M4` Calculs** *(catalogues)* | **`8`** | `"2M_reglages"`, `"2M_reglages_valeurs"`, `"2M_reglages_historique"`, `"2M_formules"`, `"2M_formules_valeurs"`, `"2M_traitements"`, `"2M_procedures"`, `"2M_empreintes"` | Réglages typés (`*_valeurs` & `*_historique` **`keeps_data = true`**), formules compilées SQL, traitements DAG, procédures et empreintes 2-RTT (`2m_calculations.sql`) |
| **`2M4` Calculs** *(caches 2-RTT)* | **`5`** | `"2M_res_elementsComplets"`, `"2M_res_planDuSite"`, `"2M_res_ecransAnnotes"`, `"2M_res_couvertureIso"`, `"2M_res_projectionO1"` | Tables de résultats matérialisés générées automatiquement par `"2M_PROC_declarer_lecture"` pour les `5` lectures nommées 2-RTT |
| **`2M5` Services** | **`0`** | *(routeur neutre des leviers `L`, traducteurs `T` et émetteur `E`)* | Adressage neutre, introspection et bus de traces (sans table SQL) |

### Partie II — Socle Métier Protocole (`2M6–2M10` · `12` tables persistantes `keeps_data = true`)

Toutes les tables de Partie II survivent aux mises à niveau (`CREATE TABLE IF NOT EXISTS`, `keeps_data = true`) et portent une clé multi-projets (`id_projet`) :

| Organe | Script SQL | Nb tables | Tables PostgreSQL 17 | Rôle exact & Contraintes clés |
| :--- | :--- | :---: | :--- | :--- |
| **`2M6` Mapping** | `2m_mapping.sql` | **`7`** | **`"2M_projets_hotes"`** | Registre multi-projets hôtes (`PK id_projet`), `mode_attribut` (`sequence`/`id_complet`), compteur monotone `prochain_seq` (`FOR UPDATE`) |
| **`2M6` Mapping** | `2m_mapping.sql` | | **`"2M_seq_mapping"`** | Indirection **`0..N`** (`PK (id_projet, seq_code)`, `UNIQUE (id_projet, id_2iam)`), **sentinelle `0` immuable** (`SENTINELLE_0`), politique *tombstone* non recyclable (`2M_TRIG_BEF_proteger_seq`) |
| **`2M6` Mapping** | `2m_mapping.sql` | | **`"2M_types_elements"`** | **`19` types canoniques neutres** (`PK type_element`, `9` familles fermées, `espaces_autorises` non vide) |
| **`2M6` Mapping** | `2m_mapping.sql` | | **`"2M_contrats_proprietes"`** | Contrats stricts de propriétés intrinsèques (`PK id_contrat ^CTR_`, **`19` `'GLOBAL' v0.1`** + `9` spécialisés Forecast = **`28` actifs** en live) |
| **`2M6` Mapping** | `2m_mapping.sql` | | **`"2M_pivots_registre"`** | Registre immuable des Clés Pivots 3D `PF-*` (`PK (id_projet, cle_pivot)`, `UNIQUE (id_projet, onglet_xlsx, nature, nom_objet, fichier_source)`) |
| **`2M6` Mapping** | `2m_mapping.sql` | | **`"2M_elements_detail"`** *(Table 2)* | Détail typé (`PK (id_projet, id_2iam)`), `attribut_attache`, `proprietes_element`, `exceptions_acceptees`, trigger **`2M_TRIG_BEF_valider_detail`** (Codage par Exception, `motif >= 8 car.`) |
| **`2M6` Mapping** | `2m_mapping.sql` | | **`"2M_mapping_pivots"`** *(Table 1)* | Appartenance **`1:N`** Clé Pivot `PF-*` ↔ `id_2iam` (`PK (id_projet, cle_pivot, id_2iam)`, `relation_type`, `statut_sync`) |
| **`2M7` Réconciliation** | *(aucun)* | **`0`** | *(opère sur `2M6`)* | Frontière code hôte : parseur `2M_EXT_R_parseurAttributs`, Shadow Workspace (verrou SHA-256), lockfile `2iam-mapping.lock.json`, réglage **`reconciliation.auto_allouer`** (`true` par défaut) |
| **`2M8` Cartographie** | `2m_cartographie.sql` | **`4`** | **`"2M_DOC_sections_ia"`** | Sections et paragraphes documentaires ancrés sur `cles_pivots text[]` (index GIN) et `ids_2iam text[]` |
| **`2M8` Cartographie** | `2m_cartographie.sql` | | **`"2M_sitemap_noeuds"`** | Nœuds écrans/routes du Plan du Site (`PK (id_projet, code_ecran)`, parent sans auto-boucle, `prerequis_ecrans`, `est_point_entree`) |
| **`2M8` Cartographie** | `2m_cartographie.sql` | | **`"2M_sitemap_liens"`** | Transitions dirigées entre écrans reliées au déclencheur `id_2iam_declencheur`, poids BFS et `incidence_back` |
| **`2M8` Cartographie** | `2m_cartographie.sql` | | **`"2M_ecrans_elements"`** | Contrôles typés positionnés sur un écran (`PK (id_projet, code_ecran, id_2iam)`, grille `zone/ligne/colonne/ordre`, `est_visible`, `est_actif`, `etat_initial`, `id_capture_reference`) |
| **`2M9` Protocole** | `2m_protocole.sql` | **`1`** | **`"2M_ihm_captures"`** | Contrats d’appel amont (`PK (id_projet, id_capture)`, `methode`, `cible_amont`, `requete_json`, `reponse_json`, `classe_interaction A/B`, `est_reference`, `iso_verifie`) + réglage **`protocole.iso_strict`** (`false` par défaut) |
| **`2M10` Cohérence** | *(aucun)* | **`0`** | *(audit & projection étage 6)* | Contrôle d’intégrité `2M_VIEW_integrite`, audit unifié `2M_EXT_6_audit_coherence` et projection 2-RTT `2M_EXT_6_projection_o1` |

:::retenir
**Retrait définitif acté en v2.0.0** : les anciennes tables **`2M_BAS_intentions`** (Bassine d’intentions / rationalisation / épuisement) et **`2M_MOD_catalogue`** (catalogue de Modes stockés) ont été **définitivement supprimées** du schéma `"2IAM"`. L’essai `api/test/2m-moteur-l09.test.mjs` vérifie formellement `tables2m.length === 32` et l’absence totale de tout préfixe `2M_BAS_*` ou `2M_MOD_*` dans le schéma installé.
:::

## Les `23` index couvrants natifs (`2M_IDX_*`)

La performance constante des écritures, de l’audit étage 6 et du hot path `O(1)` repose sur **`23` index couvrants** répartis sur les scripts SQL de `"2IAM"` :

- **Partie I (`2` index)** : `2M_IDX_journal_perimetre` (`2M_journal`), `2M_IDX_reglages_historique_lecture` (`2M_reglages_historique`) ;
- **`2M6` Mapping (`10` index)** : `2M_IDX_seq_mapping_statut`, `2M_IDX_seq_mapping_fichier` (partiel), `2M_IDX_contrats_type_loc` (partiel `WHERE actif`), `2M_IDX_pivots_onglet`, `2M_IDX_pivots_fichier`, `2M_IDX_elements_type_loc`, `2M_IDX_elements_espace_tri`, `2M_IDX_elements_exceptions` (partiel `WHERE exceptions_acceptees <> '{}'::jsonb`), `2M_IDX_mapping_id2iam`, `2M_IDX_mapping_statut` ;
- **`2M8` Cartographie (`8` index)** : `2M_IDX_doc_sections_doc`, `2M_IDX_doc_sections_pivots` (`GIN` sur `cles_pivots`), `2M_IDX_sitemap_noeuds_route`, `2M_IDX_sitemap_noeuds_id2iam` (partiel), `2M_IDX_sitemap_liens_src` (partiel `WHERE actif`), `2M_IDX_sitemap_liens_cible` (partiel `WHERE actif`), `2M_IDX_ecrans_elements_ecran`, `2M_IDX_ecrans_elements_id2iam` ;
- **`2M9` Protocole (`3` index)** : `2M_IDX_ihm_captures_seq`, `2M_IDX_ihm_captures_id2iam`, `2M_IDX_ihm_captures_ecran` — tous strictement nommés `2M_IDX_*`.

## Frontière étanche avec `"Operations"` et convention `2M_<TRIG>_*`

Le schéma **`"Operations"`** (Moteur #2 de la Jambe 2) ne contient plus **aucune table `2M_*`**. Il héberge exclusivement les tables métier d’exploitation propres à l’hôte Forecast, tandis que `"2IAM"` demeure 100 % agnostique et multi-projets :

| Schéma PG 17 | Tables portées | Rôle exclusif |
| :--- | :--- | :--- |
| **`"2IAM"`** *(SSOT moteur)* | `32` tables **`"2M_*"`** (`20` Partie I + `12` Partie II) | Protocole universel `2IAM` (indirection `0..N`, contrats, pivots 3D, Plan du Site, Écrans Annotés, captures ISO, pistons DAG `2M_EXT_*`) |
| **`"Operations"`** *(hôte Forecast)* | **`EP_FID_ids`**, **`EP_FID_seq_n3`**, **`EP_FID_seq_n2`** | Fabrique d’IDs Forecast (`dev-fab-2iam-ids`) : séquences continues par espace (`N3`/`N2`), forge post-INSERT et synchro Base (`0`) → JSON (`1`) |
| **`"Operations"`** *(hôte Forecast)* | **`EP_IAM_action_logs`** | Journal horodaté Back-Office (`ops-2iam`) : `startedAt`, `finishedAt`, `durationMs`, `triggerUiId`, `backendActionId`, **`actorType IN ('humain','ia','systeme')`** (zéro reliquat `'mode'`) |

Enfin, la règle de nommage **`2M_<TRIG>_*`** reste en vigueur dans `"2IAM"` pour tout module spécialisé posé sur le moteur (ex. **`2M_DOC_sections_ia`** pour le corpus documentaire IA-First), tandis que **`2M_*`** sans trigramme reste réservé au noyau du moteur.
