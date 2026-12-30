---
titre: Interfaces réutilisables et contrats des écrans N3
chapeau: Comment l’architecture en poupées russes permet aux quatre familles de maintenance de la Jambe 2 de partager une même boîte à outils visuelle, tout en préservant l’étanchéité stricte face aux futures interfaces métier de la DSI sur la Jambe 1.
image: une même carrosserie modulaire et des cadrans normalisés qui s’emboîtent sur chaque poste d’exploitation sans jamais mélanger les deux jambes
pieces: `M_interfaces`, `REG_parameters`, `REG_profile_parameters`, `EP_OUT_tools`
---
## Le patron des poupées russes (`Cadre 0` → `Cadre 2.x`)

Pour éviter que dix applications N3 de maintenance ne réécrivent dix fois la même barre latérale, les mêmes tiroirs, les mêmes filtres et les mêmes graphes — tout en garantissant que **chaque outil garde 100 % sa propre architecture de l’information** et qu’**aucune interface ne chevauche les deux jambes** — l’habitacle suit une hiérarchie stricte en quatre enveloppes emboîtées :

1. **`Cadre 0` · Coquille neutre `/forecast` (`ForecastHostPage`).** Point d’entrée unique qui lit `M_interfaces` en base et aiguille l’utilisateur vers une interface de la **Jambe 1** (les applications métier N3 déployées par la DSI sur `M_ #1`) **ou** vers la suite de maintenance de la **Jambe 2** (`Pilotage_Programme_Core` sur `M_ #2`, qui ouvre ensuite tous les outils de maintenance). Une session d’écran n’interroge jamais deux jambes à la fois.
2. **`Cadre 1` · Coquille générique `web/src/app/suite-cadre/`.** Porte la **grammaire visuelle Forecast** (volet gauche numéroté, bandeau parcours sur les 5 teintes `$part-keys`, contenu structuré en deux temps *Phase 01 État des lieux* / *Phase 02 Agir*, boîte à outils droite, barre d’alertes et badges de santé), **sans connaître aucun domaine métier**.
3. **`Cadre 2` · Habillage par application N3 (`*.application.ts` & `*-cadre.page.ts`).** Déclare la navigation souveraine de l’outil (ses rubriques, ses actions `+ Nouveau`, ses ponts chiffrés de rail droit et son relais Zone Tampon ciblant exclusivement les demandes CHUB de la Jambe 2).
4. **`Cadre 2.x` · Vues spécialisées et tiroirs métier.** Pages propres de chaque outil, composées exclusivement à partir des briques du `Cadre 1` et ne communiquant jamais en direct avec le réseau (Frontière #1 stricte, {{DA-01 § 7.2}}).

{{figure: poupees-russes-interfaces | Architecture d’interface en poupées russes de la Suite d’Exploitation (Jambe 2). :: Cadre 0 aiguille vers les futures apps DSI (Jambe 1) ou la suite de maintenance (Jambe 2) ; Cadre 1 fournit 17 composants visuels partagés ; chaque application N3 définit son Cadre 2 souverain derrière sa Zone Tampon (*.relais.ts).}}

:::detail Clés Pivots `PF-*` (section)
`ForecastHostPage` (`PF-IF0-0005`) ; `M_interfaces` (`PF-J2M-0651`) — Onglet(s) : `01a_IFACE_Cadre0`, `04e_J2_Moteur2_Prg_Ops`.
:::

## Catalogue des composants réutilisables (`Cadre 1 · suite-cadre`)

Toute brique d’interface utilisée par au moins deux outils N3 est promue dans `web/src/app/suite-cadre/` afin d’être réutilisée à l’identique dans toute la suite (et librement réemployable par une DSI pour ses propres interfaces sur la Jambe 1) :

| Statut | Composant (`rjs-suite-*`) | Rôle réutilisable sur tous les outils N3 |
|---|---|---|
| **Livré (13 + directive 2IAM)** | `rjs-suite-shell` | Coquille visuelle complète (volet gauche, bandeau parcours, barre collante, rail droit, badges moteurs, raccourci `+`). |
| **Livré** | `rjs-suite-kpi-strip` | Bandeau de KPIs SQL cliquables avec tonalité (`ok`, `warn`, `danger`, `info`) et navigation au clic. |
| **Livré** | `rjs-suite-drawer` | Tiroir latéral accessible (Escape, focus trap, scroll isolé) pour détails, formulaires et fiches spec. |
| **Livré** | `rjs-suite-toolbar` | Barre de recherche, filtres multicritères, commutateur de vues (Liste/Kanban/Calendrier) et actions. |
| **Livré** | `rjs-suite-badge` | Pastilles d’état, gravité `P1`–`P4`, maturité `L0`–`L4` et synchronisation SHA-256. |
| **Livré** | `rjs-suite-gauge` | Jauge SVG d’avancement pondéré, de score santé `/100` ou de budget d’erreur SLO. |
| **Livré** | `rjs-suite-sparkline` | Courbe SVG temps réel avec lignes de seuils `warn`/`crit` (supervision, baselines, tendances). |
| **Livré** | `rjs-suite-timeline` | Fil chronologique horodaté (runs MCO, historique ticket, étapes d’incident, journal d’audit). |
| **Livré** | `rjs-suite-markdown-view` | Lecteur Markdown riche (titres, tableaux, blocs de code copiables en 1 clic — KB, post-mortems, ADR). |
| **Livré** | `rjs-suite-uptime-bar` | Barre de disponibilité SVG 30 jours (sondes `OBS-04`, historique nuits MCO). |
| **Livré** | `suite-cadre.types.ts` | Contrats TypeScript stricts (`SuiteNavItem`, `SuiteKpi`, `SuiteBridgeItem`, `SuiteCreateItem`, `SuiteEngineStatus`). |
| **Livré V2.0** | **`rjs-suite-ops-report-button`** | **Bouton universel présent dans la barre de titre de CHAQUE outil** : ouvre un tiroir pré-rempli avec le contexte courant (outil, route, instance, `requestId`) pour émettre en 1 clic un `bug` ou une `evolution` via `RJSF-OPS-EVENT v1.0`. |
| **Livré V2.0** | `rjs-suite-gantt-view` | Frise temporelle SVG interactive avec dépendances visuelles et mise en évidence du chemin critique. |
| **Livré V2.0** | `rjs-suite-command-palette` | Palette de recherche globale `Cmd+K` interrogeant `ops-savoir` (projets, tâches, tickets, KB, outils). |
| **Cible V1** | `rjs-suite-pdf-drawer` | Visionneuse PDF / Markdown sécurisée (spécifications d’outils et livrables d’exploitation sans quitter Forecast). |
| **Cible V1** | `rjs-suite-diff-viewer` | Comparateur visuel ligne à ligne LCS réutilisé par YAML (`Maintenance_Ope`), révisions KB et versions de livrables. |
| **Livré V2.0** | `rjs-2iam.directive.ts` *(+ `rjs-suite-attachment-list` cible)* | Téléversement et affichage contrôlé de pièces jointes SHA-256 (captures, logs) sur preuves et tickets. |

:::detail Clés Pivots `PF-*` (section)
`suite-cadre.types.ts` (`PF-IF1-0036`) ; `SuiteNavItem` (`PF-IF1-0042`) ; `SuiteKpi` (`PF-IF1-0041`) ; `SuiteBridgeItem` (`PF-IF1-0037`) ; `SuiteCreateItem` (`PF-IF1-0038`) ; `SuiteEngineStatus` (`PF-IF1-0039`) ; `ops-savoir` (`PF-J2N-0163`) — Onglet(s) : `01b_IFACE_Cadre1_MPV_2IAM`, `04c_J2_MW_N2_Exp_Forge`.
:::

## Contrat d’interface standard de chaque application N3

Pour que les interfaces des dix applications N3 de maintenance soient **facilement réutilisables, composables et navigables entre elles**, chaque application N3 expose un contrat d’interface uniforme à cinq volets :

1. **Fiche déclarative front (`<app>.application.ts`).** Déclare `id`, `famille`, `basePath`, `rubriques[]`, `creationsRapides[]`, `bridges[]` et le chargeur paresseux des routes (garantissant 0 fuite dans `main-*.js`, contrôlé par `npm run build:budgets`).
2. **Carte de santé live pour le Portail (`PortalCardContract`).** Chaque outil expose une lecture légère (`status: ok | warn | crit`, `compteurPrincipal`, `alerteActive`, `derniereActivite`) consommée par `/programme/portail` sans charger le chunk Angular de l’outil.
3. **Protocole de liens profonds inter-outils (Deep-Links).** Cinq paramètres d’URL normalisés ouvrent directement le bon contexte dans un outil frère de la Jambe 2 : `?instance=<id>`, `?runbook=I-xx`, `?ticket=<code|id>`, `?livrable=<code>` et `?brouillonYaml=<ref>` (transfert d’un dimensionnement T1–T4 de `Supervision_…_Performances` vers `Maintenance_Ope`).
4. **Bouton universel d’émission `RJSF-OPS-EVENT`.** Intégré au `Cadre 1` (`rjs-suite-ops-report-button`), il garantit que depuis n’importe quel écran des 4 familles — y compris depuis `Pilotage_Programme_Core` lui-même — on peut ouvrir un bug ou une demande d’évolution contextualisée en deux gestes.
5. **Conformité absolue aux garde-fous de l’habitacle.** Chaque écran respecte 100 % `ChangeDetectionStrategy.OnPush`, 0 `NgZone`, 0 `as any`, 100 % des libellés dans `RJSF TM` (`npm run controle:textes`), 0 couleur hexadécimale en dur (`controle:couleurs`), 0 CSS mort (`styles:audit`) et accessibilité WCAG AA (`e2e:a11y`).

### Tableau de synthèse des contrats d’interface par application N3 (Jambe 2)

| Application N3 | Route de base | Pages / Vues propres | Briques `suite-cadre` majeures | Passerelles Deep-Link clés |
|---|---|---|---|---|
| `Pilotage_Programme_Core` | `/programme` | 8 pages (Cockpit, Projets, Fiche Projet, Gouvernance, Ordonnanceur, Tickets, KB, Portail) | Toutes (`shell`, `kpi`, `gauge`, `drawer`, `timeline`, `markdown`, futurs `gantt` & `Cmd+K`) | Lance les 9 autres outils ; reçoit `?ticket=`, `?livrable=` |
| `Maintenance_Ope` | `/exploitation` | Inventaire Parc & Topologie, Installation & YAML | `shell`, `kpi`, `gauge`, `drawer`, `diff-viewer` | `?instance=`, `?brouillonYaml=` |
| `Maintenance_Distrib` | `/exploitation/catalogue-n3` | Catalogue N3, Matrice flotte, Simulateur 2BP01 | `shell`, `kpi`, `toolbar`, `badge`, `drawer` | `?instance=`, `?paquet=` |
| `Maintenance_Admin` | `/admin` | Modules N0–N3, `/admin/<Module>`, Interfaces, CHUB API, Réglages | `shell`, `toolbar`, `drawer`, `diff-viewer` | `?module=`, `?moteur=` |
| `MCO_Continuite` | `/exploitation/mco` | Nuits, Sauvegardes 3-2-1, Rituels, Secrets | `shell`, `kpi`, `uptime-bar`, `toolbar`, `timeline` | → `MCO_Incidents?runbook=I-11` |
| `MCO_Incidents` | `/exploitation/incidents` | Triage, 12 Runbooks, Tickets unifiés, Game Day, Post-mortem | `shell`, `kpi`, `timeline`, `markdown`, `attachments` | `?runbook=I-xx`, `?ticket=`, → KB & Preuves |
| `MCO_Ordonnanceur` | `/programme/exploitation` | Catalogue tâches MCO (Liste/Calendrier), Exécutions, Fenêtres | `shell`, `kpi`, `toolbar`, `timeline`, `badge` | → `MCO_Incidents` (auto-ticket), `?instance=` |
| `Supervision_…_TempsReel` | `/exploitation/supervision` | 29 Métriques, 12 Alertes SQL, 4 Sparklines, Export OBS | `shell`, `kpi`, `sparkline`, `badge`, `drawer` | → `MCO_Incidents?runbook=` |
| `Supervision_…_Disponibilite` | `/exploitation/disponibilite` | 5 Sondes `OBS-04`, Barre 30 j, SLO / Error Budget | `shell`, `kpi`, `uptime-bar`, `gauge`, `badge` | `?instance=`, → `MCO_Incidents` |
| `Supervision_…_Performances` | `/exploitation/performances` | 5 Baselines, Santé PG 17, `x-request-id`, Simulateur T1–T4 | `shell`, `kpi`, `sparkline`, `gauge`, `drawer` | → `Maintenance_Ope?brouillonYaml=` |

:::retenir
Une seule boîte à outils d’interface (`Cadre 1 · suite-cadre`) + un contrat déclaratif uniforme par outil N3 = une expérience homogène sur les dix applications de la Jambe 2, étanche vis-à-vis des futures applications DSI de la Jambe 1 et prête à être réemployée par la DSI elle-même.
:::

:::detail
Briques livrées du Cadre 1 : `web/src/app/suite-cadre/` (`18` fichiers : `13` composants dont `ops-report-button`, `gantt-view`, `command-palette` + directive `rjs-2iam.directive.ts` + tests). Cadres 2 Pré-V1 : `web/src/app/programme/programme.application.ts` et `web/src/app/exp/exp.application.ts`.
:::

:::detail Clés Pivots `PF-*` (section)
`famille` (`PF-CHC-0011`) ; `timeline` (`PF-IFS-1180`) ; `programme.application.ts` (`PF-J2A-0381`) ; `web/src/app/exp/exp.application.ts` (`PF-J2A-0736`) — Onglet(s) : `02c_CHUB_Catalogue_Client`, `01c_IFACE_Socle_Front`, `04b_J2_Apps_N3_Exp_Forge`.
:::
