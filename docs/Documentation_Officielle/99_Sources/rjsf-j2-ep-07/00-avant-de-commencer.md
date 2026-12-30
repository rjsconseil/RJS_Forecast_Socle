---
titre: Avant de commencer
chapeau: Position de l’outil EP_SUP dans la Suite d’Outils d’Exploitation (Jambe 2 · v0.1) et séparation stricte entre collecte et calcul SQL.
---

L’outil **`EP_SUP`** regroupe les deux capacités opérationnelles de supervision temps réel (**`OUT-SUP-01`** — Métriques, Alertes & Export OBS-01) et de disponibilité contractuelle (**`OUT-SUP-02`** — Sondes Synthétiques & SLO / Error Budget) de la **Famille 3 (`3_Supervision`)** sur la Jambe 2.

Il repose sur **six tables isolées dans `"Operations"`** (`EP_SUP_metric_catalog`, `EP_SUP_snapshots`, `EP_SUP_alerts`, `EP_SUP_probes`, `EP_SUP_slo_targets`, complétées par `EP_SUP_checks` du middleware `ops-mco`) et deux procédures SQL matérialisées (`FUNC_EP_SUP_slo` et `FUNC_EP_SUP_evaluer_alertes`), garantissant que **zéro seuil, zéro taux de disponibilité et zéro budget d’erreur** ne soit calculé en JavaScript.

| Attribut | Valeur de référence (`v0.1` · code live) |
| --- | --- |
| **Trigramme SQL / JS** | `EP_SUP_*` / `ep_sup_*` (`esm`, `ess`, `esa`, `esp`, `est`, `sup`) |
| **Codes catalogue** | `OUT-SUP-01` (Supervision & Alertes) + `OUT-SUP-02` (Sondes & SLO) |
| **Modules backend** | `api/src/modules/exp/supervision/index.mjs`, `demandes-supervision-v2.mjs`, `seed-exp-p2.mjs` |
| **Lectures nommées SQL** | `epSupSlo` (`EP_res_SUP_slo`) · `epSupAlertesEval` (`EP_res_SUP_evaluer_alertes`) |
| **Script externe autonome** | `scripts/exploitation/rjs-probe-uptime.mjs` (`npm run probe:uptime`) |

:::retenir Synergie inter-outils native
Chaque capture de supervision (`CHUB.EXP.SUPERVISION.CAPTURER`) alimente simultanément `EP_SUP_snapshots` et l’historique PostgreSQL 17 `EP_PRF_sql_health` (`RJSF-J2-EP-08`), puis évalue en SQL les 12 règles d’alerte dans la même transaction. Toute alerte critique peut ensuite être escaladée de manière idempotente en incident `EP_INC_tickets` (`RJSF-J2-EP-06`).
:::
