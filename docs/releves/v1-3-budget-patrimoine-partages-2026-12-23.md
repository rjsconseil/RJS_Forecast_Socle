# Relevés SQL — Budget et Patrimoine servent deux applications (V1.3)

Bases d'essai seulement. Aucune mesure sur la base réelle.

## Rien ne change à l'écran

| Comparaison avec la version 1.2.0 | Réponses | Écarts de valeur |
| --- | ---: | ---: |
| Budget Famille : foyer neuf, tous les gestes, droits et refus compris | 6 294 | 0 |
| Budget Famille : base 1.2.0 remplie, puis reprise par la mise à jour | 354 | 0 |
| BPM : compte qui porte aussi un foyer, huit écritures et une clôture comprises | 1 194 | 0 |

Hors chiffres, deux détails techniques changent : dix refus nomment autrement la nature de l'objet (`details.kind`,
`details.current`), et la révision du compte avance d'un cran après la reprise.

## La reprise des données

Foyer d'essai de cinq membres, avec clôture, objectifs et projets. Chaque ligne garde ses valeurs ; son identifiant prend le
préfixe de sa nouvelle nature, et tous les liens suivent.

| Avant | Après | Lignes |
| --- | --- | ---: |
| `FB_foyers` | `MB_budgets` | 1 |
| `FB_foyers` | `PT_patrimoines` | 1 |
| `FB_membres` | `MB_budget_participants` | 5 |
| `FB_membres` (rôle, vue, poids du vote) | `FB_membres` | 5 |
| `FB_postes` | `MB_cost_centers` | 20 |
| `FB_parts` | `MB_budget_shares` | 4 |
| `FB_series` | `MB_recurrences` | 5 |
| `FB_mouvements` | `MQ_operations` | 24 |
| `FB_pieces` | `MB_operation_attachments` | 2 |
| `FB_photos` closes | `MB_budget_closures` | 1 |
| leurs lignes par membre | `MB_budget_closure_dues` | 5 |
| `FB_objectifs` | `PT_life_goals` | 3 |
| `FB_ecritures_patrimoine` | `PT_capitalizations` | 7 |

## Objets

| | 1.2.0 | 1.3.0 |
| --- | ---: | ---: |
| Tables | 124 | 121 |
| Tables `FB_` | 20 | 12 |
| Procédures de calcul | 62 | 63 |
| Lectures nommées | 54 | 55 |

## Durées

Un foyer de 320 mouvements, calcul sans cache, médiane de 5, sur la même machine.

| Avant | Durée | Après | Durée |
| --- | ---: | --- | ---: |
| `PROC_FB_echeances` | 4,4 ms | `PROC_MB_partage_echeances` | 4,4 ms |
| `PROC_FB_cycles` | 6,3 ms | `PROC_MB_partage_cycles` | 7,1 ms |
| `PROC_FB_annees` | 6,8 ms | `PROC_MB_partage_annees` | 5,3 ms |
| `PROC_FB_postes_cycle` | 2,1 ms | `PROC_MB_partage_postes` | 2,3 ms |
| `PROC_FB_membres_cycle` | 3,9 ms | `PROC_MB_partage_membres` | 4,5 ms |
| `PROC_FB_equilibre` | 4,0 ms | `PROC_MB_partage_equilibre` | 3,9 ms |
| `PROC_FB_objectifs` | 0,4 ms | `PROC_PT_partage_objectifs` | 0,6 ms |
| (dans `PROC_FB_patrimoine`) | 1,4 ms | `PROC_PT_partage_epargne` | 1,1 ms |
| `PROC_FB_alertes` | 10,5 ms | `PROC_FB_alertes` | 11,2 ms |
| `PROC_FB_calendrier` | 8,5 ms | `PROC_FB_calendrier` | 7,1 ms |

Enregistrer un mouvement du foyer, par CHUB, médiane :

| Mouvements dans le foyer | 1.2.0 | 1.3.0 |
| ---: | ---: | ---: |
| 20 | 35 ms | 37 ms |
| 100 | 42 ms | 43 ms |
| 300 | 60 ms | 64 ms |

Les deux applications écrivent désormais dans les mêmes tables. Pour garder ces durées, une écriture du foyer ne relit que les
lectures du budget partagé, et une écriture personnelle que celles du budget personnel.

`EXPLAIN ANALYZE` des mouvements partagés (`FUNC_MB_partage_flux`) :

```
Nested Loop (actual time=0.026..0.466 rows=320 loops=1)
  ->  Index Scan using "MB_budgets_partage_uniq" on "MB_budgets" b (actual time=0.007..0.008 rows=1 loops=1)
  ->  Append (actual time=0.011..0.213 rows=320 loops=1)
        ->  Seq Scan on "MQ_operations" o (actual time=0.010..0.180 rows=320 loops=1)
              Filter: (shared AND status = ANY ('{planned,realized}'::text[]) AND user_id = …)
        ->  Merge Anti Join (actual time=0.004..0.007 rows=0 loops=1)
              ->  Index Scan using "u_MB_recurrences_user_id" on "MB_recurrences" r (rows=0 loops=1)
```
