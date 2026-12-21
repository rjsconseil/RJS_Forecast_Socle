// RJSF TM › contenus des interfaces : un contenu standard (BPM-Astra) et un fork par interface spécifique
// (api/src/socle/rjsf-texte/contenus/<interface>/). Un fork part de tout le standard et ne garde que ses différences.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { existsSync, readFileSync } from 'node:fs';
import { makeSocle } from './helpers.mjs';
import {
  DICTIONNAIRE_ORIGINE, FORKS, INTERFACES_SPECIFIQUES, TEXTES_ORIGINE, dansLInterface, interfaceCourante,
  parametreDesMots, parametreDesTextes, texteDuSite, terme,
} from '../src/moteur/m_services/m_texte/m_index.mjs';
import { catalogueDuSite } from '../src/moteur/m_services/m_texte/m_catalogue_du_site.mjs';

const dossier = (id) => new URL(`../src/produit/textes/contenus/${id}/`, import.meta.url);

test('contenus : un dossier standard et un dossier par interface spécifique, mêmes fichiers', () => {
  for (const f of ['textes-du-site.json', 'ambiguites.json']) assert.ok(existsSync(new URL(f, dossier('standard'))), `standard/${f}`);
  assert.ok(existsSync(new URL('../../shared/rjsf-texte/dictionnaire-du-socle.json', import.meta.url)), 'shared/rjsf-texte/dictionnaire-du-socle.json');
  assert.ok(INTERFACES_SPECIFIQUES.includes('mon-projet-de-vie'));
  assert.ok(!INTERFACES_SPECIFIQUES.includes('standard'));
  for (const id of INTERFACES_SPECIFIQUES) {
    for (const f of ['textes-du-site.json', 'dictionnaire-du-socle.json']) {
      const contenu = JSON.parse(readFileSync(new URL(f, dossier(id)), 'utf8'));
      assert.equal(contenu.interface, id, `${id}/${f} : champ interface`);
    }
  }
});

test('contenus : un fork ne garde que ses différences (jamais une copie du standard)', () => {
  const standard = new Map(TEXTES_ORIGINE.map((t) => [t.cle, t.texte]));
  const textesStandard = new Set(standard.values());
  for (const id of INTERFACES_SPECIFIQUES) {
    const fork = FORKS[id];
    assert.equal(new Set(fork.textes.map((t) => t.cle)).size, fork.textes.length, `${id} : une clé une fois`);
    for (const t of fork.textes) {
      if (standard.has(t.cle)) assert.notEqual(t.texte, standard.get(t.cle), `${id} : ${t.cle} recopie le standard`);
      else {
        assert.ok(fork.familles.includes(t.famille), `${id} : ${t.cle}, famille « ${t.famille} » à déclarer dans familles`);
        // Un texte propre qui dit mot pour mot un texte standard est une copie : l'interface emploie la clé standard.
        assert.ok(!textesStandard.has(t.texte), `${id} : ${t.cle} recopie un texte standard, employer sa clé`);
      }
    }
    for (const m of fork.mots) {
      const s = DICTIONNAIRE_ORIGINE[m.cle];
      assert.ok(s, `${id} : ${m.cle} n’est pas un terme standard`);
      assert.ok(m.mot !== s.mot || (m.genre && m.genre !== s.genre) || (m.pluriel && m.pluriel !== s.pluriel), `${id} : ${m.cle} recopie le standard`);
    }
  }
});

test('contenus : le site embarque le fork d’origine de chaque interface', () => {
  const site = JSON.parse(catalogueDuSite());
  assert.deepEqual(Object.keys(site.interfaces).sort(), [...INTERFACES_SPECIFIQUES]);
});

test('contenus : le moteur compose avec le fork de l’interface en cours, puis le standard', async () => {
  const { socle } = await makeSocle();
  const admin = socle.modules.administration;
  const id = 'mon-projet-de-vie';
  const cle = 'meteo.regle.eclaircies';
  const standard = texteDuSite(cle);
  assert.equal(interfaceCourante(), null);

  // Le fork réécrit un texte et un terme ; l'interface standard n'en voit rien.
  await admin.setParameter(parametreDesTextes(id), { value: [{ cle, texte: 'Tout va bien dans {terme:TS_Cycle|le}.' }], expectedRevision: 0 });
  await admin.setParameter(parametreDesMots(id), { value: [{ cle: 'TS_Cycle', mot: 'Saison', genre: 'f' }], expectedRevision: 0 });
  socle.stateOf({});
  assert.equal(texteDuSite(cle), standard);
  assert.equal(dansLInterface(id, () => texteDuSite(cle)), 'Tout va bien dans la saison.');
  assert.equal(dansLInterface(id, () => terme('TS_Cycle', 'un')), 'une saison');
  assert.equal(terme('TS_Cycle', 'un'), 'un cycle');
  // Un texte que le fork ne réécrit pas suit le standard ; une interface inconnue prend le standard.
  const autre = TEXTES_ORIGINE.find((t) => t.cle.startsWith('meteo.') && t.cle !== cle).cle;
  assert.equal(dansLInterface(id, () => texteDuSite(autre)), texteDuSite(autre));
  assert.equal(dansLInterface('licorne', () => texteDuSite(cle)), standard);

  // Le site reçoit les forks en vigueur avec les textes standard.
  const lu = admin.textes({});
  assert.equal(lu.interfaces[id].textes[cle], 'Tout va bien dans {terme:TS_Cycle|le}.');
  assert.equal(lu.interfaces[id].mots.TS_Cycle.mot, 'Saison');
  // Réglages › RJSF TM › Contenus des interfaces lit chaque fork.
  const c = admin.rjsfTexte({}).contenusDesInterfaces.interfaces.find((x) => x.id === id);
  assert.equal(c.textes.value.length, 1);
  assert.equal(c.mots.value[0].cle, 'TS_Cycle');

  // Validation : une clé inconnue, une valeur absente du texte d'origine, un terme inconnu sont refusés.
  await assert.rejects(admin.setParameter(parametreDesTextes(id), { value: [{ cle: 'licorne', texte: 'x' }], expectedRevision: 1 }), /Contenu de « Mon projet de vie »/);
  await assert.rejects(admin.setParameter(parametreDesTextes(id), { value: [{ cle, texte: '{inconnue}' }], expectedRevision: 1 }), /n’existe pas/);
  await assert.rejects(admin.setParameter(parametreDesMots(id), { value: [{ cle: 'TS_Licorne', mot: 'x' }], expectedRevision: 1 }), /Dictionnaire de « Mon projet de vie »/);
});

test('Mon projet de vie : aucun message écrit en dur dans le code de ses écrans (tout passe par une clé de texte)', async () => {
  const { messagesEnDur } = await import('../../scripts/messages-en-dur.mjs');
  const app = new URL('../../web/src/app/mon-projet-de-vie/', import.meta.url).pathname;
  const trouves = ['pages', 'cadre'].flatMap((d) => messagesEnDur(app + d));
  assert.deepEqual(trouves, [], 'passer par texteDuSite(clé) : le texte va dans contenus/mon-projet-de-vie/textes-du-site.json');
});

test('BPM (écrans du standard) : aucun message écrit en dur dans son code (tout passe par une clé de texte)', async () => {
  const { messagesEnDur } = await import('../../scripts/messages-en-dur.mjs');
  const bpm = new URL('../../web/src/app/bpm/', import.meta.url).pathname;
  // Hors affichage : nom de jeton d'injection Angular, règles du lexique des développeurs (docs/LORE-BPM.md).
  const horsAffichage = /\/(projects\/project-page-host|ui\/bpm-page-path|ui\/lexicon)\.ts:/;
  const trouves = messagesEnDur(bpm).filter((m) => !horsAffichage.test(String(m)));
  assert.deepEqual(trouves, [], 'passer par texteDuSite(clé) : le texte va dans contenus/standard/textes-du-site.json');
});

test('les libellés renommés conservent les personnalisations du site et de chaque interface sans réécrire les archives', async () => {
  const { Parameters } = await import('../src/moteur/m_reglages/m_parametres.mjs');
  const { registerTextes, textesEnVigueur, forksEnVigueur, TEXTES_PARAMETER } = await import('../src/moteur/m_services/m_texte/m_catalogue.mjs');
  const params = new Parameters({});
  registerTextes(params);
  const id = 'mon-projet-de-vie';
  const cle = 'libelle.bpm.expenses.poste';
  const etat = { parameters: {
    [TEXTES_PARAMETER]: { value: [{ cle, texte: 'Poste du site' }] },
    [parametreDesTextes(id)]: { value: [{ cle, texte: 'Mon poste' }] },
  } };
  assert.equal(textesEnVigueur(params, etat)['libelle.budget.mouvements.poste'], 'Poste du site');
  const fork = forksEnVigueur(params, etat)[id];
  assert.equal(fork.textes['libelle.budget.mouvements.poste'], 'Mon poste');
  assert.equal(fork.textes['libelle.mpv.menu.quotidien'], 'Quotidien');
  assert.equal(etat.parameters[TEXTES_PARAMETER].value[0].cle, cle);
});
