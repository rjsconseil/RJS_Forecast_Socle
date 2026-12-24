# Procédures de calcul en base

Règle de Roosevelt (17/12/2026), obligatoire pour tout nouveau calcul en base et pour chaque migration d'un calcul
existant. Le garde-fou `npm run controle:procedures -- --verifier` (CI et `npm run check`) la fait respecter.

## Noms des objets (règle permanente, révisée V2 moteur `M_`)

1. **Objets du moteur technique** (schéma courant `current_schema()`, zéro schéma `outils`) : préfixe absolu **`M_`**
   (`M_FUNC_<nom>`, `M_PROC_<nom>`, `M_VIEW_<nom>`, `M_TRIG_<nom>`, `M_EXT_<bus|etage>_<nom>` et tables `M_*`). Ce
   préfixe surpasse la sorte ; voir [MOTEUR-M-EXT.md](socle/MOTEUR-M-EXT.md).
2. **Objets métier de section** (`MQ`, `MP`, `MB`, `PT`, `CL`, `FN`, `REG`, `SY`) : **sa sorte, puis sa section** :

| Sorte | Nom | Exemple |
|---|---|---|
| Procédure métier | `PROC_<SEC>_<traitement>` | `PROC_CL_periodes`, `PROC_CL_lot` |
| Fonction métier | `FUNC_<SEC>_<nom>` | `FUNC_MB_moyenne_mensuelle` |
| Vue métier | aucune : une relation commune à plusieurs calculs est une fonction `FUNC_<SEC>_<nom>(profil)` | `FUNC_MB_budgets` |
| Déclencheur métier | `TRIG_{PRE\|AFT\|UPD}_<SEC>_<nom>` | |
| Moteur technique | `M_{FUNC\|PROC\|VIEW\|TRIG\|EXT}_<nom>` | `M_FUNC_empreinte`, `M_PROC_declarer_procedure`, `M_EXT_2_enveloppes` |

Les noms contiennent des majuscules : en SQL, ils s'écrivent **entre guillemets** (`SELECT … FROM "FUNC_MB_budgets"(profil)`).
Les tables métier gardent leur nom de section (`MB_budgets`, `CL_res_periodes`) ; les tables techniques et organes
moteur portent le préfixe `M_` (`M_versions`, `M_traitements`, `M_procedures`, `M_empreintes`, `M_lancements`, `M_snapshots`).

## Principe

- Un traitement de calcul en base est une **procédure** `PROC_<SEC>_…` de sa section.
- Une **fonction** ne sert que de complément appelé par une procédure (lecture des entrées, règle, calcul unitaire).
- Les petites conversions de présentation restent directement dans les `SELECT`.
- Ce qui revient dans plusieurs procédures va dans la boîte à outils commune, le schéma **`outils`** (l'équivalent
  d'un package Oracle) : on s'en sert au lieu de dupliquer.
- Chaque section a un **lot complet** `PROC_<SEC>_lot(profil, jour, mode)` qui appelle toutes ses procédures, et une
  procédure par **fonctionnalité de page**, pour lancer les calculs d'une page sans toute la section.

## Appel

```sql
CALL "PROC_CL_periodes"(profil text, jour date, mode text, [input_… typés,] resultat refcursor, issue text, empreinte text);
```

- `mode` : `'entrees'` (récupération des données d'entrée seulement), `'total'` (entrées puis traitement),
  `'enregistrer'` (entrées et résultat enregistrés).
- `input_…` : entrées calculées ailleurs, une par paramètre, avec leur type. Un JSON seulement s'il y a vraiment trop
  d'entrées.
- Sorties : `resultat` (curseur que lit l'écran), `issue` (`entrees`, `reutilise`, `recalcule`, `enregistre`,
  `deja_enregistre`), `empreinte`.

Dans DBeaver :

```sql
BEGIN;
CALL "PROC_CL_periodes"('usr_…', current_date, 'total', NULL, NULL, NULL);
FETCH ALL FROM "<unnamed portal 1>";
COMMIT;
```

## Mécanisme (V2 moteur `M_`)

1. **Invalidation O(1) via `M_versions`** : chaque table gérée dispose de triggers statement-level (`M_TRIG_ver_*`) qui
   incrémentent un compteur `(user_id, table_name)` dans `M_versions`. `M_FUNC_empreinte_tables` calcule l'empreinte en
   O(1) à partir des seules tables versionnées découvertes automatiquement par `M_FUNC_graphe_sql` (mémoïsée en GUC
   transactionnel `m_entrees.<proc>` en lecture seule ou sous `M_FUNC_figer_entrees()`). Aucune table `<SEC>_ent_*`
   n'est nécessaire.
2. **Traitement pré-compilé (`M_traitements`)** : les fonctions utilisant des formules administrées sont déclarées via
   `CALL "M_PROC_declarer_traitement"(...)` avec des macros `@formule(...)`, `@somme(...)`, `@somme_filtre(...)` et
   pré-compilées en fonctions natives `LANGUAGE sql STABLE`. Toute modification dans `M_formules` ou `REG_parameters`
   déclenche leur recompilation sélective automatique (`M_TRIG_formules_recompile`).
3. **Cache et verrouillage** :
   - empreinte à jour (`M_FUNC_resultat_a_jour`) : l'écran lit directement `<SEC>_res_<traitement>` ;
   - sinon : la fonction native calcule le résultat immédiatement, puis le site enregistre `<SEC>_res_<traitement>` en
     arrière-plan (`mode = 'enregistrer'`, transaction `REPEATABLE READ`, verrou consultatif `M_FUNC_verrou`).
   - **lecture simple** (`p_enregistrer => false`) : la procédure relit ses lignes à chaque appel (issue `direct`), sans table
     de résultat, sans verrou et sans ligne dans `M_empreintes`. À choisir quand relire coûte moins que garder un résultat
     à jour : libellés, totaux courts, cumuls (toutes celles de `02-lectures.sql`).
4. **Traces et entretien** : `M_empreintes`, `M_lancements`, `npm run base:preparer` et `npm run base:nettoyer`
   (`CALL "M_PROC_nettoyer_cache"(...)`).

## Réglages et formules dans une procédure

Une procédure ne reçoit pas les réglages du site du JavaScript : elle les lit en base, typés
([m_noyau.sql](../base-de-donnees/moteur/m_noyau.sql)) :

- **Réglages** : `"M_FUNC_reglage_entier"(clé, profil)`, `_nombre`, `_texte`, `_booleen` (et `"M_FUNC_reglage"` en jsonb),
  résolus dans l'ordre `REG_profile_parameters` → `REG_parameters` → `M_reglages`.
- **Un réglage se lit une fois par requête, jamais une fois par ligne** : la fonction appelée sur chaque ligne est
  `IMMUTABLE` et reçoit le réglage déjà lu, écrit `(SELECT "FUNC_…_reglage"())` dans l'appel. PostgreSQL ne l'évalue
  alors qu'une fois. Exemple : `"FUNC_MB_nature_charge"(…, (SELECT "FUNC_MB_charges_indispensables"()))`.
- **Formules de Réglages** : pré-compilées via les macros `@formule` / `@somme` / `@somme_filtre` dans `M_traitements`,
  ou évaluées ponctuellement par `"M_FUNC_calcul"(clé, noms, valeurs)` depuis `M_formules`.

## Ajouter une procédure

Dans un fichier de `base-de-donnees/objets/` (listé dans `FICHIERS` de [m_installer.mjs](../base-de-donnees/moteur/m_installer.mjs)) :

1. déclarer la fonction `FUNC_<SEC>_<traitement>(profil text, jour date)` (directement ou via `CALL "M_PROC_declarer_traitement"(...)` si elle utilise des formules). Un paramètre de plus doit avoir une valeur par défaut : la procédure ne passe que le profil et le jour ;
2. déclarer la procédure en une ligne : `CALL "M_PROC_declarer_procedure"('<SEC>', '<traitement>', <ordre>, '<fichier>.sql', p_lecture => '<nomLecture>')` — génère automatiquement `<SEC>_res_<traitement>`, `PROC_<SEC>_<traitement>`, `PROC_<SEC>_lot`, `M_lectures` et `M_procedures`. Ajouter `p_enregistrer => false` si relire coûte moins que garder le résultat ;
3. déclarer la lecture dans le module (`lectures: [{ nom, cle, pages }]`) ;
4. vérifier avec `npm run controle:procedures -- --verifier` et `npm run controle:moteur -- --verifier`.

Depuis la V1.1, chaque lecture passe par une procédure et les sections n'ont plus aucune vue : les deux plafonds de
`npm run controle:procedures` sont à zéro, une vue métier ou une lecture hors procédure est refusée.
