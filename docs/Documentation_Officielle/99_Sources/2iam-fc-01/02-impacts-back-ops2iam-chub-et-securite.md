---
titre: Architecture en amont de CHUB : SSOT "2IAM", 13 CHUB.2IAM.*, 4 N2 et Sécurité
courant: SSOT "2IAM", 13 CHUB & Sécurité
chapeau: Comment 2IAM Forecast sépare le SSOT PostgreSQL 17 "2IAM" (31 tables) de la frontière "Operations", expose 13 demandes CHUB.2IAM.*, confine 2m_shell.mjs à 2 relais et verrouille les 3 crans et l’anti-boucle 422.
---
## SSOT unique PostgreSQL 17 **`"2IAM"`** (`2m_moteur/` v2.0.0) & frontière **`"Operations"`**

Toute la persistance et l’intelligence structurelle du protocole `2IAM` résident dans un **schéma PostgreSQL 17 dédié et unique : `"2IAM"`** (exact symétrique de `"Financement"` pour `F_`), installé par la boîte noire extractible **`2m_moteur/` v2.0.0** (**`73` fichiers**). L’ancien concept de tables `EXP_2iam_*` ainsi que tout doublon `"Operations"."2M_*"` sont **définitivement absents** :

| Schéma PG 17 | Contenu exact livré (Lots 1–4) | Rôle & garantie d’étanchéité |
| :--- | :--- | :--- |
| **`"2IAM"`** *(SSOT unique)* | **`31` tables `2M_*`** (`19` Partie I Général `2M1–2M5` + `12` Partie II Protocole `2M6–2M10`), **`19` types neutres**, **`28` contrats actifs** (`19` base `'GLOBAL' v0.1` + `9` Forecast `CTR_FC_* v1.0`), **`18` pistons SQL** (`8` prises étage 0 + `10` pistons étages 1 à 6) | Protocole pur : indirection `0..N`, pivots 3D, Plan du Site BFS, Écrans Annotés, captures ISO, hot path `O(1)` **`2M_EXT_4_surface_execution`** (**`1,79 ms` méd. / `2,93 ms` P95**) et lecture 2-RTT **`2M_EXT_5_couverture_iso`**. `0` Bassine, `0` Mode stocké. |
| **`"Operations"`** *(frontière Jambe 2)* | **`EP_FID_ids`** (`PF-J2M-0704`), **`EP_FID_seq_n3`** (`PF-J2M-0706`), **`EP_FID_seq_n2`** (`PF-J2M-0705`), **`EP_IAM_action_logs`** (`PF-J2M-0707`) | Outillage Forge et journal horodaté Classe B (`actorType IN ('humain','ia','systeme')`). **Zéro `EXP_2iam_*`**, **zéro doublon `"Operations"."2M_*"`**, **zéro `mode` dans `actorType`**. |

Les automates d’états et l’audit plateforme de la Jambe 2 s’appuient en complément sur `"Program"."M_transitions"` (`PF-J2M-0668`, `SQLSTATE 23514`) et `"Program"."M_journal"` (`PF-J2M-0652`), sans aucun impact sur les `1 381` fichiers scellés de la Jambe 1.

## Bus **`CHUB.2IAM.*`** à **`13` demandes** : Pivot Autonome **`:3430` (`8/13`)** vs Jambe 2 **`:3420` (`5/13`)**

Déclarées au catalogue (`563` demandes CHUB auditées par `controle:chub`, `PF-GOU-0025`), les **`13` demandes `CHUB.2IAM.*`** sont désormais **scindées en deux cibles de routage** par le Dispatcheur Bi-CHUB (`:3400`, `api/data/plateforme-topologie.json` & `shared/exploitation/topologie-plateforme.mjs`) depuis l’**Option B (Pivot Autonome `:3430`)** :

- **`8 / 13` demandes routées en priorité vers le Moteur Autonome `2IAM` hors-jambe `:3430`** (`moteur-2iam`, `scripts/serveur-2iam.mjs`, `shared/moteurs-autonomes/adaptateur-2iam.mjs`, préfixe `/api/moteurs/2iam`, en-tête `x-rjs-moteur: 2iam`) : les `6` demandes Moteur v2.0 + `CHUB.2IAM.MANUEL.LIRE` + `CHUB.2IAM.IDS.POOL.LIRE`. Ce service est **100 % agnostique des jambes** et pilote BPM (`:3410`) même lorsque Jambe 2 (`:3420`) est éteinte ;
- **`5 / 13` demandes d’exploitation et de logs restées sur Jambe 2 `:3420`** (`ops-2iam`, `PF-J2N-0110`) : `MANUELS.LISTER`, `REGISTRE.VALIDER` et les `3` lectures de logs `"Operations"."EP_IAM_action_logs"`.

| Cible routage | Demande `CHUB.2IAM.*` & Clé Pivot | Route / Service | Couche servie & performance |
| :--- | :--- | :--- | :--- |
| **Pivot `:3430` (8)** | `CHUB.2IAM.MANUEL.LIRE` (`PF-J2S-0022`) | `/api/moteurs/2iam` (`:3430`) | Cache RAM **`0,004 ms` P95** (`forge` & `mon-projet-de-vie`) + `seqCode` |
| **Pivot `:3430` (8)** | `CHUB.2IAM.IDS.POOL.LIRE` (`PF-J2S-0018`) | `/api/moteurs/2iam` (`:3430`) | Pool JSON RAM (`< 0,005 ms`) : `94` Forge & `115` BPM |
| **Pivot `:3430` (8)** | `CHUB.2IAM.PROJECTION.LIRE` | `/api/moteurs/2iam` (`:3430`) | SSOT `"2IAM"` : `2M_EXT_6_projection_o1` (`2` projets · `209` séq.) |
| **Pivot `:3430` (8)** | `CHUB.2IAM.SITEMAP.LIRE` | `/api/moteurs/2iam` (`:3430`) | Organe `2M8` : Plan du Site (`23` écrans) + BFS prérequis |
| **Pivot `:3430` (8)** | `CHUB.2IAM.ECRANS.LIRE` | `/api/moteurs/2iam` (`:3430`) | Organe `2M8` : Écrans Annotés JSON/MD/SVG + contrats amont |
| **Pivot `:3430` (8)** | `CHUB.2IAM.COUVERTURE_ISO.LIRE` | `/api/moteurs/2iam` (`:3430`) | Organe `2M9` : couverture 2-RTT `2M_EXT_5_couverture_iso` |
| **Pivot `:3430` (8)** | `CHUB.2IAM.COHERENCE.AUDITER` | `/api/moteurs/2iam` (`:3430`) | Organe `2M10` : `2M_EXT_6_audit_coherence` + `2M_VIEW_integrite` |
| **Pivot `:3430` (8)** | `CHUB.2IAM.PROTOCOLE.EXECUTER` | `/api/moteurs/2iam` (`:3430`) | Organe `2M9` (`idempotence: true`) : action `O(1)` ou parcours à la volée |
| **Jambe 2 `:3420` (5)** | `CHUB.2IAM.MANUELS.LISTER` (`PF-J2S-0023`) | `GET /api/ops/2iam/manuels` | Cache RAM `ops-2iam` (`0` SQL) : liste des manuels JSON |
| **Jambe 2 `:3420` (5)** | `CHUB.2IAM.REGISTRE.VALIDER` (`PF-J2S-0024`) | `POST /api/ops/2iam/registre/valider` | Validation statique `validerManuel2iam` |
| **Jambe 2 `:3420` (5)** | `CHUB.2IAM.LOGS.STATS` (`PF-J2S-0021`) | `GET /api/ops/2iam/logs/stats` | Agrégats SQL par `backendActionId` (`EP_IAM_action_logs`) |
| **Jambe 2 `:3420` (5)** | `CHUB.2IAM.LOGS.DETAIL` (`PF-J2S-0019`) | `GET /api/ops/2iam/logs/:runId` | Détail horodaté `EP_IAM_action_logs` (`PF-J2M-0707`) |
| **Jambe 2 `:3420` (5)** | `CHUB.2IAM.LOGS.LIRE` (`PF-J2S-0020`) | `GET /api/ops/2iam/logs` | Recherche logs PG 17 (**`1,69 ms` P95**) |

Dans `ops-2iam/registre-json.mjs`, **`lireTableSeqLockfile()`** maintient en mémoire `api/data/2iam/2iam-mapping.lock.json` et `2iam-mapping-bpm.lock.json` (`mtimeMs`, `0` SQL) pour résoudre en **`< 0,005 ms`** n’importe quel `seqCode` ou `id2iam` sur Forge (`94` IDs) comme sur BPM (`115` IDs).

## Les `4` modules N2 et les `2` seuls relais autorisés vers `2m_shell.mjs`

Le périmètre back-office Jambe 2 se compose de **`4` modules N2** strictement spécialisés :

- **`ops-2iam`** (`PF-J2N-0110`, transverse `IAM`) : porte les `13` demandes `CHUB.2IAM.*`, le cache RAM `O(1)`, le journal `EP_IAM_action_logs` (`PF-J2M-0707`) et la façade live Moteur v2.0 ;
- **`dev-fab-2iam-ids`** (`PF-J2N-0023`, ligne `FID`) : administre `EP_FID_ids` (`PF-J2M-0704`), `EP_FID_seq_n3` (`PF-J2M-0706`) et `EP_FID_seq_n2` (`PF-J2M-0705`), forge les IDs en base (`0`) puis synchronise vers les `3` JSON RAM (`1`) avec `seqCode` ;
- **`dev-fab-maj-code-ids`** (`PF-J2N-0034`, ligne `FMI`) : propage en une passe sans collision les identifiants depuis `EP_FID_ids` vers les sources TS/JS ;
- **`dev-val-coherence-ids`** (`PF-J2N-0068`, transverse `VCI`) : certifie la bijection `Base ↔ Code (IDs complets et séquences 1..N via lockfile) ↔ Pool JSON ↔ Séquences`.

En application de la **Règle 8** de `controle:moteur2iam`, aucun module applicatif ne peut importer de fichier interne de `2m_moteur/`. L’accès à la coquille publique **`2m_moteur/2m_shell/2m_shell.mjs`** est confiné à **`2` seuls relais** :

1. **`base-de-donnees/installation/moteur-2iam.mjs`** : déploie et audite de manière idempotente le schéma `"2IAM"` en Phase 4 d’installation Jambe 2 ;
2. **`api/src/modules/exploitation/ops-2iam/pont-moteur-2iam.mjs`** : instancie paresseusement le moteur live (`obtenirPontLive2iam`), fournit le transport **`creerTransportAmontChub`** (`2M_EXT_T_host`) branché **en amont du Dispatcheur Bi-CHUB (`:3400`)** et alimente la couche d’hébergement hors-jambe **`shared/moteurs-autonomes/`** (`contrat-pivot.mjs`, `pivot-serveur-http.mjs`, `adaptateur-2iam.mjs`, `scripts/serveur-2iam.mjs` sur `:3430`) sans enfreindre la Règle 8.

## Gouvernance **3 crans**, propagation `AsyncLocalStorage` et anti-boucle `422`

La sécurité côté hôte (Anneau 3) repose sur **`ops-savoir`** (`PF-J2N-0163`), `scripts/serveur-jambe2.mjs` (`PF-J2I-0001..0003`) et `ops-2iam/pont-moteur-2iam.mjs` :

- **Gouvernance 3 crans (`ops2iam.latitudeDefaut`)** : exactement **`lecture_seule`**, **`simulation_proposition`** *(défaut)* et **`execution_validee`** — plafonnés par les droits RBAC serveur de l’utilisateur mandant (`Fail-Closed` sur `lecture_seule`). L’ancien cran `autonomie_modes`, la Bassine et le Catalogue de Modes stockés sont **définitivement retirés** et vérifiés absents par la suite de tests Lots 1–4.
- **Propagation stricte `AsyncLocalStorage`** : `executerDansContexteHttp2iam` capture le contexte HTTP entrant (`cookie`, `authorization`, `userId`, `hop`) dans un `AsyncLocalStorage` isolé par requête ; `creerTransportAmontChub` lit `lireContexteHttp2iam()` et propage fidèlement la session vers `POST /api/chub/demande` (`:3400`), empêchant toute élévation de privilèges.
- **Double garde anti-boucle `422 FORBIDDEN_BY_RULE`** : toute récursion `CHUB ↔ 2IAM` est coupée immédiatement par deux vérifications indépendantes : **(1) en-tête `x-rjs-2iam-hop >= 1`** (incrémenté sur chaque appel sortant avec `x-rjs-2iam-origin: 2m-moteur-v2`), et **(2) interdiction d’auto-appel sur `CHUB.2IAM.PROTOCOLE.*`** (`estDemandeRecursive2iam`, bloquant notamment `CHUB.2IAM.PROTOCOLE.EXECUTER`).
- **Purge des secrets & journal corrélé** : `purgerSecrets()` masque récursivement mots de passe, jetons et cookies avant écriture dans `"Operations"."EP_IAM_action_logs"` (`PF-J2M-0707`, `actorType IN ('humain','ia','systeme')`).
