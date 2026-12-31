# Relevés SQL : l'argent du cycle (Budget Famille)

Mode application famille. Bases d'essai jetables seulement ; aucune mesure sur la base réelle.

## Ce qui existait ne bouge pas

Un même foyer (12 mois, 300 mouvements, 4 échéances régulières, 1 projet) installé avec `main` (6d4015c1), puis avec cette
branche. Chaque fonction de calcul du foyer est lue sans cache, colonne par colonne ; les identifiants, tirés au hasard,
ne se comparent pas.

| Fonctions comparées | Lignes | Valeurs | Écarts |
| ---: | ---: | ---: | ---: |
| 21 | 2 089 | 20 403 | 0 |

## Ce qui s'ajoute

| Objet | Ce qu'il donne |
| --- | --- |
| `FUNC_FB_regroupements` (91) | Les mouvements d'un cycle réunis par jour, poste, nature, personne et projet, à côté du cycle d'avant. Les dépenses privées des autres n'entrent dans aucun sous-total. |
| `FUNC_FB_regulier` (92) | Ce que chaque échéance régulière pèse par mois, puis les entrées, les charges et le reste. |
| `FUNC_FB_plafonds` | Quatre colonnes de plus : réglé, à régler, cycle d'avant, écart. Les anciennes colonnes ne changent pas. |

## Durées

Même foyer, `EXPLAIN (ANALYZE, BUFFERS)`, médiane de 7. La machine portait aussi le site et la démo pendant la mesure
« après » : les durées de cette colonne sont des majorants.

| Fonction | Lignes | Avant | Après | Blocs lus après |
| --- | ---: | ---: | ---: | ---: |
| `FUNC_FB_regroupements` | 721 | | 16,99 ms | 30 |
| `FUNC_FB_regulier` | 5 | | 0,22 ms | 1 |
| `FUNC_FB_plafonds` | 0 | 2,67 ms | 2,81 ms | 30 |
| `FUNC_FB_alertes` | 52 | 13,26 ms | 11,94 ms | 137 |
| `FUNC_FB_synthese` | 1 | 1,13 ms | 1,39 ms | 25 |
| `FUNC_MB_partage_postes` | 84 | 2,60 ms | 2,70 ms | 30 |

| Lecture ou geste (médiane) | Avant | Après |
| --- | ---: | ---: |
| `MOUVEMENTS.LISTER` | 12,5 ms | 11,1 ms |
| `BUDGET.LIRE` | 6,3 ms | 6,9 ms |
| `RECAPITULATIF.LIRE` | 12,8 ms | 10,9 ms |
| Enregistrer un mouvement (31 essais) | 95,9 ms | 119,0 ms |

L'enregistrement « après » porte les calculs de tous les lots réunis (accueil, projets, épargne et argent), pas seulement
ceux-ci. `FUNC_FB_regroupements` n'est pas recalculée à l'enregistrement, mais à la première lecture qui la demande.

## Plan de la fonction la plus lourde

```
Subquery Scan on m (actual time=13.124..20.341 rows=721)
  Function Scan on generate_series g (rows=12)              les cycles suivis
  Nested Loop Left Join (actual time=0.161..2.923 rows=316) les mouvements et leur poste
    Append (rows=360)
      Seq Scan on "MQ_operations" o (rows=300)              une partition d'un seul foyer
      Merge Anti Join (rows=60)                             les échéances à venir
        Index Scan using "u_MB_recurrences_user_id" (rows=4)
```

Les mouvements sont lus une seule fois, puis rangés sur chaque axe : le coût suit le nombre de mouvements, pas le nombre d'axes.

## Les trois lots réunis : même scénario, avant et après

Un même scénario de foyer joué par six personnes sur `main` (6d4015c1) puis sur la branche réunie, avec les mêmes
identifiants : 6 294 réponses, dont 2 136 refus attendus, aucune erreur du serveur.

| Écart sur une valeur qui existait | Réponses | Cause voulue |
| --- | ---: | --- |
| Libellé « Neutre » d'un vote | 245 | S'appelle maintenant « Sans avis » |
| Liste des sortes de photos | 245 | Une sorte de plus : « Conseil de famille » |
| Mouvements filtrés par membre | 11 | Les revenus reçus par ce membre en font maintenant partie |
| Comparaison de deux photos | 1 | Des lignes d'épargne et d'objectifs en plus ; les autres sont identiques |

Tout le reste est un ajout de champ. Aucun montant existant ne change.
