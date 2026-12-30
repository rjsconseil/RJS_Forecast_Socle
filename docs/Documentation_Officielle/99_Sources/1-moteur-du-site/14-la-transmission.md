---
titre: La transmission : les pistons
chapeau: Le Moteur ne connaît pas les modules, et les modules ne connaissent pas l'intérieur du Moteur. Ils se rejoignent sur des emplacements nommés, les pistons `M_EXT_`.
image: les emplacements prévus sur le bloc, où chaque véhicule branche ce qu'il a
pieces: `M_EXT_0_mouvements`, `M_EXT_0_series`, `M_EXT_1_flux`, `M_EXT_2_enveloppes`, `M_EXT_L_muter`, `M_EXT_G_PointDepartFige`
---
## Le problème : parler sans se connaître

L'organe du temps a besoin de mouvements. L'organe des enveloppes aussi. Le plus simple serait d'écrire dans le Moteur : « lire la table des mouvements du budget ». Mais le Moteur dépendrait alors du budget, et ne pourrait plus servir sans lui.

La solution est celle de toutes les prises du monde. Le Moteur dit la **forme** de ce qu'il attend. Celui qui a la chose la présente sous cette forme. Aucun des deux n'a besoin de connaître l'autre.

## Trois étages dans la base

Dans la base, les pistons portent un chiffre. Il indique leur étage, et une règle : un étage ne lit que les étages inférieurs.

{{figure: etages | Les pistons de la base, d'étage en étage. :: Les données des modules entrent par le bas, la synthèse sort par le haut.}}

**L'étage 0 est l'admission.** Sept vues, vides au départ, que les modules remplissent.

| Emplacement | Ce qu'il attend | Qui le remplit aujourd'hui |
|---|---|---|
| `M_EXT_0_mouvements` | Des entrées et des sorties, prévues ou réglées | Budget |
| `M_EXT_0_series` | Des choses qui se répètent | Budget |
| `M_EXT_0_liens_enveloppes` | Quelle enveloppe finance quoi | Budget, Budget Famille |
| `M_EXT_0_elements` | Les sous-éléments d'une cible et leur part | Budget, Budget Famille |
| `M_EXT_0_points` | Ce qui est à examiner avant une clôture | BPM |
| `M_EXT_0_evenements` | Des dates à montrer sur le calendrier | Noyau (N1), Budget, Patrimoine |
| `M_EXT_0_taxonomie` | Les catégories ajoutées par une personne | Budget |

**L'étage 1 projette.** `M_EXT_1_flux` réunit le réel et le prévu (chapitre 10), `M_EXT_1_taxonomie` réunit la liste standard et les ajouts (chapitre 13).

**L'étage 2 fait la synthèse.** `M_EXT_2_enveloppes`, `M_EXT_2_points` et `M_EXT_2_plafonds` donnent les résultats que lisent les modules.

L'interdiction de lire vers le haut paraît sévère. Elle garantit qu'il n'existe jamais de boucle, et que l'on peut installer les étages dans l'ordre. Un étage qui lirait plus haut que lui est refusé à l'installation.

:::detail Clés Pivots `PF-*` (section)
`M_EXT_0_mouvements` (`PF-J1M-0705` · `PF-J2M-0802`) ; `M_EXT_0_series` (`PF-J1M-0707` · `PF-J2M-0804`) ; `M_EXT_0_liens_enveloppes` (`PF-J1M-0704` · `PF-J2M-0801`) ; `M_EXT_0_elements` (`PF-J1M-0702` · `PF-J2M-0799`) ; `M_EXT_0_points` (`PF-J1M-0706` · `PF-J2M-0803`) ; `M_EXT_0_evenements` (`PF-J1M-0703` · `PF-J2M-0800`) ; `M_EXT_0_taxonomie` (`PF-J1M-0708` · `PF-J2M-0805`) ; `M_EXT_1_flux` (`PF-J1M-0370` · `PF-J2M-0381`) ; *+4 autre(s) clé(s) en récapitulatif* — Onglet(s) : `03e_J1_Moteur1_public`, `04e_J2_Moteur2_Prg_Ops`.
:::

## Brancher une table

Un module branche ses données en écrivant une requête qui les présente sous la forme attendue. Voici, simplifié, ce que fait le module du budget pour ses séries :

```js
M_EXT_sql: [{
  bus: 'M_EXT_0_series',
  sql: `SELECT r.user_id, r.id, r."budgetId" AS conteneur_id, r.direction AS sens, r."amountCents" AS montant,
               r.cadence, r."firstDate" AS date_debut, r."endDate" AS date_fin, r."cancelledAt" AS annulee, r.label AS libelle
        FROM "MB_recurrences" r`,
}]
```

Le Moteur réunit toutes les requêtes branchées sur un même emplacement. Il vérifie les colonnes, complète celles qui sont facultatives et crée la vue.

**Si personne ne branche rien**, l'emplacement devient une vue vide, avec les bonnes colonnes. Les organes qui la lisent s'installent et répondent normalement : il n'y a simplement rien à montrer. C'est pourquoi un moteur nu démarre sans erreur.

## Cinq familles dans le JavaScript

Côté m_shell, les pistons portent une lettre.

{{figure: familles | Les cinq familles d'extensions du m_shell. :: Chacune a son rôle, et un nom qui l'annonce.}}

Un exemple montre l'utilité des gardes et des suites. Quand on renomme un projet, son budget doit changer de nom aussi. Le module des projets ne connaît pas les budgets, qui sont au-dessus de lui. Le module du budget dépose donc une **suite** sur l'écriture des projets : « quand un projet change de nom, renommer son budget ». Le tout se fait dans la même transaction, et le module des projets n'en sait rien.

:::detail Clés Pivots `PF-*` (section)
`PF-J1S-0001..PF-J1S-0803` (03d_J1_m_shell) — Onglet(s) : `03d_J1_m_shell`.
:::

## Pas de pièce inutile

Un emplacement que personne ne remplit, ou que personne ne lit, encombre et trompe. La vérification du dépôt refuse les pistons morts : chaque emplacement de l'étage 0 doit être branché par au moins un module et lu par le Moteur ; chaque piston des étages supérieurs doit être employé quelque part.

:::image
Un même bloc peut équiper une berline ou un utilitaire. Les supports et les prises sont aux mêmes endroits ; chaque véhicule y branche sa boîte, son alternateur, sa pompe. Le motoriste n'a pas besoin de savoir lesquels. Il a seulement dessiné les emplacements.
:::

:::retenir
Le Moteur annonce une forme, le module la remplit. Un chiffre dit l'étage dans la base, une lettre dit la famille dans le JavaScript.
:::

:::detail
**Dans la base :** `m_extensions_sql.mjs` définit les sept formes, colonne par colonne. **Dans le code :** les branchements sont dans le fichier `index.mjs` de chaque module, sous le nom `M_EXT_sql`. **La grammaire :** `docs/socle/MOTEUR-M-EXT.md`, section 3. **La liste :** RJSF-RP-01, feuille des pistons.
:::

:::detail Clés Pivots `PF-*` (section)
`m_extensions_sql.mjs` (`PF-J1M-0263` · `PF-J2M-0274`) — Onglet(s) : `03e_J1_Moteur1_public`, `04e_J2_Moteur2_Prg_Ops`.
:::
