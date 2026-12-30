---
titre: Baselines officielles et détection SQL de régression
chapeau: Les 5 bancs de référence RJSF-ME-03, l’import multi-formats dans EP_PRF_benchmarks et la comparaison transactionnelle via FUNC_EP_PRF_comparer_baselines.
pieces: EP_PRF_baselines, EP_PRF_benchmarks, FUNC_EP_PRF_comparer_baselines
---

## Les 5 baselines officielles (`EP_PRF_baselines`)

À l’initialisation de la Suite Exploitation (`ep_sup_seederInitial` dans `api/src/modules/exp/seed-exp-p2.mjs`), **cinq baselines officielles** correspondant aux cinq bancs de charge et de build de RJS Forecast sont enregistrées de façon idempotente dans `"Operations"."EP_PRF_baselines"` (nature `ep_prf_baseline`, préfixe **`epb`**) :

| Banc (`benchKind`) | Clé mesurée (`metricKey`) | Référence | Tolérance | Unité |
| --- | --- | ---: | ---: | --- |
| **`volumetrie_10k`** | `ecriture_p50_centiemes_ms` | `903` (9,03 ms) | `+25 %` | `0,01 ms` |
| **`volumetrie_50k`** | `ecriture_p50_centiemes_ms` | `1794` (17,94 ms) | `+25 %` | `0,01 ms` |
| **`chub_bench`** | `ecriture_300_centiemes_ms` | `403` (4,03 ms) | `+25 %` | `0,01 ms` |
| **`charge_haute`** | `lectures_p50_centiemes_ms` | `20400` (204,00 ms) | `+25 %` | `0,01 ms` |
| **`build_budgets`** | `initial_js_gzip_kb` | `197` | `+12 %` | `kB gzip` |

Chaque baseline reste ajustable par un administrateur ou exploitant via `CHUB.EXP.PERF.BASELINES.MODIFIER` (`PUT /api/exp/perf/baselines/:id`) sous contrôle de révision optimiste (`expectedRevision`) et borne `regressionPctLimit` (`0..500 %`).

{{figure: fluxBaselinesRegression | Chaîne d’import de bancs et verdict SQL de régression :: De l’import JSON dans EP_PRF_benchmarks à la comparaison transactionnelle contre EP_PRF_baselines.}}

## Import de campagne et extraction normalisée (`EP_PRF_benchmarks`)

Une campagne mesurée sur un commit donné est enregistrée dans `"Operations"."EP_PRF_benchmarks"` (nature `ep_prf_benchmark`, préfixe **`epc`**) via `CHUB.EXP.PERF.BANCS.IMPORTER` (`POST /api/exp/perf/bancs/importer`).

La fonction pure `extraireValeurBanc(benchKind, input)` (`utilitaires-p2.mjs`) accepte soit une valeur directe `measuredVal`, soit un objet JSON brut issu de `npm run bench:volumetrie`, `chub:bench` ou `build:budgets` (`metrics.ecritureP50CentiemesMs`, `ecriture300CentiemesMs`, `lecturesP50CentiemesMs`, `initialJsGzipKb`, ou conversion automatique de `p50Ms` en centièmes de milliseconde). Les métriques détaillées complètes sont conservées dans la colonne JSONB `metrics` à côté de `commitSha`, `ranAt` et `notes`.

## Détection automatique en SQL (`FUNC_EP_PRF_comparer_baselines`)

Immédiatement après l’insertion de la campagne dans la **même transaction Object Management (`SAVEPOINT`)**, le service relit la vue matérialisée **`epPrfBaselinesComp`** (`EP_res_PRF_comparer_baselines`, calculée par `FUNC_EP_PRF_comparer_baselines` dans `exp-p2-moteur2.sql`) :

1. Sélection de la baseline active la plus récente pour chaque `benchKind` (`DISTINCT ON ("benchKind") ORDER BY "benchKind", ord DESC`).
2. Calcul exact de l’écart relatif en pourcentage : `ecartPct = round(((measuredVal - referenceVal) / referenceVal) * 100.0, 2)` lorsque la baseline existe et `referenceVal > 0`.
3. Décision binaire en SQL : `verdict = 'regression'` dès que `ecartPct > regressionPctLimit`, sinon `verdict = 'ok'`.
4. Si `comparaison.verdict === 'regression'`, la transaction bascule aussitôt `EP_PRF_benchmarks.status` de `ok` à **`regression`** avant commit.

:::exemple Seuil de déclenchement concret
Pour `volumetrie_10k` (`referenceVal = 903`, `regressionPctLimit = 25`), une campagne mesurée à `1100` (`11,00 ms`, soit `+21,82 %`) reste `ok`, tandis qu’une mesure à `1150` (`11,50 ms`, soit `+27,35 %`) est immédiatement marquée `regression` en base.
:::
