# Relevés — un geste, une donnée, pour BPM et Budget Famille (23 décembre 2026)

Mode socle. Comparaison entre la version 1.3.0 (`0a82c76`) et cette PR, sur des bases d'essai jetables.

## Réponses comparées

| Jeu | Réponses | Écarts |
|---|---|---|
| Budget Famille, parcours complet sur une base neuve | 6 294 | 0 |
| BPM | 1 212 | 0 |
| Budget Famille, base 1.3 reprise par la migration | 354 | 0 |
| Budget Famille, base 1.2 reprise par la migration | 354 | 0 |
| BPM sans foyer, puis avec un foyer complet dans le même compte | 587 | 0 |

Hors comparaison : le catalogue du calendrier, la liste des sections et les contrôles d'intégrité pour BPM ; le numéro de
révision et le compteur d'objets pour la dernière ligne, qui comptent les lignes du foyer.

## Données déplacées par la migration `donnees-uniques`

| Information | En 1.3 | Maintenant |
|---|---|---|
| Jour d'ancrage et démarrage | `MB_budgets.anchorDay`, `startDate` | `M_cycle_links` |
| Cycle clos | `MB_budget_closures` | `M_closures` |
| Plafond d'un poste | `MB_cost_centers.capCents` | `M_budget_caps` |
| Ce qui paie | `MQ_operations.paymentSource` | `plannedFundingSource`, `fundingSource` |

Colonnes ajoutées : `shared` sur `M_cycle_links` et `M_closures`, `note` et `authorId` sur `M_closures`.

## Fonctions : lignes, valeurs et EXPLAIN ANALYZE

À gauche la base 1.3, à droite la même base reprise. Nombre de lignes, empreinte des valeurs, durée, blocs lus.
`FUNC_MB_partage_cadre` change d'empreinte parce qu'elle rend une colonne de plus (`lien`).

```
FUNC_MB_partage_cadre          1 l. 79574e39 0.04 ms 2 blocs  |  1 l. a6c843a8 0.05 ms 3 blocs
FUNC_MB_partage_echeances      56 l. 7ec21e53 0.80 ms 33 blocs  |  56 l. 7ec21e53 0.78 ms 13 blocs
FUNC_MB_partage_cycles         60 l. 0f4d99a7 2.38 ms 18 blocs  |  60 l. 0f4d99a7 1.72 ms 15 blocs
FUNC_MB_partage_postes         20 l. 7bdde2a9 1.46 ms 18 blocs  |  20 l. 7bdde2a9 1.53 ms 35 blocs
FUNC_MB_partage_membres        12 l. 230218a9 1.82 ms 45 blocs  |  12 l. 230218a9 1.71 ms 30 blocs
FUNC_MB_partage_equilibre      6 l. f9385d89 1.92 ms 45 blocs  |  6 l. f9385d89 1.70 ms 30 blocs
FUNC_MB_partage_annees         1 l. 5a75b189 2.39 ms 18 blocs  |  1 l. 5a75b189 1.79 ms 15 blocs
FUNC_PT_partage_epargne        3 l. 49998d04 0.28 ms 5 blocs  |  3 l. 49998d04 0.29 ms 9 blocs
FUNC_PT_partage_objectifs      3 l. a8bca17d 0.09 ms 4 blocs  |  3 l. a8bca17d 0.10 ms 4 blocs
FUNC_CL_clotures               0 l. d41d8cd9 0.03 ms 0 blocs  |  0 l. d41d8cd9 0.04 ms 1 blocs
FUNC_CL_bilans                 0 l. d41d8cd9 0.45 ms 1 blocs  |  0 l. d41d8cd9 0.36 ms 1 blocs
FUNC_CL_cloture                0 l. d41d8cd9 0.64 ms 1 blocs  |  0 l. d41d8cd9 0.68 ms 1 blocs
FUNC_CL_cloture_points         0 l. d41d8cd9 0.42 ms 4 blocs  |  0 l. d41d8cd9 0.39 ms 2 blocs
1.3
  MQ_operations { n: 24, foyer: 24 }
  MB_recurrences { n: 5, foyer: 5 }
  MB_cost_centers { n: 20, foyer: 20 }
  MB_budgets { n: 7, foyer: 1 }
  M_cycle_links { n: 6 }
  M_closures { n: 0 }
  MB_budget_closures { n: 1 }
  M_budget_caps { n: 0 }
  MB_budget_closure_dues { n: 5 }
  PT_capitalizations { n: 7, foyer: 7 }
1.4
  MQ_operations { n: 24, foyer: 24 }
  MB_recurrences { n: 5, foyer: 5 }
  MB_cost_centers { n: 20, foyer: 20 }
  MB_budgets { n: 7, foyer: 1 }
  M_cycle_links { n: 7, foyer: 1 }
  M_closures { n: 1, foyer: 1 }
  MB_budget_closures —
  M_budget_caps { n: 1 }
  MB_budget_closure_dues { n: 5 }
  PT_capitalizations { n: 7, foyer: 7 }

```

## Vitesse d'un enregistrement (médiane, ms)

| Geste | Mouvements | 1.3 | Maintenant |
|---|---|---|---|
| Mouvement du foyer | 20 / 100 / 300 | 23 / 27 / 39 | 21 / 24 / 36 |
| Opération BPM, trois séries côte à côte | 20 | 85, 71, 73 | 85, 72, 71 |
| Opération BPM, trois séries côte à côte | 300 | 123, 121, 104 | 138, 126, 97 |

## Ce qui reste distinct, et pourquoi

- Totaux, postes et épargne par cycle : BPM compte un paiement à son jour et ses projets par imputation ; un budget à
  plusieurs compte à la date d'imputation, en trois états et sur plusieurs périmètres.
- Suivi des objectifs : les deux applications ne mesurent pas la même chose.
- Propres à un budget à plusieurs : répartition, équilibre, argent de poche.
- Propres à BPM : numéro de cycle (`M_cycles`) et reports de clôture.
