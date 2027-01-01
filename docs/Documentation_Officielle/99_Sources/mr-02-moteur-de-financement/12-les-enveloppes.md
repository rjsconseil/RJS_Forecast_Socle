---
titre: Les enveloppes
chapeau: Une enveloppe est de l'argent mis de côté pour une chose précise. L'organe F7 l'ouvre pour n'importe quelle cible, lui attribue un montant et sait dire, à tout moment, si elle va tenir.
image: les réservoirs, avec leur jauge et leur témoin de réserve
origine: le chapitre 12 de RJSF-MR-01 ; l'organe M8 y donne une synthèse, F7 à F10 en portent toute la vie
pieces: `F_envelopes`, `F_envelope_rules`, `F_envelope_sources`, `F_EXT_1_rules`, `F_EXT_4_envelopes`, `F_EXT_C_targets`
---
## Pour n'importe quelle cible

Le moteur ne sait pas ce qu'est un vélo. Il sait qu'une enveloppe finance une cible d'un certain **type**, et que ce type est un mot choisi par l'hôte : un projet, une tâche, un achat du foyer.

L'hôte peut, s'il le souhaite, dire au moteur comment parler à chaque type de cible. Il branche sur `F_EXT_C_targets` jusqu'à six réponses, toutes facultatives : comment montrer la cible, que faire quand l'enveloppe change, quand une demande est accordée, quand un retour arrive, quand l'enveloppe est abandonnée ou clôturée. Une cible sans réponse fonctionne quand même. L'enveloppe la finance, et ne la prévient de rien.

## Ouvrir et attribuer

Ouvrir une enveloppe et lui donner de l'argent sont deux gestes différents. On peut ouvrir sans montant, le temps de réfléchir. L'enveloppe existe, mais elle n'est pas encore **en régime** : elle ne limite rien.

Elle entre en régime avec un montant **et** une date d'attribution. À partir de ce jour, elle compte ce qu'on dépense, refuse ce qui dépasse et peut accorder des parts. Une enveloppe de 0 € est refusée d'usine, car elle ne permettrait de régler aucune dépense. Un réglage l'autorise, pour ceux qui préfèrent ouvrir d'abord et remplir ensuite.

## Les chiffres d'une enveloppe

{{figure: enveloppe-remplissage | L'enveloppe du vélo au 25 décembre. :: La même qu'au chapitre 12 du premier manuel, calculée ici par les formules du Moteur de Financement.}}

| Chiffre | Colonne | Pour Léa |
|---|---|--:|
| **Plafond** : le montant, plus les dépassements accordés | `ceilingCents` | 600 € |
| **Payé** : ce qui est réellement sorti | `paidCents` | 200 € |
| **Engagé** : le payé, plus tout ce qui est prévu | `engagedCents` | 480 € |
| **Parts** : ce qui a été attribué | `sharesCents` | 500 € |
| **Disponible** : ce qu'on peut encore attribuer | `availableCents` | 100 € |
| **Reste** : le plafond moins le payé | `remainingCents` | 400 € |

La lecture `envelopes` en donne quarante-sept. Outre les chiffres eux-mêmes, elle contient les réponses dont les gestes ont besoin : le montant minimum que l'on peut garder, ce que deviendrait l'enveloppe après facturation, ce qu'un abandon libérerait. Le code n'a donc jamais à refaire une soustraction.

## La santé d'une enveloppe

{{figure: enveloppe-sante | Le diagnostic d'une enveloppe. :: La première réponse trouvée l'emporte. L'ordre est celui du Moteur du site.}}

« À risque » veut dire : si tout ce qui est prévu est payé, le plafond ne suffira pas. « Dépassement à facturer » veut dire : la rallonge est accordée, mais elle n'a pas encore rejoint le montant de l'enveloppe. Une enveloppe dont les dépassements sont acquis tout de suite n'est jamais dans ce cas.

## Changer une enveloppe

Tant qu'elle est active, une enveloppe peut changer de montant, de source, de financeur ou de règles. Trois limites protègent ce qui est déjà fait.

- **La source se verrouille au premier règlement.** On ne peut plus dire que le vélo a été payé par l'épargne si l'acompte est sorti du budget.
- **Le montant ne descend pas sous les dépassements déjà facturés.** Ils ont été payés par le financeur.
- **Le montant doit couvrir les parts et le payé.** Si Léa veut ramener son enveloppe à 450 €, le moteur refuse et lui donne le minimum : 500 €, le total de ses parts.

Le contrôle de la troisième limite est instructif. Le code écrit d'abord le nouveau montant dans la transaction, puis laisse **la base** juger. Si elle répond que les parts dépassent, tout est annulé. Il n'y a pas, dans le code, une seconde version de la règle.

## Une enveloppe à plusieurs

Une enveloppe peut appartenir à un groupe, un foyer par exemple. Elle est rangée dans les mêmes tables et suit les mêmes règles, avec une marque, `shared`, qui la met hors de portée des gestes personnels : pour eux, elle n'existe pas.

L'application qui gère le groupe ouvre un **partage** avec `openShared`, et reçoit une dizaine de gestes adaptés : ouvrir, ajuster, doter, demander au nom de quelqu'un, décider. Les droits de chacun restent chez elle.

:::branchement Où sont rangées les enveloppes aujourd'hui
Dans Forecast, au 30 décembre 2026, les enveloppes sont rangées dans `M_envelopes` et ses tables de détail, leurs règles dans `FN_envelope_rules`. Le code `f_` les ouvre, les change et les ferme par la prise `F_EXT_C_host`. Des déclencheurs du site en tiennent une copie dans les tables `F_envelopes…`, dans la même transaction, et c'est cette copie que lisent les pistons. Le trajet est à sens unique, du site vers le moteur.
:::

:::retenir
Une enveloppe finance une cible que le moteur ne connaît pas. Elle vit à partir du moment où elle a un montant et une date, et c'est la base qui juge si elle tient.
:::

:::detail
**Dans la base :** les pistons `F_EXT_1_rules` et `F_EXT_4_envelopes`. **Dans le code :** `f_moteur/api/f_envelopes/`, six fichiers. **Les 47 colonnes :** RJSF-RP-01, feuille des lectures.
:::
