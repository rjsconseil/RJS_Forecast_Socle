# Bible `CHUB` — Tome 6 : Diagnostics Bout-en-Bout (`S6 → S1`) & Cartographie des Garde-fous

> **Statut** : Référence d'exploitation et de diagnostic (Série B · Tome 6/9) — Complément de [DOCUMENTATION-CHUB.md](./DOCUMENTATION-CHUB.md) (Socle `00`, §2.6–2.7 et §X.4 par domaine).
> **Strates couvertes** : boucle complète **`S6` Symptôme écran → `S5` Tampon → `S4` CHUB → `S3` N3/N2/N1/N0 → `S2` N-1 → `S1` SQL**.
> **Objet** : partir **de ce qui se produit côté utilisateur à l'écran** pour remonter sans tâtonner jusqu'à la strate fautive, puis cartographier les **18 garde-fous automatisés** qui verrouillent l'intégrité du socle.

---

## 1. Arbre de diagnostic maître en 6 étages (méthode < 60 secondes)

```mermaid
flowchart TD
  SYM["Symptôme observé à l'écran (S6)"] --> Q1{"1. Le texte / écran / lien est-il mauvais\nmalgré une réponse HTTP 200 correcte ?"}
  Q1 -->|Oui| S6["STRATE 6 · Présentation / RJSF TM\nVérifier x-interface, fork textes, clé manquante, ?reperes=textes"]
  Q1 -->|Non| Q2{"2. L'appel HTTP part-il avec les bons\nparamètres, requestKey, expectedRevision ?"}
  Q2 -->|Non| S5["STRATE 5 · Coquille / Zone Tampon\nVérifier URL/bpmQueryState, ChubClient vs BpmApi,\ndataChangesInterceptor, révision conservée (4a)"]
  Q2 -->|Oui| Q3{"3. Statut HTTP 400 / 401 / 403 / 404 / 415 ?"}
  Q3 -->|Oui| S4["STRATE 4 · CHUB / Sécurité HTTP / RBAC\nVérifier Host/Origin/Content-Type, session, droit famille,\nnom demande CHUB, séparation 4a–4f"]
  Q3 -->|Non| Q4{"4. Statut HTTP 409 / 422 (erreur métier) ?"}
  Q4 -->|Oui| S3["STRATE 3 · Règle métier N3 / N2 / N1\nLire error.code + error.details :\nverrou cycle, STALE_VERSION, FROZEN_FIELD, OVERRUN, task-share"]
  Q4 -->|Non| Q5{"5. Données périmées entre onglets ou 500/503 ?"}
  Q5 -->|Oui| S2["STRATE 2 · Moteur N-1 / Cache RAM / SSE\nVérifier GET /api/changes, buildId, x-client-id,\nM_partitions.revision, LOTS_ABSENTS, PG joignable"]
  Q5 -->|Non| S1["STRATE 1 · Cœur SQL M_\nVérifier M_versions, M_empreintes, M_snapshots (Live-or-Frozen),\nM_interfaces, M_VIEW_garanties & M_VIEW_orphelins"]
```

### Les 4 commandes réflexes d'isolation (sans modifier la base)
1. **Vérifier l'interface active & le serveur (`S4/S1`)** : `curl -fsS http://127.0.0.1:3410/api/chub/interface` + `GET /healthz`.
2. **Comparer API vs Écran (`S6` vs `S3`)** : interroger la route cible (ou `POST /api/chub/demande`) avec `x-request-id` ; si le JSON est juste, le défaut est purement `S6`/`S5`.
3. **Vérifier l'intégrité SQL & le cache (`S1`)** :
   - `SELECT * FROM "M_VIEW_garanties";` et `SELECT * FROM "M_VIEW_orphelins";` (doivent être vides).
   - `SELECT table_name, version FROM "M_versions" WHERE user_id IN ('*', '<usr_id>') ORDER BY table_name;`
   - `SELECT procedure, empreinte, "calculeLe" FROM "M_empreintes" WHERE user_id = '<usr_id>' ORDER BY procedure;`
4. **Vérifier le figé vs le direct (`M7`)** : `SELECT "periodKey", kind, "createdAt" FROM "M_snapshots" WHERE user_id = '<usr_id>' ORDER BY "periodKey" DESC;`.

---

## 2. Matrices exhaustives de diagnostics par symptôme écran

### 2.1 Coquille `/forecast`, interface active, textes RJSF TM et navigation (`S6` / `S5` / `N0`)

| Symptôme vu à l'écran (`S6`) | Émetteur / Canal | Strate coupable | Cause exacte vérifiée | Contrôle / Résolution |
| --- | --- | :-: | --- | --- |
| `/forecast` ouvre BPM-Astra au lieu de Mon projet de vie | `declencheur-cadre` (`ForecastHostPage`) | `S1` / `N0` | `M_interfaces.actif` est à `false` partout (repli garanti `id = 1`) ou `chub.interfaceActive = 1` | `SELECT id, code, actif FROM "M_interfaces";` → `CALL "M_PROC_activer_interface"(2);` ou Administration › Paramètres |
| Redirection immédiate vers `/forecast` en ouvrant `/bpm-astra` ou `/socle/budget` | Navigation URL | `S5` (`chubInterfaceGuard` / `chubMiddlewareGuard`) | `chub.verrouillerInterfacesInactives = true` ou `chub.exposerVuesMiddleware = false` | Comportement nominal du débranchement ; ajuster dans Réglages › Paramètres |
| Un texte affiche la clé brute `libelle.mpv....` ou un ancien titre « BPM-Astra » | Rendu `TextePipe` | `S6` / `N0` | Clé absente de `textes-du-site.site.json` (ex. 3 clés MPV connues) ou composant MPV pointant sur une clé Astra (`profile-picker`) | Vérifier avec `?reperes=textes` (admin) et `npm run controle:textes` |
| Boucle de rechargement après bascule d'une lecture vers `ChubClient.lire()` | `declencheur-cadre` (`ChubClient`) | `S5` (`dataChangesInterceptor`) | Piège **U1** : `isApiWrite()` traite `POST /api/chub/demande` comme écriture et incrémente `DataChanges.version` | Appliquer l'uniformisation **U1** ([Tome 3](./DOCUMENTATION-CHUB-CANAL-ET-SERVICES-SOCLE.md)) avant migration des lectures vers `ChubClient` |
| `CHUB.INTERFACE.RESOUDRE` lu via `vueUtilisateur` ne contient pas `interfaces[i].code` | Bus `POST /api/chub/demande` | `S4` (`separerFluxReponse`) | Piège **U2** : la clé `code` est classée `4f`, donc déplacée dans `pilotage['4f']` | Lire `donnees.interfaces[i].code` (ou uniformiser **U2**) |

### 2.2 Saisies, aperçus temps réel, pointages et récurrences (`S6` / `S5` / `N2`)

| Symptôme vu à l'écran (`S6`) | Émetteur / Canal | Strate coupable | Cause exacte vérifiée | Contrôle / Résolution |
| --- | --- | :-: | --- | --- |
| Clic « Payé » sur une échéance future échoue en erreur rouge (`422 FUTURE_REALIZATION`) | `geste-rapide-1clic` / `formulaire-modal` | `S5` / `N2` | `realizedDate` omis sur une ligne dont `date > today()` : le serveur reprend `o.date` qui est futur | Toujours injecter `realizedDate = today()` lors d'un pointage anticipé |
| Modifier le montant d'une dépense déjà payée ne change pas « Dépensé » | `formulaire-modal` (`OPERATION.MODIFIER`) | `S5` / `N2` | Le champ `amount` modifie uniquement `amountCents` (prévu), jamais `realizedAmountCents` | Envoyer `realizedAmount`, ou appeler `ANNULER_REGLEMENT` puis `REGLER` |
| Impossible d'enregistrer une modification sur une récurrence (`422 FORBIDDEN_BY_RULE`) alors que cadence et 1re date n'ont pas changé | `formulaire-modal` / `edition-lot-inline` (`RECURRENCE.MODIFIER`) | `S5` / `N2` | Le serveur teste `'cadence' in input \|\| 'firstDate' in input` (présence de clé) dès qu'au moins 1 opération liée existe (même écartée) | Omettre `cadence` et `firstDate` du payload dès qu'il y a un historique |
| Impossible de rétablir une échéance écartée (`409 STALE_VERSION` systématique) | `formulaire-modal` (`RETABLIR_ECHEANCE`) | `S5` / `S4` | Piège **U4** : le client a transmis `recurrence.revision` au lieu de `skipped[i].revision` (révision de l'opération écartée) | Récupérer `skipped[i].revision` depuis `CHUB.MOUVEMENTS.LIGNE.DETAIL` |
| Impossible de régler une échéance écartée directement (`422 FORBIDDEN_BY_RULE`) | `geste-rapide-1clic` (`REGLER_ECHEANCE`) | `N2` / `M3` | Transition OM `cancelled → realized` strictement interdite | Appeler `RETABLIR_ECHEANCE` (`cancelled → planned`) puis `OPERATION.REGLER` |
| Enchaîner création de récurrence + réglage de plafond renvoie `409 STALE_VERSION` | `edition-lot-inline` | `N2` (`initRecurringCaps`) | La création de la 1re récurrence de charge auto-initialise un plafond et incrémente `MB_budgets.revision` | Relire `lifeBudget.revision` après `ENTREE.CREER` (récurrente) avant `PLAFONDS.DEFINIR` |
| Dépense visible dans Mouvements mais absente du total affiché en haut | `selecteur-contexte` (`REGISTRE.LIRE`) | `N3` / `N2` | Ligne classée en `paymentTrace[]` ou `announcementTrace[]` (payée ou prévue ici, imputée ailleurs par `accountingDate`) | Comportement anti double-comptage normal ; vérifier `timing` dans `LIGNE.DETAIL` |

### 2.3 Chiffres à `—`, écarts de formules, bilans & Live-or-Frozen (`N3` / `M4` / `M7`)

| Symptôme vu à l'écran (`S6`) | Émetteur / Canal | Strate coupable | Cause exacte vérifiée | Contrôle / Résolution |
| --- | --- | :-: | --- | --- |
| Un chiffre s'affiche `—` au lieu de `0 €` ou `0 %` | `declencheur-cadre` | `M4` (nominal) | Contrat **`null ≠ 0`** : variable source inconnue (`patrimoine.objectif = null`, division par `revenus = 0`, `annualReturnPct = null`) | Lire `unavailableReason` (`4f`) ; renseigner la donnée source manquante |
| `CHIFFRE.LIRE` renvoie `unavailable` sur `bpm.enveloppes` / `partsAccordees` / `aRepartir` / `regleEnveloppes` | `BO-BPM` (`GET /api/bpm/figures/:key`) | `N3` (`lectures.mjs`) | Les lots `projects` et `overruns` ne sont pas déclarés pour `/api/bpm/figures` : `guarded()` avale `LOTS_ABSENTS` | Lire via `TABLEAU_BORD.LIRE` / `PROJETS.VUE_ENSEMBLE.LIRE`, ou compléter `lectures.mjs` |
| Les écrans ouverts sans filtre affichent le mois précédent au lieu du mois courant | `declencheur-cadre` | `N3` / `M7` (nominal) | Le mois précédent n'est pas clôturé (`phase = 'to_close'`) : la période implicite devient `firstOpen` | Clôturer `firstOpen` ou choisir explicitement `period = current` dans le sélecteur |
| Un bilan clos affiche un chiffre différent de la somme recomputée ou affiche un badge d'écart | `declencheur-cadre` (`SYNTHESE` / `BILANS`) | `M7` (`M_snapshots`, C01) | Mode **Live-or-Frozen** : la valeur figée fait foi (`recorded: true`) ; une formule a changé depuis la clôture (`comparison[]`) | Consulter `comparison[]` ; comportement comptable intact |
| La liste des Bilans est vide alors que des cycles sont clos | `declencheur-cadre` (`BILANS.LISTER`) | `S1` / `M7` | Désynchronisation `M_closures` / `M_snapshots` / `M_cycles` ou `M_versions` après migration | Vérifier `M_closures` + `M_snapshots` + `SELECT * FROM "M_VIEW_garanties";` |

### 2.4 Plafonds, projets, parts de tâches, dépassements & retours (`N2` / `N1` / `M8`)

| Symptôme vu à l'écran (`S6`) | Émetteur / Canal | Strate coupable | Cause exacte vérifiée | Contrôle / Résolution |
| --- | --- | :-: | --- | --- |
| Le reste budgétaire d'une tâche ne diminue pas après un achat réglé | `ecran` Fiche projet / Tâche | `N2` (`FN_envelope_rules`) | Par contrat, le reste budgétaire dépend **uniquement du temps (`plannedHours`/`spentHours`)** ; les achats font baisser `budgetGaugeCents` (trésorerie) | Distinguer la jauge temps et la jauge achats (`cashRemainingCents`) |
| Impossible de basculer un projet de `cycle` vers `patrimoine` (`422 FORBIDDEN_BY_RULE`) | `jauge-interactive` (`ENVELOPPE.ALLOUER`) | `N2` / `M8` | `fundingSourceLocked = true` dès la 1re dépense réglée en régime d'enveloppe | Verrou comptable irrévocable ; créer un projet distinct sur l'autre source |
| Approbation d'une demande de tâche renvoie `409 STALE_VERSION` malgré une demande à jour | `formulaire-modal` (`TACHE.BUDGET.DECIDER`) | `S5` / `N2` | Piège **U5** : `decision = 'approve'` vérifie aussi `expectedBudgetRevision` sur `MB_budgets` | Fournir les 2 révisions (demande + budget projet) |
| Impossible d'autoriser un dépassement (`409 UNIQUENESS_VIOLATION`) | `formulaire-modal` / `jauge-interactive` | `M8` | Un dépassement `'pending'` existe déjà sur cette enveloppe (max 1 `pending` par projet) | Arbitrer d'abord le dépassement en attente via `DEPASSEMENT.DECIDER` |
| Un dépassement approuvé refuse de se facturer (`422 FORBIDDEN_BY_RULE`) | `geste-rapide-1clic` (`DEPASSEMENTS.FACTURER`) | `M8` / `N2` | `billingDate > today()` (fin du cycle non atteinte) | Afficher `error.details.nextBillingDate` |
| Impossible de déplacer une tâche vers un autre projet (`422`) | `geste-rapide-1clic` (`N1 core`) | `M_EXT_G_DeplacementTacheFinancee` | La tâche porte une part, une demande ouverte ou des dépenses financées | Retirer la part (`amount: null`) / clore la demande avant déplacement (impossible si achats réglés) |
| Configurer un retour crée immédiatement un revenu dans le budget de vie | `edition-lot-inline` (`TACHE.RETOUR.CONFIGURER`) | `M_EXT_H_RetourTacheTerminee` | La tâche était déjà `status = 'done'` : déclenchement immédiat dans la même transaction (`effects[]`) | Comportement nominal ; vérifier `donnees.effects` |

### 2.5 Clôture, verrou, patrimoine, concurrence & temps réel (`M7` / `M10b` / `S2`)

| Symptôme vu à l'écran (`S6`) | Émetteur / Canal | Strate coupable | Cause exacte vérifiée | Contrôle / Résolution |
| --- | --- | :-: | --- | --- |
| Toute saisie dans le mois courant échoue en `409 CYCLE_AWAITING_CLOSURE` (ou `CYCLE_IN_CLOSING`) | Tous formulaires saisie | `N3` / `M7` | Mois précédent terminé non clos (`bpm.verrouCycleSuivant = true`) ; seule une opération `realized` dans le cycle terminé est autorisée | Finaliser la clôture de `details.periodKey` (ou désactiver temporairement le verrou en Réglages) |
| « Clôturer et lancer le suivant » échoue en `409 CLOSING_PREVIEW_STALE` | `arbitrage-cloture` (`CLOTURE.FINALISER`) | `S5` / `N3` | Mutation concurrente ayant modifié le résultat depuis le chargement du parcours | Relire `PARCOURS.LIRE` (ou `details.preview`), réafficher le résultat et soumettre avec nouvelle `requestKey` |
| Modification du patrimoine de départ refusée (`409 FROZEN_FIELD`) | `edition-lot-inline` (`PATRIMOINE.MODIFIER`) | `M_EXT_G_PointDepartFige` | `openingStock` / `openingDate` figés dès la 1re saisie | Passer par l'administration Réglages › Calculs › Champs figés (`PT_corrections`) |
| Un objectif `retraite` ou `securite` apparaît marqué « révisé » dans la projection | `apercu-temps-reel` (`PROJECTION.CALCULER`) | `M10b` (`recheckReservations`) | Un objectif consommateur ultérieur fait passer le capital sous la réserve : révision LIFO nominale | Simuler un effort `extra` ou ajuster la date/montant de l'objectif consommateur |
| Un second onglet ne se rafraîchit pas après une modification | `SSE` (`GET /api/changes`) | `S2` / `S5` | Flux SSE coupé (plafond 10/user ou 1000 global `503 TOO_MANY_STREAMS`) ou onglet caché en attente de `visibilitychange` | Vérifier l'onglet Réseau (`/api/changes`), événement `resync`, ou `buildId` |

---

## 3. Cartographie des 18 garde-fous automatisés du socle

Ces contrôles forment la **ceinture de sécurité mécanique** empêchant toute régression silencieuse ou dérive « usine à gaz » :

| Famille | Commande / Test | Ce qu'il garantit fonctionnellement & techniquement |
| --- | --- | --- |
| **1. Cloisonnement & Architecture (`6`)** | `controle:moteur -- --verifier` | Exclusivité `M_`/`m_`, grammaire `M_EXT_`, DAG `j < k`, 0 import moteur → produit, **0 piston mort**. |
| | `controle:chub -- --verifier` | Intégrité `M_interfaces` (`id >= 1`, 1 standard), **bijection 100 % 82 routes BPM**, neutralité totale `/forecast` et `chub/`. |
| | `frontiere-presentation.test.mjs` | AST TypeScript : 0 import réseau/`BpmApi`/`DataChanges`/types invisibles dans les `@Component` de Présentation pure. |
| | `principles.test.mjs` & `application-isolation.test.mjs` | Respect statique & runtime de `P1`–`P6` et isolement des 3 étages / applications autonomes. |
| | `moteur-autonome` & `moteur-extraction` | Preuve boîte noire d'exécution autonome du moteur pur hors dépôt. |
| | `scripts/mode-pr.mjs` (CI) | Interdit de mélanger modifications `socle` et `application autonome` dans une même PR. |
| **2. Vérité unique SQL & OM (`5`)** | `controle:calculs-js` | **0 calcul métier sur données en JS** (6 familles à `0`, `1` toléré `cycle`), 0 contrôle de type JS redondant. |
| | `controle:calculs` | 0 calcul à l'écran, 0 champ sans nom, 0 champ serveur hors registre, 0 chiffre sans format. |
| | `controle:procedures` | Cadre unique `M_PROC_executer_traitement`, lots complets, **0 DDL dans `api/src`**, plafonds vues/SELECT. |
| | `controle:acces` & `controle:etats` | 0 accès direct hors OM ; 0 comparaison d'état en dur (`ETATS.*` / `M_transitions` obligatoires). |
| | `base:champs -- --verifier` & `garanties.test.mjs` | Exactitude octet pour octet de `FORECAST-CHAMPS.csv`, 36 FK composites, 56 `CHECK`, `M_VIEW_garanties` / `orphelins` vides. |
| **3. Zéro constante UI (`4`)** | `controle:textes` & `vocabulaire` | `textesEnDur: 0`, `phrasesCoupees: 0`, contrôle des verbes écartés et du vocabulaire standard. |
| | `controle:{formats,couleurs,listes,noms,seuils}` | Tous les plafonds à `0` : toute présentation visuelle ou seuil est gouverné par Réglages. |
| | `controle:pilotage` & `controle:carte` | Couverture complète de la carte des réglages et du pilotage des écrans. |
| | `styles:audit` & `styles:extract -- --check` | Zéro dérive CSS hors système de jetons/thèmes. |
| **4. Contrats & Livraison (`3`)** | `npm run contrat` | Non-régression additive des **217 routes API**, des contrats d'écriture `POST`/`PUT` et des 343 exports site. |
| | `api:check` & `seeds:check` | Typage JS strict (0 erreur TS2339/TS2345 sur 182 fichiers API/shared) + validité des jeux de données. |
| | `livrer:certifier` (sécurité + installation) | **0 lien Markdown cassé**, 0 secret suivi, 0 vulnérabilité high/critical, installation propre clean-room vérifiée en CI. |


---

## 4. Protocole d'isolation d'une divergence de cache (`RAM` vs `SQL` vs `Figé`)

Lorsqu'un chiffre affiché ne correspond pas à la valeur attendue après une écriture ou une modification de formule, vérifier les **3 étages de mémoire dans l'ordre** :

| Étage | Où se trouve la donnée | Comment vérifier instantanément | Cause typique de décalage |
| :-: | --- | --- | --- |
| **Étage 3 · Figé (`M7`)** | `M_snapshots` / `M_snapshot_items` | Vérifier `recorded: true` dans la réponse JSON et `SELECT "periodKey", kind FROM "M_snapshots" WHERE user_id = '<usr_id>';` | Le cycle est **clos** : le système sert volontairement l'instantané figé (voir `comparison[]` si une formule a changé depuis la clôture). |
| **Étage 2 · Cache SQL (`M2`)** | `<SEC>_res_*` + `M_empreintes` + `M_versions` | Comparer `M_versions` (`user_id IN ('*', '<usr_id>')`) et `M_empreintes.calculeLe` ; tester la procédure en mode `'total'` | Une table modifiée hors trigger `M_TRIG_ver_*` (ex. requête SQL manuelle hors `M_PROC_attacher_triggers_versions`) ou un lot non déclaré dans `lectures.mjs`. |
| **Étage 1 · RAM & Client (`S2`/`S5`)** | Cache LRU `DataManager` + état signal Angular | Comparer `M_partitions.revision` en base vs `context.revision` renvoyé par l'API ; tester en navigation privée / onglet neuf | Flux SSE `/api/changes` interrompu (`resync` manqué), onglet caché avant `visibilitychange`, ou lecture `ChubClient` sans `U1`. |

## 5. Lecture rapide des 12 codes d'erreur majeurs en production (`S4` → `S6`)

| Code `DomainError` | HTTP | Strate émettrice | Signification fonctionnelle côté écran (`S6`) |
| --- | :-: | :-: | --- |
| `VALIDATION` | `400` | `S4`/`S3` | Saisie incomplète ou impossible (`error.details.field` désigne le champ exact). |
| `AUTH_REQUIRED` / `CONTEXT_REQUIRED` | `401` | `S4`/`N0` | Session expirée ou profil non sélectionné → redirection connexion / sélecteur profil. |
| `FORBIDDEN` | `403` | `S4`/`N0` | Droit RBAC manquant (`details.famille`, `details.niveau`) ou origine HTTP refusée. |
| `STALE_VERSION` | `409` | `M3` | L'objet (`details.id`) a changé ailleurs depuis son chargement → relire et reproposer. |
| `PERIOD_CLOSED` | `409` | `M7`/`N3` | Tentative d'écriture sur un cycle clos → impossible, dater dans un cycle ouvert. |
| `CYCLE_AWAITING_CLOSURE` / `CYCLE_IN_CLOSING` | `409` | `N3` | Verrou de clôture actif (`details.periodKey`) → clôturer le cycle terminé (ou saisir en `realized` dedans). |
| `CLOSING_PREVIEW_STALE` | `409` | `N3` | Le résultat du cycle a bougé avant validation de clôture → réafficher `details.preview`. |
| `FROZEN_FIELD` | `409` | `M_EXT_G_` | Point de départ patrimonial figé → passer par Administration › Champs figés (`PT_corrections`). |
| `FUTURE_REALIZATION` | `422` | `N2` | Date de règlement ou d'imputation postérieure à aujourd'hui (`C03`). |
| `OVERRUN_AUTHORIZATION_REQUIRED` | `422` | `N2`/`M8` | Plafond d'enveloppe dépassé → proposer l'autorisation atomique (`fund: true` / `authorizeOverrun: true`). |
| `CLOSING_INCOMPLETE` / `CLOSING_INCOHERENT` | `422` | `N3` | Points ouverts restants (`percent < 100`) ou contrôle bloquant en échec (`details.blocking`). |
| `LOTS_ABSENTS` / `BASE_NON_INSTALLEE` | `500`/`503` | `S2`/`S1` | Lot SQL manquant dans `lectures.mjs` ou migration SQL non passée (`base:mettre-a-jour`). |
