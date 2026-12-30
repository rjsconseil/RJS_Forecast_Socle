# Étude de Faisabilité — Alignement du Moteur de Financement (`f_moteur/`) sur le Pivot Moteur Autonome (Option B)

> **Référence** : `RJSF-MA-01` (Étude de Faisabilité · Travail `98_Travail/Moteurs_Autonomes/`)  
> **Date** : 30 décembre 2026 · **Auteur** : Architecture RJS Forecast  
> **Prérequis livrés & prouvés** :
> 1. Pivot générique [`shared/moteurs-autonomes/`](../../../../shared/moteurs-autonomes/pivot-serveur-http.mjs) (`rjs-moteur-autonome-v1`) + Service Autonome `2IAM` ([`scripts/serveur-2iam.mjs`](../../../../scripts/serveur-2iam.mjs), `:3430`) prouvé **100 % agnostique des Jambes 1 & 2** ([`2iam-pivot-autonome-option-b.test.mjs`](../../../../api/test/2iam-pivot-autonome-option-b.test.mjs)).
> 2. **Détachement préalable exécuté (30/12/2026)** : le Moteur de Financement (`f_moteur/`, `"Financement"`) est **détaché de la Jambe 2** (`"Program"` + `"Operations"`, `:3420` — `0` module `financement`/`budget`/`patrimoine`, `0` trigger `TRIG_AFT_FN_miroir_%`, `0` ligne `j2::`) et laissé **100 % dédié à la Jambe 1** (`"public"`, `:3410`) pour simplifier la préparation de son passage en moteur complètement autonome sur le Pivot.

---

## 1. Synthèse exécutive & Verdict

**Verdict : OUI, l’alignement du Moteur de Financement sur le Pivot Moteur Autonome (`rjs-moteur-autonome-v1`) est réalisable — mais en Architecture Hybride (Scénario 2), PAS par suppression brutale du couplage SQL intra-transactionnel (Scénario 1).**

| Scénario étudié | Faisabilité V2 | Impact Gel Jambe 1 (`1 381` fich.) | Atomicité ACID & Perf | Recommandation |
| :--- | :---: | :---: | :---: | :---: |
| **Scénario 1 · Extraction 100 % HTTP pure** (suppression `10-financement-fn.sql` + `modules/financement/`) | ❌ Lourde & risquée | **Majeur (~35 fichiers scellés)** | ⚠️ Perte ACID native (Saga obligatoire) · Latence ×5 à ×15 | **À éviter en V2** |
| **Scénario 2 · Hybride « Double Façade : Pivot HTTP `:3440` + Pistons SQL `F_EXT_*` »** | ✅ **Immédiate** | **ZÉRO (`0` fichier scellé touché)** | ✅ **100 % ACID conservé · `< 2 ms` 2-RTT conservé** | **⭐ RECOMMANDÉ (V2 → V3)** |
| **Scénario 3 · Micro-service Financement multi-bases PG (Saga/Outbox)** | ⏳ Horizon V3+ | Majeur (refonte V3) | Éventuelle cohérence (Outbox) | **Uniquement si DB séparée** |

---

## 2. Ce qui est DÉJÀ livré avec le Pivot Moteur Autonome (`rjs-moteur-autonome-v1`)

L’implémentation de l’**Option B pour `2IAM`** a volontairement été conçue dès le départ comme un **Pivot générique réutilisable pour tout moteur hors-jambe** :

1. **Contrat universel** ([`shared/moteurs-autonomes/contrat-pivot.mjs`](../../../../shared/moteurs-autonomes/contrat-pivot.mjs)) : tout moteur déclare `{ id, moteurId, nom, version, schemaDefaut, portDefaut, domaine, demandes, monter() }` et émet automatiquement l’enveloppe CHUB canonique (`protocole: "1.0.0"`, `vueUtilisateur`, `pilotage`, `donnees`).
2. **Serveur HTTP Pivot agnostique** ([`shared/moteurs-autonomes/pivot-serveur-http.mjs`](../../../../shared/moteurs-autonomes/pivot-serveur-http.mjs)) : porte l’authentification **SSO HMAC stateless** (`m_auth.mjs`, même cookie `rjs_session` que J1/J2, zéro accès à `SY_users`), garde CSRF `Origin`, propagation `AsyncLocalStorage`, anti-boucle `maxHops`, sonde `/api/health` + `/api/moteur/info` et bus `POST /api/chub/demande`. **Zéro ligne spécifique à `2IAM`**.
3. **Topologie & Dispatcheur Bi-CHUB dynamiques** ([`shared/exploitation/topologie-plateforme.mjs`](../../../../shared/exploitation/topologie-plateforme.mjs), [`scripts/dispatcheur-bi-chub.mjs`](../../../../scripts/dispatcheur-bi-chub.mjs)) : le bloc déclaratif `moteursAutonomes` dans [`api/data/plateforme-topologie.json`](../../../../api/data/plateforme-topologie.json) route automatiquement tout moteur déclaré (par nom de demande `CHUB.*`, préfixe, route `/api/m/<id>/*` ou en-tête `x-rjs-moteur: <id>`) et l’intègre dans `/healthz`.
4. **Preuve de réutilisabilité exécutée** : `OPTION B-1` a branché un 2ᵉ moteur indépendant (`demo-pivot`) en **20 lignes** sans toucher ni au Pivot ni au Dispatcheur ; `OPTION B-2` a prouvé `2IAM` fonctionnant avec **Jambe 2 éteinte** (BPM Jambe 1 100 % OK), **Jambe 1 éteinte** (Forge Jambe 2 100 % OK) et en **Bi-Jambe `3/3` healthy**.

---

## 3. Audit factuel des écarts entre `2IAM` (`2m_moteur/`) et `Financement` (`f_moteur/`)

Les deux moteurs partagent déjà la même discipline de boîte noire autonome hors-jambe :
- **`2m_moteur/`** : `73` fichiers autonomes, schéma PG 17 unique `"2IAM"`, `0` import hôte (`controle:moteur2iam` = `0` anomalie).
- **`f_moteur/`** : `65` fichiers autonomes, schéma PG 17 unique `"Financement"`, `0` import hôte (`controle:moteur` = `0` anomalie).

**En revanche, leur mode d’interaction avec les applications métier est fondamentalement différent** :

| Axe d’analyse | Moteur `2IAM` (`2m_moteur/`) | Moteur de Financement (`f_moteur/`) |
| :--- | :--- | :--- |
| **Position par rapport à CHUB** | **EN AMONT** de CHUB (appelle CHUB en HTTP comme un navigateur) | **EN AVAL / INTRA-MOTEUR** (appelé *pendant* une transaction ou une requête SQL de Budget, BPM, Famille, Gouvernance) |
| **Transactions SQL partagées avec l’hôte** | **Aucune (`0`)** — ses écritures vivent exclusivement dans `"2IAM"` | **Fortes** — `budget/funding-commands.mjs`, `mon-projet-de-vie/index.mjs` (clôture/étalement) et `famille/index.mjs` (`ouvrirPartage`) mutent `M_envelopes`, `F_envelopes`, `M_entries`, `CL_cycles` dans **la même transaction ACID** (`om.command(tx)`) |
| **Jointures SQL 2-RTT avec l’hôte** | **Aucune (`0`)** | **5 fonctions SQL clés** (`10-financement-fn.sql` : `FUNC_FN_enveloppes`, `ventilations`, `sources`, `abandon`, `reglements` → `"Financement"."F_EXT_*"`), consommées par `11-budget.sql`, `14-projet-de-vie.sql`, `15-projets-finances.sql`, `20-famille.sql` |
| **Callbacks synchrones hôte → moteur** | **Aucun** (transport HTTP amont `2M_EXT_T_host`) | **2 points d’extension synchrones** : `financementTargets` (`mon-projet-de-vie`, `famille` — `ops-gouvernance` détaché de la Jambe 2) et `financementPeriod` (`mon-projet-de-vie/project-figures.mjs`) |
| **Surface CHUB directe** | `8` demandes protocole/cartographie autonomes | **`16` demandes `CHUB.FINANCEMENT.*`** (`api/src/produit/chub-catalogue.mjs` L.214–229 : `CIBLES`, `ENVELOPPES.*`, `DEMANDES.*`, `DEPASSEMENTS.*`, `RETOURS.*`) |
| **Statut Gel Jambe 1** | `0` fichier dans le Gel Jambe 1 | **100 % des consommateurs Jambe 1 scellés** (`api/src/modules/financement/`, `10-financement-fn.sql`, `budget/`, `mon-projet-de-vie/`, `famille/`, `financer/`) |

---

## 4. Analyse approfondie des 3 scénarios d’alignement

### Scénario 1 — Extraction 100 % HTTP pure (suppression du module N2 `financement` dans J1 & J2)

- **Principe** : supprimer `api/src/modules/financement/` et `10-financement-fn.sql`, déplacer 100 % des lectures/écritures de financement sur un serveur `:3440`, et faire appeler `:3440` en HTTP par `budget`, `mon-projet-de-vie`, `famille` et `ops-gouvernance`.
- **Obstacles bloquants mis en évidence par l’audit du code** :
  1. **Rupture de l’atomicité ACID** : lors d’une clôture de cycle (`mon-projet-de-vie/index.mjs:352`), d’un dépassement (`budget/funding-commands.mjs:148`) ou d’une ouverture d’enveloppe partagée (`famille/index.mjs:46`), une panne ou erreur de validation entre `:3410` et `:3440` laisserait la base dans un état incohérent sans écrire une couche **Saga / Outbox / compensation**.
  2. **Dégradation sévère des performances** : les écrans BPM (`reads-outlook.mjs`, `reads-register.mjs`, `project-reads.mjs`) lisent `fnEnveloppes` + `fnVentilations` + `fnReglements` dans le même lot SQL **2-RTT** (`< 3 ms` total). Remplacer ces `JOIN` SQL par des appels HTTP inter-processus casserait le modèle 2-RTT et les budgets de charge haute volumétrie (`charge:haute`).
  3. **Explosion du Gel Jambe 1** : nécessiterait de modifier `~35` fichiers scellés (`financement/`, `10-financement-fn.sql`, `11-budget.sql`, `14-projet-de-vie.sql`, `15-projets-finances.sql`, `20-famille.sql`, `budget/`, `mon-projet-de-vie/`, `famille/`).
- **Conclusion Scénario 1** : **non pertinent en V2** — on sacrifierait ACID, 2-RTT et Gel Jambe 1 pour zéro gain fonctionnel.

---

### Scénario 2 — Architecture Hybride « Double Façade : Pivot HTTP `:3440` + Noyau SQL `F_EXT_*` » ⭐ **(RECOMMANDÉ)**

- **Principe** : tirer parti du fait que **les données et les calculs de Financement vivent déjà dans un schéma PG 17 unique et isolé `"Financement"`**. On conserve intacte l’autoroute SQL interne (`F_EXT_*` / `PROC_FN_*` / `tx` ACID) pour les gestes composites intra-jambe, **ET** on branche le **Pivot Moteur Autonome (`rjs-moteur-autonome-v1`)** devant `"Financement"` sur un service dédié **`scripts/serveur-financement.mjs` (`:3440`)** !

```text
                        ┌─────────────────────────────────────────┐
                        │     Dispatcheur Bi-CHUB  (:3400)        │
                        │   plateforme-topologie.json (v2)        │
                        └──┬──────────────┬──────────────┬────────┴──────────┐
                           │              │              │                   │
                 ┌─────────▼───┐   ┌──────▼──────┐  ┌────▼─────────────┐  ┌──▼───────────────────┐
                 │  CHUB #1    │   │  CHUB #2    │  │ Pivot Autonome   │  │ Pivot Autonome       │
                 │  Jambe 1    │   │  Jambe 2    │  │ Moteur 2IAM      │  │ Moteur Financement   │
                 │  (:3410)    │   │  (:3420)    │  │ (:3430 · LIVE)   │  │ (:3440 · Scénario 2) │
                 │  BPM/Fam.   │   │  Forge/Exp  │  │ 8 CHUB.2IAM.*    │  │ 16 CHUB.FINANCEMENT.*│
                 └──────┬──────┘   └──────┬──────┘  └────────┬─────────┘  └──────────┬───────────┘
                        │  ACID SQL 2-RTT │  (Financement    │                       │
                        │  (F_EXT_* J1)   │   détaché J2)    │                       │
                        ▼                 ▼                  ▼                       ▼
                 ┌─────────────┐   ┌─────────────┐  ┌─────────────────┐   ┌──────────────────────┐
                 │  "public"   │   │ "Program"+  │  │  SSOT "2IAM"    │   │  SSOT "Financement"  │
                 │  (M_ #1)    │   │ "Operations"│  │  (31 tables)    │   │  (11 pistons F_EXT_) │
                 └─────────────┘   └─────────────┘  └─────────────────┘   └──────────────────────┘
```

- **Ce que le Service Autonome Financement (`:3440`) prend en charge sur le Pivot générique** :
  1. **Phase 2A (Zéro risque, `0` touche au Gel Jambe 1 — ~1 jour)** :
     - Création de `shared/moteurs-autonomes/adaptateur-financement.mjs` + `scripts/serveur-financement.mjs` (`:3440`), déclaré dans `plateforme-topologie.json` sous `moteursAutonomes.financement`.
     - Exposition autonome hors-jambe des **lectures, simulations et audits du Moteur de Financement** directement sur `"Financement"."F_EXT_*"` :
       - `CHUB.FINANCEMENT.ENVELOPPES.LISTER` / `DETAIL.LIRE` (multi-scope : `public` ou `j2::`, sélectionnable par `scope` / `prefixe`),
       - `CHUB.FINANCEMENT.SANTE.LIRE` (`F_VIEW_integrity`, comptage enveloppes/ventilations/dépassements),
       - Simulations pures de financement (étalement, couverture, abandon prévisionnel) utilisables par **n’importe quelle application externe, par `2IAM`, ou par l’admin même si J1 ou J2 est coupée**.
  2. **Phase 2B (Transfert progressif des `16` demandes `CHUB.FINANCEMENT.*` autonomes — V2.x / V3)** :
     - Les demandes autonomes ne touchant que les objets `F_*` (création/modification/clôture/demandes/dépassements/retours d’une enveloppe qui ne déclenche pas de mouvement bancaire `M_entries`) peuvent basculer directement sur `:3440` (avec miroir synchrone ou lecture directe `"Financement"`), tandis que les opérations composites (`budget/funding-commands.mjs` qui créent simultanément une écriture comptable `M_entries` + une ventilation `F_*`) restent atomiques côté jambe consommatrice.
- **Bénéfices majeurs du Scénario 2** :
  - **Symétrie opérationnelle parfaite** : `2IAM` (`:3430`) et `Financement` (`:3440`) tournent tous les deux sur le **même Pivot `rjs-moteur-autonome-v1`**, supervisés par le même `/healthz` (`4/4` upstreams), le même SSO HMAC et le même routage `moteursAutonomes` dans `plateforme-topologie.json` !
  - **Zéro touche au Gel Jambe 1 (`1 381 / 1 381` intact)** en Phase 2A.
  - **Zéro perte de performance** (`< 2 ms` 2-RTT conservé sur BPM/Famille/Budget) et **zéro compromis ACID**.
  - **Ouverture externe immédiate** : un projet tiers (ou un outil d’exploitation / IA) peut consommer le Moteur de Financement en pur HTTP via `:3400` / `:3440` sans démarrer ni BPM ni Jambe 1 !

---

### Scénario 3 — Micro-service Financement physiquement isolé sur sa propre base PG 17 (Horizon V3+)

- **Quand y aller** : uniquement si l’architecture cellulaire (100k+ utilisateurs) exige de séparer physiquement le cluster PostgreSQL de `"Financement"` de celui des jambes.
- **Coût architectural** : nécessite un bus d’événements transactionnel (**Outbox PG 17**), des **Sagas de compensation** (abandon / clôture / dépassement), la suppression des `JOIN` cross-schéma `10-financement-fn.sql` au profit de projections locales matérialisées, et une réouverture complète du Gel Jambe 1.

---

## 5. Feuille de route recommandée (si validation du Scénario 2)

| Lot | Périmètre exact | Fichiers | Impact Gel J1 |
| :---: | :--- | :--- | :---: |
| **F-Pivot 1** | `adaptateur-financement.mjs` + `scripts/serveur-financement.mjs` (`:3440`) sur le Pivot `rjs-moteur-autonome-v1` : lectures `F_EXT_*`, santé `F_VIEW_integrity`, simulations pures & préfixage agnostique (`public` / `j2::` / externe) | `3` fichiers neufs + `plateforme-topologie.json` + `start.mjs` | **`0`** |
| **F-Pivot 2** | Test automatisé `financement-pivot-autonome.test.mjs` prouvant : `Financement` `:3440` sert les simulations/lectures avec J1 éteinte, avec J2 éteinte, et en `4/4` (`J1 + J2 + 2IAM + Financement`) | `1` fichier test | **`0`** |
| **F-Pivot 3 (V3)** | Bascule sélective des mutations `CHUB.FINANCEMENT.*` purement enveloppes vers `:3440` lors de l’ouverture de la V3 (hors gestes composites `M_entries` qui restent ACID) | Modules N2 `financement` | Ouverture V3 maîtrisée |

---

## 6. Conclusion & Réalisation **Option 3A** (livrée et prouvée le 30/12/2026)

Le Pivot générique **`rjs-moteur-autonome-v1`** livré avec `2IAM` (`:3430`) accueille désormais le **Moteur Autonome de Financement (`:3440`)** en **Option 3A (fusion Scénario 2 + Scénario 3 hermétique)**, conformément aux 3 règles d’or validées en architecture :

1. **Entrées statiques standardisées** : le schéma `"Financement"` est **100 % hermétique** (`F_EXT_sql: []`, `sensors: true`, **`0` dépendance `pg_depend`** vers `"public"`, `"Program"` ou tout autre schéma). Les applications appelantes alimentent uniquement les boîtes d’entrée standardisées du moteur (`F_links`, `F_movements`, `F_series`, `F_items`, `F_setting_values`, `F_formula_values`) au format contractuel du moteur (via `POST /feed/batch`, `CHUB.MOTEUR_FINANCEMENT.ENTREES.ALIMENTER` ou le pont client côté hôte `PROC_FN_sync_*`).
2. **Traitements 100 % confinés dans `"Financement"`** : l’ensemble des 12 pistons compilés (`F_EXT_1..5_*`, dont `F_EXT_4_item_balances`), compteurs `F_versions`, empreintes `F_fingerprints` (avec isolation `shared = true|false`) et procédures `F_PROC_open_batch` s’exécutent exclusivement dans `"Financement"`. Le moteur accepte aussi des **calculs éphémères par paramètres directs** (`CHUB.MOTEUR_FINANCEMENT.CALCULER` avec `inputs` sans `persist`, annulés par `ROLLBACK` sans polluer les boîtes persistées).
3. **Sorties standardisées sur les 6 tables `F_res_*`** : `F_res_envelopes`, `F_res_items`, `F_res_balances`, `F_res_sources`, `F_res_abandonment`, `F_res_settlements` sont exposées à la fois en SQL (consommées directement par Jambe 1 via [`10-financement-fn.sql`](../../../../base-de-donnees/objets/10-financement-fn.sql)) et en HTTP pur via le serveur autonome [`scripts/serveur-financement.mjs`](../../../../scripts/serveur-financement.mjs) (`:3440`, `6` demandes `CHUB.MOTEUR_FINANCEMENT.*` via [`f_moteur/f_shell/f_shell.mjs`](../../../../f_moteur/f_shell/f_shell.mjs)).
4. **Isolation d’exploitation & maintien de la coexistence Bi-Jambe** : Jambe 1 (`:3410`) et Jambe 2 (`:3420`) tournent simultanément en mode nominal `bi-jambe` aux côtés de `2IAM` (`:3430`) et `Financement` (`:3440`) derrière le Dispatcheur Bi-CHUB (`:3400`, `/healthz` = **`4/4` healthy**). La variable `SOCLE_PG_URL_FINANCEMENT` permet de basculer `"Financement"` sur une base PostgreSQL dédiée, et l’arrêt / réinstallation / redémarrage à chaud de `:3440` s’effectue **sans couper ni Jambe 1 ni Jambe 2** (prouvé par [`api/test/financement-autonome-3a.test.mjs`](../../../../api/test/financement-autonome-3a.test.mjs)).
