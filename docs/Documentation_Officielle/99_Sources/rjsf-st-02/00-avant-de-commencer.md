---
titre: Avant de commencer
chapeau: Pourquoi avancer par petits paliers verrouillés (2.1.1 → 2.1.2 → 2.1.3) est la condition absolue pour arriver en V3 avec un code propre, sans dette et sans régression.
---
## La règle d’or de la bascule

Passer d’une plateforme V2.0 déjà riche (**1 115 fichiers**, **12 659 clés pivots** au 29 décembre 2026 — enrichie depuis le 30 décembre de `2m_moteur/` `73` fichiers, `shared/moteurs-autonomes/` `4` fichiers et `f_moteur/` `67` fichiers Option 3A) à une V3 normalisée de bout en bout est un exercice de chirurgie. La règle directrice est donc non négociable :

- **Minimum de paliers nécessaires** pour garder du rythme — ce plan propose **7 paliers (`2.1` à `2.7`)** au lieu de 9, ce qui laisse **`2.8` et `2.9` en réserve de sécurité** ;
- **Mais priorité absolue à l’intégrité du code** : on préfère toujours **ajouter une étape propre** (ou consommer `2.8`/`2.9`) plutôt que de risquer de pourrir le code en modifiant trop de surfaces à la fois.

Ce découpage respecte strictement le partage **V2 vs V3** :
- **Fin de V2** : **Forge Forecast** opérationnelle, **validée en ayant codé 100 % de la structure de tous les outils d’exploitation**, avec leurs **premières versions basiques** (fonctionnalités essentielles et interfaces V1 basiques) — en s’appuyant sur les moteurs autonomes déjà livrés en V2.0 (`2IAM :3430` + `Financement :3440` Option 3A).
- **V3** : **montée à pleine maturité de tous les outils** (au niveau de maturité de la plateforme elle-même) et **généralisation du pilotage par le moteur `2IAM` v2.0.0** (déjà codé et live sur `:3430`) à 100 % des outils matures.

:::detail Référentiel des Clés Pivots `PF-*` (Cartographie Plateforme)
Ce plan de bascule s’appuie sur `RJSF-DA-00 · RJSF-DA-02 · RJSF-DEV-01` et orchestre la montée progressive des onglets `01b_IFACE_Cadre1_MPV_2IAM`, `02a_CHUB_Facade_Topo`, `04b_J2_Apps_N3_Exp_Forge`, `04c_J2_MW_N2_Exp_Forge`, `04e_J2_Moteur2_Prg_Ops` et `05_Gouvernance_CI_Liv`.
:::
