---
titre: Paramétrer les modules N2 et les profils N3
chapeau: Comment utiliser les pages /admin/<Module> pour moduler le comportement de chaque service N2 selon l'application N3 appelante, sans écrire une ligne de code.
pieces: `REG_parameters`, `REG_settings_journal`, `M_app_module_params`, `M_app_signatures`
---
## Les trois leviers de paramétrage sans redéploiement

RJS Forecast sépare strictement le **code générique des services** de leur **paramétrage de conduite**. Un administrateur peut adapter le comportement de la plateforme à chaud depuis l'interface `/admin` et `/reglages`, avec traçabilité complète dans `REG_settings_journal` et retour possible à la valeur livrée d'usine.

{{figure: flux-parametrage-rjsf | Les trois canaux de paramétrage dynamique de RJS Forecast. :: Chaque réglage est persisté en PostgreSQL 17, historisé et immédiatement actif sans redémarrer le serveur.}}

## Régler un module depuis `/admin/<Module>`

La page `/admin` recense l'ensemble des modules de la plateforme (`N0` à `N3`). Cliquer sur n'importe quel module ouvre sa page dédiée `/admin/<Module>` (accessible par identifiant, nom affiché ou alias : `/admin/Financement`, `/admin/Budget`, `/admin/Patrimoine`, `/admin/Cycle`, etc.).

Chaque page affiche deux volets :

1. **Les réglages propres du module** (`REG_parameters`), groupés par famille, avec leur valeur livrée, leur origine (`Valeur livrée` vs `Réglé`), leur historique inversé et un bouton de rétablissement en un clic.
2. **Les profils par application N3 servie** (`M_app_module_params`), qui permettent de moduler le module N2 différemment pour *Mon projet de vie*, *Budget Famille* ou *Financement* sans aucune condition en dur dans le code.

## Exemple type : les six leviers du module Financement

Sur `/admin/Financement`, le relais N2 du Moteur de Financement `F_` expose notamment les leviers qui différencient les comportements par application appelante :

- prise en compte des enveloppes dès la réservation prévisionnelle ou uniquement au règlement ;
- sources de financement autorisées (cycle courant, patrimoine, multi-sources) ;
- autorisation et circuit de validation des dépassements ;
- étalement multi-cycles et gestion des retours financés ;
- règle de clôture de cycle requise ou facultative pour l'application appelante.

## Cinq évolutions à activer

Ces possibilités sont livrées et inactives. On les active application par application, sans redéployer.

| Évolution | Réglage | Page | Effet |
|---|---|---|---|
| A, actifs du patrimoine | `patrimoine.actifsActifs` | `/admin/Patrimoine` | Biens, valeur dans le temps, liquidités séparées |
| A, projets d'investissement | `financement.modeInvestissementActif` | `/admin/Financement` | Un projet peut être un investissement |
| B, réservation prévue | `financement.reserverEnveloppeSurPrevu` | `/admin/Financement` | Le reste d'une enveloppe compte dès la réservation |
| C, étalement | `financement.etalementActif` | `/admin/Financement` | Une enveloppe se remplit sur plusieurs cycles |
| D, plusieurs budgets | `budget.consolidationActive` | `/admin/Budget` | Vue réunie sans double comptage |
| E, cadences | `cycle.cadencesAutorisees` | `/admin/Cycle` | Autres rythmes que le mois et familles de charges |

Avant d'en activer une, créer un point de restauration dans `/reglages/historique`.

## Discipline de paramétrage (ce qui va en base vs en N3)

Seuls les paramètres **partagés à l'échelle de tous les appels d'une application N3** vont dans `M_app_module_params` (par exemple : activer la gestion de cycle ou la réservation). Les valeurs propres à un dossier ou à une saisie particulière (par exemple : jour d'ancrage d'un foyer précis ou plafond d'un poste) restent gérées au niveau applicatif ou dans les données métier du profil.

:::retenir
Chaque module du socle déclare au moins un paramètre de configuration éditable dans `/admin/<Module>`, contrôlé en CI par `api/test/admin-modules.test.mjs` et `controle:pilotage`.
:::

:::detail
Écrans et API : `web/src/app/admin/admin-module.page.ts`, `api/src/modules/administration/index.mjs`, `api/test/admin-modules.test.mjs`.
:::
