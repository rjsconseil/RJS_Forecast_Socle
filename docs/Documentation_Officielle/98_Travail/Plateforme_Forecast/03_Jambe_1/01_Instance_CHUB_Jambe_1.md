# Jambe 1 · Instances CHUB Parallèles (`serveur-jambe1.mjs` & `serveur-chub.mjs`)

> **Clé Pivot de l’élément** : `PF-J1I-0001` .. `PF-J1I-0001` (onglet Excel : `03a_J1_CHUB_Instance` dans `00_PILOTAGE-REVUE-PLATEFORME-FORECAST.xlsx`)  
> **Position dans l’architecture** : Piles CHUB Parallèles · CHUB principal (`:3410`, schéma `public` + `"Financement"`) et 0..N CHUB supplémentaires (`chubs[]`, schémas `chub_<id>` + `"Financement_chub_<id>"`)  
> **Périmètre** : Lanceur du CHUB principal (`serveur-jambe1.mjs`, délégant à `serveur-chub.mjs` depuis la PR `#360`), lanceur générique de tout CHUB parallèle (`serveur-chub.mjs --chub=<id> --replica=<n>`), filtrage du lot d’applications `N3` (`scripts/chub-modules.mjs`), installateur idempotent (`base-de-donnees/scripts/chubs.mjs`) et répondeur d’identités signé (`GET /internal/identity/v1/<userId>`) pour la Jambe 2.  
> **Inventaire** : **4 fichiers** (`scripts/serveur-jambe1.mjs`, `scripts/serveur-chub.mjs`, `scripts/chub-modules.mjs`, `base-de-donnees/scripts/chubs.mjs` — PR `#360`).

---

## 1. En-tête — Fichiers de rattachement (Code & SQL)

| Fichier (code ou SQL) | Type | Portée | Statut Gel J1 | Objets / Fonctions | Rôle résumé |
| :--- | :--- | :--- | :--- | ---: | :--- |
| `scripts/serveur-jambe1.mjs` | MJS | CHUB principal (`jambe1`) | Ouvert | 1 | Lanceur du CHUB principal (`:3410`, `public` + `"Financement"`, `modeLivraison: "demo" \| "nue"`), désormais façade mince sur `scripts/serveur-chub.mjs` exposant le répondeur signé d'identités `GET /internal/identity/v1/<userId>`. |
| `scripts/serveur-chub.mjs` | MJS | Multi-CHUB (PR `#360`) | Ouvert | — | Lanceur générique d'une pile CHUB complète (`demarrerServeurChub`) : monte son schéma `M_` (`public` ou `chub_<id>`), sa copie `Financement_<schema>`, son lot filtré d'apps `N3` et son répondeur signé `createIdentityResponder`. |
| `scripts/chub-modules.mjs` | MJS | Multi-CHUB (PR `#360`) | Ouvert | — | Filtre `SOCLE_MODULES` par CHUB (`modulesForChub`) selon `applications[]` et `delivery: 'demo' \| 'nue'` (et déduit `chubApplications`). |
| `base-de-donnees/scripts/chubs.mjs` | MJS | Multi-CHUB (PR `#360`) | Ouvert | — | Installateur et contrôleur idempotent (`npm run base:installer:chub`) des schémas `chub_<id>` et de leurs copies dédiées `Financement_<schema>` (ne réécrit jamais un CHUB déjà installé). |

---

## 2. Références vers la Documentation Officielle & de Travail (lien par Clé Pivot)

| Document lié | Statut | Plage de Clés Pivots (`.md` ↔ `.xlsx`) | Lignes reliées | Citations exactes (doc) | Fichier PDF |
| :--- | :--- | :--- | ---: | ---: | :--- |
| **RJSF-DA-00** — Vision & Architecture d’Ensemble (Bi-Jambe V2.0) | Officiel · Architecture (Chapeau) | `PF-J1I-0001` .. `PF-J1I-0001` | 1 | 1 | `docs/Documentation_Officielle/02_Architecture/RJSF-DA-00_Plateforme-Forecast-Globale_Vision-et-Architecture-Ensemble.pdf` |
| **RJSF-J2-2M-04** — Raccordement Forecast, 13 Demandes CHUB.2IAM.* & Recette | Intermédiaire v0.3 (04_Exploitation) | `PF-J1I-0001` .. `PF-J1I-0001` | 1 | 1 | `docs/Documentation_Officielle/04_Forecast_Exploitation_v0.1/1_Technologie_2IAM/2_Specifications_2IAM/RJSF-J2-2M-04_2IAM_Integration-Forecast-CHUB-et-Forge_v0.3.pdf` |
| **2IAM-FC-01** — 2IAM Forecast — Implémentation Plateforme & Forge | Travail (98_Travail) | `PF-J1I-0001` .. `PF-J1I-0001` | 1 | 1 | `docs/Documentation_Officielle/98_Travail/2IAM/2IAM-FC-01_2IAM-Forecast_Implementation-Plateforme-et-Forge_v0.2.pdf` |
| **RJSF-DEV-01** — Forge Forecast N3 — Spécification Back, Bassin N2 & 2IAM | Travail (98_Travail) | `PF-J1I-0001` .. `PF-J1I-0001` | 1 | 1 | `docs/Documentation_Officielle/98_Travail/Forge_Forecast/RJSF-DEV-01_Forge-Forecast-N3_Specification-Back-Bassin-N2-et-2IAM_v0.1.pdf` |
| **RJSF-DEV-02** — Forge Forecast — Spécification Interface V1 & Console CHUB | Travail (98_Travail) | `PF-J1I-0001` .. `PF-J1I-0001` | 1 | 1 | `docs/Documentation_Officielle/98_Travail/Forge_Forecast/RJSF-DEV-02_Forge-Forecast_Specification-Interface-V1-et-Parcours-2IAM_v0.1.pdf` |
| **RJSF-DA-01** — Dossier d’Architecture — Plateforme Forecast (Jambe 1) | Officiel · Architecture (Gelé) | `PF-J1I-0001` .. `PF-J1I-0001` | 1 | 1 | `docs/Documentation_Officielle/02_Architecture/2_Plateforme_Forecast/RJSF-DA-01_Plateforme-Forecast_Dossier-architecture.pdf` |
| **RJSF-DE-02** — Jambe 2 Autonome — Architecture & Raccrochage Bi-CHUB | Officiel · Architecture | `PF-J1I-0001` .. `PF-J1I-0001` | 1 | 1 | `docs/Documentation_Officielle/02_Architecture/3_Plateforme_Forecast_Exploitation/RJSF-DE-02_Jambe-2-Autonome_Architecture-et-Raccrochage.pdf` |

---

## 3. Catalogue organisé de haut en bas (Colonne 1 = Clé Pivot identique au `.xlsx`)

### 3.1 Cycle de Vie de l’Instance CHUB #1 (Mode Démo / Mode Livraison Nue) (1)

| Clé Pivot | Nom de l’objet / fonction | Nature | Portée & Réutilisation | Fichier code / SQL | Signature / Rôle |
| :--- | :--- | :--- | :--- | :--- | :--- |
| `PF-J1I-0001` | `demarrerServeurJambe1` | Fonction async exportée | Spécifique Jambe 1 | `scripts/serveur-jambe1.mjs` | ({…) — Crée et démarre l'instance HTTP CHUB #1 (réutilisable en CLI comme en tests PG 17). |
