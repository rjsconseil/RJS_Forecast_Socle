# Bible `CHUB` — Tome 4 : Propagation Verticale & Graphe Fini des Conséquences (`S6 → S1 → SSE`)

> **Statut** : Référence architecturale (Série B · Tome 4/9) — Complément de [Tome0-DOCUMENTATION-CHUB.md](./Tome0-DOCUMENTATION-CHUB.md) (Socle `00`).
> **Strates couvertes** : traversée verticale intégrale **`S6` Interface → `S5` Tampon → `S4` CHUB → `S3` N3/N2/N1/N0 → `S2` Moteur N-1 → `S1` Cœur SQL `M_` → `SSE` → `S6`**.
> **Ancrage Multi-CHUB & `RJSF-DA-00 § 1.2`** : la nomenclature globale en six strates `S6 · Angular → S5 · CHUB → S4 · N3 → S3 · N2 → S2 · Moteurs → S1 · PostgreSQL 17` ([`MULTI-CHUB.md` § 3.1](./MULTI-CHUB.md)) correspond responsabilité par responsabilité au trajet BPM détaillé ci-dessous (qui distingue explicitement la Zone Tampon du bus CHUB). De bout en bout, la façade Multi-CHUB conserve l'origine logique (`x-rjs-chub`), distingue la cible technique (`x-rjs-chub-id` / `x-rjs-moteur-id`), et enrichit les objets JSON SSE avec `jambe`, `chub` et `chubId`.
> **Principe de lecture** : ce tome démontre que toute la puissance fonctionnelle de RJS Forecast tient dans un **nombre fini et déterministe de propagations** à travers les 6 strates. Le corps est entièrement rédigé en sections et sous-sections exploitables ; toutes les matrices récapitulatives (attribution des 94 appels du cœur `BPM`, matrice d'invalidation `M_versions`, tableau de comparaison des 8 archétypes) figurent en **Annexes**.

---

## 1. Principe fondateur : un univers fini de 8 archétypes de propagation

Lorsqu'un utilisateur accomplit un geste sur l'interface, il ne déclenche pas une mécanique imprévisible ou spécifique à chaque écran. L'ensemble des **94 demandes du cœur `BPM`** (`44 GET`, `37 POST`, `13 PUT`) se réduit rigoureusement à **8 archétypes finis de propagation (`A1` à `A8`)**. Aucun 9e chemin caché n'existe dans le back-office : toute demande existante — et toute future fonctionnalité conçue selon le [Tome 7](./Tome7-DOCUMENTATION-CHUB-FABRIQUE-FONCTIONNELLE.md) — s'inscrit dans l'un de ces 8 schémas d'exécution.

### 1.1 Archétype `A1` — Lecture système live publique (`1` demande)
Cet archétype correspond à l'unique point d'entrée de résolution de la coquille neutre (`CHUB.INTERFACE.RESOUDRE`). Sa particularité architecturale est quadruple :
- Il opère **sans session utilisateur** (`PUBLIC_PATHS`) dans la partition système `withinSystem`, sans jamais charger la base en `fullMode` (règle de sécurité `SEC-01`).
- Il exécute **une seule requête SQL directe** (`readChubInterfaces`, `< 1 ms`) sur `"M_interfaces"`, en contournant volontairement le cache mémoire LRU du serveur. Ce contournement garantit qu'une bascule effectuée directement en base (`CALL "M_PROC_activate_interface"(2)`) prend effet instantanément sur `/forecast/**` sans aucun redémarrage de Node.
- Il ne produit ni écriture, ni invalidation de version, ni événement SSE.

### 1.2 Archétype `A2` — Lecture utilisateur simple (`14` demandes)
Cet archétype sert les écrans ou composants qui consultent l'état brut d'une partition utilisateur avec au plus zéro à deux lots SQL légers (par exemple l'horloge du cycle, la préparation de composition, le catalogue de postes, la liste des objectifs, des actifs patrimoniaux ou des clôtures, le résumé léger de clôture pour le bandeau).
- À l'entrée de la requête (`S2 N-1`), `DataManager.within(userId)` vérifie la révision de la partition dans `M_partitions`. Si la vue RAM correspond déjà à la révision courante, la lecture se résout intégralement en mémoire (**0 requête SQL**).
- L'archétype `A2` ne touche jamais aux instantanés lourds ni aux moteurs de projection et n'émet aucun événement SSE.

### 1.3 Archétype `A3` — Lecture analytique composée Live-or-Frozen (`29` demandes)
C'est l'archétype des grands écrans de pilotage et d'analyse (*Mon quotidien*, *Tableau de bord*, *Synthèse*, *Météo*, *Registre des mouvements*, *Plafonds*, *Parcours de clôture*, *Bilans*, *Détail patrimoine/actifs*, *Projection patrimoniale*, *Vue d'ensemble et détail Projets*).
- **Étage 1 — Cache mémoire partition (`S2`)** : si les lots déclarés pour la route (`5` lots sur `impact`, `14` sur `dashboard`, `24` sur `life-management`, `29` sur `meteo`) sont déjà présents en mémoire pour le couple `(revision, jour)`, la réponse est assemblée sans aucun aller-retour PostgreSQL.
- **Étage 2 — Protocole PostgreSQL 2-RTT et invalidation O(1) (`S1`)** : lorsque la vue est froide, `readScreens` ouvre une transaction `REPEATABLE READ READ ONLY` et envoie **1 aller-retour** vers `M_PROC_open_batches` (qui exécute les procédures demandées dans l'ordre alphabétique pour prévenir tout deadlock). Chaque procédure calcule son empreinte en O(1) en lisant uniquement les compteurs concernés dans `M_versions` : si l'empreinte correspond à `M_fingerprints`, elle relit instantanément la table résultat `<SEC>_res_*` (`reutilise`, `< 0,1 ms`) ; sinon elle exécute la fonction PL/pgSQL pré-compilée (`STABLE`, `jit = off`, `force_generic_plan`) et planifie sa mise en cache asynchrone via la file coalescente `apresLecture`. Un **2e aller-retour** multi-instructions (`FETCH ALL; CLOSE;`) rapatrie tous les curseurs d'un bloc.
- **Bascule Live-or-Frozen (`M7` / `M9`)** : dès qu'une lecture porte sur une période close (`closureId != null`), les plafonds sont lus dans `M_snapshot_items (kind = 'cap')` via `M_EXT_2_caps` et les chiffres/bilans sont relus depuis `M_snapshots` (`recorded: true`). Le moteur recalcule en parallèle avec la formule actuelle pour exposer `comparison[]` si une formule a évolué depuis la clôture (Contrat C01).
- **Assemblage pur en `S3`** : les modules `BPM` assemblent la projection sans aucun calcul métier dupliqué (`controle:calculs-js = 0`), puis appliquent les textes RJSF TM du fork `x-interface`.

### 1.4 Archétype `A4` — Aperçu simulé annulé (`3` demandes)
Cet archétype gouverne les deux simulations temps réel avant validation (`CHUB.MOUVEMENTS.APERCU.SIMULER` et `CHUB.PLAFONDS.APERCU.SIMULER`, appelées à la frappe avec `350 ms` de debounce) ainsi que l'aperçu d'import bancaire CSV/OFX (`CHUB.MOUVEMENTS.IMPORT.APERCEVOIR`, `effet: 'apercu'`).
- Pour les simulations financières, le moteur ouvre une simulation isolée via `om.simulate` → `DataManager.apercu`, pose un **`SAVEPOINT rjs_apercu`** dans PostgreSQL, injecte temporairement l'objet simulé dans le brouillon, appelle les **vraies procédures SQL** (`PROC_*` en mode `'total'`), évalue les vraies métriques avant/après, puis exécute systématiquement **`ROLLBACK TO SAVEPOINT rjs_apercu`** ; pour l'import, le moteur analyse le fichier, détecte les doublons et résout les postes sans persister.
- Conséquence architecturale majeure : l'utilisateur voit à la frappe l'effet exact au centime près avec **zéro divergence de calcul**, **zéro écriture en base**, **zéro incrément de version** et **zéro événement SSE**.

### 1.5 Archétype `A5` — Création ou mutation standard (`29` demandes)
Cet archétype couvre les mutations ciblées sur une entité ou un couplage léger (création/modification/suppression logique d'objectifs, modification/réévaluation/cession d'actifs patrimoniaux, postes, plafonds, projets, tâches, enveloppes, parts, demandes, dépassements, retours, annulation d'opérations ou écartement/rétablissement d'occurrences).
- Toute création porte `idempotence: true` (`requestKey` de 8 à 200 caractères vérifié dans `SY_creation_requests`) ; toute édition porte `revision: true` (`expectedRevision >= 1` vérifié sur l'entité propriétaire).
- La mutation s'exécute via `om.command` ou le levier standard `M_EXT_L_mutate`, traverse les gardes `M_EXT_G_*` et la table de transitions `M_transitions`, déclenche les hooks `M_EXT_H_*` synchrones si concernés, puis déclenche le `planRelecture` sélectif avant `COMMIT` et un événement SSE destiné à la partition `userId`.

### 1.6 Archétype `A6` — Flux financier à gardes multi-passes `SAVEPOINT` et plafonds (`6` demandes)
C'est l'archétype le plus riche du quotidien financier (`ENTREE.CREER`, `OPERATION.MODIFIER`, `OPERATION.REGLER`, `RECURRENCE.MODIFIER`, `RECURRENCE.REGLER_ECHEANCE`, ainsi que l'import bancaire transactionnel `MOUVEMENTS.IMPORT.EXECUTER` protégé par `exigerCleChub: true`). Il cumule :
- Les gardes de calendrier et de clôture (`operationGuard` / `recurrenceGuard`).
- Sur les projets financés, un **cycle multi-passes par `SAVEPOINT`** : le brouillon modifié est projeté en base sous `SAVEPOINT`, les procédures SQL de financement (`PROC_FN_reglements`, `PROC_FN_ventilations`) évaluent les dépassements exacts sans aucun calcul JS, puis la commande est rejouée de manière déterministe avec les mêmes identifiants (`avecIdentifiants`) si un financement atomique (`fund: true`) ou une synchronisation de jauge tâche (`MP_tasks.budgetGaugeCents`) est nécessaire.
- Sur création de récurrence de charge, l'auto-initialisation éventuelle d'un plafond dans `M_budget_caps` (`initRecurringCaps`).
- Après `COMMIT`, l'enveloppe non bloquante **`withCapAlerts`** calcule les alertes de plafond (`Classe 4f`) pour guider la confirmation côté interface.

### 1.7 Archétype `A7` — Orchestration atomique multi-tables et gel d'instantané (`7` demandes)
Cet archétype porte les opérations structurelles irréversibles ou multi-domaines (`COMPOSITION.PREPARER`, `DEMARRAGE.EXECUTER`, `CLOTURE.FINALISER`, `CLOTURE.DIRECTE.EXECUTER`, `VISION.MODIFIER`, `PATRIMOINE.ACTIFS.CREER` en 3 modes d'acquisition atomiques, `PROJET.ABANDONNER`).
- Toutes les écritures multi-tables s'exécutent dans **une unique transaction `REPEATABLE READ`** : tout échec de validation, de cohérence ou de concurrence optimiste (y compris sur une seconde entité vérifiée par `expectedRevisions` ou `wealthTarget.expectedRevision`) annule intégralement la commande.
- Cet archétype mobilise les leviers moteur lourds : `M_EXT_L_freeze` (`M_PROC_freeze_snapshot` vers `M_snapshots`/`M_snapshot_items`), `M_EXT_L_close` (reports glissants `carried: true`), l'acquisition d'actif couplant `PT_assets`, `PT_capitalizations` et/ou `MQ_operations`, ou le plan d'abandon SQL en 8 étapes `FUNC_FN_abandon`.

### 1.8 Archétype `A8` — Écritures d'état spécifiques (`3`) & Pilotage système global (`2`)
Cet archétype réunit deux cas particuliers de gouvernance :
- **Trois commandes d'état utilisateur spécifiques** (`CYCLE.OUVRIR`, `CLOTURE.DECIDER`, `PROJET.DEPASSEMENTS.FACTURER`) : `CYCLE.OUVRIR` marque `tx.unchanged = true` (0 écriture, 0 SSE) lorsque rien n'est à ouvrir ; `CLOTURE.DECIDER` agit via `M_EXT_L_carryOver` sur `M_closing_decisions` ; `DEPASSEMENTS.FACTURER` consolide les dépassements échus à zéro flux financier. *(Les protections de révision sur `CLOTURE.DECIDER` et de `requestKey` idempotente sur `PROJET.DEPASSEMENTS.FACTURER` sont désormais **`[En place]`** via `U3` au [Tome 3](./Tome3-DOCUMENTATION-CHUB-CANAL-ET-SERVICES-SOCLE.md).)*
- **Deux commandes d'administration système globales** (`CHUB.INTERFACE.CONFIGURER` et `CHUB.INTERFACE.REINITIALISER`) : elles s'exécutent sur `SYSTEM_PARTITION ('')` avec `expectedRevision >= 0`, déclenchent l'écriture dérivée synchrone `CALL "M_PROC_activate_interface"($1)` dans la même transaction, incrémentent `M_versions('*', ...)`, et diffusent un **SSE global (`userId: null`)** qui rafraîchit toutes les sessions connectées.

---

## 2. Illustration canonique d'un processus complexe : « Dépenser 10 € » (`A6`)

Pour rendre concrète la traversée complète d'une donnée structurante de `S6` jusqu'à `S1`, déroulons intégralement le cas canonique : **un utilisateur saisit ou règle une dépense de 10 €**. Les 10 € se déposent toujours au niveau `S1` comme un entier de `1000` centimes (dans `MQ_operations` ou `MB_recurrences`), mais la totalité des effets en cascade dans le système est entièrement décrite par **7 dimensions finies et combinables**.

```mermaid
sequenceDiagram
  participant S6 as S6 · Interface (Émetteur)
  participant S5 as S5 · Zone Tampon
  participant S4 as S4 · CHUB / HTTP
  participant S3 as S3 · BPM (N3) → Budget/Financement (N2) → Core (N1)
  participant S2 as S2 · Moteur N-1 (OM / UniteSql)
  participant S1 as S1 · Cœur SQL M_ (PostgreSQL)

  Note over S6,S5: Temps 0 · Pré-simulation (Archétype A4 · 350 ms · 0 écriture)
  S6->>S5: Saisie 10 € (Collecte Classe 2)
  S5->>S4: APERCU.SIMULER + PLAFONDS.APERCU.SIMULER
  S4->>S2: om.simulate → SAVEPOINT rjs_apercu → PROC_*('total') → ROLLBACK
  S2-->>S6: Avant/Après (Solde, Patrimoine, Jauge plafond)

  Note over S6,S1: Temps 1 · Validation atomique (Archétype A6)
  S6->>S5: Valider 10 € (Collecte Classe 2)
  S5->>S4: CHUB.ENTREE.CREER + Classe 3 (requestKey, x-interface, x-client-id)
  S4->>S3: Résolution budgetId (vie si omis) → budget.createEntry()
  S3->>S2: om.command (creation:true) + operationGuard + settlementGuard
  opt Dépense réglée sur projet (multi-passes SAVEPOINT)
    S2->>S1: SAVEPOINT rjs_apercu → PROC_FN_reglements / PROC_FN_ventilations → ROLLBACK
    S2->>S3: Rejeu déterministe (mêmes IDs) · si fund:true → part/overrun + MP_tasks.budgetGaugeCents
  end
  S2->>S1: BEGIN REPEATABLE READ → INSERT MQ_operations (1000) / MB_recurrences + M_journal + SY_creation_requests
  S1->>S1: Triggers M_TRIG_ver_* → M_versions O(1) + planRelecture sélectif 2-RTT + CHECK & 76 FK DEFERRABLE → COMMIT
  S3->>S4: Post-commit : withCapAlerts → Classe 4f (jamais bloquant)
  S4-->>S5: 201 Created { vueUtilisateur (1), pilotage (4a/4d/4f) }
  S2-->>S5: SSE event:change (userId, revision, clientId) + pg_notify inter-instances
  S5-->>S6: Onglet émetteur ignore son clientId · Autres onglets rechargent (cache RAM → 0 SQL)
```

### 2.1 Phase préparatoire en amont de l'écriture (`S6 → S5 → S4 · A4`)
Avant que le moindre octet ne soit écrit en base, la Zone Tampon accompagne la saisie :
1. À la frappe (debounce `350 ms`), l'émetteur `apercu-temps-reel` invoque `MOUVEMENTS.APERCU.SIMULER` et `PLAFONDS.APERCU.SIMULER` (`A4`), restituant l'impact exact sur `bpm.soldeAttendu`, `bpm.resultatPeriode`, `bpm.patrimoineDisponible` et la jauge du poste.
2. Si l'utilisateur a créé un nouveau poste inline, le relais crée d'abord ce poste de manière idempotente (`POSTES.CREER`).
3. Au clic *Enregistrer*, si la pré-simulation détecte un franchissement de plafond sur une charge de cycle, le Tampon demande une **confirmation explicite en deux temps** (jamais bloquante côté back-office).

### 2.2 Dimension 1 — Cadence : ponctuelle (`once`) vs récurrente (`weekly` / `monthly` / `yearly`)
- **En cadence ponctuelle (`once`)** : la commande crée un enregistrement unique `op_*` dans `MQ_operations`, accompagné de son reçu d'idempotence dans `SY_creation_requests` et d'une trace dans `M_journal`.
- **En cadence récurrente** : la commande crée une définition `rec_*` dans **`MB_recurrences`** et **n'écrit aucune ligne dans `MQ_operations`** tant qu'aucune échéance n'est réglée ou écartée. Les échéances attendues sont projetées à la volée en SQL via `M_EXT_0_series → M_FUNC_occurrences → M_EXT_1_flows`. De plus, s'il s'agit d'une charge sur le budget de vie dont le poste n'a jamais été plafonné ni explicitement retiré (`state ≠ 'removed'`), `initRecurringCaps` appelle le levier `M_EXT_L_cap` pour initialiser automatiquement `M_budget_caps` au montant de `bpm.entreesType` (état `active` si `> 0`, sinon `pending`) et **incrémente silencieusement `MB_budgets.revision`**.

### 2.3 Dimension 2 — Statut : prévue (`planned`) vs réglée (`realized`)
- **Au statut `planned`** : `realizedDate` et `realizedAmountCents` restent `null`. Les 10 € entrent dans `budget.chargesPrevues`, `budget.resteAPayer` et `engagedCents` (`PROC_MB_postes` — ce qui peut déjà déclencher `capAlerts`), et ouvrent un point à arbitrer dans le parcours de clôture. Ils ont **un impact nul** sur `budget.chargesRealisees` et `bpm.resultatPeriode`.
- **Au statut `realized`** : la règle `realizedDateOf` impose `realizedDate <= today()` (Contrat C03, sinon `422 FUTURE_REALIZATION`). Les 10 € basculent dans `budget.chargesRealisees`, réduisent `bpm.resultatPeriode` de 10 € (et `bpm.soldeAttendu` de 10 € s'il ne s'agissait pas d'une prévision déjà comptée), et n'ouvrent aucun point de clôture.

### 2.4 Dimension 3 — Destination comptable : budget de vie vs projet `cycle` vs projet `patrimoine`
- **Sur le budget de vie (`role = 'life'`)** : `taskId` est strictement interdit (`422 INCOMPATIBLE_REFERENCE`). Une dépense réglée pèse sur le cycle contenant sa date bancaire `realizedDate`.
- **Sur un projet de la vie financé par le `cycle`** : `taskId` est obligatoire et doit appartenir au même projet non abandonné. Dès le premier règlement en régime d'enveloppe, **`fundingSourceLocked` devient irrévocablement `true`** sur `M_envelopes`. La garde `projectAccounting` impose `realizedDate <= accountingDate <= today()`. La vue `FUNC_MP_imputations` impute les 10 € au cycle contenant **`accountingDate`** : ils entrent dans `projets.chargesReglees`, `bpm.charges`, `bpm.resultatPeriode`, `PROC_MB_postes` et les alertes `withCapAlerts`. Si `realizedDate` et `accountingDate` tombent dans deux cycles différents, des lignes `paymentTrace` / `announcementTrace` garantissent une lisibilité complète à zéro double comptage.
- **Sur un projet de la vie financé par le `patrimoine`** : les 10 € réglés sortent intégralement du calcul de cycle (**0 impact** sur `bpm.resultatPeriode`, **0 impact** sur les plafonds de cycle avec `capAlerts: []`). Ils alimentent `projets.prelevementsPatrimoine` et diminuent directement **`bpm.patrimoineDisponible`**. Autre propriété essentielle : une ligne `planned` sur projet patrimoine **ne passe jamais `unrealized`** à la clôture d'un cycle ; elle demeure ouverte tant qu'elle n'est pas réglée ou annulée.

### 2.5 Dimension 4 — Plafonds de dépenses (`M9` `M_budget_caps`)
Les plafonds surveillent les postes de dépenses du cycle via `M_EXT_2_caps` (qui lit `M_budget_caps` en cycle ouvert et `M_snapshot_items` en cycle clos). Ils ne bloquent **jamais** une écriture. Après le `COMMIT`, `withCapAlerts` évalue si le poste franchit son seuil et renvoie les alertes dans `capAlerts[]` (Classe `4f`), sauf pour les revenus et les flux projets financés par le patrimoine (`[]`).

### 2.6 Dimension 5 — Régime d'enveloppe, part de tâche et financement atomique (`N2` `FN_` / `M8`)
Lorsque les 10 € sont réglés sur une tâche d'un projet en régime d'enveloppe :
- Le moteur déclenche la boucle `SAVEPOINT` : il écrit le brouillon sous `SAVEPOINT rjs_apercu`, appelle `PROC_FN_reglements` pour mesurer exactement l'insuffisance de part ou de plafond d'enveloppe, puis exécute `ROLLBACK TO SAVEPOINT`.
- **Si `fund !== true`** : tout manque de part bloque avec `422 FORBIDDEN_BY_RULE` (`reason: 'task-share'`, `neededCents`, `grantOverrunCents`) ; tout franchissement du plafond d'enveloppe bloque avec `422 OVERRUN_AUTHORIZATION_REQUIRED`.
- **Si `fund === true`** : `fundSettlement` régularise dans la même transaction. Si la tâche n'avait pas encore de part, une part initiale lui est attribuée ; **nuance importante** : si la tâche avait déjà une part (`> 0`) mais insuffisante, `fundSettlement` laisse `allocatedShareCents` intact et autorise le dépassement sur la tâche, ne créant un `M_envelope_overruns` (`reason: 'reglement'`, `status: 'approved'`) que si le plafond global d'enveloppe est lui-même franchi.
- Enfin, `syncTasksGauges` exécute un `SAVEPOINT` sur `PROC_FN_ventilations` pour mettre à jour `MP_tasks.effectiveSpentCents` et `MP_tasks.budgetGaugeCents = allocatedShareCents` moins le payé net de la tâche (jauge de trésorerie **non bornée**, pouvant devenir négative). **Le reste budgétaire calculé au temps (`FN_envelope_rules`) reste strictement inchangé par l'achat.**

### 2.7 Dimension 6 — État du cycle (`M7`) et verrou de clôture
- **Cycle ouvert (`running`)** : l'écriture passe librement.
- **Cycle terminé en attente de clôture (`to_close` avec `bpm.verrouCycleSuivant = true`)** : toute écriture datée dans le cycle suivant (`>= current.start`, sauf report `carried: true`) est refusée (`409 CYCLE_AWAITING_CLOSURE`) ; toute nouvelle prévision (`planned`) dans le cycle terminé est refusée (`409 CYCLE_IN_CLOSING`) ; en revanche, **saisir ou pointer une dépense déjà réglée (`realized`) dans le cycle terminé reste autorisé** afin de finaliser les pointages avant clôture.
- **Cycle clos** : toute écriture est bloquée (`409 PERIOD_CLOSED`), sachant que sur un projet c'est **`accountingDate`** qui est contrôlée (un paiement bancaire survenu en cycle clos mais imputé à un cycle ouvert reste valide).

### 2.8 Dimension 7 — Invalidation sélective `M_versions`, relecture 2-RTT et diffusion SSE
Au moment du `COMMIT`, les triggers statement-level `M_TRIG_ver_*` incrémentent en O(1) uniquement les lignes `M_versions` des tables réellement écrites. `planRelecture` interroge le graphe vivant PostgreSQL (`M_FUNC_sql_graph`) et ne relit en 2-RTT que les lots dépendants (par exemple, pour une ponctuelle vie sur `MQ_operations` seule, `periodes`, `monthly`, `projects`, `tasks`, `running`, `cycles` et `overruns` restent en RAM sans aucune requête SQL). Après `COMMIT`, l'événement SSE est diffusé : l'onglet émetteur ignore son propre `x-client-id` (évitant un double rechargement), tandis que les autres onglets et appareils rechargent après `250 ms` de debounce (en frappant le cache RAM serveur à `0` requête SQL).

---

## 3. Définition systématique des quatre autres chaînes finies de propagation

Sans répéter le schéma complet de la section 2, voici la définition exhaustive et structurée des quatre autres chaînes finies qui complètent le système.

### 3.1 Chaîne « Cycle, Verrou & Clôture irréversible » (`A2 → A8 → A7`)

#### 3.1.1 Bascule temporelle et verrouillage (`S5 → N3 → M7`)
Dès que la date courante dépasse `firstOpen.end`, `CYCLE.HORLOGE.LIRE` fait passer la phase de `running` à `to_close`. À l'ouverture de l'application, `CYCLE.OUVRIR` matérialise dans `M_cycles` chaque période calendaire manquante avec son identifiant comptable définitif (`MMMAA_NNNNN`). Tant que `bpm.verrouCycleSuivant` vaut `true`, le cycle suivant est verrouillé aux saisies et le cycle terminé refuse les nouvelles prévisions. La période implicite de lecture (quand `period` est omis) bascule alors automatiquement sur `firstOpen`.

#### 3.1.2 Collecte des points ouverts et arbitrages de report (`M_EXT_0_points → M_EXT_2_points`)
Le parcours de clôture (`CLOTURE.PARCOURS.LIRE`) interroge un DAG SQL unifié qui agrège trois sources par `UNION ALL` dans `M_EXT_0_points` : les opérations et échéances non réglées ou écartées, les demandes de dépassement ouvertes (`M_envelope_overruns`), et les demandes de budget de tâche en attente **qui ne sont pas déjà rattachées à un dépassement** (`overrunId IS NULL`, évitant tout doublon de checklist).

Lorsque l'utilisateur reporte un point via `CLOTURE.DECIDER` (`A8`), le levier `M_EXT_L_carryOver` inscrit la décision dans `M_closing_decisions` (`active` / `cancelled`) en appliquant une borne finie stricte : **jusqu'à 24 cycles futurs** (`targets[0..23]`) pour une ligne budgétaire, mais **exclusivement le cycle immédiatement suivant (`targets[0]`)** pour une décision de financement (`overrun` ou `request`).

#### 3.1.3 Contrôles de cohérence et finalisation atomique (`CLOTURE.FINALISER · A7`)
Avant toute écriture, `closing-checks.mjs` exécute **6 contrôles** : 3 bloquants (`points` vérifiant `percent === 100`, `integrity` où toute exception vaut échec bloquant, et `result` vérifiant l'égalité exacte `preview.resultCents === netCents`), 1 avertissement (`centers`) et 2 informatifs (`variances` et `late`).

La finalisation (`A7`, protégée par `requestKey` et `expectedResultCents` → `409 CLOSING_PREVIEW_STALE`) exécute **six opérations indivisibles dans une seule transaction `REPEATABLE READ`** :
1. Matérialisation de `M_cycles` jusqu'à `index + 1` (le cycle suivant est immédiatement prêt).
2. Enregistrement définitif dans `M_closures` (24 colonnes scalaires + `sourceOperationIds text[]`), qui **fige irrévocablement** `M_cycle_links.anchorDay` et `startDate` (`assertCycleChange`).
3. Création de l'unique ligne `PT_capitalizations` (`sourceKind = 'closure'`), y compris lorsque le résultat est nul ou négatif.
4. Exécution du levier **`M_EXT_L_freeze`** (`CALL "M_PROC_freeze_snapshot"`), qui persiste dans `M_snapshots` et `M_snapshot_items` (`kind = 'cap'` et `kind = 'project'`) l'instantané immuable des 39 métriques, du bilan complet et du parcours de clôture — faisant basculer la période en mode **Live-or-Frozen**.
5. Exécution du levier **`M_EXT_L_close`**, qui crée les lignes reportées dans les cycles cibles (`carriedFrom*`, marquées `carried: true` pour franchir le verrou) et fait passer les décisions de `M_closing_decisions` à l'état `'applied'`.
6. Levée automatique du verrou si aucune autre période antérieure terminée ne subsiste, suivie d'un SSE `change` qui fait disparaître le bandeau de clôture sur tous les onglets.

### 3.2 Chaîne « Financement Projets, Tâches & Retours » (`A5 / A6 / A7`)

#### 3.2.1 Invariant de séparation Réservation / Temps / Trésorerie
Aucune mutation sur `M_envelopes`, `M_envelope_requests`, `M_envelope_overruns` ou `DEPASSEMENTS.FACTURER` ne produit de flux bancaire ni ne modifie `bpm.resultatPeriode` ou `bpm.patrimoineDisponible`. De même, `PROJET.REGLES_COUT.MODIFIER` écrit uniquement dans la table détail `N2` `FN_envelope_rules` (`taskCostMode`, `hourlyRateCents`, `essential`) et n'invalide en O(1) que `PROC_FN_ventilations`, confirmant la séparation totale entre valorisation au temps et jauge d'achats `MP_tasks.budgetGaugeCents`.

#### 3.2.2 Double machine à états Demandes de tâche ↔ Dépassements d'enveloppe (`M8`)
- `TACHE.BUDGET.DEMANDER` impose l'unicité d'accord par tâche (`ONE_ACCORD_PER_TASK`, `422`) et au plus une demande ouverte par tâche (`409`), tout en restant autorisée avant même l'allocation de l'enveloppe projet.
- `TACHE.BUDGET.DECIDER` en approbation vérifie **deux révisions** (`M_envelope_requests.revision` et `MB_budgets.revision`). Si le montant demandé tient dans le disponible, la part est immédiatement attribuée ; s'il excède le plafond d'enveloppe (`over > 0`), le moteur crée automatiquement un dépassement `M_envelope_overruns` (`reason = 'ventilation'`, `pending`) et place la demande dans l'état intermédiaire **`awaiting-life`**.
- Au maximum **un dépassement `pending`** peut coexister par enveloppe (`409 UNIQUENESS_VIOLATION`). Lorsque le budget de vie approuve ce dépassement via `DEPASSEMENT.DECIDER` (`approve` ou `refuse` uniquement), le plafond effectif (`ceilingCents`) augmente et la demande en `awaiting-life` est automatiquement validée — **sauf cas de concurrence** où d'autres parts ont réduit le disponible entre-temps (`over > 0` persistant) : dans ce cas déterministe, le dépassement reste `approved` et la demande revient à **`pending` (`overrunId: null`) avec un message `notice`**.
- `DEPASSEMENTS.FACTURER` (`A8`) passe en `'billed'` les seuls dépassements `'approved'` dont `!billingDate || billingDate <= today()` (sinon `422` avec `nextBillingDate`) et les consolide dans `M_envelopes.amountCents` à zéro flux financier.

#### 3.2.3 Ponts `N1 core ↔ M8` et abandon atomique en 8 étapes
Deux pistons assurent la cohérence transversale avec le noyau `N1` :
- **`M_EXT_H_ReturnOnTaskDone`** : lorsqu'une tâche passe à `status = 'done'` (`CHUB.NOYAU.TACHES.MODIFIER`, cible interne `PUT /api/tasks/:id`), tout retour configuré dans `M_envelope_returns` se déclenche automatiquement en revenu sur le budget de vie et se verrouille (`entryId != null`). Si la tâche est déjà `done` au moment de `TACHE.RETOUR.CONFIGURER`, ce déclenchement a lieu immédiatement dans la même transaction.
- **`M_EXT_G_FundedTaskMove`** : interdit de déplacer ou détacher une tâche tant qu'elle porte une part, une demande ouverte ou des dépenses réglées.

Enfin, `PROJET.ABANDONNER` (`A7`) exécute atomiquement le plan SQL en 8 étapes calculé par `FUNC_FN_abandon` : réduction/annulation chronologique des dépassements `approved` superflus, refus des dépassements `pending`, annulation des demandes ouvertes, annulation des retours non déclenchés, annulation des opérations `planned`, troncature des récurrences au dernier règlement, ajustement de `M_envelopes.amountCents` au strict réglé avec archivage dans `M_envelope_abandonments`, et verrouillage du projet en statut `abandoned`. `PROJET.REPRENDRE` repasse à `active` sans restaurer l'ancien état annulé.

### 3.3 Chaîne « Patrimoine, Capitalisation & Projection `M10b` » (`A3 / A5 / A7`)
Cette chaîne articule trois grandeurs patrimoniales strictement distinctes (`bpm.patrimoineConstitue` au dernier jour du cycle précédent, `bpm.patrimoineDisponible` à date hors résultat du cycle courant, et `bpm.patrimoineFinPeriode` après clôture), protégées à leur origine par le garde `M_EXT_G_FrozenStartPoint` (`409 FROZEN_FIELD` sur toute altération de `openingStock` / `openingDate`, correction administrée uniquement via `PT_corrections`).

La mise à jour du cap (`VISION.MODIFIER`, `A7`) mute atomiquement `CL_bpm_compositions`, `MB_budgets` (`savingsTarget`, `surplus`) et `PT_patrimoines` (en vérifiant séparément `wealthTarget.expectedRevision` si l'objectif patrimonial est inclus). La simulation pure `PROJECTION.CALCULER` (`A3`, organe `M10b` `m_simulator.mjs`) applique trois règles exactes :
1. Si `annualReturnPct === null` et aucun taux simulé n'est fourni, retour immédiat en `status: 'missing-hypothesis'` (`null ≠ 0`).
2. Traitement asymétrique des **6 types d'objectifs datés** : les **consommateurs** (`etudes`, `achat`, `autre`) déduisent effectivement le capital ajusté de l'inflation, tandis que les **réservants** (`retraite`, `securite`, `transmission`) verrouillent une réserve vérifiée par une passe **LIFO `recheckReservations()`** qui marque `revised: true` si un objectif consommateur ultérieur entame la réserve.
3. Un surplus `extra ≠ 0` produit simultanément `baseline` et `difference[]`, et la présence d'au moins 2 cycles clos active la comparaison sur moyenne réelle (`comparison`).

### 3.4 Chaîne « Pilotage global, Formules & Réglages » (`A8 / N0`, `userId: null`)
Toute écriture sur `REG_parameters` (`chub.interfaceActive`, seuils, paramètres de calcul) ou `M_formulas` opère dans `SYSTEM_PARTITION ('')` avec `expectedRevision >= 0`. Deux effets dérivés synchrones s'exécutent dans la même transaction PostgreSQL :
- Pour `chub.interfaceActive`, l'écriture dérivée `requetesSyncChubInterface` appelle **`CALL "M_PROC_activate_interface"($1)`** sur `"M_interfaces"`, respectant l'index unique partiel `WHERE actif`.
- Pour toute formule ou paramètre lié à un traitement compilé, un trigger SQL recompile sélectivement la fonction PL/pgSQL `@formule` concernée dans `M_treatments`.

Au `COMMIT`, `M_versions('*', ...)` est incrémenté et le serveur diffuse un **SSE global (`userId: null`)** relayé par `pg_notify`, provoquant la réactualisation propre du cache Étage 1 sur toutes les partitions utilisateurs actives.

---

## 4. Mécanique unifiée de fin de chaîne & ordre strict des 7 barrières (`S4 → S1`)

### 4.1 Ordre déterministe des 7 barrières de garde
Toute demande mutante (`A5`–`A8`) traverse **exactement 7 barrières dans cet ordre immuable** — tout rejet interrompt immédiatement la chaîne sans écriture partielle :
1. **Barrière HTTP & sécurité (`S4`)** : validation `Host`, `Origin`/`Sec-Fetch-Site`, `Content-Type: application/json`, taille `BODY_LIMIT` (`403`/`413`/`415`), session (`401`) et droits RBAC (`403`).
2. **Barrière résolution `CHUB` & validation syntaxique (`S4`/`S3`)** : existence de la demande (`404`), paramètres de chemin (`400`), validation des types, dates civiles et montants strictement positifs (`400 VALIDATION`).
3. **Barrière idempotence (`S2` `M3`)** : contrôle `requestKey` (`8..200`) et empreinte SHA-256 dans `SY_creation_requests` (`200 replayed: true` sur rejeu identique, `409 IDEMPOTENCY_CONFLICT` sur collision).
4. **Barrière partition & concurrence optimiste (`S2` `M3`)** : isolation stricte `user_id` (`404 NOT_FOUND`) et comparaison `expectedRevision(s)` (`409 STALE_VERSION`).
5. **Barrière gardes métier & transitions (`S3` / `M_EXT_G_*` / `M_transitions`)** : dates en période ouverte (`409 PERIOD_CLOSED`), verrou de clôture (`409 CYCLE_AWAITING_CLOSURE` / `CYCLE_IN_CLOSING`), non-futur (`422 FUTURE_REALIZATION`), champs figés (`409 FROZEN_FIELD`), déplacement de tâche financée (`422`), transitions légales OM (`422`), gardes financement multi-passes `SAVEPOINT` (`422 task-share` / `OVERRUN_AUTHORIZATION_REQUIRED`).
6. **Barrière audit & intégrité relationnelle (`S2`/`S1`)** : vérification anti-mutation furtive `UNTRACKED_WRITE` (`500`), contrôle `P2`/`P5` (`500`), puis au `COMMIT` validation des **203 `CHECK`**, des index uniques partiels (`409 UNIQUENESS_VIOLATION`) et des **76 FK composites `DEFERRABLE INITIALLY DEFERRED`**.
7. **Post-commit non bloquant (`S3`/`S4`/`S2`)** : évaluation des alertes `withCapAlerts` (`4f`), file coalescente `apresLecture` (écriture différée de `<SEC>_res_*` / `M_fingerprints` / `M_runs`), et diffusion SSE + `pg_notify`.

### 4.2 Résilience transactionnelle (`UniteSql` & concurrence)
Chaque commit tourne en isolation **`REPEATABLE READ`**, acquiert un verrou partagé `FOR SHARE` sur la révision système `M_partitions(user_id = '')`, incrémente `M_partitions.revision` et tolère jusqu'à **12 rejeux automatiques** en cas de conflit sérialisable (`40001` / `40P01` / `PERSISTENCE_CONFLICT`), en préservant intégralement les `expectedRevision` initiales du client.

---

# Annexes

## Annexe A — Tableau synthétique des 8 archétypes finis (`A1` → `A8`)

| Archétype | Nb | Profil HTTP & Classe 3 | Traversée `S2 N-1` / `S1 SQL` | Cache & Invalidation | SSE sortant |
| :-: | --: | --- | --- | --- | --- |
| **A1** · Lecture système live publique | **1** | `GET` · `PUBLIC_PATHS` · `0` Classe 3 | `withinSystem` → 1 `SELECT` direct `< 1 ms` sur `M_interfaces`, bypass LRU | Aucune écriture | Aucun |
| **A2** · Lecture utilisateur simple | **14** | `GET` · `0` Classe 3 | `within(userId)` → OM + `0..2` lots SQL | Cache RAM Étage 1 | Aucun |
| **A3** · Lecture analytique composée | **29** | `GET` · `0` Classe 3 | `REPEATABLE READ READ ONLY` → 2-RTT (`5..29` lots) + Live-or-Frozen `M_snapshots` / `M10b` | RAM Étage 1 + `M_versions` O(1) Étage 2 + `apresLecture` | Aucun |
| **A4** · Aperçu simulé annulé | **3** | `POST .../preview` · `0` Classe 3 | `om.simulate` → `SAVEPOINT rjs_apercu` → `PROC_*('total')` → `ROLLBACK` (ou analyse CSV/OFX sans écriture) | **0 écriture SQL**, 0 invalidation | Aucun |
| **A5** · Création / Mutation standard | **29** | `POST` (`requestKey`: 10) / `PUT-POST` (`revision`: 19) | `om.command` / `M_EXT_L_mutate` + gardes `M_EXT_G_*` / hooks `M_EXT_H_*` | `M_TRIG_ver_*` O(1) + `planRelecture` 2-RTT | `change` (`userId`) |
| **A6** · Flux financier `SAVEPOINT` + plafonds | **6** | `POST` (`requestKey`: 3) / `PUT-POST` (`revision`: 3) | `operationGuard` + `settlementGuard` multi-passes `SAVEPOINT` + `initRecurringCaps` + import dédoublonné + `withCapAlerts` (`4f`) | `M_TRIG_ver_*` O(1) + `planRelecture` 2-RTT + `apresLecture` | `change` (`userId`) |
| **A7** · Orchestration atomique / gel | **7** | `POST` (`requestKey`: 5) / `PUT-POST` (`revision(s)`: 2) | Multi-tables : `M_EXT_L_freeze` (`M_snapshots`), `M_EXT_L_close`, `FUNC_FN_abandon`, acquisition actif 3 modes, double verrou | Large invalidation `M_versions` + 2-RTT | `change` (`userId`) |
| **A8** · État spécifique (3) & Admin global (2) | **5** | 3 `POST` d'état (`U3` en place) + 2 admin (`expectedRevision >= 0`, `SYSTEM_PARTITION`) | `M_cycles`/`M_closing_decisions`/`M_envelope_overruns` ; `REG_parameters` + `M_PROC_activate_interface` | User partition (3) ; `M_versions('*', ...)` (2) | `userId` (3) ; **`userId: null`** (2) |

## Annexe B — Attribution exhaustive des 94 demandes du cœur `BPM` aux 8 archétypes

- **A1 (`1`)** : `INTERFACE.RESOUDRE`.
- **A2 (`14`)** : `COMPOSITION.PREPARATION.LIRE`, `DEMARRAGE.PROFIL.LIRE`, `CYCLE.HORLOGE.LIRE`, `CYCLE.PERIODES.LISTER`, `CYCLE.PERIODE_PAR_DATE.LIRE`, `BUDGET.RECURRENCES.LISTER`, `POSTES.CATALOGUE.LIRE`, `CLOTURE.RESUME_CADRE.LIRE`, `CLOTURE.APERCU.LIRE`, `CLOTURES.LISTER`, `OBJECTIFS.LISTER`, `PATRIMOINE.ACTIFS.{LISTER,LIRE}`, `PROJETS.BRANCHES_VIE.LISTER`.
- **A3 (`29`)** : `PILOTAGE.{TABLEAU_BORD,SYNTHESE,CHIFFRE,GESTION_VIE,METEO,DIRECTIVES,PERSPECTIVE_TRESORERIE,IMPACT_BUDGETS}.LIRE` (8), `MOUVEMENTS.{REGISTRE,LIGNE.DETAIL,REVENUS,ECHEANCES_DUES,FLUX_PROJETS,REGLEMENTS_PAR_CYCLE,HISTORIQUE}` (7), `BUDGET.TYPE.LIRE`, `POSTES.{SYNTHESE,DETAIL}.LIRE`, `PLAFONDS.{LIRE,REVUE.LIRE}`, `CLOTURE.PARCOURS.LIRE`, `BILANS.{LISTER,DETAIL.LIRE}`, `PROJECTION.CALCULER`, `OBJECTIFS.PROVISIONS.LIRE`, `PATRIMOINE.DETAIL.LIRE`, `PROJETS.{VUE_ENSEMBLE,DETAIL}.LIRE`, `TACHES.VUE_ENSEMBLE.LIRE`.
- **A4 (`3`)** : `MOUVEMENTS.APERCU.SIMULER`, `MOUVEMENTS.IMPORT.APERCEVOIR`, `PLAFONDS.APERCU.SIMULER`.
- **A5 (`29`)** : `CYCLE.CONFIGURER`, `OPERATION.{ANNULER_REGLEMENT,ANNULER}`, `RECURRENCE.{ECARTER_ECHEANCE,RETABLIR_ECHEANCE,ANNULER}`, `POSTES.CREER`, `PLAFONDS.DEFINIR`, `PATRIMOINE.MODIFIER`, `PATRIMOINE.ACTIFS.{MODIFIER,REEVALUER,CEDER}`, `OBJECTIFS.{CREER,MODIFIER,SUPPRIMER}`, `PROJETS.{CREER,ADOPTER_NOYAU,BRANCHE_VIE.CREER}`, `TACHES.CREER`, `PROJET.{ENVELOPPE.ALLOUER,REGLES_COUT.MODIFIER,DEPASSEMENT.DEMANDER,DEPASSEMENT.DECIDER,REPRENDRE}`, `TACHE.{PART.DEFINIR,PART.LIBERER,RETOUR.CONFIGURER,BUDGET.DEMANDER,BUDGET.DECIDER}`.
- **A6 (`6`)** : `ENTREE.CREER`, `OPERATION.MODIFIER`, `OPERATION.REGLER`, `RECURRENCE.MODIFIER`, `RECURRENCE.REGLER_ECHEANCE`, `MOUVEMENTS.IMPORT.EXECUTER`.
- **A7 (`7`)** : `COMPOSITION.PREPARER`, `DEMARRAGE.EXECUTER`, `CLOTURE.FINALISER`, `CLOTURE.DIRECTE.EXECUTER`, `VISION.MODIFIER`, `PATRIMOINE.ACTIFS.CREER`, `PROJET.ABANDONNER`.
- **A8 (`5`)** : `CYCLE.OUVRIR`, `CLOTURE.DECIDER`, `PROJET.DEPASSEMENTS.FACTURER` · `INTERFACE.CONFIGURER`, `INTERFACE.REINITIALISER`.

## Annexe C — Matrice des 7 dimensions de conséquence pour « Dépenser 10 € »

| Dimension | Cas finis | Objets SQL touchés / relus | Conséquence comptable & garde |
| --- | --- | --- | --- |
| 1 · Cadence | `once` vs `weekly\|monthly\|yearly` | `MQ_operations` vs `MB_recurrences` + `M_budget_caps` (`initRecurringCaps`) + bump `MB_budgets.revision` | 1 ligne isolée vs occurrences virtuelles `M_EXT_1_flows` |
| 2 · Statut | `planned` vs `realized` | `status`, `realizedDate`, `realizedAmountCents` | `resteAPayer`/`engage` + point clôture vs `chargesRealisees`/`resultatPeriode` (`realizedDate <= today()`) |
| 3 · Destination | Vie vs Projet `cycle` vs Projet `patrimoine` | Vie (`taskId` interdit) · Projet (`taskId` obligatoire, `MP_tasks`, `FUNC_MP_imputations`) | Vie (`realizedDate`) · Projet `cycle` (`accountingDate`, verrouille `fundingSourceLocked`) · Projet `patrimoine` (`patrimoineDisponible`, 0 impact cycle/plafonds) |
| 4 · Plafond | Sans / Sous / Dépassé | `M_EXT_2_caps` (`M_budget_caps` ou `M_snapshot_items`) | Jamais bloquant ; `capAlerts[]` (`4f`), toujours `[]` sur projet `patrimoine` |
| 5 · Enveloppe & tâche | Hors régime / Couvert / Insuffisant / `fund:true` | Multi-passes `SAVEPOINT` sur `PROC_FN_{reglements,ventilations}`, `M_envelope_overruns`, `MP_tasks.budgetGaugeCents` | `422 task-share`/`OVERRUN` si `fund=false` ; allocation/overrun atomique si `fund=true` ; reste temps `FN_envelope_rules` inchangé |
| 6 · État du cycle | `running` / `to_close` / `closed` | `M_cycle_links`, `M_cycles`, `M_closures` | `to_close` bloque cycle suivant (`CYCLE_AWAITING_CLOSURE`) et prévisions (`CYCLE_IN_CLOSING`), autorise `realized` ; clos → `PERIOD_CLOSED` (sur `accountingDate` pour projets) |
| 7 · Cache & SSE | Ponctuelle / Récurrente / Projet | `M_versions` O(1), `planRelecture` 2-RTT, SSE `change` | Seuls les lots dépendants sont relus ; onglet émetteur ignore son `x-client-id` |

## Annexe D — Matrice d'invalidation `Table SQL → M_versions → planRelecture`

| Table(s) écrite(s) (`S1`) | Compteur `M_versions` | Lots SQL relus avant `COMMIT` (2-RTT) | Lots épargnés en RAM (`0` SQL) |
| --- | --- | --- | --- |
| `MQ_operations` *(vie ponctuelle)* | `(user_id, 'MQ_operations')` | `operations`, `postings`, `echeances`, `sommesPeriodes`, `postes*`, `vie*`, `cloturePoints`, `bilans*` | `periodes`, `monthly`, `projects`, `tasks`, `running`, `cycles`, `overruns`, `fnEnveloppes` |
| `MB_recurrences` *(+ `M_budget_caps`)* | `(user_id, 'MB_recurrences')` + `M_budget_caps` | `monthly`, `echeances`, `sommesPeriodes`, `perspectives`, `postes*`, `vie*` | `periodes`, `projects`, `tasks`, `running`, `overruns` |
| `M_budget_caps` *(seule)* | `(user_id, 'M_budget_caps')` | `postes`, `postesTotaux`, `vie*` *(cycles ouverts uniquement)* | `operations`, `echeances`, `sommesPeriodes`, `projects`, `tasks`, `running`, `periodes` |
| `FN_envelope_rules` | `(user_id, 'FN_envelope_rules')` | `fnVentilations`, `projects` | `operations`, `postes`, `sommesPeriodes`, `periodes`, `running`, `cloture*` |
| `M_envelopes` / `M_envelope_*` | `(user_id, 'M_envelope*')` | `fn*`, `projects`, `overruns`, `cloturePoints`, `vieFinancement` | `monthly`, `running`, `periodes` |
| `M_closures` + `PT_capitalizations` + `M_snapshots` | `(user_id, 'M_closures' / 'PT_capitalizations' / 'M_snapshots' / 'M_cycles')` | `periodes`, `cycles`, `running`, `cloture*`, `bilans*`, `postes`, `vie*`, `perspectives` | `projects`, `tasks`, `monthly` *(si inchangés)* |
| `PT_patrimoines` / `PT_life_goals` / `PT_assets` / `PT_asset_valuations` | `(user_id, 'PT_*')` | `running`, `perspectives`, `vieResultats`, `progressionExcedent`, `assets`, `wealthDetail` | `operations`, `postes`, `fn*`, `cloturePoints`, `periodes` |
| `REG_parameters` / `M_formulas` / `M_interfaces` | `('*', table)` | Recompilation `@formule` + invalidation cache Étage 1 global + SSE `userId: null` | `M_interfaces` lue hors cache LRU (`< 1 ms`) |
