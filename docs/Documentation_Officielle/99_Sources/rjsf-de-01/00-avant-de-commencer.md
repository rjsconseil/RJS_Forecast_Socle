---
titre: Avant de commencer
chapeau: Pourquoi RJS Forecast se positionne désormais comme une « Plateforme nue » destinée aux DSI, comment ses deux jambes étanches s’articulent autour de l’unique Moteur de Financement F_, et comment lire ce dossier maître v0.6.
---
## Une « Plateforme nue » sur deux jambes pour les DSI

Jusqu’ici, la documentation officielle de RJS Forecast — réunie dans `docs/Documentation_Officielle/02_Architecture/1_Socle_et_Moteurs/` — décrivait la **première jambe** du produit : un socle capable de propulser des applications souveraines sur deux moteurs autonomes et hermétiques (`RJSF-MR-01` et `RJSF-MR-02`), assemblés selon `RJSF-DA-01` et développés selon `RJSF-MD-01`.

Pour une **Direction des Systèmes d’Information (DSI)** qui cherche une plateforme applicative souveraine à installer au cœur de son système d’information, le besoin est tout autre que de recevoir des applications personnelles pré-emballées. Une DSI attend une **« Plateforme nue »** immédiatement exploitable en production :

1. **Une Jambe 1 livrée nue (châssis applicatif vierge)** : le Moteur du site `M_ #1` (`public`), les **11 modules `N0`–`N2` standards** et l’accès natif au Moteur de Financement unique `F_`, **sans aucune application N3 métier embarquée**, afin que la DSI y construise directement ses propres applications N3.
2. **Une Jambe 2 livrée complète (suite d’exploitation et Forge)** : un second Moteur du site `M_ #2` (`"Program"` `98` t. + `"Operations"` `37` t. `EP_*` = `135` t., `154` routines), doté de **`8` modules `N0`–`N2` filtrés** (`filtrerModulesJambe2()`, sans `financement`/`budget`/`patrimoine` — **Financement détaché en Pivot Autonome `:3440`**), des **`14` middlewares N2 livrés** (`6 ops-*` + `8 dev-*`) et des **`3` applications N3 livrées** (`programme`, `exp`, `forge`), complétés par le **Pivot Autonome `2IAM` (`:3430`, schéma `"2IAM"`)**.

Ce document, **`RJSF-DE-01`** (*Document d’Exploitation* en miroir direct de `RJSF-DA-01`), formalise cette **architecture bi-jambe de la plateforme nue**.

| Référence | Titre | Périmètre exact |
|---|---|---|
| `RJSF-MR-01` | Moteur du site, Manuel de référence | Cœur SQL `M_` (`M1`–`M9`), tables `REG_`/`SY_`, transmission `M_EXT_` et `m_shell` (v1.1 officielle). |
| `RJSF-MR-02` | Moteur de Financement, Manuel de référence | Schéma unique `"Financement"`, organes `F1`–`F10`, code `f_` et relais N2 (v1.1 officielle). |
| `RJSF-DA-01` | Plateforme Forecast, Dossier d’architecture | Socle technique des six strates `S1`–`S6`, couches `N0`–`N3`, `CHUB` et habitacle (v1.1 officielle). |
| `RJSF-MD-01` | Développement et paramétrage, Guide pratique | Usine N3 (`app:creer`), ajout CHUB/SQL, RJSF TM, portes CI et release (v1.1 officielle). |
| **`RJSF-DE-01`** | **Plateforme Forecast — Plateforme nue & Suite d’Exploitation** | **Architecture de la livraison nue pour DSI** : deux jambes étanches, greffe des `N0`–`N2` historiques sur `M_ #2`, branchement symétrique sur l’unique `F_`, 4 familles de maintenance N3, double socle N2, protocole `RJSF-OPS-EVENT` et interfaces réutilisables (**v0.6**). |

## Règle absolue d’étanchéité par jambe

Ce dossier pose une règle structurante sans exception : **aucune application de la plateforme ne tourne sur deux jambes.**

- Toute application métier N3 développée par la DSI sur la **Jambe 1** s’exécute exclusivement sur le **Moteur `#1`** (`public`), avec accès direct à ses modules `N0`–`N2` et à l’unique Moteur de Financement `F_`.
- Toute application de la suite de maintenance sur la **Jambe 2** (les **4 familles** : `Pilotage_Programme`, `Maintenance`, `MCO`, `Supervision_Et_Monitoring`) s’exécute exclusivement sur le **Moteur `#2`** (`"Program"` + `"Operations"`), en disposant **localement** de tous les modules `N0`–`N2` historiques greffés (projets, tâches, cycles, calendrier, navigation, budget, patrimoine, espaces autonomes), de l’accès **symétrique** à l’unique Moteur de Financement `F_` et des `6` middlewares `ops-*` N2.

Les applications métier historiques de la Jambe 1 (évoquées de façon volontairement succincte au chapitre 1 et au chapitre 5) ont permis de valider industriellement le socle, mais **ne font pas partie de la livraison nue destinée aux DSI**.

## Outils d’exploitation vs procédures d’exploitation

Une frontière nette délimite les deux corpus de l’atelier `docs/Documentation_Exploitation/` :

- **Les procédures d’exploitation** (`RJSF-ME-00..03`, `RJSF-PE-01..02` et `OUT-PRG/MNT/MCO/SUP` dans `03_Operationnel/`) expliquent **comment** installer, sauvegarder, diagnostiquer, sonder et dimensionner une instance Forecast.
- **Les outils d’exploitation** — sujet exclusif de ce dossier maître — sont les **applications logicielles exécutables** embarquées dans la livraison nue (Angular + CHUB + Moteur `M_ #2` + `F_` unique + PostgreSQL 17) qui instrumentent, exécutent et tracent ces activités au quotidien.

## Ce qu’apporte le jalon v0.6 (27 décembre 2026)

Par rapport à la v0.5 initiale, cette version **v0.6** acte une avancée structurelle déjà **codée, branchée et prouvée sur PostgreSQL 17** (`api/test/jambe2-n2-historiques.test.mjs`, 14 portes CI vertes) :

1. **Socle N0–N2 filtré sur la Jambe 2 (`8` modules)** : `filtrerModulesJambe2()` exclut `financement`, `budget` et `patrimoine` (`MODULES_EXCLUS_JAMBE2_FINANCEMENT`) ; les `8` modules socle non financiers tournent sur `M_ #2`.
2. **Détachement complet Financement & 2 Pivots Autonomes hors-jambe (V2.0 Bi-CHUB 4/4)** : `detacherHoteSecondaireFinancement()` (`npm run base:detacher-financement-jambe2`) supprime le préfixe `j2::` et isole `"Financement"` sur le **Pivot Autonome `:3440`** (rattaché à Jambe 1, `0` dép. SQL externe), aux côtés du **Pivot Autonome `2IAM` (`:3430`, schéma `"2IAM"`)**.
3. **Recentrage intégral du dossier sur la « Plateforme nue » DSI** : deux jambes autonomes et étanches, 0 application bi-jambe et 4 familles de maintenance N3 prêtes à consommer tous les N2 greffés dès le démarrage des développements V1.

## Signes, couleurs et passages de transition

Ce dossier reprend exactement la charte visuelle de la Documentation Officielle :

| Couleur | Famille | Exemple |
|---|---|---|
| Bleu | Pièce du Moteur du site (`M_` / `m_`, Moteur #1 ou #2) | `M_tables`, `M_app_groups`, `m_shell` |
| Vert d’eau | Pièce de l’unique Moteur de Financement (`F_` / `f_`) | `F_EXT_4_envelopes`, `F_EXT_0_links` |
| Ambre | Table de programme ou d’idempotence (`REG_` / `SY_`) | `REG_parameters`, `SY_creation_requests` |
| Gris | Modules `N0`–`N3`, tables `PRG_`/`EP_`, demandes `CHUB`, composants | `PRG_projects`, `EP_TCK_tickets`, `ops-etats-outils` |

Les renvois de la forme {{MR-01 § 14}} ou {{DA-01 § 4}} pointent vers les documents officiels et sont contrôlés automatiquement à la compilation. Les encadrés hachurés **« État du branchement »** isolent les seuls points encore en transition Pré-V1 → V1 (recensés en Annexe C).

:::image
Dans la métaphore automobile née dans {{MR-01 § 2}}, la **Plateforme nue** livrée à une DSI est un châssis industriel complet à double motorisation : à gauche, un premier bloc `M_ #1` et toute sa transmission `N0`–`N2` prêts à recevoir la carrosserie métier sur mesure de la DSI ; au centre, un unique bloc financier `F_` accouplé symétriquement aux deux trains ; à droite, un second bloc `M_ #2` équipé de tout l’atelier de diagnostic, de maintenance, de MCO et de supervision déjà monté d’usine.
:::

:::retenir
La « Plateforme nue » RJS Forecast livre aux DSI un ensemble immédiatement opérationnel : une Jambe 1 vierge prête à bâtir leurs applications N3, un unique Moteur de Financement `F_` partagé symétriquement, et une Jambe 2 de maintenance complète disposant déjà en local de tous les modules `N0`–`N2` historiques.
:::

:::detail Référentiel des Clés Pivots `PF-*` (Cartographie Plateforme)
Ce document dépend de **RJSF-DA-00 · RJSF-DA-02** et se réconcilie par Clé Pivot `PF-*` avec le classeur `00_PILOTAGE-REVUE-PLATEFORME-FORECAST.xlsx` (`98_Travail/Plateforme_Forecast/`). Plages principales couvertes : `PF-IF1-0001..PF-IF1-0055` (01b_IFACE_Cadre1_MPV_2IAM) ; `PF-CHS-0001..PF-CHS-0070` (02b_CHUB_Serveur_Auth) ; `PF-J2A-0001..PF-J2A-0908` (04b_J2_Apps_N3_Exp_Forge) ; `PF-J2N-0001..PF-J2N-1055` (04c_J2_MW_N2_Exp_Forge) ; `PF-J2S-0001..PF-J2S-1093` (04d_J2_m_shell) ; `PF-J2M-0001..PF-J2M-1978` (04e_J2_Moteur2_Prg_Ops).
:::
