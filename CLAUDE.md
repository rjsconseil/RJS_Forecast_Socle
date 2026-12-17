# Règles du dépôt pour Claude

- Langue : français ; tutoyer Roosevelt.
- Annoncer le mode (socle ou section) avant chaque fonctionnalité ; jamais les deux dans une PR (voir docs/sections/).
- PostgreSQL est le seul moteur. Ne jamais lancer de tests, e2e ou seeds contre la vraie base PostgreSQL de Roosevelt :
  ils ouvrent des bases d'essai jetables dans `SOCLE_PG_URL_ESSAIS` (base de test, voir `api/src/socle/data/base-essai.mjs`).
- SQL : jamais de `SELECT *`, paramètres typés (`$2::date`), filtres standard de `sql/00-filtres.sql`, `LEFT JOIN`
  seulement pour garder des lignes sans correspondance, un bloc de commentaire fonctionnel au-dessus de chaque requête,
  clé primaire sur chaque table, vrais types (date, timestamptz, bigint, integer).
- **Calculs en base : toujours une procédure de section au mécanisme commun** (entrées, empreinte, résultat enregistré
  en arrière-plan, boîte à outils `outils`, lot par section, une procédure par fonctionnalité de page, entrées externes
  en `input_…`). Voir [docs/PROCEDURES.md](docs/PROCEDURES.md). Garde-fou : `npm run controle:procedures`.
- Chaque PR qui touche au SQL joint ses relevés sur la copie : lignes et valeurs avant/après, EXPLAIN ANALYZE.
