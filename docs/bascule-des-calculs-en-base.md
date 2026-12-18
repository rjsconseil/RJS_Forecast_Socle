# Bascule des calculs métier en base — démarche, objets, installation, bilan

_RJS Forecast Socle · 16 → 18 décembre 2026 · mode socle_

## 1. Objectif

Le site ne doit plus faire **aucun calcul métier sur les données en JavaScript**. Tout ce qui calcule à partir des
données (sommes, soldes, plafonds, bilans, projections…) est calculé par **PostgreSQL**, dans des procédures de
section relisibles en SQL. En JavaScript ne restent que :

- les **fonctions pures** : elles calculent à partir de leurs seuls paramètres (dates, conversions, arrondis, totaux
  d'une liste déjà lue en base). Elles ne touchent ni au state, ni au store, ni aux lectures ;
- le **calendrier**, qui est un module d'affichage de flux. Il est hors programme (ta décision du 18/12, 9 h 30) ;
- l'**horizon de la météo** : c'est une somme des évènements du calendrier, gardée en JavaScript avec ton accord.

## 2. Démarche, étape par étape

| Étape | PR | Ce qui a été fait |
|---|---|---|
| Revue du modèle | #180 → #185 | Lectures nommées (un seul standard d'accès `socle.lecture`), règles en SQL, index `(user_id, lien)`, garanties CHECK validées, vrais types (`date`, `timestamptz`, `bigint`, `integer`), suppression de `data_obsolete` |
| Traitements en base | #186 → #189 | Filtres standard (`00-filtres.sql`), échéances et cycles en SQL, **mécanisme commun des procédures** (entrées, empreinte, résultat enregistré, mode `entrees` / `total`) |
| Domaine technique | #190 | Tables techniques `PARAM_` (store, journal, partitions, lectures, objets SQL) |
| PostgreSQL seul | #191 | Moteur SQLite retiré. L'ancienne base est archivée, rien n'a été supprimé |
| Calculs relus en base | #192 | Plus de jumeaux JavaScript des lectures. Les lots sont relus avant le COMMIT. Aperçus par écriture annulée (ROLLBACK) |
| **Installation à part** | #193 | Dossier `base-de-donnees/` : le site ne fait **aucune DDL**. Nommage *sorte puis section* (`PROC_`, `FUNC_`, `VIEW_`, `TRIG_PRE/AFT/UPD_`) |
| Garde-fou | #194 | `controle:calculs-js` : inventaire des calculs JS sur les données, plafond qui ne peut que baisser |
| Réglages | #195 | Formules des Réglages traduites en SQL (`FUNC_formule_appliquee`, 250× plus rapide qu'un appel par ligne), réglages typés lus en base |
| Financement | #197 | `10-financement.sql` |
| Budget | #198 | `11-budget.sql` |
| Cycle | #199, #200 | `12-bilans.sql`, `13-cloture.sql` |
| Patrimoine | #201 | Fonctions pures, plus aucun calcul sur les données |
| BPM | #202 → #207 | Types (7a), projet de vie (7b, `14-projet-de-vie.sql`), projets financés (7c, `15-projets-finances.sql`), postes et plafonds (7d, `16-postes.sql`), perspectives (7e, `17-perspectives.sql`), règlements par cycle (7f, `18-reglements-cycles.sql`) |

**Méthode suivie pour chaque PR :**
1. Repérer les calculs avec le garde-fou.
2. Écrire une `FUNC_<SEC>_…` (le calcul, une seule requête) et sa `PROC_<SEC>_…` (mécanisme commun).
3. L'ajouter au lot de la section (`PROC_MB_lot`, `PROC_MP_lot`, `PROC_CL_lot`) et déclarer la lecture nommée.
4. Faire lire le résultat au JavaScript, puis abaisser le plafond du garde-fou.
5. Faire les **relevés** : mêmes écrans, avant/après, valeur par valeur, sur la copie de ta base et sur un foyer
   d'essai, à 2 dates simulées (18/12/2026 et 05/01/2027). Résultat : **0 écart à chaque PR**. Puis EXPLAIN ANALYZE.
6. Faire la non-régression, fusionner, mettre ton Mac à jour (sauvegarde `pg_dump` avant, réinstallation, rechargement).

## 3. Le mécanisme commun des procédures

Signature : `CALL "PROC_<SEC>_<traitement>"(profil text, jour date, mode text, INOUT resultat refcursor, INOUT issue
text, INOUT empreinte text)`.

1. **Entrées** : la fonction `…_entrees(profil)` liste tout ce dont le calcul dépend (lignes de données, réglages,
   formules en vigueur). L'empreinte est calculée sur ces entrées et la version du code.
2. Si l'empreinte est **égale** à celle qui est enregistrée, le résultat enregistré est servi **sans recalcul**.
3. Sinon, le calcul part d'abord vers l'écran, puis la table de résultats (`<SEC>_res_…`) est mise à jour en
   arrière-plan (appel `mode 'enregistrer'` sur une autre connexion, avec un verrou consultatif).
4. Chaque section a une procédure de **lot complet** (`PROC_<SEC>_lot`) et une procédure par fonctionnalité de page.
5. La boîte à outils `outils."FUNC_…"` regroupe les fonctions partagées : empreinte, verrou, dans_periode, formules,
   arrondis, réglages typés.

Détail : `docs/PROCEDURES.md`.

## 4. Les scripts d'installation de la base

Tout est dans `base-de-donnees/`. Le site (`api/`) ne fait qu'utiliser la base installée : il vérifie la version et
refuse de démarrer sinon.

| Élément | Rôle |
|---|---|
| `scripts/base.mjs` | Commandes `npm run base:installer`, `base:mettre-a-jour`, `base:sauvegarder`, `base:verifier`, `base:preparer`, `base:nettoyer` |
| `installation/installer.mjs` | Installe tout en **une transaction** (tout ou rien) : le schéma, puis les fichiers `objets/` dans l'ordre de la liste `FICHIERS`, et règle l'autovacuum des tables de cache |
| `installation/preparer.mjs` | Prépare à chaud les 3 lots de section (`base:preparer`) et purge le journal / les caches orphelins (`base:nettoyer`) |
| `installation/recharger.mjs` | Mise à jour = **réinstaller puis recharger** : une nouvelle base est installée par les scripts à jour, les données de l'ancienne y sont recopiées, l'ancienne est gardée (`<nom>_avant_<date>`) |
| `installation/version.mjs` | Version de l'installation, vérifiée par le site à l'ouverture |
| `installation/base-essai.mjs` | Bases d'essai jetables (tests, e2e, seeds), installées par les mêmes scripts, jamais ta vraie base |
| `schema/declarations.mjs`, `schema/tables-de-base.mjs` | Déclaration des tables : colonnes typées, index, garanties CHECK, tables techniques `PARAM_` |
| `sauvegardes/` | Sauvegardes `pg_dump`, **hors Git** |

**Mise à jour de ton Mac après chaque PR :**
1. `pg_dump` (sauvegarde `output/sauvegardes/base-avant-<sujet>-<date>.sql`).
2. `git pull`.
3. `npm run base:mettre-a-jour`.
4. Relance de `npm start`.
5. Contrôles HTTP et psql en lecture seule.

Les anciennes bases restent sur ton Mac (13 après la PR #208). Je ne les supprime que si tu le demandes.

## 5. Tous les objets en base

Totaux : **34 procédures, 123 fonctions déclarées** dans `base-de-donnees/objets/` (**124 en base** avec `outils."FUNC_version_code"()` créée par l'installateur), **24 vues, 56 tables** (entrées et résultats des procédures), **1 index** et **39 lectures nommées** (12 `SELECT` + 27 `CALL`, 238 objets catalogués dans `PARAM_objets_sql` après la PR #208).

### `00-filtres.sql`

- **functions (15)** : `FUNC_MB_budget_de_projet`, `FUNC_MB_echeance_depassee`, `FUNC_MB_recurrence_active`, `FUNC_MB_recurrence_annulee`, `FUNC_MP_demande_ouverte`, `FUNC_MP_depassement_accorde`, `FUNC_MP_depassement_en_attente`, `FUNC_MP_depassement_facture`, `FUNC_MP_mouvement_valide`, `FUNC_MP_projet_en_regime`, `FUNC_MP_tache_terminee`, `FUNC_MQ_mouvement_compte`, `FUNC_MQ_mouvement_regle`, `FUNC_PT_objectif_visible`, `outils.FUNC_dans_periode`

### `00-regles.sql`

- **functions (8)** : `FUNC_MB_moyenne_mensuelle`, `FUNC_MB_ref_poste`, `FUNC_MP_cout_projet`, `FUNC_MP_source_financement`, `FUNC_MQ_date_imputation`, `FUNC_MQ_ecart`, `FUNC_MQ_montant_affiche`, `FUNC_MQ_tresorerie`

### `01-relations.sql`

- **views (7)** : `VIEW_CL_clotures`, `VIEW_CL_cycles`, `VIEW_MB_budgets`, `VIEW_MB_recurrences`, `VIEW_MP_demandes`, `VIEW_MP_taches`, `VIEW_MQ_mouvements`

### `02-calculs.sql`

- **views (12)** : `VIEW_CL_bilans`, `VIEW_CL_flux_cycle`, `VIEW_MB_parts`, `VIEW_MB_plafonds`, `VIEW_MP_depassements`, `VIEW_MP_imputations`, `VIEW_MP_projets`, `VIEW_MQ_calendrier`, `VIEW_MQ_flux_jour`, `VIEW_PT_capitalisations`, `VIEW_PT_objectifs`, `VIEW_PT_patrimoine`

### `03-lectures.sql`

- **lectures nommées (39)** : `monthly`, `projects`, `wealth`, `running`, `cycles`, `allocations`, `operations`, `tasks`, `overruns`, `payments`, `postings`, `echeances`, `periodes`, `financement`, `financementTaches`, `financementAbandon`, `financementReglements`, `sommesPeriodes`, `progressionExcedent`, `postes`, `postesTotaux`, `impactBudgets`, `perspectives`, `bilans`, `bilansProjets`, `bilansPostes`, `bilansTotaux`, `bilansRegistre`, `cloturePoints`, `cloture`, `clotureImpacts`, `vieCycle`, `vieNatures`, `vieATraiter`, `vieResultats`, `vieProjets`, `vieSynthese`, `vieFinancement`, `reglementsCycles`

### `04-application-projets.sql`

- **views (3)** : `VIEW_MP_dossiers`, `VIEW_MP_livrables`, `VIEW_MP_qualite`

### `05-controles.sql`

- **views (2)** : `VIEW_PARAM_garanties`, `VIEW_PARAM_orphelins`

### `06-echeances.sql`

- **functions (5)** : `FUNC_MB_echeances`, `FUNC_MB_fenetre_debut`, `FUNC_MB_fenetre_fin`, `FUNC_MB_occurrences`, `outils.FUNC_mois_ecoules`

### `07-cycles.sql`

- **functions (7)** : `FUNC_CL_cycle_actif`, `FUNC_CL_id_cycle`, `FUNC_CL_periode_cle`, `FUNC_CL_periode_debut`, `FUNC_CL_periode_fin`, `FUNC_CL_periode_rang`, `FUNC_CL_periodes`

### `08-procedures.sql`

- **procedures (6)** : `PROC_CL_lot`, `PROC_CL_periodes`, `outils.PROC_journaliser`, `outils.PROC_nettoyer_cache`, `outils.PROC_noter_entrees`, `outils.PROC_noter_resultat`
- **functions (9)** : `FUNC_CL_periodes_entrees`, `outils.FUNC_empreinte`, `outils.FUNC_entrees_famille`, `outils.FUNC_figer_entrees`, `outils.FUNC_jeton_memoisation`, `outils.FUNC_mode_valide`, `outils.FUNC_peut_ecrire`, `outils.FUNC_resultat_a_jour`, `outils.FUNC_verrou`
- **tables (4)** : `CL_ent_periodes`, `CL_res_periodes`, `PARAM_empreintes`, `PARAM_lancements`
- **indexs (1)** : `PARAM_lancements_procedure`

### `09-reglages.sql`

- **functions (11)** : `outils.FUNC_arrondi`, `outils.FUNC_calcul`, `outils.FUNC_formule_appliquee`, `outils.FUNC_formule_arrondie`, `outils.FUNC_formule_decimales`, `outils.FUNC_formule_sql`, `outils.FUNC_reglage`, `outils.FUNC_reglage_booleen`, `outils.FUNC_reglage_entier`, `outils.FUNC_reglage_nombre`, `outils.FUNC_reglage_texte`

### `10-financement.sql`

- **procedures (5)** : `PROC_MP_financement`, `PROC_MP_financement_abandon`, `PROC_MP_financement_reglements`, `PROC_MP_financement_taches`, `PROC_MP_lot`
- **functions (9)** : `FUNC_MP_financement`, `FUNC_MP_financement_abandon`, `FUNC_MP_financement_abandon_entrees`, `FUNC_MP_financement_entrees`, `FUNC_MP_financement_lignes`, `FUNC_MP_financement_reglements`, `FUNC_MP_financement_reglements_entrees`, `FUNC_MP_financement_taches`, `FUNC_MP_financement_taches_entrees`
- **tables (8)** : `MP_ent_financement`, `MP_ent_financement_abandon`, `MP_ent_financement_reglements`, `MP_ent_financement_taches`, `MP_res_financement`, `MP_res_financement_abandon`, `MP_res_financement_reglements`, `MP_res_financement_taches`

### `11-budget.sql`

- **procedures (3)** : `PROC_MB_lot`, `PROC_MB_progression_excedent`, `PROC_MB_sommes_periodes`
- **functions (5)** : `FUNC_MB_progression_excedent`, `FUNC_MB_progression_excedent_entrees`, `FUNC_MB_sommes_entrees`, `FUNC_MB_sommes_periodes`, `FUNC_MB_sommes_periodes_entrees`
- **tables (4)** : `MB_ent_progression_excedent`, `MB_ent_sommes_periodes`, `MB_res_progression_excedent`, `MB_res_sommes_periodes`

### `12-bilans.sql`

- **procedures (5)** : `PROC_CL_bilans`, `PROC_CL_bilans_postes`, `PROC_CL_bilans_projets`, `PROC_CL_bilans_registre`, `PROC_CL_bilans_totaux`
- **functions (15)** : `FUNC_CL_bilans`, `FUNC_CL_bilans_entrees`, `FUNC_CL_bilans_entrees_communes`, `FUNC_CL_bilans_postes`, `FUNC_CL_bilans_postes_entrees`, `FUNC_CL_bilans_projets`, `FUNC_CL_bilans_projets_entrees`, `FUNC_CL_bilans_registre`, `FUNC_CL_bilans_registre_entrees`, `FUNC_CL_bilans_totaux`, `FUNC_CL_bilans_totaux_entrees`, `FUNC_CL_periodes_bilans`, `FUNC_MB_lignes_prevues`, `FUNC_MB_lignes_reglees`, `FUNC_MB_poste_standard`
- **tables (10)** : `CL_ent_bilans`, `CL_ent_bilans_postes`, `CL_ent_bilans_projets`, `CL_ent_bilans_registre`, `CL_ent_bilans_totaux`, `CL_res_bilans`, `CL_res_bilans_postes`, `CL_res_bilans_projets`, `CL_res_bilans_registre`, `CL_res_bilans_totaux`

### `13-cloture.sql`

- **procedures (3)** : `PROC_CL_cloture`, `PROC_CL_cloture_impacts`, `PROC_CL_cloture_points`
- **functions (9)** : `FUNC_CL_cloture`, `FUNC_CL_cloture_cadre`, `FUNC_CL_cloture_entrees`, `FUNC_CL_cloture_entrees_communes`, `FUNC_CL_cloture_impacts`, `FUNC_CL_cloture_impacts_entrees`, `FUNC_CL_cloture_points`, `FUNC_CL_cloture_points_entrees`, `FUNC_CL_lignes_cloture`
- **tables (6)** : `CL_ent_cloture`, `CL_ent_cloture_impacts`, `CL_ent_cloture_points`, `CL_res_cloture`, `CL_res_cloture_impacts`, `CL_res_cloture_points`

### `14-projet-de-vie.sql`

- **procedures (5)** : `PROC_CL_vie_a_traiter`, `PROC_CL_vie_cycle`, `PROC_CL_vie_natures`, `PROC_CL_vie_projets`, `PROC_CL_vie_resultats`
- **functions (13)** : `FUNC_CL_vie_a_traiter`, `FUNC_CL_vie_a_traiter_entrees`, `FUNC_CL_vie_cadre`, `FUNC_CL_vie_cycle`, `FUNC_CL_vie_cycle_entrees`, `FUNC_CL_vie_entrees_communes`, `FUNC_CL_vie_lignes`, `FUNC_CL_vie_natures`, `FUNC_CL_vie_natures_entrees`, `FUNC_CL_vie_projets`, `FUNC_CL_vie_projets_entrees`, `FUNC_CL_vie_resultats`, `FUNC_CL_vie_resultats_entrees`
- **tables (10)** : `CL_ent_vie_a_traiter`, `CL_ent_vie_cycle`, `CL_ent_vie_natures`, `CL_ent_vie_projets`, `CL_ent_vie_resultats`, `CL_res_vie_a_traiter`, `CL_res_vie_cycle`, `CL_res_vie_natures`, `CL_res_vie_projets`, `CL_res_vie_resultats`

### `15-projets-finances.sql`

- **procedures (2)** : `PROC_MP_vie_financement`, `PROC_MP_vie_synthese`
- **functions (5)** : `FUNC_MP_vie_entrees_communes`, `FUNC_MP_vie_financement`, `FUNC_MP_vie_financement_entrees`, `FUNC_MP_vie_synthese`, `FUNC_MP_vie_synthese_entrees`
- **tables (4)** : `MP_ent_vie_financement`, `MP_ent_vie_synthese`, `MP_res_vie_financement`, `MP_res_vie_synthese`

### `16-postes.sql`

- **procedures (2)** : `PROC_MB_postes`, `PROC_MB_postes_totaux`
- **functions (5)** : `FUNC_MB_postes`, `FUNC_MB_postes_entrees`, `FUNC_MB_postes_entrees_communes`, `FUNC_MB_postes_totaux`, `FUNC_MB_postes_totaux_entrees`
- **tables (4)** : `MB_ent_postes`, `MB_ent_postes_totaux`, `MB_res_postes`, `MB_res_postes_totaux`

### `17-perspectives.sql`

- **procedures (2)** : `PROC_MB_impact`, `PROC_MB_perspectives`
- **functions (5)** : `FUNC_MB_impact`, `FUNC_MB_impact_entrees`, `FUNC_MB_perspectives`, `FUNC_MB_perspectives_entrees`, `FUNC_MB_perspectives_entrees_communes`
- **tables (4)** : `MB_ent_impact`, `MB_ent_perspectives`, `MB_res_impact`, `MB_res_perspectives`

### `18-reglements-cycles.sql`

- **procedures (1)** : `PROC_MP_reglements_cycles`
- **functions (2)** : `FUNC_MP_reglements_cycles`, `FUNC_MP_reglements_cycles_entrees`
- **tables (2)** : `MP_ent_reglements_cycles`, `MP_res_reglements_cycles`


## 6. Les garde-fous (CI)

| Contrôle | Ce qu'il bloque |
|---|---|
| `controle:calculs-js` | Un nouveau calcul JS sur les données (plafond par famille, il ne peut que baisser) |
| `controle:procedures` | Un calcul en base hors procédure, un mauvais nom, toute DDL dans `api/` |
| `controle:acces` | Un accès aux données hors du standard (`socle.lecture`, `om`) |
| `controle:calculs` | Un chiffre affiché qui serait calculé à l'écran ou hors du registre des calculs |

## 7. Tableau final : les calculs basculés, par famille

Il s'agit des fonctions JavaScript qui faisaient un calcul métier sur les données (inventaire du garde-fou, 17/12).

| Famille | Avant (17/12) | Après (18/12, PR #207) | Où sont passés les calculs |
|---|---|---|---|
| Budget | 16 | **0** | `11-budget.sql`, `16-postes.sql`, `17-perspectives.sql` (MB_) |
| Financement | 14 | **0** | `10-financement.sql`, `15-projets-finances.sql`, `18-reglements-cycles.sql` (MP_) |
| Cycle | 19 | **1** | `07-cycles.sql`, `12-bilans.sql`, `13-cloture.sql`, `14-projet-de-vie.sql` (CL_). Reste : l'horizon météo, gardé en JS |
| Patrimoine | 4 | **0** | Lectures en base et fonctions pures |
| Noyau | 0 | **0** | |
| Réglages | 7 | **0** | `09-reglages.sql` (formules traduites en SQL, réglages typés) |
| BPM | 49 | **0** | `14` à `18` (CL_, MP_, MB_) et fonctions pures |
| Calendrier | 4 | hors programme | Module d'affichage, ta décision du 18/12 |
| **Total** | **113** | **1** | |
| Contrôles de type (isNumber…) | 70 | **0** | Le type est forcé dans le SQL qui renvoie la donnée |

**Ce qui reste en JavaScript, et pourquoi :**
- **1 calcul** : l'horizon de la météo. C'est une somme des évènements du calendrier, qui est hors programme. Il est
  gardé avec ton accord.
- **94 fonctions pures**. Elles calculent à partir de leurs seuls paramètres : dates, conversions, arrondis, euros.
  Elles font aussi les **totaux des listes déjà renvoyées par la base** : registre filtré, flux des projets, résumé
  des actions du cycle, totaux de la page Règlements par cycle. Ces totaux suivent les filtres et la recherche de
  l'écran : ils additionnent exactement les lignes affichées.
- **72 fonctions techniques** : validation, formats, routes. Elles ne font aucun calcul métier.

**Contrôle de chaque bascule :** à chaque PR, les mêmes écrans sur la copie de ta base et sur un foyer d'essai, à 2
dates, avant et après. Résultat : **0 écart**. Les relevés sont dans `revue-modele/releves-*.md`.

## 8. Prochaine étape opérationnelle (planification nocturne)

L'outillage de préparation nocturne et de nettoyage est livré par la PR #208 (`npm run base:preparer`, `npm run base:nettoyer`, script `deploy/preparer-nuit.sh`, ~1,30 s pour 18 profils / 486 empreintes). Son inscription en tâche planifiée (`launchd` sur le Mac ou `cron`/timer sur serveur) reste en attente de ton accord.
