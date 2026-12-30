// Champs obligatoires (Réglages › Champs obligatoires). Deux garanties :
//   1. le catalogue dit vrai : chaque champ « exigé par le système » est refusé quand il manque, chaque autre est accepté
//      vide, demande par demande, en rejouant le scénario des contrats avec un champ en moins (écriture interrompue) ;
//   2. un champ rendu obligatoire est refusé vide à l'entrée du CHUB, à la création comme à la modification.
import test from 'node:test';
import assert from 'node:assert/strict';
import { createServer } from 'node:http';
import { photoDesChampsChub } from '../scripts/champs-chub.mjs';
import { createChampsObligatoires, verifierFormulaires } from '../../m_moteur/api/m_settings/m_required_fields.mjs';
import { createHttpHandler } from '../../m_moteur/api/m_services/m_http.mjs';
import { createChubClient } from '../../m_moteur/api/m_services/m_chub_client.mjs';
import { CHUB_CATALOGUE } from '../src/produit/chub-catalogue.mjs';
import { FORMULAIRES } from '../src/produit/champs-obligatoires.mjs';
import { createSocle } from '../../m_moteur/api/m_index.mjs';
import { SOCLE_MODULES } from '../src/modules/index.mjs';
import { ouvrirBaseEssai } from '../../m_moteur/base-de-donnees/m_test_database.mjs';

const INTERROMPUE = 'INJECTED_INTERRUPTION';

test('chaque statut du catalogue correspond à ce que les services exigent', { timeout: 300_000 }, async () => {
  const client = createChubClient({ base: 'http://chub.local', catalogue: CHUB_CATALOGUE });
  const parCreation = new Map(FORMULAIRES.flatMap((f) => f.creations.map((code) => [code, f])));
  /** `demande|champ` → vrai si la demande est refusée sans ce champ, au moins une fois dans le scénario. */
  const refuses = new Map();
  await photoDesChampsChub({
    async essayer(methode, adresse, corps, appeler) {
      if (methode === 'GET' || !corps || typeof corps !== 'object') return;
      const code = client.resoudreRoute(methode, adresse, corps).entry.demande;
      const formulaire = parCreation.get(code);
      if (!formulaire) return;
      const interrompu = async (c) => (await appeler({ ...c, _fault: 'champ' })).body?.error?.code === INTERROMPUE;
      if (code === 'CHUB.SESSION.INSCRIRE' || !(await interrompu(corps))) return;
      for (const champ of formulaire.champs) {
        const cles = (champ.cles ?? [champ.champ]).filter((k) => corps[k] !== undefined);
        if (!cles.length) continue;
        const sans = Object.fromEntries(Object.entries(corps).filter(([k]) => !cles.includes(k)));
        const cle = `${code}|${champ.champ}`;
        refuses.set(cle, Boolean(refuses.get(cle)) || !(await interrompu(sans)));
      }
    },
  });
  const verifies = new Set();
  for (const f of FORMULAIRES) {
    for (const code of f.creations) {
      for (const c of f.champs) {
        const refuse = refuses.get(`${code}|${c.champ}`);
        if (refuse === undefined) continue;
        verifies.add(`${f.cle}|${c.champ}`);
        // Une opération d'un projet exige son budget ET sa tâche : retirer le budget seul contredit la tâche envoyée.
        if (code === 'CHUB.ENTREE.CREER' && c.champ === 'budgetId') continue;
        assert.equal(refuse, c.statut === 'systeme', `${code}, champ ${c.champ} : le catalogue dit « ${c.statut} », le service ${refuse ? 'le refuse absent' : 'l’accepte absent'}.`);
      }
    }
  }
  const jamais = FORMULAIRES.filter((f) => f.cle !== 'compte').flatMap((f) => f.champs.map((c) => `${f.cle}|${c.champ}`)).filter((k) => !verifies.has(k));
  assert.deepEqual(jamais, ['enveloppe|fundingSource'], 'champs du catalogue que le scénario ne vérifie pas');
});

test('le catalogue des formulaires ne nomme que des demandes connues, une seule fois', () => {
  const codes = new Set(CHUB_CATALOGUE.map((e) => e.demande));
  for (const f of FORMULAIRES) for (const code of [...f.creations, ...f.modifications]) assert.ok(codes.has(code), `${f.cle} : ${code} inconnue`);
  const formulaire = { cle: 'a', creations: ['X'], modifications: [], champs: [] };
  assert.throws(() => verifierFormulaires([formulaire, formulaire]), /déclaré deux fois/);
  assert.throws(() => verifierFormulaires([formulaire, { ...formulaire, cle: 'b' }]), /autre formulaire/);
  assert.throws(() => verifierFormulaires([{ ...formulaire, champs: [{ champ: 'x', statut: 'autre' }] }]), /statut inconnu/);
  assert.equal(createChampsObligatoires([formulaire]).concerne('Y'), false);
});

test('un champ rendu obligatoire est exigé par le CHUB, sans gêner les autres saisies', async (t) => {
  const essai = await ouvrirBaseEssai();
  const socle = await createSocle({ pgUrl: essai.url, modules: SOCLE_MODULES });
  const serveur = createServer(createHttpHandler(socle));
  await new Promise((r) => serveur.listen(0, '127.0.0.1', r));
  t.after(async () => { serveur.close(); await socle.close(); await essai.close?.(); });
  const chub = createChubClient({ base: `http://127.0.0.1:${serveur.address().port}`, catalogue: CHUB_CATALOGUE });
  let n = 0;
  const { userId } = await socle.modules.users.createUser({ requestKey: 'obligatoires-user', label: 'Essai', userType: 'individuel', openingStock: 100 });
  const demander = async (code, entree = {}, contexte = {}) => {
    const r = await chub.demande(code, { entree, contexte: { requestKey: `obligatoire-${(n += 1)}`, ...contexte }, userId });
    return { status: r.status, corps: r.body, erreur: r.body?.error };
  };
  const cle = 'chub.champsObligatoires';
  const regler = async (value) => {
    const { corps } = await demander('CHUB.REGLAGES.CHAMPS_OBLIGATOIRES.LIRE');
    return demander('CHUB.ADMIN.PARAMETRE.MODIFIER', { key: cle, value }, { expectedRevision: corps.parametre.revision });
  };
  const projet = (plus = {}) => demander('CHUB.PROJETS.CREER', { title: 'Jardin', ...plus });

  await t.test('rien n’est obligatoire d’origine en plus du système', async () => {
    const { corps } = await demander('CHUB.REGLAGES.CHAMPS_OBLIGATOIRES.LIRE');
    assert.deepEqual(corps.formulaires.map((f) => f.cle), FORMULAIRES.map((f) => f.cle));
    assert.ok(corps.formulaires.every((f) => f.champs.every((c) => c.obligatoire === (c.statut === 'systeme'))));
    assert.equal((await projet()).status < 300, true);
  });

  await t.test('un réglage inconnu, en double ou exigé par le système est refusé', async () => {
    for (const value of [{ inconnu: ['note'] }, { projet: ['title'] }, { projet: ['dueDate', 'dueDate'] }, { projet: 'dueDate' }]) {
      assert.equal((await regler(value)).erreur?.code, 'VALIDATION', JSON.stringify(value));
    }
  });

  await t.test('à la création, le champ absent ou vide est refusé et nommé', async () => {
    assert.equal((await regler({ projet: ['dueDate', 'description'], operation: ['note', 'endDate'] })).erreur, undefined);
    const absent = await projet({ description: 'Potager' });
    assert.equal(absent.status, 400);
    assert.equal(absent.erreur.details.field, 'dueDate');
    assert.match(absent.erreur.message, /« Échéance » est obligatoire/);
    assert.equal((await projet({ description: '   ', dueDate: '2030-01-01' })).erreur?.details.field, 'description');
    assert.equal((await projet({ description: 'Potager', dueDate: '2030-01-01' })).erreur, undefined);
  });

  await t.test('à la modification, seul un champ envoyé vide est refusé', async () => {
    const { corps } = await projet({ description: 'Potager', dueDate: '2030-01-01' });
    const id = corps.coreProjectId;
    const revision = () => socle.store.within(userId, () => socle.stateOf({ userId }).coreProjects[id].revision);
    assert.equal((await demander('CHUB.NOYAU.PROJETS.MODIFIER', { id, title: 'Verger' }, { expectedRevision: await revision() })).erreur, undefined);
    assert.equal((await demander('CHUB.NOYAU.PROJETS.MODIFIER', { id, dueDate: null }, { expectedRevision: await revision() })).erreur?.details.field, 'dueDate');
  });

  await t.test('la dernière échéance n’est demandée que pour une opération qui revient', async () => {
    const operation = { direction: 'charge', label: 'Pain', amount: 3, costCenterRef: 'std:alimentation', note: 'Marché' };
    assert.equal((await demander('CHUB.ENTREE.CREER', { ...operation, date: '2030-01-05' })).erreur, undefined);
    assert.equal((await demander('CHUB.ENTREE.CREER', { ...operation, cadence: 'monthly', firstDate: '2030-01-05' })).erreur?.details.field, 'endDate');
  });

  await t.test('le démarrage du site annonce les champs, et un retour à l’origine les libère', async () => {
    const { corps } = await demander('CHUB.REGLAGES.BOOTSTRAP.LIRE');
    assert.deepEqual(corps.champsObligatoires, { projet: ['dueDate', 'description'], operation: ['note', 'endDate'] });
    assert.equal((await regler({})).erreur, undefined);
    assert.equal((await projet()).erreur, undefined);
  });
});
