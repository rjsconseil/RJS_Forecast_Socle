-- L'arbre de la suite : objets communs du schéma "Genealogie" (jambe 2). Les tables par personne sont écrites par
-- `ops-genealogie.mjs`, d'après les notes de version. "Genealogie" et "Program" sont remplacés par leurs noms d'essai en test.

-- Les liens de parenté possibles.
CREATE TABLE "Genealogie"."GEN_liens" (
  lien text NOT NULL,
  libelle text NOT NULL,
  PRIMARY KEY (lien)
);

-- Ce que l'autre côté peut dire en retour : « tante » appelle « neveu » ou « nièce », jamais « sœur ».
CREATE TABLE "Genealogie"."GEN_liens_retours" (
  lien text NOT NULL REFERENCES "Genealogie"."GEN_liens" (lien),
  retour text NOT NULL REFERENCES "Genealogie"."GEN_liens" (lien),
  PRIMARY KEY (lien, retour)
);

-- Table de résultat : toutes les personnes et toutes leurs relations, réunies en une fois à l'installation.
-- Deux clés la protègent : un lien sans son retour ne s'enregistre pas, et un retour qui le contredit non plus.
CREATE TABLE "Genealogie"."GEN_res_famille" (
  personne_id text NOT NULL,
  relation_id text NOT NULL CHECK (relation_id <> personne_id),
  lien text NOT NULL,
  lien_retour text NOT NULL,
  objet text NOT NULL,
  prenom text NOT NULL,
  nom text NOT NULL,
  niveau smallint NOT NULL CHECK (niveau > 0),
  parente text NOT NULL,
  ordre smallint NOT NULL CHECK (ordre > 0),
  herite_de text,
  application text,
  ecran text,
  code_outil text,
  livraison text NOT NULL,
  ne_le date NOT NULL,
  relation_prenom text NOT NULL,
  relation_niveau smallint NOT NULL,
  relation_ordre smallint NOT NULL,
  PRIMARY KEY (personne_id, relation_id),
  CONSTRAINT "GEN_res_famille_concorde" FOREIGN KEY (lien, lien_retour) REFERENCES "Genealogie"."GEN_liens_retours" (lien, retour),
  CONSTRAINT "GEN_res_famille_retour" FOREIGN KEY (relation_id, personne_id) REFERENCES "Genealogie"."GEN_res_famille" (personne_id, relation_id)
);

-- Lecture du site : une ligne par personne, ses relations rangées par niveau puis par rang. Ne lit que la table de résultat.
CREATE OR REPLACE FUNCTION "Program"."FUNC_GEN_famille"() RETURNS TABLE (
  id text, objet text, prenom text, nom text, niveau smallint, parente text, ordre smallint, "heriteDe" text,
  application text, ecran text, "codeOutil" text, livraison text, relations jsonb
)
LANGUAGE sql STABLE AS $$
  SELECT f.personne_id, f.objet, f.prenom, f.nom, f.niveau, f.parente, f.ordre, f.herite_de,
         f.application, f.ecran, f.code_outil, f.livraison,
         jsonb_agg(jsonb_build_object('id', f.relation_id, 'lien', f.lien) ORDER BY f.relation_niveau, f.relation_ordre, f.relation_id)
  FROM "Genealogie"."GEN_res_famille" f
  GROUP BY f.personne_id, f.objet, f.prenom, f.nom, f.niveau, f.parente, f.ordre, f.herite_de,
           f.application, f.ecran, f.code_outil, f.livraison
  ORDER BY f.niveau, f.ordre, f.personne_id
$$;
