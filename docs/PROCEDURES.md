# Procédures de calcul en base

Règle de Roosevelt (17/12/2026), obligatoire pour tout nouveau calcul en base et pour chaque migration d'un calcul
existant. Le garde-fou `npm run controle:procedures -- --verifier` (CI et `npm run check`) la fait respecter.

## Principe

- Un traitement de calcul en base est une **procédure** préfixée par sa section : `MQ_`, `MP_`, `MB_`, `PT_`, `CL_`
  (et `REG_`, `SY_`, `PARAM_` pour Réglages, le système et la technique du site).
- Une **fonction** ne sert que de complément appelé par une procédure (lecture des entrées, règle, calcul unitaire).
- Les petites conversions de présentation restent directement dans les `SELECT`.
- Ce qui revient dans plusieurs procédures va dans la boîte à outils commune, le schéma **`outils`** (l'équivalent
  d'un package Oracle) : on s'en sert au lieu de dupliquer.
- Chaque section a un **lot complet** `<SEC>_lot(profil, jour, mode)` qui appelle toutes ses procédures, et une
  procédure par **fonctionnalité de page**, pour lancer les calculs d'une page sans toute la section.

## Appel

```sql
CALL "CL_periodes"(profil text, jour date, mode text, [input_… typés,] resultat refcursor, issue text, empreinte text);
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
CALL "CL_periodes"('usr_…', current_date, 'total', NULL, NULL, NULL);
FETCH ALL FROM "<unnamed portal 1>";
COMMIT;
```

## Mécanisme

1. **Récupération des entrées** : la fonction `<SEC>_<traitement>_entrees(profil)` lit les tables. Les entrées et les
   paramètres (dont la version du code SQL) donnent une empreinte (`outils.empreinte`). En mode `'entrees'`, elles sont
   enregistrées dans `<SEC>_ent_<traitement>` quand la transaction peut écrire.
2. **Traitement** :
   - entrées identiques à celles du résultat enregistré (`outils.resultat_a_jour`) : l'écran reçoit directement la
     table `<SEC>_res_<traitement>` ;
   - sinon : l'écran reçoit la sortie calculée tout de suite, puis le site relance la procédure en mode
     `'enregistrer'`, en arrière-plan, sur sa propre connexion. Entrées, résultat et empreinte sont alors enregistrés
     ensemble, sous un verrou (`outils.verrou`) qui évite un double enregistrement.
3. **Traces** : `PARAM_empreintes` (dernières entrées et entrées du résultat enregistré, par procédure et profil) et
   `PARAM_lancements` (chaque lancement : paramètres, mode, empreinte, issue, durée, lignes).

## Ajouter une procédure

Dans [08-procedures.sql](../api/src/socle/data/engines/sql/08-procedures.sql), sous sa section :

1. tables `<SEC>_ent_<traitement>` et `<SEC>_res_<traitement>` (clé primaire, toutes les colonnes typées) ;
2. fonction `<SEC>_<traitement>_entrees(profil)` (ordre fixe) ;
3. procédure sur le modèle de `CL_periodes` (outils.mode_valide, empreinte, resultat_a_jour, verrou, noter_resultat) ;
4. l'ajouter au lot `<SEC>_lot` ;
5. lecture nommée `CALL "<SEC>_<traitement>"($1::text,$2::date,$3::text,NULL,NULL,NULL);` dans 03-lectures.sql,
   déclarée dans le module (nom, clé, pages) ; aucun calcul JavaScript : un brouillon de commande modifié et un
   aperçu sont relus par la base dans une écriture annulée ;
6. relevés sur la copie (lignes, valeurs, EXPLAIN ANALYZE).

Quand un calcul existant (vue ou lecture en `SELECT`) passe en procédure, `npm run controle:procedures -- --abaisser`
abaisse les plafonds : ils ne peuvent que diminuer.
