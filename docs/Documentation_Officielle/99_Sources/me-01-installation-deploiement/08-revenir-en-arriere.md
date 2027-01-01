---
titre: Revenir en arrière
chapeau: Rien n'est effacé. On restaure à côté, on compare, puis on échange les noms.
---
## Annuler une mise à jour

**Si rien ne presse :** annuler la PR sur GitHub (bouton « Revert »), puis faire une mise à jour normale. Aucune saisie n'est perdue.

**Si le site doit repartir tout de suite :**

1. Arrêter le site.
2. Revenir au code précédent : `git reset --keep <numéro>`, puis `npm ci`, `npm ci --prefix web` et `npm run build`.
3. Si la base avait changé, la ramener elle aussi, comme indiqué ci-dessous.
4. `npm run base:verifier`, puis relancer.

| Des saisies depuis la mise à jour ? | Geste |
|---|---|
| Oui, à garder | `npm run base:mettre-a-jour`, lancé avec le code précédent |
| Non | Remettre `<base>_avant_<date>` à sa place, par échange de noms |

## Restaurer une sauvegarde

1. Restaurer dans une base voisine : `TARGET_PG_URL=… ./deploy/restore-pg.sh <fichier.dump>`. L'empreinte est contrôlée. Sans le message « Restauration vérifiée », supprimer cette base voisine et recommencer.
2. Comparer les deux bases. Ce qui a été saisi après la sauvegarde manque.
3. Arrêter tous les programmes, échanger les noms, vérifier, relancer.

:::attention Arrêter tous les programmes
La façade, chaque CHUB, la jambe 2, 2IAM et Financement gardent une connexion ouverte. PostgreSQL refuse l'échange s'il en reste une.
:::

Les commandes exactes, à copier, sont dans `docs/SAUVEGARDE-ET-RETOUR-ARRIERE.md`.

:::limite Sans sauvegarde, pas de restauration
Quand `SOCLE_SAUVEGARDES=non`, seule la base d'avant une mise à jour peut servir de recours.
:::

## Ce que l'outil fait seul

Si un contrôle échoue juste après le changement de base, avant l'ouverture, `livrer:deployer` remet la base précédente. Une fois le site ouvert, le retour est toujours une décision humaine.
