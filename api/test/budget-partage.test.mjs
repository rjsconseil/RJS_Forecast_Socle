// Budget et Patrimoine partagés (middlewares, niveau 2), sans aucune application du site : un module d'essai « colocation »
// les ouvre avec ses seuls droits. Le même compte garde son budget de vie, qui ne voit rien du budget partagé.
import test from 'node:test';
import assert from 'node:assert/strict';
import { SOCLE_MODULES } from '../src/modules/index.mjs';
import { at, camille, key, makeSocle, operation, rejects, sqlEssai } from './helpers.mjs';

const LECTURES = ['partageEcheances', 'partageCycles', 'partagePostes', 'partageMembres', 'partageEquilibre', 'partageAnnees', 'partageEpargne', 'partageObjectifs'];

/** Une application de niveau 3 réduite à ses droits : tout participant actif gère le budget. */
const colocation = {
  id: 'colocation', label: 'Colocation', level: 3, dependsOn: ['users', 'budget', 'patrimoine'], reads: ['user'],
  consommationsLectures: LECTURES.map((nom) => ({ nom, pages: ['/api/colocation'] })),
  setup(socle) {
    const acteur = (etat, ctx) => partage.acces.participants(etat, ctx).find((p) => p.compteId === ctx.userId) ?? null;
    const droits = { acteur, exiger: acteur, voitTout: () => true };
    const partage = socle.modules.budget.ouvrirPartage({ nom: 'colocation', droits, verser: (...clos) => epargne.verser(...clos) });
    const epargne = socle.modules.patrimoine.ouvrirPartage({ nom: 'colocation', droits, cycleOuvert: partage.acces.cycleOuvert });
    const ouvrir = (ctx, input) => socle.om.command('colocationOuvrir', ctx, input, (tx) => {
      const budget = partage.foyer.ouvrir(tx, ctx, input);
      const [hote, ami] = [{ nom: 'Hôte', compteId: ctx.userId }, { nom: 'Ami' }].map((p) => partage.foyer.ajouterParticipant(tx, ctx, { contribue: true, statut: 'actif', ...p }));
      partage.foyer.ouvrirPostes(tx, ctx);
      epargne.ouvrir(tx, ctx, budget.id);
      return { budgetId: budget.id, hoteId: hote.id, amiId: ami.id };
    }, { creation: true });
    const lignes = (ctx, nom) => [...socle.lecture(socle.stateOf(ctx), nom).toutes().values()];
    return { ouvrir, lignes, structure: partage.structure, mouvements: partage.mouvements, clotures: partage.clotures, epargne };
  },
};

const ouvrirColocation = async (modules = SOCLE_MODULES) => {
  // Le verrou de clôture est un réglage du projet de vie : il n'existe pas sans lui.
  const { socle, pgUrl } = await makeSocle({ modules: [...modules, colocation], closingLock: !modules.some((m) => m.id === 'mon-projet-de-vie') });
  const { ctx } = await camille(socle);
  const c = socle.modules.colocation;
  const ids = await c.ouvrir(ctx, { requestKey: key('ouvrir'), nom: 'Rue des Lilas', demarrage: '2026-10-01', ancrage: 1, cle: 'parts_egales' });
  const lignes = (nom) => socle.store.within(ctx.userId, () => c.lignes(ctx, nom));
  return { socle, pgUrl, ctx, c, ids, lignes };
};
/** Ce que le compte voit de son budget de vie, sans le compteur de version. */
const vieDe = (socle, ctx) => socle.store.within(ctx.userId, () => JSON.stringify([
  socle.modules.budget.listBudgets(ctx), socle.modules['mon-projet-de-vie'].dashboard(ctx), socle.modules.patrimoine.read(ctx),
], (cle, v) => (['revision', 'context', 'updatedAt'].includes(cle) ? undefined : v)));

test('budget partagé : comptes entre participants, clôture versée à l’épargne, budget de vie inchangé', async () => {
  const { socle, pgUrl, ctx, c, ids, lignes } = await ouvrirColocation();
  await operation(socle, ctx, { direction: 'charge', label: 'Cinéma', amount: 12, date: '2026-11-02' });
  const vie = await vieDe(socle, ctx);

  const [poste] = await sqlEssai(pgUrl, `SELECT id FROM "MB_cost_centers" WHERE shared AND direction = 'charge' ORDER BY "order" LIMIT 1`);
  const [revenu] = await sqlEssai(pgUrl, `SELECT id FROM "MB_cost_centers" WHERE shared AND direction = 'income' ORDER BY "order" LIMIT 1`);
  const saisir = (champs) => c.mouvements.creer(ctx, { requestKey: key('m'), statut: 'regle', datePrevue: '2026-10-05', datePaiement: '2026-10-05', ...champs });
  await saisir({ nature: 'recette', libelle: 'Aide', montant: 300, posteId: revenu.id, payeurId: ids.hoteId });
  await saisir({ libelle: 'Loyer', montant: 100.01, posteId: poste.id, payeurId: ids.hoteId });

  const octobre = (await lignes('partageCycles')).find((l) => l.cle === '2026-10' && l.perimetre === 'tout');
  assert.equal(octobre.soldeRealiseCents, 19999);
  const dues = (await lignes('partageMembres')).filter((l) => l.cycle === '2026-10');
  // Chacun doit sa part des dépenses, moins sa part du revenu encaissé par l'autre : 100,01 € − 300 €.
  assert.equal(dues.reduce((s, l) => s + l.attenduCents, 0), -19999, 'la somme des parts vaut le total, au centime près');

  await c.clotures.cloturer(ctx, { requestKey: key('clo'), cycle: '2026-10', expectedResultCents: 19999 });
  assert.equal((await lignes('partageEpargne')).find((l) => l.courant).stockCents, 19999);
  await rejects(saisir({ libelle: 'Tard', montant: 1, posteId: poste.id }), 'PERIOD_CLOSED');
  assert.deepEqual(await sqlEssai(pgUrl, `SELECT sum("dueCents")::integer AS dues FROM "MB_budget_closure_dues"`), [{ dues: -19999 }]);

  assert.equal(await vieDe(socle, ctx), vie, 'le budget de vie du même compte ne voit rien du budget partagé');
});

test('budget partagé : il se tient, se règle et se clôt sans le projet de vie, avec les seuls modules communs', async () => {
  const { socle, pgUrl, ctx, c, ids, lignes } = await ouvrirColocation(SOCLE_MODULES.filter((m) => !['mon-projet-de-vie', 'famille', 'applications'].includes(m.id)));
  assert.equal(socle.modules['mon-projet-de-vie'], undefined);
  const [poste] = await sqlEssai(pgUrl, `SELECT id FROM "MB_cost_centers" WHERE shared AND direction = 'charge' ORDER BY "order" LIMIT 1`);
  await c.mouvements.creer(ctx, { requestKey: key('m'), statut: 'regle', libelle: 'Loyer', montant: 100, posteId: poste.id, payeurId: ids.hoteId, datePrevue: '2026-10-05', datePaiement: '2026-10-05' });
  await c.clotures.cloturer(ctx, { requestKey: key('clo'), cycle: '2026-10', expectedResultCents: -10000 });
  assert.equal((await lignes('partageEpargne')).find((l) => l.courant).stockCents, -10000);
});

test('budget partagé : les services du budget de vie ne trouvent pas ses lignes, et inversement', async () => {
  const { socle, pgUrl, ctx, c } = await ouvrirColocation();
  const { operation: privee } = await operation(socle, ctx, { direction: 'charge', label: 'Cinéma', amount: 12, date: '2026-11-02' });
  const { mouvementId } = await c.mouvements.creer(ctx, { requestKey: key('m'), libelle: 'Courses', montant: 20, datePrevue: '2026-11-10' });
  await rejects(socle.modules.budget.realizeOperation(ctx, mouvementId, { requestKey: key('r'), expectedRevision: 1 }), 'NOT_FOUND');
  await rejects(c.mouvements.ecarter(ctx, privee.id, { requestKey: key('e'), expectedRevision: 1 }), 'NOT_FOUND');
  const { objectifId } = await c.epargne.creerObjectif(ctx, { requestKey: key('o'), nom: 'Canapé', cible: 600 });
  await c.epargne.mouvementer(ctx, { requestKey: key('a'), origine: 'apport', montant: 150, objectifId });
  const vu = await at('2026-11-03', async () => (await socle.store.within(ctx.userId, () => c.lignes(ctx, 'partageObjectifs')))[0]);
  assert.equal(vu.placeCents, 15000);
  const [compte] = await sqlEssai(pgUrl, `SELECT count(*) FILTER (WHERE shared)::integer AS partages, count(*) FILTER (WHERE shared IS NOT TRUE)::integer AS vie FROM "PT_patrimoines"`);
  assert.deepEqual(compte, { partages: 1, vie: 1 });
});

test('budget partagé : une écriture ne relit que les lectures qu’elle change, dans les deux budgets du même compte', async () => {
  const { socle, pgUrl, ctx, c, ids, lignes } = await ouvrirColocation();
  const { store } = socle;
  const noms = store.engine.screenNames;
  const jour = (await socle.store.within(ctx.userId, () => socle.lecture(socle.stateOf(ctx), 'partageCycles'))).jour;
  /** Les lots gardés en mémoire valent, ligne à ligne, ceux que la base recalcule. */
  const verifier = async (libelle, ecrire) => {
    const avant = store.stats.lotsEpargnes;
    await ecrire();
    const gardes = await store.within(ctx.userId, () => Object.fromEntries(noms.map((n) => [n, [...socle.lecture(socle.stateOf(ctx), n).toutes()]])));
    const revision = store.parts.get(ctx.userId).revision;
    const recalcules = await store.engine.readScreens(ctx.userId, revision, jour, noms);
    for (const n of noms) assert.deepEqual(gardes[n], [...recalcules[n]], `${libelle} : ${n}`);
    return store.stats.lotsEpargnes - avant;
  };
  const [poste] = await sqlEssai(pgUrl, `SELECT id FROM "MB_cost_centers" WHERE shared AND direction = 'charge' ORDER BY "order" LIMIT 1`);
  await lignes('partageCycles');
  const mouvement = { nature: 'depense', libelle: 'Courses', montant: 20, datePrevue: '2026-11-03', posteId: poste.id, payeurId: ids.hoteId };
  const epargnes = await verifier('mouvement partagé', () => c.mouvements.creer(ctx, { requestKey: key('m'), ...mouvement }));
  const partagees = [...socle.lectures.values()].filter((l) => l.reserve).length;
  assert.ok(epargnes >= noms.length - partagees, `les lectures du budget de vie sont gardées (${epargnes} sur ${noms.length})`);
  await verifier('mouvement personnel', () => operation(socle, ctx, { direction: 'charge', label: 'Cinéma', amount: 12, date: '2026-11-02' }));
  await verifier('poste partagé', () => c.structure.creerPoste(ctx, { requestKey: key('p'), nom: 'Vélos', sens: 'depense' }));
});
