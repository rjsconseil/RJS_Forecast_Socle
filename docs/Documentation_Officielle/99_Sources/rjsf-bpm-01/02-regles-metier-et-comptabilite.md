---
titre: Règles Métier et Invariants Comptables de BPM
courant: Règles Métier & Comptabilité
chapeau: Les sept invariants comptables et transactionnels qui garantissent l’intégrité financière de Mon projet de vie — que l’action vienne d’un humain dans le navigateur ou d’une IA via 2IAM.
image: la séparation comptable entre destination Cycle et destination Patrimoine
---
## Principe fondamental : une seule vérité financière derrière `CHUB`

Dans **Mon projet de vie (`BPM`)**, aucune règle comptable n’est dupliquée dans l’interface Angular : toute validation, projection, imputation ou clôture est exécutée côté serveur sur la **Jambe 1 (`:3410`)** derrière le goulet **`CHUB`** (et ses calculs d’enveloppes dans le **Moteur Autonome de Financement** `"Financement"`). L’interface humaine comme une IA pilotant BPM via `2IAM` (`CHUB.2IAM.PROTOCOLE.EXECUTER` sur `:3430`) obéissent donc exactement aux mêmes sept invariants décrits dans `docs/MON-PROJET-DE-VIE.md`, `docs/COMPTABILITE-PROJET-DE-VIE.md` et `docs/FINANCEMENT-PROJETS.md`.

{{figure: comptabiliteCyclePatrimoine | Double destination comptable de BPM : séparation stricte entre imputation au Cycle mensuel (avec capitalisation lors de la clôture séquentielle) et imputation directe au Patrimoine (sans double comptage). :: Les enveloppes et parts de tâches ne créent aucun flux avant validation effective.}}

## Les sept invariants à connaître absolument (Humain & IA)

### 1. Double destination comptable : Cycle vs Patrimoine

Chaque mouvement financier (`CHUB.ENTREE.CREER` · `PF-J1A-0101`, `CHUB.PATRIMOINE.ACTIFS.CREER` · `PF-J1A-0122`, `CHUB.MOUVEMENTS.IMPORT.EXECUTER` · `PF-J1A-0107`) vise l’une des deux destinations comptables mutuellement exclusives :
- **Destination `Cycle`** : le flux entre dans le calcul du **résultat du cycle actif** (revenus moins dépenses) et consomme les **plafonds de dépenses** du poste associé (`costCenterRef`). À la clôture du cycle (`CHUB.CLOTURE.FINALISER` · `PF-J1A-0088`), le résultat net signé est capitalisé une seule fois dans `PT_capitalizations` ;
- **Destination `Patrimoine`** : le flux ajuste directement le stock patrimonial disponible (`bpm.patrimoineDisponible`) sans impacter le résultat du cycle courant ni les jauges de plafonds.

### 2. Verrou de clôture séquentielle (`CYCLE_AWAITING_CLOSURE`)

Un cycle budgétaire court sur un mois ancré sur un jour fixe (`anchorDay` entre `1` et `28`, réglable dans `mpv-cycle-reglages` · `PF-J1A-0534` · `N3BPM492END / #58` via `CHUB.CYCLE.CONFIGURER` · `PF-J1A-0094` · `#85`). Dès qu’un cycle antérieur est terminé sans avoir été clôturé, le serveur bloque toute nouvelle écriture dans le cycle courant avec l’erreur **`409 CYCLE_AWAITING_CLOSURE`**. L’utilisateur ou l’IA consulte alors `CHUB.CLOTURE.PARCOURS.LIRE` (`PF-J1A-0089` · `#86` / `#107`), arbitre chaque point ouvert via `CHUB.CLOTURE.DECIDER` (`PF-J1A-0086` · `#108`), puis finalise chaque cycle passé dans l’ordre chronologique via `CHUB.CLOTURE.FINALISER` (`PF-J1A-0088` · `#84` / `#109`). Une clôture est **irréversible** et fige le bilan historique consultable dans `mpv-bilans` (`PF-J1A-0529` · `CHUB.BILANS.LISTER` · `#47`).

### 3. Enveloppes réservées et parts de tâches : zéro flux financier

Dans l’Étape 3 (*Projets de la vie* · `PF-J1A-0545`), allouer une **enveloppe** (`CHUB.PROJET.ENVELOPPE.ALLOUER` · `PF-J1A-0150` · `N2BPM162ANDBACK_MPV_ALLOUER_ENVELOPPE / #103`) ou définir une **part de budget** sur une tâche (`CHUB.TACHE.PART.DEFINIR` · `PF-J1A-0166` · `N2BPM192ANDBACK_MPV_DEFINIR_PART_TACHE / #106`) n’enregistre **aucun flux financier** et ne modifie ni le solde bancaire ni la trésorerie. Seuls les flux explicitement créés et validés sur les tâches (`CHUB.ENTREE.CREER` avec `taskId` et `budgetId`, puis `CHUB.OPERATION.REGLER`) consomment réellement la trésorerie.

### 4. Calcul au prorata du temps restant sur les tâches de projet

Lorsqu’une tâche de projet dispose d’une part d’enveloppe (`CHUB.TACHE.PART.DEFINIR`) et d’heures prévues (`plannedHours` via `CHUB.TACHES.CREER` · `#105`), le moteur calcule le **budget restant exigible au prorata du temps restant**. Ce mécanisme alimente directement la perspective de trésorerie à `3 / 6 / 12` cycles (`CHUB.PILOTAGE.PERSPECTIVE_TRESORERIE.LIRE` · `PF-J1A-0134` · `N3BPM242ANDZONE_MPV_TRESORERIE / #25`).

### 5. Plafonds de dépenses automatiques et non bloquants

Les plafonds par poste (`mpv-plafonds` · `PF-J1A-0539` · `N3BPM442END / #53`) servent de **garde-fous visuels et d’alerte** (`capAlerts`), jamais de blocage d’enregistrement d’une dépense réelle :
- Lors de la première charge créée, un plafond automatique est initialisé à hauteur du total des entrées récurrentes mensuelles ;
- La lecture passe par `CHUB.PLAFONDS.LIRE` (`PF-J1A-0139` · `#46`), la simulation sans écriture par `CHUB.PLAFONDS.APERCU.SIMULER` (`PF-J1A-0137` · `#50`) ;
- La modification ou le retrait explicite passe par `CHUB.PLAFONDS.DEFINIR` (`PF-J1A-0138` · `N3BPM572ANDACT_MPV_FIXER_PLAFOND / #66`) : transmettre `null` pour un poste dans `caps` le bascule explicitement à l’état **`removed`**, ce qui interdit toute recréation automatique ultérieure.

### 6. Idempotence (`requestKey`) et concurrence optimiste (`expectedRevision`)

Tout client — navigateur Angular ou agent IA via `2IAM` — doit respecter les deux mécanismes ACID du socle :
- **Créations & validations irréversibles** (`CHUB.ENTREE.CREER`, `CHUB.MOUVEMENTS.IMPORT.EXECUTER`, `CHUB.CLOTURE.FINALISER`, `CHUB.RECURRENCE.REGLER_ECHEANCE`, `CHUB.POSTES.CREER`, `CHUB.PROJETS.CREER`, `CHUB.TACHES.CREER`, `CHUB.OBJECTIFS.CREER`, `CHUB.PATRIMOINE.ACTIFS.CREER`) : fournir un champ **`requestKey`** unique (ex. `rk-obj-20261230-01`) ;
- **Modifications, règlements, annulations, décisions, réévaluations et cessions** : lire d’abord l’objet pour récupérer sa **`revision`** courante et l’envoyer dans **`expectedRevision`**. Si une autre session a modifié l’objet entre-temps, `CHUB` renvoie **`409 STALE_VERSION`**.

### 7. Conventions exactes de formatage des champs d’entrée (vérifiées sur `demandes.mjs`)

| Type de champ | Convention stricte du code | Exemples valides |
| :--- | :--- | :--- |
| **Dates** | Chaîne ISO `YYYY-MM-DD` (sans heure) | `"2026-12-30"`, `"2030-06-01"` |
| **Montants** | Nombre positif en euros (`> 0`, décimal point) | `85`, `64.5`, `25000` |
| **Postes (`costCenterRef`)** | Préfixe `std:<code_standard>` ou `pers:<id_perso>` | `"std:divers"`, `"std:logement"`, `"pers:sport"` |
| **Directions (`direction`)** | `"charge"` (dépense) ou `"income"` (revenu) | `"charge"`, `"income"` |
| **Cadences (`cadence`)** | `"once"`, `"weekly"`, `"monthly"`, `"yearly"` | `"once"`, `"monthly"` |
| **Sources financement (`fundingSource`)** | `"cycle"` ou `"patrimoine"` (`fundingMode` actif : `"patrimoine"`, `"budget"`, `"mixed"`) | `"cycle"`, `"patrimoine"`, `"mixed"` |
| **Types d’objectifs (`type`)** | `"achat"`, `"etudes"`, `"retraite"`, `"securite"`, `"transmission"`, `"autre"` | `"achat"`, `"etudes"` |
