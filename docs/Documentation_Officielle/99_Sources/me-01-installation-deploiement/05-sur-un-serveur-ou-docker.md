---
titre: Sur un serveur ou dans Docker
chapeau: Le site et le serveur restent sur un réseau privé. Seul le proxy est ouvert à internet, en HTTPS.
---
{{figure: enLigne | Une installation en ligne, forme regroupée :: Le second exemplaire du serveur permet de redémarrer sans coupure.}}

## Serveur Linux

1. Créer le compte `rjs` et le dossier `/opt/rjs-forecast/` avec `releases/` et `shared/api/data/`.
2. Créer le rôle et la base PostgreSQL, puis `shared/api/data/site.env`.
3. Copier les unités de `deploy/` dans `/etc/systemd/system/` et les activer : `rjs-forecast-api@3410`, `rjs-forecast-api@3411`, `rjs-forecast-site`.
4. Régler le proxy à partir de `deploy/Caddyfile` (certificat automatique) ou `deploy/nginx.conf`.
5. Déployer depuis son poste :

```bash
npm run livrer:deployer -- --source github --cible serveur \
  --hote rjs@serveur.exemple.fr --dossier /opt/rjs-forecast \
  --instances-api 3410,3411 --url-publique https://forecast.exemple.fr
```

Chaque version va dans son dossier. Le lien `current` bascule d'un coup vers la nouvelle.

## Docker

```bash
cp deploy/site.env.example deploy/.env.prod && chmod 600 deploy/.env.prod
docker compose -f deploy/docker-compose.prod.yml --env-file deploy/.env.prod up -d --build
docker compose -f deploy/docker-compose.prod.yml exec api npm run base:installer
```

Quatre conteneurs : PostgreSQL 17, le serveur, le site et Caddy. Seul Caddy ouvre des ports, 80 et 443.

## Ce que le proxy doit respecter

- Transmettre `X-Forwarded-For` et `X-Forwarded-Proto`.
- Ne pas mettre `index.html` en cache et ne pas réécrire la règle de sécurité (`Content-Security-Policy`).
- Ne pas retenir le flux `/api/chub/flux` : `flush_interval -1` avec Caddy, `proxy_buffering off` avec nginx.
- Ne jamais ouvrir `/metrics` à internet.
