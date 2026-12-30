---
titre: Décider, facturer, arrêter
chapeau: Une enveloppe bien remplie ne suffit pas toujours. Les organes F9 et F10 s'occupent de la suite : ce qu'on demande en plus, qui l'accorde, quand on le paie, et comment on s'arrête.
image: les commandes au volant : accélérer, passer un rapport, couper le contact
origine: l'ancien module Financement ; le chapitre 20 de RJSF-MR-01 décrit d'autres services de la même couche, la projection et la météo
pieces: `F_envelope_requests`, `F_envelope_overruns`, `F_envelope_returns`, `F_envelope_abandonments`, `F_EXT_3_decisions`, `F_EXT_5_abandonment`
---
## Demander une part

Un sous-élément qui a besoin d'argent fait une **demande**. Léa veut un éclairage à 130 €. La demande ne réserve rien : elle attend qu'on décide. Il ne peut y en avoir qu'une ouverte à la fois pour le même sous-élément.

Trois réponses sont possibles : accorder, refuser, annuler. Et accorder a lui-même deux issues.

{{figure: demande-depassement | Accorder une demande. :: Le moteur ne tranche pas à la place du financeur. Il calcule exactement ce qui manque, et le lui demande.}}

Si la somme tient sous le plafond, c'est fini : la part est accordée, et la cible est prévenue. Sinon, le moteur crée un **dépassement** du montant qui manque, ni plus ni moins, et la demande attend la réponse du financeur.

## Accorder un dépassement

Accorder un dépassement augmente tout de suite le plafond de l'enveloppe. L'argent est réservé, mais personne n'a encore rien versé.

Quand la réponse arrive, la demande qui l'attendait suit :

- le dépassement est **accordé** : la demande l'est aussi, et le sous-élément reçoit sa part ;
- il est **refusé** ou **annulé** : la demande l'est aussi ;
- il est accordé, mais l'enveloppe a changé pendant l'attente et cela ne suffit plus : la demande revient « à valider », avec une phrase qui l'explique.

On peut aussi demander un dépassement sans passer par une demande, quand une dépense vient de déborder. Le moteur propose alors le montant exact : si le cadre coûte finalement 480 € et que sa part et le disponible n'en couvrent que 450, il manque 30 €.

## Facturer

**Facturer** un dépassement, c'est le faire payer par le financeur. Le montant de l'enveloppe augmente pour de bon, et le dépassement est soldé. Le plafond, lui, ne bouge pas : il comptait déjà cette somme.

{{figure: facturation | Le plafond avant, pendant et après un dépassement. :: Les 30 € changent de case : ils passent des dépassements accordés au montant de l'enveloppe.}}

La date de facturation a été fixée à l'accord, à la fin de la période de l'hôte (chapitre 11). Avant elle, le moteur refuse et donne la date. Il peut facturer d'un coup tout ce qui est échu.

Le réglage `decisions.overrunBillingMode` permet de s'en passer. À `none`, l'accord suffit, et le dépassement n'est jamais facturé.

## Attendre un retour

Il arrive que l'argent revienne : une caution, un prêt à un proche, un remboursement. On programme alors un **retour**, avec sa provenance, son montant et sa cadence. Il ne change rien aux chiffres tant qu'il n'est pas arrivé.

Le jour où il arrive, on le **déclenche**. La cible écrit la rentrée d'argent dans l'application, et rend son identifiant. Le retour est alors verrouillé : on ne peut plus le changer ni le déclencher une seconde fois.

## Quatre façons de s'arrêter

{{figure: arreter | Quatre gestes pour arrêter une enveloppe. :: Deux arrêts se reprennent, un seul est définitif.}}

**Abandonner.** Le projet s'arrête. L'enveloppe est ramenée à ce qui est déjà payé, et le reste est rendu à sa source. Les demandes ouvertes sont annulées, les dépassements en attente sont refusés, les retours attendus aussi. Les dépassements déjà accordés sont relus un par un, du plus ancien au plus récent : on garde ceux qui ont servi, on réduit celui qui n'a servi qu'en partie, on annule les autres.

Avant de le faire, le moteur montre un **aperçu** chiffré. Après, il garde ce bilan avec l'enveloppe, tant qu'elle n'est pas reprise.

Un cas particulier : si la règle `lifecycle.releaseOnInactive` est active, l'enveloppe rend d'elle-même ce qui n'est pas dépensé. Son montant et ses dépassements accordés restent alors écrits, et une reprise les retrouve.

**Libérer.** Ce que l'enveloppe finançait est terminé. Elle ne reçoit plus rien. L'argent non dépensé retourne à sa source si la règle `lifecycle.releaseOnInactive` le prévoit ; sinon, il reste compté dans l'enveloppe jusqu'à sa clôture.

**Reprendre.** Une enveloppe abandonnée ou libérée peut redevenir active. Après un abandon ordinaire, elle repart du montant réduit. Son motif et son bilan d'abandon sont effacés.

**Clôturer.** C'est terminé, et on ne revient pas en arrière. Le moteur refuse tant qu'un dépassement accordé n'a pas été facturé, car quelqu'un doit encore de l'argent.

:::exemple
Léa renonce au vélo après avoir payé l'acompte de 200 €. Le plafond de l'enveloppe passe de 630 € à 200 €. Les 30 € accordés pour l'éclairage n'ont pas servi : ils sont annulés. En tout, 430 € redeviennent disponibles. Elle a vu ces chiffres avant de confirmer.
:::

:::branchement Pilotage opérationnel dans Forecast (v1.1)
Depuis la version 1.1, l'ensemble de ces gestes est directement pilotable depuis le cockpit `/financement` via **12 demandes CHUB dédiées** (`CHUB.FINANCER.*` : lecture du tableau de bord, détail d'enveloppe, aperçu d'abandon, arbitrage des demandes `DEMANDES.ARBITRER`, facturation des dépassements `DEPASSEMENTS.FACTURER`, déclenchement des retours `RETOURS.DECLENCHER`, ainsi que `ENVELOPPES.LIBERER`, `ENVELOPPES.REPRENDRE` et `ENVELOPPES.CLOTURER`). Chaque écriture bénéficie d'une relecture ciblée `lotsApres` sur les seuls lots de financement, et le moteur s'exporte de manière hermétique en `@rjs/moteur-financement`.
:::

:::retenir
Le moteur calcule ce qui manque, l'humain décide, et aucune demande ni aucun dépassement ne disparaît : chacun garde son état et sa date.
:::

:::detail
**Dans le code :** `f_moteur/api/f_decisions/f_decisions.mjs` et `f_moteur/api/f_lifecycle/f_lifecycle.mjs`, relayés par `api/src/modules/financer/routes.mjs`. **Dans la base :** schéma `"Financement"`, pistons `F_EXT_3_decisions`, `F_EXT_3_returns`, `F_EXT_5_abandonment` et `F_EXT_5_settlements`. **Empaquetage :** `@rjs/moteur-financement` (`npm run moteurs:empaqueter`).
:::
