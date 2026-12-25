# Mon projet de vie · audit des écrans (3b)

Le relevé initial de `npm run controle:carte -- --json` signale 67 fichiers hors des pages. La carte part des pages et ne recense pas tous les chargements du cadre, des menus et des espaces autonomes. Ce signal seul ne justifie aucune suppression.

## Dans la copie MPV

Le parcours MPV fournit déjà ses écrans par `ecran`. Le catalogue historique sert encore les métadonnées des routes, listes de sous-pages et ancres. Ses anciens chargements différés entretenaient des dépendances sans ouvrir ces écrans. Les tests chargent maintenant chaque destination déclarée par MPV.

Les 16 composants suivants n'ont plus de consommateur après retrait des anciens chargements. Leurs dépendances exclusives ont été retirées avec eux. Les tests des versions historiques subsistent dans l’archive. Le budget natif continue à utiliser `life-management.page.scss` via le contrat de styles.

- `mon-projet-de-vie/bpm/life/life-gauge.ts`
- `mon-projet-de-vie/bpm/life/life-management.page.ts`
- `mon-projet-de-vie/bpm/life/life-projects-link.ts`
- `mon-projet-de-vie/bpm/life/life-topic-summary.ts`
- `mon-projet-de-vie/bpm/meteo/meteo.page.ts`
- `mon-projet-de-vie/bpm/objectives/objectives.page.ts`
- `mon-projet-de-vie/bpm/onboarding.ts`
- `mon-projet-de-vie/bpm/pages/act-guidance.ts`
- `mon-projet-de-vie/bpm/pages/act-simulation.ts`
- `mon-projet-de-vie/bpm/pages/calendar.page.ts`
- `mon-projet-de-vie/bpm/pages/dashboard-parts.ts`
- `mon-projet-de-vie/bpm/pages/start.ts`
- `mon-projet-de-vie/bpm/pages/vision-objectives.ts`
- `mon-projet-de-vie/bpm/settings.ts`
- `mon-projet-de-vie/bpm/ui/financial-outlook.ts`
- `mon-projet-de-vie/bpm/ui/metric.ts`

## Contrôle permanent

`npm run controle:mpv` part de `web/src/main.ts`, suit les imports, gabarits et feuilles, puis cherche l'usage de chaque déclaration, membre et classe de style de la copie. Il remplace le relevé manuel ci-dessus et tourne dans les contrôles GitHub. Un élément employé seulement par un test compte comme inutilisé.

## À conserver

Le cadre est chargé par la route, puis le profil par `MPV_APPLICATION.profilePicker`. Ce dernier affiche `BpmProfilePicker`. Ces trois fichiers restent donc indispensables.

- `mon-projet-de-vie/bpm/ui/profile-picker.ts`
- `mon-projet-de-vie/cadre/mpv-cadre.ts`
- `mon-projet-de-vie/cadre/mpv-profil.ts`

## Hors périmètre

Les 48 autres fichiers ne sont pas des écrans de la copie MPV. Ils restent inchangés. On distingue les zones transverses et les espaces chargés séparément des deux archives figées.

- **admin** — `admin/admin.ts`, `admin/metric-editor.ts`, `admin/metrics.ts`
- `app.ts` (racine Angular)
- **astra** — `astra/astra-part.ts`, `astra/astra-profile.ts`, `astra/astra-reglements.page.ts`
- **bpm** — `bpm/life/life-gauge.ts`, `bpm/meteo/meteo.page.ts`, `bpm/onboarding.ts`, `bpm/pages/start.ts`, `bpm/projects/reglements.page.ts`, `bpm/ui/metric.ts`, `bpm/ui/profile-picker.ts` (`bpm/pages/dashboard-parts.ts` et sa feuille dédiée `bpm/ref-styles/bpm-dashboard-wealth.component.scss`, sans aucun consommateur dans l'application, ont été retirés)
- **calendar** — `calendar/calendar-settings-editor.component.ts`, `calendar/mini-calendar.ts`
- **core** — `core/account.page.ts`, `core/login.page.ts`, `core/preferences-du-profil.ts`, `core/reperes-des-textes.ts`
- **home** — `home/home.ts`, `home/plan-cards.ts`, `home/section-landing.ts`, `home/zone-home.ts`
- **middleware** — `middleware/budget-test.ts`, `middleware/cycle-test.ts`, `middleware/patrimoine-test.ts`
- **navigation** — `navigation/navigation-live-preview.ts`, `navigation/navigation-settings.page.ts`
- **object-management** — `object-management/object-management.ts`
- **plan** — `plan/command-palette.ts`, `plan/journey-resume.ts`, `plan/section-page-menu.component.ts`
- **presentation** — `presentation/forecast-styles.ts`
- **projects** — `projects/project-detail.ts`, `projects/project-form.ts`, `projects/projects-board.ts`
- **reglages** — `reglages/pages/reglages-cadre.ts`
- **sections** — `sections/budget/application/accueil.page.ts`, `sections/cycles/application/accueil.page.ts`, `sections/patrimoine/application/accueil.page.ts`, `sections/projets/application/gestion-projet.page.ts`, `sections/projets/application/registre-projet.ts`, `sections/quotidien/application/accueil.page.ts`
- **shared** — `shared/account-chip.component.ts`
- **tasks** — `tasks/task-form.ts`, `tasks/tasks-board.ts`
