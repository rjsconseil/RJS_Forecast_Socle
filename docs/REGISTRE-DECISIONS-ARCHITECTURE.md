# Registre des points d'architecture et décisions — RJS Forecast

> **Objet** : centraliser tous les points relevés lors de l'audit complet du 15 décembre 2026 (architecture globale,
> réconciliation documentaire et étude des 7 canaux d'échanges verticaux), organiser l'ordre des arbitrages en
> tenant compte des dépendances entre sujets, et conserver la trace de chaque décision tranchée.
>
> **Références liées** :
> - [ARCHITECTURE.md](ARCHITECTURE.md) — architecture de référence réconciliée (`DEC-01` à `DEC-07`) ;
> - [DEPLOIEMENT.md](DEPLOIEMENT.md) — guide de mise en ligne ;
> - [ETUDE-ARCHITECTURE-COMPLETE-BASE-A-PRESENTATION-v4.0.md](archives/etude-architecture/ETUDE-ARCHITECTURE-COMPLETE-BASE-A-PRESENTATION-v4.0.md) — étude d'architecture complète (v4.0, archivée) ;
> - [FORECAST-SQL.md](FORECAST-SQL.md) — schéma PostgreSQL, filtres, garanties et dictionnaire auto-généré.

---

## Légende des statuts et priorités

| Statut | Sens |
| --- | --- |
| **En discussion** | Sujet ouvert maintenant pour arbitrage collectif |
| **À trancher** | Choix d'architecture structurant nécessitant une décision avant implémentation |
| **À étudier** | Point technique ou dette identifiée à approfondir / chiffrer a posteriori |
| **À fusionner** | Déjà implémenté sur `codex/forecast-quotidien` (`cd1ef23` + `352e8af`), en attente de fusion dans `main` |
| **Tranché** | Décision actée (avec date, choix retenu et impact) |

---

## Vue d'ensemble & ordre logique des décisions

Certaines décisions en conditionnent d'autres :

1. **Lot 1 — Arbitrages verticaux immédiats** (`DEC-01`, `DEC-02`, `DEC-03`) : conditionnent la frontière API ↔ Frontend, la déployabilité et la neutralité multi-interfaces.
2. **Lot 2 — Hygiène Git & correctifs P0 production** (`DEC-06`, `SEC-01` à `SEC-06`) : sécurisation avant toute exposition en ligne et réalignement des branches/worktrees.
3. **Lot 3 — Orientations structurantes moyen terme** (`DEC-04`, `DEC-05`, `DEC-07`) : modèle multi-interfaces (Astra / MPV / futurs fronts), pérennité du schéma PostgreSQL et refonte de la doc canonique.
4. **Lot 4 — Études a posteriori : performance, frontières P1–P6 et dette** (`PERF-01` à `PERF-04`, `ARCH-01` à `ARCH-03`).

---

## A. Décisions structurantes du Lot 1 (tranchées le 15/12/2026)

| ID | Sujet | Canal / Zone | Statut | Dépendances / Impact sur le tout | Décision retenue |
| --- | --- | --- | --- | --- | --- |
| **DEC-01** | **Continuité du canal temps réel (SSE)** : relier `DataChanges` à `bpmLoader()` / `BpmRefresh` côté Angular et introduire `LISTEN`/`NOTIFY` PostgreSQL côté API (`http.mjs`) | Canal 6 · `core/data-changes.ts`, `bpm/ui/page-context.ts`, `api/src/http.mjs`, `engines/sgbd.mjs` | **Tranché · Livré** | Lié à `DEC-05` (multi-serveurs PG) et `PERF-03` (fréquence des relectures). Conditionne la cohérence multi-onglets et multi-appareils. | **Option A** — Continuité complète bout en bout (`DataChanges.remoteVersion` → `BpmRefresh` debounce 250 ms + `visibilitychange`, `LISTEN`/`NOTIFY` PG par schéma, durcissement `announce()` + plafonds SSE). |
| **DEC-02** | **Découplage disque bidirectionnel `api/` ↔ `web/`** : sortir `api/src` de sa dépendance directe à `web/src/app` (`donnees.json`, 5 scanners d'introspection dont `champs-saisis.mjs` au boot) et symétriquement `web/src` de `../../../../api/src/socle/*` (`sections.json`, `moteur.mjs`, dictionnaire) | Canaux 4 & 5 · `shared/`, `socle/manifest.mjs`, `scripts/socle-manifest.mjs`, `web/src/app/{platform,core}` | **Tranché · Livré** | Lié à `mode-pr.mjs` (mode socle vs mode application), au déploiement conteneurisé/hébergé (`DEPLOIEMENT.md`) et à la gouvernance des applications autonomes. | **Option A** — `shared/` racine (0 import `web → api`), conservation des `donnees.json` dans `sections/`, manifeste `api/generated/socle-manifest.json` (gitignoré) généré par `npm run socle:manifest` + test `standalone-api-boot.test.mjs`. |
| **DEC-03** | **Neutralité multi-interfaces des liens et libellés de navigation côté backend** : remplacer les URLs frontend codées en dur (`/bpm-astra/*`, `/projet-de-vie/*`, `/projects/*`) dans `calendar/defaults.mjs`, `bpm/metrics.mjs`, `bpm/meteo.mjs` (et fils d'Ariane dans les erreurs) par des descripteurs de cible sémantiques résolus par chaque interface | Canaux 4 & 7 · `shared/targets.mjs`, `calendar/*`, `bpm/{metrics,meteo}.mjs`, `platform/target.ts` | **Tranché · Livré** | Lié à `DEC-04` (multiplication des fronts spécialisés), à la règle « l'API ne fait qu'ajouter » (`contrat-additif.mjs`) et à la refonte `calendarDefaults` (`ARCH-01`). | **Option A** — Cibles sémantiques additives (`target`) alignées sur `closing-checks.mjs`, résolveur `TargetNavigation` dans `platform/target.ts` implémenté dans Astra & MPV, conservation de `link` et retrait des fils d'Ariane en dur dans les erreurs. |

---

## B. Décisions d'orientation globale (Lot 2 & Lot 3)

| ID | Sujet | Zone | Statut | Questions / Options à arbitrer | Décision retenue |
| --- | --- | --- | --- | --- | --- |
| **DEC-04** | **Stratégie multi-interfaces & sort de BPM-Astra** : réduction massive de la duplication BPM ↔ MPV, chargement paresseux des 18 pages de `reglages/`, découplage de `presentation/styles/_tokens.scss` | Frontend · `presentation/styles/`, `reglages/`, `mon-projet-de-vie/`, `bpm/contrat-interface/` | **Tranché · Livré** | **Option B** — 5 contrôleurs headless `@Directive()` extraits dans `bpm/` et exportés via `bpm/contrat-interface/ecrans.ts` (`BpmCapsController`, `BpmTasksController`, `BpmProjectsController`, `BpmClosingController`, `BpmProjectController`, ~2 000 L dupliquées supprimées) + lazy-loading des 18 pages Réglages + attribut neutre `[data-interface-frame]` dans `_tokens.scss`. | **Option B** |
| **DEC-05** | **Pérennité du moteur PostgreSQL en colonnes métier (`pg-payload.mjs`)** : passage à un schéma déclaratif + table de métadonnées + cache versionné | Persistance P5 · `engines/{sgbd,pg-schema,pg-payload}.mjs` | **Tranché · Livré** | **Option B** — `pg-schema.mjs` déclaratif (colonnes + index `SY_credentials_{login,userId}` et `donnees.json` créés à l'ouverture, 0 `CREATE INDEX` dans `findBy()`), table `SY_payload_columns` + cache versionné `@payloadSchemaVersion` (0 `pg_attribute` sur cache chaud), exclusion des catalogues `AA_*` du `UNION ALL` user, tri partitions + retry `40P01`. | **Option B** |
| **DEC-06** | **Synchronisation Git, branches & worktrees** : réalignement `RJS_Forecast_Travail/*`, reconstruction `web/dist/` et manifeste | Dépôt & Workspaces · `RJS_Forecast_Socle`, `RJS_Forecast_Travail` | **Tranché · Livré** | Worktrees `RJS_Forecast_Travail/*` réalignés sur `main`, `npm run build` reconstruit (`web/dist/` + `api/generated/socle-manifest.json`). | **Validé** |
| **DEC-07** | **Réconciliation de la documentation canonique** : mise à jour complète de `docs/ARCHITECTURE.md` et `docs/DEPLOIEMENT.md` | Documentation · `docs/` | **Tranché · Livré** | `docs/ARCHITECTURE.md` remplacé par la référence complète post-DEC-01..05, `docs/ARCHITECTURE-ETAT-REEL.md` retiré, `docs/DEPLOIEMENT.md` complété. | **Validé** |

---

## C. Sécurité, stabilité & prérequis de mise en ligne (P0)

Points factuels à corriger avant toute ouverture en production (`SOCLE_AUTH=required` + PostgreSQL + proxy HTTPS).

| ID | Criticité | Point constaté (fichier & ligne) | Effet concret | Piste de correction | Statut |
| --- | :---: | --- | --- | --- | --- |
| **SEC-01** | **Critique** | `GET /api/users/types` (anonyme) → `within(null)` chargeait toutes les partitions PG et figeait `fullMode = true` | **Désactivait définitivement le cache LRU (2 000 partitions)** dès la première requête anonyme | `withinSystem(fn)` ajouté sur `DataManager` & façade niveau 0 (`viewOf(null)` seul, sans `fullMode`), branché sur `PUBLIC_PATHS` (`http.mjs`) | **Tranché · Livré (`REV-01`)** |
| **SEC-02** | **Critique** | `PUT /api/navigation/settings` hors `ADMIN_PATHS` | Tout membre connecté pouvait écraser la navigation globale | `PUT /api/navigation/settings` protégé dans `isAdminPath()` (`http.mjs`) | **Tranché · Livré (`REV-01`)** |
| **SEC-03** | **Critique** | Escalade RBAC `historique: 'regler'` et mauvais rattachement `/saisies` & `/sources` | Un délégué limité à `historique` pouvait lire/écraser toutes les familles via `export`/`import`/`restore` | Vérification RBAC par famille dans `exportSettings`/`importSettings`/`restoreSnapshot` (`reglages.mjs`), `/saisies` → `calculs` & `/sources` → `vocabulaire` (`droits-reglages.mjs`) | **Tranché · Livré (`REV-01`)** |
| **SEC-04** | **Critique** | Chaîne `X-Forwarded-For` double proxy (`site-server.mjs` + `auth.mjs`) | 8 échecs de login d'une personne pouvaient verrouiller tout le site derrière double proxy | Support `SOCLE_TRUSTED_HOPS` + retrait des loopback finaux dans `clientAddress()` (`auth.mjs`) + `try/catch` dans `cookieOf()` | **Tranché · Livré (`REV-02`)** |
| **SEC-05** | **Haute** | `<style id="couleurs-des-signaux">` sans `CSP_NONCE` + `.webp` absent de `site-server.mjs` | Couleurs personnalisées bloquées par CSP ; `.webp` servi en `octet-stream` | Propagation du nonce CSP (`app-root[ngCspNonce]` / `style[nonce]`) dans `seuils.ts`, ajout `'.webp': 'image/webp'` + garde `res.headersSent` / `res.on('close')` dans `site-server.mjs` | **Tranché · Livré (`REV-02`)** |
| **SEC-06** | **Haute** | Hardening HTTP, throttling, idempotence `register` et garde `J1_ENABLE_RECETTE_RESET` | Risque DoS `scrypt`/brute-force, 500 sur URL/cookie malformé, faux `409` en rejeu | Throttling `/api/auth/register` & `/api/auth/credentials`, `try/catch` URL/`decodeURIComponent` → `400`, garde `Host` & `J1_ENABLE_RECETTE_RESET` durcis, `receipt` dans `mutate()` & `users.register` (`http-hardening.test.mjs`) | **Tranché · Livré (`REV-02`)** |
| **SEC-07** | **Moyenne** | `/api/om/*` et `/api/admin/journal` cantonnés à la partition admin en mode `required` | Un administrateur authentifié ne pouvait inspecter les autres partitions | Ciblage explicite `?userId=` autorisé pour le rôle `admin` sur `/api/om/*` et `/api/admin/journal` (`http.mjs`) | **Tranché · Livré (`REV-02`)** |

---

## D. Performance, runtime & montée en charge (à étudier a posteriori — P1)

| ID | Domaine | Point constaté | Impact | Pistes à étudier | Statut |
| --- | --- | --- | --- | --- | --- |
| **PERF-01** | **Frontend Boot, Bundle & Réactivité** | 7 `provideAppInitializer` HTTP bloquants, CSS Réglages & Calendrier dans le bundle global (`599 Ko`), `chargerOriginaux()` (`435 Ko`) chargé sur toutes les pages Réglages, `mpv.application.ts` évalué à l'import, 8 façades MPV sans `OnPush` | `GET /api/reglages/bootstrap` + `SiteBootstrapService` (7 GET → 1 GET), CSS Réglages & Calendrier passés en lazy (`styles-*.css` : **599 Ko → 510 Ko**, initial **1,16 Mo / 229 Ko transfert**), `chargerOriginaux()` restreint aux 9 routes textes/RJSF, `textesALaLecture()` dans `mpv.application.ts`, `OnPush` sur les 8 façades MPV | **Tranché · Livré (`REV-07`, `REV-10`)** |
| **PERF-02** | **Backend « tables vivantes » & bloat `SYSTEM_PARTITION`** | `appliquerNoms()` retenait des partitions entières hors LRU ; `vocabulaire.textes*` dupliqué dans `history` & snapshots auto sans purge | `appliquerNoms()` ne capture plus que `{ parameters }` ; diff compact `#compactHistoryDiff()` dans `parameters.mjs` (~9 000× plus léger) ; snapshots auto élagués à `MAX_AUTO_SNAPSHOTS = 30` sans copier les textes par défaut | **Tranché · Livré (`REV-09`)** |
| **PERF-03** | **Backend Recalculs & AST formules** | `MetricEngine.evaluate` re-parsait l'AST à chaque appel sans borne ; duplication `formula.mjs` ↔ `calculs-du-site.ts` | Moteur unique `shared/calc/formula.mjs` (`MAX_FORMULA_LENGTH = 4096`, `MAX_FORMULA_DEPTH = 64`), cache AST dans `metrics.mjs`, `manifest.mjs` gelé en profondeur (zéro `structuredClone` 1,9 Mo par requête) | **Tranché · Livré (`REV-04`, `REV-08`)** |
| **PERF-04** | **PostgreSQL runtime & stockage** | Fiabilité multi-instances `sgbd.mjs` : `pool.on('error')`, timeouts pool/requête, boot chaud sans verrou exclusif global, course `#schemas`/`#schemaVersion`, `CORE_COLUMNS` exact sur 22 collections, exclusion `REG_*` du `UNION ALL`, `LISTEN` avec `keepAlive` + resync + garde 7 500 o | Durcissement complet `sgbd.mjs` + `pg-schema.mjs` + `pg-payload.mjs`, vérifié par 14/14 tests PostgreSQL réels (`sgbd.test.mjs`) | **Tranché · Livré (`REV-03`)** |
| **PERF-05** | **Serveur statique `site-server.mjs` & SSE `http.mjs`** | Course d'ouverture `openChanges()`, broadcast `SYSTEM_PARTITION`, double GET sur écriture locale, `res.on('close')` proxy | `openChanges()` atomique + diffusion `userId: null` sur écriture système + `x-client-id` borné (128 car.) + `DataChanges.localVersion` (zéro double GET) + 3 contrôleurs projets & `registre-projet` branchés au SSE | **Tranché · Livré (`REV-02`, `REV-05`)** |

---

## E. Frontières P1–P6, dette technique & gouvernance (à étudier a posteriori — P2)

| ID | Domaine | Point constaté | Pistes à étudier | Statut |
| --- | --- | --- | --- | --- |
| **ARCH-01** | **Frontières P1–P6 & cibles sémantiques** | `navigation` classé `metier` ; références ascendantes non vérifiées dans `Registry.register` ; gabarits Calendrier liés à `event.link` ; `closing-resolution` et `project-detail` hors `TargetNavigation` | `navigation` reclassé `transverse`, rejet des références ascendantes dans `Registry.register`, Calendrier conditionné sur `event.target \|\| event.link`, `TargetNavigation` avec repli `sessionStorage['rjs.menu.interface']` branché sur `closing-resolution` & `project-detail` | **Tranché · Livré (`REV-06`, `REV-12`)** |
| **ARCH-02** | **Factorisation BPM ↔ MPV (Vague 2)** | 6 feuilles SCSS MPV identiques (1 424 L) + 3 écrans majeurs dupliqués (`expenses`, `center`, `bilans`) | 6 feuilles mutualisées dans `bpm/contrat-interface/styles/` + 3 nouveaux contrôleurs headless (`BpmExpensesController`, `BpmCenterController`, `BpmBilansController` → **8 contrôleurs partagés**), `OnPush` sur toutes les façades MPV | **Tranché · Livré (`REV-10`)** |
| **ARCH-03** | **Gouvernance, contrat & observabilité** | `contrat-socle.mjs` aveugle aux membres `protected` ; `site-server.mjs` importait `web/src/app` ; `server.mjs` chargeait `site.env` après les imports ESM ; absence de logs JSON et d'endpoint runtime | `contrat-socle.mjs` étendu aux `protected` (320 exports), `shared/navigation-preview-csp.json` extrait, `server.mjs` charge `site.env` avant imports dynamiques, test global `web/src/app → api/` interdit, `npm run lint` racine, `logger.mjs` JSON + `x-request-id` + `GET /api/admin/runtime` | **Tranché · Livré (`REV-04`, `REV-08`, `REV-11`)** |
| **ARCH-04** | **Durcissements sur `codex/forecast-quotidien` (`cd1ef23` + `352e8af`)** | `scope.mjs` isolé, `inspect.mjs` dans `scopeOf`, `object-manager.mjs` (`tx.before`, `completeReference`, audit profond, contrôle runtime P4), analyse AST P3, bilan de clôture atomique, `BpmApi.saveCap` | Fusionné dans `main` (`3e0d3bc`) | **Fusionné** |

---

## F. Revue du SQL, du moteur et des modules (23/12/2026)

Règle : pas de changement sans simplification nette ou défaut prouvé. Un « non » garde le code tel quel ; il se rouvre au
déclencheur indiqué. Mesures sur deux profils d'essai (85 et 799 mouvements) :
[relevés](releves/lot-6-sql-2026-12-23.md).

| ID | Point examiné | Constat mesuré | Décision |
| --- | --- | --- | --- |
| **REV6-01** | Profil sorti du cache pendant sa lecture | Cache de 2, 8 lecteurs simultanés : 7 lectures refusées (`PARTITION_NOT_LOADED`) | **Oui.** Un profil lu par une requête en cours reste en mémoire jusqu'à sa fin ; l'excédent sort ensuite. |
| **REV6-02** | Nombre de profils gardés | 2,5 à 3,8 Mo par profil ; 2 000 par défaut, soit 5 à 7,5 Go | **Oui.** 64 par défaut, comme le modèle de mise en ligne ; un profil sorti se relit en 100 à 250 ms. |
| **REV6-03** | Vue complète gardée après usage | Elle retenait 2,6 à 3,8 Mo par profil sorti | **Oui.** Elle est oubliée dès qu'un profil sort. |
| **REV6-04** | Statistiques après une mise à jour de la base | Tous les calculs : 572 ms sans statistiques, 192 ms avec | **Oui.** L'installateur les calcule après le rechargement. |
| **REV6-05** | Index en double | 3 index sur 219 sont le début d'un autre | **Oui.** Retirés. |
| **REV6-06** | Objets SQL appelés nulle part | 5 : `M_FUNC_derniere_commande`, `M_FUNC_formule_arrondie`, `M_FUNC_instantane_id`, `M_FUNC_moyenne_mensuelle`, `M_PROC_journaliser` | **Oui.** Retirés. |
| **REV6-07** | Filtres recopiés à la main | 2 conditions, dans `11-budget.sql` et `17-perspectives.sql` | **Oui.** Elles appellent `FUNC_MB_echeance_depassee` et `FUNC_PT_objectif_visible`. |
| **REV6-08** | Filtres d'état sans appelant (`FUNC_MQ_mouvement_annule`, `FUNC_CL_decision_active`) | Tirés de la liste des états, une ligne chacun, relus par un test | **Non.** Ils complètent la série des filtres d'état. |
| **REV6-09** | Réécrire les calculs les plus longs | 39 lectures : 94 ms à 85 mouvements, 180 à 190 ms à 799 ; la plus longue, 27 ms | **Non.** À rouvrir si une lecture dépasse 100 ms sur un vrai profil. |
| **REV6-10** | Sept couplages de BPM-Astra ([Tome 8, § 1.3](socle/Tome8-DOCUMENTATION-CHUB-APPLICATIONS-ET-EVOLUTIONS.md)) | Toujours là ; aucun ne gêne tant qu'il n'y a qu'une application de ce niveau | **Non.** À rouvrir le jour où une deuxième application s'inscrit. |

---

## Journal des décisions tranchées

| Date | ID | Décision | Justification / Impact sur le tout |
| --- | --- | --- | --- |
| 2026-12-15 | **DEC-01** | **Option A** — Continuité SSE bout en bout (`DataChanges.remoteVersion` → `BpmRefresh`/`bpmLoader()`, `LISTEN`/`NOTIFY` PG, durcissement `announce()` + plafonds SSE) | Garantit la cohérence multi-onglets, multi-appareils et multi-serveurs PG sans dépendance externe tout en évitant les doubles rechargements sur écritures locales. **Livré et testé.** |
| 2026-12-15 | **DEC-02** | **Option A** — Monorepo + `shared/` racine + `donnees.json` dans `sections/` + manifeste `api/generated/socle-manifest.json` généré au build | Rend l'API déployable sans `web/src/app` (0 import `web → api`) tout en préservant intacte la règle `mode-pr.mjs`. **Livré et testé (`standalone-api-boot.test.mjs`).** |
| 2026-12-15 | **DEC-03** | **Option A** — Cibles sémantiques additives (`shared/targets.mjs`) + résolveur `TargetNavigation` dans `platform/target.ts` (Astra & MPV) + conservation de `link` | Assure la neutralité multi-interfaces du back-office en respectant l'API additive (`contrat-additif.mjs`) et l'isolation `calendar/` ↔ `bpm/`. **Livré et testé.** |
| 2026-12-15 | **DEC-04** | **Option B** — Contrôleurs headless dans `bpm/contrat-interface/ecrans.ts` + lazy-loading des 18 pages Réglages + `[data-interface-frame]` neutre dans `presentation/styles/` | Supprime ~2 000 L de logique dupliquée entre BPM-Astra et Mon projet de vie, découpe Réglages en 18 chunks paresseux et découple la feuille de présentation des noms d'interfaces. **Livré et testé.** |
| 2026-12-15 | **DEC-05** | **Option B** — Schéma PG déclaratif (`pg-schema.mjs`), table `SY_payload_columns`, cache mémoire versionné `@payloadSchemaVersion`, 0 DDL dans `findBy()`, exclusion des catalogues `AA_*`, tri partitions + retry `40P01` | Supprime la contention de verrous DDL au login et les scans `pg_attribute` / catalogues système sur chaque lecture tout en gardant la compatibilité avec les bases migrées. **Livré et testé sur PostgreSQL.** |
| 2026-12-15 | **DEC-06** | **Synchronisation Git & build** — Réalignement des worktrees `RJS_Forecast_Travail/*` sur `main` et reconstruction complète (`web/dist/` + manifeste) | Garantit un environnement local cohérent avant toute nouvelle branche de travail. **Livré.** |
| 2026-12-15 | **DEC-07** | **Réconciliation documentaire** — Remplacement de `docs/ARCHITECTURE.md` et mise à jour de `docs/DEPLOIEMENT.md` | Aligne la documentation canonique avec l'état réel du dépôt après livraison de `DEC-01` à `DEC-06`. **Livré.** |
| 2026-12-15 | **REV-01 → REV-12** | **Remédiation complète post-revue (objectif > 9/10 sur toutes les dimensions)** — Sécurité P0 (`SEC-01`..`SEC-07`), PostgreSQL multi-instances & `SYSTEM_PARTITION` (`sgbd.mjs`/`pg-schema.mjs`/`parameters.mjs`/`reglages.mjs`), découplage complet (`shared/navigation-preview-csp.json`, `server.mjs`, `contrat-socle.mjs` `protected`), SSE continu zéro double-GET (`localVersion` + contrôleurs projets + broadcast système), cibles sémantiques & P1–P6 (`navigation` `transverse`, `Registry.register`), bundle/boot (`GET /api/reglages/bootstrap`, CSS lazy −89 Ko, `chargerOriginaux` ciblé), factorisation MPV Vague 2 (8 contrôleurs partagés + −1 424 L SCSS + `OnPush`), formule partagée (`shared/calc/formula.mjs`) & observabilité (`logger.mjs` JSON, `x-request-id`, `GET /api/admin/runtime`) | Amène l'ensemble des 8 dimensions d'architecture au-dessus de **9/10** en vue d'une exploitation production multi-instances. **Livré et vérifié** (`7ab87cb`). |
| 2026-12-16 | **PROD-MULTI** | **Passage plateforme multi-instances production (`a3ae3a9`)** — Verrou consultatif `BASE_SCHEMA` à froid (zéro verrou à chaud), `meta()` MVCC mono-requête + retry `PERSISTENCE_CONFLICT`, rafraîchissement dynamique `this.tables` + `@payloadSchemaVersion`, mode `draining` (`503` + `x-socle-draining: 1`, `SOCLE_DRAIN_MS`, `instanceId`), proxy multi-upstreams `SOCLE_API_UPSTREAMS` avec failover + `/healthz` + Brotli/gzip préservant le nonce CSP (`scripts/site-server.mjs`), preuve bout-en-bout sur 2 API + PG réel (`api/test/multi-instance.test.mjs`) | Rend le déploiement horizontal multi-instances exploitable sans coupure (rolling restart, bascule automatique, cohérence SSE/auth/schéma). **Livré et vérifié** (15/15 PG). |
| 2026-12-16 | **FIX-PG-BOOT** | **Correctif démarrage PostgreSQL sur table existante vide (`49a4cb8`)** — Garde sur `schema === undefined` dans `needsColumns()`, `payloadProjection()`, `decodePayload()` (`pg-payload.mjs`) et `#ensureTable()` (`sgbd.mjs`) lorsqu'une table référencée dans `SY_tables` ne possède pas encore d'entrée dans `SY_payload_columns` | Élimine le crash au démarrage sur une base `rjs_forecast` existante ; couvert par un test de non-régression dans `api/test/sgbd.test.mjs`. **Livré et vérifié**. |
| 2026-12-16 | **CONCEPT-98** | **Clôture des 3 derniers axes conceptuels (`b30beee`)** — (1) Suppression de `api/src/modules/calendar/defaults.mjs` au profit d'extensions `calendarDefaults` déclarées par chaque module (`core`, `patrimoine`, `bpm` — 18 hooks) + `assertOpenDates` agnostique du schéma Budget (`cycle-policy.mjs`) ; (2) Isolation par instance via `AsyncLocalStorage` (`api/src/socle/runtime-context.mjs`) sur les 4 tables vivantes (`formats`, `seuils`, `listes-systeme`, `calculs-serveur`) prouvée par `api/test/runtime-isolation.test.mjs` ; (3) Contrat exécutable `POST`/`PUT` (`api/scripts/ecritures-contrat.mjs`, `api/test/contrat/ecritures-api.json`) et baisse `phrasesCoupees` (346 → 318) | Porte l'architecture conceptuelle (N0–N3, Object Management, gouvernance, tests) à **9,8 / 10**. **Livré et vérifié**. |
| 2026-12-31 | **MULTI-CHUB-V2** | **Standard Architecture Multi-CHUB V2.0 consolidé** — Vue commune des piles `shared/exploitation/chub-stacks.mjs` (`chubStacks`, `configuredReplicas`, `replicas`) alimentant `topologie:verifier -- --json`, `GET /api/topologie`, `GET /healthz`, le routage (`createMultiChubRouter` / `demarrerDispatcheurMultiChub` + compat `BiChub`) et le plan des processus (`scripts/chub-processes.mjs`, `scripts/chub-applications.mjs`). Validation stricte des collisions de ports et schémas (`M_`, `F_`, schémas réservés) + suspension des piles/`F_` en `jambe2-seule` avec restauration au retour. Refus strict `404`/`503` sans fallback (CHUB inconnu/inactif, `F_` non exposé), symétrie `x-rjs-chub` vs `x-rjs-chub-id`/`x-rjs-moteur-id`, SSE enrichi `{ jambe, chub, chubId }`, affinité FNV-1a isolée par cookie CHUB. Annuaire HMAC (`identity-directory.mjs`) portant l'origine sur `200`/`404`, conservation TLS HTTPS, et refus des collisions `userId` observées sur J2 (mémoire 16 384 comptes ; limite documentée : partition `"Program"` indexée par `userId`). Redémarrage isolé 5 s pour **tout** processus `J1` et `F_` + `SOCLE_BI_CHUB_URL` commun J2/2IAM. Préservation intégrale de l'isolation cryptographique HKDF/`sessionSecretEnv`, 2IAM multi-CHUB (`14/14`) et cloisonnement navigateur `rjs_chub_ui`/IndexedDB. Porte automatisée `npm run controle:multi-chub` (7 suites, CI & certification) | Formalise durablement le contrat Multi-CHUB de bout en bout (0 fichier gelé Jambe 1 modifié, 564 demandes + 6 `F_` vérifiées). **Livré et vérifié** ([`docs/socle/MULTI-CHUB.md`](socle/MULTI-CHUB.md)). |
| 2026-12-31 | **MULTI-CHUB-CAS-A** | **Doctrine Cas A nominal / Cas B largeur SI & lot `CA-01` / `CA-06` / `CA-07`** — Acte la séparation entre **Cas B** (extension horizontale du SI : 1 colonne complète `chubStack` par application/lot) et **Cas A nominal** (montée en charge d'une même application : base PG unifiée en aval servie par plusieurs occurrences CHUB en amont). Implémente sans aucun dégel Jambe 1 : **`CA-01`** groupes d'occurrences CHUB typés (`standard` vs `protected`, `replicaPools`, porte `/enter?pool=`, `404 CHUB_POOL_INCONNU`, `x-rjs-chub-pool`/`x-rjs-chub-tier`, santé par pool), **`CA-06`** single-flight en vol sur les `240` lectures CHUB JSON éligibles (`SOCLE_SINGLE_FLIGHT`, 0 cache persistant, streaming leader, 0 fuite cross-user), et **`CA-07`** intégration PgBouncer 1.21+ transactionnel (`track_extra_parameters = search_path`, `SOCLE_PG_URL_DIRECT`, unités M3/M4, exemple `forecast-instance.cas-a-intensif.yaml`) | Garantit l'isolation des populations prioritaires (`protected`), l'absorption des rafales de lectures identiques sans dégrader le chemin nominal et la protection du primaire PostgreSQL 17 contre la multiplication des connexions CHUB (0 fichier gelé Jambe 1 touché). **Livré et vérifié** (`api/test/multi-chub-cas-a.test.mjs`). |
| 2026-12-16 | **HYGIENE-8020** | **Lot « 80/20 » contrat d'écriture & phrases à trous (`853362d`)** — Extension du contrat exécutable `POST`/`PUT` de **10 → 39 routes critiques** sur l'ensemble des modules (plancher ≥ 35 dans `contrat-additif.test.mjs`, exécution ~300 ms) et conversion de **12 gabarits majeurs** en phrases à trous paramétrées (`phrasesCoupees` **318 → 189**, soit −157 depuis l'état initial 346, et −12 clés doublons MPV) | Couvre la majorité des flux critiques d'écriture et divise presque par deux la dette de phrases coupées. **Livré et vérifié** (516 SQLite + 15 PG + 756 Angular + `e2e:ci` exit 0). |
