// Poupées russes de l'exploitation (docs/socle/POUPEES-RUSSES.md) : le garde-fou lit le vrai site, puis le même site abîmé
// d'une seule manière à la fois. Chaque faute doit être vue, et elle seule.
import test from 'node:test';
import assert from 'node:assert/strict';
import { applications, controler, lireManifeste, lireSite } from '../../scripts/controle-poupees.mjs';

const site = lireSite();
const apps = applications(site);
const exp = apps.find((a) => a.fiche.families.some((f) => f.tools.some((o) => o.code === 'OUT-MCO-01')));
const autre = apps.find((a) => a !== exp && site.has(`${a.dossier}/${a.dossier}.etats.ts`));
const vue = (app) => [...site.keys()].filter((f) => f.startsWith(`${app.dossier}/vues/`));
const bloc = 'suite-cadre/blocs/suite-badge.component.ts';

/** Les écarts du site dont un fichier est remplacé. */
const abime = (fichier, changer, manifeste = lireManifeste()) => {
  const avant = site.get(fichier), apres = changer(avant);
  assert.notEqual(apres, avant, `${fichier} : la faute n'a rien changé`);
  return controler(new Map(site).set(fichier, apres), manifeste);
};
const seul = (ecarts, motif) => {
  assert.equal(ecarts.length, 1, ecarts.join('\n'));
  assert.match(ecarts[0], motif);
};

test('poupées : le site n’a aucun écart, et les neuf outils officiels ont leur fiche', () => {
  assert.deepEqual(controler(site), []);
  const codes = new Set(apps.flatMap((a) => a.fiche.families.flatMap((f) => [...f.tools, ...(f.linked ?? [])])).map((o) => o.code).filter(Boolean));
  assert.equal(codes.size, 9);
});

test('poupées : chaque niveau n’importe que ce qu’il a le droit de connaître', () => {
  const importer = (chemin) => (src) => `import { x } from '${chemin}';\n${src}`;
  const [une, deux] = vue(exp);
  seul(abime(bloc, importer('../cadre/suite-links')), /un bloc n'importe pas le cadre commun/);
  seul(abime(bloc, importer(`../../${exp.dossier}/${exp.dossier}.etats`)), /la suite ne connaît aucune application/);
  seul(abime(une, importer(`./${deux.split('/').at(-1).replace('.ts', '')}`)), /un outil n'importe pas un outil/);
  seul(abime(une, importer(`../../${autre.dossier}/${autre.dossier}.etats`)), /n'en connaît pas une autre/);
  seul(abime(une, importer('../../suite-cadre/blocs/suite-badge.component')), /un outil n'importe pas un bloc/);
  seul(abime(exp.fichier, importer('../suite-cadre')), /la fiche n'importe pas l'entrée de la suite/);
});

test('poupées : un bloc repris ne tient que par la fiche, rien d’autre ne s’appuie dessus', () => {
  const hote = [...site.keys()].find((f) => /^[^/]+\/gestion\/gestion\.declaration\.ts$/.test(f));
  if (!hote) return; // le bloc a été retiré
  const app = apps.find((a) => a.dossier === hote.split('/')[0]);
  const importer = (chemin) => (src) => `import { x } from '${chemin}';\n${src}`;
  const [une] = vue(app);
  seul(abime(une, importer('../gestion/gestion.declaration')), /un outil n'importe pas un bloc repris/);
  seul(abime(hote, importer(`../vues/${une.split('/').at(-1).replace('.ts', '')}`)), /un bloc repris n'importe pas un outil/);
});

test('poupées : une fiche dit la même chose que le manifeste officiel des outils', () => {
  seul(abime(exp.fichier, (s) => s.replace("path: 'incidents'", "path: 'pannes'")).filter((e) => e.includes('OUT-')), /OUT-MCO-02 s'ouvre à .*pannes/);
  const sansCode = abime(exp.fichier, (s) => s.replace("code: 'OUT-MCO-02',", ''));
  seul(sansCode, /OUT-MCO-02 n'est montré par aucune fiche/);
  const admin = apps.find((a) => a.fiche.families.some((f) => f.linked?.some((o) => o.id === 'admin')));
  assert.ok(abime(admin.fichier, (s) => s.replace("id: 'admin'", "id: 'inconnu'")).some((e) => /aucun écran ne s'appelle « inconnu »/.test(e)));
});

test('poupées : un écran nomme les outils et ne réinvente ni adresse, ni style, ni mise en forme', () => {
  const [une] = vue(exp);
  const gabarit = (ajout) => (s) => s.replace('<div class="astra-page">', `<div class="astra-page">${ajout}`);
  seul(abime(une, gabarit(`<a href="${exp.fiche.basePath}/incidents">x</a>`)), /écrite à la main/);
  seul(abime(une, gabarit('<a [routerLink]="\'outil-absent\' | suiteLink">x</a>')), /aucun outil ne s'appelle « outil-absent »/);
  seul(abime(une, gabarit('<b>{{ taux }} %</b>')), /pourcentage/);
  seul(abime(une, gabarit('<rjs-suite-badge [label]="ligne.status" />')), /rjs-suite-state/);
  seul(abime(une, gabarit('<i style="color: var(--jeton-absent)"></i>')), /--jeton-absent/);
  seul(abime(une, (s) => s.replace('<div class="astra-page">', '<section class="page">')), /racine d'un outil/);
  seul(abime(une, (s) => `${s}\nconst feuille = { styles: \`.suite-card { color: red; }\` };`), /\.suite-card est redéfinie/);
});

test('poupées : la liste des icônes reste celle de la feuille du site', () => {
  seul(abime('suite-cadre/contrat/suite-icons.ts', (s) => s.replace("'bilans', ", '')), /« bilans » de la feuille du site manque/);
});

test('poupées : l’arbre du site est celui de la base, et range chaque outil officiel dans sa famille', () => {
  seul(abime('suite-cadre/contrat/suite-genealogie.gen.ts', (s) => s.replace("tante', connaissance", "soeur', connaissance")), /ne suit plus les notes de version/);
  const avec = (doc) => controler(site, [...lireManifeste(), doc]);
  assert.ok(avec({ cle: 'OUT-MNT-99', famille: 'maintenance', routeApp: '/maintenance/test' }).some((e) => /OUT-MNT-99 manque à la généalogie/.test(e)));
  assert.ok(avec({ ...lireManifeste().find((d) => d.cle === 'OUT-MCO-01'), famille: 'supervision' }).some((e) => /OUT-MCO-01 est enfant de « mco »/.test(e)));
});

test('poupées : l’application d’une famille montre tous ses enfants, à leur prénom, dans l’ordre des naissances', () => {
  const avec = (changer) => abime(exp.fichier, changer);
  assert.ok(avec((s) => s.replace("id: 'mco-accueil'", "id: 'mco-vestibule'")).some((e) => /l'accueil de « mco » est mco-vestibule, l'arbre dit mco-accueil/.test(e)));
  assert.ok(avec((s) => s.replace("id: 'programme-exploitation'", "id: 'programme-cockpit'")).some((e) => /« Ordonnanceur », enfant de « mco », ne se montre pas/.test(e)));
  assert.ok(avec((s) => s.replace("path: 'sauvegarde'", "path: 'nuits'")).some((e) => /« Sauvegarde » s'ouvre à \/mco\/nuits, son prénom dans l'arbre donne \/mco\/sauvegarde/.test(e)));
  const inverse = (s) => { const blocs = s.match(/ {8}\{\n {10}id: 'exp-[\s\S]*?\n {8}\},\n/g); return s.replace(blocs.join(''), blocs.reverse().join('')); };
  seul(avec(inverse), /les enfants de « mco » ne suivent pas l'ordre des naissances/);
});
