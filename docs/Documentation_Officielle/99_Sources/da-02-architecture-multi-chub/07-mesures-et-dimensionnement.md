---
titre: Mesures et dimensionnement
chapeau: Un CHUB en quatre répliques a tenu 288 connexions simultanées sur 3,25 millions de profils, sans une erreur.
---
## La campagne du 31 décembre 2026

Machine : MacBook M5 Pro, 18 cœurs, 48 Go, PostgreSQL 17.12, avec le générateur de charge sur la même machine. Au total, 1 990 040 demandes comptées dans le rapport, sans erreur ni blocage de la base.

| Essai | Connexions | Demandes | Par seconde | Médiane | 95 % sous |
|---|---:|---:|---:|---:|---:|
| S1, écritures directes | 128 | 554 408 | 871 | 89 ms | 298 ms |
| S2, tous les domaines | 128 | 350 541 | 542 | 155 ms | 590 ms |
| S3, CHUB et 2IAM | 128 | 508 016 | 805 | 100 ms | 394 ms |
| S4, forte concurrence, deux jambes | 224 | 308 572 | 927 | 173 ms | 655 ms |
| S6, tout en même temps | 288 | 268 503 | 807 | 254 ms | 1 002 ms |
| Certification après optimisations | 128 | 111 497 | 900 | 74 ms | 310 ms |

S5 a été interrompu et n'a pas de résultat. Le générateur tournant sur la même machine, ces temps sont ceux d'un portable partagé, pas d'un serveur.

## Les optimisations retenues

Elles font partie de l'architecture. Le gain par demande va de 25 % (lire un écran) à 73 % (modifier une tâche).

| Sujet | Ce qui a été fait |
|---|---|
| Mémoire | Une connexion revient à la même réplique ; un compte ne garde que ses 20 derniers reçus en mémoire |
| Base | Une réserve de connexions rapides ; moins de résultats recopiés ; des délais de garde sur chaque requête |
| Relecture | Une écriture relit seulement ce qu'elle change |
| Financement | Calcul du service réécrit ; connexions à part pour sa santé |
| Isolement | Un secret par CHUB ; les répliques s'accordent sur les demandes déjà traitées |
| Entretien | Relevés, reçus et journaux effacés par lots, sur commande |
| Reprise | Les services survivent à une coupure de PostgreSQL |

:::limite Deux points ouverts
La base grossit de 1,4 à 1,5 Ko par demande, soit 3,9 à 4,7 Go par heure de charge continue ; les optimisations n'ont pas changé ce chiffre. Le calcul direct au service de Financement est passé de 3,8 à 10,8 ms entre S4 et la certification, sans cause connue.
:::

## Choisir une taille

Ces règles viennent d'un seul CHUB sur un portable : un point de départ, pas une promesse.

- **Répliques** : commencer à deux. Monter tant que la base n'est pas la limite.
- **Connexions** : garder les réserves principales entre 1,2 et 1,8 fois le nombre de cœurs du serveur PostgreSQL.
- **Mémoire** : 350 à 560 Mo par réplique, 200 Mo pour la jambe 2, environ 150 Mo pour chaque moteur et pour la façade.
- **Disque** : environ 10 Ko par profil au repos, plus la croissance due aux demandes.
- **Nouveau CHUB** : quand la base devient la limite, une réplique de plus n'apporte rien ; un CHUB dans sa propre base, si.

## Les réglages utiles

| Variable | Sens | Par défaut |
|---|---|---|
| `SOCLE_PG_POOL` | Connexions pour les écrans, par réplique | 10 |
| `SOCLE_PG_FAST_POOL` | Connexions rapides, par réplique | 4 |
| `SOCLE_PARTITION_CACHE` | Profils en mémoire, par réplique | 64 |
| `SOCLE_PG_POOL_2IAM` | Connexions du moteur 2IAM | 16 |
| `SOCLE_PG_POOL_FINANCEMENT` | Connexions d'un service de Financement | 6, plus 2 pour sa santé |
| `SOCLE_RECEIPT_WINDOW` | Reçus en mémoire, par compte | 20 |
| `SOCLE_PG_STATEMENT_TIMEOUT_MS` | Durée maximale d'une requête | 30 secondes |
| `SOCLE_PG_LOCK_TIMEOUT_MS` | Attente maximale d'un verrou | 15 secondes |
