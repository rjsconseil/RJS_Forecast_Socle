# RJS Forecast 1.3

La version 1.3 ne change rien à l'écran. **Budget** et **Patrimoine**, les deux briques communes, servent maintenant BPM et Budget Famille. Les copies que Budget Famille avait pour elle seule ont disparu.

## Ce qui change dessous

- **Un seul modèle, les mêmes tables.** Le budget d'une personne et celui d'un groupe vivent dans les mêmes tables `MB_`, `MQ_` et `PT_`.
- **Budget** sait tenir un budget à plusieurs : participants, clés de répartition, qui doit combien à qui, cycle qui commence le jour choisi, clôture.
- **Patrimoine** sait tenir une épargne à plusieurs : versement de la clôture, retraits, objectifs, effort par mois.
- **Budget Famille** garde ce qui lui est propre : rôles, invitations, projets, votes, photos du récapitulatif, alertes et calendrier.
- **Une autre application peut s'en servir** sans copier de code. Un test le prouve avec une colocation fictive.

## Ce qui ne change pas

- Les écrans, les chiffres, les droits, les demandes et les adresses des deux applications.
- Un compte qui porte un foyer garde son budget personnel à part : aucun des deux ne voit les lignes de l'autre.
- Le temps d'enregistrement.

## Pour passer de 1.2 à 1.3

La base se réinstalle : `npm run base:mettre-a-jour`, site arrêté, sauvegarde, réinstalle et recharge. Les données de Budget Famille passent dans les tables communes pendant cette étape.

[Relevés SQL et comparaisons](../releves/v1-3-budget-patrimoine-partages-2026-12-23.md) · [dossier de Budget Famille](../../applications/budget-famille.md) · [journal des changements](../../../CHANGELOG.md) · [version 1.2](VERSION-1.2.md)
