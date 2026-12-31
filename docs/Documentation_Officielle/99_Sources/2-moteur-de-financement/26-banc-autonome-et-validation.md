---
titre: Banc d'épreuve autonome sur base vierge
chapeau: Sortir le moteur de RJS Forecast, le poser sur une base PostgreSQL neuve hors du dépôt, l'éprouver seul, branché sur un hôte étranger puis réduit à sa partie générale, et mesurer sa robustesse.
image: le banc d'essai en atelier, moteur déposé hors de la voiture et mis sous charge à froid
origine: campagne de validation autonome du 26 décembre 2026 (Lot 3), sur PostgreSQL 17.12 isolé
pieces: `f_install`, `f_uninstall`, `f_createEngine`, `f_assemble`, `f_controlSources`, `F_objects`, `F_VIEW_integrity`, `F_fingerprints`, `F_TRIG_recompile`
---
## Pourquoi un banc hors du dépôt

Les chapitres précédents ont décrit le moteur tel qu'il vit dans RJS Forecast. Pour prouver qu'il peut réellement partir dans une autre solution, il fallait le **déposer physiquement hors du projet** : copier uniquement le dossier `f_moteur/`, créer une instance PostgreSQL 17 vierge dans un dossier externe, et faire tourner le moteur sans un seul fichier de Forecast, sans le moteur `M_`, et sans le module N2 du site.

Le banc a été mené le **26 décembre 2026** sur **PostgreSQL 17.12** et **Node.js 26.13.1**, avec la version **`1.0.0+35f7a5e480e7`** du moteur. Une fois tous les relevés terminés, la base d'essai et le dossier d'extraction ont été arrêtés et entièrement supprimés.

Les nombres de ce chapitre sont ceux de ce jour-là. Depuis, le moteur a un peu grandi : deux tables, un piston, deux procédures et quatre leviers de plus, soit 129 objets au lieu de 124. Le chapitre 3 donne les nombres à jour.

## Extraire et installer sur une base neuve

La sortie du moteur tient en cinq actions reproductibles, sans aucune dépendance au reste de RJS Forecast :

1. **Copier le seul dossier `f_moteur/`** (67 fichiers : `f_control.mjs`, `shared/`, `base-de-donnees/`, `api/`) dans un répertoire neuf, avec un `package.json` ESM minimal et l'unique bibliothèque externe `pg`.
2. **Contrôler l'extraction** par `f_controlSources` (`f_control.mjs`) : les 67 fichiers passent à **0 anomalie** (préfixe `F_`/`f_` complet, aucun import hors du moteur et de `node:*`, aucun mot de Forecast, aucune fuite entre `F1`–`F5` et `F6`–`F10`, aucune pièce morte).
3. **Initialiser une base PostgreSQL 17 vide** (`initdb`, port dédié, `createdb`). Aucun schéma ni aucune extension préalable n'est nécessaire : le moteur crée lui-même son schéma `"Financement"`.
4. **Assembler et installer en une transaction** : `f_assemble({ providers, locale: 'fr' })` puis `f_install(client, { assembly, schema: 'Financement', sensors: true })`. Les **16 étapes** s'exécutent d'un bloc sous verrou consultatif exclusif en **62,6 ms**.
5. **Monter le moteur** par `f_createEngine({ assembly, pool, schema: 'Financement' })`. À la première connexion, le moteur contrôle `F_FUNC_version_code()` contre sa propre empreinte et vérifie `F_VIEW_integrity`.

## Ce qui s'installe en base

À l'issue des 16 étapes, le registre `F_objects` recense exactement **124 objets** dans le schéma `"Financement"`, avec **0 anomalie** dans `F_VIEW_integrity` :

| Sorte d'objet | Nombre | Contenu relevé |
|---|---|---|
| Tables | 29 | 13 tables techniques et catalogues (dont `F_objects`, `F_procedures`, `F_fingerprints`), 7 tables d'enveloppes, 4 boîtes d'entrée (`F_links`, `F_items`, `F_movements`, `F_series`), 5 tables de résultats `F_res_*` |
| Vues | 8 | Les 7 prises d'admission `F_EXT_0_*` et `F_VIEW_integrity` |
| Fonctions | 31 | Les 11 pistons `F_EXT_1` à `F_EXT_5`, 6 filtres d'états et 14 fonctions de calcul et de temps |
| Procédures | 11 | 6 procédures du noyau et les 5 lectures générées (`F_PROC_envelopes`, `items`, `abandonment`, `settlements`, `sources`) |
| Déclencheurs | 45 | `F_TRIG_recompile` sur les formules et 44 capteurs `F_TRIG_versions_*` |

Les catalogues d'usine chargent **7 réglages** (`F_settings`), **22 formules** (`F_formulas`), **45 états** (`F_states`), **20 transitions** (`F_transitions`), **11 traitements** (`F_treatments`) et **5 lectures** (`F_procedures`). Une seconde exécution de `f_install` détecte la même empreinte et ne touche à rien (`changed: false`) ; une remise à niveau forcée (`force: true`) reconstruit vues, fonctions et procédures sans perdre une seule ligne de données.

## Les trois montages éprouvés

Dix batteries de vérifications ont tourné de bout en bout (**10 réussies, 0 en échec, en 846,5 ms au total**), sur trois montages volontairement différents.

### Montage 1 — Le moteur seul, sans module N2

Le moteur tourne directement sur sa propre base (`f_createEngine({ pool })`), piloté par ses **24 leviers** (dont **23 exposés sur des adresses neutres** via `services.handle`, plus `F_EXT_L_mutate` interne).

- **Cycle de vie complet et boîtes d'entrée (`65,0 ms`)** : refus d'ouverture à 0 €, ouverture à 1 000 € étalés sur 5 périodes (`projectKind: 'investment'`), idempotence (rejeu exact `replayed: true`, contenu altéré refusé en `IDEMPOTENCY_CONFLICT`), versement des données externes par `POST /feed` (`links`, `items`, `movements`, `series`), exclusion comptable d'une dépense antérieure (`paidBeforeAllocationCents`), demande dépassant le disponible basculée en `awaiting-life` puis accordée en dépassement, retour programmé puis déclenché, facturation en fin de période, libération (`released`), reprise, abandon vérifiant l'identité stricte entre l'aperçu `abandonPreview` et `abandonment`, seconde reprise puis clôture terminale (`closed`) refusant toute reprise ultérieure.
- **Multi-sources et 7 réglages (`31,8 ms`)** : enveloppe financée par deux sources (`600 €` cycle et `400 €` patrimoine), activation des 7 réglages dynamiques (`allowZeroAllocation`, mode `covered`, dépassements concurrents, `billingMode: none`, `releaseOnInactive`, `horizonDays`) ; vérification que l'enveloppe ouverte auparavant **conserve ses règles d'ouverture figées** dans `F_envelope_rules`.
- **Cache 2-RTT et recompilation à chaud (`21,4 ms`)** : lecture froide mesurée à **2,50 ms**, lecture chaude servie depuis `F_fingerprints` / `F_res_*` à **1,54 ms** (**−38 %**) ; modification à chaud de `envelopes.ceiling` via `PUT /formulas/envelopes.ceiling`, déclenchement automatique de `F_TRIG_recompile`, répercussion immédiate en cascade sur `ceilingCents` et `remainingCents`, puis retour exact à la formule d'usine.
- **Partage et concurrence optimiste (`17,4 ms`)** : deux mises à jour concurrentes sur la même révision (`expectedRevision: 1`) donnent exactement 1 succès et 1 refus `STALE_VERSION` ; une enveloppe partagée (`openShared`, `shared: true`) reste strictement invisible aux lectures personnelles tout en acceptant dotations et décisions de groupe.
- **Charge et volume (`385,2 ms`)** : **20 profils × 25 enveloppes = 500 enveloppes** (`507` en base), **1 000 mouvements** versés et **525 entrées** au journal créés par **10 workers en parallèle**, avec lectures froides puis chaudes. Latences mesurées : écriture **p50 6,36 ms / p95 7,91 ms**, lecture **p50 8,57 ms / p95 12,49 ms**, **0 anomalie** à `GET /integrity`.

### Montage 2 — Branché sur les tables d'un hôte étranger + mini-relais N2

Un hôte tiers (« Atelier BTP ») crée son propre schéma `atelier_hote` (3 tables `chantiers`, `lots`, `depenses`), le raccorde via `F_EXT_sql`, renomme le vocabulaire de source via `F_EXT_T_vocabulary` (`tresorerie`), pose une garde `F_EXT_G_*` et une suite `F_EXT_H_*`, et place devant le moteur un mini-relais N2 de quelques lignes (`88,2 ms`).

- La garde de l'hôte bloque une dotation excessive et sa suite trace l'ouverture dans la même transaction.
- `POST /feed` est refusé (`FORBIDDEN_BY_RULE`) sur un bus déjà branché par `F_EXT_sql`.
- Un `INSERT` SQL brut directement dans `atelier_hote.depenses` déclenche aussitôt le capteur `F_TRIG_versions_insert` posé par `f_install` sur la table de l'hôte et invalide le cache sans aucun appel au moteur.

### Montage 3 — La partie générale `F1`–`F5` seule, un organe `F11` et le retrait propre

Le moteur est monté avec uniquement `F_GENERAL_ORGANS` (`F1`–`F5`) et un organe tiers `F11` (« Subventions », sans aucune enveloppe) dans un schéma `"Subventions"`, puis démonté progressivement (`66,0 ms`).

- **0 table d'enveloppe** n'est créée ; la formule `@formula(grants.remaining)` de `F11` se compile et s'évalue en SQL exactement comme les organes natifs.
- **Protection anti-`CASCADE` prouvée** : une vue hôte créée sur `F_EXT_1_grants` bloque net `f_uninstall` (`SQLSTATE 2BP01`) tant qu'elle existe.
- **Retrait en deux temps** : `f_uninstall({ data: false })` retire tout le code moteur en préservant **100 % des lignes de `F_grants`** ; une réinstallation `f_install` les retrouve intactes ; `f_uninstall({ data: true })` efface ensuite les données et supprime automatiquement le schéma `"Subventions"` (0 résidu dans `pg_namespace`).

### Comparaison croisée chiffrée (chapitre 25)

Sur un scénario de référence complet (enveloppe 1 500 €, deux sous-éléments 800 € et 500 €, 450 € payés, 300 € à payer, dépassement autorisé 200 €), les **14 indicateurs clés** renvoyés par le moteur autonome (`allocationCents`, `initialAllocationCents`, `approvedOverrunCents`, `billedOverrunCents`, `ceilingCents`, `sharesCents`, `availableCents`, `engagedCents`, `paidCents`, `remainingCents`, `toPayCents`, `uncommittedCents`, `state`, `deficit`) concordent **au centime près (0 écart)** avec la spécification attendue des fonctions `FUNC_FN_*`.

## Observations relevées et suites apportées au Lot 1

Les cinq constats relevés sur le banc initial ont tous été traités dans la foulée au Lot 1 (`26 décembre 2026`) et verrouillés en CI :

1. **Grammaire assouplie des pistons SQL (`f_macros.mjs`)** : `F_PISTON` accepte désormais `TABLE(`, `TABLE (`, les en-têtes multi-lignes et `SETOF "F_…"` / `SETOF <type>`.
2. **Injection de `{ fail, error }` dans les gardes externes (`f_objects.mjs`)** : toute garde `F_EXT_G_*` reçoit `fail` et `error` dans son 4e argument, permettant de lever une erreur typée via `F_EXT_T_error` sans importer l'interne de `f_moteur`.
3. **Repli explicite de `locale` (`f_assembly.mjs`)** : `F_DEFAULT_LOCALE`, `F_SUPPORTED_LOCALES` et `f_resolveLocale()` normalisent les codes régionaux et signalent `localeFallback: true` lorsqu'une langue non supportée replie sur l'anglais.
4. **Exploitation 100 % autonome renforcée** : `F_setting_history` (et `listSettingHistory`) historise les changements de réglages ; `F_PROC_purge_journal` (et `storage.purgeJournal`) purge `F_journal` selon une rétention paramétrable (défaut 30 jours, garde-fou `>= 1` jour).
5. **Bascule effective de Forecast & suite CI dédiée** : le schéma `"Financement"` est désormais la source unique des calculs d'enveloppes de Forecast (`base-de-donnees/installation/financement.mjs`, `10-financement-fn.sql` réduit à un adaptateur mince) et les deux garde-fous CI `f-moteur-autonome-ci.test.mjs` et `f-equivalence-croisee.test.mjs` tournent à chaque PR.

## Évaluation de la robustesse

| Critère | Note | Constat consolidé (après Lot 1) |
|---|---|---|
| Extractibilité boîte noire et zéro fuite | **10 / 10** | 67 fichiers, dépendance `pg`, `f_controlSources` à 0, suite CI boîte noire dédiée |
| Installation, mise à niveau et retrait | **9,8 / 10** | Intégrée à `installer()`, `base:mettre-a-jour` et `base:verifier` ; `f_uninstall` sans résidu |
| Intégrité SQL, calculs, formules et cache | **10 / 10** | Source unique en production (`"Financement"`), 5/5 lectures au centime près en CI |
| Extensibilité (`F1`–`F5`, `F11+`, `F_EXT_*`) | **9,8 / 10** | `F_PISTON` souple, `{ fail, error }` dans `F_EXT_G_*`, `localeFallback` explicite |
| Charge et concurrence | **9,6 / 10** | 500 enveloppes en `380,7 ms`, `STALE_VERSION` exact, graphe O(1) inter-schémas |
| Autonomie d'exploitation (réglages, journal) | **9,6 / 10** | `F_setting_history` + `listSettingHistory`, `F_PROC_purge_journal` + `purgeJournal` |
| **Note globale — robustesse et autonomie `F_`** | **9,8 / 10** | **Extrait sans perte et basculé en production dans Forecast (progression 9,4 → 9,8)** |

:::retenir
Sorti de Forecast et posé sur une base PostgreSQL 17 vierge, le Moteur de Financement s'installe en 63 ms, encaisse 500 enveloppes en moins de 0,4 seconde, se branche sur des tables étrangères, se démonte sans laisser de trace, et concorde au centime près sur les 14 chiffres clés.
:::

:::detail
**Référence technique complète :** `docs/socle/Tome11-DOCUMENTATION-MOTEUR-FINANCEMENT.md` (chapitre 7). **Environnement d'épreuve :** instance PostgreSQL 17.12 dédiée hors dépôt, entièrement supprimée après relevé.
:::
