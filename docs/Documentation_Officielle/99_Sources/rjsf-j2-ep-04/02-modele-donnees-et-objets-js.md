---
titre: Modèle de données EP-DST et objets JS Distribution
chapeau: Quatre tables `EP_DST_*` isolées dans `"Operations"` (`edp`, `edr`, `edi`, `edc`) et le service `ep_dst_creerServiceDistrib` déléguant 100 % de la compatibilité à PostgreSQL 17.
pieces: EP_DST_packages, EP_DST_releases, EP_DST_installations, EP_DST_compat_checks, M_EXT_C_schema, M_EXT_L_mutate
---
## Les quatre tables `"Operations"."EP_DST_*"`

Déclarées dans `api/src/modules/exp/schemas-p3.mjs` (`EP_DST_COLLECTIONS`, `EP_DST_STATUTS`, `EP_DST_KINDS`, `EP_DST_SCHEMAS`) puis fusionnées dans `schemas.mjs`, les quatre tables utilisent les préfixes OM exclusifs **`edp`**, **`edr`**, **`edi`** et **`edc`** sans aucune collision avec le socle ni les lots P1/P2.

| Table SQL (`"Operations"`) | Kind OM & Préfixe | Colonnes structurantes (`M_EXT_C_schema`) | Index & Clés étrangères |
| :--- | :--- | :--- | :--- |
| **`EP_DST_packages`** (`PF-J2M-0700`) | `ep_dst_package` (`edp`) | `appId` (`text!`), `label` (`text!`), `categorie` (`metier\|programme\|exploitation`), `description`, `sqlSchema`, `sqlPrefix`, `chubPrefix`, `basePath`, `latestVersion`, `servicesN2` (`text[]`) | Unique sur `(user_id, appId)` |
| **`EP_DST_releases`** (`PF-J2M-0701`) | `ep_dst_release` (`edr`) | `packageId`, `version` (`text!`), `archiveName` (`text!`), `sizeBytes` (`int>=0`), `sha256` (`text!`), `manifest` (`jsonb`), `releaseNotes`, `publishedAt` | `fk!:ep_dst_packages` (indexé) |
| **`EP_DST_installations`** (`PF-J2M-0699`) | `ep_dst_installation` (`edi`) | `instanceId`, `releaseId`, `packageId`, `status` (`planifie\|installe\|maj_dispo\|desinstalle_code\|retire`), `installedAt`, `backupRef`, `dryRunReport` (`jsonb`) | `fk!` vers `ep_exp_instances`, `ep_dst_releases`, `ep_dst_packages` |
| **`EP_DST_compat_checks`** (`PF-J2M-0698`) | `ep_dst_compat_check` (`edc`) | `instanceId`, `releaseId`, `compatible` (`boolean`), `conflicts` (`jsonb`), `missingDeps` (`jsonb`), `checkedAt` | `fk!` vers `ep_exp_instances`, `ep_dst_releases` (indexés) |

Les statuts sont centralisés dans la constante gelée `EP_DST_STATUTS` (`schemas-p3.mjs`) afin de proscrire toute chaîne magique dans le code métier : `categorie` (`metier`, `programme`, `exploitation`) et `installation` (`planifie`, `installe`, `maj_dispo`, `desinstalle_code`, `retire`, plus l’état dérivé `non_installe` produit par `FUNC_EP_DST_matrice_flotte`).

## Le service JavaScript `ep_dst_creerServiceDistrib`

Exposé par `api/src/modules/exp/distrib/index.mjs` (`PF-J2A-0627`), le service **`ep_dst_creerServiceDistrib({ om, stateOf, lecture, exige })`** respecte trois règles d’ingénierie strictes :

1. **Zéro logique de compatibilité en JS** : le helper interne `lireCompatSql(state, instanceId, releaseId)` lit directement la clé `${instanceId}:${releaseId}` dans la lecture SQL nommée `epDstCompatibilite` (et ne re-calcule jamais les collisions côté Node.js).
2. **Protection codée en dur de l’interface standard** : la constante `APP_STANDARD_PROTEGEE = 'mon-projet-de-vie'` déclenche immédiatement `fail('FORBIDDEN_BY_RULE', ...)` dans `planifierDesinstallationDistrib` si l’on tente de planifier son retrait.
3. **Générateur de commandes d’installation (`construireCommandesInstallation`)** : assemble les commandes exactes `app:empaqueter`, `app:installer --dry-run`, `app:installer` et la liste `etapesApres` (ajoutant `npm run base:mettre-a-jour` dès que `pkg.sqlPrefix` est renseigné ou `pkg.sqlSchema !== 'public'`).
4. **Générateur de plan de désinstallation (`construirePlanDesinstallation`)** : bâtit le plan symétrique en deux objets distincts `temps1` (`donneesPreservees: true`) et `temps2` (`sansCascade: true`, `gardeSqlState: '2BP01'`).

Lors de la publication d’un paquet (`publierPaquetDistrib`), un garde-fou `avant` dans `om.M_EXT_L_mutate` rejette tout doublon d’`appId` avec le code `CONFLICT`. Lors de l’enregistrement d’une release (`enregistrerReleaseDistrib`), `latestVersion` est automatiquement mis à jour sur le paquet parent `ep_dst_package` dans la même transaction OM.
