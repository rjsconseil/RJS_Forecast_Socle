// Lexique des actions de BPM : aucun bouton ni action déclarée de Mon projet de vie (bpm/) ne commence
// par un verbe écarté. La liste vient du grand noyau (`VERBES_ORIGINE` dans `m_vocabulaire.mjs`).
import test from 'node:test';
import assert from 'node:assert/strict';
import { readdir, readFile, stat } from 'node:fs/promises';
import { join } from 'node:path';
import { fileURLToPath } from 'node:url';
import { VERBES_ORIGINE } from '../src/moteur/m_reglages/m_vocabulaire.mjs';

const root = fileURLToPath(new URL('../../web/src/app/mon-projet-de-vie/bpm/', import.meta.url));
const sources = async (dir) => (await Promise.all((await readdir(dir)).map(async (name) => {
  const path = join(dir, name);
  if ((await stat(path)).isDirectory()) return sources(path);
  return /\.(ts|html)$/.test(name) && !name.endsWith('.spec.ts') ? [path] : [];
}))).flat();

test('lexique BPM : aucun bouton ni action ne commence par un verbe écarté', async () => {
  const retired = VERBES_ORIGINE.flatMap((v) => v.ecartes).filter((verb) => verb !== 'Financer');
  assert.ok(retired.length > 8, 'verbes écartés lus dans le vocabulaire du grand noyau');
  const escape = (text) => text.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
  const pattern = new RegExp(`(?:class="[^"]*btn[^"]*"[^>]*>\\s*(?:＋\\s*)?|label: ')(${retired.map(escape).join('|')})(?![\\p{L}])`, 'gu');
  const found = [];
  for (const file of await sources(root)) for (const m of (await readFile(file, 'utf8')).matchAll(pattern)) found.push(`${file.slice(root.length)} : ${m[1]}`);
  assert.deepEqual(found, []);
});
