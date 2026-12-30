# Interface · Socle Front (Core, Platform, RJSF TM, Présentation, Réglages)

> **Clé Pivot de l’élément** : `PF-IFS-0001` .. `PF-IFS-1410` (onglet Excel : `01c_IFACE_Socle_Front` dans `00_PILOTAGE-REVUE-PLATEFORME-FORECAST.xlsx`)  
> **Position dans l’architecture** : Couche supérieure · Interface (Socle Front Angular)  
> **Périmètre** : Services core, RJSF Texte Management Front, plateforme d’inscription, présentation/styles et écrans transverses d’administration.  
> **Inventaire** : **197 fichiers** (197 code/config · 0 SQL) · **1410 objets & fonctions code**.

---

## 1. En-tête — Fichiers de rattachement (Code & SQL)

| Fichier (code ou SQL) | Type | Portée | Statut Gel J1 | Objets / Fonctions | Rôle résumé |
| :--- | :--- | :--- | :--- | ---: | :--- |
| `web/src/app/admin/admin-chub-api.page.ts` | TS | Partagé Interface (Socle Front) | Gelé SHA-256 | 5 | — |
| `web/src/app/admin/admin-interfaces.page.ts` | TS | Partagé Interface (Socle Front) | Gelé SHA-256 | 1 | — |
| `web/src/app/admin/admin-module.page.ts` | TS | Partagé Interface (Socle Front) | Gelé SHA-256 | 1 | — |
| `web/src/app/admin/admin.ts` | TS | Partagé Interface (Socle Front) | Gelé SHA-256 | 7 | — |
| `web/src/app/admin/adresse-module.ts` | TS | Partagé Interface (Socle Front) | Gelé SHA-256 | 1 | L'adresse de la page de configuration d'un module : 'object-management' → '/admin/ObjectManagement'. |
| `web/src/app/admin/metric-editor.ts` | TS | Partagé Interface (Socle Front) | Gelé SHA-256 | 7 | — |
| `web/src/app/admin/metrics.ts` | TS | Partagé Interface (Socle Front) | Gelé SHA-256 | 4 | — |
| `web/src/app/admin/reglage-guide.component.ts` | TS | Partagé Interface (Socle Front) | Gelé SHA-256 | 5 | — |
| `web/src/app/calendar/calendar-agenda.ts` | TS | Partagé Interface (Socle Front) | Gelé SHA-256 | 1 | — |
| `web/src/app/calendar/calendar-appearance.ts` | TS | Partagé Interface (Socle Front) | Gelé SHA-256 | 8 | Calendrier : couche de présentation choisie par la personne. Le design règle l'apparence (jetons posés en variables), l'effet règle le mouvement (entrée, sorti… |
| `web/src/app/calendar/calendar-choices.ts` | TS | Partagé Interface (Socle Front) | Gelé SHA-256 | 19 | Calendrier : ce que la personne choisit de voir. Sources affichées, éléments terminés, regroupement, format, densité et indicateurs. Chaque choix passe par la … |
| `web/src/app/calendar/calendar-dates.ts` | TS | Partagé Interface (Socle Front) | Gelé SHA-256 | 23 | — |
| `web/src/app/calendar/calendar-day-peek.ts` | TS | Partagé Interface (Socle Front) | Gelé SHA-256 | 1 | — |
| `web/src/app/calendar/calendar-day-summary.ts` | TS | Partagé Interface (Socle Front) | Gelé SHA-256 | 9 | Lecture d'une journée du calendrier (cases du mois, jours de l'année) et brouillon d'un format d'affichage : fonctions pures, testées, sorties de calendar.comp… |
| `web/src/app/calendar/calendar-display-preferences.ts` | TS | Partagé Interface (Socle Front) | Gelé SHA-256 | 3 | — |
| `web/src/app/calendar/calendar-format-editor.ts` | TS | Partagé Interface (Socle Front) | Gelé SHA-256 | 8 | Calendrier : formats d'affichage créés par la personne (création, modification, ordre des champs, suppression). Le composant garde le choix du format en cours … |
| `web/src/app/calendar/calendar-formats.ts` | TS | Partagé Interface (Socle Front) | Gelé SHA-256 | 8 | — |
| `web/src/app/calendar/calendar-grid-keys.ts` | TS | Partagé Interface (Socle Front) | Gelé SHA-256 | 5 | Calendrier : règles pures de la grille (déplacement au clavier, cible du focus, placement du détail d'un indicateur). Le composant applique ces règles au DOM ;… |
| `web/src/app/calendar/calendar-highlights.ts` | TS | Partagé Interface (Socle Front) | Gelé SHA-256 | 9 | Calendrier : mise en évidence des repères. Un repère survolé dans l'agenda est souligné le temps du survol ; un repère choisi (clic) reste en évidence dans la … |
| `web/src/app/calendar/calendar-model.ts` | TS | Partagé Interface (Socle Front) | Gelé SHA-256 | 14 | — |
| `web/src/app/calendar/calendar-month-grid.ts` | TS | Partagé Interface (Socle Front) | Gelé SHA-256 | 1 | — |
| `web/src/app/calendar/calendar-peek-panel.ts` | TS | Partagé Interface (Socle Front) | Gelé SHA-256 | 12 | Calendrier : les aperçus d'un jour vus d'ensemble. Réunit celui de la grille (mois, semaine) et celui de l'année (calendar-peeks.ts), ouvre le détail d'un indi… |
| `web/src/app/calendar/calendar-peeks.ts` | TS | Partagé Interface (Socle Front) | Gelé SHA-256 | 25 | Calendrier : aperçus d'un jour au survol, au focus ou épinglés — grille du mois et de la semaine ('MonthPeek'), vue annuelle ('YearPeek'). Le composant garde l… |
| `web/src/app/calendar/calendar-period-state.ts` | TS | Partagé Interface (Socle Front) | Gelé SHA-256 | 9 | Calendrier : la période affichée. Vue (semaine, mois, année), jour choisi, bornes et libellés, et les gestes qui en changent. Un changement de période passe pa… |
| `web/src/app/calendar/calendar-personalization.ts` | TS | Partagé Interface (Socle Front) | Gelé SHA-256 | 2 | — |
| `web/src/app/calendar/calendar-planner.ts` | TS | Partagé Interface (Socle Front) | Gelé SHA-256 | 9 | Calendrier : replanification d'un repère, par la saisie « Replanifier » ou par glisser-déposer sur un jour. La saisie en cours est gardée dans l'adresse ('calP… |
| `web/src/app/calendar/calendar-reading.ts` | TS | Partagé Interface (Socle Front) | Gelé SHA-256 | 19 | Calendrier : lecture des repères de la période affichée. Rangement par jour, compteurs, et ce que chaque repère ou chaque journée montre à l'écran (élément, co… |
| `web/src/app/calendar/calendar-settings-editor.component.ts` | TS | Partagé Interface (Socle Front) | Gelé SHA-256 | 1 | — |
| `web/src/app/calendar/calendar-settings-panel.ts` | TS | Partagé Interface (Socle Front) | Gelé SHA-256 | 2 | Calendrier : le volet « Sources et affichage », ouvert ou refermé. L'ouverture à l'arrivée vient de la configuration, ou d'une adresse qui vise l'ancre du vole… |
| `web/src/app/calendar/calendar-settings.ts` | TS | Partagé Interface (Socle Front) | Gelé SHA-256 | 1 | — |
| `web/src/app/calendar/calendar-space.component.ts` | TS | Partagé Interface (Socle Front) | Gelé SHA-256 | 10 | — |
| `web/src/app/calendar/calendar-toolbar.ts` | TS | Partagé Interface (Socle Front) | Gelé SHA-256 | 1 | — |
| `web/src/app/calendar/calendar-view.helpers.ts` | TS | Partagé Interface (Socle Front) | Gelé SHA-256 | 8 | — |
| `web/src/app/calendar/calendar-year-grid.ts` | TS | Partagé Interface (Socle Front) | Gelé SHA-256 | 1 | — |
| `web/src/app/calendar/calendar.component.ts` | TS | Partagé Interface (Socle Front) | Gelé SHA-256 | 11 | — |
| `web/src/app/calendar/calendar.models.ts` | TS | Partagé Interface (Socle Front) | Gelé SHA-256 | 17 | — |
| `web/src/app/calendar/calendar.page.ts` | TS | Partagé Interface (Socle Front) | Gelé SHA-256 | 4 | — |
| `web/src/app/calendar/calendar.relais.ts` | TS | Partagé Interface (Socle Front) | Gelé SHA-256 | 6 | — |
| `web/src/app/calendar/calendar.route.ts` | TS | Partagé Interface (Socle Front) | Gelé SHA-256 | 1 | La page calendrier : ses styles font partie de la feuille globale du site ('styles.scss'). |
| `web/src/app/calendar/calendar.service.ts` | TS | Partagé Interface (Socle Front) | Gelé SHA-256 | 7 | — |
| `web/src/app/calendar/mini-calendar.ts` | TS | Partagé Interface (Socle Front) | Gelé SHA-256 | 1 | — |
| `web/src/app/calendar/presentation/calendar-design.ts` | TS | Partagé Interface (Socle Front) | Gelé SHA-256 | 11 | — |
| `web/src/app/calendar/presentation/calendar-effects.ts` | TS | Partagé Interface (Socle Front) | Gelé SHA-256 | 18 | — |
| `web/src/app/calendar/presentation/calendar-presentation.ts` | TS | Partagé Interface (Socle Front) | Gelé SHA-256 | 4 | — |
| `web/src/app/calendar/top-layer.directive.ts` | TS | Partagé Interface (Socle Front) | Gelé SHA-256 | 1 | — |
| `web/src/app/core/account.page.ts` | TS | Partagé Interface (Socle Front) | Gelé SHA-256 | 6 | — |
| `web/src/app/core/api-error.ts` | TS | Partagé Interface (Socle Front) | Gelé SHA-256 | 3 | — |
| `web/src/app/core/api.service.ts` | TS | Partagé Interface (Socle Front) | Gelé SHA-256 | 82 | — |
| `web/src/app/core/apparence.ts` | TS | Partagé Interface (Socle Front) | Gelé SHA-256 | 10 | — |
| `web/src/app/core/auth-session.ts` | TS | Partagé Interface (Socle Front) | Gelé SHA-256 | 17 | — |
| `web/src/app/core/calculs-du-site.ts` | TS | Partagé Interface (Socle Front) | Gelé SHA-256 | 9 | Calculs du site : les chiffres que le site calcule lui-même (pendant une saisie, sur les lignes d'une page) sont des calculs du registre (Réglages › Calculs de… |
| `web/src/app/core/carte-des-reglages.ts` | TS | Partagé Interface (Socle Front) | Gelé SHA-256 | 6 | — |
| `web/src/app/core/champs-obligatoires.ts` | TS | Partagé Interface (Socle Front) | Gelé SHA-256 | 9 | — |
| `web/src/app/core/chunk-recovery.ts` | TS | Partagé Interface (Socle Front) | Gelé SHA-256 | 4 | Reprise automatique sur erreur de chargement de chunk JS après un déploiement : lorsqu'un onglet reste ouvert pendant une nouvelle livraison du site, un clic v… |
| `web/src/app/core/data-changes.ts` | TS | Partagé Interface (Socle Front) | Gelé SHA-256 | 8 | — |
| `web/src/app/core/droits-reglages.ts` | TS | Partagé Interface (Socle Front) | Gelé SHA-256 | 7 | — |
| `web/src/app/core/etat-du-site.ts` | TS | Partagé Interface (Socle Front) | Gelé SHA-256 | 5 | Une anomalie trouvée dans les données par la nuit. |
| `web/src/app/core/figure-labels.ts` | TS | Partagé Interface (Socle Front) | Gelé SHA-256 | 8 | — |
| `web/src/app/core/format.ts` | TS | Partagé Interface (Socle Front) | Gelé SHA-256 | 37 | — |
| `web/src/app/core/listes.ts` | TS | Partagé Interface (Socle Front) | Gelé SHA-256 | 11 | — |
| `web/src/app/core/login.page.ts` | TS | Partagé Interface (Socle Front) | Gelé SHA-256 | 3 | — |
| `web/src/app/core/models.ts` | TS | Partagé Interface (Socle Front) | Gelé SHA-256 | 99 | — |
| `web/src/app/core/noms-des-chiffres.ts` | TS | Partagé Interface (Socle Front) | Gelé SHA-256 | 1 | Généré par 'npm run controle:noms -- --ecrire' d'après le serveur (calculs du serveur, dictionnaire des champs) : ne pas modifier. Noms d'origine affichés avan… |
| `web/src/app/core/number-formats.ts` | TS | Partagé Interface (Socle Front) | Gelé SHA-256 | 4 | — |
| `web/src/app/core/palette.ts` | TS | Partagé Interface (Socle Front) | Gelé SHA-256 | 2 | Généré par 'npm run controle:couleurs -- --palette' d'après web/src/styles/fondations/_palette.scss : ne pas modifier. Une couleur de la palette du site : son … |
| `web/src/app/core/preferences-du-profil.ts` | TS | Partagé Interface (Socle Front) | Gelé SHA-256 | 5 | — |
| `web/src/app/core/pwa.ts` | TS | Partagé Interface (Socle Front) | Gelé SHA-256 | 2 | — |
| `web/src/app/core/reglages-applications.ts` | TS | Partagé Interface (Socle Front) | Gelé SHA-256 | 5 | — |
| `web/src/app/core/reperes-des-textes.ts` | TS | Partagé Interface (Socle Front) | Gelé SHA-256 | 3 | — |
| `web/src/app/core/rjsf-texte/index.ts` | TS | Partagé Interface (Socle Front) | Gelé SHA-256 | 16 | RJSF Texte Management (RJS Forecast Texte Management) — la porte d'entrée unique de la gestion du texte côté site. Méta-fonctionnalité TRANSVERSE du grand noya… |
| `web/src/app/core/rjsf-texte/textes.ts` | TS | Partagé Interface (Socle Front) | Gelé SHA-256 | 35 | — |
| `web/src/app/core/seuils.ts` | TS | Partagé Interface (Socle Front) | Gelé SHA-256 | 22 | — |
| `web/src/app/core/site-bootstrap.ts` | TS | Partagé Interface (Socle Front) | Gelé SHA-256 | 3 | — |
| `web/src/app/core/textes.ts` | TS | Partagé Interface (Socle Front) | Gelé SHA-256 | 1 | Les textes de l'interface font partie de RJSF Texte Management (core/rjsf-texte) : ce fichier garde l'ancien chemin d'import ('core/textes') pour les écrans qu… |
| `web/src/app/middleware/budget-test.ts` | TS | Partagé Interface (Socle Front) | Gelé SHA-256 | 7 | — |
| `web/src/app/middleware/cycle-test.ts` | TS | Partagé Interface (Socle Front) | Gelé SHA-256 | 2 | — |
| `web/src/app/middleware/patrimoine-test.ts` | TS | Partagé Interface (Socle Front) | Gelé SHA-256 | 5 | — |
| `web/src/app/navigation/content-section-catalog.ts` | TS | Partagé Interface (Socle Front) | Gelé SHA-256 | 3 | — |
| `web/src/app/navigation/content-sections.service.ts` | TS | Partagé Interface (Socle Front) | Gelé SHA-256 | 3 | — |
| `web/src/app/navigation/navigation-couleurs.ts` | TS | Partagé Interface (Socle Front) | Gelé SHA-256 | 2 | Couleurs par défaut des réglages de navigation. Ce sont des valeurs de champ couleur ('<input type="color">', préréglages enregistrés dans les réglages de navi… |
| `web/src/app/navigation/navigation-engine.ts` | TS | Partagé Interface (Socle Front) | Gelé SHA-256 | 13 | Navigation system v2 · moteur commun aux modules applicatifs (BPM et les suivants). Un module applicatif décrit sa navigation en quatre niveaux, et rien d'autr… |
| `web/src/app/navigation/navigation-generator.ts` | TS | Partagé Interface (Socle Front) | Gelé SHA-256 | 9 | — |
| `web/src/app/navigation/navigation-live-preview.ts` | TS | Partagé Interface (Socle Front) | Gelé SHA-256 | 6 | — |
| `web/src/app/navigation/navigation-model.ts` | TS | Partagé Interface (Socle Front) | Gelé SHA-256 | 20 | — |
| `web/src/app/navigation/navigation-preview-fonts.ts` | TS | Partagé Interface (Socle Front) | Gelé SHA-256 | 1 | Les polices sont intégrées au document statique : son origine isolée ne partage pas celle du site. |
| `web/src/app/navigation/navigation-preview-script.ts` | TS | Partagé Interface (Socle Front) | Gelé SHA-256 | 2 | — |
| `web/src/app/navigation/navigation-settings-rules.ts` | TS | Partagé Interface (Socle Front) | Gelé SHA-256 | 10 | Règles de la page de réglages de la navigation, en fonctions pures (testées seules) : contrôle des valeurs saisies, liste des changements à enregistrer, aperçu… |
| `web/src/app/navigation/navigation-settings.guard.ts` | TS | Partagé Interface (Socle Front) | Gelé SHA-256 | 1 | — |
| `web/src/app/navigation/navigation-settings.page.ts` | TS | Partagé Interface (Socle Front) | Gelé SHA-256 | 45 | — |
| `web/src/app/navigation/navigation-static-preview.ts` | TS | Partagé Interface (Socle Front) | Gelé SHA-256 | 1 | — |
| `web/src/app/navigation/navigation-ui.ts` | TS | Partagé Interface (Socle Front) | Gelé SHA-256 | 3 | — |
| `web/src/app/navigation/navigation.service.ts` | TS | Partagé Interface (Socle Front) | Gelé SHA-256 | 7 | — |
| `web/src/app/navigation/responsive-navigation.ts` | TS | Partagé Interface (Socle Front) | Gelé SHA-256 | 3 | — |
| `web/src/app/object-management/object-management.ts` | TS | Partagé Interface (Socle Front) | Gelé SHA-256 | 8 | — |
| `web/src/app/platform/application.ts` | TS | Partagé Interface (Socle Front) | Ouvert | 11 | Déclaration d'application : le seul contrat à remplir pour ajouter au site une application de niveau 3 (comme BPM), quel que soit son sujet. L'application appo… |
| `web/src/app/platform/applications-autonomes.ts` | TS | Partagé Interface (Socle Front) | Ouvert | 8 | — |
| `web/src/app/platform/applications.ts` | TS | Partagé Interface (Socle Front) | Gelé SHA-256 | 6 | — |
| `web/src/app/platform/cadre.ts` | TS | Partagé Interface (Socle Front) | Ouvert | 2 | Point d’entrée des écrans autonomes. Les fonctionnalités passent uniquement par grand-noyau. |
| `web/src/app/platform/grand-noyau.ts` | TS | Partagé Interface (Socle Front) | Ouvert | 34 | Le grand noyau (socle) : l'interface unique que les fonctionnalités par section et les applications autonomes appellent. Trois étages (docs/sections/README.md)… |
| `web/src/app/platform/inscription.ts` | TS | Partagé Interface (Socle Front) | Ouvert | 4 | — |
| `web/src/app/platform/install-application.ts` | TS | Partagé Interface (Socle Front) | Ouvert | 5 | — |
| `web/src/app/platform/interfaces.gen.ts` | TS | Partagé Interface (Socle Front) | Ouvert | 1 | Fichier généré automatiquement par 'scripts/generer-contrats-chub.mjs' depuis les fiches 'shared/applications/'. Ne pas éditer à la main : relancer 'npm run ch… |
| `web/src/app/platform/natures.gen.ts` | TS | Partagé Interface (Socle Front) | Ouvert | 1 | Fichier généré automatiquement par 'scripts/generer-contrats-chub.mjs' depuis les natures déclarées par les modules. Ne pas éditer à la main : relancer 'npm ru… |
| `web/src/app/platform/reglage-du-site.ts` | TS | Partagé Interface (Socle Front) | Ouvert | 21 | Ancienne page « Réglage du site » (1/12/2026), retirée le 10/12/2026 : ses adresses mènent aux pages de Réglages. |
| `web/src/app/platform/section-home.ts` | TS | Partagé Interface (Socle Front) | Ouvert | 3 | — |
| `web/src/app/platform/sections.ts` | TS | Partagé Interface (Socle Front) | Ouvert | 8 | Catalogue des sections du site (vision « cinq sections autonomes, un seul site », 27/11/2026). Le site lit le MÊME fichier que l'API et la base : 'shared/secti… |
| `web/src/app/platform/source-link.ts` | TS | Partagé Interface (Socle Front) | Ouvert | 3 | Ouvrir un fait à sa source (vision « cinq sections autonomes, un seul site ») : un objet appartient à une seule section ; les autres le montrent et, pour le ch… |
| `web/src/app/platform/tampon/contrats-flux.ts` | TS | Partagé Interface (Socle Front) | Ouvert | 16 | Contrats de flux côté Zone Tampon ('platform/tampon/') : types TypeScript stricts des 4 classes de flux (Classe 1 VueUtilisateur, Classe 2 CollecteUtilisateur,… |
| `web/src/app/platform/tampon/index.ts` | TS | Partagé Interface (Socle Front) | Ouvert | 8 | Point d'entrée unique de la Zone Tampon ('platform/tampon/') — Frontière #1 ⇄ Back-Office. Contient le Cadre Relais invariant ('creerRelaisEcran', 'creerRelais… |
| `web/src/app/platform/tampon/presentation.ts` | TS | Partagé Interface (Socle Front) | Ouvert | 0 | Point d'entrée réservé à la Présentation pure (côté gauche de la Frontière #1). Expose UNIQUEMENT les contrats visibles de Classe 1 ('VueUtilisateur', 'Directi… |
| `web/src/app/platform/tampon/relais-action.ts` | TS | Partagé Interface (Socle Front) | Ouvert | 3 | Cadre Relais unique d'écriture / action ('creerRelaisAction') — Zone Tampon ('platform/tampon/'). Concentre ce qui ne varie jamais lors d'une écriture déclench… |
| `web/src/app/platform/tampon/relais-ecran.ts` | TS | Partagé Interface (Socle Front) | Ouvert | 7 | Cadre Relais unique de lecture d'écran ('creerRelaisEcran') — Zone Tampon ('platform/tampon/'). Concentre en un seul endroit ce qui ne varie jamais entre les é… |
| `web/src/app/platform/tampon/relais-erreur.ts` | TS | Partagé Interface (Socle Front) | Ouvert | 4 | Traduction normalisée de la Classe 4f (DiagnosticErreur) au sein de la Zone Tampon — Tome 10 §18.2. Isole la Présentation pure des codes machine ('STALE_VERSIO… |
| `web/src/app/platform/tampon/relais-navigation.ts` | TS | Partagé Interface (Socle Front) | Ouvert | 2 | Traduction normalisée de la Classe 4b (RoutageSemantique) au sein de la Zone Tampon : consomme les 'SemanticTarget' côté tampon et ne livre à la Présentation p… |
| `web/src/app/platform/tampon/relais-simple.ts` | TS | Partagé Interface (Socle Front) | Ouvert | 6 | Trois petites fabriques de la Zone Tampon ('platform/tampon/'), pour les gestes trop simples pour un relais complet : - 'creerEcriture' : une écriture à la foi… |
| `web/src/app/platform/tampon/tampon-brouillons.ts` | TS | Partagé Interface (Socle Front) | Ouvert | 2 | Brouillons de présentation isolés par profil utilisateur — Zone Tampon neutre ('platform/tampon/'). Aucune écriture métier, aucun mélange de profils. |
| `web/src/app/platform/tampon/tampon-contexte.ts` | TS | Partagé Interface (Socle Front) | Ouvert | 8 | Contexte d'écran, rafraîchissement SSE CHUB et état lié à l'URL — Zone Tampon neutre ('platform/tampon/'). Utilisable par toute interface (Mon projet de vie, B… |
| `web/src/app/platform/target.ts` | TS | Partagé Interface (Socle Front) | Ouvert | 8 | — |
| `web/src/app/presentation/forecast-styles.ts` | TS | Partagé Interface (Socle Front) | Gelé SHA-256 | 1 | — |
| `web/src/app/projects/project-detail.ts` | TS | Partagé Interface (Socle Front) | Gelé SHA-256 | 2 | — |
| `web/src/app/projects/project-form.ts` | TS | Partagé Interface (Socle Front) | Gelé SHA-256 | 4 | — |
| `web/src/app/projects/projects-board.ts` | TS | Partagé Interface (Socle Front) | Gelé SHA-256 | 2 | — |
| `web/src/app/projects/workspace-parts.ts` | TS | Partagé Interface (Socle Front) | Gelé SHA-256 | 11 | — |
| `web/src/app/reglages/editeurs/calculs-de-base.ts` | TS | Partagé Interface (Socle Front) | Gelé SHA-256 | 9 | — |
| `web/src/app/reglages/editeurs/formats.ts` | TS | Partagé Interface (Socle Front) | Gelé SHA-256 | 3 | — |
| `web/src/app/reglages/editeurs/listes-standard.ts` | TS | Partagé Interface (Socle Front) | Gelé SHA-256 | 6 | — |
| `web/src/app/reglages/editeurs/listes-systeme.ts` | TS | Partagé Interface (Socle Front) | Gelé SHA-256 | 4 | — |
| `web/src/app/reglages/editeurs/parametres-du-site.ts` | TS | Partagé Interface (Socle Front) | Gelé SHA-256 | 12 | — |
| `web/src/app/reglages/pages/calculs-champs.page.ts` | TS | Partagé Interface (Socle Front) | Gelé SHA-256 | 2 | — |
| `web/src/app/reglages/pages/calculs-decoupage.ts` | TS | Partagé Interface (Socle Front) | Gelé SHA-256 | 2 | — |
| `web/src/app/reglages/pages/calculs-ecrans.page.ts` | TS | Partagé Interface (Socle Front) | Gelé SHA-256 | 1 | — |
| `web/src/app/reglages/pages/calculs-saisis.page.ts` | TS | Partagé Interface (Socle Front) | Gelé SHA-256 | 4 | — |
| `web/src/app/reglages/pages/calculs.page.ts` | TS | Partagé Interface (Socle Front) | Gelé SHA-256 | 2 | — |
| `web/src/app/reglages/pages/champs-obligatoires.page.ts` | TS | Partagé Interface (Socle Front) | Gelé SHA-256 | 4 | — |
| `web/src/app/reglages/pages/ciblage.ts` | TS | Partagé Interface (Socle Front) | Gelé SHA-256 | 3 | — |
| `web/src/app/reglages/pages/contenus.page.ts` | TS | Partagé Interface (Socle Front) | Gelé SHA-256 | 9 | — |
| `web/src/app/reglages/pages/controle-ecrans.ts` | TS | Partagé Interface (Socle Front) | Gelé SHA-256 | 5 | — |
| `web/src/app/reglages/pages/droits.page.ts` | TS | Partagé Interface (Socle Front) | Gelé SHA-256 | 4 | — |
| `web/src/app/reglages/pages/ensemble.page.ts` | TS | Partagé Interface (Socle Front) | Gelé SHA-256 | 6 | — |
| `web/src/app/reglages/pages/etat-du-site.page.ts` | TS | Partagé Interface (Socle Front) | Gelé SHA-256 | 5 | — |
| `web/src/app/reglages/pages/formats.page.ts` | TS | Partagé Interface (Socle Front) | Gelé SHA-256 | 3 | — |
| `web/src/app/reglages/pages/historique.page.ts` | TS | Partagé Interface (Socle Front) | Gelé SHA-256 | 10 | — |
| `web/src/app/reglages/pages/listes.ts` | TS | Partagé Interface (Socle Front) | Gelé SHA-256 | 3 | Réglages › Formats et listes, colonne de droite : l'état des listes du site et les chiffres de sa bande. |
| `web/src/app/reglages/pages/parametres.page.ts` | TS | Partagé Interface (Socle Front) | Gelé SHA-256 | 2 | — |
| `web/src/app/reglages/pages/reglages-cadre.ts` | TS | Partagé Interface (Socle Front) | Gelé SHA-256 | 2 | — |
| `web/src/app/reglages/pages/reglages-rail.ts` | TS | Partagé Interface (Socle Front) | Gelé SHA-256 | 2 | — |
| `web/src/app/reglages/pages/rjsf-debug.page.ts` | TS | Partagé Interface (Socle Front) | Gelé SHA-256 | 1 | — |
| `web/src/app/reglages/pages/rjsf-donnees.ts` | TS | Partagé Interface (Socle Front) | Gelé SHA-256 | 15 | — |
| `web/src/app/reglages/pages/rjsf-generation.page.ts` | TS | Partagé Interface (Socle Front) | Gelé SHA-256 | 4 | — |
| `web/src/app/reglages/pages/rjsf-interfaces.page.ts` | TS | Partagé Interface (Socle Front) | Gelé SHA-256 | 11 | — |
| `web/src/app/reglages/pages/rjsf-sources.page.ts` | TS | Partagé Interface (Socle Front) | Gelé SHA-256 | 3 | — |
| `web/src/app/reglages/pages/rjsf-termes.page.ts` | TS | Partagé Interface (Socle Front) | Gelé SHA-256 | 3 | — |
| `web/src/app/reglages/pages/rjsf-zones.page.ts` | TS | Partagé Interface (Socle Front) | Gelé SHA-256 | 3 | — |
| `web/src/app/reglages/pages/textes.page.ts` | TS | Partagé Interface (Socle Front) | Gelé SHA-256 | 6 | — |
| `web/src/app/reglages/pages/utilise-sur.ts` | TS | Partagé Interface (Socle Front) | Gelé SHA-256 | 3 | — |
| `web/src/app/reglages/pages/vocabulaire.page.ts` | TS | Partagé Interface (Socle Front) | Gelé SHA-256 | 9 | — |
| `web/src/app/reglages/reglages.routes.ts` | TS | Partagé Interface (Socle Front) | Gelé SHA-256 | 1 | — |
| `web/src/app/sections/budget/application/accueil.page.ts` | TS | Partagé Interface (Socle Front) | Gelé SHA-256 | 1 | — |
| `web/src/app/sections/budget/application/inscription.ts` | TS | Partagé Interface (Socle Front) | Gelé SHA-256 | 1 | — |
| `web/src/app/sections/budget/fonctionnalites/entree.ts` | TS | Partagé Interface (Socle Front) | Gelé SHA-256 | 7 | — |
| `web/src/app/sections/cycles/application/accueil.page.ts` | TS | Partagé Interface (Socle Front) | Gelé SHA-256 | 1 | — |
| `web/src/app/sections/cycles/application/inscription.ts` | TS | Partagé Interface (Socle Front) | Gelé SHA-256 | 1 | — |
| `web/src/app/sections/cycles/fonctionnalites/entree.ts` | TS | Partagé Interface (Socle Front) | Gelé SHA-256 | 5 | — |
| `web/src/app/sections/inscriptions.ts` | TS | Partagé Interface (Socle Front) | Gelé SHA-256 | 1 | — |
| `web/src/app/sections/patrimoine/application/accueil.page.ts` | TS | Partagé Interface (Socle Front) | Gelé SHA-256 | 1 | — |
| `web/src/app/sections/patrimoine/application/inscription.ts` | TS | Partagé Interface (Socle Front) | Gelé SHA-256 | 1 | — |
| `web/src/app/sections/patrimoine/fonctionnalites/entree.ts` | TS | Partagé Interface (Socle Front) | Gelé SHA-256 | 6 | — |
| `web/src/app/sections/projets/application/gestion-projet.page.ts` | TS | Partagé Interface (Socle Front) | Gelé SHA-256 | 1 | — |
| `web/src/app/sections/projets/application/inscription.ts` | TS | Partagé Interface (Socle Front) | Gelé SHA-256 | 1 | — |
| `web/src/app/sections/projets/application/libelles.ts` | TS | Partagé Interface (Socle Front) | Gelé SHA-256 | 8 | — |
| `web/src/app/sections/projets/application/pilotage.page.ts` | TS | Partagé Interface (Socle Front) | Gelé SHA-256 | 1 | — |
| `web/src/app/sections/projets/application/registre-projet.ts` | TS | Partagé Interface (Socle Front) | Gelé SHA-256 | 1 | — |
| `web/src/app/sections/projets/fonctionnalites/dossiers.ts` | TS | Partagé Interface (Socle Front) | Gelé SHA-256 | 4 | — |
| `web/src/app/sections/projets/fonctionnalites/gestion.ts` | TS | Partagé Interface (Socle Front) | Gelé SHA-256 | 9 | Fonctionnalités Mes projets · gestion de base des projets et des tâches, sur les lectures et commandes du grand noyau (projets, tâches, rattachement, états). C… |
| `web/src/app/sections/projets/fonctionnalites/portfolio.ts` | TS | Partagé Interface (Socle Front) | Gelé SHA-256 | 20 | Mes projets · fonctionnalités propres à la section — calculs purs du pilotage, sans toucher au socle : tout vient des lectures existantes du noyau ('ProjectSum… |
| `web/src/app/sections/projets/fonctionnalites/prince2.ts` | TS | Partagé Interface (Socle Front) | Gelé SHA-256 | 19 | Fonctionnalités Mes projets · référentiel PRINCE2 (premier jet). Les 7 thèmes, les 7 processus, les livrables (produits de management) et la séquence des chose… |
| `web/src/app/sections/projets/fonctionnalites/registres.ts` | TS | Partagé Interface (Socle Front) | Gelé SHA-256 | 10 | — |
| `web/src/app/sections/quotidien/application/accueil.page.ts` | TS | Partagé Interface (Socle Front) | Gelé SHA-256 | 1 | — |
| `web/src/app/sections/quotidien/application/inscription.ts` | TS | Partagé Interface (Socle Front) | Gelé SHA-256 | 1 | — |
| `web/src/app/sections/quotidien/fonctionnalites/entree.ts` | TS | Partagé Interface (Socle Front) | Gelé SHA-256 | 7 | — |
| `web/src/app/shared/account-chip.component.ts` | TS | Partagé Interface (Socle Front) | Gelé SHA-256 | 1 | — |
| `web/src/app/shared/amount.ts` | TS | Partagé Interface (Socle Front) | Gelé SHA-256 | 3 | — |
| `web/src/app/shared/app-hero.component.ts` | TS | Partagé Interface (Socle Front) | Gelé SHA-256 | 4 | — |
| `web/src/app/shared/calc-trace.ts` | TS | Partagé Interface (Socle Front) | Gelé SHA-256 | 6 | — |
| `web/src/app/shared/dom-events.ts` | TS | Partagé Interface (Socle Front) | Gelé SHA-256 | 3 | Helpers DOM typés (Axe 3) : évitent les casts '$any($event.target)' dans les gabarits Angular. |
| `web/src/app/shared/metric-tiles.component.ts` | TS | Partagé Interface (Socle Front) | Gelé SHA-256 | 5 | — |
| `web/src/app/shared/modal.component.ts` | TS | Partagé Interface (Socle Front) | Gelé SHA-256 | 1 | — |
| `web/src/app/shared/page-banner.component.ts` | TS | Partagé Interface (Socle Front) | Gelé SHA-256 | 3 | — |
| `web/src/app/shared/page-guidance.ts` | TS | Partagé Interface (Socle Front) | Gelé SHA-256 | 2 | — |
| `web/src/app/shared/page-heading.component.ts` | TS | Partagé Interface (Socle Front) | Gelé SHA-256 | 2 | En-tête commun des pages : surtitre, titre, introduction et niveau supérieur. Le sélecteur 'bpm-heading' et ses classes sont historiques : les feuilles de styl… |
| `web/src/app/shared/page-hero.directive.ts` | TS | Partagé Interface (Socle Front) | Gelé SHA-256 | 1 | — |
| `web/src/app/shared/page-toolbar.component.ts` | TS | Partagé Interface (Socle Front) | Gelé SHA-256 | 6 | — |
| `web/src/app/shared/period-navigation.component.ts` | TS | Partagé Interface (Socle Front) | Gelé SHA-256 | 1 | — |
| `web/src/app/shared/sticky-page-hero.directive.ts` | TS | Partagé Interface (Socle Front) | Gelé SHA-256 | 2 | — |
| `web/src/app/tasks/task-form.ts` | TS | Partagé Interface (Socle Front) | Gelé SHA-256 | 5 | — |
| `web/src/app/tasks/tasks-board.ts` | TS | Partagé Interface (Socle Front) | Gelé SHA-256 | 6 | — |
| `web/src/app/users/onboarding.ts` | TS | Partagé Interface (Socle Front) | Gelé SHA-256 | 3 | — |

---

## 2. Références vers la Documentation Officielle & de Travail (lien par Clé Pivot)

| Document lié | Statut | Plage de Clés Pivots (`.md` ↔ `.xlsx`) | Lignes reliées | Citations exactes (doc) | Fichier PDF |
| :--- | :--- | :--- | ---: | ---: | :--- |
| **RJSF-DA-01** — Dossier d’Architecture — Plateforme Forecast (Jambe 1) | Officiel · Architecture (Gelé) | `PF-IFS-0001` .. `PF-IFS-1410` | 1410 | 58 | `docs/Documentation_Officielle/02_Architecture/2_Plateforme_Forecast/RJSF-DA-01_Plateforme-Forecast_Dossier-architecture.pdf` |
| **RJSF-MD-01** — Guide Pratique Développement & Paramétrage | Officiel · Architecture (Gelé) | `PF-IFS-0001` .. `PF-IFS-1410` | 1410 | 58 | `docs/Documentation_Officielle/02_Architecture/1_Socle_et_Moteurs/RJSF-MD-01_Developpement-et-parametrage_Guide-pratique.pdf` |
| **GIAM-FC-01** — GIAM Forecast — Méthode d’Architecture SI DSI | Travail (98_Travail) | `PF-IFS-0001` .. `PF-IFS-1410` | 1410 | 58 | `docs/Documentation_Officielle/98_Travail/GIAM_Forecast/GIAM-FC-01_GIAM-Forecast_Methode-Architecture-SI-DSI_v0.1.pdf` |
| **RJSF-DE-01** — Dossier d’Architecture Exploitation & Bi-Moteur | Officiel · Architecture | `PF-IFS-0009` .. `PF-IFS-1232` | 25 | 25 | `docs/Documentation_Officielle/02_Architecture/3_Plateforme_Forecast_Exploitation/RJSF-DE-01_Plateforme-Forecast_Dossier-architecture.pdf` |
| **RJSF-MR-01** — Manuel de Référence — Moteur du site M_ | Officiel · Architecture (Gelé) | `PF-IFS-0004` .. `PF-IFS-1395` | 16 | 16 | `docs/Documentation_Officielle/02_Architecture/1_Socle_et_Moteurs/RJSF-MR-01_Moteur-du-site_Manuel-de-reference.pdf` |
| **RJSF-DE-03** — Échanges Pilotage & Middlewares N2 Familles | Officiel · Architecture | `PF-IFS-0149` .. `PF-IFS-1405` | 12 | 12 | `docs/Documentation_Officielle/02_Architecture/3_Plateforme_Forecast_Exploitation/RJSF-DE-03_Echanges-Pilotage-et-Middlewares-N2-Familles_Specification.pdf` |
| **RJSF-DA-02** — Dossier d’Architecture — Forecast d’Exploitation (Jambe 2) | Officiel · Architecture | `PF-IFS-0110` .. `PF-IFS-1405` | 10 | 10 | `docs/Documentation_Officielle/02_Architecture/3_Plateforme_Forecast_Exploitation/RJSF-DA-02_Plateforme-Forecast-Exploitation_Dossier-architecture.pdf` |
| **00_FEUILLE-DE-ROUTE** — Feuille de Route du Programme d’Exploitation | Officiel · Opérationnel | `PF-IFS-0149` .. `PF-IFS-1180` | 8 | 8 | `docs/Documentation_Officielle/03_Operationnel/00_FEUILLE-DE-ROUTE-PROGRAMME-EXPLOITATION.pdf` |
| **RJSF-BPM-01** — Mon projet de vie (BPM) — Manuel Complet Utilisateur, IA-First & Protocole 2IAM | Travail (98_Travail · BPM) | `PF-IFS-0005` .. `PF-IFS-1232` | 6 | 6 | `docs/Documentation_Officielle/98_Travail/BPM_Mon_Projet_de_Vie/RJSF-BPM-01_Mon-Projet-de-Vie_Manuel-Complet-et-Protocole-2IAM_v1.0.pdf` |
| **RJSF-DE-02** — Jambe 2 Autonome — Architecture & Raccrochage Bi-CHUB | Officiel · Architecture | `PF-IFS-0110` .. `PF-IFS-1061` | 6 | 6 | `docs/Documentation_Officielle/02_Architecture/3_Plateforme_Forecast_Exploitation/RJSF-DE-02_Jambe-2-Autonome_Architecture-et-Raccrochage.pdf` |
| **00_CATALOGUE-OUTILS** — Catalogue Général des Outils d’Exploitation Forecast | Officiel · Opérationnel | `PF-IFS-0149` .. `PF-IFS-0755` | 6 | 6 | `docs/Documentation_Officielle/03_Operationnel/2_Outils_Exploitation/00_CATALOGUE-GENERAL-OUTILS-FORECAST.pdf` |
| **RJSF-DEV-01** — Forge Forecast N3 — Spécification Back, Bassin N2 & 2IAM | Travail (98_Travail) | `PF-IFS-0149` .. `PF-IFS-1232` | 6 | 6 | `docs/Documentation_Officielle/98_Travail/Forge_Forecast/RJSF-DEV-01_Forge-Forecast-N3_Specification-Back-Bassin-N2-et-2IAM_v0.1.pdf` |
| **OUT-PRG-01** — Spécification Pilotage Programme, Gouvernance & Portail | Officiel · Opérationnel | `PF-IFS-0217` .. `PF-IFS-1221` | 6 | 6 | `docs/Documentation_Officielle/03_Operationnel/2_Outils_Exploitation/0_Pilotage_Programme/OUT-PRG-01_Specification-Pilotage-Programme-Gouvernance-et-Portail_v2.0.pdf` |
| **RJSF-J2-2M-02** — Modèle 2M_ (19 types, 28 contrats) & Shadow Workspace | Intermédiaire v0.3 (04_Exploitation) | `PF-IFS-0217` .. `PF-IFS-1232` | 6 | 6 | `docs/Documentation_Officielle/04_Forecast_Exploitation_v0.1/1_Technologie_2IAM/2_Specifications_2IAM/RJSF-J2-2M-02_2IAM_Modele-Donnees-Contrats-et-Exceptions_v0.3.pdf` |
| **RJSF-PE-02** — Monitoring, Métriques & Projets Observabilité | Officiel · Opérationnel | `PF-IFS-0149` .. `PF-IFS-1221` | 5 | 5 | `docs/Documentation_Officielle/03_Operationnel/1_Manuels_Exploitation/RJSF-PE-02_Monitoring-Metriques-et-Projets-Observabilite.pdf` |
| **OUT-SUP-01** — Spécification Outil Supervision Métriques, Alertes & OBS | Officiel · Opérationnel | `PF-IFS-0149` .. `PF-IFS-0507` | 5 | 5 | `docs/Documentation_Officielle/03_Operationnel/2_Outils_Exploitation/3_Supervision/OUT-SUP-01_Specification-Supervision-Metriques-Alertes-et-OBS_v2.0.pdf` |
| **RJSF-DA-00** — Vision & Architecture d’Ensemble (Bi-Jambe V2.0) | Officiel · Architecture (Chapeau) | `PF-IFS-0217` .. `PF-IFS-0755` | 5 | 5 | `docs/Documentation_Officielle/02_Architecture/RJSF-DA-00_Plateforme-Forecast-Globale_Vision-et-Architecture-Ensemble.pdf` |
| **RJSF-J2-2M-01** — Architecture du Moteur 2IAM (2M_ · v2.0.0) | Intermédiaire v0.3 (04_Exploitation) | `PF-IFS-0217` .. `PF-IFS-1232` | 5 | 5 | `docs/Documentation_Officielle/04_Forecast_Exploitation_v0.1/1_Technologie_2IAM/1_Architecture_Moteur_2M/RJSF-J2-2M-01_Moteur-2IAM_Architecture-et-Pistons_v0.3.pdf` |
| **2IAM-FC-02** — Registre & Documentation des 94 IDs 2IAM du Code Forge | Travail (98_Travail) | `PF-IFS-0217` .. `PF-IFS-1232` | 5 | 5 | `docs/Documentation_Officielle/98_Travail/2IAM/2IAM-FC-02_Registre-et-Documentation-IDs-Code-Forge_v0.2.pdf` |
| **OUT-SUP-02** — Spécification Outil Disponibilité, Sondes & SLO | Officiel · Opérationnel | `PF-IFS-0149` .. `PF-IFS-0334` | 4 | 4 | `docs/Documentation_Officielle/03_Operationnel/2_Outils_Exploitation/3_Supervision/OUT-SUP-02_Specification-Disponibilite-Sondes-et-SLO_v2.0.pdf` |
| **OUT-MNT-01** — Spécification Outil Installation, Déploiement & Configuration | Officiel · Opérationnel | `PF-IFS-0217` .. `PF-IFS-1232` | 4 | 4 | `docs/Documentation_Officielle/03_Operationnel/2_Outils_Exploitation/1_Maintenance/OUT-MNT-01_Specification-Installation-Deploiement-et-Configuration_v2.0.pdf` |
| **OUT-MNT-03** — Spécification Outil Administration Base & Moteurs | Officiel · Opérationnel | `PF-IFS-0217` .. `PF-IFS-0554` | 4 | 4 | `docs/Documentation_Officielle/03_Operationnel/2_Outils_Exploitation/1_Maintenance/OUT-MNT-03_Specification-Administration-Base-et-Moteurs_v2.0.pdf` |
| **OUT-MCO-01** — Spécification Outil MCO Nuits, Sauvegardes 3-2-1 & Rituels | Officiel · Opérationnel | `PF-IFS-0217` .. `PF-IFS-1232` | 4 | 4 | `docs/Documentation_Officielle/03_Operationnel/2_Outils_Exploitation/2_MCO/OUT-MCO-01_Specification-MCO-Nuits-Sauvegardes-321-et-Rituels_v2.0.pdf` |
| **RJSF-J2-2M-04** — Raccordement Forecast, 13 Demandes CHUB.2IAM.* & Recette | Intermédiaire v0.3 (04_Exploitation) | `PF-IFS-0217` .. `PF-IFS-0578` | 4 | 4 | `docs/Documentation_Officielle/04_Forecast_Exploitation_v0.1/1_Technologie_2IAM/2_Specifications_2IAM/RJSF-J2-2M-04_2IAM_Integration-Forecast-CHUB-et-Forge_v0.3.pdf` |
| **RJSF-DEV-02** — Forge Forecast — Spécification Interface V1 & Console CHUB | Travail (98_Travail) | `PF-IFS-0217` .. `PF-IFS-1180` | 4 | 4 | `docs/Documentation_Officielle/98_Travail/Forge_Forecast/RJSF-DEV-02_Forge-Forecast_Specification-Interface-V1-et-Parcours-2IAM_v0.1.pdf` |
| **RJSF-ST-02** — Bascule Incrémentale Maîtrisée — Paliers 2.1 à 2.7 vers la V3 | Stratégie V2→V3 (Racine) | `PF-IFS-0334` .. `PF-IFS-1232` | 4 | 4 | `docs/Documentation_Officielle/RJSF-ST-02_Bascule-Incrementale-V2-Paliers-vers-V3.pdf` |
| **RJSF-ST-03** — GIAM dans le Code, Pré-structuration 2IAM & Table de Mapping PF-* ↔ 2IAM | Stratégie V2→V3 (Racine) | `PF-IFS-0217` .. `PF-IFS-1232` | 3 | 3 | `docs/Documentation_Officielle/RJSF-ST-03_GIAM-2IAM-et-Mapping-Cle-Pivot.pdf` |
| **RJSF-ME-01** — Méthodes d’Installation Forecast | Officiel · Opérationnel | `PF-IFS-0217` .. `PF-IFS-1229` | 3 | 3 | `docs/Documentation_Officielle/03_Operationnel/1_Manuels_Exploitation/RJSF-ME-01_Methodes-installation-Forecast.pdf` |
| **RJSF-ME-02** — Manuel d’Exploitation et MCO | Officiel · Opérationnel | `PF-IFS-0217` .. `PF-IFS-1046` | 3 | 3 | `docs/Documentation_Officielle/03_Operationnel/1_Manuels_Exploitation/RJSF-ME-02_Manuel-exploitation-et-MCO.pdf` |
| **OUT-MCO-02** — Spécification Outil Incidents, 12 Runbooks & GameDay | Officiel · Opérationnel | `PF-IFS-0217` .. `PF-IFS-1061` | 3 | 3 | `docs/Documentation_Officielle/03_Operationnel/2_Outils_Exploitation/2_MCO/OUT-MCO-02_Specification-Incidents-12-Runbooks-et-GameDay_v2.0.pdf` |
| **RJSF-J2-2M-03** — Protocole Deux Versants, Cartographie 3D & Preuve 100 % ISO | Intermédiaire v0.3 (04_Exploitation) | `PF-IFS-0217` .. `PF-IFS-1229` | 3 | 3 | `docs/Documentation_Officielle/04_Forecast_Exploitation_v0.1/1_Technologie_2IAM/2_Specifications_2IAM/RJSF-J2-2M-03_2IAM_Protocole-Deux-Versants-et-Preuve-ISO_v0.3.pdf` |
| **RJSF-ST-01** — Standardisation du Nommage — Forecast, Objets & Variables (1–2 l.) | Stratégie V2→V3 (Racine) | `PF-IFS-0334` .. `PF-IFS-0755` | 3 | 3 | `docs/Documentation_Officielle/RJSF-ST-01_Standardisation-Nommage-Objets-et-Variables.pdf` |
| **RJSF-ME-00** — Portail Exploitation RJS Forecast | Officiel · Opérationnel | `PF-IFS-0149` .. `PF-IFS-0201` | 2 | 2 | `docs/Documentation_Officielle/03_Operationnel/1_Manuels_Exploitation/RJSF-ME-00_Portail-Exploitation-RJS-Forecast.pdf` |
| **OUT-MNT-02** — Spécification Outil Catalogue & Distribution N3 | Officiel · Opérationnel | `PF-IFS-0217` .. `PF-IFS-0334` | 2 | 2 | `docs/Documentation_Officielle/03_Operationnel/2_Outils_Exploitation/1_Maintenance/OUT-MNT-02_Specification-Catalogue-et-Distribution-N3_v2.0.pdf` |
| **OUT-MCO-03** — Spécification Outil Ordonnanceur MCO, Tickets & KB | Officiel · Opérationnel | `PF-IFS-0217` .. `PF-IFS-0334` | 2 | 2 | `docs/Documentation_Officielle/03_Operationnel/2_Outils_Exploitation/2_MCO/OUT-MCO-03_Specification-Ordonnanceur-MCO-Tickets-et-KB_v2.0.pdf` |
| **2IAM-01** — 2IAM — Spécification Générale Autonome | Travail (98_Travail) | `PF-IFS-0217` .. `PF-IFS-0544` | 2 | 2 | `docs/Documentation_Officielle/98_Travail/2IAM/2IAM-01_Interface-IA-Machine_Specification-Generale_v0.2.pdf` |
| **OUT-SUP-03** — Spécification Outil Performances, Baselines PG17 & Capacité | Officiel · Opérationnel | `PF-IFS-0334` .. `PF-IFS-1405` | 2 | 2 | `docs/Documentation_Officielle/03_Operationnel/2_Outils_Exploitation/3_Supervision/OUT-SUP-03_Specification-Performances-Baselines-PG17-et-Capacite_v2.0.pdf` |
| **2IAM-FC-01** — 2IAM Forecast — Implémentation Plateforme & Forge | Travail (98_Travail) | `PF-IFS-0334` .. `PF-IFS-0544` | 2 | 2 | `docs/Documentation_Officielle/98_Travail/2IAM/2IAM-FC-01_2IAM-Forecast_Implementation-Plateforme-et-Forge_v0.2.pdf` |
| **RJSF-PE-01** — Installation Automatisée et Projets | Officiel · Opérationnel | `PF-IFS-0754` .. `PF-IFS-1221` | 2 | 2 | `docs/Documentation_Officielle/03_Operationnel/1_Manuels_Exploitation/RJSF-PE-01_Installation-automatisee-et-Projets.pdf` |
| **RJSF-ME-03** — Gestion des Performances & Dimensionnement | Officiel · Opérationnel | `PF-IFS-0217` .. `PF-IFS-0217` | 1 | 1 | `docs/Documentation_Officielle/03_Operationnel/1_Manuels_Exploitation/RJSF-ME-03_Gestion-performances-et-Dimensionnement.pdf` |
| **RJSF-ST-00** — Stratégie V2 vers V3 — Vue d’Ensemble (Document Chapeau) | Stratégie V2→V3 (Racine) | `PF-IFS-0755` .. `PF-IFS-0755` | 1 | 1 | `docs/Documentation_Officielle/RJSF-ST-00_Strategie-V2-vers-V3_Vue-Ensemble.pdf` |

---

## 3. Catalogue organisé de haut en bas (Colonne 1 = Clé Pivot identique au `.xlsx`)

### 3.1 Plateforme Front, Zone Tampon Socle, Natures & Inscriptions (171)

| Clé Pivot | Nom de l’objet / fonction | Nature | Portée & Réutilisation | Fichier code / SQL | Signature / Rôle |
| :--- | :--- | :--- | :--- | :--- | :--- |
| `PF-IFS-0001` | `SectionHome` | Composant Angular | Partagé Interface (Socle Front) | `web/src/app/platform/section-home.ts` | selector="app-section-home" — — |
| `PF-IFS-0002` | `ANCIENNES_ADRESSES_REGLAGE_DU_SITE` | Constante / Déclaration TS | Partagé Interface (Socle Front) | `web/src/app/platform/reglage-du-site.ts` | Les adresses de l'ancienne page Réglage du site ('' : la page elle-même) et la page de Réglages qui les a reprises. |
| `PF-IFS-0003` | `applicationOf` | Constante / Déclaration TS | Partagé Interface (Socle Front) | `web/src/app/platform/applications.ts` | — |
| `PF-IFS-0004` | `APPLICATIONS` | Constante / Déclaration TS | Partagé Interface (Socle Front) | `web/src/app/platform/applications.ts` | BPM-Astra est l'application BPM du site : elle présente les écrans métier de 'bpm/' (catalogue 'bpm.screens.ts'). Mon projet de vie es… |
| `PF-IFS-0005` | `applicationUrl` | Constante / Déclaration TS | Partagé Interface (Socle Front) | `web/src/app/platform/cadre.ts` | Liens vers les sections de l'interface standard (Mon projet de vie) sans charger son catalogue d'écrans. |
| `PF-IFS-0006` | `BANDE_APPLICATIONS_AUTONOMES` | Constante / Déclaration TS | Partagé Interface (Socle Front) | `web/src/app/platform/applications-autonomes.ts` | La bande de l'accueil des modules qui présente les applications autonomes. |
| `PF-IFS-0007` | `categorieDe` | Constante / Déclaration TS | Partagé Interface (Socle Front) | `web/src/app/platform/reglage-du-site.ts` | Catégorie d'une page de la section. |
| `PF-IFS-0008` | `CATEGORIES_REGLAGES` | Constante / Déclaration TS | Partagé Interface (Socle Front) | `web/src/app/platform/reglage-du-site.ts` | — |
| `PF-IFS-0009` | `contentSections` | Constante / Déclaration TS | Partagé Interface (Socle Front) | `web/src/app/platform/application.ts` | Les sections de contenu d'une adresse : [identifiant du titre, libellé]. |
| `PF-IFS-0010` | `defaultApplicationHome` | Constante / Déclaration TS | Partagé Interface (Socle Front) | `web/src/app/platform/applications.ts` | L'accueil de l'application par défaut : la racine du site l'ouvre (sinon le portail des modules). |
| `PF-IFS-0011` | `defaultApplicationId` | Constante / Déclaration TS | Partagé Interface (Socle Front) | `web/src/app/platform/applications.ts` | L'application ouverte par défaut dans les ateliers (Navigation system). |
| `PF-IFS-0012` | `DIRECTIVES_VIDES` | Constante / Déclaration TS | Partagé Interface (Socle Front) | `web/src/app/platform/tampon/contrats-flux.ts` | — |
| `PF-IFS-0013` | `ESPACES_AUTONOMES` | Constante / Déclaration TS | Partagé Interface (Socle Front) | `web/src/app/platform/applications.ts` | — |
| `PF-IFS-0014` | `espacesAutonomes` | Constante / Déclaration TS | Partagé Interface (Socle Front) | `web/src/app/platform/applications-autonomes.ts` | — |
| `PF-IFS-0015` | `FICHES_SEMANTIQUES` | Constante / Déclaration TS | Partagé Interface (Socle Front) | `web/src/app/platform/target.ts` | Les fiches d'une adresse neutre ('/forecast/<tête>/<id>') : la tête du chemin et la cible qu'elle ouvre. |
| `PF-IFS-0016` | `flowsFrom` | Constante / Déclaration TS | Partagé Interface (Socle Front) | `web/src/app/platform/sections.ts` | Ce qu'une section donne aux autres. |
| `PF-IFS-0017` | `flowsInto` | Constante / Déclaration TS | Partagé Interface (Socle Front) | `web/src/app/platform/sections.ts` | Ce qu'une section reçoit des autres. |
| `PF-IFS-0018` | `INTERFACES_INSCRITES` | Constante / Déclaration TS | Partagé Interface (Socle Front) | `web/src/app/platform/interfaces.gen.ts` | Les interfaces inscrites, dans l'ordre de leur numéro. |
| `PF-IFS-0019` | `KIND_OF_PREFIX` | Constante / Déclaration TS | Partagé Interface (Socle Front) | `web/src/app/platform/natures.gen.ts` | Natures d'objet, par préfixe d'identifiant (les mêmes que le registre de l'API). |
| `PF-IFS-0020` | `kindOfId` | Constante / Déclaration TS | Partagé Interface (Socle Front) | `web/src/app/platform/source-link.ts` | Nature d'un objet d'après son ID ('prj_…' → coreProject) ; null si le préfixe est inconnu. |
| `PF-IFS-0021` | `ongletDe` | Constante / Déclaration TS | Partagé Interface (Socle Front) | `web/src/app/platform/reglage-du-site.ts` | L'onglet d'une page. |
| `PF-IFS-0022` | `ONGLETS_REGLAGES` | Constante / Déclaration TS | Partagé Interface (Socle Front) | `web/src/app/platform/reglage-du-site.ts` | — |
| `PF-IFS-0023` | `ongletsDe` | Constante / Déclaration TS | Partagé Interface (Socle Front) | `web/src/app/platform/reglage-du-site.ts` | Les onglets qui ont au moins une page parmi celles données, dans leur ordre, avec ces pages. |
| `PF-IFS-0024` | `openAction` | Constante / Déclaration TS | Partagé Interface (Socle Front) | `web/src/app/platform/application.ts` | Une action qui ouvre une autre destination (sous-page ou espace), sans paramètre de commande. |
| `PF-IFS-0025` | `PLAN_ROOT` | Constante / Déclaration TS | Partagé Interface (Socle Front) | `web/src/app/platform/application.ts` | Le chemin des accueils génériques : '/zones/<zone>' et '/zones/<zone>/<section>'. |
| `PF-IFS-0026` | `REDIRECTIONS_REGLAGES` | Constante / Déclaration TS | Partagé Interface (Socle Front) | `web/src/app/platform/reglage-du-site.ts` | Les routes et le plan du site partagent la même résolution des anciens favoris, même sans l’application Astra. |
| `PF-IFS-0027` | `REGLAGE_DU_SITE_URL` | Constante / Déclaration TS | Partagé Interface (Socle Front) | `web/src/app/platform/reglage-du-site.ts` | Ancienne page « Réglage du site » (1/12/2026), retirée le 10/12/2026 : ses adresses mènent aux pages de Réglages. |
| `PF-IFS-0028` | `REGLAGES_LABEL` | Constante / Déclaration TS | Partagé Interface (Socle Front) | `web/src/app/platform/reglage-du-site.ts` | — |
| `PF-IFS-0029` | `REGLAGES_PAGES` | Constante / Déclaration TS | Partagé Interface (Socle Front) | `web/src/app/platform/reglage-du-site.ts` | Les pages de la section, dans l'ordre des onglets puis de leurs pages (menu, onglets, parcours). |
| `PF-IFS-0030` | `REGLAGES_REDIRECTIONS` | Constante / Déclaration TS | Partagé Interface (Socle Front) | `web/src/app/platform/reglage-du-site.ts` | Anciennes adresses de la section, servies en redirection vers la page qui les a reprises. |
| `PF-IFS-0031` | `REGLAGES_ROLE` | Constante / Déclaration TS | Partagé Interface (Socle Front) | `web/src/app/platform/reglage-du-site.ts` | — |
| `PF-IFS-0032` | `REGLAGES_URL` | Constante / Déclaration TS | Partagé Interface (Socle Front) | `web/src/app/platform/reglage-du-site.ts` | ---------- Section technique « Réglages » (3/12/2026) ---------- Le Réglage du site devient une section à part entière, bâtie comme le… |
| `PF-IFS-0033` | `reglagesUrl` | Constante / Déclaration TS | Partagé Interface (Socle Front) | `web/src/app/platform/reglage-du-site.ts` | — |
| `PF-IFS-0034` | `routesAutonomes` | Constante / Déclaration TS | Partagé Interface (Socle Front) | `web/src/app/platform/applications-autonomes.ts` | La route de chaque espace : une adresse par application ; elle navigue en interne par ses paramètres ('?theme='…). |
| `PF-IFS-0035` | `SECTION_FLOWS` | Constante / Déclaration TS | Partagé Interface (Socle Front) | `web/src/app/platform/sections.ts` | Les neuf flux entre sections : la boucle du projet de vie. |
| `PF-IFS-0036` | `SECTION_IDENTITY_TONES` | Constante / Déclaration TS | Partagé Interface (Socle Front) | `web/src/app/platform/install-application.ts` | Les couleurs d'identité de section disponibles pour toute application ('styles/_bpm-application.scss'). |
| `PF-IFS-0037` | `sectionHome` | Constante / Déclaration TS | Partagé Interface (Socle Front) | `web/src/app/platform/cadre.ts` | — |
| `PF-IFS-0038` | `sectionOf` | Constante / Déclaration TS | Partagé Interface (Socle Front) | `web/src/app/platform/sections.ts` | — |
| `PF-IFS-0039` | `SITE_SECTIONS` | Constante / Déclaration TS | Partagé Interface (Socle Front) | `web/src/app/platform/sections.ts` | Les cinq sections du site, dans l'ordre du menu (les 4 zones techniques 'M_', 'FN_', 'REG_', 'SY_' portent 'technique: true'). |
| `PF-IFS-0040` | `sourceLinkOfId` | Constante / Déclaration TS | Partagé Interface (Socle Front) | `web/src/app/platform/source-link.ts` | Comme 'sourceLink', la nature étant lue dans l'ID. |
| `PF-IFS-0041` | `subpage` | Constante / Déclaration TS | Partagé Interface (Socle Front) | `web/src/app/platform/application.ts` | Une sous-page : son adresse, la page dont elle dépend, sa clé, son libellé, son intention et son écran. |
| `PF-IFS-0042` | `ZONE_APPLICATIONS_AUTONOMES` | Constante / Déclaration TS | Partagé Interface (Socle Front) | `web/src/app/platform/applications-autonomes.ts` | Identifiant de la zone : ses applications ont leur propre interface, sans la barre de parcours du site. |
| `PF-IFS-0043` | `applicationPaths` | Fonction TS exportée | Partagé Interface (Socle Front) | `web/src/app/platform/install-application.ts` | Les adresses qu'une déclaration sait servir : ses routes et ses sous-pages. |
| `PF-IFS-0044` | `auditApplication` | Fonction TS exportée | Partagé Interface (Socle Front) | `web/src/app/platform/install-application.ts` | Les écarts aux règles du Navigation system (N2 à N9) d'une application installée. |
| `PF-IFS-0045` | `checkApplication` | Fonction TS exportée | Partagé Interface (Socle Front) | `web/src/app/platform/install-application.ts` | Les défauts d'une déclaration, en clair. Une liste vide : l'application peut être inscrite telle quelle. |
| `PF-IFS-0046` | `creerChargeurTampon` | Fonction TS exportée | Partagé Interface (Socle Front) | `web/src/app/platform/tampon/tampon-contexte.ts` | Lecture réactive protégée contre les réponses périmées : seule la réponse de la dernière demande (même utilisateur, même clé, même ver… |
| `PF-IFS-0047` | `creerCollecte` | Fonction TS exportée | Partagé Interface (Socle Front) | `web/src/app/platform/tampon/contrats-flux.ts` | Construit une CollecteUtilisateur typée (Classe 2) depuis une intention et une saisie utilisateur. |
| `PF-IFS-0048` | `creerDerniereLecture` | Fonction TS exportée | Partagé Interface (Socle Front) | `web/src/app/platform/tampon/relais-simple.ts` | Lecture relancée au fil des changements : une réponse dépassée par une demande plus récente est ignorée. |
| `PF-IFS-0049` | `creerEcriture` | Fonction TS exportée | Partagé Interface (Socle Front) | `web/src/app/platform/tampon/relais-simple.ts` | Une écriture simple ; 'traduire' donne à l'écran l'erreur dont il a besoin (un message, un champ, un conflit). Son second argument est… |
| `PF-IFS-0050` | `creerEcritureParLigne` | Fonction TS exportée | Partagé Interface (Socle Front) | `web/src/app/platform/tampon/relais-simple.ts` | Écritures d'un tableau dont chaque ligne s'enregistre seule ; 'refuser' pose l'erreur sur la ligne concernée. |
| `PF-IFS-0051` | `creerLectureTampon` | Fonction TS exportée | Partagé Interface (Socle Front) | `web/src/app/platform/tampon/relais-ecran.ts` | Lecture réactive standardisée de la Zone Tampon ('S5') : encapsule 'creerChargeurTampon' (anti-péremption, changement de compte, rafra… |
| `PF-IFS-0052` | `creerRelaisAction` | Fonction TS exportée | Partagé Interface (Socle Front) | `web/src/app/platform/tampon/relais-action.ts` | Crée un Relais d'action standardisé (à appeler dans un contexte d'injection Angular de la Zone Tampon). |
| `PF-IFS-0053` | `creerRelaisEcran` | Fonction TS exportée | Partagé Interface (Socle Front) | `web/src/app/platform/tampon/relais-ecran.ts` | Crée un Relais d'écran standardisé (à appeler dans un contexte d'injection Angular de la Zone Tampon). |
| `PF-IFS-0054` | `creerRelaisNavigation` | Fonction TS exportée | Partagé Interface (Socle Front) | `web/src/app/platform/tampon/relais-navigation.ts` | À appeler dans un contexte d'injection Angular (relais/contrôleur de la Zone Tampon). |
| `PF-IFS-0055` | `etatRequeteUrl` | Fonction TS exportée | Partagé Interface (Socle Front) | `web/src/app/platform/tampon/tampon-contexte.ts` | Même contrat qu'un signal de formulaire, avec l'URL comme source pour les retours et reprises. |
| `PF-IFS-0056` | `installApplication` | Fonction TS exportée | Partagé Interface (Socle Front) | `web/src/app/platform/install-application.ts` | Branche une application dans la plateforme et rend de quoi la retirer. Refuse une déclaration incomplète ou en collision : rien n'est … |
| `PF-IFS-0057` | `overviewSection` | Fonction TS exportée | Partagé Interface (Socle Front) | `web/src/app/platform/application.ts` | La section « Vue d'ensemble » d'une zone : son accueil commun. |
| `PF-IFS-0058` | `pageAReglerDepuis` | Fonction TS exportée | Partagé Interface (Socle Front) | `web/src/app/platform/reglage-du-site.ts` | Bouton « Réglages de cette page » : l'adresse de la page affichée, à passer à la Vue d'ensemble ('?page='). Rien hors d'une page du si… |
| `PF-IFS-0059` | `parseFallbackLink` | Fonction TS exportée | Partagé Interface (Socle Front) | `web/src/app/platform/target.ts` | Découpe une adresse historique ('/chemin?a=1#ancre') en 'ResolvedTarget'. |
| `PF-IFS-0060` | `projeterDirectivesNeutres` | Fonction TS exportée | Partagé Interface (Socle Front) | `web/src/app/platform/tampon/contrats-flux.ts` | Projette les capacités et actions du tampon en 'DirectivesNeutres' consommables par la Présentation pure. |
| `PF-IFS-0061` | `resolveSemanticTarget` | Fonction TS exportée | Partagé Interface (Socle Front) | `web/src/app/platform/target.ts` | Résout une cible sémantique dans l'application active (ou la première qui la connaît). |
| `PF-IFS-0062` | `sectionsApplicationsAutonomes` | Fonction TS exportée | Partagé Interface (Socle Front) | `web/src/app/platform/applications-autonomes.ts` | Une section par application autonome, qui s'ouvre directement sur son espace. |
| `PF-IFS-0063` | `settingsMenuApplication` | Fonction TS exportée | Partagé Interface (Socle Front) | `web/src/app/platform/applications.ts` | Un lien direct vers la zone partagée garde un menu même dans un nouvel onglet. |
| `PF-IFS-0064` | `sourceLink` | Fonction TS exportée | Partagé Interface (Socle Front) | `web/src/app/platform/source-link.ts` | L'adresse où se gère un objet, dans l'application qui le déclare ; null si aucune ne sait l'ouvrir. |
| `PF-IFS-0065` | `traduireErreurTampon` | Fonction TS exportée | Partagé Interface (Socle Front) | `web/src/app/platform/tampon/relais-erreur.ts` | Traduit n'importe quelle erreur réseau/API en Classe 4f ('DiagnosticErreur') + projection neutre pour la vue. |
| `PF-IFS-0066` | `vueInitiale` | Fonction TS exportée | Partagé Interface (Socle Front) | `web/src/app/platform/tampon/contrats-flux.ts` | Construit une VueUtilisateur initiale (avant la première réponse serveur). |
| `PF-IFS-0067` | `zoneApplicationsAutonomes` | Fonction TS exportée | Partagé Interface (Socle Front) | `web/src/app/platform/applications-autonomes.ts` | La zone « Applications autonomes » (au même niveau que les autres zones), ou rien tant qu'aucune n'est inscrite. |
| `PF-IFS-0068` | `ActionInscrite` | Interface / Contrat TS | Partagé Interface (Socle Front) | `web/src/app/platform/inscription.ts` | Un geste de la page, montré dans ses onglets et dans la palette (⌘K). |
| `PF-IFS-0069` | `ApplicationActionContext` | Interface / Contrat TS | Partagé Interface (Socle Front) | `web/src/app/platform/application.ts` | Là où se trouve l'utilisateur quand la palette demande ses actions rapides à l'application. |
| `PF-IFS-0070` | `ApplicationDeclaration` | Interface / Contrat TS | Partagé Interface (Socle Front) | `web/src/app/platform/application.ts` | — |
| `PF-IFS-0071` | `ApplicationDetail` | Interface / Contrat TS | Partagé Interface (Socle Front) | `web/src/app/platform/application.ts` | Une adresse de détail rattachée à une page du plan (fil d'Ariane et menu). |
| `PF-IFS-0072` | `ApplicationObject` | Interface / Contrat TS | Partagé Interface (Socle Front) | `web/src/app/platform/application.ts` | Une fiche : un objet ouvert dans une page, dont les sous-pages deviennent les onglets du bandeau. |
| `PF-IFS-0073` | `CapacitesDroits` | Interface / Contrat TS | Partagé Interface (Socle Front) | `web/src/app/platform/tampon/contrats-flux.ts` | Classe 4c — Capacités, droits & gardes (traduits en booléens neutres pour la Présentation). |
| `PF-IFS-0074` | `ChargeurTampon` | Interface / Contrat TS | Partagé Interface (Socle Front) | `web/src/app/platform/tampon/tampon-contexte.ts` | — |
| `PF-IFS-0075` | `CollecteUtilisateur` | Interface / Contrat TS | Partagé Interface (Socle Front) | `web/src/app/platform/tampon/contrats-flux.ts` | CLASSE 2 — CollecteUtilisateur (Entrant Visible) : Seul flux autorisé à sortir d'un composant de Présentation pure vers la Zone Tampon. |
| `PF-IFS-0076` | `ContexteTechniqueEntrant` | Interface / Contrat TS | Partagé Interface (Socle Front) | `web/src/app/platform/tampon/contrats-flux.ts` | CLASSE 3 — ContexteTechniqueEntrant (Entrant Invisible) : 100 % produit et injecté par la Zone Tampon et les intercepteurs ; interdit … |
| `PF-IFS-0077` | `DiagnosticErreur` | Interface / Contrat TS | Partagé Interface (Socle Front) | `web/src/app/platform/tampon/contrats-flux.ts` | Classe 4f — Erreurs structurées & diagnostic (traduites en messages neutres par le tampon). |
| `PF-IFS-0078` | `DirectivesNeutres` | Interface / Contrat TS | Partagé Interface (Socle Front) | `web/src/app/platform/tampon/contrats-flux.ts` | Projection neutre de la Classe 4 autorisée à franchir la Frontière #1 vers la Présentation pure : uniquement des capacités booléennes,… |
| `PF-IFS-0079` | `DraftHandle` | Interface / Contrat TS | Partagé Interface (Socle Front) | `web/src/app/platform/tampon/tampon-brouillons.ts` | — |
| `PF-IFS-0080` | `Ecriture` | Interface / Contrat TS | Partagé Interface (Socle Front) | `web/src/app/platform/tampon/relais-simple.ts` | — |
| `PF-IFS-0081` | `EcritureParLigne` | Interface / Contrat TS | Partagé Interface (Socle Front) | `web/src/app/platform/tampon/relais-simple.ts` | — |
| `PF-IFS-0082` | `ErreurLectureTampon` | Interface / Contrat TS | Partagé Interface (Socle Front) | `web/src/app/platform/tampon/relais-ecran.ts` | — |
| `PF-IFS-0083` | `ErreurTraduite` | Interface / Contrat TS | Partagé Interface (Socle Front) | `web/src/app/platform/tampon/relais-erreur.ts` | — |
| `PF-IFS-0084` | `EspaceAutonome` | Interface / Contrat TS | Partagé Interface (Socle Front) | `web/src/app/platform/applications-autonomes.ts` | — |
| `PF-IFS-0085` | `EspaceInscrit` | Interface / Contrat TS | Partagé Interface (Socle Front) | `web/src/app/platform/inscription.ts` | Espace propre d'une application autonome, hors du parcours hôte : sa propre adresse, servie dans l'interface habituelle du site, et un… |
| `PF-IFS-0086` | `IdentiteConcurrence` | Interface / Contrat TS | Partagé Interface (Socle Front) | `web/src/app/platform/tampon/contrats-flux.ts` | Classe 4a — Identité & concurrence (conservée dans le tampon, jamais affichée ni exposée brute). |
| `PF-IFS-0087` | `InscriptionApplication` | Interface / Contrat TS | Partagé Interface (Socle Front) | `web/src/app/platform/inscription.ts` | — |
| `PF-IFS-0088` | `LectureTampon` | Interface / Contrat TS | Partagé Interface (Socle Front) | `web/src/app/platform/tampon/relais-ecran.ts` | — |
| `PF-IFS-0089` | `OngletReglages` | Interface / Contrat TS | Partagé Interface (Socle Front) | `web/src/app/platform/reglage-du-site.ts` | — |
| `PF-IFS-0090` | `OngletVisible` | Interface / Contrat TS | Partagé Interface (Socle Front) | `web/src/app/platform/reglage-du-site.ts` | Un onglet et ses pages visibles. |
| `PF-IFS-0091` | `OptionsRelaisAction` | Interface / Contrat TS | Partagé Interface (Socle Front) | `web/src/app/platform/tampon/relais-action.ts` | — |
| `PF-IFS-0092` | `OptionsRelaisEcran` | Interface / Contrat TS | Partagé Interface (Socle Front) | `web/src/app/platform/tampon/relais-ecran.ts` | — |
| `PF-IFS-0093` | `PageInscrite` | Interface / Contrat TS | Partagé Interface (Socle Front) | `web/src/app/platform/inscription.ts` | Point d'inscription des applications autonomes (de section ou hybrides) dans le site. Chaque application déclare ici, depuis son propr… |
| `PF-IFS-0094` | `PageReglages` | Interface / Contrat TS | Partagé Interface (Socle Front) | `web/src/app/platform/reglage-du-site.ts` | — |
| `PF-IFS-0095` | `ParametrageAffichage` | Interface / Contrat TS | Partagé Interface (Socle Front) | `web/src/app/platform/tampon/contrats-flux.ts` | Classe 4e — Paramétrage technique d'affichage (niveaux, formats, clés RJSF TM). |
| `PF-IFS-0096` | `PilotageInterface` | Interface / Contrat TS | Partagé Interface (Socle Front) | `web/src/app/platform/tampon/contrats-flux.ts` | CLASSE 4 — PilotageInterface (Sortant Invisible, 6 sous-types 4a–4f) : Consommée exclusivement dans la Zone Tampon ; jamais transmise … |
| `PF-IFS-0097` | `ProjectionEcran` | Interface / Contrat TS | Partagé Interface (Socle Front) | `web/src/app/platform/tampon/relais-ecran.ts` | — |
| `PF-IFS-0098` | `RelaisAction` | Interface / Contrat TS | Partagé Interface (Socle Front) | `web/src/app/platform/tampon/relais-action.ts` | — |
| `PF-IFS-0099` | `RelaisEcran` | Interface / Contrat TS | Partagé Interface (Socle Front) | `web/src/app/platform/tampon/relais-ecran.ts` | — |
| `PF-IFS-0100` | `RelaisNavigation` | Interface / Contrat TS | Partagé Interface (Socle Front) | `web/src/app/platform/tampon/relais-navigation.ts` | — |
| `PF-IFS-0101` | `ResolvedTarget` | Interface / Contrat TS | Partagé Interface (Socle Front) | `web/src/app/platform/target.ts` | Destination résolue dans une interface du site (chemin, query params, fragment). |
| `PF-IFS-0102` | `RoutageSemantique` | Interface / Contrat TS | Partagé Interface (Socle Front) | `web/src/app/platform/tampon/contrats-flux.ts` | Classe 4b — Routage & cibles sémantiques (résolues dans le tampon en callbacks neutres). |
| `PF-IFS-0103` | `SectionAlone` | Interface / Contrat TS | Partagé Interface (Socle Front) | `web/src/app/platform/section-home.ts` | État « section seule » : ce qui manque en entrée, et le geste qui permet d'avancer quand même. |
| `PF-IFS-0104` | `SectionFlow` | Interface / Contrat TS | Partagé Interface (Socle Front) | `web/src/app/platform/sections.ts` | — |
| `PF-IFS-0105` | `SectionIndicator` | Interface / Contrat TS | Partagé Interface (Socle Front) | `web/src/app/platform/section-home.ts` | Un indicateur de l'accueil d'une section : son chiffre phare ou un compte utile. |
| `PF-IFS-0106` | `SiteSection` | Interface / Contrat TS | Partagé Interface (Socle Front) | `web/src/app/platform/sections.ts` | — |
| `PF-IFS-0107` | `SourceLink` | Interface / Contrat TS | Partagé Interface (Socle Front) | `web/src/app/platform/application.ts` | Une adresse de la section propriétaire, avec sa lecture éventuelle (filtres, fenêtre ouverte). |
| `PF-IFS-0108` | `SourceRef` | Interface / Contrat TS | Partagé Interface (Socle Front) | `web/src/app/platform/application.ts` | L'objet à ouvrir à sa source : son ID, et ce qu'on sait de lui quand l'adresse en dépend (son projet…). |
| `PF-IFS-0109` | `SuiteLecture` | Interface / Contrat TS | Partagé Interface (Socle Front) | `web/src/app/platform/tampon/relais-simple.ts` | — |
| `PF-IFS-0110` | `TempsReel` | Interface / Contrat TS | Partagé Interface (Socle Front) | `web/src/app/platform/tampon/contrats-flux.ts` | Classe 4d — Temps réel & fraîcheur (SSE '/api/changes', resync, draining). |
| `PF-IFS-0111` | `VueUtilisateur` | Interface / Contrat TS | Partagé Interface (Socle Front) | `web/src/app/platform/tampon/contrats-flux.ts` | CLASSE 1 — VueUtilisateur (Sortant Visible) : Seul flux de données autorisé à entrer dans un composant de Présentation pure. |
| `PF-IFS-0112` | `TamponContextePage.q` | Méthode publique TS | Partagé Interface (Socle Front) | `web/src/app/platform/tampon/tampon-contexte.ts` | (name: string) |
| `PF-IFS-0113` | `TamponContextePage.setQuery` | Méthode publique TS | Partagé Interface (Socle Front) | `web/src/app/platform/tampon/tampon-contexte.ts` | Fusionne des paramètres d'URL ; 'null' ou '' retire le paramètre. |
| `PF-IFS-0114` | `TamponRafraichissement.bump` | Méthode publique TS | Partagé Interface (Socle Front) | `web/src/app/platform/tampon/tampon-contexte.ts` | () |
| `PF-IFS-0115` | `TargetNavigation.activeApplicationId` | Méthode publique TS | Partagé Interface (Socle Front) | `web/src/app/platform/target.ts` | (url = this.router.url) |
| `PF-IFS-0116` | `TargetNavigation.navigate` | Méthode publique TS | Partagé Interface (Socle Front) | `web/src/app/platform/target.ts` | (target: SemanticTarget ¦ null ¦ undefined, fallbackLink?: string ¦ null, extraQuery?: Params) |
| `PF-IFS-0117` | `export*:../core/format` | Ré-export baril TS | Partagé Interface (Socle Front) | `web/src/app/platform/grand-noyau.ts` | Ré-export complet de ../core/format |
| `PF-IFS-0118` | `export*:./contrats-flux` | Ré-export baril TS | Partagé Interface (Socle Front) | `web/src/app/platform/tampon/index.ts` | Ré-export complet de ./contrats-flux |
| `PF-IFS-0119` | `export*:./relais-action` | Ré-export baril TS | Partagé Interface (Socle Front) | `web/src/app/platform/tampon/index.ts` | Ré-export complet de ./relais-action |
| `PF-IFS-0120` | `export*:./relais-ecran` | Ré-export baril TS | Partagé Interface (Socle Front) | `web/src/app/platform/tampon/index.ts` | Ré-export complet de ./relais-ecran |
| `PF-IFS-0121` | `export*:./relais-erreur` | Ré-export baril TS | Partagé Interface (Socle Front) | `web/src/app/platform/tampon/index.ts` | Ré-export complet de ./relais-erreur |
| `PF-IFS-0122` | `export*:./relais-navigation` | Ré-export baril TS | Partagé Interface (Socle Front) | `web/src/app/platform/tampon/index.ts` | Ré-export complet de ./relais-navigation |
| `PF-IFS-0123` | `export*:./relais-simple` | Ré-export baril TS | Partagé Interface (Socle Front) | `web/src/app/platform/tampon/index.ts` | Ré-export complet de ./relais-simple |
| `PF-IFS-0124` | `export*:./tampon-brouillons` | Ré-export baril TS | Partagé Interface (Socle Front) | `web/src/app/platform/tampon/index.ts` | Ré-export complet de ./tampon-brouillons |
| `PF-IFS-0125` | `export*:./tampon-contexte` | Ré-export baril TS | Partagé Interface (Socle Front) | `web/src/app/platform/tampon/index.ts` | Ré-export complet de ./tampon-contexte |
| `PF-IFS-0126` | `Api` | Ré-export TS | Partagé Interface (Socle Front) | `web/src/app/platform/grand-noyau.ts` | Depuis ../core/api.service |
| `PF-IFS-0127` | `ApiError` | Ré-export TS | Partagé Interface (Socle Front) | `web/src/app/platform/grand-noyau.ts` | Depuis ../core/api.service |
| `PF-IFS-0128` | `DataChanges` | Ré-export TS | Partagé Interface (Socle Front) | `web/src/app/platform/grand-noyau.ts` | Depuis ../core/data-changes |
| `PF-IFS-0129` | `epargneAtteinte` | Ré-export TS | Partagé Interface (Socle Front) | `web/src/app/platform/grand-noyau.ts` | Depuis ../core/seuils |
| `PF-IFS-0130` | `FigureLabelPipe` | Ré-export TS | Partagé Interface (Socle Front) | `web/src/app/platform/grand-noyau.ts` | Depuis ../core/figure-labels |
| `PF-IFS-0131` | `flowsFrom` | Ré-export TS | Partagé Interface (Socle Front) | `web/src/app/platform/grand-noyau.ts` | Depuis ./sections |
| `PF-IFS-0132` | `flowsInto` | Ré-export TS | Partagé Interface (Socle Front) | `web/src/app/platform/grand-noyau.ts` | Depuis ./sections |
| `PF-IFS-0133` | `kindOfId` | Ré-export TS | Partagé Interface (Socle Front) | `web/src/app/platform/grand-noyau.ts` | Depuis ./source-link |
| `PF-IFS-0134` | `listeDApplication` | Ré-export TS | Partagé Interface (Socle Front) | `web/src/app/platform/grand-noyau.ts` | Depuis ../core/listes |
| `PF-IFS-0135` | `listeDuSite` | Ré-export TS | Partagé Interface (Socle Front) | `web/src/app/platform/grand-noyau.ts` | Depuis ../core/listes |
| `PF-IFS-0136` | `newRequestKey` | Ré-export TS | Partagé Interface (Socle Front) | `web/src/app/platform/grand-noyau.ts` | Depuis ../core/api.service |
| `PF-IFS-0137` | `parseFallbackLink` | Ré-export TS | Partagé Interface (Socle Front) | `web/src/app/platform/grand-noyau.ts` | Depuis ./target |
| `PF-IFS-0138` | `RecetteContext` | Ré-export TS | Partagé Interface (Socle Front) | `web/src/app/platform/grand-noyau.ts` | Depuis ../core/api.service |
| `PF-IFS-0139` | `ReglagesApplicationsService` | Ré-export TS | Partagé Interface (Socle Front) | `web/src/app/platform/grand-noyau.ts` | Depuis ../core/reglages-applications |
| `PF-IFS-0140` | `ReglagesDApplication` | Ré-export TS | Partagé Interface (Socle Front) | `web/src/app/platform/grand-noyau.ts` | Depuis ../core/reglages-applications |
| `PF-IFS-0141` | `resolveSemanticTarget` | Ré-export TS | Partagé Interface (Socle Front) | `web/src/app/platform/grand-noyau.ts` | Depuis ./target |
| `PF-IFS-0142` | `SECTION_FLOWS` | Ré-export TS | Partagé Interface (Socle Front) | `web/src/app/platform/grand-noyau.ts` | Depuis ./sections |
| `PF-IFS-0143` | `SectionAlone` | Ré-export TS | Partagé Interface (Socle Front) | `web/src/app/platform/grand-noyau.ts` | Depuis ./section-home |
| `PF-IFS-0144` | `SectionFlow` | Ré-export TS | Partagé Interface (Socle Front) | `web/src/app/platform/grand-noyau.ts` | Depuis ./sections |
| `PF-IFS-0145` | `SectionHome` | Ré-export TS | Partagé Interface (Socle Front) | `web/src/app/platform/grand-noyau.ts` | Depuis ./section-home |
| `PF-IFS-0146` | `SectionIndicator` | Ré-export TS | Partagé Interface (Socle Front) | `web/src/app/platform/grand-noyau.ts` | Depuis ./section-home |
| `PF-IFS-0147` | `SectionKey` | Ré-export TS | Partagé Interface (Socle Front) | `web/src/app/platform/grand-noyau.ts` | Depuis ./sections |
| `PF-IFS-0148` | `sectionOf` | Ré-export TS | Partagé Interface (Socle Front) | `web/src/app/platform/grand-noyau.ts` | Depuis ./sections |
| `PF-IFS-0149` | `seuils` | Ré-export TS | Partagé Interface (Socle Front) | `web/src/app/platform/grand-noyau.ts` | Depuis ../core/seuils |
| `PF-IFS-0150` | `Seuils` | Ré-export TS | Partagé Interface (Socle Front) | `web/src/app/platform/grand-noyau.ts` | Depuis ../core/seuils |
| `PF-IFS-0151` | `SITE_SECTIONS` | Ré-export TS | Partagé Interface (Socle Front) | `web/src/app/platform/grand-noyau.ts` | Depuis ./sections |
| `PF-IFS-0152` | `SiteSection` | Ré-export TS | Partagé Interface (Socle Front) | `web/src/app/platform/grand-noyau.ts` | Depuis ./sections |
| `PF-IFS-0153` | `sourceLink` | Ré-export TS | Partagé Interface (Socle Front) | `web/src/app/platform/grand-noyau.ts` | Depuis ./source-link |
| `PF-IFS-0154` | `sourceLinkOfId` | Ré-export TS | Partagé Interface (Socle Front) | `web/src/app/platform/grand-noyau.ts` | Depuis ./source-link |
| `PF-IFS-0155` | `TargetNavigation` | Ré-export TS | Partagé Interface (Socle Front) | `web/src/app/platform/grand-noyau.ts` | Depuis ./target |
| `PF-IFS-0156` | `toApiError` | Ré-export TS | Partagé Interface (Socle Front) | `web/src/app/platform/grand-noyau.ts` | Depuis ../core/api.service |
| `PF-IFS-0157` | `toneDeConsommation` | Ré-export TS | Partagé Interface (Socle Front) | `web/src/app/platform/grand-noyau.ts` | Depuis ../core/seuils |
| `PF-IFS-0158` | `ValeurDeListe` | Ré-export TS | Partagé Interface (Socle Front) | `web/src/app/platform/grand-noyau.ts` | Depuis ../core/listes |
| `PF-IFS-0159` | `TamponBrouillons` | Service / Store Angular | Partagé Interface (Socle Front) | `web/src/app/platform/tampon/tampon-brouillons.ts` | providedIn: root — Brouillons de présentation isolés par profil utilisateur — Zone Tampon neutre ('platform/tampon/'). Aucune écriture méti… |
| `PF-IFS-0160` | `TamponContextePage` | Service / Store Angular | Partagé Interface (Socle Front) | `web/src/app/platform/tampon/tampon-contexte.ts` | local — Contexte d'écran, rafraîchissement SSE CHUB et état lié à l'URL — Zone Tampon neutre ('platform/tampon/'). Utilisable par toute int… |
| `PF-IFS-0161` | `TamponRafraichissement` | Service / Store Angular | Partagé Interface (Socle Front) | `web/src/app/platform/tampon/tampon-contexte.ts` | providedIn: root — Contexte d'écran, rafraîchissement SSE CHUB et état lié à l'URL — Zone Tampon neutre ('platform/tampon/'). Utilisable pa… |
| `PF-IFS-0162` | `TargetNavigation` | Service / Store Angular | Partagé Interface (Socle Front) | `web/src/app/platform/target.ts` | providedIn: root — — |
| `PF-IFS-0163` | `ActionErreurChub` | Type TS | Partagé Interface (Socle Front) | `web/src/app/platform/tampon/relais-erreur.ts` | — |
| `PF-IFS-0164` | `CategorieReglages` | Type TS | Partagé Interface (Socle Front) | `web/src/app/platform/reglage-du-site.ts` | Deux catégories de pages dans la section : - 'pilotage' : les pages qui rendent le site pilotable par les données qu'elles règlent (ca… |
| `PF-IFS-0165` | `FamilleErreurChub` | Type TS | Partagé Interface (Socle Front) | `web/src/app/platform/tampon/relais-erreur.ts` | Les 11 familles d'erreurs normatives de la Zone Tampon (Tome 10 §18.2). |
| `PF-IFS-0166` | `InscriptionAvecEspace` | Type TS | Partagé Interface (Socle Front) | `web/src/app/platform/applications-autonomes.ts` | Les applications autonomes qui ont leur propre espace, hors de BPM-Astra (inscription 'espace'). Le site leur donne leur adresse, serv… |
| `PF-IFS-0167` | `OngletReglagesCle` | Type TS | Partagé Interface (Socle Front) | `web/src/app/platform/reglage-du-site.ts` | Les onglets de la section (9/12/2026) : une famille de réglages par onglet, ses pages dessous. On entre par la Vue d'ensemble, qui par… |
| `PF-IFS-0168` | `PageReglagesSlug` | Type TS | Partagé Interface (Socle Front) | `web/src/app/platform/reglage-du-site.ts` | — |
| `PF-IFS-0169` | `SectionKey` | Type TS | Partagé Interface (Socle Front) | `web/src/app/platform/sections.ts` | — |
| `PF-IFS-0170` | `TargetResolver` | Type TS | Partagé Interface (Socle Front) | `web/src/app/platform/target.ts` | — |
| `PF-IFS-0171` | `TonNeutre` | Type TS | Partagé Interface (Socle Front) | `web/src/app/platform/tampon/contrats-flux.ts` | Ton neutre projeté vers la Présentation pure (jamais de code interne back-office). |

### 3.2 Services Core (API, Session/Auth, Apparence, Formats, Seuils, SSE) (372)

| Clé Pivot | Nom de l’objet / fonction | Nature | Portée & Réutilisation | Fichier code / SQL | Signature / Rôle |
| :--- | :--- | :--- | :--- | :--- | :--- |
| `PF-IFS-0172` | `ApiError` | Classe TypeScript | Partagé Interface (Socle Front) | `web/src/app/core/api-error.ts` | — |
| `PF-IFS-0173` | `AccountPage` | Composant Angular | Partagé Interface (Socle Front) | `web/src/app/core/account.page.ts` | selector="rjs-account-page" — — |
| `PF-IFS-0174` | `LoginPage` | Composant Angular | Partagé Interface (Socle Front) | `web/src/app/core/login.page.ts` | selector="rjs-login-page" — — |
| `PF-IFS-0175` | `PreferencesDuProfil` | Composant Angular | Partagé Interface (Socle Front) | `web/src/app/core/preferences-du-profil.ts` | selector="rjs-preferences-du-profil" — — |
| `PF-IFS-0176` | `ReperesDesTextes` | Composant Angular | Partagé Interface (Socle Front) | `web/src/app/core/reperes-des-textes.ts` | selector="rjs-reperes-des-textes" — — |
| `PF-IFS-0177` | `administrateurSeulement` | Constante / Déclaration TS | Partagé Interface (Socle Front) | `web/src/app/core/auth-session.ts` | Garde des pages de réglage du site : un compte qui n'est pas administrateur revient à l'accueil du site. |
| `PF-IFS-0178` | `authRequiredInterceptor` | Constante / Déclaration TS | Partagé Interface (Socle Front) | `web/src/app/core/auth-session.ts` | Connexion exigée et session absente ou expirée : la réponse 401 mène à la page de connexion. |
| `PF-IFS-0179` | `CALCULS_DU_SITE` | Constante / Déclaration TS | Partagé Interface (Socle Front) | `web/src/app/core/calculs-du-site.ts` | Formules d'origine des calculs que le site évalue (copie de la déclaration du grand noyau). |
| `PF-IFS-0180` | `cleDeListeDApplication` | Constante / Déclaration TS | Partagé Interface (Socle Front) | `web/src/app/core/listes.ts` | Clé d'une liste déclarée par une application autonome ('reglages.listes' de son donnees.json). |
| `PF-IFS-0181` | `CLIENT_ID` | Constante / Déclaration TS | Partagé Interface (Socle Front) | `web/src/app/core/data-changes.ts` | Identifiant de cet onglet : le serveur le renvoie avec chaque changement, pour ne pas se relire soi-même. |
| `PF-IFS-0182` | `COLUMNS` | Constante / Déclaration TS | Partagé Interface (Socle Front) | `web/src/app/core/models.ts` | Colonnes des tableaux de tâches : ordre fixé par le code, libellés lus dans la liste système des statuts. |
| `PF-IFS-0183` | `COULEURS_ORIGINE` | Constante / Déclaration TS | Partagé Interface (Socle Front) | `web/src/app/core/seuils.ts` | Couleurs d'origine du thème clair (montrées dans le réglage quand aucune couleur n'est choisie). |
| `PF-IFS-0184` | `dataChangesInterceptor` | Constante / Déclaration TS | Partagé Interface (Socle Front) | `web/src/app/core/data-changes.ts` | — |
| `PF-IFS-0185` | `epargneAtteinte` | Constante / Déclaration TS | Partagé Interface (Socle Front) | `web/src/app/core/seuils.ts` | Une épargne est « atteinte » à partir de la part réglée de l'épargne visée (100 % d'origine). |
| `PF-IFS-0186` | `estObligatoire` | Constante / Déclaration TS | Partagé Interface (Socle Front) | `web/src/app/core/champs-obligatoires.ts` | — |
| `PF-IFS-0187` | `ETATS_LISIBLES` | Constante / Déclaration TS | Partagé Interface (Socle Front) | `web/src/app/core/etat-du-site.ts` | Ce que dit chaque état, et ce qu'il y a à faire. |
| `PF-IFS-0188` | `familleDeLaPage` | Constante / Déclaration TS | Partagé Interface (Socle Front) | `web/src/app/core/droits-reglages.ts` | Famille de réglages d'une page de la section (null : page de l'administration seule). |
| `PF-IFS-0189` | `FORMATS_ORIGINE` | Constante / Déclaration TS | Partagé Interface (Socle Front) | `web/src/app/core/format.ts` | — |
| `PF-IFS-0190` | `isApiWrite` | Constante / Déclaration TS | Partagé Interface (Socle Front) | `web/src/app/core/data-changes.ts` | Seules les demandes POST sur le bus CHUB (hors lectures/aperçus/téléchargements) peuvent écrire. |
| `PF-IFS-0191` | `LIBELLES_CHIFFRES` | Constante / Déclaration TS | Partagé Interface (Socle Front) | `web/src/app/core/figure-labels.ts` | Nom affiché de chaque chiffre du moteur (registre des chiffres clés). Valeurs d'origine, identiques à celles du grand noyau (api/src/m… |
| `PF-IFS-0192` | `LISTES_SYSTEME` | Constante / Déclaration TS | Partagé Interface (Socle Front) | `web/src/app/core/listes.ts` | Les listes système, dans l'ordre de la page, par famille. |
| `PF-IFS-0193` | `LOGIN_PATH` | Constante / Déclaration TS | Partagé Interface (Socle Front) | `web/src/app/core/auth-session.ts` | — |
| `PF-IFS-0194` | `newRequestKey` | Constante / Déclaration TS | Partagé Interface (Socle Front) | `web/src/app/core/api-error.ts` | Clé de demande stable, à conserver pour toute nouvelle tentative de la même création. |
| `PF-IFS-0195` | `NOMS_D_ORIGINE` | Constante / Déclaration TS | Partagé Interface (Socle Front) | `web/src/app/core/noms-des-chiffres.ts` | Généré par 'npm run controle:noms -- --ecrire' d'après le serveur (calculs du serveur, dictionnaire des champs) : ne pas modifier. Nom… |
| `PF-IFS-0196` | `pageDeReglagesVisible` | Constante / Déclaration TS | Partagé Interface (Socle Front) | `web/src/app/core/droits-reglages.ts` | Garde d'une page de Réglages : sans droit de la voir, le compte va à la première page qu'il peut voir, sinon à l'accueil. |
| `PF-IFS-0197` | `PALETTE_DU_SITE` | Constante / Déclaration TS | Partagé Interface (Socle Front) | `web/src/app/core/palette.ts` | La palette du site, réglable couleur par couleur (Réglages › Paramètres du site › Palette du site). |
| `PF-IFS-0198` | `paletteDe` | Constante / Déclaration TS | Partagé Interface (Socle Front) | `web/src/app/core/seuils.ts` | — |
| `PF-IFS-0199` | `PALETTES` | Constante / Déclaration TS | Partagé Interface (Socle Front) | `web/src/app/core/seuils.ts` | Palettes réglables (Réglages › Paramètres du site › Couleurs) : pour chaque couleur, son nom, sa couleur d'origine (thème clair) et le… |
| `PF-IFS-0200` | `PRIORITY_LABEL` | Constante / Déclaration TS | Partagé Interface (Socle Front) | `web/src/app/core/models.ts` | Libellés des priorités : liste système réglable. |
| `PF-IFS-0201` | `seuils` | Constante / Déclaration TS | Partagé Interface (Socle Front) | `web/src/app/core/seuils.ts` | Les seuils en vigueur pour tout le site. |
| `PF-IFS-0202` | `SEUILS_ORIGINE` | Constante / Déclaration TS | Partagé Interface (Socle Front) | `web/src/app/core/seuils.ts` | Valeurs d'origine, en place tant que le serveur n'a pas répondu. |
| `PF-IFS-0203` | `styleApplique` | Constante / Déclaration TS | Partagé Interface (Socle Front) | `web/src/app/core/apparence.ts` | Style réellement appliqué : « Automatique » suit l'appareil (sombre éditorial s'il est en mode sombre, sinon classique). |
| `PF-IFS-0204` | `STYLES_D_INTERFACE` | Constante / Déclaration TS | Partagé Interface (Socle Front) | `web/src/app/core/apparence.ts` | — |
| `PF-IFS-0205` | `TASK_STATUS_LABEL` | Constante / Déclaration TS | Partagé Interface (Socle Front) | `web/src/app/core/models.ts` | Libellés des statuts de tâche : liste système réglable (Réglages › Formats et listes). |
| `PF-IFS-0206` | `userContextInterceptor` | Constante / Déclaration TS | Partagé Interface (Socle Front) | `web/src/app/core/api.service.ts` | — |
| `PF-IFS-0207` | `adresseDAccueil` | Fonction TS exportée | Partagé Interface (Socle Front) | `web/src/app/core/apparence.ts` | Adresse de la page d'accueil choisie (un onglet de l'interface standard), ou null pour l'accueil par défaut du site. |
| `PF-IFS-0208` | `appareilEnModeSombre` | Fonction TS exportée | Partagé Interface (Socle Front) | `web/src/app/core/apparence.ts` | Vrai quand l'appareil est réglé en mode sombre ; suit ses changements (un signal relu à chaque bascule). |
| `PF-IFS-0209` | `appliquerCalculsDuSite` | Fonction TS exportée | Partagé Interface (Socle Front) | `web/src/app/core/calculs-du-site.ts` | Applique les formules lues sur le grand noyau ; une formule illisible garde celle d'origine. |
| `PF-IFS-0210` | `appliquerCouleurs` | Fonction TS exportée | Partagé Interface (Socle Front) | `web/src/app/core/seuils.ts` | Pose (ou retire) la feuille des couleurs réglées dans la page. |
| `PF-IFS-0211` | `appliquerLocaleFormat` | Fonction TS exportée | Partagé Interface (Socle Front) | `web/src/app/core/format.ts` | Active la locale de formatage des dates/libellés d'absence ('fr' par défaut, 'en' sur choix explicite). |
| `PF-IFS-0212` | `applyChampsObligatoires` | Fonction TS exportée | Partagé Interface (Socle Front) | `web/src/app/core/champs-obligatoires.ts` | Remplace les choix en vigueur (au démarrage, puis après un réglage). |
| `PF-IFS-0213` | `applyFormats` | Fonction TS exportée | Partagé Interface (Socle Front) | `web/src/app/core/format.ts` | Applique les formats réglés (au démarrage, puis après un réglage). |
| `PF-IFS-0214` | `applyListes` | Fonction TS exportée | Partagé Interface (Socle Front) | `web/src/app/core/listes.ts` | Remplace en place les libellés et l'ordre des listes lues (les autres gardent leur valeur). |
| `PF-IFS-0215` | `applySeuils` | Fonction TS exportée | Partagé Interface (Socle Front) | `web/src/app/core/seuils.ts` | Remplace les seuils en vigueur (au démarrage, puis après un réglage). |
| `PF-IFS-0216` | `avecMention` | Fonction TS exportée | Partagé Interface (Socle Front) | `web/src/app/core/champs-obligatoires.ts` | Le libellé d'un champ, avec « obligatoire » à la place de « facultatif » (ou à la suite) quand il l'est devenu. |
| `PF-IFS-0217` | `calcul` | Fonction TS exportée | Partagé Interface (Socle Front) | `web/src/app/core/calculs-du-site.ts` | Évalue un calcul du registre sur des entrées nommées (nombres, null si inconnues). Résultat arrondi comme le grand noyau ('decimales' … |
| `PF-IFS-0218` | `cents` | Fonction TS exportée | Partagé Interface (Socle Front) | `web/src/app/core/format.ts` | Centimes → « 1 234,56 € » ; 'null' reste inconnu (jamais 0). |
| `PF-IFS-0219` | `currentFormats` | Fonction TS exportée | Partagé Interface (Socle Front) | `web/src/app/core/format.ts` | () |
| `PF-IFS-0220` | `dateEnClair` | Fonction TS exportée | Partagé Interface (Socle Front) | `web/src/app/core/format.ts` | Une date dans une forme du site. 'local: true' lit la date à l'heure locale (horodatages) ; sinon une date AAAA-MM-JJ est lue telle qu… |
| `PF-IFS-0221` | `dateHeure` | Fonction TS exportée | Partagé Interface (Socle Front) | `web/src/app/core/format.ts` | Horodatage ISO → date au format réglé, puis l'heure au format réglé : « 3 nov. 2026, 14 h 05 » (heure locale). |
| `PF-IFS-0222` | `declarationsDeLaPalette` | Fonction TS exportée | Partagé Interface (Socle Front) | `web/src/app/core/seuils.ts` | Déclarations des couleurs réglées de la palette du site (jetons '--palette-…'). |
| `PF-IFS-0223` | `enCentimes` | Fonction TS exportée | Partagé Interface (Socle Front) | `web/src/app/core/format.ts` | Montant saisi en euros → centimes (au centime près), la seule conversion des saisies du site. |
| `PF-IFS-0224` | `euros` | Fonction TS exportée | Partagé Interface (Socle Front) | `web/src/app/core/format.ts` | Montant en euros ; 'null' est une donnée inconnue, jamais affichée comme 0. |
| `PF-IFS-0225` | `eurosAbreges` | Fonction TS exportée | Partagé Interface (Socle Front) | `web/src/app/core/format.ts` | Montant d'un axe de graphique (euros) : « 12,3 k€ », « 1,2 M€ » si les grands montants sont abrégés, sinon en entier. |
| `PF-IFS-0226` | `familleDuReglage` | Fonction TS exportée | Partagé Interface (Socle Front) | `web/src/app/core/droits-reglages.ts` | Famille d'un réglage d'après sa clé : celle de son application autonome ('aa.<appli>.*'), sinon Paramètres du site. |
| `PF-IFS-0227` | `feuilleDesCouleurs` | Fonction TS exportée | Partagé Interface (Socle Front) | `web/src/app/core/seuils.ts` | Feuille qui impose les couleurs des signaux réglées partout (thèmes clair et sombre compris) ; vide si aucune. |
| `PF-IFS-0228` | `feuilleDUneSection` | Fonction TS exportée | Partagé Interface (Socle Front) | `web/src/app/core/seuils.ts` | Teinte d'une section : couleur principale, et ses nuances déduites (lien, survol, fond léger, filet, anneau du focus en thème clair ; … |
| `PF-IFS-0229` | `feuilleDuSite` | Fonction TS exportée | Partagé Interface (Socle Front) | `web/src/app/core/seuils.ts` | Feuille de toutes les couleurs réglées du site (palette, signaux, jauges, calendrier, sections) ; vide si aucune. |
| `PF-IFS-0230` | `figureValue` | Fonction TS exportée | Partagé Interface (Socle Front) | `web/src/app/core/format.ts` | Valeur d'un chiffre selon son unité ('EUR' ou '%'). |
| `PF-IFS-0231` | `formatNumber` | Fonction TS exportée | Partagé Interface (Socle Front) | `web/src/app/core/format.ts` | Nombre selon les formats réglés (séparateurs), avec 'min' à 'max' décimales. |
| `PF-IFS-0232` | `heure` | Fonction TS exportée | Partagé Interface (Socle Front) | `web/src/app/core/format.ts` | Heure d'un horodatage, au format réglé (heure locale) : « 14 h 05 » ou « 14:05 ». |
| `PF-IFS-0233` | `hours` | Fonction TS exportée | Partagé Interface (Socle Front) | `web/src/app/core/format.ts` | (value: number ¦ null ¦ undefined) |
| `PF-IFS-0234` | `isChunkLoadError` | Fonction TS exportée | Partagé Interface (Socle Front) | `web/src/app/core/chunk-recovery.ts` | (error: unknown) |
| `PF-IFS-0235` | `listeDApplication` | Fonction TS exportée | Partagé Interface (Socle Front) | `web/src/app/core/listes.ts` | La table vivante d'une liste d'application autonome : '{ clé: libellé }' dans l'ordre réglé (Réglages › Formats et listes). 'origine' … |
| `PF-IFS-0236` | `listeDuSite` | Fonction TS exportée | Partagé Interface (Socle Front) | `web/src/app/core/listes.ts` | La table vivante d'une liste système : '{ clé: libellé }' dans l'ordre réglé, mise à jour en place. |
| `PF-IFS-0237` | `localeFormatActive` | Fonction TS exportée | Partagé Interface (Socle Front) | `web/src/app/core/format.ts` | () |
| `PF-IFS-0238` | `moisAnnee` | Fonction TS exportée | Partagé Interface (Socle Front) | `web/src/app/core/format.ts` | Mois d'une date AAAA-MM-JJ : « novembre 2026 » / « November 2026 » (long) ou « nov. 26 » / « Nov 26 » (court). |
| `PF-IFS-0239` | `motifDuTexte` | Fonction TS exportée | Partagé Interface (Socle Front) | `web/src/app/core/reperes-des-textes.ts` | Ce qu'il faut chercher pour un texte : la phrase exacte, ou un motif quand elle a des valeurs. Trop court : rien. |
| `PF-IFS-0240` | `niveauSurLaPage` | Fonction TS exportée | Partagé Interface (Socle Front) | `web/src/app/core/droits-reglages.ts` | Niveau d'un compte sur une page : la page des droits est à l'administration seule. La page Paramètres du site porte aussi les réglages… |
| `PF-IFS-0241` | `pageDeLAdresse` | Fonction TS exportée | Partagé Interface (Socle Front) | `web/src/app/core/carte-des-reglages.ts` | La page de la carte qui sert une adresse du site : l'adresse exacte d'abord, sinon le modèle le plus précis (« /bpm-astra/projets/:id … |
| `PF-IFS-0242` | `pageDemandee` | Fonction TS exportée | Partagé Interface (Socle Front) | `web/src/app/core/auth-session.ts` | La page où revenir après la connexion : celle qu'une navigation est en train d'ouvrir, sinon celle affichée ; avant la première naviga… |
| `PF-IFS-0243` | `pagesDuReglage` | Fonction TS exportée | Partagé Interface (Socle Front) | `web/src/app/core/carte-des-reglages.ts` | Les pages du site où agit un réglage, toutes familles confondues. Les pages de Réglages, qui le montrent pour le régler, ne comptent p… |
| `PF-IFS-0244` | `parseAmount` | Fonction TS exportée | Partagé Interface (Socle Front) | `web/src/app/core/format.ts` | Saisie d'un montant en euros (virgule acceptée) → nombre, null si vide, 'invalid' sinon. |
| `PF-IFS-0245` | `parseHours` | Fonction TS exportée | Partagé Interface (Socle Front) | `web/src/app/core/format.ts` | (raw: string ¦ number ¦ null ¦ undefined) |
| `PF-IFS-0246` | `percentText` | Fonction TS exportée | Partagé Interface (Socle Front) | `web/src/app/core/format.ts` | Pourcentage selon les formats réglés (« 20,5 % » par défaut). |
| `PF-IFS-0247` | `plageDeDates` | Fonction TS exportée | Partagé Interface (Socle Front) | `web/src/app/core/format.ts` | Une plage de dates dans une forme du site : « 2–8 nov. », « 30 nov. – 6 déc. ». |
| `PF-IFS-0248` | `plannedTotal` | Fonction TS exportée | Partagé Interface (Socle Front) | `web/src/app/core/format.ts` | Prévu agrégé : un total incomplet est présenté comme partiel, jamais comme certain. |
| `PF-IFS-0249` | `recoverFromChunkError` | Fonction TS exportée | Partagé Interface (Socle Front) | `web/src/app/core/chunk-recovery.ts` | (error: unknown, targetUrl?: string, deps: ChunkRecoveryDeps = {}) |
| `PF-IFS-0250` | `reinitialiserCalculsDuSite` | Fonction TS exportée | Partagé Interface (Socle Front) | `web/src/app/core/calculs-du-site.ts` | Remet les formules d'origine (démarrage, tests). |
| `PF-IFS-0251` | `reinitialiserListes` | Fonction TS exportée | Partagé Interface (Socle Front) | `web/src/app/core/listes.ts` | Remet les valeurs d'origine (tests). |
| `PF-IFS-0252` | `reloadForNewBuild` | Fonction TS exportée | Partagé Interface (Socle Front) | `web/src/app/core/chunk-recovery.ts` | Rechargement contrôlé lorsqu'un nouvel identifiant de build serveur ('buildId') est annoncé via SSE ('event: ready') : garantit qu'un … |
| `PF-IFS-0253` | `reperer` | Fonction TS exportée | Partagé Interface (Socle Front) | `web/src/app/core/reperes-des-textes.ts` | Les éléments de 'racine' qui affichent chacun des textes donnés : l'élément le plus profond dont le contenu (ou un attribut lu) est ex… |
| `PF-IFS-0254` | `shortDate` | Fonction TS exportée | Partagé Interface (Socle Front) | `web/src/app/core/format.ts` | Date AAAA-MM-JJ selon le format réglé et la locale active ('fr-FR' par défaut, 'en-US' en anglais). |
| `PF-IFS-0255` | `shortId` | Fonction TS exportée | Partagé Interface (Socle Front) | `web/src/app/core/format.ts` | (id: string ¦ null ¦ undefined) |
| `PF-IFS-0256` | `signedCents` | Fonction TS exportée | Partagé Interface (Socle Front) | `web/src/app/core/format.ts` | Centimes signés → « +80,00 € » / « −20,00 € » ; le signe reste lisible sans couleur. |
| `PF-IFS-0257` | `toApiError` | Fonction TS exportée | Partagé Interface (Socle Front) | `web/src/app/core/api-error.ts` | (err: unknown) |
| `PF-IFS-0258` | `tone` | Fonction TS exportée | Partagé Interface (Socle Front) | `web/src/app/core/format.ts` | Classe d'état financier d'un montant signé : excédent, déficit, neutre ou inconnu. |
| `PF-IFS-0259` | `toneDeConsommation` | Fonction TS exportée | Partagé Interface (Socle Front) | `web/src/app/core/seuils.ts` | Ton d'une jauge de consommation (part consommée en %) : n1 sous le seuil jaune, n2 jaune, n3 orange, n4 au-delà de 100 %. |
| `PF-IFS-0260` | `AmbiguiteDuTexte` | Interface / Contrat TS | Partagé Interface (Socle Front) | `web/src/app/core/models.ts` | Un emploi d'un terme du dictionnaire à relire (Réglages › RJSF Texte Management › Débug). |
| `PF-IFS-0261` | `AnomalieDeLaNuit` | Interface / Contrat TS | Partagé Interface (Socle Front) | `web/src/app/core/etat-du-site.ts` | Une anomalie trouvée dans les données par la nuit. |
| `PF-IFS-0262` | `ApiErrorBody` | Interface / Contrat TS | Partagé Interface (Socle Front) | `web/src/app/core/models.ts` | — |
| `PF-IFS-0263` | `Apparence` | Interface / Contrat TS | Partagé Interface (Socle Front) | `web/src/app/core/apparence.ts` | L'apparence du site lue au démarrage (GET /api/reglages/apparence) : celle du profil connecté, sinon celle du site. |
| `PF-IFS-0264` | `ApplicationDeclaree` | Interface / Contrat TS | Partagé Interface (Socle Front) | `web/src/app/core/models.ts` | — |
| `PF-IFS-0265` | `AuthStatus` | Interface / Contrat TS | Partagé Interface (Socle Front) | `web/src/app/core/auth-session.ts` | Session de connexion. Le serveur dit son mode via 'CHUB.SESSION.ETAT.LIRE' : - 'local' (poste de travail) : rien ne change, le profil … |
| `PF-IFS-0266` | `BpmDashboard` | Interface / Contrat TS | Partagé Interface (Socle Front) | `web/src/app/core/models.ts` | — |
| `PF-IFS-0267` | `BudgetObject` | Interface / Contrat TS | Partagé Interface (Socle Front) | `web/src/app/core/models.ts` | — |
| `PF-IFS-0268` | `CalculALEcran` | Interface / Contrat TS | Partagé Interface (Socle Front) | `web/src/app/core/models.ts` | Un chiffre calculé par l'écran (hors registre), relevé dans les sources du site. |
| `PF-IFS-0269` | `CalculDeBase` | Interface / Contrat TS | Partagé Interface (Socle Front) | `web/src/app/core/models.ts` | Calcul de base : chiffre repris plus d'une fois dans le site (Réglage du site › Calculs de base). |
| `PF-IFS-0270` | `CalculDuSite` | Interface / Contrat TS | Partagé Interface (Socle Front) | `web/src/app/core/calculs-du-site.ts` | Un calcul à formule du registre, tel que le site l'évalue. |
| `PF-IFS-0271` | `CalculsDeBase` | Interface / Contrat TS | Partagé Interface (Socle Front) | `web/src/app/core/models.ts` | — |
| `PF-IFS-0272` | `Capitalization` | Interface / Contrat TS | Partagé Interface (Socle Front) | `web/src/app/core/models.ts` | — |
| `PF-IFS-0273` | `CarteDesReglages` | Interface / Contrat TS | Partagé Interface (Socle Front) | `web/src/app/core/models.ts` | Carte des réglages (GET /api/admin/reglages/carte) : les pages et leurs réglages, et pour chaque réglage ses pages. |
| `PF-IFS-0274` | `CasDeSituation` | Interface / Contrat TS | Partagé Interface (Socle Front) | `web/src/app/core/models.ts` | — |
| `PF-IFS-0275` | `ChampBrut` | Interface / Contrat TS | Partagé Interface (Socle Front) | `web/src/app/core/models.ts` | Un champ du dictionnaire des champs : un chiffre affiché tel quel, son nom et sa source (api/src/socle/calc/champs.mjs). |
| `PF-IFS-0276` | `ChampDeFormulaire` | Interface / Contrat TS | Partagé Interface (Socle Front) | `web/src/app/core/champs-obligatoires.ts` | — |
| `PF-IFS-0277` | `ChampFige` | Interface / Contrat TS | Partagé Interface (Socle Front) | `web/src/app/core/models.ts` | — |
| `PF-IFS-0278` | `ChampFigeDUnCompte` | Interface / Contrat TS | Partagé Interface (Socle Front) | `web/src/app/core/models.ts` | — |
| `PF-IFS-0279` | `ChampSaisi` | Interface / Contrat TS | Partagé Interface (Socle Front) | `web/src/app/core/models.ts` | Une entrée demandée à l'utilisateur (Réglages › Calculs › Champs saisis, GET /api/admin/reglages/saisies). |
| `PF-IFS-0280` | `ChampsFiges` | Interface / Contrat TS | Partagé Interface (Socle Front) | `web/src/app/core/models.ts` | — |
| `PF-IFS-0281` | `ChampsObligatoires` | Interface / Contrat TS | Partagé Interface (Socle Front) | `web/src/app/core/champs-obligatoires.ts` | — |
| `PF-IFS-0282` | `ChampsSaisis` | Interface / Contrat TS | Partagé Interface (Socle Front) | `web/src/app/core/models.ts` | — |
| `PF-IFS-0283` | `ChangementDePreference` | Interface / Contrat TS | Partagé Interface (Socle Front) | `web/src/app/core/preferences-du-profil.ts` | Un changement du journal des préférences du profil (GET /api/reglages/preferences/journal). |
| `PF-IFS-0284` | `ChunkRecoveryDeps` | Interface / Contrat TS | Partagé Interface (Socle Front) | `web/src/app/core/chunk-recovery.ts` | — |
| `PF-IFS-0285` | `ClosingPreview` | Interface / Contrat TS | Partagé Interface (Socle Front) | `web/src/app/core/models.ts` | Aperçu de clôture (C02) : même contrat que la commande ; montant réellement capitalisé. |
| `PF-IFS-0286` | `Closure` | Interface / Contrat TS | Partagé Interface (Socle Front) | `web/src/app/core/models.ts` | — |
| `PF-IFS-0287` | `CompteEtDroits` | Interface / Contrat TS | Partagé Interface (Socle Front) | `web/src/app/core/models.ts` | — |
| `PF-IFS-0288` | `ContenuDUneInterface` | Interface / Contrat TS | Partagé Interface (Socle Front) | `web/src/app/core/models.ts` | — |
| `PF-IFS-0289` | `ContenusDesInterfaces` | Interface / Contrat TS | Partagé Interface (Socle Front) | `web/src/app/core/models.ts` | — |
| `PF-IFS-0290` | `ControleEcrans` | Interface / Contrat TS | Partagé Interface (Socle Front) | `web/src/app/core/models.ts` | Contrôle des écrans : provenance de chaque chiffre affiché par le site (GET /api/admin/controle-ecrans). |
| `PF-IFS-0291` | `CoreProject` | Interface / Contrat TS | Partagé Interface (Socle Front) | `web/src/app/core/models.ts` | — |
| `PF-IFS-0292` | `CorrectionDeChamp` | Interface / Contrat TS | Partagé Interface (Socle Front) | `web/src/app/core/models.ts` | Champs figés (GET /api/admin/champs-figes) : posés une fois, corrigés par l'administration seule, avec un motif. |
| `PF-IFS-0293` | `CostCenter` | Interface / Contrat TS | Partagé Interface (Socle Front) | `web/src/app/core/models.ts` | — |
| `PF-IFS-0294` | `CouleurDePalette` | Interface / Contrat TS | Partagé Interface (Socle Front) | `web/src/app/core/palette.ts` | Une couleur de la palette du site : son jeton (sans « -- »), sa famille, « #rrggbb » et son opacité (« aa » ou rien). |
| `PF-IFS-0295` | `CouleursDesJauges` | Interface / Contrat TS | Partagé Interface (Socle Front) | `web/src/app/core/seuils.ts` | — |
| `PF-IFS-0296` | `CouleursDesSections` | Interface / Contrat TS | Partagé Interface (Socle Front) | `web/src/app/core/seuils.ts` | — |
| `PF-IFS-0297` | `CouleursDesSignaux` | Interface / Contrat TS | Partagé Interface (Socle Front) | `web/src/app/core/seuils.ts` | — |
| `PF-IFS-0298` | `CouleursDuCalendrier` | Interface / Contrat TS | Partagé Interface (Socle Front) | `web/src/app/core/seuils.ts` | — |
| `PF-IFS-0299` | `CycleLink` | Interface / Contrat TS | Partagé Interface (Socle Front) | `web/src/app/core/models.ts` | — |
| `PF-IFS-0300` | `DashboardSection` | Interface / Contrat TS | Partagé Interface (Socle Front) | `web/src/app/core/models.ts` | — |
| `PF-IFS-0301` | `DroitsDesComptes` | Interface / Contrat TS | Partagé Interface (Socle Front) | `web/src/app/core/models.ts` | — |
| `PF-IFS-0302` | `EcranControle` | Interface / Contrat TS | Partagé Interface (Socle Front) | `web/src/app/core/models.ts` | Un écran (page ou bloc) et la provenance des chiffres qu'il affiche. |
| `PF-IFS-0303` | `EffectiveParameter` | Interface / Contrat TS | Partagé Interface (Socle Front) | `web/src/app/core/models.ts` | — |
| `PF-IFS-0304` | `Enrichment` | Interface / Contrat TS | Partagé Interface (Socle Front) | `web/src/app/core/models.ts` | — |
| `PF-IFS-0305` | `EtatDuSite` | Interface / Contrat TS | Partagé Interface (Socle Front) | `web/src/app/core/etat-du-site.ts` | — |
| `PF-IFS-0306` | `FamilleReglagesDef` | Interface / Contrat TS | Partagé Interface (Socle Front) | `web/src/app/core/models.ts` | — |
| `PF-IFS-0307` | `FigureComparison` | Interface / Contrat TS | Partagé Interface (Socle Front) | `web/src/app/core/models.ts` | Écart entre la valeur enregistrée à la clôture et un recalcul avec la formule courante (C01). |
| `PF-IFS-0308` | `FigureEvaluation` | Interface / Contrat TS | Partagé Interface (Socle Front) | `web/src/app/core/models.ts` | Évaluation d'un chiffre : valeur ET chemin de calcul jusqu'aux objets sources. |
| `PF-IFS-0309` | `FigureInput` | Interface / Contrat TS | Partagé Interface (Socle Front) | `web/src/app/core/models.ts` | Entrée d'une explication : variable (données sources) ou métrique imbriquée. |
| `PF-IFS-0310` | `FigureSource` | Interface / Contrat TS | Partagé Interface (Socle Front) | `web/src/app/core/models.ts` | — |
| `PF-IFS-0311` | `FormatsResponse` | Interface / Contrat TS | Partagé Interface (Socle Front) | `web/src/app/core/number-formats.ts` | Formats réglés côté grand noyau (GET /api/reglages/formats, lecture ouverte à tout profil connecté), avec les paramètres qui les porte… |
| `PF-IFS-0312` | `FormulaireDuSite` | Interface / Contrat TS | Partagé Interface (Socle Front) | `web/src/app/core/champs-obligatoires.ts` | — |
| `PF-IFS-0313` | `FormulaReference` | Interface / Contrat TS | Partagé Interface (Socle Front) | `web/src/app/core/models.ts` | — |
| `PF-IFS-0314` | `GroupeDApplications` | Interface / Contrat TS | Partagé Interface (Socle Front) | `web/src/app/core/models.ts` | Un groupe d'applications qui peuvent s'appeler entre elles tant qu'il est actif. |
| `PF-IFS-0315` | `JournalEntry` | Interface / Contrat TS | Partagé Interface (Socle Front) | `web/src/app/core/models.ts` | — |
| `PF-IFS-0316` | `LifeProject` | Interface / Contrat TS | Partagé Interface (Socle Front) | `web/src/app/core/models.ts` | — |
| `PF-IFS-0317` | `LigneApplication` | Interface / Contrat TS | Partagé Interface (Socle Front) | `web/src/app/core/api.service.ts` | Une ligne de données d'application autonome : champs communs posés par le socle, puis les champs déclarés. |
| `PF-IFS-0318` | `LimiteDeStructure` | Interface / Contrat TS | Partagé Interface (Socle Front) | `web/src/app/core/seuils.ts` | Une borne qui tient à la forme des données (jour d'ancrage d'un cycle…) : elle ne se règle pas. |
| `PF-IFS-0319` | `ListesSystemeResponse` | Interface / Contrat TS | Partagé Interface (Socle Front) | `web/src/app/core/listes.ts` | Réponse de GET /api/reglages/listes. |
| `PF-IFS-0320` | `ListeSysteme` | Interface / Contrat TS | Partagé Interface (Socle Front) | `web/src/app/core/listes.ts` | — |
| `PF-IFS-0321` | `MesDroitsReglages` | Interface / Contrat TS | Partagé Interface (Socle Front) | `web/src/app/core/models.ts` | — |
| `PF-IFS-0322` | `MetricCatalog` | Interface / Contrat TS | Partagé Interface (Socle Front) | `web/src/app/core/models.ts` | — |
| `PF-IFS-0323` | `MetricDefinitionRow` | Interface / Contrat TS | Partagé Interface (Socle Front) | `web/src/app/core/models.ts` | — |
| `PF-IFS-0324` | `MetricParameterRef` | Interface / Contrat TS | Partagé Interface (Socle Front) | `web/src/app/core/models.ts` | — |
| `PF-IFS-0325` | `ModuleDescription` | Interface / Contrat TS | Partagé Interface (Socle Front) | `web/src/app/core/models.ts` | --------------------------------------------------------------------------- Administration -------------------------------------------… |
| `PF-IFS-0326` | `MotDuSite` | Interface / Contrat TS | Partagé Interface (Socle Front) | `web/src/app/core/models.ts` | Un mot du dictionnaire du socle : sa clé stable (phrases à trous '{terme:cle}'), son genre et son pluriel facultatif. |
| `PF-IFS-0327` | `NuitDuSite` | Interface / Contrat TS | Partagé Interface (Socle Front) | `web/src/app/core/etat-du-site.ts` | Le bilan d'une nuit : sauvegarde, restauration d'essai, contrôle des données (scripts/exploitation/nuit.mjs). |
| `PF-IFS-0328` | `NumberFormats` | Interface / Contrat TS | Partagé Interface (Socle Front) | `web/src/app/core/format.ts` | Formats des chiffres, réglés une fois pour tout le site dans Réglage du site › Formats (paramètres 'format.*' du grand noyau, lus au d… |
| `PF-IFS-0329` | `OmCheck` | Interface / Contrat TS | Partagé Interface (Socle Front) | `web/src/app/core/api.service.ts` | — |
| `PF-IFS-0330` | `OmDebug` | Interface / Contrat TS | Partagé Interface (Socle Front) | `web/src/app/core/api.service.ts` | Export de débogage : objets par collection, vues des modules, relations, paramètres, contrôles. |
| `PF-IFS-0331` | `OmInventoryRow` | Interface / Contrat TS | Partagé Interface (Socle Front) | `web/src/app/core/api.service.ts` | — |
| `PF-IFS-0332` | `OmKind` | Interface / Contrat TS | Partagé Interface (Socle Front) | `web/src/app/core/api.service.ts` | — |
| `PF-IFS-0333` | `OmRelation` | Interface / Contrat TS | Partagé Interface (Socle Front) | `web/src/app/core/api.service.ts` | — |
| `PF-IFS-0334` | `Operation` | Interface / Contrat TS | Partagé Interface (Socle Front) | `web/src/app/core/models.ts` | — |
| `PF-IFS-0335` | `PageDeLaCarte` | Interface / Contrat TS | Partagé Interface (Socle Front) | `web/src/app/core/models.ts` | Une page du site dans la carte des réglages : son écran, ses composants et les réglages qui la pilotent. |
| `PF-IFS-0336` | `PageDuModule` | Interface / Contrat TS | Partagé Interface (Socle Front) | `web/src/app/core/models.ts` | La page de configuration d'un module : ce qu'il est, ses paramètres, et ce qu'en attend chaque application. |
| `PF-IFS-0337` | `PageDuReglage` | Interface / Contrat TS | Partagé Interface (Socle Front) | `web/src/app/core/carte-des-reglages.ts` | Une page du site où agit un réglage. |
| `PF-IFS-0338` | `ParameterHistoryEntry` | Interface / Contrat TS | Partagé Interface (Socle Front) | `web/src/app/core/models.ts` | — |
| `PF-IFS-0339` | `PatrimoineRead` | Interface / Contrat TS | Partagé Interface (Socle Front) | `web/src/app/core/models.ts` | — |
| `PF-IFS-0340` | `Period` | Interface / Contrat TS | Partagé Interface (Socle Front) | `web/src/app/core/models.ts` | — |
| `PF-IFS-0341` | `PreferenceDuProfil` | Interface / Contrat TS | Partagé Interface (Socle Front) | `web/src/app/core/preferences-du-profil.ts` | Une préférence du profil (GET /api/reglages/preferences) : un paramètre du site que chaque profil peut remplacer. |
| `PF-IFS-0342` | `ProjectDetail` | Interface / Contrat TS | Partagé Interface (Socle Front) | `web/src/app/core/models.ts` | — |
| `PF-IFS-0343` | `ProjectPathways` | Interface / Contrat TS | Partagé Interface (Socle Front) | `web/src/app/core/models.ts` | — |
| `PF-IFS-0344` | `ProjectSummary` | Interface / Contrat TS | Partagé Interface (Socle Front) | `web/src/app/core/models.ts` | — |
| `PF-IFS-0345` | `ProjectView` | Interface / Contrat TS | Partagé Interface (Socle Front) | `web/src/app/core/models.ts` | — |
| `PF-IFS-0346` | `RecentError` | Interface / Contrat TS | Partagé Interface (Socle Front) | `web/src/app/core/models.ts` | — |
| `PF-IFS-0347` | `RegisterInput` | Interface / Contrat TS | Partagé Interface (Socle Front) | `web/src/app/core/auth-session.ts` | Inscription : les identifiants, puis la composition initiale du profil (mêmes champs que la création d'un utilisateur en mode local : … |
| `PF-IFS-0348` | `ReglageDApplication` | Interface / Contrat TS | Partagé Interface (Socle Front) | `web/src/app/core/models.ts` | Un comportement d'un service, tel qu'une application l'attend. |
| `PF-IFS-0349` | `ReglageDuFork` | Interface / Contrat TS | Partagé Interface (Socle Front) | `web/src/app/core/models.ts` | Un paramètre de fork (ses différences avec le standard), tel que Réglages le lit. |
| `PF-IFS-0350` | `ReglageLu` | Interface / Contrat TS | Partagé Interface (Socle Front) | `web/src/app/core/models.ts` | Un réglage lu avec sa révision (pour l'écrire sans écraser un changement concurrent). |
| `PF-IFS-0351` | `ReglagesDApplication` | Interface / Contrat TS | Partagé Interface (Socle Front) | `web/src/app/core/reglages-applications.ts` | Réglages propres aux applications autonomes (section Réglages, clés 'aa.<appli>.<clé>' dans REG_parameters) : paramètres, listes et ca… |
| `PF-IFS-0352` | `RjsfTexte` | Interface / Contrat TS | Partagé Interface (Socle Front) | `web/src/app/core/models.ts` | — |
| `PF-IFS-0353` | `SettingsAuthor` | Interface / Contrat TS | Partagé Interface (Socle Front) | `web/src/app/core/models.ts` | Auteur d'un réglage, tel qu'il s'appelait quand il a agi. |
| `PF-IFS-0354` | `SettingsExport` | Interface / Contrat TS | Partagé Interface (Socle Front) | `web/src/app/core/models.ts` | Fichier d'export des réglages du site (Réglages › Historique). |
| `PF-IFS-0355` | `SettingsJournal` | Interface / Contrat TS | Partagé Interface (Socle Front) | `web/src/app/core/models.ts` | — |
| `PF-IFS-0356` | `SettingsJournalEntry` | Interface / Contrat TS | Partagé Interface (Socle Front) | `web/src/app/core/models.ts` | — |
| `PF-IFS-0357` | `SettingsSnapshot` | Interface / Contrat TS | Partagé Interface (Socle Front) | `web/src/app/core/models.ts` | — |
| `PF-IFS-0358` | `SettingsSnapshotChange` | Interface / Contrat TS | Partagé Interface (Socle Front) | `web/src/app/core/models.ts` | Ce que changerait la restauration d'un point, paramètre par paramètre. |
| `PF-IFS-0359` | `Seuils` | Interface / Contrat TS | Partagé Interface (Socle Front) | `web/src/app/core/seuils.ts` | Seuils et règles de décision réglés côté grand noyau (Réglages › Paramètres du site › Seuils et règles). |
| `PF-IFS-0360` | `SeuilsResponse` | Interface / Contrat TS | Partagé Interface (Socle Front) | `web/src/app/core/seuils.ts` | — |
| `PF-IFS-0361` | `SiteBootstrapPayload` | Interface / Contrat TS | Partagé Interface (Socle Front) | `web/src/app/core/site-bootstrap.ts` | — |
| `PF-IFS-0362` | `SituationDeclaree` | Interface / Contrat TS | Partagé Interface (Socle Front) | `web/src/app/core/models.ts` | — |
| `PF-IFS-0363` | `SourcesDuContenu` | Interface / Contrat TS | Partagé Interface (Socle Front) | `web/src/app/core/models.ts` | Les sources du contenu (GET /api/admin/reglages/sources). |
| `PF-IFS-0364` | `Task` | Interface / Contrat TS | Partagé Interface (Socle Front) | `web/src/app/core/models.ts` | — |
| `PF-IFS-0365` | `TaskMutationResult` | Interface / Contrat TS | Partagé Interface (Socle Front) | `web/src/app/core/models.ts` | — |
| `PF-IFS-0366` | `TaskView` | Interface / Contrat TS | Partagé Interface (Socle Front) | `web/src/app/core/models.ts` | — |
| `PF-IFS-0367` | `TermeEnVigueur` | Interface / Contrat TS | Partagé Interface (Socle Front) | `web/src/app/core/models.ts` | RJSF Texte Management (Réglages › RJSF Texte Management). |
| `PF-IFS-0368` | `TestUser` | Interface / Contrat TS | Partagé Interface (Socle Front) | `web/src/app/core/models.ts` | — |
| `PF-IFS-0369` | `TexteDeLInterface` | Interface / Contrat TS | Partagé Interface (Socle Front) | `web/src/app/core/models.ts` | Un texte de l'interface : sa clé, sa famille, le texte en vigueur, celui d'origine et les valeurs '{nom}' qu'il peut employer. |
| `PF-IFS-0370` | `TextesDeLInterface` | Interface / Contrat TS | Partagé Interface (Socle Front) | `web/src/app/core/models.ts` | — |
| `PF-IFS-0371` | `TimeAggregates` | Interface / Contrat TS | Partagé Interface (Socle Front) | `web/src/app/core/models.ts` | — |
| `PF-IFS-0372` | `TotpEnableResult` | Interface / Contrat TS | Partagé Interface (Socle Front) | `web/src/app/core/auth-session.ts` | — |
| `PF-IFS-0373` | `TotpSetupResult` | Interface / Contrat TS | Partagé Interface (Socle Front) | `web/src/app/core/auth-session.ts` | — |
| `PF-IFS-0374` | `UserBundleResult` | Interface / Contrat TS | Partagé Interface (Socle Front) | `web/src/app/core/models.ts` | Résultat de la composition initiale (niveau 3) déclenchée par la création d'un user. |
| `PF-IFS-0375` | `UserType` | Interface / Contrat TS | Partagé Interface (Socle Front) | `web/src/app/core/models.ts` | — |
| `PF-IFS-0376` | `ValeurDeListe` | Interface / Contrat TS | Partagé Interface (Socle Front) | `web/src/app/core/listes.ts` | Listes système du site (Réglages › Formats et listes) : les listes de valeurs dont le code dépend (statuts, cadences, natures…). Clés … |
| `PF-IFS-0377` | `ValeurDuTexte` | Interface / Contrat TS | Partagé Interface (Socle Front) | `web/src/app/core/models.ts` | Un trou de valeur d'un texte : ce que le code lui donne, d'où ça vient et comment c'est mis en forme. |
| `PF-IFS-0378` | `VerbeDuSite` | Interface / Contrat TS | Partagé Interface (Socle Front) | `web/src/app/core/models.ts` | Un verbe de bouton, son sens et les verbes qu'il remplace. |
| `PF-IFS-0379` | `Vocabulaire` | Interface / Contrat TS | Partagé Interface (Socle Front) | `web/src/app/core/models.ts` | — |
| `PF-IFS-0380` | `AccountPage.disableTotp` | Méthode publique TS | Partagé Interface (Socle Front) | `web/src/app/core/account.page.ts` | () |
| `PF-IFS-0381` | `AccountPage.enableTotp` | Méthode publique TS | Partagé Interface (Socle Front) | `web/src/app/core/account.page.ts` | () |
| `PF-IFS-0382` | `AccountPage.logoutEverywhere` | Méthode publique TS | Partagé Interface (Socle Front) | `web/src/app/core/account.page.ts` | () |
| `PF-IFS-0383` | `AccountPage.prepareTotp` | Méthode publique TS | Partagé Interface (Socle Front) | `web/src/app/core/account.page.ts` | () |
| `PF-IFS-0384` | `AccountPage.save` | Méthode publique TS | Partagé Interface (Socle Front) | `web/src/app/core/account.page.ts` | () |
| `PF-IFS-0385` | `Api.aaCreate` | Méthode publique TS | Partagé Interface (Socle Front) | `web/src/app/core/api.service.ts` | (app: string, collection: string, body: Record<string, unknown>) |
| `PF-IFS-0386` | `Api.aaInstancier` | Méthode publique TS | Partagé Interface (Socle Front) | `web/src/app/core/api.service.ts` | Instanciation : applique les règles du catalogue de ce déclencheur (sans doublon). |
| `PF-IFS-0387` | `Api.aaList` | Méthode publique TS | Partagé Interface (Socle Front) | `web/src/app/core/api.service.ts` | Les lignes d'une collection d'application autonome (catalogue commun, ou lignes du user), filtrées par champ. |
| `PF-IFS-0388` | `Api.aaUpdate` | Méthode publique TS | Partagé Interface (Socle Front) | `web/src/app/core/api.service.ts` | (app: string, collection: string, id: string, body: Record<string, unknown>) |
| `PF-IFS-0389` | `Api.activerInterface` | Méthode publique TS | Partagé Interface (Socle Front) | `web/src/app/core/api.service.ts` | Active une interface ('id' de 'M_interfaces') : c'est elle qu'ouvre « RJS Forecast ». |
| `PF-IFS-0390` | `Api.adminModule` | Méthode publique TS | Partagé Interface (Socle Front) | `web/src/app/core/api.service.ts` | La page de configuration d'un module, demandé par son identifiant, son nom ou un alias. |
| `PF-IFS-0391` | `Api.adminModules` | Méthode publique TS | Partagé Interface (Socle Front) | `web/src/app/core/api.service.ts` | ---------- transverse : administration ---------- |
| `PF-IFS-0392` | `Api.adminParameter` | Méthode publique TS | Partagé Interface (Socle Front) | `web/src/app/core/api.service.ts` | (key: string) |
| `PF-IFS-0393` | `Api.adminParameters` | Méthode publique TS | Partagé Interface (Socle Front) | `web/src/app/core/api.service.ts` | Paramètres hors formules (les formules sont servies par le catalogue des métriques). |
| `PF-IFS-0394` | `Api.attachTask` | Méthode publique TS | Partagé Interface (Socle Front) | `web/src/app/core/api.service.ts` | Rattachement d'une tâche à un projet : commande du noyau, quelle que soit l'interface qui l'appelle. |
| `PF-IFS-0395` | `Api.budget` | Méthode publique TS | Partagé Interface (Socle Front) | `web/src/app/core/api.service.ts` | (id: string) |
| `PF-IFS-0396` | `Api.budgetCostCenters` | Méthode publique TS | Partagé Interface (Socle Front) | `web/src/app/core/api.service.ts` | () |
| `PF-IFS-0397` | `Api.budgets` | Méthode publique TS | Partagé Interface (Socle Front) | `web/src/app/core/api.service.ts` | ---------- niveau 2 : middlewares (interfaces de test) ---------- |
| `PF-IFS-0398` | `Api.calculsDeBase` | Méthode publique TS | Partagé Interface (Socle Front) | `web/src/app/core/api.service.ts` | Calculs repris plus d'une fois dans le site, évalués sur la période (par défaut : la période en cours). |
| `PF-IFS-0399` | `Api.carteDesReglages` | Méthode publique TS | Partagé Interface (Socle Front) | `web/src/app/core/api.service.ts` | Carte des réglages : chaque page du site et les réglages qui la pilotent (Réglages › Vue d'ensemble). |
| `PF-IFS-0400` | `Api.champsFiges` | Méthode publique TS | Partagé Interface (Socle Front) | `web/src/app/core/api.service.ts` | Champs figés et leur valeur chez chaque compte (administration seule). |
| `PF-IFS-0401` | `Api.champsObligatoires` | Méthode publique TS | Partagé Interface (Socle Front) | `web/src/app/core/api.service.ts` | Les formulaires du site, leurs champs et ceux qui sont obligatoires. |
| `PF-IFS-0402` | `Api.champsSaisis` | Méthode publique TS | Partagé Interface (Socle Front) | `web/src/app/core/api.service.ts` | () |
| `PF-IFS-0403` | `Api.changeTaskStatus` | Méthode publique TS | Partagé Interface (Socle Front) | `web/src/app/core/api.service.ts` | (id: string, status: TaskStatus, expectedRevision: number) |
| `PF-IFS-0404` | `Api.controleEcrans` | Méthode publique TS | Partagé Interface (Socle Front) | `web/src/app/core/api.service.ts` | () |
| `PF-IFS-0405` | `Api.corrigerChampFige` | Méthode publique TS | Partagé Interface (Socle Front) | `web/src/app/core/api.service.ts` | Correction d'un champ figé par l'administration : nouvelle valeur, motif obligatoire, version attendue. |
| `PF-IFS-0406` | `Api.createBudgetOperation` | Méthode publique TS | Partagé Interface (Socle Front) | `web/src/app/core/api.service.ts` | (body: { requestKey: string; budgetId: string; direction: 'income' ¦ 'charge'; label: string; amount: number; date: string; status: 'planne… |
| `PF-IFS-0407` | `Api.createProject` | Méthode publique TS | Partagé Interface (Socle Front) | `web/src/app/core/api.service.ts` | (body: object) |
| `PF-IFS-0408` | `Api.createSettingsSnapshot` | Méthode publique TS | Partagé Interface (Socle Front) | `web/src/app/core/api.service.ts` | (body: { label: string; note?: string; avecPreferences?: boolean }) |
| `PF-IFS-0409` | `Api.createTask` | Méthode publique TS | Partagé Interface (Socle Front) | `web/src/app/core/api.service.ts` | (body: object) |
| `PF-IFS-0410` | `Api.deleteSettingsSnapshot` | Méthode publique TS | Partagé Interface (Socle Front) | `web/src/app/core/api.service.ts` | (id: string) |
| `PF-IFS-0411` | `Api.detachTask` | Méthode publique TS | Partagé Interface (Socle Front) | `web/src/app/core/api.service.ts` | (id: string, expectedRevision: number) |
| `PF-IFS-0412` | `Api.downloadOmCsv` | Méthode publique TS | Partagé Interface (Socle Front) | `web/src/app/core/api.service.ts` | Télécharge un fichier CSV d'inspection via le transport binaire CHUB ('POST /api/chub/telecharger'). |
| `PF-IFS-0413` | `Api.downloadOmZip` | Méthode publique TS | Partagé Interface (Socle Front) | `web/src/app/core/api.service.ts` | Télécharge l'archive ZIP d'inspection via le transport binaire CHUB ('POST /api/chub/telecharger'). |
| `PF-IFS-0414` | `Api.droitsDesComptes` | Méthode publique TS | Partagé Interface (Socle Front) | `web/src/app/core/api.service.ts` | Réglages › Droits (administration) : les comptes et leurs droits par famille. |
| `PF-IFS-0415` | `Api.etatDuSite` | Méthode publique TS | Partagé Interface (Socle Front) | `web/src/app/core/api.service.ts` | () |
| `PF-IFS-0416` | `Api.exportSettings` | Méthode publique TS | Partagé Interface (Socle Front) | `web/src/app/core/api.service.ts` | Les réglages du site dans un fichier (valeur de chaque paramètre). |
| `PF-IFS-0417` | `Api.importSettings` | Méthode publique TS | Partagé Interface (Socle Front) | `web/src/app/core/api.service.ts` | Importe un fichier de réglages comme point de restauration : rien n'est appliqué avant la restauration. |
| `PF-IFS-0418` | `Api.journal` | Méthode publique TS | Partagé Interface (Socle Front) | `web/src/app/core/api.service.ts` | (limit = 100) |
| `PF-IFS-0419` | `Api.mesDroitsReglages` | Méthode publique TS | Partagé Interface (Socle Front) | `web/src/app/core/api.service.ts` | Mes droits sur chaque famille de réglages (aucun, voir, régler). |
| `PF-IFS-0420` | `Api.metric` | Méthode publique TS | Partagé Interface (Socle Front) | `web/src/app/core/api.service.ts` | (key: string) |
| `PF-IFS-0421` | `Api.metricCatalog` | Méthode publique TS | Partagé Interface (Socle Front) | `web/src/app/core/api.service.ts` | () |
| `PF-IFS-0422` | `Api.metricPeriods` | Méthode publique TS | Partagé Interface (Socle Front) | `web/src/app/core/api.service.ts` | Périodes du cycle du user actif, pour l'aperçu d'une métrique administrée (aucune donnée d'application). |
| `PF-IFS-0423` | `Api.omChecks` | Méthode publique TS | Partagé Interface (Socle Front) | `web/src/app/core/api.service.ts` | () |
| `PF-IFS-0424` | `Api.omCsvFiles` | Méthode publique TS | Partagé Interface (Socle Front) | `web/src/app/core/api.service.ts` | () |
| `PF-IFS-0425` | `Api.omDebug` | Méthode publique TS | Partagé Interface (Socle Front) | `web/src/app/core/api.service.ts` | (scope: string) |
| `PF-IFS-0426` | `Api.omKinds` | Méthode publique TS | Partagé Interface (Socle Front) | `web/src/app/core/api.service.ts` | ---------- transverse : Object Management ---------- |
| `PF-IFS-0427` | `Api.omObject` | Méthode publique TS | Partagé Interface (Socle Front) | `web/src/app/core/api.service.ts` | (id: string) |
| `PF-IFS-0428` | `Api.omObjects` | Méthode publique TS | Partagé Interface (Socle Front) | `web/src/app/core/api.service.ts` | (params: { q?: string; kind?: string; scope?: string }) |
| `PF-IFS-0429` | `Api.patrimoine` | Méthode publique TS | Partagé Interface (Socle Front) | `web/src/app/core/api.service.ts` | () |
| `PF-IFS-0430` | `Api.previewMetric` | Méthode publique TS | Partagé Interface (Socle Front) | `web/src/app/core/api.service.ts` | Évalue une formule proposée sur les données du user actif, sans l'enregistrer. |
| `PF-IFS-0431` | `Api.project` | Méthode publique TS | Partagé Interface (Socle Front) | `web/src/app/core/api.service.ts` | (id: string) |
| `PF-IFS-0432` | `Api.projects` | Méthode publique TS | Partagé Interface (Socle Front) | `web/src/app/core/api.service.ts` | () |
| `PF-IFS-0433` | `Api.realizeBudgetOperation` | Méthode publique TS | Partagé Interface (Socle Front) | `web/src/app/core/api.service.ts` | (id: string, body: { expectedRevision: number; realizedAmount?: number; realizedDate?: string }) |
| `PF-IFS-0434` | `Api.recentErrors` | Méthode publique TS | Partagé Interface (Socle Front) | `web/src/app/core/api.service.ts` | () |
| `PF-IFS-0435` | `Api.reinitialiserInterface` | Méthode publique TS | Partagé Interface (Socle Front) | `web/src/app/core/api.service.ts` | Revient à l'interface standard. |
| `PF-IFS-0436` | `Api.resetAppParameter` | Méthode publique TS | Partagé Interface (Socle Front) | `web/src/app/core/api.service.ts` | (moduleId: string, appId: string, key: string, expectedRevision: number) |
| `PF-IFS-0437` | `Api.resetParameter` | Méthode publique TS | Partagé Interface (Socle Front) | `web/src/app/core/api.service.ts` | (key: string, expectedRevision: number) |
| `PF-IFS-0438` | `Api.restoreSettingsSnapshot` | Méthode publique TS | Partagé Interface (Socle Front) | `web/src/app/core/api.service.ts` | Restaure un point (tout ou rien) ; un point « avant restauration » est pris d'abord. |
| `PF-IFS-0439` | `Api.rjsfTexte` | Méthode publique TS | Partagé Interface (Socle Front) | `web/src/app/core/api.service.ts` | RJSF Texte Management : dictionnaire en vigueur, chiffres des phrases à trous, situations et réglages du moteur. |
| `PF-IFS-0440` | `Api.setAppParameter` | Méthode publique TS | Partagé Interface (Socle Front) | `web/src/app/core/api.service.ts` | Règle un comportement d'un module pour une seule des applications qui l'appellent. |
| `PF-IFS-0441` | `Api.setDroitsReglages` | Méthode publique TS | Partagé Interface (Socle Front) | `web/src/app/core/api.service.ts` | (userId: string, familles: DroitsReglages, expectedRevision: number) |
| `PF-IFS-0442` | `Api.setParameter` | Méthode publique TS | Partagé Interface (Socle Front) | `web/src/app/core/api.service.ts` | 'expectedRevision' vaut 0 pour un paramètre jamais administré. |
| `PF-IFS-0443` | `Api.settingsJournal` | Méthode publique TS | Partagé Interface (Socle Front) | `web/src/app/core/api.service.ts` | Réglages › Historique : chaque valeur prise par chaque paramètre, la plus récente d'abord. |
| `PF-IFS-0444` | `Api.settingsSnapshots` | Méthode publique TS | Partagé Interface (Socle Front) | `web/src/app/core/api.service.ts` | Points de restauration des réglages, avec ce que changerait chacun. |
| `PF-IFS-0445` | `Api.sourcesDuContenu` | Méthode publique TS | Partagé Interface (Socle Front) | `web/src/app/core/api.service.ts` | () |
| `PF-IFS-0446` | `Api.task` | Méthode publique TS | Partagé Interface (Socle Front) | `web/src/app/core/api.service.ts` | (id: string) |
| `PF-IFS-0447` | `Api.tasks` | Méthode publique TS | Partagé Interface (Socle Front) | `web/src/app/core/api.service.ts` | () |
| `PF-IFS-0448` | `Api.updateBudgetOperation` | Méthode publique TS | Partagé Interface (Socle Front) | `web/src/app/core/api.service.ts` | (id: string, body: object) |
| `PF-IFS-0449` | `Api.updatePatrimoine` | Méthode publique TS | Partagé Interface (Socle Front) | `web/src/app/core/api.service.ts` | (id: string, body: { expectedRevision: number; openingStock?: number ¦ null; openingDate?: string ¦ null; objective?: number ¦ null }) |
| `PF-IFS-0450` | `Api.updateProject` | Méthode publique TS | Partagé Interface (Socle Front) | `web/src/app/core/api.service.ts` | (id: string, body: object) |
| `PF-IFS-0451` | `Api.updateTask` | Méthode publique TS | Partagé Interface (Socle Front) | `web/src/app/core/api.service.ts` | (id: string, body: object) |
| `PF-IFS-0452` | `Api.users` | Méthode publique TS | Partagé Interface (Socle Front) | `web/src/app/core/api.service.ts` | ---------- transverse : utilisateurs ---------- |
| `PF-IFS-0453` | `Api.userTypes` | Méthode publique TS | Partagé Interface (Socle Front) | `web/src/app/core/api.service.ts` | () |
| `PF-IFS-0454` | `Api.vocabulaire` | Méthode publique TS | Partagé Interface (Socle Front) | `web/src/app/core/api.service.ts` | Vocabulaire de RJS_Forecast : mots du site et verbes des boutons (lecture ouverte à tout compte connecté). |
| `PF-IFS-0455` | `ApparenceService.apply` | Méthode publique TS | Partagé Interface (Socle Front) | `web/src/app/core/apparence.ts` | (r: Partial<Apparence> ¦ null ¦ undefined) |
| `PF-IFS-0456` | `ApparenceService.choisirStyle` | Méthode publique TS | Partagé Interface (Socle Front) | `web/src/app/core/apparence.ts` | Choisit le style pour le profil connecté (sa préférence 'apparence.style', journalisée comme les autres). Le style est appliqué tout d… |
| `PF-IFS-0457` | `ApparenceService.load` | Méthode publique TS | Partagé Interface (Socle Front) | `web/src/app/core/apparence.ts` | () |
| `PF-IFS-0458` | `AuthSession.disableTotp` | Méthode publique TS | Partagé Interface (Socle Front) | `web/src/app/core/auth-session.ts` | (password: string, code: string) |
| `PF-IFS-0459` | `AuthSession.enableTotp` | Méthode publique TS | Partagé Interface (Socle Front) | `web/src/app/core/auth-session.ts` | (code: string) |
| `PF-IFS-0460` | `AuthSession.login` | Méthode publique TS | Partagé Interface (Socle Front) | `web/src/app/core/auth-session.ts` | (email: string, password: string, totpCode?: string) |
| `PF-IFS-0461` | `AuthSession.logout` | Méthode publique TS | Partagé Interface (Socle Front) | `web/src/app/core/auth-session.ts` | (everywhere = false) |
| `PF-IFS-0462` | `AuthSession.prepareTotp` | Méthode publique TS | Partagé Interface (Socle Front) | `web/src/app/core/auth-session.ts` | () |
| `PF-IFS-0463` | `AuthSession.refresh` | Méthode publique TS | Partagé Interface (Socle Front) | `web/src/app/core/auth-session.ts` | () |
| `PF-IFS-0464` | `AuthSession.register` | Méthode publique TS | Partagé Interface (Socle Front) | `web/src/app/core/auth-session.ts` | (input: RegisterInput) |
| `PF-IFS-0465` | `AuthSession.setCredentials` | Méthode publique TS | Partagé Interface (Socle Front) | `web/src/app/core/auth-session.ts` | (body: { email: string; password: string; currentPassword?: string }) |
| `PF-IFS-0466` | `CalculsDuSiteService.load` | Méthode publique TS | Partagé Interface (Socle Front) | `web/src/app/core/calculs-du-site.ts` | () |
| `PF-IFS-0467` | `CarteDesReglagesService.charger` | Méthode publique TS | Partagé Interface (Socle Front) | `web/src/app/core/carte-des-reglages.ts` | Lit la carte si elle ne l'est pas encore ; une erreur la laisse vide (les pages restent utilisables sans elle). |
| `PF-IFS-0468` | `CarteDesReglagesService.pagesDe` | Méthode publique TS | Partagé Interface (Socle Front) | `web/src/app/core/carte-des-reglages.ts` | (cle: string) |
| `PF-IFS-0469` | `DataChanges.bump` | Méthode publique TS | Partagé Interface (Socle Front) | `web/src/app/core/data-changes.ts` | (origin: string ¦ null = null) |
| `PF-IFS-0470` | `DataChanges.receive` | Méthode publique TS | Partagé Interface (Socle Front) | `web/src/app/core/data-changes.ts` | Reçoit une annonce du serveur : une écriture d'un autre onglet (ou d'un autre appareil) relit l'écran. |
| `PF-IFS-0471` | `DataChanges.reconnected` | Méthode publique TS | Partagé Interface (Socle Front) | `web/src/app/core/data-changes.ts` | Reconnexion : si le stockage a avancé pendant la coupure, l'écran se relit ; si le build a changé, on recharge. |
| `PF-IFS-0472` | `DroitsReglagesService.charger` | Méthode publique TS | Partagé Interface (Socle Front) | `web/src/app/core/droits-reglages.ts` | Lit les droits (une seule lecture en cours à la fois) ; 'force' : relire (après une connexion). |
| `PF-IFS-0473` | `DroitsReglagesService.niveau` | Méthode publique TS | Partagé Interface (Socle Front) | `web/src/app/core/droits-reglages.ts` | (slug: PageReglagesSlug) |
| `PF-IFS-0474` | `FigureLabelPipe.transform` | Méthode publique TS | Partagé Interface (Socle Front) | `web/src/app/core/figure-labels.ts` | (key: string) |
| `PF-IFS-0475` | `FigureLabels.apply` | Méthode publique TS | Partagé Interface (Socle Front) | `web/src/app/core/figure-labels.ts` | Hydrate directement depuis GET /api/reglages/bootstrap sans second appel réseau. |
| `PF-IFS-0476` | `FigureLabels.load` | Méthode publique TS | Partagé Interface (Socle Front) | `web/src/app/core/figure-labels.ts` | Lit les noms réglés (au démarrage du site, avant le premier affichage). |
| `PF-IFS-0477` | `FigureLabels.of` | Méthode publique TS | Partagé Interface (Socle Front) | `web/src/app/core/figure-labels.ts` | Nom affiché du chiffre : métrique du moteur ('bpm.revenus'), calcul du serveur ('budget.prevu') ou champ du dictionnaire ('champ.paidC… |
| `PF-IFS-0478` | `FigureLabels.refresh` | Méthode publique TS | Partagé Interface (Socle Front) | `web/src/app/core/figure-labels.ts` | Relit les noms (après un renommage). |
| `PF-IFS-0479` | `ListesSystemeService.load` | Méthode publique TS | Partagé Interface (Socle Front) | `web/src/app/core/listes.ts` | () |
| `PF-IFS-0480` | `LoginPage.submit` | Méthode publique TS | Partagé Interface (Socle Front) | `web/src/app/core/login.page.ts` | () |
| `PF-IFS-0481` | `LoginPage.toggle` | Méthode publique TS | Partagé Interface (Socle Front) | `web/src/app/core/login.page.ts` | () |
| `PF-IFS-0482` | `NumberFormatsService.duSite` | Méthode publique TS | Partagé Interface (Socle Front) | `web/src/app/core/number-formats.ts` | Les formats du site, sans les préférences du profil ('CHUB.ADMIN.FORMATS.LIRE') : ce que Réglages montre et règle. Rien n'est appliqué… |
| `PF-IFS-0483` | `NumberFormatsService.load` | Méthode publique TS | Partagé Interface (Socle Front) | `web/src/app/core/number-formats.ts` | () |
| `PF-IFS-0484` | `PreferencesDuProfil.choisir` | Méthode publique TS | Partagé Interface (Socle Front) | `web/src/app/core/preferences-du-profil.ts` | 'cle' vide : revenir à la valeur du site ; sinon la valeur choisie, avec son type (nombre, texte, oui/non). |
| `PF-IFS-0485` | `PreferencesDuProfil.revenir` | Méthode publique TS | Partagé Interface (Socle Front) | `web/src/app/core/preferences-du-profil.ts` | Remet toutes les préférences du profil comme juste après ce changement (le retour entre lui-même au journal). |
| `PF-IFS-0486` | `PwaService.enregistrerServiceWorker` | Méthode publique TS | Partagé Interface (Socle Front) | `web/src/app/core/pwa.ts` | Enregistre '/sw.js' dans un vrai navigateur compatible (ignoré en tests unitaires) et aligne 'theme-color' sur le thème actif. |
| `PF-IFS-0487` | `RecetteContext.select` | Méthode publique TS | Partagé Interface (Socle Front) | `web/src/app/core/api.service.ts` | 'remember: false' pour un choix par défaut : seul un choix fait par la personne est mémorisé. |
| `PF-IFS-0488` | `ReglagesApplicationsService.calculer` | Méthode publique TS | Partagé Interface (Socle Front) | `web/src/app/core/reglages-applications.ts` | Fait évaluer des calculs d'une application par le serveur, dans l'ordre demandé (entrée absente : « inconnu »). |
| `PF-IFS-0489` | `ReglagesApplicationsService.charger` | Méthode publique TS | Partagé Interface (Socle Front) | `web/src/app/core/reglages-applications.ts` | Lit les réglages de toutes les applications ; sans réponse, les valeurs d'origine restent servies. |
| `PF-IFS-0490` | `ReglagesApplicationsService.parametre` | Méthode publique TS | Partagé Interface (Socle Front) | `web/src/app/core/reglages-applications.ts` | Valeur en vigueur d'un paramètre d'application, sinon 'origine' (la valeur de son donnees.json). |
| `PF-IFS-0491` | `SeuilsService.load` | Méthode publique TS | Partagé Interface (Socle Front) | `web/src/app/core/seuils.ts` | () |
| `PF-IFS-0492` | `SiteBootstrapService.load` | Méthode publique TS | Partagé Interface (Socle Front) | `web/src/app/core/site-bootstrap.ts` | 'interfaceOuverte' : l'application de l'adresse demandée, dont les textes accompagnent la réponse (null : l'interface active). |
| `PF-IFS-0493` | `UserDirectory.refresh` | Méthode publique TS | Partagé Interface (Socle Front) | `web/src/app/core/api.service.ts` | () |
| `PF-IFS-0494` | `CentsPipe` | Pipe Angular | Partagé Interface (Socle Front) | `web/src/app/core/format.ts` | pipe="cents" — — |
| `PF-IFS-0495` | `EurosPipe` | Pipe Angular | Partagé Interface (Socle Front) | `web/src/app/core/format.ts` | pipe="euros" — — |
| `PF-IFS-0496` | `FigureLabelPipe` | Pipe Angular | Partagé Interface (Socle Front) | `web/src/app/core/figure-labels.ts` | pipe="chiffre" — — |
| `PF-IFS-0497` | `FigureValuePipe` | Pipe Angular | Partagé Interface (Socle Front) | `web/src/app/core/format.ts` | pipe="figureValue" — — |
| `PF-IFS-0498` | `HoursPipe` | Pipe Angular | Partagé Interface (Socle Front) | `web/src/app/core/format.ts` | pipe="hours" — — |
| `PF-IFS-0499` | `MentionPipe` | Pipe Angular | Partagé Interface (Socle Front) | `web/src/app/core/champs-obligatoires.ts` | pipe="mention" — — |
| `PF-IFS-0500` | `PercentPipe` | Pipe Angular | Partagé Interface (Socle Front) | `web/src/app/core/format.ts` | pipe="pct" — — |
| `PF-IFS-0501` | `PlannedTotalPipe` | Pipe Angular | Partagé Interface (Socle Front) | `web/src/app/core/format.ts` | pipe="plannedTotal" — — |
| `PF-IFS-0502` | `ShortDatePipe` | Pipe Angular | Partagé Interface (Socle Front) | `web/src/app/core/format.ts` | pipe="shortDate" — — |
| `PF-IFS-0503` | `ShortIdPipe` | Pipe Angular | Partagé Interface (Socle Front) | `web/src/app/core/format.ts` | pipe="shortId" — — |
| `PF-IFS-0504` | `SignedCentsPipe` | Pipe Angular | Partagé Interface (Socle Front) | `web/src/app/core/format.ts` | pipe="signedCents" — — |
| `PF-IFS-0505` | `export*:./rjsf-texte/textes` | Ré-export baril TS | Partagé Interface (Socle Front) | `web/src/app/core/textes.ts` | Ré-export complet de ./rjsf-texte/textes |
| `PF-IFS-0506` | `analyserFormule` | Ré-export TS | Partagé Interface (Socle Front) | `web/src/app/core/calculs-du-site.ts` | Depuis ../../../../shared/moteur/m_formules.mjs |
| `PF-IFS-0507` | `evaluer` | Ré-export TS | Partagé Interface (Socle Front) | `web/src/app/core/calculs-du-site.ts` | Depuis ../../../../shared/moteur/m_formules.mjs |
| `PF-IFS-0508` | `Api` | Service / Store Angular | Partagé Interface (Socle Front) | `web/src/app/core/api.service.ts` | providedIn: root — — |
| `PF-IFS-0509` | `ApparenceService` | Service / Store Angular | Partagé Interface (Socle Front) | `web/src/app/core/apparence.ts` | providedIn: root — — |
| `PF-IFS-0510` | `AuthSession` | Service / Store Angular | Partagé Interface (Socle Front) | `web/src/app/core/auth-session.ts` | providedIn: root — — |
| `PF-IFS-0511` | `CalculsDuSiteService` | Service / Store Angular | Partagé Interface (Socle Front) | `web/src/app/core/calculs-du-site.ts` | providedIn: root — Calculs du site : les chiffres que le site calcule lui-même (pendant une saisie, sur les lignes d'une page) sont des cal… |
| `PF-IFS-0512` | `CarteDesReglagesService` | Service / Store Angular | Partagé Interface (Socle Front) | `web/src/app/core/carte-des-reglages.ts` | providedIn: root — — |
| `PF-IFS-0513` | `DataChanges` | Service / Store Angular | Partagé Interface (Socle Front) | `web/src/app/core/data-changes.ts` | providedIn: root — — |
| `PF-IFS-0514` | `DroitsReglagesService` | Service / Store Angular | Partagé Interface (Socle Front) | `web/src/app/core/droits-reglages.ts` | providedIn: root — — |
| `PF-IFS-0515` | `FigureLabels` | Service / Store Angular | Partagé Interface (Socle Front) | `web/src/app/core/figure-labels.ts` | providedIn: root — — |
| `PF-IFS-0516` | `ListesSystemeService` | Service / Store Angular | Partagé Interface (Socle Front) | `web/src/app/core/listes.ts` | providedIn: root — — |
| `PF-IFS-0517` | `NumberFormatsService` | Service / Store Angular | Partagé Interface (Socle Front) | `web/src/app/core/number-formats.ts` | providedIn: root — — |
| `PF-IFS-0518` | `PwaService` | Service / Store Angular | Partagé Interface (Socle Front) | `web/src/app/core/pwa.ts` | providedIn: root — — |
| `PF-IFS-0519` | `RecetteContext` | Service / Store Angular | Partagé Interface (Socle Front) | `web/src/app/core/api.service.ts` | providedIn: root — — |
| `PF-IFS-0520` | `ReglagesApplicationsService` | Service / Store Angular | Partagé Interface (Socle Front) | `web/src/app/core/reglages-applications.ts` | providedIn: root — — |
| `PF-IFS-0521` | `SeuilsService` | Service / Store Angular | Partagé Interface (Socle Front) | `web/src/app/core/seuils.ts` | providedIn: root — — |
| `PF-IFS-0522` | `SiteBootstrapService` | Service / Store Angular | Partagé Interface (Socle Front) | `web/src/app/core/site-bootstrap.ts` | providedIn: root — — |
| `PF-IFS-0523` | `UserDirectory` | Service / Store Angular | Partagé Interface (Socle Front) | `web/src/app/core/api.service.ts` | providedIn: root — — |
| `PF-IFS-0524` | `AmountStyle` | Type TS | Partagé Interface (Socle Front) | `web/src/app/core/format.ts` | Style d'un montant : « tableau » (par défaut), « carte », ou un nombre de décimales imposé (0 = style carte). |
| `PF-IFS-0525` | `ChoixDesChamps` | Type TS | Partagé Interface (Socle Front) | `web/src/app/core/champs-obligatoires.ts` | Les choix de l'administration : '{ operation: ['note'] }'. |
| `PF-IFS-0526` | `CycleFrequency` | Type TS | Partagé Interface (Socle Front) | `web/src/app/core/models.ts` | --------------------------------------------------------------------------- Niveau 3 : application BPM -------------------------------… |
| `PF-IFS-0527` | `Direction` | Type TS | Partagé Interface (Socle Front) | `web/src/app/core/models.ts` | --------------------------------------------------------------------------- Niveau 2 : Budget et Patrimoine (interfaces de test) -----… |
| `PF-IFS-0528` | `DroitsReglages` | Type TS | Partagé Interface (Socle Front) | `web/src/app/core/models.ts` | — |
| `PF-IFS-0529` | `EtatDesNuits` | Type TS | Partagé Interface (Socle Front) | `web/src/app/core/etat-du-site.ts` | 'jamais' : aucune nuit notée ; 'retard' : la dernière date de plus de 36 heures ; sinon l'issue de la dernière. |
| `PF-IFS-0530` | `FamilleApplication` | Type TS | Partagé Interface (Socle Front) | `web/src/app/core/models.ts` | — |
| `PF-IFS-0531` | `FamilleDeLaCarte` | Type TS | Partagé Interface (Socle Front) | `web/src/app/core/models.ts` | Familles de la carte des réglages (api/src/socle/carte-des-reglages.mjs). |
| `PF-IFS-0532` | `FamillePageReglages` | Type TS | Partagé Interface (Socle Front) | `web/src/app/core/models.ts` | Familles des pages de Réglages ; chaque application autonome a en plus la sienne ('aa.<appli>'). |
| `PF-IFS-0533` | `FamilleReglages` | Type TS | Partagé Interface (Socle Front) | `web/src/app/core/models.ts` | — |
| `PF-IFS-0534` | `FormeDeDate` | Type TS | Partagé Interface (Socle Front) | `web/src/app/core/format.ts` | Formes d'affichage d'une date, les seules du site (Réglages › Formats et listes règle le style des dates) : jourMois « 3 nov. » · jour… |
| `PF-IFS-0535` | `MetricUnit` | Type TS | Partagé Interface (Socle Front) | `web/src/app/core/models.ts` | --------------------------------------------------------------------------- Calcul : chaque chiffre présenté est une métrique dont la … |
| `PF-IFS-0536` | `NiveauReglages` | Type TS | Partagé Interface (Socle Front) | `web/src/app/core/models.ts` | — |
| `PF-IFS-0537` | `Priority` | Type TS | Partagé Interface (Socle Front) | `web/src/app/core/models.ts` | — |
| `PF-IFS-0538` | `ProjectStatus` | Type TS | Partagé Interface (Socle Front) | `web/src/app/core/models.ts` | — |
| `PF-IFS-0539` | `ServerChange` | Type TS | Partagé Interface (Socle Front) | `web/src/app/core/data-changes.ts` | — |
| `PF-IFS-0540` | `SourceDuContenu` | Type TS | Partagé Interface (Socle Front) | `web/src/app/core/models.ts` | Source d'un morceau de texte (Réglages › RJSF TM › Sources du contenu). |
| `PF-IFS-0541` | `StatutDeChamp` | Type TS | Partagé Interface (Socle Front) | `web/src/app/core/champs-obligatoires.ts` | Champs rendus obligatoires dans Réglages › Champs obligatoires. Le contrôle est fait par le serveur, à l'entrée du CHUB ; le site les … |
| `PF-IFS-0542` | `StyleDInterface` | Type TS | Partagé Interface (Socle Front) | `web/src/app/core/apparence.ts` | Styles de l'interface réglables (paramètre 'apparence.style' du grand noyau, portée profil). |
| `PF-IFS-0543` | `TaskStatus` | Type TS | Partagé Interface (Socle Front) | `web/src/app/core/models.ts` | Contrats lus depuis l'API J1. Le site restitue ces projections ; il ne recalcule pas les règles métier. |

### 3.3 RJSF Texte Management Front (Pipe `texte`, catalogue, résolution) (51)

| Clé Pivot | Nom de l’objet / fonction | Nature | Portée & Réutilisation | Fichier code / SQL | Signature / Rôle |
| :--- | :--- | :--- | :--- | :--- | :--- |
| `PF-IFS-0544` | `accord` | Constante / Déclaration TS | Partagé Interface (Socle Front) | `web/src/app/core/rjsf-texte/index.ts` | Le singulier ou le pluriel selon le nombre (règle du zéro réglée dans RJSF Texte Management). |
| `PF-IFS-0545` | `CLES_RENOMMEES` | Constante / Déclaration TS | Partagé Interface (Socle Front) | `web/src/app/core/rjsf-texte/textes.ts` | Anciennes clés des termes (ancienne → nouvelle), après un renommage de clé générique (version majeure). |
| `PF-IFS-0546` | `composerEnVigueur` | Constante / Déclaration TS | Partagé Interface (Socle Front) | `web/src/app/core/rjsf-texte/textes.ts` | Compose un texte libre avec le dictionnaire et les réglages en vigueur (essai de la page de réglage). |
| `PF-IFS-0547` | `DICTIONNAIRE_D_ORIGINE` | Constante / Déclaration TS | Partagé Interface (Socle Front) | `web/src/app/core/rjsf-texte/textes.ts` | Le dictionnaire du socle d'origine : clé générique (TS_…) → { mot, genre, pluriel }. |
| `PF-IFS-0548` | `dictionnaireDeLInterface` | Constante / Déclaration TS | Partagé Interface (Socle Front) | `web/src/app/core/rjsf-texte/textes.ts` | Le dictionnaire de l'interface ouverte (standard, ou fork par-dessus le standard). |
| `PF-IFS-0549` | `dictionnaireEnVigueur` | Constante / Déclaration TS | Partagé Interface (Socle Front) | `web/src/app/core/rjsf-texte/textes.ts` | — |
| `PF-IFS-0550` | `interfaceEnCours` | Constante / Déclaration TS | Partagé Interface (Socle Front) | `web/src/app/core/rjsf-texte/textes.ts` | — |
| `PF-IFS-0551` | `interfaceInterceptor` | Constante / Déclaration TS | Partagé Interface (Socle Front) | `web/src/app/core/rjsf-texte/textes.ts` | Chaque appel à l'API dit l'interface ouverte (en-tête x-interface) : les phrases que le serveur écrit (météo, messages) prennent le co… |
| `PF-IFS-0552` | `langueActive` | Constante / Déclaration TS | Partagé Interface (Socle Front) | `web/src/app/core/rjsf-texte/textes.ts` | Langue active de l'interface (français par défaut). |
| `PF-IFS-0553` | `LANGUES_DISPONIBLES` | Constante / Déclaration TS | Partagé Interface (Socle Front) | `web/src/app/core/rjsf-texte/textes.ts` | — |
| `PF-IFS-0554` | `OUTILS` | Constante / Déclaration TS | Partagé Interface (Socle Front) | `web/src/app/core/rjsf-texte/textes.ts` | Les outils du moteur côté site. |
| `PF-IFS-0555` | `reglagesEnVigueur` | Constante / Déclaration TS | Partagé Interface (Socle Front) | `web/src/app/core/rjsf-texte/textes.ts` | — |
| `PF-IFS-0556` | `versionDesTextes` | Constante / Déclaration TS | Partagé Interface (Socle Front) | `web/src/app/core/rjsf-texte/textes.ts` | Signal de version des textes/forks/dictionnaire : rend réactifs les 'computed()' et 'TextePipe'. |
| `PF-IFS-0557` | `choisirLangue` | Fonction TS async exportée | Partagé Interface (Socle Front) | `web/src/app/core/rjsf-texte/textes.ts` | Change la langue d'interface active ('fr' standard ou 'en' opt-in), persiste dans 'localStorage' et rafraîchit les vues. |
| `PF-IFS-0558` | `appliquerDictionnaire` | Fonction TS exportée | Partagé Interface (Socle Front) | `web/src/app/core/rjsf-texte/textes.ts` | Remplace le dictionnaire et les réglages du moteur en vigueur (null : ceux d'origine). |
| `PF-IFS-0559` | `appliquerForks` | Fonction TS exportée | Partagé Interface (Socle Front) | `web/src/app/core/rjsf-texte/textes.ts` | Remplace les forks en vigueur ; une interface absente garde son fork d'origine. |
| `PF-IFS-0560` | `appliquerNoms` | Fonction TS exportée | Partagé Interface (Socle Front) | `web/src/app/core/rjsf-texte/textes.ts` | (lus: Record<string, string> ¦ null ¦ undefined) |
| `PF-IFS-0561` | `appliquerTextes` | Fonction TS exportée | Partagé Interface (Socle Front) | `web/src/app/core/rjsf-texte/textes.ts` | Remplace les textes en vigueur (toute clé non vide servie par le serveur s'applique même avant chargerOriginaux). |
| `PF-IFS-0562` | `chargerOriginaux` | Fonction TS exportée | Partagé Interface (Socle Front) | `web/src/app/core/rjsf-texte/textes.ts` | () |
| `PF-IFS-0563` | `chargerPaquetLangueEn` | Fonction TS exportée | Partagé Interface (Socle Front) | `web/src/app/core/rjsf-texte/textes.ts` | Charge à la demande le paquet anglais propre à une interface (MPV ou Budget Famille), 0 octet dans 'main.js'. |
| `PF-IFS-0564` | `choisirInterface` | Fonction TS exportée | Partagé Interface (Socle Front) | `web/src/app/core/rjsf-texte/textes.ts` | L'interface dont le contenu s'applique (une interface sans fork, comme BPM-Astra : le standard). |
| `PF-IFS-0565` | `initialiserLangue` | Fonction TS exportée | Partagé Interface (Socle Front) | `web/src/app/core/rjsf-texte/textes.ts` | Applique la préférence de langue stockée si l'utilisateur a choisi 'en' précédemment. |
| `PF-IFS-0566` | `terme` | Fonction TS exportée | Partagé Interface (Socle Front) | `web/src/app/core/rjsf-texte/index.ts` | Un terme standard du dictionnaire du socle, par sa clé générique (TS_…), sous une forme (« le », « un », « pluriel », « #nombre »…). C… |
| `PF-IFS-0567` | `texteBrut` | Fonction TS exportée | Partagé Interface (Socle Front) | `web/src/app/core/rjsf-texte/textes.ts` | (cle: string) |
| `PF-IFS-0568` | `texteDuSite` | Fonction TS exportée | Partagé Interface (Socle Front) | `web/src/app/core/rjsf-texte/textes.ts` | Un texte de l'interface en vigueur, composé (valeurs, termes du dictionnaire, accords). Une clé inconnue s'affiche telle quelle. |
| `PF-IFS-0569` | `textesALaLecture` | Fonction TS exportée | Partagé Interface (Socle Front) | `web/src/app/core/rjsf-texte/textes.ts` | (table: T) |
| `PF-IFS-0570` | `ContenuDuFork` | Interface / Contrat TS | Partagé Interface (Socle Front) | `web/src/app/core/rjsf-texte/textes.ts` | Le fork d'une interface spécifique : les textes qu'elle ajoute ou réécrit, les termes qu'elle écrit autrement. |
| `PF-IFS-0571` | `ContenuDuSite` | Interface / Contrat TS | Partagé Interface (Socle Front) | `web/src/app/core/rjsf-texte/textes.ts` | Ce que le serveur rend de ses textes : tout le contenu en vigueur, ou un paquet (les textes communs et ceux d'une interface). |
| `PF-IFS-0572` | `MotDuFork` | Interface / Contrat TS | Partagé Interface (Socle Front) | `web/src/app/core/rjsf-texte/textes.ts` | Un terme réécrit par un fork : son mot, son genre (sinon celui du standard), son pluriel s'il en donne un. |
| `PF-IFS-0573` | `TextePipe.transform` | Méthode publique TS | Partagé Interface (Socle Front) | `web/src/app/core/rjsf-texte/textes.ts` | (cle: string, valeurs?: Record<string, string ¦ number>) |
| `PF-IFS-0574` | `TextesDuSiteService.apply` | Méthode publique TS | Partagé Interface (Socle Front) | `web/src/app/core/rjsf-texte/textes.ts` | (r: ContenuDuSite) |
| `PF-IFS-0575` | `TextesDuSiteService.charger` | Méthode publique TS | Partagé Interface (Socle Front) | `web/src/app/core/rjsf-texte/textes.ts` | Avant d'ouvrir une interface (null : une page commune) : ses textes, moins ceux déjà reçus. Un échec se retente à l'ouverture suivante. |
| `PF-IFS-0576` | `TextesDuSiteService.chargerTout` | Méthode publique TS | Partagé Interface (Socle Front) | `web/src/app/core/rjsf-texte/textes.ts` | Tout le contenu en vigueur, une seule fois : une page de Réglages montre les textes de toutes les interfaces. |
| `PF-IFS-0577` | `TextesDuSiteService.load` | Méthode publique TS | Partagé Interface (Socle Front) | `web/src/app/core/rjsf-texte/textes.ts` | Relit tout le contenu en vigueur ; sans réponse, les textes en place restent, complétés par ceux d'origine. |
| `PF-IFS-0578` | `TextePipe` | Pipe Angular | Partagé Interface (Socle Front) | `web/src/app/core/rjsf-texte/textes.ts` | pipe="texte" — — |
| `PF-IFS-0579` | `export*:./textes` | Ré-export baril TS | Partagé Interface (Socle Front) | `web/src/app/core/rjsf-texte/index.ts` | Ré-export complet de ./textes |
| `PF-IFS-0580` | `CLE_GENERIQUE` | Ré-export TS | Partagé Interface (Socle Front) | `web/src/app/core/rjsf-texte/index.ts` | Depuis ../../../../../shared/moteur/m_texte.mjs |
| `PF-IFS-0581` | `cleDeMot` | Ré-export TS | Partagé Interface (Socle Front) | `web/src/app/core/rjsf-texte/index.ts` | Depuis ../../../../../shared/moteur/m_texte.mjs |
| `PF-IFS-0582` | `cleEnVigueur` | Ré-export TS | Partagé Interface (Socle Front) | `web/src/app/core/rjsf-texte/index.ts` | Depuis ../../../../../shared/moteur/m_texte.mjs |
| `PF-IFS-0583` | `cleGenerique` | Ré-export TS | Partagé Interface (Socle Front) | `web/src/app/core/rjsf-texte/index.ts` | Depuis ../../../../../shared/moteur/m_texte.mjs |
| `PF-IFS-0584` | `composer` | Ré-export TS | Partagé Interface (Socle Front) | `web/src/app/core/rjsf-texte/index.ts` | Depuis ../../../../../shared/moteur/m_texte.mjs |
| `PF-IFS-0585` | `ecrireTerme` | Ré-export TS | Partagé Interface (Socle Front) | `web/src/app/core/rjsf-texte/index.ts` | Depuis ../../../../../shared/moteur/m_texte.mjs |
| `PF-IFS-0586` | `FORMATS_DE_VALEUR` | Ré-export TS | Partagé Interface (Socle Front) | `web/src/app/core/rjsf-texte/index.ts` | Depuis ../../../../../shared/moteur/m_texte.mjs |
| `PF-IFS-0587` | `FORMES_DE_TERME` | Ré-export TS | Partagé Interface (Socle Front) | `web/src/app/core/rjsf-texte/index.ts` | Depuis ../../../../../shared/moteur/m_texte.mjs |
| `PF-IFS-0588` | `migrerTrous` | Ré-export TS | Partagé Interface (Socle Front) | `web/src/app/core/rjsf-texte/index.ts` | Depuis ../../../../../shared/moteur/m_texte.mjs |
| `PF-IFS-0589` | `plurielDe` | Ré-export TS | Partagé Interface (Socle Front) | `web/src/app/core/rjsf-texte/index.ts` | Depuis ../../../../../shared/moteur/m_texte.mjs |
| `PF-IFS-0590` | `PREFIXE_TERME_STANDARD` | Ré-export TS | Partagé Interface (Socle Front) | `web/src/app/core/rjsf-texte/index.ts` | Depuis ../../../../../shared/moteur/m_texte.mjs |
| `PF-IFS-0591` | `REGLAGES_DU_MOTEUR_ORIGINE` | Ré-export TS | Partagé Interface (Socle Front) | `web/src/app/core/rjsf-texte/index.ts` | Depuis ../../../../../shared/moteur/m_texte.mjs |
| `PF-IFS-0592` | `trousDe` | Ré-export TS | Partagé Interface (Socle Front) | `web/src/app/core/rjsf-texte/index.ts` | Depuis ../../../../../shared/moteur/m_texte.mjs |
| `PF-IFS-0593` | `TextesDuSiteService` | Service / Store Angular | Partagé Interface (Socle Front) | `web/src/app/core/rjsf-texte/textes.ts` | providedIn: root — — |
| `PF-IFS-0594` | `LangueDuSite` | Type TS | Partagé Interface (Socle Front) | `web/src/app/core/rjsf-texte/textes.ts` | Langues d'interface disponibles : 'fr' reste la référence standard, 'en' est chargée à la demande (opt-in). |

### 3.4 Système de Présentation, Thèmes & Styles Forecast (1)

| Clé Pivot | Nom de l’objet / fonction | Nature | Portée & Réutilisation | Fichier code / SQL | Signature / Rôle |
| :--- | :--- | :--- | :--- | :--- | :--- |
| `PF-IFS-0595` | `ForecastStylesHost` | Composant Angular | Partagé Interface (Socle Front) | `web/src/app/presentation/forecast-styles.ts` | selector="rjs-forecast-styles" — — |

### 3.5 Composants & Utilitaires UI Transverses (`shared/`) (40)

| Clé Pivot | Nom de l’objet / fonction | Nature | Portée & Réutilisation | Fichier code / SQL | Signature / Rôle |
| :--- | :--- | :--- | :--- | :--- | :--- |
| `PF-IFS-0596` | `AccountChipComponent` | Composant Angular | Partagé Interface (Socle Front) | `web/src/app/shared/account-chip.component.ts` | selector="rjs-account-chip" — — |
| `PF-IFS-0597` | `AppHeroComponent` | Composant Angular | Partagé Interface (Socle Front) | `web/src/app/shared/app-hero.component.ts` | selector="rjs-app-hero" — — |
| `PF-IFS-0598` | `CalcInputNode` | Composant Angular | Partagé Interface (Socle Front) | `web/src/app/shared/calc-trace.ts` | selector="li[appCalcInput]" — — |
| `PF-IFS-0599` | `CalcTrace` | Composant Angular | Partagé Interface (Socle Front) | `web/src/app/shared/calc-trace.ts` | selector="app-calc-trace" — — |
| `PF-IFS-0600` | `MetricTilesComponent` | Composant Angular | Partagé Interface (Socle Front) | `web/src/app/shared/metric-tiles.component.ts` | selector="rjs-metric-tiles" — — |
| `PF-IFS-0601` | `ModalComponent` | Composant Angular | Partagé Interface (Socle Front) | `web/src/app/shared/modal.component.ts` | selector="rjs-modal" — — |
| `PF-IFS-0602` | `PageBanner` | Composant Angular | Partagé Interface (Socle Front) | `web/src/app/shared/page-banner.component.ts` | selector="rjs-page-banner" — — |
| `PF-IFS-0603` | `PageHeading` | Composant Angular | Partagé Interface (Socle Front) | `web/src/app/shared/page-heading.component.ts` | selector="bpm-heading" — En-tête commun des pages : surtitre, titre, introduction et niveau supérieur. Le sélecteur 'bpm-heading' et ses cl… |
| `PF-IFS-0604` | `PageToolbar` | Composant Angular | Partagé Interface (Socle Front) | `web/src/app/shared/page-toolbar.component.ts` | selector="rjs-page-toolbar" — — |
| `PF-IFS-0605` | `PeriodNavigationComponent` | Composant Angular | Partagé Interface (Socle Front) | `web/src/app/shared/period-navigation.component.ts` | selector="rjs-period-navigation" — — |
| `PF-IFS-0606` | `formatMoney` | Constante / Déclaration TS | Partagé Interface (Socle Front) | `web/src/app/shared/amount.ts` | Le montant lisible du site, selon les formats réglés : l'espace fine insécable des milliers devient une espace insécable (l'espace fin… |
| `PF-IFS-0607` | `PAGE_GUIDANCE` | Constante / Déclaration TS | Partagé Interface (Socle Front) | `web/src/app/shared/page-guidance.ts` | — |
| `PF-IFS-0608` | `PAGE_TOOLBAR_SLOT` | Constante / Déclaration TS | Partagé Interface (Socle Front) | `web/src/app/shared/page-toolbar.component.ts` | — |
| `PF-IFS-0609` | `PageHeroDirective` | Directive Angular | Partagé Interface (Socle Front) | `web/src/app/shared/page-hero.directive.ts` | selector="[rjsPageHero]" — — |
| `PF-IFS-0610` | `StickyPageHeroDirective` | Directive Angular | Partagé Interface (Socle Front) | `web/src/app/shared/sticky-page-hero.directive.ts` | selector="[rjsStickyPageHero]" — — |
| `PF-IFS-0611` | `detailsOpen` | Fonction TS exportée | Partagé Interface (Socle Front) | `web/src/app/shared/dom-events.ts` | (event: Event) |
| `PF-IFS-0612` | `inputChecked` | Fonction TS exportée | Partagé Interface (Socle Front) | `web/src/app/shared/dom-events.ts` | (event: Event) |
| `PF-IFS-0613` | `inputValue` | Fonction TS exportée | Partagé Interface (Socle Front) | `web/src/app/shared/dom-events.ts` | Helpers DOM typés (Axe 3) : évitent les casts '$any($event.target)' dans les gabarits Angular. |
| `PF-IFS-0614` | `metricKeyOf` | Fonction TS exportée | Partagé Interface (Socle Front) | `web/src/app/shared/calc-trace.ts` | Clé de la métrique à partir de la clé de son paramètre ('metric.<clé>'). |
| `PF-IFS-0615` | `pageTopOffset` | Fonction TS exportée | Partagé Interface (Socle Front) | `web/src/app/shared/sticky-page-hero.directive.ts` | Hauteur réellement fixe : barre de site sur ordinateur, barre Menu en portrait. |
| `PF-IFS-0616` | `parseAmount` | Fonction TS exportée | Partagé Interface (Socle Front) | `web/src/app/shared/amount.ts` | Lit un montant en euros et retourne les centimes, sans arrondir une troisième décimale. |
| `PF-IFS-0617` | `parseSignedAmount` | Fonction TS exportée | Partagé Interface (Socle Front) | `web/src/app/shared/amount.ts` | (value: string) |
| `PF-IFS-0618` | `provenance` | Fonction TS exportée | Partagé Interface (Socle Front) | `web/src/app/shared/calc-trace.ts` | « Formule administrée · révision N · modifiée le … » ou « Formule par défaut du code ». |
| `PF-IFS-0619` | `shiftPeriod` | Fonction TS exportée | Partagé Interface (Socle Front) | `web/src/app/shared/page-banner.component.ts` | La période voisine d'une clé « AAAA-MM ». |
| `PF-IFS-0620` | `tokenizeFormula` | Fonction TS exportée | Partagé Interface (Socle Front) | `web/src/app/shared/calc-trace.ts` | Découpe une formule pour la présenter : références (variables / chiffres), fonctions, nombres, opérateurs. |
| `PF-IFS-0621` | `FormulaToken` | Interface / Contrat TS | Partagé Interface (Socle Front) | `web/src/app/shared/calc-trace.ts` | --------------------------------------------------------------------------- Outils partagés : formule surlignée, provenance du paramèt… |
| `PF-IFS-0622` | `HeroAction` | Interface / Contrat TS | Partagé Interface (Socle Front) | `web/src/app/shared/app-hero.component.ts` | — |
| `PF-IFS-0623` | `HeroChip` | Interface / Contrat TS | Partagé Interface (Socle Front) | `web/src/app/shared/app-hero.component.ts` | — |
| `PF-IFS-0624` | `MetricDetail` | Interface / Contrat TS | Partagé Interface (Socle Front) | `web/src/app/shared/metric-tiles.component.ts` | — |
| `PF-IFS-0625` | `MetricTile` | Interface / Contrat TS | Partagé Interface (Socle Front) | `web/src/app/shared/metric-tiles.component.ts` | Une tuile de chiffre clé : libellé, valeur, aide et, au besoin, un lien vers le détail. |
| `PF-IFS-0626` | `PageBackTarget` | Interface / Contrat TS | Partagé Interface (Socle Front) | `web/src/app/shared/page-heading.component.ts` | — |
| `PF-IFS-0627` | `PageContextInfo` | Interface / Contrat TS | Partagé Interface (Socle Front) | `web/src/app/shared/page-banner.component.ts` | Le contexte de lecture qu'une page donne à son bandeau : qui, quel périmètre, quelle période, calculé quand. |
| `PF-IFS-0628` | `PageFocus` | Interface / Contrat TS | Partagé Interface (Socle Front) | `web/src/app/shared/page-toolbar.component.ts` | — |
| `PF-IFS-0629` | `PageGuidance` | Interface / Contrat TS | Partagé Interface (Socle Front) | `web/src/app/shared/page-guidance.ts` | Lecture métier et passage à un autre écran, fournis par l'application qui présente la page. |
| `PF-IFS-0630` | `PageResult` | Interface / Contrat TS | Partagé Interface (Socle Front) | `web/src/app/shared/page-toolbar.component.ts` | — |
| `PF-IFS-0631` | `PageToolbarParts` | Interface / Contrat TS | Partagé Interface (Socle Front) | `web/src/app/shared/page-toolbar.component.ts` | Les emplacements déclarés de la barre de commandes d'un écran : le cadre d'une application les range où il veut (action principale dan… |
| `PF-IFS-0632` | `PageToolbarSlot` | Interface / Contrat TS | Partagé Interface (Socle Front) | `web/src/app/shared/page-toolbar.component.ts` | Emplacement fourni par le cadre d'une application : la barre de commandes de l'écran s'y range (barre d'outils commune en haut de page… |
| `PF-IFS-0633` | `HeroTone` | Type TS | Partagé Interface (Socle Front) | `web/src/app/shared/app-hero.component.ts` | Trois ambiances de bandeau ; chaque module choisit la sienne sans être nommé ici. |
| `PF-IFS-0634` | `MetricTone` | Type TS | Partagé Interface (Socle Front) | `web/src/app/shared/metric-tiles.component.ts` | — |
| `PF-IFS-0635` | `MetricValueState` | Type TS | Partagé Interface (Socle Front) | `web/src/app/shared/metric-tiles.component.ts` | — |

### 3.6 Interfaces d’Administration & Réglages du Site (193)

| Clé Pivot | Nom de l’objet / fonction | Nature | Portée & Réutilisation | Fichier code / SQL | Signature / Rôle |
| :--- | :--- | :--- | :--- | :--- | :--- |
| `PF-IFS-0636` | `ReglagesControleBase` | Classe TypeScript | Partagé Interface (Socle Front) | `web/src/app/reglages/pages/controle-ecrans.ts` | Ce que partagent le dictionnaire des champs et le contrôle des écrans : le relevé, la recherche, les renommages. |
| `PF-IFS-0637` | `AdminChubApiPage` | Composant Angular | Partagé Interface (Socle Front) | `web/src/app/admin/admin-chub-api.page.ts` | selector="app-admin-chub-api" — — |
| `PF-IFS-0638` | `AdminInterfacesPage` | Composant Angular | Partagé Interface (Socle Front) | `web/src/app/admin/admin-interfaces.page.ts` | selector="app-admin-interfaces" — — |
| `PF-IFS-0639` | `AdminMetrics` | Composant Angular | Partagé Interface (Socle Front) | `web/src/app/admin/metrics.ts` | selector="app-admin-metrics" — — |
| `PF-IFS-0640` | `AdminModulePage` | Composant Angular | Partagé Interface (Socle Front) | `web/src/app/admin/admin-module.page.ts` | selector="app-admin-module" — — |
| `PF-IFS-0641` | `AdminPage` | Composant Angular | Partagé Interface (Socle Front) | `web/src/app/admin/admin.ts` | selector="app-admin" — — |
| `PF-IFS-0642` | `CalculDeBaseCard` | Composant Angular | Partagé Interface (Socle Front) | `web/src/app/reglages/editeurs/calculs-de-base.ts` | selector="astra-calcul-de-base" — — |
| `PF-IFS-0643` | `CalculsDeBaseList` | Composant Angular | Partagé Interface (Socle Front) | `web/src/app/reglages/editeurs/calculs-de-base.ts` | selector="astra-calculs-de-base" — — |
| `PF-IFS-0644` | `CalculsDecoupage` | Composant Angular | Partagé Interface (Socle Front) | `web/src/app/reglages/pages/calculs-decoupage.ts` | selector="astra-calculs-decoupage" — — |
| `PF-IFS-0645` | `FormatsSettings` | Composant Angular | Partagé Interface (Socle Front) | `web/src/app/reglages/editeurs/formats.ts` | selector="astra-formats" — — |
| `PF-IFS-0646` | `ListesStandardSettings` | Composant Angular | Partagé Interface (Socle Front) | `web/src/app/reglages/editeurs/listes-standard.ts` | selector="astra-listes-standard" — — |
| `PF-IFS-0647` | `ListesSystemeSettings` | Composant Angular | Partagé Interface (Socle Front) | `web/src/app/reglages/editeurs/listes-systeme.ts` | selector="astra-listes-systeme" — — |
| `PF-IFS-0648` | `MetricEditor` | Composant Angular | Partagé Interface (Socle Front) | `web/src/app/admin/metric-editor.ts` | selector="app-metric-editor" — — |
| `PF-IFS-0649` | `ParametresDuSiteSettings` | Composant Angular | Partagé Interface (Socle Front) | `web/src/app/reglages/editeurs/parametres-du-site.ts` | selector="astra-parametres-du-site" — — |
| `PF-IFS-0650` | `ReglageGuideComponent` | Composant Angular | Partagé Interface (Socle Front) | `web/src/app/admin/reglage-guide.component.ts` | selector="rjs-reglage-guide" — — |
| `PF-IFS-0651` | `ReglagesCalculsChampsPage` | Composant Angular | Partagé Interface (Socle Front) | `web/src/app/reglages/pages/calculs-champs.page.ts` | selector="astra-reglages-calculs-champs" — — |
| `PF-IFS-0652` | `ReglagesCalculsEcransPage` | Composant Angular | Partagé Interface (Socle Front) | `web/src/app/reglages/pages/calculs-ecrans.page.ts` | selector="astra-reglages-calculs-ecrans" — — |
| `PF-IFS-0653` | `ReglagesCalculsPage` | Composant Angular | Partagé Interface (Socle Front) | `web/src/app/reglages/pages/calculs.page.ts` | selector="astra-reglages-calculs" — — |
| `PF-IFS-0654` | `ReglagesCalculsSaisisPage` | Composant Angular | Partagé Interface (Socle Front) | `web/src/app/reglages/pages/calculs-saisis.page.ts` | selector="astra-reglages-calculs-saisis" — — |
| `PF-IFS-0655` | `ReglagesChampsObligatoiresPage` | Composant Angular | Partagé Interface (Socle Front) | `web/src/app/reglages/pages/champs-obligatoires.page.ts` | selector="astra-reglages-champs-obligatoires" — — |
| `PF-IFS-0656` | `ReglagesContenusPage` | Composant Angular | Partagé Interface (Socle Front) | `web/src/app/reglages/pages/contenus.page.ts` | selector="astra-reglages-contenus" — — |
| `PF-IFS-0657` | `ReglagesControleEcrans` | Composant Angular | Partagé Interface (Socle Front) | `web/src/app/reglages/pages/controle-ecrans.ts` | selector="astra-controle-ecrans" — — |
| `PF-IFS-0658` | `ReglagesDroitsPage` | Composant Angular | Partagé Interface (Socle Front) | `web/src/app/reglages/pages/droits.page.ts` | selector="astra-reglages-droits" — — |
| `PF-IFS-0659` | `ReglagesEnsemblePage` | Composant Angular | Partagé Interface (Socle Front) | `web/src/app/reglages/pages/ensemble.page.ts` | selector="astra-reglages-ensemble" — — |
| `PF-IFS-0660` | `ReglagesEtatDuSitePage` | Composant Angular | Partagé Interface (Socle Front) | `web/src/app/reglages/pages/etat-du-site.page.ts` | selector="astra-reglages-etat-du-site" — — |
| `PF-IFS-0661` | `ReglagesFormatsPage` | Composant Angular | Partagé Interface (Socle Front) | `web/src/app/reglages/pages/formats.page.ts` | selector="astra-reglages-formats" — — |
| `PF-IFS-0662` | `ReglagesHistoriquePage` | Composant Angular | Partagé Interface (Socle Front) | `web/src/app/reglages/pages/historique.page.ts` | selector="astra-reglages-historique" — — |
| `PF-IFS-0663` | `ReglagesPage` | Composant Angular | Partagé Interface (Socle Front) | `web/src/app/reglages/pages/reglages-cadre.ts` | selector="astra-reglages" — — |
| `PF-IFS-0664` | `ReglagesParametresPage` | Composant Angular | Partagé Interface (Socle Front) | `web/src/app/reglages/pages/parametres.page.ts` | selector="astra-reglages-parametres" — — |
| `PF-IFS-0665` | `ReglagesRjsfDebugPage` | Composant Angular | Partagé Interface (Socle Front) | `web/src/app/reglages/pages/rjsf-debug.page.ts` | selector="astra-reglages-rjsf-debug" — — |
| `PF-IFS-0666` | `ReglagesRjsfGenerationPage` | Composant Angular | Partagé Interface (Socle Front) | `web/src/app/reglages/pages/rjsf-generation.page.ts` | selector="astra-reglages-rjsf-generation" — — |
| `PF-IFS-0667` | `ReglagesRjsfInterfacesPage` | Composant Angular | Partagé Interface (Socle Front) | `web/src/app/reglages/pages/rjsf-interfaces.page.ts` | selector="astra-reglages-rjsf-interfaces" — — |
| `PF-IFS-0668` | `ReglagesRjsfSourcesPage` | Composant Angular | Partagé Interface (Socle Front) | `web/src/app/reglages/pages/rjsf-sources.page.ts` | selector="astra-reglages-rjsf-sources" — — |
| `PF-IFS-0669` | `ReglagesRjsfTermesPage` | Composant Angular | Partagé Interface (Socle Front) | `web/src/app/reglages/pages/rjsf-termes.page.ts` | selector="astra-reglages-rjsf-termes" — — |
| `PF-IFS-0670` | `ReglagesRjsfZonesPage` | Composant Angular | Partagé Interface (Socle Front) | `web/src/app/reglages/pages/rjsf-zones.page.ts` | selector="astra-reglages-rjsf-zones" — — |
| `PF-IFS-0671` | `ReglagesTextesPage` | Composant Angular | Partagé Interface (Socle Front) | `web/src/app/reglages/pages/textes.page.ts` | selector="astra-reglages-textes" — — |
| `PF-IFS-0672` | `ReglagesVocabulairePage` | Composant Angular | Partagé Interface (Socle Front) | `web/src/app/reglages/pages/vocabulaire.page.ts` | selector="astra-reglages-vocabulaire" — — |
| `PF-IFS-0673` | `UtiliseSur` | Composant Angular | Partagé Interface (Socle Front) | `web/src/app/reglages/pages/utilise-sur.ts` | selector="astra-utilise-sur" — — |
| `PF-IFS-0674` | `aDesTrous` | Constante / Déclaration TS | Partagé Interface (Socle Front) | `web/src/app/reglages/pages/rjsf-donnees.ts` | Un texte a des trous s'il reçoit des valeurs, des termes du dictionnaire ou des accords. |
| `PF-IFS-0675` | `adresseDuModule` | Constante / Déclaration TS | Partagé Interface (Socle Front) | `web/src/app/admin/adresse-module.ts` | L'adresse de la page de configuration d'un module : 'object-management' → '/admin/ObjectManagement'. |
| `PF-IFS-0676` | `adresseOuvrable` | Constante / Déclaration TS | Partagé Interface (Socle Front) | `web/src/app/reglages/pages/utilise-sur.ts` | Adresse où ouvrir une page du site : une page à identifiant (fiche d'un projet…) ne s'ouvre pas sans lui. |
| `PF-IFS-0677` | `CHOICES` | Constante / Déclaration TS | Partagé Interface (Socle Front) | `web/src/app/reglages/editeurs/formats.ts` | Les choix proposés pour chaque format (la valeur gardée garde son type : nombre, texte ou oui/non). |
| `PF-IFS-0678` | `couleurDePalette` | Constante / Déclaration TS | Partagé Interface (Socle Front) | `web/src/app/reglages/editeurs/parametres-du-site.ts` | Couleur réglée d'un jeton de la palette : la teinte choisie, avec l'opacité d'origine du jeton (« #rrggbb[aa] »). |
| `PF-IFS-0679` | `dateLisible` | Constante / Déclaration TS | Partagé Interface (Socle Front) | `web/src/app/reglages/pages/historique.page.ts` | — |
| `PF-IFS-0680` | `dependDUnSeuil` | Constante / Déclaration TS | Partagé Interface (Socle Front) | `web/src/app/reglages/pages/rjsf-generation.page.ts` | Un cas dépend d'un seuil réglable quand sa condition le dit (« seuil réglé », « seuil »). |
| `PF-IFS-0681` | `dureeLisible` | Constante / Déclaration TS | Partagé Interface (Socle Front) | `web/src/app/reglages/pages/etat-du-site.page.ts` | — |
| `PF-IFS-0682` | `ESSAI_D_ORIGINE` | Constante / Déclaration TS | Partagé Interface (Socle Front) | `web/src/app/reglages/pages/textes.page.ts` | Phrase d'essai proposée à l'ouverture : un accord, un terme accordé et un terme avec son article. |
| `PF-IFS-0683` | `FAMILLES_A_GAUCHE` | Constante / Déclaration TS | Partagé Interface (Socle Front) | `web/src/app/reglages/pages/vocabulaire.page.ts` | Nombre de familles de mots placées dans la colonne de gauche. |
| `PF-IFS-0684` | `FAMILLES_DE_LA_VUE` | Constante / Déclaration TS | Partagé Interface (Socle Front) | `web/src/app/reglages/pages/ensemble.page.ts` | Familles de la carte, dans l'ordre des colonnes, et la page de Réglages où chacune se règle. |
| `PF-IFS-0685` | `FILTRES_CALCULS` | Constante / Déclaration TS | Partagé Interface (Socle Front) | `web/src/app/reglages/editeurs/calculs-de-base.ts` | — |
| `PF-IFS-0686` | `FUNCTION_DOCS` | Constante / Déclaration TS | Partagé Interface (Socle Front) | `web/src/app/admin/metrics.ts` | Documentation d'une ligne des fonctions admises dans une formule. |
| `PF-IFS-0687` | `groupesParBloc` | Constante / Déclaration TS | Partagé Interface (Socle Front) | `web/src/app/reglages/pages/contenus.page.ts` | Les textes rangés par bloc du fichier, au même format que le rangement par page. |
| `PF-IFS-0688` | `INDISPENSABLES_PARAMETER` | Constante / Déclaration TS | Partagé Interface (Socle Front) | `web/src/app/reglages/editeurs/listes-standard.ts` | — |
| `PF-IFS-0689` | `interfaceDeLaSection` | Constante / Déclaration TS | Partagé Interface (Socle Front) | `web/src/app/reglages/pages/ensemble.page.ts` | L'interface d'une section : Réglages (et le socle système) à part, une interface spécifique pour elle-même, le reste au standard. |
| `PF-IFS-0690` | `JOURNAL_PREMIERE_LECTURE` | Constante / Déclaration TS | Partagé Interface (Socle Front) | `web/src/app/reglages/pages/historique.page.ts` | Nombre de changements lus d'abord ; « Afficher tout le journal » lit le reste. |
| `PF-IFS-0691` | `LIGNES_MONTREES` | Constante / Déclaration TS | Partagé Interface (Socle Front) | `web/src/app/reglages/pages/rjsf-interfaces.page.ts` | Nombre de lignes montrées avant « Voir plus » (le standard compte plusieurs milliers de textes). |
| `PF-IFS-0692` | `listeSaisie` | Constante / Déclaration TS | Partagé Interface (Socle Front) | `web/src/app/reglages/pages/vocabulaire.page.ts` | « a, b ,, c » → ['a', 'b', 'c'] : la saisie d'une liste de mots refusés ou de verbes écartés. |
| `PF-IFS-0693` | `MOTS_KEY` | Constante / Déclaration TS | Partagé Interface (Socle Front) | `web/src/app/reglages/pages/vocabulaire.page.ts` | — |
| `PF-IFS-0694` | `NATURES_DE_ZONE` | Constante / Déclaration TS | Partagé Interface (Socle Front) | `web/src/app/reglages/pages/rjsf-donnees.ts` | — |
| `PF-IFS-0695` | `NAVIGATION_PARAMETER` | Constante / Déclaration TS | Partagé Interface (Socle Front) | `web/src/app/reglages/editeurs/parametres-du-site.ts` | — |
| `PF-IFS-0696` | `NIVEAUX_DES_JAUGES` | Constante / Déclaration TS | Partagé Interface (Socle Front) | `web/src/app/reglages/editeurs/parametres-du-site.ts` | Les trois seuils d'une jauge, avec la couleur qu'ils ouvrent. |
| `PF-IFS-0697` | `NIVEAUX_LISIBLES` | Constante / Déclaration TS | Partagé Interface (Socle Front) | `web/src/app/reglages/pages/droits.page.ts` | Nom d'un niveau de droit, en clair. |
| `PF-IFS-0698` | `nombreDAnomalies` | Constante / Déclaration TS | Partagé Interface (Socle Front) | `web/src/app/reglages/pages/etat-du-site.page.ts` | — |
| `PF-IFS-0699` | `nomDeLEcran` | Constante / Déclaration TS | Partagé Interface (Socle Front) | `web/src/app/reglages/pages/controle-ecrans.ts` | Nom lisible d'un écran : le titre de sa page (ou de la page qui le contient), sinon le nom de son composant. |
| `PF-IFS-0700` | `nomDeSection` | Constante / Déclaration TS | Partagé Interface (Socle Front) | `web/src/app/reglages/pages/ensemble.page.ts` | Nom d'une section de la carte (Réglages compris) ; une interface qui range toutes ses pages ensemble porte son nom. |
| `PF-IFS-0701` | `nomDuFichierExport` | Constante / Déclaration TS | Partagé Interface (Socle Front) | `web/src/app/reglages/pages/historique.page.ts` | Nom du fichier d'export, daté du jour : « reglages-du-site-2026-12-03.json ». |
| `PF-IFS-0702` | `PAGES_DES_REGLAGES` | Constante / Déclaration TS | Partagé Interface (Socle Front) | `web/src/app/reglages/pages/historique.page.ts` | — |
| `PF-IFS-0703` | `PAGES_MONTREES` | Constante / Déclaration TS | Partagé Interface (Socle Front) | `web/src/app/reglages/pages/utilise-sur.ts` | Nombre de pages montrées avant « et N autres ». |
| `PF-IFS-0704` | `PALETTE_PARAMETER` | Constante / Déclaration TS | Partagé Interface (Socle Front) | `web/src/app/reglages/editeurs/parametres-du-site.ts` | — |
| `PF-IFS-0705` | `PARAMETRES_DU_SITE` | Constante / Déclaration TS | Partagé Interface (Socle Front) | `web/src/app/reglages/editeurs/parametres-du-site.ts` | Réglages du grand noyau montrés dans cet onglet, dans l'ordre, par famille et par colonne (1 à gauche, 2 à droite). |
| `PF-IFS-0706` | `PARTIES_DES_CALCULS` | Constante / Déclaration TS | Partagé Interface (Socle Front) | `web/src/app/reglages/pages/calculs-decoupage.ts` | Les parties de la notion « Calculs » : les pages de l'onglet Calculs, dans leur ordre. |
| `PF-IFS-0707` | `PHRASES_MONTREES` | Constante / Déclaration TS | Partagé Interface (Socle Front) | `web/src/app/reglages/pages/rjsf-termes.page.ts` | Nombre de phrases montrées pour un terme avant « Voir les N ». |
| `PF-IFS-0708` | `phrasesDuTerme` | Constante / Déclaration TS | Partagé Interface (Socle Front) | `web/src/app/reglages/pages/rjsf-donnees.ts` | Les phrases du catalogue qui emploient un terme. |
| `PF-IFS-0709` | `POSTES_PARAMETER` | Constante / Déclaration TS | Partagé Interface (Socle Front) | `web/src/app/reglages/editeurs/listes-standard.ts` | — |
| `PF-IFS-0710` | `REGLAGES_LOADERS` | Constante / Déclaration TS | Partagé Interface (Socle Front) | `web/src/app/reglages/pages/reglages-cadre.ts` | Chargement paresseux des pages de Réglages (DEC-04) : chaque page a son propre chunk JS. |
| `PF-IFS-0711` | `ROUTES_REGLAGES` | Constante / Déclaration TS | Partagé Interface (Socle Front) | `web/src/app/reglages/reglages.routes.ts` | — |
| `PF-IFS-0712` | `SANS_PAGE` | Constante / Déclaration TS | Partagé Interface (Socle Front) | `web/src/app/reglages/pages/contenus.page.ts` | Id du groupe des textes qu'aucune page ne montre d'après la carte (messages du serveur, textes non relevés). |
| `PF-IFS-0713` | `tailleLisible` | Constante / Déclaration TS | Partagé Interface (Socle Front) | `web/src/app/reglages/pages/etat-du-site.page.ts` | — |
| `PF-IFS-0714` | `TEXTES_KEY` | Constante / Déclaration TS | Partagé Interface (Socle Front) | `web/src/app/reglages/pages/textes.page.ts` | — |
| `PF-IFS-0715` | `VALEUR_D_EXEMPLE` | Constante / Déclaration TS | Partagé Interface (Socle Front) | `web/src/app/reglages/pages/rjsf-donnees.ts` | Valeur d'exemple donnée à chaque trou de valeur pour montrer une phrase composée. |
| `PF-IFS-0716` | `VERBES_KEY` | Constante / Déclaration TS | Partagé Interface (Socle Front) | `web/src/app/reglages/pages/vocabulaire.page.ts` | — |
| `PF-IFS-0717` | `ReglagesDictionnaireDesChamps` | Directive Angular | Partagé Interface (Socle Front) | `web/src/app/reglages/pages/controle-ecrans.ts` | selector="astra-dictionnaire-des-champs" — — |
| `PF-IFS-0718` | `lireListes` | Fonction TS async exportée | Partagé Interface (Socle Front) | `web/src/app/reglages/pages/listes.ts` | Lit l'état des listes du site : la liste standard, les indispensables et les postes personnalisés du profil. |
| `PF-IFS-0719` | `adresseDuReglage` | Fonction TS exportée | Partagé Interface (Socle Front) | `web/src/app/reglages/pages/historique.page.ts` | Où ouvrir un réglage du journal : sa page de Réglages et, quand la page sait le viser ('?cle='), la clé qui l'ouvre à l'écran. Un régl… |
| `PF-IFS-0720` | `avecMot` | Fonction TS exportée | Partagé Interface (Socle Front) | `web/src/app/reglages/pages/rjsf-interfaces.page.ts` | Un mot saisi dans le fork : identique au terme standard, il n'est pas gardé ; sinon il devient une différence. |
| `PF-IFS-0721` | `avecTexte` | Fonction TS exportée | Partagé Interface (Socle Front) | `web/src/app/reglages/pages/rjsf-interfaces.page.ts` | Un texte saisi dans le fork : identique au standard, il n'est pas gardé (le fork ne recopie jamais le standard) ; sinon il devient une… |
| `PF-IFS-0722` | `blocDuContenu` | Fonction TS exportée | Partagé Interface (Socle Front) | `web/src/app/reglages/pages/contenus.page.ts` | Le bloc d'un contenu : l'écran qui l'affiche (libelle.<zone>.<page>.…), sinon sa famille (aides, météo, messages). |
| `PF-IFS-0723` | `blocsDeContenu` | Fonction TS exportée | Partagé Interface (Socle Front) | `web/src/app/reglages/pages/contenus.page.ts` | Les contenus du site rangés par bloc (dans l'ordre du fichier), filtrés par la recherche (clé, texte, origine). |
| `PF-IFS-0724` | `cheminDeLaPhrase` | Fonction TS exportée | Partagé Interface (Socle Front) | `web/src/app/reglages/pages/rjsf-donnees.ts` | Le chemin d'une phrase : du texte du catalogue (réglé ou d'origine) à la phrase que le site écrit. |
| `PF-IFS-0725` | `chiffresDeLaGeneration` | Fonction TS exportée | Partagé Interface (Socle Front) | `web/src/app/reglages/pages/rjsf-generation.page.ts` | Chiffres de la bande d'en-tête de la génération de texte. |
| `PF-IFS-0726` | `chiffresDeLaVue` | Fonction TS exportée | Partagé Interface (Socle Front) | `web/src/app/reglages/pages/ensemble.page.ts` | Chiffres de la bande d'en-tête. |
| `PF-IFS-0727` | `chiffresDeLHistorique` | Fonction TS exportée | Partagé Interface (Socle Front) | `web/src/app/reglages/pages/historique.page.ts` | Chiffres de la bande d'en-tête de l'historique. |
| `PF-IFS-0728` | `chiffresDesCalculs` | Fonction TS exportée | Partagé Interface (Socle Front) | `web/src/app/reglages/pages/calculs.page.ts` | Chiffres de la bande d'en-tête des calculs de base. |
| `PF-IFS-0729` | `chiffresDesChamps` | Fonction TS exportée | Partagé Interface (Socle Front) | `web/src/app/reglages/pages/calculs-champs.page.ts` | Chiffres de la bande d'en-tête des champs calculés. |
| `PF-IFS-0730` | `chiffresDesDroits` | Fonction TS exportée | Partagé Interface (Socle Front) | `web/src/app/reglages/pages/droits.page.ts` | Chiffres de la bande d'en-tête des droits. |
| `PF-IFS-0731` | `chiffresDesFormats` | Fonction TS exportée | Partagé Interface (Socle Front) | `web/src/app/reglages/pages/formats.page.ts` | Chiffres de la bande d'en-tête des formats : combien sont réglés ici, et un exemple par style. |
| `PF-IFS-0732` | `chiffresDesListes` | Fonction TS exportée | Partagé Interface (Socle Front) | `web/src/app/reglages/pages/listes.ts` | Chiffres de la bande d'en-tête des listes du site. |
| `PF-IFS-0733` | `chiffresDesListesSysteme` | Fonction TS exportée | Partagé Interface (Socle Front) | `web/src/app/reglages/pages/formats.page.ts` | Chiffres des listes système : combien de listes, de valeurs, et lesquelles sont réglées. |
| `PF-IFS-0734` | `chiffresDesObligatoires` | Fonction TS exportée | Partagé Interface (Socle Front) | `web/src/app/reglages/pages/champs-obligatoires.page.ts` | Chiffres de la bande d'en-tête : les champs de tous les formulaires, par statut, et ceux rendus obligatoires ici. |
| `PF-IFS-0735` | `chiffresDesParametres` | Fonction TS exportée | Partagé Interface (Socle Front) | `web/src/app/reglages/pages/parametres.page.ts` | Chiffres de la bande d'en-tête des paramètres du site. |
| `PF-IFS-0736` | `chiffresDesSaisies` | Fonction TS exportée | Partagé Interface (Socle Front) | `web/src/app/reglages/pages/calculs-saisis.page.ts` | Chiffres de la bande d'en-tête des champs saisis. |
| `PF-IFS-0737` | `chiffresDesSources` | Fonction TS exportée | Partagé Interface (Socle Front) | `web/src/app/reglages/pages/rjsf-sources.page.ts` | Chiffres de la bande d'en-tête. |
| `PF-IFS-0738` | `chiffresDesTermes` | Fonction TS exportée | Partagé Interface (Socle Front) | `web/src/app/reglages/pages/rjsf-termes.page.ts` | Chiffres de la bande d'en-tête des termes. |
| `PF-IFS-0739` | `chiffresDesZones` | Fonction TS exportée | Partagé Interface (Socle Front) | `web/src/app/reglages/pages/rjsf-zones.page.ts` | Chiffres de la bande d'en-tête des zones. |
| `PF-IFS-0740` | `chiffresDuTexte` | Fonction TS exportée | Partagé Interface (Socle Front) | `web/src/app/reglages/pages/textes.page.ts` | Chiffres de la bande d'en-tête de RJSF Texte Management. |
| `PF-IFS-0741` | `chiffresDuVocabulaire` | Fonction TS exportée | Partagé Interface (Socle Front) | `web/src/app/reglages/pages/vocabulaire.page.ts` | Chiffres de la bande d'en-tête du vocabulaire. |
| `PF-IFS-0742` | `choixAvec` | Fonction TS exportée | Partagé Interface (Socle Front) | `web/src/app/reglages/pages/champs-obligatoires.page.ts` | Les choix du site avec un champ de plus ou de moins ; un formulaire sans choix ne garde pas d'entrée. |
| `PF-IFS-0743` | `ciblerLeReglageDeLAdresse` | Fonction TS exportée | Partagé Interface (Socle Front) | `web/src/app/reglages/pages/ciblage.ts` | À appeler dans le cadre : quand l'adresse vise un réglage, le marque dès que la page l'a affiché (les pages lisent leurs données après… |
| `PF-IFS-0744` | `cleDeLAdresse` | Fonction TS exportée | Partagé Interface (Socle Front) | `web/src/app/reglages/pages/ciblage.ts` | Le réglage visé par l'adresse ('?cle=…'), par exemple depuis la Vue d'ensemble. |
| `PF-IFS-0745` | `cleDuPoste` | Fonction TS exportée | Partagé Interface (Socle Front) | `web/src/app/reglages/editeurs/listes-standard.ts` | Clé technique d'un nouveau poste, tirée de son libellé (« Frais de garde » → fraisDeGarde), unique dans la liste. |
| `PF-IFS-0746` | `confierRail` | Fonction TS exportée | Partagé Interface (Socle Front) | `web/src/app/reglages/pages/reglages-rail.ts` | À appeler dans le constructeur d'une page : son modèle '#rail' va dans la colonne d'outils, et en sort avec elle. |
| `PF-IFS-0747` | `controleFiltre` | Fonction TS exportée | Partagé Interface (Socle Front) | `web/src/app/reglages/pages/controle-ecrans.ts` | Écrans et champs du dictionnaire qui répondent à la recherche ; les écrans qui calculent eux-mêmes viennent d'abord. |
| `PF-IFS-0748` | `debugParRaison` | Fonction TS exportée | Partagé Interface (Socle Front) | `web/src/app/reglages/pages/textes.page.ts` | Les ambiguïtés de la section Débug, rangées par raison puis par terme (le plus employé d'abord). |
| `PF-IFS-0749` | `deplacer` | Fonction TS exportée | Partagé Interface (Socle Front) | `web/src/app/reglages/editeurs/listes-systeme.ts` | Déplace la valeur 'i' d'un cran ('pas' = -1 vers le haut, +1 vers le bas) ; hors limites, la liste ne bouge pas. |
| `PF-IFS-0750` | `descriptionLisible` | Fonction TS exportée | Partagé Interface (Socle Front) | `web/src/app/reglages/editeurs/parametres-du-site.ts` | Description lisible d'un paramètre : sans les marques techniques ([P], 'code', références de cahier). |
| `PF-IFS-0751` | `ecritures` | Fonction TS exportée | Partagé Interface (Socle Front) | `web/src/app/reglages/editeurs/listes-standard.ts` | Écritures pour passer des listes enregistrées aux listes voulues, dans un ordre que le grand noyau accepte : un poste retiré quitte d'… |
| `PF-IFS-0752` | `erreurDesJauges` | Fonction TS exportée | Partagé Interface (Socle Front) | `web/src/app/reglages/editeurs/parametres-du-site.ts` | Les seuils d'une jauge sont-ils valides (entiers de 1 à 100, croissants) ? Message d'erreur, sinon null. |
| `PF-IFS-0753` | `estReglee` | Fonction TS exportée | Partagé Interface (Socle Front) | `web/src/app/reglages/editeurs/listes-systeme.ts` | Une liste est réglée quand ses libellés ou son ordre diffèrent de l'origine. |
| `PF-IFS-0754` | `exemples` | Fonction TS exportée | Partagé Interface (Socle Front) | `web/src/app/reglages/editeurs/formats.ts` | Exemples montrés dans l'aperçu, rendus avec des formats donnés (puis les formats en place sont rétablis). |
| `PF-IFS-0755` | `familles` | Fonction TS exportée | Partagé Interface (Socle Front) | `web/src/app/reglages/editeurs/calculs-de-base.ts` | Les calculs retenus par la recherche et le filtre, rangés par famille (dans l'ordre du moteur). |
| `PF-IFS-0756` | `famillesDeLaPalette` | Fonction TS exportée | Partagé Interface (Socle Front) | `web/src/app/reglages/editeurs/parametres-du-site.ts` | La palette du site rangée par famille (Blanc, Gris, Bleu…), dans l'ordre du fichier de jetons. |
| `PF-IFS-0757` | `famillesDesApplications` | Fonction TS exportée | Partagé Interface (Socle Front) | `web/src/app/reglages/editeurs/parametres-du-site.ts` | Familles des paramètres déclarés par les applications autonomes (clés 'aa.<appli>.<clé>'), une par application (le groupe du paramètre… |
| `PF-IFS-0758` | `fichierDesContenus` | Fonction TS exportée | Partagé Interface (Socle Front) | `web/src/app/reglages/pages/contenus.page.ts` | Le fichier des contenus, au format de textes-du-site.json, avec les textes en vigueur (à reprendre dans le code). |
| `PF-IFS-0759` | `filtrer` | Fonction TS exportée | Partagé Interface (Socle Front) | `web/src/app/reglages/pages/rjsf-interfaces.page.ts` | Garde les lignes qui répondent à la recherche (clé, texte, texte standard) et, au besoin, celles qui diffèrent. |
| `PF-IFS-0760` | `formulairesFiltres` | Fonction TS exportée | Partagé Interface (Socle Front) | `web/src/app/reglages/pages/champs-obligatoires.page.ts` | Les formulaires qui répondent à la recherche : par leur nom ou leur section (tous leurs champs), sinon par leurs champs. |
| `PF-IFS-0761` | `functionDoc` | Fonction TS exportée | Partagé Interface (Socle Front) | `web/src/app/admin/metrics.ts` | (name: string) |
| `PF-IFS-0762` | `genreDuReglage` | Fonction TS exportée | Partagé Interface (Socle Front) | `web/src/app/reglages/editeurs/parametres-du-site.ts` | Genre d'éditeur d'un réglage : chaque calendrier se règle de la même façon, chaque seuil entier aussi. |
| `PF-IFS-0763` | `lireSaisie` | Fonction TS exportée | Partagé Interface (Socle Front) | `web/src/app/admin/reglage-guide.component.ts` | Lit la saisie selon le type du réglage. Le serveur revérifie toujours. |
| `PF-IFS-0764` | `marquerLeReglage` | Fonction TS exportée | Partagé Interface (Socle Front) | `web/src/app/reglages/pages/ciblage.ts` | Trouve l'élément d'un réglage ('data-reglage'), ouvre ses blocs repliés, l'amène à l'écran et le met en évidence. |
| `PF-IFS-0765` | `motsDuFork` | Fonction TS exportée | Partagé Interface (Socle Front) | `web/src/app/reglages/pages/rjsf-interfaces.page.ts` | Les mots du dictionnaire d'une interface : chaque terme standard, hérité ou réécrit par le fork. |
| `PF-IFS-0766` | `motsParFamille` | Fonction TS exportée | Partagé Interface (Socle Front) | `web/src/app/reglages/pages/vocabulaire.page.ts` | Mots qui répondent à la recherche (mot, définition ou mot refusé), rangés par famille dans l'ordre des familles. |
| `PF-IFS-0767` | `natureDuTexte` | Fonction TS exportée | Partagé Interface (Socle Front) | `web/src/app/reglages/pages/rjsf-donnees.ts` | (cle: string) |
| `PF-IFS-0768` | `occurrencesText` | Fonction TS exportée | Partagé Interface (Socle Front) | `web/src/app/reglages/editeurs/calculs-de-base.ts` | « 1 occurrence », « 3 occurrences », « Aucune occurrence ». |
| `PF-IFS-0769` | `pageDuReglage` | Fonction TS exportée | Partagé Interface (Socle Front) | `web/src/app/reglages/pages/historique.page.ts` | (key: string) |
| `PF-IFS-0770` | `pageLink` | Fonction TS exportée | Partagé Interface (Socle Front) | `web/src/app/reglages/editeurs/calculs-de-base.ts` | Une page à adresse variable (fiche d'un projet) ou un écran nommé (calculs du serveur) n'a pas de lien direct : son nom suffit. |
| `PF-IFS-0771` | `pageName` | Fonction TS exportée | Partagé Interface (Socle Front) | `web/src/app/reglages/editeurs/calculs-de-base.ts` | Nom d'une page du site à partir de son adresse (« /bpm-astra/projets/:id » → « Fiche du projet »). |
| `PF-IFS-0772` | `pagesDeContenu` | Fonction TS exportée | Partagé Interface (Socle Front) | `web/src/app/reglages/pages/contenus.page.ts` | Les textes rangés par page du site, d'après la carte des réglages : les pages du site d'abord, celles de Réglages ensuite, puis les te… |
| `PF-IFS-0773` | `pagesDeLaFamille` | Fonction TS exportée | Partagé Interface (Socle Front) | `web/src/app/reglages/pages/droits.page.ts` | Les pages de Réglages qu'ouvre une famille de droits (la famille d'une page est la sienne, ou son slug). Une famille d'application aut… |
| `PF-IFS-0774` | `pagesDeLaSaisie` | Fonction TS exportée | Partagé Interface (Socle Front) | `web/src/app/reglages/pages/calculs-saisis.page.ts` | Les pages du site où l'on saisit une entrée, sans doublon (une page peut porter plusieurs blocs qui la demandent). |
| `PF-IFS-0775` | `pagesDesTextes` | Fonction TS exportée | Partagé Interface (Socle Front) | `web/src/app/reglages/pages/rjsf-donnees.ts` | Les pages du site (hors Réglages) qui affichent des textes donnés, celles qui en affichent le plus d'abord. |
| `PF-IFS-0776` | `pagesParSection` | Fonction TS exportée | Partagé Interface (Socle Front) | `web/src/app/reglages/pages/ensemble.page.ts` | Les pages de la carte rangées par section, filtrées par la recherche et la section choisie. |
| `PF-IFS-0777` | `parFamille` | Fonction TS exportée | Partagé Interface (Socle Front) | `web/src/app/reglages/editeurs/listes-systeme.ts` | Les listes groupées par famille, dans l'ordre de la page. |
| `PF-IFS-0778` | `parNature` | Fonction TS exportée | Partagé Interface (Socle Front) | `web/src/app/reglages/pages/rjsf-zones.page.ts` | Les zones d'une nature et leurs textes, pour les cartes de présentation des natures. |
| `PF-IFS-0779` | `pointsARegarder` | Fonction TS exportée | Partagé Interface (Socle Front) | `web/src/app/reglages/pages/etat-du-site.page.ts` | Ce qu'il y a à regarder : le conseil de l'état, les étapes en échec, puis les anomalies de la dernière nuit. |
| `PF-IFS-0780` | `resumeNavigation` | Fonction TS exportée | Partagé Interface (Socle Front) | `web/src/app/reglages/editeurs/parametres-du-site.ts` | Résumé de la présentation de la navigation : portées réglées (site, modules, pages) et libellés renommés. |
| `PF-IFS-0781` | `saisiesFiltrees` | Fonction TS exportée | Partagé Interface (Socle Front) | `web/src/app/reglages/pages/calculs-saisis.page.ts` | Entrées qui répondent à la recherche (nom, champ, description, valeurs, pages). |
| `PF-IFS-0782` | `sansAccents` | Fonction TS exportée | Partagé Interface (Socle Front) | `web/src/app/reglages/editeurs/calculs-de-base.ts` | Texte sans accents ni majuscules, pour chercher un calcul par son nom, son nom technique ou sa famille. |
| `PF-IFS-0783` | `situationsParFamille` | Fonction TS exportée | Partagé Interface (Socle Front) | `web/src/app/reglages/pages/rjsf-generation.page.ts` | Les situations rangées par famille, filtrées (famille, phrases encore écrites dans le code). |
| `PF-IFS-0784` | `textesCherches` | Fonction TS exportée | Partagé Interface (Socle Front) | `web/src/app/reglages/pages/rjsf-donnees.ts` | Les textes qui répondent à une recherche (clé ou texte), les clés exactes d'abord. |
| `PF-IFS-0785` | `textesDuFork` | Fonction TS exportée | Partagé Interface (Socle Front) | `web/src/app/reglages/pages/rjsf-interfaces.page.ts` | Les textes d'une interface : tout le contenu standard (hérité, ou réécrit par le fork), puis ses textes propres. 'fork' : les différen… |
| `PF-IFS-0786` | `textesFiltres` | Fonction TS exportée | Partagé Interface (Socle Front) | `web/src/app/reglages/pages/rjsf-sources.page.ts` | Textes qui répondent à la recherche (clé, texte, expression) et, s'il est choisi, au filtre de source. |
| `PF-IFS-0787` | `textesParFamille` | Fonction TS exportée | Partagé Interface (Socle Front) | `web/src/app/reglages/pages/textes.page.ts` | Textes de l'interface qui répondent à la recherche (clé, texte ou texte d'origine), rangés par famille. |
| `PF-IFS-0788` | `valeurEnClair` | Fonction TS exportée | Partagé Interface (Socle Front) | `web/src/app/admin/reglage-guide.component.ts` | Une valeur en clair : le libellé d'un choix, oui ou non, un nombre à la française, la taille d'une liste. |
| `PF-IFS-0789` | `valeurLisible` | Fonction TS exportée | Partagé Interface (Socle Front) | `web/src/app/reglages/pages/historique.page.ts` | Une valeur de réglage en clair, en une ligne : oui/non, nombre, texte ou formule, taille d'une liste. |
| `PF-IFS-0790` | `verbesFiltres` | Fonction TS exportée | Partagé Interface (Socle Front) | `web/src/app/reglages/pages/vocabulaire.page.ts` | Verbes qui répondent à la recherche (verbe, sens ou verbe écarté). |
| `PF-IFS-0791` | `zonesDuSite` | Fonction TS exportée | Partagé Interface (Socle Front) | `web/src/app/reglages/pages/rjsf-donnees.ts` | Les zones du site, dans l'ordre des familles du catalogue (les familles vides sont omises). |
| `PF-IFS-0792` | `ChubSchemaEntry` | Interface / Contrat TS | Partagé Interface (Socle Front) | `web/src/app/admin/admin-chub-api.page.ts` | — |
| `PF-IFS-0793` | `ChubSchemasBundle` | Interface / Contrat TS | Partagé Interface (Socle Front) | `web/src/app/admin/admin-chub-api.page.ts` | — |
| `PF-IFS-0794` | `EtatDesListes` | Interface / Contrat TS | Partagé Interface (Socle Front) | `web/src/app/reglages/pages/listes.ts` | — |
| `PF-IFS-0795` | `GroupeDeContenus` | Interface / Contrat TS | Partagé Interface (Socle Front) | `web/src/app/reglages/pages/contenus.page.ts` | Un groupe de textes : une page du site (et les textes qu'elle affiche), ou un bloc du fichier. |
| `PF-IFS-0796` | `MotDansLeFork` | Interface / Contrat TS | Partagé Interface (Socle Front) | `web/src/app/reglages/pages/rjsf-interfaces.page.ts` | — |
| `PF-IFS-0797` | `PageDesTextes` | Interface / Contrat TS | Partagé Interface (Socle Front) | `web/src/app/reglages/pages/rjsf-donnees.ts` | Une page du site et le nombre de textes d'un ensemble qu'elle affiche. |
| `PF-IFS-0798` | `PosteStandard` | Interface / Contrat TS | Partagé Interface (Socle Front) | `web/src/app/reglages/editeurs/listes-standard.ts` | Un poste standard tel que le grand noyau le garde (paramètre 'budget.centresStandards'). |
| `PF-IFS-0799` | `SaisieDuReglage` | Interface / Contrat TS | Partagé Interface (Socle Front) | `web/src/app/admin/reglage-guide.component.ts` | — |
| `PF-IFS-0800` | `TexteDuFork` | Interface / Contrat TS | Partagé Interface (Socle Front) | `web/src/app/reglages/pages/rjsf-interfaces.page.ts` | — |
| `PF-IFS-0801` | `ZoneDeTexte` | Interface / Contrat TS | Partagé Interface (Socle Front) | `web/src/app/reglages/pages/rjsf-donnees.ts` | Une zone du site : une famille du catalogue, sa nature, ses chiffres et ses pages. |
| `PF-IFS-0802` | `AdminChubApiPage.lire` | Méthode publique TS | Partagé Interface (Socle Front) | `web/src/app/admin/admin-chub-api.page.ts` | () |
| `PF-IFS-0803` | `AdminChubApiPage.telechargerOpenApi` | Méthode publique TS | Partagé Interface (Socle Front) | `web/src/app/admin/admin-chub-api.page.ts` | () |
| `PF-IFS-0804` | `AdminMetrics.load` | Méthode publique TS | Partagé Interface (Socle Front) | `web/src/app/admin/metrics.ts` | () |
| `PF-IFS-0805` | `AdminPage.cancelEdit` | Méthode publique TS | Partagé Interface (Socle Front) | `web/src/app/admin/admin.ts` | () |
| `PF-IFS-0806` | `AdminPage.load` | Méthode publique TS | Partagé Interface (Socle Front) | `web/src/app/admin/admin.ts` | () |
| `PF-IFS-0807` | `AdminPage.reloadParameters` | Méthode publique TS | Partagé Interface (Socle Front) | `web/src/app/admin/admin.ts` | () |
| `PF-IFS-0808` | `AdminPage.reset` | Méthode publique TS | Partagé Interface (Socle Front) | `web/src/app/admin/admin.ts` | (p: EffectiveParameter) |
| `PF-IFS-0809` | `AdminPage.save` | Méthode publique TS | Partagé Interface (Socle Front) | `web/src/app/admin/admin.ts` | (p: EffectiveParameter) |
| `PF-IFS-0810` | `AdminPage.startEdit` | Méthode publique TS | Partagé Interface (Socle Front) | `web/src/app/admin/admin.ts` | (p: EffectiveParameter) |
| `PF-IFS-0811` | `MetricEditor.insert` | Méthode publique TS | Partagé Interface (Socle Front) | `web/src/app/admin/metric-editor.ts` | Insère au curseur (ou remplace la sélection) ; 'after' entoure la sélection (ex. fonctions). |
| `PF-IFS-0812` | `MetricEditor.onInput` | Méthode publique TS | Partagé Interface (Socle Front) | `web/src/app/admin/metric-editor.ts` | (value: string) |
| `PF-IFS-0813` | `MetricEditor.preview` | Méthode publique TS | Partagé Interface (Socle Front) | `web/src/app/admin/metric-editor.ts` | () |
| `PF-IFS-0814` | `MetricEditor.reloadDefinition` | Méthode publique TS | Partagé Interface (Socle Front) | `web/src/app/admin/metric-editor.ts` | () |
| `PF-IFS-0815` | `MetricEditor.reset` | Méthode publique TS | Partagé Interface (Socle Front) | `web/src/app/admin/metric-editor.ts` | () |
| `PF-IFS-0816` | `MetricEditor.save` | Méthode publique TS | Partagé Interface (Socle Front) | `web/src/app/admin/metric-editor.ts` | () |
| `PF-IFS-0817` | `RjsfTexteDonnees.charger` | Méthode publique TS | Partagé Interface (Socle Front) | `web/src/app/reglages/pages/rjsf-donnees.ts` | () |
| `PF-IFS-0818` | `RjsfTexteDonnees.relire` | Méthode publique TS | Partagé Interface (Socle Front) | `web/src/app/reglages/pages/rjsf-donnees.ts` | () |
| `PF-IFS-0819` | `textesParFamille` | Ré-export TS | Partagé Interface (Socle Front) | `web/src/app/reglages/pages/vocabulaire.page.ts` | Depuis ./textes.page |
| `PF-IFS-0820` | `ReglagesCadre` | Service / Store Angular | Partagé Interface (Socle Front) | `web/src/app/reglages/pages/reglages-rail.ts` | local — — |
| `PF-IFS-0821` | `RjsfTexteDonnees` | Service / Store Angular | Partagé Interface (Socle Front) | `web/src/app/reglages/pages/rjsf-donnees.ts` | providedIn: root — — |
| `PF-IFS-0822` | `EtatDansLeFork` | Type TS | Partagé Interface (Socle Front) | `web/src/app/reglages/pages/rjsf-interfaces.page.ts` | Où en est un contenu dans le fork : il suit le standard, il le réécrit, ou il est propre à l'interface. |
| `PF-IFS-0823` | `FiltreCalculs` | Type TS | Partagé Interface (Socle Front) | `web/src/app/reglages/editeurs/calculs-de-base.ts` | — |
| `PF-IFS-0824` | `NatureDeZone` | Type TS | Partagé Interface (Socle Front) | `web/src/app/reglages/pages/rjsf-donnees.ts` | Les quatre natures de zones où RJSF TM écrit, tirées du début de la clé. |
| `PF-IFS-0825` | `PageDuReglage` | Type TS | Partagé Interface (Socle Front) | `web/src/app/reglages/pages/historique.page.ts` | Page de la section Réglages où se règle un paramètre, d'après sa clé. |
| `PF-IFS-0826` | `RangementDesTextes` | Type TS | Partagé Interface (Socle Front) | `web/src/app/reglages/pages/contenus.page.ts` | — |
| `PF-IFS-0827` | `ReglageMontre` | Type TS | Partagé Interface (Socle Front) | `web/src/app/admin/reglage-guide.component.ts` | Ce que la carte montre d'un réglage, qu'il vienne du module ou d'une application. |
| `PF-IFS-0828` | `VueDuFork` | Type TS | Partagé Interface (Socle Front) | `web/src/app/reglages/pages/rjsf-interfaces.page.ts` | — |

### 3.7 Navigation, Comptes, Authentification & Profils (132)

| Clé Pivot | Nom de l’objet / fonction | Nature | Portée & Réutilisation | Fichier code / SQL | Signature / Rôle |
| :--- | :--- | :--- | :--- | :--- | :--- |
| `PF-IFS-0829` | `NavigationLivePreview` | Composant Angular | Partagé Interface (Socle Front) | `web/src/app/navigation/navigation-live-preview.ts` | selector="rjs-navigation-live-preview" — — |
| `PF-IFS-0830` | `NavigationSettingsPage` | Composant Angular | Partagé Interface (Socle Front) | `web/src/app/navigation/navigation-settings.page.ts` | selector="rjs-navigation-settings" — — |
| `PF-IFS-0831` | `UsersOnboarding` | Composant Angular | Partagé Interface (Socle Front) | `web/src/app/users/onboarding.ts` | selector="app-bpm-onboarding" — — |
| `PF-IFS-0832` | `CONTENT_MENU_CHOICES` | Constante / Déclaration TS | Partagé Interface (Socle Front) | `web/src/app/navigation/navigation-model.ts` | — |
| `PF-IFS-0833` | `CONTENT_SECTION_CATALOG` | Constante / Déclaration TS | Partagé Interface (Socle Front) | `web/src/app/navigation/content-section-catalog.ts` | — |
| `PF-IFS-0834` | `contentSectionsOf` | Constante / Déclaration TS | Partagé Interface (Socle Front) | `web/src/app/navigation/content-section-catalog.ts` | — |
| `PF-IFS-0835` | `LIFE_PROJECT_CHAIN` | Constante / Déclaration TS | Partagé Interface (Socle Front) | `web/src/app/users/onboarding.ts` | Ce qui naît en une seule écriture avec le user : son projet de vie et tout ce qui le relie. |
| `PF-IFS-0836` | `NAVIGATION_CATALOG` | Constante / Déclaration TS | Partagé Interface (Socle Front) | `web/src/app/navigation/navigation.service.ts` | — |
| `PF-IFS-0837` | `NAVIGATION_COULEURS` | Constante / Déclaration TS | Partagé Interface (Socle Front) | `web/src/app/navigation/navigation-couleurs.ts` | Couleurs par défaut des réglages de navigation. Ce sont des valeurs de champ couleur ('<input type="color">', préréglages enregistrés … |
| `PF-IFS-0838` | `NAVIGATION_COULEURS_CONTRASTE` | Constante / Déclaration TS | Partagé Interface (Socle Front) | `web/src/app/navigation/navigation-couleurs.ts` | Préréglage « contrasté » : couleurs enregistrées telles quelles dans le style d'un niveau. |
| `PF-IFS-0839` | `NAVIGATION_NUMERIC_FIELDS` | Constante / Déclaration TS | Partagé Interface (Socle Front) | `web/src/app/navigation/navigation-settings-rules.ts` | Réglages numériques d'un style, avec leurs bornes (les autres réglages sont des couleurs #RRGGBB). |
| `PF-IFS-0840` | `NAVIGATION_PRESETS` | Constante / Déclaration TS | Partagé Interface (Socle Front) | `web/src/app/navigation/navigation-settings-rules.ts` | Préréglages d'un niveau : compact, confortable, contrasté. |
| `PF-IFS-0841` | `NAVIGATION_PREVIEW_SCRIPT` | Constante / Déclaration TS | Partagé Interface (Socle Front) | `web/src/app/navigation/navigation-preview-script.ts` | Script de l'aperçu de la navigation (cadre isolé 'sandbox="allow-scripts"', document 'srcdoc'). Le texte est fixe : les données de l'a… |
| `PF-IFS-0842` | `NAVIGATION_PREVIEW_SCRIPT_HASH` | Constante / Déclaration TS | Partagé Interface (Socle Front) | `web/src/app/navigation/navigation-preview-script.ts` | Source CSP qui autorise ce script, par exemple ''sha256-…'' sans les guillemets. |
| `PF-IFS-0843` | `NAVIGATION_RULES` | Constante / Déclaration TS | Partagé Interface (Socle Front) | `web/src/app/navigation/navigation-engine.ts` | Les règles que le moteur garantit, dans les mots de l'interface. |
| `PF-IFS-0844` | `NAVIGATION_SURFACES` | Constante / Déclaration TS | Partagé Interface (Socle Front) | `web/src/app/navigation/navigation-generator.ts` | — |
| `PF-IFS-0845` | `navigationNumber` | Constante / Déclaration TS | Partagé Interface (Socle Front) | `web/src/app/navigation/navigation-engine.ts` | Le repère d'un rang dans une liste numérotée : 01, 02… |
| `PF-IFS-0846` | `navigationSettingsGuard` | Constante / Déclaration TS | Partagé Interface (Socle Front) | `web/src/app/navigation/navigation-settings.guard.ts` | Quitter l'atelier ne doit jamais effacer silencieusement une modification. |
| `PF-IFS-0847` | `NavigationSurfaceDirective` | Directive Angular | Partagé Interface (Socle Front) | `web/src/app/navigation/navigation-ui.ts` | selector="[navigationSurface]" — — |
| `PF-IFS-0848` | `ResponsiveNavigationDirective` | Directive Angular | Partagé Interface (Socle Front) | `web/src/app/navigation/responsive-navigation.ts` | selector="[rjsResponsiveNavigation]" — — |
| `PF-IFS-0849` | `previewFonts` | Fonction TS async exportée | Partagé Interface (Socle Front) | `web/src/app/navigation/navigation-preview-fonts.ts` | (document: Document) |
| `PF-IFS-0850` | `acceptsNavigationChild` | Fonction TS exportée | Partagé Interface (Socle Front) | `web/src/app/navigation/navigation-generator.ts` | (parent: NavigationKind, child: NavigationKind) |
| `PF-IFS-0851` | `auditNavigation` | Fonction TS exportée | Partagé Interface (Socle Front) | `web/src/app/navigation/navigation-engine.ts` | Contrôle une navigation applicative ; une liste vide veut dire « d'équerre ». |
| `PF-IFS-0852` | `effectiveContentMenu` | Fonction TS exportée | Partagé Interface (Socle Front) | `web/src/app/navigation/navigation-model.ts` | (…) |
| `PF-IFS-0853` | `effectiveLabel` | Fonction TS exportée | Partagé Interface (Socle Front) | `web/src/app/navigation/navigation-model.ts` | (…) |
| `PF-IFS-0854` | `effectiveStyle` | Fonction TS exportée | Partagé Interface (Socle Front) | `web/src/app/navigation/navigation-model.ts` | (…) |
| `PF-IFS-0855` | `filterTree` | Fonction TS exportée | Partagé Interface (Socle Front) | `web/src/app/navigation/navigation-model.ts` | Ne garde que les branches dont un lien correspond à la recherche, avec leurs parents. |
| `PF-IFS-0856` | `findNavigationNode` | Fonction TS exportée | Partagé Interface (Socle Front) | `web/src/app/navigation/navigation-settings-rules.ts` | Le lien d'une clé dans l'arbre, ou 'undefined'. |
| `PF-IFS-0857` | `generateNavigation` | Fonction TS exportée | Partagé Interface (Socle Front) | `web/src/app/navigation/navigation-generator.ts` | Reconstruit une zone entière depuis le catalogue, les relations et l’ordre du brouillon. |
| `PF-IFS-0858` | `levelAllowedOnSurface` | Fonction TS exportée | Partagé Interface (Socle Front) | `web/src/app/navigation/navigation-settings-rules.ts` | Les niveaux qu'une zone d'affichage peut régler. |
| `PF-IFS-0859` | `levelOfSurface` | Fonction TS exportée | Partagé Interface (Socle Front) | `web/src/app/navigation/navigation-settings-rules.ts` | Le niveau que règle chaque zone d'affichage. |
| `PF-IFS-0860` | `moveItem` | Fonction TS exportée | Partagé Interface (Socle Front) | `web/src/app/navigation/navigation-model.ts` | Déplace l'élément de 'from' vers 'to' ; hors bornes ou sur place, la liste revient inchangée. |
| `PF-IFS-0861` | `navigationAncestors` | Fonction TS exportée | Partagé Interface (Socle Front) | `web/src/app/navigation/navigation-generator.ts` | (…) |
| `PF-IFS-0862` | `navigationChanges` | Fonction TS exportée | Partagé Interface (Socle Front) | `web/src/app/navigation/navigation-settings-rules.ts` | Ce qui diffère entre les réglages enregistrés et le brouillon : périmètres, ordres des liens, relations. |
| `PF-IFS-0863` | `navigationDestination` | Fonction TS exportée | Partagé Interface (Socle Front) | `web/src/app/navigation/navigation-generator.ts` | (…) |
| `PF-IFS-0864` | `navigationKind` | Fonction TS exportée | Partagé Interface (Socle Front) | `web/src/app/navigation/navigation-generator.ts` | (node: NavigationNode) |
| `PF-IFS-0865` | `navigationLoop` | Fonction TS exportée | Partagé Interface (Socle Front) | `web/src/app/navigation/navigation-engine.ts` | Les sous-pages dans l'ordre de lecture du module : la boucle section → page → sous-page. |
| `PF-IFS-0866` | `navigationNodeKind` | Fonction TS exportée | Partagé Interface (Socle Front) | `web/src/app/navigation/navigation-settings-rules.ts` | Nature d'un lien, telle que la page la nomme. |
| `PF-IFS-0867` | `navigationSampleStyle` | Fonction TS exportée | Partagé Interface (Socle Front) | `web/src/app/navigation/navigation-settings-rules.ts` | Aperçu d'un lien dans un état (au repos, au survol, sélectionné), avec les valeurs par défaut du site. |
| `PF-IFS-0868` | `navigationValidationErrors` | Fonction TS exportée | Partagé Interface (Socle Front) | `web/src/app/navigation/navigation-settings-rules.ts` | Erreurs des réglages en cours : celles du plan généré, puis, pour le module et ses pages seulement, la largeur et le délai du menu de … |
| `PF-IFS-0869` | `orderedChildren` | Fonction TS exportée | Partagé Interface (Socle Front) | `web/src/app/navigation/navigation-model.ts` | Les enfants d'un nœud dans l'ordre réglé ; les liens fixes restent en fin de liste. |
| `PF-IFS-0870` | `orderItems` | Fonction TS exportée | Partagé Interface (Socle Front) | `web/src/app/navigation/navigation-model.ts` | Range 'items' selon 'order' ; ce qui n'y figure pas garde sa place d'origine, à la suite. |
| `PF-IFS-0871` | `reorder` | Fonction TS exportée | Partagé Interface (Socle Front) | `web/src/app/navigation/navigation-model.ts` | L'ordre après déplacement d'un enfant ; revenu à l'ordre du plan, le réglage disparaît. |
| `PF-IFS-0872` | `scopeChain` | Fonction TS exportée | Partagé Interface (Socle Front) | `web/src/app/navigation/navigation-model.ts` | (context: NavigationContext) |
| `PF-IFS-0873` | `sidebarNavigation` | Fonction TS exportée | Partagé Interface (Socle Front) | `web/src/app/navigation/navigation-engine.ts` | Projection latérale seule. Les onglets et les flèches conservent le parcours complet. |
| `PF-IFS-0874` | `staticNavigationPreview` | Fonction TS exportée | Partagé Interface (Socle Front) | `web/src/app/navigation/navigation-static-preview.ts` | Le rendu consomme uniquement le graphe généré. Aucun composant ou service métier n’est démarré. |
| `PF-IFS-0875` | `AppNavigation` | Interface / Contrat TS | Partagé Interface (Socle Front) | `web/src/app/navigation/navigation-engine.ts` | — |
| `PF-IFS-0876` | `AppNavigationAction` | Interface / Contrat TS | Partagé Interface (Socle Front) | `web/src/app/navigation/navigation-engine.ts` | Une action de l'accueil d'une page : elle ouvre un formulaire (paramètre) ou une destination. |
| `PF-IFS-0877` | `AppNavigationAnchor` | Interface / Contrat TS | Partagé Interface (Socle Front) | `web/src/app/navigation/navigation-engine.ts` | Une section de sous-page : une ancre de contenu, jamais une commande. |
| `PF-IFS-0878` | `AppNavigationPage` | Interface / Contrat TS | Partagé Interface (Socle Front) | `web/src/app/navigation/navigation-engine.ts` | — |
| `PF-IFS-0879` | `AppNavigationSection` | Interface / Contrat TS | Partagé Interface (Socle Front) | `web/src/app/navigation/navigation-engine.ts` | — |
| `PF-IFS-0880` | `AppNavigationSubpage` | Interface / Contrat TS | Partagé Interface (Socle Front) | `web/src/app/navigation/navigation-engine.ts` | — |
| `PF-IFS-0881` | `ContentMenuOptions` | Interface / Contrat TS | Partagé Interface (Socle Front) | `web/src/app/navigation/navigation-model.ts` | Navigation system v2 : le même mécanisme de liste verticale sert aux actions de l'accueil ('homeTrigger') et aux sections des autres s… |
| `PF-IFS-0882` | `ContentSection` | Interface / Contrat TS | Partagé Interface (Socle Front) | `web/src/app/navigation/content-section-catalog.ts` | Section → Page → Sous-page → Section de contenu. Les ancres ne déclenchent aucune commande. |
| `PF-IFS-0883` | `GeneratedNavigation` | Interface / Contrat TS | Partagé Interface (Socle Front) | `web/src/app/navigation/navigation-generator.ts` | — |
| `PF-IFS-0884` | `GeneratedNavigationNode` | Interface / Contrat TS | Partagé Interface (Socle Front) | `web/src/app/navigation/navigation-generator.ts` | — |
| `PF-IFS-0885` | `NavigationCatalog` | Interface / Contrat TS | Partagé Interface (Socle Front) | `web/src/app/navigation/navigation.service.ts` | — |
| `PF-IFS-0886` | `NavigationChange` | Interface / Contrat TS | Partagé Interface (Socle Front) | `web/src/app/navigation/navigation-settings-rules.ts` | — |
| `PF-IFS-0887` | `NavigationConfiguration` | Interface / Contrat TS | Partagé Interface (Socle Front) | `web/src/app/navigation/navigation-model.ts` | — |
| `PF-IFS-0888` | `NavigationContext` | Interface / Contrat TS | Partagé Interface (Socle Front) | `web/src/app/navigation/navigation-model.ts` | — |
| `PF-IFS-0889` | `NavigationEntry` | Interface / Contrat TS | Partagé Interface (Socle Front) | `web/src/app/navigation/navigation-model.ts` | — |
| `PF-IFS-0890` | `NavigationFinding` | Interface / Contrat TS | Partagé Interface (Socle Front) | `web/src/app/navigation/navigation-engine.ts` | — |
| `PF-IFS-0891` | `NavigationNode` | Interface / Contrat TS | Partagé Interface (Socle Front) | `web/src/app/navigation/navigation-model.ts` | Un nœud de l'arbre des liens, tel que le site le déclare : sa clé sert aux libellés et à l'ordre de ses enfants. 'fixed' : visible dan… |
| `PF-IFS-0892` | `NavigationSettings` | Interface / Contrat TS | Partagé Interface (Socle Front) | `web/src/app/navigation/navigation-model.ts` | — |
| `PF-IFS-0893` | `NavigationStyle` | Interface / Contrat TS | Partagé Interface (Socle Front) | `web/src/app/navigation/navigation-model.ts` | — |
| `PF-IFS-0894` | `ContentSections.of` | Méthode publique TS | Partagé Interface (Socle Front) | `web/src/app/navigation/content-sections.service.ts` | (path: string) |
| `PF-IFS-0895` | `ContentSections.publish` | Méthode publique TS | Partagé Interface (Socle Front) | `web/src/app/navigation/content-sections.service.ts` | (path: string, sections: ContentSection[]) |
| `PF-IFS-0896` | `NavigationLabel.transform` | Méthode publique TS | Partagé Interface (Socle Front) | `web/src/app/navigation/navigation-ui.ts` | (fallback: string, key: string) |
| `PF-IFS-0897` | `NavigationLivePreview.selectPage` | Méthode publique TS | Partagé Interface (Socle Front) | `web/src/app/navigation/navigation-live-preview.ts` | (path: string) |
| `PF-IFS-0898` | `NavigationLivePreview.selectViewport` | Méthode publique TS | Partagé Interface (Socle Front) | `web/src/app/navigation/navigation-live-preview.ts` | (width: number ¦ null, height: number) |
| `PF-IFS-0899` | `NavigationLivePreview.setHeight` | Méthode publique TS | Partagé Interface (Socle Front) | `web/src/app/navigation/navigation-live-preview.ts` | (height: number ¦ null) |
| `PF-IFS-0900` | `NavigationLivePreview.setWidth` | Méthode publique TS | Partagé Interface (Socle Front) | `web/src/app/navigation/navigation-live-preview.ts` | (width: number ¦ null) |
| `PF-IFS-0901` | `NavigationLivePreview.simulate` | Méthode publique TS | Partagé Interface (Socle Front) | `web/src/app/navigation/navigation-live-preview.ts` | () |
| `PF-IFS-0902` | `NavigationSettingsPage.beforeUnload` | Méthode publique TS | Partagé Interface (Socle Front) | `web/src/app/navigation/navigation-settings.page.ts` | (event: BeforeUnloadEvent) |
| `PF-IFS-0903` | `NavigationSettingsPage.changed` | Méthode publique TS | Partagé Interface (Socle Front) | `web/src/app/navigation/navigation-settings.page.ts` | (node: NavigationNode) |
| `PF-IFS-0904` | `NavigationSettingsPage.changeModule` | Méthode publique TS | Partagé Interface (Socle Front) | `web/src/app/navigation/navigation-settings.page.ts` | (id: string) |
| `PF-IFS-0905` | `NavigationSettingsPage.children` | Méthode publique TS | Partagé Interface (Socle Front) | `web/src/app/navigation/navigation-settings.page.ts` | (parent: NavigationNode) |
| `PF-IFS-0906` | `NavigationSettingsPage.chooseSurface` | Méthode publique TS | Partagé Interface (Socle Front) | `web/src/app/navigation/navigation-settings.page.ts` | (surface: NavigationSurface) |
| `PF-IFS-0907` | `NavigationSettingsPage.copyStyle` | Méthode publique TS | Partagé Interface (Socle Front) | `web/src/app/navigation/navigation-settings.page.ts` | () |
| `PF-IFS-0908` | `NavigationSettingsPage.discard` | Méthode publique TS | Partagé Interface (Socle Front) | `web/src/app/navigation/navigation-settings.page.ts` | () |
| `PF-IFS-0909` | `NavigationSettingsPage.displayNode` | Méthode publique TS | Partagé Interface (Socle Front) | `web/src/app/navigation/navigation-settings.page.ts` | (node: NavigationNode) |
| `PF-IFS-0910` | `NavigationSettingsPage.drop` | Méthode publique TS | Partagé Interface (Socle Front) | `web/src/app/navigation/navigation-settings.page.ts` | (parent: NavigationNode, event: CdkDragDrop<unknown>) |
| `PF-IFS-0911` | `NavigationSettingsPage.expandAll` | Méthode publique TS | Partagé Interface (Socle Front) | `web/src/app/navigation/navigation-settings.page.ts` | (folded: boolean) |
| `PF-IFS-0912` | `NavigationSettingsPage.exportBpm` | Méthode publique TS | Partagé Interface (Socle Front) | `web/src/app/navigation/navigation-settings.page.ts` | () |
| `PF-IFS-0913` | `NavigationSettingsPage.fold` | Méthode publique TS | Partagé Interface (Socle Front) | `web/src/app/navigation/navigation-settings.page.ts` | (part: NavigationNode, folded: boolean) |
| `PF-IFS-0914` | `NavigationSettingsPage.folded` | Méthode publique TS | Partagé Interface (Socle Front) | `web/src/app/navigation/navigation-settings.page.ts` | Un niveau replié libère la place pour déplacer ses voisins ; la recherche déplie tout. |
| `PF-IFS-0915` | `NavigationSettingsPage.gripId` | Méthode publique TS | Partagé Interface (Socle Front) | `web/src/app/navigation/navigation-settings.page.ts` | (parent: NavigationNode, node: NavigationNode) |
| `PF-IFS-0916` | `NavigationSettingsPage.inherited` | Méthode publique TS | Partagé Interface (Socle Front) | `web/src/app/navigation/navigation-settings.page.ts` | (level: NavigationLevel) |
| `PF-IFS-0917` | `NavigationSettingsPage.levelLabel` | Méthode publique TS | Partagé Interface (Socle Front) | `web/src/app/navigation/navigation-settings.page.ts` | () |
| `PF-IFS-0918` | `NavigationSettingsPage.movable` | Méthode publique TS | Partagé Interface (Socle Front) | `web/src/app/navigation/navigation-settings.page.ts` | (parent: NavigationNode) |
| `PF-IFS-0919` | `NavigationSettingsPage.nodeKind` | Méthode publique TS | Partagé Interface (Socle Front) | `web/src/app/navigation/navigation-settings.page.ts` | (node: NavigationNode) |
| `PF-IFS-0920` | `NavigationSettingsPage.opened` | Méthode publique TS | Partagé Interface (Socle Front) | `web/src/app/navigation/navigation-settings.page.ts` | (key: string) |
| `PF-IFS-0921` | `NavigationSettingsPage.pasteStyle` | Méthode publique TS | Partagé Interface (Socle Front) | `web/src/app/navigation/navigation-settings.page.ts` | () |
| `PF-IFS-0922` | `NavigationSettingsPage.preset` | Méthode publique TS | Partagé Interface (Socle Front) | `web/src/app/navigation/navigation-settings.page.ts` | (kind: 'compact' ¦ 'comfortable' ¦ 'contrast') |
| `PF-IFS-0923` | `NavigationSettingsPage.preview` | Méthode publique TS | Partagé Interface (Socle Front) | `web/src/app/navigation/navigation-settings.page.ts` | (level: NavigationLevel) |
| `PF-IFS-0924` | `NavigationSettingsPage.resetLevel` | Méthode publique TS | Partagé Interface (Socle Front) | `web/src/app/navigation/navigation-settings.page.ts` | () |
| `PF-IFS-0925` | `NavigationSettingsPage.resetOrder` | Méthode publique TS | Partagé Interface (Socle Front) | `web/src/app/navigation/navigation-settings.page.ts` | () |
| `PF-IFS-0926` | `NavigationSettingsPage.resetRelations` | Méthode publique TS | Partagé Interface (Socle Front) | `web/src/app/navigation/navigation-settings.page.ts` | () |
| `PF-IFS-0927` | `NavigationSettingsPage.resetScope` | Méthode publique TS | Partagé Interface (Socle Front) | `web/src/app/navigation/navigation-settings.page.ts` | () |
| `PF-IFS-0928` | `NavigationSettingsPage.resetSurface` | Méthode publique TS | Partagé Interface (Socle Front) | `web/src/app/navigation/navigation-settings.page.ts` | () |
| `PF-IFS-0929` | `NavigationSettingsPage.revisionValue` | Méthode publique TS | Partagé Interface (Socle Front) | `web/src/app/navigation/navigation-settings.page.ts` | (key: string, draft: boolean) |
| `PF-IFS-0930` | `NavigationSettingsPage.sampleStyle` | Méthode publique TS | Partagé Interface (Socle Front) | `web/src/app/navigation/navigation-settings.page.ts` | (state: string) |
| `PF-IFS-0931` | `NavigationSettingsPage.save` | Méthode publique TS | Partagé Interface (Socle Front) | `web/src/app/navigation/navigation-settings.page.ts` | () |
| `PF-IFS-0932` | `NavigationSettingsPage.selectNode` | Méthode publique TS | Partagé Interface (Socle Front) | `web/src/app/navigation/navigation-settings.page.ts` | (node: NavigationNode) |
| `PF-IFS-0933` | `NavigationSettingsPage.setHome` | Méthode publique TS | Partagé Interface (Socle Front) | `web/src/app/navigation/navigation-settings.page.ts` | (home: string) |
| `PF-IFS-0934` | `NavigationSettingsPage.setLabel` | Méthode publique TS | Partagé Interface (Socle Front) | `web/src/app/navigation/navigation-settings.page.ts` | (key: string, input: string) |
| `PF-IFS-0935` | `NavigationSettingsPage.setMenu` | Méthode publique TS | Partagé Interface (Socle Front) | `web/src/app/navigation/navigation-settings.page.ts` | (key: keyof ContentMenuOptions, value: string ¦ number ¦ null) |
| `PF-IFS-0936` | `NavigationSettingsPage.setParent` | Méthode publique TS | Partagé Interface (Socle Front) | `web/src/app/navigation/navigation-settings.page.ts` | (parent: string) |
| `PF-IFS-0937` | `NavigationSettingsPage.setStyle` | Méthode publique TS | Partagé Interface (Socle Front) | `web/src/app/navigation/navigation-settings.page.ts` | (level: NavigationLevel, key: keyof NavigationStyle, input: string ¦ number ¦ null) |
| `PF-IFS-0938` | `NavigationSettingsPage.setSurface` | Méthode publique TS | Partagé Interface (Socle Front) | `web/src/app/navigation/navigation-settings.page.ts` | (surface: NavigationSurface, enabled: boolean) |
| `PF-IFS-0939` | `NavigationSettingsPage.size` | Méthode publique TS | Partagé Interface (Socle Front) | `web/src/app/navigation/navigation-settings.page.ts` | (node: NavigationNode) |
| `PF-IFS-0940` | `NavigationSettingsPage.step` | Méthode publique TS | Partagé Interface (Socle Front) | `web/src/app/navigation/navigation-settings.page.ts` | (parent: NavigationNode, node: NavigationNode, index: number, delta: number, event?: Event) |
| `PF-IFS-0941` | `NavigationSettingsPage.style` | Méthode publique TS | Partagé Interface (Socle Front) | `web/src/app/navigation/navigation-settings.page.ts` | (level: NavigationLevel) |
| `PF-IFS-0942` | `NavigationSettingsPage.surfaceLabel` | Méthode publique TS | Partagé Interface (Socle Front) | `web/src/app/navigation/navigation-settings.page.ts` | (surface: NavigationSurface) |
| `PF-IFS-0943` | `NavigationSettingsPage.toggled` | Méthode publique TS | Partagé Interface (Socle Front) | `web/src/app/navigation/navigation-settings.page.ts` | (key: string, event: Event) |
| `PF-IFS-0944` | `NavigationSettingsPage.toggleNode` | Méthode publique TS | Partagé Interface (Socle Front) | `web/src/app/navigation/navigation-settings.page.ts` | (node: NavigationNode) |
| `PF-IFS-0945` | `NavigationSettingsPage.undo` | Méthode publique TS | Partagé Interface (Socle Front) | `web/src/app/navigation/navigation-settings.page.ts` | () |
| `PF-IFS-0946` | `NavigationSystem.label` | Méthode publique TS | Partagé Interface (Socle Front) | `web/src/app/navigation/navigation.service.ts` | (key: string, fallback: string, url: string) |
| `PF-IFS-0947` | `NavigationSystem.navigationOf` | Méthode publique TS | Partagé Interface (Socle Front) | `web/src/app/navigation/navigation.service.ts` | La navigation de l'interface 'id' (sections, pages, sous-pages), telle que le moteur la sert ; null si inconnue. |
| `PF-IFS-0948` | `NavigationSystem.reload` | Méthode publique TS | Partagé Interface (Socle Front) | `web/src/app/navigation/navigation.service.ts` | () |
| `PF-IFS-0949` | `NavigationSystem.save` | Méthode publique TS | Partagé Interface (Socle Front) | `web/src/app/navigation/navigation.service.ts` | (value: NavigationConfiguration) |
| `PF-IFS-0950` | `ResponsiveNavigationDirective.close` | Méthode publique TS | Partagé Interface (Socle Front) | `web/src/app/navigation/responsive-navigation.ts` | () |
| `PF-IFS-0951` | `ResponsiveNavigationDirective.onToggle` | Méthode publique TS | Partagé Interface (Socle Front) | `web/src/app/navigation/responsive-navigation.ts` | (event: Event) |
| `PF-IFS-0952` | `UsersOnboarding.submit` | Méthode publique TS | Partagé Interface (Socle Front) | `web/src/app/users/onboarding.ts` | () |
| `PF-IFS-0953` | `NavigationLabel` | Pipe Angular | Partagé Interface (Socle Front) | `web/src/app/navigation/navigation-ui.ts` | pipe="navigationLabel" — — |
| `PF-IFS-0954` | `ContentSections` | Service / Store Angular | Partagé Interface (Socle Front) | `web/src/app/navigation/content-sections.service.ts` | providedIn: root — — |
| `PF-IFS-0955` | `NavigationSystem` | Service / Store Angular | Partagé Interface (Socle Front) | `web/src/app/navigation/navigation.service.ts` | providedIn: root — — |
| `PF-IFS-0956` | `NavigationKind` | Type TS | Partagé Interface (Socle Front) | `web/src/app/navigation/navigation-generator.ts` | — |
| `PF-IFS-0957` | `NavigationLevel` | Type TS | Partagé Interface (Socle Front) | `web/src/app/navigation/navigation-model.ts` | — |
| `PF-IFS-0958` | `NavigationOrder` | Type TS | Partagé Interface (Socle Front) | `web/src/app/navigation/navigation-model.ts` | L'ordre des liens : pour chaque parent (clé du nœud), ses enfants dans l'ordre voulu. Vaut pour tout le site. |
| `PF-IFS-0959` | `NavigationRule` | Type TS | Partagé Interface (Socle Front) | `web/src/app/navigation/navigation-engine.ts` | — |
| `PF-IFS-0960` | `NavigationSurface` | Type TS | Partagé Interface (Socle Front) | `web/src/app/navigation/navigation-model.ts` | — |

### 3.8 Inspecteur Object Management & Vues Middlewares (22)

| Clé Pivot | Nom de l’objet / fonction | Nature | Portée & Réutilisation | Fichier code / SQL | Signature / Rôle |
| :--- | :--- | :--- | :--- | :--- | :--- |
| `PF-IFS-0961` | `BudgetTest` | Composant Angular | Partagé Interface (Socle Front) | `web/src/app/middleware/budget-test.ts` | selector="app-budget-test" — — |
| `PF-IFS-0962` | `CycleTest` | Composant Angular | Partagé Interface (Socle Front) | `web/src/app/middleware/cycle-test.ts` | selector="app-cycle-test" — — |
| `PF-IFS-0963` | `ObjectManagement` | Composant Angular | Partagé Interface (Socle Front) | `web/src/app/object-management/object-management.ts` | selector="app-object-management" — — |
| `PF-IFS-0964` | `PatrimoineTest` | Composant Angular | Partagé Interface (Socle Front) | `web/src/app/middleware/patrimoine-test.ts` | selector="app-patrimoine-test" — — |
| `PF-IFS-0965` | `BudgetTest.create` | Méthode publique TS | Partagé Interface (Socle Front) | `web/src/app/middleware/budget-test.ts` | () |
| `PF-IFS-0966` | `BudgetTest.load` | Méthode publique TS | Partagé Interface (Socle Front) | `web/src/app/middleware/budget-test.ts` | () |
| `PF-IFS-0967` | `BudgetTest.patch` | Méthode publique TS | Partagé Interface (Socle Front) | `web/src/app/middleware/budget-test.ts` | (p: Partial<OperationForm>) |
| `PF-IFS-0968` | `BudgetTest.realize` | Méthode publique TS | Partagé Interface (Socle Front) | `web/src/app/middleware/budget-test.ts` | (o: Operation) |
| `PF-IFS-0969` | `BudgetTest.select` | Méthode publique TS | Partagé Interface (Socle Front) | `web/src/app/middleware/budget-test.ts` | (id: string) |
| `PF-IFS-0970` | `BudgetTest.startRealize` | Méthode publique TS | Partagé Interface (Socle Front) | `web/src/app/middleware/budget-test.ts` | (o: Operation) |
| `PF-IFS-0971` | `CycleTest.load` | Méthode publique TS | Partagé Interface (Socle Front) | `web/src/app/middleware/cycle-test.ts` | () |
| `PF-IFS-0972` | `ObjectManagement.closeInspect` | Méthode publique TS | Partagé Interface (Socle Front) | `web/src/app/object-management/object-management.ts` | () |
| `PF-IFS-0973` | `ObjectManagement.downloadJson` | Méthode publique TS | Partagé Interface (Socle Front) | `web/src/app/object-management/object-management.ts` | Télécharge l'export de débogage du périmètre courant (relu à l'instant du clic). |
| `PF-IFS-0974` | `ObjectManagement.load` | Méthode publique TS | Partagé Interface (Socle Front) | `web/src/app/object-management/object-management.ts` | () |
| `PF-IFS-0975` | `ObjectManagement.loadInventory` | Méthode publique TS | Partagé Interface (Socle Front) | `web/src/app/object-management/object-management.ts` | () |
| `PF-IFS-0976` | `ObjectManagement.onEscape` | Méthode publique TS | Partagé Interface (Socle Front) | `web/src/app/object-management/object-management.ts` | () |
| `PF-IFS-0977` | `ObjectManagement.openInspect` | Méthode publique TS | Partagé Interface (Socle Front) | `web/src/app/object-management/object-management.ts` | (id: string) |
| `PF-IFS-0978` | `ObjectManagement.setScope` | Méthode publique TS | Partagé Interface (Socle Front) | `web/src/app/object-management/object-management.ts` | (s: string) |
| `PF-IFS-0979` | `PatrimoineTest.fill` | Méthode publique TS | Partagé Interface (Socle Front) | `web/src/app/middleware/patrimoine-test.ts` | (d: PatrimoineRead) |
| `PF-IFS-0980` | `PatrimoineTest.load` | Méthode publique TS | Partagé Interface (Socle Front) | `web/src/app/middleware/patrimoine-test.ts` | () |
| `PF-IFS-0981` | `PatrimoineTest.reloadKeepingInput` | Méthode publique TS | Partagé Interface (Socle Front) | `web/src/app/middleware/patrimoine-test.ts` | Relit la version actuelle sans écraser la saisie (nouvelle base pour expectedRevision). |
| `PF-IFS-0982` | `PatrimoineTest.save` | Méthode publique TS | Partagé Interface (Socle Front) | `web/src/app/middleware/patrimoine-test.ts` | (d: PatrimoineRead) |

### 3.9 Sections & Modules Front Socle (Calendar, Projects, Tasks, Sections) (428)

| Clé Pivot | Nom de l’objet / fonction | Nature | Portée & Réutilisation | Fichier code / SQL | Signature / Rôle |
| :--- | :--- | :--- | :--- | :--- | :--- |
| `PF-IFS-0983` | `CalendarAppearance` | Classe TypeScript | Partagé Interface (Socle Front) | `web/src/app/calendar/calendar-appearance.ts` | — |
| `PF-IFS-0984` | `CalendarChoices` | Classe TypeScript | Partagé Interface (Socle Front) | `web/src/app/calendar/calendar-choices.ts` | — |
| `PF-IFS-0985` | `CalendarFormatEditor` | Classe TypeScript | Partagé Interface (Socle Front) | `web/src/app/calendar/calendar-format-editor.ts` | — |
| `PF-IFS-0986` | `CalendarHighlights` | Classe TypeScript | Partagé Interface (Socle Front) | `web/src/app/calendar/calendar-highlights.ts` | — |
| `PF-IFS-0987` | `CalendarPeekPanel` | Classe TypeScript | Partagé Interface (Socle Front) | `web/src/app/calendar/calendar-peek-panel.ts` | — |
| `PF-IFS-0988` | `CalendarPeriodState` | Classe TypeScript | Partagé Interface (Socle Front) | `web/src/app/calendar/calendar-period-state.ts` | — |
| `PF-IFS-0989` | `CalendarPlanner` | Classe TypeScript | Partagé Interface (Socle Front) | `web/src/app/calendar/calendar-planner.ts` | — |
| `PF-IFS-0990` | `CalendarReading` | Classe TypeScript | Partagé Interface (Socle Front) | `web/src/app/calendar/calendar-reading.ts` | — |
| `PF-IFS-0991` | `CalendarSettingsPanel` | Classe TypeScript | Partagé Interface (Socle Front) | `web/src/app/calendar/calendar-settings-panel.ts` | À créer dans un contexte d'injection (champ du composant) : l'ouverture à l'arrivée est un effet. |
| `PF-IFS-0992` | `MonthPeek` | Classe TypeScript | Partagé Interface (Socle Front) | `web/src/app/calendar/calendar-peeks.ts` | — |
| `PF-IFS-0993` | `YearPeek` | Classe TypeScript | Partagé Interface (Socle Front) | `web/src/app/calendar/calendar-peeks.ts` | — |
| `PF-IFS-0994` | `BudgetAccueilPage` | Composant Angular | Partagé Interface (Socle Front) | `web/src/app/sections/budget/application/accueil.page.ts` | selector="budget-accueil" — — |
| `PF-IFS-0995` | `CalendarAgenda` | Composant Angular | Partagé Interface (Socle Front) | `web/src/app/calendar/calendar-agenda.ts` | selector="rjs-calendar-agenda" — — |
| `PF-IFS-0996` | `CalendarComponent` | Composant Angular | Partagé Interface (Socle Front) | `web/src/app/calendar/calendar.component.ts` | selector="rjs-calendar" — — |
| `PF-IFS-0997` | `CalendarDayPeek` | Composant Angular | Partagé Interface (Socle Front) | `web/src/app/calendar/calendar-day-peek.ts` | selector="rjs-calendar-day-peek" — — |
| `PF-IFS-0998` | `CalendarMonthGrid` | Composant Angular | Partagé Interface (Socle Front) | `web/src/app/calendar/calendar-month-grid.ts` | selector="rjs-calendar-month-grid" — — |
| `PF-IFS-0999` | `CalendarPage` | Composant Angular | Partagé Interface (Socle Front) | `web/src/app/calendar/calendar.page.ts` | selector="app-calendar-page" — — |
| `PF-IFS-1000` | `CalendarPersonalization` | Composant Angular | Partagé Interface (Socle Front) | `web/src/app/calendar/calendar-personalization.ts` | selector="rjs-calendar-personalization" — — |
| `PF-IFS-1001` | `CalendarSettings` | Composant Angular | Partagé Interface (Socle Front) | `web/src/app/calendar/calendar-settings.ts` | selector="rjs-calendar-settings" — — |
| `PF-IFS-1002` | `CalendarSettingsEditorComponent` | Composant Angular | Partagé Interface (Socle Front) | `web/src/app/calendar/calendar-settings-editor.component.ts` | selector="rjs-calendar-settings-editor" — — |
| `PF-IFS-1003` | `CalendarSpaceComponent` | Composant Angular | Partagé Interface (Socle Front) | `web/src/app/calendar/calendar-space.component.ts` | selector="rjs-calendar-space" — — |
| `PF-IFS-1004` | `CalendarToolbar` | Composant Angular | Partagé Interface (Socle Front) | `web/src/app/calendar/calendar-toolbar.ts` | selector="rjs-calendar-toolbar" — — |
| `PF-IFS-1005` | `CalendarYearGrid` | Composant Angular | Partagé Interface (Socle Front) | `web/src/app/calendar/calendar-year-grid.ts` | selector="rjs-calendar-year-grid" — — |
| `PF-IFS-1006` | `CyclesAccueilPage` | Composant Angular | Partagé Interface (Socle Front) | `web/src/app/sections/cycles/application/accueil.page.ts` | selector="cycles-accueil" — — |
| `PF-IFS-1007` | `FormStatusComponent` | Composant Angular | Partagé Interface (Socle Front) | `web/src/app/projects/workspace-parts.ts` | selector="rjs-form-status" — — |
| `PF-IFS-1008` | `ItemBoardToolsComponent` | Composant Angular | Partagé Interface (Socle Front) | `web/src/app/projects/workspace-parts.ts` | selector="rjs-item-board-tools" — — |
| `PF-IFS-1009` | `ItemSummaryComponent` | Composant Angular | Partagé Interface (Socle Front) | `web/src/app/projects/workspace-parts.ts` | selector="rjs-item-summary" — — |
| `PF-IFS-1010` | `MiniCalendarComponent` | Composant Angular | Partagé Interface (Socle Front) | `web/src/app/calendar/mini-calendar.ts` | selector="rjs-mini-calendar" — — |
| `PF-IFS-1011` | `PatrimoineAccueilPage` | Composant Angular | Partagé Interface (Socle Front) | `web/src/app/sections/patrimoine/application/accueil.page.ts` | selector="patrimoine-accueil" — — |
| `PF-IFS-1012` | `ProjectDetailPage` | Composant Angular | Partagé Interface (Socle Front) | `web/src/app/projects/project-detail.ts` | selector="app-project-detail" — — |
| `PF-IFS-1013` | `ProjectFilterComponent` | Composant Angular | Partagé Interface (Socle Front) | `web/src/app/projects/workspace-parts.ts` | selector="rjs-project-filter" — — |
| `PF-IFS-1014` | `ProjectForm` | Composant Angular | Partagé Interface (Socle Front) | `web/src/app/projects/project-form.ts` | selector="app-project-form" — — |
| `PF-IFS-1015` | `ProjectsBoard` | Composant Angular | Partagé Interface (Socle Front) | `web/src/app/projects/projects-board.ts` | selector="app-projects-board" — — |
| `PF-IFS-1016` | `ProjetsGestionProjetPage` | Composant Angular | Partagé Interface (Socle Front) | `web/src/app/sections/projets/application/gestion-projet.page.ts` | selector="projets-gestion-projet" — — |
| `PF-IFS-1017` | `ProjetsPilotagePage` | Composant Angular | Partagé Interface (Socle Front) | `web/src/app/sections/projets/application/pilotage.page.ts` | selector="projets-pilotage" — — |
| `PF-IFS-1018` | `ProjetsRegistre` | Composant Angular | Partagé Interface (Socle Front) | `web/src/app/sections/projets/application/registre-projet.ts` | selector="projets-registre" — — |
| `PF-IFS-1019` | `QuotidienAccueilPage` | Composant Angular | Partagé Interface (Socle Front) | `web/src/app/sections/quotidien/application/accueil.page.ts` | selector="quotidien-accueil" — — |
| `PF-IFS-1020` | `TaskForm` | Composant Angular | Partagé Interface (Socle Front) | `web/src/app/tasks/task-form.ts` | selector="app-task-form" — — |
| `PF-IFS-1021` | `TasksBoard` | Composant Angular | Partagé Interface (Socle Front) | `web/src/app/tasks/tasks-board.ts` | selector="app-tasks-board" — — |
| `PF-IFS-1022` | `APPLICATION` | Constante / Déclaration TS | Partagé Interface (Socle Front) | `web/src/app/sections/projets/fonctionnalites/dossiers.ts` | Fonctionnalités Mes projets · dossiers PRINCE2 (données de l'application autonome, tables AA_MP_…). Le dossier d'un projet du noyau et… |
| `PF-IFS-1023` | `APPLICATIONS_INSCRITES` | Constante / Déclaration TS | Partagé Interface (Socle Front) | `web/src/app/sections/inscriptions.ts` | Registre des applications autonomes inscrites dans le site : une ligne par application (de section ou hybride). Ce fichier appartient … |
| `PF-IFS-1024` | `ARROW_STEPS` | Constante / Déclaration TS | Partagé Interface (Socle Front) | `web/src/app/calendar/calendar-grid-keys.ts` | Pas de déplacement d'une flèche du clavier, en jours (une ligne de la grille = 7 jours). |
| `PF-IFS-1025` | `BOARD_COLUMNS` | Constante / Déclaration TS | Partagé Interface (Socle Front) | `web/src/app/sections/projets/fonctionnalites/portfolio.ts` | — |
| `PF-IFS-1026` | `BUDGET_D_ORIGINE` | Constante / Déclaration TS | Partagé Interface (Socle Front) | `web/src/app/sections/budget/fonctionnalites/entree.ts` | Constantes de Mon budget à l'origine (réglables dans Réglages › Paramètres du site, aa.budget.*). |
| `PF-IFS-1027` | `BUILT_IN_DESIGNS` | Constante / Déclaration TS | Partagé Interface (Socle Front) | `web/src/app/calendar/presentation/calendar-design.ts` | — |
| `PF-IFS-1028` | `BUILT_IN_EFFECTS` | Constante / Déclaration TS | Partagé Interface (Socle Front) | `web/src/app/calendar/presentation/calendar-effects.ts` | — |
| `PF-IFS-1029` | `CALENDAR` | Constante / Déclaration TS | Partagé Interface (Socle Front) | `web/src/app/calendar/calendar-personalization.ts` | Le calendrier qui porte l'encadré : il se fournit lui-même, l'encadré lit son état et appelle ses gestes publics. |
| `PF-IFS-1030` | `CALENDAR_DESIGNS` | Constante / Déclaration TS | Partagé Interface (Socle Front) | `web/src/app/calendar/presentation/calendar-design.ts` | Designs ajoutés par le site (en plus de ceux du module). |
| `PF-IFS-1031` | `CALENDAR_EFFECTS` | Constante / Déclaration TS | Partagé Interface (Socle Front) | `web/src/app/calendar/presentation/calendar-effects.ts` | Effets ajoutés par le site (en plus de ceux du module). |
| `PF-IFS-1032` | `CALENDAR_LAYOUT_EVENT` | Constante / Déclaration TS | Partagé Interface (Socle Front) | `web/src/app/calendar/calendar.page.ts` | Événement DOM émis par la page quand la hauteur de son bloc « outils + grille » change : l'hôte peut aligner ses propres colonnes dess… |
| `PF-IFS-1033` | `COLLECTIONS` | Constante / Déclaration TS | Partagé Interface (Socle Front) | `web/src/app/sections/projets/fonctionnalites/dossiers.ts` | — |
| `PF-IFS-1034` | `countedFlows` | Constante / Déclaration TS | Partagé Interface (Socle Front) | `web/src/app/calendar/calendar-model.ts` | Flux d'une liste de repères qui comptent dans un total : un montant et un sens, sans ceux que leur source met hors totaux. |
| `PF-IFS-1035` | `CYCLES_D_ORIGINE` | Constante / Déclaration TS | Partagé Interface (Socle Front) | `web/src/app/sections/cycles/fonctionnalites/entree.ts` | Réglages d'origine de Mes cycles (son donnees.json) ; Réglages › Paramètres du site les remplace. |
| `PF-IFS-1036` | `dayNeedsAttention` | Constante / Déclaration TS | Partagé Interface (Socle Front) | `web/src/app/calendar/calendar-day-summary.ts` | Une journée demande de l'attention : un repère en retard, ou cinq repères à faire au moins. |
| `PF-IFS-1037` | `daysBetween` | Constante / Déclaration TS | Partagé Interface (Socle Front) | `web/src/app/sections/projets/fonctionnalites/portfolio.ts` | — |
| `PF-IFS-1038` | `DESIGN_TOKENS` | Constante / Déclaration TS | Partagé Interface (Socle Front) | `web/src/app/calendar/presentation/calendar-design.ts` | Jetons de design lus par la peau du module, avec leur rôle. |
| `PF-IFS-1039` | `designVariable` | Constante / Déclaration TS | Partagé Interface (Socle Front) | `web/src/app/calendar/presentation/calendar-design.ts` | Nom de la variable CSS d'un jeton : 'surfaceAlt' → '--cal-d-surface-alt'. |
| `PF-IFS-1040` | `EFFECT_PARAMETERS` | Constante / Déclaration TS | Partagé Interface (Socle Front) | `web/src/app/calendar/presentation/calendar-effects.ts` | Réglages qu'un effet peut exposer ; chacun alimente une variable lue par les primitives. |
| `PF-IFS-1041` | `ENTER_PRIMITIVES` | Constante / Déclaration TS | Partagé Interface (Socle Front) | `web/src/app/calendar/presentation/calendar-effects.ts` | aperçu d'un jour, passage d'une période à l'autre). Elle ne touche à aucune couleur ni forme : le design est une couche à part ('calen… |
| `PF-IFS-1042` | `FALLBACK_FORMAT` | Constante / Déclaration TS | Partagé Interface (Socle Front) | `web/src/app/calendar/calendar-formats.ts` | Format de repli quand un service plus ancien ne rend pas ses formats. |
| `PF-IFS-1043` | `FONDU_EFFECT` | Constante / Déclaration TS | Partagé Interface (Socle Front) | `web/src/app/calendar/presentation/calendar-effects.ts` | « Fondu fluide » — proposition du module, et exemple de définition pour les sites : fondu d'entrée avec une légère montée, en cascade … |
| `PF-IFS-1044` | `FORMAT_FIELDS` | Constante / Déclaration TS | Partagé Interface (Socle Front) | `web/src/app/calendar/calendar-formats.ts` | — |
| `PF-IFS-1045` | `formatShortAmount` | Constante / Déclaration TS | Partagé Interface (Socle Front) | `web/src/app/calendar/calendar-model.ts` | Montant signé arrondi et sans devise, pour une case étroite : le montant exact reste au survol et dans la liste. |
| `PF-IFS-1046` | `HEALTH` | Constante / Déclaration TS | Partagé Interface (Socle Front) | `web/src/app/sections/projets/application/libelles.ts` | — |
| `PF-IFS-1047` | `HEALTH_LABEL` | Constante / Déclaration TS | Partagé Interface (Socle Front) | `web/src/app/sections/projets/fonctionnalites/portfolio.ts` | Santé d'un projet, en clair : liste de l'application, réglable dans Réglages › Formats et listes. |
| `PF-IFS-1048` | `HORIZON_DESIGN` | Constante / Déclaration TS | Partagé Interface (Socle Front) | `web/src/app/calendar/presentation/calendar-design.ts` | « Horizon » — proposition du module, et exemple de définition pour les sites : une application soignée, d'allure avancée et sobre. Sur… |
| `PF-IFS-1049` | `hoursEn` | Constante / Déclaration TS | Partagé Interface (Socle Front) | `web/src/app/sections/projets/application/libelles.ts` | « 4.5 h » ; un tiret sans valeur. |
| `PF-IFS-1050` | `HOVER_PRIMITIVES` | Constante / Déclaration TS | Partagé Interface (Socle Front) | `web/src/app/calendar/presentation/calendar-effects.ts` | — |
| `PF-IFS-1051` | `IMMOBILE_EFFECT` | Constante / Déclaration TS | Partagé Interface (Socle Front) | `web/src/app/calendar/presentation/calendar-effects.ts` | Aucune animation : utile à la lecture continue, et pour qui préfère un écran immobile. |
| `PF-IFS-1052` | `INSCRIPTION` | Constante / Déclaration TS | Partagé Interface (Socle Front) | `web/src/app/sections/budget/application/inscription.ts` | Inscription de l'application autonome Mon budget (squelette). Pas encore de page dans le site : l'application vit dans son espace prop… |
| `PF-IFS-1053` | `INSCRIPTION` | Constante / Déclaration TS | Partagé Interface (Socle Front) | `web/src/app/sections/cycles/application/inscription.ts` | Inscription de l'application autonome Mes cycles (squelette). Pas encore de page dans le site : l'application vit dans son espace prop… |
| `PF-IFS-1054` | `INSCRIPTION` | Constante / Déclaration TS | Partagé Interface (Socle Front) | `web/src/app/sections/patrimoine/application/inscription.ts` | Inscription de l'application autonome Mon patrimoine (squelette). Pas encore de page dans le site : l'application vit dans son espace … |
| `PF-IFS-1055` | `INSCRIPTION` | Constante / Déclaration TS | Partagé Interface (Socle Front) | `web/src/app/sections/projets/application/inscription.ts` | Inscription de l'application autonome Mes projets dans le site : ses pages (après les pages du socle, l'entrée de la section reste « P… |
| `PF-IFS-1056` | `INSCRIPTION` | Constante / Déclaration TS | Partagé Interface (Socle Front) | `web/src/app/sections/quotidien/application/inscription.ts` | Inscription de l'application autonome Mon quotidien (squelette). Pas encore de page dans le site : l'application vit dans son espace p… |
| `PF-IFS-1057` | `isWorkProject` | Constante / Déclaration TS | Partagé Interface (Socle Front) | `web/src/app/sections/projets/fonctionnalites/portfolio.ts` | Le projet principal (« Projet de vie », racine du budget de vie et du patrimoine) n'est pas un projet à mener : le portefeuille ne mon… |
| `PF-IFS-1058` | `LAYOUT_LABELS` | Constante / Déclaration TS | Partagé Interface (Socle Front) | `web/src/app/calendar/calendar-formats.ts` | Formats d'affichage des événements. Le service livre les formats « Standard », « Compact » et « Détaillé », la configuration peut en a… |
| `PF-IFS-1059` | `LAYOUTS` | Constante / Déclaration TS | Partagé Interface (Socle Front) | `web/src/app/calendar/calendar-formats.ts` | Les dispositions, dans leur ordre d'origine (les clés ne changent pas ; l'ordre réglé vaut pour l'affichage). |
| `PF-IFS-1060` | `LEAVE_PRIMITIVES` | Constante / Déclaration TS | Partagé Interface (Socle Front) | `web/src/app/calendar/presentation/calendar-effects.ts` | — |
| `PF-IFS-1061` | `livrable` | Constante / Déclaration TS | Partagé Interface (Socle Front) | `web/src/app/sections/projets/fonctionnalites/prince2.ts` | — |
| `PF-IFS-1062` | `livrablesDuProcessus` | Constante / Déclaration TS | Partagé Interface (Socle Front) | `web/src/app/sections/projets/fonctionnalites/prince2.ts` | — |
| `PF-IFS-1063` | `loadCalendarPage` | Constante / Déclaration TS | Partagé Interface (Socle Front) | `web/src/app/calendar/calendar.route.ts` | La page calendrier : ses styles font partie de la feuille globale du site ('styles.scss'). |
| `PF-IFS-1064` | `localToday` | Constante / Déclaration TS | Partagé Interface (Socle Front) | `web/src/app/sections/projets/fonctionnalites/portfolio.ts` | — |
| `PF-IFS-1065` | `MARKER_LABEL` | Constante / Déclaration TS | Partagé Interface (Socle Front) | `web/src/app/calendar/calendar-model.ts` | — |
| `PF-IFS-1066` | `MARKER_SYMBOL` | Constante / Déclaration TS | Partagé Interface (Socle Front) | `web/src/app/calendar/calendar-model.ts` | — |
| `PF-IFS-1067` | `ORIGINES` | Constante / Déclaration TS | Partagé Interface (Socle Front) | `web/src/app/sections/projets/application/libelles.ts` | Valeurs d'origine des listes anglaises de l'application (listes du donnees.json, vérifiées par un test). |
| `PF-IFS-1068` | `PARAM_VIEW` | Constante / Déclaration TS | Partagé Interface (Socle Front) | `web/src/app/calendar/calendar-view.helpers.ts` | — |
| `PF-IFS-1069` | `PATRIMOINE_D_ORIGINE` | Constante / Déclaration TS | Partagé Interface (Socle Front) | `web/src/app/sections/patrimoine/fonctionnalites/entree.ts` | Constantes de Patrimoine à l'origine (réglables dans Réglages › Paramètres du site, aa.patrimoine.*). |
| `PF-IFS-1070` | `PERIOD_PRIMITIVES` | Constante / Déclaration TS | Partagé Interface (Socle Front) | `web/src/app/calendar/presentation/calendar-effects.ts` | — |
| `PF-IFS-1071` | `PILOTAGE_D_ORIGINE` | Constante / Déclaration TS | Partagé Interface (Socle Front) | `web/src/app/sections/projets/fonctionnalites/portfolio.ts` | Valeurs d'origine des paramètres (celles du donnees.json de Mes projets, vérifiées par un test). |
| `PF-IFS-1072` | `plural` | Constante / Déclaration TS | Partagé Interface (Socle Front) | `web/src/app/sections/projets/application/libelles.ts` | « 3 tasks », « 1 task ». |
| `PF-IFS-1073` | `PRINCE2_LIVRABLES` | Constante / Déclaration TS | Partagé Interface (Socle Front) | `web/src/app/sections/projets/fonctionnalites/prince2.ts` | Les produits de management de PRINCE2 (noms seulement). |
| `PF-IFS-1074` | `PRINCE2_PROCESSUS` | Constante / Déclaration TS | Partagé Interface (Socle Front) | `web/src/app/sections/projets/fonctionnalites/prince2.ts` | Les 7 processus, dans l'ordre de la séquence. Diriger le projet couvre tout le projet, du lancement à la clôture. |
| `PF-IFS-1075` | `PRINCE2_THEMES` | Constante / Déclaration TS | Partagé Interface (Socle Front) | `web/src/app/sections/projets/fonctionnalites/prince2.ts` | Les 7 thèmes : ce qu'il faut traiter tout au long du projet. |
| `PF-IFS-1076` | `PRIORITY` | Constante / Déclaration TS | Partagé Interface (Socle Front) | `web/src/app/sections/projets/application/libelles.ts` | — |
| `PF-IFS-1077` | `PRIORITY_LABEL` | Constante / Déclaration TS | Partagé Interface (Socle Front) | `web/src/app/sections/projets/fonctionnalites/portfolio.ts` | Priorités : la liste système du site (Réglages › Formats et listes), la même que partout ailleurs. |
| `PF-IFS-1078` | `processusPrince2` | Constante / Déclaration TS | Partagé Interface (Socle Front) | `web/src/app/sections/projets/fonctionnalites/prince2.ts` | — |
| `PF-IFS-1079` | `PROJECT_STATUS` | Constante / Déclaration TS | Partagé Interface (Socle Front) | `web/src/app/sections/projets/application/libelles.ts` | Listes de l'application, réglables dans Réglages › Formats et listes (famille « Application My Projects »). |
| `PF-IFS-1080` | `PROJECT_STATUS_ORDER` | Constante / Déclaration TS | Partagé Interface (Socle Front) | `web/src/app/sections/projets/fonctionnalites/gestion.ts` | Les états d'un projet, dans l'ordre de lecture (du prévu au terminé). |
| `PF-IFS-1081` | `QUOTIDIEN_D_ORIGINE` | Constante / Déclaration TS | Partagé Interface (Socle Front) | `web/src/app/sections/quotidien/fonctionnalites/entree.ts` | Réglages d'origine de Mon quotidien (son donnees.json) ; Réglages › Paramètres du site les remplace. |
| `PF-IFS-1082` | `registreDuTheme` | Constante / Déclaration TS | Partagé Interface (Socle Front) | `web/src/app/sections/projets/fonctionnalites/registres.ts` | — |
| `PF-IFS-1083` | `SANTE_ORIGINE` | Constante / Déclaration TS | Partagé Interface (Socle Front) | `web/src/app/sections/projets/fonctionnalites/portfolio.ts` | Santé d'un projet, valeurs d'origine (liste 'sante' du donnees.json de Mes projets, vérifiée par un test). |
| `PF-IFS-1084` | `SEQUENCE` | Constante / Déclaration TS | Partagé Interface (Socle Front) | `web/src/app/sections/projets/fonctionnalites/prince2.ts` | Ordre de la séquence : élaborer, initialiser, contrôler et livrer (à chaque séquence), passer la limite, clôturer. |
| `PF-IFS-1085` | `STANDARD_DESIGN` | Constante / Déclaration TS | Partagé Interface (Socle Front) | `web/src/app/calendar/presentation/calendar-design.ts` | L'apparence d'origine, inchangée : aucun jeton n'est posé. |
| `PF-IFS-1086` | `STANDARD_EFFECT` | Constante / Déclaration TS | Partagé Interface (Socle Front) | `web/src/app/calendar/presentation/calendar-effects.ts` | Les fondus courts d'origine du calendrier, inchangés : aucune primitive n'est posée. |
| `PF-IFS-1087` | `tachesDuProjet` | Constante / Déclaration TS | Partagé Interface (Socle Front) | `web/src/app/sections/projets/fonctionnalites/gestion.ts` | Les tâches d'un projet, par titre. |
| `PF-IFS-1088` | `tachesSansProjet` | Constante / Déclaration TS | Partagé Interface (Socle Front) | `web/src/app/sections/projets/fonctionnalites/gestion.ts` | Les tâches qui ne sont rattachées à aucun projet, les plus récentes d'abord. |
| `PF-IFS-1089` | `TASK_STATUS` | Constante / Déclaration TS | Partagé Interface (Socle Front) | `web/src/app/sections/projets/application/libelles.ts` | — |
| `PF-IFS-1090` | `themePrince2` | Constante / Déclaration TS | Partagé Interface (Socle Front) | `web/src/app/sections/projets/fonctionnalites/prince2.ts` | — |
| `PF-IFS-1091` | `themesDuProcessus` | Constante / Déclaration TS | Partagé Interface (Socle Front) | `web/src/app/sections/projets/fonctionnalites/prince2.ts` | Les thèmes qui s'appliquent dans un processus (pour une future page des processus). |
| `PF-IFS-1092` | `toggleDraftField` | Constante / Déclaration TS | Partagé Interface (Socle Front) | `web/src/app/calendar/calendar-day-summary.ts` | Ajoute ou retire un champ du brouillon. |
| `PF-IFS-1093` | `TONE_COLORS` | Constante / Déclaration TS | Partagé Interface (Socle Front) | `web/src/app/calendar/calendar-model.ts` | Couleurs paramétrables → jetons du site (les mêmes noms que la configuration). |
| `PF-IFS-1094` | `toneColor` | Constante / Déclaration TS | Partagé Interface (Socle Front) | `web/src/app/calendar/calendar-model.ts` | — |
| `PF-IFS-1095` | `VALEURS` | Constante / Déclaration TS | Partagé Interface (Socle Front) | `web/src/app/sections/projets/fonctionnalites/registres.ts` | Libellés des valeurs de choix (le code reste stocké). |
| `PF-IFS-1096` | `VIEW_PARAM` | Constante / Déclaration TS | Partagé Interface (Socle Front) | `web/src/app/calendar/calendar-view.helpers.ts` | — |
| `PF-IFS-1097` | `WEEKDAYS` | Constante / Déclaration TS | Partagé Interface (Socle Front) | `web/src/app/calendar/calendar-dates.ts` | Initiales des jours, du lundi au dimanche. |
| `PF-IFS-1098` | `TopLayerDirective` | Directive Angular | Partagé Interface (Socle Front) | `web/src/app/calendar/top-layer.directive.ts` | selector="[rjsTopLayer]" — — |
| `PF-IFS-1099` | `avecDisponible` | Fonction TS async exportée | Partagé Interface (Socle Front) | `web/src/app/sections/budget/fonctionnalites/entree.ts` | Le disponible puis ce qui est à investir, par les formules réglées dans Réglages › Calculs de base (disponible, puis aInvestir avec la… |
| `PF-IFS-1100` | `avecReste` | Fonction TS async exportée | Partagé Interface (Socle Front) | `web/src/app/sections/patrimoine/fonctionnalites/entree.ts` | Le reste à constituer, puis l'effort mensuel sur le délai réglé, par les formules réglées dans Réglages › Calculs de base ; inconnus s… |
| `PF-IFS-1101` | `avecTauxDEpargne` | Fonction TS async exportée | Partagé Interface (Socle Front) | `web/src/app/sections/cycles/fonctionnalites/entree.ts` | L'épargne puis le taux d'épargne de chaque cycle, par les formules réglées dans Réglages › Calculs de base (aa.cycles.epargne, aa.cycl… |
| `PF-IFS-1102` | `resteAVivre` | Fonction TS async exportée | Partagé Interface (Socle Front) | `web/src/app/sections/quotidien/fonctionnalites/entree.ts` | Reste à vivre du cycle, par la formule réglée dans Réglages › Calculs de base (aa.quotidien.resteAVivre), en centimes. |
| `PF-IFS-1103` | `arrowTarget` | Fonction TS exportée | Partagé Interface (Socle Front) | `web/src/app/calendar/calendar-grid-keys.ts` | Jour atteint par une flèche depuis 'day'. Dans la vue annuelle, seuls les jours qui portent des repères ('eventDays') sont des étapes … |
| `PF-IFS-1104` | `availableFormats` | Fonction TS exportée | Partagé Interface (Socle Front) | `web/src/app/calendar/calendar-formats.ts` | Formats proposés : ceux du service (livrés, configuration), puis ceux de la personne ('own', tenus à jour à l'écran). |
| `PF-IFS-1105` | `aVenir` | Fonction TS exportée | Partagé Interface (Socle Front) | `web/src/app/sections/quotidien/fonctionnalites/entree.ts` | Mouvements encore à régler d'aujourd'hui inclus jusqu'à 'jours' jours plus tard (paramètre aa.quotidien.joursAVenir). |
| `PF-IFS-1106` | `board` | Fonction TS exportée | Partagé Interface (Socle Front) | `web/src/app/sections/projets/fonctionnalites/portfolio.ts` | Le tableau des tâches : une colonne par état, les tâches en retard puis par échéance. |
| `PF-IFS-1107` | `buildPeriodDays` | Fonction TS exportée | Partagé Interface (Socle Front) | `web/src/app/calendar/calendar-view.helpers.ts` | Jours de la période contenant au moins un événement, triés chronologiquement. |
| `PF-IFS-1108` | `calendarPreferencesIdentity` | Fonction TS exportée | Partagé Interface (Socle Front) | `web/src/app/calendar/calendar-view.helpers.ts` | Empreinte des préférences de profil calendrier pour détecter un changement externe. |
| `PF-IFS-1109` | `commandeProjet` | Fonction TS exportée | Partagé Interface (Socle Front) | `web/src/app/sections/projets/fonctionnalites/gestion.ts` | Corps de la commande « créer un projet » du grand noyau. |
| `PF-IFS-1110` | `commandeTache` | Fonction TS exportée | Partagé Interface (Socle Front) | `web/src/app/sections/projets/fonctionnalites/gestion.ts` | Corps de la commande « créer une tâche » du grand noyau, seule ou déjà rattachée à un projet. |
| `PF-IFS-1111` | `countEventsInPeriod` | Fonction TS exportée | Partagé Interface (Socle Front) | `web/src/app/calendar/calendar-view.helpers.ts` | Repères de la période par élément, tous éléments confondus (compteurs de la légende). |
| `PF-IFS-1112` | `dateEn` | Fonction TS exportée | Partagé Interface (Socle Front) | `web/src/app/sections/projets/application/libelles.ts` | « 27 Nov 2026 » pour une date ISO (AAAA-MM-JJ…). |
| `PF-IFS-1113` | `dateKey` | Fonction TS exportée | Partagé Interface (Socle Front) | `web/src/app/calendar/calendar-dates.ts` | (value: Date) |
| `PF-IFS-1114` | `dayMostlyDone` | Fonction TS exportée | Partagé Interface (Socle Front) | `web/src/app/calendar/calendar-day-summary.ts` | Une journée est plutôt faite : au moins un repère fait, et pas moins de faits que d'autres. |
| `PF-IFS-1115` | `dayNetAmount` | Fonction TS exportée | Partagé Interface (Socle Front) | `web/src/app/calendar/calendar-day-summary.ts` | Total signé des flux du jour (montants avec un sens), exact et arrondi, ou 'null' s'il n'y en a pas. |
| `PF-IFS-1116` | `daySelector` | Fonction TS exportée | Partagé Interface (Socle Front) | `web/src/app/calendar/calendar-grid-keys.ts` | Élément qui reçoit le focus pour un jour : la case de l'année, ou le numéro du jour dans la grille. |
| `PF-IFS-1117` | `dayStats` | Fonction TS exportée | Partagé Interface (Socle Front) | `web/src/app/calendar/calendar-model.ts` | Bilan d'un ensemble de repères (une journée) pour les indicateurs paramétrés du survol. |
| `PF-IFS-1118` | `defineCalendarDesign` | Fonction TS exportée | Partagé Interface (Socle Front) | `web/src/app/calendar/presentation/calendar-design.ts` | Contrôle et fige une définition de design (identifiant, libellé, jetons connus). |
| `PF-IFS-1119` | `defineCalendarEffect` | Fonction TS exportée | Partagé Interface (Socle Front) | `web/src/app/calendar/presentation/calendar-effects.ts` | Contrôle et fige une définition d'effet (primitives connues, réglages dans leurs bornes). |
| `PF-IFS-1120` | `describeFormat` | Fonction TS exportée | Partagé Interface (Socle Front) | `web/src/app/calendar/calendar-formats.ts` | Résumé lisible : disposition, champs dans l'ordre, densité. |
| `PF-IFS-1121` | `designStyle` | Fonction TS exportée | Partagé Interface (Socle Front) | `web/src/app/calendar/presentation/calendar-design.ts` | Variables CSS d'un design, à poser sur le calendrier. |
| `PF-IFS-1122` | `detailRows` | Fonction TS exportée | Partagé Interface (Socle Front) | `web/src/app/calendar/calendar-model.ts` | Lignes du volet de détail d'un indicateur (au survol de l'indicateur, dans l'aperçu d'une journée). |
| `PF-IFS-1123` | `displayDate` | Fonction TS exportée | Partagé Interface (Socle Front) | `web/src/app/projects/workspace-parts.ts` | Date AAAA-MM-JJ → « 3 nov. 2026 » ; vide → « Non définie » (comme 'displayDate' de la référence). |
| `PF-IFS-1124` | `displayDefaults` | Fonction TS exportée | Partagé Interface (Socle Front) | `web/src/app/calendar/calendar-display-preferences.ts` | (data: CalendarData) |
| `PF-IFS-1125` | `displayTimestamp` | Fonction TS exportée | Partagé Interface (Socle Front) | `web/src/app/projects/workspace-parts.ts` | Horodatage ISO → « 3 nov. 2026, 14:05 ». |
| `PF-IFS-1126` | `dominantElement` | Fonction TS exportée | Partagé Interface (Socle Front) | `web/src/app/calendar/calendar-day-summary.ts` | L'élément le plus présent d'une journée (sa couleur la représente dans la vue annuelle). |
| `PF-IFS-1127` | `dossiersParProjet` | Fonction TS exportée | Partagé Interface (Socle Front) | `web/src/app/sections/projets/fonctionnalites/dossiers.ts` | Les dossiers PRINCE2, résumés par projet du noyau (avec leurs produits de management). |
| `PF-IFS-1128` | `dueTitle` | Fonction TS exportée | Partagé Interface (Socle Front) | `web/src/app/projects/workspace-parts.ts` | Libellé d'une échéance complété par son urgence : infobulle des dates signalées. |
| `PF-IFS-1129` | `dueUrgency` | Fonction TS exportée | Partagé Interface (Socle Front) | `web/src/app/projects/workspace-parts.ts` | Échéance dépassée ou proche (7 jours) d'un élément non terminé. |
| `PF-IFS-1130` | `effectStyle` | Fonction TS exportée | Partagé Interface (Socle Front) | `web/src/app/calendar/presentation/calendar-effects.ts` | Variables CSS et attributs d'un effet, à poser sur le calendrier (rien pour un effet sans primitive). |
| `PF-IFS-1131` | `effectValues` | Fonction TS exportée | Partagé Interface (Socle Front) | `web/src/app/calendar/presentation/calendar-effects.ts` | Valeurs en vigueur : celles de la personne, ramenées dans les bornes, sinon celles de l'effet. |
| `PF-IFS-1132` | `entreeBudget` | Fonction TS exportée | Partagé Interface (Socle Front) | `web/src/app/sections/budget/fonctionnalites/entree.ts` | L'entrée lue ; le disponible reste à calculer ('avecDisponible'). |
| `PF-IFS-1133` | `entreeCycles` | Fonction TS exportée | Partagé Interface (Socle Front) | `web/src/app/sections/cycles/fonctionnalites/entree.ts` | Les cycles commencés (en cours compris), les 'derniers' plus récents (paramètre aa.cycles.cyclesAnalyses), du plus ancien au plus réce… |
| `PF-IFS-1134` | `entreePatrimoine` | Fonction TS exportée | Partagé Interface (Socle Front) | `web/src/app/sections/patrimoine/fonctionnalites/entree.ts` | (lecture: PatrimoineRead, projets: ProjectSummary[]) |
| `PF-IFS-1135` | `entreeQuotidien` | Fonction TS exportée | Partagé Interface (Socle Front) | `web/src/app/sections/quotidien/fonctionnalites/entree.ts` | Les mouvements du budget de vie entre deux dates incluses (AAAA-MM-JJ), triés par date. |
| `PF-IFS-1136` | `entreesDesEcarts` | Fonction TS exportée | Partagé Interface (Socle Front) | `web/src/app/sections/projets/fonctionnalites/portfolio.ts` | Entrées du calcul de l'écart, pour les projets datés, commencés et pas encore finis. |
| `PF-IFS-1137` | `erreurRegistre` | Fonction TS exportée | Partagé Interface (Socle Front) | `web/src/app/sections/projets/fonctionnalites/registres.ts` | Message d'erreur de saisie, ou null. |
| `PF-IFS-1138` | `erreurSaisie` | Fonction TS exportée | Partagé Interface (Socle Front) | `web/src/app/sections/projets/fonctionnalites/gestion.ts` | Ce qui empêche d'envoyer la saisie, avant même le grand noyau (qui garde ses propres règles et refus). |
| `PF-IFS-1139` | `extractEventGroups` | Fonction TS exportée | Partagé Interface (Socle Front) | `web/src/app/calendar/calendar-view.helpers.ts` | Regroupements présents dans les événements (projets, Budgets…), pour le filtre. |
| `PF-IFS-1140` | `fallbackDaySelector` | Fonction TS exportée | Partagé Interface (Socle Front) | `web/src/app/calendar/calendar-grid-keys.ts` | Case de repli quand le jour choisi n'est pas affiché. |
| `PF-IFS-1141` | `filterCalendarEvents` | Fonction TS exportée | Partagé Interface (Socle Front) | `web/src/app/calendar/calendar-view.helpers.ts` | Filtre les repères visibles selon les sources actives, les éléments terminés et le regroupement. |
| `PF-IFS-1142` | `formatAmount` | Fonction TS exportée | Partagé Interface (Socle Front) | `web/src/app/calendar/calendar-model.ts` | Montant signé selon le sens : + entrée, − sortie ; sans sens, montant simple. |
| `PF-IFS-1143` | `formatDraftOf` | Fonction TS exportée | Partagé Interface (Socle Front) | `web/src/app/calendar/calendar-day-summary.ts` | Nouveau format à partir de celui en cours, ou modification d'un format créé par la personne. |
| `PF-IFS-1144` | `gridWindow` | Fonction TS exportée | Partagé Interface (Socle Front) | `web/src/app/calendar/calendar-dates.ts` | Jours dessinés par la vue : la semaine, les six semaines de la grille du mois, ou l'année. |
| `PF-IFS-1145` | `groupByDay` | Fonction TS exportée | Partagé Interface (Socle Front) | `web/src/app/calendar/calendar-model.ts` | (events: CalendarEvent[]) |
| `PF-IFS-1146` | `groupLibraryByOrigin` | Fonction TS exportée | Partagé Interface (Socle Front) | `web/src/app/calendar/calendar-view.helpers.ts` | Sources proposées au branchement, rangées par provenance. |
| `PF-IFS-1147` | `groupsOf` | Fonction TS exportée | Partagé Interface (Socle Front) | `web/src/app/calendar/calendar-model.ts` | Repères regroupés par regroupement (projet, Budget…), dans l'ordre des dates. |
| `PF-IFS-1148` | `injectCalendarPresentation` | Fonction TS exportée | Partagé Interface (Socle Front) | `web/src/app/calendar/presentation/calendar-presentation.ts` | () |
| `PF-IFS-1149` | `inPeriod` | Fonction TS exportée | Partagé Interface (Socle Front) | `web/src/app/calendar/calendar-dates.ts` | (date: string, day: string, view: CalendarView) |
| `PF-IFS-1150` | `inRange` | Fonction TS exportée | Partagé Interface (Socle Front) | `web/src/app/calendar/calendar-dates.ts` | Règle de la référence ('inPlanningRange') : sans créneau tout est visible ; avec un créneau, seul un élément dont la date de démarrage… |
| `PF-IFS-1151` | `livrablesDuTheme` | Fonction TS exportée | Partagé Interface (Socle Front) | `web/src/app/sections/projets/fonctionnalites/prince2.ts` | Les livrables d'un thème : les siens, puis ceux que ses processus produisent ou mettent à jour pour lui, sans doublon. |
| `PF-IFS-1152` | `localToday` | Fonction TS exportée | Partagé Interface (Socle Front) | `web/src/app/calendar/calendar-dates.ts` | Le jour local de l'utilisateur (comme 'today()' de la référence). |
| `PF-IFS-1153` | `monthDays` | Fonction TS exportée | Partagé Interface (Socle Front) | `web/src/app/calendar/calendar-dates.ts` | Les 42 jours (6 semaines, du lundi au dimanche) qui couvrent le mois. |
| `PF-IFS-1154` | `monthLabel` | Fonction TS exportée | Partagé Interface (Socle Front) | `web/src/app/calendar/calendar-dates.ts` | « Novembre 2026 ». |
| `PF-IFS-1155` | `monthTitle` | Fonction TS exportée | Partagé Interface (Socle Front) | `web/src/app/calendar/calendar-dates.ts` | (month: string) |
| `PF-IFS-1156` | `moveDraftField` | Fonction TS exportée | Partagé Interface (Socle Front) | `web/src/app/calendar/calendar-day-summary.ts` | Change l'ordre d'un champ (−1 : plus tôt, +1 : plus tard) ; sans effet aux bords. |
| `PF-IFS-1157` | `newFormatId` | Fonction TS exportée | Partagé Interface (Socle Front) | `web/src/app/calendar/calendar-formats.ts` | Identifiant d'un nouveau format, tiré de son nom et unique parmi les formats existants. |
| `PF-IFS-1158` | `normalizeSearch` | Fonction TS exportée | Partagé Interface (Socle Front) | `web/src/app/projects/workspace-parts.ts` | Recherche insensible à la casse et aux accents. |
| `PF-IFS-1159` | `patrimoineConstitueCents` | Fonction TS exportée | Partagé Interface (Socle Front) | `web/src/app/sections/budget/fonctionnalites/entree.ts` | (lecture: PatrimoineRead) |
| `PF-IFS-1160` | `peekDetailsPlacement` | Fonction TS exportée | Partagé Interface (Socle Front) | `web/src/app/calendar/calendar-grid-keys.ts` | Placement de la fenêtre de détail d'un indicateur, à côté de l'aperçu du jour : à droite s'il y a la place, sinon à gauche ; jamais ho… |
| `PF-IFS-1161` | `periodBounds` | Fonction TS exportée | Partagé Interface (Socle Front) | `web/src/app/calendar/calendar-dates.ts` | Premier et dernier jour de la période affichée (semaine, mois civil, année civile). |
| `PF-IFS-1162` | `periodLabel` | Fonction TS exportée | Partagé Interface (Socle Front) | `web/src/app/calendar/calendar-dates.ts` | « Nov. 2026 », « 2026 » ou « Semaine du 2 nov. au 8 nov. ». |
| `PF-IFS-1163` | `periodSummary` | Fonction TS exportée | Partagé Interface (Socle Front) | `web/src/app/calendar/calendar-model.ts` | Synthèse d'une période : repères, objets distincts par nature, suivi et montants. |
| `PF-IFS-1164` | `portfolio` | Fonction TS exportée | Partagé Interface (Socle Front) | `web/src/app/sections/projets/fonctionnalites/portfolio.ts` | Les lignes du portefeuille, des plus urgentes aux plus calmes. |
| `PF-IFS-1165` | `positionDayPeek` | Fonction TS exportée | Partagé Interface (Socle Front) | `web/src/app/calendar/calendar-dates.ts` | Place l'aperçu d'une journée sans déplacer sa case (référence 'positionDayPeek'). |
| `PF-IFS-1166` | `processusDuTheme` | Fonction TS exportée | Partagé Interface (Socle Front) | `web/src/app/sections/projets/fonctionnalites/prince2.ts` | Les processus associés à un thème, dans l'ordre de la séquence, avec ce que le thème y demande. |
| `PF-IFS-1167` | `projetsParStatut` | Fonction TS exportée | Partagé Interface (Socle Front) | `web/src/app/sections/projets/fonctionnalites/gestion.ts` | Les projets à mener (le projet de vie, racine du budget, est écarté), regroupés par état. |
| `PF-IFS-1168` | `provideCalendarDesigns` | Fonction TS exportée | Partagé Interface (Socle Front) | `web/src/app/calendar/presentation/calendar-design.ts` | À placer dans les 'providers' de l'application (ou d'une route) pour proposer ses designs. |
| `PF-IFS-1169` | `provideCalendarEffects` | Fonction TS exportée | Partagé Interface (Socle Front) | `web/src/app/calendar/presentation/calendar-effects.ts` | À placer dans les 'providers' de l'application (ou d'une route) pour proposer ses effets. |
| `PF-IFS-1170` | `rangeFrom` | Fonction TS exportée | Partagé Interface (Socle Front) | `web/src/app/calendar/calendar-dates.ts` | Un créneau lu dans l'URL : deux dates valides et ordonnées, sinon aucun créneau. |
| `PF-IFS-1171` | `registresDepuis` | Fonction TS exportée | Partagé Interface (Socle Front) | `web/src/app/sections/projets/fonctionnalites/registres.ts` | Les registres de l'application, un par thème, d'après son modèle de données. |
| `PF-IFS-1172` | `reperePrince2` | Fonction TS exportée | Partagé Interface (Socle Front) | `web/src/app/sections/projets/fonctionnalites/prince2.ts` | Repère PRINCE2 indicatif d'un projet, déduit de son état dans le grand noyau (aucune donnée nouvelle) : pas encore de tâche, élaborer … |
| `PF-IFS-1173` | `resolveDisplayPreferences` | Fonction TS exportée | Partagé Interface (Socle Front) | `web/src/app/calendar/calendar-display-preferences.ts` | Préférences en vigueur : le choix enregistré là où l'administration le permet, sinon la valeur du calendrier. |
| `PF-IFS-1174` | `safeTop` | Fonction TS exportée | Partagé Interface (Socle Front) | `web/src/app/calendar/calendar-peeks.ts` | Haut utilisable pour un aperçu : sous le haut de la grille et sous tout bandeau resté fixé en haut de l'écran (bandeau de page figé, b… |
| `PF-IFS-1175` | `saisieRegistre` | Fonction TS exportée | Partagé Interface (Socle Front) | `web/src/app/sections/projets/fonctionnalites/registres.ts` | Saisie d'un formulaire → champs à écrire (les nombres et les vides convertis selon le modèle). |
| `PF-IFS-1176` | `saveDraftInto` | Fonction TS exportée | Partagé Interface (Socle Front) | `web/src/app/calendar/calendar-day-summary.ts` | Les formats de la personne après enregistrement du brouillon (ajout, ou remplacement de celui qu'il modifie). |
| `PF-IFS-1177` | `shiftDate` | Fonction TS exportée | Partagé Interface (Socle Front) | `web/src/app/calendar/calendar-dates.ts` | (value: string, days: number) |
| `PF-IFS-1178` | `shiftMonth` | Fonction TS exportée | Partagé Interface (Socle Front) | `web/src/app/calendar/calendar-dates.ts` | (month: string, step: number) |
| `PF-IFS-1179` | `shiftPeriod` | Fonction TS exportée | Partagé Interface (Socle Front) | `web/src/app/calendar/calendar-dates.ts` | (day: string, view: CalendarView, step: number) |
| `PF-IFS-1180` | `timeline` | Fonction TS exportée | Partagé Interface (Socle Front) | `web/src/app/sections/projets/fonctionnalites/portfolio.ts` | Le planning : les projets et leurs tâches dans le temps, à partir de leurs dates de début et d'échéance. Une tâche sans date suit son … |
| `PF-IFS-1181` | `totals` | Fonction TS exportée | Partagé Interface (Socle Front) | `web/src/app/sections/projets/fonctionnalites/portfolio.ts` | (rows: PortfolioRow[], tasks: TaskView[], today: string, reglages: ReglagesDuPilotage = PILOTAGE_D_ORIGINE) |
| `PF-IFS-1182` | `valeurLisible` | Fonction TS exportée | Partagé Interface (Socle Front) | `web/src/app/sections/projets/fonctionnalites/registres.ts` | Valeur lisible d'un champ d'une ligne. |
| `PF-IFS-1183` | `validDate` | Fonction TS exportée | Partagé Interface (Socle Front) | `web/src/app/calendar/calendar-dates.ts` | (value: string ¦ null ¦ undefined) |
| `PF-IFS-1184` | `validOwnFormat` | Fonction TS exportée | Partagé Interface (Socle Front) | `web/src/app/calendar/calendar-formats.ts` | Un format créé est contrôlé avant d'être enregistré : une entrée abîmée n'est jamais affichée de travers. |
| `PF-IFS-1185` | `weekDays` | Fonction TS exportée | Partagé Interface (Socle Front) | `web/src/app/calendar/calendar-dates.ts` | Les 7 jours de la semaine (lundi → dimanche) qui contient le jour. |
| `PF-IFS-1186` | `yearMonths` | Fonction TS exportée | Partagé Interface (Socle Front) | `web/src/app/calendar/calendar-dates.ts` | (day: string) |
| `PF-IFS-1187` | `AppearanceHost` | Interface / Contrat TS | Partagé Interface (Socle Front) | `web/src/app/calendar/calendar-appearance.ts` | Ce que la présentation lit du composant. |
| `PF-IFS-1188` | `BoardFilter` | Interface / Contrat TS | Partagé Interface (Socle Front) | `web/src/app/sections/projets/fonctionnalites/portfolio.ts` | — |
| `PF-IFS-1189` | `CalendarData` | Interface / Contrat TS | Partagé Interface (Socle Front) | `web/src/app/calendar/calendar.models.ts` | — |
| `PF-IFS-1190` | `CalendarDesign` | Interface / Contrat TS | Partagé Interface (Socle Front) | `web/src/app/calendar/presentation/calendar-design.ts` | — |
| `PF-IFS-1191` | `CalendarDetail` | Interface / Contrat TS | Partagé Interface (Socle Front) | `web/src/app/calendar/calendar.models.ts` | — |
| `PF-IFS-1192` | `CalendarDisplay` | Interface / Contrat TS | Partagé Interface (Socle Front) | `web/src/app/calendar/calendar.models.ts` | — |
| `PF-IFS-1193` | `CalendarDisplayChoice` | Interface / Contrat TS | Partagé Interface (Socle Front) | `web/src/app/calendar/calendar.models.ts` | Préférences d'affichage enregistrées pour la personne (côté serveur), telles qu'elle les a choisies. |
| `PF-IFS-1194` | `CalendarDisplayPreferences` | Interface / Contrat TS | Partagé Interface (Socle Front) | `web/src/app/calendar/calendar-display-preferences.ts` | Préférences d'affichage de la personne : elles ne changent aucune donnée métier ni le paramètre administré. Elles sont enregistrées su… |
| `PF-IFS-1195` | `CalendarEffect` | Interface / Contrat TS | Partagé Interface (Socle Front) | `web/src/app/calendar/presentation/calendar-effects.ts` | — |
| `PF-IFS-1196` | `CalendarElement` | Interface / Contrat TS | Partagé Interface (Socle Front) | `web/src/app/calendar/calendar.models.ts` | — |
| `PF-IFS-1197` | `CalendarEvent` | Interface / Contrat TS | Partagé Interface (Socle Front) | `web/src/app/calendar/calendar.models.ts` | — |
| `PF-IFS-1198` | `CalendarFormat` | Interface / Contrat TS | Partagé Interface (Socle Front) | `web/src/app/calendar/calendar.models.ts` | Format d'affichage d'un événement : disposition et champs montrés, dans l'ordre. Livré par le service ('builtIn'), ajouté par la confi… |
| `PF-IFS-1199` | `CalendarFormatDraft` | Interface / Contrat TS | Partagé Interface (Socle Front) | `web/src/app/calendar/calendar-day-summary.ts` | Brouillon d'un format d'affichage en cours d'édition. |
| `PF-IFS-1200` | `CalendarInteraction` | Interface / Contrat TS | Partagé Interface (Socle Front) | `web/src/app/calendar/calendar.models.ts` | — |
| `PF-IFS-1201` | `CalendarLayoutDetail` | Interface / Contrat TS | Partagé Interface (Socle Front) | `web/src/app/calendar/calendar.page.ts` | — |
| `PF-IFS-1202` | `CalendarMotion` | Interface / Contrat TS | Partagé Interface (Socle Front) | `web/src/app/calendar/presentation/calendar-effects.ts` | — |
| `PF-IFS-1203` | `CalendarPageData` | Interface / Contrat TS | Partagé Interface (Socle Front) | `web/src/app/calendar/calendar.page.ts` | Textes d'une page de calendrier, donnés par la route : le code de la page est le même pour tous les modules. |
| `PF-IFS-1204` | `CalendarPeriod` | Interface / Contrat TS | Partagé Interface (Socle Front) | `web/src/app/calendar/calendar.models.ts` | Période affichée : jour de référence, vue, et fenêtre de jours dessinés. |
| `PF-IFS-1205` | `CalendarPresentationCatalog` | Interface / Contrat TS | Partagé Interface (Socle Front) | `web/src/app/calendar/presentation/calendar-presentation.ts` | Catalogue de présentation d'un calendrier : les designs et les effets du module, puis ceux que le site a fournis ('provideCalendarDesi… |
| `PF-IFS-1206` | `CalendarRange` | Interface / Contrat TS | Partagé Interface (Socle Front) | `web/src/app/calendar/calendar-dates.ts` | Créneau de lecture : bornes incluses, sans effet sur les dates source. |
| `PF-IFS-1207` | `CalendarSourceOffer` | Interface / Contrat TS | Partagé Interface (Socle Front) | `web/src/app/calendar/calendar.models.ts` | Source proposée au branchement : de la configuration ('origin' nul) ou d'un autre calendrier livré. |
| `PF-IFS-1208` | `CalendarSourceOrigin` | Interface / Contrat TS | Partagé Interface (Socle Front) | `web/src/app/calendar/calendar.models.ts` | — |
| `PF-IFS-1209` | `CalendarSummary` | Interface / Contrat TS | Partagé Interface (Socle Front) | `web/src/app/calendar/calendar.models.ts` | — |
| `PF-IFS-1210` | `ChampRegistre` | Interface / Contrat TS | Partagé Interface (Socle Front) | `web/src/app/sections/projets/fonctionnalites/registres.ts` | — |
| `PF-IFS-1211` | `ChoicesHost` | Interface / Contrat TS | Partagé Interface (Socle Front) | `web/src/app/calendar/calendar-choices.ts` | Ce que les choix lisent du composant et lui rendent. |
| `PF-IFS-1212` | `CycleObserve` | Interface / Contrat TS | Partagé Interface (Socle Front) | `web/src/app/sections/cycles/fonctionnalites/entree.ts` | Entrée de l'application autonome Mes cycles : le comportement financier du quotidien, cycle par cycle. Pour chaque cycle, ce qui a été… |
| `PF-IFS-1213` | `DayPeekGeometry` | Interface / Contrat TS | Partagé Interface (Socle Front) | `web/src/app/calendar/calendar-dates.ts` | — |
| `PF-IFS-1214` | `DayPeekPosition` | Interface / Contrat TS | Partagé Interface (Socle Front) | `web/src/app/calendar/calendar-dates.ts` | — |
| `PF-IFS-1215` | `DayStat` | Interface / Contrat TS | Partagé Interface (Socle Front) | `web/src/app/calendar/calendar-model.ts` | — |
| `PF-IFS-1216` | `EntreeBudget` | Interface / Contrat TS | Partagé Interface (Socle Front) | `web/src/app/sections/budget/fonctionnalites/entree.ts` | Entrée de l'application autonome Mon budget : le patrimoine DISPONIBLE, celui qui n'est pas déjà dépensé ni engagé pour l'avenir (un p… |
| `PF-IFS-1217` | `EntreePatrimoine` | Interface / Contrat TS | Partagé Interface (Socle Front) | `web/src/app/sections/patrimoine/fonctionnalites/entree.ts` | — |
| `PF-IFS-1218` | `EntreeQuotidien` | Interface / Contrat TS | Partagé Interface (Socle Front) | `web/src/app/sections/quotidien/fonctionnalites/entree.ts` | — |
| `PF-IFS-1219` | `FilterOption` | Interface / Contrat TS | Partagé Interface (Socle Front) | `web/src/app/projects/workspace-parts.ts` | — |
| `PF-IFS-1220` | `FormatEditorHost` | Interface / Contrat TS | Partagé Interface (Socle Front) | `web/src/app/calendar/calendar-format-editor.ts` | Ce que l'éditeur de formats lit du composant. |
| `PF-IFS-1221` | `Livrable` | Interface / Contrat TS | Partagé Interface (Socle Front) | `web/src/app/sections/projets/fonctionnalites/prince2.ts` | — |
| `PF-IFS-1222` | `MouvementQuotidien` | Interface / Contrat TS | Partagé Interface (Socle Front) | `web/src/app/sections/quotidien/fonctionnalites/entree.ts` | Entrée de l'application autonome Mon quotidien : le budget personnel du quotidien, c'est-à-dire les mouvements du budget de vie (entré… |
| `PF-IFS-1223` | `PeekHost` | Interface / Contrat TS | Partagé Interface (Socle Front) | `web/src/app/calendar/calendar-peeks.ts` | Ce que les aperçus lisent du composant. |
| `PF-IFS-1224` | `PeekPanelHost` | Interface / Contrat TS | Partagé Interface (Socle Front) | `web/src/app/calendar/calendar-peek-panel.ts` | Ce que les aperçus lisent du composant. |
| `PF-IFS-1225` | `PeriodHost` | Interface / Contrat TS | Partagé Interface (Socle Front) | `web/src/app/calendar/calendar-period-state.ts` | Ce que la période lit du composant et lui rend. |
| `PF-IFS-1226` | `PlannerHost` | Interface / Contrat TS | Partagé Interface (Socle Front) | `web/src/app/calendar/calendar-planner.ts` | Ce que la replanification lit du composant. |
| `PF-IFS-1227` | `PortfolioRow` | Interface / Contrat TS | Partagé Interface (Socle Front) | `web/src/app/sections/projets/fonctionnalites/portfolio.ts` | — |
| `PF-IFS-1228` | `PortfolioTotals` | Interface / Contrat TS | Partagé Interface (Socle Front) | `web/src/app/sections/projets/fonctionnalites/portfolio.ts` | — |
| `PF-IFS-1229` | `Processus` | Interface / Contrat TS | Partagé Interface (Socle Front) | `web/src/app/sections/projets/fonctionnalites/prince2.ts` | — |
| `PF-IFS-1230` | `ProjetPatrimonial` | Interface / Contrat TS | Partagé Interface (Socle Front) | `web/src/app/sections/patrimoine/fonctionnalites/entree.ts` | Entrée de l'application autonome Mon patrimoine : le patrimoine constitué, son objectif, et les projets de la vie qui peuvent porter u… |
| `PF-IFS-1231` | `ReadingHost` | Interface / Contrat TS | Partagé Interface (Socle Front) | `web/src/app/calendar/calendar-reading.ts` | Ce que la lecture reçoit du composant. |
| `PF-IFS-1232` | `Registre` | Interface / Contrat TS | Partagé Interface (Socle Front) | `web/src/app/sections/projets/fonctionnalites/registres.ts` | — |
| `PF-IFS-1233` | `ReglagesBudget` | Interface / Contrat TS | Partagé Interface (Socle Front) | `web/src/app/sections/budget/fonctionnalites/entree.ts` | — |
| `PF-IFS-1234` | `ReglagesDuPilotage` | Interface / Contrat TS | Partagé Interface (Socle Front) | `web/src/app/sections/projets/fonctionnalites/portfolio.ts` | Réglages du pilotage, déclarés par l'application Mes projets (donnees.json › reglages) et réglés dans Réglages : 'echeanceProcheJours'… |
| `PF-IFS-1235` | `ResumeDossier` | Interface / Contrat TS | Partagé Interface (Socle Front) | `web/src/app/sections/projets/fonctionnalites/dossiers.ts` | — |
| `PF-IFS-1236` | `SaisieProjet` | Interface / Contrat TS | Partagé Interface (Socle Front) | `web/src/app/sections/projets/fonctionnalites/gestion.ts` | — |
| `PF-IFS-1237` | `SaisieTache` | Interface / Contrat TS | Partagé Interface (Socle Front) | `web/src/app/sections/projets/fonctionnalites/gestion.ts` | — |
| `PF-IFS-1238` | `SettingsHost` | Interface / Contrat TS | Partagé Interface (Socle Front) | `web/src/app/calendar/calendar-settings-panel.ts` | Ce que le volet lit du composant. |
| `PF-IFS-1239` | `StatLine` | Interface / Contrat TS | Partagé Interface (Socle Front) | `web/src/app/calendar/calendar-model.ts` | — |
| `PF-IFS-1240` | `Theme` | Interface / Contrat TS | Partagé Interface (Socle Front) | `web/src/app/sections/projets/fonctionnalites/prince2.ts` | — |
| `PF-IFS-1241` | `Timeline` | Interface / Contrat TS | Partagé Interface (Socle Front) | `web/src/app/sections/projets/fonctionnalites/portfolio.ts` | — |
| `PF-IFS-1242` | `TimelineBar` | Interface / Contrat TS | Partagé Interface (Socle Front) | `web/src/app/sections/projets/fonctionnalites/portfolio.ts` | — |
| `PF-IFS-1243` | `UsageDuTheme` | Interface / Contrat TS | Partagé Interface (Socle Front) | `web/src/app/sections/projets/fonctionnalites/prince2.ts` | — |
| `PF-IFS-1244` | `CalendarAppearance.chooseDesign` | Méthode publique TS | Partagé Interface (Socle Front) | `web/src/app/calendar/calendar-appearance.ts` | (id: string) |
| `PF-IFS-1245` | `CalendarAppearance.chooseEffect` | Méthode publique TS | Partagé Interface (Socle Front) | `web/src/app/calendar/calendar-appearance.ts` | (id: string) |
| `PF-IFS-1246` | `CalendarAppearance.dispose` | Méthode publique TS | Partagé Interface (Socle Front) | `web/src/app/calendar/calendar-appearance.ts` | () |
| `PF-IFS-1247` | `CalendarAppearance.periodFadeMs` | Méthode publique TS | Partagé Interface (Socle Front) | `web/src/app/calendar/calendar-appearance.ts` | Durée du fondu entre deux périodes (0 : pas de fondu, y compris quand le mouvement réduit est demandé). |
| `PF-IFS-1248` | `CalendarAppearance.resetParams` | Méthode publique TS | Partagé Interface (Socle Front) | `web/src/app/calendar/calendar-appearance.ts` | () |
| `PF-IFS-1249` | `CalendarAppearance.setParam` | Méthode publique TS | Partagé Interface (Socle Front) | `web/src/app/calendar/calendar-appearance.ts` | (key: CalendarEffectParameter, value: number) |
| `PF-IFS-1250` | `CalendarChoices.chooseFormat` | Méthode publique TS | Partagé Interface (Socle Front) | `web/src/app/calendar/calendar-choices.ts` | (id: string) |
| `PF-IFS-1251` | `CalendarChoices.controlAllowed` | Méthode publique TS | Partagé Interface (Socle Front) | `web/src/app/calendar/calendar-choices.ts` | (key: keyof NonNullable<CalendarData['interaction']>['controls']) |
| `PF-IFS-1252` | `CalendarChoices.fieldLabel` | Méthode publique TS | Partagé Interface (Socle Front) | `web/src/app/calendar/calendar-choices.ts` | (field: CalendarFormatField) |
| `PF-IFS-1253` | `CalendarChoices.hideByDefault` | Méthode publique TS | Partagé Interface (Socle Front) | `web/src/app/calendar/calendar-choices.ts` | Première lecture : les éléments masqués viennent du paramétrage du calendrier. |
| `PF-IFS-1254` | `CalendarChoices.indicatorShown` | Méthode publique TS | Partagé Interface (Socle Front) | `web/src/app/calendar/calendar-choices.ts` | (key: CalendarIndicatorKey) |
| `PF-IFS-1255` | `CalendarChoices.plugSource` | Méthode publique TS | Partagé Interface (Socle Front) | `web/src/app/calendar/calendar-choices.ts` | (id: string) |
| `PF-IFS-1256` | `CalendarChoices.resetDisplay` | Méthode publique TS | Partagé Interface (Socle Front) | `web/src/app/calendar/calendar-choices.ts` | Revient à l'affichage de la configuration, y compris ses sources branchées. |
| `PF-IFS-1257` | `CalendarChoices.restore` | Méthode publique TS | Partagé Interface (Socle Front) | `web/src/app/calendar/calendar-choices.ts` | Reprend les préférences enregistrées de la personne. |
| `PF-IFS-1258` | `CalendarChoices.save` | Méthode publique TS | Partagé Interface (Socle Front) | `web/src/app/calendar/calendar-choices.ts` | (change: Partial<CalendarDisplayPreferences>) |
| `PF-IFS-1259` | `CalendarChoices.selectGroup` | Méthode publique TS | Partagé Interface (Socle Front) | `web/src/app/calendar/calendar-choices.ts` | (group: string) |
| `PF-IFS-1260` | `CalendarChoices.setDensity` | Méthode publique TS | Partagé Interface (Socle Front) | `web/src/app/calendar/calendar-choices.ts` | (perCell: number) |
| `PF-IFS-1261` | `CalendarChoices.setIncludeDone` | Méthode publique TS | Partagé Interface (Socle Front) | `web/src/app/calendar/calendar-choices.ts` | (includeDone: boolean) |
| `PF-IFS-1262` | `CalendarChoices.showAllSources` | Méthode publique TS | Partagé Interface (Socle Front) | `web/src/app/calendar/calendar-choices.ts` | () |
| `PF-IFS-1263` | `CalendarChoices.showField` | Méthode publique TS | Partagé Interface (Socle Front) | `web/src/app/calendar/calendar-choices.ts` | ---------- format, densité, indicateurs ---------- |
| `PF-IFS-1264` | `CalendarChoices.toggleElement` | Méthode publique TS | Partagé Interface (Socle Front) | `web/src/app/calendar/calendar-choices.ts` | ---------- sources ---------- |
| `PF-IFS-1265` | `CalendarChoices.toggleIndicator` | Méthode publique TS | Partagé Interface (Socle Front) | `web/src/app/calendar/calendar-choices.ts` | (key: CalendarIndicatorKey) |
| `PF-IFS-1266` | `CalendarChoices.unplugSource` | Méthode publique TS | Partagé Interface (Socle Front) | `web/src/app/calendar/calendar-choices.ts` | (id: string) |
| `PF-IFS-1267` | `CalendarComponent.finishPlan` | Méthode publique TS | Partagé Interface (Socle Front) | `web/src/app/calendar/calendar.component.ts` | La saisie quitte le parcours après la réussite, ou sur annulation explicite. |
| `PF-IFS-1268` | `CalendarComponent.focusEvent` | Méthode publique TS | Partagé Interface (Socle Front) | `web/src/app/calendar/calendar.component.ts` | Retrouve dans la grille et dans l’agenda le repère choisi depuis le bandeau fixe. |
| `PF-IFS-1269` | `CalendarComponent.goToday` | Méthode publique TS | Partagé Interface (Socle Front) | `web/src/app/calendar/calendar.component.ts` | () |
| `PF-IFS-1270` | `CalendarComponent.movePeriod` | Méthode publique TS | Partagé Interface (Socle Front) | `web/src/app/calendar/calendar.component.ts` | (step: number) |
| `PF-IFS-1271` | `CalendarComponent.onDayKeydown` | Méthode publique TS | Partagé Interface (Socle Front) | `web/src/app/calendar/calendar.component.ts` | (event: KeyboardEvent, day: string) |
| `PF-IFS-1272` | `CalendarComponent.selectDay` | Méthode publique TS | Partagé Interface (Socle Front) | `web/src/app/calendar/calendar.component.ts` | (day: string) |
| `PF-IFS-1273` | `CalendarComponent.selectGroup` | Méthode publique TS | Partagé Interface (Socle Front) | `web/src/app/calendar/calendar.component.ts` | (group: string) |
| `PF-IFS-1274` | `CalendarComponent.setIncludeDone` | Méthode publique TS | Partagé Interface (Socle Front) | `web/src/app/calendar/calendar.component.ts` | (includeDone: boolean) |
| `PF-IFS-1275` | `CalendarComponent.setView` | Méthode publique TS | Partagé Interface (Socle Front) | `web/src/app/calendar/calendar.component.ts` | (view: CalendarView) |
| `PF-IFS-1276` | `CalendarComponent.toggleSettings` | Méthode publique TS | Partagé Interface (Socle Front) | `web/src/app/calendar/calendar.component.ts` | (open?: boolean) |
| `PF-IFS-1277` | `CalendarFormatEditor.edit` | Méthode publique TS | Partagé Interface (Socle Front) | `web/src/app/calendar/calendar-format-editor.ts` | Nouveau format, à partir de celui en cours ; ou modification d'un format créé par la personne. |
| `PF-IFS-1278` | `CalendarFormatEditor.moveField` | Méthode publique TS | Partagé Interface (Socle Front) | `web/src/app/calendar/calendar-format-editor.ts` | Change l'ordre d'un champ dans le format (−1 : plus tôt, +1 : plus tard). |
| `PF-IFS-1279` | `CalendarFormatEditor.remove` | Méthode publique TS | Partagé Interface (Socle Front) | `web/src/app/calendar/calendar-format-editor.ts` | (id: string) |
| `PF-IFS-1280` | `CalendarFormatEditor.save` | Méthode publique TS | Partagé Interface (Socle Front) | `web/src/app/calendar/calendar-format-editor.ts` | () |
| `PF-IFS-1281` | `CalendarFormatEditor.toggleField` | Méthode publique TS | Partagé Interface (Socle Front) | `web/src/app/calendar/calendar-format-editor.ts` | (field: CalendarFormatField) |
| `PF-IFS-1282` | `CalendarFormatEditor.update` | Méthode publique TS | Partagé Interface (Socle Front) | `web/src/app/calendar/calendar-format-editor.ts` | (change: Partial<{ label: string; layout: CalendarLayout; perCell: number ¦ null }>) |
| `PF-IFS-1283` | `CalendarHighlights.clear` | Méthode publique TS | Partagé Interface (Socle Front) | `web/src/app/calendar/calendar-highlights.ts` | () |
| `PF-IFS-1284` | `CalendarHighlights.countIn` | Méthode publique TS | Partagé Interface (Socle Front) | `web/src/app/calendar/calendar-highlights.ts` | Nombre de repères du jour en évidence. |
| `PF-IFS-1285` | `CalendarHighlights.hover` | Méthode publique TS | Partagé Interface (Socle Front) | `web/src/app/calendar/calendar-highlights.ts` | Suit le repère survolé dans l'agenda : il est souligné, sans déplacer la liste en cours de lecture. |
| `PF-IFS-1286` | `CalendarHighlights.isDayHighlighted` | Méthode publique TS | Partagé Interface (Socle Front) | `web/src/app/calendar/calendar-highlights.ts` | (day: string) |
| `PF-IFS-1287` | `CalendarHighlights.isHighlighted` | Méthode publique TS | Partagé Interface (Socle Front) | `web/src/app/calendar/calendar-highlights.ts` | (key: string) |
| `PF-IFS-1288` | `CalendarHighlights.isPinned` | Méthode publique TS | Partagé Interface (Socle Front) | `web/src/app/calendar/calendar-highlights.ts` | (key: string) |
| `PF-IFS-1289` | `CalendarHighlights.only` | Méthode publique TS | Partagé Interface (Socle Front) | `web/src/app/calendar/calendar-highlights.ts` | (key: string) |
| `PF-IFS-1290` | `CalendarHighlights.toggle` | Méthode publique TS | Partagé Interface (Socle Front) | `web/src/app/calendar/calendar-highlights.ts` | (key: string) |
| `PF-IFS-1291` | `CalendarPeekPanel.cancelTimers` | Méthode publique TS | Partagé Interface (Socle Front) | `web/src/app/calendar/calendar-peek-panel.ts` | () |
| `PF-IFS-1292` | `CalendarPeekPanel.closeDetails` | Méthode publique TS | Partagé Interface (Socle Front) | `web/src/app/calendar/calendar-peek-panel.ts` | () |
| `PF-IFS-1293` | `CalendarPeekPanel.isPinned` | Méthode publique TS | Partagé Interface (Socle Front) | `web/src/app/calendar/calendar-peek-panel.ts` | (day: string, year: boolean) |
| `PF-IFS-1294` | `CalendarPeekPanel.openDetails` | Méthode publique TS | Partagé Interface (Socle Front) | `web/src/app/calendar/calendar-peek-panel.ts` | ---------- détail d'un indicateur ---------- |
| `PF-IFS-1295` | `CalendarPeekPanel.release` | Méthode publique TS | Partagé Interface (Socle Front) | `web/src/app/calendar/calendar-peek-panel.ts` | () |
| `PF-IFS-1296` | `CalendarPeekPanel.reposition` | Méthode publique TS | Partagé Interface (Socle Front) | `web/src/app/calendar/calendar-peek-panel.ts` | Défilement ou nouvelle taille de fenêtre : l'aperçu ouvert suit son jour. |
| `PF-IFS-1297` | `CalendarPeekPanel.reset` | Méthode publique TS | Partagé Interface (Socle Front) | `web/src/app/calendar/calendar-peek-panel.ts` | Changement de vue : plus d'aperçu ni de geste en cours. |
| `PF-IFS-1298` | `CalendarPeekPanel.toggleExpansion` | Méthode publique TS | Partagé Interface (Socle Front) | `web/src/app/calendar/calendar-peek-panel.ts` | (day: string, year: boolean) |
| `PF-IFS-1299` | `CalendarPeekPanel.toggleHighlight` | Méthode publique TS | Partagé Interface (Socle Front) | `web/src/app/calendar/calendar-peek-panel.ts` | Met un repère en évidence depuis un aperçu : l'aperçu reste ouvert tant que le repère l'est. |
| `PF-IFS-1300` | `CalendarPeekPanel.trackPointer` | Méthode publique TS | Partagé Interface (Socle Front) | `web/src/app/calendar/calendar-peek-panel.ts` | (event: PointerEvent) |
| `PF-IFS-1301` | `CalendarPeriodState.announce` | Méthode publique TS | Partagé Interface (Socle Front) | `web/src/app/calendar/calendar-period-state.ts` | () |
| `PF-IFS-1302` | `CalendarPeriodState.chooseMonth` | Méthode publique TS | Partagé Interface (Socle Front) | `web/src/app/calendar/calendar-period-state.ts` | (month: string) |
| `PF-IFS-1303` | `CalendarPeriodState.followLink` | Méthode publique TS | Partagé Interface (Socle Front) | `web/src/app/calendar/calendar-period-state.ts` | Un lien vers un autre jour déplace la période, sans réécrire l'adresse. |
| `PF-IFS-1304` | `CalendarPeriodState.goToday` | Méthode publique TS | Partagé Interface (Socle Front) | `web/src/app/calendar/calendar-period-state.ts` | () |
| `PF-IFS-1305` | `CalendarPeriodState.move` | Méthode publique TS | Partagé Interface (Socle Front) | `web/src/app/calendar/calendar-period-state.ts` | (step: number) |
| `PF-IFS-1306` | `CalendarPeriodState.selectDay` | Méthode publique TS | Partagé Interface (Socle Front) | `web/src/app/calendar/calendar-period-state.ts` | (day: string) |
| `PF-IFS-1307` | `CalendarPeriodState.setView` | Méthode publique TS | Partagé Interface (Socle Front) | `web/src/app/calendar/calendar-period-state.ts` | (view: CalendarView, { chosen = true } = {}) |
| `PF-IFS-1308` | `CalendarPlanner.allowDrop` | Méthode publique TS | Partagé Interface (Socle Front) | `web/src/app/calendar/calendar-planner.ts` | (event: DragEvent) |
| `PF-IFS-1309` | `CalendarPlanner.changeDate` | Méthode publique TS | Partagé Interface (Socle Front) | `web/src/app/calendar/calendar-planner.ts` | (date: string) |
| `PF-IFS-1310` | `CalendarPlanner.drag` | Méthode publique TS | Partagé Interface (Socle Front) | `web/src/app/calendar/calendar-planner.ts` | (event: DragEvent, entry: CalendarEvent) |
| `PF-IFS-1311` | `CalendarPlanner.drop` | Méthode publique TS | Partagé Interface (Socle Front) | `web/src/app/calendar/calendar-planner.ts` | (event: DragEvent, day: string) |
| `PF-IFS-1312` | `CalendarPlanner.finish` | Méthode publique TS | Partagé Interface (Socle Front) | `web/src/app/calendar/calendar-planner.ts` | La saisie quitte le parcours après la réussite, ou sur annulation explicite. |
| `PF-IFS-1313` | `CalendarPlanner.plan` | Méthode publique TS | Partagé Interface (Socle Front) | `web/src/app/calendar/calendar-planner.ts` | (event: CalendarEvent) |
| `PF-IFS-1314` | `CalendarPlanner.save` | Méthode publique TS | Partagé Interface (Socle Front) | `web/src/app/calendar/calendar-planner.ts` | () |
| `PF-IFS-1315` | `CalendarReading.amount` | Méthode publique TS | Partagé Interface (Socle Front) | `web/src/app/calendar/calendar-reading.ts` | (event: CalendarEvent) |
| `PF-IFS-1316` | `CalendarReading.countInPeriod` | Méthode publique TS | Partagé Interface (Socle Front) | `web/src/app/calendar/calendar-reading.ts` | (elementId: string) |
| `PF-IFS-1317` | `CalendarReading.date` | Méthode publique TS | Partagé Interface (Socle Front) | `web/src/app/calendar/calendar-reading.ts` | (day: string) |
| `PF-IFS-1318` | `CalendarReading.dayAmount` | Méthode publique TS | Partagé Interface (Socle Front) | `web/src/app/calendar/calendar-reading.ts` | Total signé des flux du jour (montants avec un sens), affiché dans la case. |
| `PF-IFS-1319` | `CalendarReading.dominantTone` | Méthode publique TS | Partagé Interface (Socle Front) | `web/src/app/calendar/calendar-reading.ts` | Couleur dominante d'une journée (vue annuelle) : celle de l'élément le plus présent. |
| `PF-IFS-1320` | `CalendarReading.element` | Méthode publique TS | Partagé Interface (Socle Front) | `web/src/app/calendar/calendar-reading.ts` | ---------- repères ---------- |
| `PF-IFS-1321` | `CalendarReading.eventDays` | Méthode publique TS | Partagé Interface (Socle Front) | `web/src/app/calendar/calendar-reading.ts` | () |
| `PF-IFS-1322` | `CalendarReading.eventsOf` | Méthode publique TS | Partagé Interface (Socle Front) | `web/src/app/calendar/calendar-reading.ts` | (day: string) |
| `PF-IFS-1323` | `CalendarReading.hasDay` | Méthode publique TS | Partagé Interface (Socle Front) | `web/src/app/calendar/calendar-reading.ts` | ---------- journées ---------- |
| `PF-IFS-1324` | `CalendarReading.marker` | Méthode publique TS | Partagé Interface (Socle Front) | `web/src/app/calendar/calendar-reading.ts` | (event: CalendarEvent) |
| `PF-IFS-1325` | `CalendarReading.monthName` | Méthode publique TS | Partagé Interface (Socle Front) | `web/src/app/calendar/calendar-reading.ts` | (month: string) |
| `PF-IFS-1326` | `CalendarReading.statLabel` | Méthode publique TS | Partagé Interface (Socle Front) | `web/src/app/calendar/calendar-reading.ts` | (stat: CalendarIndicatorKey) |
| `PF-IFS-1327` | `CalendarReading.statRows` | Méthode publique TS | Partagé Interface (Socle Front) | `web/src/app/calendar/calendar-reading.ts` | (events: CalendarEvent[], stat: CalendarIndicatorKey) |
| `PF-IFS-1328` | `CalendarReading.statsOf` | Méthode publique TS | Partagé Interface (Socle Front) | `web/src/app/calendar/calendar-reading.ts` | (events: CalendarEvent[]) |
| `PF-IFS-1329` | `CalendarReading.symbol` | Méthode publique TS | Partagé Interface (Socle Front) | `web/src/app/calendar/calendar-reading.ts` | (event: CalendarEvent) |
| `PF-IFS-1330` | `CalendarReading.tone` | Méthode publique TS | Partagé Interface (Socle Front) | `web/src/app/calendar/calendar-reading.ts` | (name: string ¦ undefined) |
| `PF-IFS-1331` | `CalendarReading.yearDayLabel` | Méthode publique TS | Partagé Interface (Socle Front) | `web/src/app/calendar/calendar-reading.ts` | (day: string, count: number) |
| `PF-IFS-1332` | `CalendarRelais.initialDay` | Méthode publique TS | Partagé Interface (Socle Front) | `web/src/app/calendar/calendar.relais.ts` | () |
| `PF-IFS-1333` | `CalendarRelais.initialGroup` | Méthode publique TS | Partagé Interface (Socle Front) | `web/src/app/calendar/calendar.relais.ts` | () |
| `PF-IFS-1334` | `CalendarRelais.initialView` | Méthode publique TS | Partagé Interface (Socle Front) | `web/src/app/calendar/calendar.relais.ts` | () |
| `PF-IFS-1335` | `CalendarRelais.syncFilters` | Méthode publique TS | Partagé Interface (Socle Front) | `web/src/app/calendar/calendar.relais.ts` | (group: string) |
| `PF-IFS-1336` | `CalendarRelais.syncUrl` | Méthode publique TS | Partagé Interface (Socle Front) | `web/src/app/calendar/calendar.relais.ts` | (day: string, view: CalendarView) |
| `PF-IFS-1337` | `CalendarService.list` | Méthode publique TS | Partagé Interface (Socle Front) | `web/src/app/calendar/calendar.service.ts` | () |
| `PF-IFS-1338` | `CalendarService.preview` | Méthode publique TS | Partagé Interface (Socle Front) | `web/src/app/calendar/calendar.service.ts` | (configuration: unknown, from: string, to: string) |
| `PF-IFS-1339` | `CalendarService.read` | Méthode publique TS | Partagé Interface (Socle Front) | `web/src/app/calendar/calendar.service.ts` | 'offer' : calendriers dont la page hôte propose les sources au branchement. |
| `PF-IFS-1340` | `CalendarService.reschedule` | Méthode publique TS | Partagé Interface (Socle Front) | `web/src/app/calendar/calendar.service.ts` | Replanifie l'objet source d'un repère à 'date', avec la version lue (100 % via CHUB). |
| `PF-IFS-1341` | `CalendarService.saveFormats` | Méthode publique TS | Partagé Interface (Socle Front) | `web/src/app/calendar/calendar.service.ts` | Enregistre les formats créés par la personne (tous ses calendriers). |
| `PF-IFS-1342` | `CalendarService.savePreferences` | Méthode publique TS | Partagé Interface (Socle Front) | `web/src/app/calendar/calendar.service.ts` | Enregistre l'affichage et/ou les sources branchées de la personne (nul : revenir au défaut). |
| `PF-IFS-1343` | `CalendarSpaceComponent.focusEvent` | Méthode publique TS | Partagé Interface (Socle Front) | `web/src/app/calendar/calendar-space.component.ts` | (event: CalendarEvent) |
| `PF-IFS-1344` | `CalendarSpaceComponent.goToday` | Méthode publique TS | Partagé Interface (Socle Front) | `web/src/app/calendar/calendar-space.component.ts` | () |
| `PF-IFS-1345` | `CalendarSpaceComponent.load` | Méthode publique TS | Partagé Interface (Socle Front) | `web/src/app/calendar/calendar-space.component.ts` | Période affichée par le calendrier : sa fenêtre sera lue. |
| `PF-IFS-1346` | `CalendarSpaceComponent.movePeriod` | Méthode publique TS | Partagé Interface (Socle Front) | `web/src/app/calendar/calendar-space.component.ts` | (step: number) |
| `PF-IFS-1347` | `CalendarSpaceComponent.selectDay` | Méthode publique TS | Partagé Interface (Socle Front) | `web/src/app/calendar/calendar-space.component.ts` | (day: string) |
| `PF-IFS-1348` | `CalendarSpaceComponent.selectGroup` | Méthode publique TS | Partagé Interface (Socle Front) | `web/src/app/calendar/calendar-space.component.ts` | (group: string) |
| `PF-IFS-1349` | `CalendarSpaceComponent.selectView` | Méthode publique TS | Partagé Interface (Socle Front) | `web/src/app/calendar/calendar-space.component.ts` | (view: string) |
| `PF-IFS-1350` | `CalendarSpaceComponent.setIncludeDone` | Méthode publique TS | Partagé Interface (Socle Front) | `web/src/app/calendar/calendar-space.component.ts` | (value: boolean) |
| `PF-IFS-1351` | `CalendarSpaceComponent.toggleSettings` | Méthode publique TS | Partagé Interface (Socle Front) | `web/src/app/calendar/calendar-space.component.ts` | (open?: boolean) |
| `PF-IFS-1352` | `MonthPeek.cancelMonthPeekClose` | Méthode publique TS | Partagé Interface (Socle Front) | `web/src/app/calendar/calendar-peeks.ts` | () |
| `PF-IFS-1353` | `MonthPeek.clearMonthDayFocus` | Méthode publique TS | Partagé Interface (Socle Front) | `web/src/app/calendar/calendar-peeks.ts` | (event: FocusEvent) |
| `PF-IFS-1354` | `MonthPeek.enterMonthDay` | Méthode publique TS | Partagé Interface (Socle Front) | `web/src/app/calendar/calendar-peeks.ts` | (day: string, event: PointerEvent) |
| `PF-IFS-1355` | `MonthPeek.focusMonthDay` | Méthode publique TS | Partagé Interface (Socle Front) | `web/src/app/calendar/calendar-peeks.ts` | (day: string, event: FocusEvent) |
| `PF-IFS-1356` | `MonthPeek.leaveMonthDay` | Méthode publique TS | Partagé Interface (Socle Front) | `web/src/app/calendar/calendar-peeks.ts` | (day: string) |
| `PF-IFS-1357` | `MonthPeek.orientMonthPeek` | Méthode publique TS | Partagé Interface (Socle Front) | `web/src/app/calendar/calendar-peeks.ts` | (day: string, event: PointerEvent) |
| `PF-IFS-1358` | `MonthPeek.positionMonthPeek` | Méthode publique TS | Partagé Interface (Socle Front) | `web/src/app/calendar/calendar-peeks.ts` | (target: EventTarget ¦ null, side: -1 ¦ 1) |
| `PF-IFS-1359` | `MonthPeek.resetGesture` | Méthode publique TS | Partagé Interface (Socle Front) | `web/src/app/calendar/calendar-peeks.ts` | Oublie le geste en cours (changement de vue). |
| `PF-IFS-1360` | `MonthPeek.scheduleMonthPeekClose` | Méthode publique TS | Partagé Interface (Socle Front) | `web/src/app/calendar/calendar-peeks.ts` | (day: string) |
| `PF-IFS-1361` | `MonthPeek.setGridDayPin` | Méthode publique TS | Partagé Interface (Socle Front) | `web/src/app/calendar/calendar-peeks.ts` | (day: string, target: HTMLElement ¦ null, keep = false) |
| `PF-IFS-1362` | `MonthPeek.toggleDayExpansion` | Méthode publique TS | Partagé Interface (Socle Front) | `web/src/app/calendar/calendar-peeks.ts` | (day: string, event: MouseEvent) |
| `PF-IFS-1363` | `MonthPeek.toggleMonthPeekPin` | Méthode publique TS | Partagé Interface (Socle Front) | `web/src/app/calendar/calendar-peeks.ts` | (day: string, event: MouseEvent) |
| `PF-IFS-1364` | `ProjectDetailPage.load` | Méthode publique TS | Partagé Interface (Socle Front) | `web/src/app/projects/project-detail.ts` | () |
| `PF-IFS-1365` | `ProjectForm.rebase` | Méthode publique TS | Partagé Interface (Socle Front) | `web/src/app/projects/project-form.ts` | () |
| `PF-IFS-1366` | `ProjectForm.reloadCurrent` | Méthode publique TS | Partagé Interface (Socle Front) | `web/src/app/projects/project-form.ts` | () |
| `PF-IFS-1367` | `ProjectForm.submit` | Méthode publique TS | Partagé Interface (Socle Front) | `web/src/app/projects/project-form.ts` | () |
| `PF-IFS-1368` | `ProjectsBoard.load` | Méthode publique TS | Partagé Interface (Socle Front) | `web/src/app/projects/projects-board.ts` | () |
| `PF-IFS-1369` | `TaskForm.cancel` | Méthode publique TS | Partagé Interface (Socle Front) | `web/src/app/tasks/task-form.ts` | () |
| `PF-IFS-1370` | `TaskForm.rebase` | Méthode publique TS | Partagé Interface (Socle Front) | `web/src/app/tasks/task-form.ts` | Conserve la saisie et adopte seulement la nouvelle version comme base. |
| `PF-IFS-1371` | `TaskForm.reloadCurrent` | Méthode publique TS | Partagé Interface (Socle Front) | `web/src/app/tasks/task-form.ts` | () |
| `PF-IFS-1372` | `TaskForm.submit` | Méthode publique TS | Partagé Interface (Socle Front) | `web/src/app/tasks/task-form.ts` | () |
| `PF-IFS-1373` | `TasksBoard.cancelDrag` | Méthode publique TS | Partagé Interface (Socle Front) | `web/src/app/tasks/tasks-board.ts` | () |
| `PF-IFS-1374` | `TasksBoard.changeStatus` | Méthode publique TS | Partagé Interface (Socle Front) | `web/src/app/tasks/tasks-board.ts` | Seul chemin d'écriture : changeTaskStatus, avec la version lue au moment du geste. |
| `PF-IFS-1375` | `TasksBoard.dropped` | Méthode publique TS | Partagé Interface (Socle Front) | `web/src/app/tasks/tasks-board.ts` | (e: CdkDragDrop<TaskStatus, TaskStatus, TaskView>) |
| `PF-IFS-1376` | `TasksBoard.load` | Méthode publique TS | Partagé Interface (Socle Front) | `web/src/app/tasks/tasks-board.ts` | () |
| `PF-IFS-1377` | `TasksBoard.started` | Méthode publique TS | Partagé Interface (Socle Front) | `web/src/app/tasks/tasks-board.ts` | (_: CdkDragStart) |
| `PF-IFS-1378` | `YearPeek.cancelYearPeekClose` | Méthode publique TS | Partagé Interface (Socle Front) | `web/src/app/calendar/calendar-peeks.ts` | () |
| `PF-IFS-1379` | `YearPeek.clearYearDayFocus` | Méthode publique TS | Partagé Interface (Socle Front) | `web/src/app/calendar/calendar-peeks.ts` | (event: FocusEvent) |
| `PF-IFS-1380` | `YearPeek.enterYearDay` | Méthode publique TS | Partagé Interface (Socle Front) | `web/src/app/calendar/calendar-peeks.ts` | (day: string, event: PointerEvent) |
| `PF-IFS-1381` | `YearPeek.leaveYearDay` | Méthode publique TS | Partagé Interface (Socle Front) | `web/src/app/calendar/calendar-peeks.ts` | (day: string) |
| `PF-IFS-1382` | `YearPeek.orientYearPeek` | Méthode publique TS | Partagé Interface (Socle Front) | `web/src/app/calendar/calendar-peeks.ts` | (day: string, event: PointerEvent) |
| `PF-IFS-1383` | `YearPeek.positionYearPeekOnFocus` | Méthode publique TS | Partagé Interface (Socle Front) | `web/src/app/calendar/calendar-peeks.ts` | (event: FocusEvent) |
| `PF-IFS-1384` | `YearPeek.resetGesture` | Méthode publique TS | Partagé Interface (Socle Front) | `web/src/app/calendar/calendar-peeks.ts` | Oublie le geste en cours (changement de vue). |
| `PF-IFS-1385` | `YearPeek.setYearPeekPosition` | Méthode publique TS | Partagé Interface (Socle Front) | `web/src/app/calendar/calendar-peeks.ts` | (target: HTMLElement) |
| `PF-IFS-1386` | `YearPeek.toggleYearDay` | Méthode publique TS | Partagé Interface (Socle Front) | `web/src/app/calendar/calendar-peeks.ts` | (day: string, event: MouseEvent) |
| `PF-IFS-1387` | `export*:./calendar-design` | Ré-export baril TS | Partagé Interface (Socle Front) | `web/src/app/calendar/presentation/calendar-presentation.ts` | Ré-export complet de ./calendar-design |
| `PF-IFS-1388` | `export*:./calendar-effects` | Ré-export baril TS | Partagé Interface (Socle Front) | `web/src/app/calendar/presentation/calendar-presentation.ts` | Ré-export complet de ./calendar-effects |
| `PF-IFS-1389` | `CalendarRelais` | Service / Store Angular | Partagé Interface (Socle Front) | `web/src/app/calendar/calendar.relais.ts` | local — — |
| `PF-IFS-1390` | `CalendarService` | Service / Store Angular | Partagé Interface (Socle Front) | `web/src/app/calendar/calendar.service.ts` | providedIn: root — — |
| `PF-IFS-1391` | `BoardKind` | Type TS | Partagé Interface (Socle Front) | `web/src/app/projects/workspace-parts.ts` | Pièces de présentation des espaces Projets et Tâches, reprises de la référence ('item-summary', 'item-board-tools', 'project-filter', … |
| `PF-IFS-1392` | `Calculer` | Type TS | Partagé Interface (Socle Front) | `web/src/app/sections/budget/fonctionnalites/entree.ts` | Évaluation par le serveur des calculs déclarés par l'application (ReglagesApplicationsService.calculer). |
| `PF-IFS-1393` | `Calculer` | Type TS | Partagé Interface (Socle Front) | `web/src/app/sections/cycles/fonctionnalites/entree.ts` | Évaluation par le serveur des calculs déclarés par l'application (ReglagesApplicationsService.calculer). |
| `PF-IFS-1394` | `Calculer` | Type TS | Partagé Interface (Socle Front) | `web/src/app/sections/patrimoine/fonctionnalites/entree.ts` | Évaluation par le serveur des calculs déclarés par l'application (ReglagesApplicationsService.calculer). |
| `PF-IFS-1395` | `Calculer` | Type TS | Partagé Interface (Socle Front) | `web/src/app/sections/quotidien/fonctionnalites/entree.ts` | Évaluation par le serveur des calculs déclarés par l'application (ReglagesApplicationsService.calculer). |
| `PF-IFS-1396` | `CalendarDesignToken` | Type TS | Partagé Interface (Socle Front) | `web/src/app/calendar/presentation/calendar-design.ts` | — |
| `PF-IFS-1397` | `CalendarDirection` | Type TS | Partagé Interface (Socle Front) | `web/src/app/calendar/calendar.models.ts` | — |
| `PF-IFS-1398` | `CalendarEffectParameter` | Type TS | Partagé Interface (Socle Front) | `web/src/app/calendar/presentation/calendar-effects.ts` | — |
| `PF-IFS-1399` | `CalendarEffectValues` | Type TS | Partagé Interface (Socle Front) | `web/src/app/calendar/presentation/calendar-effects.ts` | — |
| `PF-IFS-1400` | `CalendarFormatField` | Type TS | Partagé Interface (Socle Front) | `web/src/app/calendar/calendar.models.ts` | — |
| `PF-IFS-1401` | `CalendarIndicatorKey` | Type TS | Partagé Interface (Socle Front) | `web/src/app/calendar/calendar.models.ts` | — |
| `PF-IFS-1402` | `CalendarLayout` | Type TS | Partagé Interface (Socle Front) | `web/src/app/calendar/calendar.models.ts` | — |
| `PF-IFS-1403` | `CalendarMarker` | Type TS | Partagé Interface (Socle Front) | `web/src/app/calendar/calendar.models.ts` | Contrat du service Calendrier (API '/api/calendar'). Le site ne connaît aucune donnée métier : il présente les éléments et repères que… |
| `PF-IFS-1404` | `CalendarView` | Type TS | Partagé Interface (Socle Front) | `web/src/app/calendar/calendar-dates.ts` | Dates du calendrier miniature, reprises de la référence ('shared/calendar.ts' de rjsconseil/rjs-forecast). Toutes les dates sont des c… |
| `PF-IFS-1405` | `Health` | Type TS | Partagé Interface (Socle Front) | `web/src/app/sections/projets/fonctionnalites/portfolio.ts` | — |
| `PF-IFS-1406` | `LivrableId` | Type TS | Partagé Interface (Socle Front) | `web/src/app/sections/projets/fonctionnalites/prince2.ts` | — |
| `PF-IFS-1407` | `ModeleCollections` | Type TS | Partagé Interface (Socle Front) | `web/src/app/sections/projets/fonctionnalites/registres.ts` | Les collections du modèle de données (forme de donnees.json). |
| `PF-IFS-1408` | `ProcessusId` | Type TS | Partagé Interface (Socle Front) | `web/src/app/sections/projets/fonctionnalites/prince2.ts` | Fonctionnalités Mes projets · référentiel PRINCE2 (premier jet). Les 7 thèmes, les 7 processus, les livrables (produits de management)… |
| `PF-IFS-1409` | `ThemeId` | Type TS | Partagé Interface (Socle Front) | `web/src/app/sections/projets/fonctionnalites/prince2.ts` | — |
| `PF-IFS-1410` | `TypeChamp` | Type TS | Partagé Interface (Socle Front) | `web/src/app/sections/projets/fonctionnalites/registres.ts` | Fonctionnalités Mes projets · registres PRINCE2 d'un projet en cours (tables AA_MP_…). Un registre par thème : quelle collection il ti… |
