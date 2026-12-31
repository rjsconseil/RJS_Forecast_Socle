---
titre: Trois moteurs séparés
chapeau: Un moteur est un ensemble autonome, base et code, qui ne connaît aucune application. La plateforme en compte trois, sans une ligne commune.
pieces: `M_`, `M_EXT_`, `F_`, `F_EXT_`, `m_shell`
---
## Trois métiers

| | Moteur du site | Moteur de Financement | Moteur 2IAM |
|---|---|---|---|
| Ce qu'il sait faire | Régler, calculer, écrire, lire, dater, projeter | Tenir des enveloppes, de l'ouverture à la clôture | Décrire les écrans et les actionner pour une IA |
| Préfixes | `M_`, `m_` | `F_`, `f_` | `2M_`, `2m_` |
| Dossier | `m_moteur/` | `f_moteur/` | `2m_moteur/` |
| Schéma | Celui de son CHUB | `Financement`, une copie par CHUB | `2IAM`, un seul pour tous |
| Organes | M1 à M9 | F1 à F10 | 2M1 à 2M10 |
| Service à part | Non : il vit dans chaque serveur | Port 3440 | Port 3430 |
| Manuel | `RJSF-MR-01` | `RJSF-MR-02` | `RJSF-MR-03` |

{{figure: trois-moteurs | Les trois moteurs et leur frontière. :: Chacun a une partie générale, une partie spécialisée et ses propres prises. Aucun n'importe un autre.}}

## Pourquoi ne rien mettre en commun

Les trois moteurs ont des besoins proches : réglages, formules, journal, reçus. Partager ce code serait tentant, et c'est interdit. Une pièce commune empêcherait de sortir un moteur sans emporter un morceau d'un autre. La ressemblance est voulue, la dépendance ne l'est pas.

Le contrôle `npm run controle:moteur -- --verifier` le vérifie sur tout le dépôt : hors de son dossier, aucun nom ne porte le préfixe d'un moteur ; dans son dossier, un moteur n'importe que lui-même et Node.

## Les prises

Un moteur ne se modifie pas pour accueillir une application : on se branche sur ses prises. Elles s'appellent `M_EXT_*`, `F_EXT_*` et `2M_EXT_*`. Une prise dit ce qu'elle attend, l'application fournit la pièce, et le moteur reste ignorant de qui la fournit. Voir {{MR-01 § 14}} et {{MR-02 § 14}}.

## Le chemin d'un calcul d'enveloppe

Le Financement est le seul moteur dont les données vivent à côté de celles du site. Le service N2 `financement` verse les entrées dans le schéma du moteur, celui-ci calcule, et le site lit les résultats. Tout se passe dans la même transaction : l'enveloppe et l'opération qui la consomme ne peuvent pas diverger.

:::retenir
Un simple filtre sur le préfixe suffit à extraire un moteur. C'est la preuve que la séparation est réelle, et le banc autonome la rejoue à chaque contrôle.
:::
