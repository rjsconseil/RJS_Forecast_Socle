# Étude d’architecture complète — Vision fonctionnelle et technique, de la base PostgreSQL jusqu’aux présentations

> **Document de référence vivant — Version 2.0**
> **Date de publication** : 18 décembre 2026
> **Périmètre audité** : dépôt `RJS_Forecast_Socle` sur la branche `main` au commit `81c2481` (post-PR #207), vérifié contre la base locale PostgreSQL `rjs_forecast` (`version_code = 72aec9b0ac9c6b9e9065ac82161d9d0e1c231984f90afb90bd8338123c7871b6`, `aJour: true`) et les 3 instantanés contractuels livrés.
> **Méthode** : synthèse fonctionnelle originale à partir de l’ensemble du corpus métier, croisée systématiquement avec l’inspection directe du code SQL, Node.js et Angular et avec nos propres mesures en lecture seule (`READ ONLY` + `ROLLBACK`). Aucun document existant n’est recopié.
> **Destinataires** : le propriétaire du produit (Roosevelt), tout développeur et tout agent IA intervenant sur les évolutions futures du site.

## Historique des versions et archives

| Version | Date | Statut | Emplacement | Évolutions majeures |
|---|---|---|---|---|
| **v2.0** | 2026-12-18 | **Active (référence)** | `docs/ETUDE-ARCHITECTURE-COMPLETE-BASE-A-PRESENTATION.md` | Refonte intégrale à **double vue fonctionnelle et technique** sur **4 niveaux de lecture** ; vision métier exhaustive (Projet de vie, comptabilité, financement, PRINCE2, moteurs transverses) ; **6 chaînes verticales de bout en bout** ; anatomie complète des `20` fichiers SQL, des `18` extensions (`22` fournisseurs), des `36` métriques et `23` variables ; reconnaissance fidèle de la **spécialisation par copie** de `bpm/` ; benchmarks `READ ONLY` mesurés ; 9 écarts de réalignement et manuel normatif complet. |
| **v1.0** | 2026-12-18 | Archivée | `docs/archives/etude-architecture/ETUDE-ARCHITECTURE-COMPLETE-BASE-A-PRESENTATION-v1.0.md` | Première refonte technique ascendante/descendante (`578` lignes) avec premier benchmark `READ ONLY` des `27` procédures et premier inventaire des écarts code/doc, encore trop synthétique sur le fonctionnement métier et les chaînes verticales. |

---

## Guide des quatre niveaux de lecture

Ce document est conçu pour être lu à **quatre profondeurs complémentaires** selon le besoin du lecteur :

| Niveau | Public / Usage | Ce qu’on y maîtrise | Où lire en priorité |
|---|---|---|---|
| **Niveau 1 · Stratégique & métier** | Comprendre *pourquoi* l’application existe, sa philosophie financière, ses 5 domaines propriétaires et ce qu’un utilisateur vit au quotidien. | Projet de vie unique, cycle mensuel glissant, comptabilité réelle, enveloppes vs dépenses, patrimoine, parcours BPM-Astra vs Mon Projet de Vie. | [Partie 1](#partie-1--vision-fonctionnelle-complète-de-lapplication) |
| **Niveau 2 · Architecture en couches & flux** | Visualiser *comment* chaque geste utilisateur traverse les 5 couches (Base → Noyau → Middlewares → BPM/API → Présentations) sans casser l’isolation. | Cartographie quantifiée des couches, 6 chaînes verticales complètes de bout en bout, rôle des sections en base et spécialisation des interfaces. | [Partie 2](#partie-2--étude-technique-générale-ascendante-et-chaînes-verticales-de-bout-en-bout) et [Partie 5](#partie-5--axe-3--étude-descendante-des-liens-entre-couches) |
| **Niveau 3 · Mécanique interne & patterns** | Maîtriser les choix d’ingénierie structurants pour coder juste du premier coup. | Bascule des calculs en SQL, réinstallation vierge systématique, pattern `PROC_*` à empreinte MD5 (`entrees`/`total`/`enregistrer`), formules dynamiques, 18 extensions, copie souveraine de `bpm/`. | [Partie 3](#partie-3--axe-1--bascule-des-calculs-en-base-postgresql-et-installation-vierge-systématique), [Partie 4](#partie-4--axe-2--architecture-en-couches-centrée-sur-les-sections-et-pattern-procédures-à-empreinte) et [Partie 5](#partie-5--axe-3--étude-descendante-des-liens-entre-couches) |
| **Niveau 4 · Mesures, réalignement & gouvernance** | Auditer la performance réelle, corriger les dérives code/doc et livrer chaque évolution sans régression (CI GitHub + synchronisation Mac). | Benchmarks 5 passes médianes des 27 procédures + 12 lectures `SELECT`, goulots mesurés (66,4 % empreinte, 13–26 lots/GET), 9 écarts factuels, arbre de décision et checklist complète de livraison. | [Section 4.4](#44-mesures-réelles-en-conditions-de-production-locale-benchmark-read-only-5-passes) et [Partie 6](#partie-6--comparaisons-croisées-réalignement-et-manuel-normatif-dévolution) |

---

## Sommaire

1. [Partie 1 · Vision fonctionnelle complète de l’application](#partie-1--vision-fonctionnelle-complète-de-lapplication)
   - [1.1 La philosophie du « Projet de vie » et les sept principes fondateurs](#11-la-philosophie-du--projet-de-vie--et-les-sept-principes-fondateurs)
   - [1.2 Les cinq sections propriétaires et leurs neuf flux vitaux](#12-les-cinq-sections-propriétaires-et-leurs-neuf-flux-vitaux)
   - [1.3 La comptabilité du projet de vie : budget, cycle, clôture et patrimoine](#13-la-comptabilité-du-projet-de-vie--budget-cycle-clôture-et-patrimoine)
   - [1.4 Le financement des projets de la vie et les applications autonomes PRINCE2](#14-le-financement-des-projets-de-la-vie-et-les-applications-autonomes-prince2)
   - [1.5 Les moteurs transverses fonctionnels et les deux expériences utilisateur](#15-les-moteurs-transverses-fonctionnels-et-les-deux-expériences-utilisateur)
2. [Partie 2 · Étude technique générale ascendante et chaînes verticales de bout en bout](#partie-2--étude-technique-générale-ascendante-et-chaînes-verticales-de-bout-en-bout)
   - [2.1 Panoramique des cinq couches et métriques réelles vérifiées](#21-panoramique-des-cinq-couches-et-métriques-réelles-vérifiées)
   - [2.2 Lecture ascendante détaillée : de PostgreSQL jusqu’aux présentations Angular](#22-lecture-ascendante-détaillée--de-postgresql-jusquaux-présentations-angular)
   - [2.3 Six chaînes verticales fonctionnelles et techniques complètes de bout en bout](#23-six-chaînes-verticales-fonctionnelles-et-techniques-complètes-de-bout-en-bout)
3. [Partie 3 · Axe 1 — Bascule des calculs en base PostgreSQL et installation vierge systématique](#partie-3--axe-1--bascule-des-calculs-en-base-postgresql-et-installation-vierge-systématique)
   - [3.1 Bilan chiffré de la bascule : 5 863 lignes de SQL, un seul calcul résiduel en JS](#31-bilan-chiffré-de-la-bascule--5-863-lignes-de-sql-un-seul-calcul-résiduel-en-js)
   - [3.2 Ce que la bascule en base apporte concrètement au métier et à la fiabilité](#32-ce-que-la-bascule-en-base-apporte-concrètement-au-métier-et-à-la-fiabilité)
   - [3.3 Le modèle « installation vierge + rechargement systématique » de bout en bout](#33-le-modèle--installation-vierge--rechargement-systématique--de-bout-en-bout)
   - [3.4 Validation continue en CI GitHub Actions et discipline de synchronisation sur Mac](#34-validation-continue-en-ci-github-actions-et-discipline-de-synchronisation-sur-mac)
   - [3.5 Points de vigilance et coûts maîtrisés de cette discipline](#35-points-de-vigilance-et-coûts-maîtrisés-de-cette-discipline)
4. [Partie 4 · Axe 2 — Architecture en couches centrée sur les sections et pattern Procédures à empreinte](#partie-4--axe-2--architecture-en-couches-centrée-sur-les-sections-et-pattern-procédures-à-empreinte)
   - [4.1 La base comme réplique des sections métier : séparation de propriété, combinaison en interface](#41-la-base-comme-réplique-des-sections-métier--séparation-de-propriété-combinaison-en-interface)
   - [4.2 Articulation des couches autour de ce cœur et point d’accès unique PostgreSQL](#42-articulation-des-couches-autour-de-ce-cœur-et-point-daccès-unique-postgresql)
   - [4.3 Anatomie complète du pattern Procédures à empreinte / cache résultat](#43-anatomie-complète-du-pattern-procédures-à-empreinte--cache-résultat)
   - [4.4 Mesures réelles en conditions de production locale (benchmark READ ONLY 5 passes)](#44-mesures-réelles-en-conditions-de-production-locale-benchmark-read-only-5-passes)
   - [4.5 Verdict technique et règles de conception à suivre dans les évolutions](#45-verdict-technique-et-règles-de-conception-à-suivre-dans-les-évolutions)
5. [Partie 5 · Axe 3 — Étude descendante des liens entre couches](#partie-5--axe-3--étude-descendante-des-liens-entre-couches)
   - [5.1 Cartographie descendante complète, de l’écran jusqu’au socle PostgreSQL](#51-cartographie-descendante-complète-de-lécran-jusquau-socle-postgresql)
   - [5.2 Couche Présentations : BPM-Astra (historique) vs Mon Projet de Vie (active)](#52-couche-présentations--bpm-astra-historique-vs-mon-projet-de-vie-active)
   - [5.3 Le rôle exact de bpm/ : spécialisation par copie assumée et constat réel de divergence](#53-le-rôle-exact-de-bpm--spécialisation-par-copie-assumée-et-constat-réel-de-divergence)
   - [5.4 Comment standardiser connexion API vs présentation pure sans jamais brider la spécialisation](#54-comment-standardiser-connexion-api-vs-présentation-pure-sans-jamais-brider-la-spécialisation)
   - [5.5 Liens descendants intermédiaires : Front ↔ API/SSE ↔ Modules ↔ Noyau ↔ Base](#55-liens-descendants-intermédiaires--front--apisse--modules--noyau--base)
6. [Partie 6 · Comparaisons croisées, réalignement et manuel normatif d’évolution](#partie-6--comparaisons-croisées-réalignement-et-manuel-normatif-dévolution)
   - [6.1 Comparaisons croisées de ce qui est comparable](#61-comparaisons-croisées-de-ce-qui-est-comparable)
   - [6.2 Les neuf écarts factuels entre la documentation existante et le code réel](#62-les-neuf-écarts-factuels-entre-la-documentation-existante-et-le-code-réel)
   - [6.3 Manuel normatif : où placer chaque évolution et les dix invariants absolus](#63-manuel-normatif--où-placer-chaque-évolution-et-les-dix-invariants-absolus)
   - [6.4 Protocole complet de livraison : code, base vierge, tests, CI, PR et Mac](#64-protocole-complet-de-livraison--code-base-vierge-tests-ci-pr-et-mac)

---

# Partie 1 · Vision fonctionnelle complète de l’application

Avant d’analyser une seule table SQL ou une seule route HTTP, il est indispensable de maîtriser le **système de pensée métier** de RJS Forecast. La force remarquable de ce projet vient précisément de ce que son architecture logicielle ne découle pas d’une mode technique, mais d’une **modélisation rigoureuse de la vie financière et des projets d’une personne ou d’une organisation**.

## 1.1 La philosophie du « Projet de vie » et les sept principes fondateurs

RJS Forecast ne modélise pas un « gestionnaire de comptes bancaires » classique, mais un **système de pilotage du Projet de vie** (*Business / Budget & Project Management* — **BPM**).

Dans cette vision, la vie d’un utilisateur est elle-même le **projet racine unique** qui englobe tout le reste :
- Il possède un **Budget de vie** (`MB_budgets` de rôle `life`) rythmé par un **Cycle** périodique calé sur un jour d’ancrage choisi (souvent le jour de versement du salaire ou du revenu principal, par exemple le 28 du mois) plutôt que sur le mois civil arbitraire du 1er au 31.
- Il accumule un **Patrimoine** unique (`PT_patrimoines`), alimenté exclusivement par la capitalisation des résultats réels de chaque cycle clôturé (qu’ils soient excédentaires, nuls ou déficitaires) et entamé uniquement par des projets explicitement financés hors cycle sur ce patrimoine.
- Il fait naître des **Projets de la vie** (`MP_core_projects` reliés à un `MB_budgets` de rôle `standard`), c’est-à-dire tout ce qui sort de la routine quotidienne (travaux, voyage, formation, achat majeur, création d’activité, mariage…), chacun découpé en **Tâches** (`MP_tasks`), encadré par une **Enveloppe** et ventilé en **Parts de tâches**.

Sept principes métier absolus gouvernent toute l’application — et chacun se traduit directement par des contraintes SQL, des gardes backend et des tests automatisés :

| # | Principe fonctionnel | Signification pour l’utilisateur | Traduction technique directe |
|---|---|---|---|
| **P1** | **Unité du Projet de vie** | Chaque utilisateur possède un et un seul triplet indivisible : 1 Projet de vie racine + 1 Budget de vie + 1 Patrimoine, reliés par 1 composition BPM et 1 cycle. | Composition atomique `initialUserBundle` (`api/src/modules/bpm/extensions.mjs`) + contraintes `CHECK` et `UNIQUE` en base. |
| **P2** | **Aucune donnée inventée** | Si un stock d’ouverture, un objectif ou un cycle n’est pas renseigné, le site affiche « inconnu / à renseigner », jamais `0 €` par défaut. Les suggestions de départ sont des libellés sans montant. | Valeurs `NULL` propagées jusqu’aux métriques (`variables.mjs` : `guarded()` retourne `value: null`), jamais coercées en zéro. |
| **P3** | **Vérité de la date réelle** | Un flux ne compte dans le résultat d’un cycle qu’une fois **réellement réglé** (et jamais dans le futur, règle C03) ; une échéance réglée en avance compte dans le cycle où elle a été payée/reçue, jamais deux fois. | `FUNC_MQ_mouvement_regle`, `realizedDateOf()` (`FUTURE_REALIZATION`), métriques distinctes `bpm.soldeAttendu` vs `bpm.soldeAvecAvances`. |
| **P4** | **Réserver n’est pas dépenser** | Attribuer une enveloppe à un projet, accorder une part à une tâche ou autoriser un dépassement sont des **réservations de moyens** : elles ne prélèvent jamais un centime sur le cycle ni sur le patrimoine. Seul un règlement validé consomme l’argent. | `MB_budgets.allocationCents` / `taskSharesCents` / `MP_project_overruns` restent hors `MQ_operations` ; seules les lignes de `VIEW_MP_imputations` impactent cycle ou patrimoine. |
| **P5** | **Un seul accord par tâche** | Une tâche reçoit au maximum une part d’enveloppe active à la fois. Pour modifier le montant accordé, on retire d’abord l’accord existant avant d’en accorder un nouveau : aucun cumul caché ni double comptage. | Garde `assertNoAccord` (`ONE_ACCORD_PER_TASK` dans `api/src/modules/budget/funding-commands.mjs`). |
| **P6** | **Clôture irréversible et capitalisation unique** | Le résultat d’un cycle ne rejoint le patrimoine qu’au moment de la clôture, une seule fois, sous forme d’une capitalisation datée. Une fois clos, un cycle fige son bilan, ses plafonds et son épargne visée ; ses dates sont verrouillées. | `finalizeClosing` atomique dans `api/src/modules/bpm/closing.mjs` + `CL_closures.bilan` / `capsCents` figés relus tels quels par `12-bilans.sql` + garde `operationGuard`. |
| **P7** | **Neutralité des calculs réglables** | Chaque formule, agrégat, seuil ou libellé métier est centralisé, lisible en français dans Réglages et surchargé de façon traçable — jamais dupliqué silencieusement dans un écran. | `PARAM_formules` (`104` formules), `PARAM_reglages` (`496` réglages), `shared/calc/formula-sql.mjs`, RJSF Texte Management (`shared/rjsf-texte/moteur.mjs`). |

## 1.2 Les cinq sections propriétaires et leurs neuf flux vitaux

Fonctionnellement, le domaine de RJS Forecast est découpé en **cinq sections propriétaires** (`web/src/app/platform/sections.ts` et `docs/sections/`). Une règle d’architecture cardinale sépare :
- **La propriété des données** (qui appartient toujours à une et une seule section — répliquée par les préfixes de tables PostgreSQL),
- **La combinaison en interface** (où un même écran, comme *Mon quotidien* ou *Clôture du cycle*, marie librement les lectures des cinq sections).

```mermaid
flowchart LR
  subgraph S_MB["Mon budget (MB_)"]
    MB_DESC["Budgets vie & projets\nRécurrences · Postes · Plafonds\nCatégories · Objectif excédent"]
  end

  subgraph S_MP["Mes projets (MP_ & AA_MP_)"]
    MP_DESC["Projets de la vie · Tâches\nEnveloppes · Parts · Demandes\nDépassements · Dossiers PRINCE2"]
  end

  subgraph S_MQ["Mon quotidien (MQ_)"]
    MQ_DESC["Saisie & règlement des opérations\nEntrées · Charges · Échéances\nImputation cycle ou patrimoine"]
  end

  subgraph S_CL["Cycles (CL_)"]
    CL_DESC["Compositions BPM · Horloge\nPériodes ID_CYCLE · Clôtures\nBilans figés · Météo"]
  end

  subgraph S_PT["Patrimoine (PT_)"]
    PT_DESC["Stock d'ouverture figé\nCapitalisations · Patrimoine visé\nObjectifs datés · Projection"]
  end

  S_MB -->|"1. Récurrences et échéances générées"| S_MQ
  S_MB -->|"2. Plafonds et natures surveillés"| S_MQ
  S_MP -->|"3. Enveloppes, parts et demandes"| S_MB
  S_MQ -->|"4. Règlements validés (imputés cycle)"| S_CL
  S_MQ -->|"5. Règlements validés (imputés patrimoine)"| S_PT
  S_MB -->|"6. Enveloppes financées hors cycle"| S_PT
  S_CL -->|"7. Clôture : résultat signé capitalisé"| S_PT
  S_CL -->|"8. Verrou de clôture et périodes figées"| S_MQ
  S_PT -->|"9. Projections et couverture d'objectifs"| S_CL
```

Le tableau suivant synthétise la responsabilité fonctionnelle exacte de chaque section et son ancrage technique immédiat :

| Section | Rôle fonctionnel | Préfixe SQL | Module(s) backend | Ce qu’elle possède en propre | Ce qu’elle sert aux autres |
|---|---|---|---|---|---|
| **Mes projets** | Sortir de la routine : structurer, chiffrer, financer et exécuter les projets de la vie (jusqu’au cadre PRINCE2). | `MP_` + `AA_MP_` | `core` (N1), `budget` (financement), `applications` (PRINCE2) | Projets noyau, tâches (heures prévues/passées), demandes de part, dépassements, 18 tables PRINCE2 (`9` catalogues + `9` instances). | Règlements de tâches à imputer ; décisions de financement à arbitrer en clôture ; progression des projets sur la page de pilotage. |
| **Mon budget** | Poser le cadre financier récurrent et les limites de chaque cycle. | `MB_` | `budget` (N2) | Budgets (`life` et `standard`), définitions récurrentes, postes personnels, catégories de dépenses, plafonds par poste, objectif d’excédent. | Échéances projetées sur 3 ans (`FUNC_MB_echeances`), moyennes mensuelles récurrentes, consommation des plafonds (`FUNC_MB_postes`). |
| **Mon quotidien** | Enregistrer et régler les mouvements réels au fil de l’eau. | `MQ_` | `budget` (`operations.mjs`) + `bpm` (`life.mjs`, `meteo.mjs`) | Toutes les opérations (`MQ_operations`) — prévues, réglées, annulées, reportées — qu’elles viennent du budget de vie ou d’une tâche de projet. | Flux réels qui alimentent les sommes de période (`FUNC_MB_sommes_periodes`), le registre, les bilans et les prélèvements patrimoine. |
| **Cycles** | Découper le temps en périodes cohérentes, clôturer proprement et archiver l’histoire. | `CL_` | `cycle` (N2 tech) + `bpm` (N3) | Compositions BPM, liaisons de cycle (jour d’ancrage, plan de report), périodes nommées (`ID_CYCLE`), clôtures et bilans figés. | Fenêtres de dates de tout le site, verrous de clôture (`CYCLE_IN_CLOSING` / `CYCLE_AWAITING_CLOSURE`), historique des bilans et météo. |
| **Patrimoine** | Donner la finalité long terme : mesurer l’accumulation, fixer un cap et projeter les grands objectifs datés. | `PT_` | `patrimoine` (N2) | Fiche Patrimoine (stock d’ouverture figé, patrimoine visé), capitalisations issues des clôtures, objectifs datés (`PT_life_goals`) et projections. | Point de départ du cycle, patrimoine à date, couverture des objectifs datés et capacité d’absorption des projets financés hors cycle. |

## 1.3 La comptabilité du projet de vie : budget, cycle, clôture et patrimoine

La comptabilité interne de RJS Forecast repose sur une précision remarquable qui évite les deux pièges classiques des outils financiers personnels : le double comptage et le mélange entre prévision et réalisé.

### L’horloge cyclique et l’identifiant `ID_CYCLE`
Un cycle mensuel est défini par un **jour d’ancrage** (`anchorDay`, entre 1 et 31, borné aux jours réels du mois pour février/avril/etc.) et une **date de début** (`startDate`). Tant qu’aucune période n’est close, ces deux valeurs restent modifiables ; **dès la première clôture, elles sont figées** afin que l’historique ne glisse jamais. Chaque période porte une clé `AAAA-MM` et un identifiant lisible `MMMAA_NNNNN` (ex. `AVR26_00001`), généré par `api/src/modules/bpm/cycle-ids.mjs` et indexé dans `CL_cycles`.

### Prévision, réalisé, écart et avance
Chaque flux passe par un cycle d’états rigoureux dans `MQ_operations` (ou virtuellement depuis `MB_recurrences` via `FUNC_MB_echeances`) :
- **Prévu (`planned`)** : compte dans le budget initial (`bpm.revenusPrevus`, `bpm.chargesPrevues`) et dans le « reste à recevoir / à payer » (`bpm.resteARecevoir`, `bpm.resteAPayer`) tant qu’il n’est pas réglé ni tombé dans une période déjà close (auquel cas son statut devient `unrealized` — non réalisé, exclu du solde du cycle clos).
- **Réglé (`realized`)** : une fois réglé à une `realizedDate <= today()`, il quitte le « reste » et entre dans `bpm.revenus` ou `bpm.charges` du cycle qui contient sa `realizedDate`. L’écart (`realizedAmountCents - amountCents`) est conservé pour analyser la dérive entre prévu et réel.
- **Réglé d’avance** : si une échéance prévue en mai est payée le 25 avril (cycle d’avril), elle compte dans le « Dépensé » d’avril, et **pas une seconde fois** en mai. En revanche, la page de mai affiche `bpm.recuAvance` / `bpm.payeAvance` et calcule `bpm.soldeAvecAvances` pour expliquer sans faux positif pourquoi le solde apparent de mai est décalé (`advanceExplains()` dans `api/src/modules/bpm/life.mjs:142-149`).

### Les trois natures de charges et les plafonds auto-initialisés
Pour aider l’utilisateur à lire sa structure de dépenses, `FUNC_MB_lignes_reglees` (`12-bilans.sql:62-66`) et `FUNC_CL_vie_natures` (`14-projet-de-vie.sql:148-271`) classent toute charge réglée ou prévue en trois natures :
1. **`indispensable`** : charge du budget de vie dont le poste figure dans le réglage administré `bpm.chargesIndispensables` (loyer, énergie, alimentation de base, assurances…).
2. **`courante`** : toute autre charge du budget de vie (loisirs, sorties, achats courants).
3. **`projet`** : toute charge validée issue d’un projet de la vie financé sur le cycle.

Les **postes de dépense** associent un catalogue standard filtré par type d’utilisateur (`budget.centresStandards` dans `PARAM_reglages`) et les fiches personnelles de l’utilisateur (`MB_cost_centers`). Un poste retiré mais encore référencé par des opérations anciennes reste visible sous le libellé `<nom> (retiré)` (`connu = false`) pour que les sommes historiques restent toujours exactes (`16-postes.sql:60-74`).

Chaque poste de charge peut porter un **plafond par cycle** (`MB_budgets.capsCents`). Son comportement obéit à une règle d’auto-initialisation très fine (`api/src/modules/budget/structure.mjs:32-53`) :
- À la création d’une première charge récurrente sur un poste, son plafond est initialisé automatiquement au total des entrées types mensuelles (`bpm.entreesType`, lu via l’extension `recurringIncomeCents`).
- S’il n’y a pas encore d’entrée récurrente positive, la référence du poste est placée en attente dans `pendingCapRefs` jusqu’à la première entrée positive.
- Si l’utilisateur supprime volontairement un plafond, sa référence est mémorisée dans `removedCapRefs` afin de **ne jamais être recréée automatiquement** lors d’ajouts ultérieurs.
- Enfin, à chaque clôture, les plafonds en vigueur sont **copiés dans `CL_closures.capsCents`** : consulter un ancien bilan ou un ancien mois utilise `periodCapCents` (plafond figé de l’époque), jamais le plafond actuel modifié des mois plus tard (`16-postes.sql:83`).

### Le parcours de clôture et ses deux verrous
Tant que la période courante n’est pas achevée (`phase = 'running'`), l’écran *Clôture du cycle* est un **tableau de suivi en temps réel** qui classe tous les événements attendus du cycle en **4 groupes** (`FUNC_CL_cloture_points`, `13-cloture.sql`) :
1. **Entrées reçues** (`income`) ;
2. **Charges réglées** (`charges`) ;
3. **Flux des projets imputés au cycle** (`projects`) ;
4. **Décisions de financement** (`decisions` : demandes de parts et demandes de dépassement).

Dès que le dernier jour d’une période non close est dépassé (`periodEnd < jour`), le cycle passe en **`phase = 'to_close'`** et active deux gardes automatiques (si le réglage `bpm.verrouCycleSuivant` est actif) :
- **`CYCLE_IN_CLOSING`** : la liste des points du cycle terminé est figée (on ne peut plus y injecter de nouvelles prévisions ; on y valide, écarte ou reporte ce qui existait, tout en conservant le droit de saisir une dépense/entrée déjà réellement effectuée).
- **`CYCLE_AWAITING_CLOSURE`** : les prévisions sur le cycle suivant attendent la clôture du cycle terminé.

Les points ouverts non bloquants peuvent être **reportés** vers un cycle ultérieur dans la fenêtre configurée par `seuil.report.cycles` ; si un report cible un cycle qui se termine entre-temps, SQL le détecte automatiquement (`13-cloture.sql:118-123`) et rouvre le point. À **100 % des points traités** (clos ou reportés) et **0 contrôle bloquant en échec** (`api/src/modules/bpm/closing-checks.mjs`), la commande `finalizeClosing` exécute en **une seule transaction atomique** :
1. L’enregistrement de la clôture `CL_closures` avec son **bilan JSONB figé**, ses **plafonds figés**, son **épargne visée figée**, le cliché des **actions du cycle** et les **contrôles validés** ;
2. La création d’une unique **capitalisation** dans `PT_capitalizations` portant le résultat signé `bpm.resultatPeriode` ;
3. La matérialisation des échéances reportées au 1er jour de leur cycle cible (avec traçabilité `carriedFrom` / `carriedTo`) ;
4. La levée immédiate du verrou de clôture.

### Les deux chiffres du Patrimoine (et l’absence absolue de double comptage)
Le Patrimoine distingue avec une rigueur comptable stricte deux lectures complémentaires (`api/src/modules/bpm/metrics.mjs:59-64`) :
- **`bpm.patrimoineConstitue` (« Point de départ du cycle »)** = `stockOuverture + resultatsCapitalises - projets.prelevementsAvant`. C’est la photographie au dernier jour du cycle précédent clos, avant tout événement du cycle consulté.
- **`bpm.patrimoineDisponible` (« Patrimoine à date »)** = `stockOuverture + resultatsCapitalises - projets.prelevementsCumules`. Il reflète immédiatement les dépenses/recettes validées des projets financés **par le patrimoine** jusqu’à la fin de la période (ou aujourd’hui), **sans jamais inclure le résultat du cycle en cours** (qui n’entrera qu’à la clôture).
- **`bpm.patrimoineFinPeriode` (« Patrimoine après la clôture »)** = `patrimoineConstitue + resultatPeriode - prelevementsProjets`.

Le stock d’ouverture (`openingStockCents`) et sa date (`openingDate`) sont protégés par le mécanisme de **champs figés** (`api/src/socle/champs-figes.mjs`) : une fois renseignés, ils ne se modifient plus par erreur depuis un formulaire courant, mais uniquement via une commande explicite de correction tracée (`corrigerChampFige`).

## 1.4 Le financement des projets de la vie et les applications autonomes PRINCE2

### La chaîne complète du financement d’un projet de la vie
Un projet de la vie (`MP_core_projects` relié à un `MB_budgets` de rôle `standard` ayant `parentBudgetId = budgetVie.id`) vit selon une machine à états financière très précise :

1. **Avant attribution (`regime = false`, état `unallocated`)** : le projet existe avec ses tâches ; des opérations peuvent déjà être préparées, mais le régime de contrôle d’enveloppe n’est pas encore ouvert.
2. **Attribution de l’enveloppe (`allocateProjectBudget`)** : fixe `allocationCents` (> 0), `allocationDate = today()` et la source par défaut `fundingSource` (`'cycle'` ou `'patrimoine'`). Dès qu’un premier règlement validé a été imputé sur l’enveloppe, la source par défaut du projet est **verrouillée** (`fundingSourceLocked = true` : changer de source déplacerait rétroactivement des dépenses entre cycle et patrimoine ; la source reste néanmoins surchargeable mouvement par mouvement).
3. **Ventilation par tâche (`requestTaskBudget` / `decideTaskBudget` / `setTaskShare` / `releaseTaskShare`)** :
   - Chaque tâche reçoit au plus **une part** dans `MB_budgets.taskSharesCents[taskId]`.
   - Si une demande de part (`MP_task_budget_requests`) rentre dans le disponible du plafond (`requestOverCeilingCents <= 0`), elle est accordée immédiatement (`approved`).
   - Si elle dépasse le plafond (`allocationCents + approvedOverrunCents`), elle passe en statut **`awaiting-life`** et crée automatiquement une demande de **dépassement** (`MP_project_overruns`, `reason = 'ventilation'`) pour le seul montant manquant — en attente d’arbitrage par le budget de vie (une seule demande de dépassement `pending` par projet à la fois).
4. **Suivi du budget restant d’une tâche (`FUNC_MP_financement_taches`, `10-financement.sql:209-296`)** :
   - Le projet choisit entre deux modes de calcul du coût du travail (`taskCostMode`) :
     - **`time-left` (défaut)** : `resteSelonLeTemps` = `(heuresPrevues - heuresPassees) / heuresPrevues * part`. Le budget restant d’une tâche reflète l’avancement en **temps** et passe en négatif en cas de dépassement d’heures !
     - **`time-spent`** : `coutDuTempsPasse` = `tauxHoraire * heuresPassees`.
   - En parallèle et indépendamment, les achats réels suivent la trésorerie de la tâche (`cashRemainingCents = part - paye`) et son équivalent en heures (`purchaseEquivalentHours = heuresPrevues * paye / part`).
5. **Règlement et double imputation (`createOperation` / `realizeOperation` / `settleOccurrence`)** :
   - Toute dépense ou recette de tâche possède deux dates et une source : sa `realizedDate` (paiement réel), sa `accountingDate >= realizedDate` (validation/imputation comptable dans le projet de vie) et sa `fundingSource` (`cycle` ou `patrimoine`).
   - Un règlement validé déclenche la garde `settlementGuard`, qui relit **`FUNC_MP_financement_reglements` dans le brouillon transactionnel** : si le règlement dépasse la part de la tâche ou le plafond du projet (sans option `fund: true`), la transaction est annulée par `ROLLBACK` avec un refus structuré proposant le financement dans le même geste.
6. **Facturation des dépassements (`billProjectOverruns`)** : les dépassements accordés (`approved`) sont consolidés dans `allocationCents` à leur `billingDate` (fin de cycle) et passent en `billed`, relevant définitivement le plancher de l’enveloppe.
7. **Abandon et reprise (`abandonProject` / `resumeProject`)** : abandonner un projet ramène l’enveloppe au nécessaire (`projets.enveloppeApresAbandon`), puis la fonction fenêtre SQL `FUNC_MP_financement_abandon` (`10-financement.sql:301-316`) conserve uniquement les plus anciens dépassements accordés nécessaires pour couvrir le déjà payé, réduit le dernier conservé au strict besoin (`trimmed = true`) et annule les suivants (`cancelled = true`), libérant ainsi le disponible du projet de vie (`releasedByAbandonCents`).

### Les trois niveaux d’applications et l’application autonome PRINCE2 (« Mes projets »)
L’architecture fonctionnelle distingue trois étages d’applications (`docs/sections/README.md` et `docs/APPLICATIONS.md`) :
1. **Le Grand noyau** (`web/src/app/platform/grand-noyau.ts`, mode `socle`) : identité utilisateur, contexte de recette, horloge, RJSF Texte, SSE, navigation, thèmes.
2. **Les fonctionnalités de section** (`web/src/app/sections/<section>/fonctionnalites/`, sans écran, mode `application`) : par exemple `web/src/app/sections/projets/fonctionnalites/prince2.ts`, qui expose en données pures les **7 thèmes**, les **7 processus** (`SU`, `DP`, `IP`, `CS`, `MP`, `SB`, `CP`), les **29 livrables de management** et les registres de PRINCE2 (6e édition).
3. **Les applications autonomes ou hybrides** (`web/src/app/sections/<section>/application/`, adossées au module backend `applications`) : la première est l’application **Mes projets (PRINCE2)**, dotée de **18 `kinds` Object Management** :
   - **9 tables catalogues de référence en lecture seule (`AA_MP_ref_*`)** : thèmes, processus, activités, livrables, rôles, principes, liaisons thème-processus, processus-livrable et règles d’instanciation ;
   - **9 tables d’instance par projet utilisateur (`AA_MP_*`)** : dossiers, rôles, étapes, produits, livrables, risques, problèmes, qualité, journal — enrichies par 3 vues SQL dédiées (`VIEW_MP_dossiers`, `VIEW_MP_qualite`, `VIEW_MP_livrables` dans `base-de-donnees/objets/04-application-projets.sql`) et provisionnées en une commande `aa.mes-projets.provision`.

## 1.5 Les moteurs transverses fonctionnels et les deux expériences utilisateur

Quatre moteurs transverses donnent à l’application sa souplesse sans jamais casser la cohérence :

1. **Réglages et Formules vivantes (`administration` + `web/src/app/reglages/`)** :
   - **649 paramètres administrés** (`496` stockés comme réglages simples dans `PARAM_reglages`, les autres structurés dans leurs tables dédiées comme `PARAM_formules` ou les calendriers), versionnés avec droit d’édition, historique, clichés (snapshots) restaurables et surcharge par profil.
   - **104 formules métier** dans `PARAM_formules` (104 d’origine, 0 surchargée aujourd’hui sur le Mac, dont **58** activement évaluées en SQL dans `base-de-donnees/objets/*.sql` et les autres dans les métriques/agrégats), écrites dans une syntaxe française lisible (`pourcentage(bpm.resultatPeriode, bpm.revenus)`), compilées en SQL sûr par `shared/calc/formula-sql.mjs` et stockées dans la colonne `sql` de `PARAM_formules`.
2. **RJSF Texte Management (`shared/rjsf-texte/moteur.mjs` + `api/src/socle/rjsf-texte/`)** :
   - Centralise l’ensemble des textes de l’application (25 374 lignes de catalogues JSON dans `api/src/socle/rjsf-texte/`) avec **trous typés** (`{terme:TS_*|forme}`, `{accord:...}`, `{reste|montant}`, `{nom:...}`, `{liste:...}`), résolus sur un moteur pur partagé entre serveur et navigateur.
   - Supporte un mécanisme de **forks par interface** (`contenus/<id>/`, sélectionné via l’en-tête HTTP `X-Interface`) permettant à *Mon Projet de Vie* d’adopter un vocabulaire plus naturel et pédagogique que *BPM-Astra* sur les mêmes clés métier, avec traçabilité sur 9 origines possibles.
3. **Calendrier multi-instances (`calendar` + `web/src/app/calendar/`)** :
   - Moteur générique (`<rjs-calendar-space calendar="budgetPatrimoine" />`) qui expose 3 instances nommées (`budgetPatrimoine`, `noyau`, `patrimoine`) assemblées par les extensions `calendarDefaults` (fournie par `core`, `patrimoine`, `bpm`) et `calendarSources` (fournie par `bpm`), configurables dans `/admin/calendriers` (sources disponibles/affichées, accès, contrôles verrouillables, densité, indicateurs au survol). Il constitue la **source unique des dates d’événements** aussi bien pour les vues calendaires que pour la Météo financière (`api/src/modules/bpm/meteo.mjs`) et le volet « Échéances à traiter » (`api/src/modules/bpm/life.mjs:64`).
4. **Météo financière (`api/src/modules/bpm/meteo.mjs`) et Parcours guidé (`api/src/modules/bpm/parcours.mjs`)** :
   - La **Météo** synthétise l’état de santé immédiat (solde prévu, retards, plafonds, horizon 7 jours / horizon configurable, tendances sur les derniers cycles clos, objectifs datés à venir).
   - Le **Parcours du cycle** (`parcoursOf`) évalue serveur les **5 étapes** (`preparer`, `vivre`, `projets`, `cloturer`, `patrimoine`), attribue à chacune un état (`a-faire`, `a-surveiller`, `a-jour`), un compteur et une phrase RJSF Texte, et calcule la `prochaine` étape prioritaire selon l’ordre immuable `cloturer → preparer → vivre → projets → patrimoine` (repli sur `vivre` quand tout est à jour).

### Deux expériences utilisateur sur le même moteur BPM
- **BPM-Astra (`/bpm-astra`, historique gelée)** organise l’application par **5 sections métier** (*Mon quotidien*, *Mes projets*, *Mon budget*, *Patrimoine*, *Cycles*) dans lesquelles les applications autonomes (comme PRINCE2) s’inscrivent directement. Elle est conservée comme témoin de référence mais n’est plus maintenue fonctionnellement.
- **Mon Projet de Vie (`/mon-projet-de-vie`, présentation active)** renverse la perspective pour suivre le **rythme naturel de l’utilisateur** : une page centrale **« Mon quotidien »** entourée des **5 étapes numérotées du cycle** (*1. Préparer le cycle*, *2. Vivre le cycle*, *3. Mener mes projets*, *4. Clôturer le cycle*, *5. Faire grandir le patrimoine*), structurées en **3 rubriques de menu** (*Quotidien*, *Projets*, *Cycles*), enrichies de **ponts chiffrés inter-étapes** (`mpvPonts`), de **fenêtres de création universelles** (`MpvActions` : raccourcis `D`, `E`, `P`, `T`, `O` depuis n’importe quel écran) et d’un bandeau de progression piloté directement par le backend.

---

# Partie 2 · Étude technique générale ascendante et chaînes verticales de bout en bout

## 2.1 Panoramique des cinq couches et métriques réelles vérifiées

L’architecture technique suit une **pyramide de dépendance stricte** à cinq niveaux (numérotés `Base`, `N0`, `N1`, `N2`, `N3`, `Présentations`). Les dépendances directes ne descendent **jamais** de bas en haut : lorsqu’une couche basse doit interroger ou laisser réagir une couche haute (ex. le noyau `core` demandant l’enrichissement financier d’un projet, ou `budget` vérifiant un verrou de clôture), elle passe exclusivement par le registre d’**extensions** (`socle.registry.extensions(nom)`) ou par une **composition** (`socle.registry.composition(nom)`).

```mermaid
flowchart TB
  subgraph L5["Couche 5 · Présentations Angular (web/src/app/ — 684 fichiers · 119 837 L)"]
    direction LR
    MPV["Mon Projet de Vie\n217 f · 34 405 L\n(copie bpm/ 178 f + 39 f propres)"]
    ASTRA["BPM-Astra (historique)\n14 f · 1 510 L\n+ bpm/ partagé 178 f · 31 513 L"]
    SEC_FRONT["Sections & Apps autonomes\n43 f · 4 712 L (PRINCE2)"]
    TRANS_FRONT["Transverses Front\ncore · calendar · reglages · plan · admin\n232 f · 47 697 L"]
  end

  subgraph L4["Couche 4 · Contrat HTTP additif & Temps réel SSE"]
    HTTP["198 routes HTTP (188 modules + 10 socle)\n39 contrats écriture · X-User-Id · X-Interface · X-Request-Key"]
    SSE["SSE /api/changes · PG LISTEN/NOTIFY (multi-instances)"]
  end

  subgraph L3["Couche 3 · Module applicatif BPM (N3 — api/src/modules/bpm/)"]
    BPM_MOD["36 métriques · 7 variables · 24 lectures · 12 commandes\n81 routes · 10 extensions fournies · 1 composition (initialUserBundle)"]
  end

  subgraph L2["Couche 2 · Middlewares N2 (api/src/modules/)"]
    direction LR
    M_MET["Métiers : budget (27 cmd, 11 lec, 13 vars)\npatrimoine (4 cmd, 2 lec, 3 vars)"]
    M_TECH["Technique : cycle (dates, périodes)"]
    M_TRANS["Transverses : calendar · navigation\napplications (PRINCE2, 18 kinds)"]
  end

  subgraph L1["Couche 1 · Noyau transverse (N1) & Socle technique (N0)"]
    direction LR
    CORE["N1 core : projets & tâches (2 kinds, 2 lec, 3+ cmd)"]
    SOCLE["N0 socle (64 f · 34 155 L) : Object Management · Store\nMoteur formules · RJSF Texte · users · administration"]
    SHARED["shared/ (11 f · 1 053 L) : formula-sql.mjs · contracts.d.mts · rjsf-texte"]
  end

  subgraph L0["Couche 0 · Base PostgreSQL rjs_forecast (seul moteur de persistance)"]
    PG["109 tables · 24 vues · 121 fonctions · 33 procédures · 177 index · 0 trigger\n20 fichiers SQL (5 863 L) · 39 lectures nommées · 22 garanties CHECK\nPoint d'entrée unique runtime : api/src/socle/data/engines/sgbd.mjs"]
  end

  MPV --> HTTP
  ASTRA --> HTTP
  SEC_FRONT --> HTTP
  TRANS_FRONT --> HTTP
  MPV -.-> SSE
  ASTRA -.-> SSE
  HTTP --> BPM_MOD
  HTTP --> M_MET
  HTTP --> M_TRANS
  HTTP --> SOCLE
  BPM_MOD --> M_MET
  BPM_MOD --> M_TRANS
  BPM_MOD --> CORE
  M_MET --> M_TECH
  M_MET --> CORE
  M_TRANS --> CORE
  CORE --> SOCLE
  SOCLE --> SHARED
  SOCLE --> PG
  PG -.->|"LISTEN/NOTIFY"| SSE
```

### Tableau de synthèse des volumes mesurés (18 décembre 2026)

| Couche | Périmètre dépôt | Mesures vérifiées directement dans le code et la base |
|---|---|---|
| **Base PostgreSQL** | `base-de-donnees/` + live `rjs_forecast` | `20` fichiers SQL (`5 863` lignes), `109` tables (`43` collections `PARAM_tables`, `12` `PARAM_*`, `54` `<SEC>_{ent,res}_*`), `24` vues, `121` fonctions en `pg_proc` (`120` cataloguées + `outils."FUNC_version_code"()`), `33` procédures (`27` traitement + `3` lots + `3` `outils`), `177` index, `0` trigger, `22/22` `CHECK`, `39` lectures nommées (`27` `CALL` + `12` `SELECT`), `18 Mo`, `0` orphelin. |
| **Partagé (`shared/`)** | `shared/` | `11` fichiers, `1 053` lignes (dont `shared/calc/formula-sql.mjs`, `shared/api/contracts.d.mts`, `shared/rjsf-texte/moteur.mjs`). |
| **Socle N0** | `api/src/socle/` | `64` fichiers, `34 155` lignes (`~8 781` L JS exécutable + `25 374` L JSON RJSF Texte). **1 seul fichier importe `pg`** dans tout `api/src/` : `api/src/socle/data/engines/sgbd.mjs`. |
| **Modules N0–N3** | `api/src/modules/` | `11` modules (`76` fichiers, `13 451` lignes), `63` `om.command()` nominatives + `5` dynamiques (`core`, `calendar`, `applications`), **18 extensions distinctes (`22` fournisseurs)** + **1 composition** (`initialUserBundle`), `649` paramètres (`496` `PARAM_reglages`), `104` formules (`58` appelées en SQL), `36` métriques (`bpm.*`), `23` variables, `198` routes HTTP (`188` modules + `10` socle). |
| **Frontend Angular** | `web/src/app/` | `684` fichiers hors specs (`119 837` lignes) : `bpm/` (`178` f / `31 513` L), `mon-projet-de-vie/` (`217` f / `34 405` L = copie `bpm/` `178` f + `39` f propres `2 892` L), `astra/` (`14` f / `1 510` L), `sections/` (`43` f / `4 712` L), `calendar/` (`49` f / `9 430` L), `core/` (`26` f / `9 168` L), `reglages/` (`36` f / `6 578` L), `presentation/` (`28` f / `5 135` L), `plan/` (`20` f / `4 025` L), `navigation/` (`19` f / `3 255` L), `shared/` (`19` f / `3 169` L), `admin/` (`7` f / `1 799` L), `platform/` (`10` f / `850` L). |
| **Gouvernance & Tests** | `api/test/`, `web/`, `e2e/`, `scripts/`, `api/test/contrat/` | `92` fichiers tests API (`node --test`), `176` specs Angular (`vitest`), `13` suites E2E (`Playwright`), `34` scripts d’outillage, `3` instantanés de contrat (`api/test/contrat/interface-site.json` = `334` exports, `api/test/contrat/routes-api.json` = `198` routes, `api/test/contrat/ecritures-api.json` = `39` écritures). |

## 2.2 Lecture ascendante détaillée : de PostgreSQL jusqu’aux présentations Angular

### Couche 0 · Base PostgreSQL (`base-de-donnees/`)
La base n’est plus un simple stockage passif : c’est le **cœur de calcul et d’intégrité** de toute la plateforme.
- **Organisation par préfixes de section** : `SY_` (système/utilisateurs/sessions/journal/clichés), `MP_` (projets/tâches/financement), `MB_` (budgets/récurrences/postes/catégories), `PT_` (patrimoine/capitalisations/objectifs), `CL_` (compositions/liaisons/périodes/clôtures), `MQ_` (opérations du quotidien), `AA_MP_` (18 tables PRINCE2), `PARAM_` (12 tables de méta-catalogue, formules, réglages, textes, exécutions de procédures) et le schéma technique `outils` (fonctions d’empreinte, verrou, compilation dynamique de formules, contrôle d’écriture et `FUNC_version_code()`).
- **Contrat d’installation déclarative** : les tables métier sont créées depuis le schéma descriptif (`base-de-donnees/installation/installer.mjs` combinant `base-de-donnees/schema/tables-de-base.mjs` et `base-de-donnees/schema/declarations.mjs`), puis **20 scripts SQL ordonnés (`00` à `18`)** posent filtres, règles, relations, compilateur de formules, 39 lectures nommées, vues PRINCE2, 22 contrôles `CHECK`, échéancier, cycles, mécanique des procédures, réglages, et les 9 domaines de calcul (`10-financement` à `18-reglements-cycles`).
- **Zéro DDL au démarrage serveur** : le serveur Node vérifie au boot que la base est à la version exacte du code (`outils."FUNC_version_code"()`) et refuse silencieusement toute dérive sans jamais exécuter de `CREATE TABLE` ou `ALTER TABLE` à la volée.

### Couche 1 · Partagé (`shared/`), Socle N0 (`api/src/socle/`) et Noyau transverse N1 (`core`)
- **`shared/`** garantit l’isomorphisme sur trois pièces critiques : la compilation sûre des formules métier vers SQL (`shared/calc/formula-sql.mjs`), le moteur de résolution de phrases à trous RJSF Texte (`shared/rjsf-texte/moteur.mjs`) et le contrat TypeScript partagé (`shared/api/contracts.d.mts`).
- **Object Management (`api/src/socle/object-management/`)** est le **point de passage obligatoire de toute mutation**. Chaque écriture passe par `om.command(nom, ctx, input, fn, opts)` qui garantit dans une même unité atomique :
  1. Contrôle d’idempotence via `X-Request-Key` (rejeu sûr sans doublon sur création) ;
  2. Contrôle d’appartenance utilisateur (`om.owned`) et de concurrence optimiste (`om.checkRevision`) ;
  3. Construction d’un **brouillon transactionnel en base** (`BEGIN` … écritures … **relecture possible des calculs SQL dans le brouillon** … gardes … `COMMIT` ou `ROLLBACK`) ;
  4. Mise à jour des révisions, journalisation de provenance (`provenance`, `lastChange`), audit (`SY_events`) et émission de l’événement temps réel SSE (`PG NOTIFY` après `COMMIT`).
- **Moteur de lectures nommées (`api/src/socle/data/lectures.mjs`)** : avant d’exécuter un handler HTTP `GET`, il identifie quels lots SQL (`39` lectures déclarées par les modules `core`, `budget`, `patrimoine`, `bpm`) servent cette route, appelle les `CALL PROC_*` ou `SELECT` correspondants, et attache leurs résultats typés à `state` pour que les middlewares consomment `socle.lecture(state, nom)` en mémoire sans aucune requête SQL ad hoc.
- **Noyau transverse `core` (N1)** : gère uniquement deux `kinds` (`coreProject` `prj_*`, `task` `tsk_*`) et deux lectures (`projects`, `tasks`). Il ignore totalement ce qu’est un budget, un cycle ou un patrimoine : ces couches supérieures enrichissent ses vues via `coreProjectContext` et `taskContext`, protègent ses déplacements via `taskMoveGuard` et réagissent aux changements d’état de tâche via `onTaskStatusChange`.

### Couche 2 · Middlewares N2 (`api/src/modules/`)
Les 6 middlewares de niveau 2 se répartissent exactement selon la taxonomie voulue :

| Catégorie | Module | Dépendances | `kinds` possédés | Lectures SQL | Variables | Commandes principales |
|---|---|---|---|---|---|---|
| **Technique** | `cycle` | aucune | `0` | `0` | `0` | Bibliothèque pure de calcul de périodes, bornes d’ancrage et validations de cycle. |
| **Métier** | `budget` | `users`, `core`, `cycle` | `7` (`budget`, `costCenter`, `chargeCategory`, `operation`, `recurrence`, `projectOverrun`, `taskBudgetRequest`) | `11` | `13` | `27` commandes : opérations, récurrences, plafonds/postes/catégories, tout le cycle de vie du financement des projets (enveloppes, parts, demandes, dépassements, facturation, abandon/reprise). |
| **Métier** | `patrimoine` | `users`, `core`, `cycle` | `3` (`patrimoine`, `capitalization`, `lifeGoal`) | `2` | `3` | `4` commandes : fiche Patrimoine (hors champs figés), CRUD objectifs datés, projection financière. |
| **Transverse** | `calendar` | `users` | `1` (`calendarPreference`) | `0` | `0` | Agrégation d’événements par instance nommée (`budgetPatrimoine`, `noyau`, `patrimoine`) via `calendarDefaults` + `calendarSources`, préférences utilisateur. |
| **Transverse** | `navigation` | aucune | `0` | `0` | `0` | Configuration administrée de l’arborescence de navigation (`configureNavigation`). |
| **Transverse** | `applications` | `users`, `core` | `18` (`9` `mpRef*` + `9` `mp*`) | `0` (`3` vues SQL) | `0` | Moteur générique d’applications autonomes, actuellement instancié pour PRINCE2 (`aa.mes-projets.{provision,create,update}`). |

Les **18 extensions** (et leurs **22 fournisseurs**) constituent le véritable « bus de contrats inversés » du backend :

| Extension | Consommateur | Fournisseur(s) | Rôle fonctionnel & technique |
|---|---|---|---|
| `coreProjectContext` | `core` | `bpm`, `budget`, `patrimoine` | Enrichit un projet noyau (enveloppe, branches, patrimoine lié, parcours autorisés). |
| `taskContext` | `core` | `bpm` | Qualifie une tâche (`lifeProjectTask`, `branchTask`, `standalone`) et dérive son `budgetId`. |
| `taskMoveGuard` | `core` | `budget` | Empêche de déplacer une tâche qui porte déjà des charges/parts vers un autre projet. |
| `onTaskStatusChange` | `core` | `budget` | Déclenche automatiquement les effets budgétaires (ex. retour de part inutilisée) à la fin d’une tâche. |
| `onCoreProjectChange` | `core` | `budget` | Synchronise le nom/cycle de vie du budget standard quand son projet noyau évolue. |
| `operationGuard` | `budget` | `bpm`, `budget` | Bloque toute écriture dans une période close ou en clôture (`CYCLE_IN_CLOSING` / `CYCLE_AWAITING_CLOSURE`). |
| `recurrenceGuard` | `budget` | `bpm` | Protège les définitions récurrentes touchant un cycle clos ou en attente de clôture. |
| `settlementGuard` | `budget` | `budget` | Relit `FUNC_MP_financement_reglements` dans le brouillon pour bloquer un règlement hors part/plafond (sauf `fund: true`). |
| `fundingPeriod` | `budget` | `bpm` | Résout la période cyclique d’une date pour fixer la `billingDate` d’un dépassement approuvé. |
| `recurringIncomeCents` | `budget` | `bpm` | Fournit `bpm.entreesType` (formule réglable) pour l’auto-initialisation des plafonds. |
| `rootHolders` | `budget` | `patrimoine` | Signale les objets tenant un projet noyau pour racine afin d’interdire sa suppression/réaffectation. |
| `lifeAnchor` | `patrimoine` | `budget` | Relie le patrimoine à son budget de vie principal. |
| `champsFiges` | `socle` | `patrimoine` | Déclare `openingStock` et `openingDate` comme champs figés après première saisie. |
| `calendarDefaults` | `calendar` | `core`, `patrimoine`, `bpm` | Déclare les configurations nominales des 3 instances de calendrier. |
| `calendarSources` | `calendar` | `bpm` | Alimente les sources d’événements métier (opérations, récurrences, fins de cycle, capitalisations, décisions, objectifs). |
| `metricContext` | `administration` | `bpm` | Construit le contexte d’évaluation des 36 métriques pour l’aperçu et le contrôle dans Réglages. |
| `compteDuUser` | `administration` | `users` | Résout le compte/profil pour les droits et réglages par profil. |
| `userSummary` | `users` | `bpm` | Enrichit la fiche utilisateur avec son statut de projet de vie et de cycle. |

S’y ajoute **1 composition** : `initialUserBundle` (fournie par `bpm`, appelée par `users` dans `createUser` et `register`), qui crée atomiquement le Projet de vie racine, le Budget de vie, le Patrimoine, la composition BPM et la liaison de cycle.

### Couche 3 · Module applicatif BPM (N3 — `api/src/modules/bpm/`) et Contrat HTTP/SSE
BPM est le **chef d’orchestre applicatif** de niveau 3. Il possède **4 `kinds`** (`bpmComposition`, `cycleLink`, `cyclePeriod`, `closure`), déclare **24 lectures SQL**, **7 variables** propres (complétant les `13` de `budget` et `3` de `patrimoine` = **23 variables**) et l’intégralité des **36 métriques administrées (`bpm.*`)** réparties en 6 groupes (*Période* `12`, *Budget initial* `9`, *Budget récurrent* `3`, *Plafonds* `2`, *Projets de la vie* `4`, *Patrimoine* `6`).

Il expose **81 des 198 routes HTTP** du serveur (`40,9 %` de la surface API), les `117` autres se répartissant entre `administration` (`43`), `budget` (`17`), `core` (`12`), `object-management` (`11`), `socle HTTP` (`10`), `applications` (`8`), `calendar` (`6`), `users` (`4`), `navigation` (`3`), `patrimoine` (`2`) et `cycle` (`1`).

Sur le canal temps réel (`/api/changes`), toute commande committée émet un événement léger vers les clients abonnés via `PG LISTEN/NOTIFY` (`api/src/socle/data/engines/sgbd.mjs` → `engine.subscribeChanges` dans `api/src/http.mjs`), permettant le fonctionnement **multi-instances** sans état partagé en RAM (avec plafonds configurables `SOCLE_MAX_SSE` / `SOCLE_MAX_SSE_PER_USER` et fermeture automatique lors d’une révocation de session).

#### Catalogue complet des 36 métriques administrées (`bpm.*`) et de leurs 23 variables sources

Toutes les valeurs financières affichées dans BPM-Astra et Mon Projet de Vie descendent exclusivement des **36 métriques** déclarées dans `api/src/modules/bpm/metrics.mjs` (évaluées par le moteur de formules sur les **23 variables** de `budget`, `patrimoine` et `bpm`) :

| Groupe | Métriques (`bpm.*`) | Formule nominale | Rôle fonctionnel & variables sources utilisées |
|---|---|---|---|
| **Période** (`12`) | `bpm.revenus` · `bpm.charges` · `bpm.revenusProjets` · `bpm.chargesProjets` · `bpm.resultatPeriode` · `bpm.resteARecevoir` · `bpm.resteAPayer` · `bpm.soldeAttendu` · `bpm.recuAvance` · `bpm.payeAvance` · `bpm.soldeAvecAvances` · `bpm.tauxEpargne` | `revenusRealises + projets.revenusRegles` ; `chargesRealisees + projets.chargesReglees` ; `revenus - charges` ; `resultatPeriode + resteARecevoir - resteAPayer` ; `soldeAttendu + recuAvance - payeAvance` ; `pourcentage(resultatPeriode, revenus)` | Synthèse vivante du cycle (réalisé à date réelle, flux projets imputés cycle, reste attendu, avances sans double comptage, résultat capitalisable à la clôture). S’appuie sur `budget.revenusRealises`, `budget.chargesRealisees`, `budget.resteARecevoir`, `budget.resteAPayer`, `budget.revenusAnticipes`, `budget.chargesAnticipees`, `projets.revenusRegles`, `projets.chargesReglees`. |
| **Budget initial** (`9`) | `bpm.revenusPrevus` · `bpm.chargesPrevues` · `bpm.resultatPrevu` · `bpm.ecartResultat` · `bpm.engageBudgetVie` · `bpm.resteBudgetVie` · `bpm.nonEngageBudgetVie` · `bpm.chargesHorsParts` · `bpm.consommationCharges` | `revenusPrevus - chargesPrevues` ; `soldeAttendu - resultatPrevu` ; `chargesPrevues + chargesProjets` ; `revenusPrevus - charges` ; `revenusPrevus - engageBudgetVie` ; `charges - chargesProjets` ; `pourcentage(chargesRealisees, chargesPrevues)` | Référence prévisionnelle initiale du cycle et mesure d’écart par rapport au budget de départ. S’appuie sur `budget.revenusPrevus` et `budget.chargesPrevues`. |
| **Budget récurrent** (`3`) | `bpm.entreesType` · `bpm.chargesType` · `bpm.soldeType` | `budget.entreesMensuelles` ; `budget.chargesMensuelles` ; `entreesType - chargesType` | Rythme mensuel structurel (moyenne des récurrences actives). `bpm.entreesType` sert également de valeur d’auto-initialisation des plafonds via l’extension `recurringIncomeCents`. |
| **Plafonds** (`2`) | `bpm.plafondsTotal` · `bpm.plafondsEngage` | `plafonds.total` ; `plafonds.engage` | Somme des plafonds de la période (figés à la clôture si cycle clos) et consommation `payé + à payer` sur ces postes plafonnés. |
| **Projets de la vie** (`4`) | `bpm.enveloppes` · `bpm.partsAccordees` · `bpm.aRepartir` · `bpm.regleEnveloppes` | `projets.enveloppes` ; `projets.partsAccordees` ; `max(enveloppes - partsAccordees, 0)` ; `projets.regleEnveloppes` | Pilotage global des moyens réservés aux projets de la vie (enveloppes, ventilation par tâche, disponible à ventiler et réalisé sur enveloppes). |
| **Patrimoine** (`6`) | `bpm.patrimoineConstitue` · `bpm.patrimoineDisponible` · `bpm.patrimoineFinPeriode` · `bpm.prelevementsProjets` · `bpm.progressionObjectif` · `bpm.resteObjectif` | `stockOuverture + resultatsCapitalises - prelevementsAvant` ; `stockOuverture + resultatsCapitalises - prelevementsCumules` ; `patrimoineConstitue + resultatPeriode - prelevementsProjets` ; `pourcentage(patrimoineDisponible, objectif)` ; `max(objectif - patrimoineDisponible, 0)` | Séparation stricte entre point de départ du cycle, patrimoine immédiat à date (intégrant les dépenses projets hors cycle mais jamais le résultat en cours) et projection après clôture. S’appuie sur `patrimoine.stockOuverture`, `patrimoine.resultatsCapitalises`, `patrimoine.objectif`, `projets.prelevementsAvant`, `projets.prelevementsCumules`, `projets.prelevementsPatrimoine`. |

### Couche 4 · Présentations Angular (`web/src/app/`)
L’application front est une SPA Angular standalone (`OnPush`, Signals, `bpmLoader`, `BpmRefresh`) articulée autour de :
- **Le socle front (`platform/`, `core/`, `shared/`, `plan/`, `navigation/`)** : transport HTTP (`ApiService`, injection des en-têtes `X-User-Id`, `X-Interface`, `X-Request-Key`), flux SSE relié à `BpmRefresh`, tuyau `TextePipe` / `texteDuSite`, formatage monétaire/dates, coquille et plan du site.
- **Les modules transverses front (`calendar/`, `reglages/`, `presentation/`, `admin/`, `sections/`)** : calendrier réutilisable, interface complète d’administration des 649 paramètres/formules/textes, thème et applications autonomes.
- **Le bloc `bpm/` et les présentations spécialisées (`astra/` et `mon-projet-de-vie/`)** : détaillés en profondeur dans la [Partie 5](#partie-5--axe-3--étude-descendante-des-liens-entre-couches).

## 2.3 Six chaînes verticales fonctionnelles et techniques complètes de bout en bout

Pour ancrer concrètement cette architecture dans le réel, voici six parcours clés tracés intégralement de l’action utilisateur jusqu’aux tables PostgreSQL et retour.

### Chaîne 1 · Création d’un utilisateur et naissance atomique du Projet de vie
- **Geste fonctionnel** : création d’un compte (inscription ou création par l’administrateur) en précisant le type de profil (particulier, indépendant, couple…).
- **Traversée technique** :
  1. **Écran** → `POST /api/users` ou `POST /api/auth/register` (`X-Request-Key` anti-doublon).
  2. **`users` (N0)** → `om.command('createUser' | 'register', ...)` crée `SY_users` (+ `SY_credentials`), puis appelle `socle.registry.composition('initialUserBundle')`.
  3. **`api/src/modules/bpm/extensions.mjs` (N3)** crée dans **la même transaction PostgreSQL** : `MP_core_projects` (racine du projet de vie), `MB_budgets` (`role = 'life'`), `PT_patrimoines` (`openingStockCents = NULL`, jamais inventé), `CL_bpm_compositions` (reliant les trois) et `CL_cycle_links` (à configurer).
  4. **Base** : `COMMIT` unique ; `VIEW_PARAM_orphelins` = 0 ; événement SSE diffusé. L’utilisateur arrive sur un espace prêt à configurer (parcours `preparer` en état `a-faire`).

### Chaîne 2 · Saisie et règlement d’une dépense de tâche avec garde dans le brouillon
- **Geste fonctionnel** : l’utilisateur enregistre une facture réglée de `350 €` sur une tâche dont la part restante n’est que de `200 €`, imputée au cycle.
- **Traversée technique** :
  1. **Écran** (`MpvActions` ou panneau mouvements) → `POST /api/operations` avec `budgetId`, `taskId`, `status: 'realized'`, `realizedDate`, `accountingDate`, `fundingSource: 'cycle'`.
  2. **`api/src/modules/budget/operations.mjs` + `api/src/modules/budget/guards.mjs` (N2)** → `om.command('createOperation', ...)`:
     - Vérifie `realizedDate <= today()` et `realizedDate <= accountingDate <= today()` (C03).
     - Exécute `operationGuard` (`bpm`) : vérifie que `accountingDate` ne tombe pas dans un cycle clos ou en verrou de clôture.
     - Écrit l’opération dans le **brouillon transactionnel PostgreSQL** (`BEGIN`, `INSERT INTO "MQ_operations"`).
     - Exécute `settlementGuard` (`budget`) : appelle **`FUNC_MP_financement_reglements`** *dans la transaction ouverte*, qui voit l’opération fraîchement insérée et renvoie `overShareCents = 15000`, `grantOverrunCents`, `overCeilingCents`.
  3. **Si `fund !== true` et `overShareCents > 0`** : `fail('OVERRUN_AUTHORIZATION_REQUIRED', ...)` provoque un **`ROLLBACK` PostgreSQL immédiat** — aucune trace partielle ne persiste — et renvoie à l’écran le montant exact du dépassement pour demander confirmation.
  4. **Si l’utilisateur confirme (`fund: true`)** : dans la même transaction atomique, `funding.fundSettlement(tx, input)` accorde le complément de part (et le dépassement si besoin), valide `settlementGuard`, puis `COMMIT` + `PG NOTIFY` → `BpmRefresh` rafraîchit tous les écrans ouverts.

### Chaîne 3 · Ouverture de « Mon quotidien » (`GET /api/bpm/life-management`)
- **Geste fonctionnel** : l’utilisateur ouvre la page centrale de *Mon Projet de Vie* pour voir en un coup d’œil sa météo, son cycle, ses charges indispensables/courantes, ses échéances à traiter, ses projets financés, ses résultats, son patrimoine et la prochaine étape de son parcours.
- **Traversée technique** :
  1. **Écran** `mpv-quotidien.page.ts` appelle `BpmApi.lifeManagement(period)` → `GET /api/bpm/life-management` avec `X-User-Id` et `X-Interface: mon-projet-de-vie`.
  2. **Préparation SQL (`lectures.mjs`)** : prépare les **26 lots** associés à cette route (`CALL PROC_CL_vie_cycle`, `PROC_CL_vie_natures`, `PROC_CL_vie_a_traiter`, `PROC_CL_vie_resultats`, `PROC_CL_vie_projets`, `PROC_MP_financement*`, `PROC_MB_sommes_periodes`, `PROC_MB_postes*`, `PROC_CL_bilans*`, etc.). En régime établi (cache chaud), les 27 procédures du profil coûtent au total `~21 ms`.
  3. **`api/src/modules/bpm/life.mjs` (N3)** : lit les résultats en mémoire (`socle.lecture(state, ...)`), évalue les métriques `bpm.*` demandées, interroge `calendar().events('budgetPatrimoine', ...)` pour les 7 prochains jours, assemble les 6 volets, calcule le parcours 5 étapes (`parcoursOf`), et résout les phrases RJSF Texte pour l’interface `mon-projet-de-vie`.
  4. **Écran** : affiche sans recalculer un seul centime ; `mpvPonts()` projette les deux ponts chiffrés vers *Projets* et *Patrimoine* depuis la même réponse JSON.

### Chaîne 4 · Clôture atomique d’un cycle et capitalisation au Patrimoine
- **Geste fonctionnel** : la fin du cycle est passée ; l’utilisateur a soldé ou reporté 100 % des points des 4 groupes (entrées, charges, flux projets, décisions) et valide la clôture.
- **Traversée technique** :
  1. **Écran** `Clôture du cycle` → `POST /api/bpm/closing/finalize` avec `periodKey`, `expectedRevision` et `X-Request-Key`.
  2. **`api/src/modules/bpm/closing.mjs` (N3)** → `om.command('finalizeClosing', ...)`:
     - Relit les points (`cloturePoints`), les comptes (`cloture`) et exécute tous les contrôles de cohérence (`closing-checks.mjs`). Refuse si `pourcent < 100` ou si un contrôle bloquant échoue.
     - Relit les bilans (`bilans`, `bilansProjets`, `bilansPostes`), les actions du cycle (`cycle-actions.mjs`) et le résultat signé `bpm.resultatPeriode`.
     - Dans **une transaction atomique** : crée `CL_closures` (avec `bilan` JSONB figé, `capsCents` figés, `savingsTargetCents` figé), crée `PT_capitalizations` (montant signé unique), crée les opérations reportées au 1er jour du cycle cible (marquées `carriedFrom`), marque les anciennes comme reportées (`carriedTo`) et vide `CL_cycle_links.closingPlan`.
  3. **Conséquence immédiate** : au prochain `GET`, `FUNC_CL_cloture_cadre` bascule la phase de `to_close` à `running`, les verrous tombent, `FUNC_CL_bilans_projets` sert désormais le bilan figé (`p.bilan IS NOT NULL`), et `bpm.patrimoineConstitue` intègre la capitalisation.

### Chaîne 5 · Modification d’une formule métier dans Réglages
- **Geste fonctionnel** : l’administrateur ajuste la formule `budget.marge` ou un seuil (`seuil.epargne.atteinte`) dans *Réglages › Calculs de base*.
- **Traversée technique** :
  1. **Écran** `web/src/app/reglages/` → `PUT /api/admin/parameters/:key` (`om.command('setParameter', ...)`).
  2. **`administration` (N0) + `shared/calc/formula-sql.mjs`** : valide l’AST de l’expression française (liste blanche d’opérateurs et fonctions sûres, zéro injection SQL), compile sa traduction PostgreSQL, met à jour `PARAM_formules` (colonnes `formule`, `sql`, `origine = false`) ou `PARAM_reglages`.
  3. **Invalidation automatique par empreinte (0 code d’invalidation manuel !)** : dès le prochain appel `CALL PROC_MB_postes` ou `CALL PROC_CL_vie_resultats`, la fonction `FUNC_*_entrees` inclut `outils."FUNC_formule_sql"(cle)` et `outils."FUNC_reglage*"(cle)` dans l’empreinte MD5. L’empreinte change automatiquement → la procédure passe en issue `calcule`, recalcule et écrase `<SEC>_res_*` avec la nouvelle formule.

### Chaîne 6 · Escalade de financement : tâche → projet → budget de vie → abandon éventuel
- **Geste fonctionnel** : une tâche demande `800 €` alors qu’il ne reste que `500 €` disponibles sur l’enveloppe du projet.
- **Traversée technique** :
  1. `POST /api/budget/funding/requests` (`requestTaskBudget`) → crée `MP_task_budget_requests` (`status = 'pending'`).
  2. Le pilote du projet valide (`decideTaskBudget`, `decision = 'approve'`) : le backend relit `taskFunding(...).requestOverCeilingCents` issu de `FUNC_MP_financement_taches` (`+300 €`). Comme `over > 0`, **aucune dépense n’est créée** : la demande passe en `awaiting-life` et crée automatiquement un `MP_project_overruns` (`reason = 'ventilation'`, `amountCents = 30000`, `status = 'pending'`).
  3. Le budget de vie approuve le dépassement (`decideProjectOverrun`) : `fundingPeriod` fixe `billingDate` à la fin du cycle courant ; la part de `800 €` est simultanément accordée à la tâche dans `MB_budgets.taskSharesCents`.
  4. Si plus tard le projet est abandonné (`abandonProject`), `FUNC_MP_financement_abandon` classe les dépassements accordés du plus ancien au plus récent par fenêtre SQL, garde uniquement ce qui couvre `paidCents - allocationAfterAbandonCents`, rogne le dernier conservé et annule le surplus, libérant la capacité de financement du Projet de vie.

---

# Partie 3 · Axe 1 — Bascule des calculs en base PostgreSQL et installation vierge systématique

## 3.1 Bilan chiffré de la bascule : 5 863 lignes de SQL, un seul calcul résiduel en JS

L’évolution la plus structurante des derniers chantiers (bouclée jusqu’à la PR #207) a consisté à sortir la quasi-totalité des calculs métier du code JavaScript pour les porter dans **20 fichiers SQL dédiés** sous `base-de-donnees/objets/`, totalisant **5 863 lignes** vérifiées :

| Fichier SQL | Lignes | Domaine / Rôle | Objets principaux |
|---|---|---|---|
| `00-filtres.sql` | 70 | Prédicats canoniques partagés | `FUNC_MB_budget_de_projet`, `FUNC_MQ_mouvement_regle`, `FUNC_MP_tache_terminee`, `FUNC_CL_cycle_actif`, `FUNC_MB_recurrence_active`, etc. |
| `00-regles.sql` | 54 | Règles unitaires de date/poste/écart | `FUNC_MQ_date_imputation`, `FUNC_MQ_ecart`, `FUNC_MB_ref_poste`, `FUNC_MP_source_financement` |
| `01-relations.sql` | 106 | Vues relationnelles de jonction | `VIEW_MP_imputations`, `VIEW_MB_recurrences`, `VIEW_MP_projets`, `VIEW_MP_taches`, `VIEW_PT_patrimoine`, etc. |
| `02-calculs.sql` | 141 | Évaluation dynamique de `PARAM_formules` | `outils.FUNC_formule_sql`, `FUNC_formule_appliquee`, `FUNC_formule_arrondie`, `FUNC_arrondi` |
| `03-lectures.sql` | 198 | Catalogue des **39 lectures nommées** | Enregistre les 27 appels `CALL` + 12 requêtes `SELECT` dans `PARAM_lectures` |
| `04-application-projets.sql` | 22 | Vues de l’app autonome PRINCE2 | `VIEW_MP_dossiers`, `VIEW_MP_qualite`, `VIEW_MP_livrables` |
| `05-controles.sql` | 65 | Intégrité référentielle & 22 `CHECK` | `VIEW_PARAM_orphelins`, `VIEW_PARAM_garanties` (`22/22` vérifiées) |
| `06-echeances.sql` | 65 | Générateur d’échéances (3 ans) | `FUNC_MB_fenetre_fin`, `FUNC_MB_echeances` |
| `07-cycles.sql` | 56 | Arithmétique des périodes d’ancrage | `FUNC_CL_periode_rang`, `FUNC_CL_periode_debut`, `FUNC_CL_periode_fin`, `FUNC_CL_periodes` |
| `08-procedures.sql` | 222 | Moteur commun du pattern cache + 3 lots | `outils.FUNC_empreinte`, `FUNC_verrou`, `PROC_noter_entrees`, `PROC_noter_resultat`, `PROC_{CL,MB,MP}_lot` |
| `09-reglages.sql` | 103 | Lecture des réglages simples en SQL | `outils.FUNC_reglage`, `FUNC_reglage_entier` |
| `10-financement.sql` | 785 | Financement projets, tâches, abandon, règlements | `4` procédures `PROC_MP_financement{,_taches,_abandon,_reglements}` |
| `11-budget.sql` | 395 | Sommes par période & objectif d’excédent | `2` procédures `PROC_MB_sommes_periodes`, `PROC_MB_progression_excedent` |
| `12-bilans.sql` | 993 | Registre & 5 facettes des bilans (36 périodes) | `5` procédures `PROC_CL_bilans{,_projets,_postes,_totaux,_registre}` |
| `13-cloture.sql` | 620 | Points, comptes et impacts de clôture | `3` procédures `PROC_CL_cloture{,_points,_impacts}` |
| `14-projet-de-vie.sql` | 843 | Pilotage complet du projet de vie (6 volets) | `5` procédures `PROC_CL_vie_{cycle,natures,a_traiter,resultats,projets}` |
| `15-projets-finances.sql` | 335 | Synthèse & historique 12 cycles des projets | `2` procédures `PROC_MP_vie_{synthese,financement}` |
| `16-postes.sql` | 371 | Postes, plafonds courants/figés & parts | `2` procédures `PROC_MB_postes{,_totaux}` |
| `17-perspectives.sql` | 306 | Projections & couverture d’objectifs datés | `3` procédures `PROC_CL_perspectives*` |
| `18-reglements-cycles.sql` | 112 | Ventilation des règlements par cycle | `1` procédure `PROC_CL_reglements_cycles` |
| **Total** | **5 863** | **20 scripts installés en ordre strict** | **121 fonctions · 33 procédures · 24 vues · 39 lectures** |

L’audit automatisé `npm run controle:calculs-js -- --detail` confirme l’achèvement quasi intégral de la bascule côté JavaScript :
- **94** fonctions pures conservées (formatage, filtrage d’affichage, validation) ;
- **72** fonctions techniques (horloge, identifiants, transport) ;
- **14** fonctions de calendrier ;
- **0** contrôle de type ad hoc ;
- **1 seule fonction de calcul métier résiduelle en JavaScript** : `horizon(days)` dans `api/src/modules/bpm/meteo.mjs:256-265`, qui appelle `agregat('budget.entreesAttendues', xs)` et `agregat('budget.sortiesAttendues', xs)` sur la liste d’événements déjà filtrée par le calendrier. Même cette unique exception passe par le moteur d’agrégats administré (`PARAM_formules`), jamais par une addition brute.

## 3.2 Ce que la bascule en base apporte concrètement au métier et à la fiabilité

Le bénéfice de cette bascule dépasse largement une simple optimisation de vitesse : il transforme la nature même de la fiabilité du système.

1. **Une seule source de vérité pour toutes les interfaces** : *BPM-Astra*, *Mon Projet de Vie*, l’API brute, les tests de contrat et toute future interface mobile ou d’export lisent exactement les mêmes colonnes calculées par les mêmes fonctions SQL. Il devient structurellement impossible que la page *Bilans* affiche un dépensé différent de *Mon quotidien* ou de *Postes* (toutes s’appuient sur `FUNC_MB_lignes_reglees` et `VIEW_MP_imputations`).
2. **Formules métier éditables à chaud exécutées au cœur de SQL** : grâce à `02-calculs.sql`, chaque fonction PL/pgSQL injecte dynamiquement via `format($q$ ... $q$, outils."FUNC_formule_arrondie"(...))` la traduction SQL validée de `PARAM_formules`. Modifier un arrondi ou une formule dans *Réglages › Calculs de base* change immédiatement le calcul en base sans redéploiement ni divergence JS/SQL.
3. **Gardes transactionnelles sur l’état « après écriture » sans rien valider prématurément** : la bascule permet le pattern remarquable de `FUNC_MP_financement_reglements` (`10-financement.sql:324-356`). Lors d’un règlement, Node insère la ligne dans la transaction ouverte, demande à PostgreSQL de recalculer l’impact exact sur la tâche et le plafond du projet **en tenant compte de la ligne non committée**, puis décide d’un `COMMIT` ou d’un `ROLLBACK` propre. Aucune duplication de la logique de calcul dans un « simulateur JS » n’est nécessaire.
4. **Intégrité prouvée mathématiquement à tout instant** : `05-controles.sql` formalise **22 garanties `CHECK`** (`VIEW_PARAM_garanties`) et la détection systématique de liens rompus (`VIEW_PARAM_orphelins`). Aujourd’hui sur `rjs_forecast`, le résultat vérifié est **22/22 garanties valides** et **0 orphelin**.
5. **Maîtrise fine de l’exécution PostgreSQL** : le calcul SQL expose directement ses plans d’exécution (`EXPLAIN ANALYZE`). Exemple concret relevé dans `11-budget.sql:31-33` : `FUNC_MB_sommes_periodes` porte un `SET jit = off` explicite parce que l’estimation de `1 000` lignes par défaut de `FUNC_MB_echeances` déclenchait la compilation LLVM JIT de PostgreSQL (`~100 ms` de compilation pour `~10 ms` d’exécution réelle). Ce réglage chirurgical a divisé son temps froid par près de 10.
6. **Contrôlabilité indépendante de l’application** : un auditeur, un script de recette ou un outil BI peut interroger directement les vues et tables `*_res_*` en `READ ONLY` pour vérifier les chiffres sans démarrer Angular ni même Node.js.

## 3.3 Le modèle « installation vierge + rechargement systématique » de bout en bout

Plutôt que d’empiler des dizaines de migrations SQL incrémentales fragiles (dont l’ordre historique finit par diverger entre l’environnement de dev, la CI et la machine de production), RJS Forecast applique un modèle **reproductible et idempotent par reconstruction complète** piloté par `base-de-donnees/scripts/base.mjs` et `base-de-donnees/installation/` :

```mermaid
flowchart LR
  S1["1. Sauvegarde\nbase.mjs sauvegarder\ndump SQL horodaté"] --> S2["2. Base vierge\nCREATE DATABASE\nnom_neuve"]
  S2 --> S3["3. Installation complète\ninstaller.mjs\n43 tables + 12 PARAM\n+ 20 scripts SQL (00..18)"]
  S3 --> S4["4. Empreinte code\nversion.mjs (SHA-256)\n-> outils.FUNC_version_code()"]
  S4 --> S5["5. Rechargement données\nrecharger.mjs\ntables métier + réglages"]
  S5 --> S6["6. Vérification intégrale\nbase.mjs verifier : 22 CHECK\n0 orphelin · 27 PROC exécutées"]
  S6 -->|"Succès 100 %"| S7["7. Bascule atomique\nrjs_forecast -> rjs_forecast_avant_date\nnom_neuve -> rjs_forecast"]
  S6 -->|"Échec quelconque"| S8["Abandon sans risque\nrjs_forecast intacte\nnom_neuve nettoyée"]
```

Chaque fichier de `base-de-donnees/{schema,installation,scripts}/` joue un rôle précis dans ce cycle :
- **`base-de-donnees/schema/declarations.mjs` et `base-de-donnees/schema/tables-de-base.mjs`** : décrivent de façon déclarative les `43` tables métier (`PARAM_tables`), les colonnes typées, les `177` index et les `12` tables `PARAM_*`.
- **`base-de-donnees/installation/installer.mjs`** : construit de zéro une base vierge — crée le schéma `outils`, les tables métier et `PARAM_*`, joue dans l’ordre les **20 scripts `base-de-donnees/objets/*.sql`**, charge les `104` formules et `496` réglages, puis grave le hash SHA-256 calculé par **`base-de-donnees/installation/version.mjs`** dans `outils."FUNC_version_code"()`.
- **`base-de-donnees/installation/recharger.mjs`** : réinjecte les données sauvegardées dans la base vierge fraîchement installée, en vérifiant les colonnes, les relations et les réglages.
- **`base-de-donnees/installation/base-essai.mjs`** : crée et détruit des bases temporaires isolées pour les tests automatisés et la CI.
- **`base-de-donnees/scripts/base.mjs`** : CLI unique du cycle de vie opérationnel (`npm run base:mettre-a-jour`, `npm run base:verifier`, sauvegarde dans `base-de-donnees/sauvegardes/`). Lors de `mettre-a-jour`, il sauvegarde la base vivante, crée une base neuve temporaire, lance `installer.mjs` + `recharger.mjs`, contrôle l’intégralité des invariants, puis **archive l’ancienne base** sous `rjs_forecast_avant_<AAAAMMJJ_HHMM>` (sans jamais la supprimer : **12 archives conservées** sur le Mac au 18 décembre 2026) avant de renommer la base neuve en `rjs_forecast`.

**Pourquoi ce modèle est exceptionnellement robuste** : à chaque livraison — même lorsqu’un changement ne touche qu’une règle métier ou un écran — rejouer l’installation sur une base vierge puis recharger toutes les données réelles prouve simultanément :
1. Que les scripts d’installation sont **toujours capables de reconstruire 100 % de la base à partir de zéro** (aucune réparation manuelle oubliée en production) ;
2. Que **toutes les données réelles existantes** respectent encore toutes les contraintes `CHECK`, clés étrangères, vues et calculs de la nouvelle version ;
3. Qu’un retour arrière est **instantané** : en cas d’anomalie, la base `rjs_forecast_avant_*` intacte reste disponible en un renommage.

## 3.4 Validation continue en CI GitHub Actions et discipline de synchronisation sur Mac

La chaîne qualité `.github/workflows/ci.yml` transforme cette discipline en **cliquets automatiques infranchissables** avant toute fusion sur `main` (4 jobs parallèles/séquentiels tous verts sur la PR #207) :

| Garde-fou / Job CI | Ce qui est prouvé | Volume vérifié |
|---|---|---|
| **Installation base vierge CI + Vérification** | PostgreSQL vierge initialisé par `installer.mjs`, rechargement des jeux de données, `base:verifier` (`aJour: true`, `22/22 CHECK`, `0` orphelin). | `20` scripts SQL, `109` tables, `39` lectures |
| **Tests API & Contrats (`npm test`)** | Intégrité des commandes Object Management, règles métier, isolation des modules, non-régression des `39` contrats d’écriture (`ecritures-api.json`), des `198` routes (`routes-api.json`), `controle:calculs-js`, RJSF Texte. | `92` fichiers `api/test/*.test.mjs` |
| **Build & Tests Frontend (`web`)** | Compilation Angular stricte, `interface-site.json` (`334` exports figés), tests unitaires de tous les composants, parcours, ponts et règles de présentation. | `176` specs `web/src/**/*.spec.ts` |
| **Tests E2E Playwright (`e2e/`)** | Démarrage complet API + Angular contre la base fraîchement installée et rechargée, parcours utilisateur réels de bout en bout (BPM-Astra, Mon Projet de Vie, clôture, financement, réglages, PRINCE2). | `13` suites `e2e/*.mjs` |
| **Synchronisation Mac post-PR** | `git pull` sur `main` → sauvegarde horodatée → `npm run base:mettre-a-jour` (réinstallation vierge + rechargement + archivage `rjs_forecast_avant_*`) → `npm run base:verifier` → relance détachée de `scripts/start.mjs` et vérification `HTTP 200` (`:3410/api/health` & `:4300/`). | Base locale `rjs_forecast` strictement alignée avec GitHub |

## 3.5 Points de vigilance et coûts maîtrisés de cette discipline

Pour rester pérenne lorsque le volume de données ou le nombre d’utilisateurs grandira, trois points méritent une attention lucide :
1. **Temps de reconstruction proportionnel au volume** : avec `18 Mo` aujourd’hui, l’export + réinstallation vierge + rechargement + bascule ne prend que quelques secondes. Si la base atteint plusieurs gigaoctets en production multi-utilisateurs, il faudra distinguer la **reconstruction totale** (en CI, en pré-production et lors des changements de schéma structurels) d’une **mise à jour ciblée des objets programmables (`CREATE OR REPLACE` des vues/fonctions/procédures)** pour les livraisons ne modifiant aucune table, tout en conservant obligatoirement le test d’installation vierge en CI.
2. **Synchronisation rigoureuse des métacatalogues** : toute nouvelle table, vue, fonction ou procédure doit être recensée dans `PARAM_tables` / `PARAM_objets_sql` / `03-lectures.sql` et ses règles couvertes par `05-controles.sql`, sous peine d’échec immédiat de `base:verifier`.
3. **Évolution de colonnes de tables existantes** : lorsqu’une évolution renomme ou ajoute une colonne obligatoire dans une table métier, `base-de-donnees/installation/recharger.mjs` (ou une transformation explicite à l’import) doit savoir migrer les dumps existants vers le nouveau schéma, et cette migration doit être testée sur une copie réelle de la base avant toute PR.

---

# Partie 4 · Axe 2 — Architecture en couches centrée sur les sections et pattern Procédures à empreinte

## 4.1 La base comme réplique des sections métier : séparation de propriété, combinaison en interface

L’une des idées architecturales les plus élégantes de RJS Forecast réside dans le découplage entre **l’organisation des données par domaine propriétaire** (en base) et **leur combinaison libre par parcours utilisateur** (dans les interfaces).

En base PostgreSQL, les `109` tables publiques se regroupent par préfixe de section exact, reflétant fidèlement le modèle fonctionnel de la [Section 1.2](#12-les-cinq-sections-propriétaires-et-leurs-neuf-flux-vitaux) :

| Préfixe / Schéma | Nature | Contenu exact en base (`rjs_forecast`) | Rôle architectural |
|---|---|---|---|
| **`SY_`** | Socle système | Utilisateurs (`SY_users`), identifiants (`SY_credentials`), sessions, journal d’audit (`SY_events`), clichés de réglages, préférences calendrier, clés d’idempotence. | Transverse N0/N2 : identité, sécurité, traçabilité, hors domaine financier. |
| **`MP_`** | Section *Mes projets* | `MP_core_projects`, `MP_tasks`, `MP_project_overruns`, `MP_task_budget_requests`, + tables d’entrées/résultats `MP_ent_*` / `MP_res_*` (`7` procédures `MP`). | Propriétaire de la structure projet/tâche et du cycle de vie financement/dépassements. |
| **`AA_MP_`** | App autonome *Mes projets* (PRINCE2) | `9` tables catalogues en lecture seule (`AA_MP_ref_*`) + `9` tables d’instances par projet (`AA_MP_dossiers`, `AA_MP_etapes`, `AA_MP_livrables`, `AA_MP_qualite`, `AA_MP_risques`, `AA_MP_problemes`, `AA_MP_produits`, `AA_MP_roles`, `AA_MP_journal`). | Extension métier autonome adossée à `MP_core_projects` sans polluer le cœur budgétaire. |
| **`MB_`** | Section *Mon budget* | `MB_budgets`, `MB_recurrences`, `MB_cost_centers`, `MB_charge_categories`, + tables `MB_ent_*` / `MB_res_*` (`6` procédures `MB`). | Propriétaire du cadre budgétaire récurrent, des postes, des plafonds et des catégories. |
| **`MQ_`** | Section *Mon quotidien* | `MQ_operations` (toutes les opérations prévues, réglées, annulées, reportées — budget de vie et projets confondus). | Journal opérationnel unique des mouvements datés, consommé par `MB_`, `MP_`, `CL_` et `PT_`. |
| **`CL_`** | Section *Cycles* | `CL_bpm_compositions`, `CL_cycle_links`, `CL_cycles`, `CL_closures`, + tables `CL_ent_*` / `CL_res_*` (`14` procédures `CL`). | Propriétaire du temps cyclique, des clôtures irréversibles, des bilans figés et du pilotage projet de vie. |
| **`PT_`** | Section *Patrimoine* | `PT_patrimoines`, `PT_capitalizations`, `PT_life_goals`. | Propriétaire de l’accumulation patrimoniale et des objectifs datés à long terme. |
| **`PARAM_`** | Méta-catalogue & pilotage | `12` tables (`PARAM_tables`, `PARAM_objets_sql`, `PARAM_lectures`, `PARAM_formules`, `PARAM_reglages`, `PARAM_partitions`, `PARAM_empreintes`, `PARAM_lancements`, `PARAM_lancements_procedure`, textes & droits). | Cerveau auto-descriptif : gouverne les formules, les réglages, les révisions et le cache des procédures. |
| **`outils`** *(schéma)* | Boîte à outils SQL | Fonctions d’empreinte MD5, verrou advisory, compilateur `FUNC_formule_arrondie`, lecteur `FUNC_reglage*`, `FUNC_peut_ecrire`, `FUNC_version_code()`, et 3 procédures (`PROC_noter_entrees`, `PROC_noter_resultat`, `PROC_journaliser`). | Infrastructure SQL réutilisée uniformément par tous les scripts `00` à `18`. |

**Pourquoi cette réplication des sections en base est décisive** :
- Une interface comme *Mon quotidien* ou *Clôture du cycle* mélange constamment des données issues des cinq sections (opérations `MQ_`, échéances `MB_`, tâches et demandes `MP_`, clôtures `CL_`, stock `PT_`).
- Si la base avait été modélisée « par écran », chaque refonte d’interface (passage de BPM-Astra à Mon Projet de Vie, puis à une future interface mobile ou professionnelle) obligerait à migrer le schéma.
- En modélisant la base **par section propriétaire**, le cœur reste invariant : seules les **vues / procédures de lecture** et les **présentations** s’adaptent aux nouveaux parcours.

## 4.2 Articulation des couches autour de ce cœur et point d’accès unique PostgreSQL

Au-dessus de ce cœur PostgreSQL reposent quatre strates parfaitement hiérarchisées :

1. **Noyau transverse (N0–N1)** : `api/src/socle/` et `api/src/modules/{users,administration,object-management,core}`. Il assure la persistance transactionnelle (`Object Management`), les lectures nommées (`createLectures`), les paramètres/formules, RJSF Texte et le noyau générique Projet/Tâche (`core`).
2. **Middlewares techniques et transverses (N2)** : `cycle` (arithmétique pure des périodes), `calendar` (source unique des événements datés multi-instances), `navigation` et `applications` (moteur PRINCE2). Ils servent les middlewares métier et BPM sans jamais dépendre d’eux.
3. **Middlewares métiers (N2)** : `budget` (`3 039` L, 27 commandes, 11 lectures, 13 variables) et `patrimoine` (`753` L, 4 commandes, 2 lectures, 3 variables). Ils portent les règles métier fondamentales et exposent des façades strictes (`api.mjs`) aux niveaux supérieurs.
4. **Module applicatif BPM (N3)** : `api/src/modules/bpm/` (`33` fichiers, `6 345` L, 24 lectures, 36 métriques, 7 variables, 12 commandes, 81 routes). Il assemble les middlewares, orchestre le cycle de vie complet du Projet de vie (préparation, quotidien, clôture, bilans, météo, parcours) et sert les interfaces par HTTP additif et SSE (`/api/changes`).

**Discipline de fer sur la frontière SQL** : une inspection statique exhaustive de tout le répertoire `api/src/` confirme qu’**un seul et unique fichier runtime importe le pilote `pg`** : **`api/src/socle/data/engines/sgbd.mjs`**. Aucun middleware (`budget`, `patrimoine`, `cycle`, `calendar`), ni `core`, ni `bpm`, n’écrit jamais de SQL brut ni n’ouvre de connexion PostgreSQL. Tous consomment exclusivement :
- `om.command()` / `om.get()` / `om.list()` / `om.by()` pour les objets métier ;
- `socle.lecture(state, nom)` pour les `39` lectures SQL nommées (préparées en amont par `api/src/socle/data/engines/pg-screens.mjs`).

## 4.3 Anatomie complète du pattern Procédures à empreinte / cache résultat

Ce mécanisme — défini dans `base-de-donnees/objets/08-procedures.sql` et piloté côté Node par `api/src/socle/data/engines/pg-screens.mjs` — est l’un des piliers les plus originaux de la plateforme.

### Inventaire exact des objets du mécanisme
- **27 procédures de traitement** (`14` `PROC_CL_*`, `6` `PROC_MB_*`, `7` `PROC_MP_*`), chacune dotée de :
  - 1 fonction de calcul pur (`FUNC_<SEC>_<nom>(profil, jour)`),
  - 1 fonction de collecte d’entrées (`FUNC_<SEC>_<nom>_entrees(profil)`),
  - 1 table d’entrées persistées (`<SEC>_ent_<nom>`),
  - 1 table de résultats matérialisés (`<SEC>_res_<nom>`, aux colonnes strictement identiques au `RETURNS TABLE` de la fonction de calcul) — soit **`54` tables (`27 × 2`)**.
- **3 procédures de lot par section** (`PROC_CL_lot`, `PROC_MB_lot`, `PROC_MP_lot`) permettant de pré-calculer ou rafraîchir une section entière en un appel.
- **3 procédures utilitaires** dans le schéma `outils` (`PROC_noter_entrees`, `PROC_noter_resultat`, `PROC_journaliser`).
- **0 fonction cachée** et **0 trigger** : ce sont des choix architecturaux volontaires et sains :
  - Une fonction SQL appelée par d’autres fonctions reste pure et composable (`STABLE`), sans effet de bord ni verrou ;
  - L’absence de triggers évite toute cascade d’invalidation opaque lors des écritures en masse ou des rechargements, car l’empreinte garantit mathématiquement la fraîcheur à la lecture.

### Déroulé exact d’un appel (les 3 modes et la cohérence MVCC)

```mermaid
sequenceDiagram
  autonumber
  participant HTTP as GET /api/bpm/* (DataManager.within)
  participant PGS as pg-screens.mjs (readScreens / apresLecture)
  participant PG as PostgreSQL (PROC_SEC_*)
  participant ENT as FUNC_*_entrees + outils.*
  participant RES as Tables SEC_res_* et PARAM_empreintes

  HTTP->>PGS: prepareScreens(lots demandés pour la route)
  PGS->>PG: BEGIN ISOLATION LEVEL REPEATABLE READ READ ONLY
  PGS->>PG: Vérif PARAM_partitions (user_id, revision)
  loop Pour chaque lecture CALL de la route (13 à 26 lots sur /api/bpm/*)
    PGS->>PG: CALL "PROC_SEC_traitement"(userId, day, 'total', NULL, NULL, NULL)
    PG->>ENT: empreinte = md5(FUNC_version_code() + params + string_agg(FUNC_*_entrees))
    PG->>RES: outils.FUNC_resultat_a_jour(nom, userId, empreinte) ?
    alt Empreinte identique (CHAUD)
      RES-->>PG: true -> OPEN cursor SELECT FROM SEC_res_* (0 calcul)
      PG-->>PGS: issue = 'reutilise'
    else Empreinte absente ou différente (FROID)
      RES-->>PG: false -> OPEN cursor SELECT FROM FUNC_*(userId, day)
      PG-->>PGS: issue = 'recalcule'
    end
    PGS->>PG: FETCH ALL FROM cursor + CLOSE cursor
  end
  PGS->>PG: COMMIT
  PGS-->>HTTP: Lots typés (typedRows) -> Réponse HTTP immédiate

  Note over PGS,RES: Hors chemin critique — file sérialisée par pool (fileDuPool, 1 connexion PG)
  loop Pour chaque lancement de procédure
    opt issue == 'recalcule'
      PGS->>PG: BEGIN ISOLATION LEVEL REPEATABLE READ
      PGS->>PG: CALL "PROC_SEC_traitement"(userId, day, 'enregistrer', ...)
      PG->>PG: pg_advisory_xact_lock(hashtext(schema:nom:profil))
      PG->>RES: Si non encore à jour : DELETE/INSERT SEC_ent_* + SEC_res_* + PROC_noter_resultat
      PGS->>PG: COMMIT (issue = 'enregistre' ou 'deja_enregistre')
    end
    PGS->>PG: CALL outils."PROC_journaliser"(nom, userId, 'total', params, empreinte, issue, dureeMs, lignes)
  end
```

Trois propriétés d’ingénierie méritent d’être soulignées :
1. **Trois modes orthogonaux** :
   - `'entrees'` : calcule l’empreinte et, si la transaction est en écriture (`outils."FUNC_peut_ecrire"()`), rafraîchit uniquement `<SEC>_ent_*` et `PARAM_empreintes` (`PROC_noter_entrees`) sans exécuter le calcul. Utile pour l’audit des dépendances d’entrée.
   - `'total'` : utilisé par toutes les lectures HTTP en transaction **`REPEATABLE READ READ ONLY`** — compare l’empreinte ; si elle correspond (`reutilise`), sert immédiatement `SELECT * FROM "<SEC>_res_*"` via curseur `refcursor` ; sinon (`recalcule`), exécute `FUNC_*` à la volée et rend le résultat exact sans bloquer ni écrire sur le chemin critique HTTP !
   - `'enregistrer'` : déclenché de façon asynchrone hors chemin critique dans la file sérialisée `fileDuPool` (ou explicitement par lot) en transaction **`REPEATABLE READ`** avec verrou consultatif **`pg_advisory_xact_lock`** (`outils."FUNC_verrou"`). Si un appel concurrent a déjà enregistré la même empreinte, la procédure retourne immédiatement `deja_enregistre` sans rien réécrire.
2. **Pourquoi l’empreinte ne peut jamais mentir (5 composantes dans le hash MD5)** :
   - Le hash de version du code SQL (`outils."FUNC_version_code"()`) → toute nouvelle livraison de script SQL invalide automatiquement le cache ;
   - Les paramètres d’appel (`jour=...`) → le passage à minuit ou un changement d’horloge de recette invalide automatiquement les calculs dépendant du jour ;
   - Toutes les lignes métier pertinentes du profil (`row(...)::text` triées de manière déterministe `ORDER BY sorte, id`) → toute mutation d’un objet consommé change l’empreinte ;
   - Le SQL compilé de chaque formule active consommée (`outils."FUNC_formule_sql"(cle)`) → modifier une formule dans Réglages invalide instantanément et uniquement les procédures concernées ;
   - La valeur de chaque réglage simple consommé (`outils."FUNC_reglage*"(cle)`) → changer un seuil (`seuil.epargne.atteinte`, `seuil.report.cycles`, `seuil.horizon.engage`, `bpm.chargesIndispensables`, `budget.centresStandards`) invalide automatiquement les résultats affectés.
3. **Pourquoi `REPEATABLE READ` en mode `'enregistrer'` est indispensable** (`pg-screens.mjs:66-76`) : en `READ COMMITTED`, une transaction concurrente committant entre la lecture de `FUNC_*_entrees` et l’exécution de `FUNC_*` pourrait persister les résultats de l’état `T+1` sous l’empreinte de l’état `T`. L’instantané MVCC `REPEATABLE READ` garantit que les entrées hashées et les résultats calculés appartiennent strictement au même instantané cohérent.

## 4.4 Mesures réelles en conditions de production locale (benchmark READ ONLY 5 passes)

Pour évaluer objectivement l’intérêt et les limites réelles de ce pattern — au lieu de nous fier à une intuition théorique — nous avons exécuté nos propres mesures sur la base locale `rjs_forecast` le 18 décembre 2026 (médiane sur **5 passes** dans une transaction `BEGIN TRANSACTION READ ONLY; … ROLLBACK;`, zéro écriture en base), en comparant :
- **Profil Roosevelt** (`usr_c01073f3-…` : `24` opérations, `14` récurrences, `2` budgets, `6` tâches, `1` clôture — **27/27 procédures en cache chaud**) ;
- **Profil Camille Martin** (`usr_a31d57e7-…` : `39` opérations, `13` projets, `21` tâches, `2` clôtures — **27/27 procédures à froid**).

| Procédure (`PROC_*`) | Issue (R) | Chaud total (R) | dont Empreinte `FUNC_*_entrees` | dont Lecture `<SEC>_res_*` | Calcul pur `FUNC_*` (R) | Froid estimé `Empr + Calc` (R) | Gain mesuré (R) | Froid réel Camille | Lignes (R/C) |
| --- | :---: | ---: | ---: | ---: | ---: | ---: | :---: | ---: | :---: |
| `PROC_CL_cloture` | `reutilise` | 0,65 ms | 0,41 ms | 0,22 ms | 6,37 ms | 6,79 ms | **×10,4** | 6,72 ms | 1 / 1 |
| `PROC_CL_bilans_totaux` | `reutilise` | 0,71 ms | 0,53 ms | 0,12 ms | 6,68 ms | 7,21 ms | **×10,2** | 7,85 ms | 1 / 1 |
| `PROC_CL_cloture_impacts` | `reutilise` | 0,70 ms | 0,44 ms | 0,13 ms | 5,50 ms | 5,94 ms | **×8,5** | 5,90 ms | 6 / 6 |
| `PROC_CL_vie_natures` | `reutilise` | 0,59 ms | 0,38 ms | 0,13 ms | 2,91 ms | 3,29 ms | **×5,6** | 3,66 ms | 15 / 28 |
| `PROC_MP_financement_taches` | `reutilise` | 0,63 ms | 0,41 ms | 0,21 ms | 3,03 ms | 3,44 ms | **×5,4** | 3,24 ms | 5 / 5 |
| `PROC_CL_cloture_points` | `reutilise` | 0,73 ms | 0,42 ms | 0,18 ms | 3,18 ms | 3,60 ms | **×4,9** | 3,41 ms | 15 / 0 |
| `PROC_MP_vie_synthese` | `reutilise` | 1,15 ms | 0,95 ms | 0,15 ms | 4,68 ms | 5,63 ms | **×4,9** | 4,64 ms | 1 / 1 |
| `PROC_MP_financement_reglements` | `reutilise` | 0,61 ms | 0,41 ms | 0,14 ms | 2,17 ms | 2,58 ms | **×4,2** | 2,46 ms | 0 / 0 |
| `PROC_MP_financement` | `reutilise` | 0,56 ms | 0,40 ms | 0,14 ms | 1,63 ms | 2,03 ms | **×3,6** | 1,98 ms | 1 / 2 |
| `PROC_CL_bilans` | `reutilise` | 2,43 ms | 1,61 ms | 0,17 ms | 6,92 ms | 8,52 ms | **×3,5** | 8,35 ms | 1 / 3 |
| `PROC_MB_postes_totaux` | `reutilise` | 0,72 ms | 0,49 ms | 0,12 ms | 2,04 ms | 2,53 ms | **×3,5** | 2,67 ms | 2 / 5 |
| `PROC_CL_bilans_registre` | `reutilise` | 0,69 ms | 0,52 ms | 0,09 ms | 1,77 ms | 2,29 ms | **×3,3** | 2,50 ms | 1 / 0 |
| `PROC_CL_vie_a_traiter` | `reutilise` | 0,55 ms | 0,42 ms | 0,08 ms | 1,39 ms | 1,81 ms | **×3,3** | 1,75 ms | 1 / 1 |
| `PROC_CL_vie_cycle` | `reutilise` | 0,61 ms | 0,36 ms | 0,10 ms | 1,66 ms | 2,02 ms | **×3,3** | 2,08 ms | 2 / 5 |
| `PROC_CL_vie_projets` | `reutilise` | 1,13 ms | 0,82 ms | 0,12 ms | 2,81 ms | 3,63 ms | **×3,2** | 3,29 ms | 1 / 1 |
| `PROC_MP_financement_abandon` | `reutilise` | 0,62 ms | 0,39 ms | 0,09 ms | 1,61 ms | 2,01 ms | **×3,2** | 1,90 ms | 0 / 0 |
| `PROC_MB_postes` | `reutilise` | 0,78 ms | 0,48 ms | 0,22 ms | 1,96 ms | 2,44 ms | **×3,1** | 2,72 ms | 20 / 40 |
| `PROC_CL_bilans_postes` | `reutilise` | 0,86 ms | 0,58 ms | 0,11 ms | 2,05 ms | 2,62 ms | **×3,0** | 2,66 ms | 5 / 8 |
| `PROC_MB_sommes_periodes` | `reutilise` | 1,23 ms | 0,32 ms | 0,27 ms | 2,64 ms | 2,96 ms | **×2,4** | 2,20 ms | 78 / 126 |
| `PROC_MB_impact` | `reutilise` | 0,70 ms | 0,52 ms | 0,10 ms | 1,09 ms | 1,61 ms | **×2,3** | 1,44 ms | 4 / 15 |
| `PROC_MB_perspectives` | `reutilise` | 0,68 ms | 0,50 ms | 0,08 ms | 1,08 ms | 1,58 ms | **×2,3** | 1,45 ms | 1 / 1 |
| `PROC_CL_bilans_projets` | `reutilise` | 0,83 ms | 0,55 ms | 0,10 ms | 1,22 ms | 1,76 ms | **×2,1** | 1,69 ms | 1 / 0 |
| `PROC_MP_reglements_cycles` | `reutilise` | 0,36 ms | 0,24 ms | 0,06 ms | 0,50 ms | 0,74 ms | **×2,0** | 0,69 ms | 0 / 0 |
| `PROC_CL_vie_resultats` | `reutilise` | 0,78 ms | 0,56 ms | 0,13 ms | 0,81 ms | 1,36 ms | **×1,7** | 1,38 ms | 2 / 3 |
| `PROC_MB_progression_excedent` | `reutilise` | 0,48 ms | 0,32 ms | 0,08 ms | 0,45 ms | 0,77 ms | **×1,6** | 0,71 ms | 0 / 0 |
| `PROC_CL_periodes` | `reutilise` | 0,30 ms | 0,14 ms | 0,10 ms | 0,31 ms | 0,45 ms | **×1,5** | 0,47 ms | 2 / 5 |
| `PROC_MP_vie_financement` | `reutilise` | 1,16 ms | 0,94 ms | 0,06 ms | 0,65 ms | 1,58 ms | **×1,4** | 1,48 ms | 4 / 15 |
| **TOTAL 27 PROCÉDURES** | **27/27** | **21,24 ms** | **14,11 ms (66,4 %)** | **3,51 ms (16,5 %)** | **67,09 ms** | **81,21 ms** | **×3,82** | **79,31 ms** | **166 / 267** |
| *Complément : 12 lectures `SELECT`* | *direct* | **3,11 ms** | — | — | — | — | — | — | *397 lignes (dont 360 échéances en 1,11 ms)* |

### Trois constats factuels majeurs révélés par nos mesures

1. **Constat #1 — Un gain déjà net (×3,82 global, jusqu’à ×10,4) qui s’amplifiera avec l’historique** :
   - Sur un profil encore léger (1 à 2 cycles clos), le cache économise déjà **`60 ms` par balayage complet** (`81,21 ms` → `21,24 ms`) et divise par **5 à 10** les calculs les plus complexes (clôture, bilans totaux, impacts, financement des tâches, natures).
   - Avec 24 ou 36 cycles clos et plusieurs centaines d’opérations par utilisateur, le calcul pur `FUNC_*` croît proportionnellement au nombre de périodes et de lignes, alors que la lecture de `<SEC>_res_*` reste quasi constante (`0,06` à `0,27 ms` sur index primaire `(user_id, id)`).
2. **Constat #2 — Le vrai plafond du cache chaud est le recalcul répété des empreintes (`66,4 %` du temps chaud)** :
   - Sur les `21,24 ms` à chaud, **`14,11 ms` (66,4 %)** partent dans `FUNC_*_entrees` + `string_agg` + `md5`, contre seulement **`3,51 ms` (16,5 %)** pour lire les `27` tables `<SEC>_res_*` (et `3,62 ms` de surcoût PL/pgSQL/curseurs).
   - Cause directe dans le code SQL : les procédures d’une même famille réévaluent en cascade la même fonction `*_entrees_communes` dans une même transaction HTTP (par exemple `FUNC_CL_bilans_entrees_communes` est évaluée **5 fois**, `FUNC_MP_financement_entrees` **4 fois**, `FUNC_CL_cloture_entrees_communes` **3 fois**, `FUNC_CL_vie_entrees_communes` **3 fois**). Sur `PROC_MP_vie_financement` (`15-projets-finances.sql:160-187`), l’empreinte (`0,94 ms`, qui cumule `financement_entrees` + `sommes_entrees` + `VIEW_MP_imputations`) coûte plus cher que le calcul pur (`0,65 ms`).
   - **Levier d’optimisation immédiat** : mémoïser l’empreinte commune d’une famille dans une variable de transaction PostgreSQL (`current_setting('rjs.empr.<famille>', true)` / `set_config(..., true)`) ou pré-valider via la révision de partition `(user_id, revision)` + révision `PARAM_*` + `jour` ramènerait les `27` procédures à chaud vers **`5–7 ms`** (**×12 à ×15** vs le froid) sans jamais casser le modèle d’empreinte.
3. **Constat #3 — Surcharge cachée des `pages: ['/api/bpm']` (`13` à `26` lots par requête GET)** :
   - L’inspection de `socle.store.lotsDe(path)` révèle que **13 lectures** déclarent le préfixe générique `pages: ['/api/bpm']`. Résultat : même des routes légères comme `/api/bpm/setup`, `/api/bpm/cycle/clock`, `/api/bpm/cost-centers` ou `/api/bpm/preparation` déclenchent **au minimum 13 lots** (moyenne **17,0 lots/GET**, pic **26 lots** sur `/api/bpm/life-management`). Restreindre `pages` aux routes réellement consommatrices réduirait mécaniquement le temps de réponse de toutes les routes annexes.
   - Observation complémentaire : lors d’un démarrage à froid concurrent (3 requêtes HTTP simultanées), `fileDuPool` protège proprement les écritures (`enregistre` puis `deja_enregistre`), mais `apresLecture` ne journalise dans `PARAM_lancements` que les appels `'total'`, sans tracer la durée de l’`'enregistrer'` asynchrone.

## 4.5 Verdict technique et règles de conception à suivre dans les évolutions

**Verdict** : le pattern **Procédures à empreinte / cache résultat** est **pleinement validé, mature et économiquement rentable**. Il doit être **systématiquement appliqué** à tout nouveau traitement métier agrégé ou multi-périodes en base, selon quatre règles strictes :

1. **Quand créer une procédure cachée (`PROC_*`) vs une simple lecture `SELECT`** :
   - Créer une **`PROC_<SEC>_<nom>`** dès que le calcul croise plusieurs tables, agrège des périodes, évalue des formules dynamiques `PARAM_formules` ou coûte `> 0,5 ms` à froid (tous les tableaux de bord, bilans, clôtures, financements, projections).
   - Garder une **simple lecture `SELECT`** (comme les `12` lectures actuelles qui ne coûtent au total que `3,11 ms`) pour une projection élémentaire mono-table ou une vue directe (`VIEW_MP_projets`, `VIEW_PT_patrimoine`, `FUNC_MB_echeances` bornée).
2. **Empreinte minimale et exacte** : ne projeter dans `FUNC_*_entrees` que les colonnes strictement lues par le calcul + exactement les clés `PARAM_formules` et `PARAM_reglages` consommées. Éviter d’empiler deux `*_entrees` entières si une sous-sélection dédiée suffit.
3. **Ciblage précis de `pages`** : déclarer dans `<module>/lectures.mjs` la liste explicite des routes consommatrices plutôt que le préfixe large `'/api/bpm'`.
4. **Pureté des fonctions `FUNC_*`** : ne jamais mettre de `INSERT`/`UPDATE`/`DELETE` ni de `trigger` caché dans une fonction de calcul ; seule la procédure `PROC_*` en mode `'enregistrer'` écrit dans `<SEC>_ent_*` et `<SEC>_res_*`.

---

# Partie 5 · Axe 3 — Étude descendante des liens entre couches

## 5.1 Cartographie descendante complète, de l’écran jusqu’au socle PostgreSQL

Partons maintenant du **sommet** — ce que l’utilisateur voit et clique — et redescendons méthodiquement chaque interface entre couches jusqu’au moteur PostgreSQL :

```mermaid
flowchart TD
  subgraph E1["ÉTAGE 1 (Haut) · Couches de présentation utilisateur (web/src/app/)"]
    MPV["Mon Projet de Vie (active · 2 892 L propres)\nmpv.application.ts · MpvCadre · 19 fichiers pages/\nparcours/ (6) · MpvActions · mpvPonts · fork RJSF x-interface"]
    ASTRA["BPM-Astra (historique gelée · 1 510 L propres)\nastra.application.ts · AstraPartFrame · astra-parts.ts"]
    SEC["Applications autonomes de section (4 712 L)\nsections/{quotidien,projets,budget,patrimoine,cycles} (PRINCE2)"]
  end

  subgraph E2["ÉTAGE 2 · Dossier bpm/ spécialisable par interface & Socle Front"]
    BPM_COPY["Spécialisation par copie assumée (règle 11/12/2026)\nbpm/ (Astra · 31 513 L) · mon-projet-de-vie/bpm/ (MPV · 31 513 L)\nRegroupe connexion BpmApi (359 L) + DTO + 8 contrôleurs + écrans de base\nAutonomie totale par interface · seul invariant commun = API HTTP additive"]
    GN["Grand noyau front : platform/grand-noyau.ts (165 exports)\ncore/api.service.ts (Api · 485 L) · core/rjsf-texte/ · platform/sections.ts"]
    INT["4 Intercepteurs HTTP (app.config.ts)\nX-User-Id · dataChanges · authRequired · X-Interface"]
    SSE["DataChanges (/api/changes SSE) -> BpmRefresh (debounce 250 ms)"]
  end

  subgraph E3["ÉTAGE 3 · Frontière HTTP/SSE & Module applicatif BPM (N3)"]
    HTTP["api/src/http.mjs (198 routes · CSRF/Host/Origin · Auth · RBAC)\nwithin(userId, screens: path) · dansLInterface · openChanges SSE"]
    BPM_API["api/src/modules/bpm/ (N3 · 33 f · 6 345 L)\n81 routes · 24 lectures · 36 métriques · 7 vars · 12 om.command"]
  end

  subgraph E4["ÉTAGE 4 · Middlewares N2 & Noyau transverse N0-N1"]
    MW["Middlewares N2 : cycle (tech) · calendar / navigation / applications (transverses)\nbudget (métier · 3 039 L · 27 cmd) · patrimoine (métier · 753 L · 4 cmd)\nFaçades api.mjs + 18 extensions (22 fournisseurs) + 1 composition"]
    NOY["Noyau N0-N1 : api/src/socle/ (8 781 L JS + 25 374 L RJSF)\ncore (N1) · users · administration · object-management\nRegistry · scope.mjs · ObjectManager · DataManager · createLectures"]
  end

  subgraph E5["ÉTAGE 5 (Bas) · Connecteurs directs PostgreSQL & Ce qu'ils servent"]
    PG_RT["Runtime UNIQUE : api/src/socle/data/engines/sgbd.mjs (seul import pg)\n+ pg-payload.mjs + pg-screens.mjs + tables.mjs\nSert : store.mjs · lectures.mjs · om · http.mjs (LISTEN/NOTIFY) · parameters"]
    PG_OPS["Outillage hors runtime : base-de-donnees/{scripts/base.mjs,installation/*}\nSert : CI · dev · sauvegardes · réinstallation vierge & bascule Mac"]
    DB[("PostgreSQL rjs_forecast\n109 tables · 24 vues · 121 fonctions · 33 procédures · 39 lectures")]
  end

  MPV --> BPM_COPY
  ASTRA --> BPM_COPY
  SEC --> GN
  BPM_COPY --> INT
  GN --> INT
  INT --> HTTP
  HTTP -. "SSE /api/changes" .-> SSE -.-> BPM_COPY
  HTTP --> BPM_API
  HTTP --> MW
  HTTP --> NOY
  BPM_API --> MW
  BPM_API --> NOY
  MW --> NOY
  NOY --> PG_RT --> DB
  PG_OPS -. "DDL + reload + verif" .-> DB
```

## 5.2 Couche Présentations : BPM-Astra (historique) vs Mon Projet de Vie (active)

Les deux présentations de BPM consomment **exactement les mêmes routes HTTP** et les **mêmes données SQL**, mais proposent deux architectures d’expérience radicalement différentes :

| Dimension | BPM-Astra (`/bpm-astra` — historique gelée) | Mon Projet de Vie (`/mon-projet-de-vie` — active) |
|---|---|---|
| **Principe d’organisation** | Par **5 sections métier** (`ASTRA_PARTS` : *Mon quotidien*, *Mes projets*, *Mon budget*, *Patrimoine*, *Cycles*). | Par **page centrale + parcours cyclique** (`MPV_ETAPES` : *Mon quotidien* + 5 étapes numérotées *1. Préparer* → *5. Patrimoine*, groupées en 3 rubriques de menu *Quotidien*, *Projets*, *Cycles*). |
| **Volume propre** | `14` fichiers / `1 510` lignes (`astra.application.ts`, `astra-part.ts`, `astra-parts.ts`, `astra-bridges.ts`, `astra.page.ts`, 3 wrappers `14` L). | `39` fichiers / `2 892` lignes propres (`mpv.application.ts`, `mpv-parcours.ts`, `cadre/` [`mpv-cadre`, `mpv-actions`, `mpv-ponts`], `parcours/` [`6` étapes], `pages/` [`19` fichiers]). |
| **Vocabulaire / RJSF Texte** | Catalogue standard (`x-interface` par défaut). | Fork dédié `x-interface: mon-projet-de-vie` (`contenus/mon-projet-de-vie/`), phrases à trous plus accessibles sans toucher au code backend. |
| **Navigation & liens** | `ASTRA_ORDER` + `ASTRA_LINKS` + `astraBridges()`. | `MPV_ORDRE` + `mpvOngletsDe()` + `mpvPonts()` + `mpvPagePath()` (traduit plus de 50 anciennes adresses métier via `BPM_PAGE_PATH`) + masquage automatique des liens doublant un onglet (`mpvLienDoubleUnOnglet`). |
| **Créations rapides** | Boutons contextualisés dans chaque page. | Service `MpvActions` injecté dans le cadre : modales universelles accessibles depuis n’importe quel écran (raccourcis `D` dépense, `E` entrée, `P` projet, `T` tâche, `O` objectif) + toast 6 s. |
| **Applications autonomes** | Inscrites directement dans `ASTRA_PARTS` via `web/src/app/sections/inscriptions.ts`. | Isolée dans son parcours (les applications autonomes vivent sous leurs sections dédiées). |
| **Statut de maintenance** | **Gelée** (témoin de non-régression, plus d’évolution fonctionnelle). | **Interface principale en développement actif**. |

## 5.3 Le rôle exact de `bpm/` : spécialisation par copie assumée et constat réel de divergence

Un point fondamental — clarifié avec Roosevelt et vérifié directement dans le code — doit être posé sans aucune ambiguïté :

> **Dans l’architecture de RJS Forecast, `bpm/` est volontairement le dossier qui regroupe la connexion API (`BpmApi` + modèles DTO + états partagés) ET les écrans d’interface de base, et ce dossier a été volontairement dupliqué par interface (`web/src/app/bpm/` pour BPM-Astra, `web/src/app/mon-projet-de-vie/bpm/` pour Mon Projet de Vie, et demain `<nouvelle-interface>/bpm/`) afin que chaque interface puisse se spécialiser librement (élaguer, repenser, surcharger) sans jamais gêner ni casser les autres interfaces.**

Le seul invariant partagé entre toutes les interfaces et le back office est **l’API HTTP (`/api/*`)**, protégée par la règle de **contrat strictement additif** (`api/scripts/contrat-additif.mjs`, `api/test/contrat/routes-api.json`, `api/test/contrat/ecritures-api.json`). Chaque copie conserve sa traçabilité d’origine (`origine: { interface: 'bpm-astra', commit: '4780bd1983d2' }`), et `api/test/application-isolation.test.mjs` empêche toute interface d’importer une autre interface.

### Ce que révèle notre `diff` forensique réel sur les deux copies aujourd’hui

Pour comparer objectivement l’intention et l’état réel du code, nous avons comparé fichier par fichier les **215 fichiers communs** (`178` fichiers code + `37` specs) entre `web/src/app/bpm/` et `web/src/app/mon-projet-de-vie/bpm/` :

1. **Dans la copie `mon-projet-de-vie/bpm/` (`178` fichiers code / `31 513` lignes)** :
   - **107 fichiers** sont identiques octet pour octet ;
   - **107 fichiers** ne diffèrent **que** par la profondeur des chemins relatifs (`../core/` → `../../core/`, `../../projects/` → `../../../projects/`) ;
   - **0 / 178 fichier de code** ne présente encore de divergence fonctionnelle ou visuelle ; seul **1 fichier de test** (`web/src/app/mon-projet-de-vie/bpm/life/life-volets.spec.ts`) diffère.
   - Cela signifie que le filet de sécurité par copie fonctionne parfaitement (Astra est 100 % protégée), mais que la spécialisation interne de `mon-projet-de-vie/bpm/` n’a pas encore commencé son élagage.
2. **Toute la spécialisation actuelle de Mon Projet de Vie vit dans ses `19` fichiers `pages/` (`web/src/app/mon-projet-de-vie/pages/`)**, qui se répartissent exactement en 3 familles :
   - **11 pages façades minces (`12` à `37` lignes)** : délèguent entièrement l’affichage à un composant `<app-bpm-*>` / `<bpm-*>` de leur copie locale en fournissant `BPM_PAGE_PATH = mpvPagePath` et `BPM_CORE_LINKS = false` (`mpv-bilans`, `mpv-cloture`, `mpv-objectif`, `mpv-patrimoine`, `mpv-projet`, `mpv-projets`, `mpv-reglements`, `mpv-calendrier`, `mpv-plafonds`, `mpv-poste`, `mpv-registre`, `mpv-taches`).
   - **2 fichiers de composition par onglets/volets** (`mpv-mouvements.page.ts` `64` L, `mpv-volets.ts` `18` L) : regroupent *Registre*, *Plafonds*, *Postes* et *Détail d’un poste* sous une même vue `?volet=…`.
   - **5 pages à présentation spécifique (`87` à `224` lignes)** : `mpv-quotidien.page.ts` (`87` L), `mpv-budget.page.ts` (`110` L), `mpv-postes.page.ts` (`125` L), `mpv-objectifs-dates.page.ts` (`196` L) et `mpv-cycle-reglages.page.ts` (`224` L). **Observation clé** : ces 5 pages injectent directement `BpmApi` + `bpmLoader` dans le composant de présentation, et **0 page MPV n’étend aujourd’hui l’un des 8 `Bpm*Controller`** présents dans `bpm/` (ces 8 contrôleurs ne sont étendus *que* par les 8 `Bpm*Page` internes à `bpm/`).
3. **Un couplage résiduel côté `sections/`** : `web/src/app/sections/inscriptions.ts` importe encore le type `InscriptionApplication` depuis `../astra/cadre`, rattachant nominalement les applications autonomes au nom de l’archive historique Astra.

## 5.4 Comment standardiser connexion API vs présentation pure sans jamais brider la spécialisation

Roosevelt a posé une question centrale pour la suite du projet : **comment standardiser la création d’une couche de présentation afin de ne jamais avoir à toucher à la couche qui connecte aux API et fonctions métier, et de n’avoir à gérer que la présentation pure pour Astra, Mon Projet de Vie ou toute future interface ?**

L’audit montre que le problème **n’est pas** « faut-il copier ou ne pas copier `bpm/` ? », mais plutôt le fait que **à l’intérieur même de `bpm/` (et de `web/src/app/mon-projet-de-vie/bpm/contrat-interface/ecrans.ts` qui réexporte 154 symboles en vrac), trois responsabilités de natures différentes sont mélangées** :
1. **La couche Connexion & Contrat API (purement technique, 100 % stable et additive)** : `BpmApi` (`359` L), les modèles DTO typés alignés sur `shared/api/contracts.d.mts`, `bpmLoader`, `BpmRefresh`, `BpmDrafts`, `bpmQueryState`, `BpmPageContext`.
2. **La couche Logique d’écran « headless » (état réactif, chargement, filtres, soumissions, erreurs — sans aucun HTML ni CSS)** : les `8` `Bpm*Controller` existants (qu’il manque encore sur les `5` écrans personnalisés de MPV : Quotidien, Budget récurrent, Postes, Objectifs datés, Réglages cycle).
3. **La couche Présentation pure (templates HTML, SCSS, bandeaux, agencements, parcours, ponts, modales)** : tout ce qui rend *Mon Projet de Vie* distinct de *BPM-Astra* ou d’une future interface mobile/pro.

Trois architectures cibles sont comparables objectivement :

| Critère | Modèle actuel (copie mixte complète `bpm/`) | **Option A · Scission interne dans chaque copie** (`<ui>/bpm/{connexion,presentation}/`) | **Option B · Connecteur & Contrôleurs headless partagés + Présentations 100 % souveraines** *(recommandé à terme)* |
|---|---|---|---|
| **Souveraineté de chaque interface** | Totale (copie isolée). | Totale (chaque copie possède son `presentation/` et son `connexion/`). | **Totale sur la présentation** (chaque interface a son propre dossier d’écrans/templates/parcours/styles, zéro couplage inter-interfaces). |
| **Effort pour créer une 3e interface** | Copier `31 513` L mixtes puis démêler ce qui relève de l’API vs de l’UI. | Copier `connexion/` tel quel + créer uniquement `presentation/`. | **Minimal** : importer le connecteur additif (`BpmApi` + `13` contrôleurs headless) et n’écrire **que** la présentation (HTML/SCSS/parcours). |
| **Maintenance lors d’une nouvelle route API additive** | Il faut mettre à jour `BpmApi` + DTO dans **chaque** copie d’interface qui l’utilise. | Idem (synchronisation manuelle de `connexion/` dans chaque copie). | **1 seul endroit** (`platform/bpm-connexion/`), strictement additif, vérifié automatiquement contre `routes-api.json` et `shared/api/contracts.d.mts`. |
| **Risque de casser BPM-Astra (archive)** | Nul. | Nul (Astra garde sa copie intacte). | **Nul** (BPM-Astra reste figée sur sa copie actuelle `web/src/app/bpm/` ; seules Mon Projet de Vie et les futures interfaces consomment le connecteur standardisé). |
| **Coût de mise en place immédiat** | 0 (déjà en place). | Faible (réorganisation de répertoires dans `mon-projet-de-vie/bpm/` + 5 contrôleurs). | Progressif en 3 jalons sans big bang ni rupture de contrat. |

### Trajectoire de standardisation pragmatique en 3 jalons (zéro risque pour Astra)

1. **Jalon 1 — Séparer proprement dans `mon-projet-de-vie/bpm/` (Option A immédiate)** : scinder `web/src/app/mon-projet-de-vie/bpm/contrat-interface/ecrans.ts` (`154` exports) en deux barils explicites :
   - **`connexion.ts`** : `BpmApi`, DTO, `bpmLoader`, `BpmRefresh`, `BpmDrafts`, `bpmQueryState`, `BpmPageContext`, et les contrôleurs headless ;
   - **`composants.ts`** : uniquement les composants visuels `<bpm-*>` / `<app-bpm-*>` et styles.
   Extraire les **5 contrôleurs headless manquants** (Quotidien, Budget récurrent, Postes, Objectifs datés, Réglages cycle) afin qu’**aucune page de présentation MPV n’appelle jamais `BpmApi` directement**.
2. **Jalon 2 — Élaguer progressivement `mon-projet-de-vie/bpm/composants/`** : à mesure que chaque écran MPV adopte sa présentation propre, supprimer le composant hérité d’Astra correspondant dans `mon-projet-de-vie/bpm/` (en laissant `web/src/app/bpm/` d’Astra totalement intact). Déplacer aussi `InscriptionApplication` de `astra/cadre` vers `web/src/app/platform/sections.ts`.
3. **Jalon 3 — Promouvoir `connexion/` en module standard additif (Option B)** : une fois les `13` familles de contrôleurs headless stabilisées et générées/vérifiées contre `shared/api/contracts.d.mts`, toute nouvelle interface (ex. mobile, conseiller, pro) se branche directement sur ce connecteur standardisé et **ne contient littéralement que sa couche de présentation pure** (HTML, SCSS, parcours, fork RJSF Texte).

## 5.5 Liens descendants intermédiaires : Front ↔ API/SSE ↔ Modules ↔ Noyau ↔ Base

### Lien 1 · Front (`bpm/` & Grand noyau) ↔ Serveur HTTP & SSE (`api/src/http.mjs`)
- **Transport HTTP (`web/src/app/core/api.service.ts`)** : tous les appels passent par `Api` (`485` L) et **4 intercepteurs** déclarés dans `app.config.ts` :
  1. `userContext` : injecte `X-User-Id` (profil actif) ;
  2. `interface` : injecte `X-Interface` (`mon-projet-de-vie` ou absent pour Astra) afin que le serveur serve les textes du bon fork RJSF Texte (`dansLInterface`) ;
  3. `dataChanges` : relie les écritures à la cohérence du flux temps réel ;
  4. `authRequired` : gère la reconnexion sur `401`.
- **Idempotence & Concurrence** : chaque création transmet `X-Request-Key` (généré par `newRequestKey()`) et chaque modification transmet `expectedRevision` ; le serveur rejette toute écriture concurrente (`CONFLICT` `409`) sans écraser silencieusement.
- **Contrat additif vérifié** : les **198 routes** sont figées dans `api/test/contrat/routes-api.json` et les **39 routes d’écriture** dans `api/test/contrat/ecritures-api.json`.
- **Canal temps réel SSE (`/api/changes`)** : `DataChanges` maintient la connexion `EventSource` ; à chaque notification `PG NOTIFY` reçue après `COMMIT`, `BpmRefresh` déclenche un rechargement débouncé (`250 ms`) des `bpmLoader` actifs. Les limites `SOCLE_MAX_SSE` (`1000`) et `SOCLE_MAX_SSE_PER_USER` (`10`) protègent le serveur, et la révocation de session ferme instantanément les flux SSE associés (`closeSseFor()`).

### Lien 2 · Module applicatif BPM (`N3`) ↔ Middlewares (`N2`) ↔ Noyau (`N1`–`N0`)
- **Règle de sens unique** : `N3 (bpm)` → `N2 (budget, patrimoine, calendar, navigation, applications, cycle)` → `N1 (core)` → `N0 (socle, users, administration, object-management)`.
- **Façades publiques inter-modules (règle P3)** : BPM et les middlewares n’importent jamais les fichiers internes d’un autre module, mais uniquement sa façade officielle (`api/src/modules/budget/api.mjs`, `api/src/modules/patrimoine/api.mjs`) ou son instance montée dans `socle.modules.<id>`.
- **Remontée contrôlée (Inversion de dépendance)** : les `18` extensions (`22` fournisseurs) et la composition `initialUserBundle` détaillées en [Section 2.2](#22-lecture-ascendante-détaillée--de-postgresql-jusquaux-présentations-angular) sont le **seul** canal par lequel une couche basse invoque une couche haute, vérifié automatiquement par les tests d’isolation (`api/test/`).
- **Portée déclarée (`reads` / `kinds` / `scope.mjs`)** : chaque module déclare explicitement les `kinds` qu’il possède et ceux qu’il a le droit de lire ; le moteur `scope.mjs` empêche tout module de lire ou muter un objet hors de son périmètre déclaré.

### Lien 3 · Tout ce qui est connecté directement à PostgreSQL — et ce qu’il sert de l’autre côté

Cette cartographie exhaustive garantit qu’**aucun accès clandestin à la base n’existe** dans le projet :

| Connecteur direct PostgreSQL | Mode | Ce qu’il lit / écrit en base | Ce qu’il sert de l’autre côté |
|---|---|---|---|
| **`api/src/socle/data/engines/sgbd.mjs`** *(UNIQUE import `pg` de tout `api/src/`)* | Runtime serveur | Pool principal `pg.Pool` + connexion dédiée `LISTEN` ; vérifie `outils.FUNC_version_code()` au boot ; exécute les transactions `BEGIN/COMMIT/ROLLBACK`, les `INSERT/UPDATE/DELETE` sur les `43` collections, et `NOTIFY` post-commit. | Sert **`store.mjs` (`DataManager`)**, **`Object Management` (`om.command`)**, **`administration` (`PARAM_formules` / `PARAM_reglages`)**, et **`http.mjs` (`subscribeChanges` pour SSE `/api/changes`)**. |
| **`api/src/socle/data/engines/pg-screens.mjs`** *(passe par le pool de `sgbd.mjs`)* | Runtime serveur | Exécute en `REPEATABLE READ READ ONLY` les `39` lectures nommées (`27` `CALL PROC_*` + `12` `SELECT`), puis en arrière-plan (`fileDuPool`) les `CALL PROC_*('enregistrer')` et `outils.PROC_journaliser`. | Sert **`api/src/socle/data/lectures.mjs`** (`socle.lecture(state, nom)`) pour tous les handlers `GET` de `core`, `budget`, `patrimoine` et `bpm`. |
| **`api/src/socle/data/engines/pg-payload.mjs` & `tables.mjs`** *(passent par `sgbd.mjs`)* | Runtime serveur | Mappe les colonnes SQL typées (`snake_case` / `camelCase`, dates, `bigint`, `jsonb`) vers les objets JS de `state` et inversement. | Sert la cohérence bidirectionnelle entre les `43` tables métier SQL et les collections en mémoire d’`Object Management`. |
| **`base-de-donnees/installation/{installer,recharger,version,base-essai}.mjs`** | Hors runtime (CLI / CI / Tests) | `CREATE DATABASE`, DDL des `109` tables et `177` index, exécution des `20` scripts `objets/*.sql`, injection `PARAM_*`, `FUNC_version_code()`, import des sauvegardes. | Sert **`base-de-donnees/scripts/base.mjs`**, la **CI GitHub Actions**, les **tests API (`92`)** et les **E2E (`13`)**. |
| **`base-de-donnees/scripts/base.mjs`** | Hors runtime (Opérations Mac) | Sauvegarde horodatée, création base neuve, réinstallation, rechargement, vérification (`22 CHECK`, `0` orphelin), archivage `rjs_forecast_avant_*` et bascule atomique. | Sert les commandes `npm run base:{verifier,mettre-a-jour,…}` pour maintenir le Mac synchronisé avec `main`. |

---

# Partie 6 · Comparaisons croisées, réalignement et manuel normatif d’évolution

## 6.1 Comparaisons croisées de ce qui est comparable

### Comparaison 1 · Lectures SQL : `SELECT` direct vs Procédure à empreinte (`PROC_*`)
| Critère | `12` lectures `SELECT` directes | `27` procédures `PROC_*` à empreinte |
|---|---|---|
| **Temps total mesuré (Roosevelt)** | **`3,11 ms`** (toutes les 12 réunies, dont `360` échéances en `1,11 ms`). | **`21,24 ms`** à chaud (`reutilise`) vs **`81,21 ms`** à froid (**×3,82**, jusqu’à **×10,4**). |
| **Tables dédiées** | `0` table supplémentaire. | `54` tables (`27` `*_ent_*` + `27` `*_res_*`) + `3` tables `PARAM_*`. |
| **Usage optimal** | Vues simples, listes unitaires, projections sans agrégats lourds. | Calculs multi-tables, multi-périodes (12 à 36 cycles), formules dynamiques `PARAM_formules`. |

### Comparaison 2 · Les deux interfaces utilisateur sur le même socle
| Critère | BPM-Astra (`/bpm-astra`) | Mon Projet de Vie (`/mon-projet-de-vie`) |
|---|---|---|
| **Logique de navigation** | Technique / par **5 sections** (miroir de la base). | Guidée / par **page centrale + 5 étapes du cycle**. |
| **Couplage au back office** | Strictement HTTP + SSE (contrat additif). | Strictement HTTP + SSE + `X-Interface: mon-projet-de-vie`. |
| **Usage des `8` `Bpm*Controller`** | Étendus par les `8` `Bpm*Page` dans `web/src/app/bpm/`. | `0` extension directe aujourd’hui (`11` façades, `2` volets, `5` pages appelant `BpmApi`). |
| **État de divergence de sa copie `bpm/`** | Référence d’origine (`178` fichiers code). | `0/178` divergence code à ce jour (spécialisation dans les `39` fichiers propres). |

## 6.2 Les neuf écarts factuels entre la documentation existante et le code réel

Notre audit direct du code, de la base vivante et des documents existants met en évidence **9 écarts factuels concrets** à réaligner progressivement pour que l’ensemble du dossier `docs/` reste parfaitement synchronisé :

| # | Document / Fichier | Ce qui y est écrit aujourd’hui | Réalité mesurée au 18/12/2026 (`main` @ `81c2481`) | Action de réalignement recommandée |
|---|---|---|---|---|
| **E1** | `docs/ARCHITECTURE.md` | Date du 15/12 ; cite `647` paramètres, `32` métriques, `22` collections, `320` exports et évoque encore du DDL au démarrage. | **`649` paramètres** (`496` `PARAM_reglages`), **`36` métriques** (+ `23` variables), **`43` collections** (`PARAM_tables`), **`334` exports** (`interface-site.json`), **0 DDL au démarrage**. | Mettre à jour les chiffres et supprimer toute mention de DDL au boot dans `docs/ARCHITECTURE.md`. |
| **E2** | `docs/ARCHITECTURE.md` | Liste `18` extensions en omettant `recurringIncomeCents` ou en confondant extensions et compositions. | Exactement **18 extensions distinctes (`22` fournisseurs)** — incluant **`recurringIncomeCents`** — plus **1 composition** (`initialUserBundle`). | Aligner le tableau des extensions sur l’inventaire exact de la [Section 2.2](#22-lecture-ascendante-détaillée--de-postgresql-jusquaux-présentations-angular). |
| **E3** | `docs/ARCHITECTURE.md` | Omet `shared/api/contracts.d.mts` et `shared/calc/formula-sql.mjs` dans la description de `shared/`. | `shared/` contient **`11` fichiers (`1 053` L)** dont ces deux pièces centrales de contrat et compilation SQL. | Compléter la section `shared/` dans `docs/ARCHITECTURE.md`. |
| **E4** | `docs/ARCHITECTURE.md` | Décrit Mon Projet de Vie comme « 8 façades OnPush ». | **`11` façades minces + `2` compositors de volets + `5` pages propres appelant `BpmApi`**, et **`0` page MPV étendant un `Bpm*Controller`**. | Corriger la description de la couche MPV pour refléter la structure réelle des `19` fichiers `pages/`. |
| **E5** | `docs/bascule-des-calculs-en-base.md` | Cite `40` lectures nommées. | **`39` lectures nommées** (`27` `CALL` + `12` `SELECT` dans `03-lectures.sql` ; le mot `liste` en ligne 3 était un commentaire, pas une 40e lecture). | Rectifier `40` → `39` lors de la prochaine mise à jour du suivi. |
| **E6** | `docs/bascule-des-calculs-en-base.md` | Cite `120` fonctions SQL. | **`121` fonctions en `pg_proc`** (`120` cataloguées dans `PARAM_objets_sql` + `outils."FUNC_version_code"()` injectée par `installer.mjs`). | Préciser `120` cataloguées + `1` fonction de versionnement (`121` en `pg_proc`). |
| **E7** | `docs/bascule-des-calculs-en-base.md` | Mentionne `11` bases archivées sur le Mac. | **`12` bases archivées** (`rjs_forecast_avant_*`) depuis la mise à jour post-PR #207 du 18/12/2026 (`rjs_forecast_avant_20261218_1556`). | Actualiser le compteur (ou noter qu’il s’incrémente à chaque `base:mettre-a-jour`). |
| **E8** | `web/src/app/mon-projet-de-vie/bpm/contrat-interface/declaration.ts` vs `scripts/mode-pr.mjs:33-35` | L’en-tête de `declaration.ts` évoque encore l’ancien modèle de contrat partagé piloté uniquement par BPM-Astra. | Depuis le 11/12/2026 (`scripts/mode-pr.mjs`), `mon-projet-de-vie/bpm/` est une **copie souveraine par interface**, et Astra est gelée. | Harmoniser le commentaire d’en-tête de `declaration.ts` dans la copie MPV avec la règle de spécialisation par copie. |
| **E9** | `web/src/app/sections/inscriptions.ts` | Importe le type `InscriptionApplication` depuis `../astra/cadre`. | Les applications autonomes (ex. PRINCE2) relèvent du **Grand noyau / sections**, pas de l’archive historique Astra. | Déplacer `InscriptionApplication` dans `web/src/app/platform/sections.ts` lors d’une PR socle dédiée. |

## 6.3 Manuel normatif : où placer chaque évolution et les dix invariants absolus

Ce manuel sert de **boussole opérationnelle** pour Roosevelt et pour tout agent IA avant d’écrire la moindre ligne de code.

### Arbre de décision : où placer une nouvelle fonctionnalité ?

| Besoin d’évolution | Couche cible exacte | Fichiers à toucher | Ce qu’il ne faut JAMAIS faire |
|---|---|---|---|
| **Nouvelle entité persistée** | Base + `schema/` + Module propriétaire (`N1`/`N2`/`N3`) | `base-de-donnees/schema/{declarations,tables-de-base}.mjs`, `kinds` du module, `05-controles.sql` (`CHECK` + orphelins), `recharger.mjs` si migration. | Ajouter une table hors préfixe de section ou lancer du DDL au démarrage de l’API. |
| **Nouvelle règle ou formule métier** | `PARAM_formules` / `PARAM_reglages` + `base-de-donnees/objets/` | Catalogue formules/réglages, `00-filtres.sql` / `00-regles.sql` / `10..18-*.sql`, test API. | Coder une addition ou un pourcentage métier en dur dans un composant Angular ou un handler JS. |
| **Nouveau calcul agrégé ou multi-périodes** | Procédure SQL cachée (`PROC_<SEC>_*`) | `FUNC_*`, `FUNC_*_entrees`, `<SEC>_ent_*`, `<SEC>_res_*`, `PROC_*`, `03-lectures.sql`, `<module>/lectures.mjs` avec `pages` ciblées. | Créer un `TRIGGER` SQL ou déclarer `pages: ['/api/bpm']` par paresse. |
| **Nouvelle mutation métier** | `om.command()` dans le module propriétaire | Commande `om.command`, validation `expectedRevision` + `X-Request-Key`, gardes via extensions, route additive, `ecritures-api.json` + `routes-api.json`. | Muter une table en dehors d’`Object Management` ou casser/supprimer un champ d’une route existante. |
| **Interaction d’une couche basse vers une couche haute** | Extension dans `socle.registry` | Déclarer le fournisseur dans `extensions: {}` du module haut, consommer via `socle.registry.extensions(...)` dans le module bas. | Importer directement un fichier de `bpm/` dans `core/`, `budget/` ou `patrimoine/`. |
| **Nouveau libellé ou message utilisateur** | RJSF Texte Management | Catalogue JSON (`api/src/socle/rjsf-texte/` + fork `mon-projet-de-vie` si vocabulaire adapté), appel `texteDuSite(...)` / `TextePipe` avec phrase entière à trous. | Écrire des morceaux de phrases concaténés en dur dans HTML/TS/JS. |
| **Nouvel écran ou refonte UX dans Mon Projet de Vie** | Présentation `web/src/app/mon-projet-de-vie/` | `parcours/`, `pages/`, contrôleur headless dans `mon-projet-de-vie/bpm/`, `mpv-parcours.ts`, specs Angular + E2E. | Modifier `web/src/app/astra/` ou `web/src/app/bpm/` (archive), ou importer un module d’une autre interface. |
| **Nouvelle application autonome de section** | `web/src/app/sections/<sec>/` + `api/src/modules/applications/` | `fonctionnalites/` (données pures), `application/` (écrans), tables `AA_<SEC>_*` + vues `04-*.sql`. | Mélanger ses tables avec `MB_*`/`CL_*` ou coupler son modèle au budget de vie sans contrat explicite. |

### Les dix invariants absolus (règles non négociables)

1. **Un seul point d’import `pg` en runtime** : `api/src/socle/data/engines/sgbd.mjs`.
2. **Zéro DDL au démarrage serveur** : la base est toujours installée/rechargée par `base-de-donnees/installation/installer.mjs` et contrôlée par `outils."FUNC_version_code"()`.
3. **Zéro trigger SQL, zéro cache sur fonction pure** : toute mise en cache SQL suit le pattern `PROC_*` à empreinte MD5 (`entrees` / `total` / `enregistrer`).
4. **Zéro mutation hors `om.command()`** : révision optimiste, idempotence `X-Request-Key`, audit et notification SSE garantis sur 100 % des écritures.
5. **Zéro donnée inventée** : inconnu reste `NULL`, jamais `0 €` silencieux.
6. **Réservation ≠ Dépense** : enveloppes, parts et dépassements ne prélèvent jamais un centime ; seule une opération réglée validée impute le cycle ou le patrimoine.
7. **Un seul accord actif par tâche** (`ONE_ACCORD_PER_TASK`) et **capitalisation unique par clôture**.
8. **API HTTP strictement additive** : toute nouvelle interface ou évolution ajoute des routes/champs sans jamais casser un contrat existant (`routes-api.json`, `ecritures-api.json`).
9. **Souveraineté des présentations** : BPM-Astra reste figée et protégée ; chaque interface vit dans son espace sans importer d’autre interface (`application-isolation.test.mjs`).
10. **Conservation des sauvegardes et archives PostgreSQL** : aucune base `rjs_forecast_avant_*` n’est jamais supprimée lors des mises à jour locales.

## 6.4 Protocole complet de livraison : code, base vierge, tests, CI, PR et Mac

Toute évolution touchant le code et/ou la base de données doit suivre intégralement ce protocole en **7 étapes** avant de considérer la livraison terminée :

1. **Conception & code alignés** :
   - Modifier le code applicatif (SQL `base-de-donnees/objets/*.sql`, schéma `base-de-donnees/schema/*.mjs`, backend `api/src/`, partagé `shared/`, front `web/src/app/`).
   - Mettre à jour les catalogues (`PARAM_tables`, `PARAM_objets_sql`, `03-lectures.sql`, `05-controles.sql`, formules/réglages, RJSF Texte) et les scripts de rechargement (`base-de-donnees/installation/recharger.mjs`) si une structure de table change.
   - Régénérer les instantanés contractuels si l’API ou les exports changent (`npm run contrat`, `routes-api.json`, `ecritures-api.json`, `interface-site.json`).
2. **Validation complète sur base vierge locale (sans toucher à la base réelle `rjs_forecast`)** :
   - Installer une base temporaire vierge depuis zéro (`base-de-donnees/installation/installer.mjs` / `base-essai.mjs`), y recharger un jeu complet de données réelles anonymisées ou de test, exécuter les `27` procédures et vérifier `22/22 CHECK` et `0` orphelin (`npm run base:verifier` sur la base de test).
3. **Passage de toute la batterie de tests et garde-fous** :
   - `npm run controle:calculs-js` (vérifier qu’aucun nouveau calcul métier n’a fui en JS) ;
   - Tests API complets (`92` fichiers `api/test/*.test.mjs`, contrats HTTP/écritures, isolation des interfaces, RJSF Texte) ;
   - Build + tests unitaires Angular (`176` specs `web/src/**/*.spec.ts`) ;
   - Suite E2E complète Playwright (`13` suites `e2e/*.mjs`) tournant contre l’application complète reliée à une base fraîchement installée et rechargée.
4. **Commit propre & Pull Request GitHub** :
   - Vérifier `git status` et `git diff` (zéro fichier temporaire, zéro secret, respect de `scripts/mode-pr.mjs`).
   - Ouvrir la PR et attendre le passage au vert de **100 % des 4 jobs CI** (`.github/workflows/ci.yml`).
5. **Fusion sur `main` & synchronisation locale sur le Mac** :
   - Après fusion de la PR, se placer sur `main` et récupérer les commits (`git pull --ff-only`).
6. **Sauvegarde + réinstallation vierge + rechargement de `rjs_forecast` sur le Mac** :
   - Produire une sauvegarde SQL horodatée avant mise à jour ;
   - Lancer `npm run base:mettre-a-jour` (qui installe la nouvelle version sur une base vierge, recharge 100 % des données de Roosevelt, vérifie l’intégrité, archive l’ancienne base en `rjs_forecast_avant_<AAAAMMJJ_HHMM>` et bascule atomiquement) ;
   - Confirmer `npm run base:verifier` → `aJour: true`, `22/22 CHECK`, `0` orphelin.
7. **Relance propre du site et contrôle de santé** :
   - Redémarrer le processus d’arrière-plan local (`node scripts/start.mjs` en processus détaché du système) ;
   - Vérifier `HTTP 200` sur `http://localhost:3410/api/health` (API) et `http://localhost:4300/` (interface Angular), puis un chargement réel des pages clés.
