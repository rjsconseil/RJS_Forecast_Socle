---
titre: La période, prêtée par l'hôte
chapeau: Le Moteur du site connaît les cycles, leurs clôtures et leurs instantanés. Celui-ci n'en a pas. Il pose une seule question à son hôte : dans quelle période sommes-nous, et quand finit-elle ?
image: l'horloge de bord, que le moteur consulte sans la posséder
origine: le chapitre 11 de RJSF-MR-01, qui décrit les cycles et leur clôture ; aucun organe `F_` n'en est issu
pieces: `F_EXT_T_period`
---
## Un moteur sans calendrier

Le chapitre 11 du premier manuel est l'un des plus riches : un cycle ancré sur la paie, une clôture en trois temps, des chiffres que l'on fige. Rien de cela n'a été repris ici, et c'est un choix.

Un cycle est une façon d'organiser un budget. Une entreprise compterait en exercices, une association en saisons, un atelier en mois. Si le Moteur de Financement avait son propre cycle, il l'imposerait à tous ses hôtes, ou il en aurait deux dans le même site.

Il emprunte donc la période à celui qui la connaît.

## Une question, trois réponses

La prise s'appelle `F_EXT_T_period`. L'hôte y branche une fonction. Le moteur lui donne un jour, et reçoit une **clé**, un **début** et une **fin**, ou rien du tout.

{{figure: periode-pretee | Une même question, trois hôtes. :: Le moteur n'a pas besoin de savoir ce qu'est un cycle. Il lui suffit d'une date de fin.}}

La lettre `T` est celle des traducteurs : cette prise traduit le temps de l'hôte dans la langue du moteur.

## À quoi sert la fin d'une période

Une seule règle en dépend, mais elle compte. Quand un dépassement est accordé, qui l'accorde n'a pas forcément l'argent sous la main. Le moteur le réserve donc tout de suite, et ne le **facture** au financeur qu'à la fin de la période.

Au moment de l'accord, le moteur inscrit sur le dépassement la clé de la période et sa date de fin. Il n'aura plus à reposer la question. Même si le calendrier change ensuite, la date convenue reste celle du jour de l'accord.

:::exemple
Le 27 décembre, le dépassement de 30 € de Léa est accordé. Forecast répond : la période est `2026-12`, elle finit le 24 janvier 2027. Le dépassement sera facturable à cette date. Avant, le moteur refuse et le dit : « Les dépassements autorisés seront facturables le 24 janvier 2027 : rien à facturer avant. »
:::

## Quand l'hôte n'a pas de période

Le moteur doit pouvoir servir un hôte qui ne compte pas en périodes. Si la prise est vide, ou si l'hôte répond « rien », un dépassement accordé est facturable tout de suite. Rien n'attend une date que personne ne connaît.

Il existe une troisième possibilité. Quand le réglage `decisions.overrunBillingMode` vaut `none`, le dépassement est acquis dès l'accord. Il agrandit l'enveloppe et n'est jamais facturé. La période ne sert alors à rien, et le moteur ne la demande pas.

## Ce que devient un cycle clôturé

La clôture reste l'affaire du Moteur du site. Lorsqu'un cycle de Forecast se termine, c'est lui qui fige les chiffres et ouvre la suite. Le Moteur de Financement n'intervient que si on le lui demande, pour facturer les dépassements échus ou pour clôturer une enveloppe.

De son côté, il garde ce qui doit rester vrai après coup. Une enveloppe abandonnée conserve son bilan. Une enveloppe clôturée ne se rouvre pas. Un dépassement facturé ne change plus.

:::branchement La période branchée aujourd'hui
Dans Forecast, au 30 décembre 2026, la prise `F_EXT_T_period` est branchée par le module Financement. La réponse vient de l'application Mon projet de vie, qui donne le cycle budgétaire en cours : sa clé, son premier et son dernier jour. Sans cycle actif, elle ne répond rien, et un dépassement accordé est facturable tout de suite.
:::

:::image
Le moteur d'une voiture n'a pas de montre. Il lui arrive pourtant de devoir savoir l'heure : pour l'entretien, ou pour un enregistrement. Il la lit alors à l'horloge de bord. Si l'on change de voiture, il lit une autre horloge.
:::

:::retenir
Le moteur ne connaît pas les cycles. Il demande la période en cours, note sa fin sur le dépassement, et n'y revient plus.
:::

:::detail
**La prise :** `f_moteur/api/f_time/f_time.mjs`, fonction `periodOf`. **Son emploi :** `f_moteur/api/f_decisions/f_decisions.mjs`, au moment de l'accord. **Les cycles du site :** {{MR-01 § 11}}.
:::
