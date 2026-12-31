---
titre: Pourquoi un moteur
chapeau: Un budget tient en quelques lignes saisies, mais il en sort des centaines de chiffres. Le Moteur existe pour que chacun soit calculé une seule fois, au même endroit, et reste juste partout où il s'affiche.
---
## Quelques saisies, des centaines de chiffres

Léa saisit peu de choses : une paie, un loyer, des courses, un projet de vélo. Pourtant, dès qu'elle ouvre le site, elle voit bien davantage. Ce qu'il lui reste d'ici la fin du cycle. La part de son plafond de courses déjà consommée. L'échéance du loyer, qui tombe le 31 mais aussi le 28 février. L'état de l'enveloppe du vélo. La valeur de sa voiture l'an prochain. Ce que donnera son épargne dans dix ans.

Aucun de ces chiffres n'est saisi. Tous sont déduits. Et beaucoup dépendent les uns des autres : le reste du cycle dépend des échéances à venir, qui dépendent des séries en cours, qui dépendent des dates du cycle.

Déduire un chiffre n'est pas difficile. Ce qui l'est, c'est de le déduire de la même façon partout, à chaque fois, pour chaque personne, sans que l'écran d'à côté dise autre chose.

## Ce qui arrive quand chaque écran calcule

Dans une application qui grandit, les calculs ont tendance à naître là où on en a besoin. L'écran de synthèse additionne les dépenses. L'écran du budget fait de même, avec une petite différence : il ne compte pas les dépenses annulées. L'écran des projets a sa propre idée de ce qui est « engagé ». Chacun est raisonnable pris seul. Ensemble, ils affichent trois restes différents pour le même cycle, et personne ne sait lequel croire.

{{figure: avant-apres | Le même reste, calculé trois fois ou une seule fois. :: À gauche, chaque écran a sa formule et les chiffres finissent par se contredire. À droite, le Moteur calcule une fois et tous les écrans montrent le même résultat.}}

Le Moteur prend ce travail à sa charge. Les écrans et les modules ne calculent plus : ils demandent. La règle s'écrit une fois, le résultat est calculé une fois, il est gardé, et tout le monde lit le même.

## Ce que le Moteur garantit

Le Moteur ne se résume pas à une bibliothèque de formules. Il tient cinq promesses, et chacune a ses mécanismes, décrits dans les chapitres qui suivent.

| Promesse | Ce qu'elle veut dire | Chapitres |
|---|---|---|
| **Un calcul, un endroit** | Une formule est écrite une fois et sert partout, dans la base comme dans le serveur. | 7 et 18 |
| **Jamais deux fois pour rien** | Un résultat est gardé tant que rien de ce qu'il a lu n'a changé. | 8 |
| **Des données qui se tiennent** | Une donnée incohérente est refusée à l'entrée, par la base elle-même. | 9 et 17 |
| **Tout est réglable** | Seuils, formules, listes et textes se changent sans toucher au code. | 6 et 18 |
| **Un moteur qui se connaît** | Le Moteur tient la liste de ses tables, de ses calculs et de ses règles, et sait la vérifier. | 5 et 24 |

La dernière promesse surprend souvent. Elle est pourtant ce qui permet les quatre autres : pour savoir qu'un résultat est périmé, il faut savoir ce qu'il a lu ; pour refuser une donnée, il faut connaître la règle. Le Moteur commence donc par se décrire lui-même.

## Sa place dans le site

Le Moteur est tout en bas. Rien de ce qui se trouve au-dessus n'est nécessaire à son fonctionnement, et tout ce qui se trouve au-dessus s'appuie sur lui.

{{figure: place-du-moteur | La place du Moteur dans RJS Forecast. :: Les demandes descendent des écrans vers le Moteur, les chiffres remontent. Le cadre bleu est le sujet de ce manuel.}}

De haut en bas, une demande traverse les écrans, puis CHUB, la porte unique entre les écrans et le serveur, puis les modules du site, où vivent les règles métier. Elle arrive enfin au Moteur, qui a deux couches. La première à la recevoir est le **m_shell**, écrit en JavaScript. La seconde est dans la base de données : ce sont les **objets `M_`**, qui portent les données techniques, les règles et les calculs. À côté d'eux, un petit groupe de tables contient le **programme** : ce que le site a choisi de régler autrement que d'origine.

Le site possède un second moteur, le Moteur de Financement, construit sur le même modèle pour tout ce qui touche aux enveloppes. Il a son propre manuel, qui suit le même plan que celui-ci.

:::detail Clés Pivots `PF-*` (section)
`PF-J1S-0001..PF-J1S-0803` (03d_J1_m_shell) — Onglet(s) : `03d_J1_m_shell`.
:::

## Ce que le Moteur ne fait pas

Connaître les limites d'une pièce évite de lui demander ce qu'elle ne sait pas faire.

- **Il ne connaît pas le métier.** Le Moteur sait ce qu'est une série de dates, un cycle ou une enveloppe. Il ne sait pas ce qu'est un loyer. Le sens vient des modules, qui le branchent sur leurs données (chapitre 14).
- **Il n'affiche rien.** Aucune couleur, aucun bouton, aucune mise en page. Il donne des valeurs et, au plus, un niveau : bas, moyen, haut.
- **Il ne décide pas à la place de la personne.** Il peut dire qu'une enveloppe est à risque. Il ne la réduit pas de lui-même.

:::retenir
Les écrans demandent, les modules donnent le sens, le Moteur calcule. Un chiffre affiché par le site a toujours été produit à un seul endroit.
:::

:::detail
**Dans le dépôt :** `docs/socle/MOTEUR-M-EXT.md` pour le cahier des charges d'origine et `docs/socle/MANUEL-TECHNIQUE-MOTEUR.md` pour le manuel technique. **Dans le code :** `m_moteur/base-de-donnees/`, `m_moteur/api/` et `m_moteur/shared/`.
:::
