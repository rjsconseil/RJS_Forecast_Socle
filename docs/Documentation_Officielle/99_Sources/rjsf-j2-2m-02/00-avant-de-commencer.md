---
titre: Avant de commencer
chapeau: Ce que formalise cette spécification v0.3 alignée sur 2m_moteur/ v2.0.0, pourquoi "2IAM" est désormais l’unique source de vérité (SSOT) sans doublon dans "Operations", et comment la lire avec RJSF-J2-2M-01.
---
Ce document appartient à la **seconde partie de la documentation `2IAM`** (`1_Technologie_2IAM/2_Specifications_2IAM/`, base intermédiaire **`v0.1`**) de la Jambe 2 (**RJS Forecast d’Exploitation**). En version **`0.3`**, il est **strictement aligné à 0 % d’écart sur le code livré `2m_moteur/` v2.0.0 et Forecast Lot 1–4**, prolongeant `RJSF-J2-2M-01` à la colonne près :

- **SSOT unique PostgreSQL 17 `"2IAM"` (exact miroir de `"Financement"` pour `F_*`)** : suppression définitive du doublon historique `"Operations"."2M_*"` (`2iam-modele-moteur2.sql` supprimé). Le schéma **`"2IAM"`** héberge les **`31` tables** du moteur (`19` tables Partie I Général `2M1–2M5` + **`12` tables métier persistantes Partie II** : `7` en `2M6`, `0` en `2M7`, `4` en `2M8`, `1` en `2M9`, `0` en `2M10`), tandis que **`"Operations"`** ne porte plus aucune table `2M_*` mais uniquement les tables d’exploitation Forecast (`EP_FID_ids`, `EP_FID_seq_n3`, `EP_FID_seq_n2`, `EP_IAM_action_logs` avec `actorType IN ('humain','ia','systeme')`) ;
- **Retrait définitif de `2M_BAS_intentions` et `2M_MOD_catalogue`** : la Bassine et le catalogue de Modes stockés ont été retirés du schéma `"2IAM"` en v2.0.0 (voir `RJSF-J2-2M-03 v0.3`), laissant un modèle de données 100 % pur et minimal ;
- **Grammaire auto-délimitée & indirection `0..N` tombstone** : parité totale entre `2m_codec.mjs` et `"2M_FUNC_valider_id_2iam"`, sentinelle `0` immuable (`SENTINELLE_0`), séquences non recyclables (`2M_seq_mapping`) et preuve arithmétique `Σ(seq)` (`94` séquences actives `1..94`, **`Σ(seq) = 4 465`** sur Forge) ;
- **`19` types canoniques neutres, `28` contrats actifs et Codage par Exception** : `19` types neutres dans `"2M_types_elements"` (bijection `19 ↔ 19` avec Forecast), **`19` contrats de base `'GLOBAL' v0.1`** + **`9` contrats spécialisés Forecast `v1.0`** = **`28` contrats actifs** en live, verrouillés par le trigger natif `"2M_TRIG_BEF_valider_detail"` ;
- **Boucle 360°, `10` pistons SQL (`2M_EXT_{1..6}_*`) et Projection `O(1)`** : de `2M_EXT_1_table_transcodage` jusqu’à `2M_EXT_4_surface_execution` (hot path `O(1)`), `2M_EXT_5_couverture_iso` (2-RTT), `2M_EXT_6_audit_coherence` (`0` anomalie) et `2M_EXT_6_projection_o1` (2-RTT) + snapshot RAM `entries[0..N]` (`< 0,001 ms`).

:::retenir
**Rappel étymologique et architectural** : **`2IAM`** signifie **Interface IA Machine** (les deux « I » d’*Interface* et *IA* fusionnés en `2I`, en conservant `IA` au centre). Son préfixe top-level **`2M_`** signe le **Moteur `2IAM`** dans son schéma dédié **`"2IAM"`**, en symétrie parfaite avec **`M_`** (Moteur du site) et **`F_`** (Moteur de Financement dans `"Financement"`).
:::
