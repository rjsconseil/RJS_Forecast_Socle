# CHUB · Goulet Serveur (Bus CHUB, HTTP/SSE, Auth/2FA, Observabilité)

> **Clé Pivot de l’élément** : `PF-CHS-0001` .. `PF-CHS-0070` (onglet Excel : `02b_CHUB_Serveur_Auth` dans `00_PILOTAGE-REVUE-PLATEFORME-FORECAST.xlsx`)  
> **Position dans l’architecture** : Goulet CHUB · Couche Serveur (une empreinte de code, instanciée par jambe)  
> **Périmètre** : Bus `/api/chub/demande`, serveur HTTP/SSE, authentification HMAC/2FA TOTP, CSRF, rate-limit et métriques Prometheus.  
> **Inventaire** : **11 fichiers** (11 code/config · 0 SQL) · **70 objets & fonctions code**.

---

## 1. En-tête — Fichiers de rattachement (Code & SQL)

| Fichier (code ou SQL) | Type | Portée | Statut Gel J1 | Objets / Fonctions | Rôle résumé |
| :--- | :--- | :--- | :--- | ---: | :--- |
| `api/src/config.mjs` | MJS | Commun J1/J2 (Code CHUB) | Ouvert | 2 | Configuration du site : 'api/data/site.env' (hors du dépôt, à côté des données), lignes 'CLÉ=valeur', lue au démarrage de l'API. Une variable d'environnement d… |
| `api/src/moteur/m_services/m_auth.mjs` | MJS | Commun J1/J2 (Code CHUB) | Gelé SHA-256 | 14 | Authentification — outils techniques du socle, sans règle métier : mots de passe hachés (scrypt salé, comparaison en temps constant), jetons de session signés … |
| `api/src/moteur/m_services/m_chub_bus.mjs` | MJS | Commun J1/J2 (Code CHUB) | Gelé SHA-256 | 4 | Bus d'exécution générique CHUB (Central HUB — Enveloppe JS Moteur N-1, 100 % agnostique produit). Reçoit des demandes normalisées '{ demande, entree, contexte … |
| `api/src/moteur/m_services/m_chub_schemas.mjs` | MJS | Commun J1/J2 (Code CHUB) | Gelé SHA-256 | 19 | Auto-publication JSON Schema (Draft 2020-12) et OpenAPI 3.1.0 depuis le catalogue CHUB (Moteur N-1, 100 % agnostique produit). Transforme chaque entrée du cata… |
| `api/src/moteur/m_services/m_compression.mjs` | MJS | Commun J1/J2 (Code CHUB) | Gelé SHA-256 | 3 | Compression des réponses JSON de l'API, négociée avec le client (en-tête accept-encoding). Le serveur du site transmet la réponse telle quelle : la compression… |
| `api/src/moteur/m_services/m_correlation.mjs` | MJS | Commun J1/J2 (Code CHUB) | Gelé SHA-256 | 3 | Corrélation bout-en-bout ('x-request-id' / 'traceparent') entre la couche HTTP, les logs structurés et PostgreSQL. Utilise 'AsyncLocalStorage' (natif Node.js) … |
| `api/src/moteur/m_services/m_http.mjs` | MJS | Commun J1/J2 (Code CHUB) | Gelé SHA-256 | 8 | Couche HTTP du socle : expose en JSON les routes déclarées par chaque module, établit l'identité de chaque requête (authentification), la fait travailler dans … |
| `api/src/moteur/m_services/m_journal_log.mjs` | MJS | Commun J1/J2 (Code CHUB) | Gelé SHA-256 | 2 | Journalisation structurée légère (REV-11 / Palier 3) : JSON sur stdout/stderr quand 'SOCLE_LOG_JSON=1', filtrage par 'SOCLE_LOG_LEVEL' (debug¦info¦warn¦error),… |
| `api/src/moteur/m_services/m_prometheus.mjs` | MJS | Commun J1/J2 (Code CHUB) | Gelé SHA-256 | 5 | Observabilité production (Palier 4A + enrichissement additif OBS-03) : - propagation W3C Trace Context ('traceparent: 00-<32hex>-<16hex>-01') |
| `api/src/moteur/m_services/m_totp.mjs` | MJS | Commun J1/J2 (Code CHUB) | Gelé SHA-256 | 9 | Authentification à deux facteurs TOTP (RFC 6238 / RFC 4226) + codes de secours à usage unique. Zéro dépendance externe : repose uniquement sur 'node:crypto' (H… |
| `api/src/server.mjs` | MJS | Commun J1/J2 (Code CHUB) | Gelé SHA-256 | 1 | API du socle : un serveur HTTP autour de la couche HTTP (http.mjs). Aucune règle métier ici. SOCLE_AUTH=local¦required connexion exigée ou non (local par défau… |

---

## 2. Références vers la Documentation Officielle & de Travail (lien par Clé Pivot)

| Document lié | Statut | Plage de Clés Pivots (`.md` ↔ `.xlsx`) | Lignes reliées | Citations exactes (doc) | Fichier PDF |
| :--- | :--- | :--- | ---: | ---: | :--- |
| **RJSF-MR-01** — Manuel de Référence — Moteur du site M_ | Officiel · Architecture (Gelé) | `PF-CHS-0001` .. `PF-CHS-0070` | 70 | 51 | `docs/Documentation_Officielle/02_Architecture/1_Socle_et_Moteurs/RJSF-MR-01_Moteur-du-site_Manuel-de-reference.pdf` |
| **RJSF-DA-01** — Dossier d’Architecture — Plateforme Forecast (Jambe 1) | Officiel · Architecture (Gelé) | `PF-CHS-0001` .. `PF-CHS-0070` | 70 | 51 | `docs/Documentation_Officielle/02_Architecture/2_Plateforme_Forecast/RJSF-DA-01_Plateforme-Forecast_Dossier-architecture.pdf` |
| **RJSF-DA-00** — Vision & Architecture d’Ensemble (Bi-Jambe V2.0) | Officiel · Architecture (Chapeau) | `PF-CHS-0001` .. `PF-CHS-0070` | 70 | 51 | `docs/Documentation_Officielle/02_Architecture/RJSF-DA-00_Plateforme-Forecast-Globale_Vision-et-Architecture-Ensemble.pdf` |
| **RJSF-PE-02** — Monitoring, Métriques & Projets Observabilité | Officiel · Opérationnel | `PF-CHS-0001` .. `PF-CHS-0070` | 70 | 51 | `docs/Documentation_Officielle/03_Operationnel/1_Manuels_Exploitation/RJSF-PE-02_Monitoring-Metriques-et-Projets-Observabilite.pdf` |
| **RJSF-DEV-01** — Forge Forecast N3 — Spécification Back, Bassin N2 & 2IAM | Travail (98_Travail) | `PF-CHS-0024` .. `PF-CHS-0057` | 22 | 22 | `docs/Documentation_Officielle/98_Travail/Forge_Forecast/RJSF-DEV-01_Forge-Forecast-N3_Specification-Back-Bassin-N2-et-2IAM_v0.1.pdf` |
| **RJSF-DEV-02** — Forge Forecast — Spécification Interface V1 & Console CHUB | Travail (98_Travail) | `PF-CHS-0024` .. `PF-CHS-0057` | 22 | 22 | `docs/Documentation_Officielle/98_Travail/Forge_Forecast/RJSF-DEV-02_Forge-Forecast_Specification-Interface-V1-et-Parcours-2IAM_v0.1.pdf` |
| **OUT-SUP-01** — Spécification Outil Supervision Métriques, Alertes & OBS | Officiel · Opérationnel | `PF-CHS-0024` .. `PF-CHS-0070` | 18 | 13 | `docs/Documentation_Officielle/03_Operationnel/2_Outils_Exploitation/3_Supervision/OUT-SUP-01_Specification-Supervision-Metriques-Alertes-et-OBS_v2.0.pdf` |
| **RJSF-DE-02** — Jambe 2 Autonome — Architecture & Raccrochage Bi-CHUB | Officiel · Architecture | `PF-CHS-0001` .. `PF-CHS-0034` | 13 | 13 | `docs/Documentation_Officielle/02_Architecture/3_Plateforme_Forecast_Exploitation/RJSF-DE-02_Jambe-2-Autonome_Architecture-et-Raccrochage.pdf` |
| **RJSF-DA-02** — Dossier d’Architecture — Forecast d’Exploitation (Jambe 2) | Officiel · Architecture | `PF-CHS-0001` .. `PF-CHS-0034` | 12 | 12 | `docs/Documentation_Officielle/02_Architecture/3_Plateforme_Forecast_Exploitation/RJSF-DA-02_Plateforme-Forecast-Exploitation_Dossier-architecture.pdf` |
| **RJSF-DE-01** — Dossier d’Architecture Exploitation & Bi-Moteur | Officiel · Architecture | `PF-CHS-0024` .. `PF-CHS-0034` | 9 | 9 | `docs/Documentation_Officielle/02_Architecture/3_Plateforme_Forecast_Exploitation/RJSF-DE-01_Plateforme-Forecast_Dossier-architecture.pdf` |
| **00_FEUILLE-DE-ROUTE** — Feuille de Route du Programme d’Exploitation | Officiel · Opérationnel | `PF-CHS-0058` .. `PF-CHS-0068` | 5 | 5 | `docs/Documentation_Officielle/03_Operationnel/00_FEUILLE-DE-ROUTE-PROGRAMME-EXPLOITATION.pdf` |
| **RJSF-ME-00** — Portail Exploitation RJS Forecast | Officiel · Opérationnel | `PF-CHS-0058` .. `PF-CHS-0068` | 5 | 5 | `docs/Documentation_Officielle/03_Operationnel/1_Manuels_Exploitation/RJSF-ME-00_Portail-Exploitation-RJS-Forecast.pdf` |
| **RJSF-ME-01** — Méthodes d’Installation Forecast | Officiel · Opérationnel | `PF-CHS-0024` .. `PF-CHS-0028` | 2 | 2 | `docs/Documentation_Officielle/03_Operationnel/1_Manuels_Exploitation/RJSF-ME-01_Methodes-installation-Forecast.pdf` |
| **RJSF-MD-01** — Guide Pratique Développement & Paramétrage | Officiel · Architecture (Gelé) | `PF-CHS-0028` .. `PF-CHS-0028` | 1 | 1 | `docs/Documentation_Officielle/02_Architecture/1_Socle_et_Moteurs/RJSF-MD-01_Developpement-et-parametrage_Guide-pratique.pdf` |
| **RJSF-ME-02** — Manuel d’Exploitation et MCO | Officiel · Opérationnel | `PF-CHS-0028` .. `PF-CHS-0028` | 1 | 1 | `docs/Documentation_Officielle/03_Operationnel/1_Manuels_Exploitation/RJSF-ME-02_Manuel-exploitation-et-MCO.pdf` |
| **RJSF-ME-03** — Gestion des Performances & Dimensionnement | Officiel · Opérationnel | `PF-CHS-0028` .. `PF-CHS-0028` | 1 | 1 | `docs/Documentation_Officielle/03_Operationnel/1_Manuels_Exploitation/RJSF-ME-03_Gestion-performances-et-Dimensionnement.pdf` |
| **RJSF-PE-01** — Installation Automatisée et Projets | Officiel · Opérationnel | `PF-CHS-0028` .. `PF-CHS-0028` | 1 | 1 | `docs/Documentation_Officielle/03_Operationnel/1_Manuels_Exploitation/RJSF-PE-01_Installation-automatisee-et-Projets.pdf` |

---

## 3. Catalogue organisé de haut en bas (Colonne 1 = Clé Pivot identique au `.xlsx`)

### 3.1 Bus d’Intentions CHUB (`/api/chub/demande`) & Schémas de Validation (23)

| Clé Pivot | Nom de l’objet / fonction | Nature | Portée & Réutilisation | Fichier code / SQL | Signature / Rôle |
| :--- | :--- | :--- | :--- | :--- | :--- |
| `PF-CHS-0001` | `CHUB_CONTEXTE_CLES_AUTORISEES` | Constante / Contrat exporté | Commun J1/J2 (Code CHUB) | `api/src/moteur/m_services/m_chub_bus.mjs` | Liste fermée des clés techniques (Classe 3) autorisées dans 'contexte' (Tome 10 §16 U2). |
| `PF-CHS-0002` | `CHUB_ENTETE_ENVELOPPE` | Constante / Contrat exporté | Commun J1/J2 (Code CHUB) | `api/src/moteur/m_services/m_chub_bus.mjs` | En-tête par lequel un client demande l'enveloppe 'compacte' : 'donnees' et les métadonnées, sans 'vueUtilisateur' ni les blocs de pilo… |
| `PF-CHS-0003` | `CHUB_JSON_SCHEMA_DIALECT` | Constante / Contrat exporté | Commun J1/J2 (Code CHUB) | `api/src/moteur/m_services/m_chub_schemas.mjs` | 'https://json-schema.org/draft/2020-12/schema'; |
| `PF-CHS-0004` | `CHUB_OPENAPI_VERSION` | Constante / Contrat exporté | Commun J1/J2 (Code CHUB) | `api/src/moteur/m_services/m_chub_schemas.mjs` | '3.1.0'; |
| `PF-CHS-0005` | `CHUB_PROTOCOL_VERSION` | Constante / Contrat exporté | Commun J1/J2 (Code CHUB) | `api/src/moteur/m_services/m_chub_bus.mjs` | '1.0.0'; |
| `PF-CHS-0006` | `CHUB_SCHEMA_ERREUR` | Constante / Contrat exporté | Commun J1/J2 (Code CHUB) | `api/src/moteur/m_services/m_chub_schemas.mjs` | Schéma standard d'erreur CHUB. |
| `PF-CHS-0007` | `construireBundleSchemas` | Fonction exportée | Commun J1/J2 (Code CHUB) | `api/src/moteur/m_services/m_chub_schemas.mjs` | ({ entries, champs = {}, clesAutorisees, protocole, filtre = {} }) — Bundle JSON Schema Draft 2020-12 de tout ou partie du catalogue CHUB. |
| `PF-CHS-0008` | `construireOpenApiChub` | Fonction exportée | Commun J1/J2 (Code CHUB) | `api/src/moteur/m_services/m_chub_schemas.mjs` | ({ entries, champs = {}, clesAutorisees, protocole, filtre = {}, info = {} }) — Spécification OpenAPI 3.1.0 complète auto-publiée depuis le… |
| `PF-CHS-0009` | `construireSchemaAutoEntree` | Fonction exportée | Commun J1/J2 (Code CHUB) | `api/src/moteur/m_services/m_chub_schemas.mjs` | (entry, champs) — Construit un validateur structurel léger dérivé automatiquement du relevé 'champs-chub.json' pour toute demande sans 'ent… |
| `PF-CHS-0010` | `construireSchemaContexte` | Fonction exportée | Commun J1/J2 (Code CHUB) | `api/src/moteur/m_services/m_chub_schemas.mjs` | (entry, clesAutorisees) — Schéma JSON Schema 2020-12 strict des clés techniques de Classe 3 ('contexte'). |
| `PF-CHS-0011` | `construireSchemaDemande` | Fonction exportée | Commun J1/J2 (Code CHUB) | `api/src/moteur/m_services/m_chub_schemas.mjs` | (entry, champsDemande, clesAutorisees) — Construit le contrat JSON Schema 2020-12 complet pour une demande CHUB. |
| `PF-CHS-0012` | `construireSchemaDepuisChamps` | Fonction exportée | Commun J1/J2 (Code CHUB) | `api/src/moteur/m_services/m_chub_schemas.mjs` | (champs = {}, { required = [], additionnels = true } = {}) — Reconstruit un schéma JSON Schema Draft 2020-12 depuis une table plate de cham… |
| `PF-CHS-0013` | `construireSchemaEnveloppeChub` | Fonction exportée | Commun J1/J2 (Code CHUB) | `api/src/moteur/m_services/m_chub_schemas.mjs` | (protocole) — Schéma standard de l'enveloppe de réponse CHUB ('POST /api/chub/demande'). |
| `PF-CHS-0014` | `createChubBus` | Fonction exportée | Commun J1/J2 (Code CHUB) | `api/src/moteur/m_services/m_chub_bus.mjs` | (routes, catalogue = [], { expositions = [], champs = {}, info = {}, multiMoteur = false, moteurUnique = null } = {}) — Construit le bus CH… |
| `PF-CHS-0015` | `validerEntreeSchema` | Fonction exportée | Commun J1/J2 (Code CHUB) | `api/src/moteur/m_services/m_chub_schemas.mjs` | (valeur, schema, demande, chemin = '') — Validateur léger JSON Schema Draft 2020-12 sans dépendance pour 'entry.schema.entree' (ou schéma a… |
| `PF-CHS-0016` | `correspondType` | Fonction interne | Commun J1/J2 (Code CHUB) | `api/src/moteur/m_services/m_chub_schemas.mjs` | (val, typeAttendu) — Vérifie qu'une valeur correspond au type JSON Schema demandé. |
| `PF-CHS-0017` | `creerNoeud` | Fonction interne | Commun J1/J2 (Code CHUB) | `api/src/moteur/m_services/m_chub_schemas.mjs` | () — Ajoute un type de nœud à un nœud d'arbre interne (properties / items / additionalProperties). |
| `PF-CHS-0018` | `decouperChemin` | Fonction interne | Commun J1/J2 (Code CHUB) | `api/src/moteur/m_services/m_chub_schemas.mjs` | (chemin) — Découpe un chemin plat ('a.b[].c.{id}') en segments structurés ('{ kind: 'prop'¦'array'¦'any', key? }'). |
| `PF-CHS-0019` | `filtrerCatalogue` | Fonction interne | Commun J1/J2 (Code CHUB) | `api/src/moteur/m_services/m_chub_schemas.mjs` | (entries, filtre = {}) — Filtre les entrées du catalogue selon '{ demande?, domaine?, acteur? }'. |
| `PF-CHS-0020` | `insererChemin` | Fonction interne | Commun J1/J2 (Code CHUB) | `api/src/moteur/m_services/m_chub_schemas.mjs` | (racine, segments, expr) |
| `PF-CHS-0021` | `noeudVersSchema` | Fonction interne | Commun J1/J2 (Code CHUB) | `api/src/moteur/m_services/m_chub_schemas.mjs` | (noeud) |
| `PF-CHS-0022` | `schemaPourExpressionType` | Fonction interne | Commun J1/J2 (Code CHUB) | `api/src/moteur/m_services/m_chub_schemas.mjs` | (expr) — Convertit une expression de type relevée ('"texte ¦ vide"', '"nombre"', '"facultatif"'…) en fragment JSON Schema. |
| `PF-CHS-0023` | `schemaTypeUnitaire` | Fonction interne | Commun J1/J2 (Code CHUB) | `api/src/moteur/m_services/m_chub_schemas.mjs` | (typeNom) — Schéma JSON d'un type élémentaire relevé dans les contrats de champs CHUB. |

### 3.2 Serveur HTTP, Routage API, Flux SSE, Limiteur de Débit & Config (11)

| Clé Pivot | Nom de l’objet / fonction | Nature | Portée & Réutilisation | Fichier code / SQL | Signature / Rôle |
| :--- | :--- | :--- | :--- | :--- | :--- |
| `PF-CHS-0024` | `BODY_LIMIT` | Constante / Contrat exporté | Commun J1/J2 (Code CHUB) | `api/src/moteur/m_services/m_http.mjs` | Taille maximale d'un corps de requête JSON (octets) : 1 Mo par défaut, 'SOCLE_BODY_LIMIT' pour la changer. |
| `PF-CHS-0025` | `CHUB_ROUTES_HTTP` | Constante / Contrat exporté | Commun J1/J2 (Code CHUB) | `api/src/moteur/m_services/m_http.mjs` | Routes spéciales portées par la couche HTTP (auth, observabilité runtime, introspection & SSE CHUB) exposées en bijection par CHUB. |
| `PF-CHS-0026` | `SECURITY_HEADERS` | Constante / Contrat exporté | Commun J1/J2 (Code CHUB) | `api/src/moteur/m_services/m_http.mjs` | En-têtes de sécurité de toutes les réponses de l'API (JSON, flux, téléchargements). |
| `PF-CHS-0027` | `SITE_CONFIG` | Constante / Contrat exporté | Commun J1/J2 (Code CHUB) | `api/src/config.mjs` | new URL('../data/site.env', import.meta.url).pathname; |
| `PF-CHS-0028` | `stop` | Fonction async interne | Commun J1/J2 (Code CHUB) | `api/src/server.mjs` | (signal) |
| `PF-CHS-0029` | `createHttpHandler` | Fonction exportée | Commun J1/J2 (Code CHUB) | `api/src/moteur/m_services/m_http.mjs` | (socle, {…) |
| `PF-CHS-0030` | `createRequestGuard` | Fonction exportée | Commun J1/J2 (Code CHUB) | `api/src/moteur/m_services/m_http.mjs` | ({ required, env = process.env } = {}) |
| `PF-CHS-0031` | `hostnameOf` | Fonction exportée | Commun J1/J2 (Code CHUB) | `api/src/moteur/m_services/m_http.mjs` | (host) — Nom d'hôte d'un en-tête 'Host' (sans le port). |
| `PF-CHS-0032` | `loadSiteConfig` | Fonction exportée | Commun J1/J2 (Code CHUB) | `api/src/config.mjs` | (file = SITE_CONFIG) |
| `PF-CHS-0033` | `resolveBuildId` | Fonction interne | Commun J1/J2 (Code CHUB) | `api/src/moteur/m_services/m_http.mjs` | (explicit) |
| `PF-CHS-0034` | `GET HEAD` | Route HTTP | Commun J1/J2 (Code CHUB) | `api/src/moteur/m_services/m_http.mjs` | Exposée par le module / serveur |

### 3.3 Authentification HMAC, Sessions HttpOnly, CSRF & 2FA TOTP (23)

| Clé Pivot | Nom de l’objet / fonction | Nature | Portée & Réutilisation | Fichier code / SQL | Signature / Rôle |
| :--- | :--- | :--- | :--- | :--- | :--- |
| `PF-CHS-0035` | `AUTH_MODES` | Constante / Contrat exporté | Commun J1/J2 (Code CHUB) | `api/src/moteur/m_services/m_auth.mjs` | ['local', 'required']; |
| `PF-CHS-0036` | `PASSWORD_MIN` | Constante / Contrat exporté | Commun J1/J2 (Code CHUB) | `api/src/moteur/m_services/m_auth.mjs` | Longueur minimale d'un mot de passe [P]. |
| `PF-CHS-0037` | `SESSION_COOKIE` | Constante / Contrat exporté | Commun J1/J2 (Code CHUB) | `api/src/moteur/m_services/m_auth.mjs` | 'rjs_session'; |
| `PF-CHS-0038` | `hashPassword` | Fonction async exportée | Commun J1/J2 (Code CHUB) | `api/src/moteur/m_services/m_auth.mjs` | (password) — Empreinte d'un mot de passe : scrypt salé ; seul ce résultat est enregistré. |
| `PF-CHS-0039` | `verifyPassword` | Fonction async exportée | Commun J1/J2 (Code CHUB) | `api/src/moteur/m_services/m_auth.mjs` | (password, record) — Vrai si le mot de passe correspond à l'empreinte (comparaison en temps constant). |
| `PF-CHS-0040` | `authSecret` | Fonction exportée | Commun J1/J2 (Code CHUB) | `api/src/moteur/m_services/m_auth.mjs` | ({ shared = false } = {}) — Secret de signature des jetons : 'SOCLE_AUTH_SECRET', exigé en connexion exigée (la base est partagée par tous … |
| `PF-CHS-0041` | `base32Decode` | Fonction exportée | Commun J1/J2 (Code CHUB) | `api/src/moteur/m_services/m_totp.mjs` | (encoded) — Décode une chaîne Base32 RFC 4648 (insensible à la casse, espaces et tirets ignorés) en Buffer. |
| `PF-CHS-0042` | `base32Encode` | Fonction exportée | Commun J1/J2 (Code CHUB) | `api/src/moteur/m_services/m_totp.mjs` | (buffer) — Encode un Buffer en Base32 RFC 4648 (sans bourrage '=', standard pour les applications d'authentification). |
| `PF-CHS-0043` | `checkPassword` | Fonction exportée | Commun J1/J2 (Code CHUB) | `api/src/moteur/m_services/m_auth.mjs` | (password) |
| `PF-CHS-0044` | `clientAddress` | Fonction exportée | Commun J1/J2 (Code CHUB) | `api/src/moteur/m_services/m_auth.mjs` | (req, env = process.env) — Adresse du client : celle de la connexion, ou, derrière un proxy de confiance (serveur du site sur le poste, ou … |
| `PF-CHS-0045` | `consumeBackupCode` | Fonction exportée | Commun J1/J2 (Code CHUB) | `api/src/moteur/m_services/m_totp.mjs` | (code, hashes = []) — Vérifie un code de secours contre les empreintes enregistrées et retourne la liste restante sans le code consommé. |
| `PF-CHS-0046` | `cookieOf` | Fonction exportée | Commun J1/J2 (Code CHUB) | `api/src/moteur/m_services/m_auth.mjs` | (header, name) — Lit un cookie d'un en-tête 'Cookie'. |
| `PF-CHS-0047` | `createSessions` | Fonction exportée | Commun J1/J2 (Code CHUB) | `api/src/moteur/m_services/m_auth.mjs` | ({…) — Jetons de session : '<charge>.<signature>', la charge portant le user, l'émission et l'expiration. |
| `PF-CHS-0048` | `createThrottle` | Fonction exportée | Commun J1/J2 (Code CHUB) | `api/src/moteur/m_services/m_auth.mjs` | ({ max = 8, windowMs = 15 * 60 * 1000, store = memoryThrottleStore() — Limitation des essais de connexion : au plus 'max' échecs par clé (i… |
| `PF-CHS-0049` | `generateBackupCodes` | Fonction exportée | Commun J1/J2 (Code CHUB) | `api/src/moteur/m_services/m_totp.mjs` | (count = BACKUP_CODE_COUNT) — Génère des codes de secours lisibles à usage unique ('XXXX-XXXX'). |
| `PF-CHS-0050` | `generateTotpSecret` | Fonction exportée | Commun J1/J2 (Code CHUB) | `api/src/moteur/m_services/m_totp.mjs` | (bytes = 20) — Génère un secret TOTP aléatoire de 160 bits encodé en Base32 (32 caractères). |
| `PF-CHS-0051` | `hashBackupCode` | Fonction exportée | Commun J1/J2 (Code CHUB) | `api/src/moteur/m_services/m_totp.mjs` | (code) — Empreinte SHA-256 d'un code de secours normalisé (jamais stocké en clair). |
| `PF-CHS-0052` | `memoryThrottleStore` | Fonction exportée | Commun J1/J2 (Code CHUB) | `api/src/moteur/m_services/m_auth.mjs` | () — Compteurs d'échecs en mémoire, purgés à chaque échec (aucune clé ne reste au-delà de la fenêtre). |
| `PF-CHS-0053` | `normalizeLogin` | Fonction exportée | Commun J1/J2 (Code CHUB) | `api/src/moteur/m_services/m_auth.mjs` | (value) — Identifiant de connexion : une adresse e-mail, en minuscules. |
| `PF-CHS-0054` | `otpauthUri` | Fonction exportée | Commun J1/J2 (Code CHUB) | `api/src/moteur/m_services/m_totp.mjs` | ({ secret, account, issuer = 'RJS Forecast' }) — Construit l'URI standard 'otpauth://totp/...' scannable par les applications d'authentific… |
| `PF-CHS-0055` | `totpCode` | Fonction exportée | Commun J1/J2 (Code CHUB) | `api/src/moteur/m_services/m_totp.mjs` | (secretBase32, timestampMs = Date.now() — Calcule le code TOTP RFC 6238 à 6 chiffres pour un instant donné (ms). |
| `PF-CHS-0056` | `verifyTotpCode` | Fonction exportée | Commun J1/J2 (Code CHUB) | `api/src/moteur/m_services/m_totp.mjs` | (secretBase32, code, timestampMs = Date.now() — Vérifie un code TOTP en temps constant sur une fenêtre de '±window' pas de 30 s (tolérance … |
| `PF-CHS-0057` | `verifyDecoy` | Fonction fléchée exportée | Commun J1/J2 (Code CHUB) | `api/src/moteur/m_services/m_auth.mjs` | async (password) => { |

### 3.4 Observabilité Technique CHUB (Logs JSON, Corrélation, Prometheus, Compression) (13)

| Clé Pivot | Nom de l’objet / fonction | Nature | Portée & Réutilisation | Fichier code / SQL | Signature / Rôle |
| :--- | :--- | :--- | :--- | :--- | :--- |
| `PF-CHS-0058` | `CHUB_DOMAINES_PRINCIPAUX` | Constante / Contrat exporté | Commun J1/J2 (Code CHUB) | `api/src/moteur/m_services/m_prometheus.mjs` | Les 8 domaines principaux CHUB retenus pour borner la cardinalité Prometheus ('autre' pour le reste). |
| `PF-CHS-0059` | `SEUIL_COMPRESSION` | Constante / Contrat exporté | Commun J1/J2 (Code CHUB) | `api/src/moteur/m_services/m_compression.mjs` | Taille (octets) à partir de laquelle compresser une réponse vaut son coût. |
| `PF-CHS-0060` | `envoyerJson` | Fonction async exportée | Commun J1/J2 (Code CHUB) | `api/src/moteur/m_services/m_compression.mjs` | (res, status, json, { acceptEncoding, headers = {} } = {}) — Écrit une réponse JSON, compressée quand elle est assez grande et que le clien… |
| `PF-CHS-0061` | `codageAccepte` | Fonction exportée | Commun J1/J2 (Code CHUB) | `api/src/moteur/m_services/m_compression.mjs` | (acceptEncoding) — Codage accepté par le client : brotli, sinon gzip, sinon aucun. Un codage à « q=0 » est refusé par le client. |
| `PF-CHS-0062` | `createMetricsCollector` | Fonction exportée | Commun J1/J2 (Code CHUB) | `api/src/moteur/m_services/m_prometheus.mjs` | () |
| `PF-CHS-0063` | `currentCorrelation` | Fonction exportée | Commun J1/J2 (Code CHUB) | `api/src/moteur/m_services/m_correlation.mjs` | () — Retourne '{ reqId, traceId }' pour la requête en cours, ou 'null' hors requête HTTP. |
| `PF-CHS-0064` | `logEvent` | Fonction exportée | Commun J1/J2 (Code CHUB) | `api/src/moteur/m_services/m_journal_log.mjs` | (level, event, fields = {}) |
| `PF-CHS-0065` | `normaliserDomaineChub` | Fonction exportée | Commun J1/J2 (Code CHUB) | `api/src/moteur/m_services/m_prometheus.mjs` | (domaine) — Normalise un domaine CHUB vers l'un des 8 domaines principaux ou ''autre'' (cardinalité bornée). |
| `PF-CHS-0066` | `normaliserEffetChub` | Fonction exportée | Commun J1/J2 (Code CHUB) | `api/src/moteur/m_services/m_prometheus.mjs` | (effet) — Normalise un effet CHUB vers la liste fermée des effets ou ''autre''. |
| `PF-CHS-0067` | `pgApplicationName` | Fonction exportée | Commun J1/J2 (Code CHUB) | `api/src/moteur/m_services/m_correlation.mjs` | () — Construit un identifiant 'application_name' sûr pour PostgreSQL ('NAMEDATALEN' = 63 octets max) afin de corréler directement 'pg_stat_… |
| `PF-CHS-0068` | `resolveTrace` | Fonction exportée | Commun J1/J2 (Code CHUB) | `api/src/moteur/m_services/m_prometheus.mjs` | (headerValue) |
| `PF-CHS-0069` | `withCorrelation` | Fonction exportée | Commun J1/J2 (Code CHUB) | `api/src/moteur/m_services/m_correlation.mjs` | (context, fn) — Exécute 'fn' dans un contexte de corrélation requête HTTP → journaux → PostgreSQL. |
| `PF-CHS-0070` | `sanitize` | Fonction interne | Commun J1/J2 (Code CHUB) | `api/src/moteur/m_services/m_journal_log.mjs` | (fields) |
