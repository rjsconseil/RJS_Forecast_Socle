# Relevés — montants de Budget Famille cachés dès le serveur (24 décembre 2026)

Mode socle. Comparaison avec le lot précédent (enveloppes dans Financement), même parcours rejoué sur des bases d'essai jetables.
Aucune requête SQL ne change : le tri se fait dans les vues de l'application, sur des lignes déjà lues.

## Réponses comparées

6 444 réponses du parcours complet, pour six comptes.

| Compte | Vue du budget | Réponses qui changent |
|---|---|---|
| Alice, Bruno | parents | 0 |
| Dany | contributeur, budget complet | 0 |
| Chloé | contributrice, synthèse | 923 |
| Olga | observatrice | 164 |
| Compte extérieur | aucun foyer | 0 |

Dans ces 1 087 réponses : des montants rendus vides, des lignes qui ne sont pas à la personne en moins, et les compteurs qui
suivent. Aucune valeur modifiée, aucune ligne ajoutée, aucun champ retiré : un chiffre caché reste présent, vide.

Dans toutes les réponses de Chloé et d'Olga, les seuls montants qui restent : le solde prévu du cycle, leurs propres comptes,
leur argent de poche, leurs mouvements, leur demande de dépassement, la cagnotte qu'ils visent, et le prix des propositions à voter.

## Ce qui sortait encore, et ne sort plus

| Lecture | Montants |
|---|---|
| `PROJETS.LISTER`, `PROJETS.LIRE`, `COCKPIT.LIRE` | les 3 parts de l'enveloppe et 22 montants par projet, la part consommée, le niveau |
| `PROJETS.LIRE` | 7 montants par lot, cagnottes visées des autres, dépassements demandés par les autres |
| `PROJETS.LIRE`, `SUJETS.LISTER` | reste après la proposition, dépassement du lot |
| `MOUVEMENTS.LISTER`, `MOUVEMENTS.FICHE.LIRE`, `CALENDRIER.LIRE`, `COCKPIT.LIRE` | les dépenses des autres dans un projet commun |
| `MEMBRES.LIRE` | reçu, dépensé et solde réel du cycle : absent du plan, trouvé par le nouvel essai |
| `MOUVEMENTS.APERCEVOIR` | les mêmes chiffres du cycle, le total et le plafond du poste, l'épargne du foyer : absent du plan, trouvé en relisant |

## Garde-fou

`api/test/famille-montants.test.mjs` lit toutes les demandes de lecture de l'application avec les deux comptes et relève chaque
montant, où qu'il soit. Une lecture ajoutée plus tard y passe d'elle-même. Il vérifie aussi l'aperçu d'une dépense, et le refus des
autres aperçus et des récapitulatifs à télécharger. Les écrans sont essayés avec les vraies réponses d'un enfant
(`web/src/app/famille/famille-enfant.spec.ts`).
