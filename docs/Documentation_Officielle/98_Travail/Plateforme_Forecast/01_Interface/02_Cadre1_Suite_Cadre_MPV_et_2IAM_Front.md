# Interface · Cadre 1 MPV (`suite-cadre`) & Directives 2IAM Front

> **Clé Pivot de l’élément** : `PF-IF1-0001` .. `PF-IF1-0055` (onglet Excel : `01b_IFACE_Cadre1_MPV_2IAM` dans `00_PILOTAGE-REVUE-PLATEFORME-FORECAST.xlsx`)  
> **Position dans l’architecture** : Couche supérieure · Interface (Cadre 1 · Poupée Russe)  
> **Périmètre** : Coquille réutilisable alignée sur *Mon projet de vie* (`rjs-suite-shell`), composants KPI/Badge/Filtre et directives `2IAM`.  
> **Inventaire** : **16 fichiers** (16 code/config · 0 SQL) · **55 objets & fonctions code**.

---

## 1. En-tête — Fichiers de rattachement (Code & SQL)

| Fichier (code ou SQL) | Type | Portée | Statut Gel J1 | Objets / Fonctions | Rôle résumé |
| :--- | :--- | :--- | :--- | ---: | :--- |
| `web/src/app/suite-cadre/index.ts` | TS | Partagé Interface (Cadre 1) | Ouvert | 17 | — |
| `web/src/app/suite-cadre/rjs-2iam.directive.ts` | TS | Partagé Interface (Cadre 1) | Ouvert | 8 | — |
| `web/src/app/suite-cadre/suite-badge.component.ts` | TS | Partagé Interface (Cadre 1) | Ouvert | 1 | — |
| `web/src/app/suite-cadre/suite-cadre.types.ts` | TS | Partagé Interface (Cadre 1) | Ouvert | 16 | Contrats publics du Cadre 1 ('suite-cadre') — Poupée Russe générique réutilisable alignée sur la grammaire visuelle Forecast (*Mon projet de vie* / 'data-inter… |
| `web/src/app/suite-cadre/suite-command-palette.component.ts` | TS | Partagé Interface (Cadre 1) | Ouvert | 1 | — |
| `web/src/app/suite-cadre/suite-drawer.component.ts` | TS | Partagé Interface (Cadre 1) | Ouvert | 2 | — |
| `web/src/app/suite-cadre/suite-gantt-view.component.ts` | TS | Partagé Interface (Cadre 1) | Ouvert | 1 | — |
| `web/src/app/suite-cadre/suite-gauge.component.ts` | TS | Partagé Interface (Cadre 1) | Ouvert | 1 | — |
| `web/src/app/suite-cadre/suite-kpi-strip.component.ts` | TS | Partagé Interface (Cadre 1) | Ouvert | 1 | — |
| `web/src/app/suite-cadre/suite-markdown-view.component.ts` | TS | Partagé Interface (Cadre 1) | Ouvert | 1 | — |
| `web/src/app/suite-cadre/suite-ops-report-button.component.ts` | TS | Partagé Interface (Cadre 1) | Ouvert | 1 | — |
| `web/src/app/suite-cadre/suite-shell.component.ts` | TS | Partagé Interface (Cadre 1) | Ouvert | 1 | — |
| `web/src/app/suite-cadre/suite-sparkline.component.ts` | TS | Partagé Interface (Cadre 1) | Ouvert | 1 | — |
| `web/src/app/suite-cadre/suite-timeline.component.ts` | TS | Partagé Interface (Cadre 1) | Ouvert | 1 | — |
| `web/src/app/suite-cadre/suite-toolbar.component.ts` | TS | Partagé Interface (Cadre 1) | Ouvert | 1 | — |
| `web/src/app/suite-cadre/suite-uptime-bar.component.ts` | TS | Partagé Interface (Cadre 1) | Ouvert | 1 | — |

---

## 2. Références vers la Documentation Officielle & de Travail (lien par Clé Pivot)

| Document lié | Statut | Plage de Clés Pivots (`.md` ↔ `.xlsx`) | Lignes reliées | Citations exactes (doc) | Fichier PDF |
| :--- | :--- | :--- | ---: | ---: | :--- |
| **RJSF-DA-00** — Vision & Architecture d’Ensemble (Bi-Jambe V2.0) | Officiel · Architecture (Chapeau) | `PF-IF1-0001` .. `PF-IF1-0055` | 55 | 30 | `docs/Documentation_Officielle/02_Architecture/RJSF-DA-00_Plateforme-Forecast-Globale_Vision-et-Architecture-Ensemble.pdf` |
| **RJSF-DEV-02** — Forge Forecast — Spécification Interface V1 & Console CHUB | Travail (98_Travail) | `PF-IF1-0001` .. `PF-IF1-0055` | 55 | 30 | `docs/Documentation_Officielle/98_Travail/Forge_Forecast/RJSF-DEV-02_Forge-Forecast_Specification-Interface-V1-et-Parcours-2IAM_v0.1.pdf` |
| **2IAM-FC-01** — 2IAM Forecast — Implémentation Plateforme & Forge | Travail (98_Travail) | `PF-IF1-0001` .. `PF-IF1-0055` | 55 | 30 | `docs/Documentation_Officielle/98_Travail/2IAM/2IAM-FC-01_2IAM-Forecast_Implementation-Plateforme-et-Forge_v0.2.pdf` |
| **2IAM-01** — 2IAM — Spécification Générale Autonome | Travail (98_Travail) | `PF-IF1-0001` .. `PF-IF1-0055` | 55 | 30 | `docs/Documentation_Officielle/98_Travail/2IAM/2IAM-01_Interface-IA-Machine_Specification-Generale_v0.2.pdf` |
| **RJSF-DE-01** — Dossier d’Architecture Exploitation & Bi-Moteur | Officiel · Architecture | `PF-IF1-0040` .. `PF-IF1-0055` | 16 | 16 | `docs/Documentation_Officielle/02_Architecture/3_Plateforme_Forecast_Exploitation/RJSF-DE-01_Plateforme-Forecast_Dossier-architecture.pdf` |
| **RJSF-J2-2M-04** — Raccordement Forecast, 13 Demandes CHUB.2IAM.* & Recette | Intermédiaire v0.3 (04_Exploitation) | `PF-IF1-0002` .. `PF-IF1-0026` | 11 | 11 | `docs/Documentation_Officielle/04_Forecast_Exploitation_v0.1/1_Technologie_2IAM/2_Specifications_2IAM/RJSF-J2-2M-04_2IAM_Integration-Forecast-CHUB-et-Forge_v0.3.pdf` |
| **RJSF-J2-2M-01** — Architecture du Moteur 2IAM (2M_ · v2.0.0) | Intermédiaire v0.3 (04_Exploitation) | `PF-IF1-0002` .. `PF-IF1-0009` | 8 | 8 | `docs/Documentation_Officielle/04_Forecast_Exploitation_v0.1/1_Technologie_2IAM/1_Architecture_Moteur_2M/RJSF-J2-2M-01_Moteur-2IAM_Architecture-et-Pistons_v0.3.pdf` |
| **OUT-SUP-02** — Spécification Outil Disponibilité, Sondes & SLO | Officiel · Opérationnel | `PF-IF1-0014` .. `PF-IF1-0021` | 2 | 2 | `docs/Documentation_Officielle/03_Operationnel/2_Outils_Exploitation/3_Supervision/OUT-SUP-02_Specification-Disponibilite-Sondes-et-SLO_v2.0.pdf` |
| **OUT-SUP-01** — Spécification Outil Supervision Métriques, Alertes & OBS | Officiel · Opérationnel | `PF-IF1-0018` .. `PF-IF1-0018` | 1 | 1 | `docs/Documentation_Officielle/03_Operationnel/2_Outils_Exploitation/3_Supervision/OUT-SUP-01_Specification-Supervision-Metriques-Alertes-et-OBS_v2.0.pdf` |

---

## 3. Catalogue organisé de haut en bas (Colonne 1 = Clé Pivot identique au `.xlsx`)

### 3.1 Coquille Visuelle MPV (`<rjs-suite-shell>`, rail 5 modules, mobile) (1)

| Clé Pivot | Nom de l’objet / fonction | Nature | Portée & Réutilisation | Fichier code / SQL | Signature / Rôle |
| :--- | :--- | :--- | :--- | :--- | :--- |
| `PF-IF1-0001` | `SuiteShellComponent` | Composant Angular | Partagé Interface (Cadre 1) | `web/src/app/suite-cadre/suite-shell.component.ts` | selector="rjs-suite-shell" — — |

### 3.2 Directives & Contrats 2IAM Front (`[rjs2iam]`, `[rjs2iamStatusFor]`) (8)

| Clé Pivot | Nom de l’objet / fonction | Nature | Portée & Réutilisation | Fichier code / SQL | Signature / Rôle |
| :--- | :--- | :--- | :--- | :--- | :--- |
| `PF-IF1-0002` | `Rjs2iamDirective` | Directive Angular | Partagé Interface (Cadre 1) | `web/src/app/suite-cadre/rjs-2iam.directive.ts` | selector="[rjs2iam]" — — |
| `PF-IF1-0003` | `Rjs2iamStatusForDirective` | Directive Angular | Partagé Interface (Cadre 1) | `web/src/app/suite-cadre/rjs-2iam.directive.ts` | selector="[rjs2iamStatusFor]" — — |
| `PF-IF1-0004` | `Rjs2iamActionResult` | Interface / Contrat TS | Partagé Interface (Cadre 1) | `web/src/app/suite-cadre/rjs-2iam.directive.ts` | — |
| `PF-IF1-0005` | `Rjs2iamDirective.attributExtrait` | Méthode publique TS | Partagé Interface (Cadre 1) | `web/src/app/suite-cadre/rjs-2iam.directive.ts` | () |
| `PF-IF1-0006` | `Rjs2iamDirective.backendSeqExtrait` | Méthode publique TS | Partagé Interface (Cadre 1) | `web/src/app/suite-cadre/rjs-2iam.directive.ts` | () |
| `PF-IF1-0007` | `Rjs2iamDirective.seqExtrait` | Méthode publique TS | Partagé Interface (Cadre 1) | `web/src/app/suite-cadre/rjs-2iam.directive.ts` | () |
| `PF-IF1-0008` | `Rjs2iamDirective.targetSeqExtrait` | Méthode publique TS | Partagé Interface (Cadre 1) | `web/src/app/suite-cadre/rjs-2iam.directive.ts` | () |
| `PF-IF1-0009` | `Rjs2iamStatusForDirective.statusSeqExtrait` | Méthode publique TS | Partagé Interface (Cadre 1) | `web/src/app/suite-cadre/rjs-2iam.directive.ts` | () |

### 3.3 Composants Visuels Partagés Cadre 1 (KPIs, Badges, Filtres, Bannières) (30)

| Clé Pivot | Nom de l’objet / fonction | Nature | Portée & Réutilisation | Fichier code / SQL | Signature / Rôle |
| :--- | :--- | :--- | :--- | :--- | :--- |
| `PF-IF1-0010` | `SuiteBadgeComponent` | Composant Angular | Partagé Interface (Cadre 1) | `web/src/app/suite-cadre/suite-badge.component.ts` | selector="rjs-suite-badge" — — |
| `PF-IF1-0011` | `SuiteCommandPaletteComponent` | Composant Angular | Partagé Interface (Cadre 1) | `web/src/app/suite-cadre/suite-command-palette.component.ts` | selector="rjs-suite-command-palette" — — |
| `PF-IF1-0012` | `SuiteDrawerComponent` | Composant Angular | Partagé Interface (Cadre 1) | `web/src/app/suite-cadre/suite-drawer.component.ts` | selector="rjs-suite-drawer" — — |
| `PF-IF1-0013` | `SuiteGanttViewComponent` | Composant Angular | Partagé Interface (Cadre 1) | `web/src/app/suite-cadre/suite-gantt-view.component.ts` | selector="rjs-suite-gantt-view" — — |
| `PF-IF1-0014` | `SuiteGaugeComponent` | Composant Angular | Partagé Interface (Cadre 1) | `web/src/app/suite-cadre/suite-gauge.component.ts` | selector="rjs-suite-gauge" — — |
| `PF-IF1-0015` | `SuiteKpiStripComponent` | Composant Angular | Partagé Interface (Cadre 1) | `web/src/app/suite-cadre/suite-kpi-strip.component.ts` | selector="rjs-suite-kpi-strip" — — |
| `PF-IF1-0016` | `SuiteMarkdownViewComponent` | Composant Angular | Partagé Interface (Cadre 1) | `web/src/app/suite-cadre/suite-markdown-view.component.ts` | selector="rjs-suite-markdown-view" — — |
| `PF-IF1-0017` | `SuiteOpsReportButtonComponent` | Composant Angular | Partagé Interface (Cadre 1) | `web/src/app/suite-cadre/suite-ops-report-button.component.ts` | selector="rjs-suite-ops-report-button" — — |
| `PF-IF1-0018` | `SuiteSparklineComponent` | Composant Angular | Partagé Interface (Cadre 1) | `web/src/app/suite-cadre/suite-sparkline.component.ts` | selector="rjs-suite-sparkline" — — |
| `PF-IF1-0019` | `SuiteTimelineComponent` | Composant Angular | Partagé Interface (Cadre 1) | `web/src/app/suite-cadre/suite-timeline.component.ts` | selector="rjs-suite-timeline" — — |
| `PF-IF1-0020` | `SuiteToolbarComponent` | Composant Angular | Partagé Interface (Cadre 1) | `web/src/app/suite-cadre/suite-toolbar.component.ts` | selector="rjs-suite-toolbar" — — |
| `PF-IF1-0021` | `SuiteUptimeBarComponent` | Composant Angular | Partagé Interface (Cadre 1) | `web/src/app/suite-cadre/suite-uptime-bar.component.ts` | selector="rjs-suite-uptime-bar" — — |
| `PF-IF1-0022` | `SuiteDrawerComponent.onEscape` | Méthode publique TS | Partagé Interface (Cadre 1) | `web/src/app/suite-cadre/suite-drawer.component.ts` | () |
| `PF-IF1-0023` | `export*:./suite-cadre.types` | Ré-export baril TS | Partagé Interface (Cadre 1) | `web/src/app/suite-cadre/index.ts` | Ré-export complet de ./suite-cadre.types |
| `PF-IF1-0024` | `Rjs2iamActionResult` | Ré-export TS | Partagé Interface (Cadre 1) | `web/src/app/suite-cadre/index.ts` | Depuis ./rjs-2iam.directive |
| `PF-IF1-0025` | `Rjs2iamDirective` | Ré-export TS | Partagé Interface (Cadre 1) | `web/src/app/suite-cadre/index.ts` | Depuis ./rjs-2iam.directive |
| `PF-IF1-0026` | `Rjs2iamStatusForDirective` | Ré-export TS | Partagé Interface (Cadre 1) | `web/src/app/suite-cadre/index.ts` | Depuis ./rjs-2iam.directive |
| `PF-IF1-0027` | `SuiteBadgeComponent` | Ré-export TS | Partagé Interface (Cadre 1) | `web/src/app/suite-cadre/index.ts` | Depuis ./suite-badge.component |
| `PF-IF1-0028` | `SuiteCommandPaletteComponent` | Ré-export TS | Partagé Interface (Cadre 1) | `web/src/app/suite-cadre/index.ts` | Depuis ./suite-command-palette.component |
| `PF-IF1-0029` | `SuiteDrawerComponent` | Ré-export TS | Partagé Interface (Cadre 1) | `web/src/app/suite-cadre/index.ts` | Depuis ./suite-drawer.component |
| `PF-IF1-0030` | `SuiteGanttViewComponent` | Ré-export TS | Partagé Interface (Cadre 1) | `web/src/app/suite-cadre/index.ts` | Depuis ./suite-gantt-view.component |
| `PF-IF1-0031` | `SuiteGaugeComponent` | Ré-export TS | Partagé Interface (Cadre 1) | `web/src/app/suite-cadre/index.ts` | Depuis ./suite-gauge.component |
| `PF-IF1-0032` | `SuiteKpiStripComponent` | Ré-export TS | Partagé Interface (Cadre 1) | `web/src/app/suite-cadre/index.ts` | Depuis ./suite-kpi-strip.component |
| `PF-IF1-0033` | `SuiteMarkdownViewComponent` | Ré-export TS | Partagé Interface (Cadre 1) | `web/src/app/suite-cadre/index.ts` | Depuis ./suite-markdown-view.component |
| `PF-IF1-0034` | `SuiteOpsReportButtonComponent` | Ré-export TS | Partagé Interface (Cadre 1) | `web/src/app/suite-cadre/index.ts` | Depuis ./suite-ops-report-button.component |
| `PF-IF1-0035` | `SuiteShellComponent` | Ré-export TS | Partagé Interface (Cadre 1) | `web/src/app/suite-cadre/index.ts` | Depuis ./suite-shell.component |
| `PF-IF1-0036` | `SuiteSparklineComponent` | Ré-export TS | Partagé Interface (Cadre 1) | `web/src/app/suite-cadre/index.ts` | Depuis ./suite-sparkline.component |
| `PF-IF1-0037` | `SuiteTimelineComponent` | Ré-export TS | Partagé Interface (Cadre 1) | `web/src/app/suite-cadre/index.ts` | Depuis ./suite-timeline.component |
| `PF-IF1-0038` | `SuiteToolbarComponent` | Ré-export TS | Partagé Interface (Cadre 1) | `web/src/app/suite-cadre/index.ts` | Depuis ./suite-toolbar.component |
| `PF-IF1-0039` | `SuiteUptimeBarComponent` | Ré-export TS | Partagé Interface (Cadre 1) | `web/src/app/suite-cadre/index.ts` | Depuis ./suite-uptime-bar.component |

### 3.4 Contrats & Types Cadre 1 (`SuitePartTone`, `SuiteNavItem`, `SuiteKpi`…) (16)

| Clé Pivot | Nom de l’objet / fonction | Nature | Portée & Réutilisation | Fichier code / SQL | Signature / Rôle |
| :--- | :--- | :--- | :--- | :--- | :--- |
| `PF-IF1-0040` | `SuiteBannerAlert` | Interface / Contrat TS | Partagé Interface (Cadre 1) | `web/src/app/suite-cadre/suite-cadre.types.ts` | — |
| `PF-IF1-0041` | `SuiteBridgeItem` | Interface / Contrat TS | Partagé Interface (Cadre 1) | `web/src/app/suite-cadre/suite-cadre.types.ts` | — |
| `PF-IF1-0042` | `SuiteCreateItem` | Interface / Contrat TS | Partagé Interface (Cadre 1) | `web/src/app/suite-cadre/suite-cadre.types.ts` | — |
| `PF-IF1-0043` | `SuiteEngineStatus` | Interface / Contrat TS | Partagé Interface (Cadre 1) | `web/src/app/suite-cadre/suite-cadre.types.ts` | — |
| `PF-IF1-0044` | `SuiteGanttItem` | Interface / Contrat TS | Partagé Interface (Cadre 1) | `web/src/app/suite-cadre/suite-cadre.types.ts` | — |
| `PF-IF1-0045` | `SuiteKpi` | Interface / Contrat TS | Partagé Interface (Cadre 1) | `web/src/app/suite-cadre/suite-cadre.types.ts` | — |
| `PF-IF1-0046` | `SuiteNavItem` | Interface / Contrat TS | Partagé Interface (Cadre 1) | `web/src/app/suite-cadre/suite-cadre.types.ts` | — |
| `PF-IF1-0047` | `SuiteOpsEventDraft` | Interface / Contrat TS | Partagé Interface (Cadre 1) | `web/src/app/suite-cadre/suite-cadre.types.ts` | — |
| `PF-IF1-0048` | `SuiteRailFocus` | Interface / Contrat TS | Partagé Interface (Cadre 1) | `web/src/app/suite-cadre/suite-cadre.types.ts` | — |
| `PF-IF1-0049` | `SuiteSearchResult` | Interface / Contrat TS | Partagé Interface (Cadre 1) | `web/src/app/suite-cadre/suite-cadre.types.ts` | — |
| `PF-IF1-0050` | `SuiteStepItem` | Interface / Contrat TS | Partagé Interface (Cadre 1) | `web/src/app/suite-cadre/suite-cadre.types.ts` | — |
| `PF-IF1-0051` | `SuiteTimelineItem` | Interface / Contrat TS | Partagé Interface (Cadre 1) | `web/src/app/suite-cadre/suite-cadre.types.ts` | — |
| `PF-IF1-0052` | `SuiteToastNotice` | Interface / Contrat TS | Partagé Interface (Cadre 1) | `web/src/app/suite-cadre/suite-cadre.types.ts` | — |
| `PF-IF1-0053` | `SuiteUptimeDay` | Interface / Contrat TS | Partagé Interface (Cadre 1) | `web/src/app/suite-cadre/suite-cadre.types.ts` | — |
| `PF-IF1-0054` | `SuitePartTone` | Type TS | Partagé Interface (Cadre 1) | `web/src/app/suite-cadre/suite-cadre.types.ts` | Les 5 teintes natives définies dans 'web/src/app/presentation/styles/_tokens.scss' ('$part-keys'). |
| `PF-IF1-0055` | `SuiteTone` | Type TS | Partagé Interface (Cadre 1) | `web/src/app/suite-cadre/suite-cadre.types.ts` | Contrats publics du Cadre 1 ('suite-cadre') — Poupée Russe générique réutilisable alignée sur la grammaire visuelle Forecast (*Mon pro… |
