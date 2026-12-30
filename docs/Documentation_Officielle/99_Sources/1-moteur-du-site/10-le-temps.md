---
titre: Le temps
chapeau: Prévoir, c'est d'abord savoir compter les jours. Le premier organe du Moteur Forecast transforme « tous les 31 du mois » en dates, range les jours en périodes et réunit le passé et l'avenir dans une même liste.
image: la courroie de distribution, qui donne le rythme à tout le reste
pieces: `M_FUNC_occurrences`, `M_EXT_1_flux`, `M_FUNC_periode_rang`, `M_FUNC_periode_cle`, `M_VIEW_calendrier`
---
## De « tous les mois » à des dates

Léa paie son loyer le 31. Elle ne l'enregistre pas douze fois par an : elle crée une **série**, avec un montant, une cadence et une première date. C'est au Moteur d'en déduire les dates.

{{figure: serie-occurrences | Les échéances d'un loyer du 31. :: Résultat donné par `M_FUNC_occurrences` pour une première échéance au 31 octobre 2026.}}

Le point délicat est la fin de mois. Une façon naïve ajoute un mois à la dernière date trouvée : le 31 janvier donne le 28 février, puis le 28 mars, puis le 28 avril. Le loyer aurait glissé de trois jours, pour toujours. Le Moteur part chaque fois de la **première date**, et ajoute le nombre de mois voulu. Février se replie sur le 28, mars revient au 31.

Cinq cadences existent : tous les jours, toutes les semaines, tous les mois, tous les trimestres, tous les ans. Une échéance annuelle née un 29 février tombe le 28 les années ordinaires et revient au 29 les années bissextiles.

La fonction ne parcourt pas toutes les dates depuis l'origine. Elle calcule directement le rang de la première échéance utile. Chercher le loyer de décembre 2036 ne coûte pas plus cher que chercher celui du mois prochain.

:::detail Clés Pivots `PF-*` (section)
`M_FUNC_occurrences` (`PF-J1M-0408` · `PF-J2M-0419`) — Onglet(s) : `03e_J1_Moteur1_public`, `04e_J2_Moteur2_Prg_Ops`.
:::

## Les périodes : un rang, une clé, un nom

Un cycle, un trimestre, une semaine sont des **périodes**. Pour les comparer, les compter et les ranger, le Moteur leur donne un numéro : le **rang**. Deux périodes qui se suivent ont des rangs qui se suivent, même à cheval sur deux années.

{{figure: periodes-rangs | Les quatre premiers cycles de Léa. :: Le rang sert à calculer, la clé à ranger, l'identifiant à en parler.}}

| Notion | À quoi elle sert | Exemple |
|---|---|---|
| **Rang** | Calculer : la période suivante est le rang plus un | `24323` |
| **Clé** | Ranger dans la base et trier dans l'ordre du temps | `2026-12` |
| **Identifiant de cycle** | En parler : mois et année du début, puis numéro d'ordre | `DEC26_00004` |

L'**ancrage** est le jour où commence la période. Pour Léa, c'est le 25. Le même calcul, avec un ancrage au 1er, donne les mois ordinaires. Les périodes peuvent aussi être hebdomadaires, de deux semaines ou trimestrielles ; la clé change alors de forme, mais le principe reste.

## Le flux : une seule liste pour hier et demain

Un écran de budget a besoin de deux choses très différentes. Ce qui s'est passé : des mouvements enregistrés. Ce qui va se passer : des mouvements déjà prévus, et des échéances de séries que personne n'a encore saisies.

{{figure: flux | Le flux réunit ce qui est enregistré et ce qui est déduit. :: Une échéance déduite disparaît dès que le vrai mouvement existe.}}

`M_EXT_1_flux` réunit les deux. Chaque ligne dit ce qu'elle est : un `mouvement`, qui existe dans la base, ou une `occurrence`, déduite d'une série. Quand Léa enregistre le loyer du 31 décembre, le mouvement prend la place de l'échéance. Le Moteur ne compte jamais les deux.

Cette liste unique est la matière première de presque toute la prévision. Le reste du cycle, les alertes sur les échéances à venir, la trajectoire de l'épargne partent d'elle.

:::attention Le flux ne connaît pas les loyers
Le Moteur reçoit les mouvements et les séries par deux emplacements, `M_EXT_0_mouvements` et `M_EXT_0_series`. C'est un module, ici celui du budget, qui y branche ses tables. Dans une autre application, ce seraient des livraisons ou des rendez-vous (chapitre 14).
:::

:::detail Clés Pivots `PF-*` (section)
`M_EXT_1_flux` (`PF-J1M-0370` · `PF-J2M-0381`) ; `M_EXT_0_mouvements` (`PF-J1M-0705` · `PF-J2M-0802`) ; `M_EXT_0_series` (`PF-J1M-0707` · `PF-J2M-0804`) — Onglet(s) : `03e_J1_Moteur1_public`, `04e_J2_Moteur2_Prg_Ops`.
:::

## Le calendrier

Le calendrier suit la même idée, en plus simple. Tout module qui a des événements à montrer les branche sur `M_EXT_0_evenements`. La vue `M_VIEW_calendrier` les réunit : mouvements du budget, tâches, objectifs du patrimoine. Une seule lecture suffit alors à dater tous les événements d'un profil.

Deux bornes évitent de lire trop loin. Les échéances sont cherchées dans une fenêtre de trois ans avant et trois ans après le jour demandé. Un calendrier, lui, n'affiche jamais plus de 400 jours à la fois, une valeur qui se règle.

:::retenir
Une série n'est pas une liste de dates : c'est une règle, dont le Moteur déduit les dates à la demande. Le flux réunit le réel et le prévu, sans jamais compter deux fois la même échéance.
:::

:::detail
**Dans la base :** `m_temps.sql`. **Dans le code :** `shared/moteur/m_temps.mjs` pour les mêmes calculs côté serveur et écrans, `api/src/moteur/m_cycles/m_periodes.mjs` pour les périodes, `api/src/moteur/m_services/m_calendrier/` pour le calendrier. Les deux versions, SQL et JavaScript, sont comparées par des tests.
:::

:::detail Clés Pivots `PF-*` (section)
`M_EXT_0_evenements` (`PF-J1M-0703` · `PF-J2M-0800`) ; `M_VIEW_calendrier` (`PF-J1M-0458` · `PF-J2M-0469`) ; `m_temps.sql` (`PF-J1M-0370` · `PF-J2M-0381`) ; `shared/moteur/m_temps.mjs` (`PF-J1S-0694` · `PF-J2S-0792`) ; `api/src/moteur/m_cycles/m_periodes.mjs` (`PF-J1M-0201` · `PF-J2M-0201`) — Onglet(s) : `03e_J1_Moteur1_public`, `04e_J2_Moteur2_Prg_Ops`, `03d_J1_m_shell`.
:::
