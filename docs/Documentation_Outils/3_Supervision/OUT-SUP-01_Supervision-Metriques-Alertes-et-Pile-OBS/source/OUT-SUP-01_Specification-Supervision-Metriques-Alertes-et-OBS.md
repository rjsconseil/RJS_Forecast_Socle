# `OUT-SUP-01` — Outil Supervision, Métriques Temps Réel, Alertes & Pile OBS (v2.0)

| Propriété | Valeur |
|---|---|
| **Famille** | `3_Supervision` — Supervision, Disponibilité & Performances |
| **Statut actuel** | **Opérationnel (v2.0)** — Livré sur `main` (`PR #350`, `#351`, `#352`, `#355` @ `0a33e29e`) & Vague 2 (`socle/v2-outils-mpv`) |
| **Interface Web** | `/exploitation/supervision` (Phases MPV `01/02`, Escalade 1-clic, Sparklines seuils Warn/Crit, 20/50/100 snapshots, 4 liens Grafana) |
| **Habillage UI** | Cadre 1 MPV (`rjs-suite-shell`, rubrique `3_Supervision` `patrimoine`, `.astra-closing-banner` critique, `.astra-rail` 5 modules) |
| **Moteur & Schéma PG 17** | Moteur #2 (`exploitation`) · Tables dans `"Operations"` |
| **Préfixes SQL / OM** | `EXP_S_metric_catalog` (`esm`), `EXP_S_snapshots` (`ess`), `EXP_S_alerts` (`esa`) |
| **Procédure SQL** | `FUNC_EXP_S_evaluer_alertes` / `PROC_EXP_S_evaluer_alertes` (`expAlertesEval`, `p_ordre = 5`) |
| **Domaine CHUB** | `CHUB.EXP.SUPERVISION.*` (**8 demandes** dont `+ALERTES.ESCALADER` V2) |
| **Agents & Pile OBS** | `m_prometheus.mjs` (`OBS-03`), `scripts/exploitation/rjs-mco-exporter.mjs` (`OBS-02`), `deploy/monitoring/` (`OBS-01` + `OBS-05`) |
| **Doc Architecture Parent** | `RJSF-DA-02 · RJSF-DE-03` |
| **Clés Pivots `PF-*`** | `PF-IF1-0001..PF-IF1-0051` · `PF-CHS-0001..PF-CHS-0070` · `PF-J2A-0001..PF-J2A-0907` · `PF-J2S-0001..PF-J2S-1087` (`00_PILOTAGE-REVUE-PLATEFORME-FORECAST.xlsx`) |

---

## 1. Mission et périmètre fonctionnel actuel

`OUT-SUP-01` fournit la **chaîne d'observabilité complète** de la plateforme RJS Forecast, en reliant la télémétrie en direct du serveur Node/PG 17 aux règles d'alerte SQL et à la pile d'observabilité industrielle `Prometheus + Alertmanager + Grafana + Loki + Grafana Alloy` :

1. **Catalogue des 29 métriques officielles** (`EXP_S_metric_catalog`, pré-peuplé par `seed-exp-p2.mjs`) :
   - **24 métriques temps réel** exposées sur `/metrics` par `m_prometheus.mjs` (`OBS-03`) : requêtes HTTP, latences p50/p95/p99, **latence par domaine CHUB à cardinalité strictement bornée** (`rjs_chub_request_duration_ms_*`), taux de relecture LRU multi-moteur (`rjs_store_relecture_lots_total`), erreurs 5xx, mémoire RSS/heap, event loop lag, pool PG (total, idle, waiting), flux SSE actifs, événements audit/2FA/verrous.
   - **2 métriques PostgreSQL 17** : taux de cache hit buffers partagés et ratio de tuples morts MVCC (`pg_stat_database` / `pg_stat_user_tables`).
   - **3 métriques MCO** exposées sur le port dédié `9198` par `rjs-mco-exporter.mjs` (`OBS-02`, `npm run mco:exporter`) : âge de la dernière nuit vérifiée, succès/échec de la dernière nuit, âge de la dernière épreuve de restauration.
   - Chaque métrique dispose de ses seuils paramétrables **`warningThreshold`**, **`criticalThreshold`**, de son sens de comparaison (`gt`, `lt`, `eq`) et de son code runbook associé (`I-01` à `I-12`).
2. **Capture d'instantanés temps réel & Sparklines SVG** (`EXP_S_snapshots`) :
   - Capture 1-clic (`CHUB.EXP.SUPERVISION.CAPTURER`) interrogeant en direct le moteur HTTP (`liveMetrics` de `m_http.mjs` via `m_prometheus.snapshot()`), enregistrant latence p95, mémoire RSS, connexions pool PG, taux d'erreurs 5xx, flux SSE et ratio cache hit.
   - Restitution dans l'interface par **4 graphiques vectoriels SVG natifs** (`rjs-suite-sparkline`, 0 dépendance JS externe) : Latence p95 (ms), Mémoire RSS (Mo), Connexions Pool PG et Taux d'erreurs (%).
3. **Évaluation SQL déterministe des 12 règles d'alerte** (`EXP_S_alerts` + `PROC_EXP_S_evaluer_alertes`) :
   - Évalue en PostgreSQL les seuils `warning` et `critical` sur le dernier snapshot et ouvre, maintient ou résout automatiquement les alertes actives avec horodatage et acquittement traçable (`CHUB.EXP.SUPERVISION.ALERTES.ACQUITTER`).
4. **Pile d'observabilité industrialisée (`deploy/monitoring/`)** :
   - **`OBS-01`** : `docker-compose.monitoring.yml`, `prometheus.yml`, `alerts-forecast.yml` (12 règles PromQL alignées avec `EXP_S_metric_catalog`), `alertmanager.yml`, et **4 dashboards Grafana JSON provisionnés** (`01-vue-ensemble.json`, `02-chub-latences.json`, `03-postgresql-moteurs.json`, `04-mco-sauvegardes.json`).
   - **`OBS-05`** : `loki-config.yml` + `alloy-config.river` pour l'agrégation centralisée des journaux JSON structurés (`reqId`, `code`, `moteur`, `ms`) sans fuite de données sensibles.
   - Générateur intégré dans l'UI (`CHUB.EXP.SUPERVISION.CONFIG_EXPORTER`) produisant la configuration Prometheus / Alertmanager prête à coller pour l'instance sélectionnée.

---

> **Clés Pivots `PF-*` (section)** : `EXP_S_metric_catalog` (`PF-J2M-0704`) ; `seed-exp-p2.mjs` (`PF-J2A-0552`) ; `m_prometheus.mjs` (`PF-CHS-0058`) ; `rjs-mco-exporter.mjs` (`PF-J2S-1048`) ; `EXP_S_snapshots` (`PF-J2M-0707`) ; `CHUB.EXP.SUPERVISION.CAPTURER` (`PF-J2A-0614`) ; `m_http.mjs` (`PF-CHS-0024`) ; `EXP_S_alerts` (`PF-J2M-0703`) ; *+4 autre(s) clé(s) en récapitulatif* — Onglet(s) : `04e_J2_Moteur2_Prg_Ops`, `04b_J2_Apps_N3_Exp_Forge`, `02b_CHUB_Serveur_Auth`.

## 2. Modèle de données et procédure SQL (`exp-p2-supervision.sql`)

| Table SQL | Schéma | Préfixe OM | Rôle |
|---|---|---|---|
| `"Operations"."EXP_S_metric_catalog"` | `"Operations"` | `esm` | Référentiel des 29 métriques officielles (`code`, `source`, `unit`, `comparator`, `warningThreshold`, `criticalThreshold`, `runbookCode`) |
| `"Operations"."EXP_S_snapshots"` | `"Operations"` | `ess` | Historique horodaté des captures live par instance (`latencyP95Ms`, `rssMb`, `pgPoolUsed`, `errorRatePct`, `cacheHitPct`, `metricsJson`) |
| `"Operations"."EXP_S_alerts"` | `"Operations"` | `esa` | Alertes actives, acquittées ou résolues (`metricCode`, `severity`, `observedValue`, `thresholdValue`, `status`, `runbookCode`, `ackBy`, `ackAt`) |

**Procédure SQL** : `PROC_EXP_S_evaluer_alertes` (`p_ordre = 5`) lit le dernier snapshot de l'instance, compare chaque métrique active de `EXP_S_metric_catalog` selon son `comparator`, retourne les compteurs d'alertes critiques/warning actives, la conformité par famille de métriques et l'état global (`ok`, `degrade`, `critique`).

---

> **Clés Pivots `PF-*` (section)** : `PROC_EXP_S_evaluer_alertes` (`PF-J2A-0906`) ; `EXP_S_metric_catalog` (`PF-J2M-0704`) — Onglet(s) : `04b_J2_Apps_N3_Exp_Forge`, `04e_J2_Moteur2_Prg_Ops`.

## 3. Contrat CHUB (`8` demandes)

| Demande CHUB | Nature | Effet |
|---|---|---|
| `CHUB.EXP.SUPERVISION.CATALOGUE.LIRE` | Lecture | Liste les 29 métriques et leurs seuils Warn/Crit + runbooks liés |
| `CHUB.EXP.SUPERVISION.SEUILS.MODIFIER` | Écriture | Met à jour les seuils `warning` / `critical` ou l'activation d'une métrique |
| `CHUB.EXP.SUPERVISION.CAPTURER` | Action | Capture un snapshot en direct depuis `m_prometheus` et réévalue les alertes SQL |
| `CHUB.EXP.SUPERVISION.SNAPSHOTS.LISTER` | Lecture | Renvoie les 20, 50 ou 100 derniers snapshots d'une instance pour tracer les sparklines |
| `CHUB.EXP.SUPERVISION.ALERTES.LISTER` | Lecture | Liste les alertes actives, acquittées et l'historique récent |
| `CHUB.EXP.SUPERVISION.ALERTES.ACQUITTER` | Écriture | Acquitte une alerte avec commentaire opérateur horodaté |
| `CHUB.EXP.SUPERVISION.ALERTES.ESCALADER` *(V2)* | Action idempotente | Crée un incident `EXP_INC_tickets` lié (`linkedTicketId`, `P1`/`P2`) et acquitte automatiquement l'alerte active |
| `CHUB.EXP.SUPERVISION.CONFIG_EXPORTER` | Lecture | Génère le bloc `prometheus.yml` + règles d'alerte ciblant l'instance |

---

> **Clés Pivots `PF-*` (section)** : `CHUB.EXP.SUPERVISION.CATALOGUE.LIRE` (`PF-J2A-0615`) ; `CHUB.EXP.SUPERVISION.SEUILS.MODIFIER` (`PF-J2A-0617`) ; `CHUB.EXP.SUPERVISION.CAPTURER` (`PF-J2A-0614`) ; `CHUB.EXP.SUPERVISION.SNAPSHOTS.LISTER` (`PF-J2A-0621`) ; `CHUB.EXP.SUPERVISION.ALERTES.LISTER` (`PF-J2A-0613`) ; `CHUB.EXP.SUPERVISION.ALERTES.ACQUITTER` (`PF-J2A-0611`) ; `CHUB.EXP.SUPERVISION.ALERTES.ESCALADER` (`PF-J2A-0612`) ; `EXP_INC_tickets` (`PF-J2M-0691`) ; *+1 autre(s) clé(s) en récapitulatif* — Onglet(s) : `04b_J2_Apps_N3_Exp_Forge`, `04e_J2_Moteur2_Prg_Ops`.

## 4. Évolutions livrées en Version 2.0 (Grammaire *Mon projet de vie* & Passerelles inter-outils)

La mise à niveau **v2.0** (`socle/v2-outils-mpv`, Thread `T2C`, `api/src/modules/exp/demandes-supervision-v2.mjs`) fait de `/exploitation/supervision` un cockpit d'alerte et d'escalade complet :

1. **Grammaire Cockpit MPV `01 / 02` & Bandeau critique `.astra-closing-banner`** :
   - Rubrique `3_Supervision` (`data-part="patrimoine"`) avec bandeau `.astra-closing-banner` automatique dès qu'une alerte `critical` est active, filtres dans `.astra-rail` (`Affiner`) et ponts chiffrés dans `Aller vers` vers `/exploitation/disponibilite`, `/exploitation/incidents` et `/programme/portail`.
2. **Escalade 1-clic Alerte active → Runbook `?runbook=I-xx` & Incident lié** :
   - Chaque alerte active propose deux actions directes : ouvrir la fiche runbook correspondante (`/exploitation/incidents?runbook=I-xx`) ou exécuter **`CHUB.EXP.SUPERVISION.ALERTES.ESCALADER`** (`POST /api/exp/supervision/alertes/:id/escalader`), qui crée idempotemment un ticket `EXP_INC_tickets` (`P1` sur alerte critique, `P2` sinon), y attache le runbook et acquitte automatiquement l'alerte sans doublon.
3. **Sparklines enrichies avec seuils `warn` / `crit`, sélecteur `20 / 50 / 100` snapshots & 4 liens Grafana `OBS-01`** :
   - Les 4 courbes vectorielles `rjs-suite-sparkline` affichent désormais les lignes horizontales de seuils `warning` et `critical` sur une profondeur sélectionnable de **20, 50 ou 100 snapshots**.
   - Panneau dédié exposant les **4 liens directs vers les dashboards Grafana `OBS-01`** (`01-vue-ensemble`, `02-chub-latences`, `03-postgresql-moteurs`, `04-mco-sauvegardes`).
4. **Aperçu live d'évaluation dans le tiroir d'édition de seuils** :
   - Avant validation d'une modification de seuil (`CHUB.EXP.SUPERVISION.SEUILS.MODIFIER`), le tiroir calcule et affiche un aperçu immédiat de l'état d'évaluation sur le dernier relevé observé.

---

> **Clés Pivots `PF-*` (section)** : `demandes-supervision-v2.mjs` (`PF-J2A-0549`) ; `CHUB.EXP.SUPERVISION.ALERTES.ESCALADER` (`PF-J2A-0612`) ; `escalader` (`PF-J2A-0719`) ; `EXP_INC_tickets` (`PF-J2M-0691`) ; `CHUB.EXP.SUPERVISION.SEUILS.MODIFIER` (`PF-J2A-0617`) — Onglet(s) : `04b_J2_Apps_N3_Exp_Forge`, `04e_J2_Moteur2_Prg_Ops`.

## 5. Preuves vérifiées en v2.0

- **Composants & hooks** : `web/src/app/exp/vues/exp-supervision.page.ts`, `web/src/app/suite-cadre/suite-sparkline.component.ts`, `api/src/modules/exp/demandes-supervision-v2.mjs`, `m_prometheus.mjs`, `rjs-mco-exporter.mjs`, `deploy/monitoring/*`.
- **Tests** : `api/test/exp-p2-supervision.test.mjs`, `api/test/obs-observabilite.test.mjs`, tests V2 Supervision (escalade idempotente + acquittement auto), Vitest `exp.spec.ts` et E2E Chromium `--exp`.

> **Clés Pivots `PF-*` (section)** : `exp-supervision.page.ts` (`PF-J2A-0735`) ; `suite-sparkline.component.ts` (`PF-IF1-0014`) ; `demandes-supervision-v2.mjs` (`PF-J2A-0549`) ; `m_prometheus.mjs` (`PF-CHS-0058`) ; `rjs-mco-exporter.mjs` (`PF-J2S-1048`) — Onglet(s) : `04b_J2_Apps_N3_Exp_Forge`, `01b_IFACE_Cadre1_MPV_2IAM`, `02b_CHUB_Serveur_Auth`.

---

## Annexe — Table de correspondance des Clés Pivots (`PF-*`)

Chaque clé pivot `PF-<CODE>-<NUM4>` ci-dessous assure la réconciliation exacte avec le classeur `00_PILOTAGE-REVUE-PLATEFORME-FORECAST.xlsx` (colonne `A`) et les 18 fichiers `.md` de `docs/Documentation_Officielle/98_Travail/Plateforme_Forecast/`.

| Plage / Clé Pivot | Élément d’architecture ou pièce ciblée | Onglet `.xlsx` |
| :--- | :--- | :--- |
| `PF-IF1-0001..PF-IF1-0051` | **Interface · Cadre 1 MPV (suite-cadre) & Direc…** | `01b_IFACE_Cadre1_MPV_2IAM` |
| `PF-CHS-0001..PF-CHS-0070` | **CHUB · Goulet Serveur (Bus CHUB, HTTP/SSE, Au…** | `02b_CHUB_Serveur_Auth` |
| `PF-J2A-0001..PF-J2A-0907` | **Jambe 2 · Applications N3 (forge, programme,…** | `04b_J2_Apps_N3_Exp_Forge` |
| `PF-J2S-0001..PF-J2S-1087` | **Jambe 2 · Enveloppe m_shell (Socle Partagé +…** | `04d_J2_m_shell` |
| `PF-J2M-0001..PF-J2M-1977` | **Jambe 2 · Moteur 2 (M_ #2 · Schémas PostgreSQ…** | `04e_J2_Moteur2_Prg_Ops` |
| `PF-CHC-0001..PF-CHC-0099` | **CHUB · Catalogue des Demandes, Interfaces M_i…** | `02c_CHUB_Catalogue_Client` |
| `PF-J2M-0704` | `EXP_S_metric_catalog` | `04e_J2_Moteur2_Prg_Ops` |
| `PF-J2A-0552` | `seed-exp-p2.mjs` | `04b_J2_Apps_N3_Exp_Forge` |
| `PF-CHS-0058` | `m_prometheus.mjs` | `02b_CHUB_Serveur_Auth` |
| `PF-J2S-1048` | `rjs-mco-exporter.mjs` | `04d_J2_m_shell` |
| `PF-J2M-0707` | `EXP_S_snapshots` | `04e_J2_Moteur2_Prg_Ops` |
| `PF-J2A-0614` | `CHUB.EXP.SUPERVISION.CAPTURER` | `04b_J2_Apps_N3_Exp_Forge` |
| `PF-CHS-0024` | `m_http.mjs` | `02b_CHUB_Serveur_Auth` |
| `PF-J2M-0703` | `EXP_S_alerts` | `04e_J2_Moteur2_Prg_Ops` |
| `PF-J2A-0906` | `PROC_EXP_S_evaluer_alertes` | `04b_J2_Apps_N3_Exp_Forge` |
| `PF-J2A-0611` | `CHUB.EXP.SUPERVISION.ALERTES.ACQUIT…` | `04b_J2_Apps_N3_Exp_Forge` |
| `PF-J1A-2264` | `moteur` | `03b_J1_Apps_N3_Demo` |
| `PF-J2A-0616` | `CHUB.EXP.SUPERVISION.CONFIG_EXPORTER` | `04b_J2_Apps_N3_Exp_Forge` |
| `PF-J2A-0615` | `CHUB.EXP.SUPERVISION.CATALOGUE.LIRE` | `04b_J2_Apps_N3_Exp_Forge` |
| `PF-J2A-0617` | `CHUB.EXP.SUPERVISION.SEUILS.MODIFIER` | `04b_J2_Apps_N3_Exp_Forge` |
| `PF-J2A-0621` | `CHUB.EXP.SUPERVISION.SNAPSHOTS.LIST…` | `04b_J2_Apps_N3_Exp_Forge` |
| `PF-J2A-0613` | `CHUB.EXP.SUPERVISION.ALERTES.LISTER` | `04b_J2_Apps_N3_Exp_Forge` |
| `PF-J2A-0612` | `CHUB.EXP.SUPERVISION.ALERTES.ESCALA…` | `04b_J2_Apps_N3_Exp_Forge` |
| `PF-J2M-0691` | `EXP_INC_tickets` | `04e_J2_Moteur2_Prg_Ops` |
| `PF-J2A-0549` | `demandes-supervision-v2.mjs` | `04b_J2_Apps_N3_Exp_Forge` |
| `PF-J2A-0719` | `escalader` | `04b_J2_Apps_N3_Exp_Forge` |
| `PF-J2A-0735` | `exp-supervision.page.ts` | `04b_J2_Apps_N3_Exp_Forge` |
| `PF-IF1-0014` | `suite-sparkline.component.ts` | `01b_IFACE_Cadre1_MPV_2IAM` |
