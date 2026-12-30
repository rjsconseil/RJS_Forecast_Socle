---
titre: Ne jamais calculer deux fois
chapeau: Six lectures donnent tous les chiffres du financement. Leurs résultats sont gardés avec une empreinte, comme dans le Moteur du site, et le moteur surveille aussi les tables qui ne lui appartiennent pas.
image: le compteur qui dit quand la vidange est à refaire
origine: le chapitre 8 de RJSF-MR-01, qui explique les compteurs et l'empreinte
pieces: `F_versions`, `F_fingerprints`, `F_procedures`, `F_PROC_declare_reading`, `F_PROC_open_batch`, `F_PROC_watch_tables`
---
## Le principe, en trois phrases

Chaque table lue a un compteur, qui avance à chaque écriture. Un résultat est gardé avec l'**empreinte** des compteurs qu'il a vus. Même empreinte : on relit ; empreinte différente : on refait.

Cette idée est née dans le Moteur du site, et son manuel la raconte en détail. Les pièces se répondent une à une : [[F_versions <- M_versions]] pour les compteurs, [[F_fingerprints <- M_empreintes]] pour les empreintes.

## Six lectures

| Lecture | Ce qu'elle donne | Piston |
|---|---|---|
| `envelopes` | Une ligne par enveloppe : tous ses chiffres, sa santé, 47 colonnes | `F_EXT_4_envelopes` |
| `items` | Une ligne par sous-élément : sa part, ce qu'il en reste, 34 colonnes | `F_EXT_5_items` |
| `balances` | Une ligne par sous-élément, plus courte : ce qu'il réserve, a payé et a engagé | `F_EXT_4_item_balances` |
| `sources` | Une ligne par source d'argent d'une enveloppe | `F_EXT_4_sources` |
| `abandonment` | Ce que deviendrait chaque dépassement si l'on abandonnait | `F_EXT_5_abandonment` |
| `settlements` | Ce qu'il faudrait accorder pour chaque dépense réglée | `F_EXT_5_settlements` |

Les cinq premières s'ouvrent toujours ensemble. La dernière est **à la demande** : elle ne sert qu'au moment de régler une dépense, et il serait inutile de la préparer à chaque écran.

Une lecture se demande pour un profil, ou pour les enveloppes que ce profil partage avec d'autres. Les deux résultats sont gardés séparément. L'aperçu d'abandon fait exception : il n'existe que pour les enveloppes personnelles.

Personne n'écrit la procédure d'une lecture. [[F_PROC_declare_reading <- M_PROC_declarer_procedure]] la fabrique, avec la table `F_res_…` qui gardera ses lignes.

## L'empreinte

{{figure: empreinte | Ce qui entre dans l'empreinte d'une lecture. :: La version du moteur, le jour, le compteur de chaque table et l'état de chaque piston employé.}}

Une chose s'ajoute par rapport au premier moteur : l'état de chaque piston compilé. Quand une formule change, la fonction change, son empreinte change, et tous les résultats qui en dépendent sont périmés. Il n'est pas nécessaire de faire avancer un compteur pour cela.

La liste des tables lues n'est pas déclarée. `F_FUNC_graph` suit le texte de chaque fonction, d'un nom à l'autre, jusqu'aux tables. S'il rencontre une vue branchée par l'hôte, il continue à travers elle et trouve la table de l'hôte.

## Surveiller des tables qui ne sont pas à soi

Un moteur branché lit des données qu'il ne possède pas. Pour savoir qu'elles ont changé, il pose lui-même ses **capteurs** sur les tables de l'hôte qu'il lit, et sur elles seules. [[F_PROC_watch_tables <- M_PROC_attacher_triggers_versions]] s'en charge à l'installation.

Trois cas se présentent. Une table qui porte le profil fait avancer le compteur de ce profil. Une table de détail emprunte le profil de l'objet auquel elle appartient. Une table commune fait avancer un compteur commun, noté `*`.

Une table distante, dont les changements passeraient inaperçus, est refusée. Mieux vaut un refus qu'un ancien chiffre servi pour un neuf. Et un hôte qui ne veut pas de capteurs étrangers chez lui peut brancher ses propres compteurs à la place.

## Trois modes, cinq issues

{{figure: issues | Les issues d'une lecture. :: Une commande demande `full` et n'enregistre rien. Un écran demande `store` : le résultat calculé est gardé pour le suivant.}}

Le mode `inputs` complète les deux autres : il ne calcule rien et montre ce dont la lecture dépend. C'est l'outil de celui qui cherche pourquoi un chiffre a été refait.

## Deux allers-retours

[[F_PROC_open_batch <- M_PROC_ouvrir_lots]] ouvre toutes les lectures demandées en un trajet, et un second rapporte les lignes. L'ordre d'ouverture est fixe, pour que deux demandes simultanées ne se bloquent pas. La procédure rend, pour chaque lecture, son issue et sa durée.

## Ce qui diffère du premier moteur

| | Moteur du site | Moteur de Financement |
|---|---|---|
| Quand un résultat est-il gardé ? | Après la réponse, en arrière-plan | Pendant la lecture, avant de répondre |
| Le registre des lancements | `M_lancements` garde chaque durée | Aucun : la durée est rendue, pas gardée |
| Le ménage | Une procédure de nuit | `F_PROC_forget_results`, profil par profil, à la demande |
| Les tables surveillées | Celles du site, dans le même schéma | Les siennes, et celles que l'hôte branche |

:::branchement Qui calcule les chiffres aujourd'hui
Dans Forecast, au 30 décembre 2026, tous les chiffres sont calculés par les pistons du moteur. À chaque écriture, dans la même transaction, le site demande à `F_PROC_open_batch` de ranger les résultats dans les tables `F_res_…`.

Ses propres lectures, `PROC_FN_enveloppes`, `PROC_FN_ventilations`, `PROC_FN_sources`, `PROC_FN_abandon` et `PROC_FN_reglements`, ne calculent plus rien : elles relisent ces tables. Si un résultat n'est plus à jour, par exemple juste après minuit, elles interrogent directement les pistons. Le Moteur du site garde ensuite ces lectures avec ses propres empreintes, dans `M_empreintes`.
:::

:::retenir
Compteurs et empreintes, comme dans le Moteur du site. Ce moteur y ajoute l'état de ses pistons, et sait surveiller des tables qui ne sont pas les siennes.
:::

:::detail
**Dans la base :** `f_moteur/base-de-donnees/f_core.sql`, parties 2, 3 et 4. **Dans le code :** `f_moteur/api/f_calculations/f_calculations.mjs`, fonction `open`. **L'explication d'origine :** {{MR-01 § 8}}.
:::
