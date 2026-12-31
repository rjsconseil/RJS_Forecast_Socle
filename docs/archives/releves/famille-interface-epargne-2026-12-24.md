# Relevés SQL : l'épargne et les bilans de Budget Famille

Bases d'essai seulement (famille Martin, six cycles, neuf objectifs, 24 décembre 2026). Aucune mesure sur la base réelle.

## Sept lectures nouvelles, aucune ancienne changée

Rien n'est écrit en base et aucune table ne change. Les lectures suivent `FUNC_FB_patrimoine` dans `20-famille.sql`.

| Ordre | Lecture | Lignes | Temps moyen (5 appels) |
| ---: | --- | ---: | ---: |
| 61 | `familleObjectifs` : état et rythme de chaque objectif | 9 | 0,85 ms |
| 62 | `familleEssais` : « et si on mettait 50 € de plus » | 30 | 1,71 ms |
| 63 | `familleEfforts` : visé et placé, par cycle et par objectif | 16 | 0,82 ms |
| 64 | `familleVisees` : totaux des objectifs | 1 | 1,01 ms |
| 65 | `familleCycles` : avancement, écarts, moyennes de chaque cycle | 6 | 7,10 ms |
| 66 | `familleRepartition` : dépenses par nature | 25 | 0,82 ms |
| 67 | `familleAnnees` : totaux d'une année | 1 | 0,35 ms |

## Les lectures voisines, avant et après

| Fonction | Avant | Après |
| --- | ---: | ---: |
| `FUNC_FB_patrimoine` | 1,82 ms | 1,19 ms |
| `FUNC_FB_alertes` | 19,12 ms | 19,12 ms |
| `FUNC_FB_calendrier` | 17,14 ms | 15,66 ms |
| `FUNC_FB_plafonds` | 2,27 ms | 2,77 ms |
| `FUNC_FB_synthese` | 1,43 ms | 1,16 ms |
| `FUNC_FB_projets` | 1,00 ms | 1,00 ms |

« Après » comprend aussi les autres lots déjà réunis (Argent, Projets, Foyer).

## Valeurs relues sur la démo

| Chiffre de novembre | Valeur |
| --- | ---: |
| Reçu, dépensé, résultat | 5 141,99 € − 2 521,91 € = 2 620,08 € |
| Points réglés | 20 sur 22, soit 90 % |
| Épargne visée, placée, manque | 1 912,64 €, 740,00 €, 1 190,00 € |
| Épargne après la clôture | 24 638,03 € + 2 620,08 € = 27 258,11 € |

Le manque se compte objectif par objectif : 17,36 € placés au-delà d'une visée ne comblent pas le manque d'une autre.

## EXPLAIN ANALYZE

`FUNC_FB_objectifs`

```
Function Scan on "FUNC_FB_objectifs"  (cost=0.25..10.25 rows=1000 width=136) (actual time=1.045..1.046 rows=9 loops=1)
  Buffers: shared hit=48
Planning Time: 0.027 ms
Execution Time: 1.068 ms
```

`FUNC_FB_essais`

```
Function Scan on "FUNC_FB_essais"  (cost=0.25..10.25 rows=1000 width=94) (actual time=2.255..2.257 rows=30 loops=1)
  Buffers: shared hit=88
Planning Time: 0.028 ms
Execution Time: 2.271 ms
```

`FUNC_FB_efforts`

```
Function Scan on "FUNC_FB_efforts"  (cost=0.25..10.25 rows=1000 width=121) (actual time=1.020..1.021 rows=16 loops=1)
  Buffers: shared hit=66
Planning Time: 0.026 ms
Execution Time: 1.033 ms
```

`FUNC_FB_visees`

```
Function Scan on "FUNC_FB_visees"  (cost=0.25..10.25 rows=1000 width=136) (actual time=1.205..1.205 rows=1 loops=1)
  Buffers: shared hit=88
Planning Time: 0.057 ms
Execution Time: 1.222 ms
```

`FUNC_FB_cycles`

```
Function Scan on "FUNC_FB_cycles"  (cost=0.25..10.25 rows=1000 width=193) (actual time=7.089..7.090 rows=6 loops=1)
  Buffers: shared hit=148
Planning Time: 0.023 ms
Execution Time: 7.107 ms
```

`FUNC_FB_repartition`

```
Function Scan on "FUNC_FB_repartition"  (cost=0.25..10.25 rows=1000 width=172) (actual time=0.917..0.918 rows=25 loops=1)
  Buffers: shared hit=208
Planning Time: 0.023 ms
Execution Time: 0.930 ms
```

`FUNC_FB_annees`

```
GroupAggregate  (cost=62.58..80.08 rows=200 width=56) (actual time=0.480..0.481 rows=1 loops=1)
  Group Key: ("left"(e.id, 4))
  Buffers: shared hit=27
  ->  Sort  (cost=62.58..65.08 rows=1000 width=88) (actual time=0.472..0.473 rows=6 loops=1)
        Sort Key: ("left"(e.id, 4)), e.id DESC
        Sort Method: quicksort  Memory: 25kB
        Buffers: shared hit=27
        ->  Function Scan on "FUNC_PT_partage_epargne" e  (cost=0.25..12.75 rows=1000 width=88) (actual time=0.455..0.456 rows=6 loops=1)
              Buffers: shared hit=24
Planning:
  Buffers: shared hit=11
Planning Time: 0.129 ms
Execution Time: 0.510 ms
```

