# Mise en ligne de RJS Forecast

Ce guide décrit la mise en ligne du socle : l'API (`api/src/server.mjs`), le site construit (`scripts/site-server.mjs`)
et une base PostgreSQL, derrière un proxy d'hébergement qui porte le HTTPS. Sur le poste de travail, rien de cela n'est
nécessaire : `npm start` suffit (mode local, base PostgreSQL du poste, écoute sur le poste seul). PostgreSQL est le seul
moteur, sur le poste comme en ligne.

## 1. Schéma

### Topologie V2.0 Multi-CHUB, Moteurs Autonomes & Jambe 2 indépendante (mode `bi-jambe` par défaut)

Depuis la version `2.0.0` (standard Multi-CHUB V2.0, voir [`docs/socle/MULTI-CHUB.md`](socle/MULTI-CHUB.md)), `site-server.mjs` (`:4300`) embarque le routeur Multi-CHUB (`createMultiChubRouter` dans `scripts/dispatcheur-bi-chub.mjs`, également accessible en développement sur `:3400`), piloté par la vue commune `chubStacks` (`shared/exploitation/chub-stacks.mjs`), et route chaque demande vers **autant de CHUB parallèles que déclarés dans `chubs[]`**, les moteurs autonomes et une **Jambe 2 indépendante de tout CHUB** (via l'annuaire signé `shared/exploitation/identity-directory.mjs`) :

```
navigateur ──HTTPS──▶ proxy d'hébergement (TLS : Caddy, nginx, hébergeur)
                          │  HTTP, réseau privé
                          ▼
                     site-server.mjs (port 4300, /healthz, br/gzip, CSP nonce)
                          │  Dispatcheur Multi-CHUB (dev :3400 / prod intégré dans :4300)
                          │  (/api/c/<id>/…, x-rjs-chub, cookie rjs_chub, réplicas sticky FNV-1a)
                          ├──▶ CHUB principal        (port 3410 [+ réplicas], serveur-jambe1.mjs, schéma public)
                          │     └─ Moteur Financement principal (port 3440, serveur-financement.mjs, schéma "Financement")
                          ├──▶ CHUB « <id> » (0..N)  (port <p> [+ réplicas], serveur-chub.mjs, schéma chub_<id>)
                          │     └─ Moteur Financement « <id> »  (optionnel financing.servicePort, schéma "Financement_chub_<id>")
                          ├──▶ Jambe 2 · Exploitation(port 3420, serveur-jambe2.mjs, schémas Program + Operations)
                          │     └─ Annuaire signé HTTP (GET /internal/identity/v1/<userId>, 0 SQL vers les CHUB)
                          └──▶ Moteur Autonome 2IAM  (port 3430, serveur-2iam.mjs, schéma "2IAM", 14/14 CHUB.2IAM.*)
                                       │
                                       ▼
                                 PostgreSQL 17 (5 schémas socles + 2 par CHUB supplémentaire, ou bases dédiées)
```

Sans entrée dans `chubs[]`, la plateforme démarre exactement les 4 upstreams socles (`:3410`, `:3420`, `:3430`, `:3440`). Chaque CHUB supplémentaire ajouté dans `api/data/plateforme-topologie.json` s'installe avec `npm run base:installer:chub` et s'ouvre dans le navigateur via `/api/c/<id>/enter?to=/…` (cookie de session isolé `rjs_session_<id>`).

### Mode mono-jambe multi-répliques (`SOCLE_API_UPSTREAMS`)

Lorsque `SOCLE_API_UPSTREAMS` est forcé explicitement pour répliquer la Jambe 1 :

```
navigateur ──HTTPS──▶ proxy d'hébergement (TLS : Caddy, nginx, hébergeur)
                          │  HTTP, réseau privé
                          ▼
                     site-server.mjs (port 4300, /healthz, br/gzip, CSP nonce)
                          │  /api/* (round-robin + bascule sur drain/panne via SOCLE_API_UPSTREAMS)
                          ├──▶ server.mjs #1 (port 3410, SOCLE_INSTANCE_ID=api-1)
                          └──▶ server.mjs #2 (port 3411, SOCLE_INSTANCE_ID=api-2)
                                       │
                                       ▼
                                 PostgreSQL 17 (SOCLE_PG_URL, LISTEN/NOTIFY + M_limits)
```

Le site et l'API sont servis sous **la même origine** : le cookie de session (`HttpOnly`, `SameSite=Lax`) et le
contrôle d'origine de l'API fonctionnent sans réglage CORS.

## 2. Variables de l'API

| Variable | Valeur en ligne | Pourquoi |
|---|---|---|
| `SOCLE_AUTH` | `required` | Seul un jeton signé donne un user ; l'en-tête `x-user-id` est ignoré. |
| `SOCLE_PG_URL` | `postgres://…` | Adresse de la base du site, obligatoire (`SOCLE_PG_POOL` : connexions par serveur, 10 par défaut ; `SOCLE_PG_FAST_POOL` : pool rapide dédié aux contrôles de session/identité ; `SOCLE_PARTITION_CACHE` : profils gardés en mémoire, 64 par défaut, 2,5 à 4 Mo chacun). Plusieurs serveurs partagent la même base. |
| `SOCLE_PG_URL_ESSAIS` | (poste de travail / CI uniquement) | Base PostgreSQL de test pour les schémas jetables `essai_…` (tests, jeux d'essai, E2E). Jamais celle du site. |
| `SOCLE_PG_URL_CHUB_<ID>` *(ou `pgUrlEnv`)* | `postgres://…` (optionnel) | Base PostgreSQL 17 dédiée à un CHUB supplémentaire déclaré dans `chubs[]` (`api/data/plateforme-topologie.json`). Par défaut, le CHUB partage `SOCLE_PG_URL` dans son propre schéma `chub_<id>` + `Financement_chub_<id>`. |
| `SOCLE_J1_REPLICAS_URLS` / `SOCLE_J1_INSTANCES` | (optionnel) | Réplicas horizontaux du CHUB principal (aussi configurables par `chubs[].replicas`), routés en affinité de session (FNV-1a) par le dispatcheur. |
| `SOCLE_AUTH_SECRET` | 32 caractères au moins (`openssl rand -base64 32`) | Secret maître de signature des jetons (`principal` l'utilise tel quel ; chaque CHUB secondaire reçoit une clé 256 bits dérivée par HKDF-SHA256 ou sa propre variable `sessionSecretEnv`, jamais partagée entre piles). Rotation sans déconnexion via `SOCLE_AUTH_SECRET_PREVIOUS` (ou `<sessionSecretEnv>_PREVIOUS`). |
| `SOCLE_COOKIE_SECURE` | `1` | Cookie de session envoyé en HTTPS seulement (déduit aussi de `X-Forwarded-Proto: https`). |
| `SOCLE_ALLOWED_HOSTS` | `forecast.exemple.fr` | Noms d'hôte acceptés (contre le « DNS rebinding »). |
| `SOCLE_ALLOWED_ORIGINS` | (vide) | Autres origines autorisées à écrire, s'il en faut ; la même origine passe toujours. |
| `SOCLE_TRUST_PROXY` | `1` si le proxy n'est pas sur la même machine | L'adresse du client est lue dans `X-Forwarded-For` (limitation des essais de connexion). |
| `SOCLE_TRUSTED_HOPS` | `1` (ou `2` derrière proxy frontal + `site-server.mjs`) | Nombre de sauts de proxy de confiance à retirer en fin de `X-Forwarded-For` (les adresses loopback terminales sont aussi ignorées). |
| `SOCLE_INSTANCE_ID` | `api-1`, `api-2`, … (défaut : `hostname:pid`) | Identifie la réplique dans les logs structurés et `CHUB.ADMIN.RUNTIME.LIRE`. |
| `SOCLE_DRAIN_MS` | `2000` en multi-instances (`0` par défaut) | Délai après passage de `/api/health` en `503 draining` (`x-socle-draining: 1`) avant fermeture TCP lors d'un `SIGTERM` (rolling restart sans coupure). |
| `SOCLE_LOG_JSON` / `SOCLE_LOG_LEVEL` | `1` / `info` (ou `warn`, `error`) | Active la journalisation structurée JSON (`ts`, `level`, `event`, `requestId`, `instanceId`, …) sur stdout/stderr avec filtrage de niveau et rédaction des secrets. |
| `SOCLE_METRICS_TOKEN` | jeton secret aléatoire (optionnel) | Autorise la collecte Prometheus `GET /metrics` par en-tête `Authorization: Bearer …` en plus d'une session administrateur. |
| `SOCLE_HOST` | `127.0.0.1` ou l'adresse privée | Jamais exposé directement : le proxy est devant. |
| `SOCLE_USE_MANIFEST` | `1` (automatique en `NODE_ENV=production` ou si `web/src/app` est absent) | Sert les applications autonomes et les routes d'introspection depuis `api/generated/socle-manifest.json` généré par `npm run build` / `npm run socle:manifest`. |
| `SOCLE_MAX_SSE` / `SOCLE_MAX_SSE_PER_USER` | `1000` / `10` (par défaut) | Plafonds de flux temps réel SSE (`/api/chub/flux`) par serveur et par utilisateur. Sur PostgreSQL, les changements sont relayés entre serveurs via `LISTEN`/`NOTIFY`. |
| `J1_ENABLE_RECETTE_RESET` | **absent** | La remise à zéro de recette n'existe pas en ligne. |
| `SOCLE_TOPOLOGIE_MODE` | `bi-jambe` (ou `jambe2-seule`) | Active le démarrage orchestré V2.0 (Jambe 1 `:3410`, Jambe 2 `:3420`, Moteur 2IAM `:3430`, Moteur Financement `:3440`). |
| `SOCLE_PG_URL_EXP` | `postgres://…` | Adresse PostgreSQL 17 dédiée à la Jambe 2 (`"Program"` + `"Operations"` ; repli sur `SOCLE_PG_URL` si même instance). |
| `SOCLE_MODE` | `jambe2-seule` (optionnel) | Démarre un processus `server.mjs` isolé sur le seul moteur d'exploitation Jambe 2. |
| `SOCLE_JAMBE1_LIVRAISON` | `demo` (défaut) ou `nue` | Mode de livraison fonctionnelle de la Jambe 1 (apps métier incluses ou socle nu). |
| `SOCLE_NUIT_CONTROLES_MINUTES` / `SOCLE_NUIT_PREPARATION_MINUTES` | `60` / `60` (par défaut) | Durée maximale, chaque nuit, du contrôle des résultats gardés et de leur préparation. Les profils modifiés le plus récemment passent d'abord ; le rapport de la nuit dit combien il en reste. |
| `SOCLE_SAUVEGARDES` | (vide) ou `non` | `non` coupe toutes les sauvegardes de la base : nuit, mises à jour, déploiement et Exploitation. Les contrôles faits sur la copie s'arrêtent aussi. Les données ne sont alors plus protégées. `npm run base:sauvegarder -- --forcer` en fait une quand même. |
| `SOCLE_CHUB_SERVI` | posé par `npm start` | Identifiant du CHUB dont le moteur de Financement autonome sert les comptes. Absent : le CHUB principal. |
| `SOCLE_FORGE_ESSAIS` | jamais en ligne | `1` autorise les essais de la Forge à écrire dans le dossier temporaire du système. Sans elle, une demande ne peut pas choisir où la Forge écrit. |

Le site (`scripts/site-server.mjs`) :
- `SOCLE_SITE_HOST` (`127.0.0.1` par défaut), `SOCLE_SITE_PORT` (`4300`) ;
- `SOCLE_API_UPSTREAMS` : liste d'instances API séparées par virgule (ex. `http://127.0.0.1:3410,http://127.0.0.1:3411`), avec répartition round-robin et bascule automatique sur panne ou `503 draining` ; repli sur `J1_API_PORT` (`3410`) si absent ;
- `SOCLE_PROXY_TIMEOUT_MS` (`30000` ms par défaut, désactivé sur `/api/chub/flux` SSE) et `SOCLE_UPSTREAM_COOLDOWN_MS` (`5000` ms) ;
- Compression statique automatique Brotli / gzip (`Vary: Accept-Encoding`) et sonde propre `GET /healthz` (`200` prêt, `503` en arrêt progressif).

## 3. Étapes

1. Créer la base PostgreSQL (17 recommandée, 16 minimum) et un rôle dédié, puis installer le schéma et tous les objets SQL avec `npm run base:installer` (et en topologie V2.0 : `npm run base:installer:jambe2`, `npm run base:installer:2iam`, `npm run base:installer:financement`, puis `npm run base:installer:chub` pour tout CHUB supplémentaire déclaré dans `chubs[]`, et `npm run topologie:verifier`) et contrôler avec `npm run base:verifier` (le site ne fait **aucune DDL** au démarrage et refuse une base non installée : erreur `BASE_NON_INSTALLEE`).
2. Reprendre la base du poste, si besoin : `pg_dump` sur le poste, `psql` (ou `pg_restore`) sur une base vide, puis `npm run base:mettre-a-jour` si la version d'installation a évolué, et `npm run base:preparer` pour préchauffer les lots de calcul.
3. Construire le site : `npm ci && npm ci --prefix web && npm run build` (produit `web/dist/` et `api/generated/socle-manifest.json`).
4. Lancer l'API (un ou plusieurs processus) et `node scripts/site-server.mjs` avec les variables ci-dessus, sous un
   superviseur (systemd, launchd, conteneur) qui redémarre en cas d'arrêt.
5. Créer le premier administrateur : `node api/scripts/make-admin.mjs <email>` (le compte doit exister).
6. Configurer le proxy : HTTPS, redirection HTTP → HTTPS, `X-Forwarded-For` et `X-Forwarded-Proto` transmis.
7. Contrôler les réglages avec `npm run deploy:check` (dans l'environnement de l'API), puis le site ouvert avec
   `npm run deploy:check -- https://forecast.exemple.fr` : variables, CSP et nonce, HSTS, santé, refus attendus. Avant toute livraison, la certification complète sur dossier de travail passe par `npm run livrer:certifier`.

## 4. Exploitation

- **Santé & rolling restart** :
  - `GET /healthz` sur `site-server.mjs` rend `200 {"status":"ok","upstreams":N,"healthy":M,…}` (`upstreams: 4, healthy: 4` en mode V2.0 `bi-jambe` nominal : pile `principal` + `F_` + `J2` + `2IAM`). Il expose la vue commune **`chubStacks`** (alignée avec `GET /api/topologie` et `npm run --silent topologie:verifier -- --json` : `configuredReplicas`, `replicas` actives, `financing` par pile) ainsi que `jambe1`, `jambe2`, `chubs.<id>` et `moteursAutonomes`. En cas d'arrêt d'une pile, `/healthz` peut répondre `503` dégradé avec `jambe2.ok: true`. Sous `npm start` (`scripts/chub-processes.mjs`), **tout processus `J1` (principal ou secondaire) et tout compagnon `F_` redémarre isolément après 5 secondes** sans interrompre `J2` ni les piles voisines ; `J2` et `2IAM` reçoivent la même URL de retour `SOCLE_BI_CHUB_URL`. En mise à jour progressive, installer les répondants d'identité (`J1` / CHUB) avant les clients (`J2` / Pivots).
  - `GET /api/health` sur chaque API rend `200 {"status":"ok",…}` si la base répond, `503 {"status":"draining",…}` (avec `x-socle-draining: 1`) dès réception de `SIGTERM`, et `503 {"status":"unavailable",…}` si PostgreSQL est injoignable.
  - `CHUB.ADMIN.RUNTIME.LIRE` via `POST /api/chub/demande` (réservé administrateur ; la route directe `GET /api/admin/runtime` est fermée en `404 horsChub`) expose `instanceId`, `draining`, les compteurs HTTP, la taille du cache LRU, les flux SSE actifs et l'état du pool PostgreSQL (`poolStats`).
  - Redémarrage sans coupure d'une réplique : envoyer `SIGTERM` à l'instance #1 (elle passe immédiatement en `503 draining`, `site-server.mjs` bascule sur #2, les requêtes en vol se terminent), redémarrer #1, vérifier `/api/health` → `200`, puis répéter sur #2.
  - Les deux serveurs règlent `keepAliveTimeout = 65 s` / `headersTimeout = 66 s` (au-dessus du défaut 60 s de nginx/Caddy/ALB) et exemptent `/api/chub/flux` des timeouts socket.
- **Journaux** : sortie standard et erreur, avec identifiant `x-request-id` par requête (format JSON structuré si `SOCLE_LOG_JSON=1`).
- **Sécurité des pages** : le site envoie une CSP (scripts, styles, appels et cadres du site seul), `X-Frame-Options`,
  `Referrer-Policy`, `Permissions-Policy`. L'API envoie ses propres en-têtes (voir `m_moteur/api/m_services/m_http.mjs`).
  Aucun script en ligne n'est accepté : le seul, celui de l'aperçu de la navigation, est autorisé par son empreinte
  SHA-256 (`shared/navigation-preview-csp.json`, partagé entre `scripts/site-server.mjs` et Angular). Si le proxy
  d'hébergement pose sa propre CSP, il doit reprendre celle de `site-server.mjs` telle quelle (empreinte comprise),
  sans rajouter `'unsafe-inline'`. Les balises `<style>` n'y passent qu'avec le **nonce de la page** : `site-server.mjs`
  en tire un neuf à chaque envoi de `index.html` (jamais mis en cache), l'écrit dans la CSP (`style-src-elem`) et sur
  `<app-root ngCspNonce>`, où Angular le lit pour les feuilles de ses composants. Un proxy qui mettrait la page en
  cache ou réécrirait la CSP casserait l'affichage : il doit transmettre les deux telles quelles. Seuls les attributs
  `style` restent permis (`style-src-attr`). Derrière un proxy HTTPS (`X-Forwarded-Proto: https`), le site envoie
  aussi `Strict-Transport-Security` (un an).
- **Connexion** : 8 échecs par identifiant ou par adresse en 15 minutes bloquent les essais suivants ; avec PostgreSQL,
  les compteurs sont dans la base (`M_limits`), communs à tous les serveurs. « Se déconnecter » révoque le jeton de
  l'appareil ; « se déconnecter partout » révoque tous les jetons du compte.

## 5. Vérifications avant ouverture

- `npm run deploy:check -- https://forecast.exemple.fr` fait les contrôles ci-dessous d'un coup.
- `curl -I https://forecast.exemple.fr/` montre `content-security-policy` (avec `'nonce-…'`), `strict-transport-security`
  et `x-frame-options`.
- Authentification CHUB obligatoire : `curl -X POST -H 'Content-Type: application/json' -d '{"demande":"CHUB.PILOTAGE.SYNTHESE.LIRE"}' https://forecast.exemple.fr/api/chub/demande` rend `401` (idem pour `CHUB.ADMIN.RUNTIME.LIRE`).
- Fermeture des routes directes hors CHUB : `curl https://forecast.exemple.fr/api/mon-projet-de-vie/summary`, `curl https://forecast.exemple.fr/api/changes` et `curl https://forecast.exemple.fr/api/admin/runtime` rendent `404` (`{"horsChub":true}`).
- Refus CSRF inter-origine via CHUB : `curl -X POST -H 'Origin: https://autre.exemple' -H 'Content-Type: application/json' -d '{"demande":"CHUB.SESSION.DECONNECTER"}' https://forecast.exemple.fr/api/chub/demande` rend `403`.
- `curl https://forecast.exemple.fr/api/health` et `curl https://forecast.exemple.fr/healthz` rendent `200`.


## Installation et mise à jour de la base

- Tout ce qui met en place la base est dans `base-de-donnees/` (voir [son README](../base-de-donnees/README.md)). Le site ne fait aucune DDL : il refuse de démarrer sur une base qui n'a pas été installée par les scripts du dépôt (erreur `BASE_NON_INSTALLEE`, avec la commande à lancer).
- Base neuve : `npm run base:installer` (et `npm run base:installer:chub` pour les CHUB supplémentaires de `chubs[]`). Base existante, quand la base change : arrêter toutes les API (tous les CHUB, réplicas, Jambe 2 et moteurs autonomes), `npm run base:mettre-a-jour` (sauvegarde `pg_dump`, base neuve installée par les scripts à jour, données du site **et de tous les CHUB partageant cette base** rechargées et comparées ligne à ligne, échange des noms ; l'ancienne base est gardée sous `<base>_avant_<date>` — pour un CHUB sur base dédiée, lancer `npm run base:mettre-a-jour -- --url <adresse>`), puis redémarrer les API.
- Les colonnes métier sont typées (`date`, `timestamptz`, `bigint`, `integer`, sinon `text`, `numeric`, `boolean`, `jsonb` ; voir FORECAST-SQL.md). Toutes les collections du socle et des applications autonomes sont déclarées dans `base-de-donnees/schema/declarations.mjs` ; `api/test/pg-schema-sync.test.mjs` vérifie en CI que les flux critiques n'écrivent aucun champ non déclaré.

## Artefacts de production, sauvegardes et observabilité

- **Conteneurisation** : `Dockerfile` multi-étapes (Node 22 Alpine, utilisateur non-root `node`, `SOCLE_USE_MANIFEST=1`, `HEALTHCHECK` sur `/api/health`) et `.dockerignore`. Base PostgreSQL 16 jetable pour les tests locaux : `docker-compose.test.yml`.
- **Déploiement systemd & proxy inverse** : modèles prêts à l’emploi dans `deploy/` (`site.env.example`, `rjs-forecast-api@.service`, `rjs-forecast-site.service`, `rjs-forecast-preparer-nuit.service`, `rjs-forecast-preparer-nuit.timer`, `Caddyfile`, `nginx.conf` avec `X-Accel-Buffering: no` sur `/api/chub/flux`).
- **Chaîne certifiée & déploiement unifié (`scripts/livraison/`)** :
  - `npm run livrer:certifier` : porte sécurité (0 secret suivi, garde `site.env`, `npm audit --omit=dev`, 0 lien mort), garde-fous statiques, base vierge, tests API/Web, build, seeds et E2E (`--clean-room` pour enchaîner la certification boîte noire).
  - `npm run livrer:certifier-installation` : export boîte noire (`git archive`), `npm ci` frais, base vierge + répétition de migration témoin (`rechargerDepuis`), `build`, `deploy:check`, boot réel `start:production` (`SOCLE_AUTH=required`, `SOCLE_USE_MANIFEST=1`, 12 sondes HTTP + `e2e:auth`), et émission de `.livraison/attestation-livraison.json` scellée SHA-256 (exécutée sur chaque PR en CI dans le job `clean-room`).
  - `npm run livrer:version` : publie la version de `package.json` sur GitHub (étiquette `vX.Y.Z`, notes de `docs/VERSION-<version>.md`). Pour sortir une version, changer le numéro dans `package.json` et `package-lock.json` et écrire ses notes dans une PR ; GitHub publie après la fusion, une fois les contrôles verts. Une version sans notes fait échouer la PR, une version déjà publiée n'est jamais modifiée.
  - `npm run livrer:deployer -- --source <local|github> --cible <mac|serveur>` vérifie les prérequis, sauvegarde la base et contrôle la version avant de décider de la migration. Utiliser `--a-blanc` pour examiner le plan sans déployer. Dans ce mode la source GitHub est représentée par le commit local, sans contact avec le serveur distant.
  - La certification, y compris `--rapide`, demande une base dédiée dans `SOCLE_PG_URL_ESSAIS`. Seul `--securite` fonctionne sans base. Une panne du registre npm bloque la certification. La CI conserve dans le même artefact l’archive et l’attestation. Le travail d’installation en CI utilise `--sans-e2e`, les scénarios navigateur étant exécutés séparément.
  - Utiliser un paquet de provenance connue. Les empreintes SHA-256 permettent de détecter une altération, elles ne prouvent pas l’identité de l’émetteur. Une livraison locale exige le paquet et son attestation. Pour GitHub, fournir `--attestation chemin/attestation-livraison.json` pour exiger le commit certifié.
  - Sous Linux, installer les unités systemd du dossier `deploy/` et recharger systemd avant la première bascule. Elles visent `/opt/rjs-forecast/current`, avec la configuration dans `/opt/rjs-forecast/shared/api/data/site.env`. Adapter les chemins des unités si le dossier change. Le déploiement contrôle le répertoire des unités, prend un verrou et remplace atomiquement le lien `current`.
  - Sur Mac, garder le dépôt cible propre, avec son propre `api/data/site.env`. Seuls les processus du site de production reconnus dans ce dossier peuvent être arrêtés. Un port occupé par un autre programme bloque le déploiement.
  - **En cas d’échec**, les services doivent rester arrêtés tant que la version du code et celle de la base divergent. Le retour automatique de base se limite aux contrôles qui suivent immédiatement une migration, avant l’ouverture du site. Il vérifie les identifiants des deux bases, les versions, le journal, les révisions et les compteurs d’écriture. Toute activité détectée interrompt la reprise automatique. Les deux bases sont conservées. Après un redémarrage, comparer les données et reprendre manuellement les écritures éventuelles avant de choisir la base à rétablir. Sur Mac, seule une mise à jour Git peut rétablir automatiquement le code précédent. Une extraction locale demande une reprise manuelle.
- **Sauvegarde, restauration & entretien nocturne PostgreSQL** :
  - Sur le Mac : `npm run base:sauvegarder` (aussi lancé à chaque déploiement) produit un `.dump` et son empreinte. `npm run base:eprouver` en restaure un dans une base jetable et compare toutes les tables. Copie sur un disque externe chiffré possible, si `SOCLE_SAUVEGARDE_EXTERNE` est réglée (`npm run base:copier` rattrape les copies manquées). Restaurer ou annuler une mise à jour : [guide de sauvegarde et de retour arrière](SAUVEGARDE-ET-RETOUR-ARRIERE.md). Le format est celui de `restore-pg.sh`.
  - Sauvegarde compressée + empreinte SHA-256 + rétention : `SOCLE_PG_URL=postgres://... BACKUP_DIR=/var/backups/rjs-forecast ./deploy/backup-pg.sh`.
  - Restauration vers une cible dédiée (fichier compagnon `.sha256` obligatoire, transaction unique, contrôle `M_tables`/`M_partitions` + `base:verifier`) : `TARGET_PG_URL=postgres://... ./deploy/restore-pg.sh <fichier.dump>`.
  - Préparation nocturne à chaud des 4 lots (`PROC_CL_lot`, `PROC_FN_lot`, `PROC_MB_lot`, `PROC_MP_lot`) + purge de `M_runs` (> 30 jours) et des caches orphelins : `SOCLE_PG_URL=postgres://... RETENTION_DAYS=30 ./deploy/preparer-nuit.sh` (planifiable via `deploy/rjs-forecast-preparer-nuit.timer` sous Linux `systemd`).
  - Sur le Mac, `npm run mac:automatismes -- --installer` pose deux agents `launchd` de session, aux chemins du poste : l'ouverture du site à l'ouverture de session, et le travail de la nuit (`npm run nuit`, 3 h 30) qui sauvegarde, restaure la sauvegarde dans une base jetable, compare toutes les tables, contrôle l'intégrité de tous les profils et prépare les calculs. Bilan dans `api/data/nuit.json`, lu par Réglages › État du site. Journaux dans `~/Library/Logs/rjs-forecast/`.
- **Rotation de secret sans déconnexion** : renseigner l’ancien secret dans `SOCLE_AUTH_SECRET_PREVIOUS` et le nouveau dans `SOCLE_AUTH_SECRET` sur toutes les instances ; les jetons existants restent vérifiés pendant la transition, puis retirer `SOCLE_AUTH_SECRET_PREVIOUS` après expiration du TTL de session.
- **Profil Cas A haute concurrence (`CA-01` + `CA-06` + `CA-07`)** :
  - Manifeste prêt à l'emploi : `deploy/examples/forecast-instance.cas-a-intensif.yaml` (`npm run instance:setup -- --valider deploy/examples/forecast-instance.cas-a-intensif.yaml` ou `--generer ... --sortie <dir>`).
  - **PgBouncer 1.21+ (`postgresql.pgbouncer`)** : génère automatiquement `pgbouncer/pgbouncer.ini` (`pool_mode = transaction`, `track_extra_parameters = search_path` pour préserver `-c search_path=` de `m_sgbd.mjs`, `max_prepared_statements = 200`, `max_db_connections`), `pgbouncer/userlist.txt.template` (zéro secret en clair), l'unité `systemd/rjs-forecast-pgbouncer.service` (`M3`) ou le service `pgbouncer` (`M4`). Les processus CHUB utilisent `SOCLE_PG_URL` (port PgBouncer `:6432`) tandis que les opérations DDL / sauvegardes / `nuit.mjs` utilisent `SOCLE_PG_URL_DIRECT` (port PG `:5432`).
  - **Groupes CHUB typés (`replicaPools`)** : permet de dédier des répliques `tier: "protected"` sur une même pile applicative sans fuite depuis le groupe `standard`.
  - **Single-flight en vol (`SOCLE_SINGLE_FLIGHT=1`, désactivable via `0`)** : fusionne en vol les lectures CHUB JSON strictement identiques d'un même appelant, sans cache persistant.
- **Observabilité & métriques** :
  - Journaux JSON structurés (`SOCLE_LOG_JSON=1`, `SOCLE_LOG_LEVEL=info|warn|error`, rédaction automatique des champs sensibles) corrélés par `x-request-id` et W3C `traceparent`.
  - Supervision opérationnelle `CHUB.ADMIN.RUNTIME.LIRE` via `POST /api/chub/demande` (réservée administrateur ; `GET /api/admin/runtime` direct fermé en `404`) : statut, `engine`, `auth`, `sse`, `store`, `pg` (`poolStats`) et **`cacheSql`** (`empreintes`, `lancements`, `tuplesMorts`, `tailleOctets`).
  - Exposition Prometheus `GET /metrics` (compteurs HTTP, histogramme de latence, SSE actifs, cache LRU, pool PG, état `LISTEN` et métriques `rjs_moteur_*`), protégée par session admin ou jeton Bearer `SOCLE_METRICS_TOKEN`, complétée par l'exporteur MCO `npm run mco:exporter` (`scripts/exploitation/rjs-mco-exporter.mjs`, port `9410`, 10 séries `rjs_mco_*`) et les 5 sondes synthétiques `npm run probe:uptime` (`scripts/exploitation/rjs-probe-uptime.mjs`).
