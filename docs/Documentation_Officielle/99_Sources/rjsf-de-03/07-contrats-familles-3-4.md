---
titre: Contrats détaillés des Familles 3 et 4 (Supervision et Métier Forecast)
courant: Contrats Familles 3 et 4 (Supervision, Métier)
chapeau: Spécification normative des échanges, des synchroniseurs uniques sup-sync et metier-sync et des 17 champs spécialisés familyMetrics couvrant l’observabilité Prometheus/SLO/PG 17 et le suivi non intrusif via Bi-CHUB des applications métier de la Jambe 1 (spécification cible V2.0 : Financement/Budget/Patrimoine détachés de Jambe 2).
image: deux chaînes spécialisées qui traduisent d’un côté la télémétrie fine Prometheus et PG 17 en budget d’erreur, et de l’autre l’état de santé de la Jambe 1 sans jamais briser son scellement
pieces: `sup-sync`, `sup-metriques-prometheus`, `sup-sondes-slo`, `sup-perf-capacite`, `metier-sync`, `EP_OUT_tool_states`, `F_VIEW_integrity`, `CHUB.OPS.EMETTRE`
---
## Famille 3 · `supervision` (Supervision, Disponibilité & Performances)

La Famille 3 assure la visibilité en temps réel de la plateforme : 29 métriques Prometheus/MCO, 12 règles d’alerte SQL, 5 sondes synthétiques d’uptime, Error Budget SLO 30 jours, santé MVCC PostgreSQL 17 et dimensionnement capacitaire `T1`–`T4`.

- **Module N2 transverse unique obligatoire** : **`sup-sync`** (`role: 'transverse'`).
- **Groupe `M_app_groups` & 3 applications N3 dédiées** : groupe **`grp_supervision`** réunissant `OUT-SUP-01` (`sig:app:out-sup-01`), `OUT-SUP-02` (`sig:app:out-sup-02`) et `OUT-SUP-03` (`sig:app:out-sup-03`), reliés fonctionnellement par appels signés inter-N3 (corrélation alertes Prometheus ↔ burn-rate SLO ↔ baselines PG 17).
- **Modules N2 métier fournisseurs attendus (`3`)** :
  1. **`sup-metriques-prometheus`** → alimente **`OUT-SUP-01`** (*Supervision Temps Réel, 29 Métriques & Alertes*, `/exploitation/supervision`).
  2. **`sup-sondes-slo`** → alimente **`OUT-SUP-02`** (*Sondes Synthétiques, Disponibilité & Error Budget SLO*, `/exploitation/supervision`).
  3. **`sup-perf-capacite`** → alimente **`OUT-SUP-03`** (*Performances, Baselines PG 17 & Dimensionnement `T1`–`T4`*, `/exploitation/performances`).

| Champ `familyMetrics` (`12` champs) | Type / Unité | L3 | Seuil alerte | N2 métier producteur | Réaction Pilotage Programme |
|---|---|---|---|---|---|
| `metricsCollectedCount` | `integer` · métriques | Oui | `< expected` | `sup-metriques-prometheus` | Alerte trou de collecte observabilité |
| `metricsExpectedCount` | `integer` · métriques | Oui | — | `sup-metriques-prometheus` | Référentiel cible (`29` métriques) |
| `probesActiveCount` | `integer` · sondes | Oui | — | `sup-sondes-slo` | Couverture synthétique (`5` sondes) |
| `probesPassingCount` | `integer` · sondes | Oui | `< active` | `sup-sondes-slo` | Dégradation disponibilité + `warn`/`crit` |
| `alertsFiringCount` | `integer` · alertes | Oui | `> 0` | `sup-metriques-prometheus` | Remonte dans `alertsCount` & Portail |
| `alertsCriticalCount` | `integer` · alertes | Oui | `> 0` | `sup-metriques-prometheus` | **Critique (`crit`)** : escalade ticket P1 + `CHUB.OPS.EMETTRE` |
| `sloBreachedCount` | `integer` · SLO | Oui | `> 0` | `sup-sondes-slo` | **Dépassement SLO** : `sloBreached = true`, ticket P1/P2 |
| `pgDeadTuplesRatioPct` | `number` (`0..100`) · `%` | Non | `> 10` | `sup-perf-capacite` | Recommandation `VACUUM` / tâche `MCO-06` |
| `pgCacheHitRatioPct` | `number` (`0..100`) · `%` | Non | `< 95` | `sup-perf-capacite` | Signalement sous-dimensionnement `shared_buffers` |
| `capacityHeadroomPct` | `number` (`0..100`) · `%` | Oui | `< 20` | `sup-perf-capacite` | Alerte anticipation changement de palier `T1`→`T4` |
| `activeCapacityTier` | `enum` (`T1\|T2\|T3\|T4`) | Oui | — | `sup-perf-capacite` | Suivi palier dimensionnement dans Comité |
| `baselinesDriftCount` | `integer` · dérives | Non | `> 0` | `sup-perf-capacite` | Passage `warn` + création lacune performance |

### Synergie obligatoire entre `sup-sync` et les colonnes SLO du tronc commun

En plus des `12` champs de `familyMetrics`, `sup-sync` renseigne directement les colonnes typées du **Bloc D** de `EP_OUT_tool_states` (`availabilityPct`, `sloTargetPct`, `errorBudgetRemainingPct`, `latencyP95Ms`, `errorRatePct`). Ce double renseignement permet à `FUNC_EP_OUT_pivot_360` de calculer **`sloBreached`** et **`avgAvailabilityPct`** en PostgreSQL pur sur l’ensemble des familles sans décoder de JSONB.

{{figure: chaine-familles-supervision-metier | Chaîne d’alimentation des Familles 3 (Supervision) et 4 (Métier Forecast) via sup-sync et metier-sync. :: sup-sync consolide Prometheus, sondes SLO et capacité PG 17 ; metier-sync observe la Jambe 1 et le moteur de Financement en lecture non intrusive.}}

:::detail Clés Pivots `PF-*` (section)
`M_app_groups` (`PF-J2M-0632`) ; `integer` (`PF-J2S-0150`) ; `CHUB.OPS.EMETTRE` (`PF-J2S-0026`) ; `EP_OUT_tool_states` (`PF-J2M-0713`) ; `FUNC_EP_OUT_pivot_360` (`PF-J2N-0356`) — Onglet(s) : `04e_J2_Moteur2_Prg_Ops`, `04d_J2_m_shell`, `04c_J2_MW_N2_Exp_Forge`.
:::

## Famille 4 · `metier` (Applications Métier Forecast)

> **Statut V2.0 — Spécification cible & Détachement Financement J2** : `sup-sync` et `metier-sync` ne sont pas encore implémentés en V2.0. De plus, `financement`, `budget` et `patrimoine` sont **exclus de la Jambe 2** (`MODULES_EXCLUS_JAMBE2_FINANCEMENT`, `financement.jambe2Detachee = true`, zéro accès local `j2::`).

La Famille 4 permettra au Pilotage Programme de conserver une visibilité 360° sur les applications métier de la Jambe 1 active (`:3410`) et du Pivot Autonome Financement (`:3440`), **exclusivement via le dispatcheur Bi-CHUB (`:3400`) en lecture seule** et sans jamais violer le garde-fou optionnel Gel J1 (`controle:gel-jambe1`, `1 381` fichiers SHA-256).

- **Module N2 transverse unique obligatoire** : **`metier-sync`** (`role: 'transverse'`, résidant en Jambe 2).
- **Groupe `M_app_groups` associé** : **`grp_metier`** (fédérant les applications métier observées sur la Jambe 1 ou greffées en Jambe 2, sans jamais mélanger leur périmètre avec les groupes d’exploitation).
- **Modules N2 fournisseurs attendus (`3`)** : **`budget`**, **`patrimoine`**, **`financement`** (greffés sur le Moteur `#2` ou observés en mode fédéré/bi-jambe lorsque la Jambe 1 est raccrochée conformément à {{DE-02 § 5}}).
- **Règle d’isolation absolue (Option 3A)** : `metier-sync` ne dispose d’aucun accès local Moteur `#2` aux modules financiers (`budget`, `patrimoine`, `financement` étant détachés de Jambe 2). Toute observation des applications Jambe 1 (`:3410`) ou du Pivot Autonome Financement (`:3440`, `F_VIEW_integrity = 0`) transite exclusivement par le contrat inter-jambes Bi-CHUB (`:3400`), sans jamais écrire sur la Jambe 1.

| Champ `familyMetrics` (`5` champs) | Type / Unité | L3 | Seuil alerte | N2 fournisseur | Réaction Pilotage Programme |
|---|---|---|---|---|---|
| `activeUsersCount` | `integer` · utilisateurs | Oui | — | `budget` / `users` | Suivi d’adoption et capacité T1–T4 |
| `chubRequests24h` | `integer` · requêtes | Oui | — | `budget` / `m_prometheus` | Charge CHUB 24 h dans Cockpit |
| `financementEngineLinked` | `boolean` | Oui | `false` | `financement` (unique `F_`) | **Critique (`crit`)** si rupture de lien vers `"Financement"` |
| `functionalRegressionCount` | `integer` · anomalies | Oui | `> 0` | `budget` / `patrimoine` / `financement` | Bloque la promotion + ouvre ticket P1/P2 |
| `dataIntegrityOk` | `boolean` | Oui | `false` | `patrimoine` / `financement` (`F_VIEW_integrity`) | **Critique (`crit`)** : alerte externe + ticket P1 immédiat |

:::detail Clés Pivots `PF-*` (section)
`M_app_groups` (`PF-J2M-0632`) ; `integer` (`PF-J2S-0150`) ; `budget` (`PF-J2N-0688`) ; `users` (`PF-J2N-0695`) ; `financement` (`PF-J2N-0692`) ; `patrimoine` (`PF-J2N-0694`) — Onglet(s) : `04e_J2_Moteur2_Prg_Ops`, `04d_J2_m_shell`, `04c_J2_MW_N2_Exp_Forge`.
:::

## Tableau de synthèse des 5 familles et des 48 champs `familyMetrics`

| # | Famille (`familyCode`) | Groupe N3 `M_app_groups` | N2 Transverse unique | N2 fournisseurs attendus | Outils N3 | `familyMetrics` |
|---:|---|---|---|---|---:|---:|
| `0` | `pilotage_programme` | `grp_pilotage` | `ops-etats-outils` *(livré)* | `ops-gouvernance`, `ops-savoir`, `ops-tickets`, `ops-mco`, `ops-etats-outils` | `1` (`PRG-00`) | `8` |
| `1` | `maintenance` | `grp_maintenance` | `mnt-sync` | `mnt-deploiement`, `mnt-distribution-n3`, `mnt-admin-socle` | `3` (`OUT-MNT-01..03`) | `10` |
| `2` | `mco` | `grp_mco` | `mco-sync` | `mco-sauvegardes-rituels`, `mco-incidents-runbooks`, `ops-mco` | `3` (`OUT-MCO-01..03`) | `13` |
| `3` | `supervision` | `grp_supervision` | `sup-sync` | `sup-metriques-prometheus`, `sup-sondes-slo`, `sup-perf-capacite` | `3` (`OUT-SUP-01..03`) | `12` |
| `4` | `metier` | `grp_metier` | `metier-sync` | `budget`, `patrimoine`, `financement` | `1+` (`APP-METIER-*`) | `5` |
| — | **Total Jambe 2** | **`5` groupes N3** | **`5` transverses uniques** | **`14` fournisseurs N2** | **`11+` N3** | **`48` champs** |

:::retenir
Les 5 familles couvrent intégralement les besoins de maintenance, MCO, supervision, gouvernance et suivi métier de la Plateforme Forecast, avec **48 champs typés**, **0 recouvrement ambigu** et **100 % de respect du gel Jambe 1**.
:::

:::detail Clés Pivots `PF-*` (section)
`M_app_groups` (`PF-J2M-0632`) — Onglet(s) : `04e_J2_Moteur2_Prg_Ops`.
:::
