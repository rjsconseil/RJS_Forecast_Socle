---
titre: Contrats CHUB, réception lecture seule, topologie live et interface MPV
chapeau: Les 5 demandes CHUB de EP-INS, le détail des 5 vérifications locales SHA-256, la topologie 4 schémas + SBOM et les écrans Cadre 1 MPV.
pieces: EP_INS_deployments, EP_INS_checks, FUNC_EP_EXP_synthese
---
## Catalogue des 5 contrats CHUB de `EP-INS`

| Demande CHUB | Méthode & Route | Protections CHUB | Rôle opérationnel |
| :--- | :--- | :--- | :--- |
| `CHUB.EXP.INSTALL.DEPLOIEMENTS.LISTER` | `GET /install/deploiements` | Utilisateur · filtres `instanceId`, `status` | Restitue la chronologie des déploiements |
| `CHUB.EXP.INSTALL.DEPLOIEMENTS.ENREGISTRER` | `POST /install/deploiements` | `idempotence` · `LOTS_APRES` | Journalise un déploiement (`dryRun`, `dbMigrated`, `commitSha`) |
| `CHUB.EXP.INSTALL.CONTROLES.LISTER` | `GET /install/controles` | Utilisateur · filtres `instanceId`, `checkType` | Consulte l’historique des réceptions signées |
| `CHUB.EXP.INSTALL.CONTROLES.EXECUTER_LOCAL` | `POST /install/controles/executer-local` | `idempotence` · `LOTS_APRES` | Lance les 5 vérifications lecture seule + attestation SHA-256 |
| `CHUB.EXP.CORE.TOPOLOGIE.LIRE` | `GET /core/topologie` | Utilisateur (`EP_INS_DEMANDES_V2`) | Retourne la topologie live 4 schémas, moteurs, SBOM et liens admin |

## Protocole des 5 vérifications locales sûres (`controle_local`)

Exécutée par `executerVerificationsLocalesSures` (`api/src/modules/exp/utilitaires.mjs`), la réception locale ne lance aucun sous-processus et inspecte cinq points déterministes :

| Code contrôle | Critère de conformité (`ok`) | Détail consigné dans `EP_INS_checks.details` |
| :--- | :--- | :--- |
| `node_runtime` | `Boolean(process.version)` | Version Node.js et `uptimeSeconds` du processus API |
| `process_memory` | `rssMb < 1024` (seuil `1 Go`) | Mémoire RSS et Heap utilisée en Mo |
| `package_manifest` | Présence de `package.json` + champ `version` | Version applicative courante lue sur disque |
| `nuit_json` | Dernière entrée de `api/data/nuit.json` présente et `!== 'echec'` | Horodatage, état et nombre d’anomalies de la dernière nuit |
| `moteur2_operations` | `tablesOperations > 0` (`22` collections) et `anomaliesDb === 0` | Intégrité structurelle du schéma `"Operations"` |

La règle de statut global est sans ambiguïté : **`ok`** si `failedCount === 0` ; **`fail`** si `moteur2_operations` échoue ; **`warning`** si seul un contrôle non critique (ex. `nuit.json` absent sur poste neuf) échoue. L’empreinte **`attestationSha256`** est calculée via `createHash('sha256')` sur `{ checks, appVersion, siteEnvPresent }` et tronquée aux `16` premiers caractères hexadécimaux.

## Topologie live 4 schémas + SBOM CycloneDX 1.5

{{figure: topologieEtMntSync | Topologie live 4 schémas, SBOM CycloneDX 1.5 et remontée mnt-sync :: CHUB.EXP.CORE.TOPOLOGIE.LIRE agrège l’état des deux moteurs PostgreSQL 17 et la présence du SBOM sans aucune écriture.}}

La réponse de **`CHUB.EXP.CORE.TOPOLOGIE.LIRE`** expose :

- **`schemas[]` (4 schémas officiels)** : `public` (Moteur Principal · socle et apps métier), `Financement` (Moteur Financement isolé), `Program` (Moteur Exploitation · Pilotage Programme) et `Operations` (Moteur Exploitation · Suite Exploitation et MCO, repli par défaut à `22` collections connues), chacun avec `present`, `tablesCount` et `status` (`ok|warning|missing`).
- **Santé des moteurs & versions** : `pgVersion` (normalisé `PostgreSQL 17`), `nodeVersion`, `moteurPrincipalOk` et `moteurExploitationOk`.
- **Audit SBOM CycloneDX 1.5** : recherche ordonnée de `.livraison/sbom-cyclonedx-1.5.json`, `docs/sbom-rjs-forecast.cdx.json` ou `api/generated/sbom.cdx.json` (`sbomPresent`, `sbomPath`).
- **Liens directs d’administration** : `/admin` (`Administration Modules`), `/reglages` (`Réglages Forecast`) et `/programme/portail` (`Portail Programme`).

## Passerelle CLI (`instance:setup`, `install:matrix`) et Interface MPV

L’écran **`/exploitation/installation`** (`web/src/app/exp/vues/exp-installation.page.ts`) rassemble en Cadre 1 MPV les quatre KPI d’état (dernier manifeste, nombre de révisions, dernier `targetRef`, statut du dernier contrôle) et trois onglets : `Manifestes`, `Déploiements` (chronologie `rjs-suite-timeline` + tiroir d’enregistrement) et `Contrôles` (bouton 1-clic `Contrôle local` + empreintes SHA-256). Un **assistant CLI par mode `M1..M6`** y prépare les commandes copiables sans exécution serveur :

```bash
npm run instance:setup -- --valider deploy/examples/forecast-instance.linux.yaml
npm run instance:setup -- --plan deploy/examples/forecast-instance.linux.yaml
npm run instance:setup -- --generer deploy/examples/forecast-instance.linux.yaml --sortie ./out
npm run install:matrix -- --verifier --clean-room --json
```

En complément, le panneau **Topologie 4 schémas + SBOM** est affiché directement en tête de `/exploitation` (`exp-inventaire.page.ts`) avec badges d’état moteur et raccourcis vers `/admin`, `/reglages` et `/programme/portail`.
