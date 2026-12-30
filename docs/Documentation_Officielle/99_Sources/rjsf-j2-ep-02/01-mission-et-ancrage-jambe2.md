---
titre: Mission et ancrage Jambe 2 de l’outil EP-EXP
chapeau: L’outil EP-EXP porte l’identité du parc d’instances RJS Forecast, la référence déclarative forecast-instance.yaml et la synthèse de santé consolidée sur la Jambe 2.
image: De l’écran d’inventaire Cadre 1 MPV jusqu’aux deux tables mères EP_EXP_instances et EP_EXP_manifests dans le schéma Operations.
pieces: M_transitions, M_EXT_C_schema, M_EXT_L_muter, M_PROC_declarer_procedure, REG_parameters
---
## Vocation opérationnelle dans la Suite Exploitation

L’application N3 autonome **Suite Exploitation** (`id: 'exp'`, route `/exploitation`, signature `sig:app:exp`) rassemble sept sous-modules spécialisés dans le schéma `"Operations"` du Moteur `#2`. Au cœur de ce dispositif, le sous-module **EP-EXP** (`api/src/modules/exp/core/index.mjs`) remplit trois missions fondatrices :

1. **Tenir le registre unique du parc d’instances Forecast** : chaque déploiement (`local`, `staging` ou `prod`) est recensé avec son code unique, son mode d’installation (`M1` à `M6`), ses versions techniques (`pgVersion`, `nodeVersion`, `appVersion`), son URL d’accès et son marqueur d’instance locale (`isLocal`).
2. **Gouverner la configuration déclarative par manifeste** : chaque instance conserve l’historique horodaté de ses manifestes `forecast-instance.yaml`, validés structurellement en amont et comparables ligne à ligne sans recourir à une dépendance externe.
3. **Produire une météo de santé unifiée par instance** : via la procédure SQL `PROC_EP_EXP_synthese` (`epExpSynthese`), `EP-EXP` agrège en lecture `O(1)` les signaux des autres outils (`EP-INS`, `EP-MCO`, `EP-INC`) pour exposer un `scoreSante` sur 100 et un `niveauSante` actionnable.

{{figure: architectureEpExp | Architecture de l’outil EP-EXP et ancrage sur le schéma Operations :: L’entité `EP_EXP_instances` sert de clé étrangère racine à toutes les tables opérationnelles `EP_*` de la Suite Exploitation.}}

## Ancrage architectural sur la Jambe 2

`EP-EXP` est monté exclusivement sur **CHUB #2** (Jambe 2, port `3420`) et isolé de la Jambe 1 métier (`public` et `"Financement"`). Son enregistrement dans `api/src/modules/exp/index.mjs` applique trois principes structurants :

| Axe architectural | Implémentation réelle dans `exp` | Garantie apportée |
| :--- | :--- | :--- |
| **Isolation moteur** | Moteur `#2` · tables physiques dans `"Operations"`, caches résultats dans `"Program"` | Aucune pollution du schéma `public` de la Jambe 1 |
| **Dépendances N2** | `...declarerDependancesPoolN2()` (Pool N2 `#1` : `ops-savoir`, `ops-etats-outils`, `ops-gouvernance`, `ops-tickets`, `ops-mco`) | Zéro couplage direct N3 → N3 vers `programme` |
| **Garde d’accès RBAC** | `exige(ctx)` vérifie `ctx.userId` et `ROLES_AUTORISES` (`admin`, `exploitant`, `operator`) | Refus `CONTEXT_REQUIRED` ou `FORBIDDEN` sur rôle non autorisé |
| **Paramétrage natif** | Clé `REG_parameters` : `exp.delaiAlerteNuitHeures` (`integer`, `12..168`, défaut `36` h) | Seuil configurable sans recompilation du code |

## Modes d’installation couverts (`M1` à `M6`) et amorçage 1-clic

Le champ `installMode` d’une instance couvre l’ensemble de la matrice de déploiement certifiée de RJS Forecast :

- **`M1` — Poste développeur manuel** : exécution locale directe pour mise au point ou diagnostic.
- **`M2` — Poste Mac automatisé (`launchd`)** : mode par défaut de l’instance locale `MAC-LOCAL` (`http://127.0.0.1:4300`, site + travail de nuit à `03h30`).
- **`M3` — Serveur Linux `systemd` + proxy** : mode par défaut lors de la création d’une nouvelle instance (`environment: 'staging'`, `installMode: 'M3'`).
- **`M4` — Conteneurs `docker-compose`** : déploiement portable en pile conteneurisée.
- **`M5` — Automatisation IaC (Ansible / OpenTofu)** : provisionnement reproductible multi-environnements.
- **`M6` — Orchestration Kubernetes (Chart Helm)** : topologie haute disponibilité et montée en charge.

La demande idempotente **`CHUB.EXP.INITIALISER`** (`POST /api/exp/initialiser`) amorce l’ensemble de la Suite Exploitation en un clic. Elle crée l’instance `MAC-LOCAL` (`M2`, `isLocal: true`, `appVersion: '1.3.0'`), enregistre et valide son manifeste `v1.3.0-local` (`MANIFESTE_LOCAL_INITIAL`), puis enchaîne le peuplement des 6 rituels `RIT-01..RIT-06`, des 12 runbooks `I-01..I-12`, des métriques/baselines P2 et des 5 paquets N3 P3. Rejouée sur un parc déjà initialisé, elle complète uniquement les briques manquantes ou marque `tx.unchanged = true`.
