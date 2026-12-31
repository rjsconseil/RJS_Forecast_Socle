---
titre: Intégration 2IAM, Bootstrap Intégral et Critères de Promotion v1.0
chapeau: Comment l’IA pilote Forge Forecast via 2IAM Forecast pour bâtir vite, et comment dev-fab-bootstrap reconstruit Forecast de A à Z.
---
## Boucle de création accélérée : `Forge Forecast` + `2IAM Forecast` + Codage IA

L’association de **`Forge Forecast`** et **`2IAM Forecast`** transforme la façon de produire des applications sur la plateforme :

1. **Navigation guidée par le Manuel `2IAM`** : une IA reçoit le Manuel Machine généré par `CHUB.2IAM.MANUEL.LIRE` ainsi que les identifiants cachés `forge.*` (Fabriques N2/N3, SQL, Console Paramètres CHUB).
2. **Génération d’un squelette 100 % conforme à `GIAM Forecast`** : l’IA actionne les Fabriques de `Forge Forecast` en `Dry-Run`, vérifie le contrôle *Living Mirror*, puis génère les tables SQL, les modules N2, l’application N3, les entrées CHUB et les tests PG 17 — certifiés automatiquement par `dev-certification`.
3. **Customisation rapide du code généré** : sur ces fondations garanties sans dette ni violation `P1`–`P6`, l’IA peut ensuite compléter le code métier spécifique et les écrans à très grande vitesse.
4. **Traçabilité & preuve ISO dans le Pivot Autonome `2IAM` (`:3430`)** : chaque parcours guidé à la volée s’appuie sur le **Protocole Pur `2IAM` v2.0** (schéma `"2IAM"`, `31` tables `2M_*`, `2M_EXT_6_projection_o1`, preuve 100 % ISO, retrait définitif de la Bassine et de `2M_modes_stockes`) et la journalisation Back-Office `EP_IAM_action_logs`.

:::detail Clés Pivots `PF-*` (section)
`CHUB.2IAM.MANUEL.LIRE` (`PF-J2S-0022`) ; `ops-2iam` (`PF-J2N-0110`) — Onglet(s) : `04d_J2_m_shell`, `04c_J2_MW_N2_Exp_Forge`.
:::

## Horizon ultime : le Bootstrap Intégral (`dev-fab-bootstrap` — « Clone Forecast »)

La Fabrique **`F12` (`dev-fab-bootstrap`)** concrétise l’objectif final : **reconstruire intégralement de A à Z une plateforme identique à RJS Forecast** (ou une déclinaison sur mesure pour une DSI) à partir d’un unique **Manifeste Plateforme (`plateforme-blueprint.json`)** stocké dans `dev-modele` :

| Étape du Bootstrap | Fabriques N2 mobilisées | Sortie certifiée sur répertoire neuf & PG 17 vierge |
| --- | --- | --- |
| **1. Fondations & Moteurs** | `F7` (`moteur-site`) + `F8` (`moteur-finance`) + `F1` (`schema-sql`) | Base PG 17 vierge avec les **5 schémas cloisonnés** (`public`, `"Financement"`, `"Program"`, `"Operations"`, `"2IAM"`), `M_`, Pivot Financement `:3440` (Option 3A, rattaché Jambe 1) et Pivot `2IAM` `:3430` (Option B). |
| **2. Socle N0–N1 & Middlewares N2** | `F9` (`socle-n0-n1`) + `F2` (`module-n2`) + `F4` (`textes-reglages`) | Socle `N0–N2` standard sur Jambe 1 + Pool N2 #1 + `ops-2iam` + `4 *-sync` sur Jambe 2. |
| **3. Applications N3 & Bus CHUB** | `F3` (`app-n3`) + `F5` (`chub`) + `F6` (`topologie`) | Apps N3 déclarées, catalogue CHUB, contrats TS/OpenAPI, `plateforme-topologie.json` Bi-CHUB / Cellules et Console Paramètres CHUB. |
| **4. Habitacle, CI & Preuve** | `F10` (`coquille-ui`) + `F11` (`ci-docs`) + `T4` (`dev-certification`) | Coquille Angular `Poupées Russes` + directives `[rjs2iam]`, passage intégral des `12+` portes CI et certificat d’équivalence sur la plateforme reconstruite. |

:::detail Clés Pivots `PF-*` (section)
`ops-2iam` (`PF-J2N-0110`) — Onglet(s) : `04c_J2_MW_N2_Exp_Forge`.
:::

## Implémentation V1 opérationnelle : `9` Middlewares, Console CHUB `/forge/chub` & `2IAM`

La **V1 opérationnelle de `Forge Forecast`** (`api/src/modules/forge/`, **4 transverses** `ops-2iam`, `dev-introspection`, `dev-generateur`, `dev-val-coherence-ids` + **5 lignes N2** `dev-fab-applications`, `dev-fab-lignes-n2`, `dev-fab-2iam-ids`, `dev-fab-maj-code-ids`, `dev-fab-chub`, et Front `web/src/app/forge/`) est livrée et vérifiée sur PostgreSQL 17 et Bi-CHUB `4/4` :

- **Lois N3 ↔ Lignes de Service (1:1 N2)** : toute application N3 déclarée par Forge possède au moins **1 Ligne de Service** matérialisée par **1 unique module N2 métier** ; un N3 n’appelle jamais directement un transverse N2 (vérifié en direct par `CHUB.DEV.CONFORMITE.VERIFIER`, `0` violation sur `forge` elle-même).
- **Budget performance des N2 transverses** : la sélection des transverses par ligne affiche leur profil de coût (`leger`, `modere`, `lourd`) et alerte avant toute dépendance inutile ou coûteuse.
- **Stockage orienté performance DSI & Benchmarks P95 mesurés (PG 17 + CHUB HTTP)** :
  - **Fichiers JSON statiques cachés en RAM (`0` requête SQL)** pour le Manuel Utilisateur & Registre d’identifiants uniques 2IAM (`api/data/2iam/forge.manuel-2iam.json`, `api/data/2iam/2iam-mapping.lock.json`, **`0,004 ms` P95 en RAM**, **`2,47 ms` P95 via CHUB HTTP**) et l’introspection des transverses (**`1,13 ms` P95 via CHUB HTTP**).
  - **PostgreSQL 17 (`"Operations"."EP_IAM_action_logs"` + `FUNC_EP_IAM_logs_par_action`, `"Operations"."EP_FID_ids"` `94` IDs + `EP_FID_seq_n3`/`n2`, et schéma autonome `"2IAM"` `:3430` `31` tables `2M_*`)** pour la traçabilité ACID horodatée (`startedAt`, `finishedAt`, `durationMs` SQL) interrogeable par `backendActionId`, `triggerUiId` ou `runId` (**`1,69 ms` P95 via CHUB HTTP**).
- **Double lecture `2IAM` Front ↔ Back** : les liens/boutons de navigation pure (Classe A) renvoient uniquement `targetUiId` ; les actions Back-Office (Classe B) renvoient `targetUiId` + `backendActionId` + `runId` et posent un statut taggué `[rjs2iamStatusFor]` sur l’interface relié à l’élément déclencheur `triggerUiId`.

:::detail Clés Pivots `PF-*` (section)
`CHUB.DEV.CONFORMITE.VERIFIER` (`PF-J2A-0012`) ; `FUNC_EP_IAM_logs_par_action` (`PF-J2N-0095`) — Onglet(s) : `04b_J2_Apps_N3_Exp_Forge`, `04c_J2_MW_N2_Exp_Forge`.
:::

## Critères de promotion `v0.1` → `v1.0` (`98_Travail` → `03_Operationnel/2_Outils_Exploitation/`)

| # | Critère de promotion `v0.1 → v1.0` (Autorité du Réel · GIAM V6) | État (`v0.1`) |
| --- | --- | --- |
| **D1** | Socle Back V1 livré sur Jambe 2 : `forge` (N3, `24 CHUB.DEV.*`) + `4` transverses (`ops-2iam`, `dev-introspection`, `dev-generateur`, `dev-val-coherence-ids`) + `5` lignes N2 (`dev-fab-applications`, `dev-fab-lignes-n2`, `dev-fab-2iam-ids`, `dev-fab-maj-code-ids`, `dev-fab-chub`) (`0` anomalie `controle:gel-jambe1` et `0` violation N3↔N2). | **Livré V1 & prouvé PG 17** |
| **D2** | Parcours Création/Modification N3 + Lignes de Service (1:1 N2) + Transverses perf + Interface Angular `/forge` (`FORGE_SEQ` 1..94, `[rjs2iam]`, Manuel vivant, Journal Back `EP_IAM_action_logs`). | **Livré V1 & prouvé (P95 < 2,5 ms)** |
| **D3** | **Page Console Paramètres CHUB (`/forge/chub`)** fonctionnelle (`dev-fab-chub`, `CHUB.DEV.CHUB.PARAMETRES.{LIRE,SIMULER,APPLIQUER}`, 4 colonnes `Amont / Aval / Nom / Valeur`, `masquerUrlPg`, cellules `1k/10k/100k`). | **Livré V1 (`dev-fab-chub` + `/forge/chub`)** |
| **D4** | Preuve terrain **`2IAM Forecast`** : création N3 + 2 Lignes N2 via `CHUB.DEV.APPS.CREER` avec double lecture statut Front taggué `triggerUiId` + log Back PG 17 par `backendActionId` + pont Pivot Autonome `:3430`. | **Prouvé** par le test `forge-v1-2iam-perf.test.mjs` |
| **D5** | Preuve ultime **Bootstrap** (`F12`) : reconstruction autonome d’une instance Forecast nue dans un dossier isolé + base PG 17 vierge passant toute la suite de tests. | Horizon V2.x / V3 |

:::detail Clés Pivots `PF-*` (section)
`forge` (`PF-J2A-0028`) ; `ops-2iam` (`PF-J2N-0110`) ; `dev-introspection` (`PF-J2N-0067`) ; `dev-fab-applications` (`PF-J2N-0002`) ; `dev-fab-lignes-n2` (`PF-J2N-0012`) ; `CHUB.DEV.APPS.CREER` (`PF-J2A-0004`) — Onglet(s) : `04b_J2_Apps_N3_Exp_Forge`, `04c_J2_MW_N2_Exp_Forge`.
:::
