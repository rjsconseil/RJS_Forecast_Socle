---
titre: Guide Détaillé des Étapes 0, 1 et 2 (Quotidien, Budget & Vie du Cycle)
courant: Étapes 0, 1 & 2
chapeau: Mode d’emploi complet des neuf premiers écrans du parcours BPM — Mon quotidien, Prévisions, Budget récurrent, Mouvements, Plafonds, Postes, Détail poste, Calendrier et Tâches — avec toutes leurs clés PF-J1A-*, séquences 2IAM et demandes CHUB exactes du code.
---
## Étape 0 · Mon quotidien & Prévisions

### Écran `mpv-quotidien` — Mon quotidien (`PF-J1A-0546` · `N3BPM01END / #1`)

Point d’entrée racine (`/mon-projet-de-vie`, composant `mpv-quotidien.page.html`), **Mon quotidien** donne en un coup d’œil l’état de santé du cycle en cours, les échéances imminentes à confirmer et la prochaine action recommandée par le moteur.

- **Pour l’utilisateur** : vérifier le solde prévisionnel du mois, cliquer sur « Aller à la prochaine étape » (`N3BPM202ANDNAV_MPV_PROCHAINE_ETAPE / #21`) ou « Régler les échéances » (`N3BPM212ANDNAV_MPV_REGLER_ECHEANCES / #22`), ou déclencher une saisie rapide depuis le bouton *Nouveau* du cadre (`#14 → #19 / #20`).
- **Pour l’IA (`2IAM`)** : lire la synthèse consolidée via `CHUB.PILOTAGE.SYNTHESE.LIRE` (`PF-J1A-0135` · `N2BPM01ANDBACK_MPV_SYNTHESE / #44`, `entree: {}`) ou le tableau de bord complet via `CHUB.PILOTAGE.TABLEAU_BORD.LIRE` (`PF-J1A-0136` · `N2BPM81ANDBACK_MPV_TABLEAU_BORD / #95`, `entree: {}`). Une saisie rapide exécute `CHUB.ENTREE.CREER` (`PF-J1A-0101` · `#19` / `#20`).

### Écran `mpv-previsions` — Prévisions & Météo (`PF-J1A-0542` · `N3BPM11END / #2`)

Accessible par `/mon-projet-de-vie/previsions`, cet écran assemble les trois instruments d’anticipation de BPM :
1. **La Météo consolidée 3 sections** (`PF-J1A-0133` · `N3BPM222ANDZONE_MPV_METEO / #23` → `CHUB.PILOTAGE.METEO.LIRE`, `entree: {}`) : diagnostic immédiat du cycle, des projets et de la trajectoire patrimoniale ;
2. **La Perspective de trésorerie multi-cycles** (`PF-J1A-0134` · `N3BPM242ANDZONE_MPV_TRESORERIE / #25` → `CHUB.PILOTAGE.PERSPECTIVE_TRESORERIE.LIRE`, `entree: { "cycles": 6 }`) pilotée par le sélecteur d’horizon `3 / 6 / 12` (`N3BPM232ANDCHAMP_MPV_HORIZON_CYCLES / #24`) ;
3. **Les Directives d’épargne** (`PF-J1A-0130` · `N3BPM262ANDZONE_MPV_DIRECTIVES / #27` → `CHUB.PILOTAGE.DIRECTIVES.LIRE`, `entree: {}`) et le raccourci vers l’objectif patrimonial (`N3BPM252ANDNAV_MPV_REGLER_OBJECTIF / #26` → `mpv-objectif`).

## Étape 1 · Préparer le cycle (`mpv-budget` · `PF-J1A-0530` · `N3BPM21END / #3`)

Sur `/mon-projet-de-vie/budget` (`mpv-budget.page.html`), l’utilisateur construit son **budget type récurrent** (salaires, loyers, abonnements, assurances) qui sert de squelette à chaque nouveau cycle :

| Clé Pivot | Seq | ID `2IAM` | Action / Rôle | Demande `CHUB` exacte |
| :---: | :---: | :--- | :--- | :--- |
| `PF-J1A-0084` | **#28 / #48** | `N3BPM272ANDACT_MPV_BUDGET_ACTION_PRIMAIRE` / `N2BPM41ANDBACK_MPV_BUDGET_TYPE` | Charger le budget type complet | `CHUB.BUDGET.TYPE.LIRE` (`{}`) |
| `PF-J1A-0101` | **#29 / #30** | `N3BPM282ANDACT_MPV_AJOUTER_ENTREE_REC` / `N3BPM292ANDACT_MPV_AJOUTER_DEPENSE_REC` | Créer une entrée ou dépense récurrente | `CHUB.ENTREE.CREER` (`cadence: "monthly"`) |
| `PF-J1A-0102` | **#49** | `N2BPM51ANDBACK_MPV_SIMULER_OPERATION` | Simuler l’impact d’une opération **sans écriture** | `CHUB.MOUVEMENTS.APERCU.SIMULER` |
| `PF-J1A-0162` | **#100** | `N2BPM132ANDBACK_MPV_REGLER_RECURRENCE` | Confirmer / régler une échéance récurrente | `CHUB.RECURRENCE.REGLER_ECHEANCE` |
| `PF-J1A-0530` | **#31 / #32** | `N3BPM302ANDNAV_MPV_VERIFIER_ECHEANCES` / `N3BPM312ANDNAV_MPV_FIXER_PLAFONDS` | Basculer vers les échéances ou les plafonds | Navigation Classe A |

## Étape 2 · Vivre le cycle (6 écrans opérationnels)

### Mouvements & Import bancaire (`mpv-mouvements` · `PF-J1A-0535` · `N3BPM432END / #52`)

Registre exhaustif des flux du cycle actif (`/mon-projet-de-vie/mouvements`, `mpv-mouvements.page.ts`, `vues/expenses.html`, `ui/bank-import-dialog.html`, `ui/operation-editor.html`). Le sélecteur d’onglets (`N3BPM522ANDNAV_MPV_VOLET_MOUVEMENTS / #61`) bascule entre *Registre*, *Plafonds* et *Postes*.
- **Lecture, recherche & cycle de vie des opérations** : lire le registre (`CHUB.MOUVEMENTS.REGISTRE.LIRE` · `PF-J1A-0109` · `N2BPM91ANDBACK_MPV_REGISTRE / #96`), réinitialiser les filtres (`#64`), revoir les plafonds dépassés (`#65`), saisir/enregistrer une opération (`N3BPM532ANDACT_MPV_SAISIR_OPERATION / #62` → `CHUB.ENTREE.CREER` · `PF-J1A-0101`), modifier (`CHUB.OPERATION.MODIFIER` · `PF-J1A-0119` · `#97`, `expectedRevision` requis), régler/valider (`CHUB.OPERATION.REGLER` · `PF-J1A-0120` · `#98`) ou annuler logiquement (`CHUB.OPERATION.ANNULER` · `PF-J1A-0117` · `#99`) ;
- **Éditeur d’opération (`ui/operation-editor.html` · `PF-J1A-0498`)** : bascule ponctuelle/récurrente (`CHAMP_MPV_CADENCE_OPERATION / #92`), montant en euros (`CHAMP_MPV_MONTANT_OPERATION / #93`) et choix du poste `costCenterRef` (`CHAMP_MPV_POSTE_OPERATION / #94`) ;
- **Import bancaire CSV / OFX (`ui/bank-import-dialog.html`)** : ouvrir la fenêtre d’import (`N3BPM542ANDNAV_MPV_IMPORT_BANCAIRE / #63`), analyser le relevé sans écriture (`N3BPM812ANDACT_MPV_ANALYSER_IMPORT / #90` → `CHUB.MOUVEMENTS.IMPORT.APERCEVOIR` · `PF-J1A-0106`) puis exécuter l’import atomique (`N3BPM822ANDACT_MPV_EXECUTER_IMPORT / #91` → `CHUB.MOUVEMENTS.IMPORT.EXECUTER` · `PF-J1A-0107`, `requestKey` requis).

### Plafonds, Postes & Détail d’un poste (`#53`, `#54`, `#55`)

- **Plafonds (`mpv-plafonds` · `PF-J1A-0539` · `N3BPM442END / #53`)** : lire les jauges (`CHUB.PLAFONDS.LIRE` · `PF-J1A-0139` · `N2BPM21ANDBACK_MPV_PLAFONDS / #46`), simuler un ajustement (`CHUB.PLAFONDS.APERCU.SIMULER` · `PF-J1A-0137` · `N2BPM61ANDBACK_MPV_SIMULER_PLAFONDS / #50`), fixer/modifier ou retirer (`null`) un plafond (`CHUB.PLAFONDS.DEFINIR` · `PF-J1A-0138` · `N3BPM572ANDACT_MPV_FIXER_PLAFOND / #66`) ou ajouter un poste (`N3BPM582ANDNAV_MPV_AJOUTER_POSTE_PLAFOND / #67`) ;
- **Postes et sources (`mpv-postes` · `PF-J1A-0541` · `N3BPM452END / #54`)** : lire le catalogue standards `std:*` et personnels `pers:*` (`CHUB.POSTES.CATALOGUE.LIRE` · `PF-J1A-0141` · `#69` front & `#101` back), saisir le nom (`#70`) et le sens `charge|income` (`#71`), créer un poste personnel (`CHUB.POSTES.CREER` · `PF-J1A-0142` · `N3BPM592ANDACT_MPV_CREER_POSTE / #68`), ou basculer vers les plafonds (`#72`) ;
- **Détail d’un poste (`mpv-poste` · `PF-J1A-0540` · `N3BPM462END / #55`)** : drill-down détaillé sur tous les mouvements et le plafond d’un poste donné (`vues/center.ts` → `CHUB.POSTES.DETAIL.LIRE` · `PF-J1A-0143`).

### Calendrier budgétaire & Tâches (`#56`, `#57`)

- **Calendrier (`mpv-calendrier` · `PF-J1A-0532` · `N3BPM472END / #56`)** : intègre le moteur Calendrier N2 partagé (`web/src/app/calendar/calendar.page.ts`) alimenté par `CHUB.CALENDRIER.LIRE`, `CHUB.CALENDRIER.LISTER`, `CHUB.CALENDRIER.APERCU.SIMULER`, `CHUB.CALENDRIER.FORMATS.MODIFIER` et `CHUB.CALENDRIER.PREFERENCES.MODIFIER` ;
- **Tâches par statut (`mpv-taches` · `PF-J1A-0549` · `N3BPM482END / #57`)** : liste toutes les tâches libres et de projets (`CHUB.TACHES.VUE_ENSEMBLE.LIRE` · `PF-J1A-0170` · `N2BPM172ANDBACK_MPV_TACHES_LIRE / #104`) et crée une tâche (`CHUB.TACHES.CREER` · `PF-J1A-0169` · `N2BPM182ANDBACK_MPV_CREER_TACHE / #105`, `requestKey` requis).
