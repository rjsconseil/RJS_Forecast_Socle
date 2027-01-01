// Chaque interface ne charge que ses propres textes : le site reçoit à l'ouverture les textes communs et ceux de
// l'interface ouverte, puis demande ceux d'une autre au moment d'y entrer. L'index qui dit quel texte part avec quelle
// interface est tiré du code du site (« npm run textes:site ») : ces essais refusent qu'un écran attende un texte absent.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { createServer } from 'node:http';
import { makeSocle, socleEssai } from './helpers.mjs';
import { createHttpHandler } from '../../m_moteur/api/m_services/m_http.mjs';
import { createChubClient } from '../../m_moteur/api/m_services/m_chub_client.mjs';
import { CHUB_CATALOGUE } from '../src/produit/chub-catalogue.mjs';
import { CHUB_INTERFACES } from '../src/produit/chub-interfaces.mjs';
import { INTERFACES_A_PAQUET, INTERFACES_SPECIFIQUES, paquetDeTextes, parametreDesTextes, TEXTES_DE_TOUT_LE_SITE, TEXTES_ORIGINE, TEXTES_PARAMETER } from '../../m_moteur/api/m_services/m_text/m_index.mjs';
import { ENTREE_DU_SITE } from '../../m_moteur/api/m_services/m_text/m_site_catalog.mjs';
import { usagesDesTextes } from '../../m_moteur/api/m_services/m_text/m_site_usages.mjs';

const PROPRIETAIRE = new Map(TEXTES_DE_TOUT_LE_SITE.map((t) => [t.cle, t.interface ?? null]));
const usages = usagesDesTextes({ entree: ENTREE_DU_SITE, connues: new Set(PROPRIETAIRE.keys()) });
/** Les textes qu'une réponse apporte, rangés comme le site les lit : le standard, puis les textes propres de chaque fork. */
const textesRecus = (r) => new Set([...Object.keys(r.textes), ...Object.values(r.interfaces).flatMap((f) => Object.keys(f.textes))]);

test('paquets : chaque interface du CHUB a le sien, et le site déclare les mêmes', () => {
  const codes = CHUB_INTERFACES.map((i) => i.code).sort();
  assert.deepEqual([...INTERFACES_A_PAQUET], codes, 'interface ajoutée ou retirée : lancer « npm run textes:site »');
  assert.deepEqual([...usages.interfaces.keys()].sort(), codes);
  assert.equal(paquetDeTextes('licorne'), null);
  assert.equal(paquetDeTextes(undefined), null);
});

test('paquets : une interface reçoit tous les textes que ses écrans nomment, et aucun texte des seules autres', async () => {
  const { socle } = await makeSocle();
  const admin = socle.modules.administration;
  for (const id of INTERFACES_A_PAQUET) {
    const recus = textesRecus(admin.textes({}, { interface: id }));
    const nommes = new Set([...usages.communes, ...usages.interfaces.get(id)]);
    assert.deepEqual([...nommes].filter((cle) => !recus.has(cle)), [], `${id} : textes nommés par ses écrans et absents de son paquet`);
    const deTrop = [...recus].filter((cle) => !nommes.has(cle) && PROPRIETAIRE.get(cle) !== id && [...usages.interfaces].some(([, cles]) => cles.has(cle)));
    assert.deepEqual(deTrop, [], `${id} : textes que seules d'autres interfaces affichent`);
  }
});

test('paquets : d’une interface à l’autre, le site reçoit ce qui lui manque, une seule fois', async () => {
  const { socle } = await makeSocle();
  const admin = socle.modules.administration;
  const tout = admin.textes({});
  assert.equal(tout.paquet, null);
  assert.equal(tout.nombre, TEXTES_ORIGINE.length);
  assert.equal(Object.keys(tout.textes).length, TEXTES_ORIGINE.length, 'sans interface demandée, tout le contenu (Réglages)');
  for (const parcours of [['mon-projet-de-vie', 'famille', 'financement'], ['famille', 'financement', 'mon-projet-de-vie'], ['financement', 'mon-projet-de-vie', 'famille']]) {
    const lectures = parcours.map((id, i) => admin.textes({}, { interface: id, deja: parcours.slice(0, i) }));
    assert.deepEqual(lectures.map((r) => r.paquet), parcours);
    const cles = lectures.flatMap((r) => Object.keys(r.textes));
    assert.equal(new Set(cles).size, cles.length, `${parcours.join(' → ')} : aucun texte standard envoyé deux fois`);
    assert.deepEqual(Object.assign({}, ...lectures.map((r) => r.textes)), tout.textes, `${parcours.join(' → ')} : le catalogue entier à la fin`);
    for (const [i, id] of parcours.entries()) {
      assert.deepEqual(Object.keys(lectures[i].interfaces), Object.keys(tout.interfaces), 'une entrée par interface spécifique, vide ou non');
      if (INTERFACES_SPECIFIQUES.includes(id)) assert.deepEqual(lectures[i].interfaces[id], tout.interfaces[id], `${id} : son fork entier`);
    }
  }
});

test('paquets : un texte réglé part avec l’interface qui l’affiche ; une interface qui réécrit un texte standard garde le sien', async () => {
  const { socle } = await makeSocle();
  const admin = socle.modules.administration;
  const seulement = (id) => TEXTES_ORIGINE.find((t) => !usages.communes.has(t.cle) && [...usages.interfaces].every(([i, cles]) => cles.has(t.cle) === (i === id)) && !t.texte.includes('{')).cle;
  const deMpv = seulement('mon-projet-de-vie');
  await admin.setParameter(TEXTES_PARAMETER, { value: TEXTES_ORIGINE.map(({ cle, texte }) => ({ cle, texte: cle === deMpv ? 'Texte réglé' : texte })), expectedRevision: 0 });
  await admin.setParameter(parametreDesTextes('famille'), { value: [{ cle: deMpv, texte: 'Réécrit pour la famille' }], expectedRevision: 0 });
  const mpv = admin.textes({}, { interface: 'mon-projet-de-vie' });
  assert.equal(mpv.textes[deMpv], 'Texte réglé');
  assert.ok(!(deMpv in mpv.interfaces.famille.textes), 'la version de la famille ne regarde pas MPV');
  const famille = admin.textes({}, { interface: 'famille' });
  assert.ok(!(deMpv in famille.textes));
  assert.equal(famille.interfaces.famille.textes[deMpv], 'Réécrit pour la famille');
});

test('démarrage : les textes de l’interface demandée, sinon de l’en-tête, sinon de l’interface active', async (t) => {
  const socle = await socleEssai();
  const handler = createHttpHandler(socle, { authMode: 'local' });
  const server = createServer(handler);
  await new Promise((r) => server.listen(0, '127.0.0.1', r));
  t.after(async () => { await handler.close(); server.closeAllConnections?.(); await new Promise((r) => server.close(r)); });
  const chub = createChubClient({ base: `http://127.0.0.1:${server.address().port}`, catalogue: CHUB_CATALOGUE });
  const demarrage = async (options) => (await chub.demande('CHUB.REGLAGES.BOOTSTRAP.LIRE', options)).donnees;

  assert.equal((await demarrage()).textes.paquet, 'mon-projet-de-vie', 'aucune interface choisie : la standard');
  assert.equal((await demarrage({ headers: { 'x-interface': 'famille' } })).textes.paquet, 'famille');
  assert.equal((await demarrage({ entree: { interface: 'financement' }, headers: { 'x-interface': 'mon-projet-de-vie' } })).textes.paquet, 'financement');
  await chub.demande('CHUB.INTERFACE.CONFIGURER', { entree: { value: 3 }, contexte: { expectedRevision: 0 } });
  const active = await demarrage();
  assert.equal(active.chub.active, 'famille');
  assert.equal(active.textes.paquet, 'famille');
  assert.equal((await demarrage({ entree: { interface: 'mon-projet-de-vie' } })).textes.paquet, 'mon-projet-de-vie', 'une adresse de MPV ouverte directement');
  const inconnue = await demarrage({ entree: { interface: 'licorne' } });
  assert.equal(inconnue.textes.paquet, null);
  assert.equal(Object.keys(inconnue.textes.textes).length, TEXTES_ORIGINE.length, 'interface sans paquet : tout le contenu');

  // Un site qui a déjà les textes de deux interfaces ne reçoit que ceux de la troisième ; Réglages relit tout.
  const lire = async (entree) => (await chub.demande('CHUB.REGLAGES.TEXTES.LIRE', { entree, headers: { 'x-interface': 'famille' } })).donnees;
  const manque = await lire({ interface: 'financement', deja: 'mon-projet-de-vie,famille' });
  assert.equal(manque.paquet, 'financement');
  assert.ok(Object.keys(manque.textes).length < 100 && !('libelle.commun.fermer' in manque.textes));
  assert.equal((await lire({})).paquet, null);
});

test('site : aucune clé de texte composée, sinon l’index ne verrait pas ce que l’écran affiche', () => {
  const web = path.dirname(ENTREE_DU_SITE);
  const composees = fs.readdirSync(web, { recursive: true, encoding: 'utf8' })
    .filter((f) => /\.(ts|html)$/.test(f) && !f.endsWith('.spec.ts'))
    .flatMap((f) => [...fs.readFileSync(path.join(web, f), 'utf8').matchAll(/['"`](?:libelle|aide|message|meteo)\.(?:[^'"`\n]*\$\{|(?:[^'"`\n]*[.-])?['"`]|[^'"`\n]*['"`]\s*\+)/g)].map((m) => `${f} : ${m[0]}`));
  assert.deepEqual(composees, []);
});

// ---------- La lecture du code, sur un petit site ----------

function petitSite(t, fichiers) {
  const racine = fs.mkdtempSync(path.join(os.tmpdir(), 'textes-'));
  t.after(() => fs.rmSync(racine, { recursive: true, force: true }));
  for (const [nom, contenu] of Object.entries(fichiers)) {
    fs.mkdirSync(path.dirname(path.join(racine, nom)), { recursive: true });
    fs.writeFileSync(path.join(racine, nom), contenu);
  }
  return path.join(racine, 'main.ts');
}
const lireUsages = (entree) => {
  const { coquille, communes, interfaces } = usagesDesTextes({ entree, connues: new Set(['a.cadre', 'a.menu', 'a.commune', 'a.rouge', 'a.bleu', 'a.partage', 'a.gabarit', 'a.type', 'a.fenetre']) });
  return { coquille: [...coquille].sort(), communes: [...communes].sort(), interfaces: Object.fromEntries([...interfaces].map(([id, cles]) => [id, [...cles].sort()])) };
};
const SITE = {
  'main.ts': "import { routes } from './routes';\nimport './cadre';",
  'cadre.ts': "import type { T } from './types';\nexport const cadre = 'a.cadre';",
  'types.ts': "export type T = string; export const x = 'a.type';",
  'routes.ts': "import { ROUGE } from './rouge/rouge.application';\nimport { BLEU } from './bleu/bleu.application';\nexport const ROUGE_PLUS: ApplicationDeclaration = {\n  ...ROUGE,\n};\nexport const routes = [ROUGE_PLUS, BLEU, { load: () => import('./commune') }];",
  'commune.ts': "export const page = `{{ 'a.commune' | texte }}`;",
  'rouge/rouge.application.ts': "import { ouvrir } from './ouvrir';\nexport const ROUGE: ApplicationDeclaration = {\n  // la première\n  id: 'rouge', label: 'a.menu', load: ouvrir,\n};",
  'rouge/ouvrir.ts': "export const ouvrir = () => import('./page');",
  'rouge/page.ts': "import { fenetre } from '../partage';\nexport const page = { templateUrl: './page.html', fenetre, titre: 'a.rouge' };",
  'rouge/page.html': "<p>{{ 'a.gabarit' | texte }}</p>",
  'bleu/parcours.ts': "export const BLEU_ID = 'bleu';",
  'bleu/bleu.application.ts': "import { BLEU_ID } from './parcours';\nexport const BLEU: ApplicationDeclaration = {\n  id: BLEU_ID, load: () => import('./page'),\n};",
  'bleu/page.ts': "import { fenetre } from '../partage';\nexport const page = ['a.bleu', 'a.menu', fenetre];",
  'partage.ts': "export const fenetre = () => import('./fenetre');\nexport const partage = 'a.partage';",
  'fenetre.ts': "export const f = 'a.fenetre';",
};

test('lecture du code : la coquille, les pages communes, puis les pages que chaque déclaration ouvre', (t) => {
  assert.deepEqual(lireUsages(petitSite(t, SITE)), {
    coquille: ['a.cadre', 'a.menu'],
    communes: ['a.cadre', 'a.commune', 'a.menu'],
    interfaces: { rouge: ['a.fenetre', 'a.gabarit', 'a.partage', 'a.rouge'], bleu: ['a.bleu', 'a.fenetre', 'a.menu', 'a.partage'] },
  });
  // Une déclaration qu'une fonction complète reste celle de la même interface.
  const completee = "import { BLEU_ID } from './parcours';\nexport const BLEU: ApplicationDeclaration = avecUnBloc({\n  id: BLEU_ID, load: () => import('./page'),\n});";
  assert.deepEqual(lireUsages(petitSite(t, { ...SITE, 'bleu/bleu.application.ts': completee })), lireUsages(petitSite(t, SITE)));
});

test('lecture du code : ce qu’elle ne sait pas lire l’arrête au lieu de fausser l’index', (t) => {
  const avec = (fichiers) => () => lireUsages(petitSite(t, { ...SITE, ...fichiers }));
  assert.throws(avec({ 'commune.ts': 'export const p = (n) => import(`./${n}`);' }), /import\(.*illisible/);
  assert.throws(avec({ 'commune.ts': "import { x } from './absent';" }), /introuvable/);
  assert.throws(avec({ 'bleu/parcours.ts': "export const BLEU_ID = lire();" }), /sans identifiant lisible/);
  assert.throws(avec({ 'bleu/bleu.application.ts': "export const BLEU: ApplicationDeclaration = {\n  label: 'x', id: 'bleu',\n};" }), /sans identifiant lisible/);
  assert.throws(avec({ 'bleu/bleu.application.ts': 'export const BLEU: ApplicationDeclaration = declarer();' }), /déclaration d'application illisible/);
});
