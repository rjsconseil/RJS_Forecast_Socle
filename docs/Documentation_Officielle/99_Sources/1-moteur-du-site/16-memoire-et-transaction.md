---
titre: La mémoire et la transaction
chapeau: Le serveur garde en mémoire les données de chaque profil, prêtes à être lues. Quand il faut écrire, tout passe d'un bloc dans la base, ou rien ne passe.
image: la boîte de vitesses, où un rapport est engagé ou ne l'est pas, jamais entre les deux
pieces: `m_gestionnaire.mjs`, `m_sgbd.mjs`, `m_brouillon.mjs`, `m_changements.mjs`, `M_partitions`, `M_versions`
---
## Une partition par profil

Les données de Léa et celles de Marc sont dans les mêmes tables, mais elles ne se croisent jamais. Pour le m_shell, chaque profil forme une **partition** : ses objets, son journal et un numéro de révision qui augmente à chaque écriture. Une partition de plus, commune à tous, porte les réglages du site et ce qui n'appartient à personne en particulier.

{{figure: partitions | Ce que le serveur garde en mémoire. :: Une demande ne charge que la partition de son profil. Les autres restent dans la base jusqu'à ce qu'on les demande.}}

Le serveur garde en mémoire jusqu'à soixante-quatre partitions. Quand une nouvelle arrive et que la place manque, celle qui n'a pas servi depuis le plus longtemps s'en va. Elle n'est pas perdue : la base l'a toujours, et la relire prend une fraction de seconde.

À chaque demande, le m_shell vérifie d'abord que sa copie est la dernière, en comparant les numéros de révision. Si un autre serveur a écrit entre-temps, il relit. Une copie en mémoire n'est donc jamais plus ancienne que la base.

:::detail Clés Pivots `PF-*` (section)
`PF-J1S-0001..PF-J1S-0803` (03d_J1_m_shell) — Onglet(s) : `03d_J1_m_shell`.
:::

## Une vue que personne ne peut abîmer

Ce que le m_shell donne à lire est **figé**. Un module qui essaierait de modifier un objet reçu recevrait une erreur au lieu de changer, sans le savoir, la mémoire commune. Pour modifier, il n'y a qu'un chemin : une commande.

Les chiffres calculés par la base suivent le même régime. Ils sont attachés à la vue pour laquelle ils ont été calculés. Dès que les données changent, une nouvelle vue apparaît, avec ses propres chiffres ; l'ancienne garde les siens. On ne peut pas lire un total d'aujourd'hui à côté d'un détail d'hier.

:::detail Clés Pivots `PF-*` (section)
`PF-J1S-0001..PF-J1S-0803` (03d_J1_m_shell) — Onglet(s) : `03d_J1_m_shell`.
:::

## Du brouillon à la confirmation

Écrire se fait en deux temps. La commande travaille d'abord sur un **brouillon**, une copie que personne d'autre ne voit. Ensuite seulement, le m_shell compare le brouillon à l'original et n'envoie à la base que les différences.

{{figure: transaction | Une écriture, étape par étape. :: Tout ce qui est dans le cadre bleu se passe dans une seule transaction de la base. Au moindre refus, elle est annulée en entier.}}

Une commande peut toucher dix tables. Si la dixième ligne est refusée, les neuf premières n'ont jamais existé.

Le point le plus remarquable est l'étape 6. Avant de confirmer, la base recalcule elle-même les lectures touchées par l'écriture, dans la même transaction. Quand la réponse revient à Léa, elle contient déjà les nouveaux totaux, et ce sont ceux de l'état qui vient d'être enregistré.

:::detail Clés Pivots `PF-*` (section)
`PF-J1S-0001..PF-J1S-0803` (03d_J1_m_shell) — Onglet(s) : `03d_J1_m_shell`.
:::

## Relecture ciblée à haute volumétrie

Une partition qui porte dix ans d'historique rassemble plusieurs dizaines de milliers d'opérations. Relire toute la partition après une seule écriture ferait croître le temps de réponse avec l'ancienneté du compte.

Le m_shell résout ce problème de façon générique, sans aucune règle propre à Forecast :

- une route d'écriture peut déclarer les lots dont elle a besoin juste après confirmation (`lotsApres`) ;
- `planRelecture` (`m_relecture.mjs`) n'accepte alors de relire en base que ces lots précis et leurs dépendances dans le graphe vivant ;
- `lireLotsDansUnite` (`m_sgbd.mjs`) ne rapatrie que les tables concernées, et `m_changements.mjs` charge la base de comparaison de manière paresseuse ;
- à l'échelle des millions de profils (consolidations PR `#358` et cycle `3M`), `m_sgbd.mjs` isole l'ensemble du plan de contrôle O(1) (`revisions`, `receipt`, `pg_notify`, `ping()`, `throttleStore()`, annuaire signé `identity-directory.mjs`) dans un second pool dédié **`#fastPool`** (`SOCLE_PG_FAST_POOL`, `engine.fastPool`), passe `{ lotsApres: [] }` sur les contrôles purement identité/auth/révision (`m_http.mjs`), exécute ses requêtes chaudes en **requêtes préparées** PostgreSQL 17, et charge `M_objet_meta` par profil en une requête dédiée plutôt que par 51 jointures `LEFT JOIN` sur chaque lecture de partition (`readPartition`).

Sur PostgreSQL 17, l'ajout d'une écriture (`CHUB.ENTREE.CREER`) descend ainsi à **9,03 ms** (médiane) sur **10 800 opérations** (10 ans) et **17,94 ms** sur **50 400 opérations**, avec un parcours d'index mesuré à `0,031 ms`. Le tout est empaquetable d'un seul bloc en `@rjs/moteur-site`.

:::detail Clés Pivots `PF-*` (section)
`planRelecture` (`PF-J1M-0244` · `PF-J2M-0244`) ; `m_relecture.mjs` (`PF-J1M-0244` · `PF-J2M-0244`) ; `m_sgbd.mjs` (`PF-J1M-0058` · `PF-J2M-0058`) ; `m_changements.mjs` (`PF-J1M-0057` · `PF-J2M-0057`) ; `CHUB.ENTREE.CREER` (`PF-J1A-0101`) — Onglet(s) : `03e_J1_Moteur1_public`, `04e_J2_Moteur2_Prg_Ops`, `03b_J1_Apps_N3_Demo`.
:::

## Quand deux écritures se croisent

Léa enregistre une course depuis son téléphone pendant qu'un onglet ouvert sur son ordinateur valide une échéance. Les deux ont lu la même révision, et une seule peut passer la première.

La seconde découvre, au moment d'écrire, que la révision de la partition a avancé. La base refuse, et le m_shell recommence : il relit, rejoue la commande sur les données à jour et retente. Il s'accorde douze essais, séparés par une courte attente de durée variable. Dans la pratique, la personne ne voit rien.

Cette reprise automatique ne vaut que si la commande a toujours un sens sur les données nouvelles. Quand deux personnes modifient le **même** objet, le Moteur ne tranche pas à leur place : il refuse la seconde et le lui dit (chapitre 17).

:::detail Clés Pivots `PF-*` (section)
`PF-J1S-0001..PF-J1S-0803` (03d_J1_m_shell) — Onglet(s) : `03d_J1_m_shell`.
:::

## Regarder sans enregistrer

Beaucoup d'écrans montrent l'effet d'une saisie avant qu'on la valide : « avec cette dépense, il restera 104 € ». On pourrait refaire le calcul dans l'écran. Ce serait une seconde version de la règle, donc un jour une différence.

Le m_shell fait mieux. Il exécute la vraie commande dans une vraie transaction (`SAVEPOINT rjs_apercu`), laisse la base calculer uniquement les lots déclarés (`apercu(userId, fn, { noms })`), épinglés contre l'éviction LRU (`#enGardant`), renvoie le couple cohérent `{ base, draft, result }` à révision identique (zéro dérive concurrente et zéro `LOTS_ABSENTS`), puis annule tout. L'aperçu et l'enregistrement donnent le même résultat parce que ce sont les mêmes opérations.

:::detail Clés Pivots `PF-*` (section)
`PF-J1S-0001..PF-J1S-0803` (03d_J1_m_shell) — Onglet(s) : `03d_J1_m_shell`.
:::

## Prévenir tout le monde

Une fois l'écriture confirmée, le m_shell l'annonce. Les pages ouvertes du même profil l'apprennent et se mettent à jour. Si plusieurs serveurs partagent la base, celle-ci transmet l'annonce aux autres, qui préviennent leurs propres pages. L'annonce ne contient pas les données, seulement le fait qu'elles ont changé : chacun relit ce dont il a besoin.

:::exemple
Léa note une course de 46 € au supermarché, sur son téléphone. Une seconde plus tard, le reste de son plafond baisse sur l'écran de l'ordinateur resté ouvert à la maison. Personne n'a rechargé la page.
:::

:::detail Clés Pivots `PF-*` (section)
`PF-J1S-0001..PF-J1S-0803` (03d_J1_m_shell) — Onglet(s) : `03d_J1_m_shell`.
:::

## Pourquoi pas directement la base

On pourrait interroger la base à chaque affichage et se passer de cette mémoire. Le m_shell existe pour trois raisons. La vitesse : la plupart des lectures ne quittent pas le serveur. La cohérence : une page entière lit le même état, même si quelqu'un écrit pendant ce temps. La sûreté : un seul fichier du site enregistre les données dans la base, et il est facile à surveiller.

:::retenir
La mémoire sert à lire vite, la base fait foi. Une écriture passe entière ou pas du tout, et revient avec ses chiffres déjà refaits.
:::

:::detail
**Dans le code :** `api/src/moteur/m_stockage/`, en particulier `m_gestionnaire.mjs` (partitions, reprises, aperçus, `lotsApres`), `m_relecture.mjs` (`planRelecture`), `m_changements.mjs` (différences paresseuses) et `m_sgbd.mjs` (`lireLotsDansUnite`, la seule écriture en base du site). **Dans la base :** `M_partitions` garde une ligne par profil, avec sa révision. **Empaquetage :** `@rjs/moteur-site` (`npm run moteurs:empaqueter`).
:::

:::detail Clés Pivots `PF-*` (section)
`m_gestionnaire.mjs` (`PF-J1M-0056` · `PF-J2M-0056`) ; `m_relecture.mjs` (`PF-J1M-0244` · `PF-J2M-0244`) ; `planRelecture` (`PF-J1M-0244` · `PF-J2M-0244`) ; `m_changements.mjs` (`PF-J1M-0057` · `PF-J2M-0057`) ; `m_sgbd.mjs` (`PF-J1M-0058` · `PF-J2M-0058`) ; `M_partitions` (`PF-J1M-0603` · `PF-J2M-0659`) — Onglet(s) : `03e_J1_Moteur1_public`, `04e_J2_Moteur2_Prg_Ops`.
:::
