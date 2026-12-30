---
titre: Simulateur capacitaire SQL T1–T4 et brouillon YAML
chapeau: Comment FUNC_EP_PRF_dimensionner calcule les 4 abaques officiels T1 à T4 en PostgreSQL 17 et projette la recommandation en manifeste forecast-instance.yaml.
pieces: FUNC_EP_PRF_dimensionner, EP_EXP_manifests
---

## Fonction SQL pure `FUNC_EP_PRF_dimensionner` (abaques T1–T4)

La demande **`CHUB.EXP.PERF.SIMULER_CAPACITE`** (`POST /api/exp/perf/simuler-capacite`, marquée `effet: 'apercu'`) n’effectue aucune écriture en base et aucun calcul en JavaScript. Elle valide trois entrées bornées — `users` (`1..100 000`), `opsTotal` (`0..100 000 000`) et `replicas` optionnel (`1..64`) — puis appelle directement `"FUNC_EP_PRF_dimensionner"($1, $2, $3)` dans PostgreSQL 17 (`base-de-donnees/installation/exp-p2-moteur2.sql`).

La fonction détermine d’abord le palier (`T1`, `T2`, `T3` ou `T4`) puis calcule l’ensemble des paramètres applicatifs et PostgreSQL 17 :

| Palier | Critères d’entrée (`users` / `ops` / `rep`) | API | `PG_POOL` | Cache LRU | `shared_buffers` | `work_mem` | RAM | PgBouncer |
| --- | --- | ---: | ---: | ---: | ---: | ---: | ---: | :---: |
| **`T1`** | `≤ 5` u · `≤ 50 k` ops · `≤ 1` rep | `1` | `10` | `32` (`64` si `≥ 4` u) | `256 Mo` | `16 Mo` | `1 Go` | Non |
| **`T2`** | `≤ 30` u · `≤ 250 k` ops · `≤ 2` rep | `1` (`2` si `> 15` u) | `10` | `64` | `1024 Mo` | `16 Mo` | `4 Go` | Non |
| **`T3`** | `≤ 150` u · `≤ 1 M` ops · `≤ 3` rep | `2` (`3` si `> 80` u) | `10` | `96` | `4096 Mo` | `32 Mo` | `8–16 Go` | Non |
| **`T4`** | `> 150` u ou `> 1 M` ops ou `> 3` rep | `≥ 4` (`⌈u/125⌉`) | `8` | `128` | `8192 Mo` | `64 Mo` | `≥ 32 Go` | **Oui** |

Deux règles de sécurité capacitaires sont codées en dur dans la requête SQL :

- **`maxConnections`** : calculé comme `GREATEST(plancher_palier, (instancesApi * soclePgPool) + instancesApi + 15)` (planchers `100 / 100 / 150 / 200`), garantissant systématiquement la réserve de connexions `LISTEN/NOTIFY` (`+1` par instance API) et la marge DBA (`+15`) pour `pg_dump` et diagnostics d’urgence.
- **`pgBouncerRequis`** : bascule automatiquement à `true` dès l’entrée en palier **`T4`** ou dès que **`instancesApi > 6`**, signalant que le multiplexage de connexions devient indispensable.

{{figure: chaineCapaciteYaml | Simulateur capacitaire T1–T4 et génération de brouillon YAML :: Du calcul SQL pur FUNC_EP_PRF_dimensionner au transfert 1-clic vers /exploitation/installation.}}

## Projection 1-clic en brouillon `forecast-instance.yaml`

Dans l’interface `/exploitation/performances` (`web/src/app/exp/vues/exp-performances.page.ts`), l’action **`genererBrouillonYaml(rec)`** convertit immédiatement la recommandation SQL en un manifeste déclaratif conforme `apiVersion: forecast.rjs/v1` / `kind: Instance` :

```yaml
# Brouillon déclaratif généré depuis OUT-SUP-03 (profil T2)
apiVersion: forecast.rjs/v1
kind: Instance
metadata: { name: prod-01, environment: production, capacityProfile: T2 }
target: { mode: docker-compose }
runtime:
  apiInstances: 2
  pgPoolPerInstance: 10
  partitionCache: 64
  ramTotaleGo: 4
  pgBouncerRequis: false
database:
  engine: postgresql-17
  sharedBuffersMb: 1024
  workMemMb: 16
  maxConnections: 100
```

Le mode cible (`target.mode`) est inféré automatiquement (`mac-launchd` en local, `kubernetes` au-delà de 2 instances API, `docker-compose` sinon). Le brouillon est déposé dans `ExpStore.brouillonYamlCapacite` et l’opérateur est redirigé vers `/exploitation/installation` (`EP_INS`, `RJSF-J2-EP-04`), où `validerManifesteYaml` vérifie la structure et l’absence de tout secret avant archivage dans `EP_EXP_manifests`.
