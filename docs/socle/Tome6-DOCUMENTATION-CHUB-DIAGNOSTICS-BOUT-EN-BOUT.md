# Bible `CHUB` — Tome 6 : Diagnostics Bout-en-Bout (`S6 → S1`) & Cartographie des Garde-fous

> **Statut** : Référence d'exploitation et de diagnostic (Série B · Tome 6/9) — Complément de [Tome0-DOCUMENTATION-CHUB.md](./Tome0-DOCUMENTATION-CHUB.md) (Socle `00`, §2.6–2.7 et §X.4 par domaine).
> **Strates couvertes** : boucle complète **`S6` Symptôme écran → `S5` Tampon → `S4` CHUB → `S3` N3/N2/N1/N0 → `S2` N-1 → `S1` SQL**.
> **Principe de lecture** : ce tome fournit une méthodologie opérationnelle rédigée par étages et par grandes familles d'incidents pour remonter d'un symptôme vu à l'écran jusqu'à sa cause exacte, puis explique le rôle des **20 garde-fous automatisés**. Toutes les tables synthétiques de consultation rapide figurent en **Annexes**.

---

## 1. Méthode d'isolation maître en 6 étages (en moins de 60 secondes)

Lorsqu'un comportement anormal apparaît à l'écran, la pire erreur consiste à chercher au hasard dans le SQL ou dans le code Angular. Parce que l'architecture de RJS Forecast est strictement stratifiée, il suffit d'appliquer **une élimination descendante en 6 tests binaires** pour localiser la strate responsable sans jamais tâtonner.

```mermaid
flowchart TD
  SYM["Symptôme observé à l'écran (S6)"] --> Q1{"1. Le texte / rendu / lien est-il faux\nmalgré un JSON HTTP 200 correct ?"}
  Q1 -->|Oui| S6["STRATE 6 · Présentation / RJSF TM\nContrôler x-interface, fork textes, clé manquante, ?reperes=textes"]
  Q1 -->|Non| Q2{"2. La requête HTTP part-elle avec les bons\nparamètres, requestKey, expectedRevision ?"}
  Q2 -->|Non| S5["STRATE 5 · Coquille / Zone Tampon\nContrôler URL/bpmQueryState, ChubClient vs BpmApi,\ndataChangesInterceptor, révision retenue (4a)"]
  Q2 -->|Oui| Q3{"3. Code HTTP 400 / 401 / 403 / 404 / 415 ?"}
  Q3 -->|Oui| S4["STRATE 4 · CHUB / Sécurité HTTP / RBAC\nContrôler Host/Origin/Content-Type, session, droit famille,\nnom demande CHUB, projection 4a–4f"]
  Q3 -->|Non| Q4{"4. Code HTTP 409 / 422 (refus métier) ?"}
  Q4 -->|Oui| S3["STRATE 3 · Règle métier N3 / N2 / N1\nLire error.code + error.details :\nverrou cycle, STALE_VERSION, FROZEN_FIELD, OVERRUN, task-share"]
  Q4 -->|Non| Q5{"5. Données périmées entre onglets ou 500/503 ?"}
  Q5 -->|Oui| S2["STRATE 2 · Moteur N-1 / Cache RAM / SSE\nContrôler /api/chub/flux (CHUB.TEMPS_REEL.ABONNER), buildId, x-client-id,\nM_partitions.revision, LOTS_ABSENTS, connexion PG"]
  Q5 -->|Non| S1["STRATE 1 · Cœur SQL M_\nContrôler M_versions, M_empreintes, M_snapshots (Live-or-Frozen),\nM_interfaces, M_VIEW_garanties & M_VIEW_orphelins"]
```

### 1.1 Les quatre contrôles réflexes non destructifs
Avant toute hypothèse, quatre vérifications rapides en lecture seule posent un diagnostic factuel immédiat :
1. **Santé HTTP et résolution d'interface (`S4/S1`)** : interroger `GET /healthz` et `GET /api/chub/interface` (confirme `activeId`, `origin`, et l'état des verrous `chub.*`).
2. **Séparation Front vs Back (`S6` vs `S3`)** : rejouer la lecture concernée (avec son `x-request-id`) et inspecter le JSON brut. Si le chiffre ou l'objet est exact dans la réponse serveur, le défaut est purement dans `S6` ou `S5`.
3. **Intégrité relationnelle et fraîcheur du cache SQL (`S1`)** : interroger `M_VIEW_garanties` et `M_VIEW_orphelins` (qui doivent toujours retourner 0 ligne), puis comparer les compteurs de `M_versions` (`user_id IN ('*', '<usr_id>')`) avec les empreintes de `M_empreintes`.
4. **Distinction direct vs figé (`M7`)** : sur tout écart portant sur une période passée, vérifier l'existence d'un instantané dans `M_snapshots` et la présence éventuelle d'entrées dans `comparison[]`.

---

## 2. Diagnostic par grande famille de symptômes observés à l'écran

### 2.1 Coquille `/forecast`, bascule d'interface et textes `RJSF TM` (`S6` / `S5` / `N0`)

#### 2.1.1 Mauvaise interface chargée ou redirection inattendue
- **Symptôme** : ouvrir `/forecast` charge une autre interface (`id = 3..7`) au lieu de *Mon projet de vie* (`id = 2`, `role: 'standard'`, repli garanti par le moteur si aucune ligne `M_interfaces.actif` n'est activée ; l'ancienne interface `BPM-Astra` `id = 1` a été supprimée).
  - **Analyse** : une autre ligne de la table statique `M_interfaces` (`id ∈ {3..7}`) porte `actif = true` ou `chub.interfaceActive` pointe vers un autre identifiant.
  - **Résolution** : contrôler `M_interfaces` et activer `id = 2` via Administration › Paramètres ou en SQL direct (`CALL "M_PROC_activer_interface"(2)` — effet immédiat, zéro redémarrage ; `CALL "M_PROC_activer_interface"(NULL)` ramène également au repli standard `id = 2`).
- **Symptôme** : accéder directement à une interface inactive (ex. `/famille`, `/financement`) ou à `/socle/budget` renvoie immédiatement sur `/forecast`.
  - **Analyse** : c'est le comportement nominal des gardes `chubInterfaceGuard` et `chubMiddlewareGuard` lorsque `chub.verrouillerInterfacesInactives = true` ou `chub.exposerVuesMiddleware = false`.

#### 2.1.2 Clés de texte brutes ou régression d'enveloppe `ChubClient`
- **Clé brute (`libelle.mpv.*`) affichée sur un nouvel écran** : une clé introduite dans le code manque dans `textes-du-site.site.json` ou le fork de l'interface active ne la reçoit pas. Relancer `npm run textes:site`, activer `?reperes=textes` (mode admin) et vérifier `npm run controle:textes` (verrouillé à `0 / 0` en CI).
- **Contrôle des uniformisations `U1`/`U2` (`[En place]`)** : si une nouvelle demande ajoutée au catalogue provoque une boucle de rechargement (`U1`) ou masque une clé affichable en `4f` (`U2`, ex. `interfaces[i].code`), vérifier sa déclaration `effet` (`lecture` / `apercu`) et sa règle `projection.conserverClasse1` dans `api/src/produit/chub-catalogue.mjs` ([Tome 3](./Tome3-DOCUMENTATION-CHUB-CANAL-ET-SERVICES-SOCLE.md)).

### 2.2 Saisies quotidiennes, pointages et pièges des récurrences (`S5` / `N2` / `M3`)

#### 2.2.1 Refus sur pointage anticipé et montants réels inchangés
- **Pointage anticipé rejeté en `422 FUTURE_REALIZATION`** : lorsqu'une opération a une date prévue `date > today()` et que l'émetteur omet `realizedDate`, le back-office reprend `o.date` par défaut, violant le contrat `C03`. Le Tampon doit toujours injecter `realizedDate = today()` lors d'un pointage anticipé.
- **Modification du montant d'une dépense déjà payée sans effet sur « Dépensé »** : `OPERATION.MODIFIER` avec le seul champ `amount` ne modifie que le montant prévu (`amountCents`), jamais le montant réglé (`realizedAmountCents`). Il faut envoyer `realizedAmount`, ou annuler le règlement puis re-régler.

#### 2.2.2 Les quatre pièges classiques sur les récurrences
1. **`RECURRENCE.MODIFIER` rejeté en `422 FORBIDDEN_BY_RULE` sans changement de cadence ni de 1re date** : le back-office vérifie la **présence de clé** (`'cadence' in input || 'firstDate' in input`) dès qu'au moins une opération liée existe (y compris une échéance écartée). L'émetteur doit retirer ces deux clés du payload dès que la récurrence a un historique.
2. **`RECURRENCE.RETABLIR_ECHEANCE` rejeté systématiquement en `409 STALE_VERSION`** : piège `U4` — la révision attendue est celle de **l'opération écartée (`skipped[i].revision`)** et non celle de la récurrence.
3. **Règlement direct d'une échéance écartée rejeté en `422 FORBIDDEN_BY_RULE`** : la machine à états OM interdit la transition `cancelled → realized`. Il faut rétablir l'occurrence (`cancelled → planned`) puis la régler.
4. **Conflit `409 STALE_VERSION` en réglant un plafond juste après la création d'une récurrence** : `initRecurringCaps` a auto-initialisé un plafond et incrémenté `MB_budgets.revision` du budget de vie. Il faut relire `lifeBudget.revision` avant `PLAFONDS.DEFINIR`.

#### 2.2.3 Lignes visibles dans le Registre mais absentes des totaux
Lorsqu'une dépense de projet est réglée dans une période mais imputée à une autre via `accountingDate`, elle apparaît dans `paymentTrace[]` ou `announcementTrace[]` pour la transparence mais est volontairement exclue de `totauxDuRegistre` afin d'interdire tout double comptage. L'onglet `timing` de `MOUVEMENTS.LIGNE.DETAIL` confirme immédiatement la période d'imputation.

### 2.3 Chiffres à `—`, écarts de formules et bilans Live-or-Frozen (`N3` / `M4` / `M7`)

#### 2.3.1 Affichage `—` (`null ≠ 0`) et particularité de `CHIFFRE.LIRE`
- Un tiret `—` n'est pas un bug : c'est l'application stricte de `null ≠ 0` lorsque une variable source est absente (`patrimoine.objectif = null`, `annualReturnPct = null`, ou dénominateur nul dans `pourcentage`). Le motif exact figure toujours dans `unavailableReason` (`4f`).
- **Exception technique connue à connaître sur `GET /api/mon-projet-de-vie/figures/:key`** : sur une partition froide, les quatre métriques de projets (`bpm.enveloppes`, `bpm.partsAccordees`, `bpm.aRepartir`, `bpm.regleEnveloppes`) renvoient `status: 'unavailable'` car les lots `projects` et `overruns` ne sont pas pré-chargés pour `/api/mon-projet-de-vie/figures` dans `lectures.mjs` (`guarded()` absorbe `LOTS_ABSENTS`). Ces mêmes chiffres sont exacts dans `TABLEAU_BORD.LIRE` et `PROJETS.VUE_ENSEMBLE.LIRE`.

#### 2.3.2 Décalage de période par défaut et écarts sur cycles clos
- **Les écrans s'ouvrent sur le mois précédent** : en phase `to_close` (mois précédent terminé non clos), la période implicite de lecture bascule sur `firstOpen`. Pour consulter le mois courant, il faut soit passer `period` explicitement, soit clôturer le mois terminé.
- **Un bilan clos diverge de la somme actuelle ou affiche `comparison[]`** : comportement Live-or-Frozen nominal (Contrat C01) — les chiffres figés dans `M_snapshots` font foi, et `comparison[]` documente l'écart provoqué par une formule modifiée après la clôture.

### 2.4 Projets, tâches, parts, dépassements et retours (`N2` / `N1` / `M8`)
- **Le reste budgétaire d'une tâche ne baisse pas après un achat réglé** : par conception, le reste budgétaire (`FN_envelope_rules`) dépend **uniquement du temps** (`plannedHours` / `spentHours`), tandis que les achats font évoluer la jauge de trésorerie `MP_tasks.budgetGaugeCents` (non bornée).
- **Changement `cycle ↔ patrimoine` refusé (`422`)** : `fundingSourceLocked` devient irrévocable dès le premier règlement en régime d'enveloppe.
- **Approbation d'une demande de tâche rejetée en `409 STALE_VERSION`** : piège `U5` — `decision = 'approve'` contrôle à la fois `M_envelope_requests.revision` et `expectedBudgetRevision` sur `MB_budgets`.
- **Demande de dépassement rejetée en `409 UNIQUENESS_VIOLATION`** : un dépassement `pending` existe déjà sur cette enveloppe (limite stricte : 1 seul `pending` à la fois).
- **Facturation de dépassements refusée en `422`** : `billingDate` (fin de cycle) est encore future ; la date d'éligibilité est fournie dans `error.details.nextBillingDate`.
- **Déplacement d'une tâche bloqué en `422`** : le garde `M_EXT_G_DeplacementTacheFinancee` protège toute tâche portant une part, une demande ouverte ou des dépenses réglées.
- **Configuration d'un retour générant immédiatement un revenu** : si la tâche est déjà `done`, le déclenchement est immédiat dans la même transaction (`donnees.effects`).

### 2.5 Clôture, verrou, patrimoine et concurrence (`M7` / `M10b` / `S2`)
- **Blocage de toute saisie sur le mois courant (`409 CYCLE_AWAITING_CLOSURE` / `CYCLE_IN_CLOSING`)** : le verrou `bpm.verrouCycleSuivant` protège la cohérence du cycle terminé en attente de clôture ; seules les saisies `realized` dans le cycle terminé restent permises jusqu'à finalisation.
- **Échec de `FINALISER` en `409 CLOSING_PREVIEW_STALE`** : une écriture concurrente a modifié le résultat depuis le chargement de l'écran ; relire le parcours (ou `details.preview`) et reconfirmer avec une nouvelle `requestKey`.
- **Modification du stock initial refusée (`409 FROZEN_FIELD`)** : garde `M_EXT_G_PointDepartFige` ; seule l'administration peut enregistrer une correction auditée (`PT_corrections`).
- **Objectif `retraite` ou `securite` marqué « révisé »** : la passe LIFO `recheckReservations()` du simulateur `M10b` indique qu'un objectif consommateur postérieur entame la réserve verrouillée.

---

## 3. Protocole d'isolation d'une divergence de cache (`RAM` vs `SQL` vs `Figé`)

Lorsqu'une valeur affichée semble ne pas refléter une écriture récente, il faut toujours inspecter les **trois étages de mémoire du plus permanent au plus volatile** :
1. **Étage 3 — Instantané figé (`M7` `M_snapshots`)** : vérifier si `recorded: true`. Sur un cycle clos, l'instantané prime volontairement sur tout recalcul vivant (un changement de plafond aujourd'hui ne réécrit jamais un cycle passé).
2. **Étage 2 — Cache SQL persisté (`M2` `<SEC>_res_*` + `M_versions` + `M_empreintes`)** : vérifier que les triggers `M_TRIG_ver_*` sont bien attachés à la table écrite (une modification manuelle SQL qui contourne les triggers ne bump pas `M_versions`) et que le lot est bien déclaré pour la route dans `lectures.mjs`.
3. **Étage 1 — Cache RAM serveur et signaux Angular (`S2` / `S5`)** : comparer `M_partitions.revision` en base avec `context.revision` retourné par l'API. Si un second onglet ne se met pas à jour, contrôler la connexion SSE `/api/chub/flux` (`CHUB.TEMPS_REEL.ABONNER`, plafond 10 flux/utilisateur ou 1 000 global → `503 TOO_MANY_STREAMS`, attente de `visibilitychange` sur onglet caché, ou événement `resync` après coupure `LISTEN`).

---

## 4. Rôle architectural des 20 garde-fous automatisés du socle

La stabilité à haute vitesse du socle ne repose pas sur la discipline humaine mais sur **20 garde-fous automatisés** répartis en quatre lignes de défense (complétés en V2.0 Bi-Jambe par `controle:gel-jambe1` et `controle:moteur2iam` ; inventaire détaillé en **Annexe C**) :
- **Ligne 1 — Cloisonnement des strates (`7` garde-fous)** : empêche toute fuite produit dans le moteur (`controle:moteur`), garantit la bijection 100 % `CHUB ↔ BPM` et la neutralité de `/forecast` (`controle:chub`), verrouille la Frontière #1 par analyse AST TypeScript (`frontiere-presentation`), applique `P1`–`P6` (`principles`, `application-isolation`), prouve l'extractibilité boîte noire hors dépôt (`moteur-autonome`, `moteur-extraction`), empêche le code mort et les gros fichiers dans « Mon projet de vie » (`controle:mpv`) et sépare strictement les PR socle vs applications autonomes (`mode-pr`).
- **Ligne 2 — Vérité unique SQL et OM (`5` garde-fous)** : interdit tout calcul métier dupliqué en JS (`controle:calculs-js`) ou à l'écran (`controle:calculs`), impose le cadre unique de procédures sans DDL dans l'API (`controle:procedures`), interdit les accès hors OM et les comparaisons d'état en dur (`controle:acces`, `controle:etats`), et certifie octet pour octet le schéma PostgreSQL (`base:champs`, `garanties`).
- **Ligne 3 — Gouvernance par Réglages (`4` garde-fous)** : ramène à zéro les textes en dur, phrases coupées, verbes écartés, formats, couleurs, listes, noms et seuils codés dans les écrans (`controle:textes`, `vocabulaire`, `controle:{formats,couleurs,listes,noms,seuils}`, `controle:pilotage`, `controle:carte`, `styles:audit`).
- **Ligne 4 — Contrats additifs et livraison (`4` garde-fous)** : garantit la non-régression additive des 564 routes API et des 184 exports site (`contrat`), le typage strict du JavaScript du serveur (`api:check`, `seeds:check`), l'accord entre les chiffres de la Bible et le code (`bible:chiffres`), et la propreté documentaire & sécurité (`livrer:certifier` : 0 lien Markdown cassé, 0 secret, clean-room CI).

---

# Annexes

## Annexe A — Matrice synthétique des principaux symptômes écran → résolution

| Symptôme écran (`S6`) | Strate | Cause exacte | Contrôle / Résolution |
| --- | :-: | --- | --- |
| `/forecast` ouvre une autre interface (`id = 3..7`) au lieu de MPV (`id = 2`) | `S1`/`N0` | Une autre ligne de `M_interfaces` porte `actif = true` ou `chub.interfaceActive ≠ 2` | `CALL "M_PROC_activer_interface"(2);` (ou `NULL` → repli standard `id = 2`) |
| Redirection vers `/forecast` sur une interface inactive (ex. `/famille`) ou `/socle/budget` | `S5` | `verrouillerInterfacesInactives = true` / `exposerVuesMiddleware = false` | Comportement nominal des gardes CHUB |
| Pointage futur en `422 FUTURE_REALIZATION` | `S5`/`N2` | `realizedDate` omis alors que `o.date > today()` | Envoyer `realizedDate = today()` |
| Montant payé inchangé après `OPERATION.MODIFIER` | `S5`/`N2` | `amount` modifie `amountCents` (prévu), jamais `realizedAmountCents` | Passer `realizedAmount` ou annuler règlement puis re-régler |
| `RECURRENCE.MODIFIER` en `422` sans modif cadence/date | `S5`/`N2` | Présence de clé `cadence`/`firstDate` avec historique lié | Omettre ces 2 clés dès qu'une opération liée existe |
| `RETABLIR_ECHEANCE` en `409 STALE_VERSION` | `S5`/`S4` | `recurrence.revision` passée au lieu de `skipped[i].revision` (`U4`) | Lire `skipped[i].revision` depuis `LIGNE.DETAIL` |
| `PLAFONDS.DEFINIR` en `409` après création récurrence | `N2` | `initRecurringCaps` a incrémenté `MB_budgets.revision` | Relire `lifeBudget.revision` avant d'enregistrer les plafonds |
| Chiffre à `—` (`unavailable`) | `M4` | Règle `null ≠ 0` (ou `CHIFFRE.LIRE` sur les quatre métriques projets) | Lire `unavailableReason` (`4f`) |
| Mois précédent affiché par défaut | `N3`/`M7` | Phase `to_close` : `firstOpen` prime sur `current` | Passer `period` ou clôturer le mois terminé |
| Reste budgétaire tâche inchangé après achat | `N2` | Valorisation temps seul (`FN_envelope_rules`) ≠ jauge trésorerie | Distinguer jauge temps et `budgetGaugeCents` |
| `TACHE.BUDGET.DECIDER (approve)` en `409` | `S5`/`N2` | `expectedBudgetRevision` manquant/obsolète (`U5`) | Envoyer révision demande + révision budget projet |
| Déplacement tâche en `422` | `M_EXT_G_` | `M_EXT_G_DeplacementTacheFinancee` actif | Retirer part / clore demande avant déplacement |
| Saisie bloquée `409 CYCLE_AWAITING_CLOSURE` | `N3`/`M7` | Verrou `bpm.verrouCycleSuivant = true` | Clôturer `details.periodKey` |
| Point de départ refusé `409 FROZEN_FIELD` | `M_EXT_G_` | `M_EXT_G_PointDepartFige` | Correction admin tracée (`PT_corrections`) |
| 2e onglet non rafraîchi | `S2`/`S5` | SSE coupé (`503 TOO_MANY_STREAMS`) ou onglet caché | Contrôler `/api/chub/flux` (`CHUB.TEMPS_REEL.ABONNER`) et `visibilitychange` |

## Annexe B — Lecture rapide des 12 codes `DomainError` majeurs

| Code `DomainError` | HTTP | Strate | Conduite côté interface (`S6`) |
| --- | :-: | :-: | --- |
| `VALIDATION` | `400` | `S4`/`S3` | Afficher l'erreur sur `error.details.field`. |
| `AUTH_REQUIRED` / `CONTEXT_REQUIRED` | `401` | `S4`/`N0` | Rediriger vers connexion ou sélecteur de profil. |
| `FORBIDDEN` | `403` | `S4`/`N0` | Vérifier droit RBAC (`details.famille`, `niveau`) ou origine HTTP. |
| `STALE_VERSION` | `409` | `M3` | Relire l'entité `details.id` et reproposer la sauvegarde. |
| `PERIOD_CLOSED` | `409` | `M7`/`N3` | Dater dans un cycle ouvert (historique clos immuable). |
| `CYCLE_AWAITING_CLOSURE` / `CYCLE_IN_CLOSING` | `409` | `N3` | Clôturer `details.periodKey` (ou saisir en `realized` dedans). |
| `CLOSING_PREVIEW_STALE` | `409` | `N3` | Réafficher `details.preview` et soumettre avec nouvelle `requestKey`. |
| `FROZEN_FIELD` | `409` | `M_EXT_G_` | Orienter vers Administration › Champs figés (`PT_corrections`). |
| `FUTURE_REALIZATION` | `422` | `N2` | Ramener `realizedDate` / `accountingDate` à aujourd'hui au plus tard. |
| `OVERRUN_AUTHORIZATION_REQUIRED` | `422` | `N2`/`M8` | Proposer l'autorisation atomique (`fund: true` / `authorizeOverrun: true`). |
| `CLOSING_INCOMPLETE` / `CLOSING_INCOHERENT` | `422` | `N3` | Arbitrer les points restants ou corriger `details.blocking`. |
| `LOTS_ABSENTS` / `BASE_NON_INSTALLEE` | `500`/`503` | `S2`/`S1` | Déclarer le lot dans `lectures.mjs` ou exécuter `base:mettre-a-jour`. |

## Annexe C — Inventaire des 20 garde-fous automatisés du socle

| Ligne de défense | Contrôle / Commande | Garantie exacte |
| --- | --- | --- |
| Cloisonnement (`7`) | `controle:moteur -- --verifier` | Exclusivité `M_`/`m_`, DAG `M_EXT_`, 0 fuite produit, 0 piston mort |
| | `controle:chub -- --verifier` | Intégrité `M_interfaces` (6 interfaces `id = 2..7`), 563 demandes au catalogue (`304 routes modules` Jambe 1, 547 Bi-Jambe, `14 cibles HTTP`), neutralité `/forecast` et Porte #2 (0 fuite front) |
| | `frontiere-presentation.test.mjs` | AST : 0 import réseau / types invisibles en Présentation pure |
| | `principles` & `application-isolation` | Respect statique et runtime de `P1`–`P6` et des 3 étages |
| | `moteur-autonome` & `moteur-extraction` | Preuve boîte noire d'exécution autonome hors dépôt |
| | `controle:mpv -- --verifier` | « Mon projet de vie » : 0 fichier ou membre inutilisé, écrans de moins de 400 lignes |
| | `scripts/mode-pr.mjs` (CI) + `controle:gel-jambe1` & `controle:moteur2iam` | Séparation stricte PR `socle` vs `application autonome`, gel de la Jambe 1 et intégrité du moteur 2IAM (V2.0) |
| Vérité SQL/OM (`5`) | `controle:calculs-js` | 0 calcul métier JS sur 9 familles (`0 / 0` partout, aucun toléré), 0 contrôle type JS |
| | `controle:calculs` | 0 calcul écran, 0 champ sans nom, 0 chiffre sans format |
| | `controle:procedures` | Cadre `M_PROC_executer_traitement`, 0 DDL en `api/src`, plafonds vues/SELECT |
| | `controle:acces` & `controle:etats` | 0 accès hors OM ; 0 comparaison d'état en dur |
| | `base:champs` & `garanties.test.mjs` | `FORECAST-CHAMPS.csv` exact, 76 FK composites `DEFERRABLE`, 203 `CHECK`, vues garanties/orphelins vides |
| Zéro constante (`4`) | `controle:textes` & `vocabulaire` | `textesEnDur: 0`, `phrasesCoupees: 0`, verbes écartés |
| | `controle:{formats,couleurs,listes,noms,seuils}` | Plafonds à `0` sur toutes les constantes de présentation/seuils |
| | `controle:pilotage` & `controle:carte` | Couverture complète de la carte des réglages et du pilotage |
| | `styles:audit` & `styles:extract` | Zéro dérive CSS hors système de jetons |
| Contrats & Livraison (`4`) | `npm run contrat` | Non-régression additive des 564 routes API et 184 exports site |
| | `api:check` & `seeds:check` | Typage strict du JavaScript du serveur + validité des jeux d'essai |
| | `bible:chiffres -- --verifier` | Chiffres et inventaires de la Bible égaux à ceux du code ([page des chiffres](./CHIFFRES-DE-LA-BIBLE.md)) |
| | `livrer:certifier` | 0 lien Markdown cassé, 0 secret, 0 vulnérabilité high/critical, clean-room CI |
