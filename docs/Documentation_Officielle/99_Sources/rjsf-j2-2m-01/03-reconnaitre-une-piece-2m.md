---
titre: Reconnaître une pièce 2M_, 2M_<TRIG>_* ou 2M_EXT_*
courant: Grammaire 2M_ & 2M_EXT_*
chapeau: À la simple lecture du nom d’une table, d’une vue, d’une fonction SQL, d’un fichier ou d’un piston, la grammaire normative de 2m_grammar.mjs dit immédiatement sa nature, son organe et son niveau de droits.
image: un tableau de plaques normalisées — noyau 2M_, objets techniques 2M_<SORTE>_, modules 2M_<TRIG>_, pistons 2M_EXT_
---
## Les six règles de nommage du périmètre `2IAM`

Toute la grammaire du Moteur `2IAM` est centralisée dans une source unique **`2m_moteur/shared/2m_grammar.mjs`**, partagée par le registre (`2M1`), l’assembleur (`2m_assembly.mjs`), le compilateur DAG (`2m_extensions_sql.mjs`) et le contrôleur statique (`2m_control.mjs`) :

| Motif canonique | Regex normative (`2m_grammar.mjs`) | Nature exacte de la pièce | Exemples réels (`2m_moteur/` v2.0.0) |
| :--- | :--- | :--- | :--- |
| **`2M_<nom>`** | `/^2M_[a-z][a-z0-9_]*$/` | **Table noyau** du Moteur `2IAM` (zéro trigramme module) | `"2M_objets"`, `"2M_versions"`, `"2M_seq_mapping"`, `"2M_elements_detail"`, `"2M_ihm_captures"` |
| **`2M_<SORTE>_<nom>`** | `_2M_SQL_OBJECT_RULES` (`VIEW`, `FUNC`, `PROC`, `TRIG`, `IDX`, `SEQ`, `TYPE`) | **Objet technique noyau** strictement typé par sa sorte SQL | `"2M_VIEW_integrite"`, `"2M_FUNC_checksum_seq"`, `"2M_PROC_ouvrir_lot"`, `"2M_TRIG_BEF_valider_detail"`, `"2M_IDX_seq_mapping_statut"` |
| **`2M_<TRIG>_<nom>`** | `/^2M_[A-Z]{3}_[a-z][a-z0-9_]*$/` (hors sortes réservées) | **Table module** reposant sur `2M_` (trigramme 3 lettres majuscules) | `"2M_DOC_sections_ia"` (module documentaire de `2M8`), ou tout module hôte `2M_<TRIG>_*` |
| **`2M_EXT_<0-9>_<nom>`** | `/^2M_EXT_([0-9])_[a-z][a-z0-9_]*$/` | **Piston SQL numéroté** (étage DAG ordonné `0..9`, loi `j < k`) | `"2M_EXT_0_captures"`, `"2M_EXT_2_elements_complets"`, `"2M_EXT_4_surface_execution"`, `"2M_EXT_6_projection_o1"` |
| **`2M_EXT_<A-Z>_<Nom>`** | `/^2M_EXT_([A-Z])_[A-Za-z][A-Za-z0-9_]*$/` | **Piston JS à lettre** appartenant à `_2M_LETTERS = {C,G,H,L,T,P,R,E}` | `2M_EXT_C_host`, `2M_EXT_G_preuveAllerRetour`, `2M_EXT_L_executerParcours`, `2M_EXT_P_projection`, `2M_EXT_R_parseurAttributs`, `2M_EXT_E_trace` |
| **`2M_EXT_<bus>`** | `/^2M_EXT_[a-z][a-z0-9_]*$/` | **Prise racine sans étage** (déclaration SQL hôte : branches `0` & étages `7..9`) | `2M_EXT_sql` |

La règle **2c** de `2m_control.mjs` interdit également toute confusion entre un trigramme module et une sorte technique : les dix trigrammes `VIEW`, `FUNC`, `PROC`, `TRIG`, `IDX`, `SEQ`, `TYPE`, `EXT`, `CHK` et `UNQ` sont exclus de `_2M_RESERVED_SQL_KINDS` pour les noms de tables modules.

## Précision lexicale entre PostgreSQL 17 et JavaScript

En **PostgreSQL 17**, tout identifiant entouré de guillemets doubles (`"2M_seq_mapping"`, `"2M_EXT_4_surface_execution"`, `"2M_DOC_sections_ia"`) peut légalement débuter par le chiffre `2` : **100 % des objets SQL du Moteur `2IAM` portent littéralement le préfixe `2M_`**, et `_2M_SQL_IDENT` (`/^(?:2M_|[A-Za-z_])[A-Za-z0-9_]{0,62}$/`) valide cet usage dans `2m_names.mjs` comme dans le graphe de dépendances `2M_FUNC_graphe`.

En **JavaScript / ECMAScript**, un identifiant nu ne peut pas commencer par un chiffre (`const 2M_...` est invalide). La convention mécanique appliquée à tous les `73` fichiers de `2m_moteur/` est sans équivoque :

- **Fichiers et sous-dossiers métier dans `2m_moteur/`** (Règle 2a) : portent littéralement **`2m_`** (`2m_control.mjs`, `2m_grammar.mjs`, `2m_installer.mjs`, `2m_shell/`, `api/2m_protocole/2m_protocole.mjs`) ou **`2M_EXT_`** pour les pistons SQL (`base-de-donnees/pistons/2M_EXT_*.sql`). Seuls `package.json` à la racine et les 5 dossiers structurels neutres (`shared`, `base-de-donnees`, `api`, `2m_shell`, `pistons`) échappent au préfixe.
- **Clés de prises, contrats et registres (chaînes littérales)** : conservent la graphie exacte **`'2M_EXT_T_host'`**, **`'2M_EXT_R_parseurAttributs'`**, **`'2M_EXT_sql'`**.
- **Déclarations JS haut niveau** (Règle 2b) : portent obligatoirement **`_2m_`** (fonctions, variables : `_2m_assemble`, `_2m_createEngine`, `_2m_stageOf`) ou **`_2M_`** (constantes, classes : `_2M_ENGINE_VERSION`, `_2M_LETTERS`, `_2M_EngineError`). Le `_` d’ouverture est l’unique échappement syntaxique ECMAScript légal devant `2` : l’ordre `2M` / `2m` n’est **jamais inversé**.
- **Interdiction anti-rechute `M2_` / `m2_`** (Règle 2d) : le motif `_2M_FORBIDDEN_ALIAS` (`/(?<![A-Za-z0-9])[Mm]2_/`) est bloqué statiquement dans tout `2m_moteur/`, afin d’écarter toute ambiguïté avec le Moteur #2 ou l’organe `M2`.

## Schéma unique SSOT `"2IAM"` et étanchéité avec le Moteur `M_`

Lors de la phase de prototypage initiale (V2), 5 premières tables avaient été posées provisoirement dans `"Operations"."2M_*"` (`2iam-modele-moteur2.sql`). Avec la livraison de `2m_moteur/` **`v2.0.0`** :

- **SSOT unique `"2IAM"`** : `"Operations"."2M_*"` et `2iam-modele-moteur2.sql` ont été **définitivement retirés** du dépôt. L’unique implantation SQL de tous les objets `2M_*` est le schéma dédié **`"2IAM"`** (installé par `base-de-donnees/installation/moteur-2iam.mjs`, exact miroir de `financement.mjs` pour `"Financement"`).
- **Coexistence pacifique avec `M_` scellé** : le Moteur `M_` de la Jambe 1 (gelé par `controle:gel-jambe1`, `1 381/1 381` fichiers intacts) ne touche jamais `"2IAM"`. Symétriquement, `"2M_VIEW_integrite"` détecte immédiatement tout objet `2M_` intrus qui serait créé hors du schéma `"2IAM"`.
