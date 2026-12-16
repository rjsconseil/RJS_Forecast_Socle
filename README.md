# RJS Forecast — socle et applications multi-interfaces

Plateforme à trois niveaux (**N0 socle transverse**, **N1 noyau**, **N2 middlewares**, **N3 applications**) exposée par une API Node 22 (unique dépendance runtime : `pg`), un noyau partagé (`shared/`), et un site Angular 22 zoneless multi-interfaces (**BPM-Astra**, **Mon projet de vie**, **Réglages**, **Calendrier**, **Applications autonomes**). Le contrat détaillé est dans [`docs/ARCHITECTURE.md`](docs/ARCHITECTURE.md) et le guide d'exploitation dans [`docs/DEPLOIEMENT.md`](docs/DEPLOIEMENT.md).

Les données sont **partitionnées par utilisateur** : en local sur **SQLite** (`SOCLE_DATA_ENGINE=sqlite`), en production multi-instances sur **PostgreSQL 16** (`SOCLE_DATA_ENGINE=sgbd`) avec colonnes métier déclaratives (`pg-schema.mjs`), diffusion temps réel SSE + `LISTEN`/`NOTIFY`, et proxy multi-upstreams (`scripts/site-server.mjs`).

## Lancer & vérifier

```bash
npm install && npm install --prefix web
npm start                   # API (http://localhost:3410) et site (http://localhost:4300) ; Ctrl+C arrête les deux
npm run api                 # API locale http://localhost:3410
npm run api:recette         # API avec réinitialisation de recette (jeux d'essai)
npm run build               # build de production Angular + manifeste autonome (api/generated/socle-manifest.json)
npm test                    # tests API (node:test, 516+ SQLite + 15 PG si SOCLE_PG_URL définie)
npm run test:api:coverage   # tests API avec mesure de couverture intégrée Node
npm run test:web            # tests unitaires Angular (Vitest) + planchers de couverture v8
npm run lint                # lint TypeScript et gabarits Angular
npm run check               # chaîne locale complète (api:check, contrat, cliquets CI, styles, tests API)
npm run e2e:ci              # suite E2E Chromium complète sur base temporaire (après npm run build)
npm run deploy:check        # contrôle pré-déploiement (variables, TLS PG, manifeste, en-têtes live)
```

### Déploiement production & PostgreSQL local

- **PostgreSQL de test local** : `docker compose -f docker-compose.test.yml up -d --wait` puis `SOCLE_PG_URL=postgres://rjs:rjs@localhost:5544/socle_test node --test api/test/sgbd.test.mjs api/test/multi-instance.test.mjs`.
- **Conteneur & exploitation** : [`Dockerfile`](Dockerfile) multi-étapes (non-root), modèles [`deploy/site.env.example`](deploy/site.env.example), unités systemd [`deploy/rjs-forecast-api@.service`](deploy/rjs-forecast-api@.service) & [`deploy/rjs-forecast-site.service`](deploy/rjs-forecast-site.service), proxys [`deploy/Caddyfile`](deploy/Caddyfile) & [`deploy/nginx.conf`](deploy/nginx.conf), scripts [`deploy/backup-pg.sh`](deploy/backup-pg.sh) & [`deploy/restore-pg.sh`](deploy/restore-pg.sh), métriques Prometheus `GET /metrics` et propagation W3C `traceparent`.

Variables d'environnement de l'API :

| Variable | Rôle |
|---|---|
| `J1_API_PORT` | Port de l'API (défaut `3410`). Lu aussi par `npm run seed`. |
| `J1_DATA_FILE` | Base SQLite de persistance (défaut `api/data/store.sqlite`). |
| `J1_ENABLE_RECETTE_RESET=1` | Active `POST /api/_recette/reset` (utilisé par le seed). `npm run api:recette` l’active (`npm run api` ne l’active plus). |
| `J1_ENABLE_FAULT_INJECTION=1` | Accepte `_fault: "before-commit"` pour simuler une interruption avant écriture. |
| `SOCLE_TODAY=AAAA-MM-JJ` | Fixe la date du jour du socle (périodes, période courante, dates par défaut). Utile en recette ; les tests la fixent à `2026-11-03`. Le seed, lui, calcule ses dates à partir de la date réelle : ne pas lancer l'API avec `SOCLE_TODAY` avant `npm run seed`. |

Exemple d'API privée pour des essais : `SOCLE_TODAY=2026-11-03 J1_API_PORT=3501 J1_DATA_FILE=/tmp/essai.json J1_ENABLE_RECETTE_RESET=1 node api/src/server.mjs`.

## Architecture : trois niveaux et des modules transverses

| Niveau | Module (`api/src/modules/…`) | Rôle | Natures d'objets (préfixe d'ID) |
|---|---|---|---|
| 0 transverse | `users` | Gestion des utilisateurs ; le type (individuel, famille…) est un paramètre | `user` (usr) |
| 0 transverse | `administration` | Paramètres effectifs, formules des chiffres, journal, erreurs récentes | — |
| 0 transverse | `object-management` | Inventaire, inspection, relations, contrôles, export debug et CSV | — |
| 0 transverse | `calendar` | Calendrier : un seul moteur, piloté par sa configuration (paramètre `calendrier.<id>`), lit les données du user et produit des repères datés (semaine, mois, année) | — |
| 1 noyau | `core` | Projets et tâches, 7 états dérivés, complétude, temps | `coreProject` (prj), `task` (tsk) |
| 2 middleware | `budget` | Budgets (« Projet de vie », Budgets standards), centres de coût, opérations prévues / réalisées, définitions récurrentes et leurs occurrences, plafonds | `budget` (bud), `costCenter` (cc), `operation` (op), `recurrence` (rec) |
| 2 middleware | `patrimoine` | Patrimoine unique par user, stock d'ouverture, objectif, capitalisations | `patrimoine` (pat), `capitalization` (cap) |
| 3 application | `bpm` | Application Budget/Patrimoine : composition du user, cycle et périodes, clôtures, projets de la vie, lectures communes des pages, vision et objectifs de vie | `bpmComposition` (bpm), `cycleLink` (cyc), `closure` (clo), `lifeGoal` (obj) |

Règles structurantes :

- Un module ne dépend que de modules de niveau inférieur ou transverses (contrôlé par `Registry.register`).
  Les niveaux supérieurs **enrichissent** les inférieurs par extensions (`coreProjectContext`, `taskContext`,
  `operationGuard`, `metricContext`, `userSummary`) : le noyau ignore Budget et BPM.
- Le socle technique (`api/src/socle`) fournit le registre, la persistance JSON révisée (écriture atomique,
  mutations sérialisées), l'Object Management (`om.command` = seul chemin d'écriture : idempotence par
  `requestKey`, `expectedRevision`/`STALE_VERSION`, contrôle des références déclarées, journal), les paramètres
  et le moteur de calcul.
- La création d'un user (`POST /api/users`) exécute en **une seule écriture** la composition
  `initialUserBundle` : user → projet noyau principal → Budget « Projet de vie » → Patrimoine → composition BPM
  → liaison de cycle. Un échec à n'importe quelle étape ne publie rien.
- Les middlewares (Budget, Patrimoine) n'ont que des **interfaces de test** ; l'application présentée à
  l'utilisateur est BPM (espace « Mon budget »).
- Persistance à **écrivain unique** : un verrou de fichier refuse une seconde instance (`STORE_LOCKED`) et une
  écriture est refusée si le fichier a été modifié par un autre écrivain (`PERSISTENCE_CONFLICT`) ; les
  mutations d'une instance sont sérialisées. Les anciens schémas (`j1-store/0.2`, `socle-store/0.3`, `0.4`)
  sont migrés au démarrage par des migrations de module déclarées, enregistrées dans `state.migrations`.

## Calendrier : un service paramétrable pour tous les modules

Le module transverse `calendar` (API `api/src/modules/calendar/`, site `web/src/app/calendar/`) sert le même
calendrier à tous les modules. **Un seul code** : le moteur lit, en lecture seule, les objets du user du contexte
(par nature d'objet déclarée au registre) selon les **paramètres qu'on lui donne** ; aucun module n'est modifié
pour être affiché. Chaque calendrier est un paramètre administrable `calendrier.<id>` (type objet, révision et
historique comme tout paramètre) :

| Calendrier | Page | Éléments livrés |
|---|---|---|
| `calendrier.noyau` | `/calendrier` (Noyau transverse) | débuts et échéances des projets, dates prévues et échéances des tâches |
| `calendrier.budgetPatrimoine` | `/calendrier-budget` (Budget/Patrimoine) | revenus et dépenses (réglés à leur date réelle, attendus à leur date prévue), revenus et dépenses récurrents attendus, fins de période du cycle, versements au patrimoine |
| `calendrier.patrimoine` | `/patrimoine/calendrier` (Patrimoine) | ouverture du patrimoine, versements des résultats de période, objectifs de vie datés |

Une configuration règle : la vue d'ouverture (`semaine`, `mois`, `annee` — les trois restent proposées), le
nombre de repères par case et au survol, les **indicateurs du survol** (`elements`, `dates`, `suivi`, `flux`,
`solde`), et pour chaque élément : nature d'objet, champ date (ou liste : le premier renseigné), modèle de titre,
couleur, repère (début, échéance, ponctuel), affichage à l'ouverture, filtre, condition « terminé », montant et
sens, regroupement, lien, **entrées montrées au survol** (champ, format, référence vers un autre objet, valeur
d'un paramètre, objets reliés), répétition (cadence, ancrage, veille de l'occurrence suivante, remplacement par
un objet réel) et commande de l'API qui replanifie un repère (glisser-déposer ou « Replanifier »). Les trois vues
partagent un même cadre (nombre d'or au-dessus de 1 280 px, 4:3 jusqu'à 900 px).

## Projets de la vie dans Budget/Patrimoine : un projet, un budget attribué

La sous-section **Mes projets de la vie → Gestion de projet** (`/app/gestion-projet`) permet de créer et de
piloter les projets directement dans BPM. Chaque projet occupe une ligne complète : cadre, avancement, dates,
temps, budget attribué, ventilation, engagé, consommé, reste, demandes et remontée dans le cycle. Les actions
permettent de modifier le projet, ajouter ou rattacher des tâches, attribuer le budget et ouvrir les demandes,
dépenses et contrôles. Le projet de vie principal unique reste distinct de ces projets enfants.

Les pages **Projets de la vie**, **Gestion de projet** et les fiches projet partagent un bandeau de commandes
fixé sous la navigation. Recherche, filtres, création et rattachement y restent accessibles pendant le défilement.
La synthèse financière défile sous ce bandeau. Dans la gestion, chaque projet occupe une ligne :
sa synthèse utilise la largeur disponible à côté d’un panneau de commandes sur deux colonnes. Les formulaires
de budget et de rattachement s’ouvrent dans cette colonne ; les tâches se déplient sur toute la largeur.
Sur mobile, les commandes se placent sous la synthèse.

**Piloter ce projet** ouvre la fiche avec ses chiffres clés et son avancement dans une bande horizontale,
puis le tableau des tâches sur toute la largeur. Les couleurs restent celles du tableau de bord budgétaire.
L’édition de l’**enveloppe budgétaire** se termine avec **Enregistrer** ; une erreur conserve la saisie.
Le tableau reprend les quatre statuts du noyau, la recherche, le glisser-déposer annulable avec Échap
et le sélecteur de statut. Chaque carte regroupe ses demandes de part, leur validation, ses dépenses,
ses règlements et ses retours au budget de vie. Sur petit écran, les chiffres et les colonnes s’empilent.
Les tâches créées depuis cette fiche appartiennent obligatoirement au projet affiché.

**Ajouter une tâche** crée directement la tâche dans le projet concerné, avec ce rattachement fixé dans le
formulaire. **Rattacher une tâche** propose uniquement les tâches sans projet disponibles pour le rattachement.
Une tâche rattachée disparaît de cette liste et apparaît dans le détail du projet.

Les actions du projet occupent le panneau de droite, au-dessus du disponible aux tâches et du nombre de
demandes à valider. La bande **« Tâches & détails + »**, en bas de la synthèse, déplie les chiffres
complémentaires et les tâches. Chaque tâche regroupe ses informations et dépenses réelles, son budget et son
temps estimés, puis les commandes **Demander**, **Modifier**, **Détacher** et le statut. Les jauges verticales
restent à droite de leurs chiffres, avec les pourcentages à gauche. Les trois montants sont alignés : budget
accordé, consommé estimé et reste estimé. Un budget non attribué affiche un message distinct et lisible.
L’attribution se fait exclusivement au niveau du projet ; la demande de part
se fait dans la tâche. Le budget restant est vert à partir de 50 %, orange entre 20 % et moins de 50 %, rouge
sous 20 %. Le temps consommé est bleu avant 50 %, jaune entre 50 % et moins de 100 %, vert à partir de 100 %.

Le budget consommé **selon le temps** d’une tâche est indicatif : part accordée × temps consommé / temps prévu
(par exemple 60 % du temps → 60 % de la part). Sans temps prévu positif ou sans part attribuée, cette valeur
reste inconnue. Les règlements réellement validés sont présentés séparément et restent la seule source de
dépenses dans le budget du projet de vie. Un dépassement de temps reste visible sans créer d’écriture financière.

La création compose un projet du noyau et son Budget standard dans une seule écriture rejouable. Le projet
peut être préparé sans financement ni tâche ; les tâches peuvent être créées seules et rattachées ensuite.
Chaque tâche peut demander sa **part totale** de budget (une nouvelle demande remplace le montant souhaité,
elle ne s’ajoute pas à la part actuelle). La validation accorde la part si les fonds suffisent, ou demande au
budget du projet de vie l’autorisation du seul manque. Son accord accorde la part dans la même transaction ;
si d’autres décisions ont entre-temps consommé les fonds, la demande revient à valider. Refus et annulation
ne réservent rien. Les demandes, décisions et historiques sont persistants et inspectables dans Object Management.

Les nouveaux projets créés depuis cette section exigent une dépense reliée à une tâche et un règlement dans
la part accordée. Les projets historiques conservent leurs règles de lecture et de règlement. L’attribution,
la réservation et l’autorisation de dépassement ne dépensent rien : seuls les règlements validés sont consolidés
dans le budget du projet de vie. La facturation des dépassements en fin de cycle ne les compte pas une seconde
fois. Les contrôles rapprochent les charges du cycle avec les tâches et vérifient le consommé toutes périodes
par rapport au plafond autorisé. Les comparaisons conservent le budget initial et les dépassements distincts.

Nouveaux contrats HTTP : `POST /api/bpm/projects`, `POST /api/bpm/tasks`,
`POST /api/bpm/project-budgets/:id/requests/:taskId`,
`POST /api/bpm/task-budget-requests/:id/decision` (`approve`, `refuse`, `cancel`). Une validation porte les
révisions attendues de la demande et du budget ; toutes les commandes vérifient le user et les références.
Les scénarios de création différée, reprise, demandes, concurrence, isolement et consommation sont vérifiés
dans `api/test/project-management.test.mjs`.

Les projets et les tâches viennent du **noyau**, seule source : ils s'y créent et s'y modifient. Budget/Patrimoine
réimplémente leurs tableaux par statut (`/app/projets`, `/app/taches`, fiche `/app/projets/:id`), limités au
**projet de vie** du user et à ses **projets standards** (Budgets standards enfants du budget de vie). Le
rattachement d'une tâche (`attachTask`, `detachTask`) et son changement d'état (glisser-déposer ou « Déplacer
vers », `changeTaskStatus`) passent par les commandes du noyau, depuis le noyau comme depuis BPM ; l'état d'un
projet suit toujours ses tâches. Un projet du noyau devient projet standard par « Financer un projet du noyau ».

BPM porte le budget de chaque projet standard (`api/src/modules/bpm/projects.mjs`) :

- **Budget attribué** par le budget de vie : il figure dans le budget de vie comme une **charge non récurrente
  spéciale** (registre de Dépenses, groupe « Charges des projets de la vie »), jamais comptée à sa date. Seules
  les dépenses du projet **validées comme réglées** (depuis la date d'attribution) entrent dans le Dépensé du
  budget de vie, à leur date réelle (variable `projets.chargesReglees`, métrique `bpm.chargesProjets`) ;
- **ventilation sur les tâches** : chaque part réduit le budget à ventiler ;
- **dépassement** : une part ou un règlement qui dépasse le budget du projet est refusé
  (`OVERRUN_AUTHORIZATION_REQUIRED`) tant que le budget de vie ne l'a pas autorisé. Autorisé, le projet passe en
  dépassement (rouge) et la charge de dépassement est **facturée au budget de vie à la fin de la période en cours
  du cycle** : « Facturer au budget de vie » intègre alors le dépassement au budget attribué et rend les contrôles
  de fin de cycle (budget = somme des parts, charges des tâches planifiées avec montants et récurrences à jour) ;
- **retour** : une tâche peut retourner au budget de vie un revenu ponctuel ou récurrent, enregistré quand elle est
  terminée (une seule fois) ;
- **garde** : une tâche qui porte une part, une dépense ou un retour ne change pas de projet tant qu'ils existent.

## Chiffres configurables et explicables

Chaque chiffre affiché par l'application BPM est une **métrique** :

- sa formule est le paramètre administrable `metric.<clé>` (défaut dans le code, valeur administrée avec
  révision et historique, retour au défaut possible) ;
- le langage de formule est interprété sans évaluation de code : `+ - * /`, parenthèses, comparaisons, et
  `min`, `max`, `abs`, `arrondi`, `si`, `siInconnu`, `pourcentage` ; il référence des **variables** fournies par
  les middlewares (`budget.revenusRealises`, `patrimoine.stockOuverture`…) ou d'autres métriques ;
- une formule est validée à l'enregistrement (syntaxe, références connues, pas de dépendance circulaire →
  `FORMULA_INVALID`) et peut être **prévisualisée** sur les données d'un user sans être enregistrée ;
- l'évaluation renvoie la valeur **et** son explication : formule, révision du paramètre, formule avec valeurs
  substituées (« 3 000 − 1 250 = 1 750 »), entrées (variables avec leurs objets sources inspectables dans Object
  Management, métriques imbriquées) ;
- une valeur inconnue vaut `null` et se propage ; elle n'est jamais affichée comme 0 (« Inconnu » + raison,
  par exemple stock d'ouverture non renseigné ou cycle à configurer). Seul `siInconnu(x, 0)` explicite la
  remplace ;
- la composition du tableau de bord (sections et chiffres) est elle-même le paramètre `bpm.tableauDeBord`.

Une clôture de période enregistre la formule et la révision du paramètre utilisées, le résultat signé (nul ou
négatif accepté), **les chiffres de la période tels qu'ils étaient** et les opérations sources ; le résultat est
transféré une fois au Patrimoine (capitalisation). Une période close est toujours relue avec ses chiffres
enregistrés ; un recalcul avec les formules courantes n'apparaît que comme comparaison séparée. La confirmation
de clôture et la commande partagent le même aperçu (`expectedResultCents`) : si les données ont changé entre les
deux, la clôture est refusée (`CLOSING_PREVIEW_STALE`) avec le nouvel aperçu à relire.

Montants : centimes entiers dans le stockage et les contrats de lecture (champs `…Cents`) ; les saisies envoyées
à l'API restent en euros (nombre), convertis à la frontière. Une valeur inconnue est `null`.

## Routes principales

| Domaine | Routes |
|---|---|
| Users | `GET/POST /api/users`, `GET /api/users/types`, `PUT /api/users/:id` |
| Noyau | `GET/POST /api/projects`, `GET/PUT /api/projects/:id`, `GET/POST /api/tasks`, `GET/PUT /api/tasks/:id`, `POST /api/tasks/:id/{status,attach,detach,time}` |
| Budget (test) | `GET /api/budget/budgets[/:id]`, `GET/POST /api/budget/cost-centers`, `POST /api/budget/operations`, `PUT /api/budget/operations/:id`, `POST /api/budget/operations/:id/realize` |
| Patrimoine (test) | `GET /api/patrimoine`, `PUT /api/patrimoine/:id` |
| BPM — lectures communes | `GET /api/bpm/{summary,register,lines/:id,centers,centers/:ref,incomes,balance,history,impact,budget-type,due,events,directives,projection,goals,recurrences,periods,setup}` (`?period=AAAA-MM` et filtres), `POST /api/bpm/operations/preview` (aperçu sans écriture) |
| BPM — commandes | `POST /api/bpm/setup` (Partir de zéro, principal ou branche), `POST /api/bpm/operations` (ponctuelle ou récurrente), `PUT /api/bpm/operations/:id`, `POST /api/bpm/operations/:id/{realize,cancel-realization}`, `PUT /api/bpm/recurrences/:id`, `POST /api/bpm/recurrences/:id/settle`, `PUT /api/bpm/caps`, `PUT /api/bpm/vision`, `POST /api/bpm/goals`, `PUT /api/bpm/goals/:id`, `POST /api/bpm/goals/:id/remove`, `PUT /api/bpm/cycle`, `GET/POST /api/bpm/closures`, `GET /api/bpm/closures/preview`, `GET/POST /api/bpm/cost-centers` |
| BPM — historique | `GET /api/bpm/dashboard[?period=AAAA-MM]`, `GET /api/bpm/figures/:key`, `GET/POST /api/bpm/life-projects`, `PUT /api/bpm/patrimoine`, `GET /api/bpm/preparation`, `POST /api/bpm/prepare` |
| Administration | `GET /api/admin/modules`, `GET /api/admin/parameters[/:key]`, `PUT /api/admin/parameters/:key`, `POST /api/admin/parameters/:key/reset`, `GET /api/admin/metrics[/:key]`, `POST /api/admin/metrics/:key/preview`, `GET /api/admin/journal`, `GET /api/admin/errors` |
| Calendrier | `GET /api/calendar` (calendriers paramétrés), `GET /api/calendar/catalog` (vocabulaire des configurations), `GET /api/calendar/:id?from=AAAA-MM-JJ&to=AAAA-MM-JJ` (repères d'un calendrier nommé), `POST /api/calendar/preview` (configuration fournie à l'appel ; aucune écriture) |
| Object Management | `GET /api/om/objects[/:id]`, `GET /api/om/kinds`, `GET /api/om/checks`, `GET /api/om/debug`, `GET /api/om/csv[/:file]`, `GET /api/om/export.zip` (archive de preuve JSON + CSV d’un instantané figé), `POST /api/_recette/reset` |

Le user de contexte est passé par l'en-tête `x-user-id` (pas d'authentification à ce stade, C04).

Site Angular — espace « Mon budget » (BPM) en deux sections :

- **Démarrer un projet** : `/creer` (Partir de zéro, assistant en sept étapes) ;
- **Ma vision budgétaire** : `/tableau-de-bord`, `/depenses` (registre ; `?operation=…&occurrence=…` ouvre le
  détail d'une échéance), `/piloter` (graphiques et chiffres), `/piloter/agir` (ce qu'il faut faire),
  `/vision` (objectifs et avenir) ;
- détails atteints depuis les chiffres, graphes et listes : `/argent/entrees`, `/argent/postes/:poste`,
  `/argent/reste`.

La période, les filtres et la sélection sont dans l'URL. Anciens liens : `/app` → `/tableau-de-bord`,
`/app/operations` → `/depenses`, `/app/bienvenue` → `/utilisateurs` ; `/app/projets` et `/app/reglages`
restent accessibles hors menu. Espaces distincts : `/utilisateurs` (gestion des utilisateurs) et le socle :
`/projects`, `/tasks`, `/socle/budget`, `/socle/patrimoine`, `/object-management` (`?inspect=<id>` ouvre un
objet), `/admin`, `/admin/calculs`, `/admin/calculs/:key`. Calendriers (même page, configuration par route) : `/calendrier`,
`/calendrier-budget`, `/patrimoine/calendrier` (`?vue=semaine|mois|annee&jour=AAAA-MM-JJ`).

Présentation : styles en couches (`web/src/styles/` : tokens, base, contrôles, structure, composants, pages du
socle), polices locales Inter, IBM Plex Mono et Newsreader (`@fontsource`). Composants partagés des pages BPM
dans `web/src/app/bpm/ui/` : cadre de page, contexte d'URL et lectures protégées contre les réponses périmées,
cartes de chiffres, graphes SVG accessibles (tableau associé, clavier), éditeur d'opération et détail d'échéance.

## Jeux d'essai (`npm run seed`)

Après réinitialisation, le seed crée par HTTP, avec des dates relatives au jour réel :

- **Camille Martin** (individuel, stock d'ouverture 12 000 €, objectif 50 000 €, cycle mensuel au 1er depuis
  trois mois) : salaires, loyer, courses, transport, loisirs et autres revenus sur trois mois terminés ; mois
  courant en partie réalisé, en partie prévu ; les deux périodes les plus anciennes closes, la plus récente
  laissée à clôturer ; projets de la vie « Voyage au Japon » et « Rénovation de la cuisine » avec des tâches
  dans des états variés ; projets noyau de démonstration (exemple 15 h / 9 h / 50 %, homonymes, tâches autonomes,
  sept états).
- **Famille Durand** (famille, stock inconnu, objectif 80 000 €, cycle à configurer) : un centre de coût
  personnalisé et des opérations prévues ce mois-ci, pour montrer les valeurs inconnues.

## Cas d'essai des projets de la vie (`npm run seed:projets`, `npm run e2e:projets`)

Un seul scénario (`api/scripts/project-scenarios.mjs`), écrit comme une suite d'événements datés, rejoue un foyer et
dix projets de la vie sur **sept périodes d'un cycle mensuel** : les six mois qui précèdent le mois en cours (clos le
1er du mois suivant) et le **mois en cours sur tout le mois** (salaires, loyer, courses, énergie, loisirs, anniversaire,
dépenses des projets jusqu'au dernier jour). La date du jour avance avec les événements ; ce qui suit l'arrêt reste
prévu (aucun règlement n'est daté dans le futur).

| Projet | Budget attribué | Ce que le cas montre |
|---|---|---|
| Cuisine équipée | 5 000 € | dans son budget, terminé ; retour ponctuel (revente de l'ancienne cuisine) |
| Voyage en Islande | 3 000 € → 3 450 € | règlement en dépassement (450 €) autorisé, facturé en fin de cycle, parts revalidées |
| Salle de bain | 4 000 € → 4 500 € | part en dépassement refusée puis autorisée (500 €), facturée en fin de cycle |
| Vélo électrique | 1 200 € → 1 400 € | règlement en dépassement (200 €) autorisé, facturé le cycle suivant |
| Location du garage | 400 € | retour récurrent de 90 €/mois au budget de vie dès la mise en location |
| Permis moto | 1 500 € | leçons récurrentes ; part en dépassement refusée, rien n'est écrit |
| Cabane au jardin | aucun | dépenses hors budget de vie tant qu'aucun montant n'est attribué |
| Rentrée scolaire | 900 € | dans son budget ; cantine récurrente |
| Week-end à Lyon | 700 € | dépassement (50 €) autorisé dans le mois en cours : en rouge jusqu'à la fin du cycle |
| Noël en famille | 1 200 € | part en dépassement autorisée (60 €) ; règlement en dépassement refusé (90 €) |

Chaque attendu est recalculé à part : résultat de chaque clôture (reçu − dépenses du budget de vie − charges de projet
validées), reçu et dépensé du mois en cours, état, budget, dépassements et retours de chaque projet, intégrité.

- **Jeu d'essai** : API arrêtée, `npm run seed:projets` ajoute le foyer « TEST PROJETS · Famille Laurent » au stockage
  (autre nom : `-- --nom "…"`), joué jusqu'à aujourd'hui, après sauvegarde du stockage.
- **Tests node** : `api/test/projects-cycles.test.mjs` (jusqu'au 30 novembre 2026, puis arrêt au 4 novembre).
- **Bout en bout** : `npm run build`, puis `npm run e2e:projets`. Le test démarre sa propre API de recette (stockage et
  ports temporaires : les données du poste ne sont jamais touchées) et le site construit, puis rejoue le scénario de
  mai au 30 novembre 2026 dans un vrai navigateur : création des projets et des tâches dans les formulaires du noyau,
  financement, montant attribué, parts, demandes de dépassement et décisions du budget de vie, validation des
  règlements, retours, glisser-déposer des tâches, facturation de fin de cycle ; la vie courante du budget et les
  clôtures passent par l'API. L'horloge de recette de l'API (`PUT /api/_recette/today`, seulement avec
  `J1_ENABLE_RECETTE_RESET=1`) et celle du navigateur avancent ensemble. Les chiffres affichés (tableau de bord,
  projets en rouge, panneau du budget de vie, charges spéciales de Dépenses) sont comparés aux attendus.
  Options : `-- --jusqu-au AAAA-MM-JJ`, `-- --captures <dossier>`. Prérequis : Playwright et Chromium
  (`npm i -D playwright && npx playwright install chromium`).

## Données du site de référence (`npm run import:rjs-forecast`)

Importe les users du site de référence ([`rjsconseil/rjs-forecast`](https://github.com/rjsconseil/rjs-forecast))
avec leurs projets et tâches, Budgets, Patrimoines, opérations, récurrences, règlements, objectifs et périodes
closes, par les règles du socle : chaque objet reçoit un identifiant du socle et garde son ID d'origine dans
`importRef` ; les clôtures sont rejouées par `closePeriod` et comparées au résultat enregistré par la référence.
L'API doit être arrêtée (un seul écrivain) :

```bash
npm run import:rjs-forecast -- --remplacer
```

- source : le dossier `site/data` de la référence. Sans `--source <dossier>` (chemin relatif au dossier du
  socle), l'import lit les fichiers copiés dans `api/sources/rjs-forecast/`, sinon ceux du site de référence
  voisin, `../RJS_Forecast/site/data`. Ces données ne sont pas versionnées ici : ce dépôt est public, celui de la
  référence privé ;
- `--remplacer` : repart des seules données de la référence ; l'ancien stockage est d'abord sauvegardé
  (`api/data/store.before-rjs-forecast-<date>.json`). Sans cette option, les données sont ajoutées au stockage
  existant et un second import est refusé ;
- rapport et données sans équivalent dans le socle (idées non décidées, actifs et allocations du patrimoine,
  versements entre entités, factures…) : `api/data/imports/rjs-forecast/` (`rapport.json`, `hors-contrat.json`).

## Tests

`npm test` lance `api/test/*.test.mjs` :

- `core.test.mjs` — règles pures du noyau (états dérivés, complétude, temps) ;
- `socle.test.mjs` — politique d'identité, idempotence, versions, concurrence, interruption injectée,
  unicité du triplet, composition atomique, références, parcours, Object Management, persistance, registre ;
- `calc.test.mjs` — langage de formule et métriques administrées (révision, aperçu, validation, explication) ;
- `bpm.test.mjs` — composition initiale, périodes, chiffres par période, clôtures, garde des périodes closes,
  tableau de bord administrable, centres de coût ;
- `corrections.test.mjs` — corrections C01 à C11, exemples financiers, migration d'un stockage `j1-store/0.2` ;
- `contracts.test.mjs` — récurrences et occurrences, registre, centres, solde et rapprochement, projection et
  couverture des objectifs, aperçu et simulation sans écriture, directives, Partir de zéro (principal et branche) ;
- `projects.test.mjs` — projets de la vie dans BPM : isolement, budget attribué (charge spéciale), ventilation,
  dépassements (demande, refus, accord), règlement compté à sa validation, facturation de fin de cycle, retours,
  rattachement et garde ;
- `projects-cycles.test.mjs` — les dix cas d'essai des projets sur six mois clos et le mois en cours (26 contrôles), puis arrêt en cours de mois ;
- `calendar.test.mjs` — module Calendrier : calendriers livrés, noyau, isolement et lecture sans écriture,
  paramétrage du survol, des couleurs et de la vue, configurations refusées, Budget/Patrimoine, configuration
  fournie à l'appel, fenêtre de lecture, répétitions ;
- `partitions.test.mjs` — noyau partitionné par user : chargement à la demande, écritures parallèles entre users,
  refus d'écrire la partition d'un autre user, plusieurs instances sur une base ;
- `lecture-sans-copie.test.mjs` — brouillon copié objet par objet : la collection se lit comme avant, seuls les
  objets lus ou écrits sont comparés, `om.list`/`om.by` ne copient que les objets retenus, aperçu sans écriture ;
- `web-fixtures.test.mjs` — les réponses de l'API qui servent aux tests des écrans BPM sont à jour
  (`npm run fixtures:web` pour les refaire).

`npm run api:check` contrôle le code de l'API (aucun nom inconnu, aucune importation ni variable inutilisée) ;
`node api/scripts/bench-noyau.mjs [users] [opérations]` mesure la charge du noyau sur une base temporaire
(voir `docs/ARCHITECTURE.md`, §16).

`npm --prefix web test -- --watch=false` lance les tests unitaires du site (routes et redirections, lectures
protégées contre les réponses périmées, graphes, éditeur d'opération rejouable, dates et modèle du calendrier).

La documentation se range en deux étages : le socle ([`docs/socle/`](docs/socle/README.md)) et les sections ([`docs/sections/`](docs/sections/README.md)), dont le plan est posé.

La matrice de recette « exigence → page/service → preuve → statut » est dans [`docs/RECETTE.md`](docs/RECETTE.md).

## Questions ouvertes

Les comportements provisoires sont marqués **[P]** dans le code et rendus administrables ou réversibles :
flux monétaires père/enfants (C05, non calculés, contrôle `not-run`), réalisation automatique (C06), cycle
mensuel et clôture explicite (C07), centres standards (C08), formule du stock (C09), objectif informatif (C10).

### Plafonds par centre et catégorie

La page **Ma vision budgétaire → Plafonds et catégories** (`/plafonds`) regroupe le paramétrage
et la revue des charges de la période. Les deux plafonds sont indépendants : une catégorie
peut dépasser alors que son centre reste dans son plafond, et inversement. L’engagé est la
somme du payé et du prévu non encore réglé. Les catégories sont stockées dans le middleware
Budget et utilisables pour les opérations ponctuelles comme pour les récurrences.

Avant la création, la modification ou le paiement d’une charge, un aperçu sans écriture
signale les dépassements. L’utilisateur peut toujours confirmer malgré l’alerte. Pour une
récurrence, l’aperçu porte sur la période actuelle ou sa première période si elle commence
plus tard ; les règlements existants restent inchangés. Les dates utilisent les bornes du
cycle de l’utilisateur. La revue détaille les charges contributrices, les marges des autres
centres et le solde prévu : une marge sous un plafond n’est pas de l’argent disponible.

**Jeu de démonstration persistant**, API démarrée : `npm run seed:plafonds`.
Sélectionner **TEST PLAFONDS · Dépassements**, puis `/plafonds`. Le jeu ajoute un utilisateur
sans réinitialiser le site ni modifier les autres utilisateurs. Une nouvelle exécution
conserve le jeu déjà présent et les modifications qui lui auraient été apportées.

| Cas de la période de génération | Engagé | Plafond | Résultat |
| --- | ---: | ---: | --- |
| Centre Alimentation | 430 € | 400 € | +30 € |
| Catégorie Courses du quotidien | 270 € | 250 € | +20 € |
| Catégorie Cinéma, centre Loisirs encore dans son plafond | 60 € | 40 € | +20 € |
| Centre Transport, catégorie Carburant encore dans son plafond | 170 € | 150 € | +20 € |
| Catégorie Cadeaux, centre Divers sans plafond | 65 € | 50 € | +15 € |

Le jeu comprend 11 charges (dont deux récurrences), 7 catégories, 400 € de marge sur les
centres non dépassés, 65 € à compenser sans double comptage et un solde prévu de −35 €.
Les données sont conservées dans la base SQLite `api/data/store.sqlite` ; la sauvegarde complète du site doit
inclure ce fichier. Les tests automatisés utilisent des stockages temporaires distincts.

### Présentation et navigation du module BPM

Les grandes sections utilisent chacune leur couleur, avec des boutons, bandeaux et formulaires
cohérents. **Ma vision budgétaire** propose trois pages dans sa navigation : **Tableau de bord**,
**Gestion du projet de vie** et **Plafonds et catégories**. Les détails des dépenses restent accessibles
depuis les montants et les liens contextuels.

La gestion du projet de vie réunit les objectifs d’épargne et d’excédent, le cap patrimonial,
les objectifs datés et la projection, ainsi que le budget type dans des panneaux repliables.
La page des plafonds distingue trois espaces : **Suivi et pilotage**, **Définir les plafonds** et
**Créer les catégories**. Chaque plafond se règle indépendamment après sélection du poste ou de la catégorie.

Le **Calendrier BPM** (`/calendrier-budget`) permet de personnaliser les sources, les informations
des événements, la densité des cases et les indicateurs de journée. Ces préférences sont mémorisées
par profil dans le navigateur, sans modifier les données financières. Sur ordinateur, les vues
mensuelle et annuelle partagent un cadre carré ; le panneau d’événements prend la même hauteur et
défile indépendamment. Les commandes principales sont regroupées à droite avec des boutons de 48 px.
Sur petit écran, le panneau passe sous le calendrier et la grille peut défiler horizontalement.

Seuls les jeux de référence explicitement autorisés (`api/data/imports/`, `api/data/recettes/*.json`) sont versionnés ; les bases locales (`*.sqlite`), sauvegardes (`store.before-*.json`), configurations (`site.env`), verrous, dépendances et fichiers de compilation restent exclus.
