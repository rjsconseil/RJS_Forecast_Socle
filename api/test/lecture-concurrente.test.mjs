// Un résultat de calcul se garde en arrière-plan pendant qu'une commande du même profil relit ses lots : PostgreSQL refuse l'une
// des deux (40001). La commande doit se rejouer d'elle-même, jamais rendre une erreur interne.
import test from 'node:test';
import assert from 'node:assert/strict';
import { makeSocle } from './helpers.mjs';
import { creerFoyer, servirSite } from './famille-support.mjs';

test('une commande qui lit pendant qu’un autre garde le même résultat se rejoue au lieu d’échouer', async (t) => {
  const sur = await makeSocle();
  const site = await servirSite(t, sur);
  const { compte: { Alice } } = await creerFoyer(site);
  let refus = 0;
  sur.socle.store.engine.avantLectures.unshift(async (client, userId, day, meta) => {
    if (meta?.phase !== 'read' || refus) return;
    refus += 1;
    throw Object.assign(new Error('could not serialize access due to concurrent delete'), { code: '40001' });
  });
  // La photo d'un jour passé évince les lots du jour : la suivante les relit dans sa transaction.
  await site.creer(Alice, 'PHOTOS.PRENDRE', { titre: 'Avant', jour: '2026-10-31' });
  await site.creer(Alice, 'PHOTOS.PRENDRE', { titre: 'Aujourd’hui' });
  assert.equal(refus, 1, 'le refus a bien eu lieu pendant une commande');
  assert.equal((await site.lire(Alice, 'PHOTOS.LISTER')).photos.length, 2, 'chaque photo est prise une seule fois');
});
