// Budget partagé : son ouverture et ses réglages, ses participants et ses clés de répartition.
import { fail } from '../../../../../m_moteur/api/m_errors.mjs';
import { today } from '../../../../../m_moteur/api/m_clock.mjs';
import { booleen, date, integer, money, oneOf, percent, text } from '../../../../../m_moteur/api/m_validation.mjs';
import { cycleFields } from '../../cycle/api.mjs';
import { verifierVersion } from '../../../produit/traduction.mjs';
import { ETATS, LISTES_ETATS } from '../../../../../shared/produit/etats.mjs';
import { POSTES_STANDARD } from './postes-standard.mjs';
import { CADRE, FOYER, PART, PARTICIPANT, POSTE } from './vocabulaire.mjs';

const C = ETATS.partageCle;
const CLES_DU_BUDGET = LISTES_ETATS.partageCle.filter((c) => c !== C.personnel);
/** Les formats du site n'affichent que des euros : proposer une autre devise montrerait de faux montants. */
const DEVISES = ['EUR'];
const faitCentPourCent = (parts) => Math.abs(parts.reduce((total, part) => total + part, 0) - 100) < 0.001;
const donne = (input, champ) => Object.hasOwn(input ?? {}, champ);

/** Champs d'un participant lus dans une saisie ; seuls ceux qui sont donnés comptent. */
export function lireParticipant(input) {
  const lus = {};
  if (donne(input, 'nom')) lus.nom = text('nom', input.nom, { required: true, max: 60 });
  if (donne(input, 'contribue')) lus.contribue = booleen('contribue', input.contribue);
  if (donne(input, 'revenuMensuel')) lus.revenuMensuelCents = money('revenuMensuel', input.revenuMensuel, { nullable: true });
  if (donne(input, 'contributionFixe')) lus.contributionFixeCents = money('contributionFixe', input.contributionFixe, { nullable: true });
  if (donne(input, 'argentDePoche')) lus.argentDePocheCents = money('argentDePoche', input.argentDePoche, { nullable: true });
  return lus;
}

export function createParticipants(socle, acces, { nom, droits, cycles, gestes, portees: { porteeCatalogue } }) {
  const { om } = socle;
  /** Le budget partagé, tel que le contrat le montre, quand une version est vérifiée. */
  const motDuFoyer = (etat, ctx) => ({ lire: () => acces.foyerDe(etat, ctx) });

  /** Ouvre le budget partagé de la partition et le cadre de ses cycles. */
  function ouvrir(tx, ctx, input) {
    if (acces.budgetDe(tx.draft, ctx)) fail('FORBIDDEN_BY_RULE', 'Ce compte a déjà un foyer.');
    const lus = {
      nom: text('nom', input.nom, { required: true, max: 80 }), devise: oneOf('devise', input.devise, DEVISES, 'EUR'),
      // limite de structure : le jour existe dans tous les mois.
      ancrage: integer('ancrage', input.ancrage ?? 1, { min: 1, max: 28 }), demarrage: date('demarrage', input.demarrage) ?? today(),
      cle: oneOf('cle', input.cle, CLES_DU_BUDGET, C.parts_egales), argentDePoche: booleen('argentDePoche', input.argentDePoche),
    };
    const cadence = socle.modules.cycle.exigerCadenceAutorisee(tx.draft, input.cadence);
    const budget = om.create(tx, 'budget', { shared: true, role: ETATS.roleBudget.shared, coreProjectId: null, parentBudgetId: null, ...FOYER.ecrire(lus) });
    cycles.lier(tx, budget.id, { ...cycleFields({ anchorDay: lus.ancrage, startDate: lus.demarrage, frequency: cadence }), shared: true });
    return acces.foyerDe(tx.draft, ctx);
  }
  const ouvrirPostes = (tx, ctx) => POSTES_STANDARD.forEach((p, i) => gestes.saisirPoste(tx, porteeCatalogue(ctx), { ...p, ordre: i + 1 }));

  const configurer = (ctx, input) => om.command(`${nom}ConfigurerFoyer`, ctx, input, (tx) => {
    droits.exiger(tx.draft, ctx, 'configurer');
    const budget = acces.budgetDe(tx.draft, ctx);
    const cadre = acces.cadreDe(tx.draft, ctx);
    verifierVersion(om, motDuFoyer(tx.draft, ctx), budget, input);
    const patch = {};
    if (donne(input, 'nom')) patch.nom = text('nom', input.nom, { required: true, max: 80 });
    if (donne(input, 'devise')) patch.devise = oneOf('devise', input.devise, DEVISES);
    if (donne(input, 'argentDePoche')) patch.argentDePoche = booleen('argentDePoche', input.argentDePoche);
    const reglage = {};
    for (const [champ, colonne] of Object.entries(CADRE)) {
      if (!donne(input, champ) || input[champ] === cadre[colonne]) continue;
      if (champ === 'cadence') {
        const cadence = socle.modules.cycle.exigerCadenceAutorisee(tx.draft, input.cadence);
        if (cadence === (cadre.frequency ?? 'monthly')) continue;
        cycles.exigerReglable(tx.draft, cadre, { [colonne]: cadence }, champ, 'Un cycle est déjà clos : le début et la cadence des cycles ne changent plus.');
        reglage[colonne] = cadence;
        continue;
      }
      cycles.exigerReglable(tx.draft, cadre, { [colonne]: input[champ] }, champ, 'Un cycle est déjà clos : le début et la cadence des cycles ne changent plus.');
      // limite de structure : le jour existe dans tous les mois.
      reglage[colonne] = champ === 'ancrage' ? integer('ancrage', input.ancrage, { min: 1, max: 28 }) : date('demarrage', input.demarrage, { required: true });
    }
    if (Object.keys(reglage).length) cycles.regler(tx, cadre, reglage);
    om.update(tx, budget, FOYER.ecrire(patch));
    return { foyerId: budget.id, revision: budget.revision };
  });

  // ---------- participants : l'application décide qui entre et avec quels droits ----------

  const ajouter = (tx, ctx, champs) => PARTICIPANT.lire(om.create(tx, 'budgetParticipant', PARTICIPANT.ecrire({
    contribue: false, revenuMensuelCents: null, contributionFixeCents: null, argentDePocheCents: null, compteId: null, codeInvitation: null, ...champs, budgetId: acces.budgetDe(tx.draft, ctx).id,
  })));
  /** Modifie un participant ; sans `patch`, sa version avance quand même : elle vaut aussi pour ce que l'application lui ajoute. */
  const modifier = (tx, ctx, id, patch) => PARTICIPANT.lire(om.update(tx, om.owned(tx.draft, 'budgetParticipant', id, ctx.userId), PARTICIPANT.ecrire(patch)));
  const exigerParticipant = (etat, ctx, id) => PARTICIPANT.lire(om.owned(etat, 'budgetParticipant', id, ctx.userId));
  const exigerVersion = (etat, ctx, id, input) => verifierVersion(om, PARTICIPANT, om.owned(etat, 'budgetParticipant', id, ctx.userId), input);

  // ---------- clés de répartition ----------

  /** La clé du budget, ou la règle propre d'un poste (`posteId`), avec les pourcentages de chacun quand elle en demande. */
  const configurerCles = (ctx, input) => om.command(`${nom}ConfigurerCles`, ctx, input, (tx) => {
    droits.exiger(tx.draft, ctx, 'configurer');
    const poste = input.posteId ? acces.exiger(tx.draft, ctx, 'costCenter', input.posteId) : null;
    const cible = poste ?? acces.budgetDe(tx.draft, ctx);
    verifierVersion(om, poste ? { lire: (p) => acces.lirePoste(tx.draft, p) } : motDuFoyer(tx.draft, ctx), cible, input);
    const admises = poste ? CLES_DU_BUDGET.filter((c) => c !== C.montant_fixe) : CLES_DU_BUDGET;
    const cle = poste && input.cle == null ? null : oneOf('cle', input.cle, admises);
    if (cle === C.pourcentages) enregistrerParts(tx, ctx, poste?.id ?? null, input.parts);
    om.update(tx, cible, poste ? POSTE.ecrire({ regle: cle }) : FOYER.ecrire({ cle }));
    return { id: cible.id, revision: cible.revision };
  });

  function enregistrerParts(tx, ctx, posteId, parts) {
    if (!Array.isArray(parts) || !parts.length) fail('VALIDATION', 'Donne le pourcentage de chaque membre qui contribue.', { field: 'parts' });
    const lues = parts.map((p, i) => ({ membreId: om.owned(tx.draft, 'budgetParticipant', p?.membreId, ctx.userId).id, part: percent(`parts[${i}].part`, p?.part, { min: 0, max: 100 }) }));
    if (!faitCentPourCent(lues.map((p) => p.part))) fail('VALIDATION', 'Les pourcentages doivent faire 100 % au total.', { field: 'parts' });
    const budgetId = acces.budgetDe(tx.draft, ctx).id;
    const anciennes = om.by(tx.draft, 'budgetShare', 'userId', ctx.userId).filter((p) => (p.costCenterId ?? null) === posteId);
    for (const { membreId, part } of lues) {
      const ancienne = anciennes.find((p) => p.participantId === membreId);
      if (ancienne) om.update(tx, ancienne, PART.ecrire({ part })); else om.create(tx, 'budgetShare', { budgetId, ...PART.ecrire({ posteId, membreId, part }) });
    }
    for (const oubliee of anciennes.filter((p) => !lues.some((l) => l.membreId === p.participantId))) om.update(tx, oubliee, PART.ecrire({ part: 0 }));
  }

  return {
    lireParticipant, ouvrir, ouvrirPostes, configurer, configurerCles, ajouterParticipant: ajouter, modifierParticipant: modifier, exigerParticipant, exigerVersionDuParticipant: exigerVersion,
  };
}
