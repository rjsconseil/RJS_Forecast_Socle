---
titre: Brancher et faire grandir
chapeau: Ajouter une fonctionnalité ne demande pas de modifier le Moteur. Et le Moteur peut partir ailleurs : il a été sorti du site, seul, et il tourne.
image: un même moteur monté dans deux véhicules différents
pieces: `M_EXT_C_schema`, `M_EXT_sql`, `m_autonome.mjs`, `m_manifeste_moteur.mjs`, `M_ENGINE_VERSION`
---
## Ce qu'il faut faire, et ce que le Moteur fait

Faire grandir le site, c'est presque toujours ajouter une déclaration. Le Moteur en tire le reste.

| Pour ajouter… | On écrit… | Le Moteur s'occupe de… |
|---|---|---|
| Une sorte d'objet | Sa description, champ par champ | La table, les colonnes, les garanties, les liens, la validation |
| Un réglage | Sa clé, sa valeur d'usine, ses bornes | La page de réglage, le carnet, le retour en arrière |
| Une formule | Sa clé et son texte | La traduction SQL, la recompilation, la remise à zéro des résultats |
| Un calcul | Une fonction qui rend un tableau | La procédure, la table de résultat, l'empreinte, la lecture nommée |
| Un tableau de plus à l'écran | Le nom d'une lecture existante | La préparation, la mise en mémoire, la fraîcheur |
| Une source de mouvements | Une branche pour l'étage 0 | L'échéancier, les enveloppes et les plafonds, qui la voient aussitôt |

La dernière ligne résume l'esprit de l'ensemble. Le jour où un nouveau module sait produire des mouvements, il les verse dans `M_EXT_0_mouvements`. Rien d'autre ne change, et ses mouvements apparaissent dans tous les calculs qui en ont besoin.

{{figure: ajouter-module | Un module de plus, de sa déclaration à ses premiers chiffres. :: En bleu, ce que l'on écrit. En gris, ce que le Moteur fait seul.}}

:::detail Clés Pivots `PF-*` (section)
`M_EXT_0_mouvements` (`PF-J1M-0705` · `PF-J2M-0802`) — Onglet(s) : `03e_J1_Moteur1_public`, `04e_J2_Moteur2_Prg_Ops`.
:::

## Une recette courte

Voici, pour un calcul de section, l'ordre qui marche.

1. **Écrire la fonction** `FUNC_<SEC>_…`, qui reçoit un profil et un jour et rend un tableau dont la première colonne est `id`. Elle emploie `@formule` partout où une règle peut changer.
2. **La déclarer** avec `M_PROC_declarer_procedure`, en lui donnant un nom de lecture.
3. **Réinstaller** la base d'essai. Les tests le font à chaque fois.
4. **Demander la lecture** par son nom depuis le module, et dire quelles pages en ont besoin.

Il n'y a pas d'étape « écrire le cache », « penser à l'invalider » ou « mettre à jour la liste des dépendances ». Le Moteur lit le SQL de la fonction, y trouve les tables, les formules et les réglages employés, et les inscrit lui-même.

:::detail Clés Pivots `PF-*` (section)
`M_PROC_declarer_procedure` (`PF-J1M-0436` · `PF-J2M-0447`) — Onglet(s) : `03e_J1_Moteur1_public`, `04e_J2_Moteur2_Prg_Ops`.
:::

## Le Moteur, sorti du site

Un moteur qui ne marche que dans une seule voiture n'est pas vraiment un moteur : c'est un morceau de cette voiture. Pour savoir de quel côté se trouve le Moteur du site, il y a une épreuve simple : essayer de s'en servir pour autre chose.

{{figure: moteur-nu-branche | Le même Moteur sous trois applications. :: Trois dossiers suffisent. Ce qui change, c'est ce que l'on branche dessus.}}

Cette épreuve est un test, rejoué à chaque proposition de code. Il en existe deux.

- Le premier fait tourner un **atelier de réparation**, avec des clients et des tickets, sur une base vierge. Ces données n'ont rien de financier : le Moteur Général est donc bien général.
- Le second va plus loin. Il copie les trois dossiers du Moteur dans un répertoire vide, sans aucun autre fichier du site, et y fait tourner une petite application de **trésorerie**, avec des enveloppes et des plafonds. Le Moteur Forecast sait donc prévoir pour une autre application que RJS Forecast.

Tous deux installent la base, créent des objets, calculent, figent et relisent, sans un seul module du site.

:::detail Clés Pivots `PF-*` (section)
`PF-J1M-0001..PF-J1M-1625` (03e_J1_Moteur1_public) — Onglet(s) : `03e_J1_Moteur1_public`.
:::

## Une version qui engage

Le Moteur porte son propre numéro, `M_ENGINE_VERSION`, aujourd'hui `3.0.0`. Il est distinct de celui du site. Un module qui se branche peut le lire et savoir sur quelles prises il peut compter.

La liste de ce que le Moteur promet est dans un seul fichier, `m_manifeste_moteur.mjs`. Ce qui n'y figure pas est interne et peut changer sans prévenir.

:::image
Un même bloc équipe une citadine et une camionnette. Le constructeur ne le redessine pas : il prévoit les mêmes points de fixation, les mêmes prises, et livre avec lui la liste des branchements. C'est à la voiture de s'y adapter.
:::

:::retenir
On déclare, le Moteur fabrique. Et tout ce qu'il sait faire, il sait le faire sans RJS Forecast.
:::

:::detail
**Pour développer un module pas à pas :** le Guide du développeur, RJSF-GD-01. **La preuve d'extraction :** `api/test/moteur-autonome.test.mjs` et `api/test/moteur-extraction.test.mjs`. **À lire aussi :** `docs/PROCEDURES.md` pour les calculs, `docs/APPLICATIONS.md` pour inscrire une application.
:::

:::detail Clés Pivots `PF-*` (section)
`M_ENGINE_VERSION` (`PF-J1M-0493` · `PF-J2M-0550`) ; `m_manifeste_moteur.mjs` (`PF-J1M-0492` · `PF-J2M-0549`) — Onglet(s) : `03e_J1_Moteur1_public`, `04e_J2_Moteur2_Prg_Ops`.
:::
