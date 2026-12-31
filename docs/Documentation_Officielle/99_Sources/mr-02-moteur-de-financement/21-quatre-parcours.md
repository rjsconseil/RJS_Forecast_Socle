---
titre: Quatre parcours de bout en bout
chapeau: Une même enveloppe, celle du vélo, suivie pendant trois mois : on l'ouvre, on demande plus, on facture, on renonce. À chaque étape, les pièces des chapitres précédents reprennent leur place.
image: quatre trajets, capot ouvert, pour voir tourner tout ce qui a été décrit
origine: le chapitre 21 de RJSF-MR-01, qui suit de même quatre gestes du site
---
Ces parcours sont vrais dans les deux montages. « L'hôte » désigne celui qui tient les objets : Object Management chez Forecast, l'hôte natif quand le moteur est seul.

## Ouvrir l'enveloppe du vélo

Le 25 novembre, Léa crée son projet et lui réserve 600 €.

{{figure: parcours-ouvrir | L'ouverture d'une enveloppe. :: Les règles du moment sont recopiées avec elle. Changer un réglage demain n'y touchera pas.}}

Trois choses se sont jouées en silence. La clé de demande garantit qu'un double clic ne crée pas deux enveloppes. Les réglages en vigueur ont été recopiés dans l'enveloppe. Et la date d'attribution a été fixée au 25 novembre : une dépense antérieure ne pourra pas la vider.

L'étape 6 est celle des chiffres. Le code ne les calcule pas. Il demande la lecture `envelopes` et rend la ligne telle quelle.

## Demander plus que le plafond

Un mois plus tard, le cadre a été réglé en partie. Les parts font 500 €, il en reste 100 à attribuer. Le 26 décembre, Léa demande 130 € pour un éclairage.

{{figure: parcours-demander | Une demande qui dépasse. :: Le moteur ne refuse pas, et n'accorde pas non plus : il transforme le manque en une question posée au financeur.}}

Le montant du dépassement n'est pas saisi. C'est la base qui le donne : 130 € demandés, 100 € disponibles, il manque 30 €. Le 27 décembre, le financeur accepte. Le plafond passe à 630 €, la demande est accordée dans le même geste, et l'éclairage reçoit sa part de 130 €.

La santé de l'enveloppe change aussi. Elle devient « dépassement accordé à facturer ». Rien n'est cassé, mais quelqu'un doit encore 30 €.

## Facturer le dépassement

Le 10 janvier, Léa tente de facturer. Le moteur refuse et donne la date : le 24 janvier, dernier jour du cycle. Elle revient ce jour-là.

{{figure: parcours-facturer | La facturation des dépassements échus. :: Une seule commande traite tout ce qui est échu, enveloppe par enveloppe.}}

Le montant de l'enveloppe passe de 600 à 630 €. Le plafond, lui, reste à 630 € : il comptait déjà le dépassement. L'enveloppe est de nouveau « saine ».

## Renoncer

En février, Léa trouve un vélo d'occasion et renonce au projet. Elle ouvre l'aperçu, qui n'écrit rien, puis confirme.

{{figure: parcours-abandonner | L'abandon, de l'aperçu à la confirmation. :: L'aperçu et l'abandon emploient le même plan. Ce que Léa a lu est ce qui est fait.}}

L'enveloppe est ramenée aux 200 € déjà payés. Les 430 € restants retournent à leur source. Le bilan de l'abandon est gardé avec l'enveloppe, et la cible, le projet, est prévenue pour se mettre à jour à son tour.

Si Léa change d'avis, elle pourra reprendre l'enveloppe. Elle repartira de 200 €, pas de 630 : l'argent rendu a pu servir ailleurs.

:::retenir
Quatre gestes, un seul chemin : l'appelant demande, l'organe décide, l'hôte écrit, la base calcule, la cible est prévenue.
:::

:::detail
**Pour refaire ces parcours :** le test `api/test/f-moteur-scenario.test.mjs` suit une histoire du même genre, sur une base d'essai. **Les chiffres** de ce chapitre ont été calculés avec les formules livrées par le moteur.
:::
