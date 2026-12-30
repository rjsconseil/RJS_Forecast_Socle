---
titre: Les 6 N2 transverses, le protocole 3 temps et le contrôle Living Mirror
chapeau: Le socle d’usine qui garantit réversibilité, zéro régression sur la Jambe 1 et zéro contrefaçon latérale.
---
## Middlewares N2 Transverses du Bassin : `4` livrés V1 & cible V2/V3

Aucune ligne de fabrication N2 ne réinvente la lecture de fichiers, le rendu de code, la validation d’identifiants ou le protocole IA. L’état exact du code (`api/src/modules/exploitation/index.mjs`) distingue les **4 transverses livrés en V1** des **3 transverses de la feuille de route cible V2/V3** :

| # | Module N2 transverse | État | Tables PG 17 (`"Operations"` / `"2IAM"`) | Responsabilité exacte dans le bassin |
| --- | --- | :--- | :--- | --- |
| **T1** | **`dev-introspection`** | **Livré V1** | *(lecture live + cache RAM)* | Scanne en temps réel modules, préfixes réservés, `M_tables`, `CHUB_CATALOGUE`, `REG_parameters`, `M_app_module_params`, `plateforme-topologie.json` et textes `RJSF TM`. |
| **T2** | **`dev-generateur`** | **Livré V1** | *(écriture atomique disque)* | Moteur déterministe templates/diff avant écriture, écriture atomique, **verrou strict `PREFIXES_INTERDITS_GEL_JAMBE1` (`1 381` fichiers Jambe 1 scellés)**. |
| **T3** | **`dev-val-coherence-ids`** | **Livré V1** | `"Operations"."EP_FID_ids"` (`94`), `EP_FID_seq_n3`/`n2` | Contrôle de cohérence Base ↔ Code ↔ Pool JSON (`0` orphelin `2IAM`, continuité des séquences `FORGE_SEQ` et verrou `2iam-mapping.lock.json`). |
| **T4** | **`ops-2iam`** | **Livré V1** | `"Operations"."EP_IAM_action_logs"` + pont `:3430` → **`"2IAM"."2M_*"`** (`31` tables) | Expose `13` demandes `CHUB.2IAM.*` (dont `8` routées vers le **Pivot Autonome `2IAM` v2.0.0 `:3430`** via `api/src/modules/exploitation/ops-2iam/pont-moteur-2iam.mjs`), cache RAM `< 1 ms`, journal `EP_IAM_action_logs` (`FUNC_EP_IAM_logs_par_action`). *(Protocole Pur v2.0 : retrait définitif de la Bassine et de `2M_modes_stockes`.)* |
| **T5** | **`dev-modele`** | *Cible V2/V3* | *(non créé — cible `EP_DEV_blueprints`)* | Stockage déclaratif et versionné des *Blueprints* de reconstruction complète de A à Z. |
| **T6** | **`dev-certification`** | *Cible V2/V3* | *(non créé — cible `EP_DEV_certificats`)* | Exécution orchestrée en liste blanche des portes CI (`api:check`, `controle:moteur`, `controle:moteur2iam`, `topologie:verifier`, `controle:gel-jambe1`, `contrat`). |
| **T7** | **`dev-sync`** | *Cible V2/V3* | *(écriture **`EP_OUT_tool_states`**)* | Applique la règle `DE-03` : unique point de remontée vers `RJSF-J2-EP-00` (`OUT-PRG-01`), publiant l’avancement des briques et ouvrant un ticket sur échec de certification. |

:::detail Clés Pivots `PF-*` (section)
`dev-introspection` (`PF-J2N-0067`) ; `M_tables` (`PF-J2M-0666`) ; `CHUB_CATALOGUE` (`PF-CHC-0001`) ; `REG_parameters` (`PF-J2M-0670`) ; `M_app_module_params` (`PF-J2M-0633`) ; `EP_OUT_tool_states` (`PF-J2M-0713`) ; `ops-2iam` (`PF-J2N-0110`) — Onglet(s) : `04c_J2_MW_N2_Exp_Forge`, `04e_J2_Moteur2_Prg_Ops`, `02c_CHUB_Catalogue_Client`.
:::

## Protocole obligatoire d’exécution en 3 temps (Sécurité & Réversibilité)

Toute action d’écriture demandée à une ligne de fabrication N2 (par un humain ou par une IA via `2IAM Forecast`) obéit impérativement au cycle en **trois temps non contournables** :

1. **Temps 1 — Plan & Simulation (`Dry-Run` sans écriture)** : la Fabrique interroge `dev-introspection` et `dev-generateur` pour produire la liste exacte des fichiers/objets SQL impactés, détecter toute collision (préfixe, table, demande CHUB, port, fichier gelé Jambe 1) et exécuter le **Contrôle Living Mirror (`GIAM V6 · D.5`)**.
2. **Temps 2 — Génération atomique & Traçabilité `EP_IAM_action_logs`** : après validation (humaine ou latitude `2IAM` explicite), `dev-generateur` applique les écritures de façon atomique, `ops-2iam` trace l’exécution dans `EP_IAM_action_logs` (et, en cible V2/V3, `dev-modele` versionne le Blueprint).
3. **Temps 3 — Vérification CI & Remontée Pivot** : `dev-val-coherence-ids` et les portes CI valident le périmètre (puis `dev-certification` / `dev-sync` en cible V2/V3 tracent tout écart dans `EP_OUT_tool_states` / `RJSF-J2-EP-00`).

:::detail Clés Pivots `PF-*` (section)
`dev-introspection` (`PF-J2N-0067`) — Onglet(s) : `04c_J2_MW_N2_Exp_Forge`.
:::

## Contrôle *Living Mirror* (`GIAM V6 · D.5`) anti-contrefaçon

Pour empêcher `Forge Forecast` de devenir un générateur de copier-coller (*counterfeits* qui divergent silencieusement), chaque Blueprint distingue explicitement :
- **`heriteDuMoule`** : les références vivantes vers le socle (`m_chub_bus`, `suite-cadre`, `ops-*`, `socle-n2.mjs`) qui évolueront automatiquement avec le moule ;
- **`specialisations`** : les seuls axes propres au module créé (tables métier, règles SQL, écrans spécifiques) ;
- **Rejet automatique** de toute tentative de duplication latérale d’un code socle ou d’un module scellé.

:::detail Clés Pivots `PF-*` (section)
`socle-n2.mjs` (`PF-J2S-0970`) — Onglet(s) : `04d_J2_m_shell`.
:::
