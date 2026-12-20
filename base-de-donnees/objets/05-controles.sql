-- Liens cassés : un identifiant renseigné qui ne désigne aucun objet du même utilisateur.
-- Une ligne par lien cassé (aucune ligne = modèle sain). Lecture seule, sans effet sur les écrans.
CREATE OR REPLACE VIEW "VIEW_PARAM_orphelins" AS
/* liens du catalogue */;

-- Garanties posées par l'installateur : contraintes CHECK (g_<table>_<champ>_<sorte>) et clés étrangères
-- composites multi-tenant (fk_<table>_<champ>). validee = false : des lignes anciennes ne respectent pas la règle ;
-- les nouvelles écritures sont contrôlées quand même.
CREATE OR REPLACE VIEW "VIEW_PARAM_garanties" AS
SELECT t.relname::text AS "table",c.conname::text AS garantie,c.convalidated AS validee,pg_get_constraintdef(c.oid) AS regle
FROM pg_constraint c JOIN pg_class t ON t.oid=c.conrelid JOIN pg_namespace n ON n.oid=t.relnamespace
WHERE n.nspname=current_schema() AND ((c.contype='c' AND c.conname LIKE 'g\_%') OR (c.contype='f' AND c.conname LIKE 'fk\_%'));
