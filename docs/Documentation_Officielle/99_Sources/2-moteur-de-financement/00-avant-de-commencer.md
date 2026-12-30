---
titre: Avant de commencer
chapeau: Comment ce manuel est construit, ce qu'il doit à celui du Moteur du site, et l'exemple qui le traverse.
---
## Deux manuels, un seul plan

Le Moteur de Financement a été construit sur le modèle du Moteur du site. Son manuel aussi. Les deux documents ont le même plan, et un chapitre y porte le même numéro : pour voir d'où vient une idée du chapitre 8, il suffit d'ouvrir le chapitre 8 de RJSF-MR-01.

Le Moteur du site reste la référence. C'est chez lui que les mécanismes sont nés, et c'est lui qui a donné l'image de la voiture. Ce manuel le rappelle de temps en temps, puis s'attarde sur ce qui est propre au financement.

Il se lit d'un bout à l'autre. Les listes complètes et les explications très longues sont destinées aux manuels et aux classeurs, cités à la fin de chaque chapitre. Au 30 décembre 2026, les classeurs RJSF-RP-02, RJSF-RP-03 et RJSF-RP-04 et le rapport RJSF-RA-01 ne sont pas encore parus : en attendant, le code cité à côté fait foi. Pour signaler une remarque, il suffit de citer le document et la section, par exemple « MR-02, 7.3 ».

## Les signes employés

Un nom de pièce est écrit dans une police à chasse fixe, et sa couleur dit à qui elle appartient.

| Couleur | Famille | Exemple |
|---|---|---|
| Vert d'eau | Une pièce du Moteur de Financement | `F_EXT_4_envelopes` |
| Bleu | Une pièce du Moteur du site | `M_FUNC_jauge_niveau` |
| Ambre | Une table du programme du Moteur du site | `REG_parameters` |
| Gris | Tout le reste : modules, procédures de section, fichiers | `PROC_FN_enveloppes` |

Quand une pièce a un modèle dans le Moteur du site, les deux noms sont parfois donnés ensemble. Cette **double référence** se lit de gauche à droite, la pièce d'ici puis son origine : [[F_versions <- M_versions]].

Aux encadrés du premier manuel (dans la voiture, un exemple, à retenir, où trouver le détail) s'en ajoute un.

:::origine
Il rappelle d'où vient un mécanisme et dit ce que le Moteur de Financement en a gardé ou changé.
:::

L'encadré hachuré « État du branchement » signale un passage qui décrit la façon dont ce moteur est branché **aujourd'hui** dans le site. Ce branchement a changé deux fois en décembre 2026 : ces encadrés donnent son état au 30 décembre. S'il change encore, ils seront à relire en premier, avec les chapitres 19 et 23. L'annexe B en donne la liste.

## Léa et son vélo

L'exemple est toujours le même. Léa, une personne imaginaire, veut s'acheter un vélo. Le 25 novembre 2026, elle ouvre une enveloppe de 600 € et la répartit : 350 € pour le cadre, 150 € pour les roues. Il lui reste 100 € à attribuer. Un mois plus tard, elle a payé 200 € d'acompte sur le cadre, prévoit d'en régler encore 130, et prévoit 150 € pour les roues.

Son budget suit ses paies : la période en cours va du 25 décembre 2026 au 24 janvier 2027.

Léa et ses chiffres sont inventés. Les montants donnés dans les exemples ont été calculés par les vraies formules du moteur ; les états et les dates suivent les règles écrites dans son code.

## Quelques mots utiles dès maintenant

- **Enveloppe** : de l'argent mis de côté pour une chose précise.
- **Cible** : ce que l'enveloppe finance. Un projet, une tâche, un vélo : le moteur n'a pas besoin de le savoir.
- **Sous-élément** : une partie de la cible, avec sa part de l'enveloppe. Ici, le cadre et les roues.
- **Hôte** : le logiciel dans lequel le moteur est monté. Pour nous, c'est RJS Forecast.
- **Organe** : l'une des dix fonctions du moteur, de F1 à F10.

Les autres termes sont définis au fil du texte et repris dans le lexique (annexe A).
