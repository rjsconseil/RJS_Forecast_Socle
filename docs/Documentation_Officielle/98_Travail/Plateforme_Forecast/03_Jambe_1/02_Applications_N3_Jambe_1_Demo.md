# Jambe 1 · Applications N3 de Démonstration (Gelées SHA-256 · Absentes en Livraison Nue)

> **Clé Pivot de l’élément** : `PF-J1A-0001` .. `PF-J1A-2309` (onglet Excel : `03b_J1_Apps_N3_Demo` dans `00_PILOTAGE-REVUE-PLATEFORME-FORECAST.xlsx`)  
> **Position dans l’architecture** : Jambe 1 · Étage N3 (`mon-projet-de-vie`, `famille`, `financer`)  
> **Périmètre** : Les 3 applications N3 de démonstration portées par la Jambe 1 en mode `demo` (exclues en livraison `nue` DSI).  
> **Inventaire** : **428 fichiers** (425 code/config · 3 SQL) · **2309 objets & fonctions code**.

---

## 1. En-tête — Fichiers de rattachement (Code & SQL)

| Fichier (code ou SQL) | Type | Portée | Statut Gel J1 | Objets / Fonctions | Rôle résumé |
| :--- | :--- | :--- | :--- | ---: | :--- |
| `api/src/modules/famille/champs.mjs` | MJS | Spécifique Jambe 1 (Démo · Gelée) | Gelé SHA-256 | 2 | Budget Famille : le nom des chiffres du foyer, calculés en base ('champs'), et ce que ses membres saisissent ('saisies'). |
| `api/src/modules/famille/decisions.mjs` | MJS | Spécifique Jambe 1 (Démo · Gelée) | Gelé SHA-256 | 1 | Décisions d'un projet : sujets, options en concurrence, avis et votes. La base compte les voix ; ce module ouvre, reçoit et ferme. Fermer un sujet retient des … |
| `api/src/modules/famille/demandes.mjs` | MJS | Spécifique Jambe 1 (Démo · Gelée) | Gelé SHA-256 | 1 | Ce que le site peut demander à Budget Famille : '[code, méthode, route, options]'. Le catalogue CHUB en fait 'CHUB.FAMILLE.<code>' sur '/api/famille<route>' ; … |
| `api/src/modules/famille/droits.mjs` | MJS | Spécifique Jambe 1 (Démo · Gelée) | Gelé SHA-256 | 6 | Qui peut faire quoi dans le foyer. La personne est 'ctx.acteurId' ; la partition lue ou écrite est 'ctx.userId'. |
| `api/src/modules/famille/exports.mjs` | MJS | Spécifique Jambe 1 (Démo · Gelée) | Gelé SHA-256 | 5 | Exports du récapitulatif à date : une page HTML à imprimer (ou à enregistrer en PDF), un texte Markdown et un tableau CSV de tous les mouvements. Mêmes chiffre… |
| `api/src/modules/famille/financement.mjs` | MJS | Spécifique Jambe 1 (Démo · Gelée) | Gelé SHA-256 | 5 | Ce que Budget Famille branche sur le middleware Financement : un projet du foyer est une cible financée, et chacun de ses lots un sous-élément de son enveloppe… |
| `api/src/modules/famille/foyer.mjs` | MJS | Spécifique Jambe 1 (Démo · Gelée) | Gelé SHA-256 | 1 | Le foyer et ses membres : l'application décide qui entre, avec quel rôle et quelle voix ; le middleware Budget tient les participants et leur argent. |
| `api/src/modules/famille/index.mjs` | MJS | Spécifique Jambe 1 (Démo · Gelée) | Gelé SHA-256 | 1 | Budget Famille : l'application du foyer (niveau 3). Qui en fait partie et avec quels droits, les projets, les décisions prises ensemble, les photos et le suivi… |
| `api/src/modules/famille/lectures.mjs` | MJS | Spécifique Jambe 1 (Démo · Gelée) | Gelé SHA-256 | 2 | Lectures nommées de Budget Famille : une procédure 'PROC_FB_*' par lecture (base-de-donnees/objets/20-famille.sql) pour ce qui lui est propre (projets, votes, … |
| `api/src/modules/famille/parametres.mjs` | MJS | Spécifique Jambe 1 (Démo · Gelée) | Gelé SHA-256 | 5 | Les réglages propres à Budget Famille, et ce qu'elle attend du cycle quand elle montre ses pages. |
| `api/src/modules/famille/parcours.mjs` | MJS | Spécifique Jambe 1 (Démo · Gelée) | Gelé SHA-256 | 9 | Le mois de la famille, pas à pas : cinq étapes, et pour chacune son état et sa raison ; puis l'ordre du jour du conseil de famille et les premiers pas d'un nou… |
| `api/src/modules/famille/photos.mjs` | MJS | Spécifique Jambe 1 (Démo · Gelée) | Gelé SHA-256 | 1 | Photos à date. Une photo recopie les lignes que la base vient de calculer ; la clôture d'un cycle, tenue par le middleware Budget, en laisse une aussi. Celle d… |
| `api/src/modules/famille/projets-lies.mjs` | MJS | Spécifique Jambe 1 (Démo · Gelée) | Gelé SHA-256 | 1 | Ce que Budget Famille dit de ses projets aux middlewares Budget et Patrimoine : reconnaître un projet ou un lot, garder leurs soldes après une écriture, ajoute… |
| `api/src/modules/famille/projets.mjs` | MJS | Spécifique Jambe 1 (Démo · Gelée) | Gelé SHA-256 | 4 | Projets du foyer : enveloppe, participants, lots, étapes et demandes de dépassement. Rien ici n'est propre à un voyage : les catégories de lots sont libres et … |
| `api/src/modules/famille/regroupements.mjs` | MJS | Spécifique Jambe 1 (Démo · Gelée) | Gelé SHA-256 | 7 | Les mouvements d'un cycle réunis comme on veut les lire : par jour, poste, personne ou projet. Ici on choisit des lignes, on les range et on les compte ; leurs… |
| `api/src/modules/famille/routes.mjs` | MJS | Spécifique Jambe 1 (Démo · Gelée) | Gelé SHA-256 | 73 | Routes de Budget Famille : une par demande CHUB.FAMILLE.*. Elles ne servent qu'au bus CHUB, jamais directement. 'ctx.userId' est la partition du foyer et 'ctx.… |
| `api/src/modules/famille/schema.mjs` | MJS | Spécifique Jambe 1 (Démo · Gelée) | Gelé SHA-256 | 2 | Budget Famille : ses natures d'objets et le schéma de leurs tables FB_ ('M_EXT_C_schema') : rôles, projets, décisions, photos. Le budget commun, ses participan… |
| `api/src/modules/famille/services.mjs` | MJS | Spécifique Jambe 1 (Démo · Gelée) | Gelé SHA-256 | 1 | Ce que Budget Famille dit de lui-même au socle : la signature de ses appels, les middlewares qui le servent (directement, ou à travers un autre comme le cycle … |
| `api/src/modules/famille/vues-cycles.mjs` | MJS | Spécifique Jambe 1 (Démo · Gelée) | Gelé SHA-256 | 3 | Les cycles du foyer une fois vécus : la clôture guidée, le bilan de chaque cycle et de chaque année, les photos et leur comparaison. Un cycle clos se lit dans … |
| `api/src/modules/famille/vues-epargne.mjs` | MJS | Spécifique Jambe 1 (Démo · Gelée) | Gelé SHA-256 | 7 | L'épargne du foyer et ses objectifs, pour les pages Patrimoine et Objectifs ; et ce qu'un geste changerait, montré avant de l'écrire. Les chiffres viennent de … |
| `api/src/modules/famille/vues-projets.mjs` | MJS | Spécifique Jambe 1 (Démo · Gelée) | Gelé SHA-256 | 1 | Écrans des projets : la liste, puis une fiche avec ses finances, ses décisions et son programme. |
| `api/src/modules/famille/vues-suivi.mjs` | MJS | Spécifique Jambe 1 (Démo · Gelée) | Gelé SHA-256 | 2 | Écrans de suivi : le récapitulatif à une date, et le calendrier du foyer. Les cycles vécus sont dans vues-cycles.mjs, l'épargne dans vues-epargne.mjs. |
| `api/src/modules/famille/vues.mjs` | MJS | Spécifique Jambe 1 (Démo · Gelée) | Gelé SHA-256 | 1 | Ce que chaque écran du foyer reçoit : les lignes de la base, avec les noms et selon les droits de la personne. Une dépense privée n'est rendue qu'à son proprié… |
| `api/src/modules/financer/demandes.mjs` | MJS | Spécifique Jambe 1 (Démo · Gelée) | Gelé SHA-256 | 1 | Ce que le site peut demander à l'application Financement : '[code, méthode, route, options]'. Le catalogue CHUB en fait 'CHUB.FINANCER.<code>' sur '/api/financ… |
| `api/src/modules/financer/index.mjs` | MJS | Spécifique Jambe 1 (Démo · Gelée) | Gelé SHA-256 | 26 | Financement (application de niveau 3) : la vitrine du moteur de Financement 'F_'. Elle ne tient ni table ni règle : elle appelle le module Financement (niveau … |
| `api/src/modules/mon-projet-de-vie/bilans.mjs` | MJS | Spécifique Jambe 1 (Démo · Gelée) | Gelé SHA-256 | 7 | Bilans des cycles budgétaires (docs/LORE-BPM.md) : pour chaque période du cycle, tous les faits (entrées, dépenses par nature, résultat, patrimoine avant et ap… |
| `api/src/modules/mon-projet-de-vie/calendar-default.mjs` | MJS | Spécifique Jambe 1 (Démo · Gelée) | Gelé SHA-256 | 3 | Configuration livrée du calendrier Budget/Patrimoine (application BPM) — déclarée par le module 'bpm' via l'extension 'calendarDefaults' (les sources calculées… |
| `api/src/modules/mon-projet-de-vie/calendar-sources.mjs` | MJS | Spécifique Jambe 1 (Démo · Gelée) | Gelé SHA-256 | 4 | Sources du calendrier fournies par BPM (extension 'calendarSources' du module Calendrier). BPM ne dessine aucun calendrier : il donne ses objets datés sous for… |
| `api/src/modules/mon-projet-de-vie/closing-checks.mjs` | MJS | Spécifique Jambe 1 (Démo · Gelée) | Gelé SHA-256 | 2 | — |
| `api/src/modules/mon-projet-de-vie/closing.mjs` | MJS | Spécifique Jambe 1 (Démo · Gelée) | Gelé SHA-256 | 7 | Parcours de clôture d'un cycle (page « Clôture du cycle » de BPM-Astra) : suivi des points, puis clôture. Un point à suivre est un évènement du cycle qui deman… |
| `api/src/modules/mon-projet-de-vie/composition.mjs` | MJS | Spécifique Jambe 1 (Démo · Gelée) | Gelé SHA-256 | 5 | Accès de BPM à sa composition, et au cadre de cycle que tient le middleware Budget (liaison, cycles ouverts, clôtures). |
| `api/src/modules/mon-projet-de-vie/cycle-actions.mjs` | MJS | Spécifique Jambe 1 (Démo · Gelée) | Gelé SHA-256 | 6 | Actions du cycle (page « Clôture du cycle ») : tout ce que l'utilisateur a enregistré sur Astra pendant la vie d'un cycle et qui touche ce cycle, classé par ca… |
| `api/src/modules/mon-projet-de-vie/cycle-state.mjs` | MJS | Spécifique Jambe 1 (Démo · Gelée) | Gelé SHA-256 | 9 | BPM — état du cycle et préparation d'un user : périodes et clôtures, contexte des métriques, verrou du cycle suivant, contrat de clôture, chiffres d'une clôtur… |
| `api/src/modules/mon-projet-de-vie/demandes.mjs` | MJS | Spécifique Jambe 1 (Démo · Gelée) | Gelé SHA-256 | 91 | Demandes CHUB propres à l'application N3 « Mon projet de vie » (89 capacités : 74 exposées à l'écran, 15 back-office). Déclarées ici et assemblées automatiquem… |
| `api/src/modules/mon-projet-de-vie/diagnostic.mjs` | MJS | Spécifique Jambe 1 (Démo · Gelée) | Gelé SHA-256 | 3 | Un seul branchement du moteur métier au moteur de textes de l'interface courante. Les domaines et les clés de texte restent dans le catalogue partagé, jamais d… |
| `api/src/modules/mon-projet-de-vie/extensions.mjs` | MJS | Spécifique Jambe 1 (Démo · Gelée) | Gelé SHA-256 | 2 | BPM — ce que l'application apporte aux niveaux du dessous (P1 : le dessus enrichit le dessous par extension) : contexte des métriques, sources du calendrier, p… |
| `api/src/modules/mon-projet-de-vie/familles.mjs` | MJS | Spécifique Jambe 1 (Démo · Gelée) | Gelé SHA-256 | 7 | Classement de tous les éléments du budget (modèle de Roosevelt, 10/12/2026) : chaque élément du budget du cycle tombe dans UNE case, et une seule, pour pouvoir… |
| `api/src/modules/mon-projet-de-vie/format.mjs` | MJS | Spécifique Jambe 1 (Démo · Gelée) | Gelé SHA-256 | 7 | Petites écritures communes des lectures de BPM (montants, dates, pluriels) : une seule définition pour tout le module, au lieu d'une copie par fichier. Le form… |
| `api/src/modules/mon-projet-de-vie/import-bancaire.mjs` | MJS | Spécifique Jambe 1 (Démo · Gelée) | Gelé SHA-256 | 1 | Orchestration N3 de l'import bancaire CSV / OFX pour « Mon projet de vie ». Zéro calcul métier ni parsing ici : tout le décodage réside dans 'produit/import-ba… |
| `api/src/modules/mon-projet-de-vie/index.mjs` | MJS | Spécifique Jambe 1 (Démo · Gelée) | Gelé SHA-256 | 6 | Budget/Patrimoine Management (niveau 3, application). Compose les middlewares Budget et Patrimoine sur le noyau : création du user et de son triplet, projets d… |
| `api/src/modules/mon-projet-de-vie/inspection.mjs` | MJS | Spécifique Jambe 1 (Démo · Gelée) | Gelé SHA-256 | 1 | BPM — contrôles d'intégrité de l'application (préparation, liens de composition, clôtures) et vues de diagnostic d'Object Management. Lus par l'inspecteur sur … |
| `api/src/modules/mon-projet-de-vie/lectures.mjs` | MJS | Spécifique Jambe 1 (Démo · Gelée) | Gelé SHA-256 | 6 | Lectures nommées de BPM (voir socle/data/lectures.mjs) : lots SQL 'cycles', 'allocations', 'payments', 'periodes' et ceux des bilans ('bilans', 'bilansProjets'… |
| `api/src/modules/mon-projet-de-vie/life-helpers.mjs` | MJS | Spécifique Jambe 1 (Démo · Gelée) | Gelé SHA-256 | 17 | Utilitaires purs de la vue « Gestion du projet de vie » (extraits de bpm/life.mjs). |
| `api/src/modules/mon-projet-de-vie/life.mjs` | MJS | Spécifique Jambe 1 (Démo · Gelée) | Gelé SHA-256 | 3 | Gestion du projet de vie : lecture de pilotage du projet unique du user, celui qui englobe tous les autres. Six volets : le cycle en cours (budget de la périod… |
| `api/src/modules/mon-projet-de-vie/meteo.mjs` | MJS | Spécifique Jambe 1 (Démo · Gelée) | Gelé SHA-256 | 10 | Météo BPM : l'état du moment des trois sections MPV, lu dans les lectures existantes. - « Mon projet de vie » : les volets du projet de vie (cycle, charges, pr… |
| `api/src/modules/mon-projet-de-vie/metrics.mjs` | MJS | Spécifique Jambe 1 (Démo · Gelée) | Gelé SHA-256 | 41 | Métriques administrées de BPM et tableau de bord par défaut : formules lisibles, sans code. 'usages' : les pages qui affichent le même calcul, avec le libellé … |
| `api/src/modules/mon-projet-de-vie/migrations.mjs` | MJS | Spécifique Jambe 1 (Démo · Gelée) | Gelé SHA-256 | 1 | Migrations des données BPM, de la plus ancienne à la plus récente. Aucun montant ni identifiant n'est changé. |
| `api/src/modules/mon-projet-de-vie/natures.mjs` | MJS | Spécifique Jambe 1 (Démo · Gelée) | Gelé SHA-256 | 8 | Nature des charges du projet de vie [P] : - indispensables : ce qu'il faut payer pour vivre (logement, alimentation, transport, santé, enfants…) ; |
| `api/src/modules/mon-projet-de-vie/parcours.mjs` | MJS | Spécifique Jambe 1 (Démo · Gelée) | Gelé SHA-256 | 10 | BPM — le parcours du cycle en cinq étapes : préparer, vivre, mener ses projets, clôturer, faire grandir le patrimoine. Lecture seule, tirée des volets du proje… |
| `api/src/modules/mon-projet-de-vie/principal.mjs` | MJS | Spécifique Jambe 1 (Démo · Gelée) | Gelé SHA-256 | 1 | BPM — l'ensemble principal d'un user : vision et objectifs, préparation et profil de départ, tableau de bord, cycle (périodes, configuration, clôture comptable… |
| `api/src/modules/mon-projet-de-vie/project-commands.mjs` | MJS | Spécifique Jambe 1 (Démo · Gelée) | Gelé SHA-256 | 1 | Création, rattachement et financement des projets et tâches via les commandes de leurs modules. |
| `api/src/modules/mon-projet-de-vie/project-figures.mjs` | MJS | Spécifique Jambe 1 (Démo · Gelée) | Gelé SHA-256 | 14 | Chiffres des projets, contrôles de cycle et synthèse du financement du budget de vie. |
| `api/src/modules/mon-projet-de-vie/project-reads.mjs` | MJS | Spécifique Jambe 1 (Démo · Gelée) | Gelé SHA-256 | 1 | Lectures BPM par projet ou par tâche. Les montants proviennent du middleware Budget. |
| `api/src/modules/mon-projet-de-vie/projects.mjs` | MJS | Spécifique Jambe 1 (Démo · Gelée) | Gelé SHA-256 | 11 | Projets de la vie dans l'application BPM (niveau 3) : lectures de présentation (fiches, synthèses, contrôles de fin de cycle), composition des créations et enc… |
| `api/src/modules/mon-projet-de-vie/reads-caps.mjs` | MJS | Spécifique Jambe 1 (Démo · Gelée) | Gelé SHA-256 | 6 | Lectures des plafonds de BPM : un plafond par poste de dépense, revue des dépassements, alertes d'une saisie et aperçu avant écriture. Mêmes lignes que le regi… |
| `api/src/modules/mon-projet-de-vie/reads-centers.mjs` | MJS | Spécifique Jambe 1 (Démo · Gelée) | Gelé SHA-256 | 1 | Lectures BPM — postes (centres de coût) et entrées, détail d'un poste. |
| `api/src/modules/mon-projet-de-vie/reads-outlook.mjs` | MJS | Spécifique Jambe 1 (Démo · Gelée) | Gelé SHA-256 | 13 | Lectures BPM — historique et impact, budget type, échéances, événements et directives, vision et projection, aperçu d'une saisie (aucune mutation). |
| `api/src/modules/mon-projet-de-vie/reads-register.mjs` | MJS | Spécifique Jambe 1 (Démo · Gelée) | Gelé SHA-256 | 25 | Lectures BPM — registre des flux : lignes du cycle, flux des projets, perspectives financières, détail d'une ligne. |
| `api/src/modules/mon-projet-de-vie/reads-shared.mjs` | MJS | Spécifique Jambe 1 (Démo · Gelée) | Gelé SHA-256 | 8 | Lectures BPM — constantes et conversions communes aux lectures (périmètres, statuts, natures, montants d'adresse). |
| `api/src/modules/mon-projet-de-vie/reads.mjs` | MJS | Spécifique Jambe 1 (Démo · Gelée) | Gelé SHA-256 | 1 | Lectures communes de l'application BPM (contrats partagés par les pages, graphes et détails). Chaque montant est en centimes entiers ('…Cents') ; chaque contra… |
| `api/src/modules/mon-projet-de-vie/reglements-par-cycle.mjs` | MJS | Spécifique Jambe 1 (Démo · Gelée) | Gelé SHA-256 | 9 | Règlements par cycle (page « Règlements par cycle » de Mes projets) : pour chaque projet de la vie, ce qui lui est attribué, ce qui a été réglé à chacun des de… |
| `api/src/modules/mon-projet-de-vie/routes.mjs` | MJS | Spécifique Jambe 1 (Démo · Gelée) | Gelé SHA-256 | 92 | Routes HTTP de BPM : chaque adresse appelle une lecture ou une commande du module, rien d'autre. |
| `api/src/modules/mon-projet-de-vie/services.mjs` | MJS | Spécifique Jambe 1 (Démo · Gelée) | Gelé SHA-256 | 1 | Ce que BPM dit de lui-même au socle : la signature de ses appels, les middlewares qui le servent (directement, ou à travers un autre comme le cycle derrière le… |
| `api/src/modules/mon-projet-de-vie/variables.mjs` | MJS | Spécifique Jambe 1 (Démo · Gelée) | Gelé SHA-256 | 5 | Données sources des chiffres que les écrans calculaient eux-mêmes (budget récurrent, plafonds, projets de la vie). Chaque variable relit la même lecture que la… |
| `base-de-donnees/objets/14-projet-de-vie.sql` | SQL | Spécifique Jambe 1 (Démo · Gelée) | Gelé SHA-256 | 11 | Gestion du projet de vie (page /api/bpm/life, section CL_). |
| `base-de-donnees/objets/15-projets-finances.sql` | SQL | Spécifique Jambe 1 (Démo · Gelée) | Gelé SHA-256 | 4 | Projets financés par le budget de vie (section Mes projets, MP_). |
| `base-de-donnees/objets/20-famille.sql` | SQL | Spécifique Jambe 1 (Démo · Gelée) | Gelé SHA-256 | 61 | Budget Famille (section FB_) : projets et lots, décisions et votes, épargne libre, points d'attention et calendrier. Le cycle, les postes, les comptes entre me… |
| `web/src/app/famille/cadre/famille-cadre.ts` | TS | Spécifique Jambe 1 (Démo · Gelée) | Gelé SHA-256 | 1 | — |
| `web/src/app/famille/cadre/famille-colonne.ts` | TS | Spécifique Jambe 1 (Démo · Gelée) | Gelé SHA-256 | 5 | — |
| `web/src/app/famille/composants/famille-annee.ts` | TS | Spécifique Jambe 1 (Démo · Gelée) | Gelé SHA-256 | 1 | — |
| `web/src/app/famille/composants/famille-annonce.ts` | TS | Spécifique Jambe 1 (Démo · Gelée) | Gelé SHA-256 | 1 | — |
| `web/src/app/famille/composants/famille-apports.ts` | TS | Spécifique Jambe 1 (Démo · Gelée) | Gelé SHA-256 | 1 | — |
| `web/src/app/famille/composants/famille-bienvenue.ts` | TS | Spécifique Jambe 1 (Démo · Gelée) | Gelé SHA-256 | 1 | — |
| `web/src/app/famille/composants/famille-bilan-annee.ts` | TS | Spécifique Jambe 1 (Démo · Gelée) | Gelé SHA-256 | 1 | — |
| `web/src/app/famille/composants/famille-bilan-cycle.ts` | TS | Spécifique Jambe 1 (Démo · Gelée) | Gelé SHA-256 | 1 | — |
| `web/src/app/famille/composants/famille-bilan-liste.ts` | TS | Spécifique Jambe 1 (Démo · Gelée) | Gelé SHA-256 | 1 | — |
| `web/src/app/famille/composants/famille-cloture-epargne.ts` | TS | Spécifique Jambe 1 (Démo · Gelée) | Gelé SHA-256 | 1 | — |
| `web/src/app/famille/composants/famille-cloture-etape.ts` | TS | Spécifique Jambe 1 (Démo · Gelée) | Gelé SHA-256 | 1 | — |
| `web/src/app/famille/composants/famille-cloture-partage.ts` | TS | Spécifique Jambe 1 (Démo · Gelée) | Gelé SHA-256 | 1 | — |
| `web/src/app/famille/composants/famille-cloture-resultat.ts` | TS | Spécifique Jambe 1 (Démo · Gelée) | Gelé SHA-256 | 1 | — |
| `web/src/app/famille/composants/famille-cloture-tete.ts` | TS | Spécifique Jambe 1 (Démo · Gelée) | Gelé SHA-256 | 1 | — |
| `web/src/app/famille/composants/famille-cloture-verifier.ts` | TS | Spécifique Jambe 1 (Démo · Gelée) | Gelé SHA-256 | 1 | — |
| `web/src/app/famille/composants/famille-coche.ts` | TS | Spécifique Jambe 1 (Démo · Gelée) | Gelé SHA-256 | 1 | — |
| `web/src/app/famille/composants/famille-comparaison.ts` | TS | Spécifique Jambe 1 (Démo · Gelée) | Gelé SHA-256 | 1 | — |
| `web/src/app/famille/composants/famille-compteurs.ts` | TS | Spécifique Jambe 1 (Démo · Gelée) | Gelé SHA-256 | 2 | — |
| `web/src/app/famille/composants/famille-conseil-carte.ts` | TS | Spécifique Jambe 1 (Démo · Gelée) | Gelé SHA-256 | 1 | — |
| `web/src/app/famille/composants/famille-conseil-comptes.ts` | TS | Spécifique Jambe 1 (Démo · Gelée) | Gelé SHA-256 | 1 | — |
| `web/src/app/famille/composants/famille-conseil-decisions.ts` | TS | Spécifique Jambe 1 (Démo · Gelée) | Gelé SHA-256 | 1 | — |
| `web/src/app/famille/composants/famille-conseil-depart.ts` | TS | Spécifique Jambe 1 (Démo · Gelée) | Gelé SHA-256 | 1 | — |
| `web/src/app/famille/composants/famille-conseil-fin.ts` | TS | Spécifique Jambe 1 (Démo · Gelée) | Gelé SHA-256 | 1 | — |
| `web/src/app/famille/composants/famille-conseil-mois.ts` | TS | Spécifique Jambe 1 (Démo · Gelée) | Gelé SHA-256 | 1 | — |
| `web/src/app/famille/composants/famille-conseil-rien.ts` | TS | Spécifique Jambe 1 (Démo · Gelée) | Gelé SHA-256 | 1 | — |
| `web/src/app/famille/composants/famille-conseil-seance.ts` | TS | Spécifique Jambe 1 (Démo · Gelée) | Gelé SHA-256 | 1 | — |
| `web/src/app/famille/composants/famille-conseil-trace.ts` | TS | Spécifique Jambe 1 (Démo · Gelée) | Gelé SHA-256 | 1 | — |
| `web/src/app/famille/composants/famille-conseil-vote.ts` | TS | Spécifique Jambe 1 (Démo · Gelée) | Gelé SHA-256 | 1 | — |
| `web/src/app/famille/composants/famille-cycles.ts` | TS | Spécifique Jambe 1 (Démo · Gelée) | Gelé SHA-256 | 1 | — |
| `web/src/app/famille/composants/famille-decision.ts` | TS | Spécifique Jambe 1 (Démo · Gelée) | Gelé SHA-256 | 1 | — |
| `web/src/app/famille/composants/famille-delai.ts` | TS | Spécifique Jambe 1 (Démo · Gelée) | Gelé SHA-256 | 1 | — |
| `web/src/app/famille/composants/famille-depense-part.ts` | TS | Spécifique Jambe 1 (Démo · Gelée) | Gelé SHA-256 | 2 | — |
| `web/src/app/famille/composants/famille-depenses.ts` | TS | Spécifique Jambe 1 (Démo · Gelée) | Gelé SHA-256 | 1 | — |
| `web/src/app/famille/composants/famille-dialogue.ts` | TS | Spécifique Jambe 1 (Démo · Gelée) | Gelé SHA-256 | 1 | — |
| `web/src/app/famille/composants/famille-dodos.ts` | TS | Spécifique Jambe 1 (Démo · Gelée) | Gelé SHA-256 | 1 | — |
| `web/src/app/famille/composants/famille-ecart.ts` | TS | Spécifique Jambe 1 (Démo · Gelée) | Gelé SHA-256 | 1 | — |
| `web/src/app/famille/composants/famille-egalite.ts` | TS | Spécifique Jambe 1 (Démo · Gelée) | Gelé SHA-256 | 1 | — |
| `web/src/app/famille/composants/famille-epargne-actifs.ts` | TS | Spécifique Jambe 1 (Démo · Gelée) | Gelé SHA-256 | 1 | — |
| `web/src/app/famille/composants/famille-epargne-chiffres.ts` | TS | Spécifique Jambe 1 (Démo · Gelée) | Gelé SHA-256 | 1 | — |
| `web/src/app/famille/composants/famille-epargne-evolution.ts` | TS | Spécifique Jambe 1 (Démo · Gelée) | Gelé SHA-256 | 1 | — |
| `web/src/app/famille/composants/famille-epargne-mouvements.ts` | TS | Spécifique Jambe 1 (Démo · Gelée) | Gelé SHA-256 | 1 | — |
| `web/src/app/famille/composants/famille-epargne-prochain.ts` | TS | Spécifique Jambe 1 (Démo · Gelée) | Gelé SHA-256 | 1 | — |
| `web/src/app/famille/composants/famille-epargne-reperes.ts` | TS | Spécifique Jambe 1 (Démo · Gelée) | Gelé SHA-256 | 1 | — |
| `web/src/app/famille/composants/famille-epargne-usages.ts` | TS | Spécifique Jambe 1 (Démo · Gelée) | Gelé SHA-256 | 1 | — |
| `web/src/app/famille/composants/famille-equipe.ts` | TS | Spécifique Jambe 1 (Démo · Gelée) | Gelé SHA-256 | 1 | — |
| `web/src/app/famille/composants/famille-etapes.ts` | TS | Spécifique Jambe 1 (Démo · Gelée) | Gelé SHA-256 | 1 | — |
| `web/src/app/famille/composants/famille-explication.ts` | TS | Spécifique Jambe 1 (Démo · Gelée) | Gelé SHA-256 | 1 | — |
| `web/src/app/famille/composants/famille-fiche.ts` | TS | Spécifique Jambe 1 (Démo · Gelée) | Gelé SHA-256 | 1 | — |
| `web/src/app/famille/composants/famille-grille.ts` | TS | Spécifique Jambe 1 (Démo · Gelée) | Gelé SHA-256 | 1 | — |
| `web/src/app/famille/composants/famille-image-poste.ts` | TS | Spécifique Jambe 1 (Démo · Gelée) | Gelé SHA-256 | 1 | — |
| `web/src/app/famille/composants/famille-jauge.ts` | TS | Spécifique Jambe 1 (Démo · Gelée) | Gelé SHA-256 | 1 | — |
| `web/src/app/famille/composants/famille-jour.ts` | TS | Spécifique Jambe 1 (Démo · Gelée) | Gelé SHA-256 | 1 | — |
| `web/src/app/famille/composants/famille-lecture.ts` | TS | Spécifique Jambe 1 (Démo · Gelée) | Gelé SHA-256 | 1 | — |
| `web/src/app/famille/composants/famille-ligne.ts` | TS | Spécifique Jambe 1 (Démo · Gelée) | Gelé SHA-256 | 1 | — |
| `web/src/app/famille/composants/famille-listes.ts` | TS | Spécifique Jambe 1 (Démo · Gelée) | Gelé SHA-256 | 3 | — |
| `web/src/app/famille/composants/famille-menu.ts` | TS | Spécifique Jambe 1 (Démo · Gelée) | Gelé SHA-256 | 1 | — |
| `web/src/app/famille/composants/famille-mouvements.ts` | TS | Spécifique Jambe 1 (Démo · Gelée) | Gelé SHA-256 | 1 | — |
| `web/src/app/famille/composants/famille-objectif-carte.ts` | TS | Spécifique Jambe 1 (Démo · Gelée) | Gelé SHA-256 | 1 | — |
| `web/src/app/famille/composants/famille-objectif-essais.ts` | TS | Spécifique Jambe 1 (Démo · Gelée) | Gelé SHA-256 | 1 | — |
| `web/src/app/famille/composants/famille-objectifs-chiffres.ts` | TS | Spécifique Jambe 1 (Démo · Gelée) | Gelé SHA-256 | 1 | — |
| `web/src/app/famille/composants/famille-objectifs-frise.ts` | TS | Spécifique Jambe 1 (Démo · Gelée) | Gelé SHA-256 | 1 | — |
| `web/src/app/famille/composants/famille-objectifs-reussites.ts` | TS | Spécifique Jambe 1 (Démo · Gelée) | Gelé SHA-256 | 1 | — |
| `web/src/app/famille/composants/famille-personne.ts` | TS | Spécifique Jambe 1 (Démo · Gelée) | Gelé SHA-256 | 1 | — |
| `web/src/app/famille/composants/famille-plafond.ts` | TS | Spécifique Jambe 1 (Démo · Gelée) | Gelé SHA-256 | 1 | — |
| `web/src/app/famille/composants/famille-poste-carte.ts` | TS | Spécifique Jambe 1 (Démo · Gelée) | Gelé SHA-256 | 1 | — |
| `web/src/app/famille/composants/famille-premiers-pas.ts` | TS | Spécifique Jambe 1 (Démo · Gelée) | Gelé SHA-256 | 1 | — |
| `web/src/app/famille/composants/famille-priorite.ts` | TS | Spécifique Jambe 1 (Démo · Gelée) | Gelé SHA-256 | 2 | — |
| `web/src/app/famille/composants/famille-progres.ts` | TS | Spécifique Jambe 1 (Démo · Gelée) | Gelé SHA-256 | 1 | — |
| `web/src/app/famille/composants/famille-projet-action.ts` | TS | Spécifique Jambe 1 (Démo · Gelée) | Gelé SHA-256 | 1 | — |
| `web/src/app/famille/composants/famille-projet-argent.ts` | TS | Spécifique Jambe 1 (Démo · Gelée) | Gelé SHA-256 | 1 | — |
| `web/src/app/famille/composants/famille-projet-carte.ts` | TS | Spécifique Jambe 1 (Démo · Gelée) | Gelé SHA-256 | 1 | — |
| `web/src/app/famille/composants/famille-projet-depassements.ts` | TS | Spécifique Jambe 1 (Démo · Gelée) | Gelé SHA-256 | 1 | — |
| `web/src/app/famille/composants/famille-projet-entete.ts` | TS | Spécifique Jambe 1 (Démo · Gelée) | Gelé SHA-256 | 1 | — |
| `web/src/app/famille/composants/famille-projet-enveloppe.ts` | TS | Spécifique Jambe 1 (Démo · Gelée) | Gelé SHA-256 | 1 | — |
| `web/src/app/famille/composants/famille-projet-finances.ts` | TS | Spécifique Jambe 1 (Démo · Gelée) | Gelé SHA-256 | 1 | — |
| `web/src/app/famille/composants/famille-projet-lots.ts` | TS | Spécifique Jambe 1 (Démo · Gelée) | Gelé SHA-256 | 1 | — |
| `web/src/app/famille/composants/famille-projet-moment.ts` | TS | Spécifique Jambe 1 (Démo · Gelée) | Gelé SHA-256 | 1 | — |
| `web/src/app/famille/composants/famille-projet-priorites.ts` | TS | Spécifique Jambe 1 (Démo · Gelée) | Gelé SHA-256 | 1 | — |
| `web/src/app/famille/composants/famille-projet-programme.ts` | TS | Spécifique Jambe 1 (Démo · Gelée) | Gelé SHA-256 | 1 | — |
| `web/src/app/famille/composants/famille-projets-resume.ts` | TS | Spécifique Jambe 1 (Démo · Gelée) | Gelé SHA-256 | 1 | — |
| `web/src/app/famille/composants/famille-proposition.ts` | TS | Spécifique Jambe 1 (Démo · Gelée) | Gelé SHA-256 | 1 | — |
| `web/src/app/famille/composants/famille-registre.ts` | TS | Spécifique Jambe 1 (Démo · Gelée) | Gelé SHA-256 | 1 | — |
| `web/src/app/famille/composants/famille-reglements.ts` | TS | Spécifique Jambe 1 (Démo · Gelée) | Gelé SHA-256 | 1 | — |
| `web/src/app/famille/composants/famille-regroupement.ts` | TS | Spécifique Jambe 1 (Démo · Gelée) | Gelé SHA-256 | 1 | — |
| `web/src/app/famille/composants/famille-regulier.ts` | TS | Spécifique Jambe 1 (Démo · Gelée) | Gelé SHA-256 | 1 | — |
| `web/src/app/famille/composants/famille-repartition.ts` | TS | Spécifique Jambe 1 (Démo · Gelée) | Gelé SHA-256 | 4 | — |
| `web/src/app/famille/composants/famille-replis.ts` | TS | Spécifique Jambe 1 (Démo · Gelée) | Gelé SHA-256 | 6 | — |
| `web/src/app/famille/composants/famille-reserve.ts` | TS | Spécifique Jambe 1 (Démo · Gelée) | Gelé SHA-256 | 1 | — |
| `web/src/app/famille/composants/famille-section.ts` | TS | Spécifique Jambe 1 (Démo · Gelée) | Gelé SHA-256 | 1 | — |
| `web/src/app/famille/composants/famille-statuts.ts` | TS | Spécifique Jambe 1 (Démo · Gelée) | Gelé SHA-256 | 2 | — |
| `web/src/app/famille/composants/famille-sujet.ts` | TS | Spécifique Jambe 1 (Démo · Gelée) | Gelé SHA-256 | 1 | — |
| `web/src/app/famille/composants/famille-sujets.ts` | TS | Spécifique Jambe 1 (Démo · Gelée) | Gelé SHA-256 | 2 | — |
| `web/src/app/famille/composants/famille-tache-carte.ts` | TS | Spécifique Jambe 1 (Démo · Gelée) | Gelé SHA-256 | 1 | — |
| `web/src/app/famille/composants/famille-tache-ligne.ts` | TS | Spécifique Jambe 1 (Démo · Gelée) | Gelé SHA-256 | 1 | — |
| `web/src/app/famille/composants/famille-tache-quand.ts` | TS | Spécifique Jambe 1 (Démo · Gelée) | Gelé SHA-256 | 1 | — |
| `web/src/app/famille/composants/famille-tache-qui.ts` | TS | Spécifique Jambe 1 (Démo · Gelée) | Gelé SHA-256 | 1 | — |
| `web/src/app/famille/composants/famille-tache-rapide.ts` | TS | Spécifique Jambe 1 (Démo · Gelée) | Gelé SHA-256 | 1 | — |
| `web/src/app/famille/composants/famille-tache-reperes.ts` | TS | Spécifique Jambe 1 (Démo · Gelée) | Gelé SHA-256 | 1 | — |
| `web/src/app/famille/composants/famille-taches-groupe.ts` | TS | Spécifique Jambe 1 (Démo · Gelée) | Gelé SHA-256 | 1 | — |
| `web/src/app/famille/composants/famille-taches.ts` | TS | Spécifique Jambe 1 (Démo · Gelée) | Gelé SHA-256 | 1 | — |
| `web/src/app/famille/composants/famille-versements.ts` | TS | Spécifique Jambe 1 (Démo · Gelée) | Gelé SHA-256 | 1 | — |
| `web/src/app/famille/composants/famille-vide.ts` | TS | Spécifique Jambe 1 (Démo · Gelée) | Gelé SHA-256 | 2 | — |
| `web/src/app/famille/composants/famille-visage.ts` | TS | Spécifique Jambe 1 (Démo · Gelée) | Gelé SHA-256 | 4 | — |
| `web/src/app/famille/composants/famille-vise.ts` | TS | Spécifique Jambe 1 (Démo · Gelée) | Gelé SHA-256 | 1 | — |
| `web/src/app/famille/famille-parcours.ts` | TS | Spécifique Jambe 1 (Démo · Gelée) | Gelé SHA-256 | 12 | — |
| `web/src/app/famille/famille-types.ts` | TS | Spécifique Jambe 1 (Démo · Gelée) | Gelé SHA-256 | 4 | — |
| `web/src/app/famille/famille.application.ts` | TS | Spécifique Jambe 1 (Démo · Gelée) | Gelé SHA-256 | 2 | — |
| `web/src/app/famille/pages/famille-bilans.page.ts` | TS | Spécifique Jambe 1 (Démo · Gelée) | Gelé SHA-256 | 1 | — |
| `web/src/app/famille/pages/famille-budget.page.ts` | TS | Spécifique Jambe 1 (Démo · Gelée) | Gelé SHA-256 | 1 | — |
| `web/src/app/famille/pages/famille-calendrier.page.ts` | TS | Spécifique Jambe 1 (Démo · Gelée) | Gelé SHA-256 | 1 | — |
| `web/src/app/famille/pages/famille-cloture.page.ts` | TS | Spécifique Jambe 1 (Démo · Gelée) | Gelé SHA-256 | 1 | — |
| `web/src/app/famille/pages/famille-cockpit.page.ts` | TS | Spécifique Jambe 1 (Démo · Gelée) | Gelé SHA-256 | 1 | — |
| `web/src/app/famille/pages/famille-conseil.page.ts` | TS | Spécifique Jambe 1 (Démo · Gelée) | Gelé SHA-256 | 1 | — |
| `web/src/app/famille/pages/famille-membres.page.ts` | TS | Spécifique Jambe 1 (Démo · Gelée) | Gelé SHA-256 | 1 | — |
| `web/src/app/famille/pages/famille-mouvements.page.ts` | TS | Spécifique Jambe 1 (Démo · Gelée) | Gelé SHA-256 | 1 | — |
| `web/src/app/famille/pages/famille-objectifs.page.ts` | TS | Spécifique Jambe 1 (Démo · Gelée) | Gelé SHA-256 | 1 | — |
| `web/src/app/famille/pages/famille-patrimoine.page.ts` | TS | Spécifique Jambe 1 (Démo · Gelée) | Gelé SHA-256 | 1 | — |
| `web/src/app/famille/pages/famille-plafonds.page.ts` | TS | Spécifique Jambe 1 (Démo · Gelée) | Gelé SHA-256 | 1 | — |
| `web/src/app/famille/pages/famille-projet.page.ts` | TS | Spécifique Jambe 1 (Démo · Gelée) | Gelé SHA-256 | 1 | — |
| `web/src/app/famille/pages/famille-projets.page.ts` | TS | Spécifique Jambe 1 (Démo · Gelée) | Gelé SHA-256 | 1 | — |
| `web/src/app/famille/pages/famille-recapitulatif.page.ts` | TS | Spécifique Jambe 1 (Démo · Gelée) | Gelé SHA-256 | 1 | — |
| `web/src/app/famille/pages/famille-reglages.page.ts` | TS | Spécifique Jambe 1 (Démo · Gelée) | Gelé SHA-256 | 1 | — |
| `web/src/app/famille/pages/famille-taches.page.ts` | TS | Spécifique Jambe 1 (Démo · Gelée) | Gelé SHA-256 | 1 | — |
| `web/src/app/famille/pages/famille-votes.page.ts` | TS | Spécifique Jambe 1 (Démo · Gelée) | Gelé SHA-256 | 1 | — |
| `web/src/app/famille/parcours/argent.ts` | TS | Spécifique Jambe 1 (Démo · Gelée) | Gelé SHA-256 | 1 | — |
| `web/src/app/famille/parcours/epargne.ts` | TS | Spécifique Jambe 1 (Démo · Gelée) | Gelé SHA-256 | 1 | — |
| `web/src/app/famille/parcours/foyer.ts` | TS | Spécifique Jambe 1 (Démo · Gelée) | Gelé SHA-256 | 1 | — |
| `web/src/app/famille/parcours/projets.ts` | TS | Spécifique Jambe 1 (Démo · Gelée) | Gelé SHA-256 | 1 | — |
| `web/src/app/famille/tampon/bilans-mots.ts` | TS | Spécifique Jambe 1 (Démo · Gelée) | Gelé SHA-256 | 9 | Les bilans, dits en mots : le nom d'une photo, ce qu'un cycle a de remarquable, et deux photos rangées par sens. Les écarts, leur sens et le meilleur cycle vie… |
| `web/src/app/famille/tampon/cloture-mots.ts` | TS | Spécifique Jambe 1 (Démo · Gelée) | Gelé SHA-256 | 7 | La clôture d'un cycle, dite en mots : où en est chaque étape, ce qui manque encore, et le jour où l'on pourra clore. Les états et les nombres viennent de la ba… |
| `web/src/app/famille/tampon/epargne-effets.ts` | TS | Spécifique Jambe 1 (Démo · Gelée) | Gelé SHA-256 | 4 | Ce que changerait un geste d'épargne, avant de le valider : les mêmes chiffres de la base, avant et après, et la phrase qui les explique. Rien n'est calculé ic… |
| `web/src/app/famille/tampon/epargne-images.ts` | TS | Spécifique Jambe 1 (Démo · Gelée) | Gelé SHA-256 | 1 | L'image d'un objectif : celle de son projet, sinon un petit dessin choisi d'après son nom (« Vélo de Dany » : 🚲). Un enfant reconnaît l'objectif avant de savo… |
| `web/src/app/famille/tampon/epargne-mots.ts` | TS | Spécifique Jambe 1 (Démo · Gelée) | Gelé SHA-256 | 14 | L'épargne et les bilans, dits en mots : la raison d'un état, un mois, un virement, ce que quelques euros changeraient. Les chiffres viennent de la base ; ici, … |
| `web/src/app/famille/tampon/epargne-priorites.ts` | TS | Spécifique Jambe 1 (Démo · Gelée) | Gelé SHA-256 | 8 | Ce qui compte d'abord sur chaque page de l'épargne : le bloc « Priorité » de la colonne de droite. Chaque page regarde ses propres chiffres ; aucune ne répète … |
| `web/src/app/famille/tampon/famille-acces.ts` | TS | Spécifique Jambe 1 (Démo · Gelée) | Gelé SHA-256 | 7 | — |
| `web/src/app/famille/tampon/famille-accueil.ts` | TS | Spécifique Jambe 1 (Démo · Gelée) | Gelé SHA-256 | 3 | — |
| `web/src/app/famille/tampon/famille-conseil.ts` | TS | Spécifique Jambe 1 (Démo · Gelée) | Gelé SHA-256 | 13 | Le conseil de famille : une réunion guidée en six temps. Le serveur dit qui présente, qui prend le relais et ce qu'il y a à voir ; ce fichier suit la réunion :… |
| `web/src/app/famille/tampon/famille-effets.ts` | TS | Spécifique Jambe 1 (Démo · Gelée) | Gelé SHA-256 | 3 | Ce que montre un aperçu : les mêmes chiffres de la base, avant et après. Rien n'est calculé ici, on choisit des lignes. |
| `web/src/app/famille/tampon/famille-etapes.ts` | TS | Spécifique Jambe 1 (Démo · Gelée) | Gelé SHA-256 | 4 | Le mois pas à pas : le serveur dit où en est chaque étape et pourquoi ; ce fichier le met en phrases et dit où aller. |
| `web/src/app/famille/tampon/famille-formulaire.ts` | TS | Spécifique Jambe 1 (Démo · Gelée) | Gelé SHA-256 | 15 | Un geste de Budget Famille : les champs qu'il demande, la demande CHUB qu'il envoie et l'aperçu qu'il montre avant. Une seule fenêtre (composants/famille-dialo… |
| `web/src/app/famille/tampon/famille-foyer.ts` | TS | Spécifique Jambe 1 (Démo · Gelée) | Gelé SHA-256 | 6 | — |
| `web/src/app/famille/tampon/famille-gestes.ts` | TS | Spécifique Jambe 1 (Démo · Gelée) | Gelé SHA-256 | 8 | — |
| `web/src/app/famille/tampon/famille-images.ts` | TS | Spécifique Jambe 1 (Démo · Gelée) | Gelé SHA-256 | 1 | L'image d'un poste suit son nom, le premier mot reconnu gagne : un poste ajouté par la famille (« Le chat », « Cantine ») trouve la sienne. |
| `web/src/app/famille/tampon/famille-jours.ts` | TS | Spécifique Jambe 1 (Démo · Gelée) | Gelé SHA-256 | 12 | Les jours de l'agenda : aujourd'hui, et la période qu'une vue du calendrier demande au serveur. Aucun montant ici. |
| `web/src/app/famille/tampon/famille-modeles.ts` | TS | Spécifique Jambe 1 (Démo · Gelée) | Gelé SHA-256 | 116 | Ce que les lectures 'CHUB.FAMILLE.*' rendent à l'interface. Les montants sont en centimes et déjà calculés par la base. La liste exacte des champs est contrôlé… |
| `web/src/app/famille/tampon/famille-plafonds.ts` | TS | Spécifique Jambe 1 (Démo · Gelée) | Gelé SHA-256 | 9 | Le réglage d'un plafond, pendant la saisie : l'échelle du curseur, le reste ou le dépassement et le niveau atteint. Copie des règles de la fenêtre des plafonds… |
| `web/src/app/famille/tampon/famille-portraits.ts` | TS | Spécifique Jambe 1 (Démo · Gelée) | Gelé SHA-256 | 8 | Le visage de chacun et l'image d'un projet : la base garde un code, l'écran le dessine. Aucune déduction sur la personne : sans emblème choisi, c'est l'initial… |
| `web/src/app/famille/tampon/famille-relais.ts` | TS | Spécifique Jambe 1 (Démo · Gelée) | Gelé SHA-256 | 4 | — |
| `web/src/app/famille/tampon/famille-textes.ts` | TS | Spécifique Jambe 1 (Démo · Gelée) | Gelé SHA-256 | 6 | Noms des codes que la base calcule sans les déclarer comme états : phases d'un cycle, avancement d'un mouvement, groupes de postes, types d'alerte et d'événeme… |
| `web/src/app/famille/tampon/famille-tuiles.ts` | TS | Spécifique Jambe 1 (Démo · Gelée) | Gelé SHA-256 | 18 | Les tuiles de chiffres clés et les parts d'une répartition : chaque valeur vient telle quelle de la base, on ne fait que la nommer. |
| `web/src/app/famille/tampon/famille-voix.ts` | TS | Spécifique Jambe 1 (Démo · Gelée) | Gelé SHA-256 | 3 | — |
| `web/src/app/famille/tampon/gestes/champs.ts` | TS | Spécifique Jambe 1 (Démo · Gelée) | Gelé SHA-256 | 9 | Briques communes des formulaires : un champ, un montant prérempli, les listes d'un choix. |
| `web/src/app/famille/tampon/gestes/gestes-accueil.ts` | TS | Spécifique Jambe 1 (Démo · Gelée) | Gelé SHA-256 | 3 | — |
| `web/src/app/famille/tampon/gestes/gestes-decisions.ts` | TS | Spécifique Jambe 1 (Démo · Gelée) | Gelé SHA-256 | 13 | — |
| `web/src/app/famille/tampon/gestes/gestes-depart.ts` | TS | Spécifique Jambe 1 (Démo · Gelée) | Gelé SHA-256 | 2 | — |
| `web/src/app/famille/tampon/gestes/gestes-epargne.ts` | TS | Spécifique Jambe 1 (Démo · Gelée) | Gelé SHA-256 | 19 | — |
| `web/src/app/famille/tampon/gestes/gestes-foyer.ts` | TS | Spécifique Jambe 1 (Démo · Gelée) | Gelé SHA-256 | 13 | — |
| `web/src/app/famille/tampon/gestes/gestes-mouvements.ts` | TS | Spécifique Jambe 1 (Démo · Gelée) | Gelé SHA-256 | 12 | — |
| `web/src/app/famille/tampon/gestes/gestes-projets.ts` | TS | Spécifique Jambe 1 (Démo · Gelée) | Gelé SHA-256 | 17 | — |
| `web/src/app/famille/tampon/gestes/relecture.ts` | TS | Spécifique Jambe 1 (Démo · Gelée) | Gelé SHA-256 | 3 | Relire avant de valider : ce qu'on vient d'écrire, en mots et au format du site. |
| `web/src/app/famille/tampon/index.ts` | TS | Spécifique Jambe 1 (Démo · Gelée) | Gelé SHA-256 | 33 | Tout ce que les pages et les composants de Budget Famille reçoivent de leur zone tampon. |
| `web/src/app/famille/tampon/projets-actions.ts` | TS | Spécifique Jambe 1 (Démo · Gelée) | Gelé SHA-256 | 5 | La prochaine chose à faire dans un projet. La base la choisit ('projet.actions', la plus pressante d'abord) ; ici on la met en mots et on dit où elle se fait. … |
| `web/src/app/famille/tampon/relais-argent.ts` | TS | Spécifique Jambe 1 (Démo · Gelée) | Gelé SHA-256 | 22 | — |
| `web/src/app/famille/tampon/relais-calendrier.ts` | TS | Spécifique Jambe 1 (Démo · Gelée) | Gelé SHA-256 | 6 | Le calendrier du foyer : la vue, le jour choisi et les filtres vivent dans l'adresse ; le serveur rend les événements et les totaux. |
| `web/src/app/famille/tampon/relais-epargne.ts` | TS | Spécifique Jambe 1 (Démo · Gelée) | Gelé SHA-256 | 3 | — |
| `web/src/app/famille/tampon/relais-foyer.ts` | TS | Spécifique Jambe 1 (Démo · Gelée) | Gelé SHA-256 | 3 | — |
| `web/src/app/famille/tampon/relais-projets.ts` | TS | Spécifique Jambe 1 (Démo · Gelée) | Gelé SHA-256 | 17 | — |
| `web/src/app/famille/tampon/relais-taches.ts` | TS | Spécifique Jambe 1 (Démo · Gelée) | Gelé SHA-256 | 8 | Ranger des tâches : par statut, échéance, personne, lot ou projet. La fiche d'un projet et la page Tâches montrent le même tableau, et l'adresse garde les même… |
| `web/src/app/famille/tampon/votes-mots.ts` | TS | Spécifique Jambe 1 (Démo · Gelée) | Gelé SHA-256 | 10 | Un vote, en mots : où il en est pour la personne connectée, sa règle, et ce que sa voix pèse. Rien ne se compte ici : les voix, la participation, l'égalité et … |
| `web/src/app/financement/financer-acces.ts` | TS | Spécifique Jambe 1 (Démo · Gelée) | Gelé SHA-256 | 25 | — |
| `web/src/app/financement/financer.application.ts` | TS | Spécifique Jambe 1 (Démo · Gelée) | Gelé SHA-256 | 2 | — |
| `web/src/app/financement/financer.page.ts` | TS | Spécifique Jambe 1 (Démo · Gelée) | Gelé SHA-256 | 1 | — |
| `web/src/app/financement/financer.relais.ts` | TS | Spécifique Jambe 1 (Démo · Gelée) | Gelé SHA-256 | 15 | — |
| `web/src/app/mon-projet-de-vie/cadre/mpv-actions.ts` | TS | Spécifique Jambe 1 (Démo · Gelée) | Gelé SHA-256 | 9 | — |
| `web/src/app/mon-projet-de-vie/cadre/mpv-cadre.controller.ts` | TS | Spécifique Jambe 1 (Démo · Gelée) | Gelé SHA-256 | 1 | — |
| `web/src/app/mon-projet-de-vie/cadre/mpv-cadre.ts` | TS | Spécifique Jambe 1 (Démo · Gelée) | Gelé SHA-256 | 1 | — |
| `web/src/app/mon-projet-de-vie/cadre/mpv-ponts.ts` | TS | Spécifique Jambe 1 (Démo · Gelée) | Gelé SHA-256 | 2 | — |
| `web/src/app/mon-projet-de-vie/cadre/mpv-profil.ts` | TS | Spécifique Jambe 1 (Démo · Gelée) | Gelé SHA-256 | 1 | — |
| `web/src/app/mon-projet-de-vie/contrats/bilans.ts` | TS | Spécifique Jambe 1 (Démo · Gelée) | Gelé SHA-256 | 3 | Contrat d’interface de la page Bilans. |
| `web/src/app/mon-projet-de-vie/contrats/budget.ts` | TS | Spécifique Jambe 1 (Démo · Gelée) | Gelé SHA-256 | 4 | Contrat d’interface de la page Budget récurrent. |
| `web/src/app/mon-projet-de-vie/contrats/cadre.ts` | TS | Spécifique Jambe 1 (Démo · Gelée) | Gelé SHA-256 | 8 | Contrat d’interface du cadre MPV (éditeurs transverses et navigation de période). |
| `web/src/app/mon-projet-de-vie/contrats/cloture.ts` | TS | Spécifique Jambe 1 (Démo · Gelée) | Gelé SHA-256 | 3 | Contrat d’interface de la page Clôture du cycle. |
| `web/src/app/mon-projet-de-vie/contrats/connexion.ts` | TS | Spécifique Jambe 1 (Démo · Gelée) | Gelé SHA-256 | 10 | Contrat de connexion, sans import de composant ni de catalogue d’écrans. |
| `web/src/app/mon-projet-de-vie/contrats/cycle-reglages.ts` | TS | Spécifique Jambe 1 (Démo · Gelée) | Gelé SHA-256 | 4 | Contrat d’interface de la page Réglages du cycle. |
| `web/src/app/mon-projet-de-vie/contrats/declaration.ts` | TS | Spécifique Jambe 1 (Démo · Gelée) | Gelé SHA-256 | 6 | Contrat d'interface, partie DÉCLARATION : ce qu'une interface spécifique emploie pour se déclarer (catalogue des écrans métier de BPM, traduction de leurs adre… |
| `web/src/app/mon-projet-de-vie/contrats/objectif.ts` | TS | Spécifique Jambe 1 (Démo · Gelée) | Gelé SHA-256 | 3 | Contrat d’interface de la page Objectif et projection. |
| `web/src/app/mon-projet-de-vie/contrats/objectifs-dates.ts` | TS | Spécifique Jambe 1 (Démo · Gelée) | Gelé SHA-256 | 8 | Contrat d’interface de la page Objectifs datés. |
| `web/src/app/mon-projet-de-vie/contrats/patrimoine.ts` | TS | Spécifique Jambe 1 (Démo · Gelée) | Gelé SHA-256 | 3 | Contrat d’interface de la page Patrimoine. |
| `web/src/app/mon-projet-de-vie/contrats/previsions.ts` | TS | Spécifique Jambe 1 (Démo · Gelée) | Gelé SHA-256 | 2 | Contrat d’interface de la page Météo et prévisions. |
| `web/src/app/mon-projet-de-vie/contrats/profil.ts` | TS | Spécifique Jambe 1 (Démo · Gelée) | Gelé SHA-256 | 1 | Contrat d’interface du sélecteur de profil MPV. |
| `web/src/app/mon-projet-de-vie/contrats/projet.ts` | TS | Spécifique Jambe 1 (Démo · Gelée) | Gelé SHA-256 | 3 | Contrat d’interface de la fiche d’un Projet de la vie. |
| `web/src/app/mon-projet-de-vie/contrats/projets.ts` | TS | Spécifique Jambe 1 (Démo · Gelée) | Gelé SHA-256 | 3 | Contrat d’interface de la liste des Projets de la vie. |
| `web/src/app/mon-projet-de-vie/contrats/quotidien.ts` | TS | Spécifique Jambe 1 (Démo · Gelée) | Gelé SHA-256 | 4 | Contrat d’interface de la page Mon quotidien. |
| `web/src/app/mon-projet-de-vie/contrats/reglements.ts` | TS | Spécifique Jambe 1 (Démo · Gelée) | Gelé SHA-256 | 3 | Contrat d’interface de la page Règlements par cycle. |
| `web/src/app/mon-projet-de-vie/contrats/taches.ts` | TS | Spécifique Jambe 1 (Démo · Gelée) | Gelé SHA-256 | 3 | Contrat d’interface de la page Tâches. |
| `web/src/app/mon-projet-de-vie/contrats/vivre.ts` | TS | Spécifique Jambe 1 (Démo · Gelée) | Gelé SHA-256 | 8 | Contrat d’interface des pages Mouvements, Plafonds et Postes. |
| `web/src/app/mon-projet-de-vie/mpv-ecrans.ts` | TS | Spécifique Jambe 1 (Démo · Gelée) | Gelé SHA-256 | 6 | Métadonnées des anciennes adresses utilisées par MPV. Seuls les parcours MPV chargent des écrans. |
| `web/src/app/mon-projet-de-vie/mpv-parcours.ts` | TS | Spécifique Jambe 1 (Démo · Gelée) | Gelé SHA-256 | 20 | — |
| `web/src/app/mon-projet-de-vie/mpv-types.ts` | TS | Spécifique Jambe 1 (Démo · Gelée) | Gelé SHA-256 | 7 | — |
| `web/src/app/mon-projet-de-vie/mpv.application.ts` | TS | Spécifique Jambe 1 (Démo · Gelée) | Gelé SHA-256 | 2 | — |
| `web/src/app/mon-projet-de-vie/objectifs/objectives-model.ts` | TS | Spécifique Jambe 1 (Démo · Gelée) | Gelé SHA-256 | 2 | — |
| `web/src/app/mon-projet-de-vie/pages/cloturer/mpv-bilans.page.ts` | TS | Spécifique Jambe 1 (Démo · Gelée) | Gelé SHA-256 | 1 | — |
| `web/src/app/mon-projet-de-vie/pages/cloturer/mpv-cloture.page.ts` | TS | Spécifique Jambe 1 (Démo · Gelée) | Gelé SHA-256 | 1 | — |
| `web/src/app/mon-projet-de-vie/pages/cloturer/mpv-cycle-reglages.controller.ts` | TS | Spécifique Jambe 1 (Démo · Gelée) | Gelé SHA-256 | 4 | — |
| `web/src/app/mon-projet-de-vie/pages/cloturer/mpv-cycle-reglages.page.ts` | TS | Spécifique Jambe 1 (Démo · Gelée) | Gelé SHA-256 | 1 | — |
| `web/src/app/mon-projet-de-vie/pages/patrimoine/mpv-objectif.page.ts` | TS | Spécifique Jambe 1 (Démo · Gelée) | Gelé SHA-256 | 1 | — |
| `web/src/app/mon-projet-de-vie/pages/patrimoine/mpv-objectifs-dates.controller.ts` | TS | Spécifique Jambe 1 (Démo · Gelée) | Gelé SHA-256 | 1 | — |
| `web/src/app/mon-projet-de-vie/pages/patrimoine/mpv-objectifs-dates.page.ts` | TS | Spécifique Jambe 1 (Démo · Gelée) | Gelé SHA-256 | 1 | — |
| `web/src/app/mon-projet-de-vie/pages/patrimoine/mpv-patrimoine.page.ts` | TS | Spécifique Jambe 1 (Démo · Gelée) | Gelé SHA-256 | 1 | — |
| `web/src/app/mon-projet-de-vie/pages/preparer/mpv-budget.controller.ts` | TS | Spécifique Jambe 1 (Démo · Gelée) | Gelé SHA-256 | 2 | — |
| `web/src/app/mon-projet-de-vie/pages/preparer/mpv-budget.page.ts` | TS | Spécifique Jambe 1 (Démo · Gelée) | Gelé SHA-256 | 1 | — |
| `web/src/app/mon-projet-de-vie/pages/projets/mpv-projet.page.ts` | TS | Spécifique Jambe 1 (Démo · Gelée) | Gelé SHA-256 | 1 | — |
| `web/src/app/mon-projet-de-vie/pages/projets/mpv-projets.page.ts` | TS | Spécifique Jambe 1 (Démo · Gelée) | Gelé SHA-256 | 1 | — |
| `web/src/app/mon-projet-de-vie/pages/projets/mpv-reglements.page.ts` | TS | Spécifique Jambe 1 (Démo · Gelée) | Gelé SHA-256 | 1 | — |
| `web/src/app/mon-projet-de-vie/pages/quotidien/mpv-previsions.controller.ts` | TS | Spécifique Jambe 1 (Démo · Gelée) | Gelé SHA-256 | 1 | — |
| `web/src/app/mon-projet-de-vie/pages/quotidien/mpv-previsions.page.ts` | TS | Spécifique Jambe 1 (Démo · Gelée) | Gelé SHA-256 | 1 | — |
| `web/src/app/mon-projet-de-vie/pages/quotidien/mpv-quotidien.controller.ts` | TS | Spécifique Jambe 1 (Démo · Gelée) | Gelé SHA-256 | 2 | — |
| `web/src/app/mon-projet-de-vie/pages/quotidien/mpv-quotidien.page.ts` | TS | Spécifique Jambe 1 (Démo · Gelée) | Gelé SHA-256 | 1 | — |
| `web/src/app/mon-projet-de-vie/pages/vivre/mpv-calendrier.page.ts` | TS | Spécifique Jambe 1 (Démo · Gelée) | Gelé SHA-256 | 1 | — |
| `web/src/app/mon-projet-de-vie/pages/vivre/mpv-mouvements.page.ts` | TS | Spécifique Jambe 1 (Démo · Gelée) | Gelé SHA-256 | 1 | — |
| `web/src/app/mon-projet-de-vie/pages/vivre/mpv-plafonds.page.ts` | TS | Spécifique Jambe 1 (Démo · Gelée) | Gelé SHA-256 | 1 | — |
| `web/src/app/mon-projet-de-vie/pages/vivre/mpv-poste.page.ts` | TS | Spécifique Jambe 1 (Démo · Gelée) | Gelé SHA-256 | 1 | — |
| `web/src/app/mon-projet-de-vie/pages/vivre/mpv-postes.controller.ts` | TS | Spécifique Jambe 1 (Démo · Gelée) | Gelé SHA-256 | 3 | — |
| `web/src/app/mon-projet-de-vie/pages/vivre/mpv-postes.page.ts` | TS | Spécifique Jambe 1 (Démo · Gelée) | Gelé SHA-256 | 1 | — |
| `web/src/app/mon-projet-de-vie/pages/vivre/mpv-registre.ts` | TS | Spécifique Jambe 1 (Démo · Gelée) | Gelé SHA-256 | 1 | — |
| `web/src/app/mon-projet-de-vie/pages/vivre/mpv-taches.page.ts` | TS | Spécifique Jambe 1 (Démo · Gelée) | Gelé SHA-256 | 1 | — |
| `web/src/app/mon-projet-de-vie/pages/vivre/mpv-volets.ts` | TS | Spécifique Jambe 1 (Démo · Gelée) | Gelé SHA-256 | 3 | Le registre, les plafonds et le catalogue partagent la période et les filtres. Seuls les paramètres d'un détail ou d'un formulaire se ferment au changement de … |
| `web/src/app/mon-projet-de-vie/parcours/cloturer.ts` | TS | Spécifique Jambe 1 (Démo · Gelée) | Gelé SHA-256 | 1 | — |
| `web/src/app/mon-projet-de-vie/parcours/patrimoine.ts` | TS | Spécifique Jambe 1 (Démo · Gelée) | Gelé SHA-256 | 1 | — |
| `web/src/app/mon-projet-de-vie/parcours/preparer.ts` | TS | Spécifique Jambe 1 (Démo · Gelée) | Gelé SHA-256 | 1 | — |
| `web/src/app/mon-projet-de-vie/parcours/projets.ts` | TS | Spécifique Jambe 1 (Démo · Gelée) | Gelé SHA-256 | 1 | — |
| `web/src/app/mon-projet-de-vie/parcours/quotidien.ts` | TS | Spécifique Jambe 1 (Démo · Gelée) | Gelé SHA-256 | 1 | — |
| `web/src/app/mon-projet-de-vie/parcours/vivre.ts` | TS | Spécifique Jambe 1 (Démo · Gelée) | Gelé SHA-256 | 1 | — |
| `web/src/app/mon-projet-de-vie/projets/colonne-terminee.ts` | TS | Spécifique Jambe 1 (Démo · Gelée) | Gelé SHA-256 | 1 | — |
| `web/src/app/mon-projet-de-vie/projets/funding-dialogs.relais.ts` | TS | Spécifique Jambe 1 (Démo · Gelée) | Gelé SHA-256 | 4 | — |
| `web/src/app/mon-projet-de-vie/projets/funding-dialogs.ts` | TS | Spécifique Jambe 1 (Démo · Gelée) | Gelé SHA-256 | 2 | — |
| `web/src/app/mon-projet-de-vie/projets/life-project-cockpit.ts` | TS | Spécifique Jambe 1 (Démo · Gelée) | Gelé SHA-256 | 2 | — |
| `web/src/app/mon-projet-de-vie/projets/project-abandon-panel.ts` | TS | Spécifique Jambe 1 (Démo · Gelée) | Gelé SHA-256 | 1 | — |
| `web/src/app/mon-projet-de-vie/projets/project-banner.ts` | TS | Spécifique Jambe 1 (Démo · Gelée) | Gelé SHA-256 | 1 | — |
| `web/src/app/mon-projet-de-vie/projets/project-budget-tiles.ts` | TS | Spécifique Jambe 1 (Démo · Gelée) | Gelé SHA-256 | 1 | Les tuiles de l'enveloppe d'un projet (fiche projet) : lecture pure des chiffres renvoyés par l'API. |
| `web/src/app/mon-projet-de-vie/projets/project-charge-list.ts` | TS | Spécifique Jambe 1 (Démo · Gelée) | Gelé SHA-256 | 2 | — |
| `web/src/app/mon-projet-de-vie/projets/project-editors.relais.ts` | TS | Spécifique Jambe 1 (Démo · Gelée) | Gelé SHA-256 | 11 | — |
| `web/src/app/mon-projet-de-vie/projets/project-editors.ts` | TS | Spécifique Jambe 1 (Démo · Gelée) | Gelé SHA-256 | 3 | — |
| `web/src/app/mon-projet-de-vie/projets/project-envelope-form.ts` | TS | Spécifique Jambe 1 (Démo · Gelée) | Gelé SHA-256 | 1 | — |
| `web/src/app/mon-projet-de-vie/projets/project-envelope.ts` | TS | Spécifique Jambe 1 (Démo · Gelée) | Gelé SHA-256 | 8 | Enveloppe d'un projet sur sa fiche : saisie du montant (total, ou moyens à ajouter), provenance, enregistrement et geste proposé par un contrôle. La fiche gard… |
| `web/src/app/mon-projet-de-vie/projets/project-focus.ts` | TS | Spécifique Jambe 1 (Démo · Gelée) | Gelé SHA-256 | 3 | Fiche projet : la phrase de tête (focus) et le libellé de la prochaine action, tirés de la lecture du projet. Fonctions pures : la page leur passe ce qu'elle a… |
| `web/src/app/mon-projet-de-vie/projets/project-funding-flows.ts` | TS | Spécifique Jambe 1 (Démo · Gelée) | Gelé SHA-256 | 1 | — |
| `web/src/app/mon-projet-de-vie/projets/project-labels.ts` | TS | Spécifique Jambe 1 (Démo · Gelée) | Gelé SHA-256 | 3 | Libellés et tons de la fiche projet : fonctions pures, sans état de page. |
| `web/src/app/mon-projet-de-vie/projets/project-overruns-panel.ts` | TS | Spécifique Jambe 1 (Démo · Gelée) | Gelé SHA-256 | 1 | — |
| `web/src/app/mon-projet-de-vie/projets/project-overview-summary.ts` | TS | Spécifique Jambe 1 (Démo · Gelée) | Gelé SHA-256 | 1 | — |
| `web/src/app/mon-projet-de-vie/projets/project-page-host.ts` | TS | Spécifique Jambe 1 (Démo · Gelée) | Gelé SHA-256 | 2 | Contrat entre la fiche projet et les morceaux de son gabarit sortis dans leurs propres composants : la page se fournit elle-même sous PROJECT_PAGE, et ces comp… |
| `web/src/app/mon-projet-de-vie/projets/project-parts.ts` | TS | Spécifique Jambe 1 (Démo · Gelée) | Gelé SHA-256 | 4 | — |
| `web/src/app/mon-projet-de-vie/projets/project-reveal.ts` | TS | Spécifique Jambe 1 (Démo · Gelée) | Gelé SHA-256 | 3 | Amène à l'écran un élément de la fiche projet après le rendu : champ à compléter, volet replié, partie d'une fenêtre. |
| `web/src/app/mon-projet-de-vie/projets/project-selection.ts` | TS | Spécifique Jambe 1 (Démo · Gelée) | Gelé SHA-256 | 4 | Ce que la fiche projet montre de ses tâches : recherche et priorité de suivi (dans l'adresse), tâches visibles par statut, avancement, et ce qui attend une déc… |
| `web/src/app/mon-projet-de-vie/projets/project-task-board.ts` | TS | Spécifique Jambe 1 (Démo · Gelée) | Gelé SHA-256 | 1 | — |
| `web/src/app/mon-projet-de-vie/projets/project-task-commands.ts` | TS | Spécifique Jambe 1 (Démo · Gelée) | Gelé SHA-256 | 10 | Gestes de la fiche projet sur ses tâches et leurs dépenses : statut (boutons ou glisser-déposer), rattachement, règlement d'une échéance. Les règles restent au… |
| `web/src/app/mon-projet-de-vie/projets/project-task-funding.ts` | TS | Spécifique Jambe 1 (Démo · Gelée) | Gelé SHA-256 | 4 | Fiche projet : gestes de financement d'une tâche (part, part libérée, demande de montant, décision, retour au budget de vie). Chaque geste passe par l'écriture… |
| `web/src/app/mon-projet-de-vie/projets/project-task-panel.ts` | TS | Spécifique Jambe 1 (Démo · Gelée) | Gelé SHA-256 | 1 | — |
| `web/src/app/mon-projet-de-vie/projets/project-task-parts.ts` | TS | Spécifique Jambe 1 (Démo · Gelée) | Gelé SHA-256 | 3 | Morceaux d'une tâche communs à sa carte et à sa fenêtre : montants, temps, boutons de statut. |
| `web/src/app/mon-projet-de-vie/projets/project-task-window.ts` | TS | Spécifique Jambe 1 (Démo · Gelée) | Gelé SHA-256 | 8 | État de la fenêtre d'une tâche sur la fiche projet : quelle tâche est ouverte, et ce que la fenêtre montre ouvert (demande de part, retour, règlement en cours)… |
| `web/src/app/mon-projet-de-vie/projets/project-view.helpers.ts` | TS | Spécifique Jambe 1 (Démo · Gelée) | Gelé SHA-256 | 7 | — |
| `web/src/app/mon-projet-de-vie/projets/project-windows.ts` | TS | Spécifique Jambe 1 (Démo · Gelée) | Gelé SHA-256 | 8 | Fenêtres de la fiche projet : saisie d'une dépense ou d'un gain, détail d'une ligne, modification du projet ou d'une tâche, décisions, part d'une tâche. Tout t… |
| `web/src/app/mon-projet-de-vie/projets/project-write-flow.ts` | TS | Spécifique Jambe 1 (Démo · Gelée) | Gelé SHA-256 | 10 | Écritures de la fiche projet : relecture après chaque écriture, et les deux refus que la fiche sait reprendre (part de tâche insuffisante, dépassement de l'env… |
| `web/src/app/mon-projet-de-vie/projets/project.controller.ts` | TS | Spécifique Jambe 1 (Démo · Gelée) | Gelé SHA-256 | 20 | — |
| `web/src/app/mon-projet-de-vie/projets/project.page.ts` | TS | Spécifique Jambe 1 (Démo · Gelée) | Gelé SHA-256 | 1 | — |
| `web/src/app/mon-projet-de-vie/projets/projects.controller.ts` | TS | Spécifique Jambe 1 (Démo · Gelée) | Gelé SHA-256 | 17 | — |
| `web/src/app/mon-projet-de-vie/projets/projects.page.ts` | TS | Spécifique Jambe 1 (Démo · Gelée) | Gelé SHA-256 | 1 | — |
| `web/src/app/mon-projet-de-vie/projets/reglements.page.ts` | TS | Spécifique Jambe 1 (Démo · Gelée) | Gelé SHA-256 | 1 | — |
| `web/src/app/mon-projet-de-vie/projets/reglements.relais.ts` | TS | Spécifique Jambe 1 (Démo · Gelée) | Gelé SHA-256 | 3 | — |
| `web/src/app/mon-projet-de-vie/projets/tasks-focus.ts` | TS | Spécifique Jambe 1 (Démo · Gelée) | Gelé SHA-256 | 5 | Tâches de la vie : ce qui demande de l'attention (retard, blocage, budget à traiter), et la phrase du haut de page qui en découle. Fonctions pures : le contrôl… |
| `web/src/app/mon-projet-de-vie/projets/tasks.controller.ts` | TS | Spécifique Jambe 1 (Démo · Gelée) | Gelé SHA-256 | 15 | — |
| `web/src/app/mon-projet-de-vie/projets/tasks.page.ts` | TS | Spécifique Jambe 1 (Démo · Gelée) | Gelé SHA-256 | 1 | — |
| `web/src/app/mon-projet-de-vie/tampon/index.ts` | TS | Spécifique Jambe 1 (Démo · Gelée) | Gelé SHA-256 | 22 | Point d’entrée unique de la Zone Tampon de Mon projet de vie (CHUB + modèles + contexte). |
| `web/src/app/mon-projet-de-vie/tampon/modeles/bilans.models.ts` | TS | Spécifique Jambe 1 (Démo · Gelée) | Gelé SHA-256 | 11 | Bilans des cycles budgétaires (API 'GET /api/bpm/bilans', 'GET /api/bpm/bilans/:periodKey'). Montants en centimes. |
| `web/src/app/mon-projet-de-vie/tampon/modeles/caps.models.ts` | TS | Spécifique Jambe 1 (Démo · Gelée) | Gelé SHA-256 | 9 | Plafonds de dépenses (GET /api/mon-projet-de-vie/spending-caps) : un plafond facultatif par poste de dépenses (centre de coût), posé sur le budget de vie, jama… |
| `web/src/app/mon-projet-de-vie/tampon/modeles/closing.models.ts` | TS | Spécifique Jambe 1 (Démo · Gelée) | Gelé SHA-256 | 23 | Parcours de clôture d'un cycle (API 'GET /api/bpm/closing', 'GET /api/bpm/closing/brief', 'POST /api/bpm/closing/decisions', 'POST /api/bpm/closing/finalize').… |
| `web/src/app/mon-projet-de-vie/tampon/modeles/flow.models.ts` | TS | Spécifique Jambe 1 (Démo · Gelée) | Gelé SHA-256 | 10 | — |
| `web/src/app/mon-projet-de-vie/tampon/modeles/life.models.ts` | TS | Spécifique Jambe 1 (Démo · Gelée) | Gelé SHA-256 | 20 | Gestion du projet de vie (GET /api/bpm/life-management) : lecture de pilotage du projet unique du user. Montants en centimes ('…Cents') ; null = inconnu ou non… |
| `web/src/app/mon-projet-de-vie/tampon/modeles/meteo.models.ts` | TS | Spécifique Jambe 1 (Démo · Gelée) | Gelé SHA-256 | 12 | Météo BPM (API 'GET /api/bpm/meteo') : l'état des deux sections, les prévisions et les tendances. Montants en centimes. |
| `web/src/app/mon-projet-de-vie/tampon/modeles/models.ts` | TS | Spécifique Jambe 1 (Démo · Gelée) | Gelé SHA-256 | 25 | — |
| `web/src/app/mon-projet-de-vie/tampon/modeles/projects.models.ts` | TS | Spécifique Jambe 1 (Démo · Gelée) | Gelé SHA-256 | 29 | — |
| `web/src/app/mon-projet-de-vie/tampon/modeles/vision.models.ts` | TS | Spécifique Jambe 1 (Démo · Gelée) | Gelé SHA-256 | 19 | Contrats de projection, directives, historique et démarrage de Mon projet de vie ('/api/mon-projet-de-vie/*'). Montants '…Cents' en centimes entiers ; 'null' e… |
| `web/src/app/mon-projet-de-vie/tampon/mpv-acces.ts` | TS | Spécifique Jambe 1 (Démo · Gelée) | Gelé SHA-256 | 75 | — |
| `web/src/app/mon-projet-de-vie/tampon/mpv-import-acces.ts` | TS | Spécifique Jambe 1 (Démo · Gelée) | Gelé SHA-256 | 5 | — |
| `web/src/app/mon-projet-de-vie/ui/amount.ts` | TS | Spécifique Jambe 1 (Démo · Gelée) | Gelé SHA-256 | 4 | — |
| `web/src/app/mon-projet-de-vie/ui/bank-import-dialog.ts` | TS | Spécifique Jambe 1 (Démo · Gelée) | Gelé SHA-256 | 2 | — |
| `web/src/app/mon-projet-de-vie/ui/bank-import.relais.ts` | TS | Spécifique Jambe 1 (Démo · Gelée) | Gelé SHA-256 | 9 | — |
| `web/src/app/mon-projet-de-vie/ui/bpm-page-path.ts` | TS | Spécifique Jambe 1 (Démo · Gelée) | Gelé SHA-256 | 3 | — |
| `web/src/app/mon-projet-de-vie/ui/bpm-router-link.ts` | TS | Spécifique Jambe 1 (Démo · Gelée) | Gelé SHA-256 | 1 | — |
| `web/src/app/mon-projet-de-vie/ui/cap-dialog.relais.ts` | TS | Spécifique Jambe 1 (Démo · Gelée) | Gelé SHA-256 | 2 | — |
| `web/src/app/mon-projet-de-vie/ui/cap-dialog.ts` | TS | Spécifique Jambe 1 (Démo · Gelée) | Gelé SHA-256 | 3 | — |
| `web/src/app/mon-projet-de-vie/ui/caps.ts` | TS | Spécifique Jambe 1 (Démo · Gelée) | Gelé SHA-256 | 10 | — |
| `web/src/app/mon-projet-de-vie/ui/charts.ts` | TS | Spécifique Jambe 1 (Démo · Gelée) | Gelé SHA-256 | 2 | — |
| `web/src/app/mon-projet-de-vie/ui/compass-model.ts` | TS | Spécifique Jambe 1 (Démo · Gelée) | Gelé SHA-256 | 5 | — |
| `web/src/app/mon-projet-de-vie/ui/compass.ts` | TS | Spécifique Jambe 1 (Démo · Gelée) | Gelé SHA-256 | 1 | — |
| `web/src/app/mon-projet-de-vie/ui/entry-flow.relais.ts` | TS | Spécifique Jambe 1 (Démo · Gelée) | Gelé SHA-256 | 2 | — |
| `web/src/app/mon-projet-de-vie/ui/entry-flow.ts` | TS | Spécifique Jambe 1 (Démo · Gelée) | Gelé SHA-256 | 1 | — |
| `web/src/app/mon-projet-de-vie/ui/figure-entree.ts` | TS | Spécifique Jambe 1 (Démo · Gelée) | Gelé SHA-256 | 1 | — |
| `web/src/app/mon-projet-de-vie/ui/figure-signes.ts` | TS | Spécifique Jambe 1 (Démo · Gelée) | Gelé SHA-256 | 1 | Signe de chaque terme d'une formule faite d'additions et de soustractions ; 'null' pour toute autre formule. |
| `web/src/app/mon-projet-de-vie/ui/figure-trace.relais.ts` | TS | Spécifique Jambe 1 (Démo · Gelée) | Gelé SHA-256 | 1 | — |
| `web/src/app/mon-projet-de-vie/ui/figure-trace.ts` | TS | Spécifique Jambe 1 (Démo · Gelée) | Gelé SHA-256 | 1 | — |
| `web/src/app/mon-projet-de-vie/ui/form-actions.ts` | TS | Spécifique Jambe 1 (Démo · Gelée) | Gelé SHA-256 | 1 | — |
| `web/src/app/mon-projet-de-vie/ui/form-draft.ts` | TS | Spécifique Jambe 1 (Démo · Gelée) | Gelé SHA-256 | 3 | — |
| `web/src/app/mon-projet-de-vie/ui/fragment-navigation.ts` | TS | Spécifique Jambe 1 (Démo · Gelée) | Gelé SHA-256 | 1 | — |
| `web/src/app/mon-projet-de-vie/ui/heading.ts` | TS | Spécifique Jambe 1 (Démo · Gelée) | Gelé SHA-256 | 1 | Compatibilité BPM : l'en-tête est commun à tout le site. |
| `web/src/app/mon-projet-de-vie/ui/line-detail-history.ts` | TS | Spécifique Jambe 1 (Démo · Gelée) | Gelé SHA-256 | 1 | — |
| `web/src/app/mon-projet-de-vie/ui/line-detail.relais.ts` | TS | Spécifique Jambe 1 (Démo · Gelée) | Gelé SHA-256 | 13 | — |
| `web/src/app/mon-projet-de-vie/ui/line-detail.ts` | TS | Spécifique Jambe 1 (Démo · Gelée) | Gelé SHA-256 | 10 | — |
| `web/src/app/mon-projet-de-vie/ui/line-priority.ts` | TS | Spécifique Jambe 1 (Démo · Gelée) | Gelé SHA-256 | 1 | — |
| `web/src/app/mon-projet-de-vie/ui/modal.ts` | TS | Spécifique Jambe 1 (Démo · Gelée) | Gelé SHA-256 | 1 | — |
| `web/src/app/mon-projet-de-vie/ui/operation-editor.relais.ts` | TS | Spécifique Jambe 1 (Démo · Gelée) | Gelé SHA-256 | 12 | — |
| `web/src/app/mon-projet-de-vie/ui/operation-editor.ts` | TS | Spécifique Jambe 1 (Démo · Gelée) | Gelé SHA-256 | 2 | — |
| `web/src/app/mon-projet-de-vie/ui/overflow.ts` | TS | Spécifique Jambe 1 (Démo · Gelée) | Gelé SHA-256 | 1 | — |
| `web/src/app/mon-projet-de-vie/ui/page-banner.ts` | TS | Spécifique Jambe 1 (Démo · Gelée) | Gelé SHA-256 | 1 | Compatibilité BPM : le bandeau de page est commun à tout le site. |
| `web/src/app/mon-projet-de-vie/ui/page-focus.ts` | TS | Spécifique Jambe 1 (Démo · Gelée) | Gelé SHA-256 | 0 | — |
| `web/src/app/mon-projet-de-vie/ui/page-frame.ts` | TS | Spécifique Jambe 1 (Démo · Gelée) | Gelé SHA-256 | 1 | — |
| `web/src/app/mon-projet-de-vie/ui/posting-impact.ts` | TS | Spécifique Jambe 1 (Démo · Gelée) | Gelé SHA-256 | 2 | — |
| `web/src/app/mon-projet-de-vie/ui/profile-picker.relais.ts` | TS | Spécifique Jambe 1 (Démo · Gelée) | Gelé SHA-256 | 2 | — |
| `web/src/app/mon-projet-de-vie/ui/profile-picker.ts` | TS | Spécifique Jambe 1 (Démo · Gelée) | Gelé SHA-256 | 1 | — |
| `web/src/app/mon-projet-de-vie/ui/project-flows.relais.ts` | TS | Spécifique Jambe 1 (Démo · Gelée) | Gelé SHA-256 | 2 | — |
| `web/src/app/mon-projet-de-vie/ui/project-flows.ts` | TS | Spécifique Jambe 1 (Démo · Gelée) | Gelé SHA-256 | 1 | — |
| `web/src/app/mon-projet-de-vie/ui/project-funding.labels.ts` | TS | Spécifique Jambe 1 (Démo · Gelée) | Gelé SHA-256 | 4 | — |
| `web/src/app/mon-projet-de-vie/ui/project-funding.ts` | TS | Spécifique Jambe 1 (Démo · Gelée) | Gelé SHA-256 | 5 | — |
| `web/src/app/mon-projet-de-vie/ui/quick-settle.relais.ts` | TS | Spécifique Jambe 1 (Démo · Gelée) | Gelé SHA-256 | 3 | — |
| `web/src/app/mon-projet-de-vie/ui/quick-settle.ts` | TS | Spécifique Jambe 1 (Démo · Gelée) | Gelé SHA-256 | 3 | — |
| `web/src/app/mon-projet-de-vie/ui/settlement.helpers.ts` | TS | Spécifique Jambe 1 (Démo · Gelée) | Gelé SHA-256 | 1 | — |
| `web/src/app/mon-projet-de-vie/ui/settlement.ts` | TS | Spécifique Jambe 1 (Démo · Gelée) | Gelé SHA-256 | 2 | — |
| `web/src/app/mon-projet-de-vie/ui/state.ts` | TS | Spécifique Jambe 1 (Démo · Gelée) | Gelé SHA-256 | 4 | — |
| `web/src/app/mon-projet-de-vie/vie/bilans.controller.ts` | TS | Spécifique Jambe 1 (Démo · Gelée) | Gelé SHA-256 | 3 | — |
| `web/src/app/mon-projet-de-vie/vie/bilans.page.ts` | TS | Spécifique Jambe 1 (Démo · Gelée) | Gelé SHA-256 | 1 | — |
| `web/src/app/mon-projet-de-vie/vie/closing-boxes.ts` | TS | Spécifique Jambe 1 (Démo · Gelée) | Gelé SHA-256 | 20 | — |
| `web/src/app/mon-projet-de-vie/vie/closing-dialogs.relais.ts` | TS | Spécifique Jambe 1 (Démo · Gelée) | Gelé SHA-256 | 2 | — |
| `web/src/app/mon-projet-de-vie/vie/closing-dialogs.ts` | TS | Spécifique Jambe 1 (Démo · Gelée) | Gelé SHA-256 | 2 | — |
| `web/src/app/mon-projet-de-vie/vie/closing-journal.ts` | TS | Spécifique Jambe 1 (Démo · Gelée) | Gelé SHA-256 | 2 | — |
| `web/src/app/mon-projet-de-vie/vie/closing-kit.ts` | TS | Spécifique Jambe 1 (Démo · Gelée) | Gelé SHA-256 | 7 | — |
| `web/src/app/mon-projet-de-vie/vie/closing-resolution.ts` | TS | Spécifique Jambe 1 (Démo · Gelée) | Gelé SHA-256 | 4 | — |
| `web/src/app/mon-projet-de-vie/vie/closing.controller.ts` | TS | Spécifique Jambe 1 (Démo · Gelée) | Gelé SHA-256 | 28 | — |
| `web/src/app/mon-projet-de-vie/vie/closing.page.ts` | TS | Spécifique Jambe 1 (Démo · Gelée) | Gelé SHA-256 | 1 | — |
| `web/src/app/mon-projet-de-vie/vie/life-cycle-summary.ts` | TS | Spécifique Jambe 1 (Démo · Gelée) | Gelé SHA-256 | 1 | — |
| `web/src/app/mon-projet-de-vie/vie/life-funding.ts` | TS | Spécifique Jambe 1 (Démo · Gelée) | Gelé SHA-256 | 4 | — |
| `web/src/app/mon-projet-de-vie/vues/act-budget-type-read.ts` | TS | Spécifique Jambe 1 (Démo · Gelée) | Gelé SHA-256 | 1 | — |
| `web/src/app/mon-projet-de-vie/vues/act-budget-type.relais.ts` | TS | Spécifique Jambe 1 (Démo · Gelée) | Gelé SHA-256 | 24 | — |
| `web/src/app/mon-projet-de-vie/vues/act-budget-type.ts` | TS | Spécifique Jambe 1 (Démo · Gelée) | Gelé SHA-256 | 9 | — |
| `web/src/app/mon-projet-de-vie/vues/caps.controller.ts` | TS | Spécifique Jambe 1 (Démo · Gelée) | Gelé SHA-256 | 10 | — |
| `web/src/app/mon-projet-de-vie/vues/caps.ts` | TS | Spécifique Jambe 1 (Démo · Gelée) | Gelé SHA-256 | 1 | — |
| `web/src/app/mon-projet-de-vie/vues/center.controller.ts` | TS | Spécifique Jambe 1 (Démo · Gelée) | Gelé SHA-256 | 9 | — |
| `web/src/app/mon-projet-de-vie/vues/center.ts` | TS | Spécifique Jambe 1 (Démo · Gelée) | Gelé SHA-256 | 2 | — |
| `web/src/app/mon-projet-de-vie/vues/expense-filters.ts` | TS | Spécifique Jambe 1 (Démo · Gelée) | Gelé SHA-256 | 1 | — |
| `web/src/app/mon-projet-de-vie/vues/expense-reading.ts` | TS | Spécifique Jambe 1 (Démo · Gelée) | Gelé SHA-256 | 3 | Mouvements : lecture du registre reçu du serveur. Bilan affiché de chaque groupe, et raisons pour lesquelles une ligne demandée par un lien n'est pas dans la l… |
| `web/src/app/mon-projet-de-vie/vues/expense-synthesis.ts` | TS | Spécifique Jambe 1 (Démo · Gelée) | Gelé SHA-256 | 1 | — |
| `web/src/app/mon-projet-de-vie/vues/expenses.controller.ts` | TS | Spécifique Jambe 1 (Démo · Gelée) | Gelé SHA-256 | 28 | — |
| `web/src/app/mon-projet-de-vie/vues/expenses.ts` | TS | Spécifique Jambe 1 (Démo · Gelée) | Gelé SHA-256 | 1 | — |
| `web/src/app/mon-projet-de-vie/vues/objectif.page.ts` | TS | Spécifique Jambe 1 (Démo · Gelée) | Gelé SHA-256 | 1 | — |
| `web/src/app/mon-projet-de-vie/vues/objectif.relais.ts` | TS | Spécifique Jambe 1 (Démo · Gelée) | Gelé SHA-256 | 8 | — |
| `web/src/app/mon-projet-de-vie/vues/patrimoine-assets-panel.ts` | TS | Spécifique Jambe 1 (Démo · Gelée) | Gelé SHA-256 | 8 | — |
| `web/src/app/mon-projet-de-vie/vues/patrimoine-overview.page.ts` | TS | Spécifique Jambe 1 (Démo · Gelée) | Gelé SHA-256 | 1 | — |
| `web/src/app/mon-projet-de-vie/vues/patrimoine-overview.relais.ts` | TS | Spécifique Jambe 1 (Démo · Gelée) | Gelé SHA-256 | 5 | — |
| `web/src/app/mon-projet-de-vie/vues/period-presentation.ts` | TS | Spécifique Jambe 1 (Démo · Gelée) | Gelé SHA-256 | 1 | — |
| `web/src/app/mon-projet-de-vie/vues/start.ts` | TS | Spécifique Jambe 1 (Démo · Gelée) | Gelé SHA-256 | 1 | — |
| `web/src/app/mon-projet-de-vie/vues/vision-goal-editor.relais.ts` | TS | Spécifique Jambe 1 (Démo · Gelée) | Gelé SHA-256 | 6 | — |
| `web/src/app/mon-projet-de-vie/vues/vision-goal-editor.ts` | TS | Spécifique Jambe 1 (Démo · Gelée) | Gelé SHA-256 | 3 | — |

---

## 2. Références vers la Documentation Officielle & de Travail (lien par Clé Pivot)

| Document lié | Statut | Plage de Clés Pivots (`.md` ↔ `.xlsx`) | Lignes reliées | Citations exactes (doc) | Fichier PDF |
| :--- | :--- | :--- | ---: | ---: | :--- |
| **RJSF-DA-01** — Dossier d’Architecture — Plateforme Forecast (Jambe 1) | Officiel · Architecture (Gelé) | `PF-J1A-0001` .. `PF-J1A-2309` | 2309 | 390 | `docs/Documentation_Officielle/02_Architecture/2_Plateforme_Forecast/RJSF-DA-01_Plateforme-Forecast_Dossier-architecture.pdf` |
| **RJSF-DA-00** — Vision & Architecture d’Ensemble (Bi-Jambe V2.0) | Officiel · Architecture (Chapeau) | `PF-J1A-0001` .. `PF-J1A-2309` | 2309 | 390 | `docs/Documentation_Officielle/02_Architecture/RJSF-DA-00_Plateforme-Forecast-Globale_Vision-et-Architecture-Ensemble.pdf` |
| **RJSF-MD-01** — Guide Pratique Développement & Paramétrage | Officiel · Architecture (Gelé) | `PF-J1A-0001` .. `PF-J1A-2309` | 2309 | 390 | `docs/Documentation_Officielle/02_Architecture/1_Socle_et_Moteurs/RJSF-MD-01_Developpement-et-parametrage_Guide-pratique.pdf` |
| **RJSF-BPM-01** — Mon projet de vie (BPM) — Manuel Complet Utilisateur, IA-First & Protocole 2IAM | Travail (98_Travail · BPM) | `PF-J1A-0001` .. `PF-J1A-2265` | 1407 | 193 | `docs/Documentation_Officielle/98_Travail/BPM_Mon_Projet_de_Vie/RJSF-BPM-01_Mon-Projet-de-Vie_Manuel-Complet-et-Protocole-2IAM_v1.0.pdf` |
| **RJSF-J2-2M-03** — Protocole Deux Versants, Cartographie 3D & Preuve 100 % ISO | Intermédiaire v0.3 (04_Exploitation) | `PF-J1A-0001` .. `PF-J1A-2264` | 1403 | 189 | `docs/Documentation_Officielle/04_Forecast_Exploitation_v0.1/1_Technologie_2IAM/2_Specifications_2IAM/RJSF-J2-2M-03_2IAM_Protocole-Deux-Versants-et-Preuve-ISO_v0.3.pdf` |
| **RJSF-J2-2M-04** — Raccordement Forecast, 13 Demandes CHUB.2IAM.* & Recette | Intermédiaire v0.3 (04_Exploitation) | `PF-J1A-0001` .. `PF-J1A-2264` | 1402 | 188 | `docs/Documentation_Officielle/04_Forecast_Exploitation_v0.1/1_Technologie_2IAM/2_Specifications_2IAM/RJSF-J2-2M-04_2IAM_Integration-Forecast-CHUB-et-Forge_v0.3.pdf` |
| **2IAM-FC-01** — 2IAM Forecast — Implémentation Plateforme & Forge | Travail (98_Travail) | `PF-J1A-0001` .. `PF-J1A-2264` | 1398 | 184 | `docs/Documentation_Officielle/98_Travail/2IAM/2IAM-FC-01_2IAM-Forecast_Implementation-Plateforme-et-Forge_v0.2.pdf` |
| **RJSF-ME-03** — Gestion des Performances & Dimensionnement | Officiel · Opérationnel | `PF-J1A-0101` .. `PF-J1A-2264` | 173 | 173 | `docs/Documentation_Officielle/03_Operationnel/1_Manuels_Exploitation/RJSF-ME-03_Gestion-performances-et-Dimensionnement.pdf` |
| **RJSF-MR-01** — Manuel de Référence — Moteur du site M_ | Officiel · Architecture (Gelé) | `PF-J1A-0031` .. `PF-J1A-2265` | 108 | 108 | `docs/Documentation_Officielle/02_Architecture/1_Socle_et_Moteurs/RJSF-MR-01_Moteur-du-site_Manuel-de-reference.pdf` |
| **RJSF-DE-01** — Dossier d’Architecture Exploitation & Bi-Moteur | Officiel · Architecture | `PF-J1A-0031` .. `PF-J1A-2264` | 24 | 24 | `docs/Documentation_Officielle/02_Architecture/3_Plateforme_Forecast_Exploitation/RJSF-DE-01_Plateforme-Forecast_Dossier-architecture.pdf` |
| **RJSF-J2-2M-01** — Architecture du Moteur 2IAM (2M_ · v2.0.0) | Intermédiaire v0.3 (04_Exploitation) | `PF-J1A-0041` .. `PF-J1A-2264` | 21 | 21 | `docs/Documentation_Officielle/04_Forecast_Exploitation_v0.1/1_Technologie_2IAM/1_Architecture_Moteur_2M/RJSF-J2-2M-01_Moteur-2IAM_Architecture-et-Pistons_v0.3.pdf` |
| **RJSF-DE-02** — Jambe 2 Autonome — Architecture & Raccrochage Bi-CHUB | Officiel · Architecture | `PF-J1A-0092` .. `PF-J1A-2264` | 19 | 19 | `docs/Documentation_Officielle/02_Architecture/3_Plateforme_Forecast_Exploitation/RJSF-DE-02_Jambe-2-Autonome_Architecture-et-Raccrochage.pdf` |
| **RJSF-DA-02** — Dossier d’Architecture — Forecast d’Exploitation (Jambe 2) | Officiel · Architecture | `PF-J1A-0031` .. `PF-J1A-2264` | 15 | 15 | `docs/Documentation_Officielle/02_Architecture/3_Plateforme_Forecast_Exploitation/RJSF-DA-02_Plateforme-Forecast-Exploitation_Dossier-architecture.pdf` |
| **RJSF-J2-2M-02** — Modèle 2M_ (19 types, 28 contrats) & Shadow Workspace | Intermédiaire v0.3 (04_Exploitation) | `PF-J1A-0298` .. `PF-J1A-2264` | 15 | 15 | `docs/Documentation_Officielle/04_Forecast_Exploitation_v0.1/1_Technologie_2IAM/2_Specifications_2IAM/RJSF-J2-2M-02_2IAM_Modele-Donnees-Contrats-et-Exceptions_v0.3.pdf` |
| **RJSF-DE-03** — Échanges Pilotage & Middlewares N2 Familles | Officiel · Architecture | `PF-J1A-0031` .. `PF-J1A-2264` | 14 | 14 | `docs/Documentation_Officielle/02_Architecture/3_Plateforme_Forecast_Exploitation/RJSF-DE-03_Echanges-Pilotage-et-Middlewares-N2-Familles_Specification.pdf` |
| **RJSF-PE-02** — Monitoring, Métriques & Projets Observabilité | Officiel · Opérationnel | `PF-J1A-0061` .. `PF-J1A-2264` | 13 | 13 | `docs/Documentation_Officielle/03_Operationnel/1_Manuels_Exploitation/RJSF-PE-02_Monitoring-Metriques-et-Projets-Observabilite.pdf` |
| **RJSF-DEV-02** — Forge Forecast — Spécification Interface V1 & Console CHUB | Travail (98_Travail) | `PF-J1A-0046` .. `PF-J1A-2264` | 11 | 11 | `docs/Documentation_Officielle/98_Travail/Forge_Forecast/RJSF-DEV-02_Forge-Forecast_Specification-Interface-V1-et-Parcours-2IAM_v0.1.pdf` |
| **00_FEUILLE-DE-ROUTE** — Feuille de Route du Programme d’Exploitation | Officiel · Opérationnel | `PF-J1A-0298` .. `PF-J1A-2264` | 11 | 11 | `docs/Documentation_Officielle/03_Operationnel/00_FEUILLE-DE-ROUTE-PROGRAMME-EXPLOITATION.pdf` |
| **00_CATALOGUE-OUTILS** — Catalogue Général des Outils d’Exploitation Forecast | Officiel · Opérationnel | `PF-J1A-0053` .. `PF-J1A-2264` | 10 | 10 | `docs/Documentation_Officielle/03_Operationnel/2_Outils_Exploitation/00_CATALOGUE-GENERAL-OUTILS-FORECAST.pdf` |
| **RJSF-PE-01** — Installation Automatisée et Projets | Officiel · Opérationnel | `PF-J1A-0061` .. `PF-J1A-2264` | 10 | 10 | `docs/Documentation_Officielle/03_Operationnel/1_Manuels_Exploitation/RJSF-PE-01_Installation-automatisee-et-Projets.pdf` |
| **RJSF-ME-02** — Manuel d’Exploitation et MCO | Officiel · Opérationnel | `PF-J1A-0264` .. `PF-J1A-2264` | 10 | 10 | `docs/Documentation_Officielle/03_Operationnel/1_Manuels_Exploitation/RJSF-ME-02_Manuel-exploitation-et-MCO.pdf` |
| **RJSF-ME-01** — Méthodes d’Installation Forecast | Officiel · Opérationnel | `PF-J1A-0061` .. `PF-J1A-2264` | 9 | 9 | `docs/Documentation_Officielle/03_Operationnel/1_Manuels_Exploitation/RJSF-ME-01_Methodes-installation-Forecast.pdf` |
| **OUT-MCO-01** — Spécification Outil MCO Nuits, Sauvegardes 3-2-1 & Rituels | Officiel · Opérationnel | `PF-J1A-0061` .. `PF-J1A-2264` | 9 | 9 | `docs/Documentation_Officielle/03_Operationnel/2_Outils_Exploitation/2_MCO/OUT-MCO-01_Specification-MCO-Nuits-Sauvegardes-321-et-Rituels_v2.0.pdf` |
| **2IAM-01** — 2IAM — Spécification Générale Autonome | Travail (98_Travail) | `PF-J1A-0239` .. `PF-J1A-2264` | 9 | 9 | `docs/Documentation_Officielle/98_Travail/2IAM/2IAM-01_Interface-IA-Machine_Specification-Generale_v0.2.pdf` |
| **OUT-MNT-03** — Spécification Outil Administration Base & Moteurs | Officiel · Opérationnel | `PF-J1A-0053` .. `PF-J1A-2264` | 8 | 8 | `docs/Documentation_Officielle/03_Operationnel/2_Outils_Exploitation/1_Maintenance/OUT-MNT-03_Specification-Administration-Base-et-Moteurs_v2.0.pdf` |
| **RJSF-DEV-01** — Forge Forecast N3 — Spécification Back, Bassin N2 & 2IAM | Travail (98_Travail) | `PF-J1A-0239` .. `PF-J1A-2264` | 8 | 8 | `docs/Documentation_Officielle/98_Travail/Forge_Forecast/RJSF-DEV-01_Forge-Forecast-N3_Specification-Back-Bassin-N2-et-2IAM_v0.1.pdf` |
| **OUT-SUP-02** — Spécification Outil Disponibilité, Sondes & SLO | Officiel · Opérationnel | `PF-J1A-0264` .. `PF-J1A-2264` | 8 | 8 | `docs/Documentation_Officielle/03_Operationnel/2_Outils_Exploitation/3_Supervision/OUT-SUP-02_Specification-Disponibilite-Sondes-et-SLO_v2.0.pdf` |
| **RJSF-ST-03** — GIAM dans le Code, Pré-structuration 2IAM & Table de Mapping PF-* ↔ 2IAM | Stratégie V2→V3 (Racine) | `PF-J1A-0298` .. `PF-J1A-2264` | 8 | 8 | `docs/Documentation_Officielle/RJSF-ST-03_GIAM-2IAM-et-Mapping-Cle-Pivot.pdf` |
| **2IAM-FC-02** — Registre & Documentation des 94 IDs 2IAM du Code Forge | Travail (98_Travail) | `PF-J1A-0031` .. `PF-J1A-2264` | 7 | 7 | `docs/Documentation_Officielle/98_Travail/2IAM/2IAM-FC-02_Registre-et-Documentation-IDs-Code-Forge_v0.2.pdf` |
| **RJSF-ST-02** — Bascule Incrémentale Maîtrisée — Paliers 2.1 à 2.7 vers la V3 | Stratégie V2→V3 (Racine) | `PF-J1A-0239` .. `PF-J1A-2264` | 7 | 7 | `docs/Documentation_Officielle/RJSF-ST-02_Bascule-Incrementale-V2-Paliers-vers-V3.pdf` |
| **OUT-MNT-02** — Spécification Outil Catalogue & Distribution N3 | Officiel · Opérationnel | `PF-J1A-0298` .. `PF-J1A-2264` | 7 | 7 | `docs/Documentation_Officielle/03_Operationnel/2_Outils_Exploitation/1_Maintenance/OUT-MNT-02_Specification-Catalogue-et-Distribution-N3_v2.0.pdf` |
| **OUT-MCO-02** — Spécification Outil Incidents, 12 Runbooks & GameDay | Officiel · Opérationnel | `PF-J1A-0264` .. `PF-J1A-2264` | 6 | 6 | `docs/Documentation_Officielle/03_Operationnel/2_Outils_Exploitation/2_MCO/OUT-MCO-02_Specification-Incidents-12-Runbooks-et-GameDay_v2.0.pdf` |
| **OUT-SUP-01** — Spécification Outil Supervision Métriques, Alertes & OBS | Officiel · Opérationnel | `PF-J1A-0295` .. `PF-J1A-2264` | 5 | 5 | `docs/Documentation_Officielle/03_Operationnel/2_Outils_Exploitation/3_Supervision/OUT-SUP-01_Specification-Supervision-Metriques-Alertes-et-OBS_v2.0.pdf` |
| **GIAM-FC-01** — GIAM Forecast — Méthode d’Architecture SI DSI | Travail (98_Travail) | `PF-J1A-0295` .. `PF-J1A-2264` | 5 | 5 | `docs/Documentation_Officielle/98_Travail/GIAM_Forecast/GIAM-FC-01_GIAM-Forecast_Methode-Architecture-SI-DSI_v0.1.pdf` |
| **RJSF-ME-00** — Portail Exploitation RJS Forecast | Officiel · Opérationnel | `PF-J1A-0298` .. `PF-J1A-2264` | 5 | 5 | `docs/Documentation_Officielle/03_Operationnel/1_Manuels_Exploitation/RJSF-ME-00_Portail-Exploitation-RJS-Forecast.pdf` |
| **OUT-PRG-01** — Spécification Pilotage Programme, Gouvernance & Portail | Officiel · Opérationnel | `PF-J1A-0298` .. `PF-J1A-2264` | 5 | 5 | `docs/Documentation_Officielle/03_Operationnel/2_Outils_Exploitation/0_Pilotage_Programme/OUT-PRG-01_Specification-Pilotage-Programme-Gouvernance-et-Portail_v2.0.pdf` |
| **OUT-SUP-03** — Spécification Outil Performances, Baselines PG17 & Capacité | Officiel · Opérationnel | `PF-J1A-0264` .. `PF-J1A-2264` | 4 | 4 | `docs/Documentation_Officielle/03_Operationnel/2_Outils_Exploitation/3_Supervision/OUT-SUP-03_Specification-Performances-Baselines-PG17-et-Capacite_v2.0.pdf` |
| **OUT-MCO-03** — Spécification Outil Ordonnanceur MCO, Tickets & KB | Officiel · Opérationnel | `PF-J1A-0297` .. `PF-J1A-2264` | 4 | 4 | `docs/Documentation_Officielle/03_Operationnel/2_Outils_Exploitation/2_MCO/OUT-MCO-03_Specification-Ordonnanceur-MCO-Tickets-et-KB_v2.0.pdf` |
| **OUT-MNT-01** — Spécification Outil Installation, Déploiement & Configuration | Officiel · Opérationnel | `PF-J1A-0298` .. `PF-J1A-2264` | 4 | 4 | `docs/Documentation_Officielle/03_Operationnel/2_Outils_Exploitation/1_Maintenance/OUT-MNT-01_Specification-Installation-Deploiement-et-Configuration_v2.0.pdf` |
| **RJSF-ST-01** — Standardisation du Nommage — Forecast, Objets & Variables (1–2 l.) | Stratégie V2→V3 (Racine) | `PF-J1A-1462` .. `PF-J1A-2264` | 4 | 4 | `docs/Documentation_Officielle/RJSF-ST-01_Standardisation-Nommage-Objets-et-Variables.pdf` |
| **RJSF-ST-00** — Stratégie V2 vers V3 — Vue d’Ensemble (Document Chapeau) | Stratégie V2→V3 (Racine) | `PF-J1A-1462` .. `PF-J1A-2264` | 2 | 2 | `docs/Documentation_Officielle/RJSF-ST-00_Strategie-V2-vers-V3_Vue-Ensemble.pdf` |

---

## 3. Catalogue organisé de haut en bas (Colonne 1 = Clé Pivot identique au `.xlsx`)

### 3.1 App N3 `mon-projet-de-vie` — Back-Office N3 & Demandes CHUB (446)

| Clé Pivot | Nom de l’objet / fonction | Nature | Portée & Réutilisation | Fichier code / SQL | Signature / Rôle |
| :--- | :--- | :--- | :--- | :--- | :--- |
| `PF-J1A-0001` | `budget.chargesDesLignes` | Calcul serveur déclaré | Spécifique Jambe 1 (Démo · Gelée) | `api/src/modules/mon-projet-de-vie/reads-register.mjs` | Enregistré dans le catalogue produit des calculs |
| `PF-J1A-0002` | `budget.chargesDesLignes` | Calcul serveur déclaré | Spécifique Jambe 1 (Démo · Gelée) | `api/src/modules/mon-projet-de-vie/reglements-par-cycle.mjs` | Enregistré dans le catalogue produit des calculs |
| `PF-J1A-0003` | `budget.enAttenteDEnveloppe` | Calcul serveur déclaré | Spécifique Jambe 1 (Démo · Gelée) | `api/src/modules/mon-projet-de-vie/reads-register.mjs` | Enregistré dans le catalogue produit des calculs |
| `PF-J1A-0004` | `budget.entreesAttendues` | Calcul serveur déclaré | Spécifique Jambe 1 (Démo · Gelée) | `api/src/modules/mon-projet-de-vie/meteo.mjs` | Enregistré dans le catalogue produit des calculs |
| `PF-J1A-0005` | `budget.entreesDesLignes` | Calcul serveur déclaré | Spécifique Jambe 1 (Démo · Gelée) | `api/src/modules/mon-projet-de-vie/reads-register.mjs` | Enregistré dans le catalogue produit des calculs |
| `PF-J1A-0006` | `budget.exceptionnel` | Calcul serveur déclaré | Spécifique Jambe 1 (Démo · Gelée) | `api/src/modules/mon-projet-de-vie/reads-register.mjs` | Enregistré dans le catalogue produit des calculs |
| `PF-J1A-0007` | `budget.nonRealise` | Calcul serveur déclaré | Spécifique Jambe 1 (Démo · Gelée) | `api/src/modules/mon-projet-de-vie/reads-register.mjs` | Enregistré dans le catalogue produit des calculs |
| `PF-J1A-0008` | `budget.ouvert` | Calcul serveur déclaré | Spécifique Jambe 1 (Démo · Gelée) | `api/src/modules/mon-projet-de-vie/reads-register.mjs` | Enregistré dans le catalogue produit des calculs |
| `PF-J1A-0009` | `budget.paye` | Calcul serveur déclaré | Spécifique Jambe 1 (Démo · Gelée) | `api/src/modules/mon-projet-de-vie/reads-register.mjs` | Enregistré dans le catalogue produit des calculs |
| `PF-J1A-0010` | `budget.prevu` | Calcul serveur déclaré | Spécifique Jambe 1 (Démo · Gelée) | `api/src/modules/mon-projet-de-vie/reads-register.mjs` | Enregistré dans le catalogue produit des calculs |
| `PF-J1A-0011` | `budget.recu` | Calcul serveur déclaré | Spécifique Jambe 1 (Démo · Gelée) | `api/src/modules/mon-projet-de-vie/reads-register.mjs` | Enregistré dans le catalogue produit des calculs |
| `PF-J1A-0012` | `budget.regle` | Calcul serveur déclaré | Spécifique Jambe 1 (Démo · Gelée) | `api/src/modules/mon-projet-de-vie/reads-register.mjs` | Enregistré dans le catalogue produit des calculs |
| `PF-J1A-0013` | `budget.solde` | Calcul serveur déclaré | Spécifique Jambe 1 (Démo · Gelée) | `api/src/modules/mon-projet-de-vie/reads-outlook.mjs` | Enregistré dans le catalogue produit des calculs |
| `PF-J1A-0014` | `budget.solde` | Calcul serveur déclaré | Spécifique Jambe 1 (Démo · Gelée) | `api/src/modules/mon-projet-de-vie/reads-register.mjs` | Enregistré dans le catalogue produit des calculs |
| `PF-J1A-0015` | `budget.soldePrevu` | Calcul serveur déclaré | Spécifique Jambe 1 (Démo · Gelée) | `api/src/modules/mon-projet-de-vie/reads-register.mjs` | Enregistré dans le catalogue produit des calculs |
| `PF-J1A-0016` | `budget.soldeRegle` | Calcul serveur déclaré | Spécifique Jambe 1 (Démo · Gelée) | `api/src/modules/mon-projet-de-vie/reads-register.mjs` | Enregistré dans le catalogue produit des calculs |
| `PF-J1A-0017` | `budget.sortiesAttendues` | Calcul serveur déclaré | Spécifique Jambe 1 (Démo · Gelée) | `api/src/modules/mon-projet-de-vie/meteo.mjs` | Enregistré dans le catalogue produit des calculs |
| `PF-J1A-0018` | `cycle.disponibleDeLaPeriode` | Calcul serveur déclaré | Spécifique Jambe 1 (Démo · Gelée) | `api/src/modules/mon-projet-de-vie/reads-outlook.mjs` | Enregistré dans le catalogue produit des calculs |
| `PF-J1A-0019` | `cycle.disponibleParSemaine` | Calcul serveur déclaré | Spécifique Jambe 1 (Démo · Gelée) | `api/src/modules/mon-projet-de-vie/reads-outlook.mjs` | Enregistré dans le catalogue produit des calculs |
| `PF-J1A-0020` | `cycle.enAttenteDeCloture` | Calcul serveur déclaré | Spécifique Jambe 1 (Démo · Gelée) | `api/src/modules/mon-projet-de-vie/reads-register.mjs` | Enregistré dans le catalogue produit des calculs |
| `PF-J1A-0021` | `cycle.patrimoineApresCycle` | Calcul serveur déclaré | Spécifique Jambe 1 (Démo · Gelée) | `api/src/modules/mon-projet-de-vie/reads-register.mjs` | Enregistré dans le catalogue produit des calculs |
| `PF-J1A-0022` | `cycle.patrimoineDeDepart` | Calcul serveur déclaré | Spécifique Jambe 1 (Démo · Gelée) | `api/src/modules/mon-projet-de-vie/reads-register.mjs` | Enregistré dans le catalogue produit des calculs |
| `PF-J1A-0023` | `cycle.provisionsDesObjectifs` | Calcul serveur déclaré | Spécifique Jambe 1 (Démo · Gelée) | `api/src/modules/mon-projet-de-vie/reads-outlook.mjs` | Enregistré dans le catalogue produit des calculs |
| `PF-J1A-0024` | `cycle.soldeAttenduDuCycle` | Calcul serveur déclaré | Spécifique Jambe 1 (Démo · Gelée) | `api/src/modules/mon-projet-de-vie/reads-register.mjs` | Enregistré dans le catalogue produit des calculs |
| `PF-J1A-0025` | `financement.epargneAffectee` | Calcul serveur déclaré | Spécifique Jambe 1 (Démo · Gelée) | `api/src/modules/mon-projet-de-vie/index.mjs` | Enregistré dans le catalogue produit des calculs |
| `PF-J1A-0026` | `financement.provisionCumulee` | Calcul serveur déclaré | Spécifique Jambe 1 (Démo · Gelée) | `api/src/modules/mon-projet-de-vie/index.mjs` | Enregistré dans le catalogue produit des calculs |
| `PF-J1A-0027` | `financement.sommeDesEnveloppes` | Calcul serveur déclaré | Spécifique Jambe 1 (Démo · Gelée) | `api/src/modules/mon-projet-de-vie/reglements-par-cycle.mjs` | Enregistré dans le catalogue produit des calculs |
| `PF-J1A-0028` | `patrimoine.attenduApresCloture` | Calcul serveur déclaré | Spécifique Jambe 1 (Démo · Gelée) | `api/src/modules/mon-projet-de-vie/life.mjs` | Enregistré dans le catalogue produit des calculs |
| `PF-J1A-0029` | `patrimoine.progression` | Calcul serveur déclaré | Spécifique Jambe 1 (Démo · Gelée) | `api/src/modules/mon-projet-de-vie/bilans.mjs` | Enregistré dans le catalogue produit des calculs |
| `PF-J1A-0030` | `patrimoine.stockApres` | Calcul serveur déclaré | Spécifique Jambe 1 (Démo · Gelée) | `api/src/modules/mon-projet-de-vie/bilans.mjs` | Enregistré dans le catalogue produit des calculs |
| `PF-J1A-0031` | `accorde` | Constante / Contrat exporté | Spécifique Jambe 1 (Démo · Gelée) | `api/src/modules/mon-projet-de-vie/project-figures.mjs` | PREDICATS_ETATS.estDepassementAccorde; |
| `PF-J1A-0032` | `ACTION_CATEGORIES` | Constante / Contrat exporté | Spécifique Jambe 1 (Démo · Gelée) | `api/src/modules/mon-projet-de-vie/cycle-actions.mjs` | [ |
| `PF-J1A-0033` | `BILAN_VERSION` | Constante / Contrat exporté | Spécifique Jambe 1 (Démo · Gelée) | `api/src/modules/mon-projet-de-vie/bilans.mjs` | 1; |
| `PF-J1A-0034` | `BPM_MIGRATIONS` | Constante / Contrat exporté | Spécifique Jambe 1 (Démo · Gelée) | `api/src/modules/mon-projet-de-vie/migrations.mjs` | [ |
| `PF-J1A-0035` | `BPM_VARIABLES` | Constante / Contrat exporté | Spécifique Jambe 1 (Démo · Gelée) | `api/src/modules/mon-projet-de-vie/variables.mjs` | [ |
| `PF-J1A-0036` | `bpmCompositions` | Constante / Contrat exporté | Spécifique Jambe 1 (Démo · Gelée) | `api/src/modules/mon-projet-de-vie/extensions.mjs` | { |
| `PF-J1A-0037` | `bpmConsommationsLectures` | Constante / Contrat exporté | Spécifique Jambe 1 (Démo · Gelée) | `api/src/modules/mon-projet-de-vie/lectures.mjs` | [ |
| `PF-J1A-0038` | `bpmExtensions` | Constante / Contrat exporté | Spécifique Jambe 1 (Démo · Gelée) | `api/src/modules/mon-projet-de-vie/extensions.mjs` | { |
| `PF-J1A-0039` | `bpmInspection` | Constante / Contrat exporté | Spécifique Jambe 1 (Démo · Gelée) | `api/src/modules/mon-projet-de-vie/inspection.mjs` | { |
| `PF-J1A-0040` | `bpmLectures` | Constante / Contrat exporté | Spécifique Jambe 1 (Démo · Gelée) | `api/src/modules/mon-projet-de-vie/lectures.mjs` | [ |
| `PF-J1A-0041` | `bpmServices` | Constante / Contrat exporté | Spécifique Jambe 1 (Démo · Gelée) | `api/src/modules/mon-projet-de-vie/services.mjs` | Ce que BPM dit de lui-même au socle : la signature de ses appels, les middlewares qui le servent (directement, ou à travers un autre c… |
| `PF-J1A-0042` | `CALENDAR_BUDGET_PATRIMOINE` | Constante / Contrat exporté | Spécifique Jambe 1 (Démo · Gelée) | `api/src/modules/mon-projet-de-vie/calendar-default.mjs` | { |
| `PF-J1A-0043` | `DEFAULT_DASHBOARD` | Constante / Contrat exporté | Spécifique Jambe 1 (Démo · Gelée) | `api/src/modules/mon-projet-de-vie/metrics.mjs` | [ |
| `PF-J1A-0044` | `DEFAULT_ESSENTIALS` | Constante / Contrat exporté | Spécifique Jambe 1 (Démo · Gelée) | `api/src/modules/mon-projet-de-vie/natures.mjs` | ['std:logement', 'std:alimentation', 'std:transport', 'std:sante', 'st |
| `PF-J1A-0045` | `DUE_ELEMENTS` | Constante / Contrat exporté | Spécifique Jambe 1 (Démo · Gelée) | `api/src/modules/mon-projet-de-vie/life-helpers.mjs` | new Set(['revenu', 'revenu-recurrent', 'depense', 'depense-recurrente' |
| `PF-J1A-0046` | `enAttente` | Constante / Contrat exporté | Spécifique Jambe 1 (Démo · Gelée) | `api/src/modules/mon-projet-de-vie/project-figures.mjs` | PREDICATS_ETATS.estDepassementEnAttente; |
| `PF-J1A-0047` | `ESSENTIALS_PARAMETER` | Constante / Contrat exporté | Spécifique Jambe 1 (Démo · Gelée) | `api/src/modules/mon-projet-de-vie/natures.mjs` | 'bpm.chargesIndispensables'; |
| `PF-J1A-0048` | `essentialsParameter` | Constante / Contrat exporté | Spécifique Jambe 1 (Démo · Gelée) | `api/src/modules/mon-projet-de-vie/natures.mjs` | Paramètre administrable : centres de charge (standards ou personnalisés) tenus pour indispensables. |
| `PF-J1A-0049` | `ETAPE_PAR_DEFAUT` | Constante / Contrat exporté | Spécifique Jambe 1 (Démo · Gelée) | `api/src/modules/mon-projet-de-vie/parcours.mjs` | Étape proposée quand rien n'est à faire : le geste du quotidien, noter ce qui est reçu et dépensé. |
| `PF-J1A-0050` | `ETAPES_DU_PARCOURS` | Constante / Contrat exporté | Spécifique Jambe 1 (Démo · Gelée) | `api/src/modules/mon-projet-de-vie/parcours.mjs` | Les étapes, dans l'ordre du parcours. |
| `PF-J1A-0051` | `ETAT_POINT` | Constante / Contrat exporté | Spécifique Jambe 1 (Démo · Gelée) | `api/src/modules/mon-projet-de-vie/closing-checks.mjs` | Object.freeze({ open: 'open', closed: 'closed', deferred: 'deferred', |
| `PF-J1A-0052` | `FAMILLE_LABEL` | Constante / Contrat exporté | Spécifique Jambe 1 (Démo · Gelée) | `api/src/modules/mon-projet-de-vie/familles.mjs` | listeSysteme('budget.famille'); |
| `PF-J1A-0053` | `FAMILLES` | Constante / Contrat exporté | Spécifique Jambe 1 (Démo · Gelée) | `api/src/modules/mon-projet-de-vie/familles.mjs` | [...FAMILLES_REVENUS, ...FAMILLES_DEPENSES]; |
| `PF-J1A-0054` | `FAMILLES_DEPENSES` | Constante / Contrat exporté | Spécifique Jambe 1 (Démo · Gelée) | `api/src/modules/mon-projet-de-vie/familles.mjs` | ['depense.recurrente.essentielle', 'depense.recurrente.non-essentielle |
| `PF-J1A-0055` | `FAMILLES_REVENUS` | Constante / Contrat exporté | Spécifique Jambe 1 (Démo · Gelée) | `api/src/modules/mon-projet-de-vie/familles.mjs` | ['revenu.recurrent', 'revenu.ponctuel']; |
| `PF-J1A-0056` | `HEALTH_LABEL` | Constante / Contrat exporté | Spécifique Jambe 1 (Démo · Gelée) | `api/src/modules/mon-projet-de-vie/life-helpers.mjs` | Libellés des états d'un signal : liste système réglable, la même pour le projet de vie et la météo. |
| `PF-J1A-0057` | `KEYS` | Constante / Contrat exporté | Spécifique Jambe 1 (Démo · Gelée) | `api/src/modules/mon-projet-de-vie/life-helpers.mjs` | [ |
| `PF-J1A-0058` | `LIFE_BUDGET_KEYS` | Constante / Contrat exporté | Spécifique Jambe 1 (Démo · Gelée) | `api/src/modules/mon-projet-de-vie/project-figures.mjs` | Métriques du cycle en cours lues pour la variante non standard (budget de vie). |
| `PF-J1A-0059` | `LOCK_PARAMETER` | Constante / Contrat exporté | Spécifique Jambe 1 (Démo · Gelée) | `api/src/modules/mon-projet-de-vie/closing.mjs` | 'bpm.verrouCycleSuivant'; |
| `PF-J1A-0060` | `METEO_SEUILS` | Constante / Contrat exporté | Spécifique Jambe 1 (Démo · Gelée) | `api/src/modules/mon-projet-de-vie/meteo.mjs` | Seuils d'origine de la météo (Réglages › Paramètres du site › Seuils et règles les remplacent). |
| `PF-J1A-0061` | `METRICS` | Constante / Contrat exporté | Spécifique Jambe 1 (Démo · Gelée) | `api/src/modules/mon-projet-de-vie/metrics.mjs` | withTargets([ |
| `PF-J1A-0062` | `NATURE_LABEL` | Constante / Contrat exporté | Spécifique Jambe 1 (Démo · Gelée) | `api/src/modules/mon-projet-de-vie/natures.mjs` | listeSysteme('charges.nature'); |
| `PF-J1A-0063` | `NATURE_ORDER` | Constante / Contrat exporté | Spécifique Jambe 1 (Démo · Gelée) | `api/src/modules/mon-projet-de-vie/reads-shared.mjs` | ['entrees', ...NATURES]; |
| `PF-J1A-0064` | `NATURES` | Constante / Contrat exporté | Spécifique Jambe 1 (Démo · Gelée) | `api/src/modules/mon-projet-de-vie/natures.mjs` | ['indispensable', 'courante', 'projet']; |
| `PF-J1A-0065` | `OPEN` | Constante / Contrat exporté | Spécifique Jambe 1 (Démo · Gelée) | `api/src/modules/mon-projet-de-vie/life-helpers.mjs` | ['late', 'due', 'pending']; |
| `PF-J1A-0066` | `PRIORITE_DU_PARCOURS` | Constante / Contrat exporté | Spécifique Jambe 1 (Démo · Gelée) | `api/src/modules/mon-projet-de-vie/parcours.mjs` | Ordre de priorité pour choisir la prochaine étape : un cycle terminé à clôturer passe avant tout, puis un cycle à préparer, puis les r… |
| `PF-J1A-0067` | `projectExtensions` | Constante / Contrat exporté | Spécifique Jambe 1 (Démo · Gelée) | `api/src/modules/mon-projet-de-vie/project-figures.mjs` | Période du cycle de l'application qui contient une date : fournie aux middlewares Budget et Financement pour dater la facturation. |
| `PF-J1A-0068` | `PROVIDED_FIELDS` | Constante / Contrat exporté | Spécifique Jambe 1 (Démo · Gelée) | `api/src/modules/mon-projet-de-vie/calendar-sources.mjs` | Champs fournis par chaque nature : le calendrier refuse une configuration qui en nommerait un autre. |
| `PF-J1A-0069` | `regrouperLesActions` | Constante / Contrat exporté | Spécifique Jambe 1 (Démo · Gelée) | `api/src/modules/mon-projet-de-vie/cycle-actions.mjs` | Une action par commande, objet et jour : les répétitions (plafonds réglés plusieurs fois) se comptent. |
| `PF-J1A-0070` | `RESULT` | Constante / Contrat exporté | Spécifique Jambe 1 (Démo · Gelée) | `api/src/modules/mon-projet-de-vie/life-helpers.mjs` | 'bpm.resultatPeriode'; |
| `PF-J1A-0071` | `RESULT` | Constante / Contrat exporté | Spécifique Jambe 1 (Démo · Gelée) | `api/src/modules/mon-projet-de-vie/reads-shared.mjs` | 'bpm.resultatPeriode'; |
| `PF-J1A-0072` | `RESULT_METRIC` | Constante / Contrat exporté | Spécifique Jambe 1 (Démo · Gelée) | `api/src/modules/mon-projet-de-vie/metrics.mjs` | Métriques administrées de BPM et tableau de bord par défaut : formules lisibles, sans code. 'usages' : les pages qui affichent le même… |
| `PF-J1A-0073` | `SCOPE_LABELS` | Constante / Contrat exporté | Spécifique Jambe 1 (Démo · Gelée) | `api/src/modules/mon-projet-de-vie/reads-shared.mjs` | { |
| `PF-J1A-0074` | `SOURCES_DE_FINANCEMENT` | Constante / Contrat exporté | Spécifique Jambe 1 (Démo · Gelée) | `api/src/modules/mon-projet-de-vie/reglements-par-cycle.mjs` | [ETATS.source.cycle, ETATS.source.patrimoine]; |
| `PF-J1A-0075` | `STATUS_LABEL` | Constante / Contrat exporté | Spécifique Jambe 1 (Démo · Gelée) | `api/src/modules/mon-projet-de-vie/reads-shared.mjs` | Libellés des statuts d'échéance : liste système réglable. |
| `PF-J1A-0076` | `SUMMARY_KEYS` | Constante / Contrat exporté | Spécifique Jambe 1 (Démo · Gelée) | `api/src/modules/mon-projet-de-vie/reads-shared.mjs` | ['bpm.revenus', 'bpm.charges', RESULT, 'bpm.resteARecevoir', 'bpm.rest |
| `PF-J1A-0077` | `SURPLUS_USE_NOTE` | Constante / Contrat exporté | Spécifique Jambe 1 (Démo · Gelée) | `api/src/modules/mon-projet-de-vie/life-helpers.mjs` | 'L’usage de l’excédent capitalisé (placements, affectations) relève d’ |
| `PF-J1A-0078` | `WEATHER_RULE` | Constante / Contrat exporté | Spécifique Jambe 1 (Démo · Gelée) | `api/src/modules/mon-projet-de-vie/meteo.mjs` | weatherRule(); |
| `PF-J1A-0079` | `WEATHERS` | Constante / Contrat exporté | Spécifique Jambe 1 (Démo · Gelée) | `api/src/modules/mon-projet-de-vie/meteo.mjs` | { |
| `PF-J1A-0080` | `WITH_PROJECTS` | Constante / Contrat exporté | Spécifique Jambe 1 (Démo · Gelée) | `api/src/modules/mon-projet-de-vie/reads-shared.mjs` | 'life-with-projects'; |
| `PF-J1A-0081` | `CHUB.BILANS.DETAIL.LIRE` | Demande CHUB | Spécifique Jambe 1 (Démo · Gelée) | `api/src/modules/mon-projet-de-vie/demandes.mjs` | GET /bilans/:periodKey |
| `PF-J1A-0082` | `CHUB.BILANS.LISTER` | Demande CHUB | Spécifique Jambe 1 (Démo · Gelée) | `api/src/modules/mon-projet-de-vie/demandes.mjs` | GET /bilans |
| `PF-J1A-0083` | `CHUB.BUDGET.RECURRENCES.LISTER` | Demande CHUB | Spécifique Jambe 1 (Démo · Gelée) | `api/src/modules/mon-projet-de-vie/demandes.mjs` | GET /recurrences |
| `PF-J1A-0084` | `CHUB.BUDGET.TYPE.LIRE` | Demande CHUB | Spécifique Jambe 1 (Démo · Gelée) | `api/src/modules/mon-projet-de-vie/demandes.mjs` | GET /budget-type |
| `PF-J1A-0085` | `CHUB.CLOTURE.APERCU.LIRE` | Demande CHUB | Spécifique Jambe 1 (Démo · Gelée) | `api/src/modules/mon-projet-de-vie/demandes.mjs` | GET /closures/preview |
| `PF-J1A-0086` | `CHUB.CLOTURE.DECIDER` | Demande CHUB | Spécifique Jambe 1 (Démo · Gelée) | `api/src/modules/mon-projet-de-vie/demandes.mjs` | POST /closing/decisions |
| `PF-J1A-0087` | `CHUB.CLOTURE.DIRECTE.EXECUTER` | Demande CHUB | Spécifique Jambe 1 (Démo · Gelée) | `api/src/modules/mon-projet-de-vie/demandes.mjs` | POST /closures |
| `PF-J1A-0088` | `CHUB.CLOTURE.FINALISER` | Demande CHUB | Spécifique Jambe 1 (Démo · Gelée) | `api/src/modules/mon-projet-de-vie/demandes.mjs` | POST /closing/finalize |
| `PF-J1A-0089` | `CHUB.CLOTURE.PARCOURS.LIRE` | Demande CHUB | Spécifique Jambe 1 (Démo · Gelée) | `api/src/modules/mon-projet-de-vie/demandes.mjs` | GET /closing |
| `PF-J1A-0090` | `CHUB.CLOTURE.RESUME_CADRE.LIRE` | Demande CHUB | Spécifique Jambe 1 (Démo · Gelée) | `api/src/modules/mon-projet-de-vie/demandes.mjs` | GET /closing/brief |
| `PF-J1A-0091` | `CHUB.CLOTURES.LISTER` | Demande CHUB | Spécifique Jambe 1 (Démo · Gelée) | `api/src/modules/mon-projet-de-vie/demandes.mjs` | GET /closures |
| `PF-J1A-0092` | `CHUB.COMPOSITION.PREPARATION.LIRE` | Demande CHUB | Spécifique Jambe 1 (Démo · Gelée) | `api/src/modules/mon-projet-de-vie/demandes.mjs` | GET /preparation |
| `PF-J1A-0093` | `CHUB.COMPOSITION.PREPARER` | Demande CHUB | Spécifique Jambe 1 (Démo · Gelée) | `api/src/modules/mon-projet-de-vie/demandes.mjs` | POST /prepare |
| `PF-J1A-0094` | `CHUB.CYCLE.CONFIGURER` | Demande CHUB | Spécifique Jambe 1 (Démo · Gelée) | `api/src/modules/mon-projet-de-vie/demandes.mjs` | PUT /cycle |
| `PF-J1A-0095` | `CHUB.CYCLE.HORLOGE.LIRE` | Demande CHUB | Spécifique Jambe 1 (Démo · Gelée) | `api/src/modules/mon-projet-de-vie/demandes.mjs` | GET /cycle/clock |
| `PF-J1A-0096` | `CHUB.CYCLE.OUVRIR` | Demande CHUB | Spécifique Jambe 1 (Démo · Gelée) | `api/src/modules/mon-projet-de-vie/demandes.mjs` | POST /cycle/open |
| `PF-J1A-0097` | `CHUB.CYCLE.PERIODE_PAR_DATE.LIRE` | Demande CHUB | Spécifique Jambe 1 (Démo · Gelée) | `api/src/modules/mon-projet-de-vie/demandes.mjs` | GET /periods/by-date |
| `PF-J1A-0098` | `CHUB.CYCLE.PERIODES.LISTER` | Demande CHUB | Spécifique Jambe 1 (Démo · Gelée) | `api/src/modules/mon-projet-de-vie/demandes.mjs` | GET /periods |
| `PF-J1A-0099` | `CHUB.DEMARRAGE.EXECUTER` | Demande CHUB | Spécifique Jambe 1 (Démo · Gelée) | `api/src/modules/mon-projet-de-vie/demandes.mjs` | POST /setup |
| `PF-J1A-0100` | `CHUB.DEMARRAGE.PROFIL.LIRE` | Demande CHUB | Spécifique Jambe 1 (Démo · Gelée) | `api/src/modules/mon-projet-de-vie/demandes.mjs` | GET /setup |
| `PF-J1A-0101` | `CHUB.ENTREE.CREER` | Demande CHUB | Spécifique Jambe 1 (Démo · Gelée) | `api/src/modules/mon-projet-de-vie/demandes.mjs` | POST /operations |
| `PF-J1A-0102` | `CHUB.MOUVEMENTS.APERCU.SIMULER` | Demande CHUB | Spécifique Jambe 1 (Démo · Gelée) | `api/src/modules/mon-projet-de-vie/demandes.mjs` | POST /operations/preview |
| `PF-J1A-0103` | `CHUB.MOUVEMENTS.ECHEANCES_DUES.LIRE` | Demande CHUB | Spécifique Jambe 1 (Démo · Gelée) | `api/src/modules/mon-projet-de-vie/demandes.mjs` | GET /due |
| `PF-J1A-0104` | `CHUB.MOUVEMENTS.FLUX_PROJETS.LIRE` | Demande CHUB | Spécifique Jambe 1 (Démo · Gelée) | `api/src/modules/mon-projet-de-vie/demandes.mjs` | GET /project-flows |
| `PF-J1A-0105` | `CHUB.MOUVEMENTS.HISTORIQUE.LIRE` | Demande CHUB | Spécifique Jambe 1 (Démo · Gelée) | `api/src/modules/mon-projet-de-vie/demandes.mjs` | GET /history |
| `PF-J1A-0106` | `CHUB.MOUVEMENTS.IMPORT.APERCEVOIR` | Demande CHUB | Spécifique Jambe 1 (Démo · Gelée) | `api/src/modules/mon-projet-de-vie/demandes.mjs` | POST /operations/import/preview |
| `PF-J1A-0107` | `CHUB.MOUVEMENTS.IMPORT.EXECUTER` | Demande CHUB | Spécifique Jambe 1 (Démo · Gelée) | `api/src/modules/mon-projet-de-vie/demandes.mjs` | POST /operations/import |
| `PF-J1A-0108` | `CHUB.MOUVEMENTS.LIGNE.DETAIL` | Demande CHUB | Spécifique Jambe 1 (Démo · Gelée) | `api/src/modules/mon-projet-de-vie/demandes.mjs` | GET /lines/:id |
| `PF-J1A-0109` | `CHUB.MOUVEMENTS.REGISTRE.LIRE` | Demande CHUB | Spécifique Jambe 1 (Démo · Gelée) | `api/src/modules/mon-projet-de-vie/demandes.mjs` | GET /register |
| `PF-J1A-0110` | `CHUB.MOUVEMENTS.REGLEMENTS_PAR_CYCLE.LIRE` | Demande CHUB | Spécifique Jambe 1 (Démo · Gelée) | `api/src/modules/mon-projet-de-vie/demandes.mjs` | GET /reglements-par-cycle |
| `PF-J1A-0111` | `CHUB.MOUVEMENTS.REVENUS.LIRE` | Demande CHUB | Spécifique Jambe 1 (Démo · Gelée) | `api/src/modules/mon-projet-de-vie/demandes.mjs` | GET /incomes |
| `PF-J1A-0112` | `CHUB.OBJECTIFS.CREER` | Demande CHUB | Spécifique Jambe 1 (Démo · Gelée) | `api/src/modules/mon-projet-de-vie/demandes.mjs` | POST /goals |
| `PF-J1A-0113` | `CHUB.OBJECTIFS.LISTER` | Demande CHUB | Spécifique Jambe 1 (Démo · Gelée) | `api/src/modules/mon-projet-de-vie/demandes.mjs` | GET /goals |
| `PF-J1A-0114` | `CHUB.OBJECTIFS.MODIFIER` | Demande CHUB | Spécifique Jambe 1 (Démo · Gelée) | `api/src/modules/mon-projet-de-vie/demandes.mjs` | PUT /goals/:id |
| `PF-J1A-0115` | `CHUB.OBJECTIFS.PROVISIONS.LIRE` | Demande CHUB | Spécifique Jambe 1 (Démo · Gelée) | `api/src/modules/mon-projet-de-vie/demandes.mjs` | GET /events |
| `PF-J1A-0116` | `CHUB.OBJECTIFS.SUPPRIMER` | Demande CHUB | Spécifique Jambe 1 (Démo · Gelée) | `api/src/modules/mon-projet-de-vie/demandes.mjs` | POST /goals/:id/remove |
| `PF-J1A-0117` | `CHUB.OPERATION.ANNULER` | Demande CHUB | Spécifique Jambe 1 (Démo · Gelée) | `api/src/modules/mon-projet-de-vie/demandes.mjs` | POST /operations/:id/cancel |
| `PF-J1A-0118` | `CHUB.OPERATION.ANNULER_REGLEMENT` | Demande CHUB | Spécifique Jambe 1 (Démo · Gelée) | `api/src/modules/mon-projet-de-vie/demandes.mjs` | POST /operations/:id/cancel-realization |
| `PF-J1A-0119` | `CHUB.OPERATION.MODIFIER` | Demande CHUB | Spécifique Jambe 1 (Démo · Gelée) | `api/src/modules/mon-projet-de-vie/demandes.mjs` | PUT /operations/:id |
| `PF-J1A-0120` | `CHUB.OPERATION.REGLER` | Demande CHUB | Spécifique Jambe 1 (Démo · Gelée) | `api/src/modules/mon-projet-de-vie/demandes.mjs` | POST /operations/:id/realize |
| `PF-J1A-0121` | `CHUB.PATRIMOINE.ACTIFS.CEDER` | Demande CHUB | Spécifique Jambe 1 (Démo · Gelée) | `api/src/modules/mon-projet-de-vie/demandes.mjs` | POST /patrimoine/assets/:id/dispose |
| `PF-J1A-0122` | `CHUB.PATRIMOINE.ACTIFS.CREER` | Demande CHUB | Spécifique Jambe 1 (Démo · Gelée) | `api/src/modules/mon-projet-de-vie/demandes.mjs` | POST /patrimoine/assets |
| `PF-J1A-0123` | `CHUB.PATRIMOINE.ACTIFS.LIRE` | Demande CHUB | Spécifique Jambe 1 (Démo · Gelée) | `api/src/modules/mon-projet-de-vie/demandes.mjs` | GET /patrimoine/assets/:id |
| `PF-J1A-0124` | `CHUB.PATRIMOINE.ACTIFS.LISTER` | Demande CHUB | Spécifique Jambe 1 (Démo · Gelée) | `api/src/modules/mon-projet-de-vie/demandes.mjs` | GET /patrimoine/assets |
| `PF-J1A-0125` | `CHUB.PATRIMOINE.ACTIFS.MODIFIER` | Demande CHUB | Spécifique Jambe 1 (Démo · Gelée) | `api/src/modules/mon-projet-de-vie/demandes.mjs` | PUT /patrimoine/assets/:id |
| `PF-J1A-0126` | `CHUB.PATRIMOINE.ACTIFS.REEVALUER` | Demande CHUB | Spécifique Jambe 1 (Démo · Gelée) | `api/src/modules/mon-projet-de-vie/demandes.mjs` | POST /patrimoine/assets/:id/revalue |
| `PF-J1A-0127` | `CHUB.PATRIMOINE.DETAIL.LIRE` | Demande CHUB | Spécifique Jambe 1 (Démo · Gelée) | `api/src/modules/mon-projet-de-vie/demandes.mjs` | GET /patrimoine/detail |
| `PF-J1A-0128` | `CHUB.PATRIMOINE.MODIFIER` | Demande CHUB | Spécifique Jambe 1 (Démo · Gelée) | `api/src/modules/mon-projet-de-vie/demandes.mjs` | PUT /patrimoine |
| `PF-J1A-0129` | `CHUB.PILOTAGE.CHIFFRE.LIRE` | Demande CHUB | Spécifique Jambe 1 (Démo · Gelée) | `api/src/modules/mon-projet-de-vie/demandes.mjs` | GET /figures/:key |
| `PF-J1A-0130` | `CHUB.PILOTAGE.DIRECTIVES.LIRE` | Demande CHUB | Spécifique Jambe 1 (Démo · Gelée) | `api/src/modules/mon-projet-de-vie/demandes.mjs` | GET /directives |
| `PF-J1A-0131` | `CHUB.PILOTAGE.GESTION_VIE.LIRE` | Demande CHUB | Spécifique Jambe 1 (Démo · Gelée) | `api/src/modules/mon-projet-de-vie/demandes.mjs` | GET /life-management |
| `PF-J1A-0132` | `CHUB.PILOTAGE.IMPACT_BUDGETS.LIRE` | Demande CHUB | Spécifique Jambe 1 (Démo · Gelée) | `api/src/modules/mon-projet-de-vie/demandes.mjs` | GET /impact |
| `PF-J1A-0133` | `CHUB.PILOTAGE.METEO.LIRE` | Demande CHUB | Spécifique Jambe 1 (Démo · Gelée) | `api/src/modules/mon-projet-de-vie/demandes.mjs` | GET /meteo |
| `PF-J1A-0134` | `CHUB.PILOTAGE.PERSPECTIVE_TRESORERIE.LIRE` | Demande CHUB | Spécifique Jambe 1 (Démo · Gelée) | `api/src/modules/mon-projet-de-vie/demandes.mjs` | GET /financial-outlook |
| `PF-J1A-0135` | `CHUB.PILOTAGE.SYNTHESE.LIRE` | Demande CHUB | Spécifique Jambe 1 (Démo · Gelée) | `api/src/modules/mon-projet-de-vie/demandes.mjs` | GET /summary |
| `PF-J1A-0136` | `CHUB.PILOTAGE.TABLEAU_BORD.LIRE` | Demande CHUB | Spécifique Jambe 1 (Démo · Gelée) | `api/src/modules/mon-projet-de-vie/demandes.mjs` | GET /dashboard |
| `PF-J1A-0137` | `CHUB.PLAFONDS.APERCU.SIMULER` | Demande CHUB | Spécifique Jambe 1 (Démo · Gelée) | `api/src/modules/mon-projet-de-vie/demandes.mjs` | POST /caps/preview |
| `PF-J1A-0138` | `CHUB.PLAFONDS.DEFINIR` | Demande CHUB | Spécifique Jambe 1 (Démo · Gelée) | `api/src/modules/mon-projet-de-vie/demandes.mjs` | PUT /caps |
| `PF-J1A-0139` | `CHUB.PLAFONDS.LIRE` | Demande CHUB | Spécifique Jambe 1 (Démo · Gelée) | `api/src/modules/mon-projet-de-vie/demandes.mjs` | GET /spending-caps |
| `PF-J1A-0140` | `CHUB.PLAFONDS.REVUE.LIRE` | Demande CHUB | Spécifique Jambe 1 (Démo · Gelée) | `api/src/modules/mon-projet-de-vie/demandes.mjs` | GET /caps-review |
| `PF-J1A-0141` | `CHUB.POSTES.CATALOGUE.LIRE` | Demande CHUB | Spécifique Jambe 1 (Démo · Gelée) | `api/src/modules/mon-projet-de-vie/demandes.mjs` | GET /cost-centers |
| `PF-J1A-0142` | `CHUB.POSTES.CREER` | Demande CHUB | Spécifique Jambe 1 (Démo · Gelée) | `api/src/modules/mon-projet-de-vie/demandes.mjs` | POST /cost-centers |
| `PF-J1A-0143` | `CHUB.POSTES.DETAIL.LIRE` | Demande CHUB | Spécifique Jambe 1 (Démo · Gelée) | `api/src/modules/mon-projet-de-vie/demandes.mjs` | GET /centers/:ref |
| `PF-J1A-0144` | `CHUB.POSTES.SYNTHESE.LIRE` | Demande CHUB | Spécifique Jambe 1 (Démo · Gelée) | `api/src/modules/mon-projet-de-vie/demandes.mjs` | GET /centers |
| `PF-J1A-0145` | `CHUB.PROJECTION.CALCULER` | Demande CHUB | Spécifique Jambe 1 (Démo · Gelée) | `api/src/modules/mon-projet-de-vie/demandes.mjs` | GET /projection |
| `PF-J1A-0146` | `CHUB.PROJET.ABANDONNER` | Demande CHUB | Spécifique Jambe 1 (Démo · Gelée) | `api/src/modules/mon-projet-de-vie/demandes.mjs` | POST /project-budgets/:id/abandon |
| `PF-J1A-0147` | `CHUB.PROJET.DEPASSEMENT.DECIDER` | Demande CHUB | Spécifique Jambe 1 (Démo · Gelée) | `api/src/modules/mon-projet-de-vie/demandes.mjs` | POST /overruns/:id/decision |
| `PF-J1A-0148` | `CHUB.PROJET.DEPASSEMENT.DEMANDER` | Demande CHUB | Spécifique Jambe 1 (Démo · Gelée) | `api/src/modules/mon-projet-de-vie/demandes.mjs` | POST /project-budgets/:id/overruns |
| `PF-J1A-0149` | `CHUB.PROJET.DEPASSEMENTS.FACTURER` | Demande CHUB | Spécifique Jambe 1 (Démo · Gelée) | `api/src/modules/mon-projet-de-vie/demandes.mjs` | POST /overruns/bill |
| `PF-J1A-0150` | `CHUB.PROJET.ENVELOPPE.ALLOUER` | Demande CHUB | Spécifique Jambe 1 (Démo · Gelée) | `api/src/modules/mon-projet-de-vie/demandes.mjs` | PUT /project-budgets/:id/allocation |
| `PF-J1A-0151` | `CHUB.PROJET.REGLES_COUT.MODIFIER` | Demande CHUB | Spécifique Jambe 1 (Démo · Gelée) | `api/src/modules/mon-projet-de-vie/demandes.mjs` | PUT /project-budgets/:id/task-cost |
| `PF-J1A-0152` | `CHUB.PROJET.REPRENDRE` | Demande CHUB | Spécifique Jambe 1 (Démo · Gelée) | `api/src/modules/mon-projet-de-vie/demandes.mjs` | POST /project-budgets/:id/resume |
| `PF-J1A-0153` | `CHUB.PROJETS.ADOPTER_NOYAU` | Demande CHUB | Spécifique Jambe 1 (Démo · Gelée) | `api/src/modules/mon-projet-de-vie/demandes.mjs` | POST /projects/adopt |
| `PF-J1A-0154` | `CHUB.PROJETS.BRANCHE_VIE.CREER` | Demande CHUB | Spécifique Jambe 1 (Démo · Gelée) | `api/src/modules/mon-projet-de-vie/demandes.mjs` | POST /life-projects |
| `PF-J1A-0155` | `CHUB.PROJETS.BRANCHES_VIE.LISTER` | Demande CHUB | Spécifique Jambe 1 (Démo · Gelée) | `api/src/modules/mon-projet-de-vie/demandes.mjs` | GET /life-projects |
| `PF-J1A-0156` | `CHUB.PROJETS.CREER` | Demande CHUB | Spécifique Jambe 1 (Démo · Gelée) | `api/src/modules/mon-projet-de-vie/demandes.mjs` | POST /projects |
| `PF-J1A-0157` | `CHUB.PROJETS.DETAIL.LIRE` | Demande CHUB | Spécifique Jambe 1 (Démo · Gelée) | `api/src/modules/mon-projet-de-vie/demandes.mjs` | GET /projects/:id |
| `PF-J1A-0158` | `CHUB.PROJETS.VUE_ENSEMBLE.LIRE` | Demande CHUB | Spécifique Jambe 1 (Démo · Gelée) | `api/src/modules/mon-projet-de-vie/demandes.mjs` | GET /projects |
| `PF-J1A-0159` | `CHUB.RECURRENCE.ANNULER` | Demande CHUB | Spécifique Jambe 1 (Démo · Gelée) | `api/src/modules/mon-projet-de-vie/demandes.mjs` | POST /recurrences/:id/cancel |
| `PF-J1A-0160` | `CHUB.RECURRENCE.ECARTER_ECHEANCE` | Demande CHUB | Spécifique Jambe 1 (Démo · Gelée) | `api/src/modules/mon-projet-de-vie/demandes.mjs` | POST /recurrences/:id/skip |
| `PF-J1A-0161` | `CHUB.RECURRENCE.MODIFIER` | Demande CHUB | Spécifique Jambe 1 (Démo · Gelée) | `api/src/modules/mon-projet-de-vie/demandes.mjs` | PUT /recurrences/:id |
| `PF-J1A-0162` | `CHUB.RECURRENCE.REGLER_ECHEANCE` | Demande CHUB | Spécifique Jambe 1 (Démo · Gelée) | `api/src/modules/mon-projet-de-vie/demandes.mjs` | POST /recurrences/:id/settle |
| `PF-J1A-0163` | `CHUB.RECURRENCE.RETABLIR_ECHEANCE` | Demande CHUB | Spécifique Jambe 1 (Démo · Gelée) | `api/src/modules/mon-projet-de-vie/demandes.mjs` | POST /recurrences/:id/restore |
| `PF-J1A-0164` | `CHUB.TACHE.BUDGET.DECIDER` | Demande CHUB | Spécifique Jambe 1 (Démo · Gelée) | `api/src/modules/mon-projet-de-vie/demandes.mjs` | POST /task-budget-requests/:id/decision |
| `PF-J1A-0165` | `CHUB.TACHE.BUDGET.DEMANDER` | Demande CHUB | Spécifique Jambe 1 (Démo · Gelée) | `api/src/modules/mon-projet-de-vie/demandes.mjs` | POST /project-budgets/:id/requests/:taskId |
| `PF-J1A-0166` | `CHUB.TACHE.PART.DEFINIR` | Demande CHUB | Spécifique Jambe 1 (Démo · Gelée) | `api/src/modules/mon-projet-de-vie/demandes.mjs` | PUT /project-budgets/:id/shares/:taskId |
| `PF-J1A-0167` | `CHUB.TACHE.PART.LIBERER` | Demande CHUB | Spécifique Jambe 1 (Démo · Gelée) | `api/src/modules/mon-projet-de-vie/demandes.mjs` | POST /project-budgets/:id/shares/:taskId/release |
| `PF-J1A-0168` | `CHUB.TACHE.RETOUR.CONFIGURER` | Demande CHUB | Spécifique Jambe 1 (Démo · Gelée) | `api/src/modules/mon-projet-de-vie/demandes.mjs` | PUT /project-budgets/:id/returns/:taskId |
| `PF-J1A-0169` | `CHUB.TACHES.CREER` | Demande CHUB | Spécifique Jambe 1 (Démo · Gelée) | `api/src/modules/mon-projet-de-vie/demandes.mjs` | POST /tasks |
| `PF-J1A-0170` | `CHUB.TACHES.VUE_ENSEMBLE.LIRE` | Demande CHUB | Spécifique Jambe 1 (Démo · Gelée) | `api/src/modules/mon-projet-de-vie/demandes.mjs` | GET /tasks |
| `PF-J1A-0171` | `CHUB.VISION.MODIFIER` | Demande CHUB | Spécifique Jambe 1 (Démo · Gelée) | `api/src/modules/mon-projet-de-vie/demandes.mjs` | PUT /vision |
| `PF-J1A-0172` | `actionsSnapshot` | Fonction exportée | Spécifique Jambe 1 (Démo · Gelée) | `api/src/modules/mon-projet-de-vie/cycle-actions.mjs` | (actions) — Forme compacte gardée dans la clôture (historisation des actions du cycle). |
| `PF-J1A-0173` | `awaitingClosure` | Fonction exportée | Spécifique Jambe 1 (Démo · Gelée) | `api/src/modules/mon-projet-de-vie/closing.mjs` | (cs) — Cycle qui attend sa clôture [P] : la première période non close est terminée. Elle est en clôture (ses points sont figés) ; la pério… |
| `PF-J1A-0174` | `bpmRoutes` | Fonction exportée | Spécifique Jambe 1 (Démo · Gelée) | `api/src/modules/mon-projet-de-vie/routes.mjs` | (socle) |
| `PF-J1A-0175` | `calculDiagnostic` | Fonction exportée | Spécifique Jambe 1 (Démo · Gelée) | `api/src/modules/mon-projet-de-vie/diagnostic.mjs` | (cle, valeurs) — Rattache le diagnostic à la formule administrée indiquée par son catalogue. |
| `PF-J1A-0176` | `calendarSources` | Fonction exportée | Spécifique Jambe 1 (Démo · Gelée) | `api/src/modules/mon-projet-de-vie/calendar-sources.mjs` | (socle) — Contrat de l'extension : natures fournies au calendrier, lues dans la portée de BPM, avec leurs champs. |
| `PF-J1A-0177` | `closingChecks` | Fonction exportée | Spécifique Jambe 1 (Démo · Gelée) | `api/src/modules/mon-projet-de-vie/closing-checks.mjs` | (s, t) |
| `PF-J1A-0178` | `closingContract` | Fonction exportée | Spécifique Jambe 1 (Démo · Gelée) | `api/src/modules/mon-projet-de-vie/cycle-state.mjs` | (state, userId, socle, periodKey) — Contrat commun de la clôture (C02) : conditions et montant qui sera effectivement capitalisé. La confir… |
| `PF-J1A-0179` | `closingModeMessage` | Fonction exportée | Spécifique Jambe 1 (Démo · Gelée) | `api/src/modules/mon-projet-de-vie/closing.mjs` | (lock) — Mode clôture : la liste des points du cycle terminé est figée ; ce qui a eu lieu se saisit toujours. |
| `PF-J1A-0180` | `collectSources` | Fonction exportée | Spécifique Jambe 1 (Démo · Gelée) | `api/src/modules/mon-projet-de-vie/cycle-state.mjs` | (inputs) — Objets sources d'une explication, à toute profondeur (variables et métriques imbriquées). |
| `PF-J1A-0181` | `createBilans` | Fonction exportée | Spécifique Jambe 1 (Démo · Gelée) | `api/src/modules/mon-projet-de-vie/bilans.mjs` | (socle, h, reads) |
| `PF-J1A-0182` | `createCalendarSources` | Fonction exportée | Spécifique Jambe 1 (Démo · Gelée) | `api/src/modules/mon-projet-de-vie/calendar-sources.mjs` | ({ reads, projects }) |
| `PF-J1A-0183` | `createCapsReads` | Fonction exportée | Spécifique Jambe 1 (Démo · Gelée) | `api/src/modules/mon-projet-de-vie/reads-caps.mjs` | (socle, h, { budget, base, contextOf, statusOf, decorate, validatedProjectLines }) |
| `PF-J1A-0184` | `createCenterReads` | Fonction exportée | Spécifique Jambe 1 (Démo · Gelée) | `api/src/modules/mon-projet-de-vie/reads-centers.mjs` | (socle, h, kit) — 'h' : outils du module BPM ; 'kit' : contexte commun des lectures (reads.mjs). |
| `PF-J1A-0185` | `createClosing` | Fonction exportée | Spécifique Jambe 1 (Démo · Gelée) | `api/src/modules/mon-projet-de-vie/closing.mjs` | (socle, h, reads) — recordClosure, closureView, figuresFor |
| `PF-J1A-0186` | `createImportBancaire` | Fonction exportée | Spécifique Jambe 1 (Démo · Gelée) | `api/src/modules/mon-projet-de-vie/import-bancaire.mjs` | (socle, kit) |
| `PF-J1A-0187` | `createLife` | Fonction exportée | Spécifique Jambe 1 (Démo · Gelée) | `api/src/modules/mon-projet-de-vie/life.mjs` | (socle, h, reads, projects, calendar = () |
| `PF-J1A-0188` | `createMeteo` | Fonction exportée | Spécifique Jambe 1 (Démo · Gelée) | `api/src/modules/mon-projet-de-vie/meteo.mjs` | ({ life, projects, bilans, reads, calendar, seuils = () |
| `PF-J1A-0189` | `createOutlookReads` | Fonction exportée | Spécifique Jambe 1 (Démo · Gelée) | `api/src/modules/mon-projet-de-vie/reads-outlook.mjs` | (socle, h, kit) — 'h' : outils du module BPM ; 'kit' : contexte commun des lectures (reads.mjs). |
| `PF-J1A-0190` | `createProjectCommands` | Fonction exportée | Spécifique Jambe 1 (Démo · Gelée) | `api/src/modules/mon-projet-de-vie/project-commands.mjs` | (socle, projectDetail) |
| `PF-J1A-0191` | `createProjectReads` | Fonction exportée | Spécifique Jambe 1 (Démo · Gelée) | `api/src/modules/mon-projet-de-vie/project-reads.mjs` | (socle, h) |
| `PF-J1A-0192` | `createProjects` | Fonction exportée | Spécifique Jambe 1 (Démo · Gelée) | `api/src/modules/mon-projet-de-vie/projects.mjs` | (socle, h) |
| `PF-J1A-0193` | `createReads` | Fonction exportée | Spécifique Jambe 1 (Démo · Gelée) | `api/src/modules/mon-projet-de-vie/reads.mjs` | (socle, h) |
| `PF-J1A-0194` | `createRegisterReads` | Fonction exportée | Spécifique Jambe 1 (Démo · Gelée) | `api/src/modules/mon-projet-de-vie/reads-register.mjs` | (socle, h, kit) — 'h' : outils du module BPM ; 'kit' : contexte commun des lectures (reads.mjs). |
| `PF-J1A-0195` | `createReglementsParCycle` | Fonction exportée | Spécifique Jambe 1 (Démo · Gelée) | `api/src/modules/mon-projet-de-vie/reglements-par-cycle.mjs` | (socle, h, reads, projects) |
| `PF-J1A-0196` | `cycleActions` | Fonction exportée | Spécifique Jambe 1 (Démo · Gelée) | `api/src/modules/mon-projet-de-vie/cycle-actions.mjs` | (state, userId, period, x) — Actions du cycle 'period' pour 'userId', lues sur 'state' (stockage ou brouillon d'écriture). 'x' : Budget de … |
| `PF-J1A-0197` | `cycleChecks` | Fonction exportée | Spécifique Jambe 1 (Démo · Gelée) | `api/src/modules/mon-projet-de-vie/project-figures.mjs` | (state, b, fig = projectBudget(state, b) — Contrôles de fin de cycle d'un projet en régime : le budget attribué correspond-il à la somme de… |
| `PF-J1A-0198` | `cycleDeTresorerie` | Fonction exportée | Spécifique Jambe 1 (Démo · Gelée) | `api/src/modules/mon-projet-de-vie/reads-register.mjs` | ({ stock, actualCents, planned, projects, wealth }) — Un cycle de la projection de trésorerie, à partir de ses échéances (vie, projets sur … |
| `PF-J1A-0199` | `cycleOf` | Fonction exportée | Spécifique Jambe 1 (Démo · Gelée) | `api/src/modules/mon-projet-de-vie/composition.mjs` | (state, compositionOrBudgetId) — Liaison de cycle par budget principal (ou par identifiant de composition BPM, résolu via son 'budgetId'). |
| `PF-J1A-0200` | `cycleState` | Fonction exportée | Spécifique Jambe 1 (Démo · Gelée) | `api/src/modules/mon-projet-de-vie/cycle-state.mjs` | (state, cycle, now = today() — État du cycle sans énumération (C10) : bornes, clôtures par clé, première période ouverte (les clôtures sont… |
| `PF-J1A-0201` | `departDeTresorerie` | Fonction exportée | Spécifique Jambe 1 (Démo · Gelée) | `api/src/modules/mon-projet-de-vie/reads-register.mjs` | (stockCents, waiting) — Résultats en attente de clôture et patrimoine de départ de la projection. |
| `PF-J1A-0202` | `estEssentielle` | Fonction exportée | Spécifique Jambe 1 (Démo · Gelée) | `api/src/modules/mon-projet-de-vie/familles.mjs` | (line, essentials, state) — Vrai si une dépense est essentielle : poste indispensable, ou projet de la vie marqué essentiel. |
| `PF-J1A-0203` | `evaluerDiagnostic` | Fonction exportée | Spécifique Jambe 1 (Démo · Gelée) | `api/src/modules/mon-projet-de-vie/diagnostic.mjs` | (domaine, propositions) |
| `PF-J1A-0204` | `faitsDeRecurrence` | Fonction exportée | Spécifique Jambe 1 (Démo · Gelée) | `api/src/modules/mon-projet-de-vie/reads-caps.mjs` | (rec, dateDeLaLigne) — Faits d'une charge tirés de sa définition récurrente seule : rang de l'échéance depuis la première date, montant par… |
| `PF-J1A-0205` | `familleOf` | Fonction exportée | Spécifique Jambe 1 (Démo · Gelée) | `api/src/modules/mon-projet-de-vie/familles.mjs` | (line, essentials, state) — La case d'un élément du budget : toujours une, et une seule, parmi FAMILLES. |
| `PF-J1A-0206` | `frozenSavingsTargetOf` | Fonction exportée | Spécifique Jambe 1 (Démo · Gelée) | `api/src/modules/mon-projet-de-vie/composition.mjs` | (closure, state = null) — Épargne visée figée à la clôture d'un cycle (règle de Roosevelt, 1/12/2026 : un cycle clos se juge partout sur l'… |
| `PF-J1A-0207` | `groupesDuRegistre` | Fonction exportée | Spécifique Jambe 1 (Démo · Gelée) | `api/src/modules/mon-projet-de-vie/reads-register.mjs` | (lines, keyOf, montantAffiche) — Groupes du registre : lignes affichées rangées par clé, avec leurs sommes (charges spéciales présentées à … |
| `PF-J1A-0208` | `jalonsDeProjection` | Fonction exportée | Spécifique Jambe 1 (Démo · Gelée) | `api/src/modules/mon-projet-de-vie/reads-outlook.mjs` | ({ startDate, anchor, horizonYears, depuisUnCycleClos, premierIndex }) — Jalons d'une projection de l'épargne (dates seules) : un point par… |
| `PF-J1A-0209` | `joursDeLaPeriode` | Fonction exportée | Spécifique Jambe 1 (Démo · Gelée) | `api/src/modules/mon-projet-de-vie/life-helpers.mjs` | (debut, fin, jour) — Jours d'une période au jour donné : total, écoulés (bornés à la période), restants, part écoulée. |
| `PF-J1A-0210` | `legacyResultFigure` | Fonction exportée | Spécifique Jambe 1 (Démo · Gelée) | `api/src/modules/mon-projet-de-vie/cycle-state.mjs` | (closure, current, calculation = closure.calculation) — Clôture antérieure à l'instantané des chiffres : seul le résultat capitalisé est en… |
| `PF-J1A-0211` | `lifeChecks` | Fonction exportée | Spécifique Jambe 1 (Démo · Gelée) | `api/src/modules/mon-projet-de-vie/project-figures.mjs` | (state, fig, { toCloseCount = 0, billableCents = 0, now = today() — Contrôles de fin de cycle de la variante non standard (budget de vie) :… |
| `PF-J1A-0212` | `lifeFunding` | Fonction exportée | Spécifique Jambe 1 (Démo · Gelée) | `api/src/modules/mon-projet-de-vie/project-figures.mjs` | (state, children, cs, { lecture, vie = null }) |
| `PF-J1A-0213` | `lifeProjectBudget` | Fonction exportée | Spécifique Jambe 1 (Démo · Gelée) | `api/src/modules/mon-projet-de-vie/project-figures.mjs` | (state, comp, { figures, period, children, overruns, synthese = null, funding = null, now = today() — Variante non standard de 'projectBudg… |
| `PF-J1A-0214` | `lockMessage` | Fonction exportée | Spécifique Jambe 1 (Démo · Gelée) | `api/src/modules/mon-projet-de-vie/closing.mjs` | (lock) |
| `PF-J1A-0215` | `manqueSurLeBudgetInitial` | Fonction exportée | Spécifique Jambe 1 (Démo · Gelée) | `api/src/modules/mon-projet-de-vie/life-helpers.mjs` | (ecartCents, revenusPrevusCents) — Écart défavorable au budget initial au-delà du seuil réglé, en centimes. |
| `PF-J1A-0216` | `metricContext` | Fonction exportée | Spécifique Jambe 1 (Démo · Gelée) | `api/src/modules/mon-projet-de-vie/cycle-state.mjs` | (state, userId, socle, { periodKey } = {}) — Contexte de calcul : Budget « Projet de vie », Patrimoine, période et date d'arrêté du Patrimo… |
| `PF-J1A-0217` | `moisEcoules` | Fonction exportée | Spécifique Jambe 1 (Démo · Gelée) | `api/src/modules/mon-projet-de-vie/reads-caps.mjs` | (from, to) — Mois entiers écoulés entre deux dates (AAAA-MM-JJ), jamais négatif. |
| `PF-J1A-0218` | `natureOf` | Fonction exportée | Spécifique Jambe 1 (Démo · Gelée) | `api/src/modules/mon-projet-de-vie/natures.mjs` | (line, essentials) |
| `PF-J1A-0219` | `nextCycleLock` | Fonction exportée | Spécifique Jambe 1 (Démo · Gelée) | `api/src/modules/mon-projet-de-vie/cycle-state.mjs` | (state, socle, userId, budgetId) — Verrou du cycle suivant [P] (paramètre 'bpm.verrouCycleSuivant') : tant qu'un cycle terminé attend sa cl… |
| `PF-J1A-0220` | `parcoursOf` | Fonction exportée | Spécifique Jambe 1 (Démo · Gelée) | `api/src/modules/mon-projet-de-vie/parcours.mjs` | (volets, { clotureProche }) — Le parcours du cycle d'après les volets du projet de vie. |
| `PF-J1A-0221` | `periodesFutures` | Fonction exportée | Spécifique Jambe 1 (Démo · Gelée) | `api/src/modules/mon-projet-de-vie/reads-outlook.mjs` | (currentIndex, count, anchor) — Liste des 'count' périodes futures suivant 'currentIndex' (dates et clés de cycle pures). |
| `PF-J1A-0222` | `postesDe` | Fonction exportée | Spécifique Jambe 1 (Démo · Gelée) | `api/src/modules/mon-projet-de-vie/reads-caps.mjs` | (socle, b, direction) — Postes du budget de vie d'une période lue, calculés par la base (lecture 'postes', procédure PROC_MB_postes) : ceux… |
| `PF-J1A-0223` | `preparationOf` | Fonction exportée | Spécifique Jambe 1 (Démo · Gelée) | `api/src/modules/mon-projet-de-vie/cycle-state.mjs` | (state, userId) — État de préparation BPM d'un user (C06), en lecture seule : exactement un Budget « Projet de vie », un Patrimoine, une co… |
| `PF-J1A-0224` | `principalCommands` | Fonction exportée | Spécifique Jambe 1 (Démo · Gelée) | `api/src/modules/mon-projet-de-vie/principal.mjs` | (socle, kit) — Commandes et lectures de l'ensemble principal ; 'kit' : la portée de BPM et ses services assemblés (index.mjs). |
| `PF-J1A-0225` | `projectBudget` | Fonction exportée | Spécifique Jambe 1 (Démo · Gelée) | `api/src/modules/mon-projet-de-vie/project-figures.mjs` | (state, b, now = today() — Chiffres d'un projet standard : ceux du financement (middleware Budget), plus le réglé de la période du cycle. |
| `PF-J1A-0226` | `rangsAffiches` | Fonction exportée | Spécifique Jambe 1 (Démo · Gelée) | `api/src/modules/mon-projet-de-vie/reglements-par-cycle.mjs` | (premier, enCours, n) — Rangs des cycles affichés : les n derniers jusqu'au cycle en cours (jamais avant le premier), puis le suivant. |
| `PF-J1A-0227` | `reperesDeDepense` | Fonction exportée | Spécifique Jambe 1 (Démo · Gelée) | `api/src/modules/mon-projet-de-vie/reads-outlook.mjs` | ({ attendu, epargneVisee, objectifs, fin, jour }) — Repères de dépense de la période (directives) à partir de chiffres déjà connus : provis… |
| `PF-J1A-0228` | `resumeDesActions` | Fonction exportée | Spécifique Jambe 1 (Démo · Gelée) | `api/src/modules/mon-projet-de-vie/cycle-actions.mjs` | (items, journalFrom, complete) — Résumé des actions affichées : nombre par catégorie, montant réalisé, premières et dernières dates. |
| `PF-J1A-0229` | `specialProjectLines` | Fonction exportée | Spécifique Jambe 1 (Démo · Gelée) | `api/src/modules/mon-projet-de-vie/project-figures.mjs` | () — Compatibilité de lecture : les réservations n'apparaissent plus parmi les flux. |
| `PF-J1A-0230` | `texteDiagnostic` | Fonction exportée | Spécifique Jambe 1 (Démo · Gelée) | `api/src/modules/mon-projet-de-vie/diagnostic.mjs` | (cle, parametres) — Texte d'une règle unique quand le contexte de l'écran a déjà déterminé la situation. |
| `PF-J1A-0231` | `totalDe` | Fonction exportée | Spécifique Jambe 1 (Démo · Gelée) | `api/src/modules/mon-projet-de-vie/reglements-par-cycle.mjs` | (rows, cycles, prochain) — Totaux d'une source de financement : somme des lignes affichées, colonne par colonne. |
| `PF-J1A-0232` | `totauxDe` | Fonction exportée | Spécifique Jambe 1 (Démo · Gelée) | `api/src/modules/mon-projet-de-vie/reads-caps.mjs` | (socle, b) — Totaux des postes d'une période lue, calculés par la base (lecture 'postesTotaux', procédure PROC_MB_postes_totaux). |
| `PF-J1A-0233` | `totauxDesFlux` | Fonction exportée | Spécifique Jambe 1 (Démo · Gelée) | `api/src/modules/mon-projet-de-vie/reads-register.mjs` | (lines, pending = []) — Totaux de flux affichés : réglé, reçu, net, et ce qui reste prévu ('pendingCount' compte toutes les lignes annoncée… |
| `PF-J1A-0234` | `totauxDesReglements` | Fonction exportée | Spécifique Jambe 1 (Démo · Gelée) | `api/src/modules/mon-projet-de-vie/reglements-par-cycle.mjs` | (sources, enCours) — Totaux de la page : projets, enveloppes, reste, réglé au cycle en cours par source, dépassements. |
| `PF-J1A-0235` | `totauxDuRegistre` | Fonction exportée | Spécifique Jambe 1 (Démo · Gelée) | `api/src/modules/mon-projet-de-vie/reads-register.mjs` | (lines, unfilteredCount) — Totaux du registre : ils suivent les filtres (lignes affichées), entrées et charges séparées. |
| `PF-J1A-0236` | `weatherRule` | Fonction exportée | Spécifique Jambe 1 (Démo · Gelée) | `api/src/modules/mon-projet-de-vie/meteo.mjs` | (orage = METEO_SEUILS.meteoOrage) — La règle de la météo, d'après le nombre d'alertes qui fait l'orage (cadre unique PARAM_diagnostics). |
| `PF-J1A-0237` | `addMonthsKey` | Fonction fléchée exportée | Spécifique Jambe 1 (Démo · Gelée) | `api/src/modules/mon-projet-de-vie/life-helpers.mjs` | (key, n) => { |
| `PF-J1A-0238` | `apportPropose` | Fonction fléchée exportée | Spécifique Jambe 1 (Démo · Gelée) | `api/src/modules/mon-projet-de-vie/reads-outlook.mjs` | Apport proposé et écarts année par année entre une projection et sa projection de référence. |
| `PF-J1A-0239` | `atteint` | Fonction fléchée exportée | Spécifique Jambe 1 (Démo · Gelée) | `api/src/modules/mon-projet-de-vie/life-helpers.mjs` | Un résultat atteint l'épargne visée à partir de la part réglée ('atteinte', en %, Réglages › Seuils et règles). |
| `PF-J1A-0240` | `attenduApresCloture` | Fonction fléchée exportée | Spécifique Jambe 1 (Démo · Gelée) | `api/src/modules/mon-projet-de-vie/life.mjs` | Attendu après la clôture : patrimoine à date plus solde attendu, deux chiffres déjà lus (figés à la clôture). |
| `PF-J1A-0241` | `centerRefOf` | Fonction fléchée exportée | Spécifique Jambe 1 (Démo · Gelée) | `api/src/modules/mon-projet-de-vie/natures.mjs` | Référence du centre d'une ligne : centre personnalisé (ID) ou centre standard ('std:<clé>'). |
| `PF-J1A-0242` | `cents` | Fonction fléchée exportée | Spécifique Jambe 1 (Démo · Gelée) | `api/src/modules/mon-projet-de-vie/format.mjs` | Euros (nombre) → centimes entiers ; null reste null. |
| `PF-J1A-0243` | `chargesPrevues` | Fonction fléchée exportée | Spécifique Jambe 1 (Démo · Gelée) | `api/src/modules/mon-projet-de-vie/reglements-par-cycle.mjs` | Charges prévues d'une liste d'échéances. |
| `PF-J1A-0244` | `cleImpact` | Fonction fléchée exportée | Spécifique Jambe 1 (Démo · Gelée) | `api/src/modules/mon-projet-de-vie/lectures.mjs` | Clé d'une ligne de la lecture 'impactBudgets' : la période et le budget. |
| `PF-J1A-0245` | `clePaiements` | Fonction fléchée exportée | Spécifique Jambe 1 (Démo · Gelée) | `api/src/modules/mon-projet-de-vie/lectures.mjs` | Clé d'une ligne de règlements ('payments') : '<cycle>¦<budget>¦<début>¦<fin>'. |
| `PF-J1A-0246` | `clePeriode` | Fonction fléchée exportée | Spécifique Jambe 1 (Démo · Gelée) | `api/src/modules/mon-projet-de-vie/lectures.mjs` | Clé d'une période de cycle dans la lecture 'periodes'. |
| `PF-J1A-0247` | `clePoste` | Fonction fléchée exportée | Spécifique Jambe 1 (Démo · Gelée) | `api/src/modules/mon-projet-de-vie/lectures.mjs` | Clé d'une ligne de la lecture 'postes' : la période, le poste et son sens. |
| `PF-J1A-0248` | `closureCapitalizationOf` | Fonction fléchée exportée | Spécifique Jambe 1 (Démo · Gelée) | `api/src/modules/mon-projet-de-vie/composition.mjs` | Capitalisation Patrimoine créée pour une clôture ('PT_capitalizations.sourceKind = 'closure', sourceId = closure.id'). |
| `PF-J1A-0249` | `closureSnapshotOf` | Fonction fléchée exportée | Spécifique Jambe 1 (Démo · Gelée) | `api/src/modules/mon-projet-de-vie/composition.mjs` | Charge utile de l'instantané figé 'M_snapshots' d'une clôture ('calculation', 'figures', 'bilan', 'journey', patrimoine). |
| `PF-J1A-0250` | `cloturesActives` | Fonction fléchée exportée | Spécifique Jambe 1 (Démo · Gelée) | `api/src/modules/mon-projet-de-vie/closing.mjs` | BPM tient-il des clôtures ? Réglé pour lui sur la page du module Cycle. |
| `PF-J1A-0251` | `compositionOf` | Fonction fléchée exportée | Spécifique Jambe 1 (Démo · Gelée) | `api/src/modules/mon-projet-de-vie/composition.mjs` | (state, userId) => objectsWith(state.bpmCompositions, 'userId', userId |
| `PF-J1A-0252` | `cycleStandardsOf` | Fonction fléchée exportée | Spécifique Jambe 1 (Démo · Gelée) | `api/src/modules/mon-projet-de-vie/project-figures.mjs` | Projets financés par le cycle : leurs dépenses validées comptent dans le cycle où elles sont réglées. |
| `PF-J1A-0253` | `days` | Fonction fléchée exportée | Spécifique Jambe 1 (Démo · Gelée) | `api/src/modules/mon-projet-de-vie/life-helpers.mjs` | (from, to) => Math.round((Date.parse(to) - Date.parse(from)) / 8640000 |
| `PF-J1A-0254` | `ecartsDeProjection` | Fonction fléchée exportée | Spécifique Jambe 1 (Démo · Gelée) | `api/src/modules/mon-projet-de-vie/reads-outlook.mjs` | (rows, reference) => |
| `PF-J1A-0255` | `essentialRefsOf` | Fonction fléchée exportée | Spécifique Jambe 1 (Démo · Gelée) | `api/src/modules/mon-projet-de-vie/natures.mjs` | (socle, state) => new Set(socle.parameters.value(state, ESSENTIALS_PAR |
| `PF-J1A-0256` | `estimationDuStock` | Fonction fléchée exportée | Spécifique Jambe 1 (Démo · Gelée) | `api/src/modules/mon-projet-de-vie/reads-outlook.mjs` | Estimation du patrimoine après la période : stock à date plus solde attendu (inconnue si l'un manque). |
| `PF-J1A-0257` | `estRecurrente` | Fonction fléchée exportée | Spécifique Jambe 1 (Démo · Gelée) | `api/src/modules/mon-projet-de-vie/familles.mjs` | Vrai si la ligne vient d'une échéance récurrente (occurrence attendue ou réglée). |
| `PF-J1A-0258` | `eur` | Fonction fléchée exportée | Spécifique Jambe 1 (Démo · Gelée) | `api/src/modules/mon-projet-de-vie/life-helpers.mjs` | (c) => centsInsecables(c); |
| `PF-J1A-0259` | `euros` | Fonction fléchée exportée | Spécifique Jambe 1 (Démo · Gelée) | `api/src/modules/mon-projet-de-vie/format.mjs` | Centimes → euros (affichage). |
| `PF-J1A-0260` | `facturable` | Fonction fléchée exportée | Spécifique Jambe 1 (Démo · Gelée) | `api/src/modules/mon-projet-de-vie/project-figures.mjs` | (x, jour) => accorde(x.status) && (!x.billingDate ¦¦ x.billingDate <= |
| `PF-J1A-0261` | `fmt` | Fonction fléchée exportée | Spécifique Jambe 1 (Démo · Gelée) | `api/src/modules/mon-projet-de-vie/format.mjs` | Centimes → « 1 234,50 € » (formats réglés, espaces simples). |
| `PF-J1A-0262` | `frDate` | Fonction fléchée exportée | Spécifique Jambe 1 (Démo · Gelée) | `api/src/modules/mon-projet-de-vie/format.mjs` | « 2026-11-03 » → « 3 nov. 2026 » (selon le format des dates réglé) ; chaîne vide sans date. |
| `PF-J1A-0263` | `fundedStandardsOf` | Fonction fléchée exportée | Spécifique Jambe 1 (Démo · Gelée) | `api/src/modules/mon-projet-de-vie/project-figures.mjs` | (state, lifeBudgetId) => objectsWith(state.budgets, 'parentBudgetId', |
| `PF-J1A-0264` | `health` | Fonction fléchée exportée | Spécifique Jambe 1 (Démo · Gelée) | `api/src/modules/mon-projet-de-vie/life-helpers.mjs` | (state, alert = null) => ({ health: state, healthLabel: HEALTH_LABEL[s |
| `PF-J1A-0265` | `lignesComptees` | Fonction fléchée exportée | Spécifique Jambe 1 (Démo · Gelée) | `api/src/modules/mon-projet-de-vie/reads-register.mjs` | Lignes qui comptent dans un total : ni charge spéciale, ni dépense d'un projet qui attend son enveloppe. |
| `PF-J1A-0266` | `lineOf` | Fonction fléchée exportée | Spécifique Jambe 1 (Démo · Gelée) | `api/src/modules/mon-projet-de-vie/life-helpers.mjs` | Ligne réduite pour l'affichage (le détail complet se lit par '/api/bpm/lines/:id'). |
| `PF-J1A-0267` | `lockRefusal` | Fonction fléchée exportée | Spécifique Jambe 1 (Démo · Gelée) | `api/src/modules/mon-projet-de-vie/cycle-state.mjs` | (lock, date) => fail('CYCLE_AWAITING_CLOSURE', lockMessage(lock), { pe |
| `PF-J1A-0268` | `pad` | Fonction fléchée exportée | Spécifique Jambe 1 (Démo · Gelée) | `api/src/modules/mon-projet-de-vie/life-helpers.mjs` | (n) => String(n).padStart(2, '0'); |
| `PF-J1A-0269` | `partDuProjet` | Fonction fléchée exportée | Spécifique Jambe 1 (Démo · Gelée) | `api/src/modules/mon-projet-de-vie/reads-register.mjs` | Part d'un projet dans un cycle de la projection : prévu sur le cycle et sur le patrimoine. |
| `PF-J1A-0270` | `patrimoineStandardsOf` | Fonction fléchée exportée | Spécifique Jambe 1 (Démo · Gelée) | `api/src/modules/mon-projet-de-vie/project-figures.mjs` | Projets financés par le patrimoine : leurs dépenses validées sont prélevées sur le patrimoine, hors cycle. |
| `PF-J1A-0271` | `pct` | Fonction fléchée exportée | Spécifique Jambe 1 (Démo · Gelée) | `api/src/modules/mon-projet-de-vie/life-helpers.mjs` | (part, whole) => (whole > 0 && part !== null ? Math.round((part / whol |
| `PF-J1A-0272` | `periodeSuivante` | Fonction fléchée exportée | Spécifique Jambe 1 (Démo · Gelée) | `api/src/modules/mon-projet-de-vie/reads-outlook.mjs` | Période qui suit celle d'une date, dans un cycle d'ancrage donné. |
| `PF-J1A-0273` | `periodStatus` | Fonction fléchée exportée | Spécifique Jambe 1 (Démo · Gelée) | `api/src/modules/mon-projet-de-vie/cycle-state.mjs` | (p, now, closure) => (closure ? 'closed' : p.end < now ? 'ended' : p.s |
| `PF-J1A-0274` | `plural` | Fonction fléchée exportée | Spécifique Jambe 1 (Démo · Gelée) | `api/src/modules/mon-projet-de-vie/format.mjs` | « 1 point », « 2 points ». |
| `PF-J1A-0275` | `posteDe` | Fonction fléchée exportée | Spécifique Jambe 1 (Démo · Gelée) | `api/src/modules/mon-projet-de-vie/reads-caps.mjs` | Un poste d'une période lue (lecture 'postes'), ou null. |
| `PF-J1A-0276` | `queryMoney` | Fonction fléchée exportée | Spécifique Jambe 1 (Démo · Gelée) | `api/src/modules/mon-projet-de-vie/reads-shared.mjs` | Montant venant d'une adresse (texte « 12,50 » ou « 12.50 ») : converti à la frontière, puis validé en centimes. |
| `PF-J1A-0277` | `regleSurLesCycles` | Fonction fléchée exportée | Spécifique Jambe 1 (Démo · Gelée) | `api/src/modules/mon-projet-de-vie/reglements-par-cycle.mjs` | Réglé sur l'ensemble des cycles affichés d'une ligne. |
| `PF-J1A-0278` | `sign` | Fonction fléchée exportée | Spécifique Jambe 1 (Démo · Gelée) | `api/src/modules/mon-projet-de-vie/reads-shared.mjs` | (direction) => (direction === ETATS.sens.income ? 1 : -1); |
| `PF-J1A-0279` | `signed` | Fonction fléchée exportée | Spécifique Jambe 1 (Démo · Gelée) | `api/src/modules/mon-projet-de-vie/life-helpers.mjs` | (c) => (c > 0 ? '+' : '') + eur(c); |
| `PF-J1A-0280` | `soldeMoyen` | Fonction fléchée exportée | Spécifique Jambe 1 (Démo · Gelée) | `api/src/modules/mon-projet-de-vie/reads-outlook.mjs` | Solde moyen du budget type quand le moteur ne le donne pas : entrées moins charges moyennes (budget.solde). |
| `PF-J1A-0281` | `stockApres` | Fonction fléchée exportée | Spécifique Jambe 1 (Démo · Gelée) | `api/src/modules/mon-projet-de-vie/format.mjs` | Stock en euros après un versement en centimes (null si le stock est inconnu). |
| `PF-J1A-0282` | `sum` | Fonction fléchée exportée | Spécifique Jambe 1 (Démo · Gelée) | `api/src/modules/mon-projet-de-vie/format.mjs` | (xs, f) => xs.reduce((s, x) => s + (f(x) ?? 0), 0); |
| `PF-J1A-0283` | `totalDesPlafonds` | Fonction fléchée exportée | Spécifique Jambe 1 (Démo · Gelée) | `api/src/modules/mon-projet-de-vie/cycle-actions.mjs` | Total des plafonds d'un réglage de plafonds (montants du réglage tels que journalisés). |
| `PF-J1A-0284` | `verrouActif` | Fonction fléchée exportée | Spécifique Jambe 1 (Démo · Gelée) | `api/src/modules/mon-projet-de-vie/closing.mjs` | Le cycle suivant attend-il la clôture du précédent ? Jamais si BPM ne tient pas de clôtures. |
| `PF-J1A-0285` | `weatherOf` | Fonction fléchée exportée | Spécifique Jambe 1 (Démo · Gelée) | `api/src/modules/mon-projet-de-vie/meteo.mjs` | La météo d'un ensemble de signaux, d'après la règle ('orage' : nombre d'alertes qui fait l'orage). |
| `PF-J1A-0286` | `caps` | Fonction interne | Spécifique Jambe 1 (Démo · Gelée) | `api/src/modules/mon-projet-de-vie/variables.mjs` | (ctx, socle, field) |
| `PF-J1A-0287` | `cloturer` | Fonction interne | Spécifique Jambe 1 (Démo · Gelée) | `api/src/modules/mon-projet-de-vie/parcours.mjs` | ({ cycle, results }, { clotureProche }) |
| `PF-J1A-0288` | `dotationEtalement` | Fonction interne | Spécifique Jambe 1 (Démo · Gelée) | `api/src/modules/mon-projet-de-vie/index.mjs` | (ligne, doter) — Calcul pur de la dotation de clôture d'une enveloppe étalée (formules administrées Financement). |
| `PF-J1A-0289` | `evaluerEtape` | Fonction interne | Spécifique Jambe 1 (Démo · Gelée) | `api/src/modules/mon-projet-de-vie/parcours.mjs` | (cle, propositions) — Le parcours apporte les conditions et les valeurs. La sélection de la phrase et du ton est commune. |
| `PF-J1A-0290` | `grouperContributionsActifs` | Fonction interne | Spécifique Jambe 1 (Démo · Gelée) | `api/src/modules/mon-projet-de-vie/bilans.mjs` | (lignes) — Agrégation pure des contributions par actif. |
| `PF-J1A-0291` | `guarded` | Fonction interne | Spécifique Jambe 1 (Démo · Gelée) | `api/src/modules/mon-projet-de-vie/variables.mjs` | (ctx, read, note) — Une lecture BPM qui échoue (profil sans budget de vie, cycle à configurer) rend un chiffre inconnu, jamais 0. |
| `PF-J1A-0292` | `life` | Fonction interne | Spécifique Jambe 1 (Démo · Gelée) | `api/src/modules/mon-projet-de-vie/variables.mjs` | (ctx, socle, field) |
| `PF-J1A-0293` | `ligneDe` | Fonction interne | Spécifique Jambe 1 (Démo · Gelée) | `api/src/modules/mon-projet-de-vie/bilans.mjs` | (lecture, cle, nom) — La ligne d'une lecture des bilans, ou l'erreur explicite d'un lot que la base n'a pas calculé. |
| `PF-J1A-0294` | `meteoDuCycle` | Fonction interne | Spécifique Jambe 1 (Démo · Gelée) | `api/src/modules/mon-projet-de-vie/meteo.mjs` | ({ receivedCents, spentCents, resultCents }, vise, seuil) — La météo d'un cycle d'après son bilan : orage si déficitaire, nuages à l'équili… |
| `PF-J1A-0295` | `patrimoine` | Fonction interne | Spécifique Jambe 1 (Démo · Gelée) | `api/src/modules/mon-projet-de-vie/parcours.mjs` | ({ patrimoine: p }) |
| `PF-J1A-0296` | `patrimoineDuBilan` | Fonction interne | Spécifique Jambe 1 (Démo · Gelée) | `api/src/modules/mon-projet-de-vie/bilans.mjs` | ({ stockBeforeCents, capitalizedCents, flowCents, objectiveCents, projectsCents, withdrawnCents }) — Patrimoine d'un bilan, d'après les chi… |
| `PF-J1A-0297` | `preparer` | Fonction interne | Spécifique Jambe 1 (Démo · Gelée) | `api/src/modules/mon-projet-de-vie/parcours.mjs` | ({ cycle, natures, budgetType }) |
| `PF-J1A-0298` | `projets` | Fonction interne | Spécifique Jambe 1 (Démo · Gelée) | `api/src/modules/mon-projet-de-vie/parcours.mjs` | ({ projects }) |
| `PF-J1A-0299` | `quietly` | Fonction interne | Spécifique Jambe 1 (Démo · Gelée) | `api/src/modules/mon-projet-de-vie/calendar-sources.mjs` | (read) |
| `PF-J1A-0300` | `recurring` | Fonction interne | Spécifique Jambe 1 (Démo · Gelée) | `api/src/modules/mon-projet-de-vie/variables.mjs` | (ctx, socle, direction) |
| `PF-J1A-0301` | `reglement` | Fonction interne | Spécifique Jambe 1 (Démo · Gelée) | `api/src/modules/mon-projet-de-vie/calendar-default.mjs` | (id, libelle, sens, couleur, { occurrence }) |
| `PF-J1A-0302` | `resumerHorizon` | Fonction interne | Spécifique Jambe 1 (Démo · Gelée) | `api/src/modules/mon-projet-de-vie/meteo.mjs` | (items, lim, days) — Résumé pur d'un horizon d'échéances déjà préparées par le calendrier (sans accès direct à l'état). |
| `PF-J1A-0303` | `tacheDeProjet` | Fonction interne | Spécifique Jambe 1 (Démo · Gelée) | `api/src/modules/mon-projet-de-vie/calendar-default.mjs` | (id, libelle, champ, repere, couleur, branche) |
| `PF-J1A-0304` | `vivre` | Fonction interne | Spécifique Jambe 1 (Démo · Gelée) | `api/src/modules/mon-projet-de-vie/parcours.mjs` | ({ dueSoon }) |
| `PF-J1A-0305` | `module:mon-projet-de-vie` | Module Forecast | Spécifique Jambe 1 (Démo · Gelée) | `api/src/modules/mon-projet-de-vie/index.mjs` | N3 · Mon projet de vie |
| `PF-J1A-0306` | `bpm.aRepartir` | Paramètre REG_parameters | Spécifique Jambe 1 (Démo · Gelée) | `api/src/modules/mon-projet-de-vie/metrics.mjs` | À répartir entre les tâches |
| `PF-J1A-0307` | `bpm.charges` | Paramètre REG_parameters | Spécifique Jambe 1 (Démo · Gelée) | `api/src/modules/mon-projet-de-vie/metrics.mjs` | Dépensé |
| `PF-J1A-0308` | `bpm.chargesHorsParts` | Paramètre REG_parameters | Spécifique Jambe 1 (Démo · Gelée) | `api/src/modules/mon-projet-de-vie/metrics.mjs` | Charges hors parts |
| `PF-J1A-0309` | `bpm.chargesPrevues` | Paramètre REG_parameters | Spécifique Jambe 1 (Démo · Gelée) | `api/src/modules/mon-projet-de-vie/metrics.mjs` | Charges prévues (initial) |
| `PF-J1A-0310` | `bpm.chargesProjets` | Paramètre REG_parameters | Spécifique Jambe 1 (Démo · Gelée) | `api/src/modules/mon-projet-de-vie/metrics.mjs` | Projets de la vie · réglé validé |
| `PF-J1A-0311` | `bpm.chargesType` | Paramètre REG_parameters | Spécifique Jambe 1 (Démo · Gelée) | `api/src/modules/mon-projet-de-vie/metrics.mjs` | Charges types par mois |
| `PF-J1A-0312` | `bpm.consommationCharges` | Paramètre REG_parameters | Spécifique Jambe 1 (Démo · Gelée) | `api/src/modules/mon-projet-de-vie/metrics.mjs` | Charges consommées |
| `PF-J1A-0313` | `bpm.ecartResultat` | Paramètre REG_parameters | Spécifique Jambe 1 (Démo · Gelée) | `api/src/modules/mon-projet-de-vie/metrics.mjs` | Écart au budget initial |
| `PF-J1A-0314` | `bpm.engageBudgetVie` | Paramètre REG_parameters | Spécifique Jambe 1 (Démo · Gelée) | `api/src/modules/mon-projet-de-vie/metrics.mjs` | Engagé du budget de vie |
| `PF-J1A-0315` | `bpm.entreesType` | Paramètre REG_parameters | Spécifique Jambe 1 (Démo · Gelée) | `api/src/modules/mon-projet-de-vie/metrics.mjs` | Entrées types par mois |
| `PF-J1A-0316` | `bpm.enveloppes` | Paramètre REG_parameters | Spécifique Jambe 1 (Démo · Gelée) | `api/src/modules/mon-projet-de-vie/metrics.mjs` | Enveloppes attribuées |
| `PF-J1A-0317` | `bpm.enveloppesReservees` | Paramètre REG_parameters | Spécifique Jambe 1 (Démo · Gelée) | `api/src/modules/mon-projet-de-vie/metrics.mjs` | Enveloppes réservées sur le cycle |
| `PF-J1A-0318` | `bpm.nonEngageBudgetVie` | Paramètre REG_parameters | Spécifique Jambe 1 (Démo · Gelée) | `api/src/modules/mon-projet-de-vie/metrics.mjs` | Non engagé du budget de vie |
| `PF-J1A-0319` | `bpm.partsAccordees` | Paramètre REG_parameters | Spécifique Jambe 1 (Démo · Gelée) | `api/src/modules/mon-projet-de-vie/metrics.mjs` | Accordé aux tâches |
| `PF-J1A-0320` | `bpm.patrimoineConstitue` | Paramètre REG_parameters | Spécifique Jambe 1 (Démo · Gelée) | `api/src/modules/mon-projet-de-vie/metrics.mjs` | Point de départ du cycle |
| `PF-J1A-0321` | `bpm.patrimoineDisponible` | Paramètre REG_parameters | Spécifique Jambe 1 (Démo · Gelée) | `api/src/modules/mon-projet-de-vie/metrics.mjs` | Patrimoine à date |
| `PF-J1A-0322` | `bpm.patrimoineFinPeriode` | Paramètre REG_parameters | Spécifique Jambe 1 (Démo · Gelée) | `api/src/modules/mon-projet-de-vie/metrics.mjs` | Patrimoine après la clôture |
| `PF-J1A-0323` | `bpm.payeAvance` | Paramètre REG_parameters | Spécifique Jambe 1 (Démo · Gelée) | `api/src/modules/mon-projet-de-vie/metrics.mjs` | Payé d’avance |
| `PF-J1A-0324` | `bpm.plafondsEngage` | Paramètre REG_parameters | Spécifique Jambe 1 (Démo · Gelée) | `api/src/modules/mon-projet-de-vie/metrics.mjs` | Consommé (payé + à payer) |
| `PF-J1A-0325` | `bpm.plafondsTotal` | Paramètre REG_parameters | Spécifique Jambe 1 (Démo · Gelée) | `api/src/modules/mon-projet-de-vie/metrics.mjs` | Total des plafonds |
| `PF-J1A-0326` | `bpm.prelevementsProjets` | Paramètre REG_parameters | Spécifique Jambe 1 (Démo · Gelée) | `api/src/modules/mon-projet-de-vie/metrics.mjs` | Prélevé par les projets |
| `PF-J1A-0327` | `bpm.progressionObjectif` | Paramètre REG_parameters | Spécifique Jambe 1 (Démo · Gelée) | `api/src/modules/mon-projet-de-vie/metrics.mjs` | Part du patrimoine visé |
| `PF-J1A-0328` | `bpm.recuAvance` | Paramètre REG_parameters | Spécifique Jambe 1 (Démo · Gelée) | `api/src/modules/mon-projet-de-vie/metrics.mjs` | Reçu d’avance |
| `PF-J1A-0329` | `bpm.regleEnveloppes` | Paramètre REG_parameters | Spécifique Jambe 1 (Démo · Gelée) | `api/src/modules/mon-projet-de-vie/metrics.mjs` | Réglé sur les enveloppes |
| `PF-J1A-0330` | `bpm.resteAPayer` | Paramètre REG_parameters | Spécifique Jambe 1 (Démo · Gelée) | `api/src/modules/mon-projet-de-vie/metrics.mjs` | À payer |
| `PF-J1A-0331` | `bpm.resteAPayerProjets` | Paramètre REG_parameters | Spécifique Jambe 1 (Démo · Gelée) | `api/src/modules/mon-projet-de-vie/metrics.mjs` | Projets de la vie · à payer |
| `PF-J1A-0332` | `bpm.resteARecevoir` | Paramètre REG_parameters | Spécifique Jambe 1 (Démo · Gelée) | `api/src/modules/mon-projet-de-vie/metrics.mjs` | À recevoir |
| `PF-J1A-0333` | `bpm.resteARecevoirProjets` | Paramètre REG_parameters | Spécifique Jambe 1 (Démo · Gelée) | `api/src/modules/mon-projet-de-vie/metrics.mjs` | Projets de la vie · à recevoir |
| `PF-J1A-0334` | `bpm.resteBudgetVie` | Paramètre REG_parameters | Spécifique Jambe 1 (Démo · Gelée) | `api/src/modules/mon-projet-de-vie/metrics.mjs` | Reste du budget de vie |
| `PF-J1A-0335` | `bpm.resteObjectif` | Paramètre REG_parameters | Spécifique Jambe 1 (Démo · Gelée) | `api/src/modules/mon-projet-de-vie/metrics.mjs` | Reste à constituer |
| `PF-J1A-0336` | `bpm.resultatPrevu` | Paramètre REG_parameters | Spécifique Jambe 1 (Démo · Gelée) | `api/src/modules/mon-projet-de-vie/metrics.mjs` | Budget initial du cycle |
| `PF-J1A-0337` | `bpm.revenus` | Paramètre REG_parameters | Spécifique Jambe 1 (Démo · Gelée) | `api/src/modules/mon-projet-de-vie/metrics.mjs` | Reçu |
| `PF-J1A-0338` | `bpm.revenusPrevus` | Paramètre REG_parameters | Spécifique Jambe 1 (Démo · Gelée) | `api/src/modules/mon-projet-de-vie/metrics.mjs` | Revenus prévus (initial) |
| `PF-J1A-0339` | `bpm.revenusProjets` | Paramètre REG_parameters | Spécifique Jambe 1 (Démo · Gelée) | `api/src/modules/mon-projet-de-vie/metrics.mjs` | Revenus des tâches de projets |
| `PF-J1A-0340` | `bpm.soldeAttendu` | Paramètre REG_parameters | Spécifique Jambe 1 (Démo · Gelée) | `api/src/modules/mon-projet-de-vie/metrics.mjs` | Solde prévu à la clôture |
| `PF-J1A-0341` | `bpm.soldeAvecAvances` | Paramètre REG_parameters | Spécifique Jambe 1 (Démo · Gelée) | `api/src/modules/mon-projet-de-vie/metrics.mjs` | Solde prévu, avances comprises |
| `PF-J1A-0342` | `bpm.soldeType` | Paramètre REG_parameters | Spécifique Jambe 1 (Démo · Gelée) | `api/src/modules/mon-projet-de-vie/metrics.mjs` | Solde type par mois |
| `PF-J1A-0343` | `bpm.tableauDeBord` | Paramètre REG_parameters | Spécifique Jambe 1 (Démo · Gelée) | `api/src/modules/mon-projet-de-vie/index.mjs` | Sections du tableau de bord |
| `PF-J1A-0344` | `bpm.tauxEpargne` | Paramètre REG_parameters | Spécifique Jambe 1 (Démo · Gelée) | `api/src/modules/mon-projet-de-vie/metrics.mjs` | Taux d’épargne |
| `PF-J1A-0345` | `countsInCycle` | Ré-export façade (P3) | Spécifique Jambe 1 (Démo · Gelée) | `api/src/modules/mon-projet-de-vie/projects.mjs` | Ré-exporté depuis ../budget/api.mjs |
| `PF-J1A-0346` | `drawsOnPatrimoine` | Ré-export façade (P3) | Spécifique Jambe 1 (Démo · Gelée) | `api/src/modules/mon-projet-de-vie/projects.mjs` | Ré-exporté depuis ../budget/api.mjs |
| `PF-J1A-0347` | `fundingSourceOf` | Ré-export façade (P3) | Spécifique Jambe 1 (Démo · Gelée) | `api/src/modules/mon-projet-de-vie/projects.mjs` | Ré-exporté depuis ../budget/api.mjs |
| `PF-J1A-0348` | `inRegime` | Ré-export façade (P3) | Spécifique Jambe 1 (Démo · Gelée) | `api/src/modules/mon-projet-de-vie/projects.mjs` | Ré-exporté depuis ../budget/api.mjs |
| `PF-J1A-0349` | `isValidatedCharge` | Ré-export façade (P3) | Spécifique Jambe 1 (Démo · Gelée) | `api/src/modules/mon-projet-de-vie/projects.mjs` | Ré-exporté depuis ../budget/api.mjs |
| `PF-J1A-0350` | `isValidatedMove` | Ré-export façade (P3) | Spécifique Jambe 1 (Démo · Gelée) | `api/src/modules/mon-projet-de-vie/projects.mjs` | Ré-exporté depuis ../budget/api.mjs |
| `PF-J1A-0351` | `isValidatedRefund` | Ré-export façade (P3) | Spécifique Jambe 1 (Démo · Gelée) | `api/src/modules/mon-projet-de-vie/projects.mjs` | Ré-exporté depuis ../budget/api.mjs |
| `PF-J1A-0352` | `OVERRUN_REASONS` | Ré-export façade (P3) | Spécifique Jambe 1 (Démo · Gelée) | `api/src/modules/mon-projet-de-vie/projects.mjs` | Ré-exporté depuis ../budget/api.mjs |
| `PF-J1A-0353` | `OVERRUN_STATUS` | Ré-export façade (P3) | Spécifique Jambe 1 (Démo · Gelée) | `api/src/modules/mon-projet-de-vie/projects.mjs` | Ré-exporté depuis ../budget/api.mjs |
| `PF-J1A-0354` | `projectMoveCents` | Ré-export façade (P3) | Spécifique Jambe 1 (Démo · Gelée) | `api/src/modules/mon-projet-de-vie/projects.mjs` | Ré-exporté depuis ../budget/api.mjs |
| `PF-J1A-0355` | `GET /api/mon-projet-de-vie/bilans` | Route HTTP | Spécifique Jambe 1 (Démo · Gelée) | `api/src/modules/mon-projet-de-vie/routes.mjs` | Exposée par le module / serveur |
| `PF-J1A-0356` | `GET /api/mon-projet-de-vie/bilans/:periodKey` | Route HTTP | Spécifique Jambe 1 (Démo · Gelée) | `api/src/modules/mon-projet-de-vie/routes.mjs` | Exposée par le module / serveur |
| `PF-J1A-0357` | `GET /api/mon-projet-de-vie/budget-type` | Route HTTP | Spécifique Jambe 1 (Démo · Gelée) | `api/src/modules/mon-projet-de-vie/routes.mjs` | Exposée par le module / serveur |
| `PF-J1A-0358` | `GET /api/mon-projet-de-vie/caps-review` | Route HTTP | Spécifique Jambe 1 (Démo · Gelée) | `api/src/modules/mon-projet-de-vie/routes.mjs` | Exposée par le module / serveur |
| `PF-J1A-0359` | `GET /api/mon-projet-de-vie/centers` | Route HTTP | Spécifique Jambe 1 (Démo · Gelée) | `api/src/modules/mon-projet-de-vie/routes.mjs` | Exposée par le module / serveur |
| `PF-J1A-0360` | `GET /api/mon-projet-de-vie/centers/:ref` | Route HTTP | Spécifique Jambe 1 (Démo · Gelée) | `api/src/modules/mon-projet-de-vie/routes.mjs` | Exposée par le module / serveur |
| `PF-J1A-0361` | `GET /api/mon-projet-de-vie/closing` | Route HTTP | Spécifique Jambe 1 (Démo · Gelée) | `api/src/modules/mon-projet-de-vie/routes.mjs` | Exposée par le module / serveur |
| `PF-J1A-0362` | `GET /api/mon-projet-de-vie/closing/brief` | Route HTTP | Spécifique Jambe 1 (Démo · Gelée) | `api/src/modules/mon-projet-de-vie/routes.mjs` | Exposée par le module / serveur |
| `PF-J1A-0363` | `GET /api/mon-projet-de-vie/closures` | Route HTTP | Spécifique Jambe 1 (Démo · Gelée) | `api/src/modules/mon-projet-de-vie/routes.mjs` | Exposée par le module / serveur |
| `PF-J1A-0364` | `GET /api/mon-projet-de-vie/closures/preview` | Route HTTP | Spécifique Jambe 1 (Démo · Gelée) | `api/src/modules/mon-projet-de-vie/routes.mjs` | Exposée par le module / serveur |
| `PF-J1A-0365` | `GET /api/mon-projet-de-vie/cost-centers` | Route HTTP | Spécifique Jambe 1 (Démo · Gelée) | `api/src/modules/mon-projet-de-vie/routes.mjs` | Exposée par le module / serveur |
| `PF-J1A-0366` | `GET /api/mon-projet-de-vie/cycle/clock` | Route HTTP | Spécifique Jambe 1 (Démo · Gelée) | `api/src/modules/mon-projet-de-vie/routes.mjs` | Exposée par le module / serveur |
| `PF-J1A-0367` | `GET /api/mon-projet-de-vie/dashboard` | Route HTTP | Spécifique Jambe 1 (Démo · Gelée) | `api/src/modules/mon-projet-de-vie/routes.mjs` | Exposée par le module / serveur |
| `PF-J1A-0368` | `GET /api/mon-projet-de-vie/directives` | Route HTTP | Spécifique Jambe 1 (Démo · Gelée) | `api/src/modules/mon-projet-de-vie/routes.mjs` | Exposée par le module / serveur |
| `PF-J1A-0369` | `GET /api/mon-projet-de-vie/due` | Route HTTP | Spécifique Jambe 1 (Démo · Gelée) | `api/src/modules/mon-projet-de-vie/routes.mjs` | Exposée par le module / serveur |
| `PF-J1A-0370` | `GET /api/mon-projet-de-vie/events` | Route HTTP | Spécifique Jambe 1 (Démo · Gelée) | `api/src/modules/mon-projet-de-vie/routes.mjs` | Exposée par le module / serveur |
| `PF-J1A-0371` | `GET /api/mon-projet-de-vie/figures/:key` | Route HTTP | Spécifique Jambe 1 (Démo · Gelée) | `api/src/modules/mon-projet-de-vie/routes.mjs` | Exposée par le module / serveur |
| `PF-J1A-0372` | `GET /api/mon-projet-de-vie/financial-outlook` | Route HTTP | Spécifique Jambe 1 (Démo · Gelée) | `api/src/modules/mon-projet-de-vie/routes.mjs` | Exposée par le module / serveur |
| `PF-J1A-0373` | `GET /api/mon-projet-de-vie/goals` | Route HTTP | Spécifique Jambe 1 (Démo · Gelée) | `api/src/modules/mon-projet-de-vie/routes.mjs` | Exposée par le module / serveur |
| `PF-J1A-0374` | `GET /api/mon-projet-de-vie/history` | Route HTTP | Spécifique Jambe 1 (Démo · Gelée) | `api/src/modules/mon-projet-de-vie/routes.mjs` | Exposée par le module / serveur |
| `PF-J1A-0375` | `GET /api/mon-projet-de-vie/impact` | Route HTTP | Spécifique Jambe 1 (Démo · Gelée) | `api/src/modules/mon-projet-de-vie/routes.mjs` | Exposée par le module / serveur |
| `PF-J1A-0376` | `GET /api/mon-projet-de-vie/incomes` | Route HTTP | Spécifique Jambe 1 (Démo · Gelée) | `api/src/modules/mon-projet-de-vie/routes.mjs` | Exposée par le module / serveur |
| `PF-J1A-0377` | `GET /api/mon-projet-de-vie/life-management` | Route HTTP | Spécifique Jambe 1 (Démo · Gelée) | `api/src/modules/mon-projet-de-vie/routes.mjs` | Exposée par le module / serveur |
| `PF-J1A-0378` | `GET /api/mon-projet-de-vie/life-projects` | Route HTTP | Spécifique Jambe 1 (Démo · Gelée) | `api/src/modules/mon-projet-de-vie/routes.mjs` | Exposée par le module / serveur |
| `PF-J1A-0379` | `GET /api/mon-projet-de-vie/lines/:id` | Route HTTP | Spécifique Jambe 1 (Démo · Gelée) | `api/src/modules/mon-projet-de-vie/routes.mjs` | Exposée par le module / serveur |
| `PF-J1A-0380` | `GET /api/mon-projet-de-vie/meteo` | Route HTTP | Spécifique Jambe 1 (Démo · Gelée) | `api/src/modules/mon-projet-de-vie/routes.mjs` | Exposée par le module / serveur |
| `PF-J1A-0381` | `GET /api/mon-projet-de-vie/patrimoine/assets` | Route HTTP | Spécifique Jambe 1 (Démo · Gelée) | `api/src/modules/mon-projet-de-vie/routes.mjs` | Exposée par le module / serveur |
| `PF-J1A-0382` | `GET /api/mon-projet-de-vie/patrimoine/assets/:id` | Route HTTP | Spécifique Jambe 1 (Démo · Gelée) | `api/src/modules/mon-projet-de-vie/routes.mjs` | Exposée par le module / serveur |
| `PF-J1A-0383` | `GET /api/mon-projet-de-vie/patrimoine/detail` | Route HTTP | Spécifique Jambe 1 (Démo · Gelée) | `api/src/modules/mon-projet-de-vie/routes.mjs` | Exposée par le module / serveur |
| `PF-J1A-0384` | `GET /api/mon-projet-de-vie/periods` | Route HTTP | Spécifique Jambe 1 (Démo · Gelée) | `api/src/modules/mon-projet-de-vie/routes.mjs` | Exposée par le module / serveur |
| `PF-J1A-0385` | `GET /api/mon-projet-de-vie/periods/by-date` | Route HTTP | Spécifique Jambe 1 (Démo · Gelée) | `api/src/modules/mon-projet-de-vie/routes.mjs` | Exposée par le module / serveur |
| `PF-J1A-0386` | `GET /api/mon-projet-de-vie/preparation` | Route HTTP | Spécifique Jambe 1 (Démo · Gelée) | `api/src/modules/mon-projet-de-vie/routes.mjs` | Exposée par le module / serveur |
| `PF-J1A-0387` | `GET /api/mon-projet-de-vie/project-flows` | Route HTTP | Spécifique Jambe 1 (Démo · Gelée) | `api/src/modules/mon-projet-de-vie/routes.mjs` | Exposée par le module / serveur |
| `PF-J1A-0388` | `GET /api/mon-projet-de-vie/projection` | Route HTTP | Spécifique Jambe 1 (Démo · Gelée) | `api/src/modules/mon-projet-de-vie/routes.mjs` | Exposée par le module / serveur |
| `PF-J1A-0389` | `GET /api/mon-projet-de-vie/projects` | Route HTTP | Spécifique Jambe 1 (Démo · Gelée) | `api/src/modules/mon-projet-de-vie/routes.mjs` | Exposée par le module / serveur |
| `PF-J1A-0390` | `GET /api/mon-projet-de-vie/projects/:id` | Route HTTP | Spécifique Jambe 1 (Démo · Gelée) | `api/src/modules/mon-projet-de-vie/routes.mjs` | Exposée par le module / serveur |
| `PF-J1A-0391` | `GET /api/mon-projet-de-vie/recurrences` | Route HTTP | Spécifique Jambe 1 (Démo · Gelée) | `api/src/modules/mon-projet-de-vie/routes.mjs` | Exposée par le module / serveur |
| `PF-J1A-0392` | `GET /api/mon-projet-de-vie/register` | Route HTTP | Spécifique Jambe 1 (Démo · Gelée) | `api/src/modules/mon-projet-de-vie/routes.mjs` | Exposée par le module / serveur |
| `PF-J1A-0393` | `GET /api/mon-projet-de-vie/reglements-par-cycle` | Route HTTP | Spécifique Jambe 1 (Démo · Gelée) | `api/src/modules/mon-projet-de-vie/routes.mjs` | Exposée par le module / serveur |
| `PF-J1A-0394` | `GET /api/mon-projet-de-vie/setup` | Route HTTP | Spécifique Jambe 1 (Démo · Gelée) | `api/src/modules/mon-projet-de-vie/routes.mjs` | Exposée par le module / serveur |
| `PF-J1A-0395` | `GET /api/mon-projet-de-vie/spending-caps` | Route HTTP | Spécifique Jambe 1 (Démo · Gelée) | `api/src/modules/mon-projet-de-vie/routes.mjs` | Exposée par le module / serveur |
| `PF-J1A-0396` | `GET /api/mon-projet-de-vie/summary` | Route HTTP | Spécifique Jambe 1 (Démo · Gelée) | `api/src/modules/mon-projet-de-vie/routes.mjs` | Exposée par le module / serveur |
| `PF-J1A-0397` | `GET /api/mon-projet-de-vie/tasks` | Route HTTP | Spécifique Jambe 1 (Démo · Gelée) | `api/src/modules/mon-projet-de-vie/routes.mjs` | Exposée par le module / serveur |
| `PF-J1A-0398` | `POST /api/mon-projet-de-vie/caps/preview` | Route HTTP | Spécifique Jambe 1 (Démo · Gelée) | `api/src/modules/mon-projet-de-vie/routes.mjs` | Exposée par le module / serveur |
| `PF-J1A-0399` | `POST /api/mon-projet-de-vie/closing/decisions` | Route HTTP | Spécifique Jambe 1 (Démo · Gelée) | `api/src/modules/mon-projet-de-vie/routes.mjs` | Exposée par le module / serveur |
| `PF-J1A-0400` | `POST /api/mon-projet-de-vie/closing/finalize` | Route HTTP | Spécifique Jambe 1 (Démo · Gelée) | `api/src/modules/mon-projet-de-vie/routes.mjs` | Exposée par le module / serveur |
| `PF-J1A-0401` | `POST /api/mon-projet-de-vie/closures` | Route HTTP | Spécifique Jambe 1 (Démo · Gelée) | `api/src/modules/mon-projet-de-vie/routes.mjs` | Exposée par le module / serveur |
| `PF-J1A-0402` | `POST /api/mon-projet-de-vie/cost-centers` | Route HTTP | Spécifique Jambe 1 (Démo · Gelée) | `api/src/modules/mon-projet-de-vie/routes.mjs` | Exposée par le module / serveur |
| `PF-J1A-0403` | `POST /api/mon-projet-de-vie/cycle/open` | Route HTTP | Spécifique Jambe 1 (Démo · Gelée) | `api/src/modules/mon-projet-de-vie/routes.mjs` | Exposée par le module / serveur |
| `PF-J1A-0404` | `POST /api/mon-projet-de-vie/goals` | Route HTTP | Spécifique Jambe 1 (Démo · Gelée) | `api/src/modules/mon-projet-de-vie/routes.mjs` | Exposée par le module / serveur |
| `PF-J1A-0405` | `POST /api/mon-projet-de-vie/goals/:id/remove` | Route HTTP | Spécifique Jambe 1 (Démo · Gelée) | `api/src/modules/mon-projet-de-vie/routes.mjs` | Exposée par le module / serveur |
| `PF-J1A-0406` | `POST /api/mon-projet-de-vie/life-projects` | Route HTTP | Spécifique Jambe 1 (Démo · Gelée) | `api/src/modules/mon-projet-de-vie/routes.mjs` | Exposée par le module / serveur |
| `PF-J1A-0407` | `POST /api/mon-projet-de-vie/operations` | Route HTTP | Spécifique Jambe 1 (Démo · Gelée) | `api/src/modules/mon-projet-de-vie/routes.mjs` | Exposée par le module / serveur |
| `PF-J1A-0408` | `POST /api/mon-projet-de-vie/operations/:id/cancel` | Route HTTP | Spécifique Jambe 1 (Démo · Gelée) | `api/src/modules/mon-projet-de-vie/routes.mjs` | Exposée par le module / serveur |
| `PF-J1A-0409` | `POST /api/mon-projet-de-vie/operations/:id/cancel-realization` | Route HTTP | Spécifique Jambe 1 (Démo · Gelée) | `api/src/modules/mon-projet-de-vie/routes.mjs` | Exposée par le module / serveur |
| `PF-J1A-0410` | `POST /api/mon-projet-de-vie/operations/:id/realize` | Route HTTP | Spécifique Jambe 1 (Démo · Gelée) | `api/src/modules/mon-projet-de-vie/routes.mjs` | Exposée par le module / serveur |
| `PF-J1A-0411` | `POST /api/mon-projet-de-vie/operations/import` | Route HTTP | Spécifique Jambe 1 (Démo · Gelée) | `api/src/modules/mon-projet-de-vie/routes.mjs` | Exposée par le module / serveur |
| `PF-J1A-0412` | `POST /api/mon-projet-de-vie/operations/import/preview` | Route HTTP | Spécifique Jambe 1 (Démo · Gelée) | `api/src/modules/mon-projet-de-vie/routes.mjs` | Exposée par le module / serveur |
| `PF-J1A-0413` | `POST /api/mon-projet-de-vie/operations/preview` | Route HTTP | Spécifique Jambe 1 (Démo · Gelée) | `api/src/modules/mon-projet-de-vie/routes.mjs` | Exposée par le module / serveur |
| `PF-J1A-0414` | `POST /api/mon-projet-de-vie/overruns/:id/decision` | Route HTTP | Spécifique Jambe 1 (Démo · Gelée) | `api/src/modules/mon-projet-de-vie/routes.mjs` | Exposée par le module / serveur |
| `PF-J1A-0415` | `POST /api/mon-projet-de-vie/overruns/bill` | Route HTTP | Spécifique Jambe 1 (Démo · Gelée) | `api/src/modules/mon-projet-de-vie/routes.mjs` | Exposée par le module / serveur |
| `PF-J1A-0416` | `POST /api/mon-projet-de-vie/patrimoine/assets` | Route HTTP | Spécifique Jambe 1 (Démo · Gelée) | `api/src/modules/mon-projet-de-vie/routes.mjs` | Exposée par le module / serveur |
| `PF-J1A-0417` | `POST /api/mon-projet-de-vie/patrimoine/assets/:id/dispose` | Route HTTP | Spécifique Jambe 1 (Démo · Gelée) | `api/src/modules/mon-projet-de-vie/routes.mjs` | Exposée par le module / serveur |
| `PF-J1A-0418` | `POST /api/mon-projet-de-vie/patrimoine/assets/:id/revalue` | Route HTTP | Spécifique Jambe 1 (Démo · Gelée) | `api/src/modules/mon-projet-de-vie/routes.mjs` | Exposée par le module / serveur |
| `PF-J1A-0419` | `POST /api/mon-projet-de-vie/prepare` | Route HTTP | Spécifique Jambe 1 (Démo · Gelée) | `api/src/modules/mon-projet-de-vie/routes.mjs` | Exposée par le module / serveur |
| `PF-J1A-0420` | `POST /api/mon-projet-de-vie/project-budgets/:id/abandon` | Route HTTP | Spécifique Jambe 1 (Démo · Gelée) | `api/src/modules/mon-projet-de-vie/routes.mjs` | Exposée par le module / serveur |
| `PF-J1A-0421` | `POST /api/mon-projet-de-vie/project-budgets/:id/overruns` | Route HTTP | Spécifique Jambe 1 (Démo · Gelée) | `api/src/modules/mon-projet-de-vie/routes.mjs` | Exposée par le module / serveur |
| `PF-J1A-0422` | `POST /api/mon-projet-de-vie/project-budgets/:id/requests/:taskId` | Route HTTP | Spécifique Jambe 1 (Démo · Gelée) | `api/src/modules/mon-projet-de-vie/routes.mjs` | Exposée par le module / serveur |
| `PF-J1A-0423` | `POST /api/mon-projet-de-vie/project-budgets/:id/resume` | Route HTTP | Spécifique Jambe 1 (Démo · Gelée) | `api/src/modules/mon-projet-de-vie/routes.mjs` | Exposée par le module / serveur |
| `PF-J1A-0424` | `POST /api/mon-projet-de-vie/project-budgets/:id/shares/:taskId/release` | Route HTTP | Spécifique Jambe 1 (Démo · Gelée) | `api/src/modules/mon-projet-de-vie/routes.mjs` | Exposée par le module / serveur |
| `PF-J1A-0425` | `POST /api/mon-projet-de-vie/projects` | Route HTTP | Spécifique Jambe 1 (Démo · Gelée) | `api/src/modules/mon-projet-de-vie/routes.mjs` | Exposée par le module / serveur |
| `PF-J1A-0426` | `POST /api/mon-projet-de-vie/projects/adopt` | Route HTTP | Spécifique Jambe 1 (Démo · Gelée) | `api/src/modules/mon-projet-de-vie/routes.mjs` | Exposée par le module / serveur |
| `PF-J1A-0427` | `POST /api/mon-projet-de-vie/recurrences/:id/cancel` | Route HTTP | Spécifique Jambe 1 (Démo · Gelée) | `api/src/modules/mon-projet-de-vie/routes.mjs` | Exposée par le module / serveur |
| `PF-J1A-0428` | `POST /api/mon-projet-de-vie/recurrences/:id/restore` | Route HTTP | Spécifique Jambe 1 (Démo · Gelée) | `api/src/modules/mon-projet-de-vie/routes.mjs` | Exposée par le module / serveur |
| `PF-J1A-0429` | `POST /api/mon-projet-de-vie/recurrences/:id/settle` | Route HTTP | Spécifique Jambe 1 (Démo · Gelée) | `api/src/modules/mon-projet-de-vie/routes.mjs` | Exposée par le module / serveur |
| `PF-J1A-0430` | `POST /api/mon-projet-de-vie/recurrences/:id/skip` | Route HTTP | Spécifique Jambe 1 (Démo · Gelée) | `api/src/modules/mon-projet-de-vie/routes.mjs` | Exposée par le module / serveur |
| `PF-J1A-0431` | `POST /api/mon-projet-de-vie/setup` | Route HTTP | Spécifique Jambe 1 (Démo · Gelée) | `api/src/modules/mon-projet-de-vie/routes.mjs` | Exposée par le module / serveur |
| `PF-J1A-0432` | `POST /api/mon-projet-de-vie/task-budget-requests/:id/decision` | Route HTTP | Spécifique Jambe 1 (Démo · Gelée) | `api/src/modules/mon-projet-de-vie/routes.mjs` | Exposée par le module / serveur |
| `PF-J1A-0433` | `POST /api/mon-projet-de-vie/tasks` | Route HTTP | Spécifique Jambe 1 (Démo · Gelée) | `api/src/modules/mon-projet-de-vie/routes.mjs` | Exposée par le module / serveur |
| `PF-J1A-0434` | `PUT /api/mon-projet-de-vie/caps` | Route HTTP | Spécifique Jambe 1 (Démo · Gelée) | `api/src/modules/mon-projet-de-vie/routes.mjs` | Exposée par le module / serveur |
| `PF-J1A-0435` | `PUT /api/mon-projet-de-vie/cycle` | Route HTTP | Spécifique Jambe 1 (Démo · Gelée) | `api/src/modules/mon-projet-de-vie/routes.mjs` | Exposée par le module / serveur |
| `PF-J1A-0436` | `PUT /api/mon-projet-de-vie/goals/:id` | Route HTTP | Spécifique Jambe 1 (Démo · Gelée) | `api/src/modules/mon-projet-de-vie/routes.mjs` | Exposée par le module / serveur |
| `PF-J1A-0437` | `PUT /api/mon-projet-de-vie/operations/:id` | Route HTTP | Spécifique Jambe 1 (Démo · Gelée) | `api/src/modules/mon-projet-de-vie/routes.mjs` | Exposée par le module / serveur |
| `PF-J1A-0438` | `PUT /api/mon-projet-de-vie/patrimoine` | Route HTTP | Spécifique Jambe 1 (Démo · Gelée) | `api/src/modules/mon-projet-de-vie/routes.mjs` | Exposée par le module / serveur |
| `PF-J1A-0439` | `PUT /api/mon-projet-de-vie/patrimoine/assets/:id` | Route HTTP | Spécifique Jambe 1 (Démo · Gelée) | `api/src/modules/mon-projet-de-vie/routes.mjs` | Exposée par le module / serveur |
| `PF-J1A-0440` | `PUT /api/mon-projet-de-vie/project-budgets/:id/allocation` | Route HTTP | Spécifique Jambe 1 (Démo · Gelée) | `api/src/modules/mon-projet-de-vie/routes.mjs` | Exposée par le module / serveur |
| `PF-J1A-0441` | `PUT /api/mon-projet-de-vie/project-budgets/:id/returns/:taskId` | Route HTTP | Spécifique Jambe 1 (Démo · Gelée) | `api/src/modules/mon-projet-de-vie/routes.mjs` | Exposée par le module / serveur |
| `PF-J1A-0442` | `PUT /api/mon-projet-de-vie/project-budgets/:id/shares/:taskId` | Route HTTP | Spécifique Jambe 1 (Démo · Gelée) | `api/src/modules/mon-projet-de-vie/routes.mjs` | Exposée par le module / serveur |
| `PF-J1A-0443` | `PUT /api/mon-projet-de-vie/project-budgets/:id/task-cost` | Route HTTP | Spécifique Jambe 1 (Démo · Gelée) | `api/src/modules/mon-projet-de-vie/routes.mjs` | Exposée par le module / serveur |
| `PF-J1A-0444` | `PUT /api/mon-projet-de-vie/recurrences/:id` | Route HTTP | Spécifique Jambe 1 (Démo · Gelée) | `api/src/modules/mon-projet-de-vie/routes.mjs` | Exposée par le module / serveur |
| `PF-J1A-0445` | `PUT /api/mon-projet-de-vie/vision` | Route HTTP | Spécifique Jambe 1 (Démo · Gelée) | `api/src/modules/mon-projet-de-vie/routes.mjs` | Exposée par le module / serveur |
| `PF-J1A-0446` | `metricContext` | Service métier (setup) | Spécifique Jambe 1 (Démo · Gelée) | `api/src/modules/mon-projet-de-vie/index.mjs` | (state, userId, options) |

### 3.2 App N3 `mon-projet-de-vie` — Front-Office Angular (Cadre, Tampon, Parcours, Pages) (933)

| Clé Pivot | Nom de l’objet / fonction | Nature | Portée & Réutilisation | Fichier code / SQL | Signature / Rôle |
| :--- | :--- | :--- | :--- | :--- | :--- |
| `PF-J1A-0447` | `MpvBudgetController` | Classe TypeScript | Spécifique Jambe 1 (Démo · Gelée) | `web/src/app/mon-projet-de-vie/pages/preparer/mpv-budget.controller.ts` | Mon projet de vie › Préparer le cycle › Budget récurrent : copie de la vue « Budget type » ('life-budget') de la gestion du projet de … |
| `PF-J1A-0448` | `MpvCadreController` | Classe TypeScript | Spécifique Jambe 1 (Démo · Gelée) | `web/src/app/mon-projet-de-vie/cadre/mpv-cadre.controller.ts` | Cadre commun des pages de Mon projet de vie : - le bandeau du parcours : Mon quotidien, puis les cinq étapes du cycle, l'étape ouverte… |
| `PF-J1A-0449` | `MpvCycleReglagesController` | Classe TypeScript | Spécifique Jambe 1 (Démo · Gelée) | `web/src/app/mon-projet-de-vie/pages/cloturer/mpv-cycle-reglages.controller.ts` | Mon projet de vie, étape 4 « Clôturer le cycle » › Réglages du cycle : copie de la vue « cycle » des réglages de BPM (bpm/settings.*, … |
| `PF-J1A-0450` | `MpvObjectifsDatesController` | Classe TypeScript | Spécifique Jambe 1 (Démo · Gelée) | `web/src/app/mon-projet-de-vie/pages/patrimoine/mpv-objectifs-dates.controller.ts` | Objectifs datés (étape 5 du parcours) : copie de l'écran BPM « Patrimoine et objectifs » ('bpm/objectives'), réduite au suivi des obje… |
| `PF-J1A-0451` | `MpvPostesController` | Classe TypeScript | Spécifique Jambe 1 (Démo · Gelée) | `web/src/app/mon-projet-de-vie/pages/vivre/mpv-postes.controller.ts` | Mouvements › Postes et sources. Le catalogue reste indépendant du cycle. La liste des postes (standard puis personnels) et l'ajout d'u… |
| `PF-J1A-0452` | `MpvPrevisionsController` | Classe TypeScript | Spécifique Jambe 1 (Démo · Gelée) | `web/src/app/mon-projet-de-vie/pages/quotidien/mpv-previsions.controller.ts` | Météo et prévisions : ce qui demande attention aujourd'hui, ce que donneront les prochains cycles et ce que l'épargne demande. Trois l… |
| `PF-J1A-0453` | `MpvQuotidienController` | Classe TypeScript | Spécifique Jambe 1 (Démo · Gelée) | `web/src/app/mon-projet-de-vie/pages/quotidien/mpv-quotidien.controller.ts` | Mon quotidien : la page principale de Mon projet de vie. Tout le parcours en part et y revient. 1. Où j'en suis : le cycle lu (ID, dat… |
| `PF-J1A-0454` | `ProjectEnvelope` | Classe TypeScript | Spécifique Jambe 1 (Démo · Gelée) | `web/src/app/mon-projet-de-vie/projets/project-envelope.ts` | — |
| `PF-J1A-0455` | `ProjectReveal` | Classe TypeScript | Spécifique Jambe 1 (Démo · Gelée) | `web/src/app/mon-projet-de-vie/projets/project-reveal.ts` | À construire dans un contexte d'injection (champ d'un composant). |
| `PF-J1A-0456` | `ProjectSelection` | Classe TypeScript | Spécifique Jambe 1 (Démo · Gelée) | `web/src/app/mon-projet-de-vie/projets/project-selection.ts` | À construire dans un contexte d'injection (champ d'un composant) : 'etatRequeteUrl' lit la route. |
| `PF-J1A-0457` | `ProjectTaskCommands` | Classe TypeScript | Spécifique Jambe 1 (Démo · Gelée) | `web/src/app/mon-projet-de-vie/projets/project-task-commands.ts` | — |
| `PF-J1A-0458` | `ProjectTaskFunding` | Classe TypeScript | Spécifique Jambe 1 (Démo · Gelée) | `web/src/app/mon-projet-de-vie/projets/project-task-funding.ts` | — |
| `PF-J1A-0459` | `ProjectTaskWindow` | Classe TypeScript | Spécifique Jambe 1 (Démo · Gelée) | `web/src/app/mon-projet-de-vie/projets/project-task-window.ts` | À construire dans un contexte d'injection (champ d'un composant) : 'etatRequeteUrl' lit la route. |
| `PF-J1A-0460` | `ProjectWindows` | Classe TypeScript | Spécifique Jambe 1 (Démo · Gelée) | `web/src/app/mon-projet-de-vie/projets/project-windows.ts` | À construire dans un contexte d'injection (champ d'un composant) : 'etatRequeteUrl' lit la route. |
| `PF-J1A-0461` | `ProjectWriteFlow` | Classe TypeScript | Spécifique Jambe 1 (Démo · Gelée) | `web/src/app/mon-projet-de-vie/projets/project-write-flow.ts` | — |
| `PF-J1A-0462` | `Settlement` | Classe TypeScript | Spécifique Jambe 1 (Démo · Gelée) | `web/src/app/mon-projet-de-vie/ui/settlement.ts` | Règlement d'une échéance, commun à la ligne rapide et à la fiche détaillée (audit ARCH-02) : même vérification des plafonds, même conf… |
| `PF-J1A-0463` | `BpmActBudgetType` | Composant Angular | Spécifique Jambe 1 (Démo · Gelée) | `web/src/app/mon-projet-de-vie/vues/act-budget-type.ts` | selector="bpm-act-budget-type" — — |
| `PF-J1A-0464` | `BpmActBudgetTypeRead` | Composant Angular | Spécifique Jambe 1 (Démo · Gelée) | `web/src/app/mon-projet-de-vie/vues/act-budget-type-read.ts` | selector="bpm-act-budget-type-read" — — |
| `PF-J1A-0465` | `BpmBankImportDialog` | Composant Angular | Spécifique Jambe 1 (Démo · Gelée) | `web/src/app/mon-projet-de-vie/ui/bank-import-dialog.ts` | selector="bpm-bank-import-dialog" — — |
| `PF-J1A-0466` | `BpmBilansPage` | Composant Angular | Spécifique Jambe 1 (Démo · Gelée) | `web/src/app/mon-projet-de-vie/vie/bilans.page.ts` | selector="bpm-bilans-page" — — |
| `PF-J1A-0467` | `BpmBudgetMeterComponent` | Composant Angular | Spécifique Jambe 1 (Démo · Gelée) | `web/src/app/mon-projet-de-vie/projets/project-parts.ts` | selector="bpm-budget-meter" — — |
| `PF-J1A-0468` | `BpmBudgetStateComponent` | Composant Angular | Spécifique Jambe 1 (Démo · Gelée) | `web/src/app/mon-projet-de-vie/projets/project-parts.ts` | selector="bpm-budget-state" — — |
| `PF-J1A-0469` | `BpmCapChart` | Composant Angular | Spécifique Jambe 1 (Démo · Gelée) | `web/src/app/mon-projet-de-vie/ui/charts.ts` | selector="bpm-cap-chart" — — |
| `PF-J1A-0470` | `BpmCapDialog` | Composant Angular | Spécifique Jambe 1 (Démo · Gelée) | `web/src/app/mon-projet-de-vie/ui/cap-dialog.ts` | selector="bpm-cap-dialog" — — |
| `PF-J1A-0471` | `BpmCapGauge` | Composant Angular | Spécifique Jambe 1 (Démo · Gelée) | `web/src/app/mon-projet-de-vie/ui/caps.ts` | selector="bpm-cap-gauge" — — |
| `PF-J1A-0472` | `BpmCapsPage` | Composant Angular | Spécifique Jambe 1 (Démo · Gelée) | `web/src/app/mon-projet-de-vie/vues/caps.ts` | selector="app-bpm-caps-page" — — |
| `PF-J1A-0473` | `BpmCenterPage` | Composant Angular | Spécifique Jambe 1 (Démo · Gelée) | `web/src/app/mon-projet-de-vie/vues/center.ts` | selector="bpm-page-center" — — |
| `PF-J1A-0474` | `BpmClosingBoxes` | Composant Angular | Spécifique Jambe 1 (Démo · Gelée) | `web/src/app/mon-projet-de-vie/vie/closing-kit.ts` | selector="bpm-closing-boxes" — — |
| `PF-J1A-0475` | `BpmClosingCap` | Composant Angular | Spécifique Jambe 1 (Démo · Gelée) | `web/src/app/mon-projet-de-vie/vie/closing-dialogs.ts` | selector="bpm-closing-cap" — — |
| `PF-J1A-0476` | `BpmClosingDecision` | Composant Angular | Spécifique Jambe 1 (Démo · Gelée) | `web/src/app/mon-projet-de-vie/vie/closing-dialogs.ts` | selector="bpm-closing-decision" — — |
| `PF-J1A-0477` | `BpmClosingJournal` | Composant Angular | Spécifique Jambe 1 (Démo · Gelée) | `web/src/app/mon-projet-de-vie/vie/closing-journal.ts` | selector="bpm-closing-journal" — — |
| `PF-J1A-0478` | `BpmClosingPage` | Composant Angular | Spécifique Jambe 1 (Démo · Gelée) | `web/src/app/mon-projet-de-vie/vie/closing.page.ts` | selector="app-bpm-closing-page" — — |
| `PF-J1A-0479` | `BpmClosingResolution` | Composant Angular | Spécifique Jambe 1 (Démo · Gelée) | `web/src/app/mon-projet-de-vie/vie/closing-resolution.ts` | selector="bpm-closing-resolution" — — |
| `PF-J1A-0480` | `BpmClosingTable` | Composant Angular | Spécifique Jambe 1 (Démo · Gelée) | `web/src/app/mon-projet-de-vie/vie/closing-kit.ts` | selector="bpm-closing-table" — — |
| `PF-J1A-0481` | `BpmCompass` | Composant Angular | Spécifique Jambe 1 (Démo · Gelée) | `web/src/app/mon-projet-de-vie/ui/compass.ts` | selector="bpm-compass" — — |
| `PF-J1A-0482` | `BpmCycleSetup` | Composant Angular | Spécifique Jambe 1 (Démo · Gelée) | `web/src/app/mon-projet-de-vie/ui/state.ts` | selector="bpm-cycle-setup" — — |
| `PF-J1A-0483` | `BpmEntryFlow` | Composant Angular | Spécifique Jambe 1 (Démo · Gelée) | `web/src/app/mon-projet-de-vie/ui/entry-flow.ts` | selector="bpm-entry-flow" — — |
| `PF-J1A-0484` | `BpmEnvelopeDialog` | Composant Angular | Spécifique Jambe 1 (Démo · Gelée) | `web/src/app/mon-projet-de-vie/projets/funding-dialogs.ts` | selector="bpm-envelope-dialog" — — |
| `PF-J1A-0485` | `BpmExpenseFilters` | Composant Angular | Spécifique Jambe 1 (Démo · Gelée) | `web/src/app/mon-projet-de-vie/vues/expense-filters.ts` | selector="bpm-expense-filters" — — |
| `PF-J1A-0486` | `BpmExpensesPage` | Composant Angular | Spécifique Jambe 1 (Démo · Gelée) | `web/src/app/mon-projet-de-vie/vues/expenses.ts` | selector="bpm-page-expenses" — — |
| `PF-J1A-0487` | `BpmExpenseSynthesis` | Composant Angular | Spécifique Jambe 1 (Démo · Gelée) | `web/src/app/mon-projet-de-vie/vues/expense-synthesis.ts` | selector="section[bpmExpenseSynthesis]" — — |
| `PF-J1A-0488` | `BpmFigureEntree` | Composant Angular | Spécifique Jambe 1 (Démo · Gelée) | `web/src/app/mon-projet-de-vie/ui/figure-entree.ts` | selector="li[bpmFigureEntree]" — — |
| `PF-J1A-0489` | `BpmFigureTrace` | Composant Angular | Spécifique Jambe 1 (Démo · Gelée) | `web/src/app/mon-projet-de-vie/ui/figure-trace.ts` | selector="bpm-figure-trace" — — |
| `PF-J1A-0490` | `BpmFormActions` | Composant Angular | Spécifique Jambe 1 (Démo · Gelée) | `web/src/app/mon-projet-de-vie/ui/form-actions.ts` | selector="bpm-form-actions" — — |
| `PF-J1A-0491` | `BpmGoalEditor` | Composant Angular | Spécifique Jambe 1 (Démo · Gelée) | `web/src/app/mon-projet-de-vie/vues/vision-goal-editor.ts` | selector="bpm-goal-editor" — — |
| `PF-J1A-0492` | `BpmLifeFundingComponent` | Composant Angular | Spécifique Jambe 1 (Démo · Gelée) | `web/src/app/mon-projet-de-vie/vie/life-funding.ts` | selector="bpm-life-funding" — — |
| `PF-J1A-0493` | `BpmLifeProjectCockpit` | Composant Angular | Spécifique Jambe 1 (Démo · Gelée) | `web/src/app/mon-projet-de-vie/projets/life-project-cockpit.ts` | selector="bpm-life-project-cockpit" — — |
| `PF-J1A-0494` | `BpmLineDetail` | Composant Angular | Spécifique Jambe 1 (Démo · Gelée) | `web/src/app/mon-projet-de-vie/ui/line-detail.ts` | selector="bpm-line-detail" — — |
| `PF-J1A-0495` | `BpmLineDetailHistory` | Composant Angular | Spécifique Jambe 1 (Démo · Gelée) | `web/src/app/mon-projet-de-vie/ui/line-detail-history.ts` | selector="bpm-line-detail-history" — — |
| `PF-J1A-0496` | `BpmModal` | Composant Angular | Spécifique Jambe 1 (Démo · Gelée) | `web/src/app/mon-projet-de-vie/ui/modal.ts` | selector="bpm-modal" — — |
| `PF-J1A-0497` | `BpmObjectifPage` | Composant Angular | Spécifique Jambe 1 (Démo · Gelée) | `web/src/app/mon-projet-de-vie/vues/objectif.page.ts` | selector="bpm-objectif-page" — — |
| `PF-J1A-0498` | `BpmOperationEditor` | Composant Angular | Spécifique Jambe 1 (Démo · Gelée) | `web/src/app/mon-projet-de-vie/ui/operation-editor.ts` | selector="bpm-operation-editor" — — |
| `PF-J1A-0499` | `BpmOverrunRequestComponent` | Composant Angular | Spécifique Jambe 1 (Démo · Gelée) | `web/src/app/mon-projet-de-vie/projets/project-parts.ts` | selector="bpm-overrun-request" — — |
| `PF-J1A-0500` | `BpmPageFrame` | Composant Angular | Spécifique Jambe 1 (Démo · Gelée) | `web/src/app/mon-projet-de-vie/ui/page-frame.ts` | selector="bpm-page" — — |
| `PF-J1A-0501` | `BpmPatrimoineAssetsPanel` | Composant Angular | Spécifique Jambe 1 (Démo · Gelée) | `web/src/app/mon-projet-de-vie/vues/patrimoine-assets-panel.ts` | selector="bpm-patrimoine-assets-panel" — — |
| `PF-J1A-0502` | `BpmPatrimoineOverviewPage` | Composant Angular | Spécifique Jambe 1 (Démo · Gelée) | `web/src/app/mon-projet-de-vie/vues/patrimoine-overview.page.ts` | selector="bpm-patrimoine-overview" — — |
| `PF-J1A-0503` | `BpmPostingImpact` | Composant Angular | Spécifique Jambe 1 (Démo · Gelée) | `web/src/app/mon-projet-de-vie/ui/posting-impact.ts` | selector="bpm-posting-impact" — — |
| `PF-J1A-0504` | `BpmProfilePicker` | Composant Angular | Spécifique Jambe 1 (Démo · Gelée) | `web/src/app/mon-projet-de-vie/ui/profile-picker.ts` | selector="bpm-profile-picker" — — |
| `PF-J1A-0505` | `BpmProjectAbandonPanel` | Composant Angular | Spécifique Jambe 1 (Démo · Gelée) | `web/src/app/mon-projet-de-vie/projets/project-abandon-panel.ts` | selector="bpm-project-abandon-panel" — — |
| `PF-J1A-0506` | `BpmProjectBanner` | Composant Angular | Spécifique Jambe 1 (Démo · Gelée) | `web/src/app/mon-projet-de-vie/projets/project-banner.ts` | selector="bpm-project-banner" — — |
| `PF-J1A-0507` | `BpmProjectChargeList` | Composant Angular | Spécifique Jambe 1 (Démo · Gelée) | `web/src/app/mon-projet-de-vie/projets/project-charge-list.ts` | selector="bpm-project-charge-list" — — |
| `PF-J1A-0508` | `BpmProjectEditor` | Composant Angular | Spécifique Jambe 1 (Démo · Gelée) | `web/src/app/mon-projet-de-vie/projets/project-editors.ts` | selector="bpm-project-editor" — — |
| `PF-J1A-0509` | `BpmProjectEnvelopeForm` | Composant Angular | Spécifique Jambe 1 (Démo · Gelée) | `web/src/app/mon-projet-de-vie/projets/project-envelope-form.ts` | selector="bpm-project-envelope-form" — — |
| `PF-J1A-0510` | `BpmProjectFlowsPanel` | Composant Angular | Spécifique Jambe 1 (Démo · Gelée) | `web/src/app/mon-projet-de-vie/ui/project-flows.ts` | selector="bpm-project-flows" — — |
| `PF-J1A-0511` | `BpmProjectFundingFlows` | Composant Angular | Spécifique Jambe 1 (Démo · Gelée) | `web/src/app/mon-projet-de-vie/projets/project-funding-flows.ts` | selector="bpm-project-funding-flows" — — |
| `PF-J1A-0512` | `BpmProjectOverrunsPanel` | Composant Angular | Spécifique Jambe 1 (Démo · Gelée) | `web/src/app/mon-projet-de-vie/projets/project-overruns-panel.ts` | selector="bpm-project-overruns-panel" — — |
| `PF-J1A-0513` | `BpmProjectOverviewSummaryComponent` | Composant Angular | Spécifique Jambe 1 (Démo · Gelée) | `web/src/app/mon-projet-de-vie/projets/project-overview-summary.ts` | selector="bpm-project-overview-summary" — — |
| `PF-J1A-0514` | `BpmProjectPage` | Composant Angular | Spécifique Jambe 1 (Démo · Gelée) | `web/src/app/mon-projet-de-vie/projets/project.page.ts` | selector="app-bpm-project" — — |
| `PF-J1A-0515` | `BpmProjectsPage` | Composant Angular | Spécifique Jambe 1 (Démo · Gelée) | `web/src/app/mon-projet-de-vie/projets/projects.page.ts` | selector="app-bpm-projects" — — |
| `PF-J1A-0516` | `BpmProjectTaskBoard` | Composant Angular | Spécifique Jambe 1 (Démo · Gelée) | `web/src/app/mon-projet-de-vie/projets/project-task-board.ts` | selector="bpm-project-task-board" — — |
| `PF-J1A-0517` | `BpmProjectTaskPanel` | Composant Angular | Spécifique Jambe 1 (Démo · Gelée) | `web/src/app/mon-projet-de-vie/projets/project-task-panel.ts` | selector="bpm-project-task-panel" — — |
| `PF-J1A-0518` | `BpmQuickSettle` | Composant Angular | Spécifique Jambe 1 (Démo · Gelée) | `web/src/app/mon-projet-de-vie/ui/quick-settle.ts` | selector="bpm-quick-settle" — — |
| `PF-J1A-0519` | `BpmReglementsPage` | Composant Angular | Spécifique Jambe 1 (Démo · Gelée) | `web/src/app/mon-projet-de-vie/projets/reglements.page.ts` | selector="bpm-reglements-page" — — |
| `PF-J1A-0520` | `BpmStartPage` | Composant Angular | Spécifique Jambe 1 (Démo · Gelée) | `web/src/app/mon-projet-de-vie/vues/start.ts` | selector="bpm-start-page" — — |
| `PF-J1A-0521` | `BpmState` | Composant Angular | Spécifique Jambe 1 (Démo · Gelée) | `web/src/app/mon-projet-de-vie/ui/state.ts` | selector="bpm-state" — — |
| `PF-J1A-0522` | `BpmTaskEditor` | Composant Angular | Spécifique Jambe 1 (Démo · Gelée) | `web/src/app/mon-projet-de-vie/projets/project-editors.ts` | selector="bpm-task-editor" — — |
| `PF-J1A-0523` | `BpmTaskMoney` | Composant Angular | Spécifique Jambe 1 (Démo · Gelée) | `web/src/app/mon-projet-de-vie/projets/project-task-parts.ts` | selector="bpm-task-money" — Morceaux d'une tâche communs à sa carte et à sa fenêtre : montants, temps, boutons de statut. |
| `PF-J1A-0524` | `BpmTaskRequestsComponent` | Composant Angular | Spécifique Jambe 1 (Démo · Gelée) | `web/src/app/mon-projet-de-vie/projets/project-parts.ts` | selector="bpm-task-requests" — — |
| `PF-J1A-0525` | `BpmTaskShareDialog` | Composant Angular | Spécifique Jambe 1 (Démo · Gelée) | `web/src/app/mon-projet-de-vie/projets/funding-dialogs.ts` | selector="bpm-task-share-dialog" — — |
| `PF-J1A-0526` | `BpmTasksPage` | Composant Angular | Spécifique Jambe 1 (Démo · Gelée) | `web/src/app/mon-projet-de-vie/projets/tasks.page.ts` | selector="app-bpm-tasks" — — |
| `PF-J1A-0527` | `BpmTaskStatusButtons` | Composant Angular | Spécifique Jambe 1 (Démo · Gelée) | `web/src/app/mon-projet-de-vie/projets/project-task-parts.ts` | selector="bpm-task-status-buttons" — Morceaux d'une tâche communs à sa carte et à sa fenêtre : montants, temps, boutons de statut. |
| `PF-J1A-0528` | `BpmTaskTime` | Composant Angular | Spécifique Jambe 1 (Démo · Gelée) | `web/src/app/mon-projet-de-vie/projets/project-task-parts.ts` | selector="bpm-task-time" — Morceaux d'une tâche communs à sa carte et à sa fenêtre : montants, temps, boutons de statut. |
| `PF-J1A-0529` | `MpvBilansPage` | Composant Angular | Spécifique Jambe 1 (Démo · Gelée) | `web/src/app/mon-projet-de-vie/pages/cloturer/mpv-bilans.page.ts` | selector="mpv-bilans" — — |
| `PF-J1A-0530` | `MpvBudgetPage` | Composant Angular | Spécifique Jambe 1 (Démo · Gelée) | `web/src/app/mon-projet-de-vie/pages/preparer/mpv-budget.page.ts` | selector="mpv-budget" — — |
| `PF-J1A-0531` | `MpvCadre` | Composant Angular | Spécifique Jambe 1 (Démo · Gelée) | `web/src/app/mon-projet-de-vie/cadre/mpv-cadre.ts` | selector="mpv-cadre" — — |
| `PF-J1A-0532` | `MpvCalendrierPage` | Composant Angular | Spécifique Jambe 1 (Démo · Gelée) | `web/src/app/mon-projet-de-vie/pages/vivre/mpv-calendrier.page.ts` | selector="mpv-calendrier" — — |
| `PF-J1A-0533` | `MpvCloturePage` | Composant Angular | Spécifique Jambe 1 (Démo · Gelée) | `web/src/app/mon-projet-de-vie/pages/cloturer/mpv-cloture.page.ts` | selector="mpv-cloture" — — |
| `PF-J1A-0534` | `MpvCycleReglagesPage` | Composant Angular | Spécifique Jambe 1 (Démo · Gelée) | `web/src/app/mon-projet-de-vie/pages/cloturer/mpv-cycle-reglages.page.ts` | selector="mpv-cycle-reglages" — — |
| `PF-J1A-0535` | `MpvMouvementsPage` | Composant Angular | Spécifique Jambe 1 (Démo · Gelée) | `web/src/app/mon-projet-de-vie/pages/vivre/mpv-mouvements.page.ts` | selector="mpv-mouvements" — — |
| `PF-J1A-0536` | `MpvObjectifPage` | Composant Angular | Spécifique Jambe 1 (Démo · Gelée) | `web/src/app/mon-projet-de-vie/pages/patrimoine/mpv-objectif.page.ts` | selector="mpv-objectif" — — |
| `PF-J1A-0537` | `MpvObjectifsDatesPage` | Composant Angular | Spécifique Jambe 1 (Démo · Gelée) | `web/src/app/mon-projet-de-vie/pages/patrimoine/mpv-objectifs-dates.page.ts` | selector="mpv-objectifs-dates" — — |
| `PF-J1A-0538` | `MpvPatrimoinePage` | Composant Angular | Spécifique Jambe 1 (Démo · Gelée) | `web/src/app/mon-projet-de-vie/pages/patrimoine/mpv-patrimoine.page.ts` | selector="mpv-patrimoine" — — |
| `PF-J1A-0539` | `MpvPlafondsPage` | Composant Angular | Spécifique Jambe 1 (Démo · Gelée) | `web/src/app/mon-projet-de-vie/pages/vivre/mpv-plafonds.page.ts` | selector="mpv-plafonds" — — |
| `PF-J1A-0540` | `MpvPostePage` | Composant Angular | Spécifique Jambe 1 (Démo · Gelée) | `web/src/app/mon-projet-de-vie/pages/vivre/mpv-poste.page.ts` | selector="mpv-poste" — — |
| `PF-J1A-0541` | `MpvPostesPage` | Composant Angular | Spécifique Jambe 1 (Démo · Gelée) | `web/src/app/mon-projet-de-vie/pages/vivre/mpv-postes.page.ts` | selector="mpv-postes" — — |
| `PF-J1A-0542` | `MpvPrevisionsPage` | Composant Angular | Spécifique Jambe 1 (Démo · Gelée) | `web/src/app/mon-projet-de-vie/pages/quotidien/mpv-previsions.page.ts` | selector="mpv-previsions" — — |
| `PF-J1A-0543` | `MpvProfil` | Composant Angular | Spécifique Jambe 1 (Démo · Gelée) | `web/src/app/mon-projet-de-vie/cadre/mpv-profil.ts` | selector="mpv-profil" — — |
| `PF-J1A-0544` | `MpvProjetPage` | Composant Angular | Spécifique Jambe 1 (Démo · Gelée) | `web/src/app/mon-projet-de-vie/pages/projets/mpv-projet.page.ts` | selector="mpv-projet" — — |
| `PF-J1A-0545` | `MpvProjetsPage` | Composant Angular | Spécifique Jambe 1 (Démo · Gelée) | `web/src/app/mon-projet-de-vie/pages/projets/mpv-projets.page.ts` | selector="mpv-projets" — — |
| `PF-J1A-0546` | `MpvQuotidienPage` | Composant Angular | Spécifique Jambe 1 (Démo · Gelée) | `web/src/app/mon-projet-de-vie/pages/quotidien/mpv-quotidien.page.ts` | selector="mpv-quotidien" — — |
| `PF-J1A-0547` | `MpvRegistre` | Composant Angular | Spécifique Jambe 1 (Démo · Gelée) | `web/src/app/mon-projet-de-vie/pages/vivre/mpv-registre.ts` | selector="mpv-registre" — — |
| `PF-J1A-0548` | `MpvReglementsPage` | Composant Angular | Spécifique Jambe 1 (Démo · Gelée) | `web/src/app/mon-projet-de-vie/pages/projets/mpv-reglements.page.ts` | selector="mpv-reglements" — — |
| `PF-J1A-0549` | `MpvTachesPage` | Composant Angular | Spécifique Jambe 1 (Démo · Gelée) | `web/src/app/mon-projet-de-vie/pages/vivre/mpv-taches.page.ts` | selector="mpv-taches" — — |
| `PF-J1A-0550` | `ALERT_ORDER` | Constante / Déclaration TS | Spécifique Jambe 1 (Démo · Gelée) | `web/src/app/mon-projet-de-vie/vie/closing-kit.ts` | — |
| `PF-J1A-0551` | `BPM_COMPANIONS` | Constante / Déclaration TS | Spécifique Jambe 1 (Démo · Gelée) | `web/src/app/mon-projet-de-vie/ui/compass-model.ts` | — |
| `PF-J1A-0552` | `BPM_CORE_LINKS` | Constante / Déclaration TS | Spécifique Jambe 1 (Démo · Gelée) | `web/src/app/mon-projet-de-vie/ui/bpm-page-path.ts` | Liens techniques vers le noyau transverse (fiches et tableaux du noyau). Une application qui présente les écrans métier à l'utilisateu… |
| `PF-J1A-0553` | `BPM_GOAL_CREATOR` | Constante / Déclaration TS | Spécifique Jambe 1 (Démo · Gelée) | `web/src/app/mon-projet-de-vie/ui/bpm-page-path.ts` | Déclencheur optionnel de création d'un objectif daté dans la fenêtre du cadre hôte. |
| `PF-J1A-0554` | `BPM_PAGE_PATH` | Constante / Déclaration TS | Spécifique Jambe 1 (Démo · Gelée) | `web/src/app/mon-projet-de-vie/ui/bpm-page-path.ts` | Adresse d'un écran métier dans l'application qui le présente. |
| `PF-J1A-0555` | `BPM_SCREEN_ROUTES` | Constante / Déclaration TS | Spécifique Jambe 1 (Démo · Gelée) | `web/src/app/mon-projet-de-vie/mpv-ecrans.ts` | Écrans de premier niveau (et leurs données de route). |
| `PF-J1A-0556` | `BPM_SCREEN_SECTIONS` | Constante / Déclaration TS | Spécifique Jambe 1 (Démo · Gelée) | `web/src/app/mon-projet-de-vie/mpv-ecrans.ts` | Sections de contenu de chaque écran (ancres de l'écran), sous la clé de l'écran. |
| `PF-J1A-0557` | `BPM_SCREEN_WORKSPACES` | Constante / Déclaration TS | Spécifique Jambe 1 (Démo · Gelée) | `web/src/app/mon-projet-de-vie/mpv-ecrans.ts` | Écrans de second niveau : titre, présentation et écran ; leur parent est l'écran qui les ouvre. |
| `PF-J1A-0558` | `BUDGET_STATE_LABEL` | Constante / Déclaration TS | Spécifique Jambe 1 (Démo · Gelée) | `web/src/app/mon-projet-de-vie/ui/project-funding.labels.ts` | Libellés d'état budgétaire d'un projet (source unique RJSF). |
| `PF-J1A-0559` | `CADENCE_LABEL` | Constante / Déclaration TS | Spécifique Jambe 1 (Démo · Gelée) | `web/src/app/mon-projet-de-vie/vues/act-budget-type.relais.ts` | — |
| `PF-J1A-0560` | `capitalize` | Constante / Déclaration TS | Spécifique Jambe 1 (Démo · Gelée) | `web/src/app/mon-projet-de-vie/projets/project-write-flow.ts` | Action refusée faute de budget, en attente de la décision du budget de vie. |
| `PF-J1A-0561` | `CHARGE_NATURE_LABEL` | Constante / Déclaration TS | Spécifique Jambe 1 (Démo · Gelée) | `web/src/app/mon-projet-de-vie/tampon/modeles/models.ts` | — |
| `PF-J1A-0562` | `ETAPE_CLOTURER` | Constante / Déclaration TS | Spécifique Jambe 1 (Démo · Gelée) | `web/src/app/mon-projet-de-vie/parcours/cloturer.ts` | Étape 4 : clôturer le cycle (valider le cycle, verser son résultat au patrimoine, relire les bilans). |
| `PF-J1A-0563` | `ETAPE_PATRIMOINE` | Constante / Déclaration TS | Spécifique Jambe 1 (Démo · Gelée) | `web/src/app/mon-projet-de-vie/parcours/patrimoine.ts` | Étape 5 : faire grandir mon patrimoine (le patrimoine à date, le point d'arrivée visé, les objectifs datés). |
| `PF-J1A-0564` | `ETAPE_PREPARER` | Constante / Déclaration TS | Spécifique Jambe 1 (Démo · Gelée) | `web/src/app/mon-projet-de-vie/parcours/preparer.ts` | Étape 1 : préparer le cycle (le budget qui revient à chaque cycle). |
| `PF-J1A-0565` | `ETAPE_PROJETS` | Constante / Déclaration TS | Spécifique Jambe 1 (Démo · Gelée) | `web/src/app/mon-projet-de-vie/parcours/projets.ts` | — |
| `PF-J1A-0566` | `ETAPE_QUOTIDIEN` | Constante / Déclaration TS | Spécifique Jambe 1 (Démo · Gelée) | `web/src/app/mon-projet-de-vie/parcours/quotidien.ts` | Page principale : Mon quotidien. Tout le parcours en part et y revient. |
| `PF-J1A-0567` | `ETAPE_VIVRE` | Constante / Déclaration TS | Spécifique Jambe 1 (Démo · Gelée) | `web/src/app/mon-projet-de-vie/parcours/vivre.ts` | Étape 2 : vivre le cycle (ce qui entre, ce qui sort, les dates à venir). |
| `PF-J1A-0568` | `FUNDING` | Constante / Déclaration TS | Spécifique Jambe 1 (Démo · Gelée) | `web/src/app/mon-projet-de-vie/ui/project-funding.labels.ts` | Vocabulaire unique du financement des projets de la vie. Pages sources (projet, projet de vie) et raccourcis (fiche d'échéance) l'empl… |
| `PF-J1A-0569` | `FUNDING_ACTIONS` | Constante / Déclaration TS | Spécifique Jambe 1 (Démo · Gelée) | `web/src/app/mon-projet-de-vie/ui/project-funding.labels.ts` | Libellés des actions de financement : un même geste porte le même nom partout. |
| `PF-J1A-0570` | `FUNDING_RESULTS` | Constante / Déclaration TS | Spécifique Jambe 1 (Démo · Gelée) | `web/src/app/mon-projet-de-vie/ui/project-funding.labels.ts` | Messages de résultat, identiques quelle que soit la page d'où part la décision. |
| `PF-J1A-0571` | `isLate` | Constante / Déclaration TS | Spécifique Jambe 1 (Démo · Gelée) | `web/src/app/mon-projet-de-vie/projets/tasks-focus.ts` | — |
| `PF-J1A-0572` | `isSettleable` | Constante / Déclaration TS | Spécifique Jambe 1 (Démo · Gelée) | `web/src/app/mon-projet-de-vie/ui/quick-settle.ts` | Une échéance que l'on peut encore régler : une opération ou une occurrence prévue, due ou en retard. |
| `PF-J1A-0573` | `isUrgent` | Constante / Déclaration TS | Spécifique Jambe 1 (Démo · Gelée) | `web/src/app/mon-projet-de-vie/vie/closing-boxes.ts` | — |
| `PF-J1A-0574` | `keep` | Constante / Déclaration TS | Spécifique Jambe 1 (Démo · Gelée) | `web/src/app/mon-projet-de-vie/vie/closing-boxes.ts` | — |
| `PF-J1A-0575` | `MPV_ACTION_PARAMS` | Constante / Déclaration TS | Spécifique Jambe 1 (Démo · Gelée) | `web/src/app/mon-projet-de-vie/cadre/mpv-actions.ts` | Paramètres d'adresse qui font d'un lien une action (ouvrir une fenêtre de saisie), pas une navigation. |
| `PF-J1A-0576` | `MPV_APPLICATION` | Constante / Déclaration TS | Spécifique Jambe 1 (Démo · Gelée) | `web/src/app/mon-projet-de-vie/mpv.application.ts` | — |
| `PF-J1A-0577` | `MPV_BASE` | Constante / Déclaration TS | Spécifique Jambe 1 (Démo · Gelée) | `web/src/app/mon-projet-de-vie/mpv-parcours.ts` | Adresse de base de l'interface. |
| `PF-J1A-0578` | `MPV_CREATIONS` | Constante / Déclaration TS | Spécifique Jambe 1 (Démo · Gelée) | `web/src/app/mon-projet-de-vie/cadre/mpv-actions.ts` | Les créations de Mon projet de vie : une seule entrée, ouverte en fenêtre depuis n'importe quelle page du parcours. 'teinte' : la tein… |
| `PF-J1A-0579` | `MPV_ECRANS` | Constante / Déclaration TS | Spécifique Jambe 1 (Démo · Gelée) | `web/src/app/mon-projet-de-vie/mpv-parcours.ts` | — |
| `PF-J1A-0580` | `MPV_ETAPES` | Constante / Déclaration TS | Spécifique Jambe 1 (Démo · Gelée) | `web/src/app/mon-projet-de-vie/mpv-parcours.ts` | Les étapes dans l'ordre du parcours : la page principale, puis les cinq étapes du cycle. |
| `PF-J1A-0581` | `MPV_ETAPES_DU_CYCLE` | Constante / Déclaration TS | Spécifique Jambe 1 (Démo · Gelée) | `web/src/app/mon-projet-de-vie/mpv-parcours.ts` | Les cinq étapes du cycle (sans la page principale). |
| `PF-J1A-0582` | `MPV_FICHES` | Constante / Déclaration TS | Spécifique Jambe 1 (Démo · Gelée) | `web/src/app/mon-projet-de-vie/mpv-parcours.ts` | — |
| `PF-J1A-0583` | `MPV_ID` | Constante / Déclaration TS | Spécifique Jambe 1 (Démo · Gelée) | `web/src/app/mon-projet-de-vie/mpv-parcours.ts` | Identifiant de l'application et de sa zone (plan du site, coquille). |
| `PF-J1A-0584` | `MPV_ORDRE` | Constante / Déclaration TS | Spécifique Jambe 1 (Démo · Gelée) | `web/src/app/mon-projet-de-vie/mpv-parcours.ts` | Ordre de lecture de tout le parcours : chaque page du menu, suivie de ses fiches puis de ses écrans secondaires. Les flèches « précéde… |
| `PF-J1A-0585` | `MPV_PAGES` | Constante / Déclaration TS | Spécifique Jambe 1 (Démo · Gelée) | `web/src/app/mon-projet-de-vie/mpv-parcours.ts` | — |
| `PF-J1A-0586` | `MPV_RUBRIQUES` | Constante / Déclaration TS | Spécifique Jambe 1 (Démo · Gelée) | `web/src/app/mon-projet-de-vie/mpv-parcours.ts` | La navigation regroupe les usages quotidiens. Le bandeau conserve les cinq étapes métier du cycle. Chaque ligne commence par la page p… |
| `PF-J1A-0587` | `mpvAide` | Constante / Déclaration TS | Spécifique Jambe 1 (Démo · Gelée) | `web/src/app/mon-projet-de-vie/mpv-parcours.ts` | Clé de la phrase d'aide d'une adresse. |
| `PF-J1A-0588` | `mpvEtape` | Constante / Déclaration TS | Spécifique Jambe 1 (Démo · Gelée) | `web/src/app/mon-projet-de-vie/mpv-parcours.ts` | Étape par sa clé. |
| `PF-J1A-0589` | `mpvLibelle` | Constante / Déclaration TS | Spécifique Jambe 1 (Démo · Gelée) | `web/src/app/mon-projet-de-vie/mpv-parcours.ts` | Clé du libellé d'une adresse (page, écran secondaire ou fiche). |
| `PF-J1A-0590` | `mpvMenuSlug` | Constante / Déclaration TS | Spécifique Jambe 1 (Démo · Gelée) | `web/src/app/mon-projet-de-vie/mpv-parcours.ts` | Page du menu à laquelle se rattache une adresse (« projets/:id/budget » → « projets »). |
| `PF-J1A-0591` | `mpvNomDEtape` | Constante / Déclaration TS | Spécifique Jambe 1 (Démo · Gelée) | `web/src/app/mon-projet-de-vie/mpv-parcours.ts` | Le nom d'une étape tel qu'il s'affiche, numéro compris (« 1. Préparer le cycle »). |
| `PF-J1A-0592` | `mpvTeinte` | Constante / Déclaration TS | Spécifique Jambe 1 (Démo · Gelée) | `web/src/app/mon-projet-de-vie/mpv-parcours.ts` | Teinte d'une étape, au nom du jeu de teintes d'Astra ('astra-<teinte>'). |
| `PF-J1A-0593` | `mpvUrl` | Constante / Déclaration TS | Spécifique Jambe 1 (Démo · Gelée) | `web/src/app/mon-projet-de-vie/mpv-parcours.ts` | — |
| `PF-J1A-0594` | `needsFunding` | Constante / Déclaration TS | Spécifique Jambe 1 (Démo · Gelée) | `web/src/app/mon-projet-de-vie/projets/tasks-focus.ts` | — |
| `PF-J1A-0595` | `NOMBRES_DE_CYCLES` | Constante / Déclaration TS | Spécifique Jambe 1 (Démo · Gelée) | `web/src/app/mon-projet-de-vie/projets/reglements.relais.ts` | Nombres de cycles proposés (le serveur borne de 1 à 12). |
| `PF-J1A-0596` | `OBJECTIF_CHART_DIM` | Constante / Déclaration TS | Spécifique Jambe 1 (Démo · Gelée) | `web/src/app/mon-projet-de-vie/vues/objectif.relais.ts` | — |
| `PF-J1A-0597` | `pct` | Constante / Déclaration TS | Spécifique Jambe 1 (Démo · Gelée) | `web/src/app/mon-projet-de-vie/vie/closing-boxes.ts` | — |
| `PF-J1A-0598` | `plural` | Constante / Déclaration TS | Spécifique Jambe 1 (Démo · Gelée) | `web/src/app/mon-projet-de-vie/vie/closing-boxes.ts` | — |
| `PF-J1A-0599` | `PROJECT_HOME` | Constante / Déclaration TS | Spécifique Jambe 1 (Démo · Gelée) | `web/src/app/mon-projet-de-vie/mpv-ecrans.ts` | — |
| `PF-J1A-0600` | `PROJECT_LIST` | Constante / Déclaration TS | Spécifique Jambe 1 (Démo · Gelée) | `web/src/app/mon-projet-de-vie/mpv-ecrans.ts` | — |
| `PF-J1A-0601` | `PROJECT_PAGE` | Constante / Déclaration TS | Spécifique Jambe 1 (Démo · Gelée) | `web/src/app/mon-projet-de-vie/projets/project-page-host.ts` | — |
| `PF-J1A-0602` | `projectLink` | Constante / Déclaration TS | Spécifique Jambe 1 (Démo · Gelée) | `web/src/app/mon-projet-de-vie/mpv-ecrans.ts` | — |
| `PF-J1A-0603` | `RETURN_CADENCES` | Constante / Déclaration TS | Spécifique Jambe 1 (Démo · Gelée) | `web/src/app/mon-projet-de-vie/projets/project-view.helpers.ts` | Cadences d'un retour au budget de vie : libellés de la liste système des cadences. |
| `PF-J1A-0604` | `signed` | Constante / Déclaration TS | Spécifique Jambe 1 (Démo · Gelée) | `web/src/app/mon-projet-de-vie/vie/closing-boxes.ts` | — |
| `PF-J1A-0605` | `STATUS_LABEL` | Constante / Déclaration TS | Spécifique Jambe 1 (Démo · Gelée) | `web/src/app/mon-projet-de-vie/vues/expense-reading.ts` | — |
| `PF-J1A-0606` | `STEP_LABEL` | Constante / Déclaration TS | Spécifique Jambe 1 (Démo · Gelée) | `web/src/app/mon-projet-de-vie/vie/closing-boxes.ts` | Libellés courts des étapes, pour le tableau. |
| `PF-J1A-0607` | `VOLETS` | Constante / Déclaration TS | Spécifique Jambe 1 (Démo · Gelée) | `web/src/app/mon-projet-de-vie/pages/vivre/mpv-volets.ts` | Le registre, les plafonds et le catalogue partagent la période et les filtres. Seuls les paramètres d'un détail ou d'un formulaire se … |
| `PF-J1A-0608` | `worst` | Constante / Déclaration TS | Spécifique Jambe 1 (Démo · Gelée) | `web/src/app/mon-projet-de-vie/vie/closing-kit.ts` | Le plus grave de plusieurs tons. |
| `PF-J1A-0609` | `BpmAmount` | Directive Angular | Spécifique Jambe 1 (Démo · Gelée) | `web/src/app/mon-projet-de-vie/ui/amount.ts` | selector="[bpmAmount]" — — |
| `PF-J1A-0610` | `BpmFormDraft` | Directive Angular | Spécifique Jambe 1 (Démo · Gelée) | `web/src/app/mon-projet-de-vie/ui/form-draft.ts` | selector="form[bpmFormDraft]" — — |
| `PF-J1A-0611` | `BpmFragmentNavigation` | Directive Angular | Spécifique Jambe 1 (Démo · Gelée) | `web/src/app/mon-projet-de-vie/ui/fragment-navigation.ts` | selector="[bpmFragmentNavigation]" — — |
| `PF-J1A-0612` | `BpmOverflowDirective` | Directive Angular | Spécifique Jambe 1 (Démo · Gelée) | `web/src/app/mon-projet-de-vie/ui/overflow.ts` | selector="[bpmOverflow]" — — |
| `PF-J1A-0613` | `BpmRouterLink` | Directive Angular | Spécifique Jambe 1 (Démo · Gelée) | `web/src/app/mon-projet-de-vie/ui/bpm-router-link.ts` | selector="[routerLink]" — — |
| `PF-J1A-0614` | `absenceReasons` | Fonction TS exportée | Spécifique Jambe 1 (Démo · Gelée) | `web/src/app/mon-projet-de-vie/vues/expense-reading.ts` | Raisons factuelles de l'absence d'une ligne, déduites des filtres actifs et de la ligne lue. |
| `PF-J1A-0615` | `amountSemantics` | Fonction TS exportée | Spécifique Jambe 1 (Démo · Gelée) | `web/src/app/mon-projet-de-vie/ui/amount.ts` | La direction d'un mouvement prime sur son montant absolu ; un remboursement inverse le sens. |
| `PF-J1A-0616` | `bpmCompanion` | Fonction TS exportée | Spécifique Jambe 1 (Démo · Gelée) | `web/src/app/mon-projet-de-vie/ui/compass-model.ts` | (path: string) |
| `PF-J1A-0617` | `capAlertText` | Fonction TS exportée | Spécifique Jambe 1 (Démo · Gelée) | `web/src/app/mon-projet-de-vie/ui/caps.ts` | Une alerte en une phrase : la dépense n'est jamais bloquée. |
| `PF-J1A-0618` | `capEuroText` | Fonction TS exportée | Spécifique Jambe 1 (Démo · Gelée) | `web/src/app/mon-projet-de-vie/ui/caps.ts` | Plafond en centimes vers la saisie en euros (« 120,5 ») ; vide = sans plafond. |
| `PF-J1A-0619` | `capGaugeText` | Fonction TS exportée | Spécifique Jambe 1 (Démo · Gelée) | `web/src/app/mon-projet-de-vie/ui/caps.ts` | Lecture d'un plafond en une ligne : marge restante, ou dépassement (jamais bloquant). |
| `PF-J1A-0620` | `capInput` | Fonction TS exportée | Spécifique Jambe 1 (Démo · Gelée) | `web/src/app/mon-projet-de-vie/ui/caps.ts` | Montant saisi en euros (« 120,50 ») vers euros numériques ; vide = sans plafond ; invalide = undefined. |
| `PF-J1A-0621` | `capLevel` | Fonction TS exportée | Spécifique Jambe 1 (Démo · Gelée) | `web/src/app/mon-projet-de-vie/ui/caps.ts` | Niveau de consommation d'un plafond (consommé = payé + à payer, rapporté au plafond), qui donne la couleur de ses jauges partout : ver… |
| `PF-J1A-0622` | `capLevelLegend` | Fonction TS exportée | Spécifique Jambe 1 (Démo · Gelée) | `web/src/app/mon-projet-de-vie/ui/caps.ts` | Légende des cinq niveaux, dans l'ordre, avec les seuils lus. |
| `PF-J1A-0623` | `capSliderStep` | Fonction TS exportée | Spécifique Jambe 1 (Démo · Gelée) | `web/src/app/mon-projet-de-vie/ui/cap-dialog.ts` | Pas du curseur (centimes) selon l'étendue de l'échelle : 5 €, 10 €, 50 € ou 100 €. |
| `PF-J1A-0624` | `chargeState` | Fonction TS exportée | Spécifique Jambe 1 (Démo · Gelée) | `web/src/app/mon-projet-de-vie/projets/project-labels.ts` | (c: ProjectChargeLine) |
| `PF-J1A-0625` | `checkBoxes` | Fonction TS exportée | Spécifique Jambe 1 (Démo · Gelée) | `web/src/app/mon-projet-de-vie/vie/closing-boxes.ts` | ---------- 3. cohérence ---------- |
| `PF-J1A-0626` | `checkColumns` | Fonction TS exportée | Spécifique Jambe 1 (Démo · Gelée) | `web/src/app/mon-projet-de-vie/vie/closing-boxes.ts` | (c: ClosingChecks ¦ null ¦ undefined) |
| `PF-J1A-0627` | `checkTone` | Fonction TS exportée | Spécifique Jambe 1 (Démo · Gelée) | `web/src/app/mon-projet-de-vie/vie/closing-resolution.ts` | Ton d'alerte d'un contrôle : vert s'il est bon, puis du bleu au rouge selon son niveau et son état. |
| `PF-J1A-0628` | `closeBoxes` | Fonction TS exportée | Spécifique Jambe 1 (Démo · Gelée) | `web/src/app/mon-projet-de-vie/vie/closing-boxes.ts` | (j: ClosingJourney ¦ null, conditions: CloseCondition[]) |
| `PF-J1A-0629` | `closeConditions` | Fonction TS exportée | Spécifique Jambe 1 (Démo · Gelée) | `web/src/app/mon-projet-de-vie/vie/closing-boxes.ts` | Ce qui manque encore pour clôturer : points à valider, points bloquants. |
| `PF-J1A-0630` | `closeTone` | Fonction TS exportée | Spécifique Jambe 1 (Démo · Gelée) | `web/src/app/mon-projet-de-vie/vie/closing-boxes.ts` | (j: ClosingJourney ¦ null, conditions: CloseCondition[]) |
| `PF-J1A-0631` | `companionQuery` | Fonction TS exportée | Spécifique Jambe 1 (Démo · Gelée) | `web/src/app/mon-projet-de-vie/ui/compass-model.ts` | Les commandes ouvertes et filtres de l'écran ne voyagent pas vers une autre page. |
| `PF-J1A-0632` | `creerColonneTerminee` | Fonction TS exportée | Spécifique Jambe 1 (Démo · Gelée) | `web/src/app/mon-projet-de-vie/projets/colonne-terminee.ts` | La colonne « Terminé » montre ses premières cartes ; les suivantes s'ouvrent à la demande. Une carte 'aSignaler' (un dépassement à fac… |
| `PF-J1A-0633` | `cycleReadingText` | Fonction TS exportée | Spécifique Jambe 1 (Démo · Gelée) | `web/src/app/mon-projet-de-vie/vie/life-cycle-summary.ts` | (reading: LifeCycle['reading']) |
| `PF-J1A-0634` | `defaultDate` | Fonction TS exportée | Spécifique Jambe 1 (Démo · Gelée) | `web/src/app/mon-projet-de-vie/projets/project-labels.ts` | (c: ProjectChargeLine) |
| `PF-J1A-0635` | `filterProjectTasks` | Fonction TS exportée | Spécifique Jambe 1 (Démo · Gelée) | `web/src/app/mon-projet-de-vie/projets/project-view.helpers.ts` | (…) |
| `PF-J1A-0636` | `fundingMarks` | Fonction TS exportée | Spécifique Jambe 1 (Démo · Gelée) | `web/src/app/mon-projet-de-vie/vie/life-funding.ts` | (row: LifeFundingRow, key: string) |
| `PF-J1A-0637` | `fundingPeriodWindow` | Fonction TS exportée | Spécifique Jambe 1 (Démo · Gelée) | `web/src/app/mon-projet-de-vie/vie/life-funding.ts` | Garde la période consultée visible, même lorsqu’elle est ancienne. Aucun calcul budgétaire ici. |
| `PF-J1A-0638` | `groupProjectTasksByColumn` | Fonction TS exportée | Spécifique Jambe 1 (Démo · Gelée) | `web/src/app/mon-projet-de-vie/projets/project-view.helpers.ts` | (tasks: readonly BpmTaskCard[]) |
| `PF-J1A-0639` | `isCycleRefusal` | Fonction TS exportée | Spécifique Jambe 1 (Démo · Gelée) | `web/src/app/mon-projet-de-vie/ui/state.ts` | Refus de l'API « Cycle à configurer » (règle sur la période), distinct d'une panne : réessayer ne changerait rien. |
| `PF-J1A-0640` | `isProjectTaskLate` | Fonction TS exportée | Spécifique Jambe 1 (Démo · Gelée) | `web/src/app/mon-projet-de-vie/projets/project-view.helpers.ts` | (t: BpmTaskCard, referenceDate: string) |
| `PF-J1A-0641` | `matchesProjectTaskAttention` | Fonction TS exportée | Spécifique Jambe 1 (Démo · Gelée) | `web/src/app/mon-projet-de-vie/projets/project-view.helpers.ts` | (…) |
| `PF-J1A-0642` | `mpvEtapeOf` | Fonction TS exportée | Spécifique Jambe 1 (Démo · Gelée) | `web/src/app/mon-projet-de-vie/mpv-parcours.ts` | Étape d'une adresse de l'interface. |
| `PF-J1A-0643` | `mpvLienDoubleUnOnglet` | Fonction TS exportée | Spécifique Jambe 1 (Démo · Gelée) | `web/src/app/mon-projet-de-vie/cadre/mpv-actions.ts` | Un lien des commandes d'un écran qui mène à une page déjà présente en onglet (sans ancre ni paramètre d'action) double l'onglet : le c… |
| `PF-J1A-0644` | `mpvOngletsDe` | Fonction TS exportée | Spécifique Jambe 1 (Démo · Gelée) | `web/src/app/mon-projet-de-vie/mpv-parcours.ts` | Onglets de la famille ouverte. Les flèches parcourent le menu et ses détails, sans inventer d'identifiant. |
| `PF-J1A-0645` | `mpvPagePath` | Fonction TS exportée | Spécifique Jambe 1 (Démo · Gelée) | `web/src/app/mon-projet-de-vie/mpv-parcours.ts` | (path: string) |
| `PF-J1A-0646` | `mpvPonts` | Fonction TS exportée | Spécifique Jambe 1 (Démo · Gelée) | `web/src/app/mon-projet-de-vie/cadre/mpv-ponts.ts` | Les deux ponts de chaque étape vers les autres. Ils lisent tous la même réponse (gestion du projet de vie) : aucun chiffre n'est recal… |
| `PF-J1A-0647` | `needsAttention` | Fonction TS exportée | Spécifique Jambe 1 (Démo · Gelée) | `web/src/app/mon-projet-de-vie/projets/tasks-focus.ts` | La tâche répond-elle au filtre « À surveiller » choisi (adresse 'attention=') ? |
| `PF-J1A-0648` | `nextBoxes` | Fonction TS exportée | Spécifique Jambe 1 (Démo · Gelée) | `web/src/app/mon-projet-de-vie/vie/closing-boxes.ts` | (j: ClosingJourney ¦ null) |
| `PF-J1A-0649` | `nextOpenLine` | Fonction TS exportée | Spécifique Jambe 1 (Démo · Gelée) | `web/src/app/mon-projet-de-vie/ui/line-priority.ts` | Échéance à relire : retard, aujourd'hui, puis prochaine date. Aucune écriture implicite. |
| `PF-J1A-0650` | `normalizedSearch` | Fonction TS exportée | Spécifique Jambe 1 (Démo · Gelée) | `web/src/app/mon-projet-de-vie/objectifs/objectives-model.ts` | (text: string) |
| `PF-J1A-0651` | `objectiveRows` | Fonction TS exportée | Spécifique Jambe 1 (Démo · Gelée) | `web/src/app/mon-projet-de-vie/objectifs/objectives-model.ts` | Le scénario est une estimation, jamais la preuve d'un financement ou d'une réalisation. |
| `PF-J1A-0652` | `overCapsOf` | Fonction TS exportée | Spécifique Jambe 1 (Démo · Gelée) | `web/src/app/mon-projet-de-vie/ui/caps.ts` | Postes dépassés de la période lue avec le registre. |
| `PF-J1A-0653` | `pathBoxes` | Fonction TS exportée | Spécifique Jambe 1 (Démo · Gelée) | `web/src/app/mon-projet-de-vie/vie/closing-boxes.ts` | (x: PathInput) |
| `PF-J1A-0654` | `pathColumns` | Fonction TS exportée | Spécifique Jambe 1 (Démo · Gelée) | `web/src/app/mon-projet-de-vie/vie/closing-boxes.ts` | Une colonne par étape : son libellé, puis ce qui est fait sur ce qu'il fallait faire. |
| `PF-J1A-0655` | `postingCycle` | Fonction TS exportée | Spécifique Jambe 1 (Démo · Gelée) | `web/src/app/mon-projet-de-vie/ui/posting-impact.ts` | Cycle d'une date, y compris les ancrages en fin de mois. Ne calcule aucun montant. |
| `PF-J1A-0656` | `projectBudgetTiles` | Fonction TS exportée | Spécifique Jambe 1 (Démo · Gelée) | `web/src/app/mon-projet-de-vie/projets/project-budget-tiles.ts` | (b: NonNullable<BpmProjectDetail['budget']>) |
| `PF-J1A-0657` | `projectNextActionLabel` | Fonction TS exportée | Spécifique Jambe 1 (Démo · Gelée) | `web/src/app/mon-projet-de-vie/projets/project-focus.ts` | Libellé de l'action principale de la fiche (« Attribuer l’enveloppe », « Préparer le prochain règlement »…). |
| `PF-J1A-0658` | `projectPageFocus` | Fonction TS exportée | Spécifique Jambe 1 (Démo · Gelée) | `web/src/app/mon-projet-de-vie/projets/project-focus.ts` | Phrase de tête de la fiche : la situation la plus urgente du projet, sinon son avancement. |
| `PF-J1A-0659` | `projectTaskProgressPct` | Fonction TS exportée | Spécifique Jambe 1 (Démo · Gelée) | `web/src/app/mon-projet-de-vie/projets/project-view.helpers.ts` | (doneCount: number, totalCount: number) |
| `PF-J1A-0660` | `projectTaskTimeWidth` | Fonction TS exportée | Spécifique Jambe 1 (Démo · Gelée) | `web/src/app/mon-projet-de-vie/projets/project-view.helpers.ts` | (t: BpmTaskCard) |
| `PF-J1A-0661` | `resolveMpvTarget` | Fonction TS exportée | Spécifique Jambe 1 (Démo · Gelée) | `web/src/app/mon-projet-de-vie/mpv.application.ts` | (target: SemanticTarget) |
| `PF-J1A-0662` | `resultBoxes` | Fonction TS exportée | Spécifique Jambe 1 (Démo · Gelée) | `web/src/app/mon-projet-de-vie/vie/closing-boxes.ts` | (b: Bilan ¦ null, j: ClosingJourney ¦ null) |
| `PF-J1A-0663` | `resultTone` | Fonction TS exportée | Spécifique Jambe 1 (Démo · Gelée) | `web/src/app/mon-projet-de-vie/vie/closing-boxes.ts` | ---------- 2. résultat et cycle suivant ---------- |
| `PF-J1A-0664` | `settleDateWarnings` | Fonction TS exportée | Spécifique Jambe 1 (Démo · Gelée) | `web/src/app/mon-projet-de-vie/ui/settlement.helpers.ts` | Avertissement propre à la ligne : une date réelle très antérieure à la date prévue est rarement voulue. |
| `PF-J1A-0665` | `settlementOutsideWindow` | Fonction TS exportée | Spécifique Jambe 1 (Démo · Gelée) | `web/src/app/mon-projet-de-vie/vues/period-presentation.ts` | Repère d'affichage seulement : les montants et leur rattachement viennent des lectures métier. |
| `PF-J1A-0666` | `shortDay` | Fonction TS exportée | Spécifique Jambe 1 (Démo · Gelée) | `web/src/app/mon-projet-de-vie/vie/closing-boxes.ts` | « 1 déc. » |
| `PF-J1A-0667` | `signesDeLaFormule` | Fonction TS exportée | Spécifique Jambe 1 (Démo · Gelée) | `web/src/app/mon-projet-de-vie/ui/figure-signes.ts` | Signe de chaque terme d'une formule faite d'additions et de soustractions ; 'null' pour toute autre formule. |
| `PF-J1A-0668` | `summarizeGroups` | Fonction TS exportée | Spécifique Jambe 1 (Démo · Gelée) | `web/src/app/mon-projet-de-vie/vues/expense-reading.ts` | Entrées, sorties et solde de chaque groupe, au prévu ou au réglé ('null' : un montant réglé manque). |
| `PF-J1A-0669` | `tasksFocus` | Fonction TS exportée | Spécifique Jambe 1 (Démo · Gelée) | `web/src/app/mon-projet-de-vie/projets/tasks-focus.ts` | La première chose à faire dans cette vue, de la plus pressante à la plus calme. |
| `PF-J1A-0670` | `timeTone` | Fonction TS exportée | Spécifique Jambe 1 (Démo · Gelée) | `web/src/app/mon-projet-de-vie/projets/project-labels.ts` | (t: BpmTaskCard) |
| `PF-J1A-0671` | `vueMouvements` | Fonction TS exportée | Spécifique Jambe 1 (Démo · Gelée) | `web/src/app/mon-projet-de-vie/pages/vivre/mpv-volets.ts` | (volet: Volet, poste: string ¦ null = null) |
| `PF-J1A-0672` | `whenOf` | Fonction TS exportée | Spécifique Jambe 1 (Démo · Gelée) | `web/src/app/mon-projet-de-vie/vie/closing-journal.ts` | « 22 nov. · 15 h 35 » (heure locale). |
| `PF-J1A-0673` | `withCapAlerts` | Fonction TS exportée | Spécifique Jambe 1 (Démo · Gelée) | `web/src/app/mon-projet-de-vie/ui/caps.ts` | Message après enregistrement : l'action réussie, suivie des plafonds dépassés s'il y en a. |
| `PF-J1A-0674` | `ApercuImportBancaire` | Interface / Contrat TS | Spécifique Jambe 1 (Démo · Gelée) | `web/src/app/mon-projet-de-vie/tampon/mpv-import-acces.ts` | — |
| `PF-J1A-0675` | `AssetRateOption` | Interface / Contrat TS | Spécifique Jambe 1 (Démo · Gelée) | `web/src/app/mon-projet-de-vie/vues/patrimoine-assets-panel.ts` | — |
| `PF-J1A-0676` | `Bilan` | Interface / Contrat TS | Spécifique Jambe 1 (Démo · Gelée) | `web/src/app/mon-projet-de-vie/tampon/modeles/bilans.models.ts` | — |
| `PF-J1A-0677` | `BilanHighlight` | Interface / Contrat TS | Spécifique Jambe 1 (Démo · Gelée) | `web/src/app/mon-projet-de-vie/tampon/modeles/bilans.models.ts` | — |
| `PF-J1A-0678` | `BilanPeriod` | Interface / Contrat TS | Spécifique Jambe 1 (Démo · Gelée) | `web/src/app/mon-projet-de-vie/tampon/modeles/bilans.models.ts` | — |
| `PF-J1A-0679` | `BilanProject` | Interface / Contrat TS | Spécifique Jambe 1 (Démo · Gelée) | `web/src/app/mon-projet-de-vie/tampon/modeles/bilans.models.ts` | — |
| `PF-J1A-0680` | `BilanProjectLedger` | Interface / Contrat TS | Spécifique Jambe 1 (Démo · Gelée) | `web/src/app/mon-projet-de-vie/tampon/modeles/bilans.models.ts` | — |
| `PF-J1A-0681` | `BilanSummary` | Interface / Contrat TS | Spécifique Jambe 1 (Démo · Gelée) | `web/src/app/mon-projet-de-vie/tampon/modeles/bilans.models.ts` | — |
| `PF-J1A-0682` | `BlockingPoint` | Interface / Contrat TS | Spécifique Jambe 1 (Démo · Gelée) | `web/src/app/mon-projet-de-vie/vie/closing-boxes.ts` | Ce qui empêche la clôture : vérification du compte, contrôle bloquant en échec. |
| `PF-J1A-0683` | `BpmBilanDetail` | Interface / Contrat TS | Spécifique Jambe 1 (Démo · Gelée) | `web/src/app/mon-projet-de-vie/tampon/modeles/bilans.models.ts` | — |
| `PF-J1A-0684` | `BpmBilans` | Interface / Contrat TS | Spécifique Jambe 1 (Démo · Gelée) | `web/src/app/mon-projet-de-vie/tampon/modeles/bilans.models.ts` | — |
| `PF-J1A-0685` | `BpmBudgetRef` | Interface / Contrat TS | Spécifique Jambe 1 (Démo · Gelée) | `web/src/app/mon-projet-de-vie/tampon/modeles/models.ts` | — |
| `PF-J1A-0686` | `BpmBudgetType` | Interface / Contrat TS | Spécifique Jambe 1 (Démo · Gelée) | `web/src/app/mon-projet-de-vie/tampon/modeles/vision.models.ts` | — |
| `PF-J1A-0687` | `BpmCenterBranch` | Interface / Contrat TS | Spécifique Jambe 1 (Démo · Gelée) | `web/src/app/mon-projet-de-vie/tampon/modeles/models.ts` | — |
| `PF-J1A-0688` | `BpmCenterDetail` | Interface / Contrat TS | Spécifique Jambe 1 (Démo · Gelée) | `web/src/app/mon-projet-de-vie/tampon/modeles/models.ts` | — |
| `PF-J1A-0689` | `BpmCenters` | Interface / Contrat TS | Spécifique Jambe 1 (Démo · Gelée) | `web/src/app/mon-projet-de-vie/tampon/modeles/models.ts` | — |
| `PF-J1A-0690` | `BpmCompanion` | Interface / Contrat TS | Spécifique Jambe 1 (Démo · Gelée) | `web/src/app/mon-projet-de-vie/ui/compass-model.ts` | — |
| `PF-J1A-0691` | `BpmCompanionLink` | Interface / Contrat TS | Spécifique Jambe 1 (Démo · Gelée) | `web/src/app/mon-projet-de-vie/ui/compass-model.ts` | Repères BPM : des liens de travail entre les pages, complémentaires au plan de navigation. |
| `PF-J1A-0692` | `BpmContextInfo` | Interface / Contrat TS | Spécifique Jambe 1 (Démo · Gelée) | `web/src/app/mon-projet-de-vie/tampon/modeles/models.ts` | — |
| `PF-J1A-0693` | `BpmDirectives` | Interface / Contrat TS | Spécifique Jambe 1 (Démo · Gelée) | `web/src/app/mon-projet-de-vie/tampon/modeles/vision.models.ts` | — |
| `PF-J1A-0694` | `BpmDue` | Interface / Contrat TS | Spécifique Jambe 1 (Démo · Gelée) | `web/src/app/mon-projet-de-vie/tampon/modeles/vision.models.ts` | — |
| `PF-J1A-0695` | `BpmFinancialOutlook` | Interface / Contrat TS | Spécifique Jambe 1 (Démo · Gelée) | `web/src/app/mon-projet-de-vie/tampon/modeles/flow.models.ts` | — |
| `PF-J1A-0696` | `BpmHistory` | Interface / Contrat TS | Spécifique Jambe 1 (Démo · Gelée) | `web/src/app/mon-projet-de-vie/tampon/modeles/vision.models.ts` | — |
| `PF-J1A-0697` | `BpmImpact` | Interface / Contrat TS | Spécifique Jambe 1 (Démo · Gelée) | `web/src/app/mon-projet-de-vie/tampon/modeles/vision.models.ts` | — |
| `PF-J1A-0698` | `BpmLifeManagement` | Interface / Contrat TS | Spécifique Jambe 1 (Démo · Gelée) | `web/src/app/mon-projet-de-vie/tampon/modeles/life.models.ts` | — |
| `PF-J1A-0699` | `BpmMeteo` | Interface / Contrat TS | Spécifique Jambe 1 (Démo · Gelée) | `web/src/app/mon-projet-de-vie/tampon/modeles/meteo.models.ts` | — |
| `PF-J1A-0700` | `BpmProjectCard` | Interface / Contrat TS | Spécifique Jambe 1 (Démo · Gelée) | `web/src/app/mon-projet-de-vie/tampon/modeles/projects.models.ts` | — |
| `PF-J1A-0701` | `BpmProjectDetail` | Interface / Contrat TS | Spécifique Jambe 1 (Démo · Gelée) | `web/src/app/mon-projet-de-vie/tampon/modeles/projects.models.ts` | — |
| `PF-J1A-0702` | `BpmProjectFlows` | Interface / Contrat TS | Spécifique Jambe 1 (Démo · Gelée) | `web/src/app/mon-projet-de-vie/tampon/modeles/flow.models.ts` | — |
| `PF-J1A-0703` | `BpmProjectInput` | Interface / Contrat TS | Spécifique Jambe 1 (Démo · Gelée) | `web/src/app/mon-projet-de-vie/tampon/modeles/projects.models.ts` | — |
| `PF-J1A-0704` | `BpmProjection` | Interface / Contrat TS | Spécifique Jambe 1 (Démo · Gelée) | `web/src/app/mon-projet-de-vie/tampon/modeles/vision.models.ts` | — |
| `PF-J1A-0705` | `BpmProjectsOverview` | Interface / Contrat TS | Spécifique Jambe 1 (Démo · Gelée) | `web/src/app/mon-projet-de-vie/tampon/modeles/projects.models.ts` | — |
| `PF-J1A-0706` | `BpmRegister` | Interface / Contrat TS | Spécifique Jambe 1 (Démo · Gelée) | `web/src/app/mon-projet-de-vie/tampon/modeles/models.ts` | — |
| `PF-J1A-0707` | `BpmReglementsParCycle` | Interface / Contrat TS | Spécifique Jambe 1 (Démo · Gelée) | `web/src/app/mon-projet-de-vie/tampon/modeles/flow.models.ts` | — |
| `PF-J1A-0708` | `BpmSummary` | Interface / Contrat TS | Spécifique Jambe 1 (Démo · Gelée) | `web/src/app/mon-projet-de-vie/tampon/modeles/models.ts` | — |
| `PF-J1A-0709` | `BpmTaskCard` | Interface / Contrat TS | Spécifique Jambe 1 (Démo · Gelée) | `web/src/app/mon-projet-de-vie/tampon/modeles/projects.models.ts` | — |
| `PF-J1A-0710` | `BpmTaskInput` | Interface / Contrat TS | Spécifique Jambe 1 (Démo · Gelée) | `web/src/app/mon-projet-de-vie/tampon/modeles/projects.models.ts` | — |
| `PF-J1A-0711` | `BpmTasksOverview` | Interface / Contrat TS | Spécifique Jambe 1 (Démo · Gelée) | `web/src/app/mon-projet-de-vie/tampon/modeles/projects.models.ts` | — |
| `PF-J1A-0712` | `BudgetTypeNewDraft` | Interface / Contrat TS | Spécifique Jambe 1 (Démo · Gelée) | `web/src/app/mon-projet-de-vie/vues/act-budget-type.relais.ts` | — |
| `PF-J1A-0713` | `BudgetTypeRowDraft` | Interface / Contrat TS | Spécifique Jambe 1 (Démo · Gelée) | `web/src/app/mon-projet-de-vie/vues/act-budget-type.relais.ts` | — |
| `PF-J1A-0714` | `CapAlert` | Interface / Contrat TS | Spécifique Jambe 1 (Démo · Gelée) | `web/src/app/mon-projet-de-vie/tampon/modeles/caps.models.ts` | Plafond de poste dépassé. |
| `PF-J1A-0715` | `CapLevelThresholds` | Interface / Contrat TS | Spécifique Jambe 1 (Démo · Gelée) | `web/src/app/mon-projet-de-vie/tampon/modeles/caps.models.ts` | Seuils des niveaux, en % du plafond consommé (Budget) ; au-delà de 100 %, le plafond est dépassé. |
| `PF-J1A-0716` | `CapMeasure` | Interface / Contrat TS | Spécifique Jambe 1 (Démo · Gelée) | `web/src/app/mon-projet-de-vie/tampon/modeles/caps.models.ts` | Mesure d'un poste sur la période. |
| `PF-J1A-0717` | `CapPreview` | Interface / Contrat TS | Spécifique Jambe 1 (Démo · Gelée) | `web/src/app/mon-projet-de-vie/tampon/modeles/caps.models.ts` | Aperçu sans écriture, sur la période de la dépense. |
| `PF-J1A-0718` | `CapRow` | Interface / Contrat TS | Spécifique Jambe 1 (Démo · Gelée) | `web/src/app/mon-projet-de-vie/ui/charts.ts` | — |
| `PF-J1A-0719` | `CenterBackLink` | Interface / Contrat TS | Spécifique Jambe 1 (Démo · Gelée) | `web/src/app/mon-projet-de-vie/vues/center.ts` | — |
| `PF-J1A-0720` | `CenterCapRow` | Interface / Contrat TS | Spécifique Jambe 1 (Démo · Gelée) | `web/src/app/mon-projet-de-vie/tampon/modeles/caps.models.ts` | — |
| `PF-J1A-0721` | `CenterRow` | Interface / Contrat TS | Spécifique Jambe 1 (Démo · Gelée) | `web/src/app/mon-projet-de-vie/tampon/modeles/models.ts` | — |
| `PF-J1A-0722` | `ChargeSettlement` | Interface / Contrat TS | Spécifique Jambe 1 (Démo · Gelée) | `web/src/app/mon-projet-de-vie/projets/project-charge-list.ts` | Validation d'un règlement saisie dans la liste : la page fait l'écriture (avec relecture), la liste la demande. |
| `PF-J1A-0723` | `ChecksBaseline` | Interface / Contrat TS | Spécifique Jambe 1 (Démo · Gelée) | `web/src/app/mon-projet-de-vie/vie/closing-resolution.ts` | Ce qu'était chaque contrôle au dernier passage sur la page (pour dire ce que l'action a changé). |
| `PF-J1A-0724` | `CloseCondition` | Interface / Contrat TS | Spécifique Jambe 1 (Démo · Gelée) | `web/src/app/mon-projet-de-vie/vie/closing-boxes.ts` | Une condition restante avant de pouvoir clôturer. |
| `PF-J1A-0725` | `ClosingAction` | Interface / Contrat TS | Spécifique Jambe 1 (Démo · Gelée) | `web/src/app/mon-projet-de-vie/tampon/modeles/closing.models.ts` | Une action enregistrée sur Astra qui touche le cycle (les répétitions du même jour sur le même objet se comptent). |
| `PF-J1A-0726` | `ClosingActionCategory` | Interface / Contrat TS | Spécifique Jambe 1 (Démo · Gelée) | `web/src/app/mon-projet-de-vie/tampon/modeles/closing.models.ts` | — |
| `PF-J1A-0727` | `ClosingActions` | Interface / Contrat TS | Spécifique Jambe 1 (Démo · Gelée) | `web/src/app/mon-projet-de-vie/tampon/modeles/closing.models.ts` | Actions du cycle : ce qui a été fait, classé par catégorie ; la clôture les fige. |
| `PF-J1A-0728` | `ClosingBrief` | Interface / Contrat TS | Spécifique Jambe 1 (Démo · Gelée) | `web/src/app/mon-projet-de-vie/tampon/modeles/closing.models.ts` | Résumé pour le cadre des pages : mode clôture et états des points (un point clos se signale à l'instant). |
| `PF-J1A-0729` | `ClosingCheck` | Interface / Contrat TS | Spécifique Jambe 1 (Démo · Gelée) | `web/src/app/mon-projet-de-vie/tampon/modeles/closing.models.ts` | Contrôle de cohérence : bloquant (la clôture attend), à voir (gardé dans la clôture), pour information. |
| `PF-J1A-0730` | `ClosingChecks` | Interface / Contrat TS | Spécifique Jambe 1 (Démo · Gelée) | `web/src/app/mon-projet-de-vie/tampon/modeles/closing.models.ts` | — |
| `PF-J1A-0731` | `ClosingCounts` | Interface / Contrat TS | Spécifique Jambe 1 (Démo · Gelée) | `web/src/app/mon-projet-de-vie/tampon/modeles/closing.models.ts` | — |
| `PF-J1A-0732` | `ClosingCriterion` | Interface / Contrat TS | Spécifique Jambe 1 (Démo · Gelée) | `web/src/app/mon-projet-de-vie/tampon/modeles/closing.models.ts` | — |
| `PF-J1A-0733` | `ClosingDecision` | Interface / Contrat TS | Spécifique Jambe 1 (Démo · Gelée) | `web/src/app/mon-projet-de-vie/tampon/modeles/closing.models.ts` | — |
| `PF-J1A-0734` | `ClosingFinalized` | Interface / Contrat TS | Spécifique Jambe 1 (Démo · Gelée) | `web/src/app/mon-projet-de-vie/tampon/modeles/closing.models.ts` | — |
| `PF-J1A-0735` | `ClosingFix` | Interface / Contrat TS | Spécifique Jambe 1 (Démo · Gelée) | `web/src/app/mon-projet-de-vie/vie/closing-resolution.ts` | Une étape ou un élément d'un contrôle, à régler en fenêtre : le contrôle, la cible, l'élément s'il y en a un. |
| `PF-J1A-0736` | `ClosingFlows` | Interface / Contrat TS | Spécifique Jambe 1 (Démo · Gelée) | `web/src/app/mon-projet-de-vie/tampon/modeles/closing.models.ts` | — |
| `PF-J1A-0737` | `ClosingImpacts` | Interface / Contrat TS | Spécifique Jambe 1 (Démo · Gelée) | `web/src/app/mon-projet-de-vie/tampon/modeles/closing.models.ts` | Ce que le cycle qui se clôture laisse au suivant (et au-delà pour les points reportés plus loin). |
| `PF-J1A-0738` | `ClosingJourney` | Interface / Contrat TS | Spécifique Jambe 1 (Démo · Gelée) | `web/src/app/mon-projet-de-vie/tampon/modeles/closing.models.ts` | — |
| `PF-J1A-0739` | `ClosingPeriod` | Interface / Contrat TS | Spécifique Jambe 1 (Démo · Gelée) | `web/src/app/mon-projet-de-vie/tampon/modeles/closing.models.ts` | — |
| `PF-J1A-0740` | `ClosingPoint` | Interface / Contrat TS | Spécifique Jambe 1 (Démo · Gelée) | `web/src/app/mon-projet-de-vie/tampon/modeles/closing.models.ts` | Point à suivre du cycle : un évènement qui demande une revue, ouvert puis clos là où il vit sur le site. |
| `PF-J1A-0741` | `ClosingTarget` | Interface / Contrat TS | Spécifique Jambe 1 (Démo · Gelée) | `web/src/app/mon-projet-de-vie/tampon/modeles/closing.models.ts` | — |
| `PF-J1A-0742` | `CreateAssetDraft` | Interface / Contrat TS | Spécifique Jambe 1 (Démo · Gelée) | `web/src/app/mon-projet-de-vie/vues/patrimoine-assets-panel.ts` | — |
| `PF-J1A-0743` | `CycleCheck` | Interface / Contrat TS | Spécifique Jambe 1 (Démo · Gelée) | `web/src/app/mon-projet-de-vie/tampon/modeles/projects.models.ts` | — |
| `PF-J1A-0744` | `DirectiveItem` | Interface / Contrat TS | Spécifique Jambe 1 (Démo · Gelée) | `web/src/app/mon-projet-de-vie/tampon/modeles/vision.models.ts` | — |
| `PF-J1A-0745` | `DisposeAssetDraft` | Interface / Contrat TS | Spécifique Jambe 1 (Démo · Gelée) | `web/src/app/mon-projet-de-vie/vues/patrimoine-assets-panel.ts` | — |
| `PF-J1A-0746` | `EntryInput` | Interface / Contrat TS | Spécifique Jambe 1 (Démo · Gelée) | `web/src/app/mon-projet-de-vie/tampon/modeles/vision.models.ts` | Saisie de l'éditeur partagé (euros en nombre à la frontière ; l'API convertit en centimes). |
| `PF-J1A-0747` | `EntryPreview` | Interface / Contrat TS | Spécifique Jambe 1 (Démo · Gelée) | `web/src/app/mon-projet-de-vie/tampon/modeles/vision.models.ts` | — |
| `PF-J1A-0748` | `ErreurAffichage` | Interface / Contrat TS | Spécifique Jambe 1 (Démo · Gelée) | `web/src/app/mon-projet-de-vie/ui/state.ts` | Erreur affichable (structurellement compatible avec ApiError sans couplage réseau). |
| `PF-J1A-0749` | `EtapeAffichee` | Interface / Contrat TS | Spécifique Jambe 1 (Démo · Gelée) | `web/src/app/mon-projet-de-vie/pages/quotidien/mpv-quotidien.controller.ts` | Une étape du parcours telle que la page la montre : l'état du serveur, plus son nom, son rôle et son adresse. |
| `PF-J1A-0750` | `ForecastHorizon` | Interface / Contrat TS | Spécifique Jambe 1 (Démo · Gelée) | `web/src/app/mon-projet-de-vie/tampon/modeles/meteo.models.ts` | — |
| `PF-J1A-0751` | `ForecastItem` | Interface / Contrat TS | Spécifique Jambe 1 (Démo · Gelée) | `web/src/app/mon-projet-de-vie/tampon/modeles/meteo.models.ts` | — |
| `PF-J1A-0752` | `FundingMarks` | Interface / Contrat TS | Spécifique Jambe 1 (Démo · Gelée) | `web/src/app/mon-projet-de-vie/vie/life-funding.ts` | Marques d'une cellule projet × période : enveloppe attribuée, dépassements décidés dans la période. |
| `PF-J1A-0753` | `GoalCoverage` | Interface / Contrat TS | Spécifique Jambe 1 (Démo · Gelée) | `web/src/app/mon-projet-de-vie/tampon/modeles/vision.models.ts` | — |
| `PF-J1A-0754` | `GoalEditorError` | Interface / Contrat TS | Spécifique Jambe 1 (Démo · Gelée) | `web/src/app/mon-projet-de-vie/vues/vision-goal-editor.relais.ts` | — |
| `PF-J1A-0755` | `GoalTypeOption` | Interface / Contrat TS | Spécifique Jambe 1 (Démo · Gelée) | `web/src/app/mon-projet-de-vie/vues/vision-goal-editor.ts` | — |
| `PF-J1A-0756` | `HistoryRow` | Interface / Contrat TS | Spécifique Jambe 1 (Démo · Gelée) | `web/src/app/mon-projet-de-vie/tampon/modeles/vision.models.ts` | — |
| `PF-J1A-0757` | `KeyBox` | Interface / Contrat TS | Spécifique Jambe 1 (Démo · Gelée) | `web/src/app/mon-projet-de-vie/vie/closing-kit.ts` | Encadré de chiffres clés : un libellé, une valeur mise en valeur, un « dont » coloré, des précisions, une jauge. |
| `PF-J1A-0758` | `KeyColumn` | Interface / Contrat TS | Spécifique Jambe 1 (Démo · Gelée) | `web/src/app/mon-projet-de-vie/vie/closing-kit.ts` | Colonne d'un tableau sur deux lignes : libellé dessus, valeur dessous. |
| `PF-J1A-0759` | `LifeBudgetExtension` | Interface / Contrat TS | Spécifique Jambe 1 (Démo · Gelée) | `web/src/app/mon-projet-de-vie/tampon/modeles/projects.models.ts` | Extension de la variante non standard : accès au projet de vie, au patrimoine, au cycle et aux budgets fils. |
| `PF-J1A-0760` | `LifeClosingPreview` | Interface / Contrat TS | Spécifique Jambe 1 (Démo · Gelée) | `web/src/app/mon-projet-de-vie/tampon/modeles/life.models.ts` | — |
| `PF-J1A-0761` | `LifeClosureRow` | Interface / Contrat TS | Spécifique Jambe 1 (Démo · Gelée) | `web/src/app/mon-projet-de-vie/tampon/modeles/life.models.ts` | — |
| `PF-J1A-0762` | `LifeCycle` | Interface / Contrat TS | Spécifique Jambe 1 (Démo · Gelée) | `web/src/app/mon-projet-de-vie/tampon/modeles/life.models.ts` | — |
| `PF-J1A-0763` | `LifeEtape` | Interface / Contrat TS | Spécifique Jambe 1 (Démo · Gelée) | `web/src/app/mon-projet-de-vie/tampon/modeles/life.models.ts` | — |
| `PF-J1A-0764` | `LifeFunding` | Interface / Contrat TS | Spécifique Jambe 1 (Démo · Gelée) | `web/src/app/mon-projet-de-vie/tampon/modeles/projects.models.ts` | Financement des projets fils par le budget de vie, cycle par cycle. |
| `PF-J1A-0765` | `LifeFundingRow` | Interface / Contrat TS | Spécifique Jambe 1 (Démo · Gelée) | `web/src/app/mon-projet-de-vie/tampon/modeles/projects.models.ts` | — |
| `PF-J1A-0766` | `LifeGoal` | Interface / Contrat TS | Spécifique Jambe 1 (Démo · Gelée) | `web/src/app/mon-projet-de-vie/tampon/modeles/vision.models.ts` | — |
| `PF-J1A-0767` | `LifeHealthInfo` | Interface / Contrat TS | Spécifique Jambe 1 (Démo · Gelée) | `web/src/app/mon-projet-de-vie/tampon/modeles/life.models.ts` | — |
| `PF-J1A-0768` | `LifeLine` | Interface / Contrat TS | Spécifique Jambe 1 (Démo · Gelée) | `web/src/app/mon-projet-de-vie/tampon/modeles/life.models.ts` | — |
| `PF-J1A-0769` | `LifeNature` | Interface / Contrat TS | Spécifique Jambe 1 (Démo · Gelée) | `web/src/app/mon-projet-de-vie/tampon/modeles/life.models.ts` | — |
| `PF-J1A-0770` | `LifeNatureRow` | Interface / Contrat TS | Spécifique Jambe 1 (Démo · Gelée) | `web/src/app/mon-projet-de-vie/tampon/modeles/life.models.ts` | — |
| `PF-J1A-0771` | `LifeOverrunDecision` | Interface / Contrat TS | Spécifique Jambe 1 (Démo · Gelée) | `web/src/app/mon-projet-de-vie/projets/life-project-cockpit.ts` | Décision du projet de vie sur un dépassement demandé par l'un de ses projets. |
| `PF-J1A-0772` | `LifeParcours` | Interface / Contrat TS | Spécifique Jambe 1 (Démo · Gelée) | `web/src/app/mon-projet-de-vie/tampon/modeles/life.models.ts` | — |
| `PF-J1A-0773` | `LifePatrimoine` | Interface / Contrat TS | Spécifique Jambe 1 (Démo · Gelée) | `web/src/app/mon-projet-de-vie/tampon/modeles/life.models.ts` | — |
| `PF-J1A-0774` | `LifeProjectRow` | Interface / Contrat TS | Spécifique Jambe 1 (Démo · Gelée) | `web/src/app/mon-projet-de-vie/tampon/modeles/life.models.ts` | — |
| `PF-J1A-0775` | `LifeProjects` | Interface / Contrat TS | Spécifique Jambe 1 (Démo · Gelée) | `web/src/app/mon-projet-de-vie/tampon/modeles/life.models.ts` | — |
| `PF-J1A-0776` | `LifeResults` | Interface / Contrat TS | Spécifique Jambe 1 (Démo · Gelée) | `web/src/app/mon-projet-de-vie/tampon/modeles/life.models.ts` | — |
| `PF-J1A-0777` | `LifeSummary` | Interface / Contrat TS | Spécifique Jambe 1 (Démo · Gelée) | `web/src/app/mon-projet-de-vie/tampon/modeles/projects.models.ts` | — |
| `PF-J1A-0778` | `LigneImportBancaire` | Interface / Contrat TS | Spécifique Jambe 1 (Démo · Gelée) | `web/src/app/mon-projet-de-vie/tampon/mpv-import-acces.ts` | — |
| `PF-J1A-0779` | `LineDetail` | Interface / Contrat TS | Spécifique Jambe 1 (Démo · Gelée) | `web/src/app/mon-projet-de-vie/tampon/modeles/models.ts` | — |
| `PF-J1A-0780` | `LinePeriod` | Interface / Contrat TS | Spécifique Jambe 1 (Démo · Gelée) | `web/src/app/mon-projet-de-vie/tampon/modeles/models.ts` | — |
| `PF-J1A-0781` | `MeteoProject` | Interface / Contrat TS | Spécifique Jambe 1 (Démo · Gelée) | `web/src/app/mon-projet-de-vie/tampon/modeles/meteo.models.ts` | — |
| `PF-J1A-0782` | `MeteoSection` | Interface / Contrat TS | Spécifique Jambe 1 (Démo · Gelée) | `web/src/app/mon-projet-de-vie/tampon/modeles/meteo.models.ts` | — |
| `PF-J1A-0783` | `MeteoSignal` | Interface / Contrat TS | Spécifique Jambe 1 (Démo · Gelée) | `web/src/app/mon-projet-de-vie/tampon/modeles/meteo.models.ts` | — |
| `PF-J1A-0784` | `MpvEcranSecondaire` | Interface / Contrat TS | Spécifique Jambe 1 (Démo · Gelée) | `web/src/app/mon-projet-de-vie/mpv-types.ts` | Un écran secondaire, ouvert depuis une page du menu : il en suit les onglets. |
| `PF-J1A-0785` | `MpvEtape` | Interface / Contrat TS | Spécifique Jambe 1 (Démo · Gelée) | `web/src/app/mon-projet-de-vie/mpv-types.ts` | — |
| `PF-J1A-0786` | `MpvOnglet` | Interface / Contrat TS | Spécifique Jambe 1 (Démo · Gelée) | `web/src/app/mon-projet-de-vie/mpv-parcours.ts` | — |
| `PF-J1A-0787` | `MpvPage` | Interface / Contrat TS | Spécifique Jambe 1 (Démo · Gelée) | `web/src/app/mon-projet-de-vie/mpv-types.ts` | Une page du menu. |
| `PF-J1A-0788` | `MpvPont` | Interface / Contrat TS | Spécifique Jambe 1 (Démo · Gelée) | `web/src/app/mon-projet-de-vie/cadre/mpv-ponts.ts` | Un pont mène d'une étape à une autre avec le chiffre qui les relie. |
| `PF-J1A-0789` | `MpvToast` | Interface / Contrat TS | Spécifique Jambe 1 (Démo · Gelée) | `web/src/app/mon-projet-de-vie/cadre/mpv-actions.ts` | — |
| `PF-J1A-0790` | `ObjectifDraft` | Interface / Contrat TS | Spécifique Jambe 1 (Démo · Gelée) | `web/src/app/mon-projet-de-vie/vues/objectif.relais.ts` | — |
| `PF-J1A-0791` | `OperationEditorError` | Interface / Contrat TS | Spécifique Jambe 1 (Démo · Gelée) | `web/src/app/mon-projet-de-vie/ui/operation-editor.relais.ts` | — |
| `PF-J1A-0792` | `OutlookCycle` | Interface / Contrat TS | Spécifique Jambe 1 (Démo · Gelée) | `web/src/app/mon-projet-de-vie/tampon/modeles/flow.models.ts` | — |
| `PF-J1A-0793` | `OverCap` | Interface / Contrat TS | Spécifique Jambe 1 (Démo · Gelée) | `web/src/app/mon-projet-de-vie/ui/caps.ts` | Plafond dépassé, prêt à afficher (bandeaux du tableau de bord et des dépenses). |
| `PF-J1A-0794` | `OverrunFlow` | Interface / Contrat TS | Spécifique Jambe 1 (Démo · Gelée) | `web/src/app/mon-projet-de-vie/projets/project-write-flow.ts` | — |
| `PF-J1A-0795` | `OverrunReason` | Interface / Contrat TS | Spécifique Jambe 1 (Démo · Gelée) | `web/src/app/mon-projet-de-vie/ui/project-funding.ts` | — |
| `PF-J1A-0796` | `OverrunRefusal` | Interface / Contrat TS | Spécifique Jambe 1 (Démo · Gelée) | `web/src/app/mon-projet-de-vie/tampon/modeles/projects.models.ts` | Détails d'un refus « autorisation de dépassement requise » (API). |
| `PF-J1A-0797` | `PathInput` | Interface / Contrat TS | Spécifique Jambe 1 (Démo · Gelée) | `web/src/app/mon-projet-de-vie/vie/closing-boxes.ts` | ---------- 1. à valider ---------- |
| `PF-J1A-0798` | `PendingOverrun` | Interface / Contrat TS | Spécifique Jambe 1 (Démo · Gelée) | `web/src/app/mon-projet-de-vie/ui/line-detail.relais.ts` | — |
| `PF-J1A-0799` | `ProjectAbandonPreview` | Interface / Contrat TS | Spécifique Jambe 1 (Démo · Gelée) | `web/src/app/mon-projet-de-vie/tampon/modeles/projects.models.ts` | Ce qu'abandonner un projet changerait (aperçu avant confirmation), ou ce qu'il a changé. |
| `PF-J1A-0800` | `ProjectBudget` | Interface / Contrat TS | Spécifique Jambe 1 (Démo · Gelée) | `web/src/app/mon-projet-de-vie/tampon/modeles/projects.models.ts` | — |
| `PF-J1A-0801` | `ProjectChargeLine` | Interface / Contrat TS | Spécifique Jambe 1 (Démo · Gelée) | `web/src/app/mon-projet-de-vie/tampon/modeles/projects.models.ts` | — |
| `PF-J1A-0802` | `ProjectEditorBudgetRef` | Interface / Contrat TS | Spécifique Jambe 1 (Démo · Gelée) | `web/src/app/mon-projet-de-vie/projets/project-editors.relais.ts` | — |
| `PF-J1A-0803` | `ProjectEditorForm` | Interface / Contrat TS | Spécifique Jambe 1 (Démo · Gelée) | `web/src/app/mon-projet-de-vie/projets/project-editors.relais.ts` | — |
| `PF-J1A-0804` | `ProjectEnvelopeHost` | Interface / Contrat TS | Spécifique Jambe 1 (Démo · Gelée) | `web/src/app/mon-projet-de-vie/projets/project-envelope.ts` | — |
| `PF-J1A-0805` | `ProjectFlowTotals` | Interface / Contrat TS | Spécifique Jambe 1 (Démo · Gelée) | `web/src/app/mon-projet-de-vie/tampon/modeles/flow.models.ts` | — |
| `PF-J1A-0806` | `ProjectFocusInput` | Interface / Contrat TS | Spécifique Jambe 1 (Démo · Gelée) | `web/src/app/mon-projet-de-vie/projets/project-focus.ts` | — |
| `PF-J1A-0807` | `ProjectionHypotheses` | Interface / Contrat TS | Spécifique Jambe 1 (Démo · Gelée) | `web/src/app/mon-projet-de-vie/tampon/modeles/vision.models.ts` | — |
| `PF-J1A-0808` | `ProjectionRow` | Interface / Contrat TS | Spécifique Jambe 1 (Démo · Gelée) | `web/src/app/mon-projet-de-vie/tampon/modeles/vision.models.ts` | — |
| `PF-J1A-0809` | `ProjectOverrun` | Interface / Contrat TS | Spécifique Jambe 1 (Démo · Gelée) | `web/src/app/mon-projet-de-vie/tampon/modeles/projects.models.ts` | — |
| `PF-J1A-0810` | `ProjectsContext` | Interface / Contrat TS | Spécifique Jambe 1 (Démo · Gelée) | `web/src/app/mon-projet-de-vie/tampon/modeles/projects.models.ts` | — |
| `PF-J1A-0811` | `ProjectTaskCommandsHost` | Interface / Contrat TS | Spécifique Jambe 1 (Démo · Gelée) | `web/src/app/mon-projet-de-vie/projets/project-task-commands.ts` | — |
| `PF-J1A-0812` | `ProjectTaskFundingHost` | Interface / Contrat TS | Spécifique Jambe 1 (Démo · Gelée) | `web/src/app/mon-projet-de-vie/projets/project-task-funding.ts` | — |
| `PF-J1A-0813` | `ProjectWriteHost` | Interface / Contrat TS | Spécifique Jambe 1 (Démo · Gelée) | `web/src/app/mon-projet-de-vie/projets/project-write-flow.ts` | — |
| `PF-J1A-0814` | `Recurrence` | Interface / Contrat TS | Spécifique Jambe 1 (Démo · Gelée) | `web/src/app/mon-projet-de-vie/tampon/modeles/models.ts` | — |
| `PF-J1A-0815` | `RegisterCaps` | Interface / Contrat TS | Spécifique Jambe 1 (Démo · Gelée) | `web/src/app/mon-projet-de-vie/tampon/modeles/caps.models.ts` | — |
| `PF-J1A-0816` | `RegisterLine` | Interface / Contrat TS | Spécifique Jambe 1 (Démo · Gelée) | `web/src/app/mon-projet-de-vie/tampon/modeles/models.ts` | — |
| `PF-J1A-0817` | `RegisterQuery` | Interface / Contrat TS | Spécifique Jambe 1 (Démo · Gelée) | `web/src/app/mon-projet-de-vie/tampon/modeles/models.ts` | — |
| `PF-J1A-0818` | `ReglementsColonne` | Interface / Contrat TS | Spécifique Jambe 1 (Démo · Gelée) | `web/src/app/mon-projet-de-vie/tampon/modeles/flow.models.ts` | Une colonne de cycle : réglé validé (cycles lus) ou échéances planifiées (cycle prévu). |
| `PF-J1A-0819` | `ReglementsCycle` | Interface / Contrat TS | Spécifique Jambe 1 (Démo · Gelée) | `web/src/app/mon-projet-de-vie/tampon/modeles/flow.models.ts` | Règlements par cycle : un cycle lu (clos, à clôturer, en cours) ou le cycle suivant (prévu). |
| `PF-J1A-0820` | `ReglementsProjet` | Interface / Contrat TS | Spécifique Jambe 1 (Démo · Gelée) | `web/src/app/mon-projet-de-vie/tampon/modeles/flow.models.ts` | — |
| `PF-J1A-0821` | `ReglementsTotaux` | Interface / Contrat TS | Spécifique Jambe 1 (Démo · Gelée) | `web/src/app/mon-projet-de-vie/tampon/modeles/flow.models.ts` | — |
| `PF-J1A-0822` | `ResultatImportBancaire` | Interface / Contrat TS | Spécifique Jambe 1 (Démo · Gelée) | `web/src/app/mon-projet-de-vie/tampon/mpv-import-acces.ts` | — |
| `PF-J1A-0823` | `RevalueAssetDraft` | Interface / Contrat TS | Spécifique Jambe 1 (Démo · Gelée) | `web/src/app/mon-projet-de-vie/vues/patrimoine-assets-panel.ts` | — |
| `PF-J1A-0824` | `SettledInCycle` | Interface / Contrat TS | Spécifique Jambe 1 (Démo · Gelée) | `web/src/app/mon-projet-de-vie/tampon/modeles/models.ts` | — |
| `PF-J1A-0825` | `SetupInput` | Interface / Contrat TS | Spécifique Jambe 1 (Démo · Gelée) | `web/src/app/mon-projet-de-vie/tampon/modeles/vision.models.ts` | — |
| `PF-J1A-0826` | `SetupProfile` | Interface / Contrat TS | Spécifique Jambe 1 (Démo · Gelée) | `web/src/app/mon-projet-de-vie/tampon/modeles/vision.models.ts` | — |
| `PF-J1A-0827` | `SetupResult` | Interface / Contrat TS | Spécifique Jambe 1 (Démo · Gelée) | `web/src/app/mon-projet-de-vie/tampon/modeles/vision.models.ts` | — |
| `PF-J1A-0828` | `ShareFlow` | Interface / Contrat TS | Spécifique Jambe 1 (Démo · Gelée) | `web/src/app/mon-projet-de-vie/projets/project-write-flow.ts` | Règlement refusé faute de part suffisante (projet en mode strict) : la part est accordée avec le règlement. |
| `PF-J1A-0829` | `ShareGap` | Interface / Contrat TS | Spécifique Jambe 1 (Démo · Gelée) | `web/src/app/mon-projet-de-vie/ui/line-detail.relais.ts` | — |
| `PF-J1A-0830` | `SpendingCaps` | Interface / Contrat TS | Spécifique Jambe 1 (Démo · Gelée) | `web/src/app/mon-projet-de-vie/tampon/modeles/caps.models.ts` | — |
| `PF-J1A-0831` | `SummaryFigure` | Interface / Contrat TS | Spécifique Jambe 1 (Démo · Gelée) | `web/src/app/mon-projet-de-vie/tampon/modeles/models.ts` | — |
| `PF-J1A-0832` | `SurplusProgress` | Interface / Contrat TS | Spécifique Jambe 1 (Démo · Gelée) | `web/src/app/mon-projet-de-vie/tampon/modeles/vision.models.ts` | — |
| `PF-J1A-0833` | `TaskBudget` | Interface / Contrat TS | Spécifique Jambe 1 (Démo · Gelée) | `web/src/app/mon-projet-de-vie/tampon/modeles/projects.models.ts` | Financement d'une tâche, calculé par le middleware Budget ('taskFunding'). |
| `PF-J1A-0834` | `TaskBudgetRequest` | Interface / Contrat TS | Spécifique Jambe 1 (Démo · Gelée) | `web/src/app/mon-projet-de-vie/tampon/modeles/projects.models.ts` | — |
| `PF-J1A-0835` | `TaskCostSettings` | Interface / Contrat TS | Spécifique Jambe 1 (Démo · Gelée) | `web/src/app/mon-projet-de-vie/tampon/modeles/projects.models.ts` | — |
| `PF-J1A-0836` | `TaskEditorForm` | Interface / Contrat TS | Spécifique Jambe 1 (Démo · Gelée) | `web/src/app/mon-projet-de-vie/projets/project-editors.relais.ts` | — |
| `PF-J1A-0837` | `TaskProjectOption` | Interface / Contrat TS | Spécifique Jambe 1 (Démo · Gelée) | `web/src/app/mon-projet-de-vie/projets/project-editors.ts` | — |
| `PF-J1A-0838` | `TaskReturn` | Interface / Contrat TS | Spécifique Jambe 1 (Démo · Gelée) | `web/src/app/mon-projet-de-vie/tampon/modeles/projects.models.ts` | — |
| `PF-J1A-0839` | `TasksFocusInput` | Interface / Contrat TS | Spécifique Jambe 1 (Démo · Gelée) | `web/src/app/mon-projet-de-vie/projets/tasks-focus.ts` | — |
| `PF-J1A-0840` | `TaskWindowSources` | Interface / Contrat TS | Spécifique Jambe 1 (Démo · Gelée) | `web/src/app/mon-projet-de-vie/projets/project-task-window.ts` | — |
| `PF-J1A-0841` | `TrendRow` | Interface / Contrat TS | Spécifique Jambe 1 (Démo · Gelée) | `web/src/app/mon-projet-de-vie/tampon/modeles/meteo.models.ts` | — |
| `PF-J1A-0842` | `UpdateAssetDraft` | Interface / Contrat TS | Spécifique Jambe 1 (Démo · Gelée) | `web/src/app/mon-projet-de-vie/vues/patrimoine-assets-panel.ts` | — |
| `PF-J1A-0843` | `VisibleAssetRow` | Interface / Contrat TS | Spécifique Jambe 1 (Démo · Gelée) | `web/src/app/mon-projet-de-vie/vues/patrimoine-assets-panel.ts` | — |
| `PF-J1A-0844` | `VisibleAssetsDetail` | Interface / Contrat TS | Spécifique Jambe 1 (Démo · Gelée) | `web/src/app/mon-projet-de-vie/vues/patrimoine-assets-panel.ts` | — |
| `PF-J1A-0845` | `Vision` | Interface / Contrat TS | Spécifique Jambe 1 (Démo · Gelée) | `web/src/app/mon-projet-de-vie/tampon/modeles/vision.models.ts` | — |
| `PF-J1A-0846` | `WealthAsset` | Interface / Contrat TS | Spécifique Jambe 1 (Démo · Gelée) | `web/src/app/mon-projet-de-vie/tampon/modeles/life.models.ts` | — |
| `PF-J1A-0847` | `WealthDetail` | Interface / Contrat TS | Spécifique Jambe 1 (Démo · Gelée) | `web/src/app/mon-projet-de-vie/tampon/modeles/life.models.ts` | — |
| `PF-J1A-0848` | `Weather` | Interface / Contrat TS | Spécifique Jambe 1 (Démo · Gelée) | `web/src/app/mon-projet-de-vie/tampon/modeles/meteo.models.ts` | — |
| `PF-J1A-0849` | `WeatherCounts` | Interface / Contrat TS | Spécifique Jambe 1 (Démo · Gelée) | `web/src/app/mon-projet-de-vie/tampon/modeles/meteo.models.ts` | — |
| `PF-J1A-0850` | `WeatherReading` | Interface / Contrat TS | Spécifique Jambe 1 (Démo · Gelée) | `web/src/app/mon-projet-de-vie/tampon/modeles/meteo.models.ts` | — |
| `PF-J1A-0851` | `BankImportRelais.analyser` | Méthode publique TS | Spécifique Jambe 1 (Démo · Gelée) | `web/src/app/mon-projet-de-vie/ui/bank-import.relais.ts` | (budgetId?: string) |
| `PF-J1A-0852` | `BankImportRelais.basculerLigne` | Méthode publique TS | Spécifique Jambe 1 (Démo · Gelée) | `web/src/app/mon-projet-de-vie/ui/bank-import.relais.ts` | (fingerprint: string, checked: boolean) |
| `PF-J1A-0853` | `BankImportRelais.changerPoste` | Méthode publique TS | Spécifique Jambe 1 (Démo · Gelée) | `web/src/app/mon-projet-de-vie/ui/bank-import.relais.ts` | (fingerprint: string, costCenterRef: string) |
| `PF-J1A-0854` | `BankImportRelais.definirContenu` | Méthode publique TS | Spécifique Jambe 1 (Démo · Gelée) | `web/src/app/mon-projet-de-vie/ui/bank-import.relais.ts` | (texte: string) |
| `PF-J1A-0855` | `BankImportRelais.fermer` | Méthode publique TS | Spécifique Jambe 1 (Démo · Gelée) | `web/src/app/mon-projet-de-vie/ui/bank-import.relais.ts` | () |
| `PF-J1A-0856` | `BankImportRelais.importer` | Méthode publique TS | Spécifique Jambe 1 (Démo · Gelée) | `web/src/app/mon-projet-de-vie/ui/bank-import.relais.ts` | () |
| `PF-J1A-0857` | `BankImportRelais.lireFichier` | Méthode publique TS | Spécifique Jambe 1 (Démo · Gelée) | `web/src/app/mon-projet-de-vie/ui/bank-import.relais.ts` | (event: Event) |
| `PF-J1A-0858` | `BankImportRelais.ouvrir` | Méthode publique TS | Spécifique Jambe 1 (Démo · Gelée) | `web/src/app/mon-projet-de-vie/ui/bank-import.relais.ts` | () |
| `PF-J1A-0859` | `BpmActBudgetType.addRecurring` | Méthode publique TS | Spécifique Jambe 1 (Démo · Gelée) | `web/src/app/mon-projet-de-vie/vues/act-budget-type.ts` | (direction: Direction) |
| `PF-J1A-0860` | `BpmActBudgetType.keepLine` | Méthode publique TS | Spécifique Jambe 1 (Démo · Gelée) | `web/src/app/mon-projet-de-vie/vues/act-budget-type.ts` | (r: BudgetTypeRowDraft) |
| `PF-J1A-0861` | `BpmActBudgetType.removeLine` | Méthode publique TS | Spécifique Jambe 1 (Démo · Gelée) | `web/src/app/mon-projet-de-vie/vues/act-budget-type.ts` | (r: BudgetTypeRowDraft) |
| `PF-J1A-0862` | `BpmActBudgetType.saveAll` | Méthode publique TS | Spécifique Jambe 1 (Démo · Gelée) | `web/src/app/mon-projet-de-vie/vues/act-budget-type.ts` | () |
| `PF-J1A-0863` | `BpmActBudgetType.saveNewLine` | Méthode publique TS | Spécifique Jambe 1 (Démo · Gelée) | `web/src/app/mon-projet-de-vie/vues/act-budget-type.ts` | (n: BudgetTypeNewDraft) |
| `PF-J1A-0864` | `BpmActBudgetType.saveRow` | Méthode publique TS | Spécifique Jambe 1 (Démo · Gelée) | `web/src/app/mon-projet-de-vie/vues/act-budget-type.ts` | (r: BudgetTypeRowDraft) |
| `PF-J1A-0865` | `BpmActBudgetType.startEditing` | Méthode publique TS | Spécifique Jambe 1 (Démo · Gelée) | `web/src/app/mon-projet-de-vie/vues/act-budget-type.ts` | () |
| `PF-J1A-0866` | `BpmActBudgetType.stopEditing` | Méthode publique TS | Spécifique Jambe 1 (Démo · Gelée) | `web/src/app/mon-projet-de-vie/vues/act-budget-type.ts` | () |
| `PF-J1A-0867` | `BpmActBudgetTypeRelais.addLine` | Méthode publique TS | Spécifique Jambe 1 (Démo · Gelée) | `web/src/app/mon-projet-de-vie/vues/act-budget-type.relais.ts` | (direction: Direction) |
| `PF-J1A-0868` | `BpmActBudgetTypeRelais.askRemove` | Méthode publique TS | Spécifique Jambe 1 (Démo · Gelée) | `web/src/app/mon-projet-de-vie/vues/act-budget-type.relais.ts` | (id: string) |
| `PF-J1A-0869` | `BpmActBudgetTypeRelais.countsInCycle` | Méthode publique TS | Spécifique Jambe 1 (Démo · Gelée) | `web/src/app/mon-projet-de-vie/vues/act-budget-type.relais.ts` | (r: BudgetTypeRowDraft) |
| `PF-J1A-0870` | `BpmActBudgetTypeRelais.dropNew` | Méthode publique TS | Spécifique Jambe 1 (Démo · Gelée) | `web/src/app/mon-projet-de-vie/vues/act-budget-type.relais.ts` | (key: string) |
| `PF-J1A-0871` | `BpmActBudgetTypeRelais.isDirty` | Méthode publique TS | Spécifique Jambe 1 (Démo · Gelée) | `web/src/app/mon-projet-de-vie/vues/act-budget-type.relais.ts` | (r: BudgetTypeRowDraft) |
| `PF-J1A-0872` | `BpmActBudgetTypeRelais.isLeaving` | Méthode publique TS | Spécifique Jambe 1 (Démo · Gelée) | `web/src/app/mon-projet-de-vie/vues/act-budget-type.relais.ts` | (r: BudgetTypeRowDraft) |
| `PF-J1A-0873` | `BpmActBudgetTypeRelais.keepLine` | Méthode publique TS | Spécifique Jambe 1 (Démo · Gelée) | `web/src/app/mon-projet-de-vie/vues/act-budget-type.relais.ts` | (r: BudgetTypeRowDraft) |
| `PF-J1A-0874` | `BpmActBudgetTypeRelais.patch` | Méthode publique TS | Spécifique Jambe 1 (Démo · Gelée) | `web/src/app/mon-projet-de-vie/vues/act-budget-type.relais.ts` | (id: string, p: Partial<BudgetTypeRowDraft>) |
| `PF-J1A-0875` | `BpmActBudgetTypeRelais.patchNew` | Méthode publique TS | Spécifique Jambe 1 (Démo · Gelée) | `web/src/app/mon-projet-de-vie/vues/act-budget-type.relais.ts` | (key: string, p: Partial<BudgetTypeNewDraft>) |
| `PF-J1A-0876` | `BpmActBudgetTypeRelais.removalNotice` | Méthode publique TS | Spécifique Jambe 1 (Démo · Gelée) | `web/src/app/mon-projet-de-vie/vues/act-budget-type.relais.ts` | (r: BudgetTypeRowDraft) |
| `PF-J1A-0877` | `BpmActBudgetTypeRelais.removeLine` | Méthode publique TS | Spécifique Jambe 1 (Démo · Gelée) | `web/src/app/mon-projet-de-vie/vues/act-budget-type.relais.ts` | (r: BudgetTypeRowDraft) |
| `PF-J1A-0878` | `BpmActBudgetTypeRelais.resetRow` | Méthode publique TS | Spécifique Jambe 1 (Démo · Gelée) | `web/src/app/mon-projet-de-vie/vues/act-budget-type.relais.ts` | (id: string) |
| `PF-J1A-0879` | `BpmActBudgetTypeRelais.saveAll` | Méthode publique TS | Spécifique Jambe 1 (Démo · Gelée) | `web/src/app/mon-projet-de-vie/vues/act-budget-type.relais.ts` | () |
| `PF-J1A-0880` | `BpmActBudgetTypeRelais.saveNewLine` | Méthode publique TS | Spécifique Jambe 1 (Démo · Gelée) | `web/src/app/mon-projet-de-vie/vues/act-budget-type.relais.ts` | (n: BudgetTypeNewDraft) |
| `PF-J1A-0881` | `BpmActBudgetTypeRelais.saveRow` | Méthode publique TS | Spécifique Jambe 1 (Démo · Gelée) | `web/src/app/mon-projet-de-vie/vues/act-budget-type.relais.ts` | (r: BudgetTypeRowDraft) |
| `PF-J1A-0882` | `BpmActBudgetTypeRelais.settledNotice` | Méthode publique TS | Spécifique Jambe 1 (Démo · Gelée) | `web/src/app/mon-projet-de-vie/vues/act-budget-type.relais.ts` | (r: BudgetTypeRowDraft) |
| `PF-J1A-0883` | `BpmActBudgetTypeRelais.settledToFix` | Méthode publique TS | Spécifique Jambe 1 (Démo · Gelée) | `web/src/app/mon-projet-de-vie/vues/act-budget-type.relais.ts` | (r: BudgetTypeRowDraft) |
| `PF-J1A-0884` | `BpmActBudgetTypeRelais.startEditing` | Méthode publique TS | Spécifique Jambe 1 (Démo · Gelée) | `web/src/app/mon-projet-de-vie/vues/act-budget-type.relais.ts` | () |
| `PF-J1A-0885` | `BpmActBudgetTypeRelais.stopEditing` | Méthode publique TS | Spécifique Jambe 1 (Démo · Gelée) | `web/src/app/mon-projet-de-vie/vues/act-budget-type.relais.ts` | () |
| `PF-J1A-0886` | `BpmBankImportDialog.open` | Méthode publique TS | Spécifique Jambe 1 (Démo · Gelée) | `web/src/app/mon-projet-de-vie/ui/bank-import-dialog.ts` | () |
| `PF-J1A-0887` | `BpmBilansController.formatAnnouncementTrace` | Méthode publique TS | Spécifique Jambe 1 (Démo · Gelée) | `web/src/app/mon-projet-de-vie/vie/bilans.controller.ts` | (t: { label: string; plannedDate?: string ¦ null; accountingDate?: string ¦ null }) |
| `PF-J1A-0888` | `BpmBilansController.formatPaymentTrace` | Méthode publique TS | Spécifique Jambe 1 (Démo · Gelée) | `web/src/app/mon-projet-de-vie/vie/bilans.controller.ts` | (t: { label: string; realizedDate?: string ¦ null; accountingDate?: string ¦ null }) |
| `PF-J1A-0889` | `BpmCapDialogRelais.effacerErreur` | Méthode publique TS | Spécifique Jambe 1 (Démo · Gelée) | `web/src/app/mon-projet-de-vie/ui/cap-dialog.relais.ts` | Nouvelle saisie : le refus précédent ne la concerne plus. |
| `PF-J1A-0890` | `BpmCapsController.fill` | Méthode publique TS | Spécifique Jambe 1 (Démo · Gelée) | `web/src/app/mon-projet-de-vie/vues/caps.controller.ts` | (c: CenterCapRow) |
| `PF-J1A-0891` | `BpmCapsController.open` | Méthode publique TS | Spécifique Jambe 1 (Démo · Gelée) | `web/src/app/mon-projet-de-vie/vues/caps.controller.ts` | (ref: string) |
| `PF-J1A-0892` | `BpmCapsController.openChooser` | Méthode publique TS | Spécifique Jambe 1 (Démo · Gelée) | `web/src/app/mon-projet-de-vie/vues/caps.controller.ts` | () |
| `PF-J1A-0893` | `BpmCapsController.overFocusDetail` | Méthode publique TS | Spécifique Jambe 1 (Démo · Gelée) | `web/src/app/mon-projet-de-vie/vues/caps.controller.ts` | (list: string) |
| `PF-J1A-0894` | `BpmCapsController.saved` | Méthode publique TS | Spécifique Jambe 1 (Démo · Gelée) | `web/src/app/mon-projet-de-vie/vues/caps.controller.ts` | (message: string) |
| `PF-J1A-0895` | `BpmCapsController.spendText` | Méthode publique TS | Spécifique Jambe 1 (Démo · Gelée) | `web/src/app/mon-projet-de-vie/vues/caps.controller.ts` | (c: CenterCapRow) |
| `PF-J1A-0896` | `BpmCapsController.stateText` | Méthode publique TS | Spécifique Jambe 1 (Démo · Gelée) | `web/src/app/mon-projet-de-vie/vues/caps.controller.ts` | (c: CenterCapRow) |
| `PF-J1A-0897` | `BpmCapsController.uncappedFocusDetail` | Méthode publique TS | Spécifique Jambe 1 (Démo · Gelée) | `web/src/app/mon-projet-de-vie/vues/caps.controller.ts` | (count: number) |
| `PF-J1A-0898` | `BpmCapsController.usedText` | Méthode publique TS | Spécifique Jambe 1 (Démo · Gelée) | `web/src/app/mon-projet-de-vie/vues/caps.controller.ts` | (c: CenterCapRow) |
| `PF-J1A-0899` | `BpmCenterController.closeDetail` | Méthode publique TS | Spécifique Jambe 1 (Démo · Gelée) | `web/src/app/mon-projet-de-vie/vues/center.controller.ts` | () |
| `PF-J1A-0900` | `BpmCenterController.closeEditor` | Méthode publique TS | Spécifique Jambe 1 (Démo · Gelée) | `web/src/app/mon-projet-de-vie/vues/center.controller.ts` | () |
| `PF-J1A-0901` | `BpmCenterController.lineQuery` | Méthode publique TS | Spécifique Jambe 1 (Démo · Gelée) | `web/src/app/mon-projet-de-vie/vues/center.controller.ts` | (l: RegisterLine) |
| `PF-J1A-0902` | `BpmCenterController.onCapSaved` | Méthode publique TS | Spécifique Jambe 1 (Démo · Gelée) | `web/src/app/mon-projet-de-vie/vues/center.controller.ts` | (text: string) |
| `PF-J1A-0903` | `BpmCenterController.onSaved` | Méthode publique TS | Spécifique Jambe 1 (Démo · Gelée) | `web/src/app/mon-projet-de-vie/vues/center.controller.ts` | (msg: string) |
| `PF-J1A-0904` | `BpmCenterController.openCreate` | Méthode publique TS | Spécifique Jambe 1 (Démo · Gelée) | `web/src/app/mon-projet-de-vie/vues/center.controller.ts` | () |
| `PF-J1A-0905` | `BpmCenterController.openEdit` | Méthode publique TS | Spécifique Jambe 1 (Démo · Gelée) | `web/src/app/mon-projet-de-vie/vues/center.controller.ts` | (l: RegisterLine) |
| `PF-J1A-0906` | `BpmCenterController.reviewNext` | Méthode publique TS | Spécifique Jambe 1 (Démo · Gelée) | `web/src/app/mon-projet-de-vie/vues/center.controller.ts` | () |
| `PF-J1A-0907` | `BpmClosingController.afficherTout` | Méthode publique TS | Spécifique Jambe 1 (Démo · Gelée) | `web/src/app/mon-projet-de-vie/vie/closing.controller.ts` | (group: ClosingGroup) |
| `PF-J1A-0908` | `BpmClosingController.capSaved` | Méthode publique TS | Spécifique Jambe 1 (Démo · Gelée) | `web/src/app/mon-projet-de-vie/vie/closing.controller.ts` | (text: string) |
| `PF-J1A-0909` | `BpmClosingController.closeLine` | Méthode publique TS | Spécifique Jambe 1 (Démo · Gelée) | `web/src/app/mon-projet-de-vie/vie/closing.controller.ts` | () |
| `PF-J1A-0910` | `BpmClosingController.decided` | Méthode publique TS | Spécifique Jambe 1 (Démo · Gelée) | `web/src/app/mon-projet-de-vie/vie/closing.controller.ts` | (text: string) |
| `PF-J1A-0911` | `BpmClosingController.defer` | Méthode publique TS | Spécifique Jambe 1 (Démo · Gelée) | `web/src/app/mon-projet-de-vie/vie/closing.controller.ts` | (p: ClosingPoint, toPeriodKey: string ¦ null) |
| `PF-J1A-0912` | `BpmClosingController.deferNotice` | Méthode publique TS | Spécifique Jambe 1 (Démo · Gelée) | `web/src/app/mon-projet-de-vie/vie/closing.controller.ts` | (label: string, periodLabel: string, targetLabel: string ¦ null) |
| `PF-J1A-0913` | `BpmClosingController.editLine` | Méthode publique TS | Spécifique Jambe 1 (Démo · Gelée) | `web/src/app/mon-projet-de-vie/vie/closing.controller.ts` | (line: RegisterLine) |
| `PF-J1A-0914` | `BpmClosingController.finalize` | Méthode publique TS | Spécifique Jambe 1 (Démo · Gelée) | `web/src/app/mon-projet-de-vie/vie/closing.controller.ts` | () |
| `PF-J1A-0915` | `BpmClosingController.finalizeNotice` | Méthode publique TS | Spécifique Jambe 1 (Démo · Gelée) | `web/src/app/mon-projet-de-vie/vie/closing.controller.ts` | (periodLabel: string, result: number, nextLabel: string, deferredCount: number) |
| `PF-J1A-0916` | `BpmClosingController.fix` | Méthode publique TS | Spécifique Jambe 1 (Démo · Gelée) | `web/src/app/mon-projet-de-vie/vie/closing.controller.ts` | (p: ClosingPoint) |
| `PF-J1A-0917` | `BpmClosingController.fixable` | Méthode publique TS | Spécifique Jambe 1 (Démo · Gelée) | `web/src/app/mon-projet-de-vie/vie/closing.controller.ts` | (p: ClosingPoint) |
| `PF-J1A-0918` | `BpmClosingController.fixCheck` | Méthode publique TS | Spécifique Jambe 1 (Démo · Gelée) | `web/src/app/mon-projet-de-vie/vie/closing.controller.ts` | (f: ClosingFix) |
| `PF-J1A-0919` | `BpmClosingController.foldAll` | Méthode publique TS | Spécifique Jambe 1 (Démo · Gelée) | `web/src/app/mon-projet-de-vie/vie/closing.controller.ts` | (value: boolean) |
| `PF-J1A-0920` | `BpmClosingController.goTo` | Méthode publique TS | Spécifique Jambe 1 (Démo · Gelée) | `web/src/app/mon-projet-de-vie/vie/closing.controller.ts` | (id: string) |
| `PF-J1A-0921` | `BpmClosingController.isFresh` | Méthode publique TS | Spécifique Jambe 1 (Démo · Gelée) | `web/src/app/mon-projet-de-vie/vie/closing.controller.ts` | (p: ClosingPoint) |
| `PF-J1A-0922` | `BpmClosingController.natureSummary` | Méthode publique TS | Spécifique Jambe 1 (Démo · Gelée) | `web/src/app/mon-projet-de-vie/vie/closing.controller.ts` | (natures: Bilan['natures']) |
| `PF-J1A-0923` | `BpmClosingController.openLine` | Méthode publique TS | Spécifique Jambe 1 (Démo · Gelée) | `web/src/app/mon-projet-de-vie/vie/closing.controller.ts` | (id: string ¦ null) |
| `PF-J1A-0924` | `BpmClosingController.ouvertsAffiches` | Méthode publique TS | Spécifique Jambe 1 (Démo · Gelée) | `web/src/app/mon-projet-de-vie/vie/closing.controller.ts` | (group: ClosingGroup) |
| `PF-J1A-0925` | `BpmClosingController.pending` | Méthode publique TS | Spécifique Jambe 1 (Démo · Gelée) | `web/src/app/mon-projet-de-vie/vie/closing.controller.ts` | ---------- points ---------- |
| `PF-J1A-0926` | `BpmClosingController.runningFocusTitle` | Méthode publique TS | Spécifique Jambe 1 (Démo · Gelée) | `web/src/app/mon-projet-de-vie/vie/closing.controller.ts` | (periodLabel: string, openCount: number) |
| `PF-J1A-0927` | `BpmClosingController.runPrimary` | Méthode publique TS | Spécifique Jambe 1 (Démo · Gelée) | `web/src/app/mon-projet-de-vie/vie/closing.controller.ts` | () |
| `PF-J1A-0928` | `BpmClosingController.saved` | Méthode publique TS | Spécifique Jambe 1 (Démo · Gelée) | `web/src/app/mon-projet-de-vie/vie/closing.controller.ts` | (text: string) |
| `PF-J1A-0929` | `BpmClosingController.settle` | Méthode publique TS | Spécifique Jambe 1 (Démo · Gelée) | `web/src/app/mon-projet-de-vie/vie/closing.controller.ts` | (p: ClosingPoint) |
| `PF-J1A-0930` | `BpmClosingController.targetsOf` | Méthode publique TS | Spécifique Jambe 1 (Démo · Gelée) | `web/src/app/mon-projet-de-vie/vie/closing.controller.ts` | (p: ClosingPoint) |
| `PF-J1A-0931` | `BpmClosingController.timeOf` | Méthode publique TS | Spécifique Jambe 1 (Démo · Gelée) | `web/src/app/mon-projet-de-vie/vie/closing.controller.ts` | (p: ClosingPoint) |
| `PF-J1A-0932` | `BpmClosingController.toggle` | Méthode publique TS | Spécifique Jambe 1 (Démo · Gelée) | `web/src/app/mon-projet-de-vie/vie/closing.controller.ts` | (key: SectionKey) |
| `PF-J1A-0933` | `BpmClosingController.whereTo` | Méthode publique TS | Spécifique Jambe 1 (Démo · Gelée) | `web/src/app/mon-projet-de-vie/vie/closing.controller.ts` | (p: ClosingPoint) |
| `PF-J1A-0934` | `BpmEntryFlowRelais.close` | Méthode publique TS | Spécifique Jambe 1 (Démo · Gelée) | `web/src/app/mon-projet-de-vie/ui/entry-flow.relais.ts` | (clearOnClose: string[]) |
| `PF-J1A-0935` | `BpmEnvelopeDialogRelais.save` | Méthode publique TS | Spécifique Jambe 1 (Démo · Gelée) | `web/src/app/mon-projet-de-vie/projets/funding-dialogs.relais.ts` | (b: ProjectBudget, total: number ¦ null, source: FundingSource) |
| `PF-J1A-0936` | `BpmExpensesController.capSaved` | Méthode publique TS | Spécifique Jambe 1 (Démo · Gelée) | `web/src/app/mon-projet-de-vie/vues/expenses.controller.ts` | (message: string) |
| `PF-J1A-0937` | `BpmExpensesController.clearAll` | Méthode publique TS | Spécifique Jambe 1 (Démo · Gelée) | `web/src/app/mon-projet-de-vie/vues/expenses.controller.ts` | () |
| `PF-J1A-0938` | `BpmExpensesController.clearOne` | Méthode publique TS | Spécifique Jambe 1 (Démo · Gelée) | `web/src/app/mon-projet-de-vie/vues/expenses.controller.ts` | (key: string) |
| `PF-J1A-0939` | `BpmExpensesController.clearRefine` | Méthode publique TS | Spécifique Jambe 1 (Démo · Gelée) | `web/src/app/mon-projet-de-vie/vues/expenses.controller.ts` | () |
| `PF-J1A-0940` | `BpmExpensesController.closeDetail` | Méthode publique TS | Spécifique Jambe 1 (Démo · Gelée) | `web/src/app/mon-projet-de-vie/vues/expenses.controller.ts` | () |
| `PF-J1A-0941` | `BpmExpensesController.closeEditor` | Méthode publique TS | Spécifique Jambe 1 (Démo · Gelée) | `web/src/app/mon-projet-de-vie/vues/expenses.controller.ts` | () |
| `PF-J1A-0942` | `BpmExpensesController.expandAllGroups` | Méthode publique TS | Spécifique Jambe 1 (Démo · Gelée) | `web/src/app/mon-projet-de-vie/vues/expenses.controller.ts` | (open: boolean) |
| `PF-J1A-0943` | `BpmExpensesController.focusLineDetail` | Méthode publique TS | Spécifique Jambe 1 (Démo · Gelée) | `web/src/app/mon-projet-de-vie/vues/expenses.controller.ts` | (line: RegisterLine) |
| `PF-J1A-0944` | `BpmExpensesController.groupCap` | Méthode publique TS | Spécifique Jambe 1 (Démo · Gelée) | `web/src/app/mon-projet-de-vie/vues/expenses.controller.ts` | Plafond d'un poste quand le registre lit une période du budget de vie, regroupé par poste. |
| `PF-J1A-0945` | `BpmExpensesController.isNoneGroup` | Méthode publique TS | Spécifique Jambe 1 (Démo · Gelée) | `web/src/app/mon-projet-de-vie/vues/expenses.controller.ts` | (key: string) |
| `PF-J1A-0946` | `BpmExpensesController.lineQuery` | Méthode publique TS | Spécifique Jambe 1 (Démo · Gelée) | `web/src/app/mon-projet-de-vie/vues/expenses.controller.ts` | (l: RegisterLine) |
| `PF-J1A-0947` | `BpmExpensesController.onSaved` | Méthode publique TS | Spécifique Jambe 1 (Démo · Gelée) | `web/src/app/mon-projet-de-vie/vues/expenses.controller.ts` | (msg: string) |
| `PF-J1A-0948` | `BpmExpensesController.onSearch` | Méthode publique TS | Spécifique Jambe 1 (Démo · Gelée) | `web/src/app/mon-projet-de-vie/vues/expenses.controller.ts` | (value: string) |
| `PF-J1A-0949` | `BpmExpensesController.openCap` | Méthode publique TS | Spécifique Jambe 1 (Démo · Gelée) | `web/src/app/mon-projet-de-vie/vues/expenses.controller.ts` | (event: Event, ref: string) |
| `PF-J1A-0950` | `BpmExpensesController.openCreate` | Méthode publique TS | Spécifique Jambe 1 (Démo · Gelée) | `web/src/app/mon-projet-de-vie/vues/expenses.controller.ts` | () |
| `PF-J1A-0951` | `BpmExpensesController.openEdit` | Méthode publique TS | Spécifique Jambe 1 (Démo · Gelée) | `web/src/app/mon-projet-de-vie/vues/expenses.controller.ts` | (l: RegisterLine) |
| `PF-J1A-0952` | `BpmExpensesController.openNetCents` | Méthode publique TS | Spécifique Jambe 1 (Démo · Gelée) | `web/src/app/mon-projet-de-vie/vues/expenses.controller.ts` | Reste à régler net (à recevoir − à payer) : la ligne du bas du cadre « Solde des flux réglés ». |
| `PF-J1A-0953` | `BpmExpensesController.reviewNext` | Méthode publique TS | Spécifique Jambe 1 (Démo · Gelée) | `web/src/app/mon-projet-de-vie/vues/expenses.controller.ts` | () |
| `PF-J1A-0954` | `BpmExpensesController.rowStatus` | Méthode publique TS | Spécifique Jambe 1 (Démo · Gelée) | `web/src/app/mon-projet-de-vie/vues/expenses.controller.ts` | État source de la ligne : réglée = « recorded », ouverte = « pending », sinon non réalisée. |
| `PF-J1A-0955` | `BpmExpensesController.setBudget` | Méthode publique TS | Spécifique Jambe 1 (Démo · Gelée) | `web/src/app/mon-projet-de-vie/vues/expenses.controller.ts` | (v: string) |
| `PF-J1A-0956` | `BpmExpensesController.setDateBasis` | Méthode publique TS | Spécifique Jambe 1 (Démo · Gelée) | `web/src/app/mon-projet-de-vie/vues/expenses.controller.ts` | (value: string) |
| `PF-J1A-0957` | `BpmExpensesController.setDirection` | Méthode publique TS | Spécifique Jambe 1 (Démo · Gelée) | `web/src/app/mon-projet-de-vie/vues/expenses.controller.ts` | ---------- filtres ---------- |
| `PF-J1A-0958` | `BpmExpensesController.setGroup` | Méthode publique TS | Spécifique Jambe 1 (Démo · Gelée) | `web/src/app/mon-projet-de-vie/vues/expenses.controller.ts` | (g: string) |
| `PF-J1A-0959` | `BpmExpensesController.setGroupExpanded` | Méthode publique TS | Spécifique Jambe 1 (Démo · Gelée) | `web/src/app/mon-projet-de-vie/vues/expenses.controller.ts` | (key: string, open: boolean) |
| `PF-J1A-0960` | `BpmExpensesController.setNature` | Méthode publique TS | Spécifique Jambe 1 (Démo · Gelée) | `web/src/app/mon-projet-de-vie/vues/expenses.controller.ts` | Une nature ne classe que des charges : la choisir ramène le sens sur « Charges ». |
| `PF-J1A-0961` | `BpmExpensesController.setWindow` | Méthode publique TS | Spécifique Jambe 1 (Démo · Gelée) | `web/src/app/mon-projet-de-vie/vues/expenses.controller.ts` | (k: 'from' ¦ 'to', v: string) |
| `PF-J1A-0962` | `BpmExpensesController.showDate` | Méthode publique TS | Spécifique Jambe 1 (Démo · Gelée) | `web/src/app/mon-projet-de-vie/vues/expenses.controller.ts` | Lecture libre centrée sur la date prévue de la ligne demandée (sans changer le cycle). |
| `PF-J1A-0963` | `BpmFormDraft.clear` | Méthode publique TS | Spécifique Jambe 1 (Démo · Gelée) | `web/src/app/mon-projet-de-vie/ui/form-draft.ts` | () |
| `PF-J1A-0964` | `BpmFormDraft.save` | Méthode publique TS | Spécifique Jambe 1 (Démo · Gelée) | `web/src/app/mon-projet-de-vie/ui/form-draft.ts` | () |
| `PF-J1A-0965` | `BpmGoalEditor.save` | Méthode publique TS | Spécifique Jambe 1 (Démo · Gelée) | `web/src/app/mon-projet-de-vie/vues/vision-goal-editor.ts` | () |
| `PF-J1A-0966` | `BpmGoalEditorRelais.clearDraft` | Méthode publique TS | Spécifique Jambe 1 (Démo · Gelée) | `web/src/app/mon-projet-de-vie/vues/vision-goal-editor.relais.ts` | () |
| `PF-J1A-0967` | `BpmGoalEditorRelais.err` | Méthode publique TS | Spécifique Jambe 1 (Démo · Gelée) | `web/src/app/mon-projet-de-vie/vues/vision-goal-editor.relais.ts` | (field: string) |
| `PF-J1A-0968` | `BpmGoalEditorRelais.init` | Méthode publique TS | Spécifique Jambe 1 (Démo · Gelée) | `web/src/app/mon-projet-de-vie/vues/vision-goal-editor.relais.ts` | (g: LifeGoal ¦ null) |
| `PF-J1A-0969` | `BpmGoalEditorRelais.save` | Méthode publique TS | Spécifique Jambe 1 (Démo · Gelée) | `web/src/app/mon-projet-de-vie/vues/vision-goal-editor.relais.ts` | (g: LifeGoal ¦ null) |
| `PF-J1A-0970` | `BpmLineDetail.approvePendingAndSettle` | Méthode publique TS | Spécifique Jambe 1 (Démo · Gelée) | `web/src/app/mon-projet-de-vie/ui/line-detail.ts` | (po: PendingOverrun) |
| `PF-J1A-0971` | `BpmLineDetail.authorizeAndSettle` | Méthode publique TS | Spécifique Jambe 1 (Démo · Gelée) | `web/src/app/mon-projet-de-vie/ui/line-detail.ts` | () |
| `PF-J1A-0972` | `BpmLineDetail.cancel` | Méthode publique TS | Spécifique Jambe 1 (Démo · Gelée) | `web/src/app/mon-projet-de-vie/ui/line-detail.ts` | (v: LineDetail) |
| `PF-J1A-0973` | `BpmLineDetail.cancelEntry` | Méthode publique TS | Spécifique Jambe 1 (Démo · Gelée) | `web/src/app/mon-projet-de-vie/ui/line-detail.ts` | (v: LineDetail) |
| `PF-J1A-0974` | `BpmLineDetail.deleteDefinition` | Méthode publique TS | Spécifique Jambe 1 (Démo · Gelée) | `web/src/app/mon-projet-de-vie/ui/line-detail.ts` | (v: LineDetail) |
| `PF-J1A-0975` | `BpmLineDetail.grantShareAndSettle` | Méthode publique TS | Spécifique Jambe 1 (Démo · Gelée) | `web/src/app/mon-projet-de-vie/ui/line-detail.ts` | (gap: ShareGap) |
| `PF-J1A-0976` | `BpmLineDetail.restoreOccurrence` | Méthode publique TS | Spécifique Jambe 1 (Démo · Gelée) | `web/src/app/mon-projet-de-vie/ui/line-detail.ts` | (v: LineDetail, s: NonNullable<LineDetail['skipped']>[number]) |
| `PF-J1A-0977` | `BpmLineDetail.settle` | Méthode publique TS | Spécifique Jambe 1 (Démo · Gelée) | `web/src/app/mon-projet-de-vie/ui/line-detail.ts` | (v: LineDetail, fund?: { notice: string }) |
| `PF-J1A-0978` | `BpmLineDetail.skipOccurrence` | Méthode publique TS | Spécifique Jambe 1 (Démo · Gelée) | `web/src/app/mon-projet-de-vie/ui/line-detail.ts` | (v: LineDetail) |
| `PF-J1A-0979` | `BpmLineDetailRelais.approvePendingAndSettle` | Méthode publique TS | Spécifique Jambe 1 (Démo · Gelée) | `web/src/app/mon-projet-de-vie/ui/line-detail.relais.ts` | (po: PendingOverrun) |
| `PF-J1A-0980` | `BpmLineDetailRelais.authorizeAndSettle` | Méthode publique TS | Spécifique Jambe 1 (Démo · Gelée) | `web/src/app/mon-projet-de-vie/ui/line-detail.relais.ts` | () |
| `PF-J1A-0981` | `BpmLineDetailRelais.cancel` | Méthode publique TS | Spécifique Jambe 1 (Démo · Gelée) | `web/src/app/mon-projet-de-vie/ui/line-detail.relais.ts` | (v: LineDetail) |
| `PF-J1A-0982` | `BpmLineDetailRelais.cancelEntry` | Méthode publique TS | Spécifique Jambe 1 (Démo · Gelée) | `web/src/app/mon-projet-de-vie/ui/line-detail.relais.ts` | (v: LineDetail) |
| `PF-J1A-0983` | `BpmLineDetailRelais.deleteDefinition` | Méthode publique TS | Spécifique Jambe 1 (Démo · Gelée) | `web/src/app/mon-projet-de-vie/ui/line-detail.relais.ts` | (v: LineDetail) |
| `PF-J1A-0984` | `BpmLineDetailRelais.grantShareAndSettle` | Méthode publique TS | Spécifique Jambe 1 (Démo · Gelée) | `web/src/app/mon-projet-de-vie/ui/line-detail.relais.ts` | (_gap: ShareGap) |
| `PF-J1A-0985` | `BpmLineDetailRelais.restoreOccurrence` | Méthode publique TS | Spécifique Jambe 1 (Démo · Gelée) | `web/src/app/mon-projet-de-vie/ui/line-detail.relais.ts` | (v: LineDetail, s: NonNullable<LineDetail['skipped']>[number]) |
| `PF-J1A-0986` | `BpmLineDetailRelais.settle` | Méthode publique TS | Spécifique Jambe 1 (Démo · Gelée) | `web/src/app/mon-projet-de-vie/ui/line-detail.relais.ts` | (v: LineDetail, fund?: { notice: string }) |
| `PF-J1A-0987` | `BpmLineDetailRelais.settleWarnings` | Méthode publique TS | Spécifique Jambe 1 (Démo · Gelée) | `web/src/app/mon-projet-de-vie/ui/line-detail.relais.ts` | (v: LineDetail) |
| `PF-J1A-0988` | `BpmLineDetailRelais.skipOccurrence` | Méthode publique TS | Spécifique Jambe 1 (Démo · Gelée) | `web/src/app/mon-projet-de-vie/ui/line-detail.relais.ts` | (v: LineDetail) |
| `PF-J1A-0989` | `BpmObjectifRelais.createGoal` | Méthode publique TS | Spécifique Jambe 1 (Démo · Gelée) | `web/src/app/mon-projet-de-vie/vues/objectif.relais.ts` | () |
| `PF-J1A-0990` | `BpmObjectifRelais.pickYear` | Méthode publique TS | Spécifique Jambe 1 (Démo · Gelée) | `web/src/app/mon-projet-de-vie/vues/objectif.relais.ts` | (value: string) |
| `PF-J1A-0991` | `BpmObjectifRelais.reset` | Méthode publique TS | Spécifique Jambe 1 (Démo · Gelée) | `web/src/app/mon-projet-de-vie/vues/objectif.relais.ts` | () |
| `PF-J1A-0992` | `BpmObjectifRelais.save` | Méthode publique TS | Spécifique Jambe 1 (Démo · Gelée) | `web/src/app/mon-projet-de-vie/vues/objectif.relais.ts` | () |
| `PF-J1A-0993` | `BpmObjectifRelais.set` | Méthode publique TS | Spécifique Jambe 1 (Démo · Gelée) | `web/src/app/mon-projet-de-vie/vues/objectif.relais.ts` | (field: keyof ObjectifDraft, value: string) |
| `PF-J1A-0994` | `BpmOperationEditor.save` | Méthode publique TS | Spécifique Jambe 1 (Démo · Gelée) | `web/src/app/mon-projet-de-vie/ui/operation-editor.ts` | (fund = false) |
| `PF-J1A-0995` | `BpmOperationEditorRelais.clearDraft` | Méthode publique TS | Spécifique Jambe 1 (Démo · Gelée) | `web/src/app/mon-projet-de-vie/ui/operation-editor.relais.ts` | () |
| `PF-J1A-0996` | `BpmOperationEditorRelais.fieldErr` | Méthode publique TS | Spécifique Jambe 1 (Démo · Gelée) | `web/src/app/mon-projet-de-vie/ui/operation-editor.relais.ts` | (name: string) |
| `PF-J1A-0997` | `BpmOperationEditorRelais.init` | Méthode publique TS | Spécifique Jambe 1 (Démo · Gelée) | `web/src/app/mon-projet-de-vie/ui/operation-editor.relais.ts` | () |
| `PF-J1A-0998` | `BpmOperationEditorRelais.keepPlanned` | Méthode publique TS | Spécifique Jambe 1 (Démo · Gelée) | `web/src/app/mon-projet-de-vie/ui/operation-editor.relais.ts` | Refus d'autorisation écarté : la dépense reste prévue. |
| `PF-J1A-0999` | `BpmOperationEditorRelais.save` | Méthode publique TS | Spécifique Jambe 1 (Démo · Gelée) | `web/src/app/mon-projet-de-vie/ui/operation-editor.relais.ts` | (fund = false) |
| `PF-J1A-1000` | `BpmOperationEditorRelais.selectBudget` | Méthode publique TS | Spécifique Jambe 1 (Démo · Gelée) | `web/src/app/mon-projet-de-vie/ui/operation-editor.relais.ts` | (id: string) |
| `PF-J1A-1001` | `BpmOperationEditorRelais.setDirection` | Méthode publique TS | Spécifique Jambe 1 (Démo · Gelée) | `web/src/app/mon-projet-de-vie/ui/operation-editor.relais.ts` | (d: Direction) |
| `PF-J1A-1002` | `BpmOperationEditorRelais.setRealized` | Méthode publique TS | Spécifique Jambe 1 (Démo · Gelée) | `web/src/app/mon-projet-de-vie/ui/operation-editor.relais.ts` | (value: boolean) |
| `PF-J1A-1003` | `BpmOperationEditorRelais.toggleCadence` | Méthode publique TS | Spécifique Jambe 1 (Démo · Gelée) | `web/src/app/mon-projet-de-vie/ui/operation-editor.relais.ts` | () |
| `PF-J1A-1004` | `BpmPatrimoineOverviewRelais.createAsset` | Méthode publique TS | Spécifique Jambe 1 (Démo · Gelée) | `web/src/app/mon-projet-de-vie/vues/patrimoine-overview.relais.ts` | (draft: CreateAssetDraft) |
| `PF-J1A-1005` | `BpmPatrimoineOverviewRelais.disposeAsset` | Méthode publique TS | Spécifique Jambe 1 (Démo · Gelée) | `web/src/app/mon-projet-de-vie/vues/patrimoine-overview.relais.ts` | (draft: DisposeAssetDraft) |
| `PF-J1A-1006` | `BpmPatrimoineOverviewRelais.revalueAsset` | Méthode publique TS | Spécifique Jambe 1 (Démo · Gelée) | `web/src/app/mon-projet-de-vie/vues/patrimoine-overview.relais.ts` | (draft: RevalueAssetDraft) |
| `PF-J1A-1007` | `BpmPatrimoineOverviewRelais.updateAsset` | Méthode publique TS | Spécifique Jambe 1 (Démo · Gelée) | `web/src/app/mon-projet-de-vie/vues/patrimoine-overview.relais.ts` | (draft: UpdateAssetDraft) |
| `PF-J1A-1008` | `BpmProfilePickerRelais.openProfile` | Méthode publique TS | Spécifique Jambe 1 (Démo · Gelée) | `web/src/app/mon-projet-de-vie/ui/profile-picker.relais.ts` | () |
| `PF-J1A-1009` | `BpmProjectController.abandonProject` | Méthode publique TS | Spécifique Jambe 1 (Démo · Gelée) | `web/src/app/mon-projet-de-vie/projets/project.controller.ts` | () |
| `PF-J1A-1010` | `BpmProjectController.addExpense` | Méthode publique TS | Spécifique Jambe 1 (Démo · Gelée) | `web/src/app/mon-projet-de-vie/projets/project.controller.ts` | (taskId: string ¦ null) |
| `PF-J1A-1011` | `BpmProjectController.attach` | Méthode publique TS | Spécifique Jambe 1 (Démo · Gelée) | `web/src/app/mon-projet-de-vie/projets/project.controller.ts` | (taskId: string) |
| `PF-J1A-1012` | `BpmProjectController.bill` | Méthode publique TS | Spécifique Jambe 1 (Démo · Gelée) | `web/src/app/mon-projet-de-vie/projets/project.controller.ts` | (budgetId?: string) |
| `PF-J1A-1013` | `BpmProjectController.cadenceLabel` | Méthode publique TS | Spécifique Jambe 1 (Démo · Gelée) | `web/src/app/mon-projet-de-vie/projets/project.controller.ts` | (c: ReturnCadence) |
| `PF-J1A-1014` | `BpmProjectController.closeCharge` | Méthode publique TS | Spécifique Jambe 1 (Démo · Gelée) | `web/src/app/mon-projet-de-vie/projets/project.controller.ts` | () |
| `PF-J1A-1015` | `BpmProjectController.decide` | Méthode publique TS | Spécifique Jambe 1 (Démo · Gelée) | `web/src/app/mon-projet-de-vie/projets/project.controller.ts` | (o: ProjectOverrun, decision: 'approve' ¦ 'refuse') |
| `PF-J1A-1016` | `BpmProjectController.load` | Méthode publique TS | Spécifique Jambe 1 (Démo · Gelée) | `web/src/app/mon-projet-de-vie/projets/project.controller.ts` | () |
| `PF-J1A-1017` | `BpmProjectController.onSaved` | Méthode publique TS | Spécifique Jambe 1 (Démo · Gelée) | `web/src/app/mon-projet-de-vie/projets/project.controller.ts` | (message: string) |
| `PF-J1A-1018` | `BpmProjectController.projectSaved` | Méthode publique TS | Spécifique Jambe 1 (Démo · Gelée) | `web/src/app/mon-projet-de-vie/projets/project.controller.ts` | () |
| `PF-J1A-1019` | `BpmProjectController.projectsBasePath` | Méthode publique TS | Spécifique Jambe 1 (Démo · Gelée) | `web/src/app/mon-projet-de-vie/projets/project.controller.ts` | () |
| `PF-J1A-1020` | `BpmProjectController.projectScopeText` | Méthode publique TS | Spécifique Jambe 1 (Démo · Gelée) | `web/src/app/mon-projet-de-vie/projets/project.controller.ts` | (title: string, visibleCount: number, totalCount: number) |
| `PF-J1A-1021` | `BpmProjectController.resumeProject` | Méthode publique TS | Spécifique Jambe 1 (Démo · Gelée) | `web/src/app/mon-projet-de-vie/projets/project.controller.ts` | () |
| `PF-J1A-1022` | `BpmProjectController.runNextAction` | Méthode publique TS | Spécifique Jambe 1 (Démo · Gelée) | `web/src/app/mon-projet-de-vie/projets/project.controller.ts` | () |
| `PF-J1A-1023` | `BpmProjectController.shareSaved` | Méthode publique TS | Spécifique Jambe 1 (Démo · Gelée) | `web/src/app/mon-projet-de-vie/projets/project.controller.ts` | (message: string) |
| `PF-J1A-1024` | `BpmProjectController.showTask` | Méthode publique TS | Spécifique Jambe 1 (Démo · Gelée) | `web/src/app/mon-projet-de-vie/projets/project.controller.ts` | Ouvre la fenêtre de la tâche, au besoin sur sa part (demande) ou ses dépenses. |
| `PF-J1A-1025` | `BpmProjectController.statusLabel` | Méthode publique TS | Spécifique Jambe 1 (Démo · Gelée) | `web/src/app/mon-projet-de-vie/projets/project.controller.ts` | (s: TaskStatus) |
| `PF-J1A-1026` | `BpmProjectController.taskSaved` | Méthode publique TS | Spécifique Jambe 1 (Démo · Gelée) | `web/src/app/mon-projet-de-vie/projets/project.controller.ts` | (text: string) |
| `PF-J1A-1027` | `BpmProjectController.timeWidth` | Méthode publique TS | Spécifique Jambe 1 (Démo · Gelée) | `web/src/app/mon-projet-de-vie/projets/project.controller.ts` | (t: BpmTaskCard) |
| `PF-J1A-1028` | `BpmProjectEditorRelais.clearDraft` | Méthode publique TS | Spécifique Jambe 1 (Démo · Gelée) | `web/src/app/mon-projet-de-vie/projets/project-editors.relais.ts` | () |
| `PF-J1A-1029` | `BpmProjectEditorRelais.connectDraft` | Méthode publique TS | Spécifique Jambe 1 (Démo · Gelée) | `web/src/app/mon-projet-de-vie/projets/project-editors.relais.ts` | (target: object, p: CoreProject ¦ null) |
| `PF-J1A-1030` | `BpmProjectFlowsRelais.ouvrirEdition` | Méthode publique TS | Spécifique Jambe 1 (Démo · Gelée) | `web/src/app/mon-projet-de-vie/ui/project-flows.relais.ts` | (coreProjectId: string, line: RegisterLine) |
| `PF-J1A-1031` | `BpmProjectsController.adopt` | Méthode publique TS | Spécifique Jambe 1 (Démo · Gelée) | `web/src/app/mon-projet-de-vie/projets/projects.controller.ts` | () |
| `PF-J1A-1032` | `BpmProjectsController.bill` | Méthode publique TS | Spécifique Jambe 1 (Démo · Gelée) | `web/src/app/mon-projet-de-vie/projets/projects.controller.ts` | () |
| `PF-J1A-1033` | `BpmProjectsController.decide` | Méthode publique TS | Spécifique Jambe 1 (Démo · Gelée) | `web/src/app/mon-projet-de-vie/projets/projects.controller.ts` | (o: ProjectOverrun, decision: 'approve' ¦ 'refuse') |
| `PF-J1A-1034` | `BpmProjectsController.envelopeSaved` | Méthode publique TS | Spécifique Jambe 1 (Démo · Gelée) | `web/src/app/mon-projet-de-vie/projets/projects.controller.ts` | (message: string) |
| `PF-J1A-1035` | `BpmProjectsController.init` | Méthode publique TS | Spécifique Jambe 1 (Démo · Gelée) | `web/src/app/mon-projet-de-vie/projets/projects.controller.ts` | () |
| `PF-J1A-1036` | `BpmProjectsController.load` | Méthode publique TS | Spécifique Jambe 1 (Démo · Gelée) | `web/src/app/mon-projet-de-vie/projets/projects.controller.ts` | () |
| `PF-J1A-1037` | `BpmProjectsController.openTask` | Méthode publique TS | Spécifique Jambe 1 (Démo · Gelée) | `web/src/app/mon-projet-de-vie/projets/projects.controller.ts` | (projectId = '') |
| `PF-J1A-1038` | `BpmProjectsController.pendingRequestsTitle` | Méthode publique TS | Spécifique Jambe 1 (Démo · Gelée) | `web/src/app/mon-projet-de-vie/projets/projects.controller.ts` | (count: number) |
| `PF-J1A-1039` | `BpmProjectsController.progressLabel` | Méthode publique TS | Spécifique Jambe 1 (Démo · Gelée) | `web/src/app/mon-projet-de-vie/projets/projects.controller.ts` | (p: BpmProjectCard) |
| `PF-J1A-1040` | `BpmProjectsController.progressTitle` | Méthode publique TS | Spécifique Jambe 1 (Démo · Gelée) | `web/src/app/mon-projet-de-vie/projets/projects.controller.ts` | (p: BpmProjectCard) |
| `PF-J1A-1041` | `BpmProjectsController.projectSaved` | Méthode publique TS | Spécifique Jambe 1 (Démo · Gelée) | `web/src/app/mon-projet-de-vie/projets/projects.controller.ts` | (project: { projectId: string; title: string }) |
| `PF-J1A-1042` | `BpmProjectsController.reviewStep` | Méthode publique TS | Spécifique Jambe 1 (Démo · Gelée) | `web/src/app/mon-projet-de-vie/projets/projects.controller.ts` | (p: BpmProjectCard) |
| `PF-J1A-1043` | `BpmProjectsController.scopeText` | Méthode publique TS | Spécifique Jambe 1 (Démo · Gelée) | `web/src/app/mon-projet-de-vie/projets/projects.controller.ts` | (visibleCount: number, totalCount: number) |
| `PF-J1A-1044` | `BpmProjectsController.summaryTitle` | Méthode publique TS | Spécifique Jambe 1 (Démo · Gelée) | `web/src/app/mon-projet-de-vie/projets/projects.controller.ts` | (visibleCount: number, fundedCount: number) |
| `PF-J1A-1045` | `BpmProjectsController.taskSaved` | Méthode publique TS | Spécifique Jambe 1 (Démo · Gelée) | `web/src/app/mon-projet-de-vie/projets/projects.controller.ts` | (message: string) |
| `PF-J1A-1046` | `BpmProjectsController.unfundedTitle` | Méthode publique TS | Spécifique Jambe 1 (Démo · Gelée) | `web/src/app/mon-projet-de-vie/projets/projects.controller.ts` | (count: number) |
| `PF-J1A-1047` | `BpmQuickSettleRelais.settle` | Méthode publique TS | Spécifique Jambe 1 (Démo · Gelée) | `web/src/app/mon-projet-de-vie/ui/quick-settle.relais.ts` | (line: SettleableLine) |
| `PF-J1A-1048` | `BpmReglementsRelais.choisir` | Méthode publique TS | Spécifique Jambe 1 (Démo · Gelée) | `web/src/app/mon-projet-de-vie/projets/reglements.relais.ts` | (valeur: string) |
| `PF-J1A-1049` | `BpmTaskEditorRelais.clearDraft` | Méthode publique TS | Spécifique Jambe 1 (Démo · Gelée) | `web/src/app/mon-projet-de-vie/projets/project-editors.relais.ts` | () |
| `PF-J1A-1050` | `BpmTaskEditorRelais.connectDraft` | Méthode publique TS | Spécifique Jambe 1 (Démo · Gelée) | `web/src/app/mon-projet-de-vie/projets/project-editors.relais.ts` | (target: object, task: BpmTaskCard ¦ null, defaultProjectId: string) |
| `PF-J1A-1051` | `BpmTaskEditorRelais.save` | Méthode publique TS | Spécifique Jambe 1 (Démo · Gelée) | `web/src/app/mon-projet-de-vie/projets/project-editors.relais.ts` | (form: TaskEditorForm, task: BpmTaskCard ¦ null, defaultProjectId: string) |
| `PF-J1A-1052` | `BpmTasksController.cancelDrag` | Méthode publique TS | Spécifique Jambe 1 (Démo · Gelée) | `web/src/app/mon-projet-de-vie/projets/tasks.controller.ts` | () |
| `PF-J1A-1053` | `BpmTasksController.capture` | Méthode publique TS | Spécifique Jambe 1 (Démo · Gelée) | `web/src/app/mon-projet-de-vie/projets/tasks.controller.ts` | (input: HTMLInputElement) |
| `PF-J1A-1054` | `BpmTasksController.changeStatus` | Méthode publique TS | Spécifique Jambe 1 (Démo · Gelée) | `web/src/app/mon-projet-de-vie/projets/tasks.controller.ts` | Commande du noyau 'changeTaskStatus', avec la version lue ; l'état du projet et les effets BPM sont annoncés. |
| `PF-J1A-1055` | `BpmTasksController.createdInProjectNotice` | Méthode publique TS | Spécifique Jambe 1 (Démo · Gelée) | `web/src/app/mon-projet-de-vie/projets/tasks.controller.ts` | (title: string, projectTitle: string ¦ null) |
| `PF-J1A-1056` | `BpmTasksController.destinations` | Méthode publique TS | Spécifique Jambe 1 (Démo · Gelée) | `web/src/app/mon-projet-de-vie/projets/tasks.controller.ts` | Projets proposés pour une tâche : les projets de la vie, et son projet actuel s'il est la racine du budget de vie. |
| `PF-J1A-1057` | `BpmTasksController.dropped` | Méthode publique TS | Spécifique Jambe 1 (Démo · Gelée) | `web/src/app/mon-projet-de-vie/projets/tasks.controller.ts` | (e: CdkDragDrop<TaskStatus, TaskStatus, BpmTaskCard>) |
| `PF-J1A-1058` | `BpmTasksController.init` | Méthode publique TS | Spécifique Jambe 1 (Démo · Gelée) | `web/src/app/mon-projet-de-vie/projets/tasks.controller.ts` | () |
| `PF-J1A-1059` | `BpmTasksController.isAttachable` | Méthode publique TS | Spécifique Jambe 1 (Démo · Gelée) | `web/src/app/mon-projet-de-vie/projets/tasks.controller.ts` | (t: BpmTaskCard) |
| `PF-J1A-1060` | `BpmTasksController.load` | Méthode publique TS | Spécifique Jambe 1 (Démo · Gelée) | `web/src/app/mon-projet-de-vie/projets/tasks.controller.ts` | () |
| `PF-J1A-1061` | `BpmTasksController.move` | Méthode publique TS | Spécifique Jambe 1 (Démo · Gelée) | `web/src/app/mon-projet-de-vie/projets/tasks.controller.ts` | Rattachement (ou détachement) par les commandes du noyau ; une tâche porteuse de données budgétaires est retenue. |
| `PF-J1A-1062` | `BpmTasksController.openEditor` | Méthode publique TS | Spécifique Jambe 1 (Démo · Gelée) | `web/src/app/mon-projet-de-vie/projets/tasks.controller.ts` | (task: BpmTaskCard ¦ null = null) |
| `PF-J1A-1063` | `BpmTasksController.started` | Méthode publique TS | Spécifique Jambe 1 (Démo · Gelée) | `web/src/app/mon-projet-de-vie/projets/tasks.controller.ts` | () |
| `PF-J1A-1064` | `BpmTasksController.statusSavedMessage` | Méthode publique TS | Spécifique Jambe 1 (Démo · Gelée) | `web/src/app/mon-projet-de-vie/projets/tasks.controller.ts` | (r: TaskMutationResult) |
| `PF-J1A-1065` | `BpmTasksController.taskSaved` | Méthode publique TS | Spécifique Jambe 1 (Démo · Gelée) | `web/src/app/mon-projet-de-vie/projets/tasks.controller.ts` | (message: string) |
| `PF-J1A-1066` | `BpmTaskShareDialogRelais.save` | Méthode publique TS | Spécifique Jambe 1 (Démo · Gelée) | `web/src/app/mon-projet-de-vie/projets/funding-dialogs.relais.ts` | (b: ProjectBudget, t: BpmTaskCard, value: number ¦ null ¦ 'invalid', overrun: number) |
| `PF-J1A-1067` | `MpvAcces.abandonProject` | Méthode publique TS | Spécifique Jambe 1 (Démo · Gelée) | `web/src/app/mon-projet-de-vie/tampon/mpv-acces.ts` | (budgetId: string, body: { expectedRevision: number; reason?: string }) |
| `PF-J1A-1068` | `MpvAcces.addCostCenter` | Méthode publique TS | Spécifique Jambe 1 (Démo · Gelée) | `web/src/app/mon-projet-de-vie/tampon/mpv-acces.ts` | (body: { requestKey: string; label: string; direction: 'income' ¦ 'charge' }) |
| `PF-J1A-1069` | `MpvAcces.adoptProject` | Méthode publique TS | Spécifique Jambe 1 (Démo · Gelée) | `web/src/app/mon-projet-de-vie/tampon/mpv-acces.ts` | Budgéter un projet du noyau : il devient un projet standard du budget de vie. |
| `PF-J1A-1070` | `MpvAcces.asset` | Méthode publique TS | Spécifique Jambe 1 (Démo · Gelée) | `web/src/app/mon-projet-de-vie/tampon/mpv-acces.ts` | (id: string) |
| `PF-J1A-1071` | `MpvAcces.assets` | Méthode publique TS | Spécifique Jambe 1 (Démo · Gelée) | `web/src/app/mon-projet-de-vie/tampon/mpv-acces.ts` | () |
| `PF-J1A-1072` | `MpvAcces.bilan` | Méthode publique TS | Spécifique Jambe 1 (Démo · Gelée) | `web/src/app/mon-projet-de-vie/tampon/mpv-acces.ts` | (periodKey: string) |
| `PF-J1A-1073` | `MpvAcces.bilans` | Méthode publique TS | Spécifique Jambe 1 (Démo · Gelée) | `web/src/app/mon-projet-de-vie/tampon/mpv-acces.ts` | Bilans des cycles : historique, du plus récent au plus ancien, et coût des projets par cycle. |
| `PF-J1A-1074` | `MpvAcces.billOverruns` | Méthode publique TS | Spécifique Jambe 1 (Démo · Gelée) | `web/src/app/mon-projet-de-vie/tampon/mpv-acces.ts` | Fin de cycle : facture au budget de vie les dépassements autorisés dont la date est atteinte (U3 : idempotent via CHUB). |
| `PF-J1A-1075` | `MpvAcces.budgetType` | Méthode publique TS | Spécifique Jambe 1 (Démo · Gelée) | `web/src/app/mon-projet-de-vie/tampon/mpv-acces.ts` | () |
| `PF-J1A-1076` | `MpvAcces.cancelOperation` | Méthode publique TS | Spécifique Jambe 1 (Démo · Gelée) | `web/src/app/mon-projet-de-vie/tampon/mpv-acces.ts` | Annule une saisie ponctuelle (doublon, erreur) : elle sort des sommes, refusé dans une période close. |
| `PF-J1A-1077` | `MpvAcces.cancelRealization` | Méthode publique TS | Spécifique Jambe 1 (Démo · Gelée) | `web/src/app/mon-projet-de-vie/tampon/mpv-acces.ts` | (id: string, expectedRevision: number) |
| `PF-J1A-1078` | `MpvAcces.cancelRecurrence` | Méthode publique TS | Spécifique Jambe 1 (Démo · Gelée) | `web/src/app/mon-projet-de-vie/tampon/mpv-acces.ts` | Supprime une définition saisie par erreur, tant qu'aucune échéance n'est réglée. |
| `PF-J1A-1079` | `MpvAcces.center` | Méthode publique TS | Spécifique Jambe 1 (Démo · Gelée) | `web/src/app/mon-projet-de-vie/tampon/mpv-acces.ts` | (ref: string, period?: string) |
| `PF-J1A-1080` | `MpvAcces.centers` | Méthode publique TS | Spécifique Jambe 1 (Démo · Gelée) | `web/src/app/mon-projet-de-vie/tampon/mpv-acces.ts` | (q: { period?: string; direction?: 'charge' ¦ 'income'; all?: boolean } = {}) |
| `PF-J1A-1081` | `MpvAcces.closingBrief` | Méthode publique TS | Spécifique Jambe 1 (Démo · Gelée) | `web/src/app/mon-projet-de-vie/tampon/mpv-acces.ts` | Résumé de clôture pour le cadre des pages : mode clôture et états des points. |
| `PF-J1A-1082` | `MpvAcces.closingDecision` | Méthode publique TS | Spécifique Jambe 1 (Démo · Gelée) | `web/src/app/mon-projet-de-vie/tampon/mpv-acces.ts` | Décision de clôture (report d'une échéance), une fois le cycle terminé (U3 : porte expectedRevision). |
| `PF-J1A-1083` | `MpvAcces.closingJourney` | Méthode publique TS | Spécifique Jambe 1 (Démo · Gelée) | `web/src/app/mon-projet-de-vie/tampon/mpv-acces.ts` | Parcours de clôture : phase, points à suivre (ouverts, clos), complétude, aperçu, impacts, verrou. |
| `PF-J1A-1084` | `MpvAcces.closures` | Méthode publique TS | Spécifique Jambe 1 (Démo · Gelée) | `web/src/app/mon-projet-de-vie/tampon/mpv-acces.ts` | () |
| `PF-J1A-1085` | `MpvAcces.configureCycle` | Méthode publique TS | Spécifique Jambe 1 (Démo · Gelée) | `web/src/app/mon-projet-de-vie/tampon/mpv-acces.ts` | (body: { anchorDay: number ¦ null; startDate?: string ¦ null; frequency?: string; expectedRevision: number }) |
| `PF-J1A-1086` | `MpvAcces.costCenters` | Méthode publique TS | Spécifique Jambe 1 (Démo · Gelée) | `web/src/app/mon-projet-de-vie/tampon/mpv-acces.ts` | () |
| `PF-J1A-1087` | `MpvAcces.createAsset` | Méthode publique TS | Spécifique Jambe 1 (Démo · Gelée) | `web/src/app/mon-projet-de-vie/tampon/mpv-acces.ts` | (body: Record<string, unknown>) |
| `PF-J1A-1088` | `MpvAcces.createEntry` | Méthode publique TS | Spécifique Jambe 1 (Démo · Gelée) | `web/src/app/mon-projet-de-vie/tampon/mpv-acces.ts` | Éditeur partagé : ponctuelle → opération ; cadence → définition récurrente. |
| `PF-J1A-1089` | `MpvAcces.createGoal` | Méthode publique TS | Spécifique Jambe 1 (Démo · Gelée) | `web/src/app/mon-projet-de-vie/tampon/mpv-acces.ts` | (body: { requestKey: string; label: string; type: string; date: string; targetToday: number }) |
| `PF-J1A-1090` | `MpvAcces.createProject` | Méthode publique TS | Spécifique Jambe 1 (Démo · Gelée) | `web/src/app/mon-projet-de-vie/tampon/mpv-acces.ts` | (input: BpmProjectInput) |
| `PF-J1A-1091` | `MpvAcces.createTask` | Méthode publique TS | Spécifique Jambe 1 (Démo · Gelée) | `web/src/app/mon-projet-de-vie/tampon/mpv-acces.ts` | (input: BpmTaskInput) |
| `PF-J1A-1092` | `MpvAcces.dashboard` | Méthode publique TS | Spécifique Jambe 1 (Démo · Gelée) | `web/src/app/mon-projet-de-vie/tampon/mpv-acces.ts` | ---------- tableau de bord, chiffres, cycle et clôtures ---------- |
| `PF-J1A-1093` | `MpvAcces.decideOverrun` | Méthode publique TS | Spécifique Jambe 1 (Démo · Gelée) | `web/src/app/mon-projet-de-vie/tampon/mpv-acces.ts` | (id: string, decision: 'approve' ¦ 'refuse', expectedRevision: number) |
| `PF-J1A-1094` | `MpvAcces.decideTaskBudget` | Méthode publique TS | Spécifique Jambe 1 (Démo · Gelée) | `web/src/app/mon-projet-de-vie/tampon/mpv-acces.ts` | (id: string, decision: 'approve' ¦ 'refuse' ¦ 'cancel', expectedRevision: number, expectedBudgetRevision?: number) |
| `PF-J1A-1095` | `MpvAcces.directives` | Méthode publique TS | Spécifique Jambe 1 (Démo · Gelée) | `web/src/app/mon-projet-de-vie/tampon/mpv-acces.ts` | (period?: string) |
| `PF-J1A-1096` | `MpvAcces.disposeAsset` | Méthode publique TS | Spécifique Jambe 1 (Démo · Gelée) | `web/src/app/mon-projet-de-vie/tampon/mpv-acces.ts` | (id: string, body: Record<string, unknown>) |
| `PF-J1A-1097` | `MpvAcces.due` | Méthode publique TS | Spécifique Jambe 1 (Démo · Gelée) | `web/src/app/mon-projet-de-vie/tampon/mpv-acces.ts` | () |
| `PF-J1A-1098` | `MpvAcces.figure` | Méthode publique TS | Spécifique Jambe 1 (Démo · Gelée) | `web/src/app/mon-projet-de-vie/tampon/mpv-acces.ts` | Chiffre et explication de son calcul (formule, révision, valeurs, objets sources). |
| `PF-J1A-1099` | `MpvAcces.finalizeClosing` | Méthode publique TS | Spécifique Jambe 1 (Démo · Gelée) | `web/src/app/mon-projet-de-vie/tampon/mpv-acces.ts` | Clôture à 100 % : bilan figé, résultat capitalisé, reports inscrits, cycle suivant lancé. |
| `PF-J1A-1100` | `MpvAcces.financialOutlook` | Méthode publique TS | Spécifique Jambe 1 (Démo · Gelée) | `web/src/app/mon-projet-de-vie/tampon/mpv-acces.ts` | (horizon = 3) |
| `PF-J1A-1101` | `MpvAcces.goals` | Méthode publique TS | Spécifique Jambe 1 (Démo · Gelée) | `web/src/app/mon-projet-de-vie/tampon/mpv-acces.ts` | () |
| `PF-J1A-1102` | `MpvAcces.history` | Méthode publique TS | Spécifique Jambe 1 (Démo · Gelée) | `web/src/app/mon-projet-de-vie/tampon/mpv-acces.ts` | (q: { before?: number ¦ null; limit?: number; future?: number } = {}) |
| `PF-J1A-1103` | `MpvAcces.impact` | Méthode publique TS | Spécifique Jambe 1 (Démo · Gelée) | `web/src/app/mon-projet-de-vie/tampon/mpv-acces.ts` | (period?: string) |
| `PF-J1A-1104` | `MpvAcces.lifeManagement` | Méthode publique TS | Spécifique Jambe 1 (Démo · Gelée) | `web/src/app/mon-projet-de-vie/tampon/mpv-acces.ts` | Gestion du projet de vie : cycle, charges par nature, projets financés, résultats des cycles, patrimoine. |
| `PF-J1A-1105` | `MpvAcces.line` | Méthode publique TS | Spécifique Jambe 1 (Démo · Gelée) | `web/src/app/mon-projet-de-vie/tampon/mpv-acces.ts` | (id: string, period?: string) |
| `PF-J1A-1106` | `MpvAcces.meteo` | Méthode publique TS | Spécifique Jambe 1 (Démo · Gelée) | `web/src/app/mon-projet-de-vie/tampon/mpv-acces.ts` | Météo : l'état des deux sections, les prévisions et les tendances des cycles. |
| `PF-J1A-1107` | `MpvAcces.openCycles` | Méthode publique TS | Spécifique Jambe 1 (Démo · Gelée) | `web/src/app/mon-projet-de-vie/tampon/mpv-acces.ts` | Ouverture des cycles que le temps a ouverts : chacun reçoit son ID_CYCLE (CL_cycles). Sans effet si tout est enregistré. |
| `PF-J1A-1108` | `MpvAcces.previewCaps` | Méthode publique TS | Spécifique Jambe 1 (Démo · Gelée) | `web/src/app/mon-projet-de-vie/tampon/mpv-acces.ts` | ---------- aperçu (aucune mutation) ---------- |
| `PF-J1A-1109` | `MpvAcces.previewEntry` | Méthode publique TS | Spécifique Jambe 1 (Démo · Gelée) | `web/src/app/mon-projet-de-vie/tampon/mpv-acces.ts` | (input: Partial<EntryInput>) |
| `PF-J1A-1110` | `MpvAcces.projectDetail` | Méthode publique TS | Spécifique Jambe 1 (Démo · Gelée) | `web/src/app/mon-projet-de-vie/tampon/mpv-acces.ts` | (coreProjectId: string) |
| `PF-J1A-1111` | `MpvAcces.projectFlows` | Méthode publique TS | Spécifique Jambe 1 (Démo · Gelée) | `web/src/app/mon-projet-de-vie/tampon/mpv-acces.ts` | (q: { source: 'cycle' ¦ 'patrimoine' ¦ 'all'; period?: string; projectId?: string }) |
| `PF-J1A-1112` | `MpvAcces.projection` | Méthode publique TS | Spécifique Jambe 1 (Démo · Gelée) | `web/src/app/mon-projet-de-vie/tampon/mpv-acces.ts` | Projection ou simulation (paramètres facultatifs : aucune écriture). |
| `PF-J1A-1113` | `MpvAcces.projectsOverview` | Méthode publique TS | Spécifique Jambe 1 (Démo · Gelée) | `web/src/app/mon-projet-de-vie/tampon/mpv-acces.ts` | ---------- projets de la vie (projets et tâches du noyau, budgets portés par le middleware Budget) ---------- |
| `PF-J1A-1114` | `MpvAcces.realizeOperation` | Méthode publique TS | Spécifique Jambe 1 (Démo · Gelée) | `web/src/app/mon-projet-de-vie/tampon/mpv-acces.ts` | 'fund' : la part et le dépassement nécessaires au règlement sont accordés dans la même écriture. |
| `PF-J1A-1115` | `MpvAcces.register` | Méthode publique TS | Spécifique Jambe 1 (Démo · Gelée) | `web/src/app/mon-projet-de-vie/tampon/mpv-acces.ts` | (q: RegisterQuery = {}) |
| `PF-J1A-1116` | `MpvAcces.reglementsParCycle` | Méthode publique TS | Spécifique Jambe 1 (Démo · Gelée) | `web/src/app/mon-projet-de-vie/tampon/mpv-acces.ts` | Règlements des projets de la vie sur les derniers cycles, séparés budget du cycle / patrimoine. |
| `PF-J1A-1117` | `MpvAcces.releaseTaskShare` | Méthode publique TS | Spécifique Jambe 1 (Démo · Gelée) | `web/src/app/mon-projet-de-vie/tampon/mpv-acces.ts` | (budgetId: string, taskId: string, expectedRevision: number) |
| `PF-J1A-1118` | `MpvAcces.removeGoal` | Méthode publique TS | Spécifique Jambe 1 (Démo · Gelée) | `web/src/app/mon-projet-de-vie/tampon/mpv-acces.ts` | (id: string, expectedRevision: number) |
| `PF-J1A-1119` | `MpvAcces.requestOverrun` | Méthode publique TS | Spécifique Jambe 1 (Démo · Gelée) | `web/src/app/mon-projet-de-vie/tampon/mpv-acces.ts` | (budgetId: string, body: { requestKey: string; taskId?: string ¦ null; reason: 'ventilation' ¦ 'reglement'; amount: number; note?: string; … |
| `PF-J1A-1120` | `MpvAcces.requestTaskBudget` | Méthode publique TS | Spécifique Jambe 1 (Démo · Gelée) | `web/src/app/mon-projet-de-vie/tampon/mpv-acces.ts` | (budgetId: string, taskId: string, input: { requestKey: string; amount: number; note?: string }) |
| `PF-J1A-1121` | `MpvAcces.restoreOccurrence` | Méthode publique TS | Spécifique Jambe 1 (Démo · Gelée) | `web/src/app/mon-projet-de-vie/tampon/mpv-acces.ts` | Rétablit une échéance écartée : elle redevient attendue (U4 : transmet operationId si fourni). |
| `PF-J1A-1122` | `MpvAcces.resumeProject` | Méthode publique TS | Spécifique Jambe 1 (Démo · Gelée) | `web/src/app/mon-projet-de-vie/tampon/mpv-acces.ts` | (budgetId: string, expectedRevision: number) |
| `PF-J1A-1123` | `MpvAcces.revalueAsset` | Méthode publique TS | Spécifique Jambe 1 (Démo · Gelée) | `web/src/app/mon-projet-de-vie/tampon/mpv-acces.ts` | (id: string, body: Record<string, unknown>) |
| `PF-J1A-1124` | `MpvAcces.setCaps` | Méthode publique TS | Spécifique Jambe 1 (Démo · Gelée) | `web/src/app/mon-projet-de-vie/tampon/mpv-acces.ts` | Plafonds des centres (euros) ; 'merge' ne change que les centres fournis (null retire le plafond). |
| `PF-J1A-1125` | `MpvAcces.setTaskCost` | Méthode publique TS | Spécifique Jambe 1 (Démo · Gelée) | `web/src/app/mon-projet-de-vie/tampon/mpv-acces.ts` | (budgetId: string, body: { expectedRevision: number; mode?: 'time-left' ¦ 'time-spent'; hourlyRate?: number ¦ null; essential?: boolean }) |
| `PF-J1A-1126` | `MpvAcces.setTaskReturn` | Méthode publique TS | Spécifique Jambe 1 (Démo · Gelée) | `web/src/app/mon-projet-de-vie/tampon/mpv-acces.ts` | (budgetId: string, taskId: string, body: { label?: string; amount: number ¦ null; cadence?: ReturnCadence; expectedRevision: number }) |
| `PF-J1A-1127` | `MpvAcces.setTaskShare` | Méthode publique TS | Spécifique Jambe 1 (Démo · Gelée) | `web/src/app/mon-projet-de-vie/tampon/mpv-acces.ts` | (budgetId: string, taskId: string, amount: number ¦ null, expectedRevision: number, opts: { authorizeOverrun?: boolean; note?: string } = {… |
| `PF-J1A-1128` | `MpvAcces.settleOccurrence` | Méthode publique TS | Spécifique Jambe 1 (Démo · Gelée) | `web/src/app/mon-projet-de-vie/tampon/mpv-acces.ts` | (recurrenceId: string, body: { requestKey: string; occurrenceDate: string; realizedAmount?: number; realizedDate?: string; accountingDate?:… |
| `PF-J1A-1129` | `MpvAcces.setup` | Méthode publique TS | Spécifique Jambe 1 (Démo · Gelée) | `web/src/app/mon-projet-de-vie/tampon/mpv-acces.ts` | (input: SetupInput) |
| `PF-J1A-1130` | `MpvAcces.setupProfile` | Méthode publique TS | Spécifique Jambe 1 (Démo · Gelée) | `web/src/app/mon-projet-de-vie/tampon/mpv-acces.ts` | () |
| `PF-J1A-1131` | `MpvAcces.skipOccurrence` | Méthode publique TS | Spécifique Jambe 1 (Démo · Gelée) | `web/src/app/mon-projet-de-vie/tampon/mpv-acces.ts` | Écarte une échéance qui n'aura pas lieu : elle sort des sommes, la définition continue. |
| `PF-J1A-1132` | `MpvAcces.spendingCaps` | Méthode publique TS | Spécifique Jambe 1 (Démo · Gelée) | `web/src/app/mon-projet-de-vie/tampon/mpv-acces.ts` | ---------- plafonds de dépenses : un par poste (jamais bloquants) ---------- |
| `PF-J1A-1133` | `MpvAcces.summary` | Méthode publique TS | Spécifique Jambe 1 (Démo · Gelée) | `web/src/app/mon-projet-de-vie/tampon/mpv-acces.ts` | ---------- lectures ---------- |
| `PF-J1A-1134` | `MpvAcces.tasksOverview` | Méthode publique TS | Spécifique Jambe 1 (Démo · Gelée) | `web/src/app/mon-projet-de-vie/tampon/mpv-acces.ts` | () |
| `PF-J1A-1135` | `MpvAcces.updateAsset` | Méthode publique TS | Spécifique Jambe 1 (Démo · Gelée) | `web/src/app/mon-projet-de-vie/tampon/mpv-acces.ts` | (id: string, body: Record<string, unknown>) |
| `PF-J1A-1136` | `MpvAcces.updateGoal` | Méthode publique TS | Spécifique Jambe 1 (Démo · Gelée) | `web/src/app/mon-projet-de-vie/tampon/mpv-acces.ts` | (id: string, body: { expectedRevision: number; label?: string; type?: string; date?: string; targetToday?: number }) |
| `PF-J1A-1137` | `MpvAcces.updateOperation` | Méthode publique TS | Spécifique Jambe 1 (Démo · Gelée) | `web/src/app/mon-projet-de-vie/tampon/mpv-acces.ts` | (id: string, body: Record<string, unknown> & { expectedRevision: number }) |
| `PF-J1A-1138` | `MpvAcces.updatePatrimoine` | Méthode publique TS | Spécifique Jambe 1 (Démo · Gelée) | `web/src/app/mon-projet-de-vie/tampon/mpv-acces.ts` | (body: { expectedRevision: number; openingStock?: number ¦ null; openingDate?: string ¦ null; objective?: number ¦ null }) |
| `PF-J1A-1139` | `MpvAcces.updateRecurrence` | Méthode publique TS | Spécifique Jambe 1 (Démo · Gelée) | `web/src/app/mon-projet-de-vie/tampon/mpv-acces.ts` | (id: string, body: Record<string, unknown> & { expectedRevision: number }) |
| `PF-J1A-1140` | `MpvAcces.updateVision` | Méthode publique TS | Spécifique Jambe 1 (Démo · Gelée) | `web/src/app/mon-projet-de-vie/tampon/mpv-acces.ts` | (body: Record<string, unknown> & { expectedRevision: number }) |
| `PF-J1A-1141` | `MpvActions.close` | Méthode publique TS | Spécifique Jambe 1 (Démo · Gelée) | `web/src/app/mon-projet-de-vie/cadre/mpv-actions.ts` | () |
| `PF-J1A-1142` | `MpvActions.create` | Méthode publique TS | Spécifique Jambe 1 (Démo · Gelée) | `web/src/app/mon-projet-de-vie/cadre/mpv-actions.ts` | (kind: MpvCreation, opts: { projectId?: string } = {}) |
| `PF-J1A-1143` | `MpvActions.notify` | Méthode publique TS | Spécifique Jambe 1 (Démo · Gelée) | `web/src/app/mon-projet-de-vie/cadre/mpv-actions.ts` | (toast: MpvToast) |
| `PF-J1A-1144` | `MpvBudgetController.load` | Méthode publique TS | Spécifique Jambe 1 (Démo · Gelée) | `web/src/app/mon-projet-de-vie/pages/preparer/mpv-budget.controller.ts` | () |
| `PF-J1A-1145` | `MpvCycleReglagesController.load` | Méthode publique TS | Spécifique Jambe 1 (Démo · Gelée) | `web/src/app/mon-projet-de-vie/pages/cloturer/mpv-cycle-reglages.controller.ts` | () |
| `PF-J1A-1146` | `MpvCycleReglagesController.reloadCycle` | Méthode publique TS | Spécifique Jambe 1 (Démo · Gelée) | `web/src/app/mon-projet-de-vie/pages/cloturer/mpv-cycle-reglages.controller.ts` | () |
| `PF-J1A-1147` | `MpvCycleReglagesController.saveCycle` | Méthode publique TS | Spécifique Jambe 1 (Démo · Gelée) | `web/src/app/mon-projet-de-vie/pages/cloturer/mpv-cycle-reglages.controller.ts` | () |
| `PF-J1A-1148` | `MpvImportAcces.apercevoir` | Méthode publique TS | Spécifique Jambe 1 (Démo · Gelée) | `web/src/app/mon-projet-de-vie/tampon/mpv-import-acces.ts` | (entree: { contenu: string; format?: 'auto' ¦ 'csv' ¦ 'ofx'; budgetId?: string }) |
| `PF-J1A-1149` | `MpvPostesController.addCenter` | Méthode publique TS | Spécifique Jambe 1 (Démo · Gelée) | `web/src/app/mon-projet-de-vie/pages/vivre/mpv-postes.controller.ts` | () |
| `PF-J1A-1150` | `MpvPostesController.load` | Méthode publique TS | Spécifique Jambe 1 (Démo · Gelée) | `web/src/app/mon-projet-de-vie/pages/vivre/mpv-postes.controller.ts` | () |
| `PF-J1A-1151` | `ProjectEnvelope.applyCheck` | Méthode publique TS | Spécifique Jambe 1 (Démo · Gelée) | `web/src/app/mon-projet-de-vie/projets/project-envelope.ts` | Exécute le geste proposé par un contrôle : l'enveloppe ramenée à ce qui a servi (règle et refus côté API). |
| `PF-J1A-1152` | `ProjectEnvelope.edit` | Méthode publique TS | Spécifique Jambe 1 (Démo · Gelée) | `web/src/app/mon-projet-de-vie/projets/project-envelope.ts` | () |
| `PF-J1A-1153` | `ProjectEnvelope.refresh` | Méthode publique TS | Spécifique Jambe 1 (Démo · Gelée) | `web/src/app/mon-projet-de-vie/projets/project-envelope.ts` | Relecture de la fiche : le montant suit la base tant qu'aucune saisie n'est ouverte. |
| `PF-J1A-1154` | `ProjectEnvelope.reset` | Méthode publique TS | Spécifique Jambe 1 (Démo · Gelée) | `web/src/app/mon-projet-de-vie/projets/project-envelope.ts` | Autre projet affiché : la saisie en cours est abandonnée. |
| `PF-J1A-1155` | `ProjectEnvelope.save` | Méthode publique TS | Spécifique Jambe 1 (Démo · Gelée) | `web/src/app/mon-projet-de-vie/projets/project-envelope.ts` | (budgetId: string, revision: number) |
| `PF-J1A-1156` | `ProjectEnvelope.setMode` | Méthode publique TS | Spécifique Jambe 1 (Démo · Gelée) | `web/src/app/mon-projet-de-vie/projets/project-envelope.ts` | (mode: 'total' ¦ 'add') |
| `PF-J1A-1157` | `ProjectFunding.decide` | Méthode publique TS | Spécifique Jambe 1 (Démo · Gelée) | `web/src/app/mon-projet-de-vie/ui/project-funding.ts` | Décision du projet de vie ; le message rendu explique si une demande liée revient au projet. |
| `PF-J1A-1158` | `ProjectFunding.releaseShare` | Méthode publique TS | Spécifique Jambe 1 (Démo · Gelée) | `web/src/app/mon-projet-de-vie/ui/project-funding.ts` | Tâche terminée : la part non consommée revient à l'enveloppe (le middleware la calcule et la vérifie). |
| `PF-J1A-1159` | `ProjectFunding.request` | Méthode publique TS | Spécifique Jambe 1 (Démo · Gelée) | `web/src/app/mon-projet-de-vie/ui/project-funding.ts` | Demande seulement : la décision reste à prendre côté projet de vie. |
| `PF-J1A-1160` | `ProjectReveal.control` | Méthode publique TS | Spécifique Jambe 1 (Démo · Gelée) | `web/src/app/mon-projet-de-vie/projets/project-reveal.ts` | Contrôle à compléter : au centre de l'écran, avec le focus. |
| `PF-J1A-1161` | `ProjectReveal.section` | Méthode publique TS | Spécifique Jambe 1 (Démo · Gelée) | `web/src/app/mon-projet-de-vie/projets/project-reveal.ts` | Section ou volet : déplié et placé en haut. |
| `PF-J1A-1162` | `ProjectSelection.isLate` | Méthode publique TS | Spécifique Jambe 1 (Démo · Gelée) | `web/src/app/mon-projet-de-vie/projets/project-selection.ts` | (t: BpmTaskCard) |
| `PF-J1A-1163` | `ProjectSelection.reset` | Méthode publique TS | Spécifique Jambe 1 (Démo · Gelée) | `web/src/app/mon-projet-de-vie/projets/project-selection.ts` | () |
| `PF-J1A-1164` | `ProjectSelection.sync` | Méthode publique TS | Spécifique Jambe 1 (Démo · Gelée) | `web/src/app/mon-projet-de-vie/projets/project-selection.ts` | () |
| `PF-J1A-1165` | `ProjectTaskCommands.attach` | Méthode publique TS | Spécifique Jambe 1 (Démo · Gelée) | `web/src/app/mon-projet-de-vie/projets/project-task-commands.ts` | (t: BpmTaskCard ¦ undefined) |
| `PF-J1A-1166` | `ProjectTaskCommands.cancelDrag` | Méthode publique TS | Spécifique Jambe 1 (Démo · Gelée) | `web/src/app/mon-projet-de-vie/projets/project-task-commands.ts` | () |
| `PF-J1A-1167` | `ProjectTaskCommands.changeStatus` | Méthode publique TS | Spécifique Jambe 1 (Démo · Gelée) | `web/src/app/mon-projet-de-vie/projets/project-task-commands.ts` | (t: BpmTaskCard, status: TaskStatus, select?: HTMLSelectElement) |
| `PF-J1A-1168` | `ProjectTaskCommands.detach` | Méthode publique TS | Spécifique Jambe 1 (Démo · Gelée) | `web/src/app/mon-projet-de-vie/projets/project-task-commands.ts` | (t: BpmTaskCard) |
| `PF-J1A-1169` | `ProjectTaskCommands.dragEnded` | Méthode publique TS | Spécifique Jambe 1 (Démo · Gelée) | `web/src/app/mon-projet-de-vie/projets/project-task-commands.ts` | () |
| `PF-J1A-1170` | `ProjectTaskCommands.dragStarted` | Méthode publique TS | Spécifique Jambe 1 (Démo · Gelée) | `web/src/app/mon-projet-de-vie/projets/project-task-commands.ts` | () |
| `PF-J1A-1171` | `ProjectTaskCommands.dropped` | Méthode publique TS | Spécifique Jambe 1 (Démo · Gelée) | `web/src/app/mon-projet-de-vie/projets/project-task-commands.ts` | (e: CdkDragDrop<TaskStatus, TaskStatus, BpmTaskCard>) |
| `PF-J1A-1172` | `ProjectTaskCommands.settle` | Méthode publique TS | Spécifique Jambe 1 (Démo · Gelée) | `web/src/app/mon-projet-de-vie/projets/project-task-commands.ts` | (c: ProjectChargeLine, f: HTMLFormControlsCollection, draft?: BpmFormDraft) |
| `PF-J1A-1173` | `ProjectTaskFunding.releaseShare` | Méthode publique TS | Spécifique Jambe 1 (Démo · Gelée) | `web/src/app/mon-projet-de-vie/projets/project-task-funding.ts` | Tâche terminée : la part non consommée revient à l'enveloppe (part ramenée au réglé, par le middleware). |
| `PF-J1A-1174` | `ProjectTaskFunding.removeReturn` | Méthode publique TS | Spécifique Jambe 1 (Démo · Gelée) | `web/src/app/mon-projet-de-vie/projets/project-task-funding.ts` | (budgetId: string, t: BpmTaskCard, revision: number) |
| `PF-J1A-1175` | `ProjectTaskWindow.charges` | Méthode publique TS | Spécifique Jambe 1 (Démo · Gelée) | `web/src/app/mon-projet-de-vie/projets/project-task-window.ts` | (id: string) |
| `PF-J1A-1176` | `ProjectTaskWindow.close` | Méthode publique TS | Spécifique Jambe 1 (Démo · Gelée) | `web/src/app/mon-projet-de-vie/projets/project-task-window.ts` | () |
| `PF-J1A-1177` | `ProjectTaskWindow.history` | Méthode publique TS | Spécifique Jambe 1 (Démo · Gelée) | `web/src/app/mon-projet-de-vie/projets/project-task-window.ts` | (id: string) |
| `PF-J1A-1178` | `ProjectTaskWindow.open` | Méthode publique TS | Spécifique Jambe 1 (Démo · Gelée) | `web/src/app/mon-projet-de-vie/projets/project-task-window.ts` | Ouvre la fenêtre de 't', au besoin sur le formulaire de sa demande de part. |
| `PF-J1A-1179` | `ProjectTaskWindow.overruns` | Méthode publique TS | Spécifique Jambe 1 (Démo · Gelée) | `web/src/app/mon-projet-de-vie/projets/project-task-window.ts` | (id: string) |
| `PF-J1A-1180` | `ProjectTaskWindow.sync` | Méthode publique TS | Spécifique Jambe 1 (Démo · Gelée) | `web/src/app/mon-projet-de-vie/projets/project-task-window.ts` | Relit l'adresse après un changement de route (autre projet, arrière, avant). |
| `PF-J1A-1181` | `ProjectWindows.closeExpense` | Méthode publique TS | Spécifique Jambe 1 (Démo · Gelée) | `web/src/app/mon-projet-de-vie/projets/project-windows.ts` | Refermer la saisie rend la fenêtre de la tâche telle qu'elle était : son contexte de saisie quitte l'adresse. |
| `PF-J1A-1182` | `ProjectWindows.createTask` | Méthode publique TS | Spécifique Jambe 1 (Démo · Gelée) | `web/src/app/mon-projet-de-vie/projets/project-windows.ts` | () |
| `PF-J1A-1183` | `ProjectWindows.editCharge` | Méthode publique TS | Spécifique Jambe 1 (Démo · Gelée) | `web/src/app/mon-projet-de-vie/projets/project-windows.ts` | (line: RegisterLine) |
| `PF-J1A-1184` | `ProjectWindows.editTask` | Méthode publique TS | Spécifique Jambe 1 (Démo · Gelée) | `web/src/app/mon-projet-de-vie/projets/project-windows.ts` | (t: BpmTaskCard) |
| `PF-J1A-1185` | `ProjectWindows.openCharge` | Méthode publique TS | Spécifique Jambe 1 (Démo · Gelée) | `web/src/app/mon-projet-de-vie/projets/project-windows.ts` | (c: ProjectChargeLine) |
| `PF-J1A-1186` | `ProjectWindows.openExpense` | Méthode publique TS | Spécifique Jambe 1 (Démo · Gelée) | `web/src/app/mon-projet-de-vie/projets/project-windows.ts` | (taskId: string, direction: 'charge' ¦ 'income') |
| `PF-J1A-1187` | `ProjectWindows.sync` | Méthode publique TS | Spécifique Jambe 1 (Démo · Gelée) | `web/src/app/mon-projet-de-vie/projets/project-windows.ts` | Relit l'adresse après un changement de route (autre projet, arrière, avant). |
| `PF-J1A-1188` | `ProjectWriteFlow.authorizeFlow` | Méthode publique TS | Spécifique Jambe 1 (Démo · Gelée) | `web/src/app/mon-projet-de-vie/projets/project-write-flow.ts` | Geste nominal : vous pilotez aussi le projet de vie, l'écriture refusée est rejouée avec son dépassement autorisé. |
| `PF-J1A-1189` | `ProjectWriteFlow.decideFlow` | Méthode publique TS | Spécifique Jambe 1 (Démo · Gelée) | `web/src/app/mon-projet-de-vie/projets/project-write-flow.ts` | Décision du budget de vie sur la demande ouverte par une écriture refusée ; autoriser rejoue l'écriture. |
| `PF-J1A-1190` | `ProjectWriteFlow.grantShareFlow` | Méthode publique TS | Spécifique Jambe 1 (Démo · Gelée) | `web/src/app/mon-projet-de-vie/projets/project-write-flow.ts` | Rejoue l'écriture refusée en la finançant : la part (et son dépassement éventuel) est accordée dans la même écriture. |
| `PF-J1A-1191` | `ProjectWriteFlow.requestAuthorization` | Méthode publique TS | Spécifique Jambe 1 (Démo · Gelée) | `web/src/app/mon-projet-de-vie/projets/project-write-flow.ts` | Variante : déposer la demande sans décider ; elle attend dans les décisions du projet de vie. |
| `PF-J1A-1192` | `Settlement.effacerErreur` | Méthode publique TS | Spécifique Jambe 1 (Démo · Gelée) | `web/src/app/mon-projet-de-vie/ui/settlement.ts` | () |
| `PF-J1A-1193` | `export*:./modeles/bilans.models` | Ré-export baril TS | Spécifique Jambe 1 (Démo · Gelée) | `web/src/app/mon-projet-de-vie/tampon/index.ts` | Ré-export complet de ./modeles/bilans.models |
| `PF-J1A-1194` | `export*:./modeles/caps.models` | Ré-export baril TS | Spécifique Jambe 1 (Démo · Gelée) | `web/src/app/mon-projet-de-vie/tampon/index.ts` | Ré-export complet de ./modeles/caps.models |
| `PF-J1A-1195` | `export*:./modeles/closing.models` | Ré-export baril TS | Spécifique Jambe 1 (Démo · Gelée) | `web/src/app/mon-projet-de-vie/tampon/index.ts` | Ré-export complet de ./modeles/closing.models |
| `PF-J1A-1196` | `export*:./modeles/flow.models` | Ré-export baril TS | Spécifique Jambe 1 (Démo · Gelée) | `web/src/app/mon-projet-de-vie/tampon/index.ts` | Ré-export complet de ./modeles/flow.models |
| `PF-J1A-1197` | `export*:./modeles/life.models` | Ré-export baril TS | Spécifique Jambe 1 (Démo · Gelée) | `web/src/app/mon-projet-de-vie/tampon/index.ts` | Ré-export complet de ./modeles/life.models |
| `PF-J1A-1198` | `export*:./modeles/meteo.models` | Ré-export baril TS | Spécifique Jambe 1 (Démo · Gelée) | `web/src/app/mon-projet-de-vie/tampon/index.ts` | Ré-export complet de ./modeles/meteo.models |
| `PF-J1A-1199` | `export*:./modeles/models` | Ré-export baril TS | Spécifique Jambe 1 (Démo · Gelée) | `web/src/app/mon-projet-de-vie/tampon/index.ts` | Ré-export complet de ./modeles/models |
| `PF-J1A-1200` | `export*:./modeles/projects.models` | Ré-export baril TS | Spécifique Jambe 1 (Démo · Gelée) | `web/src/app/mon-projet-de-vie/tampon/index.ts` | Ré-export complet de ./modeles/projects.models |
| `PF-J1A-1201` | `export*:./modeles/vision.models` | Ré-export baril TS | Spécifique Jambe 1 (Démo · Gelée) | `web/src/app/mon-projet-de-vie/tampon/index.ts` | Ré-export complet de ./modeles/vision.models |
| `PF-J1A-1202` | `export*:./mpv-acces` | Ré-export baril TS | Spécifique Jambe 1 (Démo · Gelée) | `web/src/app/mon-projet-de-vie/tampon/index.ts` | Ré-export complet de ./mpv-acces |
| `PF-J1A-1203` | `export*:./mpv-import-acces` | Ré-export baril TS | Spécifique Jambe 1 (Démo · Gelée) | `web/src/app/mon-projet-de-vie/tampon/index.ts` | Ré-export complet de ./mpv-import-acces |
| `PF-J1A-1204` | `BPM_CORE_LINKS` | Ré-export TS | Spécifique Jambe 1 (Démo · Gelée) | `web/src/app/mon-projet-de-vie/contrats/bilans.ts` | Depuis ./declaration |
| `PF-J1A-1205` | `BPM_CORE_LINKS` | Ré-export TS | Spécifique Jambe 1 (Démo · Gelée) | `web/src/app/mon-projet-de-vie/contrats/cloture.ts` | Depuis ./declaration |
| `PF-J1A-1206` | `BPM_CORE_LINKS` | Ré-export TS | Spécifique Jambe 1 (Démo · Gelée) | `web/src/app/mon-projet-de-vie/contrats/cycle-reglages.ts` | Depuis ./declaration |
| `PF-J1A-1207` | `BPM_CORE_LINKS` | Ré-export TS | Spécifique Jambe 1 (Démo · Gelée) | `web/src/app/mon-projet-de-vie/contrats/declaration.ts` | Depuis ../ui/bpm-page-path |
| `PF-J1A-1208` | `BPM_CORE_LINKS` | Ré-export TS | Spécifique Jambe 1 (Démo · Gelée) | `web/src/app/mon-projet-de-vie/contrats/objectif.ts` | Depuis ./declaration |
| `PF-J1A-1209` | `BPM_CORE_LINKS` | Ré-export TS | Spécifique Jambe 1 (Démo · Gelée) | `web/src/app/mon-projet-de-vie/contrats/patrimoine.ts` | Depuis ./declaration |
| `PF-J1A-1210` | `BPM_CORE_LINKS` | Ré-export TS | Spécifique Jambe 1 (Démo · Gelée) | `web/src/app/mon-projet-de-vie/contrats/projet.ts` | Depuis ./declaration |
| `PF-J1A-1211` | `BPM_CORE_LINKS` | Ré-export TS | Spécifique Jambe 1 (Démo · Gelée) | `web/src/app/mon-projet-de-vie/contrats/projets.ts` | Depuis ./declaration |
| `PF-J1A-1212` | `BPM_CORE_LINKS` | Ré-export TS | Spécifique Jambe 1 (Démo · Gelée) | `web/src/app/mon-projet-de-vie/contrats/reglements.ts` | Depuis ./declaration |
| `PF-J1A-1213` | `BPM_CORE_LINKS` | Ré-export TS | Spécifique Jambe 1 (Démo · Gelée) | `web/src/app/mon-projet-de-vie/contrats/taches.ts` | Depuis ./declaration |
| `PF-J1A-1214` | `BPM_CORE_LINKS` | Ré-export TS | Spécifique Jambe 1 (Démo · Gelée) | `web/src/app/mon-projet-de-vie/contrats/vivre.ts` | Depuis ./declaration |
| `PF-J1A-1215` | `BPM_GOAL_CREATOR` | Ré-export TS | Spécifique Jambe 1 (Démo · Gelée) | `web/src/app/mon-projet-de-vie/contrats/cadre.ts` | Depuis ../ui/bpm-page-path |
| `PF-J1A-1216` | `BPM_PAGE_PATH` | Ré-export TS | Spécifique Jambe 1 (Démo · Gelée) | `web/src/app/mon-projet-de-vie/contrats/bilans.ts` | Depuis ./declaration |
| `PF-J1A-1217` | `BPM_PAGE_PATH` | Ré-export TS | Spécifique Jambe 1 (Démo · Gelée) | `web/src/app/mon-projet-de-vie/contrats/cloture.ts` | Depuis ./declaration |
| `PF-J1A-1218` | `BPM_PAGE_PATH` | Ré-export TS | Spécifique Jambe 1 (Démo · Gelée) | `web/src/app/mon-projet-de-vie/contrats/declaration.ts` | Depuis ../ui/bpm-page-path |
| `PF-J1A-1219` | `BPM_PAGE_PATH` | Ré-export TS | Spécifique Jambe 1 (Démo · Gelée) | `web/src/app/mon-projet-de-vie/contrats/objectif.ts` | Depuis ./declaration |
| `PF-J1A-1220` | `BPM_PAGE_PATH` | Ré-export TS | Spécifique Jambe 1 (Démo · Gelée) | `web/src/app/mon-projet-de-vie/contrats/patrimoine.ts` | Depuis ./declaration |
| `PF-J1A-1221` | `BPM_PAGE_PATH` | Ré-export TS | Spécifique Jambe 1 (Démo · Gelée) | `web/src/app/mon-projet-de-vie/contrats/projet.ts` | Depuis ./declaration |
| `PF-J1A-1222` | `BPM_PAGE_PATH` | Ré-export TS | Spécifique Jambe 1 (Démo · Gelée) | `web/src/app/mon-projet-de-vie/contrats/projets.ts` | Depuis ./declaration |
| `PF-J1A-1223` | `BPM_PAGE_PATH` | Ré-export TS | Spécifique Jambe 1 (Démo · Gelée) | `web/src/app/mon-projet-de-vie/contrats/reglements.ts` | Depuis ./declaration |
| `PF-J1A-1224` | `BPM_PAGE_PATH` | Ré-export TS | Spécifique Jambe 1 (Démo · Gelée) | `web/src/app/mon-projet-de-vie/contrats/taches.ts` | Depuis ./declaration |
| `PF-J1A-1225` | `BPM_PAGE_PATH` | Ré-export TS | Spécifique Jambe 1 (Démo · Gelée) | `web/src/app/mon-projet-de-vie/contrats/vivre.ts` | Depuis ./declaration |
| `PF-J1A-1226` | `BPM_SCREEN_ROUTES` | Ré-export TS | Spécifique Jambe 1 (Démo · Gelée) | `web/src/app/mon-projet-de-vie/contrats/declaration.ts` | Depuis ../mpv-ecrans |
| `PF-J1A-1227` | `BPM_SCREEN_SECTIONS` | Ré-export TS | Spécifique Jambe 1 (Démo · Gelée) | `web/src/app/mon-projet-de-vie/contrats/declaration.ts` | Depuis ../mpv-ecrans |
| `PF-J1A-1228` | `BPM_SCREEN_WORKSPACES` | Ré-export TS | Spécifique Jambe 1 (Démo · Gelée) | `web/src/app/mon-projet-de-vie/contrats/declaration.ts` | Depuis ../mpv-ecrans |
| `PF-J1A-1229` | `BpmActBudgetType` | Ré-export TS | Spécifique Jambe 1 (Démo · Gelée) | `web/src/app/mon-projet-de-vie/contrats/budget.ts` | Depuis ../vues/act-budget-type |
| `PF-J1A-1230` | `BpmAmount` | Ré-export TS | Spécifique Jambe 1 (Démo · Gelée) | `web/src/app/mon-projet-de-vie/contrats/cycle-reglages.ts` | Depuis ../ui/amount |
| `PF-J1A-1231` | `BpmAmount` | Ré-export TS | Spécifique Jambe 1 (Démo · Gelée) | `web/src/app/mon-projet-de-vie/contrats/objectifs-dates.ts` | Depuis ../ui/amount |
| `PF-J1A-1232` | `BpmAmount` | Ré-export TS | Spécifique Jambe 1 (Démo · Gelée) | `web/src/app/mon-projet-de-vie/contrats/previsions.ts` | Depuis ../ui/amount |
| `PF-J1A-1233` | `BpmAmount` | Ré-export TS | Spécifique Jambe 1 (Démo · Gelée) | `web/src/app/mon-projet-de-vie/contrats/quotidien.ts` | Depuis ../ui/amount |
| `PF-J1A-1234` | `BpmBilansPage` | Ré-export TS | Spécifique Jambe 1 (Démo · Gelée) | `web/src/app/mon-projet-de-vie/contrats/bilans.ts` | Depuis ../vie/bilans.page |
| `PF-J1A-1235` | `BpmCapsPage` | Ré-export TS | Spécifique Jambe 1 (Démo · Gelée) | `web/src/app/mon-projet-de-vie/contrats/vivre.ts` | Depuis ../vues/caps |
| `PF-J1A-1236` | `BpmCenterPage` | Ré-export TS | Spécifique Jambe 1 (Démo · Gelée) | `web/src/app/mon-projet-de-vie/contrats/vivre.ts` | Depuis ../vues/center |
| `PF-J1A-1237` | `BpmClosingPage` | Ré-export TS | Spécifique Jambe 1 (Démo · Gelée) | `web/src/app/mon-projet-de-vie/contrats/cloture.ts` | Depuis ../vie/closing.page |
| `PF-J1A-1238` | `BpmExpensesPage` | Ré-export TS | Spécifique Jambe 1 (Démo · Gelée) | `web/src/app/mon-projet-de-vie/contrats/vivre.ts` | Depuis ../vues/expenses |
| `PF-J1A-1239` | `BpmFigureTrace` | Ré-export TS | Spécifique Jambe 1 (Démo · Gelée) | `web/src/app/mon-projet-de-vie/contrats/quotidien.ts` | Depuis ../ui/figure-trace |
| `PF-J1A-1240` | `BpmGoalEditor` | Ré-export TS | Spécifique Jambe 1 (Démo · Gelée) | `web/src/app/mon-projet-de-vie/contrats/cadre.ts` | Depuis ../vues/vision-goal-editor |
| `PF-J1A-1241` | `BpmGoalEditor` | Ré-export TS | Spécifique Jambe 1 (Démo · Gelée) | `web/src/app/mon-projet-de-vie/contrats/objectifs-dates.ts` | Depuis ../vues/vision-goal-editor |
| `PF-J1A-1242` | `BpmHeading` | Ré-export TS | Spécifique Jambe 1 (Démo · Gelée) | `web/src/app/mon-projet-de-vie/ui/heading.ts` | Depuis ../../shared/page-heading.component |
| `PF-J1A-1243` | `BpmModal` | Ré-export TS | Spécifique Jambe 1 (Démo · Gelée) | `web/src/app/mon-projet-de-vie/contrats/objectifs-dates.ts` | Depuis ../ui/modal |
| `PF-J1A-1244` | `BpmObjectifPage` | Ré-export TS | Spécifique Jambe 1 (Démo · Gelée) | `web/src/app/mon-projet-de-vie/contrats/objectif.ts` | Depuis ../vues/objectif.page |
| `PF-J1A-1245` | `BpmOperationEditor` | Ré-export TS | Spécifique Jambe 1 (Démo · Gelée) | `web/src/app/mon-projet-de-vie/contrats/cadre.ts` | Depuis ../ui/operation-editor |
| `PF-J1A-1246` | `BpmPageBanner` | Ré-export TS | Spécifique Jambe 1 (Démo · Gelée) | `web/src/app/mon-projet-de-vie/contrats/budget.ts` | Depuis ../ui/page-banner |
| `PF-J1A-1247` | `BpmPageBanner` | Ré-export TS | Spécifique Jambe 1 (Démo · Gelée) | `web/src/app/mon-projet-de-vie/ui/page-banner.ts` | Depuis ../../shared/page-banner.component |
| `PF-J1A-1248` | `BpmPageFrame` | Ré-export TS | Spécifique Jambe 1 (Démo · Gelée) | `web/src/app/mon-projet-de-vie/contrats/cycle-reglages.ts` | Depuis ../ui/page-frame |
| `PF-J1A-1249` | `BpmPageFrame` | Ré-export TS | Spécifique Jambe 1 (Démo · Gelée) | `web/src/app/mon-projet-de-vie/contrats/objectifs-dates.ts` | Depuis ../ui/page-frame |
| `PF-J1A-1250` | `BpmPageFrame` | Ré-export TS | Spécifique Jambe 1 (Démo · Gelée) | `web/src/app/mon-projet-de-vie/contrats/vivre.ts` | Depuis ../ui/page-frame |
| `PF-J1A-1251` | `BpmPatrimoineOverviewPage` | Ré-export TS | Spécifique Jambe 1 (Démo · Gelée) | `web/src/app/mon-projet-de-vie/contrats/patrimoine.ts` | Depuis ../vues/patrimoine-overview.page |
| `PF-J1A-1252` | `BpmProfilePicker` | Ré-export TS | Spécifique Jambe 1 (Démo · Gelée) | `web/src/app/mon-projet-de-vie/contrats/profil.ts` | Depuis ../ui/profile-picker |
| `PF-J1A-1253` | `BpmProjectEditor` | Ré-export TS | Spécifique Jambe 1 (Démo · Gelée) | `web/src/app/mon-projet-de-vie/contrats/cadre.ts` | Depuis ../projets/project-editors |
| `PF-J1A-1254` | `BpmProjectPage` | Ré-export TS | Spécifique Jambe 1 (Démo · Gelée) | `web/src/app/mon-projet-de-vie/contrats/projet.ts` | Depuis ../projets/project.page |
| `PF-J1A-1255` | `BpmProjectsPage` | Ré-export TS | Spécifique Jambe 1 (Démo · Gelée) | `web/src/app/mon-projet-de-vie/contrats/projets.ts` | Depuis ../projets/projects.page |
| `PF-J1A-1256` | `BpmQuickSettle` | Ré-export TS | Spécifique Jambe 1 (Démo · Gelée) | `web/src/app/mon-projet-de-vie/contrats/quotidien.ts` | Depuis ../ui/quick-settle |
| `PF-J1A-1257` | `BpmReglementsPage` | Ré-export TS | Spécifique Jambe 1 (Démo · Gelée) | `web/src/app/mon-projet-de-vie/contrats/reglements.ts` | Depuis ../projets/reglements.page |
| `PF-J1A-1258` | `BpmRouterLink` | Ré-export TS | Spécifique Jambe 1 (Démo · Gelée) | `web/src/app/mon-projet-de-vie/contrats/budget.ts` | Depuis ../ui/bpm-router-link |
| `PF-J1A-1259` | `BpmRouterLink` | Ré-export TS | Spécifique Jambe 1 (Démo · Gelée) | `web/src/app/mon-projet-de-vie/contrats/cycle-reglages.ts` | Depuis ../ui/bpm-router-link |
| `PF-J1A-1260` | `BpmRouterLink` | Ré-export TS | Spécifique Jambe 1 (Démo · Gelée) | `web/src/app/mon-projet-de-vie/contrats/objectifs-dates.ts` | Depuis ../ui/bpm-router-link |
| `PF-J1A-1261` | `BpmRouterLink` | Ré-export TS | Spécifique Jambe 1 (Démo · Gelée) | `web/src/app/mon-projet-de-vie/contrats/vivre.ts` | Depuis ../ui/bpm-router-link |
| `PF-J1A-1262` | `BpmState` | Ré-export TS | Spécifique Jambe 1 (Démo · Gelée) | `web/src/app/mon-projet-de-vie/contrats/objectifs-dates.ts` | Depuis ../ui/state |
| `PF-J1A-1263` | `BpmState` | Ré-export TS | Spécifique Jambe 1 (Démo · Gelée) | `web/src/app/mon-projet-de-vie/contrats/previsions.ts` | Depuis ../ui/state |
| `PF-J1A-1264` | `BpmState` | Ré-export TS | Spécifique Jambe 1 (Démo · Gelée) | `web/src/app/mon-projet-de-vie/contrats/quotidien.ts` | Depuis ../ui/state |
| `PF-J1A-1265` | `BpmTaskEditor` | Ré-export TS | Spécifique Jambe 1 (Démo · Gelée) | `web/src/app/mon-projet-de-vie/contrats/cadre.ts` | Depuis ../projets/project-editors |
| `PF-J1A-1266` | `BpmTasksPage` | Ré-export TS | Spécifique Jambe 1 (Démo · Gelée) | `web/src/app/mon-projet-de-vie/contrats/taches.ts` | Depuis ../projets/tasks.page |
| `PF-J1A-1267` | `CenterBackLink` | Ré-export TS | Spécifique Jambe 1 (Démo · Gelée) | `web/src/app/mon-projet-de-vie/contrats/vivre.ts` | Depuis ../vues/center |
| `PF-J1A-1268` | `CHARGE_NATURE_LABEL` | Ré-export TS | Spécifique Jambe 1 (Démo · Gelée) | `web/src/app/mon-projet-de-vie/contrats/connexion.ts` | Depuis ../tampon |
| `PF-J1A-1269` | `ChargeurTampon` | Ré-export TS | Spécifique Jambe 1 (Démo · Gelée) | `web/src/app/mon-projet-de-vie/tampon/index.ts` | Depuis ../../platform/tampon |
| `PF-J1A-1270` | `creerChargeurTampon` | Ré-export TS | Spécifique Jambe 1 (Démo · Gelée) | `web/src/app/mon-projet-de-vie/tampon/index.ts` | Depuis ../../platform/tampon |
| `PF-J1A-1271` | `creerEcriture` | Ré-export TS | Spécifique Jambe 1 (Démo · Gelée) | `web/src/app/mon-projet-de-vie/contrats/connexion.ts` | Depuis ../../platform/tampon |
| `PF-J1A-1272` | `creerEcriture` | Ré-export TS | Spécifique Jambe 1 (Démo · Gelée) | `web/src/app/mon-projet-de-vie/tampon/index.ts` | Depuis ../../platform/tampon |
| `PF-J1A-1273` | `creerEcritureParLigne` | Ré-export TS | Spécifique Jambe 1 (Démo · Gelée) | `web/src/app/mon-projet-de-vie/contrats/connexion.ts` | Depuis ../../platform/tampon |
| `PF-J1A-1274` | `creerEcritureParLigne` | Ré-export TS | Spécifique Jambe 1 (Démo · Gelée) | `web/src/app/mon-projet-de-vie/tampon/index.ts` | Depuis ../../platform/tampon |
| `PF-J1A-1275` | `creerLectureTampon` | Ré-export TS | Spécifique Jambe 1 (Démo · Gelée) | `web/src/app/mon-projet-de-vie/contrats/connexion.ts` | Depuis ../../platform/tampon |
| `PF-J1A-1276` | `creerLectureTampon` | Ré-export TS | Spécifique Jambe 1 (Démo · Gelée) | `web/src/app/mon-projet-de-vie/tampon/index.ts` | Depuis ../../platform/tampon |
| `PF-J1A-1277` | `cycleReadingText` | Ré-export TS | Spécifique Jambe 1 (Démo · Gelée) | `web/src/app/mon-projet-de-vie/contrats/budget.ts` | Depuis ../vie/life-cycle-summary |
| `PF-J1A-1278` | `DraftHandle` | Ré-export TS | Spécifique Jambe 1 (Démo · Gelée) | `web/src/app/mon-projet-de-vie/tampon/index.ts` | Depuis ../../platform/tampon |
| `PF-J1A-1279` | `etatRequeteUrl` | Ré-export TS | Spécifique Jambe 1 (Démo · Gelée) | `web/src/app/mon-projet-de-vie/contrats/connexion.ts` | Depuis ../tampon |
| `PF-J1A-1280` | `etatRequeteUrl` | Ré-export TS | Spécifique Jambe 1 (Démo · Gelée) | `web/src/app/mon-projet-de-vie/tampon/index.ts` | Depuis ../../platform/tampon |
| `PF-J1A-1281` | `GoalTypeOption` | Ré-export TS | Spécifique Jambe 1 (Démo · Gelée) | `web/src/app/mon-projet-de-vie/contrats/cadre.ts` | Depuis ../vues/vision-goal-editor |
| `PF-J1A-1282` | `MpvAcces` | Ré-export TS | Spécifique Jambe 1 (Démo · Gelée) | `web/src/app/mon-projet-de-vie/contrats/connexion.ts` | Depuis ../tampon |
| `PF-J1A-1283` | `newRequestKey` | Ré-export TS | Spécifique Jambe 1 (Démo · Gelée) | `web/src/app/mon-projet-de-vie/contrats/connexion.ts` | Depuis ../tampon |
| `PF-J1A-1284` | `newRequestKey` | Ré-export TS | Spécifique Jambe 1 (Démo · Gelée) | `web/src/app/mon-projet-de-vie/tampon/index.ts` | Depuis ../../core/api-error |
| `PF-J1A-1285` | `normalizedSearch` | Ré-export TS | Spécifique Jambe 1 (Démo · Gelée) | `web/src/app/mon-projet-de-vie/contrats/objectifs-dates.ts` | Depuis ../objectifs/objectives-model |
| `PF-J1A-1286` | `objectiveRows` | Ré-export TS | Spécifique Jambe 1 (Démo · Gelée) | `web/src/app/mon-projet-de-vie/contrats/objectifs-dates.ts` | Depuis ../objectifs/objectives-model |
| `PF-J1A-1287` | `projectLink` | Ré-export TS | Spécifique Jambe 1 (Démo · Gelée) | `web/src/app/mon-projet-de-vie/contrats/cadre.ts` | Depuis ./declaration |
| `PF-J1A-1288` | `projectLink` | Ré-export TS | Spécifique Jambe 1 (Démo · Gelée) | `web/src/app/mon-projet-de-vie/contrats/declaration.ts` | Depuis ../mpv-ecrans |
| `PF-J1A-1289` | `shiftPeriod` | Ré-export TS | Spécifique Jambe 1 (Démo · Gelée) | `web/src/app/mon-projet-de-vie/contrats/cadre.ts` | Depuis ../../shared/page-banner.component |
| `PF-J1A-1290` | `TamponBrouillons` | Ré-export TS | Spécifique Jambe 1 (Démo · Gelée) | `web/src/app/mon-projet-de-vie/contrats/connexion.ts` | Depuis ../tampon |
| `PF-J1A-1291` | `TamponBrouillons` | Ré-export TS | Spécifique Jambe 1 (Démo · Gelée) | `web/src/app/mon-projet-de-vie/tampon/index.ts` | Depuis ../../platform/tampon |
| `PF-J1A-1292` | `TamponContextePage` | Ré-export TS | Spécifique Jambe 1 (Démo · Gelée) | `web/src/app/mon-projet-de-vie/contrats/connexion.ts` | Depuis ../tampon |
| `PF-J1A-1293` | `TamponContextePage` | Ré-export TS | Spécifique Jambe 1 (Démo · Gelée) | `web/src/app/mon-projet-de-vie/tampon/index.ts` | Depuis ../../platform/tampon |
| `PF-J1A-1294` | `TamponRafraichissement` | Ré-export TS | Spécifique Jambe 1 (Démo · Gelée) | `web/src/app/mon-projet-de-vie/contrats/connexion.ts` | Depuis ../tampon |
| `PF-J1A-1295` | `TamponRafraichissement` | Ré-export TS | Spécifique Jambe 1 (Démo · Gelée) | `web/src/app/mon-projet-de-vie/tampon/index.ts` | Depuis ../../platform/tampon |
| `PF-J1A-1296` | `BankImportRelais` | Service / Store Angular | Spécifique Jambe 1 (Démo · Gelée) | `web/src/app/mon-projet-de-vie/ui/bank-import.relais.ts` | local — — |
| `PF-J1A-1297` | `BpmActBudgetTypeRelais` | Service / Store Angular | Spécifique Jambe 1 (Démo · Gelée) | `web/src/app/mon-projet-de-vie/vues/act-budget-type.relais.ts` | local — — |
| `PF-J1A-1298` | `BpmBilansController` | Service / Store Angular | Spécifique Jambe 1 (Démo · Gelée) | `web/src/app/mon-projet-de-vie/vie/bilans.controller.ts` | local — — |
| `PF-J1A-1299` | `BpmCapDialogRelais` | Service / Store Angular | Spécifique Jambe 1 (Démo · Gelée) | `web/src/app/mon-projet-de-vie/ui/cap-dialog.relais.ts` | local — — |
| `PF-J1A-1300` | `BpmCapsController` | Service / Store Angular | Spécifique Jambe 1 (Démo · Gelée) | `web/src/app/mon-projet-de-vie/vues/caps.controller.ts` | local — — |
| `PF-J1A-1301` | `BpmCenterController` | Service / Store Angular | Spécifique Jambe 1 (Démo · Gelée) | `web/src/app/mon-projet-de-vie/vues/center.controller.ts` | local — — |
| `PF-J1A-1302` | `BpmClosingCapRelais` | Service / Store Angular | Spécifique Jambe 1 (Démo · Gelée) | `web/src/app/mon-projet-de-vie/vie/closing-dialogs.relais.ts` | local — — |
| `PF-J1A-1303` | `BpmClosingController` | Service / Store Angular | Spécifique Jambe 1 (Démo · Gelée) | `web/src/app/mon-projet-de-vie/vie/closing.controller.ts` | local — — |
| `PF-J1A-1304` | `BpmClosingDecisionRelais` | Service / Store Angular | Spécifique Jambe 1 (Démo · Gelée) | `web/src/app/mon-projet-de-vie/vie/closing-dialogs.relais.ts` | local — — |
| `PF-J1A-1305` | `BpmEntryFlowRelais` | Service / Store Angular | Spécifique Jambe 1 (Démo · Gelée) | `web/src/app/mon-projet-de-vie/ui/entry-flow.relais.ts` | local — — |
| `PF-J1A-1306` | `BpmEnvelopeDialogRelais` | Service / Store Angular | Spécifique Jambe 1 (Démo · Gelée) | `web/src/app/mon-projet-de-vie/projets/funding-dialogs.relais.ts` | local — — |
| `PF-J1A-1307` | `BpmExpensesController` | Service / Store Angular | Spécifique Jambe 1 (Démo · Gelée) | `web/src/app/mon-projet-de-vie/vues/expenses.controller.ts` | local — — |
| `PF-J1A-1308` | `BpmFigureTraceRelais` | Service / Store Angular | Spécifique Jambe 1 (Démo · Gelée) | `web/src/app/mon-projet-de-vie/ui/figure-trace.relais.ts` | local — — |
| `PF-J1A-1309` | `BpmGoalEditorRelais` | Service / Store Angular | Spécifique Jambe 1 (Démo · Gelée) | `web/src/app/mon-projet-de-vie/vues/vision-goal-editor.relais.ts` | local — — |
| `PF-J1A-1310` | `BpmLineDetailRelais` | Service / Store Angular | Spécifique Jambe 1 (Démo · Gelée) | `web/src/app/mon-projet-de-vie/ui/line-detail.relais.ts` | local — — |
| `PF-J1A-1311` | `BpmObjectifRelais` | Service / Store Angular | Spécifique Jambe 1 (Démo · Gelée) | `web/src/app/mon-projet-de-vie/vues/objectif.relais.ts` | local — — |
| `PF-J1A-1312` | `BpmOperationEditorRelais` | Service / Store Angular | Spécifique Jambe 1 (Démo · Gelée) | `web/src/app/mon-projet-de-vie/ui/operation-editor.relais.ts` | local — — |
| `PF-J1A-1313` | `BpmPatrimoineOverviewRelais` | Service / Store Angular | Spécifique Jambe 1 (Démo · Gelée) | `web/src/app/mon-projet-de-vie/vues/patrimoine-overview.relais.ts` | local — — |
| `PF-J1A-1314` | `BpmProfilePickerRelais` | Service / Store Angular | Spécifique Jambe 1 (Démo · Gelée) | `web/src/app/mon-projet-de-vie/ui/profile-picker.relais.ts` | local — — |
| `PF-J1A-1315` | `BpmProjectController` | Service / Store Angular | Spécifique Jambe 1 (Démo · Gelée) | `web/src/app/mon-projet-de-vie/projets/project.controller.ts` | local — — |
| `PF-J1A-1316` | `BpmProjectEditorRelais` | Service / Store Angular | Spécifique Jambe 1 (Démo · Gelée) | `web/src/app/mon-projet-de-vie/projets/project-editors.relais.ts` | local — — |
| `PF-J1A-1317` | `BpmProjectFlowsRelais` | Service / Store Angular | Spécifique Jambe 1 (Démo · Gelée) | `web/src/app/mon-projet-de-vie/ui/project-flows.relais.ts` | local — — |
| `PF-J1A-1318` | `BpmProjectsController` | Service / Store Angular | Spécifique Jambe 1 (Démo · Gelée) | `web/src/app/mon-projet-de-vie/projets/projects.controller.ts` | local — — |
| `PF-J1A-1319` | `BpmQuickSettleRelais` | Service / Store Angular | Spécifique Jambe 1 (Démo · Gelée) | `web/src/app/mon-projet-de-vie/ui/quick-settle.relais.ts` | local — — |
| `PF-J1A-1320` | `BpmReglementsRelais` | Service / Store Angular | Spécifique Jambe 1 (Démo · Gelée) | `web/src/app/mon-projet-de-vie/projets/reglements.relais.ts` | local — — |
| `PF-J1A-1321` | `BpmTaskEditorRelais` | Service / Store Angular | Spécifique Jambe 1 (Démo · Gelée) | `web/src/app/mon-projet-de-vie/projets/project-editors.relais.ts` | local — — |
| `PF-J1A-1322` | `BpmTasksController` | Service / Store Angular | Spécifique Jambe 1 (Démo · Gelée) | `web/src/app/mon-projet-de-vie/projets/tasks.controller.ts` | local — — |
| `PF-J1A-1323` | `BpmTaskShareDialogRelais` | Service / Store Angular | Spécifique Jambe 1 (Démo · Gelée) | `web/src/app/mon-projet-de-vie/projets/funding-dialogs.relais.ts` | local — — |
| `PF-J1A-1324` | `MpvAcces` | Service / Store Angular | Spécifique Jambe 1 (Démo · Gelée) | `web/src/app/mon-projet-de-vie/tampon/mpv-acces.ts` | providedIn: root — — |
| `PF-J1A-1325` | `MpvActions` | Service / Store Angular | Spécifique Jambe 1 (Démo · Gelée) | `web/src/app/mon-projet-de-vie/cadre/mpv-actions.ts` | local — — |
| `PF-J1A-1326` | `MpvImportAcces` | Service / Store Angular | Spécifique Jambe 1 (Démo · Gelée) | `web/src/app/mon-projet-de-vie/tampon/mpv-import-acces.ts` | providedIn: root — — |
| `PF-J1A-1327` | `ProjectFunding` | Service / Store Angular | Spécifique Jambe 1 (Démo · Gelée) | `web/src/app/mon-projet-de-vie/ui/project-funding.ts` | providedIn: root — — |
| `PF-J1A-1328` | `AlertTone` | Type TS | Spécifique Jambe 1 (Démo · Gelée) | `web/src/app/mon-projet-de-vie/vie/closing-kit.ts` | Code couleur d'alerte de la page « Clôture du cycle », le même partout : vert ('ok') : bon, validé ; puis, du moins au plus grave : bl… |
| `PF-J1A-1329` | `BilanSource` | Type TS | Spécifique Jambe 1 (Démo · Gelée) | `web/src/app/mon-projet-de-vie/tampon/modeles/bilans.models.ts` | — |
| `PF-J1A-1330` | `BilanStatus` | Type TS | Spécifique Jambe 1 (Démo · Gelée) | `web/src/app/mon-projet-de-vie/tampon/modeles/bilans.models.ts` | — |
| `PF-J1A-1331` | `BpmAmountFlow` | Type TS | Spécifique Jambe 1 (Démo · Gelée) | `web/src/app/mon-projet-de-vie/ui/amount.ts` | — |
| `PF-J1A-1332` | `BpmAmountTone` | Type TS | Spécifique Jambe 1 (Démo · Gelée) | `web/src/app/mon-projet-de-vie/ui/amount.ts` | — |
| `PF-J1A-1333` | `BudgetFamille` | Type TS | Spécifique Jambe 1 (Démo · Gelée) | `web/src/app/mon-projet-de-vie/tampon/modeles/models.ts` | Case du budget [P] : chaque élément du budget dans une case, et une seule. |
| `PF-J1A-1334` | `Cadence` | Type TS | Spécifique Jambe 1 (Démo · Gelée) | `web/src/app/mon-projet-de-vie/tampon/modeles/models.ts` | — |
| `PF-J1A-1335` | `CapBrief` | Type TS | Spécifique Jambe 1 (Démo · Gelée) | `web/src/app/mon-projet-de-vie/tampon/modeles/caps.models.ts` | Résumé d'un plafond joint au registre : plafond, engagé, marge, consommation, dépassement. |
| `PF-J1A-1336` | `CapDialogCenter` | Type TS | Spécifique Jambe 1 (Démo · Gelée) | `web/src/app/mon-projet-de-vie/ui/cap-dialog.ts` | Poste proposé dans la fenêtre : son nom et ce qu'il engage sur le cycle lu. |
| `PF-J1A-1337` | `CapLevel` | Type TS | Spécifique Jambe 1 (Démo · Gelée) | `web/src/app/mon-projet-de-vie/tampon/modeles/caps.models.ts` | Niveau de consommation d'un plafond, rendu par le middleware Budget (seule source des seuils) : none (sans plafond), low, mid, high, n… |
| `PF-J1A-1338` | `CenterOption` | Type TS | Spécifique Jambe 1 (Démo · Gelée) | `web/src/app/mon-projet-de-vie/ui/operation-editor.relais.ts` | — |
| `PF-J1A-1339` | `ChargeNature` | Type TS | Spécifique Jambe 1 (Démo · Gelée) | `web/src/app/mon-projet-de-vie/tampon/modeles/models.ts` | Nature des charges du projet de vie [P] : indispensables, courantes (vie de tous les jours), projets de la vie. |
| `PF-J1A-1340` | `ClosingActionTarget` | Type TS | Spécifique Jambe 1 (Démo · Gelée) | `web/src/app/mon-projet-de-vie/tampon/modeles/closing.models.ts` | Où retrouver l'objet d'une action sur le site. |
| `PF-J1A-1341` | `ClosingCheckState` | Type TS | Spécifique Jambe 1 (Démo · Gelée) | `web/src/app/mon-projet-de-vie/tampon/modeles/closing.models.ts` | — |
| `PF-J1A-1342` | `ClosingCheckTarget` | Type TS | Spécifique Jambe 1 (Démo · Gelée) | `web/src/app/mon-projet-de-vie/tampon/modeles/closing.models.ts` | Où agir pour résoudre une incohérence : une ligne, une page du site, une section de cette page… |
| `PF-J1A-1343` | `ClosingCriterionState` | Type TS | Spécifique Jambe 1 (Démo · Gelée) | `web/src/app/mon-projet-de-vie/tampon/modeles/closing.models.ts` | done : traité ; todo : à traiter maintenant ; later : pas encore faisable ; none : sans objet ce cycle. |
| `PF-J1A-1344` | `ClosingGroup` | Type TS | Spécifique Jambe 1 (Démo · Gelée) | `web/src/app/mon-projet-de-vie/tampon/modeles/closing.models.ts` | — |
| `PF-J1A-1345` | `ClosingPhase` | Type TS | Spécifique Jambe 1 (Démo · Gelée) | `web/src/app/mon-projet-de-vie/tampon/modeles/closing.models.ts` | running : le cycle court (suivi des points) ; to_close : son dernier jour est passé, le cycle est en clôture. |
| `PF-J1A-1346` | `ClosingPointState` | Type TS | Spécifique Jambe 1 (Démo · Gelée) | `web/src/app/mon-projet-de-vie/tampon/modeles/closing.models.ts` | open : à traiter ; closed : traité (réglé, écarté, décidé, vérifié) ; deferred : non validé ici, revu dans un cycle à venir ; later : … |
| `PF-J1A-1347` | `CoverageStatus` | Type TS | Spécifique Jambe 1 (Démo · Gelée) | `web/src/app/mon-projet-de-vie/tampon/modeles/models.ts` | — |
| `PF-J1A-1348` | `Direction` | Type TS | Spécifique Jambe 1 (Démo · Gelée) | `web/src/app/mon-projet-de-vie/tampon/modeles/models.ts` | — |
| `PF-J1A-1349` | `EtapeDuParcours` | Type TS | Spécifique Jambe 1 (Démo · Gelée) | `web/src/app/mon-projet-de-vie/tampon/modeles/life.models.ts` | Les cinq étapes du parcours du cycle, dans l'ordre. |
| `PF-J1A-1350` | `EtatDEtape` | Type TS | Spécifique Jambe 1 (Démo · Gelée) | `web/src/app/mon-projet-de-vie/tampon/modeles/life.models.ts` | État d'une étape : à faire (la prochaine en sort), à surveiller, à jour. |
| `PF-J1A-1351` | `FundingSource` | Type TS | Spécifique Jambe 1 (Démo · Gelée) | `web/src/app/mon-projet-de-vie/tampon/modeles/projects.models.ts` | Source de financement d'un projet de la vie (docs/COMPTABILITE-PROJET-DE-VIE.md). |
| `PF-J1A-1352` | `GoalType` | Type TS | Spécifique Jambe 1 (Démo · Gelée) | `web/src/app/mon-projet-de-vie/tampon/modeles/models.ts` | — |
| `PF-J1A-1353` | `HighlightTone` | Type TS | Spécifique Jambe 1 (Démo · Gelée) | `web/src/app/mon-projet-de-vie/tampon/modeles/bilans.models.ts` | — |
| `PF-J1A-1354` | `LifeHealth` | Type TS | Spécifique Jambe 1 (Démo · Gelée) | `web/src/app/mon-projet-de-vie/tampon/modeles/life.models.ts` | — |
| `PF-J1A-1355` | `LifeVoletKey` | Type TS | Spécifique Jambe 1 (Démo · Gelée) | `web/src/app/mon-projet-de-vie/tampon/modeles/life.models.ts` | — |
| `PF-J1A-1356` | `LineStatus` | Type TS | Spécifique Jambe 1 (Démo · Gelée) | `web/src/app/mon-projet-de-vie/tampon/modeles/models.ts` | — |
| `PF-J1A-1357` | `MpvCreation` | Type TS | Spécifique Jambe 1 (Démo · Gelée) | `web/src/app/mon-projet-de-vie/cadre/mpv-actions.ts` | — |
| `PF-J1A-1358` | `MpvEcranCharge` | Type TS | Spécifique Jambe 1 (Démo · Gelée) | `web/src/app/mon-projet-de-vie/mpv-types.ts` | Un écran chargé à la demande (copie propre à Mon projet de vie, rangée dans 'pages/<etape>/'). |
| `PF-J1A-1359` | `MpvEtapeCle` | Type TS | Spécifique Jambe 1 (Démo · Gelée) | `web/src/app/mon-projet-de-vie/mpv-types.ts` | Les étapes, dans l'ordre du parcours : la page principale, puis les cinq étapes du cycle. |
| `PF-J1A-1360` | `MpvFiche` | Type TS | Spécifique Jambe 1 (Démo · Gelée) | `web/src/app/mon-projet-de-vie/mpv-types.ts` | Une fiche ou un détail suit la page qui l'ouvre. |
| `PF-J1A-1361` | `MpvTeinte` | Type TS | Spécifique Jambe 1 (Démo · Gelée) | `web/src/app/mon-projet-de-vie/mpv-types.ts` | Teinte d'Astra qui repère une étape dans le bandeau (la page entière garde la teinte de Mon quotidien). |
| `PF-J1A-1362` | `OverrunReason` | Type TS | Spécifique Jambe 1 (Démo · Gelée) | `web/src/app/mon-projet-de-vie/tampon/modeles/projects.models.ts` | — |
| `PF-J1A-1363` | `OverrunStatus` | Type TS | Spécifique Jambe 1 (Démo · Gelée) | `web/src/app/mon-projet-de-vie/tampon/modeles/projects.models.ts` | — |
| `PF-J1A-1364` | `ProjectBudgetKind` | Type TS | Spécifique Jambe 1 (Démo · Gelée) | `web/src/app/mon-projet-de-vie/tampon/modeles/projects.models.ts` | Variante du budget d'un projet : 'standard' (projet de la vie financé) ou 'life' (projet de vie, non standard). |
| `PF-J1A-1365` | `ProjectBudgetState` | Type TS | Spécifique Jambe 1 (Démo · Gelée) | `web/src/app/mon-projet-de-vie/tampon/modeles/projects.models.ts` | Projets de la vie (contrats de 'api/src/modules/mon-projet-de-vie/projects.mjs'). Les projets et les tâches sont ceux du noyau ; le mo… |
| `PF-J1A-1366` | `ProjectTaskView` | Type TS | Spécifique Jambe 1 (Démo · Gelée) | `web/src/app/mon-projet-de-vie/projets/project-page-host.ts` | Une tâche telle que la fiche projet l'affiche (carte, fenêtre de la tâche). |
| `PF-J1A-1367` | `QuickSettleOutcome` | Type TS | Spécifique Jambe 1 (Démo · Gelée) | `web/src/app/mon-projet-de-vie/ui/quick-settle.relais.ts` | — |
| `PF-J1A-1368` | `RecCadence` | Type TS | Spécifique Jambe 1 (Démo · Gelée) | `web/src/app/mon-projet-de-vie/vues/act-budget-type.relais.ts` | — |
| `PF-J1A-1369` | `RegisterLineStatus` | Type TS | Spécifique Jambe 1 (Démo · Gelée) | `web/src/app/mon-projet-de-vie/tampon/modeles/models.ts` | État d'une charge spéciale de projet (budget attribué, dépassement) : présentée, jamais totalisée. |
| `PF-J1A-1370` | `RegisterScope` | Type TS | Spécifique Jambe 1 (Démo · Gelée) | `web/src/app/mon-projet-de-vie/tampon/modeles/models.ts` | — |
| `PF-J1A-1371` | `ReturnCadence` | Type TS | Spécifique Jambe 1 (Démo · Gelée) | `web/src/app/mon-projet-de-vie/tampon/modeles/projects.models.ts` | — |
| `PF-J1A-1372` | `SettleableLine` | Type TS | Spécifique Jambe 1 (Démo · Gelée) | `web/src/app/mon-projet-de-vie/ui/quick-settle.ts` | Une échéance telle qu'une page l'affiche : la ligne complète du registre, ou sa forme allégée (Gestion du projet de vie), dont la lign… |
| `PF-J1A-1373` | `SignalHealth` | Type TS | Spécifique Jambe 1 (Démo · Gelée) | `web/src/app/mon-projet-de-vie/tampon/modeles/meteo.models.ts` | — |
| `PF-J1A-1374` | `SourceDeFinancement` | Type TS | Spécifique Jambe 1 (Démo · Gelée) | `web/src/app/mon-projet-de-vie/tampon/modeles/flow.models.ts` | — |
| `PF-J1A-1375` | `TaskCostMode` | Type TS | Spécifique Jambe 1 (Démo · Gelée) | `web/src/app/mon-projet-de-vie/projets/project-editors.relais.ts` | — |
| `PF-J1A-1376` | `TaskCostMode` | Type TS | Spécifique Jambe 1 (Démo · Gelée) | `web/src/app/mon-projet-de-vie/tampon/modeles/projects.models.ts` | Budget restant d'une tâche : selon le temps restant (part × temps restant) ou selon le temps consommé (taux × heures). |
| `PF-J1A-1377` | `Volet` | Type TS | Spécifique Jambe 1 (Démo · Gelée) | `web/src/app/mon-projet-de-vie/pages/vivre/mpv-volets.ts` | — |
| `PF-J1A-1378` | `WeatherKey` | Type TS | Spécifique Jambe 1 (Démo · Gelée) | `web/src/app/mon-projet-de-vie/tampon/modeles/meteo.models.ts` | — |
| `PF-J1A-1379` | `Write` | Type TS | Spécifique Jambe 1 (Démo · Gelée) | `web/src/app/mon-projet-de-vie/projets/project-write-flow.ts` | Écriture de la page. 'fund' : rejouée après un refus de financement, elle demande au middleware Budget d'accorder dans la même écritur… |

### 3.3 App N3 `mon-projet-de-vie` — Objets SQL (`14-projet-de-vie.sql`, `15-projets-finances.sql`) (15)

| Clé Pivot | Nom de l’objet / fonction | Nature | Portée & Réutilisation | Fichier code / SQL | Signature / Rôle |
| :--- | :--- | :--- | :--- | :--- | :--- |
| `PF-J1A-1380` | `FUNC_CL_vie_a_traiter` | Fonction SQL | Spécifique Jambe 1 (Démo · Gelée) | `base-de-donnees/objets/14-projet-de-vie.sql` | (profil text, jour date) |
| `PF-J1A-1381` | `FUNC_CL_vie_cycle` | Fonction SQL | Spécifique Jambe 1 (Démo · Gelée) | `base-de-donnees/objets/14-projet-de-vie.sql` | (profil text, jour date) |
| `PF-J1A-1382` | `FUNC_CL_vie_lignes` | Fonction SQL | Spécifique Jambe 1 (Démo · Gelée) | `base-de-donnees/objets/14-projet-de-vie.sql` | (profil text, jour date) |
| `PF-J1A-1383` | `FUNC_CL_vie_natures` | Fonction SQL | Spécifique Jambe 1 (Démo · Gelée) | `base-de-donnees/objets/14-projet-de-vie.sql` | (profil text, jour date) |
| `PF-J1A-1384` | `FUNC_MP_vie_financement` | Fonction SQL | Spécifique Jambe 1 (Démo · Gelée) | `base-de-donnees/objets/15-projets-finances.sql` | (profil text, jour date) |
| `PF-J1A-1385` | `FUNC_CL_vie_projets` | Fonction SQL (pré-compilée @formule) | Spécifique Jambe 1 (Démo · Gelée) | `base-de-donnees/objets/14-projet-de-vie.sql` | Déclarée via M_PROC_declarer_traitement |
| `PF-J1A-1386` | `FUNC_CL_vie_resultats` | Fonction SQL (pré-compilée @formule) | Spécifique Jambe 1 (Démo · Gelée) | `base-de-donnees/objets/14-projet-de-vie.sql` | Déclarée via M_PROC_declarer_traitement |
| `PF-J1A-1387` | `FUNC_MP_vie_synthese` | Fonction SQL (pré-compilée @formule) | Spécifique Jambe 1 (Démo · Gelée) | `base-de-donnees/objets/15-projets-finances.sql` | Déclarée via M_PROC_declarer_traitement |
| `PF-J1A-1388` | `PROC_CL_vie_a_traiter` | Procédure SQL (calcul générée) | Spécifique Jambe 1 (Démo · Gelée) | `base-de-donnees/objets/14-projet-de-vie.sql` | Section CL · traitement vie_a_traiter |
| `PF-J1A-1389` | `PROC_CL_vie_cycle` | Procédure SQL (calcul générée) | Spécifique Jambe 1 (Démo · Gelée) | `base-de-donnees/objets/14-projet-de-vie.sql` | Section CL · traitement vie_cycle |
| `PF-J1A-1390` | `PROC_CL_vie_natures` | Procédure SQL (calcul générée) | Spécifique Jambe 1 (Démo · Gelée) | `base-de-donnees/objets/14-projet-de-vie.sql` | Section CL · traitement vie_natures |
| `PF-J1A-1391` | `PROC_CL_vie_projets` | Procédure SQL (calcul générée) | Spécifique Jambe 1 (Démo · Gelée) | `base-de-donnees/objets/14-projet-de-vie.sql` | Section CL · traitement vie_projets |
| `PF-J1A-1392` | `PROC_CL_vie_resultats` | Procédure SQL (calcul générée) | Spécifique Jambe 1 (Démo · Gelée) | `base-de-donnees/objets/14-projet-de-vie.sql` | Section CL · traitement vie_resultats |
| `PF-J1A-1393` | `PROC_MP_vie_financement` | Procédure SQL (calcul générée) | Spécifique Jambe 1 (Démo · Gelée) | `base-de-donnees/objets/15-projets-finances.sql` | Section MP · traitement vie_financement |
| `PF-J1A-1394` | `PROC_MP_vie_synthese` | Procédure SQL (calcul générée) | Spécifique Jambe 1 (Démo · Gelée) | `base-de-donnees/objets/15-projets-finances.sql` | Section MP · traitement vie_synthese |

### 3.4 App N3 `famille` — Back-Office N3 & Demandes CHUB (141)

| Clé Pivot | Nom de l’objet / fonction | Nature | Portée & Réutilisation | Fichier code / SQL | Signature / Rôle |
| :--- | :--- | :--- | :--- | :--- | :--- |
| `PF-J1A-1395` | `famille.cyclesAvantLaDate` | Calcul serveur déclaré | Spécifique Jambe 1 (Démo · Gelée) | `api/src/modules/famille/vues-epargne.mjs` | Enregistré dans le catalogue produit des calculs |
| `PF-J1A-1396` | `famille.cyclesPourFinir` | Calcul serveur déclaré | Spécifique Jambe 1 (Démo · Gelée) | `api/src/modules/famille/vues-epargne.mjs` | Enregistré dans le catalogue produit des calculs |
| `PF-J1A-1397` | `famille.ecart` | Calcul serveur déclaré | Spécifique Jambe 1 (Démo · Gelée) | `api/src/modules/famille/vues-cycles.mjs` | Enregistré dans le catalogue produit des calculs |
| `PF-J1A-1398` | `famille.effortDuCycle` | Calcul serveur déclaré | Spécifique Jambe 1 (Démo · Gelée) | `api/src/modules/famille/vues-epargne.mjs` | Enregistré dans le catalogue produit des calculs |
| `PF-J1A-1399` | `famille.effortTotal` | Calcul serveur déclaré | Spécifique Jambe 1 (Démo · Gelée) | `api/src/modules/famille/vues-epargne.mjs` | Enregistré dans le catalogue produit des calculs |
| `PF-J1A-1400` | `famille.manqueParCycle` | Calcul serveur déclaré | Spécifique Jambe 1 (Démo · Gelée) | `api/src/modules/famille/vues-epargne.mjs` | Enregistré dans le catalogue produit des calculs |
| `PF-J1A-1401` | `champs` | Constante / Contrat exporté | Spécifique Jambe 1 (Démo · Gelée) | `api/src/modules/famille/champs.mjs` | { |
| `PF-J1A-1402` | `familleConsommationsLectures` | Constante / Contrat exporté | Spécifique Jambe 1 (Démo · Gelée) | `api/src/modules/famille/lectures.mjs` | [ |
| `PF-J1A-1403` | `familleFinancementSql` | Constante / Contrat exporté | Spécifique Jambe 1 (Démo · Gelée) | `api/src/modules/famille/financement.mjs` | [ |
| `PF-J1A-1404` | `familleLectures` | Constante / Contrat exporté | Spécifique Jambe 1 (Démo · Gelée) | `api/src/modules/famille/lectures.mjs` | [ |
| `PF-J1A-1405` | `familleNatures` | Constante / Contrat exporté | Spécifique Jambe 1 (Démo · Gelée) | `api/src/modules/famille/schema.mjs` | { |
| `PF-J1A-1406` | `familleParametres` | Constante / Contrat exporté | Spécifique Jambe 1 (Démo · Gelée) | `api/src/modules/famille/parametres.mjs` | [ |
| `PF-J1A-1407` | `familleSchema` | Constante / Contrat exporté | Spécifique Jambe 1 (Démo · Gelée) | `api/src/modules/famille/schema.mjs` | { |
| `PF-J1A-1408` | `familleServices` | Constante / Contrat exporté | Spécifique Jambe 1 (Démo · Gelée) | `api/src/modules/famille/services.mjs` | Ce que Budget Famille dit de lui-même au socle : la signature de ses appels, les middlewares qui le servent (directement, ou à travers… |
| `PF-J1A-1409` | `PARTS` | Constante / Contrat exporté | Spécifique Jambe 1 (Démo · Gelée) | `api/src/modules/famille/projets.mjs` | Les trois parts de l'enveloppe que l'écran envoie, et la source de financement de chacune. |
| `PF-J1A-1410` | `PROJET_FINANCE` | Constante / Contrat exporté | Spécifique Jambe 1 (Démo · Gelée) | `api/src/modules/famille/financement.mjs` | 'familleProjet'; |
| `PF-J1A-1411` | `saisies` | Constante / Contrat exporté | Spécifique Jambe 1 (Démo · Gelée) | `api/src/modules/famille/champs.mjs` | { |
| `PF-J1A-1412` | `STATUTS_DEPASSEMENT` | Constante / Contrat exporté | Spécifique Jambe 1 (Démo · Gelée) | `api/src/modules/famille/financement.mjs` | Une demande de dépassement dans les mots du foyer : elle attend, elle est accordée, ou refusée. |
| `PF-J1A-1413` | `createDecisions` | Fonction exportée | Spécifique Jambe 1 (Démo · Gelée) | `api/src/modules/famille/decisions.mjs` | (socle, droits, liens, acces, financement) |
| `PF-J1A-1414` | `createDroits` | Fonction exportée | Spécifique Jambe 1 (Démo · Gelée) | `api/src/modules/famille/droits.mjs` | (socle, partage) — 'partage()' : le budget partagé du middleware Budget, ouvert avec ces mêmes droits. |
| `PF-J1A-1415` | `createExportProjet` | Fonction exportée | Spécifique Jambe 1 (Démo · Gelée) | `api/src/modules/famille/exports.mjs` | (projetsVus, vues) — Exporte le dossier complet d'un projet familial en Markdown (mêmes droits de visibilité que la fiche projet). |
| `PF-J1A-1416` | `createExports` | Fonction exportée | Spécifique Jambe 1 (Démo · Gelée) | `api/src/modules/famille/exports.mjs` | (suivi, vues) |
| `PF-J1A-1417` | `createFoyer` | Fonction exportée | Spécifique Jambe 1 (Démo · Gelée) | `api/src/modules/famille/foyer.mjs` | (socle, droits, partage, epargne) |
| `PF-J1A-1418` | `createPhotos` | Fonction exportée | Spécifique Jambe 1 (Démo · Gelée) | `api/src/modules/famille/photos.mjs` | (socle, droits, acces, epargne) |
| `PF-J1A-1419` | `createProjets` | Fonction exportée | Spécifique Jambe 1 (Démo · Gelée) | `api/src/modules/famille/projets.mjs` | (socle, droits, liens, partage, financement) |
| `PF-J1A-1420` | `createProjetsLies` | Fonction exportée | Spécifique Jambe 1 (Démo · Gelée) | `api/src/modules/famille/projets-lies.mjs` | (socle, financement) |
| `PF-J1A-1421` | `createRegroupements` | Fonction exportée | Spécifique Jambe 1 (Démo · Gelée) | `api/src/modules/famille/regroupements.mjs` | (acces, { membresDe, titreDe }) — 'membresDe(etat, ctx)' : les membres dans l'ordre du foyer. 'titreDe(etat, projetId)' : le titre d'un pro… |
| `PF-J1A-1422` | `createVues` | Fonction exportée | Spécifique Jambe 1 (Démo · Gelée) | `api/src/modules/famille/vues.mjs` | (socle, droits, acces) |
| `PF-J1A-1423` | `createVuesCycles` | Fonction exportée | Spécifique Jambe 1 (Démo · Gelée) | `api/src/modules/famille/vues-cycles.mjs` | (socle, { acces, vues, photos: photosTenues, clotures, epargne }) |
| `PF-J1A-1424` | `createVuesEpargne` | Fonction exportée | Spécifique Jambe 1 (Démo · Gelée) | `api/src/modules/famille/vues-epargne.mjs` | (socle, { droits, acces, vues, projets, epargne, cycles }) |
| `PF-J1A-1425` | `createVuesProjets` | Fonction exportée | Spécifique Jambe 1 (Démo · Gelée) | `api/src/modules/famille/vues-projets.mjs` | (socle, droits, acces, vues, financement) |
| `PF-J1A-1426` | `createVuesSuivi` | Fonction exportée | Spécifique Jambe 1 (Démo · Gelée) | `api/src/modules/famille/vues-suivi.mjs` | (socle, { acces, vues, projets, epargne }) |
| `PF-J1A-1427` | `exigerDetail` | Fonction exportée | Spécifique Jambe 1 (Démo · Gelée) | `api/src/modules/famille/vues-suivi.mjs` | (vue) — Le détail des comptes se lit avec le budget complet. |
| `PF-J1A-1428` | `humeurDuMois` | Fonction exportée | Spécifique Jambe 1 (Démo · Gelée) | `api/src/modules/famille/parcours.mjs` | ({ cycle, plafonds }) — L'humeur du mois, en un mot : 'vide' tant que rien n'est prévu, 'rouge' s'il doit manquer de l'argent, 'serre' si u… |
| `PF-J1A-1429` | `ordreDuJour` | Fonction exportée | Spécifique Jambe 1 (Démo · Gelée) | `api/src/modules/famille/parcours.mjs` | (membres, voitTout, debut, nombres) — Qui présente chaque temps du conseil, qui prend le relais quand cette personne n'est pas là, et combi… |
| `PF-J1A-1430` | `alertesEnVigueur` | Fonction fléchée exportée | Spécifique Jambe 1 (Démo · Gelée) | `api/src/modules/famille/parametres.mjs` | Ce que la base signale pour le foyer, sans les clôtures quand l'application n'en tient pas. |
| `PF-J1A-1431` | `axeDe` | Fonction fléchée exportée | Spécifique Jambe 1 (Démo · Gelée) | `api/src/modules/famille/regroupements.mjs` | (valeur) => (valeur ? oneOf('groupe', valeur, Object.keys(AXES)) : nul |
| `PF-J1A-1432` | `cadencesAutoriseesDe` | Fonction fléchée exportée | Spécifique Jambe 1 (Démo · Gelée) | `api/src/modules/famille/parametres.mjs` | Les cadences de cycle autorisées pour l'application (réglées sur la page du module Cycle). |
| `PF-J1A-1433` | `clePourUnNouveauFoyer` | Fonction fléchée exportée | Spécifique Jambe 1 (Démo · Gelée) | `api/src/modules/famille/parametres.mjs` | La clé de répartition d'un foyer qui n'en choisit pas. |
| `PF-J1A-1434` | `cloturesActives` | Fonction fléchée exportée | Spécifique Jambe 1 (Démo · Gelée) | `api/src/modules/famille/parametres.mjs` | L'application clôt-elle ses cycles ? Réglé pour elle sur la page du module Cycle. |
| `PF-J1A-1435` | `compter` | Fonction fléchée exportée | Spécifique Jambe 1 (Démo · Gelée) | `api/src/modules/famille/regroupements.mjs` | (lignes) => ({ |
| `PF-J1A-1436` | `estActif` | Fonction fléchée exportée | Spécifique Jambe 1 (Démo · Gelée) | `api/src/modules/famille/droits.mjs` | (membre) => estDansGroupe('MB_budget_participants', 'status', membre.s |
| `PF-J1A-1437` | `estFait` | Fonction fléchée exportée | Spécifique Jambe 1 (Démo · Gelée) | `api/src/modules/famille/regroupements.mjs` | Un mouvement payé, ou reçu. |
| `PF-J1A-1438` | `estParent` | Fonction fléchée exportée | Spécifique Jambe 1 (Démo · Gelée) | `api/src/modules/famille/droits.mjs` | (membre) => estDansGroupe('FB_membres', 'role', membre.role, 'parent') |
| `PF-J1A-1439` | `estPilote` | Fonction fléchée exportée | Spécifique Jambe 1 (Démo · Gelée) | `api/src/modules/famille/droits.mjs` | (membre) => estDansGroupe('FB_membres', 'role', membre.role, 'pilote') |
| `PF-J1A-1440` | `estPresent` | Fonction fléchée exportée | Spécifique Jambe 1 (Démo · Gelée) | `api/src/modules/famille/droits.mjs` | Dans le foyer, ou invité à le rejoindre. |
| `PF-J1A-1441` | `etapesDuMois` | Fonction fléchée exportée | Spécifique Jambe 1 (Démo · Gelée) | `api/src/modules/famille/parcours.mjs` | (faits) => [ |
| `PF-J1A-1442` | `familleCibles` | Fonction fléchée exportée | Spécifique Jambe 1 (Démo · Gelée) | `api/src/modules/famille/financement.mjs` | Le projet derrière une enveloppe, pour les écrans du middleware. |
| `PF-J1A-1443` | `familleRoutes` | Fonction fléchée exportée | Spécifique Jambe 1 (Démo · Gelée) | `api/src/modules/famille/routes.mjs` | Routes de Budget Famille : une par demande CHUB.FAMILLE.*. Elles ne servent qu'au bus CHUB, jamais directement. 'ctx.userId' est la pa… |
| `PF-J1A-1444` | `gardeLaVue` | Fonction fléchée exportée | Spécifique Jambe 1 (Démo · Gelée) | `api/src/modules/famille/regroupements.mjs` | (nom) => VUES[nom]; |
| `PF-J1A-1445` | `heure` | Fonction fléchée exportée | Spécifique Jambe 1 (Démo · Gelée) | `api/src/modules/famille/projets.mjs` | (champ, valeur) => { |
| `PF-J1A-1446` | `personneDe` | Fonction fléchée exportée | Spécifique Jambe 1 (Démo · Gelée) | `api/src/modules/famille/regroupements.mjs` | La personne d'un mouvement : celle qui reçoit un revenu, sinon celle qui paie ('null' : le pot commun). |
| `PF-J1A-1447` | `pourLeSujet` | Fonction fléchée exportée | Spécifique Jambe 1 (Démo · Gelée) | `api/src/modules/famille/projets.mjs` | Une demande née d'une décision garde le vote dont elle vient. |
| `PF-J1A-1448` | `premiersPas` | Fonction fléchée exportée | Spécifique Jambe 1 (Démo · Gelée) | `api/src/modules/famille/parcours.mjs` | Les premiers pas d'un foyer : ce qui est déjà en place, pour ne montrer que ce qui manque. |
| `PF-J1A-1449` | `statutDuDepassement` | Fonction fléchée exportée | Spécifique Jambe 1 (Démo · Gelée) | `api/src/modules/famille/financement.mjs` | (statut) => STATUTS_DEPASSEMENT.find((s) => s.groupe === null ¦¦ estDa |
| `PF-J1A-1450` | `vueDe` | Fonction fléchée exportée | Spécifique Jambe 1 (Démo · Gelée) | `api/src/modules/famille/regroupements.mjs` | (valeur) => oneOf('vue', valeur ¦¦ undefined, Object.keys(VUES), 'tous |
| `PF-J1A-1451` | `avancer` | Fonction interne | Spécifique Jambe 1 (Démo · Gelée) | `api/src/modules/famille/parcours.mjs` | ({ parent, moi, foyer, alertes, maTache }) — Les tâches et les enveloppes des projets suivent-elles ? |
| `PF-J1A-1452` | `avecCouleur` | Fonction interne | Spécifique Jambe 1 (Démo · Gelée) | `api/src/modules/famille/droits.mjs` | (membres) — La couleur de chacun : celle qu'il a choisie, sinon la première que personne n'a prise. |
| `PF-J1A-1453` | `comparerValeursPhoto` | Fonction interne | Spécifique Jambe 1 (Démo · Gelée) | `api/src/modules/famille/vues-cycles.mjs` | (avant, apres) — Écart pur entre deux lignes de photos déjà extraites (formule administrée 'famille.ecart'). |
| `PF-J1A-1454` | `conclure` | Fonction interne | Spécifique Jambe 1 (Démo · Gelée) | `api/src/modules/famille/parcours.mjs` | ({ cycle, alertes, conseil }) — Le mois se termine : on se réunit, puis on clôt. |
| `PF-J1A-1455` | `decider` | Fonction interne | Spécifique Jambe 1 (Démo · Gelée) | `api/src/modules/famille/parcours.mjs` | ({ parent, moi, foyer, attentes }) — Une question attend-elle ma voix, ou celle de quelqu'un d'autre ? |
| `PF-J1A-1456` | `enCsv` | Fonction interne | Spécifique Jambe 1 (Démo · Gelée) | `api/src/modules/famille/exports.mjs` | (r) |
| `PF-J1A-1457` | `enHtml` | Fonction interne | Spécifique Jambe 1 (Démo · Gelée) | `api/src/modules/famille/exports.mjs` | (titre, r) |
| `PF-J1A-1458` | `preparer` | Fonction interne | Spécifique Jambe 1 (Démo · Gelée) | `api/src/modules/famille/parcours.mjs` | ({ cycle, plafonds }) — Les revenus, les charges et les plafonds du mois sont-ils en place ? |
| `PF-J1A-1459` | `sections` | Fonction interne | Spécifique Jambe 1 (Démo · Gelée) | `api/src/modules/famille/exports.mjs` | (r) — Le récapitulatif en sections de tableaux, communes à la page HTML et au texte Markdown. |
| `PF-J1A-1460` | `simulerObjectif` | Fonction interne | Spécifique Jambe 1 (Démo · Gelée) | `api/src/modules/famille/vues-epargne.mjs` | ({ cibleCents, placeCents, echeance, jour, effortPresentCents, effortExistantCents, habitudeCents }) — Simulation pure d'un objectif d'épar… |
| `PF-J1A-1461` | `vivre` | Fonction interne | Spécifique Jambe 1 (Démo · Gelée) | `api/src/modules/famille/parcours.mjs` | ({ cycle, plafonds, alertes, prochaine }) — Ce qui devait être payé l'est-il, et tient-on dans le budget ? |
| `PF-J1A-1462` | `module:famille` | Module Forecast | Spécifique Jambe 1 (Démo · Gelée) | `api/src/modules/famille/index.mjs` | N3 · Budget Famille |
| `PF-J1A-1463` | `GET /api/famille` | Route HTTP | Spécifique Jambe 1 (Démo · Gelée) | `api/src/modules/famille/routes.mjs` | Exposée par le module / serveur |
| `PF-J1A-1464` | `GET /api/famille/bilans` | Route HTTP | Spécifique Jambe 1 (Démo · Gelée) | `api/src/modules/famille/routes.mjs` | Exposée par le module / serveur |
| `PF-J1A-1465` | `GET /api/famille/budget` | Route HTTP | Spécifique Jambe 1 (Démo · Gelée) | `api/src/modules/famille/routes.mjs` | Exposée par le module / serveur |
| `PF-J1A-1466` | `GET /api/famille/calendrier` | Route HTTP | Spécifique Jambe 1 (Démo · Gelée) | `api/src/modules/famille/routes.mjs` | Exposée par le module / serveur |
| `PF-J1A-1467` | `GET /api/famille/cloture` | Route HTTP | Spécifique Jambe 1 (Démo · Gelée) | `api/src/modules/famille/routes.mjs` | Exposée par le module / serveur |
| `PF-J1A-1468` | `GET /api/famille/cockpit` | Route HTTP | Spécifique Jambe 1 (Démo · Gelée) | `api/src/modules/famille/routes.mjs` | Exposée par le module / serveur |
| `PF-J1A-1469` | `GET /api/famille/jalons` | Route HTTP | Spécifique Jambe 1 (Démo · Gelée) | `api/src/modules/famille/routes.mjs` | Exposée par le module / serveur |
| `PF-J1A-1470` | `GET /api/famille/membres` | Route HTTP | Spécifique Jambe 1 (Démo · Gelée) | `api/src/modules/famille/routes.mjs` | Exposée par le module / serveur |
| `PF-J1A-1471` | `GET /api/famille/mouvements` | Route HTTP | Spécifique Jambe 1 (Démo · Gelée) | `api/src/modules/famille/routes.mjs` | Exposée par le module / serveur |
| `PF-J1A-1472` | `GET /api/famille/mouvements/:id` | Route HTTP | Spécifique Jambe 1 (Démo · Gelée) | `api/src/modules/famille/routes.mjs` | Exposée par le module / serveur |
| `PF-J1A-1473` | `GET /api/famille/patrimoine` | Route HTTP | Spécifique Jambe 1 (Démo · Gelée) | `api/src/modules/famille/routes.mjs` | Exposée par le module / serveur |
| `PF-J1A-1474` | `GET /api/famille/photos` | Route HTTP | Spécifique Jambe 1 (Démo · Gelée) | `api/src/modules/famille/routes.mjs` | Exposée par le module / serveur |
| `PF-J1A-1475` | `GET /api/famille/photos/comparaison` | Route HTTP | Spécifique Jambe 1 (Démo · Gelée) | `api/src/modules/famille/routes.mjs` | Exposée par le module / serveur |
| `PF-J1A-1476` | `GET /api/famille/postes/:id/explication` | Route HTTP | Spécifique Jambe 1 (Démo · Gelée) | `api/src/modules/famille/routes.mjs` | Exposée par le module / serveur |
| `PF-J1A-1477` | `GET /api/famille/projets` | Route HTTP | Spécifique Jambe 1 (Démo · Gelée) | `api/src/modules/famille/routes.mjs` | Exposée par le module / serveur |
| `PF-J1A-1478` | `GET /api/famille/projets/:id` | Route HTTP | Spécifique Jambe 1 (Démo · Gelée) | `api/src/modules/famille/routes.mjs` | Exposée par le module / serveur |
| `PF-J1A-1479` | `GET /api/famille/projets/:id/export.md` | Route HTTP | Spécifique Jambe 1 (Démo · Gelée) | `api/src/modules/famille/routes.mjs` | Exposée par le module / serveur |
| `PF-J1A-1480` | `GET /api/famille/recapitulatif` | Route HTTP | Spécifique Jambe 1 (Démo · Gelée) | `api/src/modules/famille/routes.mjs` | Exposée par le module / serveur |
| `PF-J1A-1481` | `GET /api/famille/recapitulatif/export.csv` | Route HTTP | Spécifique Jambe 1 (Démo · Gelée) | `api/src/modules/famille/routes.mjs` | Exposée par le module / serveur |
| `PF-J1A-1482` | `GET /api/famille/recapitulatif/export.html` | Route HTTP | Spécifique Jambe 1 (Démo · Gelée) | `api/src/modules/famille/routes.mjs` | Exposée par le module / serveur |
| `PF-J1A-1483` | `GET /api/famille/recapitulatif/export.md` | Route HTTP | Spécifique Jambe 1 (Démo · Gelée) | `api/src/modules/famille/routes.mjs` | Exposée par le module / serveur |
| `PF-J1A-1484` | `GET /api/famille/sujets` | Route HTTP | Spécifique Jambe 1 (Démo · Gelée) | `api/src/modules/famille/routes.mjs` | Exposée par le module / serveur |
| `PF-J1A-1485` | `POST /api/famille/cloture` | Route HTTP | Spécifique Jambe 1 (Démo · Gelée) | `api/src/modules/famille/routes.mjs` | Exposée par le module / serveur |
| `PF-J1A-1486` | `POST /api/famille/depassements/:id/decision` | Route HTTP | Spécifique Jambe 1 (Démo · Gelée) | `api/src/modules/famille/routes.mjs` | Exposée par le module / serveur |
| `PF-J1A-1487` | `POST /api/famille/foyer` | Route HTTP | Spécifique Jambe 1 (Démo · Gelée) | `api/src/modules/famille/routes.mjs` | Exposée par le module / serveur |
| `PF-J1A-1488` | `POST /api/famille/membres` | Route HTTP | Spécifique Jambe 1 (Démo · Gelée) | `api/src/modules/famille/routes.mjs` | Exposée par le module / serveur |
| `PF-J1A-1489` | `POST /api/famille/membres/rejoindre` | Route HTTP | Spécifique Jambe 1 (Démo · Gelée) | `api/src/modules/famille/routes.mjs` | Exposée par le module / serveur |
| `PF-J1A-1490` | `POST /api/famille/mouvements` | Route HTTP | Spécifique Jambe 1 (Démo · Gelée) | `api/src/modules/famille/routes.mjs` | Exposée par le module / serveur |
| `PF-J1A-1491` | `POST /api/famille/mouvements/:id/annulation-reglement` | Route HTTP | Spécifique Jambe 1 (Démo · Gelée) | `api/src/modules/famille/routes.mjs` | Exposée par le module / serveur |
| `PF-J1A-1492` | `POST /api/famille/mouvements/:id/ecart` | Route HTTP | Spécifique Jambe 1 (Démo · Gelée) | `api/src/modules/famille/routes.mjs` | Exposée par le module / serveur |
| `PF-J1A-1493` | `POST /api/famille/mouvements/:id/pieces` | Route HTTP | Spécifique Jambe 1 (Démo · Gelée) | `api/src/modules/famille/routes.mjs` | Exposée par le module / serveur |
| `PF-J1A-1494` | `POST /api/famille/mouvements/:id/reglement` | Route HTTP | Spécifique Jambe 1 (Démo · Gelée) | `api/src/modules/famille/routes.mjs` | Exposée par le module / serveur |
| `PF-J1A-1495` | `POST /api/famille/mouvements/:id/retablissement` | Route HTTP | Spécifique Jambe 1 (Démo · Gelée) | `api/src/modules/famille/routes.mjs` | Exposée par le module / serveur |
| `PF-J1A-1496` | `POST /api/famille/mouvements/apercu` | Route HTTP | Spécifique Jambe 1 (Démo · Gelée) | `api/src/modules/famille/routes.mjs` | Exposée par le module / serveur |
| `PF-J1A-1497` | `POST /api/famille/objectifs` | Route HTTP | Spécifique Jambe 1 (Démo · Gelée) | `api/src/modules/famille/routes.mjs` | Exposée par le module / serveur |
| `PF-J1A-1498` | `POST /api/famille/objectifs/apercu` | Route HTTP | Spécifique Jambe 1 (Démo · Gelée) | `api/src/modules/famille/routes.mjs` | Exposée par le module / serveur |
| `PF-J1A-1499` | `POST /api/famille/options/:id/avis` | Route HTTP | Spécifique Jambe 1 (Démo · Gelée) | `api/src/modules/famille/routes.mjs` | Exposée par le module / serveur |
| `PF-J1A-1500` | `POST /api/famille/patrimoine/actifs` | Route HTTP | Spécifique Jambe 1 (Démo · Gelée) | `api/src/modules/famille/routes.mjs` | Exposée par le module / serveur |
| `PF-J1A-1501` | `POST /api/famille/patrimoine/actifs/:id/cession` | Route HTTP | Spécifique Jambe 1 (Démo · Gelée) | `api/src/modules/famille/routes.mjs` | Exposée par le module / serveur |
| `PF-J1A-1502` | `POST /api/famille/patrimoine/actifs/:id/reevaluation` | Route HTTP | Spécifique Jambe 1 (Démo · Gelée) | `api/src/modules/famille/routes.mjs` | Exposée par le module / serveur |
| `PF-J1A-1503` | `POST /api/famille/patrimoine/apercu` | Route HTTP | Spécifique Jambe 1 (Démo · Gelée) | `api/src/modules/famille/routes.mjs` | Exposée par le module / serveur |
| `PF-J1A-1504` | `POST /api/famille/patrimoine/mouvements` | Route HTTP | Spécifique Jambe 1 (Démo · Gelée) | `api/src/modules/famille/routes.mjs` | Exposée par le module / serveur |
| `PF-J1A-1505` | `POST /api/famille/patrimoine/simulation` | Route HTTP | Spécifique Jambe 1 (Démo · Gelée) | `api/src/modules/famille/routes.mjs` | Exposée par le module / serveur |
| `PF-J1A-1506` | `POST /api/famille/photos` | Route HTTP | Spécifique Jambe 1 (Démo · Gelée) | `api/src/modules/famille/routes.mjs` | Exposée par le module / serveur |
| `PF-J1A-1507` | `POST /api/famille/photos/apercu` | Route HTTP | Spécifique Jambe 1 (Démo · Gelée) | `api/src/modules/famille/routes.mjs` | Exposée par le module / serveur |
| `PF-J1A-1508` | `POST /api/famille/postes` | Route HTTP | Spécifique Jambe 1 (Démo · Gelée) | `api/src/modules/famille/routes.mjs` | Exposée par le module / serveur |
| `PF-J1A-1509` | `POST /api/famille/projets` | Route HTTP | Spécifique Jambe 1 (Démo · Gelée) | `api/src/modules/famille/routes.mjs` | Exposée par le module / serveur |
| `PF-J1A-1510` | `POST /api/famille/projets/:id/depassements` | Route HTTP | Spécifique Jambe 1 (Démo · Gelée) | `api/src/modules/famille/routes.mjs` | Exposée par le module / serveur |
| `PF-J1A-1511` | `POST /api/famille/projets/:id/jalons` | Route HTTP | Spécifique Jambe 1 (Démo · Gelée) | `api/src/modules/famille/routes.mjs` | Exposée par le module / serveur |
| `PF-J1A-1512` | `POST /api/famille/projets/:id/lots` | Route HTTP | Spécifique Jambe 1 (Démo · Gelée) | `api/src/modules/famille/routes.mjs` | Exposée par le module / serveur |
| `PF-J1A-1513` | `POST /api/famille/projets/:id/statut` | Route HTTP | Spécifique Jambe 1 (Démo · Gelée) | `api/src/modules/famille/routes.mjs` | Exposée par le module / serveur |
| `PF-J1A-1514` | `POST /api/famille/projets/:id/sujets` | Route HTTP | Spécifique Jambe 1 (Démo · Gelée) | `api/src/modules/famille/routes.mjs` | Exposée par le module / serveur |
| `PF-J1A-1515` | `POST /api/famille/series` | Route HTTP | Spécifique Jambe 1 (Démo · Gelée) | `api/src/modules/famille/routes.mjs` | Exposée par le module / serveur |
| `PF-J1A-1516` | `POST /api/famille/series/:id/arret` | Route HTTP | Spécifique Jambe 1 (Démo · Gelée) | `api/src/modules/famille/routes.mjs` | Exposée par le module / serveur |
| `PF-J1A-1517` | `POST /api/famille/sujets/:id/apercu` | Route HTTP | Spécifique Jambe 1 (Démo · Gelée) | `api/src/modules/famille/routes.mjs` | Exposée par le module / serveur |
| `PF-J1A-1518` | `POST /api/famille/sujets/:id/cloture` | Route HTTP | Spécifique Jambe 1 (Démo · Gelée) | `api/src/modules/famille/routes.mjs` | Exposée par le module / serveur |
| `PF-J1A-1519` | `POST /api/famille/sujets/:id/options` | Route HTTP | Spécifique Jambe 1 (Démo · Gelée) | `api/src/modules/famille/routes.mjs` | Exposée par le module / serveur |
| `PF-J1A-1520` | `POST /api/famille/sujets/:id/relance` | Route HTTP | Spécifique Jambe 1 (Démo · Gelée) | `api/src/modules/famille/routes.mjs` | Exposée par le module / serveur |
| `PF-J1A-1521` | `POST /api/famille/sujets/:id/votes` | Route HTTP | Spécifique Jambe 1 (Démo · Gelée) | `api/src/modules/famille/routes.mjs` | Exposée par le module / serveur |
| `PF-J1A-1522` | `PUT /api/famille/cles` | Route HTTP | Spécifique Jambe 1 (Démo · Gelée) | `api/src/modules/famille/routes.mjs` | Exposée par le module / serveur |
| `PF-J1A-1523` | `PUT /api/famille/foyer` | Route HTTP | Spécifique Jambe 1 (Démo · Gelée) | `api/src/modules/famille/routes.mjs` | Exposée par le module / serveur |
| `PF-J1A-1524` | `PUT /api/famille/jalons/:id` | Route HTTP | Spécifique Jambe 1 (Démo · Gelée) | `api/src/modules/famille/routes.mjs` | Exposée par le module / serveur |
| `PF-J1A-1525` | `PUT /api/famille/lots/:id` | Route HTTP | Spécifique Jambe 1 (Démo · Gelée) | `api/src/modules/famille/routes.mjs` | Exposée par le module / serveur |
| `PF-J1A-1526` | `PUT /api/famille/membres/:id` | Route HTTP | Spécifique Jambe 1 (Démo · Gelée) | `api/src/modules/famille/routes.mjs` | Exposée par le module / serveur |
| `PF-J1A-1527` | `PUT /api/famille/mouvements/:id` | Route HTTP | Spécifique Jambe 1 (Démo · Gelée) | `api/src/modules/famille/routes.mjs` | Exposée par le module / serveur |
| `PF-J1A-1528` | `PUT /api/famille/objectifs/:id` | Route HTTP | Spécifique Jambe 1 (Démo · Gelée) | `api/src/modules/famille/routes.mjs` | Exposée par le module / serveur |
| `PF-J1A-1529` | `PUT /api/famille/options/:id` | Route HTTP | Spécifique Jambe 1 (Démo · Gelée) | `api/src/modules/famille/routes.mjs` | Exposée par le module / serveur |
| `PF-J1A-1530` | `PUT /api/famille/patrimoine/actifs/:id` | Route HTTP | Spécifique Jambe 1 (Démo · Gelée) | `api/src/modules/famille/routes.mjs` | Exposée par le module / serveur |
| `PF-J1A-1531` | `PUT /api/famille/postes/:id` | Route HTTP | Spécifique Jambe 1 (Démo · Gelée) | `api/src/modules/famille/routes.mjs` | Exposée par le module / serveur |
| `PF-J1A-1532` | `PUT /api/famille/projets/:id` | Route HTTP | Spécifique Jambe 1 (Démo · Gelée) | `api/src/modules/famille/routes.mjs` | Exposée par le module / serveur |
| `PF-J1A-1533` | `PUT /api/famille/series/:id` | Route HTTP | Spécifique Jambe 1 (Démo · Gelée) | `api/src/modules/famille/routes.mjs` | Exposée par le module / serveur |
| `PF-J1A-1534` | `PUT /api/famille/sujets/:id` | Route HTTP | Spécifique Jambe 1 (Démo · Gelée) | `api/src/modules/famille/routes.mjs` | Exposée par le module / serveur |
| `PF-J1A-1535` | `demandes.mjs` | Script / Enregistrement autonome | Spécifique Jambe 1 (Démo · Gelée) | `api/src/modules/famille/demandes.mjs` | Ce que le site peut demander à Budget Famille : '[code, méthode, route, options]'. Le catalogue CHUB en fait 'CHUB.FAMILLE.<code>' sur '/ap… |

### 3.5 App N3 `famille` — Front-Office Angular (Cadre, Tampon, Parcours, Pages) (643)

| Clé Pivot | Nom de l’objet / fonction | Nature | Portée & Réutilisation | Fichier code / SQL | Signature / Rôle |
| :--- | :--- | :--- | :--- | :--- | :--- |
| `PF-J1A-1536` | `Replis` | Classe TypeScript | Spécifique Jambe 1 (Démo · Gelée) | `web/src/app/famille/composants/famille-replis.ts` | Les blocs repliables d'une page : chacun s'ouvre seul, ou tous ensemble. 'replis = new Replis(true)' : ouverts au départ. |
| `PF-J1A-1537` | `FamilleAide` | Composant Angular | Spécifique Jambe 1 (Démo · Gelée) | `web/src/app/famille/composants/famille-vide.ts` | selector="famille-aide" — — |
| `PF-J1A-1538` | `FamilleAlertes` | Composant Angular | Spécifique Jambe 1 (Démo · Gelée) | `web/src/app/famille/composants/famille-listes.ts` | selector="famille-alertes" — — |
| `PF-J1A-1539` | `FamilleAnnee` | Composant Angular | Spécifique Jambe 1 (Démo · Gelée) | `web/src/app/famille/composants/famille-annee.ts` | selector="famille-annee" — — |
| `PF-J1A-1540` | `FamilleAnnonce` | Composant Angular | Spécifique Jambe 1 (Démo · Gelée) | `web/src/app/famille/composants/famille-annonce.ts` | selector="famille-annonce" — — |
| `PF-J1A-1541` | `FamilleApports` | Composant Angular | Spécifique Jambe 1 (Démo · Gelée) | `web/src/app/famille/composants/famille-apports.ts` | selector="famille-apports" — — |
| `PF-J1A-1542` | `FamilleBienvenue` | Composant Angular | Spécifique Jambe 1 (Démo · Gelée) | `web/src/app/famille/composants/famille-bienvenue.ts` | selector="famille-bienvenue" — — |
| `PF-J1A-1543` | `FamilleBilanAnnee` | Composant Angular | Spécifique Jambe 1 (Démo · Gelée) | `web/src/app/famille/composants/famille-bilan-annee.ts` | selector="famille-bilan-annee" — — |
| `PF-J1A-1544` | `FamilleBilanCycle` | Composant Angular | Spécifique Jambe 1 (Démo · Gelée) | `web/src/app/famille/composants/famille-bilan-cycle.ts` | selector="famille-bilan-cycle" — — |
| `PF-J1A-1545` | `FamilleBilanListe` | Composant Angular | Spécifique Jambe 1 (Démo · Gelée) | `web/src/app/famille/composants/famille-bilan-liste.ts` | selector="famille-bilan-liste" — — |
| `PF-J1A-1546` | `FamilleBilansPage` | Composant Angular | Spécifique Jambe 1 (Démo · Gelée) | `web/src/app/famille/pages/famille-bilans.page.ts` | selector="famille-bilans-page" — — |
| `PF-J1A-1547` | `FamilleBudgetPage` | Composant Angular | Spécifique Jambe 1 (Démo · Gelée) | `web/src/app/famille/pages/famille-budget.page.ts` | selector="famille-budget-page" — — |
| `PF-J1A-1548` | `FamilleCadre` | Composant Angular | Spécifique Jambe 1 (Démo · Gelée) | `web/src/app/famille/cadre/famille-cadre.ts` | selector="famille-cadre" — — |
| `PF-J1A-1549` | `FamilleCalendrierPage` | Composant Angular | Spécifique Jambe 1 (Démo · Gelée) | `web/src/app/famille/pages/famille-calendrier.page.ts` | selector="famille-calendrier-page" — — |
| `PF-J1A-1550` | `FamilleClotureEpargne` | Composant Angular | Spécifique Jambe 1 (Démo · Gelée) | `web/src/app/famille/composants/famille-cloture-epargne.ts` | selector="famille-cloture-epargne" — — |
| `PF-J1A-1551` | `FamilleClotureEtape` | Composant Angular | Spécifique Jambe 1 (Démo · Gelée) | `web/src/app/famille/composants/famille-cloture-etape.ts` | selector="famille-cloture-etape" — — |
| `PF-J1A-1552` | `FamilleCloturePage` | Composant Angular | Spécifique Jambe 1 (Démo · Gelée) | `web/src/app/famille/pages/famille-cloture.page.ts` | selector="famille-cloture-page" — — |
| `PF-J1A-1553` | `FamilleCloturePartage` | Composant Angular | Spécifique Jambe 1 (Démo · Gelée) | `web/src/app/famille/composants/famille-cloture-partage.ts` | selector="famille-cloture-partage" — — |
| `PF-J1A-1554` | `FamilleClotureResultat` | Composant Angular | Spécifique Jambe 1 (Démo · Gelée) | `web/src/app/famille/composants/famille-cloture-resultat.ts` | selector="famille-cloture-resultat" — — |
| `PF-J1A-1555` | `FamilleClotureTete` | Composant Angular | Spécifique Jambe 1 (Démo · Gelée) | `web/src/app/famille/composants/famille-cloture-tete.ts` | selector="famille-cloture-tete" — — |
| `PF-J1A-1556` | `FamilleClotureVerifier` | Composant Angular | Spécifique Jambe 1 (Démo · Gelée) | `web/src/app/famille/composants/famille-cloture-verifier.ts` | selector="famille-cloture-verifier" — — |
| `PF-J1A-1557` | `FamilleCoche` | Composant Angular | Spécifique Jambe 1 (Démo · Gelée) | `web/src/app/famille/composants/famille-coche.ts` | selector="famille-coche" — — |
| `PF-J1A-1558` | `FamilleCockpitPage` | Composant Angular | Spécifique Jambe 1 (Démo · Gelée) | `web/src/app/famille/pages/famille-cockpit.page.ts` | selector="famille-cockpit-page" — — |
| `PF-J1A-1559` | `FamilleComparaison` | Composant Angular | Spécifique Jambe 1 (Démo · Gelée) | `web/src/app/famille/composants/famille-comparaison.ts` | selector="famille-comparaison" — — |
| `PF-J1A-1560` | `FamilleComptes` | Composant Angular | Spécifique Jambe 1 (Démo · Gelée) | `web/src/app/famille/composants/famille-listes.ts` | selector="famille-comptes" — — |
| `PF-J1A-1561` | `FamilleCompteurs` | Composant Angular | Spécifique Jambe 1 (Démo · Gelée) | `web/src/app/famille/composants/famille-compteurs.ts` | selector="famille-compteurs" — — |
| `PF-J1A-1562` | `FamilleConseilCarte` | Composant Angular | Spécifique Jambe 1 (Démo · Gelée) | `web/src/app/famille/composants/famille-conseil-carte.ts` | selector="famille-conseil-carte" — — |
| `PF-J1A-1563` | `FamilleConseilComptes` | Composant Angular | Spécifique Jambe 1 (Démo · Gelée) | `web/src/app/famille/composants/famille-conseil-comptes.ts` | selector="famille-conseil-comptes" — — |
| `PF-J1A-1564` | `FamilleConseilDecisions` | Composant Angular | Spécifique Jambe 1 (Démo · Gelée) | `web/src/app/famille/composants/famille-conseil-decisions.ts` | selector="famille-conseil-decisions" — — |
| `PF-J1A-1565` | `FamilleConseilDepart` | Composant Angular | Spécifique Jambe 1 (Démo · Gelée) | `web/src/app/famille/composants/famille-conseil-depart.ts` | selector="famille-conseil-depart" — — |
| `PF-J1A-1566` | `FamilleConseilFin` | Composant Angular | Spécifique Jambe 1 (Démo · Gelée) | `web/src/app/famille/composants/famille-conseil-fin.ts` | selector="famille-conseil-fin" — — |
| `PF-J1A-1567` | `FamilleConseilMois` | Composant Angular | Spécifique Jambe 1 (Démo · Gelée) | `web/src/app/famille/composants/famille-conseil-mois.ts` | selector="famille-conseil-mois" — — |
| `PF-J1A-1568` | `FamilleConseilPage` | Composant Angular | Spécifique Jambe 1 (Démo · Gelée) | `web/src/app/famille/pages/famille-conseil.page.ts` | selector="famille-conseil-page" — — |
| `PF-J1A-1569` | `FamilleConseilRien` | Composant Angular | Spécifique Jambe 1 (Démo · Gelée) | `web/src/app/famille/composants/famille-conseil-rien.ts` | selector="famille-conseil-rien" — — |
| `PF-J1A-1570` | `FamilleConseilSeance` | Composant Angular | Spécifique Jambe 1 (Démo · Gelée) | `web/src/app/famille/composants/famille-conseil-seance.ts` | selector="famille-conseil-seance" — — |
| `PF-J1A-1571` | `FamilleConseilTrace` | Composant Angular | Spécifique Jambe 1 (Démo · Gelée) | `web/src/app/famille/composants/famille-conseil-trace.ts` | selector="famille-conseil-trace" — — |
| `PF-J1A-1572` | `FamilleConseilVote` | Composant Angular | Spécifique Jambe 1 (Démo · Gelée) | `web/src/app/famille/composants/famille-conseil-vote.ts` | selector="famille-conseil-vote" — — |
| `PF-J1A-1573` | `FamilleCycles` | Composant Angular | Spécifique Jambe 1 (Démo · Gelée) | `web/src/app/famille/composants/famille-cycles.ts` | selector="famille-cycles" — — |
| `PF-J1A-1574` | `FamilleDecision` | Composant Angular | Spécifique Jambe 1 (Démo · Gelée) | `web/src/app/famille/composants/famille-decision.ts` | selector="famille-decision" — — |
| `PF-J1A-1575` | `FamilleDelai` | Composant Angular | Spécifique Jambe 1 (Démo · Gelée) | `web/src/app/famille/composants/famille-delai.ts` | selector="famille-delai" — — |
| `PF-J1A-1576` | `FamilleDepensePart` | Composant Angular | Spécifique Jambe 1 (Démo · Gelée) | `web/src/app/famille/composants/famille-depense-part.ts` | selector="famille-depense-part" — — |
| `PF-J1A-1577` | `FamilleDepenses` | Composant Angular | Spécifique Jambe 1 (Démo · Gelée) | `web/src/app/famille/composants/famille-depenses.ts` | selector="famille-depenses" — — |
| `PF-J1A-1578` | `FamilleDialogue` | Composant Angular | Spécifique Jambe 1 (Démo · Gelée) | `web/src/app/famille/composants/famille-dialogue.ts` | selector="famille-dialogue" — — |
| `PF-J1A-1579` | `FamilleDodos` | Composant Angular | Spécifique Jambe 1 (Démo · Gelée) | `web/src/app/famille/composants/famille-dodos.ts` | selector="famille-dodos" — — |
| `PF-J1A-1580` | `FamilleEcart` | Composant Angular | Spécifique Jambe 1 (Démo · Gelée) | `web/src/app/famille/composants/famille-ecart.ts` | selector="famille-ecart" — — |
| `PF-J1A-1581` | `FamilleEgalite` | Composant Angular | Spécifique Jambe 1 (Démo · Gelée) | `web/src/app/famille/composants/famille-egalite.ts` | selector="famille-egalite" — — |
| `PF-J1A-1582` | `FamilleEmbleme` | Composant Angular | Spécifique Jambe 1 (Démo · Gelée) | `web/src/app/famille/composants/famille-visage.ts` | selector="famille-embleme" — — |
| `PF-J1A-1583` | `FamilleEpargneActifs` | Composant Angular | Spécifique Jambe 1 (Démo · Gelée) | `web/src/app/famille/composants/famille-epargne-actifs.ts` | selector="famille-epargne-actifs" — — |
| `PF-J1A-1584` | `FamilleEpargneChiffres` | Composant Angular | Spécifique Jambe 1 (Démo · Gelée) | `web/src/app/famille/composants/famille-epargne-chiffres.ts` | selector="famille-epargne-chiffres" — — |
| `PF-J1A-1585` | `FamilleEpargneEvolution` | Composant Angular | Spécifique Jambe 1 (Démo · Gelée) | `web/src/app/famille/composants/famille-epargne-evolution.ts` | selector="famille-epargne-evolution" — — |
| `PF-J1A-1586` | `FamilleEpargneMouvements` | Composant Angular | Spécifique Jambe 1 (Démo · Gelée) | `web/src/app/famille/composants/famille-epargne-mouvements.ts` | selector="famille-epargne-mouvements" — — |
| `PF-J1A-1587` | `FamilleEpargneProchain` | Composant Angular | Spécifique Jambe 1 (Démo · Gelée) | `web/src/app/famille/composants/famille-epargne-prochain.ts` | selector="famille-epargne-prochain" — — |
| `PF-J1A-1588` | `FamilleEpargneReperes` | Composant Angular | Spécifique Jambe 1 (Démo · Gelée) | `web/src/app/famille/composants/famille-epargne-reperes.ts` | selector="famille-epargne-reperes" — — |
| `PF-J1A-1589` | `FamilleEpargneUsages` | Composant Angular | Spécifique Jambe 1 (Démo · Gelée) | `web/src/app/famille/composants/famille-epargne-usages.ts` | selector="famille-epargne-usages" — — |
| `PF-J1A-1590` | `FamilleEquilibre` | Composant Angular | Spécifique Jambe 1 (Démo · Gelée) | `web/src/app/famille/composants/famille-listes.ts` | selector="famille-equilibre" — — |
| `PF-J1A-1591` | `FamilleEquipe` | Composant Angular | Spécifique Jambe 1 (Démo · Gelée) | `web/src/app/famille/composants/famille-equipe.ts` | selector="famille-equipe" — — |
| `PF-J1A-1592` | `FamilleEtapes` | Composant Angular | Spécifique Jambe 1 (Démo · Gelée) | `web/src/app/famille/composants/famille-etapes.ts` | selector="famille-etapes" — — |
| `PF-J1A-1593` | `FamilleExplication` | Composant Angular | Spécifique Jambe 1 (Démo · Gelée) | `web/src/app/famille/composants/famille-explication.ts` | selector="famille-explication" — — |
| `PF-J1A-1594` | `FamilleFiche` | Composant Angular | Spécifique Jambe 1 (Démo · Gelée) | `web/src/app/famille/composants/famille-fiche.ts` | selector="famille-fiche" — — |
| `PF-J1A-1595` | `FamilleGrille` | Composant Angular | Spécifique Jambe 1 (Démo · Gelée) | `web/src/app/famille/composants/famille-grille.ts` | selector="famille-grille" — — |
| `PF-J1A-1596` | `FamilleImagePoste` | Composant Angular | Spécifique Jambe 1 (Démo · Gelée) | `web/src/app/famille/composants/famille-image-poste.ts` | selector="famille-image-poste" — — |
| `PF-J1A-1597` | `FamilleJauge` | Composant Angular | Spécifique Jambe 1 (Démo · Gelée) | `web/src/app/famille/composants/famille-jauge.ts` | selector="famille-jauge" — — |
| `PF-J1A-1598` | `FamilleJour` | Composant Angular | Spécifique Jambe 1 (Démo · Gelée) | `web/src/app/famille/composants/famille-jour.ts` | selector="famille-jour" — — |
| `PF-J1A-1599` | `FamilleLecture` | Composant Angular | Spécifique Jambe 1 (Démo · Gelée) | `web/src/app/famille/composants/famille-lecture.ts` | selector="famille-lecture" — — |
| `PF-J1A-1600` | `FamilleLigne` | Composant Angular | Spécifique Jambe 1 (Démo · Gelée) | `web/src/app/famille/composants/famille-ligne.ts` | selector="famille-ligne" — — |
| `PF-J1A-1601` | `FamilleMembresPage` | Composant Angular | Spécifique Jambe 1 (Démo · Gelée) | `web/src/app/famille/pages/famille-membres.page.ts` | selector="famille-membres-page" — — |
| `PF-J1A-1602` | `FamilleMenu` | Composant Angular | Spécifique Jambe 1 (Démo · Gelée) | `web/src/app/famille/composants/famille-menu.ts` | selector="famille-menu" — — |
| `PF-J1A-1603` | `FamilleMouvements` | Composant Angular | Spécifique Jambe 1 (Démo · Gelée) | `web/src/app/famille/composants/famille-mouvements.ts` | selector="famille-mouvements" — — |
| `PF-J1A-1604` | `FamilleMouvementsPage` | Composant Angular | Spécifique Jambe 1 (Démo · Gelée) | `web/src/app/famille/pages/famille-mouvements.page.ts` | selector="famille-mouvements-page" — — |
| `PF-J1A-1605` | `FamilleObjectifCarte` | Composant Angular | Spécifique Jambe 1 (Démo · Gelée) | `web/src/app/famille/composants/famille-objectif-carte.ts` | selector="famille-objectif-carte" — — |
| `PF-J1A-1606` | `FamilleObjectifEssais` | Composant Angular | Spécifique Jambe 1 (Démo · Gelée) | `web/src/app/famille/composants/famille-objectif-essais.ts` | selector="famille-objectif-essais" — — |
| `PF-J1A-1607` | `FamilleObjectifsChiffres` | Composant Angular | Spécifique Jambe 1 (Démo · Gelée) | `web/src/app/famille/composants/famille-objectifs-chiffres.ts` | selector="famille-objectifs-chiffres" — — |
| `PF-J1A-1608` | `FamilleObjectifsFrise` | Composant Angular | Spécifique Jambe 1 (Démo · Gelée) | `web/src/app/famille/composants/famille-objectifs-frise.ts` | selector="famille-objectifs-frise" — — |
| `PF-J1A-1609` | `FamilleObjectifsPage` | Composant Angular | Spécifique Jambe 1 (Démo · Gelée) | `web/src/app/famille/pages/famille-objectifs.page.ts` | selector="famille-objectifs-page" — — |
| `PF-J1A-1610` | `FamilleObjectifsReussites` | Composant Angular | Spécifique Jambe 1 (Démo · Gelée) | `web/src/app/famille/composants/famille-objectifs-reussites.ts` | selector="famille-objectifs-reussites" — — |
| `PF-J1A-1611` | `FamillePatrimoinePage` | Composant Angular | Spécifique Jambe 1 (Démo · Gelée) | `web/src/app/famille/pages/famille-patrimoine.page.ts` | selector="famille-patrimoine-page" — — |
| `PF-J1A-1612` | `FamillePersonne` | Composant Angular | Spécifique Jambe 1 (Démo · Gelée) | `web/src/app/famille/composants/famille-personne.ts` | selector="famille-personne" — — |
| `PF-J1A-1613` | `FamillePlafond` | Composant Angular | Spécifique Jambe 1 (Démo · Gelée) | `web/src/app/famille/composants/famille-plafond.ts` | selector="famille-plafond" — — |
| `PF-J1A-1614` | `FamillePlafondsPage` | Composant Angular | Spécifique Jambe 1 (Démo · Gelée) | `web/src/app/famille/pages/famille-plafonds.page.ts` | selector="famille-plafonds-page" — — |
| `PF-J1A-1615` | `FamillePosteCarte` | Composant Angular | Spécifique Jambe 1 (Démo · Gelée) | `web/src/app/famille/composants/famille-poste-carte.ts` | selector="famille-poste-carte" — — |
| `PF-J1A-1616` | `FamillePremiersPas` | Composant Angular | Spécifique Jambe 1 (Démo · Gelée) | `web/src/app/famille/composants/famille-premiers-pas.ts` | selector="famille-premiers-pas" — — |
| `PF-J1A-1617` | `FamillePriorite` | Composant Angular | Spécifique Jambe 1 (Démo · Gelée) | `web/src/app/famille/composants/famille-priorite.ts` | selector="famille-priorite" — — |
| `PF-J1A-1618` | `FamilleProgres` | Composant Angular | Spécifique Jambe 1 (Démo · Gelée) | `web/src/app/famille/composants/famille-progres.ts` | selector="famille-progres" — — |
| `PF-J1A-1619` | `FamilleProjetAction` | Composant Angular | Spécifique Jambe 1 (Démo · Gelée) | `web/src/app/famille/composants/famille-projet-action.ts` | selector="famille-projet-action" — — |
| `PF-J1A-1620` | `FamilleProjetArgent` | Composant Angular | Spécifique Jambe 1 (Démo · Gelée) | `web/src/app/famille/composants/famille-projet-argent.ts` | selector="famille-projet-argent" — — |
| `PF-J1A-1621` | `FamilleProjetCarte` | Composant Angular | Spécifique Jambe 1 (Démo · Gelée) | `web/src/app/famille/composants/famille-projet-carte.ts` | selector="famille-projet-carte" — — |
| `PF-J1A-1622` | `FamilleProjetDepassements` | Composant Angular | Spécifique Jambe 1 (Démo · Gelée) | `web/src/app/famille/composants/famille-projet-depassements.ts` | selector="famille-projet-depassements" — — |
| `PF-J1A-1623` | `FamilleProjetEntete` | Composant Angular | Spécifique Jambe 1 (Démo · Gelée) | `web/src/app/famille/composants/famille-projet-entete.ts` | selector="famille-projet-entete" — — |
| `PF-J1A-1624` | `FamilleProjetEnveloppe` | Composant Angular | Spécifique Jambe 1 (Démo · Gelée) | `web/src/app/famille/composants/famille-projet-enveloppe.ts` | selector="famille-projet-enveloppe" — — |
| `PF-J1A-1625` | `FamilleProjetFinances` | Composant Angular | Spécifique Jambe 1 (Démo · Gelée) | `web/src/app/famille/composants/famille-projet-finances.ts` | selector="famille-projet-finances" — — |
| `PF-J1A-1626` | `FamilleProjetLots` | Composant Angular | Spécifique Jambe 1 (Démo · Gelée) | `web/src/app/famille/composants/famille-projet-lots.ts` | selector="famille-projet-lots" — — |
| `PF-J1A-1627` | `FamilleProjetMoment` | Composant Angular | Spécifique Jambe 1 (Démo · Gelée) | `web/src/app/famille/composants/famille-projet-moment.ts` | selector="famille-projet-moment" — — |
| `PF-J1A-1628` | `FamilleProjetPage` | Composant Angular | Spécifique Jambe 1 (Démo · Gelée) | `web/src/app/famille/pages/famille-projet.page.ts` | selector="famille-projet-page" — — |
| `PF-J1A-1629` | `FamilleProjetPriorites` | Composant Angular | Spécifique Jambe 1 (Démo · Gelée) | `web/src/app/famille/composants/famille-projet-priorites.ts` | selector="famille-projet-priorites" — — |
| `PF-J1A-1630` | `FamilleProjetProgramme` | Composant Angular | Spécifique Jambe 1 (Démo · Gelée) | `web/src/app/famille/composants/famille-projet-programme.ts` | selector="famille-projet-programme" — — |
| `PF-J1A-1631` | `FamilleProjetsPage` | Composant Angular | Spécifique Jambe 1 (Démo · Gelée) | `web/src/app/famille/pages/famille-projets.page.ts` | selector="famille-projets-page" — — |
| `PF-J1A-1632` | `FamilleProjetsResume` | Composant Angular | Spécifique Jambe 1 (Démo · Gelée) | `web/src/app/famille/composants/famille-projets-resume.ts` | selector="famille-projets-resume" — — |
| `PF-J1A-1633` | `FamilleProposition` | Composant Angular | Spécifique Jambe 1 (Démo · Gelée) | `web/src/app/famille/composants/famille-proposition.ts` | selector="famille-proposition" — — |
| `PF-J1A-1634` | `FamilleRecapitulatifPage` | Composant Angular | Spécifique Jambe 1 (Démo · Gelée) | `web/src/app/famille/pages/famille-recapitulatif.page.ts` | selector="famille-recapitulatif-page" — — |
| `PF-J1A-1635` | `FamilleRegistre` | Composant Angular | Spécifique Jambe 1 (Démo · Gelée) | `web/src/app/famille/composants/famille-registre.ts` | selector="famille-registre" — — |
| `PF-J1A-1636` | `FamilleReglagesPage` | Composant Angular | Spécifique Jambe 1 (Démo · Gelée) | `web/src/app/famille/pages/famille-reglages.page.ts` | selector="famille-reglages-page" — — |
| `PF-J1A-1637` | `FamilleReglements` | Composant Angular | Spécifique Jambe 1 (Démo · Gelée) | `web/src/app/famille/composants/famille-reglements.ts` | selector="famille-reglements" — — |
| `PF-J1A-1638` | `FamilleRegroupement` | Composant Angular | Spécifique Jambe 1 (Démo · Gelée) | `web/src/app/famille/composants/famille-regroupement.ts` | selector="famille-regroupement" — — |
| `PF-J1A-1639` | `FamilleRegulier` | Composant Angular | Spécifique Jambe 1 (Démo · Gelée) | `web/src/app/famille/composants/famille-regulier.ts` | selector="famille-regulier" — — |
| `PF-J1A-1640` | `FamilleRepartition` | Composant Angular | Spécifique Jambe 1 (Démo · Gelée) | `web/src/app/famille/composants/famille-repartition.ts` | selector="famille-repartition" — — |
| `PF-J1A-1641` | `FamilleReplis` | Composant Angular | Spécifique Jambe 1 (Démo · Gelée) | `web/src/app/famille/composants/famille-replis.ts` | selector="famille-replis" — — |
| `PF-J1A-1642` | `FamilleReserve` | Composant Angular | Spécifique Jambe 1 (Démo · Gelée) | `web/src/app/famille/composants/famille-reserve.ts` | selector="famille-reserve" — — |
| `PF-J1A-1643` | `FamilleSection` | Composant Angular | Spécifique Jambe 1 (Démo · Gelée) | `web/src/app/famille/composants/famille-section.ts` | selector="famille-section" — — |
| `PF-J1A-1644` | `FamilleStatuts` | Composant Angular | Spécifique Jambe 1 (Démo · Gelée) | `web/src/app/famille/composants/famille-statuts.ts` | selector="famille-statuts" — — |
| `PF-J1A-1645` | `FamilleSujet` | Composant Angular | Spécifique Jambe 1 (Démo · Gelée) | `web/src/app/famille/composants/famille-sujet.ts` | selector="famille-sujet" — — |
| `PF-J1A-1646` | `FamilleSujets` | Composant Angular | Spécifique Jambe 1 (Démo · Gelée) | `web/src/app/famille/composants/famille-sujets.ts` | selector="famille-sujets" — — |
| `PF-J1A-1647` | `FamilleTacheCarte` | Composant Angular | Spécifique Jambe 1 (Démo · Gelée) | `web/src/app/famille/composants/famille-tache-carte.ts` | selector="famille-tache-carte" — — |
| `PF-J1A-1648` | `FamilleTacheLigne` | Composant Angular | Spécifique Jambe 1 (Démo · Gelée) | `web/src/app/famille/composants/famille-tache-ligne.ts` | selector="famille-tache-ligne" — — |
| `PF-J1A-1649` | `FamilleTacheQuand` | Composant Angular | Spécifique Jambe 1 (Démo · Gelée) | `web/src/app/famille/composants/famille-tache-quand.ts` | selector="famille-tache-quand" — — |
| `PF-J1A-1650` | `FamilleTacheQui` | Composant Angular | Spécifique Jambe 1 (Démo · Gelée) | `web/src/app/famille/composants/famille-tache-qui.ts` | selector="famille-tache-qui" — — |
| `PF-J1A-1651` | `FamilleTacheRapide` | Composant Angular | Spécifique Jambe 1 (Démo · Gelée) | `web/src/app/famille/composants/famille-tache-rapide.ts` | selector="famille-tache-rapide" — — |
| `PF-J1A-1652` | `FamilleTacheReperes` | Composant Angular | Spécifique Jambe 1 (Démo · Gelée) | `web/src/app/famille/composants/famille-tache-reperes.ts` | selector="famille-tache-reperes" — — |
| `PF-J1A-1653` | `FamilleTaches` | Composant Angular | Spécifique Jambe 1 (Démo · Gelée) | `web/src/app/famille/composants/famille-taches.ts` | selector="famille-taches" — — |
| `PF-J1A-1654` | `FamilleTachesGroupe` | Composant Angular | Spécifique Jambe 1 (Démo · Gelée) | `web/src/app/famille/composants/famille-taches-groupe.ts` | selector="famille-taches-groupe" — — |
| `PF-J1A-1655` | `FamilleTachesPage` | Composant Angular | Spécifique Jambe 1 (Démo · Gelée) | `web/src/app/famille/pages/famille-taches.page.ts` | selector="famille-taches-page" — — |
| `PF-J1A-1656` | `FamilleVersements` | Composant Angular | Spécifique Jambe 1 (Démo · Gelée) | `web/src/app/famille/composants/famille-versements.ts` | selector="famille-versements" — — |
| `PF-J1A-1657` | `FamilleVide` | Composant Angular | Spécifique Jambe 1 (Démo · Gelée) | `web/src/app/famille/composants/famille-vide.ts` | selector="famille-vide" — — |
| `PF-J1A-1658` | `FamilleVisage` | Composant Angular | Spécifique Jambe 1 (Démo · Gelée) | `web/src/app/famille/composants/famille-visage.ts` | selector="famille-visage" — — |
| `PF-J1A-1659` | `FamilleVisages` | Composant Angular | Spécifique Jambe 1 (Démo · Gelée) | `web/src/app/famille/composants/famille-visage.ts` | selector="famille-visages" — — |
| `PF-J1A-1660` | `FamilleVoirPour` | Composant Angular | Spécifique Jambe 1 (Démo · Gelée) | `web/src/app/famille/composants/famille-visage.ts` | selector="famille-voir-pour" — — |
| `PF-J1A-1661` | `FamilleVotesPage` | Composant Angular | Spécifique Jambe 1 (Démo · Gelée) | `web/src/app/famille/pages/famille-votes.page.ts` | selector="famille-votes-page" — — |
| `PF-J1A-1662` | `aCloreAvant` | Constante / Déclaration TS | Spécifique Jambe 1 (Démo · Gelée) | `web/src/app/famille/tampon/cloture-mots.ts` | Le cycle qu'il faut clore avant celui-ci, s'il y en a un. |
| `PF-J1A-1663` | `actionDuProjet` | Constante / Déclaration TS | Spécifique Jambe 1 (Démo · Gelée) | `web/src/app/famille/tampon/projets-actions.ts` | Ce qu'il y a de plus utile à faire dans un projet, ou 'null' quand rien n'attend la personne. |
| `PF-J1A-1664` | `attendMonVote` | Constante / Déclaration TS | Spécifique Jambe 1 (Démo · Gelée) | `web/src/app/famille/tampon/votes-mots.ts` | Un vote attend la personne tant qu'elle participe au projet, que le délai court et qu'elle n'a rien choisi. |
| `PF-J1A-1665` | `avecLien` | Constante / Déclaration TS | Spécifique Jambe 1 (Démo · Gelée) | `web/src/app/famille/tampon/famille-relais.ts` | Une alerte sait où elle se règle. |
| `PF-J1A-1666` | `AXES_DES_MOUVEMENTS` | Constante / Déclaration TS | Spécifique Jambe 1 (Démo · Gelée) | `web/src/app/famille/tampon/relais-argent.ts` | — |
| `PF-J1A-1667` | `champ` | Constante / Déclaration TS | Spécifique Jambe 1 (Démo · Gelée) | `web/src/app/famille/tampon/gestes/champs.ts` | — |
| `PF-J1A-1668` | `codesDe` | Constante / Déclaration TS | Spécifique Jambe 1 (Démo · Gelée) | `web/src/app/famille/tampon/famille-textes.ts` | — |
| `PF-J1A-1669` | `colonnesDeTaches` | Constante / Déclaration TS | Spécifique Jambe 1 (Démo · Gelée) | `web/src/app/famille/tampon/relais-projets.ts` | — |
| `PF-J1A-1670` | `COULEURS` | Constante / Déclaration TS | Spécifique Jambe 1 (Démo · Gelée) | `web/src/app/famille/tampon/famille-portraits.ts` | Les couleurs qu'un membre peut choisir, dans l'ordre des teintes d'une répartition ('t1' à 't8'). |
| `PF-J1A-1671` | `decaler` | Constante / Déclaration TS | Spécifique Jambe 1 (Démo · Gelée) | `web/src/app/famille/tampon/famille-jours.ts` | — |
| `PF-J1A-1672` | `depuisListe` | Constante / Déclaration TS | Spécifique Jambe 1 (Démo · Gelée) | `web/src/app/famille/tampon/gestes/champs.ts` | — |
| `PF-J1A-1673` | `depuisNoms` | Constante / Déclaration TS | Spécifique Jambe 1 (Démo · Gelée) | `web/src/app/famille/tampon/gestes/champs.ts` | — |
| `PF-J1A-1674` | `depuisTitres` | Constante / Déclaration TS | Spécifique Jambe 1 (Démo · Gelée) | `web/src/app/famille/tampon/gestes/champs.ts` | — |
| `PF-J1A-1675` | `depuisVisages` | Constante / Déclaration TS | Spécifique Jambe 1 (Démo · Gelée) | `web/src/app/famille/tampon/gestes/champs.ts` | Des personnes, avec leur visage : la fenêtre les propose en boutons. |
| `PF-J1A-1676` | `ECHEANCES` | Constante / Déclaration TS | Spécifique Jambe 1 (Démo · Gelée) | `web/src/app/famille/tampon/relais-taches.ts` | Les échéances calculées par la base, de la plus pressante à la plus lointaine. |
| `PF-J1A-1677` | `enEtape` | Constante / Déclaration TS | Spécifique Jambe 1 (Démo · Gelée) | `web/src/app/famille/tampon/gestes/champs.ts` | Range des champs dans une même étape de la fenêtre. |
| `PF-J1A-1678` | `enSaisie` | Constante / Déclaration TS | Spécifique Jambe 1 (Démo · Gelée) | `web/src/app/famille/tampon/gestes/champs.ts` | Un montant connu, remis dans un champ de saisie : centimes → « 12,5 ». |
| `PF-J1A-1679` | `enTexte` | Constante / Déclaration TS | Spécifique Jambe 1 (Démo · Gelée) | `web/src/app/famille/tampon/gestes/champs.ts` | — |
| `PF-J1A-1680` | `estPasse` | Constante / Déclaration TS | Spécifique Jambe 1 (Démo · Gelée) | `web/src/app/famille/tampon/famille-jours.ts` | Une date déjà passée : une tâche qui la porte est en retard tant qu'elle n'est pas faite. |
| `PF-J1A-1681` | `estVisible` | Constante / Déclaration TS | Spécifique Jambe 1 (Démo · Gelée) | `web/src/app/famille/tampon/famille-formulaire.ts` | — |
| `PF-J1A-1682` | `etapeQuiPresse` | Constante / Déclaration TS | Spécifique Jambe 1 (Démo · Gelée) | `web/src/app/famille/tampon/famille-etapes.ts` | La première étape qui demande un geste, sinon la première à surveiller ; 'null' quand tout est à jour. |
| `PF-J1A-1683` | `etapesVues` | Constante / Déclaration TS | Spécifique Jambe 1 (Démo · Gelée) | `web/src/app/famille/tampon/famille-etapes.ts` | — |
| `PF-J1A-1684` | `etatDuPlafond` | Constante / Déclaration TS | Spécifique Jambe 1 (Démo · Gelée) | `web/src/app/famille/tampon/famille-plafonds.ts` | — |
| `PF-J1A-1685` | `FAMILLE_APPLICATION` | Constante / Déclaration TS | Spécifique Jambe 1 (Démo · Gelée) | `web/src/app/famille/famille.application.ts` | Budget Famille : application métier de niveau 3, avec son propre module serveur et ses propres écrans. |
| `PF-J1A-1686` | `FAMILLE_BASE` | Constante / Déclaration TS | Spécifique Jambe 1 (Démo · Gelée) | `web/src/app/famille/famille-parcours.ts` | — |
| `PF-J1A-1687` | `FAMILLE_ID` | Constante / Déclaration TS | Spécifique Jambe 1 (Démo · Gelée) | `web/src/app/famille/famille-parcours.ts` | Budget Famille : ses adresses et l'ordre de son menu. Une rubrique par fichier (parcours/) ; ce fichier les assemble. |
| `PF-J1A-1688` | `familleProjetUrl` | Constante / Déclaration TS | Spécifique Jambe 1 (Démo · Gelée) | `web/src/app/famille/famille-parcours.ts` | — |
| `PF-J1A-1689` | `familleUrl` | Constante / Déclaration TS | Spécifique Jambe 1 (Démo · Gelée) | `web/src/app/famille/famille-parcours.ts` | — |
| `PF-J1A-1690` | `FICHES` | Constante / Déclaration TS | Spécifique Jambe 1 (Démo · Gelée) | `web/src/app/famille/famille-parcours.ts` | — |
| `PF-J1A-1691` | `FILTRES_DES_MOUVEMENTS` | Constante / Déclaration TS | Spécifique Jambe 1 (Démo · Gelée) | `web/src/app/famille/tampon/relais-argent.ts` | Ce que l'adresse du registre retient : des critères, une sorte de lignes ('vue') et ce qui les réunit ('groupe'). |
| `PF-J1A-1692` | `GENRES` | Constante / Déclaration TS | Spécifique Jambe 1 (Démo · Gelée) | `web/src/app/famille/tampon/relais-calendrier.ts` | Les quatre familles d'événements : elles font la légende du calendrier et ses filtres. |
| `PF-J1A-1693` | `groupeDe` | Constante / Déclaration TS | Spécifique Jambe 1 (Démo · Gelée) | `web/src/app/famille/tampon/relais-projets.ts` | Un sous-total de la base, par son axe et sa clé. |
| `PF-J1A-1694` | `GROUPES_DE_VOTES` | Constante / Déclaration TS | Spécifique Jambe 1 (Démo · Gelée) | `web/src/app/famille/tampon/votes-mots.ts` | Les groupes d'une page de votes, dans l'ordre où on les lit : d'abord ce qui dépend de moi. |
| `PF-J1A-1695` | `groupesAuChoix` | Constante / Déclaration TS | Spécifique Jambe 1 (Démo · Gelée) | `web/src/app/famille/tampon/famille-textes.ts` | — |
| `PF-J1A-1696` | `HUMEURS` | Constante / Déclaration TS | Spécifique Jambe 1 (Démo · Gelée) | `web/src/app/famille/tampon/famille-etapes.ts` | L'humeur du mois : un signe, un mot, et la phrase qu'on lit au conseil de famille. |
| `PF-J1A-1697` | `imageDeLaPhoto` | Constante / Déclaration TS | Spécifique Jambe 1 (Démo · Gelée) | `web/src/app/famille/tampon/bilans-mots.ts` | — |
| `PF-J1A-1698` | `imageDuProjet` | Constante / Déclaration TS | Spécifique Jambe 1 (Démo · Gelée) | `web/src/app/famille/tampon/famille-portraits.ts` | — |
| `PF-J1A-1699` | `invitationAClore` | Constante / Déclaration TS | Spécifique Jambe 1 (Démo · Gelée) | `web/src/app/famille/tampon/epargne-mots.ts` | « Clore novembre · 2 points restants » : le bouton qui mène à la clôture. |
| `PF-J1A-1700` | `jourDansLeCycle` | Constante / Déclaration TS | Spécifique Jambe 1 (Démo · Gelée) | `web/src/app/famille/tampon/cloture-mots.ts` | Le jour proposé pour noter un geste dans un cycle : son dernier jour, ou aujourd'hui tant qu'il n'est pas fini. |
| `PF-J1A-1701` | `jourLocal` | Constante / Déclaration TS | Spécifique Jambe 1 (Démo · Gelée) | `web/src/app/famille/tampon/famille-jours.ts` | — |
| `PF-J1A-1702` | `lectureDuRecapitulatif` | Constante / Déclaration TS | Spécifique Jambe 1 (Démo · Gelée) | `web/src/app/famille/tampon/relais-argent.ts` | Ce que l'adresse du récapitulatif choisit : une date de coupe, un cycle et les projets comptés. |
| `PF-J1A-1703` | `moisDuCycle` | Constante / Déclaration TS | Spécifique Jambe 1 (Démo · Gelée) | `web/src/app/famille/tampon/famille-jours.ts` | « 2026-12 » : Décembre 2026, le mois où commence un cycle. |
| `PF-J1A-1704` | `moisDuJour` | Constante / Déclaration TS | Spécifique Jambe 1 (Démo · Gelée) | `web/src/app/famille/tampon/epargne-mots.ts` | « août 2027 » : le mois où un objectif se remplit. |
| `PF-J1A-1705` | `moisSeul` | Constante / Déclaration TS | Spécifique Jambe 1 (Démo · Gelée) | `web/src/app/famille/tampon/epargne-mots.ts` | « novembre » : le mois d'un cycle, dans une phrase. |
| `PF-J1A-1706` | `montantSaisi` | Constante / Déclaration TS | Spécifique Jambe 1 (Démo · Gelée) | `web/src/app/famille/tampon/gestes/relecture.ts` | Un montant tel qu'il est écrit, au format du site ; « … » tant qu'il ne se lit pas. |
| `PF-J1A-1707` | `nomDeLaLigne` | Constante / Déclaration TS | Spécifique Jambe 1 (Démo · Gelée) | `web/src/app/famille/tampon/bilans-mots.ts` | « Poste · Courses », ou le nom du chiffre quand il n'a pas d'objet. |
| `PF-J1A-1708` | `nomDeLaNature` | Constante / Déclaration TS | Spécifique Jambe 1 (Démo · Gelée) | `web/src/app/famille/tampon/epargne-mots.ts` | Le nom d'une nature de dépense ; ce que les projets dépensent sans poste a le sien. |
| `PF-J1A-1709` | `nomDeLaPart` | Constante / Déclaration TS | Spécifique Jambe 1 (Démo · Gelée) | `web/src/app/famille/composants/famille-depense-part.ts` | Le nom d'une part : celui du foyer, celui d'une nature de postes, ou les mots de ce qui n'est rangé nulle part. |
| `PF-J1A-1710` | `nomDeLaPhoto` | Constante / Déclaration TS | Spécifique Jambe 1 (Démo · Gelée) | `web/src/app/famille/tampon/bilans-mots.ts` | La photo d'une clôture porte le nom de son cycle ; les autres, celui que la famille leur a donné. |
| `PF-J1A-1711` | `nomDeLEtape` | Constante / Déclaration TS | Spécifique Jambe 1 (Démo · Gelée) | `web/src/app/famille/tampon/cloture-mots.ts` | Le nom d'une étape ; la dernière nomme le mois qu'on ferme. |
| `PF-J1A-1712` | `nomDuCycle` | Constante / Déclaration TS | Spécifique Jambe 1 (Démo · Gelée) | `web/src/app/famille/tampon/famille-jours.ts` | « du 1 au 31 décembre » : un cycle se nomme par ses dates. |
| `PF-J1A-1713` | `noteSurCinq` | Constante / Déclaration TS | Spécifique Jambe 1 (Démo · Gelée) | `web/src/app/famille/tampon/votes-mots.ts` | « 4,5 » : la note moyenne calculée par la base en centièmes. |
| `PF-J1A-1714` | `pageDe` | Constante / Déclaration TS | Spécifique Jambe 1 (Démo · Gelée) | `web/src/app/famille/famille-parcours.ts` | — |
| `PF-J1A-1715` | `PAGES` | Constante / Déclaration TS | Spécifique Jambe 1 (Démo · Gelée) | `web/src/app/famille/famille-parcours.ts` | — |
| `PF-J1A-1716` | `partsDeLEnveloppe` | Constante / Déclaration TS | Spécifique Jambe 1 (Démo · Gelée) | `web/src/app/famille/tampon/famille-tuiles.ts` | Où en est l'argent d'un projet, part par part. Une enveloppe dépassée n'a plus rien de libre : la barre s'arrête à ce qui est pris. |
| `PF-J1A-1717` | `partsDesNatures` | Constante / Déclaration TS | Spécifique Jambe 1 (Démo · Gelée) | `web/src/app/famille/tampon/bilans-mots.ts` | — |
| `PF-J1A-1718` | `partsDesPersonnes` | Constante / Déclaration TS | Spécifique Jambe 1 (Démo · Gelée) | `web/src/app/famille/tampon/famille-tuiles.ts` | Qui paie un poste, dans la couleur de chacun ; le pot commun n'est la couleur de personne. |
| `PF-J1A-1719` | `partsDuLot` | Constante / Déclaration TS | Spécifique Jambe 1 (Démo · Gelée) | `web/src/app/famille/tampon/famille-tuiles.ts` | Où en est un lot : réglé, engagé, puis ce qui reste libre. Un lot dépassé n'a plus rien de libre. |
| `PF-J1A-1720` | `personnesDe` | Constante / Déclaration TS | Spécifique Jambe 1 (Démo · Gelée) | `web/src/app/famille/tampon/relais-argent.ts` | Les personnes qui paient ou reçoivent dans ces lignes, chacune une fois. |
| `PF-J1A-1721` | `phraseDeLEtape` | Constante / Déclaration TS | Spécifique Jambe 1 (Démo · Gelée) | `web/src/app/famille/tampon/cloture-mots.ts` | Où en est une étape, en une phrase. |
| `PF-J1A-1722` | `phraseDuPalier` | Constante / Déclaration TS | Spécifique Jambe 1 (Démo · Gelée) | `web/src/app/famille/tampon/epargne-mots.ts` | Ce que veulent dire les mois que l'épargne couvre. |
| `PF-J1A-1723` | `plafondEcrit` | Constante / Déclaration TS | Spécifique Jambe 1 (Démo · Gelée) | `web/src/app/famille/tampon/famille-plafonds.ts` | Le plafond, en euros, tel qu'on l'écrit dans la fenêtre ; vide quand il n'y en a pas. |
| `PF-J1A-1724` | `presse` | Constante / Déclaration TS | Spécifique Jambe 1 (Démo · Gelée) | `web/src/app/famille/tampon/projets-actions.ts` | Une action qui ne peut pas attendre : elle prend la priorité et le bouton du titre. |
| `PF-J1A-1725` | `prioriteDuCycleAClore` | Constante / Déclaration TS | Spécifique Jambe 1 (Démo · Gelée) | `web/src/app/famille/tampon/epargne-priorites.ts` | Un cycle terminé qui attend d'être clos : ce que la clôture ferait à l'épargne. |
| `PF-J1A-1726` | `prochainObjectif` | Constante / Déclaration TS | Spécifique Jambe 1 (Démo · Gelée) | `web/src/app/famille/tampon/epargne-mots.ts` | Le prochain objectif à se remplir, si la base sait le dire. |
| `PF-J1A-1727` | `programmeDuConseil` | Constante / Déclaration TS | Spécifique Jambe 1 (Démo · Gelée) | `web/src/app/famille/tampon/famille-conseil.ts` | Le programme du conseil : chaque temps, ce qu'on y verra et qui le présente parmi les personnes présentes. |
| `PF-J1A-1728` | `rangerLesVotes` | Constante / Déclaration TS | Spécifique Jambe 1 (Démo · Gelée) | `web/src/app/famille/tampon/relais-projets.ts` | Des votes rangés par groupe : à toi, à décider, en attente des autres, décidés. Un groupe vide ne s'affiche pas. |
| `PF-J1A-1729` | `REGLES_DU_VOTE` | Constante / Déclaration TS | Spécifique Jambe 1 (Démo · Gelée) | `web/src/app/famille/tampon/votes-mots.ts` | Ce que chacun fait, selon la façon de voter. |
| `PF-J1A-1730` | `reglesDuVote` | Constante / Déclaration TS | Spécifique Jambe 1 (Démo · Gelée) | `web/src/app/famille/tampon/votes-mots.ts` | Comment on vote et qui décide, en deux ou trois phrases. |
| `PF-J1A-1731` | `relaisExplication` | Constante / Déclaration TS | Spécifique Jambe 1 (Démo · Gelée) | `web/src/app/famille/tampon/relais-argent.ts` | « Pourquoi ce poste en est là ? » : le poste ouvert vient de l'adresse ('?poste='). |
| `PF-J1A-1732` | `relaisPatrimoine` | Constante / Déclaration TS | Spécifique Jambe 1 (Démo · Gelée) | `web/src/app/famille/tampon/relais-epargne.ts` | — |
| `PF-J1A-1733` | `relaisPhotos` | Constante / Déclaration TS | Spécifique Jambe 1 (Démo · Gelée) | `web/src/app/famille/tampon/relais-argent.ts` | — |
| `PF-J1A-1734` | `renseignes` | Constante / Déclaration TS | Spécifique Jambe 1 (Démo · Gelée) | `web/src/app/famille/tampon/famille-relais.ts` | Les champs renseignés seulement : une adresse sans filtre ne demande rien de plus au serveur. |
| `PF-J1A-1735` | `RUBRIQUE_ARGENT` | Constante / Déclaration TS | Spécifique Jambe 1 (Démo · Gelée) | `web/src/app/famille/parcours/argent.ts` | L'argent du cycle : ce qui est prévu, ce qui est réglé, et le point à une date. |
| `PF-J1A-1736` | `RUBRIQUE_EPARGNE` | Constante / Déclaration TS | Spécifique Jambe 1 (Démo · Gelée) | `web/src/app/famille/parcours/epargne.ts` | L'épargne : fermer un cycle, relire les bilans, faire grandir le patrimoine et tenir ses objectifs. |
| `PF-J1A-1737` | `RUBRIQUE_FOYER` | Constante / Déclaration TS | Spécifique Jambe 1 (Démo · Gelée) | `web/src/app/famille/parcours/foyer.ts` | Le foyer : où on en est, qui en fait partie, comment il se règle. |
| `PF-J1A-1738` | `RUBRIQUE_PROJETS` | Constante / Déclaration TS | Spécifique Jambe 1 (Démo · Gelée) | `web/src/app/famille/parcours/projets.ts` | Les projets du foyer : leur argent, leurs votes et leur programme. |
| `PF-J1A-1739` | `rubriqueDe` | Constante / Déclaration TS | Spécifique Jambe 1 (Démo · Gelée) | `web/src/app/famille/famille-parcours.ts` | — |
| `PF-J1A-1740` | `RUBRIQUES` | Constante / Déclaration TS | Spécifique Jambe 1 (Démo · Gelée) | `web/src/app/famille/famille-parcours.ts` | — |
| `PF-J1A-1741` | `sansRythme` | Constante / Déclaration TS | Spécifique Jambe 1 (Démo · Gelée) | `web/src/app/famille/tampon/epargne-mots.ts` | Un essai part du rythme tenu ; un objectif qui n'en a pas encore part de zéro, et on parle alors du versement entier. |
| `PF-J1A-1742` | `signeDe` | Constante / Déclaration TS | Spécifique Jambe 1 (Démo · Gelée) | `web/src/app/famille/tampon/famille-portraits.ts` | — |
| `PF-J1A-1743` | `SIGNES_DES_AVIS` | Constante / Déclaration TS | Spécifique Jambe 1 (Démo · Gelée) | `web/src/app/famille/tampon/votes-mots.ts` | Le dessin de chaque avis, partout le même. |
| `PF-J1A-1744` | `sorteDePhoto` | Constante / Déclaration TS | Spécifique Jambe 1 (Démo · Gelée) | `web/src/app/famille/tampon/bilans-mots.ts` | D'où vient une photo : une clôture, un Conseil de famille, ou un jour choisi. |
| `PF-J1A-1745` | `sourcesDuProjet` | Constante / Déclaration TS | Spécifique Jambe 1 (Démo · Gelée) | `web/src/app/famille/tampon/famille-tuiles.ts` | — |
| `PF-J1A-1746` | `STATUTS_DE_PROJET` | Constante / Déclaration TS | Spécifique Jambe 1 (Démo · Gelée) | `web/src/app/famille/tampon/relais-projets.ts` | — |
| `PF-J1A-1747` | `statutsDeTache` | Constante / Déclaration TS | Spécifique Jambe 1 (Démo · Gelée) | `web/src/app/famille/tampon/relais-projets.ts` | Où une tâche peut aller : partout ailleurs, si la personne a le droit de la modifier. |
| `PF-J1A-1748` | `teinteDe` | Constante / Déclaration TS | Spécifique Jambe 1 (Démo · Gelée) | `web/src/app/famille/tampon/famille-portraits.ts` | La teinte d'une part de répartition qui représente une personne : sa propre couleur. |
| `PF-J1A-1749` | `TEINTES` | Constante / Déclaration TS | Spécifique Jambe 1 (Démo · Gelée) | `web/src/app/famille/tampon/famille-tuiles.ts` | Les teintes d'une liste dont les parts n'ont pas de sens propre (postes, personnes, projets), dans l'ordre. |
| `PF-J1A-1750` | `TITRES_DES_VOTES` | Constante / Déclaration TS | Spécifique Jambe 1 (Démo · Gelée) | `web/src/app/famille/composants/famille-sujets.ts` | — |
| `PF-J1A-1751` | `tonDeLEtape` | Constante / Déclaration TS | Spécifique Jambe 1 (Démo · Gelée) | `web/src/app/famille/tampon/cloture-mots.ts` | Les mêmes tons que le mois pas à pas de l'accueil : vert, bleu pour un conseil, orange pour ce qui reste à faire. |
| `PF-J1A-1752` | `tonDeLObjectif` | Constante / Déclaration TS | Spécifique Jambe 1 (Démo · Gelée) | `web/src/app/famille/tampon/epargne-mots.ts` | — |
| `PF-J1A-1753` | `URGENCES_DES_PLAFONDS` | Constante / Déclaration TS | Spécifique Jambe 1 (Démo · Gelée) | `web/src/app/famille/tampon/relais-argent.ts` | L'urgence d'un poste, de son plafond dépassé à l'absence de plafond ; c'est aussi l'ordre où on les lit. |
| `PF-J1A-1754` | `voitToutLeBudget` | Constante / Déclaration TS | Spécifique Jambe 1 (Démo · Gelée) | `web/src/app/famille/tampon/relais-foyer.ts` | Un parent voit toujours tout le budget ; les autres, selon ce qui a été choisi pour eux. |
| `PF-J1A-1755` | `VUES_DES_MOUVEMENTS` | Constante / Déclaration TS | Spécifique Jambe 1 (Démo · Gelée) | `web/src/app/famille/tampon/relais-argent.ts` | — |
| `PF-J1A-1756` | `FamilleColonneBloc` | Directive Angular | Spécifique Jambe 1 (Démo · Gelée) | `web/src/app/famille/cadre/famille-colonne.ts` | selector="ng-template[familleColonne]" — — |
| `PF-J1A-1757` | `FamilleVise` | Directive Angular | Spécifique Jambe 1 (Démo · Gelée) | `web/src/app/famille/composants/famille-vise.ts` | selector="[familleVise]" — — |
| `PF-J1A-1758` | `projetsOuRefus` | Fonction TS async exportée | Spécifique Jambe 1 (Démo · Gelée) | `web/src/app/famille/tampon/gestes/gestes-projets.ts` | Les projets où la personne peut ajouter une tâche ou un vote ; sans aucun, un message le dit. |
| `PF-J1A-1759` | `argentDuProjet` | Fonction TS exportée | Spécifique Jambe 1 (Démo · Gelée) | `web/src/app/famille/tampon/famille-tuiles.ts` | L'enveloppe d'un projet, puis chacune de ses parts expliquée. Un dépassement remplace ce qui resterait à répartir. |
| `PF-J1A-1760` | `avancer` | Fonction TS exportée | Spécifique Jambe 1 (Démo · Gelée) | `web/src/app/famille/tampon/famille-jours.ts` | Le même jour, une vue plus loin ('sens' 1) ou plus tôt (-1). |
| `PF-J1A-1761` | `changements` | Fonction TS exportée | Spécifique Jambe 1 (Démo · Gelée) | `web/src/app/famille/tampon/gestes/relecture.ts` | Ce qui change dans une correction : « 118,00 € → 120,00 € ». On redit la saisie, on ne calcule rien. |
| `PF-J1A-1762` | `choixDuRegistre` | Fonction TS exportée | Spécifique Jambe 1 (Démo · Gelée) | `web/src/app/famille/tampon/relais-argent.ts` | La sorte de lignes et le regroupement que l'adresse demande. Sans le détail du budget, un poste n'a pas de total à montrer : on lit pa… |
| `PF-J1A-1763` | `composerEntree` | Fonction TS exportée | Spécifique Jambe 1 (Démo · Gelée) | `web/src/app/famille/tampon/famille-formulaire.ts` | La saisie telle que le serveur la lit. En modification, un champ resté tel quel ne part pas. |
| `PF-J1A-1764` | `depensesPar` | Fonction TS exportée | Spécifique Jambe 1 (Démo · Gelée) | `web/src/app/famille/tampon/relais-argent.ts` | Où est parti l'argent d'un cycle, selon l'axe choisi : les parts de la base, chacune avec ses dépenses. |
| `PF-J1A-1765` | `detacher` | Fonction TS exportée | Spécifique Jambe 1 (Démo · Gelée) | `web/src/app/famille/tampon/gestes/champs.ts` | Regroupe les champs 'prefixe:<identifiant>' d'une saisie : [identifiant, valeur], et les retire de l'envoi. |
| `PF-J1A-1766` | `ecartDeDepense` | Fonction TS exportée | Spécifique Jambe 1 (Démo · Gelée) | `web/src/app/famille/tampon/bilans-mots.ts` | « 131 € de moins qu'avant » : l'écart d'une dépense avec le cycle précédent. |
| `PF-J1A-1767` | `echelleDuPlafond` | Fonction TS exportée | Spécifique Jambe 1 (Démo · Gelée) | `web/src/app/famille/tampon/famille-plafonds.ts` | Une fois et demie le plus grand du plafond et du consommé, arrondie : le curseur a toujours de la place à droite. |
| `PF-J1A-1768` | `effetDeLEssai` | Fonction TS exportée | Spécifique Jambe 1 (Démo · Gelée) | `web/src/app/famille/tampon/epargne-mots.ts` | « Avec 50 € de plus par cycle, il est atteint en mai 2027 : 3 mois plus tôt. » |
| `PF-J1A-1769` | `effetDuPlafond` | Fonction TS exportée | Spécifique Jambe 1 (Démo · Gelée) | `web/src/app/famille/tampon/famille-plafonds.ts` | Ce que devient le poste avec le plafond saisi : ce qu'il reste à dépenser, ou de combien il dépasse. |
| `PF-J1A-1770` | `effetsDeLaDecision` | Fonction TS exportée | Spécifique Jambe 1 (Démo · Gelée) | `web/src/app/famille/tampon/famille-effets.ts` | ({ avant, apres }: ApercuSujet) |
| `PF-J1A-1771` | `effetsDeLaSimulation` | Fonction TS exportée | Spécifique Jambe 1 (Démo · Gelée) | `web/src/app/famille/tampon/famille-effets.ts` | ({ possible, avant, apres }: SimulationPatrimoine) |
| `PF-J1A-1772` | `effetsDeLEpargne` | Fonction TS exportée | Spécifique Jambe 1 (Démo · Gelée) | `web/src/app/famille/tampon/epargne-effets.ts` | Bouger l'épargne : le total, la part libre, puis l'objectif et ce qu'il devient. |
| `PF-J1A-1773` | `effetsDeLObjectif` | Fonction TS exportée | Spécifique Jambe 1 (Démo · Gelée) | `web/src/app/famille/tampon/epargne-effets.ts` | Créer ou changer un objectif : le rythme qu'il demande, à côté de ce que la famille met de côté d'habitude. |
| `PF-J1A-1774` | `effetsDuMouvement` | Fonction TS exportée | Spécifique Jambe 1 (Démo · Gelée) | `web/src/app/famille/tampon/famille-effets.ts` | ({ mouvement, decale, avant, apres }: ApercuMouvement, nomDe: (id: string) |
| `PF-J1A-1775` | `enAction` | Fonction TS exportée | Spécifique Jambe 1 (Démo · Gelée) | `web/src/app/famille/tampon/projets-actions.ts` | Une action de la base, en mots. |
| `PF-J1A-1776` | `erreursDeSaisie` | Fonction TS exportée | Spécifique Jambe 1 (Démo · Gelée) | `web/src/app/famille/tampon/famille-formulaire.ts` | Champs qui empêchent l'envoi : vides alors qu'ils sont demandés, ou nombres illisibles. Clé du champ → clé du texte. |
| `PF-J1A-1777` | `essaisUtiles` | Fonction TS exportée | Spécifique Jambe 1 (Démo · Gelée) | `web/src/app/famille/tampon/epargne-mots.ts` | Les essais à proposer : aucun quand quelques euros de plus ne changent rien au mois où l'objectif se remplit. |
| `PF-J1A-1778` | `etatDuSujet` | Fonction TS exportée | Spécifique Jambe 1 (Démo · Gelée) | `web/src/app/famille/tampon/votes-mots.ts` | (s: Sujet, participe: boolean, parent: boolean) |
| `PF-J1A-1779` | `grouperTaches` | Fonction TS exportée | Spécifique Jambe 1 (Démo · Gelée) | `web/src/app/famille/tampon/relais-taches.ts` | (taches: readonly TacheVue[], axe: AxeDeTaches, cles: readonly string[], groupes: readonly Groupe[], filtre: boolean) |
| `PF-J1A-1780` | `groupesDeLaComparaison` | Fonction TS exportée | Spécifique Jambe 1 (Démo · Gelée) | `web/src/app/famille/tampon/bilans-mots.ts` | (lignes: readonly LigneComparee[]) |
| `PF-J1A-1781` | `imageDeLObjectif` | Fonction TS exportée | Spécifique Jambe 1 (Démo · Gelée) | `web/src/app/famille/tampon/epargne-images.ts` | ({ nom, gabarit }: Pick<Objectif, 'nom' ¦ 'gabarit'>) |
| `PF-J1A-1782` | `imageDuPoste` | Fonction TS exportée | Spécifique Jambe 1 (Démo · Gelée) | `web/src/app/famille/tampon/famille-images.ts` | D'après son nom, sinon d'après sa famille de postes ; un carton quand rien ne dit ce que c'est. |
| `PF-J1A-1783` | `joursAvant` | Fonction TS exportée | Spécifique Jambe 1 (Démo · Gelée) | `web/src/app/famille/tampon/famille-jours.ts` | Combien de jours avant une date, depuis aujourd'hui : négatif si elle est passée, 'null' sans date. |
| `PF-J1A-1784` | `joursDe` | Fonction TS exportée | Spécifique Jambe 1 (Démo · Gelée) | `web/src/app/famille/tampon/famille-jours.ts` | ({ debut, fin }: Periode) |
| `PF-J1A-1785` | `legendeDesNiveaux` | Fonction TS exportée | Spécifique Jambe 1 (Démo · Gelée) | `web/src/app/famille/tampon/famille-plafonds.ts` | La légende des cinq niveaux, dans l'ordre. |
| `PF-J1A-1786` | `lienVers` | Fonction TS exportée | Spécifique Jambe 1 (Démo · Gelée) | `web/src/app/famille/famille-parcours.ts` | (type: string, id: string, projetId?: string ¦ null) |
| `PF-J1A-1787` | `maVoix` | Fonction TS exportée | Spécifique Jambe 1 (Démo · Gelée) | `web/src/app/famille/tampon/votes-mots.ts` | Ce que pèse ma voix, quand ce n'est pas évident : qui ne vote pas sait pourquoi, un enfant sait à quoi sert son vote. |
| `PF-J1A-1788` | `niveauDuPlafond` | Fonction TS exportée | Spécifique Jambe 1 (Démo · Gelée) | `web/src/app/famille/tampon/famille-plafonds.ts` | Le niveau d'un plafond qu'on est en train de régler, avec les seuils du site. |
| `PF-J1A-1789` | `objectifQuiPresse` | Fonction TS exportée | Spécifique Jambe 1 (Démo · Gelée) | `web/src/app/famille/tampon/epargne-mots.ts` | L'objectif qui a le plus besoin d'un coup de pouce : le plus en retard, puis la date la plus proche ; 'null' si tout avance. |
| `PF-J1A-1790` | `parEtapes` | Fonction TS exportée | Spécifique Jambe 1 (Démo · Gelée) | `web/src/app/famille/tampon/famille-formulaire.ts` | Les champs regroupés sous le titre de leur étape, dans l'ordre où ils arrivent ; un champ sans étape reste avec les précédents. |
| `PF-J1A-1791` | `parSujet` | Fonction TS exportée | Spécifique Jambe 1 (Démo · Gelée) | `web/src/app/famille/tampon/famille-accueil.ts` | Une question qui attend à la fois un avis et un vote ne compte qu'une fois : le vote passe devant. |
| `PF-J1A-1792` | `periodeDe` | Fonction TS exportée | Spécifique Jambe 1 (Démo · Gelée) | `web/src/app/famille/tampon/famille-jours.ts` | La période d'une vue autour d'un jour ; un mois s'étend aux semaines entières qui le couvrent. |
| `PF-J1A-1793` | `phraseDuCycle` | Fonction TS exportée | Spécifique Jambe 1 (Démo · Gelée) | `web/src/app/famille/tampon/cloture-mots.ts` | Où en est le cycle entier : clos, prêt, bloqué par quelques points, ou pas encore fini. |
| `PF-J1A-1794` | `phraseDuVirement` | Fonction TS exportée | Spécifique Jambe 1 (Démo · Gelée) | `web/src/app/famille/tampon/epargne-mots.ts` | « … rend 42 € au pot commun » : la fin de la phrase, après le visage et le prénom de celui qui rend. |
| `PF-J1A-1795` | `plafondLu` | Fonction TS exportée | Spécifique Jambe 1 (Démo · Gelée) | `web/src/app/famille/tampon/famille-plafonds.ts` | Le montant écrit, en centimes : 'null' s'il est vide, 'invalid' s'il est illisible, nul ou négatif. |
| `PF-J1A-1796` | `pointsForts` | Fonction TS exportée | Spécifique Jambe 1 (Démo · Gelée) | `web/src/app/famille/tampon/bilans-mots.ts` | Ce que la famille peut retenir d'un cycle, du plus réjouissant au plus simple. |
| `PF-J1A-1797` | `prioriteDeLaCloture` | Fonction TS exportée | Spécifique Jambe 1 (Démo · Gelée) | `web/src/app/famille/tampon/epargne-priorites.ts` | Clôture : le point qui bloque, puis un cycle prêt, puis le cycle à venir. Un cycle clos renvoie à celui qui attend. |
| `PF-J1A-1798` | `prioriteDesBilans` | Fonction TS exportée | Spécifique Jambe 1 (Démo · Gelée) | `web/src/app/famille/tampon/epargne-priorites.ts` | Bilans : un cycle fini qui attend d'être clos, sinon ce que le dernier cycle clos a laissé. |
| `PF-J1A-1799` | `prioriteDesObjectifs` | Fonction TS exportée | Spécifique Jambe 1 (Démo · Gelée) | `web/src/app/famille/tampon/epargne-priorites.ts` | Objectifs : celui qui prend du retard et ce qu'il demande, puis une somme réunie à fêter, sinon le prochain à se remplir. |
| `PF-J1A-1800` | `prioriteDuPatrimoine` | Fonction TS exportée | Spécifique Jambe 1 (Démo · Gelée) | `web/src/app/famille/tampon/epargne-priorites.ts` | Patrimoine : une épargne trop promise, puis un cycle à clore, un objectif qui presse, et sinon le prochain à se remplir. |
| `PF-J1A-1801` | `prioritesDesTaches` | Fonction TS exportée | Spécifique Jambe 1 (Démo · Gelée) | `web/src/app/famille/tampon/relais-taches.ts` | Ce qui presse parmi les tâches de la famille : mes retards, ce que je fais aujourd'hui, puis, pour un parent, les retards des autres e… |
| `PF-J1A-1802` | `programmeDuProjet` | Fonction TS exportée | Spécifique Jambe 1 (Démo · Gelée) | `web/src/app/famille/tampon/relais-projets.ts` | Le programme, période par période puis jour par jour. 'aReserver' ne garde que ce qui n'est pas encore pris. |
| `PF-J1A-1803` | `projetQuiPresse` | Fonction TS exportée | Spécifique Jambe 1 (Démo · Gelée) | `web/src/app/famille/tampon/projets-actions.ts` | Parmi plusieurs projets, celui dont l'action presse le plus, dans l'ordre que la base a choisi. |
| `PF-J1A-1804` | `raisonDeLObjectif` | Fonction TS exportée | Spécifique Jambe 1 (Démo · Gelée) | `web/src/app/famille/tampon/epargne-mots.ts` | Pourquoi un objectif est dans cet état, en une phrase. |
| `PF-J1A-1805` | `rangementDesTaches` | Fonction TS exportée | Spécifique Jambe 1 (Démo · Gelée) | `web/src/app/famille/tampon/relais-taches.ts` | Les choix de l'adresse pour un tableau de tâches, et les tâches qu'ils gardent. |
| `PF-J1A-1806` | `relaisBilans` | Fonction TS exportée | Spécifique Jambe 1 (Démo · Gelée) | `web/src/app/famille/tampon/relais-epargne.ts` | () |
| `PF-J1A-1807` | `relaisBudget` | Fonction TS exportée | Spécifique Jambe 1 (Démo · Gelée) | `web/src/app/famille/tampon/relais-argent.ts` | Le budget du foyer : ce qui revient, réuni par sens et rangé du plus gros au plus petit, et les postes. La base dit ce qui court encor… |
| `PF-J1A-1808` | `relaisCalendrier` | Fonction TS exportée | Spécifique Jambe 1 (Démo · Gelée) | `web/src/app/famille/tampon/relais-calendrier.ts` | () |
| `PF-J1A-1809` | `relaisCloture` | Fonction TS exportée | Spécifique Jambe 1 (Démo · Gelée) | `web/src/app/famille/tampon/relais-epargne.ts` | () |
| `PF-J1A-1810` | `relaisComparaison` | Fonction TS exportée | Spécifique Jambe 1 (Démo · Gelée) | `web/src/app/famille/tampon/relais-argent.ts` | () |
| `PF-J1A-1811` | `relaisDuPoste` | Fonction TS exportée | Spécifique Jambe 1 (Démo · Gelée) | `web/src/app/famille/tampon/relais-argent.ts` | Un poste expliqué : son plafond, qui le paie et ses mouvements. Rien n'est lu tant qu'aucun poste n'est demandé. |
| `PF-J1A-1812` | `relaisFiche` | Fonction TS exportée | Spécifique Jambe 1 (Démo · Gelée) | `web/src/app/famille/tampon/relais-argent.ts` | () |
| `PF-J1A-1813` | `relaisLecture` | Fonction TS exportée | Spécifique Jambe 1 (Démo · Gelée) | `web/src/app/famille/tampon/famille-relais.ts` | Le relais d'une lecture 'CHUB.FAMILLE.*' : relu quand 'entree' change, après chaque geste et à chaque changement fait par un autre mem… |
| `PF-J1A-1814` | `relaisMembres` | Fonction TS exportée | Spécifique Jambe 1 (Démo · Gelée) | `web/src/app/famille/tampon/relais-foyer.ts` | () |
| `PF-J1A-1815` | `relaisMouvements` | Fonction TS exportée | Spécifique Jambe 1 (Démo · Gelée) | `web/src/app/famille/tampon/relais-argent.ts` | () |
| `PF-J1A-1816` | `relaisPlafonds` | Fonction TS exportée | Spécifique Jambe 1 (Démo · Gelée) | `web/src/app/famille/tampon/relais-argent.ts` | () |
| `PF-J1A-1817` | `relaisProjet` | Fonction TS exportée | Spécifique Jambe 1 (Démo · Gelée) | `web/src/app/famille/tampon/relais-projets.ts` | () |
| `PF-J1A-1818` | `relaisProjets` | Fonction TS exportée | Spécifique Jambe 1 (Démo · Gelée) | `web/src/app/famille/tampon/relais-projets.ts` | Tous les projets du foyer ; l'adresse garde le statut, la personne, la date et la façon de les montrer. |
| `PF-J1A-1819` | `relaisRecapitulatif` | Fonction TS exportée | Spécifique Jambe 1 (Démo · Gelée) | `web/src/app/famille/tampon/relais-argent.ts` | () |
| `PF-J1A-1820` | `relaisReglages` | Fonction TS exportée | Spécifique Jambe 1 (Démo · Gelée) | `web/src/app/famille/tampon/relais-argent.ts` | Les réglages : le foyer, ses clés de répartition et ses postes, lus ensemble. |
| `PF-J1A-1821` | `relaisTaches` | Fonction TS exportée | Spécifique Jambe 1 (Démo · Gelée) | `web/src/app/famille/tampon/relais-projets.ts` | Les tâches de tous les projets en cours ; l'adresse choisit le projet et le texte cherché. |
| `PF-J1A-1822` | `relaisVotes` | Fonction TS exportée | Spécifique Jambe 1 (Démo · Gelée) | `web/src/app/famille/tampon/relais-projets.ts` | Tous les votes des projets en cours ; l'adresse garde le projet, le groupe et la question ouverte. |
| `PF-J1A-1823` | `reperesDuFoyer` | Fonction TS exportée | Spécifique Jambe 1 (Démo · Gelée) | `web/src/app/famille/tampon/famille-tuiles.ts` | Les chiffres clés de l'accueil : l'épargne libre, ce qui est gardé pour les projets et ce qui reste dans les limites du mois. |
| `PF-J1A-1824` | `resolveFamilleTarget` | Fonction TS exportée | Spécifique Jambe 1 (Démo · Gelée) | `web/src/app/famille/famille.application.ts` | (target: SemanticTarget) |
| `PF-J1A-1825` | `resumeDeLaCloture` | Fonction TS exportée | Spécifique Jambe 1 (Démo · Gelée) | `web/src/app/famille/tampon/epargne-effets.ts` | Clore un cycle : ce qui va se passer, dit avant. |
| `PF-J1A-1826` | `resumeDeLaPhoto` | Fonction TS exportée | Spécifique Jambe 1 (Démo · Gelée) | `web/src/app/famille/tampon/epargne-effets.ts` | Ce qu'une photo gardera : le cycle de ce jour, ses comptes, et combien de choses y figurent. |
| `PF-J1A-1827` | `saisieInitiale` | Fonction TS exportée | Spécifique Jambe 1 (Démo · Gelée) | `web/src/app/famille/tampon/famille-formulaire.ts` | (geste: Geste) |
| `PF-J1A-1828` | `texteDuCode` | Fonction TS exportée | Spécifique Jambe 1 (Démo · Gelée) | `web/src/app/famille/tampon/famille-textes.ts` | (famille: FamilleDeCodes, code: string ¦ null ¦ undefined) |
| `PF-J1A-1829` | `titreDe` | Fonction TS exportée | Spécifique Jambe 1 (Démo · Gelée) | `web/src/app/famille/tampon/famille-jours.ts` | (vue: VueDuCalendrier, jour: string) |
| `PF-J1A-1830` | `tuilesDeLaPoche` | Fonction TS exportée | Spécifique Jambe 1 (Démo · Gelée) | `web/src/app/famille/tampon/famille-tuiles.ts` | Pour qui ne voit pas le budget : son argent de poche, ce qu'il en a dépensé et ce qu'il lui reste. |
| `PF-J1A-1831` | `tuilesDesMouvements` | Fonction TS exportée | Spécifique Jambe 1 (Démo · Gelée) | `web/src/app/famille/tampon/famille-tuiles.ts` | Le registre d'un cycle : ce qui est arrivé, ce qui est parti, ce qu'il en reste ; dessous, ce qui doit encore bouger. |
| `PF-J1A-1832` | `tuilesDesPlafonds` | Fonction TS exportée | Spécifique Jambe 1 (Démo · Gelée) | `web/src/app/famille/tampon/famille-tuiles.ts` | Les plafonds d'un cycle : ce qui est dépensé, ce qui va l'être, ce qui reste, et les postes qui demandent de l'attention. |
| `PF-J1A-1833` | `tuilesDesProjets` | Fonction TS exportée | Spécifique Jambe 1 (Démo · Gelée) | `web/src/app/famille/tampon/famille-tuiles.ts` | (s: SyntheseProjets) |
| `PF-J1A-1834` | `tuilesDuCycle` | Fonction TS exportée | Spécifique Jambe 1 (Démo · Gelée) | `web/src/app/famille/tampon/famille-tuiles.ts` | Les trois chiffres d'un cycle : ce qui entre, ce qui sort, ce qui doit rester. |
| `PF-J1A-1835` | `tuilesDuMoisType` | Fonction TS exportée | Spécifique Jambe 1 (Démo · Gelée) | `web/src/app/famille/tampon/famille-tuiles.ts` | Un mois type : ce qui rentre, ce qui sort et ce qu'il en reste, en moyenne. |
| `PF-J1A-1836` | `voisinesDe` | Fonction TS exportée | Spécifique Jambe 1 (Démo · Gelée) | `web/src/app/famille/famille-parcours.ts` | Les pages voisines dans l'ordre du menu, d'une rubrique à l'autre ; une fiche garde la place de sa page. |
| `PF-J1A-1837` | `ActifFamille` | Interface / Contrat TS | Spécifique Jambe 1 (Démo · Gelée) | `web/src/app/famille/tampon/famille-modeles.ts` | — |
| `PF-J1A-1838` | `ActionDeProjet` | Interface / Contrat TS | Spécifique Jambe 1 (Démo · Gelée) | `web/src/app/famille/tampon/famille-modeles.ts` | Ce qu'il y a de plus utile à faire dans un projet : le nombre de cas, puis le plus pressant. |
| `PF-J1A-1839` | `ActionVue` | Interface / Contrat TS | Spécifique Jambe 1 (Démo · Gelée) | `web/src/app/famille/tampon/projets-actions.ts` | Une action prête à montrer : 'titre' nomme le geste et son objet, 'verbe' seul suffit quand l'objet se lit déjà à côté. |
| `PF-J1A-1840` | `Alerte` | Interface / Contrat TS | Spécifique Jambe 1 (Démo · Gelée) | `web/src/app/famille/tampon/famille-modeles.ts` | — |
| `PF-J1A-1841` | `AnnonceFamille` | Interface / Contrat TS | Spécifique Jambe 1 (Démo · Gelée) | `web/src/app/famille/tampon/famille-gestes.ts` | Le résultat affiché en bas de l'écran ; 'annuler' propose de revenir en arrière. |
| `PF-J1A-1842` | `ApercuEpargne` | Interface / Contrat TS | Spécifique Jambe 1 (Démo · Gelée) | `web/src/app/famille/tampon/famille-modeles.ts` | — |
| `PF-J1A-1843` | `ApercuMouvement` | Interface / Contrat TS | Spécifique Jambe 1 (Démo · Gelée) | `web/src/app/famille/tampon/famille-modeles.ts` | — |
| `PF-J1A-1844` | `ApercuObjectif` | Interface / Contrat TS | Spécifique Jambe 1 (Démo · Gelée) | `web/src/app/famille/tampon/famille-modeles.ts` | Le rythme que demanderait un objectif, à côté de ce que la famille met de côté d'habitude. |
| `PF-J1A-1845` | `ApercuPhoto` | Interface / Contrat TS | Spécifique Jambe 1 (Démo · Gelée) | `web/src/app/famille/tampon/famille-modeles.ts` | — |
| `PF-J1A-1846` | `ApercuSujet` | Interface / Contrat TS | Spécifique Jambe 1 (Démo · Gelée) | `web/src/app/famille/tampon/famille-modeles.ts` | — |
| `PF-J1A-1847` | `ArgentDePoche` | Interface / Contrat TS | Spécifique Jambe 1 (Démo · Gelée) | `web/src/app/famille/tampon/famille-modeles.ts` | — |
| `PF-J1A-1848` | `Attente` | Interface / Contrat TS | Spécifique Jambe 1 (Démo · Gelée) | `web/src/app/famille/tampon/famille-modeles.ts` | — |
| `PF-J1A-1849` | `AvecVisage` | Interface / Contrat TS | Spécifique Jambe 1 (Démo · Gelée) | `web/src/app/famille/tampon/famille-modeles.ts` | Le visage d'un membre : sa couleur, et l'emblème qu'il a choisi. |
| `PF-J1A-1850` | `Avis` | Interface / Contrat TS | Spécifique Jambe 1 (Démo · Gelée) | `web/src/app/famille/tampon/famille-modeles.ts` | — |
| `PF-J1A-1851` | `AxesMouvement` | Interface / Contrat TS | Spécifique Jambe 1 (Démo · Gelée) | `web/src/app/famille/tampon/famille-modeles.ts` | ---------- aperçus ---------- |
| `PF-J1A-1852` | `BilanAnnee` | Interface / Contrat TS | Spécifique Jambe 1 (Démo · Gelée) | `web/src/app/famille/tampon/famille-modeles.ts` | — |
| `PF-J1A-1853` | `BilanCycle` | Interface / Contrat TS | Spécifique Jambe 1 (Démo · Gelée) | `web/src/app/famille/tampon/famille-modeles.ts` | — |
| `PF-J1A-1854` | `BudgetType` | Interface / Contrat TS | Spécifique Jambe 1 (Démo · Gelée) | `web/src/app/famille/tampon/famille-modeles.ts` | Le budget type : ce que les échéances régulières font entrer et sortir en moyenne chaque mois. |
| `PF-J1A-1855` | `Champ` | Interface / Contrat TS | Spécifique Jambe 1 (Démo · Gelée) | `web/src/app/famille/tampon/famille-formulaire.ts` | — |
| `PF-J1A-1856` | `Charge` | Interface / Contrat TS | Spécifique Jambe 1 (Démo · Gelée) | `web/src/app/famille/tampon/famille-modeles.ts` | Ce que chacun porte : ses tâches encore à faire, les réponses qu'on attend de lui, et sa première tâche. |
| `PF-J1A-1857` | `ChiffresLot` | Interface / Contrat TS | Spécifique Jambe 1 (Démo · Gelée) | `web/src/app/famille/tampon/famille-modeles.ts` | — |
| `PF-J1A-1858` | `ChiffresObjectif` | Interface / Contrat TS | Spécifique Jambe 1 (Démo · Gelée) | `web/src/app/famille/tampon/famille-modeles.ts` | — |
| `PF-J1A-1859` | `ChiffresPoste` | Interface / Contrat TS | Spécifique Jambe 1 (Démo · Gelée) | `web/src/app/famille/tampon/famille-modeles.ts` | — |
| `PF-J1A-1860` | `ChiffresProjet` | Interface / Contrat TS | Spécifique Jambe 1 (Démo · Gelée) | `web/src/app/famille/tampon/famille-modeles.ts` | Où en est un projet. Sans le budget complet, le serveur rend vides ses montants, sa part consommée et son niveau. |
| `PF-J1A-1861` | `Choix` | Interface / Contrat TS | Spécifique Jambe 1 (Démo · Gelée) | `web/src/app/famille/tampon/famille-modeles.ts` | — |
| `PF-J1A-1862` | `ChoixDeChamp` | Interface / Contrat TS | Spécifique Jambe 1 (Démo · Gelée) | `web/src/app/famille/tampon/famille-formulaire.ts` | Un choix possible. Avec un 'signe', la fenêtre montre des boutons dessinés : un visage quand il a une 'couleur', sinon un emblème. Ave… |
| `PF-J1A-1863` | `ChoixDuMouvement` | Interface / Contrat TS | Spécifique Jambe 1 (Démo · Gelée) | `web/src/app/famille/tampon/gestes/gestes-mouvements.ts` | — |
| `PF-J1A-1864` | `Colonne` | Interface / Contrat TS | Spécifique Jambe 1 (Démo · Gelée) | `web/src/app/famille/tampon/relais-projets.ts` | Une colonne d'un tableau par statut : le statut, sa teinte et les objets qui s'y trouvent. |
| `PF-J1A-1865` | `Comparaison` | Interface / Contrat TS | Spécifique Jambe 1 (Démo · Gelée) | `web/src/app/famille/tampon/famille-modeles.ts` | — |
| `PF-J1A-1866` | `CompteMembre` | Interface / Contrat TS | Spécifique Jambe 1 (Démo · Gelée) | `web/src/app/famille/tampon/famille-modeles.ts` | — |
| `PF-J1A-1867` | `Compteur` | Interface / Contrat TS | Spécifique Jambe 1 (Démo · Gelée) | `web/src/app/famille/composants/famille-compteurs.ts` | Un groupe compté : son nom, combien il y en a, et la pastille de son statut ou le ton d'un retard. |
| `PF-J1A-1868` | `Conseil` | Interface / Contrat TS | Spécifique Jambe 1 (Démo · Gelée) | `web/src/app/famille/tampon/famille-modeles.ts` | — |
| `PF-J1A-1869` | `Cycle` | Interface / Contrat TS | Spécifique Jambe 1 (Démo · Gelée) | `web/src/app/famille/tampon/famille-modeles.ts` | Un cycle. Hors budget complet, seuls ses dates et son solde prévu sont rendus. |
| `PF-J1A-1870` | `CycleAClore` | Interface / Contrat TS | Spécifique Jambe 1 (Démo · Gelée) | `web/src/app/famille/tampon/famille-modeles.ts` | Le prochain cycle à clore, et les points qu'il lui reste à régler. |
| `PF-J1A-1871` | `CyclePropose` | Interface / Contrat TS | Spécifique Jambe 1 (Démo · Gelée) | `web/src/app/famille/tampon/famille-modeles.ts` | — |
| `PF-J1A-1872` | `Depassement` | Interface / Contrat TS | Spécifique Jambe 1 (Démo · Gelée) | `web/src/app/famille/tampon/famille-modeles.ts` | — |
| `PF-J1A-1873` | `Deplacement` | Interface / Contrat TS | Spécifique Jambe 1 (Démo · Gelée) | `web/src/app/famille/composants/famille-statuts.ts` | — |
| `PF-J1A-1874` | `DetailActifsFamille` | Interface / Contrat TS | Spécifique Jambe 1 (Démo · Gelée) | `web/src/app/famille/tampon/famille-modeles.ts` | — |
| `PF-J1A-1875` | `DetailDuCycle` | Interface / Contrat TS | Spécifique Jambe 1 (Démo · Gelée) | `web/src/app/famille/tampon/famille-modeles.ts` | De quoi un cycle est fait, et ce que la famille y a fait ensemble. |
| `PF-J1A-1876` | `Droits` | Interface / Contrat TS | Spécifique Jambe 1 (Démo · Gelée) | `web/src/app/famille/tampon/famille-modeles.ts` | — |
| `PF-J1A-1877` | `DuProjet` | Interface / Contrat TS | Spécifique Jambe 1 (Démo · Gelée) | `web/src/app/famille/tampon/famille-modeles.ts` | — |
| `PF-J1A-1878` | `Ecarte` | Interface / Contrat TS | Spécifique Jambe 1 (Démo · Gelée) | `web/src/app/famille/tampon/famille-modeles.ts` | — |
| `PF-J1A-1879` | `Ecriture` | Interface / Contrat TS | Spécifique Jambe 1 (Démo · Gelée) | `web/src/app/famille/tampon/famille-modeles.ts` | — |
| `PF-J1A-1880` | `Effets` | Interface / Contrat TS | Spécifique Jambe 1 (Démo · Gelée) | `web/src/app/famille/tampon/famille-formulaire.ts` | — |
| `PF-J1A-1881` | `EffortDuCycle` | Interface / Contrat TS | Spécifique Jambe 1 (Démo · Gelée) | `web/src/app/famille/tampon/famille-modeles.ts` | — |
| `PF-J1A-1882` | `EpargneVisee` | Interface / Contrat TS | Spécifique Jambe 1 (Démo · Gelée) | `web/src/app/famille/tampon/famille-modeles.ts` | — |
| `PF-J1A-1883` | `Equilibre` | Interface / Contrat TS | Spécifique Jambe 1 (Démo · Gelée) | `web/src/app/famille/tampon/famille-modeles.ts` | Un virement qui remet les comptes d'équerre ; 'null' d'un côté désigne le pot commun. |
| `PF-J1A-1884` | `EssaiObjectif` | Interface / Contrat TS | Spécifique Jambe 1 (Démo · Gelée) | `web/src/app/famille/tampon/famille-modeles.ts` | « Et si on mettait 50 € de plus par cycle ? » : quand l'objectif serait réuni. |
| `PF-J1A-1885` | `EtalementProjet` | Interface / Contrat TS | Spécifique Jambe 1 (Démo · Gelée) | `web/src/app/famille/tampon/famille-modeles.ts` | — |
| `PF-J1A-1886` | `EtapeDeCloture` | Interface / Contrat TS | Spécifique Jambe 1 (Démo · Gelée) | `web/src/app/famille/tampon/famille-modeles.ts` | Une étape de la clôture : son état et le nombre de points qu'elle attend. |
| `PF-J1A-1887` | `EtapeDeSaisie` | Interface / Contrat TS | Spécifique Jambe 1 (Démo · Gelée) | `web/src/app/famille/tampon/famille-formulaire.ts` | — |
| `PF-J1A-1888` | `EtapeDuMois` | Interface / Contrat TS | Spécifique Jambe 1 (Démo · Gelée) | `web/src/app/famille/tampon/famille-modeles.ts` | Une étape du mois : où elle en est, pourquoi, et l'objet qu'elle désigne s'il y en a un. |
| `PF-J1A-1889` | `EtapePatrimoine` | Interface / Contrat TS | Spécifique Jambe 1 (Démo · Gelée) | `web/src/app/famille/tampon/famille-modeles.ts` | L'épargne à la fin d'un cycle ; 'hauteur' est celle de sa barre, en %. |
| `PF-J1A-1890` | `EtapeVue` | Interface / Contrat TS | Spécifique Jambe 1 (Démo · Gelée) | `web/src/app/famille/tampon/famille-etapes.ts` | — |
| `PF-J1A-1891` | `EtatDePlafond` | Interface / Contrat TS | Spécifique Jambe 1 (Démo · Gelée) | `web/src/app/famille/tampon/famille-plafonds.ts` | Où en est un poste : la couleur, un mot pour qui voit les montants, une phrase simple pour qui ne les voit pas. |
| `PF-J1A-1892` | `EtatDuSujet` | Interface / Contrat TS | Spécifique Jambe 1 (Démo · Gelée) | `web/src/app/famille/tampon/votes-mots.ts` | — |
| `PF-J1A-1893` | `Evenement` | Interface / Contrat TS | Spécifique Jambe 1 (Démo · Gelée) | `web/src/app/famille/tampon/famille-modeles.ts` | — |
| `PF-J1A-1894` | `EvenementVue` | Interface / Contrat TS | Spécifique Jambe 1 (Démo · Gelée) | `web/src/app/famille/tampon/relais-calendrier.ts` | Un événement prêt à montrer : son nom, sa famille, son pictogramme, et la page qui le gère. |
| `PF-J1A-1895` | `Explication` | Interface / Contrat TS | Spécifique Jambe 1 (Démo · Gelée) | `web/src/app/famille/tampon/famille-modeles.ts` | — |
| `PF-J1A-1896` | `FamilleFiche` | Interface / Contrat TS | Spécifique Jambe 1 (Démo · Gelée) | `web/src/app/famille/famille-types.ts` | Une fiche ouverte depuis une page du menu. |
| `PF-J1A-1897` | `FamillePage` | Interface / Contrat TS | Spécifique Jambe 1 (Démo · Gelée) | `web/src/app/famille/famille-types.ts` | Une adresse de Budget Famille. Les libellés sont des clés de texte (contenus/famille/textes-du-site.json). |
| `PF-J1A-1898` | `FamilleRubrique` | Interface / Contrat TS | Spécifique Jambe 1 (Démo · Gelée) | `web/src/app/famille/famille-types.ts` | Une rubrique du menu : ses pages forment les onglets du cadre. |
| `PF-J1A-1899` | `Foyer` | Interface / Contrat TS | Spécifique Jambe 1 (Démo · Gelée) | `web/src/app/famille/tampon/famille-modeles.ts` | — |
| `PF-J1A-1900` | `Geste` | Interface / Contrat TS | Spécifique Jambe 1 (Démo · Gelée) | `web/src/app/famille/tampon/famille-formulaire.ts` | — |
| `PF-J1A-1901` | `Groupe` | Interface / Contrat TS | Spécifique Jambe 1 (Démo · Gelée) | `web/src/app/famille/tampon/famille-modeles.ts` | Des tâches ou des projets comptés par la base : l'ensemble, ou un groupe (statut, échéance, personne, lot, projet, jour). Les montants… |
| `PF-J1A-1902` | `GroupeDeMouvements` | Interface / Contrat TS | Spécifique Jambe 1 (Démo · Gelée) | `web/src/app/famille/tampon/famille-modeles.ts` | Des mouvements réunis, leurs identifiants dans l'ordre où on les lit. 'chiffres' manque quand la base n'a pas exactement ce total. |
| `PF-J1A-1903` | `GroupeDeTaches` | Interface / Contrat TS | Spécifique Jambe 1 (Démo · Gelée) | `web/src/app/famille/tampon/relais-taches.ts` | Un groupe de tâches ; 'total' porte ses sous-totaux de la base, sauf quand un filtre ne montre qu'une partie du groupe. |
| `PF-J1A-1904` | `Jalon` | Interface / Contrat TS | Spécifique Jambe 1 (Démo · Gelée) | `web/src/app/famille/tampon/famille-modeles.ts` | — |
| `PF-J1A-1905` | `JourDuCalendrier` | Interface / Contrat TS | Spécifique Jambe 1 (Démo · Gelée) | `web/src/app/famille/tampon/relais-calendrier.ts` | — |
| `PF-J1A-1906` | `JourDuProgramme` | Interface / Contrat TS | Spécifique Jambe 1 (Démo · Gelée) | `web/src/app/famille/tampon/relais-projets.ts` | Un jour du programme : ses étapes, ce qui se paie ce jour-là, et ses sous-totaux de la base. 'jour' est vide tant qu'aucune date n'est… |
| `PF-J1A-1907` | `LectureBilans` | Interface / Contrat TS | Spécifique Jambe 1 (Démo · Gelée) | `web/src/app/famille/tampon/famille-modeles.ts` | — |
| `PF-J1A-1908` | `LectureBudget` | Interface / Contrat TS | Spécifique Jambe 1 (Démo · Gelée) | `web/src/app/famille/tampon/famille-modeles.ts` | — |
| `PF-J1A-1909` | `LectureCalendrier` | Interface / Contrat TS | Spécifique Jambe 1 (Démo · Gelée) | `web/src/app/famille/tampon/famille-modeles.ts` | — |
| `PF-J1A-1910` | `LectureCloture` | Interface / Contrat TS | Spécifique Jambe 1 (Démo · Gelée) | `web/src/app/famille/tampon/famille-modeles.ts` | — |
| `PF-J1A-1911` | `LectureCockpit` | Interface / Contrat TS | Spécifique Jambe 1 (Démo · Gelée) | `web/src/app/famille/tampon/famille-modeles.ts` | — |
| `PF-J1A-1912` | `LectureFiche` | Interface / Contrat TS | Spécifique Jambe 1 (Démo · Gelée) | `web/src/app/famille/tampon/famille-modeles.ts` | — |
| `PF-J1A-1913` | `LectureFoyer` | Interface / Contrat TS | Spécifique Jambe 1 (Démo · Gelée) | `web/src/app/famille/tampon/famille-modeles.ts` | — |
| `PF-J1A-1914` | `LectureJalons` | Interface / Contrat TS | Spécifique Jambe 1 (Démo · Gelée) | `web/src/app/famille/tampon/famille-modeles.ts` | — |
| `PF-J1A-1915` | `LectureMembres` | Interface / Contrat TS | Spécifique Jambe 1 (Démo · Gelée) | `web/src/app/famille/tampon/famille-modeles.ts` | — |
| `PF-J1A-1916` | `LectureMouvements` | Interface / Contrat TS | Spécifique Jambe 1 (Démo · Gelée) | `web/src/app/famille/tampon/famille-modeles.ts` | — |
| `PF-J1A-1917` | `LecturePatrimoine` | Interface / Contrat TS | Spécifique Jambe 1 (Démo · Gelée) | `web/src/app/famille/tampon/famille-modeles.ts` | — |
| `PF-J1A-1918` | `LectureProjet` | Interface / Contrat TS | Spécifique Jambe 1 (Démo · Gelée) | `web/src/app/famille/tampon/famille-modeles.ts` | — |
| `PF-J1A-1919` | `LectureProjets` | Interface / Contrat TS | Spécifique Jambe 1 (Démo · Gelée) | `web/src/app/famille/tampon/famille-modeles.ts` | — |
| `PF-J1A-1920` | `LectureRecapitulatif` | Interface / Contrat TS | Spécifique Jambe 1 (Démo · Gelée) | `web/src/app/famille/tampon/famille-modeles.ts` | — |
| `PF-J1A-1921` | `LecturesFamille` | Interface / Contrat TS | Spécifique Jambe 1 (Démo · Gelée) | `web/src/app/famille/tampon/famille-modeles.ts` | Chaque lecture et ce qu'elle rend. |
| `PF-J1A-1922` | `LectureSujets` | Interface / Contrat TS | Spécifique Jambe 1 (Démo · Gelée) | `web/src/app/famille/tampon/famille-modeles.ts` | — |
| `PF-J1A-1923` | `LienFamille` | Interface / Contrat TS | Spécifique Jambe 1 (Démo · Gelée) | `web/src/app/famille/famille-parcours.ts` | Où ouvrir un fait du foyer : la page qui le gère, et ce qu'elle doit montrer. |
| `PF-J1A-1924` | `LigneComparee` | Interface / Contrat TS | Spécifique Jambe 1 (Démo · Gelée) | `web/src/app/famille/tampon/famille-modeles.ts` | — |
| `PF-J1A-1925` | `LigneDArgent` | Interface / Contrat TS | Spécifique Jambe 1 (Démo · Gelée) | `web/src/app/famille/tampon/famille-tuiles.ts` | Une part de l'argent d'un projet, avec ce qu'elle veut dire. |
| `PF-J1A-1926` | `LigneDeResume` | Interface / Contrat TS | Spécifique Jambe 1 (Démo · Gelée) | `web/src/app/famille/tampon/famille-formulaire.ts` | Une ligne du résumé montré à côté de la saisie : ce qu'on est en train de décider, en mots. |
| `PF-J1A-1927` | `LigneEffet` | Interface / Contrat TS | Spécifique Jambe 1 (Démo · Gelée) | `web/src/app/famille/tampon/famille-formulaire.ts` | Une ligne d'un aperçu : son texte et le même chiffre de la base, avant et après le geste. |
| `PF-J1A-1928` | `Lot` | Interface / Contrat TS | Spécifique Jambe 1 (Démo · Gelée) | `web/src/app/famille/tampon/famille-modeles.ts` | — |
| `PF-J1A-1929` | `Membre` | Interface / Contrat TS | Spécifique Jambe 1 (Démo · Gelée) | `web/src/app/famille/tampon/famille-modeles.ts` | — |
| `PF-J1A-1930` | `MembreVue` | Interface / Contrat TS | Spécifique Jambe 1 (Démo · Gelée) | `web/src/app/famille/tampon/relais-foyer.ts` | Un membre et ses comptes du cycle : ce qu'il doit, ce qu'on lui doit. |
| `PF-J1A-1931` | `MoisDuCalendrier` | Interface / Contrat TS | Spécifique Jambe 1 (Démo · Gelée) | `web/src/app/famille/tampon/relais-calendrier.ts` | 'avant' : un mois antérieur au début du suivi, dont il n'y a rien à dire. |
| `PF-J1A-1932` | `Mouvement` | Interface / Contrat TS | Spécifique Jambe 1 (Démo · Gelée) | `web/src/app/famille/tampon/famille-modeles.ts` | — |
| `PF-J1A-1933` | `MouvementEpargne` | Interface / Contrat TS | Spécifique Jambe 1 (Démo · Gelée) | `web/src/app/famille/tampon/famille-modeles.ts` | Ce qui entre dans l'épargne, ce qui en sort, ou ce qui s'y range sur un objectif. |
| `PF-J1A-1934` | `NatureDuCycle` | Interface / Contrat TS | Spécifique Jambe 1 (Démo · Gelée) | `web/src/app/famille/tampon/famille-modeles.ts` | — |
| `PF-J1A-1935` | `Nomme` | Interface / Contrat TS | Spécifique Jambe 1 (Démo · Gelée) | `web/src/app/famille/tampon/famille-modeles.ts` | — |
| `PF-J1A-1936` | `Objectif` | Interface / Contrat TS | Spécifique Jambe 1 (Démo · Gelée) | `web/src/app/famille/tampon/famille-modeles.ts` | — |
| `PF-J1A-1937` | `ObjectifDuCycle` | Interface / Contrat TS | Spécifique Jambe 1 (Démo · Gelée) | `web/src/app/famille/tampon/famille-modeles.ts` | — |
| `PF-J1A-1938` | `ObjectifsVises` | Interface / Contrat TS | Spécifique Jambe 1 (Démo · Gelée) | `web/src/app/famille/tampon/famille-modeles.ts` | Tous les objectifs ensemble : combien dans chaque état, ce qu'ils visent, ce qu'ils ont, et le prochain à se remplir. |
| `PF-J1A-1939` | `Option` | Interface / Contrat TS | Spécifique Jambe 1 (Démo · Gelée) | `web/src/app/famille/tampon/famille-modeles.ts` | — |
| `PF-J1A-1940` | `PartDepensee` | Interface / Contrat TS | Spécifique Jambe 1 (Démo · Gelée) | `web/src/app/famille/tampon/relais-argent.ts` | Une part des dépenses avec les lignes qui la font. |
| `PF-J1A-1941` | `PartDeRepartition` | Interface / Contrat TS | Spécifique Jambe 1 (Démo · Gelée) | `web/src/app/famille/tampon/famille-tuiles.ts` | Une part d'un tout : son nom, son montant venu de la base et sa teinte. 'part' (en %) ne s'affiche que si la base la donne. |
| `PF-J1A-1942` | `PartDuCycle` | Interface / Contrat TS | Spécifique Jambe 1 (Démo · Gelée) | `web/src/app/famille/tampon/famille-modeles.ts` | Une part des dépenses du cycle, à côté du cycle d'avant. |
| `PF-J1A-1943` | `PartDuPoste` | Interface / Contrat TS | Spécifique Jambe 1 (Démo · Gelée) | `web/src/app/famille/tampon/famille-modeles.ts` | Ce qu'une personne (ou le pot commun, 'null') paie dans un poste. |
| `PF-J1A-1944` | `PartMembre` | Interface / Contrat TS | Spécifique Jambe 1 (Démo · Gelée) | `web/src/app/famille/tampon/famille-modeles.ts` | — |
| `PF-J1A-1945` | `Patrimoine` | Interface / Contrat TS | Spécifique Jambe 1 (Démo · Gelée) | `web/src/app/famille/tampon/famille-modeles.ts` | — |
| `PF-J1A-1946` | `Periode` | Interface / Contrat TS | Spécifique Jambe 1 (Démo · Gelée) | `web/src/app/famille/tampon/famille-jours.ts` | — |
| `PF-J1A-1947` | `PeriodeDuProgramme` | Interface / Contrat TS | Spécifique Jambe 1 (Démo · Gelée) | `web/src/app/famille/tampon/relais-projets.ts` | Un moment du programme : ce qui est derrière nous, les préparatifs, les jours du projet, la suite, puis ce qui n'a pas encore de date. |
| `PF-J1A-1948` | `PeriodeTotalisee` | Interface / Contrat TS | Spécifique Jambe 1 (Démo · Gelée) | `web/src/app/famille/tampon/famille-modeles.ts` | Ce qui entre et ce qui sort un jour, une semaine, un mois ou une année ; rendu avec le budget complet. |
| `PF-J1A-1949` | `Photo` | Interface / Contrat TS | Spécifique Jambe 1 (Démo · Gelée) | `web/src/app/famille/tampon/famille-modeles.ts` | — |
| `PF-J1A-1950` | `Piece` | Interface / Contrat TS | Spécifique Jambe 1 (Démo · Gelée) | `web/src/app/famille/tampon/famille-modeles.ts` | — |
| `PF-J1A-1951` | `PointFort` | Interface / Contrat TS | Spécifique Jambe 1 (Démo · Gelée) | `web/src/app/famille/tampon/bilans-mots.ts` | — |
| `PF-J1A-1952` | `Portrait` | Interface / Contrat TS | Spécifique Jambe 1 (Démo · Gelée) | `web/src/app/famille/tampon/famille-portraits.ts` | De quoi dessiner une personne ; 'couleur' vaut 'null' pour le pot commun ou quelqu'un qui a quitté le foyer. |
| `PF-J1A-1953` | `Poste` | Interface / Contrat TS | Spécifique Jambe 1 (Démo · Gelée) | `web/src/app/famille/tampon/famille-modeles.ts` | — |
| `PF-J1A-1954` | `PosteAuChoix` | Interface / Contrat TS | Spécifique Jambe 1 (Démo · Gelée) | `web/src/app/famille/tampon/famille-modeles.ts` | — |
| `PF-J1A-1955` | `PosteDuBilan` | Interface / Contrat TS | Spécifique Jambe 1 (Démo · Gelée) | `web/src/app/famille/tampon/famille-modeles.ts` | — |
| `PF-J1A-1956` | `PremierPas` | Interface / Contrat TS | Spécifique Jambe 1 (Démo · Gelée) | `web/src/app/famille/tampon/famille-modeles.ts` | — |
| `PF-J1A-1957` | `PrioriteDeLaCloture` | Interface / Contrat TS | Spécifique Jambe 1 (Démo · Gelée) | `web/src/app/famille/tampon/epargne-priorites.ts` | Clôture : ce que fait le bouton de la priorité. |
| `PF-J1A-1958` | `PrioriteDePage` | Interface / Contrat TS | Spécifique Jambe 1 (Démo · Gelée) | `web/src/app/famille/tampon/epargne-priorites.ts` | Le bloc « Priorité » d'une page : un lien vers la page qui règle le point, ou une action à faire ici. |
| `PF-J1A-1959` | `PrioriteDesObjectifs` | Interface / Contrat TS | Spécifique Jambe 1 (Démo · Gelée) | `web/src/app/famille/tampon/epargne-priorites.ts` | Ce que le bouton de la priorité fait sur la page Objectifs, et pour lequel. |
| `PF-J1A-1960` | `PrioriteDuCycle` | Interface / Contrat TS | Spécifique Jambe 1 (Démo · Gelée) | `web/src/app/famille/tampon/famille-modeles.ts` | Ce qui presse dans le cycle : le plus ancien retard, le plus gros dépassement, le prochain règlement. |
| `PF-J1A-1961` | `PrioriteDuFoyer` | Interface / Contrat TS | Spécifique Jambe 1 (Démo · Gelée) | `web/src/app/famille/tampon/famille-accueil.ts` | Ce qui presse le plus dans le foyer, prêt à afficher. |
| `PF-J1A-1962` | `Projet` | Interface / Contrat TS | Spécifique Jambe 1 (Démo · Gelée) | `web/src/app/famille/tampon/famille-modeles.ts` | — |
| `PF-J1A-1963` | `ProjetAuChoix` | Interface / Contrat TS | Spécifique Jambe 1 (Démo · Gelée) | `web/src/app/famille/tampon/famille-modeles.ts` | — |
| `PF-J1A-1964` | `ProjetDeLaTache` | Interface / Contrat TS | Spécifique Jambe 1 (Démo · Gelée) | `web/src/app/famille/tampon/relais-taches.ts` | Ce qu'il faut du projet d'une tâche pour la modifier : ses lots et son équipe. |
| `PF-J1A-1965` | `ProjetDuCycle` | Interface / Contrat TS | Spécifique Jambe 1 (Démo · Gelée) | `web/src/app/famille/tampon/famille-modeles.ts` | — |
| `PF-J1A-1966` | `ProjetOuvert` | Interface / Contrat TS | Spécifique Jambe 1 (Démo · Gelée) | `web/src/app/famille/tampon/famille-modeles.ts` | Un projet où ajouter une tâche ou un vote : ses lots ouverts, et si la personne y participe. |
| `PF-J1A-1967` | `ProjetReserve` | Interface / Contrat TS | Spécifique Jambe 1 (Démo · Gelée) | `web/src/app/famille/tampon/famille-modeles.ts` | — |
| `PF-J1A-1968` | `Reglements` | Interface / Contrat TS | Spécifique Jambe 1 (Démo · Gelée) | `web/src/app/famille/tampon/famille-modeles.ts` | Ce qui n'est encore ni payé ni reçu dans le cycle, retards compris. |
| `PF-J1A-1969` | `Regroupement` | Interface / Contrat TS | Spécifique Jambe 1 (Démo · Gelée) | `web/src/app/famille/tampon/famille-modeles.ts` | Un total de la base : celui d'un cycle, d'un jour, d'un poste, d'une personne ou d'un projet ('cle' vide : sans poste, pot commun, hor… |
| `PF-J1A-1970` | `Repere` | Interface / Contrat TS | Spécifique Jambe 1 (Démo · Gelée) | `web/src/app/famille/tampon/famille-tuiles.ts` | Un chiffre de l'accueil : 'titre' et 'aide' sont des clés de texte ; l'aide s'ouvre au point d'interrogation. |
| `PF-J1A-1971` | `ResultatDeVote` | Interface / Contrat TS | Spécifique Jambe 1 (Démo · Gelée) | `web/src/app/famille/tampon/famille-modeles.ts` | Ce qu'une décision a produit : les propositions retenues, leurs tâches et ce qu'elles coûtent. |
| `PF-J1A-1972` | `Serie` | Interface / Contrat TS | Spécifique Jambe 1 (Démo · Gelée) | `web/src/app/famille/tampon/famille-modeles.ts` | — |
| `PF-J1A-1973` | `SimulationPatrimoine` | Interface / Contrat TS | Spécifique Jambe 1 (Démo · Gelée) | `web/src/app/famille/tampon/famille-modeles.ts` | — |
| `PF-J1A-1974` | `SourceDuProjet` | Interface / Contrat TS | Spécifique Jambe 1 (Démo · Gelée) | `web/src/app/famille/tampon/famille-tuiles.ts` | D'où vient l'argent d'un projet : ce que chaque source apporte, ce qu'elle a déjà payé et ce qui lui reste. La cagnotte se remplit à m… |
| `PF-J1A-1975` | `SuiviCycle` | Interface / Contrat TS | Spécifique Jambe 1 (Démo · Gelée) | `web/src/app/famille/tampon/famille-modeles.ts` | Un cycle vécu : ses points réglés, ce qu'il garde, ce qu'il met de côté, et ce que vaut l'épargne à sa fin. |
| `PF-J1A-1976` | `SuiviObjectif` | Interface / Contrat TS | Spécifique Jambe 1 (Démo · Gelée) | `web/src/app/famille/tampon/famille-modeles.ts` | Où en est un objectif : l'état que la base lui donne, sa raison, et le rythme tenu face à celui qu'il faudrait. |
| `PF-J1A-1977` | `Sujet` | Interface / Contrat TS | Spécifique Jambe 1 (Démo · Gelée) | `web/src/app/famille/tampon/famille-modeles.ts` | — |
| `PF-J1A-1978` | `SyntheseProjets` | Interface / Contrat TS | Spécifique Jambe 1 (Démo · Gelée) | `web/src/app/famille/tampon/famille-modeles.ts` | — |
| `PF-J1A-1979` | `Tache` | Interface / Contrat TS | Spécifique Jambe 1 (Démo · Gelée) | `web/src/app/famille/tampon/famille-modeles.ts` | — |
| `PF-J1A-1980` | `TauxActifFamille` | Interface / Contrat TS | Spécifique Jambe 1 (Démo · Gelée) | `web/src/app/famille/tampon/famille-modeles.ts` | — |
| `PF-J1A-1981` | `TempsDuConseil` | Interface / Contrat TS | Spécifique Jambe 1 (Démo · Gelée) | `web/src/app/famille/tampon/famille-modeles.ts` | Le conseil de famille : ce qu'on a retenu du dernier ; puis, pour chaque temps du prochain, qui le présente, qui le remplace et combie… |
| `PF-J1A-1982` | `TempsVu` | Interface / Contrat TS | Spécifique Jambe 1 (Démo · Gelée) | `web/src/app/famille/tampon/famille-conseil.ts` | Un temps du conseil, prêt à afficher. 'qui' : la personne présente qui le présente ; 'null' quand aucune ne le peut. |
| `PF-J1A-1983` | `TotalPlafonds` | Interface / Contrat TS | Spécifique Jambe 1 (Démo · Gelée) | `web/src/app/famille/tampon/famille-modeles.ts` | Les plafonds du cycle pris ensemble : combien de postes suivis, combien dépassés, ce qu'ils permettent et consomment. |
| `PF-J1A-1984` | `ValeurDeListe` | Interface / Contrat TS | Spécifique Jambe 1 (Démo · Gelée) | `web/src/app/famille/tampon/famille-modeles.ts` | — |
| `PF-J1A-1985` | `Verification` | Interface / Contrat TS | Spécifique Jambe 1 (Démo · Gelée) | `web/src/app/famille/tampon/famille-modeles.ts` | — |
| `PF-J1A-1986` | `VisePlace` | Interface / Contrat TS | Spécifique Jambe 1 (Démo · Gelée) | `web/src/app/famille/tampon/famille-modeles.ts` | L'épargne visée d'un cycle, ce qui a été placé sur les objectifs et ce qui a été mis de côté en tout. |
| `PF-J1A-1987` | `VoteOuvert` | Interface / Contrat TS | Spécifique Jambe 1 (Démo · Gelée) | `web/src/app/famille/tampon/famille-modeles.ts` | — |
| `PF-J1A-1988` | `VoteVu` | Interface / Contrat TS | Spécifique Jambe 1 (Démo · Gelée) | `web/src/app/famille/tampon/relais-projets.ts` | Un vote et ce qu'il faut de son projet pour l'afficher. |
| `PF-J1A-1989` | `FamilleAcces.apercevoir` | Méthode publique TS | Spécifique Jambe 1 (Démo · Gelée) | `web/src/app/famille/tampon/famille-acces.ts` | L'effet d'un geste avant de le valider : le serveur applique ses règles et n'écrit rien. |
| `PF-J1A-1990` | `FamilleAcces.executer` | Méthode publique TS | Spécifique Jambe 1 (Démo · Gelée) | `web/src/app/famille/tampon/famille-acces.ts` | Une commande. La clé d'envoi n'accompagne que les demandes qui la lisent (créations, votes, arbitrages). |
| `PF-J1A-1991` | `FamilleAcces.lire` | Méthode publique TS | Spécifique Jambe 1 (Démo · Gelée) | `web/src/app/famille/tampon/famille-acces.ts` | (demande: D, entree?: Entree) |
| `PF-J1A-1992` | `FamilleAcces.telecharger` | Méthode publique TS | Spécifique Jambe 1 (Démo · Gelée) | `web/src/app/famille/tampon/famille-acces.ts` | (demande: DemandeFamille, entree: Entree) |
| `PF-J1A-1993` | `FamilleCodePipe.transform` | Méthode publique TS | Spécifique Jambe 1 (Démo · Gelée) | `web/src/app/famille/tampon/famille-foyer.ts` | (code: string ¦ null ¦ undefined, liste: string) |
| `PF-J1A-1994` | `FamilleColonne.poser` | Méthode publique TS | Spécifique Jambe 1 (Démo · Gelée) | `web/src/app/famille/cadre/famille-colonne.ts` | (place: FamilleEmplacement, bloc: TemplateRef<unknown>) |
| `PF-J1A-1995` | `FamilleColonne.retirer` | Méthode publique TS | Spécifique Jambe 1 (Démo · Gelée) | `web/src/app/famille/cadre/famille-colonne.ts` | Un écran qui se ferme ne retire que ses propres commandes, jamais celles de l'écran suivant. |
| `PF-J1A-1996` | `FamilleConseil.ajouter` | Méthode publique TS | Spécifique Jambe 1 (Démo · Gelée) | `web/src/app/famille/tampon/famille-conseil.ts` | (lignes: readonly string[]) |
| `PF-J1A-1997` | `FamilleConseil.aller` | Méthode publique TS | Spécifique Jambe 1 (Démo · Gelée) | `web/src/app/famille/tampon/famille-conseil.ts` | (etape: string ¦ null) |
| `PF-J1A-1998` | `FamilleConseil.avancer` | Méthode publique TS | Spécifique Jambe 1 (Démo · Gelée) | `web/src/app/famille/tampon/famille-conseil.ts` | () |
| `PF-J1A-1999` | `FamilleConseil.changerPresence` | Méthode publique TS | Spécifique Jambe 1 (Démo · Gelée) | `web/src/app/famille/tampon/famille-conseil.ts` | (id: string) |
| `PF-J1A-2000` | `FamilleConseil.choisir` | Méthode publique TS | Spécifique Jambe 1 (Démo · Gelée) | `web/src/app/famille/tampon/famille-conseil.ts` | (question: string) |
| `PF-J1A-2001` | `FamilleConseil.commencer` | Méthode publique TS | Spécifique Jambe 1 (Démo · Gelée) | `web/src/app/famille/tampon/famille-conseil.ts` | () |
| `PF-J1A-2002` | `FamilleConseil.estLa` | Méthode publique TS | Spécifique Jambe 1 (Démo · Gelée) | `web/src/app/famille/tampon/famille-conseil.ts` | (id: string) |
| `PF-J1A-2003` | `FamilleConseil.garder` | Méthode publique TS | Spécifique Jambe 1 (Démo · Gelée) | `web/src/app/famille/tampon/famille-conseil.ts` | Garde le compte rendu : la note, qui était là, et la photo des comptes du jour. |
| `PF-J1A-2004` | `FamilleConseil.noter` | Méthode publique TS | Spécifique Jambe 1 (Démo · Gelée) | `web/src/app/famille/tampon/famille-conseil.ts` | (texte: string) |
| `PF-J1A-2005` | `FamilleConseil.reculer` | Méthode publique TS | Spécifique Jambe 1 (Démo · Gelée) | `web/src/app/famille/tampon/famille-conseil.ts` | () |
| `PF-J1A-2006` | `FamilleFoyer.libelle` | Méthode publique TS | Spécifique Jambe 1 (Démo · Gelée) | `web/src/app/famille/tampon/famille-foyer.ts` | (nom: string, code: string ¦ null ¦ undefined) |
| `PF-J1A-2007` | `FamilleFoyer.liste` | Méthode publique TS | Spécifique Jambe 1 (Démo · Gelée) | `web/src/app/famille/tampon/famille-foyer.ts` | (nom: string) |
| `PF-J1A-2008` | `FamilleFoyer.suivre` | Méthode publique TS | Spécifique Jambe 1 (Démo · Gelée) | `web/src/app/famille/tampon/famille-foyer.ts` | Le cadre annonce qu'il s'affiche ; la fonction rendue annonce qu'il se ferme. |
| `PF-J1A-2009` | `FamilleGestes.changer` | Méthode publique TS | Spécifique Jambe 1 (Démo · Gelée) | `web/src/app/famille/tampon/famille-gestes.ts` | (cle: string, valeur: Saisie[string]) |
| `PF-J1A-2010` | `FamilleGestes.controler` | Méthode publique TS | Spécifique Jambe 1 (Démo · Gelée) | `web/src/app/famille/tampon/famille-gestes.ts` | Vérifie ces champs de la fenêtre et montre ce qui manque ; 'true' quand tout est rempli. |
| `PF-J1A-2011` | `FamilleGestes.fermer` | Méthode publique TS | Spécifique Jambe 1 (Démo · Gelée) | `web/src/app/famille/tampon/famille-gestes.ts` | () |
| `PF-J1A-2012` | `FamilleGestes.ouvrir` | Méthode publique TS | Spécifique Jambe 1 (Démo · Gelée) | `web/src/app/famille/tampon/famille-gestes.ts` | (geste: Geste) |
| `PF-J1A-2013` | `FamilleGestes.telecharger` | Méthode publique TS | Spécifique Jambe 1 (Démo · Gelée) | `web/src/app/famille/tampon/famille-gestes.ts` | (demande: DemandeFamille, entree: Entree) |
| `PF-J1A-2014` | `FamilleGestes.valider` | Méthode publique TS | Spécifique Jambe 1 (Démo · Gelée) | `web/src/app/famille/tampon/famille-gestes.ts` | () |
| `PF-J1A-2015` | `FamillePortraits.de` | Méthode publique TS | Spécifique Jambe 1 (Démo · Gelée) | `web/src/app/famille/tampon/famille-portraits.ts` | Le portrait d'un membre du foyer ; 'nom' sert pour une personne partie, que le foyer ne liste plus. |
| `PF-J1A-2016` | `FamilleTextePipe.transform` | Méthode publique TS | Spécifique Jambe 1 (Démo · Gelée) | `web/src/app/famille/tampon/famille-textes.ts` | (code: string ¦ null ¦ undefined, famille: FamilleDeCodes) |
| `PF-J1A-2017` | `FamilleVoix.lire` | Méthode publique TS | Spécifique Jambe 1 (Démo · Gelée) | `web/src/app/famille/tampon/famille-voix.ts` | (texte: string) |
| `PF-J1A-2018` | `FamilleVoix.taire` | Méthode publique TS | Spécifique Jambe 1 (Démo · Gelée) | `web/src/app/famille/tampon/famille-voix.ts` | () |
| `PF-J1A-2019` | `GestesAccueil.creerFoyer` | Méthode publique TS | Spécifique Jambe 1 (Démo · Gelée) | `web/src/app/famille/tampon/gestes/gestes-accueil.ts` | () |
| `PF-J1A-2020` | `GestesAccueil.rejoindre` | Méthode publique TS | Spécifique Jambe 1 (Démo · Gelée) | `web/src/app/famille/tampon/gestes/gestes-accueil.ts` | () |
| `PF-J1A-2021` | `GestesDecisions.annulerSujet` | Méthode publique TS | Spécifique Jambe 1 (Démo · Gelée) | `web/src/app/famille/tampon/gestes/gestes-decisions.ts` | (s: Sujet) |
| `PF-J1A-2022` | `GestesDecisions.clore` | Méthode publique TS | Spécifique Jambe 1 (Démo · Gelée) | `web/src/app/famille/tampon/gestes/gestes-decisions.ts` | Décider : ce que la décision va créer et son effet sur l'enveloppe se lisent avant de valider. |
| `PF-J1A-2023` | `GestesDecisions.commenter` | Méthode publique TS | Spécifique Jambe 1 (Démo · Gelée) | `web/src/app/famille/tampon/gestes/gestes-decisions.ts` | Mon avis en entier : ce que j'en pense, un mot si je veux, et une réaction. |
| `PF-J1A-2024` | `GestesDecisions.donnerAvis` | Méthode publique TS | Spécifique Jambe 1 (Démo · Gelée) | `web/src/app/famille/tampon/gestes/gestes-decisions.ts` | Un avis part au clic ; seul un veto demande de dire pourquoi. |
| `PF-J1A-2025` | `GestesDecisions.modifierOption` | Méthode publique TS | Spécifique Jambe 1 (Démo · Gelée) | `web/src/app/famille/tampon/gestes/gestes-decisions.ts` | (o: Option) |
| `PF-J1A-2026` | `GestesDecisions.modifierSujet` | Méthode publique TS | Spécifique Jambe 1 (Démo · Gelée) | `web/src/app/famille/tampon/gestes/gestes-decisions.ts` | (s: Sujet, lots: readonly Nomme[]) |
| `PF-J1A-2027` | `GestesDecisions.ouvrirSujet` | Méthode publique TS | Spécifique Jambe 1 (Démo · Gelée) | `web/src/app/famille/tampon/gestes/gestes-decisions.ts` | (projetId: string, lots: readonly Nomme[]) |
| `PF-J1A-2028` | `GestesDecisions.ouvrirVote` | Méthode publique TS | Spécifique Jambe 1 (Démo · Gelée) | `web/src/app/famille/tampon/gestes/gestes-decisions.ts` | Ouvrir un vote depuis n'importe quelle page : le projet se choisit dans la fenêtre. |
| `PF-J1A-2029` | `GestesDecisions.proposer` | Méthode publique TS | Spécifique Jambe 1 (Démo · Gelée) | `web/src/app/famille/tampon/gestes/gestes-decisions.ts` | (s: Pick<Sujet, 'id' ¦ 'titre'>, contre?: Option) |
| `PF-J1A-2030` | `GestesDecisions.relancer` | Méthode publique TS | Spécifique Jambe 1 (Démo · Gelée) | `web/src/app/famille/tampon/gestes/gestes-decisions.ts` | (s: Sujet) |
| `PF-J1A-2031` | `GestesDecisions.retirerOption` | Méthode publique TS | Spécifique Jambe 1 (Démo · Gelée) | `web/src/app/famille/tampon/gestes/gestes-decisions.ts` | (o: Option) |
| `PF-J1A-2032` | `GestesDecisions.voter` | Méthode publique TS | Spécifique Jambe 1 (Démo · Gelée) | `web/src/app/famille/tampon/gestes/gestes-decisions.ts` | Le vote part au clic. Qui avait déjà voté peut revenir à son choix d'avant ; un premier vote se change, il ne s'efface pas. |
| `PF-J1A-2033` | `GestesDepart.prevoir` | Méthode publique TS | Spécifique Jambe 1 (Démo · Gelée) | `web/src/app/famille/tampon/gestes/gestes-depart.ts` | Un revenu ou une dépense régulière : les postes proposés sont ceux de ce sens. |
| `PF-J1A-2034` | `GestesEpargne.bouger` | Méthode publique TS | Spécifique Jambe 1 (Démo · Gelée) | `web/src/app/famille/tampon/gestes/gestes-epargne.ts` | « Bouger l'épargne », depuis n'importe quelle page. |
| `PF-J1A-2035` | `GestesEpargne.cederActif` | Méthode publique TS | Spécifique Jambe 1 (Démo · Gelée) | `web/src/app/famille/tampon/gestes/gestes-epargne.ts` | (a: ActifFamille, jour: string) |
| `PF-J1A-2036` | `GestesEpargne.cloturer` | Méthode publique TS | Spécifique Jambe 1 (Démo · Gelée) | `web/src/app/famille/tampon/gestes/gestes-epargne.ts` | Clore un cycle, avec le résultat que la personne vient de relire. Quand il en reste, la fenêtre propose d'en ranger ensuite une part s… |
| `PF-J1A-2037` | `GestesEpargne.completer` | Méthode publique TS | Spécifique Jambe 1 (Démo · Gelée) | `web/src/app/famille/tampon/gestes/gestes-epargne.ts` | Compléter un objectif d'un coup, avec ce que l'épargne a de libre. |
| `PF-J1A-2038` | `GestesEpargne.creerActif` | Méthode publique TS | Spécifique Jambe 1 (Démo · Gelée) | `web/src/app/famille/tampon/gestes/gestes-epargne.ts` | (detail: DetailActifsFamille, jour: string) |
| `PF-J1A-2039` | `GestesEpargne.creerObjectif` | Méthode publique TS | Spécifique Jambe 1 (Démo · Gelée) | `web/src/app/famille/tampon/gestes/gestes-epargne.ts` | ({ projets }: LecturePatrimoine, valeurs: Saisie = {}) |
| `PF-J1A-2040` | `GestesEpargne.epargnerPour` | Méthode publique TS | Spécifique Jambe 1 (Démo · Gelée) | `web/src/app/famille/tampon/gestes/gestes-epargne.ts` | Mettre de côté pour un objectif : la fenêtre s'ouvre avec ce qu'il lui manque dans le cycle en cours. |
| `PF-J1A-2041` | `GestesEpargne.marquerAtteint` | Méthode publique TS | Spécifique Jambe 1 (Démo · Gelée) | `web/src/app/famille/tampon/gestes/gestes-epargne.ts` | La somme est là : l'objectif rejoint les réussites. On peut revenir en arrière tout de suite. |
| `PF-J1A-2042` | `GestesEpargne.modifierActif` | Méthode publique TS | Spécifique Jambe 1 (Démo · Gelée) | `web/src/app/famille/tampon/gestes/gestes-epargne.ts` | (a: ActifFamille, detail: DetailActifsFamille) |
| `PF-J1A-2043` | `GestesEpargne.modifierObjectif` | Méthode publique TS | Spécifique Jambe 1 (Démo · Gelée) | `web/src/app/famille/tampon/gestes/gestes-epargne.ts` | (o: Objectif, { projets }: LecturePatrimoine) |
| `PF-J1A-2044` | `GestesEpargne.mouvementer` | Méthode publique TS | Spécifique Jambe 1 (Démo · Gelée) | `web/src/app/famille/tampon/gestes/gestes-epargne.ts` | Bouger l'épargne : d'où vient l'argent, où il va, combien. L'effet sur l'objectif se lit avant de valider. |
| `PF-J1A-2045` | `GestesEpargne.prendrePhoto` | Méthode publique TS | Spécifique Jambe 1 (Démo · Gelée) | `web/src/app/famille/tampon/gestes/gestes-epargne.ts` | Garder les chiffres d'un jour. À droite, ce que la photo contiendra. |
| `PF-J1A-2046` | `GestesEpargne.rangerDuLibre` | Méthode publique TS | Spécifique Jambe 1 (Démo · Gelée) | `web/src/app/famille/tampon/gestes/gestes-epargne.ts` | Une fois le résultat d'un cycle versé : en ranger une part sur un objectif. |
| `PF-J1A-2047` | `GestesEpargne.rangerPour` | Méthode publique TS | Spécifique Jambe 1 (Démo · Gelée) | `web/src/app/famille/tampon/gestes/gestes-epargne.ts` | Ce qu'un cycle demandait encore pour un objectif, noté au jour dit. |
| `PF-J1A-2048` | `GestesEpargne.reevaluerActif` | Méthode publique TS | Spécifique Jambe 1 (Démo · Gelée) | `web/src/app/famille/tampon/gestes/gestes-epargne.ts` | (a: ActifFamille, jour: string) |
| `PF-J1A-2049` | `GestesEpargne.reprendre` | Méthode publique TS | Spécifique Jambe 1 (Démo · Gelée) | `web/src/app/famille/tampon/gestes/gestes-epargne.ts` | Un objectif laissé de côté repart là où il en était. |
| `PF-J1A-2050` | `GestesEpargne.simuler` | Méthode publique TS | Spécifique Jambe 1 (Démo · Gelée) | `web/src/app/famille/tampon/gestes/gestes-epargne.ts` | « Et si on prenait 1 500 € sur l'épargne libre pour le voyage ? » La fenêtre ne fait que montrer : rien ne s'enregistre. |
| `PF-J1A-2051` | `GestesEpargne.utiliser` | Méthode publique TS | Spécifique Jambe 1 (Démo · Gelée) | `web/src/app/famille/tampon/gestes/gestes-epargne.ts` | Se servir de ce qui est rangé sur un objectif : la somme sort de l'épargne. |
| `PF-J1A-2052` | `GestesFoyer.arreterSerie` | Méthode publique TS | Spécifique Jambe 1 (Démo · Gelée) | `web/src/app/famille/tampon/gestes/gestes-foyer.ts` | Arrêter après une date : ce qui est déjà payé reste. L'annonce propose de reprendre, tant que l'échéance avait commencé. |
| `PF-J1A-2053` | `GestesFoyer.configurerCle` | Méthode publique TS | Spécifique Jambe 1 (Démo · Gelée) | `web/src/app/famille/tampon/gestes/gestes-foyer.ts` | La clé du foyer, ou la règle propre d'un poste ; les pourcentages se donnent membre par membre. |
| `PF-J1A-2054` | `GestesFoyer.configurerFoyer` | Méthode publique TS | Spécifique Jambe 1 (Démo · Gelée) | `web/src/app/famille/tampon/gestes/gestes-foyer.ts` | () |
| `PF-J1A-2055` | `GestesFoyer.creerPoste` | Méthode publique TS | Spécifique Jambe 1 (Démo · Gelée) | `web/src/app/famille/tampon/gestes/gestes-foyer.ts` | () |
| `PF-J1A-2056` | `GestesFoyer.creerSerie` | Méthode publique TS | Spécifique Jambe 1 (Démo · Gelée) | `web/src/app/famille/tampon/gestes/gestes-foyer.ts` | (postes: readonly Poste[], cycle: Cycle, sens = 'depense') |
| `PF-J1A-2057` | `GestesFoyer.inviter` | Méthode publique TS | Spécifique Jambe 1 (Démo · Gelée) | `web/src/app/famille/tampon/gestes/gestes-foyer.ts` | () |
| `PF-J1A-2058` | `GestesFoyer.modifierMembre` | Méthode publique TS | Spécifique Jambe 1 (Démo · Gelée) | `web/src/app/famille/tampon/gestes/gestes-foyer.ts` | (m: Membre) |
| `PF-J1A-2059` | `GestesFoyer.modifierPoste` | Méthode publique TS | Spécifique Jambe 1 (Démo · Gelée) | `web/src/app/famille/tampon/gestes/gestes-foyer.ts` | (p: Poste) |
| `PF-J1A-2060` | `GestesFoyer.modifierSerie` | Méthode publique TS | Spécifique Jambe 1 (Démo · Gelée) | `web/src/app/famille/tampon/gestes/gestes-foyer.ts` | Changer une échéance régulière. Le sens suit son poste : on ne propose que ceux du même côté. |
| `PF-J1A-2061` | `GestesFoyer.plafonner` | Méthode publique TS | Spécifique Jambe 1 (Démo · Gelée) | `web/src/app/famille/tampon/gestes/gestes-foyer.ts` | Fixer, changer ou retirer ('null') le plafond d'un poste, sans toucher au reste de ses réglages ; l'annonce propose de remettre l'anci… |
| `PF-J1A-2062` | `GestesFoyer.reinviter` | Méthode publique TS | Spécifique Jambe 1 (Démo · Gelée) | `web/src/app/famille/tampon/gestes/gestes-foyer.ts` | (m: Membre) |
| `PF-J1A-2063` | `GestesFoyer.retirerMembre` | Méthode publique TS | Spécifique Jambe 1 (Démo · Gelée) | `web/src/app/famille/tampon/gestes/gestes-foyer.ts` | (m: Membre) |
| `PF-J1A-2064` | `GestesMouvements.annulerReglement` | Méthode publique TS | Spécifique Jambe 1 (Démo · Gelée) | `web/src/app/famille/tampon/gestes/gestes-mouvements.ts` | (m: Mouvement) |
| `PF-J1A-2065` | `GestesMouvements.corriger` | Méthode publique TS | Spécifique Jambe 1 (Démo · Gelée) | `web/src/app/famille/tampon/gestes/gestes-mouvements.ts` | Corriger depuis n'importe quelle liste : la fiche complète et les choix se lisent à l'ouverture. |
| `PF-J1A-2066` | `GestesMouvements.creer` | Méthode publique TS | Spécifique Jambe 1 (Démo · Gelée) | `web/src/app/famille/tampon/gestes/gestes-mouvements.ts` | (choix: ChoixDuMouvement, jour: string, valeurs: Saisie = {}) |
| `PF-J1A-2067` | `GestesMouvements.ecarter` | Méthode publique TS | Spécifique Jambe 1 (Démo · Gelée) | `web/src/app/famille/tampon/gestes/gestes-mouvements.ts` | (m: Mouvement) |
| `PF-J1A-2068` | `GestesMouvements.joindre` | Méthode publique TS | Spécifique Jambe 1 (Démo · Gelée) | `web/src/app/famille/tampon/gestes/gestes-mouvements.ts` | (id: string) |
| `PF-J1A-2069` | `GestesMouvements.modifier` | Méthode publique TS | Spécifique Jambe 1 (Démo · Gelée) | `web/src/app/famille/tampon/gestes/gestes-mouvements.ts` | ({ mouvement: m }: LectureFiche, choix: ChoixDuMouvement) |
| `PF-J1A-2070` | `GestesMouvements.regler` | Méthode publique TS | Spécifique Jambe 1 (Démo · Gelée) | `web/src/app/famille/tampon/gestes/gestes-mouvements.ts` | La fiche de confirmation d'un règlement : cycle, poste, projet et lot, patrimoine et solde de chacun, avant et après. |
| `PF-J1A-2071` | `GestesMouvements.retablir` | Méthode publique TS | Spécifique Jambe 1 (Démo · Gelée) | `web/src/app/famille/tampon/gestes/gestes-mouvements.ts` | (m: Ecarte) |
| `PF-J1A-2072` | `GestesMouvements.saisir` | Méthode publique TS | Spécifique Jambe 1 (Démo · Gelée) | `web/src/app/famille/tampon/gestes/gestes-mouvements.ts` | Saisir depuis n'importe quelle page : les postes et les projets proposés se lisent à l'ouverture. |
| `PF-J1A-2073` | `GestesMouvements.verser` | Méthode publique TS | Spécifique Jambe 1 (Démo · Gelée) | `web/src/app/famille/tampon/gestes/gestes-mouvements.ts` | Ce qu'il manque à la part de quelqu'un, prêt à noter comme versé au pot commun. |
| `PF-J1A-2074` | `GestesProjets.ajouterTache` | Méthode publique TS | Spécifique Jambe 1 (Démo · Gelée) | `web/src/app/famille/tampon/gestes/gestes-projets.ts` | Ajouter une tâche depuis n'importe quelle page : le projet se choisit dans la fenêtre ; 'valeurs' la préremplit. |
| `PF-J1A-2075` | `GestesProjets.avancerJalon` | Méthode publique TS | Spécifique Jambe 1 (Démo · Gelée) | `web/src/app/famille/tampon/gestes/gestes-projets.ts` | Faire avancer une tâche. « C'est fait » se reprend depuis l'annonce : la tâche retrouve son statut d'avant. |
| `PF-J1A-2076` | `GestesProjets.confier` | Méthode publique TS | Spécifique Jambe 1 (Démo · Gelée) | `web/src/app/famille/tampon/gestes/gestes-projets.ts` | Confier une tâche que personne ne prend ; « Annuler » la rend libre. |
| `PF-J1A-2077` | `GestesProjets.creerJalon` | Méthode publique TS | Spécifique Jambe 1 (Démo · Gelée) | `web/src/app/famille/tampon/gestes/gestes-projets.ts` | (projetId: string, lots: readonly Lot[]) |
| `PF-J1A-2078` | `GestesProjets.creerLot` | Méthode publique TS | Spécifique Jambe 1 (Démo · Gelée) | `web/src/app/famille/tampon/gestes/gestes-projets.ts` | (p: Projet) |
| `PF-J1A-2079` | `GestesProjets.deciderDepassement` | Méthode publique TS | Spécifique Jambe 1 (Démo · Gelée) | `web/src/app/famille/tampon/gestes/gestes-projets.ts` | (d: Depassement, accorde: boolean, p: Projet) |
| `PF-J1A-2080` | `GestesProjets.demanderDepassement` | Méthode publique TS | Spécifique Jambe 1 (Démo · Gelée) | `web/src/app/famille/tampon/gestes/gestes-projets.ts` | Demander plus que l'enveloppe : la fenêtre redit où on en est et qui répondra. |
| `PF-J1A-2081` | `GestesProjets.deplacer` | Méthode publique TS | Spécifique Jambe 1 (Démo · Gelée) | `web/src/app/famille/tampon/gestes/gestes-projets.ts` | Déplacer un projet dans une autre colonne ; l'annonce propose de revenir en arrière. Terminer alors qu'il reste à faire, ou abandonner… |
| `PF-J1A-2082` | `GestesProjets.fixerEnveloppe` | Méthode publique TS | Spécifique Jambe 1 (Démo · Gelée) | `web/src/app/famille/tampon/gestes/gestes-projets.ts` | L'enveloppe seule, sans rouvrir tout le projet : ce qui est déjà réglé, engagé ou réservé se lit à côté. |
| `PF-J1A-2083` | `GestesProjets.gesteDe` | Méthode publique TS | Spécifique Jambe 1 (Démo · Gelée) | `web/src/app/famille/tampon/gestes/gestes-projets.ts` | Le geste d'une action qui se fait sur place ; les autres mènent à une page. |
| `PF-J1A-2084` | `GestesProjets.modifier` | Méthode publique TS | Spécifique Jambe 1 (Démo · Gelée) | `web/src/app/famille/tampon/gestes/gestes-projets.ts` | ({ projet: p, participants }: LectureProjet) |
| `PF-J1A-2085` | `GestesProjets.modifierJalon` | Méthode publique TS | Spécifique Jambe 1 (Démo · Gelée) | `web/src/app/famille/tampon/gestes/gestes-projets.ts` | (j: Jalon, lots: readonly Nomme[]) |
| `PF-J1A-2086` | `GestesProjets.modifierLot` | Méthode publique TS | Spécifique Jambe 1 (Démo · Gelée) | `web/src/app/famille/tampon/gestes/gestes-projets.ts` | (l: Lot) |
| `PF-J1A-2087` | `GestesProjets.noterTache` | Méthode publique TS | Spécifique Jambe 1 (Démo · Gelée) | `web/src/app/famille/tampon/gestes/gestes-projets.ts` | Une tâche notée d'une ligne : 'valeurs' lui donne le statut, la personne, le lot ou le jour du groupe où on l'écrit. |
| `PF-J1A-2088` | `GestesProjets.statuer` | Méthode publique TS | Spécifique Jambe 1 (Démo · Gelée) | `web/src/app/famille/tampon/gestes/gestes-projets.ts` | (p: Projet) |
| `PF-J1A-2089` | `Replis.basculer` | Méthode publique TS | Spécifique Jambe 1 (Démo · Gelée) | `web/src/app/famille/composants/famille-replis.ts` | (cle: string) |
| `PF-J1A-2090` | `Replis.estOuvert` | Méthode publique TS | Spécifique Jambe 1 (Démo · Gelée) | `web/src/app/famille/composants/famille-replis.ts` | (cle: string) |
| `PF-J1A-2091` | `Replis.resteReplie` | Méthode publique TS | Spécifique Jambe 1 (Démo · Gelée) | `web/src/app/famille/composants/famille-replis.ts` | Vrai tant qu'un bloc au moins est replié : le bouton propose alors de tout déplier. |
| `PF-J1A-2092` | `Replis.tous` | Méthode publique TS | Spécifique Jambe 1 (Démo · Gelée) | `web/src/app/famille/composants/famille-replis.ts` | (ouverts: boolean) |
| `PF-J1A-2093` | `FamilleCodePipe` | Pipe Angular | Spécifique Jambe 1 (Démo · Gelée) | `web/src/app/famille/tampon/famille-foyer.ts` | pipe="familleCode" — — |
| `PF-J1A-2094` | `FamilleTextePipe` | Pipe Angular | Spécifique Jambe 1 (Démo · Gelée) | `web/src/app/famille/tampon/famille-textes.ts` | pipe="familleTexte" — Noms des codes que la base calcule sans les déclarer comme états : phases d'un cycle, avancement d'un mouvement, grou… |
| `PF-J1A-2095` | `export*:./bilans-mots` | Ré-export baril TS | Spécifique Jambe 1 (Démo · Gelée) | `web/src/app/famille/tampon/index.ts` | Ré-export complet de ./bilans-mots |
| `PF-J1A-2096` | `export*:./cloture-mots` | Ré-export baril TS | Spécifique Jambe 1 (Démo · Gelée) | `web/src/app/famille/tampon/index.ts` | Ré-export complet de ./cloture-mots |
| `PF-J1A-2097` | `export*:./epargne-images` | Ré-export baril TS | Spécifique Jambe 1 (Démo · Gelée) | `web/src/app/famille/tampon/index.ts` | Ré-export complet de ./epargne-images |
| `PF-J1A-2098` | `export*:./epargne-mots` | Ré-export baril TS | Spécifique Jambe 1 (Démo · Gelée) | `web/src/app/famille/tampon/index.ts` | Ré-export complet de ./epargne-mots |
| `PF-J1A-2099` | `export*:./epargne-priorites` | Ré-export baril TS | Spécifique Jambe 1 (Démo · Gelée) | `web/src/app/famille/tampon/index.ts` | Ré-export complet de ./epargne-priorites |
| `PF-J1A-2100` | `export*:./famille-accueil` | Ré-export baril TS | Spécifique Jambe 1 (Démo · Gelée) | `web/src/app/famille/tampon/index.ts` | Ré-export complet de ./famille-accueil |
| `PF-J1A-2101` | `export*:./famille-conseil` | Ré-export baril TS | Spécifique Jambe 1 (Démo · Gelée) | `web/src/app/famille/tampon/index.ts` | Ré-export complet de ./famille-conseil |
| `PF-J1A-2102` | `export*:./famille-etapes` | Ré-export baril TS | Spécifique Jambe 1 (Démo · Gelée) | `web/src/app/famille/tampon/index.ts` | Ré-export complet de ./famille-etapes |
| `PF-J1A-2103` | `export*:./famille-foyer` | Ré-export baril TS | Spécifique Jambe 1 (Démo · Gelée) | `web/src/app/famille/tampon/index.ts` | Ré-export complet de ./famille-foyer |
| `PF-J1A-2104` | `export*:./famille-gestes` | Ré-export baril TS | Spécifique Jambe 1 (Démo · Gelée) | `web/src/app/famille/tampon/index.ts` | Ré-export complet de ./famille-gestes |
| `PF-J1A-2105` | `export*:./famille-images` | Ré-export baril TS | Spécifique Jambe 1 (Démo · Gelée) | `web/src/app/famille/tampon/index.ts` | Ré-export complet de ./famille-images |
| `PF-J1A-2106` | `export*:./famille-jours` | Ré-export baril TS | Spécifique Jambe 1 (Démo · Gelée) | `web/src/app/famille/tampon/index.ts` | Ré-export complet de ./famille-jours |
| `PF-J1A-2107` | `export*:./famille-plafonds` | Ré-export baril TS | Spécifique Jambe 1 (Démo · Gelée) | `web/src/app/famille/tampon/index.ts` | Ré-export complet de ./famille-plafonds |
| `PF-J1A-2108` | `export*:./famille-portraits` | Ré-export baril TS | Spécifique Jambe 1 (Démo · Gelée) | `web/src/app/famille/tampon/index.ts` | Ré-export complet de ./famille-portraits |
| `PF-J1A-2109` | `export*:./famille-textes` | Ré-export baril TS | Spécifique Jambe 1 (Démo · Gelée) | `web/src/app/famille/tampon/index.ts` | Ré-export complet de ./famille-textes |
| `PF-J1A-2110` | `export*:./famille-tuiles` | Ré-export baril TS | Spécifique Jambe 1 (Démo · Gelée) | `web/src/app/famille/tampon/index.ts` | Ré-export complet de ./famille-tuiles |
| `PF-J1A-2111` | `export*:./famille-voix` | Ré-export baril TS | Spécifique Jambe 1 (Démo · Gelée) | `web/src/app/famille/tampon/index.ts` | Ré-export complet de ./famille-voix |
| `PF-J1A-2112` | `export*:./gestes/gestes-accueil` | Ré-export baril TS | Spécifique Jambe 1 (Démo · Gelée) | `web/src/app/famille/tampon/index.ts` | Ré-export complet de ./gestes/gestes-accueil |
| `PF-J1A-2113` | `export*:./gestes/gestes-decisions` | Ré-export baril TS | Spécifique Jambe 1 (Démo · Gelée) | `web/src/app/famille/tampon/index.ts` | Ré-export complet de ./gestes/gestes-decisions |
| `PF-J1A-2114` | `export*:./gestes/gestes-depart` | Ré-export baril TS | Spécifique Jambe 1 (Démo · Gelée) | `web/src/app/famille/tampon/index.ts` | Ré-export complet de ./gestes/gestes-depart |
| `PF-J1A-2115` | `export*:./gestes/gestes-epargne` | Ré-export baril TS | Spécifique Jambe 1 (Démo · Gelée) | `web/src/app/famille/tampon/index.ts` | Ré-export complet de ./gestes/gestes-epargne |
| `PF-J1A-2116` | `export*:./gestes/gestes-foyer` | Ré-export baril TS | Spécifique Jambe 1 (Démo · Gelée) | `web/src/app/famille/tampon/index.ts` | Ré-export complet de ./gestes/gestes-foyer |
| `PF-J1A-2117` | `export*:./gestes/gestes-mouvements` | Ré-export baril TS | Spécifique Jambe 1 (Démo · Gelée) | `web/src/app/famille/tampon/index.ts` | Ré-export complet de ./gestes/gestes-mouvements |
| `PF-J1A-2118` | `export*:./gestes/gestes-projets` | Ré-export baril TS | Spécifique Jambe 1 (Démo · Gelée) | `web/src/app/famille/tampon/index.ts` | Ré-export complet de ./gestes/gestes-projets |
| `PF-J1A-2119` | `export*:./projets-actions` | Ré-export baril TS | Spécifique Jambe 1 (Démo · Gelée) | `web/src/app/famille/tampon/relais-projets.ts` | Ré-export complet de ./projets-actions |
| `PF-J1A-2120` | `export*:./relais-argent` | Ré-export baril TS | Spécifique Jambe 1 (Démo · Gelée) | `web/src/app/famille/tampon/index.ts` | Ré-export complet de ./relais-argent |
| `PF-J1A-2121` | `export*:./relais-calendrier` | Ré-export baril TS | Spécifique Jambe 1 (Démo · Gelée) | `web/src/app/famille/tampon/index.ts` | Ré-export complet de ./relais-calendrier |
| `PF-J1A-2122` | `export*:./relais-epargne` | Ré-export baril TS | Spécifique Jambe 1 (Démo · Gelée) | `web/src/app/famille/tampon/index.ts` | Ré-export complet de ./relais-epargne |
| `PF-J1A-2123` | `export*:./relais-foyer` | Ré-export baril TS | Spécifique Jambe 1 (Démo · Gelée) | `web/src/app/famille/tampon/index.ts` | Ré-export complet de ./relais-foyer |
| `PF-J1A-2124` | `export*:./relais-projets` | Ré-export baril TS | Spécifique Jambe 1 (Démo · Gelée) | `web/src/app/famille/tampon/index.ts` | Ré-export complet de ./relais-projets |
| `PF-J1A-2125` | `export*:./relais-taches` | Ré-export baril TS | Spécifique Jambe 1 (Démo · Gelée) | `web/src/app/famille/tampon/index.ts` | Ré-export complet de ./relais-taches |
| `PF-J1A-2126` | `export*:./votes-mots` | Ré-export baril TS | Spécifique Jambe 1 (Démo · Gelée) | `web/src/app/famille/tampon/relais-projets.ts` | Ré-export complet de ./votes-mots |
| `PF-J1A-2127` | `enSaisie` | Ré-export TS | Spécifique Jambe 1 (Démo · Gelée) | `web/src/app/famille/tampon/index.ts` | Depuis ./gestes/champs |
| `PF-J1A-2128` | `estVisible` | Ré-export TS | Spécifique Jambe 1 (Démo · Gelée) | `web/src/app/famille/tampon/index.ts` | Depuis ./famille-formulaire |
| `PF-J1A-2129` | `parEtapes` | Ré-export TS | Spécifique Jambe 1 (Démo · Gelée) | `web/src/app/famille/tampon/index.ts` | Depuis ./famille-formulaire |
| `PF-J1A-2130` | `PartDeRepartition` | Ré-export TS | Spécifique Jambe 1 (Démo · Gelée) | `web/src/app/famille/composants/famille-repartition.ts` | Depuis ../tampon |
| `PF-J1A-2131` | `TEINTES` | Ré-export TS | Spécifique Jambe 1 (Démo · Gelée) | `web/src/app/famille/composants/famille-repartition.ts` | Depuis ../tampon |
| `PF-J1A-2132` | `TonDeRepartition` | Ré-export TS | Spécifique Jambe 1 (Démo · Gelée) | `web/src/app/famille/composants/famille-repartition.ts` | Depuis ../tampon |
| `PF-J1A-2133` | `FamilleAcces` | Service / Store Angular | Spécifique Jambe 1 (Démo · Gelée) | `web/src/app/famille/tampon/famille-acces.ts` | providedIn: root — — |
| `PF-J1A-2134` | `FamilleAccueil` | Service / Store Angular | Spécifique Jambe 1 (Démo · Gelée) | `web/src/app/famille/tampon/famille-accueil.ts` | local — — |
| `PF-J1A-2135` | `FamilleColonne` | Service / Store Angular | Spécifique Jambe 1 (Démo · Gelée) | `web/src/app/famille/cadre/famille-colonne.ts` | providedIn: root — — |
| `PF-J1A-2136` | `FamilleConseil` | Service / Store Angular | Spécifique Jambe 1 (Démo · Gelée) | `web/src/app/famille/tampon/famille-conseil.ts` | local — Le conseil de famille : une réunion guidée en six temps. Le serveur dit qui présente, qui prend le relais et ce qu'il y a à voir ; … |
| `PF-J1A-2137` | `FamilleFoyer` | Service / Store Angular | Spécifique Jambe 1 (Démo · Gelée) | `web/src/app/famille/tampon/famille-foyer.ts` | providedIn: root — — |
| `PF-J1A-2138` | `FamilleGestes` | Service / Store Angular | Spécifique Jambe 1 (Démo · Gelée) | `web/src/app/famille/tampon/famille-gestes.ts` | providedIn: root — — |
| `PF-J1A-2139` | `FamillePortraits` | Service / Store Angular | Spécifique Jambe 1 (Démo · Gelée) | `web/src/app/famille/tampon/famille-portraits.ts` | providedIn: root — Le visage de chacun et l'image d'un projet : la base garde un code, l'écran le dessine. Aucune déduction sur la personne… |
| `PF-J1A-2140` | `FamilleVoix` | Service / Store Angular | Spécifique Jambe 1 (Démo · Gelée) | `web/src/app/famille/tampon/famille-voix.ts` | providedIn: root — — |
| `PF-J1A-2141` | `GestesAccueil` | Service / Store Angular | Spécifique Jambe 1 (Démo · Gelée) | `web/src/app/famille/tampon/gestes/gestes-accueil.ts` | providedIn: root — — |
| `PF-J1A-2142` | `GestesDecisions` | Service / Store Angular | Spécifique Jambe 1 (Démo · Gelée) | `web/src/app/famille/tampon/gestes/gestes-decisions.ts` | providedIn: root — — |
| `PF-J1A-2143` | `GestesDepart` | Service / Store Angular | Spécifique Jambe 1 (Démo · Gelée) | `web/src/app/famille/tampon/gestes/gestes-depart.ts` | providedIn: root — — |
| `PF-J1A-2144` | `GestesEpargne` | Service / Store Angular | Spécifique Jambe 1 (Démo · Gelée) | `web/src/app/famille/tampon/gestes/gestes-epargne.ts` | providedIn: root — — |
| `PF-J1A-2145` | `GestesFoyer` | Service / Store Angular | Spécifique Jambe 1 (Démo · Gelée) | `web/src/app/famille/tampon/gestes/gestes-foyer.ts` | providedIn: root — — |
| `PF-J1A-2146` | `GestesMouvements` | Service / Store Angular | Spécifique Jambe 1 (Démo · Gelée) | `web/src/app/famille/tampon/gestes/gestes-mouvements.ts` | providedIn: root — — |
| `PF-J1A-2147` | `GestesProjets` | Service / Store Angular | Spécifique Jambe 1 (Démo · Gelée) | `web/src/app/famille/tampon/gestes/gestes-projets.ts` | providedIn: root — — |
| `PF-J1A-2148` | `AlerteVue` | Type TS | Spécifique Jambe 1 (Démo · Gelée) | `web/src/app/famille/tampon/famille-relais.ts` | — |
| `PF-J1A-2149` | `AxeDesDepenses` | Type TS | Spécifique Jambe 1 (Démo · Gelée) | `web/src/app/famille/tampon/famille-modeles.ts` | Ce par quoi on réunit les dépenses d'un cycle ; 'groupe' est la nature d'un poste (logement, quotidien, enfants…). |
| `PF-J1A-2150` | `AxeDesMouvements` | Type TS | Spécifique Jambe 1 (Démo · Gelée) | `web/src/app/famille/tampon/relais-argent.ts` | — |
| `PF-J1A-2151` | `AxeDeTaches` | Type TS | Spécifique Jambe 1 (Démo · Gelée) | `web/src/app/famille/tampon/relais-taches.ts` | — |
| `PF-J1A-2152` | `Centimes` | Type TS | Spécifique Jambe 1 (Démo · Gelée) | `web/src/app/famille/tampon/famille-modeles.ts` | Ce que les lectures 'CHUB.FAMILLE.*' rendent à l'interface. Les montants sont en centimes et déjà calculés par la base. La liste exact… |
| `PF-J1A-2153` | `Changement` | Type TS | Spécifique Jambe 1 (Démo · Gelée) | `web/src/app/famille/tampon/gestes/relecture.ts` | — |
| `PF-J1A-2154` | `DemandeFamille` | Type TS | Spécifique Jambe 1 (Démo · Gelée) | `web/src/app/famille/tampon/famille-acces.ts` | — |
| `PF-J1A-2155` | `Entree` | Type TS | Spécifique Jambe 1 (Démo · Gelée) | `web/src/app/famille/tampon/famille-acces.ts` | — |
| `PF-J1A-2156` | `FamilleDeCodes` | Type TS | Spécifique Jambe 1 (Démo · Gelée) | `web/src/app/famille/tampon/famille-textes.ts` | — |
| `PF-J1A-2157` | `FamilleEcran` | Type TS | Spécifique Jambe 1 (Démo · Gelée) | `web/src/app/famille/famille-types.ts` | Un écran chargé à la demande, rangé dans 'pages/'. |
| `PF-J1A-2158` | `FamilleEmplacement` | Type TS | Spécifique Jambe 1 (Démo · Gelée) | `web/src/app/famille/cadre/famille-colonne.ts` | Où un écran range ses commandes dans le cadre : l'action principale et le cycle en haut, son état au bout des onglets, le reste dans l… |
| `PF-J1A-2159` | `GenreDEvenement` | Type TS | Spécifique Jambe 1 (Démo · Gelée) | `web/src/app/famille/tampon/relais-calendrier.ts` | — |
| `PF-J1A-2160` | `GroupeDeLignes` | Type TS | Spécifique Jambe 1 (Démo · Gelée) | `web/src/app/famille/tampon/relais-argent.ts` | Un groupe avec ses lignes, prêtes à être montrées. |
| `PF-J1A-2161` | `GroupeDeVotes` | Type TS | Spécifique Jambe 1 (Démo · Gelée) | `web/src/app/famille/tampon/votes-mots.ts` | — |
| `PF-J1A-2162` | `JalonDeProjet` | Type TS | Spécifique Jambe 1 (Démo · Gelée) | `web/src/app/famille/tampon/famille-modeles.ts` | — |
| `PF-J1A-2163` | `Jour` | Type TS | Spécifique Jambe 1 (Démo · Gelée) | `web/src/app/famille/tampon/famille-modeles.ts` | — |
| `PF-J1A-2164` | `NiveauDePlafond` | Type TS | Spécifique Jambe 1 (Démo · Gelée) | `web/src/app/famille/tampon/famille-plafonds.ts` | — |
| `PF-J1A-2165` | `PosteAPlafonner` | Type TS | Spécifique Jambe 1 (Démo · Gelée) | `web/src/app/famille/tampon/famille-modeles.ts` | Ce qu'il faut savoir d'un poste pour régler son plafond : il se règle depuis sa carte comme depuis son explication. |
| `PF-J1A-2166` | `ProjetVue` | Type TS | Spécifique Jambe 1 (Démo · Gelée) | `web/src/app/famille/tampon/relais-projets.ts` | — |
| `PF-J1A-2167` | `Saisie` | Type TS | Spécifique Jambe 1 (Démo · Gelée) | `web/src/app/famille/tampon/famille-formulaire.ts` | — |
| `PF-J1A-2168` | `SujetDeProjet` | Type TS | Spécifique Jambe 1 (Démo · Gelée) | `web/src/app/famille/tampon/famille-modeles.ts` | — |
| `PF-J1A-2169` | `TacheVue` | Type TS | Spécifique Jambe 1 (Démo · Gelée) | `web/src/app/famille/tampon/relais-taches.ts` | Une tâche ; 'projetId' et 'projet' seulement quand la page en mélange plusieurs. |
| `PF-J1A-2170` | `TeinteDeMembre` | Type TS | Spécifique Jambe 1 (Démo · Gelée) | `web/src/app/famille/tampon/famille-portraits.ts` | — |
| `PF-J1A-2171` | `TonDePriorite` | Type TS | Spécifique Jambe 1 (Démo · Gelée) | `web/src/app/famille/composants/famille-priorite.ts` | — |
| `PF-J1A-2172` | `TonDeRepartition` | Type TS | Spécifique Jambe 1 (Démo · Gelée) | `web/src/app/famille/tampon/famille-tuiles.ts` | — |
| `PF-J1A-2173` | `TonDEtape` | Type TS | Spécifique Jambe 1 (Démo · Gelée) | `web/src/app/famille/tampon/cloture-mots.ts` | — |
| `PF-J1A-2174` | `TonDEtat` | Type TS | Spécifique Jambe 1 (Démo · Gelée) | `web/src/app/famille/tampon/epargne-mots.ts` | ---------- objectifs ---------- |
| `PF-J1A-2175` | `TypeDeChamp` | Type TS | Spécifique Jambe 1 (Démo · Gelée) | `web/src/app/famille/tampon/famille-formulaire.ts` | — |
| `PF-J1A-2176` | `UrgenceDePlafond` | Type TS | Spécifique Jambe 1 (Démo · Gelée) | `web/src/app/famille/tampon/relais-argent.ts` | — |
| `PF-J1A-2177` | `Valeur` | Type TS | Spécifique Jambe 1 (Démo · Gelée) | `web/src/app/famille/tampon/famille-formulaire.ts` | — |
| `PF-J1A-2178` | `VueDuCalendrier` | Type TS | Spécifique Jambe 1 (Démo · Gelée) | `web/src/app/famille/tampon/famille-jours.ts` | — |

### 3.6 App N3 `famille` — Objets SQL (`20-famille.sql`) (61)

| Clé Pivot | Nom de l’objet / fonction | Nature | Portée & Réutilisation | Fichier code / SQL | Signature / Rôle |
| :--- | :--- | :--- | :--- | :--- | :--- |
| `PF-J1A-2179` | `FUNC_FB_acces` | Fonction SQL | Spécifique Jambe 1 (Démo · Gelée) | `base-de-donnees/objets/20-famille.sql` | (profil text) |
| `PF-J1A-2180` | `FUNC_FB_actions` | Fonction SQL | Spécifique Jambe 1 (Démo · Gelée) | `base-de-donnees/objets/20-famille.sql` | (profil text, jour date) |
| `PF-J1A-2181` | `FUNC_FB_alertes` | Fonction SQL | Spécifique Jambe 1 (Démo · Gelée) | `base-de-donnees/objets/20-famille.sql` | (profil text, jour date) |
| `PF-J1A-2182` | `FUNC_FB_annees` | Fonction SQL | Spécifique Jambe 1 (Démo · Gelée) | `base-de-donnees/objets/20-famille.sql` | (profil text, jour date) |
| `PF-J1A-2183` | `FUNC_FB_attentes` | Fonction SQL | Spécifique Jambe 1 (Démo · Gelée) | `base-de-donnees/objets/20-famille.sql` | (profil text, jour date) |
| `PF-J1A-2184` | `FUNC_FB_calendrier` | Fonction SQL | Spécifique Jambe 1 (Démo · Gelée) | `base-de-donnees/objets/20-famille.sql` | (profil text, jour date) |
| `PF-J1A-2185` | `FUNC_FB_charge` | Fonction SQL | Spécifique Jambe 1 (Démo · Gelée) | `base-de-donnees/objets/20-famille.sql` | (profil text, jour date) |
| `PF-J1A-2186` | `FUNC_FB_sujets` | Fonction SQL | Spécifique Jambe 1 (Démo · Gelée) | `base-de-donnees/objets/20-famille.sql` | (profil text, jour date) |
| `PF-J1A-2187` | `FUNC_FB_taches` | Fonction SQL | Spécifique Jambe 1 (Démo · Gelée) | `base-de-donnees/objets/20-famille.sql` | (profil text, jour date) |
| `PF-J1A-2188` | `FUNC_FB_votants` | Fonction SQL | Spécifique Jambe 1 (Démo · Gelée) | `base-de-donnees/objets/20-famille.sql` | (profil text) |
| `PF-J1A-2189` | `FUNC_FB_jalon_fait` | Fonction SQL (filtre état) | Spécifique Jambe 1 (Démo · Gelée) | `base-de-donnees/objets/20-famille.sql` | Déclarée via M_PROC_synchroniser_filtre_etat |
| `PF-J1A-2190` | `FUNC_FB_jalon_tache` | Fonction SQL (filtre état) | Spécifique Jambe 1 (Démo · Gelée) | `base-de-donnees/objets/20-famille.sql` | Déclarée via M_PROC_synchroniser_filtre_etat |
| `PF-J1A-2191` | `FUNC_FB_lot_clos` | Fonction SQL (filtre état) | Spécifique Jambe 1 (Démo · Gelée) | `base-de-donnees/objets/20-famille.sql` | Déclarée via M_PROC_synchroniser_filtre_etat |
| `PF-J1A-2192` | `FUNC_FB_objectif_abandonne` | Fonction SQL (filtre état) | Spécifique Jambe 1 (Démo · Gelée) | `base-de-donnees/objets/20-famille.sql` | Déclarée via M_PROC_synchroniser_filtre_etat |
| `PF-J1A-2193` | `FUNC_FB_objectif_atteint` | Fonction SQL (filtre état) | Spécifique Jambe 1 (Démo · Gelée) | `base-de-donnees/objets/20-famille.sql` | Déclarée via M_PROC_synchroniser_filtre_etat |
| `PF-J1A-2194` | `FUNC_FB_option_en_lice` | Fonction SQL (filtre état) | Spécifique Jambe 1 (Démo · Gelée) | `base-de-donnees/objets/20-famille.sql` | Déclarée via M_PROC_synchroniser_filtre_etat |
| `PF-J1A-2195` | `FUNC_FB_option_retenue` | Fonction SQL (filtre état) | Spécifique Jambe 1 (Démo · Gelée) | `base-de-donnees/objets/20-famille.sql` | Déclarée via M_PROC_synchroniser_filtre_etat |
| `PF-J1A-2196` | `FUNC_FB_projet_libere` | Fonction SQL (filtre état) | Spécifique Jambe 1 (Démo · Gelée) | `base-de-donnees/objets/20-famille.sql` | Déclarée via M_PROC_synchroniser_filtre_etat |
| `PF-J1A-2197` | `FUNC_FB_role_contribue` | Fonction SQL (filtre état) | Spécifique Jambe 1 (Démo · Gelée) | `base-de-donnees/objets/20-famille.sql` | Déclarée via M_PROC_synchroniser_filtre_etat |
| `PF-J1A-2198` | `FUNC_FB_role_parent` | Fonction SQL (filtre état) | Spécifique Jambe 1 (Démo · Gelée) | `base-de-donnees/objets/20-famille.sql` | Déclarée via M_PROC_synchroniser_filtre_etat |
| `PF-J1A-2199` | `FUNC_FB_sujet_ouvert` | Fonction SQL (filtre état) | Spécifique Jambe 1 (Démo · Gelée) | `base-de-donnees/objets/20-famille.sql` | Déclarée via M_PROC_synchroniser_filtre_etat |
| `PF-J1A-2200` | `FUNC_FB_cycles` | Fonction SQL (pré-compilée @formule) | Spécifique Jambe 1 (Démo · Gelée) | `base-de-donnees/objets/20-famille.sql` | Déclarée via M_PROC_declarer_traitement |
| `PF-J1A-2201` | `FUNC_FB_efforts` | Fonction SQL (pré-compilée @formule) | Spécifique Jambe 1 (Démo · Gelée) | `base-de-donnees/objets/20-famille.sql` | Déclarée via M_PROC_declarer_traitement |
| `PF-J1A-2202` | `FUNC_FB_essais` | Fonction SQL (pré-compilée @formule) | Spécifique Jambe 1 (Démo · Gelée) | `base-de-donnees/objets/20-famille.sql` | Déclarée via M_PROC_declarer_traitement |
| `PF-J1A-2203` | `FUNC_FB_groupes` | Fonction SQL (pré-compilée @formule) | Spécifique Jambe 1 (Démo · Gelée) | `base-de-donnees/objets/20-famille.sql` | Déclarée via M_PROC_declarer_traitement |
| `PF-J1A-2204` | `FUNC_FB_lots` | Fonction SQL (pré-compilée @formule) | Spécifique Jambe 1 (Démo · Gelée) | `base-de-donnees/objets/20-famille.sql` | Déclarée via M_PROC_declarer_traitement |
| `PF-J1A-2205` | `FUNC_FB_objectifs` | Fonction SQL (pré-compilée @formule) | Spécifique Jambe 1 (Démo · Gelée) | `base-de-donnees/objets/20-famille.sql` | Déclarée via M_PROC_declarer_traitement |
| `PF-J1A-2206` | `FUNC_FB_options` | Fonction SQL (pré-compilée @formule) | Spécifique Jambe 1 (Démo · Gelée) | `base-de-donnees/objets/20-famille.sql` | Déclarée via M_PROC_declarer_traitement |
| `PF-J1A-2207` | `FUNC_FB_patrimoine` | Fonction SQL (pré-compilée @formule) | Spécifique Jambe 1 (Démo · Gelée) | `base-de-donnees/objets/20-famille.sql` | Déclarée via M_PROC_declarer_traitement |
| `PF-J1A-2208` | `FUNC_FB_periodes` | Fonction SQL (pré-compilée @formule) | Spécifique Jambe 1 (Démo · Gelée) | `base-de-donnees/objets/20-famille.sql` | Déclarée via M_PROC_declarer_traitement |
| `PF-J1A-2209` | `FUNC_FB_plafonds` | Fonction SQL (pré-compilée @formule) | Spécifique Jambe 1 (Démo · Gelée) | `base-de-donnees/objets/20-famille.sql` | Déclarée via M_PROC_declarer_traitement |
| `PF-J1A-2210` | `FUNC_FB_projets` | Fonction SQL (pré-compilée @formule) | Spécifique Jambe 1 (Démo · Gelée) | `base-de-donnees/objets/20-famille.sql` | Déclarée via M_PROC_declarer_traitement |
| `PF-J1A-2211` | `FUNC_FB_regroupements` | Fonction SQL (pré-compilée @formule) | Spécifique Jambe 1 (Démo · Gelée) | `base-de-donnees/objets/20-famille.sql` | Déclarée via M_PROC_declarer_traitement |
| `PF-J1A-2212` | `FUNC_FB_regulier` | Fonction SQL (pré-compilée @formule) | Spécifique Jambe 1 (Démo · Gelée) | `base-de-donnees/objets/20-famille.sql` | Déclarée via M_PROC_declarer_traitement |
| `PF-J1A-2213` | `FUNC_FB_repartition` | Fonction SQL (pré-compilée @formule) | Spécifique Jambe 1 (Démo · Gelée) | `base-de-donnees/objets/20-famille.sql` | Déclarée via M_PROC_declarer_traitement |
| `PF-J1A-2214` | `FUNC_FB_synthese` | Fonction SQL (pré-compilée @formule) | Spécifique Jambe 1 (Démo · Gelée) | `base-de-donnees/objets/20-famille.sql` | Déclarée via M_PROC_declarer_traitement |
| `PF-J1A-2215` | `FUNC_FB_visees` | Fonction SQL (pré-compilée @formule) | Spécifique Jambe 1 (Démo · Gelée) | `base-de-donnees/objets/20-famille.sql` | Déclarée via M_PROC_declarer_traitement |
| `PF-J1A-2216` | `PROC_FB_actions` | Procédure SQL (calcul générée) | Spécifique Jambe 1 (Démo · Gelée) | `base-de-donnees/objets/20-famille.sql` | Section FB · traitement actions |
| `PF-J1A-2217` | `PROC_FB_alertes` | Procédure SQL (calcul générée) | Spécifique Jambe 1 (Démo · Gelée) | `base-de-donnees/objets/20-famille.sql` | Section FB · traitement alertes |
| `PF-J1A-2218` | `PROC_FB_annees` | Procédure SQL (calcul générée) | Spécifique Jambe 1 (Démo · Gelée) | `base-de-donnees/objets/20-famille.sql` | Section FB · traitement annees |
| `PF-J1A-2219` | `PROC_FB_attentes` | Procédure SQL (calcul générée) | Spécifique Jambe 1 (Démo · Gelée) | `base-de-donnees/objets/20-famille.sql` | Section FB · traitement attentes |
| `PF-J1A-2220` | `PROC_FB_calendrier` | Procédure SQL (calcul générée) | Spécifique Jambe 1 (Démo · Gelée) | `base-de-donnees/objets/20-famille.sql` | Section FB · traitement calendrier |
| `PF-J1A-2221` | `PROC_FB_charge` | Procédure SQL (calcul générée) | Spécifique Jambe 1 (Démo · Gelée) | `base-de-donnees/objets/20-famille.sql` | Section FB · traitement charge |
| `PF-J1A-2222` | `PROC_FB_cycles` | Procédure SQL (calcul générée) | Spécifique Jambe 1 (Démo · Gelée) | `base-de-donnees/objets/20-famille.sql` | Section FB · traitement cycles |
| `PF-J1A-2223` | `PROC_FB_efforts` | Procédure SQL (calcul générée) | Spécifique Jambe 1 (Démo · Gelée) | `base-de-donnees/objets/20-famille.sql` | Section FB · traitement efforts |
| `PF-J1A-2224` | `PROC_FB_essais` | Procédure SQL (calcul générée) | Spécifique Jambe 1 (Démo · Gelée) | `base-de-donnees/objets/20-famille.sql` | Section FB · traitement essais |
| `PF-J1A-2225` | `PROC_FB_groupes` | Procédure SQL (calcul générée) | Spécifique Jambe 1 (Démo · Gelée) | `base-de-donnees/objets/20-famille.sql` | Section FB · traitement groupes |
| `PF-J1A-2226` | `PROC_FB_lots` | Procédure SQL (calcul générée) | Spécifique Jambe 1 (Démo · Gelée) | `base-de-donnees/objets/20-famille.sql` | Section FB · traitement lots |
| `PF-J1A-2227` | `PROC_FB_objectifs` | Procédure SQL (calcul générée) | Spécifique Jambe 1 (Démo · Gelée) | `base-de-donnees/objets/20-famille.sql` | Section FB · traitement objectifs |
| `PF-J1A-2228` | `PROC_FB_options` | Procédure SQL (calcul générée) | Spécifique Jambe 1 (Démo · Gelée) | `base-de-donnees/objets/20-famille.sql` | Section FB · traitement options |
| `PF-J1A-2229` | `PROC_FB_patrimoine` | Procédure SQL (calcul générée) | Spécifique Jambe 1 (Démo · Gelée) | `base-de-donnees/objets/20-famille.sql` | Section FB · traitement patrimoine |
| `PF-J1A-2230` | `PROC_FB_periodes` | Procédure SQL (calcul générée) | Spécifique Jambe 1 (Démo · Gelée) | `base-de-donnees/objets/20-famille.sql` | Section FB · traitement periodes |
| `PF-J1A-2231` | `PROC_FB_plafonds` | Procédure SQL (calcul générée) | Spécifique Jambe 1 (Démo · Gelée) | `base-de-donnees/objets/20-famille.sql` | Section FB · traitement plafonds |
| `PF-J1A-2232` | `PROC_FB_projets` | Procédure SQL (calcul générée) | Spécifique Jambe 1 (Démo · Gelée) | `base-de-donnees/objets/20-famille.sql` | Section FB · traitement projets |
| `PF-J1A-2233` | `PROC_FB_regroupements` | Procédure SQL (calcul générée) | Spécifique Jambe 1 (Démo · Gelée) | `base-de-donnees/objets/20-famille.sql` | Section FB · traitement regroupements |
| `PF-J1A-2234` | `PROC_FB_regulier` | Procédure SQL (calcul générée) | Spécifique Jambe 1 (Démo · Gelée) | `base-de-donnees/objets/20-famille.sql` | Section FB · traitement regulier |
| `PF-J1A-2235` | `PROC_FB_repartition` | Procédure SQL (calcul générée) | Spécifique Jambe 1 (Démo · Gelée) | `base-de-donnees/objets/20-famille.sql` | Section FB · traitement repartition |
| `PF-J1A-2236` | `PROC_FB_sujets` | Procédure SQL (calcul générée) | Spécifique Jambe 1 (Démo · Gelée) | `base-de-donnees/objets/20-famille.sql` | Section FB · traitement sujets |
| `PF-J1A-2237` | `PROC_FB_synthese` | Procédure SQL (calcul générée) | Spécifique Jambe 1 (Démo · Gelée) | `base-de-donnees/objets/20-famille.sql` | Section FB · traitement synthese |
| `PF-J1A-2238` | `PROC_FB_taches` | Procédure SQL (calcul générée) | Spécifique Jambe 1 (Démo · Gelée) | `base-de-donnees/objets/20-famille.sql` | Section FB · traitement taches |
| `PF-J1A-2239` | `PROC_FB_visees` | Procédure SQL (calcul générée) | Spécifique Jambe 1 (Démo · Gelée) | `base-de-donnees/objets/20-famille.sql` | Section FB · traitement visees |

### 3.7 App N3 `financer` — Back-Office N3 & Demandes CHUB (27)

| Clé Pivot | Nom de l’objet / fonction | Nature | Portée & Réutilisation | Fichier code / SQL | Signature / Rôle |
| :--- | :--- | :--- | :--- | :--- | :--- |
| `PF-J1A-2240` | `module:financer` | Module Forecast | Spécifique Jambe 1 (Démo · Gelée) | `api/src/modules/financer/index.mjs` | N3 · Financement |
| `PF-J1A-2241` | `financer.montrerPistons` | Paramètre REG_parameters | Spécifique Jambe 1 (Démo · Gelée) | `api/src/modules/financer/index.mjs` | Montrer les pistons du moteur |
| `PF-J1A-2242` | `GET /api/financer/enveloppes` | Route HTTP | Spécifique Jambe 1 (Démo · Gelée) | `api/src/modules/financer/index.mjs` | Exposée par le module / serveur |
| `PF-J1A-2243` | `GET /api/financer/enveloppes/:id` | Route HTTP | Spécifique Jambe 1 (Démo · Gelée) | `api/src/modules/financer/index.mjs` | Exposée par le module / serveur |
| `PF-J1A-2244` | `GET /api/financer/moteur` | Route HTTP | Spécifique Jambe 1 (Démo · Gelée) | `api/src/modules/financer/index.mjs` | Exposée par le module / serveur |
| `PF-J1A-2245` | `GET /api/financer/regles` | Route HTTP | Spécifique Jambe 1 (Démo · Gelée) | `api/src/modules/financer/index.mjs` | Exposée par le module / serveur |
| `PF-J1A-2246` | `POST /api/financer/demandes/:id/arbitrer` | Route HTTP | Spécifique Jambe 1 (Démo · Gelée) | `api/src/modules/financer/index.mjs` | Exposée par le module / serveur |
| `PF-J1A-2247` | `POST /api/financer/depassements/:id/arbitrer` | Route HTTP | Spécifique Jambe 1 (Démo · Gelée) | `api/src/modules/financer/index.mjs` | Exposée par le module / serveur |
| `PF-J1A-2248` | `POST /api/financer/depassements/facturer` | Route HTTP | Spécifique Jambe 1 (Démo · Gelée) | `api/src/modules/financer/index.mjs` | Exposée par le module / serveur |
| `PF-J1A-2249` | `POST /api/financer/enveloppes/:id/apercu-abandon` | Route HTTP | Spécifique Jambe 1 (Démo · Gelée) | `api/src/modules/financer/index.mjs` | Exposée par le module / serveur |
| `PF-J1A-2250` | `POST /api/financer/enveloppes/:id/cloturer` | Route HTTP | Spécifique Jambe 1 (Démo · Gelée) | `api/src/modules/financer/index.mjs` | Exposée par le module / serveur |
| `PF-J1A-2251` | `POST /api/financer/enveloppes/:id/liberer` | Route HTTP | Spécifique Jambe 1 (Démo · Gelée) | `api/src/modules/financer/index.mjs` | Exposée par le module / serveur |
| `PF-J1A-2252` | `POST /api/financer/enveloppes/:id/reprendre` | Route HTTP | Spécifique Jambe 1 (Démo · Gelée) | `api/src/modules/financer/index.mjs` | Exposée par le module / serveur |
| `PF-J1A-2253` | `POST /api/financer/retours/:id/declencher` | Route HTTP | Spécifique Jambe 1 (Démo · Gelée) | `api/src/modules/financer/index.mjs` | Exposée par le module / serveur |
| `PF-J1A-2254` | `demandes.mjs` | Script / Enregistrement autonome | Spécifique Jambe 1 (Démo · Gelée) | `api/src/modules/financer/demandes.mjs` | Ce que le site peut demander à l'application Financement : '[code, méthode, route, options]'. Le catalogue CHUB en fait 'CHUB.FINANCER.<cod… |
| `PF-J1A-2255` | `apercuAbandon` | Service métier (setup) | Spécifique Jambe 1 (Démo · Gelée) | `api/src/modules/financer/index.mjs` | (ctx, id) — Simulation sans écriture de l'abandon d'une enveloppe (reprise sur budget/patrimoine, sort des dépassements). |
| `PF-J1A-2256` | `arbitrerDemande` | Service métier (setup) | Spécifique Jambe 1 (Démo · Gelée) | `api/src/modules/financer/index.mjs` | (ctx, id, body) — Arbitrage d'une demande d'allocation sur enveloppe ('approve' / 'refuse' / 'cancel') relayé au moteur 'F_'. |
| `PF-J1A-2257` | `arbitrerDepassement` | Service métier (setup) | Spécifique Jambe 1 (Démo · Gelée) | `api/src/modules/financer/index.mjs` | (ctx, id, body) — Arbitrage opérationnel d'un dépassement en attente ('approve' / 'refuse' / 'cancel') relayé au moteur 'F_'. |
| `PF-J1A-2258` | `cloturerEnveloppe` | Service métier (setup) | Spécifique Jambe 1 (Démo · Gelée) | `api/src/modules/financer/index.mjs` | (ctx, id, body) — Clôture définitive d'une enveloppe, relayée au moteur 'F_'. |
| `PF-J1A-2259` | `declencherRetour` | Service métier (setup) | Spécifique Jambe 1 (Démo · Gelée) | `api/src/modules/financer/index.mjs` | (ctx, id, body) — Déclenchement d'un retour financé programmé sur une enveloppe, relayé au moteur 'F_'. |
| `PF-J1A-2260` | `enveloppe` | Service métier (setup) | Spécifique Jambe 1 (Démo · Gelée) | `api/src/modules/financer/index.mjs` | (ctx, id) — Une enveloppe en entier : ses chiffres, ses sous-éléments, ses sources, ses dépassements, ses demandes et ses retours. |
| `PF-J1A-2261` | `enveloppes` | Service métier (setup) | Spécifique Jambe 1 (Démo · Gelée) | `api/src/modules/financer/index.mjs` | (ctx, query = {}) — Les enveloppes personnelles du compte, filtrables par état, type de cible ou source, avec les chiffres de la base. |
| `PF-J1A-2262` | `facturerDepassements` | Service métier (setup) | Spécifique Jambe 1 (Démo · Gelée) | `api/src/modules/financer/index.mjs` | (ctx, body) — Facturation des dépassements accordés dans leur enveloppe (idempotent, relayé au moteur 'F_'). |
| `PF-J1A-2263` | `libererEnveloppe` | Service métier (setup) | Spécifique Jambe 1 (Démo · Gelée) | `api/src/modules/financer/index.mjs` | (ctx, id, body) — Libération d'une enveloppe active (réversible via reprise), relayée au moteur 'F_'. |
| `PF-J1A-2264` | `moteur` | Service métier (setup) | Spécifique Jambe 1 (Démo · Gelée) | `api/src/modules/financer/index.mjs` | (ctx) — Le moteur branché : ses parties, ses organes et, si le réglage le permet, leurs pistons. |
| `PF-J1A-2265` | `regles` | Service métier (setup) | Spécifique Jambe 1 (Démo · Gelée) | `api/src/modules/financer/index.mjs` | (ctx) — Les cibles branchées ('F_EXT_C_targets') et les leviers du module Financement résolus par application N3. |
| `PF-J1A-2266` | `reprendreEnveloppe` | Service métier (setup) | Spécifique Jambe 1 (Démo · Gelée) | `api/src/modules/financer/index.mjs` | (ctx, id, body) — Reprise d'une enveloppe libérée ou abandonnée, relayée au moteur 'F_'. |

### 3.8 App N3 `financer` — Front-Office Angular (43)

| Clé Pivot | Nom de l’objet / fonction | Nature | Portée & Réutilisation | Fichier code / SQL | Signature / Rôle |
| :--- | :--- | :--- | :--- | :--- | :--- |
| `PF-J1A-2267` | `FinancerPage` | Composant Angular | Spécifique Jambe 1 (Démo · Gelée) | `web/src/app/financement/financer.page.ts` | selector="financer-page" — — |
| `PF-J1A-2268` | `FINANCER_APPLICATION` | Constante / Déclaration TS | Spécifique Jambe 1 (Démo · Gelée) | `web/src/app/financement/financer.application.ts` | Financement : l'application de niveau 3 qui présente le moteur de Financement, une seule page. |
| `PF-J1A-2269` | `FINANCER_ID` | Constante / Déclaration TS | Spécifique Jambe 1 (Démo · Gelée) | `web/src/app/financement/financer.application.ts` | — |
| `PF-J1A-2270` | `ApercuAbandonEnveloppe` | Interface / Contrat TS | Spécifique Jambe 1 (Démo · Gelée) | `web/src/app/financement/financer-acces.ts` | — |
| `PF-J1A-2271` | `DescriptionDuMoteur` | Interface / Contrat TS | Spécifique Jambe 1 (Démo · Gelée) | `web/src/app/financement/financer-acces.ts` | — |
| `PF-J1A-2272` | `DetailEnveloppe` | Interface / Contrat TS | Spécifique Jambe 1 (Démo · Gelée) | `web/src/app/financement/financer-acces.ts` | — |
| `PF-J1A-2273` | `EnveloppeVue` | Interface / Contrat TS | Spécifique Jambe 1 (Démo · Gelée) | `web/src/app/financement/financer-acces.ts` | — |
| `PF-J1A-2274` | `OrganeDuMoteur` | Interface / Contrat TS | Spécifique Jambe 1 (Démo · Gelée) | `web/src/app/financement/financer-acces.ts` | Un organe du moteur de Financement, tel que le moteur se décrit (f_moteur, F_EXT_L_describe). |
| `PF-J1A-2275` | `RegleApplication` | Interface / Contrat TS | Spécifique Jambe 1 (Démo · Gelée) | `web/src/app/financement/financer-acces.ts` | — |
| `PF-J1A-2276` | `RegleFinancement` | Interface / Contrat TS | Spécifique Jambe 1 (Démo · Gelée) | `web/src/app/financement/financer-acces.ts` | — |
| `PF-J1A-2277` | `ReglesFinancement` | Interface / Contrat TS | Spécifique Jambe 1 (Démo · Gelée) | `web/src/app/financement/financer-acces.ts` | — |
| `PF-J1A-2278` | `ResultatArbitrageDemande` | Interface / Contrat TS | Spécifique Jambe 1 (Démo · Gelée) | `web/src/app/financement/financer-acces.ts` | — |
| `PF-J1A-2279` | `ResultatArbitrageDepassement` | Interface / Contrat TS | Spécifique Jambe 1 (Démo · Gelée) | `web/src/app/financement/financer-acces.ts` | — |
| `PF-J1A-2280` | `ResultatCycleEnveloppe` | Interface / Contrat TS | Spécifique Jambe 1 (Démo · Gelée) | `web/src/app/financement/financer-acces.ts` | — |
| `PF-J1A-2281` | `ResultatDeclenchementRetour` | Interface / Contrat TS | Spécifique Jambe 1 (Démo · Gelée) | `web/src/app/financement/financer-acces.ts` | — |
| `PF-J1A-2282` | `ResultatFacturationDepassements` | Interface / Contrat TS | Spécifique Jambe 1 (Démo · Gelée) | `web/src/app/financement/financer-acces.ts` | — |
| `PF-J1A-2283` | `SourceEnveloppe` | Interface / Contrat TS | Spécifique Jambe 1 (Démo · Gelée) | `web/src/app/financement/financer-acces.ts` | — |
| `PF-J1A-2284` | `FinancerAcces.apercuAbandon` | Méthode publique TS | Spécifique Jambe 1 (Démo · Gelée) | `web/src/app/financement/financer-acces.ts` | (id: string) |
| `PF-J1A-2285` | `FinancerAcces.cloturerEnveloppe` | Méthode publique TS | Spécifique Jambe 1 (Démo · Gelée) | `web/src/app/financement/financer-acces.ts` | (id: string, expectedRevision?: number) |
| `PF-J1A-2286` | `FinancerAcces.declencherRetour` | Méthode publique TS | Spécifique Jambe 1 (Démo · Gelée) | `web/src/app/financement/financer-acces.ts` | (id: string, expectedRevision?: number) |
| `PF-J1A-2287` | `FinancerAcces.enveloppe` | Méthode publique TS | Spécifique Jambe 1 (Démo · Gelée) | `web/src/app/financement/financer-acces.ts` | (id: string) |
| `PF-J1A-2288` | `FinancerAcces.enveloppes` | Méthode publique TS | Spécifique Jambe 1 (Démo · Gelée) | `web/src/app/financement/financer-acces.ts` | () |
| `PF-J1A-2289` | `FinancerAcces.facturerDepassements` | Méthode publique TS | Spécifique Jambe 1 (Démo · Gelée) | `web/src/app/financement/financer-acces.ts` | (envelopeId?: string) |
| `PF-J1A-2290` | `FinancerAcces.libererEnveloppe` | Méthode publique TS | Spécifique Jambe 1 (Démo · Gelée) | `web/src/app/financement/financer-acces.ts` | (id: string, expectedRevision?: number) |
| `PF-J1A-2291` | `FinancerAcces.moteur` | Méthode publique TS | Spécifique Jambe 1 (Démo · Gelée) | `web/src/app/financement/financer-acces.ts` | () |
| `PF-J1A-2292` | `FinancerAcces.regles` | Méthode publique TS | Spécifique Jambe 1 (Démo · Gelée) | `web/src/app/financement/financer-acces.ts` | () |
| `PF-J1A-2293` | `FinancerAcces.reprendreEnveloppe` | Méthode publique TS | Spécifique Jambe 1 (Démo · Gelée) | `web/src/app/financement/financer-acces.ts` | (id: string, expectedRevision?: number) |
| `PF-J1A-2294` | `FinancerRelais.arbitrerDemande` | Méthode publique TS | Spécifique Jambe 1 (Démo · Gelée) | `web/src/app/financement/financer.relais.ts` | (requestId: string, decision: 'approve' ¦ 'refuse') |
| `PF-J1A-2295` | `FinancerRelais.cloturerEnveloppe` | Méthode publique TS | Spécifique Jambe 1 (Démo · Gelée) | `web/src/app/financement/financer.relais.ts` | () |
| `PF-J1A-2296` | `FinancerRelais.declencherRetour` | Méthode publique TS | Spécifique Jambe 1 (Démo · Gelée) | `web/src/app/financement/financer.relais.ts` | (returnId: string) |
| `PF-J1A-2297` | `FinancerRelais.definirRecherche` | Méthode publique TS | Spécifique Jambe 1 (Démo · Gelée) | `web/src/app/financement/financer.relais.ts` | (valeur: string) |
| `PF-J1A-2298` | `FinancerRelais.definirStatut` | Méthode publique TS | Spécifique Jambe 1 (Démo · Gelée) | `web/src/app/financement/financer.relais.ts` | (statut: string) |
| `PF-J1A-2299` | `FinancerRelais.facturerDepassements` | Méthode publique TS | Spécifique Jambe 1 (Démo · Gelée) | `web/src/app/financement/financer.relais.ts` | () |
| `PF-J1A-2300` | `FinancerRelais.fermerDetail` | Méthode publique TS | Spécifique Jambe 1 (Démo · Gelée) | `web/src/app/financement/financer.relais.ts` | () |
| `PF-J1A-2301` | `FinancerRelais.formaterLevier` | Méthode publique TS | Spécifique Jambe 1 (Démo · Gelée) | `web/src/app/financement/financer.relais.ts` | (regle: RegleFinancement, valeur: unknown) |
| `PF-J1A-2302` | `FinancerRelais.libererEnveloppe` | Méthode publique TS | Spécifique Jambe 1 (Démo · Gelée) | `web/src/app/financement/financer.relais.ts` | () |
| `PF-J1A-2303` | `FinancerRelais.lire` | Méthode publique TS | Spécifique Jambe 1 (Démo · Gelée) | `web/src/app/financement/financer.relais.ts` | () |
| `PF-J1A-2304` | `FinancerRelais.organesDe` | Méthode publique TS | Spécifique Jambe 1 (Démo · Gelée) | `web/src/app/financement/financer.relais.ts` | (partie: string) |
| `PF-J1A-2305` | `FinancerRelais.ouvrirDetail` | Méthode publique TS | Spécifique Jambe 1 (Démo · Gelée) | `web/src/app/financement/financer.relais.ts` | (id: string) |
| `PF-J1A-2306` | `FinancerRelais.reprendreEnveloppe` | Méthode publique TS | Spécifique Jambe 1 (Démo · Gelée) | `web/src/app/financement/financer.relais.ts` | () |
| `PF-J1A-2307` | `FinancerRelais.simulerAbandon` | Méthode publique TS | Spécifique Jambe 1 (Démo · Gelée) | `web/src/app/financement/financer.relais.ts` | (id: string) |
| `PF-J1A-2308` | `FinancerAcces` | Service / Store Angular | Spécifique Jambe 1 (Démo · Gelée) | `web/src/app/financement/financer-acces.ts` | providedIn: root — — |
| `PF-J1A-2309` | `FinancerRelais` | Service / Store Angular | Spécifique Jambe 1 (Démo · Gelée) | `web/src/app/financement/financer.relais.ts` | local — — |
