---
titre: Une image empruntée : un moteur et sa cartographie
chapeau: L'image de la voiture est née avec le Moteur du site. Elle convient aussi à celui-ci, avec une différence qui dit tout : ce moteur-là peut tourner seul sur un banc, ou être monté dans une voiture.
origine: le chapitre 2 de RJSF-MR-01, qui porte le parallèle automobile d'origine
---
## D'où vient l'image

Le premier manuel compare le Moteur du site à celui d'une voiture moderne. Il a une mécanique, ses pièces `M_`. Il a une **cartographie**, enregistrée dans un calculateur, qui dit comment ces pièces doivent se conduire. Deux mécaniques identiques roulent différemment quand leur cartographie change.

Le Moteur de Financement est construit sur le même dessin. On peut donc lui prêter la même image. Aucun de ses fichiers ne parle de voiture : la seule trace est le mot « piston », hérité lui aussi du Moteur du site. Dans ce manuel, chaque comparaison automobile vient de là.

{{figure: voiture | Le Moteur de Financement, vu avec l'image du Moteur du site. :: Le même éclaté que dans le premier manuel : un bloc, un équipement, des emplacements, un calculateur. Seuls les noms et les couleurs changent.}}

## Les pièces

| Pièce | Dans la voiture | Ce qu'elle fait | Issue de |
|---|---|---|---|
| **Partie générale**, F1 à F5 | Le bloc | Elle assemble, range, écrit, calcule et répond. Elle ne sait pas ce qu'est une enveloppe. | Moteur Général |
| **Partie orientée Forecast**, F6 à F10 | L'équipement ajouté pour financer | Les échéances, les enveloppes, leur répartition, les décisions, la fin de vie. | Moteur Forecast |
| **Pistons `F_EXT_`** | Les emplacements prévus pour l'hôte | L'hôte y branche ses mouvements, ses mots, sa période, son propre rangement. | `M_EXT_` |
| **`F_settings`, `F_formulas`** | Les réglages d'usine | La valeur d'origine de chaque réglage et de chaque formule. | `M_settings`, `M_formulas` |
| **Code `f_` et module N2** | L'enveloppe et les câbles | Le JavaScript qui actionne la base, et le relais qui le branche sur Forecast. | m_shell |

La partie générale est le vrai bloc, comme dans le premier moteur. Un test le démontre : on y a monté un organe de **prêts** à la place des enveloppes, et il fonctionne.

## Le programme

Dans le Moteur du site, le programme est rangé à part, dans des tables sans préfixe `M_`. Ici, il porte le préfixe `F_`. La raison est simple : un moteur qui doit pouvoir partir seul emporte tout, son calculateur compris.

| Table | Dans la voiture | Ce qu'elle garde | Issue de |
|---|---|---|---|
| `F_setting_values` | La cartographie, et les préférences du conducteur | Les réglages changés, pour tous (`*`) ou pour un profil | `REG_parameters`, `REG_profile_parameters` |
| `F_formula_values` | La cartographie, côté calculs | Les formules changées, pour tous | `REG_parameters` |
| `F_envelope_rules` | La consigne donnée à un réservoir le jour où on le pose | Les règles que chaque enveloppe a reçues à son ouverture | `FN_envelope_rules` |
| `F_receipts` | Le carnet de reçus | Les créations déjà faites, pour ne pas les refaire | `SY_creation_requests` |
| `F_setting_history` | Le carnet des reprogrammations | Chaque changement de réglage : quand, par qui, avant, après | `REG_settings_journal` |

Les cartographies sauvegardées et la liste de ceux qui ont accès à la prise n'ont pas d'équivalent ici. Le moteur laisse ce soin à son hôte. Son carnet, lui, ne note que les réglages : un changement de formule n'y laisse pas de trace. Le chapitre 6 y revient.

## Même mécanique, autre conduite

Léa apprend que les roues coûteront 180 € et non 150. Elle ne change pas leur part, mais elle prévoit la dépense. Combien lui reste-t-il à attribuer ?

{{figure: deux-cartographies | Une même enveloppe, deux règles de réserve. :: Le calcul du disponible est le même. Ce qui change est ce qu'on lui demande de compter.}}

Avec la règle d'usine, `declared`, chaque sous-élément réserve la part déclarée : il reste 100 €. Avec la règle `covered`, il réserve ce qui le couvre vraiment, donc 180 € pour les roues : il ne reste que 70 €. Aucune des deux n'est fausse. La première suit ce qu'on a décidé, la seconde ce qui va arriver.

## Sur un banc ou dans une voiture

Voici ce qui distingue vraiment les deux moteurs. Le premier est né dans RJS Forecast ; on a ensuite prouvé qu'il pouvait en sortir. Le second a été dessiné dès le départ pour les deux situations.

{{figure: banc-et-voiture | Les deux montages du moteur. :: Le même bloc. Sur le banc, il apporte tout. Dans la voiture, il se sert de ce que l'hôte a déjà.}}

**Seul**, il a son réservoir (ses tables), son tableau de mesures (ses résultats gardés) et ses réglages. On lui donne une connexion à une base, et il sert.

**Branché**, il laisse à l'hôte ce que l'hôte sait déjà faire : garder les objets, calculer les lectures, tenir les réglages. Il garde ce qui est à lui, les règles du financement.

:::branchement Le montage choisi par le site aujourd'hui
Au 30 décembre 2026, RJS Forecast se sert des deux. Il garde chez lui les objets, les réglages et les dépenses, comme dans le second montage. Mais il laisse le moteur calculer dans sa propre base, comme dans le premier : le site y verse ce qu'il faut compter, et relit les résultats (chapitre 23).
:::

## Jusqu'où va l'image

1. **Un moteur sans carburant tourne quand même.** Sans aucun branchement, il démarre. Il répond simplement qu'il n'y a ni mouvement, ni échéance.
2. **Changer la cartographie ne change pas les réservoirs déjà posés.** Une enveloppe garde les règles de son ouverture (chapitre 6). C'est une vraie différence avec une voiture.
3. **Deux moteurs, une seule voiture.** Le Moteur de Financement ne remplace pas celui du site. Dans Forecast, il est monté à côté de lui et s'en sert à travers le module N2.

:::retenir
L'image vient du Moteur du site, et elle tient ici aussi. Le bloc, l'équipement et la cartographie se ressemblent ; la nouveauté est que ce moteur sait tourner seul.
:::

:::detail
**L'image d'origine :** {{MR-01 § 2}}, et `docs/socle/MOTEUR-M-EXT.md`, fin de la section 7. **Les deux montages dans le code :** les premières lignes de `f_moteur/api/f_engine.mjs`.
:::
