---
titre: Annexe — Correspondances M_ ↔ F_ ↔ 2M_ & Artefacts Vérifiés
courant: Annexe · Correspondances M_ / F_ / 2M_
chapeau: Table de correspondance complète entre les trois moteurs autonomes de RJS Forecast (M_, F_ et 2M_ v2.0.0), suivie des fichiers sources et contrôles CI vérifiés du dépôt.
image: trois colonnes architecturales parfaitement symétriques M_, F_ et 2M_ v2.0.0
---
## Table complète de correspondance entre les trois moteurs de Forecast

| Axe architectural | Moteur du site (`M_`) — `RJSF-MR-01` | Moteur de Financement (`F_`) — `RJSF-MR-02` | Moteur `2IAM` (`2M_` `v2.0.0`) — `RJSF-J2-2M-01` |
| :--- | :--- | :--- | :--- |
| **Vocation** | Socle applicatif, cycles, versions, sécurité, droits | Calcul financier, plans, exercices, arbitrages | Protocole pur IA ↔ Machine : indirection `0..N`, Versant 1 3D, Versant 2 `100 % ISO` O(1) |
| **Version & Paquet** | Socle interne (`api/src/moteur/`) | `@rjs/moteur-financement` (`f_moteur/`) | **`@2iam/moteur`** (`2m_moteur/` · **`v2.0.0`** · `v2.0.0+8f16939ff3c5` · **73 fichiers** · **0 dép.**) |
| **Schéma PG 17 (SSOT)** | `public` (J1) & `"Program"` (J2) | `"Financement"` (isolé, 1 instance) | **`"2IAM"`** (SSOT unique, exact miroir de `"Financement"` ; `"Operations"."2M_*"` retiré) |
| **Volume de tables** | Noyau + applicatif hôte | Noyau + tables financières | **31 tables** (`19` noyau `2M1–2M5` dont `5` `2M_res_*` + `12` métier `2M6–2M10`) |
| **Préfixe noyau / modules** | `M_*` / `PRG_*`, `EP_<TRIG>_*` | `F_*` / extensions `F_EXT_*` | **`2M_*`** / **`2M_<TRIG>_*`** (ex. `2M_DOC_sections_ia`) · fichiers `2m_*` |
| **Couche JS publique** | `m_shell` (`api/src/moteur/`) | `f_shell` (`f_moteur/f_shell/`) | **`2m_shell`** (`2m_moteur/2m_shell/2m_shell.mjs`, JS `_2m_*` / `_2M_*`) |
| **Partie I (`1..5`)** | `M1`..`M5` (Registre, Stockage, Objets, Calculs, Services) | `F1`..`F5` (Registre, Stockage, Objets, Calculs, Services) | **`2M1`..`2M5`** (`registry`, `storage`, `objects`, `calculations`, `services` — **100 % paritaire**) |
| **Partie II (`6..10`)** | `M6`..`M10` (Orga, Utilisateurs, Rôles, Permissions, Cohérence) | `F6`..`F10` (Dimensions, Modèles, Valorisation, Arbitrages, Clôtures) | **`2M6`..`2M10`** (`mapping` 7 tb, `reconciliation` 0 tb, `cartographie` V1 4 tb, `protocole` V2 1 tb, `coherence` 0 tb) |
| **Pistons SQL (`j < k`)** | `M_EXT_{0-9}_*` | `F_EXT_{0-9}_*` (prises 0 + 1..6 + 7..9) | **`2M_EXT_{0-9}_*`** (**8 prises 0** + **10 pistons natifs 1..6** = **18**, dont **5** 2-RTT + `7..9`) |
| **Pistons JS à lettre** | `M_EXT_{C,G,H,T,L}_*` (5) | `F_EXT_{C,G,H,L,T}_*` (5) | **`2M_EXT_{C,G,H,L,T,P,R,E}_*`** (**8 familles fermées** `_2M_LETTERS`, `15` sockets, `40` leviers) |
| **Réglages natifs** | Paramètres `M_` | Réglages `F_` | **`reconciliation.auto_allouer`** (`true`) & **`protocole.iso_strict`** (`false`) |
| **Contrôleur statique CI** | `scripts/controle-moteur.mjs` | `f_moteur/f_control.mjs` | **`2m_moteur/2m_control.mjs`** (`8` familles de règles, `0` anomalie / 73 moteur + 1 332 hôte) |
| **Preuve d’extraction** | `npm run controle:moteur` | `f-moteur-autonome.test.mjs` (3 montages) | **`2m-moteur-l11-trois-montages.test.mjs`** (3 montages) + `2m-moteur-stress-10-scenarios.test.mjs` + `2iam-lot4-bi-chub-live.test.mjs` |

## Artefacts sources et contrôles vérifiés du dépôt (`v2.0.0`)

Chaque pièce décrite dans ce manuel est directement traçable sur ses fichiers réels dans le dépôt `RJS_Forecast_Socle` :

| Périmètre | Fichiers sources réels dans le dépôt | Contrôle / Preuve associée |
| :--- | :--- | :--- |
| **Boîte noire `@2iam/moteur`** | `2m_moteur/2m_shell/2m_shell.mjs`, `2m_moteur/shared/2m_manifest.mjs`, `2m_moteur/shared/2m_grammar.mjs`, `2m_moteur/api/2m_engine.mjs` | `73` fichiers moteur, `0` dépendance externe, `_2M_ENGINE_VERSION = '2.0.0'` (`v2.0.0+8f16939ff3c5`) |
| **Base SQL SSOT `"2IAM"`** | `2m_moteur/base-de-donnees/2m_{registry,storage,calculations,core,mapping,mapping_fonctions,cartographie,protocole}.sql` + `pistons/2M_EXT_*.sql` | `31` tables (`19` noyau + `12` métier), `19` types, `19` contrats `'GLOBAL' v0.1`, `18` pistons SQL, `2M_VIEW_integrite = 0` |
| **Installateur Forecast SSOT** | `base-de-donnees/installation/moteur-2iam.mjs` (miroir de `financement.mjs`) | `installerMoteur2iam`, `verifierMoteur2iam` (`"2IAM"` en prod, `"2IAM_<essai>"` en tests) |
| **Contrôle statique CI** | `2m_moteur/2m_control.mjs`, `scripts/controle-moteur-2iam.mjs` | `npm run controle:moteur2iam` : `73` moteur, `1 332` hôte, **`0` anomalie** |
| **Relais Forecast & Bi-CHUB** | `api/src/modules/exploitation/ops-2iam/pont-moteur-2iam.mjs`, `api/src/modules/exploitation/ops-2iam/index.mjs`, `api/src/modules/exploitation/ops-2iam/registre-json.mjs` | Import exclusif `2m_shell.mjs`, `13` demandes `CHUB.2IAM.*`, anti-boucle `422`, `94` IDs Forge (`Σ(seq) = 4 465`) |
| **Anneau 1 Front Angular** | `web/src/app/suite-cadre/rjs-2iam.directive.ts` | Directives `[rjs2iam]` & `[rjs2iamStatusFor]` (`PF-IF1-*`, `PF-J2A-*`) |
| **Preuves PG 17 & Stress** | `api/test/2m-moteur-l11-trois-montages.test.mjs`, `api/test/2m-moteur-stress-10-scenarios.test.mjs`, `api/test/2iam-lot4-bi-chub-live.test.mjs` | 3 montages verts, *hot path* `2M_EXT_4_surface_execution` = `1,79 ms` méd. / `2,93 ms` P95, Gel Jambe 1 intact (`1 381/1 381`) |
