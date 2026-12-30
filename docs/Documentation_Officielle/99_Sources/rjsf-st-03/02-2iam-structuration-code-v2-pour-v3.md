---
titre: 2IAM structure et prépare le code dès la V2 en prévision de son exécution V3
courant: Pré-structuration 2IAM (V2→V3)
chapeau: C’est dès la V2 que 2IAM transforme la structure du code en Anneau 1 pur (attributs et séquences courtes) sur le SSOT unique "2IAM" (2m_moteur/ v2.0.0) afin de généraliser le pilotage IA en V3.
image: des prises normalisées déjà câblées dans le mur en V2 et reliées au tableau central "2IAM" v2.0.0
---
## Étymologie de `2IAM` et règle du préfixe Moteur `2M_` / `2M_<TRIG>_*`

**`2IAM`** signifie **Interface IA Machine** : le sigle repose sur un jeu de mots volontaire qui **fusionne les deux `I`** d’*Interface* et d’*IA* en **`2I`**, tout en **conservant le mot `IA` visible au centre de `2IAM`**.

Par continuité directe, le préfixe top-level **`2M_`** du **Moteur autonome `2IAM`** (`2m_moteur/ v2.0.0`, installé dans le schéma dédié PostgreSQL 17 **`"2IAM"`** par `base-de-donnees/installation/moteur-2iam.mjs`, avec **0 doublon** dans `"Operations"`) conserve les deux caractères extérieurs qui **englobent le terme `IA`** (`2`…`M`), tout en respectant la **règle universelle des préfixes top-level en 2 caractères** des moteurs de Forecast (`M_`, `F_`, `EP_`, `2M_`) :

- **`2M_*`** désigne exclusivement le **noyau du Moteur `2IAM`** dans le schéma **`"2IAM"`** (`31` tables = `19` Partie I `2M1–2M5` + `12` Partie II `2M6–2M10`, dont `2M_projets_hotes`, `2M_seq_mapping`, `2M_types_elements`, `2M_contrats_proprietes`, `2M_pivots_registre`, `2M_elements_detail`, `2M_mapping_pivots`, les `8` prises `2M_EXT_0_*`, les `10` pistons `2M_EXT_{1..6}_*`, `2M_VIEW_integrite`, `2M_FUNC_*`, `2M_TRIG_*`, `2M_IDX_*`) ;
- **`2M_<TRIGRAMME>_*`** désigne **tout module ou extension étages `7..9`** qui repose directement sur la boîte noire `2m_moteur/` via sa coquille publique unique `2m_moteur/2m_shell/2m_shell.mjs`.

## Un second système de nommage encore plus fin

Si la standardisation `Forecast → Objets → Variables (1–2 lettres)` (`RJSF-ST-01`) et les **Clés Pivots `PF-*`** structurent la plateforme à l’échelle des **fichiers, objets et variables**, la technologie **`2IAM`** vient poser **un second système de nommage encore plus précis**, capable de descendre jusqu’au plus petit élément actionnable dans le code et l’interface :

- un bouton de navigation, un lien, un onglet ou un champ de formulaire dans une vue Angular ;
- l’élément back-office exact (ligne de service N2, demande CHUB, action SQL) déclenché par cette interaction ;
- le statut de sortie remonté du back-office vers le front-office, **taggué avec la séquence exacte de l’élément d’interface qui l’a provoqué**.

## Modifier volontairement le code dès la V2 (Anneau 1 pur & SSOT `"2IAM"`)

L’une des décisions structurantes de la stratégie V2 → V3 est **d’accepter dès la V2 que `2IAM` modifie la structure du code** — en adoptant d’emblée le découpage en anneaux étanches — afin que l’ensemble du code et des interfaces soit nativement pilotable sans réécriture :

1. **Anneau 1 pur dans le DOM Angular** : chaque élément interactif porte `attribut="..."` couplé à sa séquence courte non recyclable **`rjs2iam="<seqCode>"`** (et `[rjs2iamStatusFor]`), sans jamais figer d’ID complet verbeux dans les templates HTML. Le transcodage `seqCode ↔ id2iam` est assuré en `< 0,001 ms` en RAM depuis **`"2IAM"."2M_seq_mapping"`**, qui porte déjà **`209` séquences actives sur `2` projets hôtes** (`forecast-forge` : `94` IDs `Σ = 4 465`, `2iam-mapping.lock.json` + **`forecast-bpm` : `115` IDs `Σ = 6 670`**, `2iam-mapping-bpm.lock.json`, `23` écrans, `124` sections 3D), servies hors-jambe par le **Pivot Autonome `:3430`**.
2. **Séquences continues de fabrication & SSOT unique `"2IAM"`** : côté fabrication (`"Operations"`), les tables `EP_FID_seq_n3` / `EP_FID_seq_n2` garantissent la continuité par espace (`N3` `01..512` · `N2` `01..412`) ; côté protocole, la boîte noire **`2m_moteur/ v2.0.0`** dans le schéma **`"2IAM"`** centralise le graphe 360°, la couverture ISO `IHM ≡ 2IAM` et la projection `O(1)` (`2M_EXT_6_projection_o1`).
3. **Pré-câblage automatique par Forge Forecast & retrait Bassine/Modes** : toute structure d’outil générée par la Forge aux paliers `2.3` à `2.6` embarque dès sa naissance ses attributs Anneau 1 vérifiés par `dev-val-coherence-ids` (`VCI`) et `2M_EXT_6_audit_coherence`. La **Bassine** et le **Catalogue de Modes stocké** sont **définitivement retirés hors protocole** (`0` table `2M_BAS_*` / `2M_MOD_*`), remplacés par l’auto-instruction 3D et l’exécution directe ISO.

:::retenir
**En V2, on câble les prises Anneau 1 dans 100 % des structures générées par la Forge et on adosse Forge au SSOT `"2IAM"` `v2.0.0` ; en V3, on généralise le pilotage IA à l’ensemble des outils portés à pleine maturité.**
:::

:::detail Clés Pivots `PF-*` (section)
`PF-IF1-0001..PF-IF1-0051` (`01b_IFACE_Cadre1_MPV_2IAM`) ; `PF-J2A-0001..PF-J2A-0155` (`04b_J2_Apps_N3_Exp_Forge`) ; `PF-J2N-0001..PF-J2N-0150` (`04c_J2_MW_N2_Exp_Forge`) ; `PF-J2M-0001..PF-J2M-1999` (`04e_J2_Moteur2_Prg_Ops`).
:::
