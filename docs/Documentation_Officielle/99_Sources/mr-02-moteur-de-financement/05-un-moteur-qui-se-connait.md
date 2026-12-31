---
titre: Un moteur qui se connaît lui-même
chapeau: Chaque organe est décrit par une fiche. Le moteur se monte, s'installe, se documente et se contrôle à partir de ces dix fiches, et d'elles seules.
image: la documentation technique, enfermée dans le moteur lui-même
origine: le chapitre 5 de RJSF-MR-01 ; ici, le registre commence dans le code et finit dans la base
pieces: `F_objects`, `F_states`, `F_transitions`, `F_procedures`, `F_VIEW_integrity`, `F_EXT_L_describe`
---
## Une fiche par organe

Le Moteur du site apprend à se connaître en lisant les déclarations des modules et le SQL installé. Le Moteur de Financement part d'un point unique : la **fiche d'organe**. C'est un petit fichier qui dit tout ce que l'organe apporte, sans rien exécuter.

{{figure: fiche-organe | La fiche de l'organe F9, et ce que le moteur en tire. :: Ce qui n'est pas dans la fiche n'existe pas : un organe ne peut ni servir un levier, ni lire un voisin qu'elle ne nomme pas.}}

Une fiche a une vingtaine de rubriques possibles. En voici les principales, avec l'exemple de F9, l'organe des décisions.

| Rubrique | Ce qu'elle déclare | Dans F9 |
|---|---|---|
| `requires` | Les organes sur lesquels il s'appuie | La répartition (F8) |
| `kinds` | Les sortes d'objets, champ par champ | Le dépassement, la demande |
| `lists` | Les listes de valeurs et les passages permis | Les états d'un dépassement et d'une demande |
| `settings` | Les réglages, avec leur valeur d'usine | Trois réglages |
| `formulas` | Les formules, chacune avec un exemple | Trois formules |
| `pistons`, `readings` | Les calculs et le nom sous lequel on les lit | Deux pistons, une lecture |
| `guards`, `levers` | Ce qui peut refuser, ce qu'on peut demander | Une garde, cinq leviers |
| `messages` | Les phrases, en français et en anglais | Treize |

Ajouter un organe, c'est donc écrire sa fiche, son code, ses pistons, et une seule ligne dans le manifeste. Personne d'autre ne tient de liste.

## Un nom, une fiche

Au montage, les dix fiches sont réunies en un **catalogue**. Il est vérifié avant de servir. Deux organes ne peuvent pas déclarer le même nom. Un champ ne peut citer qu'une liste ou une sorte d'objet déjà connue. Une formule ne peut employer que les valeurs de son exemple. Un piston mal nommé est refusé.

Chaque refus nomme l'organe et la raison. Le moteur ne démarre pas à moitié.

## Les catalogues dans la base

L'installation recopie ce que la base doit connaître. Les tables sont moins nombreuses que dans le Moteur du site, car un schéma qui n'appartient qu'au moteur a moins de choses à décrire.

| Table | Ce qu'elle garde | Issue de |
|---|---|---|
| `F_objects` | Chaque objet installé, et s'il garde des données | `M_sql_objects` |
| `F_states`, `F_transitions` | Les valeurs des quatorze listes, et les passages permis | `M_states`, `M_transitions` |
| `F_settings`, `F_formulas` | Les valeurs d'usine | `M_settings`, `M_formulas` |
| `F_treatments` | Le modèle de chaque piston, avant compilation | `M_treatments` |
| `F_procedures` | Chaque lecture : son piston, ses tables lues | `M_procedures`, `M_readings` |

Il n'y a pas d'équivalent de `M_tables` ni de `M_columns`. Le Moteur du site en a besoin parce qu'il range les données de modules qu'il n'a jamais vus. Celui-ci ne range que ses propres objets, et leurs fiches lui suffisent.

## Un miroir pour se vérifier

`F_objects` est aussi un inventaire. La vue `F_VIEW_integrity` le compare à ce que la base contient vraiment, et ne répond que s'il y a un problème.

- **`missing`** : une pièce inscrite n'est plus là. Quelqu'un l'a effacée.
- **`intruder`** : un objet porte le préfixe `F_` sans venir du moteur. Quelqu'un l'a ajouté.

Une vue vide veut dire que tout est en ordre. L'installation se termine toujours par cette question, et échoue si la réponse n'est pas vide.

## Se décrire à qui le demande

Le même catalogue sert à répondre. Le levier `F_EXT_L_describe` rend la description complète du moteur : ses deux parties, ses organes, leurs réglages, leurs leviers, et pour chaque prise si elle est branchée ou non.

La page « Financement » du site s'en sert. Elle montre les deux parties, les dix organes et leurs pistons sans qu'aucun texte n'y ait été recopié. Si un organe est ajouté demain, elle le montrera.

:::image
Le premier moteur tenait son carnet technique à jour en observant ce qu'on montait autour de lui. Celui-ci sort de l'atelier avec le plan de chacun de ses organes, et refuse de démarrer si une pièce ne correspond pas au plan.
:::

:::retenir
Dix fiches décrivent tout. Le montage, l'installation, la description et le contrôle lisent la même source, donc ils ne peuvent pas se contredire.
:::

:::detail
**Les fiches :** `f_moteur/shared/f_organs/`. **Leur réunion et ses contrôles :** `f_moteur/shared/f_manifest.mjs`. **Le miroir :** `f_moteur/base-de-donnees/f_registry.sql`. **La liste :** RJSF-RP-01 reprend chaque fiche, ligne par ligne.
:::
