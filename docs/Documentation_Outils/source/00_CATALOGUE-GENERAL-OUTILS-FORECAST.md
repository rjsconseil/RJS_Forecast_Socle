# Catalogue Général des Outils RJS Forecast — Référentiel v2.0 & Bilan MPV

| Propriété | Valeur |
|---|---|
| **Référence** | `RJSF-OT-00` |
| **Statut** | **Référentiel vivant (v2.0)** — Hors Git (`docs/Documentation_Outils/`), distinct de `docs/Documentation_Officielle/` et `docs/Documentation_Exploitation/` |
| **Plateforme couverte** | `RJS_Forecast_Socle` `v1.3.0` (`main` @ `0a33e29e` · PR `#355` fusionnée + branche `socle/v2-outils-mpv` Vague 2) |
| **Périmètre couvert** | **3 familles** (`1_Maintenance`, `2_MCO`, `3_Supervision`) · **9 outils spécialisés `v2.0`** (`OUT-MNT-01..03`, `OUT-MCO-01..03`, `OUT-SUP-01..03`) · **11 PDF** + **1 classeur Excel** |
| **Manifeste machine** | `docs/Documentation_Outils/manifeste-outils.json` (`version: "2.0"`, SHA-256 `source/*.md ↔ *_v2.0.pdf`, consommé en direct par `/programme/portail`) |
| **Cahier des charges V2** | `00_PROMPT-EVOLUTION-V2-PROGRAMME-ET-OUTILS.pdf` — Exécuté sur V0–V2 & V3B (Cadre 1 MPV, Programme V2, 9 Outils V2, Docs `v2.0`) |
| **Doc Architecture Parent** | `RJSF-DA-02 · RJSF-DE-03` |
| **Clés Pivots `PF-*`** | `PF-IF1-0001..PF-IF1-0051` · `PF-J2A-0001..PF-J2A-0907` · `PF-J2N-0001..PF-J2N-1006` · `PF-J2S-0001..PF-J2S-1087` (`00_PILOTAGE-REVUE-PLATEFORME-FORECAST.xlsx`) |

---

## 1. Objet du répertoire `docs/Documentation_Outils/` et séparation des corpus

La documentation de la plateforme RJS Forecast s'organise désormais en **trois espaces hermétiques**, chacun doté de son propre rôle, de son propre cycle de vie et de sa propre chaîne de compilation PDF vérifiée par SHA-256 :

| Espace documentaire | Emplacement | Suivi Git | Rôle exact |
|---|---|---|---|
| **1. Documentation Officielle** | `docs/Documentation_Officielle/` | **Oui (versionnée)** | Socle validé, stable et opposable (`RJSF-MR-01/02`, `RJSF-DA-01`, `RJSF-MD-01`). **Intouchable** pendant les chantiers d'exploitation. |
| **2. Documentation d'Exploitation** | `docs/Documentation_Exploitation/` | **Non (espace projet)** | Manuels d'exploitation en maturation (`RJSF-ME-00..03`, `RJSF-PE-01..02`), feuille de route du programme et prompts P0–P3 avant promotion Porte 8/8. |
| **3. Documentation des Outils** | `docs/Documentation_Outils/` | **Non (référentiel outils)** | Spécifications techniques **telles qu'implémentées** de chaque outil spécialisé, classées en **3 familles** (`1_Maintenance`, `2_MCO`, `3_Supervision`), chacune avec son **PDF** + son dossier **`source/*.md`**, plus le prompt d'évolution **V2**. |

> **Règle d'organisation de `docs/Documentation_Outils/`** : chaque outil spécialisé dispose de son propre répertoire nommé `<CODE>_<Nom-Outil>/` contenant à sa racine son manuel PDF (`*_v2.0.pdf`) et dans son sous-dossier `source/` sa spécification Markdown source (`*.md`). Le contrôle `node docs/Documentation_Outils/_outils/construire-outils.mjs --verifier` vérifie en moins de 50 ms l'exacte correspondance SHA-256 entre tous les `source/*.md` et leurs PDF `v2.0`.

```mermaid
architecture_3_familles
```

---

## 2. Inventaire des 3 familles et des 9 outils spécialisés (état livré v2.0)

En Version 2.0 (`main` @ `0a33e29e` PR `#355` + Vague 2 `socle/v2-outils-mpv`), la plateforme RJS Forecast expose **437 demandes CHUB** (`59` pour `programme` dont `+15` additives V2, `58` pour `exp` dont `+6` additives V2), **2 moteurs PostgreSQL 17 autonomes** (`principal` sur `public` + `"Financement"`, `exploitation` sur `"Program"` + `"Operations"`), **12 tables `"Program"`** (`+PRG_project_tasks`, `+PRG_risks`), **28 tables `"Operations"`**, **15 fonctions/procédures SQL sur Moteur #2** (`+PROC_PRG_chemin_critique`, `+PROC_PRG_risques_matrice`) et **5 applications N3** sous budget initial.

### 2.1 Classement 1 — `1_Maintenance/` (Installation, Déploiement, Distribution N3 & Socle)

| Code | Outil spécialisé | Interface & CLI (v2.0) | Tables & Procédures SQL | Demandes CHUB | Dossier & Spécification |
|---|---|---|---|---|---|
| **`OUT-MNT-01`** | **Installation, Déploiement & Configuration** | `/exploitation`, `/exploitation/installation` (Fiche Instance, Diff YAML LCS, Assistant CLI M1–M6, réception brouillon `OUT-SUP-03`) | `EXP_C_instances`, `EXP_C_manifests`, `EXP_I_deployments`, `EXP_I_checks` + `PROC_EXP_C_synthese` | `12` (`INITIALISER`, `CORE.*`, `INSTALL.*`) | `1_Maintenance/OUT-MNT-01_Installation-Deploiement-et-Configuration/` |
| **`OUT-MNT-02`** | **Catalogue & Distribution Applications N3** | `/exploitation/catalogue-n3` (Matrice croisée Phase 01, import `manifeste-app.json`, simu désinstall 2 temps) | `EXP_D_packages`, `EXP_D_releases`, `EXP_D_installations`, `EXP_D_compat_checks` + `2 PROC_EXP_D_*` | `8` (`DISTRIB.*`) | `1_Maintenance/OUT-MNT-02_Catalogue-et-Distribution-Applications-N3/` |
| **`OUT-MNT-03`** | **Administration Base, Moteurs & Socle** | `/admin`, `/reglages`, bloc Topologie 4 schémas dans `/exploitation`, `base:*` (8), `moteurs:empaqueter`, `sbom:generer` | 4 schémas PG 17, `M_VIEW_guarantees`, `M_app_module_params`, `M_app_groups` | `ADMIN.*`, `REGLAGES.*`, `CORE.TOPOLOGIE.LIRE` | `1_Maintenance/OUT-MNT-03_Administration-Base-Moteurs-et-Socle/` |

### 2.2 Classement 2 — `2_MCO/` (Maintien en Condition Opérationnelle)

| Code | Outil spécialisé | Interface & CLI (v2.0) | Tables & Procédures SQL | Demandes CHUB | Dossier & Spécification |
|---|---|---|---|---|---|
| **`OUT-MCO-01`** | **Nuits, Sauvegardes 3-2-1, Rituels & Secrets** | `/exploitation/mco` (Liste/Calendrier MCO, clôture double-secret 14 j, escalade `?runbook=I-11`), `nuit.mjs`, `launchd`/`systemd` | `EXP_M_nights`, `EXP_M_backups`, `EXP_M_rituals`, `EXP_M_secret_rotations` + `PROC_EXP_M_etat` | `9` (`MCO.*`, +`SECRETS.CLORE_ROTATION`) | `2_MCO/OUT-MCO-01_Nuits-Sauvegardes-321-Rituels-et-Secrets/` |
| **`OUT-MCO-02`** | **Incidents, 12 Runbooks I-01..I-12 & Game Day** | `/exploitation/incidents` (`?runbook=I-xx`, rendu `rjs-suite-markdown-view`, téléch. `.md`, 1-clic KB & Preuve `RJSF-ME-02`) | `EXP_INC_runbooks`, `EXP_INC_tickets` + `M_transitions` (`23514`) + `PROC_EXP_INC_statistiques` | `8` (`INCIDENTS.*`, +`CAPITALISER_KB`, +`PREUVE_PROGRAMME`) | `2_MCO/OUT-MCO-02_Incidents-Runbooks-I01-I12-et-PostMortems/` |
| **`OUT-MCO-03`** | **Ordonnanceur MCO, Tickets & Base KB** | `/programme/exploitation`, `/programme/tickets`, `/programme/connaissance` (Calendrier MCO + Pause/Reprise, KB Markdown + édition inline) | `EXP_mco_tasks/runs`, `EXP_tickets/events`, `EXP_supervision_checks`, `PRG_kb_articles` + `PROC_PRG_expl_stats` | `18` (`PRG.{MCO,TICKETS,KB,SUP}.*`, +`MCO.TACHES.MODIFIER`) | `2_MCO/OUT-MCO-03_Ordonnanceur-Tickets-et-Base-de-Connaissance/` |

### 2.3 Classement 3 — `3_Supervision/` (Métriques, Alertes, Disponibilité SLO & Performances)

| Code | Outil spécialisé | Interface & CLI (v2.0) | Tables & Procédures SQL | Demandes CHUB | Dossier & Spécification |
|---|---|---|---|---|---|
| **`OUT-SUP-01`** | **Supervision, 29 Métriques, Alertes & Pile OBS** | `/exploitation/supervision` (escalade alerte→incident, seuils Warn/Crit SVG, 20/50/100 snapshots, 4 liens Grafana), `OBS-01..05` | `EXP_S_metric_catalog`, `EXP_S_snapshots`, `EXP_S_alerts` + `PROC_EXP_S_evaluer_alertes` | `8` (`SUPERVISION.*`, +`ALERTES.ESCALADER`) | `3_Supervision/OUT-SUP-01_Supervision-Metriques-Alertes-et-Pile-OBS/` |
| **`OUT-SUP-02`** | **Disponibilité, 5 Sondes Synthétiques & SLO** | `/exploitation/disponibilite` (barre 30 j `rjs-suite-uptime-bar`, comparatif SLO multi-instances, Politique Error Budget), `OBS-04` | `EXP_S_probes`, `EXP_S_slo_targets` + `PROC_EXP_S_slo` (1j/7j/30j/90j + Error Budget min) | `5` (`SONDES.*`, `SLO.*`, +`SLO.PARC`) | `3_Supervision/OUT-SUP-02_Disponibilite-Sondes-Synthetiques-et-SLO/` |
| **`OUT-SUP-03`** | **Performances PG 17, Baselines & Capacité T1–T4** | `/exploitation/performances` (comparateur 10 campagnes SVG, copie JSON, remédiation MVCC 1-clic, T1–T4→YAML vers `OUT-MNT-01`) | `EXP_P_baselines`, `EXP_P_benchmarks`, `EXP_P_sql_health` + `PROC_EXP_P_comparer_baselines` + `FUNC_EXP_P_dimensionner` | `7` (`PERF.*`) | `3_Supervision/OUT-SUP-03_Performances-Baselines-PG17-et-Capacite/` |

---

> **Clés Pivots `PF-*` (section)** : `programme` (`PF-J2A-0243`) ; `exp` (`PF-J2A-0666`) ; `principal` (`PF-GOU-0118`) ; `EXP_C_instances` (`PF-J2M-0682`) ; `EXP_C_manifests` (`PF-J2M-0683`) ; `EXP_I_deployments` (`PF-J2M-0689`) ; `EXP_I_checks` (`PF-J2M-0688`) ; `PROC_EXP_C_synthese` (`PF-J2A-0900`) ; *+30 autre(s) clé(s) en récapitulatif* — Onglet(s) : `04b_J2_Apps_N3_Exp_Forge`, `05_Gouvernance_CI_Liv`, `04e_J2_Moteur2_Prg_Ops`.

## 3. Évolutions livrées en Version 2.0 (Grammaire *Mon projet de vie* & Passerelles inter-outils)

### 3.1 Pilotage Programme V2 (`EXP-P0`, PR `#355` fusionnée sur `main` @ `0a33e29e`)
- **Refonte intégrale du Cadre 1 (`rjs-suite-shell`)** sur la grammaire native *Mon projet de vie* : `data-interface-frame`, `<rjs-forecast-styles />`, `.astra-part-band`, `.astra-part-steps`, `.astra-titlebar`, `+ Nouveau` (`<kbd>+</kbd>`) avec raccourcis clavier, `.astra-closing-banner`, `.astra-rail` 5 modules, `.astra-toast` et barre mobile basse.
- **2 nouveaux composants partagés dans `web/src/app/suite-cadre/`** : `rjs-suite-uptime-bar` (barre de disponibilité 30 jours SVG) et `rjs-suite-markdown-view` (rendu Markdown structuré XSS-safe avec blocs de commande copiables).
- **59 demandes `CHUB.PRG.*`** (`+15` additives V2) sur Moteur #2 (`"Program"` + `"Operations"`) :
  - Nouvelles tables OM : `"Program"."PRG_project_tasks"` (`ptk`, `M_transitions` actif) et `"Program"."PRG_risks"` (`rsk`, `M_transitions` actif), plus métadonnées des 3 familles sur `"Operations"."EXP_tools"`.
  - 2 nouvelles procédures SQL PG 17 : `PROC_PRG_chemin_critique` (`FUNC_PRG_chemin_critique`, avancement pondéré 100 % `termine` / 50 % `en_cours`, jalons en retard, santé projet `sain | vigilance | critique`) et `PROC_PRG_risques_matrice` (`FUNC_PRG_risques_matrice`, exposition max/moyenne, taux mitigation).
  - Nouvelles vues : Portefeuille Projets `/programme/projets` (bascule **Liste / Kanban 4 colonnes / Frise Vagues V0–V5**), Fiche Projet dédiée `/programme/projets/:id` (jauge pondérée SVG, 4 onglets), Gouvernance 6 onglets dont **Matrice Risques 5×5**, KB Markdown + édition inline, Calendrier MCO + Pause/Reprise, et **Portail des Outils en 3 Familles officielles (`1_Maintenance`, `2_MCO`, `3_Supervision`) + Métier** synchronisé en direct avec `docs/Documentation_Outils/manifeste-outils.json` (`CHUB.PRG.OUTILS.CATALOGUE_FAMILLES`, `CHUB.PRG.OUTILS.SYNCHRONISER_MANIFESTE`).

### 3.2 Mise à niveau V2 des 9 Outils Spécialisés (`socle/v2-outils-mpv`, 58 demandes `CHUB.EXP.*`, `+6` additives V2)
Tous les écrans `/exploitation/*` adoptent le **Cadre 1 MPV** à 4 rubriques teintées (`Parc` `quotidien`, `1_Maintenance` `projets`, `2_MCO` `cycles`, `3_Supervision` `patrimoine`) avec `.astra-closing-banner`, `+ Nouveau` (`<kbd>+</kbd>`) et ponts chiffrés vers `/programme/portail`, `/programme/connaissance` et `/admin` :
- **Famille `1_Maintenance` (`T2A`)** : Fiche Instance unifiée + Diff YAML LCS (`.exp-diff-list`) + Assistant CLI `M1–M6` + réception brouillon `OUT-SUP-03` (`OUT-MNT-01`) ; Matrice croisée `Instances × Apps N3` + import `manifeste-app.json` + simulateur désinstall 2 temps `2BP01` (`OUT-MNT-02`) ; `CHUB.EXP.CORE.TOPOLOGIE.LIRE` affichant les 4 schémas PG 17, la santé des 2 moteurs et la détection SBOM CycloneDX 1.5 (`OUT-MNT-03`).
- **Famille `2_MCO` (`T2B`)** : bascule Liste/Calendrier MCO + `CHUB.EXP.MCO.SECRETS.CLORE_ROTATION` (clôture fenêtre 14 j) + escalade 1-clic `?runbook=I-11` (`OUT-MCO-01`) ; query param `?runbook=I-xx` + post-mortem `rjs-suite-markdown-view` & téléchargement `.md` + `CHUB.EXP.INCIDENTS.CAPITALISER_KB` & `CHUB.EXP.INCIDENTS.PREUVE_PROGRAMME` (`OUT-MCO-02`) ; Calendrier MCO + Pause/Reprise `CHUB.PRG.MCO.TACHES.MODIFIER` + KB Markdown éditable + ponts `EXP ↔ PRG` (`OUT-MCO-03`).
- **Famille `3_Supervision` (`T2C`)** : escalade 1-clic alerte → `?runbook=I-xx` & `CHUB.EXP.SUPERVISION.ALERTES.ESCALADER` + sparklines à lignes de seuils Warn/Crit + 20/50/100 snapshots + 4 liens Grafana `OBS-01` (`OUT-SUP-01`) ; barre 30 j SVG `rjs-suite-uptime-bar` + `CHUB.EXP.SUPERVISION.SLO.PARC` + pastille Politique Error Budget (`OUT-SUP-02`) ; comparateur multi-campagnes 10 bancs SVG + copie JSON + remédiation MVCC 1-clic + transfert `T1–T4` → brouillon YAML `OUT-MNT-01` (`OUT-SUP-03`).

---

> **Clés Pivots `PF-*` (section)** : `M_transitions` (`PF-J2M-0668`) ; `PROC_PRG_chemin_critique` (`PF-J2A-0535`) ; `FUNC_PRG_chemin_critique` (`PF-J2A-0528`) ; `PROC_PRG_risques_matrice` (`PF-J2A-0540`) ; `FUNC_PRG_risques_matrice` (`PF-J2A-0533`) ; `CHUB.PRG.OUTILS.CATALOGUE_FAMILLES` (`PF-J2A-0195`) ; `CHUB.PRG.OUTILS.SYNCHRONISER_MANIFESTE` (`PF-J2A-0198`) ; `projets` (`PF-J1A-0298`) ; *+8 autre(s) clé(s) en récapitulatif* — Onglet(s) : `04e_J2_Moteur2_Prg_Ops`, `04b_J2_Apps_N3_Exp_Forge`, `03b_J1_Apps_N3_Demo`.

## 4. Alignement du corpus `docs/Documentation_Exploitation/` face à l'état livré V2

Le chantier `T3B` aligne simultanément le corpus `docs/Documentation_Exploitation/` sur la réalité livrée (V0–V3 + Vague 5 V2 MPV) :

| Document (`Documentation_Exploitation`) | État avant V2 | Alignement réalisé en `v2.0` (`Thread T3B`) |
|---|---|---|
| `RJSF-PRG-00` Feuille de route | Lots `MOTEUR-02..OBS-05` notés `Planifié` (`320` CHUB) | **Aligné V2** : V0–V3 livrés (`PRs #345–#354`), Vague 5 V2 MPV (`PR #355` + `socle/v2-outils-mpv`), **437 demandes CHUB**, Arbitrages V1–V8 validés & livrés |
| `00_CARTOGRAPHIE-PROGRAMME-EXPLOITATION.xlsx` | `320` CHUB, V0–V3 à coder, V1–V8 en attente | **Resynchronisé** sur 437 CHUB, V0–V3 + Vague 5 V2 livrés, lien vers `00_CARTOGRAPHIE-OUTILS-FORECAST.xlsx` |
| `RJSF-ME-00` Portail Exploitation | Sans renvoi aux 3 familles d'outils | **Aligné V2** : table complète des 3 familles (`1_Maintenance`, `2_MCO`, `3_Supervision`), 29 métriques et renvoi `docs/Documentation_Outils/` `v2.0` |
| `RJSF-ME-01` & `RJSF-PE-01` Installation | `INST-01..05` décrits comme futurs | **Encarts V2 ajoutés** : `INST-01..05` livrés & éprouvés, lien vers `OUT-MNT-01` & `OUT-MNT-03` `v2.0` |
| `RJSF-ME-02` Manuel MCO & Runbooks | 12 incidents sans outillage live | **Encart V2 ajouté** : 12 runbooks + 9 tâches MCO + passerelles `OUT-MCO-01/02/03` (KB & preuve `RJSF-ME-02`) |
| `RJSF-ME-03` Performances & Capacité | Baselines & abaques T1–T4 papier | **Encart V2 ajouté** : 5 baselines SQL + `FUNC_EXP_P_dimensionner` + `OUT-SUP-03` `v2.0` (10 bancs SVG, T1–T4→YAML) |
| `RJSF-PE-02` Monitoring & Observabilité | `OBS-01..05` décrits comme cibles (`23` métriques) | **Encart V2 ajouté** : `OBS-01..05` livrés, **29 métriques**, 4 dashboards Grafana, `OUT-SUP-01/02` `v2.0` |
| **Seed SQL** (`seed-exploitation.mjs`) | Projets livrés semés en `planifie` | **Corrigé en V1/V2 (`PR #355`)** : aligné sur les lots livrés + 3 familles d'outils + tâches/risques V2 |

---

> **Clés Pivots `PF-*` (section)** : `FUNC_EXP_P_dimensionner` (`PF-J2A-0897`) ; `seed-exploitation.mjs` (`PF-J2A-0163`) — Onglet(s) : `04b_J2_Apps_N3_Exp_Forge`.

## 5. Bilan de convergence UI/UX : *Mon projet de vie* atteint à 100 %

L'écart ergonomique identifié en v1.0 est entièrement résorbé en **v2.0** :

| Dimension ergonomique | *Mon projet de vie* (Référence) | `Pilotage Programme` & `9 Outils` en v2.0 | Statut |
|---|---|---|---|
| **Feuille de styles moteur** | `<rjs-forecast-styles />` + `data-interface-frame` | Partagé nativement via `rjs-suite-shell` (Clair, Sombre, Contraste) | **Aligné** |
| **Navigation supérieure** | `.astra-part-band` + `.astra-part-steps` + `.astra-titlebar` + `.astra-tabs` | 5 rubriques sur `/programme`, 4 rubriques teintées sur `/exploitation/*` | **Aligné** |
| **Créations rapides** | Menu `.astra-new` `+ Nouveau` (`<kbd>+</kbd>`) | Centralisé sur `/programme` et sur chaque famille `/exploitation/*` | **Aligné** |
| **Boîte à outils latérale** | `.astra-rail` à droite (`292 px`) à 5 modules fixes | `Priorité`, `Autres actions`, `Affiner`, `Créer`, `Aller vers` (ponts chiffrés) | **Aligné** |
| **Alerte transverse & Mobile** | `.astra-closing-banner` + barre basse mobile + `.astra-toast` | Actif sur P1, nuit KO, 3-2-1, SLO, dérive SHA-256 + barre basse mobile | **Aligné** |

> **Clés Pivots `PF-*` (section)** : `PF-IF1-0001..PF-IF1-0051` (01b_IFACE_Cadre1_MPV_2IAM) ; `PF-J2A-0001..PF-J2A-0907` (04b_J2_Apps_N3_Exp_Forge) ; `PF-J2N-0001..PF-J2N-1006` (04c_J2_MW_N2_Exp_Forge) — Onglet(s) : `01b_IFACE_Cadre1_MPV_2IAM`, `04b_J2_Apps_N3_Exp_Forge`, `04c_J2_MW_N2_Exp_Forge`.

---

## Annexe — Table de correspondance des Clés Pivots (`PF-*`)

Chaque clé pivot `PF-<CODE>-<NUM4>` ci-dessous assure la réconciliation exacte avec le classeur `00_PILOTAGE-REVUE-PLATEFORME-FORECAST.xlsx` (colonne `A`) et les 18 fichiers `.md` de `docs/Documentation_Officielle/98_Travail/Plateforme_Forecast/`.

| Plage / Clé Pivot | Élément d’architecture ou pièce ciblée | Onglet `.xlsx` |
| :--- | :--- | :--- |
| `PF-IF1-0001..PF-IF1-0051` | **Interface · Cadre 1 MPV (suite-cadre) & Direc…** | `01b_IFACE_Cadre1_MPV_2IAM` |
| `PF-J2A-0001..PF-J2A-0907` | **Jambe 2 · Applications N3 (forge, programme,…** | `04b_J2_Apps_N3_Exp_Forge` |
| `PF-J2N-0001..PF-J2N-1006` | **Jambe 2 · Middlewares N2 (Bassin Forge, Pool…** | `04c_J2_MW_N2_Exp_Forge` |
| `PF-J2S-0001..PF-J2S-1087` | **Jambe 2 · Enveloppe m_shell (Socle Partagé +…** | `04d_J2_m_shell` |
| `PF-J2M-0001..PF-J2M-1977` | **Jambe 2 · Moteur 2 (M_ #2 · Schémas PostgreSQ…** | `04e_J2_Moteur2_Prg_Ops` |
| `PF-CHF-0001..PF-CHF-0037` | **CHUB · Façade Bi-CHUB, Dispatcheur & Topologi…** | `02a_CHUB_Facade_Topo` |
| `PF-CHC-0001..PF-CHC-0099` | **CHUB · Catalogue des Demandes, Interfaces M_i…** | `02c_CHUB_Catalogue_Client` |
| `PF-GOU-0001..PF-GOU-0343` | **Transverse · Gouvernance, Garde-fous CI, Benc…** | `05_Gouvernance_CI_Liv` |
| `PF-J2A-0243` | `programme` | `04b_J2_Apps_N3_Exp_Forge` |
| `PF-J2A-0666` | `exp` | `04b_J2_Apps_N3_Exp_Forge` |
| `PF-GOU-0118` | `principal` | `05_Gouvernance_CI_Liv` |
| `PF-J2M-0682` | `EXP_C_instances` | `04e_J2_Moteur2_Prg_Ops` |
| `PF-J2M-0683` | `EXP_C_manifests` | `04e_J2_Moteur2_Prg_Ops` |
| `PF-J2M-0689` | `EXP_I_deployments` | `04e_J2_Moteur2_Prg_Ops` |
| `PF-J2M-0688` | `EXP_I_checks` | `04e_J2_Moteur2_Prg_Ops` |
| `PF-J2A-0900` | `PROC_EXP_C_synthese` | `04b_J2_Apps_N3_Exp_Forge` |
| `PF-J2M-0686` | `EXP_D_packages` | `04e_J2_Moteur2_Prg_Ops` |
| `PF-J2M-0687` | `EXP_D_releases` | `04e_J2_Moteur2_Prg_Ops` |
| `PF-J2M-0685` | `EXP_D_installations` | `04e_J2_Moteur2_Prg_Ops` |
| `PF-J2M-0684` | `EXP_D_compat_checks` | `04e_J2_Moteur2_Prg_Ops` |
| `PF-J2M-0470` | `M_VIEW_guarantees` | `04e_J2_Moteur2_Prg_Ops` |
| `PF-J2M-0633` | `M_app_module_params` | `04e_J2_Moteur2_Prg_Ops` |
| `PF-J2M-0632` | `M_app_groups` | `04e_J2_Moteur2_Prg_Ops` |
| `PF-J2S-1035` | `nuit.mjs` | `04d_J2_m_shell` |
| `PF-J2M-0693` | `EXP_M_nights` | `04e_J2_Moteur2_Prg_Ops` |
| `PF-J2M-0692` | `EXP_M_backups` | `04e_J2_Moteur2_Prg_Ops` |
| `PF-J2M-0694` | `EXP_M_rituals` | `04e_J2_Moteur2_Prg_Ops` |
| `PF-J2M-0695` | `EXP_M_secret_rotations` | `04e_J2_Moteur2_Prg_Ops` |
| `PF-J2M-0690` | `EXP_INC_runbooks` | `04e_J2_Moteur2_Prg_Ops` |
| `PF-J2M-0691` | `EXP_INC_tickets` | `04e_J2_Moteur2_Prg_Ops` |
| `PF-J2M-0668` | `M_transitions` | `04e_J2_Moteur2_Prg_Ops` |
| `PF-J2A-0903` | `PROC_EXP_INC_statistiques` | `04b_J2_Apps_N3_Exp_Forge` |
| `PF-J2M-0708` | `EXP_supervision_checks` | `04e_J2_Moteur2_Prg_Ops` |
| *+29 autres* | Voir onglets complets du classeur XLSX | `00_INDEX` |
