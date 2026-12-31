# Relevés — réglages par application (24 décembre 2026)

Mode socle. Comparaison avec `483c8c2`, sur des bases d'essai jetables.

## Réponses comparées

| Jeu | Réponses | Écarts |
|---|---|---|
| Budget Famille, parcours complet sur une base neuve | 6 294 | 0 |
| BPM, lectures et écritures sur une base reprise | 1 212 | 0 sur les chiffres |

Pour BPM, 12 réponses diffèrent : ce sont 12 lectures de la liste des paramètres, qui compte six réglages de plus.

## Tables

120 tables avant, 124 après. Aucune table existante n'est modifiée ; aucune ligne métier n'est écrite.

| Table | Lignes à l'installation |
|---|---|
| `M_app_signatures` | 2 (BPM, Budget Famille) |
| `M_app_groups` | 0 |
| `M_app_group_members` | 0 |
| `M_app_module_params` | 12 (six réglages Financement pour chacune) |

## Lectures : EXPLAIN ANALYZE

Tout se lit en une requête, au démarrage du serveur et après un réglage du site, jamais pendant un appel.

```
Lecture des signatures, groupes et profils : 1 l., 0.202 ms, 3 blocs
  Signatures  2 l.  Seq Scan on "M_app_signatures"
  Groupes     0 l.  Seq Scan on "M_app_groups"
  Membres     0 l.  Index Only Scan using "M_app_group_members_pkey"
  Profils    12 l.  Seq Scan on "M_app_module_params"
Enregistrement d'un réglage : 1.742 ms, dont 1.660 ms pour la version générale des données
  Index Scan using "M_app_module_params_module"
```
