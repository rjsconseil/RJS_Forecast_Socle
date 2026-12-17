-- Extension disponible uniquement avec les tables de l'application autonome Mes projets.
CREATE OR REPLACE VIEW "VIEW_MP_dossiers" AS
SELECT d.user_id,d.id,d."projectId",p.title AS "projectTitle",d.objectif,d.perimetre,d."processusCourant",
       d."etapeCouranteId",e.nom AS "etapeNom",e.statut AS "etapeStatut",e."debutPrevu",e."finPrevue"
FROM "AA_MP_dossiers" d
LEFT JOIN "MP_core_projects" p ON (p.user_id,p.id)=(d.user_id,d."projectId")
LEFT JOIN "AA_MP_etapes" e ON (e.user_id,e."projectId",e.id)=(d.user_id,d."projectId",d."etapeCouranteId");

CREATE OR REPLACE VIEW "VIEW_MP_qualite" AS
SELECT q.user_id,q.id,q."projectId",p.title AS "projectTitle",q."produitId",a.nom AS "produitNom",
       a."etapeId",e.nom AS "etapeNom",q.methode,q.responsable,q."prevuLe",q."faitLe",q.resultat
FROM "AA_MP_qualite" q
LEFT JOIN "MP_core_projects" p ON (p.user_id,p.id)=(q.user_id,q."projectId")
LEFT JOIN "AA_MP_produits" a ON (a.user_id,a."projectId",a.id)=(q.user_id,q."projectId",q."produitId")
LEFT JOIN "AA_MP_etapes" e ON (e.user_id,e."projectId",e.id)=(a.user_id,a."projectId",a."etapeId");

CREATE OR REPLACE VIEW "VIEW_MP_livrables" AS
SELECT l.user_id,l.id,l."projectId",p.title AS "projectTitle",l."etapeId",e.nom AS "etapeNom",
       l.nom,l.processus,l.statut,l.version,l.lien,l."approuvePar",l."approuveLe"
FROM "AA_MP_livrables" l
LEFT JOIN "MP_core_projects" p ON (p.user_id,p.id)=(l.user_id,l."projectId")
LEFT JOIN "AA_MP_etapes" e ON (e.user_id,e."projectId",e.id)=(l.user_id,l."projectId",l."etapeId");
