---
titre: Des données qui ne peuvent pas mentir
chapeau: Une demande ne peut pas être ouverte deux fois, un dépassement refusé ne peut pas être facturé, une enveloppe ne peut pas désigner celle d'un autre. Le moteur inscrit ces règles dans la base et les vérifie dans le code.
image: les sécurités mécaniques, qui empêchent de passer la marche arrière à pleine vitesse
origine: le chapitre 9 de RJSF-MR-01 : le type, la garde, le lien et le passage
pieces: `F_envelopes`, `F_envelope_requests`, `F_envelope_overruns`, `F_envelope_returns`, `F_states`, `F_transitions`, `F_journal`
---
## Un champ en une ligne

Un champ se décrit en quelques signes. Voici trois champs de la demande d'argent :

```js
envelopeId:  'ref:envelope!',        // un lien obligatoire vers une enveloppe
amountCents: 'bigint>=0',            // un nombre entier de centimes, jamais négatif
status:      'list:requestStatus',   // une valeur de cette liste, et aucune autre
```

De cette seule ligne, le moteur tire trois choses : la colonne de la base, sa garantie, et le contrôle fait avant d'écrire. C'est le procédé du Moteur du site, avec un langage encore plus court.

{{figure: garanties | Trois protections tirées d'une seule ligne. :: Le serveur refuse avec une phrase claire. La base refuse aussi, au cas où le serveur se serait trompé.}}

## Chacun chez soi

Les liens portent toujours deux valeurs, le profil et l'identifiant. Une demande de Léa ne peut désigner qu'une enveloppe de Léa. Le moteur a repris cette règle sans rien y changer ({{MR-01 § 9.2}}).

Chaque objet porte aussi des champs que personne d'autre ne peut écrire : son identifiant, son profil, sa révision, ses dates. S'y ajoute un champ nommé `host`. L'hôte peut y attacher ce qu'il veut, et le moteur le garde et le rend sans jamais le lire.

## Une seule à la fois

Certaines règles ne portent pas sur une ligne, mais sur ce que plusieurs lignes ont ensemble. La base les garde par des unicités partielles.

| Règle | Ce qu'elle empêche |
|---|---|
| Une seule demande ouverte par sous-élément | Demander deux fois 130 € pour le même éclairage |
| Un seul dépassement en attente par enveloppe | Accorder deux rallonges pour le même besoin |
| Un seul retour par origine | Attendre deux fois le même remboursement |

La deuxième admet une exception, choisie par un réglage : une enveloppe peut accepter plusieurs dépassements en attente. Chacun porte alors une marque qui le sort de la règle.

Pourquoi le faire dans la base, alors que le code le vérifie déjà ? Parce que deux personnes d'un même foyer peuvent demander au même instant. Le code de chacune ne voit pas encore la demande de l'autre. La base, elle, voit les deux.

## Des états qui s'enchaînent

{{figure: machines | Les états d'une demande et d'un dépassement. :: Ce qui n'est pas dessiné est refusé. En gris plein, les états dont on ne sort plus.}}

Une demande peut revenir en arrière, d'« attend le financeur » à « à valider ». Le cas est réel : le financeur a accordé le dépassement demandé, mais l'enveloppe a changé entre-temps, et il manque encore quelque chose. La demande revient alors devant celui qui décide.

L'enveloppe elle-même a quatre états : active, abandonnée, libérée, clôturée. Ce sont ceux que dessine le chapitre 9 du premier manuel ; le chapitre 20 dit ce qui se passe à chaque passage.

Le moteur vérifie ces machines avant de démarrer. Tout état doit pouvoir être atteint. On ne repart jamais d'un état final. Et aucun état non final n'est une impasse. Une liste mal dessinée se voit donc à l'atelier, pas sur la route.

## Les mots du moteur, les codes de l'hôte

Le moteur raisonne avec ses propres mots. Il dit `awaitingFunder` quand une demande attend le financeur. Dans Forecast, la même situation est rangée depuis longtemps sous le code `awaiting-life`.

Plutôt que de changer les données de l'un ou le vocabulaire de l'autre, le moteur tient une correspondance. Dans ses pistons, il écrit `@code(requestStatus.awaitingFunder)`, et l'installation met le code à la place. Un hôte qui a d'autres codes les donne une fois, sur la prise `F_EXT_T_vocabulary`.

Deux listes sont **ouvertes** : les sources d'argent et les cadences de retour. Un hôte peut y ajouter ses valeurs. Les autres sont fermées, car le moteur raisonne sur chacune de leurs valeurs.

## Un reçu et un journal

[[F_receipts <- SY_creation_requests]] garde trente jours la trace de chaque création, pour qu'une demande renvoyée deux fois ne crée qu'un objet. [[F_journal <- M_journal]] garde une ligne par commande : l'action, le profil, ce qui a été créé, ce qui a changé. Tous deux sont écrits dans la même transaction que la commande.

:::exemple
Léa demande 130 € pour l'éclairage. Son téléphone perd le réseau et renvoie la demande. La clé est la même, le contenu aussi : elle reçoit la réponse de la première, avec la mention « déjà faite ». Si elle avait changé le montant sous la même clé, le moteur aurait refusé.
:::

:::retenir
Une ligne décrit un champ, et la base comme le code s'y tiennent. Ce qui doit rester unique l'est dans la base, là où tout le monde se croise.
:::

:::detail
**Les champs :** `f_moteur/shared/f_fields.mjs`. **Les états :** `f_moteur/shared/f_states.mjs`. **Les tables :** `f_moteur/base-de-donnees/f_schema.mjs`. **Les listes :** RJSF-RP-02 donne chaque table, chaque champ, chaque état et chaque passage.
:::
