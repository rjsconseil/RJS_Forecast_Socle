---
titre: Les valeurs d'usine et le programme
chapeau: Presque tout, dans RJS Forecast, peut être réglé : un seuil, une formule, une liste, un mot. Ce chapitre explique où vit chaque valeur, laquelle l'emporte, et comment on revient en arrière.
image: le calculateur, sa cartographie et les préférences du conducteur
pieces: `M_reglages`, `M_formules`, `M_listes`, `REG_parameters`, `REG_profile_parameters`, `REG_settings_journal`
---
## Livré avec ses réglages

Le Moteur arrive avec une valeur pour chaque chose qui se règle. Ces valeurs d'usine sont dans trois tables :

- `M_reglages`, pour les 792 réglages : seuils, formats, listes, textes, options ;
- `M_formules`, pour les 203 formules, en clair et traduites en SQL ;
- `M_listes`, pour les 27 listes de choix et leurs 135 lignes.

S'y ajoutent quatorze réglages composés, comme les trois seuils d'une jauge ou une palette de couleurs. Leur valeur d'usine est dans le code du m_shell : la base ne les lit pas.

Personne ne modifie ces tables à la main. Elles viennent du code et sont remises à jour à chaque installation. Quand le site veut une autre valeur, il ne touche pas à la valeur d'usine : il en note une autre, à côté, dans son programme.

C'est toute la différence entre **remplacer** et **recouvrir**. La valeur d'usine reste là, intacte. On peut toujours y revenir.

:::detail Clés Pivots `PF-*` (section)
`M_reglages` (`PF-J1M-0605` · `PF-J2M-0661`) ; `M_formules` (`PF-J1M-0594` · `PF-J2M-0650`) ; `M_listes` (`PF-J1M-0600` · `PF-J2M-0656`) — Onglet(s) : `03e_J1_Moteur1_public`, `04e_J2_Moteur2_Prg_Ops`.
:::

## Quelle valeur l'emporte

Un réglage peut donc avoir jusqu'à trois valeurs. Le Moteur les lit toujours dans le même ordre, de la plus personnelle à la plus générale, et garde la première qu'il trouve.

{{figure: trois-etages | Les trois étages d'un réglage. :: La fonction `M_FUNC_reglage` suit cet ordre dans la base, et le m_shell suit le même dans le serveur.}}

**La préférence du profil** passe en premier, mais seulement pour les réglages faits pour cela. Il y en a onze : le style de l'apparence, la page d'accueil, et la façon d'écrire les dates, les heures, les montants et les pourcentages. Une préférence laissée vide suit le site.

**La valeur du site** vient ensuite. Elle s'applique à tout le monde. Une ligne peut exister dans `REG_parameters` et pourtant être « revenue au défaut » : elle garde alors son historique, mais c'est la valeur d'usine qui compte.

**La valeur d'usine** répond en dernier, et elle répond toujours. Un réglage n'est jamais sans valeur.

:::exemple
Léa préfère voir les centimes partout. Elle change le nombre de décimales des cartes, de 0 à 2 : c'est une préférence, elle ne concerne qu'elle. Le seuil à partir duquel une jauge devient orange, lui, est un réglage du site : s'il change, il change pour toutes les personnes qui l'utilisent.
:::

Les formules suivent une règle un peu différente : elles n'ont pas de valeur personnelle. Un calcul doit donner le même résultat pour tous. Il n'y a donc que deux étages, le site puis l'usine.

:::detail Clés Pivots `PF-*` (section)
`M_FUNC_reglage` (`PF-J1M-0414` · `PF-J2M-0425`) ; `REG_parameters` (`PF-J1M-0614` · `PF-J2M-0670`) — Onglet(s) : `03e_J1_Moteur1_public`, `04e_J2_Moteur2_Prg_Ops`.
:::

## Les six tables du programme

| Table | Ce qu'elle garde | Change un résultat ? |
|---|---|---|
| `REG_parameters` | Une ligne par réglage changé pour tout le site, avec sa révision et son historique | Oui |
| `REG_profile_parameters` | Une ligne par préférence changée par un profil | Oui, pour ce profil |
| `REG_settings_rights` | Pour chaque membre, ce qu'il peut voir ou régler | Non |
| `REG_settings_journal` | Une ligne par changement : quand, qui, avant, après, note | Non |
| `REG_settings_snapshots` | Des points de restauration de toute la configuration | Non |
| `SY_creation_requests` | Les demandes de création déjà traitées | Non |

Seules les deux premières changent la conduite du Moteur. Les trois suivantes protègent la configuration : qui peut y toucher, ce qui a été fait, comment revenir. La dernière est le carnet de reçus, présenté au chapitre 17.

:::detail Clés Pivots `PF-*` (section)
`REG_parameters` (`PF-J1M-0614` · `PF-J2M-0670`) ; `REG_profile_parameters` (`PF-J1M-0615` · `PF-J2M-0671`) ; `REG_settings_rights` (`PF-J1M-0617` · `PF-J2M-0673`) ; `REG_settings_journal` (`PF-J1M-0616` · `PF-J2M-0672`) ; `REG_settings_snapshots` (`PF-J1M-0618` · `PF-J2M-0674`) ; `SY_creation_requests` (`PF-J1M-0619` · `PF-J2M-0675`) — Onglet(s) : `03e_J1_Moteur1_public`, `04e_J2_Moteur2_Prg_Ops`.
:::

## Changer un réglage

Changer une valeur paraît anodin. Une formule modifiée change pourtant des milliers de chiffres d'un coup. Le Moteur entoure donc ce geste de précautions, toujours les mêmes.

{{figure: changer-reglage | Ce qui se passe quand un réglage change. :: Tout se fait dans une même transaction : si une étape échoue, rien n'a changé.}}

La **révision** mérite un mot. Deux personnes peuvent ouvrir la page des réglages en même temps. Quand la seconde enregistre, le Moteur voit que la valeur qu'elle a lue n'est plus la dernière. Il refuse, avec la valeur actuelle en réponse, plutôt que d'effacer en silence le travail de la première. Cette règle vaut pour tous les objets du site (chapitre 17).

## Revenir en arrière

Trois retours sont possibles, du plus petit au plus grand.

- **Rendre une valeur à l'usine.** Le réglage est marqué « revenu au défaut ». Son historique reste.
- **Reprendre une ancienne valeur.** Chaque réglage garde toutes ses valeurs passées, avec leur date.
- **Restaurer une configuration entière.** Un point de restauration remet tous les réglages dans l'état d'un jour donné. Le retour est lui-même noté dans le journal, donc il peut être défait à son tour.

:::image
Un garagiste qui reprogramme un calculateur commence par sauvegarder la cartographie d'origine. Il note ce qu'il change. Et il garde de quoi tout remettre comme avant. Les tables `REG_` font ce travail à chaque changement, sans qu'on ait à y penser.
:::

:::retenir
La valeur d'usine n'est jamais effacée, seulement recouverte. Profil d'abord, site ensuite, usine enfin.
:::

:::detail
**Dans la base :** `M_FUNC_reglage` et ses variantes, dans `m_noyau.sql`. **Dans le code :** `api/src/moteur/m_reglages/m_parametres.mjs` pour la lecture et l'écriture, `m_droits.mjs` pour les droits. **La liste :** RJSF-RP-03 donne les 792 réglages, leur valeur d'usine et leur portée.
:::

:::detail Clés Pivots `PF-*` (section)
`M_FUNC_reglage` (`PF-J1M-0414` · `PF-J2M-0425`) ; `m_noyau.sql` (`PF-J1M-0375` · `PF-J2M-0386`) ; `api/src/moteur/m_reglages/m_parametres.mjs` (`PF-J1S-0092` · `PF-J2S-0190`) ; `m_droits.mjs` (`PF-J1S-0102` · `PF-J2S-0200`) — Onglet(s) : `03e_J1_Moteur1_public`, `04e_J2_Moteur2_Prg_Ops`, `03d_J1_m_shell`.
:::
