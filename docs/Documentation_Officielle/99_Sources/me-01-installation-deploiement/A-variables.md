---
titre: Les variables d'environnement
chapeau: Les plus utiles, par sujet. La liste complète, tirée du code, est dans le répertoire des objets.
---
| Sujet | Variable | Par défaut | Rôle |
|---|---|---|---|
| Base | `SOCLE_PG_POOL` | 10 | Connexions par programme |
| Base | `SOCLE_PARTITION_CACHE` | 64 | Profils gardés en mémoire, 2,5 à 4 Mo chacun |
| Base | `SOCLE_PG_URL_ESSAIS` | vide | Base des tests, jamais celle du site |
| Programmes | `SOCLE_TOPOLOGIE_MODE` | celui de la topologie | `bi-jambe`, `jambe2-seule`, `jambe1-seule` |
| Programmes | `SOCLE_JAMBE1_LIVRAISON` | `demo` | `nue` : livrer sans les applications métier |
| Programmes | `SOCLE_J1_INSTANCES` | 1 | Répliques du CHUB principal |
| Programmes | `SOCLE_INSTANCE_ID` | nom et numéro | Nom du programme dans les journaux |
| Programmes | `SOCLE_API_UPSTREAMS` | vide | Forme regroupée : liste des serveurs |
| Programmes | `SOCLE_DRAIN_MS` | 0 | Délai d'arrêt en douceur |
| Site | `SOCLE_SITE_HOST`, `SOCLE_SITE_PORT` | `127.0.0.1`, 4300 | Adresse du site |
| Limites | `SOCLE_CHUB_RATE_LIMIT` | 600 par minute | Débit, quand la connexion est exigée |
| Limites | `SOCLE_MAX_SSE`, `SOCLE_MAX_SSE_PER_USER` | 1000, 10 | Flux ouverts |
| Suivi | `SOCLE_LOG_JSON`, `SOCLE_LOG_LEVEL` | 0, `info` | Journaux |
| Suivi | `SOCLE_METRICS_TOKEN` | vide | Accès aux mesures |
| Nuit | `SOCLE_SAUVEGARDES` | vide | `non` coupe toutes les sauvegardes |
| Nuit | `SOCLE_SAUVEGARDE_EXTERNE` | vide | Dossier d'un disque chiffré |
| Nuit | `SOCLE_NUIT_CONTROLES_MINUTES`, `SOCLE_NUIT_PREPARATION_MINUTES` | 60, 60 | Durée maximale de chaque étape |
