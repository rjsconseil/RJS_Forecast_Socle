---
titre: Un moteur qui se connaît lui-même
chapeau: Le Moteur tient un registre de tout ce qu'il contient : ses tables, ses champs, ses calculs, le sens de ses valeurs. C'est en lisant ce registre qu'il sait travailler sur des données qu'il n'a jamais vues.
image: la documentation technique, enfermée dans le moteur lui-même
pieces: `M_tables`, `M_colonnes`, `M_relations`, `M_details`, `M_objets_sql`, `M_procedures`
---
## Pourquoi un registre

Le Moteur ne connaît pas le mot « loyer ». Il doit pourtant enregistrer le loyer de Léa, le relire, vérifier qu'il désigne un budget existant et savoir quels chiffres il change. Comment faire sans connaître la chose ?

En lisant une description. Chaque fois qu'une table est créée, le Moteur note ce qu'elle contient dans ses propres tables, que l'on appelle des **catalogues**. Plus tard, il ne raisonne jamais sur « la table des mouvements ». Il demande au catalogue quelle table garde les objets de telle sorte, quels champs elle a, et comment les écrire.

{{figure: catalogues | Les catalogues du Moteur, rangés par la question à laquelle ils répondent. :: Ils sont remplis à l'installation, à partir du code, et relus au démarrage.}}

Cette façon de faire a une conséquence pratique. Ajouter une table au site ne demande aucune modification du m_shell : il la découvrira dans le catalogue.

:::detail Clés Pivots `PF-*` (section)
`PF-J1S-0001..PF-J1S-0803` (03d_J1_m_shell) — Onglet(s) : `03d_J1_m_shell`.
:::

## La structure : cinq catalogues

**`M_tables`** a une ligne par table gérée. On y lit le nom de la collection, la table qui la range, la section du site et la sorte d'objet qu'elle contient. La base installée en compte 64.

**`M_entites`** dit, pour chacune, quels champs sont obligatoires et si d'autres tables s'appuient sur elle.

**`M_colonnes`** a une ligne par champ, 1 112 en tout. Chaque ligne dit le nom du champ, sa colonne, son type et sa façon d'être rangé.

**`M_relations`** décrit les liens. Un mouvement porte un `budgetId` : ce champ désigne un objet de la table des budgets. Il y a 76 liens de ce type, et chacun est aussi une contrainte de la base (chapitre 9).

**`M_details`** décrit les listes qui appartiennent à un objet, mais sont rangées ailleurs. L'enveloppe de Léa peut avoir deux sources d'argent ; ces deux lignes sont dans `M_envelope_sources`, et le catalogue dit comment les lire et les écrire.

:::detail Clés Pivots `PF-*` (section)
`M_tables` (`PF-J1M-0610` · `PF-J2M-0666`) ; `M_entites` (`PF-J1M-0588` · `PF-J2M-0644`) ; `M_colonnes` (`PF-J1M-0582` · `PF-J2M-0638`) ; `M_relations` (`PF-J1M-0606` · `PF-J2M-0662`) ; `M_details` (`PF-J1M-0585` · `PF-J2M-0641`) ; `M_envelope_sources` (`PF-J1M-0689` · `PF-J2M-0783`) — Onglet(s) : `03e_J1_Moteur1_public`, `04e_J2_Moteur2_Prg_Ops`.
:::

## Cinq façons de ranger un champ

Un module voit un objet comme une fiche avec des champs. La base, elle, range ces champs de cinq façons différentes. Le catalogue fait la correspondance, et personne d'autre n'a besoin de la connaître.

{{figure: ligne-objet | L'enveloppe de Léa, vue par un module puis rangée dans la base. :: Le module écrit une fiche. Le Moteur répartit ses champs selon le catalogue, et refait la fiche à la lecture.}}

| Façon | Nombre de champs | Ce que cela veut dire |
|---|--:|---|
| Colonne | 749 | Une vraie colonne, avec un vrai type : date, montant entier, texte, oui ou non |
| Technique | 184 | L'identifiant, la révision et le profil, que le Moteur tient lui-même |
| Méta | 116 | L'origine de l'objet et sa dernière modification, rangées à part dans `M_objet_meta` |
| Constante | 58 | La sorte de l'objet : inutile de l'écrire, puisqu'une table n'en contient qu'une |
| Détail | 5 | Une liste, rangée dans sa propre table |

Ranger les métadonnées à part a un intérêt simple. Elles changent à chaque écriture et ne servent à aucun calcul. En les séparant, on garde les tables métier petites et propres.

:::detail Clés Pivots `PF-*` (section)
`M_objet_meta` (`PF-J1M-0601` · `PF-J2M-0657`) — Onglet(s) : `03e_J1_Moteur1_public`, `04e_J2_Moteur2_Prg_Ops`.
:::

## Le sens des valeurs

D'autres catalogues disent ce que les valeurs veulent dire. Une enveloppe est `active` ou `abandoned` : `M_etats` donne son nom en français, son ordre d'affichage et les groupes auxquels cet état appartient. `M_transitions` dit quels passages sont permis d'un état à un autre. `M_diagnostics` décrit les alertes : quand elles se déclenchent, quel ton elles ont, vers quelle page elles mènent. `M_listes` garde les listes de choix.

Ces catalogues évitent qu'une même connaissance soit écrite deux fois. L'écran qui affiche « Abandonnée », la fonction SQL qui exclut les enveloppes abandonnées et le contrôle qui refuse un passage interdit lisent la même ligne.

:::detail Clés Pivots `PF-*` (section)
`M_etats` (`PF-J1M-0593` · `PF-J2M-0649`) ; `M_transitions` (`PF-J1M-0612` · `PF-J2M-0668`) ; `M_diagnostics` (`PF-J1M-0586` · `PF-J2M-0642`) ; `M_listes` (`PF-J1M-0600` · `PF-J2M-0656`) — Onglet(s) : `03e_J1_Moteur1_public`, `04e_J2_Moteur2_Prg_Ops`.
:::

## Les calculs, avec leur carte d'identité

Les derniers catalogues décrivent les calculs eux-mêmes. C'est là que le Moteur devient vraiment différent d'une base ordinaire.

- **`M_traitements`** garde le modèle de chaque calcul, avant compilation, et la liste des formules qu'il emploie.
- **`M_procedures`** garde la carte d'identité de chaque procédure : la fonction qui calcule, la table qui reçoit le résultat, et surtout la liste des **tables lues**, des **formules lues** et des **réglages lus**. Cette liste n'est pas écrite à la main. Le Moteur la trouve en lisant le texte SQL installé.
- **`M_lectures`** donne à chaque calcul un nom que le serveur emploie, comme `fnEnveloppes` pour les enveloppes.
- **`M_objets_sql`** est l'inventaire : chaque objet installé, le fichier dont il vient et sa version.

:::exemple
La procédure qui calcule les postes du budget de Léa lit quinze tables, six formules et deux réglages. `M_procedures` le sait. Si Léa met à jour la valeur de sa voiture, aucune de ces tables ne bouge : le Moteur sait, sans rien recalculer, que les postes sont encore justes. Si elle enregistre une course, l'une d'elles bouge : il sait que le résultat est à refaire.
:::

C'est le lien entre ce chapitre et le chapitre 8 : pour ne pas refaire un calcul inutile, il faut savoir de quoi il dépend.

:::detail Clés Pivots `PF-*` (section)
`M_traitements` (`PF-J1M-0611` · `PF-J2M-0667`) ; `M_procedures` (`PF-J1M-0604` · `PF-J2M-0660`) ; `M_lectures` (`PF-J1M-0598` · `PF-J2M-0654`) ; `M_objets_sql` (`PF-J1M-0602` · `PF-J2M-0658`) — Onglet(s) : `03e_J1_Moteur1_public`, `04e_J2_Moteur2_Prg_Ops`.
:::

## D'où viennent les catalogues

Les catalogues ne se remplissent pas à la main. À l'installation, le Moteur lit la déclaration de chaque module et les fichiers SQL, crée les tables et note ce qu'il a créé. Il garde aussi, dans `M_store`, l'empreinte de la version installée. Au démarrage, le serveur compare cette empreinte à celle de son propre code. Si elles diffèrent, il refuse de démarrer et dit quelle commande lancer (chapitre 22).

Le site en fonctionnement ne modifie donc jamais la structure de la base. Il la lit.

:::retenir
Le Moteur ne connaît pas les données du site : il lit leur description. C'est pour cela qu'une table nouvelle fonctionne sans changer le Moteur, et qu'il sait exactement quel calcul dépend de quoi.
:::

:::detail
**Dans la base :** les tables citées ici, à lire sans risque avec une simple requête. **Dans le code :** `base-de-donnees/moteur/m_tables.mjs` pour leur définition, `api/src/moteur/m_stockage/m_catalogues.mjs` pour leur lecture au démarrage. **Les listes :** RJSF-DD-01 (chaque table et chaque champ) et RJSF-RP-01 (chaque pièce).
:::

:::detail Clés Pivots `PF-*` (section)
`M_store` (`PF-J1M-0609` · `PF-J2M-0665`) ; `base-de-donnees/moteur/m_tables.mjs` (`PF-J1M-0260` · `PF-J2M-0271`) ; `api/src/moteur/m_stockage/m_catalogues.mjs` (`PF-J1M-0079` · `PF-J2M-0079`) — Onglet(s) : `03e_J1_Moteur1_public`, `04e_J2_Moteur2_Prg_Ops`.
:::
