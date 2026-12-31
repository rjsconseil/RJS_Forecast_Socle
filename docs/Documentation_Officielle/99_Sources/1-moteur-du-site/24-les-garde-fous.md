---
titre: Les garde-fous
chapeau: Une règle que personne ne vérifie finit par ne plus être vraie. Celles de ce manuel sont vérifiées par des programmes, à quatre moments, et un oubli s'arrête là où il naît.
image: le contrôle technique, les voyants au tableau de bord et la révision de nuit
pieces: `M_VIEW_guarantees`, `M_VIEW_orphans`, `m_night.mjs`, `M_fingerprints`
---
## Quatre moments

Plus une erreur est trouvée tôt, moins elle coûte. Le Moteur est donc surveillé à quatre moments, du plus tôt au plus tard.

{{figure: garde-fous | Les quatre moments où une erreur est arrêtée. :: Ce qui échappe à l'un est rattrapé par le suivant.}}

:::detail Clés Pivots `PF-*` (section)
`PF-GOU-0001..PF-GOU-0343` (05_Gouvernance_CI_Liv) — Onglet(s) : `05_Gouvernance_CI_Liv`.
:::

## Quand on écrit du code

Un programme, `npm run controle:moteur`, relit tout le dépôt et vérifie six règles du Moteur.

| | Règle | Ce qu'elle empêche |
|---|---|---|
| 1 | Aucun nom en `M_` ou `m_` hors du Moteur | Qu'un module se fasse passer pour une pièce du Moteur |
| 2 | Tout piston suit la grammaire `M_EXT_` | Un branchement que personne ne saurait lire |
| 3 | Un étage ne lit que des étages plus bas | Un calcul qui se mord la queue |
| 4 | Le Moteur n'importe aucun module du site | Un Moteur qui ne pourrait plus partir seul |
| 5 | Aucune table métier n'est nommée dans le Moteur | La même chose, en SQL |
| 6 | Tout piston est rempli et employé | Des prises mortes, gardées au cas où |

D'autres programmes surveillent le reste. L'un refuse toute modification de structure dans le code du serveur. Un autre compte les calculs encore faits en JavaScript : ce nombre a un plafond, et le plafond ne peut que descendre. C'est la méthode retenue pour tout ce qui n'est pas encore parfait. On ne demande pas de tout corriger d'un coup, on interdit d'en ajouter.

Viennent enfin les tests, 164 fichiers pour le serveur. Ceux qui ont besoin d'une base installent la leur, travaillent, et l'effacent.

Tout cela est rejoué sur une machine neuve à chaque proposition de code. Rien n'entre dans la version principale tant qu'un contrôle obligatoire est rouge.

## Quand on installe

L'installation pose les garanties de la base, puis demande à PostgreSQL de les vérifier une par une sur les données présentes. La vue `M_VIEW_guarantees` en donne la liste et l'état : 242 au 25 décembre 2026, toutes validées. La vue `M_VIEW_orphans` cherche les lignes qui montreraient un objet disparu.

:::detail Clés Pivots `PF-*` (section)
`M_VIEW_guarantees` (`PF-J1M-0459` · `PF-J2M-0470`) ; `M_VIEW_orphans` (`PF-J1M-0460` · `PF-J2M-0471`) — Onglet(s) : `03e_J1_Moteur1_public`, `04e_J2_Moteur2_Prg_Ops`.
:::

## Quand on démarre

Le serveur refuse de servir s'il manque quelque chose. Version de la base différente de celle du code, déclaration de module bancale, signature d'application en double : dans tous ces cas, il s'arrête et dit quelle commande lancer. Un site éteint avec un message clair se répare plus vite qu'un site allumé avec des chiffres faux.

## Chaque nuit

À trois heures et demie, un programme fait ce que personne ne pense à faire.

1. Il **sauvegarde** la base.
2. Il **restaure** cette sauvegarde dans une base jetable et compare chaque table à l'original. Une sauvegarde que l'on n'a jamais essayé de relire n'en est pas une.
3. Sur cette copie, il **contrôle** les garanties et l'intégrité de tous les profils, puis recalcule tous les résultats gardés et les compare à ceux qui étaient enregistrés.
4. Il fait le **ménage** dans les sauvegardes : les trente dernières sont conservées.
5. Il **prépare** les calculs de la journée, pour que la première page du matin s'ouvre vite, et retire les traces de calcul trop anciennes.

Le recalcul de l'étape 3 est la vérification la plus profonde du système. Il répond à une question que rien d'autre ne pose : les chiffres que la base ressert depuis des jours sont-ils toujours ceux qu'elle trouverait en les refaisant ? Le compte rendu s'affiche dans la page Réglages, « État du site ». En cas de problème, une notification apparaît sur l'ordinateur.

:::image
Il y a le contrôle de l'usine, avant la vente. Il y a les voyants, à chaque démarrage. Et il y a la révision, faite pendant que la voiture dort. Aucun ne remplace les autres.
:::

:::retenir
Chaque règle a son contrôle, et chaque sauvegarde a été relue. Ce qui n'est pas vérifié n'est pas considéré comme vrai.
:::

:::detail
**La liste des contrôles et la façon de les lancer :** RJSF-MD-01, chapitre 9 et annexe B. **Les travaux de la nuit, leur compte rendu et que faire en cas d'alerte :** RJSF-ME-02. **Dans le code :** `scripts/controle-*.mjs`, `scripts/exploitation/nuit.mjs`, `.github/workflows/ci.yml`.
:::

:::detail Clés Pivots `PF-*` (section)
`scripts/exploitation/nuit.mjs` (`PF-J2S-1035`) — Onglet(s) : `04d_J2_m_shell`.
:::
