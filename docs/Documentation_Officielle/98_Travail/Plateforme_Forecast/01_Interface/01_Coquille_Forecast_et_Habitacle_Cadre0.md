# Interface · Coquille Forecast & Habitacle Unifié (Cadre 0)

> **Clé Pivot de l’élément** : `PF-IF0-0001` .. `PF-IF0-0135` (onglet Excel : `01a_IFACE_Cadre0` dans `00_PILOTAGE-REVUE-PLATEFORME-FORECAST.xlsx`)  
> **Position dans l’architecture** : Couche supérieure · Interface (Cadre 0 · au-dessus de CHUB)  
> **Périmètre** : Racine Angular, porte neutre `/forecast` (`ForecastHostPage`), portail d’accueil `/modules` et plan du site.  
> **Inventaire** : **26 fichiers** (26 code/config · 0 SQL) · **135 objets & fonctions code**.

---

## 1. En-tête — Fichiers de rattachement (Code & SQL)

| Fichier (code ou SQL) | Type | Portée | Statut Gel J1 | Objets / Fonctions | Rôle résumé |
| :--- | :--- | :--- | :--- | ---: | :--- |
| `web/src/app/app.config.ts` | TS | Partagé Interface (Cadre 0) | Gelé SHA-256 | 1 | — |
| `web/src/app/app.routes.ts` | TS | Partagé Interface (Cadre 0) | Gelé SHA-256 | 1 | — |
| `web/src/app/app.ts` | TS | Partagé Interface (Cadre 0) | Gelé SHA-256 | 2 | — |
| `web/src/app/chub/forecast-host.page.ts` | TS | Partagé Interface (Cadre 0) | Ouvert | 1 | — |
| `web/src/app/home/home.ts` | TS | Partagé Interface (Cadre 0) | Gelé SHA-256 | 1 | — |
| `web/src/app/home/plan-cards.ts` | TS | Partagé Interface (Cadre 0) | Gelé SHA-256 | 2 | — |
| `web/src/app/home/section-landing.ts` | TS | Partagé Interface (Cadre 0) | Gelé SHA-256 | 1 | — |
| `web/src/app/home/zone-home.ts` | TS | Partagé Interface (Cadre 0) | Gelé SHA-256 | 1 | — |
| `web/src/app/plan/application-navigation.ts` | TS | Partagé Interface (Cadre 0) | Gelé SHA-256 | 2 | Adaptateur du plan vers le moteur du Navigation system : la navigation d'un module applicatif (zone numérotée, comme BPM) projetée en Section → Page → Sous-pag… |
| `web/src/app/plan/command-palette.ts` | TS | Partagé Interface (Cadre 0) | Gelé SHA-256 | 5 | — |
| `web/src/app/plan/interface-du-contenu.ts` | TS | Partagé Interface (Cadre 0) | Gelé SHA-256 | 4 | — |
| `web/src/app/plan/journey-model.ts` | TS | Partagé Interface (Cadre 0) | Gelé SHA-256 | 16 | — |
| `web/src/app/plan/journey-resume.ts` | TS | Partagé Interface (Cadre 0) | Gelé SHA-256 | 1 | — |
| `web/src/app/plan/journey.ts` | TS | Partagé Interface (Cadre 0) | Gelé SHA-256 | 8 | — |
| `web/src/app/plan/navigation-adapter.ts` | TS | Partagé Interface (Cadre 0) | Gelé SHA-256 | 1 | — |
| `web/src/app/plan/page-tabs.component.ts` | TS | Partagé Interface (Cadre 0) | Gelé SHA-256 | 1 | — |
| `web/src/app/plan/page-tabs.styles.ts` | TS | Partagé Interface (Cadre 0) | Gelé SHA-256 | 1 | Styles partagés entre les onglets BPM et leur simulation statique. |
| `web/src/app/plan/page-workspace.ts` | TS | Partagé Interface (Cadre 0) | Gelé SHA-256 | 4 | — |
| `web/src/app/plan/page-workspaces.ts` | TS | Partagé Interface (Cadre 0) | Gelé SHA-256 | 3 | — |
| `web/src/app/plan/plan-context.ts` | TS | Partagé Interface (Cadre 0) | Gelé SHA-256 | 7 | — |
| `web/src/app/plan/plan-order.ts` | TS | Partagé Interface (Cadre 0) | Gelé SHA-256 | 6 | — |
| `web/src/app/plan/quick-nav.ts` | TS | Partagé Interface (Cadre 0) | Gelé SHA-256 | 11 | Accès rapides : toutes les destinations, les liens de contexte et les actions sont **dérivés du plan du site** ('site-plan.ts', 'page-workspaces.ts'). Aucune p… |
| `web/src/app/plan/section-page-menu.component.ts` | TS | Partagé Interface (Cadre 0) | Gelé SHA-256 | 1 | — |
| `web/src/app/plan/shell-preferences.ts` | TS | Partagé Interface (Cadre 0) | Gelé SHA-256 | 13 | — |
| `web/src/app/plan/site-plan.ts` | TS | Partagé Interface (Cadre 0) | Gelé SHA-256 | 35 | Plan du site, sur le modèle du registre de navigation de la référence ('site/configuration/navigation-catalog.json' et 'shared/site-plan.ts' de rjsconseil/rjs-… |
| `web/src/app/plan/tab-links.ts` | TS | Partagé Interface (Cadre 0) | Gelé SHA-256 | 6 | Les gestes d'un onglet : le niveau vertical du cadre supérieur. Chaque onglet du bandeau peut ouvrir la liste des saisies et réglages que sa page sait ouvrir p… |

---

## 2. Références vers la Documentation Officielle & de Travail (lien par Clé Pivot)

| Document lié | Statut | Plage de Clés Pivots (`.md` ↔ `.xlsx`) | Lignes reliées | Citations exactes (doc) | Fichier PDF |
| :--- | :--- | :--- | ---: | ---: | :--- |
| **RJSF-DA-00** — Vision & Architecture d’Ensemble (Bi-Jambe V2.0) | Officiel · Architecture (Chapeau) | `PF-IF0-0001` .. `PF-IF0-0135` | 135 | 1 | `docs/Documentation_Officielle/02_Architecture/RJSF-DA-00_Plateforme-Forecast-Globale_Vision-et-Architecture-Ensemble.pdf` |
| **RJSF-DA-01** — Dossier d’Architecture — Plateforme Forecast (Jambe 1) | Officiel · Architecture (Gelé) | `PF-IF0-0001` .. `PF-IF0-0135` | 135 | 1 | `docs/Documentation_Officielle/02_Architecture/2_Plateforme_Forecast/RJSF-DA-01_Plateforme-Forecast_Dossier-architecture.pdf` |
| **RJSF-MD-01** — Guide Pratique Développement & Paramétrage | Officiel · Architecture (Gelé) | `PF-IF0-0001` .. `PF-IF0-0135` | 135 | 1 | `docs/Documentation_Officielle/02_Architecture/1_Socle_et_Moteurs/RJSF-MD-01_Developpement-et-parametrage_Guide-pratique.pdf` |
| **RJSF-DE-01** — Dossier d’Architecture Exploitation & Bi-Moteur | Officiel · Architecture | `PF-IF0-0005` .. `PF-IF0-0005` | 1 | 1 | `docs/Documentation_Officielle/02_Architecture/3_Plateforme_Forecast_Exploitation/RJSF-DE-01_Plateforme-Forecast_Dossier-architecture.pdf` |

---

## 3. Catalogue organisé de haut en bas (Colonne 1 = Clé Pivot identique au `.xlsx`)

### 3.1 Racine Angular, Routage Principal & Configuration Application (4)

| Clé Pivot | Nom de l’objet / fonction | Nature | Portée & Réutilisation | Fichier code / SQL | Signature / Rôle |
| :--- | :--- | :--- | :--- | :--- | :--- |
| `PF-IF0-0001` | `App` | Composant Angular | Partagé Interface (Cadre 0) | `web/src/app/app.ts` | selector="app-root" — — |
| `PF-IF0-0002` | `appConfig` | Constante / Déclaration TS | Partagé Interface (Cadre 0) | `web/src/app/app.config.ts` | — |
| `PF-IF0-0003` | `routes` | Constante / Déclaration TS | Partagé Interface (Cadre 0) | `web/src/app/app.routes.ts` | Les destinations spécialisées précèdent les identifiants dynamiques et partagent leur module. |
| `PF-IF0-0004` | `App.choose` | Méthode publique TS | Partagé Interface (Cadre 0) | `web/src/app/app.ts` | (id: string) |

### 3.2 Porte d’entrée neutre Forecast (`/forecast` → résolution CHUB) (1)

| Clé Pivot | Nom de l’objet / fonction | Nature | Portée & Réutilisation | Fichier code / SQL | Signature / Rôle |
| :--- | :--- | :--- | :--- | :--- | :--- |
| `PF-IF0-0005` | `ForecastHostPage` | Composant Angular | Partagé Interface (Cadre 0) | `web/src/app/chub/forecast-host.page.ts` | selector="rjs-forecast-host" — — |

### 3.3 Accueil Unifié & Bascule Jambe 1 / Jambe 2 (`/modules`) (5)

| Clé Pivot | Nom de l’objet / fonction | Nature | Portée & Réutilisation | Fichier code / SQL | Signature / Rôle |
| :--- | :--- | :--- | :--- | :--- | :--- |
| `PF-IF0-0006` | `HomePage` | Composant Angular | Partagé Interface (Cadre 0) | `web/src/app/home/home.ts` | selector="app-home" — — |
| `PF-IF0-0007` | `PlanCardsComponent` | Composant Angular | Partagé Interface (Cadre 0) | `web/src/app/home/plan-cards.ts` | selector="rjs-plan-cards" — — |
| `PF-IF0-0008` | `SectionLandingPage` | Composant Angular | Partagé Interface (Cadre 0) | `web/src/app/home/section-landing.ts` | selector="rjs-section-landing" — — |
| `PF-IF0-0009` | `ZoneHomePage` | Composant Angular | Partagé Interface (Cadre 0) | `web/src/app/home/zone-home.ts` | selector="rjs-zone-home" — — |
| `PF-IF0-0010` | `zoneSectionCards` | Fonction TS exportée | Partagé Interface (Cadre 0) | `web/src/app/home/plan-cards.ts` | Une carte par grande section d'une zone, hors de sa vue d'ensemble : la même sur tous les accueils de zone. |

### 3.4 Plan du Site, Cartes & Parcours (125)

| Clé Pivot | Nom de l’objet / fonction | Nature | Portée & Réutilisation | Fichier code / SQL | Signature / Rôle |
| :--- | :--- | :--- | :--- | :--- | :--- |
| `PF-IF0-0011` | `CommandPalette` | Composant Angular | Partagé Interface (Cadre 0) | `web/src/app/plan/command-palette.ts` | selector="rjs-command-palette" — — |
| `PF-IF0-0012` | `JourneyBar` | Composant Angular | Partagé Interface (Cadre 0) | `web/src/app/plan/journey.ts` | selector="rjs-journey" — — |
| `PF-IF0-0013` | `JourneyResume` | Composant Angular | Partagé Interface (Cadre 0) | `web/src/app/plan/journey-resume.ts` | selector="rjs-journey-resume" — — |
| `PF-IF0-0014` | `PageTabs` | Composant Angular | Partagé Interface (Cadre 0) | `web/src/app/plan/page-tabs.component.ts` | selector="rjs-page-tabs" — — |
| `PF-IF0-0015` | `SectionPageMenu` | Composant Angular | Partagé Interface (Cadre 0) | `web/src/app/plan/section-page-menu.component.ts` | selector="rjs-section-page-menu" — — |
| `PF-IF0-0016` | `applicationModules` | Constante / Déclaration TS | Partagé Interface (Cadre 0) | `web/src/app/plan/application-navigation.ts` | Les modules applicatifs du site : les zones dont les sections sont numérotées. |
| `PF-IF0-0017` | `bandKey` | Constante / Déclaration TS | Partagé Interface (Cadre 0) | `web/src/app/plan/plan-order.ts` | — |
| `PF-IF0-0018` | `emptyTrail` | Constante / Déclaration TS | Partagé Interface (Cadre 0) | `web/src/app/plan/journey-model.ts` | — |
| `PF-IF0-0019` | `interfaceAuDemarrage` | Constante / Déclaration TS | Partagé Interface (Cadre 0) | `web/src/app/plan/interface-du-contenu.ts` | L'interface de l'adresse ouverte dans le navigateur, avant la première navigation. |
| `PF-IF0-0020` | `interfaceDeLAdresse` | Constante / Déclaration TS | Partagé Interface (Cadre 0) | `web/src/app/plan/interface-du-contenu.ts` | L'interface dont le contenu s'applique à une adresse : l'application de sa zone. Une interface spécifique qui a un fork de contenu (ap… |
| `PF-IF0-0021` | `journeyAddress` | Constante / Déclaration TS | Partagé Interface (Cadre 0) | `web/src/app/plan/journey-model.ts` | Toute page d'une zone du plan est une étape du parcours ; le portail et les adresses externes n'en sont pas. |
| `PF-IF0-0022` | `normalizeSearch` | Constante / Déclaration TS | Partagé Interface (Cadre 0) | `web/src/app/plan/quick-nav.ts` | Recherche sans accents ni casse : chaque mot saisi doit se retrouver dans le lien. |
| `PF-IF0-0023` | `OBJECT_FALLBACK` | Constante / Déclaration TS | Partagé Interface (Cadre 0) | `web/src/app/plan/site-plan.ts` | Le nom court d'une fiche quand ni son titre ni sa déclaration ne le donnent. |
| `PF-IF0-0024` | `objectKey` | Constante / Déclaration TS | Partagé Interface (Cadre 0) | `web/src/app/plan/plan-order.ts` | Le modèle de fiche d'une page : parent des vues de la fiche ouverte. |
| `PF-IF0-0025` | `objectTemplate` | Constante / Déclaration TS | Partagé Interface (Cadre 0) | `web/src/app/plan/site-plan.ts` | Le modèle de fiche garde sa clé quand sa liste change de page. |
| `PF-IF0-0026` | `PAGE_TABS_STYLES` | Constante / Déclaration TS | Partagé Interface (Cadre 0) | `web/src/app/plan/page-tabs.styles.ts` | Styles partagés entre les onglets BPM et leur simulation statique. |
| `PF-IF0-0027` | `PAGE_WORKSPACES` | Constante / Déclaration TS | Partagé Interface (Cadre 0) | `web/src/app/plan/page-workspaces.ts` | Un seul catalogue pour les routes, la profondeur du menu et le contexte des bandeaux. |
| `PF-IF0-0028` | `PIN_LIMIT` | Constante / Déclaration TS | Partagé Interface (Cadre 0) | `web/src/app/plan/shell-preferences.ts` | — |
| `PF-IF0-0029` | `PLAN_BANDS` | Constante / Déclaration TS | Partagé Interface (Cadre 0) | `web/src/app/plan/site-plan.ts` | — |
| `PF-IF0-0030` | `PLAN_DETAILS` | Constante / Déclaration TS | Partagé Interface (Cadre 0) | `web/src/app/plan/site-plan.ts` | Pages supplémentaires (détails) rattachées à une page pour le fil d'Ariane et le menu. |
| `PF-IF0-0031` | `PLAN_OBJECTS` | Constante / Déclaration TS | Partagé Interface (Cadre 0) | `web/src/app/plan/site-plan.ts` | Les fiches déclarées par les applications : un objet ouvert dans une page de menu. |
| `PF-IF0-0032` | `PLAN_OVERVIEW_TONE` | Constante / Déclaration TS | Partagé Interface (Cadre 0) | `web/src/app/plan/site-plan.ts` | Dominante commune du type « vue d'ensemble ». |
| `PF-IF0-0033` | `PLAN_ZONES` | Constante / Déclaration TS | Partagé Interface (Cadre 0) | `web/src/app/plan/site-plan.ts` | — |
| `PF-IF0-0034` | `planOrder` | Constante / Déclaration TS | Partagé Interface (Cadre 0) | `web/src/app/plan/plan-order.ts` | L'ordre des liens réglé dans le module Navigation system. Le plan garde ses destinations ; seules les listes qu'il projette (accueil, … |
| `PF-IF0-0035` | `planZone` | Constante / Déclaration TS | Partagé Interface (Cadre 0) | `web/src/app/plan/site-plan.ts` | — |
| `PF-IF0-0036` | `PORTAL_KEY` | Constante / Déclaration TS | Partagé Interface (Cadre 0) | `web/src/app/plan/plan-order.ts` | Les clés partagées par le plan, l'arbre des liens et les libellés. |
| `PF-IF0-0037` | `QUICK_GROUP_NAMES` | Constante / Déclaration TS | Partagé Interface (Cadre 0) | `web/src/app/plan/quick-nav.ts` | Groupes de la recherche rapide, en clair : liste système réglable (Réglages › Formats et listes). |
| `PF-IF0-0038` | `sectionHomeLink` | Constante / Déclaration TS | Partagé Interface (Cadre 0) | `web/src/app/plan/site-plan.ts` | — |
| `PF-IF0-0039` | `sectionKey` | Constante / Déclaration TS | Partagé Interface (Cadre 0) | `web/src/app/plan/plan-order.ts` | — |
| `PF-IF0-0040` | `SHELL_SHORTCUTS` | Constante / Déclaration TS | Partagé Interface (Cadre 0) | `web/src/app/plan/command-palette.ts` | Raccourcis du cadre, affichés dans l'aide (touche « ? »). |
| `PF-IF0-0041` | `SITE_NAVIGATION` | Constante / Déclaration TS | Partagé Interface (Cadre 0) | `web/src/app/plan/navigation-adapter.ts` | — |
| `PF-IF0-0042` | `TAB_LINKS` | Constante / Déclaration TS | Partagé Interface (Cadre 0) | `web/src/app/plan/tab-links.ts` | Les actions viennent des déclarations d’application ; la plateforme n’en porte aucune en propre. |
| `PF-IF0-0043` | `tabLinkKey` | Constante / Déclaration TS | Partagé Interface (Cadre 0) | `web/src/app/plan/tab-links.ts` | La clé d'un geste : son onglet et son paramètre, stable pour les libellés et l'ordre. |
| `PF-IF0-0044` | `tabLinksKey` | Constante / Déclaration TS | Partagé Interface (Cadre 0) | `web/src/app/plan/tab-links.ts` | Le parent des gestes d'un onglet dans l'arbre des liens. La vue principale partage l'adresse de sa page, dont les enfants sont déjà le… |
| `PF-IF0-0045` | `tabLinksOf` | Constante / Déclaration TS | Partagé Interface (Cadre 0) | `web/src/app/plan/tab-links.ts` | — |
| `PF-IF0-0046` | `textesDeLaPage` | Constante / Déclaration TS | Partagé Interface (Cadre 0) | `web/src/app/plan/interface-du-contenu.ts` | Garde de page : ses textes sont là avant son premier écran ('¦ texte' est un pipe pur, il ne se recalcule pas à leur arrivée). 'applic… |
| `PF-IF0-0047` | `TRAIL_LIMIT` | Constante / Déclaration TS | Partagé Interface (Cadre 0) | `web/src/app/plan/journey-model.ts` | Assez d'étapes pour une longue séance : revenir en arrière n'est jamais limité en pratique. |
| `PF-IF0-0048` | `zoneHomeLink` | Constante / Déclaration TS | Partagé Interface (Cadre 0) | `web/src/app/plan/site-plan.ts` | Entrée d'une zone : son accueil commun. |
| `PF-IF0-0049` | `zoneKey` | Constante / Déclaration TS | Partagé Interface (Cadre 0) | `web/src/app/plan/plan-order.ts` | — |
| `PF-IF0-0050` | `zoneOf` | Constante / Déclaration TS | Partagé Interface (Cadre 0) | `web/src/app/plan/quick-nav.ts` | La zone d'une adresse, pour décider si la période lue a un sens à l'arrivée. |
| `PF-IF0-0051` | `JourneyBack` | Directive Angular | Partagé Interface (Cadre 0) | `web/src/app/plan/journey.ts` | selector="a[journeyBack]" — — |
| `PF-IF0-0052` | `applicationNavigation` | Fonction TS exportée | Partagé Interface (Cadre 0) | `web/src/app/plan/application-navigation.ts` | La navigation complète d'un module applicatif, pour un public connecté ou visiteur. |
| `PF-IF0-0053` | `contextActions` | Fonction TS exportée | Partagé Interface (Cadre 0) | `web/src/app/plan/quick-nav.ts` | Les actions utiles là où l'on se trouve. Les créations viennent du catalogue des sous-pages (« Créer … ») de la zone courante, celles … |
| `PF-IF0-0054` | `contextLinks` | Fonction TS exportée | Partagé Interface (Cadre 0) | `web/src/app/plan/quick-nav.ts` | Les liens proches de l'adresse courante : le niveau supérieur, les autres vues de la page (ou de la fiche ouverte) et les pages voisin… |
| `PF-IF0-0055` | `hasPageMenu` | Fonction TS exportée | Partagé Interface (Cadre 0) | `web/src/app/plan/site-plan.ts` | Une section à plusieurs pages montre ses pages sous son grand bouton. |
| `PF-IF0-0056` | `hasSectionHome` | Fonction TS exportée | Partagé Interface (Cadre 0) | `web/src/app/plan/site-plan.ts` | Une section à plusieurs pages a son accueil, sauf si elle s'ouvre sur sa page représentative. |
| `PF-IF0-0057` | `injectCurrentUrl` | Fonction TS exportée | Partagé Interface (Cadre 0) | `web/src/app/plan/plan-context.ts` | L'adresse courante du routeur, mise à jour à chaque navigation aboutie. |
| `PF-IF0-0058` | `injectPageWorkspace` | Fonction TS exportée | Partagé Interface (Cadre 0) | `web/src/app/plan/page-workspace.ts` | () |
| `PF-IF0-0059` | `injectPlanContext` | Fonction TS exportée | Partagé Interface (Cadre 0) | `web/src/app/plan/plan-context.ts` | Le contexte de plan de l'adresse courante, enrichi du nom de l'objet ouvert. |
| `PF-IF0-0060` | `injectWorkspaceReturn` | Fonction TS exportée | Partagé Interface (Cadre 0) | `web/src/app/plan/page-workspace.ts` | Le lien du bandeau vers le niveau supérieur (page principale ou fiche ouverte), nommé comme dans le menu. Il suit le plan du site : st… |
| `PF-IF0-0061` | `locate` | Fonction TS exportée | Partagé Interface (Cadre 0) | `web/src/app/plan/site-plan.ts` | Situe une adresse dans le plan : portail, accueil de zone ou de section, page, sous-page, fiche ou détail rattaché. |
| `PF-IF0-0062` | `matchWorkspace` | Fonction TS exportée | Partagé Interface (Cadre 0) | `web/src/app/plan/page-workspaces.ts` | (path: string) |
| `PF-IF0-0063` | `menuPages` | Fonction TS exportée | Partagé Interface (Cadre 0) | `web/src/app/plan/site-plan.ts` | Les pages de menu d'une section, dans l'ordre réglé : sans les pages seulement repérables. |
| `PF-IF0-0064` | `normalizeUrl` | Fonction TS exportée | Partagé Interface (Cadre 0) | `web/src/app/plan/journey-model.ts` | (url: string) |
| `PF-IF0-0065` | `objectKey` | Fonction TS exportée | Partagé Interface (Cadre 0) | `web/src/app/plan/journey-model.ts` | L'adresse de l'objet qu'une étape visite (la fiche d'un projet pour toutes ses vues, le détail d'un poste) : deux étapes de même clé p… |
| `PF-IF0-0066` | `orderedZones` | Fonction TS exportée | Partagé Interface (Cadre 0) | `web/src/app/plan/site-plan.ts` | Les zones dans l'ordre réglé : bandes de l'accueil, puis zones de chaque bande. Sans réglage, l'ordre du plan. |
| `PF-IF0-0067` | `pageChildren` | Fonction TS exportée | Partagé Interface (Cadre 0) | `web/src/app/plan/site-plan.ts` | Les sous-pages d'une page ; une fiche ouverte ajoute son nœud et ses propres sous-pages. |
| `PF-IF0-0068` | `planContext` | Fonction TS exportée | Partagé Interface (Cadre 0) | `web/src/app/plan/site-plan.ts` | (url: string, objectLabel: string ¦ null = null) |
| `PF-IF0-0069` | `planTitle` | Fonction TS exportée | Partagé Interface (Cadre 0) | `web/src/app/plan/site-plan.ts` | Titre d'onglet des accueils génériques : « Section · Zone · RJS Forecast ». |
| `PF-IF0-0070` | `portalBands` | Fonction TS exportée | Partagé Interface (Cadre 0) | `web/src/app/plan/site-plan.ts` | Regroupe des zones déjà ordonnées en bandes du portail. Une bande prend la place de sa première zone ; une zone sans bande déclarée fo… |
| `PF-IF0-0071` | `publishObjectLabel` | Fonction TS exportée | Partagé Interface (Cadre 0) | `web/src/app/plan/plan-context.ts` | Une fiche publie le nom de l'objet qu'elle affiche (à appeler dans un contexte d'injection) : fil d'Ariane, menu, parcours et titre de… |
| `PF-IF0-0072` | `recordVisit` | Fonction TS exportée | Partagé Interface (Cadre 0) | `web/src/app/plan/journey-model.ts` | Le parcours est une suite d'étapes et un curseur. - Revenir (bouton, navigateur) déplace le curseur sans rien perdre. - Rejoindre l'ét… |
| `PF-IF0-0073` | `removeVisits` | Fonction TS exportée | Partagé Interface (Cadre 0) | `web/src/app/plan/journey-model.ts` | Un parcours guidé confirmé (assistant de démarrage…) n'a plus d'étapes où revenir : elles sont retirées du parcours, le curseur reste … |
| `PF-IF0-0074` | `sameStep` | Fonction TS exportée | Partagé Interface (Cadre 0) | `web/src/app/plan/journey-model.ts` | Deux adresses identiques à l'ordre des paramètres près désignent la même étape. |
| `PF-IF0-0075` | `searchLinks` | Fonction TS exportée | Partagé Interface (Cadre 0) | `web/src/app/plan/quick-nav.ts` | Filtre et classe des liens : le libellé d'abord, puis l'emplacement, puis la description. À score égal, la zone où l'on se trouve pass… |
| `PF-IF0-0076` | `sectionEntry` | Fonction TS exportée | Partagé Interface (Cadre 0) | `web/src/app/plan/site-plan.ts` | La destination d'une grande entrée de section : son accueil ou sa page utile. |
| `PF-IF0-0077` | `sectionMark` | Fonction TS exportée | Partagé Interface (Cadre 0) | `web/src/app/plan/site-plan.ts` | Le repère d'une section : dans un module applicatif, son rang parmi les sections visibles (01, 02…), qui suit l'ordre réglé et le publ… |
| `PF-IF0-0078` | `siteDestinations` | Fonction TS exportée | Partagé Interface (Cadre 0) | `web/src/app/plan/quick-nav.ts` | Toutes les destinations du plan ouvertes à ce public : zones, accueils de section, pages et sous-pages. |
| `PF-IF0-0079` | `suivreLInterfaceDuContenu` | Fonction TS exportée | Partagé Interface (Cadre 0) | `web/src/app/plan/interface-du-contenu.ts` | Suit l'interface ouverte (au démarrage, puis avant chaque page affichée : ResolveEnd précède la création des écrans), pour que chaque … |
| `PF-IF0-0080` | `togglePin` | Fonction TS exportée | Partagé Interface (Cadre 0) | `web/src/app/plan/shell-preferences.ts` | (pins: PinnedPage[], pin: PinnedPage) |
| `PF-IF0-0081` | `trailGroups` | Fonction TS exportée | Partagé Interface (Cadre 0) | `web/src/app/plan/journey-model.ts` | Le parcours rangé comme le plan : zone et section en tête, pages puis détails en dessous, dans l'ordre parcouru. |
| `PF-IF0-0082` | `uniqueLinks` | Fonction TS exportée | Partagé Interface (Cadre 0) | `web/src/app/plan/quick-nav.ts` | Une même adresse n'apparaît qu'une fois : le groupe le plus proche du contexte la garde. |
| `PF-IF0-0083` | `visitLabel` | Fonction TS exportée | Partagé Interface (Cadre 0) | `web/src/app/plan/journey-model.ts` | (url: string, objectLabel: string ¦ null = null) |
| `PF-IF0-0084` | `visitLevel` | Fonction TS exportée | Partagé Interface (Cadre 0) | `web/src/app/plan/journey-model.ts` | Une étape hérite du niveau de sa destination dans le plan : un accueil de zone ou de section est une « section », une page de menu une… |
| `PF-IF0-0085` | `workspaceContextQuery` | Fonction TS exportée | Partagé Interface (Cadre 0) | `web/src/app/plan/page-workspace.ts` | Seul le contexte de lecture accompagne un changement de vue, jamais une commande ouverte. |
| `PF-IF0-0086` | `zoneSections` | Fonction TS exportée | Partagé Interface (Cadre 0) | `web/src/app/plan/site-plan.ts` | Les sections d'une zone visibles pour ce public : 'connected' = un user est connecté. |
| `PF-IF0-0087` | `JourneyGroup` | Interface / Contrat TS | Partagé Interface (Cadre 0) | `web/src/app/plan/journey-model.ts` | Des étapes consécutives d'une même section : l'en-tête porte la zone et la section, une seule fois. |
| `PF-IF0-0088` | `JourneyStep` | Interface / Contrat TS | Partagé Interface (Cadre 0) | `web/src/app/plan/journey-model.ts` | — |
| `PF-IF0-0089` | `JourneyTrail` | Interface / Contrat TS | Partagé Interface (Cadre 0) | `web/src/app/plan/journey-model.ts` | — |
| `PF-IF0-0090` | `JourneyVisit` | Interface / Contrat TS | Partagé Interface (Cadre 0) | `web/src/app/plan/journey-model.ts` | — |
| `PF-IF0-0091` | `PageWorkspace` | Interface / Contrat TS | Partagé Interface (Cadre 0) | `web/src/app/plan/page-workspace.ts` | Une vue spécialisée décrit son intention ; les modules conservent leurs lectures et commandes. |
| `PF-IF0-0092` | `PinnedPage` | Interface / Contrat TS | Partagé Interface (Cadre 0) | `web/src/app/plan/shell-preferences.ts` | Une page épinglée : son adresse (sans la lecture en cours) et le nom affiché au moment de l'épingler. |
| `PF-IF0-0093` | `PlanBand` | Interface / Contrat TS | Partagé Interface (Cadre 0) | `web/src/app/plan/site-plan.ts` | — |
| `PF-IF0-0094` | `PlanCard` | Interface / Contrat TS | Partagé Interface (Cadre 0) | `web/src/app/plan/site-plan.ts` | Carte de destination commune aux accueils de zone et de section. |
| `PF-IF0-0095` | `PlanContext` | Interface / Contrat TS | Partagé Interface (Cadre 0) | `web/src/app/plan/site-plan.ts` | Le contexte d'une adresse, lu par tout le cadre : surtitre et titre du bandeau, lien vers le niveau supérieur, onglets des sous-pages … |
| `PF-IF0-0096` | `PlanCrumb` | Interface / Contrat TS | Partagé Interface (Cadre 0) | `web/src/app/plan/site-plan.ts` | — |
| `PF-IF0-0097` | `PlanLocation` | Interface / Contrat TS | Partagé Interface (Cadre 0) | `web/src/app/plan/site-plan.ts` | — |
| `PF-IF0-0098` | `PlanObject` | Interface / Contrat TS | Partagé Interface (Cadre 0) | `web/src/app/plan/site-plan.ts` | Objet ouvert dans une page (fiche) : ses sous-pages deviennent les onglets du bandeau. |
| `PF-IF0-0099` | `PlanPage` | Interface / Contrat TS | Partagé Interface (Cadre 0) | `web/src/app/plan/site-plan.ts` | — |
| `PF-IF0-0100` | `PlanSection` | Interface / Contrat TS | Partagé Interface (Cadre 0) | `web/src/app/plan/site-plan.ts` | — |
| `PF-IF0-0101` | `PlanTab` | Interface / Contrat TS | Partagé Interface (Cadre 0) | `web/src/app/plan/site-plan.ts` | Un onglet du bandeau ; 'links' : ses gestes, ouverts en liste verticale sous l'onglet. |
| `PF-IF0-0102` | `PlanTabLink` | Interface / Contrat TS | Partagé Interface (Cadre 0) | `web/src/app/plan/tab-links.ts` | — |
| `PF-IF0-0103` | `PlanZone` | Interface / Contrat TS | Partagé Interface (Cadre 0) | `web/src/app/plan/site-plan.ts` | — |
| `PF-IF0-0104` | `QuickLink` | Interface / Contrat TS | Partagé Interface (Cadre 0) | `web/src/app/plan/quick-nav.ts` | — |
| `PF-IF0-0105` | `TabLink` | Interface / Contrat TS | Partagé Interface (Cadre 0) | `web/src/app/plan/tab-links.ts` | — |
| `PF-IF0-0106` | `WorkspaceDestination` | Interface / Contrat TS | Partagé Interface (Cadre 0) | `web/src/app/plan/page-workspaces.ts` | — |
| `PF-IF0-0107` | `CommandPalette.close` | Méthode publique TS | Partagé Interface (Cadre 0) | `web/src/app/plan/command-palette.ts` | () |
| `PF-IF0-0108` | `CommandPalette.open` | Méthode publique TS | Partagé Interface (Cadre 0) | `web/src/app/plan/command-palette.ts` | (mode: 'go' ¦ 'help' = 'go') |
| `PF-IF0-0109` | `CommandPalette.toggle` | Méthode publique TS | Partagé Interface (Cadre 0) | `web/src/app/plan/command-palette.ts` | () |
| `PF-IF0-0110` | `Journey.back` | Méthode publique TS | Partagé Interface (Cadre 0) | `web/src/app/plan/journey.ts` | (fallback = '/tableau-de-bord') |
| `PF-IF0-0111` | `Journey.forward` | Méthode publique TS | Partagé Interface (Cadre 0) | `web/src/app/plan/journey.ts` | () |
| `PF-IF0-0112` | `Journey.jump` | Méthode publique TS | Partagé Interface (Cadre 0) | `web/src/app/plan/journey.ts` | Rejoindre directement une étape du parcours, en arrière comme en avant. |
| `PF-IF0-0113` | `Journey.resume` | Méthode publique TS | Partagé Interface (Cadre 0) | `web/src/app/plan/journey.ts` | Reprendre là où l'on s'était arrêté : la dernière étape du parcours. |
| `PF-IF0-0114` | `Journey.toStart` | Méthode publique TS | Partagé Interface (Cadre 0) | `web/src/app/plan/journey.ts` | Revenir à la première étape : tout le parcours reste disponible en avant. |
| `PF-IF0-0115` | `PageObjectLabels.labelFor` | Méthode publique TS | Partagé Interface (Cadre 0) | `web/src/app/plan/plan-context.ts` | Le nom de l'objet ouvert à cette adresse (ou à l'une de ses sous-pages), s'il est connu. |
| `PF-IF0-0116` | `PageObjectLabels.set` | Méthode publique TS | Partagé Interface (Cadre 0) | `web/src/app/plan/plan-context.ts` | 'link' est l'adresse canonique de la fiche ; un libellé vide l'efface. |
| `PF-IF0-0117` | `PinnedPages.has` | Méthode publique TS | Partagé Interface (Cadre 0) | `web/src/app/plan/shell-preferences.ts` | (url: string) |
| `PF-IF0-0118` | `PinnedPages.remove` | Méthode publique TS | Partagé Interface (Cadre 0) | `web/src/app/plan/shell-preferences.ts` | (link: string) |
| `PF-IF0-0119` | `PinnedPages.rename` | Méthode publique TS | Partagé Interface (Cadre 0) | `web/src/app/plan/shell-preferences.ts` | Une fiche épinglée avant d'être nommée reprend son nom dès que la page le publie. |
| `PF-IF0-0120` | `PinnedPages.toggle` | Méthode publique TS | Partagé Interface (Cadre 0) | `web/src/app/plan/shell-preferences.ts` | (url: string, label: string, hint: string) |
| `PF-IF0-0121` | `ShellPreferences.setDensity` | Méthode publique TS | Partagé Interface (Cadre 0) | `web/src/app/plan/shell-preferences.ts` | (density: ShellDensity) |
| `PF-IF0-0122` | `ShellPreferences.setSingleKeys` | Méthode publique TS | Partagé Interface (Cadre 0) | `web/src/app/plan/shell-preferences.ts` | (keys: boolean) |
| `PF-IF0-0123` | `ShellPreferences.toggleFocus` | Méthode publique TS | Partagé Interface (Cadre 0) | `web/src/app/plan/shell-preferences.ts` | () |
| `PF-IF0-0124` | `Journey` | Service / Store Angular | Partagé Interface (Cadre 0) | `web/src/app/plan/journey.ts` | providedIn: root — — |
| `PF-IF0-0125` | `PageObjectLabels` | Service / Store Angular | Partagé Interface (Cadre 0) | `web/src/app/plan/plan-context.ts` | providedIn: root — — |
| `PF-IF0-0126` | `PageTabsNote` | Service / Store Angular | Partagé Interface (Cadre 0) | `web/src/app/plan/plan-context.ts` | providedIn: root — — |
| `PF-IF0-0127` | `PinnedPages` | Service / Store Angular | Partagé Interface (Cadre 0) | `web/src/app/plan/shell-preferences.ts` | providedIn: root — — |
| `PF-IF0-0128` | `ShellPreferences` | Service / Store Angular | Partagé Interface (Cadre 0) | `web/src/app/plan/shell-preferences.ts` | providedIn: root — — |
| `PF-IF0-0129` | `JourneyLevel` | Type TS | Partagé Interface (Cadre 0) | `web/src/app/plan/journey-model.ts` | Le niveau hiérarchique d'une étape, celui du Navigation system : section, page ou détail. |
| `PF-IF0-0130` | `PlanAudience` | Type TS | Partagé Interface (Cadre 0) | `web/src/app/plan/site-plan.ts` | 'visitor' : seulement sans user connecté (« Démarrer un projet » : le projet de vie naît avec son user). Réservé : 'sponsor', un user … |
| `PF-IF0-0131` | `PlanBandId` | Type TS | Partagé Interface (Cadre 0) | `web/src/app/plan/site-plan.ts` | Les bandes de l'accueil ; une application peut déclarer la sienne ('ApplicationDeclaration.band'). |
| `PF-IF0-0132` | `PlanLocationKind` | Type TS | Partagé Interface (Cadre 0) | `web/src/app/plan/site-plan.ts` | — |
| `PF-IF0-0133` | `QuickGroup` | Type TS | Partagé Interface (Cadre 0) | `web/src/app/plan/quick-nav.ts` | — |
| `PF-IF0-0134` | `QuickKind` | Type TS | Partagé Interface (Cadre 0) | `web/src/app/plan/quick-nav.ts` | — |
| `PF-IF0-0135` | `ShellDensity` | Type TS | Partagé Interface (Cadre 0) | `web/src/app/plan/shell-preferences.ts` | — |
