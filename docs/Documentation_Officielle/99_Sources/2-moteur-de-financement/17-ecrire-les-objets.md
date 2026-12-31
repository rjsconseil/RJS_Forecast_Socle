---
titre: Écrire : les objets et leurs contrôles
chapeau: Toutes les écritures du moteur suivent le même chemin : trouver l'objet, comparer sa version, le vérifier, l'écrire, prévenir. L'organe F3 tient ce chemin, quel que soit celui qui range les objets.
image: la pédale et ses sécurités, qui transmettent une intention et la vérifient avant d'agir
origine: le chapitre 17 de RJSF-MR-01, Object Management
pieces: `F_EXT_L_mutate`, `F_EXT_G_schema`, `F_EXT_G_references`, `F_EXT_G_transitions`, `F_receipts`, `F_journal`
---
## Dix fonctions suffisent

Pour servir d'hôte, il faut savoir faire dix choses, et pas une de plus.

| Besoin | Fonctions |
|---|---|
| Ouvrir un travail de lecture ou d'écriture | `read`, `command` |
| Savoir où l'on est | `viewOf`, `userOf`, `today` |
| Trouver des objets | `get`, `by`, `list` |
| Les écrire | `create`, `update` |

Il n'y a pas de suppression. Une enveloppe se clôture, une demande s'annule, un retour s'annule : rien ne disparaît. Ce qui a compté un jour reste lisible.

Si l'hôte oublie une fonction, le moteur ne démarre pas et donne le nom de celles qui manquent.

## Un seul geste pour modifier

[[F_EXT_L_mutate <- M_EXT_L_mutate]] est l'entrée unique d'une modification. Un organe ne dit jamais « écris cette ligne ». Il dit quel objet il vise, et comment décider de ses nouveaux champs. Le reste est toujours le même, et toujours dans le même ordre.

{{figure: mutate | Le chemin d'une modification. :: À chaque étape, un refus arrête tout et rien n'est écrit.}}

Une étape mérite un arrêt : celle où l'on décide des champs. Elle peut répondre « rien ». C'est le cas quand on demande un montant déjà en place. L'objet garde alors sa version, le journal ne reçoit pas de ligne, et la réponse le dit : `written: false`.

## Ne pas effacer le travail d'un autre

Chaque objet porte un numéro de version, sa **révision**. Celui qui modifie dit laquelle il avait sous les yeux. Si l'objet a changé depuis, le moteur refuse et renvoie l'état actuel, pour que l'écran puisse le montrer.

:::exemple
Marc et Léa ouvrent la même enveloppe du foyer. Marc la passe à 650 €. Léa, qui voit encore 600 €, demande 620 €. Elle reçoit : « Cet objet a changé depuis », avec le montant de 650 €. À elle de décider, en connaissance de cause.
:::

## Trois gardes, et celles de l'hôte

Avant toute écriture, trois gardes passent dans l'ordre.

- **`F_EXT_G_schema`** compare chaque champ à sa déclaration. Un champ inconnu est refusé, un champ obligatoire absent aussi.
- **`F_EXT_G_references`** vérifie que l'objet désigné existe et appartient au même profil.
- **`F_EXT_G_transitions`** vérifie que le changement d'état est permis.

Un organe peut ajouter les siennes. Celui des décisions en a une, qui refuse un deuxième dépassement en attente sur la même enveloppe, sauf si sa règle l'admet. Un hôte aussi peut poser les siennes, sous un nom de son choix : une limite de montant, par exemple. Les **suites**, elles, passent juste après l'écriture, dans la même commande. Aucune n'est livrée d'usine.

## Une demande, une seule fois

Toute création exige une **clé de demande**, de 8 à 200 caractères, choisie par l'écran. Le moteur garde un reçu pendant trente jours. Si la même clé revient avec le même contenu, il rend la première réponse sans rien recréer. Si elle revient avec un autre contenu, il refuse.

Le reçu et la ligne de journal sont écrits par la même instruction, dans la transaction de la commande. Il est donc impossible d'avoir l'un sans l'autre, ou l'un d'eux sans l'objet.

Les reçus s'effacent d'eux-mêmes. Le journal, lui, ne se vide que si on le demande, avec `F_PROC_purge_journal` : elle garde les trente derniers jours, ou la durée qu'on lui donne.

:::branchement Qui écrit aujourd'hui
Dans Forecast, au 30 décembre 2026, ces gestes passent par Object Management, le guichet du Moteur du site. Ce sont donc ses gardes, ses reçus (`SY_creation_requests`), son journal (`M_journal`) et ses droits qui s'appliquent, en plus des trois gardes du Moteur de Financement. `F_receipts` et `F_journal` ne servent qu'avec l'hôte natif : au moment du relevé, ils étaient vides dans la base du site.
:::

:::retenir
Trouver, comparer, décider, vérifier, écrire, prévenir. Toujours dans cet ordre, pour tout le monde.
:::

:::detail
**Le chemin :** `f_moteur/api/f_objects/f_objects.mjs`. **Les gardes :** `f_moteur/api/f_objects/f_guards.mjs`. **Les reçus et le journal :** `f_moteur/base-de-donnees/f_storage.sql`. **Le jumeau :** {{MR-01 § 17}}.
:::
