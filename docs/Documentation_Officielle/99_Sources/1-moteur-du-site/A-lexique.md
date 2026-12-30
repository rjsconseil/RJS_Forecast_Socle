---
titre: Lexique
chapeau: Les mots du Moteur, dans le sens que leur donne ce manuel. Le nombre à droite est le chapitre qui les explique.
---
| Terme | Définition | Ch. |
|---|---|--:|
| **Agrégat** | Une formule appliquée à chaque ligne d'une liste, dont on additionne les résultats | 7 |
| **Ancrage** | Le jour où commence une période, par exemple le 25 | 10 |
| **Aperçu** | Une vraie commande, exécutée puis annulée, pour montrer son effet sans l'enregistrer | 16 |
| **Application** | Un module de niveau 3, qui donne un usage au site : BPM, Budget Famille, Financement | 15 |
| **Audit** | La comparaison, avant de confirmer, entre ce qu'une commande a changé et ce qu'elle a déclaré | 17 |
| **Branche** | Le bout de SQL par lequel un module remplit un emplacement de l'étage 0 | 14 |
| **Brouillon** | Une copie privée des données, sur laquelle travaille une commande | 16 |
| **Bus CHUB** | La partie du m_shell qui lit une demande et l'envoie au bon module | 19 |
| **Cartographie** | Dans l'image de la voiture : le programme du Moteur | 2 |
| **Catalogue** | Une table où le Moteur décrit une partie de lui-même ou du site | 5 |
| **Cible** | Ce que finance une enveloppe : un projet, une tâche, un lot… | 12 |
| **Clôture** | Le geste qui termine un cycle, fige ses chiffres et ouvre le suivant | 11 |
| **Commande** | Une demande d'écriture. Elle réussit entièrement ou ne change rien | 17 |
| **Compteur de version** | Un nombre par profil et par table, qui avance à chaque écriture | 8 |
| **Contexte** | Ce qui suit une demande sans que la personne le voie : module en cours, application, révision lue | 15, 19 |
| **Cycle** | Une période de budget ancrée sur une date de la vie, souvent la paie | 11 |
| **Dépassement** | Une somme demandée au-delà du plafond d'une enveloppe ; accordé, il l'augmente | 12 |
| **Disponible** | Ce qu'on peut encore attribuer dans une enveloppe : le plafond moins les parts | 12 |
| **Empreinte** | Un code court qui change dès que change ce qu'il résume : les entrées d'un calcul, les fichiers d'installation | 8, 22 |
| **Engagé** | Ce qui est payé et ce qui est prévu, ensemble | 12 |
| **Enveloppe** | Une somme réservée à un usage, avec une date et une source | 12 |
| **Étage** | Le rang d'un piston SQL. Un étage ne lit que des étages plus bas | 14 |
| **État** | La situation d'un objet, choisie dans une liste fermée | 9 |
| **Forecast** | La partie du Moteur faite pour prévoir | 3 |
| **Formule** | Une règle de calcul écrite en clair, que l'on peut changer sans développement | 7 |
| **Garantie** | Une règle posée dans la base, qu'aucune écriture ne peut contourner | 9 |
| **Garde** | Un branchement qui peut refuser une écriture | 14, 17 |
| **Général** | La partie du Moteur adaptable à toute application | 3 |
| **Instantané** | La photographie des chiffres d'un cycle, prise à sa clôture | 11 |
| **Interface** | Un ensemble d'écrans. Plusieurs peuvent exister, une seule est active | 18 |
| **Jauge** | Un pourcentage traduit en niveau : bas, moyen, haut, proche, dépassé | 13 |
| **Journal** | La suite des commandes confirmées, gardée dans `M_journal` | 17 |
| **Lecture nommée** | Un tableau calculé par la base, que l'on demande par son nom | 18 |
| **Levier** | Une fonction qui actionne un geste complet du Moteur, comme écrire ou clôturer | 14 |
| **m_shell** | La couche JavaScript du Moteur, qui entoure la base et l'actionne | 3 |
| **Migration** | La déclaration qui explique comment une ancienne forme de données devient la nouvelle | 22 |
| **Modèle** | Le texte d'un calcul avant que ses `@formule` soient remplacées | 7 |
| **Module** | Un morceau du site qui a un sujet, un niveau et une déclaration | 15 |
| **Niveau** | La place d'un module, de 0 à 3. On ne s'appuie que sur son niveau ou plus bas | 15 |
| **Object Management** | Le guichet par lequel passent toutes les écritures | 17 |
| **Occurrence** | Une échéance d'une série | 10 |
| **Organe** | Une des dix fonctions du Moteur, de M1 à M10 | 3 |
| **Part** | Ce qu'une enveloppe attribue à l'un de ses sous-éléments | 12 |
| **Partition** | Les données d'un profil, avec leur révision | 16 |
| **Piston** | Un emplacement prévu pour brancher un module. Son nom commence par `M_EXT_` | 14 |
| **Plafond** | La limite d'un poste sur un cycle, ou d'une enveloppe | 12, 13 |
| **Point** | Ce qui mérite un regard avant de clôturer | 11 |
| **Portée** | Pour un module : ce qu'il a le droit de voir. Pour un réglage : à qui il s'applique | 6, 15 |
| **Poste** | Une ligne de budget : courses, transport, loisirs | 13 |
| **Procédure** | Un calcul complet, que le Moteur fabrique à partir d'une déclaration | 8 |
| **Profil** | La personne à qui appartiennent les données | 16 |
| **Programme** | Les six tables qui portent les choix faits pour le site, à côté des pièces | 6 |
| **Rang** | Le numéro d'une période. Deux périodes qui se suivent ont des rangs qui se suivent | 10 |
| **Reçu** | La trace d'une demande de création déjà traitée | 17 |
| **Réglage** | Une valeur que l'on peut changer sans développement | 6 |
| **Report** | La décision de revoir un point dans un cycle à venir | 11 |
| **Révision** | Le compteur d'un objet ou d'une partition, qui avance à chaque changement | 16, 17 |
| **Section** | Une partie du site, reconnue à son préfixe : `MB_`, `CL_`, `PT_`… | 4 |
| **Série** | Une dépense ou une recette qui se répète | 10 |
| **Signature** | Le nom par lequel une application se fait reconnaître des services | 18 |
| **Suite** | Un branchement exécuté après une écriture, dans la même transaction | 14, 17 |
| **Taxonomie** | La liste des postes : ceux d'usine et ceux qu'une personne ajoute | 13 |
| **Traducteur** | Un branchement qui fait correspondre les mots du Moteur et ceux du site | 14 |
| **Traitement** | Une fonction de calcul dont le modèle contient des formules | 7 |
| **Transaction** | Un groupe d'opérations qui réussit ou échoue en entier | 16 |
| **Transition** | Un passage permis d'un état à un autre | 9 |
| **Valeur d'usine** | La valeur d'un réglage ou d'une formule livrée avec le Moteur | 6 |

:::detail Clés Pivots `PF-*` (section)
`M_journal` (`PF-J1M-0596` · `PF-J2M-0652`) — Onglet(s) : `03e_J1_Moteur1_public`, `04e_J2_Moteur2_Prg_Ops`.
:::
