# Mise en ligne de RJS Forecast

Ce guide décrit la mise en ligne du socle : l'API (`api/src/server.mjs`), le site construit (`scripts/site-server.mjs`)
et une base PostgreSQL, derrière un proxy d'hébergement qui porte le HTTPS. Sur le poste de travail, rien de cela n'est
nécessaire : `npm start` suffit (mode local, base PostgreSQL du poste, écoute sur le poste seul). PostgreSQL est le seul
moteur, sur le poste comme en ligne.

## 1. Schéma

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
                                 PostgreSQL (SOCLE_PG_URL, LISTEN/NOTIFY + PARAM_limites)
```

Le site et l'API sont servis sous **la même origine** : le cookie de session (`HttpOnly`, `SameSite=Lax`) et le
contrôle d'origine de l'API fonctionnent sans réglage CORS.

## 2. Variables de l'API

| Variable | Valeur en ligne | Pourquoi |
|---|---|---|
| `SOCLE_AUTH` | `required` | Seul un jeton signé donne un user ; l'en-tête `x-user-id` est ignoré. |
| `SOCLE_PG_URL` | `postgres://…` | Adresse de la base, obligatoire (`SOCLE_PG_POOL` : connexions par serveur, 10 par défaut). Plusieurs serveurs partagent la même base. |
| `SOCLE_AUTH_SECRET` | 32 caractères au moins, **le même pour tous les serveurs** (`openssl rand -base64 32`) | Signature des jetons. Exigé au démarrage en `required`. |
| `SOCLE_COOKIE_SECURE` | `1` | Cookie de session envoyé en HTTPS seulement (déduit aussi de `X-Forwarded-Proto: https`). |
| `SOCLE_ALLOWED_HOSTS` | `forecast.exemple.fr` | Noms d'hôte acceptés (contre le « DNS rebinding »). |
| `SOCLE_ALLOWED_ORIGINS` | (vide) | Autres origines autorisées à écrire, s'il en faut ; la même origine passe toujours. |
| `SOCLE_TRUST_PROXY` | `1` si le proxy n'est pas sur la même machine | L'adresse du client est lue dans `X-Forwarded-For` (limitation des essais de connexion). |
| `SOCLE_TRUSTED_HOPS` | `1` (ou `2` derrière proxy frontal + `site-server.mjs`) | Nombre de sauts de proxy de confiance à retirer en fin de `X-Forwarded-For` (les adresses loopback terminales sont aussi ignorées). |
| `SOCLE_INSTANCE_ID` | `api-1`, `api-2`, … (défaut : `hostname:pid`) | Identifie la réplique dans les logs structurés et `GET /api/admin/runtime`. |
| `SOCLE_DRAIN_MS` | `2000` en multi-instances (`0` par défaut) | Délai après passage de `/api/health` en `503 draining` (`x-socle-draining: 1`) avant fermeture TCP lors d'un `SIGTERM` (rolling restart sans coupure). |
| `SOCLE_LOG_JSON` | `1` en production | Active la journalisation structurée JSON (`ts`, `level`, `event`, `requestId`, `instanceId`, …) sur stdout/stderr. |
| `SOCLE_HOST` | `127.0.0.1` ou l'adresse privée | Jamais exposé directement : le proxy est devant. |
| `SOCLE_USE_MANIFEST` | `1` (automatique en `NODE_ENV=production` ou si `web/src/app` est absent) | Sert les applications autonomes et les routes d'introspection depuis `api/generated/socle-manifest.json` généré par `npm run build` / `npm run socle:manifest`. |
| `SOCLE_MAX_SSE` / `SOCLE_MAX_SSE_PER_USER` | `1000` / `10` (par défaut) | Plafonds de flux temps réel SSE (`/api/changes`) par serveur et par utilisateur. Sur PostgreSQL, les changements sont relayés entre serveurs via `LISTEN`/`NOTIFY`. |
| `J1_ENABLE_RECETTE_RESET` | **absent** | La remise à zéro de recette n'existe pas en ligne. |

Le site (`scripts/site-server.mjs`) :
- `SOCLE_SITE_HOST` (`127.0.0.1` par défaut), `SOCLE_SITE_PORT` (`4300`) ;
- `SOCLE_API_UPSTREAMS` : liste d'instances API séparées par virgule (ex. `http://127.0.0.1:3410,http://127.0.0.1:3411`), avec répartition round-robin et bascule automatique sur panne ou `503 draining` ; repli sur `J1_API_PORT` (`3410`) si absent ;
- `SOCLE_PROXY_TIMEOUT_MS` (`30000` ms par défaut, désactivé sur `/api/changes` SSE) et `SOCLE_UPSTREAM_COOLDOWN_MS` (`5000` ms) ;
- Compression statique automatique Brotli / gzip (`Vary: Accept-Encoding`) et sonde propre `GET /healthz` (`200` prêt, `503` en arrêt progressif).

## 3. Étapes

1. Créer la base PostgreSQL (16 ou plus) et un rôle dédié. Les tables se créent au premier démarrage.
2. Reprendre la base du poste, si besoin : `pg_dump` sur le poste, `psql` (ou `pg_restore`) sur le serveur.
3. Construire le site : `npm ci && npm ci --prefix web && npm run build`.
4. Lancer l'API (un ou plusieurs processus) et `node scripts/site-server.mjs` avec les variables ci-dessus, sous un
   superviseur (systemd, conteneur) qui redémarre en cas d'arrêt.
5. Créer le premier administrateur : `node api/scripts/make-admin.mjs <email>` (le compte doit exister).
6. Configurer le proxy : HTTPS, redirection HTTP → HTTPS, `X-Forwarded-For` et `X-Forwarded-Proto` transmis.
7. Contrôler les réglages avec `npm run deploy:check` (dans l'environnement de l'API), puis le site ouvert avec
   `npm run deploy:check -- https://forecast.exemple.fr` : variables, CSP et nonce, HSTS, santé, refus attendus.

## 4. Exploitation

- **Santé & rolling restart** :
  - `GET /healthz` sur `site-server.mjs` rend `200 {"status":"ok","upstreams":N,"healthy":M}` (`503` en arrêt).
  - `GET /api/health` sur chaque API rend `200 {"status":"ok",…}` si la base répond, `503 {"status":"draining",…}` (avec `x-socle-draining: 1`) dès réception de `SIGTERM`, et `503 {"status":"unavailable",…}` si PostgreSQL est injoignable.
  - `GET /api/admin/runtime` (réservé administrateur) expose `instanceId`, `draining`, les compteurs HTTP, la taille du cache LRU, les flux SSE actifs et l'état du pool PostgreSQL (`poolStats`).
  - Redémarrage sans coupure d'une réplique : envoyer `SIGTERM` à l'instance #1 (elle passe immédiatement en `503 draining`, `site-server.mjs` bascule sur #2, les requêtes en vol se terminent), redémarrer #1, vérifier `/api/health` → `200`, puis répéter sur #2.
  - Les deux serveurs règlent `keepAliveTimeout = 65 s` / `headersTimeout = 66 s` (au-dessus du défaut 60 s de nginx/Caddy/ALB) et exemptent `/api/changes` des timeouts socket.
- **Journaux** : sortie standard et erreur, avec identifiant `x-request-id` par requête (format JSON structuré si `SOCLE_LOG_JSON=1`).
- **Sécurité des pages** : le site envoie une CSP (scripts, styles, appels et cadres du site seul), `X-Frame-Options`,
  `Referrer-Policy`, `Permissions-Policy`. L'API envoie ses propres en-têtes (voir `api/src/http.mjs`).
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
  les compteurs sont dans la base (`PARAM_limites`), communs à tous les serveurs. « Se déconnecter » révoque le jeton de
  l'appareil ; « se déconnecter partout » révoque tous les jetons du compte.

## 5. Vérifications avant ouverture

- `npm run deploy:check -- https://forecast.exemple.fr` fait les contrôles ci-dessous d'un coup.
- `curl -I https://forecast.exemple.fr/` montre `content-security-policy` (avec `'nonce-…'`), `strict-transport-security`
  et `x-frame-options`.
- `curl https://forecast.exemple.fr/api/bpm/summary` rend `401`.
- `curl -X POST -H 'Origin: https://autre.exemple' https://forecast.exemple.fr/api/auth/logout` rend `403`.
- `curl https://forecast.exemple.fr/api/health` rend `200`.


## Migration PostgreSQL vers les colonnes métier

- Le script `node api/scripts/pg-payload-columns.mjs` ajoute et remplit les colonnes à partir des tables historiques. Utiliser `SOCLE_PG_URL` pour cibler explicitement la base voulue. Le moteur historique continue de lire et écrire `data` pendant cette étape.
- Pour la bascule, faire une sauvegarde et arrêter l’ensemble des API de l’ancienne version. Le premier démarrage de la nouvelle version rattrape les dernières écritures historiques, vérifie les valeurs, transfère les index de recherche et supprime `data` dans une transaction. Redémarrer les autres API avec la même version.
- Les bases déjà basculées gardaient une archive `data_obsolete` : au démarrage, elle est supprimée table par table quand chaque clé a sa colonne et que chaque ligne a la même valeur en colonne ou une révision plus récente ; sinon elle est gardée et signalée (`pg.data_obsolete.gardee` dans le journal). Faire une sauvegarde (`pg_dump`) avant la mise à jour. Les écritures utilisent les colonnes métier. Les clés qui entrent en collision avec une colonne technique portent un préfixe `data_` et leur nom d’origine est conservé en commentaire. Les scalaires homogènes sont stockés avec leur type métier : `date` pour un jour, `timestamptz` pour un horodatage, `bigint` pour des centimes ou une révision, sinon `text`, `numeric` ou `boolean` (voir FORECAST-SQL.md, « Types des champs ») ; une base existante est convertie au premier démarrage, après contrôle de chaque valeur. Les structures et champs de types variables utilisent leur propre colonne `jsonb`.
- Toutes les collections du socle et des applications autonomes sont déclarées dans `api/src/socle/data/engines/pg-schema.mjs` et contrôlées en CI par `api/test/pg-schema-sync.test.mjs` (garantie zéro `ALTER TABLE` runtime sous verrou exclusif lors des écritures).

## Artefacts de production, sauvegardes et observabilité

- **Conteneurisation** : `Dockerfile` multi-étapes (Node 22 Alpine, utilisateur non-root `node`, `SOCLE_USE_MANIFEST=1`, `HEALTHCHECK` sur `/api/health`) et `.dockerignore`. Base PostgreSQL 16 jetable pour les tests locaux : `docker-compose.test.yml`.
- **Déploiement systemd & proxy inverse** : modèles prêts à l’emploi dans `deploy/` (`site.env.example`, `rjs-forecast-api@.service`, `rjs-forecast-site.service`, `Caddyfile`, `nginx.conf` avec `X-Accel-Buffering: no` sur `/api/changes`).
- **Sauvegarde & restauration PostgreSQL** :
  - Sauvegarde compressée + empreinte SHA-256 + rétention : `SOCLE_PG_URL=postgres://... BACKUP_DIR=/var/backups/rjs-forecast ./deploy/backup-pg.sh`.
  - Restauration vérifiée (transaction unique + contrôle `PARAM_tables`/`PARAM_partitions`) : `TARGET_PG_URL=postgres://... ./deploy/restore-pg.sh <fichier.dump>`.
- **Rotation de secret sans déconnexion** : renseigner l’ancien secret dans `SOCLE_AUTH_SECRET_PREVIOUS` et le nouveau dans `SOCLE_AUTH_SECRET` sur toutes les instances ; les jetons existants restent vérifiés pendant la transition, puis retirer `SOCLE_AUTH_SECRET_PREVIOUS` après expiration du TTL de session.
- **Observabilité & métriques** :
  - Journaux JSON structurés (`SOCLE_LOG_JSON=1`, `SOCLE_LOG_LEVEL=info|warn|error`, rédaction automatique des champs sensibles) corrélés par `x-request-id` et W3C `traceparent`.
  - Exposition Prometheus `GET /metrics` (compteurs HTTP, histogramme de latence, SSE actifs, cache LRU, pool PG et état `LISTEN`), protégée par session admin ou jeton Bearer `SOCLE_METRICS_TOKEN`.
