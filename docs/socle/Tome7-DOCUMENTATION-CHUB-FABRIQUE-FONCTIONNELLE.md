# Bible `CHUB` — Tome 7 : Fabrique Fonctionnelle & Rails d'Architecture Anti-Usine-à-Gaz

> **Statut** : Référence prescriptive (Série C · Tome 7/9) — Complément de [Tome0-DOCUMENTATION-CHUB.md](./Tome0-DOCUMENTATION-CHUB.md) (Socle `00`) et de la Série B ([Tomes 4](./Tome4-DOCUMENTATION-CHUB-PROPAGATION-VERTICALE.md), [5](./Tome5-DOCUMENTATION-CHUB-MOTEUR-ET-SECTIONS.md), [6](./Tome6-DOCUMENTATION-CHUB-DIAGNOSTICS-BOUT-EN-BOUT.md)).
> **Périmètre** : **100 % architecture fonctionnelle et architecture technique — zéro code**.
> **Principe de lecture** : ce tome pose les rails normatifs qui permettent de concevoir toute nouvelle fonctionnalité de Forecast du besoin utilisateur jusqu'au cœur SQL `M_` sans jamais dériver en usine à gaz. Toutes les matrices de placement rapide et de synthèse des anti-patrons figurent en **Annexes**.

---

## 1. La philosophie anti-usine-à-gaz : pourquoi le chemin conforme doit être le plus court

Une plateforme financière devient une usine à gaz non pas parce qu'elle est riche fonctionnellement, mais parce qu'elle laisse coexister **plusieurs façons concurrentes de résoudre le même problème**. Cette dérive naît invariablement de trois réflexes :
1. **L'empilement local** : ajouter une règle métier dans un écran ou dans une route HTTP « pour aller vite », au lieu de la ranger dans sa strate propriétaire.
2. **La duplication de vérité** : recalculer un total ou un statut côté interface ou côté JavaScript alors que PostgreSQL porte déjà les procédures pré-compilées et les formules administrables.
3. **La contamination du socle** : injecter une particularité d'une interface ou d'une application spécifique à l'intérieur du moteur agnostique `M_`.

L'ambition du socle restreint de RJS Forecast est l'exact inverse : proposer un jeu fermé et cohérent de rails prêts à l'emploi (**4 classes de flux**, **8 natures d'émetteurs**, **8 archétypes de propagation**, **10 organes `M1`–`M10`**, **5 familles de pistons `M_EXT_`**, **18 garde-fous**) tellement logique que **concevoir une fonctionnalité dans le rail officiel est plus rapide, plus court et plus sûr que de le contourner**.

---

## 2. Le Rail Canonique en 7 étages pour concevoir toute fonctionnalité

Toute nouvelle fonctionnalité — qu'elle enrichisse `BPM` ou une future application `N3` — se conçoit en franchissant **strictement ces 7 étages dans l'ordre**, de l'intention utilisateur jusqu'à l'ancrage moteur.

```mermaid
flowchart LR
  E1["1. Intention &\nSection"] --> E2["2. Surface &\nÉmetteur S6"]
  E2 --> E3["3. Données &\nFlux 1–4"]
  E3 --> E4["4. Demande CHUB &\nArchétype A1–A8"]
  E4 --> E5["5. Placement métier\nN3 / N2 / N1 / N0"]
  E5 --> E6["6. Ancrage Moteur\nM1–M10 & M_EXT_"]
  E6 --> E7["7. Alignement\n18 garde-fous"]
```

### 2.1 Étage 1 — Intention, plus-value utilisateur et souveraineté de section (`Produit`)
La conception ne commence jamais par une table SQL ou une route HTTP, mais par trois vérifications produit :
- **La décision éclairée** : quelle décision concrète ou quelle tranquillité d'esprit l'utilisateur gagne-t-il grâce à cette fonctionnalité ? Si aucune décision réelle n'en découle, la fonctionnalité est un bruit visuel à écarter.
- **L'ancrage de section unique** : quelle est la seule section propriétaire de la donnée parmi les 5 sections (`MQ_` Quotidien, `MP_` Projets, `MB_` Budget, `PT_` Patrimoine, `CL_` Cycles), ou s'agit-il d'une fonction transverse (`FN_`, `REG_`, `SY_`) ?
- **L'audit du réservoir existant** : avant d'inventer une nouvelle capacité back-office, vérifier systématiquement si elle n'existe pas déjà parmi les **22 demandes `CHUB` prêtes hors MPV** ([Tome 1](./Tome1-DOCUMENTATION-CHUB-INTERFACES-ET-EMETTEURS.md) §4.2).

### 2.2 Étage 2 — Surface et Émetteur UI standard (`S6` / `S5`)
Une fois l'intention validée, elle reçoit une place exacte dans la géographie d'interface :
- **Localisation** : rattachement à l'une des pages sémantiques neutres (`SEMANTIC_PAGE` ou fiche paramétrée) et à l'un des emplacements fixes du cadre (`barre-titre`, `ecran`, `rail-droit:<module>`, `modale`).
- **Choix de l'émetteur** : qualification obligatoire selon l'une des **8 natures fermées d'émetteurs** (`declencheur-cadre`, `selecteur-contexte`, `apercu-temps-reel`, `geste-rapide-1clic`, `jauge-interactive`, `formulaire-modal`, `edition-lot-inline`, `arbitrage-cloture`).
- **Exigence d'aperçu préalable** : dès qu'un geste modifie le solde du cycle, un plafond ou le patrimoine, un aperçu simulé sans écriture (`A4`) doit éclairer l'utilisateur avant sa validation.
- **Règle d'épure** : si une interface spécifique choisit de masquer une option avancée (« Retirer pour préciser »), cette simplification reste strictement cantonnée à `S6` sans jamais mutiler le contrat back-office.

### 2.3 Étage 3 — Contrat de données et discipline des 4 classes de flux (`S5` / `S4`)
Chaque donnée échangée est affectée sans ambiguïté à sa classe normative :
- **Classe `2` (`CollecteUtilisateur`)** : uniquement les champs consciemment saisis ou choisis par l'utilisateur. La sémantique des champs partiels est fixée dès la conception (`clé omise` = inchangé, `null` = effacement ou inconnu, `0` = valeur nulle réelle) avec respect absolu de `null ≠ 0`.
- **Classe `1` (`VueUtilisateur`)** : uniquement les valeurs restituées à l'écran, exprimées avec des noms de champs enregistrés (`champs.mjs`) et des libellés gouvernés par `RJSF TM`.
- **Classe `3` (`ContexteTechniqueEntrant`)** : choix impératif du mécanisme d'intégrité — `requestKey` (`idempotence: true`) pour toute création ou action irréversible, `expectedRevision` / `expectedRevisions` (`revision: true`) pour toute modification ou suppression logique.
- **Classe `4` (`PilotageInterface`)** : séparation rigoureuse entre identités/révisions (`4a`), cibles sémantiques (`4b`), droits/capacités/verrous (`4c`), versions temps réel (`4d`), paramètres d'affichage (`4e`) et alertes/diagnostics (`4f`). Aucune de ces données ne doit traverser la Frontière #1 vers la Présentation pure.

### 2.4 Étage 4 — Contrat `CHUB` et sélection d'archétype (`S4`)
La fonctionnalité s'inscrit dans `CHUB` selon deux exigences strictes :
- **Unicité de demande** : `1 Donnée ou Jeu de données = 1 Demande unique` (`CHUB.<DOMAINE>.<ACTION>`, ou `CHUB.<APP>.<DOMAINE>.<ACTION>` en multi-applications), accompagnée de la liste exhaustive de toutes ses variations d'entrée.
- **Classification dans les 8 archétypes finis (`A1`–`A8`)** : toute demande est rattachée à son archétype exact ([Tome 4](./Tome4-DOCUMENTATION-CHUB-PROPAGATION-VERTICALE.md) §1), qui détermine immédiatement son protocole SQL (2-RTT ou direct), sa gestion de cache, sa stratégie `SAVEPOINT` et sa diffusion SSE.

### 2.5 Étage 5 — Placement métier et respect de `P1`–`P6` (`S3`)
La logique métier obéit à une **règle de gravité architecturale** — placer chaque règle au niveau le plus bas *qui reste cohérent avec sa nature*, jamais plus haut (pour éviter la duplication) et jamais dans le moteur (pour préserver son agnosticisme) :
- **En `N1` (`core`)** : uniquement si l'entité et son cycle de vie sont partagés par tout le site, y compris hors `BPM` et par les applications autonomes.
- **En `N2` (Middleware)** : toute règle propre à un domaine métier réutilisable (`budget`, `patrimoine`, `financement`, `cycle`, `calendar`).
- **En `N3` (`BPM` ou future app)** : exclusivement l'orchestration et la composition entre plusieurs middlewares `N2` (indicateurs composites, parcours guidés, diagnostics de santé, météo, bilans).

Chaque module respecte les 6 principes `P1`–`P6` : lectures déclarées, écriture exclusive par le propriétaire sans suppression physique, graphe de dépendances acyclique, zéro état ambiant, isolation stricte par `user_id` et unicité des calculs en base.

### 2.6 Étage 6 — Ancrage Moteur `M_` et raccordement `M_EXT_` (`S2` / `S1`)
Avant d'ajouter le moindre nouvel objet technique, la conception répond à quatre questions dans l'ordre :
1. **Quel organe moteur (`M1`–`M10`) porte déjà la mécanique ?** Enveloppe (`M8`), plafond (`M9`), cycle ou instantané (`M7`), récurrence (`M6`), simulation (`M10b`), formule pré-compilée (`M4`), OM (`M3`). On réutilise l'organe au lieu de réinventer un cousin.
2. **Par quel piston `M_EXT_` raccorder le métier au moteur ?** Schéma déclaré par `M_EXT_C_schema` (avec FK composites multi-tenant `DEFERRABLE` et `CHECK`), admission SQL par bus `M_EXT_0_*` respectant le DAG `j < k`, intégrité transverse par garde `M_EXT_G_*`, réaction inter-modules par hook `M_EXT_H_*`, écriture atomique par levier `M_EXT_L_*`.
3. **Comment le calcul vit-il en base ?** Toute formule ou agrégation passe par `M_PROC_declarer_traitement` (`@formule`) et `M_PROC_declarer_procedure` (`PROC_<SEC>_*`), ce qui offre gratuitement l'invalidation O(1) via `M_versions`, le protocole 2-RTT et le graphe vivant `M_FUNC_graphe_sql`.
4. **Quel est le comportement Live-or-Frozen ?** Si la nouvelle donnée apparaît dans un bilan historique, son figeage dans `M_snapshots` / `M_snapshot_items` via `M_EXT_L_figer` doit être spécifié dès le premier jour.

### 2.7 Étage 7 — Boucle d'alignement sur les 18 garde-fous
Une spécification n'est jugée complète que lorsqu'elle satisfait par construction les 18 garde-fous du [Tome 6](./Tome6-DOCUMENTATION-CHUB-DIAGNOSTICS-BOUT-EN-BOUT.md) : zéro texte, seuil, couleur, format ou état en dur ; zéro calcul JS ou écran ; zéro fuite de nom d'interface sous `S6` ; non-régression additive des contrats et de `FORECAST-CHAMPS.csv`.

---

## 3. Les 5 budgets de simplicité anti-usine-à-gaz

En complément des 18 garde-fous automatisés, toute conception est arbitrée selon **5 budgets structurels** qui servent de signaux d'alarme précoces :
1. **Budget d'archétypes = 8 maximum (`A1`–`A8`)** : toute nouvelle demande `CHUB` doit entrer dans l'un des 8 archétypes finis. Inventer un 9e mode de transport ou d'exécution exige une décision d'architecture formelle.
2. **Budget de source de vérité = 1** : chaque formule, liste d'états, plafond ou texte n'a qu'un unique propriétaire. Toute recopie « pratique » ailleurs est une dette immédiate.
3. **Budget d'isolation moteur = 0 fuite produit** : si une conception semble obliger à citer une table métier ou une interface dans `M_`, c'est toujours le symptôme qu'il manque un piston `M_EXT_` (admission `0`, garde `G`, hook `H` ou traducteur `T`).
4. **Budget de concentration des lots par écran (`≤ 15` lots recommandé)** : lorsqu'une lecture `A3` dépasse 15 lots SQL (comme `life-management` à 24 ou `meteo` à 29), il faut se demander si l'écran n'agrège pas deux intentions utilisateur distinctes qui seraient plus lisibles séparées.
5. **Budget de passes brouillon (`2` à `3` `SAVEPOINT` maximum en nominal)** : le moteur tolère jusqu'à `24` relectures par résilience, mais une commande saine ne doit jamais dépasser 2 à 3 passes `SAVEPOINT` (ex. `settlementGuard` + `syncTasksGauges`).

---

## 4. Les 12 anti-patrons interdits : pourquoi ils cassent l'architecture

Plutôt que d'attendre un rejet en CI, voici les **12 dérives structurelles strictement bannies** (tableau récapitulatif en **Annexe B**) :
- **Côté Présentation & Flux (`S6`–`S4`)** : (1) calculer un total, un reste ou un pourcentage dans un écran ; (2) convertir silencieusement `null` en `0` ; (3) importer un service HTTP, `BpmApi` ou un identifiant technique brut dans un composant de Présentation pure ; (4) coder en dur un nom d'interface (`bpm-astra`, `mon-projet-de-vie`) dans `S5`, `S4`, `S2` ou `S1` ; (5) exposer une route métier `BPM` en dehors de `CHUB_CATALOGUE`.
- **Côté Règles, États & Textes (`S3`–`N0`)** : (6) comparer des états par chaînes littérales au lieu de `ETATS.*` / `PREDICATS_ETATS.*` et `M_transitions` ; (7) écrire un libellé visible ou un seuil chiffré en dur hors `RJSF TM` et `REG_parameters` ; (8) créer une mutation sans stratégie explicite d'idempotence (`requestKey`) ou de concurrence optimiste (`expectedRevision`).
- **Côté Cœur, Historique & Périmètre (`S2`–`S1`)** : (9) supprimer physiquement (`DELETE`) un objet métier utilisateur au lieu d'un retrait logique ; (10) faire entrer une règle produit spécifique dans `M_` / `m_` ; (11) recalculer un cycle clos à partir de plafonds ou paramètres vivants au lieu de `M_snapshots` ; (12) tordre le socle pour y harmoniser le code interne d'une Application Autonome hors-socle.

---

## 5. Gabarit canonique d'une Fiche de Conception (prêt pour les ateliers sans code)

Pour préparer n'importe quelle future fonctionnalité avant toute écriture de code, remplir systématiquement cette fiche en 7 points alignée sur les 7 étages :

```markdown
### Fiche de conception — <Nom fonctionnel>
- **1. Intention & Section** : Décision / plus-value utilisateur · Section propriétaire (`MQ_|MP_|MB_|PT_|CL_|FN_|REG_`) · Vérification réservoir 22 capacités BO (`existante` / `nouvelle`)
- **2. Surface & Émetteur (`S6`)** : Interface(s) · Page sémantique · Emplacement · Nature d'émetteur (parmi les 8) · Aperçu `A4` requis (`oui`/`non`)
- **3. Flux 4 classes (`S5`/`S4`)** : Classe 2 (saisies + règle `null ≠ 0`) · Classe 1 (vue) · Classe 3 (`requestKey` / `expectedRevision(s)`) · Classe 4 (`4a`–`4f`)
- **4. Demande `CHUB` (`S4`)** : Nom unique `CHUB.<...>` · Variations d'entrée · Archétype (`A1`–`A8`)
- **5. Placement métier (`S3`)** : Strate (`N3` / `N2` / `N1` / `N0`) · Gardes & codes `DomainError` · Respect `P1`–`P6`
- **6. Ancrage Moteur (`S2`/`S1`)** : Organes `M1`–`M10` réutilisés · Tables/colonnes (`M_EXT_C_schema`) · Pistons `M_EXT_` · `@formule` / `PROC_*` · Comportement Live-or-Frozen (`M_snapshots`) · Invalidation `M_versions` & SSE
- **7. Alignement garde-fous** : Textes RJSF TM · États `etats.mjs` · 0 calcul JS/front · Non-régression additive `contrat`
```

---

# Annexes

## Annexe A — Arbre de placement rapide (« Où placer ce besoin ? »)

| Besoin fonctionnel ou technique | Strate exacte | Mécanisme officiel du socle |
| --- | :-: | --- |
| Nouveau champ saisi par l'utilisateur | `S6` + `S4` + `S1` | Saisie Classe `2` (`saisies.mjs`) → champ SQL typé (`M_EXT_C_schema`) → `FORECAST-CHAMPS.csv` |
| Nouveau calcul financier ou indicateur | `S1` (`M4`) + `N3`/`N2` | Variable source + formule `@formule` (`M_formules` / `metrics.mjs`), exposé en Classe `1` |
| Nouvelle règle bloquante d'intégrité | `S3` (`N2`) + `S1` | `CHECK`/`UNIQUE`/FK + garde `M_EXT_G_*` ou `M_transitions` → code `DomainError` |
| Nouvelle alerte informative non bloquante | `N3`/`N2` → `S4 (4f)` | Signal/alerte en Classe `4f` (modèle `capAlerts`/`sante`), confirmation côté Tampon `S5` |
| Nouvel état ou cycle de vie d'objet | `S3` + `S1` (`M3`) | `shared/produit/etats.mjs` + `M_transitions` + `CHECK` SQL + `listes.mjs` |
| Donnée historique immuable après clôture | `S1` (`M7`) | Levier `M_EXT_L_figer` → `M_snapshots` / `M_snapshot_items` + lecture Live-or-Frozen |
| Effet automatique déclenché par un autre module | `S3` + `S2` | Hook typé `M_EXT_H_*` dans la même transaction `REPEATABLE READ` |
| Nouveau paramètre administrable (seuil, verrou) | `N0` (`REG_`) + `S1` | `REG_parameters` (famille RBAC) + SSE global `userId: null` |
| Nouveau libellé ou variation entre interfaces | `N0` (`RJSF TM`) + `S6` | Clé `standard` (`{terme:TS_*}`) + surcharge éventuelle dans le fork `x-interface` |
| Nouvelle simulation « et si… » avant validation | `S4` (`A4`) + `S2` | `preview` via `om.simulate` (`SAVEPOINT rjs_apercu` → `ROLLBACK`, 0 écriture, 0 SSE) |

## Annexe B — Tableau synthétique des 12 anti-patrons interdits

| # | Anti-patron interdit | Garde-fou bloquant | Rail conforme |
| :-: | --- | --- | --- |
| 1 | Calculer un total / reste / % dans un écran | `controle:calculs`, `controle:calculs-js` | Formule en base (`@formule`) + lecture Classe `1` |
| 2 | Convertir silencieusement `null` en `0` | Invariant `null ≠ 0`, `guarded()` | Propager `null` / `unavailable` + `unavailableReason` (`4f`) |
| 3 | Importer HTTP, `BpmApi` ou ID brut en Présentation pure | `frontiere-presentation.test.mjs` | Classe `1`/`2` et `DirectivesNeutres` via Zone Tampon |
| 4 | Nommer une interface dans `S5`/`S4`/`S2`/`S1` | `controle:chub`, `controle:moteur` | Résolution dynamique via `M_interfaces` et `resolveTarget` |
| 5 | `DELETE` physique d'une donnée métier utilisateur | Principe `P2`, `M_VIEW_garanties` | Retrait logique (`status = 'cancelled'` / `removed = true`) |
| 6 | Mettre une règle produit dans `M_` / `m_` | `controle:moteur`, `moteur-extraction` | Organe générique en `M_`, spécialisation en `<SEC>_` ou `FN_` |
| 7 | Exposer une route `BPM` hors `CHUB_CATALOGUE` | `controle:chub` (bijection 100 %) | Déclarer toute capacité `N3` comme demande unique `CHUB` |
| 8 | Comparer des états par chaînes en dur | `controle:etats` | `ETATS.*`, `PREDICATS_ETATS.*` et `M_transitions` |
| 9 | Écrire texte visible ou seuil chiffré en dur | `controle:textes`, `controle:seuils`, `vocabulaire` | Clé `RJSF TM` + paramètre `REG_parameters` |
| 10 | Mutation sans `requestKey` ni `expectedRevision` | `integrite-des-commandes` | `requestKey` (création/irréversible) ou `expectedRevision(s)` (édition) |
| 11 | Recalculer un cycle clos sur règles vivantes | Live-or-Frozen `M_snapshots` | Lire `M_snapshots` / `M_snapshot_items` si `closureId != null` |
| 12 | Harmoniser une Application Autonome dans le socle | `application-isolation`, `mode-pr` | Garder les AA hors socle et brancher leur contrat E/S ([Tome 8](./Tome8-DOCUMENTATION-CHUB-APPLICATIONS-ET-EVOLUTIONS.md)) |
