---
titre: Pilotes Forge (94 IDs) & BPM (115 IDs), 4/4 ISO et Topologie Bi-CHUB 4/4
courant: Pilotes Forge/BPM & Bi-CHUB 4/4
chapeau: L’état réel et mesuré des 2 projets actifs dans le SSOT "2IAM" (forecast-forge 94 IDs + forecast-bpm 115 IDs = 209 séquences), les parcours à la volée, la topologie Bi-CHUB 4/4 (:3410/:3420/:3430/:3440) et le détachement de Financement.
image: topologie Bi-CHUB live sur 6 ports (:4300, :3400, :3410, :3420, :3430, :3440) reliée aux 2 projets Forge + BPM (209 IDs) et aux portes CI à zéro anomalie
---
## Inventaire live des `2` projets actifs dans le SSOT **`"2IAM"`** (`209` séquences)

Le schéma unique **`"2IAM"`** héberge désormais **`2` projets hôtes live** totalisant **`209` séquences actives** (`23` écrans, `124` sections `2M_DOC_sections_ia`, `28` contrats actifs : `19` `'GLOBAL' v0.1` + `9` `CTR_FC_* v1.0`), tous deux pilotés par le **Pivot Autonome `:3430`** :

| Grandeur live dans `"2IAM"` | `forecast-forge` *(Jambe 2)* | `forecast-bpm` *(Jambe 1 · Lot 7B)* | Total SSOT `"2IAM"` |
| :--- | :---: | :---: | :---: |
| **Séquences actives (`2M_seq_mapping`)** | **`94`** (`1..94`, `Σ = 4 465`) | **`115`** (`1..115`, `Σ = 6 670`) | **`209`** *(+ 2 sentinelles `0`)* |
| **Vues Angular Anneau 1 / Attributs** | `6` vues · **`69`** attributs (`0` ID long) | **`27` vues · `105` attributs** (`0` ID long) | **`33` vues · `174` attributs** |
| **Écrans du Plan du Site (`2M8`)** | **`5`** (`forge-catalogue`…`forge-chub`) | **`18`** (`mpv-quotidien`…`mpv-projet`) | **`23` écrans** |
| **Contrats CHUB & Corpus 3D** | `16` captures (`5` A + `11` B), `16` pivots | **`43` contrats / `91` CHUB**, `69` pivots `PF-J1A-*`, **`124` sections 3D** | `0` anomalie intégrité |

## Trois parcours documentés exécutables **à la volée** (`2M9`)

Le manuel vivant `api/data/2iam/forge.manuel-2iam.json` (servi en RAM via `CHUB.2IAM.MANUEL.LIRE`, `PF-J2S-0022`) décrit **trois parcours canoniques** que toute IA peut exécuter **à la volée** via `CHUB.2IAM.PROTOCOLE.EXECUTER` (`etapes[]` avec interpolation `$etapes.*` et `autoNaviguer`), sans aucun catalogue de Modes stocké en base :

| Parcours (`forge.manuel-2iam.json`) | Séquence Anneau 1 (`seqCode`) & demandes `CHUB.DEV.*` | Statut Front & contrôle |
| :--- | :--- | :--- |
| **1. `forge.parcours.creer-app`** (App N3 + Lignes N2 `1:1`) | `5` → champs `9..14` → `16` (Dry-Run `CHUB.DEV.APPS.SIMULER` `PF-J2A-0008`) → `17` (`CHUB.DEV.APPS.CREER` `PF-J2A-0004`) | Règle `1:1` N2, audit transverses, verdict sur l’inspecteur **`21`** (`PF-J2A-0077`) |
| **2. `forge.parcours.ids-2iam`** (Fabrique & Synchro IDs `0 → 1`) | `8` (`CHUB.DEV.CONFORMITE.VERIFIER` `PF-J2A-0012`) → `20` (`CHUB.DEV.IDS.SYNCHRONISER_JSON` `PF-J2A-0017`) → `19` (Logs `PF-J2A-0020`) | Bijection `EP_FID_ids` (`PF-J2M-0704`) ↔ `3` JSON RAM (`seqCode` injecté) ↔ code |
| **3. `forge.parcours.piloter-chub`** (Console Paramètres `CHUB`) | `41` (`/forge/chub`, `PF-J2A-0079`) → `45` (Filtres) → `42..44` (Multi-instances, cellules) → `46` (`PF-J2A-0011`) → `47` (`PF-J2A-0009`) | Table **Amont · Aval · Nom · Valeur**, anti-conflit ports, verdict factorisé sur la zone **`49`** |

## Campagne **`4/4` ISO** & topologie Bi-CHUB **`4/4`** (`:4300/:3400/:3410/:3420/:3430/:3440`)

{{figure: chaineBiChubEtPilote | Banc Bi-CHUB 4/4 et bilan des 2 projets Forge & BPM :: Le Dispatcheur :3400 (healthz 4/4) route vers Jambe 1 (:3410), Jambe 2 (:3420, sans Financement), le Pivot Autonome 2IAM (:3430) et le Moteur Financement (:3440), avec 0 anomalie sur toutes les portes CI.}}

La campagne amont réelle (`api/test/2m-moteur-l10-forecast.test.mjs`) prouve l’équivalence stricte **IHM Angular ≡ Client Protocole `2IAM`** sur les **`4/4` classes `#19`** :

1. **Classe A (`NAV`)** : `seq 41` (`N3FRG402ANDNAV_ONGLET_CHUB`) → navigation pure `/forge/chub` (`PF-J2A-0079`) ;
2. **Classe B (`POST` lecture)** : `seq 7` (`N3FRG61ANDACT_RAFRAICHIR`) → `CHUB.DEV.VUE.LIRE` (`PF-J2A-0027`) ;
3. **Classe B (`POST` audit)** : `seq 8` (`N3FRG71ANDACT_VERIFIER_CONFORMITE`) → `CHUB.DEV.CONFORMITE.VERIFIER` (`PF-J2A-0012`) ;
4. **Classe B (`POST` simulation)** : `seq 46` (`N3FRG452ANDACT_CHUB_SIMULER`) → `CHUB.DEV.CHUB.PARAMETRES.SIMULER` (`PF-J2A-0011`).

Complétée par **`2iam-lot7b-bpm-greffe-bi-chub.test.mjs`** (greffe BPM `115` séq. / `27` vues / `105` attributs, `iso_strict = true` prouvé en banc éphémère) et **`2iam-pivot-autonome-option-b.test.mjs`** (pilotage BPM via `:3430` Jambe 2 éteinte), la topologie **Bi-CHUB V2.0 live** (`api/data/plateforme-topologie.json`, `shared/exploitation/topologie-plateforme.mjs`) s’exécute sur **six ports complémentaires (`4` upstreams `/healthz = 4/4`)** :

| Port live | Composant & Clés Pivots | Périmètre & état de recette |
| :---: | :--- | :--- |
| **`:4300`** | Façade Angular (`web`) | Sert les écrans Jambe 1 (BPM `27` vues) et Jambe 2 (Forge `6` vues) |
| **`:3400`** | Dispatcheur Bi-CHUB (`PF-CHF-0019`, `PF-CHF-0020`, `PF-CHF-0024`) | Porte unique amont (IHM + moteurs autonomes), sonde **`/healthz` = `4/4` healthy** |
| **`:3410`** | Instance `chub-jambe1` (`scripts/serveur-jambe1.mjs`) | Schéma `public` (applications métier BPM/Famille/Financer) ; Gel Jambe 1 `1 381/1 381` |
| **`:3420`** | Instance `chub-jambe2` (`PF-J2I-0001..0003`) | Schémas `"Program"` + `"Operations"` uniquement (**Financement détaché** : `jambe2Detachee = true`, `prefixeJambe2 = null`) ; sert `CHUB.DEV.*` et `5/13` `CHUB.2IAM.*` (`ops-2iam`) |
| **`:3430`** | **Moteur Autonome `2IAM`** (`scripts/serveur-2iam.mjs`, hors-jambe) | Schéma **`"2IAM"`** (`rjs-moteur-autonome-v1`, `/api/moteurs/2iam`) ; sert **`8/13` `CHUB.2IAM.*`** agnostiquement des jambes |
| **`:3440`** | **Moteur Autonome Financement** (`scripts/serveur-financement.mjs`, hors-jambe) | Schéma **`"Financement"`** (Option 3A hermétique, `0` dép. `pg_depend`, `/api/moteurs/financement`, `6` `CHUB.MOTEUR_FINANCEMENT.*`) |

## Double lecture Front taggué ↔ Log Back-Office horodaté

L’exécution d’une action Classe B garantit à l’IA comme à l’opérateur humain une **double visibilité immédiate et auditable** :

- **Lecture chaude RAM (`0` SQL)** : `CHUB.2IAM.MANUEL.LIRE` (`PF-J2S-0022`) répond en **`0,004 ms` P95 RAM** (`2,47 ms` P95 HTTP) et `lireTableSeqLockfile()` résout `seqCode ↔ id2iam` en **`< 0,005 ms`** ;
- **Statut immédiat sur l’interface** : `[rjs2iamStatusFor]` (`PF-IF1-0003`) expose sur l’inspecteur **`21`** (`PF-J2A-0077`) et la zone factorisée **`49`** (`PF-J2A-0079`) les attributs `data-2iam-status-seq`, `data-2iam-backend`, `data-2iam-run-id` et `data-2iam-status` ;
- **Audit Back-Office horodaté** : `CHUB.2IAM.LOGS.LIRE` (`PF-J2S-0020`, **`1,69 ms` P95**) interroge `"Operations"."EP_IAM_action_logs"` (`PF-J2M-0707`, `actorType IN ('humain','ia','systeme')`) par `backendActionId`, `triggerUiId` ou `runId`.

:::retenir Recette globale Lots 1–7B & Option B au vert
La plateforme live cumule les suites API PostgreSQL 17 (incluant **`2iam-lot7b-bpm-greffe-bi-chub.test.mjs`** et **`2iam-pivot-autonome-option-b.test.mjs`**), **`15/15` tests Angular Vitest**, **`ng build`** production vert et sonde Bi-CHUB **`healthz 4/4`** (`:3410`, `:3420`, `:3430`, `:3440`).
:::
