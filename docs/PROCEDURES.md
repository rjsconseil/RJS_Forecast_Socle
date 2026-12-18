# Procédures de calcul en base

Règle de Roosevelt (17/12/2026), obligatoire pour tout nouveau calcul en base et pour chaque migration d'un calcul
existant. Le garde-fou `npm run controle:procedures -- --verifier` (CI et `npm run check`) la fait respecter.

## Noms des objets (règle permanente du 17/12/2026)

Chaque objet de la base porte **sa sorte, puis sa section** (`MQ`, `MP`, `MB`, `PT`, `CL`, et `REG`, `SY`, `PARAM`
pour Réglages, le système et la technique du site) :

| Sorte | Nom | Exemple |
|---|---|---|
| Procédure | `PROC_<SEC>_<traitement>` | `PROC_CL_periodes`, `PROC_CL_lot` |
| Fonction | `FUNC_<SEC>_<nom>` | `FUNC_MB_moyenne_mensuelle`, `FUNC_CL_periodes_entrees` |
| Vue | `VIEW_<SEC>_<nom>` | `VIEW_MB_budgets`, `VIEW_PARAM_garanties` |
| Déclencheur avant écriture | `TRIG_PRE_<SEC>_<nom>` | |
| Déclencheur après écriture | `TRIG_AFT_<SEC>_<nom>` | |
| Déclencheur sur mise à jour | `TRIG_UPD_<SEC>_<nom>` | |
| Boîte à outils commune | `outils."FUNC_<nom>"`, `outils."PROC_<nom>"` (sans section) | `outils."FUNC_empreinte"` |

Les noms contiennent des majuscules : en SQL, ils s'écrivent **entre guillemets** (`SELECT … FROM "VIEW_MB_budgets"`).
Les tables gardent leur nom de section (`MB_budgets`, `CL_ent_periodes`, `PARAM_lancements`).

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

## Mécanisme

1. **Récupération des entrées** : la fonction `FUNC_<SEC>_<traitement>_entrees(profil)` lit les tables. Les entrées et les
   paramètres (dont la version du code SQL) donnent une empreinte (`outils."FUNC_empreinte"`). Lorsqu'une famille partage
   les mêmes entrées entre plusieurs procédures, `outils."FUNC_entrees_famille"` mémoïse leur agrégat md5 dans un GUC
   transactionnel (`rjs_entrees.<famille>`, isolé par schéma, profil et jeton de lot) en lecture seule ou sous
   `outils."FUNC_figer_entrees"()`. En mode `'entrees'`, elles sont enregistrées dans `<SEC>_ent_<traitement>` quand la
   transaction peut écrire.
2. **Traitement** :
   - entrées identiques à celles du résultat enregistré (`outils."FUNC_resultat_a_jour"`) : l'écran reçoit directement la
     table `<SEC>_res_<traitement>` ;
   - sinon : l'écran reçoit la sortie calculée tout de suite, puis le site relance les procédures recalculées du lot en
     mode `'enregistrer'`, regroupées dans une transaction `REPEATABLE READ` en arrière-plan (dédupliquées par profil,
     jour, procédure et empreinte). Entrées, résultat et empreinte sont enregistrés ensemble, sous un verrou
     (`outils."FUNC_verrou"`) qui évite un double enregistrement.
3. **Traces et entretien** : `PARAM_empreintes` (dernières entrées et entrées du résultat enregistré, par procédure et
   profil) et `PARAM_lancements` (chaque lancement `'total'` et `'enregistrer'` : paramètres, mode, empreinte, issue,
   durée, lignes). Les commandes `npm run base:preparer` (`deploy/preparer-nuit.sh`) et `npm run base:nettoyer`
   (`outils."PROC_nettoyer_cache"`) permettent respectivement de préchauffer les lots de section à chaud avant le
   changement de jour et de purger l'historique de `PARAM_lancements` ainsi que les caches orphelins.

## Réglages et formules dans une procédure

Une procédure ne reçoit pas les réglages du site du JavaScript : elle les lit en base, typés
([09-reglages.sql](../base-de-donnees/objets/09-reglages.sql)).

- **Réglages** : `outils."FUNC_reglage_entier"(clé, profil)`, `_nombre`, `_texte`, `_booleen` (et `outils."FUNC_reglage"`
  en jsonb) : la valeur du profil (portée profil), sinon celle du site (`REG_parameters`), sinon l'origine du code, que le
  site écrit à l'ouverture dans `PARAM_reglages`. Le type est forcé à la lecture : pas de contrôle de type en JavaScript.
- **Formules de Réglages** (calculs du serveur, `calcul.<clé>`) : `outils."FUNC_formule_appliquee"(clé, noms, expressions)`
  rend la formule en vigueur en SQL, chaque valeur nommée remplacée par une expression (colonne, paramètre) ; la
  procédure l'exécute UNE fois sur toutes ses lignes (`EXECUTE format(…)`). `outils."FUNC_calcul"(clé, noms, valeurs)`
  calcule une valeur seule (arrondi comme le site, `outils."FUNC_arrondi"`). Les traductions SQL sont dans
  `PARAM_formules` : celles d'origine, écrites à l'ouverture, et celle d'une formule réglée, écrite dans la transaction
  qui l'enregistre. Même résultat qu'en JavaScript (test de concordance sur toutes les formules).
- La formule en vigueur (`outils."FUNC_formule_sql"`) et les réglages lus entrent dans les entrées de l'empreinte : un
  réglage changé invalide le résultat enregistré.

## Ajouter une procédure

Dans [08-procedures.sql](../base-de-donnees/objets/08-procedures.sql), sous sa section, ou dans un fichier propre
à une famille de calculs quand il est gros (par exemple [10-financement.sql](../base-de-donnees/objets/10-financement.sql) ou
[11-budget.sql](../base-de-donnees/objets/11-budget.sql) ou [12-bilans.sql](../base-de-donnees/objets/12-bilans.sql) ou [13-cloture.sql](../base-de-donnees/objets/13-cloture.sql) ou [14-projet-de-vie.sql](../base-de-donnees/objets/14-projet-de-vie.sql) ou [15-projets-finances.sql](../base-de-donnees/objets/15-projets-finances.sql) ou [16-postes.sql](../base-de-donnees/objets/16-postes.sql) ou [17-perspectives.sql](../base-de-donnees/objets/17-perspectives.sql) ou [18-reglements-cycles.sql](../base-de-donnees/objets/18-reglements-cycles.sql), ajouté à la liste `FICHIERS` de
l'installateur) :

1. tables `<SEC>_ent_<traitement>` et `<SEC>_res_<traitement>` (clé primaire, toutes les colonnes typées) ;
2. fonction `FUNC_<SEC>_<traitement>_entrees(profil)` (ordre fixe) ; quand plusieurs procédures lisent les mêmes
   entrées, une fonction commune au nom distinct (ex. `FUNC_CL_bilans_entrees_communes`), que chaque
   `FUNC_<SEC>_<traitement>_entrees` relit (jamais une fonction qui s'appelle elle-même) ;
3. procédure `PROC_<SEC>_<traitement>` sur le modèle de `PROC_CL_periodes` (outils."FUNC_mode_valide", "FUNC_empreinte",
   "FUNC_resultat_a_jour", "FUNC_verrou", "PROC_noter_resultat") ;
4. l'ajouter au lot `PROC_<SEC>_lot` ;
5. lecture nommée `CALL "PROC_<SEC>_<traitement>"($1::text,$2::date,$3::text,NULL,NULL,NULL);` dans 03-lectures.sql,
   déclarée dans le module (nom, clé, pages) ; aucun calcul JavaScript : un brouillon de commande modifié et un
   aperçu sont relus par la base dans une écriture annulée, au point de la commande où le chiffre est lu (la commande
   est rejouée avec ces lots, mêmes identifiants) ; une règle lit une lecture sans recevoir le socle par
   `lectureEnVigueur(state, nom)` ; colonnes lisibles par le site : entiers, décimaux, texte, liste de textes
   (`text[]`), booléen, jour, horodatage ;
6. relevés sur la copie (lignes, valeurs, EXPLAIN ANALYZE) ;
7. la base change : réinstaller puis recharger (voir [base-de-donnees/README.md](../base-de-donnees/README.md)), et
   retester toute l'installation (les tests installent chacun leur base avec les mêmes scripts).

Quand un calcul existant (vue ou lecture en `SELECT`) passe en procédure, `npm run controle:procedures -- --abaisser`
abaisse les plafonds : ils ne peuvent que diminuer.
