---
titre: Contrats détaillés des Familles 0, 1 et 2 (Pilotage, Maintenance, MCO)
courant: Contrats Familles 0, 1 et 2 (Pilotage, Maint., MCO)
chapeau: Spécification normative des échanges, des modules N2 fournisseurs attendus, des synchroniseurs uniques et des 31 champs spécialisés familyMetrics couvrant les familles pilotage_programme, maintenance et mco.
image: trois chaînes de production ordonnées où chaque indicateur technique remonte de son module N2 métier jusqu’au tableau de bord 360° sans ambiguïté de propriétaire
pieces: `ops-etats-outils`, `ops-gouvernance`, `ops-savoir`, `ops-tickets`, `ops-mco`, `mnt-sync`, `mnt-deploiement`, `mnt-distribution-n3`, `mnt-admin-socle`, `mco-sync`, `mco-sauvegardes-rituels`, `mco-incidents-runbooks`, `EP_OUT_tool_states`
---
## Famille 0 · `pilotage_programme` (l’Orchestrateur lui-même)

L’outil maître **`PRG-00`** (`Pilotage_Programme_Core`) applique sa propre discipline : il se suit lui-même dans la table de communication `EP_OUT_tool_states` afin que son avancement, ses propres bugs, ses évolutions et sa santé soient visibles au même titre que les autres familles.

- **Module N2 transverse unique** : **`ops-etats-outils`** (auto-consolidé avec les 4 autres modules du Pool N2 #1 : `ops-gouvernance`, `ops-savoir`, `ops-tickets`, `ops-mco`).
- **Application N3 & groupe `M_app_groups`** : `PRG-00` (`Pilotage_Programme_Core`, signature `sig:app:pilotage-programme-core`, groupe **`grp_pilotage`**, route `/programme`).
- **Statut de mise en œuvre** : **Pool N2 #1 déjà livré et vérifié PG 17** ; l’alimentation automatique périodique des `8` champs `familyMetrics` de `PRG-00` par agrégation SQL directe des tables `PRG_*` fera basculer `PRG-00` de `simule` à `reel`.

| Champ `familyMetrics` (`8` champs) | Type / Unité | L3 | Producteur N2 source | Consommateurs & usage 360° |
|---|---|---|---|---|
| `programsManagedCount` | `integer` (`>= 0`) · programmes | Oui | `ops-gouvernance` (`PRG_programs`) | Cockpit exécutif, Comité |
| `projectsActiveCount` | `integer` (`>= 0`) · projets | Oui | `ops-gouvernance` (`PRG_projects`) | Charge & feuille de route |
| `deliverablesPromotedCount` | `integer` (`>= 0`) · livrables | Oui | `ops-gouvernance` (`PRG_deliverables`) | Porte de promotion 8/8 |
| `deliverablesTotalCount` | `integer` (`>= 0`) · livrables | Oui | `ops-gouvernance` (`PRG_deliverables`) | Ratio de maturité corpus |
| `promotionGatePassRatePct` | `number` (`0..100`) · `%` | Oui | `ops-gouvernance` (`PRG_promotion_checks`) | Score de préparation officielle |
| `openAdrCount` | `integer` (`>= 0`) · arbitrages | Non | `ops-gouvernance` (`PRG_decisions`) | Alerte arbitrages en attente |
| `toolsTrackedCount` | `integer` (`>= 0`) · outils | Oui | `ops-etats-outils` (`EP_OUT_tool_states`) | Couverture du parc 5 familles |
| `kbArticlesPublishedCount` | `integer` (`>= 0`) · articles | Non | `ops-savoir` (`PRG_kb_articles`) | Capitalisation connaissance |

:::detail Clés Pivots `PF-*` (section)
`EP_OUT_tool_states` (`PF-J2M-0713`) ; `ops-etats-outils` (`PF-J2N-0140`) ; `ops-gouvernance` (`PF-J2N-0241`) ; `ops-savoir` (`PF-J2N-0163`) ; `ops-tickets` (`PF-J2N-0314`) ; `ops-mco` (`PF-J2N-0367`) ; `M_app_groups` (`PF-J2M-0632`) ; `champs` (`PF-J2A-0001`) ; *+6 autre(s) clé(s) en récapitulatif* — Onglet(s) : `04e_J2_Moteur2_Prg_Ops`, `04c_J2_MW_N2_Exp_Forge`, `04b_J2_Apps_N3_Exp_Forge`.
:::

## Famille 1 · `maintenance` (Maintenance & Déploiement)

La Famille 1 gouverne l’installation multi-environnements, la configuration déclarative `forecast-instance.yaml`, la distribution de paquets `.rjs-app.tgz` et l’intégrité PostgreSQL 17 / socle.

- **Module N2 transverse unique obligatoire** : **`mnt-sync`** (`role: 'transverse'`).
- **Groupe `M_app_groups` & 3 applications N3 dédiées** : groupe **`grp_maintenance`** réunissant `OUT-MNT-01` (`sig:app:out-mnt-01`), `OUT-MNT-02` (`sig:app:out-mnt-02`) et `OUT-MNT-03` (`sig:app:out-mnt-03`). Le groupe autorise leurs appels signés inter-N3 (ex. `OUT-MNT-01` interrogeant `OUT-MNT-02` avant déploiement d’un paquet `.rjs-app.tgz`) sans jamais coupler leurs N2 `metier`.
- **Modules N2 métier fournisseurs attendus (`3`)** :
  1. **`mnt-deploiement`** → alimente **`OUT-MNT-01`** (*Installation, Déploiement & Configuration*, `/exploitation/installation`) : inventaire parc, diff YAML, déploiements.
  2. **`mnt-distribution-n3`** → alimente **`OUT-MNT-02`** (*Catalogue & Distribution Applications N3*, `/exploitation/catalogue-n3`) : registre `.rjs-app.tgz`, anti-collisions SQL, matrice Flotte, purge 2 temps (`SQLSTATE 2BP01`).
  3. **`mnt-admin-socle`** → alimente **`OUT-MNT-03`** (*Administration Base, Moteurs & Socle*, `/admin`) : chaîne `base:*`, intégrité des 5 schémas, SBOM CycloneDX 1.5, gel Jambe 1.

| Champ `familyMetrics` (`10` champs) | Type / Unité | L3 | Seuil alerte | N2 métier producteur | Réaction Pilotage Programme |
|---|---|---|---|---|---|
| `instancesManagedCount` | `integer` · instances | Oui | — | `mnt-deploiement` | Dimensionnement parc dans Cockpit |
| `instancesHealthyCount` | `integer` · instances | Oui | `< managed` | `mnt-deploiement` | Passage `warn`/`crit` si instance dégradée |
| `deploymentsTotal30d` | `integer` · déploiements | Oui | — | `mnt-deploiement` | Vélocité livraisons sur Comité |
| `deploymentSuccessRatePct` | `number` (`0..100`) · `%` | Oui | `< 95` | `mnt-deploiement` | Alerte qualité déploiement + risque |
| `configDriftCount` | `integer` · dérives | Oui | `> 0` | `mnt-deploiement` | `healthStatus = warn` + signalement dérive YAML |
| `n3PackagesPublishedCount` | `integer` · paquets | Non | — | `mnt-distribution-n3` | Catalogue N3 dans Portail (`ops-savoir`) |
| `n3CompatibilityCollisionsCount` | `integer` · collisions | Non | `> 0` | `mnt-distribution-n3` | Blocage publication + lacune `PRG_gaps` |
| `pgSchemasIntegrityOk` | `boolean` | Oui | `false` | `mnt-admin-socle` | **Critique (`crit`)** : ticket P1 + alerte externe |
| `lastDeploymentAt` | `string` (`iso8601`) | Non | — | `mnt-deploiement` / `mnt-distribution-n3` | Traçabilité release sur `DETAIL_360` |
| `lastIntegrityCheckAt` | `string` (`iso8601`) | Non | — | `mnt-admin-socle` | Fraîcheur contrôle 5 schémas PG 17 |

{{figure: chaine-familles-maintenance-mco | Chaîne d’alimentation des Familles 1 (Maintenance) et 2 (MCO) via leurs uniques modules N2 transverses mnt-sync et mco-sync. :: Chaque module N2 métier produit exclusivement les métriques de son domaine ; le synchroniseur unique de famille consolide, valide et pousse vers EP_OUT_tool_states.}}

:::detail Clés Pivots `PF-*` (section)
`M_app_groups` (`PF-J2M-0632`) ; `integer` (`PF-J2S-0150`) ; `ops-savoir` (`PF-J2N-0163`) ; `PRG_gaps` (`PF-J2M-0719`) — Onglet(s) : `04e_J2_Moteur2_Prg_Ops`, `04d_J2_m_shell`, `04c_J2_MW_N2_Exp_Forge`.
:::

## Famille 2 · `mco` (Maintien en Condition Opérationnelle)

La Famille 2 porte la continuité de service, la preuve 3-2-1 des sauvegardes, les rituels périodiques, la rotation zéro-secret des clés, les 12 runbooks `I-01..I-12`, les exercices PRA Game Day et l’ordonnanceur MCO.

- **Module N2 transverse unique obligatoire** : **`mco-sync`** (`role: 'transverse'`).
- **Groupe `M_app_groups` & 3 applications N3 dédiées** : groupe **`grp_mco`** réunissant `OUT-MCO-01` (`sig:app:out-mco-01`), `OUT-MCO-02` (`sig:app:out-mco-02`) et `OUT-MCO-03` (`sig:app:out-mco-03`). Les trois outils coopèrent fonctionnellement via appels signés inter-N3 (ex. `OUT-MCO-02` vérifiant l’état 3-2-1 de `OUT-MCO-01` durant un Game Day ou `OUT-MCO-03` déclenchant un rituel `OUT-MCO-01`) tout en gardant leurs N2 `metier` étanches.
- **Modules N2 fournisseurs attendus (`3`)** :
  1. **`mco-sauvegardes-rituels`** → alimente **`OUT-MCO-01`** (*Nuits, Sauvegardes 3-2-1, Rituels & Secrets*, `/exploitation/mco`).
  2. **`mco-incidents-runbooks`** → alimente **`OUT-MCO-02`** (*Incidents, 12 Runbooks `I-01..I-12` & Game Day*, `/exploitation/incidents`).
  3. **`ops-mco`** *(déjà livré dans le Pool #1)* → alimente **`OUT-MCO-03`** (*Ordonnanceur MCO, Tickets & Base KB*, `/programme/exploitation`) et participe à la consolidation des bilans de nuit.

| Champ `familyMetrics` (`13` champs) | Type / Unité | L3 | Seuil alerte | N2 fournisseur | Réaction Pilotage Programme |
|---|---|---|---|---|---|
| `backup321Compliant` | `boolean` | Oui | `false` | `mco-sauvegardes-rituels` | **Critique (`crit`)** : ticket P1 + alerte externe P1 |
| `lastBackupAgeHours` | `number` · heures | Oui | `> 26` | `mco-sauvegardes-rituels` | Passage `warn` (> 26 h) / `crit` (> 48 h) |
| `lastRestoreTestOk` | `boolean` | Oui | `false` | `mco-sauvegardes-rituels` | **Critique (`crit`)** : lacune bloquante + ticket P1 |
| `rpoMinutes` | `integer` · min | Oui | — | `mco-sauvegardes-rituels` | Conformité PRA dans Comité |
| `rtoMinutes` | `integer` · min | Oui | — | `mco-sauvegardes-rituels` | Conformité PRA dans Comité |
| `ritualsOverdueCount` | `integer` · rituels | Oui | `> 0` | `mco-sauvegardes-rituels` | Passage `warn` + alerte MCO |
| `secretsExpiringSoonCount` | `integer` · secrets | Oui | `> 0` | `mco-sauvegardes-rituels` | `securityAuditStatus = avertissement` + ticket P2 |
| `runbooksTestedCount` | `integer` · runbooks | Non | — | `mco-incidents-runbooks` | Avancement terrain `RJSF-ME-02` |
| `runbooksTotalCount` | `integer` · runbooks | Non | — | `mco-incidents-runbooks` | Dénominateur couverture runbooks (`12`) |
| `gameDaysCompletedCount` | `integer` · exercices | Non | — | `mco-incidents-runbooks` | Preuves PRA dans `ops-gouvernance` |
| `mttaMinutes` | `integer` · min | Non | — | `mco-incidents-runbooks` | Corrélation avec `expTicketsSla` (`ops-tickets`) |
| `mttrMinutes` | `integer` · min | Non | — | `mco-incidents-runbooks` | Corrélation avec `expTicketsSla` (`ops-tickets`) |
| `lastNightStatus` | `enum` (`ok\|anomalies\|fail\|unknown`) | Oui | `fail` | `ops-mco` / `mco-sauvegardes-rituels` | **`fail` → `crit`** + ticket P1 + alerte externe |

:::retenir
Les `31` indicateurs des Familles 0, 1 et 2 couvrent 100 % du pilotage programme, de l’industrialisation déploiement/distribution et de la continuité opérationnelle 3-2-1/PRA. Chaque champ a un propriétaire N2 métier unique et un consolidateur transverse unique (`ops-etats-outils`, `mnt-sync`, `mco-sync`).
:::

:::detail Clés Pivots `PF-*` (section)
`M_app_groups` (`PF-J2M-0632`) ; `ops-mco` (`PF-J2N-0367`) ; `integer` (`PF-J2S-0150`) ; `ops-gouvernance` (`PF-J2N-0241`) ; `ops-tickets` (`PF-J2N-0314`) ; `fail` (`PF-J2S-0173`) ; `ops-etats-outils` (`PF-J2N-0140`) — Onglet(s) : `04e_J2_Moteur2_Prg_Ops`, `04c_J2_MW_N2_Exp_Forge`, `04d_J2_m_shell`.
:::
