---
titre: Valeur ajoutée du raccrochage, pilotage JSON et quatre modes
chapeau: Pourquoi on ne raccroche la Jambe 1 que pour débloquer des capacités impossibles en séparation, comment piloter toute la topologie depuis un fichier JSON sur le serveur de fichiers de la plateforme, et quels sont les six invariants et quatre modes envisageables.
image: un tableau de brassage déclaratif piloté par un simple fichier JSON : on n’enclenche un couplage que lorsqu’il ouvre une fonction impossible en marche séparée
pieces: `F_envelopes`, `F_EXT_0_links`, `M_tables`, `M_app_signatures`, `M_app_groups`, `M_interfaces`, `SY_users`, `m_http.mjs`
---
## Règle de sobriété : ne raccrocher que pour ce qui est impossible séparément

Avant de choisir *comment* raccrocher la Jambe 1 à la Jambe 2, une question préalable tranche tout couplage inutile : **quelles fonctionnalités sont réellement inaccessibles lorsque les deux jambes restent séparées, et lesquelles fonctionnent déjà très bien sans raccrochage ?**

| Capacité attendue | Accessible jambes séparées ? | Raccrochage réellement nécessaire ? |
|---|---|---|
| Développer, tester et exécuter les `4` familles d’outils de maintenance (`10` produits N3) | **Oui (100 %)** sur Jambe 2 seule (`SOCLE_MODE=jambe2-seule`) | **Non** — aucun couplage requis pendant la construction. |
| Exécuter des applications clientes DSI sur `M_ #1` + `F_` | **Oui (100 %)** sur Jambe 1 seule | **Non** — la Jambe 1 sert ses clients sans connaître la Jambe 2. |
| Collecter des sondes HTTP `/healthz`, `/metrics`, ou des enveloppes `RJSF-OPS-EVENT` distantes | **Oui** par appels HTTP/CHUB signés entre serveurs | **Non** — un couplage léger par protocole suffit (Mode D). |
| **Session SSO & annuaire signé multi-CHUB** sans couplage SQL | **Oui via annuaire signé** (`identity-directory.mjs`, standard Multi-CHUB V2.0) | **Couplage minimal HTTP signé** — zéro lecture SQL sur les tables CHUB ; origine `200`/`404`, TLS HTTPS, refus des collisions `userId` sur mémoire `16 384` comptes (`<chubId>:<email>`, `keepRoles`). |
| **Piles CHUB parallèles (`chubStacks`) & Pivots Autonomes (`2IAM` `:3430` · `F_` `:3440` / par CHUB)** | **Oui** (autonomes par bus CHUB) | **Oui** — la façade Multi-CHUB (`createMultiChubRouter`) route `0..N` piles complètes (chacune avec son `M_` et sa copie `F_`), **14/14** `CHUB.2IAM.*` vers `:3430` et `F_` détaché de la Jambe 2 (`jambe2Detachee: true`). |
| **Goulet `CHUB` + flux SSE temps réel + corrélation `x-request-id` unifiés** et vérifications atomiques `4` schémas | **Non** (deux bus HTTP et deux flux SSE disjoints) | **Oui** — justifie un bus `m_http.mjs` partagé (Modes A, B ou C). |
| **Livraison atomique « Plateforme nue DSI »** (`1` installation, `1` sauvegarde 3-2-1, `1` mise à jour `m_reloadFrom`) | **Non** (deux cycles de vie à synchroniser manuellement) | **Oui** — justifie la topologie unifiée pilotée par fichier JSON. |

**Conclusion architecturale :** si un déploiement DSI n’a pas besoin de ces quatre apports unifiés — par exemple s’il préfère une tour de contrôle Jambe 2 physiquement isolée qui supervise plusieurs Jambes 1 distantes —, **le raccrochage fort n’est tout simplement pas activé**.

:::detail Clés Pivots `PF-*` (section)
`PF-IF0-0001..PF-IF0-0135` (01a_IFACE_Cadre0) ; `PF-CHF-0001..PF-CHF-0037` (02a_CHUB_Facade_Topo) ; `PF-CHS-0001..PF-CHS-0070` (02b_CHUB_Serveur_Auth) ; `PF-J2N-0001..PF-J2N-1055` (04c_J2_MW_N2_Exp_Forge) — Onglet(s) : `01a_IFACE_Cadre0`, `02a_CHUB_Facade_Topo`, `02b_CHUB_Serveur_Auth`.
:::

## Solution privilégiée : pilotage déclaratif par fichier JSON sur le serveur de fichiers

Pour rendre ce choix **réversible, lisible, auditable et sans modification de code**, la topologie des jambes et le raccrochage sont destinés à être pilotés depuis **un unique fichier JSON posé sur le serveur de fichiers de la plateforme** (par exemple **`api/data/plateforme-topologie.json`**, hors Git, propre à chaque serveur, validé par JSON Schema au démarrage de `api/src/server.mjs`, sur le modèle déjà éprouvé de `api/data/site.env` et `forecast-instance.yaml`).

```json
{
  "schema": "rjs-plateforme-topologie-v2",
  "versionPlateforme": "2.0.0",
  "mode": "bi-jambe",
  "facade": { "host": "127.0.0.1", "portSite": 4300, "portDevDispatcheur": 3400 },
  "jambe1": { "actif": true, "port": 3410, "schema": "public", "modeLivraison": "demo", "chubId": "chub-jambe1" },
  "chubs": [
    { "id": "retail", "name": "Retail", "port": 3510, "replicas": 2, "applications": ["famille"], "financing": { "servicePort": 3540 } }
  ],
  "jambe2": { "actif": true, "port": 3420, "schemaProgram": "Program", "schemaOperations": "Operations", "chubId": "chub-jambe2" },
  "financement": { "schema": "Financement", "rattachement": "jambe1", "partage": false, "symetrique": false, "jambe2Detachee": true, "cibleAutonome": true, "prefixeJambe2": null },
  "moteursAutonomes": {
    "2iam": { "actif": true, "port": 3430, "schema": "2IAM", "moteurId": "moteur-2iam" },
    "financement": { "actif": true, "port": 3440, "schema": "Financement", "moteurId": "moteur-financement" }
  },
  "sso": { "actif": true, "sourceIdentite": "jambe1", "projectionZeroSecret": true, "ttlSyncSecondes": 30 }
}
```

### Pourquoi ce fichier JSON est supérieur à un couplage codé en dur

- **Un seul endroit de vérité sur le serveur de fichiers.** Aucun secret n’y figure (il référence uniquement les noms de variables `urlEnv`, jamais les mots de passe ni les DSN bruts), il est versionnable, sauvegardé et contrôlable par empreinte SHA-256 par `Maintenance_Ope`.
- **Activation granulaire uniquement des capacités utiles.** L’administrateur choisit déclarativement `mode` dans `api/data/plateforme-topologie.json` parmi les **4 modes réels** validés par `shared/exploitation/topologie-plateforme.mjs` (`bi-jambe` nominal V2.0, `jambe2-seule`, `jambe1-seule`, `federe`) et active **uniquement** les capacités du bloc `raccrochage.capacites` dont il a besoin — sans jamais forcer un couplage superflu.
- **Zéro réécriture applicative.** Les modules `N0`–`N2`, l’unique Moteur `F_` et les `4` familles N3 ne contiennent aucun `if` spécifique à un mode : seul le bootstrap (`api/src/server.mjs` + `base.mjs`) lit le fichier JSON au démarrage.

:::detail Clés Pivots `PF-*` (section)
`api/src/server.mjs` (`PF-CHS-0028`) — Onglet(s) : `02b_CHUB_Serveur_Auth`.
:::

## Les six invariants à tenir dès aujourd’hui sur la Jambe 2

Pour que **toutes les combinaisons futures de ce fichier JSON restent valides sans refactoring**, il suffit de tenir six invariants pendant toute la phase Jambe 2 seule :

1. **Respecter le détachement complet de `"Financement"` hors de Jambe 2.** `financement.jambe2Detachee = true`, `prefixeJambe2 = null` ; zéro accès local `j2::` depuis CHUB #2 (`filtrerModulesJambe2()`).
2. **Ne jamais écrire dans `public` depuis la Jambe 2.** Toute donnée d’exploitation reste strictement dans `"Program"` (`PRG_*`) ou `"Operations"` (`EP_*`).
3. **Maintenir l’isolation hermétique `M_` ≠ `F_`.** Zéro modification ad hoc dans `f_moteur/` (`controle:moteur` à `0` anomalie).
4. **Garder `SOCLE_N0_N2` propre et distinct des `6` `ops-*` N2 et des `10` N3.** Chaque application signe ses appels via `M_app_signatures` et `M_app_module_params`.
5. **Tenir le contrat CHUB strictement additif (`npm run contrat`).** Préfixer les demandes de maintenance par `CHUB.PRG.*`, `CHUB.EXP.*` ou `CHUB.OPS.*` pour éviter toute collision avec les futures apps DSI.
6. **Conserver des comptes opérateurs nominatifs propres.** Facilite la réconciliation `SY_users` le jour où `ssoPartage` est activé.

:::detail Clés Pivots `PF-*` (section)
`SOCLE_N0_N2` (`PF-J2S-0013`) ; `M_app_signatures` (`PF-J2M-0634`) ; `M_app_module_params` (`PF-J2M-0633`) ; `SY_users` (`PF-J2M-0677`) — Onglet(s) : `04d_J2_m_shell`, `04e_J2_Moteur2_Prg_Ops`.
:::

## Les quatre modes paramétrables dans `plateforme-topologie.json`

Lorsque la Jambe 2 aura atteint sa maturité et que le besoin d’une capacité unifiée justifiera le raccrochage, quatre valeurs de `raccrochage.mode` s’offriront au choix dans le fichier JSON :

{{figure: quatre-modes-raccrochage | Les quatre modes de raccrochage paramétrables depuis api/data/plateforme-topologie.json. :: Chaque mode s’active uniquement s’il apporte une capacité inaccessible en séparation (SSO natif, F_ en UNION ALL, bus CHUB unifié ou pilotage multi-instances).}}

- **Mode `bi-jambe` *(nominal V2.0 Multi-CHUB actif)*** — derrière la façade unique (`createMultiChubRouter`, `:3400` / `:4300`) : vue commune `chubStacks` (`shared/exploitation/chub-stacks.mjs`), CHUB principal (`:3410`), **0 à N CHUB parallèles déclarés dans `chubs[]`** (`scripts/serveur-chub.mjs`, réplicas sticky FNV-1a, sessions `rjs_session_<id>` à secrets HKDF/`sessionSecretEnv`, copie `Financement_<schema>`, redémarrage isolé `5 s` pour `J1` et `F_`), Jambe 2 indépendante (`:3420`, annuaire signé `identity-directory.mjs`), Pivot `2IAM` (`:3430`, `14/14` `CHUB.2IAM.*`), Pivot `Financement` (`:3440` + 1 par CHUB optionnel). Voir `docs/socle/MULTI-CHUB.md`.
- **Mode `jambe2-seule`** — Jambe 2 autonome (`:3420`, `"Program"` + `"Operations"`) + Pivot `2IAM` (`:3430`, actif si déclaré) ; toutes les piles métier et leurs `F_` sont suspendus (`active: false`, paramétrage `configuredActive`/`configuredReplicas` restauré au retour en `bi-jambe`).
- **Mode `jambe1-seule`** — Jambe 1 métier (`:3410`, `public`) + Pivot `Financement` (`:3440`) + Pivot `2IAM` (`:3430`), sans poste d’exploitation local.
- **Mode `federe`** — Serveurs physiques distincts (`SOCLE_PG_URL_EXP`), échanges protocolaires Bi-CHUB signés et haute volumétrie cellulaire.

:::retenir
On ne raccroche la Jambe 1 que pour les capacités réellement inaccessibles en séparation — et le jour venu, tout l’assemblage (modes A, B, C ou D et capacités activées) se règle de façon déclarative dans un seul fichier JSON posé sur le serveur de fichiers (`api/data/plateforme-topologie.json`), sans modifier le code métier.
:::

:::detail Clés Pivots `PF-*` (section)
`PF-CHF-0001..PF-CHF-0037` (02a_CHUB_Facade_Topo) ; `PF-CHS-0001..PF-CHS-0070` (02b_CHUB_Serveur_Auth) ; `PF-J2N-0001..PF-J2N-1055` (04c_J2_MW_N2_Exp_Forge) — Onglet(s) : `02a_CHUB_Facade_Topo`, `02b_CHUB_Serveur_Auth`, `04c_J2_MW_N2_Exp_Forge`.
:::
