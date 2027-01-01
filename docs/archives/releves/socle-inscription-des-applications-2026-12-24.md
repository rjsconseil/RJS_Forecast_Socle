# Relevés — une application s'inscrit à un seul endroit (24 décembre 2026)

Mode socle. Aucun script SQL ne change : seule change la façon dont l'installateur les trouve. Les relevés comparent `main`
avant ce lot et la branche, sur deux bases d'essai neuves.

## La base installée

| Relevé | Avant | Après |
| --- | --- | --- |
| Objets SQL installés | 378 | 378 |
| Lignes de l'export complet (`pg_dump --inserts`) | 31 863 | 31 863 |
| Lignes différentes, hors horodatages et empreinte de version | | 0 |

L'empreinte de version change une fois : elle couvre maintenant les calculs, les états et le schéma de chaque application.
Une mise à jour de la base est donc demandée. Elle réinstalle les mêmes objets.

## Ce que le serveur déclare

Comparaison valeur par valeur, dans l'ordre : modules, 289 demandes CHUB et leurs expositions, 3 interfaces, champs affichés,
champs saisis, calculs et leurs familles, sections et flux, listes d'états, transitions, fichiers et objets SQL. **0 écart.**
Le relevé des chiffres affichés à l'écran et celui des champs saisis sont eux aussi identiques.

## Le SQL

Aucune requête, fonction ou procédure n'est modifiée : il n'y a pas de plan `EXPLAIN ANALYZE` à comparer.

## L'application d'essai

`api/test/applications-inscription.test.mjs` pose la fiche « Carnet de santé » et rien d'autre. Résultat : table `CS_visites`,
états, filtre, `PROC_CS_visites` et `PROC_CS_lot`, interface n° 90, deux demandes, page `/admin/carnet`. Une visite à 60 €
remboursée 42 € rend un reste à charge de 18 €, calculé par la base.

## Ce que le contrôle des calculs en JavaScript voit maintenant

| Budget Famille | Avant | Après |
| --- | --- | --- |
| Fonctions qui calculent en JavaScript | non surveillé | 7 (plafond) |
| Contrôles de type en JavaScript | non surveillé | 12 (plafond) |
