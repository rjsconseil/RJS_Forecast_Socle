// Le foyer de Budget Famille : le mois pas à pas, l'humeur, qui porte quoi, l'ordre du jour du conseil, son compte rendu, et
// ce que le calendrier permet de faire. Un enfant ne reçoit jamais les comptes détaillés (vérifié avec Chloé).
import test from 'node:test';
import assert from 'node:assert/strict';
import { ordreDuJour } from '../src/modules/famille/parcours.mjs';
import { creerFoyer, servirSite } from './famille-support.mjs';

test('famille · conseil : chacun présente tour à tour, et quelqu’un prend le relais', () => {
  const membres = [{ id: 'a', tout: true }, { id: 'b', tout: true }, { id: 'c' }];
  const lire = (debut) => Object.fromEntries(ordreDuJour(membres, (m) => !!m.tout, debut, { decisions: 2 }).map((t) => [t.id, t]));
  const novembre = lire('2026-11-01');
  const decembre = lire('2026-12-01');
  assert.deepEqual(Object.keys(novembre), ['mois', 'comptes', 'decisions', 'projets', 'taches', 'trace']);
  for (const t of Object.values(novembre)) assert.ok(!t.suppleants.includes(t.membreId), t.id);
  for (const id of ['mois', 'comptes']) assert.ok(![novembre[id].membreId, ...novembre[id].suppleants].includes('c'), `${id} parle d'argent : un enfant ne le présente pas`);
  assert.deepEqual([...new Set([novembre.projets, ...novembre.projets.suppleants.map((membreId) => ({ membreId }))].map((x) => x.membreId))].sort(), ['a', 'b', 'c']);
  assert.notEqual(novembre.projets.membreId, decembre.projets.membreId);
  assert.deepEqual([novembre.decisions.nombre, novembre.trace.nombre], [2, null]);
  assert.deepEqual(ordreDuJour([], () => false, '2026-11-01', {}).map((t) => t.membreId), Array(6).fill(null));
});

test('famille · foyer : le mois pas à pas, les charges, le conseil et le calendrier suivent les saisies', async (t) => {
  const site = await servirSite(t);
  const { creer, lire, refus } = site;
  const { compte: { Alice, Bruno, Chloé }, membre, poste } = await creerFoyer(site, { demarrage: '2026-11-01' });
  const etapes = async (qui) => Object.fromEntries((await lire(qui, 'COCKPIT.LIRE')).etapes.map((e) => [e.id, e]));

  // Un foyer neuf : tout est à mettre en place.
  const neuf = await lire(Alice, 'COCKPIT.LIRE');
  assert.equal(neuf.humeur, 'vide');
  assert.deepEqual(neuf.premiersPas.map((p) => [p.id, p.fait]), [['famille', true], ['revenus', false], ['charges', false], ['plafonds', false], ['epargne', false], ['projet', false]]);
  assert.deepEqual([(await etapes(Alice)).preparer.motif, neuf.conseil.dernier, neuf.reglements.nombre], ['sans-revenu', null, 0]);

  await creer(Alice, 'MOUVEMENTS.CREER', { nature: 'recette', libelle: 'Salaire', montant: 3000, posteId: poste.Salaires.id, beneficiaireId: membre.Alice, statut: 'regle', datePrevue: '2026-11-01', datePaiement: '2026-11-01' });
  await creer(Alice, 'MOUVEMENTS.CREER', { libelle: 'Loyer', montant: 900, posteId: poste.Logement.id, payeurId: membre.Bruno, datePrevue: '2026-11-02' });
  await creer(Chloé, 'MOUVEMENTS.CREER', { libelle: 'Bonbons', montant: 5, prive: true, statut: 'regle', datePrevue: '2026-11-03', datePaiement: '2026-11-03' });
  const { projetId } = await creer(Alice, 'PROJETS.CREER', { titre: 'Japon', gabarit: 'voyage', enveloppeCycle: 500, participants: [membre.Alice, membre.Bruno, membre.Chloé] });
  await creer(Alice, 'JALONS.CREER', { id: projetId, titre: 'Passeports', type: 'tache', jour: '2026-11-01', responsableId: membre.Chloé });
  await creer(Alice, 'SUJETS.CREER', { id: projetId, titre: 'Quel hôtel ?', mode: 'unique' });

  const vecu = await etapes(Alice);
  assert.deepEqual([vecu.vivre.etat, vecu.vivre.motif, vecu.vivre.sujet, vecu.vivre.montantCents], ['a_faire', 'retard', 'Loyer', 90000]);
  assert.deepEqual([vecu.preparer.motif, vecu.avancer.motif, vecu.avancer.nombre], ['sans-plafond', 'leurs-retards', 1]);
  const accueil = await lire(Alice, 'COCKPIT.LIRE');
  assert.equal(accueil.humeur, 'serre');
  assert.deepEqual([accueil.reglements.nombre, accueil.reglements.enRetard], [1, 1]);
  const charge = accueil.charges.find((c) => c.membreId === membre.Chloé);
  assert.deepEqual([charge.taches, charge.tachesEnRetard, charge.premiere.titre], [1, 1, 'Passeports']);
  const programme = (vue) => Object.fromEntries(vue.conseil.ordreDuJour.map((x) => [x.id, x.nombre]));
  assert.deepEqual(programme(accueil), { mois: null, comptes: accueil.equilibre.length, decisions: 1, projets: 1, taches: 1, trace: null });

  // Chloé lit ce qui la concerne, jamais les comptes du foyer.
  const enfant = await lire(Chloé, 'COCKPIT.LIRE');
  assert.deepEqual([enfant.detail, enfant.equilibre, enfant.plafonds, enfant.premiersPas, programme(enfant).comptes], [false, [], null, [], null]);
  assert.deepEqual(enfant.etapes.map((e) => [e.id, e.motif]), [['decider', enfant.etapes[0].motif], ['avancer', 'mes-retards']]);
  assert.ok(!enfant.reglements.lignes.some((m) => m.libelle === 'Loyer' && m.payeurId !== membre.Chloé), 'le loyer des parents ne se lit pas ici');

  // Le compte rendu : un parent le garde, l'accueil le rappelle, l'étape de fin de mois le sait.
  assert.equal((await refus(Chloé, 'PHOTOS.PRENDRE', { type: 'conseil', titre: 'Conseil' }, { requestKey: 'conseil-chloe' })).status, 403);
  assert.equal((await refus(Alice, 'PHOTOS.PRENDRE', { type: 'cloture', titre: 'Non' }, { requestKey: 'conseil-cloture' })).status, 400);
  await creer(Alice, 'PHOTOS.PRENDRE', { type: 'conseil', titre: 'Conseil de novembre', note: 'On garde le cap\nÉtaient là : Alice, Bruno' });
  const apres = await lire(Bruno, 'COCKPIT.LIRE');
  assert.deepEqual([apres.conseil.dernier.titre, apres.conseil.dernier.note.split('\n')[0]], ['Conseil de novembre', 'On garde le cap']);
  assert.equal(apres.etapes.find((e) => e.id === 'conclure').motif, 'conseil-tenu');

  // Le calendrier dit ce qui est fait, par qui, et porte la révision qu'un geste demandera.
  const periode = { debut: '2026-11-01', fin: '2026-11-30' };
  const { evenements, periodes } = await lire(Alice, 'CALENDRIER.LIRE', periode);
  const le = (libelle) => evenements.find((e) => e.libelle === libelle);
  assert.deepEqual([le('Loyer').fait, le('Loyer').payeurId, le('Loyer').revision > 0, le('Salaire').fait], [false, membre.Bruno, true, true]);
  assert.deepEqual([le('Passeports').fait, le('Passeports').gabarit, le('Passeports').revision > 0], [false, 'voyage', true]);
  assert.ok(!le('Bonbons'), 'une dépense privée ne se lit que par son auteur');
  assert.ok(periodes.length > 0);
  const vuDeChloe = await lire(Chloé, 'CALENDRIER.LIRE', periode);
  assert.deepEqual(vuDeChloe.periodes, []);
  assert.deepEqual(['Loyer', 'Bonbons', 'Passeports'].map((l) => vuDeChloe.evenements.some((e) => e.libelle === l)), [false, true, true]);
});
