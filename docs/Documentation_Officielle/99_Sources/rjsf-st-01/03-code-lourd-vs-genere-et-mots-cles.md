---
titre: Code lourd de la technologie vs code généré et génération par mots-clés
courant: Code lourd vs généré & Mots-clés
chapeau: Ne plus jamais inventer une structure de nommage à chaque nouveau module : une seule grammaire invariante, alimentée par les mots-clés déclarés dans Forge Forecast.
image: une presse mécanique qui produit des pièces uniformes à partir d’un simple jeu de mots-clés
---
## Distinguer le code lourd de la technologie du code généré réplicable

La norme opère une séparation franche entre deux natures de code qui n’ont ni le même cycle de vie ni la même vocation :

| Dimension | Code lourd de la technologie | Code généré / réplicable (Forge Forecast) |
| :--- | :--- | :--- |
| **Périmètre** | Moteur du site `M_`, Moteur de Financement `F_` (`f_shell`, `:3440`), **Moteur `2IAM` `2M_` (`2m_shell`, `:3430`)**, **Pivot Moteur Autonome (`rjs-moteur-autonome-v1`)**, `m_shell`, Goulet `CHUB`, socle `RJSF TM` | Applications N3, lignes de service N2, middlewares N2 transverses métier, écrans Cadre 1 MPV, contrats CHUB et tables associées |
| **Fréquence d’écriture** | Rare, ultra-contrôlée, protégée par scellement et bancs de preuve | Répliquée à la demande sur tous les outils d’exploitation et les applications DSI |
| **Origine du nommage** | Vocabulaire technologique fondateur issu de **GIAM** (`M_`, `F_`, `2M_`, `m_`, `f_`, `2m_`, `REG_`, `SY_`, `CHUB`) | **100 % déduit mécaniquement** par **Forge Forecast** à partir des mots-clés déclarés |
| **Évolution V2 → V3** | Harmonisation chirurgicale et récursive par paliers sûrs (`RJSF-ST-02`) | Généré nativement en standard dès le palier `2.2`, puis validé sur 100 % des outils (`2.3`–`2.6`) |

## Le principe génératif par mots-clés

Pour développer n’importe quel nouveau module ou brique de la plateforme, on ne redéfinit **jamais** la structure des objets ni celle des variables. La grammaire est **unique, invariante et répliquée objet par objet**.

Le concepteur (humain ou IA) fournit uniquement le **dictionnaire de mots-clés** de sa brique dans Forge Forecast :

1. **Espace & rôle** (`N3` application, `N2` ligne de service ou `N2` transverse) ;
2. **Trigramme canonique** (ex. `FCH`, `MNT`, `MCO`, `SUP`, `BDG`) ;
3. **Préfixe de contexte d’objet** (1 ou 2 lettres, ex. `ep_`, `fg_`, `cy_`) ;
4. **Mots-clés métier des entités et actions** (en français métier normé, ex. `instance`, `manifeste`, `simuler`, `valider`).

{{figure: generationMotsCles | Génération déductive par mots-clés dans Forge Forecast : la structure reste invariante et s’applique uniformément à chaque artefact produit. :: On ne choisit plus les noms à la main : on déclare les mots-clés et la Forge garantit la symétrie totale.}}

À partir de ces quatre entrées, Forge Forecast génère de manière déterministe :
- le nom du dossier et du module (`dev-fab-<motcle>`, `ops-<motcle>`) ;
- les tables, routines SQL et objets JS associés (`EP_<TRIG>_<motcle>`, `PROC_EP_<TRIG>_<action>`, `ep_<trig>_<objet>` en minuscules pour le code JS ; `2M_<TRIG>_*` pour les modules reposant sur le moteur `2IAM`) ;
- les demandes CHUB (`CHUB.<DOM>.<OBJET>.<ACTION>`) ;
- les services N2, stores Angular, sélecteurs et **variables structurantes préfixées** (`ep_<motcle>Courant`) ;
- les **IDs `2IAM`** et leurs **attributs** (`N3...END/AND`, `N2...END/AND`), immédiatement enregistrés dans la table de mapping `PF-* ↔ ID 2IAM` (`RJSF-ST-03`).

:::detail Clés Pivots `PF-*` (section)
`PF-J2A-0001..PF-J2A-0155` (`04b_J2_Apps_N3_Exp_Forge`) ; `PF-J2N-0001..PF-J2N-0150` (`04c_J2_MW_N2_Exp_Forge`).
:::
