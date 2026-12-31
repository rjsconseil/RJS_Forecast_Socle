---
titre: Modèle de données EP-EXP et objets JS Core
chapeau: Les deux tables `EP_EXP_instances` et `EP_EXP_manifests` dans `"Operations"`, leur automate `M_transitions` verrouillé en SQL et le service JavaScript `ep_exp_creerServiceCore`.
pieces: EP_EXP_instances, EP_EXP_manifests, M_states, M_transitions, M_EXT_L_mutate
---
## Les deux tables `"Operations"."EP_EXP_*"`

Déclarées dans `api/src/modules/exp/schemas.mjs` (`EP_EXP_COLLECTIONS_OPERATIONS`, `EP_EXP_KINDS` et `EP_EXP_SCHEMAS`), les deux tables de l’outil `EP-EXP` résident physiquement dans le schéma `"Operations"` et respectent les invariants Object Management (préfixes OM uniques `eci` et `ecm`, aucune colonne nommée `kind`, horodatages et révisions optimistes gérés par le noyau).

### Table `EP_EXP_instances` (collection `ep_exp_instances`, kind `ep_exp_instance`, préfixe `eci`)

| Colonne SQL | Type déclaratif `M_EXT_C_schema` | Rôle et contraintes |
| :--- | :--- | :--- |
| `code` | `text!` (index unique par utilisateur) | Code court d’identification (ex. `MAC-LOCAL`, `PROD-EU-01`) |
| `label` | `text!` | Libellé lisible de l’instance dans les écrans et la recherche `Cmd+K` |
| `environment` | `enum:local\|staging\|prod` | Environnement cible (défaut `staging` à la création) |
| `installMode` | `enum:M1\|M2\|M3\|M4\|M5\|M6` | Mode d’installation certifié (défaut `M3`, `M2` pour `MAC-LOCAL`) |
| `baseUrl` | `text` | URL d’accès HTTP/HTTPS de l’instance (ex. `http://127.0.0.1:4300`) |
| `pgVersion` | `text` | Version majeure PostgreSQL déployée (défaut `'17'`) |
| `nodeVersion` | `text` | Version runtime Node.js (défaut `process.version`) |
| `appVersion` | `text` | Version applicative du socle (défaut `'1.3.0'`, lue par `EP-DST`) |
| `status` | `enum:actif\|maintenance\|hors_ligne\|archive` | État opérationnel verrouillé par `M_transitions` (`SQLSTATE 23514`) |
| `isLocal` | `boolean` | Place l’instance locale en tête de tri et comme cible par défaut |
| `notes` | `text` | Remarques d’exploitation et particularités matérielles |

### Table `EP_EXP_manifests` (collection `ep_exp_manifests`, kind `ep_exp_manifest`, préfixe `ecm`)

| Colonne SQL | Type déclaratif `M_EXT_C_schema` | Rôle et contraintes |
| :--- | :--- | :--- |
| `instanceId` | `fk!:ep_exp_instances` (indexé par utilisateur) | Rattachement obligatoire à l’instance propriétaire |
| `versionLabel` | `text!` | Étiquette de révision du manifeste (ex. `v1.3.0-local`) |
| `yamlContent` | `text!` | Contenu déclaratif complet `forecast-instance.yaml` |
| `validationOk` | `boolean` | Verdict de la dernière exécution de `validerManifesteYaml` |
| `validationErrors` | `jsonb` | Liste ordonnée des erreurs de schéma ou de sécurité détectées |
| `validatedAt` | `timestamptz` | Horodatage UTC de la dernière validation enregistrée |

## Verrouillage du cycle de vie par `M_transitions` (`SQLSTATE 23514`)

Dans `api/src/modules/exp/etats.mjs`, les tableaux `EP_EXP_ETATS` et `EP_EXP_TRANSITIONS` enregistrent l’automate d’état de `EP_EXP_instances.status` dans `M_states` et `M_transitions`. Le trigger PostgreSQL `Operations.M_TRIG_transition_status` (`PF-J2M-1135`) rejette toute mutation illégale directement au niveau moteur (`SQLSTATE 23514`) :

| État de départ | Groupe `M_states` | Transitions autorisées | Règle métier appliquée |
| :--- | :--- | :--- | :--- |
| `actif` (initial) | `operationnelles` | `maintenance`, `hors_ligne`, `archive` | Exploitation normale du parc |
| `maintenance` | `operationnelles` | `actif`, `hors_ligne`, `archive` | Fenêtre d’intervention planifiée |
| `hors_ligne` | `degradees` | `actif`, `maintenance`, `archive` | Indisponibilité constatée ou arrêt |
| `archive` | `archives` | **`actif` uniquement** | Toute reprise repasse par une remise en service explicite |

## Validation YAML pure et objets JavaScript `ep_exp_*`

Le service **`ep_exp_creerServiceCore`** (`api/src/modules/exp/core/index.mjs`, `PF-J2A-0629`) expose exactement sept méthodes : `listerInstances`, `creerInstance`, `modifierInstance`, `lireSynthese`, `listerManifestes`, `enregistrerManifeste` et `validerManifeste`. Les mutations simples passent par `om.M_EXT_L_mutate` avec contrôle de révision optimiste (`expectedRevision: true`) sur les mises à jour ; l’enregistrement de manifeste passe par `om.command` afin de vérifier l’appartenance `om.owned(..., 'ep_exp_instance', ...)`.

La validation structurelle **`validerManifesteYaml(yamlContent)`** (`api/src/modules/exp/utilitaires.mjs`) est une fonction pure sans dépendance tierce qui contrôle sept exigences impératives :

1. Contenu non vide et présence exacte de `apiVersion: forecast.rjs/v1` et `kind: Instance`.
2. Présence des sections `metadata:` (avec `name` et `environment` dans `local|staging|production|prod`) et `target:` (avec `mode` dans `mac-launchd|linux-systemd|docker-compose|kubernetes`).
3. Présence des sections `database:` (seul `engine: postgresql-17` est certifié si renseigné) et `backup:`.
4. **Filtre anti-secret bloquant** (`MOTIFS_SECRETS_INTERDITS`) : toute occurrence de `SOCLE_AUTH_SECRET`, `SOCLE_METRICS_TOKEN`, `password:` ou `-----BEGIN ... PRIVATE KEY-----` invalide immédiatement le manifeste.

:::attention Jamais de valeur secrète dans `EP_EXP_manifests`
Les secrets de production ne doivent jamais figurer en clair dans `forecast-instance.yaml`. Seules des références d’environnement ou des chemins de fichiers protégés sont admis dans le manifeste stocké.
:::
