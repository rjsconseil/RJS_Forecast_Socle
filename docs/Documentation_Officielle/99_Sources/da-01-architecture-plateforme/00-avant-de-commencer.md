---
titre: Avant de commencer
chapeau: Ce dossier donne la vue d'ensemble de la plateforme. Il est le premier à lire ; les autres documents détaillent chacun une partie.
---
## La documentation V3 en un coup d'œil

La documentation officielle tient en onze documents, un répertoire des objets et un fichier Excel qui les liste tous. Chaque sujet n'est traité qu'à un seul endroit : quand un document a besoin d'un sujet voisin, il y renvoie.

| Pour… | Lire | Référence |
|---|---|---|
| Comprendre l'ensemble | Architecture de la plateforme (ce dossier) | `RJSF-DA-01` |
| Faire grandir la plateforme | Architecture multi-CHUB | `RJSF-DA-02` |
| Comprendre un calcul ou une donnée du site | Moteur du site | `RJSF-MR-01` |
| Comprendre une enveloppe | Moteur de Financement | `RJSF-MR-02` |
| Faire piloter le site par une IA | Moteur 2IAM | `RJSF-MR-03` |
| Appeler le serveur | CHUB | `RJSF-MR-04` |
| Développer ou régler | Développement, paramétrage et Forge | `RJSF-MD-01` |
| Installer et livrer | Installation et déploiement | `RJSF-ME-01` |
| Exploiter et dépanner | Exploitation et supervision | `RJSF-ME-02` |
| Connaître les applications | Les applications | `RJSF-MA-01` |
| Savoir ce qui reste à faire | Méthode, limites et trajectoire | `RJSF-ST-01` |

## Les règles de lecture

Ce qui est écrit au présent existe dans le code et a été vérifié. Ce qui est prévu, incomplet ou non mesuré est signalé par un encadré « Limite connue » et repris dans `RJSF-ST-01`.

Les pièces du moteur du site (`M_`) apparaissent en bleu, celles du moteur de Financement (`F_`) en vert d'eau, les tables de réglage (`REG_*`, `SY_*`) en ambre. Un renvoi comme {{MR-01 § 14}} désigne un chapitre précis d'un autre document ; il est contrôlé à la fabrication du PDF.

## Les mots à connaître

| Mot | Sens |
|---|---|
| Façade | L'adresse unique du site. Elle reçoit tout et aiguille |
| CHUB | L'ensemble qui pilote un lot d'applications, et le passage unique de leurs demandes |
| CHUB principal | Le CHUB présent par défaut ; le code l'appelle encore souvent `jambe1` |
| Jambe 2 | Le serveur de l'exploitation : Programme, Exploitation et Forge |
| Moteur | Un ensemble autonome, base et code, qui ne connaît aucune application |
| Niveaux N0 à N3 | L'empilement des modules du serveur, du socle aux applications |

:::retenir
Un sujet, un document. Le fichier `00_REPERTOIRE-DOCUMENTATION-OFFICIELLE_V3.xlsx` donne la liste complète et la correspondance avec les anciens documents.
:::
