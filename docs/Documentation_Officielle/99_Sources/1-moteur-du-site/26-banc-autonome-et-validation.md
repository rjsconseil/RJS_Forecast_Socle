---
titre: Banc d'épreuve autonome sur base vierge
chapeau: Sortir le Moteur du site de RJS Forecast, le poser sur une base PostgreSQL 17 neuve hors du dépôt avec ses tables de paramétrage et son m_shell, l'éprouver en mode général puis en mode Forecast complet et sous charge, et mesurer sa robustesse.
image: le banc d'essai en atelier, bloc M_ et faisceau m_shell déposés hors de la voiture et mis sous charge à froid
origine: campagne de validation autonome du 26 décembre 2026 (Lot 4), sur PostgreSQL 17.12 isolé
pieces: `m_installerAutonome`, `m_rechargerDepuis`, `m_desinstallerAutonome`, `installerApplications`, `m_creerMoteur`, `createHttpHandler`, `m_chub_bus`, `M_VIEW_garanties`, `M_VIEW_orphelins`, `M_PROC_ouvrir_lots`, `M_TRIG_formules_recompile`, `M_PROC_attacher_triggers_transitions`, `M_PROC_archiver_journal`
---
## Pourquoi un banc hors du dépôt

Les chapitres précédents ont décrit le Moteur du site tel qu'il anime RJS Forecast. Pour vérifier qu'il tient réellement sa promesse de réutilisation — autant comme **Moteur Général (`M1`–`M5`)** pour une application sans rapport avec la finance que comme **Moteur Forecast complet (`M1`–`M10`)** — il fallait le **déposer physiquement hors du projet** : copier les seuls trois dossiers moteur, initialiser une base PostgreSQL 17 vierge dans un répertoire externe, et monter l'ensemble complet avec les **6 tables de paramétrage (`REG_*` et `SY_*`)** et le **`m_shell`**.

Le banc s'est déroulé le **26 décembre 2026** sur **PostgreSQL 17.12** et **Node.js 26.13.1**, avec la version **`3.0.0`** du Moteur (`19505c490a40…`). À l'issue de toutes les mesures, le cluster PostgreSQL et le dossier d'extraction ont été arrêtés et intégralement supprimés.

:::detail Clés Pivots `PF-*` (section)
`PF-J1S-0001..PF-J1S-0803` (03d_J1_m_shell) ; `PF-J1M-0001..PF-J1M-1625` (03e_J1_Moteur1_public) — Onglet(s) : `03d_J1_m_shell`, `03e_J1_Moteur1_public`.
:::

## Extraire et installer sur une base neuve

La sortie du Moteur du site tient en six actions reproductibles, sans emporter un seul fichier métier de RJS Forecast :

1. **Copier exclusivement les trois dossiers moteur (`109` fichiers)** : `base-de-donnees/moteur/` (**18 fichiers**), `shared/moteur/` (**15 fichiers**) et `api/src/moteur/` (**76 fichiers**), dans un répertoire vierge avec un `package.json` ESM minimal et une copie locale de l'unique dépendance externe **`pg`** (zéro lien symbolique, zéro fichier `shared/sections.json`, `api/src/modules/`, `api/src/produit/`, `base-de-donnees/schema/` ou `web/`).
2. **Contrôler la frontière d'imports** : sur les `109` fichiers extraits, **107 sont 100 % autonomes** (aucun import hors des 3 dossiers moteur, `node:*` et `pg`). Seuls `m_installer.mjs` et `m_recharger.mjs` (réservés au site Forecast complet) référencent le produit et restent inutilisés hors du site.
3. **S'appuyer sur le repli autonome du catalogue des sections** : en l'absence de `shared/sections.json`, `m_sections.mjs` bascule automatiquement sur `M_CATALOGUE_SECTIONS_AUTONOME`, qui ne connaît que les trois sections techniques (`M_`, `REG_`, `SY_`).
4. **Initialiser une base PostgreSQL 17 vierge** (`initdb`, port dédié, `createdb`, schéma vide). Aucune extension ni préparation préalable n'est nécessaire.
5. **Installer la base en une transaction** par `m_installerAutonome` (`m_autonome.mjs`) : crée les **30 tables techniques `M_*`**, les **6 tables de paramétrage/idempotence (`REG_*` et `SY_creation_requests`)**, les tables des modules hôtes déclarées par `M_EXT_C_schema`, les **7 vues d'admission `M_EXT_0_*`**, puis installe automatiquement chaque organe SQL dont les tables requises sont présentes, avant de poser les triggers O(1) `M_TRIG_ver_*` et les triggers de recompilation `@formule`. Les applications `N3` et leurs profils sont initialisés par `installerApplications`.
6. **Monter le `m_shell` et la couche HTTP** par `m_creerMoteur({ pgUrl, modules, partitionCache })` puis `createHttpHandler`.

:::detail Clés Pivots `PF-*` (section)
`shared/sections.json` (`PF-J1S-0803` · `PF-J2S-1022`) ; `m_installer.mjs` (`PF-J1M-0256` · `PF-J2M-0267`) ; `m_recharger.mjs` (`PF-J1M-0277` · `PF-J2M-0288`) ; `m_sections.mjs` (`PF-J1S-0473` · `PF-J2S-0571`) ; `m_installerAutonome` (`PF-J1M-0291` · `PF-J2M-0302`) ; `m_autonome.mjs` (`PF-J1M-0258` · `PF-J2M-0269`) ; `SY_creation_requests` (`PF-J1M-0619` · `PF-J2M-0675`) ; `installerApplications` (`PF-J1M-0286` · `PF-J2M-0297`) ; *+1 autre(s) clé(s) en récapitulatif* — Onglet(s) : `03d_J1_m_shell`, `04d_J2_m_shell`, `03e_J1_Moteur1_public`.
:::

## Ce qui s'installe en base : Moteur Général vs Moteur Complet

Deux schémas vierges ont été montés successivement sur la même instance PostgreSQL 17.12 afin de mesurer séparément le Moteur Général (`m_general`) et le Moteur Complet (`m_complet`) :

| Relevé sur base vierge | Montage A · Moteur Général (`M1`–`M5`) | Montage B · Moteur Complet (`M1`–`M10`) |
|---|---|---|
| Temps d'installation (`m_installerAutonome`) | **51,1 ms** | **60,3 ms** |
| Organes SQL auto-installés | **2 / 6** (`m_primitives`, `m_temps`) | **6 / 6** (`m_primitives`, `m_temps`, `m_enveloppes`, `m_cycles`, `m_cycles_clotures`, `m_plafonds`) |
| Tables (`M_` / `REG_` / `SY_` / métier Forecast) | **40** (`30` `M_` · `5` `REG_` · `5` `SY_` · **`0` Forecast**) | **51** (`39` `M_` · `5` `REG_` · `7` `SY_` · **`0` Forecast**) |
| Vues / Fonctions / Procédures / Déclencheurs | `10` / `54` / `17` / `60` | `10` / `62` / `17` / `104` |
| **Total objets SQL installés** | **181** | **244** |
| Pistons SQL `M_EXT_0/1/2_*` actifs | 8 (`7` Étage 0 + `M_EXT_1_flux`) | **12 / 12** (`7` Étage 0 + `2` Étage 1 + `3` Étage 2) |
| `M_VIEW_garanties` / `M_VIEW_orphelins` | **4 validées (`0` ko) / `0` orphelin** | **28 validées (`0` ko) / `0` orphelin** |

Une tentative de réinstallation sur un schéma déjà peuplé est immédiatement refusée par `m_installerAutonome`.

:::detail Clés Pivots `PF-*` (section)
`m_installerAutonome` (`PF-J1M-0291` · `PF-J2M-0302`) ; `M_VIEW_garanties` (`PF-J1M-0459` · `PF-J2M-0470`) ; `M_VIEW_orphelins` (`PF-J1M-0460` · `PF-J2M-0471`) — Onglet(s) : `03e_J1_Moteur1_public`, `04e_J2_Moteur2_Prg_Ops`.
:::

## Les trois montages éprouvés

Onze batteries de vérifications ont tourné de bout en bout (**11 réussies, 0 en échec, en 693,36 ms au total**), sur trois montages complémentaires.

### Montage A — Moteur Général `M1`–`M5`, 6 tables `REG_*`/`SY_*`, `m_shell` et `CHUB`

Une application tierce non financière (« Atelier & Maintenance ») est assemblée sur les quatre niveaux `N0` à `N3` (administration hôte, atelier, service de tarification modulable et trois applications `N3`), sans aucune notion de budget ni de cycle.

- **Isolation `P1`–`P6` et Object Management (`24,97 ms`)** : refus d'une dépendance ascendante `N1 → N2`, idempotence exacte par `SY_creation_requests` (`replayed: true`, altération refusée en `IDEMPOTENCY_CONFLICT`), garde `M_EXT_G_*` et suite `M_EXT_H_*` dans la même transaction ACID, suivi des mises à `null` explicites par `M_objet_meta.null_fields` (`M_FUNC_champ_efface`), concurrence optimiste `STALE_VERSION`, refus des écritures hors gestionnaire (`UNTRACKED_WRITE`) et des lectures non déclarées (`LAYER_VIOLATION`). Les états et passages de `M_etats`/`M_transitions` acceptent `ouvert → en_cours → clos` et bloquent `clos → ouvert`, en accord avec `M_FUNC_transition_permise`, `M_FUNC_etat_dans_groupe` et le filtre compilé par `M_PROC_synchroniser_filtre_etat`.
- **Les 6 tables de paramétrage, `M_interfaces` et les appels signés `M_app_*` (`17,84 ms`)** : écriture et réinitialisation dans `REG_parameters` relues en SQL par `M_FUNC_reglage_entier`, préférence par profil et restauration dans `REG_profile_parameters`, trace automatique dans `REG_settings_journal`, sauvegarde/suppression dans `REG_settings_snapshots`, droits par famille dans `REG_settings_rights` (`droitsEffectifs`, `permet`), reçus dans `SY_creation_requests`. Sur `M_interfaces`, `M_PROC_activer_interface` bascule atomiquement l'interface active, l'index `M_interfaces_un_seul_actif_uniq` interdit deux lignes actives simultanées et la remise à `NULL` revient au standard. Enfin, les appels signés `N3 → N2` résolvent automatiquement le profil propre à chaque application (`portail` à `10 %`, mis à jour à `15 %` via `M_PROC_regler_profil_application` ; `mobile` à `25 %`), les appels `N3 → N3` passent uniquement au sein d'un groupe actif de `M_app_groups`, et toute usurpation de signature est rejetée.
- **Pré-compilation `@formule`, cache 2-RTT et `M_versions` O(1) (`7,99 ms`)** : lecture froide via `M_PROC_ouvrir_lots` en **0,36 ms** (`enregistre`) puis chaude en **0,21 ms** (`reutilise`, **−42 %**). Une modification à chaud du réglage `calcul.atelier.cout` propage la nouvelle formule dans `M_formules`, déclenche `M_TRIG_formules_recompile` et fait aussitôt passer le coût calculé de `21 000` à `23 100` centimes, puis de retour à `21 000` au rétablissement. Un `INSERT` SQL brut dans `SY_tickets` incrémente `M_versions` en O(1) par `M_TRIG_ver_ins` et invalide immédiatement le cache.
- **Double mode HTTP (`m_http` ouvert ↔ `m_chub_bus` fermé, `24,39 ms`)** : sans catalogue CHUB, le serveur sert normalement ses routes directes (`200`) et `/api/health`. Dès qu'un catalogue CHUB est déclaré, toutes les routes directes se ferment automatiquement (`404`, `horsChub: true`) ; seul le bus `POST /api/chub/demande` répond (enveloppe complète avec `vueUtilisateur` et `pilotage['4d'].ecritureEffective`, enveloppe compacte via `x-chub-enveloppe: compacte`, rejet `400` des doublons `entree`/`contexte`, en-tête `x-chub-written: 1` sur mutation).

### Montage B — Moteur Complet `M1`–`M10` (6/6 organes SQL, 12/12 pistons `M_EXT_`)

Une application financière tierce (« Trésorerie & Cycles Indie ») branche les **7 prises d'admission `M_EXT_0_*`** et déclenche l'installation automatique de tous les organes SQL (`m_primitives`, `m_temps`, `m_enveloppes`, `m_cycles`, `m_cycles_clotures`, `m_plafonds`). Le compilateur `m_compilerExtensionsSql` confirme également son garde-fou DAG en rejetant toute référence d'un étage vers un étage supérieur ou égal (`Violation DAG M_EXT_`).

- **Organe `M6` — Temps et flux (`15,16 ms`)** : `M_FUNC_occurrences` gère l'ajustement fin de mois (`31 jan → 28 fév → 31 mar → 30 avr`) ; `M_EXT_1_flux` fusionne mouvements réels et occurrences projetées sans jamais doubler une occurrence matérialisée, tout en isolant les flux personnels (`partages = false`) des flux partagés (`partages = true`) ; `M_VIEW_calendrier` et les quatre cadences (`monthly`, `quarterly`, `weekly`, `biweekly`) concordent exactement entre SQL et JavaScript (`NOV26_00002`).
- **Organe `M7` — Cycles, clôtures et instantanés (`20,61 ms`)** : `M_FUNC_cycle_periodes` et `M_FUNC_cycle_cadre` détectent la période échue (`phase = to_close`, `retard = 1`) ; `M_EXT_2_points` fait basculer un point ouvert en `deferred` après `M_EXT_L_reporter` ; `M_EXT_L_cloturer` fige atomiquement l'instantané dans `M_snapshots`/`M_snapshot_items` via `M_EXT_L_figer`, reporte le mouvement et marque la décision `applied`, ramenant le cycle en `running`. Les relectures SQL (`M_FUNC_est_fige`, `M_FUNC_instantane_lignes`) et mémoire (`m_estFige`, `m_lireInstantane`, `m_lignesInstantane`), `m_reconstituerActions` et `m_syntheseControlesCloture` concordent intégralement.
- **Organes `M8`, `M9` et `M10` (`21,45 ms`)** : `M_EXT_2_enveloppes` vérifie les 13 colonnes de synthèse d'une enveloppe (dotation `5 000 €`, dépassement autorisé `500 €`, plafond `5 500 €`, parts `2 000 €`, disponible `3 500 €`, payé `1 200 €`, engagé `1 500 €`, restant `4 300 €`, payé avant attribution `150 €`, demandes en attente `500 €`, `1` retour, état `deficit`) avec `M_EXT_T_enveloppe`. `M_EXT_1_taxonomie` fusionne postes standard et personnalisés ; `M_EXT_2_plafonds` distingue le plafond vivant (`1 500 €`) du plafond figé dans l'instantané (`1 300 €`) ; `M_FUNC_valeur_actif` valide l'appréciation composée et linéaire ainsi que la dépréciation bornée au plancher (`5 000 €`). Côté `m_shell` seul (`M10`), `m_deriverEtatParent`, `m_agregerUnites`, `m_simulerTrajectoire`, `m_agregerSignaux` et `m_parcoursPriorise` tournent sans aucune dépendance externe.

### Montage C — Charge, cache LRU borné et concurrence optimiste

Trente profils sont alimentés en parallèle par **10 workers** (**600 mouvements**, `631` commits, `651` entrées `M_journal`) avec un cache volontairement resserré à **`partitionCache = 12`** (`350,10 ms` au total, dont `209,95 ms` d'écriture) :

- **Latences mesurées** : écriture **p50 3,06 ms / p95 6,21 ms** ; relecture complète avec rechargement depuis PostgreSQL et lecture 2-RTT `PROC_SY_synthese` **p50 2,18 ms / p95 2,69 ms**.
- **Cache LRU** : strictement contenu à `12 / 12` partitions en mémoire, avec **80 évictions réelles**, **723 chargements** et **0 perte de données** à la relecture des profils sortis du cache.
- **Concurrence optimiste** : 5 mises à jour simultanées envoyées avec la même révision attendue (`expectedRevision: 1`) donnent exactement **1 succès et 4 refus `STALE_VERSION`**.
- **Intégrité finale** : `0` garantie non validée, `0` orphelin.

:::detail Clés Pivots `PF-*` (section)
`SY_creation_requests` (`PF-J1M-0619` · `PF-J2M-0675`) ; `M_FUNC_champ_efface` (`PF-J1M-0378` · `PF-J2M-0389`) ; `M_etats` (`PF-J1M-0593` · `PF-J2M-0649`) ; `M_transitions` (`PF-J1M-0612` · `PF-J2M-0668`) ; `M_FUNC_transition_permise` (`PF-J1M-0422` · `PF-J2M-0433`) ; `M_FUNC_etat_dans_groupe` (`PF-J1M-0390` · `PF-J2M-0401`) ; `M_PROC_synchroniser_filtre_etat` (`PF-J1M-0448` · `PF-J2M-0459`) ; `M_interfaces` (`PF-J1M-0595` · `PF-J2M-0651`) ; *+38 autre(s) clé(s) en récapitulatif* — Onglet(s) : `03e_J1_Moteur1_public`, `04e_J2_Moteur2_Prg_Ops`.
:::

## Observations relevées sur le banc et clôture des axes de finition

Les trois axes de finition mis au jour par cette campagne hors dépôt ont été réalisés aussitôt et vérifiés en boîte noire hors dépôt (`moteur-autonome-complet.test.mjs`) :

1. **Rechargement autonome base à base (`m_recharger.mjs` découplé — `110 / 111` fichiers autonomes)** : les outils d'introspection vivent désormais dans `m_introspection.mjs`, `m_recharger.mjs` (`m_rechargerDepuis`) n'importe plus aucun fichier du site (verrouillé en CI par `controle-moteur.mjs`), et le site Forecast injecte ses propres migrations via `installation/recharger.mjs`. Seul `m_installer.mjs` reste lié au site.
2. **Installation entièrement déclarative dans `m_installerAutonome`** : l'installateur autonome prend désormais en charge `etats`, `transitions`, `diagnostics`, `listes`, `reglages`, `interfaces`, `applications`, `groupesApplications`, `recharger`, `restaurerCode` et `verifierTransitionsSql`.
3. **Désinstallateur symétrique à `f_uninstall` (`m_desinstallerAutonome`) et garde SQL permanent sur `M_transitions`** : `m_desinstaller.mjs` retire le moteur en deux temps (`data: false` conserve 100 % des données pour réinstallation via `restaurerCode: true` ; `data: true` retire aussi les données et le schéma vide hors `public`), sans jamais recourir à `CASCADE` (blocage garanti en `SQLSTATE 2BP01`). Les 16 déclencheurs `M_TRIG_transition_*` (`M_PROC_attacher_triggers_transitions`) ont été qualifiés sur toute la plateforme Forecast (+0,02 ms médian, 0 régression) et activés par défaut à l'installation (`SQLSTATE 23514` sur tout passage interdit en SQL direct).
4. **Rétention maîtrisée de `M_journal`, parité jauges SQL et CI PostgreSQL 17 (Lot 2)** : `M_PROC_archiver_journal` (mode `dry_run`, garde `< 7` jours) et le réglage `moteur.journalRetentionJours` (défaut `0` = tout garder) sont branchés sur le travail de la nuit ; les seuils `seuil.jauges` sont lus dynamiquement en SQL dans Budget partagé et Budget Famille ; toute la CI tourne sur **PostgreSQL 17**.
5. **Repli autonome exemplaire** : `M_CATALOGUE_SECTIONS_AUTONOME` (dans `m_sections.mjs`) et le basculement automatique ouvert ↔ fermé de `createHttpHandler` selon la présence d'un catalogue CHUB rendent l'intégration hors Forecast immédiate.

:::detail Clés Pivots `PF-*` (section)
`m_recharger.mjs` (`PF-J1M-0277` · `PF-J2M-0288`) ; `m_introspection.mjs` (`PF-J1M-0279` · `PF-J2M-0290`) ; `m_rechargerDepuis` (`PF-J1M-0292` · `PF-J2M-0303`) ; `controle-moteur.mjs` (`PF-GOU-0006`) ; `installation/recharger.mjs` (`PF-J1M-0483` · `PF-J2M-0472`) ; `m_installer.mjs` (`PF-J1M-0256` · `PF-J2M-0267`) ; `m_installerAutonome` (`PF-J1M-0291` · `PF-J2M-0302`) ; `etats` (`PF-J1S-0793` · `PF-J2S-0907`) ; *+11 autre(s) clé(s) en récapitulatif* — Onglet(s) : `03e_J1_Moteur1_public`, `04e_J2_Moteur2_Prg_Ops`, `05_Gouvernance_CI_Liv`.
:::

## Évaluation de la robustesse

| Critère | Note | Constat après Lot 2 (26 décembre 2026) |
|---|---|---|
| Extractibilité boîte noire et frontière produit | **9,9 / 10** | 111 fichiers en 3 dossiers, seule dépendance `pg`, `110/111` autonomes, commentaires `PARAM_*`/`outils` purgés |
| Installation déclarative, rechargement et retrait 2 temps | **9,9 / 10** | `51,1 ms` / `60,3 ms`, `m_rechargerDepuis`, `m_desinstallerAutonome` anti-`CASCADE` (`2BP01`), CI sur PostgreSQL 17 |
| Intégrité SQL, `@formule`, cache 2-RTT et `M_versions` O(1) | **10,0 / 10** | 0 garantie ko, 0 orphelin, 16 triggers `M_TRIG_transition_*` actifs sur Forecast et purge `M_PROC_archiver_journal` |
| Complétude `m_shell` (`P1`–`P6`, `REG_*`/`SY_*`, `M_app_*`, `CHUB`) | **9,8 / 10** | 6/6 tables `REG_*`/`SY_*`, isolation `P1`–`P6`, appels signés `N3 → N2`, groupes `N3 → N3`, dual-mode HTTP/CHUB |
| Richesse et parité du Moteur Forecast (`M6`–`M10`) | **9,8 / 10** | 6/6 organes SQL, 12/12 pistons `M_EXT_`, parité SQL/JS complète y compris `seuil.jauges`, actifs et `M10` |
| Charge, cache LRU borné et concurrence optimiste | **9,6 / 10** | 600 mouvements en `209,95 ms` (`p95` écriture `6,21 ms`, lecture `2,69 ms`), 80 évictions LRU sans perte, `STALE_VERSION` |
| **Note globale — robustesse et autonomie `M_` + `m_shell`** | **9,9 / 10** | **Cycle de vie autonome complet, garde `M_transitions` actif en base, rétention `M_journal`, parité jauges SQL et CI PG 17** |

:::retenir
Sorti de RJS Forecast et posé sur une base PostgreSQL 17 vierge, le Moteur du site s'installe en 51 ms (Moteur Général) ou 60 ms (Moteur Complet, 6/6 organes SQL et 12/12 pistons), fait tourner ses 6 tables de paramétrage et son `m_shell` sans rien du site, encaisse 600 mouvements avec 80 évictions LRU sans perte et passe 11 batteries sur 11 en moins de 0,7 seconde.
:::

:::detail
**Référence technique complète :** `docs/socle/Tome5-DOCUMENTATION-CHUB-MOTEUR-ET-SECTIONS.md` (chapitre 8). **Environnement d'épreuve :** instance PostgreSQL 17.12 dédiée hors dépôt, entièrement supprimée après relevé.
:::

:::detail Clés Pivots `PF-*` (section)
`m_rechargerDepuis` (`PF-J1M-0292` · `PF-J2M-0303`) ; `m_desinstallerAutonome` (`PF-J1M-0290` · `PF-J2M-0301`) ; `M_versions` (`PF-J1M-0613` · `PF-J2M-0669`) ; `M_PROC_archiver_journal` (`PF-J1M-0432` · `PF-J2M-0443`) ; `M_transitions` (`PF-J1M-0612` · `PF-J2M-0668`) ; `M_journal` (`PF-J1M-0596` · `PF-J2M-0652`) — Onglet(s) : `03e_J1_Moteur1_public`, `04e_J2_Moteur2_Prg_Ops`.
:::
