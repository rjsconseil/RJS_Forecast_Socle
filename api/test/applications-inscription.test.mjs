// Une application s'inscrit à un seul endroit : sa fiche `shared/applications/<id>.json`. La preuve est une application
// complète (`applications-essai/carnet.json`), ajoutée par sa seule fiche : base, serveur, CHUB, contrôles et site la prennent.
import test from 'node:test';
import assert from 'node:assert/strict';
import { execFile } from 'node:child_process';
import { existsSync, readFileSync, readdirSync } from 'node:fs';
import { promisify } from 'node:util';
import { TOUS_LES_MODULES } from '../src/modules/index.mjs';
import { FICHES, chargerPiece, fichiersDInstallation, lirePiece, normaliserFiche, verifierEnsemble } from '../../m_moteur/shared/m_registrations.mjs';

const RACINE = new URL('../../', import.meta.url);
const ESSAI = 'api/test/applications-essai';
const lire = (chemin) => readFileSync(new URL(chemin, RACINE), 'utf8');
const minimale = (plus = {}) => ({
  id: 'neuve', ordre: 9, libelle: 'Neuve', module: 'x.mjs',
  interfaces: [{ id: 9, code: 'neuve', libelle: 'Neuve', role: 'specifique', basePath: '/neuve', description: 'Essai.', site: 'x.ts#X' }], ...plus,
});
const SECTION = { prefix: 'NV', order: 99, verb: 'essayer', promise: 'Essayer.', decides: 'Rien.', collections: ['essais'] };

test('fiches · chaque application du dépôt a une fiche complète, et tout ce qu’elle désigne existe', async () => {
  const applications = TOUS_LES_MODULES.filter((m) => m.level === 3 && m.id !== 'applications');
  assert.deepEqual(applications.map((m) => m.id), FICHES.map((f) => f.id), 'un module d’application, une fiche');
  for (const fiche of FICHES) {
    const { default: module } = await import(new URL(fiche.module, RACINE).href);
    assert.deepEqual([module.id, module.label, module.level], [fiche.id, fiche.libelle, 3]);
    const pieces = [fiche.module, fiche.demandes, fiche.etats, fiche.champs, fiche.calculs?.fichier, ...fiche.sql, ...fiche.installation, ...Object.values(fiche.essais), ...fiche.interfaces.map((i) => i.site)];
    for (const piece of pieces.filter(Boolean)) assert.ok(existsSync(lirePiece(piece).url), `${fiche.id} : ${piece} n'existe pas`);
    for (const cle of ['ecrans', 'champs']) if (fiche.essais[cle]) assert.equal(typeof await chargerPiece(fiche.essais[cle]), 'function');
    for (const { site, basePath } of fiche.interfaces) {
      const { chemin, nom } = lirePiece(site);
      assert.match(lire(chemin), new RegExp(`export const ${nom}\\b`), `${chemin} n'exporte pas ${nom}`);
      assert.match(basePath, /^\/[a-z-]+$/);
    }
    if (fiche.section) assert.deepEqual([...fiche.section.collections].sort(), Object.values(module.kinds).map((k) => k.collection).concat(ANCIENNES[fiche.id] ?? []).sort());
  }
});
/** Collections qui ne sont plus écrites, mais dont la section garde le nom pour reprendre les anciennes bases. */
const ANCIENNES = { famille: ['depassements'] };

test('fiches · une fiche fautive est refusée, et le message dit quoi corriger', () => {
  assert.equal(normaliserFiche(minimale()).section, null);
  const { libelle: _, ...sansLibelle } = minimale();
  const refusees = [
    [sansLibelle, /« libelle » manque/],
    [minimale({ demande: 'x.mjs' }), /rubrique inconnue « demande »/],
    [minimale({ sql: 'x.sql' }), /« sql » : liste attendu/],
    [minimale({ id: 'Neuve' }), /identifiant invalide/],
    [minimale({ section: { ...SECTION, prefix: 'nv' } }), /préfixe de tables invalide/],
    [minimale({ section: { ...SECTION, verb: undefined } }), /« verb » manque/],
    [minimale({ interfaces: [{ ...minimale().interfaces[0], adresse: '/x' }] }), /clé inconnue « adresse »/],
  ];
  for (const [fiche, message] of refusees) assert.throws(() => normaliserFiche(fiche), message);
  assert.throws(() => normaliserFiche(minimale(), 'autre'), /neuve\.json/);
});

test('fiches · deux applications ne prennent ni le même préfixe, ni la même adresse, ni le même numéro', () => {
  const a = normaliserFiche(minimale({ section: SECTION }));
  const [interfaceA] = minimale().interfaces;
  const b = (plus, i = {}) => normaliserFiche(minimale({ id: 'seconde', ordre: 10, section: { ...SECTION, prefix: 'SE' }, interfaces: [{ ...interfaceA, id: 10, code: 'seconde', basePath: '/seconde', ...i }], ...plus }));
  assert.equal(verifierEnsemble([a, b()]).length, 2);
  assert.throws(() => verifierEnsemble([a, b({ section: SECTION })]), /préfixe de tables en double \(NV\)/);
  assert.throws(() => verifierEnsemble([a, b({ ordre: 9 })]), /ordre en double/);
  assert.throws(() => verifierEnsemble([a, b({}, { id: 9 })]), /numéro d'interface en double/);
  assert.throws(() => verifierEnsemble([a, b({}, { basePath: '/neuve' })]), /adresse d'interface en double/);
});

test('fiches · changer une fiche ou ce qu’elle installe change la version de la base', () => {
  const famille = fichiersDInstallation(FICHES.find((f) => f.id === 'famille'));
  for (const chemin of ['shared/applications/famille.json', 'base-de-donnees/objets/20-famille.sql', 'shared/produit/etats-famille.mjs', 'api/src/produit/calculs/famille.mjs']) assert.ok(famille.includes(chemin), chemin);
});

test('fiches · les listes communes ne nomment plus aucune application', () => {
  const communs = [
    'api/src/modules/index.mjs', 'api/src/produit/calculs/index.mjs', 'api/src/produit/chub-catalogue.mjs', 'api/src/produit/champs.mjs', 'api/src/produit/saisies.mjs',
    'api/src/produit/chub-interfaces.mjs', 'shared/produit/etats.mjs', 'shared/sections.json', 'm_moteur/base-de-donnees/m_installer.mjs', 'm_moteur/base-de-donnees/m_version.mjs',
    'scripts/controle-procedures.mjs', 'scripts/controle-calculs-js.mjs', 'scripts/chiffres-bible.mjs', 'scripts/e2e-ci.mjs', 'api/scripts/champs-chub.mjs', 'web/src/app/platform/applications.ts',
  ];
  for (const chemin of communs) {
    const code = lire(chemin).replace(/\/\*[\s\S]*?\*\/|\/\/[^\n]*/g, '');
    assert.doesNotMatch(code, /famille\/|famille\.mjs|20-famille|FAMILLE_APPLICATION|['"]Budget Famille['"]|\bFB\b/, `${chemin} nomme Budget Famille`);
  }
});

test('carnet de santé · une application complète s’ajoute par sa seule fiche', async () => {
  assert.deepEqual(readdirSync(new URL(ESSAI, RACINE)).sort(), ['carnet', 'carnet.json']);
  const { stdout } = await promisify(execFile)(process.execPath, [`${ESSAI}/carnet/verifier.mjs`], {
    cwd: RACINE, env: { ...process.env, SOCLE_APPLICATIONS_ESSAI: ESSAI, NODE_TEST_CONTEXT: '' }, maxBuffer: 1e7,
  });
  const vu = JSON.parse(stdout.slice(stdout.lastIndexOf('\n{') + 1));

  // En base : sa table à son préfixe, son état, son filtre, sa procédure et son interface.
  assert.deepEqual(vu.base, { table: 'CS_visites', etats: ['prevue', 'faite'], procedures: ['PROC_CS_lot', 'PROC_CS_visites'], interface: { id: 90, code: 'carnet' }, formule: 'max(0, cout - rembourse)' });
  // Par le CHUB : la personne crée une visite, la base calcule ce qui lui reste à payer.
  assert.deepEqual(vu.visites, [{ praticien: 'Dr Martin', aVenir: true, resteAChargeCents: 1800 }]);
  assert.deepEqual(vu.demandes, ['CHUB.CARNET.VISITES.LISTER', 'CHUB.CARNET.VISITES.CREER']);
  // Au même titre que les autres : son nom de chiffre, sa section, sa page d'administration, sa signature.
  assert.deepEqual(vu.noms, { champ: 'Reste à charge', saisie: 'Praticien', section: 'Carnet de santé', page: 200 });
  // Les contrôles la voient : seule manque la description de ses demandes, que `npm run contrat -- --maj` écrit.
  assert.ok(vu.anomalies.length > 0);
  for (const a of vu.anomalies) assert.match(a, /^Champs CHUB : CHUB\.CARNET\.|désynchronisé/);
  // Et le site reçoit sa déclaration, après celles des autres applications.
  assert.match(vu.site, /import \{ CARNET_APPLICATION \} from '\.\.\/carnet\/carnet\.application';/);
  assert.match(vu.site, /PROGRAMME_APPLICATION, MAINTENANCE_APPLICATION, FORGE_APPLICATION, .*CARNET_APPLICATION\];/);
});
