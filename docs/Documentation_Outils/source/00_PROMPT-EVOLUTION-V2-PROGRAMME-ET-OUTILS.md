# Prompt d'Exécution Multi-Threads V2 — Refonte *Mon projet de vie* de `Pilotage Programme` & Mise à Niveau des 9 Outils Spécialisés

| Propriété | Valeur |
|---|---|
| **Référence** | `RJSF-V2-PROMPT` |
| **Version** | `2.0-spec` — Prêt à exécuter en threads parallèles sur `RJS_Forecast_Socle` (`main` @ `c342074f`) |
| **Priorité n° 1** | Refondre **`Pilotage Programme` (`/programme`)** au design *Mon projet de vie* (`data-interface-frame` + `.astra-rail`) en outil complet de gestion de projet + **Portail 3 familles** (`manifeste-outils.json`) |
| **Priorité n° 2** | Mettre à niveau les **9 outils spécialisés** (`1_Maintenance`, `2_MCO`, `3_Supervision`) sur la même grammaire MPV + passerelles inter-outils |
| **Exécution** | **4 Vagues · jusqu'à 3 threads parallèles** (`T0` → `T1` → `T2A // T2B // T2C` → `T3A // T3B`), 0 conflit de fichiers |

---

## 0. Invariants absolus de la plateforme RJS Forecast (non négociables sur tous les threads)

Avant de lancer la moindre ligne de code, chaque thread (principal ou sous-agent) doit vérifier et respecter **strictement** ces 8 invariants :

1. **Ne jamais toucher à `docs/Documentation_Officielle/`** — la commande `npm run docs:officielle:verifier` doit rester verte à 100 % sur chaque PR.
2. **Ne jamais ajouter au dépôt Git (`git add`)** les répertoires de travail `docs/Documentation_Exploitation/` ni `docs/Documentation_Outils/` (ils restent des espaces de travail locaux lus en lecture seule côté serveur).
3. **Séparation hermétique des moteurs (`M_` ≠ `F_`)** — zéro mutualisation de code entre le moteur du site `M_` et le moteur de Financement `F_`. Les nouvelles tables et procédures de cette V2 résident exclusivement sur le **Moteur #2 (`exploitation`)** dans les schémas `"Program"` (`PRG_*`) et `"Operations"` (`EXP_*`), avec préfixes OM stricts à 3 lettres.
4. **100 % CHUB et contrat strictement additif** — aucune route REST hors CHUB, aucune suppression ni renommage d'une des `416` demandes CHUB existantes ; régénération systématique de `npm run contrat` et `npm run textes:site` à chaque ajout.
5. **Zéro calcul métier en JavaScript et en template Angular** — tout calcul d'avancement, chemin critique, retard, SLA/SLO, comparaison de baseline ou score de risque s'exécute en **PostgreSQL 17** (`PROC_*` / `FUNC_*`) et passe `npm run controle:calculs-js -- --verifier`, `npm run controle:calculs -- --verifier` et `npm run controle:procedures -- --verifier`.
6. **Zéro texte français en dur & zéro couleur brute** — 100 % des libellés UI passent par RJSF TM (`api/src/produit/textes/contenus/` + pipe `texte`), et 100 % des couleurs proviennent exclusivement des jetons natifs de `web/src/app/presentation/styles/_tokens.scss` (`$parts` / `$parts-dark` / `var(--bpm-*)` / `var(--astra-*)` / `var(--status-*)`) — **aucun code hexadécimal brut dans les SCSS d'applications**.
7. **Zéro fuite dans `main-*.js` & Frontière #1 respectée** — les modules `suite-cadre`, `programme` et `exp` restent chargés en lazy loading (`npm run build:budgets` intact), et les composants `@Component` de présentation ne dialoguent qu'avec leur Zone Tampon (`*.relais.ts` / `*.tampon.ts`), jamais avec `HttpClient` ni `ChubClient` directement (`npm run controle:chub -- --verifier` et `npm run controle:frontieres -- --verifier`).
8. **Vérification locale complète avant tout `git push`** — `npm run check`, `npm run lint`, `npm run test:web`, `npm run build`, `npm run build:budgets`, et `SOCLE_PG_URL_ESSAIS=postgres://rjsdesign@localhost:5432/socle_test npm test` doivent être 100 % verts avant ouverture de PR.

---

## 1. Architecture d'exécution Multi-Threads dès le départ (0 concurrence, 0 conflit)

Pour maximiser la vitesse sans aucun risque de conflit de fusion ni de régression croisée, le chantier V2 est découpé en **4 vagues strictes** avec **propriété exclusive de fichiers par thread** :

```mermaid
plan_multi_threads_v2
```

### Matrice de propriété disjointe des fichiers par Thread

| Vague | Thread | Parallélisme | Périmètre exclusif (seuls fichiers modifiables par ce thread) | Livrable & condition de sortie |
|---|---|---|---|---|
| **Vague 0** | **`T0`** — Socle Cadre 1 MPV & Contrats | Séquentiel (pose le contrat) | `web/src/app/suite-cadre/**`, `shared/produit/protocole-outils.mjs`, `api/src/modules/programme/manifeste-outils-reader.mjs`, `web/src/app/presentation/styles/_icons.scss` (icônes manquantes si besoin) | PR #1 fusionnée sur `main` · Cadre 1 MPV opérationnel et rétrocompatible avec les vues V1 |
| **Vague 1** | **`T1`** — `Pilotage Programme V2` (Cœur Projet) | Séquentiel après `T0` | `base-de-donnees/moteur2/programme-v2.sql`, `api/src/modules/programme/**`, `web/src/app/programme/**`, `api/src/produit/textes/contenus/programme.mjs`, `api/test/programme-*.test.mjs` | PR #2 fusionnée sur `main` · Programme V2 complet (Gestion de projet + Portail 3 Familles) vert en CI |
| **Vague 2** | **`T2A`** — Famille `1_Maintenance` V2 | **Parallèle avec T2B & T2C** | `api/src/modules/exp/demandes-maintenance-v2.mjs`, `web/src/app/exp/vues/exp-{synthese,installation,catalogue-n3}.page.ts`, `api/test/exp-v2-maintenance.test.mjs`, `api/src/produit/textes/contenus/exp-mnt-v2.mjs` | PR #3A (`socle/v2-t2a-maintenance`) — `OUT-MNT-01/02/03` en style MPV + V2 |
| **Vague 2** | **`T2B`** — Famille `2_MCO` V2 | **Parallèle avec T2A & T2C** | `api/src/modules/exp/demandes-mco-v2.mjs`, `web/src/app/exp/vues/exp-{mco,incidents}.page.ts`, `api/test/exp-v2-mco.test.mjs`, `api/src/produit/textes/contenus/exp-mco-v2.mjs` | PR #3B (`socle/v2-t2b-mco`) — `OUT-MCO-01/02/03` en style MPV + V2 |
| **Vague 2** | **`T2C`** — Famille `3_Supervision` V2 | **Parallèle avec T2A & T2B** | `api/src/modules/exp/demandes-supervision-v2.mjs`, `web/src/app/exp/vues/exp-{supervision,disponibilite,performances}.page.ts`, `api/test/exp-v2-supervision.test.mjs`, `api/src/produit/textes/contenus/exp-sup-v2.mjs` | PR #3C (`socle/v2-t2c-supervision`) — `OUT-SUP-01/02/03` en style MPV + V2 |
| **Vague 3** | **`T3A`** — Intégration, E2E & Déploiement Mac | **Parallèle avec T3B** | `web/src/app/exp/cadre/exp-cadre.page.ts`, `api/src/modules/exp/index.mjs` (branchement V2), `scripts/e2e/verification-v2.mjs`, contrat TS & textes agrégés, déploiement Mac live | PR #4 fusionnée sur `main` · 100 % E2E multi-outils + Mac `localhost:4300` vérifié |
| **Vague 3** | **`T3B`** — Docs Outils `v2.0` & Corpus Exploitation | **Parallèle avec T3A** | `docs/Documentation_Outils/**` (hors Git) et `docs/Documentation_Exploitation/**` (hors Git) | 9 PDF `v2.0` + Catalogue + Excel + alignement `RJSF-PRG-00` & `RJSF-ME-01..03` vérifiés SHA-256 |

> **Règle d'or anti-conflits en Vague 2** : pendant que `T2A`, `T2B` et `T2C` s'exécutent simultanément (via 3 sous-agents isolés en mode `workspace: "share"` ou `"branch"`), **aucun des trois ne modifie** `chub-catalogue.mjs`, `contrat-chub.ts`, `exp-cadre.page.ts` ni le dictionnaire global. Chacun expose ses nouvelles demandes dans son propre fichier modulaire (`demandes-*-v2.mjs`) et ses propres textes dans son fichier dédié (`exp-*-v2.mjs`). Le coordinateur (`T3A`) câble les 3 fichiers en 1 passe propre, lance `npm run contrat && npm run textes:site`, passe toute la suite de tests et déploie sur Mac.

---

## 2. Vague 0 (`Thread T0`) — Refonte du Cadre 1 (`suite-cadre`) sur la grammaire *Mon projet de vie*

### 2.1 Anatomie exacte à reproduire (alignement intégral avec `mpv-cadre.ts`)

Les applications *Mon projet de vie*, *Budget Famille* et *Réglages* partagent une grammaire visuelle unique codée dans `web/src/app/presentation/styles/` (`_tokens.scss`, `_frame.scss`, `_rail.scss`, `_tones.scss`, `_metrics.scss`, `_icons.scss`) et `web/src/styles/composants/_surface-language.scss`.

`programme.application.ts` et `exp.application.ts` déclarent déjà `presentation: 'forecast'`. Il suffit donc de refondre **`SuiteShellComponent`** (`web/src/app/suite-cadre/suite-shell.component.ts`) pour qu'il devienne un véritable **cadre natif Forecast** :

```mermaid
anatomie_cadre_mpv_v2
```

### 2.2 Spécifications techniques obligatoires du Cadre 1 MPV (`T0`)

1. **Hôte natif Forecast (zéro sidebar grise à gauche)** :
   - Ajouter `ForecastStylesHost` (`<rjs-forecast-styles />`) dans les `imports` et en tête du template de `SuiteShellComponent`.
   - Poser sur `host` : `'data-interface-frame': ''`, `'[attr.data-part]': 'rubriqueActive().teinte'`, `'[attr.data-titled]': 'true'`, `'(document:keydown)': 'onKey($event)'`, `'(document:click)': 'closeMenus($event)'`.
   - Fournir `{ provide: PAGE_TOOLBAR_SLOT, useFactory: () => inject(SuiteShellComponent).railSlot }` afin que toute vue utilisant `<rjs-page-toolbar>` projette automatiquement ses blocs `Priorité`, `Autres actions` et `Affiner` dans le rail droit `.astra-rail` exactement comme dans *Mon projet de vie* !
   - Utiliser **exclusivement** les 5 teintes natives `$part-keys` de `_tokens.scss` : `quotidien` (vert), `projets` (bleu), `budget` (violet), `patrimoine` (or), `cycles` (framboise). Aucune palette parallèle, support instantané des modes **Clair**, **Éditorial sombre** et **Contraste élevé**.
2. **Les 7 zones structurelles du nouveau `SuiteShellComponent`** :
   - **Zone 1 · `.astra-part-band`** : identité de la suite à gauche (`.astra-part-id` avec `.astra-part-mark` + nom de l'application + sous-titre de la rubrique active) et **frise horizontale d'étapes teintées `.astra-part-steps`** à droite (`is-before`, `is-current`, `[attr.data-teinte]`).
   - **Zone 2 · `.astra-titlebar` (sticky)** :
     - `.astra-titlebar-head` : à gauche `<h1>` + 1 phrase d'aide ; à droite `.astra-tools` contenant le slot `.astra-bar-primary` (CTA principal de la page), le **sélecteur contextuel** (ex. sélecteur de Programme ou d'Instance), le **menu déroulant `.astra-new` `+ Nouveau` avec `<kbd>+</kbd>`** et raccourcis clavier 1 touche, et le bouton `.astra-tools-jump` **`Outils`** (scroll/focus sur le rail droit).
     - `.astra-tabs` : bouton `‹` page précédente, onglets de la rubrique active (`[class.is-current]`), bouton `›` page suivante et note d'état dynamique `.astra-tabs-note` à droite (ex. `Porte 8/8 · 6/8` ou `Instance mac-local · PG 17 OK`).
   - **Zone 3 · `.astra-closing-banner`** (optionnel, piloté par signal d'entrée) : bandeau d'urgence transverse (incident P1 ouvert, dérive SHA-256 du corpus, nuit en échec, SLO < 25 %, régression baseline) avec lien d'action directe.
   - **Zone 4 · `.astra-body`** (`grid-template-columns: minmax(0, 1fr) 292px`) :
     - **`.astra-screen`** : contenu principal organisé selon le patron **`[data-ui-pattern~='cockpit']`** (`_surface-language.scss`) en deux phases visuelles explicites : **`01 · État des lieux`** (`data-cockpit-phase="state"`) et **`02 · Agir`** (`data-cockpit-phase="act"`).
     - **`.astra-rail`** (boîte à outils droite fixe `292 px`) : **5 modules à ordre fixe strict** :
       1. `data-mod="focus"` — **Priorité** (alerte contextuelle ou prochaine étape clé).
       2. `data-mod="act"` — **Autres actions** (commandes secondaires de la page).
       3. `data-mod="refine"` — **Affiner** (recherche, filtres de statut/famille/gravité).
       4. `data-mod="create"` — **Créer** (`.astra-rail-create` : grille 2 colonnes de boutons teintés identiques au menu `+ Nouveau`).
       5. `data-mod="go"` — **Aller vers** (`.astra-bridges` / `.astra-bridge[data-to=...][data-state="ok|watch"]` : cartes de passerelles avec **compteur chiffré live** vers les autres rubriques et outils !).
   - **Zone 5 · `.astra-toast`** : bannière de confirmation après création/action avec lien direct vers l'objet créé.
   - **Zone 6 · Barre rapide mobile basse** (`.suite-mobile-quickbar` calquée sur `.mpv-mobile-quickbar`, visible `< 760 px`) : accès direct aux 4–5 rubriques principales + bouton `Outils`.
   - **Zone 7 · Composants partagés enrichis dans `suite-cadre/composants/`** : conserver et harmoniser sur les jetons Forecast `suite-sparkline` (ajouter ligne de seuil optionnelle `warnLine` / `critLine`), `suite-gauge`, `suite-drawer` (tiroir latéral accessible Escape/focus), et ajouter `suite-uptime-bar` (barre 30 jours SVG) + `suite-markdown-view` (rendu éditorial sûr sans `innerHTML` brut pour les articles KB et post-mortems).
3. **Lecteur disque sécurisé `manifeste-outils.json` (`T0` backend)** :
   - Créer `api/src/modules/programme/manifeste-outils-reader.mjs` qui lit en lecture seule et chemin borné `docs/Documentation_Outils/manifeste-outils.json`, recalcule à la volée le SHA-256 des fichiers `source/*.md` et `*.pdf` des 3 familles (`1_Maintenance`, `2_MCO`, `3_Supervision`) et renvoie pour chaque outil son état de fraîcheur (`synchronise`, `source_modifiee`, `pdf_manquant`) sans jamais échouer si le dossier est absent en conteneur léger (`disponible: false`).

---

## 3. Vague 1 (`Thread T1` — Priorité Cœur) — `Pilotage Programme V2` (`/programme`)

> **Objectif clé** : transformer `Pilotage Programme` d'un tableau de bord de suivi en un **véritable outil de gestion de projet programme orienté RJS Forecast**, doté du design exact de *Mon projet de vie*, pilotant à la fois les projets/tâches/risques/livrables, les opérations MCO/Tickets/KB et le **Portail complet des 9 Outils classés en 3 familles**.

### 3.1 Architecture de navigation en 5 rubriques teintées (calquée sur les 5 `$part-keys` de MPV)

| # | Rubrique (`.astra-part-steps`) | Teinte MPV (`data-part`) | Onglets (`.astra-tabs`) | Rôle |
|---|---|---|---|---|
| **1** | **Cockpit** | `quotidien` (vert) | `Vue d'ensemble` (`/programme`) | Phase `01` : santé Programme + Moteur #1/#2 + 4 KPI SQL + Porte 8/8 · Phase `02` : actions urgentes, projets critiques, derniers incidents |
| **2** | **Projets & Feuille de route** | `projets` (bleu) | `Portefeuille` (`/programme/projets`) · `Fiche projet` (`/programme/projets/:id`) | **Gestion de projet complète** : bascule **Liste / Kanban par statut / Frise Vagues (Gantt V0–V5)** + Fiche Projet dédiée (tâches/jalons, livrables liés, risques, dépendances, chemin critique SQL) |
| **3** | **Livrables & Gouvernance** | `budget` (violet) | `Livrables & 8/8` (`/programme/livrables`) · `Décisions & Risques` (`/programme/decisions`) | Matrice L0–L4, édition complète des sections, preuves terrain, Porte 8/8 multi-corpus, registre des décisions `PRG_decisions` + matrice des risques `PRG_risks` (Probabilité × Impact) |
| **4** | **Opérations & Savoir** | `cycles` (framboise) | `Ordonnanceur MCO` (`/programme/exploitation`) · `Tickets & Incidents` (`/programme/tickets`) · `Base de Connaissance` (`/programme/connaissance`) | Exécution réelle whitelist + vue Calendrier MCO, cycle Tickets/MTTR, **Base de Connaissance riche (rendu structuré + éditeur en ligne + export `rjs-forecast-kb/1.0`)** |
| **5** | **Portail & Outils** | `patrimoine` (or) | `Catalogue 3 Familles` (`/programme/portail`) | **Vue phare des outils Forecast** : classement officiel en **3 familles** (`1_Maintenance`, `2_MCO`, `3_Supervision`) + `Applications Métier`, synchronisé avec `docs/Documentation_Outils/manifeste-outils.json` |

### 3.2 Extensions PostgreSQL 17 sur Moteur #2 (`base-de-donnees/moteur2/programme-v2.sql`)

Toutes les nouveautés de gestion de projet passent par des tables SQL dédiées dans `"Program"` et des calculs 100 % PostgreSQL :

| Nouvel objet SQL (`"Program"`) | Préfixe OM | Colonnes & logique métier |
|---|---|---|
| `"Program"."PRG_project_tasks"` | `ptk` | Tâches et jalons d'un projet (`projectId`, `code`, `title`, `owner`, `status` [`a_faire`, `en_cours`, `bloque`, `termine`], `priority` [`P1`..`P3`], `dueDate`, `weight`, `dependsOnTaskId`, `isMilestone`, `completedAt`) |
| `"Program"."PRG_risks"` | `rsk` | Registre des risques programme/projet (`programId`, `projectId` optionnel, `code`, `title`, `category` [`technique`, `exploitation`, `securite`, `planning`, `qualite`], `probability` `1..5`, `impact` `1..5`, `status` [`identifie`, `attenue`, `materialise`, `clos`], `mitigationPlan`, `owner`) |
| `"Program"."PRG_tools"` (enrichissement additif) | `tol` | Ajout colonnes optionnelles `familyCode` (`maintenance`, `mco`, `supervision`, `metier`), `specFolder`, `specPdfPath`, `specSourcePath`, `specVersion`, `specShaStatus`, `specPages` |
| **`PROC_PRG_chemin_critique`** | — | Procédure SQL pure calculant pour chaque projet : nombre de tâches totales/terminées/bloquées, **pourcentage d'avancement pondéré SQL**, jalons en retard, score de risque maximal (`probability * impact`), liste ordonnée des blocages amont (`dependsOn`) et statut calculé de santé projet (`sain`, `vigilance`, `critique`) |
| **`PROC_PRG_risques_matrice`** | — | Calcule en SQL la matrice 5×5 (compteurs par cellule), les risques critiques (`score >= 15`), le taux de couverture par plan de mitigation et l'exposition résiduelle du programme |

### 3.3 Nouvelles demandes CHUB Programme V2 (additives)

| Domaine CHUB | Nouvelles demandes à ajouter |
|---|---|
| **Tâches & Jalons Projet (5)** | `CHUB.PRG.TACHES.{LISTER, CREER, MODIFIER, TRANSITIONNER, SUPPRIMER}` |
| **Chemin Critique & Gantt SQL (1)** | `CHUB.PRG.PROJETS.CHEMIN_CRITIQUE` (appelle `PROC_PRG_chemin_critique`) |
| **Registre des Risques (5)** | `CHUB.PRG.RISQUES.{LISTER, CREER, MODIFIER, CLORE, MATRICE.LIRE}` |
| **Portail & Manifeste Outils (2)** | `CHUB.PRG.OUTILS.SYNCHRONISER_MANIFESTE` (lit `docs/Documentation_Outils/manifeste-outils.json` + met à jour les 3 familles dans `PRG_tools`), `CHUB.PRG.OUTILS.CATALOGUE_FAMILLES` (renvoie les outils groupés par `1_Maintenance`, `2_MCO`, `3_Supervision`, `metier` avec santé SHA-256 PDF/`source/*.md`) |
| **Alignement Seed Programme (1)** | Mettre à jour `seed-exploitation.mjs` pour que les chantiers déjà livrés (`MOTEUR-02`, `PRG-00`, `EXP-LOT1..3`, `INST-01..05`, `OBS-01..05`) reflètent leur état réel **`termine` / livré (`c342074f`)**, ajouter la vague **`V4 — Évolution V2 MPV & Outils`**, et pré-peupler les 9 outils dans leurs **3 familles exactes** (`maintenance`, `mco`, `supervision`) + tâches jalons et risques initiaux réels. |

### 3.4 Détail fonctionnel des 3 écrans clés de `Pilotage Programme V2`

1. **Portefeuille & Fiche Projet (`/programme/projets` & `/programme/projets/:id`)** :
   - Sélecteur de vue dans le module `Affiner` du rail droit : **`Liste`**, **`Kanban`** (4 colonnes `Planifié`, `En cours`, `En revue`, `Terminé` avec bouton rapide d'avancement de statut) et **`Frise Vagues`** (timeline visuelle V0 → V5 avec barre d'avancement SQL, dépendances et jalons).
   - Clic sur un projet → ouvre **`/programme/projets/:id`** (inspiré de `mpv-projet` dans *Mon projet de vie*) :
     - Phase `01 · État des lieux` : jauge d'avancement pondéré SQL, compteurs tâches/bloquées/risques, santé du chemin critique, badge de vague et lien vers l'application/outil cible.
     - Phase `02 · Agir` : 4 onglets internes propres (`Tâches & Jalons`, `Livrables liés`, `Risques projet`, `Activité & Décisions`) + création rapide de tâche/jalon ou de risque via `+ Nouveau` `<kbd>+</kbd>` ou le module `Créer` du rail droit.
2. **Portail des Outils classé en 3 Familles (`/programme/portail`)** :
   - Affiche en Phase `01 · État des lieux` : 4 cartes de synthèse tabulaires (`1_Maintenance` : 3 outils, `2_MCO` : 3 outils, `3_Supervision` : 3 outils, `Synchronisation PDF/MD` : X/9 synchronisés) + bouton principal **`Synchroniser le manifeste Outils`** (`CHUB.PRG.OUTILS.SYNCHRONISER_MANIFESTE`).
   - Affiche en Phase `02 · Agir` : **3 sections clairement typées et colorées** correspondant exactement aux 3 dossiers de `docs/Documentation_Outils/` (`1_Maintenance`, `2_MCO`, `3_Supervision`) + une 4e section **`Applications Métier Forecast`** (*Mon projet de vie*, *Budget Famille*, *Financement*).
   - **Chaque carte outil** présente : code (`OUT-MNT-01`…), titre, version, pastille de statut, route Web directe, schéma PG, nombre de demandes CHUB, **badge de synchronisation documentaire** (`PDF v1.0 ↔ source/*.md OK` ou `Dérive SHA-256` avec nombre de pages), et **2 actions directes** :
     - **`Ouvrir l'outil →`** (navigation directe vers sa route Angular `/exploitation/...`, `/admin` ou `/programme/...`) ;
     - **`Fiche spécification`** (ouvre le tiroir latéral `suite-drawer` détaillant chemin du PDF, chemin `source/*.md`, préfixes SQL, préfixes CHUB, protocole `rjs-forecast-tool/1.0`, et santé live).
   - Filtrage instantané dans le module `Affiner` du rail droit : par famille (`Toutes`, `Maintenance`, `MCO`, `Supervision`, `Métier`), par statut (`Opérationnel`, `En cours`) et recherche plein texte.
3. **Opérations MCO, Tickets & Base de Connaissance V2 (`/programme/exploitation`, `/tickets`, `/connaissance`)** :
   - Sur `/programme/connaissance` : remplacer le `<pre>` brut par `suite-markdown-view` (titres, tableaux, listes, blocs code avec bouton « Copier ») et ajouter le **mode édition complet** d'un article KB en tiroir latéral (`CHUB.PRG.KB.MODIFIER`) + prévisualisation live.
   - Sur `/programme/exploitation` : ajouter la bascule **`Liste / Calendrier MCO`** + édition d'une tâche MCO (pause/reprise, cadence, `autoOpenTicketOnFail`) + pont chiffré vers `/exploitation/mco` dans le module `Aller vers` du rail droit.

---

## 4. Vague 2 en Parallèle (`Threads T2A // T2B // T2C`) — Mise à Niveau V2 des 9 Outils Spécialisés

Les 3 threads ci-dessous s'exécutent **simultanément** dès que la PR de `T1` est fusionnée sur `main`. Tous les outils de l'application `Exploitation & Maintenance` (`/exploitation/*`) adoptent le nouveau **Cadre 1 MPV** (`data-interface-frame` + `.astra-part-band` + `.astra-titlebar` + `.astra-rail` 5 modules), avec sélecteur d'instance intégré dans `.astra-titlebar` et menu `+ Nouveau` contextuel.

### 4.1 Thread `T2A` — Famille `1_Maintenance` V2 (`OUT-MNT-01`, `OUT-MNT-02`, `OUT-MNT-03`)

| Outil | Évolutions UI style MPV & Fonctionnelles V2 à livrer | Fichiers exclusifs `T2A` |
|---|---|---|
| **`OUT-MNT-01`**<br>`/exploitation`<br>`/exploitation/installation` | 1. **Cockpit Parc MPV** (`data-part="quotidien"` / `projets`) : Phase `01` synthèse multi-instances tabulaire + santé globale SQL ; Phase `02` cartes d'instances cliquables ouvrant un **tiroir Fiche Instance unifié** (config active, dernier déploiement, dernière nuit, dernier SLO).<br>2. **Diff visuel entre 2 révisions YAML** : sélecteur de 2 révisions `EXP_C_config_revisions` avec comparaison ligne à ligne colorée (`+` ajouté / `-` retiré) dans un tiroir.<br>3. **Assistant de génération CLI** : bouton « Générer commandes `setup-instance` / Ansible / Helm » adaptées aux valeurs du manifeste actif avec copie 1-clic et **mode édition complète d'instance** (`CHUB.EXP.CORE.INSTANCES.MODIFIER` si absent).<br>4. Rail droit `Aller vers` : ponts chiffrés vers `Catalogue N3`, `MCO` et `Portail Programme`. | `api/src/modules/exp/demandes-maintenance-v2.mjs`<br>`web/src/app/exp/vues/exp-synthese.page.ts`<br>`web/src/app/exp/vues/exp-installation.page.ts`<br>`api/src/produit/textes/contenus/exp-mnt-v2.mjs`<br>`api/test/exp-v2-maintenance.test.mjs` |
| **`OUT-MNT-02`**<br>`/exploitation/catalogue-n3` | 1. **Vraie Matrice Croisée `Instances × Applications N3`** en Phase `01` : colonnes = instances du parc, lignes = paquets N3, cellules = version installée + pastille d'état (`installé`, `maj dispo`, `désactivé`).<br>2. **Import guidé de `manifeste-app.json`** dans `+ Nouveau` → « Importer un manifeste N3 » (coller ou charger le JSON généré par `npm run app:empaqueter`, pré-remplissage automatique du paquet + version + préfixes SQL/CHUB).<br>3. **Simulateur 1-clic de désinstallation 2 temps** affichant en tiroir l'impact exact avant exécution (`étape 1 : désactivation réversible` vs `étape 2 : purge RESTRICT SQLSTATE 2BP01`).<br>4. Filtres par statut/compatibilité dans le module `Affiner` du rail droit. | `web/src/app/exp/vues/exp-catalogue-n3.page.ts` |
| **`OUT-MNT-03`**<br>Passerelle `/admin` & `/reglages` | 1. **Bloc Topologie 4 Schémas & Moteurs** intégré dans le cockpit `/exploitation` (section dédiée) + passerelle directe vers `/admin` et `/reglages` dans le module `Aller vers` du rail droit.<br>2. **Lecture live des garanties multi-schémas** (`public`, `"Financement"`, `"Program"`, `"Operations"`, état des 2 moteurs, version PG 17, dernier SBOM) via une nouvelle demande lecture seule `CHUB.EXP.CORE.TOPOLOGIE.LIRE` sans toucher au code existant de `/admin`. | `api/src/modules/exp/demandes-maintenance-v2.mjs` |

### 4.2 Thread `T2B` — Famille `2_MCO` V2 (`OUT-MCO-01`, `OUT-MCO-02`, `OUT-MCO-03`)

| Outil | Évolutions UI style MPV & Fonctionnelles V2 à livrer | Fichiers exclusifs `T2B` |
|---|---|---|
| **`OUT-MCO-01`**<br>`/exploitation/mco` | 1. **Habillage MPV (`data-part="cycles"`)** avec bandeau `.astra-closing-banner` automatique si la dernière nuit a échoué, si le RPO dépasse 26 h ou si la règle 3-2-1 est non conforme.<br>2. **Vue Calendrier MCO (Mensuel / Hebdomadaire)** en bascule avec la liste des rituels, affichant échéances de rituels, nuits vérifiées et dates d'expiration de secrets.<br>3. **Action de clôture de rotation d'ancien secret** (`CHUB.EXP.MCO.SECRETS.CLORE_ROTATION`) permettant de passer proprement du double-secret (fenêtre 14 j) au secret unique validé.<br>4. **Escalade 1-clic sur nuit en échec** → ouvre directement le runbook `I-11` (`/exploitation/incidents?runbook=I-11`) ou crée un ticket P1 lié dans `OUT-MCO-03`. | `api/src/modules/exp/demandes-mco-v2.mjs`<br>`web/src/app/exp/vues/exp-mco.page.ts`<br>`api/src/produit/textes/contenus/exp-mco-v2.mjs`<br>`api/test/exp-v2-mco.test.mjs` |
| **`OUT-MCO-02`**<br>`/exploitation/incidents` | 1. **Habillage MPV (`data-part="cycles"`)** : Phase `01` arbre de triage interactif + KPI MTTR & couverture Game Day ; Phase `02` incidents actifs & catalogue des 12 runbooks `I-01` à `I-12`.<br>2. **Ouverture pré-filtrée par query param `?runbook=I-xx`** (depuis `OUT-SUP-01` Alertes ou `OUT-MCO-01` Nuits) ouvrant automatiquement le tiroir du runbook ciblé avec bouton « Déclarer incident avec ce runbook ».<br>3. **Téléchargement direct `.md` du post-mortem** (en plus du presse-papiers) + rendu structuré via `suite-markdown-view`.<br>4. **Pont direct vers Programme (`EXP ↔ PRG`)** : bouton 1-clic **« Capitaliser dans la Base KB »** (`CHUB.EXP.INCIDENTS.CAPITALISER_KB`, créant un article `PRG_kb_articles` lié) et **« Enregistrer preuve Game Day sur RJSF-ME-02 »** (`CHUB.EXP.INCIDENTS.PREUVE_PROGRAMME`). | `web/src/app/exp/vues/exp-incidents.page.ts` |
| **`OUT-MCO-03`**<br>Passerelles Programme ↔ Exploitation | Vérifier et exposer les liens croisés bidirectionnels entre `/exploitation/mco` + `/exploitation/incidents` et `/programme/exploitation` + `/programme/tickets` + `/programme/connaissance` via le module `Aller vers` du rail droit (ponts chiffrés live). | `api/src/modules/exp/demandes-mco-v2.mjs` |

### 4.3 Thread `T2C` — Famille `3_Supervision` V2 (`OUT-SUP-01`, `OUT-SUP-02`, `OUT-SUP-03`)

| Outil | Évolutions UI style MPV & Fonctionnelles V2 à livrer | Fichiers exclusifs `T2C` |
|---|---|---|
| **`OUT-SUP-01`**<br>`/exploitation/supervision` | 1. **Habillage MPV (`data-part="patrimoine"`)** avec bandeau `.astra-closing-banner` automatique dès qu'une alerte `critical` est active.<br>2. **Escalade 1-clic Alerte active → Runbook / Incident** : chaque ligne d'alerte propose **« Ouvrir runbook `I-xx` »** (`/exploitation/incidents?runbook=I-xx`) et **« Escalader en incident »** (`CHUB.EXP.SUPERVISION.ALERTES.ESCALADER`, ouvrant un incident `EXP_INC_tickets` pré-rempli avec le snapshot JSON et liant son ID).<br>3. **Sparklines enrichies avec lignes de seuils Warn/Crit** + sélecteur de profondeur (`20 / 50 / 100` snapshots) dans le module `Affiner` du rail droit + panneau de liens directs vers les 4 dashboards Grafana `OBS-01` configurés sur l'instance.<br>4. **Édition de seuils en tiroir** avec prévisualisation immédiate des alertes impactées avant enregistrement. | `api/src/modules/exp/demandes-supervision-v2.mjs`<br>`web/src/app/exp/vues/exp-supervision.page.ts`<br>`api/src/produit/textes/contenus/exp-sup-v2.mjs`<br>`api/test/exp-v2-supervision.test.mjs` |
| **`OUT-SUP-02`**<br>`/exploitation/disponibilite` | 1. **Habillage MPV (`data-part="patrimoine"`)** avec alerte `.astra-closing-banner` si le budget d'erreur consommé dépasse `75 %` ou si une sonde de sécurité (`etancheite_hors_chub_404`, `csp_nonce_headers`) échoue.<br>2. **Barre de disponibilité 30 jours SVG** (`rjs-suite-uptime-bar`, 30 segments journaliers vert/ambre/rouge) + **bandeau comparatif multi-instances** en Phase `01` (`CHUB.EXP.SUPERVISION.SLO.PARC`).<br>3. **Indicateur de politique Error Budget** (`> 25 %` normal / `0–25 %` vigilance / `< 0 %` gel livraisons recommandé) avec pont direct vers `/programme/projets` dans `Aller vers`. | `web/src/app/exp/vues/exp-disponibilite.page.ts` |
| **`OUT-SUP-03`**<br>`/exploitation/performances` | 1. **Habillage MPV (`data-part="patrimoine"`)** avec bandeau `.astra-closing-banner` immédiat si une baseline passe en `regression` ou si le cache hit PG 17 passe sous `98 %`.<br>2. **Comparateur multi-campagnes avec courbe d'évolution SVG** : pour chaque baseline (`volumetrie_10k`, `50k`, `chub`, `charge`, `build`), tracer l'historique des 10 derniers bancs face à la ligne de référence officielle.<br>3. **Remédiation MVCC 1-clic** depuis le tableau « Top bloat MVCC » → ouvre la tâche MCO whitelist `base:nettoyer` ou le runbook `I-09`.<br>4. **Export direct du simulateur de capacité `T1–T4` vers un brouillon YAML d'instance** (`OUT-MNT-01`) + copie JSON/CSV des campagnes. | `web/src/app/exp/vues/exp-performances.page.ts` |

---

## 5. Vague 3 en Parallèle (`Threads T3A // T3B`) — Intégration, E2E, Mac Live & Documentation `v2.0`

Dès que `T2A`, `T2B` et `T2C` ont livré leurs branches, deux threads finaux tournent en parallèle :

### 5.1 Thread `T3A` — Intégration globale, E2E multi-outils & Déploiement Mac
1. **Raccordement centralisé** : brancher `demandes-{maintenance,mco,supervision}-v2.mjs` dans `api/src/modules/exp/index.mjs` + `chub-catalogue.mjs`, brancher les 3 dictionnaires `exp-{mnt,mco,sup}-v2.mjs` dans `api/src/produit/textes/contenus/index.mjs`, basculer `exp-cadre.page.ts` sur les 4 rubriques teintées MPV (`Parc`, `Maintenance`, `MCO`, `Supervision`).
2. **Régénération & portes CI complètes** :
   - `npm run contrat` && `npm run textes:site`
   - `npm run check` && `npm run lint` && `npm run controle:chub -- --verifier` && `npm run controle:frontieres -- --verifier` && `npm run controle:textes -- --verifier` && `npm run controle:calculs-js -- --verifier` && `npm run controle:procedures -- --verifier` && `npm run docs:officielle:verifier`
   - `npm run test:web` && `npm run build` && `npm run build:budgets`
   - `SOCLE_PG_URL_ESSAIS=postgres://rjsdesign@localhost:5432/socle_test npm test`
3. **Recette E2E Chromium complète (parcours croisé réel)** :
   - Vérifier en thèmes **Clair** ET **Éditorial sombre** l'absence de tout texte brut, de tout débordement mobile (`390×844`) et desktop (`1440×900`), et la présence des 5 modules `.astra-rail` sur `/programme` et `/exploitation/*`.
   - Rejouer un scénario bout-en-bout complet : ouvrir `/programme/portail` → synchroniser `manifeste-outils.json` → vérifier les 3 familles → créer un projet + une tâche jalon + un risque → basculer Kanban/Frise → ouvrir `OUT-SUP-01` → capturer snapshot → ouvrir `OUT-MCO-02?runbook=I-04` → capitaliser un incident résolu dans la KB → vérifier l'article rendu richement dans `/programme/connaissance`.
   - Vérifier **0 appel hors CHUB**, **0 erreur console**, **0 HTTP ≥ 400**.
4. **Fusion `squash` sur `main` + Mise à jour réelle du Mac (`localhost:4300`)** : sauvegarde pré-mise-à-jour, migration additive `base:maj`, build production, redémarrage service Mac et contrôle HTTP 200 de toutes les routes (`/programme`, `/programme/portail`, `/exploitation/*`, `/mon-projet-de-vie`, `/famille`, `/financement`).

### 5.2 Thread `T3B` — Mise à jour `docs/Documentation_Outils/` en `v2.0` & Alignement `docs/Documentation_Exploitation/`
1. Mettre à jour les 9 fiches dans `docs/Documentation_Outils/{1_Maintenance,2_MCO,3_Supervision}/*/source/*.md` pour passer leur spécification en **`v2.0`** (incluant captures d'état réelles, nouvelles demandes CHUB et nouveaux parcours MPV) et reconstruire les 11 PDF + `manifeste-outils.json` + `00_CARTOGRAPHIE-OUTILS-FORECAST.xlsx` avec **0 défaut d'overflow** (`construire-outils.mjs --verifier`).
2. Aligner les documents de `docs/Documentation_Exploitation/` (`RJSF-PRG-00`, `RJSF-ME-00..03`, `RJSF-PE-01..02`, `00_CARTOGRAPHIE-PROGRAMME-EXPLOITATION.xlsx`) sur l'état réellement livré et éprouvé sur le terrain, puis exécuter `construire-exploitation.mjs --verifier`.
3. Vérifier dans `/programme/portail` que la synchronisation `CHUB.PRG.OUTILS.SYNCHRONISER_MANIFESTE` passe à **100 % synchronisé (9/9 outils `v2.0`)**.

---

## 6. Critères d'acceptation finaux et format de restitution attendu

Le chantier V2 est déclaré **terminé** uniquement lorsque **toutes** les cases suivantes sont vérifiées par preuve d'exécution :

1. **Harmonisation UI *Mon projet de vie*** : 100 % des écrans de `/programme/*` et `/exploitation/*` utilisent `<rjs-forecast-styles />` + `data-interface-frame` + `.astra-part-band` + `.astra-titlebar` (`+ Nouveau` `<kbd>+</kbd>`) + `.astra-tabs` + `.astra-rail` 5 modules, sans aucun code couleur brut ni fuite dans `main-*.js`.
2. **Gestion de projet complète dans `/programme`** : tâches/jalons SQL (`PRG_project_tasks`), registre risques SQL (`PRG_risks`), chemin critique SQL (`PROC_PRG_chemin_critique`), vues Liste / Kanban / Frise Vagues, Fiche Projet `/programme/projets/:id`, KB riche + éditable, seed aligné sur les lots livrés.
3. **Portail des Outils en 3 familles (`/programme/portail`)** : affiche `1_Maintenance` (3), `2_MCO` (3), `3_Supervision` (3) + `Métier`, lit en direct `docs/Documentation_Outils/manifeste-outils.json` avec contrôle SHA-256 PDF/`source/*.md`, tiroir spécification et lancement direct.
4. **9 Outils spécialisés V2 opérationnels** avec passerelles croisées vérifiées (`Alerte → Runbook → Incident → KB`, `YAML diff`, `Matrice Flotte`, `Calendrier MCO`, `Uptime Bar 30j`, `Comparateur Baselines`, `Simulateur T1–T4 → YAML`).
5. **100 % CI verte** (tous contrôles, PG 17, Vitest, E2E Chromium, budgets de bundle, `docs:officielle:verifier`), fusionné sur `main` et déployé live sur `http://localhost:4300`.
6. **Restitution finale synthétique** : tableau des PRs fusionnées par thread (`T0`, `T1`, `T2A/B/C`, `T3A/B`), compteurs finaux (demandes CHUB, tables Moteur #2, tests passés, taille `main-*.js`), preuve de synchronisation SHA-256 des 11 PDF Outils `v2.0` et vérification live Mac.
