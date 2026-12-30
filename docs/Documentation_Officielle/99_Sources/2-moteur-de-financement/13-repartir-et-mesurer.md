---
titre: Répartir et mesurer
chapeau: Une enveloppe se partage entre plusieurs besoins, vient parfois de plusieurs poches et se remplit quelquefois petit à petit. L'organe F8 tient ces comptes. Presque tout son travail est du calcul.
image: la rampe d'injection, qui répartit le carburant et mesure ce que chacun consomme
origine: les règles du module Financement ; le Moteur du site ne partage pas une enveloppe. Le chapitre 13 de RJSF-MR-01 traite d'autres mesures, les plafonds et les écarts
pieces: `F_items`, `F_envelope_sources`, `F_EXT_0_items`, `F_EXT_3_balances`, `F_EXT_4_sources`, `F_EXT_5_items`
---
## Partager une enveloppe

Un projet se découpe. Le vélo de Léa, c'est un cadre et des roues. Le moteur appelle **sous-élément** chacune de ces parties, et **part** ce qu'on lui attribue. Comme pour les cibles, le type d'un sous-élément est un mot de l'hôte : une tâche, un achat, une étape.

Les sous-éléments appartiennent à l'hôte. Le moteur les lit par la prise `F_EXT_0_items` : leur enveloppe, leur part, leur avancement. Il n'en crée aucun.

Une dépense qui ne se rattache à aucun sous-élément n'est pas perdue. Elle est rassemblée à part, et l'enveloppe la compte dans son payé et dans son engagé.

## Ce qu'une part réserve vraiment

Léa a donné 150 € aux roues, mais elles coûteront 180 €. Combien les roues réservent-elles ? Deux réponses se défendent, et le réglage `allocation.reservationMode` choisit.

{{figure: part-sous-element | Deux façons de réserver une part. :: En haut, l'écart se verra au moment de payer. En bas, il se voit tout de suite.}}

- **La part déclarée** (`declared`) : les roues réservent 150 €, ce que Léa a décidé. Le dépassement apparaîtra au moment de payer.
- **La part couverte** (`covered`) : elles réservent 180 €, le plus grand de la part et de ce qui est déjà engagé. Il ne reste que 70 € à attribuer.

Le mode couvert a deux autres effets. Une dépense hors de tout sous-élément réduit elle aussi le disponible. Et un sous-élément **terminé** ne réserve plus que ce qu'il a payé. Si les roues n'ont finalement coûté que 140 €, les 10 € restants redeviennent disponibles sans que personne n'ait à y penser.

## Mesurer par l'argent ou par le temps

Pour un achat, l'avancement se lit dans les paiements : 200 € payés sur une part de 350 €, le cadre est consommé à 57 %. Pour un travail, l'argent sort souvent à la fin. Il vaut mieux regarder le temps passé.

Le moteur sait faire les deux, sous-élément par sous-élément.

| Ce qu'on suit | Ce que l'hôte donne | Ce que le moteur en tire |
|---|---|---|
| **L'argent** | Les paiements | Le pourcentage consommé, le reste en trésorerie |
| **Le temps restant** (`timeLeft`) | Heures prévues, heures passées | La part consommée au prorata du temps |
| **Le temps passé** (`timeSpent`) | Heures passées, taux horaire | Le coût du temps déjà passé |

:::exemple
Léa confie le montage à un ami. Part de 150 €, dix heures prévues, quatre déjà faites. Le moteur répond : 60 € de valeur consommée, 90 € restants, 40 % du chemin parcouru. Aucun euro n'est pourtant sorti.
:::

Le moteur parle d'**unités**, pas d'heures. Un hôte pourrait compter en jours, en kilomètres ou en pages.

## Plusieurs poches pour une enveloppe

Une enveloppe peut être alimentée par plusieurs sources. Léa prend 400 € sur le budget du cycle et 200 € sur son épargne. Le montant de l'enveloppe est alors la somme des deux, et le moteur refuse un total différent.

{{figure: sources | Une enveloppe, deux sources. :: Chaque source garde son propre compte : ce qu'elle a promis, ce qu'elle a déjà payé, ce qu'il lui reste.}}

Un dépassement accordé s'ajoute à la source que l'enveloppe désigne pour cela. Quand la source est une réserve dédiée, comme une cagnotte, le moteur donne en plus son solde : ce qui y a été versé, moins ce qu'elle a déjà payé.

## Remplir petit à petit

Mettre 600 € de côté d'un coup n'est pas toujours possible. L'enveloppe peut alors être **étalée** : on choisit un nombre de périodes, de 1 à 600, et le moteur en déduit l'effort de chacune.

{{figure: etalement | Six cents euros en six périodes. :: Ce qui est déjà provisionné ne peut plus servir à autre chose. La dernière période n'ajoute que ce qui manque.}}

L'effort est arrondi au-dessus, pour que le compte soit atteint à la fin. Une dotation ne dépasse jamais ce qui reste à couvrir. Et si une partie est payée entre-temps, l'épargne affectée diminue d'autant : on ne garde pas de côté l'argent de ce qui est déjà réglé.

Le moteur calcule la dotation. Il ne la déclenche pas de lui-même, car il ne sait pas quand une période commence : c'est l'hôte qui le lui demande.

:::branchement D'où viennent les sous-éléments aujourd'hui
Dans Forecast, au 30 décembre 2026, les sous-éléments viennent de `M_EXT_0_elements`, remplie par les modules Budget et Famille : les tâches et achats d'un projet d'un côté, les lots du foyer de l'autre. Le site les verse dans la boîte d'entrée `F_items`. Leurs soldes sont calculés par `F_EXT_3_balances`, et la lecture `balances` les rend au site.
:::

:::retenir
Une part dit ce qu'on a décidé, l'engagé dit ce qui va arriver. Le réglage choisit lequel des deux réserve l'argent.
:::

:::detail
**Dans la base :** `F_EXT_3_balances`, `F_EXT_4_sources` et `F_EXT_5_items` (34 colonnes). **Dans le code :** `f_moteur/api/f_allocation/f_allocation.mjs`, qui ne contient aucun levier. **La liste :** les douze formules de l'organe sont dans RJSF-RP-02, avec un exemple chacune.
:::
