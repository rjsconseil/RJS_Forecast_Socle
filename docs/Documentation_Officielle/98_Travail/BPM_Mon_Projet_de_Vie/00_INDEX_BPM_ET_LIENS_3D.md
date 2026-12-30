# Portail de Navigation 3D — Application BPM (« Mon projet de vie » · Jambe 1)

> Point d’entrée unique reliant **toute la documentation**, **toutes les Clés Pivots `PF-J1A-*`**, **tous les attributs `2IAM` (`1..115`, `Σ = 6 670`)** et **tous les contrats CHUB** de l’application **Mon projet de vie (BPM)**.

## 1. Artefacts principaux BPM (cliquables)

| Axe 3D | Artefact | Rôle | Lien |
| :---: | :--- | :--- | :--- |
| **X (Doc)** | **Manuel Officiel BPM (PDF)** | Manuel complet illustré (6 étapes, 18 écrans, règles comptables, 8 parcours, contrats CHUB, table `PF-J1A-* ↔ 2IAM`) | [RJSF-BPM-01_Mon-Projet-de-Vie_Manuel-Complet-et-Protocole-2IAM_v1.0.pdf](./RJSF-BPM-01_Mon-Projet-de-Vie_Manuel-Complet-et-Protocole-2IAM_v1.0.pdf) |
| **X (IA 3D)** | **Manuel IA-First 3D (`.md`)** | Version Markdown structurée indexée dans `"2IAM"."2M_DOC_sections_ia"` par `2M8` | [MANUEL-BPM-IA-FIRST-3D.md](./MANUEL-BPM-IA-FIRST-3D.md) |
| **Y (Pivot)** | **Inventaire BPM Clés Pivots (`.md`)** | Extraction dédiée des `1394` objets BPM avec leurs Clés Pivots exactes `PF-J1A-*` + tableau structuré `Pivot → ID 2IAM + Séq. → CHUB` | [02a_Application_N3_BPM_Mon_Projet_de_Vie.md](../Plateforme_Forecast/03_Jambe_1/02a_Application_N3_BPM_Mon_Projet_de_Vie.md) |
| **Y (Pivot)** | **Inventaire Jambe 1 N3 (`.md`)** | Inventaire complet Jambe 1 N3 (`PF-J1A-0001..2309`) | [02_Applications_N3_Jambe_1_Demo.md](../Plateforme_Forecast/03_Jambe_1/02_Applications_N3_Jambe_1_Demo.md) |
| **Y (Excel)** | **Pilotage Plateforme Forecast (`.xlsx`)** | Classeur maître 18 onglets (onglet `03b_J1_Apps_N3_Demo`) | [00_PILOTAGE-REVUE-PLATEFORME-FORECAST.xlsx](../Plateforme_Forecast/00_PILOTAGE-REVUE-PLATEFORME-FORECAST.xlsx) |
| **Y/Z (Excel)** | **Cartographie `2IAM` BPM (`.xlsx`)** | Classeur dédié `forecast-bpm` (`6` onglets dont vue structurée Pivot → ID `2IAM` + Séq. → CHUB, `115` séquences, `18` écrans, `43` contrats CHUB exacts / `91` demandes BPM, `8` parcours, `=SUM=6 670`) | [03_CARTOGRAPHIE-IDS-2IAM-BPM-MON-PROJET-DE-VIE.xlsx](../2IAM/03_CARTOGRAPHIE-IDS-2IAM-BPM-MON-PROJET-DE-VIE.xlsx) |
| **Z (RAM)** | **Manuel JSON vivant `2IAM`** | Servi en `< 1 ms` par `CHUB.2IAM.MANUEL.LIRE` (`appCode: mon-projet-de-vie`) | [mon-projet-de-vie.manuel-2iam.json](../../../../api/data/2iam/mon-projet-de-vie.manuel-2iam.json) |
| **Z (RAM)** | **Pool JSON IDs `2IAM` BPM** | Pool `115` IDs + lignes de code exactes (`CHUB.2IAM.IDS.POOL.LIRE`) | [mon-projet-de-vie.ids-2iam.json](../../../../api/data/2iam/ids/mon-projet-de-vie.ids-2iam.json) |
| **Z (Moteur)** | **Catalogue & Lockfile `2IAM` BPM** | Source d’import SSOT `"2IAM"` + lockfile déterministe SHA-256 | [bpm.catalogue-2iam.json](../../../../api/data/2iam/bpm.catalogue-2iam.json) · [2iam-mapping-bpm.lock.json](../../../../api/data/2iam/2iam-mapping-bpm.lock.json) |

## 2. Documentation métier, architecture et protocole associée

- **Docs métier BPM du dépôt** : [MON-PROJET-DE-VIE.md](../../../MON-PROJET-DE-VIE.md) · [COMPTABILITE-PROJET-DE-VIE.md](../../../COMPTABILITE-PROJET-DE-VIE.md) · [FINANCEMENT-PROJETS.md](../../../FINANCEMENT-PROJETS.md)
- **Architecture Plateforme** : [RJSF-DA-00](../../02_Architecture/RJSF-DA-00_Plateforme-Forecast-Globale_Vision-et-Architecture-Ensemble.pdf) · [RJSF-DA-01](../../02_Architecture/2_Plateforme_Forecast/RJSF-DA-01_Plateforme-Forecast_Dossier-architecture.pdf) · [RJSF-MR-01](../../02_Architecture/1_Socle_et_Moteurs/RJSF-MR-01_Moteur-du-site_Manuel-de-reference.pdf) · [RJSF-MR-02](../../02_Architecture/1_Socle_et_Moteurs/RJSF-MR-02_Moteur-de-Financement_Manuel-de-reference.pdf)
- **Protocole & Moteur `2IAM` v2.0** : [INDEX_2IAM_v0.3.md](../../01_Methodes_et_Technologies/2_2IAM/INDEX_2IAM_v0.3.md) · [RJSF-J2-2M-01](../../04_Forecast_Exploitation_v0.1/1_Technologie_2IAM/1_Architecture_Moteur_2M/RJSF-J2-2M-01_Moteur-2IAM_Architecture-et-Pistons_v0.3.pdf) · [RJSF-J2-2M-02](../../04_Forecast_Exploitation_v0.1/1_Technologie_2IAM/2_Specifications_2IAM/RJSF-J2-2M-02_2IAM_Modele-Donnees-Contrats-et-Exceptions_v0.3.pdf) · [RJSF-J2-2M-03](../../04_Forecast_Exploitation_v0.1/1_Technologie_2IAM/2_Specifications_2IAM/RJSF-J2-2M-03_2IAM_Protocole-Deux-Versants-et-Preuve-ISO_v0.3.pdf) · [RJSF-J2-2M-04](../../04_Forecast_Exploitation_v0.1/1_Technologie_2IAM/2_Specifications_2IAM/RJSF-J2-2M-04_2IAM_Integration-Forecast-CHUB-et-Forge_v0.3.pdf)
- **Règles de nommage & Cartographie globale** : [01_REGLES-NOMMAGE-IDS-2IAM-FRONT-BACK.xlsx](../2IAM/01_REGLES-NOMMAGE-IDS-2IAM-FRONT-BACK.xlsx) · [00_CARTOGRAPHIE-DOCUMENTATION-OFFICIELLE.xlsx](../../00_CARTOGRAPHIE-DOCUMENTATION-OFFICIELLE.xlsx)

## 3. Code source principal BPM (Jambe 1 · Gelé SHA-256 re-scellé)

- **Déclaration & Parcours Angular** : [mpv.application.ts](../../../../web/src/app/mon-projet-de-vie/mpv.application.ts) · [mpv-parcours.ts](../../../../web/src/app/mon-projet-de-vie/mpv-parcours.ts) · [mpv-cadre.ts](../../../../web/src/app/mon-projet-de-vie/cadre/mpv-cadre.ts)
- **Catalogue & Routes Back CHUB (91 demandes)** : [demandes.mjs](../../../../api/src/modules/mon-projet-de-vie/demandes.mjs) · [routes.mjs](../../../../api/src/modules/mon-projet-de-vie/routes.mjs)
- **Lectures & Calculs SQL BPM** : [14-projet-de-vie.sql](../../../../base-de-donnees/objets/14-projet-de-vie.sql) · [15-projets-finances.sql](../../../../base-de-donnees/objets/15-projets-finances.sql)
- **Preuve automatisée Bi-CHUB Cross-Leg** : [2iam-lot7b-bpm-greffe-bi-chub.test.mjs](../../../../api/test/2iam-lot7b-bpm-greffe-bi-chub.test.mjs)
