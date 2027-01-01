---
titre: Pilotage Programme
chapeau: Le poste de commande du développement et de l'exploitation : projets, livrables, décisions, tickets et savoir.
---
| Famille | Écran | Contenu |
|---|---|---|
| Pilotage | `/programme` | La synthèse : solde prévu et capital du cycle, avancement, argent des projets, points à traiter en priorité |
| Pilotage | `/programme/projets` | Projets, avec enveloppe, réglé, engagé et échéance ; chaque projet a sa page |
| Pilotage | `/programme/gouvernance` | Livrables et leur validation, preuves, écarts, risques et décisions |
| Pilotage | `/programme/portail` | Les outils et l'état de chacun |
| Opérations | `/programme/exploitation` | Tâches planifiées |
| Opérations | `/programme/tickets` | Demandes et incidents suivis |
| Opérations | `/programme/connaissance` | Articles, avec leurs versions |
| Finances | `/programme/gestion` | La situation du cycle, puis prévisions, budget récurrent, mouvements, capital et calendrier |
| Projets financés | `/programme/gestion/projets` | Projets financés, leur budget et leurs tâches ; règlements par cycle |
| Cycles | `/programme/gestion/cloture` | Clôture du cycle et bilans |
| Réglages | `/programme/equipe` | Membres, rôles et invitations |
| Réglages | `/programme/regles` | Règles de l'argent, des cycles, des tickets et des contrôles |

Les onglets montrent les outils de la famille ouverte ; les autres familles s'ouvrent depuis le bandeau. Les anciennes adresses `/programme/livrables` et `/programme/decisions` mènent à la gouvernance.

Les familles Finances, Projets financés et Cycles reproduisent les écrans de {{MA-01 § 1}} sur les données de la jambe 2, avec les mots d'une équipe projet : capital pour patrimoine, réserve pour épargne, fonctionnement pour quotidien. Quelques phrases écrites par les services communs gardent les mots d'origine. Ces familles sont provisoires : Programme en reprend peu à peu les fonctions.

Les projets et les tâches sont les mêmes des deux côtés : ouverts dans Projets financés, ils se suivent dans Pilotage, et l'inverse. Un projet n'a pas d'état à saisir, il se déduit de ses tâches. Retirer une tâche d'un projet ne l'efface pas.

Les points à traiter sont classés du plus pressant au moins pressant : budget dépassé, accord demandé, jalon en retard, risque critique, tâche en retard, décision à prendre, livrable à valider. Chacun ouvre l'endroit où il se règle. Un projet sans budget affiche « Sans budget », jamais zéro.

:::note Retrouver et signaler
⌘K cherche dans toute l'exploitation : outils, projets, tâches, livrables, risques, tickets et articles. « Signaler » ouvre un événement depuis l'outil affiché, sans changer d'écran. Les deux sont aussi dans Exploitation et la Forge.
:::

Il appelle cinq services de la jambe 2 (savoir, états des outils, gouvernance, tickets et maintien) et le Financement, qui tient l'enveloppe de chaque projet.

Programme se partage en équipe. Un pilote ouvre l'équipe, invite un membre et lui transmet le code affiché ; la personne le saisit sur la même page, avec son compte. Le rôle décide de ce que chacun peut modifier. Voir {{DA-01 § 2}}.

Les règles de Programme ne valent que pour la jambe 2 : les changer laisse la jambe 1 comme elle est. Le lien « Réglages » du bas du menu, lui, mène aux réglages du site entier.

Les articles et les pièces peuvent citer un fichier de cette documentation. Un ancien nom de document est redirigé vers le document V3 qui le remplace.
