---
titre: Boucle 360°, 10 Pistons SQL v2.0, Audit d’intégrité et Projection O(1)
courant: Boucle 360°, Pistons & Projection O(1)
chapeau: Les 10 pistons SQL natifs du DAG 2M_EXT_{1..6}_* relient la documentation officielle (PDF, .md, Excel) jusqu’à chaque élément typé et à la surface d’exécution O(1), tout en garantissant 0 anomalie sur le live Forge.
image: une boucle lumineuse fermée reliant PDF, .md, Excel, PG 17 "2IAM" et la projection O(1)
---
## La chaîne complète des `10` pistons SQL v2.0 (`2M_EXT_{1..6}_*`)

Au-dessus des **`8` prises d’admission d’étage 0** (`3` Partie I : `versions`, `reglages`, `formules` ; `5` Partie II : `seq_mapping`, `pivots`, `elements`, `contrats`, `captures`), le Moteur `2IAM` v2.0.0 assemble exactement **`10` pistons SQL natifs** respectant la loi DAG stricte `j < k` (`5` vues directes + **`5` fonctions 2-RTT à empreintes automatiques** dans `2M_res_*`) :

{{figure: boucle360EtO1 | Chaîne complète de réconciliation 360° dans le SSOT "2IAM" : les Clés Pivots PF-* des PDF, .md et Excel entrent dans 2M_mapping_pivots (Table 1) et 2M_elements_detail (Table 2), traversent les 10 pistons SQL 2M_EXT_{1..6}_* et produisent la projection O(1) (2-RTT + RAM < 0,001 ms). :: L’audit étage 6 (2M_EXT_6_audit_coherence) vérifie en continu 0 anomalie.}}

| Étage | Piston SQL (`"2IAM"`) | Organe | Nature | Rôle exact |
| :---: | :--- | :---: | :--- | :--- |
| **1** | **`2M_EXT_1_table_transcodage`** | `2M6` | `VIEW` | Transcodage bidirectionnel `id_2iam ↔ seq_code`, `couple_lisible`, drapeaux `est_sentinelle` & `est_actif` |
| **1** | **`2M_EXT_1_contrats_resolus`** | `2M6` | `VIEW` | Fusion `proprietes_defacto \|\| proprietes_element \|\| exceptions_acceptees`, `est_exception`, `cles_obligatoires_manquantes`, `est_conforme_contrat` |
| **2** | **`2M_EXT_2_elements_complets`** | `2M6` | `FUNC` **2-RTT** | Lecture nommée **`elementsComplets`** : unit `id_2iam`, `seq_code`, contrat effectif, conformité et tableau trié `cles_pivots[]` |
| **3** | **`2M_EXT_3_graphe_360`** | `2M8` | `VIEW` | Graphe 360° complet : `sections_doc[]` (paragraphes `2M_DOC_sections_ia`) ↔ Clé Pivot `PF-*` ↔ Fichier ↔ `id_2iam / seq_code` ↔ Contrat effectif |
| **3** | **`2M_EXT_3_plan_du_site`** | `2M8` | `FUNC` **2-RTT** | Lecture nommée **`planDuSite`** : nœuds écrans, `couple_ecran`, prérequis séquentiels, `sections_doc[]` et `liens_sortants` JSONB |
| **3** | **`2M_EXT_3_ecrans_annotes`** | `2M8` | `FUNC` **2-RTT** | Lecture nommée **`ecransAnnotes`** : contrôles positionnés, visibilité/activité, conformité contrat et `contratAmont` résolu |
| **4** | **`2M_EXT_4_surface_execution`** | `2M9` | `VIEW` **`O(1)`** | **Hot path unique `O(1)`** du protocole amont : 1 requête indexée résout séquence, contrôle, prérequis, contrat amont, `iso_verifie` et `politique_iso_strict` |
| **5** | **`2M_EXT_5_couverture_iso`** | `2M9` | `FUNC` **2-RTT** | Lecture nommée **`couvertureIso`** : compteurs écrans/contrôles actifs/inactifs/contrats/ISO, `taux_couverture_contrats`, `taux_couverture_iso` |
| **6** | **`2M_EXT_6_audit_coherence`** | `2M10` | `VIEW` | Audit unifié de cohérence protocole (`5` règles bloquantes & recette ; **`0` ligne = projet 100 % sain**) |
| **6** | **`2M_EXT_6_projection_o1`** | `2M10` | `FUNC` **2-RTT** | Lecture nommée **`projectionO1`** : synthèse consolidée `prochain_seq`, `checksum_seq`, `checksum_sha256`, couverture ISO, anomalies structurelles et tableau ordonné `entries` |

Les étages **`7` à `9`** demeurent ouverts aux projets hôtes via le bus **`2M_EXT_sql`** (prouvé dans `2m-moteur-l09.test.mjs` avec un piston hôte `2M_EXT_7_synthese_hote` lisant les étages 4 et 6 natifs).

## Modélisation en 3D, Double Boucle et Deux Plans Distincts

Les tables centrales **`2M_mapping_pivots` (Table 1)**, **`2M_elements_detail` (Table 2)** et **`2M_seq_mapping`** articulent **deux boucles emboîtées** exposées par `2M_EXT_3_graphe_360` :

- **Boucle 1 (Architecture 3D & Objets)** : `Hiérarchie .md (Modélisation 3D)` ↔ `Excel de pilotage` ↔ `Documentation PDF / IA-First` (`2M_DOC_sections_ia`, paragraphes taggués `idClé/Objet` `PF-*`) ↔ `Table 1 (2M_mapping_pivots)` ;
- **Boucle 2 (Éléments `id2IAM / numSeq` & Écrans Annotés)** : `Table 1` → `Table 2 (2M_elements_detail)` + `2M_seq_mapping` exposant conjointement **`id2IAM / numSeq`** sans réconciliation préalable, relié aux **écrans annotés (`2M_ecrans_elements`)** et aux **contrats amont (`2M_ihm_captures`)**.

Ces deux boucles servent à la fois les **Deux Versants d’usage IA** (Versant 1 Auto-instruction & Maïeutique via `2M8` ; Versant 2 Actionnement amont `O(1)` & Preuve `100 % ISO` via `2M9`) et les **6 Effets Collatéraux structurels** (architecture navigable, fin de la documentation morte, standardisation & Codage par Exception, pilotage de masse `Excel ↔ .md ↔ Code`, corpus IA-First et analyse d’impact chirurgicale).

:::retenir
**Règle d’ancrage au paragraphe** : les **Clés/Objets (`PF-*`)** sont attachées directement au paragraphe concerné (`2M_DOC_sections_ia.cles_pivots`), jamais regroupées en bloc générique en fin de section. Par inclusion dans `2M_mapping_pivots`, chaque paragraphe pointe ainsi instantanément sur tous les éléments atomiques du code qu’il décrit.
:::

## Audit permanent d’intégrité et de cohérence (`0` anomalie)

La santé du schéma `"2IAM"` est contrôlée par deux vues complémentaires appelées par `verifierMoteur2iam` (`base-de-donnees/installation/moteur-2iam.mjs`) et par la demande `CHUB.2IAM.COHERENCE.AUDITER` :

1. **Intégrité structurelle SQL (`"2M_VIEW_integrite"`, `scope = 'schema'`)** : vérifie qu’aucun objet inscrit dans `"2M_objets"` ne manque (`missing`) et qu’aucun objet `2M_*` clandestin n’existe (`intruder`).
2. **Audit unifié protocole (`"2M_EXT_6_audit_coherence"`)** : remonte cinq classes précises d’anomalies :

| Code anomalie (`2M_EXT_6_audit_coherence`) | Sévérité | Condition détectée dans `"2IAM"` | Action corrective requise |
| :--- | :---: | :--- | :--- |
| **`CONTRAT_NON_CONFORME`** | `erreur` | Élément vivant dont `proprietes_effectives` omet au moins une clé de `cles_obligatoires` | Compléter `proprietes_element` (ou ajuster le contrat actif) |
| **`ELEMENT_SANS_SEQUENCE`** | `erreur` | Élément vivant dans `2M_elements_detail` dépourvu de séquence active dans `2M_seq_mapping` | Allouer une séquence `1..N` via `2M_FUNC_allouer_seq` |
| **`ECRAN_CONTROLE_ARCHIVE`** | `erreur` | Contrôle d’écran encore `est_visible` ou `est_actif` pointant une séquence archivée (*tombstone*) | Désactiver ou retirer le contrôle dans `2M_ecrans_elements` |
| **`CONTROLE_BACK_SANS_CONTRAT_AMONT`** | `erreur` | Contrôle actif à `incidence_back = true` (Classe B) sur `2M_EXT_4_surface_execution` sans aucune capture/contrat amont | Enregistrer son contrat amont dans `2M_ihm_captures` |
| **`CAPTURE_REF_NON_VERIFIEE_ISO`** | `avertissement` | Capture amont marquée `est_reference = true` non encore prouvée `iso_verifie = true` | Exécuter `verifierIso` / `executerCampagneIso` (`2M9`) |

## Projection `O(1)` consolidée (`2-RTT` + RAM `entries[0..N]`) et chiffres live Forge

Pour combiner **fraîcheur garantie par empreintes** côté PostgreSQL 17 et **accès sous-microseconde sans hit SQL** côté serveur applicatif, la projection fonctionne sur deux étages :

1. **Lecture 2-RTT SQL (`"2M_EXT_6_projection_o1"` / `coherence.lireProjectionO1`)** : matérialisée dans `"2M_res_projectionO1"`, invalidée automatiquement par les capteurs `"2M_TRIG_versions_*"` dès la moindre mutation d’une table amont ;
2. **Projection RAM contiguë (`_2m_createProjection`, schéma `2iam-projection-o1-v1`)** : tableau figé **`entries[0..N]`** (`bySeq(46)` en **`< 0,001 ms`**) doublé d’une `Map` inversée `byId(id2iam)`, d’un résolveur unifié `resolve(cle)` et d’un regroupement `byFile(fichier)` — reconstructible à froid depuis `2iam-mapping.lock.json` (`_2m_projectionFromLockfile`) sans ouvrir PostgreSQL.

```json
{
  "schema": "2iam-projection-o1-v1",
  "idProjet": "forecast-forge",
  "nbActifs": 94,
  "checksumSeq": 4465,
  "politiqueIsoStrict": false,
  "nbEcrans": 5,
  "nbControles": 25,
  "nbAnomaliesStructurelles": 0,
  "entries": [ { "seqCode": 0, "id2iam": "SENTINELLE_0", "statut": "sentinelle" }, { "seqCode": 1, "id2iam": "..." } ]
}
```

### Tableau de vérité live Forge dans `"2IAM"` (prouvé par les tests automatisés)

| Indicateur vérifié dans `"2IAM"` (`verifierMoteur2iam` & `2iam-lot4-bi-chub-live.test.mjs`) | Valeur live exacte |
| :--- | :---: |
| Tables dans `"2IAM"` (`19` Partie I + `12` Partie II) / Tables `2M_*` dans `"Operations"` | **`31`** / **`0`** |
| Projets hôtes actifs (`2M_projets_hotes`) | **`1`** (`forecast-forge`) |
| Types canoniques neutres (`2M_types_elements`) & bijection Forecast | **`19`** (`19 ↔ 19`) |
| Contrats actifs (`19` `'GLOBAL' v0.1` + `9` spécialisés Forecast `v1.0`) | **`28`** |
| Clés Pivots 3D (`2M_pivots_registre`) | **`16`** |
| Éléments typés (`2M_elements_detail`) & Mappings valides (`2M_mapping_pivots`) | **`94`** / **`94`** |
| Séquences actives (`2M_seq_mapping`, `1..94` + sentinelle `0`) & Checksum arithmétique | **`94`** · **`Σ(seq) = 4 465`** |
| Écrans Plan du Site (`2M_sitemap_noeuds`) · Contrôles annotés (`2M_ecrans_elements`) · Captures amont (`2M_ihm_captures`) | **`5`** · **`25`** · **`16`** |
| Anomalies d’intégrité (`2M_VIEW_integrite`) & d’audit (`2M_EXT_6_audit_coherence`) | **`0`** |
