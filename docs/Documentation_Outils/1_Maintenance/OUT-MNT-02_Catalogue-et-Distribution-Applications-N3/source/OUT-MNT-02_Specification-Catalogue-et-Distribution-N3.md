# `OUT-MNT-02` — Outil Catalogue et Distribution d’Applications N3 (`.rjs-app.tgz`) (v2.0)

| Propriété | Valeur |
|---|---|
| **Famille** | `1_Maintenance` — Maintenance & Déploiement |
| **Statut actuel** | **Opérationnel (v2.0)** — Livré sur `main` (`PR #348`, `#351`, `#353`, `#355` @ `0a33e29e`) & Vague 2 (`socle/v2-outils-mpv`) |
| **Interface Web** | `/exploitation/catalogue-n3` (Matrice croisée Flotte Phase 01, Catalogue, Import `manifeste-app.json`, Simulateur 2 temps) |
| **Habillage UI** | Cadre 1 MPV (`rjs-suite-shell`, rubrique `1_Maintenance` `projets`, Phases `01/02`, `+ Nouveau` `<kbd>+</kbd>`, `.astra-rail` 5 modules) |
| **Moteur & Schéma PG 17** | Moteur #2 (`exploitation`) · Schéma isolé `"Operations"` |
| **Préfixes SQL / OM** | `EXP_D_*` (`edp`, `edr`, `edi`, `edc`) |
| **Domaine CHUB** | `CHUB.EXP.DISTRIB.*` (8 demandes dédiées) |
| **Outillage CLI** | `npm run app:creer`, `npm run app:empaqueter`, `npm run app:installer`, `npm run app:desinstaller` |
| **Manuels liés** | `PROMPT-P3` · Extension `RJSF-ME-04` (Packaging & Réinstallation N3) |
| **Doc Architecture Parent** | `RJSF-DA-02 · RJSF-DE-03` |
| **Clés Pivots `PF-*`** | `PF-IF1-0001..PF-IF1-0051` · `PF-J2A-0001..PF-J2A-0907` · `PF-J2M-0001..PF-J2M-1977` · `PF-GOU-0001..PF-GOU-0343` (`00_PILOTAGE-REVUE-PLATEFORME-FORECAST.xlsx`) |

---

## 1. Mission et périmètre fonctionnel actuel

`OUT-MNT-02` est l'atelier d'**empaquetage, de contrôle de compatibilité SQL, de distribution multi-instances et de désinstallation symétrique en deux temps** des applications N3 de RJS Forecast.

Il répond à un enjeu clé de la plateforme : permettre de **publier une application N3** (`mon-projet-de-vie`, `famille`, `financer`, `programme`, `exp`, ou toute nouvelle application générée par `app:creer`) sous forme d'une archive portable **`.rjs-app.tgz`** signée par empreinte **SHA-256**, puis de la **réinstaller à la demande** sur une instance vierge ou déjà occupée sans aucune collision SQL, CHUB ou de route.

Fonctionnalités actuellement livrées :
- **Catalogue des paquets N3** pré-peuplé idempotemment avec les 5 applications du socle (`1.3.0`) et leurs manifestes complets (`requires`, `database`, `chubPrefix`, `basePath`, `servicesN2`).
- **Contrôle de compatibilité 100 % SQL** (`PROC_EXP_D_compatibilite`) vérifiant les collisions `sqlPrefix`, `chubPrefix` et `basePath` contre les applications effectivement au statut `installe` sur l'instance cible, ainsi que les prérequis SemVer (`socle`, `moteurSite`, `moteurFinancement`, `chubProtocol`, `servicesN2`, `dependsOnApps`).
- **Matrice Flotte SQL `Instances × Applications N3`** (`PROC_EXP_D_matrice_flotte`) détectant automatiquement les versions obsolètes (`maj_dispo` / `aMettreAJour`).
- **Assistant d'installation à blanc et de désinstallation symétrique en 2 temps** :
  - **Temps 1 (Code seul)** : retrait des fichiers applicatifs et de la fiche `shared/applications/<id>.json` tout en préservant intégralement les données PostgreSQL.
  - **Temps 2 (Purge explicite sans `CASCADE`)** : exécution stricte de `DROP TABLE <schema>.<table> RESTRICT` garantissant le déclenchement de **`SQLSTATE 2BP01`** si une dépendance externe référence encore la table.
- **Protection de l'application vitale** : refus `FORBIDDEN_BY_RULE` sur toute tentative de planification de désinstallation de `mon-projet-de-vie`.

---

> **Clés Pivots `PF-*` (section)** : `mon-projet-de-vie` (`PF-CHC-0014`) ; `famille` (`PF-CHC-0011`) ; `financer` (`PF-CHC-0012`) ; `programme` (`PF-J2A-0243`) ; `exp` (`PF-J2A-0666`) ; `PROC_EXP_D_compatibilite` (`PF-J2A-0901`) ; `PROC_EXP_D_matrice_flotte` (`PF-J2A-0902`) — Onglet(s) : `02c_CHUB_Catalogue_Client`, `04b_J2_Apps_N3_Exp_Forge`.

## 2. Modèle de données et procédures SQL (`exp-p3-moteur2.sql`)

### 2.1 Tables dans `"Operations"`

| Table SQL | Préfixe OM | Rôle | Colonnes principales |
|---|---|---|---|
| `"Operations"."EXP_D_packages"` | `edp` | Paquets applicatifs N3 | `appId` (unique), `label`, `categorie` (`metier\|programme\|exploitation`), `description`, `sqlSchema`, `sqlPrefix`, `chubPrefix`, `basePath`, `latestVersion`, `servicesN2` (`text[]`) |
| `"Operations"."EXP_D_releases"` | `edr` | Versions publiées (`.tgz`) | `packageId` (FK), `version`, `archiveName`, `sizeBytes`, `sha256`, `manifest` (`jsonb`), `releaseNotes`, `publishedAt` |
| `"Operations"."EXP_D_installations"` | `edi` | État déployé par instance | `instanceId` (FK), `releaseId` (FK), `packageId` (FK), `status` (`planifie\|installe\|maj_dispo\|desinstalle_code\|retire`), `installedAt`, `backupRef`, `dryRunReport` (`jsonb`) |
| `"Operations"."EXP_D_compat_checks"` | `edc` | Historique des vérifications | `instanceId` (FK), `releaseId` (FK), `compatible` (`boolean`), `conflicts` (`jsonb`), `missingDeps` (`jsonb`), `checkedAt` |

### 2.2 Procédures SQL stockées (PG 17)

1. **`FUNC_EXP_D_compatibilite(profil text, p_instance_id text, p_release_id text)` + `PROC_EXP_D_compatibilite`** (`expCompatibilite`, `p_ordre = 20`) :
   - Inspecte les installations actives de l'instance cible et détecte toute collision sur `sqlPrefix`, `chubPrefix` ou `basePath`.
   - Évalue les plages SemVer et dépendances requises du manifeste.
   - Zéro logique de compatibilité dupliquée en JavaScript.
2. **`FUNC_EXP_D_matrice_flotte(profil text, jour date)` + `PROC_EXP_D_matrice_flotte`** (`expMatriceFlotte`, `p_ordre = 21`) :
   - Produit le produit cartésien `EXP_C_instances × EXP_D_packages`, joint la dernière installation enregistrée et calcule `status` + `aMettreAJour`.

---

> **Clés Pivots `PF-*` (section)** : `exp-p3-moteur2.sql` (`PF-J2A-0892`) ; `compatible` (`PF-J2M-0115`) ; `PROC_EXP_D_compatibilite` (`PF-J2A-0901`) ; `PROC_EXP_D_matrice_flotte` (`PF-J2A-0902`) — Onglet(s) : `04b_J2_Apps_N3_Exp_Forge`, `04e_J2_Moteur2_Prg_Ops`.

## 3. Contrat CHUB (`8` demandes `CHUB.EXP.DISTRIB.*`)

| Demande CHUB | Méthode | Route API interne | Mode | Effet |
|---|---|---|---|---|
| `CHUB.EXP.DISTRIB.CATALOGUE.LIRE` | `GET` | `/api/exp/distrib/catalogue` | Lecture | Liste paquets, versions, installations et derniers contrôles de compatibilité |
| `CHUB.EXP.DISTRIB.PAQUET.PUBLIER` | `POST` | `/api/exp/distrib/paquets` | Idempotent | Référence un nouveau paquet applicatif N3 dans `EXP_D_packages` |
| `CHUB.EXP.DISTRIB.RELEASE.ENREGISTRER` | `POST` | `/api/exp/distrib/releases` | Idempotent | Enregistre une version `.tgz`, son SHA-256 et son manifeste technique |
| `CHUB.EXP.DISTRIB.COMPATIBILITE.VERIFIER` | `POST` | `/api/exp/distrib/compatibilite` | Idempotent | Exécute `PROC_EXP_D_compatibilite` et archive le rapport dans `EXP_D_compat_checks` |
| `CHUB.EXP.DISTRIB.MATRICE.LIRE` | `GET` | `/api/exp/distrib/matrice` | Lecture | Retourne la matrice SQL `Instances × Applications N3` |
| `CHUB.EXP.DISTRIB.INSTALLATION.PLANIFIER` | `POST` | `/api/exp/distrib/installations/planifier` | Aperçu | Calcule le plan à blanc et les commandes CLI exactes (`empaqueter`, `--dry-run`, `installer`) |
| `CHUB.EXP.DISTRIB.INSTALLATION.ENREGISTRER` | `POST` | `/api/exp/distrib/installations` | Idempotent | Consigne l'état d'installation dans la matrice flotte avec `backupRef` |
| `CHUB.EXP.DISTRIB.DESINSTALLATION.PLANIFIER` | `POST` | `/api/exp/distrib/desinstallations/planifier` | Aperçu | Génère le plan en 2 temps (Temps 1 code seul / Temps 2 `DROP TABLE RESTRICT` `2BP01`) |

---

> **Clés Pivots `PF-*` (section)** : `CHUB.EXP.DISTRIB.CATALOGUE.LIRE` (`PF-J2A-0574`) ; `CHUB.EXP.DISTRIB.PAQUET.PUBLIER` (`PF-J2A-0580`) ; `EXP_D_packages` (`PF-J2M-0686`) ; `CHUB.EXP.DISTRIB.RELEASE.ENREGISTRER` (`PF-J2A-0581`) ; `CHUB.EXP.DISTRIB.COMPATIBILITE.VERIFIER` (`PF-J2A-0575`) ; `PROC_EXP_D_compatibilite` (`PF-J2A-0901`) ; `EXP_D_compat_checks` (`PF-J2M-0684`) ; `CHUB.EXP.DISTRIB.MATRICE.LIRE` (`PF-J2A-0579`) ; *+4 autre(s) clé(s) en récapitulatif* — Onglet(s) : `04b_J2_Apps_N3_Exp_Forge`, `04e_J2_Moteur2_Prg_Ops`.

## 4. Interface Angular et CLI portable

- **Écran Angular** : `web/src/app/exp/vues/exp-catalogue-n3.page.ts` (3 onglets : Catalogue paquets filtrable par catégorie/recherche + tiroirs Publier paquet / Enregistrer version, Matrice Flotte SQL, Assistant install/désinstall 2 temps).
- **CLI d'empaquetage** (`scripts/empaqueter-application.mjs`) :
  - `npm run app:empaqueter -- --id <app> --verifier` : valide l'intégrité du paquet (46 fichiers pour `exp`, 28 fichiers pour `programme`).
  - `npm run app:empaqueter -- --id <app> --tarball` : génère `.livraison/applications/<app>-<version>.tgz` + `CHECKSUMS.sha256` + `manifeste-app.json` (`requires`, `database`, `chubPrefix`, `basePath`).
- **CLI d'installation / désinstallation** (`scripts/installer-application.mjs`) :
  - `npm run app:installer -- --paquet <archive.tgz> [--cible <dir>] [--dry-run] [--remplacer]` : vérifie SHA-256, zéro collision SQL/CHUB/route et installe dans un socle cible.
  - `npm run app:desinstaller -- --id <app> [--confirmer]` (Temps 1 : code seul).
  - `npm run app:desinstaller -- --id <app> --purger-donnees --schema <sch> --tables <t1,t2> --confirmer` (Temps 2 : `DROP TABLE RESTRICT` sans `CASCADE`).
- **Usine de création** (`scripts/creer-application.mjs`) : `npm run app:creer` échafaude une nouvelle application N3 conforme CHUB + Frontière #1 + RJSF TM.

---

> **Clés Pivots `PF-*` (section)** : `exp-catalogue-n3.page.ts` (`PF-J2A-0728`) ; `scripts/empaqueter-application.mjs` (`PF-GOU-0178`) ; `exp` (`PF-J2A-0666`) ; `programme` (`PF-J2A-0243`) ; `scripts/installer-application.mjs` (`PF-GOU-0176`) ; `scripts/creer-application.mjs` (`PF-GOU-0167`) — Onglet(s) : `04b_J2_Apps_N3_Exp_Forge`, `05_Gouvernance_CI_Liv`.

## 5. Évolutions livrées en Version 2.0 (Grammaire *Mon projet de vie* & Passerelles inter-outils)

La mise à niveau **v2.0** (`socle/v2-outils-mpv`, Thread `T2A`) transforme `/exploitation/catalogue-n3` en atelier complet de distribution flotte au standard *Mon projet de vie* :

1. **Grammaire Cockpit MPV `01 / 02` & Rail droit `.astra-rail`** :
   - Intégré dans la rubrique teintée `1_Maintenance` (`data-part="projets"`) avec bandeau `.astra-closing-banner` en cas d'écart de version ou d'incompatibilité détectée.
   - Filtres par catégorie, statut et compatibilité centralisés dans le module `Affiner` ; créations (`Publier un paquet`, `Enregistrer une version`, `Importer manifeste-app.json`) réunies dans `+ Nouveau` (`<kbd>+</kbd>`) et le module `Créer`.
2. **Vraie Matrice Croisée `Instances × Applications N3` en Phase `01`** :
   - Remplace la liste plate v1.0 par un tableau matriciel croisé alimenté en direct par `PROC_EXP_D_matrice_flotte` : instances du parc en lignes, paquets N3 en colonnes, cellules cliquables affichant la version déployée et la pastille d'état (`installé`, `maj dispo`, `désactivé`, `non installé`) pour pré-remplir immédiatement l'assistant.
3. **Import guidé de `manifeste-app.json` (parsing sûr & pré-remplissage)** :
   - Permet de coller ou charger directement le fichier `manifeste-app.json` généré par `npm run app:empaqueter` : analyse sécurisée sans exécution de code, validation des clés (`id`, `version`, `sha256`, `database`, `chubPrefix`, `basePath`, `requires`) et pré-remplissage automatique des formulaires Paquet et Release.
4. **Simulateur 1-clic de désinstallation en 2 temps (`RESTRICT` / `SQLSTATE 2BP01`)** :
   - Ouvre un tiroir latéral comparant explicitement l'impact de **l'Étape 1 (désactivation réversible du code, 0 donnée touchée)** et de **l'Étape 2 (purge SQL explicite `DROP TABLE ... RESTRICT` déclenchant `SQLSTATE 2BP01` si une dépendance externe existe)**, tout en maintenant le verrou `FORBIDDEN_BY_RULE` sur l'application vitale `mon-projet-de-vie`.
5. **Passerelles chiffrées inter-outils** :
   - Module `Aller vers` relié en direct à `/exploitation/installation`, `/programme/portail` (Catalogue 3 Familles) et `/admin`.

---

> **Clés Pivots `PF-*` (section)** : `PROC_EXP_D_matrice_flotte` (`PF-J2A-0902`) ; `mon-projet-de-vie` (`PF-CHC-0014`) — Onglet(s) : `04b_J2_Apps_N3_Exp_Forge`, `02c_CHUB_Catalogue_Client`.

## 6. Preuves livrées et vérifications automatisées v2.0

- `api/test/exp-distribution-n3.test.mjs` + `api/test/app-empaquetage.test.mjs` : **7/7 PASS sur PG 17** (empaquetage réel `.tgz` de `programme` et `financer`, installation sur instance vierge B et tierce C occupée, détection exacte des collisions SQL/CHUB/route + `missingDeps`, désinstallation Temps 1 puis Temps 2 prouvant `SQLSTATE 2BP01`).
- Vitest (`web/src/app/exp/exp.spec.ts`) et E2E Chromium `--exp` couvrant les 5 apps N3, la matrice croisée, l'import JSON guidé et la conformité MPV Clair/Sombre.

> **Clés Pivots `PF-*` (section)** : `programme` (`PF-J2A-0243`) ; `financer` (`PF-CHC-0012`) — Onglet(s) : `04b_J2_Apps_N3_Exp_Forge`, `02c_CHUB_Catalogue_Client`.

---

## Annexe — Table de correspondance des Clés Pivots (`PF-*`)

Chaque clé pivot `PF-<CODE>-<NUM4>` ci-dessous assure la réconciliation exacte avec le classeur `00_PILOTAGE-REVUE-PLATEFORME-FORECAST.xlsx` (colonne `A`) et les 18 fichiers `.md` de `docs/Documentation_Officielle/98_Travail/Plateforme_Forecast/`.

| Plage / Clé Pivot | Élément d’architecture ou pièce ciblée | Onglet `.xlsx` |
| :--- | :--- | :--- |
| `PF-IF1-0001..PF-IF1-0051` | **Interface · Cadre 1 MPV (suite-cadre) & Direc…** | `01b_IFACE_Cadre1_MPV_2IAM` |
| `PF-J2A-0001..PF-J2A-0907` | **Jambe 2 · Applications N3 (forge, programme,…** | `04b_J2_Apps_N3_Exp_Forge` |
| `PF-J2M-0001..PF-J2M-1977` | **Jambe 2 · Moteur 2 (M_ #2 · Schémas PostgreSQ…** | `04e_J2_Moteur2_Prg_Ops` |
| `PF-GOU-0001..PF-GOU-0343` | **Transverse · Gouvernance, Garde-fous CI, Benc…** | `05_Gouvernance_CI_Liv` |
| `PF-CHF-0001..PF-CHF-0037` | **CHUB · Façade Bi-CHUB, Dispatcheur & Topologi…** | `02a_CHUB_Facade_Topo` |
| `PF-CHC-0001..PF-CHC-0099` | **CHUB · Catalogue des Demandes, Interfaces M_i…** | `02c_CHUB_Catalogue_Client` |
| `PF-IFS-0001..PF-IFS-1410` | **Interface · Socle Front (Core, Platform, RJSF…** | `01c_IFACE_Socle_Front` |
| `PF-CHC-0014` | `mon-projet-de-vie` | `02c_CHUB_Catalogue_Client` |
| `PF-CHC-0011` | `famille` | `02c_CHUB_Catalogue_Client` |
| `PF-CHC-0012` | `financer` | `02c_CHUB_Catalogue_Client` |
| `PF-J2A-0243` | `programme` | `04b_J2_Apps_N3_Exp_Forge` |
| `PF-J2A-0666` | `exp` | `04b_J2_Apps_N3_Exp_Forge` |
| `PF-J2A-0901` | `PROC_EXP_D_compatibilite` | `04b_J2_Apps_N3_Exp_Forge` |
| `PF-J2A-0902` | `PROC_EXP_D_matrice_flotte` | `04b_J2_Apps_N3_Exp_Forge` |
| `PF-J2A-0892` | `exp-p3-moteur2.sql` | `04b_J2_Apps_N3_Exp_Forge` |
| `PF-J2M-0115` | `compatible` | `04e_J2_Moteur2_Prg_Ops` |
| `PF-J2A-0574` | `CHUB.EXP.DISTRIB.CATALOGUE.LIRE` | `04b_J2_Apps_N3_Exp_Forge` |
| `PF-J2A-0580` | `CHUB.EXP.DISTRIB.PAQUET.PUBLIER` | `04b_J2_Apps_N3_Exp_Forge` |
| `PF-J2M-0686` | `EXP_D_packages` | `04e_J2_Moteur2_Prg_Ops` |
| `PF-J2A-0581` | `CHUB.EXP.DISTRIB.RELEASE.ENREGISTRER` | `04b_J2_Apps_N3_Exp_Forge` |
| `PF-J2A-0575` | `CHUB.EXP.DISTRIB.COMPATIBILITE.VERI…` | `04b_J2_Apps_N3_Exp_Forge` |
| `PF-J2M-0684` | `EXP_D_compat_checks` | `04e_J2_Moteur2_Prg_Ops` |
| `PF-J2A-0579` | `CHUB.EXP.DISTRIB.MATRICE.LIRE` | `04b_J2_Apps_N3_Exp_Forge` |
| `PF-J2A-0578` | `CHUB.EXP.DISTRIB.INSTALLATION.PLANI…` | `04b_J2_Apps_N3_Exp_Forge` |
| `PF-J2M-0296` | `installer` | `04e_J2_Moteur2_Prg_Ops` |
| `PF-J2A-0577` | `CHUB.EXP.DISTRIB.INSTALLATION.ENREG…` | `04b_J2_Apps_N3_Exp_Forge` |
| `PF-J2A-0576` | `CHUB.EXP.DISTRIB.DESINSTALLATION.PL…` | `04b_J2_Apps_N3_Exp_Forge` |
| `PF-J2A-0728` | `exp-catalogue-n3.page.ts` | `04b_J2_Apps_N3_Exp_Forge` |
| `PF-GOU-0178` | `scripts/empaqueter-application.mjs` | `05_Gouvernance_CI_Liv` |
| `PF-GOU-0176` | `scripts/installer-application.mjs` | `05_Gouvernance_CI_Liv` |
| `PF-GOU-0167` | `scripts/creer-application.mjs` | `05_Gouvernance_CI_Liv` |
