---
titre: Catalogue des 16 demandes CHUB, réglages et hooks P6 du Pivot
courant: Catalogue des 16 demandes CHUB et réglages Pivot
chapeau: Référence technique complète des 16 demandes CHUB.OPS.ETATS_OUTILS.*, des 6 paramètres configurables par application et des points d’extension P6 formant la surface d’échange officielle du pivot ops-etats-outils.
---
## Les 16 demandes CHUB ouvertes (`ops-etats-outils`)

Toutes ces demandes sont routées automatiquement sur `moteur: 'exploitation'`, publiées dans le contrat TypeScript (`chub-contrats.gen.ts`), JSON Schema 2020-12, OpenAPI 3.1.0 et le SDK CHUB (`526` demandes totales).

| Demande CHUB | Méthode & Route | Permission RBAC | Volet / Rôle |
|---|---|---|---|
| `CHUB.OPS.ETATS_OUTILS.CONTRAT.LIRE` | `GET /api/ops/etats-outils/contrat` | `ops.lire` | Auto-documentation du contrat `RJSF-TOOL-EXCHANGE-1.0` |
| `CHUB.OPS.ETATS_OUTILS.VUE_360` | `GET /api/ops/etats-outils/vue-360` | `ops.lire` | Lecture SQL 360° par outil (`expOutilsPivot`) |
| `CHUB.OPS.ETATS_OUTILS.FAMILLES.LIRE` | `GET /api/ops/etats-outils/familles` | `ops.lire` | Consolidation SQL par famille + global (`expOutilsAvancementFamilles`) |
| `CHUB.OPS.ETATS_OUTILS.HISTORIQUE.LIRE` | `GET /api/ops/etats-outils/historique` | `ops.lire` | Flux chronologique des échanges (`EP_OUT_tool_state_history`) |
| `CHUB.OPS.ETATS_OUTILS.CAPACITES.LISTER` | `GET /api/ops/etats-outils/capacites` | `ops.lire` | Liste filtrable des capacités N2 (`EP_OUT_tool_capabilities`) |
| `CHUB.OPS.ETATS_OUTILS.CAPACITES.ENREGISTRER` | `POST /api/ops/etats-outils/capacites` | `communiquer` / `piloter` | Création / mise à jour d’une capacité (idempotente) |
| `CHUB.OPS.ETATS_OUTILS.COMMUNIQUER` | `POST /api/ops/etats-outils/communiquer` | `etats_outils.communiquer` | **Porte montante N2 `*-sync`** : état, `familyMetrics`, bascule `reel` |
| `CHUB.OPS.ETATS_OUTILS.PILOTER` | `POST /api/ops/etats-outils/piloter` | `etats_outils.piloter` | **Porte Programme** : cibles, jalons, directives `programDirectives` |
| `CHUB.OPS.ETATS_OUTILS.SIMULER` | `POST /api/ops/etats-outils/simuler` | `etats_outils.piloter` | Injection d’un scénario simulé (protège les lignes réelles) |
| `CHUB.OPS.ETATS_OUTILS.SYNCHRONISER_CATALOGUE` | `POST /api/ops/etats-outils/synchroniser-catalogue` | `etats_outils.piloter` | Amorçage depuis `EP_OUT_tools` + manifeste disque |
| `CHUB.OPS.ETATS_OUTILS.LISTER` | `GET /api/ops/etats-outils` | `ops.lire` | Liste brute filtrable (`familyCode`, `dataOrigin`, `hasDiscrepancy`) |
| `CHUB.OPS.ETATS_OUTILS.DETAIL_360` | `GET /api/ops/etats-outils/:idOuCode` | `ops.lire` | Fiche 360° complète + matrice croisée SQL 4 domaines N2 |
| `CHUB.OPS.ETATS_OUTILS.DIRECTIVES.LIRE` | `GET /api/ops/etats-outils/:toolCode/directives` | `ops.lire` | **Porte descendante N2 `*-sync`** : directives, capacités attendues, alertes |
| `CHUB.OPS.ETATS_OUTILS.PHASE.TRANSITIONNER` | `POST /api/ops/etats-outils/:idOuCode/phase` | `etats_outils.piloter` | Transition `lifecyclePhase` verrouillée SQL (`23514`, révision) |
| `CHUB.OPS.ETATS_OUTILS.BATTEMENT` | `POST /api/ops/etats-outils/:toolCode/battement` | `etats_outils.communiquer` | Heartbeat léger + métriques SLO/famille |
| `CHUB.OPS.ETATS_OUTILS.BLOCAGES.DECLARER` | `POST /api/ops/etats-outils/:toolCode/blocages` | `etats_outils.communiquer` | Remontée immédiate de blocage critique (`bloque`/`crit`) |

:::detail Clés Pivots `PF-*` (section)
`ops-etats-outils` (`PF-J2N-0140`) ; `chub-contrats.gen.ts` (`PF-CHC-0021`) ; `CHUB.OPS.ETATS_OUTILS.CONTRAT.LIRE` (`PF-J2S-0032`) ; `GET /api/ops/etats-outils/contrat` (`PF-J2N-0151`) ; `CHUB.OPS.ETATS_OUTILS.VUE_360` (`PF-J2S-0042`) ; `GET /api/ops/etats-outils/vue-360` (`PF-J2N-0154`) ; `CHUB.OPS.ETATS_OUTILS.FAMILLES.LIRE` (`PF-J2S-0035`) ; `GET /api/ops/etats-outils/familles` (`PF-J2N-0152`) ; *+29 autre(s) clé(s) en récapitulatif* — Onglet(s) : `04c_J2_MW_N2_Exp_Forge`, `02c_CHUB_Catalogue_Client`, `04d_J2_m_shell`.
:::

## Les 6 réglages administrables (`M_app_module_params`)

| Clé de paramètre | Type & Défaut | Effet |
|---|---|---|
| `opsEtatsOutils.autoPropagerVersN2` | `boolean` (`true`) | Active la diffusion `onToolStateChange` vers `ops-savoir`, `ops-gouvernance`, `ops-tickets`, `ops-mco`. |
| `opsEtatsOutils.validationContratStrict` | `boolean` (`false`) | `true` : rejette tout push outil auquel manque un champ `requisL3` de sa famille. |
| `opsEtatsOutils.protegerDonneesReellesContreSimulation` | `boolean` (`true`) | Interdit à `SIMULER` d’écraser tout outil ou capacité déjà en `dataOrigin = 'reel'`. |
| `opsEtatsOutils.seuilEcartAvancementPct` | `integer` (`15`, `5..50`) | Seuil en points déclenchant `hasDiscrepancy` entre Programme et Outil. |
| `opsEtatsOutils.delaiFraicheurJours` | `integer` (`7`, `1..90`) | Délai maximal sans battement avant marquage `isStale = true`. |
| `opsEtatsOutils.journaliserBattementsIdentiques` | `boolean` (`false`) | Évite de saturer `EP_OUT_tool_state_history` sur des battements sans changement d’état. |

:::detail Clés Pivots `PF-*` (section)
`M_app_module_params` (`PF-J2M-0633`) ; `opsEtatsOutils.autoPropagerVersN2` (`PF-J2N-0141`) ; `ops-savoir` (`PF-J2N-0163`) ; `ops-gouvernance` (`PF-J2N-0241`) ; `ops-tickets` (`PF-J2N-0314`) ; `ops-mco` (`PF-J2N-0367`) ; `opsEtatsOutils.validationContratStrict` (`PF-J2N-0146`) ; `opsEtatsOutils.protegerDonneesReellesContreSimulation` (`PF-J2N-0144`) ; *+5 autre(s) clé(s) en récapitulatif* — Onglet(s) : `04e_J2_Moteur2_Prg_Ops`, `04c_J2_MW_N2_Exp_Forge`.
:::

## Points d’extension P6 de l’écosystème Pivot

| Extension P6 | Hôte | Fournisseurs / Abonnés | Rôle |
|---|---|---|---|
| `onToolStateChange` | `ops-etats-outils` | `ops-savoir`, `ops-gouvernance`, `ops-tickets`, `ops-mco` | Propagation 360° de chaque communication d’état ou blocage réel. |
| `opsRbacVerifier` | `ops-etats-outils` | `ops-savoir` | Application de la matrice RBAC 5 rôles sans cycle P6 `transverse → transverse`. |
| `opsCatalogueOutilsSource` | `ops-etats-outils` | `ops-savoir` | Amorçage du pivot depuis `EP_OUT_tools` et le manifeste disque. |
| `opsRechercheFournisseurs` | `ops-savoir` | `ops-etats-outils`, `exp`, futurs N2/N3 | Fédération des `tool_state` et `tool_capability` dans `Cmd+K`. |
| `opsSanteFournisseurs` | `ops-savoir` | `ops-etats-outils`, futurs N2/N3 | Enrichissement live des cartes Portail (`PortalCardContract`). |
| `onOpsEvent` | `ops-tickets` | `ops-etats-outils`, `ops-gouvernance`, `ops-savoir` | Synchronisation des 7 natures `RJSF-OPS-EVENT v1.0` dans le pivot. |
| `opsPivotEchange` *(cible Vague B)* | `ops-etats-outils` | `mnt-sync`, `mco-sync`, `sup-sync`, `metier-sync` | Porte P6 in-process pour les synchroniseurs transverses de famille. |

:::detail Clés Pivots `PF-*` (section)
`ops-etats-outils` (`PF-J2N-0140`) ; `ops-savoir` (`PF-J2N-0163`) ; `ops-gouvernance` (`PF-J2N-0241`) ; `ops-tickets` (`PF-J2N-0314`) ; `ops-mco` (`PF-J2N-0367`) ; `EP_OUT_tools` (`PF-J2M-0714`) ; `exp` (`PF-J2A-0666`) — Onglet(s) : `04c_J2_MW_N2_Exp_Forge`, `04e_J2_Moteur2_Prg_Ops`, `04b_J2_Apps_N3_Exp_Forge`.
:::

## Table de correspondance des Clés Pivots (`PF-*`)

Chaque clé pivot `PF-<CODE>-<NUM4>` ci-dessous correspond caractère pour caractère à la colonne `A` du classeur `00_PILOTAGE-REVUE-PLATEFORME-FORECAST.xlsx` et aux 18 fichiers `.md` de `98_Travail/Plateforme_Forecast/`.

| Plage / Clé Pivot | Élément d’architecture ou pièce ciblée | Onglet `.xlsx` |
| :--- | :--- | :--- |
| `PF-J2A-0001..PF-J2A-0908` | **Jambe 2 · Applications N3 (forge, programme,…** | `04b_J2_Apps_N3_Exp_Forge` |
| `PF-J2N-0001..PF-J2N-1055` | **Jambe 2 · Middlewares N2 (Bassin Forge, Pool…** | `04c_J2_MW_N2_Exp_Forge` |
| `PF-J2S-0001..PF-J2S-1093` | **Jambe 2 · Enveloppe m_shell (Socle Partagé +…** | `04d_J2_m_shell` |
| `PF-J2M-0001..PF-J2M-1978` | **Jambe 2 · Moteur 2 (M_ #2 · Schémas PostgreSQ…** | `04e_J2_Moteur2_Prg_Ops` |
| `PF-CHS-0001..PF-CHS-0070` | **CHUB · Goulet Serveur (Bus CHUB, HTTP/SSE, Au…** | `02b_CHUB_Serveur_Auth` |
| `PF-CHC-0001..PF-CHC-0099` | **CHUB · Catalogue des Demandes, Interfaces M_i…** | `02c_CHUB_Catalogue_Client` |
| `PF-GOU-0001..PF-GOU-0358` | **Transverse · Gouvernance, Garde-fous CI, Benc…** | `05_Gouvernance_CI_Liv` |
| `PF-CHF-0001..PF-CHF-0037` | **CHUB · Façade Bi-CHUB, Dispatcheur & Topologi…** | `02a_CHUB_Facade_Topo` |
| `PF-J2M-0713` | `EP_OUT_tool_states` | `04e_J2_Moteur2_Prg_Ops` |
| `PF-J2N-0241` | `ops-gouvernance` | `04c_J2_MW_N2_Exp_Forge` |
| `PF-J2N-0314` | `ops-tickets` | `04c_J2_MW_N2_Exp_Forge` |
| `PF-J2N-0163` | `ops-savoir` | `04c_J2_MW_N2_Exp_Forge` |
| `PF-J2N-0140` | `ops-etats-outils` | `04c_J2_MW_N2_Exp_Forge` |
| `PF-J2M-0711` | `EP_OUT_tool_capabilities` | `04e_J2_Moteur2_Prg_Ops` |
| `PF-J2M-0712` | `EP_OUT_tool_state_history` | `04e_J2_Moteur2_Prg_Ops` |
| `PF-J2S-0034` | `CHUB.OPS.ETATS_OUTILS.DIRECTIVES.LIRE` | `04d_J2_m_shell` |
| `PF-J2M-0632` | `M_app_groups` | `04e_J2_Moteur2_Prg_Ops` |
| `PF-J2S-0236` | `m_services_apps.mjs` | `04d_J2_m_shell` |
| `PF-J2S-0001` | `api/src/moteur/m_registre.mjs` | `04d_J2_m_shell` |
| `PF-GOU-0092` | `technique` | `05_Gouvernance_CI_Liv` |
| `PF-J2S-0001` | `m_registre.mjs` | `04d_J2_m_shell` |
| `PF-J2S-0148` | `inScope` | `04d_J2_m_shell` |
| `PF-J2S-0031` | `CHUB.OPS.ETATS_OUTILS.COMMUNIQUER` | `04d_J2_m_shell` |
| `PF-J2M-0634` | `M_app_signatures` | `04e_J2_Moteur2_Prg_Ops` |
| `PF-J2M-0633` | `M_app_module_params` | `04e_J2_Moteur2_Prg_Ops` |
| `PF-J2A-0243` | `api/src/modules/programme/index.mjs` | `04b_J2_Apps_N3_Exp_Forge` |
| `PF-J2S-0002` | `api/src/modules/exploitation/index.…` | `04d_J2_m_shell` |
| `PF-J2S-0093` | `CHUB.OPS.POOL.CAPACITES.LIRE` | `04d_J2_m_shell` |
| `PF-J2N-0141` | `opsEtatsOutils.autoPropagerVersN2` | `04c_J2_MW_N2_Exp_Forge` |
| `PF-J2M-0714` | `EP_OUT_tools` | `04e_J2_Moteur2_Prg_Ops` |
| `PF-J2N-0231` | `notifierAlerte` | `04c_J2_MW_N2_Exp_Forge` |
| `PF-J2M-0719` | `PRG_gaps` | `04e_J2_Moteur2_Prg_Ops` |
| `PF-J2N-0242` | `opsGouv.autoCreerLacuneSurBlocageOu…` | `04c_J2_MW_N2_Exp_Forge` |
| *+80 autres* | Voir onglets complets du classeur XLSX | `00_INDEX` |
