---
titre: Cycles, clôtures et instantanés
chapeau: Un budget se tient de paie en paie. Le Moteur sait où l'on en est dans le cycle, ce qu'il faut régler avant de passer au suivant, et comment figer ce qui est terminé pour que le passé ne bouge plus.
image: le compteur journalier, que l'on relève puis remet à zéro
pieces: `M_cycle_links`, `M_cycles`, `M_closures`, `M_closing_decisions`, `M_FUNC_cycle_cadre`, `M_EXT_2_points`, `M_snapshots`
---
## Un cycle a son propre calendrier

Le mois du calendrier ne convient pas à tout le monde. Léa est payée le 25. Pour elle, le loyer du 31 octobre se paie avec la paie du 25 octobre. Compter du 1er au 31 mélangerait deux paies.

{{figure: cycle-ancre | Les cycles de Léa et les mois du calendrier. :: Le cycle commence avec l'argent qui le finance.}}

La table `M_cycle_links` garde la règle : quel budget, quel jour d'ancrage, quelle cadence, depuis quand. À partir de là, `M_FUNC_cycle_periodes` donne toutes les périodes écoulées. Rien n'est créé d'avance : une ligne n'est ajoutée dans `M_cycles` que lorsqu'un cycle est réellement ouvert.

:::detail Clés Pivots `PF-*` (section)
`M_cycle_links` (`PF-J1M-0583` · `PF-J2M-0639`) ; `M_FUNC_cycle_periodes` (`PF-J1M-0382` · `PF-J2M-0393`) ; `M_cycles` (`PF-J1M-0584` · `PF-J2M-0640`) — Onglet(s) : `03e_J1_Moteur1_public`, `04e_J2_Moteur2_Prg_Ops`.
:::

## Où en est-on

`M_FUNC_cycle_cadre` répond à la question que se posent tous les écrans : quel est le cycle en cours, quel est le dernier cycle encore ouvert, et y a-t-il quelque chose à clôturer ?

Il ne connaît que deux **phases** :

- `running` : le cycle ouvert n'est pas terminé, tout va bien ;
- `to_close` : le cycle ouvert est terminé, il attend sa clôture.

Si Léa part trois mois en voyage, elle aura trois cycles de retard. Le cadre le dit aussi. Le Moteur ne clôture jamais à sa place.

:::detail Clés Pivots `PF-*` (section)
`M_FUNC_cycle_cadre` (`PF-J1M-0381` · `PF-J2M-0392`) — Onglet(s) : `03e_J1_Moteur1_public`, `04e_J2_Moteur2_Prg_Ops`.
:::

## Clôturer

Clôturer un cycle, c'est dire : ces chiffres sont les bons, on n'y touche plus. Avant cela, il faut régler ce qui reste en suspens.

{{figure: cloture | Les trois temps d'une clôture. :: Des points à examiner, des décisions, puis un geste unique.}}

**Les points** sont tout ce qui mérite un regard : une dépense prévue et jamais réglée, une demande d'argent sans réponse. Les modules les apportent par un piston ; le Moteur en dresse la liste avec `M_EXT_2_points` et dit si chacun est ouvert, clos ou reporté. Le module des cycles y joint les lignes prévues du budget.

**Les décisions** sont gardées dans `M_closing_decisions`. Reporter un point au cycle suivant ne déplace rien tout de suite. C'est une intention, qu'on peut annuler tant que la clôture n'a pas eu lieu. On ne peut reporter que vers un cycle qui n'est pas terminé, et pas au-delà de vingt-quatre cycles, une limite qui se règle.

**La clôture** elle-même est un seul geste, `M_EXT_L_cloturer`. Il fige les chiffres, porte ce qui a été reporté et marque les décisions comme appliquées. Si l'une de ces étapes échoue, aucune n'a eu lieu.

:::detail Clés Pivots `PF-*` (section)
`M_EXT_2_points` (`PF-J1M-0374` · `PF-J2M-0385`) ; `M_closing_decisions` (`PF-J1M-0580`) ; `M_EXT_L_cloturer` (`PF-J1M-0208` · `PF-J2M-0208`) — Onglet(s) : `03e_J1_Moteur1_public`, `04e_J2_Moteur2_Prg_Ops`.
:::

## Vivant ou figé

En mars, Léa relève son plafond de courses de 400 à 450 €. Le bilan de novembre ne doit pas changer pour autant : ce mois-là, le plafond était de 400 €. Si les chiffres passés suivaient les réglages d'aujourd'hui, la mémoire des mois écoulés ne vaudrait rien.

{{figure: vivant-fige | Deux façons de lire un cycle. :: Une seule question suffit à choisir : ce cycle est-il clôturé ?}}

Au moment de la clôture, `M_PROC_figer_instantane` enregistre un **instantané** : une photographie des chiffres du cycle. `M_snapshots` garde la photographie, `M_snapshot_items` ses lignes de détail, comme les plafonds de chaque poste. Tant que le cycle est ouvert, les chiffres sont calculés. Une fois qu'il est clôturé, ils sont relus.

Ce mécanisme est général. Il ne sert pas qu'aux cycles : tout ce qui doit rester tel qu'il était à un moment donné peut être figé de la même manière.

:::attention Et une dépense oubliée ?
Une dépense de novembre retrouvée en mars ne peut plus être datée de novembre : le module du budget refuse toute écriture dans une période close. Elle se date dans le cycle ouvert, où elle compte vraiment. Le Moteur fournit l'instantané ; l'interdiction, elle, est une règle du métier, posée par les modules.
:::

:::image
Un compteur journalier indique la distance parcourue depuis le dernier plein. On la note dans le carnet avant de le remettre à zéro. Le carnet, lui, ne change plus. Clôturer un cycle, c'est relever ce compteur.
:::

:::retenir
Un cycle ouvert se calcule, un cycle clôturé se relit. Entre les deux, une clôture qui réussit entièrement ou ne fait rien.
:::

:::detail
**Dans la base :** `m_cycles.sql` pour le cadre, `m_cycles_clotures.sql` pour les points et les reports. **Dans le code :** `api/src/moteur/m_cycles/`. **Côté métier :** les contrôles propres au budget et aux projets sont dans le module des cycles, décrit dans RJSF-DA-01.
:::

:::detail Clés Pivots `PF-*` (section)
`M_PROC_figer_instantane` (`PF-J1M-0441` · `PF-J2M-0452`) ; `M_snapshots` (`PF-J1M-0608` · `PF-J2M-0664`) ; `M_snapshot_items` (`PF-J1M-0607` · `PF-J2M-0663`) ; `m_cycles.sql` (`PF-J1M-0381` · `PF-J2M-0392`) ; `m_cycles_clotures.sql` (`PF-J1M-0374` · `PF-J2M-0385`) — Onglet(s) : `03e_J1_Moteur1_public`, `04e_J2_Moteur2_Prg_Ops`.
:::
