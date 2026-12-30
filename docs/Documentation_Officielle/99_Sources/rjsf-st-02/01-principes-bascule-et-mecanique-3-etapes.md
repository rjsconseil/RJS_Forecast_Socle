---
titre: Principes de bascule et mécanique des trois sous-étapes (.1 / .2 / .3)
courant: Mécanique des paliers
chapeau: Comment un modèle uniforme à trois états intermédiaires par palier rend chaque avancée lisible, vérifiable et réversible.
image: un escalier de sept marches identiques, chacune gravie en trois pas courts et sûrs
---
## Vue d’ensemble de la trajectoire en 7 paliers

Au lieu de mélanger la norme de nommage, la finalisation de Forge Forecast, la génération des 10 outils et le ré-alignement du code plateforme dans un unique chantier risqué, la montée est découpée en **7 paliers chronologiques (`2.1` à `2.7`)** :

{{figure: escalierSeptPaliers | Trajectoire optimale en 7 paliers (2.1 à 2.7) avec 2 paliers de réserve (2.8–2.9) menant à la V3. :: La validation officielle de Forge Forecast est acquise à la clôture du palier 2.6, lorsque 100 % de la structure de tous les outils d’exploitation a été générée par la Forge.}}

## Anatomie invariante d’un palier : `2.x.1`, `2.x.2`, `2.x.3`

Chaque palier `2.x` porte un **objectif métier ou technique unique**, découpé en **trois sous-étapes nommées et signifiantes** :

- **`2.x.1` (Structure & Contrat)** : pose les fondations sans rupture (norme, schéma SQL, structure générée par Forge Forecast, contrats CHUB et entrées de registre). Le site continue de tourner à 100 %.
- **`2.x.2` (Noyau & Fonctionnalités V1 basiques)** : branche les lignes de service N2, les transverses `*-sync`, les fonctionnalités les plus basiques et les attributs `2IAM` dans le code généré.
- **`2.x.3` (Interface V1, Recette & Réconciliation)** : livre l’interface V1 basique sur le Cadre 1 MPV, passe tous les tests PG 17 / Angular / CI, met à jour le triptyque `Excel ↔ .md ↔ PDF` et la table de mapping `PF-* ↔ ID 2IAM`.

{{figure: mecaniqueTroisSousEtapes | Décomposition réplicable de chaque palier en trois sous-étapes nommées .1, .2 et .3. :: Chaque sous-étape constitue un point de sauvegarde propre et réversible avant de passer au cran suivant.}}

:::retenir
**Politique de réserve (`2.8` et `2.9`)** : les paliers `2.8` et `2.9` restent intentionnellement vacants. Si une découverte sur un outil ou sur le socle nécessite d’isoler une migration supplémentaire, on ouvre `2.8` proprement plutôt que de surcharger un palier existant.
:::

:::detail Clés Pivots `PF-*` (section)
`PF-GOU-0001..PF-GOU-0343` (`05_Gouvernance_CI_Liv`) ; `PF-J2A-0001..PF-J2A-0907` (`04b_J2_Apps_N3_Exp_Forge`).
:::
