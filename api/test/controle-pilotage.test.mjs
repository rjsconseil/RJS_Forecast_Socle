// Contrôle du pilotage par Réglages : chaque paramètre du grand noyau a sa page dans la section Réglages.
import test from 'node:test';
import assert from 'node:assert/strict';
import { reglesDuSite, relevePilotage } from '../../scripts/controle-pilotage.mjs';

test('pilotage : le rangement est lu dans le site, et chaque paramètre se règle dans une page de Réglages', async () => {
  const pageOf = reglesDuSite();
  assert.deepEqual(
    ['metric.bpm.revenus', 'metric-label.bpm.revenus', 'format.date.style', 'liste.taches.statut', 'budget.centresStandards', 'navigation.presentation', 'couleur.signaux', 'seuil.jauges', 'vocabulaire.mots', 'vocabulaire.textes', 'rjsf.texte.accordZero', 'inconnu.cle'].map(pageOf),
    ['calculs', 'calculs', 'formats', 'listes', 'listes', 'parametres', 'parametres', 'parametres', 'vocabulaire', 'textes', 'textes', 'autres'],
  );
  const r = await relevePilotage();
  assert.ok(r.total >= 99);
  assert.deepEqual([r.sansPage, r.sansNom, r.sansDescription], [[], [], []]);
});
