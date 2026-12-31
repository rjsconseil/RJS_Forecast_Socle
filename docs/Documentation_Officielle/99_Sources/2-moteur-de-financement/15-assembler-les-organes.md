---
titre: Assembler les organes
chapeau: Avant de tourner, le moteur est assemblé : ses dix fiches, plus ce que l'hôte y branche. Le même assemblage sert à installer la base et à démarrer le serveur. Les deux ne peuvent donc pas raconter deux histoires.
image: le faisceau de câbles, où chaque fiche n'entre que dans sa prise
origine: le chapitre 15 de RJSF-MR-01, où le m_shell assemble les modules du site
pieces: `f_assemble`, `f_createEngine`, `f_manifest.mjs`, `F_EXT_T_vocabulary`, `F_EXT_C_schema`
---
## Un assemblage, deux usages

Le Moteur du site assemble des **modules**. Celui-ci assemble des **organes**. L'idée est la même : chacun se présente par une fiche, et une fonction les réunit après les avoir contrôlés.

{{figure: assemblage | Un seul assemblage pour la base et pour le serveur. :: Ce que l'installation écrit et ce que le serveur exécute sortent du même objet.}}

Cette fonction, `f_assemble`, ne touche ni à la base ni au réseau. Elle lit, vérifie, et rend un catalogue : les champs, les listes, les réglages, les formules, les leviers, les phrases. Elle peut donc s'exécuter partout, y compris dans un test, en quelques millisecondes.

## L'hôte est un objet ordinaire

Celui qui branche quelque chose s'appelle un **fournisseur**. C'est un simple objet JavaScript : un identifiant, et des clés qui portent le nom des prises.

```js
const forecast = {
  id: 'forecast',
  F_EXT_C_host: ouvrirHote,
  F_EXT_T_period: periodeEnCours,
};
f_createEngine({ providers: [forecast] });
```

Il n'y a rien à hériter, rien à enregistrer ailleurs. L'identifiant sert surtout en cas d'erreur, pour dire qui a mal branché quoi.

Tout ce dont un hôte a besoin, `f_assemble`, `f_createEngine`, `f_install` et quelques autres fonctions, se trouve dans un seul fichier, `f_moteur/f_shell/f_shell.mjs`. Et si l'hôte demande une langue que le moteur ne parle pas, celui-ci prend l'anglais et le signale (`localeFallback`).

## Quatre façons de réunir

Quand deux fournisseurs branchent la même prise, que faire ? Chaque prise l'annonce dans sa fiche.

| Façon | Ce qui se passe | Exemple |
|---|---|---|
| **Un seul** (`single`) | Le second est refusé | L'hôte qui tient les objets |
| **Fusion** (`merge`) | Les objets sont réunis en profondeur ; deux valeurs au même endroit sont refusées | Le vocabulaire |
| **Par nom** (`map`) | Les entrées s'ajoutent ; un nom déjà pris est refusé | Les cibles |
| **Bout à bout** (`list`) | Tout est gardé, dans l'ordre | Les branches SQL |

Dans aucun cas le dernier arrivé ne gagne en silence. C'est la règle la plus importante de ce tableau.

## Un organe ne voit que ce qu'il a demandé

Une fiche dit de quels organes elle a besoin. Au montage, l'organe reçoit ceux-là, et ceux-là seulement. S'il en demande un autre, le moteur s'arrête en le nommant.

Deux règles d'ordre s'y ajoutent. Un organe ne s'appuie que sur ceux qui le précèdent dans le manifeste. Et un organe de la partie générale ne s'appuie jamais sur un organe orienté Forecast.

F7, F8, F9 et F10 font exception entre eux. Une demande peut provoquer un dépassement, un abandon doit fermer des demandes : ces quatre organes se connaissent et sont déclarés **ensemble**. Le manifeste le dit, pour que ce soit un choix visible et non un raccourci pris un jour.

## Des refus qui nomment

:::exemple
Un développeur branche une réponse sur `F_EXT_T_periode`, en français, au lieu de `F_EXT_T_period`. Le moteur ne démarre pas. Il dit quel fournisseur s'est trompé, et sur quel nom. Sans cela, tout aurait semblé marcher, sauf que les dépassements auraient été facturables tout de suite.
:::

Un nom mal écrit, un champ sans type, un réglage sans valeur d'usine, une formule qui lit un ingrédient inconnu, un état dont on ne sort pas : tout cela est vu à l'assemblage, avant la première requête.

:::image
Un faisceau de câbles bien conçu a des fiches de formes différentes. On ne peut pas brancher les phares à la place du démarreur. Si une fiche ne rentre nulle part, le mécanicien le voit au montage, et pas le client sur la route.
:::

:::retenir
Un seul assemblage pour la base et pour le serveur, des prises qui disent comment on les remplit, et jamais de priorité silencieuse.
:::

:::detail
**L'assemblage :** `f_moteur/shared/f_assembly.mjs`. **Le montage :** `f_moteur/api/f_engine.mjs`. **L'ordre des organes :** `f_moteur/shared/f_manifest.mjs`. **Le jumeau :** {{MR-01 § 15}}.
:::
