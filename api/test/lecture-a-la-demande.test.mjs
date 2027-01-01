// Collections lues à la demande (`onDemand: true`) : la base de connaissance grossit sans ralentir ni une page, ni un cycle.
//   1. ouvrir un profil et clôturer un cycle ne lit aucune table d'articles, quel que soit leur nombre ;
//   2. les articles se lisent, se modifient et se relient quand on les demande ;
//   3. deux serveurs qui modifient le même article ne s'écrasent jamais ;
//   4. une vue qui ne les porte pas refuse de répondre, au lieu de rendre une liste vide ;
//   5. les contrôles ne prennent pas leur absence pour une anomalie ; les exports et la remise à zéro les comprennent.
import test from 'node:test';
import assert from 'node:assert/strict';
import pg from 'pg';
import { createSocle } from '../../m_moteur/api/m_index.mjs';
import { ouvrirBaseEssai } from '../../m_moteur/base-de-donnees/m_test_database.mjs';
import { Registry } from '../../m_moteur/api/m_registry.mjs';
import { SOCLE_MODULES_JAMBE2_AUTONOME } from '../src/modules/index.mjs';
import { composerModulesJambe2 } from '../src/modules/exploitation/index.mjs';
import { schemasExploitationDe } from '../../base-de-donnees/installation/programme-exploitation.mjs';
import { key } from './helpers.mjs';

const userId = 'usr_savoir';
const ctx = { userId };
const TABLES_DU_SAVOIR = /PRG_kb_(articles|revisions)/;

/** Les requêtes SQL envoyées pendant `fn` (texte seul). */
async function requetesPendant(fn) {
  const textes = [];
  const origine = pg.Client.prototype.query;
  pg.Client.prototype.query = function espion(config, ...reste) {
    textes.push(typeof config === 'string' ? config : config?.text ?? '');
    return origine.call(this, config, ...reste);
  };
  try {
    await fn();
  } finally {
    pg.Client.prototype.query = origine;
  }
  return textes;
}

test('Lecture à la demande : la connaissance ne pèse ni sur un profil ni sur un cycle', async (t) => {
  const jourAvant = process.env.SOCLE_TODAY;
  process.env.SOCLE_TODAY = '2027-01-10';
  const base = await ouvrirBaseEssai();
  const { program } = schemasExploitationDe(base.schema);
  const racine = new URL(base.url);
  racine.searchParams.delete('options');
  const ouvrir = () => createSocle({ modules: composerModulesJambe2(SOCLE_MODULES_JAMBE2_AUTONOME), pgUrl: racine.href, schema: program });
  const un = await ouvrir();
  const deux = await ouvrir();
  const sql = new pg.Client({ connectionString: racine.href });
  await sql.connect();
  t.after(async () => {
    if (jourAvant === undefined) delete process.env.SOCLE_TODAY; else process.env.SOCLE_TODAY = jourAvant;
    await sql.end();
    await un.close();
    await deux.close();
    await base.supprimer();
  });
  const dans = (socle, fn) => socle.store.within(userId, fn);
  const savoir = (socle) => socle.modules['ops-savoir'];
  const compter = async (table) => (await sql.query(`SELECT count(*)::int AS n FROM "${program}"."${table}"`)).rows[0].n;

  await un.modules.users.assurerProfilSso({ id: userId, label: 'Savoir', userType: 'individuel' });
  await dans(un, () => un.modules['mon-projet-de-vie'].prepareComposition(ctx, { requestKey: key('sav'), startDate: '2027-01-01', openingStock: 5_000, anchorDay: 1 }));
  await dans(un, () => un.modules.programme.initialiserExploitation(ctx, { requestKey: key('sav') }));
  const { article } = await dans(un, () => savoir(un).creerKb(ctx, { requestKey: key('sav'), title: 'Relancer la nuit', summary: 'Pas à pas', content: 'Ligne 1' }));
  assert.equal(article.code, 'KB-004', 'Le code suit les trois articles de départ');

  await t.test('1. ouvrir un profil et clôturer un cycle ne lisent aucun article', async () => {
    un.store.parts.delete(userId);
    const ouverture = await requetesPendant(() => dans(un, () => un.modules.core.listTasks(ctx)));
    const chargement = ouverture.filter((q) => q.includes('M_object_meta') || q.includes('UNION ALL'));
    assert.ok(chargement.length >= 2, 'Le profil a bien été relu en base');
    // La liste des tables lues pour la provenance nomme les autres tables : aucune ne doit être une table d'articles.
    assert.deepEqual(ouverture.filter((q) => TABLES_DU_SAVOIR.test(q)), []);
    for (const collection of ['kbArticles', 'kbRevisions']) assert.deepEqual(un.store.parts.get(userId).collections[collection], {});

    // Une table dont une colonne s'appelle « payload » se relit en entier (les échanges d'état d'un outil).
    const echanges = Object.values(un.store.parts.get(userId).collections.ep_out_tool_state_history);
    assert.ok(echanges.length && echanges.every((e) => e.id && e.userId === userId && e.toolStateId));

    process.env.SOCLE_TODAY = '2027-02-03';
    const cloture = await requetesPendant(() => dans(un, () => un.modules['mon-projet-de-vie'].closePeriod(ctx, { requestKey: key('sav'), periodKey: '2027-01' })));
    assert.ok(cloture.some((q) => q.includes('COMMIT')));
    assert.deepEqual(cloture.filter((q) => TABLES_DU_SAVOIR.test(q)), []);
  });

  await t.test('2. modifier, comparer et restaurer un article', async () => {
    const maj = await dans(un, () => savoir(un).modifierKb(ctx, article.id, { expectedRevision: 1, content: 'Ligne 1\nLigne 2' }));
    assert.equal(maj.archivedRevisionNumber, 1);
    assert.deepEqual(un.store.parts.get(userId).collections.kbArticles, {}, 'L’écriture ne fait pas entrer l’article en mémoire');
    const restaure = await dans(un, () => savoir(un).restaurerRevisionKb(ctx, article.id, { expectedRevision: 2, revisionId: maj.archivedRevisionId }));
    assert.equal(restaure.article.content, 'Ligne 1');
    const detail = await dans(deux, () => savoir(deux).detailKb(ctx, article.id));
    assert.deepEqual([detail.article.revision, detail.revisionsCount], [3, 2]);
    assert.equal(detail.article.provenance.command, 'ops-savoir.kb.creer', 'La provenance reste lue avec l’article');
    const choisis = await dans(un, () => savoir(un).listerKb(ctx, { category: 'procedure', q: 'relancer' }));
    assert.deepEqual(choisis.items.map((a) => a.id), [article.id]);
    await assert.rejects(dans(un, () => savoir(un).detailKb({ userId: 'usr_autre' }, article.id)), (e) => ['NOT_FOUND', 'AMBIENT_STATE'].includes(e.code));
  });

  await t.test('3. deux serveurs sur le même article : un seul passe, l’autre est prévenu', async () => {
    const ecrire = (socle, content) => dans(socle, () => savoir(socle).modifierKb(ctx, article.id, { expectedRevision: 3, content }));
    const issues = await Promise.allSettled([ecrire(un, 'Version A'), ecrire(deux, 'Version B')]);
    assert.deepEqual(issues.map((r) => r.status).sort(), ['fulfilled', 'rejected']);
    assert.equal(issues.find((r) => r.status === 'rejected').reason.code, 'STALE_VERSION');
    // Deux créations en même temps : deux codes différents, sans trou ni doublon.
    const creer = (socle, title) => dans(socle, () => savoir(socle).creerKb(ctx, { requestKey: key('sav'), title, summary: 's', content: 'c' }));
    const crees = await Promise.all([creer(un, 'A'), creer(deux, 'B')]);
    assert.deepEqual(crees.map((r) => r.article.code).sort(), ['KB-005', 'KB-006']);
  });

  await t.test('4. un ticket relié vit sans recharger son article, et les contrôles restent justes', async () => {
    const tickets = un.modules['ops-tickets'];
    let { ticket } = await dans(un, () => tickets.creerTicket(ctx, { requestKey: key('sav'), title: 'Panne', severity: 'P2', component: 'nuit', description: 'La nuit échoue.' }));
    const passer = async (status, reste = {}) => { ({ ticket } = await dans(un, () => tickets.transitionnerTicket(ctx, ticket.id, { expectedRevision: ticket.revision, status, ...reste }))); };
    await passer('en_cours');
    await passer('resolu', { rootCause: 'Disque plein', resolution: 'Espace libéré' });
    const lie = await dans(un, () => tickets.capitaliserTicketEnKb(ctx, ticket.id, { requestKey: key('sav') }));
    ticket = lie.ticket;
    assert.equal(ticket.kbArticleId, lie.kbArticleId);
    await passer('clos');
    const detail = await dans(un, () => tickets.detailTicket(ctx, ticket.id));
    assert.equal(detail.kbArticle.id, lie.kbArticleId);
    const echecs = (etat) => un.inspector.checks(etat).filter((c) => ['OM-REF-01', 'OM-REQ-01'].includes(c.rule) && c.result === 'failed');
    assert.deepEqual(await dans(un, () => echecs(un.stateOf(ctx))), [], 'Un article non chargé n’est pas un article perdu');
    const complete = await dans(un, () => un.store.completeView(un.stateOf(ctx), userId));
    assert.deepEqual(echecs(complete), []);
    assert.equal(Object.keys(complete.kbArticles).length, 7, 'Les exports de l’administration montrent tous les articles');
    assert.ok(un.inspector.inspectObject(complete, ticket.kbArticleId).incoming.some((r) => r.sourceId === ticket.id));
  });

  await t.test('5. chercher un article dans une vue qui ne le porte pas est refusé', async () => {
    await dans(un, async () => {
      const etat = un.stateOf(ctx);
      for (const lire of [() => un.om.get(etat, 'kbArticle', article.id), () => un.om.list(etat, 'kbArticle'), () => un.om.by(etat, 'kbRevision', 'articleId', article.id)]) {
        assert.throws(lire, (e) => e.code === 'PARTITION_NOT_LOADED');
      }
      await assert.rejects(un.om.fetchList(ctx, 'ep_tck_ticket'), (e) => e.code === 'VALIDATION');
      await assert.rejects(un.om.fetchList(ctx, 'kbArticle', { where: { inconnu: 'x' } }), /Champ de recherche invalide/);
      await assert.rejects(un.om.fetchList({}, 'kbArticle'), (e) => e.code === 'CONTEXT_REQUIRED');
    });
  });

  await t.test('6. la remise à zéro de recette efface aussi les articles', async () => {
    assert.ok(await compter('PRG_kb_articles') > 0);
    await un.resetData();
    assert.deepEqual([await compter('PRG_kb_articles'), await compter('PRG_kb_revisions')], [0, 0]);
  });
});

test('Lecture à la demande : la déclaration d’une nature est contrôlée', () => {
  const avec = (def) => () => new Registry().register({ id: 'essai', label: 'Essai', level: 0, dependsOn: [], kinds: { chose: { prefix: 'chz', collection: 'creations', label: 'Chose', ...def } } });
  assert.throws(avec({ onDemand: 'oui' }), /onDemand/);
  assert.throws(avec({ onDemand: true, reserve: 'app' }), /à la demande/);
});
