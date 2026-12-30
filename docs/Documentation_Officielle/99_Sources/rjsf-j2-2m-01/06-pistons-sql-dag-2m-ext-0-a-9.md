---
titre: Les Pistons SQL numérotés — DAG strict 2M_EXT_{0-9}_
courant: Pistons SQL · 2M_EXT_{0-9}_
chapeau: Voici la colonne vertébrale PostgreSQL 17 du Moteur 2IAM v2.0.0 : 8 prises d’admission à l’étage 0, 10 pistons natifs strictement ordonnés aux étages 1 à 6 (dont 5 lectures 2-RTT et le hot path O(1) surface_execution) et 3 étages 7 à 9 ouverts aux hôtes.
image: une tour de dix étages en verre reliés uniquement par des conduites montantes respectant strictement la loi j < k
---
## La loi d’acier du DAG SQL : un étage `k` ne lit que `j < k`

Implémentée dans **`2m_moteur/base-de-donnees/2m_extensions_sql.mjs`** et **`2m_script.mjs`**, la chaîne SQL du Moteur `2IAM` repose sur **trois invariants vérifiés à la compilation et en CI** :

1. **Grammaire unique** : toute prise ou tout piston de la chaîne suit `/^2M_EXT_([0-9])_[a-z][a-z0-9_]*$/`. Le chiffre retourné par `_2m_stageOf(nom)` fixe son **étage DAG** (`0` à `9`).
2. **Dépendance strictement croissante (`j < k`)** : `_2m_checkStage` retire les commentaires SQL et les chaînes littérales, extrait toutes les références `2M_EXT_<j>_*` du corps SQL et rejette immédiatement toute auto-référence (`j = k`), tout saut à rebours (`j >= k`) et toute référence inexistante. **Un cycle SQL est mathématiquement impossible.**
3. **Repli autonome natif sur `"2IAM"`** : les **8 prises d’admission de l’étage 0** possèdent toutes une alimentation native (`feeds`) sur les tables `"2M_*"` du schéma moteur. Sans aucun branchement hôte dans `2M_EXT_sql`, les **18 pistons natifs** (`8 + 10`) s’installent et tournent à 100 % sur une base PostgreSQL 17 vierge.

{{figure: dagPistonsSql2m | Chaîne DAG complète des 18 pistons SQL natifs 2M_EXT_{0-9}_ (v2.0.0) : 8 prises d’admission à l’étage 0, 10 pistons natifs aux étages 1 à 6 et zone ouverte 7 à 9. :: Chaque flèche reflète une dépendance SQL réelle vérifiée par 2m_extensions_sql.mjs ; les lectures 2-RTT sont matérialisées automatiquement dans les 5 tables 2M_res_*.}}

## La prise racine `2M_EXT_sql` et les 8 prises d’admission (Étage 0)

Les **8 prises d’admission** se répartissent exactement en **3 prises Partie I (`2M4`)** et **5 prises Partie II (`2M6` + `2M9`)**. Toute branche hôte déclarée via `2M_EXT_sql` (`{ bus, from, select }`) est validée colonne par colonne et castée explicitement vers le schéma typé de la prise :

| # | Prise d’étage 0 | Organe | Colonnes contractuelles typées | Alimentation native (`feeds`) |
| :-: | :--- | :---: | :--- | :--- |
| **1** | **`2M_EXT_0_versions`** | `2M4` (`2M2`) | `(scope_id, table_name, ver)` | `"2M_versions"` (`always: true`, `UNION ALL` avec les branches hôtes) |
| **2** | **`2M_EXT_0_reglages`** | `2M4` | `(scope_id, key, value)` | `"2M_reglages_valeurs"` (substituable par l’hôte) |
| **3** | **`2M_EXT_0_formules`** | `2M4` | `(key, sql)` | `"2M_formules_valeurs"` (substituable ; déclenche `2M_TRIG_recompiler`) |
| **4** | **`2M_EXT_0_seq_mapping`** | `2M6` | `(id_projet, seq_code, id_2iam, fichier_source, statut)` | `"2M_seq_mapping"` |
| **5** | **`2M_EXT_0_pivots`** | `2M6` | `(id_projet, cle_pivot, code_element, onglet_xlsx, nature, nom_objet, fichier_source, doc_archi_ref, statut)` | `"2M_pivots_registre"` |
| **6** | **`2M_EXT_0_elements`** | `2M6` | `(id_projet, id_2iam, seq_code, espace_2iam, trigramme, type_element, localisation_archi, attribut_attache, id_contrat, proprietes_element, exceptions_acceptees, motif_exceptions, statut_element)` | `"2M_elements_detail"` joint à `"2M_seq_mapping"` |
| **7** | **`2M_EXT_0_contrats`** | `2M6` | `(id_contrat, type_element, localisation_archi, version_contrat, proprietes_defacto, cles_obligatoires, cles_surchargeables, actif)` | `"2M_contrats_proprietes"` (`19` contrats `'GLOBAL' v0.1` à nu) |
| **8** | **`2M_EXT_0_captures`** | `2M9` | `(id_projet, id_capture, seq_code, id_2iam, ecran, methode, cible_amont, requete_json, reponse_json, statut_sortie, horodate)` | `"2M_ihm_captures"` joint à `"2M_seq_mapping"` |

## Catalogue complet des 10 pistons natifs (Étages 1 à 6)

Les **10 fichiers SQL** de `2m_moteur/base-de-donnees/pistons/` constituent l’intégralité de la chaîne native (`5` vues `VIEW` + `5` fonctions compilées en **lectures 2-RTT `onDemand`**) :

| Étage | Piston SQL natif (`2M_EXT_*`) | Organe | Sorte & Mode | Étages lus (`j < k`) | Rôle exact |
| :---: | :--- | :---: | :--- | :--- | :--- |
| **`1`** | **`2M_EXT_1_table_transcodage`** | `2M6` | `VIEW` | `0_seq_mapping` | Bijection `id_2iam ↔ seq_code`, `couple_lisible`, `est_sentinelle`, `est_actif` |
| **`1`** | **`2M_EXT_1_contrats_resolus`** | `2M6` | `VIEW` | `0_elements`, `0_contrats` | Appariement contrat `(type, loc)` / `'GLOBAL'` (`version_contrat DESC`), fusion `proprietes_effectives`, `est_conforme_contrat` |
| **`2`** | **`2M_EXT_2_elements_complets`** | `2M6` | `FUNCTION` · **2-RTT** (`elementsComplets`) | `0_pivots`, `1_contrats_resolus`, `1_table_transcodage` | Éléments vivants complets : `id_2iam`, `seq_code`, contrat effectif, exceptions et `cles_pivots[]` |
| **`3`** | **`2M_EXT_3_graphe_360`** | `2M8` | `VIEW` | `0_pivots`, `1_contrats_resolus`, `1_table_transcodage` | Boucle 360° complète : `sections_doc[]` ↔ `cle_pivot` ↔ `id_2iam / seq_code` ↔ contrat effectif |
| **`3`** | **`2M_EXT_3_plan_du_site`** | `2M8` | `FUNCTION` · **2-RTT** (`planDuSite`) | `1_table_transcodage` (+ `2M_sitemap_*`, `2M_DOC_*`) | Plan du Site complet : nœuds, `couple_ecran`, prérequis, sections doc et `liens_sortants` JSONB |
| **`3`** | **`2M_EXT_3_ecrans_annotes`** | `2M8` | `FUNCTION` · **2-RTT** (`ecransAnnotes`) | `0_captures`, `1_table_transcodage`, `1_contrats_resolus` | Écrans annotés avec grille de contrôles typés, état actif/inactif et `contratAmont` |
| **`4`** | **`2M_EXT_4_surface_execution`** | `2M9` | `VIEW` · **Hot path `O(1)`** | `0_captures`, `1_table_transcodage` (+ `2M_ecrans_*`, `2M_ihm_*`) | Résolution unique en **1 requête indexée** (séquence, contrôle, prérequis, contrat amont, `iso_verifie`, `politique_iso_strict`) : **`1,79 ms` méd. / `2,93 ms` P95** (40 écrans / 200 contrôles) |
| **`5`** | **`2M_EXT_5_couverture_iso`** | `2M9` | `FUNCTION` · **2-RTT** (`couvertureIso`) | `4_surface_execution` (+ `2M_projets_hotes`, `2M_sitemap_noeuds`) | Indicateurs de certification : `nb_ecrans`, `nb_controles_actifs`, `taux_couverture_contrats`, `taux_couverture_iso`, `politique_iso_strict` |
| **`6`** | **`2M_EXT_6_audit_coherence`** | `2M10` | `VIEW` | `1_contrats_resolus`, `1_table_transcodage`, `4_surface_execution` | Audit unifié 5 anomalies (`CONTRAT_NON_CONFORME`, `ELEMENT_SANS_SEQUENCE`, `ECRAN_CONTROLE_ARCHIVE`, **`CONTROLE_BACK_SANS_CONTRAT_AMONT`**, `CAPTURE_REF_NON_VERIFIEE_ISO`) |
| **`6`** | **`2M_EXT_6_projection_o1`** | `2M10` | `FUNCTION` · **2-RTT** (`projectionO1`) | `1_table_transcodage`, `1_contrats_resolus`, `4_surface_execution`, `5_couverture_iso` | Projection serveur consolidée : `prochain_seq`, `checksum_seq`, `checksum_sha256`, `nb_anomalies_structurelles`, `couvertureIso` et tableau `entries` |

## Étages 7 à 9 — Zone ouverte aux modules `2M_<TRIG>_*` et aux hôtes

Aucun piston du noyau n’occupe les étages **`7`, `8` et `9`**. Tout projet hôte ou module `2M_<TRIG>_*` peut ajouter des vues ou fonctions analytiques via la prise `2M_EXT_sql`, sans jamais pouvoir écraser ni contourner les étages natifs `1..6` :

```js
// Exemple réel de branchement sur `2M_EXT_sql` (API `_2m_assemble` de `2m_shell.mjs`)
const fournisseurHote = {
  id: 'forecast-analytics',
  '2M_EXT_sql': [
    {
      piston: '2M_EXT_7_couverture_par_trigramme',
      sql: `CREATE VIEW "2M_EXT_7_couverture_par_trigramme" AS
            SELECT id_projet, trigramme, count(*) AS nb_elements,
                   count(*) FILTER (WHERE est_conforme_contrat) AS nb_conformes
            FROM "2M_EXT_1_contrats_resolus"
            GROUP BY id_projet, trigramme;`,
    },
  ],
};
```

## Contrôles du compilateur `2m_extensions_sql.mjs` & `2m_script.mjs`

Avant toute exécution DDL dans PostgreSQL 17, le compilateur impose **cinq vérifications bloquantes** :

1. **Frontière étages natifs vs hôte** (`_2m_validatePistonDefinition`) : un piston fourni par un `provider` hôte doit impérativement se placer aux étages **`7..9`** ; les étages **`1..6`** sont inviolables.
2. **Déclaration stricte sans objet clandestin** : le SQL d’un piston doit débuter par `CREATE [OR REPLACE] VIEW | MATERIALIZED VIEW | FUNCTION | PROCEDURE "<nom_exact>"`, ne créer aucun autre objet SQL et ne contenir aucun `DROP`, `ALTER` ou `TRUNCATE`.
3. **Loi DAG `j < k` sans faux positif** (`_2m_checkStage`) : après retrait des commentaires (`--`, `/* */`) et des chaînes littérales `'...'`, chaque référence `2M_EXT_<j>_*` citée doit exister dans le graphe et vérifier `j < k`.
4. **Compilation 2-RTT & `@formula`** (`_2m_compileAllPistons`) : tout piston fonctionnel `RETURNS TABLE` est confié à `2M_PROC_declarer_traitement` (options `jit = off`, `plan_cache_mode = force_generic_plan`), et chaque lecture déclarée dans `readings` génère automatiquement `2M_PROC_<lecture>`, sa table matérialisée `2M_res_<lecture>` et son graphe de capteurs (`2M_PROC_surveiller_tables`).
5. **Inscription & auto-contrôle d’intégrité** (`_2m_registerSql`) : chaque objet créé est inscrit dans `"2M_objets"`, puis `"2M_VIEW_integrite"` est vérifiée dans la même transaction ; tout objet manquant ou intrus provoque un `ROLLBACK` intégral.
