// Patrimoine familial et objectifs d'épargne. Une dépense payée par le patrimoine n'est jamais réécrite ici : elle vit dans
// les mouvements, et la base la déduit du stock.
import { fail } from '../../moteur/m_erreurs.mjs';
import { today } from '../../moteur/m_horloge.mjs';
import { booleen, date, expectedRevisionOf, money, oneOf, text } from '../../moteur/m_validation.mjs';
import { ETATS, LISTES_ETATS } from '../../../../shared/produit/etats.mjs';

const G = ETATS.familleOrigine;
const donne = (input, champ) => Object.hasOwn(input ?? {}, champ);
const ajouter = (a, b) => a + b;
const sortie = (montant) => -montant;

export function createPatrimoine(socle, droits, acces) {
  const { om } = socle;
  const stock = (etat) => acces.lignes(etat, 'famillePatrimoine').find((p) => p.courant) ?? null;

  /**
   * Un apport, un retrait ou l'épargne de départ. Avec un objectif, la somme y est placée ; avec `depuisLeStock`, elle est
   * prise sur l'épargne déjà là : une sortie et une entrée du même montant, donc aucun effet sur le total.
   */
  function ecrire(tx, ctx, input, auteur) {
    const origine = oneOf('origine', input.origine, [G.depart, G.apport, G.retrait], G.apport);
    const montant = money('montant', input.montant, { positive: true });
    const jour = date('jour', input.jour) ?? today();
    if (jour > today()) fail('FUTURE_REALIZATION', 'Une écriture du patrimoine ne peut pas être datée dans l’avenir.', { field: 'jour' });
    acces.cycleOuvert(tx.draft, jour, 'jour');
    const objectifId = om.reference(tx.draft, { field: 'objectifId', id: input.objectifId, kinds: 'objectif', userId: ctx.userId });
    const libelle = text('libelle', input.libelle, { max: 160 }) || (objectifId ? om.get(tx.draft, 'objectif', objectifId).nom : 'Épargne du foyer');
    const ligne = (champs) => om.create(tx, 'ecriturePatrimoine', { origine, libelle, jour, objectifId, photoId: null, auteurId: auteur.id, ...champs });
    const depuisLeStock = booleen('depuisLeStock', input.depuisLeStock);
    if (depuisLeStock && !objectifId) fail('VALIDATION', 'Choisis l’objectif qui reçoit cette somme.', { field: 'objectifId' });
    if (depuisLeStock) ligne({ origine: G.retrait, montantCents: sortie(montant), objectifId: null });
    const ecrite = ligne({ montantCents: origine === G.retrait ? sortie(montant) : montant });
    const apres = stock(tx.draft);
    if (apres.stockCents < 0 || (depuisLeStock && apres.libreCents < 0)) fail('FORBIDDEN_BY_RULE', 'Il n’y a pas assez d’épargne disponible pour cela.', { field: 'montant' });
    if (objectifId && acces.ligne(tx.draft, 'familleObjectifs', objectifId).placeCents < 0) fail('FORBIDDEN_BY_RULE', 'Cet objectif ne contient pas autant.', { field: 'montant' });
    return ecrite;
  }

  const mouvementer = (ctx, input) => om.command('familleMouvementerPatrimoine', ctx, input, (tx) => {
    const auteur = droits.exiger(tx.draft, ctx, 'gerer');
    return { ecritureId: ecrire(tx, ctx, input, auteur).id };
  }, { creation: true });

  /** « Et si on ajoutait 1 500 € au voyage ? » : la somme entre dans l'enveloppe d'un projet, ou sur un objectif, sans rien écrire. */
  async function simuler(ctx, input) {
    const avant = socle.stateOf(ctx);
    const auteur = droits.exiger(avant, ctx, 'gerer');
    const projetId = om.reference(avant, { field: 'projetId', id: input.projetId, kinds: 'projet', userId: ctx.userId });
    if (!projetId && !input.objectifId) fail('VALIDATION', 'Choisis un projet ou un objectif.', { field: 'projetId' });
    const { draft } = await om.simulate('familleSimulerPatrimoine', ctx, input, (tx) => {
      if (!projetId) return { id: ecrire(tx, ctx, input, auteur).id };
      const projet = om.get(tx.draft, 'projet', projetId);
      om.update(tx, projet, { enveloppePatrimoineCents: ajouter(projet.enveloppePatrimoineCents, money('montant', input.montant, { positive: true })) });
      return { id: projetId };
    });
    const vue = (etat) => ({
      patrimoine: stock(etat), projet: projetId ? acces.ligne(etat, 'familleProjets', projetId) : null,
      objectif: input.objectifId ? acces.ligne(etat, 'familleObjectifs', input.objectifId) : null,
    });
    const [a, b] = [vue(avant), vue(draft)];
    return { possible: b.patrimoine.libreCents >= 0, avant: a, apres: b };
  }

  function champsDeLObjectif(etat, ctx, input, creation) {
    const lus = {};
    const veut = (champ) => creation || donne(input, champ);
    if (veut('nom')) lus.nom = text('nom', input.nom, { required: true, max: 120 });
    if (veut('cible')) lus.cibleCents = money('cible', input.cible, { positive: true });
    if (veut('echeance')) lus.echeance = date('echeance', input.echeance);
    if (veut('projetId')) lus.projetId = om.reference(etat, { field: 'projetId', id: input.projetId, kinds: 'projet', userId: ctx.userId });
    return lus;
  }

  const creerObjectif = (ctx, input) => om.command('familleCreerObjectif', ctx, input, (tx) => {
    droits.exiger(tx.draft, ctx, 'gerer');
    return { objectifId: om.create(tx, 'objectif', { ...champsDeLObjectif(tx.draft, ctx, input, true), statut: ETATS.familleStatutObjectif.actif }).id };
  }, { creation: true });

  const modifierObjectif = (ctx, objectifId, input) => om.command('familleModifierObjectif', ctx, { ...input, objectifId }, (tx) => {
    droits.exiger(tx.draft, ctx, 'gerer');
    const objectif = om.owned(tx.draft, 'objectif', objectifId, ctx.userId);
    om.checkRevision(objectif, expectedRevisionOf(input));
    const lus = champsDeLObjectif(tx.draft, ctx, input, false);
    if (donne(input, 'statut')) lus.statut = oneOf('statut', input.statut, LISTES_ETATS.familleStatutObjectif);
    om.update(tx, objectif, lus);
    return { objectifId, revision: objectif.revision };
  });

  return { mouvementer, simuler, creerObjectif, modifierObjectif };
}
