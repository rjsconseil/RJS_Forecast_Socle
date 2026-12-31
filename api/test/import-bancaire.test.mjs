// Tests complets de l'import bancaire CSV / OFX : analyseur technique, détection de doublons,
// validation JSON Schema déclarative CHUB et exécution atomique idempotente via POST /api/chub/demande.
import assert from 'node:assert/strict';
import test from 'node:test';
import { createServer } from 'node:http';
import { ouvrirBaseEssai } from '../../m_moteur/base-de-donnees/m_test_database.mjs';
import { createSocle } from '../../m_moteur/api/m_index.mjs';
import { createHttpHandler } from '../../m_moteur/api/m_services/m_http.mjs';
import { SOCLE_MODULES } from '../src/modules/index.mjs';
import { analyserImportBancaire, parserCsvBancaire, parserOfxBancaire } from '../src/produit/import-bancaire.mjs';

const CSV_FR = `\uFEFFDate opération;Libellé;Montant;Catégorie
05/12/2026;"Supermarché ""Bio""";-64,90 €;Alimentation
06/12/2026;Virement salaire;+2 450,00;
07/12/2026;Ligne invalide;abc;
`;

const CSV_DEBIT_CREDIT = `Date,Description,Débit,Crédit
2026-12-08,Boulangerie,12.50,
2026-12-09,Remboursement,,35.00
`;

const OFX_1X = `OFXHEADER:100
DATA:OFXSGML
<OFX>
<BANKMSGSRSV1>
<STMTTRNRS>
<STMTRS>
<BANKTRANLIST>
<STMTTRN>
<TRNTYPE>DEBIT
<DTPOSTED>20261204120000
<TRNAMT>-48.30
<FITID>TX-001
<NAME>CARREFOUR CITY
<MEMO>CB 04/12
</STMTTRN>
<STMTTRN>
<TRNTYPE>CREDIT
<DTPOSTED>20261205
<TRNAMT>150.00
<FITID>TX-002
<NAME>PRIME
</STMTTRN>
</BANKTRANLIST>
</STMTRS>
</STMTTRNRS>
</BANKMSGSRSV1>
</OFX>`;

test('import-bancaire · parse CSV français (; + BOM + guillemets + virgule décimale) et Débit/Crédit', () => {
  const fr = parserCsvBancaire(CSV_FR);
  assert.equal(fr.lignes.length, 2);
  assert.equal(fr.erreurs.length, 1);
  assert.deepEqual(
    { date: fr.lignes[0].date, dir: fr.lignes[0].direction, cents: fr.lignes[0].amountCents, label: fr.lignes[0].label },
    { date: '2026-12-05', dir: 'charge', cents: 6490, label: 'Supermarché "Bio"' },
  );
  assert.deepEqual(
    { date: fr.lignes[1].date, dir: fr.lignes[1].direction, cents: fr.lignes[1].amountCents },
    { date: '2026-12-06', dir: 'income', cents: 245000 },
  );

  const dc = parserCsvBancaire(CSV_DEBIT_CREDIT);
  assert.equal(dc.lignes.length, 2);
  assert.equal(dc.lignes[0].direction, 'charge');
  assert.equal(dc.lignes[0].amountCents, 1250);
  assert.equal(dc.lignes[1].direction, 'income');
  assert.equal(dc.lignes[1].amountCents, 3500);
});

test('import-bancaire · parse OFX 1.x SGML et détecte automatiquement le format et les doublons', () => {
  const ofx = parserOfxBancaire(OFX_1X);
  assert.equal(ofx.lignes.length, 2);
  assert.equal(ofx.lignes[0].date, '2026-12-04');
  assert.equal(ofx.lignes[0].amountCents, 4830);
  assert.equal(ofx.lignes[0].fitId, 'TX-001');
  assert.equal(ofx.lignes[1].direction, 'income');

  const analyse = analyserImportBancaire(OFX_1X, [{
    id: 'op-existant',
    status: 'realized',
    date: '2026-12-04',
    realizedDate: '2026-12-04',
    direction: 'charge',
    amountCents: 4830,
    realizedAmountCents: 4830,
    label: 'Carrefour City — CB 04/12',
  }], { postes: [{ ref: 'std:alimentation', label: 'Alimentation' }] });

  assert.equal(analyse.format, 'ofx');
  assert.equal(analyse.totaux.total, 2);
  assert.equal(analyse.totaux.doublons, 1);
  assert.equal(analyse.totaux.nouvelles, 1);
  assert.equal(analyse.lignes[0].estDoublon, true);
  assert.equal(analyse.lignes[0].doublonType, 'exact');
  assert.equal(analyse.lignes[0].doublonOperationId, 'op-existant');
  assert.equal(analyse.lignes[1].estDoublon, false);
});

test('import-bancaire · auto-catégorisation (règle > historique > mot-clé) et doublon flou à ±2 jours + FITID', () => {
  const postes = [
    { ref: 'std:alimentation', label: 'Alimentation', direction: 'charge' },
    { ref: 'std:transport', label: 'Transport', direction: 'charge' },
    { ref: 'std:logement', label: 'Logement', direction: 'charge' },
    { ref: 'std:loisirs', label: 'Loisirs', direction: 'charge' },
    { ref: 'std:divers', label: 'Divers', direction: 'charge' },
    { ref: 'std:salaires', label: 'Salaires', direction: 'income' },
    { ref: 'std:autresRevenus', label: 'Autres revenus', direction: 'income' },
  ];
  const existantes = [
    {
      id: 'op-hist-1',
      status: 'realized',
      date: '2026-11-10',
      realizedDate: '2026-11-10',
      direction: 'charge',
      amountCents: 3200,
      realizedAmountCents: 3200,
      label: 'CLUB ESCALADE NORD',
      standardCostCenter: 'loisirs',
      note: 'Import bancaire (FIT-HIST-9)',
    },
    {
      id: 'op-flou-1',
      status: 'realized',
      date: '2026-12-10',
      realizedDate: '2026-12-10',
      direction: 'charge',
      amountCents: 4590,
      realizedAmountCents: 4590,
      label: 'CB SUPERMARCHE',
      standardCostCenter: 'alimentation',
    },
  ];
  const csv = `Date;Libellé;Montant
2026-12-11;CARREFOUR MARKET PARIS;-45,90
2026-12-12;CLUB ESCALADE NORD;-18,00
2026-12-13;SNCF VOYAGEURS;-79,00
2026-12-14;MAISON SPECIAL;-25,00
2026-12-15;VIREMENT SALAIRE;+2100,00
`;
  const res = analyserImportBancaire(csv, existantes, {
    postes,
    reglesCategorisation: [{ motif: 'maison special', costCenterRef: 'std:logement' }],
  });

  assert.equal(res.lignes.length, 5);
  // 1. Doublon probable à +1 jour (même sens & même montant 45,90 €) + mot-clé Carrefour → std:alimentation
  assert.equal(res.lignes[0].estDoublon, false);
  assert.equal(res.lignes[0].doublonProbable, true);
  assert.equal(res.lignes[0].doublonType, 'flou');
  assert.equal(res.lignes[0].doublonProbableOperationId, 'op-flou-1');
  assert.equal(res.lignes[0].doublonEcartJours, 1);
  assert.equal(res.lignes[0].costCenterRef, 'std:alimentation');
  assert.equal(res.lignes[0].categorieSource, 'mot_cle');

  // 2. Historique appris sur CLUB ESCALADE NORD → std:loisirs
  assert.equal(res.lignes[1].costCenterRef, 'std:loisirs');
  assert.equal(res.lignes[1].categorieSource, 'historique');

  // 3. Mot-clé SNCF → std:transport
  assert.equal(res.lignes[2].costCenterRef, 'std:transport');
  assert.equal(res.lignes[2].categorieSource, 'mot_cle');

  // 4. Règle personnalisée prioritaire → std:logement
  assert.equal(res.lignes[3].costCenterRef, 'std:logement');
  assert.equal(res.lignes[3].categorieSource, 'regle');

  // 5. Revenu salaire → std:salaires
  assert.equal(res.lignes[4].costCenterRef, 'std:salaires');
  assert.equal(res.lignes[4].categorieSource, 'mot_cle');

  assert.equal(res.totaux.doublonsProbables, 1);
  assert.equal(res.totaux.autoCategorisees, 5);

  // Doublon par FITID même si le libellé change
  const ofxFitId = `<OFX><BANKTRANLIST><STMTTRN><DTPOSTED>20261111<TRNAMT>-32.00<FITID>FIT-HIST-9<NAME>AUTRE LIBELLE</STMTTRN></BANKTRANLIST></OFX>`;
  const resFit = analyserImportBancaire(ofxFitId, existantes, { postes });
  assert.equal(resFit.lignes[0].estDoublon, true);
  assert.equal(resFit.lignes[0].doublonType, 'fitId');
  assert.equal(resFit.lignes[0].doublonOperationId, 'op-hist-1');
});

test('import-bancaire · bout-en-bout via CHUB (aperçu sans écriture, validation schéma, exécution atomique, rejeu idempotent et doublons)', async (t) => {
  const essai = await ouvrirBaseEssai();
  const socle = await createSocle({ pgUrl: essai.url, modules: SOCLE_MODULES });
  const handler = createHttpHandler(socle, { authMode: 'local' });
  const server = createServer(handler);
  await new Promise((r) => server.listen(0, '127.0.0.1', r));
  const base = `http://127.0.0.1:${server.address().port}`;
  t.after(async () => {
    await handler.close();
    server.closeAllConnections?.();
    await new Promise((r) => server.close(r));
    await socle.close();
    await essai.supprimer();
  });

  const call = (payload, userId = null) => fetch(`${base}/api/chub/demande`, {
    method: 'POST',
    headers: { 'content-type': 'application/json', ...(userId ? { 'x-user-id': userId } : {}) },
    body: JSON.stringify(payload),
  });

  // 1. Créer un compte avec cycle actif en décembre 2026
  const uRes = await call({
    demande: 'CHUB.PROFILS.CREER',
    entree: { label: 'Import Test', userType: 'individuel', openingStock: 2000, anchorDay: 1, cycleStartDate: '2026-12-01' },
    contexte: { requestKey: 'import-user-1' },
  });
  assert.equal(uRes.status, 201);
  const { userId } = (await uRes.json()).donnees;

  // 2. Rejet par validation JSON Schema déclarative CHUB (contenu manquant)
  const bad = await call({ demande: 'CHUB.MOUVEMENTS.IMPORT.APERCEVOIR', entree: {} }, userId);
  assert.equal(bad.status, 400);
  const badJson = await bad.json();
  assert.equal(badJson.error.code, 'VALIDATION');
  assert.equal(badJson.error.details.schemaError, 'required');

  // 3. Aperçu sans écriture (`x-chub-written: 0`)
  const prevRes = await call({
    demande: 'CHUB.MOUVEMENTS.IMPORT.APERCEVOIR',
    entree: { contenu: CSV_FR, format: 'auto' },
  }, userId);
  assert.equal(prevRes.status, 200);
  assert.equal(prevRes.headers.get('x-chub-effect'), 'apercu');
  assert.equal(prevRes.headers.get('x-chub-written'), '0');
  const prev = (await prevRes.json()).donnees;
  assert.equal(prev.format, 'csv');
  assert.equal(prev.totaux.nouvelles, 2);
  assert.equal(prev.lignes[0].costCenterRef, 'std:alimentation');

  // 4. Exécution atomique avec clé d'idempotence (`x-chub-written: 1`)
  const execPayload = {
    demande: 'CHUB.MOUVEMENTS.IMPORT.EXECUTER',
    entree: { contenu: CSV_FR, ignorerDoublons: true },
    contexte: { requestKey: 'import-batch-001' },
  };
  const exec1 = await call(execPayload, userId);
  assert.equal(exec1.status, 201);
  assert.equal(exec1.headers.get('x-chub-written'), '1');
  const b1 = (await exec1.json()).donnees;
  assert.equal(b1.replayed, false);
  assert.equal(b1.createdCount, 2);
  assert.equal(b1.skippedDuplicatesCount, 0);
  assert.equal(b1.operationIds.length, 2);

  // 5. Rejeu idempotent exact (`x-chub-written: 0`, mêmes IDs)
  const execReplay = await call(execPayload, userId);
  assert.equal(execReplay.status, 200);
  assert.equal(execReplay.headers.get('x-chub-written'), '0');
  const bReplay = (await execReplay.json()).donnees;
  assert.equal(bReplay.replayed, true);
  assert.deepEqual(bReplay.operationIds, b1.operationIds);

  // 6. Second import avec nouvelle clé sur le même fichier → 100 % détectés comme doublons, 0 doublon créé !
  const exec2 = await call({
    demande: 'CHUB.MOUVEMENTS.IMPORT.EXECUTER',
    entree: { contenu: CSV_FR, ignorerDoublons: true },
    contexte: { requestKey: 'import-batch-002' },
  }, userId);
  assert.equal(exec2.status, 201);
  const b2 = (await exec2.json()).donnees;
  assert.equal(b2.createdCount, 0);
  assert.equal(b2.skippedDuplicatesCount, 2);
});
