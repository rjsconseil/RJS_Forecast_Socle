---
titre: Frontière exacte entre la fin de V2 et l’objectif V3
courant: Cap V2 vs V3 et validation Forge
chapeau: Ce qui clôt la V2 n’est pas la richesse fonctionnelle finale des outils, mais la preuve absolue que Forge Forecast sait produire 100 % de leur structure en standard.
image: deux paliers nets séparés par la porte de validation de Forge Forecast
---
## Le but final de la V2 : Forge Forecast et V1 basiques de tous les outils

Le périmètre de fin de version 2 est volontairement strict et réaliste afin d’éviter toute dispersion fonctionnelle avant d’avoir solidifié l’usine de fabrication :

1. **Mettre en place premièrement `Forge Forecast`** comme atelier de génération standard du code, doté de la norme de nommage validée (`RJSF-ST-01`), des règles strictes N3 / lignes N2 / transverses et des pré-structures d’adressage `2IAM` (`RJSF-ST-03`).
2. **Valider `Forge Forecast` par un bootstrap grandeur nature à 100 %** : la validation de la Forge ne reposera pas sur des tests jouets, mais sur le fait qu’elle aura **servi à coder 100 % de la structure de tous les outils d’exploitation** (Pilotage Programme + les 3 familles Maintenance, MCO, Supervision).
3. **Livrer les premières versions (V1 basiques) de tous ces outils d’exploitation et de leurs interfaces** : chaque outil dispose en fin de V2 de sa structure standard complète, de ses **fonctionnalités les plus basiques** opérationnelles de bout en bout et de son **interface V1 basique** sur le Cadre 1 MPV commun.

{{figure: capV2versV3 | Partage clair des responsabilités entre l’objectif final de la V2 et l’objectif de la V3. :: La V2 prouve l’usine (Forge) et pose la structure + V1 basiques de toute la suite ; la V3 porte chaque outil à pleine maturité et active l’exécution 2IAM.}}

## L’objectif de la V3 : maturité industrielle et exécution 2IAM

Une fois la porte de fin de V2 franchie, la **version 3** poursuit deux objectifs majeurs :

- **Amener tous les outils de la plateforme à maturité**, c’est-à-dire au **même niveau de maturité, de robustesse et de finition que la plateforme Forecast elle-même** (socle bi-moteur `M_`/`F_` et Bi-CHUB).
- **Coder le moteur d’exécution complet de `2IAM`** qui viendra piloter l’ensemble du code et des interfaces pré-structurés en V2, en s’appuyant sur la **table de mapping fonctionnelle `Clé Pivot PF-* ↔ ID 2IAM`** (`RJSF-ST-03`).
- **Consacrer le niveau « Technologie »** : tous les mécanismes transverses et internes dégagés de l’expérience de codage sont nommés officiellement, documentés dans la documentation d’architecture et portés uniformément par les objets et les variables structurantes du code.

:::retenir
**Règle d’or V2 vs V3** : en V2, on privilégie **la justesse de la structure, des règles et des standards** (Forge + 100 % structure des outils + fonctionnalités et interfaces V1 basiques). En V3, on construit la **plénitude métier et l’autonomie IA** sur ces fondations certifiées.
:::

:::detail Clés Pivots `PF-*` (section)
`PF-J2A-0001..PF-J2A-0907` (`04b_J2_Apps_N3_Exp_Forge`) ; `PF-J2N-0001..PF-J2N-1006` (`04c_J2_MW_N2_Exp_Forge`) ; `PF-IF1-0001..PF-IF1-0051` (`01b_IFACE_Cadre1_MPV_2IAM`).
:::
