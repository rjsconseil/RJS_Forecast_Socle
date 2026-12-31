---
titre: Les 5 chantiers d’arbitrage issus du classeur Excel et les garde-fous CI
courant: Arbitrages Excel & Garde-fous
chapeau: Les points concrets déjà mis en lumière par les colonnes vertes du classeur 00_PILOTAGE-REVUE-PLATEFORME-FORECAST.xlsx à trancher au palier 2.1.
image: une grille de cinq décisions nettes à verrouiller avant de lancer la génération massive
---
## Les 5 chantiers concrets repérés dans le code V2.0

L’audit automatisé des **12 659 Clés Pivots** dans `00_PILOTAGE-REVUE-PLATEFORME-FORECAST.xlsx` fait déjà ressortir **cinq familles d’incohérences** que ta revue va permettre de trancher une fois pour toutes :

| # | Chantier repéré (colonnes vertes `.xlsx`) | Exemple constaté en V2.0 | Décision attendue au palier `2.1` |
| :---: | :--- | :--- | :--- |
| **1** | **Mixte EN/FR dans `m_*.mjs`** | *Tranché & appliqué au Moteur* : `m_rechargerDepuis` est devenu `m_reloadFrom` | **Anglais dans tout le Moteur du site** (`M_*` et `m_*`), décision du 30 décembre 2026 ; correspondance : `docs/socle/MOTEUR-NOMS-ANGLAIS.md`. Hors du Moteur, la règle reste à fixer |
| **2** | **Préfixes N2 Ligne vs Transverse** | `dev-fab-*` (lignes) vs `dev-introspection`, `ops-*` (les deux rôles mélangés) | Généraliser un marqueur explicite distinguant au premier coup d’œil **Ligne de Service N2** vs **Transverse N2** (`*-fab-*` vs `*-trv-*` ou équivalent) |
| **3** | **Préfixes SQL dans `forge-moteur2.sql`** | *Tranché & appliqué* : `FUNC_DEV_logs_*` / `FUNC_EXP_*_2iam` unifiés | Unifiés sous **`FUNC_EP_FID_*`** / **`FUNC_EP_IAM_*`** (sur Moteur `M_` #2) et **`2M_FUNC_*`** (noyau Moteur `2IAM`) |
| **4** | **Préfixe top-level `EP_<TRIG>_*` & `2M_*`** | *Tranché & appliqué* : `EXP_*` (3 lettres, trop proche de `M_EXT_*`) | **Préfixe 2 lettres `EP_` + trigramme N3** sur 100 % des outils d’exploitation (hors `PRG_*`) en SQL (`EP_EXP_*`, `EP_SUP_*`, `EP_MCO_*`…) et en JS minuscules (`ep_exp_*`, `ep_sup_*`…) ; **`2M_*`** / **`2M_<TRIG>_*`** pour le Moteur `2IAM` |
| **5** | **Sélecteurs Angular multi-préfixes** | `rjs-*`, `app-*`, `forge-*`, `prg-*`, `exp-*` | Unifier sous une grammaire unique `rjs-<famille>-<objet>` dérivée des mots-clés |

## Traduction immédiate en garde-fou CI bloquant

Aucune règle de nommage ne survit si elle reste sur papier. Dès que ces cinq arbitrages et la table des marqueurs de contexte (1–2 lettres) sont ratifiés au palier `2.1.2` :

1. Ils entrent dans la **documentation de technologie** (`RJSF-ST-01` v2.1 et `RJSF-MD-01`) ;
2. Ils deviennent les **tables de génération** de **Forge Forecast** (`2.2.2`) ;
3. Ils sont contrôlés automatiquement à chaque build par le garde-fou CI **`controle-noms.mjs`** étendu aux objets, aux constantes à marqueur de hauteur et aux variables structurantes de la Jambe 2 (`2.1.3`).

## Table de correspondance des Clés Pivots (`PF-*`)

| Plage / Clé Pivot | Élément d’architecture concerné par la norme de nommage | Onglet `.xlsx` |
| :--- | :--- | :--- |
| `PF-J1M-0001..PF-J1M-1625` | **Moteur 1 (`M_` · `m_*`, `REG_*`, `SY_*`)** | `03e_J1_Moteur1_public` |
| `PF-J2M-0001..PF-J2M-1999` | **Moteur 2 (`PRG_*`, `EP_<TRIG>_*`, `2M_*`, `FUNC_EP_*`)** | `04e_J2_Moteur2_Prg_Ops` |
| `PF-J2N-0001..PF-J2N-1006` | **Middlewares N2 (`dev-*`, `ops-*`, greffés)** | `04c_J2_MW_N2_Exp_Forge` |
| `PF-J2A-0001..PF-J2A-0907` | **Applications N3 (`forge`, `programme`, `exp`)** | `04b_J2_Apps_N3_Exp_Forge` |
| `PF-IFS-0001..PF-IFS-1410` | **Interface · Socle Front & Sélecteurs Angular** | `01c_IFACE_Socle_Front` |
| `PF-GOU-0001..PF-GOU-0343` | **Gouvernance CI (`controle-noms.mjs`, portes)** | `05_Gouvernance_CI_Liv` |
