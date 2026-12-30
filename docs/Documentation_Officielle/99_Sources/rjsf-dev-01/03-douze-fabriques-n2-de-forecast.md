---
titre: Inventaire complet des 12 Fabriques N2 de Forge Forecast
chapeau: Tour exhaustif de toute l’architecture RJS Forecast : chaque brique du socle et des applications possède sa Fabrique N2 dédiée.
---
## Synthèse : `5` Lignes N2 livrées V1 vs `12` Fabriques cibles V2/V3

Dans le dépôt live (`api/src/modules/exploitation/index.mjs`, `24` demandes `CHUB.DEV.*`), **5 lignes de fabrication N2 sont déjà livrées et opérationnelles en V1** :

| Ligne N2 livrée V1 | Trigramme | Demandes `CHUB.DEV.*` | Périmètre live |
| --- | :---: | :--- | --- |
| **`dev-fab-applications`** | `FAP` | `VUE.LIRE`, `APPS.*`, `MANUEL_2IAM.LIRE`, `LOGS_2IAM.LIRE` | Création/modification déclarative d’apps N3, Manuel & Journal `EP_IAM_action_logs` |
| **`dev-fab-lignes-n2`** | `FLG` | `TRANSVERSES.LISTER`, `LIGNES.SIMULER/APPLIQUER`, `CONFORMITE.VERIFIER` | Lignes de service N2 1:1, budget perf transverses et conformité Living Mirror |
| **`dev-fab-2iam-ids`** | `FID` | `IDS.LISTER/GENERER/CATALOGUER_FORGE/SYNCHRONISER_JSON/STATUT` | Génération PG 17 (`EP_FID_ids`, `EP_FID_seq_n3`/`n2`), synchro `0 → 1` Pool JSON & `2iam-mapping.lock.json` |
| **`dev-fab-maj-code-ids`** | `FMI` | `MAJ_IDS.REINITIALISER_SEQUENCES/SIMULER/APPLIQUER/VERIFIER_COHERENCE` | Réalignement mono-passe des IDs dans le code et certification `VCI` |
| **`dev-fab-chub`** *(F5)* | `FCH` | `CHUB.DEV.CHUB.PARAMETRES.{LIRE,SIMULER,APPLIQUER}` | Console Paramètres CHUB 4 colonnes (`/forge/chub`), topologie Bi-CHUB 4/4 et cellules `1k/10k/100k` |

Les **12 Fabriques N2 d’activité** détaillées ci-dessous constituent la **trajectoire cible complète V2/V3** couvrant **100 % des étages de RJS Forecast** (seule `F5` `dev-fab-chub` porte exactement son nom cible dès la V1, tandis que `F2`/`F3` sont amorcées par `dev-fab-lignes-n2` et `dev-fab-applications`, et les autres relèvent de la feuille de route V2/V3).

## Bloc 1 — Briques Applicatives & Métier *(Cible V2/V3 — amorcé en V1 par `FAP`/`FLG`)*

| # | Module Fabrique N2 | Demandes `CHUB.DEV.*` | Paramètres clés & Artefacts générés |
| --- | --- | --- | --- |
| **F1** | **`dev-fab-schema-sql`** | `CHUB.DEV.SQL.*` | Crée/étend tables (`M_tables` sur `public`, `"Program"`, `"Operations"`), colonnes, FK, automates d’états + triggers `M_transitions` (`SQLSTATE 23514`), fonctions `FUNC_*` et procédures `PROC_*` (0 calcul métier JS). |
| **F2** | **`dev-fab-module-n2`** | `CHUB.DEV.N2.*` | Crée un module Middleware N2 complet (cible `jambe1` ou `jambe2`, rôle `P6` `transverse | metier`), `kinds`, `parameters`, `metrics`, `lectures`, `extensions`, routes, tests PG 17 et inscription au registre. |
| **F3** | **`dev-fab-app-n3`** | `CHUB.DEV.N3.*` | Industrialise et dépasse `app:creer` + `empaqueter-application` : fiche `shared/applications/<id>.json`, module back N3, profils `M_app_module_params`, groupe `M_app_groups`, paquet `.rjs-app.tgz` signé SHA-256. |
| **F4** | **`dev-fab-textes-reglages`** | `CHUB.DEV.TEXTES.*` | Gère clés `RJSF TM` (`api/src/produit/textes/contenus/`), formules SQL éditables (`M_formules`), réglages `REG_parameters`, listes contrôlées et seuils (0 texte ou seuil en dur). |

:::detail Clés Pivots `PF-*` (section)
`M_tables` (`PF-J2M-0666`) ; `M_transitions` (`PF-J2M-0668`) ; `parameters` (`PF-J2N-0964`) ; `M_app_module_params` (`PF-J2M-0633`) ; `M_app_groups` (`PF-J2M-0632`) ; `M_formules` (`PF-J2M-0650`) ; `REG_parameters` (`PF-J2M-0670`) — Onglet(s) : `04e_J2_Moteur2_Prg_Ops`, `04c_J2_MW_N2_Exp_Forge`.
:::

## Bloc 2 — Goulet CHUB, Contrats & Topologie Multi-Instances *(Priorité V1)*

| # | Module Fabrique N2 | Demandes `CHUB.DEV.*` | Paramètres clés & Artefacts générés |
| --- | --- | --- | --- |
| **F5** | **`dev-fab-chub`** | `CHUB.DEV.CHUB.*` | **Création de zéro** ou **paramétrage** du bus `m_chub_bus` et du catalogue `CHUB` : déclaration/évolution de demandes, génération JSON Schema, OpenAPI 3.1, `chub-contrats.gen.ts`, SDK, photo `contrat-socle`, et **alimentation de la Console Paramètres CHUB (Amont → Aval)** *(voir Chapitre 4)*. |
| **F6** | **`dev-fab-topologie`** | `CHUB.DEV.TOPOLOGIE.*` | Gère `plateforme-topologie.json` (modes `jambe2-seule | bascule | bi-jambe | federe`, livraison `nue | demo`), **pilotage du mode multi-instances et du nombre d’instances CHUB**, provisionnement de **cellules utilisateurs (`1k / 10k / 100k`)**, routage dispatcheur et SSO zéro-secret. |

:::detail Clés Pivots `PF-*` (section)
`dev-fab-chub` (`PF-J2N-0044`) ; `chub-contrats.gen.ts` (`PF-CHC-0021`) — Onglet(s) : `04c_J2_MW_N2_Exp_Forge`, `02c_CHUB_Catalogue_Client`.
:::

## Bloc 3 — Moteurs Extractibles & Fondations *(Priorité V2 — Reconstruction)*

| # | Module Fabrique N2 | Demandes `CHUB.DEV.*` | Paramètres clés & Artefacts générés |
| --- | --- | --- | --- |
| **F7** | **`dev-fab-moteur-site`** | `CHUB.DEV.MOTEUR_M.*` | Paramètre, instancie sur schéma/base PG 17 neuve, extrait en boîte noire (`m_installerAutonome`), met à jour ou reconstruit un moteur `M_` complet (`m_noyau`, `m_cycles`, `m_shell`, `ObjectManager`, `DataManager`). |
| **F8** | **`dev-fab-moteur-finance`** *(cible V2/V3)* | `CHUB.DEV.MOTEUR_F.*` | Extrait/installe l’unique **Pivot Autonome Financement (`:3440`, `f_moteur/`, Option 3A)** sur son schéma dédié `"Financement"` (`31` tables `F_*`, `8` vues `F_EXT_0_*`/`F_VIEW_integrity`), rattaché à la Jambe 1 et **détaché de la Jambe 2** (`jambe2Detachee: true`, `prefixeJambe2: null`, `MODULES_EXCLUS_JAMBE2_FINANCEMENT`). |
| **F9** | **`dev-fab-socle-n0-n1`** | `CHUB.DEV.SOCLE.*` | Assemble et paramètre les briques fondatrices N0–N1 (`users`/auth/TOTP 2FA, `administration`, `object-management`, `core` projets/tâches) pour régénérer un socle nu DSI complet. |

:::detail Clés Pivots `PF-*` (section)
`m_installerAutonome` (`PF-J2M-0302`) ; `ObjectManager` (`PF-J2M-0002`) ; `DataManager` (`PF-J2M-0056`) ; `users` (`PF-J2N-0695`) ; `administration` (`PF-J2N-0687`) ; `core` (`PF-J2N-0690`) — Onglet(s) : `04e_J2_Moteur2_Prg_Ops`, `04c_J2_MW_N2_Exp_Forge`.
:::

## Bloc 4 — Préparation UI, CI/Docs & Bootstrap Intégral *(Priorité V2–V3)*

| # | Module Fabrique N2 | Demandes `CHUB.DEV.*` | Paramètres clés & Artefacts générés |
| --- | --- | --- | --- |
| **F10** | **`dev-fab-coquille-ui`** | `CHUB.DEV.UI.*` | *(Spécifiée côté back dès V0.1, codée en phase UI)* : génère Coquille `Cadre 0`, cadres de famille `Cadre 1`, relais Zone Tampon (`*.relais.ts` / `*.store.ts`), pages N3 et poses de directives `[rjs2iam]` conformes Frontière #1. |
| **F11** | **`dev-fab-ci-docs`** | `CHUB.DEV.CI_DOCS.*` | Génère/étend les scripts de portes CI (`controle-*.mjs`, `controle:2iam`), les manifestes SHA-256 de gel, les sources Markdown/SVG et la compilation PDF/XLSX dans `docs/Documentation_Officielle/`. |
| **F12** | **`dev-fab-bootstrap`** | `CHUB.DEV.BOOTSTRAP.*` | **Orchestrateur de Reconstruction Totale (« Clone Forecast »)** : lit un `plateforme-blueprint.json` complet et pilote les Fabriques `F1` à `F11` dans l’ordre topologique exact pour reconstruire une plateforme Forecast complète de A à Z. |

:::detail Clés Pivots `PF-*` (section)
`PF-IF0-0001..PF-IF0-0135` (01a_IFACE_Cadre0) ; `PF-IF1-0001..PF-IF1-0051` (01b_IFACE_Cadre1_MPV_2IAM) ; `PF-IFS-0001..PF-IFS-1410` (01c_IFACE_Socle_Front) ; `PF-J2N-0001..PF-J2N-1006` (04c_J2_MW_N2_Exp_Forge) — Onglet(s) : `01a_IFACE_Cadre0`, `01b_IFACE_Cadre1_MPV_2IAM`, `01c_IFACE_Socle_Front`.
:::
