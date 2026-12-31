---
titre: Avant de commencer
chapeau: Comment ce manuel est construit, les signes qu'il emploie et l'exemple qui le traverse.
---
## Comment le lire

Ce manuel se lit d'un bout à l'autre. Il part de l'idée la plus simple, à quoi sert le Moteur, et ajoute une pièce à la fois. Chaque chapitre commence par une phrase qui résume ce qu'il apporte, suivie d'un bandeau qui dit où l'on se trouve dans l'image de la voiture et quelles pièces sont en jeu.

Les explications longues sur un point précis et les listes complètes ne sont pas ici. Elles sont destinées aux manuels et aux classeurs qui accompagneront ce document. À la fin de chaque chapitre, un encadré « Où trouver le détail » indique les fichiers du code et les classeurs à ouvrir pour aller plus loin. Au 31 décembre 2026, les classeurs RJSF-DD-01, RJSF-RP-01, RJSF-RP-03 et RJSF-RP-04, le relevé RJSF-RE-01, le rapport RJSF-RA-01 et le manuel RJSF-MR-03 ne sont pas encore parus : en attendant, le code cité à côté fait foi.

Les chapitres et leurs sections sont numérotés. Pour signaler une remarque, il suffit de citer le document et la section, par exemple « MR-01, 7.3 ».

## Les signes employés

Un nom de pièce est écrit dans une police à chasse fixe, et sa couleur dit à qui elle appartient.

| Couleur | Famille | Exemple |
|---|---|---|
| Bleu | Une pièce du Moteur du site | `M_FUNC_gauge_level` |
| Ambre | Une table du programme du Moteur | `REG_parameters` |
| Vert d'eau | Une pièce du Moteur de Financement | `F_EXT_4_envelopes` |
| Gris | Tout le reste : modules, procédures de section, fichiers | `PROC_MB_postes` |

Quatre encadrés reviennent souvent.

:::image
Il replace la notion dans la voiture, l'image qui sert de fil à tout le manuel (chapitre 2).
:::

:::exemple
Il suit Léa, une personne imaginaire dont le budget sert d'exemple.
:::

:::retenir
Il garde la phrase à emporter si l'on ne devait en garder qu'une.
:::

:::detail
Il donne les fichiers, les tables et les classeurs où le sujet est traité jusqu'au bout.
:::

Un cinquième encadré, hachuré et titré « État du branchement », signale un passage qui décrit la façon dont le Moteur de Financement est branché aujourd'hui dans le site. Ce sont les seuls passages à reprendre le jour où ce branchement changera ; l'annexe B en donne la liste.

## Léa, l'exemple du manuel

Les exemples suivent toujours la même personne. Léa tient son budget de paie en paie. Sa paie de 2 500 € arrive le 25 du mois, donc son cycle va du 25 au 24 du mois suivant ; elle a commencé le 25 septembre 2026. Son loyer de 900 € part le 31. Elle se fixe un plafond de 400 € pour les courses, met de côté une enveloppe de 600 € pour acheter un vélo, et possède une voiture qu'elle évalue à 10 000 €.

Léa et ses chiffres sont inventés. Les résultats donnés dans les exemples, eux, ont été calculés par les vraies fonctions du Moteur : aucun n'a été arrondi ni reconstitué à la main.

## Quelques mots utiles dès maintenant

- **Profil** : la personne à qui appartiennent les données. Chaque profil a les siennes, séparées de celles des autres.
- **Partition** : l'ensemble des données d'un profil. Il existe aussi une partition commune, qui porte les réglages du site.
- **Objet** : une chose que le site garde, comme un mouvement, un projet ou une enveloppe. Chaque objet a un identifiant et un numéro de révision.
- **Lecture** : un tableau de chiffres calculé par la base et prêt à être affiché.
- **Commande** : une demande d'écriture. Elle réussit entièrement ou ne change rien.

Les autres termes sont définis au fil du texte et repris dans le lexique (annexe A).

:::detail Référentiel des Clés Pivots `PF-*` (Cartographie Plateforme)
Ce document dépend de **RJSF-DA-00** et se réconcilie par Clé Pivot `PF-*` avec le classeur `00_PILOTAGE-REVUE-PLATEFORME-FORECAST.xlsx` (`98_Travail/Plateforme_Forecast/`). Plages principales couvertes : `PF-J1M-0001..PF-J1M-1625` (03e_J1_Moteur1_public) ; `PF-J1S-0001..PF-J1S-0803` (03d_J1_m_shell) ; `PF-J2M-0001..PF-J2M-1977` (04e_J2_Moteur2_Prg_Ops) ; `PF-J2S-0001..PF-J2S-1087` (04d_J2_m_shell).
:::
