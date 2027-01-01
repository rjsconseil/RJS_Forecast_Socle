---
titre: Numéros et identifiants
chapeau: Le code ne porte qu'un numéro. Le nom lisible vit dans la base et la correspondance entre les deux est contrôlée.
---
## Un attribut, rien d'autre

Dans le code de l'écran, un contrôle porte seulement son numéro : `rjs2iam="46"`. Aucune règle 2IAM n'est écrite dans une application.

## Lire un identifiant

{{figure: identifiant | Un identifiant 2IAM, morceau par morceau. :: Le dernier chiffre de la séquence indique combien de chiffres la précèdent.}}

| Morceau | Règle |
|---|---|
| Espace | `N3` pour une application, `N2` pour un service |
| Trigramme | Trois majuscules, une par module : `FRG`, `MPV`, `FAM`, `FNR`, `PRG`, `EXP`… |
| Séquence | Le nombre, suivi de son nombre de chiffres : 45 s'écrit `452` |
| Fin | `END` si l'identifiant s'arrête, `AND` s'il continue |
| Attribut | Après `AND`, le nom porté par le code |

La grammaire et la liste des trigrammes sont dans `shared/produit/2iam-codec.mjs`.

## Deux garanties

- **La somme des numéros est connue.** Pour Mon projet de vie, 1 à 115 donnent 6 670 ; pour Forge, 1 à 94 donnent 4 465. Un numéro perdu ou doublé se voit aussitôt.
- **L'aller-retour est exact.** Passer du code à la base puis revenir au code redonne le même fichier, au caractère près. Un fichier modifié entre-temps est refusé (`409 STALE_VERSION`).

## Ajouter un contrôle

1. La Forge réserve un numéro et fabrique l'identifiant.
2. L'écran reçoit l'attribut `rjs2iam`.
3. La réconciliation met à jour la base et le fichier de correspondance.
4. Le contrôle de cohérence doit rendre zéro anomalie.
