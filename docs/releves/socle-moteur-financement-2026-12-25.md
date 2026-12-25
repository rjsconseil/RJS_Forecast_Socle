# Relevés — le moteur de Financement seul (25 décembre 2026)

Mode socle. Le moteur `F_` (`f_moteur/`) et le module Financement actuel calculent les mêmes choses sur les mêmes données, tirées au
hasard, dans des bases d'essai jetables. Rien dans Forecast n'emploie encore ce moteur.

## Lignes comparées

Chaque lecture du module actuel est comparée à celle du moteur : colonnes, types, ordre et valeurs, pour trois profils et trois
dates, enveloppes personnelles et enveloppes de groupe. Les données couvrent les cas rares : montants absents, dates absentes,
enveloppes arrêtées, plusieurs sources, dépenses répétées, dépassements et demandes dans tous leurs états.

| Jeu | Mouvements par profil | Façon de nourrir le moteur | Lignes comparées | Écarts |
|---|---|---|---|---|
| 1 | 2 500 | Tables de l'hôte branchées | 8 147 | 0 |
| 2 | 2 500 | Tables de l'hôte branchées | 7 984 | 0 |
| 3 | 2 500 | Tables de l'hôte branchées | 7 767 | 0 |
| 4 | 2 500 | Tables de l'hôte branchées | 7 808 | 0 |
| 5 | 2 500 | Lignes versées au moteur | 7 939 | 0 |
| 6 | 2 500 | Lignes versées au moteur | 8 022 | 0 |
| 7 | 20 000 | Tables de l'hôte branchées | 42 043 | 0 |

## Lignes, valeurs et EXPLAIN ANALYZE

Jeu 7, un profil de 150 enveloppes et 20 000 mouvements. À gauche le module actuel, à droite le moteur : nombre de lignes,
empreinte des valeurs, durée, blocs lus.

```
FUNC_FN_enveloppes     111 l. 7727cb04  323.7 ms   4115 blocs  |  F_EXT_4_envelopes    111 l. 7727cb04   67.5 ms   4370 blocs
FUNC_FN_ventilations  1733 l. 226a943f  565.8 ms   8152 blocs  |  F_EXT_5_items       1733 l. 226a943f  138.2 ms   8702 blocs
FUNC_FN_sources        263 l. 7630fe74   53.7 ms   2024 blocs  |  F_EXT_4_sources      263 l. 7630fe74   59.1 ms   4317 blocs
FUNC_FN_abandon         62 l. 54e95dbd  310.4 ms   4134 blocs  |  F_EXT_5_abandonment   62 l. 54e95dbd   65.8 ms   4377 blocs
FUNC_FN_reglements    1920 l. e422b7ab  630.9 ms  46514 blocs  |  F_EXT_5_settlements 1920 l. e422b7ab  123.6 ms   8674 blocs
```

Sur ce volume, quatre calculs sur cinq vont environ cinq fois plus vite. Sur les petits jeux branchés sur les tables de l'hôte, ils
prennent entre un tiers et trois quarts du temps d'avant. Les sources, le calcul le plus court, prennent le même temps ou quelques
millisecondes de plus.

## Résultats gardés

Les cinq lectures ensemble, pour le même profil.

| Situation | Durée |
|---|---|
| Rien n'est gardé : tout se calcule | 482 ms |
| Rien n'a changé : tout est relu | 22 ms |
| Un autre profil a écrit | 22 ms, rien ne se recalcule |
| Ce profil a écrit, ou un réglage a changé | 414 à 464 ms, puis relu |
| La formule du plafond a changé | 362 ms, seules les sources n'en dépendent pas et sont relues |

## Installation

| Geste | Résultat |
|---|---|
| Installer dans un schéma vide | 0,2 s |
| Installer une seconde fois la même version | Rien n'est récrit |
| Installer une version suivante | Les lignes restent, les tables prennent les colonnes et les obligations nouvelles |
| Retirer le moteur | Le schéma disparaît, sans trace chez l'hôte |
| Copier `f_moteur/` hors du dépôt et l'installer là | Il sert avec PostgreSQL pour seul besoin |

Ces gestes sont des essais du dépôt : `api/test/f-moteur-*.test.mjs`.
