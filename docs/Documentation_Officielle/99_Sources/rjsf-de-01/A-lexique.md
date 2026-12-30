---
titre: Lexique de la Plateforme nue et de la Jambe 2
chapeau: Les termes structurants de la Plateforme nue RJS Forecast, du socle filtré 8 N0–N2 sur le Moteur #2, des Pivots Autonomes (:3430 2IAM & :3440 Financement Option 3A) et de la suite de maintenance, reliés aux chapitres qui les détaillent.
---
| Terme | Définition | Ch. |
|---|---|---:|
| **Détachement `F_` (Option 3A)** | Isolement hermétique du Pivot Autonome Financement (`"Financement"`, `:3440`, `31` tables `F_*`, `externalViewDeps = 0`), rattaché à la Jambe 1 et détaché de la Jambe 2 (`jambe2Detachee: true`, `prefixeJambe2: null`, suppression de l’ancien préfixe `j2::`). | 1, 2 |
| **Auto-suivi (`self-hosting`)** | Capacité de `Pilotage_Programme_Core` à suivre ses propres bugs, lacunes et évolutions par le même guichet que tous les autres outils. | 3, 4 |
| **Cadre 0 / 1 / 2** | Architecture d’interface en poupées russes : coquille `/forecast` (0), bibliothèque réutilisable `suite-cadre` (1), spécialisation souveraine par app N3 (2). | 7 |
| **CHUB (Central HUB)** | Goulet d’étranglement unique (`demande`, `flux`, `telecharger`) qui authentifie sur le SSO unique, route vers `M_ #1` ou `M_ #2` et ferme toute route directe en `404`. | 1, 2 |
| **Clé de déduplication** | Identifiant déterministe porté par `RJSF-OPS-EVENT` empêchant la création de tickets en double lors de relances répétées d’un outil, d’une CI ou d’une IA. | 4 |
| **Deuxième jambe (`DE`)** | Suite complète de maintenance et d’exploitation (`M_ #2` + `N0`–`N2` greffés + `6` `ops-*` N2 + `4` familles N3) livrée d’usine dans toute Plateforme nue. | 1, 8 |
| **Étanchéité par jambe** | Règle absolue interdisant toute application bi-jambe : chaque application tourne exclusivement sur le moteur de sa jambe (`M_ #1` pour la DSI ; `M_ #2` pour la suite de maintenance). | 1, 2, 5 |
| **Familles de maintenance (0–3)** | Classement canonique des 4 domaines livrés sur la Jambe 2 : `Pilotage_Programme`, `Maintenance`, `MCO` et `Supervision_Et_Monitoring` (10 produits N3). | 5 |
| **Frontière #1** | Règle hermétique interdisant à tout `@Component` Angular d’appeler le réseau ; seul son relais en Zone Tampon (`*.relais.ts`) parle à `ChubClient`. | 1, 7 |
| **Game Day** | Exercice réel de simulation de panne sur un runbook `I-01..I-12`, chronométré et générateur de preuve terrain. | 5, 8 |
| **Socle filtré `N0`–`N2` (Jambe 2)** | Sous-ensemble filtré de `8` modules `N0`–`N2` (`filtrerModulesJambe2`, excluant `financement`, `budget`, `patrimoine`) monté sur le Moteur `#2` (`"Program"` `98` tables + `"Operations"` `37` tables), sans rien altérer sur la Jambe 1. | 2, 6 |
| **Groupe N3 (`M_app_groups`)** | Déclaration hors module autorisant des applications N3 d’une même jambe (ex. `grp_suite_exploitation`) à coopérer sans verrouiller le code interne de chaque app. | 6 |
| **Livraison nue (Plateforme nue DSI)** | Forme produit destinée aux DSI : Jambe 1 livrée vierge d’applications métier N3 (`M_ #1` + `11` `N0`–`N2` + Pivot Financement `:3440`), Pivot `2IAM` `:3430`, et Jambe 2 complète prête dès J1. | 1, 5, 8 |
| **Middleware N2 (double socle)** | Sur la Jambe 2, combinaison des 7 middlewares N2 historiques déjà greffés et des 6 middlewares `ops-*` (technique, transverse, 4 métier sans lien croisé : règle `P6`). | 6 |
| **Moteur `#1` / `#2`** | Deux instances identiques du Moteur du site `M_` `3.0.0` (`public` pour la Jambe 1 ; `"Program"` + `"Operations"` pour la Jambe 2), reliées par projection SSO sans secrets. | 1, 2 |
| **Porte 8/8** | Grille de huit critères bloquants (`PRG_promotion_checks`) requis avant qu’un document de `Documentation_Exploitation` puisse être promu officiel. | 3, 8 |
| **`RJSF-OPS-EVENT v1.0`** | Enveloppe de sortie JSON Schema 2020-12 commune à tous les outils, crons, CI, opérateurs humains et agents IA pour dialoguer avec `Pilotage_Programme_Core`. | 4 |
| **Signature N3** | Identifiant (`M_app_signatures`) transmis par un produit N3 lors d’un appel N2 pour résoudre son profil de comportement dans `M_app_module_params`. | 1, 6 |

:::detail Clés Pivots `PF-*` (section)
`ChubClient` (`PF-CHC-0068`) ; `SOCLE_N0_N2_JAMBE2` (`PF-J2S-0014`) ; `M_app_groups` (`PF-J2M-0632`) ; `PRG_promotion_checks` (`PF-J2M-0725`) ; `M_app_signatures` (`PF-J2M-0634`) ; `M_app_module_params` (`PF-J2M-0633`) — Onglet(s) : `02c_CHUB_Catalogue_Client`, `04d_J2_m_shell`, `04e_J2_Moteur2_Prg_Ops`.
:::
