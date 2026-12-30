---
titre: Des données qui ne peuvent pas mentir
chapeau: Un calcul juste sur des données fausses donne un résultat faux. Le Moteur fait donc garder les données par la base elle-même, qui refuse ce qui ne tient pas debout.
image: les sécurités mécaniques, qui empêchent de passer la marche arrière à pleine vitesse
pieces: `M_relations`, `M_etats`, `M_transitions`, `M_journal`, `M_objet_meta`, `M_VIEW_garanties`, `M_VIEW_orphelins`
---
## Quatre portes avant l'écriture

Le m_shell vérifie chaque demande avant de l'envoyer (chapitre 17). Mais un programme peut avoir un défaut, et quelqu'un peut un jour écrire directement dans la base. Le Moteur ajoute donc une seconde protection, plus profonde : des règles inscrites dans la base, que personne ne peut contourner par distraction.

{{figure: garanties | Ce qu'une donnée traverse avant d'être écrite. :: À chaque porte, un exemple de ce qui est refusé.}}

**Le type.** Les montants sont des nombres entiers de centimes, les dates de vraies dates, les réponses par oui ou non de vrais booléens. Une date impossible n'est pas « corrigée » : elle est refusée.

**La garde.** Elle limite les valeurs possibles : un montant qui ne peut pas être négatif, un nombre de périodes entre 1 et 600, un état qui doit faire partie d'une liste. La base installée porte 166 gardes de ce type, toutes nommées `g_<table>_<champ>_<règle>`.

**Le lien.** Un champ qui désigne un objet doit désigner un objet qui existe. Il y a 76 liens, nommés `fk_<table>_<champ>`.

**Le passage.** Un état ne peut pas être remplacé par n'importe quel autre. Cette dernière porte est tenue à la fois par le m_shell et directement en base par les déclencheurs `M_TRIG_transition_*` (`M_PROC_attacher_triggers_transitions`), d'après les règles rangées dans `M_transitions`.

Les gardes et les liens ne sont pas écrits un par un. Un module décrit ses champs en quelques mots, par exemple `amountCents: 'bigint>=0'`. Le Moteur en tire à la fois la colonne, la garde de la base et la vérification faite par le serveur. La même règle est donc appliquée aux deux endroits, sans risque d'oubli.

:::detail Clés Pivots `PF-*` (section)
`M_PROC_attacher_triggers_transitions` (`PF-J1M-0433` · `PF-J2M-0444`) ; `M_transitions` (`PF-J1M-0612` · `PF-J2M-0668`) — Onglet(s) : `03e_J1_Moteur1_public`, `04e_J2_Moteur2_Prg_Ops`.
:::

## Chacun chez soi

Les données de chaque profil sont séparées. Cette séparation ne repose pas seulement sur le soin des programmeurs : elle est inscrite dans les liens.

{{figure: cle-composite | Un lien porte toujours le profil avec l'identifiant. :: Une course de Léa ne peut pas désigner le budget de Marc, même si son identifiant existe.}}

Un lien ordinaire dirait : « ce mouvement désigne le budget B ». Les liens du Moteur disent : « ce mouvement **de Léa** désigne le budget B **de Léa** ». Si le budget B appartient à Marc, le couple n'existe pas, et la base refuse. Une erreur dans le code ne peut pas mélanger deux profils.

Ces liens sont vérifiés à la fin de la transaction, et non à chaque ligne. On peut donc créer dans la même opération un projet et son budget, chacun désignant l'autre, sans se soucier de l'ordre.

## Des passages autorisés

Beaucoup d'objets ont un état. Une enveloppe est active, abandonnée, libérée ou clôturée. Tous les changements ne se valent pas : une enveloppe clôturée ne doit jamais redevenir active, sans quoi un cycle terminé pourrait changer.

{{figure: machine-enveloppe | Les états d'une enveloppe et les passages permis. :: Tout ce qui n'est pas dessiné est refusé.}}

`M_etats` liste les états, avec leur nom en français et les **groupes** auxquels ils appartiennent. Ces groupes sont précieux : au lieu d'écrire partout « abandonnée ou libérée », on écrit « arrêtée ». Si un nouvel état arrive un jour dans ce groupe, tous les calculs qui parlent d'enveloppes arrêtées le prennent en compte.

`M_transitions` liste les passages permis, avec leur raison. Le m_shell la consulte avant chaque changement d'état, et la base la verrouille elle-même au moment d'écrire grâce à `M_FUNC_transition_permise` et aux 16 déclencheurs `M_TRIG_transition_*` posés à l'installation (`SQLSTATE 23514` sur tout passage interdit, même en SQL direct).

:::detail Clés Pivots `PF-*` (section)
`M_etats` (`PF-J1M-0593` · `PF-J2M-0649`) ; `M_transitions` (`PF-J1M-0612` · `PF-J2M-0668`) ; `M_FUNC_transition_permise` (`PF-J1M-0422` · `PF-J2M-0433`) — Onglet(s) : `03e_J1_Moteur1_public`, `04e_J2_Moteur2_Prg_Ops`.
:::

## Ce qui a été fait, et par qui

Chaque commande réussie laisse une ligne dans `M_journal` : l'heure, le nom de la commande, le profil, les objets créés, les objets modifiés. Le journal est écrit dans la même transaction que la commande. Il ne peut donc pas annoncer une chose qui n'a pas eu lieu, ni oublier une chose qui a eu lieu.

De plus, chaque objet garde sa propre mémoire dans `M_objet_meta` : la commande qui l'a créé, et la dernière qui l'a changé.

:::detail Clés Pivots `PF-*` (section)
`M_journal` (`PF-J1M-0596` · `PF-J2M-0652`) ; `M_objet_meta` (`PF-J1M-0601` · `PF-J2M-0657`) — Onglet(s) : `03e_J1_Moteur1_public`, `04e_J2_Moteur2_Prg_Ops`.
:::

## Deux miroirs pour vérifier

Deux vues permettent de vérifier l'état de la base à tout moment.

- **`M_VIEW_garanties`** montre chaque garde et chaque lien, avec sa règle, et dit si elle a été vérifiée sur les données existantes. Dans la base installée, les 242 garanties sont vérifiées.
- **`M_VIEW_orphelins`** cherche les liens qui ne mènent nulle part. Elle doit toujours être vide.

La distinction « vérifiée » a son importance. Quand on ajoute une règle à une base déjà remplie, une ancienne donnée peut la contredire. Le Moteur ne bloque pas l'installation pour autant : il pose la règle pour toutes les écritures futures, et signale qu'il reste d'anciennes lignes à corriger.

:::retenir
Le serveur vérifie avant d'écrire, la base vérifie en écrivant. Une donnée qui ne respecte pas les règles n'entre pas, quelle que soit la façon dont elle arrive.
:::

:::detail
**Dans la base :** `m_noyau.sql`, parties A et F ; les vues `M_VIEW_garanties` et `M_VIEW_orphelins` se lisent avec une simple requête. **Dans le code :** `base-de-donnees/moteur/m_schema.mjs` pour le petit langage de description. **Les listes :** RJSF-DD-01 donne les gardes et les liens de chaque table, RJSF-RP-03 les 190 états et les 82 passages.
:::

:::detail Clés Pivots `PF-*` (section)
`M_VIEW_garanties` (`PF-J1M-0459` · `PF-J2M-0470`) ; `M_VIEW_orphelins` (`PF-J1M-0460` · `PF-J2M-0471`) ; `m_noyau.sql` (`PF-J1M-0375` · `PF-J2M-0386`) ; `base-de-donnees/moteur/m_schema.mjs` (`PF-J1M-0334` · `PF-J2M-0345`) — Onglet(s) : `03e_J1_Moteur1_public`, `04e_J2_Moteur2_Prg_Ops`.
:::
