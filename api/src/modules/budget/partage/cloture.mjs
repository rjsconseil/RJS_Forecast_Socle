// Clôture d'un cycle du budget partagé : son résultat et la part due de chacun sont figés tels que la base les a calculés,
// puis le résultat rejoint l'épargne du budget. L'application ajoute ce qu'elle garde de ce jour (une photo, par exemple).
import { fail } from '../../../moteur/m_erreurs.mjs';
import { text } from '../../../moteur/m_validation.mjs';
import { CLOTURE } from './vocabulaire.mjs';

export function createCloture(socle, acces, { nom, droits, garderTrace, verser }) {
  const { om } = socle;

  /** Ce qui empêche de fermer un cycle : ses mouvements encore attendus. */
  const resteOuvert = (etat, cle) => acces.lignes(etat, 'partageEcheances').filter((e) => e.cycle === cle && !e.prive && e.etat !== 'regle');

  /** Ferme le plus ancien cycle ouvert, tel que la personne l'a relu (`expectedResultCents`), et verse son résultat. */
  const cloturer = (ctx, input) => om.command(`${nom}Cloturer`, ctx, input, (tx) => {
    const auteur = droits.exiger(tx.draft, ctx, 'gerer');
    const cycles = acces.cycles(tx.draft);
    const cycle = cycles.find((c) => c.cle === input.cycle);
    if (!cycle) fail('NOT_FOUND', 'Ce cycle n’existe pas.', { cycle: input.cycle });
    if (cycle.clos) fail('PERIOD_CLOSED', 'Ce cycle est déjà clos.', { cycle: cycle.cle });
    if (cycle.phase !== 'passe') fail('FORBIDDEN_BY_RULE', 'Un cycle se clôture une fois terminé.', { cycle: cycle.cle, fin: cycle.fin });
    const avant = cycles.find((c) => c.debut < cycle.debut && !c.clos);
    if (avant) fail('FORBIDDEN_BY_RULE', 'Clôture d’abord le cycle précédent.', { cycle: avant.cle });
    const restants = resteOuvert(tx.draft, cycle.cle);
    if (restants.length) fail('CLOSING_INCOMPLETE', 'Des mouvements attendent encore : règle-les, reporte-les ou écarte-les.', { cycle: cycle.cle, nombre: restants.length });
    if (input.expectedResultCents !== cycle.soldeRealiseCents) {
      fail('CLOSING_PREVIEW_STALE', 'Le résultat du cycle a changé depuis ta relecture. Relis-le avant de valider.', { cycle: cycle.cle, resultatCents: cycle.soldeRealiseCents });
    }
    const note = text('note', input.note, { max: 2000 });
    // Tout se lit avant d'écrire : la première écriture ferme le cycle, et la base le calculerait autrement.
    const parts = acces.lignes(tx.draft, 'partageMembres').filter((l) => l.cycle === cycle.cle);
    const trace = garderTrace(tx, ctx, { cycle, note, auteur });
    const cloture = om.create(tx, 'budgetClosure', CLOTURE.ecrire({
      budgetId: acces.budgetDe(tx.draft, ctx).id, cycleCle: cycle.cle, cycleDebut: cycle.debut, cycleFin: cycle.fin, resultatCents: cycle.soldeRealiseCents, note, auteurId: auteur.id,
    }));
    for (const l of parts) om.create(tx, 'budgetClosureDue', { closureId: cloture.id, participantId: l.membreId, dueCents: l.attenduCents, dueRealizedCents: l.attenduRegleCents });
    if (cycle.soldeRealiseCents !== 0) verser(tx, ctx, { clotureId: cloture.id, libelle: cycle.cle, montantCents: cycle.soldeRealiseCents, jour: cycle.fin, auteur });
    return { ...trace, cycle: cycle.cle, resultatCents: cycle.soldeRealiseCents };
  }, { creation: true });

  return { cloturer, resteOuvert };
}
