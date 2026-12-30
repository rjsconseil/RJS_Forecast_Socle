---
titre: Quatre familles de maintenance N3 et livraison nue DSI
chapeau: Modélisation des quatre familles d’outils de maintenance livrées systématiquement dans la « Plateforme nue » sur la Jambe 2 (Moteur #2 + unique F_), et délimitation succincte de ce qui reste hors livraison nue sur la Jambe 1.
image: le catalogue des quatre familles d’engins d’atelier livrés d’usine sur la Jambe 2, face à l’emplacement vierge réservé aux applications métier de la DSI sur la Jambe 1
pieces: `M_app_signatures`, `M_app_groups`, `M_interfaces`, `EP_OUT_tools`, `PRG_programs`
---
## Principes de modélisation de la livraison nue

Dans le cadre de la **« Plateforme nue »** livrée à une **Direction des Systèmes d’Information (DSI)**, une règle architecturale stricte sépare les responsabilités des deux jambes :

- **Jambe 2 (`M_ #2` + `F_` unique) — Suite de maintenance livrée d’usine.** Elle exécute **exclusivement** les **quatre familles d’applications N3 d’exploitation et de maintenance**, issues du classeur `01_CARTOGRAPHIE-FONCTIONNELLE-PILOTAGE-PROGRAMME.xlsx` :
  - **`0 · Pilotage_Programme`** — Application principale de gouvernance, de coordination et d’auto-suivi.
  - **`1 · Maintenance`** — Parc, déploiement déclaratif, distribution de paquets N3 et administration multi-moteurs.
  - **`2 · MCO`** — Continuité d’activité (nuits, 3-2-1, secrets), incidents/runbooks et ordonnanceur récurrent.
  - **`3 · Supervision_Et_Monitoring`** — Métriques/alertes temps réel, sondes/SLO de disponibilité et performances PG 17.
- **Zéro application bi-jambe.** Chaque produit N3 de ces quatre familles tourne **exclusivement sur le Moteur `#2`** (`"Program"` + `"Operations"`), en disposant localement des **11 modules `N0`–`N2` historiques greffés** (chapitre 2), de l’**accès symétrique à l’unique Moteur de Financement `F_`** et des **6 middlewares `ops-*` N2** (chapitre 6).

Chaque produit est modélisé comme un **module applicatif souverain de niveau `N3`** (**1 outil = 1 N3**, signature `sig:app:<outil>`), inscrit par sa seule fiche `shared/applications/<id>.json` (`"moteur": "exploitation"`, {{DA-01 § 8.1}}) et regroupé fonctionnellement par famille grâce aux **groupes natifs `M_app_groups`** (`grp_pilotage`, `grp_maintenance`, `grp_mco`, `grp_supervision`, `grp_metier`) : les N3 d’une même famille communiquent librement par appels signés inter-N3 (`m_services_apps.mjs`), tout en restant isolés des autres familles (voir la Bible Jambe 2 `RJSF-DA-02` et `RJSF-DE-03`).

{{figure: cartographie-cinq-familles-n3 | Les quatre familles de maintenance N3 livrées sur la Jambe 2 et l’emplacement vierge DSI sur la Jambe 1. :: La livraison nue embarque dix produits N3 de maintenance tournant exclusivement sur le Moteur #2 (avec N0–N2 greffés et F_ symétrique) et livre la Jambe 1 vierge d’applications métier N3.}}

:::detail Clés Pivots `PF-*` (section)
`M_app_groups` (`PF-J2M-0632`) ; `m_services_apps.mjs` (`PF-J2S-0236`) — Onglet(s) : `04e_J2_Moteur2_Prg_Ops`, `04d_J2_m_shell`.
:::

## Famille 0 · `Pilotage_Programme`

| Produit N3 (nom provisoire) | Code Pré-V1 | Route cible | Rôle et périmètre fonctionnel complet | Sorties `RJSF-OPS-EVENT` |
|---|---|---|---|---|
| **`Pilotage_Programme_Core`** | `PRG-00` | `/programme` | **Application principale de la Jambe 2.** Cockpit multi-programmes, portefeuille projets/vagues/tâches/Gantt/charge (pouvant s’appuyer sur les N2 historiques `budget` et `financement` greffés sur Moteur `#2`), chemin critique SQL, livrables L0–L4 & Porte 8/8, risques 5×5 brut/résiduel, arbitrages ADR, Portail central des outils (SHA-256 + santé live) et **auto-suivi réflexif**. | Émet `bug`, `evolution`, `connaissance`, `statut_sante` ; **consomme 100 % des natures**. |

:::detail Clés Pivots `PF-*` (section)
`budget` (`PF-J2N-0688`) ; `financement` (`PF-J2N-0692`) — Onglet(s) : `04c_J2_MW_N2_Exp_Forge`.
:::

## Famille 1 · `Maintenance`

Les trois produits N3 de la famille `Maintenance` garantissent l’installation reproductible, la distribution modulaire de paquets N3 et le réglage centralisé des deux jambes de la Plateforme nue.

| Produit N3 (nom provisoire) | Code Pré-V1 | Route cible | Rôle et périmètre fonctionnel complet | Sorties `RJSF-OPS-EVENT` |
|---|---|---|---|---|
| **`Maintenance_Ope`** | `OUT-MNT-00` + `OUT-MNT-01` | `/exploitation` & `/exploitation/installation` | Inventaire multi-instances (local, staging, prod), score santé SQL, topologie des 4 schémas PG 17 + SBOM, éditeur/validateur `forecast-instance.yaml` (zéro secret), diff LCS, assistant CLI M1–M6, journal de déploiements et contrôles de réception. | `statut_sante`, `rapport_execution`, `bug`, `preuve_terrain` (réception). |
| **`Maintenance_Distrib`** | `OUT-MNT-02` | `/exploitation/catalogue-n3` | Catalogue des applications N3 empaquetées (`.rjs-app.tgz` + SHA-256 — notamment les futures applications N3 de la DSI), contrôle SQL zéro collision, matrice croisée Instances × Apps N3, installation et désinstallation sécurisée en deux temps (`RESTRICT 2BP01`). | `statut_sante`, `rapport_execution`, `preuve_terrain` (compatibilité). |
| **`Maintenance_Admin`** | `OUT-MNT-03` | `/admin` & `/reglages` | Console d’administration unifiée multi-moteurs (`M_ #1`, `M_ #2`, `F_` unique), gestion des profils N3→N2 (`M_app_module_params`), groupes `M_app_groups`, interfaces actives (`M_interfaces`), textes `RJSF TM`, formules et snapshots de réglages. | `statut_sante`, `evolution` (dérive config). |

:::detail Clés Pivots `PF-*` (section)
`M_app_module_params` (`PF-J2M-0633`) ; `M_app_groups` (`PF-J2M-0632`) ; `M_interfaces` (`PF-J2M-0651`) — Onglet(s) : `04e_J2_Moteur2_Prg_Ops`.
:::

## Famille 2 · `MCO`

Les trois produits N3 de la famille `MCO` (*Maintien en Condition Opérationnelle*) forment le bouclier de continuité, de réaction aux incidents et de prévention planifiée de toute instance DSI.

| Produit N3 (nom provisoire) | Code Pré-V1 | Route cible | Rôle et périmètre fonctionnel complet | Sorties `RJSF-OPS-EVENT` |
|---|---|---|---|---|
| **`MCO_Continuite`** | `OUT-MCO-01` | `/exploitation/mco` | Suivi des travaux de nuit (`nuit.json`, RPO effectif, taux 30 j), conformité des sauvegardes 3-2-1 chiffrées et restaurations PRA, rituels MCO (Liste/Calendrier) et registre de rotation des secrets (double-fenêtre, zéro valeur stockée, alerte J-15). | `statut_sante`, `rapport_execution`, `alerte` (nuit KO → `I-11`), `preuve_terrain` (PRA). |
| **`MCO_Incidents`** | `OUT-MCO-02` + Tickets `OUT-MCO-03` | `/exploitation/incidents` & `/programme/tickets` | Point d’entrée unique de triage (< 2 min), 12 runbooks guidés `I-01..I-12`, exercices PRA (*Game Day*), gestion unifiée des tickets & incidents (`TCK-*` ↔ `INC-*`) avec workflow SQL `M_transitions`, SLA/MTTR, pièces jointes, post-mortem Markdown et capitalisation 1-clic en KB. | `statut_sante`, `bug`, `preuve_terrain` (Game Day), `connaissance` (post-mortem). |
| **`MCO_Ordonnanceur`** | Ordonnanceur `OUT-MCO-03` | `/programme/exploitation` | Catalogue des tâches périodiques MCO (Liste/Calendrier), Pause/Reprise, exécution sécurisée par liste blanche serveur, futur démon cron autonome avec verrou PostgreSQL (`pg_try_advisory_lock`), fenêtres de maintenance, pipelines chaînés et ciblage multi-instances. | `statut_sante`, `rapport_execution`, `alerte` / `bug` (auto-ticket sur échec). |

:::detail Clés Pivots `PF-*` (section)
`M_transitions` (`PF-J2M-0668`) — Onglet(s) : `04e_J2_Moteur2_Prg_Ops`.
:::

## Famille 3 · `Supervision_Et_Monitoring`

Les trois produits N3 de la famille `Supervision_Et_Monitoring` assurent la visibilité temps réel, la mesure objective de disponibilité et la maîtrise des performances PostgreSQL 17 sur les quatre schémas.

| Produit N3 (nom provisoire) | Code Pré-V1 | Route cible | Rôle et périmètre fonctionnel complet | Sorties `RJSF-OPS-EVENT` |
|---|---|---|---|---|
| **`Supervision_Et_Monitoring_TempsReel`** | `OUT-SUP-01` | `/exploitation/supervision` | Catalogue des 29 métriques (HTTP/CHUB, Process/LRU, PG 17, MCO), évaluation SQL des 12 règles d’alerte, 4 sparklines à seuils, escalade 1-clic vers `MCO_Incidents`, collecte continue et export de la pile `OBS-01..05` (Prometheus / Alertmanager / Grafana / Loki). | `statut_sante`, `alerte` (seuil franchi), `rapport_execution`. |
| **`Supervision_Et_Monitoring_Disponibilite`** | `OUT-SUP-02` | `/exploitation/disponibilite` | Exécution planifiée des 5 sondes synthétiques bout-en-bout (`OBS-04` : `/healthz`, `/api/health`, CHUB, étanchéité 404, CSP), calcul SQL de disponibilité (1j/7j/30j/90j), barre SVG 30 j, comparatif parc et suivi SLO / Budget d’erreur (43,2 min/mois à 99,9 %). | `statut_sante`, `alerte` (burn-rate SLO), `preuve_terrain` (audit surface). |
| **`Supervision_Et_Monitoring_Performances`** | `OUT-SUP-03` | `/exploitation/performances` | Comparateur SQL de 10 campagnes contre les 5 baselines officielles, santé PostgreSQL 17 (cache hit, bloat MVCC, remédiation 1-clic, requêtes lentes), corrélation `x-request-id`, ingestion CI et simulateur capacitaire T1–T4 transférable en YAML vers `Maintenance_Ope`. | `statut_sante`, `bug` (régression perf), `preuve_terrain` (banc 50k ops). |

:::detail Clés Pivots `PF-*` (section)
`PF-CHS-0001..PF-CHS-0070` (02b_CHUB_Serveur_Auth) ; `PF-J2A-0001..PF-J2A-0908` (04b_J2_Apps_N3_Exp_Forge) ; `PF-J2N-0001..PF-J2N-1055` (04c_J2_MW_N2_Exp_Forge) — Onglet(s) : `02b_CHUB_Serveur_Auth`, `04b_J2_Apps_N3_Exp_Forge`, `04c_J2_MW_N2_Exp_Forge`.
:::

## Ce que la « livraison nue » exclut (Jambe 1 vierge pour la DSI)

La **livraison nue** de la plateforme RJS Forecast n’embarque **aucune des trois applications métier historiques de la Jambe 1** (`mon-projet-de-vie`, `famille`, `financer`). Celles-ci demeurent dans le dépôt historique de référence comme preuves de maturité de la Jambe 1, mais ne sont ni installées ni exposées dans un déploiement DSI nu.

En contrepartie, la **Jambe 1** est livrée prête à l’emploi avec son Moteur `M_ #1` (`public`), ses **11 modules `N0`–`N2` standards** et son accès natif à l’unique Moteur de Financement `F_`, afin que la DSI y branche immédiatement ses propres applications métier N3 générées par `npm run app:creer` ({{MD-01 § 3}}) et distribuées via `Maintenance_Distrib`.

:::detail Clés Pivots `PF-*` (section)
`mon-projet-de-vie` (`PF-CHC-0014`) ; `famille` (`PF-CHC-0011`) ; `financer` (`PF-CHC-0012`) — Onglet(s) : `02c_CHUB_Catalogue_Client`.
:::

## Livraison systématique des 4 familles avec toute Plateforme nue

Une règle produit est désormais figée : **les dix produits N3 des quatre familles de maintenance (0 à 3) sont embarqués et livrés en standard avec toute Plateforme nue RJS Forecast** (accessibles aux rôles `admin` / `exploitant` / `chef_programme`, invisibles aux simples utilisateurs des applications métier DSI). Une DSI qui déploie Forecast dispose ainsi, dès la première minute, de son propre atelier complet de gouvernance, de maintenance, de MCO et de supervision — sans jamais devoir le reconstruire.

:::attention Liberté de regroupement ultérieur des produits N3
Le découpage en 10 modules N3 de maintenance (1 + 3 + 3 + 3) pose une frontière fonctionnelle nette par domaine. Parce que toute la logique partagée réside dans le double socle N2 du Moteur `#2` (chapitre 6) et que la navigation est déclarative (chapitre 7), il restera trivial en V1/V2 de regrouper deux produits sous un même écran ou d’en scinder un sans toucher au SQL ni casser le contrat CHUB.
:::

:::retenir
La livraison nue embarque exactement quatre familles de maintenance (10 produits N3) qui tournent exclusivement sur la Jambe 2 (`M_ #2` + `F_` unique), et laisse la Jambe 1 (`M_ #1` + `F_` unique) vierge pour les applications métier souveraines de la DSI.
:::

:::detail
Source de cartographie détaillée : `docs/Documentation_Exploitation/01_CARTOGRAPHIE-FONCTIONNELLE-PILOTAGE-PROGRAMME.xlsx` et `docs/Documentation_Outils/00_CATALOGUE-GENERAL-OUTILS-FORECAST.pdf` (v2.0).
:::

:::detail Clés Pivots `PF-*` (section)
`PF-J1I-0001..PF-J1I-0001` (03a_J1_CHUB_Instance) — Onglet(s) : `03a_J1_CHUB_Instance`.
:::
