---
titre: Contrôle statique, Banc autonome et SSOT "2IAM" livré
courant: Contrôle statique & Bilan v2.0.0
chapeau: L’autonomie réelle du Moteur 2IAM v2.0.0 est verrouillée par le contrôleur statique 2m_control.mjs (73 fichiers moteur, 0 anomalie CI), prouvée sur trois montages PG 17 (dont une mini-app hors-Forecast) et mise en service en SSOT unique "2IAM".
image: une grille de huit cadenas alignés devant un banc d’essai PostgreSQL 17 à trois montages et une sonde Bi-CHUB
---
## Les huit règles bloquantes de `2m_control.mjs` (`73` fichiers moteur · `0` anomalie)

Calqué sur `f_moteur/f_control.mjs` et exécuté en CI via **`npm run controle:moteur2iam`** (`scripts/controle-moteur-2iam.mjs`), le contrôleur **`2m_moteur/2m_control.mjs`** scanne les **`73` fichiers** de `2m_moteur/` et les **`1 332` fichiers** de l’hôte (`0` anomalie) selon huit familles de règles bloquantes :

| # | Règle statique (`2m_control.mjs`) | Ce qui provoque un échec immédiat en CI |
| :-: | :--- | :--- |
| **1** | **Zéro import sortant (`0` dépendance externe)** | Tout `import` dans `2m_moteur/` sortant de son dossier (seuls les chemins relatifs internes et `node:*` sont autorisés). |
| **2a–2d** | **Discipline lexicale & anti-`M2_`** | Fichier/dossier hors `2m_*` / `2M_EXT_*` (2a) ; déclaration JS haut niveau hors `_2m_*`/`_2M_*` (2b) ; objet SQL violant `_2M_SQL_OBJECT_RULES` (2c) ; toute occurrence du préfixe inversé ambigu `M2_`/`m2_` (2d). |
| **3** | **DDL confiné à `base-de-donnees/`** | Toute instruction `CREATE`/`ALTER`/`DROP`/`TRUNCATE` hors `2m_moteur/base-de-donnees/`. |
| **4** | **Étanchéité Partie I ↔ Partie II** | Toute référence dans `2M1–2M5` à un symbole, une table, une prise ou un levier de `2M6–2M10`, ou violation de `requires`. |
| **5** | **Zéro lexique hôte (`hostWords`)** | Toute apparition dans `2m_moteur/` d’un mot propre à l’hôte (`Forecast`, `CHUB`, `Angular`, `RJSF`, `Financement`, `Operations`, `PRG_*`, `EP_*`, etc.). |
| **6a–6c** | **Grammaire `_2M_LETTERS` & DAG strict `j < k`** | Lettre hors `{C,G,H,L,T,P,R,E}` (6a) ; piston SQL dans `pistons/` absent du manifeste ou citant `j >= k` (6b) ; prise étage 0 sans colonnes ou `feed` orphelin (6c). |
| **7a–7b** | **Parité manifeste ↔ disque & zéro prise morte** | Fichier runtime ou script SQL d’organe manquant (7a) ; prise (`sockets`) ou réglage (`settings`) déclaré mais jamais lu dans le moteur (7b). |
| **8** | **Encapsulation stricte `2m_shell.mjs`** | Hors du moteur : tout import profond dans `2m_moteur/` (seules `2m_shell/2m_shell.mjs` et `2m_control.mjs` sont permises), ou tout import depuis un fichier non inscrit dans les **5 `callers`** autorisés (`controle-moteur-2iam.mjs`, `bench-moteur-2iam-l01.mjs`, `capturer-iso-2iam.mjs`, `moteur-2iam.mjs`, `pont-moteur-2iam.mjs`). |

## Banc autonome à 3 montages, stress et recette live Bi-CHUB (Lots 1 à 4)

La validité industrielle de `2m_moteur/` **`v2.0.0`** (`v2.0.0+8f16939ff3c5`) repose sur quatre preuves automatisées sur PostgreSQL 17 réel (`search_path=""`) :

1. **Montage 1 — Moteur `2IAM` nu (`api/test/2m-moteur-l11-trois-montages.test.mjs`)** : installe le schéma vierge `"2IAM_*"` (`10` organes, `31` tables, `8` prises étage 0, `19` types neutres, `19` contrats `'GLOBAL' v0.1`), valide `engine.services.inspect()`, prouve `"2M_VIEW_integrite" = 0` et démontre la désinstallation propre sans `CASCADE`.
2. **Montage 2 — Mini-application externe Hors-Forecast (`2m-moteur-l11-trois-montages.test.mjs`)** : serveur HTTP Node vanilla + HTML pur portant **uniquement** `data-2iam="1..6"` (zéro Forecast, zéro Angular, zéro CHUB). Prouve l’indexation Markdown 3D, le *Shadow Workspace* + aller-retour bit-à-bit + `Σ(seq) = 21`, la capture & preuve `100 % ISO` HTTP réelle, le parcours guidé à la volée avec branche de reprise, le refus `422` case inactive et `2M_EXT_6_audit_coherence = 0`.
3. **Montage 3 — Forecast Jambe 2 complet & Live Bi-CHUB (`2m-moteur-l11-trois-montages.test.mjs` & `api/test/2iam-lot4-bi-chub-live.test.mjs`)** : relais mince `pont-moteur-2iam.mjs` (import exclusif `2m_shell.mjs`), installation des contrats spécialisés Forecast (`v1.0`), import déterministe des **94 IDs live Forge** (`seq 1..94`, `Σ(seq) = 4 465`), parcours Versant 1 + Versant 2 en amont du dispatcheur Bi-CHUB (avec anti-boucle `422` sur `CHUB.2IAM.PROTOCOLE.*` et propagation RBAC), `13` demandes `CHUB.2IAM.*` opérationnelles et `audit_coherence = 0`.
4. **Stress 10 scénarios & mesures hot path (`api/test/2m-moteur-stress-10-scenarios.test.mjs`)** : concurrence multi-projets (`5 × 60 = 300` allocations parallèles sans collision `23505`), parité codec JS ≡ SQL sur `200` cas hostiles, `40` clients parallèles × `5` branches (`200` appels passerelle) et benchmark mesuré du *hot path* **`2M_EXT_4_surface_execution`** sur `40` écrans / `200` contrôles : **`1,79 ms` médiane / `2,93 ms` P95** en `1` requête SQL indexée.

## Bilan de bascule vers le SSOT unique `"2IAM"` (`v2.0.0`, zéro rupture Jambe 1)

| Jalon | Schéma SQL | Contenu & Périmètre | État livré |
| :--- | :--- | :--- | :--- |
| **Prototype initial (V2)** | `"Operations"` *(retiré)* | Anciennes 5 tables `"Operations"."2M_*"` (`2iam-modele-moteur2.sql`), prémisses Bassine & Modes | **Définitivement retiré** en `v2.0.0` (zéro doublon en base) |
| **Lots 1–3 · Purification `v2.0.0`** | **`"2IAM"`** (SSOT unique) | Boîte noire **`@2iam/moteur`** (`2m_moteur/`, `73` fichiers, `v2.0.0+8f16939ff3c5`), **31 tables** (`19` noyau + `12` métier), `19` types & `19` contrats `'GLOBAL' v0.1`, **18 pistons** (`8` prises 0 + `10` étages `1..6`), retrait définitif Bassine & `2M_MOD_catalogue` | **Livré & certifié** : `controle:moteur2iam = 0` (`73` moteur / `1 332` hôte), `2M_VIEW_integrite = 0` |
| **Lot 4 · Chaîne Live Forecast** | **`"2IAM"`** + Bi-CHUB J2 | Relais `pont-moteur-2iam.mjs`, Anneau 1 Angular (`[rjs2iam]`), `94` IDs Forge (`Σ(seq) = 4 465`), `13` demandes `CHUB.2IAM.*`, résolution RAM `O(1)` `seqCode ↔ id2iam` & Bi-CHUB live | **Livré & vert** (`2iam-lot4-bi-chub-live.test.mjs`, `2m-moteur-l11-trois-montages.test.mjs`, `2m-moteur-stress-10-scenarios.test.mjs`) |

:::retenir
**Invariance absolue de la Jambe 1** : l’intégralité de la refonte `v2.0.0` et de la bascule vers le SSOT unique **`"2IAM"`** s’est effectuée sans modifier un seul octet des **1 381 fichiers scellés de la Jambe 1** (`controle:gel-jambe1` = `1 381/1 381`, `0` anomalie).
:::
