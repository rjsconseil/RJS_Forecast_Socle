---
titre: Double socle N2 de la Jambe 2 et synergies N3
chapeau: Comment les dix applications N3 de maintenance de la Jambe 2 disposent simultanément des 7 middlewares N2 historiques déjà greffés sur Moteur #2 (dont l’accès symétrique à l’unique F_) et de 6 middlewares ops-* N2 spécialisés sous règle P6 stricte.
image: deux rangées d’organes intermédiaires propres à la Jambe 2 — les sept briques historiques greffées et les six briques ops-* — servant dix postes de maintenance sans jamais percer vers le Moteur #1
pieces: `M_app_signatures`, `M_app_module_params`, `M_app_groups`, `M_tables`, `M_procedures`, `M_readings`, `M_transitions`, `REG_parameters`, `F_EXT_4_envelopes`
---
## La règle d’or : tout rester standard sous le niveau N2

La promesse centrale de la Plateforme nue RJS Forecast tient en une phrase : **pour bâtir une suite d’applications sur l’une ou l’autre jambe, on ne touche jamais à ce qui se trouve sous le niveau `N2`.** Le code spécifique vit exclusivement dans les middlewares `N2`, les applications orchestratrices `N3` branchées sur `CHUB`, et l’habitacle Angular.

Sur le Moteur `#2` (`"Program"` + `"Operations"`), toute la fondation basse est ainsi **100 % standard et identique à la Jambe 1** grâce à la greffe par copie livrée en v0.6 ({{MR-01 § 15}}, {{DA-01 § 3}}) :

- **Strate `S1`–`S2` (`M_ #2` + `m_shell` + `F_` unique)** : le paquet standard `@rjs/moteur-site` `3.0.0` sans aucune fourche, plus le branchement symétrique `j2::` sur l’unique Moteur de Financement `F_`.
- **Niveau `N0` (Socle transverse greffé)** : `users` (projection SSO paresseuse sans secrets depuis Moteur `#1`), `administration` (paramètres `REG_*`, `/admin/<Module>`, profils `M_app_module_params`), `object-management` (`om.command`, révisions optimistes, idempotence, `M_journal`).
- **Niveau `N1` (Noyau générique greffé)** : `core` (projets `MP_core_projects` et tâches `MP_tasks` hiérarchiques neutres, prêts à l’emploi sur `"Program"`).

{{figure: architecture-n0-n3-exploitation | Empilement architectural N0 à N3 de la Jambe 2 (double socle N2). :: Sous N2, N0 et N1 sont 100 % standards. Au niveau N2, les 4 familles de maintenance N3 consomment librement les 7 middlewares N2 historiques déjà greffés (avec accès symétrique à l’unique F_) et les 6 middlewares ops-* N2 isolés sous règle P6.}}

:::detail Clés Pivots `PF-*` (section)
`users` (`PF-J2N-0695`) ; `administration` (`PF-J2N-0687`) ; `M_app_module_params` (`PF-J2M-0633`) ; `M_journal` (`PF-J2M-0652`) ; `core` (`PF-J2N-0690`) ; `MP_tasks` (`PF-J2M-0757`) — Onglet(s) : `04c_J2_MW_N2_Exp_Forge`, `04e_J2_Moteur2_Prg_Ops`.
:::

## Pilier A (live v0.6) : les 7 middlewares N2 historiques greffés sur Moteur `#2`

Avant même le démarrage des lots d’extraction `ops-*`, les **sept middlewares N2 historiques** de la Jambe 1 sont **déjà copiés, installés, testés et disponibles localement sur le Moteur `#2`** (`SOCLE_N0_N2_JAMBE2`, `27` lectures SQL nommées, `5` tables de détails normalisés, `5` organes `M6`–`M9`) :

| Middleware N2 historique greffé | Schéma & moteur sous-jacent | Usages offerts gratuitement aux 4 familles de maintenance N3 (Jambe 2) |
|---|---|---|
| **`financement`, `budget`, `patrimoine`** *(exclus de J2 · Option 3A)* | **Détachés de la Jambe 2** (`MODULES_EXCLUS_JAMBE2_FINANCEMENT`) | Retirés de CHUB #2 par `filtrerModulesJambe2()` ; le Moteur Financement `F_` est exposé en **Pivot Autonome `:3440`** (`6` demandes `CHUB.MOTEUR_FINANCEMENT.*`, rattaché à Jambe 1). |
| **`budget`** | `"Program"` (`MB_*`, `MQ_*`, `M_EXT_0_movements`) | Suivi des dépenses réelles et prévues d’infrastructure (licences, serveurs, prestations) directement raccordé aux enveloppes de `F_` sur la Jambe 2. |
| **`patrimoine`** | `"Program"` (`PT_*` + actifs & dépréciation) | Valorisation et amortissement/dépréciation des actifs matériels, serveurs ou licences gérés par la DSI (`actifsActifs`, taux standard). |
| **`cycle`** | `"Program"` (`CL_*`) | Cadences périodiques, clôtures mensuelles/trimestrielles de suivi programme ou de budgets d’exploitation, liaison périodique. |
| **`calendar`** | `"Program"` (calendrier transverse) | Agrégation calendaire unifiée des échéances, jalons, fenêtres de maintenance et rituels MCO. |
| **`navigation`** | `"Program"` (navigation dynamique) | Construction déclarative et filtrée par rôle des menus et passerelles des applications de la Jambe 2. |
| **`applications`** | `"Program"` (`AA_*`) | Cinq espaces autonomes génériques (notes, listes, repères) directement réutilisables par une application de maintenance. |

Parce que ces sept modules tournent nativement sur le **Moteur `#2`** (avec branchement symétrique sur l’unique **`F_`**), **aucune application de la Jambe 2 n’a jamais besoin de solliciter le Moteur `#1`** : l’étanchéité par jambe est totale.

:::detail Clés Pivots `PF-*` (section)
`SOCLE_N0_N2_JAMBE2` (`PF-J2S-0014`) ; `financement` (`PF-J2N-0692`) ; `M_app_module_params` (`PF-J2M-0633`) ; `budget` (`PF-J2N-0688`) ; `M_EXT_0_movements` (`PF-J2M-0802`) ; `patrimoine` (`PF-J2N-0694`) ; `cycle` (`PF-J2N-0691`) ; `calendar` (`PF-J2N-0689`) ; *+1 autre(s) clé(s) en récapitulatif* — Onglet(s) : `04d_J2_m_shell`, `04c_J2_MW_N2_Exp_Forge`, `04e_J2_Moteur2_Prg_Ops`.
:::

## Pilier B (cible `LOT-DE-01`) : analyse des synergies et 6 middlewares `ops-*` N2

Pour couvrir les besoins propres à l’ingénierie d’exploitation sans rien dupliquer entre les 10 produits N3, l’analyse croisée de toutes les fonctionnalités (41 acquis + 43 évolutions de `Pilotage_Programme` et les 9 outils spécialisés) dégage exactement **six middlewares `ops-*` N2 complémentaires** (*L = lecture nommée via `M_readings`, E = écriture propriétaire ou enveloppe `RJSF-OPS-EVENT`, gras = domaine principal*) :

| Produit N3 | `ops-parc` *(Tech)* | `ops-savoir` *(Transv)* | `ops-gouv.` *(Métier)* | `ops-tickets` *(Métier)* | `ops-mco` *(Métier)* | `ops-telem.` *(Métier)* |
|---|:---:|:---:|:---:|:---:|:---:|:---:|
| `Pilotage_Programme_Core` | L | L / E | **L / E** | **L / E** | L | L |
| `Maintenance_Ope` | **L / E** | L / E | E *(preuves)* | E *(envel.)* | — | L *(T1–T4)* |
| `Maintenance_Distrib` | **L / E** | L | E *(preuves)* | E *(envel.)* | — | — |
| `Maintenance_Admin` | L / E | L | — | E *(envel.)* | — | L |
| `MCO_Continuite` | L | L | E *(preuves)* | E *(envel.)* | **L / E** | — |
| `MCO_Incidents` | L | **L / E** *(KB)* | E *(preuves)* | **L / E** | L | L |
| `MCO_Ordonnanceur` | **L / E** *(exec)* | L | — | E *(auto-tck)* | **L / E** | L *(sondes)* |
| `Supervision_…_TempsReel` | L | L | — | E *(escalade)* | L *(fenêtres)* | **L / E** |
| `Supervision_…_Disponibilite` | L | L | E *(preuves)* | E *(alerte)* | L *(fenêtres)* | **L / E** |
| `Supervision_…_Performances` | L *(YAML)* | L | E *(preuves)* | E *(régression)* | — | **L / E** |

{{figure: matrice-synergies-n3-n2 | Factorisation des synergies sur la Jambe 2 : 10 produits N3 servis par le double socle N2. :: Chaque application N3 signe ses appels vers les 7 N2 historiques greffés (dont le relais symétrique F_) et les 6 middlewares ops-* N2 ; aucune logique métier ni SQL n’est dupliquée.}}

:::detail Clés Pivots `PF-*` (section)
`M_readings` (`PF-J2M-0654`) ; `ops-savoir` (`PF-J2N-0163`) ; `ops-tickets` (`PF-J2N-0314`) ; `ops-mco` (`PF-J2N-0367`) — Onglet(s) : `04e_J2_Moteur2_Prg_Ops`, `04c_J2_MW_N2_Exp_Forge`.
:::

## Spécification des six middlewares `ops-*` N2 (règle P6 stricte)

Conformément au **principe `P6`** ({{MR-01 § 15.7}} : *deux middlewares métier N2 ne dépendent jamais l’un de l’autre*), les six modules `ops-*` sont typés en **1 technique**, **1 transverse** et **4 métier strictement indépendants** :

### 1. `ops-etats-outils` & `ops-2iam` *(Livrés en V2.0 ; `ops-parc` & `ops-telemetry` = nomenclature de conception v0.6 remplacée par les 14 N2 livrés)*

- **Rôle.** Source de vérité unique sur l’infrastructure gérée : registre des instances (`EP_EXP_instances`), topologie des 4 schémas PG 17, manifestes `forecast-instance.yaml` + diff LCS (`EP_EXP_manifests`), journal des déploiements & réceptions (`EP_INS_*`), catalogue et compatibilité des paquets N3 (`EP_DST_*`, garde `RESTRICT 2BP01`), moteur d’exécution de commandes serveur par liste blanche stricte et verrous consultatifs PostgreSQL (`pg_try_advisory_lock`).
- **Procédures SQL.** `FUNC_EP_EXP_synthese`, `FUNC_EP_DST_compatibilite`, `FUNC_EP_DST_matrice_flotte`.
- **Leviers `M_app_module_params`.** `opsParc.autoriserExecutionLocale`, `opsParc.modeMultiInstances`, `opsParc.verrouillageStrict2BP01`.

### 2. `ops-savoir` — Middleware N2 Transverse *(Base KB, Manifestes SHA-256, Pièces Jointes, `Cmd+K` & Notifications)*

- **Rôle.** Mémoire vivante et services documentaires partagés par les 10 produits N3 : Base de Connaissance Markdown (`PRG_kb_articles` + `PRG_kb_revisions` + index plein texte GIN `to_tsvector('french', ...)`), suggestion automatique d’articles, registre unifié des outils (`EP_OUT_tools`) avec synchronisation SHA-256 contre les manifestes disque, stockage sécurisé de pièces jointes & lecture PDF en liste blanche, recherche globale `Cmd+K` et notifications in-app / externes.
- **Leviers `M_app_module_params`.** `opsSavoir.rechercheFullTextSql`, `opsSavoir.suggestionKbSurTicket`, `opsSavoir.delaiFraicheurKbJours`, `opsSavoir.canauxNotificationActifs`.

### 3. `ops-gouvernance` — Middleware N2 Métier *(Programme, Projets, Gantt, Risques 5×5, Livrables L0–L4 & Arbitrages)*

- **Rôle.** Porte toute l’ingénierie de programme dans `"Program"` (`PRG_programs`, `PRG_streams`, `PRG_projects`, `PRG_project_tasks`, `PRG_risks`, `PRG_deliverables`, `PRG_sections`, `PRG_evidences`, `PRG_gaps`, `PRG_promotion_checks`, `PRG_decisions`) : calcul SQL du chemin critique pondéré, dates Gantt, suivi charge, matrice thermique 5×5 (brut et résiduel), arbitrages ADR multi-options, Porte 8/8 et taux d’auto-évolution P0. Le suivi budgétaire et financier d’un projet s’appuie au niveau N3 sur les middlewares historiques greffés `budget` et `financement` (`F_` unique).
- **Procédures SQL.** `FUNC_PRG_cockpit`, `FUNC_PRG_feuille_route`, `FUNC_PRG_chemin_critique`, `FUNC_PRG_risques_matrice`, `FUNC_PRG_livrables_scores`, `FUNC_PRG_auto_evolution`.
- **Leviers `M_app_module_params`.** `opsGouv.portePromotionStrict8Sur8`, `opsGouv.seuilRisqueCritique`, `opsGouv.activerSuiviChargeBudget`.

### 4. `ops-tickets` — Middleware N2 Métier *(Tickets/Incidents Unifiés, 12 Runbooks, SLA & Bus `RJSF-OPS-EVENT`)*

- **Rôle.** Unifie `EP_TCK_tickets` (`TCK-*`) et `EP_INC_tickets` (`INC-*`) en un seul registre typé (`bug | incident | evolution | game_day | tache_mco`), verrouillé par `M_transitions` (`SQLSTATE 23514`), avec timeline immuable `EP_TCK_events`, 12 runbooks `I-01..I-12` (`EP_INC_runbooks`), calcul SQL SLA/MTTR, post-mortem Markdown et **guichet d’ingestion universel `CHUB.OPS.EMETTRE` (`RJSF-OPS-EVENT v1.0`)**.
- **Procédures SQL.** `FUNC_EP_INC_statistiques` + future `FUNC_EP_TCK_sla`.
- **Leviers `M_app_module_params`.** `opsTickets.autoTicketSurEchec`, `opsTickets.slaActif`, `opsTickets.deduplicationFenetreHeures`, `opsTickets.autoriserEmetteurIA`, `opsTickets.runbookObligatoireSurP1`.

### 5. `ops-mco` — Middleware N2 Métier *(Ordonnanceur Cron, Nuits, Sauvegardes 3-2-1, Rituels & Secrets)*

- **Rôle.** Orchestre la continuité et la maintenance préventive dans `"Operations"` : tâches MCO récurrentes (`EP_MCO_tasks`, `EP_MCO_runs`, Pause/Reprise, futur worker cron autonome), nuits (`EP_MCO_nights`), contrôle SQL 3-2-1 (`EP_MCO_backups`), rituels (`EP_MCO_rituals`), rotations de secrets sans aucune valeur stockée (`EP_MCO_secret_rotations`) et fenêtres de maintenance (`EP_MCO_rituals`). Consomme `ops-parc` pour toute exécution locale sécurisée.
- **Procédures SQL.** `FUNC_PRG_exploitation_stats`, `FUNC_EP_MCO_etat`.
- **Leviers `M_app_module_params`.** `opsMco.ordonnanceurAutonomeActif`, `opsMco.delaiAlerteNuitHeures`, `opsMco.exigerRestauration321`, `opsMco.alertePeremptionSecretJours`.

### 6. Observabilité & Performances (`exp` + `EP_SUP_*`/`EP_PRF_*` · `ops-telemetry` conçu en v0.6, implémenté dans `exp` + `14` N2 livrés)

- **Rôle.** Centralise toute l’observabilité et la mesure de performance dans `"Operations"` : 29 métriques (`EP_SUP_metric_catalog`), snapshots (`EP_SUP_snapshots`), 12 alertes évaluées en SQL (`EP_SUP_alerts`), 5 sondes synthétiques `OBS-04` (`EP_SUP_probes`), objectifs SLO & Error Budget (`EP_SUP_slo_targets`), baselines et bancs de performance (`EP_PRF_baselines`, `EP_PRF_benchmarks`), santé MVCC PG 17 (`EP_PRF_sql_health`), corrélation `x-request-id`, simulateur capacitaire T1–T4 et génération de la pile `OBS-01..05`.
- **Procédures SQL.** `FUNC_EP_SUP_slo`, `FUNC_EP_SUP_evaluer_alertes`, `FUNC_EP_PRF_comparer_baselines`, `FUNC_EP_PRF_dimensionner`.
- **Leviers `M_app_module_params`.** `opsTelemetry.retentionSnapshotsJours`, `opsTelemetry.sloCiblePourcent`, `opsTelemetry.collecteAutomatiqueActive`, `opsTelemetry.escaladeAutoEnTicket`.

:::detail Clés Pivots `PF-*` (section)
`EP_EXP_instances` (`PF-J2M-0682`) ; `EP_EXP_manifests` (`PF-J2M-0683`) ; `FUNC_EP_EXP_synthese` (`PF-J2A-0891`) ; `FUNC_EP_DST_compatibilite` (`PF-J2A-0892`) ; `FUNC_EP_DST_matrice_flotte` (`PF-J2A-0893`) ; `M_app_module_params` (`PF-J2M-0633`) ; `ops-savoir` (`PF-J2N-0163`) ; `PRG_kb_articles` (`PF-J2M-0720`) ; *+58 autre(s) clé(s) en récapitulatif* — Onglet(s) : `04e_J2_Moteur2_Prg_Ops`, `04b_J2_Apps_N3_Exp_Forge`, `04c_J2_MW_N2_Exp_Forge`.
:::

## Signatures N3 ↔ N2, groupes par famille `M_app_groups` et Pivot `EP_OUT_tool_states`

Aucun middleware N2 (qu’il fasse partie des **7 N2 historiques greffés**, des **5 N2 du Pool #1 Pilotage** ou des **4 transverses `*-sync` + N2 métier des familles**) ne contient un seul nom d’application N3 dans son code ({{DA-01 § 4}}) :

- **1 outil = 1 application N3 signée** : chacun des 10 produits N3 signe ses appels via `M_app_signatures` dans `"Program"` (`sig:app:pilotage-programme-core`, `sig:app:out-mnt-01..03`, `sig:app:out-mco-01..03`, `sig:app:out-sup-01..03`) et résout automatiquement ses leviers dans `M_app_module_params` (y compris sur `financement` et `patrimoine`).
- **Groupement fonctionnel par famille via `M_app_groups`** : plutôt qu’un groupe unique fourre-tout, la Jambe 2 définit **un groupe d’applications actif par famille** (`grp_pilotage`, `grp_maintenance`, `grp_mco`, `grp_supervision`, `grp_metier`). Le moteur `M_` (`verifierHabilitation` dans `m_app_services.mjs`) autorise les appels signés inter-N3 **à l’intérieur d’une même famille** et bloque tout appel N3 direct inter-familles.
- **Échanges avec le Pilotage Programme** : chaque famille dispose d’**un unique module N2 `transverse` obligatoire (`mnt-sync`, `mco-sync`, `sup-sync`, `metier-sync`)** qui porte 100 % des écritures vers la table pivot **`"Operations"."EP_OUT_tool_states"`** (détenue par `ops-etats-outils`) et redescend les directives Programme (spécification exhaustive dans `RJSF-DA-02` et `RJSF-DE-03 v1.1`).

:::branchement État du double socle N2 au jalon v0.7 (28 décembre 2026)
En V2.0 live (30 décembre 2026), le **Pilier A** est filtré à **`8` modules `N0`–`N2`** (sans `financement`/`budget`/`patrimoine` via `filtrerModulesJambe2()`), et **`MIDDLEWARES_EXPLOITATION_N2` livre `14` modules N2** : `6` `ops-*` (`ops-savoir`, `ops-etats-outils`, `ops-2iam` pont `:3430`, `ops-gouvernance`, `ops-tickets`, `ops-mco`) + `8` `dev-*` Forge (`98` demandes : `85 CHUB.OPS.*` + `13 CHUB.2IAM.*`). *(Note : `ops-parc` et `ops-telemetry` de la v0.6 ne sont pas créés sous ces noms ; leurs capacités vivent dans `exp` et les 14 N2 livrés.)* **Pool N2 #1** (`ops-etats-outils`, `ops-savoir`, `ops-gouvernance`, `ops-tickets`, `ops-mco` — 26 tables, 85 demandes `CHUB.OPS.*`, table pivot `EP_OUT_tool_states`, contrat `RJSF-TOOL-EXCHANGE-1.0` à 48 champs, 47/47 tests PG 17 PASS) sont **déjà 100 % opérationnels sur le Moteur `#2`**. La prochaine étape consiste à brancher les `4` synchroniseurs `*-sync` et les modules N2/N3 de chaque famille selon la porte de certification `RJSF-DA-02` / `RJSF-DE-03`.
:::

:::retenir
Le double socle N2 de la Jambe 2 — `7` middlewares historiques déjà greffés sur `M_ #2` + `F_` unique, complétés par `6` middlewares `ops-*` sous règle `P6` — offre aux quatre familles de maintenance N3 une autonomie fonctionnelle totale, sans aucun lien vers le Moteur `#1`.
:::

:::detail
Greffe N0–N2 active : `api/src/modules/index.mjs` (`SOCLE_N0_N2_JAMBE2`) et `base-de-donnees/installation/programme-exploitation.mjs`. Structure Pré-V1 prête pour extraction `ops-*` : `api/src/modules/exp/{core,install,mco,incidents,supervision,perf,distrib}/` et `api/src/modules/programme/`.
:::

:::detail Clés Pivots `PF-*` (section)
`M_app_groups` (`PF-J2M-0632`) ; `EP_OUT_tool_states` (`PF-J2M-0713`) ; `M_app_signatures` (`PF-J2M-0634`) ; `M_app_module_params` (`PF-J2M-0633`) ; `financement` (`PF-J2N-0692`) ; `patrimoine` (`PF-J2N-0694`) ; `m_app_services.mjs` (`PF-J2S-0236`) ; `ops-etats-outils` (`PF-J2N-0140`) ; *+3 autre(s) clé(s) en récapitulatif* — Onglet(s) : `04e_J2_Moteur2_Prg_Ops`, `04c_J2_MW_N2_Exp_Forge`, `04d_J2_m_shell`.
:::
