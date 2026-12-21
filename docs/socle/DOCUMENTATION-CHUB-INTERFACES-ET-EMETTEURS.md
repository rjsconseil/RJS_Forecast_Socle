# Bible `CHUB` — Tome 1 : Interfaces, Emplacements & Émetteurs UI (`S6 → S5 → S4`)

> **Statut** : Ossature normative (Série A · Tome 1/9) — Complément de [DOCUMENTATION-CHUB.md](./DOCUMENTATION-CHUB.md) (Socle `00`).
> **Strates couvertes** : **`S6` Interfaces actives** (`Mon projet de vie`, `BPM-Astra`) → **`S5` Coquille neutre & Zone Tampon** → **`S4` Goulet `CHUB`**.
> **Règle de lecture** : ce document pose l'ossature pure (surfaces, emplacements, grammaire standard de *« qui parle où »*, carte des écrans et réservoir des capacités prêtes), sans dupliquer le contrat technique des 85 demandes du Socle `00`.

---

## 1. Positionnement des deux interfaces de référence (`S6`)

| Interface (`M_interfaces`) | Rôle officiel | Statut dans la Bible | Découpage mental |
| --- | --- | --- | --- |
| **`id = 2` · `mon-projet-de-vie`** | `specifique` (active) | **Fil conducteur principal** : oriente les capacités du socle vers la vie quotidienne. | Double ordre : **3 rubriques menu** (*Quotidien*, *Mes projets*, *Cycles*) + **5 étapes de parcours** (*1. Préparer → 5. Faire grandir mon patrimoine*) ; Plafonds & Postes intégrés en volets dans *Mouvements*. |
| **`id = 1` · `bpm-astra`** | `standard` (repli garanti) | **Démonstration de l'existant** : vitrine exhaustive des capacités back-office exposées. | **5 parties** strictement alignées sur `shared/sections.json` (*Mon quotidien*, *Mes projets*, *Mon budget*, *Patrimoine*, *Cycles*). |

---

## 2. Ossature spatiale en 3 niveaux emboîtés (`S5` / `S6`)

| Niveau | Zone / Emplacement canonique | Rôle d'interaction | Strate productrice |
| --- | --- | --- | :---: |
| **Niveau 1 · Coquille globale (`app.html`)** | `sidebar` (menu principal, épingles, Réglages, profil/thème) | Navigation globale, changement de profil, accès administration | `S5` / `N0` / `N2` |
| | `topbar` (fil d'Ariane, `⌘K`, épingle, `⚙` réglages page, date) | Contexte courant, recherche transversale, accès direct réglages | `S5` / `N0` |
| | `journey-dock` (`<rjs-journey>`, dock *Poursuivre*, bandeaux globaux) | Historique de session, alertes globales, liens voisins | `S5` |
| **Niveau 2 · Cadre Forecast (`MpvCadre` / `AstraPartFrame`)** | `bandeau-etape` | Identité d'étape/partie + progression du parcours | `S6` |
| | `barre-titre` (`H1`, slot action principale, sélecteur de période `[`/`]`, menu `+`) | Ciblage temporel (`period`) + 5 créations rapides (`D/E/P/T/O`) | `S6` / `S5` |
| | `barre-onglets` + `bandeau-cloture` | Navigation intra-famille + alerte permanente si cycle terminé non clos | `S6` / `S4` |
| | `rail-droit` (**5 modules fixes**) : `1. Priorité` · `2. Autres actions` · `3. Affiner` · `4. Créer` · `5. Aller vers` (2 ponts chiffrés) | Pilotage latéral standardisé sur chaque écran (alertes, filtres, créations, navigation chiffrée) | `S6` / `S4` |
| | `couche-superposee` (modales `<dialog>`, toast 6 s) | Captures globales (`?entry=new`, `?editProject=new`, `?editTask=new`) et retours d'exécution | `S5` / `S6` |
| **Niveau 3 · Intra-écran** | `volets` · `cartes` · `tableaux/kanban` · `jauges/courbes` · `accordéons` | Restitution Classe `1` et déclenchement d'émetteurs locaux | `S6` |

---

## 3. Grammaire standard de l'Émetteur UI (« qui parle où ») (`S6 → S5 → S4`)

Pour que la Zone Tampon et `CHUB` interprètent de manière uniforme tout geste entrant et adaptent le retour (toast, rafraîchissement partiel, confirmation 2 temps, navigation), chaque appel issu de l'interface est caractérisé par un **descripteur d'Émetteur canonique** :

```text
Émetteur = {
  interface   : "mon-projet-de-vie" | "bpm-astra" | "<future-interface>",   // S6
  page        : "<SEMANTIC_PAGE | fiche>",                                   // S5 (19 pages + 4 fiches)
  emplacement : "coquille" | "bandeau" | "barre-titre" | "onglets"
              | "ecran" | "rail-droit:<module>" | "modale",                  // S6
  nature      : <NatureEmetteur>,                                            // Liste fermée (8 natures)
  contexte?   : "<scope / volet / id-cible / mode-apercu>"                   // Optionnel selon besoin
}
```

### Les 8 natures fermées d'émetteurs (`NatureEmetteur`)

| # | Nature technique | Comportement d'entrée (`S6 → S4`) | Traitement retour attendu (`S4 → S5 → S6`) |
| :-: | --- | --- | --- |
| 1 | **`declencheur-cadre`** | Lecture au montage/changement de période/SSE + ouverture silencieuse de cycle (`CYCLE.OUVRIR`) | Hydratation Classe `1`, rétention `4a`–`4e`, bandeau clôture, 0 toast |
| 2 | **`selecteur-contexte`** | Changement de période (`[ / ]`), portée (`scope`), volet (`?volet=`) ou filtre (`rail-droit:affiner`) | Relecture ciblée + synchronisation URL (`bpmQueryState`), 0 écriture |
| 3 | **`apercu-temps-reel`** | Simulation sur brouillon à la frappe (350 ms) ou curseur de projection (`preview` / `GET projection`) | Projection avant/après + alertes `4f`, **0 écriture, 0 SSE** |
| 4 | **`geste-rapide-1clic`** | Action directe sur ligne/carte (*Payé*, *Reçu*, *Libérer part*, *Reporter d'un an*, drag & drop statut) | Mutation immédiate ; si `4f` (`capAlerts` / `OVERRUN`), bascule en confirmation 2 temps ou ouverture fiche |
| 5 | **`jauge-interactive`** | Clic/curseur direct sur jauge (Plafond depuis Registre MPV, Enveloppe sur carte projet, Part sur tâche) | Modale dédiée pré-remplie → mutation + rafraîchissement local |
| 6 | **`formulaire-modal`** | Saisie structurée en `<dialog>` (`+`, `D/E/P/T/O`, fiche ligne, projet, tâche, objectif, décision) | Validation champ `4f`, gestion `requestKey`/`expectedRevision` (`4a`/`3`), fermeture + toast + SSE |
| 7 | **`edition-lot-inline`** | Édition groupée dans la page (*Budget récurrent*, *Réglages du cycle*, *Cap & projection*, *Postes*) | Sauvegarde unitaire ou groupée avec suivi d'état sale (`dirty`) et gestion `409 STALE_VERSION` |
| 8 | **`arbitrage-cloture`** | Décision de report / résolution sur place / finalisation irréversible (`Clôture du cycle`) | Contrôle `canClose` (`4c`), `expectedResultCents`, gel `M_snapshots`, levée du bandeau verrou |

---

## 4. Ossature des écrans (`MPV` fil conducteur · `Astra` vitrine)

| Étape / Rubrique MPV | Page sémantique (`S5`) | Écran MPV (et pendant Astra) | Émetteurs principaux | Demandes `CHUB` majeures (`S4`) | Décision / plus-value utilisateur |
| --- | --- | --- | --- | --- | --- |
| **0 · Mon quotidien** | `home` | **Mon quotidien** *(Astra : Mon projet de vie)* | `declencheur-cadre`, `geste-rapide-1clic`, `formulaire-modal` | `PILOTAGE.GESTION_VIE.LIRE`, `OPERATION.REGLER`, `RECURRENCE.REGLER_ECHEANCE` | Voir où en est le cycle, quelle est la prochaine étape et pointer les urgences |
| **1 · Préparer** | `budget` | **Budget récurrent** | `edition-lot-inline`, `formulaire-modal` | `BUDGET.TYPE.LIRE`, `ENTREE.CREER`, `RECURRENCE.MODIFIER`, `RECURRENCE.ANNULER` | Poser et maintenir le socle structurel mensuel sans casser le pointé |
| **2 · Vivre** | `mouvements` | **Mouvements** — 3 volets : *Registre*, *Plafonds*, *Postes et sources* + *Détail poste* *(Astra : pages séparées)* | `selecteur-contexte`, `geste-rapide-1clic`, `jauge-interactive`, `formulaire-modal`, `edition-lot-inline` | `MOUVEMENTS.REGISTRE.LIRE`, `MOUVEMENTS.LIGNE.DETAIL`, `PLAFONDS.LIRE`, `PLAFONDS.DEFINIR`, `POSTES.*`, `OPERATION.*`, `RECURRENCE.*` | Vivre le grand livre, pointer, ajuster les plafonds au contact du réel |
| **2 · Vivre** | `calendrier` | **Calendrier** | `selecteur-contexte` | *(Service transverse `N2 calendar` — voir [Tome 3](./DOCUMENTATION-CHUB-CANAL-ET-SERVICES-SOCLE.md))* | Projeter dans le temps échéances, fins de cycle, tâches et objectifs |
| **2 · Vivre** | `taches` | **Tâches** *(Astra : dans Mes projets)* | `geste-rapide-1clic`, `jauge-interactive`, `formulaire-modal` | `TACHES.VUE_ENSEMBLE.LIRE`, `TACHES.CREER`, `TACHE.PART.*` *(+ `N1 core` statut/attache)* | Capturer vite, faire avancer les tâches et suivre leurs jauges temps/argent |
| **3 · Projets** | `projets` + fiche `project` + `financement` | **Projets de la vie**, **Fiche / Budget / Tâches projet**, **Règlements par cycle** | `jauge-interactive`, `formulaire-modal`, `geste-rapide-1clic` | `PROJETS.*`, `PROJET.*`, `TACHE.*`, `MOUVEMENTS.REGLEMENTS_PAR_CYCLE.LIRE`, `MOUVEMENTS.FLUX_PROJETS.LIRE` | Doter un projet, ventiler aux tâches, arbitrer dépassements/retours ou abandonner proprement |
| **4 · Clôturer** | `cloture`, `cloture-reglages`, `bilans` | **Clôture du cycle**, **Réglages du cycle** *(Astra : Ancrage)*, **Bilans** | `arbitrage-cloture`, `edition-lot-inline`, `formulaire-modal` | `CLOTURE.*`, `CLOTURES.LISTER`, `BILANS.*`, `CYCLE.CONFIGURER` | Valider la cohérence, reporter l'ouvert, capitaliser le résultat réel et relire l'historique figé |
| **5 · Patrimoine** | `patrimoine`, `objectif`, `echeances-objectifs` | **Patrimoine**, **Objectif et projection**, **Objectifs datés** | `apercu-temps-reel`, `edition-lot-inline`, `formulaire-modal`, `geste-rapide-1clic` | `PILOTAGE.SYNTHESE.LIRE`, `MOUVEMENTS.HISTORIQUE.LIRE`, `PROJECTION.CALCULER`, `VISION.MODIFIER`, `PATRIMOINE.MODIFIER`, `OBJECTIFS.*` | Relier l'épargne du cycle à la trajectoire long terme et vérifier la couverture des projets de vie |

---

## 5. Réservoir des 22 capacités Back-Office prêtes hors MPV (`S4` / `N3`)

Ces 22 demandes sont déjà câblées dans `CHUB_CATALOGUE` et immédiatement mobilisables pour toute évolution d'interface (notamment MPV), sans aucun développement back-office :

- **Déjà démontrées dans Astra (`5`)** : `PILOTAGE.METEO.LIRE` (bulletin 4 temps / 15 signaux / tendances), `PILOTAGE.DIRECTIVES.LIRE` (reste à dépenser / semaine), `PILOTAGE.PERSPECTIVE_TRESORERIE.LIRE` (cash-flow glissant 1–12 cycles), `VISION.MODIFIER` (hypothèses complètes directes), `PATRIMOINE.MODIFIER` (objectif direct).
- **Disponibles en Back-Office `BPM` seul (`17`)** :
  - *Initialisation atomique (`3`)* : `COMPOSITION.PREPARATION.LIRE`, `COMPOSITION.PREPARER`, `DEMARRAGE.EXECUTER`.
  - *Temps & navigation (`3`)* : `CYCLE.HORLOGE.LIRE`, `CYCLE.PERIODES.LISTER`, `CYCLE.PERIODE_PAR_DATE.LIRE`.
  - *Analyses & explications (`7`)* : `PILOTAGE.CHIFFRE.LIRE` (provenance d'une des 36 métriques), `PILOTAGE.IMPACT_BUDGETS.LIRE`, `MOUVEMENTS.REVENUS.LIRE`, `MOUVEMENTS.ECHEANCES_DUES.LIRE`, `BUDGET.RECURRENCES.LISTER`, `PLAFONDS.REVUE.LIRE` (analyse causale des dépassements), `OBJECTIFS.PROVISIONS.LIRE` (provisions mensuelles indexées inflation).
  - *Clôture & branches (`4`)* : `CLOTURE.APERCU.LIRE`, `CLOTURE.DIRECTE.EXECUTER`, `PROJETS.BRANCHES_VIE.LISTER`, `PROJETS.BRANCHE_VIE.CREER`.
