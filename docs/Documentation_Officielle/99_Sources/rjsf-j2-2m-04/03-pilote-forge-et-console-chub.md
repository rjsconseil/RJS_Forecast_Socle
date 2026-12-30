---
titre: Projets Live Forge (94 IDs) & BPM (115 IDs) et Topologie Bi-CHUB 4/4
courant: Forge, BPM & Bi-CHUB 4/4
chapeau: L’état réel des 2 projets actifs dans le schéma SSOT "2IAM" (forecast-forge 94 IDs + forecast-bpm 115 IDs = 209 séquences), les parcours à la volée, la campagne ISO et la topologie Bi-CHUB 4/4 (:3410/:3420/:3430/:3440).
image: la topologie Bi-CHUB live à six ports (4 upstreams healthy) pilotant les 209 IDs de Forge et BPM dans le schéma unique 2IAM
---
## Inventaire live des `2` projets actifs dans le SSOT `"2IAM"` (`209` séquences)

Le schéma unique **`"2IAM"`** héberge désormais **`2` projets hôtes live** dotés des `28` contrats actifs (`19` `'GLOBAL' v0.1` + `9` `CTR_FC_* v1.0`) : **`forecast-forge`** (Jambe 2) et **`forecast-bpm`** (Jambe 1 · Lot 7B, `Mon projet de vie`). L’état des deux projets est déterministe et vérifié par checksum arithmétique et SHA-256 :

| Grandeur live dans `"2IAM"` | `forecast-forge` *(Jambe 2)* | `forecast-bpm` *(Jambe 1 · Lot 7B)* | Total SSOT `"2IAM"` |
| :--- | :---: | :---: | :---: |
| **Identifiants `2IAM` actifs (`2M_seq_mapping`)** | **`94`** (`1..94`, `Σ = 4 465`) | **`115`** (`1..115`, `Σ = 6 670`) | **`209`** *(+ 2 sentinelles `0`)* |
| **Vues Angular Anneau 1 / Attributs** | `6` vues · **`69`** attributs (`0` ID long) | **`27` vues · `105` attributs** (`0` ID long) | **`33` vues · `174` attributs** |
| **Pivots d’architecture (`PF-*`)** | **`16`** (`PF-J2A-*`, `PF-J2N-*`) | **`69`** (`PF-J1A-*` porteuses) | `96` lignes `2M_pivots_registre` |
| **Écrans dans le Plan du Site (`2M8`)** | **`5`** (`forge-catalogue`…`forge-chub`) | **`18`** (`mpv-quotidien`…`mpv-projet`) | **`23` écrans** |
| **Contrôles annotés & Corpus 3D (`2M8`)** | `25` contrôles | `99` contrôles (`16/18` écrans), **`124` sections 3D** | `43` contrats CHUB / `91` BPM |
| **Captures / contrats amont (`2M9`)** | `16` (`5` A + `11` B) | `83` (`31` A + `52` B) | `99` captures amont |

## Trois parcours documentés exécutables à la volée par `2M9`

Le manuel vivant `api/data/2iam/forge.manuel-2iam.json` documente **3 parcours canoniques** (chacun enrichi des `seqCode` O(1)). Ils ne sont **jamais figés dans un catalogue de Modes en base** : une IA mandatée les exécute directement **à la volée** en transmettant `etapes[]` à `CHUB.2IAM.PROTOCOLE.EXECUTER` (ou en appelant chaque étape unitairement par son `seqCode`), pendant que `2M9` gère la navigation automatique (`autoNaviguer`) et propage la session utilisateur amont vers `CHUB` :

| Parcours documenté (`forge.manuel-2iam.json`) | Séquence `Anneau 1` (`seqCode`) & Back CHUB | Contrôle & zone de statut |
| :--- | :--- | :--- |
| **1. `forge.parcours.creer-app`** (Création N3 + Lignes N2 `1:1`) | `5` → champs `9..14` → `16` (Dry-Run · back `56` `CHUB.DEV.APPS.SIMULER`) → `17` (Créer · back `57` `CHUB.DEV.APPS.CREER`) | Règle `1:1` N2 par ligne, audit performance transverses, verdict sur l’inspecteur `rjs2iam="21"` |
| **2. `forge.parcours.ids-2iam`** (Fabrique & Synchro IDs `0 → 1`) | `8` (Conformité · back `70`) → `20` (Synchro JSON · back `63` `CHUB.DEV.IDS.SYNCHRONISER_JSON`) → `19` (Logs · back `60`) | Bijection `EP_FID_ids` ↔ 3 fichiers JSON RAM (`seqCode` injecté) ↔ code sources |
| **3. `forge.parcours.piloter-chub`** (Console Paramètres & Multi-Instances `CHUB`) | `41` (`/forge/chub`) → `45` (Filtres) → `42..44` (Mode, Multi-instances, Cellules `1k/10k/100k`) → `46` (Dry-Run · back `93`) → `47` (Appliquer · back `94`) | Table 4 colonnes **Amont · Aval · Nom · Valeur**, anti-conflit de ports, verdict factorisé sur la zone unique **`rjs2iam="49"`** |

## Campagne `100 %` ISO & topologie Bi-CHUB live **`4/4`** (`:4300/:3400/:3410/:3420/:3430/:3440`)

La preuve **100 % ISO amont Bi-CHUB** (`api/test/2m-moteur-l10-forecast.test.mjs`) compare sur vrai serveur HTTP CHUB les échanges produits par l’IHM Angular et ceux rejoués par le Client Protocole `2IAM` (après filtrage des champs volatils `traceId`, `runId`, `startedAt`, `durationMs`, etc.) sur **`4/4` classes `#19`** :

1. **Classe A (`NAV`)** : `seq 41` (`N3FRG402ANDNAV_ONGLET_CHUB`) → navigation pure `/forge/chub` ;
2. **Classe B (`POST`)** : `seq 7` (`N3FRG61ANDACT_RAFRAICHIR`) → `CHUB.DEV.VUE.LIRE` ;
3. **Classe B (`POST`)** : `seq 8` (`N3FRG71ANDACT_VERIFIER_CONFORMITE`) → `CHUB.DEV.CONFORMITE.VERIFIER` ;
4. **Classe B (`POST`)** : `seq 46` (`N3FRG452ANDACT_CHUB_SIMULER`) → `CHUB.DEV.CHUB.PARAMETRES.SIMULER` (topologie multi-instances + cellule `10k`).

Le score mesuré est de **`4/4` (`tauxIso = 100 %`)**, confirmé par `2M_EXT_6_audit_coherence` (`0` erreur, `0` avertissement), et complété par **`api/test/2iam-lot7b-bpm-greffe-bi-chub.test.mjs`** (greffe BPM `115` séq. / `27` vues) et **`api/test/2iam-pivot-autonome-option-b.test.mjs`** (pilotage BPM via `:3430` Jambe 2 éteinte).

Sur le poste de travail et en recette, la plateforme tourne en topologie **Bi-CHUB V2.0 live à `4` upstreams** déclarée dans `api/data/plateforme-topologie.json` :

| Port live | Composant | Schémas PG 17 & routage |
| :---: | :--- | :--- |
| **`:4300`** | Façade Site Angular (`web`) | Sert les écrans Jambe 1 (BPM `27` vues) & Jambe 2 (Forge `6` vues) |
| **`:3400`** | Dispatcheur Bi-CHUB (`scripts/dispatcheur-bi-chub.mjs`) | Point d’entrée unique amont (IHM + moteurs autonomes), sonde `/healthz` = **`4/4` healthy** |
| **`:3410`** | Instance **`chub-jambe1`** (`scripts/serveur-jambe1.mjs`) | Schéma `public` (applications métier BPM/Famille/Financer · Gel Jambe 1 `1 381/1 381`) |
| **`:3420`** | Instance **`chub-jambe2`** (`scripts/serveur-jambe2.mjs`) | Schémas `"Program"` + `"Operations"` uniquement (**Financement détaché** : `jambe2Detachee = true`, `prefixeJambe2 = null`) ; reçoit `CHUB.OPS.*`, `PRG.*`, `EXP.*`, `MNT.*`, `MCO.*`, `SUP.*`, `DEV.*` et `5/13` `CHUB.2IAM.*` ; SSO zéro-secret TTL `30 s` |
| **`:3430`** | **Moteur Autonome `2IAM`** (`scripts/serveur-2iam.mjs`) | Schéma **`"2IAM"`** hors-jambe (`rjs-moteur-autonome-v1`, `/api/moteurs/2iam`), reçoit **`8/13` `CHUB.2IAM.*`** agnostiquement des jambes |
| **`:3440`** | **Moteur Autonome Financement** (`scripts/serveur-financement.mjs`) | Schéma **`"Financement"`** hors-jambe (Option 3A hermétique, `0` dép. `pg_depend`, `/api/moteurs/financement`, `6` `CHUB.MOTEUR_FINANCEMENT.*`) |

:::retenir Bilan de recette livré (Lots 1–7B & Option B `:3430`)
L’ensemble de la chaîne live est certifié au vert : suites API PostgreSQL 17 (incluant `2iam-modele-2m`, `2m-moteur-l01..l11`, `2iam-lot4-bi-chub-live`, **`2iam-lot7b-bpm-greffe-bi-chub`** et **`2iam-pivot-autonome-option-b`**), **`15 / 15` tests Angular Vitest**, **`ng build`** production vert et sonde Bi-CHUB **`healthz 4/4`**.
:::
