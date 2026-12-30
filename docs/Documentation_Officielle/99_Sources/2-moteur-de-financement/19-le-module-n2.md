---
titre: Le module Financement, relais du moteur
chapeau: Le moteur ne connaît pas Forecast, et les applications ne connaissent pas le moteur. Entre les deux, un module de niveau N2, Financement, traduit et transmet. Autrefois, tout était chez lui. Le nom est resté, le métier est parti dans le moteur.
image: le faisceau d'origine du véhicule, raccordé au nouveau moteur par un connecteur
origine: l'ancien module Financement ; dans RJSF-MR-01, le chapitre 19 décrit la porte du site, CHUB, par laquelle passent ses demandes
pieces: `F_EXT_C_host`, `F_EXT_C_readings`, `F_EXT_C_settings`, `F_EXT_C_targets`, `F_EXT_T_period`
---
## Ce qu'est un relais

Le module tient en sept fichiers et un peu plus de cinq cents lignes. Il en comptait près de mille sept cents avant de devenir un relais. Il ne décide plus ce qu'est un plafond ni quand un dépassement est facturable. Il fait trois choses.

- **Brancher.** Il monte le moteur au premier geste, une seule fois, avec ce que Forecast met sur ses prises.
- **Transmettre.** Trente et une fonctions du moteur sont offertes aux autres modules, sous leur propre nom, avec neuf petites lectures d'objets.
- **Garder ce qui est propre au site.** Ses adresses, ses réglages dans la page Réglages, ses contrôles dans l'inspecteur, ses vues d'administration.

{{figure: relais | Le module N2, entre les applications et le moteur. :: Les applications ne voient que le module. Le moteur ne voit que ses prises.}}

## Huit branchements

| Prise | Ce que Forecast y met |
|---|---|
| `F_EXT_C_host` | Object Management, présenté sous la forme des dix fonctions attendues |
| `F_EXT_C_readings` | Cinq lectures du Moteur du site, qui rapportent les résultats du moteur |
| `F_EXT_C_settings` | Les réglages du site, application par application |
| `F_EXT_C_schema` | Six informations de plus dans le bilan d'un abandon |
| `F_EXT_C_targets` | Les cibles déclarées par les modules Budget et Famille |
| `F_EXT_T_period` | Le cycle budgétaire en cours, donné par l'application Mon projet de vie |
| `F_EXT_T_error` | La forme d'erreur du site |
| `F_EXT_T_format` | Les formats de montants et de dates du site |

La première est remarquable. La pièce qui présente Object Management au moteur, `m_hote.mjs`, ne nomme ni le financement ni aucune application. Elle pourrait servir à brancher un autre moteur demain.

## Trois façons de s'en servir

Les autres modules n'appellent pas tous le moteur de la même manière.

- **Une action complète** : ouvrir une enveloppe, décider d'une demande, abandonner. Le module la transmet telle quelle. Il y en a treize.
- **Un geste au milieu d'une écriture** : le module Budget crée un projet **et** son enveloppe. Les deux doivent réussir ou échouer ensemble. Il emploie donc un des douze gestes prévus pour s'insérer dans une écriture déjà commencée.
- **Une lecture** : une enveloppe, une liste, l'aperçu d'un abandon. Il y en a six. Neuf accès plus simples s'y ajoutent, qui donnent un objet sans ses chiffres : une enveloppe, ses demandes, ses dépassements, ses retours.

À cela s'ajoute `ouvrirPartage`, qui donne à une application les gestes d'une enveloppe tenue à plusieurs (chapitre 12).

## Qui s'en sert

{{figure: clients | Trois applications, un seul moteur. :: Chaque application appelle le même service, qui adopte le comportement qu'elle a choisi.}}

Trois modules de service ou d'application l'emploient directement. **Budget** finance les projets et leurs tâches. **Mon projet de vie** donne la période en cours et regarde, à la clôture d'un cycle, ce qui attend encore une décision. **Famille** gère les enveloppes d'un foyer, avec d'autres règles : plusieurs dépassements en attente, un accord acquis sans facturation, une enveloppe ouverte à 0 €.

Un quatrième module, l'application **Financer**, nommée « Financement » dans les menus, est le poste de pilotage du moteur. Elle le décrit, liste les enveloppes et permet d'agir sur elles : décider, facturer, libérer, reprendre, clôturer (chapitre 20). Elle ne crée ni enveloppe ni projet. Elle prouve qu'une application peut s'appuyer sur le moteur sans passer par le budget.

## Un comportement par application

Le même moteur sert à la fois Famille, qui veut plusieurs dépassements en attente, et Mon projet de vie, qui n'en veut qu'un. Il ne connaît pourtant ni l'une ni l'autre.

Ce sont les appels signés du site qui règlent la question ({{MR-01 § 18}}). Quand Famille appelle, le module lit les réglages prévus pour elle et les donne au moteur par la prise `F_EXT_C_settings`. À l'ouverture d'une enveloppe, six d'entre eux sont **recopiés** avec elle. Si l'application change d'avis ensuite, les enveloppes déjà ouvertes gardent les règles sous lesquelles elles sont nées.

## Ce qu'il garde encore

Le relais a été allégé le 26 décembre 2026 : dix-sept fonctions et libellés que plus rien n'employait ont été retirés. Il lui reste trois choses en propre.

- **Des listes de valeurs**, partagées avec la description des tables du site.
- **Quelques tests simples** sur l'état d'un objet. Cette demande est-elle ouverte ? Ce retour est-il annulé ?
- **Trois options de Forecast**, relues à chaque demande : réserver sur le solde prévu, étaler une enveloppe, distinguer un investissement.

Pour lire une enveloppe, une demande ou un dépassement, les modules Budget et Mon projet de vie passent toujours par lui.

:::branchement Le relais aujourd'hui
Au 30 décembre 2026, les écritures passent par la transaction d'Object Management (`F_EXT_C_host`), et une copie en est faite aussitôt dans le schéma `Financement`. Après chaque écriture, le relais demande au moteur de refaire ses résultats, avec `PROC_FN_preparer_resultats`. Les chiffres que lisent les écrans viennent tous de là (chapitre 23).
:::

:::image
Quand on remplace le moteur d'une voiture ancienne, on ne refait pas tout le câblage. On ajoute un connecteur : d'un côté le faisceau d'origine, de l'autre le nouveau moteur. Le conducteur ne voit pas la différence, et c'est le but.
:::

:::retenir
Le module branche, transmet et garde ce qui est propre au site. Les règles d'une enveloppe sont dans le moteur, et c'est lui qui décide.
:::

:::detail
**Le module :** `api/src/modules/financement/`, sept fichiers, 527 lignes. **La prise du site :** `api/src/moteur/m_objets/m_hote.mjs`. **Les adresses :** seize routes sous `/api/financement/`, demandées par CHUB. **La liste :** RJSF-RP-02 donne les fonctions relayées, RJSF-RP-04 les demandes CHUB.
:::
