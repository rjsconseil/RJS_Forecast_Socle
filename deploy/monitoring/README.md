# Pile d'Observabilité RJS Forecast (`OBS-01`, `OBS-02`, `OBS-04`, `OBS-05`)

Pile complète prête à démarrer aux côtés de [`deploy/docker-compose.prod.yml`](../docker-compose.prod.yml) :

- **Prometheus** (`127.0.0.1:9090`, rétention `30d`, scrape `15 s` API `/metrics` via `bearer_token_file`, `60 s` `rjs-mco-exporter` + `blackbox_exporter`) ;
- **Alertmanager** (`127.0.0.1:9093`, routage P1 Critical / P2 Warning / P3 Info, 12 règles officielles dans [`alerts-forecast.yml`](./alerts-forecast.yml)) ;
- **Grafana** (`127.0.0.1:3000`, datasources Prometheus + Loki provisionnées + 4 tableaux de bord prêts à l'emploi dans [`dashboards/`](./dashboards/)) ;
- **Exporteurs** : `postgres_exporter`, `node_exporter`, `blackbox_exporter`, et l'exporteur MCO maison `npm run mco:exporter` (`127.0.0.1:9410`) ;
- **Journaux structurés corrélés** : **Loki** (`127.0.0.1:3100`) + **Grafana Alloy** ([`loki/alloy-config.river`](./loki/alloy-config.river)) reliant `reqId` / `traceId` à PostgreSQL `application_name = rjs:<reqId>`.

## Démarrage rapide

```bash
# 1. Créer le fichier secret du jeton /metrics (hors Git, chmod 0600)
mkdir -p deploy/monitoring/secrets
printf '%s' "$SOCLE_METRICS_TOKEN" > deploy/monitoring/secrets/socle_metrics_token
chmod 0600 deploy/monitoring/secrets/socle_metrics_token

# 2. Démarrer l'exporteur MCO (sur l'hôte ou en service systemd)
npm run mco:exporter &

# 3. Démarrer la pile d'observabilité
GRAFANA_ADMIN_PASSWORD="$(openssl rand -base64 24)" \
  docker compose -f deploy/docker-compose.prod.yml -f deploy/monitoring/docker-compose.monitoring.yml --env-file deploy/.env.prod up -d

# 4. Vérifier les 5 sondes synthétiques
npm run probe:uptime -- --url http://127.0.0.1:4300 --once
```
