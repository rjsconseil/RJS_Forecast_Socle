---
titre: Les cinq familles d’outils — 1 outil = 1 N3, groupes M_app_groups et entonnoir N2
courant: Cinq familles, 1 outil = 1 N3 et groupes
chapeau: Formalisation normative complète des cinq familles d’outils d’exploitation, de la granularité « 1 outil = 1 application N3 dédiée », de leur regroupement fonctionnel par les 5 groupes M_app_groups et de la règle de l’unique module N2 transverse par famille.
image: cinq colonnes ordonnées représentant chacune une famille autonome : un groupe d’applications N3 reliées entre elles au sommet, un unique entonnoir N2 transverse au centre et des middlewares métier spécialisés dessous
pieces: `M_app_groups`, `M_app_signatures`, `grp_pilotage`, `grp_maintenance`, `grp_mco`, `grp_supervision`, `grp_metier`, `mnt-sync`, `mco-sync`, `sup-sync`, `metier-sync`, `OUT-MNT-01`, `OUT-MCO-01`, `OUT-SUP-01`
---
## Le triptyque organisationnel de chaque famille

> **Distinction Livré V2.0 vs Trajectoire Cible** : En live V2.0 (30 décembre 2026), la Jambe 2 expose exactement **`3` applications N3 livrées** (`programme`, `exp` regroupant les 9 outils Exploitation, `forge`) et **`14` middlewares N2** (`6 ops-*` Pool #1 dont `ops-etats-outils` et `ops-2iam` + `8 dev-*` Bassin Forge). Le découpage fin *« 1 outil = 1 N3 »* (`11+` N3) et les `4` synchroniseurs dédiés (`mnt-sync`, `mco-sync`, `sup-sync`, `metier-sync`) constituent la **trajectoire cible** de séparation progressive.

Pour allier **flexibilité maximale de découpage** et **maîtrise rigoureuse de la complexité**, la trajectoire cible de chaque famille d’outils d’exploitation sur la Jambe 2 obéit au même **triptyque architectural** :

1. **Étage N3 — « 1 outil d’exploitation = 1 application N3 dédiée ».** Chaque outil possède sa propre identité (`signature: 'sig:app:<outil>'`), ses routes CHUB propres, ses profils `M_app_module_params` et son paquet distribuable `.rjs-app.tgz`. On peut ainsi développer, tester, déployer, mettre à jour ou désactiver un outil individuel sans toucher à ses voisins.
2. **Lien fonctionnel intra-famille — « 1 famille = 1 groupe actif `M_app_groups` ».** Tous les modules N3 appartenant à une même famille sont regroupés dans un **groupe d’applications actif** géré par le moteur `M_` (`M_app_groups` + `M_app_group_members`). Ce mécanisme natif (`verifierHabilitation` dans `api/src/moteur/m_reglages/m_services_apps.mjs`) autorise leurs **appels signés inter-N3** et bloque mécaniquement tout appel N3 direct vers une autre famille.
3. **Étage N2 — « 1 famille = 1 unique module N2 `transverse` obligatoire (`<famille>-sync`) ».** Les modules N2 `metier` de la famille (qui portent les tables P2 dans `"Operations"` et les calculs SQL PG 17) ne communiquent jamais entre eux (`P6`) ni directement avec le Pilotage Programme : ils convergent tous vers l’unique transverse `<famille>-sync`, seul porteur des écritures vers `EP_OUT_tool_states` et relais descendant de `DIRECTIVES.LIRE`.

{{figure: cartographie-5-familles-n3-groupes | Cartographie normative des cinq familles de la Jambe 2 : groupes N3 M_app_groups, applications N3 par outil, uniques transverses N2 et volumes de familyMetrics. :: Chaque famille est une unité cohérente, testable et déployable indépendamment sans jamais introduire de couplage inter-familles.}}

:::detail Clés Pivots `PF-*` (section)
`M_app_module_params` (`PF-J2M-0633`) ; `M_app_groups` (`PF-J2M-0632`) ; `M_app_group_members` (`PF-J2M-0631`) ; `m_services_apps.mjs` (`PF-J2S-0236`) ; `EP_OUT_tool_states` (`PF-J2M-0713`) — Onglet(s) : `04e_J2_Moteur2_Prg_Ops`, `04d_J2_m_shell`.
:::

## Spécification des cinq familles et de tous leurs outils N3

### Famille 0 · `pilotage_programme` *(Groupe `grp_pilotage` · Transverse `ops-etats-outils`)*

- **Application N3 (`1`)** : **`PRG-00`** (`Pilotage_Programme_Core`, `sig:app:pilotage-programme-core`, `/programme`).
- **Middlewares N2 (`5`, livrés)** : Pool N2 #1 (`ops-etats-outils`, `ops-savoir`, `ops-gouvernance`, `ops-tickets`, `ops-mco`).
- **Contrat `familyMetrics` (`8` champs)** : programmes, projets actifs, livrables promus/totaux, taux Porte 8/8, ADR ouverts, outils suivis, articles KB publiés.

### Famille 1 · `maintenance` *(Groupe `grp_maintenance` · Transverse unique `mnt-sync`)*

- **Applications N3 (`3` outils autonomes liés par `grp_maintenance`)** : **`OUT-MNT-01`** (*Maintenance_Ope* — Installation, Parc, YAML & Déploiement, `sig:app:out-mnt-01`, `/exploitation/installation`), **`OUT-MNT-02`** (*Maintenance_Distrib* — Catalogue `.rjs-app.tgz`, anti-collisions SQL, purge `2BP01`, `sig:app:out-mnt-02`, `/exploitation/catalogue-n3`) et **`OUT-MNT-03`** (*Maintenance_Admin* — Base, 5 schémas PG 17, Moteurs `M_`/`F_`/`2IAM`, SBOM & Réglages, `sig:app:out-mnt-03`, `/admin`).
- **Coopérations inter-N3 autorisées dans `grp_maintenance`** : `OUT-MNT-01` interroge `OUT-MNT-02` pour valider la compatibilité d’un paquet `.rjs-app.tgz` avant déploiement sur une instance ; `OUT-MNT-02` interroge `OUT-MNT-03` pour contrôler l’intégrité des schémas avant installation ou purge.
- **Middlewares N2 (`1` transverse + `3` métier)** : **`mnt-sync`** ← `mnt-deploiement`, `mnt-distribution-n3`, `mnt-admin-socle`.
- **Contrat `familyMetrics` (`10` champs)** : instances gérées/saines, déploiements 30 j, taux de succès (`< 95 %`), dérives YAML (`> 0`), paquets N3 publiés, collisions SQL (`> 0`), intégrité des 5 schémas PG 17 (`false` → P1), horodatages déploiement et intégrité.

### Famille 2 · `mco` *(Groupe `grp_mco` · Transverse unique `mco-sync`)*

- **Applications N3 (`3` outils autonomes liés par `grp_mco`)** : **`OUT-MCO-01`** (*MCO_Continuite* — Nuits, Sauvegardes 3-2-1, Restaurations PRA, Rituels & Secrets zéro-valeur, `sig:app:out-mco-01`, `/exploitation/mco`), **`OUT-MCO-02`** (*MCO_Incidents* — Triage < 2 min, 12 Runbooks `I-01..I-12`, Game Day, Tickets/Incidents & Post-mortem KB, `sig:app:out-mco-02`, `/exploitation/incidents`) et **`OUT-MCO-03`** (*MCO_Ordonnanceur* — Planificateur cron PG 17 `pg_try_advisory_lock`, fenêtres, whitelist, `sig:app:out-mco-03`, `/programme/exploitation`).
- **Coopérations inter-N3 autorisées dans `grp_mco`** : `OUT-MCO-02` sollicite `OUT-MCO-01` durant un exercice Game Day pour prouver la restauration 3-2-1 ; `OUT-MCO-03` déclenche les rituels nocturnes portés par `OUT-MCO-01` et ouvre un triage `OUT-MCO-02` en cas d’échec critique.
- **Middlewares N2 (`1` transverse + `3` fournisseurs)** : **`mco-sync`** ← `mco-sauvegardes-rituels`, `mco-incidents-runbooks`, `ops-mco`.
- **Contrat `familyMetrics` (`13` champs)** : conformité 3-2-1 (`false` → P1), âge sauvegarde (`> 26 h`), test de restauration (`false` → P1), RPO/RTO, rituels en retard, secrets expirants, runbooks testés/totaux (`12`), Game Days, MTTA/MTTR et statut dernière nuit (`fail` → P1).

### Famille 3 · `supervision` *(Groupe `grp_supervision` · Transverse unique `sup-sync`)*

- **Applications N3 (`3` outils autonomes liés par `grp_supervision`)** : **`OUT-SUP-01`** (*Supervision_TempsReel* — 29 métriques Prometheus/MCO, 12 alertes SQL, export `OBS-01..05`, `sig:app:out-sup-01`, `/exploitation/supervision`), **`OUT-SUP-02`** (*Supervision_Disponibilite* — 5 sondes synthétiques `OBS-04`, disponibilité 1j/7j/30j/90j, SLO & Error Budget, `sig:app:out-sup-02`, `/exploitation/disponibilite`) et **`OUT-SUP-03`** (*Supervision_Performances* — 5 baselines officielles, santé MVCC PG 17, `x-request-id` & capacité `T1`–`T4`, `sig:app:out-sup-03`, `/exploitation/performances`).
- **Coopérations inter-N3 autorisées dans `grp_supervision`** : `OUT-SUP-02` corrèle une chute de sonde synthétique avec les métriques système en direct de `OUT-SUP-01` et la charge PG 17 de `OUT-SUP-03` avant d’émettre une alerte consolidée.
- **Middlewares N2 (`1` transverse + `3` métier)** : **`sup-sync`** ← `sup-metriques-prometheus`, `sup-sondes-slo`, `sup-perf-capacite`.
- **Contrat `familyMetrics` (`12` champs)** : métriques collectées/attendues (`29`), sondes actives/OK (`5`), alertes actives/critiques, SLO dépassés, bloat MVCC (`> 10 %`), cache hit PG (`< 95 %`), marge capacitaire (`< 20 %`), palier actif `T1`–`T4` et dérives baselines.

### Famille 4 · `metier` *(Groupe `grp_metier` · Transverse unique `metier-sync`)*

- **Applications N3 observées** : `APP-METIER-*` (aujourd’hui les 3 démonstrations gelées de la Jambe 1 ; demain les applications métier propres aux DSI déployées sur la Jambe 1 nue).
- **Middlewares N2 *(trajectoire cible inter-jambes)*** : **`metier-sync`** consommera les indicateurs des applications Jambe 1 et du Pivot Autonome `F_` (`:3440`, `F_VIEW_integrity = 0`) **exclusivement via le dispatcheur Bi-CHUB `:3400` en lecture seule** (`financement`, `budget` et `patrimoine` étant détachés de la Jambe 2 via `filtrerModulesJambe2()`), sans jamais toucher aux `1 381` fichiers protégés de la Jambe 1.
- **Contrat `familyMetrics` (`5` champs)** : utilisateurs actifs, requêtes CHUB 24 h, lien moteur `F_` (`false` → P1), régressions fonctionnelles (`> 0`), intégrité des données (`false` → P1).

### Atelier d’Ingénierie · `Forge Forecast` (Jambe 2) & **Pivot Autonome `2IAM` (`:3430` Hors-Jambe)**

Conformément au **gel d’étalement fonctionnel V2.0**, la Jambe 2 porte l’application N3 livrée **`forge` (`Forge Forecast`, `RJSF-DEV-01`)** tandis que le moteur **`2IAM`** est déployé en **Pivot Autonome hors-jambe (`:3430`, Option B)** :

- **Application N3 livrée `forge` (`Forge Forecast`, `/forge`, 5 écrans)** : adossée en V2.0 à **`8` modules N2 Forge livrés** (`3` transverses : `dev-introspection`, `dev-generateur`, `dev-val-coherence-ids` + `5` lignes de fabrication : `dev-fab-applications`, `dev-fab-lignes-n2`, `dev-fab-2iam-ids`, `dev-fab-maj-code-ids`, `dev-fab-chub`), plus le pont `ops-2iam` (extension cible future vers des fabriques additionnelles).
- **Pivot Autonome `2IAM` hors-jambe (`:3430`, schéma SSOT `"2IAM"`)** : Protocole Pur v2.0.0 (`31` tables `2M_*`, `14` vues, `27` f., `12` p., `2M_VIEW_integrite = 0`, **retrait définitif de la mécanique historique de recyclage / `2M_modes_stockes`**), pilotant en live **2 projets hôtes** : **`forecast-bpm`** (Jambe 1, `115` séquences) et **`forecast-forge`** (Jambe 2, `94` séquences) = **`209` séquences**. Bi-CHUB route en priorité `8/13` demandes `CHUB.2IAM.*` vers `:3430`.

:::retenir
Avec **1 outil = 1 application N3**, **5 groupes `M_app_groups`**, **5 transverses uniques (`ops-etats-outils` + 4 `*-sync`)** et l’ajout maîtrisé de **`Forge Forecast` + `2IAM Forecast`**, la Jambe 2 couvre à la fois **l’exploitation quotidienne** et **la capacité de reconstruire la plateforme selon `GIAM Forecast`**.
:::

:::detail Clés Pivots `PF-*` (section)
`ops-etats-outils` (`PF-J2N-0140`) ; `fail` (`PF-J2S-0173`) ; `ops-2iam` (`PF-J2N-0110`) ; `forge` (`PF-J2A-0028`) ; `EP_OUT_tool_states` (`PF-J2M-0713`) ; `M_app_groups` (`PF-J2M-0632`) — Onglet(s) : `04c_J2_MW_N2_Exp_Forge`, `04d_J2_m_shell`, `04b_J2_Apps_N3_Exp_Forge`.
:::
