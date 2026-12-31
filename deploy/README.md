# Déploiement Cloud & Auto-hébergement — RJS Forecast

Ce dossier rassemble la pile prête à l'emploi pour déployer RJS Forecast en ligne (TLS automatique, PostgreSQL 17, conteneurs non-root en lecture seule, authentification exigée + 2FA TOTP, corrélation `x-request-id` → PostgreSQL, métriques Prometheus & tableau de bord Grafana).

## 1. Démarrage rapide Docker Compose (Caddy TLS + PG 17 + API + Site)

```bash
cp deploy/site.env.example deploy/.env.prod
# Renseigner dans deploy/.env.prod :
#   DOMAIN=forecast.votre-domaine.fr
#   POSTGRES_PASSWORD=<mot-de-passe-fort>
#   SOCLE_AUTH_SECRET=$(openssl rand -base64 32)
#   SOCLE_METRICS_TOKEN=$(openssl rand -hex 24)

docker compose -f deploy/docker-compose.prod.yml --env-file deploy/.env.prod up -d --build
docker compose -f deploy/docker-compose.prod.yml exec api node m_moteur/base-de-donnees/m_installer.mjs
node scripts/deploy-check.mjs https://forecast.votre-domaine.fr
```

## 2. Sécurité & Double Authentification (2FA TOTP)

- En production (`SOCLE_AUTH=required`), les sessions reposent sur des cookies `HttpOnly` + `Secure` + `SameSite=Lax` signés HMAC-SHA256 (`SOCLE_AUTH_SECRET`).
- Chaque utilisateur peut activer la **2FA TOTP (RFC 6238)** depuis `/account` (`CHUB.SESSION.TOTP.PREPARER` → `CHUB.SESSION.TOTP.ACTIVER`), compatible avec toutes les applications d'authentification (Google Authenticator, 1Password, Authy, KeePassXC), avec 8 codes de secours à usage unique hachés SHA-256.

## 3. Observabilité & Corrélation `x-request-id` → PostgreSQL

- Chaque requête HTTP reçoit ou propage un en-tête `x-request-id` et un `traceparent` W3C.
- Ce `x-request-id` est automatiquement injecté dans les logs JSON (`SOCLE_LOG_JSON=1`) et dans le paramètre local PostgreSQL `application_name` (`rjs:<reqId>`) sur chaque transaction SQL (`UniteSql` & `readPartition`), ce qui permet de relier directement une lenteur ou un verrou `pg_stat_activity` à sa requête CHUB.
- Les métriques Prometheus (`GET /metrics`, protégées par `Authorization: Bearer $SOCLE_METRICS_TOKEN` ou session admin) alimentent directement le tableau de bord [`deploy/grafana-dashboard-chub.json`](./grafana-dashboard-chub.json).
