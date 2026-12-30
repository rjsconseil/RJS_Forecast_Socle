---
titre: GIAM alimente les concepts technologiques nommés dans le code
courant: GIAM dans le code
chapeau: GIAM ne reste pas une méthode théorique à côté du dépôt : ses concepts entrent directement dans la documentation d’architecture, dans les noms des technologies et dans les objets du code.
image: des concepts méthodologiques qui se matérialisent directement en noms de briques vivantes
---
## De l’expérience de codage aux technologies nommées

En passant de la V2 à la V3, RJS Forecast franchit un seuil qualitatif : tous les mécanismes qui ont prouvé leur valeur sur le terrain cessent d’être des implémentations anonymes pour devenir des **technologies internes et transverses nommées**, encadrées par **GIAM Forecast** (`GIAM-FC-01`).

Concrètement, **GIAM** alimente le code à trois niveaux :

1. **Nommer les technologies transverses et internes de la plateforme** : chaque grand organe reçoit un nom technologique unique, identique dans les PDF d’architecture, dans les `.md`, dans le `.xlsx` et dans le code (`Moteur M_`, `Moteur F_` `:3440`, **`Moteur 2M_` (`2m_moteur/`, `2m_shell`, `:3430`)**, **`Pivot Moteur Autonome` (`rjs-moteur-autonome-v1`)**, `m_shell`, `f_shell`, `Goulet CHUB`, `Bi-CHUB`, `Cellules`, `Cadre 0 / Cadre 1 Poupées Russes`, `RJSF Texte Management`, `Bassin N2`, `Table Pivot`, `Forge Forecast`, `2IAM`).
2. **Alimenter la standardisation des objets (`RJSF-ST-01`)** : les strates et frontières définies par GIAM deviennent directement les **espaces de nommage d’objets** (moteurs vs enveloppe vs middlewares N2 ligne/transverse vs applications N3) puis les **préfixes de contexte en 1 ou 2 lettres** des variables structurantes.
3. **Faire entrer les invariants dans le code vivant** : chaque loi GIAM (`sens unique`, `écriture unique`, `vérité SQL`, `1 ligne de service = 1 N2`, `transverse unique *-sync par famille`) est portée à la fois par la structure des objets générés par Forge Forecast et par les garde-fous CI.

| Apport GIAM | Traduction dans la Documentation | Traduction directe dans le Code |
| :--- | :--- | :--- |
| **Strates & Frontières** | Planches `RJSF-DA-00`, `RJSF-DA-01`, `RJSF-DA-02` | Arborescence des 18 `.md`, espaces de nommage d’objets, portes `controle:moteur` / `controle:moteur2iam` / `controle:chub` |
| **Moules vivants & Réplication** | `GIAM-FC-01` (Face 2) & `RJSF-DEV-01` | Générateur par mots-clés de **Forge Forecast** (`dev-generateur`, `dev-fab-*`) |
| **Technologies nommées** | Dictionnaire technologique V3 (`RJSF-ST-01`) | Préfixes uniformes d’objets et contexte 1–2 lettres des variables structurantes (`cy_*`, `fn_*`, `ch_*`, `ia_*`) |

:::detail Clés Pivots `PF-*` (section)
`PF-J1S-0001..PF-J1S-0803` (`03d_J1_m_shell`) ; `PF-J2N-0001..PF-J2N-1006` (`04c_J2_MW_N2_Exp_Forge`) ; `PF-GOU-0001..PF-GOU-0343` (`05_Gouvernance_CI_Liv`).
:::
