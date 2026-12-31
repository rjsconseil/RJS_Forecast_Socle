// Partition partagée (m_sharing.mjs) et lecture à une date (`socle.lectureAu`) : deux fondations génériques, vérifiées
// avec une application d'essai (un club et ses adhérents) qui n'appartient à aucun produit.
import test from 'node:test';
import assert from 'node:assert/strict';
import { createServer } from 'node:http';
import { setTimeout as attendre } from 'node:timers/promises';
import { createHttpHandler } from '../../m_moteur/api/m_services/m_http.mjs';
import { createChubClient } from '../../m_moteur/api/m_services/m_chub_client.mjs';
import { verifierPartage } from '../../m_moteur/api/m_services/m_sharing.mjs';
import { m_occurrenceDates, m_monthlyAverage } from '../../m_moteur/shared/m_time.mjs';
import { SOCLE_MODULES } from '../src/modules/index.mjs';
import { CHUB_CATALOGUE } from '../src/produit/chub-catalogue.mjs';
import { at, camille, key, makeSocle, makeUser, sqlEssai } from './helpers.mjs';

const lecture = CHUB_CATALOGUE.find((d) => d.demande === 'CHUB.PILOTAGE.SYNTHESE.LIRE');
const commande = CHUB_CATALOGUE.find((d) => d.demande === 'CHUB.ENTREE.CREER');
const demande = (modele, code, methode, route) => ({ ...modele, demande: code, acteur: 'club', methode, route });
const DEMANDES_CLUB = [
  demande(lecture, 'CHUB.CLUB.LIRE', 'GET', '/api/club'),
  demande(commande, 'CHUB.CLUB.INVITER', 'POST', '/api/club/adherents'),
  demande(commande, 'CHUB.CLUB.REJOINDRE', 'POST', '/api/club/rejoindre'),
  demande(commande, 'CHUB.CLUB.QUITTER', 'POST', '/api/club/quitter'),
];

const clubModule = {
  id: 'club',
  label: 'Club',
  level: 3,
  dependsOn: ['users', 'core'],
  reads: ['user'],
  partage: {
    collection: 'clubMembers', compte: 'accountId', statut: 'status', actif: 'actif',
    invitation: { method: 'POST', path: '/api/club/rejoindre', entree: 'code', champ: 'inviteCode' },
  },
  kinds: { clubMember: { collection: 'clubMembers', prefix: 'adh', label: 'Adhérent', colonnes: { label: 'text', accountId: 'text', status: 'text', inviteCode: 'text' } } },
  extensions: { chubCatalogue: () => DEMANDES_CLUB },
  setup(socle) {
    const om = socle.om;
    const adherents = (etat, ctx) => om.list(etat, 'clubMember').filter((m) => m.userId === ctx.userId);
    return {
      lire: (ctx) => ({ hote: ctx.userId, acteur: ctx.acteurId, adherents: adherents(socle.stateOf(ctx), ctx).map((m) => m.label) }),
      inviter: (ctx, input) => om.command('clubInviter', ctx, input, (tx) => ({
        id: om.create(tx, 'clubMember', { label: input.label, inviteCode: input.code ?? null, accountId: input.code ? null : ctx.acteurId, status: input.code ? 'invite' : 'actif' }).id,
      }), { creation: true }),
      rejoindre: (ctx, input) => om.command('clubRejoindre', ctx, input, (tx) => {
        const [membre] = adherents(tx.draft, ctx).filter((m) => m.inviteCode === input.code);
        om.update(tx, membre, { accountId: ctx.acteurId, status: 'actif', inviteCode: null });
        return { id: membre.id };
      }),
      quitter: (ctx, input) => om.command('clubQuitter', ctx, input, (tx) => {
        const [membre] = adherents(tx.draft, ctx).filter((m) => m.accountId === ctx.acteurId);
        om.update(tx, membre, { status: 'retire' });
        return { id: membre.id };
      }),
    };
  },
  routes: (socle) => [
    ['GET', '/api/club', ({ ctx }) => socle.modules.club.lire(ctx)],
    ['POST', '/api/club/adherents', ({ ctx, body }) => socle.modules.club.inviter(ctx, body)],
    ['POST', '/api/club/rejoindre', ({ ctx, body }) => socle.modules.club.rejoindre(ctx, body)],
    ['POST', '/api/club/quitter', ({ ctx, body }) => socle.modules.club.quitter(ctx, body)],
  ],
};

/** Un site en mode local (le compte est celui de `x-user-id`), servi en HTTP, avec ses flux SSE. */
async function servir(t, socle) {
  const handler = createHttpHandler(socle, { authMode: 'local' });
  const server = createServer(handler);
  await handler.ready;
  await new Promise((r) => server.listen(0, '127.0.0.1', r));
  const base = `http://127.0.0.1:${server.address().port}`;
  const coupures = [];
  t.after(async () => {
    for (const ac of coupures) ac.abort();
    await handler.close();
    server.closeAllConnections?.();
    await new Promise((r) => server.close(r));
  });
  const chub = createChubClient({ base, catalogue: [...CHUB_CATALOGUE, ...DEMANDES_CLUB] });
  /** Les événements reçus par un compte, dans l'ordre. */
  const ecouter = async (userId) => {
    const ac = new AbortController();
    coupures.push(ac);
    const flux = await fetch(`${base}/api/chub/flux?user=${userId}`, { signal: ac.signal });
    const recus = [];
    (async () => {
      let reste = '';
      for await (const morceau of flux.body.pipeThrough(new TextDecoderStream())) {
        const blocs = (reste + morceau).split('\n\n');
        reste = blocs.pop();
        for (const bloc of blocs) {
          const [, nom, data] = /^event: (\w+)\ndata: (.*)$/s.exec(bloc) ?? [];
          if (nom) recus.push({ nom, ...JSON.parse(data) });
        }
      }
    })().catch(() => {});
    for (let i = 0; i < 100 && !recus.length; i += 1) await attendre(10);
    return recus;
  };
  return { chub, ecouter };
}

const changements = (recus) => recus.filter((e) => e.nom === 'change');
async function jusqua(condition) {
  for (let i = 0; i < 100 && !condition(); i += 1) await attendre(10);
  assert.ok(condition(), 'annonce attendue sur le flux');
}

test('partition partagée · un membre lit et écrit chez l’hôte, par ce module seulement ; un autre compte reste isolé', async (t) => {
  const { socle, pgUrl } = await makeSocle({ modules: [...SOCLE_MODULES, clubModule] });
  const hote = (await camille(socle)).ctx.userId;
  const membre = (await makeUser(socle, { label: 'Membre' })).ctx.userId;
  const etranger = (await makeUser(socle, { label: 'Étranger' })).ctx.userId;
  const { chub, ecouter } = await servir(t, socle);
  const dire = async (userId, code, entree = {}, contexte = {}) => chub.demande(code, { userId, entree, contexte });
  const creer = (userId, entree) => dire(userId, 'CHUB.CLUB.INVITER', entree, { requestKey: key('club') });

  assert.equal((await creer(hote, { label: 'Fondateur' })).status, 201);
  assert.equal((await creer(hote, { label: 'Invité', code: 'BIENVENUE-1' })).status, 201);

  // Avant de rejoindre, chacun est chez soi.
  assert.deepEqual((await dire(membre, 'CHUB.CLUB.LIRE')).donnees, { hote: membre, acteur: membre, adherents: [] });
  assert.equal((await dire(membre, 'CHUB.CLUB.REJOINDRE', { code: 'INCONNU' })).status, 404);

  assert.equal((await dire(membre, 'CHUB.CLUB.REJOINDRE', { code: 'BIENVENUE-1' })).status, 200);
  assert.deepEqual((await dire(membre, 'CHUB.CLUB.LIRE')).donnees, { hote, acteur: membre, adherents: ['Fondateur', 'Invité'] });
  assert.equal((await dire(etranger, 'CHUB.CLUB.REJOINDRE', { code: 'BIENVENUE-1' })).status, 404, 'une invitation ne sert qu’une fois');

  // Une écriture du membre est rangée chez l'hôte et annoncée aux deux, sans la révision de l'hôte pour le membre.
  const [fluxHote, fluxMembre, fluxEtranger] = [await ecouter(hote), await ecouter(membre), await ecouter(etranger)];
  assert.equal((await creer(membre, { label: 'Ami', code: 'AMI-1' })).status, 201);
  const [rangee] = await sqlEssai(pgUrl, `SELECT user_id FROM "SY_club_members" WHERE label = 'Ami'`);
  assert.equal(rangee.user_id, hote);
  await jusqua(() => changements(fluxHote).length === 1 && changements(fluxMembre).length === 1);
  assert.deepEqual([changements(fluxMembre)[0].module, changements(fluxMembre)[0].revision, changements(fluxMembre)[0].userId], ['club', null, membre]);
  assert.equal(typeof changements(fluxHote)[0].revision, 'number');

  // Les autres modules ne partagent rien : ni la donnée, ni l'annonce.
  const depense = { direction: 'charge', label: 'Privé', amount: 12, date: '2026-11-02', costCenterRef: 'std:divers', status: 'realized' };
  assert.equal((await dire(hote, 'CHUB.ENTREE.CREER', depense, { requestKey: key('op') })).status, 201);
  await jusqua(() => changements(fluxHote).length === 2);
  assert.equal(changements(fluxMembre).length, 1);
  assert.equal(changements(fluxEtranger).length, 0);
  assert.deepEqual((await dire(etranger, 'CHUB.CLUB.LIRE')).donnees.adherents, []);
  const synthese = JSON.stringify((await dire(membre, 'CHUB.PILOTAGE.SYNTHESE.LIRE')).donnees);
  assert.ok(!synthese.includes(hote));

  // La reprise du flux d'un membre compte aussi les écritures de l'hôte faites pendant la coupure.
  const avant = fluxMembre[0].revision;
  assert.equal((await creer(hote, { label: 'Autre', code: 'AUTRE-1' })).status, 201);
  assert.notEqual((await ecouter(membre))[0].revision, avant);

  // Un membre parti retrouve sa partition.
  assert.equal((await dire(membre, 'CHUB.CLUB.QUITTER')).status, 200);
  assert.deepEqual((await dire(membre, 'CHUB.CLUB.LIRE')).donnees, { hote: membre, acteur: membre, adherents: [] });
});

test('partition partagée · une déclaration fausse est refusée au démarrage', () => {
  const avec = (patch, mod = {}) => () => verifierPartage({ ...clubModule, ...mod, partage: { ...clubModule.partage, ...patch } });
  assert.throws(avec({}, { level: 2 }), /niveau 3/);
  assert.throws(avec({ collection: 'users' }), /pas la sienne/);
  assert.throws(avec({ compte: 'a b' }), /obligatoires/);
  assert.throws(avec({ actif: null }), /statut actif/);
  assert.throws(avec({ invitation: { path: '/x' } }), /invitation incomplète/);
  assert.equal(verifierPartage({ id: 'x', level: 3 }), null);
});

test('lecture à une date · chaque lecture nommée rend ce qu’elle rendrait ce jour-là', async () => {
  const { socle } = await makeSocle();
  const { ctx } = await camille(socle);
  // L'ordre des lignes n'est pas garanti par la base : la comparaison se fait clé par clé.
  const lignes = (l) => [...l.toutes()].map(([cle, ligne]) => [cle, { ...ligne }]).sort(([a], [b]) => (a < b ? -1 : a > b ? 1 : 0));
  const jour = '2027-02-15';
  for (const nom of socle.lectures.keys()) {
    const demandee = lignes(await socle.lectureAu(ctx, nom, jour));
    const vecue = await at(jour, () => socle.store.within(ctx.userId, () => lignes(socle.lecture(socle.stateOf(ctx), nom)), { screens: true }));
    assert.deepEqual(demandee, vecue, nom);
  }
  await assert.rejects(socle.lectureAu(ctx, 'wealth', '15/02/2027'), (e) => e.code === 'VALIDATION');
  assert.throws(() => socle.scopeOf('core').lectureAu(ctx, 'wealth', jour), (e) => e.code === 'LAYER_VIOLATION');
});

test('cadence trimestrielle · la base et le site donnent les mêmes dates', async () => {
  const { pgUrl } = await makeSocle();
  let comparees = 0;
  for (const first of ['2024-11-30', '2025-01-31', '2026-03-15']) {
    for (const last of [null, '2026-08-31']) {
      for (const [from, to] of [['2024-01-01', '2024-12-31'], ['2026-02-01', '2026-11-30'], ['2027-02-01', '2029-02-28']]) {
        const attendu = m_occurrenceDates({ first, last, cadence: 'quarterly' }, from, to);
        const rows = await sqlEssai(pgUrl, `SELECT to_char(d, 'YYYY-MM-DD') AS d FROM "M_FUNC_occurrences"($1::date, 'quarterly', $2::date, $3::date, $4::date) d ORDER BY d`, [first, last, from, to]);
        assert.deepEqual(rows.map((r) => r.d), attendu, `${first} → ${last} sur ${from}..${to}`);
        comparees += attendu.length;
      }
    }
  }
  assert.ok(comparees > 20);
  assert.equal(m_monthlyAverage(30000, 'quarterly'), 10000);
});
