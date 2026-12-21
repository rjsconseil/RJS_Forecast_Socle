# Bible `CHUB` — Tome 7 : Fabrique Fonctionnelle & Rails d'Architecture Anti-Usine-à-Gaz

> **Statut** : Référence prescriptive (Série C · Tome 7/9) — Complément de [DOCUMENTATION-CHUB.md](./DOCUMENTATION-CHUB.md) (Socle `00`) et de la Série B ([Tomes 4](./DOCUMENTATION-CHUB-PROPAGATION-VERTICALE.md), [5](./DOCUMENTATION-CHUB-MOTEUR-ET-SECTIONS.md), [6](./DOCUMENTATION-CHUB-DIAGNOSTICS-BOUT-EN-BOUT.md)).
> **Périmètre** : **100 % architecture fonctionnelle et architecture technique — zéro code**.
> **Objet** : poser les rails de conception couche par couche afin que, pour toute nouvelle fonctionnalité Forecast, **le chemin le plus simple et le plus court soit aussi celui qui respecte intégralement les 6 strates, les invariants et les 18 garde-fous du socle**.

---

## 1. La règle d'or anti-usine-à-gaz

L'effet « usine à gaz » naît toujours de trois dérives identiques :
1. **L'empilement opportuniste** : ajouter une règle métier directement dans un écran ou dans une route sans respecter sa strate propriétaire.
2. **La duplication de vérité** : recalculer en front ou en JS ce que PostgreSQL calcule déjà, ou inventer un 2e état pour un concept déjà modélisé.
3. **L'élargissement incontrôlé du socle** : faire entrer dans le moteur agnostique `M_` une particularité propre à une seule application ou interface.

Le socle RJS Forecast reste volontairement **restreint et très structuré** pour rendre la conformité plus rapide que le contournement : chaque couche offre un mécanisme prêt à l'emploi (4 classes de flux, 8 natures d'émetteurs, 8 archétypes de propagation, 10 organes `M1`–`M10`, 5 familles de pistons `M_EXT_`, 18 garde-fous). Concevoir une fonctionnalité consiste à **assembler ces rails dans l'ordre**, jamais à en inventer un parallèle.

---

## 2. Le Rail Canonique en 7 étages pour concevoir toute fonctionnalité

Toute nouvelle fonctionnalité (dans `BPM` ou dans une future application `N3`) doit franchir **ces 7 étages dans l'ordre** avant toute écriture de code :

```mermaid
flowchart LR
  E1["1. Intention &\nSection"] --> E2["2. Surface &\nÉmetteur S6"]
  E2 --> E3["3. Données &\nFlux 1–4"]
  E3 --> E4["4. Demande CHUB &\nArchétype A1–A8"]
  E4 --> E5["5. Placement métier\nN3 / N2 / N1 / N0"]
  E5 --> E6["6. Ancrage Moteur\nM1–M10 & M_EXT_"]
  E6 --> E7["7. Alignement\n18 garde-fous"]
```

### Étage 1 — Intention, plus-value utilisateur & souveraineté de section (`Produit`)
- **Question obligatoire** : *quelle décision concrète l'utilisateur prend-il mieux grâce à cette fonctionnalité ?*
- **Ancrage unique** : désigner la **section propriétaire unique** parmi les 5 sections (`MQ_` Quotidien · `MP_` Projets · `MB_` Budget · `PT_` Patrimoine · `CL_` Cycles) ou confirmer qu'il s'agit d'un service transverse (`FN_`, `REG_`, `SY_`).
- **Règle de sobriété** : vérifier d'abord si la capacité n'existe pas déjà dans le **réservoir des 22 demandes BO prêtes** ([Tome 1](./DOCUMENTATION-CHUB-INTERFACES-ET-EMETTEURS.md) §5).

### Étage 2 — Surface & Émetteur UI standard (`S6` / `S5`)
- Choisir la **page sémantique** (`SEMANTIC_PAGE` ou fiche), l'**emplacement canonique** (`barre-titre`, `ecran`, `rail-droit:<module>`, `modale`) et l'une des **8 natures fermées d'Émetteur** ([Tome 1](./DOCUMENTATION-CHUB-INTERFACES-ET-EMETTEURS.md) §3).
- Décider si le geste nécessite un **aperçu temps réel sans écriture (`A4`)** avant validation (obligatoire dès qu'un geste affecte le solde du cycle, le patrimoine ou un plafond).
- Appliquer la règle **« Retirer pour préciser, au niveau de l'interface seulement »** : l'interface peut simplifier l'affichage, jamais appauvrir ni tordre le modèle back-office.

### Étage 3 — Contrat de données & discipline des 4 classes de flux (`S5` / `S4`)
- **Classe 2 (`CollecteUtilisateur`)** : lister uniquement ce que l'utilisateur saisit/choisit consciemment ; définir la sémantique exacte de `clé omise` (inchangé) vs `null` (effacement / inconnu) vs `0` (valeur nulle effective) ; interdire toute conversion silencieuse `null → 0`.
- **Classe 1 (`VueUtilisateur`)** : définir uniquement les grandeurs lisibles à l'écran (montants, statuts, totaux, textes RJSF TM).
- **Classe 3 (`ContexteTechniqueEntrant`)** : décider la stratégie d'intégrité — `requestKey` (`idempotence: true`) pour toute création ou action irréversible ; `expectedRevision` / `expectedRevisions` (`revision: true`) pour toute modification/suppression logique.
- **Classe 4 (`PilotageInterface`)** : isoler strictement dans `4a` (IDs/révisions), `4b` (cibles sémantiques), `4c` (droits/verrous/capacités), `4d` (temps réel/rejeu), `4e` (formats/niveaux/textes), `4f` (alertes non bloquantes & erreurs structurées).

### Étage 4 — Contrat `CHUB` & sélection d'archétype (`S4`)
- Respecter **`1 Donnée / Jeu de données = 1 Demande unique`** (`CHUB.<DOMAINE>.<ACTION>`, ou `CHUB.<APP>.<DOMAINE>.<ACTION>` en multi-applications) et lister **toutes ses variations d'entrée**.
- Assigner explicitement la demande à **un seul des 8 archétypes finis (`A1`–`A8`)** ([Tome 4](./DOCUMENTATION-CHUB-PROPAGATION-VERTICALE.md) §1) :
  - Lecture simple (`A2`) ou analytique composée (`A3`) ?
  - Aperçu simulé (`A4`) ?
  - Mutation simple (`A5`), flux financier multi-passes `SAVEPOINT` + plafonds (`A6`), orchestration multi-tables/gel (`A7`), ou pilotage système global (`A8`) ?
- Vérifier que **0 calcul métier** n'est reporté sur l'interface ou le Tampon.

### Étage 5 — Placement métier & isolation `P1`–`P6` (`S3`)
- **Règle de gravité architecturale** (placer le plus bas possible *dans la strate appropriée*, jamais plus haut ni dans le moteur) :
  - **Noyau `N1` (`core`)** : uniquement si l'objet est partagé par tout le site (y compris hors `BPM` et par les applications autonomes).
  - **Middleware `N2`** : toute règle métier propre à un domaine (`budget`, `patrimoine`, `financement`, `cycle`, `calendar`), réutilisable par plusieurs applications `N3`.
  - **Application `N3` (`BPM`)** : uniquement l'orchestration et la composition entre plusieurs middlewares `N2` (indicateurs agrégés, parcours, santé, bilans, météo).
- Vérifier **P1–P6** : déclarations explicites `reads`/`dependsOn`, propriété exclusive d'écriture, zéro suppression physique (`cancelled`/`removed`), isolation totale par `user_id`.

### Étage 6 — Ancrage Moteur `M_` & transmission `M_EXT_` (`S2` / `S1`)
- **Réutiliser avant de créer** : vérifier quel organe parmi `M1`–`M10` porte déjà le mécanisme technique (enveloppe `M8`, plafond `M9`, cycle/instantané `M7`, récurrence `M6`, simulateur `M10b`, OM `M3`, `@formule` `M4`).
- **Raccordement par piston `M_EXT_` uniquement** :
  - Schéma de table/FK/CHECK déclaré par `M_EXT_C_schema` (FK composites multi-tenant `DEFERRABLE`).
  - Admission SQL par bus `M_EXT_0_*` respectant le DAG strict `j < k`.
  - Règle d'intégrité transverse par garde `M_EXT_G_*` ; réaction inter-modules par hook `M_EXT_H_*` ; écriture atomique par levier `M_EXT_L_*` (`muter`, `figer`, `reporter`, `cloturer`, `plafond`).
- **Vérité en base** : tout calcul agrégé ou formule passe par `M_PROC_declarer_traitement` (`@formule`) / `M_PROC_declarer_procedure` (`PROC_<SEC>_*`, invalidation automatique `M_versions` O(1) et protocole 2-RTT), avec comportement **Live-or-Frozen** (`M_snapshots`) défini dès la conception si la donnée apparaît dans un bilan historique.

### Étage 7 — Vérification de conformité sur les 18 garde-fous
Avant validation d'une spécification, confirmer qu'elle respecte par construction :
- Zéro texte, seuil, couleur, format ou état en dur (`RJSF TM`, `REG_parameters`, `etats.mjs`, `listes.mjs`).
- Zéro calcul métier JS ou front (`controle:calculs-js`, `controle:calculs`).
- Zéro fuite de nom d'interface dans `S5`/`S4`/`S2`/`S1` (`controle:chub`, `controle:moteur`).
- Non-régression additive des contrats (`npm run contrat`, `FORECAST-CHAMPS.csv`).

---

## 3. Arbre de placement rapide (« Où placer ce besoin ? »)

| Besoin à concevoir | Strate exacte | Mécanisme du socle à utiliser |
| --- | :-: | --- |
| Nouveau champ saisi par l'utilisateur | `S6` + `S4` + `S1` | Saisie Classe `2` référencée dans `saisies.mjs` → champ SQL typé (`M_EXT_C_schema`) → tracé dans `FORECAST-CHAMPS.csv` |
| Nouveau calcul financier ou indicateur | `S1` (`M4`) + `N3`/`N2` | Variable source + formule administrable `@formule` (`M_formules` / `metrics.mjs`), exposé en Classe `1`, jamais calculé en JS/front |
| Nouvelle règle bloquante d'intégrité | `S3` (`N2`) + `S1` | Contrainte SQL (`CHECK` / `UNIQUE` / FK) + garde `M_EXT_G_*` ou `M_transitions` renvoyant l'un des 37 codes `DomainError` |
| Nouvelle alerte informative non bloquante | `N3` / `N2` → `S4 (4f)` | Signal/alerte projeté en Classe `4f` (ex. modèle `capAlerts` / `sante`), confirmable côté Tampon `S5` |
| Nouvel état ou cycle de vie d'objet | `S3` + `S1` (`M3`) | Liste fermée dans `shared/produit/etats.mjs` + graphe `M_transitions` + `CHECK` SQL + liste affichable `listes.mjs` |
| Nouvelle donnée historique immuable après clôture | `S1` (`M7`) | Enregistrement via levier `M_EXT_L_figer` dans `M_snapshots` / `M_snapshot_items` + lecture Live-or-Frozen |
| Nouvel effet automatique déclenché par un autre module | `S3` + `S2` | Hook typé `M_EXT_H_*` (ex. fin de tâche → revenu) dans la **même transaction `REPEATABLE READ`** |
| Nouveau paramètre administrable (seuil, verrou, bascule) | `N0` (`REG_`) + `S1` | Paramètre dans `REG_parameters` (famille RBAC dédiée) + SSE global `userId: null` |
| Nouveau libellé ou différence de wording entre interfaces | `N0` (`RJSF TM`) + `S6` | Clé de texte dans `standard` + surcharge éventuelle dans le fork `x-interface` (0 texte en dur) |
| Nouvelle simulation « et si… » avant validation | `S4` (`A4`) + `S2` | Endpoint `preview` via `om.simulate` (`SAVEPOINT rjs_apercu` → `ROLLBACK`, 0 écriture, 0 SSE) |

---

## 4. Catalogue des 12 anti-patrons interdits (et leur rail conforme)

| # | Anti-patron interdit | Pourquoi il crée une usine à gaz | Garde-fou qui le bloque | Rail conforme à suivre |
| :-: | --- | --- | --- | --- |
| **1** | **Calculer un total, un reste ou un % dans un écran** | Crée des écarts silencieux entre écrans et casse les formules administrées | `controle:calculs`, `controle:calculs-js` | Déclarer la formule en base (`@formule` / métrique `bpm.*`) et lire Classe `1` |
| **2** | **Transformer `null` en `0` pour simplifier un calcul** | Invente des chiffres faux (stock nul, rendement 0 %, taux 0 %) | Invariant `null ≠ 0`, `guarded()` | Propager `null` / `status: 'unavailable'` + `unavailableReason` (`4f`) |
| **3** | **Importer un service HTTP, `BpmApi` ou un ID brut dans la Présentation pure** | Couple le design visuel à la plomberie back-office | `frontiere-presentation.test.mjs` | Faire transiter uniquement Classe `1`/`2` et `DirectivesNeutres` via la Zone Tampon |
| **4** | **Nommer une interface (`bpm-astra`, `mon-projet-de-vie`) dans `S5`/`S4`/`S2`/`S1`** | Casse l'interchangeabilité des habitacles et la coquille `/forecast` | `controle:chub`, `controle:moteur` | Résoudre dynamiquement via `M_interfaces` et `resolveTarget` |
| **5** | **Supprimer physiquement (`DELETE`) une donnée métier utilisateur** | Détruit la traçabilité OM, les clôtures et les bilans historiques | Principe `P2`, `M_VIEW_garanties` | Suppression logique (`status = 'cancelled'` ou `removed = true`) |
| **6** | **Écrire une règle produit dans `M_` / `m_`** | Empêche d'extraire le moteur pour une autre application | `controle:moteur`, `moteur-extraction` | Garder l'organe générique en `M_` et placer le détail métier dans `<SEC>_` ou `FN_` |
| **7** | **Créer une route `BPM` hors `CHUB_CATALOGUE`** | Crée des portes dérobées non gouvernées hors du goulet | `controle:chub` (bijection 100 %) | Inscrire toute capacité `N3` comme demande unique dans `CHUB_CATALOGUE` |
| **8** | **Multiplier les comparaisons d'état en chaînes littérales** | Fragilise chaque évolution de machine à états | `controle:etats` | Utiliser exclusivement `ETATS.*`, `PREDICATS_ETATS.*` et `M_transitions` |
| **9** | **Écrire du texte visible ou un seuil chiffré en dur** | Contourne RJSF TM, les forks d'interface et la zone Réglages | `controle:textes`, `controle:seuils`, `vocabulaire` | Clé RJSF TM (`{terme:TS_*}`) + paramètre `REG_parameters` |
| **10** | **Créer une mutation sans stratégie de concurrence ni d'idempotence** | Double-clics créant des doublons, écrasements silencieux multi-onglets | `integrite-des-commandes` | `requestKey` (`A5`/`A6`/`A7` création) ou `expectedRevision(s)` (édition) |
| **11** | **Recalculer un bilan clos à partir des plafonds ou règles vivants** | Réécrit l'histoire passée dès que l'utilisateur ajuste ses réglages | Live-or-Frozen `M_snapshots` | Toujours lire `M_snapshots` / `M_snapshot_items` si `closureId != null` |
| **12** | **Contourner le socle pour harmoniser une Application Autonome hors-socle** | Dilue la pureté du socle avec des besoins spécifiques pro/semi-pro | `application-isolation`, `mode-pr` | Garder les AA hors socle et ne brancher que leur contrat Entrées/Sorties ([Tome 8](./DOCUMENTATION-CHUB-APPLICATIONS-ET-EVOLUTIONS.md)) |


---

## 5. Les 5 budgets de simplicité anti-usine-à-gaz (seuils d'alerte architecturaux)

Au-delà des 18 garde-fous mécaniques, toute nouvelle conception est évaluée sur **5 budgets structurels** :
1. **Budget d'archétypes = 8 maximum (`A1`–`A8`)** : toute nouvelle demande `CHUB` doit rentrer dans l'un des 8 archétypes existants du [Tome 4](./DOCUMENTATION-CHUB-PROPAGATION-VERTICALE.md). Créer un 9e mécanisme de transport ou de transaction exige une décision d'architecture explicite.
2. **Budget de source de vérité = 1** : chaque formule, état, libellé ou plafond n'existe qu'en **un seul endroit** (base PostgreSQL pour les calculs et les faits, `etats.mjs` pour les états, `RJSF TM` pour les textes). Toute duplication est une dette immédiate.
3. **Budget d'isolation moteur = 0 fuite produit** : si une nouvelle fonctionnalité semble obliger à nommer une table métier ou une interface dans `M_` / `m_`, c'est le signal certain qu'il manque un **piston `M_EXT_`** (bus étage 0, garde `G`, hook `H` ou traducteur `T`).
4. **Budget de concentration des lots par écran** : au-delà de **15 lots SQL** sur une lecture `A3` (ex. `life-management` = 24, `meteo` = 29), vérifier que l'écran ne fusionne pas deux intentions utilisateur distinctes qui gagneraient à être servies par deux vues spécialisées.
5. **Budget de passes brouillon (`SAVEPOINT`)** : le moteur tolère jusqu'à `24` relectures par commande pour la résilience, mais une commande nominale bien conçue ne doit jamais dépasser **2 à 3 passes `SAVEPOINT`** (ex. `settlementGuard` + `syncTasksGauges`).

## 6. Gabarit canonique d'une Fiche de Conception (prêt pour les ateliers sans code)

Avant de lancer la moindre implémentation d'une nouvelle fonctionnalité, remplir cette fiche en 7 lignes (correspondant exactement aux 7 étages du Rail Canonique) :

```markdown
### Fiche de conception — <Nom fonctionnel de la fonctionnalité>
- **1. Intention & Section** : Plus-value utilisateur exacte · Section propriétaire (`MQ_|MP_|MB_|PT_|CL_|FN_|REG_`) · Vérification réservoir 22 capacités BO (`existante` / `nouvelle`)
- **2. Surface & Émetteur (`S6`)** : Interface(s) · Page sémantique · Emplacement · Nature d'émetteur (parmi les 8) · Aperçu `A4` requis (`oui`/`non`)
- **3. Flux 4 classes (`S5`/`S4`)** : Classe 2 (saisies + règle `null ≠ 0`) · Classe 1 (vue) · Classe 3 (`requestKey` / `expectedRevision(s)`) · Classe 4 (`4a`–`4f`)
- **4. Demande `CHUB` (`S4`)** : Nom unique `CHUB.<...>` · Toutes variations d'entrée · Archétype (`A1`–`A8`)
- **5. Placement métier (`S3`)** : Strate (`N3` / `N2` / `N1` / `N0`) · Gardes & codes `DomainError` · Respect `P1`–`P6`
- **6. Ancrage Moteur (`S2`/`S1`)** : Organe(s) `M1`–`M10` réutilisés · Tables/colonnes (`M_EXT_C_schema`) · Pistons `M_EXT_` · `@formule` / `PROC_*` · Impact Live-or-Frozen (`M_snapshots`) · Invalidation `M_versions` & SSE
- **7. Alignement garde-fous** : Textes RJSF TM · États `etats.mjs` · 0 calcul JS/front · Non-régression additive `contrat`
```
