---
titre: Avant de commencer
chapeau: Comment l’outil EP-INS trace chaque déploiement, certifie la réception technique en lecture seule sûre et relie le cockpit Jambe 2 aux commandes CLI officielles.
---
## Ce que couvre la fiche `RJSF-J2-EP-03`

Déployer une instance RJS Forecast sans casser la sécurité du serveur impose une séparation rigoureuse : **l’API d’exploitation n’exécute jamais de commande shell arbitraire** pour provisionner une machine. L’outil **EP-INS** (`api/src/modules/exp/install/index.mjs` et `api/src/modules/exp/demandes-maintenance-v2.mjs`) applique ce principe en combinant quatre fonctions complémentaires :

1. **Journaliser chaque déploiement** (`EP_INS_deployments`, préfixe `eid`) avec son origine (`github|local`), sa référence cible, son commit, ses indicateurs `dryRun` et `dbMigrated`, et son statut de cycle complet.
2. **Certifier la réception en lecture seule sûre** (`EP_INS_checks`, préfixe `eic`) au moyen de cinq vérifications internes sans shell et d’une empreinte cryptographique `attestationSha256`.
3. **Inspecter en direct la topologie 4 schémas et le SBOM CycloneDX 1.5** via l’extension V2 Maintenance `CHUB.EXP.CORE.TOPOLOGIE.LIRE`.
4. **Fournir la passerelle CLI officielle** (`npm run instance:setup` et `npm run install:matrix`) pour les modes `M1` à `M6`, puis remonter l’état consolidé vers `EP_OUT_tool_states` via `mnt-sync`.

:::retenir Garanties de sécurité de l’outil EP-INS
- **Zéro commande shell arbitraire** : `executerVerificationsLocalesSures` inspecte uniquement le processus Node, `package.json`, `api/data/nuit.json` et le compte des collections `"Operations"`.
- **Preuve horodatée et signée** : chaque contrôle local archive un résumé et une empreinte SHA-256 (`16` caractères hexadécimaux) dans `EP_INS_checks`.
- **Impact immédiat sur la santé** : tout déploiement `echec` (`-15` pts) ou contrôle `fail` (`-15` pts) dégrade automatiquement le `scoreSante` dans `FUNC_EP_EXP_synthese`.
:::
