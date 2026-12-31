// Une liste déroulante dont les choix viennent d'un `@for` doit marquer le choix retenu (`[selected]`) : posée seule sur
// le `<select>`, `[value]` arrive avant les choix ; l'écran montre alors le premier et enregistre un autre.
import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync, readdirSync } from 'node:fs';
import { join, relative } from 'node:path';
import { fileURLToPath } from 'node:url';

const APP = fileURLToPath(new URL('../../web/src/app/', import.meta.url));
// Les applications autonomes par section évoluent dans leurs propres PR.
const HORS_SOCLE = /^sections\//;

test('chaque liste déroulante dynamique marque le choix retenu', () => {
  const fautes = [];
  for (const f of readdirSync(APP, { recursive: true, withFileTypes: true })) {
    if (!f.isFile() || !/\.(ts|html)$/.test(f.name) || /\.spec\.ts$/.test(f.name)) continue;
    const chemin = join(f.parentPath, f.name);
    const nom = relative(APP, chemin).replaceAll('\\', '/');
    if (HORS_SOCLE.test(nom)) continue;
    for (const [bloc] of readFileSync(chemin, 'utf8').matchAll(/<select\b[\s\S]*?<\/select>/g)) {
      const entete = bloc.split(/@for|<option/)[0];
      if (/\[value\]=/.test(entete) && bloc.includes('@for') && !bloc.includes('[selected]')) fautes.push(`${nom} : ${entete.trim().slice(0, 90)}`);
    }
  }
  assert.deepEqual(fautes, []);
});
