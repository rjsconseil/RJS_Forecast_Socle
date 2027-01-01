# Bible `CHUB` — Tome 1 : Interfaces, Emplacements & Émetteurs UI (`S6 → S5 → S4`)

> **Statut** : Ossature normative (Série A · Tome 1/9) — Complément de [Tome0-DOCUMENTATION-CHUB.md](./Tome0-DOCUMENTATION-CHUB.md) (Socle `00`).
> **Strates couvertes** : **`S6` Interfaces actives** (`M_interfaces`, 6 interfaces `id = 2..7`, fil conducteur `Mon projet de vie`) → **`S5` Coquille neutre & Zone Tampon** → **`S4` Goulet `CHUB`**.
> **Principe de rédaction** : le corps de ce tome pose l'ossature conceptuelle en sections et sous-sections (positionnement des interfaces, géographie spatiale, grammaire d'émetteur UI, structuration des écrans et réservoir de capacités). Toutes les matrices synthétiques figurent en **Annexes**.

---

## 1. Positionnement des interfaces de référence (`S6`)

L'architecture `CHUB` sépare radicalement les **back-offices métier (`N3`)** de **l'habitacle visuel (`S6`)** qui les met en scène. Six interfaces enregistrées (`id = 2..7` dans `M_interfaces`) coexistent aujourd'hui derrière la coquille neutre `/forecast`, avec une unique interface standard et cinq interfaces spécifiques dédiées.

### 1.1 « Mon projet de vie » (`id = 2`) : interface standard et orientation vie quotidienne
**Mon projet de vie** (`mon-projet-de-vie`, `role: 'standard'`, active par défaut et repli automatique garanti par le moteur si aucune ligne `M_interfaces.actif` n'est activée) constitue le fil conducteur de la Bible. Elle traduit les capacités du socle `BPM` en un parcours lisible tourné vers les gestes du quotidien. Son organisation repose sur un **double ordre assumé** :
- Dans la barre latérale, **3 rubriques stables** (*Quotidien*, *Mes projets*, *Cycles*) gardent un menu court et hiérarchisé par relations parent/enfant.
- Dans le bandeau supérieur et l'écran d'accueil, **5 étapes logiques de cycle** (*1. Préparer le cycle → 2. Vivre le cycle → 3. Mener mes projets → 4. Clôturer le cycle → 5. Faire grandir mon patrimoine*) guident l'utilisateur dans l'ordre naturel de sa comptabilité personnelle.

Cette interface applique la règle **« Retirer pour préciser, au niveau de l'interface seulement »** : par exemple, les Plafonds et les Postes cessent d'être des pages isolées pour devenir des volets internes de l'écran *Mouvements*, avec des jauges directement cliquables au contact des dépenses.

### 1.2 Les cinq autres interfaces spécifiques enregistrées (`id = 3..7`)
Aux côtés de *Mon projet de vie*, cinq applications `N3` inscrites via `shared/applications/<app>.json` exposent chacune une interface spécifique (`role: 'specifique'`) dans `M_interfaces` :
- **`id = 3` · Budget Famille (`/famille`)** : application du foyer sur partition partagée (budget commun, comptes individuels, projets et décisions familiales).
- **`id = 4` · Financement (`/financement`)** : vitrine interactive du Moteur Autonome de Financement `F_` (organes, pistons et enveloppes du compte, [Tome 11](./Tome11-DOCUMENTATION-MOTEUR-FINANCEMENT.md)).
- **`id = 5` · Pilotage Programme (`/programme`)** : poste de commandement du Programme Exploitation (livrables L0–L4, tickets/incidents, base de connaissance et ordonnanceur MCO sur Jambe 2).
- **`id = 6` · Maintenance (`/maintenance`)**, **`id = 10` · MCO (`/mco`)**, **`id = 11` · Supervision (`/supervision`)** : les trois familles d'outils de la Jambe 2 (instances et catalogue ; sauvegardes 3-2-1 et runbooks `I-01..I-12` ; mesures et SLO), servies par le module `exp`.
- **`id = 7` · Forge Forecast (`/forge`)** : atelier de création et gouvernance d'applications `N3` et de leurs lignes de service `N2` sur Jambe 2.

*(Note historique : l'ancienne vitrine `BPM-Astra` — autrefois `id = 1` — a été supprimée du dépôt et de `M_interfaces` après l'intégration complète des capacités dans Mon projet de vie.)*

---

## 2. Ossature spatiale en trois niveaux emboîtés (`S5` / `S6`)

Toute page affichée à l'utilisateur dans Forecast s'inscrit dans une géographie rigoureuse à trois étages emboîtés. Cette discipline spatiale garantit que le même type d'action occupe toujours la même place quel que soit l'écran.

### 2.1 Niveau 1 — La coquille globale du site (`S5`)
La coquille globale enveloppe l'ensemble de l'application (y compris hors Forecast). Elle porte trois surfaces permanentes :
- **La barre latérale (`sidebar`)** : identité de l'interface active, déclencheur de la palette de commande (`⌘K`), menu principal gouverné par le système de navigation, pages épinglées, accès à la zone *Réglages* (filtrée par droits RBAC `N0`), sélecteur de profil et préférences visuelles.
- **La barre supérieure (`topbar`)** : bouton focus/masquage menu, fil d'Ariane contextuel, recherche globale, épingle, raccourci administrateur vers les réglages de la page courante et date du jour.
- **La zone de parcours et de continuité (`journey-dock`)** : bandeaux globaux d'alerte ou de recette, barre d'historique de session (`<rjs-journey>`) et dock contextuel *Poursuivre* reliant les pages voisines.

### 2.2 Niveau 2 — Le cadre d'interface Forecast (`S6` / `S5`)
À l'intérieur de la coquille, le cadre Forecast (`MpvCadre` et la coquille transverse `rjs-suite-shell` de `web/src/app/suite-cadre/`) organise chaque page selon cinq repères invariants :
- **Le bandeau d'étape** situe immédiatement l'écran dans la progression du cycle.
- **La barre de titre collante (`barre-titre`)** réunit le titre de la page, l'action principale de l'écran, le **sélecteur de période/cycle** (absent sur les pages « à date » comme *Patrimoine*, *Objectif*, *Clôture* ou *Calendrier*) et le **menu universel « Nouveau + »** donnant accès aux 5 créations rapides (*Dépense, Entrée, Projet, Tâche, Objectif*), l'action la plus proche de l'étape courante remontant automatiquement en tête.
- **La barre d'onglets et le bandeau permanent de clôture** assurent la circulation intra-famille et maintiennent visible sur chaque page l'état d'un cycle terminé attendant sa clôture.
- **Le rail droit standardisé en 5 modules** présente toujours dans le même ordre : `1. Priorité` (alerte ou point saillant de la page), `2. Autres actions`, `3. Affiner` (filtres, recherche, regroupements, hypothèses de simulation), `4. Créer` (les 5 créations rapides) et `5. Aller vers` (les 2 ponts chiffrés reliant l'étape ouverte aux deux autres grands pôles).
- **La couche superposée (`couche-superposee`)** centralise les modales `<dialog>` et le toast de confirmation qui annonce aussi en temps réel la résolution d'un point de clôture.

### 2.3 Niveau 3 — Les surfaces intra-écran (`S6`)
L'écran proprement dit assemble un nombre restreint de motifs : volets segmentés (ex. *Registre / Plafonds / Postes* dans *Mouvements*), cartes de synthèse, tableaux ou kanbans interactifs, jauges et courbes cliquables, et accordéons dépliables.

---

## 3. Grammaire standard de l'Émetteur UI : « qui parle où » (`S6 → S5 → S4`)

Pour relier proprement chaque geste utilisateur au goulet `CHUB` et permettre à la Zone Tampon (et, à terme, à `CHUB` lui-même) d'adapter le routage et le comportement de retour sans règles ad hoc par page, chaque interaction est qualifiée par un **descripteur d'Émetteur canonique**.

### 3.1 Structure du descripteur canonique
Tout émetteur se décrit toujours selon cinq champs stables :
- **`interface` (`S6`)** : l'habitacle actif (`mon-projet-de-vie` `id = 2`, `famille` `3`, `financement` `4`, `programme` `5`, `exploitation` `6`, `forge` `7`, ou toute future interface `id = 8..N`).
- **`page` (`S5`)** : l'identifiant neutre de page sémantique (parmi les 19 `SEMANTIC_PAGES`) ou de fiche paramétrée (projet, poste, ligne, tâche).
- **`emplacement` (`S6`)** : la zone exacte d'origine (`coquille`, `bandeau`, `barre-titre`, `onglets`, `ecran`, `rail-droit:<module>`, ou `modale`).
- **`nature` (`S6`)** : la nature technique du composant qui émet l'intention, choisie dans une liste fermée de **8 natures**.
- **`contexte` (optionnel)** : le complément de situation quand il conditionne le traitement (volet actif, portée `scope`, mode aperçu, identifiant de ligne ou de tâche ciblé).

### 3.2 Les 8 natures fermées d'émetteurs
1. **`declencheur-cadre`** : émet les lectures d'hydratation au montage, au changement de période ou sur signal SSE, ainsi que l'ouverture silencieuse d'un cycle calendaire non encore matérialisé (`CHUB.CYCLE.OUVRIR`). Retour silencieux sans toast, avec rétention des classes `4a`–`4e` en Zone Tampon.
2. **`selecteur-contexte`** : traduit tout changement de période, de portée (`principal`, `life-with-projects`, `consolidated`), de volet ou de filtre (`rail-droit:affiner`) en relecture ciblée synchronisée avec l'URL, sans aucune écriture serveur.
3. **`apercu-temps-reel`** : envoie les simulations sans écriture (débouncées à la frappe dans un formulaire ou pilotées par les curseurs de projection patrimoniale) et restitue immédiatement l'avant/après et les alertes `4f` sans jamais déclencher de SSE.
4. **`geste-rapide-1clic`** : exécute une mutation immédiate depuis une ligne ou une carte (*Payé*, *Reçu*, *Libérer la part*, *Reporter d'un an*, changement de statut kanban). Si le retour `4f` signale un dépassement de plafond ou un besoin d'autorisation, le Tampon bascule automatiquement en confirmation en 2 temps ou ouvre la fiche complète.
5. **`jauge-interactive`** : transforme un clic direct sur une visualisation chiffrée (plafond dans le Registre, enveloppe sur une carte projet, part sur une tâche) en modale pré-remplie ciblée suivie d'un rafraîchissement local.
6. **`formulaire-modal`** : porte les saisies structurées complètes (`+`, fiche de ligne, projet, tâche, objectif, décision), encadrées par l'idempotence (`requestKey`), la concurrence optimiste (`expectedRevision`), la validation champ par champ (`4f`) et le toast de confirmation.
7. **`edition-lot-inline`** : gère les écrans d'édition groupée dans la page (*Budget récurrent*, *Réglages du cycle*, *Cap et projection*, *Postes*) avec suivi d'état modifié (`dirty`) et gestion explicite des conflits de révision (`409 STALE_VERSION`).
8. **`arbitrage-cloture`** : gouverne les gestes de validation et de report du parcours de clôture ainsi que la finalisation irréversible, conditionnée par la capacité `canClose` (`4c`) et la concordance exacte du résultat prévu (`expectedResultCents`).

---

## 4. Organisation fonctionnelle des écrans & réservoir des capacités (`S6` / `N3`)

### 4.1 Logique d'enchaînement des écrans dans « Mon projet de vie »
Les écrans de *Mon projet de vie* couvrent six moments de décision complémentaires, chacun s'appuyant sur un sous-ensemble dédié des 94 demandes du cœur `BPM` :
- **Piloter son quotidien (`home`)** : situer le cycle courant, repérer la prochaine étape prioritaire calculée par le serveur et pointer les échéances urgentes.
- **Poser le socle structurel (`budget`)** : maintenir en lot les revenus et charges récurrents qui définissent l'équilibre naturel d'un mois type.
- **Vivre le cycle (`mouvements`, `calendrier`, `taches`)** : filtrer et pointer le grand livre, ajuster les plafonds de vigilance au contact du réel, personnaliser ses postes, suivre son agenda et faire avancer ses tâches.
- **Mener ses projets (`projets`, `project`, `financement`)** : allouer les enveloppes (cycle ou patrimoine), ventiler les parts de tâches, arbitrer demandes, dépassements et retours, ou abandonner un projet en récupérant le non-consommé.
- **Clôturer et relire (`cloture`, `cloture-reglages`, `bilans`)** : solder ou reporter chaque point ouvert, capitaliser le résultat réel au patrimoine et consulter l'historique figé en Live-or-Frozen.
- **Construire sa trajectoire (`patrimoine`, `objectif`, `echeances-objectifs`)** : relier l'épargne de chaque cycle à l'accumulation long terme et vérifier la couverture des grands objectifs datés.

### 4.2 Le réservoir des 16 capacités Back-Office prêtes hors MPV
En parallèle des 75 demandes déjà exposées dans *Mon projet de vie*, le back-office `BPM` met immédiatement à disposition **16 capacités opérationnelles** qui constituent un vivier directement activable pour de futures versions de MPV ou une nouvelle interface :
- **16 capacités prêtes en back-office seul (`mon-projet-de-vie-bo`)** : l'initialisation/préparation atomique (`PREPARATION.LIRE`, `PREPARER`, `DEMARRAGE.EXECUTER`), l'horloge et la pagination temporelle (`HORLOGE.LIRE`, `PERIODES.LISTER`, `PERIODE_PAR_DATE.LIRE`), 6 vues analytiques fines (impact comparé par budget `IMPACT_BUDGETS.LIRE`, revenus dédiés, échéances dues, récurrences brutes, revue causale des dépassements de plafonds `PLAFONDS.REVUE.LIRE`, provisions mensuelles d'objectifs `OBJECTIFS.PROVISIONS.LIRE`), ainsi que la clôture directe et les branches projet rapides.

---

# Annexes

## Annexe A — Synthèse des six interfaces actives (`M_interfaces`)

| Interface | `id` | Rôle | Statut Bible / Jambe | Découpage mental |
| --- | :-: | --- | --- | --- |
| `mon-projet-de-vie` | `2` | `standard` (repli garanti) | Fil conducteur vie quotidienne (`BPM` · Jambe 1) | 3 rubriques menu + 5 étapes bandeau + volets dans *Mouvements* |
| `famille` | `3` | `specifique` | Budget Famille sur partition partagée (Jambe 1) | Budget commun, comptes du foyer, projets et décisions partagées |
| `financement` | `4` | `specifique` | Vitrine Moteur Financement `F_` (Option 3A `:3440`) | Organes `F1`–`F9`, pistons et gestion des enveloppes du compte |
| `programme` | `5` | `specifique` | Pilotage Programme Exploitation (Jambe 2) | Livrables L0–L4, tickets/incidents, base de connaissance, MCO |
| `maintenance`, `mco`, `supervision` | `6`, `10`, `11` | `specifique` | Familles d'outils (Jambe 2) | Instances et catalogue ; sauvegardes 3-2-1, runbooks `I-01..I-12` ; métriques & SLO |
| `forge` | `7` | `specifique` | Forge Forecast (Jambe 2) | Atelier de création d'applications `N3`, lignes `N2`, manuel & 2IAM |

*(L'ancienne interface `bpm-astra` — ancien `id = 1` — a été supprimée.)*

## Annexe B — Matrice des 8 natures d'Émetteurs UI

| # | Nature technique | Flux entrant (`S6 → S4`) | Comportement retour (`S4 → S5 → S6`) |
| :-: | --- | --- | --- |
| 1 | `declencheur-cadre` | Lectures montage/SSE + `CYCLE.OUVRIR` | Hydratation Classe `1`, rétention `4a`–`4e`, 0 toast |
| 2 | `selecteur-contexte` | Période, `scope`, volet, filtres | Relecture ciblée + sync URL, 0 écriture |
| 3 | `apercu-temps-reel` | Simulations `A4` / `PROJECTION` | Avant/après + alertes `4f`, 0 écriture, 0 SSE |
| 4 | `geste-rapide-1clic` | Mutation directe sur ligne/carte | Mutation ou confirmation 2 temps si `4f` |
| 5 | `jauge-interactive` | Clic sur jauge plafond/enveloppe/part | Modale ciblée pré-remplie + rafraîchissement local |
| 6 | `formulaire-modal` | Saisie structurée en `<dialog>` | Classe `3` (`requestKey`/`expectedRevision`), validation `4f`, toast, SSE |
| 7 | `edition-lot-inline` | Édition groupée dans l'écran | Sauvegarde unitaire/lot, suivi `dirty`, gestion `409 STALE_VERSION` |
| 8 | `arbitrage-cloture` | Report, résolution sur place, finalisation | Garde `canClose` (`4c`), `expectedResultCents`, levée du verrou |

## Annexe C — Carte synthétique des écrans « Mon projet de vie »

| Étape / Rubrique MPV | Page sémantique (`S5`) | Écran MPV | Émetteurs dominants | Demandes `CHUB` clés |
| --- | --- | --- | --- | --- |
| 0 · Mon quotidien | `home` | Mon quotidien | `declencheur-cadre`, `geste-rapide-1clic`, `formulaire-modal` | `PILOTAGE.GESTION_VIE.LIRE`, `OPERATION.REGLER`, `RECURRENCE.REGLER_ECHEANCE` |
| 1 · Préparer | `budget` | Budget récurrent | `edition-lot-inline`, `formulaire-modal` | `BUDGET.TYPE.LIRE`, `ENTREE.CREER`, `RECURRENCE.{MODIFIER,ANNULER}` |
| 2 · Vivre | `mouvements` | Mouvements : 3 volets (Registre / Plafonds / Postes) | `selecteur-contexte`, `geste-rapide-1clic`, `jauge-interactive`, `formulaire-modal`, `edition-lot-inline` | `MOUVEMENTS.{REGISTRE,LIGNE.DETAIL}`, `PLAFONDS.*`, `POSTES.*`, `OPERATION.*`, `RECURRENCE.*` |
| 2 · Vivre | `calendrier` | Calendrier | `selecteur-contexte` | Service transverse `N2 calendar` ([Tome 3](./Tome3-DOCUMENTATION-CHUB-CANAL-ET-SERVICES-SOCLE.md)) |
| 2 · Vivre | `taches` | Tâches | `geste-rapide-1clic`, `jauge-interactive`, `formulaire-modal` | `TACHES.*`, `TACHE.PART.*` + `N1 core` |
| 3 · Projets | `projets`, `project`, `financement` | Projets de la vie, Fiche/Budget/Tâches, Règlements par cycle | `jauge-interactive`, `formulaire-modal`, `geste-rapide-1clic` | `PROJETS.*`, `PROJET.*`, `TACHE.*`, `MOUVEMENTS.{FLUX_PROJETS,REGLEMENTS_PAR_CYCLE}` |
| 4 · Clôturer | `cloture`, `cloture-reglages`, `bilans` | Clôture du cycle, Réglages du cycle, Bilans | `arbitrage-cloture`, `edition-lot-inline`, `formulaire-modal` | `CLOTURE.*`, `CLOTURES.LISTER`, `BILANS.*`, `CYCLE.CONFIGURER` |
| 5 · Patrimoine | `patrimoine`, `objectif`, `echeances-objectifs` | Patrimoine, Objectif & projection, Objectifs datés | `apercu-temps-reel`, `edition-lot-inline`, `formulaire-modal`, `geste-rapide-1clic` | `PILOTAGE.SYNTHESE.LIRE`, `MOUVEMENTS.HISTORIQUE.LIRE`, `PROJECTION.CALCULER`, `VISION.MODIFIER`, `PATRIMOINE.MODIFIER`, `OBJECTIFS.*` |
