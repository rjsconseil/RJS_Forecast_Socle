---
titre: Portes CI bloquantes, bilan Lots 1–7B + Option B et promotion v1.0
courant: Portes CI & Promotion v1.0
chapeau: Les portes CI réelles qui verrouillent 2m_moteur/ (73 moteur / 1 342 hôte), CHUB et le Gel Jambe 1 à zéro anomalie, la greffe BPM acquise (115 séq., 27 vues) et les critères de passage v1.0.
---
## Portes CI bloquantes en production (toutes à `0` anomalie)

La conformité de **`2IAM Forecast`** et l’étanchéité de **`2m_moteur/` v2.0.0** sont vérifiées automatiquement en local comme en CI sans aucune exception :

| Porte CI (`npm run ...`) | Clé Pivot / Périmètre mesuré live | Ce qu’elle verrouille |
| :--- | :--- | :--- |
| **`controle:moteur2iam`** | **`73` fichiers moteur** · **`1 342` fichiers hôte** · **`0` anomalie** | Applique les `8` règles de `2m_moteur/2m_control.mjs` : zéro import sortant, préfixes `2m_`/`_2m_`/`"2M_`, DDL confiné, étanchéité Partie I / Partie II, zéro mot hôte, DAG `2M_EXT_*` et **Règle 8** (`2m_shell.mjs` réservé aux `2` relais autorisés + scripts CI/bench/capture). |
| **`controle:chub`** | `PF-GOU-0025`, `PF-GOU-0056` · **`563` demandes** · **`0` anomalie** | Vérifie 100 % du catalogue CHUB (dont les **`13` `CHUB.2IAM.*`**, `24` `CHUB.DEV.*`, `91` BPM) et zéro appel HTTP direct hors CHUB côté Angular. |
| **`controle:gel-jambe1`** | **`1 381 / 1 381` fichiers** · **`0` anomalie** | Atteste par empreintes SHA-256 l’intégrité absolue des fichiers scellés de la Jambe 1 (incluant les `27` vues BPM re-scellées). |
| **`topologie:verifier`** & **`api:check`** | Topologie `4/4` & API Jambe 1 / Jambe 2 / Moteurs | Valident `api/data/plateforme-topologie.json` (`:3430` 2IAM, `:3440` Financement, `jambe2Detachee = true`), le contrat socle et l’API. |
| **`base:verifier:jambe2`** | PG 17 `"2IAM"` + `"Operations"` + `"Program"` (`PF-J2N-0068`) | Contrôle les **`31` tables** `"2IAM"`, `19` types, `28` contrats, `18` pistons, `2M_VIEW_integrite = 0` et la bijection `2` projets (`209` séquences : `94` Forge + `115` BPM). |

## Feuille de route incrémentale : Lots 1–7B & Option B acquis, dernières bascules prod V3

1. **Lots 1–3 (Acquis)** — Moteur autonome `2m_moteur/` v2.0.0 (`73` fichiers, SSOT `"2IAM"` `31` tables, `18` pistons dont `2M_EXT_4_surface_execution` `1,79 ms` méd. et `2M_EXT_5_couverture_iso`), retrait définitif de la Bassine, des Modes stockés et des doublons `"Operations"."2M_*"`, raccordement `Forge Forecast` (`94` IDs `Σ = 4 465`, `4/4` ISO) + `SKILL-2IAM-FORECAST.md`.
2. **Lot 4 (Acquis)** — Frontière #1 Angular **Anneau 1 pur** sur Forge (`69` séquences sur `6` vues `PF-J2A-0077..0082`, `0` ID long, `forge.seq-2iam.ts`, zone `49`, inspecteur `21`, double index `ForgeStore` `PF-J2A-0150`), `13` `CHUB.2IAM.*`, `AsyncLocalStorage`, double garde anti-boucle `422` et gouvernance **3 crans**.
3. **Lot 7B — Greffe BPM `mon-projet-de-vie` (Acquis)** — Greffe **Anneau 1 pur** livrée sur Jambe 1 (`27` vues Angular, `105` attributs séquences, `0` ID long, Gel Jambe 1 re-scellé `1 381/1 381`), projet **`forecast-bpm`** actif dans `"2IAM"` (`115` séquences `Σ = 6 670`, `18` écrans, `43` contrats CHUB documentés sur `91` demandes BPM, `124` sections `2M_DOC_sections_ia`, prouvé par `2iam-lot7b-bpm-greffe-bi-chub.test.mjs`).
4. **Option B — Pivot Autonome `:3430` (Acquis)** — Service hors-jambe `scripts/serveur-2iam.mjs` (`rjs-moteur-autonome-v1`, `/api/moteurs/2iam`, `8/13` `CHUB.2IAM.*`, `/healthz 4/4` avec Financement `:3440` détaché de J2), prouvé Jambe 2 éteinte par `2iam-pivot-autonome-option-b.test.mjs`.
5. **Dernières étapes prod / V3 (À activer)** — Campagne de certification ISO live sur `rjs_forecast` suivie de la bascule permanente `protocole.iso_strict = true` (actuellement `false` par défaut sur `rjs_forecast`, prouvé `true` en banc éphémère) et consolidation V3 de `EP_FID_*` / `EP_IAM_*` vers `"2IAM"`.

## Critères de promotion `v0.2` → `v1.0` (`98_Travail` → `01_Methodes_et_Technologies/2_2IAM/`)

| # | Critère de promotion `v0.2 → v1.0` | Preuve exigée (CI + Réel) | État (`v0.2`) |
| :---: | :--- | :--- | :---: |
| **F1** | SSOT PG 17 **`"2IAM"`** (`31` tables, `19` types, `28` contrats, `18` pistons, `2` projets / `209` séq., `0` doublon `"Operations"."2M_*"`) | `base:verifier:jambe2` + suites API PG 17 vertes | **Acquis** |
| **F2** | Frontière #1 **Anneau 1 pur** (`33` vues / `174` séq., `0` ID long) + **`8/13` `CHUB.2IAM.*` sur Pivot `:3430`** + `2` relais `2m_shell` | `controle:moteur2iam` (`73` / `1 342` = `0`), `controle:chub = 0`, Vitest + `ng build` | **Acquis** |
| **F3** | Positionnement **EN AMONT de `CHUB`**, `4/4` ISO, Pivot `:3430` agnostique J1/J2, `AsyncLocalStorage`, anti-boucle `422` & **3 crans** | `2m-moteur-l10-forecast` + `2iam-pivot-autonome-option-b` + **`healthz 4/4`** | **Acquis** |
| **F4** | Intégrité absolue du Gel Jambe 1 (`1 381` fichiers scellés, dont `27` vues BPM) | `controle:gel-jambe1` = `1 381/1 381` (`0` anomalie SHA-256) | **Acquis** |
| **F5** | Greffe Anneau 1 pur sur BPM (`forecast-bpm` : `115` séq., `27` vues, `105` attr.) & bascule permanente `protocole.iso_strict = true` en prod | `2iam-lot7b-bpm-greffe-bi-chub` PASS *(greffe **Acquise** ; bascule `iso_strict` prod sur `rjs_forecast` à activer)* | **Acquis** *(prod `iso_strict` à activer)* |
