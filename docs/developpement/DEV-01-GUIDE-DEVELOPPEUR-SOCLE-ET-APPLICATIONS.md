# `DEV-01` — Guide du Développeur (Socle, Moteurs `M_`/`F_`, `CHUB` & Applications)

| Champ | Valeur |
| --- | --- |
| **Famille** | Développement (`docs/developpement/`) |
| **Public cible** | Développeurs back-office, front Angular, SQL et agents IA |
| **Strates couvertes** | `S1` (SQL `M_`/`F_`) · `S2` (`m_shell`/`f_shell`) · `S3` (`N0`–`N3`) · `S4` (`CHUB`) · `S5` (Zone Tampon) · `S6` (Interfaces) |
| **Statut** | **Officiel V2.0** — Référence prescriptive alignée sur la Bible `0..11` et la topologie Bi-Jambe |
| **Documents liés** | [Plusieurs CHUB (`MULTI-CHUB.md`)](../socle/MULTI-CHUB.md) · [Tome 10](../socle/Tome10-DOCUMENTATION-CHUB-MOTEUR-ET-ARCHITECTURE-FORECAST-GPT.md) · [Tome 5](../socle/Tome5-DOCUMENTATION-CHUB-MOTEUR-ET-SECTIONS.md) · [Tome 11](../socle/Tome11-DOCUMENTATION-MOTEUR-FINANCEMENT.md) · [Tome 7](../socle/Tome7-DOCUMENTATION-CHUB-FABRIQUE-FONCTIONNELLE.md) · [Tome 0](../socle/Tome0-DOCUMENTATION-CHUB.md) |

---

## 1. Démarrer de zéro au premier commit vert

### 1.1 Prérequis et règle d'isolation des dossiers
- **Outils requis** : Node.js `>= 22.22`, PostgreSQL `17` (local `17.x`, ou `>= 16` minimum), Git, et Playwright Chromium (`npx playwright-core install chromium`) pour les scénarios E2E.
- **Règle d'or absolue** : **ne jamais lancer tests, jeux d'essai ou certification sur la base réelle du site** (`rjs_forecast`, pointée par `api/data/site.env`). Travailler dans un worktree dédié (`RJS_Forecast_Travail/`) ou avec `SOCLE_PG_URL_ESSAIS` pointant vers une base jetable dédiée (`socle_test`) où chaque test crée puis détruit son propre schéma `essai_<uuid>`.

> **Architecture V2.0 Multi-CHUB & Jambe 2 indépendante (standard [`MULTI-CHUB.md`](../socle/MULTI-CHUB.md), vérifié par `npm run controle:multi-chub`)** : la plateforme complète tourne en mode `bi-jambe` (`api/data/plateforme-topologie.json`, vue commune `shared/exploitation/chub-stacks.mjs`) derrière une façade unique, avec autant de CHUB parallèles que souhaité (`chubs[]`) :
> - `:4300` : site Angular / `site-server.mjs` (embarque `createMultiChubRouter`) ;
> - `:3400` : dispatcheur Multi-CHUB (`scripts/dispatcheur-bi-chub.mjs` — `createMultiChubRouter` / `demarrerDispatcheurMultiChub`, portes `/api/c/<id>/enter`, cookies de session isolés `rjs_session_<id>`, secrets HKDF/`sessionSecretEnv`, réplicas sticky FNV-1a isolés par CHUB, SSE `{ jambe, chub, chubId }`) ;
> - `:3410` *(+ réplicas)* : **CHUB principal** (`serveur-jambe1.mjs`, schéma `public`, **gelé** sous garde `npm run controle:gel-jambe1`, redémarrage isolé 5 s via `scripts/chub-processes.mjs`) ;
> - `<port>` *(0 à N CHUB dans `chubs[]`)* : **CHUB supplémentaires** (`scripts/serveur-chub.mjs`, lots N3 filtrés par `scripts/chub-applications.mjs` + `scripts/chub-modules.mjs`, schéma `chub_<id>` + copie propre `Financement_chub_<id>` installés par `npm run base:installer:chub`) ;
> - `:3420` : **Jambe 2 Exploitation** (`serveur-jambe2.mjs`, schémas `"Program"` + `"Operations"`, 14 middlewares N2 `ops-*`/`dev-*` + 3 apps N3 `programme`/`exp`/`forge`), **indépendante de tout CHUB** via l'annuaire signé `shared/exploitation/identity-directory.mjs` (origine `200`/`404` et refus des collisions `userId` sur J2) ;
> - `:3430` : **Moteur Autonome 2IAM** (`2m_moteur/`, `2M_*`, schéma `"2IAM"`, `serveur-2iam.mjs`, 14/14 demandes `CHUB.2IAM.*`, nativement multi-CHUB) ;
> - `:3440` *(+ `financing.servicePort` optionnel par CHUB)* : **Moteur Autonome de Financement** (`f_moteur/`, `F_*`, schéma `"Financement"` ou `"Financement_<schema>"`, `moteur-financement[-<id>]`, `serveur-financement.mjs`, détaché de la Jambe 2 en Option 3A, `503` si non exposé).

```bash
# 1. Installer les dépendances (racine + site Angular)
npm ci && npm ci --prefix web

# 2. Démarrer une base PostgreSQL 17 jetable (ou utiliser votre instance locale socle_test)
docker compose -f docker-compose.test.yml up -d --wait
export SOCLE_PG_URL_ESSAIS=postgres://rjs:rjs@localhost:5544/socle_test

# 3. Lancer l'environnement de développement local (mono-jambe :3410 + :4300, ou Bi-Jambe 6 ports)
npm start
# ou topologie V2.0 complète :
npm run start:bi-jambe
npm run topologie:verifier

# 4. Vérifier que votre poste est au vert avant toute modification
npm run api:check && npm run lint && npm run contrat && npm run controle:gel-jambe1 && npm run controle:multi-chub
```

### 1.2 Ordre de lecture conseillé (30 minutes)
1. **[Tome 10 — Synthèse Moteur & CHUB](../socle/Tome10-DOCUMENTATION-CHUB-MOTEUR-ET-ARCHITECTURE-FORECAST-GPT.md)** : vue d'ensemble de bout en bout.
2. **[Tome 5 — Moteur `M_` & Sections](../socle/Tome5-DOCUMENTATION-CHUB-MOTEUR-ET-SECTIONS.md)** et **[Tome 11 — Moteur de Financement `F_`](../socle/Tome11-DOCUMENTATION-MOTEUR-FINANCEMENT.md)** : frontières exactes entre moteurs autonomes et couches métier.
3. **[Tome 7 — Fabrique fonctionnelle](../socle/Tome7-DOCUMENTATION-CHUB-FABRIQUE-FONCTIONNELLE.md)** : rail canonique en 7 étages et les 12 anti-patrons interdits.
4. **[Tome 0 — Catalogue CHUB](../socle/Tome0-DOCUMENTATION-CHUB.md)** et **[Champs des demandes](../socle/CHAMPS-DES-DEMANDES.md)** : contrats exacts d'entrée/sortie.

---

## 2. Architecture en 6 strates et frontières inviolables

```mermaid
flowchart TB
  S6["S6 · Interfaces Angular (Présentation pure)\nJ1 : mon-projet-de-vie/ · famille/ · financement/\nJ2 : programme/ · exp/ · forge/ · suite-cadre/"]
  S5["S5 · Coquille neutre (/forecast) & Zone Tampon\nplatform/tampon/ (creerRelaisEcran, champsVisibles)"]
  S4["S4 · Goulet Multi-CHUB V2.0 (protocole 1.0.0 · :3400 / :4300)\nPOST /api/chub/demande · GET /api/chub/flux · POST /api/chub/telecharger · /api/c/<id>/enter"]
  S3["S3 · Modules Métier N0 → N3 (piles CHUB parallèles + Jambe 2 indépendante)\nCHUB principal (:3410) · CHUBs <id> (serveur-chub.mjs) · Jambe 2 (:3420 via annuaire signé)"]
  S2["S2 · Enveloppes Moteur N-1\nm_moteur/api/ (m_*) · f_moteur/ (:3440 / par CHUB · f_*) · 2m_moteur/ (:3430 · 2m_*)"]
  S1["S1 · Cœur SQL PostgreSQL 17 (5 schémas socles + 2 par CHUB)\npublic / chub_<id> (M_*) · Program & Operations (PRG_*/EP_*) · Financement[_<schema>] (F_*) · 2IAM (2M_*)"]

  S6 -->|"Props & événements (Frontière #1)"| S5
  S5 -->|"ChubClient uniquement (Porte #2)"| S4
  S4 -->|"CHUB_CATALOGUE (564 + moteurs autonomes)"| S3
  S3 -->|"Pistons M_EXT_* / F_EXT_* / 2M_EXT_*"| S2
  S2 -->|"2 RTT max (M_PROC_open_batches)"| S1
```

### 2.1 Règles du Cœur SQL et des trois Moteurs (`M_`, `F_` et `2M_`)
- **Préfixes réservés exclusifs (`controle:moteur` et `controle:moteur2iam` bloquants en CI)** :
  - Tout objet SQL du moteur général commence par `M_` (`M_EXT_` pour la transmission, `M_EXT_{0,1,2}_` pour les pistons SQL, `M_EXT_{C,G,H,T,L}_` pour les extensions JS) ; en JavaScript, tout identifiant moteur (hors noms de classes) commence par `m_`.
  - Tout objet SQL du **Moteur de Financement autonome** (`f_moteur/`, `:3440`) commence par `F_` (`F_EXT_`, `F_EXT_{0-9}_`, `F_EXT_{A-Z}_`) et en JS par `f_`.
  - Tout objet SQL du **Moteur Autonome 2IAM** (`2m_moteur/`, `:3430`, schéma `"2IAM"`) commence par `2M_` (`2M_EXT_*`) et est vérifié par `npm run controle:moteur2iam`.
  - **Interdiction absolue** de nommer une table, colonne, fonction ou variable personnalisée en `M_`/`m_`, `F_`/`f_` ou `2M_` en dehors de son moteur respectif.
- **Zéro DDL au démarrage** : toute création ou modification de table, colonne, contrainte `CHECK`, clé étrangère ou procédure vit dans `base-de-donnees/` (et `f_moteur/base-de-donnees/`). L'API vérifie la version d'installation au boot (`BASE_NON_INSTALLEE` sinon) et n'exécute jamais de `CREATE`/`ALTER`.
- **Zéro calcul métier en JavaScript (`controle:calculs-js` verrouillé à `0 / 0`)** : toute règle arithmétique, agrégation, plafond, ventilation, valorisation d'actif ou projection s'exécute en PostgreSQL via les procédures `PROC_*` et le pré-compilateur `@formule(...)`. Les modules JS consomment exclusivement les lectures nommées (`socle.lecture(state, '<nom>')`) ; les fonctions utilitaires purement techniques ou de tri sans état sont déclarées en fonctions pures top-level.
- **Mise à jour du dictionnaire** : après toute évolution de table ou de colonne SQL, exécuter `npm run base:champs -- --ecrire` puis vérifier `npm run base:champs -- --verifier`.

---

## 3. Développer sur les couches `N0` → `N3` (Modules & Applications)

### 3.1 Les 6 principes d'isolation (`P1`–`P6`)
| Principe | Règle contraignante | Vérification automatisée |
| --- | --- | --- |
| **P1 · Sens unique** | Un module n'appelle que les modules explicitement listés dans son `dependsOn` et jamais un niveau supérieur (`N0 < N1 < N2 < N3`). | Garde runtime `LAYER_VIOLATION` + `api/test/application-isolation.test.mjs` |
| **P2 · Propriété des écritures** | Seul le module propriétaire d'une nature d'objet écrit dans ses collections via `om.create` / `om.update` / `om.M_EXT_L_mutate`. | Garde runtime Object Management + tests d'isolation |
| **P3 · Façade unique** | Aucun module n'importe un fichier interne d'un autre module ; seul `<module>/api.mjs` est public. | `npm run api:check` + tests d'architecture |
| **P4 · États pilotés** | Aucun littéral d'état écrit en dur dans `api/src/modules/` : utiliser `ETATS.*` et `PREDICATS_ETATS.*` (`shared/produit/etats.mjs`). | `npm run controle:etats -- --verifier` (plafond `0`) |
| **P5 · Accès standardisés** | Aucun parcours brut de l'état en mémoire : utiliser `om.owned`, `om.by`, `objectsWith`, `objectById` ou `socle.lecture`. | `npm run controle:acces -- --verifier` (plafond `0`) |
| **P6 · Rôle explicite** | Chaque module déclare son niveau (`0..3`), son rôle (`transverse`, `noyau`, `technique`, `metier`, `applicatif`) et ses paramètres administrables. | `npm run controle:pilotage -- --verifier` |

### 3.2 Écritures atomiques, idempotence et concurrence optimiste
- Toute mutation passe par `om.command(nom, ctx, input, (tx) => …, { creation })` ou `om.M_EXT_L_mutate(...)`.
- **Créations (`creation: true`)** : exigent une clé d'idempotence `requestKey` stockée dans **`SY_creation_requests`** (côté moteur `M_` ; `F_receipts` côté moteur `F_` et `2M_recus` côté moteur `2IAM`), garantissant qu'un rejeu réseau rend exactement le même objet (`replayed: true`) sans doublon.
- **Modifications / suppressions** : exigent `expectedRevision` (`om.checkRevision`), retournant `409 STALE_VERSION` en cas d'écriture concurrente.
- **Modularité `N2 ↔ N3`** : un module `N2` ne nomme **jamais** une application `N3` dans son code. Il lit ses réglages modulables via `socle.configService(state)['<cle>']` (résolus automatiquement à partir de la signature de l'application appelante dans **`M_app_module_params`**). Un module `N3` déclare sa signature et ses valeurs par défaut dans son fichier `services.mjs` et peut lire ses propres paramètres via `socle.profilApplication(state)`.
- **Appels entre applications `N3`** : une application `N3` n'appelle une autre application `N3` que si toutes deux appartiennent à un même groupe actif déclaré dans `M_app_groups` (voir [Applications et services](../socle/APPLICATIONS-ET-SERVICES.md)).

### 3.3 Ajouter une nouvelle application `N3` ou une application autonome (`AA_`)
- **Nouvelle application `N3` du socle** : créer le dossier `api/src/modules/<app>/` (avec `index.mjs`, `services.mjs`, `routes.mjs`, `demandes.mjs`) et poser sa **fiche déclarative unique** `shared/applications/<app>.json` (incluant `categorie` et `moteur: "principal" | "exploitation"`). L'assistant CLI `npm run app:creer` ou l'atelier `/forge` génèrent ce squelette ; `m_moteur/shared/m_registrations.mjs` alimente automatiquement `SOCLE_MODULES` / `MOTEURS_SECONDAIRES_MODULES`, `CHUB_CATALOGUE`, `CHUB_INTERFACES` et `M_interfaces` sans édition manuelle dispersée. Voir [docs/APPLICATIONS.md](../APPLICATIONS.md) et [Tome 8](../socle/Tome8-DOCUMENTATION-CHUB-APPLICATIONS-ET-EVOLUTIONS.md).
- **Application autonome hors-socle (`AA_`)** : logée dans `web/src/app/sections/<section>/`, tables préfixées `AA_<PREFIXE>_*` déclarées dans `donnees.json`, accès au socle exclusivement via `CHUB.AA.*` et `platform/grand-noyau.ts`. Soumise à une PR dédiée en **mode application** (`node scripts/mode-pr.mjs`).

---

## 4. Déclarer et consommer une demande `CHUB` (`S4`)

Toute communication entre le navigateur et le serveur traverse l'un des **3 transports uniques** (`POST /api/chub/demande`, `GET /api/chub/flux`, `POST /api/chub/telecharger`). Les routes HTTP directes sont fermées (`404 horsChub: true`).

1. **Déclarer la route du module** dans `api/src/modules/<module>/routes.mjs`.
2. **Inscrire la demande dans `CHUB_CATALOGUE`** : dans `api/src/modules/<app>/demandes.mjs` pour une application N3 déclarée par fiche JSON, ou dans **`api/src/produit/chub-catalogue.mjs`** pour une demande socle/transverse, avec son code canonique (`CHUB.<DOMAINE>.<SUJET>.<VERBE>`), son acteur, son effet (`lecture` | `apercu` | `mutation`), son transport et sa cible.
3. **Régénérer les contrats TypeScript** :
   ```bash
   npm run chub:contrats
   npm run controle:chub -- --verifier
   ```
4. **Exposer la méthode côté client** dans `web/src/app/platform/connexion/` en utilisant exclusivement `ChubClient` (`lireDonnees`, `apercevoirDonnees`, `executerDonnees`, `telecharger`).
5. **Mettre à jour la photo de contrat** (PR en mode socle uniquement) : `npm run contrat -- --maj`.

---

## 5. Développer un écran Angular (`S5`–`S6`)

### 5.1 Frontière #1 : Présentation pure vs Zone Tampon
- **Zone Tampon (`S5` · `*.relais.ts` / `*.controller.ts`)** : appelle `BpmApi` / `ChubClient`, passe toutes les lectures réactives par `creerRelaisEcran` ou `creerLectureTampon` (`platform/tampon/relais-ecran.ts` — `0` appel `bpmLoader` brut autorisé dans les interfaces actives, verrouillé par `api/test/application-isolation.test.mjs`), conserve les identités internes et révisions, traduit les erreurs (`traduireErreurTampon`) et projette uniquement les champs visibles (`champsVisibles(...)`) vers le composant.
- **Présentation pure (`S6` · `*.page.ts`, `*.html`, sous-composants)** : `ChangeDetectionStrategy.OnPush`, **n'importe jamais `BpmApi` ni `HttpClient`**, reçoit des `input()` / signaux projetés et émet des `output()` métier.

### 5.2 Garde-fous front obligatoires (plafond `0`)
| Règle | Pratique attendue | Commande |
| --- | --- | --- |
| **Textes (`RJSF TM`)** | 0 texte visible en dur dans les gabarits ou contrôleurs : déclarer chaque clé dans `api/src/produit/textes/contenus/standard/textes-du-site.json`, lancer `npm run textes:site`, consommer avec `\| texte` ou `texteDuSite(...)`. | `npm run controle:textes -- --verifier` |
| **Vocabulaire** | Respecter les 16 verbes officiels (`Ouvrir`, `Saisir`, `Régler`, `Créer`, `Modifier`, `Fixer`, `Attribuer`, `Répartir`, `Accorder`, `Refuser`…) ; 0 mot refusé ni verbe écarté. | `npm run vocabulaire -- --verifier` |
| **Chiffres & Formats** | 0 calcul arithmétique dans les templates, 0 `€` ou `%` écrits à la main : utiliser `\| cents`, `\| signedCents`, `\| pct`, `\| shortDate` et `\| chiffre`. Tout nouveau champ affiché est déclaré dans `api/src/produit/champs.mjs` + `npm run controle:noms -- --ecrire`. | `npm run controle:calculs -- --verifier` · `npm run controle:formats -- --verifier` · `npm run controle:noms -- --verifier` |
| **Couleurs & Styles** | 0 couleur hex/rgb/hsl en dur : utiliser exclusivement les jetons CSS (`var(--line)`, `var(--muted)`, `var(--status-success)`, `var(--status-danger)`…). 0 classe CSS morte. | `npm run controle:couleurs -- --verifier` · `npm run styles:audit` |
| **Listes & Seuils** | 0 table de libellés ni borne métier (`min`/`max`) codée en dur en JS/TS ; laisser la validation des bornes au serveur et lire les listes système. | `npm run controle:listes -- --verifier` · `npm run controle:seuils -- --verifier` |
| **Hygiène MPV** | Dans `web/src/app/mon-projet-de-vie/`, chaque fichier, membre exporté et classe CSS doit être employé et chaque fichier doit rester `≤ 400` lignes. | `npm run controle:mpv -- --verifier` |

---

## 6. Stratégie de tests, sharding CI et checklist de PR

### 6.1 Exécuter les tests en local (miroir exact de la CI)
```bash
export SOCLE_PG_URL_ESSAIS=postgres://rjsdesign@localhost:5432/socle_test

# Tests API ciblés (utiliser --test-concurrency=2 sur PostgreSQL local)
node --test --test-concurrency=2 api/test/<ma-suite>.test.mjs

# Tests API par lot (identique à la CI shardée en 3 lots + fusion LCOV)
SOCLE_TEST_CONCURRENCY=2 node scripts/api-coverage-threshold.mjs --shard 1/3 --lcov /tmp/s1.lcov
SOCLE_TEST_CONCURRENCY=2 node scripts/api-coverage-threshold.mjs --shard 2/3 --lcov /tmp/s2.lcov
SOCLE_TEST_CONCURRENCY=2 node scripts/api-coverage-threshold.mjs --shard 3/3 --lcov /tmp/s3.lcov
node scripts/api-coverage-threshold.mjs --fusion /tmp/s1.lcov /tmp/s2.lcov /tmp/s3.lcov

# Site Angular : lint, Vitest + couverture (84/80/75/72 %), build + manifeste
npm run lint && npm run test:web && npm run build

# Jeux d'essai + E2E Chromium (manifeste autonome — complet ou par lot identique à la CI shardée en 2 lots)
npm run seeds:check
SOCLE_USE_MANIFEST=1 npm run e2e:auth
SOCLE_USE_MANIFEST=1 node scripts/e2e-ci.mjs --lot 1/2
SOCLE_USE_MANIFEST=1 node scripts/e2e-ci.mjs --lot 2/2

# Bancs de charge multi-serveurs (standard CI 10 profils, ou haute charge 100 profils / 10 000 opérations)
npm run charge -- --verifier
npm run charge:haute -- --verifier
```

### 6.2 Checklist avant ouverture de PR (`Pass 1` vert exigé)
1. **Mode de PR tranché** : `node scripts/mode-pr.mjs --base origin/main` affiche soit `Mode socle` soit `Mode application` (jamais un mélange).
2. **Contrôles statiques complets à zéro anomalie** : `api:check`, `contrat`, `bible:chiffres -- --verifier`, `vocabulaire`, tous les `controle:*` (incluant **`controle:gel-jambe1`** qui verrouille le gel de la Jambe 1 et **`controle:moteur2iam`** pour `2m_moteur/`), `styles:audit`, `styles:extract -- --check`, `base:champs -- --verifier`, `lint`.
3. **Couverture et build** : `test:web` au-dessus des 4 planchers, `npm run build` vert, suites API impactées vertes.
4. **Documentation & Changelog** : mise à jour de `CHANGELOG.md`, `npm run bible:chiffres -- --maj` si un compteur a changé, et actualisation du tome propriétaire en cas de changement d'architecture ou de contrat.
