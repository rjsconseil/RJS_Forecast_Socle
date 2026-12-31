---
titre: Contrats CHUB, gouvernance RBAC et trajectoire V3
chapeau: Référentiel des demandes CHUB.OPS.ETATS_OUTILS.*, CHUB.OPS.OUTILS.* et CHUB.OPS.NOTIFICATIONS.*, permissions RBAC et bascule V3.
pieces: EP_OUT_tool_states, EP_OUT_tools, EP_NTF_channels, EP_NTF_logs
---

## Catalogue des demandes CHUB (`EP_OUT` & `EP_NTF`)

Toutes les demandes sont exposées en `exposition: 'mw-n2'` sur **CHUB `#2`** (`api/src/modules/exploitation/index.mjs`) :

| Groupe CHUB | Demandes clés | Méth. / Route de base |
| --- | --- | --- |
| **Pivot 360° Lecture** | `CONTRAT.LIRE`, `VUE_360`, `FAMILLES.LIRE`, `HISTORIQUE.LIRE`, `CAPACITES.LISTER`, `LISTER`, `DETAIL_360`, `DIRECTIVES.LIRE` | `GET /api/ops/etats-outils/*` |
| **Pivot 360° Écriture** | `COMMUNIQUER`, `BATTEMENT`, `BLOCAGES.DECLARER`, `PILOTER`, `PHASE.TRANSITIONNER`, `CAPACITES.ENREGISTRER`, `SIMULER`, `SYNCHRONISER_CATALOGUE` | `POST /api/ops/etats-outils/*` |
| **Portail & Pool** | `POOL.CAPACITES.LIRE`, `POOL.OUTIL.ENREGISTRER`, `OUTILS.SANTE_LIVE.LIRE/MAJ`, `OUTILS.CATALOGUE_FAMILLES`, `OUTILS.LISTER/ENREGISTRER` | `GET/POST /api/ops/savoir/*` |
| **Recherche `Cmd+K`** | `CHUB.OPS.RECHERCHE.LIRE` | `GET /api/ops/savoir/recherche` |
| **Notifications** | `CANAUX.LISTER`, `CANAUX.CREER`, `CANAUX.MODIFIER`, `TESTER`, `HISTORIQUE.LIRE` | `GET/POST/PUT /api/ops/savoir/notifications/*` |

## Gouvernance RBAC 5 rôles et paramètres dynamiques

Les mutations sensibles sont protégées par la matrice RBAC 5 rôles de `ops-savoir` (`admin_programme`, `chef_projet`, `exploitant_mco`, `observateur`, `agent_ia`) invoquée via l’extension `opsRbacVerifier` :

- **`etats_outils.piloter`** : réservé au pilotage Programme (directives, transitions de phase, simulation) ;
- **`etats_outils.communiquer`** : ouvert aux outils, services `*-sync` et agents autorisés pour remonter santé, battements et blocages ;
- **`outils.enregistrer` / `outils.sante_maj`** : gouverne l’inscription au Portail et la synchronisation SHA-256 ;
- **`notifications.configurer` / `notifications.envoyer`** : sépare la déclaration des URL/canaux externes de l’expédition d’alertes.

Chaque compte travaille dans ses propres données : sans attribution restrictive, il y a le rôle `admin_programme`. Les actions sur toute la plateforme (commandes MCO réelles, Forge, topologie) exigent en plus d'être administrateur du site.

Six paramètres dynamiques `opsEtatsOutils.*` (`autoPropagerVersN2`, `validationContratStrict`, `protegerDonneesReellesContreSimulation`, `seuilEcartAvancementPct`, `delaiFraicheurJours`, `journaliserBattementsIdentiques`) et deux paramètres `opsSavoir.*` (`canauxNotificationActifs`, `filtrerOutilsJambe2Uniquement`) permettent d’ajuster le comportement en production sans redéploiement.

:::retenir Mode Plateforme nue
En activant `opsSavoir.filtrerOutilsJambe2Uniquement = true`, le Portail et `FUNC_EP_OUT_sante_live` masquent automatiquement les applications métier de la Jambe 1 pour exposer un poste d’exploitation autonome sur un socle DSI nu.
:::

## Trajectoire V2 → V3 (100 % `reel` et couplage `2IAM`)

1. **Raccordement des 4 transverses `*-sync` réels** : chaque famille (`maintenance`, `mco`, `supervision`, `metier`) branchera son unique fournisseur `*-sync` généré par Forge, faisant basculer les 11 cartes du Pivot de `simule` vers `reel` avec `validationContratStrict = true`.
2. **Escalade proactive vers `EP_NTF`** : passage des notifications `outil_critique` du mode `dryRun` par défaut au routage en direct vers les canaux d’astreinte qualifiés.
3. **Convergence `2M_*`** : couplage des capacités `EP_OUT_tool_capabilities` avec la boucle 360° `2M_VIEW_boucle_pivot_2iam` pour relier chaque capacité opérationnelle à ses Clés Pivots `PF-*` et ses identifiants `2IAM`.
