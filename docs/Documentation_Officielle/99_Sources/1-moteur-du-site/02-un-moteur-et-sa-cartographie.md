---
titre: L'image : un moteur et sa cartographie
chapeau: Toute cette documentation s'appuie sur une image, celle d'une voiture moderne. Elle est née ici, avec le Moteur du site, et elle sert ensuite à tous les documents du corpus.
---
## D'où vient l'image

Un moteur de voiture moderne a deux choses distinctes. Il a une mécanique : un bloc, des pistons, des soupapes. Et il a une **cartographie**, enregistrée dans son calculateur : combien d'essence envoyer à tel régime, quand déclencher l'allumage, comment répondre à la pédale.

Deux mécaniques identiques se conduisent différemment quand leur cartographie change. Le même moteur devient sobre ou nerveux sans qu'on ait démonté une seule vis.

Le Moteur du site fonctionne de cette façon. Les **pièces** sont ses objets `M_`, dans la base, et la couche JavaScript qui les entoure. Le **programme** est un petit nombre de tables, `REG_` et `SY_creation_requests`, qui disent comment ces pièces doivent se comporter dans ce site précis. Changer un réglage reprogramme le Moteur ; cela n'ajoute ni ne retire aucune pièce.

{{figure: voiture | Le Moteur du site, vu comme celui d'une voiture. :: En haut, le moteur éclaté : le bloc et son équipement de prévision, avec les emplacements prévus pour brancher les modules. À droite, le calculateur et les six tables qu'il porte. En bas, le moteur à sa place, relié au tableau de bord.}}

:::detail Clés Pivots `PF-*` (section)
`SY_creation_requests` (`PF-J1M-0619` · `PF-J2M-0675`) — Onglet(s) : `03e_J1_Moteur1_public`, `04e_J2_Moteur2_Prg_Ops`.
:::

## Les pièces

Cinq pièces composent la mécanique. Leur nom commence par `M_` dans la base et par `m_` dans le JavaScript.

| Pièce | Dans la voiture | Ce qu'elle fait |
|---|---|---|
| **Moteur Général** | Le bloc, qui se monterait dans n'importe quel véhicule | Il prépare, exécute et garde les calculs ; il tient aussi les réglages, les états permis et les compteurs de version. |
| **Moteur Forecast** | L'équipement ajouté pour la prévision | Il sait compter le temps, les cycles, les clôtures, les enveloppes et les plafonds. |
| **Pistons `M_EXT_`** | Les emplacements prévus pour brancher les modules | Un module y branche ses données ou ses règles ; le Moteur s'en sert sans connaître le module. |
| **`M_reglages`, `M_formules`, `M_listes`** | Les réglages d'usine, livrés avec le bloc | La valeur d'origine de chaque réglage, de chaque formule et de chaque liste. |
| **m_shell** | L'enveloppe et les câbles qui actionnent le tout | La couche JavaScript : elle démarre le Moteur, lui transmet les demandes et rapporte les résultats. |

Le Moteur Général est le vrai bloc : il pourrait servir à une application qui n'a rien à voir avec un budget. Le Moteur Forecast est l'équipement qu'on y a ajouté parce que ce véhicule-ci sert à prévoir.

:::detail Clés Pivots `PF-*` (section)
`M_reglages` (`PF-J1M-0605` · `PF-J2M-0661`) ; `M_formules` (`PF-J1M-0594` · `PF-J2M-0650`) ; `M_listes` (`PF-J1M-0600` · `PF-J2M-0656`) — Onglet(s) : `03e_J1_Moteur1_public`, `04e_J2_Moteur2_Prg_Ops`.
:::

## Le programme

Le calculateur porte six tables. Aucune ne commence par `M_`, et ce n'est pas un oubli : elles ne sont pas des pièces, elles contiennent ce que le site a choisi.

| Table | Dans la voiture | Ce qu'elle garde |
|---|---|---|
| `REG_parameters` | La cartographie commune à tout le site | Les réglages changés pour tout le monde |
| `REG_profile_parameters` | Les préférences du conducteur, qui passent avant la cartographie commune | Les réglages qu'une personne a changés pour elle seule |
| `REG_settings_journal` | Le carnet des reprogrammations | Chaque changement de réglage : quand, quoi, avant, après |
| `REG_settings_snapshots` | Les cartographies sauvegardées, pour revenir en arrière | Des points de restauration |
| `REG_settings_rights` | Qui a accès à la prise de reprogrammation | Qui peut voir ou changer quels réglages |
| `SY_creation_requests` | Le carnet de reçus | Les demandes déjà traitées, pour ne pas faire deux fois la même opération |

Les cinq premières programment la conduite du Moteur. La sixième est à part : le carnet de reçus n'est pas un réglage. Il est dans le programme parce qu'il appartient au fonctionnement du Moteur et non à un métier, et parce qu'il garde ce qui s'est passé dans ce site.

:::detail Clés Pivots `PF-*` (section)
`REG_parameters` (`PF-J1M-0614` · `PF-J2M-0670`) ; `REG_profile_parameters` (`PF-J1M-0615` · `PF-J2M-0671`) ; `REG_settings_journal` (`PF-J1M-0616` · `PF-J2M-0672`) ; `REG_settings_snapshots` (`PF-J1M-0618` · `PF-J2M-0674`) ; `REG_settings_rights` (`PF-J1M-0617` · `PF-J2M-0673`) ; `SY_creation_requests` (`PF-J1M-0619` · `PF-J2M-0675`) — Onglet(s) : `03e_J1_Moteur1_public`, `04e_J2_Moteur2_Prg_Ops`.
:::

## Même mécanique, autre conduite

Voici ce que change une reprogrammation. Léa a dépensé 250 € de courses sur un plafond de 400 €, soit 62,5 %. Le Moteur doit dire si c'est beaucoup.

{{figure: deux-cartographies | Une même pièce, deux programmes. :: Seuls les seuils changent. La fonction, elle, est la même au caractère près.}}

Avec les seuils d'usine, la jauge change de couleur à 50, 75 puis 90 %. À 62,5 %, Léa est au niveau moyen. Si le site abaisse les deux premiers seuils à 40 et 60 %, le même calcul répond niveau haut. Personne n'a modifié `m_niveauPlafond`, la pièce du m_shell qui donne le niveau d'une jauge. On a changé ce que le calculateur lui donne à lire.

:::detail Clés Pivots `PF-*` (section)
`m_niveauPlafond` (`PF-J1S-0495` · `PF-J2S-0593`) — Onglet(s) : `03d_J1_m_shell`, `04d_J2_m_shell`.
:::

## Jusqu'où va l'image

Une image aide tant qu'on sait où elle s'arrête. Quatre précisions évitent de lui faire dire trop.

1. **Un programme vide n'arrête pas le Moteur.** Quand aucun réglage n'a été changé, les six tables n'ont rien à dire et le Moteur roule avec ses réglages d'usine. Les tables elles-mêmes doivent pourtant exister : sans elles, l'organe des enveloppes et les calculs qui en dépendent ne s'installent pas.
2. **Le programme règle les pièces, il n'en fabrique pas.** Aucun réglage ne crée un calcul ou un organe.
3. **Une formule changée passe par l'atelier.** Le choix du site est noté dans `REG_parameters`, mais la formule doit être traduite avant de tourner. Le m_shell range cette traduction dans `M_formules`, et la base recompile les calculs concernés (chapitre 7).
4. **Une future table se range selon ce qu'elle contient.** Si elle porte un mécanisme, ou ce qu'un mécanisme produit, elle prend le préfixe `M_`. Si elle porte un choix du site, elle ne le prend pas.

:::attention Une exception assumée
`M_app_module_params` garde des choix, ceux de chaque application, et porte pourtant le préfixe `M_`. Elle a été laissée ainsi volontairement, avec les autres tables qui décrivent les applications (chapitre 18).
:::

:::retenir
Les pièces font le travail, le programme dit comment. On peut changer le programme tous les jours sans jamais ouvrir le moteur.
:::

:::detail
**L'image d'origine :** `docs/socle/MOTEUR-M-EXT.md`, fin de la section 7. **Les valeurs :** le classeur RJSF-RP-03 liste chaque réglage, sa valeur d'usine et l'endroit où il est lu.
:::

:::detail Clés Pivots `PF-*` (section)
`REG_parameters` (`PF-J1M-0614` · `PF-J2M-0670`) ; `M_formules` (`PF-J1M-0594` · `PF-J2M-0650`) ; `M_app_module_params` (`PF-J1M-0576` · `PF-J2M-0633`) — Onglet(s) : `03e_J1_Moteur1_public`, `04e_J2_Moteur2_Prg_Ops`.
:::
