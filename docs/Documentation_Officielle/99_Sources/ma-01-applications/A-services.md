---
titre: Les services appelés
chapeau: Une application déclare les services qu'elle appelle. Le socle signe chaque appel et refuse les autres.
---
| Application | Services communs |
|---|---|
| Mon projet de vie | Comptes, noyau, Budget, Patrimoine, Calendrier, Financement |
| Budget Famille | Comptes, Budget, Patrimoine, Financement |
| Financement | Comptes, Financement |
| Pilotage Programme | Savoir, états des outils, gouvernance, tickets, maintien |
| Maintenance, MCO et Supervision | Aucun : elle tient ses propres données |
| Forge Forecast | Cinq fabriques : applications, lignes de service, numéros 2IAM, code, CHUB |

Le service lit la configuration de l'application qui l'appelle, sans jamais connaître son nom : {{DA-01 § 5}}. Les demandes de chaque application sont dans le répertoire des objets.
