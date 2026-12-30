---
titre: Dictionnaire normatif des 48 champs familyMetrics
chapeau: Référentiel complet, famille par famille, des 48 indicateurs spécialisés de la table de communication EP_OUT_tool_states tels que validés par shared/produit/contrat-echange-outils.mjs (version RJSF-TOOL-EXCHANGE-1.0).
---
Ce dictionnaire reprend intégralement le tableau de référence des cinq familles d’outils et précise pour chaque champ son type, son unité, son caractère obligatoire au niveau de maturité `L3`, son seuil d’alerte, son module N2 producteur et son unique module N2 transverse consolidateur.

## Famille 0 · `pilotage_programme` (`8` champs · Transverse : `ops-etats-outils`)

| Champ `familyMetrics` | Type | Unité / Bornes | Requis L3 | Seuil alerte | N2 producteur |
|---|---|---|---|---|---|
| `programsManagedCount` | `integer` | programmes (`>= 0`) | Oui | — | `ops-gouvernance` |
| `projectsActiveCount` | `integer` | projets (`>= 0`) | Oui | — | `ops-gouvernance` |
| `deliverablesPromotedCount` | `integer` | livrables (`>= 0`) | Oui | — | `ops-gouvernance` |
| `deliverablesTotalCount` | `integer` | livrables (`>= 0`) | Oui | — | `ops-gouvernance` |
| `promotionGatePassRatePct` | `number` | `%` (`0..100`) | Oui | — | `ops-gouvernance` |
| `openAdrCount` | `integer` | arbitrages (`>= 0`) | Non | — | `ops-gouvernance` |
| `toolsTrackedCount` | `integer` | outils (`>= 0`) | Oui | — | `ops-etats-outils` |
| `kbArticlesPublishedCount` | `integer` | articles (`>= 0`) | Non | — | `ops-savoir` |

:::detail Clés Pivots `PF-*` (section)
`integer` (`PF-J2S-0150`) ; `ops-gouvernance` (`PF-J2N-0241`) ; `ops-etats-outils` (`PF-J2N-0140`) ; `ops-savoir` (`PF-J2N-0163`) — Onglet(s) : `04d_J2_m_shell`, `04c_J2_MW_N2_Exp_Forge`.
:::

## Famille 1 · `maintenance` (`10` champs · Transverse unique : `mnt-sync`)

| Champ `familyMetrics` | Type | Unité / Bornes | Requis L3 | Seuil alerte | N2 métier producteur |
|---|---|---|---|---|---|
| `instancesManagedCount` | `integer` | instances (`>= 0`) | Oui | — | `mnt-deploiement` |
| `instancesHealthyCount` | `integer` | instances (`>= 0`) | Oui | `< managed` | `mnt-deploiement` |
| `deploymentsTotal30d` | `integer` | déploiements (`>= 0`) | Oui | — | `mnt-deploiement` |
| `deploymentSuccessRatePct` | `number` | `%` (`0..100`) | Oui | `< 95` | `mnt-deploiement` |
| `configDriftCount` | `integer` | dérives (`>= 0`) | Oui | `> 0` | `mnt-deploiement` |
| `n3PackagesPublishedCount` | `integer` | paquets (`>= 0`) | Non | — | `mnt-distribution-n3` |
| `n3CompatibilityCollisionsCount` | `integer` | collisions (`>= 0`) | Non | `> 0` | `mnt-distribution-n3` |
| `pgSchemasIntegrityOk` | `boolean` | booléen | Oui | `false` | `mnt-admin-socle` |
| `lastDeploymentAt` | `string` | `iso8601` | Non | — | `mnt-deploiement` / `mnt-distribution-n3` |
| `lastIntegrityCheckAt` | `string` | `iso8601` | Non | — | `mnt-admin-socle` |

:::detail Clés Pivots `PF-*` (section)
`integer` (`PF-J2S-0150`) — Onglet(s) : `04d_J2_m_shell`.
:::

## Famille 2 · `mco` (`13` champs · Transverse unique : `mco-sync`)

| Champ `familyMetrics` | Type | Unité / Bornes | Requis L3 | Seuil alerte | N2 fournisseur |
|---|---|---|---|---|---|
| `backup321Compliant` | `boolean` | booléen | Oui | `false` | `mco-sauvegardes-rituels` |
| `lastBackupAgeHours` | `number` | heures (`>= 0`) | Oui | `> 26` | `mco-sauvegardes-rituels` |
| `lastRestoreTestOk` | `boolean` | booléen | Oui | `false` | `mco-sauvegardes-rituels` |
| `rpoMinutes` | `integer` | minutes (`>= 0`) | Oui | — | `mco-sauvegardes-rituels` |
| `rtoMinutes` | `integer` | minutes (`>= 0`) | Oui | — | `mco-sauvegardes-rituels` |
| `ritualsOverdueCount` | `integer` | rituels (`>= 0`) | Oui | `> 0` | `mco-sauvegardes-rituels` |
| `secretsExpiringSoonCount` | `integer` | secrets (`>= 0`) | Oui | `> 0` | `mco-sauvegardes-rituels` |
| `runbooksTestedCount` | `integer` | runbooks (`>= 0`) | Non | — | `mco-incidents-runbooks` |
| `runbooksTotalCount` | `integer` | runbooks (`>= 0`) | Non | — | `mco-incidents-runbooks` |
| `gameDaysCompletedCount` | `integer` | exercices (`>= 0`) | Non | — | `mco-incidents-runbooks` |
| `mttaMinutes` | `integer` | minutes (`>= 0`) | Non | — | `mco-incidents-runbooks` |
| `mttrMinutes` | `integer` | minutes (`>= 0`) | Non | — | `mco-incidents-runbooks` |
| `lastNightStatus` | `enum` | `ok\|anomalies\|fail\|unknown` | Oui | `fail` | `ops-mco` / `mco-sauvegardes-rituels` |

:::detail Clés Pivots `PF-*` (section)
`integer` (`PF-J2S-0150`) ; `fail` (`PF-J2S-0173`) ; `ops-mco` (`PF-J2N-0367`) — Onglet(s) : `04d_J2_m_shell`, `04c_J2_MW_N2_Exp_Forge`.
:::

## Famille 3 · `supervision` (`12` champs · Transverse unique : `sup-sync`)

| Champ `familyMetrics` | Type | Unité / Bornes | Requis L3 | Seuil alerte | N2 métier producteur |
|---|---|---|---|---|---|
| `metricsCollectedCount` | `integer` | métriques (`>= 0`) | Oui | `< expected` | `sup-metriques-prometheus` |
| `metricsExpectedCount` | `integer` | métriques (`>= 0`) | Oui | — | `sup-metriques-prometheus` |
| `probesActiveCount` | `integer` | sondes (`>= 0`) | Oui | — | `sup-sondes-slo` |
| `probesPassingCount` | `integer` | sondes (`>= 0`) | Oui | `< active` | `sup-sondes-slo` |
| `alertsFiringCount` | `integer` | alertes (`>= 0`) | Oui | `> 0` | `sup-metriques-prometheus` |
| `alertsCriticalCount` | `integer` | alertes (`>= 0`) | Oui | `> 0` | `sup-metriques-prometheus` |
| `sloBreachedCount` | `integer` | SLO (`>= 0`) | Oui | `> 0` | `sup-sondes-slo` |
| `pgDeadTuplesRatioPct` | `number` | `%` (`0..100`) | Non | `> 10` | `sup-perf-capacite` |
| `pgCacheHitRatioPct` | `number` | `%` (`0..100`) | Non | `< 95` | `sup-perf-capacite` |
| `capacityHeadroomPct` | `number` | `%` (`0..100`) | Oui | `< 20` | `sup-perf-capacite` |
| `activeCapacityTier` | `enum` | `T1\|T2\|T3\|T4` | Oui | — | `sup-perf-capacite` |
| `baselinesDriftCount` | `integer` | dérives (`>= 0`) | Non | `> 0` | `sup-perf-capacite` |

:::detail Clés Pivots `PF-*` (section)
`integer` (`PF-J2S-0150`) — Onglet(s) : `04d_J2_m_shell`.
:::

## Famille 4 · `metier` (`5` champs · Transverse unique : `metier-sync`)

| Champ `familyMetrics` | Type | Unité / Bornes | Requis L3 | Seuil alerte | N2 fournisseur |
|---|---|---|---|---|---|
| `activeUsersCount` | `integer` | utilisateurs (`>= 0`) | Oui | — | `budget` |
| `chubRequests24h` | `integer` | requêtes (`>= 0`) | Oui | — | `budget` |
| `financementEngineLinked` | `boolean` | booléen | Oui | `false` | `financement` |
| `functionalRegressionCount` | `integer` | anomalies (`>= 0`) | Oui | `> 0` | `budget` / `patrimoine` / `financement` |
| `dataIntegrityOk` | `boolean` | booléen | Oui | `false` | `patrimoine` / `financement` |

:::detail Clés Pivots `PF-*` (section)
`integer` (`PF-J2S-0150`) ; `budget` (`PF-J2N-0688`) ; `financement` (`PF-J2N-0692`) ; `patrimoine` (`PF-J2N-0694`) — Onglet(s) : `04d_J2_m_shell`, `04c_J2_MW_N2_Exp_Forge`.
:::
