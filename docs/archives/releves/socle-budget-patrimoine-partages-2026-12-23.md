# Relevés SQL — Budget et Patrimoine à plusieurs (mode socle)

Bases d'essai seulement. Les tables et procédures s'ajoutent ; aucune donnée existante ne change.

## Durées des nouvelles lectures

Un budget partagé de 320 mouvements, calcul sans cache, médiane de 5.

| Procédure | Lignes | Durée |
| --- | ---: | ---: |
| `PROC_MB_partage_cycles` | 26 | 7,1 ms |
| `PROC_MB_partage_annees` | 1 | 5,3 ms |
| `PROC_MB_partage_membres` | 1 | 4,5 ms |
| `PROC_MB_partage_echeances` | 320 | 4,4 ms |
| `PROC_MB_partage_equilibre` | 0 | 3,9 ms |
| `PROC_MB_partage_postes` | 2 | 2,3 ms |
| `PROC_PT_partage_epargne` | 1 | 1,1 ms |
| `PROC_PT_partage_objectifs` | 0 | 0,6 ms |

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

## Le budget personnel ne voit rien

Même compte avec un budget personnel et un budget partagé : les services, les lectures et le calendrier de l'un ne trouvent
pas les lignes de l'autre. Après chaque écriture, les 62 lectures gardées en mémoire valent celles que la base recalcule
(`api/test/budget-partage.test.mjs`).
