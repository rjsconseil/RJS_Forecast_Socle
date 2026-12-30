---
titre: Contexte d’objet (1–2 lettres) et granularité saine des variables
courant: Contexte 1–2 lettres & Variables
chapeau: Une fois les objets standardisés, 1 ou 2 lettres suffisent en tête de toute variable structurante pour connaître immédiatement son contexte d’objet et sa position réelle dans le code.
image: une étiquette courte de 1 ou 2 lettres qui rattache instantanément chaque variable à son objet mère
---
## Niveau 2 : le marqueur de contexte d’objet en 1 ou 2 lettres

Dès que la standardisation des objets (Niveau 1) est figée, la règle de nommage des variables devient simple, compacte et réplicable partout : **chaque famille d’objet se voit attribuer un marqueur court de 1 ou 2 lettres** conservé en préfixe des variables structurantes qui y vivent ou qui en proviennent.

À la simple lecture d’une variable dans n’importe quel fichier, on sait immédiatement **dans quel contexte d’objet** elle se situe et **d’où provient la donnée qu’elle transporte** :

| Préfixe proposé (1–2 lettres) | Contexte d’objet représenté | Exemple concret de variable structurante | Portée de localisation |
| :--- | :--- | :--- | :--- |
| **`m_`** / **`mo_`** | Moteur du site `M_` / `m_shell` | `m_versionStockage`, `mo_etatCycle` | Noyau Moteur `M_` |
| **`f_`** / **`fn_`** | **Moteur de Financement (`F_`)** | `fn_echeancierActif`, `fn_capaciteReste` | Données issues de `F_` (moteur autonome `:3440`, Option 3A, détaché J2) |
| **`cy_`** | **Cycle, période & clôture** | `cy_periodeCourante`, `cy_borneDebut` | Notion transversale de Cycle |
| **`ch_`** | **Goulet & contrat CHUB** | `ch_demandeActive`, `ch_fluxStatut` | Frontière de communication CHUB |
| **`rg_`** | **Réglages (`REG_parameters`)** | `rg_interfaceActive`, `rg_seuilAlerte` | Paramétrage dynamique BDD |
| **`pg_`** / **`ep_`** | **Programme (`PRG_`) / Suite Exploitation (`EP_<TRIG>_*`)** | `pg_jalonCourant`, `ep_out_tool_states`, `ep_sup_alerts` | Jambe 2 · Suite d’exploitation |
| **`fg_`** | **Forge Forecast (`N3FRG` / `dev-fab-*`)** | `fg_planGeneration`, `fg_lignesN2` | Atelier de génération Forge |
| **`ia_`** | **Adressage & télémétrie `2IAM`** | `ia_idElement`, `ia_statutRetour` | Couche de pilotage IA `2IAM` |
| **`ui_`** | **État d’interface / Cadre MPV** | `ui_ongletActif`, `ui_tiroirOuvert` | Strate S6 Angular (front) |

:::attention Proposition soumise à arbitrage au palier `2.1`
Le tableau ci-dessus matérialise le **mécanisme** (1 ou 2 lettres héritées de l’objet). La liste définitive exacte des codes 1–2 lettres sera validée par Roosevelt lors de l’arbitrage du palier `2.1.2`, puis figée dans le dictionnaire de Forge Forecast et du garde-fou CI.
:::

## Niveau 3 : la granularité saine (trois catégories de variables)

Pour éviter de transformer le code en prose lourde et illisible, la norme distingue strictement **trois catégories de variables** :

1. **Les variables structurantes (espace de nommage complet obligatoire)**
   - Ce sont toutes les variables qui **portent une notion dépassant le simple objet ou traversant une frontière** : la notion de **cycle** (`cy_*`), tout ce qui provient du **Moteur de Financement** (`fn_*`), les données de **réglages** (`rg_*`), les **contrats CHUB** (`ch_*`), l’état pivot d’exploitation (`ep_*`) et les marqueurs **`2IAM`** (`ia_*`).
   - Leur nom porte obligatoirement le préfixe de contexte d’objet (1–2 lettres) + le mot-clé métier exact.

2. **Les constantes (MAJUSCULES + marqueur de hauteur d’action)**
   - Toutes les constantes s’écrivent en `UPPER_SNAKE_CASE`, précédées d’un **marqueur court indiquant la hauteur à laquelle la constante agit** :
     - **`G_`** (Global plateforme — ex. `G_SCHEMA_OPERATIONS`, `G_CHUB_VERSION`) ;
     - **`MOD_`** (Portée module N2/N3 — ex. `MOD_TRIGRAMME_FCH`, `MOD_LIMITE_LOT` ; le préfixe `M_` est strictement réservé au moteur du site et interdit hors moteur par `scripts/controle-moteur.mjs`) ;
     - **`L_`** (Portée locale fichier — ex. `L_DELAI_DEBOUNCE_MS`).
   - On distingue ainsi d’un seul coup d’œil une constante de portée globale d’une simple constante locale.

3. **Les variables locales purement mécaniques (hors enjeu de contexte)**
   - Les variables de boucles (`i`, `j`, `k`), compteurs élémentaires, index de parcours ou accumulateurs jetables sur quelques lignes sont **volontairement sorties de tout enjeu de contexte** et conservent les standards courts habituels (`i`, `el`, `idx`, `acc`).
   - Règle de bon sens : dès qu’une variable locale quitte une mécanique pure pour porter un concept métier ou sortir de la fonction, elle bascule immédiatement dans la catégorie 1 (structurante).

:::detail Clés Pivots `PF-*` (section)
`PF-J1S-0001..PF-J1S-0803` (`03d_J1_m_shell`) ; `PF-J2S-0001..PF-J2S-1087` (`04d_J2_m_shell`) ; `PF-J1N-0001..PF-J1N-0796` (`03c_J1_Socle_N0_N2`) ; `PF-IF1-0001..PF-IF1-0051` (`01b_IFACE_Cadre1_MPV_2IAM`).
:::
