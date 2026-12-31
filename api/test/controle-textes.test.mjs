// Contrôle des textes d'aide : chaque texte d'aide d'un écran du grand noyau passe par les textes de l'interface
// (api/src/socle/rjsf-texte/contenus/standard/textes-du-site.json, pipe `texte`), réglables dans Réglages › Vocabulaire. Plafond 0.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { plafond, plafondCoupures, releveCoupures, releveTextes, textesDuGabarit, verifier } from '../../scripts/controle-textes.mjs';
import { TEXTES_DE_TOUT_LE_SITE as TEXTES_ORIGINE } from '../../m_moteur/api/m_services/m_text/m_index.mjs';
import fs from 'node:fs';
import { CATALOGUE_DIAGNOSTICS } from '../../shared/produit/diagnostics.mjs';

test('contrôle des textes : aucun texte visible écrit dans un écran du grand noyau, quelle que soit sa balise', () => {
  const releve = releveTextes();
  assert.ok(releve.length <= plafond(), releve.map((r) => `${r.fichier}:${r.ligne}`).join(', '));
  assert.deepEqual(verifier(releve), []);
  assert.match(verifier([...releve, ...Array.from({ length: plafond() + 1 - releve.length }, () => ({}))])[0], /plus que le plafond/);
});

test('RJSF Texte Management : les phrases coupées autour d’une valeur ne peuvent que baisser', () => {
  const coupures = releveCoupures();
  assert.ok(coupures.length <= plafondCoupures(), `${coupures.length} phrases coupées pour un plafond de ${plafondCoupures()}`);
  assert.deepEqual(verifier([], coupures), []);
  assert.match(verifier([], [...coupures, ...Array.from({ length: plafondCoupures() + 1 - coupures.length }, () => ({}))])[0], /phrases coupées/);
});

test('contrôle des textes : relève tout texte visible d’un gabarit, et seulement lui', () => {
  const textes = (g) => textesDuGabarit(g).map(([, t]) => t);
  // Texte de n'importe quelle balise, morceaux autour d'une valeur, attributs visibles, textes passés à un composant.
  assert.deepEqual(textes('<label>Montant <input placeholder="En euros"></label>'), ['Montant', 'placeholder="En euros"']);
  assert.deepEqual(textes('<p>Total : {{ total() }} € pour {{ n }} postes</p>'), ['Total :', '€ pour', 'postes']);
  assert.deepEqual(textes('<td><span title="Détail">x</span></td>'), ['title="Détail"', 'x']);
  assert.deepEqual(textes('<bpm-page title="Clôture" pageClass="a b"></bpm-page>'), ['title="Clôture"']);
  assert.deepEqual(textes('@if (a() && (b || c())) {<option>Oui</option>} @else {Non}'), ['Oui', 'Non']);
  // Ni le code, ni les blocs, ni les valeurs, ni les textes déjà au catalogue, ni les balises techniques.
  assert.deepEqual(textes("@for (x of xs(); track x.id) {{{ 'libelle.commun.ok' | texte }}} @let y = z;"), []);
  assert.deepEqual(textes('<code>calcul.budget</code><svg><text>Axe</text></svg><!-- note --> &nbsp;€ · 12 %'), []);
  assert.deepEqual(textes(`<button [attr.aria-label]="'libelle.commun.x' | texte" class="btn primary">{{ 'libelle.commun.x' | texte }}</button>`), []);
});

test('textes d’aide : chaque clé employée par un écran est déclarée, et chaque texte d’aide ou libellé déclaré est employé', () => {
  const walk = (d) => fs.readdirSync(d, { withFileTypes: true }).flatMap((e) => (e.isDirectory() ? walk(`${d}/${e.name}`) : [`${d}/${e.name}`]));
  const src = walk(new URL('../../web/src/app', import.meta.url).pathname).filter((f) => /\.(ts|html)$/.test(f) && !f.endsWith('.spec.ts')).map((f) => fs.readFileSync(f, 'utf8')).join('\n');
  // Une clé s'affiche par le pipe `texte` ou par texteDuSite('…') ; elle peut aussi être nommée comme une donnée (libellé
  // d'une page ou d'une étape déclaré dans une table, choix entre deux clés) puis composée plus loin par le même moteur.
  const employees = new Set([...src.matchAll(/'([a-z]+(?:\.[A-Za-z0-9-]+)+)' \| texte\b/g), ...src.matchAll(/texteDuSite\('([a-z]+(?:\.[A-Za-z0-9-]+)+)'/g)].map((m) => m[1]));
  const nommees = new Set([...src.matchAll(/'((?:aide|libelle)(?:\.[A-Za-z0-9-]+)+)'/g)].map((m) => m[1]));
  const declarees = new Set(TEXTES_ORIGINE.map((t) => t.cle));
  for (const cle of employees) assert.ok(declarees.has(cle), `clé employée mais non déclarée : ${cle}`);
  for (const cle of nommees) assert.ok(declarees.has(cle), `clé de texte nommée mais non déclarée : ${cle}`);
  for (const t of TEXTES_ORIGINE.filter((x) => /^(aide|libelle)\./.test(x.cle))) assert.ok(employees.has(t.cle) || nommees.has(t.cle), `texte d’aide déclaré mais jamais affiché : ${t.cle}`);
});

test('phrases du serveur : chaque message déclaré est écrit par le serveur, et chaque clé employée est déclarée', () => {
  const walk = (d) => fs.readdirSync(d, { withFileTypes: true }).flatMap((e) => (e.isDirectory() ? walk(`${d}/${e.name}`) : [`${d}/${e.name}`]));
  const src = walk(new URL('../src', import.meta.url).pathname).filter((f) => f.endsWith('.mjs')).map((f) => fs.readFileSync(f, 'utf8')).join('\n');
  const employees = new Set([...src.matchAll(/texteDuSite\('([a-z]+(?:\.[A-Za-z0-9-]+)+)'/g)].map((m) => m[1]));
  // Une règle n'est comptée que si son module déclaré l'utilise effectivement pour une proposition
  // ou pour un message unique. Une clé déclarée dans le catalogue seule ne suffit jamais.
  for (const domaine of CATALOGUE_DIAGNOSTICS.filter((d) => d.dansSituations)) {
    const module = fs.readFileSync(new URL('../../' + domaine.source, import.meta.url), 'utf8');
    const utilisees = new Set([...module.matchAll(/(?:\bcle:\s*|texteDiagnostic\()'([^']+)'/g)].map((m) => m[1]));
    for (const regle of domaine.regles) {
      assert.ok(utilisees.has(regle.cle), 'diagnostic non utilisé dans ' + domaine.source + ' : ' + regle.cle);
      if (regle.cleTexte) employees.add(regle.cleTexte);
    }
  }
  const declarees = new Set(TEXTES_ORIGINE.map((t) => t.cle));
  for (const cle of employees) assert.ok(declarees.has(cle), `clé employée par le serveur mais non déclarée : ${cle}`);
  for (const t of TEXTES_ORIGINE.filter((x) => /^(meteo|message)\./.test(x.cle))) assert.ok(employees.has(t.cle), `phrase déclarée mais jamais écrite par le serveur : ${t.cle}`);
});
