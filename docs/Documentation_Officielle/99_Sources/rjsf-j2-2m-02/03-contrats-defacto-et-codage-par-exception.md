---
titre: Les 19 types canoniques, les 28 contrats actifs et le Codage par Exception
courant: 19 Types, 28 Contrats & Exceptions
chapeau: La Table 2 ("2M_elements_detail") formalise les propriétés intrinsèques de 19 types canoniques neutres (bijection 19 ↔ 19 avec Forecast), gouvernés par 19 contrats GLOBAL v0.1, 9 contrats spécialisés Forecast v1.0 et le trigger natif de Codage par Exception.
image: un moule standard produisant des pièces identiques avec une trappe scellée pour les exceptions motivées
---
## Propriétés intrinsèques ≠ Configuration : la clé de la standardisation

C’est un invariant fondateur du modèle `2M_*` : la Table 2 (`"2IAM"."2M_elements_detail"`) ne stocke **jamais** de configuration volatile d’environnement ou d’utilisateur. Elle fige le **type structurant (`type_element`)**, l’**emplacement architectural (`localisation_archi`)**, l’**attribut attaché dans le code (`attribut_attache`)** et les **propriétés intrinsèques** qui définissent légalement ce qu’est cet élément à cet endroit précis de la plateforme.

## Référentiel des `19` types canoniques neutres (`"2IAM"."2M_types_elements"`)

Pour garantir l’agnosticisme total de `2m_moteur/`, `2m_mapping.sql` amorce de façon idempotente **`19` types canoniques neutres** répartis dans **`9` familles fermées** (`ui`, `navigation`, `module`, `service`, `passerelle`, `stockage`, `calcul`, `variable`, `autre`) — incluant désormais les types structurants **`liste_selection`**, **`case_a_cocher`**, **`table_stockage`** et **`routine_calcul`** :

| Famille (`2M_types_elements`) | Types canoniques neutres (`19`) | Espaces | Attribut code | Incidence back défaut |
| :--- | :--- | :---: | :---: | :---: |
| **`ui`** *(9)* | `ecran`, `bouton_action_back`, `formulaire`, `champ_saisie`, **`liste_selection`**, **`case_a_cocher`**, `zone_affichage`, `table_grille`, `statut_retour` | `N3` | Oui | `true` sur `bouton_action_back`, `formulaire` |
| **`navigation`** *(3)* | `bouton_navigation`, `lien_navigation`, `onglet` | `N3` | Oui | `false` (Classe A pure) |
| **`module`** *(1)* | **`module_applicatif`** | `N3` | Oui | `false` |
| **`service`** *(2)* | **`service_metier`**, **`service_transverse`** | `N2` | Oui | `true` |
| **`passerelle`** *(1)* | **`entree_passerelle`** | `N2` | Oui | `true` |
| **`stockage`** *(1)* | **`table_stockage`** | `N2` | Non | `true` |
| **`calcul`** *(1)* | **`routine_calcul`** | `N2` | Non | `true` |
| **`variable`** *(1)* | `variable_structurante` | `N3`, `N2` | Non | `false` |

### Bijection exacte `19 ↔ 19` entre vocabulaire Forecast et types neutres `2M_`

Dans le relais mince `api/src/modules/exploitation/ops-2iam/pont-moteur-2iam.mjs`, les constantes figées **`TYPE_FORECAST_VERS_2M`** et **`TYPE_2M_VERS_FORECAST`** établissent une **bijection sans perte `19 ↔ 19`** isolant le lexique Forecast de la boîte noire `2m_moteur/` :

| Type métier Forecast (`TYPE_FORECAST_VERS_2M`) | Type neutre `"2IAM"."2M_types_elements"` (`TYPE_2M_VERS_FORECAST`) | Correspondance |
| :--- | :--- | :--- |
| `module_n3` | **`module_applicatif`** | Traduction neutre N3 |
| `ligne_service_n2` | **`service_metier`** | Traduction neutre ligne N2 |
| `transverse_n2` | **`service_transverse`** | Traduction neutre transverse N2 |
| `demande_chub` | **`entree_passerelle`** | Traduction neutre passerelle `CHUB` |
| `table_sql` | **`table_stockage`** | Traduction neutre persistance |
| `routine_sql` | **`routine_calcul`** | Traduction neutre vue/fonction/trigger |
| *(13 autres types UI, navigation & variable)* | *(identiques à l’octet près)* | Identité directe (`ecran`…`variable_structurante`) |

## Architecture de contrats à deux étages : `28` contrats actifs en live (`19 + 9`)

Chaque ligne de `"2IAM"."2M_contrats_proprietes"` associe à un couple `(type_element, localisation_archi)` : (1) un socle **`proprietes_defacto`** hérité automatiquement, (2) la liste **`cles_obligatoires`** requise pour la conformité, et (3) la liste blanche **`cles_surchargeables`** autorisée en Codage par Exception.

### Étage 1 — Les `19` contrats neutres de base `'GLOBAL' v0.1` (amorcés par `2m_moteur/`)

`2m_mapping.sql` amorce automatiquement **`19` contrats universels `CTR_2M_<type>_GLOBAL_v0`** (`localisation_archi = 'GLOBAL'`, `version_contrat = '0.1'`, `cles_obligatoires = []`). Ils garantissent qu’aucun projet hôte neuf (Forecast ou projet tiers) ne démarre sans standard de base : chacun fixe `norme_protocole: "2IAM"` ainsi que les propriétés intrinsèques universelles du type (ex. `lisible_si_inactif: true` sur `case_a_cocher`, `lien_direct_interdit: true` sur `service_transverse`, `contrat_strict: true` sur `entree_passerelle`, `persistante: true` sur `table_stockage`, `deterministe: true` sur `routine_calcul`).

### Étage 2 — Les `9` contrats spécialisés Forecast `v1.0` (`CONTRATS_FORECAST_2M`)

Lors de l’initialisation Forecast (`installerContratsForecastDans2iam` dans `pont-moteur-2iam.mjs`), **`9` contrats spécialisés `v1.0`** sont posés dans `"2IAM"."2M_contrats_proprietes"`, portant le total live à **`28` contrats actifs**. Par règle de résolution (`localisation_archi exacte > 'GLOBAL'`, puis `version_contrat DESC`), tout contrat spécialisé prime automatiquement sur son socle `'GLOBAL' v0.1` :

| Contrat spécialisé Forecast (`v1.0`) | Type neutre & Localisation | Propriétés *de facto* clés | Clés obligatoires & surchargeables |
| :--- | :--- | :--- | :--- |
| **`CTR_FC_ecran_CADRE1_v1`** | `ecran` · `N3/front/cadre1_mpv` | `cadre_ui: cadre1_mpv`, `incidence_back: false`, `expose_etat_2iam: true` | Oblig. : `route_ecran`, `cadre_ui` · Surch. : `acces_lecture_ia`, `cadre_ui` |
| **`CTR_FC_bouton_nav_CADRE1_v1`** | `bouton_navigation` · `N3/front/cadre1_mpv` | `incidence_back: false`, `renvoie_page_arrivee: true` | Oblig. : `id_page_arrivee`, `incidence_back` · Surch. : `confirmation_requise`, `autorise_ia_lecture` |
| **`CTR_FC_bouton_action_METIER_v1`** | `bouton_action_back` · `N3/front/ecran_metier` | `incidence_back: true`, `journalise_2iam: true`, `idempotence_requise: true` | Oblig. : `demande_chub`, `incidence_back` · Surch. : `confirmation_requise`, `idempotence_requise` |
| **`CTR_FC_liste_sel_METIER_v1`** | `liste_selection` · `N3/front/ecran_metier` | `incidence_back: false`, `selection_multiple: false`, `lecture_seule: false` | Oblig. : `nom_champ` · Surch. : `selection_multiple`, `obligatoire`, `lecture_seule` |
| **`CTR_FC_case_cocher_METIER_v1`** | `case_a_cocher` · `N3/front/ecran_metier` | `incidence_back: false`, `lisible_si_inactif: true`, `lecture_seule: false` | Oblig. : `nom_champ`, `lisible_si_inactif` · Surch. : `lecture_seule` |
| **`CTR_FC_zone_aff_CADRE1_v1`** | `zone_affichage` · `N3/front/cadre1_mpv` | `incidence_back: false`, `lecture_seule: true`, `autorise_ia_lecture: true` | Oblig. : `lecture_seule` · Surch. : `autorise_ia_lecture` |
| **`CTR_FC_service_metier_N2_v1`** | `service_metier` · `N2/back/ligne_service` | `regle_unicite_ligne: true`, `exposition_chub: mw-n2`, `exige_utilisateur: true` | Oblig. : `regle_unicite_ligne` · Surch. : `exige_utilisateur` |
| **`CTR_FC_service_trans_N2_v1`** | `service_transverse` · `N2/back/transverse` | **`lien_direct_n3_interdit: true`**, `cout_ressource: standard` | Oblig. : `lien_direct_n3_interdit` · Surch. : `cout_ressource` |
| **`CTR_FC_entree_chub_N2_v1`** | `entree_passerelle` · `N2/chub/catalogue` | `exposition: mw-n2`, `exige_utilisateur: true` | Oblig. : `exposition` · Surch. : `exige_utilisateur`, `idempotence`, `revision`, `exposition` |

## Mécanique exacte du Codage par Exception (`2M_TRIG_BEF_valider_detail`)

Le Codage par Exception transforme la discipline architecturale en **règle exécutable par PostgreSQL 17** (`2m_mapping_fonctions.sql`), traduite en codes d’erreur déterministes par `2m_mapping.mjs` :

1. **Contrôle lexical & d’espace avant écriture** : valide `id_2iam` via `"2M_FUNC_valider_id_2iam"` (`2M_ID_INVALIDE`), vérifie l’accord exact avec le suffixe `AND` (`2M_ATTRIBUT_INCOHERENT`) et impose que `espace_2iam` figure dans `espaces_autorises` du type (`2M_ESPACE_INTERDIT`).
2. **Application automatique du standard de facto** : résout automatiquement le meilleur contrat actif pour `(type_element, localisation_archi)` (ou `'GLOBAL'`). Le piston étage 1 **`"2M_EXT_1_contrats_resolus"`** fusionne ensuite de façon déterministe :
   `proprietes_effectives = proprietes_defacto || proprietes_element || exceptions_acceptees`
3. **Interdiction de la dérive silencieuse (`2M_DERIVE`)** : écrire dans `proprietes_element` une clé déjà définie dans `proprietes_defacto` avec une valeur différente déclenche immédiatement une exception SQL (`422 FORBIDDEN_BY_RULE`).
4. **Surcharge explicite sur liste blanche uniquement** : une dérogation n’est admise que dans `exceptions_acceptees`, avec un `motif_exceptions` d’au moins **8 caractères** (`2M_EXCEPTION_SANS_MOTIF`), et **strictement** sur une clé figurant dans `cles_surchargeables` (`2M_EXCEPTION_INTERDITE`). Une propriété fondamentale telle que `lien_direct_n3_interdit` (absente de `cles_surchargeables`) est **absolument indérogeable**.
5. **Visibilité instantanée des exceptions** : l’index partiel `"2M_IDX_elements_exceptions"` isole en une passe les rares exceptions motivées sur toute la plateforme.
