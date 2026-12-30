---
titre: Modèle de données EP-INS et objets JS Installation
chapeau: Les deux tables `EP_INS_deployments` et `EP_INS_checks` dans `"Operations"`, leurs constantes d’états et les fonctions exportées `ep_ins_*`.
pieces: EP_INS_deployments, EP_INS_checks, EP_EXP_instances
---
## Les deux tables `"Operations"."EP_INS_*"`

Déclarées dans `api/src/modules/exp/schemas.mjs` (`EP_EXP_KINDS` et `EP_EXP_SCHEMAS`), les deux tables de `EP-INS` dépendent obligatoirement de `EP_EXP_instances` via la clé étrangère `instanceId` et utilisent les préfixes OM exclusifs `eid` et `eic`.

### Table `EP_INS_deployments` (collection `ep_ins_deployments`, kind `ep_ins_deployment`, préfixe `eid`)

| Colonne SQL | Type déclaratif `M_EXT_C_schema` | Rôle et comportement métier |
| :--- | :--- | :--- |
| `instanceId` | `fk!:ep_exp_instances` (indexé) | Instance Forecast cible du déploiement |
| `source` | `enum:github\|local` | Origine du livrable déployé (défaut `'github'`) |
| `targetRef` | `text!` | Tag, branche ou étiquette de version déployée (ex. `v1.3.0`) |
| `commitSha` | `text` | Empreinte Git exacte du code déployé |
| `dryRun` | `boolean` | Indique une exécution à blanc sans modification en production |
| `dbMigrated` | `boolean` | Trace l’application d’une migration `npm run base:mettre-a-jour` |
| `status` | `enum:planifie\|en_cours\|reussi\|echec\|annule\|rollback` | Statut du déploiement (constantes `EP_EXP_STATUTS.deploiement`) |
| `startedAt` | `timestamptz` | Horodatage de début (défaut `tx.now`) |
| `finishedAt` | `timestamptz` | Auto-renseigné à `tx.now` dès que `status` est terminal (`reussi`, `echec`, `rollback`, `annule`) |
| `summary` | `text` | Synthèse lisible (défaut `Déploiement <targetRef> (<status>)`) |
| `details` | `jsonb` | Métadonnées complémentaires (durée, étapes, artefacts CLI) |

### Table `EP_INS_checks` (collection `ep_ins_checks`, kind `ep_ins_check`, préfixe `eic`)

| Colonne SQL | Type déclaratif `M_EXT_C_schema` | Rôle et comportement métier |
| :--- | :--- | :--- |
| `instanceId` | `fk!:ep_exp_instances` (indexé) | Instance Forecast auditée |
| `checkType` | `enum:deploy_check\|base_verifier\|certifier_installation\|controle_local` | Famille de vérification (défaut `'controle_local'`) |
| `status` | `enum:ok\|warning\|fail` | Verdict global (`EP_EXP_STATUTS.controle`) |
| `attestationSha256` | `text` | Empreinte SHA-256 (`16` hex) calculée sur le bilan structuré |
| `passedCount` | `int>=0` | Nombre de contrôles élémentaires conformes |
| `failedCount` | `int>=0` | Nombre de contrôles élémentaires en échec |
| `summary` | `text!` | Phrase de bilan horodatée (ex. `5/5 vérifications conformes`) |
| `details` | `jsonb` | Tableau `checks[]`, `nodeVersion`, `rssMb`, `appVersion`, `siteEnvPresent` |
| `checkedAt` | `timestamptz` | Horodatage UTC de la capture |

## Les objets JavaScript `ep_ins_*`

L’implémentation repose sur quatre symboles exportés vérifiés dans le code source :

### Service socle `ep_ins_creerServiceInstall` (`api/src/modules/exp/install/index.mjs`, `PF-J2A-0631`)

- `listerDeploiements(ctx, query)` : filtre optionnel par `instanceId` et `status`, tri `startedAt DESC`.
- `enregistrerDeploiement(ctx, input)` : commande `exp.install.deploiement.enregistrer`, vérifie la propriété `om.owned` sur l’instance cible et calcule automatiquement `finishedAt` si le statut est terminal.
- `listerControles(ctx, query)` : filtre optionnel par `instanceId` et `checkType`, tri `checkedAt DESC`.
- `executerControleLocal(ctx, input)` : commande `exp.install.controle.executer_local`, résout l’instance demandée (ou par défaut `isLocal`, sinon la première instance), appelle `executerVerificationsLocalesSures({ tablesOperations: EP_EXP_COLLECTIONS_OPERATIONS.length, anomaliesDb: 0 })` et persiste l’objet `ep_ins_check`.

### Extension V2 Maintenance (`api/src/modules/exp/demandes-maintenance-v2.mjs`)

- **`EP_INS_DEMANDES_V2`** (`PF-J2A-0557`) : déclare le contrat gelé `CHUB.EXP.CORE.TOPOLOGIE.LIRE` (`GET /core/topologie`).
- **`ep_ins_creerServiceMaintenanceV2({ om, stateOf, observabilite, exige, racine })`** (`PF-J2A-0632`) : assemble `lireTopologie(ctx)` en croisant `observabilite.lireSanteSql` / `pgSante`, la version PostgreSQL de l’instance locale, le catalogue `SCHEMAS_FORECAST` (4 schémas), la détection disque des trois emplacements SBOM et les trois liens d’administration (`LIENS_ADMIN`).
- **`ep_ins_routesMaintenanceV2(s)`** (`PF-J2A-0633`) : câble la route `GET /api/exp/core/topologie` sur le routeur de `exp`.
