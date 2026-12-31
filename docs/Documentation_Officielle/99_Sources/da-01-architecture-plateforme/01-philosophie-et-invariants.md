---
titre: Six règles qui tiennent la plateforme
chapeau: Six règles non négociables, chacune vérifiée par un contrôle automatique, font que la voie la plus simple pour développer est aussi la plus propre.
---
## Des couches qui ne connaissent que leur voisine

RJS Forecast est un assemblage de couches. Chacune ne connaît que sa voisine immédiate et n'expose qu'une petite surface, contrôlée à chaque modification. Une nouveauté s'ajoute à côté de l'existant, jamais comme un cas particulier au milieu.

{{figure: six-couches | Les six couches d'un CHUB. :: Les calculs sont en bas, dans PostgreSQL ; toutes les demandes passent par CHUB ; les écrans restent séparés du serveur.}}

## Les six règles

1. **Aucun calcul métier hors de PostgreSQL.** Ni un écran ni un service JavaScript ne calcule un solde, un plafond ou une projection. Toute formule vit dans une procédure de la base.
2. **Des moteurs séparés.** Le moteur du site (`M_`), le moteur de Financement (`F_`) et le moteur 2IAM (`2M_`) ne partagent aucune ligne de code. Chacun peut être extrait et installé seul.
3. **CHUB, passage unique.** Toutes les demandes du navigateur passent par trois adresses. Les anciennes routes directes répondent `404`.
4. **Des écrans qui ne parlent pas au réseau.** Un composant affiche ; son relais appelle CHUB. C'est la Frontière n° 1.
5. **Rien en dur.** Textes, couleurs, formats et seuils sont des réglages, jamais des valeurs écrites dans un écran.
6. **Un contrat qui ne fait qu'ajouter.** Une route, une demande ou un champ existant ne disparaît pas et ne change pas de sens.

Une septième règle vaut pour la croissance : **un CHUB n'emprunte rien à un autre**. Elle est développée dans `RJSF-DA-02`.

## La preuve par le contrôle

Ces règles ne reposent pas sur la mémoire de l'équipe. Une trentaine de contrôles statiques, les essais de l'API sur PostgreSQL 17, les essais du site et des parcours complets dans Chromium bloquent toute modification qui les enfreindrait. Le chapitre 10 les détaille.

:::retenir
Sur RJS Forecast, l'architecture s'exécute : un écart de couche, de préfixe, de calcul ou de texte est refusé avant d'atteindre la branche principale.
:::

:::detail
Les nombres de référence sont dans `docs/socle/CHIFFRES-DE-LA-BIBLE.md`, généré depuis le code. Les contrôles sont les scripts `scripts/controle-*.mjs`.
:::
