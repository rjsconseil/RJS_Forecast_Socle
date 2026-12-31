---
titre: De la formule au calcul
chapeau: Vingt-deux formules donnent tous les chiffres d'une enveloppe. Elles suivent le même chemin que dans le Moteur du site, avec une exigence de plus : chacune porte un exemple, qui la prouve.
image: l'atelier, où une consigne devient un réglage que le moteur sait exécuter
origine: le chapitre 7 de RJSF-MR-01 : même langage, même arbre, même précompilateur
pieces: `F_formulas`, `F_formula_values`, `F_treatments`, `F_FUNC_formula_sql`, `F_PROC_compile_treatments`
---
## Une règle que l'on peut lire

Voici comment le moteur calcule ce qu'il reste à attribuer dans une enveloppe :

```formule
ceiling - reserved - outsideItems
```

Le plafond, moins ce que réservent les sous-éléments, moins les dépenses qui ne sont rattachées à aucun. La formule s'appelle `envelopes.available`. Le langage est celui du Moteur du site, traduit en anglais.

| Dans ce moteur | Dans le Moteur du site | Ce que fait le mot |
|---|---|---|
| `if(condition, a, b)` | `si` | Choisit entre deux valeurs |
| `min`, `max`, `abs` | `min`, `max`, `abs` | Le plus petit, le plus grand, la valeur sans signe |
| `round`, `roundUp`, `roundDown` | `arrondi`, `arrondiSup`, `arrondiInf` | Arrondit au plus près, vers le haut, vers le bas |
| `percent(part, tout)` | `pourcentage` | Donne une part en pourcentage |
| `power(a, b)` | `puissance` | Élève à une puissance |
| `unknown()`, `ifUnknown(a, b)` | `inconnu`, `siInconnu` | Dit qu'on ne sait pas, ou propose une autre valeur |

Onze mots, les quatre opérations, des comparaisons et des parenthèses. Rien d'autre ne passe : une formule ne peut ni lire une table, ni exécuter du code.

## Une formule porte sa preuve

Chaque formule est livrée avec un exemple : des valeurs d'entrée et le résultat attendu. Pour le disponible, l'exemple dit : un plafond de 6 000, une réserve de 4 650, rien hors des sous-éléments, donc 1 350.

L'exemple sert trois fois.

- **Il déclare les entrées.** Une formule ne peut citer que les noms présents dans son exemple. Il n'y a pas de liste à tenir à côté.
- **Il la vérifie.** Un test recalcule chaque exemple et compare.
- **Il l'explique.** Quand on lit une formule changée, le moteur recalcule l'exemple avec le nouveau texte. On voit l'effet avant même de regarder ses propres chiffres.

:::exemple
Appliquée à l'enveloppe de Léa, la même formule donne : 600 − 500 − 0 = 100 €. Si l'on accorde un dépassement de 30 € et que les roues prennent 30 € de plus, le plafond passe à 630, la réserve à 630, et le disponible à 0.
:::

## Un arbre, deux langages

{{figure: formule-deux-langages | Une seule règle, exécutée à deux endroits. :: Comme dans le Moteur du site, le texte est lu une fois, puis parcouru ou traduit.}}

Le texte devient un arbre. Le serveur sait le parcourir, la base en reçoit la traduction en SQL. Un test calcule les mêmes formules des deux côtés et refuse la moindre différence. Même l'arrondi d'une moitié est fixé : elle va toujours vers le haut, −2,5 devient −2.

## Un résultat inconnu reste inconnu

La règle est reprise telle quelle. Une entrée absente donne un résultat inconnu, une division par zéro aussi. L'effort périodique d'une enveloppe sans étalement n'est pas de zéro euro : il n'existe pas.

Le SQL demandait ici une attention particulière. PostgreSQL, quand on lui demande le plus petit de deux nombres dont l'un est inconnu, répond l'autre. Le traducteur l'en empêche, sans quoi un chiffre faux aurait pris l'air d'un chiffre juste.

## Le précompilateur

Dans un piston, une règle est appelée par son nom. Le mot est [[@formula <- @formule]].

```sql
@formula(envelopes.available | ceiling => x.ceiling, reserved => b.reserved,
                               outsideItems => b.outside) AS "availableCents"
```

{{figure: precompilateur | Le précompilateur met la règle à la place de son nom. :: Le chemin est celui du Moteur du site. Le modèle garde des repères numérotés, et chaque appel est rangé à côté.}}

[[F_PROC_compile_treatments <- M_PROC_compile_treatments]] prend le modèle rangé dans `F_treatments`, y écrit les formules en vigueur, et crée une fonction ordinaire dont la base garde le plan. Il est plus strict que son modèle : un appel doit donner **toutes** les valeurs de la formule, et aucune autre. Un oubli arrête l'installation au lieu de donner un résultat inconnu un an plus tard.

Quatre variantes existent à côté : `@sum` additionne, `@sum_where` additionne sous condition, `@formula_raw` et `@sum_raw` n'arrondissent pas. Un dernier repère, `@code`, met à la place d'un mot du moteur celui que l'hôte emploie. Le chapitre 9 y revient.

## Quand une formule change

1. Le texte est lu. Une erreur est expliquée : caractère inattendu, parenthèse manquante, valeur inconnue, avec la liste de celles qui existent.
2. Le texte et sa traduction sont rangés dans `F_formula_values`. La formule d'usine reste dans `F_formulas`.
3. Le déclencheur `F_TRIG_recompile` réveille le précompilateur, dans la même transaction.
4. Seuls les pistons dont le texte a vraiment changé sont refaits.
5. Les résultats gardés vieillissent d'eux-mêmes, car l'empreinte des pistons fait partie de la leur (chapitre 8).

:::retenir
Même langage et même chemin que dans le Moteur du site. En plus, chaque formule porte un exemple qui dit ce qu'elle attend et prouve ce qu'elle rend.
:::

:::detail
**Dans le code :** `f_moteur/shared/f_formulas.mjs` pour la lecture et le calcul, `f_formulas_sql.mjs` pour la traduction, `f_moteur/base-de-donnees/f_macros.mjs` pour les appels. **Dans la base :** `f_core.sql`, première partie. **La liste :** RJSF-RP-01 donne les 22 formules, leur exemple et la formule `financement.…` du site qui leur correspond.
:::
