# Pilier 01 · Technologie `2IAM` (Interface IA Machine)

Ce répertoire (`docs/Documentation_Officielle/01_Methodes_et_Technologies/2_2IAM/`) est la **destination officielle cible `v1.0`** de la technologie autonome **`2IAM`** et de sa spécialisation **`2IAM Forecast`**, lors de la promotion validée par Roosevelt JEAN-SIMON à l’ouverture de la **V3**.

Afin de préserver la règle **Zéro Doublon PDF** dans `docs/Documentation_Officielle/`, les documents vivants actuels sont maintenus dans leurs emplacements canoniques ci-dessous :

## 1. Corpus de référence livré (`v0.3` / `v0.4` · aligné `0 %` d’écart sur `2m_moteur/ v2.0.0`, Lots 1–7B & Pivot Autonome `:3430`)

Situé dans `docs/Documentation_Officielle/04_Forecast_Exploitation_v0.1/1_Technologie_2IAM/` :

| Référence | Document | Rôle |
| :--- | :--- | :--- |
| **`RJSF-J2-2M-01`** | `1_Architecture_Moteur_2M/RJSF-J2-2M-01_Moteur-2IAM_Architecture-et-Pistons_v0.3.pdf` | Architecture du Moteur autonome `2M_` (`v2.0.0`, `73` fichiers, `10` organes `2M1–2M10`, SSOT `"2IAM"` `31` tables, `18` pistons SQL, `8` familles JS) |
| **`RJSF-J2-2M-02`** | `2_Specifications_2IAM/RJSF-J2-2M-02_2IAM_Modele-Donnees-Contrats-et-Exceptions_v0.3.pdf` | Modèle de données SSOT `"2IAM"` (`19` Partie I + `12` Partie II, `0` doublon `"Operations"`), grammaire `0..N` tombstone (`2` projets actifs : `forecast-bpm` `115` `Σ = 6 670` + `forecast-forge` `94` `Σ = 4 465` = `209` séquences), `19` types, `28` contrats et Codage par Exception |
| **`RJSF-J2-2M-03`** | `2_Specifications_2IAM/RJSF-J2-2M-03_2IAM_Protocole-Deux-Versants-et-Preuve-ISO_v0.3.pdf` | Protocole Deux Versants (`2M8` / `2M9`), exécution hot path `O(1)` (`1,79 ms` méd. / `2,93 ms` P95), parcours à la volée, preuve `100 % ISO`, retrait définitif Bassine & Modes, gouvernance 3 crans & anti-boucle `422` |
| **`RJSF-J2-2M-04`** | `2_Specifications_2IAM/RJSF-J2-2M-04_2IAM_Integration-Forecast-CHUB-et-Forge_v0.3.pdf` | Intégration Forecast Anneau 1 pur (Forge `69` séquences + BPM `105` séquences sur `27` vues, `0` ID long), `13` demandes `CHUB.2IAM.*` dont **`8/13` portées hors-jambe par le Pivot Autonome `:3430`** (`5/13` sur Jambe 2 `:3420`), `2` relais `2m_shell`, Bi-CHUB live **`4/4`** (`:3410`, `:3420`, `:3430`, `:3440`) et greffe BPM (`Lot 7B`) livrée |
| **`SKILL-2IAM`** | `2_Specifications_2IAM/SKILL-2IAM-FORECAST.md` | Guide opérateur IA externe (Anneau 4, `v2.0.0`, hors `2m_moteur/`, routage Pivot Autonome `:3430` & `2` projets live Forge + BPM) |
| **`Pivot :3430`** | `scripts/serveur-2iam.mjs` & `shared/moteurs-autonomes/adaptateur-2iam.mjs` | Service HTTP autonome hors-jambe (`rjs-moteur-autonome-v1`, route `/api/moteurs/2iam`, `8/13` demandes `CHUB.2IAM.*`, agnostique de Jambe 1 et Jambe 2 · cf. `98_Travail/Moteurs_Autonomes/ETUDE-FAISABILITE_Alignement-Moteur-Financement-sur-Pivot-Autonome.md`) |

## 2. Spécifications de travail & classeurs de pilotage (`v0.2` · `98_Travail/2IAM/`)

Situés dans `docs/Documentation_Officielle/98_Travail/2IAM/` :

- **`2IAM-01_Interface-IA-Machine_Specification-Generale_v0.2.pdf`** : spécification générale agnostique (zéro dépendance produit hôte) ;
- **`2IAM-FC-01_2IAM-Forecast_Implementation-Plateforme-et-Forge_v0.2.pdf`** : spécialisation Forecast, Pivot Autonome `:3430`, pilote Forge & greffe BPM ;
- **`2IAM-FC-02_Registre-et-Documentation-IDs-Code-Forge_v0.2.pdf`** : registre certifié des `94` IDs (`seqCode 1..94`, `Σ(seq) = 4 465`, `EP_FID_*` & `"2IAM"`) ;
- **`01_REGLES-NOMMAGE-IDS-2IAM-FRONT-BACK.xlsx`**, **`02_CARTOGRAPHIE-IDS-2IAM-FORGE-FORECAST.xlsx`** (`94` IDs, `Σ = 4 465`) & **`03_CARTOGRAPHIE-IDS-2IAM-BPM-MON-PROJET-DE-VIE.xlsx`** (`115` IDs BPM, `Σ = 6 670`, `18` écrans, `43` contrats CHUB exacts) : classeurs de règles et cartographie complète multi-projets (`2` projets actifs, `209` séquences actives dans `"2IAM"`).

## 2 bis. Terrain métier Jambe 1 greffé & Manuel BPM (`98_Travail/BPM_Mon_Projet_de_Vie/`)

- **`RJSF-BPM-01_Mon-Projet-de-Vie_Manuel-Complet-et-Protocole-2IAM_v1.0.pdf`** *(sources `v1.1`)* : manuel complet Utilisateur, Métier & Protocole `2IAM` de Mon projet de vie (BPM) ;
- **`00_INDEX_BPM_ET_LIENS_3D.md`** & **`MANUEL-BPM-IA-FIRST-3D.md`** : portail 3D et manuel Markdown indexé (**`124` sections** dans `"2IAM"."2M_DOC_sections_ia"`) ;
- **`Plateforme_Forecast/03_Jambe_1/02a_Application_N3_BPM_Mon_Projet_de_Vie.md`** : inventaire `1 394` objets `PF-J1A-*` et table de réconciliation `115` séquences `PF-J1A-* ↔ id2IAM / numSeq ↔ CHUB`.

## 3. Conditions de promotion officielle `v1.0` dans ce dossier

La promotion de `2IAM-01` et `2IAM-FC-01` vers `01_Methodes_et_Technologies/2_2IAM/` en version officielle **`v1.0`** interviendra après :
1. Clôture de la recette `0 %` d’écart (`Lot 7A` — validé), greffe Anneau 1 complète sur BPM `mon-projet-de-vie` (`Lot 7B` — `18` écrans, `27` vues, `105` attributs, `115` séquences, `43` contrats CHUB / `91` demandes, **`124` sections 3D**, prouvé en banc éphémère automatisé sous `protocole.iso_strict = true` ; `protocole.iso_strict` reste à `false` par défaut dans la base locale `rjs_forecast` jusqu’à la campagne live de certification ISO) et validation du Pivot Autonome `:3430` (`Option B`, `/healthz 4/4`) ;
2. Validation explicite de promotion par Roosevelt JEAN-SIMON et mise à jour de `00_CARTOGRAPHIE-DOCUMENTATION-OFFICIELLE.xlsx`.
