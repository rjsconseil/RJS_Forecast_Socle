# Bible `CHUB` — Tome 8 : Ouverture Multi-Applications `N3`, Jonction Applications Autonomes & Évolutions de Modélisation

> **Statut** : Référence d'extension & propositions d'évolution (Série C · Tome 8/9) — Complément de [DOCUMENTATION-CHUB.md](./DOCUMENTATION-CHUB.md) (Socle `00`) et du [Tome 7](./DOCUMENTATION-CHUB-FABRIQUE-FONCTIONNELLE.md).
> **Périmètre** : **100 % architecture fonctionnelle et technique — zéro code**. Distingue explicitement ce qui est **en place**, les **évolutions architecturales simples à venir** (multi-applications `N3` + jonction E/S des 5 applications autonomes), et les **propositions d'évolution de modélisation métier non encore codées** (A à E).

---

## 1. Ouverture Multi-Applications `N3` derrière `CHUB` (Proposition simple & évolutive)

### 1.1 Ce qui existe déjà dans le socle (`En place`)
- **Côté Cœur & Back-Office (`S1`–`S3`)** : le moteur `M_` est 100 % agnostique et extractible ; `SOCLE_MODULES` + `m_registre` + `M_EXT_C_schema` permettent déjà d'enregistrer un module `level: 3` parallèle isolé par `P1`–`P6` (prouvé par le test prototype *Carnet de santé*).
- **Côté `CHUB` & Interfaces (`S4`–`S6`)** : la table statique `M_interfaces` (`id >= 1`, `actif`, `parametres jsonb`), le bus générique `m_chub_bus` (`POST /api/chub/demande`), la coquille `/forecast/**` et `ApplicationDeclaration` fournissent déjà le patron de branchement d'une interface sur une application `N3` (`BPM`).

### 1.2 Proposition minimale pour accueillir une 2e Application `N3` en parallèle *(avant un futur module dédié de gestion des interfaces)*

Conformément au principe de ne pas figer trop tôt un gros module d'interfaces, **trois ajustements minimaux et non destructifs** suffisent le jour où une 2e application `N3` (`<APP>`) s'inscrira en parallèle de `BPM` :

1. **Rattacher `M_interfaces` à son application `N3`** (`S1`) :
   - Ajouter une colonne `application_id text NOT NULL DEFAULT 'bpm'` dans `"M_interfaces"`.
   - Remplacer l'index unique partiel global `ON "M_interfaces" ((1)) WHERE actif` par un index par application **`ON "M_interfaces" (application_id) WHERE actif`** (au plus **1 interface active par application `N3`**, chaque application conservant son repli `role = 'standard'`).
   - Exploiter la colonne existante `parametres jsonb` pour les options propres à chaque interface sans nouvelle table.
2. **Espace de noms `CHUB` multi-applications** (`S4`) :
   - Conserver les 85 noms `CHUB.<DOMAINE>.<ACTION>` de `BPM` (non-régression totale), et adopter pour toute nouvelle application `N3` l'espace de noms **`CHUB.<APP>.<DOMAINE>.<ACTION>`** assemblé automatiquement dans `CHUB_CATALOGUE` depuis la déclaration du module.
   - Donner à chaque application `N3` sa propre coquille neutre (ex. `/<app>/**` sur le modèle de `/forecast/**`) et sa propre liste de pages sémantiques.
3. **Paramétrage fixe déclaratif d'inscription d'une application `N3`** (`Manifeste d'inscription` en 8 rubriques) :
   Pour automatiser le câblage d'une nouvelle application `N3` sans éditer manuellement 10 fichiers dispersés, chaque application déclare une **fiche d'inscription fixe** contenant :

| # | Rubrique du paramétrage fixe d'inscription | Ce qu'elle déclare | Ce que le socle câble automatiquement |
| :-: | --- | --- | --- |
| 1 | **Identité & Préfixe SQL** | `appId`, libellé, préfixe de tables propre (ex. `CS_` au lieu du repli actuel `SY_*`), porte neutre `/<app>` | Isolation `M_tables`, noms de tables, route coquille |
| 2 | **Dépendances socle** | Middlewares `N2` requis (`budget`, `financement`, `patrimoine`, `cycle`, `calendar`…) et noyau `N1` (`core`) | Vérification acyclique `P3` et ouverture des droits `reads` (`P1`) |
| 3 | **Schéma, États & Règles** | Déclaration `M_EXT_C_schema`, listes fermées d'états/transitions, diagnostics, garde/hooks `M_EXT_{G,H}` | Tables, FK composites `DEFERRABLE`, `CHECK`, triggers `M_versions` O(1) |
| 4 | **Calculs & Lectures** | Formules `@formule`, procédures `PROC_<APP>_*`, lots par écran | Pré-compilation PL/pgSQL `STABLE`, cache 2-RTT, graphe `M_FUNC_graphe_sql` |
| 5 | **Catalogue `CHUB`** | Demandes uniques `CHUB.<APP>.*`, archétype (`A1`–`A8`), stratégie Classe 3 (`idempotence`/`revision`) | Routage `POST /api/chub/demande`, introspection `/api/chub/catalogue`, bijection `controle:chub` |
| 6 | **Cibles sémantiques & Interfaces** | Pages/fiches sémantiques propres + interfaces déclarées (`1 standard` + `0..N specifique`) | Peuplement sans perte de `M_interfaces`, résolution coquille |
| 7 | **Réglages, RBAC & Textes** | Paramètres par défaut, droits par famille, dictionnaire / fork `RJSF TM` | Exposition dans Administration › Réglages & bootstrap |
| 8 | **Activation & Débranchement** | Interrupteurs administrables (interface active, verrouillage interfaces inactives, visibilité portail) | Isolation propre pendant le développement en parallèle |

### 1.3 Les 7 couplages `BPM` résiduels à desserrer lors de l'arrivée d'une 2e application `N3`
Pour mémoire d'architecture (faits vérifiés dans le dépôt actuel) :
1. `M_interfaces` mono-application (index global `WHERE actif` sans `application_id`) et `controle:chub` borné à `m.id === 'bpm'`.
2. `shared/moteur/m_cibles.mjs` (`19 SEMANTIC_PAGES`) et `core/chub-interface.ts` (`4` fiches) codés autour de `BPM`.
3. `api/src/moteur/m_services/m_introspection/m_carte_reglages.mjs` & `api/src/produit/carte.mjs` ne lisant pas encore une `ApplicationDeclaration` générique.
4. `web/src/app/reglages/pages/ensemble.page.ts` (`ORDRE_DES_SECTIONS` figé).
5. `web/src/app/platform/source-link.ts` (`KIND_OF_PREFIX` 22 préfixes BPM/Noyau en dur).
6. `web/src/app/platform/applications.ts` (`loadUserCreation` : un seul hook global capté par BPM).
7. `scripts/mode-pr.mjs` (connaît `socle` et `sections/`/`hybrides/`, pas encore un 3e couloir « application `N3` parallèle »).

---

## 2. Jonction Entrées / Sorties avec les 5 Applications Autonomes hors-socle (`AA_<SEC>_*`)

### 2.1 Règle de frontière souveraine (Arbitrages Q3 & Q12)
- Les **5 applications autonomes** (1 par section : *Mon quotidien* `/mon-quotidien`, *Mes projets PRINCE2* `/mes-projets`, *Mon budget* `/mon-budget`, *Mon patrimoine* `/mon-patrimoine`, *Mes cycles* `/mes-cycles`) sont **strictement hors scope du socle**.
- On **n'harmonise PAS** leur code interne ni leur métier (ex. terminologie anglaise PRINCE2 de `/mes-projets`, modèles spécifiques `AA_<SEC>_*`) pour les forcer dans les conventions de `BPM` ou du socle.
- En revanche, **le socle est leur rampe de démarrage** : elles consomment le socle en **Entrée** et lui restituent des résultats ou déclenchements en **Sortie** à travers une frontière propre.

### 2.2 Contrat de jonction Entrées ↔ Sorties par section

```mermaid
flowchart LR
  SOCLE["SOCLE RJS FORECAST\n(M_ · N0 Users/Réglages · N1 Core MP_ · N2 Middlewares · Grand noyau)"]
  AA["5 APPLICATIONS AUTONOMES HORS-SOCLE\n(AA_MQ · AA_MP PRINCE2 · AA_MB · AA_PT · AA_CL)\nStockage isolé AA_<SEC>_* · Réglages aa.<app>.*"]

  SOCLE -->|"ENTRÉES (lecture / démarrage)\nSession user_id · Noyau MP_ · Soldes/flux · Catalogues · Réglages"| AA
  AA -->|"SORTIES (restitution encadrée)\nStatuts/avancement MP_ · Flux/jalons · Vues d'intégration (ex. Pilotage)"| SOCLE
```

| Section & Espace AA | Tables AA isolées | Entrées consommées depuis le Socle | Sorties restituées vers le Socle (sans briser `P1`–`P6`) |
| --- | :-: | --- | --- |
| **1. Mon quotidien** (`/mon-quotidien`) | `AA_MQ_*` | Identité `SY_users`, mouvements/échéances `MQ_operations`, calendrier `M_VIEW_calendrier`, préférences | Pointages / événements / créations de mouvements via les commandes officielles du socle |
| **2. Mes projets PRINCE2** (`/mes-projets`, *développée*) | `AA_MP_*` (`18` tables) | Identité `SY_users`, projets & tâches noyau (`MP_core_projects`, `MP_tasks`), enveloppes/consommé `FN_` en lecture, réglages `aa.projets.*` | Mises à jour de projets/tâches noyau (`N1 core` : statuts, dates, heures — déclenchant `M_EXT_H_*`), page *Pilotage* raccordable en vue externe + raccourci `⌘K` |
| **3. Mon budget** (`/mon-budget`) | `AA_MB_*` | Identité, patrimoine disponible (`bpm.patrimoineDisponible`), postes/budgets `MB_`, cycles | Propositions de lignes récurrentes, plafonds ou arbitrages d'allocation vers le socle via commandes officielles |
| **4. Mon patrimoine** (`/mon-patrimoine`) | `AA_PT_*` | Identité, `PT_patrimoines`, `PT_capitalizations`, `PT_life_goals`, simulateur `M10b` | Objectifs datés, hypothèses de cap ou valorisations d'actifs (cf. Évolution A ci-dessous) |
| **5. Mes cycles** (`/mes-cycles`) | `AA_CL_*` | Identité, historique `M_closures`, bilans figés `M_snapshots`, tendances `M_FUNC_tendance_glissante` | Indicateurs comportementaux et recommandations d'épargne (lecture analytique pure sur les bilans figés) |

> **Règle d'or d'étanchéité** : une application autonome ne lit jamais directement les tables internes du socle hors façade officielle (`Grand noyau` / API publiques / vues dédiées), et n'écrit **jamais** dans les tables du socle (`M_`, `MQ_`, `MB_`, `PT_`, `CL_`, `FN_`) sans passer par les commandes OM du module propriétaire.

---

## 3. Propositions d'évolution de la modélisation métier *(Non codées — Arbitrage Q11)*

Là où la modélisation actuelle de `BPM` / `Financement` / `Patrimoine` n'est pas encore au niveau des besoins exprimés dans [`docs/FINANCEMENT-PROJETS.md`](../FINANCEMENT-PROJETS.md) et des limites constatées lors de l'audit, voici les **5 propositions d'architecture fonctionnelle et technique** (clairement séparées de l'existant livré).

### Évolution A — Projets d'investissement créant un **Actif** au patrimoine
- **Insuffisance actuelle** : toute dépense de projet (même une cuisine, un véhicule, un bien durable ou un investissement financier) est comptabilisée à 100 % comme **consommation perdue** qui disparaît définitivement du résultat et du patrimoine.
- **Modélisation proposée (strate par strate)** :
  - `S1 / N2 patrimoine` : introduire une nature distincte **`PT_assets` (Actifs)** rattachée au patrimoine (jamais mélangée à la trésorerie/épargne liquide `PT_patrimoines` + `PT_capitalizations`), avec valeur initiale estimée, date d'entrée, durée/règle de dépréciation (ou revalorisation) et lien éventuel `coreProjectId`.
  - `N2 financement` (`FN_envelope_rules`) : ajouter un attribut de nature de projet `projectKind: 'consumption' | 'investment'` (défaut `'consumption'`, 100 % rétro-compatible).
  - `N3 bpm` & Bilans (`M7` `M_snapshots`) : distinguer dans les bilans **« Consommé »** vs **« Investi »** ; à l'achèvement d'un projet d'investissement, proposer l'entrée de la valeur estimée dans `PT_assets` ; exposer deux lectures patrimoniales dans `M10b` (**Patrimoine liquide** vs **Patrimoine brut actifs compris**).
  - `S4 CHUB` : nouvelles demandes dédiées `CHUB.PATRIMOINE.ACTIFS.{LISTER,CREER,EVALUER,CEDER}` (`A2`/`A5`).

### Évolution B — Réservation immédiate de l'enveloppe sur le solde prévu dès l'attribution
- **Insuffisance actuelle** : attribuer une enveloppe de 3 000 € à un projet sur cycle n'a **aucun effet visible** sur le solde prévu (`bpm.soldeAttendu`) tant qu'aucune dépense de tâche n'est saisie — l'utilisateur peut croire à tort que ces 3 000 € restent libres sur son cycle.
- **Modélisation proposée (strate par strate)** :
  - `N0 réglages` : rendre le comportement **paramétrable** (`financement.reserverEnveloppeSurPrevu`: `false` par défaut pour préserver l'existant, activable par profil ou par projet).
  - `S1 / M4 formules` : introduire une variable source dédiée **`projets.enveloppesReserveesCycle`** égale au **reliquat non encore engagé** (`max(enveloppe - depensesDeTachesDuCycle, 0)`) afin d'éviter tout double comptage dès que les dépenses réelles tombent.
  - `N3 bpm` : intégrer ce reliquat uniquement dans une métrique de prudence (ou dans `bpm.soldeAttendu` si l'option est active), **sans jamais toucher `bpm.resultatPeriode` ni la capitalisation de clôture** (règle comptable réelle intacte).

### Évolution C — Étalement / provisionnement multi-cycles d'un gros projet
- **Insuffisance actuelle** : un gros projet payé en une fois mais pensé sur 12 mois provoque un déficit brutal sur un seul bilan mensuel ou un prélèvement sec sur le patrimoine.
- **Modélisation proposée (strate par strate)** :
  - `S1 / M8 Enveloppes` : ajouter un échéancier optionnel d'étalement sur l'enveloppe (`provisionPerPeriodCents`, `provisionPeriods`, `provisionStartKey`, `provisionedCents`).
  - `N3 bpm` (`CLOTURE.FINALISER` & `BILANS`) : à chaque cycle, tracer dans le bilan une ligne dédiée **« Épargne affectée aux projets »** (sous-compte réservé au sein du patrimoine constitué, sans modifier le résultat global réel), libérée au fur et à mesure des règlements du projet.
  - `S4 CHUB` : variation supplémentaire sur `CHUB.PROJET.ENVELOPPE.ALLOUER` (`spread?: { periods, startKey }`) et intégration dans `PILOTAGE.DIRECTIVES.LIRE` (`provisions`).

### Évolution D — Consolidation financière multi-budgets (`CHUB.PILOTAGE.IMPACT_BUDGETS.LIRE`)
- **Insuffisance actuelle** : `CHUB.PILOTAGE.IMPACT_BUDGETS.LIRE` renvoie systématiquement `consolidated: { status: 'not-defined' }` faute de règle de réconciliation officielle entre flux de date bancaire (`realizedDate`, `PROC_MB_impact`) et flux de projet imputés par date comptable (`accountingDate`).
- **Modélisation proposée** : définir deux vues consolidées explicites et non ambiguës dans `PROC_MB_impact` : **(1) Consolidation trésorerie bancaire** (somme brute à `realizedDate`, tous budgets confondus, réconciliable avec le relevé de compte) et **(2) Consolidation comptable cycle** (budget de vie + projets `cycle` à `accountingDate`, strictement égale à `bpm.resultatPeriode`, projets `patrimoine` isolés en colonne dédiée).

### Évolution E — Ouverture de la cadence de cycle & arbitrage sur `MB_charge_categories`
- **Cadence de cycle (`frequenceCycle`)** : aujourd'hui verrouillée à `'monthly'` (`anchorDay 1..28`). Si des cycles hebdomadaires, bimensuels ou trimestriels sont souhaités pour une autre application `N3`, porter la fréquence dans `M_cycle_links` (organe `M7`) en généralisant `M_FUNC_cycle_bornes` par stratégie de période (`monthly` / `weekly` / `quarterly` / `yearly`), tout en conservant le gel irrévocable dès la 1re clôture.
- **Catégories de charges (`MB_charge_categories`)** : aujourd'hui entièrement câblées en `N2` (`M_EXT_G_CategorieChargeValide`) mais explicitement ignorées par `BPM` (et absentes de `CHUB`). Deux issues propres à trancher : soit **décommissionnement propre** hors socle BPM (allègement de schéma), soit **promotion en sous-niveau optionnel de `TS_Poste`** exposé uniquement pour les utilisateurs/applications avancés qui en demandent la finesse.


---

## 4. Matrice de décision : quelle forme d'extension choisir dans Forecast ?

Face à tout nouveau besoin produit, cette grille tranche en une lecture entre les **3 formes d'extension officielles** :

| Critère de choix | 1. Nouvelle Interface (`id = 3..N`) sur `BPM` | 2. Nouvelle Application `N3` parallèle (`<APP>`) | 3. Application Autonome hors-socle (`AA_<SEC>_*`) |
| --- | --- | --- | --- |
| **Quand la choisir ?** | Même moteur métier `BPM`, mais nouvelle expérience, public ou parcours visuel différent | Nouveau métier complet qui consomme les middlewares `N2` et le moteur `M_` en parallèle de `BPM` | Métier spécialisé/pro prolongeant l'une des 5 sections (ex. PRINCE2) sans imposer ses règles au socle |
| **Déclaration principale** | 1 ligne `M_interfaces` + fork RJSF TM + `resolveTarget` | Manifeste d'inscription fixe (8 rubriques §1.2) + `SOCLE_MODULES` + `M_interfaces(application_id)` | `inscription.ts` + `donnees.json` (hors scope socle) |
| **Stockage SQL (`S1`)** | **0 nouvelle table** (100 % tables existantes) | Tables propres préfixées `<APP>_*` (`M_EXT_C_schema`) + réutilisation `M_*` | Tables isolées `AA_<SEC>_*` + réglages `aa.<app>.*` |
| **Passage par `CHUB` (`S4`)** | 100 % via les 85 demandes existantes | Demandes propres `CHUB.<APP>.<DOMAINE>.<ACTION>` | Hors `CHUB` ; jonction encadrée Entrées/Sorties (§2.2) |
| **Impact sur le socle** | **Nul** (débranchable en 1 SQL `M_PROC_activer_interface`) | **Additif & isolé** (après desserrage des 7 couplages §1.3) | **Nul** (code interne non harmonisé avec le socle) |

## 5. Synthèse comparée des 5 Propositions d'Évolution (A → E) par strate

| Évol. | Sujet | Strates touchées | Rétro-compatibilité | Ordre recommandé & prérequis |
| :-: | --- | --- | :-: | --- |
| **D** | Consolidation multi-budgets (`IMPACT_BUDGETS`) | `S1` (`PROC_MB_impact`), `N3`, `S4` | **100 % additif** | **1er** — clarifie la réconciliation bancaire vs comptable sans toucher aux schémas |
| **B** | Réservation d'enveloppe sur solde prévu | `N0` (paramètre), `S1` (`M4`), `N3` | **100 % additif** (opt-in `false` par défaut) | **2e** — faible impact schéma, haute valeur immédiate sur la prudence budgétaire |
| **C** | Étalement / provisionnement multi-cycles | `S1` (`M8` `M_envelopes`), `M7` (`M_snapshots`), `N3`, `S4` | **Additif** (colonnes nulles par défaut) | **3e** — s'appuie sur `M_snapshots` et `PILOTAGE.DIRECTIVES` |
| **A** | Projets d'investissement créant un Actif (`PT_assets`) | `S1` (`PT_assets`, `FN_envelope_rules`), `M10b`, `M7`, `N3`, `S4`, `S6` | **Additif** (`projectKind = 'consumption'` par défaut) | **4e** — chantier structurant le plus riche (distingue patrimoine liquide vs actifs) |
| **E** | Cadence de cycle multi-fréquences & `MB_charge_categories` | `S1` (`M7` `M_cycle_links`), `N2` (`budget`), `S4` | **Migration douce** (`'monthly'` par défaut) | **À la demande** — déclenché par l'arrivée d'une application `N3` nécessitant un rythme non mensuel |
