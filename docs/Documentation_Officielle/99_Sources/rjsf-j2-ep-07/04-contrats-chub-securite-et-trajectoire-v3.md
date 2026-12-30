---
titre: Contrats CHUB, sécurité et trajectoire V3
chapeau: Référentiel des 15 demandes CHUB de supervision, intégration au Pivot 360° et à l’alerting externe, puis découpage N2 vers la V3.
pieces: EP_SUP_metric_catalog, EP_SUP_alerts, EP_SUP_probes, EP_OUT_tool_states
---

## Catalogue complet des demandes CHUB (`EP_SUP`)

Les 13 demandes `CHUB.EXP.SUPERVISION.*` (11 socle P2 + 2 extensions V2) et les 2 demandes `CHUB.OPS.MCO.SUPERVISION.*` (`ops-mco`) s’exécutent exclusivement sur **CHUB `#2`** :

| Demande CHUB | Méth. | Route interne | Particularité |
| --- | --- | --- | --- |
| `CHUB.EXP.SUPERVISION.CATALOGUE.LIRE` | `GET` | `/api/exp/supervision/catalogue` | Enrichi par `epSupAlertesEval` |
| `CHUB.EXP.SUPERVISION.SEUILS.MODIFIER` | `PUT` | `/api/exp/supervision/catalogue/:id` | `expectedRevision` + comparateur |
| `CHUB.EXP.SUPERVISION.CAPTURER` | `POST` | `/api/exp/supervision/capturer` | Idempotent · éval SQL `SAVEPOINT` |
| `CHUB.EXP.SUPERVISION.SNAPSHOTS.LISTER` | `GET` | `/api/exp/supervision/snapshots` | 60 derniers instantanés |
| `CHUB.EXP.SUPERVISION.ALERTES.LISTER` | `GET` | `/api/exp/supervision/alertes` | Filtres `status`, `severity`, `axis` |
| `CHUB.EXP.SUPERVISION.ALERTES.ACQUITTER` | `POST` | `/api/exp/supervision/alertes/:id/acquitter` | `expectedRevision` + `M_transitions` |
| `CHUB.EXP.SUPERVISION.ALERTES.ESCALADER` | `POST` | `/api/exp/supervision/alertes/:id/escalader` | Idempotent → `EP_INC_tickets` |
| `CHUB.EXP.SUPERVISION.CONFIG_EXPORTER` | `GET` | `/api/exp/supervision/config-export` | Export OBS-01 (3 fichiers) |
| `CHUB.EXP.SUPERVISION.SONDES.EXECUTER` | `POST` | `/api/exp/supervision/sondes/executer` | 5 sondes (réel ou contrôlé) |
| `CHUB.EXP.SUPERVISION.SONDES.LISTER` | `GET` | `/api/exp/supervision/sondes` | 100 relevés + `dernierLot` (5/5) |
| `CHUB.EXP.SUPERVISION.SLO.LIRE` | `GET` | `/api/exp/supervision/slo` | Lecture SQL `epSupSlo` + cible |
| `CHUB.EXP.SUPERVISION.SLO.MODIFIER` | `PUT` | `/api/exp/supervision/slo` | Crée ou met à jour `EP_SUP_slo_targets` |
| `CHUB.EXP.SUPERVISION.SLO.PARC` | `GET` | `/api/exp/supervision/slo/parc` | Multi-instances + frise 30 j |
| `CHUB.OPS.MCO.SUPERVISION.LIRE` / `.CAPTURER` | `GET`/`POST` | `/api/ops/mco/supervision` | Relevés bi-moteur `EP_SUP_checks` |

## Intégration au Pivot 360° (`EP_OUT`) et aux notifications (`EP_NTF`)

Dans le contrat canonique `RJSF-TOOL-EXCHANGE-1.0` (`shared/produit/contrat-echange-outils.mjs`, famille `supervision`), les outils **`OUT-SUP-01`** et **`OUT-SUP-02`** fournissent sept des douze `familyMetrics` de la famille :

- `metricsCollectedCount` et `metricsExpectedCount` (complétude de collecte sur les 29 séries) ;
- `probesActiveCount` et `probesPassingCount` (verdict des 5 sondes synthétiques) ;
- `alertsFiringCount` et `alertsCriticalCount` (pression d’alerte active) ;
- `sloBreachedCount` (dépassement de cible ou d’Error Budget, faisant passer `consolidatedHealth` en `warn`/`crit` dans `FUNC_EP_OUT_pivot_360`).

En parallèle, les canaux externes `EP_NTF_channels` (`RJSF-J2-EP-09`) permettent de relayer vers `webhook`, `ntfy`, `slack`, `discord` ou `email_spool` les franchissements critiques détectés sur les instances.

## Sécurité et maîtrise de la charge

- **Zéro secret exposé** : ni `EP_SUP_snapshots` ni l’export OBS-01 ne stockent de jeton ; `SOCLE_METRICS_TOKEN` reste confiné en fichier secret monté (`bearer_token_file`).
- **Bornes de validation strictes** : `modifierSlo` applique `m_validation.mjs` (`9000..10000` centièmes de pourcent, `1..60000 ms`, `1..168 h`), interdisant toute cible incohérente pouvant diviser par zéro dans SQL.
- **Sondes sans boucle infinie** : les appels réseau de `executerSondesSynthetiques` imposent `redirect: 'manual'` et `AbortSignal.timeout(4000)`.

## Trajectoire V2 → V3 (Forge Forecast & séparation N2)

Conformément à la règle **1 ligne de service = 1 N2 unique** contrôlée par Forge Forecast (`RJSF-J2-EP-10`), l’outil `EP_SUP` évoluera en V3 vers deux lignes de service spécialisées adossées au transverse unique **`sup-sync`** :

1. **`sup-metriques-prometheus`** (`OUT-SUP-01`) : collecte Prometheus/MCO, évaluation SQL des 12 règles et export OBS-01.
2. **`sup-sondes-slo`** (`OUT-SUP-02`) : planification périodique autonome des 5 sondes synthétiques, calcul SQL SLO 1j–90j et vue multi-parc temps réel.
3. **Bascule `simule → reel` & `2M_*`** : alimentation continue du Pivot 360° en données réelles et enregistrement des écrans et actions dans le Moteur `2IAM` (`2M_elements_detail`).
