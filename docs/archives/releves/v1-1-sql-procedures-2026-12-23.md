# Relevés SQL — toutes les lectures en procédures (V1.1)

Une base d'essai de 4 profils (dont un de 622 mouvements et un de dix projets financés), installée avec l'ancien code, puis
sa copie mise à jour par `npm run base:mettre-a-jour`. Aucune mesure sur la base réelle.

## Valeurs avant et après

39 lectures × 4 profils × 3 dates (15/11/2026, 23/12/2026, 05/01/2027), recalculées sans cache.

| Lectures comparées | Lignes | Valeurs comparées (environ) | Écarts de valeur |
| ---: | ---: | ---: | ---: |
| 468 | 9 660 | 249 000 | 0 |

Trois différences de forme, sans effet à l'écran :

- `payments` et `cycles` ont une colonne `id` pour clé ; `cycles` ne répète plus `cycleLinkId`, qui valait la même chose ;
- `overruns`, `wealth` et `allocations` rendent aussi les autres colonnes de leur fonction ;
- l'ordre des lignes change pour les lectures rangées par identifiant, qui n'ont pas d'ordre garanti.

## Objets

| | Avant | Après |
| --- | ---: | ---: |
| Vues (toutes) | 32 | 10 |
| dont vues des sections | 22 | 0 |
| Procédures de calcul | 27 | 47 |
| dont lectures simples, sans résultat gardé | 0 | 20 |
| Lectures sans procédure | 12 | 0 |
| Tables | 104 | 104 |

## Durées, sans cache (622 mouvements, médiane de 9)

Toutes les lectures d'un profil : 121,9 → 108,2 ms, 111,3 → 96,9 ms et 130,3 → 104,4 ms sur trois passages.

`EXPLAIN ANALYZE` des lectures converties (temps d'exécution, médiane de 5) :

| Lecture | Avant | Après |
| --- | ---: | ---: |
| `operations` (`FUNC_MQ_mouvements`) | 1,52 ms | 1,43 ms |
| `payments` (`FUNC_CL_flux_cycle`) | 1,18 ms | 1,07 ms |
| `overruns` (`FUNC_MP_depassements`) | 0,19 ms | 0,16 ms |
| `monthly` (`FUNC_MB_recurrences`) | 0,18 ms | 0,17 ms |
| `projects` (`FUNC_MP_projets`) | 0,17 ms | 0,12 ms |
| `postings` (`FUNC_MP_reglements_projets`) | 0,08 ms | 0,11 ms |

PostgreSQL fond chaque fonction dans la requête : le plan montre les tables, pas un appel opaque.

```
Subquery Scan on "FUNC_CL_flux_cycle" (actual time=0.842..0.845 rows=1 loops=1)
  ->  GroupAggregate (actual time=0.841..0.843 rows=1 loops=1)
        ->  Hash Right Join (actual time=0.768..0.795 rows=23 loops=1)
              ->  HashAggregate (actual time=0.721..0.736 rows=23 loops=1)
                    ->  Seq Scan on "MQ_operations" o (actual time=0.005..0.403 rows=622 loops=1)
              ->  Nested Loop (actual time=0.029..0.033 rows=1 loops=1)
Execution Time: 0.940 ms
```
