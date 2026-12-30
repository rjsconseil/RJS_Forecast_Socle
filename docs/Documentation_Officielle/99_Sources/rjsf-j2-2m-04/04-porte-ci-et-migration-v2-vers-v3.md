---
titre: Portes CI Bloquantes, Greffe BPM Livrée (Lot 7B) et Consolidation V3
courant: Portes CI, BPM & V3
chapeau: Les portes CI réelles qui verrouillent 2m_moteur/ (73 moteur / 1 342 hôte), CHUB et le Gel Jambe 1 à zéro anomalie, la greffe BPM livrée (115 séq., 27 vues) et les dernières finitions V3.
image: bilan livré de la greffe Anneau 1 sur Forge (J2) et BPM (J1) via le Pivot Autonome :3430 et dernières consolidations V3
---
## Les portes CI bloquantes réelles (toutes vertes à `0` anomalie)

La conformité de `2IAM Forecast` et l’étanchéité de la boîte noire `2m_moteur/` sont verrouillées en continu par des contrôles statiques et PostgreSQL 17 exécutables localement comme en CI :

| Porte CI / Commande `npm` | Périmètre mesuré live | Ce qu’elle verrouille |
| :--- | :--- | :--- |
| **`npm run controle:moteur2iam`** | **`73` fichiers moteur** · **`1 342` fichiers hôte** · **`0` anomalie** | Applique les **8 règles bloquantes** de `2m_moteur/2m_control.mjs` : zéro import sortant, préfixes `2m_`/`_2m_`/`"2M_`, DDL confiné à `base-de-donnees/`, étanchéité Partie I vs Partie II, zéro mot hôte, grammaire `2M_EXT_*` + DAG `j < k`, parité manifeste et **Règle 8** (import exclusif de `2m_shell.mjs` réservé aux 2 relais autorisés + scripts CI/bench/capture). |
| **`npm run controle:chub`** | **`6` interfaces** · **`563` demandes** · `734` fichiers front · **`0` anomalie** | Certifie 100 % de couverture du catalogue CHUB (dont les **`13` demandes `CHUB.2IAM.*`**, `24` `forge`, `91` `mon-projet-de-vie`, `72` `famille`, `12` `financer`, `63` `programme`, `58` `exp`) et zéro appel HTTP direct hors CHUB côté Angular (Porte #2). |
| **`npm run controle:gel-jambe1`** | **`1 381 / 1 381` fichiers** · **`0` anomalie** | Vérifie par empreinte SHA-256 l’intégrité absolue des fichiers scellés de la Jambe 1 (incluant les `27` vues BPM greffées et re-scellées). |
| **`npm run topologie:verifier`** & **`api:check`** | Topologie `4/4` & API | Valident la topologie Bi-CHUB `4/4` (`:3430` 2IAM, `:3440` Financement, `jambe2Detachee = true`), le contrat socle et l’API. |
| **`npm run base:verifier:jambe2`** + **`dev-val-coherence-ids`** | PG 17 `"Program"`, `"Operations"`, **`"2IAM"`** *(Financement détaché → `:3440`)* | Audite Phase 4 **`"2IAM"`** (`31` tables, `19` types, `28` contrats, `0` anomalie `2M_VIEW_integrite` & `2M_EXT_6_audit_coherence`) et certifie la bijection `2` projets (`209` séq.). |

## Greffe BPM acquise (Lot 7B) & dernières consolidations V3

{{figure: migrationV2VersV3 | Bilan livré du socle SSOT "2IAM" sur Forge (J2) et BPM mon-projet-de-vie (J1 · Lot 7B) via le Pivot Autonome :3430, et dernières finitions V3. :: Les 2 projets (209 séquences) sont déjà live dans "2IAM" et pilotés hors-jambe par :3430.}}

L’essentiel de la trajectoire initialement projetée est **déjà livré et prouvé** en V2.0 :

1. **Greffe Anneau 1 pur sur BPM `mon-projet-de-vie` — Acquis (`Lot 7B`)** : **`27` vues Angular** greffées (`105` attributs séquences, `0` ID long, Gel Jambe 1 re-scellé `1 381/1 381`), projet **`forecast-bpm`** actif dans `"2IAM"` avec **`115` séquences** (`1..115`, `Σ = 6 670`), **`18` écrans**, **`43` contrats CHUB documentés** sur `91` demandes BPM et **`124` sections** dans `2M_DOC_sections_ia` (`api/test/2iam-lot7b-bpm-greffe-bi-chub.test.mjs`).
2. **Pivot Autonome hors-jambe `:3430` — Acquis (`Option B`)** : `scripts/serveur-2iam.mjs` et `shared/moteurs-autonomes/adaptateur-2iam.mjs` servent **`8/13` `CHUB.2IAM.*`** sur `/api/moteurs/2iam`, pilotant BPM (`:3400 → :3430 → :3400 → :3410`) même Jambe 2 (`:3420`) éteinte (`api/test/2iam-pivot-autonome-option-b.test.mjs`, `/healthz 4/4`).
3. **Bascule permanente `protocole.iso_strict = true` en production — À activer** : prouvée en banc automatisé éphémère (`2iam-lot7b-bpm-greffe-bi-chub.test.mjs`), la politique reste à `false` par défaut dans la base locale `rjs_forecast` tant que la campagne live de certification ISO des captures BPM n’est pas exécutée.
4. **Consolidation V3 de `EP_FID_*` / `EP_IAM_*` — Cap V3** : les tables d’outillage transitoires de `"Operations"` (`EP_FID_*`, `EP_IAM_action_logs`) rejoindront `"2IAM"` en V3 sans toucher aux directives `[rjs2iam]`, aux `209` séquences ni aux `13` demandes `CHUB.2IAM.*`.
