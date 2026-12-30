---
titre: Registre complet des IDs présents dans le code
chapeau: Inventaire exhaustif des 94 identifiants 2IAM certifiés par VCI dans Forge Forecast V1 — 1re colonne = valeur exacte de l’ID, 2e colonne = Seq (1..94, Σ(seq) = 4 465) pontée dans "2IAM"."2M_seq_mapping".
---

## Synthèse et convention des chemins sources

Ce registre est généré automatiquement depuis `api/data/2iam/ids/registre-global.ids-2iam.json` et certifié par `dev-val-coherence-ids` sur **16 fichiers sources** (**94 IDs** au total : **52 `N3`** en continu `0..51` / `01..512`, **42 `N2`** en continu `0..41` / `01..412`, **35 Front**, **59 Back**, **13 `END`**, **81 `AND`**, **94/94** synchronisés en JSON `1`, **0 orphelin**). Le pont SSOT dans **`"2IAM"."2M_seq_mapping"`** (verrouillé dans `api/data/2iam/2iam-mapping.lock.json`, sentinelle `0`) porte les séquences non recyclables `seqCode` **`1..94`** pour un checksum exact **`Σ(seq) = 4 465`** (`PF-J2M-0001..PF-J2M-1999`).

| Famille de fichiers | Répertoire racine dans le dépôt | Contenu |
| :--- | :--- | :--- |
| Vues Angular Front | `web/src/app/forge/` | Templates HTML Anneau 1 pur portant `attribut="..."` et `rjs2iam="<seqCode>"` (vues + cadre) |
| Routeur N3 `forge` | `api/src/modules/forge/` | Demandes `CHUB.DEV.*` (`demandes.mjs`, `index.mjs`) |
| Bassin N2 Exploitation | `api/src/modules/exploitation/<module>/` | **5 Lignes** (`FAP`, `FCH`, `FID`, `FLG`, `FMI`) & **4 Transverses** (`GEN`, `IAM`, `INT`, `VCI`) |

## Identifiants Front-Office Angular — Espace `N3FRG` (35 IDs)

Séquence continue `N3` (table `"Operations"."EP_FID_seq_n3"`). En **Anneau 1 pur**, les vues Angular portent uniquement la séquence courte `rjs2iam="<seqCode>"` (résolue via `"2IAM"."2M_seq_mapping"` et `2iam-mapping.lock.json`) couplée à `attribut="<ATTRIBUT>"` pour les éléments interactifs (`AND`), tandis que les 5 écrans autonomes se terminent par **`END`**.

| ID 2IAM (valeur exacte) | Seq | Attribut | Catégorie & Cible | Fichier & Ligne |
| :--- | :---: | :--- | :--- | :--- |
| `N3FRG01END` | 1 | — | ecran (`/forge`) | `forge-catalogue.page.ts` (L.13) |
| `N3FRG11END` | 2 | — | ecran (`/forge/creer`) | `forge-formulaire.page.ts` (L.22) |
| `N3FRG21END` | 3 | — | ecran (`/forge/manuel`) | `forge-manuel.page.ts` (L.7) |
| `N3FRG31END` | 4 | — | ecran (`/forge/journal-2iam`) | `forge-logs.page.ts` (L.9) |
| `N3FRG41ANDNAV_NOUVELLE_APP` | 5 | `NAV_NOUVELLE_APP` | navigation → `N3FRG11END` | `forge-catalogue.page.ts` (L.26) |
| `N3FRG51ANDNAV_MODIFIER_APP` | 6 | `NAV_MODIFIER_APP` | navigation → `N3FRG11END` | `forge-catalogue.page.ts` (L.130) |
| `N3FRG61ANDACT_RAFRAICHIR` | 7 | `ACT_RAFRAICHIR` | action → `N2FAP01ANDBACK_VUE_GLOBALE` | `forge-catalogue.page.ts` (L.52) |
| `N3FRG71ANDACT_VERIFIER_CONFORMITE` | 8 | `ACT_VERIFIER_CONFORMITE` | action → `N2FLG172ANDBACK_VERIFIER_CONFORMITE` | `forge-catalogue.page.ts` (L.38) |
| `N3FRG81ANDCHAMP_CODE_N3` | 9 | `CHAMP_CODE_N3` | champ → `N3FRG11END` | `forge-formulaire.page.ts` (L.49) |
| `N3FRG91ANDCHAMP_NOM_N3` | 10 | `CHAMP_NOM_N3` | champ → `N3FRG11END` | `forge-formulaire.page.ts` (L.64) |
| `N3FRG102ANDCHAMP_DESC_N3` | 11 | `CHAMP_DESC_N3` | champ → `N3FRG11END` | `forge-formulaire.page.ts` (L.95) |
| `N3FRG112ANDCHAMP_JAMBE_N3` | 12 | `CHAMP_JAMBE_N3` | champ → `N3FRG11END` | `forge-formulaire.page.ts` (L.77) |
| `N3FRG122ANDNAV_AJOUTER_LIGNE` | 13 | `NAV_AJOUTER_LIGNE` | navigation → `N3FRG11END` | `forge-formulaire.page.ts` (L.119) |
| `N3FRG132ANDCHAMP_TRANSVERSES_N2` | 14 | `CHAMP_TRANSVERSES_N2` | champ → `N3FRG11END` | `forge-formulaire.page.ts` (L.154) |
| `N3FRG142ANDNAV_RETOUR_LISTE` | 15 | `NAV_RETOUR_LISTE` | navigation → `N3FRG01END` | `forge-formulaire.page.ts` (L.33) |
| `N3FRG152ANDACT_SIMULER_APP` | 16 | `ACT_SIMULER_APP` | action → `N2FAP31ANDBACK_SIMULER_APP` | `forge-formulaire.page.ts` (L.193) |
| `N3FRG162ANDACT_CREER_APP` | 17 | `ACT_CREER_APP` | action → `N2FAP41ANDBACK_CREER_APP` | `forge-formulaire.page.ts` (L.208) |
| `N3FRG172ANDACT_MODIFIER_APP` | 18 | `ACT_MODIFIER_APP` | action → `N2FAP51ANDBACK_MODIFIER_APP` | `forge-formulaire.page.ts` (L.222) |
| `N3FRG182ANDACT_RECHERCHER_LOGS` | 19 | `ACT_RECHERCHER_LOGS` | action → `N2FAP71ANDBACK_LIRE_LOGS_2IAM` | `forge-logs.page.ts` (L.34) |
| `N3FRG192ANDACT_SYNCHRO_IDS_JSON` | 20 | `ACT_SYNCHRO_IDS_JSON` | action → `N2FID102ANDBACK_SYNCHRO_IDS_JSON` | `forge-manuel.page.ts` (L.23) |
| `N3FRG202ANDZONE_INSPECTEUR_2IAM` | 21 | `ZONE_INSPECTEUR_2IAM` | zone → `N3FRG01END` | `forge-cadre.page.ts` (L.87) |
| `N3FRG212ANDZONE_RESULTAT_SIMUL` | 22 | `ZONE_RESULTAT_SIMUL` | zone → `N3FRG11END` | `forge-formulaire.page.ts` (L.238) |
| `N3FRG222ANDZONE_STATUT_CONF` | 23 | `ZONE_STATUT_CONF` | zone → `N3FRG01END` | `forge-catalogue.page.ts` (L.66) |
| `N3FRG232ANDACT_MAJ_CODE_IDS` | 24 | `ACT_MAJ_CODE_IDS` | action → `N2FMI212ANDBACK_APPLIQUER_MAJ_CODE_IDS` | `forge-manuel.page.ts` (L.36) |
| `N3FRG242ANDACT_VERIFIER_COHERENCE_IDS` | 25 | `ACT_VERIFIER_COHERENCE_IDS` | action → `N2FMI222ANDBACK_AUDITER_COHERENCE_IDS` | `forge-manuel.page.ts` (L.49) |
| `N3FRG392END` | 40 | — | ecran (`/forge/chub`) | `forge-chub.page.ts` (L.28) |
| `N3FRG402ANDNAV_ONGLET_CHUB` | 41 | `NAV_ONGLET_CHUB` | navigation → `N3FRG392END` | `forge-cadre.page.ts` (L.73) |
| `N3FRG412ANDCHAMP_CHUB_MODE` | 42 | `CHAMP_CHUB_MODE` | champ → `N3FRG392END` | `forge-chub.page.ts` (L.58) |
| `N3FRG422ANDCHAMP_CHUB_MULTI_ACTIF` | 43 | `CHAMP_CHUB_MULTI_ACTIF` | champ → `N3FRG392END` | `forge-chub.page.ts` (L.102) |
| `N3FRG432ANDCHAMP_CHUB_NB_INSTANCES` | 44 | `CHAMP_CHUB_NB_INSTANCES` | champ → `N3FRG392END` | `forge-chub.page.ts` (L.124) |
| `N3FRG442ANDCHAMP_CHUB_FILTRE` | 45 | `CHAMP_CHUB_FILTRE` | champ → `N3FRG392END` | `forge-chub.page.ts` (L.387) |
| `N3FRG452ANDACT_CHUB_SIMULER` | 46 | `ACT_CHUB_SIMULER` | action → `N2FCH402ANDBACK_SIMULER_PARAMS_CHUB` | `forge-chub.page.ts` (L.251) |
| `N3FRG462ANDACT_CHUB_APPLIQUER` | 47 | `ACT_CHUB_APPLIQUER` | action → `N2FCH412ANDBACK_APPLIQUER_PARAMS_CHUB` | `forge-chub.page.ts` (L.266) |
| `N3FRG472ANDZONE_TABLE_CHUB` | 48 | `ZONE_TABLE_CHUB` | zone → `N3FRG392END` | `forge-chub.page.ts` (L.363) |
| `N3FRG482ANDZONE_RESULTAT_CHUB` | 49 | `ZONE_RESULTAT_CHUB` | zone → `N3FRG392END` | `forge-chub.page.ts` (L.294) |

:::detail Clés Pivots `PF-*` (section)
`PF-IF1-0001..PF-IF1-0051` (`01b_IFACE_Cadre1_MPV_2IAM`) ; `PF-J2A-0001..PF-J2A-0907` (`04b_J2_Apps_N3_Exp_Forge`) — Onglet(s) : `01b_IFACE_Cadre1_MPV_2IAM`, `04b_J2_Apps_N3_Exp_Forge`.
:::

## Identifiants Back-Office N3 `forge` — Espace `N3FRG` (17 IDs)

Suite continue du compteur unique `EP_FID_seq_n3` pour l’application N3 `forge` (`api/src/modules/forge/index.mjs`, `PF-J2A-0028`), déléguant exclusivement à ses **5 Lignes de Service N2** (`FAP`, `FCH`, `FID`, `FLG`, `FMI`).

| ID 2IAM (valeur exacte) | Seq | Attribut | Demande CHUB | Fichier & Ligne |
| :--- | :---: | :--- | :--- | :--- |
| `N3FRG252END` | 26 | — | Application serveur N3 Forge Forecast | `index.mjs` (L.16) |
| `N3FRG262ANDROUTE_VUE` | 27 | `ROUTE_VUE` | `CHUB.DEV.VUE.LIRE` | `index.mjs` (L.17) |
| `N3FRG272ANDROUTE_APPS_SIMULER` | 28 | `ROUTE_APPS_SIMULER` | `CHUB.DEV.APPS.SIMULER` | `index.mjs` (L.18) |
| `N3FRG282ANDROUTE_APPS_CREER` | 29 | `ROUTE_APPS_CREER` | `CHUB.DEV.APPS.CREER` | `index.mjs` (L.19) |
| `N3FRG292ANDROUTE_APPS_MODIFIER` | 30 | `ROUTE_APPS_MODIFIER` | `CHUB.DEV.APPS.MODIFIER` | `index.mjs` (L.20) |
| `N3FRG302ANDROUTE_CONFORMITE` | 31 | `ROUTE_CONFORMITE` | `CHUB.DEV.CONFORMITE.VERIFIER` | `index.mjs` (L.21) |
| `N3FRG312ANDROUTE_IDS_GENERER` | 32 | `ROUTE_IDS_GENERER` | `CHUB.DEV.IDS.GENERER` | `index.mjs` (L.22) |
| `N3FRG322ANDROUTE_IDS_SYNCHRO` | 33 | `ROUTE_IDS_SYNCHRO` | `CHUB.DEV.IDS.SYNCHRONISER_JSON` | `index.mjs` (L.23) |
| `N3FRG332ANDROUTE_IDS_LISTER` | 34 | `ROUTE_IDS_LISTER` | `CHUB.DEV.IDS.LISTER` | `index.mjs` (L.24) |
| `N3FRG342ANDROUTE_IDS_STATUT` | 35 | `ROUTE_IDS_STATUT` | `CHUB.DEV.IDS.STATUT` | `index.mjs` (L.25) |
| `N3FRG352ANDROUTE_MAJ_IDS_REINIT` | 36 | `ROUTE_MAJ_IDS_REINIT` | `CHUB.DEV.MAJ_IDS.REINITIALISER_SEQUENCES` | `index.mjs` (L.26) |
| `N3FRG362ANDROUTE_MAJ_IDS_SIMULER` | 37 | `ROUTE_MAJ_IDS_SIMULER` | `CHUB.DEV.MAJ_IDS.SIMULER` | `index.mjs` (L.27) |
| `N3FRG372ANDROUTE_MAJ_IDS_APPLIQUER` | 38 | `ROUTE_MAJ_IDS_APPLIQUER` | `CHUB.DEV.MAJ_IDS.APPLIQUER` | `index.mjs` (L.28) |
| `N3FRG382ANDROUTE_MAJ_IDS_COHERENCE` | 39 | `ROUTE_MAJ_IDS_COHERENCE` | `CHUB.DEV.MAJ_IDS.VERIFIER_COHERENCE` | `index.mjs` (L.29) |
| `N3FRG492ANDROUTE_CHUB_LIRE` | 50 | `ROUTE_CHUB_LIRE` | `CHUB.DEV.CHUB.PARAMETRES.LIRE` | `index.mjs` (L.30) |
| `N3FRG502ANDROUTE_CHUB_SIMULER` | 51 | `ROUTE_CHUB_SIMULER` | `CHUB.DEV.CHUB.PARAMETRES.SIMULER` | `index.mjs` (L.31) |
| `N3FRG512ANDROUTE_CHUB_APPLIQUER` | 52 | `ROUTE_CHUB_APPLIQUER` | `CHUB.DEV.CHUB.PARAMETRES.APPLIQUER` | `index.mjs` (L.32) |

:::detail Clés Pivots `PF-*` (section)
`forge` (`PF-J2A-0028`) ; `EP_FID_seq_n3` (`PF-J2N-0136`) ; `api/src/modules/forge/index.mjs` (`PF-J2A-0002`) — Onglet(s) : `04b_J2_Apps_N3_Exp_Forge`, `04c_J2_MW_N2_Exp_Forge`.
:::

## Identifiants Back-Office Bassin N2 — Espace `N2` continu (42 IDs)

Compteur unique continu de `0` (`01`) à `41` (`412`) dans `"Operations"."EP_FID_seq_n2"` : **aucun retour à 0** lors du passage d’un trigramme à un autre (`FAP` → `FID` → `FLG` → `FMI` → `GEN` → `IAM` → `INT` → `VCI` → `FCH` — **5 Lignes N2** + **4 Transverses**).

| ID 2IAM (valeur exacte) | Seq | Attribut | Module N2 & Rôle | Fichier & Ligne |
| :--- | :---: | :--- | :--- | :--- |
| `N2FAP01ANDBACK_VUE_GLOBALE` | 53 | `BACK_VUE_GLOBALE` | `dev-fab-applications` · `CHUB.DEV.VUE.LIRE` | `index.mjs` (L.8) |
| `N2FAP11ANDBACK_LISTER_APPS` | 54 | `BACK_LISTER_APPS` | `dev-fab-applications` · `CHUB.DEV.APPS.LISTER` | `index.mjs` (L.9) |
| `N2FAP21ANDBACK_DETAIL_APP` | 55 | `BACK_DETAIL_APP` | `dev-fab-applications` · `CHUB.DEV.APPS.DETAIL` | `index.mjs` (L.10) |
| `N2FAP31ANDBACK_SIMULER_APP` | 56 | `BACK_SIMULER_APP` | `dev-fab-applications` · `CHUB.DEV.APPS.SIMULER` | `index.mjs` (L.11) |
| `N2FAP41ANDBACK_CREER_APP` | 57 | `BACK_CREER_APP` | `dev-fab-applications` · `CHUB.DEV.APPS.CREER` | `index.mjs` (L.12) |
| `N2FAP51ANDBACK_MODIFIER_APP` | 58 | `BACK_MODIFIER_APP` | `dev-fab-applications` · `CHUB.DEV.APPS.MODIFIER` | `index.mjs` (L.13) |
| `N2FAP61ANDBACK_LIRE_MANUEL_2IAM` | 59 | `BACK_LIRE_MANUEL_2IAM` | `dev-fab-applications` · `CHUB.DEV.MANUEL_2IAM.LIRE` | `index.mjs` (L.14) |
| `N2FAP71ANDBACK_LIRE_LOGS_2IAM` | 60 | `BACK_LIRE_LOGS_2IAM` | `dev-fab-applications` · `CHUB.DEV.LOGS_2IAM.LIRE` | `index.mjs` (L.15) |
| `N2FID81END` | 61 | — | `dev-fab-2iam-ids` (module) | `index.mjs` (L.33) |
| `N2FID91ANDBACK_GENERER_ID_2IAM` | 62 | `BACK_GENERER_ID_2IAM` | `dev-fab-2iam-ids` · `CHUB.DEV.IDS.GENERER` | `index.mjs` (L.34) |
| `N2FID102ANDBACK_SYNCHRO_IDS_JSON` | 63 | `BACK_SYNCHRO_IDS_JSON` | `dev-fab-2iam-ids` · `CHUB.DEV.IDS.SYNCHRONISER_JSON` | `index.mjs` (L.35) |
| `N2FID112ANDBACK_LISTER_IDS_2IAM` | 64 | `BACK_LISTER_IDS_2IAM` | `dev-fab-2iam-ids` · `CHUB.DEV.IDS.LISTER` | `index.mjs` (L.36) |
| `N2FID122ANDBACK_CHANGER_STATUT_ID` | 65 | `BACK_CHANGER_STATUT_ID` | `dev-fab-2iam-ids` · `CHUB.DEV.IDS.STATUT` | `index.mjs` (L.37) |
| `N2FID132ANDBACK_CATALOGUER_FORGE` | 66 | `BACK_CATALOGUER_FORGE` | `dev-fab-2iam-ids` · `CHUB.DEV.IDS.CATALOGUER_FORGE` | `index.mjs` (L.38) |
| `N2FLG142ANDBACK_LISTER_TRANSVERSES` | 67 | `BACK_LISTER_TRANSVERSES` | `dev-fab-lignes-n2` · `CHUB.DEV.TRANSVERSES.LISTER` | `index.mjs` (L.9) |
| `N2FLG152ANDBACK_SIMULER_LIGNE` | 68 | `BACK_SIMULER_LIGNE` | `dev-fab-lignes-n2` · `CHUB.DEV.LIGNES.SIMULER` | `index.mjs` (L.10) |
| `N2FLG162ANDBACK_APPLIQUER_LIGNE` | 69 | `BACK_APPLIQUER_LIGNE` | `dev-fab-lignes-n2` · `CHUB.DEV.LIGNES.APPLIQUER` | `index.mjs` (L.11) |
| `N2FLG172ANDBACK_VERIFIER_CONFORMITE` | 70 | `BACK_VERIFIER_CONFORMITE` | `dev-fab-lignes-n2` · `CHUB.DEV.CONFORMITE.VERIFIER` | `index.mjs` (L.12) |
| `N2FMI182END` | 71 | — | `dev-fab-maj-code-ids` (module) | `index.mjs` (L.23) |
| `N2FMI192ANDBACK_REINIT_SEQUENCES_IDS` | 72 | `BACK_REINIT_SEQUENCES_IDS` | `dev-fab-maj-code-ids` · `CHUB.DEV.MAJ_IDS.REINITIALISER_SEQUENCES` | `index.mjs` (L.24) |
| `N2FMI202ANDBACK_SIMULER_MAJ_CODE_IDS` | 73 | `BACK_SIMULER_MAJ_CODE_IDS` | `dev-fab-maj-code-ids` · `CHUB.DEV.MAJ_IDS.SIMULER` | `index.mjs` (L.25) |
| `N2FMI212ANDBACK_APPLIQUER_MAJ_CODE_IDS` | 74 | `BACK_APPLIQUER_MAJ_CODE_IDS` | `dev-fab-maj-code-ids` · `CHUB.DEV.MAJ_IDS.APPLIQUER` | `index.mjs` (L.26) |
| `N2FMI222ANDBACK_AUDITER_COHERENCE_IDS` | 75 | `BACK_AUDITER_COHERENCE_IDS` | `dev-fab-maj-code-ids` · `CHUB.DEV.MAJ_IDS.VERIFIER_COHERENCE` | `index.mjs` (L.27) |
| `N2GEN232END` | 76 | — | `dev-generateur` (module) | `index.mjs` (L.24) |
| `N2GEN242ANDBACK_SIMULER_PLAN` | 77 | `BACK_SIMULER_PLAN` | `dev-generateur` (service) | `index.mjs` (L.25) |
| `N2GEN252ANDBACK_APPLIQUER_PLAN` | 78 | `BACK_APPLIQUER_PLAN` | `dev-generateur` (service) | `index.mjs` (L.26) |
| `N2IAM262END` | 79 | — | `ops-2iam` (module) | `index.mjs` (L.36) |
| `N2IAM272ANDBACK_LIRE_MANUEL_RAM` | 80 | `BACK_LIRE_MANUEL_RAM` | `ops-2iam` · `CHUB.2IAM.MANUEL.LIRE` | `index.mjs` (L.37) |
| `N2IAM282ANDBACK_LIRE_POOL_IDS_RAM` | 81 | `BACK_LIRE_POOL_IDS_RAM` | `ops-2iam` · `CHUB.2IAM.IDS.POOL.LIRE` | `index.mjs` (L.38) |
| `N2IAM292ANDBACK_TRACER_ACTION` | 82 | `BACK_TRACER_ACTION` | `ops-2iam` (service) | `index.mjs` (L.39) |
| `N2IAM302ANDBACK_LIRE_LOGS_SQL` | 83 | `BACK_LIRE_LOGS_SQL` | `ops-2iam` · `CHUB.2IAM.LOGS.LIRE` | `index.mjs` (L.40) |
| `N2INT312END` | 84 | — | `dev-introspection` (module) | `index.mjs` (L.20) |
| `N2INT322ANDBACK_INVENTAIRE_RAM` | 85 | `BACK_INVENTAIRE_RAM` | `dev-introspection` (service) | `index.mjs` (L.21) |
| `N2INT332ANDBACK_AUDIT_LIVING_MIRROR` | 86 | `BACK_AUDIT_LIVING_MIRROR` | `dev-introspection` (service) | `index.mjs` (L.22) |
| `N2VCI342END` | 87 | — | `dev-val-coherence-ids` (module) | `index.mjs` (L.20) |
| `N2VCI352ANDBACK_VERIFIER_COHERENCE_IDS` | 88 | `BACK_VERIFIER_COHERENCE_IDS` | `dev-val-coherence-ids` (service) | `index.mjs` (L.21) |
| `N2VCI362ANDBACK_SCANNER_IDS_CODE` | 89 | `BACK_SCANNER_IDS_CODE` | `dev-val-coherence-ids` (service) | `index.mjs` (L.22) |
| `N2VCI372ANDBACK_VERIFIER_SEQUENCES_ESPACE` | 90 | `BACK_VERIFIER_SEQUENCES_ESPACE` | `dev-val-coherence-ids` (service) | `index.mjs` (L.23) |
| `N2FCH382END` | 91 | — | `dev-fab-chub` (module) | `index.mjs` (L.25) |
| `N2FCH392ANDBACK_LIRE_PARAMS_CHUB` | 92 | `BACK_LIRE_PARAMS_CHUB` | `dev-fab-chub` · `CHUB.DEV.CHUB.PARAMETRES.LIRE` | `index.mjs` (L.26) |
| `N2FCH402ANDBACK_SIMULER_PARAMS_CHUB` | 93 | `BACK_SIMULER_PARAMS_CHUB` | `dev-fab-chub` · `CHUB.DEV.CHUB.PARAMETRES.SIMULER` | `index.mjs` (L.27) |
| `N2FCH412ANDBACK_APPLIQUER_PARAMS_CHUB` | 94 | `BACK_APPLIQUER_PARAMS_CHUB` | `dev-fab-chub` · `CHUB.DEV.CHUB.PARAMETRES.APPLIQUER` | `index.mjs` (L.28) |

:::detail Clés Pivots `PF-*` (section)
`PF-J2N-0001..PF-J2N-1006` (`04c_J2_MW_N2_Exp_Forge`) — Onglet(s) : `04c_J2_MW_N2_Exp_Forge`.
:::

## État des séquences PG 17 (`EP_FID_seq_n3`/`n2`) et du SSOT `"2IAM"."2M_seq_mapping"`

Côté fabrication (`"Operations"`), chaque table de séquence possède **uniquement `user_id` comme clé primaire** (zéro colonne `trigramme`) : la séquence dépend exclusivement de `espaceNommage` (`N2` ou `N3`). Côté protocole (`"2IAM"`), la table d’indirection **`"2IAM"."2M_seq_mapping"`** consolide les deux espaces en une suite dense non recyclable `seqCode` (`0` = `SENTINELLE_0`, **`1..94`** actifs, `prochain_seq = 95`, **`Σ(seq) = 4 465`**) projetée dans `api/data/2iam/2iam-mapping.lock.json`.

| Table de séquence PG 17 | Espace (seule clé) | Trigrammes servis | Total IDs | Dernier n° | Dernier code | Prochain code |
| :--- | :--- | :--- | ---: | ---: | :--- | :--- |
| `EP_FID_seq_n2` | `N2` | FAP, FCH, FID, FLG, FMI, GEN, IAM, INT, VCI | 42 | `41` | `412` | `422` |
| `EP_FID_seq_n3` | `N3` | FRG | 52 | `51` | `512` | `522` |

:::detail Clés Pivots `PF-*` (section)
`EP_FID_seq_n2` (`PF-J2N-0135`) ; `EP_FID_seq_n3` (`PF-J2N-0136`) ; `"2IAM"."2M_seq_mapping"` (`PF-J2M-0001..PF-J2M-1999`) — Onglet(s) : `04c_J2_MW_N2_Exp_Forge`, `04e_J2_Moteur2_Prg_Ops`.
:::

