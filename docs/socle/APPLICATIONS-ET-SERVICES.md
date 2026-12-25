# Applications et services : qui appelle qui, et avec quels réglages

Une **application** (module de niveau 3 : BPM, Budget Famille, Financement) se sert de **services** (modules de niveau 2 : Budget,
Patrimoine, Financement…). Un service ne connaît aucune application : il a des réglages, et chaque application a les siens.

## Le chemin d'un appel

1. L'application déclare sa signature et ses services (`signature`, `servicesAppeles`, `profilServices` dans
   `services.mjs`).
2. Le socle lui donne ses services déjà signés : `socle.modules.financement` porte sa signature à chaque appel. Elle n'a
   rien à écrire de plus, et ne peut pas l'éviter.
3. Avant l'appel, le socle reconnaît la signature et vérifie qu'elle a droit au module. Ce contrôle est **hors des
   modules** (`api/src/moteur/m_reglages/m_services_apps.mjs`).
4. Le service lit ce qu'on attend de lui : `ctx.serviceConfig`, ou `socle.configService(etat, ctx)`.

Sans signature (route de recette, administration, test d'un service seul), le service suit ses réglages communs.

## Qui a le droit d'appeler quoi

| De | Vers | Condition |
|---|---|---|
| Application | Service | Le service est dans `servicesAppeles`, et n'est pas un middleware technique |
| Application | Autre application | Les deux partagent un groupe actif |
| Toute signature inconnue ou suspendue | — | Refusé (`FORBIDDEN_BY_RULE`) |

Le cycle est un middleware technique : une application ne l'appelle pas directement, mais il figure dans `servicesAppeles`
parce qu'il la sert à travers Budget, avec des réglages propres à elle.

Une application n'a pas de verrou interne : toutes ses fonctions sont offertes. Ajouter deux applications à un même groupe
suffit pour qu'elles s'appellent (`socle.serviceSigne(signature, 'autre')`), sans toucher à leur code.

## Les tables

| Table | Contenu |
|---|---|
| `M_app_signatures` | La signature de chaque application ; `actif = false` suspend ses appels |
| `M_app_groups`, `M_app_group_members` | Les groupes d'applications |
| `M_app_module_params` | Ce que chaque application attend de chaque service |

L'installation y écrit le profil complet livré avec chaque application. Une mise à jour de la base reprend les groupes et
les réglages faits à la main, et ajoute les nouveaux. Tout est lu en mémoire : aucun appel ne relit ces tables, qui sont
rechargées quand un réglage du site change.

**Ce qui n'y va pas** : tout ce qui dépend d'un cas (un montant, le jour où commence un cycle, une enveloppe). Ces données
restent à l'application.

## Ajouter un réglage par application

Dans les `parameters` du service :

```js
{ key: 'financement.allowZeroAllocation', type: 'boolean', default: false, modulableParApplication: true, scope: 'global', … }
```

Les choix (`choices`, `choiceLabels`), les bornes (`min`, `max`) et la description servent d'éditeur sur la page du module.
Une application qui veut une autre valeur la donne dans `profilServices`. Puis `npm run base:mettre-a-jour`.

Exemple : `cycle.gestionCycleActive`. À « Non » pour Budget Famille, ses cycles terminés n'attendent plus de clôture et le
socle refuse d'en clore un ; BPM garde les siennes. Le jour où commence un cycle reste une donnée de chaque foyer.

Exemple : les 6 règles d'enveloppe du Financement (`FN_envelope_rules`, figées à l'ouverture de chaque enveloppe : `allowMultiplePendingOverruns`, `overrunBillingMode`, `overrunFundingSource`, `allowZeroAllocation`, `subItemReservationMode`, `releaseOnInactive`) complétées par 3 options de module lues à chaud par application (`financement.reserverEnveloppeSurPrevu`, `financement.etalementActif`, `financement.modeInvestissementActif`, toutes à `false` par défaut).

De la même façon, les autres services exposent leurs propres réglages par application (tous neutres par défaut) :
- **Cycle (`/admin/Cycle`)** : `cycle.gestionCycleActive`, `cycle.cadenceCycleDefaut` (`'monthly'`), `cycle.cadencesAutorisees` (`'monthly'`).
- **Budget (`/admin/Budget`)** : `budget.consolidationActive` (`false`), `budget.categoriesChargesActives` (`false`).
- **Patrimoine (`/admin/Patrimoine`)** : `patrimoine.actifsActifs` (`false`), ainsi que la méthode par défaut (`patrimoine.methodeValorisationActifs`) et les 7 taux annuels signés standard par type d'actif (`patrimoine.tauxActif.<type>`).

Une application lit son profil avec `socle.profilApplication(etat).cycle` ; un service lit celui de son appelant avec
`socle.configService(etat)`.

## Les pages d'administration

Tout module a au moins un réglage, et un réglage a toujours un effet.


- `/admin/<Module>` : la page de chaque module, par son identifiant, son nom ou un alias. Ses réglages, puis ceux de chaque
  application qui s'en sert, avec leur historique et le retour à la valeur livrée. Demandes `CHUB.ADMIN.MODULE.LIRE`,
  `CHUB.ADMIN.MODULE.APP_PARAM.DEFINIR` et `CHUB.ADMIN.MODULE.APP_PARAM.REINITIALISER`.
- `/admin/interfaces`, « Interfaces Forecast » : l'interface qu'ouvre « RJS Forecast » depuis l'accueil.

Les réglages par application sont tracés dans Réglages › Historique. Les points de restauration et l'export des réglages ne
les contiennent pas : on revient en arrière depuis la page du module.

Garde-fou : `api/test/admin-modules-config.test.mjs`.
