---
titre: Hiérarchie Forecast et standardisation du nom des objets
courant: Sommet Forecast & Objets
chapeau: Avant de nommer les variables, il faut figer l’espace de nommage immédiatement inférieur au sommet Forecast : la standardisation complète du nom des objets de la plateforme.
image: un emboîtement clair du sommet Forecast vers les objets, puis vers les variables
---
## Niveau 0 : l’espace de nommage global « Forecast »

Tout au sommet de la hiérarchie réside l’espace de nommage global **`Forecast`** (`RJSF` en référence documentaire). Il englobe :

- la plateforme mère et ses deux jambes (**Plateforme Forecast** Jambe 1 et **Plateforme Forecast d’Exploitation** Jambe 2) ;
- les **technologies transverses et internes** dégagées de l’expérience de codage et nommées officiellement sous l’impulsion de GIAM (`RJSF-ST-03`) : Moteur du site `M_` (`m_shell`), Moteur de Financement `F_` (`f_shell`, `:3440`), **Moteur `2IAM` `2M_` (`2m_shell`, `:3430`)**, **Pivot Moteur Autonome (`rjs-moteur-autonome-v1`)**, Goulet `CHUB`, Poupées Russes (Cadre 0 / Cadre 1), `RJSF Texte Management`, `Forge Forecast`, `2IAM`.

{{figure: pyramideNommage | Pyramide complète de l’espace de nommage RJS Forecast : sommet Forecast, standardisation des objets, contexte 1–2 lettres et granularité saine des variables. :: Le niveau Objets est la charnière obligatoire : c’est lui qui engendre les 1 ou 2 lettres de contexte propagées aux variables.}}

## Niveau 1 : la standardisation du nom des objets (issus des 18 `.md`)

Immédiatement sous le niveau global `Forecast`, le **premier étage opérationnel** est la **standardisation du nom des objets**. Chaque boîte du schéma d’architecture (reflétée par un fichier `.md` et un onglet `.xlsx`) obéit à une famille de préfixes d’objets non ambiguë :

| Famille d’objets (boîte `.md`) | Convention canonique d’objet | Exemples vivants dans le code | Onglet `.xlsx` |
| :--- | :--- | :--- | :--- |
| **Moteur du site (SQL)** | `M_*`, `M_FUNC_*`, `M_PROC_*`, `M_TRIG_*`, `M_VIEW_*` | `M_tables`, `M_PROC_executer_lot` | `03e_J1_Moteur1_public` / `04e_J2_Moteur2_Prg_Ops` |
| **Moteur du site (JS / `m_shell`)** | `m_*` (préfixe noyau JS) | `m_sgbd.mjs`, `m_rechargerDepuis` | `03d_J1_m_shell` / `04d_J2_m_shell` |
| **Programme & Système socle** | `REG_*` (réglages), `SY_*` (système) | `REG_parameters`, `SY_creation_requests` | `03e_J1_Moteur1_public` / `04e_J2_Moteur2_Prg_Ops` |
| **Moteur de Financement** | `F_*`, `F_FUNC_*`, `F_PROC_*` (autonome hors-jambe `:3440`, Option 3A, détaché J2) | Schéma `"Financement"` (`31` tables, `0` dép. externe, `f_shell`) | Moteur autonome `:3440` |
| **Moteur `2IAM` & Modules (SQL)** | `2M_*` (moteur) · `2M_<TRIG>_*` (modules sur `2M_`) · `2M_VIEW_*`, `2M_FUNC_*`, `2M_TRIG_*` | **`"2IAM"."2M_mapping_pivots"`**, **`"2IAM"."2M_elements_detail"`** | Schéma `"2IAM"` (`:3430`, `0` table `2M_*` dans `"Operations"`) |
| **Goulet CHUB** | `CHUB.<DOMAINE>.<OBJET>.<ACTION>` | **`CHUB.DEV.CHUB.PARAMETRES.LIRE`** | `02c_CHUB_Catalogue_Client` |
| **Programme (SQL · hors `EP_`)** | `PRG_*`, `FUNC_PRG_*`, `PROC_PRG_*` | `PRG_programs`, `PRG_deliverables` | `04e_J2_Moteur2_Prg_Ops` |
| **Suite Outils d’Exploitation (SQL & JS)** | SQL : **`EP_<TRIG>_*`**, `EP_res_<TRIG>_*`, `FUNC_EP_<TRIG>_*`, `PROC_EP_<TRIG>_*` · JS : **`ep_<trig>_*`** (collections, kinds, services) & `ep<Trig>*` (lectures) | `EP_EXP_instances` / `ep_exp_instances`, `EP_SUP_alerts` / `ep_sup_alerts`, `EP_OUT_tool_states` | `04e_J2_Moteur2_Prg_Ops` / `04b_J2_Apps_N3_Exp_Forge` |
| **Modules N2 (Lignes vs Transverses)** | Marqueur distinct Ligne de service vs Transverse | `dev-fab-*` (lignes) vs `dev-*` / `ops-*` (à harmoniser) | `04c_J2_MW_N2_Exp_Forge` |
| **Adressage fin `2IAM`** | `<N2\|N3><TRIG><SEQ><LEN><END\|AND><ATTR>` | `N3FRG392END`, `N2FCH412AND...` | `04b_J2_Apps_N3_Exp_Forge` / `04c_J2_MW_N2_Exp_Forge` |
| **Interface Angular** | `PascalCase` + suffixe rôle (`Page`, `Store`, `Acces`, `Component`, `Directive`) | `ForgeChubPage`, `ChubClient` | `01a_IFACE_Cadre0`..`01c_IFACE_Socle_Front` |

:::retenir
**Principe de verrouillage** : on valide d’abord la table complète des **noms d’objets** via la revue des 18 `.md` et du `.xlsx`. C’est cette table d’objets qui devient le dictionnaire maître dont hérite tout le niveau inférieur.
:::

:::detail Clés Pivots `PF-*` (section)
`PF-J1M-0001..PF-J1M-1625` (`03e_J1_Moteur1_public`) ; `PF-J2M-0001..PF-J2M-1977` (`04e_J2_Moteur2_Prg_Ops`) ; `PF-CHC-0001..PF-CHC-0099` (`02c_CHUB_Catalogue_Client`) ; `PF-J2N-0001..PF-J2N-1006` (`04c_J2_MW_N2_Exp_Forge`).
:::
