---
titre: Les modules du serveur
chapeau: Les 14 modules d'un CHUB et ceux que la jambe 2 ajoute. Le nombre de demandes de chaque domaine est dans le répertoire des objets.
---
## Dans un CHUB

| Niveau | Module | Rôle |
|---|---|---|
| N0 | `users` | Profils, comptes, connexion, second facteur |
| N0 | `administration` | Réglages, pages `/admin/<Module>`, interfaces, signatures, groupes, historique des réglages |
| N0 | `object-management` | Inspection des objets, diagnostics, exports. Code dans le moteur du site |
| N1 | `core` | Projets et tâches, sans argent |
| N2 | `cycle` | Périodes, cadences, règles de cycle |
| N2 | `calendar` | Calendriers réglables |
| N2 | `navigation` | Présentation des menus et des sections |
| N2 | `applications` | Données des espaces autonomes (`AA_*`) |
| N2 | `financement` | Relais vers le moteur de Financement |
| N2 | `budget` | Postes, opérations, récurrences, plafonds, budgets partagés |
| N2 | `patrimoine` | Liquidités, actifs, objectifs, épargne partagée |
| N3 | `mon-projet-de-vie` | Application Mon projet de vie |
| N3 | `famille` | Application Budget Famille |
| N3 | `financer` | Application Financement |

## En jambe 2

La jambe 2 porte tous les services du socle, sur ses propres tables et sa propre copie du moteur de Financement. Programme y reprend Mon projet de vie et l'équipe de Budget Famille (`mon-projet-de-vie` et `famille`). Elle ajoute ses propres modules.

| Niveau | Module | Rôle |
|---|---|---|
| N2 | `ops-savoir` | Base de connaissance, droits, pièces jointes, notifications |
| N2 | `ops-etats-outils` | État de chaque outil, en une seule table |
| N2 | `ops-2iam` | Lien avec le moteur 2IAM |
| N2 | `ops-genealogie` | Arbre de la suite : parenté et héritage des applications |
| N2 | `ops-gouvernance` | Projets, risques, livrables, décisions |
| N2 | `ops-tickets` | Tickets et incidents |
| N2 | `ops-mco` | Tâches planifiées et surveillance |
| N2 | `dev-introspection` | Lecture du dépôt et de la base en marche |
| N2 | `dev-generateur` | Production de fichiers, avec simulation |
| N2 | `dev-val-coherence-ids` | Accord entre les numéros 2IAM de la base et du code |
| N2 | `dev-fab-applications` | Fabrique d'applications |
| N2 | `dev-fab-lignes-n2` | Fabrique de services |
| N2 | `dev-fab-2iam-ids` | Fabrique de numéros 2IAM |
| N2 | `dev-fab-maj-code-ids` | Report des numéros dans le code |
| N2 | `dev-fab-chub` | Réglages de la topologie et de CHUB |
| N3 | `programme` | Pilotage Programme |
| N3 | `exp` | Maintenance, MCO et Supervision : trois applications, neuf outils |
| N3 | `forge` | Forge Forecast |
