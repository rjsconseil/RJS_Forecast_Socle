---
titre: Règles structurelles N2 — Lignes de Service et *-sync unique
courant: Règles N2 & *-sync Unique
chapeau: Deux règles d’or rendent la Suite d’Outils d’Exploitation infiniment extensible sans jamais créer de plat de spaghettis : 1 Ligne de Service = 1 module N2, et 1 seul module N2 transverse `*-sync` par famille autorisé à écrire dans `EP_OUT_tool_states`.
image: une discipline N2 en deux strates — des lignes de service indépendantes coiffées d’un unique synchroniseur *-sync par famille
pieces: ops-etats-outils, mnt-sync, mco-sync, sup-sync, metier-sync, EP_OUT_tool_states, validerMetriquesFamille
---
## Règle d’or #1 : `1` Ligne de Service = `1` module N2 (`P6` strict)

Dans la Suite d’Outils d’Exploitation comme dans **Forge Forecast** (`dev-fab-*`), toute capacité métier cohérente est portée par **un module N2 dédié (`level: 2`, `role: 'metier'`)** respectant intégralement les six principes `P1..P6` de la plateforme :

| Principes `P1..P6` | Exigence concrète sur chaque Ligne de Service N2 de la Jambe 2 |
| :--- | :--- |
| **P1 · Isolation & Enregistrement** | Déclarée exclusivement dans `api/src/modules/exploitation/index.mjs` (jamais dans `api/src/modules/index.mjs`, scellé par `controle:gel-jambe1`) |
| **P2 · Propriété exclusive des tables** | Chaque table `EP_<TRIG>_*` a **un seul module N2 propriétaire** pour ses écritures ; aucune autre ligne N2 ne la mute directement |
| **P3 · Contrats purs partagés** | Les validateurs et contrats de données vivent dans `shared/produit/` (`contrat-echange-outils.mjs`, `protocole-ops-event.mjs`, `rbac-ops.mjs`) sans dépendance base |
| **P4 · Zéro calcul métier en JS** | Tout indicateur, score, SLO, comparaison de baselines ou matrice de compatibilité est calculé en PostgreSQL 17 (`FUNC_EP_*`, `EP_res_*`) |
| **P5 · Zéro préfixe moteur** | Interdiction absolue de tout préfixe `M_`/`m_` ou `F_`/`f_` dans un module N2/N3 (`controle:moteur` = `0`) |
| **P6 · Graphe acyclique sans couplage latéral** | Un module N2 `metier` ne dépend **jamais** d’un autre N2 `metier` ; il consomme uniquement `N0`, les transverses du Pool N2 #1 et le `*-sync` de sa famille |

### Cartographie des Lignes de Service N2 de la Jambe 2

| Famille | Lignes de Service N2 (`role: 'metier'`) | Transverse(s) (`role: 'transverse'`) |
| :--- | :--- | :--- |
| **Famille 0 · Programme & Ticketing** | `ops-gouvernance`, `ops-tickets`, `ops-mco` *(livrés · Pool N2 #1)* | `ops-savoir`, **`ops-etats-outils`** *(livrés · Pool N2 #1)* |
| **Famille 1 · Maintenance** | `mnt-deploiement`, `mnt-distribution-n3`, `mnt-admin-socle` | **`mnt-sync`** *(unique autorisé vers Pivot)* |
| **Famille 2 · MCO** | `mco-sauvegardes-rituels`, `mco-incidents-runbooks` *(+ `ops-mco`)* | **`mco-sync`** *(unique autorisé vers Pivot)* |
| **Famille 3 · Supervision** | `sup-metriques-prometheus`, `sup-sondes-slo`, `sup-perf-capacite` | **`sup-sync`** *(unique autorisé vers Pivot)* |
| **Famille 4 · Métier Forecast (Jambe 1)** | `budget`, `patrimoine`, `financement` *(exclus de Jambe 2 via `MODULES_EXCLUS_JAMBE2_FINANCEMENT` ; Financement en Pivot Autonome `:3440` Option 3A)* | **`metier-sync`** *(unique autorisé vers Pivot)* |
| **Atelier Forge & `2IAM`** | `dev-fab-applications`, `dev-fab-lignes-n2`, `dev-fab-2iam-ids`, `dev-fab-maj-code-ids`, `dev-fab-chub` *(5 lignes livrées)* | `dev-introspection`, `dev-generateur`, `dev-val-coherence-ids`, `ops-2iam` *(+ futur `dev-sync`)* |

## Règle d’or #2 : `1` seul N2 transverse `*-sync` par famille vers `EP_OUT_tool_states`

Pour empêcher qu’une dizaine d’outils n’écrivent de manière anarchique dans la table pivot **`EP_OUT_tool_states`**, la règle `DE-03` impose un **entonnoir unique par famille** :

- **Monopole d’écriture sur le Pivot** : seul le module transverse `<famille>-sync` (`mnt-sync`, `mco-sync`, `sup-sync`, `metier-sync`, et `ops-etats-outils` pour la Famille 0) écrit l’état consolidé de ses outils dans `EP_OUT_tool_states`, leurs capacités dans `EP_OUT_tool_capabilities` et leurs battements dans `EP_OUT_tool_state_history`.
- **Anatomie uniforme en 4 étages** :
  1. *Étage 1 — Porte d’ingestion interne* : expose aux lignes N2 métier de la famille trois méthodes standardisées (`enregistrerContributionOutil`, `publierCapaciteOutil`, `signalerBlocageFamille`).
  2. *Étage 2 — Réconciliation & Validation `RJSF-TOOL-EXCHANGE-1.0`* : fusionne de façon déterministe les contributions partielles et appelle **`validerMetriquesFamille(familyCode, familyMetrics)`** (`48` champs typés et bornés). Si un seuil critique contractuel est franchi (ex. `backup321Compliant = false`, `pgSchemasIntegrityOk = false`, `sloBreachedCount > 0`), `<famille>-sync` relève immédiatement `healthStatus` à `warn` ou `crit`.
  3. *Étage 3 — Porte d’écriture unique vers `ops-etats-outils`* : appelle `opsPivotEchange` en mode intégré (même processus Moteur `#2`) ou `CHUB.OPS.ETATS_OUTILS.COMMUNIQUER` / `BATTEMENT` / `BLOCAGES.DECLARER` en mode fédéré (`DE-02 Mode D`), en posant `dataOrigin: 'reel'`.
  4. *Étage 4 — Relais descendant des directives Programme* : expose `lireDirectivesOutil`, `estGeleParProgramme` (`freezeActive`) et `fenetreMaintenanceAutorisee` (`maintenanceWindow`) aux lignes N2 de sa famille.

### Résilience en mode dégradé

Si le Pivot 360° ou un relais réseau est momentanément indisponible, **aucun acte opérationnel d’une ligne N2 ne doit échouer** : une sauvegarde MCO 3-2-1, un contrôle d’intégrité ou une sonde SLO s’exécute normalement. `<famille>-sync` conserve le dernier instantané en file de reprise idempotente (`requestKey` stable) et rejoue la publication au battement suivant.

## Garde-fous industriels Forge Forecast et CI

Toute création ou modification d’un outil N3 ou d’une ligne N2 passe par un quadruple verrouillage :
1. **`dev-val-coherence-ids`, `2M_EXT_6_audit_coherence` & `2M_VIEW_integrite`** : `0` élément `2IAM` sans Clé Pivot `PF-*`, `0` exception hors contrat *de facto* (`VCI-MAP`, `0` anomalie d’intégrité dans `"2IAM"`) ;
2. **`npm run controle:moteur` & `controle:moteur2iam`** : vérifient `0` préfixe `M_`/`F_`/`2M_` illicite et `0` contournement de `m_shell` ;
3. **`npm run controle:gel-jambe1`** : garde-fou SHA-256 optionnel/rescellable certifiant `0` écriture dans les **`1 381` fichiers** scellés de la Jambe 1 (`scripts/gel-jambe1.manifest.json`) ;
4. **`npm run base:verifier`, `base:verifier:jambe2` & `topologie:verifier`** : contrôlent sur PostgreSQL 17 les **5 schémas** (`public`, `Financement`, `Program`, `Operations`, `2IAM`), les **4/4 upstreams Bi-CHUB** (`:3410/:3420/:3430/:3440`), le détachement Option 3A de `"Financement"` (`jambe2Detachee: true`, `0` dépendance externe) et `0` orphelin.
