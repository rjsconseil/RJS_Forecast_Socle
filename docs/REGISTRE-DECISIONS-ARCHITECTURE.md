# Registre des points d'architecture et décisions — RJS Forecast

> **Objet** : centraliser tous les points relevés lors de l'audit complet du 15 décembre 2026 (architecture globale,
> réconciliation documentaire et étude des 7 canaux d'échanges verticaux), organiser l'ordre des arbitrages en
> tenant compte des dépendances entre sujets, et conserver la trace de chaque décision tranchée.
>
> **Références liées** :
> - [ARCHITECTURE.md](ARCHITECTURE.md) — architecture de référence réconciliée (`DEC-01` à `DEC-07`) ;
> - [DEPLOIEMENT.md](DEPLOIEMENT.md) — guide de mise en ligne ;
> - [PASSATION-POSTGRESQL-COLONNES-METIER.md](PASSATION-POSTGRESQL-COLONNES-METIER.md) — migration PG.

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
| **SEC-01** | **Critique** | `GET /api/users/types` (anonyme) → `http.mjs:275` `within(null)` → `#refreshAll()` charge toutes les partitions PG + `fullView()` fige `this.fullMode = true` (`data-manager.mjs:290-291, 430-432`) | **Désactive définitivement le cache LRU (2 000 partitions)** dès la première requête anonyme et sature la RAM / PG | Introduire `withinSystem()` ne chargeant que `SYSTEM_PARTITION` (`viewOf(null)`) pour les lectures purement système | **À étudier / P0** |
| **SEC-02** | **Critique** | `PUT /api/navigation/settings` (`navigation/index.mjs:83-97`) hors `ADMIN_PATHS` (`http.mjs:10`), exécuté en `{ anonymous: true }` | En mode `required`, **tout membre connecté** peut écraser la navigation globale du site | Exiger rôle `admin` ou rattacher la route à une famille `droits-reglages` (ou autorisation déclarative par route) | **À étudier / P0** |
| **SEC-03** | **Critique** | Escalade RBAC `historique: 'regler'` (`droits-reglages.mjs:66`, `administration/reglages.mjs:146-204`) | Un délégué limité à `historique` peut écraser tous les paramètres de toutes les familles via `import`/`restore`, et lire tout via `export` ; `/saisies` et `/sources` mal rattachés | Contrôler le droit de chaque famille touchée dans `import`/`restore`/`export`, recatégoriser `/saisies` et `/sources` | **À étudier / P0** |
| **SEC-04** | **Critique** | Chaîne `X-Forwarded-For` double proxy (`scripts/site-server.mjs:55` + `api/src/socle/auth.mjs:149`) | Derrière Caddy/nginx, `site-server.mjs` ajoute l'IP du proxy et `clientAddress()` lit la dernière : **8 échecs d'une seule personne bloquent les connexions de tout le site** | Paramétrer le nombre de sauts de confiance (`SOCLE_TRUSTED_HOPS`) ou ne pas ajouter `remoteAddress` si déjà derrière proxy de confiance | **À étudier / P0** |
| **SEC-05** | **Haute** | `<style id="couleurs-des-signaux">` sans `CSP_NONCE` (`web/src/app/core/seuils.ts:133`) + `.webp` absent de `scripts/site-server.mjs:44-49` | Couleurs personnalisées bloquées par la CSP en prod ; `orbites.webp` servi en `application/octet-stream` sous `nosniff` | Injecter `CSP_NONCE` (ou appliquer les CSS custom properties sur `:root`) ; ajouter `'.webp': 'image/webp'` | **À étudier / P0** |
| **SEC-06** | **Haute** | Hardening HTTP & idempotence : pas de throttling sur `/api/auth/register` ni `/api/auth/credentials` ; `new URL()` hors `try/catch` (`http.mjs:219`) ; `decodeURIComponent` non protégé (`auth.mjs:157`, `http.mjs:271`) ; garde `Host` ouverte en `required` sans `SOCLE_ALLOWED_HOSTS` ; garde `J1_ENABLE_RECETTE_RESET` défaillante (`server.mjs:23`) ; rejeu `users.register` cassé (`users/index.mjs:146`) et `store.receipt()` hors boucle de retry (`object-manager.mjs:235`) | Risque DoS `scrypt`/brute-force, erreurs 500 sur entrées malformées, risque de reset involontaire, faux `409` au rejeu réseau | Ajouter throttling, `try/catch` strict, corriger la condition `server.mjs:23`, lire le reçu dans la transaction `mutate()` | **À étudier / P0** |
| **SEC-07** | **Moyenne** | `/api/om/*` et `/api/admin/journal` dans `SOCLE_AUTH=required` (`object-management/index.mjs:20-46`, `http.mjs:275`) | Un administrateur authentifié ne voit que sa propre partition dans Object Management et le journal | Permettre explicitement la vue complète ou le ciblage `?userId=` pour le rôle `admin` sur les routes d'inspection | **À étudier / P1** |

---

## D. Performance, runtime & montée en charge (à étudier a posteriori — P1)

| ID | Domaine | Point constaté | Impact | Pistes à étudier | Statut |
| --- | --- | --- | --- | --- | --- |
| **PERF-01** | **Frontend Boot, Bundle & Réactivité** | 9 `provideAppInitializer` HTTP bloquants (12–14 GET totaux au démarrage avec doublons `auth.refresh`, `apparence.load`, `lifeManagement`) ; 439 Ko `textes-du-site.site.json` embarqués + re-téléchargés ; `reglages-cadre.ts` important statiquement 18 pages ; bundle initial ~1,47 Mo / CSS ~500 Ko ; 54 composants sans `OnPush` ; `mpv.application.ts` évaluant `texteDuSite()` à l'import ; pipes purs lisant des globaux non-signaux | Temps de chargement initial élevé, saturation des 6 connexions HTTP/1.1, défauts de rafraîchissement live lors d'édition de réglages ou bascule d'interface | Fusionner en `GET /api/reglages/bootstrap` (avec ETag/révision) ; lazy-loader les 18 pages Réglages ; passer les globaux `core/` en `signal()` ; corriger `mpv.application.ts` avec `textesALaLecture()` ; généraliser `OnPush` | **À étudier** |
| **PERF-02** | **Backend « tables vivantes » globales** | 5 sous-systèmes socle mutent des singletons ES-module à chaque `stateOf(ctx)` (`formats`, `seuils`, `listes-systeme`, `calculs-serveur`, `rjsf-texte/catalogue`) | Fuite mémoire (`nomLu` capture la dernière partition lue) ; formats par profil ignorés dans les phrases générées côté serveur ; collisions multi-instances `createSocle()` | Remplacer par un contexte scopé par instance `socle` + résolution profil/interface par `AsyncLocalStorage` | **À étudier** |
| **PERF-03** | **Backend Recalculs & CPU** | `GET /api/bpm/meteo` recalcule en cascade (`lifeManagement` + `overview` + `tasksOverview` + `calendar` ×2 + `bilans`) ; `projects.overview` calcule 3× `projectBudget` ; 4 boucles en $O(B \times O)$ sur `operations` ; `MetricEngine.evaluate` re-parse l'AST à chaque appel sans cache ni limite de profondeur ; 2–4 `within()` DB par requête HTTP | Latence élevée sur les pages d'accueil / météo à mesure que le volume d'opérations et de cycles croît | Cache de lecture scopé à la requête HTTP ; remplacer les scans par `objectsWith()` ; cacher les AST parsés + profondeur max ; mutualiser un seul `within()` par requête HTTP | **À étudier** |
| **PERF-04** | **PostgreSQL runtime & stockage** | `CREATE INDEX IF NOT EXISTS` dans `findBy()` à chaque login (verrou `SHARE` sur `SY_credentials`) ; `payloadSchemas()` interroge `pg_attribute` à chaque requête ; `UNION ALL` de `readPartition()` parcourt ~43 tables (dont 18 `AA_MP_*`) ; deadlock `40P01` non mappé à `PERSISTENCE_CONFLICT` ; `parameters['vocabulaire.textes'].history` grossit de ~1,2 Mo par édition sans limite (RAM `SYSTEM_PARTITION`) | Contention de verrous sur connexion, coût de planification croissant avec chaque nouvelle app autonome, inflation mémoire/JSON approchant `BODY_LIMIT` (1 Mo) | Dépend de `DEC-05` ; sortir les `CREATE INDEX` à l'ouverture ; cacher `payloadSchemas` par version ; trier les partitions au commit + retry `40P01` ; stocker l'historique des textes par diff ou le borner | **À étudier** |
| **PERF-05** | **Serveur statique `site-server.mjs`** | Pas de compression (`gzip`/`brotli`) ni de timeout sur le proxy `/api/*` ; pas de limite de connexions SSE dans `http.mjs` ni de `try/catch` sur `res.write()` | Connexions pendantes possibles ; un socket SSE mort qui lève dans `announce()` peut renvoyer `500` après une écriture commise | Ajouter `try/catch` + plafond SSE dans `http.mjs`, timeout proxy dans `site-server.mjs` et vérifier la compression côté reverse proxy | **À étudier** |

---

## E. Frontières P1–P6, dette technique & gouvernance (à étudier a posteriori — P2)

| ID | Domaine | Point constaté | Pistes à étudier | Statut |
| --- | --- | --- | --- | --- |
| **ARCH-01** | **Fuites P1/P4/P6 résiduelles** | `calendar/defaults.mjs` code en dur N1–N3 et `calendar/engine.mjs` contourne P4 ; `cycle/cycle-policy.mjs` lit les champs privés de `budget` ; `patrimoine.principalBudgetId → budget` non vérifié par `Registry.register` ; `socle/` porte des listes/seuils/calculs N2–N3 ; `navigation` classé `metier` au lieu de `transverse` | Extension `calendarDefaults` (chaque module déclare son calendrier) ; rendre `cycle-policy` agnostique du schéma Budget ; décentraliser listes/seuils/calculs dans les contrats de module ; reclasser `navigation` | **À étudier** |
| **ARCH-02** | **Cohérence métier, duplications & code mort** | 3 chemins divergents de création de projet (`POST /api/bpm/projects` vs `/life-projects` vs `/setup` branche) ; utilitaires de dates/récurrences dupliqués 3–4× ; catalogue manuel dans `bpm/cycle-actions.mjs` ; god-files `administration/index.mjs` (624 L) et `bpm/life.mjs` (478 L dans 1 fonction) ; résidus morts (`chargeCategory` côté Budget, `specialProjectLines`, `"imports"` dans `sections.json`, `web/public/simulation/` 142 Ko dans `dist/`, 48 composants hors-pages dans `controle:carte`) | Unifier les chemins de création ; factoriser les dates dans `cycle/api.mjs` ; tagger les commandes pour `cycle-actions` ; découper `life.mjs` et `administration/index.mjs` ; purger le code mort | **À étudier** |
| **ARCH-03** | **Gouvernance, tests & qualité frontend** | `contrat-additif.mjs` ne vérifie les retraits de champs que sur 10 GET sur 196 routes (rien sur POST/PUT ni types) ; 346 `phrasesCoupees` restantes ; 4 blocs dupliqués dans `api/test/sgbd.test.mjs` ; `core/calculs-du-site.ts` duplique `formula.mjs` ; 36 breakpoints dans `_contrat-ruptures.scss` et doublons dans `_palette.scss` ; `MutationObserver` + capture de clics dans `AstraPartFrame`/`MpvCadre` ; pages Socle sans garde anti-race condition ; `App.choose` via `location.reload()` | Étendre la couverture contractuelle ; dédupliquer `sgbd.test.mjs` ; partager `formula.mjs` comme `moteur.mjs` ; rationaliser breakpoints/palette ; sécuriser les lectures Socle | **À étudier** |
| **ARCH-04** | **Durcissements sur `codex/forecast-quotidien` (`cd1ef23` + `352e8af`)** | `scope.mjs` isolé, `inspect.mjs` dans `scopeOf`, `object-manager.mjs` (`tx.before`, `completeReference`, audit profond, contrôle runtime P4), analyse AST P3, bilan de clôture atomique, `BpmApi.saveCap` | Fusionné dans `main` (`3e0d3bc`) | **Fusionné** |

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
