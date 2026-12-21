# Bible `CHUB` — Tome 5 : Délimitation Moteur (`M_`), Transmission `M_EXT_` & Symétrie des 5 Sections

> **Statut** : Référence architecturale (Série B · Tome 5/9) — Complément de [DOCUMENTATION-CHUB.md](./DOCUMENTATION-CHUB.md) (Socle `00`), de [MOTEUR-M-EXT.md](./MOTEUR-M-EXT.md) et du [Tome 4](./DOCUMENTATION-CHUB-PROPAGATION-VERTICALE.md).
> **Strates couvertes** : découpe horizontale stricte **`S1` Cœur SQL `M_` · `S2` Enveloppe `N-1` · `S3` Modules `N0`–`N3` · les 5 sections fonctionnelles (`MQ_`, `MP_`, `MB_`, `PT_`, `CL_`) + `FN_`**.
> **Objet** : permettre, face à n'importe quelle donnée ou geste venant de l'interface, de voir immédiatement **ce qui appartient au Moteur agnostique (réutilisable dans toute application Forecast)** versus **ce qui appartient aux middlewares, aux 5 sections ou à l'application `BPM` (`N3`)**.

---

## 1. Frontière absolue du Moteur pur (`S1 SQL M_` + `S2 Enveloppe N-1`)

### Les 3 critères d'appartenance au Moteur `M_`
Un organe vit dans le Moteur (`M_` en SQL dans `current_schema()`, `m_` en JS dans `base-de-donnees/moteur/`, `shared/moteur/`, `api/src/moteur/`) si et seulement s'il satisfait simultanément :
1. **Zéro dépendance montante** : aucun import vers `api/src/modules/`, `api/src/produit/`, `shared/produit/` ; aucune référence aux tables métier (`MQ_`, `MP_`, `MB_`, `PT_`, `CL_`, `FN_`) ni aux routes/noms d'interfaces (`bpm-astra`, `mon-projet-de-vie`).
2. **Extractibilité boîte noire prouvée** : les 3 dossiers moteur démarrent et exécutent une application financière tierce hors du dépôt sans `sections.json` ni aucun fichier produit (`moteur-autonome.test.mjs`, `moteur-extraction.test.mjs`, `M_ENGINE_VERSION = '3.0.0'`).
3. **Spécialisation assumée « Forecast financier & Angular » (Arbitrages D1 & D3)** : les concepts génériques d'un moteur de prévision financière (enveloppes `M_envelopes*`, plafonds `M_budget_caps`, cycles `M_cycle_links`/`M_cycles`, clôtures `M_closures`/`M_closing_decisions`, instantanés `M_snapshots*`, simulateur `M10b`, introspection Angular et Frontière #1 `m_flux.mjs`) font **pleinement partie du moteur**. À l'inverse, tout ce qui relie ces concepts aux *tâches*, *projets*, *patrimoine* ou *BPM* vit **au-dessus** (`FN_envelope_rules` en N2, `CL_bpm_compositions` en N3).

### Les 10 organes du Moteur (`M1` → `M10`) lus par leur service rendu au fonctionnel

| Organe | Capacité générique fournie au-dessus | Objets SQL `M_` principaux (`S1`) | Services JS `N-1` (`S2`) | Ce qui reste HORS moteur (`N0`–`N3`) |
| :-: | --- | --- | --- | --- |
| **M1** | Registre modulaire, isolation P1–P6, contexte, 37 erreurs, validation, horloge | `M_tables`, `M_colonnes` | `m_registre`, `m_portee`, `m_erreurs`, `m_validation` | Déclaration des modules métier |
| **M2** | Stockage partitionné `user_id`, ACID `REPEATABLE READ`, CoW, `M_versions` O(1), rechargement sans perte | `M_store`, `M_partitions`, `M_versions`, `M_empreintes`, `M_lancements`, `M_resultats` | `m_sgbd`, `m_gestionnaire`, `m_brouillon`, `m_changements` | Schémas métier `<SEC>_*` |
| **M3** | Object Management, commandes idempotentes, états/transitions, leviers `M_EXT_L_muter`, flux 4 classes | `M_objet_meta`, `M_details`, `M_etats`, `M_transitions`, `M_diagnostics`, `M_VIEW_{orphelins,garanties}` | `m_om`, `m_inspecteur`, `m_flux`, `m_cibles` | Catalogue des 19 états produit (`shared/produit/etats.mjs`) |
| **M4** | Pré-compilateur `@formule` (`plpgsql STABLE`), auto-génération `PROC_*`, réglages, RBAC | `M_traitements`, `M_procedures`, `M_formules`, `M_reglages`, `M_listes`, `M_lectures` | `m_formules`, `m_reglages/*`, `m_lectures/*` | Formules des 36 métriques `bpm.*` et 99 calculs produit |
| **M5** | HTTP/CSRF/SSE/`LISTEN`, auth, RJSF Texte pur, `CHUB` générique (`m_chub_bus`), AA, introspection | `M_interfaces`, `M_journal`, `M_limites` | `m_http`, `m_auth`, `m_chub_bus`, `m_chub`, `m_texte`, `m_applications`, `m_introspection/*` | `CHUB_CATALOGUE` (85), `CHUB_INTERFACES`, textes RJSF TM |
| **M6** | Temps civil UTC, cadences, récurrences O(1) (`M_FUNC_occurrences`), calendrier unifié | `M_calendar_preferences`, `M_EXT_1_flux`, `M_VIEW_calendrier` | `m_temps`, `m_calendrier/*` | Sources calendrier métier (budget, projets, patrimoine) |
| **M7** | Cycles ancrés `1..28`, clôture atomique, reports glissants, instantanés Live-or-Frozen | `M_cycle_links`, `M_cycles`, `M_closures`, `M_closing_decisions`, `M_snapshots`, `M_snapshot_items` | `m_periodes`, `m_snapshots`, `m_cloture` | Règles `bpm.verrouCycleSuivant`, 6 `closingChecks` BPM, bilans |
| **M8** | Enveloppes, demandes, dépassements, retours, abandons & traducteur | `M_envelopes`, `M_envelope_{requests,overruns,returns,abandonments}` | `m_enveloppes/m_regles` | `FN_envelope_rules` (valorisation horaire & tâches), `PROC_FN_*` |
| **M9** | Taxonomie hybride, plafonds Live-or-Frozen, primitives grand-livre & tendances | `M_budget_caps`, `M_EXT_1_taxonomie`, `M_EXT_2_plafonds`, `M_FUNC_tendance_glissante` | `m_plafonds` | Postes standard (`userType`), alertes `withCapAlerts` |
| **M10** | Hiérarchie parent ← enfants, simulateur trajectoire composée (`M10b`), signaux & parcours | — | `m_hierarchie`, `m_simulateur`, `m_signaux` | Types d'objectifs (`PT_life_goals`), 6 volets `sante`, 15 signaux météo |

---

## 2. Transmission `M_EXT_` vue depuis le fonctionnel (les 30 identifiants actifs, 0 piston mort)

Les pistons `M_EXT_` sont l'**arbre de transmission bidirectionnel** entre le Moteur `M_` et les couches métier `N0`–`N3`. En cas de moteur nu, chaque bus étage 0 compile automatiquement une vue vide typée.

```mermaid
flowchart LR
  subgraph M_N23["Strate 3 · Modules Métier (N1 Core · N2 Budget/Financement/Patrimoine · N3 BPM)"]
    MOD_B["budget (MQ_ / MB_)"]
    MOD_P["patrimoine (PT_)"]
    MOD_C["core (MP_)"]
    MOD_BPM["bpm (N3)"]
  end

  subgraph E0["Étage 0 · 7 Bus d'admission SQL (M_EXT_0_*)"]
    B1["M_EXT_0_mouvements\nM_EXT_0_series\nM_EXT_0_elements\nM_EXT_0_liens_enveloppes\nM_EXT_0_taxonomie"]
    B2["M_EXT_0_evenements"]
    B3["M_EXT_0_points (3 branches)"]
  end

  subgraph E12["Étages DAG strict j < k (SQL M_)"]
    E1["Étage 1 : M_EXT_1_flux · M_EXT_1_taxonomie"]
    E2["Étage 2 : M_EXT_2_enveloppes · M_EXT_2_points · M_EXT_2_plafonds"]
  end

  MOD_B --> B1
  MOD_P --> B2
  MOD_BPM --> B3
  B1 --> E1 --> E2
  B2 --> E1
  B3 --> E2
  E2 -->|"Lectures 2-RTT + Leviers JS M_EXT_{C,G,H,T,L}"| MOD_BPM
```

### Cartographie fonctionnelle des 14 extensions JS typées (`M_EXT_<C|G|H|T|L>_*`)

| Famille | Identifiant exact | Rôle précis | Geste / appel utilisateur qui l'actionne |
| :-: | --- | --- | --- |
| **`C` Contrat** | `M_EXT_C_schema` | Déclaration du schéma SQL propre à un module (`colonnes`, `index`, `checks`, `FK`) compilé par `m_installer` | Installation / mise à jour base (`N0`–`N3`) |
| **`C` Contrat** | `M_EXT_C_contratsEtage0` | Contrats de types SQL des 7 bus `M_EXT_0_*` (vue vide typée si moteur nu) | Démarrage & vérification DAG (`controle:moteur`) |
| **`G` Garde** | `M_EXT_G_DeplacementTacheFinancee` | Bloque tout changement de `projectId` sur une tâche ayant part, demande ouverte ou dépense financée | Déplacement/détachement de tâche (`N1 core` `PUT /api/core/tasks/:id`) |
| **`G` Garde** | `M_EXT_G_CategorieChargeValide` | Valide la cohérence d'une catégorie de charge `MB_charge_categories` | Mutations `N2 budget` sur catégories *(ignoré par BPM)* |
| **`G` Garde** | `M_EXT_G_PointDepartFige` | Interdit toute modification (y compris mise à `null`) de `openingStock`/`openingDate` déjà posés (`409 FROZEN_FIELD`) | `PATRIMOINE.MODIFIER`, `DEMARRAGE.EXECUTER` |
| **`H` Hook** | `M_EXT_H_SyncNomBudgetSurProjet` | Propage le renommage d'un `MP_core_projects` vers le `MB_budgets.name` associé | Renommage projet (`N1 core` `PUT /api/core/projects/:id`) |
| **`H` Hook** | `M_EXT_H_RetourTacheTerminee` | Déclenche automatiquement `M_envelope_returns` en opération/récurrence de revenu sur le budget de vie dès `task.status = 'done'` | Passage tâche à `done` (`N1 core`) ou `TACHE.RETOUR.CONFIGURER` sur tâche déjà `done` |
| **`T` Traducteur** | `M_EXT_T_enveloppe` | Traduit une enveloppe moteur `M_envelopes` en projection enrichie N2 | Toutes lectures `financement` / `bpm` |
| **`T` Traducteur** | `M_EXT_T_enveloppeProjet` | Traduit une enveloppe avec règles projet `FN_envelope_rules` et tâches | `PROJETS.VUE_ENSEMBLE.LIRE`, `PROJETS.DETAIL.LIRE`, `TACHES.VUE_ENSEMBLE.LIRE` |
| **`L` Levier** | `M_EXT_L_muter` | Mutation atomique standardisée OM (avec `expectedRevision`, `mode: 'upsert'`, gardes & transitions) | 16+ commandes `OPERATION.*`, `RECURRENCE.*`, `CYCLE.CONFIGURER`, `VISION.MODIFIER`, `PROJET.*` |
| **`L` Levier** | `M_EXT_L_figer` | Persiste atomiquement un instantané complet (`M_snapshots` + `M_snapshot_items` `'cap'`/`'project'`) au `COMMIT` | `CLOTURE.FINALISER`, `CLOTURE.DIRECTE.EXECUTER` |
| **`L` Levier** | `M_EXT_L_reporter` | Enregistre ou annule une décision de report dans `M_closing_decisions` | `CLOTURE.DECIDER` |
| **`L` Levier** | `M_EXT_L_cloturer` | Exécute les reports glissants (`MQ_operations` `carried:true`) et passe `M_closing_decisions` à `'applied'` | `CLOTURE.FINALISER` |
| **`L` Levier** | `M_EXT_L_plafond` | Crée/met à jour atomiquement un plafond dans `M_budget_caps` (`active`/`pending`/`removed`) | `PLAFONDS.DEFINIR`, `initRecurringCaps` via `ENTREE.CREER` |

---

## 3. Symétrie des 5 sections fonctionnelles + 4 zones techniques (`shared/sections.json`)

### Table de souveraineté des 9 zones du dépôt

| Zone | Préfixe | Nature | Promesse & ce qu'elle décide seule | Collections / Tables propres (`S1`) | Délégué au Moteur `M_` |
| --- | :-: | :-: | --- | --- | --- |
| **1. Mon quotidien** | `MQ_` | Métier | *Vivre le cycle* : ce qui s'est réellement passé (règlements, montants/dates réels, imprévus) | `MQ_operations` *(+ imports)* | Temps/occurrences `M6`, calendrier `M6`, OM `M3` |
| **2. Mes projets** | `MP_` | Métier | *Réaliser* : projets noyau, tâches, temps prévu/passé, avancement | `MP_core_projects`, `MP_tasks` | Hiérarchie `M10`, enveloppes `M8`, hooks `M_EXT_H_*` |
| **3. Mon budget** | `MB_` | Métier | *Prévoir* : budgets (`life`/`standard`), récurrences, postes, épargne visée | `MB_budgets`, `MB_recurrences`, `MB_cost_centers`, `MB_charge_categories` | Plafonds `M_budget_caps` (`M9`), occurrences (`M6`) |
| **4. Patrimoine** | `PT_` | Métier | *Accumuler & fixer le cap* : point de départ, capitalisations, corrections admin, objectifs datés | `PT_patrimoines`, `PT_capitalizations`, `PT_corrections`, `PT_life_goals` | Garde `M_EXT_G_PointDepartFige`, simulateur `M10b` |
| **5. Cycles** | `CL_` | Métier | *Valider & clôturer* : assemblage `BPM` de la composition | `CL_bpm_compositions` | `M_cycle_links`, `M_cycles`, `M_closures`, `M_closing_decisions`, `M_snapshots*` (`M7`) |
| **6. Financement** | `FN_` | Technique `N2` | *Financer* : règles métier de coût horaire/tâches et calculs de ventilation/abandon | `FN_envelope_rules`, caches `FN_res_{enveloppes,ventilations,abandon,reglements}` | Stockage générique `M_envelopes*` (`M8`) |
| **7. Moteur** | `M_` | Technique `S1/S2` | *Exécuter* : 10 organes génériques agnostiques | `M_interfaces`, `M_envelopes*`, `M_cycle*`, `M_closures`, `M_closing_decisions`, `M_budget_caps`, `M_snapshots*`, `M_versions`, `M_formules`, `M_traitements`, … | — *(est le moteur)* |
| **8. Réglages** | `REG_` | Technique `N0` | *Régler* : paramètres site/profil, journal, snapshots réglages, droits RBAC | `REG_parameters`, `REG_profile_parameters`, `REG_settings_{journal,rights,snapshots}` | Pré-compilateur `M4`, sync `M_interfaces` |
| **9. Système** | `SY_` | Technique `N0` | *Socle commun* : utilisateurs, credentials, reçus d'idempotence | `SY_users`, `SY_credentials`, `SY_creation_requests` | Auth/Sessions `M5`, idempotence `M3` |

*(Rappel Q3/Q12 : les **5 applications autonomes** `AA_<SEC>_*` sont **hors scope du socle** — leur jonction Entrées/Sorties est traitée dans le [Tome 8](./DOCUMENTATION-CHUB-APPLICATIONS-ET-EVOLUTIONS.md).)*

### Les 9 flux inter-sections officiels (`shared/sections.json`) reliés à `CHUB` et `M_EXT_`

| # | De → Vers | Flux officiel | Ce qui circule concrètement | Demandes `CHUB` / Pistons clés |
| :-: | --- | --- | --- | --- |
| **1** | `Budget` → `Quotidien` | **Échéances prévues** | Les récurrences `MB_recurrences` se matérialisent en mouvements à régler | `M_EXT_0_series` → `M_EXT_1_flux` · `RECURRENCE.{REGLER,ECARTER,RETABLIR}` |
| **2** | `Budget` → `Projets` | **Enveloppes** | Attribution d'enveloppe, parts de tâches et autorisations de dépassement | `M_EXT_T_enveloppeProjet` · `PROJET.ENVELOPPE.ALLOUER`, `TACHE.PART.*`, `DEPASSEMENT.*` |
| **3** | `Projets` → `Quotidien` | **Flux des projets** | Les achats/revenus des tâches entrent dans le registre (`accountingDate`) | `VIEW_MP_imputations` · `MOUVEMENTS.{REGISTRE,FLUX_PROJETS}`, `ENTREE.CREER` |
| **4** | `Quotidien` → `Cycles` | **Réel du cycle** | Mouvements réglés, ouverts et écartés alimentant la clôture et le résultat | `M_EXT_0_mouvements`, `M_EXT_0_points` · `CLOTURE.PARCOURS.LIRE` |
| **5** | `Budget` → `Cycles` | **Prévisions & plafonds** | État des plafonds figés à la clôture et révisions de prévisions | `M_EXT_2_plafonds` + `M_EXT_L_figer` (`kind='cap'`) · `BILANS.DETAIL.LIRE` |
| **6** | `Projets` → `Cycles` | **Décisions de financement** | Demandes/dépassements ouverts dans la checklist + facturation fin de cycle | `M_EXT_0_points` (branches 2 & 3) · `CLOTURE.DECIDER`, `PROJET.DEPASSEMENTS.FACTURER` |
| **7** | `Cycles` → `Patrimoine` | **Résultat capitalisé** | Versement signé du résultat du cycle clos dans `PT_capitalizations` | `CLOTURE.FINALISER` → `recordClosure` → `PT_capitalizations` |
| **8** | `Patrimoine` → `Budget` | **Épargne visée** | Objectif d'épargne / excédent et provisions d'objectifs guidant le budget | `VISION.MODIFIER`, `PILOTAGE.DIRECTIVES.LIRE`, `OBJECTIFS.PROVISIONS.LIRE` |
| **9** | `Patrimoine` → `Projets` | **Financement hors cycle** | Projets prélevés directement sur le patrimoine + geste *« En faire un projet »* | `PROJETS.CREER` (`fundingSource:'patrimoine'`), `projets.prelevementsPatrimoine` |

---

## 4. Matrice rapide « D'où vient cette règle ? » & Principes `P1`–`P6`

| Nature de la règle ou du comportement | Strate propriétaire unique | Pourquoi jamais ailleurs |
| --- | :---: | --- |
| Mise en page, libellé d'onglet, regroupement d'écrans (ex. volets dans Mouvements MPV), jauge cliquable | **`S6` Interface** | Chaque interface met en scène librement sans dupliquer le back-office (*« Retirer pour préciser »*). |
| Rétention d'IDs/révisions (`4a`), génération `requestKey` (`3`), confirmation 2 temps sur `capAlerts`, debounce SSE | **`S5` Zone Tampon** | La Présentation pure ignore l'infrastructure HTTP, les révisions et les identifiants. |
| Unicité `1 jeu de données = 1 demande`, projection 4 classes, choix de l'interface active, verrouillage interfaces inactives | **`S4` CHUB** | Goulet neutre unique indépendant de chaque habitacle. |
| Composition multi-modules (parcours 5 étapes, 6 volets `sante`, 36 métriques `bpm.*`, 6 `closingChecks`, 15 signaux météo) | **`N3` Application (`BPM`)** | Orchestre plusieurs middlewares `N2` sans posséder leurs données sources. |
| Règles métier d'un domaine (`operationGuard`, valorisation horaire `FN_envelope_rules`, `fundingSourceLocked`, `ONE_ACCORD_PER_TASK`) | **`N2` Middleware** | Réutilisable par toute future application `N3` branchée sur ce middleware. |
| Existence d'un projet ou d'une tâche, statut `todo/doing/blocked/done`, heures prévues/passées | **`N1` Noyau (`core`)** | Partagé entre le socle (`BPM`), le calendrier et les applications autonomes (`AA_MP_*`). |
| Authentification, comptes, droits RBAC, paramètres, dictionnaire RJSF TM | **`N0` Socle système** | Transverse à tout le site. |
| ACID, partitionnement `user_id`, `M_versions` O(1), 2-RTT, `@formule`, `M_snapshots`, `M_envelopes`, `M_budget_caps`, `M_cycles`, `M10b` | **`S2/S1` Moteur `M_`** | Agnostique du produit, extractible boîte noire, garanti par `controle:moteur`. |

### Rappel opérationnel des 6 principes d'isolation (`P1`–`P6`, appliqués au runtime par `m_portee.mjs`)
- **P1 (Lectures déclarées)** : un module ne lit que les natures/lectures déclarées dans `reads` / `dependsOn` (`500 LAYER_VIOLATION` sinon).
- **P2 (Écriture propriétaire & zéro suppression physique)** : seul le module propriétaire écrit ses natures via OM (`500 WRITE_OUTSIDE_DOMAIN` / `UNTRACKED_WRITE`) ; tout retrait est logique (`cancelled` / `removed`).
- **P3 (Dépendances acycliques par niveau)** : un module `Nk` ne dépend que de `<= Nk` (et `N-1` n'importe jamais `N0`–`N3`).
- **P4 (Zéro état ambiant)** : toute lecture passe par `stateOf(ctx)` dans la requête (`500 AMBIENT_STATE` sinon).
- **P5 (Isolation stricte par partition `user_id`)** : aucune écriture/lecture hors partition du profil actif (`500 WRITE_OUTSIDE_PARTITION` / `404 NOT_FOUND`).
- **P6 (Unicité des calculs en base)** : zéro jumeau de calcul métier en JS (`controle:calculs-js` à `0`) ; toute vérité chiffrée vient des procédures SQL et des formules administrées.


---

## 5. Spécification complète des 12 pistons SQL (`7` Étage 0 + `5` Étages DAG `1–2`)

Toute vue SQL de transmission respecte la règle statique **`j < k`** vérifiée par `controle:moteur`. Sur un moteur nu sans module métier branché, `m_compilerExtensionsSql` génère automatiquement une vue vide strictement typée (`WHERE false`).

| Étage | Piston SQL exact | Producteur(s) métier (`S3`) | Rôle fonctionnel & contrat de données | Consommateur(s) moteur (`S1`) |
| :-: | --- | --- | --- | --- |
| **0** | `M_EXT_0_mouvements` | `budget` (`MQ_operations`) | Expose les mouvements ponctuels et règlements matérialisés (montants, dates prévue/réelle/imputation, statut, poste, enveloppe) | `M_EXT_1_flux`, `M_FUNC_enveloppe_flux` |
| **0** | `M_EXT_0_series` | `budget` (`MB_recurrences`) | Expose les définitions récurrentes actives (cadence, 1re date, fin, montant, sens, poste) | `M_EXT_1_flux` (via `M_FUNC_occurrences`) |
| **0** | `M_EXT_0_elements` | `budget` (`MP_tasks` / éléments financés) | Expose les éléments rattachés à une enveloppe (part allouée, heures prévues/passées, statut) | `M_EXT_2_enveloppes`, `PROC_FN_ventilations` |
| **0** | `M_EXT_0_liens_enveloppes` | `budget` (`MB_budgets` ↔ `M_envelopes`) | Relie chaque enveloppe générique `M8` à son entité consommatrice et à son parent (budget de vie) | `M_EXT_2_enveloppes`, `M_FUNC_enveloppe_*` |
| **0** | `M_EXT_0_taxonomie` | `budget` (`MB_cost_centers` + catalogue standard) | Expose le référentiel unifié des postes (`std:*` + `cc_*`) et leur sens (`charge`/`income`) | `M_EXT_1_taxonomie` |
| **0** | `M_EXT_0_evenements` | `patrimoine` (`PT_life_goals`) | Expose les jalons datés vers le calendrier unifié *(note terrain : décalage de colonnes héritées signalé au Socle `00` §11.2)* | `M_VIEW_calendrier` |
| **0** | `M_EXT_0_points` | `bpm` (**3 branches `UNION ALL`**) | Réunit en un flux unique les points ouverts de clôture : (1) opérations/échéances ouvertes ou écartées, (2) `M_envelope_overruns` ouverts, (3) `M_envelope_requests` où `overrunId IS NULL` | `M_EXT_2_points` |
| **1** | `M_EXT_1_flux` | Moteur `M6` (`M_EXT_0_mouvements` + `M_EXT_0_series`) | Propose la chronologie unifiée des flux réels et projetés (sans double comptage entre occurrences virtuelles et matérialisées) | `M_VIEW_calendrier`, `PROC_MB_echeances`, `M_EXT_2_*` |
| **1** | `M_EXT_1_taxonomie` | Moteur `M9` (`M_EXT_0_taxonomie`) | Normalise la taxonomie des postes par partition utilisateur | `M_EXT_2_plafonds`, `PROC_MB_postes` |
| **2** | `M_EXT_2_enveloppes` | Moteur `M8` (`M_envelopes*` + `M_EXT_0_{mouvements,elements,liens}`) | Calcule en SQL pur le plafond effectif (`ceilingCents`), consommé, disponible, dépassements et état de chaque enveloppe | `PROC_FN_{enveloppes,ventilations,reglements,abandon}` |
| **2** | `M_EXT_2_points` | Moteur `M7` (`M_EXT_0_points` + `M_closing_decisions`) | Croise chaque point de clôture avec sa décision active/appliquée et calcule la complétude du parcours | `PROC_CL_cloture_points`, `PROC_CL_cloture` |
| **2** | `M_EXT_2_plafonds` | Moteur `M9` (`M_budget_caps` + `M_snapshot_items` + `M_EXT_1_taxonomie`) | Implémente le **Live-or-Frozen natif en SQL** : lit `M_budget_caps` si période ouverte, `M_snapshot_items (kind='cap')` si `closureId` fourni | `PROC_MB_postes`, `PROC_MB_postes_totaux`, `withCapAlerts` |

## 6. Convention de préfixage SQL & symétrie de localisation

| Préfixe SQL | Strate | Rôle exact | Exemples canoniques |
| :-: | :-: | --- | --- |
| **`M_`** | `S1` Moteur | Surpasse `FUNC_`/`PROC_`/`VIEW_`/`TRIG_` ; isole tout le moteur par simple tri alphabétique dans `current_schema()` | `M_interfaces`, `M_envelopes`, `M_snapshots`, `M_versions`, `M_PROC_ouvrir_lots`, `M_EXT_2_plafonds` |
| **`FN_`** | `N2` Middleware | Détail relationnel spécifique tâches/horaire + tables cache de résultats du middleware transverse `financement` | `FN_envelope_rules`, `FN_res_{enveloppes,ventilations,abandon,reglements}` |
| **`MQ_` / `MP_` / `MB_` / `PT_` / `CL_`** | `N1`–`N3` Métier | Collections propriétaires des 5 sections + caches `<SEC>_res_*` générés par `M_PROC_declarer_procedure` | `MQ_operations`, `MP_tasks`, `MB_recurrences`, `PT_patrimoines`, `CL_bpm_compositions` |
| **`REG_` / `SY_`** | `N0` Socle | Paramétrage/RBAC/audit site (`REG_`) et comptes/reçus système (`SY_`) | `REG_parameters`, `REG_settings_rights`, `SY_users`, `SY_creation_requests` |
| **`AA_<SEC>_`** | Hors-socle | Stockage souverain des 5 applications autonomes (auto-installé depuis `donnees.json`, jamais lu par le moteur) | `AA_MP_*` (`18` tables PRINCE2) |
