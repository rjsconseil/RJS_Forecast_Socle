---
titre: Grammaire, Séquences PG 17 (N3/N2 seul) et Pont SSOT "2IAM"
chapeau: Structure exacte des 94 identifiants N3/N2, séquenceur continu EP_FID_seq_n3/n2 sans trigramme, pont SSOT "2IAM"."2M_seq_mapping" (seqCode 1..94, Σ(seq) = 4 465), Anneau 1 pur, MAJ Code (FMI) et certification (VCI).
---
## Anatomie de la grammaire canonique (`v1.0.0`)

Tout identifiant 2IAM de la plateforme obéit à une structure compacte, sans séparateur parasite, intégralement décodable de manière déterministe en JavaScript (`shared/produit/2iam-codec.mjs`, `PF-J2S-0894`, et `2m_moteur/shared/2m_codec.mjs`) comme en SQL (`"FUNC_EP_FID_encoder_sequence"`, `PF-J2N-0097`) :

```text
<ESPACE:2><TRIGRAMME:3><SEQUENCE_CODEE:2+><END | AND<ATTRIBUT>>
```

| Position | Segment | Format | Règle normative | Exemples |
| :--- | :--- | :--- | :--- | :--- |
| Digits 1–2 | Espace de nommage | `N3` ou `N2` | Type d’objet — **seule clé de la séquence** | `N3`, `N2` |
| Digits 3–5 | Trigramme | `[A-Z]{3}` | 3 lettres majuscules identifiant le module | `FRG`, `FAP`, `FCH`, `FMI`, `VCI` |
| Digit 6+ | Séquence codée | `<val><L>` | Compteur continu par espace (`N3` ou `N2`), dernier chiffre `L` = longueur | `01`..`91`, `102`..`992`, `1003` |
| Fin Partie 1 | Marqueur | `END` / `AND` | `END` si fini ; `AND` si prolongé par `attribut` | `N2FID81END`, `N3FRG41AND...` |
| Partie 2 | Attribut du code | `[A-Z0-9_]+` | Obligatoire après `AND`, égal à `attribut` en code | `NAV_NOUVELLE_APP` |

### Séquenceur auto-délimitant (strictement par espace `N3` / `N2`, sans retour à 0)

Le compteur démarre à `0` **une seule fois par espace (`N3` et `N2`)** et ne repart **jamais à `0`** lorsqu’on change de trigramme (`PF-J2S-0894`, `PF-J2N-0097`). Ainsi, l’ajout de la 5ᵉ Ligne N2 Console CHUB (`FCH`) a directement poursuivi la séquence `N2` de `38` (`382`) à `41` (`412`) à la suite de `VCI` (`342..372`), permettant de retracer de tête la vie chronologique de chaque identifiant :

| Séquence brute | Nb chiffres (`L`) | Code encodé | Plage couverte | Exemple continu `N2` | Exemple `AND` |
| :--- | :--- | :--- | :--- | :--- | :--- |
| `0` à `9` | `1` | `01` à `91` | 10 premiers IDs de l’espace | `N2FAP01..71`, `N2FID81..91` | `N3FRG41ANDNAV_NOUVELLE_APP` |
| `10` à `99` | `2` | `102` à `992` | 90 IDs suivants | `N2VCI342..372`, `N2FCH382..412` | `N3FRG162ANDACT_CREER_APP` |
| `100` à `999` | `3` | `1003` à `9993` | 900 IDs suivants | `N2FAP1003END` | `N3FRG1003ANDACT_EXEMPLE` |
| `1000` à `9999` | `4` | `10004` à `99994` | 9 000 IDs suivants | `N2FAP10004END` | `N3FRG10004ANDACT_EXEMPLE` |

:::detail Clés Pivots `PF-*` (section)
`shared/produit/2iam-codec.mjs` (`PF-J2S-0894`) ; `FUNC_EP_FID_encoder_sequence` (`PF-J2N-0097`) — Onglet(s) : `04d_J2_m_shell`, `04c_J2_MW_N2_Exp_Forge`.
:::

## Attribut obligatoire dans le code (`END` vs `AND`) et Anneau 1 pur

- **Terminaison `END` (`13` IDs)** : l’identifiant désigne un objet autonome (un des 5 écrans Angular `N3FRG01END..N3FRG392END`, l’application serveur `N3FRG252END`, ou un module Back N2 comme `N2FID81END` / `N2FCH382END`). Aucun suffixe n’est autorisé après `END` (`PF-J2A-0001..PF-J2A-0907`).
- **Connecteur `AND` (`81` IDs)** : l’identifiant se poursuit immédiatement par la valeur exacte portée dans le code par un attribut nommé explicitement **`attribut`** :
  - **En Front Angular (Anneau 1 pur · `35` IDs Front)** : chaque bouton, lien, champ ou zone porte `attribut="NAV_NOUVELLE_APP"` couplé uniquement à la séquence courte **`rjs2iam="5"`** (et `[rjs2iamResult]`, `rjs2iamTarget`, `rjs2iamBackend` en `seqCode`, jamais d’ID long en dur dans le DOM · `PF-IF1-0001..PF-IF1-0051`, `PF-IFS-0001..PF-IFS-1410`) ;
  - **En Back-Office ESM (`59` IDs Back = `17` `N3` + `42` `N2`)** : chaque service ou route expose son descripteur `{ id2iam: 'N2FAP41ANDBACK_CREER_APP', attribut: 'BACK_CREER_APP' }` relié aux contrats CHUB (`PF-CHS-0001..PF-CHS-0070`).

:::detail Clés Pivots `PF-*` (section)
`PF-IF1-0001..PF-IF1-0051` (`01b_IFACE_Cadre1_MPV_2IAM`) ; `PF-IFS-0001..PF-IFS-1410` (`01c_IFACE_Socle_Front`) ; `PF-CHS-0001..PF-CHS-0070` (`02b_CHUB_Serveur_Auth`) — Onglet(s) : `01b_IFACE_Cadre1_MPV_2IAM`, `01c_IFACE_Socle_Front`, `02b_CHUB_Serveur_Auth`.
:::

## Pont vers le SSOT `"2IAM"."2M_seq_mapping"` et Lockfile (`Σ(seq) = 4 465`)

En `v2.0.0`, le registre de fabrication `"Operations"."EP_FID_ids"` se raccorde au **SSOT unique PostgreSQL 17 `"2IAM"`** (boîte noire `2m_moteur/ v2.0.0`, installée par `base-de-donnees/installation/moteur-2iam.mjs`, `PF-J2M-0001..PF-J2M-1999`) via le relais Anneau 3 `ops-2iam` (`api/src/modules/exploitation/ops-2iam/pont-moteur-2iam.mjs`, `PF-J2N-0110`) :

- **Table d’indirection non recyclable `"2IAM"."2M_seq_mapping"`** : attribue à chaque identifiant canonique un entier court immuable **`seqCode`** (`0` réservé à la **sentinelle `SENTINELLE_0`**, **`1..94`** actifs pour Forge Forecast V1, `prochain_seq = 95`). Une séquence retirée passe en statut `archive` (tombstone) et n’est jamais recyclée.
- **Intégrité arithmétique et lockfile Git** : la somme de contrôle exacte des 94 séquences actives vaut **`Σ(seq) = 94 × 95 / 2 = 4 465`**, scellée avec son empreinte SHA-256 dans **`api/data/2iam/2iam-mapping.lock.json`** (`schema: "2iam-mapping-lock-v1"`, `modeAttribut: "sequence"`).
- **Résolution `O(1)` sans SQL en exécution** : le piston **`"2IAM"."2M_EXT_6_projection_o1"`** projette le tableau compact `entries[0..94]` en RAM serveur (`< 0,001 ms`), permettant au Front Angular Anneau 1 pur (`PF-IF1-0001..PF-IF1-0051`) et aux agents IA de transcoder instantanément tout `seqCode ↔ id2iam`.

:::detail Clés Pivots `PF-*` (section)
`ops-2iam` (`PF-J2N-0110`) ; `"2IAM"."2M_seq_mapping"` & `2iam-mapping.lock.json` (`PF-J2M-0001..PF-J2M-1999`) ; `PF-IF1-0001..PF-IF1-0051` (`01b_IFACE_Cadre1_MPV_2IAM`) — Onglet(s) : `04c_J2_MW_N2_Exp_Forge`, `04e_J2_Moteur2_Prg_Ops`, `01b_IFACE_Cadre1_MPV_2IAM`.
:::

## Deux tables de séquences PostgreSQL 17 (`EP_FID_seq_n3` / `EP_FID_seq_n2`)

PostgreSQL 17 gère **exactement deux tables de séquences de fabrication** dans `"Operations"` (`base-de-donnees/installation/forge-moteur2.sql`, `PF-J2N-0095`), **sans aucune colonne `trigramme`** :

- **`"Operations"."EP_FID_seq_n3"`** (`PRIMARY KEY (user_id)`, `PF-J2N-0136`) : compteur unique et continu de tous les objets `N3` (**`52` IDs** : `0, 1, 2, ..., 51`, soit `01..512` pour `FRG`) ;
- **`"Operations"."EP_FID_seq_n2"`** (`PRIMARY KEY (user_id)`, `PF-J2N-0135`) : compteur unique et continu de tous les objets `N2` (**`42` IDs** : `0, 1, 2, ..., 41`, soit `01..412` sur `FAP`, `FID`, `FLG`, `FMI`, `GEN`, `IAM`, `INT`, `VCI`, `FCH`).

Deux triggers PostgreSQL 17 sur **`"Operations"."EP_FID_ids"`** garantissent l’atomicité :
1. **Post-INSERT `"TRIG_AFT_EP_FID_forger_id"`** (`PF-J2N-0137`) : sélectionne `EP_FID_seq_n3` ou `EP_FID_seq_n2` d’après `espaceNommage` seul, incrémente `last_seq` de `+1`, encode par **`"FUNC_EP_FID_encoder_sequence"`** (`PF-J2N-0097`) et forge l’ID définitif sur `"Operations"."EP_FID_ids"` ;
2. **Post-UPDATE `"TRIG_AFT_EP_FID_reinit_seq"`** (`PF-J2N-0138`) : piloté par la Ligne #4 (`dev-fab-maj-code-ids`, `PF-J2N-0034`) et la fonction `"FUNC_EP_FID_reinitialiser_sequences"`, remet à `0` les deux compteurs `EP_FID_seq_n3` / `EP_FID_seq_n2` et renumérote continûment `"Operations"."EP_FID_ids"` sans jamais supprimer de ligne (respect strict P4/append-only de `M_`). Les exécutions 2IAM sont tracées dans **`"Operations"."EP_IAM_action_logs"`**.

:::detail Clés Pivots `PF-*` (section)
`forge-moteur2.sql` (`PF-J2N-0095`) ; `EP_FID_seq_n2` (`PF-J2N-0135`) ; `EP_FID_seq_n3` (`PF-J2N-0136`) ; `TRIG_AFT_EP_FID_forger_id` (`PF-J2N-0137`) ; `FUNC_EP_FID_encoder_sequence` (`PF-J2N-0097`) ; `TRIG_AFT_EP_FID_reinit_seq` (`PF-J2N-0138`) ; `dev-fab-maj-code-ids` (`PF-J2N-0034`) — Onglet(s) : `04c_J2_MW_N2_Exp_Forge`.
:::

## Pipeline Base (`0`) → MAJ Code (`FMI`) → SSOT `"2IAM"` & JSON (`1`) → Audit (`VCI`)

{{figure: pipelineIdsBaseJson | Pipeline complet Base EP_FID_* (0) → MAJ Code (FMI) → Pool JSON (1) & SSOT "2IAM" (seqCode 1..94) → Audit VCI :: Séquences PG 17 par espace seul (EP_FID_seq_n3 et EP_FID_seq_n2), mise à jour atomique du code Anneau 1 pur, consolidation SSOT "2IAM"."2M_seq_mapping" (Σ(seq) = 4 465) et certification zéro orphelin.}}

| Étape | Module / Acteur | État `synchroniseJson` | Résultat garanti |
| :--- | :--- | :--- | :--- |
| 1. Insertion / Réinit Base | `dev-fab-2iam-ids` (`FID`, `PF-J2N-0023`) / `dev-fab-maj-code-ids` (`FMI`, `PF-J2N-0034`) | `false` (`0`) | IDs forgés dans `EP_FID_ids` par triggers PG 17 depuis `EP_FID_seq_n3` ou `EP_FID_seq_n2` (sans trigramme) |
| 2. MAJ du code source | `dev-fab-maj-code-ids` (`N2FMI212ANDBACK_APPLIQUER_MAJ_CODE_IDS`) | `0` | Réécrit atomiquement en une passe les fichiers sources d’après `EP_FID_ids` et le lockfile |
| 3. Pont `"2IAM"` & Pool JSON | `dev-fab-2iam-ids` (`N2FID102ANDBACK_SYNCHRO_IDS_JSON`) + `ops-2iam` (`PF-J2N-0110`) | `0` → `true` (`1`) | Alimente `"2IAM"."2M_seq_mapping"` (`1..94`, `Σ(seq) = 4 465`), scelle `2iam-mapping.lock.json` et génère `registre-global.ids-2iam.json`, `forge.ids-2iam.json`, `forge.manuel-2iam.json` |
| 4. Validation Cohérence | `dev-val-coherence-ids` (`N2VCI352ANDBACK_VERIFIER_COHERENCE_IDS`, `PF-J2N-0068`) | `true` (`1`) | Certifie 0 manquant Base→Code, 0 orphelin Code→Base, 0 doublon de séquence, `2M_EXT_6_audit_coherence = 0` |

:::detail Clés Pivots `PF-*` (section)
`dev-fab-2iam-ids` (`PF-J2N-0023`) ; `dev-fab-maj-code-ids` (`PF-J2N-0034`) ; `dev-val-coherence-ids` (`PF-J2N-0068`) ; `ops-2iam` (`PF-J2N-0110`) — Onglet(s) : `04c_J2_MW_N2_Exp_Forge`.
:::

## Gouvernance des modules N2 de Forge Forecast V1 (5 Lignes + 4 Transverses)

L’application N3 **`forge`** (`PF-J2A-0028`) orchestre **9 modules N2** répartis strictement en **5 Lignes de Service N2** (`1:1`) et **4 Transverses N2** (`PF-J2N-0001..PF-J2N-1006`) :

| Classification N2 | Définition normative | Politique | Modules Forge V1 (séquence `N2` continue `01..412`) |
| :--- | :--- | :--- | :--- |
| `ligne_service` (**5 Lignes**) | Module N2 métier en lien direct `1:1` avec une seule Ligne de Service de `forge` (`N3`) | Obligatoire (1 N2 unique par ligne) | `dev-fab-applications` (`FAP`, `PF-J2N-0002`), `dev-fab-chub` (`FCH`, Console CHUB), `dev-fab-2iam-ids` (`FID`, `PF-J2N-0023`), `dev-fab-lignes-n2` (`FLG`, `PF-J2N-0012`), `dev-fab-maj-code-ids` (`FMI`, `PF-J2N-0034`) |
| `transverse_commune` (**3 Transverses**) | Module N2 sans lien direct `N3`, partagé entre lignes de `forge` | **Privilégié** : réutilisable sans charger la plateforme | `dev-generateur` (`GEN`), `dev-introspection` (`INT`, `PF-J2N-0067`), `dev-val-coherence-ids` (`VCI`, `PF-J2N-0068`) |
| `transverse_plateforme` (**1 Transverse**) | Module N2 sans lien direct `N3`, mutualisé entre plusieurs `N3` | **Réservé** aux socles structurants/lourds | `ops-2iam` (`IAM`, `PF-J2N-0110` — propriétaire P4 de `EP_FID_ids` & `EP_IAM_action_logs` + pont Anneau 3 vers `"2IAM"`) |

:::detail Clés Pivots `PF-*` (section)
`forge` (`PF-J2A-0028`) ; `dev-fab-applications` (`PF-J2N-0002`) ; `dev-fab-2iam-ids` (`PF-J2N-0023`) ; `dev-fab-lignes-n2` (`PF-J2N-0012`) ; `dev-fab-maj-code-ids` (`PF-J2N-0034`) ; `dev-introspection` (`PF-J2N-0067`) ; `dev-val-coherence-ids` (`PF-J2N-0068`) ; `ops-2iam` (`PF-J2N-0110`) ; `dev-fab-chub` & `dev-generateur` (`PF-J2N-0001..PF-J2N-1006`) — Onglet(s) : `04b_J2_Apps_N3_Exp_Forge`, `04c_J2_MW_N2_Exp_Forge`.
:::
