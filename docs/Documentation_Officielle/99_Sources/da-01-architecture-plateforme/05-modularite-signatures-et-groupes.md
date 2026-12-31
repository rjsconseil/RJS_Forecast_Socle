---
titre: Un service, plusieurs applications
chapeau: Un même service adapte son comportement à chaque application sans contenir un seul nom d'application. La signature dit qui appelle ; la base dit comment se comporter.
pieces: `M_app_signatures`, `M_app_module_params`, `M_app_groups`, `REG_parameters`
---
## Deux points de vue

Dans RJS Forecast, les niveaux N2 et N3 ne se regardent pas de la même façon :

- **Pour une application N3**, un module N2 est un **service** qu'elle invoque pour exécuter une capacité métier (gérer une enveloppe, un cycle, un plafond ou un actif).
- **Pour un module N2**, les appelants N3 sont des **applications clientes** auxquelles il offre des leviers de comportement configurables, **sans jamais tester leur nom en dur** (`api/test/admin-modules.test.mjs` vérifie qu'un service N2 ne nomme aucune application).

## Appels signés et table `M_app_module_params`

Chaque application N3 inscrite par sa fiche `shared/applications/<id>.json` possède une signature unique enregistrée dans `M_app_signatures`. Lorsqu'elle appelle un module N2, elle transmet sa signature. Le socle décode cette signature et résout le profil complet des paramètres de modularité pour le couple `(application appelante, module service appelé)` depuis `M_app_module_params`.

Un principe strict délimite ce qui relève de cette table :

| Nature du paramètre | Où il se gère | Exemple concret |
|---|---|---|
| **Comportement structurel partagé** à l'échelle de toute l'application N3 | Base de données (`M_app_module_params`, éditable dans `/admin/<Module>`) | Activer la réservation dès l'engagement, autoriser la multi-source cycle+patrimoine, exiger ou non la clôture de cycle. |
| **Paramètre d'exécution contextuel** propre à un appel ou un écran | Niveau applicatif dans le module N3 | Jour d'ancrage d'un cycle particulier, montant d'une opération, filtre d'affichage d'un tableau. |

Pour des raisons de performance, le module N3 peut charger son jeu de paramètres une fois pour toutes, tout en conservant la transmission systématique de sa signature vers le module N2 afin de permettre toute spécialisation ultérieure côté service.

## Faire coopérer deux applications : `M_app_groups`

Une application N3 expose systématiquement ses capacités sans les verrouiller elle-même : le contrôle d'accès inter-applications vit **hors du module**, dans la table `M_app_groups`. Deux applications N3 (par exemple une application scindée en deux spécialités, ou une application appelant des fonctionnalités de `Financement`) ne peuvent s'appeler entre elles que si elles appartiennent à un même groupe actif déclaré dans `M_app_groups`.

Ce mécanisme permet de rattacher a posteriori une application existante à un groupe d'applications nouvelles sans modifier une seule ligne de l'application appelée.

:::retenir
Les modules N2 sont modulables par profil en base (`M_app_module_params`), les modules N3 sont toujours ouverts et leurs appels croisés sont gouvernés de l'extérieur par `M_app_groups`.
:::

:::detail
Implémentation et preuves : `m_moteur/api/m_services/m_signatures.mjs`, `api/src/modules/administration/index.mjs`, `api/test/admin-modules.test.mjs`, `docs/socle/APPLICATIONS-ET-SERVICES.md`.
:::
