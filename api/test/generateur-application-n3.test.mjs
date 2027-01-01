// Tests du générateur CLI d'application N3 (`scripts/creer-application.mjs` / `npm run app:creer`).
// Vérifie dans un dossier temporaire que toute application générée respecte :
//   - la fiche d'inscription `shared/applications/<id>.json` (`normaliserFiche` + `verifierEnsemble`) ;
//   - la Porte #2 CHUB (`scannerCodeFrontChub` : 0 HttpClient/fetch/route `/api/`) ;
//   - la Frontière #1 (le `@Component` n'importe jamais `ChubClient` ni `*-acces.ts`, seulement `*.relais.ts`) ;
//   - la discipline RJSF TM (0 texte français en dur hors clés `libelle.<id>.*`, toutes présentes dans le pack JSON) ;
//   - l'isolation des préfixes moteur `M_` / `F_` ;
//   - le rejet des collisions (id, préfixe, adresse, services inconnus) et le mode `--dry-run`.
import assert from 'node:assert/strict';
import test from 'node:test';
import { existsSync, mkdtempSync, readFileSync, rmSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { creerApplication, parserArgsApplication } from '../../scripts/creer-application.mjs';
import { scannerCodeFrontChub } from '../../scripts/controle-chub.mjs';
import { controler, lireSite } from '../../scripts/controle-poupees.mjs';
import { FICHES, normaliserFiche, verifierEnsemble } from '../../m_moteur/shared/m_registrations.mjs';

test('app:creer · génère une application N3 souveraine complète et conforme dans un dossier temporaire', (t) => {
  const dir = mkdtempSync(join(tmpdir(), 'rjs-app-creer-'));
  t.after(() => rmSync(dir, { recursive: true, force: true }));

  const res = creerApplication({
    id: 'voyages',
    libelle: 'Voyages',
    prefix: 'VY',
    services: ['financement', 'budget'],
    cible: dir,
  });

  assert.equal(res.meta.id, 'voyages');
  assert.equal(res.meta.prefix, 'VY');
  assert.equal(res.ecrits.length, 14);
  for (const rel of res.ecrits) {
    assert.ok(existsSync(join(dir, rel)), `fichier manquant : ${rel}`);
  }

  // 1. La fiche générée passe normaliserFiche + verifierEnsemble avec les fiches réelles du dépôt.
  const ficheJson = JSON.parse(readFileSync(join(dir, 'shared/applications/voyages.json'), 'utf8'));
  const ficheNorm = normaliserFiche(ficheJson, 'voyages', 'shared/applications/voyages.json');
  assert.equal(verifierEnsemble([...FICHES, ficheNorm]).length, FICHES.length + 1);
  assert.equal(ficheNorm.section.prefix, 'VY');

  // 2. Porte #2 CHUB : zéro appel direct HTTP / fetch / '/api/' côté front.
  const frontFiles = res.ecrits
    .filter((f) => f.startsWith('web/src/app/') && !f.endsWith('.spec.ts') && (f.endsWith('.ts') || f.endsWith('.html')))
    .map((rel) => ({ path: rel, content: readFileSync(join(dir, rel), 'utf8') }));
  assert.deepEqual(scannerCodeFrontChub(frontFiles), []);

  // 3. Frontière #1 : la page @Component n'importe ni ChubClient ni voyages-acces, uniquement VoyagesRelais.
  const pageTs = readFileSync(join(dir, 'web/src/app/voyages/pages/voyages.page.ts'), 'utf8');
  assert.doesNotMatch(pageTs, /\bChubClient\b|voyages-acces/);
  assert.match(pageTs, /VoyagesRelais/);

  // 4. RJSF TM : toutes les clés `libelle.voyages.*` utilisées dans la page existent dans le catalogue généré.
  const pack = JSON.parse(readFileSync(join(dir, 'api/src/produit/textes/contenus/voyages/textes-du-site.json'), 'utf8'));
  const cles = new Set(pack.textes.map((x) => x.cle));
  for (const [, cle] of pageTs.matchAll(/'(libelle\.voyages\.[a-z0-9.-]+)'/g)) {
    assert.ok(cles.has(cle), `clé RJSF TM manquante : ${cle}`);
  }

  // 5. Demandes CHUB : validation JSON Schema déclarative active sur la création.
  const demandesSrc = readFileSync(join(dir, 'api/src/modules/voyages/demandes.mjs'), 'utf8');
  assert.match(demandesSrc, /schema:\s*\{/);

  // 6. Aucune fuite de préfixe moteur interdit (`F_` / `f_`) ni `M_` hors M_EXT_C_schema / M_PROC_.
  const modSrc = readFileSync(join(dir, 'api/src/modules/voyages/index.mjs'), 'utf8');
  assert.doesNotMatch(modSrc, /\b[Ff]_[A-Za-z]/);
  assert.match(modSrc, /signature:\s*'sig:app:voyages'/);
});

test('app:creer · mode --dry-run n’écrit rien et --sans-sql omet SQL/états', (t) => {
  const dir = mkdtempSync(join(tmpdir(), 'rjs-app-dry-'));
  t.after(() => rmSync(dir, { recursive: true, force: true }));

  const res = creerApplication({ id: 'vitrine', libelle: 'Vitrine', sansSql: true, dryRun: true, cible: dir });
  assert.equal(res.ecrits.length, 0);
  assert.equal(res.meta.prefix, null);
  assert.ok(!res.fichiers.some((f) => f.endsWith('.sql')));
  assert.ok(!existsSync(join(dir, 'shared/applications/vitrine.json')));
});

test('app:creer · rejette collisions, préfixes réservés, identifiants invalides et services N2 inconnus', () => {
  assert.throws(() => creerApplication({ id: 'Bad_Id', libelle: 'X', dryRun: true }), /Identifiant invalide/);
  assert.throws(() => creerApplication({ id: 'famille', libelle: 'Doublon', prefix: 'ZZ', dryRun: true }), /identifiant en double/);
  assert.throws(() => creerApplication({ id: 'autre', libelle: 'Autre', prefix: 'FB', dryRun: true }), /Préfixe SQL déjà pris/);
  assert.throws(() => creerApplication({ id: 'autre', libelle: 'Autre', prefix: 'MQ', dryRun: true }), /Préfixe SQL déjà pris/);
  assert.throws(() => creerApplication({ id: 'autre', libelle: 'Autre', prefix: 'ZZ', basePath: '/famille', dryRun: true }), /adresse d'interface en double/);
  assert.throws(() => creerApplication({ id: 'autre', libelle: 'Autre', prefix: 'ZZ', services: ['inconnu'], dryRun: true }), /Service N2 inconnu/);
});

test('app:creer · parserArgsApplication lit toutes les options CLI', () => {
  const parsed = parserArgsApplication([
    '--id', 'patrimoine-immo', '--libelle', 'Patrimoine Immo', '--prefix', 'PI',
    '--services', 'financement,patrimoine', '--dry-run', '--sans-sql',
  ]);
  assert.equal(parsed.id, 'patrimoine-immo');
  assert.equal(parsed.libelle, 'Patrimoine Immo');
  assert.equal(parsed.prefix, 'PI');
  assert.deepEqual(parsed.services, ['financement', 'patrimoine']);
  assert.equal(parsed.dryRun, true);
  assert.equal(parsed.sansSql, true);
});

test('app:creer --suite · l’interface est une fiche, un cadre et un outil que le garde-fou des poupées accepte', () => {
  const res = creerApplication({ id: 'secours', libelle: 'Secours', prefix: 'ZC', suite: 'mco', dryRun: true });
  const prefixe = 'web/src/app/';
  const interfaces = Object.entries(res.contenus).filter(([f]) => f.startsWith(prefixe)).map(([f, c]) => [f.slice(prefixe.length), c]);
  assert.ok(interfaces.some(([f]) => f === 'secours/vues/secours-accueil.page.ts'));
  assert.ok(!interfaces.some(([f]) => f.includes('/pages/')), 'l’écran simple est remplacé, pas ajouté');
  const site = new Map([...lireSite(), ...interfaces.filter(([f]) => !f.endsWith('.spec.ts'))]);
  assert.deepEqual(controler(site), []);
  const cles = new Set(JSON.parse(res.contenus['api/src/produit/textes/contenus/secours/textes-du-site.json']).textes.map((t) => t.cle));
  for (const [f, c] of interfaces) for (const [, cle] of c.matchAll(/'(libelle\.secours\.[a-z0-9.-]+)'/g)) assert.ok(cles.has(cle), `${f} : ${cle}`);
  assert.throws(() => creerApplication({ id: 'secours', prefix: 'ZC', suite: 'cuisine', dryRun: true }), /Famille d'exploitation inconnue/);
});
