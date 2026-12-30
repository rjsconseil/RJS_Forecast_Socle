---
titre: Guide Détaillé des Étapes 3, 4 et 5 (Projets, Clôture & Patrimoine)
courant: Étapes 3, 4 & 5
chapeau: Mode d’emploi complet des neuf écrans de construction long terme — Projets de la vie, Fiche projet, Règlements, Clôture séquentielle, Réglages du cycle, Bilans, Patrimoine, Actifs, Objectif & Projection et Objectifs datés — aligné 100 % sur le code.
---
## Étape 3 · Mener mes projets de la vie (`#8`, `#60`, `#59`)

### Liste des projets (`mpv-projets` · `PF-J1A-0545` · `N3BPM71END / #8`)

Sur `/mon-projet-de-vie/projets` (`mpv-projets.page.ts`), l’utilisateur organise ses grands projets personnels (travaux, véhicule, voyage, création, études) avec leur source de financement (`cycle` ou `patrimoine`) :
- **Lister & créer** : lire la vue d’ensemble des projets, enveloppes et avancements (`CHUB.PROJETS.VUE_ENSEMBLE.LIRE` · `PF-J1A-0158` · `N2BPM11ANDBACK_MPV_PROJETS / #45`, `entree: {}`) et créer un projet de la vie (`CHUB.PROJETS.CREER` · `PF-J1A-0156` · `N2BPM152ANDBACK_MPV_CREER_PROJET / #102`, `requestKey` requis) ;
- **Capacités complémentaires sur cet écran** : adopter un projet noyau (`CHUB.PROJETS.ADOPTER_NOYAU`), régler les règles de coût (`CHUB.PROJET.REGLES_COUT.MODIFIER`) et gérer demandes/dépassements (`CHUB.PROJET.DEPASSEMENT.*`, `CHUB.TACHE.BUDGET.*`).

### Fiche du projet (`mpv-projet` · `PF-J1A-0544` · `N3BPM512END / #60`) & Règlements (`mpv-reglements` · `PF-J1A-0548` · `N3BPM502END / #59`)

La fiche détaillée `/mon-projet-de-vie/projets/:id` (`mpv-projet.page.ts`) déploie trois vues (*Aperçu*, *Budget / Enveloppes / Décisions*, *Tâches & Parts*) :
- **Allouer une enveloppe (sans flux)** : `N2BPM162ANDBACK_MPV_ALLOUER_ENVELOPPE / #103` → `CHUB.PROJET.ENVELOPPE.ALLOUER` (`PF-J1A-0150`, `expectedRevision` requis) ;
- **Attribuer une part d’enveloppe à une tâche** : `N2BPM192ANDBACK_MPV_DEFINIR_PART_TACHE / #106` → `CHUB.TACHE.PART.DEFINIR` (`PF-J1A-0166`, `expectedRevision` requis) ;
- **Suivre les règlements par cycle (`mpv-reglements` · `#59`)** : `N2BPM272ANDBACK_MPV_REGLEMENTS_CYCLE / #114` → `CHUB.MOUVEMENTS.REGLEMENTS_PAR_CYCLE.LIRE` (`PF-J1A-0110`, `entree: {}`).

## Étape 4 · Clôturer le cycle (`#7`, `#58`, `#9`)

### Clôture du cycle (`mpv-cloture` · `PF-J1A-0533` · `N3BPM61END / #7`)

Accessible sur `/mon-projet-de-vie/cloture` (`mpv-cloture.page.ts` + `vie/closing.page.html`), la clôture guide l’utilisateur à travers **quatre sections obligatoires** avant de capitaliser le résultat net dans le patrimoine :
1. **Lire le parcours & points à valider** : `CHUB.CLOTURE.PARCOURS.LIRE` (`PF-J1A-0089` · `N2BPM202ANDBACK_MPV_CLOTURE_LIRE / #107`), déplier/replier les points (`N3BPM732ANDNAV_MPV_TOGGLE_POINTS_CLOTURE / #82`) ;
2. **Arbitrer chaque point ouvert** : `CHUB.CLOTURE.DECIDER` (`PF-J1A-0086` · `N2BPM212ANDBACK_MPV_CLOTURE_DECIDER / #108`, actions `defer | keep | cancel`, `expectedRevision` requis) afin de passer `canClose = true` ;
3. **Synthèse provisoire & bilan détaillé** : lien vers le bilan détaillé (`N3BPM742ANDNAV_MPV_BILAN_DETAIL_CLOTURE / #83` → `mpv-bilans`) ;
4. **Finalisation irréversible** : clic sur `N3BPM752ANDACT_MPV_OUVRIR_FINALISER_CLOTURE / #84` (ou back `N2BPM222ANDBACK_MPV_CLOTURE_FINALISER / #109`) → `CHUB.CLOTURE.FINALISER` (`PF-J1A-0088`, `periodKey` + `requestKey` requis), qui fige le cycle, capitalise le résultat signé dans `PT_capitalizations` et ouvre le cycle suivant.

### Réglages du cycle (`mpv-cycle-reglages` · `PF-J1A-0534` · `N3BPM492END / #58`) & Bilans (`mpv-bilans` · `PF-J1A-0529` · `N3BPM81END / #9`)

- **Réglages du cycle (`/mon-projet-de-vie/cloture/reglages`)** : enregistrer le jour d’ancrage `1..28` et la date de démarrage (`N3BPM762ANDACT_MPV_ENREGISTRER_CYCLE / #85` → `CHUB.CYCLE.CONFIGURER` · `PF-J1A-0094`), actualiser l’état du cycle (`N3BPM772ANDACT_MPV_ACTUALISER_CYCLE / #86` → `CHUB.CLOTURE.PARCOURS.LIRE` · `PF-J1A-0089`) ou ouvrir les cycles à clôturer (`N3BPM782ANDNAV_MPV_VERS_CLOTURE / #87` → `mpv-cloture`) ;
- **Bilans des cycles (`/mon-projet-de-vie/bilans`)** : consultation de tous les bilans figés et du cycle provisoire (`CHUB.BILANS.LISTER` · `PF-J1A-0082` · `N2BPM31ANDBACK_MPV_BILANS / #47`), accès au bilan du cycle en cours (`N3BPM792ANDNAV_MPV_LIRE_BILAN_EN_COURS / #88`) ou à la clôture depuis Bilans (`N3BPM802ANDNAV_MPV_CLOTURER_DEPUIS_BILANS / #89`).

## Étape 5 · Faire grandir mon patrimoine (`#4`, `#6`, `#5`)

### Vue Patrimoine & Actifs (`mpv-patrimoine` · `PF-J1A-0502` · `N3BPM31END / #4`)

Sur `/mon-projet-de-vie/patrimoine` (`patrimoine-overview.page.html` + `patrimoine-assets-panel.html` · `PF-J1A-0501`), l’utilisateur pilote la composition complète de son patrimoine :
- **Stock consolidé** : `N3BPM342ANDZONE_MPV_STOCK_PATRIMOINE / #35` → `CHUB.PATRIMOINE.DETAIL.LIRE` (`PF-J1A-0127`) et accès directs vers Clôture (`#33`), Objectif & Projection (`#34`) et Bilans (`#36`) ;
- **Gestion des actifs patrimoniaux (`PF-J1A-0501`)** : ouvrir le formulaire (`#77`), saisir libellé (`#79`), valeur (`#80`) et financement `patrimoine | budget | mixed` (`#81`), enregistrer (`N3BPM692ANDACT_MPV_CREER_ACTIF / #78` → `CHUB.PATRIMOINE.ACTIFS.CREER` · `PF-J1A-0122`), lister (`#111` → `CHUB.PATRIMOINE.ACTIFS.LISTER` · `PF-J1A-0124`), réévaluer (`#112` → `CHUB.PATRIMOINE.ACTIFS.REEVALUER` · `PF-J1A-0126`, `expectedRevision` requis) ou céder (`#113` → `CHUB.PATRIMOINE.ACTIFS.CEDER` · `PF-J1A-0121`).

### Objectif & Projection (`mpv-objectif` · `PF-J1A-0536` · `N3BPM51END / #6`)

Sur `/mon-projet-de-vie/objectif` (`mpv-objectif.page.ts` + `vues/objectif.page.html` · `PF-J1A-0497`), l’utilisateur calibre son cap patrimonial de long terme (horizon en années, rendement annuel `%` `#76`, inflation `%`, effort d’épargne, réinitialisation `#75`) et enregistre via `N3BPM642ANDACT_MPV_ENREGISTRER_CAP / #73` → `CHUB.VISION.MODIFIER` (`PF-J1A-0171`). La trajectoire est recalculée par `CHUB.PROJECTION.CALCULER` (`PF-J1A-0145` · `N2BPM232ANDBACK_MPV_PROJECTION / #110`), et un objectif daté peut être ajouté directement via `#74` (`CHUB.OBJECTIFS.CREER`).

### Objectifs datés (`mpv-objectifs-dates` · `PF-J1A-0537` · `N3BPM41END / #5`)

Sur `/mon-projet-de-vie/objectif/echeances` (`mpv-objectifs-dates.page.html`), chaque jalon de vie (achat, études, retraite, sécurité, transmission, autre) est créé, filtré et suivi face à la projection patrimoniale :

| Clé Pivot | Seq | ID `2IAM` | Action / Contrôle | Demande `CHUB` exacte |
| :---: | :---: | :--- | :--- | :--- |
| `PF-J1A-0112` | **#37** | `N3BPM362ANDACT_MPV_OBJECTIF_PRIMAIRE` | Créer un objectif daté (`201 Created` ACID) | `CHUB.OBJECTIFS.CREER` |
| `PF-J1A-0113` | **#38** | `N3BPM372ANDACT_MPV_OBJECTIFS_ACTUALISER` | Lister / actualiser les objectifs datés | `CHUB.OBJECTIFS.LISTER` |
| `PF-J1A-0116` | **#51** | `N2BPM71ANDBACK_MPV_SUPPRIMER_OBJECTIF` | Supprimer logiquement un objectif (`expectedRevision`) | `CHUB.OBJECTIFS.SUPPRIMER` |
| `PF-J1A-0114` | **#115** | `N2BPM282ANDBACK_MPV_MODIFIER_OBJECTIF` | Modifier un objectif (`expectedRevision`) | `CHUB.OBJECTIFS.MODIFIER` |
| `PF-J1A-0537` | **#39–#43** | `CHAMP_MPV_RECHERCHE/FILTRE/TRI` & `NAV_MPV_OUVRIR_PROJETS` | Recherche, filtres type/statut, tri et lien Projets | Classe A (UI locale) |
