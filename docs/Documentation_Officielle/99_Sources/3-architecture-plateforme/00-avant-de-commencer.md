---
titre: Avant de commencer
chapeau: Ce que couvre ce dossier d'architecture, comment il s'articule avec les manuels des deux moteurs et le guide pratique, et les repères chiffrés utilisés.
---
## Place de ce dossier dans le corpus officiel

La documentation officielle de RJS Forecast repose sur quatre documents de référence complémentaires, suivis dans Git à côté du code qu'ils décrivent :

| Référence | Titre | Périmètre exact |
|---|---|---|
| `RJSF-MR-01` | Moteur du site, Manuel de référence | Cœur SQL `M_` (`M1`–`M9`), tables `REG_`/`SY_`, transmission `M_EXT_` et `m_shell` (v1.1). |
| `RJSF-MR-02` | Moteur de Financement, Manuel de référence | Schéma `"Financement"`, organes `F1`–`F10`, code `f_` et relais N2 (v1.1). |
| **`RJSF-DA-01`** | **Plateforme Forecast, Dossier d'architecture** | **Vue d'ensemble en six strates (`S1`–`S6`), couches N0–N3, modularité, goulet CHUB, habitacle Angular et exploitation (ce document, v1.1).** |
| `RJSF-MD-01` | Développement et paramétrage, Guide pratique | Création d'une application N3 (`app:creer`), ajout CHUB/SQL, paramétrage RJSF TM, portes CI et chaîne release (v1.1). |

## Conventions et règles de lecture

Ce dossier suit les mêmes codes visuels que les deux manuels des moteurs : les pièces du Moteur du site `M_` apparaissent en bleu, celles du Moteur de Financement `F_` en vert d'eau, les tables de programme (`REG_*`, `SY_*`) en ambre, et les éléments de la plateforme (modules, routes, composants Angular, demandes CHUB) en gris.

Les renvois de la forme {{MR-01 § 14}} ou {{MR-02 § 19}} pointent directement vers le chapitre correspondant du manuel concerné et sont vérifiés automatiquement lors de la construction du PDF.

:::retenir
Tous les chiffres cités dans ce dossier — 320 demandes CHUB, 128 tables, 362 fonctions et procédures SQL, 85 pages à la carte des réglages — proviennent directement du code livré sur `main` et des contrôles automatisés de la CI.
:::

:::detail Référentiel des Clés Pivots `PF-*` (Cartographie Plateforme)
Ce document dépend de **RJSF-DA-00 · RJSF-MR-01** et se réconcilie par Clé Pivot `PF-*` avec le classeur `00_PILOTAGE-REVUE-PLATEFORME-FORECAST.xlsx` (`98_Travail/Plateforme_Forecast/`). Plages principales couvertes : `PF-IF0-0001..PF-IF0-0135` (01a_IFACE_Cadre0) ; `PF-IFS-0001..PF-IFS-1410` (01c_IFACE_Socle_Front) ; `PF-CHS-0001..PF-CHS-0070` (02b_CHUB_Serveur_Auth) ; `PF-CHC-0001..PF-CHC-0099` (02c_CHUB_Catalogue_Client) ; `PF-J1I-0001..PF-J1I-0001` (03a_J1_CHUB_Instance) ; `PF-J1A-0001..PF-J1A-2309` (03b_J1_Apps_N3_Demo) (+4 onglets dans `00_INDEX`).
:::
