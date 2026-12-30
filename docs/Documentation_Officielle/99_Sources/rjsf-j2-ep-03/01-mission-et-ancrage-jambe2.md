---
titre: Mission et ancrage Jambe 2 de l’outil EP-INS
chapeau: L’outil EP-INS matérialise le périmètre Maintenance Déploiement et Topologie Base/Moteurs (OUT-MNT-01 et OUT-MNT-03) au sein de l’application N3 exp sur CHUB #2.
image: De la passerelle CLI instance:setup / install:matrix aux deux tables EP_INS_deployments et EP_INS_checks, puis à la synthèse de santé et au pivot mnt-sync.
pieces: EP_INS_deployments, EP_INS_checks, EP_EXP_instances, M_EXT_C_schema
---
## Périmètre fonctionnel dans la Famille 1 (`Maintenance`)

Au sein de la Suite Exploitation (`exp`, schéma `"Operations"` du Moteur `#2`), l’outil **EP-INS** couvre le cycle complet qui transforme un manifeste validé par `EP-EXP` en une instance déployée, vérifiée et réceptionnée :

1. **Journalisation structurée des déploiements** : enregistre chaque livraison — simulée (`dryRun: true`) ou réelle, avec ou sans migration PostgreSQL (`dbMigrated`) — qu’elle provienne de GitHub (`source: 'github'`) ou d’un paquetage local (`source: 'local'`).
2. **Contrôles de réception et attestations SHA-256** : archive les comptes-rendus des quatre types de contrôles (`deploy_check`, `base_verifier`, `certifier_installation`, `controle_local`) et permet de déclencher à la demande un contrôle local lecture seule 100 % sûr.
3. **Topologie live 4 schémas + SBOM (Extension V2 Maintenance)** : expose en lecture seule la présence et la volumétrie des quatre schémas PostgreSQL 17 (`public`, `Financement`, `Program`, `Operations`), la disponibilité des deux moteurs (`moteurPrincipalOk`, `moteurExploitationOk`) et la présence du SBOM CycloneDX 1.5.
4. **Passerelle vers l’outillage CLI `M1..M6`** : prépare dans l’interface les commandes reproductibles `npm run instance:setup` et `npm run install:matrix` afin que l’exploitant exécute les actions système dans son terminal ou sa CI sans jamais exposer de privilèges shell dans le serveur API.

{{figure: chaineDeploiementReception | Chaîne de déploiement et contrôle de réception EP-INS :: Les déploiements et contrôles lecture seule signés SHA-256 alimentent directement le calcul SQL FUNC_EP_EXP_synthese.}}

## Ancrage technique dans la Suite Exploitation

L’outil `EP-INS` est assemblé dans `api/src/modules/exp/index.mjs` à partir de deux blocs complémentaires :

| Fichier source | Rôle exact | Périmètre |
| :--- | :--- | :--- |
| `api/src/modules/exp/install/index.mjs` | Service socle `ep_ins_creerServiceInstall` (`PF-J2A-0631`) | Journalisation déploiements (`eid`), historique contrôles (`eic`) et exécution `controle_local` |
| `api/src/modules/exp/demandes-maintenance-v2.mjs` | Extension V2 `ep_ins_creerServiceMaintenanceV2` (`PF-J2A-0632`) | Topologie live 4 schémas PostgreSQL 17, SBOM CycloneDX 1.5 et liens admin |
| `api/src/modules/exp/utilitaires.mjs` | Fonction pure `executerVerificationsLocalesSures` | Exécution lecture seule des 5 contrôles locaux et calcul `attestationSha256` |
| `scripts/exploitation/setup-instance.mjs` | CLI `INST-01` (`npm run instance:setup`) | Validation JSON Schema 2020-12, planification et génération d’artefacts par mode `M2..M6` |
| `scripts/exploitation/install-matrix.mjs` | CLI `INST-05` (`npm run install:matrix`) | Certification non destructive des exemples Mac (`M2`), Linux (`M3`), Docker (`M4`), Ansible, OpenTofu, Helm et Monitoring |

Toutes les routes `EP-INS` exigent un utilisateur authentifié de rôle `admin`, `exploitant` ou `operator` (`exige(ctx)`), et toutes les mutations invalident automatiquement les huit lectures nommées de `exp` (`LOTS_APRES`) afin que `epExpSynthese` reflète immédiatement le dernier déploiement ou contrôle.
