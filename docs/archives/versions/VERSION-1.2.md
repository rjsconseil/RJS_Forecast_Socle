# RJS Forecast 1.2

La version 1.2 ajoute une deuxième application métier à côté de BPM : **Budget Famille**. Elle a ses tables, ses calculs et ses écrans. BPM-Astra et Mon projet de vie gardent les leurs, avec les mêmes chiffres.

## Ce que tu vois

- **Un foyer à plusieurs comptes.** Chaque membre rejoint avec un code et reçoit un rôle : parent pilote, co-pilote, contributeur ou observateur. Ce qu'un membre fait se voit chez les autres sans recharger.
- **Un budget partagé.** Revenus, charges qui reviennent, postes et plafonds. Quatre façons de partager les dépenses, réglables par poste, et « qui doit combien, à qui ».
- **L'effet avant la validation.** Une dépense montre d'abord ce qu'elle change : solde du cycle, plafond du poste, part de chacun, budget du projet.
- **Des projets décidés ensemble.** Idées, avis motivés, quatre modes de vote. La décision crée le budget et la tâche ; le paiement n'est compté qu'une fois.
- **Un récapitulatif à la date choisie.** À l'écran, en photo comparable, à imprimer, en texte ou en tableur.
- **Clôture, bilans, patrimoine, objectifs et calendrier** du foyer.

## Ce qui la tient

- Tous les échanges passent par CHUB : 62 demandes `CHUB.FAMILLE.*`, aucun appel ailleurs.
- Tous les montants et les votes sont calculés par PostgreSQL.
- Un cas témoin permanent, « Voyage au Japon en famille », ouvre quatre fenêtres et rejoue tout le parcours à chaque PR.

## Ses limites connues

- L'euro est la seule devise, et le foyer ne change pas de compte hôte.
- L'invitation est un code à transmettre : aucun courriel n'est envoyé.
- Une dépense accepte des notes et des liens, pas de fichier.
- Un nouveau mouvement s'enregistre en 0,2 seconde environ dans un foyer de 500 mouvements, et plus lentement au-delà.

## Pour passer de 1.1 à 1.2

La base se réinstalle : `npm run base:mettre-a-jour`, site arrêté, sauvegarde, réinstalle et recharge. L'interface ouverte au lancement se choisit dans Réglages ; revenir à la précédente ne touche aucune donnée.

[Dossier de l'application](../../applications/budget-famille.md) · [relevés SQL](../releves/v1-2-budget-famille-2026-12-23.md) · [journal des changements](../../../CHANGELOG.md) · [version 1.1](VERSION-1.1.md)
