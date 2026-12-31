# Budget Famille — dossier de l'application

_Livrée en version 1.2.0, posée sur les middlewares Budget et Patrimoine en 1.3.0 (23 décembre 2026)._ Application métier N3
« Budget Famille » : identifiant `famille`, demandes `CHUB.FAMILLE.*`, tables `FB_*`, adresse `/famille`. Elle vit à côté de BPM
sans le lire ni l'écrire. Tout échange réseau passe par CHUB.

## 1. Écarts entre le socle et le besoin

| Besoin | Déjà là | Ce qui manque | Traitement |
|---|---|---|---|
| Un foyer partagé entre plusieurs comptes | Une partition par compte (P5), étanche | Ouvrir une partition à des membres invités | **Socle** : « partition partagée ». Un module N3 déclare où sont ses membres ; HTTP trouve la partition du foyer, garde l'identité réelle de la personne (`ctx.acteurId`) et refuse tout autre compte |
| Votes et avis visibles en direct chez tous | Flux SSE par compte | Prévenir les autres membres | **Socle** : l'annonce d'un changement part à tous les comptes de la partition partagée, pour ce module seulement |
| Récapitulatif à une date choisie | Lectures calculées au jour J | Lire une procédure à une autre date | **Socle** : `socle.lectureAu(ctx, nom, jour)`, mêmes procédures, même contrôle P1 |
| Cadence trimestrielle | `M_FUNC_occurrences` : jour, semaine, mois, an | Le trimestre | **Socle** : cadence `quarterly` dans le générateur M6 |
| Préfixe `FB_` | Une table prend le préfixe de sa section | La section de l'application | Section technique `famille` (`FB`) dans sa fiche `shared/applications/famille.json` |
| Budget à plusieurs : postes, séries, mouvements, clés, équilibrage, clôture | N2 Budget (`MB_`, `MQ_`) | Les participants et le cycle ancré | **N2** : `budget.ouvrirPartage`, mêmes tables, lignes `shared` |
| Épargne et objectifs du foyer | N2 Patrimoine (`PT_`) | Une épargne tenue à plusieurs | **N2** : `patrimoine.ouvrirPartage`, mêmes tables |
| Rôles, vue du budget, poids du vote | Aucun | Tout | **N3** : `FB_membres`, une ligne par participant du budget |
| Projets et tâches | N1 (`MP_core_projects`, `MP_tasks`) | Votes, lots, plusieurs financements | **N3** : tables propres. Écrire dans N1 ferait apparaître les projets de la famille dans le BPM du compte fondateur |
| Enveloppe d'un projet, dépassements | N2 Financement (`M_envelopes`, `FN_`) | Plusieurs sources, plusieurs demandes à la fois | **N2** : `financement.ouvrirPartage`, mêmes tables, lignes `shared` (Jambe 1 ; le service Financement est en revanche détaché de la Jambe 2 Exploitation en Option 3A, moteur autonome `:3440`). `FB_projets` et `FB_lots` gardent ce qui est propre au projet |
| Cycle ancré, échéances | M6 : `M_FUNC_period_*`, `M_FUNC_occurrences` | Rien | Réutilisés tels quels |
| Clôture figée, photo à date | M7 : instantané d'une entité | Comparer deux photos ligne à ligne | **N3** : `FB_photos` et `FB_photo_lignes`, copies exactes des lignes calculées en base |
| Aperçu avant validation | `om.simulate` (écriture annulée) | Rien | Réutilisé pour les mouvements, l'arbitrage et la simulation d'un effort |
| Téléchargements | Transport CHUB n° 3 | Rien | HTML imprimable, Markdown, CSV |

Choix : le foyer vit dans la partition du compte qui le crée. Pas de faux compte technique, pas de copie entre comptes.
Un compte appartient à un seul foyer actif. Changer le foyer de compte hôte n'est pas prévu dans cette version.

## 2. Modèle, procédures, demandes et écrans

### Tables

Propres à l'application (11) : `FB_membres`, `FB_projets`, `FB_participants`, `FB_lots`, `FB_jalons` (tâches, jalons et
activités), `FB_sujets`, `FB_options`, `FB_avis`, `FB_votes`, `FB_photos`, `FB_photo_lignes`.

Tenues par les middlewares, lignes `shared` :

| Notion du foyer | Table | Middleware |
|---|---|---|
| Foyer : clé, argent de poche | `MB_budgets` | Budget |
| Cadre des cycles : jour d'ancrage, démarrage | `M_cycle_links` | Budget |
| Membre : nom, revenu, compte, invitation | `MB_budget_participants` | Budget |
| Poste, plafond, part de chacun | `MB_cost_centers`, `M_budget_caps`, `MB_budget_shares` | Budget |
| Série, mouvement, note ou lien | `MB_recurrences`, `MQ_operations`, `MB_operation_attachments` | Budget |
| Cycle clos, dû de chacun | `M_closures`, `MB_budget_closure_dues` | Budget |
| Enveloppe d'un projet, part de chaque source | `M_envelopes`, `M_envelope_sources` | Financement |
| Comportements de l'enveloppe | `FN_envelope_rules` | Financement |
| Demande de dépassement et décision | `M_envelope_overruns` | Financement |
| Épargne, écriture, objectif | `PT_patrimoines`, `PT_capitalizations`, `PT_life_goals` | Patrimoine |

Un paiement est écrit une seule fois, dans `MQ_operations`. Lots, postes, membres, projets et patrimoine le lisent.
Les gestes (saisir, régler, écarter, plafonner, clore…) sont ceux du module Budget, les mêmes que pour BPM : le foyer n'y
ajoute que ses options (qui paie, clé de répartition, privé, cagnotte).

### Procédures

`PROC_MB_partage_*` et `PROC_PT_partage_*` appartiennent aux middlewares, `PROC_FB_*` à l'application.

| Procédure | Rend |
|---|---|
| `PROC_MB_partage_echeances` | Mouvements saisis et occurrences à venir, avec cycle, poste, retard |
| `PROC_MB_partage_cycles` | Synthèse par cycle et par périmètre (tout, hors projets, sans un projet) |
| `PROC_MB_partage_annees` | Totaux par année et part des projets |
| `PROC_MB_partage_postes` | Prévu, engagé, réglé, plafond, marge par cycle et par poste |
| `PROC_MB_partage_membres` | Attendu, versé, payé, écart par cycle et par membre |
| `PROC_MB_partage_equilibre` | Qui doit combien, et à qui |
| `PROC_FB_projets`, `PROC_FB_lots` | Les trois soldes d'un projet, sa part consommée et son niveau ; ceux de chaque lot |
| `PROC_FB_synthese` | Les projets ouverts pris ensemble : enveloppes, réglé, reste, avancement |
| `PROC_FB_plafonds` | Par cycle : suivi de chaque poste plafonné, et total |
| `PROC_FB_sujets`, `PROC_FB_options` | Participation, quorum, scores, rang, option retenue |
| `PROC_FB_attentes` | Votes et avis attendus de chaque membre |
| `PROC_PT_partage_epargne`, `PROC_PT_partage_objectifs` | Épargne à la fin de chaque cycle, progression et effort mensuel des objectifs |
| `PROC_FB_patrimoine` | Épargne du foyer, avec ce que les projets y réservent |
| `PROC_FB_objectifs`, `PROC_FB_essais` | État, rythme et raison de chaque objectif ; ce que change un versement de plus par cycle |
| `PROC_FB_efforts`, `PROC_FB_visees` | Visé, placé et manque de chaque cycle, par objectif et en tout ; la synthèse des objectifs |
| `PROC_FB_cycles`, `PROC_FB_repartition`, `PROC_FB_annees` | Avancement et écarts de chaque cycle, dépenses par nature, totaux d'une année |
| `PROC_FB_actions`, `PROC_FB_charge`, `PROC_FB_taches` | Actions prioritaires, charge et suivi des tâches/jalons du foyer |
| `PROC_FB_groupes`, `PROC_FB_periodes`, `PROC_FB_regroupements`, `PROC_FB_regulier` | Regroupements budgétaires, périodes, groupes et suivi du budget régulier |
| `PROC_FB_alertes`, `PROC_FB_calendrier` | Points d'attention, agenda du foyer |

### Demandes `CHUB.FAMILLE.*` (72 demandes)

| Domaine | Lectures (A1–A3) | Aperçus et décisions (A4–A8) |
|---|---|---|
| Foyer | `FOYER.LIRE`, `MEMBRES.LIRE`, `COCKPIT.LIRE` | `FOYER.CREER`, `FOYER.CONFIGURER`, `MEMBRES.INVITER`, `MEMBRES.REJOINDRE`, `MEMBRES.MODIFIER`, `CLES.CONFIGURER` |
| Budget | `BUDGET.LIRE`, `POSTES.EXPLIQUER` | `POSTES.CREER`, `POSTES.MODIFIER`, `SERIES.CREER`, `SERIES.MODIFIER`, `SERIES.ARRETER` |
| Mouvements | `MOUVEMENTS.LISTER`, `MOUVEMENTS.FICHE.LIRE` | `MOUVEMENTS.APERCEVOIR`, `MOUVEMENTS.CREER`, `.MODIFIER`, `.REGLER`, `.ANNULER_REGLEMENT`, `.ECARTER`, `.RETABLIR`, `.JOINDRE` |
| Récapitulatif | `RECAPITULATIF.LIRE`, `PHOTOS.LISTER`, `PHOTOS.COMPARER` | `PHOTOS.APERCEVOIR`, `PHOTOS.PRENDRE`, `RECAPITULATIF.EXPORTER_HTML`, `.EXPORTER_MARKDOWN`, `.EXPORTER_CSV` |
| Projets | `PROJETS.LISTER`, `PROJETS.LIRE`, `JALONS.LISTER` (tâches de tous les projets) | `PROJETS.CREER`, `.MODIFIER`, `.STATUER`, `.EXPORTER_MARKDOWN`, `LOTS.CREER`, `LOTS.MODIFIER`, `JALONS.CREER`, `JALONS.MODIFIER`, `DEPASSEMENTS.DEMANDER`, `DEPASSEMENTS.DECIDER` |
| Décisions | `SUJETS.LISTER` (votes de tous les projets) | `SUJETS.CREER`, `SUJETS.MODIFIER`, `SUJETS.RELANCER`, `SUJETS.APERCEVOIR`, `SUJETS.CLORE`, `OPTIONS.PROPOSER`, `OPTIONS.MODIFIER`, `AVIS.DONNER`, `VOTES.EXPRIMER` |
| Cycles | `CLOTURE.LIRE`, `BILANS.LIRE` | `CLOTURE.VALIDER` |
| Patrimoine | `PATRIMOINE.LIRE` | `PATRIMOINE.APERCEVOIR`, `PATRIMOINE.MOUVEMENTER`, `PATRIMOINE.SIMULER`, `ACTIFS.CREER`, `ACTIFS.MODIFIER`, `ACTIFS.REEVALUER`, `ACTIFS.CEDER`, `OBJECTIFS.APERCEVOIR`, `OBJECTIFS.CREER`, `OBJECTIFS.MODIFIER` |
| Calendrier | `CALENDRIER.LIRE` | |

### Rôles

| Geste | Parent pilote | Co-pilote | Contributeur | Observateur |
|---|---|---|---|---|
| Configurer le foyer, les clés, les plafonds, les rôles | oui | non | non | non |
| Saisir et régler, créer un projet, arbitrer, valider une clôture | oui | oui | non | non |
| Proposer une option, donner un avis | oui | oui | oui | suggérer et réagir |
| Voter | oui | oui | oui | sur ses projets |
| Voir le budget | complet | complet | selon son réglage | synthèse |

**Ce que reçoit la vue « synthèse ».** Le serveur ne rend jamais un montant que la personne n'a pas le droit de lire : cacher à
l'écran ne suffit pas. Il rend le champ vide (`null`), pour que le contrat garde la même forme.

| Donnée | Budget complet | Synthèse |
|---|---|---|
| Cycle | tous ses montants | dates et solde prévu |
| Projet, lots | tous les montants | avancement, dates, participants, votes ; ni montant, ni part consommée, ni niveau |
| Demande de dépassement | son montant | son motif et sa réponse ; le montant pour son seul auteur |
| Cagnotte visée | celle de chacun | la sienne |
| Proposition d'un vote | prix, reste de l'enveloppe, dépassement du lot | son prix, pour voter |
| Mouvements, calendrier, accueil | tous | les siens |
| Aperçu d'une dépense | cycle, poste, comptes, projet, épargne | le solde prévu du cycle |

La règle est à trois endroits : le moteur (`masquer`, qui ne garde que les champs nommés : un champ nouveau reste vide tant qu'on
ne l'a pas ouvert), le budget partagé (`cycleEnSynthese`) et `vues.mjs` (`visible`). `api/test/famille-montants.test.mjs` lit toutes
les demandes de l'application avec un enfant et un observateur, et échoue au premier montant qui n'est pas à eux.

### Écrans et relais S5

Un relais par écran, dans `web/src/app/famille/tampon/`. Les composants ne reçoivent que des données prêtes à afficher.

`/famille` accueil · `membres` · `budget` · `plafonds` · `mouvements` · `recapitulatif` · `projets` (cartes par statut) ·
`projets/:id` (Tâches, Finances, Avis et votes, Programme) · `taches` · `votes` · `cloture` · `bilans` · `patrimoine` ·
`objectifs` · `calendrier` · `conseil` · `reglages`

Les pages suivent le modèle visuel commun Forecast (*Mon projet de vie*) : bandeau, onglets, tuiles de chiffres, cartes, et à droite une colonne d'outils
(priorité du moment, actions, filtres, créer, aller vers). Les composants restent ceux de l'application ou de `shared/` :
Budget Famille n'importe rien des autres applications N3. Les cartes de projet et de tâche se glissent d'un statut à l'autre ; chaque
carte propose aussi le changement par un menu, au clavier et au doigt.

Le **conseil de famille** est propre à cette application : six moments, chacun présenté par un membre présent. Il relit les
demandes existantes (accueil, votes, projets, tâches) et garde ce qui est retenu dans une photo du foyer ; il n'a pas de table.

## 3. Lots de livraison

1. **Socle** (PR à part) : partition partagée, annonce aux membres, lecture à une date, cadence trimestrielle.
2. **Base** : tables `FB_*`, procédures `PROC_FB_*`.
3. **Module et CHUB** : `api/src/modules/famille/`, demandes, contrats, droits.
4. **Interface** : `web/src/app/famille/`, relais, écrans, textes.
5. **Cas témoin** : « Voyage au Japon en famille », API et navigateur, puis tous les garde-fous.
6. **Mise en service** : fusion, sauvegarde et mise à jour du Mac, interface de démarrage sur Budget Famille.

7. **Version 1.3** : budget et patrimoine du foyer confiés aux middlewares, copies supprimées, données reprises.
8. **Interface au modèle visuel Forecast (historiquement BPM-Astra, désormais retirée)** : toutes les pages refaites, plafonds, tâches et votes sur leur propre page.
9. **Enveloppes confiées au Financement** : `FB_depassements` supprimée, données reprises ([relevés](../archives/releves/socle-financement-partage-2026-12-24.md)).

Les lots 2 à 5 forment une seconde PR : une application N3 suit la non-régression complète du mode socle.

## 4. Fiche d'inscription (Tome 8, annexe A)

| # | Rubrique | Budget Famille |
|:-:|---|---|
| 1 | Identité et préfixe SQL | `famille`, « Budget Famille », porte `/famille`, préfixe `FB_` (section technique dans `shared/applications/famille.json`) |
| 2 | Dépendances du socle | Middlewares Budget, Patrimoine et Financement (N2). Comptes, périodes et occurrences du moteur (M6), instantanés (M7), aperçu par écriture annulée. Aucune lecture ni écriture dans BPM |
| 3 | Schéma, états, gardes | 11 tables, listes d'états dans `shared/produit/etats-famille.mjs`, liens composites vérifiés en base |
| 4 | Calculs et lectures | **24 procédures `PROC_FB_*`** (dans `M_procedures`, + `PROC_FB_lot`), 8 lectures des middlewares, chiffres nommés dans `api/src/produit/calculs/famille.mjs` et `partage.mjs` |
| 5 | Catalogue CHUB | **72 demandes `CHUB.FAMILLE.*`**, contrats et champs générés |
| 6 | Cibles et interfaces | Interface n° 3 `famille`, parmi les 6 interfaces enregistrées (`2` `mon-projet-de-vie` standard, `3` `famille`, `4` `financement`, `5` `programme`, `6` `exploitation`, `7` `forge` ; `BPM-Astra` `id = 1` supprimée) |
| 7 | Réglages, droits et textes | Quatre rôles, réglages dans l'application, textes dans `api/src/produit/textes/contenus/famille/` |
| 8 | Activation et retrait | Paramètre `chub.interfaceActive` (`M_interfaces`, ids `2..7`) : `3` ouvre Budget Famille au lancement, `2` revient à l'interface standard *Mon projet de vie*. Aucune donnée n'est touchée |

## 5. Règles de calcul

- **Solde du cycle** : revenus moins dépenses communes payées par le budget du cycle. Une dépense payée par le patrimoine ou une
  cagnotte n'y entre pas.
- **Un paiement compte une fois.** Le budget d'un lot est le plus grand de deux montants : ce qui lui est réservé, ou ce qui
  est réglé et engagé. Régler l'hôtel ne retire donc rien de plus au disponible.
- **Part de chacun** : au centime près. Les centimes restants vont aux plus grands restes, la somme des parts vaut toujours le total.
- **Cycle clos** : ses chiffres viennent des lignes figées à la clôture. Les cycles se ferment dans l'ordre ; le résultat va au patrimoine.
- **Votes** : le résultat est compté en base. Une option au-dessus du budget de son lot demande l'accord d'un parent.
- **Argent de poche** : une dépense privée et son enveloppe ne sont lues que par le membre concerné.

## 6. Limites de cette version

- L'euro est la seule devise.
- Le foyer ne change pas de compte hôte.
- Un membre rejoint avec un code à lui transmettre ; aucun courriel n'est envoyé.
- Les notes et liens d'une dépense se joignent en texte ; aucun fichier n'est déposé.
- La version PDF du récapitulatif passe par l'impression du navigateur.

## 7. Preuves

| Preuve | Commande |
|---|---|
| Règles, droits, votes simultanés, isolement, exports | `api/test/famille-*.test.mjs` |
| « Voyage au Japon » à quatre fenêtres, 0 appel hors CHUB | `npm run e2e:famille` (aussi dans `e2e:ci`) |
| Écrans et gestes | `web/src/app/famille/*.spec.ts` |
| Mise à jour sans effet sur l'existant, durées | [relevés SQL](../archives/releves/v1-2-budget-famille-2026-12-23.md) |
| Même résultat qu'en 1.2.0 après le passage aux middlewares | [relevés 1.3](../archives/releves/v1-3-budget-patrimoine-partages-2026-12-23.md), `api/test/budget-partage.test.mjs`, `api/test/migration-budget-partage.test.mjs` |
| Mêmes chiffres après la refonte des pages | [relevés de l'interface](../archives/releves/famille-interface-2026-12-23.md), [argent](../archives/releves/famille-interface-argent-2026-12-24.md), [projets](../archives/releves/famille-interface-projets-2026-12-24.md), [épargne](../archives/releves/famille-interface-epargne-2026-12-24.md) |
