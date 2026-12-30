---
titre: Inventaire consolidé de la Jambe 2 (Groupes, N3, N2 et 48 métriques)
courant: Inventaire complet de la Jambe 2
chapeau: Vue synthétique exhaustive de tous les groupes M_app_groups, applications N3, middlewares N2 (greffés, Pool #1, transverses *-sync et métier) et du volume des 48 champs familyMetrics de la Jambe 2.
---
## Inventaire des 5 groupes `M_app_groups`, des N3 et des transverses N2

| # | Famille (`familyCode`) | Groupe `M_app_groups` | Applications N3 (`1 outil = 1 N3`) | Unique N2 `transverse` | N2 `metier` / fournisseurs | `familyMetrics` |
|---:|---|---|---|---|---|---:|
| `0` | `pilotage_programme` | `grp_pilotage` | `PRG-00` (`Pilotage_Programme_Core`) | `ops-etats-outils` *(livré)* | `ops-gouvernance`, `ops-savoir`, `ops-tickets`, `ops-mco` *(livrés)* | `8` |
| `1` | `maintenance` | `grp_maintenance` | `OUT-MNT-01`, `OUT-MNT-02`, `OUT-MNT-03` | `mnt-sync` | `mnt-deploiement`, `mnt-distribution-n3`, `mnt-admin-socle` | `10` |
| `2` | `mco` | `grp_mco` | `OUT-MCO-01`, `OUT-MCO-02`, `OUT-MCO-03` | `mco-sync` | `mco-sauvegardes-rituels`, `mco-incidents-runbooks`, `ops-mco` | `13` |
| `3` | `supervision` | `grp_supervision` | `OUT-SUP-01`, `OUT-SUP-02`, `OUT-SUP-03` | `sup-sync` | `sup-metriques-prometheus`, `sup-sondes-slo`, `sup-perf-capacite` | `12` |
| `4` | `metier` *(cible inter-jambes)* | `grp_metier` | `APP-METIER-*` *(Jambe 1, observées via Bi-CHUB)* | `metier-sync` *(cible)* | Lecture Bi-CHUB J1 + Pivot `F_` `:3440` (`0` module financier monté sur J2) | `5` |
| — | **Trajectoire Cible** | **`5` groupes** | **`11+` N3** *(V2.0 livré : **`3` N3** `programme`, `exp`, `forge`)* | **`5` transverses** *(V2.0 : `ops-etats-outils` livré)* | **V2.0 livré : `14` N2 (`6 ops-*` + `8 dev-*`) + `8` N0–N2 filtrés** | **`48` champs** |

:::detail Clés Pivots `PF-*` (section)
`M_app_groups` (`PF-J2M-0632`) — Onglet(s) : `04e_J2_Moteur2_Prg_Ops`.
:::

## Synthèse des 25 modules en production sur Moteur `#2` (`:3420`) & 2 Pivots Hors-Jambe

| Couche | Modules livrés & prouvés sur PostgreSQL 17 (`135` t., `154` rout.) | Preuve de vérification |
|---|---|---|
| **Socle N0–N1 filtré (`4`)** | `users` (SSO zéro-secret), `administration`, `object-management`, `core` | `filtrerModulesJambe2()` (`serveur-jambe2.mjs`) |
| **N2 socle filtrés (`4`)** | `cycle`, `calendar`, `navigation`, `applications` (**`financement`, `budget`, `patrimoine` exclus**) | `MODULES_EXCLUS_JAMBE2_FINANCEMENT` + `base:detacher-financement-jambe2` |
| **Pool N2 #1 & Forge (`14`)** | `6 ops-*` (`savoir`, `etats-outils`, `2iam`, `gouvernance`, `tickets`, `mco`) + `8 dev-*` Forge (`98` CHUB : `85 OPS` + `13 2IAM`) | `api/src/modules/exploitation/index.mjs` |
| **Applications N3 livrées (`3`)** | `programme` (`63` CHUB), `exp` (`58` CHUB, `9` outils), `forge` (`24` CHUB, `5` écrans) | Bi-CHUB `4/4` sain (`/healthz`) |
| **Pivots Autonomes Hors-Jambe (`2`)** | `2IAM` `:3430` (`"2IAM"` `31` t., `209` séq.) · `Financement` `:3440` (`"Financement"` `31` t., `45` rout., J1 seule) | `2M_VIEW_integrite = 0` · `F_VIEW_integrity = 0` |

:::detail
Pour le dictionnaire exhaustif champ par champ des **48 `familyMetrics`** (type, unité, `requisL3`, seuil d’alerte, producteur N2) et le catalogue complet des **16 demandes `CHUB.OPS.ETATS_OUTILS.*`**, se reporter aux Annexes A et B de la spécification technique détaillée **`RJSF-DE-03` (`v1.1`)**.
:::

:::detail Clés Pivots `PF-*` (section)
`PF-J2N-0001..PF-J2N-1055` (04c_J2_MW_N2_Exp_Forge) — Onglet(s) : `04c_J2_MW_N2_Exp_Forge`.
:::

## Table de correspondance des Clés Pivots (`PF-*`)

Chaque clé pivot `PF-<CODE>-<NUM4>` ci-dessous correspond caractère pour caractère à la colonne `A` du classeur `00_PILOTAGE-REVUE-PLATEFORME-FORECAST.xlsx` et aux 18 fichiers `.md` de `98_Travail/Plateforme_Forecast/`.

| Plage / Clé Pivot | Élément d’architecture ou pièce ciblée | Onglet `.xlsx` |
| :--- | :--- | :--- |
| `PF-IF1-0001..PF-IF1-0055` | **Interface · Cadre 1 MPV (suite-cadre) & Direc…** | `01b_IFACE_Cadre1_MPV_2IAM` |
| `PF-CHF-0001..PF-CHF-0037` | **CHUB · Façade Bi-CHUB, Dispatcheur & Topologi…** | `02a_CHUB_Facade_Topo` |
| `PF-CHS-0001..PF-CHS-0070` | **CHUB · Goulet Serveur (Bus CHUB, HTTP/SSE, Au…** | `02b_CHUB_Serveur_Auth` |
| `PF-J2I-0001..PF-J2I-0003` | **Jambe 2 · Instance CHUB #2 & Projecteur SSO Z…** | `04a_J2_CHUB_Instance_SSO` |
| `PF-J2A-0001..PF-J2A-0908` | **Jambe 2 · Applications N3 (forge, programme,…** | `04b_J2_Apps_N3_Exp_Forge` |
| `PF-J2N-0001..PF-J2N-1055` | **Jambe 2 · Middlewares N2 (Bassin Forge, Pool…** | `04c_J2_MW_N2_Exp_Forge` |
| `PF-J2S-0001..PF-J2S-1093` | **Jambe 2 · Enveloppe m_shell (Socle Partagé +…** | `04d_J2_m_shell` |
| `PF-J2M-0001..PF-J2M-1978` | **Jambe 2 · Moteur 2 (M_ #2 · Schémas PostgreSQ…** | `04e_J2_Moteur2_Prg_Ops` |
| `PF-IFS-0001..PF-IFS-1410` | **Interface · Socle Front (Core, Platform, RJSF…** | `01c_IFACE_Socle_Front` |
| `PF-IF0-0001..PF-IF0-0135` | **Interface · Coquille Forecast & Habitacle Uni…** | `01a_IFACE_Cadre0` |
| `PF-CHC-0001..PF-CHC-0099` | **CHUB · Catalogue des Demandes, Interfaces M_i…** | `02c_CHUB_Catalogue_Client` |
| `PF-GOU-0001..PF-GOU-0358` | **Transverse · Gouvernance, Garde-fous CI, Benc…** | `05_Gouvernance_CI_Liv` |
| `PF-J2M-0632` | `M_app_groups` | `04e_J2_Moteur2_Prg_Ops` |
| `PF-J2M-0652` | `M_journal` | `04e_J2_Moteur2_Prg_Ops` |
| `PF-J2M-0713` | `EP_OUT_tool_states` | `04e_J2_Moteur2_Prg_Ops` |
| `PF-J2M-0666` | `M_tables` | `04e_J2_Moteur2_Prg_Ops` |
| `PF-J2M-0675` | `SY_creation_requests` | `04e_J2_Moteur2_Prg_Ops` |
| `PF-J2M-0711` | `EP_OUT_tool_capabilities` | `04e_J2_Moteur2_Prg_Ops` |
| `PF-J2M-0712` | `EP_OUT_tool_state_history` | `04e_J2_Moteur2_Prg_Ops` |
| `PF-J2M-0714` | `EP_OUT_tools` | `04e_J2_Moteur2_Prg_Ops` |
| `PF-J2S-0014` | `SOCLE_N0_N2_JAMBE2` | `04d_J2_m_shell` |
| `PF-J2N-0695` | `users` | `04c_J2_MW_N2_Exp_Forge` |
| `PF-J2N-0687` | `administration` | `04c_J2_MW_N2_Exp_Forge` |
| `PF-J2N-0690` | `core` | `04c_J2_MW_N2_Exp_Forge` |
| `PF-J2M-0757` | `MP_tasks` | `04e_J2_Moteur2_Prg_Ops` |
| `PF-J2N-0691` | `cycle` | `04c_J2_MW_N2_Exp_Forge` |
| `PF-J2N-0689` | `calendar` | `04c_J2_MW_N2_Exp_Forge` |
| `PF-J2N-0693` | `navigation` | `04c_J2_MW_N2_Exp_Forge` |
| `PF-J2N-0688` | `budget` | `04c_J2_MW_N2_Exp_Forge` |
| `PF-J2N-0694` | `patrimoine` | `04c_J2_MW_N2_Exp_Forge` |
| `PF-J2N-0692` | `financement` | `04c_J2_MW_N2_Exp_Forge` |
| `PF-CHS-0001` | `m_chub_bus.mjs` | `02b_CHUB_Serveur_Auth` |
| `PF-J2S-0002` | `api/src/modules/exploitation/index.…` | `04d_J2_m_shell` |
| `PF-J2M-0719` | `PRG_gaps` | `04e_J2_Moteur2_Prg_Ops` |
| `PF-J2S-0929` | `shared/produit/pool-n2-exploitation…` | `04d_J2_m_shell` |
| `PF-J2S-0093` | `CHUB.OPS.POOL.CAPACITES.LIRE` | `04d_J2_m_shell` |
| `PF-J2S-0969` | `creerClientPoolN2` | `04d_J2_m_shell` |
| *+28 autres* | Voir onglets complets du classeur XLSX | `00_INDEX` |
