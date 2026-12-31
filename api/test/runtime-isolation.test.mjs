// Isolation runtime par instance `socle` (AsyncLocalStorage) :
// deux instances `createSocle()` dans le même processus Node gardent des tables vivantes 100 % hermétiques
// (formats, seuils, listes système, calculs du serveur) sans jamais contaminer l'autre instance.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { makeSocle } from './helpers.mjs';
import { euros } from '../../m_moteur/api/m_settings/m_number_format.mjs';
import { seuilEnVigueur } from '../../m_moteur/api/m_settings/m_thresholds.mjs';
import { listeSysteme } from '../../m_moteur/api/m_settings/m_system_lists.mjs';
import { calcul } from '../../m_moteur/api/m_settings/m_calculations.mjs';

test('tables vivantes scopées par instance socle : aucune contamination entre deux instances parallèles', async () => {
  const [{ socle: a }, { socle: b }] = await Promise.all([makeSocle(), makeSocle()]);
  const statuts = listeSysteme('taches.statut');
  try {
    // Personnaliser uniquement l'instance A sur les 4 familles de tables vivantes.
    await a.modules.administration.setParameter('format.separateur.decimal', { value: '.', expectedRevision: 0 });
    await a.modules.administration.setParameter('seuil.meteo.orage', { value: 7, expectedRevision: 0 });
    await a.modules.administration.setParameter('liste.taches.statut', {
      value: [
        { cle: 'todo', libelle: 'À lancer (A)' },
        { cle: 'blocked', libelle: 'À prioriser' },
        { cle: 'doing', libelle: 'En cours' },
        { cle: 'done', libelle: 'Terminée' },
      ],
      expectedRevision: 0,
    });
    await a.modules.administration.setParameter('calcul.budget.marge', { value: 'plafond - paye', expectedRevision: 0 });

    // Vérifier en concurrence (entrelacement asynchrone) que A lit ses valeurs et B conserve les valeurs d'origine.
    const [seenA, seenB] = await Promise.all([
      a.store.withinSystem(async () => {
        a.stateOf({ userId: null });
        await new Promise((r) => setTimeout(r, 10));
        return {
          euros: euros(12.5),
          seuil: seuilEnVigueur('meteoOrage'),
          statut: statuts.todo,
          calcul: calcul('budget.marge', { plafond: 1000, paye: 300, aPayer: 200 }),
        };
      }),
      b.store.withinSystem(async () => {
        b.stateOf({ userId: null });
        await new Promise((r) => setTimeout(r, 5));
        return {
          euros: euros(12.5),
          seuil: seuilEnVigueur('meteoOrage'),
          statut: statuts.todo,
          calcul: calcul('budget.marge', { plafond: 1000, paye: 300, aPayer: 200 }),
        };
      }),
    ]);

    assert.deepEqual(seenA, { euros: '12.50 €', seuil: 7, statut: 'À lancer (A)', calcul: 700 });
    assert.deepEqual(seenB, { euros: '12,50 €', seuil: 2, statut: 'À faire', calcul: 500 });
  } finally {
    await Promise.all([a.close(), b.close()]);
  }
});
