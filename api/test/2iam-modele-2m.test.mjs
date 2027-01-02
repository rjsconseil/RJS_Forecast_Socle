// Essais PostgreSQL 17 du socle unique du modèle de données `2IAM` (schéma dédié `"2IAM"` / `"2IAM_<sch>"` — SSOT,
// exact parallèle de `"Financement"` pour `F_*`, zéro table `2M_*` dupliquée dans `"Operations"`).
// Vérifie :
//   1. Installation automatique via `installerMoteurExploitation` (`32` tables dans `"2IAM"`, `0` table `2M_*` dans `"Operations"`) ;
//   2. Amorçage canonique (`19` types neutres + `19` contrats `'GLOBAL' v0.1`) + installation contrats spécialisés `v1.0` ;
//   3. Standard de facto + héritage automatique des propriétés intrinsèques (`2M_EXT_1_contrats_resolus`) ;
//   4. Codage par Exception (rejet dérive silencieuse, rejet exception sans motif, rejet clé non surchargeable, acceptation motivée) ;
//   5. Boucle 360° (`2M_EXT_3_graphe_360`), lecture 2-RTT `elementsComplets`, projection O(1) (`2M_EXT_6_projection_o1`)
//      et contrôle d'intégrité `verifierMoteurExploitation` = 0 anomalie.
import test from 'node:test';
import assert from 'node:assert/strict';
import { randomUUID } from 'node:crypto';
import pg from 'pg';
import { adresseDesEssais } from '../../m_moteur/base-de-donnees/m_test_database.mjs';
import { schemaFinancementDe } from '../../base-de-donnees/installation/financement.mjs';
import { schemaMoteur2iamDe } from '../../base-de-donnees/installation/moteur-2iam.mjs';
import {
  installerMoteurExploitation,
  schemasExploitationDe,
  verifierMoteurExploitation,
} from '../../base-de-donnees/installation/programme-exploitation.mjs';

const q = (s) => `"${String(s).replaceAll('"', '""')}"`;

test('Modèle unique 2IAM (SSOT schéma "2IAM") : 32 tables, 0 doublon dans "Operations", contrats de facto & Codage par Exception PG 17', async (t) => {
  const pgUrl = adresseDesEssais();
  const suffixe = `m2m_${randomUUID().replaceAll('-', '').slice(0, 12)}`;
  const { program: schPrg, ...schApps } = schemasExploitationDe(suffixe);
  const schFin = schemaFinancementDe(suffixe);
  const sch2iam = schemaMoteur2iamDe(suffixe);

  const client = new pg.Client({ connectionString: pgUrl });
  await client.connect();

  t.after(async () => {
    await client.query(`DROP SCHEMA IF EXISTS ${q(sch2iam)} CASCADE`).catch(() => {});
    for (const s of Object.values(schApps)) await client.query(`DROP SCHEMA IF EXISTS ${q(s)} CASCADE`).catch(() => {});
    await client.query(`DROP SCHEMA IF EXISTS ${q(schPrg)} CASCADE`).catch(() => {});
    await client.query(`DROP SCHEMA IF EXISTS ${q(schFin)} CASCADE`).catch(() => {});
    await client.end().catch(() => {});
  });

  // 1. Installation complète du Moteur #2 incluant Phase 4 `"2IAM"` (SSOT)
  await installerMoteurExploitation(pgUrl, { hostSchema: suffixe });

  // Zéro table `2M_*` dupliquée dans `"Operations"` (seul `"2IAM"` porte `2M_*`) !
  const { rows: tablesOps2m } = await client.query(
    `SELECT table_name FROM information_schema.tables
     WHERE table_schema = $1 AND table_type = 'BASE TABLE' AND table_name LIKE '2M\\_%' ESCAPE '\\'`,
    [schApps.operations],
  );
  assert.deepEqual(tablesOps2m, [], 'Aucune table 2M_* ne doit être dupliquée dans Operations');

  // Vérification initiale de santé + amorçage canonique dans `"2IAM"`
  const verif0 = await verifierMoteurExploitation(client, suffixe);
  assert.equal(verif0.installe, true);
  assert.equal(verif0.anomalies, 0);
  assert.equal(verif0.moteur2iam.installe, true);
  assert.equal(verif0.moteur2iam.schema, sch2iam);
  assert.equal(verif0.moteur2iam.tables, 32);
  assert.equal(verif0.moteur2iam.typesElements, 19);
  assert.equal(verif0.moteur2iam.contratsActifs, 19);
  assert.equal(verif0.moteur2iam.anomalies, 0);

  // 2. Projet hôte + contrat spécialisé `v1.0` + pivot + séquences + élément conforme au standard de facto
  const proj = 'forecast-test-ssot';
  await client.query(
    `INSERT INTO ${q(sch2iam)}."2M_projets_hotes" (id_projet, nom_projet) VALUES ($1, 'Forecast Test SSOT')`,
    [proj],
  );
  await client.query(
    `INSERT INTO ${q(sch2iam)}."2M_seq_mapping" (id_projet, seq_code, id_2iam, statut) VALUES
       ($1, 0, 'SENTINELLE_0', 'sentinelle'),
       ($1, 1, 'N3FRG01END', 'actif'),
       ($1, 2, 'N3FRG102ANDSAVE_CHUB', 'actif')`,
    [proj],
  );
  await client.query(
    `INSERT INTO ${q(sch2iam)}."2M_contrats_proprietes"
       (id_contrat, type_element, localisation_archi, version_contrat, proprietes_defacto, cles_obligatoires, cles_surchargeables)
     VALUES
       ('CTR_SSOT_NAV_v1', 'bouton_navigation', 'N3/front/cadre1_mpv', '1.0',
        '{"incidence_back":false,"renvoie_page_arrivee":true}'::jsonb,
        ARRAY['id_page_depart','id_page_arrivee'],
        ARRAY['confirmation_requise']),
       ('CTR_SSOT_ACT_v1', 'bouton_action_back', 'N3/front/ecran_metier', '1.0',
        '{"incidence_back":true,"journalise_2iam":true,"confirmation_requise":false}'::jsonb,
        ARRAY['id_page_arrivee','id_back_actionne','demande_chub'],
        ARRAY['confirmation_requise'])`,
  );
  await client.query(
    `INSERT INTO ${q(sch2iam)}."2M_pivots_registre"
       (id_projet, cle_pivot, code_element, onglet_xlsx, nature, nom_objet, fichier_source, doc_archi_ref)
     VALUES
       ($1, 'PF-J2A-0042', 'J2A', '04b_J2_Apps_N3_Exp_Forge', 'VueAngular', 'ForgeChubPage', 'web/src/app/forge/forge-chub.page.ts', 'RJSF-DE-03')`,
    [proj],
  );
  await client.query(
    `INSERT INTO ${q(sch2iam)}."2M_elements_detail"
       (id_projet, id_2iam, espace_2iam, trigramme, type_element, localisation_archi, attribut_attache, proprietes_element)
     VALUES
       ($1, 'N3FRG01END', 'N3', 'FRG', 'bouton_navigation', 'N3/front/cadre1_mpv', 'NAV_CHUB',
        '{"id_page_depart":"N3FRG11END","id_page_arrivee":"N3FRG21END"}'::jsonb)`,
    [proj],
  );
  await client.query(
    `INSERT INTO ${q(sch2iam)}."2M_mapping_pivots"
       (id_projet, cle_pivot, id_2iam, relation_type, onglet_xlsx, fichier_source, doc_archi_ref)
     VALUES
       ($1, 'PF-J2A-0042', 'N3FRG01END', 'contient_element', '04b_J2_Apps_N3_Exp_Forge', 'web/src/app/forge/forge-chub.page.ts', 'RJSF-DE-03')`,
    [proj],
  );

  const { rows: [effStd] } = await client.query(
    `SELECT * FROM ${q(sch2iam)}."2M_EXT_1_contrats_resolus" WHERE id_projet = $1 AND id_2iam = 'N3FRG01END'`,
    [proj],
  );
  assert.equal(effStd.est_exception, false);
  assert.equal(effStd.est_conforme_contrat, true);
  assert.equal(effStd.proprietes_effectives.incidence_back, false);
  assert.equal(effStd.proprietes_effectives.renvoie_page_arrivee, true);

  // 3. Codage par Exception : rejet dérive silencieuse, rejet sans motif, rejet clé non surchargeable, acceptation motivée
  await assert.rejects(
    () => client.query(
      `INSERT INTO ${q(sch2iam)}."2M_elements_detail"
         (id_projet, id_2iam, espace_2iam, trigramme, type_element, localisation_archi, attribut_attache, proprietes_element)
       VALUES ($1, 'N3FRG102ANDSAVE_CHUB', 'N3', 'FRG', 'bouton_action_back', 'N3/front/ecran_metier', 'SAVE_CHUB',
         '{"id_page_arrivee":"N3FRG21END","id_back_actionne":"N2CHB01END","demande_chub":"CHUB.DEV.CHUB.SAUVER","confirmation_requise":true}'::jsonb)`,
      [proj],
    ),
    /dérive silencieuse interdite/,
  );

  await assert.rejects(
    () => client.query(
      `INSERT INTO ${q(sch2iam)}."2M_elements_detail"
         (id_projet, id_2iam, espace_2iam, trigramme, type_element, localisation_archi, attribut_attache, proprietes_element, exceptions_acceptees, motif_exceptions)
       VALUES ($1, 'N3FRG102ANDSAVE_CHUB', 'N3', 'FRG', 'bouton_action_back', 'N3/front/ecran_metier', 'SAVE_CHUB',
         '{"id_page_arrivee":"N3FRG21END","id_back_actionne":"N2CHB01END","demande_chub":"CHUB.DEV.CHUB.SAUVER"}'::jsonb,
         '{"confirmation_requise":true}'::jsonb, '')`,
      [proj],
    ),
    /2M_EXCEPTION_SANS_MOTIF|motif_exceptions|2M_CHK_exception_motivee/,
  );

  await assert.rejects(
    () => client.query(
      `INSERT INTO ${q(sch2iam)}."2M_elements_detail"
         (id_projet, id_2iam, espace_2iam, trigramme, type_element, localisation_archi, attribut_attache, proprietes_element, exceptions_acceptees, motif_exceptions)
       VALUES ($1, 'N3FRG102ANDSAVE_CHUB', 'N3', 'FRG', 'bouton_action_back', 'N3/front/ecran_metier', 'SAVE_CHUB',
         '{"id_page_arrivee":"N3FRG21END","id_back_actionne":"N2CHB01END","demande_chub":"CHUB.DEV.CHUB.SAUVER"}'::jsonb,
         '{"incidence_back":false}'::jsonb, 'ADR-099 tentative interdite de couper incidence_back')`,
      [proj],
    ),
    /2M_EXCEPTION_INTERDITE|non surchargeable/,
  );

  await client.query(
    `INSERT INTO ${q(sch2iam)}."2M_elements_detail"
       (id_projet, id_2iam, espace_2iam, trigramme, type_element, localisation_archi, attribut_attache, proprietes_element, exceptions_acceptees, motif_exceptions)
     VALUES ($1, 'N3FRG102ANDSAVE_CHUB', 'N3', 'FRG', 'bouton_action_back', 'N3/front/ecran_metier', 'SAVE_CHUB',
       '{"id_page_arrivee":"N3FRG21END","id_back_actionne":"N2CHB01END","demande_chub":"CHUB.DEV.CHUB.SAUVER"}'::jsonb,
       '{"confirmation_requise":true}'::jsonb,
       'ADR-CHUB-01 : sauvegarde topologie multi-instances sensible, confirmation explicite exigée.')`,
    [proj],
  );
  await client.query(
    `INSERT INTO ${q(sch2iam)}."2M_mapping_pivots"
       (id_projet, cle_pivot, id_2iam, relation_type, onglet_xlsx, fichier_source, doc_archi_ref)
     VALUES ($1, 'PF-J2A-0042', 'N3FRG102ANDSAVE_CHUB', 'pilote_action', '04b_J2_Apps_N3_Exp_Forge', 'web/src/app/forge/forge-chub.page.ts', 'RJSF-DE-03')`,
    [proj],
  );

  // 4. Boucle 360° (`2M_EXT_3_graphe_360`) + Projection O(1) (`2M_EXT_6_projection_o1`) + `verifierMoteurExploitation` = 0 anomalie
  const { rows: g360 } = await client.query(
    `SELECT * FROM ${q(sch2iam)}."2M_EXT_3_graphe_360" WHERE id_projet = $1 AND cle_pivot = 'PF-J2A-0042' ORDER BY seq_code`,
    [proj],
  );
  assert.equal(g360.length, 2);
  assert.equal(g360[1].est_exception, true);
  assert.equal(g360[1].est_conforme_contrat, true);
  assert.equal(g360[1].proprietes_effectives.confirmation_requise, true);

  const { rows: [projO1] } = await client.query(
    `SELECT * FROM ${q(sch2iam)}."2M_EXT_6_projection_o1"($1, current_date)`,
    [proj],
  );
  assert.equal(projO1.nb_actifs, 2);
  assert.equal(Number(projO1.checksum_seq), 3);
  assert.equal(projO1.nb_anomalies_structurelles, 0);

  const verifFin = await verifierMoteurExploitation(client, suffixe);
  assert.equal(verifFin.anomalies, 0);
  assert.equal(verifFin.moteur2iam.pivotsActifs, 1);
  assert.equal(verifFin.moteur2iam.elementsActifs, 2);
  assert.equal(verifFin.moteur2iam.mappingsValides, 2);
  assert.equal(verifFin.moteur2iam.elementsAvecException, 1);
  assert.equal(verifFin.moteur2iam.anomalies, 0);
});
