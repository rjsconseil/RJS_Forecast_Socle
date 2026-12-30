---
titre: Santé PostgreSQL 17 live et corrélation x-request-id
chapeau: Comment EP_PRF surveille le cache tampon, les tuples morts MVCC et l’autovacuum de PostgreSQL 17, et relie toute requête HTTP à son PID SQL actif.
pieces: EP_PRF_sql_health, EP_SUP_snapshots
---

## Relevés de santé PostgreSQL 17 (`EP_PRF_sql_health`)

La table `"Operations"."EP_PRF_sql_health"` (nature `ep_prf_sql_health`, préfixe **`epq`**) conserve l’historique de santé interne du moteur PostgreSQL 17 pour chaque instance. Elle est alimentée automatiquement à chaque capture de supervision (`CHUB.EXP.SUPERVISION.CAPTURER`) et consultée en direct avec un relevé frais via **`CHUB.EXP.PERF.SQL_SANTE.LIRE`** (`GET /api/exp/perf/sql-sante`).

| Colonne `EP_PRF_sql_health` | Type | Indicateur observé & seuil d’attention |
| --- | --- | --- |
| `cacheHitPctX100` | `int>=0` | Ratio de succès du cache tampon en centièmes de pourcent (`9950` = `99,50 %` · warn `< 99 %`, crit `< 95 %`) |
| `dbSizeMb` | `int>=0` | Taille totale de la base en mégaoctets (suivi de croissance volumétrique) |
| `activeConns` / `maxConns` | `int>=0` | Connexions actives face au plafond `max_connections` (détection de saturation) |
| `deadTuplesTotal` | `int>=0` | Cumul des tuples morts MVCC en attente d’autovacuum (warn `> 50 000`, crit `> 200 000`) |
| `topBloat` | `jsonb` | Classement des tables les plus chargées en tuples morts et dates de dernier `autovacuum` / `analyze` |
| `topQueries` | `jsonb` | Requêtes actives ou coûteuses remontées par l’observabilité lecture seule |

La demande `lireSqlSante` renvoie à la fois le cliché **`live`** fraîchement interrogé via `observabilite.pgSante()` et l’**`historique`** des 30 derniers relevés triés par `capturedAt DESC`, permettant d’identifier immédiatement une dérive progressive du bloat ou une chute de `cacheHitPct`.

:::note Pont direct avec les alertes `EP_SUP`
La fonction `FUNC_EP_SUP_evaluer_alertes` (`RJSF-J2-EP-07`) relit directement la dernière ligne de `EP_PRF_sql_health` pour évaluer les métriques `rjs_sql_dead_tuples` (runbook `I-12`) et `rjs_pg_cache_hit_pct` (runbook `I-09`), sans dupliquer les requêtes système PostgreSQL.
:::

## Corrélation HTTP ↔ PostgreSQL par `x-request-id`

Lorsqu’une requête lente ou un blocage survient sur le bus CHUB, l’opérateur a besoin d’identifier en quelques secondes la requête SQL exacte correspondante. L’outil `EP_PRF` implémente cette corrélation de bout en bout via **`CHUB.EXP.PERF.REQID.RECHERCHER`** (`GET /api/exp/perf/reqid?reqId=...`) :

1. **Normalisation du motif** : le service nettoie un éventuel préfixe `rjs:` sur `reqId` et construit le motif canonique `applicationNamePattern = 'rjs:<reqId>'` (ou `'rjs:*'` en mode exploration libre).
2. **Interrogation live de `pg_stat_activity`** : via le pont sécurisé `observabilite.pgActivite(reqId)`, le serveur renvoie les sessions PostgreSQL actives dont `application_name` correspond à l’identifiant HTTP `x-request-id`, exposant le PID, l’état (`active`, `idle in transaction`), l’événement d’attente (`wait_event_type`) et l’extrait de requête.
3. **Croisement historique avec `EP_SUP_snapshots`** : en parallèle, le service filtre les 15 derniers instantanés de supervision dont `rawMetrics` mentionne le `reqId`, reliant la trace SQL à l’état mémoire/pool du processus au moment de l’incident.

Cette corrélation accélère directement l’étape 1 du runbook **`I-09` (Performances PostgreSQL / saturation pool)** en évitant toute pêche aveugle dans les journaux.
