# Budget Famille — dossier de cadrage

Application métier N3 « Budget Famille » : identifiant `famille`, demandes `CHUB.FAMILLE.*`, tables `FB_*`, adresse
`/famille`. Elle vit à côté de BPM sans le lire ni l'écrire. Tout échange réseau passe par CHUB.

## 1. Écarts entre le socle et le besoin

| Besoin | Déjà là | Ce qui manque | Traitement |
|---|---|---|---|
| Un foyer partagé entre plusieurs comptes | Une partition par compte (P5), étanche | Ouvrir une partition à des membres invités | **Socle** : « partition partagée ». Un module N3 déclare où sont ses membres ; HTTP trouve la partition du foyer, garde l'identité réelle de la personne (`ctx.acteurId`) et refuse tout autre compte |
| Votes et avis visibles en direct chez tous | Flux SSE par compte | Prévenir les autres membres | **Socle** : l'annonce d'un changement part à tous les comptes de la partition partagée, pour ce module seulement |
| Récapitulatif à une date choisie | Lectures calculées au jour J | Lire une procédure à une autre date | **Socle** : `socle.lectureAu(ctx, nom, jour)`, mêmes procédures, même contrôle P1 |
| Cadence trimestrielle | `M_FUNC_occurrences` : jour, semaine, mois, an | Le trimestre | **Socle** : cadence `quarterly` dans le générateur M6 |
| Préfixe `FB_` | Une table prend le préfixe de sa section | La section de l'application | Section technique `famille` (`FB`) dans `shared/sections.json` |
| Rôles, clés de répartition, équilibrage | Aucun | Tout | **N3** : `FB_membres`, `FB_parts`, `FUNC_FB_*` |
| Projets et tâches | N1 (`MP_core_projects`, `MP_tasks`) | Votes, lots, plusieurs financements | **N3** : tables propres. Écrire dans N1 ferait apparaître les projets de la famille dans le BPM du compte fondateur |
| Enveloppe d'un projet | N2 Financement : un seul financeur | Cycle, patrimoine et cagnottes ensemble | **N3** : `FB_projets`, `FB_lots`, `FB_depassements`, avec les mêmes trois soldes que N2 |
| Cycle ancré, échéances | M6 : `M_FUNC_periode_*`, `M_FUNC_occurrences` | Rien | Réutilisés tels quels |
| Clôture figée, photo à date | M7 : instantané d'une entité | Comparer deux photos ligne à ligne | **N3** : `FB_photos` et `FB_photo_lignes`, copies exactes des lignes calculées en base |
| Aperçu avant validation | `om.simulate` (écriture annulée) | Rien | Réutilisé pour les mouvements, l'arbitrage et la simulation d'un effort |
| Téléchargements | Transport CHUB n° 3 | Rien | HTML imprimable, Markdown, CSV |

Choix : le foyer vit dans la partition du compte qui le crée. Pas de faux compte technique, pas de copie entre comptes.
Un compte appartient à un seul foyer actif. Changer le foyer de compte hôte n'est pas prévu dans cette version.

## 2. Modèle, procédures, demandes et écrans

### Tables

`FB_foyers`, `FB_membres`, `FB_postes`, `FB_parts`, `FB_series`, `FB_mouvements`, `FB_pieces`, `FB_projets`,
`FB_participants`, `FB_lots`, `FB_jalons` (tâches, jalons et activités), `FB_sujets`, `FB_options`, `FB_avis`, `FB_votes`,
`FB_depassements`, `FB_patrimoine`, `FB_objectifs`, `FB_photos`, `FB_photo_lignes`.

Un paiement est écrit une seule fois, dans `FB_mouvements`. Lots, postes, membres, projets et patrimoine le lisent.

### Procédures

| Procédure | Rend |
|---|---|
| `PROC_FB_echeances` | Mouvements saisis et occurrences à venir, avec cycle, poste, retard |
| `PROC_FB_cycles` | Synthèse par cycle et par périmètre (tout, hors projets, sans un projet) |
| `PROC_FB_postes` | Prévu, engagé, réglé, plafond, marge par cycle et par poste |
| `PROC_FB_membres` | Attendu, versé, payé, écart par cycle et par membre |
| `PROC_FB_equilibre` | Qui doit combien, et à qui |
| `PROC_FB_projets`, `PROC_FB_lots` | Les trois soldes d'un projet et ceux de chaque lot |
| `PROC_FB_sujets`, `PROC_FB_options` | Participation, quorum, scores, rang, option retenue |
| `PROC_FB_attentes` | Votes et avis attendus de chaque membre |
| `PROC_FB_patrimoine`, `PROC_FB_objectifs` | Stock, montant sécurisé, progression, effort mensuel |
| `PROC_FB_alertes`, `PROC_FB_calendrier` | Points d'attention, agenda du foyer |

### Demandes `CHUB.FAMILLE.*`

| Domaine | Lectures (A1–A3) | Aperçus et décisions (A4–A8) |
|---|---|---|
| Foyer | `FOYER.LIRE`, `MEMBRES.LIRE`, `COCKPIT.LIRE` | `FOYER.CREER`, `FOYER.CONFIGURER`, `MEMBRES.INVITER`, `MEMBRES.REJOINDRE`, `MEMBRES.MODIFIER`, `CLES.CONFIGURER` |
| Budget | `BUDGET.LIRE`, `POSTES.EXPLIQUER` | `POSTES.CREER`, `POSTES.MODIFIER`, `SERIES.CREER`, `SERIES.MODIFIER`, `SERIES.ARRETER` |
| Mouvements | `MOUVEMENTS.LISTER`, `MOUVEMENTS.FICHE.LIRE` | `MOUVEMENTS.APERCEVOIR`, `MOUVEMENTS.CREER`, `.MODIFIER`, `.REGLER`, `.ANNULER_REGLEMENT`, `.ECARTER`, `.RETABLIR`, `.JOINDRE` |
| Récapitulatif | `RECAPITULATIF.LIRE`, `PHOTOS.LISTER`, `PHOTOS.COMPARER` | `PHOTOS.PRENDRE`, `RECAPITULATIF.EXPORTER_HTML`, `.EXPORTER_MARKDOWN`, `.EXPORTER_CSV` |
| Projets | `PROJETS.LISTER`, `PROJETS.LIRE` | `PROJETS.CREER`, `.MODIFIER`, `.STATUER`, `LOTS.CREER`, `LOTS.MODIFIER`, `JALONS.CREER`, `JALONS.MODIFIER`, `DEPASSEMENTS.DEMANDER`, `DEPASSEMENTS.DECIDER` |
| Décisions | (dans `PROJETS.LIRE`) | `SUJETS.CREER`, `SUJETS.MODIFIER`, `SUJETS.RELANCER`, `SUJETS.APERCEVOIR`, `SUJETS.CLORE`, `OPTIONS.PROPOSER`, `OPTIONS.MODIFIER`, `AVIS.DONNER`, `VOTES.EXPRIMER` |
| Cycles | `CLOTURE.LIRE`, `BILANS.LIRE` | `CLOTURE.VALIDER` |
| Patrimoine | `PATRIMOINE.LIRE` | `PATRIMOINE.MOUVEMENTER`, `PATRIMOINE.SIMULER`, `OBJECTIFS.CREER`, `OBJECTIFS.MODIFIER` |
| Calendrier | `CALENDRIER.LIRE` | |

### Rôles

| Geste | Parent pilote | Co-pilote | Contributeur | Observateur |
|---|---|---|---|---|
| Configurer le foyer, les clés, les plafonds, les rôles | oui | non | non | non |
| Saisir et régler, créer un projet, arbitrer, valider une clôture | oui | oui | non | non |
| Proposer une option, donner un avis | oui | oui | oui | suggérer et réagir |
| Voter | oui | oui | oui | sur ses projets |
| Voir le budget | complet | complet | selon son réglage | synthèse |

### Écrans et relais S5

Un relais par écran, dans `web/src/app/famille/tampon/`. Les composants ne reçoivent que des données prêtes à afficher.

`/famille` cockpit · `membres` · `budget` · `mouvements` · `recapitulatif` · `projets` · `projets/:id` (Finances, Idées et
votes, Programme) · `cloture` · `bilans` · `patrimoine` · `objectifs` · `calendrier` · `reglages`

## 3. Lots de livraison

1. **Socle** (PR à part) : partition partagée, annonce aux membres, lecture à une date, cadence trimestrielle.
2. **Base** : tables `FB_*`, procédures `PROC_FB_*`.
3. **Module et CHUB** : `api/src/modules/famille/`, demandes, contrats, droits.
4. **Interface** : `web/src/app/famille/`, relais, écrans, textes.
5. **Cas témoin** : « Voyage au Japon en famille », API et navigateur, puis tous les garde-fous.
6. **Mise en service** : fusion, sauvegarde et mise à jour du Mac, interface de démarrage sur Budget Famille.

Les lots 2 à 5 forment une seconde PR : une application N3 suit la non-régression complète du mode socle.
