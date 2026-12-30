---
titre: Assembler les modules
chapeau: Au démarrage, le m_shell lit la déclaration de chaque module, vérifie qu'elle tient debout et les relie entre eux. Ensuite, un module ne reçoit que ce qu'il a demandé.
image: le faisceau de câbles, où chaque fiche n'entre que dans sa prise
pieces: `m_creerMoteur`, `m_registre.mjs`, `m_portee.mjs`, `m_contexte.mjs`, `m_principes.mjs`
---
## De l'autre côté de la base

Les dix chapitres précédents se passaient dans la base. On change maintenant de côté. Le m_shell tourne dans le serveur. Il n'a ni écran ni règle métier. Son travail est de relier : les modules à la base, les demandes aux modules, les réponses aux écrans.

Un **module** est un morceau du site qui a un sujet : le budget, le patrimoine, les cycles. Il y en a quatorze. Treize appartiennent au site. Le quatorzième, Object Management, est fourni par le Moteur lui-même, car il sert à tous (chapitre 17).

:::detail Clés Pivots `PF-*` (section)
`PF-J1S-0001..PF-J1S-0803` (03d_J1_m_shell) — Onglet(s) : `03d_J1_m_shell`.
:::

## Un module se présente

Un module ne commence pas par du code qui s'exécute. Il commence par une déclaration, une fiche qui dit ce qu'il est, ce qu'il possède et de qui il a besoin.

```js
export default {
  id: 'notes', label: 'Notes', level: 2, role: 'transverse',
  dependsOn: ['core'],
  kinds: {
    note: { collection: 'notes', prefix: 'nte', label: 'Note',
            references: { projectId: { kind: 'coreProject', sameUser: true } } },
  },
  setup: (socle) => ({ /* les services offerts aux autres modules */ }),
  routes: (socle) => [ /* les adresses que ce module sait traiter */ ],
};
```

En quelques lignes, ce module imaginaire a tout dit : son nom, son niveau, le module sur lequel il s'appuie, la sorte d'objet qu'il possède et le lien que chaque note garde vers un projet. Les autres rubriques possibles sont ses réglages, ses lectures, ses contrôles, et les pistons `M_EXT_` sur lesquels il se branche.

Le Moteur vérifie la fiche entière avant d'en publier la moindre ligne. Deux modules ne peuvent pas posséder la même collection ni le même préfixe d'identifiant. Un nom ne peut pas commencer par `M_`. Une dépendance doit exister et être déclarée avant. Si une seule règle est enfreinte, le serveur ne démarre pas, et le message nomme le module et la règle.

## Quatre niveaux, un seul sens

Chaque module a un niveau, de 0 à 3. La règle est simple : on ne s'appuie que sur ce qui est au même niveau ou en dessous.

| Niveau | Rôle | Modules |
|---|---|---|
| **3** | Les applications, qui donnent un usage au site | BPM, Budget Famille, Financement |
| **2** | Les middlewares, qui portent un métier ou un service commun | Budget, Patrimoine, Cycle, Calendrier, Navigation, Applications, Financement |
| **1** | Le noyau, qui porte les projets et les tâches | Core |
| **0** | Le socle transverse, disponible partout | Users, Administration, Object Management |

Quand une couche basse a besoin d'une information d'en haut, elle ne va pas la chercher. Elle déclare un piston, et la couche haute s'y branche. C'est le même principe que dans la base (chapitre 14). Le dossier d'architecture RJSF-DA-01 décrit chacun de ces niveaux.

:::detail Clés Pivots `PF-*` (section)
`PF-J1A-0001..PF-J1A-2309` (03b_J1_Apps_N3_Demo) ; `PF-J2N-0001..PF-J2N-1006` (04c_J2_MW_N2_Exp_Forge) — Onglet(s) : `03b_J1_Apps_N3_Demo`, `04c_J2_MW_N2_Exp_Forge`.
:::

## Le démarrage

Tout se met en place dans un ordre fixe, car chaque étape a besoin de la précédente.

{{figure: demarrage | Le démarrage du m_shell. :: Si une étape échoue, rien n'est servi : le serveur s'arrête avec un message qui dit quoi faire.}}

La deuxième étape mérite l'attention. Avant de lire la moindre donnée, le m_shell compare la version installée dans la base avec celle de son propre code. Un serveur récent sur une base ancienne, ou l'inverse, est la source d'erreurs les plus difficiles à comprendre. Ici, elles sont impossibles : le serveur refuse d'ouvrir.

:::detail Clés Pivots `PF-*` (section)
`PF-J1S-0001..PF-J1S-0803` (03d_J1_m_shell) — Onglet(s) : `03d_J1_m_shell`.
:::

## La portée : seulement ce qu'on a demandé

Une déclaration n'est utile que si elle est respectée ensuite. Quand un module travaille, il ne reçoit donc pas le m_shell entier. Il reçoit sa **portée** : un objet qui ne contient que ses propres données, les modules qu'il a déclarés et les outils communs.

{{figure: portees | La portée du module Budget. :: Le reste du site existe, mais Budget ne le voit pas. Demander un module non déclaré est une erreur, `LAYER_VIOLATION`, qui dit ce qui manque.}}

Cette règle rend les dépendances visibles. On peut lire la fiche d'un module et savoir, sans ouvrir son code, tout ce qu'il est capable de toucher. Et comme la portée est figée, un module ne peut ni l'agrandir ni la prêter.

:::detail Clés Pivots `PF-*` (section)
`PF-J1S-0001..PF-J1S-0803` (03d_J1_m_shell) — Onglet(s) : `03d_J1_m_shell`.
:::

## Une demande ne se mélange pas avec une autre

Un serveur traite plusieurs demandes en même temps. Celle de Léa attend une réponse de la base pendant que celle de Marc commence. Le m_shell attache donc à chaque demande un **contexte** qui la suit partout, même à travers les attentes. Il contient trois choses :

- dans quel moteur elle se déroule, avec les catalogues qui vont avec ;
- quel module travaille en ce moment, donc quelle portée s'applique ;
- quelle application a signé l'appel, s'il y en a une (chapitre 18).

Personne n'a besoin de transmettre ces informations de fonction en fonction, et aucune ne peut passer d'une demande à l'autre.

:::detail Clés Pivots `PF-*` (section)
`PF-J1S-0001..PF-J1S-0803` (03d_J1_m_shell) — Onglet(s) : `03d_J1_m_shell`.
:::

## Six principes, tenus par le code

Le m_shell applique six principes d'architecture. Ils ne sont pas écrits dans une charte que l'on espère suivie : chacun a un mécanisme qui le garantit et un refus qui se déclenche.

| | Principe | Ce qu'il dit | Ce qui l'impose |
|---|---|---|---|
| **P1** | Sens unique | Un module ne voit que ce qu'il déclare, à son niveau ou en dessous | La portée ; erreur `LAYER_VIOLATION` |
| **P2** | Écriture unique | Un objet ne change que par une commande, et par le module qui le possède | Erreurs `WRITE_OUTSIDE_DOMAIN` et `UNTRACKED_WRITE` |
| **P3** | Façade publique | Un module ne montre aux autres que son fichier `api.mjs` | Un test qui lit tous les imports |
| **P4** | Lecture déclarée | On ne lit que ses données et celles que l'on a déclarées | Le registre, puis un test |
| **P5** | Données gérées | Personne n'ouvre la base directement | Le gestionnaire de données ; `DATA_ENGINE_UNAVAILABLE` |
| **P6** | Middlewares typés | Deux middlewares métier ne dépendent jamais l'un de l'autre | Une erreur dès l'enregistrement |

:::image
Dans une voiture, chaque fiche du faisceau a une forme qui n'entre que dans une prise. On ne peut pas brancher l'autoradio sur le frein, même en se trompant. Les portées et le registre ont ce rôle : l'erreur n'est pas interdite par une consigne, elle est mécaniquement impossible.
:::

:::retenir
Un module déclare, le Moteur vérifie, puis lui donne sa portée. Ce qui n'est pas dans la fiche n'existe pas pour lui.
:::

:::detail
**Dans le code :** `m_index.mjs` pour l'ordre du démarrage, `m_registre.mjs` pour le contrat d'un module et ses contrôles, `m_portee.mjs` et `m_contexte.mjs` pour les portées, `m_principes.mjs` pour le texte des six principes. **Pour écrire un module :** le Guide du développeur, RJSF-GD-01.
:::

:::detail Clés Pivots `PF-*` (section)
`api.mjs` (`PF-J1N-0145` · `PF-J2N-0436`) ; `m_index.mjs` (`PF-J1S-0003` · `PF-J2S-0006`) ; `m_registre.mjs` (`PF-J1S-0001` · `PF-J2S-0001`) ; `m_portee.mjs` (`PF-J1S-0050` · `PF-J2S-0148`) ; `m_contexte.mjs` (`PF-J1S-0041` · `PF-J2S-0139`) ; `m_principes.mjs` (`PF-J1S-0038` · `PF-J2S-0136`) — Onglet(s) : `03c_J1_Socle_N0_N2`, `04c_J2_MW_N2_Exp_Forge`, `03d_J1_m_shell`.
:::
