# Architecture Multi-CHUB — Standard de référence V2.0

> **Principe directeur** : une demande conserve son identité et son origine logique de l'interface jusqu'au service qui la
> traite, puis lors de la réponse, des événements SSE et des appels en retour. La façade distingue toujours la **pile métier**
> (`x-rjs-chub`) du **service technique destinataire** (`x-rjs-chub-id` ou `x-rjs-moteur-id`).
>
> **Ancrage dans la plateforme** : standard du socle V2.0 validé au 31 décembre 2026, vérifié automatiquement par
> `npm run controle:multi-chub` (6 suites dédiées + `topologie:verifier -- --json`), intégré dans `npm run check`,
> `.github/workflows/ci.yml` et `scripts/livraison/certifier.mjs`, ainsi que par les tests PostgreSQL 17 réels
> (`api/test/multi-chub.test.mjs`, `api/test/2iam-multi-chub.test.mjs`).

---

## 1. Topologie : une façade, plusieurs piles

```text
                       Angular (Tampon + ChubClient)
                                     │
                     Façade multi-CHUB (une seule adresse)
                       Origine logique + destination
        ┌───────────────────┬────────┴──────────┬──────────────────┐
  CHUB principal      CHUB « retail »       Jambe 2           Pivot 2IAM
  J1 / M_ public      J1 / M_ chub_retail   Program +         Service partagé
  (+ répliques)       (+ répliques)         Operations        (:3430 · 14/14)
        │                   │                   │
   F_ principal         F_ retail               └── Annuaire signé HMAC J2 ↔ piles
   Financement          Financement_chub_retail     (GET /internal/identity/v1/<userId>,
   (:3440)              (servicePort optionnel)      0 donnée métier, 0 lecture SQL)
```

| Composant | Responsabilité |
| --- | --- |
| **Pile métier (`J1`)** | Une instance logique sert un lot d'applications `N3`, ses services `N0`–`N2`, son moteur `M_`, ses comptes, son schéma PostgreSQL (ou sa base `pgUrlEnv`) et son `F_` compagnon. Les répliques partagent les données de leur pile. |
| **Jambe 2 (`J2`)** | Programme, Exploitation et Forge dans `"Program"` et `"Operations"`. Service indépendant de toutes les piles métier (aucune lecture SQL sur les tables des CHUB). |
| **Financement (`F_`)** | Un compagnon hermétique par pile équipée (`"Financement"` ou `"Financement_<schema>"`). Le service HTTP autonome est activable séparément par pile. |
| **Pivot `2IAM`** | Service autonome partagé entre les deux jambes et toutes les piles (`:3430`, schéma `"2IAM"`, `14/14` demandes `CHUB.2IAM.*`), conservant l'origine logique au rappel. |
| **Façade multi-CHUB** | Sélectionne d'abord la pile (origine logique), puis le service destinataire, et relaie la réponse ainsi que les flux SSE en conservant l'origine. |

La configuration versionnée (`api/data/plateforme-topologie.json`) active une seule pile métier (`principal`) avec son `F_`, `J2` et `2IAM`, soit **4 services sondés** (`upstreams: 4, healthy: 4`). `retail` illustre une extension.

---

## 2. Référentiel commun de nommage et source de vérité

Les mêmes identifiants structurent la déclaration, le lancement, la façade, la santé (`/healthz`) et les réponses HTTP/SSE :

| Notion | Principal | Retail (exemple à 2 répliques) |
| --- | --- | --- |
| **Origine logique** (`id`, `chub`, `x-rjs-chub`) | `principal` | `retail` |
| **Identité technique** (`chubId`) | `chub-jambe1` | `chub-retail` |
| **Cible de réponse** (`x-rjs-chub-id`) | `chub-jambe1` | `chub-retail#1` ou `chub-retail#2` |
| **Cookie de session** (`cookieName`) | `rjs_session` | `rjs_session_retail` |
| **Schéma `M_`** | `public` | `chub_retail` |
| **Schéma `F_`** | `Financement` | `Financement_chub_retail` |
| **`moteurId` `F_`** | `moteur-financement` | `moteur-financement-retail` |
| **Reprise de rôle J2 par défaut** (`keepRoles`) | Oui (`true`) | Non (`keepRoles: false`) |
| **Nombre d'instances configuré** (`configuredReplicas`) | `multiInstances.jambe1NbInstances` | `chubs[].replicas` |

**Exemple de symétrie** : `retail` appelle la Jambe 2 avec `x-rjs-chub: retail` ; la Jambe 2 répond avec `x-rjs-chub: retail` et `x-rjs-chub-id: chub-jambe2`. Pour `F_`, les en-têtes retournent `x-rjs-moteur: financement` et `x-rjs-moteur-id: moteur-financement-retail` (et `moteur-financement` sur `principal`). L'identifiant d'une réplique (`chub-retail#1` / `#2`) sert au diagnostic.

### Source de vérité unique
- **Déclaration** : `api/data/plateforme-topologie.json` (modèle : `api/data/plateforme-topologie.exemple.json`).
- **Validation et dérivation commune** : `shared/exploitation/topologie-plateforme.mjs`, `shared/exploitation/chubs.mjs` et **`shared/exploitation/chub-stacks.mjs`** (`deriveChubStacks`, `publicChubStacks`, `findChubStack`).
- **Consommateurs unifiés** :
  - `npm run --silent topologie:verifier -- --json`, `GET /api/topologie` et `GET /healthz` exposent la même structure **`chubStacks`** (`configuredReplicas` pour le nombre configuré, `replicas` pour les cibles actives) sans exposer aucun secret, adresse IP, port privé ni nom de variable d'environnement ;
  - le plan des processus (`scripts/chub-processes.mjs`, `scripts/start.mjs`) et le filtre de lots N3 (`scripts/chub-applications.mjs`, `scripts/chub-modules.mjs`) consomment directement cette vue commune ;
  - la façade expose **`createMultiChubRouter`** et **`demarrerDispatcheurMultiChub`** (`scripts/dispatcheur-bi-chub.mjs`, utilisés par `scripts/site-server.mjs`), tout en conservant la compatibilité historique pour `moteursAutonomes.financement`, `actif`/`active`, `financement`/`financing`, `biChubActif`, `createBiChubRouter` et `demarrerDispatcheurBiChub`.

---

## 3. Symétrie verticale (`S6 ↔ S1`) et symétrie transversale

### 3.1 Les six strates de la plateforme (`RJSF-DA-00 § 1.2`)

| Strate | Descente | Remontée |
| --- | --- | --- |
| **S6 · Angular** | Geste décrit dans le tampon, appel `ChubClient`. | Réconciliation de la réponse, de l'erreur ou de la relecture. |
| **S5 · CHUB** | Transport et sélection de l'origine (`x-rjs-chub`), puis de la cible. | En-têtes (`x-rjs-chub`, `x-rjs-chub-id`, `x-rjs-moteur-id`) et événements SSE identifient origine et source. |
| **S4 · N3** | Application inscrite, cas d'usage de son lot. | Résultat applicatif et échanges autorisés. |
| **S3 · N2** | Service métier et services transverses autorisés par P6. | Le propriétaire P2 restitue résultat ou refus. |
| **S2 · Moteurs** | `M_` gère commande et partition. `F_` et `2IAM` ont leurs propres contrats. | Révision, calcul ou erreur selon le contrat d'origine. |
| **S1 · PostgreSQL 17** | Transaction, contraintes et calculs de domaine. | Après validation, invalidation et notification éventuelles. |

*Ancrage documentaire* : cette nomenclature `S1`–`S6` reprend `RJSF-DA-00 § 1.2`. Le [Tome 4](Tome4-DOCUMENTATION-CHUB-PROPAGATION-VERTICALE.md) décrit un trajet BPM plus détaillé qui distingue la Zone Tampon du bus CHUB ; les deux vues se correspondent exactement par responsabilité.

- Une demande entre au niveau défini par son contrat ; les mutations conservent leurs clés d'idempotence (`requestKey`) et révisions exigées (`expectedRevision`) ; une lecture simple ne provoque aucune écriture de compensation ; un événement SSE annonce un changement et le client relit les données utiles sur la **même pile**.

### 3.2 Échanges transversaux et boucle de pilotage

| Échange | Règle |
| --- | --- |
| **Outil ↔ Programme** | Le relais de famille publie les mesures et lit les directives via `ops-etats-outils`. Ce pivot écrit `EP_OUT_tool_states`. |
| **N3 de même famille** | Échange signé limité aux groupes actifs communs `M_app_groups`. |
| **Familles distinctes** | Pivot ou `RJSF-OPS-EVENT` via `CHUB.OPS.EMETTRE`. Exception documentée uniquement. |
| **Services du pool 360°** | Pivot et retours `onToolStateChange` / `enregistrerSignalN2` avec déduplication et protection anti-boucle. |
| **Interface et pivots** | Le tampon encadre l'interface, la façade relaie les transports. `F_` reste attaché à sa pile, `2IAM` garde son origine au rappel. |

**Cas de référence — signalement d'un blocage** :
1. L'outil `retail` transmet son état (`COMMUNIQUER`), son battement, son blocage (`BLOCAGES.DECLARER`) ou sa capacité (`CAPACITES.ENREGISTRER`) sous `CHUB.OPS.ETATS_OUTILS.*`.
2. La Jambe 2 traite la remontée avec le droit `etats_outils.communiquer`.
3. Programme pilote avec `PILOTER` ou `PHASE.TRANSITIONNER` et le droit `etats_outils.piloter` (transitions `M_transitions` et révisions vérifiées).
4. Le relais relit `DIRECTIVES.LIRE` pour son `toolCode` (objectifs, directives, capacités attendues/opérationnelles, contrat de métriques et alertes).
5. Le relais distribue les attentes à la famille puis publie l'état constaté ; le battement suivant contrôle l'effet de la décision. Une notification ne crée jamais de droit d'appel direct entre pairs.

---

## 4. Routage, sessions, identité et isolation

### 4.1 Priorité de sélection de la pile et de la cible
Les transports du site sont `POST /api/chub/demande`, `POST /api/chub/telecharger` et `GET /api/chub/flux`.

| Priorité | Règle de sélection de la pile (origine logique) |
| :-: | --- |
| 1 | Adresse explicite `/api/c/<id>/…` |
| 2 | En-tête `x-rjs-chub` |
| 3 | Porte du navigateur `rjs_chub`, si valide et active |
| 4 | `principal` actif, puis première pile active ; en mode `jambe2-seule`, l'origine métier peut être absente |

La façade sélectionne ensuite la cible technique : `CHUB.MOTEUR_FINANCEMENT.*` reste strictement sur le `F_` de la pile choisie (ou renvoie **`503 MOTEUR_INACTIF`** si `F_` n'est pas exposé en HTTP pour cette pile, sans jamais emprunter celui d'une autre pile), `CHUB.2IAM.*` va au pivot actif `2IAM`, les anciennes routes `/api/ops/2iam/…` relèvent de `J2`. Un CHUB inconnu renvoie **`404 CHUB_INCONNU`**, un CHUB explicitement inactif renvoie **`503 CHUB_INACTIF`** sans jamais contacter aucune autre pile. Les forçages techniques (`x-rjs-jambe`, `/api/j1`, `/api/j2`, `/api/m/…`) ne confèrent aucun droit supplémentaire.

### 4.2 Sessions, affinité FNV-1a et flux SSE
- **Cookie amont commun et réécriture au retour** : `cookiesForChub` présente la session du CHUB choisi sous `rjs_session` à l'upstream et filtre celles des autres CHUB ; `setCookiesFromChub` réécrit le `Set-Cookie` en `rjs_session_<id>`. Seule la porte `/api/c/<id>/enter?to=/…` change la préférence navigateur (`rjs_chub` HttpOnly + `rjs_chub_ui` non-HttpOnly).
- **Affinité FNV-1a isolée par CHUB** : le routage vers les répliques d'une pile hache uniquement le cookie de session de **cette** pile (`sessionCookieName(chub)`), puis `authorization`, puis `x-user-id`, sinon tour de rôle (la session `rjs_session` du principal n'influence jamais l'affinité d'une pile secondaire).
- **Flux SSE enrichi** : `GET /api/chub/flux` peut réunir une instance de la pile choisie et `J2`. Tout objet JSON `data: {...}` est enrichi avec **`jambe`**, **`chub`** et **`chubId`** ; les frames non JSON restent strictement intactes.

### 4.3 Isolation cryptographique des sessions par CHUB
Chaque CHUB signe et vérifie ses sessions avec un secret propre, jamais partagé avec un autre CHUB :
- **Dérivation HKDF-SHA256 par défaut** : `principal` conserve `SOCLE_AUTH_SECRET` inchangé (rétro-compatibilité totale) ; tout CHUB secondaire reçoit une clé déterministe de 256 bits (`deriveChubSessionSecret`, contexte `rjs-chub-session-v1:<chubId>`).
- **Secret dédié optionnel (`sessionSecretEnv`)** : un CHUB peut déclarer sa propre variable d'environnement (ex. `SOCLE_AUTH_SECRET_CHUB_RETAIL`, échec fermé en `SOCLE_AUTH=required` si absente) avec rotation sans coupure via `*_PREVIOUS` (`SOCLE_AUTH_SECRET_PREVIOUS` ou `<sessionSecretEnv>_PREVIOUS`).
- **Processus secondaires sans secret maître** : `scripts/chub-processes.mjs` / `scripts/start.mjs` résolvent le secret de chaque pile avant de lancer son processus et ne transmettent ni `SOCLE_AUTH_SECRET` maître ni les secrets des autres piles (`SOCLE_CHUB_SECRET_RESOLVED=<id>`).
- **Jambe 2 et moteurs autonomes** vérifient chaque requête via `createChubSessionsResolver` contre le secret exact du CHUB porté par `x-rjs-chub` (aucun repli sur une autre pile).

### 4.4 Annuaire signé HMAC et limite d'isolation persistante
`shared/exploitation/identity-directory.mjs` est le seul lien entre la Jambe 2 / les moteurs autonomes et les piles métier :
- Requête `GET /internal/identity/v1/<userId>` signée par clé dérivée HMAC-SHA256 (`rjs-identity-directory-v1`), fenêtre anti-rejeu de **60 secondes**, zéro secret transmis.
- Les réponses **`200` et `404`** portent l'en-tête d'origine **`x-rjs-chub`** (et `x-rjs-chub-id`) contrôlé par `httpIdentitySource` (rejet `IDENTITY_ORIGIN_MISMATCH` en cas d'usurpation). Les URLs `https://` conservent TLS via `HttpsAgent`.
- Sur la Jambe 2, le nom de connexion additionnel est **`<id>:<login>`** (`principal` garde `<login>`). Les recherches, droits temporaires (`creerVerificateurDeCompte`) et rafraîchissements (`creerProjecteurSso`) distinguent origine et utilisateur.

> **Limite d'isolation persistante (documentée)** : sur la Jambe 2 (`"Program"`), la partition reste indexée par `userId`. Le refus des collisions `userId` observées entre piles sur J2 (`createIdentityDirectory(..., { rejectCollisions: true })`) repose sur une mémoire locale LRU de **16 384 comptes**, perdue à l'éviction ou au redémarrage. **Conserver des `userId` distincts entre piles** (les UUID générés par `CHUB.SESSION.INSCRIRE` le garantissent nativement). En cas de panne d'une pile, ses profils déjà projetés sur J2 subsistent et une révocation peut être connue tardivement.

---

## 5. Pilotage 2IAM nativement multi-CHUB et cloisonnement navigateur

- **2IAM multi-CHUB (`shared/moteurs-autonomes/adaptateur-2iam.mjs`, `pont-moteur-2iam.mjs`, `:3430`, `14/14` demandes `CHUB.2IAM.*`)** :
  - Priorité de résolution de cible (`resoudreCibleChub2iam`) : `entree.chubId` > en-tête `x-rjs-chub` (si non-principal) > réglage projet `protocole.cible_hote` > `'principal'`. Refus `404 CHUB_INCONNU`, `503 CHUB_INACTIF`, anti-boucle `422`.
  - Au rappel vers la façade (`SOCLE_BI_CHUB_URL`), `creerClientChubAmontHttp` appelle `/api/c/<chubId>/chub/demande` (ou `/api/chub/demande` pour `principal`) en conservant `x-rjs-chub` et la session de l'appelant.
  - Journaux et statistiques isolés par `scope_id` (`<idProjet>` sur `principal`, `<chubId>::<idProjet>` sur une pile secondaire).
  - `CHUB.2IAM.CHUBS.LISTER` (`GET /api/ops/2iam/chubs`) expose la liste publique des piles (`chubs` et `chubStacks`, zéro secret) ; `api/data/2iam/chubs/<chubId>/` permet de surcharger localement manuels/lockfiles/pools, filtrés par `delivery` et `applications`.
- **Cloisonnement navigateur par CHUB** :
  - `doorResponse` pose `rjs_chub_ui=<id>` (non-HttpOnly, retiré en amont par `cookiesForChub`) en parallèle de `rjs_chub` ; `ChubContextService` lit `rjs_chub_ui` + synchronise `x-rjs-chub` et cloisonne `sessionStorage`/`localStorage` (`chub:<id>:<baseKey>` sur piles secondaires, inchangé sur `principal`) ainsi que la file hors-ligne IndexedDB (`ChubFileHorsLigneService`, rattachée à `chubId`).

---

## 6. Continuité, pannes, extension et recette

### 6.1 Comportement en incident et supervision (`scripts/chub-processes.mjs`, `scripts/start.mjs`)

| Situation | Résultat garanti |
| --- | --- |
| **CHUB inconnu / inactif** | `404 CHUB_INCONNU` / `503 CHUB_INACTIF`, aucune autre pile contactée. |
| **`F_` non exposé en HTTP** | `503 MOTEUR_INACTIF` pour les intentions `CHUB.MOTEUR_FINANCEMENT.*`. Calcul SQL en base conservé. |
| **Cible inaccessible / délai** | `502` / `504`, aucune mutation réexécutée sur une autre pile. |
| **Arrêt d'un processus `J1` ou `F_`** *(y compris `principal` et `moteur-financement`)* | **Redémarrage isolé après 5 secondes** sous `npm start`. `J2` et les piles voisines continuent sans interruption. |
| **Arrêt d'un service partagé critique** (`bi-chub`/`site`, `chub-j2`, `moteur-2iam`) | Mécanisme d'arrêt coordonné conservé. |
| **Mode `jambe2-seule`** | Toutes les piles métier et leurs `F_` sont suspendus (`active: false`, `replicas: []`). `2IAM` reste actif si déclaré. Le paramétrage (`configuredActive`, `configuredReplicas`) est restauré au retour en `bi-jambe`. |
| **Santé dégradée** | `/healthz` peut répondre `503` avec `jambe2.ok: true`. Examiner `jambe2.ok` et `chubStacks`. |

> `J2` et `2IAM` reçoivent exactement la même URL de retour vers la façade (`SOCLE_BI_CHUB_URL`, port `3400` en dev ou `4300` en prod). Le lanceur local démarre les répliques métier et une instance `J2` ; les ports `J2` supplémentaires déclarés dans `multiInstances.jambe2NbInstances` sont réservés au contrôle de collisions.

### 6.2 Ajouter une pile supplémentaire

1. Fusionner le fragment dans `api/data/plateforme-topologie.json` :

   ```json
   {
     "chubs": [{
       "id": "retail", "name": "Retail", "port": 3510,
       "replicas": 2, "applications": ["famille"],
       "financing": { "servicePort": 3540 }
     }]
   }
   ```

   *Lots N3 (`scripts/chub-applications.mjs`)* : `applications` omis sélectionne tous les lots admissibles (`mon-projet-de-vie`, `famille`, `financer`) ; `[]` ou `delivery: "nue"` préserve les services de base `N0`–`N2`. `pgUrlEnv` désigne la variable PostgreSQL (`SOCLE_PG_URL` par défaut).

2. Vérifier ports (`3510`, `3511`, `3540`), schémas (`chub_retail`, `Financement_chub_retail`) et `chubStacks` :
   ```bash
   npm run topologie:verifier
   npm run --silent topologie:verifier -- --json
   ```
3. Installer la pile dans la base cible (idempotent : un CHUB déjà installé est seulement vérifié) :
   ```bash
   npm run base:installer:chub
   ```
4. Démarrer (`npm start` ou `npm run start:production`) et vérifier la recette :
   - Comparer `npm run --silent topologie:verifier -- --json`, `GET /api/topologie` et `GET /healthz` (`chubStacks`, `configuredReplicas`, `replicas`).
   - Passer de `/api/c/retail/enter?to=/famille` à `/api/c/principal/enter` ; vérifier l'isolation des sessions et les directives `J2`.
   - En mise à jour progressive, **installer les répondants d'identité (`J1` / CHUB) avant les clients (`J2` / Pivots)**. Suivre [docs/DEPLOIEMENT.md](../DEPLOIEMENT.md) et [docs/SAUVEGARDE-ET-RETOUR-ARRIERE.md](../SAUVEGARDE-ET-RETOUR-ARRIERE.md).
   - Mise à jour de base : site arrêté, `npm run base:mettre-a-jour` recharge le site et tous les CHUB partageant la même base (ou `-- --url <adresse>` pour une base dédiée).

| Champ de `chubs[]` | Défaut | Rôle |
| --- | --- | --- |
| `id`, `port` | obligatoires | Nom court (`^[a-z][a-z0-9_]{1,23}$`) et premier port TCP |
| `applications` | toutes | Lots N3 (`shared/applications/`) ; `[]` = socle `N0`–`N2` seul |
| `delivery` | `demo` | `nue` : aucune application, services de base `N0`–`N2` seuls |
| `replicas` | `1` | Instances sticky sur les ports consécutifs (`port .. port + replicas - 1`) |
| `replicaPools` *(alias `groupesReplicas`, `pools`)* | `[]` | **CA-01 (Cas A nominal)** : groupes d'occurrences CHUB typés (`tier: "standard" \| "protected"`, `replicas`, `default`, `maxUsers` optionnel) devant une même application et sa base unifiée ; le trafic standard ne déborde jamais dans un groupe `protected` (`404 CHUB_POOL_INCONNU` si pool inconnu ; porte `/api/enter?pool=` ou `/api/c/<id>/enter?pool=` ; en-têtes `x-rjs-chub-pool` / `x-rjs-chub-tier`) |
| `pgUrlEnv`, `schema` | `SOCLE_PG_URL`, `chub_<id>` | Variable d'adresse PG (`site.env`) et schéma `M_` (vérifiés sans collision) |
| `sessionSecretEnv` | dérivé HKDF | Secret HMAC dédié optionnel (`<VAR>_PREVIOUS` pris en charge) |
| `financing.servicePort` *(alias `financement`)* | aucun | Port HTTP du compagnon `F_` (`moteur-financement-<id>`) ; sans lui, `CHUB.MOTEUR_FINANCEMENT.*` répond `503` et le calcul SQL en base reste actif |
| `keepRoles` | `false` | `true` : un administrateur de cette pile l'est aussi sur la Jambe 2 |
| `active` *(alias `actif`)* | `true` | `false` : déclaré mais non démarré (refusé en `503` si appelé explicitement) |

---

## 7. Doctrine Cas A (profondeur d'une application) et Cas B (largeur du SI)

- **Cas B (largeur du SI)** : chaque nouvelle application ou lot d'applications se déploie en **colonne complète** (`chubStack` dédié : CHUB + N3 + N2 + `M_` + PG + `F_`) sous la façade unifiée, garantissant des performances constantes quel que soit le nombre de colonnes.
- **Cas A (cas nominal pour la montée en charge d'une même application)** : l'application conserve **une source de vérité PostgreSQL unifiée en aval**, servie par plusieurs occurrences CHUB en amont et protégée par :
  - **`CA-01` — Groupes CHUB typés (`replicaPools`)** : séparation stricte entre groupes `standard` (trafic par défaut) et groupes `protected` (quotas/populations prioritaires), routés en O(1) par `x-rjs-chub-pool` ou cookie `rjs_chub_pool` / `rjs_chub_pool_<id>` posé via `/enter?pool=<id>`.
  - **`CA-06` — Single-flight en vol sur lectures CHUB JSON identiques** (`SOCLE_SINGLE_FLIGHT=1` par défaut, opt-out `0`) : fusionne en vol les lectures strictement identiques (`240` demandes `effet: 'lecture'` du catalogue, hors `CHUB.SESSION.*` et `CHUB.2IAM.*`) pour un même utilisateur/CHUB/payload, sans cache persistant (`0` donnée périmée), avec streaming immédiat du leader (`x-rjs-single-flight: coalesced` sur les requêtes fusionnées).
  - **`CA-07` — PgBouncer 1.21+ transactionnel** (`deploy/forecast-instance.schema.json`, `scripts/exploitation/setup-instance.mjs`, `deploy/examples/forecast-instance.cas-a-intensif.yaml`) : borne strictement les connexions réelles sur PostgreSQL 17 (`max_db_connections`, `track_extra_parameters = search_path`, `max_prepared_statements`), tout en conservant `SOCLE_PG_URL_DIRECT` pour les opérations DDL et la maintenance nocturne.

## 8. Preuves et contrôles automatisés

- **Porte CI & certification (`npm run controle:multi-chub`)** : `topologie:verifier -- --json` + 7 suites sans PG (`multi-chub-topologie`, `multi-chub-facade`, `multi-chub-annuaire`, `multi-chub-supervision`, `multi-chub-socle`, `pivot-multi-chub`, `multi-chub-cas-a`) couvrant les `564` demandes (`320` J1, `230` J2, `14` 2IAM) + `6` `F_`, `48` appels concurrents, TLS/HMAC/collisions, supervision réelle, et les invariants `CA-01`/`CA-06`/`CA-07`.
- **Recette PostgreSQL 17 réelle** : `api/test/multi-chub.test.mjs`, `api/test/2iam-multi-chub.test.mjs`, `api/test/topologie-bi-chub.test.mjs`, `api/test/ops-etats-outils-pivot.test.mjs`.
