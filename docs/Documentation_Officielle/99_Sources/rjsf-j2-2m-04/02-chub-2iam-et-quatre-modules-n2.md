---
titre: Bus CHUB.2IAM.* unifié (13/13 sur Pivot :3430), 4 N2 et Relais 2m_moteur/
courant: Pivot :3430 (13/13), CHUB.2IAM.* & Relais
chapeau: Comment le Dispatcheur :3400 route l’intégralité des 13/13 demandes CHUB.2IAM.* directement vers le Pivot Autonome hors-jambe :3430 (rjs-moteur-autonome-v1, PR #358), avec cache surface RAM anti-obsolescence, tout en confinant 2m_shell.mjs à 2 relais.
image: 13/13 demandes CHUB.2IAM.* portées par le Pivot Autonome :3430, 2 relais vers 2m_shell.mjs et le cache RAM O(1)
---
## Routage unifié des `13 / 13` demandes `CHUB.2IAM.*` sur le Pivot Autonome **`:3430`** (PR `#358`)

Au sein des **`563` demandes CHUB** auditées par `controle:chub`, **la totalité des `13 / 13` demandes `CHUB.2IAM.*`** est désormais routée directement vers le **Pivot Autonome hors-jambe `:3430`** (`moteur-2iam`, `shared/exploitation/topologie-plateforme.mjs` et `api/data/plateforme-topologie.json`, PR `#358`). Aucune demande `CHUB.2IAM.*` ne transite plus par la Jambe 2 (`:3420`) en exploitation nominale, ce qui supprime toute contention sur la Jambe 2 lors des charges sur les applications métier. En topologie **Multi-CHUB** (PR `#360`), le pilotage 2IAM décrit les écrans du CHUB principal.

| Cible routage | Demande `CHUB.2IAM.*` | Préfixe / Route HTTP | Couche servie & rôle exact |
| :--- | :--- | :--- | :--- |
| **Pivot `:3430` (13/13)** | `CHUB.2IAM.PROJECTION.LIRE` | `/api/moteurs/2iam` (`:3430`) | SSOT `"2IAM"` (`coherence.lireProjectionO1` · `2M_EXT_6_projection_o1`, Forge & BPM) |
| **Pivot `:3430` (13/13)** | `CHUB.2IAM.SITEMAP.LIRE` | `/api/moteurs/2iam` (`:3430`) | Organe `2M8` : Plan du Site (`23` écrans) + BFS (`depart` → `arrivee`) |
| **Pivot `:3430` (13/13)** | `CHUB.2IAM.ECRANS.LIRE` | `/api/moteurs/2iam` (`:3430`) | Organe `2M8` : Écrans Annotés JSON/MD/SVG + contrats amont enrichis |
| **Pivot `:3430` (13/13)** | `CHUB.2IAM.COUVERTURE_ISO.LIRE` | `/api/moteurs/2iam` (`:3430`) | Organe `2M9` : couverture 2-RTT `2M_EXT_5_couverture_iso` |
| **Pivot `:3430` (13/13)** | `CHUB.2IAM.COHERENCE.AUDITER` | `/api/moteurs/2iam` (`:3430`) | Organe `2M10` : audit unifié étage 6 (`2M_EXT_6_audit_coherence`) + `2M_VIEW_integrite` |
| **Pivot `:3430` (13/13)** | `CHUB.2IAM.PROTOCOLE.EXECUTER` | `/api/moteurs/2iam` (`:3430`) | Organe `2M9` (`idempotence: true`) : exécution unitaire ou parcours à la volée, cache surface RAM invalidé instantanément sur archivage, tracée dans `"2IAM"."2M_journal"` |
| **Pivot `:3430` (13/13)** | `CHUB.2IAM.MANUEL.LIRE` | `/api/moteurs/2iam` (`:3430`) | Cache RAM (`0,004 ms` P95) : manuel vivant `forge` (`94`) & `mon-projet-de-vie` (`115`) |
| **Pivot `:3430` (13/13)** | `CHUB.2IAM.IDS.POOL.LIRE` | `/api/moteurs/2iam` (`:3430`) | Cache RAM : pool `O(1)` avec `seqCode` (`forge` `94` & `mon-projet-de-vie` `115`) |
| **Pivot `:3430` (13/13)** | `CHUB.2IAM.MANUELS.LISTER` | `/api/moteurs/2iam` (`:3430`) | Cache RAM (`0` hit SQL) : liste des manuels JSON (servi directement par `adaptateur-2iam.mjs`) |
| **Pivot `:3430` (13/13)** | `CHUB.2IAM.REGISTRE.VALIDER` | `/api/moteurs/2iam` (`:3430`) | Validation de schéma `validerManuel2iam` (payload ou fichier RAM) |
| **Pivot `:3430` (13/13)** | `CHUB.2IAM.LOGS.STATS` | `/api/moteurs/2iam` (`:3430`) | Compteurs sharded O(1) `"2IAM"."2M_journal_stats"` + cache RAM (`statsJournal`, `0 seq_scan` sur `2M_journal`) |
| **Pivot `:3430` (13/13)** | `CHUB.2IAM.LOGS.DETAIL` | `/api/moteurs/2iam` (`:3430`) | `"2IAM"."2M_journal"` : détail horodaté d’un `runId` |
| **Pivot `:3430` (13/13)** | `CHUB.2IAM.LOGS.LIRE` | `/api/moteurs/2iam` (`:3430`) | `"2IAM"."2M_journal"` : recherche filtrée (sans dépendance à `:3420`) |

## Pivot Autonome **`rjs-moteur-autonome-v1`** (`:3430`), 4 N2 et 2 relais `2m_moteur/`

La couche d’hébergement hors-jambe repose sur **`shared/moteurs-autonomes/`** (`contrat-pivot.mjs`, `pivot-serveur-http.mjs`, `adaptateur-2iam.mjs`) et le processus dédié **`scripts/serveur-2iam.mjs`** (`:3430`, `/api/health`, `/api/moteur/info`, `POST /api/chub/demande`). `adaptateur-2iam.mjs` consomme exclusivement **`ops-2iam/pont-moteur-2iam.mjs`** sans jamais importer `2m_moteur/` directement — préservant intégralement la **Règle 8** de `controle:moteur2iam`.

Conformément à la règle **`1:1`** entre Ligne de Service et module N2 et à l’étanchéité de la boîte noire `2m_moteur/` :

| Module N2 live | Statut N2 | Stockage & responsabilité exclusive |
| :--- | :--- | :--- |
| **`ops-2iam`** (`api/src/modules/exploitation/ops-2iam/`) | **Transverse** (`IAM`) | Porte le relais partagé `pont-moteur-2iam.mjs` consommé par le Pivot `:3430` (13/13 demandes unifiées sur `:3430`), le cache RAM des manuels et la compatibilité d’exploitation `EP_IAM_action_logs` sur `:3420`. |
| **`dev-fab-2iam-ids`** (`.../dev-fab-2iam-ids/`) | **Ligne N2** (`FID`) | Gère `"Operations"."EP_FID_ids"`, `EP_FID_seq_n3` / `_n2` (`CHUB.DEV.IDS.*`), génère en base (`0`) via trigger `TRIG_AFT_EP_FID_forger_id`, puis extrait vers le pool JSON (`1`) en injectant `seqCode` dans les 3 fichiers JSON. |
| **`dev-fab-maj-code-ids`** (`.../dev-fab-maj-code-ids/`) | **Ligne N2** (`FMI`) | Réinitialise les séquences par espace et applique en une passe sans collision (`CHUB.DEV.MAJ_IDS.*`) les IDs de `EP_FID_ids` dans les sources TS/JS. |
| **`dev-val-coherence-ids`** (`.../dev-val-coherence-ids/`) | **Transverse** (`VCI`) | Sans lien direct N3 : vérifie la bijection stricte `Base ↔ Code (IDs complets + séquences 1..N via lockfile) ↔ Pool JSON ↔ Séquences`. |

Côté moteur autonome, la **Règle 8** de `controle:moteur2iam` interdit à tout fichier du dépôt d’importer un sous-chemin interne de `2m_moteur/` et restreint l’import de la coquille publique `2m_moteur/2m_shell/2m_shell.mjs` à **2 seuls relais applicatifs/installation** (complétés uniquement par les scripts d’outillage `scripts/controle-moteur-2iam.mjs`, `bench-moteur-2iam-l01.mjs` et `capturer-iso-2iam.mjs`) :

1. **`base-de-donnees/installation/moteur-2iam.mjs`** : exécute l’installation atomique/idempotente (`installerMoteur2iam`) et la vérification (`verifierMoteur2iam`) en **Phase 4** de `installerMoteurExploitation` / `verifierMoteurExploitation`. Résout automatiquement le schéma cible via `schemaMoteur2iamDe` (`public` → **`"2IAM"`**, base d’essai → `"2IAM_<sch>"`).
2. **`api/src/modules/exploitation/ops-2iam/pont-moteur-2iam.mjs`** :
   - **Instanciation paresseuse & cache** : `obtenirPontLive2iam(socle.config)` instancie le pool et le montage `_2m_assemble` / `_2m_createEngine` au premier appel et les libère proprement par `fermerPontsLive2iam()` à l’arrêt de `scripts/serveur-jambe2.mjs` ;
   - **Contexte HTTP `AsyncLocalStorage` & propagation RBAC** : dans `scripts/serveur-jambe2.mjs`, chaque requête entrante s’exécute dans `executerDansContexteHttp2iam({ cookie, authorization, userId, hop })`. Le transport amont `creerTransportAmontChub` + `creerClientChubAmontHttp` (`2M_EXT_T_host`) lit `lireContexteHttp2iam()` et propage strictement `cookie`, `authorization` et `userId` vers `POST ${gatewayUrl}/api/chub/demande` (`:3400` par défaut) — `CHUB` reste ainsi l’unique autorité RBAC ;
   - **Double garde anti-boucle HTTP `422` (`FORBIDDEN_BY_RULE`)** : toute tentative de récursion `CHUB ↔ 2IAM` est coupée net à deux niveaux : (1) présence de l’en-tête **`x-rjs-2iam-hop >= 1`** (rejetée à l’entrée de `executerProtocoleMoteur` comme dans `creerTransportAmontChub`, qui incrémente `x-rjs-2iam-hop` et pose `x-rjs-2iam-origin: 2m-moteur-v2`), et (2) toute cible amont correspondant à **`CHUB.2IAM.PROTOCOLE.*`** (`estDemandeRecursive2iam`).

## Résolution RAM `O(1)` (`< 0,005 ms`) & purge définitive des reliquats

Dans **`api/src/modules/exploitation/ops-2iam/registre-json.mjs`**, la fonction **`lireTableSeqLockfile()`** charge en mémoire (invalidation automatique sur `mtimeMs`, `0` requête SQL) le fichier `api/data/2iam/2iam-mapping.lock.json` et expose **`resoudreRef2iam()`** ainsi que **`resoudreElement2iam()`** en **`< 0,005 ms`**. L’appelant peut fournir indifféremment un entier (`46`), une chaîne séquence (`'46'`) ou un identifiant complet (`'N3FRG452ANDACT_CHUB_SIMULER'`) : la correspondance `seqCode ↔ id2iam` est immédiate. Lors de la synchronisation `dev-fab-2iam-ids`, **`seqCode` (`1..94`, `Σ(seq) = 4 465`)** est injecté dans les **3 fichiers JSON serveur** : `api/data/2iam/ids/forge.ids-2iam.json`, `api/data/2iam/ids/registre-global.ids-2iam.json` et `api/data/2iam/forge.manuel-2iam.json`.

:::retenir Purge définitive validée par les tests Lots 1–4
Quatre reliquats historiques ont été **définitivement purgés** du code et des schémas :
1. **Zéro `mode` dans `actorType`** : `SCHEMAS_OPS_2IAM.ep_iam_action_logs.champs.actorType` vaut strictement `'enum:humain|ia|systeme'`.
2. **Zéro `autonomie_modes` dans `ops2iam.latitudeDefaut`** : exactement **3 crans** (`lecture_seule | simulation_proposition | execution_validee`, défaut `simulation_proposition`).
3. **Zéro Bassine et zéro catalogue de Modes stocké** : aucun stockage de Modes ni de Bassine côté `ops-2iam` ou `2m_moteur/` ; `CHUB.2IAM.PROTOCOLE.EXECUTER` exécute des appels unitaires ou des parcours guidés **à la volée** (`2M9`).
4. **Zéro doublon `"Operations"."2M_*"`** : l’unique source de vérité (**SSOT**) réside dans le schéma dédié **`"2IAM"`** (`31` tables `2M_*`), symétrique de `"Financement"` pour `F_`.
:::
