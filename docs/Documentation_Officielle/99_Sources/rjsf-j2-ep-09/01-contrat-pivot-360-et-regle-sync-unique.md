---
titre: Zone d’échange Pivot 360°, contrat v1.0 et règle *-sync
chapeau: Anatomie des tables `EP_OUT_tool_*`, spécification des 48 familyMetrics de RJSF-TOOL-EXCHANGE v1.0 et justification architecturale du transverse unique `*-sync` par famille.
pieces: EP_OUT_tool_states, EP_OUT_tool_capabilities, EP_OUT_tool_state_history
---

## Anatomie de la zone d’échange (`ops-etats-outils`)

Le middleware N2 transverse **`ops-etats-outils`** possède trois tables isolées dans `"Operations"` :

| Table `"Operations"` | Préf. | Rôle dans la zone d’échange 360° |
| --- | --- | --- |
| `EP_OUT_tool_states` | `tst` | Fiche pivot unique par `toolCode` structurée en **7 blocs (A à G)** : identité/origine (`simule\|reel`), pilotage Programme, qualité/conformité, santé/SLO live, `familyMetrics`, `programDirectives` et réconciliation |
| `EP_OUT_tool_capabilities` | `tcp` | Suivi granulaire des fonctionnalités, services N2, sondes ou runbooks attendus par outil (`expectedN2Module`, `chubDemand`, `targetPhase`, `verifiedByEvidence`) |
| `EP_OUT_tool_state_history` | `tse` | Journal chronologique immuable des déclarations, transitions de phase, blocages, battements significatifs et bascules `simule → reel` |

{{figure: zoneEchangePivot360 | Zone d’échange Pivot 360° et règle du transverse unique *-sync :: Flux bidirectionnels entre Pilotage Programme, les 5 familles d’outils et les 3 moteurs SQL de consolidation.}}

## Contrat canonique `RJSF-TOOL-EXCHANGE v1.0` et 48 `familyMetrics`

Défini en module pur partagé (`shared/produit/contrat-echange-outils.mjs`, consultable à chaud via `CHUB.OPS.ETATS_OUTILS.CONTRAT.LIRE`), le contrat **`RJSF-TOOL-EXCHANGE-1.0`** fixe un tronc commun universel (identité, avancement, conformité CHUB/SQL/tests, disponibilité/SLO, directives descendantes) complété par **48 métriques spécialisées (`familyMetrics`)** typées, bornées et réparties sur les **5 familles canoniques** :

| Famille (`familyCode`) | Nb | Fournisseurs N2 attendus | Exemples de `familyMetrics` requises L3 |
| --- | ---: | --- | --- |
| **`pilotage_programme`** | 8 | `ops-gouvernance`, `ops-savoir`, `ops-tickets`, `ops-mco`, `ops-etats-outils` | `programsManagedCount`, `projectsActiveCount`, `deliverablesPromotedCount`, `promotionGatePassRatePct`, `toolsTrackedCount` |
| **`maintenance`** | 10 | `mnt-deploiement`, `mnt-distribution-n3`, `mnt-admin-socle` | `instancesManagedCount`, `instancesHealthyCount`, `deploymentSuccessRatePct`, `configDriftCount`, `pgSchemasIntegrityOk` |
| **`mco`** | 13 | `mco-sauvegardes-rituels`, `mco-incidents-runbooks`, `ops-mco` | `backup321Compliant`, `lastBackupAgeHours`, `lastRestoreTestOk`, `rpoMinutes`, `rtoMinutes`, `ritualsOverdueCount`, `lastNightStatus` |
| **`supervision`** | 12 | `sup-metriques-prometheus`, `sup-sondes-slo`, `sup-perf-capacite` | `metricsCollectedCount`, `probesActiveCount`, `probesPassingCount`, `alertsFiringCount`, `sloBreachedCount`, `activeCapacityTier` |
| **`metier`** | 5 | `budget`, `patrimoine`, `financement` | `activeUsersCount`, `chubRequests24h`, `financementEngineLinked`, `functionalRegressionCount`, `dataIntegrityOk` |
| **Total contrat v1.0** | **48** | **5 familles canoniques** | Validées par `validerMetriquesFamille` + taux `contractCompletenessPct` |

À chaque push entrant (`CHUB.OPS.ETATS_OUTILS.COMMUNIQUER` ou `BATTEMENT`), `validerMetriquesFamille` contrôle les types (`integer`, `number`, `boolean`, `enum`, `string`), les bornes (`min`/`max`), calcule `contractCompletenessPct` (`0..100 %`) et rejette toute clé invalide (ou manquante en mode `validationContratStrict = true`).

## La règle stricte : 1 unique transverse `*-sync` par famille

Le profil de performance `PERFS_TRANSVERSES_N2` (`shared/produit/forge-contrats.mjs`) classe **`ops-etats-outils`** comme transverse plateforme **lourd** (`perfTier: 'lourd'`, `perfScore: 7/10`, `latencyImpactMs: 9 ms`, drapeaux `pg-write`, `sse-broadcast`, `pivot-360`) parce que chaque écriture sur `EP_OUT_tool_states` invalide les vues 360° et diffuse un événement sur les bus N2 et SSE.

Pour préserver les performances de la plateforme à grande échelle, l’architecture impose une règle non négociable : **au sein de chaque famille d’outils, un seul et unique module transverse spécialisé `*-sync`** (ex. `mnt-sync`, `mco-sync`, `sup-sync`, `metier-sync`) est autorisé à écrire dans `ops-etats-outils`. Les lignes de service métier d’une famille ne poussent jamais individuellement leurs battements au Pivot 360° ; elles agrègent leur état via leur point de synchronisation familial unique.
