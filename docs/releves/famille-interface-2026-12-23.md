# Relevés SQL — L'interface de Budget Famille

Mode application. Comparaison entre `3249117` et cette PR, sur des bases d'essai jetables. Aucune mesure sur la base réelle.

## Les chiffres existants ne bougent pas

Même scénario joué sur les deux versions : foyer neuf, tous les gestes, droits et refus compris.

| Comparaison | Réponses | Valeur changée ou retirée |
| --- | ---: | ---: |
| Budget Famille | 6 294 | 0 |

1 119 réponses portent des champs en plus : `plafonds` et `postes[].suivi` (budget), `synthese` (liste des projets),
`partConsommee`, `niveau` et `statutsPossibles` (projets).

## Ce que la base calcule en plus

| Fonction | Rend | Lignes (foyer d'essai) | Avant | Après |
| --- | --- | ---: | ---: | ---: |
| `FUNC_FB_projets` | Deux colonnes de plus : part consommée et niveau | 2 | 0,6 ms | 0,8 ms |
| `FUNC_FB_plafonds` | Suivi de chaque poste plafonné, et total du cycle | 28 | — | 2,5 ms |
| `FUNC_FB_synthese` | Enveloppes, réglé, reste et avancement des projets ouverts | 1 | — | 0,8 ms |

Durées : `EXPLAIN ANALYZE`, seconde exécution, sans cache de lecture.

```
Function Scan on "FUNC_FB_projets" (actual rows=2 loops=1)     Execution Time: 0.824 ms
Function Scan on "FUNC_FB_plafonds" (actual rows=28 loops=1)   Execution Time: 2.457 ms
Function Scan on "FUNC_FB_synthese" (actual rows=1 loops=1)    Execution Time: 0.814 ms
```

## Durées dans le site

Foyer de 300 mouvements, médiane de 41 appels, deux passages de chaque version en alternance.

| | Avant | Après |
| --- | ---: | ---: |
| Enregistrer un mouvement | 46,4 et 49,3 ms | 48,2 et 45,8 ms |
| Lire le budget | 3,9 et 4,3 ms | 4,2 et 3,4 ms |
| Lister les projets | 3,4 et 3,6 ms | 3,5 et 3,2 ms |
| Lire l'accueil | 5,7 et 6,7 ms | 6,3 et 5,4 ms |

L'écart entre deux passages d'une même version dépasse l'écart entre les versions.
