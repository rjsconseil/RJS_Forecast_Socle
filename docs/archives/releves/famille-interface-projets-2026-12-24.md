# Relevés SQL — Budget Famille, écrans des projets

Base d'essai jetable de la démonstration : une famille de quatre personnes, 5 projets, 19 tâches, 4 votes. Aucune mesure sur la
base réelle. « Avant » est la définition de `main`, rejouée sur les mêmes lignes dans une transaction annulée.

## Ce qui existait ne bouge pas

| Fonction | Lignes avant | Lignes après | Colonnes comparées | Écarts |
| --- | ---: | ---: | ---: | ---: |
| `FUNC_FB_projets` | 5 | 5 | 28 par projet | 0 |

Six colonnes s'ajoutent à la fin : `resteReserveCents`, `enveloppeSiAccordCents`, `disponibleSiAccordCents`, `joursTotal`,
`joursEcoules`, `resteCagnotteCents`. Les définitions de `FUNC_FB_options`, `FUNC_FB_sujets`, `FUNC_FB_attentes` et
`FUNC_FB_lots` sont identiques à celles de `main`.

## Durées

`EXPLAIN (ANALYZE)`, sans cache de résultats ; premier appel d'une connexion neuve, puis deuxième appel.

| Fonction | Premier appel | Deuxième appel |
| --- | ---: | ---: |
| `FUNC_FB_projets` | 11,4 ms | 1,4 ms |
| `FUNC_FB_taches` (nouvelle) | 0,4 ms | 0,4 ms |
| `FUNC_FB_groupes` (nouvelle) | 6,6 ms | 1,8 ms |
| `FUNC_FB_actions` (nouvelle) | 23,1 ms | 14,0 ms |
