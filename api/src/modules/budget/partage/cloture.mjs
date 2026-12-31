// Clôture d'un cycle du budget partagé : son résultat et la part due de chacun sont figés tels que la base les a calculés,
// puis le résultat rejoint l'épargne du budget. L'application ajoute ce qu'elle garde de ce jour (une photo, par exemple).
import { fail } from '../../../../../m_moteur/api/m_errors.mjs';
import { text } from '../../../../../m_moteur/api/m_validation.mjs';
import { CODES_LISTES } from '../../../../../shared/produit/listes.mjs';
import { assertClosable, exigerRelecture } from '../../cycle/api.mjs';
import { CLOTURE } from './vocabulaire.mjs';

const S = CODES_LISTES['bilans.statut'];
/** Une période du moteur de clôture, à partir du cycle que la base calcule. */
const periode = (c) => ({ key: c.cle, start: c.debut, end: c.fin, status: c.clos ? S.closed : c.phase === 'passe' ? S.ended : S.current });
const REFUS = Object.freeze({
  close: (p) => fail('PERIOD_CLOSED', 'Ce cycle est déjà clos.', { cycle: p.key }),
  enCours: (p) => fail('FORBIDDEN_BY_RULE', 'Un cycle se clôture une fois terminé.', { cycle: p.key, fin: p.end }),
  avant: (_p, premier) => fail('FORBIDDEN_BY_RULE', 'Clôture d’abord le cycle précédent.', { cycle: premier.key }),
});

export function createCloture(socle, acces, { nom, droits, garderTrace, verser, cycles: cadres }) {
  const { om } = socle;

  /** Ce qui empêche de fermer un cycle : ses mouvements encore attendus. */
  const resteOuvert = (etat, cle) => acces.lignes(etat, 'partageEcheances').filter((e) => e.cycle === cle && !e.prive && e.etat !== 'regle');

  /** Ferme le plus ancien cycle ouvert, tel que la personne l'a relu (`expectedResultCents`), et verse son résultat. */
  const cloturer = (ctx, input) => om.command(`${nom}Cloturer`, ctx, input, (tx) => {
    const auteur = droits.exiger(tx.draft, ctx, 'gerer');
    const cycles = acces.cycles(tx.draft);
    const cycle = cycles.find((c) => c.cle === input.cycle);
    if (!cycle) fail('NOT_FOUND', 'Ce cycle n’existe pas.', { cycle: input.cycle });
    const fermee = periode(cycle);
    const premierOuvert = cycles.filter((c) => !c.clos).sort((x, y) => x.debut.localeCompare(y.debut))[0];
    assertClosable(fermee, periode(premierOuvert ?? cycle), REFUS);
    const restants = resteOuvert(tx.draft, cycle.cle);
    if (restants.length) fail('CLOSING_INCOMPLETE', 'Des mouvements attendent encore : règle-les, reporte-les ou écarte-les.', { cycle: cycle.cle, nombre: restants.length });
    exigerRelecture(input.expectedResultCents ?? null, cycle.soldeRealiseCents, () => fail(
      'CLOSING_PREVIEW_STALE', 'Le résultat du cycle a changé depuis ta relecture. Relis-le avant de valider.', { cycle: cycle.cle, resultatCents: cycle.soldeRealiseCents },
    ));
    const note = text('note', input.note, { max: 2000 });
    // Tout se lit avant d'écrire : la première écriture ferme le cycle, et la base le calculerait autrement.
    const parts = acces.lignes(tx.draft, 'partageMembres').filter((l) => l.cycle === cycle.cle);
    const trace = garderTrace(tx, ctx, { cycle, note, auteur });
    const cloture = cadres.clore(tx, acces.cadreDe(tx.draft, ctx), fermee, { shared: true, ...CLOTURE.ecrire({ resultatCents: cycle.soldeRealiseCents, note, auteurId: auteur.id }) });
    for (const l of parts) om.create(tx, 'budgetClosureDue', { closureId: cloture.id, participantId: l.membreId, dueCents: l.attenduCents, dueRealizedCents: l.attenduRegleCents });
    if (cycle.soldeRealiseCents !== 0) verser(tx, ctx, { clotureId: cloture.id, libelle: cycle.cle, montantCents: cycle.soldeRealiseCents, jour: cycle.fin, auteur });
    return { ...trace, cycle: cycle.cle, resultatCents: cycle.soldeRealiseCents };
  }, { creation: true });

  return { cloturer, resteOuvert };
}
