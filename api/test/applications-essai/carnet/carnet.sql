-- Carnet de santé (section CS_), application d'essai : ses visites et leur reste à charge.
CALL "M_PROC_synchroniser_filtre_etat"('FUNC_CS_visite_a_venir', 'statut', 'CS_visites', 'statut', 'a_venir');

-- Visites d'une personne : ce qu'elles coûtent, moins ce qui est remboursé.
CALL "M_PROC_declarer_traitement"('FUNC_CS_visites', 'profil text, jour date',
  $r$TABLE (id text, praticien text, "aVenir" boolean, "resteAChargeCents" bigint)$r$,
  $q$
  SELECT v.id, v.praticien, "FUNC_CS_visite_a_venir"(v.statut),
         (@formule(carnet.resteACharge | cout => v."coutCents", rembourse => v."rembourseCents"))::bigint
  FROM "CS_visites" v
  WHERE v.user_id = profil
  $q$, 'carnet.sql');

CALL "M_PROC_declarer_procedure"('CS', 'visites', 10, 'carnet.sql', p_lecture => 'carnetVisites', p_enregistrer => false);
