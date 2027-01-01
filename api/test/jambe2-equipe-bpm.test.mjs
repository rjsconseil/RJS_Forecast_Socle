// Mon Projet de Vie servi par la Jambe 2, à plusieurs, sur sa propre copie du moteur de Financement :
//   1. l'espace BPM s'ouvre pour un compte venu de la connexion unique, et toutes ses lectures répondent ;
//   2. un membre invité voit et tient le même espace que celui qui l'a invité (projets de BPM comme données de Programme) ;
//   3. le rôle décide de ce qu'il peut faire ;
//   4. un projet de Programme reçoit une enveloppe du même moteur de Financement ;
//   5. rien n'est écrit chez la Jambe 1, ni dans son schéma Financement.
import test from 'node:test';
import assert from 'node:assert/strict';
import { createServer } from 'node:http';
import pg from 'pg';
import { createSocle } from '../../m_moteur/api/m_index.mjs';
import { createHttpHandler } from '../../m_moteur/api/m_services/m_http.mjs';
import { createChubClient } from '../../m_moteur/api/m_services/m_chub_client.mjs';
import { ouvrirBaseEssai } from '../../m_moteur/base-de-donnees/m_test_database.mjs';
import { SOCLE_MODULES_JAMBE2_AUTONOME } from '../src/modules/index.mjs';
import { composerModulesJambe2 } from '../src/modules/exploitation/index.mjs';
import { today } from '../../m_moteur/api/m_clock.mjs';
import { deriveProjectStatus } from '../src/modules/core/api.mjs';
import { estGesteDePilotage } from '../src/modules/exploitation/equipe.mjs';
import { CHUB_CATALOGUE } from '../src/produit/chub-catalogue.mjs';
import { schemaFinancementDe } from '../../base-de-donnees/installation/financement.mjs';
import { schemasExploitationDe, verifierMoteurExploitation } from '../../base-de-donnees/installation/programme-exploitation.mjs';
import { key } from './helpers.mjs';

/** Les lectures de BPM qui s'ouvrent sans identifiant ni cycle terminé. */
const LECTURES_BPM = CHUB_CATALOGUE.filter((d) => d.acteur === 'mon-projet-de-vie' && d.effet === 'lecture' && !d.route.includes(':') && d.demande !== 'CHUB.CLOTURE.APERCU.LIRE');

async function servirJambe2(t) {
  const base = await ouvrirBaseEssai();
  const { program } = schemasExploitationDe(base.schema);
  const racine = new URL(base.url);
  racine.searchParams.delete('options');
  const socle = await createSocle({ modules: composerModulesJambe2(SOCLE_MODULES_JAMBE2_AUTONOME), pgUrl: racine.href, schema: program });
  const handler = createHttpHandler(socle, { authMode: 'local', moteurUnique: 'exploitation' });
  const server = createServer(handler);
  await handler.ready;
  await new Promise((r) => server.listen(0, '127.0.0.1', r));
  const sql = new pg.Client({ connectionString: racine.href });
  await sql.connect();
  t.after(async () => {
    await handler.close();
    server.closeAllConnections?.();
    await new Promise((r) => server.close(r));
    await sql.end();
    await socle.close();
    await base.supprimer();
  });
  const client = createChubClient({ base: `http://127.0.0.1:${server.address().port}`, catalogue: CHUB_CATALOGUE });
  const dire = async (userId, demande, entree = undefined, contexte = undefined) => client.demande(demande, { userId, entree, contexte });
  /** Une demande acceptée ; rend son corps. */
  const faire = async (userId, demande, entree, contexte = { requestKey: key('equipe') }) => {
    const r = await dire(userId, demande, entree, contexte);
    assert.ok(r.status < 300, `${demande} : ${r.status} ${JSON.stringify(r.body)?.slice(0, 500)}`);
    return r.body;
  };
  const lire = (userId, demande, entree) => faire(userId, demande, entree, undefined);
  return { base, program, socle, sql, dire, faire, lire };
}

test('Jambe 2 : BPM complet et à plusieurs, sur la copie du moteur de Financement propre à cette jambe', async (t) => {
  const { base, program, socle, sql, dire, faire, lire } = await servirJambe2(t);
  const [pilote, collegue, tiers] = ['usr_pilote', 'usr_collegue', 'usr_tiers'];
  for (const [id, label] of [[pilote, 'Pilote'], [collegue, 'Collègue'], [tiers, 'Tiers']]) {
    await socle.modules.users.assurerProfilSso({ id, label, userType: 'individuel' });
  }

  // 1. L'espace BPM s'ouvre une fois, et se rejoue sans rien recréer.
  const ouvert = await faire(pilote, 'CHUB.COMPOSITION.PREPARER', { openingStock: 10_000, anchorDay: 1 });
  assert.equal(ouvert.preparation.status, 'ready');
  assert.deepEqual((await faire(pilote, 'CHUB.COMPOSITION.PREPARER', {})).created, []);

  const projet = await faire(pilote, 'CHUB.PROJETS.CREER', { title: 'Déployer la suite applicative' });
  const projetId = projet.coreProjectId ?? projet.project?.coreProjectId ?? projet.project?.id;
  assert.match(String(projetId), /^prj_/, JSON.stringify(projet).slice(0, 300));

  const muettes = [];
  for (const { demande } of LECTURES_BPM) {
    const r = await dire(pilote, demande);
    if (r.status !== 200) muettes.push(`${demande} → ${r.status} ${JSON.stringify(r.body)?.slice(0, 160)}`);
  }
  assert.deepEqual(muettes, [], 'Toutes les lectures de BPM répondent sur la Jambe 2');

  // 2. Une équipe s'ouvre ; la personne invitée rejoint l'espace avec son code.
  await faire(pilote, 'CHUB.FAMILLE.FOYER.CREER', { nom: 'DSI', pilote: { nom: 'Pilote' } });
  const invitation = await faire(pilote, 'CHUB.FAMILLE.MEMBRES.INVITER', { nom: 'Collègue', role: 'membre_contributeur' });
  const code = (await lire(pilote, 'CHUB.FAMILLE.MEMBRES.LIRE')).membres.find((m) => m.id === invitation.membreId).codeInvitation;
  await faire(collegue, 'CHUB.FAMILLE.MEMBRES.REJOINDRE', { code });

  const vus = JSON.stringify(await lire(collegue, 'CHUB.PROJETS.VUE_ENSEMBLE.LIRE'));
  assert.ok(vus.includes(projetId), 'Le membre voit les projets de l’équipe');
  assert.ok(!JSON.stringify((await dire(tiers, 'CHUB.PROJETS.VUE_ENSEMBLE.LIRE')).body ?? '').includes(projetId), 'Un compte hors de l’équipe ne les voit pas');

  // Les services accueillis et les applications d'exploitation lisent le même espace.
  const tache = await faire(collegue, 'CHUB.TACHES.CREER', { title: 'Recetter le lot 1', projectId: projetId });
  assert.ok(JSON.stringify(await lire(pilote, 'CHUB.TACHES.VUE_ENSEMBLE.LIRE')).includes(tache.task?.id ?? tache.taskId));
  await faire(pilote, 'CHUB.PRG.EXPLOITATION.INITIALISER', {});
  const cockpit = await lire(collegue, 'CHUB.PRG.COCKPIT.LIRE');
  assert.ok(cockpit.programmes.length >= 1, 'Le membre voit le programme de l’équipe');

  // Programme et BPM montrent les mêmes projets et les mêmes tâches, sans copie : chacun voit ce que l'autre a ouvert.
  const programId = cockpit.programmes[0].id;
  const suivis = (await lire(pilote, 'CHUB.PRG.PROJETS.LISTER', { programId })).items;
  const venuDeBpm = suivis.find((p) => p.id === projetId);
  assert.equal(venuDeBpm?.title, 'Déployer la suite applicative', 'Un projet ouvert dans BPM se suit dans Programme');
  assert.equal(venuDeBpm.streamId, null, 'Il attend sa vague');
  assert.ok(!suivis.some((p) => p.title === 'Projet de vie'), 'La racine du budget n’est pas un projet');
  const encadree = (await lire(pilote, 'CHUB.PRG.TACHES.LISTER', { programId, projectId: projetId })).items.find((t) => t.title === 'Recetter le lot 1');
  const avancee = await faire(pilote, 'CHUB.PRG.TACHES.TRANSITIONNER', { id: encadree.id, status: 'doing' }, { expectedRevision: encadree.revision });
  assert.equal(avancee.task.code, 'PTK-028', 'Programme lui donne un code à la première écriture');
  const lueParBpm = (await lire(pilote, 'CHUB.TACHES.VUE_ENSEMBLE.LIRE')).tasks.find((t) => t.task.id === encadree.id);
  assert.equal(lueParBpm.task.status, 'doing', 'BPM lit l’avancement saisi dans Programme');
  const demandee = await faire(pilote, 'CHUB.PRG.TACHES.CREER', { projectId: projetId, title: 'Former les équipes', plannedHours: 4 });
  assert.ok((await lire(pilote, 'CHUB.TACHES.VUE_ENSEMBLE.LIRE')).tasks.some((t) => t.task.id === demandee.taskId));
  const suivi = (await lire(pilote, 'CHUB.PRG.PROJETS.LISTER', { programId })).items.find((p) => p.id === projetId);
  assert.equal(suivi.cheminCritique.tachesTotal, 2);
  assert.equal(suivi.cheminCritique.status, suivi.status, 'La base et le service disent le même état');
  await faire(pilote, 'CHUB.PRG.PROJETS.MODIFIER', { id: projetId, ownerRole: 'DSI', title: 'Suite en service' }, { expectedRevision: suivi.revision });
  assert.ok(JSON.stringify(await lire(pilote, 'CHUB.PROJETS.VUE_ENSEMBLE.LIRE')).includes('Suite en service'));

  // Un autre service demande ses tâches au même endroit, dans sa propre écriture ; le projet est facultatif.
  const gouvernance = socle.modules['ops-gouvernance'];
  const ctxPilote = { userId: pilote, requestKey: key('equipe') };
  const geste = await socle.om.command('essai.point_unique', ctxPilote, {}, (tx) => {
    const ouverte = gouvernance.ouvrirTacheDans(tx, { title: 'Ticket à traiter', owner: 'Support', priority: 'high' });
    gouvernance.planifierTacheDans(tx, ouverte.id, { dueDate: '2027-02-01', plannedHours: 2 });
    return { tache: gouvernance.changerEtatTacheDans(tx, ouverte.id, 'doing') };
  });
  assert.deepEqual(
    [geste.tache.projectId, geste.tache.owner, geste.tache.priority, geste.tache.dueDate, geste.tache.plannedHours, geste.tache.status],
    [null, 'Support', 'high', '2027-02-01', 2, 'doing']);
  const { rows: [enBase] } = await sql.query(`SELECT t.status, x.code FROM "${program}"."MP_tasks" t
    JOIN "${program}"."PRG_project_tasks" x ON x."taskId" = t.id WHERE t.id = $1`, [geste.tache.id]);
  assert.deepEqual(enBase, { status: 'doing', code: geste.tache.code }, 'Une seule tâche, avec son cadre Programme');

  // L'état d'un projet : la fonction de la base et la règle du noyau donnent la même réponse pour toute composition de tâches.
  for (let n = 0; n < 81; n += 1) {
    const [todo, doing, blocked, done] = [n % 3, Math.floor(n / 3) % 3, Math.floor(n / 9) % 3, Math.floor(n / 27) % 3];
    const etats = [['todo', todo], ['doing', doing], ['blocked', blocked], ['done', done]].flatMap(([e, k]) => Array(k).fill(e));
    const { rows: [{ etat }] } = await sql.query(`SELECT "${program}"."FUNC_PRG_etat_projet"($1, $2, $3, $4) AS etat`, [doing, blocked, done, etats.length]);
    assert.equal(etat, deriveProjectStatus(etats), JSON.stringify(etats));
  }

  // 3. Le rôle décide.
  const refusPilotage = await dire(collegue, 'CHUB.CYCLE.CONFIGURER', { anchorDay: 5 }, { expectedRevision: 1 });
  assert.equal(refusPilotage.status, 403, JSON.stringify(refusPilotage.body));
  const { rows: [{ revision }] } = await sql.query(`SELECT revision FROM "${program}"."MB_budget_participants" WHERE id = $1`, [invitation.membreId]);
  await faire(pilote, 'CHUB.FAMILLE.MEMBRES.MODIFIER', { id: invitation.membreId, role: 'observateur' }, { expectedRevision: Number(revision) });
  const refusObservateur = await dire(collegue, 'CHUB.TACHES.CREER', { title: 'Interdite', projectId: projetId }, { requestKey: key('equipe') });
  assert.equal(refusObservateur.status, 403);
  assert.equal((await dire(collegue, 'CHUB.TACHES.VUE_ENSEMBLE.LIRE')).status, 200, 'Un observateur lit toujours');

  // 4. Un projet de Programme financé par le même moteur que les projets de BPM.
  const [prg] = (await lire(pilote, 'CHUB.PRG.PROJETS.LISTER', { programId: cockpit.programmes[0].id })).items;
  const enveloppe = await faire(pilote, 'CHUB.PRG.PROJETS.ENVELOPPE.CREER', { id: prg.id, amount: 5_000 });
  assert.equal(enveloppe.replayed, false);
  const budget = await lire(collegue, 'CHUB.PRG.PROJETS.BUDGET.LIRE', { id: prg.id });
  assert.equal(budget.hasEnvelope, true);

  // L'argent des projets : un projet sans budget n'a aucun montant, le total ne compte que les projets dotés.
  const argent = await lire(collegue, 'CHUB.PRG.PROJETS.LISTER', { programId });
  const ligne = argent.items.find((p) => p.id === prg.id).budget;
  assert.deepEqual([ligne.ceilingCents, ligne.paidCents, ligne.engagedCents, ligne.consommePct, ligne.state], [500_000, 0, 0, 0, 'ok']);
  const sansBudget = argent.items.find((p) => p.budget.projetsDotes === 0).budget;
  assert.deepEqual([sansBudget.ceilingCents, sansBudget.consommePct, sansBudget.state], [null, null, 'unallocated']);
  const somme = (champ) => argent.items.reduce((total, p) => total + (p.budget[champ] ?? 0), 0);
  for (const champ of ['ceilingCents', 'paidCents', 'engagedCents', 'remainingCents', 'projetsDotes']) assert.equal(argent.total[champ], somme(champ), champ);

  // « Ce qui t'attend » : le jalon en retard passe devant la tâche en retard, et l'étape suivante est le prochain jalon.
  const tacheDatee = (title, dueDate, isMilestone) => faire(pilote, 'CHUB.PRG.TACHES.CREER', { projectId: prg.id, title, dueDate, isMilestone });
  await tacheDatee('Tâche oubliée', '2020-01-01', false);
  await tacheDatee('Jalon manqué', '2020-02-01', true);
  await tacheDatee('Échéance du jour', today(), false);
  await tacheDatee('Jalon du jour', today(), true);
  const pilotage = await lire(collegue, 'CHUB.PRG.COCKPIT.LIRE', { programId });
  const titres = pilotage.attention.map((a) => a.title);
  assert.ok(titres.indexOf('Jalon manqué') >= 0 && titres.indexOf('Jalon manqué') < titres.indexOf('Tâche oubliée'), titres.join(', '));
  assert.ok(pilotage.attention.find((a) => a.title === 'Jalon manqué').joursRetard > 2000);
  assert.ok(pilotage.attention.some((a) => a.nature === 'decision') && pilotage.attention.some((a) => a.nature === 'risque'));
  assert.equal(pilotage.attention[0].total, pilotage.attention.length);
  assert.equal(pilotage.prochaineEtape.title, 'Jalon du jour');
  assert.equal(pilotage.budget.ceilingCents, argent.total.ceilingCents);

  // 5. Chaque jambe garde ses données et son moteur.
  const copie = schemaFinancementDe(program);
  const compter = async (schema, table) => (await sql.query(`SELECT count(*)::int AS n FROM "${schema}"."${table}"`)).rows[0].n;
  const { rows: enveloppes } = await sql.query(`SELECT id FROM "${copie}"."F_envelopes" WHERE id = $1`, [enveloppe.envelopeId]);
  assert.equal(enveloppes.length, 1, 'L’enveloppe du projet de Programme vit dans la copie du moteur propre à la Jambe 2');
  assert.equal(await compter(schemaFinancementDe(base.schema), 'F_envelopes'), 0);
  assert.equal(await compter(base.schema, 'MP_core_projects'), 0);
  assert.equal((await verifierMoteurExploitation(sql, base.schema)).anomalies, 0);
});

test('Jambe 2 : l’écran Équipe part d’un compte neuf, et les Règles ne changent que cette jambe', async (t) => {
  const { base, program, socle, sql, dire, faire, lire } = await servirJambe2(t);
  const [cheffe, arrivant] = ['usr_cheffe', 'usr_arrivant'];
  for (const [id, label] of [[cheffe, 'Cheffe'], [arrivant, 'Arrivant']]) await socle.modules.users.assurerProfilSso({ id, label, userType: 'individuel' });

  // 1. Un compte qui n'a encore rien préparé voit « pas d'équipe », puis en ouvre une.
  assert.equal((await lire(cheffe, 'CHUB.FAMILLE.FOYER.LIRE')).foyer, null);
  await faire(cheffe, 'CHUB.FAMILLE.FOYER.CREER', { nom: 'Équipe plateforme', pilote: { nom: 'Cheffe' } });
  const espace = await lire(cheffe, 'CHUB.FAMILLE.FOYER.LIRE');
  assert.deepEqual([espace.foyer.nom, espace.droits.configurer], ['Équipe plateforme', true]);

  // 2. Le code se lit dans la liste des membres, par les seuls pilotes, tant que la personne n'est pas arrivée.
  await faire(cheffe, 'CHUB.FAMILLE.MEMBRES.INVITER', { nom: 'Arrivant', role: 'observateur' });
  const membreDe = async (userId) => (await lire(userId, 'CHUB.FAMILLE.MEMBRES.LIRE')).membres.find((m) => m.nom === 'Arrivant');
  const invite = await membreDe(cheffe);
  assert.equal(invite.statut, 'invite');
  await faire(arrivant, 'CHUB.FAMILLE.MEMBRES.REJOINDRE', { code: invite.codeInvitation });
  const present = await membreDe(arrivant);
  assert.deepEqual([present.statut, present.moi, present.codeInvitation], ['actif', true, null]);
  assert.equal((await lire(arrivant, 'CHUB.FAMILLE.FOYER.LIRE')).droits.configurer, false);

  // 3. Retirée, la personne ne voit plus l'équipe ; réinvitée, elle reçoit un nouveau code.
  const modifier = async (statut) => faire(cheffe, 'CHUB.FAMILLE.MEMBRES.MODIFIER', { id: invite.id, statut }, { expectedRevision: (await membreDe(cheffe)).revision });
  await modifier('retire');
  assert.equal((await lire(arrivant, 'CHUB.FAMILLE.FOYER.LIRE')).foyer, null);
  await modifier('invite');
  const nouveau = (await membreDe(cheffe)).codeInvitation;
  assert.ok(nouveau && nouveau !== invite.codeInvitation);

  // 4. Une règle se change dans la base de la Jambe 2, et seulement là.
  const regles = await lire(cheffe, 'CHUB.ADMIN.PARAMETRES.LISTER');
  const regle = regles.find((p) => p.type === 'boolean' && p.key.startsWith('financement.'));
  assert.ok(regle, 'Programme a des règles d’argent à régler');
  const reglee = await faire(cheffe, 'CHUB.ADMIN.PARAMETRE.MODIFIER', { key: regle.key, value: !regle.value }, { expectedRevision: regle.revision });
  assert.equal(reglee.parameter.value, !regle.value);
  const compter = async (schema) => (await sql.query(`SELECT count(*)::int AS n FROM "${schema}"."REG_parameters" WHERE id = $1 OR key = $1`, [regle.key])).rows[0].n;
  assert.deepEqual([await compter(program), await compter(base.schema)], [1, 0]);
  const perimee = await dire(cheffe, 'CHUB.ADMIN.PARAMETRE.MODIFIER', { key: regle.key, value: regle.value }, { expectedRevision: regle.revision });
  assert.equal(perimee.status, 409, 'Deux personnes ne s’écrasent pas');
});

test('Équipe : les gestes de pilotage sont ceux qui engagent toute l’équipe', () => {
  for (const pattern of ['/api/mon-projet-de-vie/closing/finalize', '/api/mon-projet-de-vie/cycle', '/api/financement/requests/:id/decide',
    '/api/mon-projet-de-vie/project-budgets/:id/allocation', '/api/programme/projets/:id/enveloppe', '/api/mon-projet-de-vie/patrimoine/assets/:id/dispose']) {
    assert.ok(estGesteDePilotage(pattern), pattern);
  }
  for (const pattern of ['/api/tasks', '/api/mon-projet-de-vie/operations', '/api/mon-projet-de-vie/cycle/open', '/api/programme/taches/:id/statut', '/api/ops/tickets']) {
    assert.ok(!estGesteDePilotage(pattern), pattern);
  }
});
