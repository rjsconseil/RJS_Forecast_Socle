# Jambe 1 · Moteur 1 (`M_` #1 · Schéma PostgreSQL 17 `"public"`)

> **Clé Pivot de l’élément** : `PF-J1M-0001` .. `PF-J1M-1625` (onglet Excel : `03e_J1_Moteur1_public` dans `00_PILOTAGE-REVUE-PLATEFORME-FORECAST.xlsx`)  
> **Position dans l’architecture** : Jambe 1 · Socle bas (Moteur du site #1 · `"public"` · Moteur Financement exclu)  
> **Périmètre** : Tout le noyau JS `M_` (stockage, SGBD `#fastPool` + requêtes préparées PG 17, OM, cycles, lectures, installateur Option 3A) + les objets SQL PostgreSQL 17 live dans `"public"` (**129 tables** incluant `M_materialisation_exclusions`, 10 vues, **394 routines** incluant `M_PROC_regler_materialisation`, `M_FUNC_materialisation_active` et `M_FUNC_trig_version_parent_{ins,upd,del}`, 360 triggers, **298 index**, PR `#358`).
> **Inventaire** : **63 fichiers** (56 code/config · 7 SQL) · **573 objets & fonctions code** · **objets SQL PostgreSQL 17 live** (`129` tables · `10` vues · `271` fonctions · `123` procédures · `360` triggers · `298` index).

| Catégorie SQL live (`"public"`) | Quantité PG 17 live | Notes Option 3A Financement (`:3440`) & Volumétrie PR `#358` |
| :--- | ---: | :--- |
| Tables (`M_*`, `SY_*`, `REG_*`, `MP_*`, `MB_*`, `MQ_*`, `PT_*`, `CL_*`, `FN_*`, `FB_*`, `AA_*`, `*_res_*`) | **129** | `+M_materialisation_exclusions` (PR `#358`) ; boîtes d’entrée Financement synchronisées vers `"Financement"` (`:3440`) |
| Vues SQL (`M_EXT_0_*`, `M_VIEW_*`) | **10** | 0 dépendance SQL externe (`externalViewDeps = 0`) |
| Fonctions SQL (`M_FUNC_*` + `FUNC_*`) | **271** | `+M_FUNC_materialisation_active`, `+M_FUNC_trig_version_parent_{ins,upd,del}` (PR `#358`), `+20 FUNC_FN_trig_sync_*` Option 3A |
| Procédures SQL (`M_PROC_*` + `PROC_*`) | **123** | `+M_PROC_regler_materialisation` (PR `#358`), `+8 PROC_FN_sync_*` / `PROC_FN_preparer_resultats` |
| Triggers SQL (`M_TRIG_*`, `TRIG_*`) | **360** | Triggers `M_details` scopés parent (PR `#358`) + `59` triggers `FN_` |

---

## 1. En-tête — Fichiers de rattachement (Code & SQL)

| Fichier (code ou SQL) | Type | Portée | Statut Gel J1 | Objets / Fonctions | Rôle résumé |
| :--- | :--- | :--- | :--- | ---: | :--- |
| `api/src/moteur/m_cycles/m_cloture.mjs` | MJS | Commun J1/J2 (Noyau `M_`) | Gelé SHA-256 | 6 | MOTEUR M7 — Clôture générique, reports ('M_EXT_L_reporter'), finalisation ('M_EXT_L_cloturer'), reconstitution du journal et agrégation des contrôles de clôtur… |
| `api/src/moteur/m_cycles/m_periodes.mjs` | MJS | Commun J1/J2 (Noyau `M_`) | Gelé SHA-256 | 15 | MOTEUR M7 — Horloge pure des périodes ancrées multi-cadences (100 % agnostique des domaines métier). Arithmétique O(1) par index absolu (aucune énumération dep… |
| `api/src/moteur/m_cycles/m_snapshots.mjs` | MJS | Commun J1/J2 (Noyau `M_`) | Gelé SHA-256 | 4 | MOTEUR M7 — Instantanés figés (« Live-or-Frozen », A7) : levier 'M_EXT_L_figer' et lectures mémoire O(1). Synchronisé atomiquement avec PostgreSQL ('M_snapshot… |
| `api/src/moteur/m_enveloppes/m_regles.mjs` | MJS | Commun J1/J2 (Noyau `M_`) | Gelé SHA-256 | 7 | MOTEUR M8 — Primitives agnostiques d'enveloppes, d'allocation et traducteur 'M_EXT_T_enveloppe'. 100 % pur moteur : aucun littéral produit ('cycle', 'patrimoin… |
| `api/src/moteur/m_horloge.mjs` | MJS | Commun J1/J2 (Noyau `M_`) | Gelé SHA-256 | 5 | Horloge du socle : date du jour locale (AAAA-MM-JJ). 'SOCLE_TODAY' fixe la date en recette et en test. Année et mois d'une date AAAA-MM-JJ (nombres). |
| `api/src/moteur/m_lectures/m_donnees_ecran.mjs` | MJS | Commun J1/J2 (Noyau `M_`) | Gelé SHA-256 | 7 | Lots préparés par la base pour une vue publiée. Aucune donnée calculée dans les objets persistés. Une vue immuable change à chaque révision. Les modules ne lis… |
| `api/src/moteur/m_lectures/m_lectures.mjs` | MJS | Commun J1/J2 (Noyau `M_`) | Gelé SHA-256 | 3 | P5 · Données gérées — LECTURES NOMMÉES : le seul point d'accès aux données calculées par la base. Une lecture nommée est déclarée une fois, par le module qui e… |
| `api/src/moteur/m_lectures/m_relecture.mjs` | MJS | Commun J1/J2 (Noyau `M_`) | Gelé SHA-256 | 3 | Relecture sélective après écriture : pilotée à 100 % par le graphe vivant PostgreSQL ('M_lectures' + 'M_procedures' + 'M_FUNC_graphe_sql', chargé à l'ouverture… |
| `api/src/moteur/m_manifeste_moteur.mjs` | MJS | Commun J1/J2 (Noyau `M_`) | Gelé SHA-256 | 47 | MOTEUR FERRARI V3 — Point d'entrée officiel et manifeste du moteur extractible ('M_' / 'm_' / 'M_EXT_'). Exporte tous les organes M1→M10 nécessaires pour embar… |
| `api/src/moteur/m_objets/m_hote.mjs` | MJS | Commun J1/J2 (Noyau `M_`) | Gelé SHA-256 | 1 | MOTEUR M3 — La prise d'un moteur externe : Object Management sert d'hôte à un moteur qui n'a pas sa propre base. Un moteur externe (le moteur de Financement, d… |
| `api/src/moteur/m_objets/m_inspecteur.mjs` | MJS | Commun J1/J2 (Noyau `M_`) | Gelé SHA-256 | 31 | Object Management en lecture seule : inventaire, inspection, relations, contrôles et exports. Toutes les vues partent d'un même instantané ; aucune lecture ne … |
| `api/src/moteur/m_objets/m_om.mjs` | MJS | Commun J1/J2 (Noyau `M_`) | Gelé SHA-256 | 23 | Object Management : politique d'identité, créations (simples ou composées), références, provenance, reçus de création et journal. Commun aux trois niveaux. |
| `api/src/moteur/m_stockage/m_brouillon.mjs` | MJS | Commun J1/J2 (Noyau `M_`) | Gelé SHA-256 | 13 | Brouillons paresseux, copie OBJET PAR OBJET (lecture sans copie) et gel profond (P2). Extrait de data-manager.mjs (Palier 4B) pour isoler la mécanique Proxy de… |
| `api/src/moteur/m_stockage/m_catalogues.mjs` | MJS | Commun J1/J2 (Noyau `M_`) | Gelé SHA-256 | 2 | Chargement unique des catalogues 'M_*' depuis PostgreSQL à l'ouverture ('SgbdEngine.open()'). Inverse le sens de vérité (Lot B.6) : PostgreSQL est la source de… |
| `api/src/moteur/m_stockage/m_changements.mjs` | MJS | Commun J1/J2 (Noyau `M_`) | Gelé SHA-256 | 13 | Helpers purs de partitionnement et relecture de brouillon pour DataManager : composition de vue, calcul de diff, passes de relecture intermédiaires (UniteSql /… |
| `api/src/moteur/m_stockage/m_ecrans.mjs` | MJS | Commun J1/J2 (Noyau `M_`) | Gelé SHA-256 | 11 | Lectures nommées, côté SITE : les requêtes viennent de la base installée (catalogue M_lectures, rempli par M_PROC_declarer_procedure à l'installation) ; le mot… |
| `api/src/moteur/m_stockage/m_gestionnaire.mjs` | MJS | Commun J1/J2 (Noyau `M_`) | Gelé SHA-256 | 33 | P5 · Données gérées — couche de GESTION, données PARTITIONNÉES PAR USER. Chaque user est une partition (ses objets, son journal, sa révision) ; la partition sy… |
| `api/src/moteur/m_stockage/m_index_memoire.mjs` | MJS | Commun J1/J2 (Noyau `M_`) | Gelé SHA-256 | 6 | Index mémorisés par version de partition (montée en charge, niveau 2 et au-dessus). Une vue publiée est gelée et remplacée dès que sa partition change : un cal… |
| `api/src/moteur/m_stockage/m_payload.mjs` | MJS | Commun J1/J2 (Noyau `M_`) | Gelé SHA-256 | 9 | Colonnes métier PostgreSQL, côté SITE (lecture et écriture des objets) : - le catalogue "M_colonnes" (table_name, field_key, column_name, column_type, stockage… |
| `api/src/moteur/m_stockage/m_schemas.mjs` | MJS | Commun J1/J2 (Noyau `M_`) | Gelé SHA-256 | 7 | P5 · Données gérées — catalogue des schémas. Chaque module qui déclare des natures d'objets a son schéma ; le socle a le sien. Un schéma appartient à un espace… |
| `api/src/moteur/m_stockage/m_sgbd.mjs` | MJS | Commun J1/J2 (Noyau `M_`) | Gelé SHA-256 | 42 | P5 · Données gérées — couche de STOCKAGE, moteur « sgbd » : PostgreSQL, données PARTITIONNÉES PAR USER. Le moteur d'un site en ligne : plusieurs serveurs sur u… |
| `api/src/moteur/m_stockage/m_tables_noms.mjs` | MJS | Commun J1/J2 (Noyau `M_`) | Gelé SHA-256 | 9 | — |
| `base-de-donnees/installation/migrations/budget-partage.mjs` | MJS | Spécifique Jambe 1 (migrations) | Ouvert | 3 | CODE D'INSTALLATION DE LA BASE — Migration du budget partagé (version 1.3) : Budget Famille 1.2 gardait son budget commun et son épargne dans ses propres table… |
| `base-de-donnees/installation/migrations/consolidation-chub-mpv.mjs` | MJS | Spécifique Jambe 1 (migrations) | Ouvert | 2 | CODE D'INSTALLATION DE LA BASE — Migration Lot 1.1 (consolidation CHUB · renommage N3 'bpm' → 'mon-projet-de-vie') : Sur une base existante, le module applicat… |
| `base-de-donnees/installation/migrations/donnees-uniques.mjs` | MJS | Spécifique Jambe 1 (migrations) | Ouvert | 2 | CODE D'INSTALLATION DE LA BASE — Migration « une donnée, une place » (version 1.4) : En 1.3, un budget partagé gardait à part quatre données que les autres bud… |
| `base-de-donnees/installation/migrations/financement-fn.mjs` | MJS | Spécifique Jambe 1 (migrations) | Ouvert | 4 | CODE D'INSTALLATION DE LA BASE — Migration Financement ('FN_*', Jalons F1–F5). Déclare ses tables/colonnes historiques migrées et exécute, de manière idempoten… |
| `base-de-donnees/installation/migrations/financement-partage.mjs` | MJS | Spécifique Jambe 1 (migrations) | Ouvert | 2 | CODE D'INSTALLATION DE LA BASE — Migration du financement partagé : Budget Famille gardait l'enveloppe de chaque projet dans trois colonnes de FB_projets et se… |
| `base-de-donnees/installation/migrations/index.mjs` | MJS | Spécifique Jambe 1 (migrations) | Ouvert | 2 | CODE D'INSTALLATION DE LA BASE — registre ordonné des migrations déclaratives exécutées lors d'un rechargement. Chaque migration déclare : |
| `base-de-donnees/installation/migrations/introspection.mjs` | MJS | Spécifique Jambe 1 (migrations) | Ouvert | 5 | CODE D'INSTALLATION DE LA BASE — ré-export des primitives d'introspection PostgreSQL du moteur ('m_introspection.mjs'). |
| `base-de-donnees/installation/migrations/normalisation-jsonb.mjs` | MJS | Spécifique Jambe 1 (migrations) | Ouvert | 2 | CODE D'INSTALLATION DE LA BASE — Migration Normalisation JSONB + Instantanés M7 ('M_snapshots' / 'M_snapshot_items'). Déclare ses tables/colonnes historiques r… |
| `base-de-donnees/installation/migrations/objectifs-pt.mjs` | MJS | Spécifique Jambe 1 (migrations) | Ouvert | 2 | CODE D'INSTALLATION DE LA BASE — Migration d'unification des colonnes canoniques de 'PT_life_goals' (Tome 10 §19.3) : Rétro-remplit '(label, date, targetTodayC… |
| `base-de-donnees/installation/migrations/s5b-objets.mjs` | MJS | Spécifique Jambe 1 (migrations) | Ouvert | 2 | CODE D'INSTALLATION DE LA BASE — Migration S5b (pureté du cœur : plomberie OM hors tables métier & détails normalisés). Lors d'un rechargement depuis une base … |
| `base-de-donnees/installation/migrations/v3-purete-moteur.mjs` | MJS | Spécifique Jambe 1 (migrations) | Ouvert | 2 | CODE D'INSTALLATION DE LA BASE — Migration Pureté Moteur V3+ : 1. M_envelopes.{taskFundingRequired, taskCostMode, hourlyRateCents, essential} → table détail N2… |
| `base-de-donnees/installation/recharger.mjs` | MJS | Commun J1/J2 (Noyau `M_`) | Gelé SHA-256 | 1 | CODE D'INSTALLATION DU SITE — façade produit sur le rechargement autonome du moteur ('m_recharger.mjs'), injectant les tables de détail ('schema/details.mjs') … |
| `base-de-donnees/moteur/m_autonome.mjs` | MJS | Commun J1/J2 (Noyau `M_`) | Gelé SHA-256 | 24 | MOTEUR AUTONOME (V3) — Installateur PostgreSQL 100 % autonome du moteur M_. ZÉRO import hors du périmètre moteur ('base-de-donnees/moteur/', 'shared/moteur/', … |
| `base-de-donnees/moteur/m_base_essai.mjs` | MJS | Commun J1/J2 (Noyau `M_`) | Gelé SHA-256 | 16 | CODE D'INSTALLATION DU MOTEUR — BASES D'ESSAI : un schéma PostgreSQL jetable pour les tests, jeux d'essai et e2e. Jamais la base du site réel (api/data/site.en… |
| `base-de-donnees/moteur/m_cycles_clotures.sql` | SQL | Commun J1/J2 (Noyau `M_`) | Gelé SHA-256 | 2 | MOTEUR M7 — Clôtures : décisions de report et Étage 2 'M_EXT_2_points', au-dessus du cadre des cycles ('m_cycles.sql'). 100 % agnostique des domaines consommat… |
| `base-de-donnees/moteur/m_cycles.sql` | SQL | Commun J1/J2 (Noyau `M_`) | Gelé SHA-256 | 2 | MOTEUR M7 — Cycles ancrés : périodes et cadre d'une liaison de cycle. Opère uniquement sur 'M_cycle_links', 'M_cycles' et 'M_closures' : un module qui tient de… |
| `base-de-donnees/moteur/m_desinstaller.mjs` | MJS | Commun J1/J2 (Noyau `M_`) | Gelé SHA-256 | 4 | CODE D'INSTALLATION DU MOTEUR — désinstallateur propre et symétrique à 'f_uninstall' ('M_'). 100 % autonome (zéro import produit Forecast) : |
| `base-de-donnees/moteur/m_enveloppes.sql` | SQL | Commun J1/J2 (Noyau `M_`) | Gelé SHA-256 | 3 | MOTEUR M8 — Enveloppes & Allocation générique ('M_envelopes', 'M_envelope_requests', 'M_envelope_overruns', 'M_envelope_returns'). 100 % agnostique des domaine… |
| `base-de-donnees/moteur/m_extensions_sql.mjs` | MJS | Commun J1/J2 (Noyau `M_`) | Gelé SHA-256 | 5 | MOTEUR — Compilateur des pistons d'extension SQL 'M_EXT_' (bus racines + étages DAG 0 -> 1 -> 2 -> 3). Principes : |
| `base-de-donnees/moteur/m_installer_applications.mjs` | MJS | Commun J1/J2 (Noyau `M_`) | Gelé SHA-256 | 1 | CODE D'INSTALLATION DU MOTEUR — applications et services : signatures (M_app_signatures) et profils livrés (M_app_module_params), tirés des déclarations des mo… |
| `base-de-donnees/moteur/m_installer.mjs` | MJS | Commun J1/J2 (Noyau `M_`) | Gelé SHA-256 | 24 | CODE D'INSTALLATION DU MOTEUR — installe une base NEUVE (schéma vide) en une seule transaction, tout ou rien : 1. les tables techniques M_* sur current_schema(… |
| `base-de-donnees/moteur/m_introspection.mjs` | MJS | Commun J1/J2 (Noyau `M_`) | Gelé SHA-256 | 5 | CODE D'INSTALLATION DU MOTEUR — introspection PostgreSQL générique (100 % autonome, zéro dépendance produit). Partagée entre le rechargement autonome ('m_recha… |
| `base-de-donnees/moteur/m_noyau.sql` | SQL | Commun J1/J2 (Noyau `M_`) | Gelé SHA-256 | 57 | NOYAU SQL UNIFIÉ DU MOTEUR (schéma unique current_schema(), préfixe absolu M_, zéro schéma outils). Regroupe : |
| `base-de-donnees/moteur/m_plafonds.sql` | SQL | Commun J1/J2 (Noyau `M_`) | Gelé SHA-256 | 2 | MOTEUR M9b — Taxonomie hybride ('M_EXT_1_taxonomie') et Moteur de plafonds Live-or-Frozen ('M_EXT_2_plafonds'). 100 % agnostique des domaines consommateurs : c… |
| `base-de-donnees/moteur/m_preparer.mjs` | MJS | Commun J1/J2 (Noyau `M_`) | Gelé SHA-256 | 6 | CODE D'INSTALLATION DU MOTEUR — préparation des calculs (lot de nuit ou à la demande) et nettoyage du cache. Lit dynamiquement les sections déclarées dans M_pr… |
| `base-de-donnees/moteur/m_primitives.sql` | SQL | Commun J1/J2 (Noyau `M_`) | Gelé SHA-256 | 5 | MOTEUR M9a — Primitives pures grand-livre, écarts, jauges et tendances glissantes (100 % IMMUTABLE PARALLEL SAFE). Zéro dépendance table : disponible partout, … |
| `base-de-donnees/moteur/m_procedures_declarees.mjs` | MJS | Commun J1/J2 (Noyau `M_`) | Gelé SHA-256 | 1 | Lecture d'un script SQL : quelles procédures de section il déclare au mécanisme commun, et lesquelles gardent un résultat. Procédures déclarées par un script (… |
| `base-de-donnees/moteur/m_recharger.mjs` | MJS | Commun J1/J2 (Noyau `M_`) | Gelé SHA-256 | 4 | CODE D'INSTALLATION DU MOTEUR — rechargement fidèle d'une ancienne base dans une base neuve (même transaction). 100 % autonome (zéro import produit Forecast) :… |
| `base-de-donnees/moteur/m_schema.mjs` | MJS | Commun J1/J2 (Noyau `M_`) | Gelé SHA-256 | 3 | MOTEUR — Micro-DSL compact 'M_EXT_C_schema' : source unique générant à la fois 1. le DDL PostgreSQL (colonnes typées, contraintes CHECK, index, clés étrangères… |
| `base-de-donnees/moteur/m_tables.mjs` | MJS | Commun J1/J2 (Noyau `M_`) | Gelé SHA-256 | 7 | CODE D'INSTALLATION DU MOTEUR — tables techniques M_* sur le schéma courant (schéma unique, A2). Regroupe : magasin clé/valeur (M_store), catalogues schéma/ent… |
| `base-de-donnees/moteur/m_temps.sql` | SQL | Commun J1/J2 (Noyau `M_`) | Gelé SHA-256 | 11 | MOTEUR M6 — Temps, Récurrences, Calendrier et Étage 1 'M_EXT_1_flux'. 100 % agnostique des tables métier : consomme exclusivement les bus d'admission 'M_EXT_0_… |
| `base-de-donnees/moteur/m_version.mjs` | MJS | Commun J1/J2 (Noyau `M_`) | Gelé SHA-256 | 3 | CODE D'INSTALLATION DU MOTEUR — version de l'installation (empreinte SHA-256 des scripts du dépôt). Écrite dans M_store (« @installation ») ; le site la vérifi… |
| `base-de-donnees/schema/declarations.mjs` | MJS | Commun J1/J2 (Noyau `M_`) | Gelé SHA-256 | 17 | CODE D'INSTALLATION DE LA BASE — déclaration du schéma : pour chaque collection, ses colonnes métier et leur type, ses index de recherche, ses garanties (CHECK… |
| `base-de-donnees/schema/details.mjs` | MJS | Commun J1/J2 (Noyau `M_`) | Gelé SHA-256 | 5 | Les détails appartiennent à leur parent. L'identifiant du parent est sa clé primaire globale, le profil reste porté par le seul parent. Les JSON ne franchissen… |
| `base-de-donnees/schema/entites.mjs` | MJS | Commun J1/J2 (Noyau `M_`) | Gelé SHA-256 | 3 | Le plan des entités joint une seule fois les déclarations des modules et du socle. Le catalogue, les contraintes et les contrôles utilisent exactement les même… |
| `base-de-donnees/scripts/base.mjs` | MJS | Commun J1/J2 (Noyau `M_`) | Ouvert | 4 | CODE D'INSTALLATION DE LA BASE — commandes (npm run base:<commande>) : installer installe une base vide (adresse : --url, sinon SOCLE_PG_URL, sinon api/data/si… |
| `base-de-donnees/scripts/champs.mjs` | MJS | Commun J1/J2 (Noyau `M_`) | Ouvert | 11 | Dictionnaire vivant du schéma PostgreSQL (docs/FORECAST-CHAMPS.csv) : extrait toutes les tables, vues et colonnes d'une base fraîchement installée par 'base-de… |
| `base-de-donnees/scripts/retour-livraison.mjs` | MJS | Commun J1/J2 (Noyau `M_`) | Ouvert | 6 | Préparation commune aux deux cibles. Le retour automatique n'est permis que pendant cette phase, services arrêtés. Après leur ouverture, une reprise est toujou… |
| `base-de-donnees/scripts/sauvegarde.mjs` | MJS | Commun J1/J2 (Noyau `M_`) | Ouvert | 13 | CODE D'INSTALLATION DE LA BASE — SAUVEGARDES : un seul format (.dump de pg_dump + empreinte .sha256, relu par deploy/restore-pg.sh), la copie hors du poste et … |
| `base-de-donnees/scripts/verifier-resultats.mjs` | MJS | Commun J1/J2 (Noyau `M_`) | Ouvert | 2 | CODE D'INSTALLATION DE LA BASE — contrôle des résultats gardés. Une procédure sert son résultat gardé ('<SEC>_res_*') quand son empreinte dit que rien n'a chan… |
| `base-de-donnees/scripts/verifier.mjs` | MJS | Commun J1/J2 (Noyau `M_`) | Ouvert | 1 | CODE D'INSTALLATION DE LA BASE — la base est-elle installée par les scripts à jour ? Lu par « npm run base:verifier », par la mise à jour de la base et par le … |

---

## 2. Références vers la Documentation Officielle & de Travail (lien par Clé Pivot)

| Document lié | Statut | Plage de Clés Pivots (`.md` ↔ `.xlsx`) | Lignes reliées | Citations exactes (doc) | Fichier PDF |
| :--- | :--- | :--- | ---: | ---: | :--- |
| **RJSF-MR-01** — Manuel de Référence — Moteur du site M_ | Officiel · Architecture (Gelé) | `PF-J1M-0001` .. `PF-J1M-1625` | 1625 | 1325 | `docs/Documentation_Officielle/02_Architecture/1_Socle_et_Moteurs/RJSF-MR-01_Moteur-du-site_Manuel-de-reference.pdf` |
| **RJSF-DA-01** — Dossier d’Architecture — Plateforme Forecast (Jambe 1) | Officiel · Architecture (Gelé) | `PF-J1M-0001` .. `PF-J1M-1625` | 1625 | 1325 | `docs/Documentation_Officielle/02_Architecture/2_Plateforme_Forecast/RJSF-DA-01_Plateforme-Forecast_Dossier-architecture.pdf` |
| **RJSF-DA-00** — Vision & Architecture d’Ensemble (Bi-Jambe V2.0) | Officiel · Architecture (Chapeau) | `PF-J1M-0001` .. `PF-J1M-1625` | 1625 | 1325 | `docs/Documentation_Officielle/02_Architecture/RJSF-DA-00_Plateforme-Forecast-Globale_Vision-et-Architecture-Ensemble.pdf` |
| **RJSF-ME-02** — Manuel d’Exploitation et MCO | Officiel · Opérationnel | `PF-J1M-0001` .. `PF-J1M-1625` | 1625 | 1325 | `docs/Documentation_Officielle/03_Operationnel/1_Manuels_Exploitation/RJSF-ME-02_Manuel-exploitation-et-MCO.pdf` |
| **RJSF-J2-2M-01** — Architecture du Moteur 2IAM (2M_ · v2.0.0) | Intermédiaire v0.3 (04_Exploitation) | `PF-J1M-0018` .. `PF-J1M-1557` | 240 | 240 | `docs/Documentation_Officielle/04_Forecast_Exploitation_v0.1/1_Technologie_2IAM/1_Architecture_Moteur_2M/RJSF-J2-2M-01_Moteur-2IAM_Architecture-et-Pistons_v0.3.pdf` |
| **RJSF-MD-01** — Guide Pratique Développement & Paramétrage | Officiel · Architecture (Gelé) | `PF-J1M-0100` .. `PF-J1M-1071` | 127 | 127 | `docs/Documentation_Officielle/02_Architecture/1_Socle_et_Moteurs/RJSF-MD-01_Developpement-et-parametrage_Guide-pratique.pdf` |
| **RJSF-DE-01** — Dossier d’Architecture Exploitation & Bi-Moteur | Officiel · Architecture | `PF-J1M-0056` .. `PF-J1M-1030` | 117 | 117 | `docs/Documentation_Officielle/02_Architecture/3_Plateforme_Forecast_Exploitation/RJSF-DE-01_Plateforme-Forecast_Dossier-architecture.pdf` |
| **2IAM-FC-02** — Registre & Documentation des 94 IDs 2IAM du Code Forge | Travail (98_Travail) | `PF-J1M-0100` .. `PF-J1M-1625` | 75 | 75 | `docs/Documentation_Officielle/98_Travail/2IAM/2IAM-FC-02_Registre-et-Documentation-IDs-Code-Forge_v0.2.pdf` |
| **RJSF-ST-01** — Standardisation du Nommage — Forecast, Objets & Variables (1–2 l.) | Stratégie V2→V3 (Racine) | `PF-J1M-0013` .. `PF-J1M-0970` | 61 | 61 | `docs/Documentation_Officielle/RJSF-ST-01_Standardisation-Nommage-Objets-et-Variables.pdf` |
| **RJSF-DE-02** — Jambe 2 Autonome — Architecture & Raccrochage Bi-CHUB | Officiel · Architecture | `PF-J1M-0018` .. `PF-J1M-1030` | 61 | 61 | `docs/Documentation_Officielle/02_Architecture/3_Plateforme_Forecast_Exploitation/RJSF-DE-02_Jambe-2-Autonome_Architecture-et-Raccrochage.pdf` |
| **OUT-SUP-03** — Spécification Outil Performances, Baselines PG17 & Capacité | Officiel · Opérationnel | `PF-J1M-0058` .. `PF-J1M-0485` | 46 | 46 | `docs/Documentation_Officielle/03_Operationnel/2_Outils_Exploitation/3_Supervision/OUT-SUP-03_Specification-Performances-Baselines-PG17-et-Capacite_v2.0.pdf` |
| **RJSF-ME-03** — Gestion des Performances & Dimensionnement | Officiel · Opérationnel | `PF-J1M-0018` .. `PF-J1M-0662` | 44 | 44 | `docs/Documentation_Officielle/03_Operationnel/1_Manuels_Exploitation/RJSF-ME-03_Gestion-performances-et-Dimensionnement.pdf` |
| **OUT-MNT-03** — Spécification Outil Administration Base & Moteurs | Officiel · Opérationnel | `PF-J1M-0100` .. `PF-J1M-0711` | 33 | 33 | `docs/Documentation_Officielle/03_Operationnel/2_Outils_Exploitation/1_Maintenance/OUT-MNT-03_Specification-Administration-Base-et-Moteurs_v2.0.pdf` |
| **RJSF-DA-02** — Dossier d’Architecture — Forecast d’Exploitation (Jambe 2) | Officiel · Architecture | `PF-J1M-0018` .. `PF-J1M-0661` | 26 | 26 | `docs/Documentation_Officielle/02_Architecture/3_Plateforme_Forecast_Exploitation/RJSF-DA-02_Plateforme-Forecast-Exploitation_Dossier-architecture.pdf` |
| **RJSF-J2-2M-02** — Modèle 2M_ (19 types, 28 contrats) & Shadow Workspace | Intermédiaire v0.3 (04_Exploitation) | `PF-J1M-0100` .. `PF-J1M-0613` | 23 | 23 | `docs/Documentation_Officielle/04_Forecast_Exploitation_v0.1/1_Technologie_2IAM/2_Specifications_2IAM/RJSF-J2-2M-02_2IAM_Modele-Donnees-Contrats-et-Exceptions_v0.3.pdf` |
| **RJSF-DEV-01** — Forge Forecast N3 — Spécification Back, Bassin N2 & 2IAM | Travail (98_Travail) | `PF-J1M-0002` .. `PF-J1M-0614` | 20 | 20 | `docs/Documentation_Officielle/98_Travail/Forge_Forecast/RJSF-DEV-01_Forge-Forecast-N3_Specification-Back-Bassin-N2-et-2IAM_v0.1.pdf` |
| **RJSF-ST-03** — GIAM dans le Code, Pré-structuration 2IAM & Table de Mapping PF-* ↔ 2IAM | Stratégie V2→V3 (Racine) | `PF-J1M-0279` .. `PF-J1M-0614` | 17 | 17 | `docs/Documentation_Officielle/RJSF-ST-03_GIAM-2IAM-et-Mapping-Cle-Pivot.pdf` |
| **RJSF-DE-03** — Échanges Pilotage & Middlewares N2 Familles | Officiel · Architecture | `PF-J1M-0018` .. `PF-J1M-0612` | 16 | 16 | `docs/Documentation_Officielle/02_Architecture/3_Plateforme_Forecast_Exploitation/RJSF-DE-03_Echanges-Pilotage-et-Middlewares-N2-Familles_Specification.pdf` |
| **OUT-MNT-02** — Spécification Outil Catalogue & Distribution N3 | Officiel · Opérationnel | `PF-J1M-0115` .. `PF-J1M-0525` | 14 | 14 | `docs/Documentation_Officielle/03_Operationnel/2_Outils_Exploitation/1_Maintenance/OUT-MNT-02_Specification-Catalogue-et-Distribution-N3_v2.0.pdf` |
| **RJSF-ME-01** — Méthodes d’Installation Forecast | Officiel · Opérationnel | `PF-J1M-0282` .. `PF-J1M-0551` | 13 | 13 | `docs/Documentation_Officielle/03_Operationnel/1_Manuels_Exploitation/RJSF-ME-01_Methodes-installation-Forecast.pdf` |
| **RJSF-PE-02** — Monitoring, Métriques & Projets Observabilité | Officiel · Opérationnel | `PF-J1M-0018` .. `PF-J1M-0662` | 12 | 12 | `docs/Documentation_Officielle/03_Operationnel/1_Manuels_Exploitation/RJSF-PE-02_Monitoring-Metriques-et-Projets-Observabilite.pdf` |
| **RJSF-J2-2M-03** — Protocole Deux Versants, Cartographie 3D & Preuve 100 % ISO | Intermédiaire v0.3 (04_Exploitation) | `PF-J1M-0100` .. `PF-J1M-0605` | 12 | 12 | `docs/Documentation_Officielle/04_Forecast_Exploitation_v0.1/1_Technologie_2IAM/2_Specifications_2IAM/RJSF-J2-2M-03_2IAM_Protocole-Deux-Versants-et-Preuve-ISO_v0.3.pdf` |
| **RJSF-J2-2M-04** — Raccordement Forecast, 13 Demandes CHUB.2IAM.* & Recette | Intermédiaire v0.3 (04_Exploitation) | `PF-J1M-0100` .. `PF-J1M-0507` | 12 | 12 | `docs/Documentation_Officielle/04_Forecast_Exploitation_v0.1/1_Technologie_2IAM/2_Specifications_2IAM/RJSF-J2-2M-04_2IAM_Integration-Forecast-CHUB-et-Forge_v0.3.pdf` |
| **00_CATALOGUE-OUTILS** — Catalogue Général des Outils d’Exploitation Forecast | Officiel · Opérationnel | `PF-J1M-0279` .. `PF-J1M-0710` | 12 | 12 | `docs/Documentation_Officielle/03_Operationnel/2_Outils_Exploitation/00_CATALOGUE-GENERAL-OUTILS-FORECAST.pdf` |
| **2IAM-01** — 2IAM — Spécification Générale Autonome | Travail (98_Travail) | `PF-J1M-0018` .. `PF-J1M-0605` | 11 | 11 | `docs/Documentation_Officielle/98_Travail/2IAM/2IAM-01_Interface-IA-Machine_Specification-Generale_v0.2.pdf` |
| **2IAM-FC-01** — 2IAM Forecast — Implémentation Plateforme & Forge | Travail (98_Travail) | `PF-J1M-0100` .. `PF-J1M-0612` | 11 | 11 | `docs/Documentation_Officielle/98_Travail/2IAM/2IAM-FC-01_2IAM-Forecast_Implementation-Plateforme-et-Forge_v0.2.pdf` |
| **RJSF-PE-01** — Installation Automatisée et Projets | Officiel · Opérationnel | `PF-J1M-0282` .. `PF-J1M-0525` | 11 | 11 | `docs/Documentation_Officielle/03_Operationnel/1_Manuels_Exploitation/RJSF-PE-01_Installation-automatisee-et-Projets.pdf` |
| **RJSF-DEV-02** — Forge Forecast — Spécification Interface V1 & Console CHUB | Travail (98_Travail) | `PF-J1M-0100` .. `PF-J1M-0614` | 10 | 10 | `docs/Documentation_Officielle/98_Travail/Forge_Forecast/RJSF-DEV-02_Forge-Forecast_Specification-Interface-V1-et-Parcours-2IAM_v0.1.pdf` |
| **OUT-MNT-01** — Spécification Outil Installation, Déploiement & Configuration | Officiel · Opérationnel | `PF-J1M-0279` .. `PF-J1M-0613` | 10 | 10 | `docs/Documentation_Officielle/03_Operationnel/2_Outils_Exploitation/1_Maintenance/OUT-MNT-01_Specification-Installation-Deploiement-et-Configuration_v2.0.pdf` |
| **00_FEUILLE-DE-ROUTE** — Feuille de Route du Programme d’Exploitation | Officiel · Opérationnel | `PF-J1M-0279` .. `PF-J1M-0575` | 9 | 9 | `docs/Documentation_Officielle/03_Operationnel/00_FEUILLE-DE-ROUTE-PROGRAMME-EXPLOITATION.pdf` |
| **OUT-MCO-02** — Spécification Outil Incidents, 12 Runbooks & GameDay | Officiel · Opérationnel | `PF-J1M-0353` .. `PF-J1M-0711` | 9 | 9 | `docs/Documentation_Officielle/03_Operationnel/2_Outils_Exploitation/2_MCO/OUT-MCO-02_Specification-Incidents-12-Runbooks-et-GameDay_v2.0.pdf` |
| **RJSF-ME-00** — Portail Exploitation RJS Forecast | Officiel · Opérationnel | `PF-J1M-0279` .. `PF-J1M-0526` | 8 | 8 | `docs/Documentation_Officielle/03_Operationnel/1_Manuels_Exploitation/RJSF-ME-00_Portail-Exploitation-RJS-Forecast.pdf` |
| **OUT-PRG-01** — Spécification Pilotage Programme, Gouvernance & Portail | Officiel · Opérationnel | `PF-J1M-0279` .. `PF-J1M-0612` | 8 | 8 | `docs/Documentation_Officielle/03_Operationnel/2_Outils_Exploitation/0_Pilotage_Programme/OUT-PRG-01_Specification-Pilotage-Programme-Gouvernance-et-Portail_v2.0.pdf` |
| **RJSF-BPM-01** — Mon projet de vie (BPM) — Manuel Complet Utilisateur, IA-First & Protocole 2IAM | Travail (98_Travail · BPM) | `PF-J1M-0018` .. `PF-J1M-0489` | 7 | 7 | `docs/Documentation_Officielle/98_Travail/BPM_Mon_Projet_de_Vie/RJSF-BPM-01_Mon-Projet-de-Vie_Manuel-Complet-et-Protocole-2IAM_v1.0.pdf` |
| **OUT-MCO-03** — Spécification Outil Ordonnanceur MCO, Tickets & KB | Officiel · Opérationnel | `PF-J1M-0297` .. `PF-J1M-0612` | 7 | 7 | `docs/Documentation_Officielle/03_Operationnel/2_Outils_Exploitation/2_MCO/OUT-MCO-03_Specification-Ordonnanceur-MCO-Tickets-et-KB_v2.0.pdf` |
| **GIAM-FC-01** — GIAM Forecast — Méthode d’Architecture SI DSI | Travail (98_Travail) | `PF-J1M-0115` .. `PF-J1M-0612` | 6 | 6 | `docs/Documentation_Officielle/98_Travail/GIAM_Forecast/GIAM-FC-01_GIAM-Forecast_Methode-Architecture-SI-DSI_v0.1.pdf` |
| **OUT-MCO-01** — Spécification Outil MCO Nuits, Sauvegardes 3-2-1 & Rituels | Officiel · Opérationnel | `PF-J1M-0282` .. `PF-J1M-0507` | 6 | 6 | `docs/Documentation_Officielle/03_Operationnel/2_Outils_Exploitation/2_MCO/OUT-MCO-01_Specification-MCO-Nuits-Sauvegardes-321-et-Rituels_v2.0.pdf` |
| **RJSF-ST-02** — Bascule Incrémentale Maîtrisée — Paliers 2.1 à 2.7 vers la V3 | Stratégie V2→V3 (Racine) | `PF-J1M-0279` .. `PF-J1M-0487` | 5 | 5 | `docs/Documentation_Officielle/RJSF-ST-02_Bascule-Incrementale-V2-Paliers-vers-V3.pdf` |
| **RJSF-ST-00** — Stratégie V2 vers V3 — Vue d’Ensemble (Document Chapeau) | Stratégie V2→V3 (Racine) | `PF-J1M-0281` .. `PF-J1M-0489` | 5 | 5 | `docs/Documentation_Officielle/RJSF-ST-00_Strategie-V2-vers-V3_Vue-Ensemble.pdf` |
| **OUT-SUP-02** — Spécification Outil Disponibilité, Sondes & SLO | Officiel · Opérationnel | `PF-J1M-0115` .. `PF-J1M-0353` | 2 | 2 | `docs/Documentation_Officielle/03_Operationnel/2_Outils_Exploitation/3_Supervision/OUT-SUP-02_Specification-Disponibilite-Sondes-et-SLO_v2.0.pdf` |
| **OUT-SUP-01** — Spécification Outil Supervision Métriques, Alertes & OBS | Officiel · Opérationnel | `PF-J1M-0353` .. `PF-J1M-0522` | 2 | 2 | `docs/Documentation_Officielle/03_Operationnel/2_Outils_Exploitation/3_Supervision/OUT-SUP-01_Specification-Supervision-Metriques-Alertes-et-OBS_v2.0.pdf` |

---

## 3. Catalogue organisé de haut en bas (Colonne 1 = Clé Pivot identique au `.xlsx`)

### 3.1 JS · Gestion des Objets & Inspecteur (`m_objets/*` : ObjectManager, hôte, inspecteur) (55)

| Clé Pivot | Nom de l’objet / fonction | Nature | Portée & Réutilisation | Fichier code / SQL | Signature / Rôle |
| :--- | :--- | :--- | :--- | :--- | :--- |
| `PF-J1M-0001` | `Inspector` | Classe exportée | Commun J1/J2 (Noyau `M_`) | `api/src/moteur/m_objets/m_inspecteur.mjs` | — |
| `PF-J1M-0002` | `ObjectManager` | Classe exportée | Commun J1/J2 (Noyau `M_`) | `api/src/moteur/m_objets/m_om.mjs` | — |
| `PF-J1M-0003` | `DEBUG_SCHEMA` | Constante / Contrat exporté | Commun J1/J2 (Noyau `M_`) | `api/src/moteur/m_objets/m_inspecteur.mjs` | 'socle-debug/0.3'; |
| `PF-J1M-0004` | `LIMITE_JOURNAL_PARAMETER` | Constante / Contrat exporté | Commun J1/J2 (Noyau `M_`) | `api/src/moteur/m_objets/m_inspecteur.mjs` | Nombre d'écritures du journal montrées sans autre précision : page Administration et export de diagnostic. |
| `PF-J1M-0005` | `m_moduleObjectManagement` | Constante / Contrat exporté | Commun J1/J2 (Noyau `M_`) | `api/src/moteur/m_objets/m_inspecteur.mjs` | Module moteur transverse exposant l'inspection en lecture seule, les exports et la recette. |
| `PF-J1M-0006` | `M_ObjectManager` | Constante / Contrat exporté | Commun J1/J2 (Noyau `M_`) | `api/src/moteur/m_objets/m_om.mjs` | ObjectManager; |
| `PF-J1M-0007` | `check` | Fonction exportée | Commun J1/J2 (Noyau `M_`) | `api/src/moteur/m_objets/m_inspecteur.mjs` | (rule, category, module, description, expected, observed, result, ids = []) |
| `PF-J1M-0008` | `m_hoteDuSocle` | Fonction exportée | Commun J1/J2 (Noyau `M_`) | `api/src/moteur/m_objets/m_hote.mjs` | (socle, { lectures = {}, reglage = () — 'lectures' : nom de la lecture du moteur → nom de la lecture nommée de Forecast qui la sert 'reglag… |
| `PF-J1M-0009` | `snapshotIdOf` | Fonction exportée | Commun J1/J2 (Noyau `M_`) | `api/src/moteur/m_objets/m_inspecteur.mjs` | (state) |
| `PF-J1M-0010` | `zipStore` | Fonction exportée | Commun J1/J2 (Noyau `M_`) | `api/src/moteur/m_objets/m_inspecteur.mjs` | (entries) |
| `PF-J1M-0011` | `fingerprintOf` | Fonction fléchée exportée | Commun J1/J2 (Noyau `M_`) | `api/src/moteur/m_objets/m_om.mjs` | (payload) => createHash('sha256').update(canonical(payload)).digest('h |
| `PF-J1M-0012` | `canonical` | Fonction interne | Commun J1/J2 (Noyau `M_`) | `api/src/moteur/m_objets/m_om.mjs` | (value) |
| `PF-J1M-0013` | `checkFields` | Fonction interne | Commun J1/J2 (Noyau `M_`) | `api/src/moteur/m_objets/m_om.mjs` | (tx, collection, id, fields) |
| `PF-J1M-0014` | `crc32` | Fonction interne | Commun J1/J2 (Noyau `M_`) | `api/src/moteur/m_objets/m_inspecteur.mjs` | (buf) |
| `PF-J1M-0015` | `labelOf` | Fonction interne | Commun J1/J2 (Noyau `M_`) | `api/src/moteur/m_objets/m_inspecteur.mjs` | (o) |
| `PF-J1M-0016` | `runSync` | Fonction interne | Commun J1/J2 (Noyau `M_`) | `api/src/moteur/m_objets/m_om.mjs` | (fn, tx) — Le gestionnaire peut rejouer la fonction après un conflit. Aucun travail différé ne doit continuer à modifier son brouillon une … |
| `PF-J1M-0017` | `toCsv` | Fonction interne | Commun J1/J2 (Noyau `M_`) | `api/src/moteur/m_objets/m_inspecteur.mjs` | (rows, columns) — Une cellule texte commençant par = + - @ est neutralisée (injection de formule dans un tableur). |
| `PF-J1M-0018` | `transaction` | Fonction interne | Commun J1/J2 (Noyau `M_`) | `api/src/moteur/m_objets/m_om.mjs` | (draft, action, input) — created: TraceObjet[], updated: TraceObjet[], effects: any[], unchanged: boolean, input: Input, userId?: string ¦ … |
| `PF-J1M-0019` | `untracked` | Fonction interne | Commun J1/J2 (Noyau `M_`) | `api/src/moteur/m_objets/m_om.mjs` | (tx, collection, id, reason) |
| `PF-J1M-0020` | `Inspector.allObjects` | Méthode de classe | Commun J1/J2 (Noyau `M_`) | `api/src/moteur/m_objets/m_inspecteur.mjs` | (state) |
| `PF-J1M-0021` | `Inspector.checks` | Méthode de classe | Commun J1/J2 (Noyau `M_`) | `api/src/moteur/m_objets/m_inspecteur.mjs` | (state) |
| `PF-J1M-0022` | `Inspector.csvFiles` | Méthode de classe | Commun J1/J2 (Noyau `M_`) | `api/src/moteur/m_objets/m_inspecteur.mjs` | () |
| `PF-J1M-0023` | `Inspector.diagnosticOf` | Méthode de classe | Commun J1/J2 (Noyau `M_`) | `api/src/moteur/m_objets/m_inspecteur.mjs` | (state, id, checks = this.checks(state) — Diagnostic d'un objet : contrôles qui le concernent et anomalies décrites pour lui. |
| `PF-J1M-0024` | `Inspector.exportArchive` | Méthode de classe | Commun J1/J2 (Noyau `M_`) | `api/src/moteur/m_objets/m_inspecteur.mjs` | (state, scope = 'all') — Dossier de preuve (C07) : JSON de débogage et tous les CSV calculés depuis UN SEUL état (référence figée : le stoc… |
| `PF-J1M-0025` | `Inspector.exportCsv` | Méthode de classe | Commun J1/J2 (Noyau `M_`) | `api/src/moteur/m_objets/m_inspecteur.mjs` | (state, file, scope = 'all', dbg = this.exportDebug(state, scope) — Un CSV ; 'dbg' permet de partager l'instantané d'un export de preuve. |
| `PF-J1M-0026` | `Inspector.exportDebug` | Méthode de classe | Commun J1/J2 (Noyau `M_`) | `api/src/moteur/m_objets/m_inspecteur.mjs` | (state, scope = 'all', { generatedAt = new Date() |
| `PF-J1M-0027` | `Inspector.inspectObject` | Méthode de classe | Commun J1/J2 (Noyau `M_`) | `api/src/moteur/m_objets/m_inspecteur.mjs` | (state, id) |
| `PF-J1M-0028` | `Inspector.inventory` | Méthode de classe | Commun J1/J2 (Noyau `M_`) | `api/src/moteur/m_objets/m_inspecteur.mjs` | (state, { q, kind, scope } = {}) |
| `PF-J1M-0029` | `Inspector.relations` | Méthode de classe | Commun J1/J2 (Noyau `M_`) | `api/src/moteur/m_objets/m_inspecteur.mjs` | (state) — Relations réellement enregistrées (références déclarées) et relations dérivées par les modules. |
| `PF-J1M-0030` | `ObjectManager.by` | Méthode de classe | Commun J1/J2 (Noyau `M_`) | `api/src/moteur/m_objets/m_om.mjs` | (state, kind, field, value) — Objets d'une nature dont 'field' vaut 'value', par un index mémorisé sur la vue publiée de la partition (refa… |
| `PF-J1M-0031` | `ObjectManager.checkRevision` | Méthode de classe | Commun J1/J2 (Noyau `M_`) | `api/src/moteur/m_objets/m_om.mjs` | (obj, expected) |
| `PF-J1M-0032` | `ObjectManager.command` | Méthode de classe | Commun J1/J2 (Noyau `M_`) | `api/src/moteur/m_objets/m_om.mjs` | (action, ctx, input, fn, { creation = false, anonymous = false } = {}) — Exécute une commande en une seule écriture atomique. - 'creation: … |
| `PF-J1M-0033` | `ObjectManager.completeReference` | Méthode de classe | Commun J1/J2 (Noyau `M_`) | `api/src/moteur/m_objets/m_om.mjs` | (tx, obj, field, id) — Complète un lien circulaire à la création, une fois les deux objets identifiés. Ils restent en révision 1. |
| `PF-J1M-0034` | `ObjectManager.create` | Méthode de classe | Commun J1/J2 (Noyau `M_`) | `api/src/moteur/m_objets/m_om.mjs` | (tx, kind, fields, { userId = tx.userId, id: forcedId = null } = {}) — Crée un objet dans la transaction : ID par la politique centrale, mé… |
| `PF-J1M-0035` | `ObjectManager.find` | Méthode de classe | Commun J1/J2 (Noyau `M_`) | `api/src/moteur/m_objets/m_om.mjs` | (state, id) — Recherche par ID seul : la nature est déduite du préfixe de la politique d'identité. |
| `PF-J1M-0036` | `ObjectManager.get` | Méthode de classe | Commun J1/J2 (Noyau `M_`) | `api/src/moteur/m_objets/m_om.mjs` | (state, kind, id) — ---------- lecture ---------- |
| `PF-J1M-0037` | `ObjectManager.list` | Méthode de classe | Commun J1/J2 (Noyau `M_`) | `api/src/moteur/m_objets/m_om.mjs` | (state, kind, predicate = () — Sur un brouillon, le filtre lit les originaux gelés : seuls les objets retenus sont copiés (lecture sans cop… |
| `PF-J1M-0038` | `ObjectManager.M_EXT_L_muter` | Méthode de classe | Commun J1/J2 (Noyau `M_`) | `api/src/moteur/m_objets/m_om.mjs` | (action, ctx, input, {…) — kind: string, mode?: 'create' ¦ 'update' ¦ 'upsert', id?: string ¦ null, target?: ((tx: any) => any) ¦ null, sch… |
| `PF-J1M-0039` | `ObjectManager.newId` | Méthode de classe | Commun J1/J2 (Noyau `M_`) | `api/src/moteur/m_objets/m_om.mjs` | (kind) — ---------- identité ---------- |
| `PF-J1M-0040` | `ObjectManager.owned` | Méthode de classe | Commun J1/J2 (Noyau `M_`) | `api/src/moteur/m_objets/m_om.mjs` | (state, kind, id, userId, { reserve = false } = {}) — L'objet de ce compte, ou un refus. Une nature peut nommer le champ qui réserve une li… |
| `PF-J1M-0041` | `ObjectManager.reference` | Méthode de classe | Commun J1/J2 (Noyau `M_`) | `api/src/moteur/m_objets/m_om.mjs` | (state, { field, id, kinds, userId, nullable = true }) — Valide une référence : objet existant, d'une nature attendue, du même user. 'kinds… |
| `PF-J1M-0042` | `ObjectManager.requireUser` | Méthode de classe | Commun J1/J2 (Noyau `M_`) | `api/src/moteur/m_objets/m_om.mjs` | (state, ctx) |
| `PF-J1M-0043` | `ObjectManager.simulate` | Méthode de classe | Commun J1/J2 (Noyau `M_`) | `api/src/moteur/m_objets/m_om.mjs` | (action, ctx, input, fn) — Exécute 'fn(tx)' sur une copie de l'état : mêmes constructeurs et mêmes refus qu'une commande, sans écriture, jo… |
| `PF-J1M-0044` | `ObjectManager.update` | Méthode de classe | Commun J1/J2 (Noyau `M_`) | `api/src/moteur/m_objets/m_om.mjs` | (tx, obj, patch, { keepRevision = false } = {}) — Modification : l'ID est conservé, la révision avance (sauf 'keepRevision: true' pour une … |
| `PF-J1M-0045` | `GET /api/om/architecture` | Route HTTP | Commun J1/J2 (Noyau `M_`) | `api/src/moteur/m_objets/m_inspecteur.mjs` | Exposée par le module / serveur |
| `PF-J1M-0046` | `GET /api/om/checks` | Route HTTP | Commun J1/J2 (Noyau `M_`) | `api/src/moteur/m_objets/m_inspecteur.mjs` | Exposée par le module / serveur |
| `PF-J1M-0047` | `GET /api/om/csv` | Route HTTP | Commun J1/J2 (Noyau `M_`) | `api/src/moteur/m_objets/m_inspecteur.mjs` | Exposée par le module / serveur |
| `PF-J1M-0048` | `GET /api/om/csv/:file` | Route HTTP | Commun J1/J2 (Noyau `M_`) | `api/src/moteur/m_objets/m_inspecteur.mjs` | Exposée par le module / serveur |
| `PF-J1M-0049` | `GET /api/om/debug` | Route HTTP | Commun J1/J2 (Noyau `M_`) | `api/src/moteur/m_objets/m_inspecteur.mjs` | Exposée par le module / serveur |
| `PF-J1M-0050` | `GET /api/om/export.zip` | Route HTTP | Commun J1/J2 (Noyau `M_`) | `api/src/moteur/m_objets/m_inspecteur.mjs` | Exposée par le module / serveur |
| `PF-J1M-0051` | `GET /api/om/kinds` | Route HTTP | Commun J1/J2 (Noyau `M_`) | `api/src/moteur/m_objets/m_inspecteur.mjs` | Exposée par le module / serveur |
| `PF-J1M-0052` | `GET /api/om/objects` | Route HTTP | Commun J1/J2 (Noyau `M_`) | `api/src/moteur/m_objets/m_inspecteur.mjs` | Exposée par le module / serveur |
| `PF-J1M-0053` | `GET /api/om/objects/:id` | Route HTTP | Commun J1/J2 (Noyau `M_`) | `api/src/moteur/m_objets/m_inspecteur.mjs` | Exposée par le module / serveur |
| `PF-J1M-0054` | `POST /api/_recette/reset` | Route HTTP | Commun J1/J2 (Noyau `M_`) | `api/src/moteur/m_objets/m_inspecteur.mjs` | Exposée par le module / serveur |
| `PF-J1M-0055` | `PUT /api/_recette/today` | Route HTTP | Commun J1/J2 (Noyau `M_`) | `api/src/moteur/m_objets/m_inspecteur.mjs` | Exposée par le module / serveur |

### 3.2 JS · Stockage, SGBD PostgreSQL 17, Transactions, Cache & Payloads (`m_stockage/*`) (145)

| Clé Pivot | Nom de l’objet / fonction | Nature | Portée & Réutilisation | Fichier code / SQL | Signature / Rôle |
| :--- | :--- | :--- | :--- | :--- | :--- |
| `PF-J1M-0056` | `DataManager` | Classe exportée | Commun J1/J2 (Noyau `M_`) | `api/src/moteur/m_stockage/m_gestionnaire.mjs` | — |
| `PF-J1M-0057` | `RelectureNecessaire` | Classe exportée | Commun J1/J2 (Noyau `M_`) | `api/src/moteur/m_stockage/m_changements.mjs` | Lecture nommée faite sur un brouillon déjà modifié, à un point de la commande où la base n'a pas encore calculé les lots : la passe s'… |
| `PF-J1M-0058` | `SgbdEngine` | Classe exportée | Commun J1/J2 (Noyau `M_`) | `api/src/moteur/m_stockage/m_sgbd.mjs` | — |
| `PF-J1M-0059` | `UniteSql` | Classe exportée | Commun J1/J2 (Noyau `M_`) | `api/src/moteur/m_stockage/m_sgbd.mjs` | Une tentative de commande possède au plus une connexion et une photo PostgreSQL (REPEATABLE READ + SAVEPOINT). |
| `PF-J1M-0060` | `APPLICATION_PREFIX` | Constante / Contrat exporté | Commun J1/J2 (Noyau `M_`) | `api/src/moteur/m_stockage/m_tables_noms.mjs` | Préfixe des tables propres aux applications autonomes, placé devant celui de la section. |
| `PF-J1M-0061` | `CATEGORIES` | Constante / Contrat exporté | Commun J1/J2 (Noyau `M_`) | `api/src/moteur/m_stockage/m_schemas.mjs` | P5 · Données gérées — catalogue des schémas. Chaque module qui déclare des natures d'objets a son schéma ; le socle a le sien. Un sché… |
| `PF-J1M-0062` | `DEFAULT_PARTITION_CACHE` | Constante / Contrat exporté | Commun J1/J2 (Noyau `M_`) | `api/src/moteur/m_stockage/m_gestionnaire.mjs` | Partitions gardées en mémoire au plus (les moins récemment utilisées quittent le cache). Un profil et ses lots pèsent 2,5 à 4 Mo (85 à… |
| `PF-J1M-0063` | `EMPTY` | Constante / Contrat exporté | Commun J1/J2 (Noyau `M_`) | `api/src/moteur/m_stockage/m_changements.mjs` | Object.freeze({}); |
| `PF-J1M-0064` | `enArrierePlan` | Constante / Contrat exporté | Commun J1/J2 (Noyau `M_`) | `api/src/moteur/m_stockage/m_ecrans.mjs` | Enregistrements lancés en arrière-plan après une lecture (attendus à la fermeture du moteur). |
| `PF-J1M-0065` | `JOURNAL_WINDOW` | Constante / Contrat exporté | Commun J1/J2 (Noyau `M_`) | `api/src/moteur/m_stockage/m_tables_noms.mjs` | Entrées de journal gardées en mémoire par partition (l'historique complet reste en base). |
| `PF-J1M-0066` | `LEGACY_SCHEMAS` | Constante / Contrat exporté | Commun J1/J2 (Noyau `M_`) | `api/src/moteur/m_stockage/m_gestionnaire.mjs` | Schémas antérieurs acceptés : ils sont migrés explicitement par les migrations déclarées des modules. |
| `PF-J1M-0067` | `LOGS` | Constante / Contrat exporté | Commun J1/J2 (Noyau `M_`) | `api/src/moteur/m_stockage/m_brouillon.mjs` | Façade de collection → { base, local: Map(id → copie ou objet écrit), deleted: Set(id) }. |
| `PF-J1M-0068` | `MANAGED_FIELDS` | Constante / Contrat exporté | Commun J1/J2 (Noyau `M_`) | `api/src/moteur/m_stockage/m_schemas.mjs` | Identité, version et provenance de chaque objet. Seul Object Management les renseigne. |
| `PF-J1M-0069` | `MAX_RELECTURES` | Constante / Contrat exporté | Commun J1/J2 (Noyau `M_`) | `api/src/moteur/m_stockage/m_changements.mjs` | Au plus autant de points de relecture par commande. |
| `PF-J1M-0070` | `NULL_FIELDS` | Constante / Contrat exporté | Commun J1/J2 (Noyau `M_`) | `api/src/moteur/m_stockage/m_payload.mjs` | '_forecast_json_nulls'; |
| `PF-J1M-0071` | `SECTIONS` | Constante / Contrat exporté | Commun J1/J2 (Noyau `M_`) | `api/src/moteur/m_stockage/m_tables_noms.mjs` | Sections du site et collections qu'elles portent, par préfixe ; une collection hors de ces sections va dans le système (SY_). Dérivé d… |
| `PF-J1M-0072` | `SOCLE_SPACE` | Constante / Contrat exporté | Commun J1/J2 (Noyau `M_`) | `api/src/moteur/m_stockage/m_schemas.mjs` | 'socle'; |
| `PF-J1M-0073` | `STORE_SCHEMA` | Constante / Contrat exporté | Commun J1/J2 (Noyau `M_`) | `api/src/moteur/m_stockage/m_gestionnaire.mjs` | 'socle-store/0.6'; |
| `PF-J1M-0074` | `SYSTEM_COLLECTIONS` | Constante / Contrat exporté | Commun J1/J2 (Noyau `M_`) | `api/src/moteur/m_stockage/m_schemas.mjs` | ['creationRequests', 'parameters', 'settingsSnapshots', 'settingsJourn |
| `PF-J1M-0075` | `SYSTEM_KEYS` | Constante / Contrat exporté | Commun J1/J2 (Noyau `M_`) | `api/src/moteur/m_stockage/m_schemas.mjs` | Noms de la vue logique réservés à la gestion du socle, même sans table métier. |
| `PF-J1M-0076` | `SYSTEM_LISTS` | Constante / Contrat exporté | Commun J1/J2 (Noyau `M_`) | `api/src/moteur/m_stockage/m_schemas.mjs` | ['journal', 'migrations']; |
| `PF-J1M-0077` | `SYSTEM_PARTITION` | Constante / Contrat exporté | Commun J1/J2 (Noyau `M_`) | `api/src/moteur/m_stockage/m_tables_noms.mjs` | Clé de la partition système : paramètres, valeurs simples du socle, objets sans user. |
| `PF-J1M-0078` | `M_EXT_0_* (vues noyau)` | Constante / Contrat exporté | Commun J1/J2 (Noyau `M_`) | `api/src/moteur/m_stockage/m_changements.mjs` | Valeurs simples propres à chaque vue (calculées depuis les révisions des partitions). |
| `PF-J1M-0079` | `chargerCataloguesBase` | Fonction async exportée | Commun J1/J2 (Noyau `M_`) | `api/src/moteur/m_stockage/m_catalogues.mjs` | (pool) — Charge l'ensemble des catalogues 'M_*' en un instantané cohérent ('REPEATABLE READ READ ONLY'). Tolère les bases partielles (ex. s… |
| `PF-J1M-0080` | `executerPasses` | Fonction async exportée | Commun J1/J2 (Noyau `M_`) | `api/src/moteur/m_stockage/m_changements.mjs` | ({ key, base, fn, all, jour, parts, keys, stats, screenCount, apercuDe, lireBase = null }) — Passes successives d'une commande jusqu'à disp… |
| `PF-J1M-0081` | `lireLots` | Fonction async exportée | Commun J1/J2 (Noyau `M_`) | `api/src/moteur/m_stockage/m_ecrans.mjs` | (client, lectures, userId, day, names, { mode = 'total' } = {}) — Les lots demandés d'un profil, lus sur une connexion déjà en transaction … |
| `PF-J1M-0082` | `loadCatalogSchemas` | Fonction async exportée | Commun J1/J2 (Noyau `M_`) | `api/src/moteur/m_stockage/m_payload.mjs` | (client, tables = null) |
| `PF-J1M-0083` | `readScreens` | Fonction async exportée | Commun J1/J2 (Noyau `M_`) | `api/src/moteur/m_stockage/m_ecrans.mjs` | (pool, lectures, userId, revision, day, names) — 'lectures' : les lectures nommées installées, '[nom, texte SQL]'. |
| `PF-J1M-0084` | `enregistrerLot` | Fonction async interne | Commun J1/J2 (Noyau `M_`) | `api/src/moteur/m_stockage/m_ecrans.mjs` | (pool, userId, day, aEnregistrer) — Mode 'enregistrer' dans UNE photo de la base (REPEATABLE READ) : l'empreinte des entrées et le résultat… |
| `PF-J1M-0085` | `lireProcedure` | Fonction async interne | Commun J1/J2 (Noyau `M_`) | `api/src/moteur/m_stockage/m_ecrans.mjs` | (client, statement, params) — Une lecture qui appelle une procédure de calcul (« CALL "PROC_<SEC>_<traitement>"($1::text,$2::date,$3::text,… |
| `PF-J1M-0086` | `marquerCorrelationPg` | Fonction async interne | Commun J1/J2 (Noyau `M_`) | `api/src/moteur/m_stockage/m_sgbd.mjs` | (client) — Propage 'x-request-id' dans 'application_name' de la transaction PostgreSQL courante (corrélation 'pg_stat_activity'). |
| `PF-J1M-0087` | `viderJournal` | Fonction async interne | Commun J1/J2 (Noyau `M_`) | `api/src/moteur/m_stockage/m_ecrans.mjs` | (pool, entrees) |
| `PF-J1M-0088` | `applyChanges` | Fonction exportée | Commun J1/J2 (Noyau `M_`) | `api/src/moteur/m_stockage/m_changements.mjs` | (changes, { parts, keys, store }) — Applique des changements validés aux partitions en mémoire (sans relire la base). |
| `PF-J1M-0089` | `apresLecture` | Fonction exportée | Commun J1/J2 (Noyau `M_`) | `api/src/moteur/m_stockage/m_ecrans.mjs` | (pool, userId, day, lancements) |
| `PF-J1M-0090` | `avecIdentifiants` | Fonction exportée | Commun J1/J2 (Noyau `M_`) | `api/src/moteur/m_stockage/m_gestionnaire.mjs` | ({ notes = null, rejoue = null }, fn) — Exécute 'fn' en notant les identifiants tirés ('notes') ou en rejouant ceux d'une passe précédente … |
| `PF-J1M-0091` | `brouillonModifie` | Fonction exportée | Commun J1/J2 (Noyau `M_`) | `api/src/moteur/m_stockage/m_brouillon.mjs` | (draft, same) — Le brouillon diffère-t-il déjà de la vue d'où il part ? Seules les collections lues ou écrites sont comparées, objet copié … |
| `PF-J1M-0092` | `buildCatalog` | Fonction exportée | Commun J1/J2 (Noyau `M_`) | `api/src/moteur/m_stockage/m_schemas.mjs` | (registry) |
| `PF-J1M-0093` | `compareJournalEntries` | Fonction exportée | Commun J1/J2 (Noyau `M_`) | `api/src/moteur/m_stockage/m_sgbd.mjs` | (a, b) |
| `PF-J1M-0094` | `composeView` | Fonction exportée | Commun J1/J2 (Noyau `M_`) | `api/src/moteur/m_stockage/m_changements.mjs` | (sys, parts, journal, defaultSchema) — Compose une vue gelée à partir de la partition système, d'une liste de partitions utilisateur et du … |
| `PF-J1M-0095` | `computeChanges` | Fonction exportée | Commun J1/J2 (Noyau `M_`) | `api/src/moteur/m_stockage/m_changements.mjs` | (base, draft, all, { parts, keys }) — Les changements d'un brouillon, rangés par partition, avec la révision attendue de chacune. |
| `PF-J1M-0096` | `decodePayload` | Fonction exportée | Commun J1/J2 (Noyau `M_`) | `api/src/moteur/m_stockage/m_payload.mjs` | (row, schema) |
| `PF-J1M-0097` | `deepFreeze` | Fonction exportée | Commun J1/J2 (Noyau `M_`) | `api/src/moteur/m_stockage/m_brouillon.mjs` | (value) — P2 : l'état publié est gelé en profondeur — aucune écriture hors transaction n'est possible. |
| `PF-J1M-0098` | `emptyState` | Fonction exportée | Commun J1/J2 (Noyau `M_`) | `api/src/moteur/m_stockage/m_gestionnaire.mjs` | (collections) |
| `PF-J1M-0099` | `filterCollection` | Fonction exportée | Commun J1/J2 (Noyau `M_`) | `api/src/moteur/m_stockage/m_brouillon.mjs` | (collection, predicate) — Les objets d'une collection qui satisfont 'predicate', dans l'ordre de la collection. Sur une façade de brouillon… |
| `PF-J1M-0100` | `identifiant` | Fonction exportée | Commun J1/J2 (Noyau `M_`) | `api/src/moteur/m_stockage/m_gestionnaire.mjs` | (nature, fabriquer) — Un nouvel identifiant de la nature 'nature' : rejoué si une passe précédente l'a tiré, sinon 'fabriquer()'. |
| `PF-J1M-0101` | `indexBy` | Fonction exportée | Commun J1/J2 (Noyau `M_`) | `api/src/moteur/m_stockage/m_index_memoire.mjs` | (collection, field) — Les objets d'une collection rangés par la valeur d'un champ, dans l'ordre de la collection. |
| `PF-J1M-0102` | `journalEntry` | Fonction exportée | Commun J1/J2 (Noyau `M_`) | `api/src/moteur/m_stockage/m_sgbd.mjs` | (entry, seq) |
| `PF-J1M-0103` | `lazyDraft` | Fonction exportée | Commun J1/J2 (Noyau `M_`) | `api/src/moteur/m_stockage/m_brouillon.mjs` | (state) |
| `PF-J1M-0104` | `memo` | Fonction exportée | Commun J1/J2 (Noyau `M_`) | `api/src/moteur/m_stockage/m_index_memoire.mjs` | (collection, name, compute) — Calcul mémorisé pour une collection gelée (même collection → même résultat), refait sur un brouillon. |
| `PF-J1M-0105` | `missingColumns` | Fonction exportée | Commun J1/J2 (Noyau `M_`) | `api/src/moteur/m_stockage/m_payload.mjs` | (schema, required) — Champs sans colonne installée (ou de type incompatible avec leur colonne) : '[{ champ, type, colonne }]'. |
| `PF-J1M-0106` | `objectById` | Fonction exportée | Commun J1/J2 (Noyau `M_`) | `api/src/moteur/m_stockage/m_index_memoire.mjs` | (collection, id) — La collection porte déjà son index primaire. Une lecture par identifiant ne demande ni parcours ni second index, même su… |
| `PF-J1M-0107` | `payloadProjection` | Fonction exportée | Commun J1/J2 (Noyau `M_`) | `api/src/moteur/m_stockage/m_payload.mjs` | (schema, alias = 't', metaAlias = 'm') |
| `PF-J1M-0108` | `payloadWrite` | Fonction exportée | Commun J1/J2 (Noyau `M_`) | `api/src/moteur/m_stockage/m_payload.mjs` | (schema, objects, ids = null, defaultRevision = null, { isUpdate = false } = {}) |
| `PF-J1M-0109` | `readableDraft` | Fonction exportée | Commun J1/J2 (Noyau `M_`) | `api/src/moteur/m_stockage/m_brouillon.mjs` | (draft) — Fige un brouillon de simulation pour le relire (métriques, index) : chaque collection touchée devient un objet gelé qui reprend l… |
| `PF-J1M-0110` | `requiredFields` | Fonction exportée | Commun J1/J2 (Noyau `M_`) | `api/src/moteur/m_stockage/m_payload.mjs` | (objects) — Champs des objets et le type de leurs valeurs JSON (text, numeric, boolean, jsonb ; null si toujours nulles). |
| `PF-J1M-0111` | `reunirRelus` | Fonction exportée | Commun J1/J2 (Noyau `M_`) | `api/src/moteur/m_stockage/m_changements.mjs` | (base, relus) — Vue complète : les lots de la vue, remplacés ligne à ligne par ceux relus pour les users écrits. |
| `PF-J1M-0112` | `settle` | Fonction exportée | Commun J1/J2 (Noyau `M_`) | `api/src/moteur/m_stockage/m_brouillon.mjs` | (draft, state) — Fige le brouillon en objet ordinaire : les collections non touchées reprennent l'objet publié (même référence). |
| `PF-J1M-0113` | `typedRows` | Fonction exportée | Commun J1/J2 (Noyau `M_`) | `api/src/moteur/m_stockage/m_ecrans.mjs` | ({ rows, fields }) |
| `PF-J1M-0114` | `baseOf` | Fonction fléchée exportée | Commun J1/J2 (Noyau `M_`) | `api/src/moteur/m_stockage/m_brouillon.mjs` | La vue publiée d'où part un brouillon (contrôle de sortie d'Object Management). |
| `PF-J1M-0115` | `compatible` | Fonction fléchée exportée | Commun J1/J2 (Noyau `M_`) | `api/src/moteur/m_stockage/m_payload.mjs` | Une colonne de type 'current' accepte des valeurs de type 'wanted' sans conversion. |
| `PF-J1M-0116` | `draftOf` | Fonction fléchée exportée | Commun J1/J2 (Noyau `M_`) | `api/src/moteur/m_stockage/m_brouillon.mjs` | Brouillon de simulation : même copie à la demande qu'une transaction, sans écriture. |
| `PF-J1M-0117` | `hasObjects` | Fonction fléchée exportée | Commun J1/J2 (Noyau `M_`) | `api/src/moteur/m_stockage/m_changements.mjs` | Une collection a-t-elle au moins un objet ? (sans construire la liste de ses clés) |
| `PF-J1M-0118` | `isCollection` | Fonction fléchée exportée | Commun J1/J2 (Noyau `M_`) | `api/src/moteur/m_stockage/m_brouillon.mjs` | (value) => value !== null && typeof value === 'object' && !Array.isArr |
| `PF-J1M-0119` | `lookupExpression` | Fonction fléchée exportée | Commun J1/J2 (Noyau `M_`) | `api/src/moteur/m_stockage/m_payload.mjs` | ({ col, type }, alias = null) => { |
| `PF-J1M-0120` | `objectsWith` | Fonction fléchée exportée | Commun J1/J2 (Noyau `M_`) | `api/src/moteur/m_stockage/m_index_memoire.mjs` | Les objets dont 'field' vaut 'value' (liste vide sinon), dans l'ordre de la collection. |
| `PF-J1M-0121` | `own` | Fonction fléchée exportée | Commun J1/J2 (Noyau `M_`) | `api/src/moteur/m_stockage/m_brouillon.mjs` | (o, id) => typeof id === 'string' && Object.prototype.hasOwnProperty.c |
| `PF-J1M-0122` | `partitionOf` | Fonction fléchée exportée | Commun J1/J2 (Noyau `M_`) | `api/src/moteur/m_stockage/m_tables_noms.mjs` | Partition d'un objet ou d'une entrée de journal : son user, sinon la partition système. |
| `PF-J1M-0123` | `positions` | Fonction fléchée exportée | Commun J1/J2 (Noyau `M_`) | `api/src/moteur/m_stockage/m_index_memoire.mjs` | Rang de chaque objet dans sa collection (pour réunir plusieurs listes d'index dans l'ordre d'origine). |
| `PF-J1M-0124` | `q` | Fonction fléchée exportée | Commun J1/J2 (Noyau `M_`) | `api/src/moteur/m_stockage/m_tables_noms.mjs` | Nom SQL entre guillemets. |
| `PF-J1M-0125` | `sameJson` | Fonction fléchée exportée | Commun J1/J2 (Noyau `M_`) | `api/src/moteur/m_stockage/m_changements.mjs` | (a, b) => a === b ¦¦ JSON.stringify(a) === JSON.stringify(b); |
| `PF-J1M-0126` | `sectionPrefixOfTable` | Fonction fléchée exportée | Commun J1/J2 (Noyau `M_`) | `api/src/moteur/m_stockage/m_tables_noms.mjs` | Préfixe de section d'une table (« AA_MP_plan_items » → « MP », « REG_journal » → « REG »), tel que l'enregistre M_tables. |
| `PF-J1M-0127` | `signatureDe` | Fonction fléchée exportée | Commun J1/J2 (Noyau `M_`) | `api/src/moteur/m_stockage/m_changements.mjs` | Signature d'un état de brouillon (ses changements, sans l'horodatage de l'écriture). |
| `PF-J1M-0128` | `tableName` | Fonction fléchée exportée | Commun J1/J2 (Noyau `M_`) | `api/src/moteur/m_stockage/m_tables_noms.mjs` | Nom de table : préfixe de la section, puis le nom de la collection (« envelopeRequests » → « FN_envelope_requests ») ; pour une collec… |
| `PF-J1M-0129` | `tableOf` | Fonction fléchée exportée | Commun J1/J2 (Noyau `M_`) | `api/src/moteur/m_stockage/m_tables_noms.mjs` | Table d'une collection, selon le catalogue des sections ; hors catalogue, le système (SY_). |
| `PF-J1M-0130` | `touchedIn` | Fonction fléchée exportée | Commun J1/J2 (Noyau `M_`) | `api/src/moteur/m_stockage/m_brouillon.mjs` | Une collection de ce brouillon a-t-elle pu changer ? Faux seulement si la transaction ne l'a jamais lue ni écrite. |
| `PF-J1M-0131` | `tous` | Fonction fléchée exportée | Commun J1/J2 (Noyau `M_`) | `api/src/moteur/m_stockage/m_index_memoire.mjs` | Tous les objets d'une collection, dans l'ordre de la collection (standard d'accès des parcours complets). Mémorisé sur une collection … |
| `PF-J1M-0132` | `draftCollection` | Fonction interne | Commun J1/J2 (Noyau `M_`) | `api/src/moteur/m_stockage/m_brouillon.mjs` | (base) |
| `PF-J1M-0133` | `indexerDependancesLectures` | Fonction interne | Commun J1/J2 (Noyau `M_`) | `api/src/moteur/m_stockage/m_catalogues.mjs` | (rows) |
| `PF-J1M-0134` | `jouerPasse` | Fonction interne | Commun J1/J2 (Noyau `M_`) | `api/src/moteur/m_stockage/m_changements.mjs` | (base, fn, all, ctx, { notes = null, rejoue = null, points = [] }) |
| `PF-J1M-0135` | `obtenirEtatPool` | Fonction interne | Commun J1/J2 (Noyau `M_`) | `api/src/moteur/m_stockage/m_ecrans.mjs` | (pool) |
| `PF-J1M-0136` | `pgText` | Fonction interne | Commun J1/J2 (Noyau `M_`) | `api/src/moteur/m_stockage/m_sgbd.mjs` | (value) — Littéral SQL d'un nom de collection ou de table (identifiants alphanumériques et tirets bas seulement). |
| `PF-J1M-0137` | `resolveKeyCols` | Fonction interne | Commun J1/J2 (Noyau `M_`) | `api/src/moteur/m_stockage/m_ecrans.mjs` | (fields, rows) |
| `PF-J1M-0138` | `rowKey` | Fonction interne | Commun J1/J2 (Noyau `M_`) | `api/src/moteur/m_stockage/m_ecrans.mjs` | (row, keyCols) |
| `PF-J1M-0139` | `typeParsers` | Fonction interne | Commun J1/J2 (Noyau `M_`) | `api/src/moteur/m_stockage/m_sgbd.mjs` | (pg) — Lecture des types métier : un jour (date) reste la chaîne « AAAA-MM-JJ » (jamais un objet Date, sans décalage de fuseau) ; un horoda… |
| `PF-J1M-0140` | `DataManager.allOf` | Méthode de classe | Commun J1/J2 (Noyau `M_`) | `api/src/moteur/m_stockage/m_gestionnaire.mjs` | (collection) |
| `PF-J1M-0141` | `DataManager.apercu` | Méthode de classe | Commun J1/J2 (Noyau `M_`) | `api/src/moteur/m_stockage/m_gestionnaire.mjs` | (userId, fn) |
| `PF-J1M-0142` | `DataManager.callReadOnlyFunction` | Méthode de classe | Commun J1/J2 (Noyau `M_`) | `api/src/moteur/m_stockage/m_gestionnaire.mjs` | (fnName, params = []) |
| `PF-J1M-0143` | `DataManager.close` | Méthode de classe | Commun J1/J2 (Noyau `M_`) | `api/src/moteur/m_stockage/m_gestionnaire.mjs` | () |
| `PF-J1M-0144` | `DataManager.describe` | Méthode de classe | Commun J1/J2 (Noyau `M_`) | `api/src/moteur/m_stockage/m_gestionnaire.mjs` | () |
| `PF-J1M-0145` | `DataManager.directory` | Méthode de classe | Commun J1/J2 (Noyau `M_`) | `api/src/moteur/m_stockage/m_gestionnaire.mjs` | () |
| `PF-J1M-0146` | `DataManager.findBy` | Méthode de classe | Commun J1/J2 (Noyau `M_`) | `api/src/moteur/m_stockage/m_gestionnaire.mjs` | (collection, field, value, { unique = false } = {}) |
| `PF-J1M-0147` | `DataManager.fullMode` | Méthode de classe | Commun J1/J2 (Noyau `M_`) | `api/src/moteur/m_stockage/m_gestionnaire.mjs` | () |
| `PF-J1M-0148` | `DataManager.fullView` | Méthode de classe | Commun J1/J2 (Noyau `M_`) | `api/src/moteur/m_stockage/m_gestionnaire.mjs` | () |
| `PF-J1M-0149` | `DataManager.inContext` | Méthode de classe | Commun J1/J2 (Noyau `M_`) | `api/src/moteur/m_stockage/m_gestionnaire.mjs` | () |
| `PF-J1M-0150` | `DataManager.legacySchema` | Méthode de classe | Commun J1/J2 (Noyau `M_`) | `api/src/moteur/m_stockage/m_gestionnaire.mjs` | () |
| `PF-J1M-0151` | `DataManager.load` | Méthode de classe | Commun J1/J2 (Noyau `M_`) | `api/src/moteur/m_stockage/m_gestionnaire.mjs` | () — ---------- ouverture ---------- |
| `PF-J1M-0152` | `DataManager.lotAu` | Méthode de classe | Commun J1/J2 (Noyau `M_`) | `api/src/moteur/m_stockage/m_gestionnaire.mjs` | (userId, nom, jour) — Une lecture nommée calculée à une autre date ('jour'), pour la révision en cours du profil. Le résultat n'est pas att… |
| `PF-J1M-0153` | `DataManager.metrics` | Méthode de classe | Commun J1/J2 (Noyau `M_`) | `api/src/moteur/m_stockage/m_gestionnaire.mjs` | () |
| `PF-J1M-0154` | `DataManager.mutate` | Méthode de classe | Commun J1/J2 (Noyau `M_`) | `api/src/moteur/m_stockage/m_gestionnaire.mjs` | (fn, { partition, beforeCommit, lotsApres = null } = {}) |
| `PF-J1M-0155` | `DataManager.pgActivitySearch` | Méthode de classe | Commun J1/J2 (Noyau `M_`) | `api/src/moteur/m_stockage/m_gestionnaire.mjs` | (reqId = '') |
| `PF-J1M-0156` | `DataManager.pgHealthStats` | Méthode de classe | Commun J1/J2 (Noyau `M_`) | `api/src/moteur/m_stockage/m_gestionnaire.mjs` | () |
| `PF-J1M-0157` | `DataManager.receipt` | Méthode de classe | Commun J1/J2 (Noyau `M_`) | `api/src/moteur/m_stockage/m_gestionnaire.mjs` | (requestKey) |
| `PF-J1M-0158` | `DataManager.relectureMetrics` | Méthode de classe | Commun J1/J2 (Noyau `M_`) | `api/src/moteur/m_stockage/m_gestionnaire.mjs` | () |
| `PF-J1M-0159` | `DataManager.revisionOf` | Méthode de classe | Commun J1/J2 (Noyau `M_`) | `api/src/moteur/m_stockage/m_gestionnaire.mjs` | (userId) |
| `PF-J1M-0160` | `DataManager.state` | Méthode de classe | Commun J1/J2 (Noyau `M_`) | `api/src/moteur/m_stockage/m_gestionnaire.mjs` | () |
| `PF-J1M-0161` | `DataManager.stateOf` | Méthode de classe | Commun J1/J2 (Noyau `M_`) | `api/src/moteur/m_stockage/m_gestionnaire.mjs` | (ctx) |
| `PF-J1M-0162` | `DataManager.suivreLeSite` | Méthode de classe | Commun J1/J2 (Noyau `M_`) | `api/src/moteur/m_stockage/m_gestionnaire.mjs` | (relire) — 'relire' : appelé maintenant, puis avant toute lecture qui suit un changement de la partition commune. |
| `PF-J1M-0163` | `DataManager.viewOf` | Méthode de classe | Commun J1/J2 (Noyau `M_`) | `api/src/moteur/m_stockage/m_gestionnaire.mjs` | (userId) — ---------- vues ---------- |
| `PF-J1M-0164` | `DataManager.within` | Méthode de classe | Commun J1/J2 (Noyau `M_`) | `api/src/moteur/m_stockage/m_gestionnaire.mjs` | (userId, fn, { skipRefresh = false, screens = false, lotsApres = null } = {}) |
| `PF-J1M-0165` | `DataManager.withinSystem` | Méthode de classe | Commun J1/J2 (Noyau `M_`) | `api/src/moteur/m_stockage/m_gestionnaire.mjs` | (fn) |
| `PF-J1M-0166` | `SgbdEngine.allRevisions` | Méthode de classe | Commun J1/J2 (Noyau `M_`) | `api/src/moteur/m_stockage/m_sgbd.mjs` | () |
| `PF-J1M-0167` | `SgbdEngine.avecUniteSql` | Méthode de classe | Commun J1/J2 (Noyau `M_`) | `api/src/moteur/m_stockage/m_sgbd.mjs` | (fn) — Les aperçus intermédiaires et l'écriture finale utilisent la même transaction. |
| `PF-J1M-0168` | `SgbdEngine.cacheStats` | Méthode de classe | Commun J1/J2 (Noyau `M_`) | `api/src/moteur/m_stockage/m_sgbd.mjs` | () — Compteurs d'exploitation du cache des procédures SQL (M_empreintes, M_lancements, M_versions, MVCC et taille). |
| `PF-J1M-0169` | `SgbdEngine.callReadOnlyFunction` | Méthode de classe | Commun J1/J2 (Noyau `M_`) | `api/src/moteur/m_stockage/m_sgbd.mjs` | (fnName, params = []) — Appelle en transaction READ ONLY une fonction SQL pure nommée 'FUNC_<SEC>_*' dans le schéma actif. |
| `PF-J1M-0170` | `SgbdEngine.close` | Méthode de classe | Commun J1/J2 (Noyau `M_`) | `api/src/moteur/m_stockage/m_sgbd.mjs` | () |
| `PF-J1M-0171` | `SgbdEngine.commit` | Méthode de classe | Commun J1/J2 (Noyau `M_`) | `api/src/moteur/m_stockage/m_sgbd.mjs` | (changes, catalog, { lots, apercu = false, noms = null, travail, revisionSysteme } = {}) — Changements de partitions en une transaction, to… |
| `PF-J1M-0172` | `SgbdEngine.counts` | Méthode de classe | Commun J1/J2 (Noyau `M_`) | `api/src/moteur/m_stockage/m_sgbd.mjs` | () |
| `PF-J1M-0173` | `SgbdEngine.defaultSchema` | Méthode de classe | Commun J1/J2 (Noyau `M_`) | `api/src/moteur/m_stockage/m_sgbd.mjs` | () |
| `PF-J1M-0174` | `SgbdEngine.describe` | Méthode de classe | Commun J1/J2 (Noyau `M_`) | `api/src/moteur/m_stockage/m_sgbd.mjs` | () |
| `PF-J1M-0175` | `SgbdEngine.directory` | Méthode de classe | Commun J1/J2 (Noyau `M_`) | `api/src/moteur/m_stockage/m_sgbd.mjs` | () |
| `PF-J1M-0176` | `SgbdEngine.ensureTables` | Méthode de classe | Commun J1/J2 (Noyau `M_`) | `api/src/moteur/m_stockage/m_sgbd.mjs` | (collections) — Vérifie que chaque collection du site a sa table ; active les lectures nommées installées. |
| `PF-J1M-0177` | `SgbdEngine.enUneTransaction` | Méthode de classe | Commun J1/J2 (Noyau `M_`) | `api/src/moteur/m_stockage/m_sgbd.mjs` | (requetes) — Requêtes jouées ensemble, tout ou rien (catalogues que le site tient à jour à l'ouverture). |
| `PF-J1M-0178` | `SgbdEngine.findAll` | Méthode de classe | Commun J1/J2 (Noyau `M_`) | `api/src/moteur/m_stockage/m_sgbd.mjs` | (collection) — Lit tous les objets d'une seule collection (évite les boucles N+1 de partitions complètes). |
| `PF-J1M-0179` | `SgbdEngine.findBy` | Méthode de classe | Commun J1/J2 (Noyau `M_`) | `api/src/moteur/m_stockage/m_sgbd.mjs` | (collection, field, value) |
| `PF-J1M-0180` | `SgbdEngine.findObject` | Méthode de classe | Commun J1/J2 (Noyau `M_`) | `api/src/moteur/m_stockage/m_sgbd.mjs` | (collection, id) |
| `PF-J1M-0181` | `SgbdEngine.lireLotsDansUnite` | Méthode de classe | Commun J1/J2 (Noyau `M_`) | `api/src/moteur/m_stockage/m_sgbd.mjs` | (travail, userId, day, names) — Lecture ciblée de lots sur la transaction REPEATABLE READ déjà ouverte (aucune écriture, aucun SAVEPOINT). |
| `PF-J1M-0182` | `SgbdEngine.meta` | Méthode de classe | Commun J1/J2 (Noyau `M_`) | `api/src/moteur/m_stockage/m_sgbd.mjs` | () |
| `PF-J1M-0183` | `SgbdEngine.notifyChannel` | Méthode de classe | Commun J1/J2 (Noyau `M_`) | `api/src/moteur/m_stockage/m_sgbd.mjs` | () |
| `PF-J1M-0184` | `SgbdEngine.open` | Méthode de classe | Commun J1/J2 (Noyau `M_`) | `api/src/moteur/m_stockage/m_sgbd.mjs` | () |
| `PF-J1M-0185` | `SgbdEngine.pgActivitySearch` | Méthode de classe | Commun J1/J2 (Noyau `M_`) | `api/src/moteur/m_stockage/m_sgbd.mjs` | (reqId = '') — Recherche lecture seule dans 'pg_stat_activity' par identifiant de corrélation ('application_name = rjs:<reqId>'). |
| `PF-J1M-0186` | `SgbdEngine.pgHealthStats` | Méthode de classe | Commun J1/J2 (Noyau `M_`) | `api/src/moteur/m_stockage/m_sgbd.mjs` | () — Relevé PostgreSQL 17 strictement lecture seule ('pg_stat_database', 'pg_stat_user_tables', 'pg_stat_activity', 'pg_stat_statements'). |
| `PF-J1M-0187` | `SgbdEngine.ping` | Méthode de classe | Commun J1/J2 (Noyau `M_`) | `api/src/moteur/m_stockage/m_sgbd.mjs` | () — Base joignable ? (point de santé) |
| `PF-J1M-0188` | `SgbdEngine.poolStats` | Méthode de classe | Commun J1/J2 (Noyau `M_`) | `api/src/moteur/m_stockage/m_sgbd.mjs` | () |
| `PF-J1M-0189` | `SgbdEngine.publishChange` | Méthode de classe | Commun J1/J2 (Noyau `M_`) | `api/src/moteur/m_stockage/m_sgbd.mjs` | (change) — Publie une annonce de changement aux autres instances connectées à la même base (LISTEN/NOTIFY). |
| `PF-J1M-0190` | `SgbdEngine.readApplications` | Méthode de classe | Commun J1/J2 (Noyau `M_`) | `api/src/moteur/m_stockage/m_sgbd.mjs` | () — Les applications connues de la base : signatures, groupes et profils de service (lecture d'un seul tenant). |
| `PF-J1M-0191` | `SgbdEngine.readChubInterfaces` | Méthode de classe | Commun J1/J2 (Noyau `M_`) | `api/src/moteur/m_stockage/m_sgbd.mjs` | () — Lit en direct la table statique 'M_interfaces' et l'éventuel paramètre 'chub.interfaceActive' (< 1 ms). |
| `PF-J1M-0192` | `SgbdEngine.readPartition` | Méthode de classe | Commun J1/J2 (Noyau `M_`) | `api/src/moteur/m_stockage/m_sgbd.mjs` | (key) — Une partition lue d'un seul instantané : objets, révision et fin du journal dans UNE transaction en lecture seule (REPEATABLE READ)… |
| `PF-J1M-0193` | `SgbdEngine.revisions` | Méthode de classe | Commun J1/J2 (Noyau `M_`) | `api/src/moteur/m_stockage/m_sgbd.mjs` | (keys) |
| `PF-J1M-0194` | `SgbdEngine.subscribeChanges` | Méthode de classe | Commun J1/J2 (Noyau `M_`) | `api/src/moteur/m_stockage/m_sgbd.mjs` | (onChange) — S'abonne aux annonces de changements des autres instances via une connexion dédiée LISTEN. |
| `PF-J1M-0195` | `SgbdEngine.syncChubInterfaceActive` | Méthode de classe | Commun J1/J2 (Noyau `M_`) | `api/src/moteur/m_stockage/m_sgbd.mjs` | (interfaceId) — Synchronise 'M_interfaces.actif' de façon atomique via 'M_PROC_activer_interface(p_id)' (NULL = réinitialisation). |
| `PF-J1M-0196` | `SgbdEngine.throttleStore` | Méthode de classe | Commun J1/J2 (Noyau `M_`) | `api/src/moteur/m_stockage/m_sgbd.mjs` | () — Compteurs d'échecs de connexion partagés par tous les serveurs (voir createThrottle, socle/auth.mjs). |
| `PF-J1M-0197` | `UniteSql.annulerApercu` | Méthode de classe | Commun J1/J2 (Noyau `M_`) | `api/src/moteur/m_stockage/m_sgbd.mjs` | () |
| `PF-J1M-0198` | `UniteSql.fermer` | Méthode de classe | Commun J1/J2 (Noyau `M_`) | `api/src/moteur/m_stockage/m_sgbd.mjs` | () |
| `PF-J1M-0199` | `UniteSql.ouvrir` | Méthode de classe | Commun J1/J2 (Noyau `M_`) | `api/src/moteur/m_stockage/m_sgbd.mjs` | (apercu) |
| `PF-J1M-0200` | `UniteSql.valider` | Méthode de classe | Commun J1/J2 (Noyau `M_`) | `api/src/moteur/m_stockage/m_sgbd.mjs` | () |

### 3.3 JS · Noyau Cycles, Clôtures, Snapshots, Enveloppes & Horloge (`m_cycles/*`, `m_enveloppes/*`) (37)

| Clé Pivot | Nom de l’objet / fonction | Nature | Portée & Réutilisation | Fichier code / SQL | Signature / Rôle |
| :--- | :--- | :--- | :--- | :--- | :--- |
| `PF-J1M-0201` | `m_ajouterJours` | Constante / Contrat exporté | Commun J1/J2 (Noyau `M_`) | `api/src/moteur/m_cycles/m_periodes.mjs` | m_addDays; |
| `PF-J1M-0202` | `M_ENVELOPE_MODES` | Constante / Contrat exporté | Commun J1/J2 (Noyau `M_`) | `api/src/moteur/m_enveloppes/m_regles.mjs` | Object.freeze(['remaining', 'spent']); |
| `PF-J1M-0203` | `M_MOIS_CODES_CYCLE` | Constante / Contrat exporté | Commun J1/J2 (Noyau `M_`) | `api/src/moteur/m_cycles/m_periodes.mjs` | Codes mensuels et motif d'identifiant de cycle (MMMAA_NNNNN). |
| `PF-J1M-0204` | `M_MOTIF_ID_CYCLE` | Constante / Contrat exporté | Commun J1/J2 (Noyau `M_`) | `api/src/moteur/m_cycles/m_periodes.mjs` | /^(JAN¦FEV¦MAR¦AVR¦MAI¦JUN¦JUL¦AOU¦SEP¦OCT¦NOV¦DEC)\d{2}_\d{5,}$/; |
| `PF-J1M-0205` | `M_REQUEST_STATUS_AWAITING_FUNDER` | Constante / Contrat exporté | Commun J1/J2 (Noyau `M_`) | `api/src/moteur/m_enveloppes/m_regles.mjs` | 'awaiting-funder'; |
| `PF-J1M-0206` | `m_bornesCycle` | Fonction exportée | Commun J1/J2 (Noyau `M_`) | `api/src/moteur/m_cycles/m_periodes.mjs` | (cycle, now = today() — Bornes d'un cycle actif : première période (date de début) et période courante (aujourd'hui, ou la première). 'estA… |
| `PF-J1M-0207` | `m_collecterCiblesEnveloppes` | Fonction exportée | Commun J1/J2 (Noyau `M_`) | `api/src/moteur/m_enveloppes/m_regles.mjs` | (socle, extensionName = 'financementTargets') — Collecte les adaptateurs de cibles déclarés par les modules via une extension (ex. 'finance… |
| `PF-J1M-0208` | `M_EXT_L_cloturer` | Fonction exportée | Commun J1/J2 (Noyau `M_`) | `api/src/moteur/m_cycles/m_cloture.mjs` | (tx, om, {…) — Levier générique de clôture atomique d'une période : 1. enregistre l'instantané figé via 'M_EXT_L_figer' (si fourni) ; 2. ex… |
| `PF-J1M-0209` | `M_EXT_L_figer` | Fonction exportée | Commun J1/J2 (Noyau `M_`) | `api/src/moteur/m_cycles/m_snapshots.mjs` | (tx, { id, scope, entityId, payload = {}, items = [], frozenAt = new Date() — Levier moteur de gel d'instantané ('M_EXT_L_figer') : enregis… |
| `PF-J1M-0210` | `M_EXT_L_reporter` | Fonction exportée | Commun J1/J2 (Noyau `M_`) | `api/src/moteur/m_cycles/m_cloture.mjs` | (tx, om, {…) — Levier générique de décision de report d'un point de clôture ('M_closing_decisions'). Crée, met à jour ou annule la décision… |
| `PF-J1M-0211` | `M_EXT_T_enveloppe` | Fonction exportée | Commun J1/J2 (Noyau `M_`) | `api/src/moteur/m_enveloppes/m_regles.mjs` | ({…) — Construit un adaptateur bidirectionnel 'M_EXT_T_enveloppe' entre le vocabulaire générique M8 (''awaiting-funder'', ''remaining'', ''… |
| `PF-J1M-0212` | `m_idCycleDe` | Fonction exportée | Commun J1/J2 (Noyau `M_`) | `api/src/moteur/m_cycles/m_periodes.mjs` | (period, firstIndex) — Identifiant canonique d'un cycle (MMMAA_NNNNN). |
| `PF-J1M-0213` | `m_lignesInstantane` | Fonction exportée | Commun J1/J2 (Noyau `M_`) | `api/src/moteur/m_cycles/m_snapshots.mjs` | (state, scope, entityId, kind = null) — Lignes d'un instantané figé filtrées par 'kind', triées par 'rang' puis 'item_key'. |
| `PF-J1M-0214` | `m_lireInstantane` | Fonction exportée | Commun J1/J2 (Noyau `M_`) | `api/src/moteur/m_cycles/m_snapshots.mjs` | (state, scope, entityId) — Retourne l'instantané figé correspondant à '(scope, entityId)' dans l'état (ou 'null'). |
| `PF-J1M-0215` | `m_pagePeriodes` | Fonction exportée | Commun J1/J2 (Noyau `M_`) | `api/src/moteur/m_cycles/m_periodes.mjs` | (cycle, { before, limit = 24, now = today() — Page de l'historique des périodes, du plus récent au plus ancien. |
| `PF-J1M-0216` | `m_periodeContenant` | Fonction exportée | Commun J1/J2 (Noyau `M_`) | `api/src/moteur/m_cycles/m_periodes.mjs` | (ymd, anchorDay, frequency = 'monthly') — Période contenant une date AAAA-MM-JJ pour un jour d'ancrage (1 à 28) et une cadence. |
| `PF-J1M-0217` | `m_periodeEnveloppe` | Fonction exportée | Commun J1/J2 (Noyau `M_`) | `api/src/moteur/m_enveloppes/m_regles.mjs` | (socle, state, userId, ymd, extensionName = 'financementPeriod') — Résout la période contenant 'ymd' via l'extension déclarée (ex. 'finance… |
| `PF-J1M-0218` | `m_periodeParCle` | Fonction exportée | Commun J1/J2 (Noyau `M_`) | `api/src/moteur/m_cycles/m_periodes.mjs` | (key, anchorDay, frequency = 'monthly') — Période d'une clé (AAAA-MM, AAAA-Q1..Q4 ou AAAA-MM-JJ selon la cadence), ou null si format invali… |
| `PF-J1M-0219` | `m_periodeParIndex` | Fonction exportée | Commun J1/J2 (Noyau `M_`) | `api/src/moteur/m_cycles/m_periodes.mjs` | (index, anchorDay, frequency = 'monthly') |
| `PF-J1M-0220` | `m_periodesEntre` | Fonction exportée | Commun J1/J2 (Noyau `M_`) | `api/src/moteur/m_cycles/m_periodes.mjs` | (fromIndex, toIndex, anchorDay, frequency = 'monthly') — Périodes d'un index à un autre (inclus), dans l'ordre. |
| `PF-J1M-0221` | `m_reconstituerActions` | Fonction exportée | Commun J1/J2 (Noyau `M_`) | `api/src/moteur/m_cycles/m_cloture.mjs` | (state, { userId, since, collections, resolveAction }) — Reconstitue la chronologie des actions d'un utilisateur depuis 'since' (AAAA-MM-JJ… |
| `PF-J1M-0222` | `m_regrouperActions` | Fonction exportée | Commun J1/J2 (Noyau `M_`) | `api/src/moteur/m_cycles/m_cloture.mjs` | (actions) — Regroupe les actions par '(command, objectId, day)' en comptant les répétitions et en gardant la plus récente. |
| `PF-J1M-0223` | `m_syntheseControlesCloture` | Fonction exportée | Commun J1/J2 (Noyau `M_`) | `api/src/moteur/m_cycles/m_cloture.mjs` | (checks, { levelOrder, stateOrder = { fail: 0, warn: 1, later: 2, ok: 3 } }) — Trie et synthétise une liste de contrôles de clôture (compte… |
| `PF-J1M-0224` | `m_validerTypeCibleEnveloppe` | Fonction exportée | Commun J1/J2 (Noyau `M_`) | `api/src/moteur/m_enveloppes/m_regles.mjs` | (value, field = 'targetType') — Valide un nom technique de 'targetType' (extensible à tout domaine). |
| `PF-J1M-0225` | `anneeDe` | Fonction fléchée exportée | Commun J1/J2 (Noyau `M_`) | `api/src/moteur/m_horloge.mjs` | Année et mois d'une date AAAA-MM-JJ (nombres). |
| `PF-J1M-0226` | `euros` | Fonction fléchée exportée | Commun J1/J2 (Noyau `M_`) | `api/src/moteur/m_horloge.mjs` | Centimes → euros (null reste null). |
| `PF-J1M-0227` | `joursRestants` | Fonction fléchée exportée | Commun J1/J2 (Noyau `M_`) | `api/src/moteur/m_horloge.mjs` | Jours restants jusqu'à 'fin' incluse, à partir de 'jour' (0 si la date est passée). |
| `PF-J1M-0228` | `m_enveloppeEnRegime` | Fonction fléchée exportée | Commun J1/J2 (Noyau `M_`) | `api/src/moteur/m_enveloppes/m_regles.mjs` | Enveloppe en régime : montant attribué et date d'attribution présents. |
| `PF-J1M-0229` | `m_estFige` | Fonction fléchée exportée | Commun J1/J2 (Noyau `M_`) | `api/src/moteur/m_cycles/m_snapshots.mjs` | Vrai si '(scope, entityId)' dispose d'un instantané figé. |
| `PF-J1M-0230` | `m_indexDeCle` | Fonction fléchée exportée | Commun J1/J2 (Noyau `M_`) | `api/src/moteur/m_cycles/m_periodes.mjs` | Index absolu d'une période à partir de sa clé (AAAA-MM, AAAA-Q1..Q4, ou AAAA-MM-JJ pour weekly/biweekly). |
| `PF-J1M-0231` | `m_jourLocal` | Fonction fléchée exportée | Commun J1/J2 (Noyau `M_`) | `api/src/moteur/m_cycles/m_cloture.mjs` | Jour local d'un horodatage ISO (AAAA-MM-JJ). |
| `PF-J1M-0232` | `m_periodeApresCle` | Fonction fléchée exportée | Commun J1/J2 (Noyau `M_`) | `api/src/moteur/m_cycles/m_periodes.mjs` | Période qui suit celle d'une clé. |
| `PF-J1M-0233` | `m_periodeDuRang` | Fonction fléchée exportée | Commun J1/J2 (Noyau `M_`) | `api/src/moteur/m_cycles/m_periodes.mjs` | Période d'un rang du cycle (1 pour la première période). |
| `PF-J1M-0234` | `m_rangCycle` | Fonction fléchée exportée | Commun J1/J2 (Noyau `M_`) | `api/src/moteur/m_cycles/m_periodes.mjs` | Rang d'une période dans le cycle (1 pour la première période). |
| `PF-J1M-0235` | `m_veille` | Fonction fléchée exportée | Commun J1/J2 (Noyau `M_`) | `api/src/moteur/m_cycles/m_periodes.mjs` | (ymd) => m_addDays(ymd, -1); |
| `PF-J1M-0236` | `moisDe` | Fonction fléchée exportée | Commun J1/J2 (Noyau `M_`) | `api/src/moteur/m_horloge.mjs` | (ymd) => Number(ymd.slice(5, 7)); |
| `PF-J1M-0237` | `today` | Fonction fléchée exportée | Commun J1/J2 (Noyau `M_`) | `api/src/moteur/m_horloge.mjs` | () => process.env.SOCLE_TODAY ?? new Date().toLocaleDateString('sv-SE' |

### 3.4 JS · Moteur de Lectures SQL & Projections Écrans (`m_lectures/*`) (13)

| Clé Pivot | Nom de l’objet / fonction | Nature | Portée & Réutilisation | Fichier code / SQL | Signature / Rôle |
| :--- | :--- | :--- | :--- | :--- | :--- |
| `PF-J1M-0238` | `prepareScreens` | Fonction async exportée | Commun J1/J2 (Noyau `M_`) | `api/src/moteur/m_lectures/m_donnees_ecran.mjs` | (engine, state, userId, revision, requested) — Prépare en base les lots demandés ('null' : tous), pour la révision lue. Les lots d'une requ… |
| `PF-J1M-0239` | `attacherLots` | Fonction exportée | Commun J1/J2 (Noyau `M_`) | `api/src/moteur/m_lectures/m_donnees_ecran.mjs` | (state, day, data) — Attache à une vue publiée les lots relus par la base dans la transaction qui l'a écrite (sgbd.commit) : ils valent pou… |
| `PF-J1M-0240` | `createLectures` | Fonction exportée | Commun J1/J2 (Noyau `M_`) | `api/src/moteur/m_lectures/m_lectures.mjs` | (declarations, consommations = [], registry = null) — Catalogue des lectures déclarées par les modules, enrichi des consommations déclarées… |
| `PF-J1M-0241` | `enregistrerBrouillon` | Fonction exportée | Commun J1/J2 (Noyau `M_`) | `api/src/moteur/m_lectures/m_donnees_ecran.mjs` | (draft, lots) |
| `PF-J1M-0242` | `lectureEnVigueur` | Fonction exportée | Commun J1/J2 (Noyau `M_`) | `api/src/moteur/m_lectures/m_lectures.mjs` | (state, nom) — La lecture nommée du socle en cours, pour les règles qui ne reçoivent que l'état (ex. financement des projets) : applique la… |
| `PF-J1M-0243` | `lotsPrets` | Fonction exportée | Commun J1/J2 (Noyau `M_`) | `api/src/moteur/m_lectures/m_donnees_ecran.mjs` | (engine, state, requested) — Les lots demandés ('null' : tous) sont-ils là pour cette vue ? Non quand un autre serveur a écrit entre la lec… |
| `PF-J1M-0244` | `planRelecture` | Fonction exportée | Commun J1/J2 (Noyau `M_`) | `api/src/moteur/m_lectures/m_relecture.mjs` | ({ changes, key, revision, jour, lots, engine, base = null, reserves = null, cible = null }) — null signifie « relire intégralement ». Seul… |
| `PF-J1M-0245` | `reprendreLots` | Fonction exportée | Commun J1/J2 (Noyau `M_`) | `api/src/moteur/m_lectures/m_donnees_ecran.mjs` | (precedente, vue, { perimes = false } = {}) — Une vue recomposée pour la même révision du user (partition système changée) garde les lots d… |
| `PF-J1M-0246` | `lotsDe` | Fonction fléchée exportée | Commun J1/J2 (Noyau `M_`) | `api/src/moteur/m_lectures/m_donnees_ecran.mjs` | Les lots calculés par la base pour un état : vue publiée (ou aperçu), sinon brouillon en cours ('nom' optionnel). |
| `PF-J1M-0247` | `reservesDe` | Fonction fléchée exportée | Commun J1/J2 (Noyau `M_`) | `api/src/moteur/m_lectures/m_relecture.mjs` | Ce qu'une écriture ne peut pas changer, d'après la réserve des natures ('reserve', voir 'm_om.owned') : une lecture ne voit pas les li… |
| `PF-J1M-0248` | `screenData` | Fonction fléchée exportée | Commun J1/J2 (Noyau `M_`) | `api/src/moteur/m_lectures/m_donnees_ecran.mjs` | state => snapshots.get(state)?.data; |
| `PF-J1M-0249` | `grouper` | Fonction interne | Commun J1/J2 (Noyau `M_`) | `api/src/moteur/m_lectures/m_lectures.mjs` | (lignes, champ) |
| `PF-J1M-0250` | `reserveEcrite` | Fonction interne | Commun J1/J2 (Noyau `M_`) | `api/src/moteur/m_lectures/m_relecture.mjs` | (change, collection, champ, base) — ''seules'' : les lignes écrites sont toutes réservées, avant comme après ; ''aucune'' : aucune ne l'est… |

### 3.5 JS/SQL · Installation, Schéma, Extensions SQL & Versionnement (`base-de-donnees/moteur/*`) (210)

| Clé Pivot | Nom de l’objet / fonction | Nature | Portée & Réutilisation | Fichier code / SQL | Signature / Rôle |
| :--- | :--- | :--- | :--- | :--- | :--- |
| `PF-J1M-0251` | `CLE_VERSION` | Constante / Contrat exporté | Commun J1/J2 (Noyau `M_`) | `base-de-donnees/moteur/m_version.mjs` | '@installation'; |
| `PF-J1M-0252` | `COLONNES_DU_JOURNAL` | Constante / Contrat exporté | Commun J1/J2 (Noyau `M_`) | `base-de-donnees/schema/declarations.mjs` | Champs des entrées du journal des commandes (M_journal), après ses colonnes techniques. |
| `PF-J1M-0253` | `COMPORTEMENTS_PAR_DEFAUT` | Constante / Contrat exporté | Commun J1/J2 (Noyau `M_`) | `base-de-donnees/schema/details.mjs` | Les mêmes, en valeurs : ce que reçoit une enveloppe d'avant ces réglages. |
| `PF-J1M-0254` | `DETAILS` | Constante / Contrat exporté | Commun J1/J2 (Noyau `M_`) | `base-de-donnees/schema/details.mjs` | Object.freeze(details.map((d) => Object.freeze({ |
| `PF-J1M-0255` | `DETAILS_PAR_PARENT` | Constante / Contrat exporté | Commun J1/J2 (Noyau `M_`) | `base-de-donnees/schema/details.mjs` | new Map(); |
| `PF-J1M-0256` | `FICHIERS` | Constante / Contrat exporté | Commun J1/J2 (Noyau `M_`) | `base-de-donnees/moteur/m_installer.mjs` | [ |
| `PF-J1M-0257` | `LISTES_GARANTIES` | Constante / Contrat exporté | Commun J1/J2 (Noyau `M_`) | `base-de-donnees/schema/declarations.mjs` | Garanties de la base (contrôles CHECK) sur les collections du grand noyau. Une règle = une contrainte 'g_<table>_<champ>_<sorte>', pos… |
| `PF-J1M-0258` | `M_COLONNES_DU_JOURNAL` | Constante / Contrat exporté | Commun J1/J2 (Noyau `M_`) | `base-de-donnees/moteur/m_autonome.mjs` | Colonnes des entrées du journal des commandes ('M_journal'). |
| `PF-J1M-0259` | `M_COLONNES_SYSTEME` | Constante / Contrat exporté | Commun J1/J2 (Noyau `M_`) | `base-de-donnees/moteur/m_autonome.mjs` | Colonnes des collections système du moteur ('SYSTEM_COLLECTIONS'). |
| `PF-J1M-0260` | `M_COLONNES_TECHNIQUES` | Constante / Contrat exporté | Commun J1/J2 (Noyau `M_`) | `base-de-donnees/moteur/m_tables.mjs` | Colonnes techniques de chaque table de collection (zéro plomberie OM dupliquée : les colonnes métier viennent après). |
| `PF-J1M-0261` | `M_COLONNES_TECHNIQUES_JOURNAL` | Constante / Contrat exporté | Commun J1/J2 (Noyau `M_`) | `base-de-donnees/moteur/m_tables.mjs` | ['seq', 'at', 'command', 'user_id', 'outcome', NULL_FIELDS]; |
| `PF-J1M-0262` | `m_desinstaller` | Constante / Contrat exporté | Commun J1/J2 (Noyau `M_`) | `base-de-donnees/moteur/m_desinstaller.mjs` | Alias court symétrique à 'f_uninstall'. |
| `PF-J1M-0263` | `M_EXT_C_contratsEtage0` | Constante / Contrat exporté | Commun J1/J2 (Noyau `M_`) | `base-de-donnees/moteur/m_extensions_sql.mjs` | Contrats canoniques des bus d'étage 0 (admission brute des modules vers le moteur). Une colonne qui porte une valeur par défaut (3e él… |
| `PF-J1M-0264` | `M_FICHIERS_NOYAU` | Constante / Contrat exporté | Commun J1/J2 (Noyau `M_`) | `base-de-donnees/moteur/m_autonome.mjs` | Fichiers SQL du noyau et des organes moteur M6→M9. |
| `PF-J1M-0265` | `M_FICHIERS_NOYAU` | Constante / Contrat exporté | Commun J1/J2 (Noyau `M_`) | `base-de-donnees/moteur/m_installer.mjs` | ['m_noyau']; |
| `PF-J1M-0266` | `M_FICHIERS_ORGANES` | Constante / Contrat exporté | Commun J1/J2 (Noyau `M_`) | `base-de-donnees/moteur/m_autonome.mjs` | ['m_primitives', 'm_temps', 'm_enveloppes', 'm_cycles', 'm_cycles_clot |
| `PF-J1M-0267` | `M_FICHIERS_ORGANES` | Constante / Contrat exporté | Commun J1/J2 (Noyau `M_`) | `base-de-donnees/moteur/m_installer.mjs` | Fichiers SQL des organes moteur M6→M9 (installés si leurs tables requises sont présentes, après les bus M_EXT_0_*). |
| `PF-J1M-0268` | `M_OM_BASE` | Constante / Contrat exporté | Commun J1/J2 (Noyau `M_`) | `base-de-donnees/moteur/m_autonome.mjs` | Colonnes Object Management communes à toutes les entités gérées par le moteur. |
| `PF-J1M-0269` | `M_PURE_SYSTEM_COLLECTIONS` | Constante / Contrat exporté | Commun J1/J2 (Noyau `M_`) | `base-de-donnees/moteur/m_autonome.mjs` | Collections purement système (user_id IS NULL). |
| `PF-J1M-0270` | `M_RENOMMAGES_TABLES` | Constante / Contrat exporté | Commun J1/J2 (Noyau `M_`) | `base-de-donnees/moteur/m_tables.mjs` | Correspondance ancien nom de table → nouveau nom de table (migration transparente de base vivante). |
| `PF-J1M-0271` | `M_TABLES_ADMINISTREES` | Constante / Contrat exporté | Commun J1/J2 (Noyau `M_`) | `base-de-donnees/moteur/m_tables.mjs` | Réglages tenus en base par l'administration (interfaces, applications) : repris tels quels lors d'un rechargement. |
| `PF-J1M-0272` | `M_TABLES_BASE` | Constante / Contrat exporté | Commun J1/J2 (Noyau `M_`) | `base-de-donnees/moteur/m_tables.mjs` | ' |
| `PF-J1M-0273` | `M_TABLES_CATALOGUES` | Constante / Contrat exporté | Commun J1/J2 (Noyau `M_`) | `base-de-donnees/moteur/m_tables.mjs` | Tables catalogue installées par le moteur (conservées lors d'une réinitialisation du pool d'essais). |
| `PF-J1M-0274` | `M_TABLES_NON_REPRISES` | Constante / Contrat exporté | Commun J1/J2 (Noyau `M_`) | `base-de-donnees/moteur/m_tables.mjs` | Tables techniques régénérées à l'installation (non reprises d'une ancienne base lors d'un rechargement). |
| `PF-J1M-0275` | `OM_BASE` | Constante / Contrat exporté | Commun J1/J2 (Noyau `M_`) | `base-de-donnees/schema/declarations.mjs` | Champs communs Object Management partagés par la quasi-totalité des objets métier. |
| `PF-J1M-0276` | `PURE_SYSTEM_COLLECTIONS` | Constante / Contrat exporté | Commun J1/J2 (Noyau `M_`) | `base-de-donnees/schema/declarations.mjs` | Collections purement système (user_id IS NULL) : jamais présentes dans une partition utilisateur. |
| `PF-J1M-0277` | `rechargerDepuis` | Constante / Contrat exporté | Commun J1/J2 (Noyau `M_`) | `base-de-donnees/moteur/m_recharger.mjs` | Alias conservé pour compatibilité : exécute 'm_rechargerDepuis' (100 % autonome par défaut). |
| `PF-J1M-0278` | `archiverJournal` | Fonction async exportée | Commun J1/J2 (Noyau `M_`) | `base-de-donnees/moteur/m_preparer.mjs` | (url, { retentionJours, dryRun = false } = {}) — Archive / purge les anciennes entrées de 'M_journal' selon 'moteur.journalRetentionJours' … |
| `PF-J1M-0279` | `catalogue` | Fonction async exportée | Commun J1/J2 (Noyau `M_`) | `base-de-donnees/moteur/m_introspection.mjs` | (client, table) — Champ → colonne d'une table, d'après le catalogue M_colonnes (ou PARAM_colonnes sur une ancienne base). |
| `PF-J1M-0280` | `clePrimaire` | Fonction async exportée | Commun J1/J2 (Noyau `M_`) | `base-de-donnees/moteur/m_introspection.mjs` | (client, table, schema = null) |
| `PF-J1M-0281` | `colonnes` | Fonction async exportée | Commun J1/J2 (Noyau `M_`) | `base-de-donnees/moteur/m_introspection.mjs` | (client, table, schema = null) |
| `PF-J1M-0282` | `empreinte` | Fonction async exportée | Commun J1/J2 (Noyau `M_`) | `base-de-donnees/moteur/m_introspection.mjs` | (client, table, cols, cle, types, typesSource = null, schema = null) — Empreinte des lignes d'une table sur des colonnes données (valeurs c… |
| `PF-J1M-0283` | `existe` | Fonction async exportée | Commun J1/J2 (Noyau `M_`) | `base-de-donnees/moteur/m_introspection.mjs` | (client, table, schema = null) |
| `PF-J1M-0284` | `imposerPresence` | Fonction async exportée | Commun J1/J2 (Noyau `M_`) | `base-de-donnees/schema/entites.mjs` | (client, t, col) — Les lignes anciennes incomplètes restent consultables. Les nouvelles sont contrôlées immédiatement. Le NOT NULL natif re… |
| `PF-J1M-0285` | `installer` | Fonction async exportée | Commun J1/J2 (Noyau `M_`) | `base-de-donnees/moteur/m_installer.mjs` | (url, { modules, collections, recharger, extensionsSql = [], ancienneUrl = null } = {}) — Installe la base désignée par 'url' (son schéma c… |
| `PF-J1M-0286` | `installerApplications` | Fonction async exportée | Commun J1/J2 (Noyau `M_`) | `base-de-donnees/moteur/m_installer_applications.mjs` | (client, applications) |
| `PF-J1M-0287` | `installerCataloguesSocle` | Fonction async exportée | Commun J1/J2 (Noyau `M_`) | `base-de-donnees/moteur/m_installer.mjs` | (client, plan, { modules } = {}) |
| `PF-J1M-0288` | `installerDetails` | Fonction async exportée | Commun J1/J2 (Noyau `M_`) | `base-de-donnees/schema/details.mjs` | (client, plan) — Crée les tables de détails normalisés, leurs fonctions/procédures et les inscrit dans M_details. |
| `PF-J1M-0289` | `installerObjets` | Fonction async exportée | Commun J1/J2 (Noyau `M_`) | `base-de-donnees/moteur/m_installer.mjs` | (client, tables, version, { extensionsSql = [], libererVerrous = false } = {}) — Installe le noyau SQL M_ (current_schema(), zéro verrou gl… |
| `PF-J1M-0290` | `m_desinstallerAutonome` | Fonction async exportée | Commun J1/J2 (Noyau `M_`) | `base-de-donnees/moteur/m_desinstaller.mjs` | (urlOuClient, {…) — Désinstalle le moteur 'M_' d'un schéma PostgreSQL, symétriquement à 'f_uninstall'. data?: boolean, schema?: string ¦ nu… |
| `PF-J1M-0291` | `m_installerAutonome` | Fonction async exportée | Commun J1/J2 (Noyau `M_`) | `base-de-donnees/moteur/m_autonome.mjs` | (url, {…) — interfaces?: Array<{ id: number, code: string, libelle: string, role?: 'standard' ¦ 'specifique', basePath: string, description… |
| `PF-J1M-0292` | `m_rechargerDepuis` | Fonction async exportée | Commun J1/J2 (Noyau `M_`) | `base-de-donnees/moteur/m_recharger.mjs` | (ancienneUrl, neuve, plan, {…) — renommages?: Record<string, string>, details?: Array<{ parent: string, table: string }>, migrations?: Arra… |
| `PF-J1M-0293` | `nettoyerCache` | Fonction async exportée | Commun J1/J2 (Noyau `M_`) | `base-de-donnees/moteur/m_preparer.mjs` | (url, { retentionJours = 30 } = {}) — Purge le journal des lancements au-delà de 'retentionJours' (défaut 30) et supprime les lignes orphel… |
| `PF-J1M-0294` | `ouvrirBaseEssai` | Fonction async exportée | Commun J1/J2 (Noyau `M_`) | `base-de-donnees/moteur/m_base_essai.mjs` | ({ modules, collections, installer = true, frais = false } = {}) — Ouvre un schéma d'essai neuf et l'installe pour les modules donnés (par … |
| `PF-J1M-0295` | `planDInstallation` | Fonction async exportée | Commun J1/J2 (Noyau `M_`) | `base-de-donnees/moteur/m_installer.mjs` | ({ modules, collections, schemasCollections = {}, inclureFksKind = false } = {}) |
| `PF-J1M-0296` | `poserGaranties` | Fonction async exportée | Commun J1/J2 (Noyau `M_`) | `base-de-donnees/moteur/m_installer.mjs` | (client, plan) |
| `PF-J1M-0297` | `preparer` | Fonction async exportée | Commun J1/J2 (Noyau `M_`) | `base-de-donnees/moteur/m_preparer.mjs` | (url, { jour = jourLocal() — Prépare les tables de résultats de toutes les sections déclarées dans M_procedures pour un jour donné. |
| `PF-J1M-0298` | `purgerPoolEssais` | Fonction async exportée | Commun J1/J2 (Noyau `M_`) | `base-de-donnees/moteur/m_base_essai.mjs` | (runId) — Supprime tous les schémas créés pour un run du pool (appelé par les lanceurs de tests en 'finally'). |
| `PF-J1M-0299` | `acquerirDuPool` | Fonction async interne | Commun J1/J2 (Noyau `M_`) | `base-de-donnees/moteur/m_base_essai.mjs` | (racineHref, runId, version) |
| `PF-J1M-0300` | `assurerTablePool` | Fonction async interne | Commun J1/J2 (Noyau `M_`) | `base-de-donnees/moteur/m_base_essai.mjs` | (client) |
| `PF-J1M-0301` | `avecClient` | Fonction async interne | Commun J1/J2 (Noyau `M_`) | `base-de-donnees/moteur/m_base_essai.mjs` | (url, fn) |
| `PF-J1M-0302` | `enregistrerDansPool` | Fonction async interne | Commun J1/J2 (Noyau `M_`) | `base-de-donnees/moteur/m_base_essai.mjs` | (racineHref, runId, schema, version) |
| `PF-J1M-0303` | `executer` | Fonction async interne | Commun J1/J2 (Noyau `M_`) | `base-de-donnees/moteur/m_base_essai.mjs` | (url, sql) |
| `PF-J1M-0304` | `installerCataloguesDeclaratifs` | Fonction async interne | Commun J1/J2 (Noyau `M_`) | `base-de-donnees/moteur/m_autonome.mjs` | (client, {…) — Installe les catalogues déclaratifs (états, transitions, diagnostics, listes, réglages, formules, interfaces, applications). |
| `PF-J1M-0305` | `libererVersPool` | Fonction async interne | Commun J1/J2 (Noyau `M_`) | `base-de-donnees/moteur/m_base_essai.mjs` | (racineHref, urlHref, schema, version) |
| `PF-J1M-0306` | `mesurerLesTables` | Fonction async interne | Commun J1/J2 (Noyau `M_`) | `base-de-donnees/moteur/m_autonome.mjs` | (client, entites = []) |
| `PF-J1M-0307` | `mesurerLesTables` | Fonction async interne | Commun J1/J2 (Noyau `M_`) | `base-de-donnees/moteur/m_installer.mjs` | (client) — Statistiques des tables rechargées, pour que PostgreSQL choisisse le bon plan dès l'ouverture du site. Le passage automatique du… |
| `PF-J1M-0308` | `poserGarantiesAutonome` | Fonction async interne | Commun J1/J2 (Noyau `M_`) | `base-de-donnees/moteur/m_autonome.mjs` | (client, entites) |
| `PF-J1M-0309` | `reinitialiserSchema` | Fonction async interne | Commun J1/J2 (Noyau `M_`) | `base-de-donnees/moteur/m_base_essai.mjs` | (url, version) |
| `PF-J1M-0310` | `resoudreSource` | Fonction async interne | Commun J1/J2 (Noyau `M_`) | `base-de-donnees/moteur/m_recharger.mjs` | (ancienne, cible, renommages = M_RENOMMAGES_TABLES, schema = null) — Résout la table source dans l'ancienne base pour une table cible 'cibl… |
| `PF-J1M-0311` | `schemaVide` | Fonction async interne | Commun J1/J2 (Noyau `M_`) | `base-de-donnees/moteur/m_autonome.mjs` | (client) |
| `PF-J1M-0312` | `schemaVide` | Fonction async interne | Commun J1/J2 (Noyau `M_`) | `base-de-donnees/moteur/m_installer.mjs` | (client) |
| `PF-J1M-0313` | `supprimerCompagnons` | Fonction async interne | Commun J1/J2 (Noyau `M_`) | `base-de-donnees/moteur/m_base_essai.mjs` | (clientOuExec, schema) |
| `PF-J1M-0314` | `supprimerSansCascade` | Fonction async interne | Commun J1/J2 (Noyau `M_`) | `base-de-donnees/moteur/m_desinstaller.mjs` | (client, items) — Exécute une liste de requêtes 'DROP' SANS 'CASCADE' en résolvant l'ordre topologique des dépendances internes par passes … |
| `PF-J1M-0315` | `tableExisteDans` | Fonction async interne | Commun J1/J2 (Noyau `M_`) | `base-de-donnees/moteur/m_desinstaller.mjs` | (client, sch, nom) |
| `PF-J1M-0316` | `validerContrainte` | Fonction async interne | Commun J1/J2 (Noyau `M_`) | `base-de-donnees/moteur/m_installer.mjs` | (client, refTable, nom, sqlAjout, codeIgnore) |
| `PF-J1M-0317` | `verifierCataloguesCalculs` | Fonction async interne | Commun J1/J2 (Noyau `M_`) | `base-de-donnees/moteur/m_preparer.mjs` | (client) — Contrôle que les catalogues installés ('M_formules', 'M_reglages') sont bien présents. |
| `PF-J1M-0318` | `verifierVersion` | Fonction async interne | Commun J1/J2 (Noyau `M_`) | `base-de-donnees/moteur/m_preparer.mjs` | (client) |
| `PF-J1M-0319` | `adresseDesEssais` | Fonction exportée | Commun J1/J2 (Noyau `M_`) | `base-de-donnees/moteur/m_base_essai.mjs` | () — L'adresse de la base qui accueille les schémas d'essai ; erreur explicite si elle manque ou si c'est le site réel. |
| `PF-J1M-0320` | `adresseDuSite` | Fonction exportée | Commun J1/J2 (Noyau `M_`) | `base-de-donnees/moteur/m_base_essai.mjs` | () — L'adresse PostgreSQL du site réel (api/data/site.env), ou null. |
| `PF-J1M-0321` | `controlesRelations` | Fonction exportée | Commun J1/J2 (Noyau `M_`) | `base-de-donnees/schema/entites.mjs` | (relations, litteral) |
| `PF-J1M-0322` | `declaredBusinessIndexesOf` | Fonction exportée | Commun J1/J2 (Noyau `M_`) | `base-de-donnees/schema/declarations.mjs` | (collection) — Index métier composites / uniques partiels déclarés pour une collection. |
| `PF-J1M-0323` | `declaredChecksOf` | Fonction exportée | Commun J1/J2 (Noyau `M_`) | `base-de-donnees/schema/declarations.mjs` | (collection, table, fields) — Contrôles CHECK attendus pour une table, d'après ses colonnes présentes ('fields' : clé → { col, type }). Les… |
| `PF-J1M-0324` | `declaredColumnsOf` | Fonction exportée | Commun J1/J2 (Noyau `M_`) | `base-de-donnees/schema/declarations.mjs` | (collection) — Colonnes métier déclarées pour une collection (Map<fieldKey, pgType>). |
| `PF-J1M-0325` | `declaredForeignKeysOf` | Fonction exportée | Commun J1/J2 (Noyau `M_`) | `base-de-donnees/schema/declarations.mjs` | (collection, table, fields, kindDef = null, kindToCollection = null) — Clés étrangères composites '(user_id, col) → targetTable (user_id, i… |
| `PF-J1M-0326` | `declaredIndexesOf` | Fonction exportée | Commun J1/J2 (Noyau `M_`) | `base-de-donnees/schema/declarations.mjs` | (collection) — Index de recherche déclarés pour une collection ('[{ field, type, unique, parUtilisateur? }]'). |
| `PF-J1M-0327` | `decrireEntites` | Fonction exportée | Commun J1/J2 (Noyau `M_`) | `base-de-donnees/schema/entites.mjs` | (plan) |
| `PF-J1M-0328` | `fichiersInstallables` | Fonction exportée | Commun J1/J2 (Noyau `M_`) | `base-de-donnees/moteur/m_installer.mjs` | (tables) — Installation modulaire fichier par fichier : chaque script SQL ne s'installe que si toutes ses dépendances existent. |
| `PF-J1M-0329` | `filtresEtat` | Fonction exportée | Commun J1/J2 (Noyau `M_`) | `base-de-donnees/moteur/m_installer.mjs` | (fichier) — Filtres d'état compilés depuis M_etats. |
| `PF-J1M-0330` | `isSystemCatalogCollection` | Fonction exportée | Commun J1/J2 (Noyau `M_`) | `base-de-donnees/schema/declarations.mjs` | (collection) — Collection de catalogue système (lecture seule, user_id IS NULL) : inutile dans les lectures de partition user. |
| `PF-J1M-0331` | `isSystemOnlyCollection` | Fonction exportée | Commun J1/J2 (Noyau `M_`) | `base-de-donnees/schema/declarations.mjs` | (collection) — Collection purement système ou catalogue (user_id IS NULL) : exclue du UNION ALL des lectures de partition user. |
| `PF-J1M-0332` | `m_collecterAutorisationsMigrations` | Fonction exportée | Commun J1/J2 (Noyau `M_`) | `base-de-donnees/moteur/m_recharger.mjs` | (migrations, tablesDuPlan) — Agrège les tables et colonnes historiques autorisées à disparaître pour un jeu de migrations actives dans le p… |
| `PF-J1M-0333` | `m_compilerExtensionsSql` | Fonction exportée | Commun J1/J2 (Noyau `M_`) | `base-de-donnees/moteur/m_extensions_sql.mjs` | (declarations = [], tablesDisponibles = new Set() — Compile toutes les extensions SQL 'M_EXT_' dans l'ordre strict des étages (0 → 1 → 2 → … |
| `PF-J1M-0334` | `m_compilerSchemaSql` | Fonction exportée | Commun J1/J2 (Noyau `M_`) | `base-de-donnees/moteur/m_schema.mjs` | (table, schema, { tableOf = null, listesEtats = null } = {}) — Compile une déclaration 'M_EXT_C_schema' en artefacts PostgreSQL (colonnes, … |
| `PF-J1M-0335` | `m_parserChampSchema` | Fonction exportée | Commun J1/J2 (Noyau `M_`) | `base-de-donnees/moteur/m_schema.mjs` | (nom, spec) — Parse une spécification compacte de champ en descripteur normalisé (PG + JS). |
| `PF-J1M-0336` | `m_urlAvecSchema` | Fonction exportée | Commun J1/J2 (Noyau `M_`) | `base-de-donnees/moteur/m_autonome.mjs` | (url, schema) — Construit une URL PostgreSQL fixant le 'search_path' sur le schéma demandé ('options=-c search_path="<schema>"'). Préserve … |
| `PF-J1M-0337` | `m_validerParSchema` | Fonction exportée | Commun J1/J2 (Noyau `M_`) | `base-de-donnees/moteur/m_schema.mjs` | (schema, obj, { partiel = false, listesEtats = null } = {}) — Valide un objet JS contre un schéma 'M_EXT_C_schema'. Rend la liste d'erreurs… |
| `PF-J1M-0338` | `memeBase` | Fonction exportée | Commun J1/J2 (Noyau `M_`) | `base-de-donnees/moteur/m_base_essai.mjs` | (a, b) — Hôte, port et nom de base d'une adresse PostgreSQL (sans utilisateur, mot de passe ni options). |
| `PF-J1M-0339` | `objetsSql` | Fonction exportée | Commun J1/J2 (Noyau `M_`) | `base-de-donnees/moteur/m_installer.mjs` | (fichiers = [...M_FICHIERS_NOYAU, ...M_FICHIERS_ORGANES, ...FICHIERS, EXTENSION]) — Objets SQL déclarés dans une liste de fichiers (y compr… |
| `PF-J1M-0340` | `proceduresDeclarees` | Fonction exportée | Commun J1/J2 (Noyau `M_`) | `base-de-donnees/moteur/m_procedures_declarees.mjs` | (script) — Procédures déclarées par un script ("M_PROC_declarer_procedure"). 'enregistree' est faux quand la lecture est relue à chaque foi… |
| `PF-J1M-0341` | `reprendreBaseEssai` | Fonction exportée | Commun J1/J2 (Noyau `M_`) | `base-de-donnees/moteur/m_base_essai.mjs` | (url) — Reprend un schéma d'essai déjà ouvert par un autre processus. Refusé si c'est la base du site réel. |
| `PF-J1M-0342` | `scriptDesTables` | Fonction exportée | Commun J1/J2 (Noyau `M_`) | `base-de-donnees/moteur/m_installer.mjs` | (plan, { extraEtats = [], extraTransitions = [] } = {}) |
| `PF-J1M-0343` | `typeMetier` | Fonction exportée | Commun J1/J2 (Noyau `M_`) | `base-de-donnees/schema/declarations.mjs` | (table, champ, type) |
| `PF-J1M-0344` | `utiliserApplications` | Fonction exportée | Commun J1/J2 (Noyau `M_`) | `base-de-donnees/schema/declarations.mjs` | (declarations = null) — Applications autonomes dont les collections s'installent : les déclarations du module « applications » installé (un… |
| `PF-J1M-0345` | `versionInstallation` | Fonction exportée | Commun J1/J2 (Noyau `M_`) | `base-de-donnees/moteur/m_version.mjs` | () — Version des scripts d'installation présents dans le dépôt. |
| `PF-J1M-0346` | `applicationCatalog` | Fonction interne | Commun J1/J2 (Noyau `M_`) | `base-de-donnees/schema/declarations.mjs` | () |
| `PF-J1M-0347` | `clesEtrangeresDeKind` | Fonction interne | Commun J1/J2 (Noyau `M_`) | `base-de-donnees/moteur/m_autonome.mjs` | (collection, table, champs, kindDef, kindToCollection, resolveTable = tableOf) |
| `PF-J1M-0348` | `colonnesDe` | Fonction interne | Commun J1/J2 (Noyau `M_`) | `base-de-donnees/moteur/m_autonome.mjs` | (declarees, techniques, { kind = null, entite = true } = {}) |
| `PF-J1M-0349` | `colonnesDe` | Fonction interne | Commun J1/J2 (Noyau `M_`) | `base-de-donnees/moteur/m_installer.mjs` | (table, declarees, techniques, { kind = null, entite = true } = {}) |
| `PF-J1M-0350` | `completerBranche` | Fonction interne | Commun J1/J2 (Noyau `M_`) | `base-de-donnees/moteur/m_extensions_sql.mjs` | (sqlTexte, colonnes) — Complète une branche des colonnes facultatives qu'elle ne fournit pas : un module écrit avant elles reste branchable. |
| `PF-J1M-0351` | `controlesRelations` | Fonction interne | Commun J1/J2 (Noyau `M_`) | `base-de-donnees/moteur/m_autonome.mjs` | (relations) |
| `PF-J1M-0352` | `decrireEntitesAutonome` | Fonction interne | Commun J1/J2 (Noyau `M_`) | `base-de-donnees/moteur/m_autonome.mjs` | (plan) |
| `PF-J1M-0353` | `fichiers` | Fonction interne | Commun J1/J2 (Noyau `M_`) | `base-de-donnees/moteur/m_version.mjs` | (dossier) |
| `PF-J1M-0354` | `fusionnerLiens` | Fonction interne | Commun J1/J2 (Noyau `M_`) | `base-de-donnees/schema/declarations.mjs` | (...cartes) |
| `PF-J1M-0355` | `identifiantPoolActif` | Fonction interne | Commun J1/J2 (Noyau `M_`) | `base-de-donnees/moteur/m_base_essai.mjs` | () |
| `PF-J1M-0356` | `jourLocal` | Fonction interne | Commun J1/J2 (Noyau `M_`) | `base-de-donnees/moteur/m_preparer.mjs` | (date = new Date() |
| `PF-J1M-0357` | `liens` | Fonction interne | Commun J1/J2 (Noyau `M_`) | `base-de-donnees/schema/declarations.mjs` | (parCollection) — Index des liens : (user_id, champ), dans l'ordre des jointures des vues VIEW_* et des contrôles de liens cassés. Un lien … |
| `PF-J1M-0358` | `liensPartiels` | Fonction interne | Commun J1/J2 (Noyau `M_`) | `base-de-donnees/schema/declarations.mjs` | (parCollection) — Index partiels ('WHERE champ IS NOT NULL') pour les liens nullables clairsemés : zéro entrée B-tree pour les NULL. |
| `PF-J1M-0359` | `nettoyerALaSortie` | Fonction interne | Commun J1/J2 (Noyau `M_`) | `base-de-donnees/moteur/m_base_essai.mjs` | () |
| `PF-J1M-0360` | `nomDeColonne` | Fonction interne | Commun J1/J2 (Noyau `M_`) | `base-de-donnees/moteur/m_autonome.mjs` | (champ, pris) |
| `PF-J1M-0361` | `nomDeColonne` | Fonction interne | Commun J1/J2 (Noyau `M_`) | `base-de-donnees/moteur/m_installer.mjs` | (champ, pris) |
| `PF-J1M-0362` | `objetsCreesPar` | Fonction interne | Commun J1/J2 (Noyau `M_`) | `base-de-donnees/moteur/m_autonome.mjs` | (script) |
| `PF-J1M-0363` | `objetsCreesPar` | Fonction interne | Commun J1/J2 (Noyau `M_`) | `base-de-donnees/moteur/m_installer.mjs` | (script) |
| `PF-J1M-0364` | `objetsRequisPar` | Fonction interne | Commun J1/J2 (Noyau `M_`) | `base-de-donnees/moteur/m_autonome.mjs` | (script, propres = new Set() |
| `PF-J1M-0365` | `objetsRequisPar` | Fonction interne | Commun J1/J2 (Noyau `M_`) | `base-de-donnees/moteur/m_installer.mjs` | (script, propres = new Set() |
| `PF-J1M-0366` | `scriptDetail` | Fonction interne | Commun J1/J2 (Noyau `M_`) | `base-de-donnees/schema/details.mjs` | ({ parent, champ, table, type, colonnes, lecture, champs, valeurs, lignes }) |
| `PF-J1M-0367` | `selectVide` | Fonction interne | Commun J1/J2 (Noyau `M_`) | `base-de-donnees/moteur/m_extensions_sql.mjs` | (colonnes) |
| `PF-J1M-0368` | `validerIdentSql` | Fonction interne | Commun J1/J2 (Noyau `M_`) | `base-de-donnees/moteur/m_autonome.mjs` | (nom, quoi) |
| `PF-J1M-0369` | `verifierNomEtDag` | Fonction interne | Commun J1/J2 (Noyau `M_`) | `base-de-donnees/moteur/m_extensions_sql.mjs` | (nom, sqlTexte) |
| `PF-J1M-0370` | `M_EXT_1_flux` | Fonction SQL | Commun J1/J2 (Noyau `M_`) | `base-de-donnees/moteur/m_temps.sql` | (profil text, debut date, jusqua date, aujourdhui date, partages boolean DEFAULT false) |
| `PF-J1M-0371` | `M_EXT_1_taxonomie` | Fonction SQL | Commun J1/J2 (Noyau `M_`) | `base-de-donnees/moteur/m_plafonds.sql` | (p_profil text, p_cle_reglage text, p_filtre_type text DEFAULT NULL, p_sens_filtre text DEFAULT NULL) |
| `PF-J1M-0372` | `M_EXT_2_enveloppes` | Fonction SQL | Commun J1/J2 (Noyau `M_`) | `base-de-donnees/moteur/m_enveloppes.sql` | (profil text, jour date, partagees boolean DEFAULT false) |
| `PF-J1M-0373` | `M_EXT_2_plafonds` | Fonction SQL | Commun J1/J2 (Noyau `M_`) | `base-de-donnees/moteur/m_plafonds.sql` | (p_profil text, p_conteneur_id text, p_snapshot_id text DEFAULT NULL) |
| `PF-J1M-0374` | `M_EXT_2_points` | Fonction SQL | Commun J1/J2 (Noyau `M_`) | `base-de-donnees/moteur/m_cycles_clotures.sql` | (profil text, jour date) |
| `PF-J1M-0375` | `M_FUNC_arrondi` | Fonction SQL | Commun J1/J2 (Noyau `M_`) | `base-de-donnees/moteur/m_noyau.sql` | (x numeric, decimales integer) |
| `PF-J1M-0376` | `M_FUNC_arrondi_sql` | Fonction SQL | Commun J1/J2 (Noyau `M_`) | `base-de-donnees/moteur/m_noyau.sql` | (p_expression text, p_decimales integer) |
| `PF-J1M-0377` | `M_FUNC_calcul` | Fonction SQL | Commun J1/J2 (Noyau `M_`) | `base-de-donnees/moteur/m_noyau.sql` | (p_cle text, p_noms text[], p_valeurs numeric[]) |
| `PF-J1M-0378` | `M_FUNC_champ_efface` | Fonction SQL | Commun J1/J2 (Noyau `M_`) | `base-de-donnees/moteur/m_noyau.sql` | (p_table text, p_id text, p_champ text) |
| `PF-J1M-0379` | `M_FUNC_cle_rang` | Fonction SQL | Commun J1/J2 (Noyau `M_`) | `base-de-donnees/moteur/m_temps.sql` | (cle text, ancrage integer DEFAULT 1, frequence text DEFAULT 'monthly') |
| `PF-J1M-0380` | `M_FUNC_cloture_reports` | Fonction SQL | Commun J1/J2 (Noyau `M_`) | `base-de-donnees/moteur/m_cycles_clotures.sql` | (profil text, jour date) |
| `PF-J1M-0381` | `M_FUNC_cycle_cadre` | Fonction SQL | Commun J1/J2 (Noyau `M_`) | `base-de-donnees/moteur/m_cycles.sql` | (profil text, jour date, partage boolean DEFAULT false) |
| `PF-J1M-0382` | `M_FUNC_cycle_periodes` | Fonction SQL | Commun J1/J2 (Noyau `M_`) | `base-de-donnees/moteur/m_cycles.sql` | (profil text, jour date, partage boolean DEFAULT false) |
| `PF-J1M-0383` | `M_FUNC_dans_periode` | Fonction SQL | Commun J1/J2 (Noyau `M_`) | `base-de-donnees/moteur/m_noyau.sql` | (jour date, debut date, fin date) |
| `PF-J1M-0384` | `M_FUNC_ecart_prevu_realise` | Fonction SQL | Commun J1/J2 (Noyau `M_`) | `base-de-donnees/moteur/m_primitives.sql` | (regle boolean, montant_effectif bigint, montant_prevu bigint) |
| `PF-J1M-0385` | `M_FUNC_empreinte` | Fonction SQL | Commun J1/J2 (Noyau `M_`) | `base-de-donnees/moteur/m_noyau.sql` | (parametres text, entrees text) |
| `PF-J1M-0386` | `M_FUNC_empreinte_tables` | Fonction SQL | Commun J1/J2 (Noyau `M_`) | `base-de-donnees/moteur/m_noyau.sql` | (p_profil text, p_tables text[], p_cle_memo text DEFAULT NULL) |
| `PF-J1M-0387` | `M_FUNC_enveloppe_active` | Fonction SQL | Commun J1/J2 (Noyau `M_`) | `base-de-donnees/moteur/m_enveloppes.sql` | (montant bigint, attribution date) |
| `PF-J1M-0388` | `M_FUNC_enveloppe_flux` | Fonction SQL | Commun J1/J2 (Noyau `M_`) | `base-de-donnees/moteur/m_enveloppes.sql` | (profil text, jour date, partagees boolean DEFAULT false) |
| `PF-J1M-0389` | `M_FUNC_est_fige` | Fonction SQL | Commun J1/J2 (Noyau `M_`) | `base-de-donnees/moteur/m_noyau.sql` | (p_profil text, p_scope text, p_entity_id text) |
| `PF-J1M-0390` | `M_FUNC_etat_dans_groupe` | Fonction SQL | Commun J1/J2 (Noyau `M_`) | `base-de-donnees/moteur/m_noyau.sql` | (p_table text, p_champ text, p_code text, p_groupe text) |
| `PF-J1M-0391` | `M_FUNC_extraire_formules_modele` | Fonction SQL | Commun J1/J2 (Noyau `M_`) | `base-de-donnees/moteur/m_noyau.sql` | (p_modele text) |
| `PF-J1M-0392` | `M_FUNC_fenetre_debut` | Fonction SQL | Commun J1/J2 (Noyau `M_`) | `base-de-donnees/moteur/m_temps.sql` | (jour date) |
| `PF-J1M-0393` | `M_FUNC_fenetre_fin` | Fonction SQL | Commun J1/J2 (Noyau `M_`) | `base-de-donnees/moteur/m_temps.sql` | (jour date) |
| `PF-J1M-0394` | `M_FUNC_figer_entrees` | Fonction SQL | Commun J1/J2 (Noyau `M_`) | `base-de-donnees/moteur/m_noyau.sql` | () |
| `PF-J1M-0395` | `M_FUNC_flux_signe` | Fonction SQL | Commun J1/J2 (Noyau `M_`) | `base-de-donnees/moteur/m_primitives.sql` | (sens text, montant bigint) |
| `PF-J1M-0396` | `M_FUNC_formule_appliquee` | Fonction SQL | Commun J1/J2 (Noyau `M_`) | `base-de-donnees/moteur/m_noyau.sql` | (p_cle text, p_noms text[], p_expressions text[]) |
| `PF-J1M-0397` | `M_FUNC_formule_decimales` | Fonction SQL | Commun J1/J2 (Noyau `M_`) | `base-de-donnees/moteur/m_noyau.sql` | (p_cle text) |
| `PF-J1M-0398` | `M_FUNC_formule_sql` | Fonction SQL | Commun J1/J2 (Noyau `M_`) | `base-de-donnees/moteur/m_noyau.sql` | (p_cle text) |
| `PF-J1M-0399` | `M_FUNC_formule_sql_opt` | Fonction SQL | Commun J1/J2 (Noyau `M_`) | `base-de-donnees/moteur/m_noyau.sql` | (p_cle text) |
| `PF-J1M-0400` | `M_FUNC_graphe_sql` | Fonction SQL | Commun J1/J2 (Noyau `M_`) | `base-de-donnees/moteur/m_noyau.sql` | (p_sql text, OUT tables_lues text[], OUT formules_lues text[], OUT reglages_lus text[]) |
| `PF-J1M-0401` | `M_FUNC_id_cycle` | Fonction SQL | Commun J1/J2 (Noyau `M_`) | `base-de-donnees/moteur/m_temps.sql` | (rang integer, premier_rang integer, ancrage integer DEFAULT 1, frequence text DEFAULT 'monthly') |
| `PF-J1M-0402` | `M_FUNC_instantane_lignes` | Fonction SQL | Commun J1/J2 (Noyau `M_`) | `base-de-donnees/moteur/m_noyau.sql` | (p_profil text, p_scope text, p_entity_id text, p_kind text) |
| `PF-J1M-0403` | `M_FUNC_interface_active` | Fonction SQL | Commun J1/J2 (Noyau `M_`) | `base-de-donnees/moteur/m_noyau.sql` | () |
| `PF-J1M-0404` | `M_FUNC_jauge_niveau` | Fonction SQL | Commun J1/J2 (Noyau `M_`) | `base-de-donnees/moteur/m_primitives.sql` | (plafond bigint, engage bigint, mid integer DEFAULT 50, high integer DEFAULT 75, near integer DEFAULT 90) |
| `PF-J1M-0405` | `M_FUNC_jeton_memoisation` | Fonction SQL | Commun J1/J2 (Noyau `M_`) | `base-de-donnees/moteur/m_noyau.sql` | () |
| `PF-J1M-0406` | `M_FUNC_mode_valide` | Fonction SQL | Commun J1/J2 (Noyau `M_`) | `base-de-donnees/moteur/m_noyau.sql` | (mode text) |
| `PF-J1M-0407` | `M_FUNC_mois_ecoules` | Fonction SQL | Commun J1/J2 (Noyau `M_`) | `base-de-donnees/moteur/m_noyau.sql` | (depuis date, jusqua date) |
| `PF-J1M-0408` | `M_FUNC_occurrences` | Fonction SQL | Commun J1/J2 (Noyau `M_`) | `base-de-donnees/moteur/m_temps.sql` | (premiere date, cadence text, fin date, debut date, jusqua date) |
| `PF-J1M-0409` | `M_FUNC_periode_cle` | Fonction SQL | Commun J1/J2 (Noyau `M_`) | `base-de-donnees/moteur/m_temps.sql` | (rang integer, ancrage integer DEFAULT 1, frequence text DEFAULT 'monthly') |
| `PF-J1M-0410` | `M_FUNC_periode_debut` | Fonction SQL | Commun J1/J2 (Noyau `M_`) | `base-de-donnees/moteur/m_temps.sql` | (rang integer, ancrage integer, frequence text DEFAULT 'monthly') |
| `PF-J1M-0411` | `M_FUNC_periode_fin` | Fonction SQL | Commun J1/J2 (Noyau `M_`) | `base-de-donnees/moteur/m_temps.sql` | (rang integer, ancrage integer, frequence text DEFAULT 'monthly') |
| `PF-J1M-0412` | `M_FUNC_periode_rang` | Fonction SQL | Commun J1/J2 (Noyau `M_`) | `base-de-donnees/moteur/m_temps.sql` | (jour date, ancrage integer, frequence text DEFAULT 'monthly') |
| `PF-J1M-0413` | `M_FUNC_peut_ecrire` | Fonction SQL | Commun J1/J2 (Noyau `M_`) | `base-de-donnees/moteur/m_noyau.sql` | () |
| `PF-J1M-0414` | `M_FUNC_reglage` | Fonction SQL | Commun J1/J2 (Noyau `M_`) | `base-de-donnees/moteur/m_noyau.sql` | (p_cle text, p_profil text DEFAULT NULL) |
| `PF-J1M-0415` | `M_FUNC_reglage_booleen` | Fonction SQL | Commun J1/J2 (Noyau `M_`) | `base-de-donnees/moteur/m_noyau.sql` | (p_cle text, p_profil text DEFAULT NULL) |
| `PF-J1M-0416` | `M_FUNC_reglage_entier` | Fonction SQL | Commun J1/J2 (Noyau `M_`) | `base-de-donnees/moteur/m_noyau.sql` | (p_cle text, p_profil text DEFAULT NULL) |
| `PF-J1M-0417` | `M_FUNC_reglage_nombre` | Fonction SQL | Commun J1/J2 (Noyau `M_`) | `base-de-donnees/moteur/m_noyau.sql` | (p_cle text, p_profil text DEFAULT NULL) |
| `PF-J1M-0418` | `M_FUNC_reglage_texte` | Fonction SQL | Commun J1/J2 (Noyau `M_`) | `base-de-donnees/moteur/m_noyau.sql` | (p_cle text, p_profil text DEFAULT NULL) |
| `PF-J1M-0419` | `M_FUNC_resoudre_macros_formule` | Fonction SQL | Commun J1/J2 (Noyau `M_`) | `base-de-donnees/moteur/m_noyau.sql` | (p_modele text) |
| `PF-J1M-0420` | `M_FUNC_resultat_a_jour` | Fonction SQL | Commun J1/J2 (Noyau `M_`) | `base-de-donnees/moteur/m_noyau.sql` | (nom text, profil text, empreinte text) |
| `PF-J1M-0421` | `M_FUNC_tendance_glissante` | Fonction SQL | Commun J1/J2 (Noyau `M_`) | `base-de-donnees/moteur/m_primitives.sql` | (recent numeric, precedent numeric) |
| `PF-J1M-0422` | `M_FUNC_transition_permise` | Fonction SQL | Commun J1/J2 (Noyau `M_`) | `base-de-donnees/moteur/m_noyau.sql` | (p_table text, p_champ text, p_depuis text, p_vers text) |
| `PF-J1M-0423` | `M_FUNC_trig_recompile_formules` | Fonction SQL | Commun J1/J2 (Noyau `M_`) | `base-de-donnees/moteur/m_noyau.sql` | () |
| `PF-J1M-0424` | `M_FUNC_trig_transition_etat` | Fonction SQL | Commun J1/J2 (Noyau `M_`) | `base-de-donnees/moteur/m_noyau.sql` | () |
| `PF-J1M-0425` | `M_FUNC_trig_version_del` | Fonction SQL | Commun J1/J2 (Noyau `M_`) | `base-de-donnees/moteur/m_noyau.sql` | () |
| `PF-J1M-0426` | `M_FUNC_trig_version_global` | Fonction SQL | Commun J1/J2 (Noyau `M_`) | `base-de-donnees/moteur/m_noyau.sql` | () |
| `PF-J1M-0427` | `M_FUNC_trig_version_ins` | Fonction SQL | Commun J1/J2 (Noyau `M_`) | `base-de-donnees/moteur/m_noyau.sql` | () |
| `PF-J1M-0428` | `M_FUNC_trig_version_upd` | Fonction SQL | Commun J1/J2 (Noyau `M_`) | `base-de-donnees/moteur/m_noyau.sql` | () |
| `PF-J1M-0429` | `M_FUNC_valeur_actif` | Fonction SQL | Commun J1/J2 (Noyau `M_`) | `base-de-donnees/moteur/m_primitives.sql` | (valeur_base bigint, date_base date, date_eval date, taux_bps integer, methode text DEFAULT 'compound', plancher bigint DEFAULT 0) |
| `PF-J1M-0430` | `M_FUNC_verrou` | Fonction SQL | Commun J1/J2 (Noyau `M_`) | `base-de-donnees/moteur/m_noyau.sql` | (nom text, profil text) |
| `PF-J1M-0431` | `M_PROC_activer_interface` | Procédure SQL | Commun J1/J2 (Noyau `M_`) | `base-de-donnees/moteur/m_noyau.sql` | (p_id integer) |
| `PF-J1M-0432` | `M_PROC_archiver_journal` | Procédure SQL | Commun J1/J2 (Noyau `M_`) | `base-de-donnees/moteur/m_noyau.sql` | (retention_jours integer DEFAULT 365, dry_run boolean DEFAULT false, INOUT supprimees bigint DEFAULT 0) |
| `PF-J1M-0433` | `M_PROC_attacher_triggers_transitions` | Procédure SQL | Commun J1/J2 (Noyau `M_`) | `base-de-donnees/moteur/m_noyau.sql` | (p_table text DEFAULT NULL) |
| `PF-J1M-0434` | `M_PROC_attacher_triggers_versions` | Procédure SQL | Commun J1/J2 (Noyau `M_`) | `base-de-donnees/moteur/m_noyau.sql` | () |
| `PF-J1M-0435` | `M_PROC_compiler_calculs` | Procédure SQL | Commun J1/J2 (Noyau `M_`) | `base-de-donnees/moteur/m_noyau.sql` | (p_nom text DEFAULT NULL, p_tolerer_manquante boolean DEFAULT false) |
| `PF-J1M-0436` | `M_PROC_declarer_procedure` | Procédure SQL | Commun J1/J2 (Noyau `M_`) | `base-de-donnees/moteur/m_noyau.sql` | (p_section text, p_traitement text, p_ordre integer, p_fichier text, p_lecture text DEFAULT NULL, p_id_expr text DEFAULT NULL, p_ordre_resu… |
| `PF-J1M-0437` | `M_PROC_declarer_traitement` | Procédure SQL | Commun J1/J2 (Noyau `M_`) | `base-de-donnees/moteur/m_noyau.sql` | (p_nom text, p_args text, p_retour text, p_modele text, p_fichier text, p_options text DEFAULT '') |
| `PF-J1M-0438` | `M_PROC_detacher_triggers_transitions` | Procédure SQL | Commun J1/J2 (Noyau `M_`) | `base-de-donnees/moteur/m_noyau.sql` | (p_table text DEFAULT NULL) |
| `PF-J1M-0439` | `M_PROC_executer_lot` | Procédure SQL | Commun J1/J2 (Noyau `M_`) | `base-de-donnees/moteur/m_noyau.sql` | (p_section text, profil text, jour date, mode text) |
| `PF-J1M-0440` | `M_PROC_executer_traitement` | Procédure SQL | Commun J1/J2 (Noyau `M_`) | `base-de-donnees/moteur/m_noyau.sql` | (p_nom text, profil text, jour date, mode text, INOUT resultat refcursor DEFAULT NULL, INOUT issue text DEFAULT NULL, INOUT empreinte text … |
| `PF-J1M-0441` | `M_PROC_figer_instantane` | Procédure SQL | Commun J1/J2 (Noyau `M_`) | `base-de-donnees/moteur/m_noyau.sql` | (p_id text, p_profil text, p_scope text, p_entity_id text, p_payload jsonb DEFAULT '{}'::jsonb, p_items jsonb DEFAULT '[]'::jsonb, p_frozen… |
| `PF-J1M-0442` | `M_PROC_invalider_cache` | Procédure SQL | Commun J1/J2 (Noyau `M_`) | `base-de-donnees/moteur/m_noyau.sql` | (p_profil text DEFAULT NULL, p_table text DEFAULT NULL) |
| `PF-J1M-0443` | `M_PROC_nettoyer_cache` | Procédure SQL | Commun J1/J2 (Noyau `M_`) | `base-de-donnees/moteur/m_noyau.sql` | (retention_jours integer DEFAULT 30, INOUT lancements_supprimes bigint DEFAULT 0, INOUT orphelins_supprimes bigint DEFAULT 0) |
| `PF-J1M-0444` | `M_PROC_noter_entrees` | Procédure SQL | Commun J1/J2 (Noyau `M_`) | `base-de-donnees/moteur/m_noyau.sql` | (nom text, profil text, params text, empreinte text) |
| `PF-J1M-0445` | `M_PROC_noter_resultat` | Procédure SQL | Commun J1/J2 (Noyau `M_`) | `base-de-donnees/moteur/m_noyau.sql` | (nom text, profil text, params text, empreinte text, nb integer) |
| `PF-J1M-0446` | `M_PROC_ouvrir_lots` | Procédure SQL | Commun J1/J2 (Noyau `M_`) | `base-de-donnees/moteur/m_noyau.sql` | (p_profil text, p_jour date, p_procs text[], p_mode text, p_fermer boolean DEFAULT false, INOUT procedures text[] DEFAULT NULL, INOUT curse… |
| `PF-J1M-0447` | `M_PROC_regler_profil_application` | Procédure SQL | Commun J1/J2 (Noyau `M_`) | `base-de-donnees/moteur/m_noyau.sql` | (p_app text, p_module text, p_cle text, p_valeur jsonb, p_livree boolean, p_revision bigint, p_note text) |
| `PF-J1M-0448` | `M_PROC_synchroniser_filtre_etat` | Procédure SQL | Commun J1/J2 (Noyau `M_`) | `base-de-donnees/moteur/m_noyau.sql` | (p_fonction text, p_param text, p_table text, p_champ text, p_groupe text) |
| `PF-J1M-0449` | `m_collecterAutorisationsMigrations` | Ré-export façade (P3) | Commun J1/J2 (Noyau `M_`) | `base-de-donnees/moteur/m_autonome.mjs` | Ré-exporté depuis ./m_recharger.mjs |
| `PF-J1M-0450` | `m_desinstaller` | Ré-export façade (P3) | Commun J1/J2 (Noyau `M_`) | `base-de-donnees/moteur/m_autonome.mjs` | Ré-exporté depuis ./m_desinstaller.mjs |
| `PF-J1M-0451` | `m_desinstaller` | Ré-export façade (P3) | Commun J1/J2 (Noyau `M_`) | `base-de-donnees/moteur/m_installer.mjs` | Ré-exporté depuis ./m_autonome.mjs |
| `PF-J1M-0452` | `m_desinstallerAutonome` | Ré-export façade (P3) | Commun J1/J2 (Noyau `M_`) | `base-de-donnees/moteur/m_autonome.mjs` | Ré-exporté depuis ./m_desinstaller.mjs |
| `PF-J1M-0453` | `m_desinstallerAutonome` | Ré-export façade (P3) | Commun J1/J2 (Noyau `M_`) | `base-de-donnees/moteur/m_installer.mjs` | Ré-exporté depuis ./m_autonome.mjs |
| `PF-J1M-0454` | `m_installerAutonome` | Ré-export façade (P3) | Commun J1/J2 (Noyau `M_`) | `base-de-donnees/moteur/m_installer.mjs` | Ré-exporté depuis ./m_autonome.mjs |
| `PF-J1M-0455` | `m_rechargerDepuis` | Ré-export façade (P3) | Commun J1/J2 (Noyau `M_`) | `base-de-donnees/moteur/m_autonome.mjs` | Ré-exporté depuis ./m_recharger.mjs |
| `PF-J1M-0456` | `m_rechargerDepuis` | Ré-export façade (P3) | Commun J1/J2 (Noyau `M_`) | `base-de-donnees/moteur/m_installer.mjs` | Ré-exporté depuis ./m_autonome.mjs |
| `PF-J1M-0457` | `m_urlAvecSchema` | Ré-export façade (P3) | Commun J1/J2 (Noyau `M_`) | `base-de-donnees/moteur/m_installer.mjs` | Ré-exporté depuis ./m_autonome.mjs |
| `PF-J1M-0458` | `M_VIEW_calendrier` | Vue SQL | Commun J1/J2 (Noyau `M_`) | `base-de-donnees/moteur/m_temps.sql` | schéma courant |
| `PF-J1M-0459` | `M_VIEW_garanties` | Vue SQL | Commun J1/J2 (Noyau `M_`) | `base-de-donnees/moteur/m_noyau.sql` | schéma courant |
| `PF-J1M-0460` | `M_VIEW_orphelins` | Vue SQL | Commun J1/J2 (Noyau `M_`) | `base-de-donnees/moteur/m_noyau.sql` | schéma courant |

### 3.6 JS/SQL · Migrations, Rechargement & Scripts SQL d’Installation (`base-de-donnees/installation/*`) (29)

> **Évolution Option 3A & Pivot 2IAM** : `base-de-donnees/installation/financement.mjs` expose désormais 7 symboles incluant `installerFinancementAutonome` et `detacherHoteSecondaireFinancement` (retrait définitif de `brancherHoteSecondaireFinancement` et du préfixe `j2::`) ; `base-de-donnees/installation/moteur-2iam.mjs` installe le schéma SSOT autonome `"2IAM"` (`:3430`).

| Clé Pivot | Nom de l’objet / fonction | Nature | Portée & Réutilisation | Fichier code / SQL | Signature / Rôle |
| :--- | :--- | :--- | :--- | :--- | :--- |
| `PF-J1M-0461` | `MIGRATION_BUDGET_PARTAGE` | Constante / Contrat exporté | Spécifique Jambe 1 (migrations) | `base-de-donnees/installation/migrations/budget-partage.mjs` | Object.freeze({ |
| `PF-J1M-0462` | `MIGRATION_CONSOLIDATION_CHUB_MPV` | Constante / Contrat exporté | Spécifique Jambe 1 (migrations) | `base-de-donnees/installation/migrations/consolidation-chub-mpv.mjs` | Object.freeze({ |
| `PF-J1M-0463` | `MIGRATION_DONNEES_UNIQUES` | Constante / Contrat exporté | Spécifique Jambe 1 (migrations) | `base-de-donnees/installation/migrations/donnees-uniques.mjs` | Object.freeze({ |
| `PF-J1M-0464` | `MIGRATION_FINANCEMENT` | Constante / Contrat exporté | Spécifique Jambe 1 (migrations) | `base-de-donnees/installation/migrations/financement-fn.mjs` | { |
| `PF-J1M-0465` | `MIGRATION_FINANCEMENT_PARTAGE` | Constante / Contrat exporté | Spécifique Jambe 1 (migrations) | `base-de-donnees/installation/migrations/financement-partage.mjs` | Object.freeze({ |
| `PF-J1M-0466` | `MIGRATION_NORMALISATION_JSONB` | Constante / Contrat exporté | Spécifique Jambe 1 (migrations) | `base-de-donnees/installation/migrations/normalisation-jsonb.mjs` | { |
| `PF-J1M-0467` | `MIGRATION_OBJECTIFS_PT` | Constante / Contrat exporté | Spécifique Jambe 1 (migrations) | `base-de-donnees/installation/migrations/objectifs-pt.mjs` | Object.freeze({ |
| `PF-J1M-0468` | `MIGRATION_S5B_OBJETS` | Constante / Contrat exporté | Spécifique Jambe 1 (migrations) | `base-de-donnees/installation/migrations/s5b-objets.mjs` | { |
| `PF-J1M-0469` | `MIGRATION_V3_PURETE_MOTEUR` | Constante / Contrat exporté | Spécifique Jambe 1 (migrations) | `base-de-donnees/installation/migrations/v3-purete-moteur.mjs` | Object.freeze({ |
| `PF-J1M-0470` | `MIGRATIONS` | Constante / Contrat exporté | Spécifique Jambe 1 (migrations) | `base-de-donnees/installation/migrations/index.mjs` | [ |
| `PF-J1M-0471` | `reprendre` | Fonction async exportée | Spécifique Jambe 1 (migrations) | `base-de-donnees/installation/migrations/budget-partage.mjs` | (ancienne, neuve, { vers, de, id, filtre = 'true', valeurs }) — Reprend une table : lit les lignes traduites dans l'ancienne base, les écri… |
| `PF-J1M-0472` | `executerBudgetPartage` | Fonction async interne | Spécifique Jambe 1 (migrations) | `base-de-donnees/installation/migrations/budget-partage.mjs` | ({ ancienne, neuve }) |
| `PF-J1M-0473` | `executerConsolidationChubMpv` | Fonction async interne | Spécifique Jambe 1 (migrations) | `base-de-donnees/installation/migrations/consolidation-chub-mpv.mjs` | ({ neuve }) |
| `PF-J1M-0474` | `executerDonneesUniques` | Fonction async interne | Spécifique Jambe 1 (migrations) | `base-de-donnees/installation/migrations/donnees-uniques.mjs` | ({ ancienne, neuve }) |
| `PF-J1M-0475` | `executerFinancementPartage` | Fonction async interne | Spécifique Jambe 1 (migrations) | `base-de-donnees/installation/migrations/financement-partage.mjs` | ({ ancienne, neuve }) |
| `PF-J1M-0476` | `executerObjectifsPt` | Fonction async interne | Spécifique Jambe 1 (migrations) | `base-de-donnees/installation/migrations/objectifs-pt.mjs` | ({ neuve, plan }) |
| `PF-J1M-0477` | `executerPureteMoteur` | Fonction async interne | Spécifique Jambe 1 (migrations) | `base-de-donnees/installation/migrations/v3-purete-moteur.mjs` | ({ ancienne, neuve, plan, releve }) |
| `PF-J1M-0478` | `migrerFormulesFinancement` | Fonction async interne | Spécifique Jambe 1 (migrations) | `base-de-donnees/installation/migrations/financement-fn.mjs` | (neuve, plan) — Migration pérenne des réglages de formules déplacés vers 'financement.*' : ceux de 'projets.*' (Jalon F2 / Q5), puis ceux d… |
| `PF-J1M-0479` | `migrerRecusFinancement` | Fonction async interne | Spécifique Jambe 1 (migrations) | `base-de-donnees/installation/migrations/financement-fn.mjs` | (neuve, plan) — Réaligne les reçus d'idempotence historiques ('SY_creation_requests') créés avant le Jalon F5 : 'taskBudgetRequest' ('dmt_<… |
| `PF-J1M-0480` | `peuplerFinancement` | Fonction async interne | Spécifique Jambe 1 (migrations) | `base-de-donnees/installation/migrations/financement-fn.mjs` | (ancienne, neuve, plan, releve) — Peuplement initial déterministe de la zone Financement ('FN_*') lors du rechargement d'une base antérieur… |
| `PF-J1M-0481` | `peuplerNormalisationJsonb` | Fonction async interne | Spécifique Jambe 1 (migrations) | `base-de-donnees/installation/migrations/normalisation-jsonb.mjs` | (ancienne, neuve, plan, releve) — Peuplement déterministe et idempotent des tables normalisées, instantanés figés M7 ('M_snapshots', 'M_sna… |
| `PF-J1M-0482` | `collecterAutorisationsMigrations` | Fonction exportée | Spécifique Jambe 1 (migrations) | `base-de-donnees/installation/migrations/index.mjs` | (tablesDuPlan) — Agrège les tables et colonnes historiques autorisées à disparaître pour l'ensemble des migrations actives dans le plan d'i… |
| `PF-J1M-0483` | `rechargerDepuis` | Fonction exportée | Commun J1/J2 (Noyau `M_`) | `base-de-donnees/installation/recharger.mjs` | (ancienneUrl, neuve, plan, options = {}) |
| `PF-J1M-0484` | `colonnesMigreesS5b` | Fonction interne | Spécifique Jambe 1 (migrations) | `base-de-donnees/installation/migrations/s5b-objets.mjs` | (tablesDuPlan) |
| `PF-J1M-0485` | `catalogue` | Ré-export façade (P3) | Spécifique Jambe 1 (migrations) | `base-de-donnees/installation/migrations/introspection.mjs` | Ré-exporté depuis ../../moteur/m_introspection.mjs |
| `PF-J1M-0486` | `clePrimaire` | Ré-export façade (P3) | Spécifique Jambe 1 (migrations) | `base-de-donnees/installation/migrations/introspection.mjs` | Ré-exporté depuis ../../moteur/m_introspection.mjs |
| `PF-J1M-0487` | `colonnes` | Ré-export façade (P3) | Spécifique Jambe 1 (migrations) | `base-de-donnees/installation/migrations/introspection.mjs` | Ré-exporté depuis ../../moteur/m_introspection.mjs |
| `PF-J1M-0488` | `empreinte` | Ré-export façade (P3) | Spécifique Jambe 1 (migrations) | `base-de-donnees/installation/migrations/introspection.mjs` | Ré-exporté depuis ../../moteur/m_introspection.mjs |
| `PF-J1M-0489` | `existe` | Ré-export façade (P3) | Spécifique Jambe 1 (migrations) | `base-de-donnees/installation/migrations/introspection.mjs` | Ré-exporté depuis ../../moteur/m_introspection.mjs |

### 3.7 JS · Exploitation Base de Données (`base-de-donnees/scripts/*`) (84)

| Clé Pivot | Nom de l’objet / fonction | Nature | Portée & Réutilisation | Fichier code / SQL | Signature / Rôle |
| :--- | :--- | :--- | :--- | :--- | :--- |
| `PF-J1M-0490` | `CHAMPS_CSV` | Constante / Contrat exporté | Commun J1/J2 (Noyau `M_`) | `base-de-donnees/scripts/champs.mjs` | fileURLToPath(new URL('../../docs/FORECAST-CHAMPS.csv', import.meta.ur |
| `PF-J1M-0491` | `ENTETE` | Constante / Contrat exporté | Commun J1/J2 (Noyau `M_`) | `base-de-donnees/scripts/champs.mjs` | 'objet,categorie,nature,position,champ,type_sql,cle_stockage'; |
| `PF-J1M-0492` | `M_ENGINE_ORGANS` | Constante / Contrat exporté | Commun J1/J2 (Noyau `M_`) | `api/src/moteur/m_manifeste_moteur.mjs` | Object.freeze([ |
| `PF-J1M-0493` | `M_ENGINE_VERSION` | Constante / Contrat exporté | Commun J1/J2 (Noyau `M_`) | `api/src/moteur/m_manifeste_moteur.mjs` | MOTEUR FERRARI V3 — Point d'entrée officiel et manifeste du moteur extractible ('M_' / 'm_' / 'M_EXT_'). Exporte tous les organes M1→M… |
| `PF-J1M-0494` | `SAUVEGARDES` | Constante / Contrat exporté | Commun J1/J2 (Noyau `M_`) | `base-de-donnees/scripts/sauvegarde.mjs` | fileURLToPath(new URL('../sauvegardes/', import.meta.url)); |
| `PF-J1M-0495` | `avecClient` | Fonction async exportée | Commun J1/J2 (Noyau `M_`) | `base-de-donnees/scripts/sauvegarde.mjs` | (url, fn) |
| `PF-J1M-0496` | `copierHorsDuPoste` | Fonction async exportée | Commun J1/J2 (Noyau `M_`) | `base-de-donnees/scripts/sauvegarde.mjs` | (externe, {…) — Copie hors du poste toutes les sauvegardes qui n'y sont pas encore, puis relit chaque copie pour en contrôler l'empreinte. … |
| `PF-J1M-0497` | `eprouver` | Fonction async exportée | Commun J1/J2 (Noyau `M_`) | `base-de-donnees/scripts/sauvegarde.mjs` | (url, {…) — Épreuve de restauration : sauvegarde la base, copie hors du poste, restaure LA COPIE dans une base jetable et compare chaque ta… |
| `PF-J1M-0498` | `executerCli` | Fonction async exportée | Commun J1/J2 (Noyau `M_`) | `base-de-donnees/scripts/champs.mjs` | (argv = process.argv.slice(2) — Point d'entrée CLI testable : génère le CSV ou vérifie sa conformité sans écrire. |
| `PF-J1M-0499` | `extraireChamps` | Fonction async exportée | Commun J1/J2 (Noyau `M_`) | `base-de-donnees/scripts/champs.mjs` | ({ url = null } = {}) — Extrait le dictionnaire depuis 'url' (déjà installée à la version courante) ou depuis un schéma d'essai neuf. |
| `PF-J1M-0500` | `extraireChampsDepuisClient` | Fonction async exportée | Commun J1/J2 (Noyau `M_`) | `base-de-donnees/scripts/champs.mjs` | (client) — Extrait la liste déterministe des colonnes de toutes les tables et vues du schéma courant. |
| `PF-J1M-0501` | `releverCible` | Fonction async exportée | Commun J1/J2 (Noyau `M_`) | `base-de-donnees/scripts/retour-livraison.mjs` | (adresse, archive = false) — Cette empreinte n'est jamais enregistrée sur disque. Elle appartient à cette tentative seule. |
| `PF-J1M-0502` | `revenirAvantOuverture` | Fonction async exportée | Commun J1/J2 (Noyau `M_`) | `base-de-donnees/scripts/retour-livraison.mjs` | (adresse, avant, apres, ancienne) |
| `PF-J1M-0503` | `sauvegarder` | Fonction async exportée | Commun J1/J2 (Noyau `M_`) | `base-de-donnees/scripts/sauvegarde.mjs` | (url, etiquette = 'sauvegarde', { dossier = SAUVEGARDES, instantane = null } = {}) — Sauvegarde la base : fichier .dump compressé et emprei… |
| `PF-J1M-0504` | `verifier` | Fonction async exportée | Commun J1/J2 (Noyau `M_`) | `base-de-donnees/scripts/verifier.mjs` | (url) |
| `PF-J1M-0505` | `verifierResultats` | Fonction async exportée | Commun J1/J2 (Noyau `M_`) | `base-de-donnees/scripts/verifier-resultats.mjs` | (url) — 'controles' : résultats encore servis et recalculés ; 'perimes' : résultats que le moteur recalcule déjà de lui-même. |
| `PF-J1M-0506` | `avecBase` | Fonction async interne | Commun J1/J2 (Noyau `M_`) | `base-de-donnees/scripts/retour-livraison.mjs` | (adresse, fn) |
| `PF-J1M-0507` | `empreinte` | Fonction async interne | Commun J1/J2 (Noyau `M_`) | `base-de-donnees/scripts/sauvegarde.mjs` | (fichier) |
| `PF-J1M-0508` | `mettreAJour` | Fonction async interne | Commun J1/J2 (Noyau `M_`) | `base-de-donnees/scripts/base.mjs` | (url) |
| `PF-J1M-0509` | `preparerLivraison` | Fonction async interne | Commun J1/J2 (Noyau `M_`) | `base-de-donnees/scripts/retour-livraison.mjs` | (versionAttendue) |
| `PF-J1M-0510` | `releverContenu` | Fonction async interne | Commun J1/J2 (Noyau `M_`) | `base-de-donnees/scripts/sauvegarde.mjs` | (client) — Nombre de lignes et empreinte du contenu de chaque table et valeur de chaque séquence, indépendants de l'ordre physique. |
| `PF-J1M-0511` | `sauvegarderEtCopier` | Fonction async interne | Commun J1/J2 (Noyau `M_`) | `base-de-donnees/scripts/base.mjs` | (url, etiquette) — Sauvegarde, puis copie hors du poste. Une copie impossible est signalée sans faire échouer la sauvegarde. |
| `PF-J1M-0512` | `verifierVersionInstallee` | Fonction async interne | Commun J1/J2 (Noyau `M_`) | `base-de-donnees/scripts/champs.mjs` | (client) |
| `PF-J1M-0513` | `celluleCsv` | Fonction exportée | Commun J1/J2 (Noyau `M_`) | `base-de-donnees/scripts/champs.mjs` | (valeur) — Échappe une cellule CSV (RFC 4180). |
| `PF-J1M-0514` | `comparerChamps` | Fonction exportée | Commun J1/J2 (Noyau `M_`) | `base-de-donnees/scripts/champs.mjs` | (attenduCsv, enregistreCsv) — Compare le CSV attendu au CSV enregistré et renvoie une liste lisible d'écarts (vide si identique). |
| `PF-J1M-0515` | `formaterCsv` | Fonction exportée | Commun J1/J2 (Noyau `M_`) | `base-de-donnees/scripts/champs.mjs` | (lignes) — Sérialise les lignes extraites en CSV déterministe (UTF-8, LF). |
| `PF-J1M-0516` | `formaterTypeSql` | Fonction exportée | Commun J1/J2 (Noyau `M_`) | `base-de-donnees/scripts/champs.mjs` | (typeSql) — Normalise le type SQL renvoyé par PostgreSQL vers les noms courts du projet. |
| `PF-J1M-0517` | `resumerChamps` | Fonction exportée | Commun J1/J2 (Noyau `M_`) | `base-de-donnees/scripts/champs.mjs` | (lignes) — Résumé synthétique par catégorie d'objet. |
| `PF-J1M-0518` | `verifierEtat` | Fonction exportée | Commun J1/J2 (Noyau `M_`) | `base-de-donnees/scripts/retour-livraison.mjs` | (etat, statut, versionAttendue = '', avant = false) |
| `PF-J1M-0519` | `avecBase` | Fonction fléchée exportée | Commun J1/J2 (Noyau `M_`) | `base-de-donnees/scripts/sauvegarde.mjs` | (url, nom) => { const u = new URL(url); u.pathname = '/' + encodeURICo |
| `PF-J1M-0520` | `ficheDitChiffre` | Fonction fléchée exportée | Commun J1/J2 (Noyau `M_`) | `base-de-donnees/scripts/sauvegarde.mjs` | Seule la clé FileVault prouve un mot de passe : Encryption vaut aussi true sur un volume interne sans FileVault. |
| `PF-J1M-0521` | `ficheDitExterne` | Fonction fléchée exportée | Commun J1/J2 (Noyau `M_`) | `base-de-donnees/scripts/sauvegarde.mjs` | Une image disque montée se dit externe, mais son fichier est sur le poste. |
| `PF-J1M-0522` | `horodatage` | Fonction fléchée exportée | Commun J1/J2 (Noyau `M_`) | `base-de-donnees/scripts/sauvegarde.mjs` | () => new Date().toISOString().replace(/[-:]/g, '').replace('T', '_'). |
| `PF-J1M-0523` | `nomDeBase` | Fonction fléchée exportée | Commun J1/J2 (Noyau `M_`) | `base-de-donnees/scripts/sauvegarde.mjs` | (url) => decodeURIComponent(new URL(url).pathname.slice(1)); |
| `PF-J1M-0524` | `adresse` | Fonction interne | Commun J1/J2 (Noyau `M_`) | `base-de-donnees/scripts/base.mjs` | () |
| `PF-J1M-0525` | `commande` | Fonction interne | Commun J1/J2 (Noyau `M_`) | `base-de-donnees/scripts/retour-livraison.mjs` | (nom, avant = false) |
| `PF-J1M-0526` | `dossierExterne` | Fonction interne | Commun J1/J2 (Noyau `M_`) | `base-de-donnees/scripts/base.mjs` | (url) — Dossier du disque externe : l'environnement, sinon api/data/site.env, celui-ci pour la seule base du site. |
| `PF-J1M-0527` | `ecartsEntre` | Fonction interne | Commun J1/J2 (Noyau `M_`) | `base-de-donnees/scripts/verifier-resultats.mjs` | (gauche, droite) — Lignes de 'gauche' absentes de 'droite' et l'inverse, doublons compris. |
| `PF-J1M-0528` | `ficheDuVolume` | Fonction interne | Commun J1/J2 (Noyau `M_`) | `base-de-donnees/scripts/sauvegarde.mjs` | (chemin) — Fiche du volume donnée par macOS (diskutil), pour le point de montage qui porte ce chemin. |
| `PF-J1M-0529` | `createHttpHandler` | Ré-export façade (P3) | Commun J1/J2 (Noyau `M_`) | `api/src/moteur/m_manifeste_moteur.mjs` | Ré-exporté depuis ./m_services/m_http.mjs |
| `PF-J1M-0530` | `createSocle` | Ré-export façade (P3) | Commun J1/J2 (Noyau `M_`) | `api/src/moteur/m_manifeste_moteur.mjs` | Ré-exporté depuis ./m_index.mjs |
| `PF-J1M-0531` | `DomainError` | Ré-export façade (P3) | Commun J1/J2 (Noyau `M_`) | `api/src/moteur/m_manifeste_moteur.mjs` | Ré-exporté depuis ./m_erreurs.mjs |
| `PF-J1M-0532` | `estNomMExtValide` | Ré-export façade (P3) | Commun J1/J2 (Noyau `M_`) | `api/src/moteur/m_manifeste_moteur.mjs` | Ré-exporté depuis ../../../shared/moteur/m_grammaire.mjs |
| `PF-J1M-0533` | `fail` | Ré-export façade (P3) | Commun J1/J2 (Noyau `M_`) | `api/src/moteur/m_manifeste_moteur.mjs` | Ré-exporté depuis ./m_erreurs.mjs |
| `PF-J1M-0534` | `m_agregerSignaux` | Ré-export façade (P3) | Commun J1/J2 (Noyau `M_`) | `api/src/moteur/m_manifeste_moteur.mjs` | Ré-exporté depuis ./m_services/m_signaux.mjs |
| `PF-J1M-0535` | `m_agregerUnites` | Ré-export façade (P3) | Commun J1/J2 (Noyau `M_`) | `api/src/moteur/m_manifeste_moteur.mjs` | Ré-exporté depuis ./m_services/m_hierarchie.mjs |
| `PF-J1M-0536` | `m_cartePlafondsActifs` | Ré-export façade (P3) | Commun J1/J2 (Noyau `M_`) | `api/src/moteur/m_manifeste_moteur.mjs` | Ré-exporté depuis ./m_services/m_plafonds.mjs |
| `PF-J1M-0537` | `m_creerMoteur` | Ré-export façade (P3) | Commun J1/J2 (Noyau `M_`) | `api/src/moteur/m_manifeste_moteur.mjs` | Ré-exporté depuis ./m_index.mjs |
| `PF-J1M-0538` | `m_deriverEtatParent` | Ré-export façade (P3) | Commun J1/J2 (Noyau `M_`) | `api/src/moteur/m_manifeste_moteur.mjs` | Ré-exporté depuis ./m_services/m_hierarchie.mjs |
| `PF-J1M-0539` | `m_desinstaller` | Ré-export façade (P3) | Commun J1/J2 (Noyau `M_`) | `api/src/moteur/m_manifeste_moteur.mjs` | Ré-exporté depuis ../../../base-de-donnees/moteur/m_autonome.mjs |
| `PF-J1M-0540` | `m_desinstallerAutonome` | Ré-export façade (P3) | Commun J1/J2 (Noyau `M_`) | `api/src/moteur/m_manifeste_moteur.mjs` | Ré-exporté depuis ../../../base-de-donnees/moteur/m_autonome.mjs |
| `PF-J1M-0541` | `m_enveloppeEnRegime` | Ré-export façade (P3) | Commun J1/J2 (Noyau `M_`) | `api/src/moteur/m_manifeste_moteur.mjs` | Ré-exporté depuis ./m_enveloppes/m_regles.mjs |
| `PF-J1M-0542` | `m_estFige` | Ré-export façade (P3) | Commun J1/J2 (Noyau `M_`) | `api/src/moteur/m_manifeste_moteur.mjs` | Ré-exporté depuis ./m_cycles/m_snapshots.mjs |
| `PF-J1M-0543` | `m_estProchePlafond` | Ré-export façade (P3) | Commun J1/J2 (Noyau `M_`) | `api/src/moteur/m_manifeste_moteur.mjs` | Ré-exporté depuis ./m_services/m_plafonds.mjs |
| `PF-J1M-0544` | `M_EXT_L_cloturer` | Ré-export façade (P3) | Commun J1/J2 (Noyau `M_`) | `api/src/moteur/m_manifeste_moteur.mjs` | Ré-exporté depuis ./m_cycles/m_cloture.mjs |
| `PF-J1M-0545` | `M_EXT_L_figer` | Ré-export façade (P3) | Commun J1/J2 (Noyau `M_`) | `api/src/moteur/m_manifeste_moteur.mjs` | Ré-exporté depuis ./m_cycles/m_snapshots.mjs |
| `PF-J1M-0546` | `M_EXT_L_plafond` | Ré-export façade (P3) | Commun J1/J2 (Noyau `M_`) | `api/src/moteur/m_manifeste_moteur.mjs` | Ré-exporté depuis ./m_services/m_plafonds.mjs |
| `PF-J1M-0547` | `M_EXT_L_reporter` | Ré-export façade (P3) | Commun J1/J2 (Noyau `M_`) | `api/src/moteur/m_manifeste_moteur.mjs` | Ré-exporté depuis ./m_cycles/m_cloture.mjs |
| `PF-J1M-0548` | `M_EXT_T_enveloppe` | Ré-export façade (P3) | Commun J1/J2 (Noyau `M_`) | `api/src/moteur/m_manifeste_moteur.mjs` | Ré-exporté depuis ./m_enveloppes/m_regles.mjs |
| `PF-J1M-0549` | `m_idCycleDe` | Ré-export façade (P3) | Commun J1/J2 (Noyau `M_`) | `api/src/moteur/m_manifeste_moteur.mjs` | Ré-exporté depuis ./m_cycles/m_periodes.mjs |
| `PF-J1M-0550` | `m_indexPlafondsParRef` | Ré-export façade (P3) | Commun J1/J2 (Noyau `M_`) | `api/src/moteur/m_manifeste_moteur.mjs` | Ré-exporté depuis ./m_services/m_plafonds.mjs |
| `PF-J1M-0551` | `m_installerAutonome` | Ré-export façade (P3) | Commun J1/J2 (Noyau `M_`) | `api/src/moteur/m_manifeste_moteur.mjs` | Ré-exporté depuis ../../../base-de-donnees/moteur/m_autonome.mjs |
| `PF-J1M-0552` | `m_lignesInstantane` | Ré-export façade (P3) | Commun J1/J2 (Noyau `M_`) | `api/src/moteur/m_manifeste_moteur.mjs` | Ré-exporté depuis ./m_cycles/m_snapshots.mjs |
| `PF-J1M-0553` | `m_lireInstantane` | Ré-export façade (P3) | Commun J1/J2 (Noyau `M_`) | `api/src/moteur/m_manifeste_moteur.mjs` | Ré-exporté depuis ./m_cycles/m_snapshots.mjs |
| `PF-J1M-0554` | `m_niveauPlafond` | Ré-export façade (P3) | Commun J1/J2 (Noyau `M_`) | `api/src/moteur/m_manifeste_moteur.mjs` | Ré-exporté depuis ./m_services/m_plafonds.mjs |
| `PF-J1M-0555` | `M_ObjectManager` | Ré-export façade (P3) | Commun J1/J2 (Noyau `M_`) | `api/src/moteur/m_manifeste_moteur.mjs` | Ré-exporté depuis ./m_objets/m_om.mjs |
| `PF-J1M-0556` | `m_parcoursPriorise` | Ré-export façade (P3) | Commun J1/J2 (Noyau `M_`) | `api/src/moteur/m_manifeste_moteur.mjs` | Ré-exporté depuis ./m_services/m_signaux.mjs |
| `PF-J1M-0557` | `m_periodeContenant` | Ré-export façade (P3) | Commun J1/J2 (Noyau `M_`) | `api/src/moteur/m_manifeste_moteur.mjs` | Ré-exporté depuis ./m_cycles/m_periodes.mjs |
| `PF-J1M-0558` | `m_periodeDuRang` | Ré-export façade (P3) | Commun J1/J2 (Noyau `M_`) | `api/src/moteur/m_manifeste_moteur.mjs` | Ré-exporté depuis ./m_cycles/m_periodes.mjs |
| `PF-J1M-0559` | `m_periodeParIndex` | Ré-export façade (P3) | Commun J1/J2 (Noyau `M_`) | `api/src/moteur/m_manifeste_moteur.mjs` | Ré-exporté depuis ./m_cycles/m_periodes.mjs |
| `PF-J1M-0560` | `m_rechargerDepuis` | Ré-export façade (P3) | Commun J1/J2 (Noyau `M_`) | `api/src/moteur/m_manifeste_moteur.mjs` | Ré-exporté depuis ../../../base-de-donnees/moteur/m_autonome.mjs |
| `PF-J1M-0561` | `m_reconstituerActions` | Ré-export façade (P3) | Commun J1/J2 (Noyau `M_`) | `api/src/moteur/m_manifeste_moteur.mjs` | Ré-exporté depuis ./m_cycles/m_cloture.mjs |
| `PF-J1M-0562` | `M_Registry` | Ré-export façade (P3) | Commun J1/J2 (Noyau `M_`) | `api/src/moteur/m_manifeste_moteur.mjs` | Ré-exporté depuis ./m_registre.mjs |
| `PF-J1M-0563` | `m_simulerTrajectoire` | Ré-export façade (P3) | Commun J1/J2 (Noyau `M_`) | `api/src/moteur/m_manifeste_moteur.mjs` | Ré-exporté depuis ./m_services/m_simulateur.mjs |
| `PF-J1M-0564` | `m_syntheseControlesCloture` | Ré-export façade (P3) | Commun J1/J2 (Noyau `M_`) | `api/src/moteur/m_manifeste_moteur.mjs` | Ré-exporté depuis ./m_cycles/m_cloture.mjs |
| `PF-J1M-0565` | `m_urlAvecSchema` | Ré-export façade (P3) | Commun J1/J2 (Noyau `M_`) | `api/src/moteur/m_manifeste_moteur.mjs` | Ré-exporté depuis ../../../base-de-donnees/moteur/m_autonome.mjs |
| `PF-J1M-0566` | `m_validerTypeCibleEnveloppe` | Ré-export façade (P3) | Commun J1/J2 (Noyau `M_`) | `api/src/moteur/m_manifeste_moteur.mjs` | Ré-exporté depuis ./m_enveloppes/m_regles.mjs |
| `PF-J1M-0567` | `ObjectManager` | Ré-export façade (P3) | Commun J1/J2 (Noyau `M_`) | `api/src/moteur/m_manifeste_moteur.mjs` | Ré-exporté depuis ./m_objets/m_om.mjs |
| `PF-J1M-0568` | `parseFormula` | Ré-export façade (P3) | Commun J1/J2 (Noyau `M_`) | `api/src/moteur/m_manifeste_moteur.mjs` | Ré-exporté depuis ../../../shared/moteur/m_formules.mjs |
| `PF-J1M-0569` | `RE_EXT_BUS` | Ré-export façade (P3) | Commun J1/J2 (Noyau `M_`) | `api/src/moteur/m_manifeste_moteur.mjs` | Ré-exporté depuis ../../../shared/moteur/m_grammaire.mjs |
| `PF-J1M-0570` | `RE_EXT_ETAGE` | Ré-export façade (P3) | Commun J1/J2 (Noyau `M_`) | `api/src/moteur/m_manifeste_moteur.mjs` | Ré-exporté depuis ../../../shared/moteur/m_grammaire.mjs |
| `PF-J1M-0571` | `RE_EXT_TYPED` | Ré-export façade (P3) | Commun J1/J2 (Noyau `M_`) | `api/src/moteur/m_manifeste_moteur.mjs` | Ré-exporté depuis ../../../shared/moteur/m_grammaire.mjs |
| `PF-J1M-0572` | `Registry` | Ré-export façade (P3) | Commun J1/J2 (Noyau `M_`) | `api/src/moteur/m_manifeste_moteur.mjs` | Ré-exporté depuis ./m_registre.mjs |
| `PF-J1M-0573` | `versSql` | Ré-export façade (P3) | Commun J1/J2 (Noyau `M_`) | `api/src/moteur/m_manifeste_moteur.mjs` | Ré-exporté depuis ../../../shared/moteur/m_formules_sql.mjs |

### 3.8 SQL · Tables Noyau Moteur (`M_*`) (40)

| Clé Pivot | Nom de l’objet / fonction | Nature | Portée & Réutilisation | Fichier code / SQL | Signature / Rôle |
| :--- | :--- | :--- | :--- | :--- | :--- |
| `PF-J1M-0574` | `public.M_app_group_members` | Table SQL | Noyau M_ (dupliqué sur J2) | `base-de-donnees/moteur/m_tables.mjs` | Schéma "public" · Table SQL |
| `PF-J1M-0575` | `public.M_app_groups` | Table SQL | Noyau M_ (dupliqué sur J2) | `base-de-donnees/moteur/m_tables.mjs` | Schéma "public" · Table SQL |
| `PF-J1M-0576` | `public.M_app_module_params` | Table SQL | Noyau M_ (dupliqué sur J2) | `base-de-donnees/moteur/m_tables.mjs` | Schéma "public" · Table SQL |
| `PF-J1M-0577` | `public.M_app_signatures` | Table SQL | Noyau M_ (dupliqué sur J2) | `base-de-donnees/moteur/m_tables.mjs` | Schéma "public" · Table SQL |
| `PF-J1M-0578` | `public.M_budget_caps` | Table SQL | Noyau M_ (dupliqué sur J2) | `base-de-donnees/moteur/m_tables.mjs` | Schéma "public" · collection=budgetCaps · section=M · kind=budgetCap |
| `PF-J1M-0579` | `public.M_calendar_preferences` | Table SQL | Noyau M_ (dupliqué sur J2) | `base-de-donnees/moteur/m_tables.mjs` | Schéma "public" · collection=calendarPreferences · section=M · kind=calendarPreference |
| `PF-J1M-0580` | `public.M_closing_decisions` | Table SQL | Noyau M_ (dupliqué sur J2) | `base-de-donnees/moteur/m_tables.mjs` | Schéma "public" · collection=closingDecisions · section=M · kind=closingDecision |
| `PF-J1M-0581` | `public.M_closures` | Table SQL | Noyau M_ (dupliqué sur J2) | `base-de-donnees/moteur/m_tables.mjs` | Schéma "public" · collection=closures · section=M · kind=closure |
| `PF-J1M-0582` | `public.M_colonnes` | Table SQL | Noyau M_ (dupliqué sur J2) | `base-de-donnees/moteur/m_tables.mjs` | Schéma "public" · Table SQL |
| `PF-J1M-0583` | `public.M_cycle_links` | Table SQL | Noyau M_ (dupliqué sur J2) | `base-de-donnees/moteur/m_tables.mjs` | Schéma "public" · collection=cycleLinks · section=M · kind=cycleLink |
| `PF-J1M-0584` | `public.M_cycles` | Table SQL | Noyau M_ (dupliqué sur J2) | `base-de-donnees/moteur/m_tables.mjs` | Schéma "public" · collection=cycles · section=M · kind=cyclePeriod |
| `PF-J1M-0585` | `public.M_details` | Table SQL | Noyau M_ (dupliqué sur J2) | `base-de-donnees/moteur/m_tables.mjs` | Schéma "public" · Table SQL |
| `PF-J1M-0586` | `public.M_diagnostics` | Table SQL | Noyau M_ (dupliqué sur J2) | `base-de-donnees/moteur/m_tables.mjs` | Schéma "public" · Table SQL |
| `PF-J1M-0587` | `public.M_empreintes` | Table SQL | Noyau M_ (dupliqué sur J2) | `base-de-donnees/moteur/m_tables.mjs` | Schéma "public" · Table SQL |
| `PF-J1M-0588` | `public.M_entites` | Table SQL | Noyau M_ (dupliqué sur J2) | `base-de-donnees/moteur/m_tables.mjs` | Schéma "public" · Table SQL |
| `PF-J1M-0589` | `public.M_envelope_overruns` | Table SQL | Noyau M_ (dupliqué sur J2) | `base-de-donnees/moteur/m_tables.mjs` | Schéma "public" · collection=envelopeOverruns · section=M · kind=envelopeOverrun |
| `PF-J1M-0590` | `public.M_envelope_requests` | Table SQL | Noyau M_ (dupliqué sur J2) | `base-de-donnees/moteur/m_tables.mjs` | Schéma "public" · collection=envelopeRequests · section=M · kind=envelopeRequest |
| `PF-J1M-0591` | `public.M_envelope_returns` | Table SQL | Noyau M_ (dupliqué sur J2) | `base-de-donnees/moteur/m_tables.mjs` | Schéma "public" · collection=envelopeReturns · section=M · kind=envelopeReturn |
| `PF-J1M-0592` | `public.M_envelopes` | Table SQL | Noyau M_ (dupliqué sur J2) | `base-de-donnees/moteur/m_tables.mjs` | Schéma "public" · collection=envelopes · section=M · kind=envelope |
| `PF-J1M-0593` | `public.M_etats` | Table SQL | Noyau M_ (dupliqué sur J2) | `base-de-donnees/moteur/m_tables.mjs` | Schéma "public" · Table SQL |
| `PF-J1M-0594` | `public.M_formules` | Table SQL | Noyau M_ (dupliqué sur J2) | `base-de-donnees/moteur/m_tables.mjs` | Schéma "public" · Table SQL |
| `PF-J1M-0595` | `public.M_interfaces` | Table SQL | Noyau M_ (dupliqué sur J2) | `base-de-donnees/moteur/m_tables.mjs` | Schéma "public" · Table SQL |
| `PF-J1M-0596` | `public.M_journal` | Table SQL | Noyau M_ (dupliqué sur J2) | `base-de-donnees/moteur/m_tables.mjs` | Schéma "public" · Table SQL |
| `PF-J1M-0597` | `public.M_lancements` | Table SQL | Noyau M_ (dupliqué sur J2) | `base-de-donnees/moteur/m_tables.mjs` | Schéma "public" · Table SQL |
| `PF-J1M-0598` | `public.M_lectures` | Table SQL | Noyau M_ (dupliqué sur J2) | `base-de-donnees/moteur/m_tables.mjs` | Schéma "public" · Table SQL |
| `PF-J1M-0599` | `public.M_limites` | Table SQL | Noyau M_ (dupliqué sur J2) | `base-de-donnees/moteur/m_tables.mjs` | Schéma "public" · Table SQL |
| `PF-J1M-0600` | `public.M_listes` | Table SQL | Noyau M_ (dupliqué sur J2) | `base-de-donnees/moteur/m_tables.mjs` | Schéma "public" · Table SQL |
| `PF-J1M-0601` | `public.M_objet_meta` | Table SQL | Noyau M_ (dupliqué sur J2) | `base-de-donnees/moteur/m_tables.mjs` | Schéma "public" · Table SQL |
| `PF-J1M-0602` | `public.M_objets_sql` | Table SQL | Noyau M_ (dupliqué sur J2) | `base-de-donnees/moteur/m_tables.mjs` | Schéma "public" · Table SQL |
| `PF-J1M-0603` | `public.M_partitions` | Table SQL | Noyau M_ (dupliqué sur J2) | `base-de-donnees/moteur/m_tables.mjs` | Schéma "public" · Table SQL |
| `PF-J1M-0604` | `public.M_procedures` | Table SQL | Noyau M_ (dupliqué sur J2) | `base-de-donnees/moteur/m_tables.mjs` | Schéma "public" · Table SQL |
| `PF-J1M-0605` | `public.M_reglages` | Table SQL | Noyau M_ (dupliqué sur J2) | `base-de-donnees/moteur/m_tables.mjs` | Schéma "public" · Table SQL |
| `PF-J1M-0606` | `public.M_relations` | Table SQL | Noyau M_ (dupliqué sur J2) | `base-de-donnees/moteur/m_tables.mjs` | Schéma "public" · Table SQL |
| `PF-J1M-0607` | `public.M_snapshot_items` | Table SQL | Noyau M_ (dupliqué sur J2) | `base-de-donnees/moteur/m_tables.mjs` | Schéma "public" · Table SQL |
| `PF-J1M-0608` | `public.M_snapshots` | Table SQL | Noyau M_ (dupliqué sur J2) | `base-de-donnees/moteur/m_tables.mjs` | Schéma "public" · Table SQL |
| `PF-J1M-0609` | `public.M_store` | Table SQL | Noyau M_ (dupliqué sur J2) | `base-de-donnees/moteur/m_tables.mjs` | Schéma "public" · Table SQL |
| `PF-J1M-0610` | `public.M_tables` | Table SQL | Noyau M_ (dupliqué sur J2) | `base-de-donnees/moteur/m_tables.mjs` | Schéma "public" · Table SQL |
| `PF-J1M-0611` | `public.M_traitements` | Table SQL | Noyau M_ (dupliqué sur J2) | `base-de-donnees/moteur/m_tables.mjs` | Schéma "public" · Table SQL |
| `PF-J1M-0612` | `public.M_transitions` | Table SQL | Noyau M_ (dupliqué sur J2) | `base-de-donnees/moteur/m_tables.mjs` | Schéma "public" · Table SQL |
| `PF-J1M-0613` | `public.M_versions` | Table SQL | Noyau M_ (dupliqué sur J2) | `base-de-donnees/moteur/m_tables.mjs` | Schéma "public" · Table SQL |

### 3.9 SQL · Tables Système & Réglages (`SY_*`, `REG_*`) (8)

| Clé Pivot | Nom de l’objet / fonction | Nature | Portée & Réutilisation | Fichier code / SQL | Signature / Rôle |
| :--- | :--- | :--- | :--- | :--- | :--- |
| `PF-J1M-0614` | `public.REG_parameters` | Table SQL | Noyau M_ (dupliqué sur J2) | `base-de-donnees/moteur/m_installer.mjs` | Schéma "public" · collection=parameters · section=REG |
| `PF-J1M-0615` | `public.REG_profile_parameters` | Table SQL | Noyau M_ (dupliqué sur J2) | `base-de-donnees/moteur/m_installer.mjs` | Schéma "public" · collection=profileParameters · section=REG |
| `PF-J1M-0616` | `public.REG_settings_journal` | Table SQL | Noyau M_ (dupliqué sur J2) | `base-de-donnees/moteur/m_installer.mjs` | Schéma "public" · collection=settingsJournal · section=REG |
| `PF-J1M-0617` | `public.REG_settings_rights` | Table SQL | Noyau M_ (dupliqué sur J2) | `base-de-donnees/moteur/m_installer.mjs` | Schéma "public" · collection=settingsRights · section=REG |
| `PF-J1M-0618` | `public.REG_settings_snapshots` | Table SQL | Noyau M_ (dupliqué sur J2) | `base-de-donnees/moteur/m_installer.mjs` | Schéma "public" · collection=settingsSnapshots · section=REG |
| `PF-J1M-0619` | `public.SY_creation_requests` | Table SQL | Noyau M_ (dupliqué sur J2) | `base-de-donnees/moteur/m_installer.mjs` | Schéma "public" · collection=creationRequests · section=SY |
| `PF-J1M-0620` | `public.SY_credentials` | Table SQL | Noyau M_ (dupliqué sur J2) | `base-de-donnees/moteur/m_installer.mjs` | Schéma "public" · collection=credentials · section=SY · kind=credential |
| `PF-J1M-0621` | `public.SY_users` | Table SQL | Noyau M_ (dupliqué sur J2) | `base-de-donnees/moteur/m_installer.mjs` | Schéma "public" · collection=users · section=SY · kind=user |

### 3.10 SQL · Tables Métier Socle & Applications (`MP_*`, `MB_*`, `MQ_*`, `PT_*`, `CL_*`, `FN_*`, `FB_*`, `AA_*`) (46)

| Clé Pivot | Nom de l’objet / fonction | Nature | Portée & Réutilisation | Fichier code / SQL | Signature / Rôle |
| :--- | :--- | :--- | :--- | :--- | :--- |
| `PF-J1M-0622` | `public.AA_MP_dossiers` | Table SQL | Socle Jambe 1 (greffé sur J2) | `base-de-donnees/moteur/m_installer.mjs` | Schéma "public" · collection=dossiers · section=MP · kind=mpDossier |
| `PF-J1M-0623` | `public.AA_MP_etapes` | Table SQL | Socle Jambe 1 (greffé sur J2) | `base-de-donnees/moteur/m_installer.mjs` | Schéma "public" · collection=etapes · section=MP · kind=mpEtape |
| `PF-J1M-0624` | `public.AA_MP_journal_projet` | Table SQL | Socle Jambe 1 (greffé sur J2) | `base-de-donnees/moteur/m_installer.mjs` | Schéma "public" · collection=journalProjet · section=MP · kind=mpJournal |
| `PF-J1M-0625` | `public.AA_MP_livrables` | Table SQL | Socle Jambe 1 (greffé sur J2) | `base-de-donnees/moteur/m_installer.mjs` | Schéma "public" · collection=livrables · section=MP · kind=mpLivrable |
| `PF-J1M-0626` | `public.AA_MP_problemes` | Table SQL | Socle Jambe 1 (greffé sur J2) | `base-de-donnees/moteur/m_installer.mjs` | Schéma "public" · collection=problemes · section=MP · kind=mpProbleme |
| `PF-J1M-0627` | `public.AA_MP_produits` | Table SQL | Socle Jambe 1 (greffé sur J2) | `base-de-donnees/moteur/m_installer.mjs` | Schéma "public" · collection=produits · section=MP · kind=mpProduit |
| `PF-J1M-0628` | `public.AA_MP_qualite` | Table SQL | Socle Jambe 1 (greffé sur J2) | `base-de-donnees/moteur/m_installer.mjs` | Schéma "public" · collection=qualite · section=MP · kind=mpQualite |
| `PF-J1M-0629` | `public.AA_MP_ref_activites` | Table SQL | Socle Jambe 1 (greffé sur J2) | `base-de-donnees/moteur/m_installer.mjs` | Schéma "public" · collection=refActivites · section=MP · kind=mpRefActivite |
| `PF-J1M-0630` | `public.AA_MP_ref_livrables` | Table SQL | Socle Jambe 1 (greffé sur J2) | `base-de-donnees/moteur/m_installer.mjs` | Schéma "public" · collection=refLivrables · section=MP · kind=mpRefLivrable |
| `PF-J1M-0631` | `public.AA_MP_ref_principes` | Table SQL | Socle Jambe 1 (greffé sur J2) | `base-de-donnees/moteur/m_installer.mjs` | Schéma "public" · collection=refPrincipes · section=MP · kind=mpRefPrincipe |
| `PF-J1M-0632` | `public.AA_MP_ref_processus` | Table SQL | Socle Jambe 1 (greffé sur J2) | `base-de-donnees/moteur/m_installer.mjs` | Schéma "public" · collection=refProcessus · section=MP · kind=mpRefProcessus |
| `PF-J1M-0633` | `public.AA_MP_ref_processus_livrables` | Table SQL | Socle Jambe 1 (greffé sur J2) | `base-de-donnees/moteur/m_installer.mjs` | Schéma "public" · collection=refProcessusLivrables · section=MP · kind=mpRefProcessusLivrable |
| `PF-J1M-0634` | `public.AA_MP_ref_regles_instanciation` | Table SQL | Socle Jambe 1 (greffé sur J2) | `base-de-donnees/moteur/m_installer.mjs` | Schéma "public" · collection=refReglesInstanciation · section=MP · kind=mpRefRegle |
| `PF-J1M-0635` | `public.AA_MP_ref_roles` | Table SQL | Socle Jambe 1 (greffé sur J2) | `base-de-donnees/moteur/m_installer.mjs` | Schéma "public" · collection=refRoles · section=MP · kind=mpRefRole |
| `PF-J1M-0636` | `public.AA_MP_ref_theme_processus` | Table SQL | Socle Jambe 1 (greffé sur J2) | `base-de-donnees/moteur/m_installer.mjs` | Schéma "public" · collection=refThemeProcessus · section=MP · kind=mpRefThemeProcessus |
| `PF-J1M-0637` | `public.AA_MP_ref_themes` | Table SQL | Socle Jambe 1 (greffé sur J2) | `base-de-donnees/moteur/m_installer.mjs` | Schéma "public" · collection=refThemes · section=MP · kind=mpRefTheme |
| `PF-J1M-0638` | `public.AA_MP_risques` | Table SQL | Socle Jambe 1 (greffé sur J2) | `base-de-donnees/moteur/m_installer.mjs` | Schéma "public" · collection=risques · section=MP · kind=mpRisque |
| `PF-J1M-0639` | `public.AA_MP_roles` | Table SQL | Socle Jambe 1 (greffé sur J2) | `base-de-donnees/moteur/m_installer.mjs` | Schéma "public" · collection=roles · section=MP · kind=mpRole |
| `PF-J1M-0640` | `public.CL_bpm_compositions` | Table SQL | Socle Jambe 1 (greffé sur J2) | `base-de-donnees/moteur/m_installer.mjs` | Schéma "public" · collection=bpmCompositions · section=CL · kind=bpmComposition |
| `PF-J1M-0641` | `public.FB_avis` | Table SQL | Spécifique Jambe 1 (Apps démo) | `base-de-donnees/moteur/m_installer.mjs` | Schéma "public" · collection=avis · section=FB · kind=avis |
| `PF-J1M-0642` | `public.FB_jalons` | Table SQL | Spécifique Jambe 1 (Apps démo) | `base-de-donnees/moteur/m_installer.mjs` | Schéma "public" · collection=jalons · section=FB · kind=jalon |
| `PF-J1M-0643` | `public.FB_lots` | Table SQL | Spécifique Jambe 1 (Apps démo) | `base-de-donnees/moteur/m_installer.mjs` | Schéma "public" · collection=lots · section=FB · kind=lot |
| `PF-J1M-0644` | `public.FB_membres` | Table SQL | Spécifique Jambe 1 (Apps démo) | `base-de-donnees/moteur/m_installer.mjs` | Schéma "public" · collection=membres · section=FB · kind=membre |
| `PF-J1M-0645` | `public.FB_options` | Table SQL | Spécifique Jambe 1 (Apps démo) | `base-de-donnees/moteur/m_installer.mjs` | Schéma "public" · collection=options · section=FB · kind=option |
| `PF-J1M-0646` | `public.FB_participants` | Table SQL | Spécifique Jambe 1 (Apps démo) | `base-de-donnees/moteur/m_installer.mjs` | Schéma "public" · collection=participants · section=FB · kind=participant |
| `PF-J1M-0647` | `public.FB_photo_lignes` | Table SQL | Spécifique Jambe 1 (Apps démo) | `base-de-donnees/moteur/m_installer.mjs` | Schéma "public" · collection=photoLignes · section=FB · kind=photoLigne |
| `PF-J1M-0648` | `public.FB_photos` | Table SQL | Spécifique Jambe 1 (Apps démo) | `base-de-donnees/moteur/m_installer.mjs` | Schéma "public" · collection=photos · section=FB · kind=photo |
| `PF-J1M-0649` | `public.FB_projets` | Table SQL | Spécifique Jambe 1 (Apps démo) | `base-de-donnees/moteur/m_installer.mjs` | Schéma "public" · collection=projets · section=FB · kind=projet |
| `PF-J1M-0650` | `public.FB_sujets` | Table SQL | Spécifique Jambe 1 (Apps démo) | `base-de-donnees/moteur/m_installer.mjs` | Schéma "public" · collection=sujets · section=FB · kind=sujet |
| `PF-J1M-0651` | `public.FB_votes` | Table SQL | Spécifique Jambe 1 (Apps démo) | `base-de-donnees/moteur/m_installer.mjs` | Schéma "public" · collection=votes · section=FB · kind=vote |
| `PF-J1M-0652` | `public.MB_budget_closure_dues` | Table SQL | Socle Jambe 1 (greffé sur J2) | `base-de-donnees/moteur/m_installer.mjs` | Schéma "public" · collection=budgetClosureDues · section=MB · kind=budgetClosureDue |
| `PF-J1M-0653` | `public.MB_budget_participants` | Table SQL | Socle Jambe 1 (greffé sur J2) | `base-de-donnees/moteur/m_installer.mjs` | Schéma "public" · collection=budgetParticipants · section=MB · kind=budgetParticipant |
| `PF-J1M-0654` | `public.MB_budget_shares` | Table SQL | Socle Jambe 1 (greffé sur J2) | `base-de-donnees/moteur/m_installer.mjs` | Schéma "public" · collection=budgetShares · section=MB · kind=budgetShare |
| `PF-J1M-0655` | `public.MB_budgets` | Table SQL | Socle Jambe 1 (greffé sur J2) | `base-de-donnees/moteur/m_installer.mjs` | Schéma "public" · collection=budgets · section=MB · kind=budget |
| `PF-J1M-0656` | `public.MB_charge_categories` | Table SQL | Socle Jambe 1 (greffé sur J2) | `base-de-donnees/moteur/m_installer.mjs` | Schéma "public" · collection=chargeCategories · section=MB · kind=chargeCategory |
| `PF-J1M-0657` | `public.MB_cost_centers` | Table SQL | Socle Jambe 1 (greffé sur J2) | `base-de-donnees/moteur/m_installer.mjs` | Schéma "public" · collection=costCenters · section=MB · kind=costCenter |
| `PF-J1M-0658` | `public.MB_operation_attachments` | Table SQL | Socle Jambe 1 (greffé sur J2) | `base-de-donnees/moteur/m_installer.mjs` | Schéma "public" · collection=operationAttachments · section=MB · kind=operationAttachment |
| `PF-J1M-0659` | `public.MB_recurrences` | Table SQL | Socle Jambe 1 (greffé sur J2) | `base-de-donnees/moteur/m_installer.mjs` | Schéma "public" · collection=recurrences · section=MB · kind=recurrence |
| `PF-J1M-0660` | `public.MP_core_projects` | Table SQL | Socle Jambe 1 (greffé sur J2) | `base-de-donnees/moteur/m_installer.mjs` | Schéma "public" · collection=coreProjects · section=MP · kind=coreProject |
| `PF-J1M-0661` | `public.MP_tasks` | Table SQL | Socle Jambe 1 (greffé sur J2) | `base-de-donnees/moteur/m_installer.mjs` | Schéma "public" · collection=tasks · section=MP · kind=task |
| `PF-J1M-0662` | `public.MQ_operations` | Table SQL | Socle Jambe 1 (greffé sur J2) | `base-de-donnees/moteur/m_installer.mjs` | Schéma "public" · collection=operations · section=MQ · kind=operation |
| `PF-J1M-0663` | `public.PT_asset_valuations` | Table SQL | Socle Jambe 1 (greffé sur J2) | `base-de-donnees/moteur/m_installer.mjs` | Schéma "public" · collection=assetValuations · section=PT · kind=assetValuation |
| `PF-J1M-0664` | `public.PT_assets` | Table SQL | Socle Jambe 1 (greffé sur J2) | `base-de-donnees/moteur/m_installer.mjs` | Schéma "public" · collection=assets · section=PT · kind=asset |
| `PF-J1M-0665` | `public.PT_capitalizations` | Table SQL | Socle Jambe 1 (greffé sur J2) | `base-de-donnees/moteur/m_installer.mjs` | Schéma "public" · collection=capitalizations · section=PT · kind=capitalization |
| `PF-J1M-0666` | `public.PT_life_goals` | Table SQL | Socle Jambe 1 (greffé sur J2) | `base-de-donnees/moteur/m_installer.mjs` | Schéma "public" · collection=lifeGoals · section=PT · kind=lifeGoal |
| `PF-J1M-0667` | `public.PT_patrimoines` | Table SQL | Socle Jambe 1 (greffé sur J2) | `base-de-donnees/moteur/m_installer.mjs` | Schéma "public" · collection=patrimoines · section=PT · kind=patrimoine |

### 3.11 SQL · Tables Résultats & Détails Normalisés (`*_res_*`, `M_details`) (34)

| Clé Pivot | Nom de l’objet / fonction | Nature | Portée & Réutilisation | Fichier code / SQL | Signature / Rôle |
| :--- | :--- | :--- | :--- | :--- | :--- |
| `PF-J1M-0668` | `public.CL_res_bilans` | Table SQL | Socle Jambe 1 (greffé sur J2) | `base-de-donnees/objets/12-bilans.sql` | Schéma "public" · Table SQL |
| `PF-J1M-0669` | `public.CL_res_bilans_postes` | Table SQL | Socle Jambe 1 (greffé sur J2) | `base-de-donnees/objets/12-bilans.sql` | Schéma "public" · Table SQL |
| `PF-J1M-0670` | `public.CL_res_bilans_projets` | Table SQL | Socle Jambe 1 (greffé sur J2) | `base-de-donnees/objets/12-bilans.sql` | Schéma "public" · Table SQL |
| `PF-J1M-0671` | `public.CL_res_bilans_registre` | Table SQL | Socle Jambe 1 (greffé sur J2) | `base-de-donnees/objets/12-bilans.sql` | Schéma "public" · Table SQL |
| `PF-J1M-0672` | `public.CL_res_bilans_totaux` | Table SQL | Socle Jambe 1 (greffé sur J2) | `base-de-donnees/objets/12-bilans.sql` | Schéma "public" · Table SQL |
| `PF-J1M-0673` | `public.CL_res_cloture` | Table SQL | Socle Jambe 1 (greffé sur J2) | `base-de-donnees/objets/13-cloture.sql` | Schéma "public" · Table SQL |
| `PF-J1M-0674` | `public.CL_res_cloture_impacts` | Table SQL | Socle Jambe 1 (greffé sur J2) | `base-de-donnees/objets/13-cloture.sql` | Schéma "public" · Table SQL |
| `PF-J1M-0675` | `public.CL_res_cloture_points` | Table SQL | Socle Jambe 1 (greffé sur J2) | `base-de-donnees/objets/13-cloture.sql` | Schéma "public" · Table SQL |
| `PF-J1M-0676` | `public.CL_res_periodes` | Table SQL | Socle Jambe 1 (greffé sur J2) | `base-de-donnees/objets/07-cycles.sql` | Schéma "public" · Table SQL |
| `PF-J1M-0677` | `public.CL_res_vie_a_traiter` | Table SQL | Spécifique Jambe 1 (Apps démo) | `base-de-donnees/objets/14-projet-de-vie.sql` | Schéma "public" · Table SQL |
| `PF-J1M-0678` | `public.CL_res_vie_cycle` | Table SQL | Spécifique Jambe 1 (Apps démo) | `base-de-donnees/objets/14-projet-de-vie.sql` | Schéma "public" · Table SQL |
| `PF-J1M-0679` | `public.CL_res_vie_natures` | Table SQL | Spécifique Jambe 1 (Apps démo) | `base-de-donnees/objets/14-projet-de-vie.sql` | Schéma "public" · Table SQL |
| `PF-J1M-0680` | `public.CL_res_vie_projets` | Table SQL | Spécifique Jambe 1 (Apps démo) | `base-de-donnees/objets/14-projet-de-vie.sql` | Schéma "public" · Table SQL |
| `PF-J1M-0681` | `public.CL_res_vie_resultats` | Table SQL | Spécifique Jambe 1 (Apps démo) | `base-de-donnees/objets/14-projet-de-vie.sql` | Schéma "public" · Table SQL |
| `PF-J1M-0682` | `public.FN_envelope_rules` | Table SQL | Socle Jambe 1 (greffé sur J2) | `base-de-donnees/schema/details.mjs` | Schéma "public" · Détail object de "M_envelopes".rules |
| `PF-J1M-0683` | `public.FN_res_abandon` | Table SQL | Socle Jambe 1 (greffé sur J2) | `base-de-donnees/objets/10-financement-fn.sql` | Schéma "public" · Table SQL |
| `PF-J1M-0684` | `public.FN_res_enveloppes` | Table SQL | Socle Jambe 1 (greffé sur J2) | `base-de-donnees/objets/10-financement-fn.sql` | Schéma "public" · Table SQL |
| `PF-J1M-0685` | `public.FN_res_reglements` | Table SQL | Socle Jambe 1 (greffé sur J2) | `base-de-donnees/objets/10-financement-fn.sql` | Schéma "public" · Table SQL |
| `PF-J1M-0686` | `public.FN_res_sources` | Table SQL | Socle Jambe 1 (greffé sur J2) | `base-de-donnees/objets/10-financement-fn.sql` | Schéma "public" · Table SQL |
| `PF-J1M-0687` | `public.FN_res_ventilations` | Table SQL | Socle Jambe 1 (greffé sur J2) | `base-de-donnees/objets/10-financement-fn.sql` | Schéma "public" · Table SQL |
| `PF-J1M-0688` | `public.M_envelope_abandonments` | Table SQL | Noyau M_ (dupliqué sur J2) | `base-de-donnees/schema/details.mjs` | Schéma "public" · Détail object de "M_envelopes".abandonment |
| `PF-J1M-0689` | `public.M_envelope_sources` | Table SQL | Noyau M_ (dupliqué sur J2) | `base-de-donnees/schema/details.mjs` | Schéma "public" · Détail object de "M_envelopes".sources |
| `PF-J1M-0690` | `public.MB_res_impact` | Table SQL | Socle Jambe 1 (greffé sur J2) | `base-de-donnees/objets/17-perspectives.sql` | Schéma "public" · Table SQL |
| `PF-J1M-0691` | `public.MB_res_impact_consolidation` | Table SQL | Socle Jambe 1 (greffé sur J2) | `base-de-donnees/objets/17-perspectives.sql` | Schéma "public" · Table SQL |
| `PF-J1M-0692` | `public.MB_res_perspectives` | Table SQL | Socle Jambe 1 (greffé sur J2) | `base-de-donnees/objets/17-perspectives.sql` | Schéma "public" · Table SQL |
| `PF-J1M-0693` | `public.MB_res_postes` | Table SQL | Socle Jambe 1 (greffé sur J2) | `base-de-donnees/objets/16-postes.sql` | Schéma "public" · Table SQL |
| `PF-J1M-0694` | `public.MB_res_postes_totaux` | Table SQL | Socle Jambe 1 (greffé sur J2) | `base-de-donnees/objets/16-postes.sql` | Schéma "public" · Table SQL |
| `PF-J1M-0695` | `public.MB_res_progression_excedent` | Table SQL | Socle Jambe 1 (greffé sur J2) | `base-de-donnees/objets/11-budget.sql` | Schéma "public" · Table SQL |
| `PF-J1M-0696` | `public.MB_res_sommes_periodes` | Table SQL | Socle Jambe 1 (greffé sur J2) | `base-de-donnees/objets/11-budget.sql` | Schéma "public" · Table SQL |
| `PF-J1M-0697` | `public.MP_res_reglements_cycles` | Table SQL | Socle Jambe 1 (greffé sur J2) | `base-de-donnees/objets/18-reglements-cycles.sql` | Schéma "public" · Table SQL |
| `PF-J1M-0698` | `public.MP_res_vie_financement` | Table SQL | Spécifique Jambe 1 (Apps démo) | `base-de-donnees/objets/15-projets-finances.sql` | Schéma "public" · Table SQL |
| `PF-J1M-0699` | `public.MP_res_vie_synthese` | Table SQL | Spécifique Jambe 1 (Apps démo) | `base-de-donnees/objets/15-projets-finances.sql` | Schéma "public" · Table SQL |
| `PF-J1M-0700` | `public.PT_corrections` | Table SQL | Socle Jambe 1 (greffé sur J2) | `base-de-donnees/schema/details.mjs` | Schéma "public" · Détail array de "PT_patrimoines".corrections |
| `PF-J1M-0701` | `public.SY_revoked_sessions` | Table SQL | Noyau M_ (dupliqué sur J2) | `base-de-donnees/schema/details.mjs` | Schéma "public" · Détail object de "SY_credentials".revokedSessions |

### 3.12 SQL · Vues SQL (10)

| Clé Pivot | Nom de l’objet / fonction | Nature | Portée & Réutilisation | Fichier code / SQL | Signature / Rôle |
| :--- | :--- | :--- | :--- | :--- | :--- |
| `PF-J1M-0702` | `public.M_EXT_0_elements` | Vue SQL | Noyau M_ (dupliqué sur J2) | `base-de-donnees/moteur/m_extensions_sql.mjs` | Vue SQL dans "public" |
| `PF-J1M-0703` | `public.M_EXT_0_evenements` | Vue SQL | Noyau M_ (dupliqué sur J2) | `base-de-donnees/moteur/m_extensions_sql.mjs` | Vue SQL dans "public" |
| `PF-J1M-0704` | `public.M_EXT_0_liens_enveloppes` | Vue SQL | Noyau M_ (dupliqué sur J2) | `base-de-donnees/moteur/m_extensions_sql.mjs` | Vue SQL dans "public" |
| `PF-J1M-0705` | `public.M_EXT_0_mouvements` | Vue SQL | Noyau M_ (dupliqué sur J2) | `base-de-donnees/moteur/m_extensions_sql.mjs` | Vue SQL dans "public" |
| `PF-J1M-0706` | `public.M_EXT_0_points` | Vue SQL | Noyau M_ (dupliqué sur J2) | `base-de-donnees/moteur/m_extensions_sql.mjs` | Vue SQL dans "public" |
| `PF-J1M-0707` | `public.M_EXT_0_series` | Vue SQL | Noyau M_ (dupliqué sur J2) | `base-de-donnees/moteur/m_extensions_sql.mjs` | Vue SQL dans "public" |
| `PF-J1M-0708` | `public.M_EXT_0_taxonomie` | Vue SQL | Noyau M_ (dupliqué sur J2) | `base-de-donnees/moteur/m_extensions_sql.mjs` | Vue SQL dans "public" |
| `PF-J1M-0709` | `public.M_VIEW_calendrier` | Vue SQL | Noyau M_ (dupliqué sur J2) | `base-de-donnees/moteur/m_temps.sql` | Vue SQL dans "public" |
| `PF-J1M-0710` | `public.M_VIEW_garanties` | Vue SQL | Noyau M_ (dupliqué sur J2) | `base-de-donnees/moteur/m_noyau.sql` | Vue SQL dans "public" |
| `PF-J1M-0711` | `public.M_VIEW_orphelins` | Vue SQL | Noyau M_ (dupliqué sur J2) | `base-de-donnees/moteur/m_noyau.sql` | Vue SQL dans "public" |

### 3.13 SQL · Fonctions Noyau Moteur (`M_FUNC_*`, organes M0–M9) (64)

| Clé Pivot | Nom de l’objet / fonction | Nature | Portée & Réutilisation | Fichier code / SQL | Signature / Rôle |
| :--- | :--- | :--- | :--- | :--- | :--- |
| `PF-J1M-0712` | `public.M_EXT_1_flux` | Fonction SQL | Noyau M_ (dupliqué sur J2) | `base-de-donnees/moteur/m_temps.sql` | (profil text, debut date, jusqua date, aujourdhui date, partages boolean) |
| `PF-J1M-0713` | `public.M_EXT_1_taxonomie` | Fonction SQL | Noyau M_ (dupliqué sur J2) | `base-de-donnees/moteur/m_plafonds.sql` | (p_profil text, p_cle_reglage text, p_filtre_type text, p_sens_filtre text) |
| `PF-J1M-0714` | `public.M_EXT_2_enveloppes` | Fonction SQL | Noyau M_ (dupliqué sur J2) | `base-de-donnees/moteur/m_enveloppes.sql` | (profil text, jour date, partagees boolean) |
| `PF-J1M-0715` | `public.M_EXT_2_plafonds` | Fonction SQL | Noyau M_ (dupliqué sur J2) | `base-de-donnees/moteur/m_plafonds.sql` | (p_profil text, p_conteneur_id text, p_snapshot_id text) |
| `PF-J1M-0716` | `public.M_EXT_2_points` | Fonction SQL | Noyau M_ (dupliqué sur J2) | `base-de-donnees/moteur/m_cycles_clotures.sql` | (profil text, jour date) |
| `PF-J1M-0717` | `public.M_FUNC_arrondi` | Fonction SQL | Noyau M_ (dupliqué sur J2) | `base-de-donnees/moteur/m_noyau.sql` | (x numeric, decimales integer) |
| `PF-J1M-0718` | `public.M_FUNC_arrondi_sql` | Fonction SQL | Noyau M_ (dupliqué sur J2) | `base-de-donnees/moteur/m_noyau.sql` | (p_expression text, p_decimales integer) |
| `PF-J1M-0719` | `public.M_FUNC_calcul` | Fonction SQL | Noyau M_ (dupliqué sur J2) | `base-de-donnees/moteur/m_noyau.sql` | (p_cle text, p_noms text[], p_valeurs numeric[]) |
| `PF-J1M-0720` | `public.M_FUNC_champ_efface` | Fonction SQL | Noyau M_ (dupliqué sur J2) | `base-de-donnees/moteur/m_noyau.sql` | (p_table text, p_id text, p_champ text) |
| `PF-J1M-0721` | `public.M_FUNC_cle_rang` | Fonction SQL | Noyau M_ (dupliqué sur J2) | `base-de-donnees/moteur/m_temps.sql` | (cle text, ancrage integer, frequence text) |
| `PF-J1M-0722` | `public.M_FUNC_cloture_reports` | Fonction SQL | Noyau M_ (dupliqué sur J2) | `base-de-donnees/moteur/m_cycles_clotures.sql` | (profil text, jour date) |
| `PF-J1M-0723` | `public.M_FUNC_cycle_cadre` | Fonction SQL | Noyau M_ (dupliqué sur J2) | `base-de-donnees/moteur/m_cycles.sql` | (profil text, jour date, partage boolean) |
| `PF-J1M-0724` | `public.M_FUNC_cycle_periodes` | Fonction SQL | Noyau M_ (dupliqué sur J2) | `base-de-donnees/moteur/m_cycles.sql` | (profil text, jour date, partage boolean) |
| `PF-J1M-0725` | `public.M_FUNC_dans_periode` | Fonction SQL | Noyau M_ (dupliqué sur J2) | `base-de-donnees/moteur/m_noyau.sql` | (jour date, debut date, fin date) |
| `PF-J1M-0726` | `public.M_FUNC_ecart_prevu_realise` | Fonction SQL | Noyau M_ (dupliqué sur J2) | `base-de-donnees/moteur/m_primitives.sql` | (regle boolean, montant_effectif bigint, montant_prevu bigint) |
| `PF-J1M-0727` | `public.M_FUNC_empreinte` | Fonction SQL | Noyau M_ (dupliqué sur J2) | `base-de-donnees/moteur/m_noyau.sql` | (parametres text, entrees text) |
| `PF-J1M-0728` | `public.M_FUNC_empreinte_tables` | Fonction SQL | Noyau M_ (dupliqué sur J2) | `base-de-donnees/moteur/m_noyau.sql` | (p_profil text, p_tables text[], p_cle_memo text) |
| `PF-J1M-0729` | `public.M_FUNC_envelope_abandonments` | Fonction SQL | Noyau M_ (dupliqué sur J2) | `base-de-donnees/moteur/m_noyau.sql` | (id text) |
| `PF-J1M-0730` | `public.M_FUNC_envelope_sources` | Fonction SQL | Noyau M_ (dupliqué sur J2) | `base-de-donnees/moteur/m_noyau.sql` | (id text) |
| `PF-J1M-0731` | `public.M_FUNC_enveloppe_active` | Fonction SQL | Noyau M_ (dupliqué sur J2) | `base-de-donnees/moteur/m_enveloppes.sql` | (montant bigint, attribution date) |
| `PF-J1M-0732` | `public.M_FUNC_enveloppe_flux` | Fonction SQL | Noyau M_ (dupliqué sur J2) | `base-de-donnees/moteur/m_enveloppes.sql` | (profil text, jour date, partagees boolean) |
| `PF-J1M-0733` | `public.M_FUNC_est_fige` | Fonction SQL | Noyau M_ (dupliqué sur J2) | `base-de-donnees/moteur/m_noyau.sql` | (p_profil text, p_scope text, p_entity_id text) |
| `PF-J1M-0734` | `public.M_FUNC_etat_dans_groupe` | Fonction SQL | Noyau M_ (dupliqué sur J2) | `base-de-donnees/moteur/m_noyau.sql` | (p_table text, p_champ text, p_code text, p_groupe text) |
| `PF-J1M-0735` | `public.M_FUNC_extraire_formules_modele` | Fonction SQL | Noyau M_ (dupliqué sur J2) | `base-de-donnees/moteur/m_noyau.sql` | (p_modele text) |
| `PF-J1M-0736` | `public.M_FUNC_fenetre_debut` | Fonction SQL | Noyau M_ (dupliqué sur J2) | `base-de-donnees/moteur/m_temps.sql` | (jour date) |
| `PF-J1M-0737` | `public.M_FUNC_fenetre_fin` | Fonction SQL | Noyau M_ (dupliqué sur J2) | `base-de-donnees/moteur/m_temps.sql` | (jour date) |
| `PF-J1M-0738` | `public.M_FUNC_figer_entrees` | Fonction SQL | Noyau M_ (dupliqué sur J2) | `base-de-donnees/moteur/m_noyau.sql` | (—) |
| `PF-J1M-0739` | `public.M_FUNC_flux_signe` | Fonction SQL | Noyau M_ (dupliqué sur J2) | `base-de-donnees/moteur/m_primitives.sql` | (sens text, montant bigint) |
| `PF-J1M-0740` | `public.M_FUNC_formule_appliquee` | Fonction SQL | Noyau M_ (dupliqué sur J2) | `base-de-donnees/moteur/m_noyau.sql` | (p_cle text, p_noms text[], p_expressions text[]) |
| `PF-J1M-0741` | `public.M_FUNC_formule_decimales` | Fonction SQL | Noyau M_ (dupliqué sur J2) | `base-de-donnees/moteur/m_noyau.sql` | (p_cle text) |
| `PF-J1M-0742` | `public.M_FUNC_formule_sql` | Fonction SQL | Noyau M_ (dupliqué sur J2) | `base-de-donnees/moteur/m_noyau.sql` | (p_cle text) |
| `PF-J1M-0743` | `public.M_FUNC_formule_sql_opt` | Fonction SQL | Noyau M_ (dupliqué sur J2) | `base-de-donnees/moteur/m_noyau.sql` | (p_cle text) |
| `PF-J1M-0744` | `public.M_FUNC_graphe_sql` | Fonction SQL | Noyau M_ (dupliqué sur J2) | `base-de-donnees/moteur/m_noyau.sql` | (p_sql text, OUT tables_lues text[], OUT formules_lues text[], OUT reglages_lus text[]) |
| `PF-J1M-0745` | `public.M_FUNC_id_cycle` | Fonction SQL | Noyau M_ (dupliqué sur J2) | `base-de-donnees/moteur/m_temps.sql` | (rang integer, premier_rang integer, ancrage integer, frequence text) |
| `PF-J1M-0746` | `public.M_FUNC_instantane_lignes` | Fonction SQL | Noyau M_ (dupliqué sur J2) | `base-de-donnees/moteur/m_noyau.sql` | (p_profil text, p_scope text, p_entity_id text, p_kind text) |
| `PF-J1M-0747` | `public.M_FUNC_interface_active` | Fonction SQL | Noyau M_ (dupliqué sur J2) | `base-de-donnees/moteur/m_noyau.sql` | (—) |
| `PF-J1M-0748` | `public.M_FUNC_jauge_niveau` | Fonction SQL | Noyau M_ (dupliqué sur J2) | `base-de-donnees/moteur/m_primitives.sql` | (plafond bigint, engage bigint, mid integer, high integer, near integer) |
| `PF-J1M-0749` | `public.M_FUNC_jeton_memoisation` | Fonction SQL | Noyau M_ (dupliqué sur J2) | `base-de-donnees/moteur/m_noyau.sql` | (—) |
| `PF-J1M-0750` | `public.M_FUNC_mode_valide` | Fonction SQL | Noyau M_ (dupliqué sur J2) | `base-de-donnees/moteur/m_noyau.sql` | (mode text) |
| `PF-J1M-0751` | `public.M_FUNC_mois_ecoules` | Fonction SQL | Noyau M_ (dupliqué sur J2) | `base-de-donnees/moteur/m_noyau.sql` | (depuis date, jusqua date) |
| `PF-J1M-0752` | `public.M_FUNC_occurrences` | Fonction SQL | Noyau M_ (dupliqué sur J2) | `base-de-donnees/moteur/m_temps.sql` | (premiere date, cadence text, fin date, debut date, jusqua date) |
| `PF-J1M-0753` | `public.M_FUNC_periode_cle` | Fonction SQL | Noyau M_ (dupliqué sur J2) | `base-de-donnees/moteur/m_temps.sql` | (rang integer, ancrage integer, frequence text) |
| `PF-J1M-0754` | `public.M_FUNC_periode_debut` | Fonction SQL | Noyau M_ (dupliqué sur J2) | `base-de-donnees/moteur/m_temps.sql` | (rang integer, ancrage integer, frequence text) |
| `PF-J1M-0755` | `public.M_FUNC_periode_fin` | Fonction SQL | Noyau M_ (dupliqué sur J2) | `base-de-donnees/moteur/m_temps.sql` | (rang integer, ancrage integer, frequence text) |
| `PF-J1M-0756` | `public.M_FUNC_periode_rang` | Fonction SQL | Noyau M_ (dupliqué sur J2) | `base-de-donnees/moteur/m_temps.sql` | (jour date, ancrage integer, frequence text) |
| `PF-J1M-0757` | `public.M_FUNC_peut_ecrire` | Fonction SQL | Noyau M_ (dupliqué sur J2) | `base-de-donnees/moteur/m_noyau.sql` | (—) |
| `PF-J1M-0758` | `public.M_FUNC_reglage` | Fonction SQL | Noyau M_ (dupliqué sur J2) | `base-de-donnees/moteur/m_noyau.sql` | (p_cle text, p_profil text) |
| `PF-J1M-0759` | `public.M_FUNC_reglage_booleen` | Fonction SQL | Noyau M_ (dupliqué sur J2) | `base-de-donnees/moteur/m_noyau.sql` | (p_cle text, p_profil text) |
| `PF-J1M-0760` | `public.M_FUNC_reglage_entier` | Fonction SQL | Noyau M_ (dupliqué sur J2) | `base-de-donnees/moteur/m_noyau.sql` | (p_cle text, p_profil text) |
| `PF-J1M-0761` | `public.M_FUNC_reglage_nombre` | Fonction SQL | Noyau M_ (dupliqué sur J2) | `base-de-donnees/moteur/m_noyau.sql` | (p_cle text, p_profil text) |
| `PF-J1M-0762` | `public.M_FUNC_reglage_texte` | Fonction SQL | Noyau M_ (dupliqué sur J2) | `base-de-donnees/moteur/m_noyau.sql` | (p_cle text, p_profil text) |
| `PF-J1M-0763` | `public.M_FUNC_resoudre_macros_formule` | Fonction SQL | Noyau M_ (dupliqué sur J2) | `base-de-donnees/moteur/m_noyau.sql` | (p_modele text) |
| `PF-J1M-0764` | `public.M_FUNC_resultat_a_jour` | Fonction SQL | Noyau M_ (dupliqué sur J2) | `base-de-donnees/moteur/m_noyau.sql` | (nom text, profil text, empreinte text) |
| `PF-J1M-0765` | `public.M_FUNC_tendance_glissante` | Fonction SQL | Noyau M_ (dupliqué sur J2) | `base-de-donnees/moteur/m_primitives.sql` | (recent numeric, precedent numeric) |
| `PF-J1M-0766` | `public.M_FUNC_transition_permise` | Fonction SQL | Noyau M_ (dupliqué sur J2) | `base-de-donnees/moteur/m_noyau.sql` | (p_table text, p_champ text, p_depuis text, p_vers text) |
| `PF-J1M-0767` | `public.M_FUNC_trig_recompile_formules` | Fonction SQL | Noyau M_ (dupliqué sur J2) | `base-de-donnees/moteur/m_noyau.sql` | (—) |
| `PF-J1M-0768` | `public.M_FUNC_trig_transition_etat` | Fonction SQL | Noyau M_ (dupliqué sur J2) | `base-de-donnees/moteur/m_noyau.sql` | (—) |
| `PF-J1M-0769` | `public.M_FUNC_trig_version_del` | Fonction SQL | Noyau M_ (dupliqué sur J2) | `base-de-donnees/moteur/m_noyau.sql` | (—) |
| `PF-J1M-0770` | `public.M_FUNC_trig_version_global` | Fonction SQL | Noyau M_ (dupliqué sur J2) | `base-de-donnees/moteur/m_noyau.sql` | (—) |
| `PF-J1M-0771` | `public.M_FUNC_trig_version_ins` | Fonction SQL | Noyau M_ (dupliqué sur J2) | `base-de-donnees/moteur/m_noyau.sql` | (—) |
| `PF-J1M-0772` | `public.M_FUNC_trig_version_upd` | Fonction SQL | Noyau M_ (dupliqué sur J2) | `base-de-donnees/moteur/m_noyau.sql` | (—) |
| `PF-J1M-0773` | `public.M_FUNC_valeur_actif` | Fonction SQL | Noyau M_ (dupliqué sur J2) | `base-de-donnees/moteur/m_primitives.sql` | (valeur_base bigint, date_base date, date_eval date, taux_bps integer, methode text, …) |
| `PF-J1M-0774` | `public.M_FUNC_verrou` | Fonction SQL | Noyau M_ (dupliqué sur J2) | `base-de-donnees/moteur/m_noyau.sql` | (nom text, profil text) |
| `PF-J1M-0775` | `public.M_FUNC_version_code` | Fonction SQL | Noyau M_ (dupliqué sur J2) | `base-de-donnees/moteur/m_noyau.sql` | (—) |

### 3.14 SQL · Fonctions Métier & Lectures Nommées (`FUNC_*`, `M_lectures`) (204)

| Clé Pivot | Nom de l’objet / fonction | Nature | Portée & Réutilisation | Fichier code / SQL | Signature / Rôle |
| :--- | :--- | :--- | :--- | :--- | :--- |
| `PF-J1M-0776` | `public.FUNC_CL_bilans` | Fonction SQL | Socle Jambe 1 (greffé sur J2) | `base-de-donnees/objets/12-bilans.sql` | (profil text, jour date) |
| `PF-J1M-0777` | `public.FUNC_CL_bilans_postes` | Fonction SQL | Socle Jambe 1 (greffé sur J2) | `base-de-donnees/objets/12-bilans.sql` | (profil text, jour date) |
| `PF-J1M-0778` | `public.FUNC_CL_bilans_projets` | Fonction SQL | Socle Jambe 1 (greffé sur J2) | `base-de-donnees/objets/12-bilans.sql` | (profil text, jour date) |
| `PF-J1M-0779` | `public.FUNC_CL_bilans_registre` | Fonction SQL | Socle Jambe 1 (greffé sur J2) | `base-de-donnees/objets/12-bilans.sql` | (profil text, jour date) |
| `PF-J1M-0780` | `public.FUNC_CL_bilans_totaux` | Fonction SQL | Socle Jambe 1 (greffé sur J2) | `base-de-donnees/objets/12-bilans.sql` | (profil text, jour date) |
| `PF-J1M-0781` | `public.FUNC_CL_cadre_periodes` | Fonction SQL | Socle Jambe 1 (greffé sur J2) | `base-de-donnees/objets/07-cycles.sql` | (profil text, jour date, limite integer) |
| `PF-J1M-0782` | `public.FUNC_CL_cle_rang` | Fonction SQL | Socle Jambe 1 (greffé sur J2) | `base-de-donnees/objets/07-cycles.sql` | (cle text, ancrage integer, frequence text) |
| `PF-J1M-0783` | `public.FUNC_CL_cloture` | Fonction SQL | Socle Jambe 1 (greffé sur J2) | `base-de-donnees/objets/13-cloture.sql` | (profil text, jour date) |
| `PF-J1M-0784` | `public.FUNC_CL_cloture_cadre` | Fonction SQL | Socle Jambe 1 (greffé sur J2) | `base-de-donnees/objets/13-cloture.sql` | (profil text, jour date) |
| `PF-J1M-0785` | `public.FUNC_CL_cloture_impacts` | Fonction SQL | Socle Jambe 1 (greffé sur J2) | `base-de-donnees/objets/13-cloture.sql` | (profil text, jour date) |
| `PF-J1M-0786` | `public.FUNC_CL_cloture_points` | Fonction SQL | Socle Jambe 1 (greffé sur J2) | `base-de-donnees/objets/13-cloture.sql` | (profil text, jour date) |
| `PF-J1M-0787` | `public.FUNC_CL_clotures` | Fonction SQL | Socle Jambe 1 (greffé sur J2) | `base-de-donnees/objets/02-lectures.sql` | (profil text, jour date) |
| `PF-J1M-0788` | `public.FUNC_CL_cycle_actif` | Fonction SQL | Socle Jambe 1 (greffé sur J2) | `base-de-donnees/objets/07-cycles.sql` | (etat text) |
| `PF-J1M-0789` | `public.FUNC_CL_cycles` | Fonction SQL | Socle Jambe 1 (greffé sur J2) | `base-de-donnees/objets/02-lectures.sql` | (profil text, jour date) |
| `PF-J1M-0790` | `public.FUNC_CL_decision_active` | Fonction SQL | Socle Jambe 1 (greffé sur J2) | `base-de-donnees/objets/00-filtres.sql` | (etat text) |
| `PF-J1M-0791` | `public.FUNC_CL_flux_cycle` | Fonction SQL | Socle Jambe 1 (greffé sur J2) | `base-de-donnees/objets/02-lectures.sql` | (profil text, jour date) |
| `PF-J1M-0792` | `public.FUNC_CL_id_cycle` | Fonction SQL | Socle Jambe 1 (greffé sur J2) | `base-de-donnees/objets/07-cycles.sql` | (rang integer, premier_rang integer, ancrage integer, frequence text) |
| `PF-J1M-0793` | `public.FUNC_CL_liaisons_cadre` | Fonction SQL | Socle Jambe 1 (greffé sur J2) | `base-de-donnees/objets/07-cycles.sql` | (profil text, jour date) |
| `PF-J1M-0794` | `public.FUNC_CL_periode_cle` | Fonction SQL | Socle Jambe 1 (greffé sur J2) | `base-de-donnees/objets/07-cycles.sql` | (rang integer, ancrage integer, frequence text) |
| `PF-J1M-0795` | `public.FUNC_CL_periode_debut` | Fonction SQL | Socle Jambe 1 (greffé sur J2) | `base-de-donnees/objets/07-cycles.sql` | (rang integer, ancrage integer, frequence text) |
| `PF-J1M-0796` | `public.FUNC_CL_periode_fin` | Fonction SQL | Socle Jambe 1 (greffé sur J2) | `base-de-donnees/objets/07-cycles.sql` | (rang integer, ancrage integer, frequence text) |
| `PF-J1M-0797` | `public.FUNC_CL_periode_rang` | Fonction SQL | Socle Jambe 1 (greffé sur J2) | `base-de-donnees/objets/07-cycles.sql` | (jour date, ancrage integer, frequence text) |
| `PF-J1M-0798` | `public.FUNC_CL_periodes` | Fonction SQL | Socle Jambe 1 (greffé sur J2) | `base-de-donnees/objets/07-cycles.sql` | (profil text, jour date) |
| `PF-J1M-0799` | `public.FUNC_CL_resultats` | Fonction SQL | Socle Jambe 1 (greffé sur J2) | `base-de-donnees/objets/02-lectures.sql` | (profil text, jour date) |
| `PF-J1M-0800` | `public.FUNC_CL_vie_a_traiter` | Fonction SQL | Spécifique Jambe 1 (Apps démo) | `base-de-donnees/objets/14-projet-de-vie.sql` | (profil text, jour date) |
| `PF-J1M-0801` | `public.FUNC_CL_vie_cycle` | Fonction SQL | Spécifique Jambe 1 (Apps démo) | `base-de-donnees/objets/14-projet-de-vie.sql` | (profil text, jour date) |
| `PF-J1M-0802` | `public.FUNC_CL_vie_lignes` | Fonction SQL | Spécifique Jambe 1 (Apps démo) | `base-de-donnees/objets/14-projet-de-vie.sql` | (profil text, jour date) |
| `PF-J1M-0803` | `public.FUNC_CL_vie_natures` | Fonction SQL | Spécifique Jambe 1 (Apps démo) | `base-de-donnees/objets/14-projet-de-vie.sql` | (profil text, jour date) |
| `PF-J1M-0804` | `public.FUNC_CL_vie_projets` | Fonction SQL | Spécifique Jambe 1 (Apps démo) | `base-de-donnees/objets/14-projet-de-vie.sql` | (profil text, jour date) |
| `PF-J1M-0805` | `public.FUNC_CL_vie_resultats` | Fonction SQL | Spécifique Jambe 1 (Apps démo) | `base-de-donnees/objets/14-projet-de-vie.sql` | (profil text, jour date) |
| `PF-J1M-0806` | `public.FUNC_FB_acces` | Fonction SQL | Spécifique Jambe 1 (Apps démo) | `base-de-donnees/objets/20-famille.sql` | (profil text) |
| `PF-J1M-0807` | `public.FUNC_FB_actions` | Fonction SQL | Spécifique Jambe 1 (Apps démo) | `base-de-donnees/objets/20-famille.sql` | (profil text, jour date) |
| `PF-J1M-0808` | `public.FUNC_FB_alertes` | Fonction SQL | Spécifique Jambe 1 (Apps démo) | `base-de-donnees/objets/20-famille.sql` | (profil text, jour date) |
| `PF-J1M-0809` | `public.FUNC_FB_annees` | Fonction SQL | Spécifique Jambe 1 (Apps démo) | `base-de-donnees/objets/20-famille.sql` | (profil text, jour date) |
| `PF-J1M-0810` | `public.FUNC_FB_attentes` | Fonction SQL | Spécifique Jambe 1 (Apps démo) | `base-de-donnees/objets/20-famille.sql` | (profil text, jour date) |
| `PF-J1M-0811` | `public.FUNC_FB_calendrier` | Fonction SQL | Spécifique Jambe 1 (Apps démo) | `base-de-donnees/objets/20-famille.sql` | (profil text, jour date) |
| `PF-J1M-0812` | `public.FUNC_FB_charge` | Fonction SQL | Spécifique Jambe 1 (Apps démo) | `base-de-donnees/objets/20-famille.sql` | (profil text, jour date) |
| `PF-J1M-0813` | `public.FUNC_FB_cycles` | Fonction SQL | Spécifique Jambe 1 (Apps démo) | `base-de-donnees/objets/20-famille.sql` | (profil text, jour date) |
| `PF-J1M-0814` | `public.FUNC_FB_efforts` | Fonction SQL | Spécifique Jambe 1 (Apps démo) | `base-de-donnees/objets/20-famille.sql` | (profil text, jour date) |
| `PF-J1M-0815` | `public.FUNC_FB_essais` | Fonction SQL | Spécifique Jambe 1 (Apps démo) | `base-de-donnees/objets/20-famille.sql` | (profil text, jour date) |
| `PF-J1M-0816` | `public.FUNC_FB_groupes` | Fonction SQL | Spécifique Jambe 1 (Apps démo) | `base-de-donnees/objets/20-famille.sql` | (profil text, jour date) |
| `PF-J1M-0817` | `public.FUNC_FB_jalon_fait` | Fonction SQL | Spécifique Jambe 1 (Apps démo) | `base-de-donnees/objets/20-famille.sql` | (statut text) |
| `PF-J1M-0818` | `public.FUNC_FB_jalon_tache` | Fonction SQL | Spécifique Jambe 1 (Apps démo) | `base-de-donnees/objets/20-famille.sql` | (type text) |
| `PF-J1M-0819` | `public.FUNC_FB_lot_clos` | Fonction SQL | Spécifique Jambe 1 (Apps démo) | `base-de-donnees/objets/20-famille.sql` | (statut text) |
| `PF-J1M-0820` | `public.FUNC_FB_lots` | Fonction SQL | Spécifique Jambe 1 (Apps démo) | `base-de-donnees/objets/20-famille.sql` | (profil text, jour date) |
| `PF-J1M-0821` | `public.FUNC_FB_objectif_abandonne` | Fonction SQL | Spécifique Jambe 1 (Apps démo) | `base-de-donnees/objets/20-famille.sql` | (statut text) |
| `PF-J1M-0822` | `public.FUNC_FB_objectif_atteint` | Fonction SQL | Spécifique Jambe 1 (Apps démo) | `base-de-donnees/objets/20-famille.sql` | (statut text) |
| `PF-J1M-0823` | `public.FUNC_FB_objectifs` | Fonction SQL | Spécifique Jambe 1 (Apps démo) | `base-de-donnees/objets/20-famille.sql` | (profil text, jour date) |
| `PF-J1M-0824` | `public.FUNC_FB_option_en_lice` | Fonction SQL | Spécifique Jambe 1 (Apps démo) | `base-de-donnees/objets/20-famille.sql` | (statut text) |
| `PF-J1M-0825` | `public.FUNC_FB_option_retenue` | Fonction SQL | Spécifique Jambe 1 (Apps démo) | `base-de-donnees/objets/20-famille.sql` | (statut text) |
| `PF-J1M-0826` | `public.FUNC_FB_options` | Fonction SQL | Spécifique Jambe 1 (Apps démo) | `base-de-donnees/objets/20-famille.sql` | (profil text, jour date) |
| `PF-J1M-0827` | `public.FUNC_FB_patrimoine` | Fonction SQL | Spécifique Jambe 1 (Apps démo) | `base-de-donnees/objets/20-famille.sql` | (profil text, jour date) |
| `PF-J1M-0828` | `public.FUNC_FB_periodes` | Fonction SQL | Spécifique Jambe 1 (Apps démo) | `base-de-donnees/objets/20-famille.sql` | (profil text, jour date) |
| `PF-J1M-0829` | `public.FUNC_FB_plafonds` | Fonction SQL | Spécifique Jambe 1 (Apps démo) | `base-de-donnees/objets/20-famille.sql` | (profil text, jour date) |
| `PF-J1M-0830` | `public.FUNC_FB_projet_libere` | Fonction SQL | Spécifique Jambe 1 (Apps démo) | `base-de-donnees/objets/20-famille.sql` | (statut text) |
| `PF-J1M-0831` | `public.FUNC_FB_projets` | Fonction SQL | Spécifique Jambe 1 (Apps démo) | `base-de-donnees/objets/20-famille.sql` | (profil text, jour date) |
| `PF-J1M-0832` | `public.FUNC_FB_regroupements` | Fonction SQL | Spécifique Jambe 1 (Apps démo) | `base-de-donnees/objets/20-famille.sql` | (profil text, jour date) |
| `PF-J1M-0833` | `public.FUNC_FB_regulier` | Fonction SQL | Spécifique Jambe 1 (Apps démo) | `base-de-donnees/objets/20-famille.sql` | (profil text, jour date) |
| `PF-J1M-0834` | `public.FUNC_FB_repartition` | Fonction SQL | Spécifique Jambe 1 (Apps démo) | `base-de-donnees/objets/20-famille.sql` | (profil text, jour date) |
| `PF-J1M-0835` | `public.FUNC_FB_role_contribue` | Fonction SQL | Spécifique Jambe 1 (Apps démo) | `base-de-donnees/objets/20-famille.sql` | (role text) |
| `PF-J1M-0836` | `public.FUNC_FB_role_parent` | Fonction SQL | Spécifique Jambe 1 (Apps démo) | `base-de-donnees/objets/20-famille.sql` | (role text) |
| `PF-J1M-0837` | `public.FUNC_FB_sujet_ouvert` | Fonction SQL | Spécifique Jambe 1 (Apps démo) | `base-de-donnees/objets/20-famille.sql` | (statut text) |
| `PF-J1M-0838` | `public.FUNC_FB_sujets` | Fonction SQL | Spécifique Jambe 1 (Apps démo) | `base-de-donnees/objets/20-famille.sql` | (profil text, jour date) |
| `PF-J1M-0839` | `public.FUNC_FB_synthese` | Fonction SQL | Spécifique Jambe 1 (Apps démo) | `base-de-donnees/objets/20-famille.sql` | (profil text, jour date) |
| `PF-J1M-0840` | `public.FUNC_FB_taches` | Fonction SQL | Spécifique Jambe 1 (Apps démo) | `base-de-donnees/objets/20-famille.sql` | (profil text, jour date) |
| `PF-J1M-0841` | `public.FUNC_FB_visees` | Fonction SQL | Spécifique Jambe 1 (Apps démo) | `base-de-donnees/objets/20-famille.sql` | (profil text, jour date) |
| `PF-J1M-0842` | `public.FUNC_FB_votants` | Fonction SQL | Spécifique Jambe 1 (Apps démo) | `base-de-donnees/objets/20-famille.sql` | (profil text) |
| `PF-J1M-0843` | `public.FUNC_FN_abandon` | Fonction SQL | Socle Jambe 1 (greffé sur J2) | `base-de-donnees/objets/10-financement-fn.sql` | (profil text, jour date) |
| `PF-J1M-0844` | `public.FUNC_FN_demande_ouverte` | Fonction SQL | Socle Jambe 1 (greffé sur J2) | `base-de-donnees/objets/00-filtres.sql` | (statut text) |
| `PF-J1M-0845` | `public.FUNC_FN_depassement_accorde` | Fonction SQL | Socle Jambe 1 (greffé sur J2) | `base-de-donnees/objets/00-filtres.sql` | (statut text) |
| `PF-J1M-0846` | `public.FUNC_FN_depassement_en_attente` | Fonction SQL | Socle Jambe 1 (greffé sur J2) | `base-de-donnees/objets/00-filtres.sql` | (statut text) |
| `PF-J1M-0847` | `public.FUNC_FN_depassement_engage` | Fonction SQL | Socle Jambe 1 (greffé sur J2) | `base-de-donnees/objets/00-filtres.sql` | (statut text) |
| `PF-J1M-0848` | `public.FUNC_FN_depassement_facture` | Fonction SQL | Socle Jambe 1 (greffé sur J2) | `base-de-donnees/objets/00-filtres.sql` | (statut text) |
| `PF-J1M-0849` | `public.FUNC_FN_envelope_rules` | Fonction SQL | Socle Jambe 1 (greffé sur J2) | `base-de-donnees/moteur/m_noyau.sql` | (id text) |
| `PF-J1M-0850` | `public.FUNC_FN_enveloppe_active` | Fonction SQL | Socle Jambe 1 (greffé sur J2) | `base-de-donnees/objets/00-filtres.sql` | (statut text) |
| `PF-J1M-0851` | `public.FUNC_FN_enveloppe_arretee` | Fonction SQL | Socle Jambe 1 (greffé sur J2) | `base-de-donnees/objets/00-filtres.sql` | (statut text) |
| `PF-J1M-0852` | `public.FUNC_FN_enveloppe_en_regime` | Fonction SQL | Socle Jambe 1 (greffé sur J2) | `base-de-donnees/objets/00-filtres.sql` | (montant bigint, attribution date) |
| `PF-J1M-0853` | `public.FUNC_FN_enveloppes` | Fonction SQL | Socle Jambe 1 (greffé sur J2) | `base-de-donnees/objets/10-financement-fn.sql` | (profil text, jour date, partagees boolean) |
| `PF-J1M-0854` | `public.FUNC_FN_reglements` | Fonction SQL | Socle Jambe 1 (greffé sur J2) | `base-de-donnees/objets/10-financement-fn.sql` | (profil text, jour date) |
| `PF-J1M-0855` | `public.FUNC_FN_soldes_sous_elements` | Fonction SQL | Socle Jambe 1 (greffé sur J2) | `base-de-donnees/objets/10-financement-fn.sql` | (profil text, jour date, partagees boolean) |
| `PF-J1M-0856` | `public.FUNC_FN_source_financement` | Fonction SQL | Socle Jambe 1 (greffé sur J2) | `base-de-donnees/objets/00-regles.sql` | (source text, prevue text, source_enveloppe text) |
| `PF-J1M-0857` | `public.FUNC_FN_source_multiple` | Fonction SQL | Socle Jambe 1 (greffé sur J2) | `base-de-donnees/objets/00-filtres.sql` | (source text) |
| `PF-J1M-0858` | `public.FUNC_FN_sources` | Fonction SQL | Socle Jambe 1 (greffé sur J2) | `base-de-donnees/objets/10-financement-fn.sql` | (profil text, jour date, partagees boolean) |
| `PF-J1M-0859` | `public.FUNC_FN_trig_miroir_abandons` | Fonction SQL | Socle Jambe 1 (greffé sur J2) | `base-de-donnees/moteur/m_noyau.sql` | (—) |
| `PF-J1M-0860` | `public.FUNC_FN_trig_miroir_demandes` | Fonction SQL | Socle Jambe 1 (greffé sur J2) | `base-de-donnees/moteur/m_noyau.sql` | (—) |
| `PF-J1M-0861` | `public.FUNC_FN_trig_miroir_depassements` | Fonction SQL | Socle Jambe 1 (greffé sur J2) | `base-de-donnees/moteur/m_noyau.sql` | (—) |
| `PF-J1M-0862` | `public.FUNC_FN_trig_miroir_enveloppes` | Fonction SQL | Socle Jambe 1 (greffé sur J2) | `base-de-donnees/moteur/m_noyau.sql` | (—) |
| `PF-J1M-0863` | `public.FUNC_FN_trig_miroir_regles` | Fonction SQL | Socle Jambe 1 (greffé sur J2) | `base-de-donnees/moteur/m_noyau.sql` | (—) |
| `PF-J1M-0864` | `public.FUNC_FN_trig_miroir_retours` | Fonction SQL | Socle Jambe 1 (greffé sur J2) | `base-de-donnees/moteur/m_noyau.sql` | (—) |
| `PF-J1M-0865` | `public.FUNC_FN_trig_miroir_sources` | Fonction SQL | Socle Jambe 1 (greffé sur J2) | `base-de-donnees/moteur/m_noyau.sql` | (—) |
| `PF-J1M-0866` | `public.FUNC_FN_trig_miroir_truncate` | Fonction SQL | Socle Jambe 1 (greffé sur J2) | `base-de-donnees/moteur/m_noyau.sql` | (—) |
| `PF-J1M-0867` | `public.FUNC_FN_trig_recompile_moteur` | Fonction SQL | Socle Jambe 1 (greffé sur J2) | `base-de-donnees/moteur/m_noyau.sql` | (—) |
| `PF-J1M-0868` | `public.FUNC_FN_ventilations` | Fonction SQL | Socle Jambe 1 (greffé sur J2) | `base-de-donnees/objets/10-financement-fn.sql` | (profil text, jour date, partagees boolean) |
| `PF-J1M-0869` | `public.FUNC_MB_budget_de_projet` | Fonction SQL | Socle Jambe 1 (greffé sur J2) | `base-de-donnees/objets/00-filtres.sql` | (role text) |
| `PF-J1M-0870` | `public.FUNC_MB_budgets` | Fonction SQL | Socle Jambe 1 (greffé sur J2) | `base-de-donnees/objets/01-relations.sql` | (profil text) |
| `PF-J1M-0871` | `public.FUNC_MB_budgets_cycle` | Fonction SQL | Socle Jambe 1 (greffé sur J2) | `base-de-donnees/objets/11-budget.sql` | (profil text, vie text, inclure_vie boolean, en_regime_seulement boolean) |
| `PF-J1M-0872` | `public.FUNC_MB_charges_indispensables` | Fonction SQL | Socle Jambe 1 (greffé sur J2) | `base-de-donnees/objets/11-budget.sql` | (—) |
| `PF-J1M-0873` | `public.FUNC_MB_echeance_depassee` | Fonction SQL | Socle Jambe 1 (greffé sur J2) | `base-de-donnees/objets/00-filtres.sql` | (echeance date, jour date) |
| `PF-J1M-0874` | `public.FUNC_MB_echeances` | Fonction SQL | Socle Jambe 1 (greffé sur J2) | `base-de-donnees/objets/06-echeances.sql` | (profil text, debut date, jusqua date, aujourdhui date) |
| `PF-J1M-0875` | `public.FUNC_MB_echeances_attendues` | Fonction SQL | Socle Jambe 1 (greffé sur J2) | `base-de-donnees/objets/06-echeances.sql` | (profil text, jour date) |
| `PF-J1M-0876` | `public.FUNC_MB_fenetre_debut` | Fonction SQL | Socle Jambe 1 (greffé sur J2) | `base-de-donnees/objets/06-echeances.sql` | (jour date) |
| `PF-J1M-0877` | `public.FUNC_MB_fenetre_fin` | Fonction SQL | Socle Jambe 1 (greffé sur J2) | `base-de-donnees/objets/06-echeances.sql` | (jour date) |
| `PF-J1M-0878` | `public.FUNC_MB_impact` | Fonction SQL | Socle Jambe 1 (greffé sur J2) | `base-de-donnees/objets/17-perspectives.sql` | (profil text, jour date) |
| `PF-J1M-0879` | `public.FUNC_MB_impact_consolidation` | Fonction SQL | Socle Jambe 1 (greffé sur J2) | `base-de-donnees/objets/17-perspectives.sql` | (profil text, jour date) |
| `PF-J1M-0880` | `public.FUNC_MB_libelles_standards` | Fonction SQL | Socle Jambe 1 (greffé sur J2) | `base-de-donnees/objets/11-budget.sql` | (—) |
| `PF-J1M-0881` | `public.FUNC_MB_lignes_prevues_cadre` | Fonction SQL | Socle Jambe 1 (greffé sur J2) | `base-de-donnees/objets/11-budget.sql` | (profil text, vie text, lien text, debut date, fin date, jour date, portee text) |
| `PF-J1M-0882` | `public.FUNC_MB_lignes_reglees` | Fonction SQL | Socle Jambe 1 (greffé sur J2) | `base-de-donnees/objets/11-budget.sql` | (profil text, vie text, debut date, fin date) |
| `PF-J1M-0883` | `public.FUNC_MB_moyenne_mensuelle` | Fonction SQL | Socle Jambe 1 (greffé sur J2) | `base-de-donnees/objets/00-regles.sql` | (montant bigint, cadence text) |
| `PF-J1M-0884` | `public.FUNC_MB_nature_charge` | Fonction SQL | Socle Jambe 1 (greffé sur J2) | `base-de-donnees/objets/11-budget.sql` | (sens text, ref text, est_projet boolean, marquer_projet boolean, indispensables jsonb) |
| `PF-J1M-0885` | `public.FUNC_MB_occurrences` | Fonction SQL | Socle Jambe 1 (greffé sur J2) | `base-de-donnees/objets/06-echeances.sql` | (premiere date, cadence text, fin date, debut date, jusqua date) |
| `PF-J1M-0886` | `public.FUNC_MB_partage_annees` | Fonction SQL | Socle Jambe 1 (greffé sur J2) | `base-de-donnees/objets/19-budget-partage.sql` | (profil text, jour date) |
| `PF-J1M-0887` | `public.FUNC_MB_partage_cadre` | Fonction SQL | Socle Jambe 1 (greffé sur J2) | `base-de-donnees/objets/19-budget-partage.sql` | (profil text, jour date) |
| `PF-J1M-0888` | `public.FUNC_MB_partage_cycles` | Fonction SQL | Socle Jambe 1 (greffé sur J2) | `base-de-donnees/objets/19-budget-partage.sql` | (profil text, jour date) |
| `PF-J1M-0889` | `public.FUNC_MB_partage_echeances` | Fonction SQL | Socle Jambe 1 (greffé sur J2) | `base-de-donnees/objets/19-budget-partage.sql` | (profil text, jour date) |
| `PF-J1M-0890` | `public.FUNC_MB_partage_equilibre` | Fonction SQL | Socle Jambe 1 (greffé sur J2) | `base-de-donnees/objets/19-budget-partage.sql` | (profil text, jour date) |
| `PF-J1M-0891` | `public.FUNC_MB_partage_flux` | Fonction SQL | Socle Jambe 1 (greffé sur J2) | `base-de-donnees/objets/19-budget-partage.sql` | (profil text, jour date) |
| `PF-J1M-0892` | `public.FUNC_MB_partage_membres` | Fonction SQL | Socle Jambe 1 (greffé sur J2) | `base-de-donnees/objets/19-budget-partage.sql` | (profil text, jour date) |
| `PF-J1M-0893` | `public.FUNC_MB_partage_parts_dues` | Fonction SQL | Socle Jambe 1 (greffé sur J2) | `base-de-donnees/objets/19-budget-partage.sql` | (profil text, jour date) |
| `PF-J1M-0894` | `public.FUNC_MB_partage_postes` | Fonction SQL | Socle Jambe 1 (greffé sur J2) | `base-de-donnees/objets/19-budget-partage.sql` | (profil text, jour date) |
| `PF-J1M-0895` | `public.FUNC_MB_partage_quotas` | Fonction SQL | Socle Jambe 1 (greffé sur J2) | `base-de-donnees/objets/19-budget-partage.sql` | (profil text) |
| `PF-J1M-0896` | `public.FUNC_MB_partage_sens` | Fonction SQL | Socle Jambe 1 (greffé sur J2) | `base-de-donnees/objets/19-budget-partage.sql` | (direction text) |
| `PF-J1M-0897` | `public.FUNC_MB_participant_actif` | Fonction SQL | Socle Jambe 1 (greffé sur J2) | `base-de-donnees/objets/19-budget-partage.sql` | (statut text) |
| `PF-J1M-0898` | `public.FUNC_MB_participant_invite` | Fonction SQL | Socle Jambe 1 (greffé sur J2) | `base-de-donnees/objets/19-budget-partage.sql` | (statut text) |
| `PF-J1M-0899` | `public.FUNC_MB_parts` | Fonction SQL | Socle Jambe 1 (greffé sur J2) | `base-de-donnees/objets/02-lectures.sql` | (profil text, jour date) |
| `PF-J1M-0900` | `public.FUNC_MB_perspectives` | Fonction SQL | Socle Jambe 1 (greffé sur J2) | `base-de-donnees/objets/17-perspectives.sql` | (profil text, jour date) |
| `PF-J1M-0901` | `public.FUNC_MB_plafond_actif` | Fonction SQL | Socle Jambe 1 (greffé sur J2) | `base-de-donnees/objets/00-filtres.sql` | (etat text) |
| `PF-J1M-0902` | `public.FUNC_MB_plafonds` | Fonction SQL | Socle Jambe 1 (greffé sur J2) | `base-de-donnees/objets/01-relations.sql` | (profil text) |
| `PF-J1M-0903` | `public.FUNC_MB_poste_standard` | Fonction SQL | Socle Jambe 1 (greffé sur J2) | `base-de-donnees/objets/11-budget.sql` | (cle text, libelles jsonb) |
| `PF-J1M-0904` | `public.FUNC_MB_postes` | Fonction SQL | Socle Jambe 1 (greffé sur J2) | `base-de-donnees/objets/16-postes.sql` | (profil text, jour date) |
| `PF-J1M-0905` | `public.FUNC_MB_postes_profil` | Fonction SQL | Socle Jambe 1 (greffé sur J2) | `base-de-donnees/objets/11-budget.sql` | (profil text, sens text) |
| `PF-J1M-0906` | `public.FUNC_MB_postes_totaux` | Fonction SQL | Socle Jambe 1 (greffé sur J2) | `base-de-donnees/objets/16-postes.sql` | (profil text, jour date) |
| `PF-J1M-0907` | `public.FUNC_MB_progression_excedent` | Fonction SQL | Socle Jambe 1 (greffé sur J2) | `base-de-donnees/objets/11-budget.sql` | (profil text, jour date) |
| `PF-J1M-0908` | `public.FUNC_MB_recurrence_active` | Fonction SQL | Socle Jambe 1 (greffé sur J2) | `base-de-donnees/objets/00-filtres.sql` | (annulee date, fin date, jour date) |
| `PF-J1M-0909` | `public.FUNC_MB_recurrence_annulee` | Fonction SQL | Socle Jambe 1 (greffé sur J2) | `base-de-donnees/objets/00-filtres.sql` | (annulee date) |
| `PF-J1M-0910` | `public.FUNC_MB_recurrences` | Fonction SQL | Socle Jambe 1 (greffé sur J2) | `base-de-donnees/objets/02-lectures.sql` | (profil text, jour date) |
| `PF-J1M-0911` | `public.FUNC_MB_ref_poste` | Fonction SQL | Socle Jambe 1 (greffé sur J2) | `base-de-donnees/objets/00-regles.sql` | (poste text, standard text) |
| `PF-J1M-0912` | `public.FUNC_MB_sommes_periodes` | Fonction SQL | Socle Jambe 1 (greffé sur J2) | `base-de-donnees/objets/11-budget.sql` | (profil text, jour date) |
| `PF-J1M-0913` | `public.FUNC_MB_statut_echeance` | Fonction SQL | Socle Jambe 1 (greffé sur J2) | `base-de-donnees/objets/11-budget.sql` | (regle boolean, date_prevue date, jour date, dans_periode_close boolean) |
| `PF-J1M-0914` | `public.FUNC_MP_cout_projet` | Fonction SQL | Socle Jambe 1 (greffé sur J2) | `base-de-donnees/objets/00-regles.sql` | (sens text, reel bigint) |
| `PF-J1M-0915` | `public.FUNC_MP_demandes` | Fonction SQL | Socle Jambe 1 (greffé sur J2) | `base-de-donnees/objets/02-lectures.sql` | (profil text, jour date) |
| `PF-J1M-0916` | `public.FUNC_MP_depassements` | Fonction SQL | Socle Jambe 1 (greffé sur J2) | `base-de-donnees/objets/02-lectures.sql` | (profil text, jour date) |
| `PF-J1M-0917` | `public.FUNC_MP_dossiers` | Fonction SQL | Socle Jambe 1 (greffé sur J2) | `base-de-donnees/objets/04-application-projets.sql` | (profil text, jour date) |
| `PF-J1M-0918` | `public.FUNC_MP_imputations` | Fonction SQL | Socle Jambe 1 (greffé sur J2) | `base-de-donnees/objets/01-relations.sql` | (profil text) |
| `PF-J1M-0919` | `public.FUNC_MP_livrables` | Fonction SQL | Socle Jambe 1 (greffé sur J2) | `base-de-donnees/objets/04-application-projets.sql` | (profil text, jour date) |
| `PF-J1M-0920` | `public.FUNC_MP_mouvement_valide` | Fonction SQL | Socle Jambe 1 (greffé sur J2) | `base-de-donnees/objets/00-filtres.sql` | (statut text, role text, sens text, comptable date, realisee date, enveloppe bigint, …) |
| `PF-J1M-0921` | `public.FUNC_MP_projets` | Fonction SQL | Socle Jambe 1 (greffé sur J2) | `base-de-donnees/objets/02-lectures.sql` | (profil text, jour date) |
| `PF-J1M-0922` | `public.FUNC_MP_qualite` | Fonction SQL | Socle Jambe 1 (greffé sur J2) | `base-de-donnees/objets/04-application-projets.sql` | (profil text, jour date) |
| `PF-J1M-0923` | `public.FUNC_MP_reglements_cycles` | Fonction SQL | Socle Jambe 1 (greffé sur J2) | `base-de-donnees/objets/18-reglements-cycles.sql` | (profil text, jour date) |
| `PF-J1M-0924` | `public.FUNC_MP_reglements_projets` | Fonction SQL | Socle Jambe 1 (greffé sur J2) | `base-de-donnees/objets/02-lectures.sql` | (profil text, jour date) |
| `PF-J1M-0925` | `public.FUNC_MP_source_financement` | Fonction SQL | Socle Jambe 1 (greffé sur J2) | `base-de-donnees/objets/00-regles.sql` | (source text, prevue text, source_budget text) |
| `PF-J1M-0926` | `public.FUNC_MP_tache_terminee` | Fonction SQL | Socle Jambe 1 (greffé sur J2) | `base-de-donnees/objets/00-filtres.sql` | (statut text) |
| `PF-J1M-0927` | `public.FUNC_MP_taches` | Fonction SQL | Socle Jambe 1 (greffé sur J2) | `base-de-donnees/objets/02-lectures.sql` | (profil text, jour date) |
| `PF-J1M-0928` | `public.FUNC_MP_vie_financement` | Fonction SQL | Spécifique Jambe 1 (Apps démo) | `base-de-donnees/objets/15-projets-finances.sql` | (profil text, jour date) |
| `PF-J1M-0929` | `public.FUNC_MP_vie_synthese` | Fonction SQL | Spécifique Jambe 1 (Apps démo) | `base-de-donnees/objets/15-projets-finances.sql` | (profil text, jour date) |
| `PF-J1M-0930` | `public.FUNC_MQ_calendrier` | Fonction SQL | Socle Jambe 1 (greffé sur J2) | `base-de-donnees/objets/02-lectures.sql` | (profil text, jour date) |
| `PF-J1M-0931` | `public.FUNC_MQ_date_imputation` | Fonction SQL | Socle Jambe 1 (greffé sur J2) | `base-de-donnees/objets/00-regles.sql` | (comptable date, realisee date) |
| `PF-J1M-0932` | `public.FUNC_MQ_ecart` | Fonction SQL | Socle Jambe 1 (greffé sur J2) | `base-de-donnees/objets/00-regles.sql` | (statut text, reel bigint, prevu bigint) |
| `PF-J1M-0933` | `public.FUNC_MQ_flux_jour` | Fonction SQL | Socle Jambe 1 (greffé sur J2) | `base-de-donnees/objets/01-relations.sql` | (profil text) |
| `PF-J1M-0934` | `public.FUNC_MQ_montant_affiche` | Fonction SQL | Socle Jambe 1 (greffé sur J2) | `base-de-donnees/objets/00-regles.sql` | (statut text, reel bigint, prevu bigint) |
| `PF-J1M-0935` | `public.FUNC_MQ_mouvement_annule` | Fonction SQL | Socle Jambe 1 (greffé sur J2) | `base-de-donnees/objets/00-filtres.sql` | (statut text) |
| `PF-J1M-0936` | `public.FUNC_MQ_mouvement_compte` | Fonction SQL | Socle Jambe 1 (greffé sur J2) | `base-de-donnees/objets/00-filtres.sql` | (statut text) |
| `PF-J1M-0937` | `public.FUNC_MQ_mouvement_regle` | Fonction SQL | Socle Jambe 1 (greffé sur J2) | `base-de-donnees/objets/00-filtres.sql` | (statut text) |
| `PF-J1M-0938` | `public.FUNC_MQ_mouvements` | Fonction SQL | Socle Jambe 1 (greffé sur J2) | `base-de-donnees/objets/02-lectures.sql` | (profil text, jour date) |
| `PF-J1M-0939` | `public.FUNC_MQ_nature_depense` | Fonction SQL | Socle Jambe 1 (greffé sur J2) | `base-de-donnees/objets/19-budget-partage.sql` | (nature text) |
| `PF-J1M-0940` | `public.FUNC_MQ_nature_remboursement` | Fonction SQL | Socle Jambe 1 (greffé sur J2) | `base-de-donnees/objets/19-budget-partage.sql` | (nature text) |
| `PF-J1M-0941` | `public.FUNC_MQ_nature_revenu` | Fonction SQL | Socle Jambe 1 (greffé sur J2) | `base-de-donnees/objets/19-budget-partage.sql` | (nature text) |
| `PF-J1M-0942` | `public.FUNC_MQ_nature_versement` | Fonction SQL | Socle Jambe 1 (greffé sur J2) | `base-de-donnees/objets/19-budget-partage.sql` | (nature text) |
| `PF-J1M-0943` | `public.FUNC_MQ_paiement_cagnotte` | Fonction SQL | Socle Jambe 1 (greffé sur J2) | `base-de-donnees/objets/19-budget-partage.sql` | (source text) |
| `PF-J1M-0944` | `public.FUNC_MQ_paiement_cycle` | Fonction SQL | Socle Jambe 1 (greffé sur J2) | `base-de-donnees/objets/19-budget-partage.sql` | (source text) |
| `PF-J1M-0945` | `public.FUNC_MQ_paiement_patrimoine` | Fonction SQL | Socle Jambe 1 (greffé sur J2) | `base-de-donnees/objets/19-budget-partage.sql` | (source text) |
| `PF-J1M-0946` | `public.FUNC_MQ_tresorerie` | Fonction SQL | Socle Jambe 1 (greffé sur J2) | `base-de-donnees/objets/00-regles.sql` | (statut text, sens text, reel bigint) |
| `PF-J1M-0947` | `public.FUNC_PT_actifs` | Fonction SQL | Socle Jambe 1 (greffé sur J2) | `base-de-donnees/objets/02-lectures.sql` | (profil text, jour date) |
| `PF-J1M-0948` | `public.FUNC_PT_capitalisations` | Fonction SQL | Socle Jambe 1 (greffé sur J2) | `base-de-donnees/objets/02-lectures.sql` | (profil text, jour date) |
| `PF-J1M-0949` | `public.FUNC_PT_corrections` | Fonction SQL | Socle Jambe 1 (greffé sur J2) | `base-de-donnees/moteur/m_noyau.sql` | (id text) |
| `PF-J1M-0950` | `public.FUNC_PT_detail` | Fonction SQL | Socle Jambe 1 (greffé sur J2) | `base-de-donnees/objets/02-lectures.sql` | (profil text, jour date) |
| `PF-J1M-0951` | `public.FUNC_PT_objectif_partage_actif` | Fonction SQL | Socle Jambe 1 (greffé sur J2) | `base-de-donnees/objets/19-budget-partage.sql` | (statut text) |
| `PF-J1M-0952` | `public.FUNC_PT_objectif_visible` | Fonction SQL | Socle Jambe 1 (greffé sur J2) | `base-de-donnees/objets/00-filtres.sql` | (retire boolean) |
| `PF-J1M-0953` | `public.FUNC_PT_objectifs` | Fonction SQL | Socle Jambe 1 (greffé sur J2) | `base-de-donnees/objets/02-lectures.sql` | (profil text, jour date) |
| `PF-J1M-0954` | `public.FUNC_PT_origine_depart` | Fonction SQL | Socle Jambe 1 (greffé sur J2) | `base-de-donnees/objets/19-budget-partage.sql` | (origine text) |
| `PF-J1M-0955` | `public.FUNC_PT_partage_detail` | Fonction SQL | Socle Jambe 1 (greffé sur J2) | `base-de-donnees/objets/19-budget-partage.sql` | (profil text, jour date) |
| `PF-J1M-0956` | `public.FUNC_PT_partage_epargne` | Fonction SQL | Socle Jambe 1 (greffé sur J2) | `base-de-donnees/objets/19-budget-partage.sql` | (profil text, jour date) |
| `PF-J1M-0957` | `public.FUNC_PT_partage_objectifs` | Fonction SQL | Socle Jambe 1 (greffé sur J2) | `base-de-donnees/objets/19-budget-partage.sql` | (profil text, jour date) |
| `PF-J1M-0958` | `public.FUNC_PT_patrimoine` | Fonction SQL | Socle Jambe 1 (greffé sur J2) | `base-de-donnees/objets/02-lectures.sql` | (profil text, jour date) |
| `PF-J1M-0959` | `public.FUNC_SY_revoked_sessions` | Fonction SQL | Socle Jambe 1 (greffé sur J2) | `base-de-donnees/moteur/m_noyau.sql` | (id text) |

| `PF-J1M-F001` | `public.FUNC_FN_trig_sync_formulas` | Fonction SQL (trigger sync Option 3A) | Spécifique Jambe 1 (`public` → `Financement` `:3440`) | `base-de-donnees/installation/financement.mjs` | Synchronisation boîte d’entrée Financement Option 3A (`"public"` → `"Financement"`). |
| `PF-J1M-F002` | `public.FUNC_FN_trig_sync_items_del` | Fonction SQL (trigger sync Option 3A) | Spécifique Jambe 1 (`public` → `Financement` `:3440`) | `base-de-donnees/installation/financement.mjs` | Synchronisation boîte d’entrée Financement Option 3A (`"public"` → `"Financement"`). |
| `PF-J1M-F003` | `public.FUNC_FN_trig_sync_items_ins` | Fonction SQL (trigger sync Option 3A) | Spécifique Jambe 1 (`public` → `Financement` `:3440`) | `base-de-donnees/installation/financement.mjs` | Synchronisation boîte d’entrée Financement Option 3A (`"public"` → `"Financement"`). |
| `PF-J1M-F004` | `public.FUNC_FN_trig_sync_items_trunc` | Fonction SQL (trigger sync Option 3A) | Spécifique Jambe 1 (`public` → `Financement` `:3440`) | `base-de-donnees/installation/financement.mjs` | Synchronisation boîte d’entrée Financement Option 3A (`"public"` → `"Financement"`). |
| `PF-J1M-F005` | `public.FUNC_FN_trig_sync_items_upd` | Fonction SQL (trigger sync Option 3A) | Spécifique Jambe 1 (`public` → `Financement` `:3440`) | `base-de-donnees/installation/financement.mjs` | Synchronisation boîte d’entrée Financement Option 3A (`"public"` → `"Financement"`). |
| `PF-J1M-F006` | `public.FUNC_FN_trig_sync_links_del` | Fonction SQL (trigger sync Option 3A) | Spécifique Jambe 1 (`public` → `Financement` `:3440`) | `base-de-donnees/installation/financement.mjs` | Synchronisation boîte d’entrée Financement Option 3A (`"public"` → `"Financement"`). |
| `PF-J1M-F007` | `public.FUNC_FN_trig_sync_links_ins` | Fonction SQL (trigger sync Option 3A) | Spécifique Jambe 1 (`public` → `Financement` `:3440`) | `base-de-donnees/installation/financement.mjs` | Synchronisation boîte d’entrée Financement Option 3A (`"public"` → `"Financement"`). |
| `PF-J1M-F008` | `public.FUNC_FN_trig_sync_links_trunc` | Fonction SQL (trigger sync Option 3A) | Spécifique Jambe 1 (`public` → `Financement` `:3440`) | `base-de-donnees/installation/financement.mjs` | Synchronisation boîte d’entrée Financement Option 3A (`"public"` → `"Financement"`). |
| `PF-J1M-F009` | `public.FUNC_FN_trig_sync_links_upd` | Fonction SQL (trigger sync Option 3A) | Spécifique Jambe 1 (`public` → `Financement` `:3440`) | `base-de-donnees/installation/financement.mjs` | Synchronisation boîte d’entrée Financement Option 3A (`"public"` → `"Financement"`). |
| `PF-J1M-F010` | `public.FUNC_FN_trig_sync_mb_recurrences` | Fonction SQL (trigger sync Option 3A) | Spécifique Jambe 1 (`public` → `Financement` `:3440`) | `base-de-donnees/installation/financement.mjs` | Synchronisation boîte d’entrée Financement Option 3A (`"public"` → `"Financement"`). |
| `PF-J1M-F011` | `public.FUNC_FN_trig_sync_movements_del` | Fonction SQL (trigger sync Option 3A) | Spécifique Jambe 1 (`public` → `Financement` `:3440`) | `base-de-donnees/installation/financement.mjs` | Synchronisation boîte d’entrée Financement Option 3A (`"public"` → `"Financement"`). |
| `PF-J1M-F012` | `public.FUNC_FN_trig_sync_movements_ins` | Fonction SQL (trigger sync Option 3A) | Spécifique Jambe 1 (`public` → `Financement` `:3440`) | `base-de-donnees/installation/financement.mjs` | Synchronisation boîte d’entrée Financement Option 3A (`"public"` → `"Financement"`). |
| `PF-J1M-F013` | `public.FUNC_FN_trig_sync_movements_trunc` | Fonction SQL (trigger sync Option 3A) | Spécifique Jambe 1 (`public` → `Financement` `:3440`) | `base-de-donnees/installation/financement.mjs` | Synchronisation boîte d’entrée Financement Option 3A (`"public"` → `"Financement"`). |
| `PF-J1M-F014` | `public.FUNC_FN_trig_sync_movements_upd` | Fonction SQL (trigger sync Option 3A) | Spécifique Jambe 1 (`public` → `Financement` `:3440`) | `base-de-donnees/installation/financement.mjs` | Synchronisation boîte d’entrée Financement Option 3A (`"public"` → `"Financement"`). |
| `PF-J1M-F015` | `public.FUNC_FN_trig_sync_mq_operations` | Fonction SQL (trigger sync Option 3A) | Spécifique Jambe 1 (`public` → `Financement` `:3440`) | `base-de-donnees/installation/financement.mjs` | Synchronisation boîte d’entrée Financement Option 3A (`"public"` → `"Financement"`). |
| `PF-J1M-F016` | `public.FUNC_FN_trig_sync_series_del` | Fonction SQL (trigger sync Option 3A) | Spécifique Jambe 1 (`public` → `Financement` `:3440`) | `base-de-donnees/installation/financement.mjs` | Synchronisation boîte d’entrée Financement Option 3A (`"public"` → `"Financement"`). |
| `PF-J1M-F017` | `public.FUNC_FN_trig_sync_series_ins` | Fonction SQL (trigger sync Option 3A) | Spécifique Jambe 1 (`public` → `Financement` `:3440`) | `base-de-donnees/installation/financement.mjs` | Synchronisation boîte d’entrée Financement Option 3A (`"public"` → `"Financement"`). |
| `PF-J1M-F018` | `public.FUNC_FN_trig_sync_series_trunc` | Fonction SQL (trigger sync Option 3A) | Spécifique Jambe 1 (`public` → `Financement` `:3440`) | `base-de-donnees/installation/financement.mjs` | Synchronisation boîte d’entrée Financement Option 3A (`"public"` → `"Financement"`). |
| `PF-J1M-F019` | `public.FUNC_FN_trig_sync_series_upd` | Fonction SQL (trigger sync Option 3A) | Spécifique Jambe 1 (`public` → `Financement` `:3440`) | `base-de-donnees/installation/financement.mjs` | Synchronisation boîte d’entrée Financement Option 3A (`"public"` → `"Financement"`). |
| `PF-J1M-F020` | `public.FUNC_FN_trig_sync_settings` | Fonction SQL (trigger sync Option 3A) | Spécifique Jambe 1 (`public` → `Financement` `:3440`) | `base-de-donnees/installation/financement.mjs` | Synchronisation boîte d’entrée Financement Option 3A (`"public"` → `"Financement"`). |

### 3.15 SQL · Procédures Noyau Moteur (`M_PROC_*`) (20)

| Clé Pivot | Nom de l’objet / fonction | Nature | Portée & Réutilisation | Fichier code / SQL | Signature / Rôle |
| :--- | :--- | :--- | :--- | :--- | :--- |
| `PF-J1M-0960` | `public.M_PROC_activer_interface` | Procédure SQL | Noyau M_ (dupliqué sur J2) | `base-de-donnees/moteur/m_noyau.sql` | (IN p_id integer) |
| `PF-J1M-0961` | `public.M_PROC_archiver_journal` | Procédure SQL | Noyau M_ (dupliqué sur J2) | `base-de-donnees/moteur/m_noyau.sql` | (IN retention_jours integer, IN dry_run boolean, INOUT supprimees bigint) |
| `PF-J1M-0962` | `public.M_PROC_attacher_triggers_transitions` | Procédure SQL | Noyau M_ (dupliqué sur J2) | `base-de-donnees/moteur/m_noyau.sql` | (IN p_table text) |
| `PF-J1M-0963` | `public.M_PROC_attacher_triggers_versions` | Procédure SQL | Noyau M_ (dupliqué sur J2) | `base-de-donnees/moteur/m_noyau.sql` | (—) |
| `PF-J1M-0964` | `public.M_PROC_compiler_calculs` | Procédure SQL | Noyau M_ (dupliqué sur J2) | `base-de-donnees/moteur/m_noyau.sql` | (IN p_nom text, IN p_tolerer_manquante boolean) |
| `PF-J1M-0965` | `public.M_PROC_declarer_procedure` | Procédure SQL | Noyau M_ (dupliqué sur J2) | `base-de-donnees/moteur/m_noyau.sql` | (IN p_section text, IN p_traitement text, IN p_ordre integer, IN p_fichier text, IN p…) |
| `PF-J1M-0966` | `public.M_PROC_declarer_traitement` | Procédure SQL | Noyau M_ (dupliqué sur J2) | `base-de-donnees/moteur/m_noyau.sql` | (IN p_nom text, IN p_args text, IN p_retour text, IN p_modele text, IN p_fichier text…) |
| `PF-J1M-0967` | `public.M_PROC_detacher_triggers_transitions` | Procédure SQL | Noyau M_ (dupliqué sur J2) | `base-de-donnees/moteur/m_noyau.sql` | (IN p_table text) |
| `PF-J1M-0968` | `public.M_PROC_envelope_abandonments` | Procédure SQL | Noyau M_ (dupliqué sur J2) | `base-de-donnees/moteur/m_noyau.sql` | (IN ids text[], IN valeurs jsonb) |
| `PF-J1M-0969` | `public.M_PROC_envelope_sources` | Procédure SQL | Noyau M_ (dupliqué sur J2) | `base-de-donnees/moteur/m_noyau.sql` | (IN ids text[], IN valeurs jsonb) |
| `PF-J1M-0970` | `public.M_PROC_executer_lot` | Procédure SQL | Noyau M_ (dupliqué sur J2) | `base-de-donnees/moteur/m_noyau.sql` | (IN p_section text, IN profil text, IN jour date, IN mode text) |
| `PF-J1M-0971` | `public.M_PROC_executer_traitement` | Procédure SQL | Noyau M_ (dupliqué sur J2) | `base-de-donnees/moteur/m_noyau.sql` | (IN p_nom text, IN profil text, IN jour date, IN mode text, INOUT resultat refcursor,…) |
| `PF-J1M-0972` | `public.M_PROC_figer_instantane` | Procédure SQL | Noyau M_ (dupliqué sur J2) | `base-de-donnees/moteur/m_noyau.sql` | (IN p_id text, IN p_profil text, IN p_scope text, IN p_entity_id text, IN p_payload j…) |
| `PF-J1M-0973` | `public.M_PROC_invalider_cache` | Procédure SQL | Noyau M_ (dupliqué sur J2) | `base-de-donnees/moteur/m_noyau.sql` | (IN p_profil text, IN p_table text) |
| `PF-J1M-0974` | `public.M_PROC_nettoyer_cache` | Procédure SQL | Noyau M_ (dupliqué sur J2) | `base-de-donnees/moteur/m_noyau.sql` | (IN retention_jours integer, INOUT lancements_supprimes bigint, INOUT orphelins_suppr…) |
| `PF-J1M-0975` | `public.M_PROC_noter_entrees` | Procédure SQL | Noyau M_ (dupliqué sur J2) | `base-de-donnees/moteur/m_noyau.sql` | (IN nom text, IN profil text, IN params text, IN empreinte text) |
| `PF-J1M-0976` | `public.M_PROC_noter_resultat` | Procédure SQL | Noyau M_ (dupliqué sur J2) | `base-de-donnees/moteur/m_noyau.sql` | (IN nom text, IN profil text, IN params text, IN empreinte text, IN nb integer) |
| `PF-J1M-0977` | `public.M_PROC_ouvrir_lots` | Procédure SQL | Noyau M_ (dupliqué sur J2) | `base-de-donnees/moteur/m_noyau.sql` | (IN p_profil text, IN p_jour date, IN p_procs text[], IN p_mode text, IN p_fermer boo…) |
| `PF-J1M-0978` | `public.M_PROC_regler_profil_application` | Procédure SQL | Noyau M_ (dupliqué sur J2) | `base-de-donnees/moteur/m_noyau.sql` | (IN p_app text, IN p_module text, IN p_cle text, IN p_valeur jsonb, IN p_livree boole…) |
| `PF-J1M-0979` | `public.M_PROC_synchroniser_filtre_etat` | Procédure SQL | Noyau M_ (dupliqué sur J2) | `base-de-donnees/moteur/m_noyau.sql` | (IN p_fonction text, IN p_param text, IN p_table text, IN p_champ text, IN p_groupe t…) |

### 3.16 SQL · Procédures Calcul & Lots (`PROC_*`) (102)

| Clé Pivot | Nom de l’objet / fonction | Nature | Portée & Réutilisation | Fichier code / SQL | Signature / Rôle |
| :--- | :--- | :--- | :--- | :--- | :--- |
| `PF-J1M-0980` | `public.PROC_CL_bilans` | Procédure SQL | Socle Jambe 1 (greffé sur J2) | `base-de-donnees/objets/12-bilans.sql` | (IN profil text, IN jour date, IN mode text, INOUT resultat refcursor, INOUT issue te…) |
| `PF-J1M-0981` | `public.PROC_CL_bilans_postes` | Procédure SQL | Socle Jambe 1 (greffé sur J2) | `base-de-donnees/objets/12-bilans.sql` | (IN profil text, IN jour date, IN mode text, INOUT resultat refcursor, INOUT issue te…) |
| `PF-J1M-0982` | `public.PROC_CL_bilans_projets` | Procédure SQL | Socle Jambe 1 (greffé sur J2) | `base-de-donnees/objets/12-bilans.sql` | (IN profil text, IN jour date, IN mode text, INOUT resultat refcursor, INOUT issue te…) |
| `PF-J1M-0983` | `public.PROC_CL_bilans_registre` | Procédure SQL | Socle Jambe 1 (greffé sur J2) | `base-de-donnees/objets/12-bilans.sql` | (IN profil text, IN jour date, IN mode text, INOUT resultat refcursor, INOUT issue te…) |
| `PF-J1M-0984` | `public.PROC_CL_bilans_totaux` | Procédure SQL | Socle Jambe 1 (greffé sur J2) | `base-de-donnees/objets/12-bilans.sql` | (IN profil text, IN jour date, IN mode text, INOUT resultat refcursor, INOUT issue te…) |
| `PF-J1M-0985` | `public.PROC_CL_cloture` | Procédure SQL | Socle Jambe 1 (greffé sur J2) | `base-de-donnees/objets/13-cloture.sql` | (IN profil text, IN jour date, IN mode text, INOUT resultat refcursor, INOUT issue te…) |
| `PF-J1M-0986` | `public.PROC_CL_cloture_impacts` | Procédure SQL | Socle Jambe 1 (greffé sur J2) | `base-de-donnees/objets/13-cloture.sql` | (IN profil text, IN jour date, IN mode text, INOUT resultat refcursor, INOUT issue te…) |
| `PF-J1M-0987` | `public.PROC_CL_cloture_points` | Procédure SQL | Socle Jambe 1 (greffé sur J2) | `base-de-donnees/objets/13-cloture.sql` | (IN profil text, IN jour date, IN mode text, INOUT resultat refcursor, INOUT issue te…) |
| `PF-J1M-0988` | `public.PROC_CL_clotures` | Procédure SQL | Socle Jambe 1 (greffé sur J2) | `base-de-donnees/objets/02-lectures.sql` | (IN profil text, IN jour date, IN mode text, INOUT resultat refcursor, INOUT issue te…) |
| `PF-J1M-0989` | `public.PROC_CL_cycles` | Procédure SQL | Socle Jambe 1 (greffé sur J2) | `base-de-donnees/objets/02-lectures.sql` | (IN profil text, IN jour date, IN mode text, INOUT resultat refcursor, INOUT issue te…) |
| `PF-J1M-0990` | `public.PROC_CL_flux_cycle` | Procédure SQL | Socle Jambe 1 (greffé sur J2) | `base-de-donnees/objets/02-lectures.sql` | (IN profil text, IN jour date, IN mode text, INOUT resultat refcursor, INOUT issue te…) |
| `PF-J1M-0991` | `public.PROC_CL_lot` | Procédure SQL | Socle Jambe 1 (greffé sur J2) | `base-de-donnees/objets/02-lectures.sql` | (IN profil text, IN jour date, IN mode text) |
| `PF-J1M-0992` | `public.PROC_CL_periodes` | Procédure SQL | Socle Jambe 1 (greffé sur J2) | `base-de-donnees/objets/07-cycles.sql` | (IN profil text, IN jour date, IN mode text, INOUT resultat refcursor, INOUT issue te…) |
| `PF-J1M-0993` | `public.PROC_CL_resultats` | Procédure SQL | Socle Jambe 1 (greffé sur J2) | `base-de-donnees/objets/02-lectures.sql` | (IN profil text, IN jour date, IN mode text, INOUT resultat refcursor, INOUT issue te…) |
| `PF-J1M-0994` | `public.PROC_CL_vie_a_traiter` | Procédure SQL | Spécifique Jambe 1 (Apps démo) | `base-de-donnees/objets/14-projet-de-vie.sql` | (IN profil text, IN jour date, IN mode text, INOUT resultat refcursor, INOUT issue te…) |
| `PF-J1M-0995` | `public.PROC_CL_vie_cycle` | Procédure SQL | Spécifique Jambe 1 (Apps démo) | `base-de-donnees/objets/14-projet-de-vie.sql` | (IN profil text, IN jour date, IN mode text, INOUT resultat refcursor, INOUT issue te…) |
| `PF-J1M-0996` | `public.PROC_CL_vie_natures` | Procédure SQL | Spécifique Jambe 1 (Apps démo) | `base-de-donnees/objets/14-projet-de-vie.sql` | (IN profil text, IN jour date, IN mode text, INOUT resultat refcursor, INOUT issue te…) |
| `PF-J1M-0997` | `public.PROC_CL_vie_projets` | Procédure SQL | Spécifique Jambe 1 (Apps démo) | `base-de-donnees/objets/14-projet-de-vie.sql` | (IN profil text, IN jour date, IN mode text, INOUT resultat refcursor, INOUT issue te…) |
| `PF-J1M-0998` | `public.PROC_CL_vie_resultats` | Procédure SQL | Spécifique Jambe 1 (Apps démo) | `base-de-donnees/objets/14-projet-de-vie.sql` | (IN profil text, IN jour date, IN mode text, INOUT resultat refcursor, INOUT issue te…) |
| `PF-J1M-0999` | `public.PROC_FB_actions` | Procédure SQL | Spécifique Jambe 1 (Apps démo) | `base-de-donnees/objets/20-famille.sql` | (IN profil text, IN jour date, IN mode text, INOUT resultat refcursor, INOUT issue te…) |
| `PF-J1M-1000` | `public.PROC_FB_alertes` | Procédure SQL | Spécifique Jambe 1 (Apps démo) | `base-de-donnees/objets/20-famille.sql` | (IN profil text, IN jour date, IN mode text, INOUT resultat refcursor, INOUT issue te…) |
| `PF-J1M-1001` | `public.PROC_FB_annees` | Procédure SQL | Spécifique Jambe 1 (Apps démo) | `base-de-donnees/objets/20-famille.sql` | (IN profil text, IN jour date, IN mode text, INOUT resultat refcursor, INOUT issue te…) |
| `PF-J1M-1002` | `public.PROC_FB_attentes` | Procédure SQL | Spécifique Jambe 1 (Apps démo) | `base-de-donnees/objets/20-famille.sql` | (IN profil text, IN jour date, IN mode text, INOUT resultat refcursor, INOUT issue te…) |
| `PF-J1M-1003` | `public.PROC_FB_calendrier` | Procédure SQL | Spécifique Jambe 1 (Apps démo) | `base-de-donnees/objets/20-famille.sql` | (IN profil text, IN jour date, IN mode text, INOUT resultat refcursor, INOUT issue te…) |
| `PF-J1M-1004` | `public.PROC_FB_charge` | Procédure SQL | Spécifique Jambe 1 (Apps démo) | `base-de-donnees/objets/20-famille.sql` | (IN profil text, IN jour date, IN mode text, INOUT resultat refcursor, INOUT issue te…) |
| `PF-J1M-1005` | `public.PROC_FB_cycles` | Procédure SQL | Spécifique Jambe 1 (Apps démo) | `base-de-donnees/objets/20-famille.sql` | (IN profil text, IN jour date, IN mode text, INOUT resultat refcursor, INOUT issue te…) |
| `PF-J1M-1006` | `public.PROC_FB_efforts` | Procédure SQL | Spécifique Jambe 1 (Apps démo) | `base-de-donnees/objets/20-famille.sql` | (IN profil text, IN jour date, IN mode text, INOUT resultat refcursor, INOUT issue te…) |
| `PF-J1M-1007` | `public.PROC_FB_essais` | Procédure SQL | Spécifique Jambe 1 (Apps démo) | `base-de-donnees/objets/20-famille.sql` | (IN profil text, IN jour date, IN mode text, INOUT resultat refcursor, INOUT issue te…) |
| `PF-J1M-1008` | `public.PROC_FB_groupes` | Procédure SQL | Spécifique Jambe 1 (Apps démo) | `base-de-donnees/objets/20-famille.sql` | (IN profil text, IN jour date, IN mode text, INOUT resultat refcursor, INOUT issue te…) |
| `PF-J1M-1009` | `public.PROC_FB_lot` | Procédure SQL | Spécifique Jambe 1 (Apps démo) | `base-de-donnees/objets/20-famille.sql` | (IN profil text, IN jour date, IN mode text) |
| `PF-J1M-1010` | `public.PROC_FB_lots` | Procédure SQL | Spécifique Jambe 1 (Apps démo) | `base-de-donnees/objets/20-famille.sql` | (IN profil text, IN jour date, IN mode text, INOUT resultat refcursor, INOUT issue te…) |
| `PF-J1M-1011` | `public.PROC_FB_objectifs` | Procédure SQL | Spécifique Jambe 1 (Apps démo) | `base-de-donnees/objets/20-famille.sql` | (IN profil text, IN jour date, IN mode text, INOUT resultat refcursor, INOUT issue te…) |
| `PF-J1M-1012` | `public.PROC_FB_options` | Procédure SQL | Spécifique Jambe 1 (Apps démo) | `base-de-donnees/objets/20-famille.sql` | (IN profil text, IN jour date, IN mode text, INOUT resultat refcursor, INOUT issue te…) |
| `PF-J1M-1013` | `public.PROC_FB_patrimoine` | Procédure SQL | Spécifique Jambe 1 (Apps démo) | `base-de-donnees/objets/20-famille.sql` | (IN profil text, IN jour date, IN mode text, INOUT resultat refcursor, INOUT issue te…) |
| `PF-J1M-1014` | `public.PROC_FB_periodes` | Procédure SQL | Spécifique Jambe 1 (Apps démo) | `base-de-donnees/objets/20-famille.sql` | (IN profil text, IN jour date, IN mode text, INOUT resultat refcursor, INOUT issue te…) |
| `PF-J1M-1015` | `public.PROC_FB_plafonds` | Procédure SQL | Spécifique Jambe 1 (Apps démo) | `base-de-donnees/objets/20-famille.sql` | (IN profil text, IN jour date, IN mode text, INOUT resultat refcursor, INOUT issue te…) |
| `PF-J1M-1016` | `public.PROC_FB_projets` | Procédure SQL | Spécifique Jambe 1 (Apps démo) | `base-de-donnees/objets/20-famille.sql` | (IN profil text, IN jour date, IN mode text, INOUT resultat refcursor, INOUT issue te…) |
| `PF-J1M-1017` | `public.PROC_FB_regroupements` | Procédure SQL | Spécifique Jambe 1 (Apps démo) | `base-de-donnees/objets/20-famille.sql` | (IN profil text, IN jour date, IN mode text, INOUT resultat refcursor, INOUT issue te…) |
| `PF-J1M-1018` | `public.PROC_FB_regulier` | Procédure SQL | Spécifique Jambe 1 (Apps démo) | `base-de-donnees/objets/20-famille.sql` | (IN profil text, IN jour date, IN mode text, INOUT resultat refcursor, INOUT issue te…) |
| `PF-J1M-1019` | `public.PROC_FB_repartition` | Procédure SQL | Spécifique Jambe 1 (Apps démo) | `base-de-donnees/objets/20-famille.sql` | (IN profil text, IN jour date, IN mode text, INOUT resultat refcursor, INOUT issue te…) |
| `PF-J1M-1020` | `public.PROC_FB_sujets` | Procédure SQL | Spécifique Jambe 1 (Apps démo) | `base-de-donnees/objets/20-famille.sql` | (IN profil text, IN jour date, IN mode text, INOUT resultat refcursor, INOUT issue te…) |
| `PF-J1M-1021` | `public.PROC_FB_synthese` | Procédure SQL | Spécifique Jambe 1 (Apps démo) | `base-de-donnees/objets/20-famille.sql` | (IN profil text, IN jour date, IN mode text, INOUT resultat refcursor, INOUT issue te…) |
| `PF-J1M-1022` | `public.PROC_FB_taches` | Procédure SQL | Spécifique Jambe 1 (Apps démo) | `base-de-donnees/objets/20-famille.sql` | (IN profil text, IN jour date, IN mode text, INOUT resultat refcursor, INOUT issue te…) |
| `PF-J1M-1023` | `public.PROC_FB_visees` | Procédure SQL | Spécifique Jambe 1 (Apps démo) | `base-de-donnees/objets/20-famille.sql` | (IN profil text, IN jour date, IN mode text, INOUT resultat refcursor, INOUT issue te…) |
| `PF-J1M-1024` | `public.PROC_FN_abandon` | Procédure SQL | Socle Jambe 1 (greffé sur J2) | `base-de-donnees/objets/10-financement-fn.sql` | (IN profil text, IN jour date, IN mode text, INOUT resultat refcursor, INOUT issue te…) |
| `PF-J1M-1025` | `public.PROC_FN_envelope_rules` | Procédure SQL | Socle Jambe 1 (greffé sur J2) | `base-de-donnees/moteur/m_noyau.sql` | (IN ids text[], IN valeurs jsonb) |
| `PF-J1M-1026` | `public.PROC_FN_enveloppes` | Procédure SQL | Socle Jambe 1 (greffé sur J2) | `base-de-donnees/objets/10-financement-fn.sql` | (IN profil text, IN jour date, IN mode text, INOUT resultat refcursor, INOUT issue te…) |
| `PF-J1M-1027` | `public.PROC_FN_lot` | Procédure SQL | Socle Jambe 1 (greffé sur J2) | `base-de-donnees/objets/10-financement-fn.sql` | (IN profil text, IN jour date, IN mode text) |
| `PF-J1M-1028` | `public.PROC_FN_reglements` | Procédure SQL | Socle Jambe 1 (greffé sur J2) | `base-de-donnees/objets/10-financement-fn.sql` | (IN profil text, IN jour date, IN mode text, INOUT resultat refcursor, INOUT issue te…) |
| `PF-J1M-1029` | `public.PROC_FN_sources` | Procédure SQL | Socle Jambe 1 (greffé sur J2) | `base-de-donnees/objets/10-financement-fn.sql` | (IN profil text, IN jour date, IN mode text, INOUT resultat refcursor, INOUT issue te…) |
| `PF-J1M-1030` | `public.PROC_FN_ventilations` | Procédure SQL | Socle Jambe 1 (greffé sur J2) | `base-de-donnees/objets/10-financement-fn.sql` | (IN profil text, IN jour date, IN mode text, INOUT resultat refcursor, INOUT issue te…) |
| `PF-J1M-1031` | `public.PROC_MB_echeances_attendues` | Procédure SQL | Socle Jambe 1 (greffé sur J2) | `base-de-donnees/objets/06-echeances.sql` | (IN profil text, IN jour date, IN mode text, INOUT resultat refcursor, INOUT issue te…) |
| `PF-J1M-1032` | `public.PROC_MB_impact` | Procédure SQL | Socle Jambe 1 (greffé sur J2) | `base-de-donnees/objets/17-perspectives.sql` | (IN profil text, IN jour date, IN mode text, INOUT resultat refcursor, INOUT issue te…) |
| `PF-J1M-1033` | `public.PROC_MB_impact_consolidation` | Procédure SQL | Socle Jambe 1 (greffé sur J2) | `base-de-donnees/objets/17-perspectives.sql` | (IN profil text, IN jour date, IN mode text, INOUT resultat refcursor, INOUT issue te…) |
| `PF-J1M-1034` | `public.PROC_MB_lot` | Procédure SQL | Socle Jambe 1 (greffé sur J2) | `base-de-donnees/objets/02-lectures.sql` | (IN profil text, IN jour date, IN mode text) |
| `PF-J1M-1035` | `public.PROC_MB_partage_annees` | Procédure SQL | Socle Jambe 1 (greffé sur J2) | `base-de-donnees/objets/19-budget-partage.sql` | (IN profil text, IN jour date, IN mode text, INOUT resultat refcursor, INOUT issue te…) |
| `PF-J1M-1036` | `public.PROC_MB_partage_cycles` | Procédure SQL | Socle Jambe 1 (greffé sur J2) | `base-de-donnees/objets/19-budget-partage.sql` | (IN profil text, IN jour date, IN mode text, INOUT resultat refcursor, INOUT issue te…) |
| `PF-J1M-1037` | `public.PROC_MB_partage_echeances` | Procédure SQL | Socle Jambe 1 (greffé sur J2) | `base-de-donnees/objets/19-budget-partage.sql` | (IN profil text, IN jour date, IN mode text, INOUT resultat refcursor, INOUT issue te…) |
| `PF-J1M-1038` | `public.PROC_MB_partage_equilibre` | Procédure SQL | Socle Jambe 1 (greffé sur J2) | `base-de-donnees/objets/19-budget-partage.sql` | (IN profil text, IN jour date, IN mode text, INOUT resultat refcursor, INOUT issue te…) |
| `PF-J1M-1039` | `public.PROC_MB_partage_membres` | Procédure SQL | Socle Jambe 1 (greffé sur J2) | `base-de-donnees/objets/19-budget-partage.sql` | (IN profil text, IN jour date, IN mode text, INOUT resultat refcursor, INOUT issue te…) |
| `PF-J1M-1040` | `public.PROC_MB_partage_postes` | Procédure SQL | Socle Jambe 1 (greffé sur J2) | `base-de-donnees/objets/19-budget-partage.sql` | (IN profil text, IN jour date, IN mode text, INOUT resultat refcursor, INOUT issue te…) |
| `PF-J1M-1041` | `public.PROC_MB_parts` | Procédure SQL | Socle Jambe 1 (greffé sur J2) | `base-de-donnees/objets/02-lectures.sql` | (IN profil text, IN jour date, IN mode text, INOUT resultat refcursor, INOUT issue te…) |
| `PF-J1M-1042` | `public.PROC_MB_perspectives` | Procédure SQL | Socle Jambe 1 (greffé sur J2) | `base-de-donnees/objets/17-perspectives.sql` | (IN profil text, IN jour date, IN mode text, INOUT resultat refcursor, INOUT issue te…) |
| `PF-J1M-1043` | `public.PROC_MB_postes` | Procédure SQL | Socle Jambe 1 (greffé sur J2) | `base-de-donnees/objets/16-postes.sql` | (IN profil text, IN jour date, IN mode text, INOUT resultat refcursor, INOUT issue te…) |
| `PF-J1M-1044` | `public.PROC_MB_postes_totaux` | Procédure SQL | Socle Jambe 1 (greffé sur J2) | `base-de-donnees/objets/16-postes.sql` | (IN profil text, IN jour date, IN mode text, INOUT resultat refcursor, INOUT issue te…) |
| `PF-J1M-1045` | `public.PROC_MB_progression_excedent` | Procédure SQL | Socle Jambe 1 (greffé sur J2) | `base-de-donnees/objets/11-budget.sql` | (IN profil text, IN jour date, IN mode text, INOUT resultat refcursor, INOUT issue te…) |
| `PF-J1M-1046` | `public.PROC_MB_recurrences` | Procédure SQL | Socle Jambe 1 (greffé sur J2) | `base-de-donnees/objets/02-lectures.sql` | (IN profil text, IN jour date, IN mode text, INOUT resultat refcursor, INOUT issue te…) |
| `PF-J1M-1047` | `public.PROC_MB_sommes_periodes` | Procédure SQL | Socle Jambe 1 (greffé sur J2) | `base-de-donnees/objets/11-budget.sql` | (IN profil text, IN jour date, IN mode text, INOUT resultat refcursor, INOUT issue te…) |
| `PF-J1M-1048` | `public.PROC_MP_demandes` | Procédure SQL | Socle Jambe 1 (greffé sur J2) | `base-de-donnees/objets/02-lectures.sql` | (IN profil text, IN jour date, IN mode text, INOUT resultat refcursor, INOUT issue te…) |
| `PF-J1M-1049` | `public.PROC_MP_depassements` | Procédure SQL | Socle Jambe 1 (greffé sur J2) | `base-de-donnees/objets/02-lectures.sql` | (IN profil text, IN jour date, IN mode text, INOUT resultat refcursor, INOUT issue te…) |
| `PF-J1M-1050` | `public.PROC_MP_dossiers` | Procédure SQL | Socle Jambe 1 (greffé sur J2) | `base-de-donnees/objets/04-application-projets.sql` | (IN profil text, IN jour date, IN mode text, INOUT resultat refcursor, INOUT issue te…) |
| `PF-J1M-1051` | `public.PROC_MP_livrables` | Procédure SQL | Socle Jambe 1 (greffé sur J2) | `base-de-donnees/objets/04-application-projets.sql` | (IN profil text, IN jour date, IN mode text, INOUT resultat refcursor, INOUT issue te…) |
| `PF-J1M-1052` | `public.PROC_MP_lot` | Procédure SQL | Socle Jambe 1 (greffé sur J2) | `base-de-donnees/objets/02-lectures.sql` | (IN profil text, IN jour date, IN mode text) |
| `PF-J1M-1053` | `public.PROC_MP_projets` | Procédure SQL | Socle Jambe 1 (greffé sur J2) | `base-de-donnees/objets/02-lectures.sql` | (IN profil text, IN jour date, IN mode text, INOUT resultat refcursor, INOUT issue te…) |
| `PF-J1M-1054` | `public.PROC_MP_qualite` | Procédure SQL | Socle Jambe 1 (greffé sur J2) | `base-de-donnees/objets/04-application-projets.sql` | (IN profil text, IN jour date, IN mode text, INOUT resultat refcursor, INOUT issue te…) |
| `PF-J1M-1055` | `public.PROC_MP_reglements_cycles` | Procédure SQL | Socle Jambe 1 (greffé sur J2) | `base-de-donnees/objets/18-reglements-cycles.sql` | (IN profil text, IN jour date, IN mode text, INOUT resultat refcursor, INOUT issue te…) |
| `PF-J1M-1056` | `public.PROC_MP_reglements_projets` | Procédure SQL | Socle Jambe 1 (greffé sur J2) | `base-de-donnees/objets/02-lectures.sql` | (IN profil text, IN jour date, IN mode text, INOUT resultat refcursor, INOUT issue te…) |
| `PF-J1M-1057` | `public.PROC_MP_taches` | Procédure SQL | Socle Jambe 1 (greffé sur J2) | `base-de-donnees/objets/02-lectures.sql` | (IN profil text, IN jour date, IN mode text, INOUT resultat refcursor, INOUT issue te…) |
| `PF-J1M-1058` | `public.PROC_MP_vie_financement` | Procédure SQL | Spécifique Jambe 1 (Apps démo) | `base-de-donnees/objets/15-projets-finances.sql` | (IN profil text, IN jour date, IN mode text, INOUT resultat refcursor, INOUT issue te…) |
| `PF-J1M-1059` | `public.PROC_MP_vie_synthese` | Procédure SQL | Spécifique Jambe 1 (Apps démo) | `base-de-donnees/objets/15-projets-finances.sql` | (IN profil text, IN jour date, IN mode text, INOUT resultat refcursor, INOUT issue te…) |
| `PF-J1M-1060` | `public.PROC_MQ_calendrier` | Procédure SQL | Socle Jambe 1 (greffé sur J2) | `base-de-donnees/objets/02-lectures.sql` | (IN profil text, IN jour date, IN mode text, INOUT resultat refcursor, INOUT issue te…) |
| `PF-J1M-1061` | `public.PROC_MQ_lot` | Procédure SQL | Socle Jambe 1 (greffé sur J2) | `base-de-donnees/objets/02-lectures.sql` | (IN profil text, IN jour date, IN mode text) |
| `PF-J1M-1062` | `public.PROC_MQ_mouvements` | Procédure SQL | Socle Jambe 1 (greffé sur J2) | `base-de-donnees/objets/02-lectures.sql` | (IN profil text, IN jour date, IN mode text, INOUT resultat refcursor, INOUT issue te…) |
| `PF-J1M-1063` | `public.PROC_PT_actifs` | Procédure SQL | Socle Jambe 1 (greffé sur J2) | `base-de-donnees/objets/02-lectures.sql` | (IN profil text, IN jour date, IN mode text, INOUT resultat refcursor, INOUT issue te…) |
| `PF-J1M-1064` | `public.PROC_PT_capitalisations` | Procédure SQL | Socle Jambe 1 (greffé sur J2) | `base-de-donnees/objets/02-lectures.sql` | (IN profil text, IN jour date, IN mode text, INOUT resultat refcursor, INOUT issue te…) |
| `PF-J1M-1065` | `public.PROC_PT_corrections` | Procédure SQL | Socle Jambe 1 (greffé sur J2) | `base-de-donnees/moteur/m_noyau.sql` | (IN ids text[], IN valeurs jsonb) |
| `PF-J1M-1066` | `public.PROC_PT_detail` | Procédure SQL | Socle Jambe 1 (greffé sur J2) | `base-de-donnees/objets/02-lectures.sql` | (IN profil text, IN jour date, IN mode text, INOUT resultat refcursor, INOUT issue te…) |
| `PF-J1M-1067` | `public.PROC_PT_lot` | Procédure SQL | Socle Jambe 1 (greffé sur J2) | `base-de-donnees/objets/02-lectures.sql` | (IN profil text, IN jour date, IN mode text) |
| `PF-J1M-1068` | `public.PROC_PT_objectifs` | Procédure SQL | Socle Jambe 1 (greffé sur J2) | `base-de-donnees/objets/02-lectures.sql` | (IN profil text, IN jour date, IN mode text, INOUT resultat refcursor, INOUT issue te…) |
| `PF-J1M-1069` | `public.PROC_PT_partage_detail` | Procédure SQL | Socle Jambe 1 (greffé sur J2) | `base-de-donnees/objets/19-budget-partage.sql` | (IN profil text, IN jour date, IN mode text, INOUT resultat refcursor, INOUT issue te…) |
| `PF-J1M-1070` | `public.PROC_PT_partage_epargne` | Procédure SQL | Socle Jambe 1 (greffé sur J2) | `base-de-donnees/objets/19-budget-partage.sql` | (IN profil text, IN jour date, IN mode text, INOUT resultat refcursor, INOUT issue te…) |
| `PF-J1M-1071` | `public.PROC_PT_partage_objectifs` | Procédure SQL | Socle Jambe 1 (greffé sur J2) | `base-de-donnees/objets/19-budget-partage.sql` | (IN profil text, IN jour date, IN mode text, INOUT resultat refcursor, INOUT issue te…) |
| `PF-J1M-1072` | `public.PROC_PT_patrimoine` | Procédure SQL | Socle Jambe 1 (greffé sur J2) | `base-de-donnees/objets/02-lectures.sql` | (IN profil text, IN jour date, IN mode text, INOUT resultat refcursor, INOUT issue te…) |
| `PF-J1M-1073` | `public.PROC_SY_revoked_sessions` | Procédure SQL | Socle Jambe 1 (greffé sur J2) | `base-de-donnees/moteur/m_noyau.sql` | (IN ids text[], IN valeurs jsonb) |

| `PF-J1M-P001` | `public.PROC_FN_preparer_resultats` | Procédure SQL (sync Option 3A) | Spécifique Jambe 1 (`public` → `Financement` `:3440`) | `base-de-donnees/installation/financement.mjs` | Synchronisation & préparation des résultats Financement Option 3A. |
| `PF-J1M-P002` | `public.PROC_FN_sync_formulas` | Procédure SQL (sync Option 3A) | Spécifique Jambe 1 (`public` → `Financement` `:3440`) | `base-de-donnees/installation/financement.mjs` | Synchronisation & préparation des résultats Financement Option 3A. |
| `PF-J1M-P003` | `public.PROC_FN_sync_items` | Procédure SQL (sync Option 3A) | Spécifique Jambe 1 (`public` → `Financement` `:3440`) | `base-de-donnees/installation/financement.mjs` | Synchronisation & préparation des résultats Financement Option 3A. |
| `PF-J1M-P004` | `public.PROC_FN_sync_links` | Procédure SQL (sync Option 3A) | Spécifique Jambe 1 (`public` → `Financement` `:3440`) | `base-de-donnees/installation/financement.mjs` | Synchronisation & préparation des résultats Financement Option 3A. |
| `PF-J1M-P005` | `public.PROC_FN_sync_movements` | Procédure SQL (sync Option 3A) | Spécifique Jambe 1 (`public` → `Financement` `:3440`) | `base-de-donnees/installation/financement.mjs` | Synchronisation & préparation des résultats Financement Option 3A. |
| `PF-J1M-P006` | `public.PROC_FN_sync_series` | Procédure SQL (sync Option 3A) | Spécifique Jambe 1 (`public` → `Financement` `:3440`) | `base-de-donnees/installation/financement.mjs` | Synchronisation & préparation des résultats Financement Option 3A. |
| `PF-J1M-P007` | `public.PROC_FN_sync_settings` | Procédure SQL (sync Option 3A) | Spécifique Jambe 1 (`public` → `Financement` `:3440`) | `base-de-donnees/installation/financement.mjs` | Synchronisation & préparation des résultats Financement Option 3A. |
| `PF-J1M-P008` | `public.PROC_FN_sync_tout` | Procédure SQL (sync Option 3A) | Spécifique Jambe 1 (`public` → `Financement` `:3440`) | `base-de-donnees/installation/financement.mjs` | Synchronisation & préparation des résultats Financement Option 3A. |

### 3.17 SQL · Triggers & Automatismes (`M_TRIG_*`, `TRIG_*`) (360 live PG 17)

> **Comptage live PostgreSQL 17 (`"public"`) : 360 triggers** (+43 triggers nets suite à l’installation des triggers `TRIG_AFT_FN_sync_*` Option 3A Financement remplaçant les anciens `TRIG_AFT_FN_recompile_*`, soit 59 triggers `FN_` au total dans `"public"`).

| Clé Pivot | Nom de l’objet / fonction | Nature | Portée & Réutilisation | Fichier code / SQL | Signature / Rôle |
| :--- | :--- | :--- | :--- | :--- | :--- |
| `PF-J1M-1074` | `public.M_TRIG_formules_recompile` | Trigger SQL | Noyau M_ (dupliqué sur J2) | `base-de-donnees/moteur/m_noyau.sql` | Sur "M_formules" — AFTER INSERT OR DELETE OR UPDATE ON public."M_formules" FOR EACH STATEMENT EXECUTE FUNCTION "M_FUNC_trig… |
| `PF-J1M-1075` | `public.M_TRIG_reg_formules_recompile` | Trigger SQL | Noyau M_ (dupliqué sur J2) | `base-de-donnees/moteur/m_noyau.sql` | Sur "REG_parameters" — AFTER INSERT OR DELETE OR UPDATE ON public."REG_parameters" FOR EACH STATEMENT EXECUTE FUNCTION "M_FUNC_… |
| `PF-J1M-1076` | `public.M_TRIG_transition_state` | Trigger SQL | Noyau M_ (dupliqué sur J2) | `base-de-donnees/moteur/m_noyau.sql` | Sur "M_budget_caps" — AFTER UPDATE OF state ON public."M_budget_caps" FOR EACH ROW WHEN ((old.state IS DISTINCT FROM new.state… |
| `PF-J1M-1077` | `public.M_TRIG_transition_state` | Trigger SQL | Noyau M_ (dupliqué sur J2) | `base-de-donnees/moteur/m_noyau.sql` | Sur "M_closing_decisions" — AFTER UPDATE OF state ON public."M_closing_decisions" FOR EACH ROW WHEN ((old.state IS DISTINCT FROM new… |
| `PF-J1M-1078` | `public.M_TRIG_transition_state` | Trigger SQL | Noyau M_ (dupliqué sur J2) | `base-de-donnees/moteur/m_noyau.sql` | Sur "M_cycle_links" — AFTER UPDATE OF state ON public."M_cycle_links" FOR EACH ROW WHEN ((old.state IS DISTINCT FROM new.state… |
| `PF-J1M-1079` | `public.M_TRIG_transition_status` | Trigger SQL | Noyau M_ (dupliqué sur J2) | `base-de-donnees/moteur/m_noyau.sql` | Sur "MB_budget_participants" — AFTER UPDATE OF status ON public."MB_budget_participants" FOR EACH ROW WHEN ((old.status IS DISTINCT FRO… |
| `PF-J1M-1080` | `public.M_TRIG_transition_status` | Trigger SQL | Noyau M_ (dupliqué sur J2) | `base-de-donnees/moteur/m_noyau.sql` | Sur "MP_tasks" — AFTER UPDATE OF status ON public."MP_tasks" FOR EACH ROW WHEN ((old.status IS DISTINCT FROM new.status))… |
| `PF-J1M-1081` | `public.M_TRIG_transition_status` | Trigger SQL | Noyau M_ (dupliqué sur J2) | `base-de-donnees/moteur/m_noyau.sql` | Sur "MQ_operations" — AFTER UPDATE OF status ON public."MQ_operations" FOR EACH ROW WHEN ((old.status IS DISTINCT FROM new.sta… |
| `PF-J1M-1082` | `public.M_TRIG_transition_status` | Trigger SQL | Noyau M_ (dupliqué sur J2) | `base-de-donnees/moteur/m_noyau.sql` | Sur "M_envelope_overruns" — AFTER UPDATE OF status ON public."M_envelope_overruns" FOR EACH ROW WHEN ((old.status IS DISTINCT FROM n… |
| `PF-J1M-1083` | `public.M_TRIG_transition_status` | Trigger SQL | Noyau M_ (dupliqué sur J2) | `base-de-donnees/moteur/m_noyau.sql` | Sur "M_envelope_requests" — AFTER UPDATE OF status ON public."M_envelope_requests" FOR EACH ROW WHEN ((old.status IS DISTINCT FROM n… |
| `PF-J1M-1084` | `public.M_TRIG_transition_status` | Trigger SQL | Noyau M_ (dupliqué sur J2) | `base-de-donnees/moteur/m_noyau.sql` | Sur "M_envelopes" — AFTER UPDATE OF status ON public."M_envelopes" FOR EACH ROW WHEN ((old.status IS DISTINCT FROM new.statu… |
| `PF-J1M-1085` | `public.M_TRIG_transition_status` | Trigger SQL | Noyau M_ (dupliqué sur J2) | `base-de-donnees/moteur/m_noyau.sql` | Sur "PT_assets" — AFTER UPDATE OF status ON public."PT_assets" FOR EACH ROW WHEN ((old.status IS DISTINCT FROM new.status)… |
| `PF-J1M-1086` | `public.M_TRIG_transition_status` | Trigger SQL | Noyau M_ (dupliqué sur J2) | `base-de-donnees/moteur/m_noyau.sql` | Sur "PT_life_goals" — AFTER UPDATE OF status ON public."PT_life_goals" FOR EACH ROW WHEN ((old.status IS DISTINCT FROM new.sta… |
| `PF-J1M-1087` | `public.M_TRIG_transition_statut` | Trigger SQL | Noyau M_ (dupliqué sur J2) | `base-de-donnees/moteur/m_noyau.sql` | Sur "FB_jalons" — AFTER UPDATE OF statut ON public."FB_jalons" FOR EACH ROW WHEN ((old.statut IS DISTINCT FROM new.statut)… |
| `PF-J1M-1088` | `public.M_TRIG_transition_statut` | Trigger SQL | Noyau M_ (dupliqué sur J2) | `base-de-donnees/moteur/m_noyau.sql` | Sur "FB_lots" — AFTER UPDATE OF statut ON public."FB_lots" FOR EACH ROW WHEN ((old.statut IS DISTINCT FROM new.statut)) … |
| `PF-J1M-1089` | `public.M_TRIG_transition_statut` | Trigger SQL | Noyau M_ (dupliqué sur J2) | `base-de-donnees/moteur/m_noyau.sql` | Sur "FB_options" — AFTER UPDATE OF statut ON public."FB_options" FOR EACH ROW WHEN ((old.statut IS DISTINCT FROM new.statut… |
| `PF-J1M-1090` | `public.M_TRIG_transition_statut` | Trigger SQL | Noyau M_ (dupliqué sur J2) | `base-de-donnees/moteur/m_noyau.sql` | Sur "FB_projets" — AFTER UPDATE OF statut ON public."FB_projets" FOR EACH ROW WHEN ((old.statut IS DISTINCT FROM new.statut… |
| `PF-J1M-1091` | `public.M_TRIG_transition_statut` | Trigger SQL | Noyau M_ (dupliqué sur J2) | `base-de-donnees/moteur/m_noyau.sql` | Sur "FB_sujets" — AFTER UPDATE OF statut ON public."FB_sujets" FOR EACH ROW WHEN ((old.statut IS DISTINCT FROM new.statut)… |
| `PF-J1M-1092` | `public.M_TRIG_ver_del` | Trigger SQL | Noyau M_ (dupliqué sur J2) | `base-de-donnees/moteur/m_noyau.sql` | Sur "AA_MP_dossiers" — AFTER DELETE ON public."AA_MP_dossiers" REFERENCING OLD TABLE AS _o FOR EACH STATEMENT EXECUTE FUNCTION … |
| `PF-J1M-1093` | `public.M_TRIG_ver_del` | Trigger SQL | Noyau M_ (dupliqué sur J2) | `base-de-donnees/moteur/m_noyau.sql` | Sur "AA_MP_etapes" — AFTER DELETE ON public."AA_MP_etapes" REFERENCING OLD TABLE AS _o FOR EACH STATEMENT EXECUTE FUNCTION "M… |
| `PF-J1M-1094` | `public.M_TRIG_ver_del` | Trigger SQL | Noyau M_ (dupliqué sur J2) | `base-de-donnees/moteur/m_noyau.sql` | Sur "AA_MP_journal_projet" — AFTER DELETE ON public."AA_MP_journal_projet" REFERENCING OLD TABLE AS _o FOR EACH STATEMENT EXECUTE FUN… |
| `PF-J1M-1095` | `public.M_TRIG_ver_del` | Trigger SQL | Noyau M_ (dupliqué sur J2) | `base-de-donnees/moteur/m_noyau.sql` | Sur "AA_MP_livrables" — AFTER DELETE ON public."AA_MP_livrables" REFERENCING OLD TABLE AS _o FOR EACH STATEMENT EXECUTE FUNCTION… |
| `PF-J1M-1096` | `public.M_TRIG_ver_del` | Trigger SQL | Noyau M_ (dupliqué sur J2) | `base-de-donnees/moteur/m_noyau.sql` | Sur "AA_MP_problemes" — AFTER DELETE ON public."AA_MP_problemes" REFERENCING OLD TABLE AS _o FOR EACH STATEMENT EXECUTE FUNCTION… |
| `PF-J1M-1097` | `public.M_TRIG_ver_del` | Trigger SQL | Noyau M_ (dupliqué sur J2) | `base-de-donnees/moteur/m_noyau.sql` | Sur "AA_MP_produits" — AFTER DELETE ON public."AA_MP_produits" REFERENCING OLD TABLE AS _o FOR EACH STATEMENT EXECUTE FUNCTION … |
| `PF-J1M-1098` | `public.M_TRIG_ver_del` | Trigger SQL | Noyau M_ (dupliqué sur J2) | `base-de-donnees/moteur/m_noyau.sql` | Sur "AA_MP_qualite" — AFTER DELETE ON public."AA_MP_qualite" REFERENCING OLD TABLE AS _o FOR EACH STATEMENT EXECUTE FUNCTION "… |
| `PF-J1M-1099` | `public.M_TRIG_ver_del` | Trigger SQL | Noyau M_ (dupliqué sur J2) | `base-de-donnees/moteur/m_noyau.sql` | Sur "AA_MP_ref_activites" — AFTER DELETE ON public."AA_MP_ref_activites" REFERENCING OLD TABLE AS _o FOR EACH STATEMENT EXECUTE FUNC… |
| `PF-J1M-1100` | `public.M_TRIG_ver_del` | Trigger SQL | Noyau M_ (dupliqué sur J2) | `base-de-donnees/moteur/m_noyau.sql` | Sur "AA_MP_ref_livrables" — AFTER DELETE ON public."AA_MP_ref_livrables" REFERENCING OLD TABLE AS _o FOR EACH STATEMENT EXECUTE FUNC… |
| `PF-J1M-1101` | `public.M_TRIG_ver_del` | Trigger SQL | Noyau M_ (dupliqué sur J2) | `base-de-donnees/moteur/m_noyau.sql` | Sur "AA_MP_ref_principes" — AFTER DELETE ON public."AA_MP_ref_principes" REFERENCING OLD TABLE AS _o FOR EACH STATEMENT EXECUTE FUNC… |
| `PF-J1M-1102` | `public.M_TRIG_ver_del` | Trigger SQL | Noyau M_ (dupliqué sur J2) | `base-de-donnees/moteur/m_noyau.sql` | Sur "AA_MP_ref_processus" — AFTER DELETE ON public."AA_MP_ref_processus" REFERENCING OLD TABLE AS _o FOR EACH STATEMENT EXECUTE FUNC… |
| `PF-J1M-1103` | `public.M_TRIG_ver_del` | Trigger SQL | Noyau M_ (dupliqué sur J2) | `base-de-donnees/moteur/m_noyau.sql` | Sur "AA_MP_ref_processus_livrables" — AFTER DELETE ON public."AA_MP_ref_processus_livrables" REFERENCING OLD TABLE AS _o FOR EACH STATEMENT… |
| `PF-J1M-1104` | `public.M_TRIG_ver_del` | Trigger SQL | Noyau M_ (dupliqué sur J2) | `base-de-donnees/moteur/m_noyau.sql` | Sur "AA_MP_ref_regles_instanciation" — AFTER DELETE ON public."AA_MP_ref_regles_instanciation" REFERENCING OLD TABLE AS _o FOR EACH STATEME… |
| `PF-J1M-1105` | `public.M_TRIG_ver_del` | Trigger SQL | Noyau M_ (dupliqué sur J2) | `base-de-donnees/moteur/m_noyau.sql` | Sur "AA_MP_ref_roles" — AFTER DELETE ON public."AA_MP_ref_roles" REFERENCING OLD TABLE AS _o FOR EACH STATEMENT EXECUTE FUNCTION… |
| `PF-J1M-1106` | `public.M_TRIG_ver_del` | Trigger SQL | Noyau M_ (dupliqué sur J2) | `base-de-donnees/moteur/m_noyau.sql` | Sur "AA_MP_ref_theme_processus" — AFTER DELETE ON public."AA_MP_ref_theme_processus" REFERENCING OLD TABLE AS _o FOR EACH STATEMENT EXECUT… |
| `PF-J1M-1107` | `public.M_TRIG_ver_del` | Trigger SQL | Noyau M_ (dupliqué sur J2) | `base-de-donnees/moteur/m_noyau.sql` | Sur "AA_MP_ref_themes" — AFTER DELETE ON public."AA_MP_ref_themes" REFERENCING OLD TABLE AS _o FOR EACH STATEMENT EXECUTE FUNCTIO… |
| `PF-J1M-1108` | `public.M_TRIG_ver_del` | Trigger SQL | Noyau M_ (dupliqué sur J2) | `base-de-donnees/moteur/m_noyau.sql` | Sur "AA_MP_risques" — AFTER DELETE ON public."AA_MP_risques" REFERENCING OLD TABLE AS _o FOR EACH STATEMENT EXECUTE FUNCTION "… |
| `PF-J1M-1109` | `public.M_TRIG_ver_del` | Trigger SQL | Noyau M_ (dupliqué sur J2) | `base-de-donnees/moteur/m_noyau.sql` | Sur "AA_MP_roles" — AFTER DELETE ON public."AA_MP_roles" REFERENCING OLD TABLE AS _o FOR EACH STATEMENT EXECUTE FUNCTION "M_… |
| `PF-J1M-1110` | `public.M_TRIG_ver_del` | Trigger SQL | Noyau M_ (dupliqué sur J2) | `base-de-donnees/moteur/m_noyau.sql` | Sur "CL_bpm_compositions" — AFTER DELETE ON public."CL_bpm_compositions" REFERENCING OLD TABLE AS _o FOR EACH STATEMENT EXECUTE FUNC… |
| `PF-J1M-1111` | `public.M_TRIG_ver_del` | Trigger SQL | Noyau M_ (dupliqué sur J2) | `base-de-donnees/moteur/m_noyau.sql` | Sur "FB_avis" — AFTER DELETE ON public."FB_avis" REFERENCING OLD TABLE AS _o FOR EACH STATEMENT EXECUTE FUNCTION "M_FUNC… |
| `PF-J1M-1112` | `public.M_TRIG_ver_del` | Trigger SQL | Noyau M_ (dupliqué sur J2) | `base-de-donnees/moteur/m_noyau.sql` | Sur "FB_jalons" — AFTER DELETE ON public."FB_jalons" REFERENCING OLD TABLE AS _o FOR EACH STATEMENT EXECUTE FUNCTION "M_FU… |
| `PF-J1M-1113` | `public.M_TRIG_ver_del` | Trigger SQL | Noyau M_ (dupliqué sur J2) | `base-de-donnees/moteur/m_noyau.sql` | Sur "FB_lots" — AFTER DELETE ON public."FB_lots" REFERENCING OLD TABLE AS _o FOR EACH STATEMENT EXECUTE FUNCTION "M_FUNC… |
| `PF-J1M-1114` | `public.M_TRIG_ver_del` | Trigger SQL | Noyau M_ (dupliqué sur J2) | `base-de-donnees/moteur/m_noyau.sql` | Sur "FB_membres" — AFTER DELETE ON public."FB_membres" REFERENCING OLD TABLE AS _o FOR EACH STATEMENT EXECUTE FUNCTION "M_F… |
| `PF-J1M-1115` | `public.M_TRIG_ver_del` | Trigger SQL | Noyau M_ (dupliqué sur J2) | `base-de-donnees/moteur/m_noyau.sql` | Sur "FB_options" — AFTER DELETE ON public."FB_options" REFERENCING OLD TABLE AS _o FOR EACH STATEMENT EXECUTE FUNCTION "M_F… |
| `PF-J1M-1116` | `public.M_TRIG_ver_del` | Trigger SQL | Noyau M_ (dupliqué sur J2) | `base-de-donnees/moteur/m_noyau.sql` | Sur "FB_participants" — AFTER DELETE ON public."FB_participants" REFERENCING OLD TABLE AS _o FOR EACH STATEMENT EXECUTE FUNCTION… |
| `PF-J1M-1117` | `public.M_TRIG_ver_del` | Trigger SQL | Noyau M_ (dupliqué sur J2) | `base-de-donnees/moteur/m_noyau.sql` | Sur "FB_photo_lignes" — AFTER DELETE ON public."FB_photo_lignes" REFERENCING OLD TABLE AS _o FOR EACH STATEMENT EXECUTE FUNCTION… |
| `PF-J1M-1118` | `public.M_TRIG_ver_del` | Trigger SQL | Noyau M_ (dupliqué sur J2) | `base-de-donnees/moteur/m_noyau.sql` | Sur "FB_photos" — AFTER DELETE ON public."FB_photos" REFERENCING OLD TABLE AS _o FOR EACH STATEMENT EXECUTE FUNCTION "M_FU… |
| `PF-J1M-1119` | `public.M_TRIG_ver_del` | Trigger SQL | Noyau M_ (dupliqué sur J2) | `base-de-donnees/moteur/m_noyau.sql` | Sur "FB_projets" — AFTER DELETE ON public."FB_projets" REFERENCING OLD TABLE AS _o FOR EACH STATEMENT EXECUTE FUNCTION "M_F… |
| `PF-J1M-1120` | `public.M_TRIG_ver_del` | Trigger SQL | Noyau M_ (dupliqué sur J2) | `base-de-donnees/moteur/m_noyau.sql` | Sur "FB_sujets" — AFTER DELETE ON public."FB_sujets" REFERENCING OLD TABLE AS _o FOR EACH STATEMENT EXECUTE FUNCTION "M_FU… |
| `PF-J1M-1121` | `public.M_TRIG_ver_del` | Trigger SQL | Noyau M_ (dupliqué sur J2) | `base-de-donnees/moteur/m_noyau.sql` | Sur "FB_votes" — AFTER DELETE ON public."FB_votes" REFERENCING OLD TABLE AS _o FOR EACH STATEMENT EXECUTE FUNCTION "M_FUN… |
| `PF-J1M-1122` | `public.M_TRIG_ver_del` | Trigger SQL | Noyau M_ (dupliqué sur J2) | `base-de-donnees/moteur/m_noyau.sql` | Sur "MB_budget_closure_dues" — AFTER DELETE ON public."MB_budget_closure_dues" REFERENCING OLD TABLE AS _o FOR EACH STATEMENT EXECUTE F… |
| `PF-J1M-1123` | `public.M_TRIG_ver_del` | Trigger SQL | Noyau M_ (dupliqué sur J2) | `base-de-donnees/moteur/m_noyau.sql` | Sur "MB_budget_participants" — AFTER DELETE ON public."MB_budget_participants" REFERENCING OLD TABLE AS _o FOR EACH STATEMENT EXECUTE F… |
| `PF-J1M-1124` | `public.M_TRIG_ver_del` | Trigger SQL | Noyau M_ (dupliqué sur J2) | `base-de-donnees/moteur/m_noyau.sql` | Sur "MB_budget_shares" — AFTER DELETE ON public."MB_budget_shares" REFERENCING OLD TABLE AS _o FOR EACH STATEMENT EXECUTE FUNCTIO… |
| `PF-J1M-1125` | `public.M_TRIG_ver_del` | Trigger SQL | Noyau M_ (dupliqué sur J2) | `base-de-donnees/moteur/m_noyau.sql` | Sur "MB_budgets" — AFTER DELETE ON public."MB_budgets" REFERENCING OLD TABLE AS _o FOR EACH STATEMENT EXECUTE FUNCTION "M_F… |
| `PF-J1M-1126` | `public.M_TRIG_ver_del` | Trigger SQL | Noyau M_ (dupliqué sur J2) | `base-de-donnees/moteur/m_noyau.sql` | Sur "MB_charge_categories" — AFTER DELETE ON public."MB_charge_categories" REFERENCING OLD TABLE AS _o FOR EACH STATEMENT EXECUTE FUN… |
| `PF-J1M-1127` | `public.M_TRIG_ver_del` | Trigger SQL | Noyau M_ (dupliqué sur J2) | `base-de-donnees/moteur/m_noyau.sql` | Sur "MB_cost_centers" — AFTER DELETE ON public."MB_cost_centers" REFERENCING OLD TABLE AS _o FOR EACH STATEMENT EXECUTE FUNCTION… |
| `PF-J1M-1128` | `public.M_TRIG_ver_del` | Trigger SQL | Noyau M_ (dupliqué sur J2) | `base-de-donnees/moteur/m_noyau.sql` | Sur "MB_operation_attachments" — AFTER DELETE ON public."MB_operation_attachments" REFERENCING OLD TABLE AS _o FOR EACH STATEMENT EXECUTE… |
| `PF-J1M-1129` | `public.M_TRIG_ver_del` | Trigger SQL | Noyau M_ (dupliqué sur J2) | `base-de-donnees/moteur/m_noyau.sql` | Sur "MB_recurrences" — AFTER DELETE ON public."MB_recurrences" REFERENCING OLD TABLE AS _o FOR EACH STATEMENT EXECUTE FUNCTION … |
| `PF-J1M-1130` | `public.M_TRIG_ver_del` | Trigger SQL | Noyau M_ (dupliqué sur J2) | `base-de-donnees/moteur/m_noyau.sql` | Sur "MP_core_projects" — AFTER DELETE ON public."MP_core_projects" REFERENCING OLD TABLE AS _o FOR EACH STATEMENT EXECUTE FUNCTIO… |
| `PF-J1M-1131` | `public.M_TRIG_ver_del` | Trigger SQL | Noyau M_ (dupliqué sur J2) | `base-de-donnees/moteur/m_noyau.sql` | Sur "MP_tasks" — AFTER DELETE ON public."MP_tasks" REFERENCING OLD TABLE AS _o FOR EACH STATEMENT EXECUTE FUNCTION "M_FUN… |
| `PF-J1M-1132` | `public.M_TRIG_ver_del` | Trigger SQL | Noyau M_ (dupliqué sur J2) | `base-de-donnees/moteur/m_noyau.sql` | Sur "MQ_operations" — AFTER DELETE ON public."MQ_operations" REFERENCING OLD TABLE AS _o FOR EACH STATEMENT EXECUTE FUNCTION "… |
| `PF-J1M-1133` | `public.M_TRIG_ver_del` | Trigger SQL | Noyau M_ (dupliqué sur J2) | `base-de-donnees/moteur/m_noyau.sql` | Sur "M_budget_caps" — AFTER DELETE ON public."M_budget_caps" REFERENCING OLD TABLE AS _o FOR EACH STATEMENT EXECUTE FUNCTION "… |
| `PF-J1M-1134` | `public.M_TRIG_ver_del` | Trigger SQL | Noyau M_ (dupliqué sur J2) | `base-de-donnees/moteur/m_noyau.sql` | Sur "M_calendar_preferences" — AFTER DELETE ON public."M_calendar_preferences" REFERENCING OLD TABLE AS _o FOR EACH STATEMENT EXECUTE F… |
| `PF-J1M-1135` | `public.M_TRIG_ver_del` | Trigger SQL | Noyau M_ (dupliqué sur J2) | `base-de-donnees/moteur/m_noyau.sql` | Sur "M_closing_decisions" — AFTER DELETE ON public."M_closing_decisions" REFERENCING OLD TABLE AS _o FOR EACH STATEMENT EXECUTE FUNC… |
| `PF-J1M-1136` | `public.M_TRIG_ver_del` | Trigger SQL | Noyau M_ (dupliqué sur J2) | `base-de-donnees/moteur/m_noyau.sql` | Sur "M_closures" — AFTER DELETE ON public."M_closures" REFERENCING OLD TABLE AS _o FOR EACH STATEMENT EXECUTE FUNCTION "M_F… |
| `PF-J1M-1137` | `public.M_TRIG_ver_del` | Trigger SQL | Noyau M_ (dupliqué sur J2) | `base-de-donnees/moteur/m_noyau.sql` | Sur "M_cycle_links" — AFTER DELETE ON public."M_cycle_links" REFERENCING OLD TABLE AS _o FOR EACH STATEMENT EXECUTE FUNCTION "… |
| `PF-J1M-1138` | `public.M_TRIG_ver_del` | Trigger SQL | Noyau M_ (dupliqué sur J2) | `base-de-donnees/moteur/m_noyau.sql` | Sur "M_cycles" — AFTER DELETE ON public."M_cycles" REFERENCING OLD TABLE AS _o FOR EACH STATEMENT EXECUTE FUNCTION "M_FUN… |
| `PF-J1M-1139` | `public.M_TRIG_ver_del` | Trigger SQL | Noyau M_ (dupliqué sur J2) | `base-de-donnees/moteur/m_noyau.sql` | Sur "M_envelope_overruns" — AFTER DELETE ON public."M_envelope_overruns" REFERENCING OLD TABLE AS _o FOR EACH STATEMENT EXECUTE FUNC… |
| `PF-J1M-1140` | `public.M_TRIG_ver_del` | Trigger SQL | Noyau M_ (dupliqué sur J2) | `base-de-donnees/moteur/m_noyau.sql` | Sur "M_envelope_requests" — AFTER DELETE ON public."M_envelope_requests" REFERENCING OLD TABLE AS _o FOR EACH STATEMENT EXECUTE FUNC… |
| `PF-J1M-1141` | `public.M_TRIG_ver_del` | Trigger SQL | Noyau M_ (dupliqué sur J2) | `base-de-donnees/moteur/m_noyau.sql` | Sur "M_envelope_returns" — AFTER DELETE ON public."M_envelope_returns" REFERENCING OLD TABLE AS _o FOR EACH STATEMENT EXECUTE FUNCT… |
| `PF-J1M-1142` | `public.M_TRIG_ver_del` | Trigger SQL | Noyau M_ (dupliqué sur J2) | `base-de-donnees/moteur/m_noyau.sql` | Sur "M_envelopes" — AFTER DELETE ON public."M_envelopes" REFERENCING OLD TABLE AS _o FOR EACH STATEMENT EXECUTE FUNCTION "M_… |
| `PF-J1M-1143` | `public.M_TRIG_ver_del` | Trigger SQL | Noyau M_ (dupliqué sur J2) | `base-de-donnees/moteur/m_noyau.sql` | Sur "M_objet_meta" — AFTER DELETE ON public."M_objet_meta" REFERENCING OLD TABLE AS _o FOR EACH STATEMENT EXECUTE FUNCTION "M… |
| `PF-J1M-1144` | `public.M_TRIG_ver_del` | Trigger SQL | Noyau M_ (dupliqué sur J2) | `base-de-donnees/moteur/m_noyau.sql` | Sur "M_snapshot_items" — AFTER DELETE ON public."M_snapshot_items" REFERENCING OLD TABLE AS _o FOR EACH STATEMENT EXECUTE FUNCTIO… |
| `PF-J1M-1145` | `public.M_TRIG_ver_del` | Trigger SQL | Noyau M_ (dupliqué sur J2) | `base-de-donnees/moteur/m_noyau.sql` | Sur "M_snapshots" — AFTER DELETE ON public."M_snapshots" REFERENCING OLD TABLE AS _o FOR EACH STATEMENT EXECUTE FUNCTION "M_… |
| `PF-J1M-1146` | `public.M_TRIG_ver_del` | Trigger SQL | Noyau M_ (dupliqué sur J2) | `base-de-donnees/moteur/m_noyau.sql` | Sur "PT_asset_valuations" — AFTER DELETE ON public."PT_asset_valuations" REFERENCING OLD TABLE AS _o FOR EACH STATEMENT EXECUTE FUNC… |
| `PF-J1M-1147` | `public.M_TRIG_ver_del` | Trigger SQL | Noyau M_ (dupliqué sur J2) | `base-de-donnees/moteur/m_noyau.sql` | Sur "PT_assets" — AFTER DELETE ON public."PT_assets" REFERENCING OLD TABLE AS _o FOR EACH STATEMENT EXECUTE FUNCTION "M_FU… |
| `PF-J1M-1148` | `public.M_TRIG_ver_del` | Trigger SQL | Noyau M_ (dupliqué sur J2) | `base-de-donnees/moteur/m_noyau.sql` | Sur "PT_capitalizations" — AFTER DELETE ON public."PT_capitalizations" REFERENCING OLD TABLE AS _o FOR EACH STATEMENT EXECUTE FUNCT… |
| `PF-J1M-1149` | `public.M_TRIG_ver_del` | Trigger SQL | Noyau M_ (dupliqué sur J2) | `base-de-donnees/moteur/m_noyau.sql` | Sur "PT_life_goals" — AFTER DELETE ON public."PT_life_goals" REFERENCING OLD TABLE AS _o FOR EACH STATEMENT EXECUTE FUNCTION "… |
| `PF-J1M-1150` | `public.M_TRIG_ver_del` | Trigger SQL | Noyau M_ (dupliqué sur J2) | `base-de-donnees/moteur/m_noyau.sql` | Sur "PT_patrimoines" — AFTER DELETE ON public."PT_patrimoines" REFERENCING OLD TABLE AS _o FOR EACH STATEMENT EXECUTE FUNCTION … |
| `PF-J1M-1151` | `public.M_TRIG_ver_del` | Trigger SQL | Noyau M_ (dupliqué sur J2) | `base-de-donnees/moteur/m_noyau.sql` | Sur "REG_parameters" — AFTER DELETE ON public."REG_parameters" REFERENCING OLD TABLE AS _o FOR EACH STATEMENT EXECUTE FUNCTION … |
| `PF-J1M-1152` | `public.M_TRIG_ver_del` | Trigger SQL | Noyau M_ (dupliqué sur J2) | `base-de-donnees/moteur/m_noyau.sql` | Sur "REG_profile_parameters" — AFTER DELETE ON public."REG_profile_parameters" REFERENCING OLD TABLE AS _o FOR EACH STATEMENT EXECUTE F… |
| `PF-J1M-1153` | `public.M_TRIG_ver_del` | Trigger SQL | Noyau M_ (dupliqué sur J2) | `base-de-donnees/moteur/m_noyau.sql` | Sur "REG_settings_journal" — AFTER DELETE ON public."REG_settings_journal" REFERENCING OLD TABLE AS _o FOR EACH STATEMENT EXECUTE FUN… |
| `PF-J1M-1154` | `public.M_TRIG_ver_del` | Trigger SQL | Noyau M_ (dupliqué sur J2) | `base-de-donnees/moteur/m_noyau.sql` | Sur "REG_settings_rights" — AFTER DELETE ON public."REG_settings_rights" REFERENCING OLD TABLE AS _o FOR EACH STATEMENT EXECUTE FUNC… |
| `PF-J1M-1155` | `public.M_TRIG_ver_del` | Trigger SQL | Noyau M_ (dupliqué sur J2) | `base-de-donnees/moteur/m_noyau.sql` | Sur "REG_settings_snapshots" — AFTER DELETE ON public."REG_settings_snapshots" REFERENCING OLD TABLE AS _o FOR EACH STATEMENT EXECUTE F… |
| `PF-J1M-1156` | `public.M_TRIG_ver_del` | Trigger SQL | Noyau M_ (dupliqué sur J2) | `base-de-donnees/moteur/m_noyau.sql` | Sur "SY_creation_requests" — AFTER DELETE ON public."SY_creation_requests" REFERENCING OLD TABLE AS _o FOR EACH STATEMENT EXECUTE FUN… |
| `PF-J1M-1157` | `public.M_TRIG_ver_del` | Trigger SQL | Noyau M_ (dupliqué sur J2) | `base-de-donnees/moteur/m_noyau.sql` | Sur "SY_credentials" — AFTER DELETE ON public."SY_credentials" REFERENCING OLD TABLE AS _o FOR EACH STATEMENT EXECUTE FUNCTION … |
| `PF-J1M-1158` | `public.M_TRIG_ver_del` | Trigger SQL | Noyau M_ (dupliqué sur J2) | `base-de-donnees/moteur/m_noyau.sql` | Sur "SY_users" — AFTER DELETE ON public."SY_users" REFERENCING OLD TABLE AS _o FOR EACH STATEMENT EXECUTE FUNCTION "M_FUN… |
| `PF-J1M-1159` | `public.M_TRIG_ver_global` | Trigger SQL | Noyau M_ (dupliqué sur J2) | `base-de-donnees/moteur/m_noyau.sql` | Sur "FN_envelope_rules" — AFTER INSERT OR DELETE OR UPDATE OR TRUNCATE ON public."FN_envelope_rules" FOR EACH STATEMENT EXECUTE FU… |
| `PF-J1M-1160` | `public.M_TRIG_ver_global` | Trigger SQL | Noyau M_ (dupliqué sur J2) | `base-de-donnees/moteur/m_noyau.sql` | Sur "M_app_group_members" — AFTER INSERT OR DELETE OR UPDATE OR TRUNCATE ON public."M_app_group_members" FOR EACH STATEMENT EXECUTE … |
| `PF-J1M-1161` | `public.M_TRIG_ver_global` | Trigger SQL | Noyau M_ (dupliqué sur J2) | `base-de-donnees/moteur/m_noyau.sql` | Sur "M_app_groups" — AFTER INSERT OR DELETE OR UPDATE OR TRUNCATE ON public."M_app_groups" FOR EACH STATEMENT EXECUTE FUNCTIO… |
| `PF-J1M-1162` | `public.M_TRIG_ver_global` | Trigger SQL | Noyau M_ (dupliqué sur J2) | `base-de-donnees/moteur/m_noyau.sql` | Sur "M_app_module_params" — AFTER INSERT OR DELETE OR UPDATE OR TRUNCATE ON public."M_app_module_params" FOR EACH STATEMENT EXECUTE … |
| `PF-J1M-1163` | `public.M_TRIG_ver_global` | Trigger SQL | Noyau M_ (dupliqué sur J2) | `base-de-donnees/moteur/m_noyau.sql` | Sur "M_app_signatures" — AFTER INSERT OR DELETE OR UPDATE OR TRUNCATE ON public."M_app_signatures" FOR EACH STATEMENT EXECUTE FUN… |
| `PF-J1M-1164` | `public.M_TRIG_ver_global` | Trigger SQL | Noyau M_ (dupliqué sur J2) | `base-de-donnees/moteur/m_noyau.sql` | Sur "M_envelope_abandonments" — AFTER INSERT OR DELETE OR UPDATE OR TRUNCATE ON public."M_envelope_abandonments" FOR EACH STATEMENT EXEC… |
| `PF-J1M-1165` | `public.M_TRIG_ver_global` | Trigger SQL | Noyau M_ (dupliqué sur J2) | `base-de-donnees/moteur/m_noyau.sql` | Sur "M_envelope_sources" — AFTER INSERT OR DELETE OR UPDATE OR TRUNCATE ON public."M_envelope_sources" FOR EACH STATEMENT EXECUTE F… |
| `PF-J1M-1166` | `public.M_TRIG_ver_global` | Trigger SQL | Noyau M_ (dupliqué sur J2) | `base-de-donnees/moteur/m_noyau.sql` | Sur "M_etats" — AFTER INSERT OR DELETE OR UPDATE OR TRUNCATE ON public."M_etats" FOR EACH STATEMENT EXECUTE FUNCTION "M_… |
| `PF-J1M-1167` | `public.M_TRIG_ver_global` | Trigger SQL | Noyau M_ (dupliqué sur J2) | `base-de-donnees/moteur/m_noyau.sql` | Sur "M_formules" — AFTER INSERT OR DELETE OR UPDATE OR TRUNCATE ON public."M_formules" FOR EACH STATEMENT EXECUTE FUNCTION … |
| `PF-J1M-1168` | `public.M_TRIG_ver_global` | Trigger SQL | Noyau M_ (dupliqué sur J2) | `base-de-donnees/moteur/m_noyau.sql` | Sur "M_interfaces" — AFTER INSERT OR DELETE OR UPDATE OR TRUNCATE ON public."M_interfaces" FOR EACH STATEMENT EXECUTE FUNCTIO… |
| `PF-J1M-1169` | `public.M_TRIG_ver_global` | Trigger SQL | Noyau M_ (dupliqué sur J2) | `base-de-donnees/moteur/m_noyau.sql` | Sur "M_listes" — AFTER INSERT OR DELETE OR UPDATE OR TRUNCATE ON public."M_listes" FOR EACH STATEMENT EXECUTE FUNCTION "M… |
| `PF-J1M-1170` | `public.M_TRIG_ver_global` | Trigger SQL | Noyau M_ (dupliqué sur J2) | `base-de-donnees/moteur/m_noyau.sql` | Sur "M_reglages" — AFTER INSERT OR DELETE OR UPDATE OR TRUNCATE ON public."M_reglages" FOR EACH STATEMENT EXECUTE FUNCTION … |
| `PF-J1M-1171` | `public.M_TRIG_ver_global` | Trigger SQL | Noyau M_ (dupliqué sur J2) | `base-de-donnees/moteur/m_noyau.sql` | Sur "M_transitions" — AFTER INSERT OR DELETE OR UPDATE OR TRUNCATE ON public."M_transitions" FOR EACH STATEMENT EXECUTE FUNCTI… |
| `PF-J1M-1172` | `public.M_TRIG_ver_global` | Trigger SQL | Noyau M_ (dupliqué sur J2) | `base-de-donnees/moteur/m_noyau.sql` | Sur "PT_corrections" — AFTER INSERT OR DELETE OR UPDATE OR TRUNCATE ON public."PT_corrections" FOR EACH STATEMENT EXECUTE FUNCT… |
| `PF-J1M-1173` | `public.M_TRIG_ver_global` | Trigger SQL | Noyau M_ (dupliqué sur J2) | `base-de-donnees/moteur/m_noyau.sql` | Sur "SY_revoked_sessions" — AFTER INSERT OR DELETE OR UPDATE OR TRUNCATE ON public."SY_revoked_sessions" FOR EACH STATEMENT EXECUTE … |
| `PF-J1M-1174` | `public.M_TRIG_ver_ins` | Trigger SQL | Noyau M_ (dupliqué sur J2) | `base-de-donnees/moteur/m_noyau.sql` | Sur "AA_MP_dossiers" — AFTER INSERT ON public."AA_MP_dossiers" REFERENCING NEW TABLE AS _n FOR EACH STATEMENT EXECUTE FUNCTION … |
| `PF-J1M-1175` | `public.M_TRIG_ver_ins` | Trigger SQL | Noyau M_ (dupliqué sur J2) | `base-de-donnees/moteur/m_noyau.sql` | Sur "AA_MP_etapes" — AFTER INSERT ON public."AA_MP_etapes" REFERENCING NEW TABLE AS _n FOR EACH STATEMENT EXECUTE FUNCTION "M… |
| `PF-J1M-1176` | `public.M_TRIG_ver_ins` | Trigger SQL | Noyau M_ (dupliqué sur J2) | `base-de-donnees/moteur/m_noyau.sql` | Sur "AA_MP_journal_projet" — AFTER INSERT ON public."AA_MP_journal_projet" REFERENCING NEW TABLE AS _n FOR EACH STATEMENT EXECUTE FUN… |
| `PF-J1M-1177` | `public.M_TRIG_ver_ins` | Trigger SQL | Noyau M_ (dupliqué sur J2) | `base-de-donnees/moteur/m_noyau.sql` | Sur "AA_MP_livrables" — AFTER INSERT ON public."AA_MP_livrables" REFERENCING NEW TABLE AS _n FOR EACH STATEMENT EXECUTE FUNCTION… |
| `PF-J1M-1178` | `public.M_TRIG_ver_ins` | Trigger SQL | Noyau M_ (dupliqué sur J2) | `base-de-donnees/moteur/m_noyau.sql` | Sur "AA_MP_problemes" — AFTER INSERT ON public."AA_MP_problemes" REFERENCING NEW TABLE AS _n FOR EACH STATEMENT EXECUTE FUNCTION… |
| `PF-J1M-1179` | `public.M_TRIG_ver_ins` | Trigger SQL | Noyau M_ (dupliqué sur J2) | `base-de-donnees/moteur/m_noyau.sql` | Sur "AA_MP_produits" — AFTER INSERT ON public."AA_MP_produits" REFERENCING NEW TABLE AS _n FOR EACH STATEMENT EXECUTE FUNCTION … |
| `PF-J1M-1180` | `public.M_TRIG_ver_ins` | Trigger SQL | Noyau M_ (dupliqué sur J2) | `base-de-donnees/moteur/m_noyau.sql` | Sur "AA_MP_qualite" — AFTER INSERT ON public."AA_MP_qualite" REFERENCING NEW TABLE AS _n FOR EACH STATEMENT EXECUTE FUNCTION "… |
| `PF-J1M-1181` | `public.M_TRIG_ver_ins` | Trigger SQL | Noyau M_ (dupliqué sur J2) | `base-de-donnees/moteur/m_noyau.sql` | Sur "AA_MP_ref_activites" — AFTER INSERT ON public."AA_MP_ref_activites" REFERENCING NEW TABLE AS _n FOR EACH STATEMENT EXECUTE FUNC… |
| `PF-J1M-1182` | `public.M_TRIG_ver_ins` | Trigger SQL | Noyau M_ (dupliqué sur J2) | `base-de-donnees/moteur/m_noyau.sql` | Sur "AA_MP_ref_livrables" — AFTER INSERT ON public."AA_MP_ref_livrables" REFERENCING NEW TABLE AS _n FOR EACH STATEMENT EXECUTE FUNC… |
| `PF-J1M-1183` | `public.M_TRIG_ver_ins` | Trigger SQL | Noyau M_ (dupliqué sur J2) | `base-de-donnees/moteur/m_noyau.sql` | Sur "AA_MP_ref_principes" — AFTER INSERT ON public."AA_MP_ref_principes" REFERENCING NEW TABLE AS _n FOR EACH STATEMENT EXECUTE FUNC… |
| `PF-J1M-1184` | `public.M_TRIG_ver_ins` | Trigger SQL | Noyau M_ (dupliqué sur J2) | `base-de-donnees/moteur/m_noyau.sql` | Sur "AA_MP_ref_processus" — AFTER INSERT ON public."AA_MP_ref_processus" REFERENCING NEW TABLE AS _n FOR EACH STATEMENT EXECUTE FUNC… |
| `PF-J1M-1185` | `public.M_TRIG_ver_ins` | Trigger SQL | Noyau M_ (dupliqué sur J2) | `base-de-donnees/moteur/m_noyau.sql` | Sur "AA_MP_ref_processus_livrables" — AFTER INSERT ON public."AA_MP_ref_processus_livrables" REFERENCING NEW TABLE AS _n FOR EACH STATEMENT… |
| `PF-J1M-1186` | `public.M_TRIG_ver_ins` | Trigger SQL | Noyau M_ (dupliqué sur J2) | `base-de-donnees/moteur/m_noyau.sql` | Sur "AA_MP_ref_regles_instanciation" — AFTER INSERT ON public."AA_MP_ref_regles_instanciation" REFERENCING NEW TABLE AS _n FOR EACH STATEME… |
| `PF-J1M-1187` | `public.M_TRIG_ver_ins` | Trigger SQL | Noyau M_ (dupliqué sur J2) | `base-de-donnees/moteur/m_noyau.sql` | Sur "AA_MP_ref_roles" — AFTER INSERT ON public."AA_MP_ref_roles" REFERENCING NEW TABLE AS _n FOR EACH STATEMENT EXECUTE FUNCTION… |
| `PF-J1M-1188` | `public.M_TRIG_ver_ins` | Trigger SQL | Noyau M_ (dupliqué sur J2) | `base-de-donnees/moteur/m_noyau.sql` | Sur "AA_MP_ref_theme_processus" — AFTER INSERT ON public."AA_MP_ref_theme_processus" REFERENCING NEW TABLE AS _n FOR EACH STATEMENT EXECUT… |
| `PF-J1M-1189` | `public.M_TRIG_ver_ins` | Trigger SQL | Noyau M_ (dupliqué sur J2) | `base-de-donnees/moteur/m_noyau.sql` | Sur "AA_MP_ref_themes" — AFTER INSERT ON public."AA_MP_ref_themes" REFERENCING NEW TABLE AS _n FOR EACH STATEMENT EXECUTE FUNCTIO… |
| `PF-J1M-1190` | `public.M_TRIG_ver_ins` | Trigger SQL | Noyau M_ (dupliqué sur J2) | `base-de-donnees/moteur/m_noyau.sql` | Sur "AA_MP_risques" — AFTER INSERT ON public."AA_MP_risques" REFERENCING NEW TABLE AS _n FOR EACH STATEMENT EXECUTE FUNCTION "… |
| `PF-J1M-1191` | `public.M_TRIG_ver_ins` | Trigger SQL | Noyau M_ (dupliqué sur J2) | `base-de-donnees/moteur/m_noyau.sql` | Sur "AA_MP_roles" — AFTER INSERT ON public."AA_MP_roles" REFERENCING NEW TABLE AS _n FOR EACH STATEMENT EXECUTE FUNCTION "M_… |
| `PF-J1M-1192` | `public.M_TRIG_ver_ins` | Trigger SQL | Noyau M_ (dupliqué sur J2) | `base-de-donnees/moteur/m_noyau.sql` | Sur "CL_bpm_compositions" — AFTER INSERT ON public."CL_bpm_compositions" REFERENCING NEW TABLE AS _n FOR EACH STATEMENT EXECUTE FUNC… |
| `PF-J1M-1193` | `public.M_TRIG_ver_ins` | Trigger SQL | Noyau M_ (dupliqué sur J2) | `base-de-donnees/moteur/m_noyau.sql` | Sur "FB_avis" — AFTER INSERT ON public."FB_avis" REFERENCING NEW TABLE AS _n FOR EACH STATEMENT EXECUTE FUNCTION "M_FUNC… |
| `PF-J1M-1194` | `public.M_TRIG_ver_ins` | Trigger SQL | Noyau M_ (dupliqué sur J2) | `base-de-donnees/moteur/m_noyau.sql` | Sur "FB_jalons" — AFTER INSERT ON public."FB_jalons" REFERENCING NEW TABLE AS _n FOR EACH STATEMENT EXECUTE FUNCTION "M_FU… |
| `PF-J1M-1195` | `public.M_TRIG_ver_ins` | Trigger SQL | Noyau M_ (dupliqué sur J2) | `base-de-donnees/moteur/m_noyau.sql` | Sur "FB_lots" — AFTER INSERT ON public."FB_lots" REFERENCING NEW TABLE AS _n FOR EACH STATEMENT EXECUTE FUNCTION "M_FUNC… |
| `PF-J1M-1196` | `public.M_TRIG_ver_ins` | Trigger SQL | Noyau M_ (dupliqué sur J2) | `base-de-donnees/moteur/m_noyau.sql` | Sur "FB_membres" — AFTER INSERT ON public."FB_membres" REFERENCING NEW TABLE AS _n FOR EACH STATEMENT EXECUTE FUNCTION "M_F… |
| `PF-J1M-1197` | `public.M_TRIG_ver_ins` | Trigger SQL | Noyau M_ (dupliqué sur J2) | `base-de-donnees/moteur/m_noyau.sql` | Sur "FB_options" — AFTER INSERT ON public."FB_options" REFERENCING NEW TABLE AS _n FOR EACH STATEMENT EXECUTE FUNCTION "M_F… |
| `PF-J1M-1198` | `public.M_TRIG_ver_ins` | Trigger SQL | Noyau M_ (dupliqué sur J2) | `base-de-donnees/moteur/m_noyau.sql` | Sur "FB_participants" — AFTER INSERT ON public."FB_participants" REFERENCING NEW TABLE AS _n FOR EACH STATEMENT EXECUTE FUNCTION… |
| `PF-J1M-1199` | `public.M_TRIG_ver_ins` | Trigger SQL | Noyau M_ (dupliqué sur J2) | `base-de-donnees/moteur/m_noyau.sql` | Sur "FB_photo_lignes" — AFTER INSERT ON public."FB_photo_lignes" REFERENCING NEW TABLE AS _n FOR EACH STATEMENT EXECUTE FUNCTION… |
| `PF-J1M-1200` | `public.M_TRIG_ver_ins` | Trigger SQL | Noyau M_ (dupliqué sur J2) | `base-de-donnees/moteur/m_noyau.sql` | Sur "FB_photos" — AFTER INSERT ON public."FB_photos" REFERENCING NEW TABLE AS _n FOR EACH STATEMENT EXECUTE FUNCTION "M_FU… |
| `PF-J1M-1201` | `public.M_TRIG_ver_ins` | Trigger SQL | Noyau M_ (dupliqué sur J2) | `base-de-donnees/moteur/m_noyau.sql` | Sur "FB_projets" — AFTER INSERT ON public."FB_projets" REFERENCING NEW TABLE AS _n FOR EACH STATEMENT EXECUTE FUNCTION "M_F… |
| `PF-J1M-1202` | `public.M_TRIG_ver_ins` | Trigger SQL | Noyau M_ (dupliqué sur J2) | `base-de-donnees/moteur/m_noyau.sql` | Sur "FB_sujets" — AFTER INSERT ON public."FB_sujets" REFERENCING NEW TABLE AS _n FOR EACH STATEMENT EXECUTE FUNCTION "M_FU… |
| `PF-J1M-1203` | `public.M_TRIG_ver_ins` | Trigger SQL | Noyau M_ (dupliqué sur J2) | `base-de-donnees/moteur/m_noyau.sql` | Sur "FB_votes" — AFTER INSERT ON public."FB_votes" REFERENCING NEW TABLE AS _n FOR EACH STATEMENT EXECUTE FUNCTION "M_FUN… |
| `PF-J1M-1204` | `public.M_TRIG_ver_ins` | Trigger SQL | Noyau M_ (dupliqué sur J2) | `base-de-donnees/moteur/m_noyau.sql` | Sur "MB_budget_closure_dues" — AFTER INSERT ON public."MB_budget_closure_dues" REFERENCING NEW TABLE AS _n FOR EACH STATEMENT EXECUTE F… |
| `PF-J1M-1205` | `public.M_TRIG_ver_ins` | Trigger SQL | Noyau M_ (dupliqué sur J2) | `base-de-donnees/moteur/m_noyau.sql` | Sur "MB_budget_participants" — AFTER INSERT ON public."MB_budget_participants" REFERENCING NEW TABLE AS _n FOR EACH STATEMENT EXECUTE F… |
| `PF-J1M-1206` | `public.M_TRIG_ver_ins` | Trigger SQL | Noyau M_ (dupliqué sur J2) | `base-de-donnees/moteur/m_noyau.sql` | Sur "MB_budget_shares" — AFTER INSERT ON public."MB_budget_shares" REFERENCING NEW TABLE AS _n FOR EACH STATEMENT EXECUTE FUNCTIO… |
| `PF-J1M-1207` | `public.M_TRIG_ver_ins` | Trigger SQL | Noyau M_ (dupliqué sur J2) | `base-de-donnees/moteur/m_noyau.sql` | Sur "MB_budgets" — AFTER INSERT ON public."MB_budgets" REFERENCING NEW TABLE AS _n FOR EACH STATEMENT EXECUTE FUNCTION "M_F… |
| `PF-J1M-1208` | `public.M_TRIG_ver_ins` | Trigger SQL | Noyau M_ (dupliqué sur J2) | `base-de-donnees/moteur/m_noyau.sql` | Sur "MB_charge_categories" — AFTER INSERT ON public."MB_charge_categories" REFERENCING NEW TABLE AS _n FOR EACH STATEMENT EXECUTE FUN… |
| `PF-J1M-1209` | `public.M_TRIG_ver_ins` | Trigger SQL | Noyau M_ (dupliqué sur J2) | `base-de-donnees/moteur/m_noyau.sql` | Sur "MB_cost_centers" — AFTER INSERT ON public."MB_cost_centers" REFERENCING NEW TABLE AS _n FOR EACH STATEMENT EXECUTE FUNCTION… |
| `PF-J1M-1210` | `public.M_TRIG_ver_ins` | Trigger SQL | Noyau M_ (dupliqué sur J2) | `base-de-donnees/moteur/m_noyau.sql` | Sur "MB_operation_attachments" — AFTER INSERT ON public."MB_operation_attachments" REFERENCING NEW TABLE AS _n FOR EACH STATEMENT EXECUTE… |
| `PF-J1M-1211` | `public.M_TRIG_ver_ins` | Trigger SQL | Noyau M_ (dupliqué sur J2) | `base-de-donnees/moteur/m_noyau.sql` | Sur "MB_recurrences" — AFTER INSERT ON public."MB_recurrences" REFERENCING NEW TABLE AS _n FOR EACH STATEMENT EXECUTE FUNCTION … |
| `PF-J1M-1212` | `public.M_TRIG_ver_ins` | Trigger SQL | Noyau M_ (dupliqué sur J2) | `base-de-donnees/moteur/m_noyau.sql` | Sur "MP_core_projects" — AFTER INSERT ON public."MP_core_projects" REFERENCING NEW TABLE AS _n FOR EACH STATEMENT EXECUTE FUNCTIO… |
| `PF-J1M-1213` | `public.M_TRIG_ver_ins` | Trigger SQL | Noyau M_ (dupliqué sur J2) | `base-de-donnees/moteur/m_noyau.sql` | Sur "MP_tasks" — AFTER INSERT ON public."MP_tasks" REFERENCING NEW TABLE AS _n FOR EACH STATEMENT EXECUTE FUNCTION "M_FUN… |
| `PF-J1M-1214` | `public.M_TRIG_ver_ins` | Trigger SQL | Noyau M_ (dupliqué sur J2) | `base-de-donnees/moteur/m_noyau.sql` | Sur "MQ_operations" — AFTER INSERT ON public."MQ_operations" REFERENCING NEW TABLE AS _n FOR EACH STATEMENT EXECUTE FUNCTION "… |
| `PF-J1M-1215` | `public.M_TRIG_ver_ins` | Trigger SQL | Noyau M_ (dupliqué sur J2) | `base-de-donnees/moteur/m_noyau.sql` | Sur "M_budget_caps" — AFTER INSERT ON public."M_budget_caps" REFERENCING NEW TABLE AS _n FOR EACH STATEMENT EXECUTE FUNCTION "… |
| `PF-J1M-1216` | `public.M_TRIG_ver_ins` | Trigger SQL | Noyau M_ (dupliqué sur J2) | `base-de-donnees/moteur/m_noyau.sql` | Sur "M_calendar_preferences" — AFTER INSERT ON public."M_calendar_preferences" REFERENCING NEW TABLE AS _n FOR EACH STATEMENT EXECUTE F… |
| `PF-J1M-1217` | `public.M_TRIG_ver_ins` | Trigger SQL | Noyau M_ (dupliqué sur J2) | `base-de-donnees/moteur/m_noyau.sql` | Sur "M_closing_decisions" — AFTER INSERT ON public."M_closing_decisions" REFERENCING NEW TABLE AS _n FOR EACH STATEMENT EXECUTE FUNC… |
| `PF-J1M-1218` | `public.M_TRIG_ver_ins` | Trigger SQL | Noyau M_ (dupliqué sur J2) | `base-de-donnees/moteur/m_noyau.sql` | Sur "M_closures" — AFTER INSERT ON public."M_closures" REFERENCING NEW TABLE AS _n FOR EACH STATEMENT EXECUTE FUNCTION "M_F… |
| `PF-J1M-1219` | `public.M_TRIG_ver_ins` | Trigger SQL | Noyau M_ (dupliqué sur J2) | `base-de-donnees/moteur/m_noyau.sql` | Sur "M_cycle_links" — AFTER INSERT ON public."M_cycle_links" REFERENCING NEW TABLE AS _n FOR EACH STATEMENT EXECUTE FUNCTION "… |
| `PF-J1M-1220` | `public.M_TRIG_ver_ins` | Trigger SQL | Noyau M_ (dupliqué sur J2) | `base-de-donnees/moteur/m_noyau.sql` | Sur "M_cycles" — AFTER INSERT ON public."M_cycles" REFERENCING NEW TABLE AS _n FOR EACH STATEMENT EXECUTE FUNCTION "M_FUN… |
| `PF-J1M-1221` | `public.M_TRIG_ver_ins` | Trigger SQL | Noyau M_ (dupliqué sur J2) | `base-de-donnees/moteur/m_noyau.sql` | Sur "M_envelope_overruns" — AFTER INSERT ON public."M_envelope_overruns" REFERENCING NEW TABLE AS _n FOR EACH STATEMENT EXECUTE FUNC… |
| `PF-J1M-1222` | `public.M_TRIG_ver_ins` | Trigger SQL | Noyau M_ (dupliqué sur J2) | `base-de-donnees/moteur/m_noyau.sql` | Sur "M_envelope_requests" — AFTER INSERT ON public."M_envelope_requests" REFERENCING NEW TABLE AS _n FOR EACH STATEMENT EXECUTE FUNC… |
| `PF-J1M-1223` | `public.M_TRIG_ver_ins` | Trigger SQL | Noyau M_ (dupliqué sur J2) | `base-de-donnees/moteur/m_noyau.sql` | Sur "M_envelope_returns" — AFTER INSERT ON public."M_envelope_returns" REFERENCING NEW TABLE AS _n FOR EACH STATEMENT EXECUTE FUNCT… |
| `PF-J1M-1224` | `public.M_TRIG_ver_ins` | Trigger SQL | Noyau M_ (dupliqué sur J2) | `base-de-donnees/moteur/m_noyau.sql` | Sur "M_envelopes" — AFTER INSERT ON public."M_envelopes" REFERENCING NEW TABLE AS _n FOR EACH STATEMENT EXECUTE FUNCTION "M_… |
| `PF-J1M-1225` | `public.M_TRIG_ver_ins` | Trigger SQL | Noyau M_ (dupliqué sur J2) | `base-de-donnees/moteur/m_noyau.sql` | Sur "M_objet_meta" — AFTER INSERT ON public."M_objet_meta" REFERENCING NEW TABLE AS _n FOR EACH STATEMENT EXECUTE FUNCTION "M… |
| `PF-J1M-1226` | `public.M_TRIG_ver_ins` | Trigger SQL | Noyau M_ (dupliqué sur J2) | `base-de-donnees/moteur/m_noyau.sql` | Sur "M_snapshot_items" — AFTER INSERT ON public."M_snapshot_items" REFERENCING NEW TABLE AS _n FOR EACH STATEMENT EXECUTE FUNCTIO… |
| `PF-J1M-1227` | `public.M_TRIG_ver_ins` | Trigger SQL | Noyau M_ (dupliqué sur J2) | `base-de-donnees/moteur/m_noyau.sql` | Sur "M_snapshots" — AFTER INSERT ON public."M_snapshots" REFERENCING NEW TABLE AS _n FOR EACH STATEMENT EXECUTE FUNCTION "M_… |
| `PF-J1M-1228` | `public.M_TRIG_ver_ins` | Trigger SQL | Noyau M_ (dupliqué sur J2) | `base-de-donnees/moteur/m_noyau.sql` | Sur "PT_asset_valuations" — AFTER INSERT ON public."PT_asset_valuations" REFERENCING NEW TABLE AS _n FOR EACH STATEMENT EXECUTE FUNC… |
| `PF-J1M-1229` | `public.M_TRIG_ver_ins` | Trigger SQL | Noyau M_ (dupliqué sur J2) | `base-de-donnees/moteur/m_noyau.sql` | Sur "PT_assets" — AFTER INSERT ON public."PT_assets" REFERENCING NEW TABLE AS _n FOR EACH STATEMENT EXECUTE FUNCTION "M_FU… |
| `PF-J1M-1230` | `public.M_TRIG_ver_ins` | Trigger SQL | Noyau M_ (dupliqué sur J2) | `base-de-donnees/moteur/m_noyau.sql` | Sur "PT_capitalizations" — AFTER INSERT ON public."PT_capitalizations" REFERENCING NEW TABLE AS _n FOR EACH STATEMENT EXECUTE FUNCT… |
| `PF-J1M-1231` | `public.M_TRIG_ver_ins` | Trigger SQL | Noyau M_ (dupliqué sur J2) | `base-de-donnees/moteur/m_noyau.sql` | Sur "PT_life_goals" — AFTER INSERT ON public."PT_life_goals" REFERENCING NEW TABLE AS _n FOR EACH STATEMENT EXECUTE FUNCTION "… |
| `PF-J1M-1232` | `public.M_TRIG_ver_ins` | Trigger SQL | Noyau M_ (dupliqué sur J2) | `base-de-donnees/moteur/m_noyau.sql` | Sur "PT_patrimoines" — AFTER INSERT ON public."PT_patrimoines" REFERENCING NEW TABLE AS _n FOR EACH STATEMENT EXECUTE FUNCTION … |
| `PF-J1M-1233` | `public.M_TRIG_ver_ins` | Trigger SQL | Noyau M_ (dupliqué sur J2) | `base-de-donnees/moteur/m_noyau.sql` | Sur "REG_parameters" — AFTER INSERT ON public."REG_parameters" REFERENCING NEW TABLE AS _n FOR EACH STATEMENT EXECUTE FUNCTION … |
| `PF-J1M-1234` | `public.M_TRIG_ver_ins` | Trigger SQL | Noyau M_ (dupliqué sur J2) | `base-de-donnees/moteur/m_noyau.sql` | Sur "REG_profile_parameters" — AFTER INSERT ON public."REG_profile_parameters" REFERENCING NEW TABLE AS _n FOR EACH STATEMENT EXECUTE F… |
| `PF-J1M-1235` | `public.M_TRIG_ver_ins` | Trigger SQL | Noyau M_ (dupliqué sur J2) | `base-de-donnees/moteur/m_noyau.sql` | Sur "REG_settings_journal" — AFTER INSERT ON public."REG_settings_journal" REFERENCING NEW TABLE AS _n FOR EACH STATEMENT EXECUTE FUN… |
| `PF-J1M-1236` | `public.M_TRIG_ver_ins` | Trigger SQL | Noyau M_ (dupliqué sur J2) | `base-de-donnees/moteur/m_noyau.sql` | Sur "REG_settings_rights" — AFTER INSERT ON public."REG_settings_rights" REFERENCING NEW TABLE AS _n FOR EACH STATEMENT EXECUTE FUNC… |
| `PF-J1M-1237` | `public.M_TRIG_ver_ins` | Trigger SQL | Noyau M_ (dupliqué sur J2) | `base-de-donnees/moteur/m_noyau.sql` | Sur "REG_settings_snapshots" — AFTER INSERT ON public."REG_settings_snapshots" REFERENCING NEW TABLE AS _n FOR EACH STATEMENT EXECUTE F… |
| `PF-J1M-1238` | `public.M_TRIG_ver_ins` | Trigger SQL | Noyau M_ (dupliqué sur J2) | `base-de-donnees/moteur/m_noyau.sql` | Sur "SY_creation_requests" — AFTER INSERT ON public."SY_creation_requests" REFERENCING NEW TABLE AS _n FOR EACH STATEMENT EXECUTE FUN… |
| `PF-J1M-1239` | `public.M_TRIG_ver_ins` | Trigger SQL | Noyau M_ (dupliqué sur J2) | `base-de-donnees/moteur/m_noyau.sql` | Sur "SY_credentials" — AFTER INSERT ON public."SY_credentials" REFERENCING NEW TABLE AS _n FOR EACH STATEMENT EXECUTE FUNCTION … |
| `PF-J1M-1240` | `public.M_TRIG_ver_ins` | Trigger SQL | Noyau M_ (dupliqué sur J2) | `base-de-donnees/moteur/m_noyau.sql` | Sur "SY_users" — AFTER INSERT ON public."SY_users" REFERENCING NEW TABLE AS _n FOR EACH STATEMENT EXECUTE FUNCTION "M_FUN… |
| `PF-J1M-1241` | `public.M_TRIG_ver_trunc` | Trigger SQL | Noyau M_ (dupliqué sur J2) | `base-de-donnees/moteur/m_noyau.sql` | Sur "AA_MP_dossiers" — AFTER TRUNCATE ON public."AA_MP_dossiers" FOR EACH STATEMENT EXECUTE FUNCTION "M_FUNC_trig_version_globale() |
| `PF-J1M-1242` | `public.M_TRIG_ver_trunc` | Trigger SQL | Noyau M_ (dupliqué sur J2) | `base-de-donnees/moteur/m_noyau.sql` | Sur "AA_MP_etapes" — AFTER TRUNCATE ON public."AA_MP_etapes" FOR EACH STATEMENT EXECUTE FUNCTION "M_FUNC_trig_version_global"… |
| `PF-J1M-1243` | `public.M_TRIG_ver_trunc` | Trigger SQL | Noyau M_ (dupliqué sur J2) | `base-de-donnees/moteur/m_noyau.sql` | Sur "AA_MP_journal_projet" — AFTER TRUNCATE ON public."AA_MP_journal_projet" FOR EACH STATEMENT EXECUTE FUNCTION "M_FUNC_trig_version… |
| `PF-J1M-1244` | `public.M_TRIG_ver_trunc` | Trigger SQL | Noyau M_ (dupliqué sur J2) | `base-de-donnees/moteur/m_noyau.sql` | Sur "AA_MP_livrables" — AFTER TRUNCATE ON public."AA_MP_livrables" FOR EACH STATEMENT EXECUTE FUNCTION "M_FUNC_trig_version_glob… |
| `PF-J1M-1245` | `public.M_TRIG_ver_trunc` | Trigger SQL | Noyau M_ (dupliqué sur J2) | `base-de-donnees/moteur/m_noyau.sql` | Sur "AA_MP_problemes" — AFTER TRUNCATE ON public."AA_MP_problemes" FOR EACH STATEMENT EXECUTE FUNCTION "M_FUNC_trig_version_glob… |
| `PF-J1M-1246` | `public.M_TRIG_ver_trunc` | Trigger SQL | Noyau M_ (dupliqué sur J2) | `base-de-donnees/moteur/m_noyau.sql` | Sur "AA_MP_produits" — AFTER TRUNCATE ON public."AA_MP_produits" FOR EACH STATEMENT EXECUTE FUNCTION "M_FUNC_trig_version_globale() |
| `PF-J1M-1247` | `public.M_TRIG_ver_trunc` | Trigger SQL | Noyau M_ (dupliqué sur J2) | `base-de-donnees/moteur/m_noyau.sql` | Sur "AA_MP_qualite" — AFTER TRUNCATE ON public."AA_MP_qualite" FOR EACH STATEMENT EXECUTE FUNCTION "M_FUNC_trig_version_global… |
| `PF-J1M-1248` | `public.M_TRIG_ver_trunc` | Trigger SQL | Noyau M_ (dupliqué sur J2) | `base-de-donnees/moteur/m_noyau.sql` | Sur "AA_MP_ref_activites" — AFTER TRUNCATE ON public."AA_MP_ref_activites" FOR EACH STATEMENT EXECUTE FUNCTION "M_FUNC_trig_version_… |
| `PF-J1M-1249` | `public.M_TRIG_ver_trunc` | Trigger SQL | Noyau M_ (dupliqué sur J2) | `base-de-donnees/moteur/m_noyau.sql` | Sur "AA_MP_ref_livrables" — AFTER TRUNCATE ON public."AA_MP_ref_livrables" FOR EACH STATEMENT EXECUTE FUNCTION "M_FUNC_trig_version_… |
| `PF-J1M-1250` | `public.M_TRIG_ver_trunc` | Trigger SQL | Noyau M_ (dupliqué sur J2) | `base-de-donnees/moteur/m_noyau.sql` | Sur "AA_MP_ref_principes" — AFTER TRUNCATE ON public."AA_MP_ref_principes" FOR EACH STATEMENT EXECUTE FUNCTION "M_FUNC_trig_version_… |
| `PF-J1M-1251` | `public.M_TRIG_ver_trunc` | Trigger SQL | Noyau M_ (dupliqué sur J2) | `base-de-donnees/moteur/m_noyau.sql` | Sur "AA_MP_ref_processus" — AFTER TRUNCATE ON public."AA_MP_ref_processus" FOR EACH STATEMENT EXECUTE FUNCTION "M_FUNC_trig_version_… |
| `PF-J1M-1252` | `public.M_TRIG_ver_trunc` | Trigger SQL | Noyau M_ (dupliqué sur J2) | `base-de-donnees/moteur/m_noyau.sql` | Sur "AA_MP_ref_processus_livrables" — AFTER TRUNCATE ON public."AA_MP_ref_processus_livrables" FOR EACH STATEMENT EXECUTE FUNCTION "M_FUNC_… |
| `PF-J1M-1253` | `public.M_TRIG_ver_trunc` | Trigger SQL | Noyau M_ (dupliqué sur J2) | `base-de-donnees/moteur/m_noyau.sql` | Sur "AA_MP_ref_regles_instanciation" — AFTER TRUNCATE ON public."AA_MP_ref_regles_instanciation" FOR EACH STATEMENT EXECUTE FUNCTION "M_FUN… |
| `PF-J1M-1254` | `public.M_TRIG_ver_trunc` | Trigger SQL | Noyau M_ (dupliqué sur J2) | `base-de-donnees/moteur/m_noyau.sql` | Sur "AA_MP_ref_roles" — AFTER TRUNCATE ON public."AA_MP_ref_roles" FOR EACH STATEMENT EXECUTE FUNCTION "M_FUNC_trig_version_glob… |
| `PF-J1M-1255` | `public.M_TRIG_ver_trunc` | Trigger SQL | Noyau M_ (dupliqué sur J2) | `base-de-donnees/moteur/m_noyau.sql` | Sur "AA_MP_ref_theme_processus" — AFTER TRUNCATE ON public."AA_MP_ref_theme_processus" FOR EACH STATEMENT EXECUTE FUNCTION "M_FUNC_trig_ve… |
| `PF-J1M-1256` | `public.M_TRIG_ver_trunc` | Trigger SQL | Noyau M_ (dupliqué sur J2) | `base-de-donnees/moteur/m_noyau.sql` | Sur "AA_MP_ref_themes" — AFTER TRUNCATE ON public."AA_MP_ref_themes" FOR EACH STATEMENT EXECUTE FUNCTION "M_FUNC_trig_version_glo… |
| `PF-J1M-1257` | `public.M_TRIG_ver_trunc` | Trigger SQL | Noyau M_ (dupliqué sur J2) | `base-de-donnees/moteur/m_noyau.sql` | Sur "AA_MP_risques" — AFTER TRUNCATE ON public."AA_MP_risques" FOR EACH STATEMENT EXECUTE FUNCTION "M_FUNC_trig_version_global… |
| `PF-J1M-1258` | `public.M_TRIG_ver_trunc` | Trigger SQL | Noyau M_ (dupliqué sur J2) | `base-de-donnees/moteur/m_noyau.sql` | Sur "AA_MP_roles" — AFTER TRUNCATE ON public."AA_MP_roles" FOR EACH STATEMENT EXECUTE FUNCTION "M_FUNC_trig_version_global"() |
| `PF-J1M-1259` | `public.M_TRIG_ver_trunc` | Trigger SQL | Noyau M_ (dupliqué sur J2) | `base-de-donnees/moteur/m_noyau.sql` | Sur "CL_bpm_compositions" — AFTER TRUNCATE ON public."CL_bpm_compositions" FOR EACH STATEMENT EXECUTE FUNCTION "M_FUNC_trig_version_… |
| `PF-J1M-1260` | `public.M_TRIG_ver_trunc` | Trigger SQL | Noyau M_ (dupliqué sur J2) | `base-de-donnees/moteur/m_noyau.sql` | Sur "FB_avis" — AFTER TRUNCATE ON public."FB_avis" FOR EACH STATEMENT EXECUTE FUNCTION "M_FUNC_trig_version_global"() |
| `PF-J1M-1261` | `public.M_TRIG_ver_trunc` | Trigger SQL | Noyau M_ (dupliqué sur J2) | `base-de-donnees/moteur/m_noyau.sql` | Sur "FB_jalons" — AFTER TRUNCATE ON public."FB_jalons" FOR EACH STATEMENT EXECUTE FUNCTION "M_FUNC_trig_version_global"() |
| `PF-J1M-1262` | `public.M_TRIG_ver_trunc` | Trigger SQL | Noyau M_ (dupliqué sur J2) | `base-de-donnees/moteur/m_noyau.sql` | Sur "FB_lots" — AFTER TRUNCATE ON public."FB_lots" FOR EACH STATEMENT EXECUTE FUNCTION "M_FUNC_trig_version_global"() |
| `PF-J1M-1263` | `public.M_TRIG_ver_trunc` | Trigger SQL | Noyau M_ (dupliqué sur J2) | `base-de-donnees/moteur/m_noyau.sql` | Sur "FB_membres" — AFTER TRUNCATE ON public."FB_membres" FOR EACH STATEMENT EXECUTE FUNCTION "M_FUNC_trig_version_global"() |
| `PF-J1M-1264` | `public.M_TRIG_ver_trunc` | Trigger SQL | Noyau M_ (dupliqué sur J2) | `base-de-donnees/moteur/m_noyau.sql` | Sur "FB_options" — AFTER TRUNCATE ON public."FB_options" FOR EACH STATEMENT EXECUTE FUNCTION "M_FUNC_trig_version_global"() |
| `PF-J1M-1265` | `public.M_TRIG_ver_trunc` | Trigger SQL | Noyau M_ (dupliqué sur J2) | `base-de-donnees/moteur/m_noyau.sql` | Sur "FB_participants" — AFTER TRUNCATE ON public."FB_participants" FOR EACH STATEMENT EXECUTE FUNCTION "M_FUNC_trig_version_glob… |
| `PF-J1M-1266` | `public.M_TRIG_ver_trunc` | Trigger SQL | Noyau M_ (dupliqué sur J2) | `base-de-donnees/moteur/m_noyau.sql` | Sur "FB_photo_lignes" — AFTER TRUNCATE ON public."FB_photo_lignes" FOR EACH STATEMENT EXECUTE FUNCTION "M_FUNC_trig_version_glob… |
| `PF-J1M-1267` | `public.M_TRIG_ver_trunc` | Trigger SQL | Noyau M_ (dupliqué sur J2) | `base-de-donnees/moteur/m_noyau.sql` | Sur "FB_photos" — AFTER TRUNCATE ON public."FB_photos" FOR EACH STATEMENT EXECUTE FUNCTION "M_FUNC_trig_version_global"() |
| `PF-J1M-1268` | `public.M_TRIG_ver_trunc` | Trigger SQL | Noyau M_ (dupliqué sur J2) | `base-de-donnees/moteur/m_noyau.sql` | Sur "FB_projets" — AFTER TRUNCATE ON public."FB_projets" FOR EACH STATEMENT EXECUTE FUNCTION "M_FUNC_trig_version_global"() |
| `PF-J1M-1269` | `public.M_TRIG_ver_trunc` | Trigger SQL | Noyau M_ (dupliqué sur J2) | `base-de-donnees/moteur/m_noyau.sql` | Sur "FB_sujets" — AFTER TRUNCATE ON public."FB_sujets" FOR EACH STATEMENT EXECUTE FUNCTION "M_FUNC_trig_version_global"() |
| `PF-J1M-1270` | `public.M_TRIG_ver_trunc` | Trigger SQL | Noyau M_ (dupliqué sur J2) | `base-de-donnees/moteur/m_noyau.sql` | Sur "FB_votes" — AFTER TRUNCATE ON public."FB_votes" FOR EACH STATEMENT EXECUTE FUNCTION "M_FUNC_trig_version_global"() |
| `PF-J1M-1271` | `public.M_TRIG_ver_trunc` | Trigger SQL | Noyau M_ (dupliqué sur J2) | `base-de-donnees/moteur/m_noyau.sql` | Sur "MB_budget_closure_dues" — AFTER TRUNCATE ON public."MB_budget_closure_dues" FOR EACH STATEMENT EXECUTE FUNCTION "M_FUNC_trig_versi… |
| `PF-J1M-1272` | `public.M_TRIG_ver_trunc` | Trigger SQL | Noyau M_ (dupliqué sur J2) | `base-de-donnees/moteur/m_noyau.sql` | Sur "MB_budget_participants" — AFTER TRUNCATE ON public."MB_budget_participants" FOR EACH STATEMENT EXECUTE FUNCTION "M_FUNC_trig_versi… |
| `PF-J1M-1273` | `public.M_TRIG_ver_trunc` | Trigger SQL | Noyau M_ (dupliqué sur J2) | `base-de-donnees/moteur/m_noyau.sql` | Sur "MB_budget_shares" — AFTER TRUNCATE ON public."MB_budget_shares" FOR EACH STATEMENT EXECUTE FUNCTION "M_FUNC_trig_version_glo… |
| `PF-J1M-1274` | `public.M_TRIG_ver_trunc` | Trigger SQL | Noyau M_ (dupliqué sur J2) | `base-de-donnees/moteur/m_noyau.sql` | Sur "MB_budgets" — AFTER TRUNCATE ON public."MB_budgets" FOR EACH STATEMENT EXECUTE FUNCTION "M_FUNC_trig_version_global"() |
| `PF-J1M-1275` | `public.M_TRIG_ver_trunc` | Trigger SQL | Noyau M_ (dupliqué sur J2) | `base-de-donnees/moteur/m_noyau.sql` | Sur "MB_charge_categories" — AFTER TRUNCATE ON public."MB_charge_categories" FOR EACH STATEMENT EXECUTE FUNCTION "M_FUNC_trig_version… |
| `PF-J1M-1276` | `public.M_TRIG_ver_trunc` | Trigger SQL | Noyau M_ (dupliqué sur J2) | `base-de-donnees/moteur/m_noyau.sql` | Sur "MB_cost_centers" — AFTER TRUNCATE ON public."MB_cost_centers" FOR EACH STATEMENT EXECUTE FUNCTION "M_FUNC_trig_version_glob… |
| `PF-J1M-1277` | `public.M_TRIG_ver_trunc` | Trigger SQL | Noyau M_ (dupliqué sur J2) | `base-de-donnees/moteur/m_noyau.sql` | Sur "MB_operation_attachments" — AFTER TRUNCATE ON public."MB_operation_attachments" FOR EACH STATEMENT EXECUTE FUNCTION "M_FUNC_trig_ver… |
| `PF-J1M-1278` | `public.M_TRIG_ver_trunc` | Trigger SQL | Noyau M_ (dupliqué sur J2) | `base-de-donnees/moteur/m_noyau.sql` | Sur "MB_recurrences" — AFTER TRUNCATE ON public."MB_recurrences" FOR EACH STATEMENT EXECUTE FUNCTION "M_FUNC_trig_version_globale() |
| `PF-J1M-1279` | `public.M_TRIG_ver_trunc` | Trigger SQL | Noyau M_ (dupliqué sur J2) | `base-de-donnees/moteur/m_noyau.sql` | Sur "MP_core_projects" — AFTER TRUNCATE ON public."MP_core_projects" FOR EACH STATEMENT EXECUTE FUNCTION "M_FUNC_trig_version_glo… |
| `PF-J1M-1280` | `public.M_TRIG_ver_trunc` | Trigger SQL | Noyau M_ (dupliqué sur J2) | `base-de-donnees/moteur/m_noyau.sql` | Sur "MP_tasks" — AFTER TRUNCATE ON public."MP_tasks" FOR EACH STATEMENT EXECUTE FUNCTION "M_FUNC_trig_version_global"() |
| `PF-J1M-1281` | `public.M_TRIG_ver_trunc` | Trigger SQL | Noyau M_ (dupliqué sur J2) | `base-de-donnees/moteur/m_noyau.sql` | Sur "MQ_operations" — AFTER TRUNCATE ON public."MQ_operations" FOR EACH STATEMENT EXECUTE FUNCTION "M_FUNC_trig_version_global… |
| `PF-J1M-1282` | `public.M_TRIG_ver_trunc` | Trigger SQL | Noyau M_ (dupliqué sur J2) | `base-de-donnees/moteur/m_noyau.sql` | Sur "M_budget_caps" — AFTER TRUNCATE ON public."M_budget_caps" FOR EACH STATEMENT EXECUTE FUNCTION "M_FUNC_trig_version_global… |
| `PF-J1M-1283` | `public.M_TRIG_ver_trunc` | Trigger SQL | Noyau M_ (dupliqué sur J2) | `base-de-donnees/moteur/m_noyau.sql` | Sur "M_calendar_preferences" — AFTER TRUNCATE ON public."M_calendar_preferences" FOR EACH STATEMENT EXECUTE FUNCTION "M_FUNC_trig_versi… |
| `PF-J1M-1284` | `public.M_TRIG_ver_trunc` | Trigger SQL | Noyau M_ (dupliqué sur J2) | `base-de-donnees/moteur/m_noyau.sql` | Sur "M_closing_decisions" — AFTER TRUNCATE ON public."M_closing_decisions" FOR EACH STATEMENT EXECUTE FUNCTION "M_FUNC_trig_version_… |
| `PF-J1M-1285` | `public.M_TRIG_ver_trunc` | Trigger SQL | Noyau M_ (dupliqué sur J2) | `base-de-donnees/moteur/m_noyau.sql` | Sur "M_closures" — AFTER TRUNCATE ON public."M_closures" FOR EACH STATEMENT EXECUTE FUNCTION "M_FUNC_trig_version_global"() |
| `PF-J1M-1286` | `public.M_TRIG_ver_trunc` | Trigger SQL | Noyau M_ (dupliqué sur J2) | `base-de-donnees/moteur/m_noyau.sql` | Sur "M_cycle_links" — AFTER TRUNCATE ON public."M_cycle_links" FOR EACH STATEMENT EXECUTE FUNCTION "M_FUNC_trig_version_global… |
| `PF-J1M-1287` | `public.M_TRIG_ver_trunc` | Trigger SQL | Noyau M_ (dupliqué sur J2) | `base-de-donnees/moteur/m_noyau.sql` | Sur "M_cycles" — AFTER TRUNCATE ON public."M_cycles" FOR EACH STATEMENT EXECUTE FUNCTION "M_FUNC_trig_version_global"() |
| `PF-J1M-1288` | `public.M_TRIG_ver_trunc` | Trigger SQL | Noyau M_ (dupliqué sur J2) | `base-de-donnees/moteur/m_noyau.sql` | Sur "M_envelope_overruns" — AFTER TRUNCATE ON public."M_envelope_overruns" FOR EACH STATEMENT EXECUTE FUNCTION "M_FUNC_trig_version_… |
| `PF-J1M-1289` | `public.M_TRIG_ver_trunc` | Trigger SQL | Noyau M_ (dupliqué sur J2) | `base-de-donnees/moteur/m_noyau.sql` | Sur "M_envelope_requests" — AFTER TRUNCATE ON public."M_envelope_requests" FOR EACH STATEMENT EXECUTE FUNCTION "M_FUNC_trig_version_… |
| `PF-J1M-1290` | `public.M_TRIG_ver_trunc` | Trigger SQL | Noyau M_ (dupliqué sur J2) | `base-de-donnees/moteur/m_noyau.sql` | Sur "M_envelope_returns" — AFTER TRUNCATE ON public."M_envelope_returns" FOR EACH STATEMENT EXECUTE FUNCTION "M_FUNC_trig_version_g… |
| `PF-J1M-1291` | `public.M_TRIG_ver_trunc` | Trigger SQL | Noyau M_ (dupliqué sur J2) | `base-de-donnees/moteur/m_noyau.sql` | Sur "M_envelopes" — AFTER TRUNCATE ON public."M_envelopes" FOR EACH STATEMENT EXECUTE FUNCTION "M_FUNC_trig_version_global"() |
| `PF-J1M-1292` | `public.M_TRIG_ver_trunc` | Trigger SQL | Noyau M_ (dupliqué sur J2) | `base-de-donnees/moteur/m_noyau.sql` | Sur "M_objet_meta" — AFTER TRUNCATE ON public."M_objet_meta" FOR EACH STATEMENT EXECUTE FUNCTION "M_FUNC_trig_version_global"… |
| `PF-J1M-1293` | `public.M_TRIG_ver_trunc` | Trigger SQL | Noyau M_ (dupliqué sur J2) | `base-de-donnees/moteur/m_noyau.sql` | Sur "M_snapshot_items" — AFTER TRUNCATE ON public."M_snapshot_items" FOR EACH STATEMENT EXECUTE FUNCTION "M_FUNC_trig_version_glo… |
| `PF-J1M-1294` | `public.M_TRIG_ver_trunc` | Trigger SQL | Noyau M_ (dupliqué sur J2) | `base-de-donnees/moteur/m_noyau.sql` | Sur "M_snapshots" — AFTER TRUNCATE ON public."M_snapshots" FOR EACH STATEMENT EXECUTE FUNCTION "M_FUNC_trig_version_global"() |
| `PF-J1M-1295` | `public.M_TRIG_ver_trunc` | Trigger SQL | Noyau M_ (dupliqué sur J2) | `base-de-donnees/moteur/m_noyau.sql` | Sur "PT_asset_valuations" — AFTER TRUNCATE ON public."PT_asset_valuations" FOR EACH STATEMENT EXECUTE FUNCTION "M_FUNC_trig_version_… |
| `PF-J1M-1296` | `public.M_TRIG_ver_trunc` | Trigger SQL | Noyau M_ (dupliqué sur J2) | `base-de-donnees/moteur/m_noyau.sql` | Sur "PT_assets" — AFTER TRUNCATE ON public."PT_assets" FOR EACH STATEMENT EXECUTE FUNCTION "M_FUNC_trig_version_global"() |
| `PF-J1M-1297` | `public.M_TRIG_ver_trunc` | Trigger SQL | Noyau M_ (dupliqué sur J2) | `base-de-donnees/moteur/m_noyau.sql` | Sur "PT_capitalizations" — AFTER TRUNCATE ON public."PT_capitalizations" FOR EACH STATEMENT EXECUTE FUNCTION "M_FUNC_trig_version_g… |
| `PF-J1M-1298` | `public.M_TRIG_ver_trunc` | Trigger SQL | Noyau M_ (dupliqué sur J2) | `base-de-donnees/moteur/m_noyau.sql` | Sur "PT_life_goals" — AFTER TRUNCATE ON public."PT_life_goals" FOR EACH STATEMENT EXECUTE FUNCTION "M_FUNC_trig_version_global… |
| `PF-J1M-1299` | `public.M_TRIG_ver_trunc` | Trigger SQL | Noyau M_ (dupliqué sur J2) | `base-de-donnees/moteur/m_noyau.sql` | Sur "PT_patrimoines" — AFTER TRUNCATE ON public."PT_patrimoines" FOR EACH STATEMENT EXECUTE FUNCTION "M_FUNC_trig_version_globale() |
| `PF-J1M-1300` | `public.M_TRIG_ver_trunc` | Trigger SQL | Noyau M_ (dupliqué sur J2) | `base-de-donnees/moteur/m_noyau.sql` | Sur "REG_parameters" — AFTER TRUNCATE ON public."REG_parameters" FOR EACH STATEMENT EXECUTE FUNCTION "M_FUNC_trig_version_globale() |
| `PF-J1M-1301` | `public.M_TRIG_ver_trunc` | Trigger SQL | Noyau M_ (dupliqué sur J2) | `base-de-donnees/moteur/m_noyau.sql` | Sur "REG_profile_parameters" — AFTER TRUNCATE ON public."REG_profile_parameters" FOR EACH STATEMENT EXECUTE FUNCTION "M_FUNC_trig_versi… |
| `PF-J1M-1302` | `public.M_TRIG_ver_trunc` | Trigger SQL | Noyau M_ (dupliqué sur J2) | `base-de-donnees/moteur/m_noyau.sql` | Sur "REG_settings_journal" — AFTER TRUNCATE ON public."REG_settings_journal" FOR EACH STATEMENT EXECUTE FUNCTION "M_FUNC_trig_version… |
| `PF-J1M-1303` | `public.M_TRIG_ver_trunc` | Trigger SQL | Noyau M_ (dupliqué sur J2) | `base-de-donnees/moteur/m_noyau.sql` | Sur "REG_settings_rights" — AFTER TRUNCATE ON public."REG_settings_rights" FOR EACH STATEMENT EXECUTE FUNCTION "M_FUNC_trig_version_… |
| `PF-J1M-1304` | `public.M_TRIG_ver_trunc` | Trigger SQL | Noyau M_ (dupliqué sur J2) | `base-de-donnees/moteur/m_noyau.sql` | Sur "REG_settings_snapshots" — AFTER TRUNCATE ON public."REG_settings_snapshots" FOR EACH STATEMENT EXECUTE FUNCTION "M_FUNC_trig_versi… |
| `PF-J1M-1305` | `public.M_TRIG_ver_trunc` | Trigger SQL | Noyau M_ (dupliqué sur J2) | `base-de-donnees/moteur/m_noyau.sql` | Sur "SY_creation_requests" — AFTER TRUNCATE ON public."SY_creation_requests" FOR EACH STATEMENT EXECUTE FUNCTION "M_FUNC_trig_version… |
| `PF-J1M-1306` | `public.M_TRIG_ver_trunc` | Trigger SQL | Noyau M_ (dupliqué sur J2) | `base-de-donnees/moteur/m_noyau.sql` | Sur "SY_credentials" — AFTER TRUNCATE ON public."SY_credentials" FOR EACH STATEMENT EXECUTE FUNCTION "M_FUNC_trig_version_globale() |
| `PF-J1M-1307` | `public.M_TRIG_ver_trunc` | Trigger SQL | Noyau M_ (dupliqué sur J2) | `base-de-donnees/moteur/m_noyau.sql` | Sur "SY_users" — AFTER TRUNCATE ON public."SY_users" FOR EACH STATEMENT EXECUTE FUNCTION "M_FUNC_trig_version_global"() |
| `PF-J1M-1308` | `public.M_TRIG_ver_upd` | Trigger SQL | Noyau M_ (dupliqué sur J2) | `base-de-donnees/moteur/m_noyau.sql` | Sur "AA_MP_dossiers" — AFTER UPDATE ON public."AA_MP_dossiers" REFERENCING OLD TABLE AS _o NEW TABLE AS _n FOR EACH STATEMENT E… |
| `PF-J1M-1309` | `public.M_TRIG_ver_upd` | Trigger SQL | Noyau M_ (dupliqué sur J2) | `base-de-donnees/moteur/m_noyau.sql` | Sur "AA_MP_etapes" — AFTER UPDATE ON public."AA_MP_etapes" REFERENCING OLD TABLE AS _o NEW TABLE AS _n FOR EACH STATEMENT EXE… |
| `PF-J1M-1310` | `public.M_TRIG_ver_upd` | Trigger SQL | Noyau M_ (dupliqué sur J2) | `base-de-donnees/moteur/m_noyau.sql` | Sur "AA_MP_journal_projet" — AFTER UPDATE ON public."AA_MP_journal_projet" REFERENCING OLD TABLE AS _o NEW TABLE AS _n FOR EACH STATE… |
| `PF-J1M-1311` | `public.M_TRIG_ver_upd` | Trigger SQL | Noyau M_ (dupliqué sur J2) | `base-de-donnees/moteur/m_noyau.sql` | Sur "AA_MP_livrables" — AFTER UPDATE ON public."AA_MP_livrables" REFERENCING OLD TABLE AS _o NEW TABLE AS _n FOR EACH STATEMENT … |
| `PF-J1M-1312` | `public.M_TRIG_ver_upd` | Trigger SQL | Noyau M_ (dupliqué sur J2) | `base-de-donnees/moteur/m_noyau.sql` | Sur "AA_MP_problemes" — AFTER UPDATE ON public."AA_MP_problemes" REFERENCING OLD TABLE AS _o NEW TABLE AS _n FOR EACH STATEMENT … |
| `PF-J1M-1313` | `public.M_TRIG_ver_upd` | Trigger SQL | Noyau M_ (dupliqué sur J2) | `base-de-donnees/moteur/m_noyau.sql` | Sur "AA_MP_produits" — AFTER UPDATE ON public."AA_MP_produits" REFERENCING OLD TABLE AS _o NEW TABLE AS _n FOR EACH STATEMENT E… |
| `PF-J1M-1314` | `public.M_TRIG_ver_upd` | Trigger SQL | Noyau M_ (dupliqué sur J2) | `base-de-donnees/moteur/m_noyau.sql` | Sur "AA_MP_qualite" — AFTER UPDATE ON public."AA_MP_qualite" REFERENCING OLD TABLE AS _o NEW TABLE AS _n FOR EACH STATEMENT EX… |
| `PF-J1M-1315` | `public.M_TRIG_ver_upd` | Trigger SQL | Noyau M_ (dupliqué sur J2) | `base-de-donnees/moteur/m_noyau.sql` | Sur "AA_MP_ref_activites" — AFTER UPDATE ON public."AA_MP_ref_activites" REFERENCING OLD TABLE AS _o NEW TABLE AS _n FOR EACH STATEM… |
| `PF-J1M-1316` | `public.M_TRIG_ver_upd` | Trigger SQL | Noyau M_ (dupliqué sur J2) | `base-de-donnees/moteur/m_noyau.sql` | Sur "AA_MP_ref_livrables" — AFTER UPDATE ON public."AA_MP_ref_livrables" REFERENCING OLD TABLE AS _o NEW TABLE AS _n FOR EACH STATEM… |
| `PF-J1M-1317` | `public.M_TRIG_ver_upd` | Trigger SQL | Noyau M_ (dupliqué sur J2) | `base-de-donnees/moteur/m_noyau.sql` | Sur "AA_MP_ref_principes" — AFTER UPDATE ON public."AA_MP_ref_principes" REFERENCING OLD TABLE AS _o NEW TABLE AS _n FOR EACH STATEM… |
| `PF-J1M-1318` | `public.M_TRIG_ver_upd` | Trigger SQL | Noyau M_ (dupliqué sur J2) | `base-de-donnees/moteur/m_noyau.sql` | Sur "AA_MP_ref_processus" — AFTER UPDATE ON public."AA_MP_ref_processus" REFERENCING OLD TABLE AS _o NEW TABLE AS _n FOR EACH STATEM… |
| `PF-J1M-1319` | `public.M_TRIG_ver_upd` | Trigger SQL | Noyau M_ (dupliqué sur J2) | `base-de-donnees/moteur/m_noyau.sql` | Sur "AA_MP_ref_processus_livrables" — AFTER UPDATE ON public."AA_MP_ref_processus_livrables" REFERENCING OLD TABLE AS _o NEW TABLE AS _n FO… |
| `PF-J1M-1320` | `public.M_TRIG_ver_upd` | Trigger SQL | Noyau M_ (dupliqué sur J2) | `base-de-donnees/moteur/m_noyau.sql` | Sur "AA_MP_ref_regles_instanciation" — AFTER UPDATE ON public."AA_MP_ref_regles_instanciation" REFERENCING OLD TABLE AS _o NEW TABLE AS _n … |
| `PF-J1M-1321` | `public.M_TRIG_ver_upd` | Trigger SQL | Noyau M_ (dupliqué sur J2) | `base-de-donnees/moteur/m_noyau.sql` | Sur "AA_MP_ref_roles" — AFTER UPDATE ON public."AA_MP_ref_roles" REFERENCING OLD TABLE AS _o NEW TABLE AS _n FOR EACH STATEMENT … |
| `PF-J1M-1322` | `public.M_TRIG_ver_upd` | Trigger SQL | Noyau M_ (dupliqué sur J2) | `base-de-donnees/moteur/m_noyau.sql` | Sur "AA_MP_ref_theme_processus" — AFTER UPDATE ON public."AA_MP_ref_theme_processus" REFERENCING OLD TABLE AS _o NEW TABLE AS _n FOR EACH … |
| `PF-J1M-1323` | `public.M_TRIG_ver_upd` | Trigger SQL | Noyau M_ (dupliqué sur J2) | `base-de-donnees/moteur/m_noyau.sql` | Sur "AA_MP_ref_themes" — AFTER UPDATE ON public."AA_MP_ref_themes" REFERENCING OLD TABLE AS _o NEW TABLE AS _n FOR EACH STATEMENT… |
| `PF-J1M-1324` | `public.M_TRIG_ver_upd` | Trigger SQL | Noyau M_ (dupliqué sur J2) | `base-de-donnees/moteur/m_noyau.sql` | Sur "AA_MP_risques" — AFTER UPDATE ON public."AA_MP_risques" REFERENCING OLD TABLE AS _o NEW TABLE AS _n FOR EACH STATEMENT EX… |
| `PF-J1M-1325` | `public.M_TRIG_ver_upd` | Trigger SQL | Noyau M_ (dupliqué sur J2) | `base-de-donnees/moteur/m_noyau.sql` | Sur "AA_MP_roles" — AFTER UPDATE ON public."AA_MP_roles" REFERENCING OLD TABLE AS _o NEW TABLE AS _n FOR EACH STATEMENT EXEC… |
| `PF-J1M-1326` | `public.M_TRIG_ver_upd` | Trigger SQL | Noyau M_ (dupliqué sur J2) | `base-de-donnees/moteur/m_noyau.sql` | Sur "CL_bpm_compositions" — AFTER UPDATE ON public."CL_bpm_compositions" REFERENCING OLD TABLE AS _o NEW TABLE AS _n FOR EACH STATEM… |
| `PF-J1M-1327` | `public.M_TRIG_ver_upd` | Trigger SQL | Noyau M_ (dupliqué sur J2) | `base-de-donnees/moteur/m_noyau.sql` | Sur "FB_avis" — AFTER UPDATE ON public."FB_avis" REFERENCING OLD TABLE AS _o NEW TABLE AS _n FOR EACH STATEMENT EXECUTE … |
| `PF-J1M-1328` | `public.M_TRIG_ver_upd` | Trigger SQL | Noyau M_ (dupliqué sur J2) | `base-de-donnees/moteur/m_noyau.sql` | Sur "FB_jalons" — AFTER UPDATE ON public."FB_jalons" REFERENCING OLD TABLE AS _o NEW TABLE AS _n FOR EACH STATEMENT EXECUT… |
| `PF-J1M-1329` | `public.M_TRIG_ver_upd` | Trigger SQL | Noyau M_ (dupliqué sur J2) | `base-de-donnees/moteur/m_noyau.sql` | Sur "FB_lots" — AFTER UPDATE ON public."FB_lots" REFERENCING OLD TABLE AS _o NEW TABLE AS _n FOR EACH STATEMENT EXECUTE … |
| `PF-J1M-1330` | `public.M_TRIG_ver_upd` | Trigger SQL | Noyau M_ (dupliqué sur J2) | `base-de-donnees/moteur/m_noyau.sql` | Sur "FB_membres" — AFTER UPDATE ON public."FB_membres" REFERENCING OLD TABLE AS _o NEW TABLE AS _n FOR EACH STATEMENT EXECU… |
| `PF-J1M-1331` | `public.M_TRIG_ver_upd` | Trigger SQL | Noyau M_ (dupliqué sur J2) | `base-de-donnees/moteur/m_noyau.sql` | Sur "FB_options" — AFTER UPDATE ON public."FB_options" REFERENCING OLD TABLE AS _o NEW TABLE AS _n FOR EACH STATEMENT EXECU… |
| `PF-J1M-1332` | `public.M_TRIG_ver_upd` | Trigger SQL | Noyau M_ (dupliqué sur J2) | `base-de-donnees/moteur/m_noyau.sql` | Sur "FB_participants" — AFTER UPDATE ON public."FB_participants" REFERENCING OLD TABLE AS _o NEW TABLE AS _n FOR EACH STATEMENT … |
| `PF-J1M-1333` | `public.M_TRIG_ver_upd` | Trigger SQL | Noyau M_ (dupliqué sur J2) | `base-de-donnees/moteur/m_noyau.sql` | Sur "FB_photo_lignes" — AFTER UPDATE ON public."FB_photo_lignes" REFERENCING OLD TABLE AS _o NEW TABLE AS _n FOR EACH STATEMENT … |
| `PF-J1M-1334` | `public.M_TRIG_ver_upd` | Trigger SQL | Noyau M_ (dupliqué sur J2) | `base-de-donnees/moteur/m_noyau.sql` | Sur "FB_photos" — AFTER UPDATE ON public."FB_photos" REFERENCING OLD TABLE AS _o NEW TABLE AS _n FOR EACH STATEMENT EXECUT… |
| `PF-J1M-1335` | `public.M_TRIG_ver_upd` | Trigger SQL | Noyau M_ (dupliqué sur J2) | `base-de-donnees/moteur/m_noyau.sql` | Sur "FB_projets" — AFTER UPDATE ON public."FB_projets" REFERENCING OLD TABLE AS _o NEW TABLE AS _n FOR EACH STATEMENT EXECU… |
| `PF-J1M-1336` | `public.M_TRIG_ver_upd` | Trigger SQL | Noyau M_ (dupliqué sur J2) | `base-de-donnees/moteur/m_noyau.sql` | Sur "FB_sujets" — AFTER UPDATE ON public."FB_sujets" REFERENCING OLD TABLE AS _o NEW TABLE AS _n FOR EACH STATEMENT EXECUT… |
| `PF-J1M-1337` | `public.M_TRIG_ver_upd` | Trigger SQL | Noyau M_ (dupliqué sur J2) | `base-de-donnees/moteur/m_noyau.sql` | Sur "FB_votes" — AFTER UPDATE ON public."FB_votes" REFERENCING OLD TABLE AS _o NEW TABLE AS _n FOR EACH STATEMENT EXECUTE… |
| `PF-J1M-1338` | `public.M_TRIG_ver_upd` | Trigger SQL | Noyau M_ (dupliqué sur J2) | `base-de-donnees/moteur/m_noyau.sql` | Sur "MB_budget_closure_dues" — AFTER UPDATE ON public."MB_budget_closure_dues" REFERENCING OLD TABLE AS _o NEW TABLE AS _n FOR EACH STA… |
| `PF-J1M-1339` | `public.M_TRIG_ver_upd` | Trigger SQL | Noyau M_ (dupliqué sur J2) | `base-de-donnees/moteur/m_noyau.sql` | Sur "MB_budget_participants" — AFTER UPDATE ON public."MB_budget_participants" REFERENCING OLD TABLE AS _o NEW TABLE AS _n FOR EACH STA… |
| `PF-J1M-1340` | `public.M_TRIG_ver_upd` | Trigger SQL | Noyau M_ (dupliqué sur J2) | `base-de-donnees/moteur/m_noyau.sql` | Sur "MB_budget_shares" — AFTER UPDATE ON public."MB_budget_shares" REFERENCING OLD TABLE AS _o NEW TABLE AS _n FOR EACH STATEMENT… |
| `PF-J1M-1341` | `public.M_TRIG_ver_upd` | Trigger SQL | Noyau M_ (dupliqué sur J2) | `base-de-donnees/moteur/m_noyau.sql` | Sur "MB_budgets" — AFTER UPDATE ON public."MB_budgets" REFERENCING OLD TABLE AS _o NEW TABLE AS _n FOR EACH STATEMENT EXECU… |
| `PF-J1M-1342` | `public.M_TRIG_ver_upd` | Trigger SQL | Noyau M_ (dupliqué sur J2) | `base-de-donnees/moteur/m_noyau.sql` | Sur "MB_charge_categories" — AFTER UPDATE ON public."MB_charge_categories" REFERENCING OLD TABLE AS _o NEW TABLE AS _n FOR EACH STATE… |
| `PF-J1M-1343` | `public.M_TRIG_ver_upd` | Trigger SQL | Noyau M_ (dupliqué sur J2) | `base-de-donnees/moteur/m_noyau.sql` | Sur "MB_cost_centers" — AFTER UPDATE ON public."MB_cost_centers" REFERENCING OLD TABLE AS _o NEW TABLE AS _n FOR EACH STATEMENT … |
| `PF-J1M-1344` | `public.M_TRIG_ver_upd` | Trigger SQL | Noyau M_ (dupliqué sur J2) | `base-de-donnees/moteur/m_noyau.sql` | Sur "MB_operation_attachments" — AFTER UPDATE ON public."MB_operation_attachments" REFERENCING OLD TABLE AS _o NEW TABLE AS _n FOR EACH S… |
| `PF-J1M-1345` | `public.M_TRIG_ver_upd` | Trigger SQL | Noyau M_ (dupliqué sur J2) | `base-de-donnees/moteur/m_noyau.sql` | Sur "MB_recurrences" — AFTER UPDATE ON public."MB_recurrences" REFERENCING OLD TABLE AS _o NEW TABLE AS _n FOR EACH STATEMENT E… |
| `PF-J1M-1346` | `public.M_TRIG_ver_upd` | Trigger SQL | Noyau M_ (dupliqué sur J2) | `base-de-donnees/moteur/m_noyau.sql` | Sur "MP_core_projects" — AFTER UPDATE ON public."MP_core_projects" REFERENCING OLD TABLE AS _o NEW TABLE AS _n FOR EACH STATEMENT… |
| `PF-J1M-1347` | `public.M_TRIG_ver_upd` | Trigger SQL | Noyau M_ (dupliqué sur J2) | `base-de-donnees/moteur/m_noyau.sql` | Sur "MP_tasks" — AFTER UPDATE ON public."MP_tasks" REFERENCING OLD TABLE AS _o NEW TABLE AS _n FOR EACH STATEMENT EXECUTE… |
| `PF-J1M-1348` | `public.M_TRIG_ver_upd` | Trigger SQL | Noyau M_ (dupliqué sur J2) | `base-de-donnees/moteur/m_noyau.sql` | Sur "MQ_operations" — AFTER UPDATE ON public."MQ_operations" REFERENCING OLD TABLE AS _o NEW TABLE AS _n FOR EACH STATEMENT EX… |
| `PF-J1M-1349` | `public.M_TRIG_ver_upd` | Trigger SQL | Noyau M_ (dupliqué sur J2) | `base-de-donnees/moteur/m_noyau.sql` | Sur "M_budget_caps" — AFTER UPDATE ON public."M_budget_caps" REFERENCING OLD TABLE AS _o NEW TABLE AS _n FOR EACH STATEMENT EX… |
| `PF-J1M-1350` | `public.M_TRIG_ver_upd` | Trigger SQL | Noyau M_ (dupliqué sur J2) | `base-de-donnees/moteur/m_noyau.sql` | Sur "M_calendar_preferences" — AFTER UPDATE ON public."M_calendar_preferences" REFERENCING OLD TABLE AS _o NEW TABLE AS _n FOR EACH STA… |
| `PF-J1M-1351` | `public.M_TRIG_ver_upd` | Trigger SQL | Noyau M_ (dupliqué sur J2) | `base-de-donnees/moteur/m_noyau.sql` | Sur "M_closing_decisions" — AFTER UPDATE ON public."M_closing_decisions" REFERENCING OLD TABLE AS _o NEW TABLE AS _n FOR EACH STATEM… |
| `PF-J1M-1352` | `public.M_TRIG_ver_upd` | Trigger SQL | Noyau M_ (dupliqué sur J2) | `base-de-donnees/moteur/m_noyau.sql` | Sur "M_closures" — AFTER UPDATE ON public."M_closures" REFERENCING OLD TABLE AS _o NEW TABLE AS _n FOR EACH STATEMENT EXECU… |
| `PF-J1M-1353` | `public.M_TRIG_ver_upd` | Trigger SQL | Noyau M_ (dupliqué sur J2) | `base-de-donnees/moteur/m_noyau.sql` | Sur "M_cycle_links" — AFTER UPDATE ON public."M_cycle_links" REFERENCING OLD TABLE AS _o NEW TABLE AS _n FOR EACH STATEMENT EX… |
| `PF-J1M-1354` | `public.M_TRIG_ver_upd` | Trigger SQL | Noyau M_ (dupliqué sur J2) | `base-de-donnees/moteur/m_noyau.sql` | Sur "M_cycles" — AFTER UPDATE ON public."M_cycles" REFERENCING OLD TABLE AS _o NEW TABLE AS _n FOR EACH STATEMENT EXECUTE… |
| `PF-J1M-1355` | `public.M_TRIG_ver_upd` | Trigger SQL | Noyau M_ (dupliqué sur J2) | `base-de-donnees/moteur/m_noyau.sql` | Sur "M_envelope_overruns" — AFTER UPDATE ON public."M_envelope_overruns" REFERENCING OLD TABLE AS _o NEW TABLE AS _n FOR EACH STATEM… |
| `PF-J1M-1356` | `public.M_TRIG_ver_upd` | Trigger SQL | Noyau M_ (dupliqué sur J2) | `base-de-donnees/moteur/m_noyau.sql` | Sur "M_envelope_requests" — AFTER UPDATE ON public."M_envelope_requests" REFERENCING OLD TABLE AS _o NEW TABLE AS _n FOR EACH STATEM… |
| `PF-J1M-1357` | `public.M_TRIG_ver_upd` | Trigger SQL | Noyau M_ (dupliqué sur J2) | `base-de-donnees/moteur/m_noyau.sql` | Sur "M_envelope_returns" — AFTER UPDATE ON public."M_envelope_returns" REFERENCING OLD TABLE AS _o NEW TABLE AS _n FOR EACH STATEME… |
| `PF-J1M-1358` | `public.M_TRIG_ver_upd` | Trigger SQL | Noyau M_ (dupliqué sur J2) | `base-de-donnees/moteur/m_noyau.sql` | Sur "M_envelopes" — AFTER UPDATE ON public."M_envelopes" REFERENCING OLD TABLE AS _o NEW TABLE AS _n FOR EACH STATEMENT EXEC… |
| `PF-J1M-1359` | `public.M_TRIG_ver_upd` | Trigger SQL | Noyau M_ (dupliqué sur J2) | `base-de-donnees/moteur/m_noyau.sql` | Sur "M_objet_meta" — AFTER UPDATE ON public."M_objet_meta" REFERENCING OLD TABLE AS _o NEW TABLE AS _n FOR EACH STATEMENT EXE… |
| `PF-J1M-1360` | `public.M_TRIG_ver_upd` | Trigger SQL | Noyau M_ (dupliqué sur J2) | `base-de-donnees/moteur/m_noyau.sql` | Sur "M_snapshot_items" — AFTER UPDATE ON public."M_snapshot_items" REFERENCING OLD TABLE AS _o NEW TABLE AS _n FOR EACH STATEMENT… |
| `PF-J1M-1361` | `public.M_TRIG_ver_upd` | Trigger SQL | Noyau M_ (dupliqué sur J2) | `base-de-donnees/moteur/m_noyau.sql` | Sur "M_snapshots" — AFTER UPDATE ON public."M_snapshots" REFERENCING OLD TABLE AS _o NEW TABLE AS _n FOR EACH STATEMENT EXEC… |
| `PF-J1M-1362` | `public.M_TRIG_ver_upd` | Trigger SQL | Noyau M_ (dupliqué sur J2) | `base-de-donnees/moteur/m_noyau.sql` | Sur "PT_asset_valuations" — AFTER UPDATE ON public."PT_asset_valuations" REFERENCING OLD TABLE AS _o NEW TABLE AS _n FOR EACH STATEM… |
| `PF-J1M-1363` | `public.M_TRIG_ver_upd` | Trigger SQL | Noyau M_ (dupliqué sur J2) | `base-de-donnees/moteur/m_noyau.sql` | Sur "PT_assets" — AFTER UPDATE ON public."PT_assets" REFERENCING OLD TABLE AS _o NEW TABLE AS _n FOR EACH STATEMENT EXECUT… |
| `PF-J1M-1364` | `public.M_TRIG_ver_upd` | Trigger SQL | Noyau M_ (dupliqué sur J2) | `base-de-donnees/moteur/m_noyau.sql` | Sur "PT_capitalizations" — AFTER UPDATE ON public."PT_capitalizations" REFERENCING OLD TABLE AS _o NEW TABLE AS _n FOR EACH STATEME… |
| `PF-J1M-1365` | `public.M_TRIG_ver_upd` | Trigger SQL | Noyau M_ (dupliqué sur J2) | `base-de-donnees/moteur/m_noyau.sql` | Sur "PT_life_goals" — AFTER UPDATE ON public."PT_life_goals" REFERENCING OLD TABLE AS _o NEW TABLE AS _n FOR EACH STATEMENT EX… |
| `PF-J1M-1366` | `public.M_TRIG_ver_upd` | Trigger SQL | Noyau M_ (dupliqué sur J2) | `base-de-donnees/moteur/m_noyau.sql` | Sur "PT_patrimoines" — AFTER UPDATE ON public."PT_patrimoines" REFERENCING OLD TABLE AS _o NEW TABLE AS _n FOR EACH STATEMENT E… |
| `PF-J1M-1367` | `public.M_TRIG_ver_upd` | Trigger SQL | Noyau M_ (dupliqué sur J2) | `base-de-donnees/moteur/m_noyau.sql` | Sur "REG_parameters" — AFTER UPDATE ON public."REG_parameters" REFERENCING OLD TABLE AS _o NEW TABLE AS _n FOR EACH STATEMENT E… |
| `PF-J1M-1368` | `public.M_TRIG_ver_upd` | Trigger SQL | Noyau M_ (dupliqué sur J2) | `base-de-donnees/moteur/m_noyau.sql` | Sur "REG_profile_parameters" — AFTER UPDATE ON public."REG_profile_parameters" REFERENCING OLD TABLE AS _o NEW TABLE AS _n FOR EACH STA… |
| `PF-J1M-1369` | `public.M_TRIG_ver_upd` | Trigger SQL | Noyau M_ (dupliqué sur J2) | `base-de-donnees/moteur/m_noyau.sql` | Sur "REG_settings_journal" — AFTER UPDATE ON public."REG_settings_journal" REFERENCING OLD TABLE AS _o NEW TABLE AS _n FOR EACH STATE… |
| `PF-J1M-1370` | `public.M_TRIG_ver_upd` | Trigger SQL | Noyau M_ (dupliqué sur J2) | `base-de-donnees/moteur/m_noyau.sql` | Sur "REG_settings_rights" — AFTER UPDATE ON public."REG_settings_rights" REFERENCING OLD TABLE AS _o NEW TABLE AS _n FOR EACH STATEM… |
| `PF-J1M-1371` | `public.M_TRIG_ver_upd` | Trigger SQL | Noyau M_ (dupliqué sur J2) | `base-de-donnees/moteur/m_noyau.sql` | Sur "REG_settings_snapshots" — AFTER UPDATE ON public."REG_settings_snapshots" REFERENCING OLD TABLE AS _o NEW TABLE AS _n FOR EACH STA… |
| `PF-J1M-1372` | `public.M_TRIG_ver_upd` | Trigger SQL | Noyau M_ (dupliqué sur J2) | `base-de-donnees/moteur/m_noyau.sql` | Sur "SY_creation_requests" — AFTER UPDATE ON public."SY_creation_requests" REFERENCING OLD TABLE AS _o NEW TABLE AS _n FOR EACH STATE… |
| `PF-J1M-1373` | `public.M_TRIG_ver_upd` | Trigger SQL | Noyau M_ (dupliqué sur J2) | `base-de-donnees/moteur/m_noyau.sql` | Sur "SY_credentials" — AFTER UPDATE ON public."SY_credentials" REFERENCING OLD TABLE AS _o NEW TABLE AS _n FOR EACH STATEMENT E… |
| `PF-J1M-1374` | `public.M_TRIG_ver_upd` | Trigger SQL | Noyau M_ (dupliqué sur J2) | `base-de-donnees/moteur/m_noyau.sql` | Sur "SY_users" — AFTER UPDATE ON public."SY_users" REFERENCING OLD TABLE AS _o NEW TABLE AS _n FOR EACH STATEMENT EXECUTE… |
| `PF-J1M-1375` | `public.TRIG_AFT_FN_miroir_abandons` | Trigger SQL | Socle Jambe 1 (greffé sur J2) | `base-de-donnees/moteur/m_noyau.sql` | Sur "M_envelope_abandonments" — AFTER INSERT OR DELETE OR UPDATE ON public."M_envelope_abandonments" FOR EACH ROW EXECUTE FUNCTION "FUNC… |
| `PF-J1M-1376` | `public.TRIG_AFT_FN_miroir_demandes` | Trigger SQL | Socle Jambe 1 (greffé sur J2) | `base-de-donnees/moteur/m_noyau.sql` | Sur "M_envelope_requests" — AFTER INSERT OR DELETE OR UPDATE ON public."M_envelope_requests" FOR EACH ROW EXECUTE FUNCTION "FUNC_FN_… |
| `PF-J1M-1377` | `public.TRIG_AFT_FN_miroir_depassements` | Trigger SQL | Socle Jambe 1 (greffé sur J2) | `base-de-donnees/moteur/m_noyau.sql` | Sur "M_envelope_overruns" — AFTER INSERT OR DELETE OR UPDATE ON public."M_envelope_overruns" FOR EACH ROW EXECUTE FUNCTION "FUNC_FN_… |
| `PF-J1M-1378` | `public.TRIG_AFT_FN_miroir_enveloppes` | Trigger SQL | Socle Jambe 1 (greffé sur J2) | `base-de-donnees/moteur/m_noyau.sql` | Sur "M_envelopes" — AFTER INSERT OR DELETE OR UPDATE ON public."M_envelopes" FOR EACH ROW EXECUTE FUNCTION "FUNC_FN_trig_mir… |
| `PF-J1M-1379` | `public.TRIG_AFT_FN_miroir_regles` | Trigger SQL | Socle Jambe 1 (greffé sur J2) | `base-de-donnees/moteur/m_noyau.sql` | Sur "FN_envelope_rules" — AFTER INSERT OR DELETE OR UPDATE ON public."FN_envelope_rules" FOR EACH ROW EXECUTE FUNCTION "FUNC_FN_tr… |
| `PF-J1M-1380` | `public.TRIG_AFT_FN_miroir_retours` | Trigger SQL | Socle Jambe 1 (greffé sur J2) | `base-de-donnees/moteur/m_noyau.sql` | Sur "M_envelope_returns" — AFTER INSERT OR DELETE OR UPDATE ON public."M_envelope_returns" FOR EACH ROW EXECUTE FUNCTION "FUNC_FN_t… |
| `PF-J1M-1381` | `public.TRIG_AFT_FN_miroir_sources` | Trigger SQL | Socle Jambe 1 (greffé sur J2) | `base-de-donnees/moteur/m_noyau.sql` | Sur "M_envelope_sources" — AFTER INSERT OR DELETE OR UPDATE ON public."M_envelope_sources" FOR EACH ROW EXECUTE FUNCTION "FUNC_FN_t… |
| `PF-J1M-1382` | `public.TRIG_AFT_FN_miroir_trunc_abandons` | Trigger SQL | Socle Jambe 1 (greffé sur J2) | `base-de-donnees/moteur/m_noyau.sql` | Sur "M_envelope_abandonments" — AFTER TRUNCATE ON public."M_envelope_abandonments" FOR EACH STATEMENT EXECUTE FUNCTION "FUNC_FN_trig_mir… |
| `PF-J1M-1383` | `public.TRIG_AFT_FN_miroir_trunc_demandes` | Trigger SQL | Socle Jambe 1 (greffé sur J2) | `base-de-donnees/moteur/m_noyau.sql` | Sur "M_envelope_requests" — AFTER TRUNCATE ON public."M_envelope_requests" FOR EACH STATEMENT EXECUTE FUNCTION "FUNC_FN_trig_miroir_… |
| `PF-J1M-1384` | `public.TRIG_AFT_FN_miroir_trunc_depassements` | Trigger SQL | Socle Jambe 1 (greffé sur J2) | `base-de-donnees/moteur/m_noyau.sql` | Sur "M_envelope_overruns" — AFTER TRUNCATE ON public."M_envelope_overruns" FOR EACH STATEMENT EXECUTE FUNCTION "FUNC_FN_trig_miroir_… |
| `PF-J1M-1385` | `public.TRIG_AFT_FN_miroir_trunc_enveloppes` | Trigger SQL | Socle Jambe 1 (greffé sur J2) | `base-de-donnees/moteur/m_noyau.sql` | Sur "M_envelopes" — AFTER TRUNCATE ON public."M_envelopes" FOR EACH STATEMENT EXECUTE FUNCTION "FUNC_FN_trig_miroir_truncate… |
| `PF-J1M-1386` | `public.TRIG_AFT_FN_miroir_trunc_regles` | Trigger SQL | Socle Jambe 1 (greffé sur J2) | `base-de-donnees/moteur/m_noyau.sql` | Sur "FN_envelope_rules" — AFTER TRUNCATE ON public."FN_envelope_rules" FOR EACH STATEMENT EXECUTE FUNCTION "FUNC_FN_trig_miroir_tr… |
| `PF-J1M-1387` | `public.TRIG_AFT_FN_miroir_trunc_retours` | Trigger SQL | Socle Jambe 1 (greffé sur J2) | `base-de-donnees/moteur/m_noyau.sql` | Sur "M_envelope_returns" — AFTER TRUNCATE ON public."M_envelope_returns" FOR EACH STATEMENT EXECUTE FUNCTION "FUNC_FN_trig_miroir_t… |
| `PF-J1M-1388` | `public.TRIG_AFT_FN_miroir_trunc_sources` | Trigger SQL | Socle Jambe 1 (greffé sur J2) | `base-de-donnees/moteur/m_noyau.sql` | Sur "M_envelope_sources" — AFTER TRUNCATE ON public."M_envelope_sources" FOR EACH STATEMENT EXECUTE FUNCTION "FUNC_FN_trig_miroir_t… |
| `PF-J1M-1389` | `public.TRIG_AFT_FN_recompile_formules` | Trigger SQL | Socle Jambe 1 (greffé sur J2) | `base-de-donnees/moteur/m_noyau.sql` | Sur "M_formules" — AFTER INSERT OR DELETE OR UPDATE ON public."M_formules" FOR EACH STATEMENT EXECUTE FUNCTION "FUNC_FN_tri… |
| `PF-J1M-1390` | `public.TRIG_AFT_FN_recompile_reg_formules` | Trigger SQL | Socle Jambe 1 (greffé sur J2) | `base-de-donnees/moteur/m_noyau.sql` | Sur "REG_parameters" — AFTER INSERT OR DELETE OR UPDATE ON public."REG_parameters" FOR EACH STATEMENT EXECUTE FUNCTION "FUNC_FN… |

### 3.18 SQL · Index nommés (hors PK) (167)

| Clé Pivot | Nom de l’objet / fonction | Nature | Portée & Réutilisation | Fichier code / SQL | Signature / Rôle |
| :--- | :--- | :--- | :--- | :--- | :--- |
| `PF-J1M-1391` | `public.AA_MP_dossiers_projectId` | Index SQL | Socle Jambe 1 (greffé sur J2) | `base-de-donnees/moteur/m_installer.mjs` | Index sur "AA_MP_dossiers" |
| `PF-J1M-1392` | `public.AA_MP_dossiers_user` | Index SQL | Socle Jambe 1 (greffé sur J2) | `base-de-donnees/moteur/m_installer.mjs` | Index sur "AA_MP_dossiers" |
| `PF-J1M-1393` | `public.AA_MP_etapes_user` | Index SQL | Socle Jambe 1 (greffé sur J2) | `base-de-donnees/moteur/m_installer.mjs` | Index sur "AA_MP_etapes" |
| `PF-J1M-1394` | `public.AA_MP_journal_projet_user` | Index SQL | Socle Jambe 1 (greffé sur J2) | `base-de-donnees/moteur/m_installer.mjs` | Index sur "AA_MP_journal_projet" |
| `PF-J1M-1395` | `public.AA_MP_livrables_user` | Index SQL | Socle Jambe 1 (greffé sur J2) | `base-de-donnees/moteur/m_installer.mjs` | Index sur "AA_MP_livrables" |
| `PF-J1M-1396` | `public.AA_MP_problemes_user` | Index SQL | Socle Jambe 1 (greffé sur J2) | `base-de-donnees/moteur/m_installer.mjs` | Index sur "AA_MP_problemes" |
| `PF-J1M-1397` | `public.AA_MP_produits_user` | Index SQL | Socle Jambe 1 (greffé sur J2) | `base-de-donnees/moteur/m_installer.mjs` | Index sur "AA_MP_produits" |
| `PF-J1M-1398` | `public.AA_MP_qualite_user` | Index SQL | Socle Jambe 1 (greffé sur J2) | `base-de-donnees/moteur/m_installer.mjs` | Index sur "AA_MP_qualite" |
| `PF-J1M-1399` | `public.AA_MP_ref_activites_user` | Index SQL | Socle Jambe 1 (greffé sur J2) | `base-de-donnees/moteur/m_installer.mjs` | Index sur "AA_MP_ref_activites" |
| `PF-J1M-1400` | `public.AA_MP_ref_livrables_user` | Index SQL | Socle Jambe 1 (greffé sur J2) | `base-de-donnees/moteur/m_installer.mjs` | Index sur "AA_MP_ref_livrables" |
| `PF-J1M-1401` | `public.AA_MP_ref_principes_user` | Index SQL | Socle Jambe 1 (greffé sur J2) | `base-de-donnees/moteur/m_installer.mjs` | Index sur "AA_MP_ref_principes" |
| `PF-J1M-1402` | `public.AA_MP_ref_processus_livrables_user` | Index SQL | Socle Jambe 1 (greffé sur J2) | `base-de-donnees/moteur/m_installer.mjs` | Index sur "AA_MP_ref_processus_livrables" |
| `PF-J1M-1403` | `public.AA_MP_ref_processus_user` | Index SQL | Socle Jambe 1 (greffé sur J2) | `base-de-donnees/moteur/m_installer.mjs` | Index sur "AA_MP_ref_processus" |
| `PF-J1M-1404` | `public.AA_MP_ref_regles_instanciation_user` | Index SQL | Socle Jambe 1 (greffé sur J2) | `base-de-donnees/moteur/m_installer.mjs` | Index sur "AA_MP_ref_regles_instanciation" |
| `PF-J1M-1405` | `public.AA_MP_ref_roles_user` | Index SQL | Socle Jambe 1 (greffé sur J2) | `base-de-donnees/moteur/m_installer.mjs` | Index sur "AA_MP_ref_roles" |
| `PF-J1M-1406` | `public.AA_MP_ref_theme_processus_user` | Index SQL | Socle Jambe 1 (greffé sur J2) | `base-de-donnees/moteur/m_installer.mjs` | Index sur "AA_MP_ref_theme_processus" |
| `PF-J1M-1407` | `public.AA_MP_ref_themes_user` | Index SQL | Socle Jambe 1 (greffé sur J2) | `base-de-donnees/moteur/m_installer.mjs` | Index sur "AA_MP_ref_themes" |
| `PF-J1M-1408` | `public.AA_MP_risques_user` | Index SQL | Socle Jambe 1 (greffé sur J2) | `base-de-donnees/moteur/m_installer.mjs` | Index sur "AA_MP_risques" |
| `PF-J1M-1409` | `public.AA_MP_roles_user` | Index SQL | Socle Jambe 1 (greffé sur J2) | `base-de-donnees/moteur/m_installer.mjs` | Index sur "AA_MP_roles" |
| `PF-J1M-1410` | `public.CL_bpm_compositions_user` | Index SQL | Socle Jambe 1 (greffé sur J2) | `base-de-donnees/moteur/m_installer.mjs` | Index sur "CL_bpm_compositions" |
| `PF-J1M-1411` | `public.CL_bpm_compositions_user_uniq` | Index SQL | Socle Jambe 1 (greffé sur J2) | `base-de-donnees/moteur/m_installer.mjs` | Index sur "CL_bpm_compositions" |
| `PF-J1M-1412` | `public.FB_avis_uniq` | Index SQL | Spécifique Jambe 1 (Apps démo) | `base-de-donnees/moteur/m_installer.mjs` | Index sur "FB_avis" |
| `PF-J1M-1413` | `public.FB_avis_user` | Index SQL | Spécifique Jambe 1 (Apps démo) | `base-de-donnees/moteur/m_installer.mjs` | Index sur "FB_avis" |
| `PF-J1M-1414` | `public.FB_jalons_projetId` | Index SQL | Spécifique Jambe 1 (Apps démo) | `base-de-donnees/moteur/m_installer.mjs` | Index sur "FB_jalons" |
| `PF-J1M-1415` | `public.FB_jalons_user` | Index SQL | Spécifique Jambe 1 (Apps démo) | `base-de-donnees/moteur/m_installer.mjs` | Index sur "FB_jalons" |
| `PF-J1M-1416` | `public.FB_lots_projetId` | Index SQL | Spécifique Jambe 1 (Apps démo) | `base-de-donnees/moteur/m_installer.mjs` | Index sur "FB_lots" |
| `PF-J1M-1417` | `public.FB_lots_user` | Index SQL | Spécifique Jambe 1 (Apps démo) | `base-de-donnees/moteur/m_installer.mjs` | Index sur "FB_lots" |
| `PF-J1M-1418` | `public.FB_membres_participant_uniq` | Index SQL | Spécifique Jambe 1 (Apps démo) | `base-de-donnees/moteur/m_installer.mjs` | Index sur "FB_membres" |
| `PF-J1M-1419` | `public.FB_membres_user` | Index SQL | Spécifique Jambe 1 (Apps démo) | `base-de-donnees/moteur/m_installer.mjs` | Index sur "FB_membres" |
| `PF-J1M-1420` | `public.FB_options_sujetId` | Index SQL | Spécifique Jambe 1 (Apps démo) | `base-de-donnees/moteur/m_installer.mjs` | Index sur "FB_options" |
| `PF-J1M-1421` | `public.FB_options_user` | Index SQL | Spécifique Jambe 1 (Apps démo) | `base-de-donnees/moteur/m_installer.mjs` | Index sur "FB_options" |
| `PF-J1M-1422` | `public.FB_participants_uniq` | Index SQL | Spécifique Jambe 1 (Apps démo) | `base-de-donnees/moteur/m_installer.mjs` | Index sur "FB_participants" |
| `PF-J1M-1423` | `public.FB_participants_user` | Index SQL | Spécifique Jambe 1 (Apps démo) | `base-de-donnees/moteur/m_installer.mjs` | Index sur "FB_participants" |
| `PF-J1M-1424` | `public.FB_photo_lignes_uniq` | Index SQL | Spécifique Jambe 1 (Apps démo) | `base-de-donnees/moteur/m_installer.mjs` | Index sur "FB_photo_lignes" |
| `PF-J1M-1425` | `public.FB_photo_lignes_user` | Index SQL | Spécifique Jambe 1 (Apps démo) | `base-de-donnees/moteur/m_installer.mjs` | Index sur "FB_photo_lignes" |
| `PF-J1M-1426` | `public.FB_photos_cloture_uniq` | Index SQL | Spécifique Jambe 1 (Apps démo) | `base-de-donnees/moteur/m_installer.mjs` | Index sur "FB_photos" |
| `PF-J1M-1427` | `public.FB_photos_user` | Index SQL | Spécifique Jambe 1 (Apps démo) | `base-de-donnees/moteur/m_installer.mjs` | Index sur "FB_photos" |
| `PF-J1M-1428` | `public.FB_projets_envelopeId_uniq` | Index SQL | Spécifique Jambe 1 (Apps démo) | `base-de-donnees/moteur/m_installer.mjs` | Index sur "FB_projets" |
| `PF-J1M-1429` | `public.FB_projets_user` | Index SQL | Spécifique Jambe 1 (Apps démo) | `base-de-donnees/moteur/m_installer.mjs` | Index sur "FB_projets" |
| `PF-J1M-1430` | `public.FB_sujets_projetId` | Index SQL | Spécifique Jambe 1 (Apps démo) | `base-de-donnees/moteur/m_installer.mjs` | Index sur "FB_sujets" |
| `PF-J1M-1431` | `public.FB_sujets_user` | Index SQL | Spécifique Jambe 1 (Apps démo) | `base-de-donnees/moteur/m_installer.mjs` | Index sur "FB_sujets" |
| `PF-J1M-1432` | `public.FB_votes_sujetId` | Index SQL | Spécifique Jambe 1 (Apps démo) | `base-de-donnees/moteur/m_installer.mjs` | Index sur "FB_votes" |
| `PF-J1M-1433` | `public.FB_votes_uniq` | Index SQL | Spécifique Jambe 1 (Apps démo) | `base-de-donnees/moteur/m_installer.mjs` | Index sur "FB_votes" |
| `PF-J1M-1434` | `public.FB_votes_user` | Index SQL | Spécifique Jambe 1 (Apps démo) | `base-de-donnees/moteur/m_installer.mjs` | Index sur "FB_votes" |
| `PF-J1M-1435` | `public.M_app_group_members_app` | Index SQL | Noyau M_ (dupliqué sur J2) | `base-de-donnees/moteur/m_tables.mjs` | Index sur "M_app_group_members" |
| `PF-J1M-1436` | `public.M_app_module_params_module` | Index SQL | Noyau M_ (dupliqué sur J2) | `base-de-donnees/moteur/m_tables.mjs` | Index sur "M_app_module_params" |
| `PF-J1M-1437` | `public.M_app_signatures_appId_key` | Index SQL | Noyau M_ (dupliqué sur J2) | `base-de-donnees/moteur/m_tables.mjs` | Index sur "M_app_signatures" |
| `PF-J1M-1438` | `public.M_budget_caps_budget_ref_uniq` | Index SQL | Noyau M_ (dupliqué sur J2) | `base-de-donnees/moteur/m_tables.mjs` | Index sur "M_budget_caps" |
| `PF-J1M-1439` | `public.M_budget_caps_user` | Index SQL | Noyau M_ (dupliqué sur J2) | `base-de-donnees/moteur/m_tables.mjs` | Index sur "M_budget_caps" |
| `PF-J1M-1440` | `public.M_calendar_preferences_user` | Index SQL | Noyau M_ (dupliqué sur J2) | `base-de-donnees/moteur/m_tables.mjs` | Index sur "M_calendar_preferences" |
| `PF-J1M-1441` | `public.M_closing_decisions_link_period_point_uniq` | Index SQL | Noyau M_ (dupliqué sur J2) | `base-de-donnees/moteur/m_tables.mjs` | Index sur "M_closing_decisions" |
| `PF-J1M-1442` | `public.M_closing_decisions_user` | Index SQL | Noyau M_ (dupliqué sur J2) | `base-de-donnees/moteur/m_tables.mjs` | Index sur "M_closing_decisions" |
| `PF-J1M-1443` | `public.M_closures_link_period_uniq` | Index SQL | Noyau M_ (dupliqué sur J2) | `base-de-donnees/moteur/m_tables.mjs` | Index sur "M_closures" |
| `PF-J1M-1444` | `public.M_closures_user` | Index SQL | Noyau M_ (dupliqué sur J2) | `base-de-donnees/moteur/m_tables.mjs` | Index sur "M_closures" |
| `PF-J1M-1445` | `public.M_cycle_links_budget_uniq` | Index SQL | Noyau M_ (dupliqué sur J2) | `base-de-donnees/moteur/m_tables.mjs` | Index sur "M_cycle_links" |
| `PF-J1M-1446` | `public.M_cycle_links_user` | Index SQL | Noyau M_ (dupliqué sur J2) | `base-de-donnees/moteur/m_tables.mjs` | Index sur "M_cycle_links" |
| `PF-J1M-1447` | `public.M_cycles_link_period_uniq` | Index SQL | Noyau M_ (dupliqué sur J2) | `base-de-donnees/moteur/m_tables.mjs` | Index sur "M_cycles" |
| `PF-J1M-1448` | `public.M_cycles_user` | Index SQL | Noyau M_ (dupliqué sur J2) | `base-de-donnees/moteur/m_tables.mjs` | Index sur "M_cycles" |
| `PF-J1M-1449` | `public.M_details_detail_table_key` | Index SQL | Noyau M_ (dupliqué sur J2) | `base-de-donnees/moteur/m_tables.mjs` | Index sur "M_details" |
| `PF-J1M-1450` | `public.M_diagnostics_domaine_priorite_key` | Index SQL | Noyau M_ (dupliqué sur J2) | `base-de-donnees/moteur/m_tables.mjs` | Index sur "M_diagnostics" |
| `PF-J1M-1451` | `public.M_envelope_overruns_envelopeId` | Index SQL | Noyau M_ (dupliqué sur J2) | `base-de-donnees/moteur/m_tables.mjs` | Index sur "M_envelope_overruns" |
| `PF-J1M-1452` | `public.M_envelope_overruns_pending_uniq` | Index SQL | Noyau M_ (dupliqué sur J2) | `base-de-donnees/moteur/m_tables.mjs` | Index sur "M_envelope_overruns" |
| `PF-J1M-1453` | `public.M_envelope_overruns_requestId` | Index SQL | Noyau M_ (dupliqué sur J2) | `base-de-donnees/moteur/m_tables.mjs` | Index sur "M_envelope_overruns" |
| `PF-J1M-1454` | `public.M_envelope_overruns_user` | Index SQL | Noyau M_ (dupliqué sur J2) | `base-de-donnees/moteur/m_tables.mjs` | Index sur "M_envelope_overruns" |
| `PF-J1M-1455` | `public.M_envelope_requests_envelopeId` | Index SQL | Noyau M_ (dupliqué sur J2) | `base-de-donnees/moteur/m_tables.mjs` | Index sur "M_envelope_requests" |
| `PF-J1M-1456` | `public.M_envelope_requests_open_uniq` | Index SQL | Noyau M_ (dupliqué sur J2) | `base-de-donnees/moteur/m_tables.mjs` | Index sur "M_envelope_requests" |
| `PF-J1M-1457` | `public.M_envelope_requests_overrunId` | Index SQL | Noyau M_ (dupliqué sur J2) | `base-de-donnees/moteur/m_tables.mjs` | Index sur "M_envelope_requests" |
| `PF-J1M-1458` | `public.M_envelope_requests_user` | Index SQL | Noyau M_ (dupliqué sur J2) | `base-de-donnees/moteur/m_tables.mjs` | Index sur "M_envelope_requests" |
| `PF-J1M-1459` | `public.M_envelope_returns_source_uniq` | Index SQL | Noyau M_ (dupliqué sur J2) | `base-de-donnees/moteur/m_tables.mjs` | Index sur "M_envelope_returns" |
| `PF-J1M-1460` | `public.M_envelope_returns_user` | Index SQL | Noyau M_ (dupliqué sur J2) | `base-de-donnees/moteur/m_tables.mjs` | Index sur "M_envelope_returns" |
| `PF-J1M-1461` | `public.M_envelopes_funderId` | Index SQL | Noyau M_ (dupliqué sur J2) | `base-de-donnees/moteur/m_tables.mjs` | Index sur "M_envelopes" |
| `PF-J1M-1462` | `public.M_envelopes_targetType` | Index SQL | Noyau M_ (dupliqué sur J2) | `base-de-donnees/moteur/m_tables.mjs` | Index sur "M_envelopes" |
| `PF-J1M-1463` | `public.M_envelopes_user` | Index SQL | Noyau M_ (dupliqué sur J2) | `base-de-donnees/moteur/m_tables.mjs` | Index sur "M_envelopes" |
| `PF-J1M-1464` | `public.M_formules_origine` | Index SQL | Noyau M_ (dupliqué sur J2) | `base-de-donnees/moteur/m_tables.mjs` | Index sur "M_formules" |
| `PF-J1M-1465` | `public.M_interfaces_basePath_key` | Index SQL | Noyau M_ (dupliqué sur J2) | `base-de-donnees/moteur/m_tables.mjs` | Index sur "M_interfaces" |
| `PF-J1M-1466` | `public.M_interfaces_code_key` | Index SQL | Noyau M_ (dupliqué sur J2) | `base-de-donnees/moteur/m_tables.mjs` | Index sur "M_interfaces" |
| `PF-J1M-1467` | `public.M_interfaces_un_seul_actif_uniq` | Index SQL | Noyau M_ (dupliqué sur J2) | `base-de-donnees/moteur/m_tables.mjs` | Index sur "M_interfaces" |
| `PF-J1M-1468` | `public.M_journal_user` | Index SQL | Noyau M_ (dupliqué sur J2) | `base-de-donnees/moteur/m_tables.mjs` | Index sur "M_journal" |
| `PF-J1M-1469` | `public.M_lancements_procedure` | Index SQL | Noyau M_ (dupliqué sur J2) | `base-de-donnees/moteur/m_tables.mjs` | Index sur "M_lancements" |
| `PF-J1M-1470` | `public.M_limites_at` | Index SQL | Noyau M_ (dupliqué sur J2) | `base-de-donnees/moteur/m_tables.mjs` | Index sur "M_limites" |
| `PF-J1M-1471` | `public.M_limites_key` | Index SQL | Noyau M_ (dupliqué sur J2) | `base-de-donnees/moteur/m_tables.mjs` | Index sur "M_limites" |
| `PF-J1M-1472` | `public.M_listes_cle_ordre_key` | Index SQL | Noyau M_ (dupliqué sur J2) | `base-de-donnees/moteur/m_tables.mjs` | Index sur "M_listes" |
| `PF-J1M-1473` | `public.M_objet_meta_user` | Index SQL | Noyau M_ (dupliqué sur J2) | `base-de-donnees/moteur/m_tables.mjs` | Index sur "M_objet_meta" |
| `PF-J1M-1474` | `public.M_relations_cible` | Index SQL | Noyau M_ (dupliqué sur J2) | `base-de-donnees/moteur/m_tables.mjs` | Index sur "M_relations" |
| `PF-J1M-1475` | `public.M_relations_table_name_field_key_key` | Index SQL | Noyau M_ (dupliqué sur J2) | `base-de-donnees/moteur/m_tables.mjs` | Index sur "M_relations" |
| `PF-J1M-1476` | `public.M_snapshot_items_user` | Index SQL | Noyau M_ (dupliqué sur J2) | `base-de-donnees/moteur/m_tables.mjs` | Index sur "M_snapshot_items" |
| `PF-J1M-1477` | `public.M_snapshots_user_id_scope_entity_id_key` | Index SQL | Noyau M_ (dupliqué sur J2) | `base-de-donnees/moteur/m_tables.mjs` | Index sur "M_snapshots" |
| `PF-J1M-1478` | `public.M_tables_table_name_key` | Index SQL | Noyau M_ (dupliqué sur J2) | `base-de-donnees/moteur/m_tables.mjs` | Index sur "M_tables" |
| `PF-J1M-1479` | `public.MB_budget_closure_dues_uniq` | Index SQL | Socle Jambe 1 (greffé sur J2) | `base-de-donnees/moteur/m_installer.mjs` | Index sur "MB_budget_closure_dues" |
| `PF-J1M-1480` | `public.MB_budget_closure_dues_user` | Index SQL | Socle Jambe 1 (greffé sur J2) | `base-de-donnees/moteur/m_installer.mjs` | Index sur "MB_budget_closure_dues" |
| `PF-J1M-1481` | `public.MB_budget_participants_code_uniq` | Index SQL | Socle Jambe 1 (greffé sur J2) | `base-de-donnees/moteur/m_installer.mjs` | Index sur "MB_budget_participants" |
| `PF-J1M-1482` | `public.MB_budget_participants_compte_actif_uniq` | Index SQL | Socle Jambe 1 (greffé sur J2) | `base-de-donnees/moteur/m_installer.mjs` | Index sur "MB_budget_participants" |
| `PF-J1M-1483` | `public.MB_budget_participants_user` | Index SQL | Socle Jambe 1 (greffé sur J2) | `base-de-donnees/moteur/m_installer.mjs` | Index sur "MB_budget_participants" |
| `PF-J1M-1484` | `public.MB_budget_shares_budget_uniq` | Index SQL | Socle Jambe 1 (greffé sur J2) | `base-de-donnees/moteur/m_installer.mjs` | Index sur "MB_budget_shares" |
| `PF-J1M-1485` | `public.MB_budget_shares_poste_uniq` | Index SQL | Socle Jambe 1 (greffé sur J2) | `base-de-donnees/moteur/m_installer.mjs` | Index sur "MB_budget_shares" |
| `PF-J1M-1486` | `public.MB_budget_shares_user` | Index SQL | Socle Jambe 1 (greffé sur J2) | `base-de-donnees/moteur/m_installer.mjs` | Index sur "MB_budget_shares" |
| `PF-J1M-1487` | `public.MB_budgets_coreProjectId_uniq` | Index SQL | Socle Jambe 1 (greffé sur J2) | `base-de-donnees/moteur/m_installer.mjs` | Index sur "MB_budgets" |
| `PF-J1M-1488` | `public.MB_budgets_life_uniq` | Index SQL | Socle Jambe 1 (greffé sur J2) | `base-de-donnees/moteur/m_installer.mjs` | Index sur "MB_budgets" |
| `PF-J1M-1489` | `public.MB_budgets_parentBudgetId` | Index SQL | Socle Jambe 1 (greffé sur J2) | `base-de-donnees/moteur/m_installer.mjs` | Index sur "MB_budgets" |
| `PF-J1M-1490` | `public.MB_budgets_partage_uniq` | Index SQL | Socle Jambe 1 (greffé sur J2) | `base-de-donnees/moteur/m_installer.mjs` | Index sur "MB_budgets" |
| `PF-J1M-1491` | `public.MB_budgets_user` | Index SQL | Socle Jambe 1 (greffé sur J2) | `base-de-donnees/moteur/m_installer.mjs` | Index sur "MB_budgets" |
| `PF-J1M-1492` | `public.MB_charge_categories_user` | Index SQL | Socle Jambe 1 (greffé sur J2) | `base-de-donnees/moteur/m_installer.mjs` | Index sur "MB_charge_categories" |
| `PF-J1M-1493` | `public.MB_cost_centers_budgetId` | Index SQL | Socle Jambe 1 (greffé sur J2) | `base-de-donnees/moteur/m_installer.mjs` | Index sur "MB_cost_centers" |
| `PF-J1M-1494` | `public.MB_cost_centers_user` | Index SQL | Socle Jambe 1 (greffé sur J2) | `base-de-donnees/moteur/m_installer.mjs` | Index sur "MB_cost_centers" |
| `PF-J1M-1495` | `public.MB_operation_attachments_user` | Index SQL | Socle Jambe 1 (greffé sur J2) | `base-de-donnees/moteur/m_installer.mjs` | Index sur "MB_operation_attachments" |
| `PF-J1M-1496` | `public.MB_recurrences_budgetId` | Index SQL | Socle Jambe 1 (greffé sur J2) | `base-de-donnees/moteur/m_installer.mjs` | Index sur "MB_recurrences" |
| `PF-J1M-1497` | `public.MB_recurrences_categoryId` | Index SQL | Socle Jambe 1 (greffé sur J2) | `base-de-donnees/moteur/m_installer.mjs` | Index sur "MB_recurrences" |
| `PF-J1M-1498` | `public.MB_recurrences_costCenterId` | Index SQL | Socle Jambe 1 (greffé sur J2) | `base-de-donnees/moteur/m_installer.mjs` | Index sur "MB_recurrences" |
| `PF-J1M-1499` | `public.MB_recurrences_taskId` | Index SQL | Socle Jambe 1 (greffé sur J2) | `base-de-donnees/moteur/m_installer.mjs` | Index sur "MB_recurrences" |
| `PF-J1M-1500` | `public.MB_recurrences_user` | Index SQL | Socle Jambe 1 (greffé sur J2) | `base-de-donnees/moteur/m_installer.mjs` | Index sur "MB_recurrences" |
| `PF-J1M-1501` | `public.MP_core_projects_envelopeId_uniq` | Index SQL | Socle Jambe 1 (greffé sur J2) | `base-de-donnees/moteur/m_installer.mjs` | Index sur "MP_core_projects" |
| `PF-J1M-1502` | `public.MP_core_projects_user` | Index SQL | Socle Jambe 1 (greffé sur J2) | `base-de-donnees/moteur/m_installer.mjs` | Index sur "MP_core_projects" |
| `PF-J1M-1503` | `public.MP_tasks_projectId` | Index SQL | Socle Jambe 1 (greffé sur J2) | `base-de-donnees/moteur/m_installer.mjs` | Index sur "MP_tasks" |
| `PF-J1M-1504` | `public.MP_tasks_user` | Index SQL | Socle Jambe 1 (greffé sur J2) | `base-de-donnees/moteur/m_installer.mjs` | Index sur "MP_tasks" |
| `PF-J1M-1505` | `public.MQ_operations_assetId` | Index SQL | Socle Jambe 1 (greffé sur J2) | `base-de-donnees/moteur/m_installer.mjs` | Index sur "MQ_operations" |
| `PF-J1M-1506` | `public.MQ_operations_budgetId` | Index SQL | Socle Jambe 1 (greffé sur J2) | `base-de-donnees/moteur/m_installer.mjs` | Index sur "MQ_operations" |
| `PF-J1M-1507` | `public.MQ_operations_categoryId` | Index SQL | Socle Jambe 1 (greffé sur J2) | `base-de-donnees/moteur/m_installer.mjs` | Index sur "MQ_operations" |
| `PF-J1M-1508` | `public.MQ_operations_costCenterId` | Index SQL | Socle Jambe 1 (greffé sur J2) | `base-de-donnees/moteur/m_installer.mjs` | Index sur "MQ_operations" |
| `PF-J1M-1509` | `public.MQ_operations_lineRef` | Index SQL | Socle Jambe 1 (greffé sur J2) | `base-de-donnees/moteur/m_installer.mjs` | Index sur "MQ_operations" |
| `PF-J1M-1510` | `public.MQ_operations_partage_occurrence_uniq` | Index SQL | Socle Jambe 1 (greffé sur J2) | `base-de-donnees/moteur/m_installer.mjs` | Index sur "MQ_operations" |
| `PF-J1M-1511` | `public.MQ_operations_projectRef` | Index SQL | Socle Jambe 1 (greffé sur J2) | `base-de-donnees/moteur/m_installer.mjs` | Index sur "MQ_operations" |
| `PF-J1M-1512` | `public.MQ_operations_recurrenceId` | Index SQL | Socle Jambe 1 (greffé sur J2) | `base-de-donnees/moteur/m_installer.mjs` | Index sur "MQ_operations" |
| `PF-J1M-1513` | `public.MQ_operations_taskId` | Index SQL | Socle Jambe 1 (greffé sur J2) | `base-de-donnees/moteur/m_installer.mjs` | Index sur "MQ_operations" |
| `PF-J1M-1514` | `public.MQ_operations_user` | Index SQL | Socle Jambe 1 (greffé sur J2) | `base-de-donnees/moteur/m_installer.mjs` | Index sur "MQ_operations" |
| `PF-J1M-1515` | `public.PT_asset_valuations_assetId` | Index SQL | Socle Jambe 1 (greffé sur J2) | `base-de-donnees/moteur/m_installer.mjs` | Index sur "PT_asset_valuations" |
| `PF-J1M-1516` | `public.PT_asset_valuations_user` | Index SQL | Socle Jambe 1 (greffé sur J2) | `base-de-donnees/moteur/m_installer.mjs` | Index sur "PT_asset_valuations" |
| `PF-J1M-1517` | `public.PT_assets_coreProjectId` | Index SQL | Socle Jambe 1 (greffé sur J2) | `base-de-donnees/moteur/m_installer.mjs` | Index sur "PT_assets" |
| `PF-J1M-1518` | `public.PT_assets_patrimoineId` | Index SQL | Socle Jambe 1 (greffé sur J2) | `base-de-donnees/moteur/m_installer.mjs` | Index sur "PT_assets" |
| `PF-J1M-1519` | `public.PT_assets_user` | Index SQL | Socle Jambe 1 (greffé sur J2) | `base-de-donnees/moteur/m_installer.mjs` | Index sur "PT_assets" |
| `PF-J1M-1520` | `public.PT_capitalizations_closure_uniq` | Index SQL | Socle Jambe 1 (greffé sur J2) | `base-de-donnees/moteur/m_installer.mjs` | Index sur "PT_capitalizations" |
| `PF-J1M-1521` | `public.PT_capitalizations_patrimoineId` | Index SQL | Socle Jambe 1 (greffé sur J2) | `base-de-donnees/moteur/m_installer.mjs` | Index sur "PT_capitalizations" |
| `PF-J1M-1522` | `public.PT_capitalizations_user` | Index SQL | Socle Jambe 1 (greffé sur J2) | `base-de-donnees/moteur/m_installer.mjs` | Index sur "PT_capitalizations" |
| `PF-J1M-1523` | `public.PT_life_goals_patrimoineId` | Index SQL | Socle Jambe 1 (greffé sur J2) | `base-de-donnees/moteur/m_installer.mjs` | Index sur "PT_life_goals" |
| `PF-J1M-1524` | `public.PT_life_goals_user` | Index SQL | Socle Jambe 1 (greffé sur J2) | `base-de-donnees/moteur/m_installer.mjs` | Index sur "PT_life_goals" |
| `PF-J1M-1525` | `public.PT_patrimoines_partage_uniq` | Index SQL | Socle Jambe 1 (greffé sur J2) | `base-de-donnees/moteur/m_installer.mjs` | Index sur "PT_patrimoines" |
| `PF-J1M-1526` | `public.PT_patrimoines_user` | Index SQL | Socle Jambe 1 (greffé sur J2) | `base-de-donnees/moteur/m_installer.mjs` | Index sur "PT_patrimoines" |
| `PF-J1M-1527` | `public.PT_patrimoines_user_uniq` | Index SQL | Socle Jambe 1 (greffé sur J2) | `base-de-donnees/moteur/m_installer.mjs` | Index sur "PT_patrimoines" |
| `PF-J1M-1528` | `public.REG_parameters_user` | Index SQL | Noyau M_ (dupliqué sur J2) | `base-de-donnees/moteur/m_installer.mjs` | Index sur "REG_parameters" |
| `PF-J1M-1529` | `public.REG_profile_parameters_user` | Index SQL | Noyau M_ (dupliqué sur J2) | `base-de-donnees/moteur/m_installer.mjs` | Index sur "REG_profile_parameters" |
| `PF-J1M-1530` | `public.REG_settings_journal_user` | Index SQL | Noyau M_ (dupliqué sur J2) | `base-de-donnees/moteur/m_installer.mjs` | Index sur "REG_settings_journal" |
| `PF-J1M-1531` | `public.REG_settings_rights_user` | Index SQL | Noyau M_ (dupliqué sur J2) | `base-de-donnees/moteur/m_installer.mjs` | Index sur "REG_settings_rights" |
| `PF-J1M-1532` | `public.REG_settings_snapshots_user` | Index SQL | Noyau M_ (dupliqué sur J2) | `base-de-donnees/moteur/m_installer.mjs` | Index sur "REG_settings_snapshots" |
| `PF-J1M-1533` | `public.SY_creation_requests_user` | Index SQL | Noyau M_ (dupliqué sur J2) | `base-de-donnees/moteur/m_installer.mjs` | Index sur "SY_creation_requests" |
| `PF-J1M-1534` | `public.SY_credentials_login` | Index SQL | Noyau M_ (dupliqué sur J2) | `base-de-donnees/moteur/m_installer.mjs` | Index sur "SY_credentials" |
| `PF-J1M-1535` | `public.SY_credentials_user` | Index SQL | Noyau M_ (dupliqué sur J2) | `base-de-donnees/moteur/m_installer.mjs` | Index sur "SY_credentials" |
| `PF-J1M-1536` | `public.SY_users_user` | Index SQL | Noyau M_ (dupliqué sur J2) | `base-de-donnees/moteur/m_installer.mjs` | Index sur "SY_users" |
| `PF-J1M-1537` | `public.u_FB_lots_user_id` | Index SQL | Spécifique Jambe 1 (Apps démo) | `base-de-donnees/moteur/m_installer.mjs` | Index sur "FB_lots" |
| `PF-J1M-1538` | `public.u_FB_options_user_id` | Index SQL | Spécifique Jambe 1 (Apps démo) | `base-de-donnees/moteur/m_installer.mjs` | Index sur "FB_options" |
| `PF-J1M-1539` | `public.u_FB_photos_user_id` | Index SQL | Spécifique Jambe 1 (Apps démo) | `base-de-donnees/moteur/m_installer.mjs` | Index sur "FB_photos" |
| `PF-J1M-1540` | `public.u_FB_projets_user_id` | Index SQL | Spécifique Jambe 1 (Apps démo) | `base-de-donnees/moteur/m_installer.mjs` | Index sur "FB_projets" |
| `PF-J1M-1541` | `public.u_FB_sujets_user_id` | Index SQL | Spécifique Jambe 1 (Apps démo) | `base-de-donnees/moteur/m_installer.mjs` | Index sur "FB_sujets" |
| `PF-J1M-1542` | `public.u_M_closures_user_id` | Index SQL | Socle Jambe 1 (greffé sur J2) | `base-de-donnees/moteur/m_tables.mjs` | Index sur "M_closures" |
| `PF-J1M-1543` | `public.u_M_cycle_links_user_id` | Index SQL | Socle Jambe 1 (greffé sur J2) | `base-de-donnees/moteur/m_tables.mjs` | Index sur "M_cycle_links" |
| `PF-J1M-1544` | `public.u_M_envelope_overruns_user_id` | Index SQL | Socle Jambe 1 (greffé sur J2) | `base-de-donnees/moteur/m_tables.mjs` | Index sur "M_envelope_overruns" |
| `PF-J1M-1545` | `public.u_M_envelope_requests_user_id` | Index SQL | Socle Jambe 1 (greffé sur J2) | `base-de-donnees/moteur/m_tables.mjs` | Index sur "M_envelope_requests" |
| `PF-J1M-1546` | `public.u_M_envelopes_user_id` | Index SQL | Socle Jambe 1 (greffé sur J2) | `base-de-donnees/moteur/m_tables.mjs` | Index sur "M_envelopes" |
| `PF-J1M-1547` | `public.u_MB_budget_participants_user_id` | Index SQL | Socle Jambe 1 (greffé sur J2) | `base-de-donnees/moteur/m_installer.mjs` | Index sur "MB_budget_participants" |
| `PF-J1M-1548` | `public.u_MB_budgets_user_id` | Index SQL | Socle Jambe 1 (greffé sur J2) | `base-de-donnees/moteur/m_installer.mjs` | Index sur "MB_budgets" |
| `PF-J1M-1549` | `public.u_MB_charge_categories_user_id` | Index SQL | Socle Jambe 1 (greffé sur J2) | `base-de-donnees/moteur/m_installer.mjs` | Index sur "MB_charge_categories" |
| `PF-J1M-1550` | `public.u_MB_cost_centers_user_id` | Index SQL | Socle Jambe 1 (greffé sur J2) | `base-de-donnees/moteur/m_installer.mjs` | Index sur "MB_cost_centers" |
| `PF-J1M-1551` | `public.u_MB_recurrences_user_id` | Index SQL | Socle Jambe 1 (greffé sur J2) | `base-de-donnees/moteur/m_installer.mjs` | Index sur "MB_recurrences" |
| `PF-J1M-1552` | `public.u_MP_core_projects_user_id` | Index SQL | Socle Jambe 1 (greffé sur J2) | `base-de-donnees/moteur/m_installer.mjs` | Index sur "MP_core_projects" |
| `PF-J1M-1553` | `public.u_MP_tasks_user_id` | Index SQL | Socle Jambe 1 (greffé sur J2) | `base-de-donnees/moteur/m_installer.mjs` | Index sur "MP_tasks" |
| `PF-J1M-1554` | `public.u_PT_assets_user_id` | Index SQL | Socle Jambe 1 (greffé sur J2) | `base-de-donnees/moteur/m_installer.mjs` | Index sur "PT_assets" |
| `PF-J1M-1555` | `public.u_PT_life_goals_user_id` | Index SQL | Socle Jambe 1 (greffé sur J2) | `base-de-donnees/moteur/m_installer.mjs` | Index sur "PT_life_goals" |
| `PF-J1M-1556` | `public.u_PT_patrimoines_user_id` | Index SQL | Socle Jambe 1 (greffé sur J2) | `base-de-donnees/moteur/m_installer.mjs` | Index sur "PT_patrimoines" |
| `PF-J1M-1557` | `public.u_SY_users_user_id` | Index SQL | Socle Jambe 1 (greffé sur J2) | `base-de-donnees/moteur/m_installer.mjs` | Index sur "SY_users" |

### 3.19 SQL · Séquences PostgreSQL 17 (68)

| Clé Pivot | Nom de l’objet / fonction | Nature | Portée & Réutilisation | Fichier code / SQL | Signature / Rôle |
| :--- | :--- | :--- | :--- | :--- | :--- |
| `PF-J1M-1558` | `public.AA_MP_dossiers_ord_seq` | Séquence SQL | Socle Jambe 1 (greffé sur J2) | `PostgreSQL 17 (bigserial / séquence)` | Séquence dans "public" |
| `PF-J1M-1559` | `public.AA_MP_etapes_ord_seq` | Séquence SQL | Socle Jambe 1 (greffé sur J2) | `PostgreSQL 17 (bigserial / séquence)` | Séquence dans "public" |
| `PF-J1M-1560` | `public.AA_MP_journal_projet_ord_seq` | Séquence SQL | Socle Jambe 1 (greffé sur J2) | `PostgreSQL 17 (bigserial / séquence)` | Séquence dans "public" |
| `PF-J1M-1561` | `public.AA_MP_livrables_ord_seq` | Séquence SQL | Socle Jambe 1 (greffé sur J2) | `PostgreSQL 17 (bigserial / séquence)` | Séquence dans "public" |
| `PF-J1M-1562` | `public.AA_MP_problemes_ord_seq` | Séquence SQL | Socle Jambe 1 (greffé sur J2) | `PostgreSQL 17 (bigserial / séquence)` | Séquence dans "public" |
| `PF-J1M-1563` | `public.AA_MP_produits_ord_seq` | Séquence SQL | Socle Jambe 1 (greffé sur J2) | `PostgreSQL 17 (bigserial / séquence)` | Séquence dans "public" |
| `PF-J1M-1564` | `public.AA_MP_qualite_ord_seq` | Séquence SQL | Socle Jambe 1 (greffé sur J2) | `PostgreSQL 17 (bigserial / séquence)` | Séquence dans "public" |
| `PF-J1M-1565` | `public.AA_MP_ref_activites_ord_seq` | Séquence SQL | Socle Jambe 1 (greffé sur J2) | `PostgreSQL 17 (bigserial / séquence)` | Séquence dans "public" |
| `PF-J1M-1566` | `public.AA_MP_ref_livrables_ord_seq` | Séquence SQL | Socle Jambe 1 (greffé sur J2) | `PostgreSQL 17 (bigserial / séquence)` | Séquence dans "public" |
| `PF-J1M-1567` | `public.AA_MP_ref_principes_ord_seq` | Séquence SQL | Socle Jambe 1 (greffé sur J2) | `PostgreSQL 17 (bigserial / séquence)` | Séquence dans "public" |
| `PF-J1M-1568` | `public.AA_MP_ref_processus_livrables_ord_seq` | Séquence SQL | Socle Jambe 1 (greffé sur J2) | `PostgreSQL 17 (bigserial / séquence)` | Séquence dans "public" |
| `PF-J1M-1569` | `public.AA_MP_ref_processus_ord_seq` | Séquence SQL | Socle Jambe 1 (greffé sur J2) | `PostgreSQL 17 (bigserial / séquence)` | Séquence dans "public" |
| `PF-J1M-1570` | `public.AA_MP_ref_regles_instanciation_ord_seq` | Séquence SQL | Socle Jambe 1 (greffé sur J2) | `PostgreSQL 17 (bigserial / séquence)` | Séquence dans "public" |
| `PF-J1M-1571` | `public.AA_MP_ref_roles_ord_seq` | Séquence SQL | Socle Jambe 1 (greffé sur J2) | `PostgreSQL 17 (bigserial / séquence)` | Séquence dans "public" |
| `PF-J1M-1572` | `public.AA_MP_ref_theme_processus_ord_seq` | Séquence SQL | Socle Jambe 1 (greffé sur J2) | `PostgreSQL 17 (bigserial / séquence)` | Séquence dans "public" |
| `PF-J1M-1573` | `public.AA_MP_ref_themes_ord_seq` | Séquence SQL | Socle Jambe 1 (greffé sur J2) | `PostgreSQL 17 (bigserial / séquence)` | Séquence dans "public" |
| `PF-J1M-1574` | `public.AA_MP_risques_ord_seq` | Séquence SQL | Socle Jambe 1 (greffé sur J2) | `PostgreSQL 17 (bigserial / séquence)` | Séquence dans "public" |
| `PF-J1M-1575` | `public.AA_MP_roles_ord_seq` | Séquence SQL | Socle Jambe 1 (greffé sur J2) | `PostgreSQL 17 (bigserial / séquence)` | Séquence dans "public" |
| `PF-J1M-1576` | `public.CL_bpm_compositions_ord_seq` | Séquence SQL | Socle Jambe 1 (greffé sur J2) | `PostgreSQL 17 (bigserial / séquence)` | Séquence dans "public" |
| `PF-J1M-1577` | `public.FB_avis_ord_seq` | Séquence SQL | Spécifique Jambe 1 (Apps démo) | `PostgreSQL 17 (bigserial / séquence)` | Séquence dans "public" |
| `PF-J1M-1578` | `public.FB_jalons_ord_seq` | Séquence SQL | Spécifique Jambe 1 (Apps démo) | `PostgreSQL 17 (bigserial / séquence)` | Séquence dans "public" |
| `PF-J1M-1579` | `public.FB_lots_ord_seq` | Séquence SQL | Spécifique Jambe 1 (Apps démo) | `PostgreSQL 17 (bigserial / séquence)` | Séquence dans "public" |
| `PF-J1M-1580` | `public.FB_membres_ord_seq` | Séquence SQL | Spécifique Jambe 1 (Apps démo) | `PostgreSQL 17 (bigserial / séquence)` | Séquence dans "public" |
| `PF-J1M-1581` | `public.FB_options_ord_seq` | Séquence SQL | Spécifique Jambe 1 (Apps démo) | `PostgreSQL 17 (bigserial / séquence)` | Séquence dans "public" |
| `PF-J1M-1582` | `public.FB_participants_ord_seq` | Séquence SQL | Spécifique Jambe 1 (Apps démo) | `PostgreSQL 17 (bigserial / séquence)` | Séquence dans "public" |
| `PF-J1M-1583` | `public.FB_photo_lignes_ord_seq` | Séquence SQL | Spécifique Jambe 1 (Apps démo) | `PostgreSQL 17 (bigserial / séquence)` | Séquence dans "public" |
| `PF-J1M-1584` | `public.FB_photos_ord_seq` | Séquence SQL | Spécifique Jambe 1 (Apps démo) | `PostgreSQL 17 (bigserial / séquence)` | Séquence dans "public" |
| `PF-J1M-1585` | `public.FB_projets_ord_seq` | Séquence SQL | Spécifique Jambe 1 (Apps démo) | `PostgreSQL 17 (bigserial / séquence)` | Séquence dans "public" |
| `PF-J1M-1586` | `public.FB_sujets_ord_seq` | Séquence SQL | Spécifique Jambe 1 (Apps démo) | `PostgreSQL 17 (bigserial / séquence)` | Séquence dans "public" |
| `PF-J1M-1587` | `public.FB_votes_ord_seq` | Séquence SQL | Spécifique Jambe 1 (Apps démo) | `PostgreSQL 17 (bigserial / séquence)` | Séquence dans "public" |
| `PF-J1M-1588` | `public.M_budget_caps_ord_seq` | Séquence SQL | Noyau M_ (dupliqué sur J2) | `PostgreSQL 17 (bigserial / séquence)` | Séquence dans "public" |
| `PF-J1M-1589` | `public.M_calendar_preferences_ord_seq` | Séquence SQL | Noyau M_ (dupliqué sur J2) | `PostgreSQL 17 (bigserial / séquence)` | Séquence dans "public" |
| `PF-J1M-1590` | `public.M_closing_decisions_ord_seq` | Séquence SQL | Noyau M_ (dupliqué sur J2) | `PostgreSQL 17 (bigserial / séquence)` | Séquence dans "public" |
| `PF-J1M-1591` | `public.M_closures_ord_seq` | Séquence SQL | Noyau M_ (dupliqué sur J2) | `PostgreSQL 17 (bigserial / séquence)` | Séquence dans "public" |
| `PF-J1M-1592` | `public.M_cycle_links_ord_seq` | Séquence SQL | Noyau M_ (dupliqué sur J2) | `PostgreSQL 17 (bigserial / séquence)` | Séquence dans "public" |
| `PF-J1M-1593` | `public.M_cycles_ord_seq` | Séquence SQL | Noyau M_ (dupliqué sur J2) | `PostgreSQL 17 (bigserial / séquence)` | Séquence dans "public" |
| `PF-J1M-1594` | `public.M_envelope_overruns_ord_seq` | Séquence SQL | Noyau M_ (dupliqué sur J2) | `PostgreSQL 17 (bigserial / séquence)` | Séquence dans "public" |
| `PF-J1M-1595` | `public.M_envelope_requests_ord_seq` | Séquence SQL | Noyau M_ (dupliqué sur J2) | `PostgreSQL 17 (bigserial / séquence)` | Séquence dans "public" |
| `PF-J1M-1596` | `public.M_envelope_returns_ord_seq` | Séquence SQL | Noyau M_ (dupliqué sur J2) | `PostgreSQL 17 (bigserial / séquence)` | Séquence dans "public" |
| `PF-J1M-1597` | `public.M_envelopes_ord_seq` | Séquence SQL | Noyau M_ (dupliqué sur J2) | `PostgreSQL 17 (bigserial / séquence)` | Séquence dans "public" |
| `PF-J1M-1598` | `public.M_journal_seq_seq` | Séquence SQL | Noyau M_ (dupliqué sur J2) | `PostgreSQL 17 (bigserial / séquence)` | Séquence dans "public" |
| `PF-J1M-1599` | `public.M_limites_id_seq` | Séquence SQL | Noyau M_ (dupliqué sur J2) | `PostgreSQL 17 (bigserial / séquence)` | Séquence dans "public" |
| `PF-J1M-1600` | `public.M_partitions_ord_seq` | Séquence SQL | Noyau M_ (dupliqué sur J2) | `PostgreSQL 17 (bigserial / séquence)` | Séquence dans "public" |
| `PF-J1M-1601` | `public.M_tables_ord_seq` | Séquence SQL | Noyau M_ (dupliqué sur J2) | `PostgreSQL 17 (bigserial / séquence)` | Séquence dans "public" |
| `PF-J1M-1602` | `public.MB_budget_closure_dues_ord_seq` | Séquence SQL | Socle Jambe 1 (greffé sur J2) | `PostgreSQL 17 (bigserial / séquence)` | Séquence dans "public" |
| `PF-J1M-1603` | `public.MB_budget_participants_ord_seq` | Séquence SQL | Socle Jambe 1 (greffé sur J2) | `PostgreSQL 17 (bigserial / séquence)` | Séquence dans "public" |
| `PF-J1M-1604` | `public.MB_budget_shares_ord_seq` | Séquence SQL | Socle Jambe 1 (greffé sur J2) | `PostgreSQL 17 (bigserial / séquence)` | Séquence dans "public" |
| `PF-J1M-1605` | `public.MB_budgets_ord_seq` | Séquence SQL | Socle Jambe 1 (greffé sur J2) | `PostgreSQL 17 (bigserial / séquence)` | Séquence dans "public" |
| `PF-J1M-1606` | `public.MB_charge_categories_ord_seq` | Séquence SQL | Socle Jambe 1 (greffé sur J2) | `PostgreSQL 17 (bigserial / séquence)` | Séquence dans "public" |
| `PF-J1M-1607` | `public.MB_cost_centers_ord_seq` | Séquence SQL | Socle Jambe 1 (greffé sur J2) | `PostgreSQL 17 (bigserial / séquence)` | Séquence dans "public" |
| `PF-J1M-1608` | `public.MB_operation_attachments_ord_seq` | Séquence SQL | Socle Jambe 1 (greffé sur J2) | `PostgreSQL 17 (bigserial / séquence)` | Séquence dans "public" |
| `PF-J1M-1609` | `public.MB_recurrences_ord_seq` | Séquence SQL | Socle Jambe 1 (greffé sur J2) | `PostgreSQL 17 (bigserial / séquence)` | Séquence dans "public" |
| `PF-J1M-1610` | `public.MP_core_projects_ord_seq` | Séquence SQL | Socle Jambe 1 (greffé sur J2) | `PostgreSQL 17 (bigserial / séquence)` | Séquence dans "public" |
| `PF-J1M-1611` | `public.MP_tasks_ord_seq` | Séquence SQL | Socle Jambe 1 (greffé sur J2) | `PostgreSQL 17 (bigserial / séquence)` | Séquence dans "public" |
| `PF-J1M-1612` | `public.MQ_operations_ord_seq` | Séquence SQL | Socle Jambe 1 (greffé sur J2) | `PostgreSQL 17 (bigserial / séquence)` | Séquence dans "public" |
| `PF-J1M-1613` | `public.PT_asset_valuations_ord_seq` | Séquence SQL | Socle Jambe 1 (greffé sur J2) | `PostgreSQL 17 (bigserial / séquence)` | Séquence dans "public" |
| `PF-J1M-1614` | `public.PT_assets_ord_seq` | Séquence SQL | Socle Jambe 1 (greffé sur J2) | `PostgreSQL 17 (bigserial / séquence)` | Séquence dans "public" |
| `PF-J1M-1615` | `public.PT_capitalizations_ord_seq` | Séquence SQL | Socle Jambe 1 (greffé sur J2) | `PostgreSQL 17 (bigserial / séquence)` | Séquence dans "public" |
| `PF-J1M-1616` | `public.PT_life_goals_ord_seq` | Séquence SQL | Socle Jambe 1 (greffé sur J2) | `PostgreSQL 17 (bigserial / séquence)` | Séquence dans "public" |
| `PF-J1M-1617` | `public.PT_patrimoines_ord_seq` | Séquence SQL | Socle Jambe 1 (greffé sur J2) | `PostgreSQL 17 (bigserial / séquence)` | Séquence dans "public" |
| `PF-J1M-1618` | `public.REG_parameters_ord_seq` | Séquence SQL | Noyau M_ (dupliqué sur J2) | `PostgreSQL 17 (bigserial / séquence)` | Séquence dans "public" |
| `PF-J1M-1619` | `public.REG_profile_parameters_ord_seq` | Séquence SQL | Noyau M_ (dupliqué sur J2) | `PostgreSQL 17 (bigserial / séquence)` | Séquence dans "public" |
| `PF-J1M-1620` | `public.REG_settings_journal_ord_seq` | Séquence SQL | Noyau M_ (dupliqué sur J2) | `PostgreSQL 17 (bigserial / séquence)` | Séquence dans "public" |
| `PF-J1M-1621` | `public.REG_settings_rights_ord_seq` | Séquence SQL | Noyau M_ (dupliqué sur J2) | `PostgreSQL 17 (bigserial / séquence)` | Séquence dans "public" |
| `PF-J1M-1622` | `public.REG_settings_snapshots_ord_seq` | Séquence SQL | Noyau M_ (dupliqué sur J2) | `PostgreSQL 17 (bigserial / séquence)` | Séquence dans "public" |
| `PF-J1M-1623` | `public.SY_creation_requests_ord_seq` | Séquence SQL | Noyau M_ (dupliqué sur J2) | `PostgreSQL 17 (bigserial / séquence)` | Séquence dans "public" |
| `PF-J1M-1624` | `public.SY_credentials_ord_seq` | Séquence SQL | Noyau M_ (dupliqué sur J2) | `PostgreSQL 17 (bigserial / séquence)` | Séquence dans "public" |
| `PF-J1M-1625` | `public.SY_users_ord_seq` | Séquence SQL | Noyau M_ (dupliqué sur J2) | `PostgreSQL 17 (bigserial / séquence)` | Séquence dans "public" |
