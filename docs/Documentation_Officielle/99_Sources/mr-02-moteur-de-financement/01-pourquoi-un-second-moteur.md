---
titre: Pourquoi un second moteur
chapeau: Le financement des projets se comportait déjà comme un moteur, mais il était mêlé au reste du site. On lui a donné ce qui lui manquait : ses propres pièces, sa propre base et une frontière nette.
origine: le chapitre 1 de RJSF-MR-01, qui explique pourquoi un moteur
---
## Une question qui revient partout

Léa finance un vélo. Un autre jour, elle financera une tâche, un séjour, un lot de travaux, ou une dépense que son foyer paie à plusieurs. À chaque fois, les questions sont les mêmes. Combien a-t-on mis de côté ? Combien est déjà payé, déjà promis ? Peut-on attribuer 130 € de plus ? Si l'argent manque, qui décide, et qui paie ? Que devient le reste si l'on renonce ?

Les réponses ne dépendent pas de ce qu'on finance. Elles forment un ensemble de règles qui se tiennent, et qu'il vaut mieux n'écrire qu'une fois.

## D'un module à un moteur

Dans RJS Forecast, ces règles ont d'abord vécu dans un module de niveau 2, Financement. Il faisait beaucoup : ouvrir les enveloppes, peser les demandes, accorder les dépassements, programmer les retours. En pratique, il se comportait comme un moteur. Mais il en avait les charges sans en avoir les protections : ses règles étaient mêlées aux objets du site, et on ne pouvait ni le sortir, ni le vérifier seul.

Deux solutions simples ont été écartées. Alourdir le Moteur du site l'aurait éloigné de son rôle, qui est de servir toute application. Laisser le financement dans son module aurait gardé le mélange.

{{figure: module-puis-moteur | Du module au moteur. :: À gauche, le module portait les règles au milieu du site. À droite, les règles sont dans un moteur à part, et le module ne fait plus que les relayer.}}

Le Moteur de Financement reprend donc les règles, dans un seul dossier, `f_moteur/`. Le module N2 existe toujours, sous le même nom et avec les mêmes adresses. Il ne porte plus les règles : il branche le moteur et lui transmet les demandes (chapitre 19).

:::origine
Les principes viennent tous du Moteur du site : un préfixe réservé, des pistons pour se brancher, des formules réglables, des résultats gardés avec leur empreinte. Ce qui est nouveau est l'isolement. Le Moteur du site partage son schéma avec le site ; le Moteur de Financement a le sien.
:::

## Ce que le moteur garantit

Les cinq promesses du premier manuel valent ici, appliquées aux enveloppes.

| Promesse | Ce qu'elle veut dire | Chapitres |
|---|---|---|
| **Une règle, un endroit** | Un vélo, une tâche ou un achat du foyer suivent les mêmes règles de financement. | 12, 13 et 20 |
| **Jamais deux fois pour rien** | Un chiffre est gardé tant que rien de ce qu'il a lu n'a changé. | 8 |
| **Des données qui se tiennent** | Deux demandes ouvertes pour la même roue, un dépassement refusé puis facturé : la base s'y oppose. | 9 et 17 |
| **Tout est réglable** | Sept réglages et vingt-deux formules se changent sans toucher au code. | 6 et 18 |
| **Un moteur qui se connaît** | Il tient la liste de ses pièces, sait se décrire et repérer un intrus dans son schéma. | 5 et 24 |

Une sixième s'y ajoute, propre à ce moteur : **il peut partir**. Copié ailleurs, le dossier `f_moteur/` s'installe et sert, avec PostgreSQL pour seul besoin. Un test le vérifie.

## Sa place dans le site

{{figure: place-du-moteur | La place du Moteur de Financement dans RJS Forecast. :: Les deux moteurs sont côte à côte, au pied du site. Le cadre vert est le sujet de ce manuel.}}

Les demandes arrivent par les écrans, puis par CHUB, puis par les modules. Quand il est question d'une enveloppe, le module concerné s'adresse au module Financement, qui transmet au moteur. Les deux moteurs ne se connaissent pas : aucun n'emploie les pièces de l'autre. C'est le module N2 qui les fait travailler ensemble. Du côté de la base, un script d'installation du site, le **pont**, joue le même rôle (chapitre 23).

:::branchement Ce qui tourne vraiment aujourd'hui
Au 30 décembre 2026, les deux couches du moteur travaillent dans le site. Le code `f_` prend toutes les décisions, et le schéma `Financement` fait tous les calculs. Les enveloppes, elles, restent rangées dans les tables `M_envelopes…` du Moteur du site. Une copie en est tenue à jour dans les tables `F_envelopes…` à chaque écriture. Le chapitre 23 raconte ce branchement.
:::

## Ce que le moteur ne fait pas

- **Il ne connaît pas la cible.** Il sait qu'une enveloppe finance quelque chose. Le nom, la photo, la date de livraison du vélo sont l'affaire de l'hôte.
- **Il ne tient pas les comptes.** Il ne crée pas de dépense. Il lit celles que l'hôte lui montre et dit ce qu'elles font à l'enveloppe.
- **Il ne sait pas quand finit une période.** Un cycle, un mois, un exercice : la date vient de l'hôte (chapitre 11).
- **Il ne décide pas seul.** Il dit combien il manque, prépare le dépassement et attend une réponse.

:::retenir
Le financement était un module qui se comportait comme un moteur. C'est maintenant un moteur, et le module est devenu son relais.
:::

:::detail
**Dans le dépôt :** `docs/socle/Tome11-DOCUMENTATION-MOTEUR-FINANCEMENT.md`, première section. **Dans le code :** `f_moteur/` pour le moteur, `api/src/modules/financement/` pour le relais.
:::
