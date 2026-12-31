---
titre: Reconnaître une pièce
chapeau: Un nom dit à qui appartient une chose, ce qu'elle est et où la trouver. La grammaire est celle du Moteur du site, avec un `F` à la place du `M` et une frontière plus stricte.
image: les références gravées sur chaque pièce, avec la marque d'un autre atelier
origine: le chapitre 4 de RJSF-MR-01, même grammaire de noms
---
## Lire un nom

Tout ce qui appartient au moteur commence par `F_` dans la base et par `f_` dans les fichiers et les fonctions. Le `F` est celui de « Financement ». La suite du nom est en anglais, comme tout l'intérieur du moteur : un code destiné à partir ailleurs parle la langue la plus commune.

{{figure: anatomie-nom | Trois noms démontés. :: Marque, sorte, sens : la lecture est la même que dans le Moteur du site.}}

| Préfixe | Sorte | Exemple |
|---|---|---|
| `F_` suivi d'un nom | Une table | `F_envelopes`, `F_versions` |
| `F_res_` | Une table de résultats gardés | `F_res_envelopes` |
| `F_FUNC_` | Une fonction | `F_FUNC_occurrences` |
| `F_PROC_` | Une procédure | `F_PROC_open_batch` |
| `F_VIEW_` | Une vue | `F_VIEW_integrity` |
| `F_TRIG_` | Un déclencheur | `F_TRIG_recompile` |
| `F_EXT_` | Un piston | `F_EXT_0_movements`, `F_EXT_L_createEnvelope` |
| `f_` | Un fichier, une fonction du code | `f_decisions.mjs`, `f_assemble` |

## Une frontière en sept règles

Le Moteur du site partage son schéma et ses dossiers avec le reste du site. Celui-ci est enfermé dans un seul dossier et un seul schéma. Sa frontière peut donc être plus sévère. Trois règles regardent l'extérieur, quatre regardent l'intérieur.

{{figure: frontiere | La frontière du Moteur de Financement. :: Un seul passage dans chaque sens : le relais appelle le moteur, et l'hôte se branche sur des prises nommées.}}

**Hors du moteur.**

1. Aucun nom ne commence par `F_` ou `f_`, ni en base, ni dans le code, ni pour un fichier. Seuls les branchements `F_EXT_…` sont permis, et ils doivent suivre la grammaire.
2. Quelques fichiers seulement ont le droit d'appeler le moteur : le relais, le pont d'installation, l'adaptateur du service autonome (chapitre 23) et des outils de contrôle. Le site en tient la liste, huit fichiers au 30 décembre 2026. Ils emploient les noms du moteur sans en créer.
3. Personne d'autre ne nomme son schéma.

**Dans le moteur.**

4. Tout ce qui est créé porte le préfixe, et seul le dossier `base-de-donnees/` change la forme de la base.
5. Il n'importe que lui-même et Node. Sa partie générale n'emploie rien de sa partie orientée Forecast.
6. Aucun mot de l'hôte n'y entre : ni module, ni page, ni table du site.
7. Un étage ne lit que des étages plus bas, et aucune pièce ne tourne à vide.

La commande qui vérifie ces règles est celle du premier moteur. Elle contrôle les deux.

```bash
npm run controle:moteur -- --verifier
```

## Où sont rangés les fichiers

| Dossier de `f_moteur/` | Contenu |
|---|---|
| `shared/` | Ce que la base et le serveur lisent tous les deux : le manifeste, la grammaire, les formules, les champs, les états, et les dix **fiches d'organe** |
| `base-de-donnees/` | Les cinq fichiers SQL, les douze pistons (un fichier chacun) et l'installateur |
| `api/` | Le code des organes, un dossier par organe, et le montage, `f_engine.mjs` |
| `f_shell/` | La porte officielle : un seul fichier, qui rassemble tout ce qu'un hôte peut employer |
| `f_control.mjs` | Les sept règles ci-dessus, écrites sous forme de contrôle |

Un organe se retrouve donc à trois endroits, toujours sous le même nom. Pour les décisions : la fiche `shared/f_organs/f_decisions.mjs`, le code `api/f_decisions/f_decisions.mjs`, les pistons `F_EXT_3_decisions` et `F_EXT_5_settlements`.

## Les noms voisins, à ne pas confondre

Le financement a laissé des traces ailleurs que dans ce dossier. Trois familles de noms se ressemblent, et ne désignent pas la même chose.

| Ce qu'on lit | À qui c'est | Ce que c'est |
|---|---|---|
| `F_envelopes`, `F_EXT_…` | Au Moteur de Financement | Ses pièces, dans le schéma `Financement` |
| `M_envelopes`, `M_envelope_…` | Au Moteur du site | Les tables où le site range ses enveloppes |
| `FN_envelope_rules`, `PROC_FN_…`, `FUNC_FN_…` | À la section Financement du site | Les règles gardées par enveloppe, et les lectures qui rapportent au site les résultats du moteur |

:::attention `F_` et `FN_`
`FN_` est un préfixe de section, comme `MB_` pour le budget. `F_` est un préfixe de moteur, comme `M_`. Une table `FN_…` n'est jamais une pièce du Moteur de Financement, même si elle parle d'enveloppes.
:::

:::image
Deux ateliers peuvent travailler sur la même voiture. Tant que chacun grave sa marque sur ses pièces, on sait toujours à qui renvoyer celle qu'on tient dans la main.
:::

:::retenir
`F_` ou `f_` : c'est au Moteur de Financement. `F_EXT_` : c'est là que l'hôte se branche. `FN_` : c'est au site.
:::

:::detail
**Dans le code :** `f_moteur/shared/f_grammar.mjs` pour la grammaire, `f_moteur/f_control.mjs` pour les sept règles. **L'origine :** {{MR-01 § 4}}.
:::
