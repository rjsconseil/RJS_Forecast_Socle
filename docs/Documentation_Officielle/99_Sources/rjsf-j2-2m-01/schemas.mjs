// Schémas vectoriels de RJSF-J2-2M-01 v0.3 (Moteur 2IAM 2M_ v2.0.0 : 10 organes, DAG SQL 18 pistons, 8 familles JS, Parcours).
import { Scene } from '../outils/scene.mjs';

export default () => ({
  carteOrganes2m() {
    const s = new Scene(620, 320);
    s.zone(8, 8, 604, 304, 'Anatomie du Moteur 2IAM (2M_ v2.0.0) — Deux Parties Étanches & Dix Organes (2M1 → 2M10)', { ton: 'n' });

    s.zone(18, 34, 584, 74, 'Couche 2 · Coquille fermée 2m_shell (JS _2m_* / _2M_*) en amont de la passerelle hôte', { ton: 'p' });
    s.boite(
      'sh', 28, 60, 564, 40,
      'Porte unique `2m_shell.mjs` · 8 familles `2M_EXT_{C,G,H,L,T,P,R,E}_*` + `2M_EXT_sql`',
      '0 dépendance externe · Zéro RBAC hôte · 3 prises R (seules intrusions) · Repli autonome',
      { ton: 'p', plein: true, taille: 'mini' },
    );

    s.zone(18, 116, 584, 92, 'Partie II · Protocole Pur 2IAM (1 organe = 1 pilier · 12 tables métier · 2M6 → 2M10)', { ton: 'f' });
    s.boite('o6', 26, 144, 106, 54, '2M6 Mapping', '7 tables · 0..N · 19 types · O(1)', { ton: 'f', taille: 'mini' });
    s.boite('o7', 140, 144, 106, 54, '2M7 Réconcil.', '0 table · Parseur · Shadow · Lock', { ton: 'f', taille: 'mini' });
    s.boite('o8', 254, 144, 106, 54, '2M8 Carto V1', '4 tables · 3D · Plan · Écrans', { ton: 'f', taille: 'mini' });
    s.boite('o9', 368, 144, 106, 54, '2M9 Proto V2', '1 table · ISO · Surface O(1)', { ton: 'f', taille: 'mini' });
    s.boite('o10', 482, 144, 106, 54, '2M10 Cohér.', '0 table · Audit 6 · Proj. O(1)', { ton: 'f', taille: 'mini' });

    s.zone(18, 216, 584, 88, 'Partie I · Général Agnostique (parité 100 % M1–M5 / F1–F5 · 19 tables noyau · 2M1 → 2M5)', { ton: 'm' });
    s.boite('o1', 26, 244, 106, 50, '2M1 Registre', 'Grammaire · DAG', { ton: 'm', plein: true, taille: 'mini' });
    s.boite('o2', 140, 244, 106, 50, '2M2 Stockage', 'Versions · ACID', { ton: 'm', plein: true, taille: 'mini' });
    s.boite('o3', 254, 244, 106, 50, '2M3 Objets', 'Hôte · 3 Gardes', { ton: 'm', plein: true, taille: 'mini' });
    s.boite('o4', 368, 244, 106, 50, '2M4 Calculs', '2-RTT · Capteurs', { ton: 'm', plein: true, taille: 'mini' });
    s.boite('o5', 482, 244, 106, 50, '2M5 Services', 'Leviers · Traces', { ton: 'm', plein: true, taille: 'mini' });

    return s;
  },

  dagPistonsSql2m() {
    const s = new Scene(620, 514);
    s.zone(8, 8, 604, 498, 'Chaîne DAG stricte des 18 Pistons SQL 2M_EXT_{0-9}_ (loi absolue : étage k ne lit que j < k)', { ton: 'n' });

    // Étages 7..9 (ouverts aux hôtes et modules 2M_<TRIG>_*)
    s.boite(
      's79', 24, 34, 572, 42,
      'Étages 7 à 9 · Zone ouverte aux hôtes et modules `2M_<TRIG>_*`',
      'Déclarés via `2M_EXT_sql` · Étages natifs 1..6 inviolables · Loi DAG j < k vérifiée en CI',
      { ton: 'v', taille: 'mini' },
    );

    // Étage 6 (2M10)
    s.boite(
      's6a', 24, 94, 270, 50,
      'Étage 6 · `2M_EXT_6_audit_coherence`',
      'VIEW · 5 contrôles (dont back sans contrat amont)',
      { ton: 'p', plein: true, taille: 'mini' },
    );
    s.boite(
      's6b', 326, 94, 270, 50,
      'Étage 6 · `2M_EXT_6_projection_o1`',
      '2-RTT `projectionO1` · Σ(seq), écrans & ISO',
      { ton: 'p', plein: true, taille: 'mini' },
    );

    // Étage 5 (2M9) — colonne droite, couloir gauche libre pour s4 -> s6a
    s.boite(
      's5', 326, 162, 270, 48,
      'Étage 5 · `2M_EXT_5_couverture_iso`',
      '2-RTT `couvertureIso` · Contrats, ISO & verrou strict',
      { ton: 'f', plein: true, taille: 'mini' },
    );

    // Étage 4 (2M9) — hot path O(1) à droite
    s.boite(
      's4', 326, 228, 270, 54,
      'Étage 4 · `2M_EXT_4_surface_execution`',
      'VIEW hot path O(1) · 1 req. indexée · 1,79 ms méd. / 2,93 ms P95',
      { ton: 'f', taille: 'mini' },
    );

    // Étage 3 (2M8 Versant 1) — colonne gauche
    s.boite(
      's3', 24, 244, 270, 56,
      'Étage 3 · Versant 1 (`2M8`, 3 pistons)',
      '`2M_EXT_3_graphe_360` · `plan_du_site` (2-RTT) · `ecrans_annotes` (2-RTT)',
      { ton: 'm', plein: true, taille: 'mini' },
    );

    // Étage 2 (2M6) — colonne gauche
    s.boite(
      's2', 24, 318, 270, 48,
      'Étage 2 · `2M_EXT_2_elements_complets`',
      '2-RTT `elementsComplets` · Contrat effectif, seq & pivots',
      { ton: 'm', taille: 'mini' },
    );

    // Étage 1 (2M6)
    s.boite(
      's1a', 24, 384, 270, 48,
      'Étage 1 · `2M_EXT_1_table_transcodage`',
      'VIEW · Bijection `id_2iam ↔ seq_code` & sentinelle 0',
      { ton: 'm', taille: 'mini' },
    );
    s.boite(
      's1b', 326, 384, 270, 48,
      'Étage 1 · `2M_EXT_1_contrats_resolus`',
      'VIEW · Contrats de facto, exceptions & conformité',
      { ton: 'm', taille: 'mini' },
    );

    // Étage 0 (8 prises d'admission : 3 Partie I + 5 Partie II)
    s.boite(
      's0', 24, 448, 572, 50,
      'Étage 0 · 8 Prises d’Admission (3 Partie I + 5 Partie II, alimentées nativement)',
      '`versions` · `reglages` · `formules` | `seq_mapping` · `pivots` · `elements` · `contrats` · `captures`',
      { ton: 'n', taille: 'mini' },
    );

    // Dépendances DAG réelles (toutes strictement j < k, zéro croisement de boîte)
    s.fleche('s0', 's1a', { par: 'h0.25 b', ton: 'm' });
    s.fleche('s0', 's1b', { par: 'h0.75 b', ton: 'm' });
    s.fleche('s1a', 's2', { par: 'h b', ton: 'm' });
    s.fleche('s1b', 's2', { par: 'h0.1 b0.9', via: 375, ton: 'm' });
    s.fleche('s1a', 's3', { par: 'd0.65 d0.65', via: 304, ton: 'm' });
    s.fleche('s1a', 's4', { par: 'd0.3 g0.65', via: 316, ton: 'f' });
    s.fleche('s4', 's5', { par: 'h b', ton: 'f' });
    s.fleche('s4', 's6a', { par: 'h0.1 b', via: 219, ton: 'p' });
    s.fleche('s5', 's6b', { par: 'h b', ton: 'p' });
    s.fleche('s6a', 's79', { par: 'h b0.25', ton: 'v' });
    s.fleche('s6b', 's79', { par: 'h b0.75', ton: 'v' });

    return s;
  },

  pistonsLettres2m() {
    const s = new Scene(620, 320);
    s.zone(8, 8, 604, 304, 'Les 8 Familles Fermées de Pistons à Lettre 2M_EXT_{A-Z}_ (Table _2M_LETTERS)', { ton: 'n' });

    s.zone(18, 36, 584, 134, '5 Familles Socles héritées de M_ et F_ (Partie I · C, G, H, L, T)', { ton: 'm' });
    s.boite('lc', 26, 64, 108, 96, 'C · Contrat', '`C_host` · `C_schema` · `C_readings` · `C_settings`', { ton: 'm', plein: true, taille: 'mini' });
    s.boite('lg', 141, 64, 108, 96, 'G · Garde', '`G_schema` · `G_references` · `G_transitions` · preuve A/R', { ton: 'm', plein: true, taille: 'mini' });
    s.boite('lh', 256, 64, 108, 96, 'H · Suite', 'Post-écriture ACID (branchement libre hôte)', { ton: 'm', plein: true, taille: 'mini' });
    s.boite('ll', 371, 64, 108, 96, 'L · Levier', '40 leviers natifs (`2M2`..`2M10`) + libres', { ton: 'm', plein: true, taille: 'mini' });
    s.boite('lt', 486, 64, 108, 96, 'T · Traducteur', '`T_host` · `T_texts` · `T_vocabulary` · `T_messages` · `T_error`', { ton: 'm', plein: true, taille: 'mini' });

    s.zone(18, 178, 584, 124, '3 Familles Spécialisées Protocole Pur (Partie II · P, R, E) — Zéro RBAC métier', { ton: 'p' });
    s.boite(
      'lp', 26, 206, 182, 86,
      'P · Projection O(1)',
      '`2M_EXT_P_projection` · Tableau RAM contigu `entries[0..N]` (< 0,01 ms)',
      { ton: 'v', plein: true, taille: 'mini' },
    );
    s.boite(
      'lr', 219, 206, 182, 86,
      'R · Réconciliation (3 prises)',
      '`R_parseurAttributs` (`2M7`) · `R_indexerArchitecture3d` (`2M8`) · `R_capturerIhm` (`2M9`)',
      { ton: 'p', plein: true, taille: 'mini' },
    );
    s.boite(
      'le', 412, 206, 182, 86,
      'E · Émetteur Trace',
      '`2M_EXT_E_trace` (`2M5`) · Journal ACID `2M_journal` + bus hôte optionnel',
      { ton: 'f', plein: true, taille: 'mini' },
    );

    return s;
  },

  parcoursExecution2m() {
    const s = new Scene(620, 252);
    s.zone(8, 8, 604, 236, 'Parcours Protocole Pur v2.0 (IA → 2IAM → Passerelle Hôte) — Deux Versants & Hot Path O(1)', { ton: 'n' });

    s.boite('p1', 20, 40, 134, 70, '1. Versant 1 (2M8)', 'Corpus 3D · Plan BFS · Écrans annotés', { ton: 'v', plein: true, taille: 'mini' });
    s.boite('p2', 172, 40, 134, 70, '2. Surface O(1) (2M9)', '`surface_execution` · 1 req. · 1,79 ms méd.', { ton: 'p', plein: true, taille: 'mini' });
    s.boite('p3', 324, 40, 134, 70, '3. Gardes & Amont', 'Case inactive · Prérequis · ISO strict → `T_host`', { ton: 'm', plein: true, taille: 'mini' });
    s.boite('p4', 476, 40, 124, 70, '4. Retour & Trace', 'Réponse passerelle · `2M_journal` · `E_trace`', { ton: 'f', plein: true, taille: 'mini' });

    s.boite('b1', 20, 152, 178, 76, 'Réconciliation Code (2M7)', '`R_parseur` · Shadow SHA-256 · Preuve A/R · Lockfile · Σ(seq)', { ton: 'p', taille: 'mini' });
    s.boite('b2', 221, 152, 178, 76, 'Parcours à la Volée (2M9)', '`executerParcours` · `$etapes.*` · Branches de reprise #8', { ton: 'm', taille: 'mini' });
    s.boite('b3', 422, 152, 178, 76, 'Couverture & Audit (2M10)', 'Étage 5 `couvertureIso` · Étage 6 audit & projection O(1)', { ton: 'v', taille: 'mini' });

    s.fleche('p1', 'p2', { par: 'd g', ton: 'v' });
    s.fleche('p2', 'p3', { par: 'd g', ton: 'p' });
    s.fleche('p3', 'p4', { par: 'd g', ton: 'm' });
    s.fleche('p1', 'b1', { par: 'b h', ton: 'p' });
    s.fleche('p3', 'b2', { par: 'b0.25 h', ton: 'm' });
    s.fleche('p4', 'b3', { par: 'b h', ton: 'v' });

    return s;
  },
});
