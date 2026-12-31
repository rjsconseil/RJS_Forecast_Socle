---
titre: De la formule au calcul
chapeau: Une règle de calcul est écrite une seule fois, dans un langage lisible. Le Moteur se charge de la faire tourner dans le serveur et dans la base, et de la refaire partout quand elle change.
image: l'atelier, où une nouvelle consigne devient un réglage que le moteur sait exécuter
pieces: `M_formulas`, `M_treatments`, `M_FUNC_formula_sql`, `M_PROC_compile_treatments`, `M_PROC_declare_treatment`
---
## Une règle que l'on peut lire

Voici la règle qui donne la marge d'un poste du budget :

```formule
plafond - paye - aPayer
```

Elle a un nom, `budget.marge`. Elle se lit sans rien connaître à l'informatique. Elle peut être modifiée depuis les réglages, avec un aperçu sur un exemple avant d'enregistrer.

Le langage est volontairement petit : les quatre opérations, des parenthèses, des comparaisons et une dizaine de mots.

| Mot | Ce qu'il fait | Exemple |
|---|---|---|
| `si(condition, a, b)` | Choisit entre deux valeurs | `si(estEntree, 0, montantRegle)` |
| `min`, `max`, `abs` | Le plus petit, le plus grand, la valeur sans signe | `max(-marge, 0)` |
| `arrondi`, `arrondiSup`, `arrondiInf` | Arrondit au plus près, vers le haut, vers le bas | `arrondi(total / mois)` |
| `pourcentage(part, tout)` | Donne une part en pourcentage | `pourcentage(engage, plafond)` |
| `puissance(a, b)` | Élève à une puissance | `puissance(1 + taux, annees)` |
| `inconnu()`, `siInconnu(a, b)` | Dit qu'on ne sait pas, ou propose une autre valeur | `siInconnu(plafond, 0)` |

Les formules sont de trois sortes. Une **formule** calcule un chiffre à partir de quelques entrées. Un **agrégat** applique une petite règle à chaque ligne d'une liste, puis additionne. Une **métrique** calcule un chiffre d'ensemble pour une période. Le Moteur en a respectivement 107, 57 et 39 d'usine.

:::detail Clés Pivots `PF-*` (section)
`budget.marge` (`PF-J1N-0386` · `PF-J2N-0396`) — Onglet(s) : `03c_J1_Socle_N0_N2`, `04c_J2_MW_N2_Exp_Forge`.
:::

## Un arbre, deux langages

La même règle doit parfois tourner à deux endroits. Dans la base, pour calculer les postes de Léa. Dans le serveur, pour lui montrer un aperçu avant qu'elle n'enregistre. Écrire la règle deux fois serait la meilleure façon d'obtenir deux résultats différents.

{{figure: formule-deux-langages | Une seule règle, exécutée à deux endroits. :: Le texte est lu une fois et devient un arbre. Le serveur le parcourt, la base en reçoit la traduction.}}

Le Moteur lit donc le texte une seule fois et en fait un **arbre** : « une soustraction, dont la gauche est elle-même une soustraction… ». Le serveur parcourt cet arbre pour calculer. Un traducteur parcourt le même arbre pour écrire du SQL. La traduction est rangée dans `M_formulas`, à côté du texte d'origine.

:::detail Clés Pivots `PF-*` (section)
`M_formulas` (`PF-J1M-0594` · `PF-J2M-0650`) — Onglet(s) : `03e_J1_Moteur1_public`, `04e_J2_Moteur2_Prg_Ops`.
:::

## Un résultat inconnu reste inconnu

Que vaut la marge d'un poste qui n'a pas de plafond ? Ni zéro ni l'infini : on ne sait pas. Beaucoup de logiciels répondent zéro, et l'erreur se promène ensuite de total en total.

Le Moteur a une règle ferme. Si une entrée manque, le résultat est **inconnu**. Une division par zéro donne aussi un résultat inconnu. L'écran affiche alors un tiret, ce qui est honnête, et non un zéro, qui serait faux.

:::exemple
Léa a prévu 450 € pour l'assurance de sa voiture. Tant que rien n'est payé, l'écart entre le prévu et le réalisé est inconnu. Quand elle paie 410 €, il devient −40 €. Un écart de −450 € affiché pendant des semaines l'aurait trompée.
:::

Seuls les agrégats font exception : une ligne inconnue y compte pour zéro, sans quoi une seule ligne incomplète rendrait tout le total illisible.

## Le précompilateur

Dans la base, les règles sont employées au milieu de requêtes plus longues. Au lieu d'y recopier la formule, on y écrit son nom, précédé de `@formule` :

```sql
SELECT p.id,
       @formule(budget.marge | plafond => p.plafond, paye => p.paye, aPayer => p.a_payer) AS marge
FROM postes p
```

PostgreSQL ne connaît pas `@formule`. C'est le Moteur qui remplace ce mot par la vraie règle avant de créer la fonction. Le texte avec les noms est le **modèle**, gardé dans `M_treatments`. Le texte après remplacement est la fonction installée.

{{figure: precompilateur | Le précompilateur met la règle à la place de son nom. :: Au moment du calcul, il n'y a plus rien à chercher : la fonction contient déjà la règle en vigueur.}}

Trois mots existent à côté de `@formule`. `@somme` additionne une formule sur toutes les lignes. `@somme_filtre` fait de même sur les lignes qui remplissent une condition. `@formule_brute` et `@somme_brute` donnent le résultat sans arrondi.

Ce détour a un gain et une contrainte. Le gain est la vitesse : la base n'interprète rien, elle exécute une fonction ordinaire, dont elle garde le plan en mémoire. La contrainte est qu'il faut refaire la fonction quand la règle change. Le Moteur s'en occupe.

:::detail Clés Pivots `PF-*` (section)
`M_treatments` (`PF-J1M-0611` · `PF-J2M-0667`) — Onglet(s) : `03e_J1_Moteur1_public`, `04e_J2_Moteur2_Prg_Ops`.
:::

## Quand une formule change

Supposons que le site décide de compter la marge autrement. Voici ce qui arrive, dans l'ordre.

1. La nouvelle formule est vérifiée : elle doit se lire, et n'employer que les entrées permises.
2. Le choix est noté dans `REG_parameters`, à côté de tous les autres.
3. Le m_shell traduit la formule en SQL et range la traduction dans `M_formulas`, sans effacer celle d'usine.
4. Un déclencheur, `M_TRIG_reg_formulas_recompile`, réveille le précompilateur.
5. `M_PROC_compile_treatments` compare, pour chaque calcul, l'empreinte des règles qu'il emploie. Seuls les calculs touchés sont refaits.
6. Les résultats déjà gardés deviennent périmés d'eux-mêmes, car leur empreinte ne correspond plus (chapitre 8).

Tout cela se fait dans la même transaction que le changement du réglage. À aucun moment un écran ne peut lire l'ancienne règle à un endroit et la nouvelle à un autre.

:::attention Une formule règle un calcul, elle n'en crée pas
On peut réécrire `budget.marge` autrement. On ne peut pas inventer depuis les réglages une entrée que le calcul ne fournit pas. Pour un chiffre vraiment nouveau, il faut écrire un traitement, ce que décrit le Guide du développeur.
:::

:::retenir
Une règle, un texte, un nom. Le Moteur en fait un arbre, puis une fonction. Quand la règle change, il refait les fonctions concernées, et elles seules.
:::

:::detail
**Dans la base :** `m_core.sql`, partie C. **Dans le code :** `m_moteur/shared/m_formulas.mjs` pour la lecture et le calcul, `m_formulas_sql.mjs` pour la traduction, `m_moteur/api/m_settings/m_calculations.mjs` pour les déclarations. **La liste :** RJSF-RP-03 donne les 203 formules, leurs entrées et leur traduction. **Pour écrire un traitement :** `docs/PROCEDURES.md`.
:::

:::detail Clés Pivots `PF-*` (section)
`REG_parameters` (`PF-J1M-0614` · `PF-J2M-0670`) ; `M_formulas` (`PF-J1M-0594` · `PF-J2M-0650`) ; `M_TRIG_reg_formulas_recompile` (`PF-J1M-1075` · `PF-J2M-1268`) ; `M_PROC_compile_treatments` (`PF-J1M-0435` · `PF-J2M-0446`) ; `budget.marge` (`PF-J1N-0386` · `PF-J2N-0396`) ; `m_core.sql` (`PF-J1M-0375` · `PF-J2M-0386`) ; `m_moteur/shared/m_formulas.mjs` (`PF-J1S-0677` · `PF-J2S-0775`) ; `m_formulas_sql.mjs` (`PF-J1S-0713` · `PF-J2S-0811`) ; *+1 autre(s) clé(s) en récapitulatif* — Onglet(s) : `03e_J1_Moteur1_public`, `04e_J2_Moteur2_Prg_Ops`, `03c_J1_Socle_N0_N2`.
:::
