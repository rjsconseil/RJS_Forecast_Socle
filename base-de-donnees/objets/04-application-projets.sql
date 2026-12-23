-- Lectures de l'application autonome Mes projets : installées seulement avec ses tables.

-- Dossiers de projet : le projet et son étape courante. Un dossier reste listé sans étape.
CREATE OR REPLACE FUNCTION "FUNC_MP_dossiers"(profil text, jour date)
RETURNS TABLE (id text, "projectId" text, "projectTitle" text, objectif text, perimetre text, "processusCourant" text,
               "etapeCouranteId" text, "etapeNom" text, "etapeStatut" text, "debutPrevu" date, "finPrevue" date)
LANGUAGE sql STABLE AS $$
  SELECT d.id, d."projectId", p.title, d.objectif, d.perimetre, d."processusCourant", d."etapeCouranteId", e.nom, e.statut,
         e."debutPrevu", e."finPrevue"
  FROM "AA_MP_dossiers" d
  LEFT JOIN "MP_core_projects" p ON (p.user_id, p.id) = (profil, d."projectId")
  LEFT JOIN "AA_MP_etapes" e ON (e.user_id, e."projectId", e.id) = (profil, d."projectId", d."etapeCouranteId")
  WHERE d.user_id = profil $$;

CALL "M_PROC_declarer_procedure"('MP', 'dossiers', 90, '04-application-projets.sql',
  p_enregistrer => false);

-- Contrôles qualité : le produit contrôlé et son étape. Un contrôle reste listé sans produit.
CREATE OR REPLACE FUNCTION "FUNC_MP_qualite"(profil text, jour date)
RETURNS TABLE (id text, "projectId" text, "projectTitle" text, "produitId" text, "produitNom" text, "etapeId" text,
               "etapeNom" text, methode text, responsable text, "prevuLe" date, "faitLe" date, resultat text)
LANGUAGE sql STABLE AS $$
  SELECT q.id, q."projectId", p.title, q."produitId", a.nom, a."etapeId", e.nom, q.methode, q.responsable, q."prevuLe",
         q."faitLe", q.resultat
  FROM "AA_MP_qualite" q
  LEFT JOIN "MP_core_projects" p ON (p.user_id, p.id) = (profil, q."projectId")
  LEFT JOIN "AA_MP_produits" a ON (a.user_id, a."projectId", a.id) = (profil, q."projectId", q."produitId")
  LEFT JOIN "AA_MP_etapes" e ON (e.user_id, e."projectId", e.id) = (profil, a."projectId", a."etapeId")
  WHERE q.user_id = profil $$;

CALL "M_PROC_declarer_procedure"('MP', 'qualite', 91, '04-application-projets.sql',
  p_enregistrer => false);

-- Livrables : le projet et l'étape de chacun. Un livrable reste listé sans étape.
CREATE OR REPLACE FUNCTION "FUNC_MP_livrables"(profil text, jour date)
RETURNS TABLE (id text, "projectId" text, "projectTitle" text, "etapeId" text, "etapeNom" text, nom text, processus text,
               statut text, version text, lien text, "approuvePar" text, "approuveLe" date)
LANGUAGE sql STABLE AS $$
  SELECT l.id, l."projectId", p.title, l."etapeId", e.nom, l.nom, l.processus, l.statut, l.version, l.lien,
         l."approuvePar", l."approuveLe"
  FROM "AA_MP_livrables" l
  LEFT JOIN "MP_core_projects" p ON (p.user_id, p.id) = (profil, l."projectId")
  LEFT JOIN "AA_MP_etapes" e ON (e.user_id, e."projectId", e.id) = (profil, l."projectId", l."etapeId")
  WHERE l.user_id = profil $$;

CALL "M_PROC_declarer_procedure"('MP', 'livrables', 92, '04-application-projets.sql',
  p_enregistrer => false);
