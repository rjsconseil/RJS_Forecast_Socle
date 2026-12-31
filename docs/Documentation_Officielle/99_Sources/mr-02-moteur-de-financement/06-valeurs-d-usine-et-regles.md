---
titre: Les valeurs d'usine et les règles
chapeau: Sept réglages et vingt-deux formules suffisent à conduire le moteur. Mais une enveloppe ouverte garde les règles qu'elle a reçues ce jour-là, même si les réglages changent ensuite.
image: la cartographie, et la consigne donnée à chaque réservoir le jour où on le pose
origine: le chapitre 6 de RJSF-MR-01 pour les trois étages d'un réglage
pieces: `F_settings`, `F_setting_values`, `F_setting_history`, `F_formula_values`, `F_envelope_rules`, `F_FUNC_setting`
---
## Sept réglages

Le Moteur du site a près de huit cents réglages, parce qu'il porte aussi les mots et l'apparence. Celui-ci n'en a que sept. Chacun change une règle du financement.

| Réglage | La question à laquelle il répond | Valeur d'usine |
|---|---|---|
| `time.horizonDays` | Sur combien de jours une répétition sans fin compte-t-elle comme engagée ? | 365 |
| `envelopes.allowZeroAllocation` | Une enveloppe à 0 € est-elle déjà active ? | non |
| `allocation.reservationMode` | Que réserve un sous-élément : sa part, ou ce qui le couvre vraiment ? | sa part |
| `decisions.allowMultiplePendingOverruns` | Plusieurs dépassements peuvent-ils attendre une réponse en même temps ? | non |
| `decisions.overrunBillingMode` | Un dépassement accordé se facture-t-il en fin de période, ou est-il acquis tout de suite ? | en fin de période |
| `decisions.overrunFundingSource` | Quand il y a plusieurs sources, laquelle paie un dépassement ? | le cycle |
| `lifecycle.releaseOnInactive` | Une enveloppe arrêtée rend-elle l'argent non dépensé ? | non |

S'y ajoutent les vingt-deux formules, présentées au chapitre 7.

## Quelle valeur l'emporte

La règle est celle du premier moteur : on ne remplace pas la valeur d'usine, on la **recouvre**.

{{figure: trois-etages | Les trois étages d'un réglage. :: `F_FUNC_setting` suit cet ordre dans la base, et le code `f_` suit le même.}}

Une seule table porte les deux premiers étages, là où le Moteur du site en emploie deux. Une ligne de `F_setting_values` au nom d'un profil ne vaut que pour lui. Une ligne au nom de `*` vaut pour tous.

Les formules n'ont que deux étages, la valeur changée et celle d'usine. Un même calcul doit donner le même résultat pour tout le monde : une formule n'est jamais personnelle.

## Les règles reçues à la naissance

Voici une idée qui n'existe pas dans le Moteur du site. Six des sept réglages ne s'appliquent pas à tout instant. Ils sont lus **au moment où une enveloppe s'ouvre**, recopiés dans `F_envelope_rules`, et l'enveloppe les garde ensuite.

{{figure: regles-naissance | Un réglage change, les enveloppes déjà ouvertes gardent leur règle. :: Seul l'horizon des échéances n'est pas recopié : il est relu à chaque calcul.}}

Ce choix protège les engagements. Quand Léa a ouvert l'enveloppe du vélo, un dépassement accordé se facturait en fin de période. Si le site décide en janvier qu'il est acquis tout de suite, son enveloppe ne change pas de comportement en cours de route. La suivante, elle, naîtra avec la nouvelle règle.

Une enveloppe porte aussi quelques règles qui ne viennent d'aucun réglage, choisies à l'ouverture ou plus tard : si elle est essentielle, si elle finance une consommation ou un investissement, comment se mesure le temps passé et à quel taux.

:::exemple
Le 10 janvier, un administrateur passe `decisions.overrunBillingMode` à `none`. Léa ouvre le lendemain une enveloppe « Casque » de 80 €. Un dépassement accordé sur le casque agrandira l'enveloppe aussitôt. Un dépassement accordé sur le vélo attendra toujours le 24 janvier pour être facturé.
:::

## Changer, et revenir

Changer un réglage passe par `F_EXT_L_changeSetting`, changer une formule par `F_EXT_L_changeFormula`. La valeur est contrôlée avant d'être écrite. Pour une formule, la base recompile aussitôt les calculs qui l'emploient (chapitre 7).

Revenir à l'origine est encore plus simple : on demande le changement **sans donner de valeur**. La ligne est effacée, et l'étage du dessous reprend la parole.

:::attention Ce que le moteur laisse à son hôte
Le Moteur du site entoure chaque changement d'un droit, d'une révision, d'un journal et de points de restauration. Le Moteur de Financement n'en reprend qu'une partie. Chaque changement de réglage est noté dans `F_setting_history`, avec l'ancienne valeur, la nouvelle, l'auteur et l'heure. Un changement de formule, lui, n'est pas noté. Et rien ne vérifie qui a le droit de changer : c'est à l'hôte de décider qui accède à ces deux leviers.
:::

## Quand l'hôte tient les réglages

Un hôte qui a déjà ses propres réglages les branche sur la prise `F_EXT_C_settings`. Le moteur lui demande alors chaque valeur, et refuse qu'on la change chez lui : « l'hôte tient ce réglage, c'est là qu'il se change ». Il n'y a donc jamais deux endroits pour une même décision.

:::branchement D'où viennent les réglages aujourd'hui
Dans Forecast, au 30 décembre 2026, les réglages et les formules se changent dans la page Réglages du site. La prise `F_EXT_C_settings` donne au code les réglages `financement.…`, avec une valeur par application : un dépassement est facturé à la fin du cycle pour Mon projet de vie, acquis tout de suite pour Budget Famille.

Du côté de la base, le site recopie l'horizon des échéances dans `F_setting_values` et les vingt-deux formules dans `F_formula_values`. Changer une formule dans cette page recompile donc aussitôt les pistons du moteur. Les règles reçues à la naissance sont gardées dans `FN_envelope_rules`, et recopiées dans `F_envelope_rules`.
:::

:::retenir
Profil d'abord, tous ensuite, usine enfin. Et une enveloppe garde les règles du jour où elle a été ouverte.
:::

:::detail
**Dans la base :** `f_moteur/base-de-donnees/f_catalog.sql` pour les tables, `f_core.sql` pour `F_FUNC_setting`. **Dans le code :** `f_moteur/api/f_calculations/f_calculations.mjs`. **Les réglages du site, application par application :** RJSF-RP-01.
:::
