// Contrôle des textes d'aide : chaque texte d'aide d'un écran du grand noyau passe par les textes de l'interface
// (api/src/socle/textes-du-site.json, pipe `texte`), réglables dans Réglages › Vocabulaire. Plafond 0.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { plafond, releveTextes, verifier } from '../../scripts/controle-textes.mjs';
import { TEXTES_ORIGINE } from '../src/socle/textes.mjs';
import fs from 'node:fs';

test('contrôle des textes : aucun texte d’aide ni libellé (bouton, titre, colonne) écrit dans un écran du grand noyau', () => {
  const releve = releveTextes();
  assert.ok(releve.length <= plafond(), releve.map((r) => `${r.fichier}:${r.ligne}`).join(', '));
  assert.deepEqual(verifier(releve), []);
  assert.match(verifier([...releve, ...Array.from({ length: plafond() + 1 - releve.length }, () => ({}))])[0], /plus que le plafond/);
});

test('textes d’aide : chaque clé employée par un écran est déclarée, et chaque texte d’aide ou libellé déclaré est employé', () => {
  const walk = (d) => fs.readdirSync(d, { withFileTypes: true }).flatMap((e) => (e.isDirectory() ? walk(`${d}/${e.name}`) : [`${d}/${e.name}`]));
  const src = walk(new URL('../../web/src/app', import.meta.url).pathname).filter((f) => /\.(ts|html)$/.test(f) && !f.endsWith('.spec.ts')).map((f) => fs.readFileSync(f, 'utf8')).join('\n');
  const employees = new Set([...src.matchAll(/'([a-z]+(?:\.[A-Za-z0-9-]+)+)' \| texte\b/g)].map((m) => m[1]));
  const declarees = new Set(TEXTES_ORIGINE.map((t) => t.cle));
  for (const cle of employees) assert.ok(declarees.has(cle), `clé employée mais non déclarée : ${cle}`);
  for (const t of TEXTES_ORIGINE.filter((x) => /^(aide|libelle)\./.test(x.cle))) assert.ok(employees.has(t.cle), `texte d’aide déclaré mais jamais affiché : ${t.cle}`);
});

test('phrases du serveur : chaque message déclaré est écrit par le serveur, et chaque clé employée est déclarée', () => {
  const walk = (d) => fs.readdirSync(d, { withFileTypes: true }).flatMap((e) => (e.isDirectory() ? walk(`${d}/${e.name}`) : [`${d}/${e.name}`]));
  const src = walk(new URL('../src', import.meta.url).pathname).filter((f) => f.endsWith('.mjs')).map((f) => fs.readFileSync(f, 'utf8')).join('\n');
  const employees = new Set([...src.matchAll(/texteDuSite\('([a-z]+(?:\.[A-Za-z0-9-]+)+)'/g)].map((m) => m[1]));
  const declarees = new Set(TEXTES_ORIGINE.map((t) => t.cle));
  for (const cle of employees) assert.ok(declarees.has(cle), `clé employée par le serveur mais non déclarée : ${cle}`);
  for (const t of TEXTES_ORIGINE.filter((x) => /^(meteo|message)\./.test(x.cle))) assert.ok(employees.has(t.cle), `phrase déclarée mais jamais écrite par le serveur : ${t.cle}`);
});
