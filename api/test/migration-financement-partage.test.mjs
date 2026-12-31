// Reprise des enveloppes de Budget Famille : l'enveloppe d'un projet tenait dans trois colonnes de FB_projets et ses
// dépassements dans FB_depassements. Le middleware Financement les tient désormais. La preuve est l'écran lui-même : chaque
// projet répond au centime ce qu'il répondait avant, pour un parent comme pour un enfant.
import test from 'node:test';
import assert from 'node:assert/strict';
import { installer } from '../../m_moteur/base-de-donnees/m_installer.mjs';
import { ouvrirBaseEssai } from '../../m_moteur/base-de-donnees/m_test_database.mjs';
import { rechargerDepuis } from '../../base-de-donnees/installation/recharger.mjs';
import { createSocle } from '../../m_moteur/api/m_index.mjs';
import { SOCLE_MODULES } from '../src/modules/index.mjs';
import { creerFoyer, servirSite } from './famille-support.mjs';
import { key, sqlEssai } from './helpers.mjs';

/** Remet une base à jour dans la forme d'avant : trois colonnes par projet, les dépassements à part, aucune enveloppe partagée. */
const FORME_D_AVANT = `
  ALTER TABLE "FB_projets" ADD COLUMN "enveloppeCycleCents" bigint, ADD COLUMN "enveloppePatrimoineCents" bigint, ADD COLUMN "enveloppeCagnotteCents" bigint;
  UPDATE "FB_projets" p SET "enveloppeCycleCents" = (SELECT s."amountCents" FROM "M_envelope_sources" s WHERE (s.parent_id, s.source) = (p."envelopeId", 'cycle')),
    "enveloppePatrimoineCents" = (SELECT s."amountCents" FROM "M_envelope_sources" s WHERE (s.parent_id, s.source) = (p."envelopeId", 'patrimoine')),
    "enveloppeCagnotteCents" = (SELECT s."amountCents" FROM "M_envelope_sources" s WHERE (s.parent_id, s.source) = (p."envelopeId", 'cagnotte'));
  CREATE TABLE "FB_depassements" (id text PRIMARY KEY, user_id text, revision bigint, ord bigserial, "createdAt" timestamptz, "updatedAt" timestamptz,
    "projetId" text, "sujetId" text, "montantCents" bigint, motif text, statut text, "demandeurId" text, "decideurId" text, "decideLe" date, reponse text);
  INSERT INTO "FB_depassements" (id, user_id, revision, "createdAt", "updatedAt", "projetId", "sujetId", "montantCents", motif, statut, "demandeurId", "decideurId", "decideLe", reponse)
    SELECT replace(o.id, 'fno_', 'fde_'), o.user_id, o.revision, o."createdAt", o."updatedAt", p.id, o."requesterId", o."amountCents", o.note,
           CASE o.status WHEN 'approved' THEN 'accorde' WHEN 'refused' THEN 'refuse' ELSE 'demande' END, o."requestedBy", o."decidedBy", o."decidedAt", o."decisionNote"
    FROM "M_envelope_overruns" o JOIN "FB_projets" p ON (p.user_id, p."envelopeId") = (o.user_id, o."envelopeId") WHERE o.shared ORDER BY o.ord;
  ALTER TABLE "FB_projets" DROP COLUMN "envelopeId" CASCADE;
  DELETE FROM "M_object_meta" WHERE object_id IN (SELECT o.id FROM "M_envelope_overruns" o WHERE o.shared UNION ALL SELECT e.id FROM "M_envelopes" e WHERE e.shared);
  UPDATE "SY_creation_requests" SET result = replace(replace(result::text, '"fno_', '"fde_'), '"kind": "envelopeOverrun"', '"kind": "depassement"')::jsonb WHERE command LIKE 'famille%';
  DELETE FROM "M_envelope_overruns" WHERE shared;
  DELETE FROM "M_envelope_sources" s USING "M_envelopes" e WHERE e.id = s.parent_id AND e.shared;
  DELETE FROM "M_envelopes" WHERE shared;`;

const ENVELOPPES = `SELECT p.titre, e.status, e."fundingSource", e."amountCents"::integer AS total, e."targetType", r."releaseOnInactive", r."subItemReservationMode",
    (SELECT jsonb_object_agg(s.source, s."amountCents") FROM "M_envelope_sources" s WHERE s.parent_id = e.id) AS sources
  FROM "FB_projets" p JOIN "M_envelopes" e ON (e.user_id, e.id) = (p.user_id, p."envelopeId") JOIN "FN_envelope_rules" r ON r.parent_id = e.id ORDER BY p.titre COLLATE "C"`;
const DEPASSEMENTS = `SELECT o.id, o.revision::integer, o."amountCents"::integer AS cents, o.status, o.reason, o.note, o."requestedBy", o."decidedBy", o."decidedAt"::text, o."decisionNote", o.shared, o."allowConcurrent", p.titre
  FROM "M_envelope_overruns" o JOIN "FB_projets" p ON p."envelopeId" = o."envelopeId" ORDER BY o.id`;

test('reprise des enveloppes du foyer : chaque projet répond au centime comme avant, et la base reprise se recharge à l’identique', async (t) => {
  const site = await servirSite(t);
  const { compte, membre } = await creerFoyer(site);
  const participants = ['Alice', 'Bruno', 'Chloé'].map((nom) => membre[nom]);
  const projet = async (entree) => (await site.creer(compte.Alice, 'PROJETS.CREER', { gabarit: 'voyage', participants, ...entree })).projetId;
  const japon = await projet({ titre: 'Japon', enveloppeCycle: 1000.55, enveloppePatrimoine: 1500, enveloppeCagnotte: 300.45 });
  const [velo, cabane, vide] = [await projet({ titre: 'Vélo', enveloppeCycle: 400 }), await projet({ titre: 'Cabane', enveloppePatrimoine: 700 }), await projet({ titre: 'Vide' })];
  await site.creer(compte.Alice, 'LOTS.CREER', { id: japon, nom: 'Hôtel', montant: 600 });
  const demander = async (montant, motif) => (await site.creer(compte.Bruno, 'DEPASSEMENTS.DEMANDER', { id: japon, montant, motif })).depassementId;
  const [accorde, refuse] = [await demander(200.1, 'Un jour de plus'), await demander(90, 'Un taxi'), await demander(45.05, 'Un parapluie')];
  const lireProjet = (qui, id, chez = site) => chez.lire(compte[qui], 'PROJETS.LIRE', { id });
  const decider = async (id, entree) => {
    const { revision } = (await lireProjet('Alice', japon)).depassements.find((d) => d.id === id);
    await site.creer(compte.Alice, 'DEPASSEMENTS.DECIDER', { id, ...entree }, { expectedRevision: revision });
  };
  await decider(accorde, { accorde: true });
  await decider(refuse, { accorde: false, reponse: 'On prend le train' });
  const statuer = async (id, statut) => site.dire(compte.Alice, 'PROJETS.STATUER', { entree: { id, statut }, contexte: { expectedRevision: (await lireProjet('Alice', id)).projet.revision } });
  await statuer(velo, 'en_cours');
  await statuer(velo, 'termine');
  await statuer(cabane, 'abandonne');

  /** Tout ce que les écrans des projets reçoivent, pour un parent et pour un enfant. */
  const ecrans = async (chez) => {
    const recu = {};
    for (const qui of ['Alice', 'Chloé']) {
      for (const id of [japon, velo, cabane, vide]) recu[`${qui} ${id}`] = await lireProjet(qui, id, chez);
      for (const code of ['PROJETS.LISTER', 'COCKPIT.LIRE', 'BUDGET.LIRE']) recu[`${qui} ${code}`] = await chez.lire(compte[qui], code);
    }
    return JSON.parse(JSON.stringify(recu));
  };
  const attendu = await ecrans(site);
  const [enveloppes, depassements] = [await sqlEssai(site.pgUrl, ENVELOPPES), await sqlEssai(site.pgUrl, DEPASSEMENTS)];
  assert.deepEqual(enveloppes.map((e) => [e.titre, e.status, e.total, e.sources]), [
    ['Cabane', 'abandoned', 70000, { cycle: 0, patrimoine: 70000, cagnotte: 0 }], ['Japon', 'active', 280100, { cycle: 100055, patrimoine: 150000, cagnotte: 30045 }],
    ['Vide', 'active', 0, { cycle: 0, patrimoine: 0, cagnotte: 0 }], ['Vélo', 'released', 40000, { cycle: 40000, patrimoine: 0, cagnotte: 0 }],
  ]);
  assert.deepEqual(depassements.map((d) => d.status).sort(), ['approved', 'pending', 'refused']);

  const recharger = async (depuis) => {
    const base = await ouvrirBaseEssai({ installer: false });
    t.after(() => base.supprimer());
    return { url: base.url, releve: (await installer(base.url, { recharger: (client, plan) => rechargerDepuis(depuis, client, plan) })).recharge };
  };

  // La même base dans la forme d'avant, puis reprise.
  const avant = await ouvrirBaseEssai({ frais: true, installer: false });
  t.after(() => avant.supprimer());
  await installer(avant.url, { recharger: (client, plan) => rechargerDepuis(site.pgUrl, client, plan) });
  await sqlEssai(avant.url, FORME_D_AVANT);
  const reprise = await recharger(avant.url);
  assert.deepEqual(reprise.releve.financementPartage, { 'FB_projets → M_envelopes': 4, 'FB_depassements → M_envelope_overruns': 3, 'parts → M_envelope_sources': 12, FB_projets: 4 });
  assert.deepEqual(await sqlEssai(reprise.url, ENVELOPPES), enveloppes);
  assert.deepEqual(await sqlEssai(reprise.url, DEPASSEMENTS), depassements);

  const socle = await createSocle({ pgUrl: reprise.url, modules: SOCLE_MODULES });
  t.after(() => socle.close());
  const repris = await servirSite(t, { socle, pgUrl: reprise.url });
  assert.deepEqual(await ecrans(repris), attendu);

  // La base reprise vit : une enveloppe se complète, un projet abandonné se reprend avec son montant.
  const { projet: fiche } = await lireProjet('Alice', cabane, repris);
  await repris.dire(compte.Alice, 'PROJETS.STATUER', { entree: { id: cabane, statut: 'preparation' }, contexte: { expectedRevision: fiche.revision } });
  assert.equal((await lireProjet('Alice', cabane, repris)).projet.chiffres.enveloppeCents, 70000);
  await repris.creer(compte.Bruno, 'DEPASSEMENTS.DEMANDER', { id: japon, montant: 10, motif: 'Un plan' }, { requestKey: key('apres') });
  assert.equal((await lireProjet('Alice', japon, repris)).depassements.length, 4);

  // Une base à jour se recharge sans rien réécrire.
  const encore = await recharger(reprise.url);
  assert.equal(encore.releve.financementPartage, undefined);
  assert.equal((await sqlEssai(encore.url, DEPASSEMENTS)).length, 4);
});
