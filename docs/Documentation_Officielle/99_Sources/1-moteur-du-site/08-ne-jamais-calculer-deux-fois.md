---
titre: Ne jamais calculer deux fois
chapeau: Un écran a besoin de dizaines de calculs. Les refaire à chaque ouverture serait lent ; les garder sans précaution serait faux. Le Moteur garde les résultats et sait, sans se tromper, quand ils ont vieilli.
image: le compteur qui dit quand la vidange est à refaire, au lieu de démonter le moteur pour vérifier
pieces: `M_versions`, `M_empreintes`, `M_procedures`, `M_PROC_declarer_procedure`, `M_PROC_ouvrir_lots`, `M_lancements`
---
## Le problème des chiffres gardés

Garder un résultat est facile. Savoir s'il est encore bon l'est beaucoup moins.

La façon naïve consiste à relire toutes les données pour voir si l'une d'elles a changé. Mais relire les données coûte presque aussi cher que refaire le calcul. L'autre façon consiste à tenir une liste de règles : « quand un mouvement change, refaire le budget ». Il en manque toujours une, et l'erreur ne se voit que des semaines plus tard.

Le Moteur emploie une troisième idée, celle du compteur.

## Des compteurs plutôt que des comparaisons

Chaque fois qu'une table change, un petit compteur avance. Ces compteurs sont dans `M_versions` : une ligne par table et par profil, avec un nombre qui ne fait que monter.

Le compteur ne dit pas ce qui a changé. Il dit que quelque chose a changé, et cela suffit. Pour savoir si un résultat est encore bon, le Moteur compare les compteurs des tables que ce calcul a lues. Il lit une dizaine de nombres, jamais les milliers de lignes qui sont derrière.

{{figure: empreinte | Comment le Moteur sait qu'un résultat a vieilli. :: Les compteurs des tables lues, le jour et la version installée forment une empreinte. Une empreinte différente veut dire : à refaire.}}

Les compteurs avancent tout seuls. Quatre déclencheurs sont posés sur chacune des 67 tables qui ont un profil, et un sur chacune des 15 tables communes à tout le site. Enregistrer trois cents mouvements d'un coup fait avancer le compteur d'un seul cran, car le déclencheur réagit à l'écriture et non à chaque ligne. Sur les tables de détail (`M_details`), trois déclencheurs dédiés (`M_FUNC_trig_version_parent_ins`, `M_FUNC_trig_version_parent_upd`, `M_FUNC_trig_version_parent_del`) remontent le profil parent pour n'invalider que le compte modifié — jamais la partition commune `*`. Pour encaisser la fréquence d'écriture à haute volumétrie, `M_versions` est réglée avec `fillfactor = 80` et `autovacuum_vacuum_scale_factor = 0.02`.

Les tables communes ont leur propre compteur, noté `*`. Quand un réglage du site change, tous les profils voient leurs résultats vieillir. Quand Léa enregistre une course, seuls les siens vieillissent.

:::detail Clés Pivots `PF-*` (section)
`M_versions` (`PF-J1M-0613` · `PF-J2M-0669`) — Onglet(s) : `03e_J1_Moteur1_public`, `04e_J2_Moteur2_Prg_Ops`.
:::

## L'empreinte

L'**empreinte** rassemble en un court code tout ce dont un résultat dépend :

- la version du code installé dans la base, pour qu'aucun ancien résultat ne survive à une mise à jour ;
- les paramètres de la demande, c'est-à-dire le jour ;
- le compteur du profil et le compteur commun de chaque table lue.

Deux empreintes égales garantissent que rien n'a bougé. La liste des tables lues n'est pas déclarée par le programmeur : le Moteur l'a trouvée lui-même en lisant le texte SQL du calcul (chapitre 5). Il ne peut donc pas en oublier une.

:::exemple
Le 25 décembre, Léa ouvre son budget. Les postes sont calculés, puis gardés avec leur empreinte. Elle ferme et rouvre la page : l'empreinte est la même, le résultat gardé est relu en un instant. Elle enregistre 46 € de courses : le compteur des mouvements avance, l'empreinte change, les postes sont recalculés. Le lendemain matin, le jour a changé : même sans nouvelle dépense, ils sont recalculés aussi, car une échéance a pu arriver.
:::

## Une procédure, cinq façons de finir

Chaque calcul du site est une **procédure**. Personne n'écrit ces procédures à la main. Un module écrit la fonction qui calcule, puis la déclare ; `M_PROC_declarer_procedure` fabrique tout le reste : la table qui gardera le résultat, la procédure qui compare les empreintes, le nom que le serveur emploiera et la ligne d'inventaire.

Quand on l'appelle, une procédure finit toujours par l'une de ces issues :

{{figure: issues | Les issues d'une procédure. :: Le Moteur répond d'abord, il enregistre ensuite. La personne n'attend jamais l'écriture.}}

Toutes les procédures ne gardent pas leur résultat. Sur 84, 29 le font : celles dont le calcul coûte plus cher que la relecture. Les autres recalculent à chaque fois, parce que garder leur résultat ne ferait rien gagner.

En exploitation à très haute volumétrie, une table de paramétrage — **`M_materialisation_exclusions`** — permet de désactiver par exception l'enregistrement d'une procédure précise sans toucher à son code : `CALL "M_PROC_regler_materialisation"(p_procedure, p_active, p_raison, p_purger)` l'inscrit ou la réactive à chaud. `M_FUNC_materialisation_active(p_nom)` est consultée par les procédures générées, `M_PROC_ouvrir_lots`, `M_PROC_executer_lot` et `base:preparer` : toute procédure exclue est relue à la volée sans écrire ni dans `<SEC>_res_*` ni dans `M_empreintes`.

La même procédure sert aux deux usages, lire et enregistrer. Un mode, passé à l'appel, choisit : `total` pour répondre, `enregistrer` pour garder. Un verrou empêche deux enregistrements simultanés du même calcul pour le même profil.

:::detail Clés Pivots `PF-*` (section)
`M_PROC_declarer_procedure` (`PF-J1M-0436` · `PF-J2M-0447`) ; `enregistrer` (`PF-J1S-0247` · `PF-J2S-0345`) — Onglet(s) : `03e_J1_Moteur1_public`, `04e_J2_Moteur2_Prg_Ops`, `03d_J1_m_shell`.
:::

## Répondre d'abord, enregistrer ensuite

Quand un résultat est à refaire, le Moteur calcule et répond tout de suite. L'enregistrement attend que la réponse soit partie. Il se fait en arrière-plan, et les demandes en attente sont regroupées dans une file bornée (`SOCLE_MAX_PENDING_LOTS`, 256 lots par défaut ; tampon `M_lancements` borné par `SOCLE_MAX_JOURNAL_BUFFER`, 4 096 entrées) : pendant une rafale de saisies, seul l'état le plus récent est enregistré sans saturer la mémoire ni le pool PostgreSQL.

Chaque lancement d'une procédure qui garde son résultat laisse une trace dans `M_lancements` : quelle procédure, quelle issue, combien de temps, combien de lignes. C'est là qu'on regarde quand un écran paraît lent.

:::detail Clés Pivots `PF-*` (section)
`M_lancements` (`PF-J1M-0597` · `PF-J2M-0653`) — Onglet(s) : `03e_J1_Moteur1_public`, `04e_J2_Moteur2_Prg_Ops`.
:::

## Deux allers-retours au lieu de quatre-vingt-trois

Il reste un coût invisible : le trajet entre le serveur et la base. Chaque question posée séparément attend sa réponse avant que la suivante ne parte. Pour ouvrir toutes les procédures du site, cela ferait 83 trajets.

{{figure: aller-retours | Ouvrir tous les calculs en deux trajets. :: Le premier demande tout, le second rapporte toutes les lignes.}}

`M_PROC_ouvrir_lots` reçoit la liste complète et ouvre tous les calculs en une fois. Un second trajet rapporte toutes les lignes. Le nombre d'allers-retours passe de 83 à 2. Les procédures sont ouvertes dans l'ordre alphabétique, toujours le même, pour que deux demandes simultanées ne puissent pas se bloquer l'une l'autre.

L'ensemble est lu dans une seule transaction en lecture. Tous les chiffres d'un écran correspondent donc au même instant : le total du budget et la liste des dépenses ne peuvent pas se contredire.

:::detail Clés Pivots `PF-*` (section)
`M_PROC_ouvrir_lots` (`PF-J1M-0446` · `PF-J2M-0457`) — Onglet(s) : `03e_J1_Moteur1_public`, `04e_J2_Moteur2_Prg_Ops`.
:::

## Le ménage

Des résultats gardés finissent par occuper de la place. Le travail de la nuit appelle `M_PROC_nettoyer_cache`, qui retire les traces de lancement de plus de trente jours, ainsi que les résultats, les empreintes et les compteurs des profils qui n'existent plus. Il ne supprime jamais une donnée : tout ce qu'il enlève peut être recalculé.

:::image
Un carnet d'entretien ne demande pas de démonter le moteur pour savoir si l'huile est usée. On lit le compteur. S'il a assez avancé depuis la dernière fois, on refait la vidange ; sinon, on roule. Le Moteur entretient ses chiffres de la même façon.
:::

:::retenir
Un résultat est gardé avec l'empreinte de ce qu'il a lu. Même empreinte : on relit. Empreinte différente : on refait. Personne n'a à dire au Moteur ce qui dépend de quoi.
:::

:::detail
**Dans la base :** `m_noyau.sql`, parties B et D (incluant `M_materialisation_exclusions` et `M_PROC_regler_materialisation`). **Dans le code :** `api/src/moteur/m_stockage/m_ecrans.mjs` pour l'ouverture groupée et l'enregistrement différé borné. **La liste :** RJSF-RP-01 donne les procédures avec ce que chacune lit. **Pour écrire une procédure :** `docs/PROCEDURES.md`. **Les mesures :** `docs/socle/MANUEL-TECHNIQUE-MOTEUR.md`.
:::

:::detail Clés Pivots `PF-*` (section)
`M_PROC_nettoyer_cache` (`PF-J1M-0443` · `PF-J2M-0454`) ; `m_noyau.sql` (`PF-J1M-0375` · `PF-J2M-0386`) ; `api/src/moteur/m_stockage/m_ecrans.mjs` (`PF-J1M-0064` · `PF-J2M-0064`) — Onglet(s) : `03e_J1_Moteur1_public`, `04e_J2_Moteur2_Prg_Ops`.
:::
