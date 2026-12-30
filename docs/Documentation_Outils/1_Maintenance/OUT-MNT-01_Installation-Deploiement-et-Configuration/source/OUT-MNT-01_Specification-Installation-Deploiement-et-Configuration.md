# `OUT-MNT-01` — Outil d’Installation, de Déploiement et de Configuration Déclarative (v2.0)

| Propriété | Valeur |
|---|---|
| **Famille** | `1_Maintenance` — Maintenance & Déploiement |
| **Statut actuel** | **Opérationnel (v2.0)** — Livré sur `main` (`PR #350`, `#352`, `#355` @ `0a33e29e`) & Vague 2 (`socle/v2-outils-mpv`) |
| **Interface Web** | `/exploitation` (Parc & Fiche Instance) et `/exploitation/installation` (Manifestes YAML, Diff LCS, Déploiements, Contrôles) |
| **Habillage UI** | Cadre 1 MPV (`rjs-suite-shell`, `data-interface-frame`, rubriques `Parc` `quotidien` / `1_Maintenance` `projets`, `.astra-rail` 5 modules) |
| **Moteur & Schéma PG 17** | Moteur #2 (`exploitation`) · Schéma isolé `"Operations"` (0 table dans `public`) |
| **Préfixes SQL / OM** | `EXP_C_*` (`eci`, `ecm`) · `EXP_I_*` (`eid`, `eic`) |
| **Domaine CHUB** | `CHUB.EXP.CORE.*` (7 demandes + `TOPOLOGIE.LIRE`) + `CHUB.EXP.INSTALL.*` (4 demandes) + `CHUB.EXP.INITIALISER` |
| **Outillage CLI & Infra** | `scripts/exploitation/setup-instance.mjs` (`INST-01`), Ansible (`INST-02`), OpenTofu (`INST-03`), Helm (`INST-04`), `install-matrix.mjs` (`INST-05`), `scripts/livraison/deployer.mjs` |
| **Manuels liés** | `RJSF-ME-01` (Méthodes M1–M6) · `RJSF-PE-01` (Installation automatisée Zero-Touch) |
| **Doc Architecture Parent** | `RJSF-DA-02 · RJSF-DE-03` |
| **Clés Pivots `PF-*`** | `PF-IF1-0001..PF-IF1-0051` · `PF-J2A-0001..PF-J2A-0907` · `PF-J2S-0001..PF-J2S-1087` · `PF-J2M-0001..PF-J2M-1977` (`00_PILOTAGE-REVUE-PLATEFORME-FORECAST.xlsx`) |

---

## 1. Mission et périmètre fonctionnel actuel

`OUT-MNT-01` unifie l'ensemble de la chaîne d'**inventaire d'instances**, de **configuration déclarative sans secret**, de **provisionnement multi-cibles** et de **journalisation/réception des déploiements** de la plateforme RJS Forecast.

Concrètement, cet outil couvre aujourd'hui deux volets complémentaires :

1. **Le poste de pilotage applicatif (`/exploitation` et `/exploitation/installation`)** :
   - Recensement du parc d'instances Forecast (Mac `launchd` M2, Linux `systemd` M3, Docker Compose M4, Air-gapped M5, Dev M1, Moteurs M6), avec suivi de leur environnement (`local`, `staging`, `prod`), versions PostgreSQL / Node / Application et score de santé calculé 100 % en PostgreSQL (`PROC_EXP_C_synthese`).
   - Édition, versionnement et validation en direct des manifestes déclaratifs `forecast-instance.yaml`, avec **rejet catégorique** de tout secret en clair (`SOCLE_AUTH_SECRET`, mot de passe PG, jeton).
   - Consignation du journal des déploiements (`github` ou `local`, référence Git, empreinte SHA, tir à blanc `dryRun`, migration DB, statut `planifie | en_cours | reussi | echec | annule | rollback`).
   - Exécution d'un **contrôle de réception local en lecture seule sûre** (5 points : version Node, présence manifestes/socle, mémoire RSS, état environnement, aucun shell arbitraire) avec attestation horodatée.
2. **La chaîne industrielle Zero-Touch (`INST-01` à `INST-05`)** :
   - CLI `npm run instance:setup` (`scripts/exploitation/setup-instance.mjs`) pilotée par le schéma strict `deploy/forecast-instance.schema.json` et 3 exemples prêts à l'emploi (`mac`, `linux`, `docker`).
   - Collection Ansible `deploy/ansible/` (6 rôles : `common`, `nodejs22`, `postgresql17`, `rjs_forecast`, `caddy_tls`, `backup_mco`).
   - Socle IaC OpenTofu/Terraform `deploy/iac/` (`main.tf`, `variables.tf`, `outputs.tf`, `cloud-init.yaml.tftpl`).
   - Chart Helm Kubernetes `deploy/helm/rjs-forecast/` (`Chart.yaml`, `values.yaml`, templates API/Site/CloudNativePG).
   - Banc de validation CI `npm run install:matrix -- --verifier` (`scripts/exploitation/install-matrix.mjs` + `.github/workflows/install-matrix.yml`).

---

> **Clés Pivots `PF-*` (section)** : `PROC_EXP_C_synthese` (`PF-J2A-0900`) ; `scripts/exploitation/setup-instance.mjs` (`PF-J2S-1032`) ; `scripts/exploitation/install-matrix.mjs` (`PF-J2S-1023`) — Onglet(s) : `04b_J2_Apps_N3_Exp_Forge`, `04d_J2_m_shell`.

## 2. Architecture technique, modèle de données et procédures SQL

### 2.1 Tables PostgreSQL 17 dans le schéma `"Operations"`

| Table SQL | Préfixe OM | Rôle | Colonnes clés & contraintes |
|---|---|---|---|
| `"Operations"."EXP_C_instances"` | `eci` | Registre des instances Forecast | `code` (unique par profil), `label`, `environment` (`local\|staging\|prod`), `installMode` (`M1..M6`), `baseUrl`, `pgVersion`, `nodeVersion`, `appVersion`, `status` (`actif\|maintenance\|hors_ligne\|archive`), `isLocal`, `notes` |
| `"Operations"."EXP_C_manifests"` | `ecm` | Révisions YAML `forecast-instance.yaml` | `instanceId` (FK `EXP_C_instances`), `versionLabel`, `yamlContent`, `validationOk`, `validationErrors` (`jsonb`), `validatedAt` |
| `"Operations"."EXP_I_deployments"` | `eid` | Journal des déploiements | `instanceId` (FK), `source` (`github\|local`), `targetRef`, `commitSha`, `dryRun`, `dbMigrated`, `status`, `startedAt`, `finishedAt`, `summary`, `details` (`jsonb`) |
| `"Operations"."EXP_I_checks"` | `eic` | Contrôles de réception & attestations | `instanceId` (FK), `checkType` (`deploy_check\|base_verifier\|certifier_installation\|controle_local`), `status` (`ok\|warning\|fail`), `attestationSha256`, `passedCount`, `failedCount`, `summary`, `details` (`jsonb`), `checkedAt` |

### 2.2 Procédure SQL dédiée (`base-de-donnees/installation/exp-moteur2.sql`)

- **`FUNC_EXP_C_synthese(profil text, jour date)` + `PROC_EXP_C_synthese`** (lecture nommée `expSynthese`, invalidation O(1) multi-schémas via `M_versions`) :
  - Agrège pour chaque instance : nombre de nuits, âge en heures de la dernière nuit, dernier état nuit, comptage sauvegardes locales / externes chiffrées / restaurées, booléen `regle321Conforme`, rituels actifs et en retard, incidents ouverts et P1/P2, dernier statut déploiement et contrôle, manifestes validés, **`scoreSante` (0–100)** et **`niveauSante` (`en_ordre | attention | critique`)**.
  - Zéro calcul métier en JavaScript ni en template Angular.

---

> **Clés Pivots `PF-*` (section)** : `EXP_C_instances` (`PF-J2M-0682`) ; `exp-moteur2.sql` (`PF-J2A-0891`) ; `PROC_EXP_C_synthese` (`PF-J2A-0900`) ; `M_versions` (`PF-J2M-0669`) — Onglet(s) : `04e_J2_Moteur2_Prg_Ops`, `04b_J2_Apps_N3_Exp_Forge`.

## 3. Contrat CHUB (`12` demandes exposées)

| Demande CHUB | Méthode | Route API interne | Mode | Effet |
|---|---|---|---|---|
| `CHUB.EXP.INITIALISER` | `POST` | `/api/exp/initialiser` | Idempotent | Seed 1-clic de `MAC-LOCAL` (M2), manifeste v1.3.0, rituels, runbooks, métriques, baselines et catalogue N3 |
| `CHUB.EXP.CORE.INSTANCES.LISTER` | `GET` | `/api/exp/core/instances` | Lecture | Liste les instances (filtre `environment`) enrichies de leur synthèse SQL |
| `CHUB.EXP.CORE.INSTANCES.CREER` | `POST` | `/api/exp/core/instances` | Idempotent | Crée une instance dans `"Operations"."EXP_C_instances"` |
| `CHUB.EXP.CORE.INSTANCES.MODIFIER` | `PUT` | `/api/exp/core/instances/:id` | Révision | Met à jour les métadonnées ou le statut d'une instance |
| `CHUB.EXP.CORE.SYNTHESE.LIRE` | `GET` | `/api/exp/core/synthese` | Lecture | Retourne l'instance ciblée, ses synthèses SQL `expSynthese`, `expEtatMco` et `expIncStats` |
| `CHUB.EXP.CORE.MANIFESTES.LISTER` | `GET` | `/api/exp/core/manifestes` | Lecture | Liste les révisions YAML d'une instance |
| `CHUB.EXP.CORE.MANIFESTES.ENREGISTRER` | `POST` | `/api/exp/core/manifestes` | Idempotent | Archive une révision YAML et exécute la validation structurelle + anti-secret |
| `CHUB.EXP.CORE.MANIFESTES.VALIDER` | `POST` | `/api/exp/core/manifestes/:id/valider` | Révision | Revalide et met à jour un manifeste existant |
| `CHUB.EXP.INSTALL.DEPLOIEMENTS.LISTER` | `GET` | `/api/exp/install/deploiements` | Lecture | Retourne le journal des déploiements filtré par instance |
| `CHUB.EXP.INSTALL.DEPLOIEMENTS.ENREGISTRER` | `POST` | `/api/exp/install/deploiements` | Idempotent | Enregistre un déploiement (réel ou `--a-blanc`) |
| `CHUB.EXP.INSTALL.CONTROLES.LISTER` | `GET` | `/api/exp/install/controles` | Lecture | Retourne l'historique des contrôles de réception |
| `CHUB.EXP.INSTALL.CONTROLES.EXECUTER_LOCAL` | `POST` | `/api/exp/install/controles/executer-local` | Idempotent | Exécute les 5 contrôles locaux sûrs en lecture seule (aucune commande shell) |

---

> **Clés Pivots `PF-*` (section)** : `CHUB.EXP.INITIALISER` (`PF-J2A-0590`) ; `CHUB.EXP.CORE.INSTANCES.LISTER` (`PF-J2A-0567`) ; `CHUB.EXP.CORE.INSTANCES.CREER` (`PF-J2A-0566`) ; `CHUB.EXP.CORE.INSTANCES.MODIFIER` (`PF-J2A-0568`) ; `CHUB.EXP.CORE.SYNTHESE.LIRE` (`PF-J2A-0572`) ; `CHUB.EXP.CORE.MANIFESTES.LISTER` (`PF-J2A-0570`) ; `CHUB.EXP.CORE.MANIFESTES.ENREGISTRER` (`PF-J2A-0569`) ; `CHUB.EXP.CORE.MANIFESTES.VALIDER` (`PF-J2A-0571`) ; *+4 autre(s) clé(s) en récapitulatif* — Onglet(s) : `04b_J2_Apps_N3_Exp_Forge`.

## 4. Interface Angular v2.0 et composants livrés

| Élément | Fichier source | Rôle livré en v2.0 |
|---|---|---|
| Coquille `/exploitation` | `web/src/app/exp/cadre/exp-cadre.page.ts` | Hérite de Cadre 1 MPV (`rjs-suite-shell`, `data-interface-frame`, 4 rubriques teintées, `+ Nouveau` `<kbd>+</kbd>`, `.astra-rail` 5 modules) |
| Vue Parc & Inventaire | `web/src/app/exp/vues/exp-inventaire.page.ts` | Phases MPV `01/02`, synthèse SQL multi-instances, bloc Topologie 4 schémas (`OUT-MNT-03`) et tiroir **Fiche Instance unifié** + édition inline |
| Vue Installation & YAML | `web/src/app/exp/vues/exp-installation.page.ts` | Phases MPV `01/02`, éditeur YAML anti-secret, **Diff visuel LCS** (`.exp-diff-list`), **Assistant CLI M1–M6**, réception 1-clic brouillon `OUT-SUP-03` |
| Zone Tampon | `web/src/app/exp/tampon/{exp.acces,exp.store,exp.types}.ts` | Frontière #1 100 % CHUB (`ChubClient`), signaux Angular, traduction d'erreurs |
| RJSF TM | `api/src/produit/textes/contenus/exploitation/` | 100 % externalisé (0 texte FR en dur, dictionnaires V2 branchés) |

---

> **Clés Pivots `PF-*` (section)** : `web/src/app/exp/cadre/exp-cadre.page.ts` (`PF-J2A-0727`) ; `exp-inventaire.page.ts` (`PF-J2A-0732`) ; `exp-installation.page.ts` (`PF-J2A-0731`) ; `ChubClient` (`PF-CHC-0068`) — Onglet(s) : `04b_J2_Apps_N3_Exp_Forge`, `02c_CHUB_Catalogue_Client`.

## 5. Outillage CLI, Infrastructure & Scripts associés

- **CLI Setup (`INST-01`)** : `npm run instance:setup -- {init|validate|render|apply|doctor|upgrade}` dans `scripts/exploitation/setup-instance.mjs` (31 Ko, mode `--a-blanc` par défaut, zéro écriture destructive sans `--appliquer`).
- **Schéma & Exemples** : `deploy/forecast-instance.schema.json`, `deploy/examples/forecast-instance.{mac,linux,docker}.yaml`.
- **Ansible (`INST-02`)** : `deploy/ansible/{ansible.cfg,inventory.example.ini,playbook.yml}` + 6 rôles sous `deploy/ansible/roles/`.
- **OpenTofu (`INST-03`)** : `deploy/iac/{main.tf,variables.tf,outputs.tf,cloud-init.yaml.tftpl,README.md}`.
- **Helm (`INST-04`)** : `deploy/helm/rjs-forecast/{Chart.yaml,values.yaml,templates/*}`.
- **Matrice CI (`INST-05`)** : `npm run install:matrix -- --verifier` (5/5 contrôles verts en 17 ms) + workflow `.github/workflows/install-matrix.yml`.
- **Livraison Mac / SSH** : `npm run livrer:deployer`, `npm run livrer:certifier-installation`, `npm run deploy:check`.

---

> **Clés Pivots `PF-*` (section)** : `scripts/exploitation/setup-instance.mjs` (`PF-J2S-1032`) — Onglet(s) : `04d_J2_m_shell`.

## 6. Évolutions livrées en Version 2.0 (Grammaire *Mon projet de vie* & Passerelles inter-outils)

La mise à niveau **v2.0** (PR `#355` pour Cadre 1 MPV + Vague 2 `socle/v2-outils-mpv`, Thread `T2A`) lève l'ensemble des limites relevées en v1.0 :

1. **Grammaire native *Mon projet de vie* (Phases `01 / 02` & Rail droit 5 modules)** :
   - `/exploitation` (rubrique `Parc`, teinte `quotidien`) et `/exploitation/installation` (rubrique `1_Maintenance`, teinte `projets`) tournent désormais sous `rjs-suite-shell` avec `<rjs-forecast-styles />`, `data-interface-frame`, `.astra-part-band`, `.astra-titlebar`, menu `+ Nouveau` (`<kbd>+</kbd>`) et bandeau d'urgence `.astra-closing-banner`.
   - Les filtres de parc et d'historique basculent dans le module `Affiner` du rail `.astra-rail`, et les actions rapides dans `Créer`.
2. **Tiroir « Fiche Instance unifié » avec édition inline** :
   - Depuis `/exploitation`, un clic sur toute instance du parc ouvre un tiroir latéral consolidé présentant sa configuration YAML active, son dernier déploiement, son dernier travail de nuit, son état SLO 30 j et un formulaire d'édition inline direct (`CHUB.EXP.CORE.INSTANCES.MODIFIER`).
3. **Comparateur visuel ligne à ligne entre 2 révisions YAML (Diff LCS `.exp-diff-list`)** :
   - Dans `/exploitation/installation`, l'opérateur sélectionne deux révisions archivées de `EXP_C_manifests` et inspecte un diff visuel LCS coloré (`+` lignes ajoutées, `-` lignes retirées, contexte préservé) avant de valider ou restaurer un manifeste.
4. **Assistant CLI contextualisé `M1–M6` (`setup-instance`, Ansible, Helm)** :
   - Génère automatiquement les commandes adaptées au mode d'installation (`M1` à `M6`) et aux valeurs du manifeste YAML actif (`npm run instance:setup`, `ansible-playbook`, `helm upgrade --install`), chacune dotée d'un bouton de copie 1-clic.
5. **Réception en 1 clic du brouillon YAML issu de `OUT-SUP-03` & Ponts chiffrés** :
   - Le simulateur de capacité `T1–T4` de `/exploitation/performances` transfère directement ses paramètres recommandés (`SOCLE_PG_POOL_MAX`, `SOCLE_MEM_LRU_MAX`, `pgbouncer`) sous forme de brouillon `forecast-instance.yaml` pré-chargé dans `/exploitation/installation`.
   - Le module `Aller vers` du rail droit expose les ponts chiffrés live vers `/exploitation/catalogue-n3`, `/exploitation/mco`, `/programme/portail` et `/admin`.

---

> **Clés Pivots `PF-*` (section)** : `projets` (`PF-J1A-0298`) ; `CHUB.EXP.CORE.INSTANCES.MODIFIER` (`PF-J2A-0568`) ; `EXP_C_manifests` (`PF-J2M-0683`) — Onglet(s) : `03b_J1_Apps_N3_Demo`, `04b_J2_Apps_N3_Exp_Forge`, `04e_J2_Moteur2_Prg_Ops`.

## 7. Sécurité et preuves vérifiées en v2.0

- Contrôle d'accès strict par rôle (`admin` / `exploitant` / `operator` ; `403 FORBIDDEN` pour rôle `user`).
- Rejet automatique des secrets en clair dans `validerManifesteYaml()` (motifs `SOCLE_AUTH_SECRET`, `password`, `token`, `secret` avec valeur non référencée).
- Zéro exécution shell libre dans `EXECUTER_LOCAL` ; zéro calcul métier en JavaScript ; 100 % jetons natifs `_tokens.scss` (Clair, Éditorial sombre, Contraste) et 100 % RJSF TM.
- Suites vérifiées : `api/test/exp-p1-socle-mco.test.mjs`, `api/test/infra-observabilite.test.mjs` (8/8 PASS), tests V2 Maintenance et recette E2E Chromium `--exp` (0 appel hors CHUB, 0 fuite `main-*.js`).

> **Clés Pivots `PF-*` (section)** : `validerManifesteYaml` (`PF-J2A-0652`) — Onglet(s) : `04b_J2_Apps_N3_Exp_Forge`.

---

## Annexe — Table de correspondance des Clés Pivots (`PF-*`)

Chaque clé pivot `PF-<CODE>-<NUM4>` ci-dessous assure la réconciliation exacte avec le classeur `00_PILOTAGE-REVUE-PLATEFORME-FORECAST.xlsx` (colonne `A`) et les 18 fichiers `.md` de `docs/Documentation_Officielle/98_Travail/Plateforme_Forecast/`.

| Plage / Clé Pivot | Élément d’architecture ou pièce ciblée | Onglet `.xlsx` |
| :--- | :--- | :--- |
| `PF-IF1-0001..PF-IF1-0051` | **Interface · Cadre 1 MPV (suite-cadre) & Direc…** | `01b_IFACE_Cadre1_MPV_2IAM` |
| `PF-J2A-0001..PF-J2A-0907` | **Jambe 2 · Applications N3 (forge, programme,…** | `04b_J2_Apps_N3_Exp_Forge` |
| `PF-J2S-0001..PF-J2S-1087` | **Jambe 2 · Enveloppe m_shell (Socle Partagé +…** | `04d_J2_m_shell` |
| `PF-J2M-0001..PF-J2M-1977` | **Jambe 2 · Moteur 2 (M_ #2 · Schémas PostgreSQ…** | `04e_J2_Moteur2_Prg_Ops` |
| `PF-GOU-0001..PF-GOU-0343` | **Transverse · Gouvernance, Garde-fous CI, Benc…** | `05_Gouvernance_CI_Liv` |
| `PF-IF0-0001..PF-IF0-0135` | **Interface · Coquille Forecast & Habitacle Uni…** | `01a_IFACE_Cadre0` |
| `PF-IFS-0001..PF-IFS-1410` | **Interface · Socle Front (Core, Platform, RJSF…** | `01c_IFACE_Socle_Front` |
| `PF-CHC-0001..PF-CHC-0099` | **CHUB · Catalogue des Demandes, Interfaces M_i…** | `02c_CHUB_Catalogue_Client` |
| `PF-CHF-0001..PF-CHF-0037` | **CHUB · Façade Bi-CHUB, Dispatcheur & Topologi…** | `02a_CHUB_Facade_Topo` |
| `PF-J2A-0900` | `PROC_EXP_C_synthese` | `04b_J2_Apps_N3_Exp_Forge` |
| `PF-J2S-1032` | `scripts/exploitation/setup-instance…` | `04d_J2_m_shell` |
| `PF-J2S-1023` | `scripts/exploitation/install-matrix…` | `04d_J2_m_shell` |
| `PF-J2M-0682` | `EXP_C_instances` | `04e_J2_Moteur2_Prg_Ops` |
| `PF-J2A-0891` | `exp-moteur2.sql` | `04b_J2_Apps_N3_Exp_Forge` |
| `PF-J2M-0669` | `M_versions` | `04e_J2_Moteur2_Prg_Ops` |
| `PF-J2A-0590` | `CHUB.EXP.INITIALISER` | `04b_J2_Apps_N3_Exp_Forge` |
| `PF-J2A-0567` | `CHUB.EXP.CORE.INSTANCES.LISTER` | `04b_J2_Apps_N3_Exp_Forge` |
| `PF-J2A-0566` | `CHUB.EXP.CORE.INSTANCES.CREER` | `04b_J2_Apps_N3_Exp_Forge` |
| `PF-J2A-0568` | `CHUB.EXP.CORE.INSTANCES.MODIFIER` | `04b_J2_Apps_N3_Exp_Forge` |
| `PF-J2A-0572` | `CHUB.EXP.CORE.SYNTHESE.LIRE` | `04b_J2_Apps_N3_Exp_Forge` |
| `PF-J2A-0570` | `CHUB.EXP.CORE.MANIFESTES.LISTER` | `04b_J2_Apps_N3_Exp_Forge` |
| `PF-J2A-0569` | `CHUB.EXP.CORE.MANIFESTES.ENREGISTRER` | `04b_J2_Apps_N3_Exp_Forge` |
| `PF-J2A-0571` | `CHUB.EXP.CORE.MANIFESTES.VALIDER` | `04b_J2_Apps_N3_Exp_Forge` |
| `PF-J2A-0594` | `CHUB.EXP.INSTALL.DEPLOIEMENTS.LISTER` | `04b_J2_Apps_N3_Exp_Forge` |
| `PF-J2A-0593` | `CHUB.EXP.INSTALL.DEPLOIEMENTS.ENREG…` | `04b_J2_Apps_N3_Exp_Forge` |
| `PF-J2A-0592` | `CHUB.EXP.INSTALL.CONTROLES.LISTER` | `04b_J2_Apps_N3_Exp_Forge` |
| `PF-J2A-0591` | `CHUB.EXP.INSTALL.CONTROLES.EXECUTER…` | `04b_J2_Apps_N3_Exp_Forge` |
| `PF-J2A-0727` | `web/src/app/exp/cadre/exp-cadre.pag…` | `04b_J2_Apps_N3_Exp_Forge` |
| `PF-J2A-0732` | `exp-inventaire.page.ts` | `04b_J2_Apps_N3_Exp_Forge` |
| `PF-J2A-0731` | `exp-installation.page.ts` | `04b_J2_Apps_N3_Exp_Forge` |
| `PF-CHC-0068` | `ChubClient` | `02c_CHUB_Catalogue_Client` |
| `PF-J1A-0298` | `projets` | `03b_J1_Apps_N3_Demo` |
| `PF-J2M-0683` | `EXP_C_manifests` | `04e_J2_Moteur2_Prg_Ops` |
| `PF-J2A-0652` | `validerManifesteYaml` | `04b_J2_Apps_N3_Exp_Forge` |
