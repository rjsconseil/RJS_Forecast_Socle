// Base commune des données des applications autonomes : natures et tables AA_, catalogue commun en lecture seule,
// liens contrôlés vers le noyau, cloisonnement par user, instanciation idempotente (docs/ARCHITECTURE.md §20.2).
import test from 'node:test';
import assert from 'node:assert/strict';
import { createSocle } from '../../m_moteur/api/m_index.mjs';
import { ouvrirBaseEssai } from '../../m_moteur/base-de-donnees/m_test_database.mjs';
import { SOCLE_MODULES } from '../src/modules/index.mjs';
import { createApplicationsModule } from '../src/modules/applications/index.mjs';
import { tableOf } from '../../m_moteur/api/m_storage/m_table_names.mjs';
import { key, makeUser, vue } from './helpers.mjs';

const ESSAI = {
  application: 'essai', section: 'projets', libelle: 'Application d’essai',
  regles: 'essaiRefRegles',
  collections: {
    essaiRefLivrables: { nature: 'essaiRefLivrable', prefixe: 'aaerl', catalogue: true, champs: { code: { type: 'texte' }, nom: { type: 'texte' } } },
    essaiRefRegles: { nature: 'essaiRefRegle', prefixe: 'aaerr', catalogue: true, champs: { code: { type: 'texte' }, declencheur: { type: 'texte' }, cible: { type: 'texte' }, refCode: { type: 'texte' }, multiplicite: { type: 'texte' }, valeurs: { type: 'json' } } },
    essaiDossiers: { nature: 'essaiDossier', prefixe: 'aaedo', unique: ['projectId'], liens: { projectId: { nature: 'coreProject', obligatoire: true } }, champs: { etat: { type: 'choix', valeurs: ['ouvert', 'clos'] } } },
    essaiLivrables: { nature: 'essaiLivrable', prefixe: 'aaeli', liens: { projectId: { nature: 'coreProject', obligatoire: true } }, champs: { etapeId: { type: 'texte' }, statut: { type: 'choix', valeurs: ['a-faire', 'approuve'] } } },
  },
  catalogue: {
    version: 'essai-1',
    lignes: {
      essaiRefLivrables: [{ code: 'cas', nom: 'Cas d’affaire' }, { code: 'plan-etape', nom: 'Plan d’étape' }],
      essaiRefRegles: [
        { code: 'r1', declencheur: 'creation-dossier', cible: 'essaiLivrables', refCode: 'cas', multiplicite: 'projet', valeurs: { statut: 'a-faire' } },
        { code: 'r2', declencheur: 'ouverture-etape', cible: 'essaiLivrables', refCode: 'plan-etape', multiplicite: 'etape', valeurs: { statut: 'a-faire' } },
      ],
    },
  },
  reglages: {
    parametres: [
      { cle: 'joursDAlerte', libelle: 'Jours avant l’alerte', description: 'Nombre de jours avant qu’une étape ne passe en alerte.', type: 'entier', defaut: 7, min: 1, max: 60, unite: 'j' },
      { cle: 'methode', libelle: 'Méthode', description: 'Méthode de conduite par défaut.', type: 'choix', valeurs: ['prince2', 'agile'], defaut: 'prince2' },
    ],
    listes: [{ cle: 'etats', libelle: 'États d’un dossier', valeurs: [{ cle: 'ouvert', libelle: 'Ouvert' }, { cle: 'clos', libelle: 'Clos' }] }],
    calculs: [{ cle: 'avancement', libelle: 'Avancement du dossier', description: 'Part des livrables approuvés.', formule: 'approuves / total * 100', unite: '%', decimales: 1,
      entrees: { approuves: { libelle: 'Livrables approuvés', exemple: 3 }, total: { libelle: 'Livrables', exemple: 4 } } }],
  },
};

async function socleEssai() {
  const modules = [...SOCLE_MODULES.filter((m) => m.id !== 'applications'), createApplicationsModule([ESSAI])];
  const socle = await createSocle({ pgUrl: (await ouvrirBaseEssai({ modules })).url, modules });
  await vue(socle);
  return socle;
}

test('applications autonomes : tables AA_ + préfixe de la section, catalogue commun en lecture seule', async () => {
  const socle = await socleEssai();
  try {
    assert.equal(tableOf('essaiDossiers'), 'AA_MP_essai_dossiers');
    const aa = socle.modules.applications;
    const { ctx } = await makeUser(socle);
    assert.deepEqual(aa.list(ctx, 'essai', 'essaiRefLivrables').items.map((r) => r.code), ['cas', 'plan-etape']);
    assert.equal(aa.list(ctx, 'essai', 'essaiRefLivrables').items[0].catalogue, 'essai-1');
    await assert.rejects(aa.create(ctx, 'essai', 'essaiRefLivrables', { requestKey: key(), code: 'x' }), /se lit seulement/);
    assert.equal(aa.describe()[0].collections.length, 4);
    // Le catalogue des sections liste à part les natures des applications autonomes.
    const projets = socle.registry.sections().sections.find((s) => s.key === 'projets');
    assert.ok(projets.applicationKinds.some((k) => k.kind === 'essaiDossier'));
    assert.ok(!projets.kinds.some((k) => k.kind === 'essaiDossier'));
    // Le remplissage du catalogue est la seule écriture de démarrage, une seule fois.
    assert.equal(socle.state.journal.filter((j) => j.command === 'aa.catalogue.sync').length, 1);
  } finally { await socle.close(); }
});

test('applications autonomes : liens contrôlés vers le noyau, unicité, révision et cloisonnement par user', async () => {
  const socle = await socleEssai();
  try {
    const aa = socle.modules.applications;
    const { ctx } = await makeUser(socle);
    const { ctx: autre } = await makeUser(socle, { label: 'U2' });
    const project = (await socle.modules.core.createCoreProject(ctx, { requestKey: key('p'), title: 'Projet A' })).project;
    await assert.rejects(aa.create(ctx, 'essai', 'essaiDossiers', { requestKey: key() }), /obligatoire/);
    await assert.rejects(aa.create(ctx, 'essai', 'essaiDossiers', { requestKey: key(), projectId: 'prj_inconnu' }), /n'existe pas/);
    await assert.rejects(aa.create(autre, 'essai', 'essaiDossiers', { requestKey: key(), projectId: project.id }), /n'existe pas|users différents/);
    const { item } = await aa.create(ctx, 'essai', 'essaiDossiers', { requestKey: key(), projectId: project.id, etat: 'ouvert', inconnu: 'ignoré' });
    assert.match(item.id, /^aaedo_/);
    assert.equal(item.application, 'essai');
    assert.equal(item.inconnu, undefined);
    await assert.rejects(aa.create(ctx, 'essai', 'essaiDossiers', { requestKey: key(), projectId: project.id }), /déjà un/);
    await assert.rejects(aa.update(ctx, 'essai', 'essaiDossiers', item.id, { etat: 'perdu', expectedRevision: 1 }), /doit valoir/);
    const updated = (await aa.update(ctx, 'essai', 'essaiDossiers', item.id, { etat: 'clos', expectedRevision: 1 })).item;
    assert.equal(updated.revision, 2);
    assert.equal(aa.list(autre, 'essai', 'essaiDossiers').items.length, 0);
  } finally { await socle.close(); }
});

test('applications autonomes : instanciation par règles du catalogue, sans doublon, par projet ou par étape', async () => {
  const socle = await socleEssai();
  try {
    const aa = socle.modules.applications;
    const { ctx } = await makeUser(socle);
    const project = (await socle.modules.core.createCoreProject(ctx, { requestKey: key('p'), title: 'Projet B' })).project;
    const first = await aa.provision(ctx, 'essai', { declencheur: 'creation-dossier', projectId: project.id });
    assert.equal(first.created.length, 1);
    assert.equal((await aa.provision(ctx, 'essai', { declencheur: 'creation-dossier', projectId: project.id })).created.length, 0);
    await assert.rejects(aa.provision(ctx, 'essai', { declencheur: 'ouverture-etape', projectId: project.id }), /etapeId obligatoire/);
    await aa.provision(ctx, 'essai', { declencheur: 'ouverture-etape', projectId: project.id, etapeId: 'etape-1' });
    await aa.provision(ctx, 'essai', { declencheur: 'ouverture-etape', projectId: project.id, etapeId: 'etape-2' });
    const rows = aa.list(ctx, 'essai', 'essaiLivrables', { projectId: project.id }).items;
    assert.deepEqual(rows.map((r) => `${r.refCode}:${r.etapeId ?? '-'}:${r.statut}`).sort(), ['cas:-:a-faire', 'plan-etape:etape-1:a-faire', 'plan-etape:etape-2:a-faire']);
    assert.ok(rows.every((r) => r.catalogue === 'essai-1'));
  } finally { await socle.close(); }
});

test('applications autonomes : une déclaration invalide est refusée au démarrage', () => {
  assert.throws(() => createApplicationsModule([{ ...ESSAI, section: 'inconnue' }]), /section inconnue/);
  assert.throws(() => createApplicationsModule([{ application: 'x', section: 'projets', collections: { tasks: { nature: 'xTask', prefixe: 'aaxt' } } }]), /appartient déjà au socle/);
  assert.throws(() => createApplicationsModule([{ application: 'x', section: 'projets', collections: { xRows: { nature: 'xRow', prefixe: 'bad' } } }]), /préfixe/);
  assert.throws(() => createApplicationsModule([{ application: 'x', section: 'projets', collections: { journal: { nature: 'xJournal', prefixe: 'aaxj' } } }]), /réservé/);
});

test('applications autonomes : paramètres, listes et calculs déclarés, pilotés par Réglages (REG_parameters, clés aa.<appli>)', async () => {
  const socle = await socleEssai();
  try {
    const admin = socle.modules.administration;
    const aa = socle.modules.applications;
    const { ctx } = await makeUser(socle);
    // Paramètres : enregistrés sous aa.essai.<clé>, rangés dans la famille de l'application.
    const p = socle.parameters.effective(socle.stateOf({}), 'aa.essai.joursDAlerte');
    assert.equal(p.group, 'Application Application d’essai');
    assert.equal(p.value, 7);
    assert.deepEqual(socle.parameters.effective(socle.stateOf({}), 'aa.essai.methode').choices, ['prince2', 'agile']);
    await assert.rejects(admin.setParameter('aa.essai.joursDAlerte', { value: 90, expectedRevision: 0 }), /maximale/);
    await assert.rejects(admin.setParameter('aa.essai.methode', { value: 'cascade', expectedRevision: 0 }), /parmi/);
    await admin.setParameter('aa.essai.joursDAlerte', { value: 10, expectedRevision: 0 });
    // Liste : même mécanisme que les listes du socle (Formats et listes), réglée par son paramètre liste.aa.essai.etats.
    const liste = admin.listesSysteme({}).listes.find((l) => l.key === 'aa.essai.etats');
    assert.equal(liste.famille, 'Application Application d’essai');
    await admin.setParameter('liste.aa.essai.etats', { value: [{ cle: 'clos', libelle: 'Fermé' }, { cle: 'ouvert', libelle: 'Ouvert' }], expectedRevision: 0 });
    // Calcul : formule réglable (calcul.aa.essai.avancement), évaluée par le serveur pour l'application.
    assert.ok(socle.parameters.defs.has('calcul.aa.essai.avancement'));
    assert.deepEqual(aa.calculer(ctx, 'essai', { calculs: [{ cle: 'avancement', entrees: { approuves: 1, total: 4 } }] }).resultats, [{ cle: 'avancement', valeur: 25 }]);
    await admin.setParameter('calcul.aa.essai.avancement', { value: 'approuves / total', expectedRevision: 0 });
    assert.equal(aa.calculer(ctx, 'essai', { calculs: [{ cle: 'avancement', entrees: { approuves: 1, total: 4 } }] }).resultats[0].valeur, 0.3);
    assert.throws(() => aa.calculer(ctx, 'essai', { calculs: [{ cle: 'inconnu', entrees: {} }] }), /Calcul inconnu/);
    // Lecture ouverte à tout le site : les réglages en vigueur de chaque application.
    const r = aa.reglages(ctx).applications.find((a) => a.application === 'essai');
    assert.deepEqual(r.parametres, { joursDAlerte: 10, methode: 'prince2' });
    assert.deepEqual(r.listes.etats, [{ cle: 'clos', libelle: 'Fermé' }, { cle: 'ouvert', libelle: 'Ouvert' }]);
    assert.deepEqual(r.calculs.map((c) => c.cle), ['avancement']);
    // Une seule table de réglages : la ligne est dans REG_parameters, tracée au journal des réglages.
    assert.equal(tableOf('parameters'), 'REG_parameters');
    assert.ok(admin.settingsJournal({}).entries.some((e) => e.key === 'aa.essai.joursDAlerte'));
  } finally {
    await socle.close?.();
  }
});

test('applications autonomes : des réglages mal déclarés sont refusés au démarrage', () => {
  const base = { application: 'y', section: 'projets', collections: {} };
  assert.throws(() => createApplicationsModule([{ ...base, reglages: { parametres: [{ cle: 'x', libelle: 'X', description: 'd', type: 'couleur', defaut: 1 }] } }]), /type inconnu/);
  assert.throws(() => createApplicationsModule([{ ...base, reglages: { parametres: [{ cle: 'x', libelle: 'X', description: 'd', type: 'choix', valeurs: ['a'], defaut: 'b' }] } }]), /un choix liste ses valeurs/);
  assert.throws(() => createApplicationsModule([{ ...base, reglages: { listes: [{ cle: 'l', libelle: 'L', valeurs: [] }] } }]), /valeurs \{ cle, libelle \}/);
  assert.throws(() => createApplicationsModule([{ ...base, reglages: { calculs: [{ cle: 'c', libelle: 'C', description: 'd', formule: 'a + b', entrees: { a: {} } }] } }]), /entrée inconnue « b »/);
  assert.throws(() => createApplicationsModule([{ ...base, reglages: { parametres: [{ cle: 'x', libelle: 'X', description: 'd', type: 'entier', defaut: 1 }], listes: [{ cle: 'x', libelle: 'X', valeurs: [{ cle: 'a', libelle: 'A' }] }] } }]), /en double/);
});

test('applications autonomes · une extension ne peut masquer une application, une nature ou un champ géré', () => {
  const app = (application, name, champs = {}, liens = {}) => ({
    application, collections: { [name]: { nature: 'objetEssai', prefixe: 'aaxy', champs, liens } },
  });
  const first = app('demo', 'objetsEssai');
  assert.throws(() => createApplicationsModule([first, first]), /Application autonome déjà déclarée/);
  assert.throws(() => createApplicationsModule([first, app('autre', 'autresObjets')]), /Nature déjà déclarée/);
  for (const field of ['userId', 'revision', 'id', 'provenance', 'application', 'expectedRevision']) {
    assert.throws(() => createApplicationsModule([app('demo', 'objetsEssai', { [field]: { type: 'texte' } })]), /champ réservé/);
  }
  assert.throws(() => createApplicationsModule([app('demo', 'objetsEssai', {}, { id: { nature: 'task' } })]), /champ réservé/);
  assert.throws(() => createApplicationsModule([app('demo', 'objetsEssai', { taskId: { type: 'texte' } }, { taskId: { nature: 'task' } })]), /champ et lien/);
});
