---
titre: Les douze règles de la méthode
chapeau: GIAM Forecast est une méthode d'architecture. RJS Forecast en est la première application réelle.
---
| Règle | Ce qu'elle dit | Où la voir |
|---|---|---|
| **L1** Sens unique | Un niveau dépend de celui du dessous, jamais l'inverse | Niveaux N0 à N3 |
| **L2** Juste niveau | Une règle vit là où elle est toujours vraie | Calculs et états en base |
| **L3** Un seul propriétaire | Une donnée n'est écrite que par son module | Écriture par propriétaire, données par compte |
| **L4** Couches pures | Un écran affiche, un service décide | Zone tampon, aucun texte écrit dans un écran |
| **L5** Moule vivant | On hérite d'un modèle, on ne le recopie pas | Moteurs, cadres d'écran |
| **L6** Répéter le même moule | La même pile sert pour un métier ou pour un groupe de comptes | CHUB et jambe 2 |
| **L7** Promouvoir | Ce qui a fait ses preuves devient un modèle | Forge |
| **L8** Un seul passage | Tout se parle par un contrat unique | CHUB, topologie |
| **L9** Distance assumée | Deux lignées ne partagent rien en cachette | Trois moteurs séparés |
| **L10** Humain et machine | La même vérité et les mêmes droits pour les deux | 2IAM |
| **L11** Double preuve | Un contrôle vert ne suffit pas : l'usage réel tranche | Contrôles et essais en service |
| **L12** Créateur libre | L'outil porte la cohérence, la personne porte l'intention | Plateforme livrable sans application métier |

## Garder le lien vivant

Quatre questions, à chaque évolution d'un modèle commun :

1. Quelle est la source, et quelle est sa version ?
2. Chaque descendant respecte-t-il ses règles ?
3. Les objets de même rang se parlent-ils vraiment ?
4. Un changement à la source arrive-t-il partout ?

:::limite Une méthode encore jeune
Elle n'a servi que pour cette plateforme. Il lui manque une épreuve par quelqu'un d'autre, sur un autre cas.
:::
