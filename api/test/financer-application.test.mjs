// Application Financement (niveau 3) : elle présente le moteur de Financement en passant, comme BPM et Budget Famille, par le
// module Financement de niveau 2, qui relaie au moteur. Ses appels sont signés et suivent son propre profil.
import assert from 'node:assert/strict';
import { createServer } from 'node:http';
import test from 'node:test';
import { createChubClient } from '../../m_moteur/api/m_services/m_chub_client.mjs';
import { createHttpHandler } from '../../m_moteur/api/m_services/m_http.mjs';
import { CHUB_CATALOGUE } from '../src/produit/chub-catalogue.mjs';
import { socleEssai } from './helpers.mjs';

async function site(t) {
  const socle = await socleEssai();
  const handler = createHttpHandler(socle, { authMode: 'local' });
  const server = createServer(handler);
  await new Promise((r) => server.listen(0, '127.0.0.1', r));
  t.after(async () => {
    await handler.close();
    server.closeAllConnections?.();
    await new Promise((r) => server.close(r));
  });
  const chub = createChubClient({ base: `http://127.0.0.1:${server.address().port}`, catalogue: CHUB_CATALOGUE });
  const demander = async (code, options = {}) => {
    const r = await chub.demande(code, options);
    return r.status < 400 ? r.donnees : Promise.reject(Object.assign(new Error(r.body?.erreur?.message ?? r.body?.message), { status: r.status, body: r.body }));
  };
  return { socle, demander };
}

test('application Financement : le moteur se présente par le relais, ses deux parties et ses dix organes', async (t) => {
  const { demander } = await site(t);
  const moteur = await demander('CHUB.FINANCER.MOTEUR.LIRE');
  assert.equal(moteur.version, '1.0.0');
  assert.deepEqual(moteur.parts.map((p) => p.id), ['general', 'forecast']);
  assert.deepEqual(moteur.organs.map((o) => o.code), ['F1', 'F2', 'F3', 'F4', 'F5', 'F6', 'F7', 'F8', 'F9', 'F10']);
  assert.deepEqual(moteur.organs.filter((o) => o.part === 'general').map((o) => o.id), ['registry', 'storage', 'objects', 'calculations', 'services']);
  // Branché sur Forecast : l'hôte tient les objets, les lectures et les réglages ; ses cibles viennent des modules.
  const prises = Object.fromEntries(moteur.organs.flatMap((o) => o.pistons.sockets).map((s) => [s.name, s.plugged]));
  for (const prise of ['F_EXT_C_host', 'F_EXT_C_readings', 'F_EXT_C_settings', 'F_EXT_C_targets', 'F_EXT_T_period', 'F_EXT_T_error']) assert.equal(prises[prise], true, prise);
  assert.ok(moteur.organs.find((o) => o.code === 'F7').pistons.levers.some((l) => l.path === '/envelopes'));
});

test('application Financement : ses appels sont signés, elle a son profil, et elle lit les enveloppes du compte', async (t) => {
  const { socle, demander } = await site(t);
  const page = await demander('CHUB.ADMIN.MODULE.LIRE', { entree: { moduleId: 'financement' } });
  const profil = page.applications.find((a) => a.appId === 'financer');
  assert.ok(profil, 'le module Financement connaît l’application qui l’appelle');
  assert.equal(profil.parametres.length, page.parametres.length);
  assert.deepEqual((await demander('CHUB.ADMIN.MODULE.LIRE', { entree: { moduleId: 'financer' } })).module.level, 3);

  const { userId } = await demander('CHUB.PROFILS.CREER', { entree: { label: 'Nora', userType: 'individuel', openingStock: 1000, openingDate: '2026-11-01', anchorDay: 1, cycleStartDate: '2026-11-01' }, contexte: { requestKey: 'financer-profil-1' } });
  assert.deepEqual(await demander('CHUB.FINANCER.ENVELOPPES.LISTER', { userId }), { enveloppes: [] });
  const ouverte = await demander('CHUB.FINANCEMENT.ENVELOPPES.CREER', { entree: { targetType: 'atelier', amount: 250 }, contexte: { requestKey: 'financer-enveloppe-1' }, userId });
  const { enveloppes } = await demander('CHUB.FINANCER.ENVELOPPES.LISTER', { userId });
  assert.equal(enveloppes.length, 1);
  assert.deepEqual([enveloppes[0].id, enveloppes[0].amountCents, enveloppes[0].ceilingCents, enveloppes[0].availableCents, enveloppes[0].shared], [ouverte.envelope.id, 25000, 25000, 25000, false]);
  const detail = await demander('CHUB.FINANCER.ENVELOPPES.LIRE', { entree: { id: ouverte.envelope.id }, userId });
  assert.equal(detail.figures.ceilingCents, 25000);

  // Arbitrage opérationnel d'un dépassement en attente depuis l'application Financement (N3 → relais N2 → moteur F_)
  const cree = await demander('CHUB.FINANCEMENT.DEPASSEMENTS.CREER', {
    entree: { id: ouverte.envelope.id, amount: 40, reason: 'enveloppe' },
    contexte: { requestKey: 'financer-overrun-1' },
    userId,
  });
  assert.equal(cree.overrun.status, 'pending');
  const arbitre = await demander('CHUB.FINANCER.DEPASSEMENTS.ARBITRER', {
    entree: { id: cree.overrun.id, decision: 'approve', expectedRevision: cree.overrun.revision },
    userId,
  });
  assert.equal(arbitre.overrun.status, 'approved');
  assert.equal(arbitre.overrun.amountCents, 4000);

  // Facturation des dépassements accordés (idempotente, au jour exact de facturation)
  const prevToday = process.env.SOCLE_TODAY;
  process.env.SOCLE_TODAY = arbitre.overrun?.billingDate || `${new Date().getUTCFullYear() + 1}-01-15`;
  let factures;
  try {
    factures = await demander('CHUB.FINANCER.DEPASSEMENTS.FACTURER', {
      entree: { envelopeId: ouverte.envelope.id },
      contexte: { requestKey: 'financer-bill-1' },
      userId,
    });
  } finally {
    if (prevToday === undefined) delete process.env.SOCLE_TODAY;
    else process.env.SOCLE_TODAY = prevToday;
  }
  assert.ok(Array.isArray(factures.billedIds));
  assert.equal(factures.billedIds.length, 1);

  // Demande d'allocation + arbitrage depuis /financement
  const reqCree = await demander('CHUB.FINANCEMENT.DEMANDES.CREER', {
    entree: { id: ouverte.envelope.id, requesterType: 'lot', requesterId: 'lot-1', amount: 30, reason: 'Besoin lot' },
    contexte: { requestKey: 'financer-req-1' },
    userId,
  });
  const reqArbitree = await demander('CHUB.FINANCER.DEMANDES.ARBITRER', {
    entree: { id: reqCree.request.id, decision: 'approve', expectedRevision: reqCree.request.revision },
    userId,
  });
  assert.equal(reqArbitree.request.status, 'approved');

  // Retour financé + déclenchement depuis /financement
  const detailAvantRetour = await demander('CHUB.FINANCER.ENVELOPPES.LIRE', { entree: { id: ouverte.envelope.id }, userId });
  const retCree = await demander('CHUB.FINANCEMENT.RETOURS.CONFIGURER', {
    entree: { id: ouverte.envelope.id, sourceType: 'lot', sourceId: 'lot-1', amount: 25, label: 'Revente', expectedRevision: detailAvantRetour.envelope.revision },
    userId,
  });
  const retDeclenche = await demander('CHUB.FINANCER.RETOURS.DECLENCHER', {
    entree: { id: retCree.returnItem.id, createdEntryType: 'operation', createdEntryId: 'ext-1', expectedRevision: retCree.returnItem.revision },
    userId,
  });
  assert.equal(retDeclenche.returnItem.triggered, true);

  // Cycle de vie d'enveloppe complet : libérer -> reprendre -> clôturer
  const detailAvantCycle = await demander('CHUB.FINANCER.ENVELOPPES.LIRE', { entree: { id: ouverte.envelope.id }, userId });
  const liberee = await demander('CHUB.FINANCER.ENVELOPPES.LIBERER', {
    entree: { id: ouverte.envelope.id, expectedRevision: detailAvantCycle.envelope.revision },
    userId,
  });
  assert.equal(liberee.envelope.status, 'released');
  const reprise = await demander('CHUB.FINANCER.ENVELOPPES.REPRENDRE', {
    entree: { id: ouverte.envelope.id, expectedRevision: liberee.envelope.revision },
    userId,
  });
  assert.equal(reprise.envelope.status, 'active');
  const cloturee = await demander('CHUB.FINANCER.ENVELOPPES.CLOTURER', {
    entree: { id: ouverte.envelope.id, expectedRevision: reprise.envelope.revision },
    userId,
  });
  assert.equal(cloturee.envelope.status, 'closed');

  assert.ok(socle.modules.financer, 'module de niveau 3 monté');
});
