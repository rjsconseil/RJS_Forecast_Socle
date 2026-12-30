---
titre: Le temps et les mouvements
chapeau: Le moteur ne crée aucune dépense. Il lit celles de l'hôte, décide lesquelles concernent une enveloppe, et ajoute les échéances qui ne sont pas encore écrites.
image: le débitmètre, qui mesure ce qui entre et sort du réservoir
origine: le chapitre 10 de RJSF-MR-01 pour les répétitions et le flux
pieces: `F_EXT_0_movements`, `F_EXT_0_series`, `F_EXT_0_links`, `F_EXT_1_movements`, `F_EXT_2_flows`, `F_FUNC_occurrences`
---
## Ce que l'hôte apporte

Trois choses suffisent au moteur pour savoir ce qui arrive à une enveloppe.

| Prise | Ce qu'elle reçoit | Issue de |
|---|---|---|
| `F_EXT_0_movements` | Les dépenses et les rentrées, réglées ou prévues | `M_EXT_0_mouvements` |
| `F_EXT_0_series` | Les choses qui se répètent | `M_EXT_0_series` |
| `F_EXT_0_links` | Quel **conteneur** dépense quelle enveloppe | `M_EXT_0_liens_enveloppes` |

Un conteneur est l'endroit où l'hôte range ses dépenses : un budget, un compte, un dossier. Le moteur n'a pas besoin d'en savoir plus. Une enveloppe peut avoir plusieurs conteneurs, mais un conteneur n'appartient qu'à une enveloppe, sinon une même dépense la viderait deux fois.

## Dépenser ou alimenter

Un mouvement peut faire deux choses à une enveloppe, et le moteur les distingue.

- **Il la dépense** (`spending`) : un achat, un acompte, un abonnement.
- **Il l'alimente** (`funding`) : de l'argent versé dans une réserve, sans que rien ne soit acheté.

Cette distinction n'existait pas dans l'organe d'origine. Elle permet de suivre une cagnotte : on voit ce qui a été versé, ce qui a été dépensé, et ce qu'il y reste.

## Cinq cas pour un mouvement

Une fois qu'un mouvement est rattaché à une enveloppe, son sens, son état et sa date disent ce qu'il lui fait.

{{figure: cas-mouvement | Ce que devient un mouvement. :: La date d'attribution de l'enveloppe sert de repère : avant elle, une dépense ne pouvait pas vider une réserve qui n'existait pas.}}

Trois détails évitent des erreurs courantes.

- **Un mouvement qui désigne sa cible lui appartient toujours**, quelle que soit sa date. La règle « avant l'attribution » ne vaut que pour les mouvements rattachés par leur conteneur.
- **Un remboursement diminue les dépenses.** Si Léa rend une pièce et qu'on lui verse 40 €, le payé baisse de 40 €.
- **Un mouvement annulé ne compte plus, mais garde sa place.** L'échéance qu'il représentait n'est pas inventée une seconde fois.

## Des échéances déduites

Un abonnement à l'atelier de réparation, 15 € par mois, est décrit une seule fois. Le moteur en déduit les dates avec [[F_FUNC_occurrences <- M_FUNC_occurrences]]. La règle du dernier jour du mois est la même : une échéance du 31 se replie sur le 30 ou le 28, puis revient au 31.

{{figure: flux | Le réel et le prévu dans une seule liste. :: Les échéances à venir vont jusqu'à la fin de la série, ou jusqu'à l'horizon réglé si elle n'a pas de fin.}}

Une série sans fin poserait un problème : combien engage-t-elle ? Une infinité, en principe. Le réglage `time.horizonDays` répond, un an d'usine. L'enveloppe indique en même temps qu'elle porte un engagement sans fin, pour qu'on ne prenne pas ce chiffre pour un total définitif.

## Une seule lecture des mouvements

`F_EXT_1_movements` lit les mouvements de l'hôte **une seule fois** par profil et les met en forme : ce qu'ils financent, leur montant (le réel s'ils sont réglés, le prévu sinon). `F_EXT_2_flows` les rattache aux enveloppes et y ajoute les échéances. Tout ce qui suit, soldes, sources, santé, part de cette liste.

:::exemple
Au 25 décembre, l'enveloppe du vélo voit passer trois mouvements : l'acompte du cadre, 200 €, réglé ; le solde du cadre, 130 €, prévu ; les roues, 150 €, prévues. Le payé est de 200 €. L'engagé réunit les trois : 480 €.
:::

:::branchement D'où viennent les mouvements aujourd'hui
Dans Forecast, au 30 décembre 2026, aucune table du site n'est branchée sur les prises `F_EXT_0_…`. Le site verse ses lignes dans les boîtes d'entrée du moteur : ses opérations dans `F_movements`, ses répétitions dans `F_series`, ses liens entre budgets et enveloppes dans `F_links`. Il les tire des prises du Moteur du site, `M_EXT_0_mouvements`, `M_EXT_0_series` et `M_EXT_0_liens_enveloppes`, et les remet à jour à chaque écriture. C'est ensuite `F_EXT_2_flows` qui les rattache aux enveloppes, avec les règles décrites ici.
:::

:::retenir
L'hôte montre ses mouvements, le moteur dit ce qu'ils font à l'enveloppe : payé, prévu, remboursé, versé, ou trop tôt.
:::

:::detail
**Dans la base :** `f_moteur/base-de-donnees/f_time.sql`, et les pistons `F_EXT_1_movements` et `F_EXT_2_flows`. **Les colonnes de chaque prise :** `f_moteur/shared/f_organs/f_time.mjs` et `f_envelopes.mjs`. **La liste :** RJSF-RP-02, feuille des pistons.
:::
