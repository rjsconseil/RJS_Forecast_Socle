---
titre: Zone d’échange Pivot 360°, MCO et Portail des Outils
courant: Pivot 360° & Portail Outils
chapeau: Comment ops-etats-outils consolide l’état, les capacités et les 48 familyMetrics de toutes les familles dans EP_OUT_tool_states, relaie les directives descendantes du Programme et motorise le portail unifié et l’ordonnanceur MCO.
image: un échangeur central bidirectionnel où chaque famille publie sa télémétrie par un unique *-sync et reçoit ses directives
pieces: EP_OUT_tool_states, EP_OUT_tool_capabilities, EP_OUT_tool_state_history, EP_OUT_tools, FUNC_EP_OUT_pivot_360, EP_MCO_tasks
---
## La Zone d’échange Pivot 360° (`ops-etats-outils`)

Deuxième middleware transverse du Pool N2 #1 (`16` demandes `CHUB.OPS.ETATS_OUTILS.*`), **`ops-etats-outils`** incarne le contrat d’échange canonique **`RJSF-TOOL-EXCHANGE-1.0`** (`shared/produit/contrat-echange-outils.mjs`). Il repose sur **trois tables `"Operations"` complémentaires** :

| Table Pivot (`"Operations"`) | Colonnes | Rôle dans la consolidation 360° |
| :--- | :---: | :--- |
| **`EP_OUT_tool_states`** | `66` | État instantané de chaque outil : identité, rattachement programme/livrable, phase `lifecyclePhase` (verrouillée par `M_transitions`), qualité/CI, santé opérationnelle, SLO/latence, `dataOrigin` (`simule\|reel\|mixte`), bloc `familyMetrics` (JSONB validé) et bloc `programDirectives` |
| **`EP_OUT_tool_capabilities`** | `17` | Suivi granulaire des capacités, services N2, sondes et runbooks par outil (`capabilityCode`, `expectedN2Module`, `chubDemand`, `status`, `progressPct`, `verifiedByEvidence`) |
| **`EP_OUT_tool_state_history`** | `15` | Journal chronologique des échanges, transitions de phase, blocages déclarés et directives émises (les battements stables mettent à jour `lastHeartbeatAt` sans saturer l’historique) |

### Discipline d’écriture et consolidation SQL (`epOutPivot`, `epOutAvancementFamilles`)

La règle d’architecture **`DE-03`** est stricte : au sein de chaque famille d’outils, **un unique module N2 transverse `*-sync`** (`mnt-sync`, `mco-sync`, `sup-sync`, `metier-sync` — complété par `ops-etats-outils` pour la Famille 0 et futur `dev-sync` pour Forge Forecast) est habilité à consolider les contributions des N2 métier de sa famille, à valider les métriques via `validerMetriquesFamille()`, puis à écrire dans `EP_OUT_tool_states`.

En lecture, trois routines SQL pures produisent la vue 360° sans aucun calcul JavaScript :
1. **`FUNC_EP_OUT_pivot_360`** (`EP_res_OUT_pivot_360` / lecture `epOutPivot`) : joint `EP_OUT_tool_states`, `EP_OUT_tool_capabilities`, `PRG_projects`, `PRG_deliverables`, `EP_TCK_tickets`, `EP_INC_tickets`, `EP_MCO_tasks`/`runs` et `PRG_kb_articles` pour déduire la santé consolidée (`consolidatedHealth`), le dépassement SLO (`sloBreached`), l’avancement effectif et le score de complétude contractuelle (`contractCompletenessPct`).
2. **`FUNC_EP_OUT_avancement_familles`** (`EP_res_OUT_avancement_familles` / lecture `epOutAvancementFamilles`) : agrège l’avancement, la conformité et l’origine des données (`simule` vs `reel`) pour chacune des familles.
3. **`FUNC_EP_OUT_matrice_croisee_n2`** : fournit pour un outil donné la liste détaillée de ses liens multi-N2 (projets, tickets, incidents, tâches MCO, articles KB).

{{figure: zoneEchangePivot360 | Zone d’échange Pivot 360° bidirectionnelle (`ops-etats-outils`) :: Les 4 synchroniseurs `*-sync` poussent les 48 `familyMetrics` validés dans `EP_OUT_tool_states` ; en retour, le Programme diffuse ses directives descendantes et déclenche automatiquement tickets et lacunes sur état critique.}}

## Les 48 `familyMetrics` et le mode simulation → réel

Le contrat `RJSF-TOOL-EXCHANGE-1.0` fige **48 indicateurs spécialisés** répartis sur les familles suivies, chacun typé (`integer`, `number`, `boolean`, `enum`, `string`), borné et muni de son seuil d’alerte et de son caractère obligatoire au niveau de maturité `L3` :

| Famille | Transverse `*-sync` | Nb champs | Exemples de `familyMetrics` normés et seuils d’alerte |
| :--- | :--- | :---: | :--- |
| **0 · `pilotage_programme`** | `ops-etats-outils` | `8` | `programsManagedCount`, `deliverablesPromotedCount`, `promotionGatePassRatePct`, `toolsTrackedCount`, `kbArticlesPublishedCount` |
| **1 · `maintenance`** | `mnt-sync` | `10` | `instancesManagedCount`, `deploymentSuccessRatePct` (`< 95`), `configDriftCount` (`> 0`), `n3CompatibilityCollisionsCount` (`> 0`), `pgSchemasIntegrityOk` (`false`) |
| **2 · `mco`** | `mco-sync` | `13` | `backup321Compliant` (`false`), `lastBackupAgeHours` (`> 26`), `lastRestoreTestOk` (`false`), `rpoMinutes`, `rtoMinutes`, `ritualsOverdueCount` (`> 0`), `secretsExpiringSoonCount` (`> 0`), `lastNightStatus` (`fail`) |
| **3 · `supervision`** | `sup-sync` | `12` | `metricsCollectedCount`, `probesPassingCount`, `alertsCriticalCount` (`> 0`), `sloBreachedCount` (`> 0`), `pgDeadTuplesRatioPct` (`> 10`), `pgCacheHitRatioPct` (`< 95`), `capacityHeadroomPct` (`< 20`), `activeCapacityTier` (`T1..T4`) |
| **4 · `metier`** | `metier-sync` | `5` | `activeUsersCount`, `chubRequests24h`, `financementEngineLinked` (`false`), `functionalRegressionCount` (`> 0`), `dataIntegrityOk` (`false`) |

Tant qu’un module N2 spécialisé n’est pas encore connecté en télémétrie réelle, la commande `CHUB.OPS.ETATS_OUTILS.SIMULER` permet d’exercer l’intégralité du Pivot 360° selon trois scénarios déterministes (`nominal_complet`, `montee_v2_en_cours`, `tension_exploitation`) marqués `dataOrigin: 'simule'`. Dès que le `*-sync` réel publie un premier paquet, l’outil bascule automatiquement en `dataOrigin: 'reel'` (ou `'mixte'` si certaines capacités restent simulées).

## Directives descendantes et réactions croisées

La communication dans le Pivot 360° est **strictement bidirectionnelle** :

- **Sens descendant (Programme → Outils)** : via `CHUB.OPS.ETATS_OUTILS.PILOTER`, le chef de programme inscrit dans `programDirectives` les actions attendues (`requestedActions`), les capacités requises (`requiredCapabilities`), la fenêtre d’intervention (`maintenanceWindow`), un drapeau de gel (`freezeActive: true`) et une note de priorité (`priorityNote`). Chaque outil consulte ses directives via `CHUB.OPS.ETATS_OUTILS.DIRECTIVES.LIRE` avant tout acte sensible.
- **Réactions automatiques sur dégradation réelle (`onToolStateChange`)** : lorsqu’un outil en mode `reel` passe en `healthStatus = 'crit'`, `operationalStatus = 'bloque'` ou épuise son budget d’erreur SLO (`<= 0`), deux extensions P6 réagissent immédiatement sans intervention humaine :
  1. `ops-tickets` ouvre (ou déduplique par `pivot:<toolCode>:<statut>`) un ticket incident `P1`/`P2` dans `EP_TCK_tickets` ;
  2. `ops-gouvernance` ouvre une lacune bloquante dans `PRG_gaps` afin de geler toute promotion de livrable (`C4`) tant que le blocage n’est pas levé.

## Portail des Outils et Ordonnanceur MCO sécurisé

### Portail unifié de lancement (`EP_OUT_tools` & `FUNC_EP_OUT_sante_live`)

La table `EP_OUT_tools` recense les outils accessibles depuis `/programme/portail` avec leurs routes, préfixes CHUB, versions, capacités et synchronisation d’empreintes SHA-256 des spécifications PDF. La lecture SQL **`epOutSanteLive`** (`EP_res_OUT_sante_live`) calcule en temps réel la pastille santé de chaque carte (`ok`, `warn`, `crit`, `unknown`) en croisant les tickets ouverts, les tickets `P1`/`P2` et les tâches MCO en échec ou en retard.

### Ordonnanceur MCO liste blanche (`ops-mco`)

Le middleware **`ops-mco`** (`10` demandes `CHUB.OPS.MCO.*`) pilote les tâches périodiques (`EP_MCO_tasks`), journalise chaque exécution (`EP_MCO_runs`) et capture les sondes multi-moteurs (`EP_SUP_checks`). Toute exécution réelle (`CHUB.OPS.MCO.EXECUTER_REEL`) est verrouillée par trois barrières strictes :

1. **Verrou consultatif PostgreSQL** (`pg_try_advisory_lock` sur clé `FUNC_EP_MCO_cle_verrou` = `ops-mco:<schema>:<taskId>`) empêchant deux exécutions concurrentes ;
2. **Liste blanche fermée de `7` commandes `npm`** exécutées via `execFile(..., { shell: false })` — **zéro shell arbitraire** : `base:verifier`, `base:sauvegarder`, `base:preparer`, `base:nettoyer`, `nuit`, `docs:officielle:verifier`, `sbom:generer` ;
3. **Masquage systématique des secrets** (`masquerSecretsSortie` sur URL `postgres://`, jetons `Bearer`, `SOCLE_*`) avant persistance et ouverture automatique d’un ticket `EP_TCK_tickets` en cas d’échec (`autoOpenTicketOnFail: true`).
