# Relevés SQL — Budget Famille (V1.2)

Une base d'essai installée avec la version 1.1.0 et remplie de trois profils (dix projets chacun, sept mois), puis mise à
jour par `npm run base:mettre-a-jour`. Aucune mesure sur la base réelle.

## Ce qui existait ne bouge pas

47 procédures × 3 profils × 3 dates (15/11/2026, 23/12/2026, 05/01/2027), recalculées sans cache avant et après.

| Lectures comparées | Lignes | Valeurs | Écarts |
| ---: | ---: | ---: | ---: |
| 423 | 13 191 | 183 270 | 0 |

Les 40 tables métier ont la même empreinte avant et après (1 038 lignes). Seuls les catalogues du moteur grandissent.

## Objets

| | Avant | Après |
| --- | ---: | ---: |
| Tables | 104 | 124 |
| Procédures de calcul | 47 | 62 |
| Lectures nommées | 39 | 54 |
| Vues | 10 | 10 |
| Objets SQL suivis | 274 | 332 |
| Lectures sans procédure | 0 | 0 |

## Durées des nouvelles procédures

Un foyer chargé : 500 mouvements sur six mois, 8 séries, 6 projets, 30 options et 120 votes. `EXPLAIN ANALYZE`, sans cache,
médiane de 5.

| Procédure | Lignes | Durée |
| --- | ---: | ---: |
| `PROC_FB_alertes` | 87 | 21,0 ms |
| `PROC_FB_calendrier` | 734 | 17,9 ms |
| `PROC_FB_cycles` | 90 | 14,5 ms |
| `PROC_FB_annees` | 1 | 14,3 ms |
| `PROC_FB_equilibre` | 6 | 9,7 ms |
| `PROC_FB_membres_cycle` | 24 | 9,1 ms |
| `PROC_FB_echeances` | 710 | 3,4 ms |
| `PROC_FB_postes_cycle` | 28 | 3,3 ms |
| `PROC_FB_sujets` | 6 | 3,2 ms |
| `PROC_FB_attentes` | 24 | 3,1 ms |
| `PROC_FB_options` | 30 | 2,3 ms |
| `PROC_FB_patrimoine` | 6 | 1,0 ms |
| `PROC_FB_projets` | 6 | 0,8 ms |
| `PROC_FB_lots` | 6 | 0,2 ms |

Réponse complète par CHUB, médiane : cockpit 4,9 ms, budget 3,4 ms, récapitulatif 8,6 ms, projets 3,1 ms, mouvements 6,5 ms.

Enregistrer un mouvement prend 205 ms en moyenne sur les 500 : chaque écriture refait les calculs du foyer avant de
répondre. C'est plus que BPM (122 ms à 300 mouvements sur la même machine) et cela croît avec le nombre de mouvements.

PostgreSQL fond les fonctions dans la requête : le plan montre les tables.

```
Hash Left Join (actual time=0.046..3.126 rows=710 loops=1)
  Hash Cond: ("*SELECT* 1"."lotId" = l.id)
  ->  Hash Left Join (actual time=0.036..2.551 rows=710 loops=1)
        ->  Nested Loop (actual time=0.017..2.293 rows=710 loops=1)
              ->  Append (actual time=0.006..1.844 rows=710 loops=1)
                    ->  Seq Scan on "FB_mouvements" m (actual time=0.005..0.210 rows=500 loops=1)
                    ->  Merge Anti Join (actual time=0.133..1.505 rows=210 loops=1)
                          ->  Index Scan using "u_FB_series_user_id" on "FB_series" r (rows=8 loops=1)
```
