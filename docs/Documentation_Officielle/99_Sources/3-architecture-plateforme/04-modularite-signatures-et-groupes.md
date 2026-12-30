---
titre: Modularité par signatures N3↔N2 et groupes N3↔N3
chapeau: Comment un même service N2 adapte son comportement à chaque application N3 sans jamais contenir un seul nom d'application dans son code, et comment deux applications N3 coopèrent en sécurité.
pieces: `M_app_signatures`, `M_app_module_params`, `M_app_groups`, `REG_parameters`
---
## Le principe de séparation de point de vue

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

Pour des raisons de performance, le module N3 peut charger son jeu de paramètres résolus de façon transparente, tout en conservant la transmission systématique de sa signature vers le module N2 afin de permettre toute spécialisation ultérieure côté service.

:::detail Clés Pivots `PF-*` (section)
`M_app_module_params` (`PF-J1M-0576`) ; `M_app_signatures` (`PF-J1M-0577`) — Onglet(s) : `03e_J1_Moteur1_public`.
:::

## Coopération entre applications N3 : les groupes `M_app_groups`

Une application N3 expose systématiquement ses capacités sans les verrouiller elle-même : le contrôle d'accès inter-applications vit **hors du module**, dans la table `M_app_groups`. Deux applications N3 (par exemple une application scindée en deux spécialités, ou une application appelant des fonctionnalités de `Financement`) ne peuvent s'appeler entre elles que si elles appartiennent à un même groupe actif déclaré dans `M_app_groups`.

Ce mécanisme permet de rattacher a posteriori une application existante à un groupe d'applications nouvelles sans modifier une seule ligne de l'application appelée, tout en empêchant par une règle technique toute délégation anarchique.

:::retenir
Les modules N2 sont modulables par profil en base (`M_app_module_params`), les modules N3 sont toujours ouverts et leurs appels croisés sont gouvernés de l'extérieur par `M_app_groups`.
:::

:::detail
Implémentation et preuves : `api/src/moteur/m_services/m_signatures.mjs`, `api/src/modules/administration/index.mjs`, `api/test/admin-modules.test.mjs`, `docs/socle/APPLICATIONS-ET-SERVICES.md`.
:::

:::detail Clés Pivots `PF-*` (section)
`M_app_groups` (`PF-J1M-0575`) ; `M_app_module_params` (`PF-J1M-0576`) ; `api/src/modules/administration/index.mjs` (`PF-J1N-0040`) — Onglet(s) : `03e_J1_Moteur1_public`, `03c_J1_Socle_N0_N2`.
:::
