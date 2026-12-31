# CHUB · Façade Multi-CHUB, Dispatcheur & Topologie Déclarative JSON

> **Clé Pivot de l’élément** : `PF-CHF-0001` .. `PF-CHF-0037` (onglet Excel : `02a_CHUB_Facade_Topo` dans `00_PILOTAGE-REVUE-PLATEFORME-FORECAST.xlsx`)  
> **Position dans l’architecture** : Goulet CHUB · Façade d’aiguillage **Multi-CHUB** (`:3400` / `:4300` → CHUB principal `:3410` + 0..N CHUB parallèles `chubs[]` avec réplicas sticky FNV-1a, Jambe 2 indépendante `:3420`, Pivot Autonome 2IAM `:3430`, Pivot Autonome Financement `:3440` + 1 par CHUB optionnel)  
> **Périmètre** : Point d’entrée unique résolvant d’abord le CHUB ciblé (`/api/c/<id>/…`, `x-rjs-chub`, cookie `rjs_chub` via `/api/c/<id>/enter`, sinon principal, avec sessions isolées `rjs_session_<id>`), puis routant HTTP & SSE vers le CHUB ciblé, la Jambe 2 indépendante (`:3420`), le Pivot Autonome 2IAM (`:3430`, **13/13** `CHUB.2IAM.*`) ou le Pivot Autonome Financement du CHUB (`:3440` ou `financing.servicePort`), selon `api/data/plateforme-topologie.json` (`rjs-plateforme-topologie-v2`, **5 schémas PG 17 socles + 2 par CHUB**, PR `#358` & `#360`, guide [`MULTI-CHUB.md`](../../../../socle/MULTI-CHUB.md)).  
> **Inventaire** : **9 fichiers Façade/Topologie** (`+shared/exploitation/chubs.mjs`, `+shared/exploitation/identity-directory.mjs`) + **6 fichiers Pivots Moteurs Autonomes** (`shared/moteurs-autonomes/*` + `scripts/serveur-{2iam,financement}.mjs`) + **3 fichiers Multi-CHUB** (`scripts/serveur-chub.mjs`, `scripts/chub-modules.mjs`, `base-de-donnees/scripts/chubs.mjs`).

---

## 1. En-tête — Fichiers de rattachement (Code & SQL)

| Fichier (code ou SQL) | Type | Portée | Statut Gel J1 | Objets / Fonctions | Rôle résumé |
| :--- | :--- | :--- | :--- | ---: | :--- |
| `shared/exploitation/topologie-plateforme.mjs` | MJS | Partagé Multi-CHUB | Ouvert | 20 | Topologie déclarative Plateforme RJS Forecast V2.0 (mode nominal `bi-jambe` actif : CHUB principal `:3410` + `chubs[]` parallèles + Jambe 2 `:3420` + 2 pivots autonomes hors-jambe `:3430` 2IAM [13/13 `CHUB.2IAM.*`] & `:3440` Financement Option 3A ; `financement.jambe2Detachee: true`, `prefixeJambe2: null`). |
| `shared/exploitation/chubs.mjs` | MJS | Partagé Multi-CHUB (PR `#360`) | Ouvert | — | Normalisation, validation et résolution Multi-CHUB : `normalizeChubs`, `validateChubs`, `publicChubs`, `resolveChub`, `stripChubPrefix`, `chubSessionCookieName`, `chubReplicaUrls`, `chubFinancingSchema`, `defaultActiveChub`. |
| `shared/exploitation/identity-directory.mjs` | MJS | Annuaire Signé (PR `#360`) | Ouvert | — | Contrat HMAC-SHA256 unique reliant la Jambe 2 aux CHUB (`GET /internal/identity/v1/<userId>`, clé dérivée `rjs-identity-directory-v1`, fenêtre 60 s, `createIdentityResponder`, `createIdentityDirectory`, `httpIdentitySource`, `sqlIdentitySource`). |
| `scripts/app.mjs` | MJS | Partagé Multi-CHUB | Ouvert | 2 | Poste de travail d'une application autonome : le site complet, sur une base d'essai PostgreSQL jetable (SOCLE_PG_URL_ESSAIS, voir base-de-donnees/moteur/m_base_essai.mjs). |
| `scripts/dispatcheur-bi-chub.mjs` | MJS | Partagé Multi-CHUB | Ouvert | 6 | Dispatcheur Multi-CHUB (`:3400` / embarqué dans `:4300`) : portes `/api/c/<id>/enter`, cookie `rjs_chub`, réécriture sessions `rjs_session_<id>`, réplicas sticky FNV-1a par CHUB, 13/13 `CHUB.2IAM.*` → `:3430`, Financement par CHUB, `/healthz` avec `chubs` et `replicas[]`, `/api/topologie`. |
| `scripts/exploitation/demarrer-site.mjs` | MJS | Partagé Multi-CHUB | Ouvert | 2 | OUVERTURE DU SITE À L'OUVERTURE DE SESSION (Mac) : attend que PostgreSQL réponde, puis lance le site de production. Ne fait rien si le site est déjà ouvert. |
| `scripts/site-server.mjs` | MJS | Partagé Multi-CHUB | Ouvert | 6 | Serveur de production `:4300` (SPA Angular + CSP à nonce + compression br/gzip + proxy Multi-CHUB intégré, y compris `/api/c/<id>/enter`). |
| `scripts/start.mjs` | MJS | Partagé Multi-CHUB | Ouvert | 3 | `npm start` : démarre la Plateforme RJS Forecast V2.0 selon `api/data/plateforme-topologie.json` (CHUB principal, tous les CHUB de `chubs[]`, leurs réplicas et leurs services Financement en processus indépendants `{ independant: true }`, Jambe 2 `:3420`, 2IAM `:3430`, Façade `:3400` / Site `:4300`). |
| `scripts/verifier-topologie.mjs` | MJS | Partagé Multi-CHUB | Ouvert | 1 | Vérificateur CLI de la topologie déclarative V2.0 (`api/data/plateforme-topologie.json`, y compris `chubs[]`, collisions de ports/schémas et apps connues). Usage : `npm run topologie:verifier`. |
| `shared/moteurs-autonomes/contrat-pivot.mjs` | MJS | Pivot Autonome Hors-Jambe | Ouvert | — | Contrat pivot commun des moteurs autonomes hors-jambe (2IAM `:3430` & Financement `:3440`, zéro dépendance aux jambes). |
| `shared/moteurs-autonomes/pivot-serveur-http.mjs` | MJS | Pivot Autonome Hors-Jambe | Ouvert | — | Serveur HTTP CHUB canonique (`demarrerServiceMoteurAutonome`) exposant `POST /api/chub/demande` et `/api/health` avec SSO HMAC pour `:3430` et `:3440` (et `financing.servicePort` par CHUB). |
| `shared/moteurs-autonomes/adaptateur-2iam.mjs` | MJS | Pivot Autonome 2IAM (`:3430`) | Ouvert | — | Adaptateur CHUB du Moteur Autonome 2IAM v2.0.0 (schéma PG 17 `"2IAM"`, **13/13 demandes `CHUB.2IAM.*`** unifiées, BPM 115 + Forge 94 = 209 séq., cache surface RAM + `statsJournal` 30 s). |
| `shared/moteurs-autonomes/adaptateur-financement.mjs` | MJS | Pivot Autonome Financement (`:3440`) | Ouvert | — | Adaptateur CHUB du Moteur Autonome Financement Option 3A (schéma PG 17 `"Financement"` ou `"Financement_<schema>"`, 6 demandes `CHUB.MOTEUR_FINANCEMENT.*`, hermétique `0` dép. SQL externe). |
| `scripts/serveur-2iam.mjs` | MJS | Pivot Autonome 2IAM (`:3430`) | Ouvert | — | Lanceur autonome `npm run api:2iam` sur `127.0.0.1:3430` (`moteur-2iam`, Option B hors-jambe). |
| `scripts/serveur-financement.mjs` | MJS | Pivot Autonome Financement (`:3440`) | Ouvert | — | Lanceur autonome `npm run api:financement` sur `127.0.0.1:3440` ou `financing.servicePort` d’un CHUB supplémentaire (`moteur-financement-<id>`, Option 3A hors-jambe). |

---

## 2. Références vers la Documentation Officielle & de Travail (lien par Clé Pivot)

| Document lié | Statut | Plage de Clés Pivots (`.md` ↔ `.xlsx`) | Lignes reliées | Citations exactes (doc) | Fichier PDF |
| :--- | :--- | :--- | ---: | ---: | :--- |
| **RJSF-DA-00** — Vision & Architecture d’Ensemble (Bi-Jambe V2.0) | Officiel · Architecture (Chapeau) | `PF-CHF-0001` .. `PF-CHF-0037` | 37 | 35 | `docs/Documentation_Officielle/02_Architecture/RJSF-DA-00_Plateforme-Forecast-Globale_Vision-et-Architecture-Ensemble.pdf` |
| **RJSF-DE-02** — Jambe 2 Autonome — Architecture & Raccrochage Bi-CHUB | Officiel · Architecture | `PF-CHF-0001` .. `PF-CHF-0037` | 37 | 35 | `docs/Documentation_Officielle/02_Architecture/3_Plateforme_Forecast_Exploitation/RJSF-DE-02_Jambe-2-Autonome_Architecture-et-Raccrochage.pdf` |
| **RJSF-DEV-02** — Forge Forecast — Spécification Interface V1 & Console CHUB | Travail (98_Travail) | `PF-CHF-0001` .. `PF-CHF-0037` | 37 | 35 | `docs/Documentation_Officielle/98_Travail/Forge_Forecast/RJSF-DEV-02_Forge-Forecast_Specification-Interface-V1-et-Parcours-2IAM_v0.1.pdf` |
| **RJSF-ME-01** — Méthodes d’Installation Forecast | Officiel · Opérationnel | `PF-CHF-0001` .. `PF-CHF-0037` | 37 | 35 | `docs/Documentation_Officielle/03_Operationnel/1_Manuels_Exploitation/RJSF-ME-01_Methodes-installation-Forecast.pdf` |
| **2IAM-FC-01** — 2IAM Forecast — Implémentation Plateforme & Forge | Travail (98_Travail) | `PF-CHF-0001` .. `PF-CHF-0017` | 17 | 17 | `docs/Documentation_Officielle/98_Travail/2IAM/2IAM-FC-01_2IAM-Forecast_Implementation-Plateforme-et-Forge_v0.2.pdf` |
| **RJSF-ME-02** — Manuel d’Exploitation et MCO | Officiel · Opérationnel | `PF-CHF-0025` .. `PF-CHF-0036` | 8 | 8 | `docs/Documentation_Officielle/03_Operationnel/1_Manuels_Exploitation/RJSF-ME-02_Manuel-exploitation-et-MCO.pdf` |
| **RJSF-J2-2M-04** — Raccordement Forecast, 13 Demandes CHUB.2IAM.* & Recette | Intermédiaire v0.3 (04_Exploitation) | `PF-CHF-0019` .. `PF-CHF-0024` | 6 | 6 | `docs/Documentation_Officielle/04_Forecast_Exploitation_v0.1/1_Technologie_2IAM/2_Specifications_2IAM/RJSF-J2-2M-04_2IAM_Integration-Forecast-CHUB-et-Forge_v0.3.pdf` |
| **RJSF-MD-01** — Guide Pratique Développement & Paramétrage | Officiel · Architecture (Gelé) | `PF-CHF-0025` .. `PF-CHF-0030` | 6 | 6 | `docs/Documentation_Officielle/02_Architecture/1_Socle_et_Moteurs/RJSF-MD-01_Developpement-et-parametrage_Guide-pratique.pdf` |
| **RJSF-DA-01** — Dossier d’Architecture — Plateforme Forecast (Jambe 1) | Officiel · Architecture (Gelé) | `PF-CHF-0025` .. `PF-CHF-0030` | 6 | 6 | `docs/Documentation_Officielle/02_Architecture/2_Plateforme_Forecast/RJSF-DA-01_Plateforme-Forecast_Dossier-architecture.pdf` |
| **RJSF-ME-03** — Gestion des Performances & Dimensionnement | Officiel · Opérationnel | `PF-CHF-0025` .. `PF-CHF-0030` | 6 | 6 | `docs/Documentation_Officielle/03_Operationnel/1_Manuels_Exploitation/RJSF-ME-03_Gestion-performances-et-Dimensionnement.pdf` |
| **RJSF-PE-01** — Installation Automatisée et Projets | Officiel · Opérationnel | `PF-CHF-0025` .. `PF-CHF-0030` | 6 | 6 | `docs/Documentation_Officielle/03_Operationnel/1_Manuels_Exploitation/RJSF-PE-01_Installation-automatisee-et-Projets.pdf` |
| **RJSF-PE-02** — Monitoring, Métriques & Projets Observabilité | Officiel · Opérationnel | `PF-CHF-0025` .. `PF-CHF-0030` | 6 | 6 | `docs/Documentation_Officielle/03_Operationnel/1_Manuels_Exploitation/RJSF-PE-02_Monitoring-Metriques-et-Projets-Observabilite.pdf` |
| **RJSF-DEV-01** — Forge Forecast N3 — Spécification Back, Bassin N2 & 2IAM | Travail (98_Travail) | `PF-CHF-0035` .. `PF-CHF-0037` | 3 | 3 | `docs/Documentation_Officielle/98_Travail/Forge_Forecast/RJSF-DEV-01_Forge-Forecast-N3_Specification-Back-Bassin-N2-et-2IAM_v0.1.pdf` |

---

## 3. Catalogue organisé de haut en bas (Colonne 1 = Clé Pivot identique au `.xlsx`)

### 3.1 Topologie Déclarative JSON, Validation Multi-Instances & Règles de Routage 4/4 (21)

| Clé Pivot | Nom de l’objet / fonction | Nature | Portée & Réutilisation | Fichier code / SQL | Signature / Rôle |
| :--- | :--- | :--- | :--- | :--- | :--- |
| `PF-CHF-0001` | `CAPACITES_CELLULES_CHUB` | Constante / Contrat exporté | Partagé Bi-CHUB | `shared/exploitation/topologie-plateforme.mjs` | `Object.freeze([1000, 10000, 100000])` |
| `PF-CHF-0002` | `CHEMIN_TOPOLOGIE_DEFAUT` | Constante / Contrat exporté | Partagé Bi-CHUB | `shared/exploitation/topologie-plateforme.mjs` | `resolve(RACINE_DEPOT, 'api/data/plateforme-topologie.json')` |
| `PF-CHF-0003` | `CHEMIN_TOPOLOGIE_EXEMPLE` | Constante / Contrat exporté | Partagé Bi-CHUB | `shared/exploitation/topologie-plateforme.mjs` | `resolve(RACINE_DEPOT, 'api/data/plateforme-topologie.exemple.json')` |
| `PF-CHF-0004` | `MODES_LIVRAISON_JAMBE1` | Constante / Contrat exporté | Partagé Bi-CHUB | `shared/exploitation/topologie-plateforme.mjs` | `Object.freeze(['demo', 'nue'])` |
| `PF-CHF-0005` | `MODES_TOPOLOGIE` | Constante / Contrat exporté | Partagé Bi-CHUB | `shared/exploitation/topologie-plateforme.mjs` | `Object.freeze(['bi-jambe', 'jambe2-seule', 'jambe1-seule', 'federe'])` |
| `PF-CHF-0006` | `PREFIXES_CHUB_JAMBE2_DEFAUT` | Constante / Contrat exporté | Partagé Bi-CHUB | `shared/exploitation/topologie-plateforme.mjs` | 8 préfixes Jambe 2 (`CHUB.{OPS,PRG,EXP,MNT,MCO,SUP,DEV,2IAM}.*`) |
| `PF-CHF-0007` | `RACINE_DEPOT` | Constante / Contrat exporté | Partagé Bi-CHUB | `shared/exploitation/topologie-plateforme.mjs` | `resolve(ICI, '../..')` |
| `PF-CHF-0008` | `ROUTES_JAMBE2_DEFAUT` | Constante / Contrat exporté | Partagé Bi-CHUB | `shared/exploitation/topologie-plateforme.mjs` | 4 préfixes routes Jambe 2 (`/api/programme`, `/api/exp`, `/api/ops`, `/api/forge`) |
| `PF-CHF-0009` | `SCHEMA_TOPOLOGIE` | Constante / Contrat exporté | Partagé Bi-CHUB | `shared/exploitation/topologie-plateforme.mjs` | `'rjs-plateforme-topologie-v2'` |
| `PF-CHF-0010` | `STRATEGIES_CELLULES_CHUB` | Constante / Contrat exporté | Partagé Bi-CHUB | `shared/exploitation/topologie-plateforme.mjs` | `Object.freeze(['chaude', 'tiede', 'reveil_demande'])` |
| `PF-CHF-0011` | `TOPOLOGIE_DEFAUT` | Constante / Contrat exporté | Partagé Bi-CHUB | `shared/exploitation/topologie-plateforme.mjs` | Mode nominal `bi-jambe` actif (`jambe1: :3410`, `jambe2: :3420`), `financement: { rattachement: 'jambe1', partage: false, symetrique: false, jambe2Detachee: true, cibleAutonome: true, prefixeJambe2: null }` et bloc `moteursAutonomes` (`2iam: :3430`, `financement: :3440`). |
| `PF-CHF-0012` | `VERSION_PLATEFORME` | Constante / Contrat exporté | Partagé Bi-CHUB | `shared/exploitation/topologie-plateforme.mjs` | `'2.0.0'` |
| `PF-CHF-0012b` | `DEMANDES_MOTEUR_2IAM_AUTONOME_DEFAUT` | Constante / Contrat exporté | Partagé Multi-CHUB | `shared/exploitation/topologie-plateforme.mjs` | **13/13 demandes `CHUB.2IAM.*`** routées en priorité vers le Pivot Autonome 2IAM (`:3430`, PR `#358`). |
| `PF-CHF-0012c` | `DEMANDES_MOTEUR_FINANCEMENT_AUTONOME_DEFAUT` | Constante / Contrat exporté | Partagé Multi-CHUB | `shared/exploitation/topologie-plateforme.mjs` | 6 demandes `CHUB.MOTEUR_FINANCEMENT.*` routées vers le Pivot Autonome Financement du CHUB ciblé (`:3440` ou `financing.servicePort`). |
| `PF-CHF-0012d` | `MOTEURS_AUTONOMES_DEFAUT` | Constante / Contrat exporté | Partagé Multi-CHUB | `shared/exploitation/topologie-plateforme.mjs` | Déclaration par défaut des 2 pivots autonomes hors-jambe (`2iam` sur `:3430` schéma `"2IAM"`, `financement` sur `:3440` schéma `"Financement"`). |
| `PF-CHF-0013` | `chargerTopologie` | Fonction exportée | Partagé Multi-CHUB | `shared/exploitation/topologie-plateforme.mjs` | `({ chemin = null, env = process.env } = {})` — Charge et valide `plateforme-topologie.json` (incluant `chubs[]` via `normalizeChubs`) avec surcharges optionnelles via variables d'environnement. |
| `PF-CHF-0014` | `resoudreJambeRequete` | Fonction exportée | Partagé Multi-CHUB | `shared/exploitation/topologie-plateforme.mjs` | `({ url = '/', headers = {}, demande = null, topologie })` — Résout en priorité 0 les moteurs autonomes (`/api/m/<id>/*`, `x-rjs-moteur`, 13/13 `CHUB.2IAM.*`, 6 `CHUB.MOTEUR_FINANCEMENT.*`, `/api/moteurs/{2iam,financement}` → `cibleType: 'moteur'`), puis `jambe1` ou `jambe2` (`cibleType: 'jambe'`), combiné avec `resolveChub` dans le dispatcheur Multi-CHUB. |
| `PF-CHF-0015` | `topologiePublique` | Fonction exportée | Partagé Bi-CHUB | `shared/exploitation/topologie-plateforme.mjs` | `(topo)` — Vue publique (zéro secret, zéro chemin disque privé) exposée par `GET /api/topologie` (4 upstreams, `financement.jambe2Detachee: true`). |
| `PF-CHF-0016` | `validerTopologie` | Fonction exportée | Partagé Bi-CHUB | `shared/exploitation/topologie-plateforme.mjs` | `(brut = {})` — Valide et normalise un objet de topologie (retourne `{ ok, erreurs, topologie }`). |
| `PF-CHF-0017` | `normaliserUrl` | Fonction interne | Partagé Bi-CHUB | `shared/exploitation/topologie-plateforme.mjs` | `(urlStr, host, port)` |
| `PF-CHF-0018` | `verifier-topologie.mjs` | Script / Enregistrement autonome | Partagé Bi-CHUB | `scripts/verifier-topologie.mjs` | Vérificateur CLI de la topologie déclarative V2.0 (`api/data/plateforme-topologie.json`). Usage : `npm run topologie:verifier`. |

### 3.2 Dispatcheur Bi-CHUB (Aiguillage HTTP 4/4, SSE Multiplexé, `/healthz`) (6)

| Clé Pivot | Nom de l’objet / fonction | Nature | Portée & Réutilisation | Fichier code / SQL | Signature / Rôle |
| :--- | :--- | :--- | :--- | :--- | :--- |
| `PF-CHF-0019` | `demarrerDispatcheurBiChub` | Fonction async exportée | Partagé Bi-CHUB | `scripts/dispatcheur-bi-chub.mjs` | `({…})` — Démarre un serveur HTTP dispatcheur Bi-CHUB autonome (`:3400`) aiguillant vers les 4 upstreams (`:3410`, `:3420`, `:3430`, `:3440`). |
| `PF-CHF-0020` | `createBiChubRouter` | Fonction exportée | Partagé Bi-CHUB | `scripts/dispatcheur-bi-chub.mjs` | `(topologie, { proxyTimeoutMs })` — Construit le routeur Bi-CHUB 4 cibles (expose `ciblesMoteurs` en plus de Jambe 1 et Jambe 2) injectable dans `site-server.mjs`. |
| `PF-CHF-0021` | `extraireDemandeJson` | Fonction interne | Partagé Bi-CHUB | `scripts/dispatcheur-bi-chub.mjs` | `(buf)` |
| `PF-CHF-0022` | `lireCorps` | Fonction interne | Partagé Bi-CHUB | `scripts/dispatcheur-bi-chub.mjs` | `(req, maxBytes = 2 * 1024 * 1024)` — Lit le corps d'une requête JSON afin d'extraire la clé `"demande"` sans altérer le payload transmis. |
| `PF-CHF-0023` | `parseOrigin` | Fonction interne | Partagé Bi-CHUB | `scripts/dispatcheur-bi-chub.mjs` | `(urlStr)` |
| `PF-CHF-0024` | `sonderJambe` | Fonction interne | Partagé Bi-CHUB | `scripts/dispatcheur-bi-chub.mjs` | `(cible, timeoutMs = 1500)` — Sonde `/api/health` des instances CHUB (`:3410`, `:3420`) et des moteurs autonomes hors-jambe (`:3430` 2IAM, `:3440` Financement : `moteurId`, `schema`, `hermetique`, `dependancesExternesSql`, `anomalies`) pour consolider `/healthz` (`4/4`). |

### 3.3 Serveur de Production (SPA + CSP Nonce + Proxy Bi-CHUB + Bascule) (6)

| Clé Pivot | Nom de l’objet / fonction | Nature | Portée & Réutilisation | Fichier code / SQL | Signature / Rôle |
| :--- | :--- | :--- | :--- | :--- | :--- |
| `PF-CHF-0025` | `SITE_HEADERS` | Constante / Contrat exporté | Partagé Bi-CHUB | `scripts/site-server.mjs` | En-têtes des réponses autres que la page : aucune balise '<style>' en ligne n'y est attendue. |
| `PF-CHF-0026` | `createSiteServer` | Fonction exportée | Partagé Bi-CHUB | `scripts/site-server.mjs` | ({…) — Construit le serveur de production (même origine site + proxy '/api/*' multi-instances, CSP à nonce, compression statique br/gzip, b… |
| `PF-CHF-0027` | `parseUpstreams` | Fonction exportée | Partagé Bi-CHUB | `scripts/site-server.mjs` | (env = process.env) — Parse 'SOCLE_API_UPSTREAMS' (ex. 'http://127.0.0.1:3410,http://127.0.0.1:3411') ou replie sur 'J1_API_PORT'. |
| `PF-CHF-0028` | `siteHeaders` | Fonction fléchée exportée | Partagé Bi-CHUB | `scripts/site-server.mjs` | En-têtes de sécurité des pages du site. Les scripts et feuilles viennent du site seul ; les appels à l'API aussi. Aucun script en lign… |
| `PF-CHF-0029` | `preferredEncoding` | Fonction interne | Partagé Bi-CHUB | `scripts/site-server.mjs` | (req) |
| `PF-CHF-0030` | `GET HEAD` | Route HTTP | Partagé Bi-CHUB | `scripts/site-server.mjs` | Exposée par le module / serveur |

### 3.4 Orchestrateur de Démarrage & Lanceurs Plateforme (`start.mjs`, `app.mjs`) (7)

| Clé Pivot | Nom de l’objet / fonction | Nature | Portée & Réutilisation | Fichier code / SQL | Signature / Rôle |
| :--- | :--- | :--- | :--- | :--- | :--- |
| `PF-CHF-0031` | `attendreLaBase` | Fonction async exportée | Partagé Bi-CHUB | `scripts/exploitation/demarrer-site.mjs` | (url, { attenteMs = ATTENTE_MS, pas = 2000 } = {}) — Attend que la base réponde ; rend faux au bout du délai. |
| `PF-CHF-0032` | `portFrom` | Fonction async interne | Partagé Bi-CHUB | `scripts/app.mjs` | (from, fixed) — Premier port libre à partir de 'from' (jamais ceux du site réel, 3410 et 4300). |
| `PF-CHF-0033` | `shutdown` | Fonction async interne | Partagé Bi-CHUB | `scripts/app.mjs` | (code = 0) |
| `PF-CHF-0034` | `portOccupe` | Fonction fléchée exportée | Partagé Bi-CHUB | `scripts/exploitation/demarrer-site.mjs` | (port) => new Promise((resolve) => { |
| `PF-CHF-0035` | `run` | Fonction interne | Partagé Bi-CHUB | `scripts/start.mjs` | (name, command, cmdArgs, options = {}) |
| `PF-CHF-0036` | `shutdown` | Fonction interne | Partagé Bi-CHUB | `scripts/start.mjs` | (code = 0) |
| `PF-CHF-0037` | `stop` | Fonction interne | Partagé Bi-CHUB | `scripts/start.mjs` | (message) |
