# Bible `CHUB` — Tome 8 : Ouverture Multi-Applications `N3`, Jonction Applications Autonomes & Évolutions de Modélisation

> **Statut** : Référence d'extension & propositions d'évolution (Série C · Tome 8/9) — Complément de [Tome0-DOCUMENTATION-CHUB.md](./Tome0-DOCUMENTATION-CHUB.md) (Socle `00`) et du [Tome 7](./Tome7-DOCUMENTATION-CHUB-FABRIQUE-FONCTIONNELLE.md).
> **Périmètre** : **100 % architecture fonctionnelle et technique — zéro code**. Distingue explicitement ce qui est **`[En place]`**, les évolutions simples prêtes pour accueillir d'autres applications `N3` et raccorder les 5 applications autonomes hors-socle, et les **`[Propositions d'évolution]`** là où la modélisation actuelle n'est pas encore au niveau. Toutes les matrices synthétiques figurent en **Annexes**.

---

## 1. Ouverture Multi-Applications `N3` derrière `CHUB` (Proposition simple et évolutive)

### 1.1 Fondation déjà prête aujourd'hui (`[En place]`)
Le socle possède déjà presque toutes les fondations nécessaires pour faire tourner plusieurs applications `N3` en parallèle au-dessus du moteur `M_` :
- **Côté Cœur & Back-Office (`S1`–`S3`)** : le moteur `M_` est 100 % agnostique et extractible ; le registre `SOCLE_MODULES` + `m_portee` + `M_EXT_C_schema` permet déjà d'enregistrer un second module `level: 3` isolé par `P1`–`P6` (prouvé par le prototype de test *Carnet de santé*).
- **Côté `CHUB` & Interfaces (`S4`–`S6`)** : la table statique `"M_interfaces"` (`id >= 1`, `actif`, `parametres jsonb`), le bus agnostique `m_chub_bus`, la coquille neutre `/forecast/**` et `ApplicationDeclaration` fournissent déjà un patron fonctionnel prouvé sur `BPM`.

### 1.2 Proposition minimale avant un futur module dédié de gestion des interfaces
Sans sur-architecturer aujourd'hui un module complexe de gestion des interfaces, **trois évolutions simples et additives** suffisent le jour où une deuxième application `N3` (`<APP>`) s'inscrira en parallèle de `BPM` :

#### 1.2.1 Rattachement de `M_interfaces` à son application `N3` (`S1`)
Il suffit d'ajouter une colonne `application_id text NOT NULL DEFAULT 'bpm'` dans `"M_interfaces"` et de transformer l'index unique partiel global `ON "M_interfaces" ((1)) WHERE actif` en un index par application **`ON "M_interfaces" (application_id) WHERE actif`**. Chaque application `N3` dispose ainsi de son propre choix d'interface active, de son propre repli `role = 'standard'`, et de son propre espace d'options dans la colonne `parametres jsonb` déjà existante.

#### 1.2.2 Espace de noms `CHUB` et coquille neutre par application (`S4` / `S5`)
Pour préserver une non-régression totale, les 85 demandes du cœur `BPM` conservent leur nommage actuel `CHUB.<DOMAINE>.<ACTION>`. Toute nouvelle application `N3` parallèle inscrit ses demandes sous l'espace de noms **`CHUB.<APP>.<DOMAINE>.<ACTION>`**, assemblé automatiquement dans `CHUB_CATALOGUE`, et dispose de sa propre coquille neutre (ex. `/<app>/**` calquée sur `/forecast/**`) avec sa propre liste de pages sémantiques.

#### 1.2.3 Le paramétrage fixe déclaratif d'inscription en 8 rubriques
Afin que le paramétrage d'une nouvelle application `N3` soit automatisable sans éditer manuellement une dizaine de fichiers centraux, chaque application déclare une **fiche d'inscription fixe** structurée en 8 rubriques invariantes (résumée en **Annexe A**) :
1. **Identité et préfixe SQL propre** : identifiant, libellé, porte neutre `/<app>`, et préfixe SQL dédié (ex. `CS_`), évitant le repli actuel dans `SY_*` pour toute table hors des 5 sections `BPM`.
2. **Dépendances socle** : liste explicite des middlewares `N2` (`budget`, `financement`, `patrimoine`, `cycle`, `calendar`…) et du noyau `N1` (`core`) consommés, vérifiée de façon acyclique par `P3` et `P1`.
3. **Schéma, états et pistons** : déclaration `M_EXT_C_schema`, listes fermées d'états/transitions, diagnostics, et gardes/hooks `M_EXT_{G,H}` éventuels.
4. **Calculs et lectures SQL** : formules `@formule`, procédures `PROC_<APP>_*` générées par `M_PROC_declarer_procedure` et lots par écran.
5. **Catalogue `CHUB`** : demandes uniques `CHUB.<APP>.*`, affectation à l'un des 8 archétypes `A1`–`A8`, et stratégie Classe `3` (`idempotence` / `revision`).
6. **Cibles sémantiques et interfaces** : pages et fiches neutres de l'application + interfaces déclarées (`1 standard` + `0..N specifique`) pour peupler `M_interfaces` sans perte.
7. **Réglages, droits RBAC et textes** : paramètres par défaut, droits par famille et dictionnaire/fork `RJSF TM`.
8. **Activation et débranchement** : interrupteurs administrables (interface active, verrouillage interfaces inactives, visibilité sur le portail `/modules`) permettant de développer et recetter une application en parallèle avant ouverture.

**En place depuis le 24 décembre 2026.** La fiche est le fichier `shared/applications/<app>.json`, lu par `shared/moteur/m_inscriptions.mjs`. Elle porte elle-même l'identité, le préfixe, les interfaces, et indique où sont les demandes, les états, les calculs, le nom des champs, les scripts SQL et les essais. Les dépendances (2), le schéma (3) et les réglages (7) restent dans le module qu'elle désigne : ils n'y sont pas recopiés. Le mode d'emploi, rubrique par rubrique, est dans [Ajouter une application](../APPLICATIONS.md).

### 1.3 Ajouter une 2e application `N3` : ce qui suit tout seul, ce qui reste un choix
L'audit du dépôt avait trouvé **7 points centrés sur la seule application `BPM`**. Ils suivent maintenant les déclarations, sans fichier central à modifier, sauf deux règles du site gardées volontairement.

| Point | État |
|---|---|
| Inscription | Un seul fichier, `shared/applications/<app>.json`. Le serveur, l'installation de la base, le catalogue CHUB, les sections, les contrôles, les essais et le registre du site (`interfaces.gen.ts`) en découlent. Prouvé par `api/test/applications-inscription.test.mjs`. |
| Contrôle `controle:chub` | Chaque module de niveau 3 est contrôlé avec ses propres routes et demandes (`acteur` = identifiant du module). Essayé avec une application fictive dans `api/test/second-application.test.mjs`. |
| Fiches des adresses neutres `/forecast/<tête>/<id>` | Une table unique, `FICHES_SEMANTIQUES` (`web/src/app/platform/target.ts`) ; chaque interface déclare où elle les ouvre (`resolveTarget`). |
| Carte des réglages | Les pages de chaque interface viennent du catalogue `CHUB_INTERFACES` : une interface spécifique range ses pages dans `web/src/app/<code>/parcours/`. |
| Ordre des sections de la Vue d'ensemble | Tiré du catalogue des sections, puis des interfaces inscrites. |
| Natures d'objet par préfixe d'identifiant | Fichier `web/src/app/platform/natures.gen.ts`, généré depuis les modules et contrôlé par `controle:chub`. |
| Une seule interface active à la fois (`M_interfaces`, index `WHERE actif`) | **Règle gardée** : elle dit ce qu'ouvre l'adresse `/`. Plusieurs applications peuvent coexister, une seule s'ouvre par défaut. |
| Deux modes de PR (`scripts/mode-pr.mjs`) | **Règle gardée** : une application `N3` apporte des tables et des demandes CHUB ; elle se livre donc en mode socle, avec la non-régression complète. |

**Première application réelle inscrite ainsi : [Budget Famille](../applications/budget-famille.md)** (`famille`, version 1.2.0). Sa fiche en huit rubriques sert d'exemple. Depuis la version 1.3.0, elle tient son budget et son épargne avec les middlewares Budget et Patrimoine (`ouvrirPartage`), sans copie.

L'écran de création d'utilisateur n'est plus un point d'extension : aucune application ne l'employait. C'est un écran du socle, le même pour toutes.

---

### 1.4 Plusieurs comptes dans une même application, et une lecture à une autre date
Trois fondations du moteur, sans règle métier. Elles sont vérifiées par `api/test/partition-partagee.test.mjs`, avec une application d'essai.

- **Partition partagée** (`api/src/moteur/m_services/m_partage.mjs`). Un module de niveau 3 déclare `partage` : la collection de ses membres, les champs du compte et du statut, la valeur du statut actif et, s'il y en a une, la route d'invitation. Les données restent dans la partition du compte qui crée le groupe (l'hôte). Pour les routes de ce module seulement, un membre actif y lit et y écrit : `ctx.userId` est l'hôte, `ctx.acteurId` la personne connectée. Le module décide des droits de chacun à partir de `acteurId`. Un compte qui n'est membre de rien reste dans sa propre partition ; un compte ne peut être membre actif que d'un groupe par module.
- **Annonces aux membres**. Une écriture de ce module chez l'hôte est annoncée sur le flux de chaque membre actif, sans la révision ni l'identifiant de l'hôte. Les autres modules de l'hôte ne s'annoncent qu'à lui.
- **Lecture à une date**. `await socle.lectureAu(ctx, nom, 'AAAA-MM-JJ')` exécute la procédure de la lecture nommée pour ce jour, avec les mêmes droits que `socle.lecture`. Le résultat n'est pas gardé avec la vue du jour.

La cadence `quarterly` (tous les trois mois) complète `M_FUNC_occurrences` et `m_datesOccurrences`. Les formulaires de BPM gardent leurs trois cadences.

---

## 2. Jonction Entrées / Sorties avec les 5 Applications Autonomes hors-socle (`AA_<SEC>_*`)

### 2.1 Règle de frontière souveraine
Les **5 applications autonomes** attachées aux 5 sections (*Mon quotidien* `/mon-quotidien`, *Mes projets PRINCE2* `/mes-projets`, *Mon budget* `/mon-budget`, *Mon patrimoine* `/mon-patrimoine`, *Mes cycles* `/mes-cycles`) sont **strictement hors périmètre du socle**. Leurs modèles internes, leurs 18+ tables `AA_<SEC>_*`, leurs réglages `aa.<app>.*` et même leur vocabulaire spécialisé (tel que PRINCE2 en anglais pour `/mes-projets`) ne doivent **jamais** être harmonisés de force pour ressembler au socle ou à `BPM`.

En revanche, **le socle constitue leur rampe de démarrage officielle** : la responsabilité du socle s'arrête à offrir un **contrat propre d'Entrées** (ce que chaque application autonome peut consommer en sécurité pour démarrer) et un **contrat encadré de Sorties** (ce qu'elle peut restituer au socle sans briser l'isolation `P1`–`P6`). **Règle d'alignement Tome 10 (§19.1 & §20.2 · `[En place]`)** : l'ensemble des lectures et commandes réseau des applications autonomes, y compris celles portant sur leurs propres collections `AA_<SEC>_*`, transite désormais par le bus unique **`CHUB`** (`CHUB.AA.*`), sans modifier leur isolation propriétaire interne (`application-isolation.test.mjs`).

> **Statut qualifié des capacités `53/55` et `70/71` (§17.2)** : la clôture directe (`53/55`, `CHUB.CLOTURE.DIRECTE.EXECUTER`) est protégée par la garde de cohérence serveur `closing.assertDirectClosureCoherence` (Lot 1) tout en gardant la clôture guidée comme parcours de référence dans *Mon projet de vie* ; les branches de vie (`70/71`, `CHUB.PROJETS.BRANCHES_VIE.*`) demeurent rattachées à l'unique composition active `CL_bpm_compositions` afin d'écarter toute double prise en compte. Les 5 propositions métier **`A`–`E`** ci-dessous restent volontairement distinctes et en attente d'arbitrage produit (`P7.2`).

```mermaid
flowchart LR
  SOCLE["SOCLE RJS FORECAST\n(M_ · N0 Users/Réglages · N1 Core MP_ · N2 Middlewares · Grand noyau)"]
  AA["5 APPLICATIONS AUTONOMES HORS-SOCLE\n(AA_MQ · AA_MP PRINCE2 · AA_MB · AA_PT · AA_CL)\nStockage isolé AA_<SEC>_* · Réglages aa.<app>.*"]

  SOCLE -->|"ENTRÉES (démarrage / lecture)\nSession user_id · Noyau MP_ · Soldes/flux · Catalogues · Réglages"| AA
  AA -->|"SORTIES (restitution encadrée)\nStatuts/avancement MP_ · Mouvements/jalons · Vues d'intégration"| SOCLE
```

### 2.2 Contrat d'Entrées et de Sorties section par section
Chaque application autonome ne lit jamais directement les tables internes du socle hors façade officielle (*Grand noyau* / API publiques), et n'écrit **jamais** directement dans les tables du socle (`M_`, `MQ_`, `MB_`, `PT_`, `CL_`, `FN_`) sans passer par les commandes OM du module propriétaire (détail synthétique en **Annexe B**) :
- **Mon quotidien (`AA_MQ_*`)** : consomme en entrée la session `SY_users`, les mouvements `MQ_operations` et la vue calendrier `M_VIEW_calendrier` ; peut restituer en sortie des pointages ou créations de mouvements via les commandes officielles du socle.
- **Mes projets PRINCE2 (`AA_MP_*`, 18 tables — développée)** : consomme en entrée les comptes `SY_users`, les projets et tâches du noyau `N1` (`MP_core_projects`, `MP_tasks`), les enveloppes/consommés `FN_` en lecture seule et ses réglages `aa.projets.*` ; restitue en sortie les mises à jour noyau (`N1 core` : statuts, dates, heures — déclenchant automatiquement `M_EXT_H_*`) ainsi que sa vue *Pilotage* (Portefeuille / Tableau / Planning) raccordable depuis le portail ou `⌘K`.
- **Mon budget (`AA_MB_*`)** : consomme en entrée le patrimoine disponible (`bpm.patrimoineDisponible`), les budgets, postes et cycles ; restitue en sortie des propositions de lignes récurrentes, plafonds ou arbitrages par les commandes officielles.
- **Mon patrimoine (`AA_PT_*`)** : consomme en entrée `PT_patrimoines`, `PT_capitalizations`, `PT_life_goals` et le simulateur `M10b` ; restitue en sortie des objectifs datés, des hypothèses de cap ou, à terme, des valorisations d'actifs (cf. Évolution A).
- **Mes cycles (`AA_CL_*`)** : consomme en entrée `M_closures`, les instantanés figés `M_snapshots` et les tendances `M_FUNC_tendance_glissante` ; produit une lecture analytique comportementale pure sans modifier l'historique clos.

### 2.3 Choisir entre les 3 formes d'extension dans Forecast
Face à tout nouveau besoin produit, l'architecture offre trois réponses nettes (comparées en **Annexe C**) :
- **Nouvelle Interface (`id = 3..N`) sur `BPM`** : à privilégier dès que le moteur métier est identique à `BPM` et que seule l'expérience ou le parcours utilisateur change (`0` table SQL ajoutée, débranchable en 1 SQL).
- **Nouvelle Application `N3` parallèle (`<APP>`)** : à choisir pour un nouveau métier complet qui capitalise sur les middlewares `N2` et le moteur `M_` (tables propres `<APP>_*`, demandes `CHUB.<APP>.*`, voir §1.3).
- **Application Autonome hors-socle (`AA_<SEC>_*`)** : à choisir pour un métier pro ou semi-pro prolongeant l'une des 5 sections sans jamais contraindre le socle (jonction E/S pure).

---

## 3. Propositions d'évolution de la modélisation métier (`[Proposition d'évolution]` — Non codées)

Sur cinq sujets précis, la modélisation actuelle de `BPM` / `Financement` / `Patrimoine` atteint ses limites fonctionnelles. Voici l'architecture cible proposée strate par strate pour chacun (synthèse comparée et ordre recommandé en **Annexe D**).

### 3.1 Évolution A — Projets d'investissement créant un **Actif** au patrimoine
- **Limite actuelle** : aujourd'hui, toute dépense réglée sur un projet (rénovation immobilière, achat d'un véhicule, matériel durable ou investissement) est comptabilisée à 100 % comme une consommation qui disparaît définitivement du résultat et du patrimoine.
- **Architecture fonctionnelle & technique proposée** :
  - **En `S1 / N2 patrimoine`** : introduire une entité distincte **`PT_assets` (Actifs)** rattachée au patrimoine — strictement séparée de la trésorerie/épargne liquide (`PT_patrimoines` + `PT_capitalizations`) afin de ne jamais fausser la liquidité disponible — portant valeur initiale estimée, date d'entrée, règle de dépréciation (ou revalorisation) et lien optionnel `coreProjectId`.
  - **En `N2 financement`** : ajouter dans `FN_envelope_rules` un attribut `projectKind: 'consumption' | 'investment'` (défaut `'consumption'`, 100 % rétro-compatible).
  - **En `N3 bpm`, `M7` Bilans et `M10b` Projection** : distinguer dans chaque bilan **« Consommé »** et **« Investi »** ; à l'achèvement d'un projet d'investissement, permettre l'entrée de la valeur estimée dans `PT_assets` ; exposer deux courbes distinctes dans le simulateur (**Patrimoine liquide** vs **Patrimoine total actifs compris**).
  - **En `S4 CHUB`** : ouvrir (proposition) le sous-domaine `CHUB.PATRIMOINE.ACTIFS.{LISTER,CREER,EVALUER,CEDER}` (`A2`/`A5`).

### 3.2 Évolution B — Réservation immédiate de l'enveloppe sur le solde prévu dès l'attribution
- **Limite actuelle** : doter un projet financé sur le cycle d'une enveloppe de 3 000 € ne modifie pas le solde prévu (`bpm.soldeAttendu`) tant qu'aucune dépense n'est saisie sur une tâche. Dès qu'un achat est saisi, même pas encore payé, il compte dans le solde prévu (`projets.resteAPayer`). L'utilisateur peut donc surestimer sa marge réellement libre sur le cycle.
- **Architecture fonctionnelle & technique proposée** :
  - **En `N0 réglages`** : gouverner ce comportement par un paramètre opt-in (`financement.reserverEnveloppeSurPrevu = false` par défaut pour préserver l'existant).
  - **En `S1 / M4 formules`** : introduire une variable source dédiée **`projets.enveloppesReserveesCycle`** égale au seul **reliquat non encore dépensé** (`max(enveloppe - depensesTachesCycle, 0)`), garantissant zéro double comptage au fur et à mesure que les dépenses réelles tombent.
  - **En `N3 bpm`** : n'affecter que le solde prévisionnel de prudence (`bpm.soldeAttendu` si activé), **sans jamais altérer `bpm.resultatPeriode` ni la capitalisation de clôture** (qui restent strictement fondés sur le réel encaissé/payé).

### 3.3 Évolution C — Étalement et provisionnement multi-cycles d'un gros projet
- **Limite actuelle** : un projet pensé sur 12 mois mais payé en une seule fois provoque une chute brutale sur un seul bilan mensuel ou un prélèvement sec sur le patrimoine.
- **Architecture fonctionnelle & technique proposée** :
  - **En `S1 / M8 Enveloppes`** : doter l'enveloppe d'un échéancier optionnel d'étalement (`provisionPerPeriodCents`, `provisionPeriods`, `provisionStartKey`, `provisionedCents`, tous nuls par défaut).
  - **En `N3 bpm` & `M7` (`M_snapshots`)** : inscrire à chaque clôture dans le bilan une ligne dédiée **« Épargne affectée aux projets »** (sous-compartiment réservé au sein du patrimoine constitué, sans modifier le résultat réel du cycle), libérée progressivement au rythme des règlements effectifs.
  - **En `S4 CHUB`** : ajouter la variation optionnelle `spread: { periods, startKey }` sur `PROJET.ENVELOPPE.ALLOUER` et intégrer la provision dans `PILOTAGE.DIRECTIVES.LIRE`.

### 3.4 Évolution D — Consolidation financière multi-budgets (`CHUB.PILOTAGE.IMPACT_BUDGETS.LIRE`)
- **Limite actuelle** : `IMPACT_BUDGETS.LIRE` renvoie systématiquement `consolidated: { status: 'not-defined' }` car `PROC_MB_impact` lit les flux à la date bancaire (`realizedDate`) tandis que le résultat du cycle impute les projets à `accountingDate`.
- **Architecture proposée** : remplacer `not-defined` par **deux consolidations explicites et complémentaires** dans `PROC_MB_impact` : une **Consolidation trésorerie bancaire** (somme brute à `realizedDate`, tous budgets confondus, directement rapprochable du relevé bancaire) et une **Consolidation comptable cycle** (budget de vie + projets `cycle` à `accountingDate`, strictement égale à `bpm.resultatPeriode`, avec les prélèvements `patrimoine` isolés à part).

### 3.5 Évolution E — Cadence de cycle multi-fréquences & statut définitif de `MB_charge_categories`
- **Cadence de cycle (`M7`)** : `frequenceCycle` est aujourd'hui figée à `'monthly'` (`anchorDay 1..28`). Pour qu'une future application `N3` puisse fonctionner à la semaine, à la quinzaine ou au trimestre, il suffira de généraliser `M_FUNC_periode_debut` et `M_FUNC_periode_fin` sur une stratégie portée par `M_cycle_links`, tout en conservant le gel irrévocable dès la 1re clôture.
- **Catégories de charges (`MB_charge_categories`)** : entièrement câblées en `N2` (`M_EXT_G_CategorieChargeValide`) mais ignorées par `BPM` et absentes de `CHUB`. Deux issues propres sont documentées pour arbitrage ultérieur : soit **décommissionnement propre** pour alléger `N2`, soit **réactivation optionnelle** comme sous-niveau de `TS_Poste` pour les interfaces/applications avancées.

---

# Annexes

## Annexe A — Les 8 rubriques du paramétrage fixe d'inscription d'une application `N3`

| # | Rubrique | Contenu déclaré | Câblage automatique attendu |
| :-: | --- | --- | --- |
| 1 | Identité & Préfixe SQL | identifiant, libellé, porte neutre `/<app>`, préfixe SQL propre | Isolation `M_tables`, noms de tables, route coquille |
| 2 | Dépendances socle | Middlewares `N2` et noyau `N1` consommés | Contrôle acyclique `P3`, droits `reads` (`P1`) |
| 3 | Schéma, États & Pistons | `M_EXT_C_schema`, états/transitions, gardes/hooks `M_EXT_{G,H}` | Tables, FK composites `DEFERRABLE`, `CHECK`, triggers `M_versions` |
| 4 | Calculs & Lectures | `@formule`, `PROC_<APP>_*`, lots par écran | Pré-compilation PL/pgSQL, 2-RTT, graphe `M_FUNC_graphe_sql` |
| 5 | Catalogue `CHUB` | Demandes `CHUB.<APP>.*`, archétypes `A1`–`A8`, Classe `3` | Routage bus `CHUB`, introspection, bijection `controle:chub` |
| 6 | Cibles & Interfaces | Pages/fiches sémantiques + `1 standard` / `0..N specifique` | Peuplement `M_interfaces(application_id)`, résolution coquille |
| 7 | Réglages, RBAC & Textes | Paramètres par défaut, droits par famille, fork `RJSF TM` | Exposition Administration › Réglages & bootstrap |
| 8 | Activation & Débranchement | Interrupteurs administrables (interface active, verrouillage, portail) | Développement et recette en parallèle sans exposition prématurée |

## Annexe B — Contrat synthétique Entrées / Sorties des 5 Applications Autonomes hors-socle

| Section & Espace AA | Stockage isolé | Entrées consommées du Socle | Sorties encadrées vers le Socle |
| --- | :-: | --- | --- |
| Mon quotidien (`/mon-quotidien`) | `AA_MQ_*` | `SY_users`, `MQ_operations`, `M_VIEW_calendrier`, préférences | Pointages / créations de mouvements via commandes officielles |
| Mes projets PRINCE2 (`/mes-projets`) | `AA_MP_*` (`18`) | `SY_users`, `MP_core_projects`, `MP_tasks`, lecture `FN_`, `aa.projets.*` | Mises à jour `N1 core` (déclenchant `M_EXT_H_*`) + vue *Pilotage* / `⌘K` |
| Mon budget (`/mon-budget`) | `AA_MB_*` | `bpm.patrimoineDisponible`, budgets, postes, cycles | Propositions récurrences/plafonds via commandes officielles |
| Mon patrimoine (`/mon-patrimoine`) | `AA_PT_*` | `PT_patrimoines`, `PT_capitalizations`, `PT_life_goals`, `M10b` | Objectifs datés, hypothèses de cap, futurs actifs (Évol. A) |
| Mes cycles (`/mes-cycles`) | `AA_CL_*` | `M_closures`, `M_snapshots`, `M_FUNC_tendance_glissante` | Analyse comportementale pure (0 écriture sur l'historique clos) |

## Annexe C — Matrice de décision entre les 3 formes d'extension

| Critère | 1 · Nouvelle Interface (`id = 3..N`) sur `BPM` | 2 · Nouvelle Application `N3` parallèle | 3 · Application Autonome hors-socle (`AA_`) |
| --- | --- | --- | --- |
| Cas d'usage | Même métier `BPM`, nouvel habitacle / parcours | Nouveau métier capitalisant sur `N2` + `M_` | Métier spécialisé/pro prolongeant une section |
| Stockage SQL | 0 nouvelle table | Tables propres `<APP>_*` + `M_*` | Tables isolées `AA_<SEC>_*` |
| Passage par `CHUB` | 100 % des 216 demandes existantes | Demandes `CHUB.<APP>.*` | 100 % via `CHUB.AA.*` (isolation propriétaire conservée, §2.1) |
| Impact sur le socle | Nul (1 SQL `M_PROC_activer_interface`) | Additif voir §1.3 | Nul (code interne non harmonisé) |

## Annexe D — Synthèse comparée des 5 Propositions d'Évolution (`A` → `E`)

| Évol. | Sujet | Strates impactées | Compatibilité | Ordre recommandé |
| :-: | --- | --- | :-: | --- |
| **D** | Consolidation multi-budgets (`IMPACT_BUDGETS`) | `S1` (`PROC_MB_impact`), `N3`, `S4` | 100 % additif | **1er** — aucun changement de schéma |
| **B** | Réservation d'enveloppe sur solde prévu | `N0`, `S1` (`M4`), `N3` | 100 % additif (opt-in `false`) | **2e** — fort gain immédiat de prudence |
| **C** | Étalement multi-cycles d'un gros projet | `S1` (`M8`), `M7` (`M_snapshots`), `N3`, `S4` | Additif (colonnes nulles) | **3e** — s'appuie sur `M_snapshots` et `DIRECTIVES` |
| **A** | Projets d'investissement créant un Actif (`PT_assets`) | `S1`, `FN_`, `M10b`, `M7`, `N3`, `S4`, `S6` | Additif (`projectKind = 'consumption'`) | **4e** — chantier structurant patrimoine liquide vs actifs |
| **E** | Cadence de cycle & `MB_charge_categories` | `S1` (`M7`), `N2`, `S4` | Migration douce (`'monthly'`) | **À la demande** — selon besoin d'une future app `N3` |
