---
titre: Forge Forecast
chapeau: L'atelier qui prépare une application, ses services et leurs numéros 2IAM.
---
| Famille | Écran | Contenu |
|---|---|---|
| Fabrique | `/forge` | L'accueil et l'état de l'atelier |
| Fabrique | `/forge/creer` | Préparer une application et ses lignes de service |
| Fabrique | `/forge/modifier/<code>` | Reprendre une préparation |
| 2IAM et CHUB | `/forge/manuel` | Le mode d'emploi vivant |
| 2IAM et CHUB | `/forge/journal-2iam` | Les actions faites par numéro |
| 2IAM et CHUB | `/forge/chub` | Voir et simuler les réglages de CHUB |

Chaque fabrication passe par trois temps : une simulation, un contrôle, puis l'écriture. La Forge écrit directement dans le dossier où tourne le site, sans copie de travail. Elle refuse d'y toucher au moteur du site, à ses applications grand public et au catalogue des demandes. Ce qu'elle écrit reste local : pour le garder et le partager, il faut le relire, puis passer par une PR.

Son usage pas à pas est dans {{MD-01 § 11}}. Les douze fabriques prévues n'existent pas encore : {{ST-01 § 3}}.
