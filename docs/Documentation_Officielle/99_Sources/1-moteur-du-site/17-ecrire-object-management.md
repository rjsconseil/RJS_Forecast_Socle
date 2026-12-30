---
titre: Écrire : Object Management
chapeau: Toutes les écritures du site passent par le même guichet. Il vérifie la demande, l'exécute, en garde la trace, et sait reconnaître une demande déjà traitée.
image: la pédale et ses sécurités, qui transmettent une intention et la vérifient avant d'agir
pieces: `m_om.mjs`, `M_EXT_L_muter`, `M_EXT_G_*`, `M_EXT_H_*`, `SY_creation_requests`, `M_journal`, `M_objet_meta`
---
## Un guichet unique

Créer une dépense, renommer un projet, clôturer un cycle : ces gestes n'ont rien en commun pour la personne. Pour le Moteur, ils ont tout en commun. Chacun doit vérifier que l'objet existe et qu'il appartient au bon profil, qu'il n'a pas changé entre-temps, que les valeurs sont permises. Chacun doit laisser une trace.

Le module **Object Management**, livré avec le Moteur, fait ce travail pour tous. Un module métier décrit l'intention, « ajouter cette dépense à ce budget ». Object Management s'occupe du reste.

{{figure: commande | Ce que traverse une commande. :: Les contrôles viennent d'abord, l'écriture ensuite. Un refus à n'importe quelle étape laisse les données telles qu'elles étaient.}}

## Un identifiant, une révision, une origine

Tout objet du site porte quelques champs que le Moteur tient lui-même, et qu'aucun module ne peut écrire.

| Champ | À quoi il sert |
|---|---|
| `id` | Un nom unique et définitif, dont le début dit la sorte : `prj_…` pour un projet, `env_…` pour une enveloppe |
| `revision` | Un compteur, qui vaut 1 à la naissance et avance à chaque modification |
| `createdAt`, `updatedAt` | Les dates de création et de dernière modification |
| `provenance` | La commande qui a créé l'objet, et quand |
| `lastChange` | La dernière commande qui l'a modifié |

Un objet d'un autre profil et un objet qui n'existe pas donnent la même réponse : introuvable. On ne peut donc pas deviner, en essayant des identifiants, ce que quelqu'un d'autre possède.

:::detail Clés Pivots `PF-*` (section)
`provenance` (`PF-IFS-0618`) — Onglet(s) : `01c_IFACE_Socle_Front`.
:::

## Le carnet de reçus

Léa valide un achat dans le train. Le réseau coupe. La demande est-elle arrivée ? Le téléphone n'en sait rien, alors il la renvoie. Sans précaution, l'achat serait compté deux fois.

Chaque demande de création porte donc une clé, tirée une seule fois par l'écran. Quand elle est traitée, le Moteur range dans `SY_creation_requests` un reçu : la clé, une empreinte du contenu et la réponse donnée.

- **Même clé, même contenu.** La demande a déjà été traitée. Le Moteur rend la réponse d'origine et ne crée rien.
- **Même clé, autre contenu.** Quelque chose ne va pas. Le Moteur refuse plutôt que de deviner.
- **Clé inconnue.** C'est une vraie nouvelle demande.

Les reçus sont gardés trente jours, bien plus qu'il n'en faut à un téléphone pour retrouver le réseau. Cette table fait partie du programme du Moteur (chapitre 6), même si elle n'est pas un réglage.

:::detail Clés Pivots `PF-*` (section)
`SY_creation_requests` (`PF-J1M-0619` · `PF-J2M-0675`) — Onglet(s) : `03e_J1_Moteur1_public`, `04e_J2_Moteur2_Prg_Ops`.
:::

## Ne pas effacer le travail d'un autre

Deux personnes ouvrent la même fiche, à la révision 4. La première change le nom et enregistre : la fiche passe à la révision 5. La seconde change le montant et enregistre à son tour, en annonçant qu'elle a lu la révision 4.

Le Moteur compare, voit l'écart et refuse avec le code `STALE_VERSION`. Sa réponse contient l'objet à jour. L'écran peut donc montrer ce qui a changé et proposer de recommencer. Rien n'est écrasé en silence.

## Les gardes et les suites

Certaines règles appartiennent au métier, pas au Moteur. Une tâche qui porte de l'argent de son projet ne peut pas partir vers un autre. Le module qui connaît cette règle la branche sur un piston de **garde**, dont le nom commence par `M_EXT_G_`. D'autres modules ont quelque chose à faire après l'écriture : quand un projet change de nom, son budget le suit. Ils se branchent sur un piston de **suite**, `M_EXT_H_`.

Le levier `M_EXT_L_muter` met tout cela dans l'ordre, toujours le même :

1. retrouver l'objet visé et vérifier qu'il appartient au profil ;
2. comparer la révision annoncée à la révision réelle ;
3. contrôler les champs, un par un, selon leur description ;
4. interroger les gardes, dont une seule suffit à refuser ;
5. écrire ;
6. exécuter les suites, dans la même transaction.

Un module gagne beaucoup à passer par ce levier : il n'écrit que sa règle, et les cinq autres étapes lui sont offertes.

## L'audit : pas de changement clandestin

Avant de confirmer, le Moteur compare ce qui a réellement changé dans le brouillon avec ce que la commande a déclaré. Un objet modifié sans avoir été annoncé, un objet qui disparaît, un champ technique touché à la main : la commande est refusée avec le code `UNTRACKED_WRITE`.

Ce contrôle n'est pas destiné à la personne. Il protège contre une erreur de programmation, et il la montre tout de suite plutôt que des mois plus tard.

:::attention Un objet métier ne se supprime pas
Aucune commande ne fait disparaître une dépense ou un projet. On les annule, on les archive ou on les clôture : ils changent d'état. C'est ce qui permet au journal et aux bilans de rester vrais.
:::

## Le journal et l'inspecteur

Chaque commande confirmée ajoute une ligne à `M_journal` : quand, quelle commande, pour quel profil, quels objets créés et modifiés. Le journal répond à la question « que s'est-il passé ? » sans qu'aucun module ait eu à y penser. Par défaut, toutes les lignes sont conservées ; une politique de rétention optionnelle (`moteur.journalRetentionJours`, `0` par défaut ou `≥ 7` jours) permet au travail de la nuit d'alléger les anciennes entrées via `M_PROC_archiver_journal` (avec mode simulation `dry_run`).

L'inspecteur, lui, répond à « tout va-t-il bien ? ». Il parcourt les objets et vérifie que chaque identifiant est unique, que chaque lien mène quelque part et que chaque reçu retrouve les objets qu'il annonce. Il sait aussi exporter l'ensemble, avec une empreinte de contrôle pour chaque fichier.

:::retenir
Une seule porte pour écrire. Elle vérifie avant, note après, et répond la même chose quand on lui répète la même demande.
:::

:::detail
**Dans le code :** `api/src/moteur/m_objets/m_om.mjs` pour les commandes, `m_inspecteur.mjs` pour l'inspection. **Les états permis :** chapitre 9. **Les gardes et les suites branchées aujourd'hui :** RJSF-RP-01, sorte « piston ». **À lire aussi :** `docs/socle/integrite-des-commandes.md`.
:::

:::detail Clés Pivots `PF-*` (section)
`M_journal` (`PF-J1M-0596` · `PF-J2M-0652`) ; `moteur.journalRetentionJours` (`PF-J1N-0046` · `PF-J2N-0708`) ; `api/src/moteur/m_objets/m_om.mjs` (`PF-J1M-0002` · `PF-J2M-0002`) ; `m_inspecteur.mjs` (`PF-J1M-0001` · `PF-J2M-0001`) — Onglet(s) : `03e_J1_Moteur1_public`, `04e_J2_Moteur2_Prg_Ops`, `03c_J1_Socle_N0_N2`.
:::
