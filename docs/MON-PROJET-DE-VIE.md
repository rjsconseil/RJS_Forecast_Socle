# Mon projet de vie — navigation et budget récurrent

Mise à jour du 15 décembre 2026 (actualisée V2.0). Les changements de navigation concernent `/mon-projet-de-vie`, devenue l'interface standard de la plateforme (BPM-Astra ayant été retirée). Toutes les interfaces s'appuient sur les commandes CHUB du serveur.

## Où se trouve chaque fonction

| Rubrique | Page | Sous-pages du menu | Autres accès |
| --- | --- | --- | --- |
| Quotidien | Mon quotidien | Budget récurrent, Mouvements | Les cinq étapes du cycle restent visibles sur l'accueil. |
| Quotidien | Patrimoine | Objectif et projection | Objectifs datés |
| Quotidien | Calendrier | Tâches | Les tâches libres peuvent être rattachées ensuite à un projet. |
| Mes projets | Projets de la vie | | Règlements, fiche, budget et tâches du projet |
| Cycles | Clôture du cycle | Bilans | Réglages du cycle |

La [déclaration du parcours](../web/src/app/mon-projet-de-vie/mpv-parcours.ts) distingue deux ordres. `MPV_ETAPES` décrit la progression métier du cycle. `MPV_RUBRIQUES` détermine l'ordre du menu, des onglets et des flèches de navigation. Dès l’arrivée sur Mon quotidien, Budget récurrent et Mouvements sont dépliés. Un clic sur une page principale ouvre uniquement son groupe. Un lien direct vers une sous-page ouvre son groupe et conserve les icônes. Le Navigation system garde les sous-pages avec leur parent en cas de personnalisation. Chaque route charge son écran dans le cadre de l'interface. Les éditeurs et les services partagés passent par le contrat de BPM.

## Mouvements

Le [composant Mouvements](../web/src/app/mon-projet-de-vie/pages/vivre/mpv-mouvements.page.ts) sélectionne le volet actif. Le registre permet de cliquer directement sur la jauge d'un poste ou de fixer son premier plafond. La fenêtre relit les montants du cycle entier et la révision du budget avant la modification. Les filtres de la liste ne changent pas le montant consommé du poste.

| Ancienne adresse relative | Destination relative |
| --- | --- |
| `/plafonds` | `/mouvements?volet=plafonds` |
| `/plafonds/postes` | `/mouvements?volet=postes` |
| `/plafonds/:poste` | `/mouvements?volet=poste&poste=:poste` |

Le volet Plafonds réunit le bilan des postes, les indicateurs de consommation et les commandes pour fixer, modifier et retirer un plafond. Postes et sources présente le catalogue commun et permet de créer des postes personnels de charge ou de revenu. Le détail reste accessible depuis le nom du poste. La période et les filtres suivent le passage d'un volet à l'autre.

## Règle d'initialisation

Le [middleware Budget](../api/src/modules/budget/structure.mjs) applique la règle au budget de vie, quelle que soit l'interface utilisée. Le plafond s'applique **au poste de dépenses**. Deux charges du même poste partagent la même limite.

- À la création, le montant initial reprend le total « Entrées » du budget récurrent, en centimes. Le serveur utilise la formule réglée `bpm.entreesType` et, à défaut, la somme des moyennes mensuelles des revenus récurrents actifs. Les encaissements ponctuels et les règlements sont exclus.
- Pour une entrée mensuelle de 2 350 € et une première charge de 42 €, le poste reçoit un plafond de 2 350 €. Avec 42 € engagés, il reste 2 308 €.
- Si les entrées sont nulles, le poste attend la première entrée positive : la ligne correspondante dans `M_budget_caps` passe en état `pending`. Un retrait explicite la passe en état `removed` (sans suppression physique, jamais réinitialisée automatiquement).
- Une nouvelle charge conserve un plafond existant et respecte un retrait explicite. Un changement de revenus ne recalcule pas les plafonds déjà fixés. Aucun traitement rétroactif n'est lancé sur les charges existantes.
- L'assistant calcule le total après les lignes du lot puis applique les choix explicites. L'éditeur qui envoie des lignes individuelles enregistre les nouveaux revenus en premier.

## Réglages et présentation

Le menu principal reste au-dessus des réglages et de RJSF TM. Il reprend la dernière interface Forecast ouverte dans l’onglet. Sans historique, il affiche Mon projet de vie.

La zone [Réglages](../web/src/app/reglages/reglages.routes.ts) est servie sous `/reglages`, avec les droits de l'utilisateur. La [présentation commune](../web/src/app/presentation/styles) s'applique via `data-presentation="forecast"`. Les classes CSS internes compatibles avec Astra restent utilisables.

Les clés de texte communes aux écrans ont été regroupées par fonction. Les [anciens préfixes](../api/src/moteur/m_services/m_texte/m_cles_historiques.mjs) sont convertis à la lecture des personnalisations, sans réécrire leur historique. La clé publique `libelle.bpm.bilans.enveloppe-attribuee` reste stable pour le contrat des enveloppes. Les textes partagés restent dans le standard. Les différences propres à l'interface sont dans le catalogue de Mon projet de vie.

Après modification des textes ou des déclarations de page, lancer `npm run textes:site`. Les libellés des déclarations sont disponibles dès le démarrage. L'API fournit le contenu en vigueur : à l'ouverture, les textes communs et ceux de l'interface ouverte ; ceux d'une autre interface au moment d'y entrer ([fonctionnement](socle/rjsf-texte-management.md#ce-que-chaque-interface-charge)). Le catalogue d'origine complet est un module chargé à la demande par les réglages ou en secours, notamment si le serveur demande une authentification.

## Vérification sur une copie de travail

- `npm run build && npm run e2e:mpv` exerce le parcours autonome dans Chromium sur une base temporaire. Il couvre le cap patrimonial, le menu, les favoris, un poste personnel, une entrée, une charge, le plafond automatique, sa modification et son retrait, puis les trois volets sur écran étroit.
- `npm run e2e:ci` exécute le Navigation system, Mon projet de vie, Budget Famille, Programme, Exploitation et le scénario des projets sur plusieurs cycles (BPM-Astra ayant été supprimée du dépôt).
- [Tests de plafonds](../api/test/caps.test.mjs) et [tests du registre](../web/src/app/mon-projet-de-vie/pages/vivre/mpv-mouvements.page.spec.ts) couvrent notamment les charges multiples, l'absence de revenus et les filtres.
