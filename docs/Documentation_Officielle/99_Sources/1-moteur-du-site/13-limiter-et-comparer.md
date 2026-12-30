---
titre: Limiter et comparer
chapeau: Un plafond dit jusqu'où l'on peut aller, une jauge dit où l'on en est, un écart dit de combien on s'est trompé. L'organe M9 rassemble ces petites mesures, employées partout.
image: le tableau de mesures : régime, température, vitesse limite
pieces: `M_budget_caps`, `M_EXT_1_taxonomie`, `M_EXT_2_plafonds`, `M_FUNC_jauge_niveau`, `M_FUNC_ecart_prevu_realise`, `M_FUNC_valeur_actif`
---
## Des plafonds, poste par poste

Léa ne veut pas dépenser plus de 400 € par cycle en courses. Ce plafond est une ligne de `M_budget_caps` : un budget, un poste, un montant, un état. Il peut être actif, en attente ou retiré.

La lecture d'un plafond suit la règle du chapitre 11. Si le cycle est ouvert, `M_EXT_2_plafonds` donne le plafond en vigueur. S'il est clôturé, elle donne celui qui était en vigueur ce jour-là, relu dans l'instantané. Relever aujourd'hui le plafond des courses ne réécrit donc pas l'histoire de l'année passée.

:::detail Clés Pivots `PF-*` (section)
`M_budget_caps` (`PF-J1M-0578` · `PF-J2M-0635`) ; `M_EXT_2_plafonds` (`PF-J1M-0373` · `PF-J2M-0384`) — Onglet(s) : `03e_J1_Moteur1_public`, `04e_J2_Moteur2_Prg_Ops`.
:::

## La jauge

{{figure: jauge | Les niveaux d'une jauge. :: Une seule fonction donne le niveau, pour les plafonds, les postes, les enveloppes et la clôture.}}

`M_FUNC_jauge_niveau` répond par un mot : `none` s'il n'y a pas de plafond, puis `low`, `mid`, `high`, `near` et `over`. Elle ne donne pas de couleur : ce sont les écrans qui choisissent le vert ou l'orange, et ces couleurs se règlent aussi. Les trois seuils sont de 50, 75 et 90 % d'usine.

La fonction a une jumelle dans le m_shell, `m_niveauPlafond`. Les pages de Mon projet de vie comme les calculs SQL de Budget partagé et de Budget Famille lisent désormais le même réglage `seuil.jauges` (via `M_FUNC_reglage` côté base, avec repli sur 50, 75 et 90 % d'usine). Un changement dans Réglages colore aussitôt toutes les applications à l'identique.

Le passage au rouge est strict. À 400,00 € sur 400, Léa est au plafond, pas au-delà. À 400,01 €, elle l'a dépassé.

:::detail Clés Pivots `PF-*` (section)
`M_FUNC_jauge_niveau` (`PF-J1M-0404` · `PF-J2M-0415`) ; `m_niveauPlafond` (`PF-J1S-0495` · `PF-J2S-0593`) ; `M_FUNC_reglage` (`PF-J1M-0414` · `PF-J2M-0425`) — Onglet(s) : `03e_J1_Moteur1_public`, `04e_J2_Moteur2_Prg_Ops`, `03d_J1_m_shell`.
:::

## Une liste commune, et les ajouts de chacun

Les postes de dépense ont une difficulté particulière. Le site en propose une liste standard, et chacun peut ajouter les siens. Les calculs ne doivent pas avoir à traiter deux cas.

`M_EXT_1_taxonomie` réunit les deux en une seule liste. Une ligne standard a une référence qui commence par `std:`, comme `std:alimentation` ; une ligne personnelle, comme un poste « Vélo » créé par Léa, garde son identifiant. Le reste du Moteur ne voit que des références.

:::detail Clés Pivots `PF-*` (section)
`M_EXT_1_taxonomie` (`PF-J1M-0371` · `PF-J2M-0382`) — Onglet(s) : `03e_J1_Moteur1_public`, `04e_J2_Moteur2_Prg_Ops`.
:::

## Les petites mesures communes

Cinq fonctions sans mémoire complètent l'organe. Elles ne lisent aucune table : on leur donne des nombres, elles rendent un résultat, toujours le même.

| Fonction | Question | Exemple calculé par le Moteur |
|---|---|---|
| `M_FUNC_flux_signe` | Est-ce que cela entre ou sort ? | Une charge de 900 € devient −900 € |
| `M_FUNC_ecart_prevu_realise` | De combien s'est-on trompé ? | 410 € payés pour 450 € prévus : −40 € ; rien de payé : inconnu |
| `M_FUNC_jauge_niveau` | Est-ce beaucoup ? | 310 € sur 400 € : `high` |
| `M_FUNC_tendance_glissante` | Est-ce que cela monte ? | 320 € après 300 € : `hausse` |
| `M_FUNC_valeur_actif` | Que vaudra ce bien plus tard ? | Voir ci-dessous |

La dernière est la plus riche. Elle évalue un bien à une date donnée, qu'il prenne ou perde de la valeur, de façon composée ou en ligne droite, sans jamais descendre sous un plancher.

:::exemple Ce que deviennent 10 000 €
| Hypothèse | Dans 1 an | Dans 5 ans | Dans 8 ans |
|---|--:|--:|--:|
| Placement à +2 % par an, composé | 10 199,87 € | 11 040,68 € | sans objet |
| Voiture à −15 % par an, composé | 8 500,92 € | 4 437,47 € | sans objet |
| Voiture à −15 % par an, en ligne droite | sans objet | 2 500,87 € | 0 € |

Les centimes viennent du compte exact des jours : une année moyenne dure 365,2425 jours. En ligne droite, la valeur finit par atteindre zéro et s'y arrête.
:::

Ces fonctions sont écrites deux fois, en SQL et en JavaScript, parce que le simulateur en a besoin hors de la base. Des tests comparent les deux versions valeur par valeur.

:::retenir
Le Moteur donne des niveaux et des écarts, jamais des jugements. Il dit « haut » ; c'est l'écran qui dit « attention ».
:::

:::detail
**Dans la base :** `m_plafonds.sql` et `m_primitives.sql`. **Dans le code :** `api/src/moteur/m_services/m_plafonds.mjs` et `m_simulateur.mjs`. **Les seuils :** RJSF-RP-03, réglage `seuil.jauges`.
:::

:::detail Clés Pivots `PF-*` (section)
`M_FUNC_flux_signe` (`PF-J1M-0395` · `PF-J2M-0406`) ; `M_FUNC_ecart_prevu_realise` (`PF-J1M-0384` · `PF-J2M-0395`) ; `M_FUNC_jauge_niveau` (`PF-J1M-0404` · `PF-J2M-0415`) ; `M_FUNC_tendance_glissante` (`PF-J1M-0421` · `PF-J2M-0432`) ; `M_FUNC_valeur_actif` (`PF-J1M-0429` · `PF-J2M-0440`) ; `m_plafonds.sql` (`PF-J1M-0371` · `PF-J2M-0382`) ; `m_primitives.sql` (`PF-J1M-0384` · `PF-J2M-0395`) ; `api/src/moteur/m_services/m_plafonds.mjs` (`PF-J1S-0468` · `PF-J2S-0566`) ; *+1 autre(s) clé(s) en récapitulatif* — Onglet(s) : `03e_J1_Moteur1_public`, `04e_J2_Moteur2_Prg_Ops`, `03d_J1_m_shell`.
:::
