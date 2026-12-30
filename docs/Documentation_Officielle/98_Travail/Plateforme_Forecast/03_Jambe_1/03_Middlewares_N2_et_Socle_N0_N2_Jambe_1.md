# Jambe 1 · Socle N0–N2 & Middlewares N2 Historiques

> **Clé Pivot de l’élément** : `PF-J1N-0001` .. `PF-J1N-0796` (onglet Excel : `03c_J1_Socle_N0_N2` dans `00_PILOTAGE-REVUE-PLATEFORME-FORECAST.xlsx`)  
> **Position dans l’architecture** : Jambe 1 · Étages N0, N1 et N2 (châssis livré en mode `nue` DSI)  
> **Périmètre** : Les 11 modules N0–N2 standards de la Jambe 1 (hors moteur `f_moteur/` exclu) et leurs scripts SQL `base-de-donnees/objets/`.  
> **Inventaire** : **80 fichiers** (65 code/config · 15 SQL) · **796 objets & fonctions code**.

---

## 1. En-tête — Fichiers de rattachement (Code & SQL)

| Fichier (code ou SQL) | Type | Portée | Statut Gel J1 | Objets / Fonctions | Rôle résumé |
| :--- | :--- | :--- | :--- | ---: | :--- |
| `api/src/modules/administration/index.mjs` | MJS | Socle N0–N2 (Jambe 1 · greffé J2) | Gelé SHA-256 | 94 | Administration (transverse) : paramètres effectifs, formules des chiffres présentés, journal des écritures et supervision des erreurs. Les invariants ne sont j… |
| `api/src/modules/administration/introspection.mjs` | MJS | Socle N0–N2 (Jambe 1 · greffé J2) | Gelé SHA-256 | 1 | Introspection des réglages (Axe 4) : carte des réglages, sources du contenu RJSF TM, champs saisis et contrôle des écrans. Extrait d'administration/index.mjs p… |
| `api/src/modules/administration/page-module.mjs` | MJS | Socle N0–N2 (Jambe 1 · greffé J2) | Gelé SHA-256 | 2 | La page de configuration d'un module ('/admin/<Module>') : ce qu'il est, ses paramètres, et, s'il sert des applications, ce que chacune attend de lui. Le modul… |
| `api/src/modules/administration/reglages.mjs` | MJS | Socle N0–N2 (Jambe 1 · greffé J2) | Gelé SHA-256 | 18 | Section technique Réglages : journal des réglages et points de restauration (tables REG_). - Le journal se lit dans l'historique complet que chaque paramètre g… |
| `api/src/modules/applications/index.mjs` | MJS | Socle N0–N2 (Jambe 1 · greffé J2) | Gelé SHA-256 | 20 | Données des applications autonomes (niveau 2, middleware transverse) : la base commune servie à toutes les applications autonomes et hybrides. Chaque collectio… |
| `api/src/modules/budget/api.mjs` | MJS | Socle N0–N2 (Jambe 1 · greffé J2) | Gelé SHA-256 | 34 | P3 · Façade publique du middleware Budget : la seule porte d'import pour les modules qui en dépendent. Tout le reste du dossier est privé. Les commandes et lec… |
| `api/src/modules/budget/cycles.mjs` | MJS | Socle N0–N2 (Jambe 1 · greffé J2) | Gelé SHA-256 | 5 | Budget Management — cadre du cycle d'un budget : sa liaison (jour d'ancrage, date de départ), ses cycles ouverts et ses clôtures. Un budget de vie et un budget… |
| `api/src/modules/budget/funding-commands.mjs` | MJS | Socle N0–N2 (Jambe 1 · greffé J2) | Gelé SHA-256 | 4 | Commandes du financement des projets — middleware Budget (niveau 2) : enveloppes, parts des tâches, demandes de montant, retours, règlements financés. Toutes l… |
| `api/src/modules/budget/funding-extensions.mjs` | MJS | Socle N0–N2 (Jambe 1 · greffé J2) | Gelé SHA-256 | 4 | Extensions du financement des projets — middleware Budget (niveau 2) : gardes des écritures, rattachement d'une tâche, retour au budget de vie à la complétion … |
| `api/src/modules/budget/funding-fn-bridge.mjs` | MJS | Socle N0–N2 (Jambe 1 · greffé J2) | Gelé SHA-256 | 6 | Spécialisation « Projets de la vie » ('targetType: 'coreProject'') sur le middleware transverse Financement (zone FN_). Responsabilités (strictement P1/P2/P6, … |
| `api/src/modules/budget/funding-project.mjs` | MJS | Socle N0–N2 (Jambe 1 · greffé J2) | Gelé SHA-256 | 1 | Commandes de niveau projet du financement — middleware Budget (niveau 2) : dépassements demandés au budget de vie (demande, décision, facturation) et abandon o… |
| `api/src/modules/budget/funding-rules.mjs` | MJS | Socle N0–N2 (Jambe 1 · greffé J2) | Gelé SHA-256 | 40 | Règles pures des réservations des projets de la vie : régime, sources, vues et chiffres d'un projet. Source de vérité unique (Jalon F5) : zone Financement ('FN… |
| `api/src/modules/budget/funding.mjs` | MJS | Socle N0–N2 (Jambe 1 · greffé J2) | Gelé SHA-256 | 5 | Réservations de moyens des projets de la vie — middleware Budget (niveau 2). Enveloppes, parts et autorisations ne créent aucun flux financier. Seuls les mouve… |
| `api/src/modules/budget/gestes.mjs` | MJS | Socle N0–N2 (Jambe 1 · greffé J2) | Gelé SHA-256 | 7 | Budget Management — les gestes sur un mouvement, une échéance régulière et un poste. Chaque geste existe une seule fois, pour le budget d'une personne comme po… |
| `api/src/modules/budget/guards.mjs` | MJS | Socle N0–N2 (Jambe 1 · greffé J2) | Gelé SHA-256 | 2 | Budget Management — gardes et imputations des écritures : gardes des niveaux supérieurs (périodes closes, cycle en clôture, définitions récurrentes), imputatio… |
| `api/src/modules/budget/index.mjs` | MJS | Socle N0–N2 (Jambe 1 · greffé J2) | Gelé SHA-256 | 31 | Budget Management (niveau 2, middleware). Budgets (« Projet de vie » unique par user, Budgets standards des projets de la vie), centres de coût et opérations p… |
| `api/src/modules/budget/lectures.mjs` | MJS | Socle N0–N2 (Jambe 1 · greffé J2) | Gelé SHA-256 | 7 | Lectures nommées du middleware Budget (voir socle/data/lectures.mjs). Chacune est servie par une procédure PROC_MB_*, PROC_MQ_* ou PROC_MP_* de base-de-donnees… |
| `api/src/modules/budget/lines.mjs` | MJS | Socle N0–N2 (Jambe 1 · greffé J2) | Gelé SHA-256 | 27 | Lignes de Budget : opérations et occurrences ramenées à une même forme datée, sommes de période et rapport des plafonds. Fonctions pures sur l'état, sans écrit… |
| `api/src/modules/budget/operations.mjs` | MJS | Socle N0–N2 (Jambe 1 · greffé J2) | Gelé SHA-256 | 1 | Budget Management — opérations du budget d'une personne : saisie (prévue ou réglée), modification, règlement, annulation. Ce fichier ouvre les commandes ; les … |
| `api/src/modules/budget/partage/acces.mjs` | MJS | Socle N0–N2 (Jambe 1 · greffé J2) | Gelé SHA-256 | 1 | Budget partagé : lignes calculées par la base (lectures nommées) et objets rendus dans le vocabulaire du contrat. |
| `api/src/modules/budget/partage/cloture.mjs` | MJS | Socle N0–N2 (Jambe 1 · greffé J2) | Gelé SHA-256 | 1 | Clôture d'un cycle du budget partagé : son résultat et la part due de chacun sont figés tels que la base les a calculés, puis le résultat rejoint l'épargne du … |
| `api/src/modules/budget/partage/index.mjs` | MJS | Socle N0–N2 (Jambe 1 · greffé J2) | Gelé SHA-256 | 1 | Budget partagé : le budget d'un groupe (foyer, colocation, association), tenu à plusieurs dans la partition de celui qui l'a ouvert. Même modèle et mêmes table… |
| `api/src/modules/budget/partage/mouvements.mjs` | MJS | Socle N0–N2 (Jambe 1 · greffé J2) | Gelé SHA-256 | 1 | Mouvements d'un budget partagé : ses commandes et l'aperçu de leurs effets avant de valider. Les gestes sont ceux de tous les budgets (../gestes.mjs), avec les… |
| `api/src/modules/budget/partage/participants.mjs` | MJS | Socle N0–N2 (Jambe 1 · greffé J2) | Gelé SHA-256 | 2 | Budget partagé : son ouverture et ses réglages, ses participants et ses clés de répartition. |
| `api/src/modules/budget/partage/portee.mjs` | MJS | Socle N0–N2 (Jambe 1 · greffé J2) | Gelé SHA-256 | 1 | Budget partagé — portée des gestes communs (../gestes.mjs) quand un budget est tenu à plusieurs : ce que ses saisies apportent, dans les mots de son contrat, s… |
| `api/src/modules/budget/partage/postes-standard.mjs` | MJS | Socle N0–N2 (Jambe 1 · greffé J2) | Gelé SHA-256 | 2 | Catalogue de départ d’un budget partagé : les postes courants d'une famille, rangés par groupe. Chacun se renomme, s'archive ou reçoit un plafond ; le budget a… |
| `api/src/modules/budget/partage/schema.mjs` | MJS | Socle N0–N2 (Jambe 1 · greffé J2) | Gelé SHA-256 | 3 | Budget partagé : ses natures et ses colonnes. Un budget partagé, son cadre de cycle, ses postes, leurs plafonds, ses échéances, ses mouvements et ses clôtures … |
| `api/src/modules/budget/partage/structure.mjs` | MJS | Socle N0–N2 (Jambe 1 · greffé J2) | Gelé SHA-256 | 1 | Budget partagé : ses postes, leurs plafonds, et ses échéances régulières. |
| `api/src/modules/budget/partage/vocabulaire.mjs` | MJS | Socle N0–N2 (Jambe 1 · greffé J2) | Gelé SHA-256 | 10 | Du contrat du budget partagé (en français, en centimes) aux colonnes communes du module Budget, et retour. Tout le service parle du contrat ; ce fichier est le… |
| `api/src/modules/budget/personnel.mjs` | MJS | Socle N0–N2 (Jambe 1 · greffé J2) | Gelé SHA-256 | 1 | Budget Management — portée des gestes communs (gestes.mjs) pour le budget d'une personne : ce que ses saisies apportent, ses refus, les périodes qu'il garde et… |
| `api/src/modules/budget/plafonds.mjs` | MJS | Socle N0–N2 (Jambe 1 · greffé J2) | Gelé SHA-256 | 3 | Budget Management — plafonds des postes d'un budget (table M_budget_caps, une ligne par budget et par poste). Le plafond d'un poste personnel et celui d'un pos… |
| `api/src/modules/budget/project-analysis.mjs` | MJS | Socle N0–N2 (Jambe 1 · greffé J2) | Gelé SHA-256 | 7 | — |
| `api/src/modules/budget/recurrence-commands.mjs` | MJS | Socle N0–N2 (Jambe 1 · greffé J2) | Gelé SHA-256 | 1 | Budget Management — définitions récurrentes du budget d'une personne : création, modification (échéances attendues seulement), règlement et écart d'une occurre… |
| `api/src/modules/budget/recurrence.mjs` | MJS | Socle N0–N2 (Jambe 1 · greffé J2) | Gelé SHA-256 | 2 | Récurrences [P] : délègue intégralement les calculs de dates, cadences et occurrences au moteur M6 ('shared/moteur/m_temps.mjs'). |
| `api/src/modules/budget/structure.mjs` | MJS | Socle N0–N2 (Jambe 1 · greffé J2) | Gelé SHA-256 | 1 | Budget Management — structure du budget : plafonds par poste, postes personnels, catégories de dépenses, et lectures d'interface de test (Budgets, postes, défi… |
| `api/src/modules/budget/views.mjs` | MJS | Socle N0–N2 (Jambe 1 · greffé J2) | Gelé SHA-256 | 4 | Budget Management — vues et références partagées par les commandes et les lectures du middleware : Budget de vie, centres de coût, catégories de dépenses, tâch… |
| `api/src/modules/calendar/index.mjs` | MJS | Socle N0–N2 (Jambe 1 · greffé J2) | Gelé SHA-256 | 18 | Calendrier (transverse, niveau 2) : un service autonome, réutilisable par tous les modules (spec v0.4, C12). Un seul code ('engine.mjs') se comporte selon les … |
| `api/src/modules/core/api.mjs` | MJS | Socle N0–N2 (Jambe 1 · greffé J2) | Gelé SHA-256 | 8 | P3 · Façade publique du noyau Projets & Tâches ('core', niveau 1). Centralise les accesseurs des colonnes miroir de financement portées sur 'MP_core_projects' … |
| `api/src/modules/core/calendar-default.mjs` | MJS | Socle N0–N2 (Jambe 1 · greffé J2) | Gelé SHA-256 | 3 | Configuration livrée du calendrier du noyau (projets et tâches) — déclarée par le module 'core' via l'extension 'calendarDefaults' afin que 'calendar' (transve… |
| `api/src/modules/core/index.mjs` | MJS | Socle N0–N2 (Jambe 1 · greffé J2) | Gelé SHA-256 | 26 | — |
| `api/src/modules/core/lectures.mjs` | MJS | Socle N0–N2 (Jambe 1 · greffé J2) | Gelé SHA-256 | 1 | Lectures nommées du noyau Projets (voir socle/data/lectures.mjs) : lots SQL 'projects' et 'tasks' (base-de-donnees/objets/, une procédure par lecture). Les lig… |
| `api/src/modules/core/rules.mjs` | MJS | Socle N0–N2 (Jambe 1 · greffé J2) | Gelé SHA-256 | 13 | Noyau transverse : règles pures des tâches et des projets (états, complétude, temps). Aucune donnée financière ici : ni montant, ni type de Budget. |
| `api/src/modules/cycle/api.mjs` | MJS | Socle N0–N2 (Jambe 1 · greffé J2) | Gelé SHA-256 | 26 | P3 · Façade publique du middleware technique « Cycle et temps ». |
| `api/src/modules/cycle/cadences.mjs` | MJS | Socle N0–N2 (Jambe 1 · greffé J2) | Gelé SHA-256 | 4 | Cadences du temps : vocabulaire commun des répétitions, adossé aux fréquences du moteur M6 ('shared/moteur/m_temps.mjs'). |
| `api/src/modules/cycle/cycle-policy.mjs` | MJS | Socle N0–N2 (Jambe 1 · greffé J2) | Gelé SHA-256 | 6 | Politique temporelle générique des cycles (niveau 2, middleware technique — agnostique du schéma métier Budget). |
| `api/src/modules/cycle/index.mjs` | MJS | Socle N0–N2 (Jambe 1 · greffé J2) | Gelé SHA-256 | 5 | Middleware technique « Cycle et temps » : périodes du cycle, politique de clôture et cadences. Il ne porte aucun objet : ce sont les règles du temps que les mi… |
| `api/src/modules/cycle/periods.mjs` | MJS | Socle N0–N2 (Jambe 1 · greffé J2) | Gelé SHA-256 | 2 | Périodes du cycle mensuel [P] (C07) — façade produit adossée à l'organe moteur M7 ('moteur/m_cycles/m_periodes.mjs'). |
| `api/src/modules/financement/api.mjs` | MJS | Socle N0–N2 (Jambe 1 · greffé J2) | Gelé SHA-256 | 21 | Façade publique du middleware transverse Financement (zone FN_, niveau 2). Constantes canoniques, prédicats purs et noms d'extensions partagés avec la base (sc… |
| `api/src/modules/financement/index.mjs` | MJS | Socle N0–N2 (Jambe 1 · greffé J2) | Gelé SHA-256 | 16 | Financement (niveau 2, middleware transverse) : le RELAIS du moteur de Financement 'F_' (f_moteur/). Ce module ne porte plus aucune règle de financement : il b… |
| `api/src/modules/financement/lectures.mjs` | MJS | Socle N0–N2 (Jambe 1 · greffé J2) | Gelé SHA-256 | 1 | Lectures nommées du middleware transverse Financement (zone FN_). Chacune est servie par une procédure PROC_FN_* (base-de-donnees/objets/10-financement-fn.sql)… |
| `api/src/modules/financement/parametres.mjs` | MJS | Socle N0–N2 (Jambe 1 · greffé J2) | Gelé SHA-256 | 12 | Les comportements du moteur de financement qui changent selon qui s'en sert. Chaque application les règle pour elle (page d'administration de Financement) ; sa… |
| `api/src/modules/financement/partage.mjs` | MJS | Socle N0–N2 (Jambe 1 · greffé J2) | Gelé SHA-256 | 1 | Enveloppes partagées : le financement de ce qu'un groupe paie à plusieurs (un projet de foyer, d'association). Le moteur de Financement les tient ('envelopes.o… |
| `api/src/modules/financement/routes.mjs` | MJS | Socle N0–N2 (Jambe 1 · greffé J2) | Gelé SHA-256 | 17 | Routes HTTP additives du middleware transverse Financement ('/api/financement/*'). |
| `api/src/modules/financement/targets.mjs` | MJS | Socle N0–N2 (Jambe 1 · greffé J2) | Gelé SHA-256 | 4 | Registre extensible des cibles financées et des périodes de facturation : délègue à l'organe M8 ('m_enveloppes/m_regles.mjs'). |
| `api/src/modules/navigation/index.mjs` | MJS | Socle N0–N2 (Jambe 1 · greffé J2) | Gelé SHA-256 | 7 | — |
| `api/src/modules/patrimoine/api.mjs` | MJS | Socle N0–N2 (Jambe 1 · greffé J2) | Gelé SHA-256 | 4 | P3 · Façade publique du middleware Patrimoine : la seule porte d'import pour les modules qui en dépendent. |
| `api/src/modules/patrimoine/assets.mjs` | MJS | Socle N0–N2 (Jambe 1 · greffé J2) | Gelé SHA-256 | 10 | Actifs patrimoniaux et valorisation signée par type (Évolution A — middleware Patrimoine N2). - Gouverné par 'patrimoine.actifsActifs' ('modulableParApplicatio… |
| `api/src/modules/patrimoine/calendar-default.mjs` | MJS | Socle N0–N2 (Jambe 1 · greffé J2) | Gelé SHA-256 | 1 | Configuration livrée du calendrier du patrimoine (ouverture, versements et objectifs) — déclarée par le module 'patrimoine' via l'extension 'calendarDefaults' … |
| `api/src/modules/patrimoine/gestes.mjs` | MJS | Socle N0–N2 (Jambe 1 · greffé J2) | Gelé SHA-256 | 2 | Patrimoine — les gestes sur un patrimoine, ses capitalisations et ses objectifs. Chacun existe une seule fois, pour le patrimoine d'une personne comme pour l'é… |
| `api/src/modules/patrimoine/index.mjs` | MJS | Socle N0–N2 (Jambe 1 · greffé J2) | Gelé SHA-256 | 10 | — |
| `api/src/modules/patrimoine/lectures.mjs` | MJS | Socle N0–N2 (Jambe 1 · greffé J2) | Gelé SHA-256 | 1 | Lectures nommées de Patrimoine (voir socle/data/lectures.mjs) : lots SQL 'wealth' et 'running' (base-de-donnees/objets/, une procédure par lecture). Les lignes… |
| `api/src/modules/patrimoine/objectives.mjs` | MJS | Socle N0–N2 (Jambe 1 · greffé J2) | Gelé SHA-256 | 10 | Objectifs et hypothèses patrimoniales : services du middleware, utilisables sans BPM. |
| `api/src/modules/patrimoine/partage.mjs` | MJS | Socle N0–N2 (Jambe 1 · greffé J2) | Gelé SHA-256 | 2 | Épargne partagée d'un budget tenu à plusieurs : ses apports, ses retraits et ses objectifs. Même modèle que le patrimoine d'une personne, avec 'shared' à vrai.… |
| `api/src/modules/patrimoine/projection.mjs` | MJS | Socle N0–N2 (Jambe 1 · greffé J2) | Gelé SHA-256 | 13 | Projection patrimoniale (simulation, aucune écriture) — façade produit adossée à l'organe moteur M10 'm_simulateur.mjs'. Branche les types d'objectifs patrimon… |
| `api/src/modules/users/index.mjs` | MJS | Socle N0–N2 (Jambe 1 · greffé J2) | Gelé SHA-256 | 21 | Gestion des utilisateurs (transverse). Un user porte un type (individuel, famille…) qui conditionne notamment les centres de coût standards du Budget. Sa créat… |
| `base-de-donnees/objets/00-filtres.sql` | SQL | Socle N0–N2 (SQL `public` · dupliqué J2) | Gelé SHA-256 | 21 | Filtres métier standard : chaque condition qui choisit des lignes est écrite UNE fois ici. Les filtres d'état sont compilés depuis M_etats par "M_PROC_synchron… |
| `base-de-donnees/objets/00-regles.sql` | SQL | Socle N0–N2 (SQL `public` · dupliqué J2) | Gelé SHA-256 | 9 | Règles de gestion partagées par les vues. Une règle = une fonction SQL, écrite une seule fois. Elles s'appuient sur les filtres standard (00-filtres.sql). |
| `base-de-donnees/objets/01-relations.sql` | SQL | Socle N0–N2 (SQL `public` · dupliqué J2) | Gelé SHA-256 | 4 | Relations communes : des fonctions que les calculs appellent, pour un profil. PostgreSQL les fond dans la requête qui les appelle : seules les lignes du profil… |
| `base-de-donnees/objets/02-lectures.sql` | SQL | Socle N0–N2 (SQL `public` · dupliqué J2) | Gelé SHA-256 | 36 | Lectures simples : une fonction de calcul par lecture, déclarée au mécanisme commun ("M_PROC_declarer_procedure"). 'p_enregistrer => false' : ces lectures reli… |
| `base-de-donnees/objets/04-application-projets.sql` | SQL | Socle N0–N2 (SQL `public` · dupliqué J2) | Gelé SHA-256 | 6 | Lectures de l'application autonome Mes projets : installées seulement avec ses tables. Dossiers de projet : le projet et son étape courante. Un dossier reste l… |
| `base-de-donnees/objets/06-echeances.sql` | SQL | Socle N0–N2 (SQL `public` · dupliqué J2) | Gelé SHA-256 | 6 | Échéances : délègue les fenêtres et occurrences au moteur M6 (base-de-donnees/moteur/m_temps.sql). |
| `base-de-donnees/objets/07-cycles.sql` | SQL | Socle N0–N2 (SQL `public` · dupliqué J2) | Gelé SHA-256 | 11 | Cycles : façades produit adossées aux organes moteur M6/M7 ('m_temps.sql', 'm_cycles.sql', 'm_cycles_clotures.sql'). |
| `base-de-donnees/objets/10-financement-fn.sql` | SQL | Socle N0–N2 (SQL `public` · dupliqué J2) | Gelé SHA-256 | 11 | Adaptateur mince de la zone Financement (FN_) vers le moteur de Financement autonome ('"Financement"."F_EXT_*"'). Zéro calcul ni duplication SQL ici : les 11 p… |
| `base-de-donnees/objets/11-budget.sql` | SQL | Socle N0–N2 (SQL `public` · dupliqué J2) | Gelé SHA-256 | 13 | Sommes et cadres communs du budget (section Budget, MB_). Réglages lus UNE fois par requête. Une fonction qui relit un réglage à chaque ligne coûte aussi cher … |
| `base-de-donnees/objets/12-bilans.sql` | SQL | Socle N0–N2 (SQL `public` · dupliqué J2) | Gelé SHA-256 | 10 | Bilans des cycles (section Cycle, CL_). Traitements pré-compilés via M_PROC_declarer_traitement (@formule) et procédures auto-générées. |
| `base-de-donnees/objets/13-cloture.sql` | SQL | Socle N0–N2 (SQL `public` · dupliqué J2) | Gelé SHA-256 | 7 | Clôture du cycle (section Cycle, CL_). |
| `base-de-donnees/objets/16-postes.sql` | SQL | Socle N0–N2 (SQL `public` · dupliqué J2) | Gelé SHA-256 | 4 | Postes et plafonds du budget de vie (section Mon budget, MB_). |
| `base-de-donnees/objets/17-perspectives.sql` | SQL | Socle N0–N2 (SQL `public` · dupliqué J2) | Gelé SHA-256 | 6 | Perspectives du budget (section Mon budget, MB_). |
| `base-de-donnees/objets/18-reglements-cycles.sql` | SQL | Socle N0–N2 (SQL `public` · dupliqué J2) | Gelé SHA-256 | 2 | Règlements des projets de la vie par cycle (section Mes projets, MP_). |
| `base-de-donnees/objets/19-budget-partage.sql` | SQL | Socle N0–N2 (SQL `public` · dupliqué J2) | Gelé SHA-256 | 34 | Budget partagé (sections MB_ et PT_) : le budget d'un groupe, dans les mêmes tables que ceux d'une personne ('shared' à vrai). Filtres d'état, cadre, échéances… |

---

## 2. Références vers la Documentation Officielle & de Travail (lien par Clé Pivot)

| Document lié | Statut | Plage de Clés Pivots (`.md` ↔ `.xlsx`) | Lignes reliées | Citations exactes (doc) | Fichier PDF |
| :--- | :--- | :--- | ---: | ---: | :--- |
| **RJSF-DA-01** — Dossier d’Architecture — Plateforme Forecast (Jambe 1) | Officiel · Architecture (Gelé) | `PF-J1N-0001` .. `PF-J1N-0796` | 796 | 132 | `docs/Documentation_Officielle/02_Architecture/2_Plateforme_Forecast/RJSF-DA-01_Plateforme-Forecast_Dossier-architecture.pdf` |
| **RJSF-MR-01** — Manuel de Référence — Moteur du site M_ | Officiel · Architecture (Gelé) | `PF-J1N-0001` .. `PF-J1N-0796` | 796 | 132 | `docs/Documentation_Officielle/02_Architecture/1_Socle_et_Moteurs/RJSF-MR-01_Moteur-du-site_Manuel-de-reference.pdf` |
| **RJSF-MD-01** — Guide Pratique Développement & Paramétrage | Officiel · Architecture (Gelé) | `PF-J1N-0001` .. `PF-J1N-0796` | 796 | 132 | `docs/Documentation_Officielle/02_Architecture/1_Socle_et_Moteurs/RJSF-MD-01_Developpement-et-parametrage_Guide-pratique.pdf` |
| **RJSF-DE-01** — Dossier d’Architecture Exploitation & Bi-Moteur | Officiel · Architecture | `PF-J1N-0008` .. `PF-J1N-0725` | 32 | 32 | `docs/Documentation_Officielle/02_Architecture/3_Plateforme_Forecast_Exploitation/RJSF-DE-01_Plateforme-Forecast_Dossier-architecture.pdf` |
| **RJSF-DE-02** — Jambe 2 Autonome — Architecture & Raccrochage Bi-CHUB | Officiel · Architecture | `PF-J1N-0045` .. `PF-J1N-0720` | 28 | 28 | `docs/Documentation_Officielle/02_Architecture/3_Plateforme_Forecast_Exploitation/RJSF-DE-02_Jambe-2-Autonome_Architecture-et-Raccrochage.pdf` |
| **RJSF-ME-03** — Gestion des Performances & Dimensionnement | Officiel · Opérationnel | `PF-J1N-0046` .. `PF-J1N-0573` | 23 | 23 | `docs/Documentation_Officielle/03_Operationnel/1_Manuels_Exploitation/RJSF-ME-03_Gestion-performances-et-Dimensionnement.pdf` |
| **RJSF-J2-2M-01** — Architecture du Moteur 2IAM (2M_ · v2.0.0) | Intermédiaire v0.3 (04_Exploitation) | `PF-J1N-0015` .. `PF-J1N-0726` | 17 | 17 | `docs/Documentation_Officielle/04_Forecast_Exploitation_v0.1/1_Technologie_2IAM/1_Architecture_Moteur_2M/RJSF-J2-2M-01_Moteur-2IAM_Architecture-et-Pistons_v0.3.pdf` |
| **RJSF-DEV-01** — Forge Forecast N3 — Spécification Back, Bassin N2 & 2IAM | Travail (98_Travail) | `PF-J1N-0045` .. `PF-J1N-0725` | 16 | 16 | `docs/Documentation_Officielle/98_Travail/Forge_Forecast/RJSF-DEV-01_Forge-Forecast-N3_Specification-Back-Bassin-N2-et-2IAM_v0.1.pdf` |
| **RJSF-DA-02** — Dossier d’Architecture — Forecast d’Exploitation (Jambe 2) | Officiel · Architecture | `PF-J1N-0045` .. `PF-J1N-0725` | 15 | 15 | `docs/Documentation_Officielle/02_Architecture/3_Plateforme_Forecast_Exploitation/RJSF-DA-02_Plateforme-Forecast-Exploitation_Dossier-architecture.pdf` |
| **RJSF-DE-03** — Échanges Pilotage & Middlewares N2 Familles | Officiel · Architecture | `PF-J1N-0045` .. `PF-J1N-0720` | 14 | 14 | `docs/Documentation_Officielle/02_Architecture/3_Plateforme_Forecast_Exploitation/RJSF-DE-03_Echanges-Pilotage-et-Middlewares-N2-Familles_Specification.pdf` |
| **RJSF-J2-2M-02** — Modèle 2M_ (19 types, 28 contrats) & Shadow Workspace | Intermédiaire v0.3 (04_Exploitation) | `PF-J1N-0112` .. `PF-J1N-0725` | 13 | 13 | `docs/Documentation_Officielle/04_Forecast_Exploitation_v0.1/1_Technologie_2IAM/2_Specifications_2IAM/RJSF-J2-2M-02_2IAM_Modele-Donnees-Contrats-et-Exceptions_v0.3.pdf` |
| **RJSF-DEV-02** — Forge Forecast — Spécification Interface V1 & Console CHUB | Travail (98_Travail) | `PF-J1N-0112` .. `PF-J1N-0573` | 11 | 11 | `docs/Documentation_Officielle/98_Travail/Forge_Forecast/RJSF-DEV-02_Forge-Forecast_Specification-Interface-V1-et-Parcours-2IAM_v0.1.pdf` |
| **00_FEUILLE-DE-ROUTE** — Feuille de Route du Programme d’Exploitation | Officiel · Opérationnel | `PF-J1N-0045` .. `PF-J1N-0724` | 10 | 10 | `docs/Documentation_Officielle/03_Operationnel/00_FEUILLE-DE-ROUTE-PROGRAMME-EXPLOITATION.pdf` |
| **00_CATALOGUE-OUTILS** — Catalogue Général des Outils d’Exploitation Forecast | Officiel · Opérationnel | `PF-J1N-0116` .. `PF-J1N-0725` | 10 | 10 | `docs/Documentation_Officielle/03_Operationnel/2_Outils_Exploitation/00_CATALOGUE-GENERAL-OUTILS-FORECAST.pdf` |
| **RJSF-BPM-01** — Mon projet de vie (BPM) — Manuel Complet Utilisateur, IA-First & Protocole 2IAM | Travail (98_Travail · BPM) | `PF-J1N-0161` .. `PF-J1N-0725` | 10 | 10 | `docs/Documentation_Officielle/98_Travail/BPM_Mon_Projet_de_Vie/RJSF-BPM-01_Mon-Projet-de-Vie_Manuel-Complet-et-Protocole-2IAM_v1.0.pdf` |
| **RJSF-ME-02** — Manuel d’Exploitation et MCO | Officiel · Opérationnel | `PF-J1N-0045` .. `PF-J1N-0726` | 9 | 9 | `docs/Documentation_Officielle/03_Operationnel/1_Manuels_Exploitation/RJSF-ME-02_Manuel-exploitation-et-MCO.pdf` |
| **RJSF-PE-02** — Monitoring, Métriques & Projets Observabilité | Officiel · Opérationnel | `PF-J1N-0107` .. `PF-J1N-0725` | 9 | 9 | `docs/Documentation_Officielle/03_Operationnel/1_Manuels_Exploitation/RJSF-PE-02_Monitoring-Metriques-et-Projets-Observabilite.pdf` |
| **RJSF-J2-2M-04** — Raccordement Forecast, 13 Demandes CHUB.2IAM.* & Recette | Intermédiaire v0.3 (04_Exploitation) | `PF-J1N-0112` .. `PF-J1N-0720` | 9 | 9 | `docs/Documentation_Officielle/04_Forecast_Exploitation_v0.1/1_Technologie_2IAM/2_Specifications_2IAM/RJSF-J2-2M-04_2IAM_Integration-Forecast-CHUB-et-Forge_v0.3.pdf` |
| **OUT-MNT-03** — Spécification Outil Administration Base & Moteurs | Officiel · Opérationnel | `PF-J1N-0045` .. `PF-J1N-0725` | 8 | 8 | `docs/Documentation_Officielle/03_Operationnel/2_Outils_Exploitation/1_Maintenance/OUT-MNT-03_Specification-Administration-Base-et-Moteurs_v2.0.pdf` |
| **RJSF-ST-03** — GIAM dans le Code, Pré-structuration 2IAM & Table de Mapping PF-* ↔ 2IAM | Stratégie V2→V3 (Racine) | `PF-J1N-0112` .. `PF-J1N-0725` | 8 | 8 | `docs/Documentation_Officielle/RJSF-ST-03_GIAM-2IAM-et-Mapping-Cle-Pivot.pdf` |
| **OUT-PRG-01** — Spécification Pilotage Programme, Gouvernance & Portail | Officiel · Opérationnel | `PF-J1N-0045` .. `PF-J1N-0573` | 7 | 7 | `docs/Documentation_Officielle/03_Operationnel/2_Outils_Exploitation/0_Pilotage_Programme/OUT-PRG-01_Specification-Pilotage-Programme-Gouvernance-et-Portail_v2.0.pdf` |
| **2IAM-01** — 2IAM — Spécification Générale Autonome | Travail (98_Travail) | `PF-J1N-0112` .. `PF-J1N-0725` | 7 | 7 | `docs/Documentation_Officielle/98_Travail/2IAM/2IAM-01_Interface-IA-Machine_Specification-Generale_v0.2.pdf` |
| **2IAM-FC-01** — 2IAM Forecast — Implémentation Plateforme & Forge | Travail (98_Travail) | `PF-J1N-0112` .. `PF-J1N-0683` | 7 | 7 | `docs/Documentation_Officielle/98_Travail/2IAM/2IAM-FC-01_2IAM-Forecast_Implementation-Plateforme-et-Forge_v0.2.pdf` |
| **2IAM-FC-02** — Registre & Documentation des 94 IDs 2IAM du Code Forge | Travail (98_Travail) | `PF-J1N-0112` .. `PF-J1N-0719` | 7 | 7 | `docs/Documentation_Officielle/98_Travail/2IAM/2IAM-FC-02_Registre-et-Documentation-IDs-Code-Forge_v0.2.pdf` |
| **OUT-SUP-01** — Spécification Outil Supervision Métriques, Alertes & OBS | Officiel · Opérationnel | `PF-J1N-0116` .. `PF-J1N-0724` | 7 | 7 | `docs/Documentation_Officielle/03_Operationnel/2_Outils_Exploitation/3_Supervision/OUT-SUP-01_Specification-Supervision-Metriques-Alertes-et-OBS_v2.0.pdf` |
| **OUT-MNT-01** — Spécification Outil Installation, Déploiement & Configuration | Officiel · Opérationnel | `PF-J1N-0112` .. `PF-J1N-0724` | 6 | 6 | `docs/Documentation_Officielle/03_Operationnel/2_Outils_Exploitation/1_Maintenance/OUT-MNT-01_Specification-Installation-Deploiement-et-Configuration_v2.0.pdf` |
| **OUT-SUP-02** — Spécification Outil Disponibilité, Sondes & SLO | Officiel · Opérationnel | `PF-J1N-0112` .. `PF-J1N-0694` | 6 | 6 | `docs/Documentation_Officielle/03_Operationnel/2_Outils_Exploitation/3_Supervision/OUT-SUP-02_Specification-Disponibilite-Sondes-et-SLO_v2.0.pdf` |
| **RJSF-J2-2M-03** — Protocole Deux Versants, Cartographie 3D & Preuve 100 % ISO | Intermédiaire v0.3 (04_Exploitation) | `PF-J1N-0112` .. `PF-J1N-0725` | 6 | 6 | `docs/Documentation_Officielle/04_Forecast_Exploitation_v0.1/1_Technologie_2IAM/2_Specifications_2IAM/RJSF-J2-2M-03_2IAM_Protocole-Deux-Versants-et-Preuve-ISO_v0.3.pdf` |
| **GIAM-FC-01** — GIAM Forecast — Méthode d’Architecture SI DSI | Travail (98_Travail) | `PF-J1N-0161` .. `PF-J1N-0724` | 6 | 6 | `docs/Documentation_Officielle/98_Travail/GIAM_Forecast/GIAM-FC-01_GIAM-Forecast_Methode-Architecture-SI-DSI_v0.1.pdf` |
| **RJSF-PE-01** — Installation Automatisée et Projets | Officiel · Opérationnel | `PF-J1N-0097` .. `PF-J1N-0337` | 5 | 5 | `docs/Documentation_Officielle/03_Operationnel/1_Manuels_Exploitation/RJSF-PE-01_Installation-automatisee-et-Projets.pdf` |
| **RJSF-ME-01** — Méthodes d’Installation Forecast | Officiel · Opérationnel | `PF-J1N-0116` .. `PF-J1N-0720` | 5 | 5 | `docs/Documentation_Officielle/03_Operationnel/1_Manuels_Exploitation/RJSF-ME-01_Methodes-installation-Forecast.pdf` |
| **OUT-SUP-03** — Spécification Outil Performances, Baselines PG17 & Capacité | Officiel · Opérationnel | `PF-J1N-0119` .. `PF-J1N-0694` | 5 | 5 | `docs/Documentation_Officielle/03_Operationnel/2_Outils_Exploitation/3_Supervision/OUT-SUP-03_Specification-Performances-Baselines-PG17-et-Capacite_v2.0.pdf` |
| **RJSF-ST-02** — Bascule Incrémentale Maîtrisée — Paliers 2.1 à 2.7 vers la V3 | Stratégie V2→V3 (Racine) | `PF-J1N-0097` .. `PF-J1N-0683` | 4 | 4 | `docs/Documentation_Officielle/RJSF-ST-02_Bascule-Incrementale-V2-Paliers-vers-V3.pdf` |
| **RJSF-ME-00** — Portail Exploitation RJS Forecast | Officiel · Opérationnel | `PF-J1N-0116` .. `PF-J1N-0284` | 4 | 4 | `docs/Documentation_Officielle/03_Operationnel/1_Manuels_Exploitation/RJSF-ME-00_Portail-Exploitation-RJS-Forecast.pdf` |
| **RJSF-ST-01** — Standardisation du Nommage — Forecast, Objets & Variables (1–2 l.) | Stratégie V2→V3 (Racine) | `PF-J1N-0119` .. `PF-J1N-0720` | 4 | 4 | `docs/Documentation_Officielle/RJSF-ST-01_Standardisation-Nommage-Objets-et-Variables.pdf` |
| **OUT-MNT-02** — Spécification Outil Catalogue & Distribution N3 | Officiel · Opérationnel | `PF-J1N-0119` .. `PF-J1N-0284` | 3 | 3 | `docs/Documentation_Officielle/03_Operationnel/2_Outils_Exploitation/1_Maintenance/OUT-MNT-02_Specification-Catalogue-et-Distribution-N3_v2.0.pdf` |
| **OUT-MCO-02** — Spécification Outil Incidents, 12 Runbooks & GameDay | Officiel · Opérationnel | `PF-J1N-0119` .. `PF-J1N-0394` | 3 | 3 | `docs/Documentation_Officielle/03_Operationnel/2_Outils_Exploitation/2_MCO/OUT-MCO-02_Specification-Incidents-12-Runbooks-et-GameDay_v2.0.pdf` |
| **OUT-MCO-03** — Spécification Outil Ordonnanceur MCO, Tickets & KB | Officiel · Opérationnel | `PF-J1N-0119` .. `PF-J1N-0285` | 3 | 3 | `docs/Documentation_Officielle/03_Operationnel/2_Outils_Exploitation/2_MCO/OUT-MCO-03_Specification-Ordonnanceur-MCO-Tickets-et-KB_v2.0.pdf` |
| **OUT-MCO-01** — Spécification Outil MCO Nuits, Sauvegardes 3-2-1 & Rituels | Officiel · Opérationnel | `PF-J1N-0119` .. `PF-J1N-0161` | 2 | 2 | `docs/Documentation_Officielle/03_Operationnel/2_Outils_Exploitation/2_MCO/OUT-MCO-01_Specification-MCO-Nuits-Sauvegardes-321-et-Rituels_v2.0.pdf` |
| **RJSF-DA-00** — Vision & Architecture d’Ensemble (Bi-Jambe V2.0) | Officiel · Architecture (Chapeau) | `PF-J1N-0337` .. `PF-J1N-0724` | 2 | 2 | `docs/Documentation_Officielle/02_Architecture/RJSF-DA-00_Plateforme-Forecast-Globale_Vision-et-Architecture-Ensemble.pdf` |
| **RJSF-ST-00** — Stratégie V2 vers V3 — Vue d’Ensemble (Document Chapeau) | Stratégie V2→V3 (Racine) | `PF-J1N-0097` .. `PF-J1N-0097` | 1 | 1 | `docs/Documentation_Officielle/RJSF-ST-00_Strategie-V2-vers-V3_Vue-Ensemble.pdf` |

---

## 3. Catalogue organisé de haut en bas (Colonne 1 = Clé Pivot identique au `.xlsx`)

### 3.1 N0 · `users` (Profils, Comptes, Identifiants & Sécurité) (21)

| Clé Pivot | Nom de l’objet / fonction | Nature | Portée & Réutilisation | Fichier code / SQL | Signature / Rôle |
| :--- | :--- | :--- | :--- | :--- | :--- |
| `PF-J1N-0001` | `module:users` | Module Forecast | Socle N0–N2 (Jambe 1 · greffé J2) | `api/src/modules/users/index.mjs` | N0 · role=member · Gestion des utilisateurs |
| `PF-J1N-0002` | `users.types` | Paramètre REG_parameters | Socle N0–N2 (Jambe 1 · greffé J2) | `api/src/modules/users/index.mjs` | Types d |
| `PF-J1N-0003` | `GET /api/users` | Route HTTP | Socle N0–N2 (Jambe 1 · greffé J2) | `api/src/modules/users/index.mjs` | Exposée par le module / serveur |
| `PF-J1N-0004` | `GET /api/users/types` | Route HTTP | Socle N0–N2 (Jambe 1 · greffé J2) | `api/src/modules/users/index.mjs` | Exposée par le module / serveur |
| `PF-J1N-0005` | `POST /api/users` | Route HTTP | Socle N0–N2 (Jambe 1 · greffé J2) | `api/src/modules/users/index.mjs` | Exposée par le module / serveur |
| `PF-J1N-0006` | `PUT /api/users/:id` | Route HTTP | Socle N0–N2 (Jambe 1 · greffé J2) | `api/src/modules/users/index.mjs` | Exposée par le module / serveur |
| `PF-J1N-0007` | `accountOf` | Service métier (setup) | Socle N0–N2 (Jambe 1 · greffé J2) | `api/src/modules/users/index.mjs` | (userId) — Les identifiants d'un user (dans sa partition), sans leur empreinte ni le secret TOTP. |
| `PF-J1N-0008` | `assurerProfilSso` | Service métier (setup) | Socle N0–N2 (Jambe 1 · greffé J2) | `api/src/modules/users/index.mjs` | (profil) — Projection SSO légère d'un profil authentifié sur le Moteur #1 vers un moteur secondaire (Jambe 2) : crée la ligne 'SY_users' so… |
| `PF-J1N-0009` | `authenticate` | Service métier (setup) | Socle N0–N2 (Jambe 1 · greffé J2) | `api/src/modules/users/index.mjs` | (email, password, totpCode = null) — Vérifie une adresse, un mot de passe et le second facteur TOTP si activé ; consomme un code de secours… |
| `PF-J1N-0010` | `createUser` | Service métier (setup) | Socle N0–N2 (Jambe 1 · greffé J2) | `api/src/modules/users/index.mjs` | (input) — Création d'un user ; la composition initiale (si un module la fournit : le projet de vie BPM) s'exécute dans la même écriture. Le… |
| `PF-J1N-0011` | `disableTotp` | Service métier (setup) | Socle N0–N2 (Jambe 1 · greffé J2) | `api/src/modules/users/index.mjs` | (ctx, input = {}) — Désactive la 2FA TOTP après vérification du mot de passe actuel et d'un code TOTP (ou code de secours). |
| `PF-J1N-0012` | `enableTotp` | Service métier (setup) | Socle N0–N2 (Jambe 1 · greffé J2) | `api/src/modules/users/index.mjs` | (ctx, input = {}) — Confirme et active la 2FA TOTP après vérification d'un premier code à 6 chiffres ; rend 8 codes de secours (affichés un… |
| `PF-J1N-0013` | `listUsers` | Service métier (setup) | Socle N0–N2 (Jambe 1 · greffé J2) | `api/src/modules/users/index.mjs` | ({ offset = 0, limit = Infinity, directory = null } = {}) — L'annuaire : chaque user résumé dans la vue de sa propre partition (aucune vue … |
| `PF-J1N-0014` | `prepareTotp` | Service métier (setup) | Socle N0–N2 (Jambe 1 · greffé J2) | `api/src/modules/users/index.mjs` | (ctx) — Prépare l'enrôlement 2FA TOTP (RFC 6238) : enregistre un secret en attente sans activer la 2FA tant qu'un code n'est pas confirmé. |
| `PF-J1N-0015` | `register` | Service métier (setup) | Socle N0–N2 (Jambe 1 · greffé J2) | `api/src/modules/users/index.mjs` | (input = {}) — Inscription : le user, sa composition initiale et ses identifiants, en une seule écriture. L'adresse e-mail est unique sur t… |
| `PF-J1N-0016` | `revokeSession` | Service métier (setup) | Socle N0–N2 (Jambe 1 · greffé J2) | `api/src/modules/users/index.mjs` | (ctx, sessionId, expiresAt) — Se déconnecter sur un appareil : la session 'sessionId' est révoquée jusqu'à son expiration (au-delà, le jeto… |
| `PF-J1N-0017` | `revokeSessions` | Service métier (setup) | Socle N0–N2 (Jambe 1 · greffé J2) | `api/src/modules/users/index.mjs` | (ctx) — Se déconnecter partout : tout jeton émis avant maintenant est refusé. |
| `PF-J1N-0018` | `setCredentials` | Service métier (setup) | Socle N0–N2 (Jambe 1 · greffé J2) | `api/src/modules/users/index.mjs` | (ctx, input = {}) — Donne (ou change) l'adresse et le mot de passe d'un user existant ; le mot de passe actuel est exigé s'il y en a un. |
| `PF-J1N-0019` | `types` | Service métier (setup) | Socle N0–N2 (Jambe 1 · greffé J2) | `api/src/modules/users/index.mjs` | (ctx) |
| `PF-J1N-0020` | `updateUser` | Service métier (setup) | Socle N0–N2 (Jambe 1 · greffé J2) | `api/src/modules/users/index.mjs` | (ctx, id, input) |
| `PF-J1N-0021` | `userSummary` | Service métier (setup) | Socle N0–N2 (Jambe 1 · greffé J2) | `api/src/modules/users/index.mjs` | (userId) — Le résumé d'un user (type, extensions), lu dans la vue de sa partition. |

### 3.2 N0 · `administration` (Paramètres, Droits, Chiffres, Snapshots, Journal) (115)

| Clé Pivot | Nom de l’objet / fonction | Nature | Portée & Réutilisation | Fichier code / SQL | Signature / Rôle |
| :--- | :--- | :--- | :--- | :--- | :--- |
| `PF-J1N-0022` | `EXPORT_FORMAT` | Constante / Contrat exporté | Socle N0–N2 (Jambe 1 · greffé J2) | `api/src/modules/administration/reglages.mjs` | 'rjs-forecast-reglages'; |
| `PF-J1N-0023` | `EXPORT_VERSION` | Constante / Contrat exporté | Socle N0–N2 (Jambe 1 · greffé J2) | `api/src/modules/administration/reglages.mjs` | 1; |
| `PF-J1N-0024` | `SNAPSHOT_PREFIX` | Constante / Contrat exporté | Socle N0–N2 (Jambe 1 · greffé J2) | `api/src/modules/administration/reglages.mjs` | 'rst'; |
| `PF-J1N-0025` | `createIntrospection` | Fonction exportée | Socle N0–N2 (Jambe 1 · greffé J2) | `api/src/modules/administration/introspection.mjs` | (socle) |
| `PF-J1N-0026` | `createPageModule` | Fonction exportée | Socle N0–N2 (Jambe 1 · greffé J2) | `api/src/modules/administration/page-module.mjs` | (socle, { auteur, revisionAttendue }) |
| `PF-J1N-0027` | `createSnapshot` | Fonction exportée | Socle N0–N2 (Jambe 1 · greffé J2) | `api/src/modules/administration/reglages.mjs` | (systeme, parameters, tx, input, by) — 'input.avecPreferences' : garder aussi les préférences du profil qui prend le point. |
| `PF-J1N-0028` | `exportSettings` | Fonction exportée | Socle N0–N2 (Jambe 1 · greffé J2) | `api/src/modules/administration/reglages.mjs` | (parameters, state, at, { droits = null } = {}) — Les réglages du site dans un fichier : la valeur de chaque paramètre autorisé en lecture … |
| `PF-J1N-0029` | `importSettings` | Fonction exportée | Socle N0–N2 (Jambe 1 · greffé J2) | `api/src/modules/administration/reglages.mjs` | (systeme, parameters, tx, input, by, { droits = null } = {}) — Importe un fichier de réglages comme point de restauration (rien n'est appli… |
| `PF-J1N-0030` | `preferencesDiff` | Fonction exportée | Socle N0–N2 (Jambe 1 · greffé J2) | `api/src/modules/administration/reglages.mjs` | (parameters, state, snapshot, userId) — Ce que changerait une restauration pour les préférences du profil 'userId' : rien si le point n'en … |
| `PF-J1N-0031` | `restoreSnapshot` | Fonction exportée | Socle N0–N2 (Jambe 1 · greffé J2) | `api/src/modules/administration/reglages.mjs` | (systeme, parameters, tx, id, by, { droits = null, pruneIds = [] } = {}) — Restaure un point : prend d'abord un point « avant restauration … |
| `PF-J1N-0032` | `settingsJournal` | Fonction exportée | Socle N0–N2 (Jambe 1 · greffé J2) | `api/src/modules/administration/reglages.mjs` | (parameters, state, { limit = 200, offset = 0, familles = null, nomDeLApplication = (id) — Journal des réglages : toutes les valeurs succes… |
| `PF-J1N-0033` | `snapshotDiff` | Fonction exportée | Socle N0–N2 (Jambe 1 · greffé J2) | `api/src/modules/administration/reglages.mjs` | (parameters, state, snapshot) — Ce que changerait une restauration : paramètres dont la valeur diffère, et ceux du point qui n'existent plu… |
| `PF-J1N-0034` | `snapshotList` | Fonction exportée | Socle N0–N2 (Jambe 1 · greffé J2) | `api/src/modules/administration/reglages.mjs` | (parameters, state, userId = null, options = {}) — 'userId' : le profil qui lit (ce que la restauration changerait de ses préférences). |
| `PF-J1N-0035` | `staleAutoSnapshotIds` | Fonction exportée | Socle N0–N2 (Jambe 1 · greffé J2) | `api/src/modules/administration/reglages.mjs` | (state, keep = MAX_AUTO_SNAPSHOTS - 1) — Identifiants des points automatiques les plus anciens à élaguer (lus sur l'état gelé, sans parcour… |
| `PF-J1N-0036` | `authorOf` | Fonction fléchée exportée | Socle N0–N2 (Jambe 1 · greffé J2) | `api/src/modules/administration/reglages.mjs` | Libellé d'un user au moment où il agit (gardé dans l'entrée : un user renommé ne réécrit pas l'histoire). |
| `PF-J1N-0037` | `seRegleSurSonModule` | Fonction fléchée exportée | Socle N0–N2 (Jambe 1 · greffé J2) | `api/src/modules/administration/page-module.mjs` | Ce paramètre se règle-t-il sur la page de son module ? (Contrôle du pilotage : chaque paramètre a sa page.) |
| `PF-J1N-0038` | `addSnapshot` | Fonction interne | Socle N0–N2 (Jambe 1 · greffé J2) | `api/src/modules/administration/reglages.mjs` | (systeme, parameters, tx, { label, note = null, by = null, automatic = false, values = null, imported = false, preferencesDe = null, pruneI… |
| `PF-J1N-0039` | `labelOf` | Fonction interne | Socle N0–N2 (Jambe 1 · greffé J2) | `api/src/modules/administration/reglages.mjs` | (input) |
| `PF-J1N-0040` | `parameterRevisionOf` | Fonction interne | Socle N0–N2 (Jambe 1 · greffé J2) | `api/src/modules/administration/index.mjs` | (input) |
| `PF-J1N-0041` | `preferencesOf` | Fonction interne | Socle N0–N2 (Jambe 1 · greffé J2) | `api/src/modules/administration/reglages.mjs` | (parameters, state, userId) — Les préférences propres d'un profil : la valeur de chaque paramètre de portée « profil » (null : celle du sit… |
| `PF-J1N-0042` | `profilDe` | Fonction interne | Socle N0–N2 (Jambe 1 · greffé J2) | `api/src/modules/administration/index.mjs` | (ctx) — Le profil de la requête : une préférence se règle toujours pour un profil choisi. |
| `PF-J1N-0043` | `snapshotRow` | Fonction interne | Socle N0–N2 (Jambe 1 · greffé J2) | `api/src/modules/administration/reglages.mjs` | (parameters, state, s, userId, { droits = null } = {}) |
| `PF-J1N-0044` | `valuesOf` | Fonction interne | Socle N0–N2 (Jambe 1 · greffé J2) | `api/src/modules/administration/reglages.mjs` | (parameters, state) — Photographie des paramètres : valeur, origine et révision de chacun (les gros dictionnaires restés par défaut ne sont… |
| `PF-J1N-0045` | `module:administration` | Module Forecast | Socle N0–N2 (Jambe 1 · greffé J2) | `api/src/modules/administration/index.mjs` | N0 · Administration |
| `PF-J1N-0046` | `moteur.journalRetentionJours` | Paramètre REG_parameters | Socle N0–N2 (Jambe 1 · greffé J2) | `api/src/modules/administration/index.mjs` | Rétention du journal des commandes |
| `PF-J1N-0047` | `GET /api/admin/calculs-de-base` | Route HTTP | Socle N0–N2 (Jambe 1 · greffé J2) | `api/src/modules/administration/index.mjs` | Exposée par le module / serveur |
| `PF-J1N-0048` | `GET /api/admin/champs-figes` | Route HTTP | Socle N0–N2 (Jambe 1 · greffé J2) | `api/src/modules/administration/index.mjs` | Exposée par le module / serveur |
| `PF-J1N-0049` | `GET /api/admin/controle-ecrans` | Route HTTP | Socle N0–N2 (Jambe 1 · greffé J2) | `api/src/modules/administration/index.mjs` | Exposée par le module / serveur |
| `PF-J1N-0050` | `GET /api/admin/errors` | Route HTTP | Socle N0–N2 (Jambe 1 · greffé J2) | `api/src/modules/administration/index.mjs` | Exposée par le module / serveur |
| `PF-J1N-0051` | `GET /api/admin/formats` | Route HTTP | Socle N0–N2 (Jambe 1 · greffé J2) | `api/src/modules/administration/index.mjs` | Exposée par le module / serveur |
| `PF-J1N-0052` | `GET /api/admin/journal` | Route HTTP | Socle N0–N2 (Jambe 1 · greffé J2) | `api/src/modules/administration/index.mjs` | Exposée par le module / serveur |
| `PF-J1N-0053` | `GET /api/admin/metric-labels` | Route HTTP | Socle N0–N2 (Jambe 1 · greffé J2) | `api/src/modules/administration/index.mjs` | Exposée par le module / serveur |
| `PF-J1N-0054` | `GET /api/admin/metrics` | Route HTTP | Socle N0–N2 (Jambe 1 · greffé J2) | `api/src/modules/administration/index.mjs` | Exposée par le module / serveur |
| `PF-J1N-0055` | `GET /api/admin/metrics/:key` | Route HTTP | Socle N0–N2 (Jambe 1 · greffé J2) | `api/src/modules/administration/index.mjs` | Exposée par le module / serveur |
| `PF-J1N-0056` | `GET /api/admin/modules` | Route HTTP | Socle N0–N2 (Jambe 1 · greffé J2) | `api/src/modules/administration/index.mjs` | Exposée par le module / serveur |
| `PF-J1N-0057` | `GET /api/admin/modules/:moduleId` | Route HTTP | Socle N0–N2 (Jambe 1 · greffé J2) | `api/src/modules/administration/index.mjs` | Exposée par le module / serveur |
| `PF-J1N-0058` | `GET /api/admin/nuits` | Route HTTP | Socle N0–N2 (Jambe 1 · greffé J2) | `api/src/modules/administration/index.mjs` | Exposée par le module / serveur |
| `PF-J1N-0059` | `GET /api/admin/parameters` | Route HTTP | Socle N0–N2 (Jambe 1 · greffé J2) | `api/src/modules/administration/index.mjs` | Exposée par le module / serveur |
| `PF-J1N-0060` | `GET /api/admin/parameters/:key` | Route HTTP | Socle N0–N2 (Jambe 1 · greffé J2) | `api/src/modules/administration/index.mjs` | Exposée par le module / serveur |
| `PF-J1N-0061` | `GET /api/admin/reglages/carte` | Route HTTP | Socle N0–N2 (Jambe 1 · greffé J2) | `api/src/modules/administration/index.mjs` | Exposée par le module / serveur |
| `PF-J1N-0062` | `GET /api/admin/reglages/droits` | Route HTTP | Socle N0–N2 (Jambe 1 · greffé J2) | `api/src/modules/administration/index.mjs` | Exposée par le module / serveur |
| `PF-J1N-0063` | `GET /api/admin/reglages/export` | Route HTTP | Socle N0–N2 (Jambe 1 · greffé J2) | `api/src/modules/administration/index.mjs` | Exposée par le module / serveur |
| `PF-J1N-0064` | `GET /api/admin/reglages/journal` | Route HTTP | Socle N0–N2 (Jambe 1 · greffé J2) | `api/src/modules/administration/index.mjs` | Exposée par le module / serveur |
| `PF-J1N-0065` | `GET /api/admin/reglages/points` | Route HTTP | Socle N0–N2 (Jambe 1 · greffé J2) | `api/src/modules/administration/index.mjs` | Exposée par le module / serveur |
| `PF-J1N-0066` | `GET /api/admin/reglages/saisies` | Route HTTP | Socle N0–N2 (Jambe 1 · greffé J2) | `api/src/modules/administration/index.mjs` | Exposée par le module / serveur |
| `PF-J1N-0067` | `GET /api/admin/reglages/sources` | Route HTTP | Socle N0–N2 (Jambe 1 · greffé J2) | `api/src/modules/administration/index.mjs` | Exposée par le module / serveur |
| `PF-J1N-0068` | `GET /api/chub/interface` | Route HTTP | Socle N0–N2 (Jambe 1 · greffé J2) | `api/src/modules/administration/index.mjs` | Exposée par le module / serveur |
| `PF-J1N-0069` | `GET /api/reglages/apparence` | Route HTTP | Socle N0–N2 (Jambe 1 · greffé J2) | `api/src/modules/administration/index.mjs` | Exposée par le module / serveur |
| `PF-J1N-0070` | `GET /api/reglages/bootstrap` | Route HTTP | Socle N0–N2 (Jambe 1 · greffé J2) | `api/src/modules/administration/index.mjs` | Exposée par le module / serveur |
| `PF-J1N-0071` | `GET /api/reglages/calculs` | Route HTTP | Socle N0–N2 (Jambe 1 · greffé J2) | `api/src/modules/administration/index.mjs` | Exposée par le module / serveur |
| `PF-J1N-0072` | `GET /api/reglages/champs-obligatoires` | Route HTTP | Socle N0–N2 (Jambe 1 · greffé J2) | `api/src/modules/administration/index.mjs` | Exposée par le module / serveur |
| `PF-J1N-0073` | `GET /api/reglages/formats` | Route HTTP | Socle N0–N2 (Jambe 1 · greffé J2) | `api/src/modules/administration/index.mjs` | Exposée par le module / serveur |
| `PF-J1N-0074` | `GET /api/reglages/listes` | Route HTTP | Socle N0–N2 (Jambe 1 · greffé J2) | `api/src/modules/administration/index.mjs` | Exposée par le module / serveur |
| `PF-J1N-0075` | `GET /api/reglages/mes-droits` | Route HTTP | Socle N0–N2 (Jambe 1 · greffé J2) | `api/src/modules/administration/index.mjs` | Exposée par le module / serveur |
| `PF-J1N-0076` | `GET /api/reglages/noms-des-chiffres` | Route HTTP | Socle N0–N2 (Jambe 1 · greffé J2) | `api/src/modules/administration/index.mjs` | Exposée par le module / serveur |
| `PF-J1N-0077` | `GET /api/reglages/preferences` | Route HTTP | Socle N0–N2 (Jambe 1 · greffé J2) | `api/src/modules/administration/index.mjs` | Exposée par le module / serveur |
| `PF-J1N-0078` | `GET /api/reglages/preferences/journal` | Route HTTP | Socle N0–N2 (Jambe 1 · greffé J2) | `api/src/modules/administration/index.mjs` | Exposée par le module / serveur |
| `PF-J1N-0079` | `GET /api/reglages/rjsf-texte` | Route HTTP | Socle N0–N2 (Jambe 1 · greffé J2) | `api/src/modules/administration/index.mjs` | Exposée par le module / serveur |
| `PF-J1N-0080` | `GET /api/reglages/seuils` | Route HTTP | Socle N0–N2 (Jambe 1 · greffé J2) | `api/src/modules/administration/index.mjs` | Exposée par le module / serveur |
| `PF-J1N-0081` | `GET /api/reglages/textes` | Route HTTP | Socle N0–N2 (Jambe 1 · greffé J2) | `api/src/modules/administration/index.mjs` | Exposée par le module / serveur |
| `PF-J1N-0082` | `GET /api/reglages/vocabulaire` | Route HTTP | Socle N0–N2 (Jambe 1 · greffé J2) | `api/src/modules/administration/index.mjs` | Exposée par le module / serveur |
| `PF-J1N-0083` | `POST /api/admin/champs-figes/:champ/corriger` | Route HTTP | Socle N0–N2 (Jambe 1 · greffé J2) | `api/src/modules/administration/index.mjs` | Exposée par le module / serveur |
| `PF-J1N-0084` | `POST /api/admin/metrics/:key/preview` | Route HTTP | Socle N0–N2 (Jambe 1 · greffé J2) | `api/src/modules/administration/index.mjs` | Exposée par le module / serveur |
| `PF-J1N-0085` | `POST /api/admin/modules/:moduleId/apps/:appId/parameters/:key/reset` | Route HTTP | Socle N0–N2 (Jambe 1 · greffé J2) | `api/src/modules/administration/index.mjs` | Exposée par le module / serveur |
| `PF-J1N-0086` | `POST /api/admin/parameters/:key/reset` | Route HTTP | Socle N0–N2 (Jambe 1 · greffé J2) | `api/src/modules/administration/index.mjs` | Exposée par le module / serveur |
| `PF-J1N-0087` | `POST /api/admin/reglages/import` | Route HTTP | Socle N0–N2 (Jambe 1 · greffé J2) | `api/src/modules/administration/index.mjs` | Exposée par le module / serveur |
| `PF-J1N-0088` | `POST /api/admin/reglages/points` | Route HTTP | Socle N0–N2 (Jambe 1 · greffé J2) | `api/src/modules/administration/index.mjs` | Exposée par le module / serveur |
| `PF-J1N-0089` | `POST /api/admin/reglages/points/:id/delete` | Route HTTP | Socle N0–N2 (Jambe 1 · greffé J2) | `api/src/modules/administration/index.mjs` | Exposée par le module / serveur |
| `PF-J1N-0090` | `POST /api/admin/reglages/points/:id/restore` | Route HTTP | Socle N0–N2 (Jambe 1 · greffé J2) | `api/src/modules/administration/index.mjs` | Exposée par le module / serveur |
| `PF-J1N-0091` | `POST /api/reglages/preferences/restaurer` | Route HTTP | Socle N0–N2 (Jambe 1 · greffé J2) | `api/src/modules/administration/index.mjs` | Exposée par le module / serveur |
| `PF-J1N-0092` | `PUT /api/admin/modules/:moduleId/apps/:appId/parameters/:key` | Route HTTP | Socle N0–N2 (Jambe 1 · greffé J2) | `api/src/modules/administration/index.mjs` | Exposée par le module / serveur |
| `PF-J1N-0093` | `PUT /api/admin/parameters/:key` | Route HTTP | Socle N0–N2 (Jambe 1 · greffé J2) | `api/src/modules/administration/index.mjs` | Exposée par le module / serveur |
| `PF-J1N-0094` | `PUT /api/admin/reglages/droits/:userId` | Route HTTP | Socle N0–N2 (Jambe 1 · greffé J2) | `api/src/modules/administration/index.mjs` | Exposée par le module / serveur |
| `PF-J1N-0095` | `PUT /api/reglages/preferences/:key` | Route HTTP | Socle N0–N2 (Jambe 1 · greffé J2) | `api/src/modules/administration/index.mjs` | Exposée par le module / serveur |
| `PF-J1N-0096` | `apparence` | Service métier (setup) | Socle N0–N2 (Jambe 1 · greffé J2) | `api/src/modules/administration/index.mjs` | (ctx) — Apparence lue par le site (style de l'interface, page d'accueil) : celle du profil connecté, sinon celle du site. |
| `PF-J1N-0097` | `bootstrap` | Service métier (setup) | Socle N0–N2 (Jambe 1 · greffé J2) | `api/src/modules/administration/index.mjs` | (ctx, { interface: ouverte } = {}) — Regroupe en une seule lecture les réglages de démarrage du site (formats, apparence, CHUB, seuils, cha… |
| `PF-J1N-0098` | `calculsDeBase` | Service métier (setup) | Socle N0–N2 (Jambe 1 · greffé J2) | `api/src/modules/administration/index.mjs` | (ctx, { periodKey } = {}) — Calculs de base : tous les calculs du site, rangés par famille. Pour chacun : son nom technique, son libellé (r… |
| `PF-J1N-0099` | `calculsDuSite` | Service métier (setup) | Socle N0–N2 (Jambe 1 · greffé J2) | `api/src/modules/administration/index.mjs` | (ctx) — Formules en vigueur des calculs du serveur, que le site évalue lui-même (saisies, lignes affichées). |
| `PF-J1N-0100` | `champsFiges` | Service métier (setup) | Socle N0–N2 (Jambe 1 · greffé J2) | `api/src/modules/administration/index.mjs` | () — Champs figés (socle/champs-figes.mjs) : pour chaque champ déclaré par un module, sa valeur chez chaque user, sa révision et ses correc… |
| `PF-J1N-0101` | `champsObligatoires` | Service métier (setup) | Socle N0–N2 (Jambe 1 · greffé J2) | `api/src/modules/administration/index.mjs` | (ctx) — Les formulaires du site, leurs champs et ceux qui sont obligatoires (Réglages › Champs obligatoires). |
| `PF-J1N-0102` | `chubInterface` | Service métier (setup) | Socle N0–N2 (Jambe 1 · greffé J2) | `api/src/modules/administration/index.mjs` | (ctx) — Interface active CHUB résolue en direct depuis la table SQL 'M_interfaces' (défaut garanti : id = 2, mon-projet-de-vie). |
| `PF-J1N-0103` | `corrigerChampFige` | Service métier (setup) | Socle N0–N2 (Jambe 1 · greffé J2) | `api/src/modules/administration/index.mjs` | (ctx, champ, input = {}) — Correction d'un champ figé par l'administration : '{ userId, valeur, motif, expectedRevision }'. La valeur passe… |
| `PF-J1N-0104` | `createSettingsSnapshot` | Service métier (setup) | Socle N0–N2 (Jambe 1 · greffé J2) | `api/src/modules/administration/index.mjs` | (ctx, input) |
| `PF-J1N-0105` | `deleteSettingsSnapshot` | Service métier (setup) | Socle N0–N2 (Jambe 1 · greffé J2) | `api/src/modules/administration/index.mjs` | (ctx, id, input) |
| `PF-J1N-0106` | `droitsDesComptes` | Service métier (setup) | Socle N0–N2 (Jambe 1 · greffé J2) | `api/src/modules/administration/index.mjs` | () — Les comptes du site et leurs droits sur chaque famille de réglages (administration seule — 0 boucle N+1). |
| `PF-J1N-0107` | `errors` | Service métier (setup) | Socle N0–N2 (Jambe 1 · greffé J2) | `api/src/modules/administration/index.mjs` | () |
| `PF-J1N-0108` | `exportSettings` | Service métier (setup) | Socle N0–N2 (Jambe 1 · greffé J2) | `api/src/modules/administration/index.mjs` | (ctx) |
| `PF-J1N-0109` | `formats` | Service métier (setup) | Socle N0–N2 (Jambe 1 · greffé J2) | `api/src/modules/administration/index.mjs` | (ctx) — Formats des chiffres pour tout le site (Réglage du site › Formats). Lecture ouverte : le site les lit au démarrage. |
| `PF-J1N-0110` | `formatsDuProfil` | Service métier (setup) | Socle N0–N2 (Jambe 1 · greffé J2) | `api/src/modules/administration/index.mjs` | (ctx) — Formats lus par le site : ceux du profil connecté (ses préférences), sinon ceux du site. |
| `PF-J1N-0111` | `importSettings` | Service métier (setup) | Socle N0–N2 (Jambe 1 · greffé J2) | `api/src/modules/administration/index.mjs` | (ctx, input) |
| `PF-J1N-0112` | `journal` | Service métier (setup) | Socle N0–N2 (Jambe 1 · greffé J2) | `api/src/modules/administration/index.mjs` | (ctx, limit = null) — Les dernières écritures, la plus récente d'abord : autant que demandé, sinon la longueur réglée. |
| `PF-J1N-0113` | `journalDesPreferences` | Service métier (setup) | Socle N0–N2 (Jambe 1 · greffé J2) | `api/src/modules/administration/index.mjs` | (ctx) — Journal des préférences du profil connecté : chaque changement, le plus récent d'abord (sa partition seule). |
| `PF-J1N-0114` | `listesSysteme` | Service métier (setup) | Socle N0–N2 (Jambe 1 · greffé J2) | `api/src/modules/administration/index.mjs` | (ctx) |
| `PF-J1N-0115` | `mesDroits` | Service métier (setup) | Socle N0–N2 (Jambe 1 · greffé J2) | `api/src/modules/administration/index.mjs` | (ctx) — Mes droits sur les réglages (le site s'en sert pour proposer les pages et passer en lecture seule). |
| `PF-J1N-0116` | `metric` | Service métier (setup) | Socle N0–N2 (Jambe 1 · greffé J2) | `api/src/modules/administration/index.mjs` | (ctx, key) |
| `PF-J1N-0117` | `metricCatalog` | Service métier (setup) | Socle N0–N2 (Jambe 1 · greffé J2) | `api/src/modules/administration/index.mjs` | (ctx) |
| `PF-J1N-0118` | `metricLabels` | Service métier (setup) | Socle N0–N2 (Jambe 1 · greffé J2) | `api/src/modules/administration/index.mjs` | (ctx) — Nom affiché de chaque chiffre, pour toutes les pages du site (renommable dans Réglages › Calculs de base) : métriques du moteur, ca… |
| `PF-J1N-0119` | `modules` | Service métier (setup) | Socle N0–N2 (Jambe 1 · greffé J2) | `api/src/modules/administration/index.mjs` | () |
| `PF-J1N-0120` | `nuits` | Service métier (setup) | Socle N0–N2 (Jambe 1 · greffé J2) | `api/src/modules/administration/index.mjs` | () — Le travail de la nuit : sauvegardes vérifiées, contrôles d'intégrité, nuits manquées (Réglages › État du site). |
| `PF-J1N-0121` | `parameter` | Service métier (setup) | Socle N0–N2 (Jambe 1 · greffé J2) | `api/src/modules/administration/index.mjs` | (ctx, key) |
| `PF-J1N-0122` | `parameters` | Service métier (setup) | Socle N0–N2 (Jambe 1 · greffé J2) | `api/src/modules/administration/index.mjs` | (ctx) — Les formules et les libellés des chiffres sont servis par le catalogue des métriques. Seuls les paramètres des familles que le lect… |
| `PF-J1N-0123` | `preferences` | Service métier (setup) | Socle N0–N2 (Jambe 1 · greffé J2) | `api/src/modules/administration/index.mjs` | (ctx) — Préférences du profil : les paramètres de portée 'profil', avec la valeur du site et la sienne. |
| `PF-J1N-0124` | `previewMetric` | Service métier (setup) | Socle N0–N2 (Jambe 1 · greffé J2) | `api/src/modules/administration/index.mjs` | (ctx, key, input) — Aperçu sans enregistrement : la formule proposée est évaluée sur les données du user. |
| `PF-J1N-0125` | `resetParameter` | Service métier (setup) | Socle N0–N2 (Jambe 1 · greffé J2) | `api/src/modules/administration/index.mjs` | (key, input, ctx = null) |
| `PF-J1N-0126` | `restaurerPreferences` | Service métier (setup) | Socle N0–N2 (Jambe 1 · greffé J2) | `api/src/modules/administration/index.mjs` | (ctx, input) — Remet les préférences du profil connecté dans l'état où elles étaient juste après un moment du journal. |
| `PF-J1N-0127` | `restoreSettingsSnapshot` | Service métier (setup) | Socle N0–N2 (Jambe 1 · greffé J2) | `api/src/modules/administration/index.mjs` | (ctx, id, input) |
| `PF-J1N-0128` | `rjsfTexte` | Service métier (setup) | Socle N0–N2 (Jambe 1 · greffé J2) | `api/src/modules/administration/index.mjs` | (ctx) |
| `PF-J1N-0129` | `setDroits` | Service métier (setup) | Socle N0–N2 (Jambe 1 · greffé J2) | `api/src/modules/administration/index.mjs` | (ctx, userId, input) — Donne à un compte ses droits sur chaque famille ('familles', 'expectedRevision'). Un administrateur règle tout. |
| `PF-J1N-0130` | `setParameter` | Service métier (setup) | Socle N0–N2 (Jambe 1 · greffé J2) | `api/src/modules/administration/index.mjs` | (key, input, ctx = null) — 'ctx' (facultatif) : l'auteur, noté dans l'historique du paramètre (journal des réglages). |
| `PF-J1N-0131` | `setPreference` | Service métier (setup) | Socle N0–N2 (Jambe 1 · greffé J2) | `api/src/modules/administration/index.mjs` | (ctx, key, input) — Règle (ou, avec 'value: null', rend au site) une préférence du profil connecté. |
| `PF-J1N-0132` | `settingsJournal` | Service métier (setup) | Socle N0–N2 (Jambe 1 · greffé J2) | `api/src/modules/administration/index.mjs` | (ctx, { limit, offset } = {}) — Journal des réglages : chaque valeur prise par chaque paramètre, la plus récente d'abord. |
| `PF-J1N-0133` | `settingsSnapshots` | Service métier (setup) | Socle N0–N2 (Jambe 1 · greffé J2) | `api/src/modules/administration/index.mjs` | (ctx) — Points de restauration des réglages, du plus récent au plus ancien, avec ce que changerait chacun. |
| `PF-J1N-0134` | `seuils` | Service métier (setup) | Socle N0–N2 (Jambe 1 · greffé J2) | `api/src/modules/administration/index.mjs` | (ctx) — Seuils et règles de décision pour tout le site (niveaux des jauges, météo, horizons). Lecture ouverte au site. |
| `PF-J1N-0135` | `textes` | Service métier (setup) | Socle N0–N2 (Jambe 1 · greffé J2) | `api/src/modules/administration/index.mjs` | (ctx, { interface: ouverte, deja } = {}) — Les textes du site : tout le contenu en vigueur ou, pour une interface, ce qui manque à qui a dé… |
| `PF-J1N-0136` | `vocabulaire` | Service métier (setup) | Socle N0–N2 (Jambe 1 · greffé J2) | `api/src/modules/administration/index.mjs` | (ctx) |

### 3.3 N1 · `core` (Projets, Tâches, Dossiers, Qualité & Livrables) (57)

| Clé Pivot | Nom de l’objet / fonction | Nature | Portée & Réutilisation | Fichier code / SQL | Signature / Rôle |
| :--- | :--- | :--- | :--- | :--- | :--- |
| `PF-J1N-0137` | `projets.avancement` | Calcul serveur déclaré | Socle N0–N2 (Jambe 1 · greffé J2) | `api/src/modules/core/rules.mjs` | Enregistré dans le catalogue produit des calculs |
| `PF-J1N-0138` | `projets.heuresPassees` | Calcul serveur déclaré | Socle N0–N2 (Jambe 1 · greffé J2) | `api/src/modules/core/rules.mjs` | Enregistré dans le catalogue produit des calculs |
| `PF-J1N-0139` | `projets.tempsSurPrevu` | Calcul serveur déclaré | Socle N0–N2 (Jambe 1 · greffé J2) | `api/src/modules/core/rules.mjs` | Enregistré dans le catalogue produit des calculs |
| `PF-J1N-0140` | `CALENDAR_NOYAU` | Constante / Contrat exporté | Socle N0–N2 (Jambe 1 · greffé J2) | `api/src/modules/core/calendar-default.mjs` | { |
| `PF-J1N-0141` | `COLUMNS` | Constante / Contrat exporté | Socle N0–N2 (Jambe 1 · greffé J2) | `api/src/modules/core/rules.mjs` | [ |
| `PF-J1N-0142` | `coreLectures` | Constante / Contrat exporté | Socle N0–N2 (Jambe 1 · greffé J2) | `api/src/modules/core/lectures.mjs` | [ |
| `PF-J1N-0143` | `PRIORITIES` | Constante / Contrat exporté | Socle N0–N2 (Jambe 1 · greffé J2) | `api/src/modules/core/rules.mjs` | ['low', 'medium', 'high']; |
| `PF-J1N-0144` | `PROJECT_STATUS` | Constante / Contrat exporté | Socle N0–N2 (Jambe 1 · greffé J2) | `api/src/modules/core/rules.mjs` | { |
| `PF-J1N-0145` | `STATUTS_TACHE` | Constante / Contrat exporté | Socle N0–N2 (Jambe 1 · greffé J2) | `api/src/modules/core/api.mjs` | ETATS.statutTache; |
| `PF-J1N-0146` | `TASK_STATUS_LABEL` | Constante / Contrat exporté | Socle N0–N2 (Jambe 1 · greffé J2) | `api/src/modules/core/rules.mjs` | Libellés des statuts de tâche : liste système réglable (Réglages › Formats et listes). |
| `PF-J1N-0147` | `TASK_STATUSES` | Constante / Contrat exporté | Socle N0–N2 (Jambe 1 · greffé J2) | `api/src/modules/core/api.mjs` | codesDe('statutTache'); |
| `PF-J1N-0148` | `TASK_STATUSES` | Constante / Contrat exporté | Socle N0–N2 (Jambe 1 · greffé J2) | `api/src/modules/core/rules.mjs` | codesDe('statutTache'); |
| `PF-J1N-0149` | `completionPercent` | Fonction exportée | Socle N0–N2 (Jambe 1 · greffé J2) | `api/src/modules/core/rules.mjs` | (statuses) |
| `PF-J1N-0150` | `deriveProjectStatus` | Fonction exportée | Socle N0–N2 (Jambe 1 · greffé J2) | `api/src/modules/core/rules.mjs` | (statuses) — État dérivé d'un projet depuis toutes ses tâches (contrat J1 §12, ordre exact). |
| `PF-J1N-0151` | `explainProjectStatus` | Fonction exportée | Socle N0–N2 (Jambe 1 · greffé J2) | `api/src/modules/core/rules.mjs` | (statuses, status) |
| `PF-J1N-0152` | `projectView` | Fonction exportée | Socle N0–N2 (Jambe 1 · greffé J2) | `api/src/modules/core/rules.mjs` | (project, tasks, totals) — Projection complète d'un projet depuis ses tâches réelles. |
| `PF-J1N-0153` | `timeAggregates` | Fonction exportée | Socle N0–N2 (Jambe 1 · greffé J2) | `api/src/modules/core/rules.mjs` | (tasks, totals) |
| `PF-J1N-0154` | `projectEnvelopeAmountCentsOf` | Fonction fléchée exportée | Socle N0–N2 (Jambe 1 · greffé J2) | `api/src/modules/core/api.mjs` | Montant miroir de l'enveloppe portée par un projet noyau ('MP_core_projects.envelopeAmountCents'). |
| `PF-J1N-0155` | `projectEnvelopeIdOf` | Fonction fléchée exportée | Socle N0–N2 (Jambe 1 · greffé J2) | `api/src/modules/core/api.mjs` | Identifiant de l'enveloppe de financement reliée à un projet noyau ('MP_core_projects.envelopeId'). |
| `PF-J1N-0156` | `taskAllocatedShareCentsOf` | Fonction fléchée exportée | Socle N0–N2 (Jambe 1 · greffé J2) | `api/src/modules/core/api.mjs` | Part allouée miroir d'une tâche ('MP_tasks.allocatedShareCents'). |
| `PF-J1N-0157` | `taskBudgetGaugeCentsOf` | Fonction fléchée exportée | Socle N0–N2 (Jambe 1 · greffé J2) | `api/src/modules/core/api.mjs` | Jauge budgétaire miroir d'une tâche ('MP_tasks.budgetGaugeCents'). |
| `PF-J1N-0158` | `taskEffectiveSpentCentsOf` | Fonction fléchée exportée | Socle N0–N2 (Jambe 1 · greffé J2) | `api/src/modules/core/api.mjs` | Montant effectivement dépensé miroir d'une tâche ('MP_tasks.effectiveSpentCents'). |
| `PF-J1N-0159` | `taskFinancialMirrorOf` | Fonction fléchée exportée | Socle N0–N2 (Jambe 1 · greffé J2) | `api/src/modules/core/api.mjs` | Vue groupée des colonnes miroir financières d'une tâche ('MP_tasks'). |
| `PF-J1N-0160` | `projectFields` | Fonction interne | Socle N0–N2 (Jambe 1 · greffé J2) | `api/src/modules/core/index.mjs` | (input) |
| `PF-J1N-0161` | `projet` | Fonction interne | Socle N0–N2 (Jambe 1 · greffé J2) | `api/src/modules/core/calendar-default.mjs` | (id, libelle, champ, repere, couleur, autreDate) |
| `PF-J1N-0162` | `tache` | Fonction interne | Socle N0–N2 (Jambe 1 · greffé J2) | `api/src/modules/core/calendar-default.mjs` | (id, libelle, champ, repere, couleur, temps) |
| `PF-J1N-0163` | `taskFields` | Fonction interne | Socle N0–N2 (Jambe 1 · greffé J2) | `api/src/modules/core/index.mjs` | (input, statutInitial = 'todo') |
| `PF-J1N-0164` | `FUNC_MP_dossiers` | Fonction SQL | Socle N0–N2 (SQL `public` · dupliqué J2) | `base-de-donnees/objets/04-application-projets.sql` | (profil text, jour date) |
| `PF-J1N-0165` | `FUNC_MP_livrables` | Fonction SQL | Socle N0–N2 (SQL `public` · dupliqué J2) | `base-de-donnees/objets/04-application-projets.sql` | (profil text, jour date) |
| `PF-J1N-0166` | `FUNC_MP_qualite` | Fonction SQL | Socle N0–N2 (SQL `public` · dupliqué J2) | `base-de-donnees/objets/04-application-projets.sql` | (profil text, jour date) |
| `PF-J1N-0167` | `module:core` | Module Forecast | Socle N0–N2 (Jambe 1 · greffé J2) | `api/src/modules/core/index.mjs` | N1 · Noyau transverse |
| `PF-J1N-0168` | `PROC_MP_dossiers` | Procédure SQL (calcul générée) | Socle N0–N2 (SQL `public` · dupliqué J2) | `base-de-donnees/objets/04-application-projets.sql` | Section MP · traitement dossiers |
| `PF-J1N-0169` | `PROC_MP_livrables` | Procédure SQL (calcul générée) | Socle N0–N2 (SQL `public` · dupliqué J2) | `base-de-donnees/objets/04-application-projets.sql` | Section MP · traitement livrables |
| `PF-J1N-0170` | `PROC_MP_qualite` | Procédure SQL (calcul générée) | Socle N0–N2 (SQL `public` · dupliqué J2) | `base-de-donnees/objets/04-application-projets.sql` | Section MP · traitement qualite |
| `PF-J1N-0171` | `GET /api/projects` | Route HTTP | Socle N0–N2 (Jambe 1 · greffé J2) | `api/src/modules/core/index.mjs` | Exposée par le module / serveur |
| `PF-J1N-0172` | `GET /api/projects/:id` | Route HTTP | Socle N0–N2 (Jambe 1 · greffé J2) | `api/src/modules/core/index.mjs` | Exposée par le module / serveur |
| `PF-J1N-0173` | `GET /api/tasks` | Route HTTP | Socle N0–N2 (Jambe 1 · greffé J2) | `api/src/modules/core/index.mjs` | Exposée par le module / serveur |
| `PF-J1N-0174` | `GET /api/tasks/:id` | Route HTTP | Socle N0–N2 (Jambe 1 · greffé J2) | `api/src/modules/core/index.mjs` | Exposée par le module / serveur |
| `PF-J1N-0175` | `POST /api/projects` | Route HTTP | Socle N0–N2 (Jambe 1 · greffé J2) | `api/src/modules/core/index.mjs` | Exposée par le module / serveur |
| `PF-J1N-0176` | `POST /api/tasks` | Route HTTP | Socle N0–N2 (Jambe 1 · greffé J2) | `api/src/modules/core/index.mjs` | Exposée par le module / serveur |
| `PF-J1N-0177` | `POST /api/tasks/:id/attach` | Route HTTP | Socle N0–N2 (Jambe 1 · greffé J2) | `api/src/modules/core/index.mjs` | Exposée par le module / serveur |
| `PF-J1N-0178` | `POST /api/tasks/:id/detach` | Route HTTP | Socle N0–N2 (Jambe 1 · greffé J2) | `api/src/modules/core/index.mjs` | Exposée par le module / serveur |
| `PF-J1N-0179` | `POST /api/tasks/:id/status` | Route HTTP | Socle N0–N2 (Jambe 1 · greffé J2) | `api/src/modules/core/index.mjs` | Exposée par le module / serveur |
| `PF-J1N-0180` | `POST /api/tasks/:id/time` | Route HTTP | Socle N0–N2 (Jambe 1 · greffé J2) | `api/src/modules/core/index.mjs` | Exposée par le module / serveur |
| `PF-J1N-0181` | `PUT /api/projects/:id` | Route HTTP | Socle N0–N2 (Jambe 1 · greffé J2) | `api/src/modules/core/index.mjs` | Exposée par le module / serveur |
| `PF-J1N-0182` | `PUT /api/tasks/:id` | Route HTTP | Socle N0–N2 (Jambe 1 · greffé J2) | `api/src/modules/core/index.mjs` | Exposée par le module / serveur |
| `PF-J1N-0183` | `attachTask` | Service métier (setup) | Socle N0–N2 (Jambe 1 · greffé J2) | `api/src/modules/core/index.mjs` | (ctx, id, input) |
| `PF-J1N-0184` | `changeTaskStatus` | Service métier (setup) | Socle N0–N2 (Jambe 1 · greffé J2) | `api/src/modules/core/index.mjs` | (ctx, id, input) |
| `PF-J1N-0185` | `createCoreProject` | Service métier (setup) | Socle N0–N2 (Jambe 1 · greffé J2) | `api/src/modules/core/index.mjs` | (ctx, input) |
| `PF-J1N-0186` | `createTask` | Service métier (setup) | Socle N0–N2 (Jambe 1 · greffé J2) | `api/src/modules/core/index.mjs` | (ctx, input) |
| `PF-J1N-0187` | `detachTask` | Service métier (setup) | Socle N0–N2 (Jambe 1 · greffé J2) | `api/src/modules/core/index.mjs` | (ctx, id, input) |
| `PF-J1N-0188` | `listProjects` | Service métier (setup) | Socle N0–N2 (Jambe 1 · greffé J2) | `api/src/modules/core/index.mjs` | (ctx) |
| `PF-J1N-0189` | `listTasks` | Service métier (setup) | Socle N0–N2 (Jambe 1 · greffé J2) | `api/src/modules/core/index.mjs` | (ctx) |
| `PF-J1N-0190` | `patchProject` | Service métier (setup) | Socle N0–N2 (Jambe 1 · greffé J2) | `api/src/modules/core/index.mjs` | (tx, id, input) |
| `PF-J1N-0191` | `setTaskTime` | Service métier (setup) | Socle N0–N2 (Jambe 1 · greffé J2) | `api/src/modules/core/index.mjs` | (ctx, id, input) — Saisie du cumul (valeurs absolues) : rejouer la même saisie n'ajoute rien. |
| `PF-J1N-0192` | `updateCoreProject` | Service métier (setup) | Socle N0–N2 (Jambe 1 · greffé J2) | `api/src/modules/core/index.mjs` | (ctx, id, input) |
| `PF-J1N-0193` | `updateTask` | Service métier (setup) | Socle N0–N2 (Jambe 1 · greffé J2) | `api/src/modules/core/index.mjs` | (ctx, id, input) |

### 3.4 N2 · `cycle` (Cycles, Périodes, Bilans & Clôtures) (73)

| Clé Pivot | Nom de l’objet / fonction | Nature | Portée & Réutilisation | Fichier code / SQL | Signature / Rôle |
| :--- | :--- | :--- | :--- | :--- | :--- |
| `PF-J1N-0194` | `CADENCE_LABEL` | Constante / Contrat exporté | Socle N0–N2 (Jambe 1 · greffé J2) | `api/src/modules/cycle/cadences.mjs` | Libellés des cadences : liste système réglable. |
| `PF-J1N-0195` | `CADENCES` | Constante / Contrat exporté | Socle N0–N2 (Jambe 1 · greffé J2) | `api/src/modules/cycle/cadences.mjs` | codesDe('cadence'); |
| `PF-J1N-0196` | `cycleBounds` | Constante / Contrat exporté | Socle N0–N2 (Jambe 1 · greffé J2) | `api/src/modules/cycle/periods.mjs` | (cycle, now = m_aujourdhui()) => m_bornesCycle(cycle, now, { estActif: |
| `PF-J1N-0197` | `monthlyAverageCents` | Constante / Contrat exporté | Socle N0–N2 (Jambe 1 · greffé J2) | `api/src/modules/cycle/cadences.mjs` | m_moyenneMensuelle; |
| `PF-J1N-0198` | `PER_YEAR` | Constante / Contrat exporté | Socle N0–N2 (Jambe 1 · greffé J2) | `api/src/modules/cycle/cadences.mjs` | Fréquence annuelle d'une cadence (apport annuel = apport par période × fréquence). |
| `PF-J1N-0199` | `assertClosable` | Fonction exportée | Socle N0–N2 (Jambe 1 · greffé J2) | `api/src/modules/cycle/cycle-policy.mjs` | (period, firstOpen, refus = REFUS_DE_CLOTURE) — Une période se clôture une seule fois, une fois terminée, et après toutes celles qui la pré… |
| `PF-J1N-0200` | `assertCycleChange` | Fonction exportée | Socle N0–N2 (Jambe 1 · greffé J2) | `api/src/modules/cycle/cycle-policy.mjs` | (…) — Le cadre d'un cycle ne change plus dès qu'une de ses périodes est close ; une application peut dire ce refus avec ses mots. |
| `PF-J1N-0201` | `assertOpenDates` | Fonction exportée | Socle N0–N2 (Jambe 1 · greffé J2) | `api/src/modules/cycle/cycle-policy.mjs` | ({…) — Vérifie qu'aucune date de 'dates' ne tombe dans une période close ('closures'). 'sinceDate' (optionnel) ignore les dates antérieures… |
| `PF-J1N-0202` | `cycleFields` | Fonction exportée | Socle N0–N2 (Jambe 1 · greffé J2) | `api/src/modules/cycle/cycle-policy.mjs` | (…) |
| `PF-J1N-0203` | `cycleProbe` | Fonction exportée | Socle N0–N2 (Jambe 1 · greffé J2) | `api/src/modules/cycle/index.mjs` | ({ anchorDay = 1, date = today() — Lecture d'essai : la période qui contient une date pour un jour d'ancrage et une cadence, ses voisines e… |
| `PF-J1N-0204` | `exigerRelecture` | Fonction exportée | Socle N0–N2 (Jambe 1 · greffé J2) | `api/src/modules/cycle/cycle-policy.mjs` | (confirme, calcule, perime) — Le montant que la personne a confirmé est encore celui que la base calcule ; sinon 'perime' refuse et rien ne… |
| `PF-J1N-0205` | `periodeClose` | Fonction fléchée exportée | Socle N0–N2 (Jambe 1 · greffé J2) | `api/src/modules/cycle/cycle-policy.mjs` | La clôture dont la période contient ce jour, ou 'null' : plus rien ne s'écrit dans une période close. |
| `PF-J1N-0206` | `periodsPage` | Fonction fléchée exportée | Socle N0–N2 (Jambe 1 · greffé J2) | `api/src/modules/cycle/periods.mjs` | (cycle, options = {}) => m_pagePeriodes(cycle, { ...options, estActif: |
| `PF-J1N-0207` | `FUNC_CL_cadre_periodes` | Fonction SQL | Socle N0–N2 (SQL `public` · dupliqué J2) | `base-de-donnees/objets/07-cycles.sql` | (profil text, jour date, limite integer DEFAULT NULL) |
| `PF-J1N-0208` | `FUNC_CL_cle_rang` | Fonction SQL | Socle N0–N2 (SQL `public` · dupliqué J2) | `base-de-donnees/objets/07-cycles.sql` | (cle text, ancrage integer DEFAULT 1, frequence text DEFAULT 'monthly') |
| `PF-J1N-0209` | `FUNC_CL_cloture` | Fonction SQL | Socle N0–N2 (SQL `public` · dupliqué J2) | `base-de-donnees/objets/13-cloture.sql` | (profil text, jour date) |
| `PF-J1N-0210` | `FUNC_CL_cloture_cadre` | Fonction SQL | Socle N0–N2 (SQL `public` · dupliqué J2) | `base-de-donnees/objets/13-cloture.sql` | (profil text, jour date) |
| `PF-J1N-0211` | `FUNC_CL_cloture_points` | Fonction SQL | Socle N0–N2 (SQL `public` · dupliqué J2) | `base-de-donnees/objets/13-cloture.sql` | (profil text, jour date) |
| `PF-J1N-0212` | `FUNC_CL_id_cycle` | Fonction SQL | Socle N0–N2 (SQL `public` · dupliqué J2) | `base-de-donnees/objets/07-cycles.sql` | (rang integer, premier_rang integer, ancrage integer DEFAULT 1, frequence text DEFAULT 'monthly') |
| `PF-J1N-0213` | `FUNC_CL_liaisons_cadre` | Fonction SQL | Socle N0–N2 (SQL `public` · dupliqué J2) | `base-de-donnees/objets/07-cycles.sql` | (profil text, jour date) |
| `PF-J1N-0214` | `FUNC_CL_periode_cle` | Fonction SQL | Socle N0–N2 (SQL `public` · dupliqué J2) | `base-de-donnees/objets/07-cycles.sql` | (rang integer, ancrage integer DEFAULT 1, frequence text DEFAULT 'monthly') |
| `PF-J1N-0215` | `FUNC_CL_periode_debut` | Fonction SQL | Socle N0–N2 (SQL `public` · dupliqué J2) | `base-de-donnees/objets/07-cycles.sql` | (rang integer, ancrage integer, frequence text DEFAULT 'monthly') |
| `PF-J1N-0216` | `FUNC_CL_periode_fin` | Fonction SQL | Socle N0–N2 (SQL `public` · dupliqué J2) | `base-de-donnees/objets/07-cycles.sql` | (rang integer, ancrage integer, frequence text DEFAULT 'monthly') |
| `PF-J1N-0217` | `FUNC_CL_periode_rang` | Fonction SQL | Socle N0–N2 (SQL `public` · dupliqué J2) | `base-de-donnees/objets/07-cycles.sql` | (jour date, ancrage integer, frequence text DEFAULT 'monthly') |
| `PF-J1N-0218` | `FUNC_CL_periodes` | Fonction SQL | Socle N0–N2 (SQL `public` · dupliqué J2) | `base-de-donnees/objets/07-cycles.sql` | (profil text, jour date) |
| `PF-J1N-0219` | `FUNC_MP_reglements_cycles` | Fonction SQL | Socle N0–N2 (SQL `public` · dupliqué J2) | `base-de-donnees/objets/18-reglements-cycles.sql` | (profil text, jour date) |
| `PF-J1N-0220` | `FUNC_CL_cycle_actif` | Fonction SQL (filtre état) | Socle N0–N2 (SQL `public` · dupliqué J2) | `base-de-donnees/objets/07-cycles.sql` | Déclarée via M_PROC_synchroniser_filtre_etat |
| `PF-J1N-0221` | `FUNC_CL_bilans` | Fonction SQL (pré-compilée @formule) | Socle N0–N2 (SQL `public` · dupliqué J2) | `base-de-donnees/objets/12-bilans.sql` | Déclarée via M_PROC_declarer_traitement |
| `PF-J1N-0222` | `FUNC_CL_bilans_postes` | Fonction SQL (pré-compilée @formule) | Socle N0–N2 (SQL `public` · dupliqué J2) | `base-de-donnees/objets/12-bilans.sql` | Déclarée via M_PROC_declarer_traitement |
| `PF-J1N-0223` | `FUNC_CL_bilans_projets` | Fonction SQL (pré-compilée @formule) | Socle N0–N2 (SQL `public` · dupliqué J2) | `base-de-donnees/objets/12-bilans.sql` | Déclarée via M_PROC_declarer_traitement |
| `PF-J1N-0224` | `FUNC_CL_bilans_registre` | Fonction SQL (pré-compilée @formule) | Socle N0–N2 (SQL `public` · dupliqué J2) | `base-de-donnees/objets/12-bilans.sql` | Déclarée via M_PROC_declarer_traitement |
| `PF-J1N-0225` | `FUNC_CL_bilans_totaux` | Fonction SQL (pré-compilée @formule) | Socle N0–N2 (SQL `public` · dupliqué J2) | `base-de-donnees/objets/12-bilans.sql` | Déclarée via M_PROC_declarer_traitement |
| `PF-J1N-0226` | `FUNC_CL_cloture_impacts` | Fonction SQL (pré-compilée @formule) | Socle N0–N2 (SQL `public` · dupliqué J2) | `base-de-donnees/objets/13-cloture.sql` | Déclarée via M_PROC_declarer_traitement |
| `PF-J1N-0227` | `module:cycle` | Module Forecast | Socle N0–N2 (Jambe 1 · greffé J2) | `api/src/modules/cycle/index.mjs` | N2 · role=technique · Cycle et temps |
| `PF-J1N-0228` | `PROC_CL_bilans` | Procédure SQL (calcul générée) | Socle N0–N2 (SQL `public` · dupliqué J2) | `base-de-donnees/objets/12-bilans.sql` | Section CL · traitement bilans |
| `PF-J1N-0229` | `PROC_CL_bilans_postes` | Procédure SQL (calcul générée) | Socle N0–N2 (SQL `public` · dupliqué J2) | `base-de-donnees/objets/12-bilans.sql` | Section CL · traitement bilans_postes |
| `PF-J1N-0230` | `PROC_CL_bilans_projets` | Procédure SQL (calcul générée) | Socle N0–N2 (SQL `public` · dupliqué J2) | `base-de-donnees/objets/12-bilans.sql` | Section CL · traitement bilans_projets |
| `PF-J1N-0231` | `PROC_CL_bilans_registre` | Procédure SQL (calcul générée) | Socle N0–N2 (SQL `public` · dupliqué J2) | `base-de-donnees/objets/12-bilans.sql` | Section CL · traitement bilans_registre |
| `PF-J1N-0232` | `PROC_CL_bilans_totaux` | Procédure SQL (calcul générée) | Socle N0–N2 (SQL `public` · dupliqué J2) | `base-de-donnees/objets/12-bilans.sql` | Section CL · traitement bilans_totaux |
| `PF-J1N-0233` | `PROC_CL_cloture` | Procédure SQL (calcul générée) | Socle N0–N2 (SQL `public` · dupliqué J2) | `base-de-donnees/objets/13-cloture.sql` | Section CL · traitement cloture |
| `PF-J1N-0234` | `PROC_CL_cloture_impacts` | Procédure SQL (calcul générée) | Socle N0–N2 (SQL `public` · dupliqué J2) | `base-de-donnees/objets/13-cloture.sql` | Section CL · traitement cloture_impacts |
| `PF-J1N-0235` | `PROC_CL_cloture_points` | Procédure SQL (calcul générée) | Socle N0–N2 (SQL `public` · dupliqué J2) | `base-de-donnees/objets/13-cloture.sql` | Section CL · traitement cloture_points |
| `PF-J1N-0236` | `PROC_CL_periodes` | Procédure SQL (calcul générée) | Socle N0–N2 (SQL `public` · dupliqué J2) | `base-de-donnees/objets/07-cycles.sql` | Section CL · traitement periodes |
| `PF-J1N-0237` | `PROC_MP_reglements_cycles` | Procédure SQL (calcul générée) | Socle N0–N2 (SQL `public` · dupliqué J2) | `base-de-donnees/objets/18-reglements-cycles.sql` | Section MP · traitement reglements_cycles |
| `PF-J1N-0238` | `addDays` | Ré-export façade (P3) | Socle N0–N2 (Jambe 1 · greffé J2) | `api/src/modules/cycle/api.mjs` | Ré-exporté depuis ./periods.mjs |
| `PF-J1N-0239` | `assertClosable` | Ré-export façade (P3) | Socle N0–N2 (Jambe 1 · greffé J2) | `api/src/modules/cycle/api.mjs` | Ré-exporté depuis ./cycle-policy.mjs |
| `PF-J1N-0240` | `assertCycleChange` | Ré-export façade (P3) | Socle N0–N2 (Jambe 1 · greffé J2) | `api/src/modules/cycle/api.mjs` | Ré-exporté depuis ./cycle-policy.mjs |
| `PF-J1N-0241` | `assertOpenDates` | Ré-export façade (P3) | Socle N0–N2 (Jambe 1 · greffé J2) | `api/src/modules/cycle/api.mjs` | Ré-exporté depuis ./cycle-policy.mjs |
| `PF-J1N-0242` | `CADENCE_LABEL` | Ré-export façade (P3) | Socle N0–N2 (Jambe 1 · greffé J2) | `api/src/modules/cycle/api.mjs` | Ré-exporté depuis ./cadences.mjs |
| `PF-J1N-0243` | `CADENCES` | Ré-export façade (P3) | Socle N0–N2 (Jambe 1 · greffé J2) | `api/src/modules/cycle/api.mjs` | Ré-exporté depuis ./cadences.mjs |
| `PF-J1N-0244` | `CYCLE_ID_PATTERN` | Ré-export façade (P3) | Socle N0–N2 (Jambe 1 · greffé J2) | `api/src/modules/cycle/api.mjs` | Ré-exporté depuis ./periods.mjs |
| `PF-J1N-0245` | `CYCLE_MONTH_CODES` | Ré-export façade (P3) | Socle N0–N2 (Jambe 1 · greffé J2) | `api/src/modules/cycle/api.mjs` | Ré-exporté depuis ./periods.mjs |
| `PF-J1N-0246` | `cycleBounds` | Ré-export façade (P3) | Socle N0–N2 (Jambe 1 · greffé J2) | `api/src/modules/cycle/api.mjs` | Ré-exporté depuis ./periods.mjs |
| `PF-J1N-0247` | `cycleFields` | Ré-export façade (P3) | Socle N0–N2 (Jambe 1 · greffé J2) | `api/src/modules/cycle/api.mjs` | Ré-exporté depuis ./cycle-policy.mjs |
| `PF-J1N-0248` | `cycleIdOf` | Ré-export façade (P3) | Socle N0–N2 (Jambe 1 · greffé J2) | `api/src/modules/cycle/api.mjs` | Ré-exporté depuis ./periods.mjs |
| `PF-J1N-0249` | `cycleRankOf` | Ré-export façade (P3) | Socle N0–N2 (Jambe 1 · greffé J2) | `api/src/modules/cycle/api.mjs` | Ré-exporté depuis ./periods.mjs |
| `PF-J1N-0250` | `dayBefore` | Ré-export façade (P3) | Socle N0–N2 (Jambe 1 · greffé J2) | `api/src/modules/cycle/api.mjs` | Ré-exporté depuis ./periods.mjs |
| `PF-J1N-0251` | `exigerRelecture` | Ré-export façade (P3) | Socle N0–N2 (Jambe 1 · greffé J2) | `api/src/modules/cycle/api.mjs` | Ré-exporté depuis ./cycle-policy.mjs |
| `PF-J1N-0252` | `indexOfKey` | Ré-export façade (P3) | Socle N0–N2 (Jambe 1 · greffé J2) | `api/src/modules/cycle/api.mjs` | Ré-exporté depuis ./periods.mjs |
| `PF-J1N-0253` | `monthlyAverageCents` | Ré-export façade (P3) | Socle N0–N2 (Jambe 1 · greffé J2) | `api/src/modules/cycle/api.mjs` | Ré-exporté depuis ./cadences.mjs |
| `PF-J1N-0254` | `PER_YEAR` | Ré-export façade (P3) | Socle N0–N2 (Jambe 1 · greffé J2) | `api/src/modules/cycle/api.mjs` | Ré-exporté depuis ./cadences.mjs |
| `PF-J1N-0255` | `periodAfterKey` | Ré-export façade (P3) | Socle N0–N2 (Jambe 1 · greffé J2) | `api/src/modules/cycle/api.mjs` | Ré-exporté depuis ./periods.mjs |
| `PF-J1N-0256` | `periodByIndex` | Ré-export façade (P3) | Socle N0–N2 (Jambe 1 · greffé J2) | `api/src/modules/cycle/api.mjs` | Ré-exporté depuis ./periods.mjs |
| `PF-J1N-0257` | `periodByKey` | Ré-export façade (P3) | Socle N0–N2 (Jambe 1 · greffé J2) | `api/src/modules/cycle/api.mjs` | Ré-exporté depuis ./periods.mjs |
| `PF-J1N-0258` | `periodContaining` | Ré-export façade (P3) | Socle N0–N2 (Jambe 1 · greffé J2) | `api/src/modules/cycle/api.mjs` | Ré-exporté depuis ./periods.mjs |
| `PF-J1N-0259` | `periodeClose` | Ré-export façade (P3) | Socle N0–N2 (Jambe 1 · greffé J2) | `api/src/modules/cycle/api.mjs` | Ré-exporté depuis ./cycle-policy.mjs |
| `PF-J1N-0260` | `periodOfRank` | Ré-export façade (P3) | Socle N0–N2 (Jambe 1 · greffé J2) | `api/src/modules/cycle/api.mjs` | Ré-exporté depuis ./periods.mjs |
| `PF-J1N-0261` | `periodsBetween` | Ré-export façade (P3) | Socle N0–N2 (Jambe 1 · greffé J2) | `api/src/modules/cycle/api.mjs` | Ré-exporté depuis ./periods.mjs |
| `PF-J1N-0262` | `periodsPage` | Ré-export façade (P3) | Socle N0–N2 (Jambe 1 · greffé J2) | `api/src/modules/cycle/api.mjs` | Ré-exporté depuis ./periods.mjs |
| `PF-J1N-0263` | `today` | Ré-export façade (P3) | Socle N0–N2 (Jambe 1 · greffé J2) | `api/src/modules/cycle/api.mjs` | Ré-exporté depuis ./periods.mjs |
| `PF-J1N-0264` | `GET /api/cycle` | Route HTTP | Socle N0–N2 (Jambe 1 · greffé J2) | `api/src/modules/cycle/index.mjs` | Exposée par le module / serveur |
| `PF-J1N-0265` | `exigerCadenceAutorisee` | Service métier (setup) | Socle N0–N2 (Jambe 1 · greffé J2) | `api/src/modules/cycle/index.mjs` | (etat, frequency) |
| `PF-J1N-0266` | `exigerCloture` | Service métier (setup) | Socle N0–N2 (Jambe 1 · greffé J2) | `api/src/modules/cycle/index.mjs` | (etat) |

### 3.5 N2 · `calendar` (Calendrier & Échéances) (24)

| Clé Pivot | Nom de l’objet / fonction | Nature | Portée & Réutilisation | Fichier code / SQL | Signature / Rôle |
| :--- | :--- | :--- | :--- | :--- | :--- |
| `PF-J1N-0267` | `declaredCalendars` | Fonction interne | Socle N0–N2 (Jambe 1 · greffé J2) | `api/src/modules/calendar/index.mjs` | (socle) — Calendriers livrés par les modules (extension 'calendarDefaults') : '{ [id]: configuration ¦ { ordre?, configuration } }'. Triés … |
| `PF-J1N-0268` | `offerOf` | Fonction interne | Socle N0–N2 (Jambe 1 · greffé J2) | `api/src/modules/calendar/index.mjs` | (q, calendars) — Calendriers dont la page hôte propose les sources ('?offre=a,b') ; absente : aucune autre source. |
| `PF-J1N-0269` | `pluggedOf` | Fonction interne | Socle N0–N2 (Jambe 1 · greffé J2) | `api/src/modules/calendar/index.mjs` | (q) — Liste 'a,b,c' des sources branchées ('?sources='), absente : choix de la configuration. |
| `PF-J1N-0270` | `providedSources` | Fonction interne | Socle N0–N2 (Jambe 1 · greffé J2) | `api/src/modules/calendar/index.mjs` | (socle) — Natures fournies par les modules (extension 'calendarSources') : { nature: { label, module, read(ctx, fenêtre) } }. Chaque fourni… |
| `PF-J1N-0271` | `FUNC_MB_echeances` | Fonction SQL | Socle N0–N2 (SQL `public` · dupliqué J2) | `base-de-donnees/objets/06-echeances.sql` | (profil text, debut date, jusqua date, aujourdhui date) |
| `PF-J1N-0272` | `FUNC_MB_echeances_attendues` | Fonction SQL | Socle N0–N2 (SQL `public` · dupliqué J2) | `base-de-donnees/objets/06-echeances.sql` | (profil text, jour date) |
| `PF-J1N-0273` | `FUNC_MB_fenetre_debut` | Fonction SQL | Socle N0–N2 (SQL `public` · dupliqué J2) | `base-de-donnees/objets/06-echeances.sql` | (jour date) |
| `PF-J1N-0274` | `FUNC_MB_fenetre_fin` | Fonction SQL | Socle N0–N2 (SQL `public` · dupliqué J2) | `base-de-donnees/objets/06-echeances.sql` | (jour date) |
| `PF-J1N-0275` | `FUNC_MB_occurrences` | Fonction SQL | Socle N0–N2 (SQL `public` · dupliqué J2) | `base-de-donnees/objets/06-echeances.sql` | (premiere date, cadence text, fin date, debut date, jusqua date) |
| `PF-J1N-0276` | `module:calendar` | Module Forecast | Socle N0–N2 (Jambe 1 · greffé J2) | `api/src/modules/calendar/index.mjs` | N2 · role=transverse · Calendrier |
| `PF-J1N-0277` | `PROC_MB_echeances_attendues` | Procédure SQL (calcul générée) | Socle N0–N2 (SQL `public` · dupliqué J2) | `base-de-donnees/objets/06-echeances.sql` | Section MB · traitement echeances_attendues |
| `PF-J1N-0278` | `GET /api/calendar` | Route HTTP | Socle N0–N2 (Jambe 1 · greffé J2) | `api/src/modules/calendar/index.mjs` | Exposée par le module / serveur |
| `PF-J1N-0279` | `GET /api/calendar/:id` | Route HTTP | Socle N0–N2 (Jambe 1 · greffé J2) | `api/src/modules/calendar/index.mjs` | Exposée par le module / serveur |
| `PF-J1N-0280` | `GET /api/calendar/catalog` | Route HTTP | Socle N0–N2 (Jambe 1 · greffé J2) | `api/src/modules/calendar/index.mjs` | Exposée par le module / serveur |
| `PF-J1N-0281` | `POST /api/calendar/preview` | Route HTTP | Socle N0–N2 (Jambe 1 · greffé J2) | `api/src/modules/calendar/index.mjs` | Exposée par le module / serveur |
| `PF-J1N-0282` | `PUT /api/calendar/:id/preferences` | Route HTTP | Socle N0–N2 (Jambe 1 · greffé J2) | `api/src/modules/calendar/index.mjs` | Exposée par le module / serveur |
| `PF-J1N-0283` | `PUT /api/calendar/formats` | Route HTTP | Socle N0–N2 (Jambe 1 · greffé J2) | `api/src/modules/calendar/index.mjs` | Exposée par le module / serveur |
| `PF-J1N-0284` | `catalog` | Service métier (setup) | Socle N0–N2 (Jambe 1 · greffé J2) | `api/src/modules/calendar/index.mjs` | () — Vocabulaire des configurations : natures d'objets du registre, couleurs, repères, formats, indicateurs. |
| `PF-J1N-0285` | `events` | Service métier (setup) | Socle N0–N2 (Jambe 1 · greffé J2) | `api/src/modules/calendar/index.mjs` | (ctx, id, { from, to }) — Événements d'un calendrier sur une période de toute longueur, lue par tranches de la fenêtre maximale (réglée, 40… |
| `PF-J1N-0286` | `list` | Service métier (setup) | Socle N0–N2 (Jambe 1 · greffé J2) | `api/src/modules/calendar/index.mjs` | (ctx) |
| `PF-J1N-0287` | `preview` | Service métier (setup) | Socle N0–N2 (Jambe 1 · greffé J2) | `api/src/modules/calendar/index.mjs` | (ctx, body = {}) — Configuration fournie à l'appel (aperçu d'un paramétrage, usage par un autre module) : contrôlée puis lue. |
| `PF-J1N-0288` | `read` | Service métier (setup) | Socle N0–N2 (Jambe 1 · greffé J2) | `api/src/modules/calendar/index.mjs` | (ctx, id, q = {}) — Calendrier nommé : sa configuration est le paramètre 'calendrier.<id>'. |
| `PF-J1N-0289` | `saveFormats` | Service métier (setup) | Socle N0–N2 (Jambe 1 · greffé J2) | `api/src/modules/calendar/index.mjs` | (ctx, input = {}) — Formats créés par la personne : valables dans tous ses calendriers, appelés comme les formats livrés. |
| `PF-J1N-0290` | `savePreferences` | Service métier (setup) | Socle N0–N2 (Jambe 1 · greffé J2) | `api/src/modules/calendar/index.mjs` | (ctx, id, input = {}) — Préférences de la personne pour ce calendrier : affichage et/ou sources branchées (nul : revenir au défaut). |

### 3.6 N2 · `navigation` (Navigation & Préférences de Parcours) (7)

| Clé Pivot | Nom de l’objet / fonction | Nature | Portée & Réutilisation | Fichier code / SQL | Signature / Rôle |
| :--- | :--- | :--- | :--- | :--- | :--- |
| `PF-J1N-0291` | `validateNavigation` | Fonction exportée | Socle N0–N2 (Jambe 1 · greffé J2) | `api/src/modules/navigation/index.mjs` | (value) — Navigation ne connaît aucun objet métier. Les destinations restent dans le registre du site. |
| `PF-J1N-0292` | `module:navigation` | Module Forecast | Socle N0–N2 (Jambe 1 · greffé J2) | `api/src/modules/navigation/index.mjs` | N2 · role=transverse · Navigation system |
| `PF-J1N-0293` | `navigation.presentation` | Paramètre REG_parameters | Socle N0–N2 (Jambe 1 · greffé J2) | `api/src/modules/navigation/index.mjs` | Présentation de la navigation |
| `PF-J1N-0294` | `GET /api/navigation/sections` | Route HTTP | Socle N0–N2 (Jambe 1 · greffé J2) | `api/src/modules/navigation/index.mjs` | Exposée par le module / serveur |
| `PF-J1N-0295` | `GET /api/navigation/settings` | Route HTTP | Socle N0–N2 (Jambe 1 · greffé J2) | `api/src/modules/navigation/index.mjs` | Exposée par le module / serveur |
| `PF-J1N-0296` | `PUT /api/navigation/settings` | Route HTTP | Socle N0–N2 (Jambe 1 · greffé J2) | `api/src/modules/navigation/index.mjs` | Exposée par le module / serveur |
| `PF-J1N-0297` | `read` | Service métier (setup) | Socle N0–N2 (Jambe 1 · greffé J2) | `api/src/modules/navigation/index.mjs` | (ctx) |

### 3.7 N2 · `financement` (Passerelle N2 vers le Moteur Financement — moteur F_ exclu) (83)

| Clé Pivot | Nom de l’objet / fonction | Nature | Portée & Réutilisation | Fichier code / SQL | Signature / Rôle |
| :--- | :--- | :--- | :--- | :--- | :--- |
| `PF-J1N-0298` | `ENVELOPE_BEHAVIOURS` | Constante / Contrat exporté | Socle N0–N2 (Jambe 1 · greffé J2) | `api/src/modules/financement/api.mjs` | Les comportements d'une enveloppe et leur valeur quand elle n'en a pas reçu : les règles d'enveloppe ('FN_envelope_rules'). |
| `PF-J1N-0299` | `ENVELOPE_STATUSES` | Constante / Contrat exporté | Socle N0–N2 (Jambe 1 · greffé J2) | `api/src/modules/financement/api.mjs` | codesDe('statutEnveloppe'); |
| `PF-J1N-0300` | `FINANCEMENT_PERIOD_EXTENSION` | Constante / Contrat exporté | Socle N0–N2 (Jambe 1 · greffé J2) | `api/src/modules/financement/api.mjs` | 'financementPeriod'; |
| `PF-J1N-0301` | `FINANCEMENT_TARGET_EXTENSION` | Constante / Contrat exporté | Socle N0–N2 (Jambe 1 · greffé J2) | `api/src/modules/financement/api.mjs` | Extensions consommées par le middleware Financement (sens unique : Financement ignore ses consommateurs). |
| `PF-J1N-0302` | `financementLectures` | Constante / Contrat exporté | Socle N0–N2 (Jambe 1 · greffé J2) | `api/src/modules/financement/lectures.mjs` | [ |
| `PF-J1N-0303` | `financementOptionsModule` | Constante / Contrat exporté | Socle N0–N2 (Jambe 1 · greffé J2) | `api/src/modules/financement/parametres.mjs` | [ |
| `PF-J1N-0304` | `financementParametres` | Constante / Contrat exporté | Socle N0–N2 (Jambe 1 · greffé J2) | `api/src/modules/financement/parametres.mjs` | [ |
| `PF-J1N-0305` | `financementReglesEnveloppe` | Constante / Contrat exporté | Socle N0–N2 (Jambe 1 · greffé J2) | `api/src/modules/financement/parametres.mjs` | [ |
| `PF-J1N-0306` | `FUNDING_SOURCES` | Constante / Contrat exporté | Socle N0–N2 (Jambe 1 · greffé J2) | `api/src/modules/financement/api.mjs` | Les sources qu'une enveloppe peut avoir à elle seule ; 'multi' se déduit des montants de 'sources'. |
| `PF-J1N-0307` | `M_EXT_T_enveloppeProjet` | Constante / Contrat exporté | Socle N0–N2 (Jambe 1 · greffé J2) | `api/src/modules/financement/targets.mjs` | Adaptateur N2 RJS Forecast ↔ moteur M8 ('awaiting-life' ↔ 'awaiting-funder', 'time-left'/'time-spent' ↔ 'remaining'/'spent'). |
| `PF-J1N-0308` | `OVERRUN_REASONS` | Constante / Contrat exporté | Socle N0–N2 (Jambe 1 · greffé J2) | `api/src/modules/financement/api.mjs` | codesDe('raisonDepassement'); |
| `PF-J1N-0309` | `OVERRUN_STATUSES` | Constante / Contrat exporté | Socle N0–N2 (Jambe 1 · greffé J2) | `api/src/modules/financement/api.mjs` | codesDe('statutDepassement'); |
| `PF-J1N-0310` | `PROJECT_KINDS` | Constante / Contrat exporté | Socle N0–N2 (Jambe 1 · greffé J2) | `api/src/modules/financement/api.mjs` | codesDe('natureProjet'); |
| `PF-J1N-0311` | `REQUEST_STATUSES` | Constante / Contrat exporté | Socle N0–N2 (Jambe 1 · greffé J2) | `api/src/modules/financement/api.mjs` | codesDe('statutDemande'); |
| `PF-J1N-0312` | `RETURN_CADENCES` | Constante / Contrat exporté | Socle N0–N2 (Jambe 1 · greffé J2) | `api/src/modules/financement/api.mjs` | codesDe('cadenceRetour'); |
| `PF-J1N-0313` | `TASK_COST_MODES` | Constante / Contrat exporté | Socle N0–N2 (Jambe 1 · greffé J2) | `api/src/modules/financement/api.mjs` | codesDe('modeCoutTache'); |
| `PF-J1N-0314` | `envelopeRulesOf` | Fonction exportée | Socle N0–N2 (Jambe 1 · greffé J2) | `api/src/modules/financement/api.mjs` | (envelope) — Règles d'une enveloppe (table détail N2 'FN_envelope_rules', champ 'envelope.rules') : ses sous-éléments et ses comportements. |
| `PF-J1N-0315` | `financementRoutes` | Fonction exportée | Socle N0–N2 (Jambe 1 · greffé J2) | `api/src/modules/financement/routes.mjs` | (socle) — Routes HTTP additives du middleware transverse Financement ('/api/financement/*'). |
| `PF-J1N-0316` | `envelopeSourceOf` | Fonction fléchée exportée | Socle N0–N2 (Jambe 1 · greffé J2) | `api/src/modules/financement/api.mjs` | Source de financement normalisée d'une enveloppe : le cycle par défaut. |
| `PF-J1N-0317` | `isActiveReturn` | Fonction fléchée exportée | Socle N0–N2 (Jambe 1 · greffé J2) | `api/src/modules/financement/api.mjs` | (ret) => Boolean(ret) && !ret.cancelledAt; |
| `PF-J1N-0318` | `isEnvelopeAbandoned` | Fonction fléchée exportée | Socle N0–N2 (Jambe 1 · greffé J2) | `api/src/modules/financement/api.mjs` | (envelope) => envelope?.status === ETATS.statutEnveloppe.abandoned ¦¦ |
| `PF-J1N-0319` | `isOpenRequest` | Fonction fléchée exportée | Socle N0–N2 (Jambe 1 · greffé J2) | `api/src/modules/financement/api.mjs` | (request) => PREDICATS_ETATS.estDemandeOuverte(request?.status); |
| `PF-J1N-0320` | `isOverrunApproved` | Fonction fléchée exportée | Socle N0–N2 (Jambe 1 · greffé J2) | `api/src/modules/financement/api.mjs` | (overrun) => PREDICATS_ETATS.estDepassementAccorde(overrun?.status); |
| `PF-J1N-0321` | `isOverrunPending` | Fonction fléchée exportée | Socle N0–N2 (Jambe 1 · greffé J2) | `api/src/modules/financement/api.mjs` | (overrun) => PREDICATS_ETATS.estDepassementEnAttente(overrun?.status); |
| `PF-J1N-0322` | `isRequestAwaitingLife` | Fonction fléchée exportée | Socle N0–N2 (Jambe 1 · greffé J2) | `api/src/modules/financement/api.mjs` | (request) => request?.status === ETATS.statutDemande.awaitingLife; |
| `PF-J1N-0323` | `isRequestPending` | Fonction fléchée exportée | Socle N0–N2 (Jambe 1 · greffé J2) | `api/src/modules/financement/api.mjs` | (request) => request?.status === ETATS.statutDemande.pending; |
| `PF-J1N-0324` | `isTriggeredReturn` | Fonction fléchée exportée | Socle N0–N2 (Jambe 1 · greffé J2) | `api/src/modules/financement/api.mjs` | (ret) => Boolean(ret?.createdEntryId); |
| `PF-J1N-0325` | `ouvrirFinancementPartage` | Fonction fléchée exportée | Socle N0–N2 (Jambe 1 · greffé J2) | `api/src/modules/financement/partage.mjs` | (enveloppes, { dotationParPeriode }) => ({ targetType }) => { |
| `PF-J1N-0326` | `periodOf` | Fonction fléchée exportée | Socle N0–N2 (Jambe 1 · greffé J2) | `api/src/modules/financement/targets.mjs` | (socle, state, userId, ymd) => m_periodeEnveloppe(socle, state, userId |
| `PF-J1N-0327` | `registeredTargets` | Fonction fléchée exportée | Socle N0–N2 (Jambe 1 · greffé J2) | `api/src/modules/financement/targets.mjs` | (socle) => m_collecterCiblesEnveloppes(socle, FINANCEMENT_TARGET_EXTEN |
| `PF-J1N-0328` | `targetAdapterOf` | Fonction fléchée exportée | Socle N0–N2 (Jambe 1 · greffé J2) | `api/src/modules/financement/targets.mjs` | (socle, targetType) => registeredTargets(socle).get(targetType) ?? nul |
| `PF-J1N-0329` | `brancherMoteur` | Fonction interne | Socle N0–N2 (Jambe 1 · greffé J2) | `api/src/modules/financement/index.mjs` | (socle) — Le moteur branché sur ce socle. Il se monte au premier geste : les cibles des autres modules sont alors toutes déclarées. Le cont… |
| `PF-J1N-0330` | `ciblesDuSocle` | Fonction interne | Socle N0–N2 (Jambe 1 · greffé J2) | `api/src/modules/financement/index.mjs` | (socle) — Ce qu'une cible déclarée par un module Forecast branche sur le moteur : son nom et ses suites présentes. |
| `PF-J1N-0331` | `FUNC_FN_abandon` | Fonction SQL | Socle N0–N2 (SQL `public` · dupliqué J2) | `base-de-donnees/objets/10-financement-fn.sql` | (profil text, jour date) |
| `PF-J1N-0332` | `FUNC_FN_enveloppes` | Fonction SQL | Socle N0–N2 (SQL `public` · dupliqué J2) | `base-de-donnees/objets/10-financement-fn.sql` | (profil text, jour date, partagees boolean DEFAULT false) |
| `PF-J1N-0333` | `FUNC_FN_reglements` | Fonction SQL | Socle N0–N2 (SQL `public` · dupliqué J2) | `base-de-donnees/objets/10-financement-fn.sql` | (profil text, jour date) |
| `PF-J1N-0334` | `FUNC_FN_soldes_sous_elements` | Fonction SQL | Socle N0–N2 (SQL `public` · dupliqué J2) | `base-de-donnees/objets/10-financement-fn.sql` | (profil text, jour date, partagees boolean DEFAULT false) |
| `PF-J1N-0335` | `FUNC_FN_sources` | Fonction SQL | Socle N0–N2 (SQL `public` · dupliqué J2) | `base-de-donnees/objets/10-financement-fn.sql` | (profil text, jour date, partagees boolean DEFAULT false) |
| `PF-J1N-0336` | `FUNC_FN_ventilations` | Fonction SQL | Socle N0–N2 (SQL `public` · dupliqué J2) | `base-de-donnees/objets/10-financement-fn.sql` | (profil text, jour date, partagees boolean DEFAULT false) |
| `PF-J1N-0337` | `module:financement` | Module Forecast | Socle N0–N2 (Jambe 1 · greffé J2) | `api/src/modules/financement/index.mjs` | N2 · role=transverse · Financement |
| `PF-J1N-0338` | `financement.allowMultiplePendingOverruns` | Paramètre REG_parameters | Socle N0–N2 (Jambe 1 · greffé J2) | `api/src/modules/financement/parametres.mjs` | Plusieurs demandes de dépassement à la fois |
| `PF-J1N-0339` | `financement.allowZeroAllocation` | Paramètre REG_parameters | Socle N0–N2 (Jambe 1 · greffé J2) | `api/src/modules/financement/parametres.mjs` | Enveloppe qui commence à 0 € |
| `PF-J1N-0340` | `financement.etalementActif` | Paramètre REG_parameters | Socle N0–N2 (Jambe 1 · greffé J2) | `api/src/modules/financement/parametres.mjs` | Étalement et provisionnement multi-cycles d’enveloppe |
| `PF-J1N-0341` | `financement.modeInvestissementActif` | Paramètre REG_parameters | Socle N0–N2 (Jambe 1 · greffé J2) | `api/src/modules/financement/parametres.mjs` | Mode investissement sur les enveloppes de projets |
| `PF-J1N-0342` | `financement.overrunBillingMode` | Paramètre REG_parameters | Socle N0–N2 (Jambe 1 · greffé J2) | `api/src/modules/financement/parametres.mjs` | Ce que devient un dépassement accordé |
| `PF-J1N-0343` | `financement.overrunFundingSource` | Paramètre REG_parameters | Socle N0–N2 (Jambe 1 · greffé J2) | `api/src/modules/financement/parametres.mjs` | Qui paie un dépassement accordé |
| `PF-J1N-0344` | `financement.releaseOnInactive` | Paramètre REG_parameters | Socle N0–N2 (Jambe 1 · greffé J2) | `api/src/modules/financement/parametres.mjs` | Rendre l’argent non dépensé d’une enveloppe arrêtée |
| `PF-J1N-0345` | `financement.reserverEnveloppeSurPrevu` | Paramètre REG_parameters | Socle N0–N2 (Jambe 1 · greffé J2) | `api/src/modules/financement/parametres.mjs` | Réserver le reliquat d’enveloppe sur le solde prévu |
| `PF-J1N-0346` | `financement.subItemReservationMode` | Paramètre REG_parameters | Socle N0–N2 (Jambe 1 · greffé J2) | `api/src/modules/financement/parametres.mjs` | Ce que chaque sous-élément réserve |
| `PF-J1N-0347` | `PROC_FN_abandon` | Procédure SQL (calcul générée) | Socle N0–N2 (SQL `public` · dupliqué J2) | `base-de-donnees/objets/10-financement-fn.sql` | Section FN · traitement abandon |
| `PF-J1N-0348` | `PROC_FN_enveloppes` | Procédure SQL (calcul générée) | Socle N0–N2 (SQL `public` · dupliqué J2) | `base-de-donnees/objets/10-financement-fn.sql` | Section FN · traitement enveloppes |
| `PF-J1N-0349` | `PROC_FN_reglements` | Procédure SQL (calcul générée) | Socle N0–N2 (SQL `public` · dupliqué J2) | `base-de-donnees/objets/10-financement-fn.sql` | Section FN · traitement reglements |
| `PF-J1N-0350` | `PROC_FN_sources` | Procédure SQL (calcul générée) | Socle N0–N2 (SQL `public` · dupliqué J2) | `base-de-donnees/objets/10-financement-fn.sql` | Section FN · traitement sources |
| `PF-J1N-0351` | `PROC_FN_ventilations` | Procédure SQL (calcul générée) | Socle N0–N2 (SQL `public` · dupliqué J2) | `base-de-donnees/objets/10-financement-fn.sql` | Section FN · traitement ventilations |
| `PF-J1N-0352` | `GET /api/financement/envelopes` | Route HTTP | Socle N0–N2 (Jambe 1 · greffé J2) | `api/src/modules/financement/routes.mjs` | Exposée par le module / serveur |
| `PF-J1N-0353` | `GET /api/financement/envelopes/:id` | Route HTTP | Socle N0–N2 (Jambe 1 · greffé J2) | `api/src/modules/financement/routes.mjs` | Exposée par le module / serveur |
| `PF-J1N-0354` | `GET /api/financement/targets` | Route HTTP | Socle N0–N2 (Jambe 1 · greffé J2) | `api/src/modules/financement/routes.mjs` | Exposée par le module / serveur |
| `PF-J1N-0355` | `POST /api/financement/envelopes` | Route HTTP | Socle N0–N2 (Jambe 1 · greffé J2) | `api/src/modules/financement/routes.mjs` | Exposée par le module / serveur |
| `PF-J1N-0356` | `POST /api/financement/envelopes/:id/abandon` | Route HTTP | Socle N0–N2 (Jambe 1 · greffé J2) | `api/src/modules/financement/routes.mjs` | Exposée par le module / serveur |
| `PF-J1N-0357` | `POST /api/financement/envelopes/:id/close` | Route HTTP | Socle N0–N2 (Jambe 1 · greffé J2) | `api/src/modules/financement/routes.mjs` | Exposée par le module / serveur |
| `PF-J1N-0358` | `POST /api/financement/envelopes/:id/overruns` | Route HTTP | Socle N0–N2 (Jambe 1 · greffé J2) | `api/src/modules/financement/routes.mjs` | Exposée par le module / serveur |
| `PF-J1N-0359` | `POST /api/financement/envelopes/:id/release` | Route HTTP | Socle N0–N2 (Jambe 1 · greffé J2) | `api/src/modules/financement/routes.mjs` | Exposée par le module / serveur |
| `PF-J1N-0360` | `POST /api/financement/envelopes/:id/requests` | Route HTTP | Socle N0–N2 (Jambe 1 · greffé J2) | `api/src/modules/financement/routes.mjs` | Exposée par le module / serveur |
| `PF-J1N-0361` | `POST /api/financement/envelopes/:id/resume` | Route HTTP | Socle N0–N2 (Jambe 1 · greffé J2) | `api/src/modules/financement/routes.mjs` | Exposée par le module / serveur |
| `PF-J1N-0362` | `POST /api/financement/overruns/:id/decide` | Route HTTP | Socle N0–N2 (Jambe 1 · greffé J2) | `api/src/modules/financement/routes.mjs` | Exposée par le module / serveur |
| `PF-J1N-0363` | `POST /api/financement/overruns/bill` | Route HTTP | Socle N0–N2 (Jambe 1 · greffé J2) | `api/src/modules/financement/routes.mjs` | Exposée par le module / serveur |
| `PF-J1N-0364` | `POST /api/financement/requests/:id/decide` | Route HTTP | Socle N0–N2 (Jambe 1 · greffé J2) | `api/src/modules/financement/routes.mjs` | Exposée par le module / serveur |
| `PF-J1N-0365` | `POST /api/financement/returns/:id/trigger` | Route HTTP | Socle N0–N2 (Jambe 1 · greffé J2) | `api/src/modules/financement/routes.mjs` | Exposée par le module / serveur |
| `PF-J1N-0366` | `PUT /api/financement/envelopes/:id` | Route HTTP | Socle N0–N2 (Jambe 1 · greffé J2) | `api/src/modules/financement/routes.mjs` | Exposée par le module / serveur |
| `PF-J1N-0367` | `PUT /api/financement/envelopes/:id/returns` | Route HTTP | Socle N0–N2 (Jambe 1 · greffé J2) | `api/src/modules/financement/routes.mjs` | Exposée par le module / serveur |
| `PF-J1N-0368` | `decrireMoteur` | Service métier (setup) | Socle N0–N2 (Jambe 1 · greffé J2) | `api/src/modules/financement/index.mjs` | () — Le moteur branché, pour l'application Financement qui le présente (organes, leviers, branchements). |
| `PF-J1N-0369` | `etalementActif` | Service métier (setup) | Socle N0–N2 (Jambe 1 · greffé J2) | `api/src/modules/financement/index.mjs` | (etat) — Vrai si l'étalement et le provisionnement multi-cycles d'enveloppe sont activés (Évolution C). |
| `PF-J1N-0370` | `getEnvelope` | Service métier (setup) | Socle N0–N2 (Jambe 1 · greffé J2) | `api/src/modules/financement/index.mjs` | (vue, id) — ---------- Accesseurs de lecture N2 (évite tout accès OM direct aux natures Financement depuis d'autres modules) ---------- |
| `PF-J1N-0371` | `getOverrun` | Service métier (setup) | Socle N0–N2 (Jambe 1 · greffé J2) | `api/src/modules/financement/index.mjs` | (vue, id) |
| `PF-J1N-0372` | `getRequest` | Service métier (setup) | Socle N0–N2 (Jambe 1 · greffé J2) | `api/src/modules/financement/index.mjs` | (vue, id) |
| `PF-J1N-0373` | `listOverruns` | Service métier (setup) | Socle N0–N2 (Jambe 1 · greffé J2) | `api/src/modules/financement/index.mjs` | (vue, predicate) |
| `PF-J1N-0374` | `modeInvestissementActif` | Service métier (setup) | Socle N0–N2 (Jambe 1 · greffé J2) | `api/src/modules/financement/index.mjs` | (etat) — Vrai si la qualification en projet d'investissement est activée (Évolution A). |
| `PF-J1N-0375` | `overrunsOf` | Service métier (setup) | Socle N0–N2 (Jambe 1 · greffé J2) | `api/src/modules/financement/index.mjs` | (vue, envelopeId) |
| `PF-J1N-0376` | `ownedOverrun` | Service métier (setup) | Socle N0–N2 (Jambe 1 · greffé J2) | `api/src/modules/financement/index.mjs` | (vue, id, userId) |
| `PF-J1N-0377` | `ownedRequest` | Service métier (setup) | Socle N0–N2 (Jambe 1 · greffé J2) | `api/src/modules/financement/index.mjs` | (vue, id, userId) |
| `PF-J1N-0378` | `requestsOf` | Service métier (setup) | Socle N0–N2 (Jambe 1 · greffé J2) | `api/src/modules/financement/index.mjs` | (vue, envelopeId) |
| `PF-J1N-0379` | `reservationSurPrevuActive` | Service métier (setup) | Socle N0–N2 (Jambe 1 · greffé J2) | `api/src/modules/financement/index.mjs` | (etat) — Vrai si la réservation prévisionnelle du reliquat d'enveloppe sur le solde prévu est activée (Évolution B). |
| `PF-J1N-0380` | `returnsOf` | Service métier (setup) | Socle N0–N2 (Jambe 1 · greffé J2) | `api/src/modules/financement/index.mjs` | (vue, envelopeId) |

### 3.8 N2 · `budget` (Budget, Postes, Plafonds, Récurrences & Partage) (273)

| Clé Pivot | Nom de l’objet / fonction | Nature | Portée & Réutilisation | Fichier code / SQL | Signature / Rôle |
| :--- | :--- | :--- | :--- | :--- | :--- |
| `PF-J1N-0381` | `budget.chargesDesLignes` | Calcul serveur déclaré | Socle N0–N2 (Jambe 1 · greffé J2) | `api/src/modules/budget/lines.mjs` | Enregistré dans le catalogue produit des calculs |
| `PF-J1N-0382` | `budget.consommationPlafond` | Calcul serveur déclaré | Socle N0–N2 (Jambe 1 · greffé J2) | `api/src/modules/budget/lines.mjs` | Enregistré dans le catalogue produit des calculs |
| `PF-J1N-0383` | `budget.depassement` | Calcul serveur déclaré | Socle N0–N2 (Jambe 1 · greffé J2) | `api/src/modules/budget/lines.mjs` | Enregistré dans le catalogue produit des calculs |
| `PF-J1N-0384` | `budget.depassementPaye` | Calcul serveur déclaré | Socle N0–N2 (Jambe 1 · greffé J2) | `api/src/modules/budget/lines.mjs` | Enregistré dans le catalogue produit des calculs |
| `PF-J1N-0385` | `budget.engage` | Calcul serveur déclaré | Socle N0–N2 (Jambe 1 · greffé J2) | `api/src/modules/budget/lines.mjs` | Enregistré dans le catalogue produit des calculs |
| `PF-J1N-0386` | `budget.marge` | Calcul serveur déclaré | Socle N0–N2 (Jambe 1 · greffé J2) | `api/src/modules/budget/lines.mjs` | Enregistré dans le catalogue produit des calculs |
| `PF-J1N-0387` | `budget.paye` | Calcul serveur déclaré | Socle N0–N2 (Jambe 1 · greffé J2) | `api/src/modules/budget/lines.mjs` | Enregistré dans le catalogue produit des calculs |
| `PF-J1N-0388` | `financement.provisionParPeriode` | Calcul serveur déclaré | Socle N0–N2 (Jambe 1 · greffé J2) | `api/src/modules/budget/funding-commands.mjs` | Enregistré dans le catalogue produit des calculs |
| `PF-J1N-0389` | `budgetConsommationsLectures` | Constante / Contrat exporté | Socle N0–N2 (Jambe 1 · greffé J2) | `api/src/modules/budget/lectures.mjs` | Lectures des dépendances ('financement') consommées par les routes de Budget et son extension 'coreProjectContext'. |
| `PF-J1N-0390` | `budgetLectures` | Constante / Contrat exporté | Socle N0–N2 (Jambe 1 · greffé J2) | `api/src/modules/budget/lectures.mjs` | [ |
| `PF-J1N-0391` | `CADRE` | Constante / Contrat exporté | Socle N0–N2 (Jambe 1 · greffé J2) | `api/src/modules/budget/partage/vocabulaire.mjs` | Le cadre des cycles du budget (sa liaison de cycle). |
| `PF-J1N-0392` | `CAP_LEVEL_PCT` | Constante / Contrat exporté | Socle N0–N2 (Jambe 1 · greffé J2) | `api/src/modules/budget/lines.mjs` | Niveaux de consommation d'un plafond [P] (part du plafond engagée) : valeurs d'origine du réglage 'seuil.jauges' (socle/seuils.mjs), q… |
| `PF-J1N-0393` | `capLevelOf` | Constante / Contrat exporté | Socle N0–N2 (Jambe 1 · greffé J2) | `api/src/modules/budget/lines.mjs` | Niveau d'un plafond : none (sans plafond), low, mid, high, near (100 % compris) ou over (dépassé). |
| `PF-J1N-0394` | `CLOTURE` | Constante / Contrat exporté | Socle N0–N2 (Jambe 1 · greffé J2) | `api/src/modules/budget/partage/vocabulaire.mjs` | traduire({ budgetId: 'budgetId', cycleCle: 'periodKey', cycleDebut: 'p |
| `PF-J1N-0395` | `DIRECTION_LABEL` | Constante / Contrat exporté | Socle N0–N2 (Jambe 1 · greffé J2) | `api/src/modules/budget/views.mjs` | listeSysteme('postes.sens'); |
| `PF-J1N-0396` | `DIRECTIONS` | Constante / Contrat exporté | Socle N0–N2 (Jambe 1 · greffé J2) | `api/src/modules/budget/views.mjs` | codesDe('sens'); |
| `PF-J1N-0397` | `financementBridgeExtensions` | Constante / Contrat exporté | Socle N0–N2 (Jambe 1 · greffé J2) | `api/src/modules/budget/funding-fn-bridge.mjs` | Extensions déclarées par Budget pour relier le noyau ('coreProject') au middleware Financement ('FN_'). |
| `PF-J1N-0398` | `FOYER` | Constante / Contrat exporté | Socle N0–N2 (Jambe 1 · greffé J2) | `api/src/modules/budget/partage/vocabulaire.mjs` | traduire({ nom: 'name', devise: 'currency', cle: 'sharingRule', argent |
| `PF-J1N-0399` | `FUNDING_SOURCES` | Constante / Contrat exporté | Socle N0–N2 (Jambe 1 · greffé J2) | `api/src/modules/budget/funding-rules.mjs` | valeursDeGroupe('M_envelopes', 'fundingSource', 'seule'); |
| `PF-J1N-0400` | `fundingExtensions` | Constante / Contrat exporté | Socle N0–N2 (Jambe 1 · greffé J2) | `api/src/modules/budget/funding-extensions.mjs` | Extensions consommées par Budget lui-même (garde sur projet abandonné, validation d'un règlement). |
| `PF-J1N-0401` | `GROUPES_POSTES` | Constante / Contrat exporté | Socle N0–N2 (Jambe 1 · greffé J2) | `api/src/modules/budget/partage/postes-standard.mjs` | Object.freeze(['revenus', 'logement', 'quotidien', 'enfants', 'sante', |
| `PF-J1N-0402` | `isNearCap` | Constante / Contrat exporté | Socle N0–N2 (Jambe 1 · greffé J2) | `api/src/modules/budget/lines.mjs` | m_estProchePlafond; |
| `PF-J1N-0403` | `LIENS_PARTAGES` | Constante / Contrat exporté | Socle N0–N2 (Jambe 1 · greffé J2) | `api/src/modules/budget/partage/schema.mjs` | Liens vers un participant, ajoutés aux natures communes. |
| `PF-J1N-0404` | `MOUVEMENT` | Constante / Contrat exporté | Socle N0–N2 (Jambe 1 · greffé J2) | `api/src/modules/budget/partage/vocabulaire.mjs` | traduire({ |
| `PF-J1N-0405` | `NEAR_CAP_USED_PCT` | Constante / Contrat exporté | Socle N0–N2 (Jambe 1 · greffé J2) | `api/src/modules/budget/lines.mjs` | Seuil d'approche d'un plafond [P] d'origine : à partir de 90 % engagés (zone orange), « proche du plafond ». |
| `PF-J1N-0406` | `OVERRUN_REASONS` | Constante / Contrat exporté | Socle N0–N2 (Jambe 1 · greffé J2) | `api/src/modules/budget/funding-rules.mjs` | { ventilation: 'Part de budget d’une tâche', reglement: 'Règlement d’u |
| `PF-J1N-0407` | `OVERRUN_STATUS` | Constante / Contrat exporté | Socle N0–N2 (Jambe 1 · greffé J2) | `api/src/modules/budget/funding-rules.mjs` | { |
| `PF-J1N-0408` | `PART` | Constante / Contrat exporté | Socle N0–N2 (Jambe 1 · greffé J2) | `api/src/modules/budget/partage/vocabulaire.mjs` | traduire({ posteId: 'costCenterId', membreId: 'participantId', part: ' |
| `PF-J1N-0409` | `partageNatures` | Constante / Contrat exporté | Socle N0–N2 (Jambe 1 · greffé J2) | `api/src/modules/budget/partage/schema.mjs` | { |
| `PF-J1N-0410` | `partageSchema` | Constante / Contrat exporté | Socle N0–N2 (Jambe 1 · greffé J2) | `api/src/modules/budget/partage/schema.mjs` | { |
| `PF-J1N-0411` | `PARTICIPANT` | Constante / Contrat exporté | Socle N0–N2 (Jambe 1 · greffé J2) | `api/src/modules/budget/partage/vocabulaire.mjs` | traduire({ |
| `PF-J1N-0412` | `PIECE` | Constante / Contrat exporté | Socle N0–N2 (Jambe 1 · greffé J2) | `api/src/modules/budget/partage/vocabulaire.mjs` | traduire({ mouvementId: 'operationId', type: 'type', libelle: 'label', |
| `PF-J1N-0413` | `POSTE` | Constante / Contrat exporté | Socle N0–N2 (Jambe 1 · greffé J2) | `api/src/modules/budget/partage/vocabulaire.mjs` | traduire({ nom: 'label', groupe: 'group', standard: 'standard', regle: |
| `PF-J1N-0414` | `POSTES_STANDARD` | Constante / Contrat exporté | Socle N0–N2 (Jambe 1 · greffé J2) | `api/src/modules/budget/partage/postes-standard.mjs` | Catalogue de départ d’un budget partagé : les postes courants d'une famille, rangés par groupe. Chacun se renomme, s'archive ou reçoit… |
| `PF-J1N-0415` | `projectVariables` | Constante / Contrat exporté | Socle N0–N2 (Jambe 1 · greffé J2) | `api/src/modules/budget/project-analysis.mjs` | [ |
| `PF-J1N-0416` | `REQUEST_STATUS` | Constante / Contrat exporté | Socle N0–N2 (Jambe 1 · greffé J2) | `api/src/modules/budget/funding-rules.mjs` | listeSysteme('demandes.statut'); |
| `PF-J1N-0417` | `RETURN_CADENCES` | Constante / Contrat exporté | Socle N0–N2 (Jambe 1 · greffé J2) | `api/src/modules/budget/funding-rules.mjs` | codesDe('cadenceRetour'); |
| `PF-J1N-0418` | `SERIE` | Constante / Contrat exporté | Socle N0–N2 (Jambe 1 · greffé J2) | `api/src/modules/budget/partage/vocabulaire.mjs` | Une échéance arrêtée porte le jour de son arrêt. |
| `PF-J1N-0419` | `STD` | Constante / Contrat exporté | Socle N0–N2 (Jambe 1 · greffé J2) | `api/src/modules/budget/lines.mjs` | 'std:'; |
| `PF-J1N-0420` | `TASK_COST_MODES` | Constante / Contrat exporté | Socle N0–N2 (Jambe 1 · greffé J2) | `api/src/modules/budget/funding-rules.mjs` | codesDe('modeCoutTache'); |
| `PF-J1N-0421` | `abandonedRefusal` | Fonction exportée | Socle N0–N2 (Jambe 1 · greffé J2) | `api/src/modules/budget/funding-rules.mjs` | (b) |
| `PF-J1N-0422` | `abandonPlan` | Fonction exportée | Socle N0–N2 (Jambe 1 · greffé J2) | `api/src/modules/budget/funding.mjs` | (state, b, now = today() — Ce qu'abandonner un projet changerait, sans rien écrire : lu par l'aperçu de la fiche et par la commande, qui ap… |
| `PF-J1N-0423` | `budgetLines` | Fonction exportée | Socle N0–N2 (Jambe 1 · greffé J2) | `api/src/modules/budget/lines.mjs` | (state, budgetIds, { from, to, by = 'planned', echeances = null }) — Lignes financières de Budgets sur une fenêtre [from, to] (bornes inclu… |
| `PF-J1N-0424` | `capReport` | Fonction exportée | Socle N0–N2 (Jambe 1 · greffé J2) | `api/src/modules/budget/lines.mjs` | ({ centers, caps = {}, categories = [], realized, planned, withLines = false, levels = CAP_LEVEL_PCT }) |
| `PF-J1N-0425` | `createAccesPartage` | Fonction exportée | Socle N0–N2 (Jambe 1 · greffé J2) | `api/src/modules/budget/partage/acces.mjs` | (socle) |
| `PF-J1N-0426` | `createBudgetGuards` | Fonction exportée | Socle N0–N2 (Jambe 1 · greffé J2) | `api/src/modules/budget/guards.mjs` | (socle, funding) |
| `PF-J1N-0427` | `createBudgetViews` | Fonction exportée | Socle N0–N2 (Jambe 1 · greffé J2) | `api/src/modules/budget/views.mjs` | (socle) |
| `PF-J1N-0428` | `createCloture` | Fonction exportée | Socle N0–N2 (Jambe 1 · greffé J2) | `api/src/modules/budget/partage/cloture.mjs` | (socle, acces, { nom, droits, garderTrace, verser, cycles: cadres }) |
| `PF-J1N-0429` | `createFunding` | Fonction exportée | Socle N0–N2 (Jambe 1 · greffé J2) | `api/src/modules/budget/funding-commands.mjs` | (socle, { lifeBudgetOf }) — Commandes du financement des projets. Elles délèguent les objets financiers à 'financement' ('FN_*') et rendent… |
| `PF-J1N-0430` | `createMouvements` | Fonction exportée | Socle N0–N2 (Jambe 1 · greffé J2) | `api/src/modules/budget/partage/mouvements.mjs` | (socle, acces, { nom, droits, projets, gestes, portees: { portee, auteurDe } }) |
| `PF-J1N-0431` | `createParticipants` | Fonction exportée | Socle N0–N2 (Jambe 1 · greffé J2) | `api/src/modules/budget/partage/participants.mjs` | (socle, acces, { nom, droits, cycles, gestes, portees: { porteeCatalogue } }) |
| `PF-J1N-0432` | `createProjectCommands` | Fonction exportée | Socle N0–N2 (Jambe 1 · greffé J2) | `api/src/modules/budget/funding-project.mjs` | (socle, { lifeBudgetOf, standardOf, taskOf, approval, grantRequest, newOverrun, noPendingOverrun }) |
| `PF-J1N-0433` | `createStructure` | Fonction exportée | Socle N0–N2 (Jambe 1 · greffé J2) | `api/src/modules/budget/partage/structure.mjs` | (socle, acces, { nom, droits, gestes, portees: { porteeStructure } }) |
| `PF-J1N-0434` | `cycleCommands` | Fonction exportée | Socle N0–N2 (Jambe 1 · greffé J2) | `api/src/modules/budget/cycles.mjs` | (socle) |
| `PF-J1N-0435` | `ensureEnvelopeOfBudget` | Fonction exportée | Socle N0–N2 (Jambe 1 · greffé J2) | `api/src/modules/budget/funding-fn-bridge.mjs` | (tx, socle, budget, init = {}) — Retrouve (ou crée si un test historique a contourné 'buildProject') l'enveloppe 'FN_envelopes' d'un budget… |
| `PF-J1N-0436` | `envelopeIdOfBudget` | Fonction exportée | Socle N0–N2 (Jambe 1 · greffé J2) | `api/src/modules/budget/funding-fn-bridge.mjs` | (state, om, budget) — Identifiant d'enveloppe 'FN_envelopes' rattaché au projet noyau d'un budget standard, ou 'null'. |
| `PF-J1N-0437` | `etatDe` | Fonction exportée | Socle N0–N2 (Jambe 1 · greffé J2) | `api/src/modules/budget/gestes.mjs` | (o) — État d'un mouvement pour les gestes. Écarté et annulé sont deux annulations : la première se rétablit. Une occurrence est toujours éc… |
| `PF-J1N-0438` | `fundingChecks` | Fonction exportée | Socle N0–N2 (Jambe 1 · greffé J2) | `api/src/modules/budget/project-analysis.mjs` | (state, periodOf = () |
| `PF-J1N-0439` | `fundingFigures` | Fonction exportée | Socle N0–N2 (Jambe 1 · greffé J2) | `api/src/modules/budget/funding-rules.mjs` | (state, b) — Chiffres de financement d'un projet standard (centimes) : attribué, dépassements, parts, engagé, réglé validé, reste. Calculés… |
| `PF-J1N-0440` | `gestesDuBudget` | Fonction exportée | Socle N0–N2 (Jambe 1 · greffé J2) | `api/src/modules/budget/gestes.mjs` | (om, plafonds) — 'plafonds' : écriture du plafond d'un poste (plafonds.mjs). |
| `PF-J1N-0441` | `idCycleOf` | Fonction exportée | Socle N0–N2 (Jambe 1 · greffé J2) | `api/src/modules/budget/cycles.mjs` | (state, cycle, period) — Identifiant d'une période du cycle : celui enregistré, sinon celui qu'elle recevra à son ouverture. |
| `PF-J1N-0442` | `linkBudgetEnvelope` | Fonction exportée | Socle N0–N2 (Jambe 1 · greffé J2) | `api/src/modules/budget/funding-fn-bridge.mjs` | (tx, socle, budget, { hourlyRateCents, taskCostMode, essential } = {}) — Relie l'enveloppe 'FN_envelopes' d'un projet à son budget standard… |
| `PF-J1N-0443` | `lireParticipant` | Fonction exportée | Socle N0–N2 (Jambe 1 · greffé J2) | `api/src/modules/budget/partage/participants.mjs` | (input) — Champs d'un participant lus dans une saisie ; seuls ceux qui sont donnés comptent. |
| `PF-J1N-0444` | `operationCommands` | Fonction exportée | Socle N0–N2 (Jambe 1 · greffé J2) | `api/src/modules/budget/operations.mjs` | (socle, kit) — Commandes du middleware Budget ; 'kit' : sa portée, ses vues, ses gestes et leurs règles (assemblés dans index.mjs). |
| `PF-J1N-0445` | `overrunsOf` | Fonction exportée | Socle N0–N2 (Jambe 1 · greffé J2) | `api/src/modules/budget/funding-rules.mjs` | (state, budgetId) — Dépassements 'FN_envelope_overruns' de l'enveloppe rattachée à un budget standard. |
| `PF-J1N-0446` | `overrunView` | Fonction exportée | Socle N0–N2 (Jambe 1 · greffé J2) | `api/src/modules/budget/funding-rules.mjs` | (state, x) |
| `PF-J1N-0447` | `pendingFor` | Fonction exportée | Socle N0–N2 (Jambe 1 · greffé J2) | `api/src/modules/budget/funding.mjs` | (state, fig, taskId, neededCents) — Demande de dépassement en attente du projet, et si l'autoriser couvre la part nécessaire à la tâche. |
| `PF-J1N-0448` | `pendingOf` | Fonction exportée | Socle N0–N2 (Jambe 1 · greffé J2) | `api/src/modules/budget/funding.mjs` | (state, fig) |
| `PF-J1N-0449` | `periodSum` | Fonction exportée | Socle N0–N2 (Jambe 1 · greffé J2) | `api/src/modules/budget/lines.mjs` | (ctx, socle, { direction, realized, remaining = false, advance = false }) — Somme du Budget du contexte sur la période : réalisé par date r… |
| `PF-J1N-0450` | `plafondCommands` | Fonction exportée | Socle N0–N2 (Jambe 1 · greffé J2) | `api/src/modules/budget/plafonds.mjs` | (om) — Écritures d'un plafond dans une commande ; chacune rend vrai si la ligne a changé. |
| `PF-J1N-0451` | `porteePartagee` | Fonction exportée | Socle N0–N2 (Jambe 1 · greffé J2) | `api/src/modules/budget/partage/portee.mjs` | (socle, acces, { droits, projets }) |
| `PF-J1N-0452` | `porteePersonnelle` | Fonction exportée | Socle N0–N2 (Jambe 1 · greffé J2) | `api/src/modules/budget/personnel.mjs` | (socle, kit) |
| `PF-J1N-0453` | `projectChecks` | Fonction exportée | Socle N0–N2 (Jambe 1 · greffé J2) | `api/src/modules/budget/project-analysis.mjs` | (…) |
| `PF-J1N-0454` | `reagirStatutTache` | Fonction exportée | Socle N0–N2 (Jambe 1 · greffé J2) | `api/src/modules/budget/funding-extensions.mjs` | (tx, task, avant, socle) — Hook M_EXT_H_ : une tâche terminée déclenche son retour au budget de vie ('M_envelope_returns'), une seule fois. |
| `PF-J1N-0455` | `realizedDateOf` | Fonction exportée | Socle N0–N2 (Jambe 1 · greffé J2) | `api/src/modules/budget/guards.mjs` | (value) — Une réalisation ne peut pas être datée dans le futur (C03) : refus explicite, aucun changement de statut. |
| `PF-J1N-0456` | `recurrenceCommands` | Fonction exportée | Socle N0–N2 (Jambe 1 · greffé J2) | `api/src/modules/budget/recurrence-commands.mjs` | (socle, kit) — Commandes du middleware Budget ; 'kit' : sa portée, ses vues, ses gestes et leurs règles (assemblés dans index.mjs). |
| `PF-J1N-0457` | `reglementDe` | Fonction exportée | Socle N0–N2 (Jambe 1 · greffé J2) | `api/src/modules/budget/funding-rules.mjs` | (state, operationId) — Un règlement validé sur l'enveloppe d'un projet, relu par la base juste après son écriture (lecture 'fnReglements', … |
| `PF-J1N-0458` | `requestsOf` | Fonction exportée | Socle N0–N2 (Jambe 1 · greffé J2) | `api/src/modules/budget/funding-rules.mjs` | (state, budgetId) — Demandes de part 'FN_envelope_requests' ('requesterType = 'task'') de l'enveloppe d'un budget standard. |
| `PF-J1N-0459` | `requestView` | Fonction exportée | Socle N0–N2 (Jambe 1 · greffé J2) | `api/src/modules/budget/funding-rules.mjs` | (state, x) |
| `PF-J1N-0460` | `returnsOf` | Fonction exportée | Socle N0–N2 (Jambe 1 · greffé J2) | `api/src/modules/budget/funding-rules.mjs` | (state, b) — Carte '{ [taskId]: retour }' lue relationnellement depuis 'FN_envelope_returns' (actifs uniquement, zéro JSONB). |
| `PF-J1N-0461` | `sharesOf` | Fonction exportée | Socle N0–N2 (Jambe 1 · greffé J2) | `api/src/modules/budget/funding-rules.mjs` | (state, b) — Carte '{ [taskId]: allocatedShareCents }' lue relationnellement depuis 'MP_tasks' (zéro JSONB). |
| `PF-J1N-0462` | `sommesDe` | Fonction exportée | Socle N0–N2 (Jambe 1 · greffé J2) | `api/src/modules/budget/lectures.mjs` | (state, budgetId, period) — Sommes d'un budget sur une période de cycle (sans période : jusqu'au jour des lots), calculées par la base (lec… |
| `PF-J1N-0463` | `structureCommands` | Fonction exportée | Socle N0–N2 (Jambe 1 · greffé J2) | `api/src/modules/budget/structure.mjs` | (socle, kit) — Commandes du middleware Budget ; 'kit' : sa portée, ses vues et ses gardes (assemblés dans index.mjs). |
| `PF-J1N-0464` | `syncTasksGauges` | Fonction exportée | Socle N0–N2 (Jambe 1 · greffé J2) | `api/src/modules/budget/funding-fn-bridge.mjs` | (tx, socle, budgetId, taskIds) — Synchronise 'effectiveSpentCents' et 'budgetGaugeCents' (non bornée) sur une ou plusieurs tâches d'un proj… |
| `PF-J1N-0465` | `syncTaskShareAndGauge` | Fonction exportée | Socle N0–N2 (Jambe 1 · greffé J2) | `api/src/modules/budget/funding-fn-bridge.mjs` | (tx, socle, budget, taskId, shareCents) — Synchronise les 3 colonnes financières de 'MP_tasks' ('allocatedShareCents', 'effectiveSpentCents… |
| `PF-J1N-0466` | `taskFunding` | Fonction exportée | Socle N0–N2 (Jambe 1 · greffé J2) | `api/src/modules/budget/funding.mjs` | (state, fig, taskId) — Chiffres de financement d'une tâche dans son projet, calculés par PostgreSQL via le moteur générique FN_ ('PROC_FN_v… |
| `PF-J1N-0467` | `triggerReturn` | Fonction exportée | Socle N0–N2 (Jambe 1 · greffé J2) | `api/src/modules/budget/funding-extensions.mjs` | (tx, socle, b, task, fnRet) — Crée le revenu de retour d'une tâche dans le budget de vie (ponctuel ou récurrent), dans la transaction. |
| `PF-J1N-0468` | `verifierDeplacementTache` | Fonction exportée | Socle N0–N2 (Jambe 1 · greffé J2) | `api/src/modules/budget/funding-extensions.mjs` | (tx, donnees, courant) — Garde M_EXT_G_ : une tâche qui porte des données du budget de son projet ne change pas de projet tant qu'elles exi… |
| `PF-J1N-0469` | `abandonPreview` | Fonction fléchée exportée | Socle N0–N2 (Jambe 1 · greffé J2) | `api/src/modules/budget/funding.mjs` | Aperçu d'un abandon, tel que la fiche le présente avant confirmation. |
| `PF-J1N-0470` | `allocationDateOf` | Fonction fléchée exportée | Socle N0–N2 (Jambe 1 · greffé J2) | `api/src/modules/budget/funding-rules.mjs` | Date d'attribution de l'enveloppe d'un budget standard, ou null. |
| `PF-J1N-0471` | `arreterSerie` | Fonction fléchée exportée | Socle N0–N2 (Jambe 1 · greffé J2) | `api/src/modules/budget/gestes.mjs` | Arrêt d'une échéance régulière : après 'fin', elle n'attend plus rien et garde ce qui a eu lieu. Sans date de fin, ou quand elle s'arr… |
| `PF-J1N-0472` | `budgetOfEnvelope` | Fonction fléchée exportée | Socle N0–N2 (Jambe 1 · greffé J2) | `api/src/modules/budget/funding-rules.mjs` | Budget standard rattaché à une enveloppe 'FN_envelopes' ('targetType = 'coreProject''), ou null. |
| `PF-J1N-0473` | `capRowsByRef` | Fonction fléchée exportée | Socle N0–N2 (Jambe 1 · greffé J2) | `api/src/modules/budget/plafonds.mjs` | Lignes de plafond d'un budget par référence de poste, quel que soit leur état. |
| `PF-J1N-0474` | `capsMapOf` | Fonction fléchée exportée | Socle N0–N2 (Jambe 1 · greffé J2) | `api/src/modules/budget/plafonds.mjs` | Carte '{ [costCenterRef]: capCents }' des plafonds actifs d'un budget. |
| `PF-J1N-0475` | `cleSommes` | Fonction fléchée exportée | Socle N0–N2 (Jambe 1 · greffé J2) | `api/src/modules/budget/lectures.mjs` | Clé d'une ligne de 'sommesPeriodes' : le budget et la période (sans période : jusqu'au jour de la lecture). |
| `PF-J1N-0476` | `closuresOf` | Fonction fléchée exportée | Socle N0–N2 (Jambe 1 · greffé J2) | `api/src/modules/budget/cycles.mjs` | Clôtures d'une liaison de cycle, de la plus ancienne à la plus récente. |
| `PF-J1N-0477` | `costCenterIdOf` | Fonction fléchée exportée | Socle N0–N2 (Jambe 1 · greffé J2) | `api/src/modules/budget/lines.mjs` | Accesseurs canoniques des champs transverses de 'MQ_operations' / 'MB_recurrences' / 'MB_budget_caps' (Lot B.4). |
| `PF-J1N-0478` | `costCenterRefOf` | Fonction fléchée exportée | Socle N0–N2 (Jambe 1 · greffé J2) | `api/src/modules/budget/lines.mjs` | (entry) => |
| `PF-J1N-0479` | `countsInCycle` | Fonction fléchée exportée | Socle N0–N2 (Jambe 1 · greffé J2) | `api/src/modules/budget/funding-rules.mjs` | (b, state = null) => inRegime(b, state) && fundingSourceOf(b, state) = |
| `PF-J1N-0480` | `cycleLinkOf` | Fonction fléchée exportée | Socle N0–N2 (Jambe 1 · greffé J2) | `api/src/modules/budget/cycles.mjs` | Liaison de cycle d'un budget, ou 'null'. |
| `PF-J1N-0481` | `cyclePeriodsOf` | Fonction fléchée exportée | Socle N0–N2 (Jambe 1 · greffé J2) | `api/src/modules/budget/cycles.mjs` | Cycles ouverts et enregistrés (table M_cycles) d'une liaison de cycle, par clé de période (AAAA-MM). |
| `PF-J1N-0482` | `drawsOnPatrimoine` | Fonction fléchée exportée | Socle N0–N2 (Jambe 1 · greffé J2) | `api/src/modules/budget/funding-rules.mjs` | (b, state = null) => inRegime(b, state) && fundingSourceOf(b, state) = |
| `PF-J1N-0483` | `effectiveOperationFundingSourceOf` | Fonction fléchée exportée | Socle N0–N2 (Jambe 1 · greffé J2) | `api/src/modules/budget/lines.mjs` | (op, fallback = null) => |
| `PF-J1N-0484` | `envelopeIdOf` | Fonction fléchée exportée | Socle N0–N2 (Jambe 1 · greffé J2) | `api/src/modules/budget/funding-rules.mjs` | Identifiant de l'enveloppe 'FN_envelopes' rattachée au projet noyau d'un budget standard, ou null. |
| `PF-J1N-0485` | `envelopeOf` | Fonction fléchée exportée | Socle N0–N2 (Jambe 1 · greffé J2) | `api/src/modules/budget/funding-rules.mjs` | Enveloppe 'FN_envelopes' rattachée au projet noyau d'un budget standard, ou null. |
| `PF-J1N-0486` | `essentialOf` | Fonction fléchée exportée | Socle N0–N2 (Jambe 1 · greffé J2) | `api/src/modules/budget/funding-rules.mjs` | Projet marqué essentiel ('FN_envelope_rules.essential'). |
| `PF-J1N-0487` | `essentielDe` | Fonction fléchée exportée | Socle N0–N2 (Jambe 1 · greffé J2) | `api/src/modules/budget/funding-rules.mjs` | Choix « projet essentiel » (classement des dépenses du budget) : un booléen, non essentiel par défaut. |
| `PF-J1N-0488` | `fenetreEcheances` | Fonction fléchée exportée | Socle N0–N2 (Jambe 1 · greffé J2) | `api/src/modules/budget/lectures.mjs` | Fenêtre des échéances préparées par la base autour du jour de lecture (FUNC_MB_fenetre_debut / _fin en SQL). |
| `PF-J1N-0489` | `fermer` | Fonction fléchée exportée | Socle N0–N2 (Jambe 1 · greffé J2) | `api/src/modules/budget/gestes.mjs` | Moment où un point du cycle a été traité. |
| `PF-J1N-0490` | `fmt` | Fonction fléchée exportée | Socle N0–N2 (Jambe 1 · greffé J2) | `api/src/modules/budget/funding-rules.mjs` | Centimes → « 1 234,50 € » et AAAA-MM-JJ → date, selon les formats réglés pour tout le site. |
| `PF-J1N-0491` | `frDate` | Fonction fléchée exportée | Socle N0–N2 (Jambe 1 · greffé J2) | `api/src/modules/budget/funding-rules.mjs` | (d) => date(d); |
| `PF-J1N-0492` | `fundingSourceOf` | Fonction fléchée exportée | Socle N0–N2 (Jambe 1 · greffé J2) | `api/src/modules/budget/funding-rules.mjs` | Source de financement d'un projet de la vie [P] (docs/COMPTABILITE-PROJET-DE-VIE.md) : - « cycle » (par défaut) : ses dépenses validée… |
| `PF-J1N-0493` | `inRegime` | Fonction fléchée exportée | Socle N0–N2 (Jambe 1 · greffé J2) | `api/src/modules/budget/funding-rules.mjs` | Projet standard financé par le budget de vie : son enveloppe a reçu un montant et une date d'attribution. |
| `PF-J1N-0494` | `isAbandoned` | Fonction fléchée exportée | Socle N0–N2 (Jambe 1 · greffé J2) | `api/src/modules/budget/funding-rules.mjs` | Projet abandonné : son enveloppe est ramenée à ce qu'il a réglé, il ne reçoit plus d'écriture tant qu'il n'est pas repris. |
| `PF-J1N-0495` | `isValidatedCharge` | Fonction fléchée exportée | Socle N0–N2 (Jambe 1 · greffé J2) | `api/src/modules/budget/funding-rules.mjs` | Charge d'un projet validée comme réglée pour ses besoins, depuis l'attribution : comptée dans le budget de vie. |
| `PF-J1N-0496` | `isValidatedMove` | Fonction fléchée exportée | Socle N0–N2 (Jambe 1 · greffé J2) | `api/src/modules/budget/funding-rules.mjs` | Un gain peut être validé avant l'enveloppe. Le marqueur est posé à l'écriture, sans reprendre l'historique. |
| `PF-J1N-0497` | `isValidatedRefund` | Fonction fléchée exportée | Socle N0–N2 (Jambe 1 · greffé J2) | `api/src/modules/budget/funding-rules.mjs` | Remboursement d'un projet financé [P] : entrée reçue sur le budget du projet depuis l'attribution (prestation annulée, avoir…). Il se … |
| `PF-J1N-0498` | `lineOfOccurrence` | Fonction fléchée exportée | Socle N0–N2 (Jambe 1 · greffé J2) | `api/src/modules/budget/lines.mjs` | (r, date) => ({ |
| `PF-J1N-0499` | `lineOfOperation` | Fonction fléchée exportée | Socle N0–N2 (Jambe 1 · greffé J2) | `api/src/modules/budget/lines.mjs` | (o) => ({ |
| `PF-J1N-0500` | `linkedProjectBudgets` | Fonction fléchée exportée | Socle N0–N2 (Jambe 1 · greffé J2) | `api/src/modules/budget/funding-rules.mjs` | Budgets standards rattachés à un budget de vie. |
| `PF-J1N-0501` | `mettreDeCote` | Fonction fléchée exportée | Socle N0–N2 (Jambe 1 · greffé J2) | `api/src/modules/budget/gestes.mjs` | Colonnes d'un mouvement qui sort des sommes : son état d'avant et la raison restent lisibles. |
| `PF-J1N-0502` | `mouvementAttendu` | Fonction fléchée exportée | Socle N0–N2 (Jambe 1 · greffé J2) | `api/src/modules/budget/gestes.mjs` | Le mouvement qu'une échéance régulière attend à une date, tant que rien n'est encore écrit pour elle. |
| `PF-J1N-0503` | `nthOccurrence` | Fonction fléchée exportée | Socle N0–N2 (Jambe 1 · greffé J2) | `api/src/modules/budget/recurrence.mjs` | n-ième occurrence (n >= 0). |
| `PF-J1N-0504` | `occurrenceDates` | Fonction fléchée exportée | Socle N0–N2 (Jambe 1 · greffé J2) | `api/src/modules/budget/recurrence.mjs` | Dates des occurrences comprises dans '[from, to]' (bornes incluses), en respectant 'endDate'. |
| `PF-J1N-0505` | `occurrencesReglees` | Fonction fléchée exportée | Socle N0–N2 (Jambe 1 · greffé J2) | `api/src/modules/budget/lectures.mjs` | Occurrences déjà devenues un mouvement (quel que soit son statut), par clé '<récurrence>@<date>'. |
| `PF-J1N-0506` | `openRequest` | Fonction fléchée exportée | Socle N0–N2 (Jambe 1 · greffé J2) | `api/src/modules/budget/funding-rules.mjs` | (x) => isOpenRequest(x); |
| `PF-J1N-0507` | `operationAccountingDateOf` | Fonction fléchée exportée | Socle N0–N2 (Jambe 1 · greffé J2) | `api/src/modules/budget/lines.mjs` | (op) => op?.accountingDate ?? op?.realizedDate ?? null; |
| `PF-J1N-0508` | `operationEffectiveDateOf` | Fonction fléchée exportée | Socle N0–N2 (Jambe 1 · greffé J2) | `api/src/modules/budget/lines.mjs` | (op) => |
| `PF-J1N-0509` | `operationFundingSourceOf` | Fonction fléchée exportée | Socle N0–N2 (Jambe 1 · greffé J2) | `api/src/modules/budget/lines.mjs` | (op) => op?.fundingSource ?? null; |
| `PF-J1N-0510` | `operationPlannedFundingSourceOf` | Fonction fléchée exportée | Socle N0–N2 (Jambe 1 · greffé J2) | `api/src/modules/budget/lines.mjs` | (op) => op?.plannedFundingSource ?? null; |
| `PF-J1N-0511` | `operationRealizedDateOf` | Fonction fléchée exportée | Socle N0–N2 (Jambe 1 · greffé J2) | `api/src/modules/budget/lines.mjs` | (op) => op?.realizedDate ?? null; |
| `PF-J1N-0512` | `ouvrirBudgetPartage` | Fonction fléchée exportée | Socle N0–N2 (Jambe 1 · greffé J2) | `api/src/modules/budget/partage/index.mjs` | 'communs' : ce que le module fait de la même façon pour tous ses budgets. |
| `PF-J1N-0513` | `periodPaidCents` | Fonction fléchée exportée | Socle N0–N2 (Jambe 1 · greffé J2) | `api/src/modules/budget/project-analysis.mjs` | Réglé d'un projet sur une période (remboursements déduits), calculé par la base. |
| `PF-J1N-0514` | `projectAccountingDate` | Fonction fléchée exportée | Socle N0–N2 (Jambe 1 · greffé J2) | `api/src/modules/budget/funding-rules.mjs` | (o) => operationAccountingDateOf(o); |
| `PF-J1N-0515` | `projectFundingSource` | Fonction fléchée exportée | Socle N0–N2 (Jambe 1 · greffé J2) | `api/src/modules/budget/funding-rules.mjs` | Source et date d'imputation figées sur le flux ; repli sur l'enveloppe du projet. |
| `PF-J1N-0516` | `projectMoveCents` | Fonction fléchée exportée | Socle N0–N2 (Jambe 1 · greffé J2) | `api/src/modules/budget/funding-rules.mjs` | Dépenses moins entrées pour les agrégats de coût des projets. |
| `PF-J1N-0517` | `sensDe` | Fonction fléchée exportée | Socle N0–N2 (Jambe 1 · greffé J2) | `api/src/modules/budget/partage/vocabulaire.mjs` | (direction) => (direction === ETATS.sens.income ? ETATS.partageSens.re |
| `PF-J1N-0518` | `sourceOf` | Fonction fléchée exportée | Socle N0–N2 (Jambe 1 · greffé J2) | `api/src/modules/budget/lines.mjs` | (l, realized) => ({ |
| `PF-J1N-0519` | `standardCostCenterOf` | Fonction fléchée exportée | Socle N0–N2 (Jambe 1 · greffé J2) | `api/src/modules/budget/lines.mjs` | (entry) => entry?.standardCostCenter ?? null; |
| `PF-J1N-0520` | `standardOfProject` | Fonction fléchée exportée | Socle N0–N2 (Jambe 1 · greffé J2) | `api/src/modules/budget/funding-rules.mjs` | Budget standard rattaché à un projet du noyau, ou null. |
| `PF-J1N-0521` | `sum` | Fonction fléchée exportée | Socle N0–N2 (Jambe 1 · greffé J2) | `api/src/modules/budget/funding-rules.mjs` | (list, f = (x) => x) => list.reduce((s, x) => s + (f(x) ?? 0), 0); |
| `PF-J1N-0522` | `taskCostOf` | Fonction fléchée exportée | Socle N0–N2 (Jambe 1 · greffé J2) | `api/src/modules/budget/funding-rules.mjs` | Réglage du projet pour le budget restant de ses tâches : mode et taux horaire (en centimes par heure, ou null). |
| `PF-J1N-0523` | `taskFundingRequiredOf` | Fonction fléchée exportée | Socle N0–N2 (Jambe 1 · greffé J2) | `api/src/modules/budget/funding-rules.mjs` | Projet en mode financement par tâche ('FN_envelope_rules.taskFundingRequired'). |
| `PF-J1N-0524` | `toEuros` | Fonction fléchée exportée | Socle N0–N2 (Jambe 1 · greffé J2) | `api/src/modules/budget/views.mjs` | (cents) => (cents === null ¦¦ cents === undefined ? null : cents / 100 |
| `PF-J1N-0525` | `cycleMoves` | Fonction interne | Socle N0–N2 (Jambe 1 · greffé J2) | `api/src/modules/budget/project-analysis.mjs` | (ctx, direction) — Flux de tâches imputés au cycle, revenus et dépenses lus séparément comme dans le budget de vie. |
| `PF-J1N-0526` | `cycleRemaining` | Fonction interne | Socle N0–N2 (Jambe 1 · greffé J2) | `api/src/modules/budget/project-analysis.mjs` | (ctx, direction) — Achats ou entrées de projet saisis, financés par le cycle et pas encore réglés, à leur date prévue dans la période. Les … |
| `PF-J1N-0527` | `decalerAnnees` | Fonction interne | Socle N0–N2 (Jambe 1 · greffé J2) | `api/src/modules/budget/lectures.mjs` | (jour, annees) — Jour décalé d'un nombre d'années, ramené au dernier jour du mois s'il n'existe pas (comme 'date ± interval' en SQL). |
| `PF-J1N-0528` | `diffEtalement` | Fonction interne | Socle N0–N2 (Jambe 1 · greffé J2) | `api/src/modules/budget/funding-commands.mjs` | (courant, patch) — Retourne uniquement les champs d'étalement qui diffèrent de l'enveloppe courante. |
| `PF-J1N-0529` | `lireEtalement` | Fonction interne | Socle N0–N2 (Jambe 1 · greffé J2) | `api/src/modules/budget/funding-commands.mjs` | (spreadInput, cents, courant, cleDefaut) — Plan d'étalement multi-cycles d'une enveloppe (fonction pure sur les paramètres saisis). |
| `PF-J1N-0530` | `patrimoineMoves` | Fonction interne | Socle N0–N2 (Jambe 1 · greffé J2) | `api/src/modules/budget/project-analysis.mjs` | (ctx, from, to, champ) — Mouvements validés des projets financés par le patrimoine, dans une fenêtre de dates réelles. La somme vient de la… |
| `PF-J1N-0531` | `verifierDates` | Fonction interne | Socle N0–N2 (Jambe 1 · greffé J2) | `api/src/modules/budget/gestes.mjs` | (portee, serie) — Une échéance régulière ne finit pas avant d'avoir commencé. |
| `PF-J1N-0532` | `FUNC_MB_budgets_cycle` | Fonction SQL | Socle N0–N2 (SQL `public` · dupliqué J2) | `base-de-donnees/objets/11-budget.sql` | (profil text, vie text, inclure_vie boolean DEFAULT true, en_regime_seulement boolean DEFAULT false) |
| `PF-J1N-0533` | `FUNC_MB_charges_indispensables` | Fonction SQL | Socle N0–N2 (SQL `public` · dupliqué J2) | `base-de-donnees/objets/11-budget.sql` | () |
| `PF-J1N-0534` | `FUNC_MB_impact` | Fonction SQL | Socle N0–N2 (SQL `public` · dupliqué J2) | `base-de-donnees/objets/17-perspectives.sql` | (profil text, jour date) |
| `PF-J1N-0535` | `FUNC_MB_impact_consolidation` | Fonction SQL | Socle N0–N2 (SQL `public` · dupliqué J2) | `base-de-donnees/objets/17-perspectives.sql` | (profil text, jour date) |
| `PF-J1N-0536` | `FUNC_MB_libelles_standards` | Fonction SQL | Socle N0–N2 (SQL `public` · dupliqué J2) | `base-de-donnees/objets/11-budget.sql` | () |
| `PF-J1N-0537` | `FUNC_MB_lignes_prevues_cadre` | Fonction SQL | Socle N0–N2 (SQL `public` · dupliqué J2) | `base-de-donnees/objets/11-budget.sql` | (profil text, vie text, lien text, debut date, fin date, jour date, portee text DEFAULT 'vie') |
| `PF-J1N-0538` | `FUNC_MB_lignes_reglees` | Fonction SQL | Socle N0–N2 (SQL `public` · dupliqué J2) | `base-de-donnees/objets/11-budget.sql` | (profil text, vie text, debut date, fin date) |
| `PF-J1N-0539` | `FUNC_MB_nature_charge` | Fonction SQL | Socle N0–N2 (SQL `public` · dupliqué J2) | `base-de-donnees/objets/11-budget.sql` | (sens text, ref text, est_projet boolean, marquer_projet boolean, indispensables jsonb) |
| `PF-J1N-0540` | `FUNC_MB_partage_annees` | Fonction SQL | Socle N0–N2 (SQL `public` · dupliqué J2) | `base-de-donnees/objets/19-budget-partage.sql` | (profil text, jour date) |
| `PF-J1N-0541` | `FUNC_MB_partage_cadre` | Fonction SQL | Socle N0–N2 (SQL `public` · dupliqué J2) | `base-de-donnees/objets/19-budget-partage.sql` | (profil text, jour date) |
| `PF-J1N-0542` | `FUNC_MB_partage_echeances` | Fonction SQL | Socle N0–N2 (SQL `public` · dupliqué J2) | `base-de-donnees/objets/19-budget-partage.sql` | (profil text, jour date) |
| `PF-J1N-0543` | `FUNC_MB_partage_equilibre` | Fonction SQL | Socle N0–N2 (SQL `public` · dupliqué J2) | `base-de-donnees/objets/19-budget-partage.sql` | (profil text, jour date) |
| `PF-J1N-0544` | `FUNC_MB_partage_flux` | Fonction SQL | Socle N0–N2 (SQL `public` · dupliqué J2) | `base-de-donnees/objets/19-budget-partage.sql` | (profil text, jour date) |
| `PF-J1N-0545` | `FUNC_MB_partage_parts_dues` | Fonction SQL | Socle N0–N2 (SQL `public` · dupliqué J2) | `base-de-donnees/objets/19-budget-partage.sql` | (profil text, jour date) |
| `PF-J1N-0546` | `FUNC_MB_partage_quotas` | Fonction SQL | Socle N0–N2 (SQL `public` · dupliqué J2) | `base-de-donnees/objets/19-budget-partage.sql` | (profil text) |
| `PF-J1N-0547` | `FUNC_MB_partage_sens` | Fonction SQL | Socle N0–N2 (SQL `public` · dupliqué J2) | `base-de-donnees/objets/19-budget-partage.sql` | (direction text) |
| `PF-J1N-0548` | `FUNC_MB_poste_standard` | Fonction SQL | Socle N0–N2 (SQL `public` · dupliqué J2) | `base-de-donnees/objets/11-budget.sql` | (cle text, libelles jsonb) |
| `PF-J1N-0549` | `FUNC_MB_postes_profil` | Fonction SQL | Socle N0–N2 (SQL `public` · dupliqué J2) | `base-de-donnees/objets/11-budget.sql` | (profil text, sens text DEFAULT NULL) |
| `PF-J1N-0550` | `FUNC_MB_postes_totaux` | Fonction SQL | Socle N0–N2 (SQL `public` · dupliqué J2) | `base-de-donnees/objets/16-postes.sql` | (profil text, jour date) |
| `PF-J1N-0551` | `FUNC_MB_sommes_periodes` | Fonction SQL | Socle N0–N2 (SQL `public` · dupliqué J2) | `base-de-donnees/objets/11-budget.sql` | (profil text, jour date) |
| `PF-J1N-0552` | `FUNC_MB_statut_echeance` | Fonction SQL | Socle N0–N2 (SQL `public` · dupliqué J2) | `base-de-donnees/objets/11-budget.sql` | (regle boolean, date_prevue date, jour date, dans_periode_close boolean) |
| `PF-J1N-0553` | `FUNC_PT_partage_detail` | Fonction SQL | Socle N0–N2 (SQL `public` · dupliqué J2) | `base-de-donnees/objets/19-budget-partage.sql` | (profil text, jour date) |
| `PF-J1N-0554` | `FUNC_MB_participant_actif` | Fonction SQL (filtre état) | Socle N0–N2 (SQL `public` · dupliqué J2) | `base-de-donnees/objets/19-budget-partage.sql` | Déclarée via M_PROC_synchroniser_filtre_etat |
| `PF-J1N-0555` | `FUNC_MB_participant_invite` | Fonction SQL (filtre état) | Socle N0–N2 (SQL `public` · dupliqué J2) | `base-de-donnees/objets/19-budget-partage.sql` | Déclarée via M_PROC_synchroniser_filtre_etat |
| `PF-J1N-0556` | `FUNC_MQ_nature_depense` | Fonction SQL (filtre état) | Socle N0–N2 (SQL `public` · dupliqué J2) | `base-de-donnees/objets/19-budget-partage.sql` | Déclarée via M_PROC_synchroniser_filtre_etat |
| `PF-J1N-0557` | `FUNC_MQ_nature_remboursement` | Fonction SQL (filtre état) | Socle N0–N2 (SQL `public` · dupliqué J2) | `base-de-donnees/objets/19-budget-partage.sql` | Déclarée via M_PROC_synchroniser_filtre_etat |
| `PF-J1N-0558` | `FUNC_MQ_nature_revenu` | Fonction SQL (filtre état) | Socle N0–N2 (SQL `public` · dupliqué J2) | `base-de-donnees/objets/19-budget-partage.sql` | Déclarée via M_PROC_synchroniser_filtre_etat |
| `PF-J1N-0559` | `FUNC_MQ_nature_versement` | Fonction SQL (filtre état) | Socle N0–N2 (SQL `public` · dupliqué J2) | `base-de-donnees/objets/19-budget-partage.sql` | Déclarée via M_PROC_synchroniser_filtre_etat |
| `PF-J1N-0560` | `FUNC_MQ_paiement_cagnotte` | Fonction SQL (filtre état) | Socle N0–N2 (SQL `public` · dupliqué J2) | `base-de-donnees/objets/19-budget-partage.sql` | Déclarée via M_PROC_synchroniser_filtre_etat |
| `PF-J1N-0561` | `FUNC_MQ_paiement_cycle` | Fonction SQL (filtre état) | Socle N0–N2 (SQL `public` · dupliqué J2) | `base-de-donnees/objets/19-budget-partage.sql` | Déclarée via M_PROC_synchroniser_filtre_etat |
| `PF-J1N-0562` | `FUNC_MQ_paiement_patrimoine` | Fonction SQL (filtre état) | Socle N0–N2 (SQL `public` · dupliqué J2) | `base-de-donnees/objets/19-budget-partage.sql` | Déclarée via M_PROC_synchroniser_filtre_etat |
| `PF-J1N-0563` | `FUNC_PT_objectif_partage_actif` | Fonction SQL (filtre état) | Socle N0–N2 (SQL `public` · dupliqué J2) | `base-de-donnees/objets/19-budget-partage.sql` | Déclarée via M_PROC_synchroniser_filtre_etat |
| `PF-J1N-0564` | `FUNC_PT_origine_depart` | Fonction SQL (filtre état) | Socle N0–N2 (SQL `public` · dupliqué J2) | `base-de-donnees/objets/19-budget-partage.sql` | Déclarée via M_PROC_synchroniser_filtre_etat |
| `PF-J1N-0565` | `FUNC_MB_partage_cycles` | Fonction SQL (pré-compilée @formule) | Socle N0–N2 (SQL `public` · dupliqué J2) | `base-de-donnees/objets/19-budget-partage.sql` | Déclarée via M_PROC_declarer_traitement |
| `PF-J1N-0566` | `FUNC_MB_partage_membres` | Fonction SQL (pré-compilée @formule) | Socle N0–N2 (SQL `public` · dupliqué J2) | `base-de-donnees/objets/19-budget-partage.sql` | Déclarée via M_PROC_declarer_traitement |
| `PF-J1N-0567` | `FUNC_MB_partage_postes` | Fonction SQL (pré-compilée @formule) | Socle N0–N2 (SQL `public` · dupliqué J2) | `base-de-donnees/objets/19-budget-partage.sql` | Déclarée via M_PROC_declarer_traitement |
| `PF-J1N-0568` | `FUNC_MB_perspectives` | Fonction SQL (pré-compilée @formule) | Socle N0–N2 (SQL `public` · dupliqué J2) | `base-de-donnees/objets/17-perspectives.sql` | Déclarée via M_PROC_declarer_traitement |
| `PF-J1N-0569` | `FUNC_MB_postes` | Fonction SQL (pré-compilée @formule) | Socle N0–N2 (SQL `public` · dupliqué J2) | `base-de-donnees/objets/16-postes.sql` | Déclarée via M_PROC_declarer_traitement |
| `PF-J1N-0570` | `FUNC_MB_progression_excedent` | Fonction SQL (pré-compilée @formule) | Socle N0–N2 (SQL `public` · dupliqué J2) | `base-de-donnees/objets/11-budget.sql` | Déclarée via M_PROC_declarer_traitement |
| `PF-J1N-0571` | `FUNC_PT_partage_epargne` | Fonction SQL (pré-compilée @formule) | Socle N0–N2 (SQL `public` · dupliqué J2) | `base-de-donnees/objets/19-budget-partage.sql` | Déclarée via M_PROC_declarer_traitement |
| `PF-J1N-0572` | `FUNC_PT_partage_objectifs` | Fonction SQL (pré-compilée @formule) | Socle N0–N2 (SQL `public` · dupliqué J2) | `base-de-donnees/objets/19-budget-partage.sql` | Déclarée via M_PROC_declarer_traitement |
| `PF-J1N-0573` | `module:budget` | Module Forecast | Socle N0–N2 (Jambe 1 · greffé J2) | `api/src/modules/budget/index.mjs` | N2 · role=metier · Salaires et revenus d |
| `PF-J1N-0574` | `budget.categoriesChargesActives` | Paramètre REG_parameters | Socle N0–N2 (Jambe 1 · greffé J2) | `api/src/modules/budget/index.mjs` | Catégories de dépenses (sous-niveau de poste) |
| `PF-J1N-0575` | `budget.centresStandards` | Paramètre REG_parameters | Socle N0–N2 (Jambe 1 · greffé J2) | `api/src/modules/budget/index.mjs` | Postes standards |
| `PF-J1N-0576` | `budget.consolidationActive` | Paramètre REG_parameters | Socle N0–N2 (Jambe 1 · greffé J2) | `api/src/modules/budget/index.mjs` | Consolidation financière multi-budgets |
| `PF-J1N-0577` | `PROC_MB_impact` | Procédure SQL (calcul générée) | Socle N0–N2 (SQL `public` · dupliqué J2) | `base-de-donnees/objets/17-perspectives.sql` | Section MB · traitement impact |
| `PF-J1N-0578` | `PROC_MB_impact_consolidation` | Procédure SQL (calcul générée) | Socle N0–N2 (SQL `public` · dupliqué J2) | `base-de-donnees/objets/17-perspectives.sql` | Section MB · traitement impact_consolidation |
| `PF-J1N-0579` | `PROC_MB_partage_annees` | Procédure SQL (calcul générée) | Socle N0–N2 (SQL `public` · dupliqué J2) | `base-de-donnees/objets/19-budget-partage.sql` | Section MB · traitement partage_annees |
| `PF-J1N-0580` | `PROC_MB_partage_cycles` | Procédure SQL (calcul générée) | Socle N0–N2 (SQL `public` · dupliqué J2) | `base-de-donnees/objets/19-budget-partage.sql` | Section MB · traitement partage_cycles |
| `PF-J1N-0581` | `PROC_MB_partage_echeances` | Procédure SQL (calcul générée) | Socle N0–N2 (SQL `public` · dupliqué J2) | `base-de-donnees/objets/19-budget-partage.sql` | Section MB · traitement partage_echeances |
| `PF-J1N-0582` | `PROC_MB_partage_equilibre` | Procédure SQL (calcul générée) | Socle N0–N2 (SQL `public` · dupliqué J2) | `base-de-donnees/objets/19-budget-partage.sql` | Section MB · traitement partage_equilibre |
| `PF-J1N-0583` | `PROC_MB_partage_membres` | Procédure SQL (calcul générée) | Socle N0–N2 (SQL `public` · dupliqué J2) | `base-de-donnees/objets/19-budget-partage.sql` | Section MB · traitement partage_membres |
| `PF-J1N-0584` | `PROC_MB_partage_postes` | Procédure SQL (calcul générée) | Socle N0–N2 (SQL `public` · dupliqué J2) | `base-de-donnees/objets/19-budget-partage.sql` | Section MB · traitement partage_postes |
| `PF-J1N-0585` | `PROC_MB_perspectives` | Procédure SQL (calcul générée) | Socle N0–N2 (SQL `public` · dupliqué J2) | `base-de-donnees/objets/17-perspectives.sql` | Section MB · traitement perspectives |
| `PF-J1N-0586` | `PROC_MB_postes` | Procédure SQL (calcul générée) | Socle N0–N2 (SQL `public` · dupliqué J2) | `base-de-donnees/objets/16-postes.sql` | Section MB · traitement postes |
| `PF-J1N-0587` | `PROC_MB_postes_totaux` | Procédure SQL (calcul générée) | Socle N0–N2 (SQL `public` · dupliqué J2) | `base-de-donnees/objets/16-postes.sql` | Section MB · traitement postes_totaux |
| `PF-J1N-0588` | `PROC_MB_progression_excedent` | Procédure SQL (calcul générée) | Socle N0–N2 (SQL `public` · dupliqué J2) | `base-de-donnees/objets/11-budget.sql` | Section MB · traitement progression_excedent |
| `PF-J1N-0589` | `PROC_MB_sommes_periodes` | Procédure SQL (calcul générée) | Socle N0–N2 (SQL `public` · dupliqué J2) | `base-de-donnees/objets/11-budget.sql` | Section MB · traitement sommes_periodes |
| `PF-J1N-0590` | `PROC_PT_partage_detail` | Procédure SQL (calcul générée) | Socle N0–N2 (SQL `public` · dupliqué J2) | `base-de-donnees/objets/19-budget-partage.sql` | Section PT · traitement partage_detail |
| `PF-J1N-0591` | `PROC_PT_partage_epargne` | Procédure SQL (calcul générée) | Socle N0–N2 (SQL `public` · dupliqué J2) | `base-de-donnees/objets/19-budget-partage.sql` | Section PT · traitement partage_epargne |
| `PF-J1N-0592` | `PROC_PT_partage_objectifs` | Procédure SQL (calcul générée) | Socle N0–N2 (SQL `public` · dupliqué J2) | `base-de-donnees/objets/19-budget-partage.sql` | Section PT · traitement partage_objectifs |
| `PF-J1N-0593` | `addDays` | Ré-export façade (P3) | Socle N0–N2 (Jambe 1 · greffé J2) | `api/src/modules/budget/api.mjs` | Ré-exporté depuis ../cycle/api.mjs |
| `PF-J1N-0594` | `assertClosable` | Ré-export façade (P3) | Socle N0–N2 (Jambe 1 · greffé J2) | `api/src/modules/budget/api.mjs` | Ré-exporté depuis ../cycle/api.mjs |
| `PF-J1N-0595` | `assertOpenDates` | Ré-export façade (P3) | Socle N0–N2 (Jambe 1 · greffé J2) | `api/src/modules/budget/api.mjs` | Ré-exporté depuis ../cycle/api.mjs |
| `PF-J1N-0596` | `CADENCE_LABEL` | Ré-export façade (P3) | Socle N0–N2 (Jambe 1 · greffé J2) | `api/src/modules/budget/api.mjs` | Ré-exporté depuis ./recurrence.mjs |
| `PF-J1N-0597` | `CADENCES` | Ré-export façade (P3) | Socle N0–N2 (Jambe 1 · greffé J2) | `api/src/modules/budget/api.mjs` | Ré-exporté depuis ./recurrence.mjs |
| `PF-J1N-0598` | `CAP_LEVEL_PCT` | Ré-export façade (P3) | Socle N0–N2 (Jambe 1 · greffé J2) | `api/src/modules/budget/api.mjs` | Ré-exporté depuis ./index.mjs |
| `PF-J1N-0599` | `capLevelOf` | Ré-export façade (P3) | Socle N0–N2 (Jambe 1 · greffé J2) | `api/src/modules/budget/api.mjs` | Ré-exporté depuis ./index.mjs |
| `PF-J1N-0600` | `capsMapOf` | Ré-export façade (P3) | Socle N0–N2 (Jambe 1 · greffé J2) | `api/src/modules/budget/api.mjs` | Ré-exporté depuis ./plafonds.mjs |
| `PF-J1N-0601` | `closuresOf` | Ré-export façade (P3) | Socle N0–N2 (Jambe 1 · greffé J2) | `api/src/modules/budget/api.mjs` | Ré-exporté depuis ./cycles.mjs |
| `PF-J1N-0602` | `cycleBounds` | Ré-export façade (P3) | Socle N0–N2 (Jambe 1 · greffé J2) | `api/src/modules/budget/api.mjs` | Ré-exporté depuis ../cycle/api.mjs |
| `PF-J1N-0603` | `cycleFields` | Ré-export façade (P3) | Socle N0–N2 (Jambe 1 · greffé J2) | `api/src/modules/budget/api.mjs` | Ré-exporté depuis ../cycle/api.mjs |
| `PF-J1N-0604` | `cycleIdOf` | Ré-export façade (P3) | Socle N0–N2 (Jambe 1 · greffé J2) | `api/src/modules/budget/api.mjs` | Ré-exporté depuis ../cycle/api.mjs |
| `PF-J1N-0605` | `cycleLinkOf` | Ré-export façade (P3) | Socle N0–N2 (Jambe 1 · greffé J2) | `api/src/modules/budget/api.mjs` | Ré-exporté depuis ./cycles.mjs |
| `PF-J1N-0606` | `cyclePeriodsOf` | Ré-export façade (P3) | Socle N0–N2 (Jambe 1 · greffé J2) | `api/src/modules/budget/api.mjs` | Ré-exporté depuis ./cycles.mjs |
| `PF-J1N-0607` | `cycleRankOf` | Ré-export façade (P3) | Socle N0–N2 (Jambe 1 · greffé J2) | `api/src/modules/budget/api.mjs` | Ré-exporté depuis ../cycle/api.mjs |
| `PF-J1N-0608` | `dayBefore` | Ré-export façade (P3) | Socle N0–N2 (Jambe 1 · greffé J2) | `api/src/modules/budget/api.mjs` | Ré-exporté depuis ../cycle/api.mjs |
| `PF-J1N-0609` | `exigerRelecture` | Ré-export façade (P3) | Socle N0–N2 (Jambe 1 · greffé J2) | `api/src/modules/budget/api.mjs` | Ré-exporté depuis ../cycle/api.mjs |
| `PF-J1N-0610` | `idCycleOf` | Ré-export façade (P3) | Socle N0–N2 (Jambe 1 · greffé J2) | `api/src/modules/budget/api.mjs` | Ré-exporté depuis ./cycles.mjs |
| `PF-J1N-0611` | `indexOfKey` | Ré-export façade (P3) | Socle N0–N2 (Jambe 1 · greffé J2) | `api/src/modules/budget/api.mjs` | Ré-exporté depuis ../cycle/api.mjs |
| `PF-J1N-0612` | `isNearCap` | Ré-export façade (P3) | Socle N0–N2 (Jambe 1 · greffé J2) | `api/src/modules/budget/api.mjs` | Ré-exporté depuis ./index.mjs |
| `PF-J1N-0613` | `monthlyAverageCents` | Ré-export façade (P3) | Socle N0–N2 (Jambe 1 · greffé J2) | `api/src/modules/budget/api.mjs` | Ré-exporté depuis ./recurrence.mjs |
| `PF-J1N-0614` | `occurrenceDates` | Ré-export façade (P3) | Socle N0–N2 (Jambe 1 · greffé J2) | `api/src/modules/budget/api.mjs` | Ré-exporté depuis ./recurrence.mjs |
| `PF-J1N-0615` | `parseOccurrenceKey` | Ré-export façade (P3) | Socle N0–N2 (Jambe 1 · greffé J2) | `api/src/modules/budget/api.mjs` | Ré-exporté depuis ./recurrence.mjs |
| `PF-J1N-0616` | `PER_YEAR` | Ré-export façade (P3) | Socle N0–N2 (Jambe 1 · greffé J2) | `api/src/modules/budget/api.mjs` | Ré-exporté depuis ./recurrence.mjs |
| `PF-J1N-0617` | `periodAfterKey` | Ré-export façade (P3) | Socle N0–N2 (Jambe 1 · greffé J2) | `api/src/modules/budget/api.mjs` | Ré-exporté depuis ../cycle/api.mjs |
| `PF-J1N-0618` | `periodByIndex` | Ré-export façade (P3) | Socle N0–N2 (Jambe 1 · greffé J2) | `api/src/modules/budget/api.mjs` | Ré-exporté depuis ../cycle/api.mjs |
| `PF-J1N-0619` | `periodByKey` | Ré-export façade (P3) | Socle N0–N2 (Jambe 1 · greffé J2) | `api/src/modules/budget/api.mjs` | Ré-exporté depuis ../cycle/api.mjs |
| `PF-J1N-0620` | `periodContaining` | Ré-export façade (P3) | Socle N0–N2 (Jambe 1 · greffé J2) | `api/src/modules/budget/api.mjs` | Ré-exporté depuis ../cycle/api.mjs |
| `PF-J1N-0621` | `periodOfRank` | Ré-export façade (P3) | Socle N0–N2 (Jambe 1 · greffé J2) | `api/src/modules/budget/api.mjs` | Ré-exporté depuis ../cycle/api.mjs |
| `PF-J1N-0622` | `periodPaidCents` | Ré-export façade (P3) | Socle N0–N2 (Jambe 1 · greffé J2) | `api/src/modules/budget/api.mjs` | Ré-exporté depuis ./project-analysis.mjs |
| `PF-J1N-0623` | `periodsBetween` | Ré-export façade (P3) | Socle N0–N2 (Jambe 1 · greffé J2) | `api/src/modules/budget/api.mjs` | Ré-exporté depuis ../cycle/api.mjs |
| `PF-J1N-0624` | `periodsPage` | Ré-export façade (P3) | Socle N0–N2 (Jambe 1 · greffé J2) | `api/src/modules/budget/api.mjs` | Ré-exporté depuis ../cycle/api.mjs |
| `PF-J1N-0625` | `projectChecks` | Ré-export façade (P3) | Socle N0–N2 (Jambe 1 · greffé J2) | `api/src/modules/budget/api.mjs` | Ré-exporté depuis ./project-analysis.mjs |
| `PF-J1N-0626` | `today` | Ré-export façade (P3) | Socle N0–N2 (Jambe 1 · greffé J2) | `api/src/modules/budget/api.mjs` | Ré-exporté depuis ../cycle/api.mjs |
| `PF-J1N-0627` | `GET /api/budget/budgets` | Route HTTP | Socle N0–N2 (Jambe 1 · greffé J2) | `api/src/modules/budget/index.mjs` | Exposée par le module / serveur |
| `PF-J1N-0628` | `GET /api/budget/budgets/:id` | Route HTTP | Socle N0–N2 (Jambe 1 · greffé J2) | `api/src/modules/budget/index.mjs` | Exposée par le module / serveur |
| `PF-J1N-0629` | `GET /api/budget/categories` | Route HTTP | Socle N0–N2 (Jambe 1 · greffé J2) | `api/src/modules/budget/index.mjs` | Exposée par le module / serveur |
| `PF-J1N-0630` | `GET /api/budget/cost-centers` | Route HTTP | Socle N0–N2 (Jambe 1 · greffé J2) | `api/src/modules/budget/index.mjs` | Exposée par le module / serveur |
| `PF-J1N-0631` | `GET /api/budget/recurrences` | Route HTTP | Socle N0–N2 (Jambe 1 · greffé J2) | `api/src/modules/budget/index.mjs` | Exposée par le module / serveur |
| `PF-J1N-0632` | `POST /api/budget/categories` | Route HTTP | Socle N0–N2 (Jambe 1 · greffé J2) | `api/src/modules/budget/index.mjs` | Exposée par le module / serveur |
| `PF-J1N-0633` | `POST /api/budget/cost-centers` | Route HTTP | Socle N0–N2 (Jambe 1 · greffé J2) | `api/src/modules/budget/index.mjs` | Exposée par le module / serveur |
| `PF-J1N-0634` | `POST /api/budget/operations` | Route HTTP | Socle N0–N2 (Jambe 1 · greffé J2) | `api/src/modules/budget/index.mjs` | Exposée par le module / serveur |
| `PF-J1N-0635` | `POST /api/budget/operations/:id/cancel` | Route HTTP | Socle N0–N2 (Jambe 1 · greffé J2) | `api/src/modules/budget/index.mjs` | Exposée par le module / serveur |
| `PF-J1N-0636` | `POST /api/budget/operations/:id/cancel-realization` | Route HTTP | Socle N0–N2 (Jambe 1 · greffé J2) | `api/src/modules/budget/index.mjs` | Exposée par le module / serveur |
| `PF-J1N-0637` | `POST /api/budget/operations/:id/realize` | Route HTTP | Socle N0–N2 (Jambe 1 · greffé J2) | `api/src/modules/budget/index.mjs` | Exposée par le module / serveur |
| `PF-J1N-0638` | `POST /api/budget/recurrences` | Route HTTP | Socle N0–N2 (Jambe 1 · greffé J2) | `api/src/modules/budget/index.mjs` | Exposée par le module / serveur |
| `PF-J1N-0639` | `POST /api/budget/recurrences/:id/settle` | Route HTTP | Socle N0–N2 (Jambe 1 · greffé J2) | `api/src/modules/budget/index.mjs` | Exposée par le module / serveur |
| `PF-J1N-0640` | `PUT /api/budget/budgets/:id/caps` | Route HTTP | Socle N0–N2 (Jambe 1 · greffé J2) | `api/src/modules/budget/index.mjs` | Exposée par le module / serveur |
| `PF-J1N-0641` | `PUT /api/budget/categories/:id` | Route HTTP | Socle N0–N2 (Jambe 1 · greffé J2) | `api/src/modules/budget/index.mjs` | Exposée par le module / serveur |
| `PF-J1N-0642` | `PUT /api/budget/operations/:id` | Route HTTP | Socle N0–N2 (Jambe 1 · greffé J2) | `api/src/modules/budget/index.mjs` | Exposée par le module / serveur |
| `PF-J1N-0643` | `PUT /api/budget/recurrences/:id` | Route HTTP | Socle N0–N2 (Jambe 1 · greffé J2) | `api/src/modules/budget/index.mjs` | Exposée par le module / serveur |
| `PF-J1N-0644` | `budgetLines` | Service métier (setup) | Socle N0–N2 (Jambe 1 · greffé J2) | `api/src/modules/budget/index.mjs` | (state, budgetIds, options) — Lignes de budget d'une fenêtre ; par date prévue, les occurrences attendues viennent de la base quand elle le… |
| `PF-J1N-0645` | `buildLifeBudget` | Service métier (setup) | Socle N0–N2 (Jambe 1 · greffé J2) | `api/src/modules/budget/index.mjs` | (tx, { coreProjectId }) — Budget « Projet de vie » : unique par user (VIE-01), nom imposé. |
| `PF-J1N-0646` | `buildStandardBudget` | Service métier (setup) | Socle N0–N2 (Jambe 1 · greffé J2) | `api/src/modules/budget/index.mjs` | (tx, { coreProjectId, parentBudgetId, name, hourlyRateCents = null, taskCostMode = null, essential = false }) — 'hourlyRateCents' : taux ho… |
| `PF-J1N-0647` | `categoriesActives` | Service métier (setup) | Socle N0–N2 (Jambe 1 · greffé J2) | `api/src/modules/budget/index.mjs` | (etat) — Vrai si les catégories de dépenses (MB_charge_categories, Évolution E) sont activées pour l'appelant. |
| `PF-J1N-0648` | `consolidationActive` | Service métier (setup) | Socle N0–N2 (Jambe 1 · greffé J2) | `api/src/modules/budget/index.mjs` | (etat) — Vrai si la consolidation financière multi-budgets (Évolution D / C05) est activée pour l'appelant. |
| `PF-J1N-0649` | `exigerCategoriesActives` | Service métier (setup) | Socle N0–N2 (Jambe 1 · greffé J2) | `api/src/modules/budget/index.mjs` | (etat) |
| `PF-J1N-0650` | `migrateObjectives` | Service métier (setup) | Socle N0–N2 (Jambe 1 · greffé J2) | `api/src/modules/budget/index.mjs` | (tx, id, legacy) |
| `PF-J1N-0651` | `objectivesOf` | Service métier (setup) | Socle N0–N2 (Jambe 1 · greffé J2) | `api/src/modules/budget/index.mjs` | (state, id) |
| `PF-J1N-0652` | `patchObjectives` | Service métier (setup) | Socle N0–N2 (Jambe 1 · greffé J2) | `api/src/modules/budget/index.mjs` | (tx, id, input) |
| `PF-J1N-0653` | `surplusProgress` | Service métier (setup) | Socle N0–N2 (Jambe 1 · greffé J2) | `api/src/modules/budget/index.mjs` | (state, budgetId, cycleLinkId) — Objectif d'excédent d'un budget de vie sur un cycle : cumul, provision et progression calculés par la base. |

### 3.9 N2 · `patrimoine` (Patrimoine, Capitalisations, Actifs & Objectifs) (53)

| Clé Pivot | Nom de l’objet / fonction | Nature | Portée & Réutilisation | Fichier code / SQL | Signature / Rôle |
| :--- | :--- | :--- | :--- | :--- | :--- |
| `PF-J1N-0654` | `patrimoine.apportAnnuel` | Calcul serveur déclaré | Socle N0–N2 (Jambe 1 · greffé J2) | `api/src/modules/patrimoine/projection.mjs` | Enregistré dans le catalogue produit des calculs |
| `PF-J1N-0655` | `patrimoine.capitalApresRendement` | Calcul serveur déclaré | Socle N0–N2 (Jambe 1 · greffé J2) | `api/src/modules/patrimoine/projection.mjs` | Enregistré dans le catalogue produit des calculs |
| `PF-J1N-0656` | `patrimoine.coutFutur` | Calcul serveur déclaré | Socle N0–N2 (Jambe 1 · greffé J2) | `api/src/modules/patrimoine/objectives.mjs` | Enregistré dans le catalogue produit des calculs |
| `PF-J1N-0657` | `patrimoine.couvert` | Calcul serveur déclaré | Socle N0–N2 (Jambe 1 · greffé J2) | `api/src/modules/patrimoine/projection.mjs` | Enregistré dans le catalogue produit des calculs |
| `PF-J1N-0658` | `patrimoine.couverture` | Calcul serveur déclaré | Socle N0–N2 (Jambe 1 · greffé J2) | `api/src/modules/patrimoine/projection.mjs` | Enregistré dans le catalogue produit des calculs |
| `PF-J1N-0659` | `patrimoine.erosion` | Calcul serveur déclaré | Socle N0–N2 (Jambe 1 · greffé J2) | `api/src/modules/patrimoine/projection.mjs` | Enregistré dans le catalogue produit des calculs |
| `PF-J1N-0660` | `patrimoine.indicePrix` | Calcul serveur déclaré | Socle N0–N2 (Jambe 1 · greffé J2) | `api/src/modules/patrimoine/projection.mjs` | Enregistré dans le catalogue produit des calculs |
| `PF-J1N-0661` | `patrimoine.objectifEnEurosCourants` | Calcul serveur déclaré | Socle N0–N2 (Jambe 1 · greffé J2) | `api/src/modules/patrimoine/projection.mjs` | Enregistré dans le catalogue produit des calculs |
| `PF-J1N-0662` | `patrimoine.provisionParPeriode` | Calcul serveur déclaré | Socle N0–N2 (Jambe 1 · greffé J2) | `api/src/modules/patrimoine/objectives.mjs` | Enregistré dans le catalogue produit des calculs |
| `PF-J1N-0663` | `patrimoine.rendementReel` | Calcul serveur déclaré | Socle N0–N2 (Jambe 1 · greffé J2) | `api/src/modules/patrimoine/projection.mjs` | Enregistré dans le catalogue produit des calculs |
| `PF-J1N-0664` | `patrimoine.reserve` | Calcul serveur déclaré | Socle N0–N2 (Jambe 1 · greffé J2) | `api/src/modules/patrimoine/projection.mjs` | Enregistré dans le catalogue produit des calculs |
| `PF-J1N-0665` | `patrimoine.valeurReelle` | Calcul serveur déclaré | Socle N0–N2 (Jambe 1 · greffé J2) | `api/src/modules/patrimoine/projection.mjs` | Enregistré dans le catalogue produit des calculs |
| `PF-J1N-0666` | `ASSET_PARAMETERS` | Constante / Contrat exporté | Socle N0–N2 (Jambe 1 · greffé J2) | `api/src/modules/patrimoine/assets.mjs` | [ |
| `PF-J1N-0667` | `ASSET_TYPE_DEFAULT_RATES` | Constante / Contrat exporté | Socle N0–N2 (Jambe 1 · greffé J2) | `api/src/modules/patrimoine/assets.mjs` | Taux annuels standard par défaut (en % signé : positif = appréciation, négatif = dépréciation). |
| `PF-J1N-0668` | `ASSET_TYPE_LABELS` | Constante / Contrat exporté | Socle N0–N2 (Jambe 1 · greffé J2) | `api/src/modules/patrimoine/assets.mjs` | libellesDe('typeActif'); |
| `PF-J1N-0669` | `ASSET_TYPES` | Constante / Contrat exporté | Socle N0–N2 (Jambe 1 · greffé J2) | `api/src/modules/patrimoine/assets.mjs` | codesDe('typeActif'); |
| `PF-J1N-0670` | `CADENCE_APPORT_PARAMETER` | Constante / Contrat exporté | Socle N0–N2 (Jambe 1 · greffé J2) | `api/src/modules/patrimoine/objectives.mjs` | Le rythme des versements tant que la personne n'en a pas choisi un. |
| `PF-J1N-0671` | `CALENDAR_PATRIMOINE` | Constante / Contrat exporté | Socle N0–N2 (Jambe 1 · greffé J2) | `api/src/modules/patrimoine/calendar-default.mjs` | { |
| `PF-J1N-0672` | `COVERAGE_STATUS` | Constante / Contrat exporté | Socle N0–N2 (Jambe 1 · greffé J2) | `api/src/modules/patrimoine/projection.mjs` | { funded: 'Finançable', partial: 'Partiel', unfunded: 'Non financé', o |
| `PF-J1N-0673` | `DEFAULT_PROJECTION` | Constante / Contrat exporté | Socle N0–N2 (Jambe 1 · greffé J2) | `api/src/modules/patrimoine/objectives.mjs` | Horizon et inflation par défaut : réglés dans Réglages › Paramètres du site › Bornes de saisie (lus à chaque usage). |
| `PF-J1N-0674` | `GOAL_TYPES` | Constante / Contrat exporté | Socle N0–N2 (Jambe 1 · greffé J2) | `api/src/modules/patrimoine/projection.mjs` | { |
| `PF-J1N-0675` | `partageSchema` | Constante / Contrat exporté | Socle N0–N2 (Jambe 1 · greffé J2) | `api/src/modules/patrimoine/partage.mjs` | Colonnes ajoutées aux tables du module (M_EXT_C_schema). |
| `PF-J1N-0676` | `patrimoineLectures` | Constante / Contrat exporté | Socle N0–N2 (Jambe 1 · greffé J2) | `api/src/modules/patrimoine/lectures.mjs` | Lectures nommées de Patrimoine (voir socle/data/lectures.mjs) : lots SQL 'wealth' et 'running' (base-de-donnees/objets/, une procédure… |
| `PF-J1N-0677` | `VALUATION_METHODS` | Constante / Contrat exporté | Socle N0–N2 (Jambe 1 · greffé J2) | `api/src/modules/patrimoine/assets.mjs` | codesDe('methodeValorisationActif'); |
| `PF-J1N-0678` | `contributionsCoherentes` | Fonction exportée | Socle N0–N2 (Jambe 1 · greffé J2) | `api/src/modules/patrimoine/assets.mjs` | (asset) — Contrôle cohérence des champs d'un actif (pour check PAT-ACTIF-01). |
| `PF-J1N-0679` | `createAssets` | Fonction exportée | Socle N0–N2 (Jambe 1 · greffé J2) | `api/src/modules/patrimoine/assets.mjs` | (socle, gestes) |
| `PF-J1N-0680` | `createObjectives` | Fonction exportée | Socle N0–N2 (Jambe 1 · greffé J2) | `api/src/modules/patrimoine/objectives.mjs` | (socle, gestes) |
| `PF-J1N-0681` | `gestesDuPatrimoine` | Fonction exportée | Socle N0–N2 (Jambe 1 · greffé J2) | `api/src/modules/patrimoine/gestes.mjs` | (om) |
| `PF-J1N-0682` | `goalProvisions` | Fonction exportée | Socle N0–N2 (Jambe 1 · greffé J2) | `api/src/modules/patrimoine/objectives.mjs` | (goals, inflationPct, now) |
| `PF-J1N-0683` | `project` | Fonction exportée | Socle N0–N2 (Jambe 1 · greffé J2) | `api/src/modules/patrimoine/projection.mjs` | ({ startCents, startYear, horizonYears, ratePct, inflationPct, contributionCents, perYear, goals = [], assets = [], timeline = null }) |
| `PF-J1N-0684` | `hasOpeningStock` | Fonction fléchée exportée | Socle N0–N2 (Jambe 1 · greffé J2) | `api/src/modules/patrimoine/api.mjs` | Vrai si le stock d'ouverture du patrimoine est renseigné ('openingStockCents !== null'). |
| `PF-J1N-0685` | `objectiveCents` | Fonction fléchée exportée | Socle N0–N2 (Jambe 1 · greffé J2) | `api/src/modules/patrimoine/objectives.mjs` | (value) => money('objective', value, { nullable: true }); |
| `PF-J1N-0686` | `openingStockCentsOf` | Fonction fléchée exportée | Socle N0–N2 (Jambe 1 · greffé J2) | `api/src/modules/patrimoine/api.mjs` | Stock d'ouverture d'un patrimoine en centimes ('PT_patrimoines.openingStockCents'), ou 'null' si non renseigné. |
| `PF-J1N-0687` | `ouvrirEpargnePartagee` | Fonction fléchée exportée | Socle N0–N2 (Jambe 1 · greffé J2) | `api/src/modules/patrimoine/partage.mjs` | (socle, gestes, assets) => ({ nom, droits, cycleOuvert, projets = SANS |
| `PF-J1N-0688` | `patrimoineDe` | Fonction fléchée exportée | Socle N0–N2 (Jambe 1 · greffé J2) | `api/src/modules/patrimoine/gestes.mjs` | Le patrimoine d'un compte : le sien, ou l'épargne partagée qu'il héberge ('shared'). Un seul de chaque. |
| `PF-J1N-0689` | `capitalizationsOf` | Fonction interne | Socle N0–N2 (Jambe 1 · greffé J2) | `api/src/modules/patrimoine/index.mjs` | (state, socle, patrimoineId, asOf) — Capitalisations prises en compte : toutes celles datées au plus tard à la date d'arrêté du contexte. |
| `PF-J1N-0690` | `goalFields` | Fonction interne | Socle N0–N2 (Jambe 1 · greffé J2) | `api/src/modules/patrimoine/objectives.mjs` | (input = {}, i = null) |
| `PF-J1N-0691` | `projectionFields` | Fonction interne | Socle N0–N2 (Jambe 1 · greffé J2) | `api/src/modules/patrimoine/objectives.mjs` | (current, input = {}) |
| `PF-J1N-0692` | `readProjectionFromRecord` | Fonction interne | Socle N0–N2 (Jambe 1 · greffé J2) | `api/src/modules/patrimoine/objectives.mjs` | (p, contributionCadence) |
| `PF-J1N-0693` | `repartitionAcquisition` | Fonction interne | Socle N0–N2 (Jambe 1 · greffé J2) | `api/src/modules/patrimoine/assets.mjs` | (acquisitionCents, patCents, budCents) — Résout et contrôle la répartition Patrimoine + Budget d'une acquisition (somme = valeur d'acquisit… |
| `PF-J1N-0694` | `module:patrimoine` | Module Forecast | Socle N0–N2 (Jambe 1 · greffé J2) | `api/src/modules/patrimoine/index.mjs` | N2 · role=metier · Patrimoine Management |
| `PF-J1N-0695` | `patrimoine.actifsActifs` | Paramètre REG_parameters | Socle N0–N2 (Jambe 1 · greffé J2) | `api/src/modules/patrimoine/assets.mjs` | Gestion des actifs patrimoniaux et valorisation par type |
| `PF-J1N-0696` | `patrimoine.methodeValorisationActifs` | Paramètre REG_parameters | Socle N0–N2 (Jambe 1 · greffé J2) | `api/src/modules/patrimoine/assets.mjs` | Méthode d’appréciation / dépréciation des actifs |
| `PF-J1N-0697` | `GOAL_TYPES` | Ré-export façade (P3) | Socle N0–N2 (Jambe 1 · greffé J2) | `api/src/modules/patrimoine/api.mjs` | Ré-exporté depuis ./projection.mjs |
| `PF-J1N-0698` | `percent` | Ré-export façade (P3) | Socle N0–N2 (Jambe 1 · greffé J2) | `api/src/modules/patrimoine/api.mjs` | Ré-exporté depuis ../../moteur/m_validation.mjs |
| `PF-J1N-0699` | `GET /api/patrimoine` | Route HTTP | Socle N0–N2 (Jambe 1 · greffé J2) | `api/src/modules/patrimoine/index.mjs` | Exposée par le module / serveur |
| `PF-J1N-0700` | `PUT /api/patrimoine/:id` | Route HTTP | Socle N0–N2 (Jambe 1 · greffé J2) | `api/src/modules/patrimoine/index.mjs` | Exposée par le module / serveur |
| `PF-J1N-0701` | `buildCapitalization` | Service métier (setup) | Socle N0–N2 (Jambe 1 · greffé J2) | `api/src/modules/patrimoine/index.mjs` | (tx, { patrimoineId, source, ...ligne }) — Capitalisation d'un résultat signé (peut être nul ou négatif) ; 'source' désigne l'objet d'origi… |
| `PF-J1N-0702` | `buildPatrimoine` | Service métier (setup) | Socle N0–N2 (Jambe 1 · greffé J2) | `api/src/modules/patrimoine/index.mjs` | (tx, { coreProjectId, principalBudgetId, openingStock, openingDate, objective }) — Patrimoine unique du user (PAT-01) : même racine noyau q… |
| `PF-J1N-0703` | `corrigerChampFige` | Service métier (setup) | Socle N0–N2 (Jambe 1 · greffé J2) | `api/src/modules/patrimoine/index.mjs` | (tx, record, patch) — Correction d'un champ figé par l'administration (socle/champs-figes.mjs) : l'écriture reste celle de Patrimoine. |
| `PF-J1N-0704` | `patchPatrimoine` | Service métier (setup) | Socle N0–N2 (Jambe 1 · greffé J2) | `api/src/modules/patrimoine/index.mjs` | (tx, id, input = {}) |
| `PF-J1N-0705` | `read` | Service métier (setup) | Socle N0–N2 (Jambe 1 · greffé J2) | `api/src/modules/patrimoine/index.mjs` | (ctx) |
| `PF-J1N-0706` | `updatePatrimoine` | Service métier (setup) | Socle N0–N2 (Jambe 1 · greffé J2) | `api/src/modules/patrimoine/index.mjs` | (ctx, id, input = {}) |

### 3.10 N2 · `applications` (Applications Autonomes) (20)

| Clé Pivot | Nom de l’objet / fonction | Nature | Portée & Réutilisation | Fichier code / SQL | Signature / Rôle |
| :--- | :--- | :--- | :--- | :--- | :--- |
| `PF-J1N-0707` | `ESPACES_PARAMETER` | Constante / Contrat exporté | Socle N0–N2 (Jambe 1 · greffé J2) | `api/src/modules/applications/index.mjs` | Les espaces des applications autonomes sont-ils ouverts sur le site ? |
| `PF-J1N-0708` | `createApplicationsModule` | Fonction exportée | Socle N0–N2 (Jambe 1 · greffé J2) | `api/src/modules/applications/index.mjs` | (declarations = readApplicationData() |
| `PF-J1N-0709` | `checkValue` | Fonction interne | Socle N0–N2 (Jambe 1 · greffé J2) | `api/src/modules/applications/index.mjs` | (field, def, v) |
| `PF-J1N-0710` | `fieldsOf` | Fonction interne | Socle N0–N2 (Jambe 1 · greffé J2) | `api/src/modules/applications/index.mjs` | (col, input = {}, { partial = false } = {}) — Les champs écrits : seulement ceux déclarés (et les champs communs), contrôlés selon leur typ… |
| `PF-J1N-0711` | `GET /api/aa` | Route HTTP | Socle N0–N2 (Jambe 1 · greffé J2) | `api/src/modules/applications/index.mjs` | Exposée par le module / serveur |
| `PF-J1N-0712` | `GET /api/aa/:app/:collection` | Route HTTP | Socle N0–N2 (Jambe 1 · greffé J2) | `api/src/modules/applications/index.mjs` | Exposée par le module / serveur |
| `PF-J1N-0713` | `GET /api/aa/:app/:collection/:id` | Route HTTP | Socle N0–N2 (Jambe 1 · greffé J2) | `api/src/modules/applications/index.mjs` | Exposée par le module / serveur |
| `PF-J1N-0714` | `GET /api/reglages/applications` | Route HTTP | Socle N0–N2 (Jambe 1 · greffé J2) | `api/src/modules/applications/index.mjs` | Exposée par le module / serveur |
| `PF-J1N-0715` | `POST /api/aa/:app/:collection` | Route HTTP | Socle N0–N2 (Jambe 1 · greffé J2) | `api/src/modules/applications/index.mjs` | Exposée par le module / serveur |
| `PF-J1N-0716` | `POST /api/aa/:app/calculs` | Route HTTP | Socle N0–N2 (Jambe 1 · greffé J2) | `api/src/modules/applications/index.mjs` | Exposée par le module / serveur |
| `PF-J1N-0717` | `POST /api/aa/:app/instanciation` | Route HTTP | Socle N0–N2 (Jambe 1 · greffé J2) | `api/src/modules/applications/index.mjs` | Exposée par le module / serveur |
| `PF-J1N-0718` | `PUT /api/aa/:app/:collection/:id` | Route HTTP | Socle N0–N2 (Jambe 1 · greffé J2) | `api/src/modules/applications/index.mjs` | Exposée par le module / serveur |
| `PF-J1N-0719` | `calculer` | Service métier (setup) | Socle N0–N2 (Jambe 1 · greffé J2) | `api/src/modules/applications/index.mjs` | (ctx, app, body) — Évalue des calculs d'une application : { calculs: [{ cle, entrees }] } → { resultats: [{ cle, valeur }] }. |
| `PF-J1N-0720` | `create` | Service métier (setup) | Socle N0–N2 (Jambe 1 · greffé J2) | `api/src/modules/applications/index.mjs` | (ctx, app, name, input = {}) |
| `PF-J1N-0721` | `describe` | Service métier (setup) | Socle N0–N2 (Jambe 1 · greffé J2) | `api/src/modules/applications/index.mjs` | () |
| `PF-J1N-0722` | `get` | Service métier (setup) | Socle N0–N2 (Jambe 1 · greffé J2) | `api/src/modules/applications/index.mjs` | (ctx, app, name, id) |
| `PF-J1N-0723` | `list` | Service métier (setup) | Socle N0–N2 (Jambe 1 · greffé J2) | `api/src/modules/applications/index.mjs` | (ctx, app, name, filters = {}) |
| `PF-J1N-0724` | `provision` | Service métier (setup) | Socle N0–N2 (Jambe 1 · greffé J2) | `api/src/modules/applications/index.mjs` | (ctx, app, input = {}) — Instanciation : applique les règles du catalogue dont le déclencheur est donné, pour un projet (et une étape pour … |
| `PF-J1N-0725` | `reglages` | Service métier (setup) | Socle N0–N2 (Jambe 1 · greffé J2) | `api/src/modules/applications/index.mjs` | (ctx) — Les réglages en vigueur de chaque application (lecture ouverte à tout le site, comme les listes). |
| `PF-J1N-0726` | `update` | Service métier (setup) | Socle N0–N2 (Jambe 1 · greffé J2) | `api/src/modules/applications/index.mjs` | (ctx, app, name, id, input = {}) |

### 3.11 N0–N2 · Règles, Filtres, Relations & Lectures SQL Socle (`00..02`) (70)

| Clé Pivot | Nom de l’objet / fonction | Nature | Portée & Réutilisation | Fichier code / SQL | Signature / Rôle |
| :--- | :--- | :--- | :--- | :--- | :--- |
| `PF-J1N-0727` | `FUNC_CL_clotures` | Fonction SQL | Socle N0–N2 (SQL `public` · dupliqué J2) | `base-de-donnees/objets/02-lectures.sql` | (profil text, jour date) |
| `PF-J1N-0728` | `FUNC_CL_cycles` | Fonction SQL | Socle N0–N2 (SQL `public` · dupliqué J2) | `base-de-donnees/objets/02-lectures.sql` | (profil text, jour date) |
| `PF-J1N-0729` | `FUNC_CL_flux_cycle` | Fonction SQL | Socle N0–N2 (SQL `public` · dupliqué J2) | `base-de-donnees/objets/02-lectures.sql` | (profil text, jour date) |
| `PF-J1N-0730` | `FUNC_CL_resultats` | Fonction SQL | Socle N0–N2 (SQL `public` · dupliqué J2) | `base-de-donnees/objets/02-lectures.sql` | (profil text, jour date) |
| `PF-J1N-0731` | `FUNC_FN_enveloppe_en_regime` | Fonction SQL | Socle N0–N2 (SQL `public` · dupliqué J2) | `base-de-donnees/objets/00-filtres.sql` | (montant bigint, attribution date) |
| `PF-J1N-0732` | `FUNC_FN_source_financement` | Fonction SQL | Socle N0–N2 (SQL `public` · dupliqué J2) | `base-de-donnees/objets/00-regles.sql` | (source text, prevue text, source_enveloppe text) |
| `PF-J1N-0733` | `FUNC_MB_budgets` | Fonction SQL | Socle N0–N2 (SQL `public` · dupliqué J2) | `base-de-donnees/objets/01-relations.sql` | (profil text) |
| `PF-J1N-0734` | `FUNC_MB_echeance_depassee` | Fonction SQL | Socle N0–N2 (SQL `public` · dupliqué J2) | `base-de-donnees/objets/00-filtres.sql` | (echeance date, jour date) |
| `PF-J1N-0735` | `FUNC_MB_moyenne_mensuelle` | Fonction SQL | Socle N0–N2 (SQL `public` · dupliqué J2) | `base-de-donnees/objets/00-regles.sql` | (montant bigint, cadence text) |
| `PF-J1N-0736` | `FUNC_MB_parts` | Fonction SQL | Socle N0–N2 (SQL `public` · dupliqué J2) | `base-de-donnees/objets/02-lectures.sql` | (profil text, jour date) |
| `PF-J1N-0737` | `FUNC_MB_plafonds` | Fonction SQL | Socle N0–N2 (SQL `public` · dupliqué J2) | `base-de-donnees/objets/01-relations.sql` | (profil text) |
| `PF-J1N-0738` | `FUNC_MB_recurrence_active` | Fonction SQL | Socle N0–N2 (SQL `public` · dupliqué J2) | `base-de-donnees/objets/00-filtres.sql` | (annulee date, fin date, jour date) |
| `PF-J1N-0739` | `FUNC_MB_recurrence_annulee` | Fonction SQL | Socle N0–N2 (SQL `public` · dupliqué J2) | `base-de-donnees/objets/00-filtres.sql` | (annulee date) |
| `PF-J1N-0740` | `FUNC_MB_recurrences` | Fonction SQL | Socle N0–N2 (SQL `public` · dupliqué J2) | `base-de-donnees/objets/02-lectures.sql` | (profil text, jour date) |
| `PF-J1N-0741` | `FUNC_MB_ref_poste` | Fonction SQL | Socle N0–N2 (SQL `public` · dupliqué J2) | `base-de-donnees/objets/00-regles.sql` | (poste text, standard text) |
| `PF-J1N-0742` | `FUNC_MP_cout_projet` | Fonction SQL | Socle N0–N2 (SQL `public` · dupliqué J2) | `base-de-donnees/objets/00-regles.sql` | (sens text, reel bigint) |
| `PF-J1N-0743` | `FUNC_MP_demandes` | Fonction SQL | Socle N0–N2 (SQL `public` · dupliqué J2) | `base-de-donnees/objets/02-lectures.sql` | (profil text, jour date) |
| `PF-J1N-0744` | `FUNC_MP_depassements` | Fonction SQL | Socle N0–N2 (SQL `public` · dupliqué J2) | `base-de-donnees/objets/02-lectures.sql` | (profil text, jour date) |
| `PF-J1N-0745` | `FUNC_MP_imputations` | Fonction SQL | Socle N0–N2 (SQL `public` · dupliqué J2) | `base-de-donnees/objets/01-relations.sql` | (profil text) |
| `PF-J1N-0746` | `FUNC_MP_mouvement_valide` | Fonction SQL | Socle N0–N2 (SQL `public` · dupliqué J2) | `base-de-donnees/objets/00-filtres.sql` | (statut text, role text, sens text, comptable date, realisee date, enveloppe bigint, attribution date, gain_independant boolean) |
| `PF-J1N-0747` | `FUNC_MP_projets` | Fonction SQL | Socle N0–N2 (SQL `public` · dupliqué J2) | `base-de-donnees/objets/02-lectures.sql` | (profil text, jour date) |
| `PF-J1N-0748` | `FUNC_MP_reglements_projets` | Fonction SQL | Socle N0–N2 (SQL `public` · dupliqué J2) | `base-de-donnees/objets/02-lectures.sql` | (profil text, jour date) |
| `PF-J1N-0749` | `FUNC_MP_source_financement` | Fonction SQL | Socle N0–N2 (SQL `public` · dupliqué J2) | `base-de-donnees/objets/00-regles.sql` | (source text, prevue text, source_budget text) |
| `PF-J1N-0750` | `FUNC_MP_taches` | Fonction SQL | Socle N0–N2 (SQL `public` · dupliqué J2) | `base-de-donnees/objets/02-lectures.sql` | (profil text, jour date) |
| `PF-J1N-0751` | `FUNC_MQ_calendrier` | Fonction SQL | Socle N0–N2 (SQL `public` · dupliqué J2) | `base-de-donnees/objets/02-lectures.sql` | (profil text, jour date) |
| `PF-J1N-0752` | `FUNC_MQ_date_imputation` | Fonction SQL | Socle N0–N2 (SQL `public` · dupliqué J2) | `base-de-donnees/objets/00-regles.sql` | (comptable date, realisee date) |
| `PF-J1N-0753` | `FUNC_MQ_ecart` | Fonction SQL | Socle N0–N2 (SQL `public` · dupliqué J2) | `base-de-donnees/objets/00-regles.sql` | (statut text, reel bigint, prevu bigint) |
| `PF-J1N-0754` | `FUNC_MQ_flux_jour` | Fonction SQL | Socle N0–N2 (SQL `public` · dupliqué J2) | `base-de-donnees/objets/01-relations.sql` | (profil text) |
| `PF-J1N-0755` | `FUNC_MQ_montant_affiche` | Fonction SQL | Socle N0–N2 (SQL `public` · dupliqué J2) | `base-de-donnees/objets/00-regles.sql` | (statut text, reel bigint, prevu bigint) |
| `PF-J1N-0756` | `FUNC_MQ_mouvements` | Fonction SQL | Socle N0–N2 (SQL `public` · dupliqué J2) | `base-de-donnees/objets/02-lectures.sql` | (profil text, jour date) |
| `PF-J1N-0757` | `FUNC_MQ_tresorerie` | Fonction SQL | Socle N0–N2 (SQL `public` · dupliqué J2) | `base-de-donnees/objets/00-regles.sql` | (statut text, sens text, reel bigint) |
| `PF-J1N-0758` | `FUNC_PT_actifs` | Fonction SQL | Socle N0–N2 (SQL `public` · dupliqué J2) | `base-de-donnees/objets/02-lectures.sql` | (profil text, jour date) |
| `PF-J1N-0759` | `FUNC_PT_capitalisations` | Fonction SQL | Socle N0–N2 (SQL `public` · dupliqué J2) | `base-de-donnees/objets/02-lectures.sql` | (profil text, jour date) |
| `PF-J1N-0760` | `FUNC_PT_detail` | Fonction SQL | Socle N0–N2 (SQL `public` · dupliqué J2) | `base-de-donnees/objets/02-lectures.sql` | (profil text, jour date) |
| `PF-J1N-0761` | `FUNC_PT_objectif_visible` | Fonction SQL | Socle N0–N2 (SQL `public` · dupliqué J2) | `base-de-donnees/objets/00-filtres.sql` | (retire boolean) |
| `PF-J1N-0762` | `FUNC_PT_objectifs` | Fonction SQL | Socle N0–N2 (SQL `public` · dupliqué J2) | `base-de-donnees/objets/02-lectures.sql` | (profil text, jour date) |
| `PF-J1N-0763` | `FUNC_PT_patrimoine` | Fonction SQL | Socle N0–N2 (SQL `public` · dupliqué J2) | `base-de-donnees/objets/02-lectures.sql` | (profil text, jour date) |
| `PF-J1N-0764` | `FUNC_CL_decision_active` | Fonction SQL (filtre état) | Socle N0–N2 (SQL `public` · dupliqué J2) | `base-de-donnees/objets/00-filtres.sql` | Déclarée via M_PROC_synchroniser_filtre_etat |
| `PF-J1N-0765` | `FUNC_FN_demande_ouverte` | Fonction SQL (filtre état) | Socle N0–N2 (SQL `public` · dupliqué J2) | `base-de-donnees/objets/00-filtres.sql` | Déclarée via M_PROC_synchroniser_filtre_etat |
| `PF-J1N-0766` | `FUNC_FN_depassement_accorde` | Fonction SQL (filtre état) | Socle N0–N2 (SQL `public` · dupliqué J2) | `base-de-donnees/objets/00-filtres.sql` | Déclarée via M_PROC_synchroniser_filtre_etat |
| `PF-J1N-0767` | `FUNC_FN_depassement_en_attente` | Fonction SQL (filtre état) | Socle N0–N2 (SQL `public` · dupliqué J2) | `base-de-donnees/objets/00-filtres.sql` | Déclarée via M_PROC_synchroniser_filtre_etat |
| `PF-J1N-0768` | `FUNC_FN_depassement_engage` | Fonction SQL (filtre état) | Socle N0–N2 (SQL `public` · dupliqué J2) | `base-de-donnees/objets/00-filtres.sql` | Déclarée via M_PROC_synchroniser_filtre_etat |
| `PF-J1N-0769` | `FUNC_FN_depassement_facture` | Fonction SQL (filtre état) | Socle N0–N2 (SQL `public` · dupliqué J2) | `base-de-donnees/objets/00-filtres.sql` | Déclarée via M_PROC_synchroniser_filtre_etat |
| `PF-J1N-0770` | `FUNC_FN_enveloppe_active` | Fonction SQL (filtre état) | Socle N0–N2 (SQL `public` · dupliqué J2) | `base-de-donnees/objets/00-filtres.sql` | Déclarée via M_PROC_synchroniser_filtre_etat |
| `PF-J1N-0771` | `FUNC_FN_enveloppe_arretee` | Fonction SQL (filtre état) | Socle N0–N2 (SQL `public` · dupliqué J2) | `base-de-donnees/objets/00-filtres.sql` | Déclarée via M_PROC_synchroniser_filtre_etat |
| `PF-J1N-0772` | `FUNC_FN_source_multiple` | Fonction SQL (filtre état) | Socle N0–N2 (SQL `public` · dupliqué J2) | `base-de-donnees/objets/00-filtres.sql` | Déclarée via M_PROC_synchroniser_filtre_etat |
| `PF-J1N-0773` | `FUNC_MB_budget_de_projet` | Fonction SQL (filtre état) | Socle N0–N2 (SQL `public` · dupliqué J2) | `base-de-donnees/objets/00-filtres.sql` | Déclarée via M_PROC_synchroniser_filtre_etat |
| `PF-J1N-0774` | `FUNC_MB_plafond_actif` | Fonction SQL (filtre état) | Socle N0–N2 (SQL `public` · dupliqué J2) | `base-de-donnees/objets/00-filtres.sql` | Déclarée via M_PROC_synchroniser_filtre_etat |
| `PF-J1N-0775` | `FUNC_MP_tache_terminee` | Fonction SQL (filtre état) | Socle N0–N2 (SQL `public` · dupliqué J2) | `base-de-donnees/objets/00-filtres.sql` | Déclarée via M_PROC_synchroniser_filtre_etat |
| `PF-J1N-0776` | `FUNC_MQ_mouvement_annule` | Fonction SQL (filtre état) | Socle N0–N2 (SQL `public` · dupliqué J2) | `base-de-donnees/objets/00-filtres.sql` | Déclarée via M_PROC_synchroniser_filtre_etat |
| `PF-J1N-0777` | `FUNC_MQ_mouvement_compte` | Fonction SQL (filtre état) | Socle N0–N2 (SQL `public` · dupliqué J2) | `base-de-donnees/objets/00-filtres.sql` | Déclarée via M_PROC_synchroniser_filtre_etat |
| `PF-J1N-0778` | `FUNC_MQ_mouvement_regle` | Fonction SQL (filtre état) | Socle N0–N2 (SQL `public` · dupliqué J2) | `base-de-donnees/objets/00-filtres.sql` | Déclarée via M_PROC_synchroniser_filtre_etat |
| `PF-J1N-0779` | `PROC_CL_clotures` | Procédure SQL (calcul générée) | Socle N0–N2 (SQL `public` · dupliqué J2) | `base-de-donnees/objets/02-lectures.sql` | Section CL · traitement clotures |
| `PF-J1N-0780` | `PROC_CL_cycles` | Procédure SQL (calcul générée) | Socle N0–N2 (SQL `public` · dupliqué J2) | `base-de-donnees/objets/02-lectures.sql` | Section CL · traitement cycles |
| `PF-J1N-0781` | `PROC_CL_flux_cycle` | Procédure SQL (calcul générée) | Socle N0–N2 (SQL `public` · dupliqué J2) | `base-de-donnees/objets/02-lectures.sql` | Section CL · traitement flux_cycle |
| `PF-J1N-0782` | `PROC_CL_resultats` | Procédure SQL (calcul générée) | Socle N0–N2 (SQL `public` · dupliqué J2) | `base-de-donnees/objets/02-lectures.sql` | Section CL · traitement resultats |
| `PF-J1N-0783` | `PROC_MB_parts` | Procédure SQL (calcul générée) | Socle N0–N2 (SQL `public` · dupliqué J2) | `base-de-donnees/objets/02-lectures.sql` | Section MB · traitement parts |
| `PF-J1N-0784` | `PROC_MB_recurrences` | Procédure SQL (calcul générée) | Socle N0–N2 (SQL `public` · dupliqué J2) | `base-de-donnees/objets/02-lectures.sql` | Section MB · traitement recurrences |
| `PF-J1N-0785` | `PROC_MP_demandes` | Procédure SQL (calcul générée) | Socle N0–N2 (SQL `public` · dupliqué J2) | `base-de-donnees/objets/02-lectures.sql` | Section MP · traitement demandes |
| `PF-J1N-0786` | `PROC_MP_depassements` | Procédure SQL (calcul générée) | Socle N0–N2 (SQL `public` · dupliqué J2) | `base-de-donnees/objets/02-lectures.sql` | Section MP · traitement depassements |
| `PF-J1N-0787` | `PROC_MP_projets` | Procédure SQL (calcul générée) | Socle N0–N2 (SQL `public` · dupliqué J2) | `base-de-donnees/objets/02-lectures.sql` | Section MP · traitement projets |
| `PF-J1N-0788` | `PROC_MP_reglements_projets` | Procédure SQL (calcul générée) | Socle N0–N2 (SQL `public` · dupliqué J2) | `base-de-donnees/objets/02-lectures.sql` | Section MP · traitement reglements_projets |
| `PF-J1N-0789` | `PROC_MP_taches` | Procédure SQL (calcul générée) | Socle N0–N2 (SQL `public` · dupliqué J2) | `base-de-donnees/objets/02-lectures.sql` | Section MP · traitement taches |
| `PF-J1N-0790` | `PROC_MQ_calendrier` | Procédure SQL (calcul générée) | Socle N0–N2 (SQL `public` · dupliqué J2) | `base-de-donnees/objets/02-lectures.sql` | Section MQ · traitement calendrier |
| `PF-J1N-0791` | `PROC_MQ_mouvements` | Procédure SQL (calcul générée) | Socle N0–N2 (SQL `public` · dupliqué J2) | `base-de-donnees/objets/02-lectures.sql` | Section MQ · traitement mouvements |
| `PF-J1N-0792` | `PROC_PT_actifs` | Procédure SQL (calcul générée) | Socle N0–N2 (SQL `public` · dupliqué J2) | `base-de-donnees/objets/02-lectures.sql` | Section PT · traitement actifs |
| `PF-J1N-0793` | `PROC_PT_capitalisations` | Procédure SQL (calcul générée) | Socle N0–N2 (SQL `public` · dupliqué J2) | `base-de-donnees/objets/02-lectures.sql` | Section PT · traitement capitalisations |
| `PF-J1N-0794` | `PROC_PT_detail` | Procédure SQL (calcul générée) | Socle N0–N2 (SQL `public` · dupliqué J2) | `base-de-donnees/objets/02-lectures.sql` | Section PT · traitement detail |
| `PF-J1N-0795` | `PROC_PT_objectifs` | Procédure SQL (calcul générée) | Socle N0–N2 (SQL `public` · dupliqué J2) | `base-de-donnees/objets/02-lectures.sql` | Section PT · traitement objectifs |
| `PF-J1N-0796` | `PROC_PT_patrimoine` | Procédure SQL (calcul générée) | Socle N0–N2 (SQL `public` · dupliqué J2) | `base-de-donnees/objets/02-lectures.sql` | Section PT · traitement patrimoine |
