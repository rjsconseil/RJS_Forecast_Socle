---
titre: Avant de commencer
chapeau: Position de l’outil EP_PRF dans la Suite d’Outils d’Exploitation (Jambe 2 · v0.1) et rôle central de PostgreSQL 17 dans les calculs de performance et de capacité.
---

L’outil **`EP_PRF`** (référencé **`OUT-SUP-03`** dans le catalogue des familles et exposé sur `/exploitation/performances`) constitue le volet **Performances, Baselines, Santé PostgreSQL 17 et Capacité** de la **Famille 3 (`3_Supervision`)** sur la Jambe 2.

Là où `EP_SUP` (`RJSF-J2-EP-07`) surveille le temps réel et la disponibilité SLI/SLO, **`EP_PRF`** prévient les dérives silencieuses de latence entre versions, diagnostique la santé interne du moteur PostgreSQL 17 (cache, bloat MVCC, requêtes actives corrélées par `x-request-id`) et dimensionne rigoureusement les ressources d’infrastructure selon les quatre paliers **`T1` à `T4`**.

| Attribut | Valeur de référence (`v0.1` · code live) |
| --- | --- |
| **Trigramme SQL / JS** | `EP_PRF_*` / `ep_prf_*` (`epb`, `epc`, `epq`) |
| **Code catalogue & Famille** | `OUT-SUP-03` · Famille 3 (`3_Supervision`) |
| **Modules backend & SQL** | `api/src/modules/exp/perf/index.mjs`, `seed-exp-p2.mjs`, `exp-p2-moteur2.sql` |
| **Fonctions SQL dédiées** | `FUNC_EP_PRF_comparer_baselines` (`epPrfBaselinesComp`) & `FUNC_EP_PRF_dimensionner` |
| **Passerelle UI YAML** | `ExpPerformancesPage.genererBrouillonYaml` → `ExpStore.brouillonYamlCapacite` |

:::retenir Discipline stricte zéro calcul métier JavaScript
Tant la détection de régression (`ecartPct > regressionPctLimit`) que le calcul complet des paramètres matériels et PostgreSQL des paliers `T1–T4` s’exécutent exclusivement dans PostgreSQL 17. Le service Node.js valide les bornes structurelles (`m_validation.mjs`) et appelle directement la base via le pont lecture seule `observabilite.appelerFonctionSql`.
:::
