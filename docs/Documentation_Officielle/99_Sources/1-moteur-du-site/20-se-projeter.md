---
titre: Se projeter, signaler, guider
chapeau: Les derniers services du Moteur Forecast vivent entièrement dans le m_shell. Ils regardent loin devant, résument une situation en un signe et disent par où continuer.
image: le navigateur de bord, qui estime l'arrivée, signale les embouteillages et propose la suite
pieces: `m_simulateur.mjs`, `m_signaux.mjs`, `m_hierarchie.mjs`, `m_calendrier/`
---
## Pourquoi pas dans la base

Les calculs vus jusqu'ici partent de données enregistrées et donnent un résultat que l'on garde. Ceux de ce chapitre sont différents. Ils répondent à une question posée sur le moment, « et si je mettais 150 € au lieu de 100 € ? », ou résument des chiffres déjà calculés. Il n'y a rien à enregistrer ni à relire plus tard. Le serveur s'en charge donc directement, avec des fonctions qui ne touchent jamais à la base.

C'est l'organe M10, le seul à n'avoir aucune pièce dans PostgreSQL.

## Le simulateur : où cela mène

Le simulateur prend un point de départ, un rendement, une inflation, un apport régulier et des objectifs. Il avance année après année et dit ce que l'on aura, et ce que cela vaudra vraiment.

{{figure: simulateur | L'épargne de Léa sur dix ans, calculée par `m_simulerTrajectoire`. :: Départ 3 000 €, apport de 100 € par mois, rendement de 3 %, inflation de 2 %. En 2030, elle paie un voyage de 4 000 € d'aujourd'hui, qui lui en coûtera alors 4 330.}}

Deux courbes, parce que la même somme ne vaut pas la même chose. En 2036, Léa aura 12 618 € sur son compte. Avec la hausse des prix, ils achèteront ce que 10 352 € achètent aujourd'hui. Le Moteur montre toujours les deux.

Les objectifs sont de deux sortes. Certains **consomment** : le voyage est payé, l'argent est parti. D'autres **réservent** : une épargne de précaution reste sur le compte, mais n'est plus disponible pour la suite. Pour chacun, le simulateur donne l'une de ces réponses.

| Réponse | Ce qu'elle veut dire |
|---|---|
| Financé | Tout le montant sera là à la date voulue |
| Partiel | Une partie seulement |
| Non financé | Rien ne sera disponible à cette date |
| Hors de l'horizon | La date est au-delà de la période simulée |
| Inconnu | Le point de départ n'est pas renseigné |

La dernière ligne suit la règle du chapitre 7. Sans montant de départ, le simulateur ne suppose pas zéro. Il répond qu'il ne sait pas.

Il compte aussi les actifs. La voiture de Léa perd de la valeur pendant que son épargne en gagne, et la valeur de la voiture à chaque date vient du même calcul que `M_FUNC_valeur_actif` dans la base (chapitre 13).

:::detail Clés Pivots `PF-*` (section)
`m_simulerTrajectoire` (`PF-J1S-0498` · `PF-J2S-0596`) ; `M_FUNC_valeur_actif` (`PF-J1M-0429` · `PF-J2M-0440`) — Onglet(s) : `03d_J1_m_shell`, `04d_J2_m_shell`, `03e_J1_Moteur1_public`.
:::

## La météo : résumer en un signe

Un écran peut avoir vingt indicateurs. Certains vont bien, d'autres demandent un regard, deux sont en alerte. La personne, elle, veut d'abord savoir si elle doit s'inquiéter.

{{figure: meteo | Vingt signaux, un seul signe. :: Chaque signal a un état ; le Moteur les compte et en tire un niveau.}}

Le seuil de l'orage, deux alertes, est un réglage du site. Et l'état « inconnu » compte comme un point à regarder : ne pas savoir n'est pas la même chose qu'aller bien.

## Le parcours : par où continuer

Quand plusieurs choses restent à faire, laquelle proposer d'abord ? Le Moteur reçoit des étapes, l'état de chacune et un ordre de priorité. Il rend la première qui est encore à faire. La règle est modeste, mais elle est la même partout : deux écrans ne peuvent pas proposer deux suites différentes.

## La hiérarchie : ce que disent les enfants

Un projet n'a pas d'état propre. Il a celui que lui donnent ses tâches.

- Une tâche en cours suffit à dire que le projet est actif.
- Toutes terminées, il est terminé.
- Toutes à faire, il est planifié.
- Une tâche bloquée, sans aucune en cours, le met en pause.

Le Moteur applique ces règles sans savoir ce qu'est une tâche : on lui donne la liste des états et leur sens. Il additionne aussi les heures en centièmes entiers, si bien que 1,1 heure et 2,2 heures font exactement 3,3 heures, ce que les nombres à virgule des ordinateurs ne garantissent pas.

## Le calendrier : une seule mécanique, plusieurs vues

Le calendrier, lui, appartient à l'organe du temps (M6). Sa partie JavaScript ne connaît aucun module. Elle lit une **configuration** qui lui dit quelle sorte d'objet regarder, quel champ contient la date, lequel sert de titre, ce qui est terminé, ce qui se répète et quelle action permet de déplacer un événement.

Un calendrier du budget et un calendrier des projets sont donc deux configurations du même code. Chaque module livre la sienne, et elle se règle ensuite depuis l'administration : les sources montrées, ce qui s'affiche au départ, ce que chacun peut changer.

:::retenir
Ces services ne gardent rien et n'écrivent rien. Ils prennent des chiffres sûrs, répondent à une question, et disent franchement quand ils ne savent pas.
:::

:::detail
**Dans le code :** `api/src/moteur/m_services/`, fichiers `m_simulateur.mjs`, `m_signaux.mjs`, `m_hierarchie.mjs` et dossier `m_calendrier/`. **Qui s'en sert :** le module Patrimoine pour les projections, BPM pour la météo et le parcours, Core pour la hiérarchie. **À lire aussi :** `docs/calendar/INSTANCES.md`.
:::

:::detail Clés Pivots `PF-*` (section)
`m_simulateur.mjs` (`PF-J1S-0498` · `PF-J2S-0596`) ; `m_signaux.mjs` (`PF-J1S-0467` · `PF-J2S-0565`) ; `m_hierarchie.mjs` (`PF-J1S-0490` · `PF-J2S-0588`) — Onglet(s) : `03d_J1_m_shell`, `04d_J2_m_shell`.
:::
