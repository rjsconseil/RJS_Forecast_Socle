# Jambe 2 · Instance Autonome & Annuaire Signé d’Identités (`serveur-jambe2.mjs`)

> **Clé Pivot de l’élément** : `PF-J2I-0001` .. `PF-J2I-0003` (onglet Excel : `04a_J2_CHUB_Instance_SSO` dans `00_PILOTAGE-REVUE-PLATEFORME-FORECAST.xlsx`)  
> **Position dans l’architecture** : Jambe 2 · Plateforme d’Exploitation & Forge **indépendante de tout CHUB** (port `:3420` · `"Program"` + `"Operations"` · **0 lecture SQL sur les CHUB**, **Financement détaché**, `jambe2Detachee: true`, `prefixeJambe2: null`)  
> **Périmètre** : Lanceur autonome Jambe 2 (`filtrerModulesJambe2()` retirant `financement`/`budget`/`patrimoine`), résolution des comptes via **l’annuaire signé HMAC-SHA256** (`shared/exploitation/identity-directory.mjs` → `GET /internal/identity/v1/<userId>`, tolérance totale à l’arrêt d’un ou de tous les CHUB, `<chubId>:<email>`, `keepRoles`, coalescing anti-concurrence sur premier accès) et contexte HTTP 2IAM (`executerDansContexteHttp2iam`, **13/13** demandes `CHUB.2IAM.*` servies directement par le Pivot Autonome 2IAM `:3430`, PR `#358` & `#360`).  
> **Inventaire** : **2 fichiers** (`scripts/serveur-jambe2.mjs`, `shared/exploitation/identity-directory.mjs`) · **3 objets & fonctions historiques `PF-J2I-*`** + module annuaire signé.

---

## 1. En-tête — Fichiers de rattachement (Code & SQL)

| Fichier (code ou SQL) | Type | Portée | Statut Gel J1 | Objets / Fonctions | Rôle résumé |
| :--- | :--- | :--- | :--- | ---: | :--- |
| `scripts/serveur-jambe2.mjs` | MJS | Spécifique Jambe 2 | Ouvert | 3 | Lanceur dédié à la Jambe 2 (`"Program"` + `"Operations"`, **indépendante de tout CHUB** via `createIdentityDirectory` / `httpIdentitySource`, **sans Moteur de Financement** via `filtrerModulesJambe2()`, coalescing sur premier accès SSO concurrent, contexte HTTP 2IAM `executerDansContexteHttp2iam` ; repli `sqlIdentitySource` uniquement si `schemaJambe1` est explicitement fourni en test ou sans `SOCLE_AUTH_SECRET`). |
| `shared/exploitation/identity-directory.mjs` | MJS | Annuaire Signé (PR `#360`) | Ouvert | — | Seul lien entre la Jambe 2 et les CHUB : `createIdentityResponder` (côté CHUB, route `/internal/identity/v1/<userId>`), `createIdentityDirectory`, `httpIdentitySource`, `signIdentityQuery` / `verifyIdentityQuery` (HMAC-SHA256 `rjs-identity-directory-v1`, fenêtre 60 s, zéro secret transmis). |

---

## 2. Références vers la Documentation Officielle & de Travail (lien par Clé Pivot)

| Document lié | Statut | Plage de Clés Pivots (`.md` ↔ `.xlsx`) | Lignes reliées | Citations exactes (doc) | Fichier PDF |
| :--- | :--- | :--- | ---: | ---: | :--- |
| **OUT-PRG-01** — Spécification Pilotage Programme, Gouvernance & Portail | Officiel · Opérationnel | `PF-J2I-0001` .. `PF-J2I-0003` | 3 | 3 | `docs/Documentation_Officielle/03_Operationnel/2_Outils_Exploitation/0_Pilotage_Programme/OUT-PRG-01_Specification-Pilotage-Programme-Gouvernance-et-Portail_v2.0.pdf` |
| **RJSF-J2-2M-04** — Raccordement Forecast, 13 Demandes CHUB.2IAM.* & Recette | Intermédiaire v0.3 (04_Exploitation) | `PF-J2I-0001` .. `PF-J2I-0003` | 3 | 3 | `docs/Documentation_Officielle/04_Forecast_Exploitation_v0.1/1_Technologie_2IAM/2_Specifications_2IAM/RJSF-J2-2M-04_2IAM_Integration-Forecast-CHUB-et-Forge_v0.3.pdf` |
| **2IAM-FC-01** — 2IAM Forecast — Implémentation Plateforme & Forge | Travail (98_Travail) | `PF-J2I-0001` .. `PF-J2I-0003` | 3 | 3 | `docs/Documentation_Officielle/98_Travail/2IAM/2IAM-FC-01_2IAM-Forecast_Implementation-Plateforme-et-Forge_v0.2.pdf` |
| **RJSF-DEV-02** — Forge Forecast — Spécification Interface V1 & Console CHUB | Travail (98_Travail) | `PF-J2I-0001` .. `PF-J2I-0003` | 3 | 3 | `docs/Documentation_Officielle/98_Travail/Forge_Forecast/RJSF-DEV-02_Forge-Forecast_Specification-Interface-V1-et-Parcours-2IAM_v0.1.pdf` |
| **RJSF-DA-00** — Vision & Architecture d’Ensemble (Bi-Jambe V2.0) | Officiel · Architecture (Chapeau) | `PF-J2I-0001` .. `PF-J2I-0003` | 3 | 3 | `docs/Documentation_Officielle/02_Architecture/RJSF-DA-00_Plateforme-Forecast-Globale_Vision-et-Architecture-Ensemble.pdf` |
| **RJSF-DA-02** — Dossier d’Architecture — Forecast d’Exploitation (Jambe 2) | Officiel · Architecture | `PF-J2I-0001` .. `PF-J2I-0003` | 3 | 3 | `docs/Documentation_Officielle/02_Architecture/3_Plateforme_Forecast_Exploitation/RJSF-DA-02_Plateforme-Forecast-Exploitation_Dossier-architecture.pdf` |
| **RJSF-DE-02** — Jambe 2 Autonome — Architecture & Raccrochage Bi-CHUB | Officiel · Architecture | `PF-J2I-0001` .. `PF-J2I-0003` | 3 | 3 | `docs/Documentation_Officielle/02_Architecture/3_Plateforme_Forecast_Exploitation/RJSF-DE-02_Jambe-2-Autonome_Architecture-et-Raccrochage.pdf` |

---

## 3. Catalogue organisé de haut en bas (Colonne 1 = Clé Pivot identique au `.xlsx`)

### 3.1 Cycle de Vie de l’Instance Jambe 2 Autonome (port 3420) (1)

| Clé Pivot | Nom de l’objet / fonction | Nature | Portée & Réutilisation | Fichier code / SQL | Signature / Rôle |
| :--- | :--- | :--- | :--- | :--- | :--- |
| `PF-J2I-0001` | `demarrerServeurJambe2` | Fonction async exportée | Spécifique Jambe 2 | `scripts/serveur-jambe2.mjs` | `({…})` — Crée et démarre l'instance HTTP Jambe 2 (`:3420`, réutilisable en CLI comme en tests PG 17) : filtre les modules via `filtrerModulesJambe2(SOCLE_MODULES_JAMBE2_AUTONOME)` (excluant `financement`, `budget`, `patrimoine`), raccorde `createIdentityDirectory` sur les CHUB actifs (indépendance totale vis-à-vis de tout CHUB), configure `socle.config.moteur2iam` vers le Pivot Autonome 2IAM `:3430` (**13/13 demandes `CHUB.2IAM.*`**), et enveloppe chaque requête dans `executerDansContexteHttp2iam()` (`x-rjs-2iam-hop`, `pool2iam`, `fermerPontsLive2iam`). |

### 3.2 Projection SSO via Annuaire Signé (zéro lecture SQL CHUB · PR `#360`) (2)

| Clé Pivot | Nom de l’objet / fonction | Nature | Portée & Réutilisation | Fichier code / SQL | Signature / Rôle |
| :--- | :--- | :--- | :--- | :--- | :--- |
| `PF-J2I-0002` | `cookieOf` | Fonction interne | Spécifique Jambe 2 | `scripts/serveur-jambe2.mjs` | `(header, name)` |
| `PF-J2I-0003` | `creerProjecteurSso` | Fonction interne | Spécifique Jambe 2 | `scripts/serveur-jambe2.mjs` | `({ socle, directory, schemaJambe1, ttlMs = 30000 })` — Projette paresseusement (avec coalescing anti-concurrence sur premier accès) les comptes vers `"Program"` via l’annuaire signé `identity-directory.mjs` (zéro secret, `<chubId>:<email>`, `keepRoles`, poursuite du service si un ou tous les CHUB sont arrêtés). |
