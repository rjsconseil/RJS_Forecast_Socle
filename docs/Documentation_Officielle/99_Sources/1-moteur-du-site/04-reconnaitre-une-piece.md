---
titre: Reconnaître une pièce
chapeau: Dans RJS Forecast, un nom dit à qui appartient une chose, ce qu'elle est et où la trouver. Cette règle est tenue par une vérification automatique, pas par la bonne volonté.
image: les références gravées sur chaque pièce
---
## Lire un nom

Tout ce qui appartient au Moteur commence par `M_` dans la base et par `m_` dans les fichiers et les fonctions JavaScript. Ce préfixe passe avant tous les autres. Une fonction du site s'appelle `FUNC_MB_…` ; une fonction du Moteur s'appelle `M_FUNC_…`. Un simple tri alphabétique suffit donc à séparer les deux mondes.

{{figure: anatomie-nom | Trois noms démontés. :: La première partie dit à qui appartient la pièce, la deuxième dit sa sorte, la suite dit ce qu'elle fait.}}

## Les sortes de pièces

| Préfixe | Sorte | Exemple |
|---|---|---|
| `M_` suivi d'un nom | Une table | `M_versions`, `M_envelopes` |
| `M_FUNC_` | Une fonction : elle répond à une question. Seules celles des déclencheurs écrivent | `M_FUNC_occurrences` |
| `M_PROC_` | Une procédure : elle fait un travail | `M_PROC_ouvrir_lots` |
| `M_VIEW_` | Une vue : une question posée d'avance | `M_VIEW_garanties` |
| `M_TRIG_` | Un déclencheur : il réagit à une écriture | `M_TRIG_ver_upd` |
| `M_EXT_` | Un piston : un emplacement pour brancher un module | `M_EXT_0_mouvements`, `M_EXT_L_cloturer` |
| `m_` | Un fichier ou une fonction du m_shell | `m_gestionnaire.mjs`, `m_periodeContenant` |

Les pistons ont leur propre grammaire, parce qu'ils sont le seul endroit où le Moteur et les modules se touchent. Un chiffre après `M_EXT_` indique un étage de calcul dans la base ; une lettre indique une famille d'extension en JavaScript. Le chapitre 14 les présente en détail.

:::detail Clés Pivots `PF-*` (section)
`M_versions` (`PF-J1M-0613` · `PF-J2M-0669`) ; `M_envelopes` (`PF-J1M-0592` · `PF-J2M-0648`) ; `M_FUNC_occurrences` (`PF-J1M-0408` · `PF-J2M-0419`) ; `M_PROC_ouvrir_lots` (`PF-J1M-0446` · `PF-J2M-0457`) ; `M_VIEW_garanties` (`PF-J1M-0459` · `PF-J2M-0470`) ; `M_TRIG_ver_upd` (`PF-J1M-1308` · `PF-J2M-1230`) ; `M_EXT_0_mouvements` (`PF-J1M-0705` · `PF-J2M-0802`) ; `M_EXT_L_cloturer` (`PF-J1M-0208` · `PF-J2M-0208`) ; *+2 autre(s) clé(s) en récapitulatif* — Onglet(s) : `03e_J1_Moteur1_public`, `04e_J2_Moteur2_Prg_Ops`.
:::

## La frontière

Une frontière ne vaut que si elle est tenue des deux côtés. Celle du Moteur tient en quatre règles.

{{figure: frontiere | La frontière du Moteur. :: Les modules appellent le Moteur et se branchent sur ses pistons. Le Moteur, lui, n'appelle jamais un module et ne connaît le nom d'aucun d'eux.}}

1. **Le préfixe est réservé.** Hors du Moteur, rien ne peut s'appeler `M_…` ou `m_…`, ni dans la base ni dans le code. La seule exception est `M_EXT_…`, puisque les modules doivent nommer le piston sur lequel ils se branchent.
2. **Le Moteur n'importe jamais le produit.** Ses fichiers ne lisent aucun fichier des modules ni du dossier `produit/`. C'est ce qui permet de l'extraire et de le faire tourner seul.
3. **Le Moteur ne cite aucune table métier.** Il ne connaît ni les projets, ni les budgets, ni l'adresse d'une page.
4. **Aucun piston mort.** Un piston qui n'est branché à rien, ou que personne ne lit, est une erreur. On ne garde pas de pièce « au cas où ».

Une commande vérifie ces règles dans tout le dépôt et refuse une livraison qui les enfreint :

```bash
npm run controle:moteur -- --verifier
```

## Où sont rangés les fichiers

Le Moteur occupe trois dossiers, et trois seulement.

| Dossier | Contenu |
|---|---|
| `base-de-donnees/moteur/` | Les sept fichiers SQL, la définition des tables et tout ce qui installe ou recharge la base |
| `api/src/moteur/` | Le m_shell : registre, stockage, objets, réglages, lectures, cycles, enveloppes, services |
| `shared/moteur/` | Ce que le serveur et les écrans partagent : dates, formules, états, listes, diagnostics |

Le dossier `api/src/moteur/` suit les organes : `m_stockage/` pour M2, `m_objets/` pour M3, `m_reglages/` et `m_lectures/` pour M4, `m_services/` pour M5 et M10, `m_cycles/` pour M7, `m_enveloppes/` pour M8. Ces trois dossiers suffisent à faire fonctionner un moteur nu, sans aucun module du site. Un test le prouve en les copiant seuls dans un autre endroit et en y lançant une petite application (chapitre 23).

:::detail Clés Pivots `PF-*` (section)
`PF-J1S-0001..PF-J1S-0803` (03d_J1_m_shell) ; `PF-J1M-0001..PF-J1M-1625` (03e_J1_Moteur1_public) — Onglet(s) : `03d_J1_m_shell`, `03e_J1_Moteur1_public`.
:::

## Les noms hors du Moteur

Pour lire la base, il est utile de savoir aussi comment se nomme ce qui n'est pas au Moteur. La règle est la même dans tout le site : la sorte, puis la section.

| Ce qu'on lit | Ce que c'est |
|---|---|
| `MQ_`, `MP_`, `MB_`, `PT_`, `CL_` | Les tables des cinq sections : quotidien, projets, budget, patrimoine, cycles |
| `FN_` | Les tables du financement qui ne sont pas des pièces du Moteur |
| `FB_`, `AA_MP_` | Les tables propres à des applications |
| `REG_`, `SY_` | Les réglages et le système, dont les six tables du programme |
| `PROC_<SEC>_…`, `FUNC_<SEC>_…` | Une procédure ou une fonction d'une section |
| `TRIG_PRE_`, `TRIG_AFT_`, `TRIG_UPD_` | Un déclencheur d'une section : avant, après, ou à la mise à jour. La règle est prête, aucun n'est installé aujourd'hui |

:::image
Sur une voiture, une référence gravée dit quel constructeur a fait la pièce, de quel type elle est et pour quel modèle. On peut trier un carton de pièces sans connaître la voiture. Les noms du Moteur jouent ce rôle.
:::

:::retenir
`M_` ou `m_` : c'est au Moteur. `M_EXT_` : c'est l'endroit où l'on se branche. Le reste appartient au site, et le Moteur ne le connaît pas.
:::

:::detail
**Les règles complètes :** `docs/socle/MOTEUR-M-EXT.md`, sections 1 à 3. **Le contrôle :** `scripts/controle-moteur.mjs`. **Les préfixes de section :** `shared/sections.json`.
:::

:::detail Clés Pivots `PF-*` (section)
`scripts/controle-moteur.mjs` (`PF-GOU-0006`) ; `shared/sections.json` (`PF-J1S-0803` · `PF-J2S-1022`) — Onglet(s) : `05_Gouvernance_CI_Liv`, `03d_J1_m_shell`, `04d_J2_m_shell`.
:::
