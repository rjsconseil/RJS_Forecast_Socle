# RJS Forecast — Architecture de référence V2.0 (Multi-CHUB & Jambe 2 indépendante)

> **État de référence vérifié au 31 décembre 2026 (`versionPlateforme: 2.0.0`, mode nominal `bi-jambe`, standard Multi-CHUB V2.0 & consolidation 3,25 M profils).**
> Pour le standard complet du modèle Multi-CHUB (`chubStacks`, symétrie verticale/transversale, routage, annuaire HMAC, supervision isolée 5 s), consulter [`docs/socle/MULTI-CHUB.md`](socle/MULTI-CHUB.md).
> Pour la pyramide documentaire officielle complète (**53 PDF**), consulter le document chapeau
> [`RJSF-DA-00`](Documentation_Officielle/02_Architecture/RJSF-DA-00_Plateforme-Forecast-Globale_Vision-et-Architecture-Ensemble.pdf),
> la Bible Jambe 1 scellée v1.1 [`RJSF-DA-01`](Documentation_Officielle/02_Architecture/2_Plateforme_Forecast/RJSF-DA-01_Plateforme-Forecast_Dossier-architecture.pdf),
> la Bible Jambe 2 [`RJSF-DA-02`](Documentation_Officielle/02_Architecture/3_Plateforme_Forecast_Exploitation/RJSF-DA-02_Plateforme-Forecast-Exploitation_Dossier-architecture.pdf)
> et l'index technique [`00_INDEX_ARCHITECTURE_PLATEFORME_FORECAST.md`](Documentation_Officielle/98_Travail/Plateforme_Forecast/00_INDEX_ARCHITECTURE_PLATEFORME_FORECAST.md).
> La [Bible socle](socle/README.md) et ses [chiffres](socle/CHIFFRES-DE-LA-BIBLE.md) sont vérifiés automatiquement en CI.

---

## 0. Topologie V2.0 Multi-CHUB, Moteurs Autonomes & Jambe 2 indépendante (PostgreSQL 17)

La plateforme **RJS Forecast V2.0** repose sur une **architecture Multi-CHUB à piles complètes en parallèle** accompagnée d'une **Jambe 2 d'Exploitation totalement indépendante de tout CHUB**, gouvernées déclarativement par `api/data/plateforme-topologie.json` (`schema: rjs-plateforme-topologie-v2`, validée et dérivée par `shared/exploitation/topologie-plateforme.mjs`, `shared/exploitation/chubs.mjs`, `shared/exploitation/chub-stacks.mjs` et `npm run topologie:verifier -- --json`).

Le dispatcheur Multi-CHUB (`scripts/dispatcheur-bi-chub.mjs` — `createMultiChubRouter` / `demarrerDispatcheurMultiChub`, alias historique `BiChub`, port `:3400` en développement ; intégré à `scripts/site-server.mjs`, port `:4300` en production) constitue la **façade unique**. Il distingue l'**origine logique** (`x-rjs-chub`, résolue par `/api/c/<id>/…` > `x-rjs-chub` > porte `rjs_chub` > principal actif) de la **cible technique destinataire** (`x-rjs-chub-id` ou `x-rjs-moteur-id`), puis aiguille 100 % des requêtes HTTP, CHUB (`POST /api/chub/demande`) et SSE (`{ jambe, chub, chubId }`) vers les upstreams actifs (**4 services sondés par défaut : pile `principal` + `F_` + `J2` + `2IAM`**, plus `0..N` piles supplémentaires, leurs réplicas sticky FNV-1a et leurs services Financement dédiés) :

| Processus / Upstream | Lanceur | Port | Rôle & Périmètre | Schéma(s) PostgreSQL 17 |
| :--- | :--- | :---: | :--- | :--- |
| **Site Web & Proxy Prod** | `scripts/site-server.mjs` | `:4300` | SPA Angular 22 + CSP à nonce + proxy Multi-CHUB `/api/*` | — |
| **Dispatcheur Multi-CHUB (dev)** | `scripts/dispatcheur-bi-chub.mjs` | `:3400` | Façade unique Multi-CHUB, réplicas sticky FNV-1a, `/api/c/<id>/enter`, `/api/topologie`, `/healthz` | — |
| **CHUB principal** (`id: "principal"`, issu de `jambe1`) | `scripts/serveur-jambe1.mjs` (ou `serveur-chub.mjs`) | `:3410` *(+ réplicas)* | Pile complète principale (`N3 → N2 → M_ → Financement`), mode `demo` ou `nue`, répond à `GET /internal/identity/v1/<userId>` | `"public"` (**129** tables, 10 vues, **394** routines, 298 index) |
| **CHUB supplémentaire `<id>`** *(0 à N en parallèle, bloc `chubs[]`)* | `scripts/serveur-chub.mjs --chub=<id>` | `<port>` *(+ réplicas)* | Pile complète isolée : lot d'apps `N3` (`applications[]` filtré par `scripts/chub-modules.mjs`), services `N2`, moteur `M_` propre, session `rjs_session_<id>`, copie propre `Financement_<schema>` (+ service autonome optionnel `financing.servicePort`) | `"chub_<id>"` + `"Financement_chub_<id>"` *(sur `SOCLE_PG_URL` ou base dédiée `pgUrlEnv`)* |
| **Jambe 2 — Exploitation & Forge** (`chub-jambe2`) | `scripts/serveur-jambe2.mjs` | `:3420` | Plateforme Forecast d'Exploitation & Forge (Moteur `M_` #2, **indépendante de tout CHUB** via l'annuaire signé `identity-directory.mjs`, **Financement détaché**) | `"Program"` (98 t., 10 v., 102 f., 52 p., 209 tr.) + `"Operations"` (37 t., 147 tr.) |
| **Pivot Autonome 2IAM** (`moteur-2iam`, Option B) | `scripts/serveur-2iam.mjs` | `:3430` | Moteur Autonome 2IAM v2.0.0 hors-jambe (**14/14 demandes `CHUB.2IAM.*`** unifiées, nativement multi-CHUB, BPM 115 séq. + Forge 94 séq. = 209 séq.) | `"2IAM"` (32 tables `2M_*` (dont `2M_journal_stats`, compteurs du journal), 14 vues, 28 f., 12 p., 52 tr.) |
| **Pivot Autonome Financement** (`moteur-financement`, Option 3A) | `scripts/serveur-financement.mjs` | `:3440` *(ou `<servicePort>` par CHUB)* | Moteur Autonome Financement `F_` hors-jambe (6 demandes `CHUB.MOTEUR_FINANCEMENT.*`, 0 dépendance SQL externe ; 1 copie par CHUB) | `"Financement"` *(principal)* ou `"Financement_<schema>"` *(par CHUB)* — 31 tables `F_*`, 8 vues, 32 f., 13 p., 45 tr. |

- **Un CHUB = une pile complète et indépendante (PR `#360`)** : chaque entrée de `chubs[]` dans `api/data/plateforme-topologie.json` possède son lot d'applications `N3` (`scripts/chub-modules.mjs`), son schéma `M_` (ou sa base `pgUrlEnv`), ses propres comptes et sessions (`rjs_session_<id>`), ses réplicas horizontaux sticky (`replicas`, routage FNV-1a sur le cookie de session), et sa **propre copie du Moteur de Financement** (`"Financement_<schema>"`, plus un service autonome `moteur-financement-<id>` si `financing.servicePort` est déclaré). Sans `chubs[]`, la topologie se comporte à l'identique du montage Bi-CHUB initial.
- **Jambe 2 totalement indépendante de tout CHUB (PR `#360`)** : `scripts/serveur-jambe2.mjs` ne lit plus la table SQL `SY_users` d'aucun CHUB en exploitation. Elle résout les comptes via **l'annuaire signé des identités** (`shared/exploitation/identity-directory.mjs` → `GET /internal/identity/v1/<userId>`, signature HMAC-SHA256 dédiée `rjs-identity-directory-v1`, fenêtre 60 s, zéro secret transmis). Une même adresse e-mail sur deux CHUB produit deux profils distincts sur la Jambe 2 (`<email>` pour le principal, `<chubId>:<email>` pour les autres) ; les rôles administrateurs ne se propagent que si `keepRoles: true` (défaut `true` sur le principal, `false` sur les CHUB supplémentaires). **Si un CHUB — ou tous les CHUB — s'arrête, la Jambe 2 continue de servir normalement ses comptes déjà projetés.**
- **Isolation de cycle de vie (`scripts/chub-processes.mjs` & `scripts/start.mjs`)** : tout processus de pile métier `J1` (y compris `principal` !) et tout compagnon `F_` (y compris `moteur-financement` !) tourne en mode indépendant avec **redémarrage isolé après 5 secondes** sans couper `J2` ni les piles voisines. Les services partagés critiques (`bi-chub`/`site`, `chub-j2`, `moteur-2iam`) conservent l'arrêt coordonné. `J2` et `2IAM` reçoivent la même URL de retour vers la façade (`SOCLE_BI_CHUB_URL`). En mode `jambe2-seule`, toutes les piles métier et leurs `F_` sont suspendus (`2IAM` reste actif si déclaré) et le paramétrage est restauré au retour.
- **Détachement complet Financement sur Jambe 2 (Option 3A)** : `financement.partage = false`, `symetrique = false`, `jambe2Detachee = true`, `prefixeJambe2 = null`. `filtrerModulesJambe2()` exclut `financement`, `budget` et `patrimoine` de la Jambe 2.
- **Gel Jambe 1 optionnel** : garde-fou SHA-256 rescellable (`scripts/controle-gel-jambe1.mjs`, manifeste `scripts/gel-jambe1.manifest.json` sur **1 384 fichiers**). La Jambe 1 reste pleinement active en exploitation.

---

## 1. Niveaux, rôles (P6) et modules (`api/src/modules/`)

La plateforme assemble **28 modules** répartis entre la Jambe 1 (**14 modules** via `SOCLE_MODULES` dans `api/src/modules/index.mjs`) et la Jambe 2 (**25 modules** : 8 N0–N2 socle filtrés + 14 `MIDDLEWARES_EXPLOITATION_N2` + 3 N3 Exploitation/Forge).

### 1.1 Socle commun & Jambe 1 (14 modules)

| Module (`api/src/modules/…`) | Niveau | Rôle (P6) | Monté sur J1 | Monté sur J2 | Natures d'objets / Périmètre principal |
| :--- | :---: | :--- | :---: | :---: | :--- |
| `users` — Utilisateurs & comptes | 0 | `transverse` | Oui | Oui (SSO) | `SY_users`, `SY_credentials`, `SY_revoked_sessions`, `SY_creation_requests` |
| `administration` — Administration & Réglages | 0 | `transverse` | Oui | Oui | `REG_parameters`, `REG_profile_parameters`, `REG_settings_*` |
| `object-management` — Object Management (debug & recette) | 0 | `transverse` | Oui | Oui | Inspection, cohérence `OM-*`, recette |
| `core` — Noyau transverse | 1 | `noyau` | Oui | Oui | `MP_core_projects`, `MP_tasks` |
| `cycle` — Cycle et temps | 2 | `technique` | Oui | Oui | Périodes, cadences, politique de cycle (`M_cycles`, `M_closures`) |
| `calendar` — Calendrier paramétrable | 2 | `transverse` | Oui | Oui | `M_calendar_preferences` |
| `navigation` — Navigation system | 2 | `transverse` | Oui | Oui | Paramètres de présentation et sections |
| `applications` — Données des applications autonomes | 2 | `transverse` | Oui | Oui | 18 tables `AA_MP_*` (PRINCE2, catalogues + instances) |
| `financement` — Financement transverse (`FN_`) | 2 | `transverse` | Oui | **Exclu** | `FN_envelope_rules`, `FN_res_*`, synchronisation Option 3A vers `"Financement"` (`:3440`) |
| `budget` — Budget Management | 2 | `metier` | Oui | **Exclu** | `MB_*`, `MQ_operations`, `MB_res_*` |
| `patrimoine` — Patrimoine Management | 2 | `metier` | Oui | **Exclu** | `PT_*` (`PT_patrimoines`, `PT_assets`, `PT_capitalizations`, `PT_life_goals`) |
| `mon-projet-de-vie` — Application Mon projet de vie (BPM) | 3 | `application` | Oui | Non | `CL_*`, `MP_res_*`, 91 demandes CHUB, 115 séquences 2IAM |
| `famille` — Application Famille | 3 | `application` | Oui | Non | `FB_*` (projets, votes, photos, jalons), 72 routes |
| `financer` — Application Financer | 3 | `application` | Oui | Non | Pilotage d'enveloppes de financement, 12 routes |

> **Exclusion financière Jambe 2** : `MODULES_EXCLUS_JAMBE2_FINANCEMENT = Set(['financement', 'budget', 'patrimoine'])` et `filtrerModulesJambe2()` (`api/src/modules/exploitation/index.mjs`) garantissent que la Jambe 2 n'assemble que les **8 modules N0–N2** non financiers du socle.

### 1.2 Suite Exploitation & Forge — Jambe 2 (14 Middlewares N2 + 3 Applications N3)

- **6 Middlewares N2 Pool Exploitation #1** (`api/src/modules/exploitation/ops-*`) : `ops-savoir`, `ops-etats-outils` (Pivot 360° `EP_OUT_tool_states`), `ops-2iam` (relai local + pont vers Pivot Autonome `:3430`), `ops-gouvernance`, `ops-tickets`, `ops-mco` (ordonnanceur Cron PG 17). Total : **98 demandes** (`85 CHUB.OPS.*` + `13 CHUB.2IAM.*`).
- **8 Middlewares N2 Bassin Forge** (`api/src/modules/exploitation/dev-*`) : 3 transverses (`dev-introspection`, `dev-generateur` avec bouclier Gel J1, `dev-val-coherence-ids`) et 5 lignes de fabrication (`dev-fab-applications`, `dev-fab-lignes-n2`, `dev-fab-2iam-ids`, `dev-fab-maj-code-ids`, `dev-fab-chub`).
- **3 Applications N3 livrées** (`api/src/modules/{programme,exp,forge}/`) : `programme` (63 demandes `CHUB.PRG.*`), `exp` (9 outils, 58 demandes `CHUB.EXP.*`), `forge` (24 demandes `CHUB.DEV.*`, 5 écrans, 94 séquences 2IAM).

**Contrat TypeScript de surface (`api/test/contrat/interface-site.json`)** : **184 exports** figés (**172** sur le Grand noyau `web/src/app/platform/grand-noyau.ts` + **12** sur le Cadre autonome `web/src/app/platform/cadre.ts`).

---

## 2. Socle technique (`m_moteur/api/`) et contrats partagés (`shared/`)

Le socle technique a été refondu en **`m_moteur/api/`** (enveloppe JS `m_shell` 100 % agnostique produit, préfixe absolu `m_` / `M_`) et la couche produit dans **`api/src/produit/`**.

### 2.1 Contrats partagés neutres (`shared/`)
Aucun import direct `web/ → api/` n'est autorisé ; toute grammaire partagée réside dans `shared/` :
- `shared/sections.json` — catalogue unique des sections, lu par `m_moteur/api/m_services/m_sections.mjs`, la base et Angular (`web/src/app/platform/sections.ts`).
- `m_moteur/shared/m_text.mjs` (+ `m_text.d.mts`) et `shared/rjsf-texte/dictionnaire-du-socle.json` — moteur pur RJSF Texte Management et dictionnaire standard `TS_*`.
- `m_moteur/shared/m_targets.mjs` (+ `m_targets.d.mts`) — vocabulaire neutre des cibles sémantiques (`SemanticTarget`) résolues par `web/src/app/platform/target.ts`.
- `m_moteur/shared/m_formulas.mjs` (+ `m_formulas.d.mts`) et `m_moteur/shared/m_formulas_sql.mjs` — parseur/évaluateur pur et pré-compilateur `@formule`.
- `m_moteur/shared/m_flows.mjs` (+ `m_flows.d.mts`), `m_states.mjs`, `m_diagnostics.mjs`, `m_time.mjs`, `m_lists.mjs`, `m_grammar.mjs` — primitives et enveloppes CHUB Classe 4.
- `shared/exploitation/topologie-plateforme.mjs`, `shared/exploitation/chubs.mjs`, `shared/exploitation/chub-stacks.mjs` et `shared/exploitation/identity-directory.mjs` — topologie déclarative V2.0 Multi-CHUB (vue commune `chubStacks`, validation collisions ports/schémas `M_` et `F_`, dérivation cryptographique HKDF/`sessionSecretEnv`, résolution `resoudreJambeRequete` + `resolveChub`, et contrat signé HMAC-SHA256 de l'annuaire d'identités avec en-têtes d'origine `200`/`404` et refus des collisions `userId` sur J2).
- `shared/moteurs-autonomes/{contrat-pivot,pivot-serveur-http,adaptateur-2iam,adaptateur-financement}.mjs` — contrat pivot HTTP/CHUB commun aux deux moteurs autonomes hors-jambe (`:3430` et `:3440`).
- `shared/produit/*` — contrats métier/exploitation partagés (`2iam-codec.mjs`, `forge-contrats.mjs`, `contrat-echange-outils.mjs`, `pool-n2-exploitation.mjs`, `protocole-ops-event.mjs`, `protocole-outils.mjs`, `rbac-ops.mjs`).
- `shared/applications/*.json` — 6 fiches d'applications (`mon-projet-de-vie`, `famille`, `financer`, `programme`, `exp`, `forge`) correspondant aux **6 interfaces** enregistrées dans `M_interfaces` (ids `2..7`).
- `shared/navigation-preview-csp.json` — empreinte SHA-256 CSP partagée entre `scripts/site-server.mjs` et Angular.

### 2.2 Noyau d'assemblage `m_shell` (`m_moteur/api/`)
- **Assemblage & garde-fous** : `m_index.mjs`, `m_registry.mjs`, `m_scope.mjs`, `m_principles.mjs`, `m_context.mjs`, `m_errors.mjs`, `m_validation.mjs`, `m_clock.mjs`, `m_engine_manifest.mjs`.
- **Object Management (`m_moteur/api/m_objects/`)** : `m_om.mjs` (transactions atomiques idempotentes `om.command`, `requestKey` + SHA-256, audit `UNTRACKED_WRITE`, `om.simulate`), `m_inspector.mjs` (contrôles `OM-ID-01`, `OM-REF-01`, `OM-REQ-01`, export debug), `m_host.mjs`.
- **Stockage & SGBD (`m_moteur/api/m_storage/`)** : `m_manager.mjs` (partitions LRU, brouillons CoW `m_draft.mjs`, rejeux), `m_sgbd.mjs`, `m_schemas.mjs`, `m_table_names.mjs`, `m_payload.mjs`, `m_screens.mjs`, `m_catalogs.mjs`, `m_changes.mjs` (`LISTEN`/`NOTIFY`), `m_memory_index.mjs`.
- **Organes métier transverses (`m_cycles/`, `m_envelopes/`, `m_readings/`)** : clôtures, périodes ancrées, instantanés figés (`M_snapshots`), enveloppes génériques, lectures nommées SQL.
- **Réglages (`m_moteur/api/m_settings/`)** : `m_parameters.mjs`, `m_rights.mjs`, `m_frozen_fields.mjs`, `m_chub.mjs` (registre `M_interfaces`), `m_metrics.mjs`, `m_calculations.mjs`, `m_vocabulary.mjs`, `m_formats.mjs`, `m_thresholds.mjs`, `m_system_lists.mjs`, `m_app_services.mjs`.
- **Services transverses (`m_moteur/api/m_services/`)** : `m_http.mjs`, `m_chub_bus.mjs`, `m_chub_client.mjs`, `m_chub_schemas.mjs`, `m_auth.mjs`, `m_totp.mjs`, `m_manifest.mjs` (découplage build via `scripts/socle-manifest.mjs`), `m_sections.mjs`, `m_journal_log.mjs`, `m_prometheus.mjs`, `m_applications.mjs`, `m_text/`.
- **Couche produit (`api/src/produit/`)** : `chub-catalogue.mjs` (563 demandes), `chub-champs.mjs`, `chub-interfaces.mjs`, `applications.mjs`, `carte.mjs`, `textes/`.

---

## 3. Contrat d'un module & Coopération N3 (`M_app_groups`, signatures)

Chaque module déclaré auprès de `m_moteur/api/m_registry.mjs` expose :

```js
export default {
  id, label, level, role, // niveau 2 : 'metier' | 'technique' | 'transverse'
  dependsOn: [],
  reads: [],              // natures externes lues (vérifiées à l'enregistrement et au runtime)
  kinds: { /* tables, préfixes OM, références croisées */ },
  parameters: [], variables: [], metrics: [],
  extensions: { /* hooks P6 invoqués dans la portée du fournisseur (inScope) */ },
  compositions: {}, migrations: [], checks(state, socle) {}, debug: {},
  setup(socle) => service,
  routes(socle) => [[method, path, handler]],
};
```

- **Coopération inter-applications N3** : orchestrée via les groupes déclarés dans `M_app_groups` / `M_app_group_members`, les appels signés (`M_app_signatures`), les réglages dédiés par application (`M_app_module_params`) et l'isolation stricte bi-jambe (`filtrerModulesJambe2()`).
- **Appels aux moteurs autonomes hors-jambe** : les applications et middlewares sollicitent `2IAM` (`:3430`) et `Financement` (`:3440`) exclusivement via le bus CHUB (`POST /api/chub/demande`) et les adaptateurs `shared/moteurs-autonomes/`.

---

## 4. Extensions & Hooks P6

Toutes les extensions sont invoquées via `m_registry.mjs` dans la portée de leur fournisseur (`inScope`, `m_scope.mjs`). Sur la Jambe 1, les 21+ hooks P6 orchestrent les liens sans dépendance ascendante entre `users`, `administration`, `core`, `budget`, `patrimoine`, `financement`, `calendar` et `mon-projet-de-vie` (ex. `compteDuUser`, `userSummary`, `initialUserBundle`, `provisionProjectEnvelope`, `financementTargets`, `lifeAnchor`, `rootHolders`, `operationGuard`, `calendarDefaults`, `calendarSources`). Sur la Jambe 2, les hooks financiers/budgétaires ne sont pas montés ; les middlewares `ops-*` et `dev-*` coopèrent via les contrats du Pool N2 #1 (`EP_OUT_tool_states`, bus `OPS-EVENT`, `M_app_groups`).

---

## 5. Services, routes et demandes CHUB (564 routes · 564 demandes `CHUB_CATALOGUE`)

Les artefacts de contrat vérifiés en CI (`api/test/contrat/`) recensent :
- **564 routes HTTP** sur **24 modules** (`api/test/contrat/routes-api.json`) : `users` (4), `administration` (49), `object-management` (11), `core` (12), `cycle` (1), `calendar` (6), `navigation` (3), `financement` (16), `budget` (17), `patrimoine` (2), `mon-projet-de-vie` (91), `famille` (72), `financer` (12), `applications` (8), `ops-savoir` (31), `ops-etats-outils` (16), `ops-2iam` (14), `ops-gouvernance` (16), `ops-tickets` (12), `ops-mco` (10), `programme` (63), `exp` (58), `forge` (24), couche HTTP (17).
- **564 demandes CHUB** dans `CHUB_CATALOGUE` (`api/src/produit/chub-catalogue.mjs`, `api/test/contrat/champs-chub.json`, `web/src/app/chub/chub-contrats.gen.ts` : `320` J1 + `230` J2 + `14` 2IAM), incluant :
  - **14/14 demandes `CHUB.2IAM.*`** interceptées en priorité par le dispatcheur vers le **Pivot Autonome 2IAM `:3430`** (`PROJECTION.LIRE`, `SITEMAP.LIRE`, `ECRANS.LIRE`, `COUVERTURE_ISO.LIRE`, `COHERENCE.AUDITER`, `PROTOCOLE.EXECUTER`, `MANUEL.LIRE`, `MANUELS.LISTER`, `CHUBS.LISTER`, `IDS.POOL.LIRE`, `REGISTRE.VALIDER`, `LOGS.LIRE`, `LOGS.DETAIL`, `LOGS.STATS` — aucune demande `CHUB.2IAM.*` ne transite plus par la Jambe 2 en nominal).
  - **6 demandes `CHUB.MOTEUR_FINANCEMENT.*`** routées vers le **Pivot Autonome Financement** du CHUB ciblé (`:3440` pour le CHUB principal `moteur-financement`, ou `financing.servicePort` pour un CHUB supplémentaire `moteur-financement-<id>`, sinon `503 MOTEUR_INACTIF` : `CONTRAT.LIRE`, `SANTE.LIRE`, `ENTREES.ALIMENTER`, `CALCULER`, `RESULTATS.LIRE`, `LEVIER.EXECUTER`).
- **52 contrats d'écriture critiques** figés dans `api/test/contrat/ecritures-api.json`.

---

## 6. Principes d'architecture (P1–P8) & Garde-fous

Les principes d'architecture sont codés dans `m_moteur/api/m_principles.mjs`, contrôlés à l'exécution par `m_shell` et vérifiés statiquement par la chaîne `scripts/controle-*.mjs` :
- **P1 · Sens unique** : aucune dépendance ni référence ascendante ; isolation stricte par `m_scope.mjs`.
- **P2 · Écriture unique** : mutations atomiques via `om.command`, état gelé en profondeur, détection `UNTRACKED_WRITE`.
- **P3 · Façade publique** : imports inter-modules restreints aux façades publiques `api.mjs` (contrôle AST).
- **P4 · Lecture déclarée** : lectures externes contrôlées à l'enregistrement et au runtime (`om.for(mod.id)`).
- **P5 · Données gérées** : gestion partitionnée `m_manager.mjs` découplée de PostgreSQL 17 (`m_sgbd.mjs`).
- **P6 · Middlewares typés** : rôles `metier`, `technique`, `transverse` vérifiés au boot.
- **P7 · Hermétisme des moteurs** : séparation absolue des préfixes et schémas (`M_` ≠ `F_` ≠ `2M_`), zéro vue cross-schéma vers `"Financement"` ou `"2IAM"` (`externalViewDeps = 0`).
- **P8 · Porte unique CHUB & Zéro calcul métier Front** : toute interaction passe par `POST /api/chub/demande` (`controle:chub`, `controle:calculs-js`, `controle:textes`, `controle:procedures`).

---

## 7. Architecture Multi-Moteurs PostgreSQL 17 (5 Schémas socles + 2 par CHUB)

### 7.1 Couche de gestion (`m_moteur/api/m_storage/m_manager.mjs` & `m_sgbd.mjs`)
- Partitionnement par `userId` (`''` pour la partition système), contexte `AsyncLocalStorage`, cache LRU borné (`SOCLE_PARTITION_CACHE`), brouillons CoW (`m_draft.mjs`), rejeux sur `PERSISTENCE_CONFLICT` / deadlock `40P01`, journal `M_journal` et synchronisation temps réel `LISTEN`/`NOTIFY` (`m_changes.mjs`).
- **Consolidations haute volumétrie 1,5 M profils (PR `#358`)** : second pool rapide dédié `#fastPool` (`SOCLE_PG_FAST_POOL`) pour les vérifications d'identité/session, requêtes préparées PG 17 (`name: 'm_…'`), lecture de partition `readPartition` sans 51 `LEFT JOIN M_object_meta`, file `apresLecture` bornée (`MAX_PENDING_LOTS=256`, `MAX_JOURNAL_BUFFER=4096`), triggers `M_versions` scopés au parent sur `M_details` (`M_FUNC_trig_version_parent_{ins,upd,del}`), table d'exclusion de matérialisation **`M_materialization_exclusions`** (`M_PROC_set_materialization` / `M_FUNC_materialization_active`) et `fillfactor = 80` + `autovacuum_vacuum_scale_factor = 0.02` sur `M_versions`/`F_versions`.
- Aucune DDL au runtime : toute installation passe par `base-de-donnees/`.

### 7.2 Les 5 schémas socles PostgreSQL 17 (comptés sur une base neuve, 31 décembre 2026)

| Schéma PG 17 | Moteur / Port | Tables | Vues | Fonctions / Procédures | Triggers | Dépendances externes vues |
| :--- | :--- | ---: | ---: | ---: | ---: | ---: |
| `"public"` | Moteur `M_` #1 (CHUB principal `:3410`) | **129** | 10 | **394** *(271 f. + 123 p.)* | 375 | 0 |
| `"Program"` | Moteur `M_` #2 (Jambe 2 `:3420`) | 99 | 10 | 159 *(106 f. + 53 p.)* | 212 | 83 (vers `"Operations"`) |
| `"Operations"` | Données Exploitation & Forge (Jambe 2 `:3420`) | 37 | 0 | 0 | 147 | 0 |
| `"Financement"` | Pivot Autonome `F_` (Option 3A `:3440`) | 31 | 8 | 45 *(32 f. + 13 p.)* | 45 | **0** (hermétique) |
| `"2IAM"` | Pivot Autonome `2M_` (Option B `:3430`) | 32 | 14 | 40 *(28 f. + 12 p.)* | 52 | **0** (hermétique) |
| **Total socle** *(+ 2 schémas par CHUB supplémentaire)* | **4 upstreams socles + N CHUB** | **328** | **42** | **638** | **831** | — |

- **Noyau `M_` (`M_*`, `REG_*`, `SY_*`)** : 10 organes agnostiques (`M_store`, `M_tables`, `M_columns`, `M_partitions`, `M_journal`, `M_fingerprints`, `M_versions`, **`M_materialization_exclusions`**, `M_states`, `M_transitions`, `M_formulas`, `M_treatments`, `M_procedures`, `M_readings`, `M_interfaces`, `M_snapshots`, `M_app_groups`, `M_app_signatures`, `M_app_module_params`, etc.) et transmission `M_EXT_0_*` / `M_VIEW_*` dans `current_schema()`. Chaque CHUB supplémentaire déclaré dans `chubs[]` reçoit son propre schéma `"chub_<id>"` et sa copie `"Financement_chub_<id>"` via `npm run base:installer:chub` (`base-de-donnees/scripts/chubs.mjs`).
- **Schéma `"Operations"`** : 37 tables normées aux 12 trigrammes **`EP_<TRIG>_*`** (35 tables OM + 2 séquences `EP_FID_seq_n2`, `EP_FID_seq_n3` ; `94` identifiants live dans `EP_FID_ids`, **0 table `EXP_*`**).
- **Schéma `"Financement"` (`f_moteur/`, 67 fichiers)** : 31 tables `F_*`, 8 vues (`F_EXT_0_*`, `F_VIEW_integrity` = 0 anomalie), 32 fonctions, 13 procédures ; alimenté en Option 3A par les boîtes d'entrée de `"public"` (`PROC_FN_sync_*`, `FUNC_FN_trig_sync_*`), entièrement détaché de la Jambe 2 (`npm run base:detacher-financement-jambe2`).
- **Schéma `"2IAM"` (`2m_moteur/`, 73 fichiers)** : 32 tables `2M_*` (dont `2M_journal_stats`, compteurs du journal) (**retrait définitif de la Bassine / `2M_modes_stockes`**), 14 vues (`2M_EXT_0_*` à `2M_EXT_6_audit_coherence`, `2M_VIEW_integrite` = 0 anomalie), 28 fonctions, 12 procédures ; héberge en live 2 projets (`forecast-bpm` 115 séq., `forecast-forge` 94 séq. = **209 séquences**, 23 écrans, 124 sections 3D).

### 7.3 Installation & Bases d'essai (`base-de-donnees/`)
- **Installateurs dédiés** : `m_moteur/base-de-donnees/m_installer.mjs` (`npm run base:installer`), `base-de-donnees/scripts/chubs.mjs` (`npm run base:installer:chub` — idempotent pour chaque CHUB supplémentaire et sa copie `Financement_<schema>`), `base-de-donnees/installation/programme-exploitation.mjs` (`npm run base:installer:jambe2`), `base-de-donnees/installation/financement.mjs` (`npm run base:installer:financement`, `npm run base:detacher-financement-jambe2`), `base-de-donnees/installation/moteur-2iam.mjs` (`npm run base:installer:2iam`). `npm run base:mettre-a-jour` recharge à la fois le schéma principal et tous les CHUB partageant la même base (ou `--url` pour un CHUB sur base dédiée).
- **Bases d'essai jetables** : `m_moteur/base-de-donnees/m_test_database.mjs` ouvre un schéma jetable `essai_<hasard>` dans `SOCLE_PG_URL_ESSAIS` et refuse toujours la base du site.

---

## 8. Couche HTTP, Dispatcheur Multi-CHUB, SSE & Déploiement

- **Serveurs HTTP/CHUB** :
  - `m_moteur/api/m_services/m_http.mjs` + `m_moteur/api/m_services/m_chub_bus.mjs` — bus CHUB `POST /api/chub/demande`, SSE `GET /api/chub/flux`, authentification HMAC-SHA256 + `scrypt` + TOTP (`m_auth.mjs`, `m_totp.mjs`), throttling `M_limits`, métriques Prometheus (`m_prometheus.mjs`), logs JSON (`m_journal_log.mjs`).
  - `scripts/serveur-chub.mjs` + `scripts/chub-modules.mjs` — lanceur générique d'un CHUB quelconque (`--chub=<id> --replica=<n>`) avec son lot d'applications `N3`, son schéma `M_`, sa copie `Financement_<schema>` et son répondeur d'identités signé `GET /internal/identity/v1/<userId>`.
  - `shared/moteurs-autonomes/pivot-serveur-http.mjs` — serveur HTTP CHUB canonique des moteurs autonomes (`:3430` 2IAM, `:3440` Financement principal et `financing.servicePort` des CHUB supplémentaires).
- **Aiguillage & Orchestration** :
  - `scripts/dispatcheur-bi-chub.mjs` (`:3400`) : résout d'abord le CHUB ciblé (`/api/c/<id>/…`, `x-rjs-chub`, cookie `rjs_chub`, ou CHUB principal) et isole les cookies de session par CHUB (`rjs_session` pour le principal, `rjs_session_<id>` pour chaque CHUB supplémentaire) ; route en priorité vers les moteurs autonomes (`:3430` pour les 13 `CHUB.2IAM.*`, ou le service Financement du CHUB ciblé pour `CHUB.MOTEUR_FINANCEMENT.*`), puis vers la Jambe 2 (`:3420`, en-tête `x-rjs-jambe` ou préfixes `CHUB.{OPS,PRG,EXP,MNT,MCO,SUP,DEV}.*` / `/api/{programme,exp,ops,forge}`), et sinon vers les réplicas sticky (FNV-1a sur le cookie de session) du CHUB ciblé. Expose `/api/c/<id>/enter`, `/api/topologie` et `/healthz` consolidé (incluant `chubs.<id>` et `replicas[]`).
  - `scripts/site-server.mjs` (`:4300`) : serveur de production SPA + CSP à nonce + compression br/gzip + proxy Multi-CHUB intégré.
  - `scripts/start.mjs` (`npm start`) : démarre l'ensemble de la topologie déclarative (CHUB principal, tous les CHUB supplémentaires et leurs réplicas en processus indépendants, leurs services Financement, Jambe 2 `:3420`, 2IAM `:3430`, façade `:3400` / `:4300`).
  - **Annuaire signé d'identités (Jambe 2 indépendante)** : `scripts/serveur-jambe2.mjs` s'appuie sur `shared/exploitation/identity-directory.mjs` (coalescing anti-concurrence sur premier accès, projection zéro secret, `<chubId>:<email>`, `keepRoles`, tolérance à l'arrêt d'un ou de tous les CHUB) et propage le contexte HTTP 2IAM anti-boucle (`x-rjs-2iam-hop`).

---

## 9. Organisation du site Angular 22 (`web/src/app/`)

Angular 22 (100 % standalone, zoneless natif, signaux, TypeScript strict, Vitest). Porte d'entrée neutre unique : `/forecast` (`web/src/app/chub/forecast-host.page.ts`).

| Dossier (`web/src/app/…`) | Portée | Rôle |
| :--- | :--- | :--- |
| `chub/` | Transverse | Porte `/forecast`, `ChubClient`, contrats générés `chub-contrats.gen.ts` (563 demandes), file hors-ligne, gardes |
| `suite-cadre/` | Transverse (Cadre 1) | Habitacle réutilisable MPV & 2IAM (18 fichiers : `SuiteShellComponent`, `rjs-2iam.directive.ts`, `suite-gantt-view`, `suite-command-palette`, `suite-ops-report-button`, `suite-uptime-bar`, `suite-drawer`, etc.) |
| `platform/` | Socle Front | `grand-noyau.ts` (172 exports), `cadre.ts` (12 exports), `applications.ts`, `sections.ts`, `target.ts` |
| `core/`, `presentation/`, `reglages/`, `plan/`, `home/`, `sections/` | Socle Front | `SiteBootstrapService`, `AuthSession`, `DataChanges`, RJSF Texte Management, thèmes, 18 pages Réglages, 5 espaces autonomes |
| `mon-projet-de-vie/`, `famille/`, `financement/` | Jambe 1 (Démo) | Applications N3 Jambe 1 (actives en mode `demo`, exclues en livraison `nue`, protégées en écriture par Gel J1 optionnel) |
| `programme/` | Jambe 2 (N3) | Pilotage Programme, Gouvernance, Gantt, Risques, Décisions, Portail 3 Familles (`/programme/*`) |
| `exp/` | Jambe 2 (N3) | Suite Exploitation (9 outils, 8 vues : `/exploitation/{installation,mco,incidents,supervision,disponibilite,performances,catalogue-n3}`) |
| `forge/` | Jambe 2 (N3) | Atelier souverain Forge Forecast (5 écrans : `/forge`, `/forge/creer`, `/forge/manuel`, `/forge/chub`, `/forge/journal-2iam` ; marquage Anneau 1 `FORGE_SEQ` 1..94) |

---

## 10. Gouvernance automatisée, tests et CI (`.github/workflows/ci.yml`)

- **Contrôles topologie, Multi-CHUB & moteurs autonomes** : `npm run topologie:verifier` (`-- --json`), **`npm run controle:multi-chub`** (6 suites Multi-CHUB + cohérence `chubStacks`), `npm run controle:moteur2iam` (`scripts/controle-moteur-2iam.mjs`), `npm run base:verifier:jambe2`.
- **Garde-fou Gel Jambe 1 (optionnel / rescellable)** : `npm run controle:gel-jambe1` (`scripts/controle-gel-jambe1.mjs --verifier`) contrôle l'intégrité SHA-256 des **1 384 fichiers** scellés dans `scripts/gel-jambe1.manifest.json`.
- **Chaîne `npm run check`** : `api:check`, `contrat` (184 exports, 564 routes, 52 écritures, 564 CHUB), `bible:chiffres`, `vocabulaire`, `controle:moteur`, `controle:chub`, `controle:multi-chub`, `controle:acces`, `controle:etats`, `controle:procedures`, `controle:calculs`, `controle:calculs-js`, `controle:textes`, `controle:mpv`, `controle:gel-jambe1`, `styles:audit` et `npm test`.
- **Documentation officielle & cartographie** : `npm run docs:officielle:verifier` (4 manuels fondateurs scellés SHA-256 v1.1), `npm run docs:officielle:cartographie` (`00_CARTOGRAPHIE-DOCUMENTATION-OFFICIELLE.xlsx`).
- **Livraison & benchmarks DSI** : `npm run livrer:certifier`, `npm run chub:bench`, `npm run bench:volumetrie`, `npm run charge`, `npm run sbom:generer`.

---

## 11. Pyramide documentaire & documents complémentaires

### Documentation Officielle (`docs/Documentation_Officielle/` — 53 PDF)
- **Document Chapeau (Niveau 0)** : [`RJSF-DA-00`](Documentation_Officielle/02_Architecture/RJSF-DA-00_Plateforme-Forecast-Globale_Vision-et-Architecture-Ensemble.pdf) — Vision & Architecture d'Ensemble V2.0.
- **4 Manuels Fondateurs scellés SHA-256 v1.1** :
  - [`RJSF-MR-01`](Documentation_Officielle/02_Architecture/1_Socle_et_Moteurs/RJSF-MR-01_Moteur-du-site_Manuel-de-reference.pdf) — Moteur du site `M_`.
  - [`RJSF-MR-02`](Documentation_Officielle/02_Architecture/1_Socle_et_Moteurs/RJSF-MR-02_Moteur-de-Financement_Manuel-de-reference.pdf) — Moteur de Financement `F_`.
  - [`RJSF-MD-01`](Documentation_Officielle/02_Architecture/1_Socle_et_Moteurs/RJSF-MD-01_Developpement-et-parametrage_Guide-pratique.pdf) — Guide Pratique Développement & Paramétrage.
  - [`RJSF-DA-01`](Documentation_Officielle/02_Architecture/2_Plateforme_Forecast/RJSF-DA-01_Plateforme-Forecast_Dossier-architecture.pdf) — Plateforme Forecast (Jambe 1).
- **Architecture Exploitation & Bi-CHUB (Jambe 2)** : [`RJSF-DA-02`](Documentation_Officielle/02_Architecture/3_Plateforme_Forecast_Exploitation/RJSF-DA-02_Plateforme-Forecast-Exploitation_Dossier-architecture.pdf), [`RJSF-DE-01`](Documentation_Officielle/02_Architecture/3_Plateforme_Forecast_Exploitation/RJSF-DE-01_Plateforme-Forecast_Dossier-architecture.pdf), [`RJSF-DE-02`](Documentation_Officielle/02_Architecture/3_Plateforme_Forecast_Exploitation/RJSF-DE-02_Jambe-2-Autonome_Architecture-et-Raccrochage.pdf), [`RJSF-DE-03`](Documentation_Officielle/02_Architecture/3_Plateforme_Forecast_Exploitation/RJSF-DE-03_Echanges-Pilotage-et-Middlewares-N2-Familles_Specification.pdf).
- **Cartographie technique exhaustive (`PF-*`)** : [`00_INDEX_ARCHITECTURE_PLATEFORME_FORECAST.md`](Documentation_Officielle/98_Travail/Plateforme_Forecast/00_INDEX_ARCHITECTURE_PLATEFORME_FORECAST.md).

### Documents techniques du dépôt
- [`socle/MULTI-CHUB.md`](socle/MULTI-CHUB.md) — piles CHUB parallèles, sessions isolées, copie Financement par CHUB et annuaire signé de la Jambe 2.
- [`socle/MOTEUR-M-EXT.md`](socle/MOTEUR-M-EXT.md) & [`socle/MANUEL-TECHNIQUE-MOTEUR.md`](socle/MANUEL-TECHNIQUE-MOTEUR.md) — moteur unifié `M_` et transmission `M_EXT_`.
- [`socle/Tome0-DOCUMENTATION-CHUB.md`](socle/Tome0-DOCUMENTATION-CHUB.md) à [`socle/Tome11-DOCUMENTATION-MOTEUR-FINANCEMENT.md`](socle/Tome11-DOCUMENTATION-MOTEUR-FINANCEMENT.md) — Bible `CHUB` et Moteur Financement.
- [`PROCEDURES.md`](PROCEDURES.md), [`FORECAST-SQL.md`](FORECAST-SQL.md), [`FORECAST-CHAMPS.csv`](FORECAST-CHAMPS.csv) — procédures SQL et dictionnaire du schéma.
- [`DEPLOIEMENT.md`](DEPLOIEMENT.md), [`REGISTRE-DECISIONS-ARCHITECTURE.md`](REGISTRE-DECISIONS-ARCHITECTURE.md), [`base-de-donnees/README.md`](../base-de-donnees/README.md), [`CHANGELOG.md`](../CHANGELOG.md).
