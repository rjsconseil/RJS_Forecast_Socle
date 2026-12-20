# RJS Forecast — socle, cœur PostgreSQL et interfaces

Plateforme financière et de pilotage de projets bâtie sur **PostgreSQL 16** (seul moteur en local comme en production multi-instances), une **API Node 22** en quatre niveaux (**N0 socle**, **N1 noyau**, **N2 middlewares**, **N3 applicatif**), des contrats neutres partagés (`shared/`), et un **site Angular 22** zoneless (interface active **Mon projet de vie**, archive **BPM-Astra**, **Réglages**, **Calendrier**).

- Architecture de référence : [`docs/ARCHITECTURE.md`](docs/ARCHITECTURE.md)
- Étude complète (de la base aux présentations, mesures et protocole de livraison) : [`docs/ETUDE-ARCHITECTURE-COMPLETE-BASE-A-PRESENTATION.md`](docs/ETUDE-ARCHITECTURE-COMPLETE-BASE-A-PRESENTATION.md)
- Mise en ligne et exploitation : [`docs/DEPLOIEMENT.md`](docs/DEPLOIEMENT.md)
- Installation et cycle de vie de la base : [`base-de-donnees/README.md`](base-de-donnees/README.md) · [`docs/FORECAST-SQL.md`](docs/FORECAST-SQL.md) · [`docs/PROCEDURES.md`](docs/PROCEDURES.md)

---

## Démarrer, installer et certifier

> **Règle d’or** : ne jamais lancer tests, jeux d’essai ou E2E depuis le dossier du site réel (celui qui contient `api/data/site.env`). Les contrôles tournent dans un worktree de travail sur des schémas PostgreSQL jetables (`SOCLE_PG_URL_ESSAIS`).

```bash
# Dépendances (Node >= 22.22, PostgreSQL >= 16)
npm install && npm install --prefix web

# Base de données (installation à part — le site ne fait aucune DDL)
npm run base:installer              # installe une base vide (schéma, 94 garanties, 242 objets SQL)
npm run base:verifier               # vérifie version, tables, colonnes, garanties, liens, cache
npm run base:mettre-a-jour          # site arrêté : sauvegarde, base neuve, rechargement vérifié, échange
npm run base:preparer               # préchauffe à chaud les 4 lots (CL, FN, MB, MP)
npm run base:nettoyer               # purge PARAM_lancements (> 30 j) et caches orphelins
npm run base:champs                 # régénère docs/FORECAST-CHAMPS.csv (-- --verifier en CI)

# Développement & production locale
npm start                           # API (http://localhost:3410) + site Angular (http://localhost:4300)
npm run start:production            # API + serveur statique/proxy site-server.mjs (après npm run build)
npm run build                       # build de production Angular + manifeste api/generated/socle-manifest.json

# Certification & tests (sur dossier de travail avec SOCLE_PG_URL_ESSAIS)
npm run livrer:certifier            # chaîne complète : sécurité, garde-fous, base vierge, API, site, build, seeds, E2E
npm run livrer:certifier -- --rapide    # sécurité, garde-fous statiques, contrat, lint
npm run livrer:certifier -- --securite  # isolement site.env, 0 secret suivi, liens docs, npm audit
npm test                            # tests API (101 fichiers) sur schémas jetables
npm run test:api:coverage           # tests API + planchers de couverture (90 / 84 / 88 %)
npm run test:web                    # tests unitaires Angular Vitest + planchers (74 / 71 / 65 / 64 %)
npm run lint                        # lint TypeScript et gabarits Angular
npm run seeds:check                 # 4 jeux d’essai complets
SOCLE_USE_MANIFEST=1 npm run e2e:auth && SOCLE_USE_MANIFEST=1 npm run e2e:ci
npm run deploy:check                # contrôle pré-mise en ligne (variables, TLS PG, manifeste, en-têtes live)
```

Pour lancer une base PostgreSQL 16 jetable de test via Docker :

```bash
docker compose -f docker-compose.test.yml up -d --wait
SOCLE_PG_URL_ESSAIS=postgres://rjs:rjs@localhost:5544/socle_test npm test
```

---

## Architecture en couches (`api/src/` & `base-de-donnees/`)

| Niveau | Modules (`api/src/modules/`) | Rôle |
|---|---|---|
| **Base** | `base-de-donnees/` | 115 tables (49 collections préfixées `MQ_`/`MP_`/`MB_`/`PT_`/`CL_`/`FN_`/`REG_`/`SY_`/`AA_`, 12 `PARAM_`, 54 tables de cache), 24 vues, 127 fonctions, 35 procédures à empreinte, 94 garanties validées (56 `CHECK` + 38 FK composites), 16 uniques métier, 39 lectures nommées. |
| **N0 · Socle** | `users`, `administration`, `object-management` + `api/src/socle/` | Persistance partitionnée P5 (`sgbd.mjs`, `pg-screens.mjs`, `DataManager`), `ObjectManager` (idempotence `requestKey`, révisions, audit P2, journal `PARAM_journal`), Réglages & droits RBAC, formules SQL (`PARAM_formules`), RJSF Texte Management, auth `scrypt` + HMAC-SHA256, SSE + `LISTEN`/`NOTIFY`. |
| **N1 · Noyau** | `core` | Projets (`MP_core_projects`) et tâches (`MP_tasks`), extensible par hooks sans jamais connaître les niveaux supérieurs. |
| **N2 · Middlewares** | `cycle` *(technique)* · `financement`, `calendar`, `navigation`, `applications` *(transverses)* · `budget`, `patrimoine` *(métier)* | Arithmétique des cycles ; zone Financement transverse (`FN_`, enveloppes/ventilations/dépassements/retours) ; calendrier multi-sources ; navigation ; moteur d’applications témoin ; budgets, opérations, récurrences, plafonds ; patrimoine, capitalisations et objectifs datés. |
| **N3 · Applicatif** | `bpm` | Orchestration du projet de vie (compositions, liaisons de cycles, clôtures irréversibles, bilans, météo, parcours, 36 métriques, 81 routes). |
| **Présentations** | `web/src/app/` | Interface active **Mon projet de vie** (`/mon-projet-de-vie`), connecteur partagé `platform/connexion/` contrôlé contre le contrat additif (**213 routes**, **51 contrats d’écriture `POST`/`PUT`**), **Réglages** (`/reglages`, 18 pages lazy), **Calendrier**, archive **BPM-Astra** (`/bpm-astra`). |

---

## Variables d’environnement principales

| Variable | Usage |
|---|---|
| `SOCLE_PG_URL` | Adresse PostgreSQL du site (obligatoire ; lue dans `api/data/site.env` en local). |
| `SOCLE_PG_URL_ESSAIS` | Adresse PostgreSQL de test pour les schémas `essai_…` (tests, seeds, E2E). Jamais celle du site. |
| `SOCLE_AUTH` | `local` (défaut local) ou `required` (obligatoire en ligne, session signée par `SOCLE_AUTH_SECRET`). |
| `SOCLE_USE_MANIFEST` | `1` en production : lit `api/generated/socle-manifest.json` sans accès disque à `web/src/app`. |
| `J1_API_PORT` / `SOCLE_SITE_PORT` | Ports API (`3410`) et serveur de site (`4300`). |
| `SOCLE_TODAY` | Horloge figée (`AAAA-MM-JJ`) réservée aux tests et recettes — interdite en production. |

La table complète des variables de production, de la conteneurisation (`Dockerfile`), des proxys (`deploy/Caddyfile`, `deploy/nginx.conf`), des unités `systemd`, de la sauvegarde (`deploy/backup-pg.sh`, `deploy/restore-pg.sh`) et de la préparation nocturne (`deploy/preparer-nuit.sh`) figure dans [`docs/DEPLOIEMENT.md`](docs/DEPLOIEMENT.md).

---

## Documentation et gouvernance

- **Contrat et garde-fous CI** (`.github/workflows/ci.yml`) : 4 jobs obligatoires (`Mode de la PR`, `API`, `Site`, `Interface` Chromium), `npm run contrat` (API strictement additive), 11 contrôles `controle:*` / `vocabulaire` / `styles:*`, et vérification automatique de [`docs/FORECAST-CHAMPS.csv`](docs/FORECAST-CHAMPS.csv) et [`docs/FORECAST-CONTROLES.sql`](docs/FORECAST-CONTROLES.sql).
- **Règles de contribution** : [`CLAUDE.md`](CLAUDE.md) · **Journal des livraisons** : [`CHANGELOG.md`](CHANGELOG.md) · **Décisions d’architecture** : [`docs/REGISTRE-DECISIONS-ARCHITECTURE.md`](docs/REGISTRE-DECISIONS-ARCHITECTURE.md).
- Les journaux et comptes rendus historiques (novembre 2026) et les versions antérieures de l’étude d’architecture sont conservés dans [`docs/archives/`](docs/archives/).
