---
titre: La transmission : les prises et les pistons
chapeau: Le moteur ne connaît pas son hôte. Tout ce qui passe entre eux passe par des emplacements nommés, les `F_EXT_`. C'est la grammaire du Moteur du site, appliquée dans l'autre sens : ici, c'est le moteur qui est l'invité.
image: les emplacements prévus sur le bloc, où chaque véhicule branche ce qu'il a
origine: le chapitre 14 de RJSF-MR-01, qui définit les étages et les familles
pieces: `F_EXT_0_movements`, `F_EXT_0_settings`, `F_EXT_1_rules`, `F_EXT_4_envelopes`, `F_EXT_C_host`, `F_EXT_sql`
---
## Le même langage, une autre place

Dans le premier manuel, les modules branchent leurs données sur le Moteur du site, qui est chez lui. Le Moteur de Financement, lui, arrive chez quelqu'un. Il doit donc dire très précisément ce dont il a besoin, ce qu'il sait faire sans aide, et ce qu'il refuse.

C'est le rôle de ses onze **prises**. Aucune n'est obligatoire. Un moteur sans rien de branché démarre, avec ses propres tables, ses propres réglages et des réponses par défaut.

{{figure: prises | Les onze prises du moteur. :: À gauche, ce qu'il demande à l'hôte. À droite, ce qu'il fait quand la prise est vide.}}

## Des étages, comme sur le Moteur du site

Les pistons SQL sont rangés par étages. Un piston ne lit que des étages plus bas que le sien. L'installation lit le texte de chaque piston et s'arrête si la règle n'est pas tenue.

{{figure: etages | Les pistons du moteur, étage par étage. :: On lit de bas en haut. Le moteur occupe les étages 1 à 5 ; un hôte peut ajouter les siens jusqu'au neuvième.}}

L'ordre raconte le calcul. On part des lignes de l'hôte, on les met en forme, on les rattache aux enveloppes, on fait le solde de chaque sous-élément, puis celui de l'enveloppe, et enfin ce qui dépend d'elle : son abandon, ses parts, ses règlements.

## Brancher une table

À l'étage 0, une prise est une vue aux colonnes fixes. L'hôte n'écrit pas de vue. Il dit seulement où se trouve chaque colonne chez lui :

```js
F_EXT_sql: [{
  bus: 'F_EXT_0_movements',
  from: '"payments" p WHERE p.kind = 1',
  select: { user_id: 'p.owner', id: 'p.id', amount_cents: 'p.total', … },
}]
```

Le moteur range les colonnes dans son ordre, les convertit dans ses types et complète celles qui sont facultatives. Si l'hôte oublie une colonne nécessaire ou en donne une inconnue, l'installation s'arrête et la nomme.

Plusieurs branches peuvent alimenter la même prise : les achats d'un côté, les abonnements de l'autre. Le moteur les met bout à bout. Et si rien n'est branché, il lit sa propre **boîte d'entrée** : quatre tables, `F_movements`, `F_series`, `F_links` et `F_items`, que l'on remplit par les leviers `feed`, pour une table, et `feedBatch`, pour plusieurs d'un seul coup. On y ajoute des lignes, on en retire, ou l'on remplace tout le contenu d'un profil.

## Cinq familles côté code

Hors de la base, une lettre dit ce que fait chaque emplacement. Ce sont les cinq familles du Moteur du site.

| Lettre | Famille | Exemple dans ce moteur |
|---|---|---|
| **C** | Contrat : ce qu'un hôte déclare ou doit fournir | `F_EXT_C_host`, celui qui tient les objets |
| **G** | Garde : refuse une écriture avant qu'elle ait lieu | `F_EXT_G_transitions`, qui refuse un passage interdit |
| **H** | Suite : agit juste après une écriture, dans la même commande | Aucune d'usine : un hôte ou un organe ajouté peut en poser |
| **L** | Levier : l'entrée unique d'une action | `F_EXT_L_createEnvelope` |
| **T** | Traducteur : passe des mots de l'hôte à ceux du moteur | `F_EXT_T_period`, qui prête la période |

## Ajouter un piston, ou un organe

Un hôte peut aller plus loin que remplir des prises. Il peut livrer son propre piston, entre les étages 1 et 9, avec la lecture qui l'accompagne. Le moteur l'installe avec les siens et le soumet aux mêmes contrôles.

Il est même possible d'ajouter un **organe** : une fiche, ses fonctions, une ligne dans le manifeste. Un des tests du moteur le fait : il monte la partie générale seule, y ajoute un organe de prêts, et vérifie que l'on peut prêter, rendre et solder. La partie générale n'a donc besoin d'aucune enveloppe pour tourner.

:::exemple
Un atelier qui loue des vélos voudrait suivre des cautions. Il écrit une fiche « cautions », avec sa table, ses deux états et une formule. Le moteur lui apporte tout le reste : la création sans doublon, le contrôle des champs, le calcul mis en réserve, la trace au journal.
:::

:::branchement Ce qui est branché aujourd'hui
Au 30 décembre 2026, le module Financement remplit huit des onze prises : `F_EXT_C_host`, `F_EXT_C_readings`, `F_EXT_C_settings`, `F_EXT_C_schema`, `F_EXT_C_targets`, `F_EXT_T_period`, `F_EXT_T_error` et `F_EXT_T_format`.

À l'installation de la base, le site en remplit deux : `F_EXT_C_schema` à nouveau, et `F_EXT_T_vocabulary`, pour ajouter la source « cagnotte ». `F_EXT_sql` reste vide exprès : aucune vue du moteur ne dépend ainsi d'une table du site. `F_EXT_T_messages` est libre.
:::

:::retenir
Une prise vide a toujours une réponse. C'est ce qui permet au même moteur de tourner seul, chez Forecast, ou chez quelqu'un d'autre.
:::

:::detail
**La grammaire :** `f_moteur/shared/f_grammar.mjs`. **Les prises :** la rubrique `sockets` de chaque fiche d'organe. **Les branches SQL :** `f_moteur/base-de-donnees/f_extensions_sql.mjs`. **La liste :** RJSF-RP-02, feuilles « Prises » et « Pistons ».
:::
