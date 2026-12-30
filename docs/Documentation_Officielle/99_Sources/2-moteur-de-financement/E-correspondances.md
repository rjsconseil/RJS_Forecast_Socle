---
titre: Les pièces et leur origine
chapeau: En face de chaque pièce importante du Moteur de Financement, celle du Moteur du site dont elle est issue. Une pièce sans origine est née avec ce moteur, ou vient de l'ancien module Financement.
---
Cette table ne reprend que les pièces dont l'origine éclaire la lecture. Le classeur RJSF-RP-02 donnera l'origine de toutes les pièces, une par ligne.

## Se connaître, se régler, calculer

| Pièce du Moteur de Financement | Issue de | Ce qui a changé |
|---|---|---|
| `F_objects` | `M_objets_sql` | Sert aussi à retirer proprement ce qui a été posé |
| `F_VIEW_integrity` | `M_VIEW_garanties` | Compare la base au registre, pièce par pièce |
| `F_states` | `M_etats` | Les codes d'un hôte peuvent remplacer ceux du moteur |
| `F_transitions` | `M_transitions` | Vérifiées avant l'installation : aucune impasse |
| `F_settings` | `M_reglages` | Sept réglages, déclarés dans les fiches |
| `F_setting_values` | `REG_parameters` | Une seule table pour un profil et pour tous |
| `F_setting_history` | `REG_settings_journal` | Note les réglages, pas les formules |
| `F_formulas` | `M_formules` | Chaque formule porte un exemple |
| `F_formula_values` | `REG_parameters` | Séparée des réglages |
| `F_FUNC_formula_sql` | `M_FUNC_formule_sql` | Même langage de formule |
| `F_treatments` | `M_traitements` | Aucun |
| `F_procedures` | `M_procedures` | Réunit la procédure et son nom de lecture |
| `F_PROC_declare_treatment` | `M_PROC_declarer_traitement` | Même recette |
| `F_PROC_declare_reading` | `M_PROC_declarer_procedure` | Le résultat est rangé dans `F_res_…` |
| `F_PROC_compile_treatments` | `M_PROC_compiler_calculs` | Aucun |

## Garder et protéger

| Pièce du Moteur de Financement | Issue de | Ce qui a changé |
|---|---|---|
| `F_versions` | `M_versions` | Un compteur par profil et par table lue |
| `F_fingerprints` | `M_empreintes` | Aucun |
| `F_PROC_open_batch` | `M_PROC_ouvrir_lots` | Cinq lectures en deux allers-retours, pour un profil ou pour ce qu'il partage |
| `F_PROC_watch_tables` | `M_PROC_attacher_triggers_versions` | Peut poser ses compteurs sur les tables d'un hôte |
| `F_PROC_forget_results` | `M_PROC_invalider_cache` | Aucun |
| `F_receipts` | `SY_creation_requests` | Effacés au bout de trente jours |
| `F_journal` | `M_journal` | Une ligne par commande |
| `F_EXT_L_mutate` | `M_EXT_L_muter` | Même ordre, avec un hôte au choix |
| `F_EXT_C_schema` | `M_EXT_C_schema` | Sert à ajouter des champs aux objets du moteur |

## Compter le temps et l'argent

| Pièce du Moteur de Financement | Issue de | Ce qui a changé |
|---|---|---|
| `F_FUNC_occurrences` | `M_FUNC_occurrences` | Aucun : le 31 se replie, puis revient |
| `F_FUNC_months_between` | `M_FUNC_mois_ecoules` | Aucun |
| `F_EXT_0_movements` | `M_EXT_0_mouvements` | Distingue dépenser et alimenter |
| `F_EXT_0_series` | `M_EXT_0_series` | Aucun |
| `F_EXT_0_links` | `M_EXT_0_liens_enveloppes` | Parle de conteneurs, pas de budgets |
| `F_EXT_0_items` | `M_EXT_0_elements` | Compte en unités, pas seulement en heures |
| `F_envelopes` | `M_envelopes` | Même objet, colonnes en anglais |
| `F_envelope_rules` | `FN_envelope_rules` | Les règles entrent dans le moteur |
| `F_envelope_sources` | `M_envelope_sources` | Aucun |
| `F_envelope_requests` | `M_envelope_requests` | Une seule ouverte par sous-élément, garantie par la base |
| `F_envelope_overruns` | `M_envelope_overruns` | Peut en admettre plusieurs en attente |
| `F_envelope_returns` | `M_envelope_returns` | Un seul par origine |
| `F_envelope_abandonments` | `M_envelope_abandonments` | Le bilan y est gardé |
| `F_EXT_4_envelopes` | `M_EXT_2_enveloppes` | Quarante-sept colonnes au lieu de vingt-sept |

## Sans équivalent

Quatre groupes de pièces n'ont pas d'origine dans le Moteur du site : l'hôte natif et ses dix fonctions, les adresses neutres, le vocabulaire (`F_EXT_T_vocabulary`), et l'installateur qui se remet à niveau sur place. Tous répondent au même besoin : vivre chez quelqu'un d'autre.

À l'inverse, trois organes du Moteur du site n'ont pas été repris : les cycles (M7), les plafonds et les jauges (M9), la projection et les signaux (M10).
