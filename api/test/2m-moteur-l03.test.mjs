// Essais réels PG 17 — Lot L03 : Socle Données Normatif `2M_*` en schéma `"2IAM"`, Indirection `0..N` non recyclable,
// Couple `id2IAM / numSeq`, Contrats de facto & Codage par Exception, Pistons DAG étages 1..2, Lecture 2-RTT & Checksum `Σ(seq)`.
// Importe EXCLUSIVEMENT `2m_moteur/2m_shell/2m_shell.mjs` (Règle 8) · Toutes connexions PG avec `-c search_path=` vide.
import assert from 'node:assert/strict';
import { randomBytes } from 'node:crypto';
import test from 'node:test';
import pg from 'pg';

import {
  _2M_SENTINEL_ID,
  _2m_assemble,
  _2m_checksumSeq,
  _2m_createEngine,
  _2m_decodeSeqPart,
  _2m_encodeSeqPart,
  _2m_formatId2iam,
  _2m_install,
  _2m_isValidId2iam,
  _2m_parseCouple,
  _2m_parseId2iam,
  _2m_uninstall,
} from '../../2m_moteur/2m_shell/2m_shell.mjs';

const PG_URL = process.env.SOCLE_PG_URL_ESSAIS || 'postgresql://localhost:5432/socle_test';

function ouvrirBaseL03(t, tag = 'l03') {
  const schema = `2IAM_${tag}_${randomBytes(4).toString('hex')}`;
  const pool = new pg.Pool({ connectionString: PG_URL, max: 12, options: '-c search_path=' });
  t.after(async () => {
    try {
      await pool.query(`DROP SCHEMA IF EXISTS "${schema}" CASCADE`);
    } finally {
      await pool.end();
    }
  });
  return { schema, pool };
}

async function installerMoteur(pool, schema) {
  const assembly = _2m_assemble({ locale: 'fr' });
  const c = await pool.connect();
  try {
    await _2m_install(c, { assembly, schema, sensors: true });
  } finally {
    c.release();
  }
  return { assembly, moteur: _2m_createEngine({ assembly, pool, schema, today: () => '2026-12-29' }) };
}

// =================================================================================================
// 1. CODEC PUR JS & PARITÉ STRICTE JS ≡ SQL (`2M_FUNC_valider_id_2iam`, `2M_FUNC_checksum_seq`)
// =================================================================================================
test('L03 · Codec pur JS (grammaire auto-délimitée, couples, Σ(seq)) & parité stricte JS ≡ SQL sur PG 17', async (t) => {
  // Bornes de la séquence auto-délimitée.
  assert.equal(_2m_encodeSeqPart(0), '01');
  assert.equal(_2m_encodeSeqPart(9), '91');
  assert.equal(_2m_encodeSeqPart(10), '102');
  assert.equal(_2m_encodeSeqPart(99), '992');
  assert.equal(_2m_encodeSeqPart(100), '1003');
  assert.equal(_2m_encodeSeqPart(999), '9993');
  assert.equal(_2m_encodeSeqPart(999_999_999), '9999999999');

  assert.deepEqual(_2m_decodeSeqPart('01'), { valeur: 0, chiffres: 1, brut: '01' });
  assert.deepEqual(_2m_decodeSeqPart('152'), { valeur: 15, chiffres: 2, brut: '152' });
  assert.deepEqual(_2m_decodeSeqPart('1003'), { valeur: 100, chiffres: 3, brut: '1003' });
  assert.equal(_2m_decodeSeqPart('012'), null); // zéro en tête interdit pour d >= 2
  assert.equal(_2m_decodeSeqPart('1002'), null); // longueur 4 != d+1 (3)
  assert.equal(_2m_decodeSeqPart('00'), null); // d = 0 interdit

  assert.equal(_2m_formatId2iam({ espace: 'N3', trigramme: 'FRG', sequence: 0 }), 'N3FRG01END');
  assert.equal(_2m_formatId2iam({ espace: 'N2', trigramme: 'FAP', sequence: 15, attribut: 'BACK_CREER' }), 'N2FAP152ANDBACK_CREER');

  const p1 = _2m_parseId2iam('N3FRG152ANDACT_SIMULER_APP');
  assert.deepEqual(p1, {
    id: 'N3FRG152ANDACT_SIMULER_APP',
    espace: 'N3',
    trigramme: 'FRG',
    sequence: 15,
    chiffres: 2,
    sequenceBrute: '152',
    terminateur: 'AND',
    attribut: 'ACT_SIMULER_APP',
  });

  // Couples `id2IAM / numSeq` + sentinelle 0.
  const cSent = _2m_parseCouple(`${_2M_SENTINEL_ID} / 0`);
  assert.equal(cSent.estSentinelle, true);
  assert.equal(cSent.seqCode, 0);
  assert.equal(_2m_parseCouple('N3FRG01END / 0'), null);
  assert.equal(_2m_parseCouple(`${_2M_SENTINEL_ID} / 1`), null);
  const cLive = _2m_parseCouple('N3FRG01END / 42');
  assert.equal(cLive.seqCode, 42);
  assert.equal(cLive.parsed.sequence, 0);

  // Vérification de parité 100 % entre `_2m_isValidId2iam` JS et `"2M_FUNC_valider_id_2iam"` PG 17 !
  const { schema, pool } = ouvrirBaseL03(t, 'l03_codec');
  await installerMoteur(pool, schema);

  const echantillon = [
    ['N3FRG01END', true],
    ['N2VCI342END', true],
    ['N2FAP01ANDBACK_VUE_GLOBALE', true],
    ['N3FRG152ANDACT_SIMULER_APP', true],
    ['N3BDG1003ANDCHAMP_MONTANT', true],
    ['N3FRG012END', false],       // zéro en tête pour d=2
    ['N3FRG1002END', false],      // longueur incohérente avec dernier chiffre
    ['N3FRG00END', false],        // d=0
    ['N3FRG01END_TROP', false],   // texte après END
    ['N3FRG01AND', false],        // AND sans attribut
    ['N3FRG01ANDbad-attr', false],// tiret interdit dans attribut
    ['n3FRG01END', false],        // minuscules dans espace
    ['N3FR01END', false],         // trigramme trop court
  ];

  for (const [id, attendu] of echantillon) {
    assert.equal(_2m_isValidId2iam(id), attendu, `JS divergence sur ${id}`);
    const { rows: [r] } = await pool.query(`SELECT "${schema}"."2M_FUNC_valider_id_2iam"($1) AS ok`, [id]);
    assert.equal(r.ok, attendu, `SQL divergence sur ${id}`);
  }
});

// =================================================================================================
// 2. INDIRECTION `0..N`, SENTINELLE `0`, TOMBSTONE NON RECYCLABLE, MULTI-PROJETS & `Σ(seq)`
// =================================================================================================
test('L03 · Indirection 0..N, sentinelle 0 immuable, tombstone non recyclable, isolation multi-projets & restauration seqImpose', async (t) => {
  const { schema, pool } = ouvrirBaseL03(t, 'l03_seq');
  const { moteur } = await installerMoteur(pool, schema);
  const ctx = { scopeId: 'admin-l03' };

  // 1. Création de 2 projets hôtes indépendants via le levier `POST /mapping/projets`.
  const pA = await moteur.services.handle(ctx, {
    method: 'POST',
    path: '/mapping/projets',
    body: { idProjet: 'proj-alpha', nomProjet: 'Application Alpha', description: 'Projet test A' },
  });
  assert.equal(pA.cree, true);
  assert.equal(pA.prochainSeq, 1);

  const pB = await moteur.services.handle(ctx, {
    method: 'POST',
    path: '/mapping/projets',
    body: { idProjet: 'proj-beta', nomProjet: 'Application Beta' },
  });
  assert.equal(pB.cree, true);

  // Sentinelle 0 présente sur chaque projet ; checksum vide paritaire JS ≡ SQL.
  const seqsInitA = await moteur.mapping.listerSequences(ctx, 'proj-alpha');
  assert.equal(seqsInitA.length, 1);
  assert.equal(seqsInitA[0].seqCode, 0);
  assert.equal(seqsInitA[0].id2iam, _2M_SENTINEL_ID);
  assert.equal(seqsInitA[0].estSentinelle, true);

  const chkVide = await moteur.services.handle(ctx, { method: 'GET', path: '/mapping/projets/proj-alpha/checksum' });
  assert.equal(chkVide.nbActifs, 0);
  assert.equal(chkVide.sommeSeq, 0);
  assert.equal(chkVide.checksumSha256, _2m_checksumSeq([]).checksumSha256);

  // 2. Allocations séquentielles + idempotence stricte (zéro trou si ré-alloué).
  const a1 = await moteur.services.handle(ctx, {
    method: 'POST',
    path: '/mapping/projets/proj-alpha/sequences',
    body: { id2iam: 'N3ALP01ANDBTN_SAUVER', fichierSource: 'web/alpha/page.html' },
  });
  assert.equal(a1.seqCode, 1);
  assert.equal(a1.cree, true);

  const a1Bis = await moteur.services.handle(ctx, {
    method: 'POST',
    path: '/mapping/projets/proj-alpha/sequences',
    body: { id2iam: 'N3ALP01ANDBTN_SAUVER', fichierSource: 'web/alpha/page.html' },
  });
  assert.equal(a1Bis.seqCode, 1);
  assert.equal(a1Bis.cree, false);

  const a2 = await moteur.services.handle(ctx, {
    method: 'POST',
    path: '/mapping/projets/proj-alpha/sequences',
    body: { id2iam: 'N3ALP11ANDINP_NOM', fichierSource: 'web/alpha/page.html' },
  });
  assert.equal(a2.seqCode, 2);

  // Projet B démarre aussi strictement à 1 (aucun partage de compteur inter-projets !).
  const b1 = await moteur.services.handle(ctx, {
    method: 'POST',
    path: '/mapping/projets/proj-beta/sequences',
    body: { id2iam: 'N3ALP01ANDBTN_SAUVER', fichierSource: 'web/beta/page.html' },
  });
  assert.equal(b1.seqCode, 1);

  // 3. Archivage tombstone de la séquence 2 : JAMAIS recyclée, JAMAIS supprimable, JAMAIS réactivable !
  const arch = await moteur.services.handle(ctx, {
    method: 'POST',
    path: '/mapping/projets/proj-alpha/sequences/2/archiver',
  });
  assert.equal(arch.statut, 'archive');
  assert.ok(arch.archiveLe);

  const a3 = await moteur.services.handle(ctx, {
    method: 'POST',
    path: '/mapping/projets/proj-alpha/sequences',
    body: { id2iam: 'N3ALP21END', fichierSource: 'web/alpha/ecran.html' },
  });
  assert.equal(a3.seqCode, 3); // 2 jamais recyclé !

  // Protection sentinelle 0 & tombstone jusqu'au niveau SQL brut !
  await assert.rejects(
    () => moteur.services.handle(ctx, { method: 'POST', path: '/mapping/projets/proj-alpha/sequences/0/archiver' }),
    (e) => e.code === 'FORBIDDEN_BY_RULE' && e.status === 422,
  );
  await assert.rejects(
    () => pool.query(`DELETE FROM "${schema}"."2M_seq_mapping" WHERE id_projet = 'proj-alpha' AND seq_code = 2`),
    /2M_TOMBSTONE/,
  );
  await assert.rejects(
    () => pool.query(`UPDATE "${schema}"."2M_seq_mapping" SET statut = 'actif', archive_le = NULL WHERE id_projet = 'proj-alpha' AND seq_code = 2`),
    /2M_TOMBSTONE/,
  );
  await assert.rejects(
    () => pool.query(`UPDATE "${schema}"."2M_seq_mapping" SET id_2iam = 'HACK' WHERE id_projet = 'proj-alpha' AND seq_code = 0`),
    /2M_SENTINELLE/,
  );

  // 4. Restauration par `seqImpose` (socle du lockfile L04) & refus de réaffectation.
  const a10 = await moteur.mapping.allouerSeq(ctx, 'proj-alpha', { id2iam: 'N3ALP91END', seqImpose: 10 });
  assert.equal(a10.seqCode, 10);
  const a11 = await moteur.mapping.allouerSeq(ctx, 'proj-alpha', { id2iam: 'N3ALP102END' });
  assert.equal(a11.seqCode, 11); // `prochain_seq` a sauté proprement à 11 !
  await assert.rejects(
    () => moteur.mapping.allouerSeq(ctx, 'proj-alpha', { id2iam: 'N3ALP91END', seqImpose: 99 }),
    (e) => e.code === 'FORBIDDEN_BY_RULE' && e.status === 422,
  );

  // 5. Checksum d'invariance `Σ(seq)` sur `proj-alpha` : actifs = {1, 3, 10, 11} → somme = 25, 1 archive (2).
  const chkSql = await moteur.services.handle(ctx, { method: 'GET', path: '/mapping/projets/proj-alpha/checksum' });
  const chkJs = _2m_checksumSeq([1, 3, 10, 11]);
  assert.equal(chkSql.nbActifs, 4);
  assert.equal(chkSql.nbArchives, 1);
  assert.equal(chkSql.sommeSeq, 25);
  assert.equal(chkSql.minSeq, 1);
  assert.equal(chkSql.maxSeq, 11);
  assert.equal(chkSql.checksumSha256, chkJs.checksumSha256);
});

// =================================================================================================
// 3. CODAGE PAR EXCEPTION & CONTRATS STRICTS DE FACTO (TRIGGER `2M_TRIG_BEF_valider_detail`)
// =================================================================================================
test('L03 · Contrats de facto & Codage par Exception : rejet dérive silencieuse, motif obligatoire, clés surchargeables & conformité', async (t) => {
  const { schema, pool } = ouvrirBaseL03(t, 'l03_ctr');
  const { moteur } = await installerMoteur(pool, schema);
  const ctx = { scopeId: 'admin-l03' };

  await moteur.mapping.creerProjet(ctx, { idProjet: 'proj-ctr', nomProjet: 'Projet Contrats' });

  // Les 19 types canoniques neutres + 19 contrats de base GLOBAL v0.1 sont amorcés dès l'installation.
  const types = await moteur.mapping.listerTypesElements();
  assert.equal(types.length, 19);
  assert.ok(types.some((t) => t.type_element === 'table_stockage'));
  assert.ok(types.some((t) => t.type_element === 'routine_calcul'));
  const { rows: baseCtrs } = await pool.query(`SELECT id_contrat FROM "${schema}"."2M_contrats_proprietes" WHERE version_contrat = '0.1'`);
  assert.equal(baseCtrs.length, 19);

  // 2 contrats pour `bouton_action_back` : un fallback GLOBAL et un spécifique `N3/ecran_pilote`.
  await moteur.mapping.creerContrat(ctx, {
    idContrat: 'CTR_bouton_GLOBAL_v1',
    typeElement: 'bouton_action_back',
    localisationArchi: 'GLOBAL',
    proprietesDefacto: { incidence_back: true, journalise: true, confirmation_requise: false },
    clesObligatoires: ['label', 'cible_service', 'incidence_back'],
    clesSurchargeables: ['confirmation_requise'],
  });
  await moteur.mapping.creerContrat(ctx, {
    idContrat: 'CTR_bouton_PILOTE_v1',
    typeElement: 'bouton_action_back',
    localisationArchi: 'N3/ecran_pilote',
    proprietesDefacto: { incidence_back: true, journalise: true, confirmation_requise: false, idempotent: true },
    clesObligatoires: ['label', 'cible_service', 'incidence_back', 'idempotent'],
    clesSurchargeables: ['confirmation_requise'],
  });

  // 1. Rejet dérive silencieuse sur propriété de facto (`confirmation_requise: true` glissée dans `proprietesElement`).
  await assert.rejects(
    () => moteur.mapping.enregistrerElement(ctx, 'proj-ctr', {
      id2iam: 'N3PLT01ANDBTN_SUPPR',
      typeElement: 'bouton_action_back',
      localisationArchi: 'N3/ecran_pilote',
      proprietesElement: { label: 'Supprimer', cible_service: '/api/suppr', confirmation_requise: true },
    }),
    (e) => e.code === 'FORBIDDEN_BY_RULE' && e.status === 422 && /2M_DERIVE/.test(e.details.reason),
  );

  // 2. Rejet codage par exception sans motif >= 8 caractères.
  await assert.rejects(
    () => moteur.mapping.enregistrerElement(ctx, 'proj-ctr', {
      id2iam: 'N3PLT01ANDBTN_SUPPR',
      typeElement: 'bouton_action_back',
      localisationArchi: 'N3/ecran_pilote',
      proprietesElement: { label: 'Supprimer', cible_service: '/api/suppr' },
      exceptionsAcceptees: { confirmation_requise: true },
      motifExceptions: 'court',
    }),
    (e) => (e.code === 'FORBIDDEN_BY_RULE' || e.code === 'VALIDATION'),
  );

  // 3. Rejet exception sur clé NON surchargeable (`incidence_back`).
  await assert.rejects(
    () => moteur.mapping.enregistrerElement(ctx, 'proj-ctr', {
      id2iam: 'N3PLT01ANDBTN_SUPPR',
      typeElement: 'bouton_action_back',
      localisationArchi: 'N3/ecran_pilote',
      proprietesElement: { label: 'Supprimer', cible_service: '/api/suppr' },
      exceptionsAcceptees: { incidence_back: false },
      motifExceptions: 'Tentative interdite de désactiver incidence_back',
    }),
    (e) => e.code === 'FORBIDDEN_BY_RULE' && e.status === 422 && /2M_EXCEPTION_INTERDITE/.test(e.details.reason),
  );

  // 4. Rejet espace interdit (`N2` pour un type `ecran` réservé à `N3`) et attribut incohérent avec `AND`.
  await assert.rejects(
    () => moteur.mapping.enregistrerElement(ctx, 'proj-ctr', {
      id2iam: 'N2PLT01END',
      typeElement: 'ecran',
      localisationArchi: 'N3/ecran_pilote',
    }),
    (e) => e.code === 'FORBIDDEN_BY_RULE' && /2M_ESPACE_INTERDIT/.test(e.details.reason),
  );
  await assert.rejects(
    () => moteur.mapping.enregistrerElement(ctx, 'proj-ctr', {
      id2iam: 'N3PLT01ANDBTN_SUPPR',
      typeElement: 'bouton_action_back',
      localisationArchi: 'N3/ecran_pilote',
      attributAttache: 'AUTRE_ATTRIBUT',
    }),
    (e) => e.code === 'VALIDATION' && /2M_ATTRIBUT_INCOHERENT/.test(e.details.reason),
  );

  // 5. Acceptation d'une exception motivée sur clé surchargeable (`confirmation_requise: true`) + résolution auto du contrat spécifique !
  const el = await moteur.mapping.enregistrerElement(ctx, 'proj-ctr', {
    id2iam: 'N3PLT01ANDBTN_SUPPR',
    typeElement: 'bouton_action_back',
    localisationArchi: 'N3/ecran_pilote',
    proprietesElement: { label: 'Supprimer', cible_service: '/api/suppr' },
    exceptionsAcceptees: { confirmation_requise: true },
    motifExceptions: 'Suppression irréversible exigeant une confirmation explicite',
    allouerSeq: true,
    fichierSource: 'web/pilote/ecran.html',
  });
  assert.equal(el.id_contrat, 'CTR_bouton_PILOTE_v1');
  assert.equal(el.attribut_attache, 'BTN_SUPPR');
  assert.equal(el.seq_code, 1);

  // 6. Élément incomplet (clé obligatoire `cible_service` absente) → détecté `est_conforme_contrat = false` dans `2M_EXT_1_contrats_resolus` !
  await moteur.mapping.enregistrerElement(ctx, 'proj-ctr', {
    id2iam: 'N3PLT11ANDBTN_INCOMPLET',
    typeElement: 'bouton_action_back',
    localisationArchi: 'N3/autre_ecran', // retombe sur CTR_bouton_GLOBAL_v1
    proprietesElement: { label: 'Sans cible' },
    allouerSeq: true,
  });

  const resoluOk = await moteur.mapping.resoudreElement(ctx, 'proj-ctr', 1);
  assert.equal(resoluOk.detail.estException, true);
  assert.equal(resoluOk.detail.estConformeContrat, true);
  assert.equal(resoluOk.detail.proprietesEffectives.confirmation_requise, true);
  assert.equal(resoluOk.detail.proprietesEffectives.idempotent, true);

  const resoluKo = await moteur.mapping.resoudreElement(ctx, 'proj-ctr', 2);
  assert.equal(resoluKo.detail.idContrat, 'CTR_bouton_GLOBAL_v1');
  assert.equal(resoluKo.detail.estConformeContrat, false);
  assert.deepEqual(resoluKo.detail.clesObligatoiresManquantes, ['cible_service']);
});

// =================================================================================================
// 4. BOUCLE PIVOT ↔ ID 2IAM ↔ NUMSEQ, LOOKUP DIRECT & LECTURE 2-RTT + EMPREINTES + CAPTEURS AUTO
// =================================================================================================
test('L03 · Boucle 1:N Pivot ↔ ID 2IAM ↔ numSeq, lookup direct par id_2iam OU numSeq & lecture 2-RTT invalidée par capteurs auto', async (t) => {
  const { schema, pool } = ouvrirBaseL03(t, 'l03_2rtt');
  const { moteur } = await installerMoteur(pool, schema);
  const ctx = { scopeId: 'admin-l03' };

  await moteur.mapping.creerProjet(ctx, { idProjet: 'proj-3d', nomProjet: 'Projet 3D' });
  await moteur.mapping.creerContrat(ctx, {
    idContrat: 'CTR_ecran_GLOBAL_v1',
    typeElement: 'ecran',
    localisationArchi: 'GLOBAL',
    proprietesDefacto: { expose_etat: true },
    clesObligatoires: ['route', 'expose_etat'],
    clesSurchargeables: ['expose_etat'],
  });

  await moteur.mapping.enregistrerPivot(ctx, 'proj-3d', {
    clePivot: 'PF-UI-0001',
    codeElement: 'UI01',
    ongletXlsx: 'Interface_Pilote',
    nature: 'composant',
    nomObjet: 'EcranPilotage',
    fichierSource: 'web/pilotage.html',
    docArchiRef: 'DOC-ARCHI#4.1',
  });

  await moteur.mapping.enregistrerElement(ctx, 'proj-3d', {
    id2iam: 'N3PIL01END',
    typeElement: 'ecran',
    localisationArchi: 'GLOBAL',
    proprietesElement: { route: '/pilotage' },
    allouerSeq: true,
    fichierSource: 'web/pilotage.html',
  });
  await moteur.mapping.enregistrerElement(ctx, 'proj-3d', {
    id2iam: 'N3PIL11ANDBTN_FILTRER',
    typeElement: 'bouton_navigation',
    localisationArchi: 'GLOBAL',
    proprietesElement: { cible: '/pilotage?filtre=1' },
    allouerSeq: true,
    fichierSource: 'web/pilotage.html',
  });
  // Élément sans séquence allouée (détail enregistré avant allocation).
  await moteur.mapping.enregistrerElement(ctx, 'proj-3d', {
    id2iam: 'N2SVC01ANDLIRE_ETAT',
    typeElement: 'service_metier',
    localisationArchi: 'GLOBAL',
    allouerSeq: false,
  });

  await moteur.mapping.lierPivotElement(ctx, 'proj-3d', {
    clePivot: 'PF-UI-0001',
    id2iam: 'N3PIL01END',
    ongletXlsx: 'Interface_Pilote',
    fichierSource: 'web/pilotage.html',
  });
  await moteur.mapping.lierPivotElement(ctx, 'proj-3d', {
    clePivot: 'PF-UI-0001',
    id2iam: 'N3PIL11ANDBTN_FILTRER',
    ongletXlsx: 'Interface_Pilote',
    fichierSource: 'web/pilotage.html',
  });

  // 1. Lookup direct indifféremment par `numSeq` (`1`) OU par `id_2iam` (`N3PIL01END`) + sentinelle `0` + sans séquence.
  const parSeq = await moteur.services.handle(ctx, { method: 'GET', path: '/mapping/projets/proj-3d/resoudre/1' });
  const parId = await moteur.services.handle(ctx, { method: 'GET', path: '/mapping/projets/proj-3d/resoudre/N3PIL01END' });
  assert.equal(parSeq.modeRecherche, 'seq_code');
  assert.equal(parId.modeRecherche, 'id_2iam');
  assert.equal(parSeq.id2iam, parId.id2iam);
  assert.equal(parSeq.seqCode, parId.seqCode);
  assert.deepEqual(parSeq.detail, parId.detail);

  const sent = await moteur.services.handle(ctx, { method: 'GET', path: '/mapping/projets/proj-3d/resoudre/0' });
  assert.equal(sent.estSentinelle, true);
  assert.equal(sent.id2iam, _2M_SENTINEL_ID);

  const sansSeq = await moteur.services.handle(ctx, { method: 'GET', path: '/mapping/projets/proj-3d/resoudre/N2SVC01ANDLIRE_ETAT' });
  assert.equal(sansSeq.statutSeq, 'non_alloue');
  assert.equal(sansSeq.seqCode, null);

  // 2. Lecture 2-RTT `GET /mapping/projets/proj-3d/elements` → stocke l'empreinte dans `2M_empreintes` !
  const liste1 = await moteur.services.handle(ctx, { method: 'GET', path: '/mapping/projets/proj-3d/elements' });
  assert.equal(liste1.length, 3);
  assert.equal(liste1[0].id_2iam, 'N3PIL01END');
  assert.equal(liste1[0].seq_code, 1);
  assert.equal(liste1[0].couple_lisible, 'N3PIL01END / 1');
  assert.deepEqual(liste1[0].cles_pivots, ['PF-UI-0001']);
  assert.equal(liste1[0].est_conforme_contrat, true);
  assert.equal(liste1[2].statut_seq, 'non_alloue');

  const { rows: [emp1] } = await pool.query(
    `SELECT fingerprint, rows FROM "${schema}"."2M_empreintes" WHERE procedure = '2M_PROC_elementsComplets' AND scope_id = 'proj-3d'`,
  );
  assert.equal(emp1.rows, 3);

  // 3. Modification en base d'un contrat + allocation de la séquence pour `N2SVC01ANDLIRE_ETAT` :
  //    les capteurs auto `2M_PROC_surveiller_tables` incrémentent `2M_versions` → empreinte invalidée automatiquement !
  await moteur.mapping.allouerSeq(ctx, 'proj-3d', { id2iam: 'N2SVC01ANDLIRE_ETAT', fichierSource: 'api/svc.mjs' });
  await moteur.mapping.creerContrat(ctx, {
    idContrat: 'CTR_ecran_GLOBAL_v1',
    typeElement: 'ecran',
    localisationArchi: 'GLOBAL',
    proprietesDefacto: { expose_etat: true, cadre_norme: 'v2' },
    clesObligatoires: ['route', 'expose_etat', 'cadre_norme'],
    clesSurchargeables: ['expose_etat'],
  });

  const liste2 = await moteur.services.handle(ctx, { method: 'GET', path: '/mapping/projets/proj-3d/elements' });
  const svc = liste2.find((r) => r.id_2iam === 'N2SVC01ANDLIRE_ETAT');
  const ecran = liste2.find((r) => r.id_2iam === 'N3PIL01END');
  assert.equal(svc.seq_code, 3);
  assert.equal(svc.statut_seq, 'actif');
  assert.equal(ecran.proprietes_effectives.cadre_norme, 'v2');

  const { rows: [emp2] } = await pool.query(
    `SELECT fingerprint FROM "${schema}"."2M_empreintes" WHERE procedure = '2M_PROC_elementsComplets' AND scope_id = 'proj-3d'`,
  );
  assert.notEqual(emp2.fingerprint, emp1.fingerprint);

  // Filtre query `espace=N2`.
  const seulementN2 = await moteur.services.handle(ctx, {
    method: 'GET',
    path: '/mapping/projets/proj-3d/elements',
    query: { espace: 'N2' },
  });
  assert.equal(seulementN2.length, 1);
  assert.equal(seulementN2[0].id_2iam, 'N2SVC01ANDLIRE_ETAT');
});

// =================================================================================================
// 5. STRESS CONCURRENCE : 40 ALLOCATIONS PARALLÈLES SUR A (DONT 10 DOUBLONS) + 20 SUR B
// =================================================================================================
test('L03 · Stress concurrence : 40 allocations parallèles sur projet A (10 doublons) + 20 sur projet B sans collision ni trou', async (t) => {
  const { schema, pool } = ouvrirBaseL03(t, 'l03_stress');
  const { moteur } = await installerMoteur(pool, schema);
  const ctx = { scopeId: 'stress' };

  await Promise.all([
    moteur.mapping.creerProjet(ctx, { idProjet: 'stress-a', nomProjet: 'Stress A' }),
    moteur.mapping.creerProjet(ctx, { idProjet: 'stress-b', nomProjet: 'Stress B' }),
  ]);

  const idsA = Array.from({ length: 30 }, (_, i) => _2m_formatId2iam({ espace: 'N3', trigramme: 'STA', sequence: i, attribut: `EL_${i}` }));
  const requetesA = [...idsA, ...idsA.slice(0, 10)]; // 40 appels dont 10 doublons simultanés !
  const idsB = Array.from({ length: 20 }, (_, i) => _2m_formatId2iam({ espace: 'N2', trigramme: 'STB', sequence: i, attribut: `SV_${i}` }));

  const [resA, resB] = await Promise.all([
    Promise.all(requetesA.map((id2iam) => moteur.mapping.allouerSeq(ctx, 'stress-a', { id2iam }))),
    Promise.all(idsB.map((id2iam) => moteur.mapping.allouerSeq(ctx, 'stress-b', { id2iam }))),
  ]);

  assert.equal(resA.length, 40);
  assert.equal(resB.length, 20);
  assert.equal(resA.filter((r) => r.cree).length, 30);
  assert.equal(resB.filter((r) => r.cree).length, 20);

  const [chkA, chkB] = await Promise.all([
    moteur.mapping.checksumSeq(ctx, 'stress-a'),
    moteur.mapping.checksumSeq(ctx, 'stress-b'),
  ]);
  const seq1a30 = Array.from({ length: 30 }, (_, i) => i + 1);
  const seq1a20 = Array.from({ length: 20 }, (_, i) => i + 1);
  assert.equal(chkA.nbActifs, 30);
  assert.equal(chkA.sommeSeq, 465);
  assert.equal(chkA.checksumSha256, _2m_checksumSeq(seq1a30).checksumSha256);
  assert.equal(chkB.nbActifs, 20);
  assert.equal(chkB.sommeSeq, 210);
  assert.equal(chkB.checksumSha256, _2m_checksumSeq(seq1a20).checksumSha256);
});

// =================================================================================================
// 6. INTÉGRITÉ `2M_VIEW_integrite = 0` (TRIGGERS INCLUS), UPGRADE NON DESTRUCTIF & RETRAIT PROPRE
// =================================================================================================
test('L03 · Intégrité 0 anomalie (triggers BEF enregistrés), upgrade forcé sans perte de données & retrait complet sans CASCADE', async (t) => {
  const { schema, pool } = ouvrirBaseL03(t, 'l03_life');
  const { assembly, moteur } = await installerMoteur(pool, schema);
  const ctx = { scopeId: 'ops' };

  // 1. Les 2 triggers de gouvernance L03 sont inscrits dans `2M_objets` et `GET /inspect` = 0 anomalie.
  const { rows: trigsInscrits } = await pool.query(
    `SELECT name FROM "${schema}"."2M_objets" WHERE kind = 'trigger' AND name LIKE '2M_TRIG_BEF_%' ORDER BY name`,
  );
  assert.deepEqual(trigsInscrits.map((r) => r.name), ['2M_TRIG_BEF_proteger_seq', '2M_TRIG_BEF_valider_detail']);
  const insp1 = await moteur.services.handle(ctx, { method: 'GET', path: '/inspect' });
  assert.equal(insp1.ok, true);
  assert.deepEqual(insp1.objects, []);

  // 2. Peuplement de données puis réinstallation forcée (simulation upgrade de version moteur).
  await moteur.mapping.creerProjet(ctx, { idProjet: 'proj-up', nomProjet: 'Survie Upgrade' });
  await moteur.mapping.enregistrerElement(ctx, 'proj-up', {
    id2iam: 'N3UPG01END',
    typeElement: 'ecran',
    allouerSeq: true,
  });

  const c = await pool.connect();
  try {
    const up = await _2m_install(c, { assembly, schema, force: true, sensors: true });
    assert.equal(up.changed, true);
  } finally {
    c.release();
  }

  // Données 100 % conservées + gouvernance triggers toujours active + intégrité 0 anomalie !
  const resolu = await moteur.mapping.resoudreElement(ctx, 'proj-up', 1);
  assert.equal(resolu.id2iam, 'N3UPG01END');
  const insp2 = await moteur.services.handle(ctx, { method: 'GET', path: '/inspect' });
  assert.equal(insp2.ok, true);
  assert.deepEqual(insp2.objects, []);

  // 3. Retrait complet sans CASCADE : supprime triggers, vues, pistons, fonctions et les 7 tables persistantes.
  const cEnd = await pool.connect();
  try {
    assert.equal(await _2m_uninstall(cEnd, { schema, data: true }), true);
    const { rows: [ns] } = await cEnd.query('SELECT to_regnamespace($1) IS NOT NULL AS existe', [`"${schema}"`]);
    assert.equal(ns.existe, false);
  } finally {
    cEnd.release();
  }
});
