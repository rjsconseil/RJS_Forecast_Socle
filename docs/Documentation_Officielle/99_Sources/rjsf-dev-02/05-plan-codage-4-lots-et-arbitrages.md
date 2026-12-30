---
titre: Plan de codage en 4 lots et points d’arbitrage
chapeau: Découpage incrémental prêt à exécuter dès validation, permettant de livrer 75 % de l’Interface V1 sans aucune modification Back supplémentaire avant d’ajouter la Console CHUB.
---
## Stratégie de réalisation incrémentale (4 lots indépendants)

Chaque lot se termine par un passage complet à 100 % vert de toutes les portes CI (`controle:chub`, `controle:textes`, `controle:calculs-js`, `controle:gel-jambe1`, `lint`, `ng test`, `npm run build`), de la synchronisation `dev-fab-2iam-ids` (`0 → 1`) et de la certification `dev-val-coherence-ids` (`0 orphelin`).

| Lot | Périmètre livré | Prérequis Back | Valeur immédiate à l’écran |
| :--- | :--- | :--- | :--- |
| **Lot UI-1 · Cadre MPV & `<rjs-id2iam-pill>`** | Activation des 5 modules `.astra-rail` sur `ForgeCadrePage`, bouton `+ Nouveau`, bannière synchro/VCI, ponts chiffrés `.astra-bridges`, badges onglets + composant Visualiseur d’ID découpé. | **Aucun** *(100 % données déjà dans `ForgeStore`)* | Interface immédiatement au niveau visuel MPV + lisibilité humaine de tous les IDs. |
| **Lot UI-2 · Usine IDs 2IAM & Journal P95** | Rehaussement complet de `/forge/manuel` (compteurs PG 17 N3/N2, table filtrable + statut + tiroir Générer ID, Dry-Run & MAJ Code `FMI`, panneau d’audit `VCI`) + `/forge/journal-2iam` (KPIs P95 SQL + tiroir `stepsJson`). | **Aucun** *(100 % demandes `CHUB.DEV.IDS.*`, `MAJ_IDS.*`, `2IAM.LOGS.*` déjà en place)* | Toutes les fonctionnalités 2IAM / FMI / VCI deviennent 100 % actionnables à la souris et par IA. |
| **Lot UI-3 · Transverses N2 + Enrichissement Écrans 1 & 2** | Création de `/forge/transverses` (Communes vs Plateforme + matrice d’usage), jauge Budget Perf dans le rail droit de `/forge/creer`, tiroir d’ajout rapide d’une Ligne N2 dans `/forge`. | **Aucun** *(demandes `TRANSVERSES.LISTER` et `LIGNES.*` déjà en place)* | Gouvernance performance N2 visible en direct avant chaque création. |
| **Lot UI-4 · Console Paramètres CHUB & Ligne #5 (`FCH`)** | Création de la Ligne de Service N2 #5 `dev-fab-chub` (`N2FCH382..412`, 3 demandes `CHUB.DEV.CHUB.PARAMETRES.*`), puis écran `/forge/chub` (Multi-Instances + Table 4 colonnes Amont / Aval / Nom / Valeur). | Ajout additif Ligne #5 `dev-fab-chub` *(0 impact Jambe 1)* | Transparence totale Amont → CHUB → Aval & pilotage Multi-Instances depuis Forge. |

:::detail Clés Pivots `PF-*` (section)
`dev-fab-2iam-ids` (`PF-J2N-0023`) ; `dev-val-coherence-ids` (`PF-J2N-0068`) ; `ForgeCadrePage` (`PF-J2A-0077`) ; `ForgeStore` (`PF-J2A-0150`) ; `dev-fab-chub` (`PF-J2N-0044`) — Onglet(s) : `04c_J2_MW_N2_Exp_Forge`, `04b_J2_Apps_N3_Exp_Forge`.
:::

## Continuité garantie des identifiants `2IAM` à l’issue des 4 lots

- **Espace `N3` (`EXP_2iam_seq_n3`)** : passe de `39` IDs actuels (`0..38`, dernier `382`) à **`70` IDs** (`0..69`, dernier `692`) en continuité stricte, sans toucher à un seul ID existant.
- **Espace `N2` (`EXP_2iam_seq_n2`)** : passe de `38` IDs actuels (`0..37`, dernier `372`) à **`42` IDs** (`0..41`, dernier `412`) avec les 4 IDs de la Ligne de Service #5 `dev-fab-chub` (`N2FCH382END` à `N2FCH412ANDBACK_APPLIQUER_PARAMS_CHUB`).
- **Zéro impact Jambe 1** : aucun fichier scellé touché (`1 381` empreintes SHA-256 intactes).

:::detail Clés Pivots `PF-*` (section)
`EXP_2iam_seq_n3` (`PF-J2N-0136`) ; `EXP_2iam_seq_n2` (`PF-J2N-0135`) ; `dev-fab-chub` (`PF-J2N-0044`) — Onglet(s) : `04c_J2_MW_N2_Exp_Forge`.
:::

## 3 points d’arbitrage rapides avant lancement du codage

1. **Ordre des lots** : valider l’ordre **UI-1 → UI-2 → UI-3 → UI-4** (livrant les 3 premiers lots 100 % Front sur le Back déjà prêt, puis la Console CHUB en Lot UI-4), ou remonter le **Lot UI-4 (Console Paramètres CHUB)** en priorité #2 juste après le Cadre MPV ?
2. **Bouton `Réinitialiser séquences N3/N2 à 0` à l’écran (`/forge/manuel`)** : confirmer qu’il est bien affiché en mode développement derrière une confirmation explicite (`N3FRG542ANDACT_REINIT_SEQ_DEV`) ?
3. **Édition de `plateforme-topologie.json` depuis `/forge/chub`** : confirmer que la V1 autorise la simulation Dry-Run + écriture contrôlée sur `topologie.mode`, `multiInstancesActif`, `nbInstances` et `cellules[]`, tandis que les variables d’environnement (`SOCLE_*`) restent en lecture seule (avec masquage `***` des secrets) ?

:::detail Clés Pivots `PF-*` (section)
`PF-CHF-0001..PF-CHF-0037` (02a_CHUB_Facade_Topo) ; `PF-J2A-0001..PF-J2A-0907` (04b_J2_Apps_N3_Exp_Forge) — Onglet(s) : `02a_CHUB_Facade_Topo`, `04b_J2_Apps_N3_Exp_Forge`.
:::
