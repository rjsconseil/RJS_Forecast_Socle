---
titre: Grammaire auto-délimitée des IDs, indirection 0..N tombstone et Σ(seq)
courant: Grammaire IDs & Indirection 0..N
chapeau: Chaque identifiant 2IAM est auto-délimité avec parité totale JS ↔ SQL, doublé dans "2IAM"."2M_seq_mapping" d’une indirection entière 0..N non recyclable vérifiée par checksum arithmétique Σ(seq) et SHA-256.
image: une règle graduée décomposant un identifiant 2IAM en six segments colorés au-dessus de la table d’indirection 0..N tombstone
---
## Anatomie de l’identifiant `2IAM` (sans séparateur)

La grammaire normative — codée de manière 100 % paritaire dans `2m_moteur/shared/2m_codec.mjs` (`_2m_formatId2iam`, `_2m_parseId2iam`, `_2m_isValidId2iam`), dans `shared/produit/2iam-codec.mjs` et côté PostgreSQL 17 dans **`"2IAM"."2M_FUNC_valider_id_2iam"(text)`** (vérifiée sur 200 cas paritaires JS ≡ SQL dans `2m-moteur-stress-10-scenarios.test.mjs`) — encode six segments rigides dans une chaîne compacte sans séparateur ambigu :

{{figure: anatomieId2iam | Décomposition exacte d’un identifiant 2IAM auto-délimité : Espace (2 car.) + Trigramme (3 car.) + Séquence (N digits) + Longueur de séquence (1 digit) + Charnière END/AND + Attribut code obligatoire après AND. :: Le chiffre de longueur rend la frontière entre séquence et charnière mathématiquement univoque sans aucun délimiteur.}}

| Position | Segment | Règle exacte | Exemples réels issus du catalogue live Forge |
| :--- | :--- | :--- | :--- |
| **1–2** | **Espace de nommage** | `^[A-Z0-9]{2}$` (`N3` front/application, `N2` middleware/back, extensible à tout espace 2 car.) | `N3`, `N2` |
| **3–5** | **Trigramme module** | `^[A-Z0-9]{3}$` identifiant le module (`FRG` Forge, `FID` Fabrique IDs, `IAM` ops-2iam, `FCH` Console CHUB…) | `FRG`, `FID`, `IAM`, `FCH` |
| **6..** | **Séquence auto-délimitée** | Entier `>= 0` (sans zéro de tête si `>= 2` chiffres) suivi immédiatement de son **nombre de chiffres** (`1..9`) : `01..91`, `102..992`, `1003..9993` | `61` (seq 6, 1 digit), `452` (seq 45, 2 digits), `1003` (seq 100, 3 digits) |
| **Charnière** | **`END` ou `AND`** | **`END`** si l’identifiant s’arrête là (attribut vide obligatoire) ; **`AND`** s’il porte un attribut code attaché | `N2FID81END`, `N2IAM262END`, `N3FRG452AND...` |
| **Suite (si `AND`)** | **Attribut code attaché** | `^[A-Za-z0-9_]+$` collé directement après `AND` ; vérifié par `2M_TRIG_BEF_valider_detail` (`2M_ATTRIBUT_INCOHERENT` en cas de divergence) | `ACT_RAFRAICHIR`, `ACT_CHUB_SIMULER`, `BACK_SYNCHRO_IDS_JSON` |

## Deux niveaux complémentaires de séquences (`"Operations"` vs `"2IAM"`)

Il faut distinguer deux mécaniques complémentaires, chacune souveraine dans son schéma :

1. **Séquences de forge Forecast dans `"Operations"` (`EP_FID_seq_n3` / `EP_FID_seq_n2`)** :
   - Une table de séquence dédiée par espace de nommage (`N3` ou `N2`), **sans aucune remise à zéro par trigramme** ;
   - Forgée atomiquement par le trigger PostgreSQL 17 `"TRIG_AFT_EP_FID_forger_id"` lors de l’insertion dans `EP_FID_ids` (aucun client JS ne peut forcer un numéro concurrent).
2. **Table d’indirection universelle dans `"2IAM"` (`"2M_seq_mapping"`, `0..N` tombstone)** :
   - Indépendante de tout projet hôte : chaque projet enregistré via `"2M_FUNC_creer_projet"` reçoit automatiquement sa **ligne sentinelle `seq_code = 0` (`id_2iam = 'SENTINELLE_0'`, `statut = 'sentinelle'`)** ;
   - L’allocation atomique `"2M_FUNC_allouer_seq"` verrouille la ligne projet (`SELECT prochain_seq ... FOR UPDATE`), garantissant **0 collision `23505` et 0 trou** même sous concurrence multi-workers (`300` allocations parallèles testées sur `5` projets simultanés) ;
   - Le trigger **`"2M_TRIG_BEF_proteger_seq"`** interdit définitivement toute suppression physique (`2M_TOMBSTONE`), toute modification de la sentinelle `0` (`2M_SENTINELLE`), toute altération de la bijection `(id_projet, seq_code ↔ id_2iam)` (`2M_IMMUABLE`) et toute réactivation d’une séquence archivée via `"2M_FUNC_archiver_seq"` (politique *tombstone* non recyclable).

## Couple co-présent `id2IAM / numSeq`, Impact Minimal & Checksum `Σ(seq)`

Pour rendre le protocole **`2IAM`** totalement non intrusif sur le code source de n’importe quelle application hôte :

1. **Seul impact dans le code hôte existant (Anneau 1)** : les vues et contrôleurs du code hôte ne portent **que leur numéro de séquence entier `1..N`** (ex. `[rjs2iam]="'46'"` dans les 6 vues pilotes Angular de Forge ou `data-2iam="46"` sur une app externe). Zéro logique `2IAM` dans le code métier.
2. **Co-présence directe `id2IAM / numSeq` sans réconciliation préalable** : le piston étage 1 **`"2M_EXT_1_table_transcodage"`**, la lecture 2-RTT `elementsComplets` et la projection RAM contiguë `entries[0..N]` (`< 0,001 ms`) exposent toujours **`seq_code` ET `id_2iam`** côte à côte (`couple_lisible = 'N3FRG452ANDACT_CHUB_SIMULER / 46'`).
3. **Validation arithmétique instantanée `Σ(seq)` + SHA-256** : la fonction SQL `"2M_FUNC_checksum_seq"(id_projet)` et son exact jumeau JS `_2m_checksumSeq(seqs)` calculent conjointement :
   - `nb_actifs`, `nb_archives`, `min_seq`, `max_seq`, la **somme arithmétique `somme_seq = Σ(seq_code)`** et l’empreinte **`checksum_sha256`** (SHA-256 de la liste triée `1,2,...,N`).
   - Sur **`forecast-forge`** en live : **`94` séquences actives (`1..94`)**, **`somme_seq = 94 × 95 / 2 = 4 465`**, paritaire entre `"2IAM"."2M_seq_mapping"`, `api/data/2iam/2iam-mapping.lock.json`, `forge.ids-2iam.json`, `registre-global.ids-2iam.json` et `forge.manuel-2iam.json`.

## Réconciliation code (`2M7`) et cycle Base (`0`) → Pool JSON Serveur (`1`)

L’organe **`2M7` Réconciliation** (`0` table SQL propre) porte exclusivement les opérations extérieures touchant le code hôte, gouvernées par le réglage moteur **`reconciliation.auto_allouer`** (`true` par défaut ; `false` = gel strict des séquences en production) :

1. **Hydratation vers Shadow Workspace (`2M_EXT_L_hydraterEspace`)** : projette `1..N → id_2iam` dans un espace de travail isolé accompagné d’un manifeste `.2iam-shadow-manifest.json` scellant l’empreinte SHA-256 de chaque fichier source hôte ;
2. **Réplication protégée (`2M_EXT_L_repliquerVersCode`)** : traduit `id_2iam → 1..N` après vérification du verrou SHA-256 (toute édition humaine concurrente est refusée en `409 STALE_VERSION`) et contrôle de `reconciliation.auto_allouer` (si `false`, un `id_2iam` inconnu est bloqué en `404`) ;
3. **Preuve aller-retour bit-à-bit (`2M_EXT_L_prouverAllerRetour` & garde `2M_EXT_G_preuveAllerRetour`)** : prouve mathématiquement `dehydrater(hydrater(f)) === f` bit-à-bit et l’invariance de `Σ(seq)` ;
4. **Lockfile déterministe (`2M_EXT_L_exporterLockfile` / `restaurerLockfile`)** : sérialise `2iam-mapping.lock.json` (`_2M_LOCKFILE_SCHEMA`), permettant de reconstruire intégralement `"2M_seq_mapping"` ou la projection RAM `O(1)` à froid sans hit SQL.

Côté Forecast (`dev-fab-2iam-ids` & `ops-2iam`), le cycle de synchronisation reste strictement atomique : création en base `"Operations"."EP_FID_ids"` (`synchroniseJson = false`), extraction atomique `.tmp → rename` vers `api/data/2iam/ids/{forge,registre-global}.ids-2iam.json` et `forge.manuel-2iam.json` (tous enrichis de `seqCode` et `sommeSeq: 4465`), rechargement du cache RAM, puis bascule `synchroniseJson = true` en base.
