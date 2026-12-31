---
titre: Installer et mettre à jour
chapeau: La base s'installe d'un bloc et ne se retouche jamais. Quand elle doit changer, on en construit une neuve à côté, on y transporte les données, on compare, puis on échange.
image: l'échange standard, où le moteur neuf est monté et essayé sur un banc avant de prendre la place de l'ancien
pieces: `m_installer.mjs`, `m_reload.mjs`, `m_version.mjs`, `m_test_database.mjs`, `M_store`
---
## Le site ne touche pas à la structure

Le serveur lit et écrit des données. Il ne crée jamais une table, n'ajoute jamais une colonne, ne modifie jamais une fonction. Un contrôle le vérifie à chaque proposition de code (chapitre 24).

Tout ce qui met la base en place vit dans un dossier à part, `base-de-donnees/`. Si une table existe, un fichier de ce dossier l'a créée.

## Une installation, une transaction

Installer, c'est partir d'une base vide et arriver à une base complète. Les étapes se suivent dans un ordre où chacune trouve ce dont elle a besoin.

{{figure: installation | L'installation de la base. :: Tout se passe dans une seule transaction. Si la dernière étape échoue, la base redevient vide, comme si l'on n'avait rien tenté.}}

L'installateur refuse de travailler dans une base qui contient déjà quelque chose. Il ne répare pas, il ne complète pas : il construit. On n'a donc jamais à se demander dans quel état une installation précédente a laissé la base.

La dernière étape mérite un mot. L'installateur calcule une **empreinte** de tous les fichiers qui ont servi : scripts SQL, déclarations de tables, formules, listes. Il la range dans la base. C'est elle que le serveur compare à son propre code au démarrage. Un seul caractère changé dans une formule d'usine, et la base annonce une autre version.

## Mettre à jour, c'est reconstruire

Beaucoup de logiciels font évoluer leur base par petites retouches, empilées au fil des années. Au bout d'un moment, plus personne ne sait dire si une base ancienne et une base neuve sont vraiment identiques.

RJS Forecast ne retouche pas. Il reconstruit.

{{figure: rechargement | Une mise à jour. :: L'ancienne base n'est jamais modifiée. Elle est gardée sous un autre nom après l'échange.}}

La comparaison de l'étape 5 est stricte. Pour chaque table, l'ancienne et la neuve doivent avoir le même nombre de lignes et la même empreinte de contenu. Un seul centime d'écart suffit à tout arrêter, et la base neuve est effacée.

Une garantie nouvelle peut trouver, dans les données anciennes, une ligne qui ne la respecte pas. Elle est alors posée pour l'avenir et comptée comme non validée. L'installateur le signale, et la ligne reste à corriger.

## Ce qui arrête tout

Le rechargement préfère s'arrêter que perdre. Il renonce, sans rien avoir changé, dans chacun de ces cas.

- Un autre programme est encore connecté à la base : le site doit être arrêté.
- Une colonne a disparu de la nouvelle structure, et au moins une ligne y avait une valeur.
- Une table existait et n'a plus de place dans la nouvelle, alors qu'elle contient des lignes.
- Une même information a changé de colonne sans que ce soit annoncé.
- Le nombre de lignes ou l'empreinte d'une table diffère.

:::exemple
Un développeur retire le champ « note » des dépenses sans savoir qu'il a servi. La mise à jour s'arrête : « la colonne porte 212 valeurs et n'existe plus dans la base neuve ». L'ancienne base est intacte.
:::

Quand un changement de forme est voulu, il se déclare. Une **migration** dit quelles colonnes ou quelles tables elle remplace, et comment elle réécrit leur contenu. Ce qui n'est pas déclaré est considéré comme une erreur.

## Ce que l'on ne transporte pas

Certaines tables ne sont pas recopiées, parce que leur contenu se refait tout seul.

| Laissé de côté | Pourquoi |
|---|---|
| Les catalogues (`M_tables`, `M_formulas`, `M_procedures`…) | Ils décrivent la structure : la nouvelle installation écrit les siens |
| Les empreintes et les résultats gardés | La base neuve les refait à la première demande |
| Les compteurs et le registre des lancements | Ils racontent la vie de l'ancienne base |

Tout le reste est transporté : les données, le journal, les instantanés et le programme du Moteur.

:::detail Clés Pivots `PF-*` (section)
`M_tables` (`PF-J1M-0610` · `PF-J2M-0666`) ; `M_formulas` (`PF-J1M-0594` · `PF-J2M-0650`) ; `M_procedures` (`PF-J1M-0604` · `PF-J2M-0660`) — Onglet(s) : `03e_J1_Moteur1_public`, `04e_J2_Moteur2_Prg_Ops`.
:::

## Des bases d'essai qui ne laissent rien

Les tests ont besoin d'une base neuve à chaque fois. Le Moteur en fabrique : il ouvre un schéma au nom tiré au hasard, y installe tout, laisse le test travailler, puis efface. La fonction qui les crée refuse l'adresse de la vraie base.

:::image
On n'ouvre pas un moteur en marche. On en monte un neuf sur un banc, on compare les compteurs, et on ne fait l'échange que si tout concorde. L'ancien reste sous une bâche.
:::

:::retenir
Installer ou reconstruire, jamais retoucher. Une mise à jour réussit en entier, avec les mêmes données, ou l'ancienne base reste en place.
:::

:::detail
**Les commandes**, avec leurs options et ce qu'il faut vérifier avant et après : RJSF-ME-01 pour installer, RJSF-ME-02 pour mettre à jour. **Dans le code :** `m_moteur/base-de-donnees/` et `base-de-donnees/scripts/base.mjs`. **À lire aussi :** `base-de-donnees/README.md` et `docs/SAUVEGARDE-ET-RETOUR-ARRIERE.md`.
:::

:::detail Clés Pivots `PF-*` (section)
`base-de-donnees/scripts/base.mjs` (`PF-J1M-0508` · `PF-J2M-0565`) — Onglet(s) : `03e_J1_Moteur1_public`, `04e_J2_Moteur2_Prg_Ops`.
:::
