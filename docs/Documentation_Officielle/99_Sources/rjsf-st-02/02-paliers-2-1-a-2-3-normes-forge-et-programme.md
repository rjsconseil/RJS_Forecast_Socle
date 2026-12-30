---
titre: Paliers 2.1 à 2.3 — Normes, Forge Forecast V1 et Bootstrap Programme
courant: Paliers 2.1 à 2.3
chapeau: Les trois premiers paliers posent la loi (2.1), livrent l’usine de fabrication complète (2.2), puis lancent le premier bootstrap réel sur Pilotage Programme (2.3).
image: d’abord la règle, puis l’usine, puis le premier outil maître produit par l’usine
---
## Palier `2.1` — Arbitrage des normes, registre `PF-*` et table de mapping

**Objectif** : transformer ta revue du classeur `.xlsx` en lois exécutables et geler définitivement les clés pivots avant toute génération massive.

| Sous-étape | Nom & Contenu exact | Critère de validation |
| :--- | :--- | :--- |
| **`2.1.1`** | **Revue `.xlsx` & Registre persistant `PF-*`** — Intégration de tes arbitrages colonnes vertes ; persistance dans la table SSOT PG 17 **`"2IAM"."2M_pivots_registre"`** (stabilité à vie des clés, zéro fichier JSON parallèle) | `0` décalage de clé lors d’une régénération complète |
| **`2.1.2`** | **Ratification Norme `RJSF-ST-01` & Vocabulaire GIAM** — Validation officielle des noms d’objets, des préfixes de contexte 1–2 lettres, des constantes à hauteur (`G_`/`MOD_`/`L_`) et des noms technologiques GIAM | Dictionnaire de mots-clés ratifié et versionné |
| **`2.1.3`** | **Garde-fou CI, SSOT `"2IAM"` & Pivot Autonome `rjs-moteur-autonome-v1` (Acquis)** — SSOT PG 17 unique **`"2IAM"`** (`31` tables `2m_moteur/ v2.0.0`, `18` pistons DAG, `0` doublon `"Operations"`) + **Moteurs Autonomes livrés** : **`2IAM :3430`** (`8/13` `CHUB.2IAM.*`, `209` IDs actifs sur `2` projets : `forecast-forge` `94` `Σ = 4 465` + `forecast-bpm` `115` `Σ = 6 670`, `23` écrans, `124` sections 3D) et **Financement Option 3A `:3440`** (hermétique `0` dép. `pg_depend`, détaché J2, `6` `CHUB.MOTEUR_FINANCEMENT.*`) | `topologie:verifier` + `/healthz 4/4` · `31` tables `"2IAM"`, `209` IDs (`2` projets) · `0` anomalie |

## Palier `2.2` — Forge Forecast V1 complète (Point de Contrôle Ultime)

**Objectif** : achever la première version complète de **Forge Forecast** (back + 5 vues d’interface) afin qu’elle soit prête à générer 100 % de la structure de tous les outils d’exploitation.

| Sous-étape | Nom & Contenu exact | Critère de validation |
| :--- | :--- | :--- |
| **`2.2.1`** | **Interface V1 complète des 5 vues de Forge** — Finalisation des vues Atelier N3, Bassin N2, Registre 2IAM, Console CHUB (`/forge/chub`) et Vue Santé/Mapping sur Cadre 1 MPV | Parcours complet cliquable sur `localhost:4300/forge` |
| **`2.2.2`** | **Générateur par mots-clés & règles N3/N2 strictes** — Implémentation dans `dev-generateur` de la grammaire `Forecast → Objets → Variables 1–2 l.` et de la règle « 1 ligne de service = 1 N2 » | Génération d’un module témoin 100 % conforme CI |
| **`2.2.3`** | **Pré-structuration `2IAM` Anneau 1 & Recette Forge** — Forge injecte automatiquement les attributs `2IAM` Anneau 1 pur (`attribut="..."`, `rjs2iam="<seqCode>"`) et renseigne le SSOT **`"2IAM"`** (`2M_seq_mapping`, `2M_mapping_pivots`, `2M_elements_detail`, lockfiles SHA-256) · Recette E2E complète | VCI `0` orphelin · Forge (`94` IDs `Σ = 4 465`) + BPM (`115` IDs `Σ = 6 670`) = **`209` IDs** |

## Palier `2.3` — Bootstrap Famille 0 (`programme`) et Pool N2 #1 par la Forge

**Objectif** : première preuve réelle sur l’outil maître **Pilotage Programme**, généré en standard par la Forge en V1 basique.

| Sous-étape | Nom & Contenu exact | Critère de validation |
| :--- | :--- | :--- |
| **`2.3.1`** | **Génération 100 % structure `programme` & Pool #1** — Re-structuration par Forge Forecast de l’application N3 `programme` et de ses lignes N2 / transverses (`ops-etats-outils`, `ops-gouvernance`, `ops-savoir`) | Structure 100 % générée par Forge · 0 règle contournée |
| **`2.3.2`** | **Fonctionnalités V1 basiques & Pivot `EP_OUT_tool_states`** — Branchement propre des opérations essentielles (projets, tickets, jalons, vue 360° des états outils) + pré-structures `2IAM` | Tests PG 17 & contrats CHUB `100 %` verts |
| **`2.3.3`** | **Interface V1 basique MPV & Synchro Mapping** — Écrans V1 basiques de `/programme` sur Cadre 1 MPV + mise à jour `PF-* ↔ ID 2IAM` | E2E vert · portail prêt à accueillir les Familles 1 à 3 |

:::detail Clés Pivots `PF-*` (section)
`PF-J2A-0001..PF-J2A-0541` (`04b_J2_Apps_N3_Exp_Forge`) ; `PF-J2N-0001..PF-J2N-0677` (`04c_J2_MW_N2_Exp_Forge`) ; `PF-IF1-0001..PF-IF1-0051` (`01b_IFACE_Cadre1_MPV_2IAM`).
:::
