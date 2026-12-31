// Projets du foyer : enveloppe, participants, lots, étapes et demandes de dépassement. Rien ici n'est propre à un voyage :
// les catégories de lots sont libres et le gabarit ne sert qu'à l'affichage.
import { fail } from '../../../../m_moteur/api/m_errors.mjs';
import { booleen, date, expectedRevisionOf, integer, money, oneOf, text } from '../../../../m_moteur/api/m_validation.mjs';
import { ETATS, LISTES_ETATS } from '../../../../shared/produit/etats.mjs';
import { estActif, estParent } from './droits.mjs';

const P = ETATS.familleStatutProjet;
/** Où en est l'enveloppe selon le projet : finie avec lui, abandonnée avec lui, active sinon. */
const ENVELOPPE = { [P.termine]: ETATS.statutEnveloppe.released, [P.abandonne]: ETATS.statutEnveloppe.abandoned };
/** Les trois parts de l'enveloppe que l'écran envoie, et la source de financement de chacune. */
export const PARTS = Object.freeze({ enveloppeCycle: 'cycle', enveloppePatrimoine: 'patrimoine', enveloppeCagnotte: 'cagnotte' });
const donne = (input, champ) => Object.hasOwn(input ?? {}, champ);
/** Une demande née d'une décision garde le vote dont elle vient. */
export const pourLeSujet = (sujetId) => (sujetId ? { requesterType: 'sujet', requesterId: sujetId } : {});
export const heure = (champ, valeur) => {
  if (valeur == null || valeur === '') return null;
  if (!/^([01]\d|2[0-3]):[0-5]\d$/.test(valeur)) fail('VALIDATION', 'Une heure s’écrit comme 09:30.', { field: champ });
  return valeur;
};

export function createProjets(socle, droits, liens, partage, financement) {
  const { om } = socle;
  const reference = (etat, ctx, field, id, kinds, nullable = true) => om.reference(etat, { field, id, kinds, userId: ctx.userId, nullable });

  function champsDuProjet(etat, ctx, input, creation) {
    const lus = {};
    const veut = (champ) => creation || donne(input, champ);
    if (veut('titre')) lus.titre = text('titre', input.titre, { required: true, max: 120 });
    if (veut('description')) lus.description = text('description', input.description, { max: 4000 });
    if (veut('gabarit')) lus.gabarit = oneOf('gabarit', input.gabarit, LISTES_ETATS.familleGabarit, ETATS.familleGabarit.autre);
    for (const champ of ['debut', 'fin']) if (veut(champ)) lus[champ] = date(champ, input[champ]);
    if (veut('responsableId')) lus.responsableId = reference(etat, ctx, 'responsableId', input.responsableId, 'budgetParticipant');
    return lus;
  }
  /** Ce que chaque source apporte à l'enveloppe, en euros ; à la création, une part absente vaut 0. */
  const partsDonnees = (input, creation) => Object.fromEntries(Object.entries(PARTS).filter(([champ]) => creation || donne(input, champ)).map(([champ, source]) => {
    money(champ, input[champ] ?? 0);
    return [source, input[champ] ?? 0];
  }));
  const verifierDates = (projet) => {
    if (projet.debut && projet.fin && projet.fin < projet.debut) fail('VALIDATION', 'La fin ne peut pas venir avant le début.', { field: 'fin' });
  };
  const lireEtalement = (etat, input) => {
    if (!donne(input, 'etalement')) return undefined;
    if (input.etalement === null) return null;
    if (!socle.modules.financement.etalementActif(etat)) {
      fail('FORBIDDEN_BY_RULE', 'L’étalement multi-cycles n’est pas activé pour cette application (réglage financement.etalementActif dans /admin/Financement).', { parameter: 'financement.etalementActif' });
    }
    if (typeof input.etalement !== 'object' || Array.isArray(input.etalement)) {
      fail('VALIDATION', 'Indique un nombre de cycles pour l’étalement.', { field: 'etalement' });
    }
    return {
      periods: input.etalement.periodes ?? input.etalement.periods,
      ...(input.etalement.debut !== undefined || input.etalement.startKey !== undefined ? { startKey: input.etalement.debut ?? input.etalement.startKey } : {}),
    };
  };

  /** Les participants voulus deviennent ceux du projet ; un participant retiré garde ses avis et ses votes passés. */
  function enregistrerParticipants(tx, ctx, projetId, voulus) {
    if (!Array.isArray(voulus)) fail('VALIDATION', 'Donne la liste des participants.', { field: 'participants' });
    const existants = om.by(tx.draft, 'participant', 'projetId', projetId);
    const lus = voulus.map((v) => ({
      membreId: reference(tx.draft, ctx, 'participants', typeof v === 'string' ? v : v?.membreId, 'budgetParticipant', false),
      cagnotteViseeCents: money('cagnotteVisee', typeof v === 'string' ? null : v?.cagnotteVisee, { nullable: true }),
    }));
    for (const { membreId, cagnotteViseeCents } of lus) {
      const deja = existants.find((e) => e.membreId === membreId);
      if (deja) om.update(tx, deja, { actif: true, cagnotteViseeCents }); else om.create(tx, 'participant', { projetId, membreId, actif: true, cagnotteViseeCents });
    }
    for (const parti of existants.filter((e) => e.actif && !lus.some((l) => l.membreId === e.membreId))) om.update(tx, parti, { actif: false });
  }

  const creer = (ctx, input) => om.command('familleCreerProjet', ctx, input, (tx) => {
    const auteur = droits.exiger(tx.draft, ctx, 'gerer');
    const lus = champsDuProjet(tx.draft, ctx, input, true);
    const parts = partsDonnees(input, true);
    const spread = lireEtalement(tx.draft, input);
    verifierDates(lus);
    const envelopeId = financement.ouvrir(tx, { sources: parts, ...(spread !== undefined ? { spread } : {}) }).id;
    const projet = om.create(tx, 'projet', { ...lus, envelopeId, responsableId: lus.responsableId ?? auteur.id, statut: oneOf('statut', input.statut, [P.ideation, P.preparation, P.en_cours], P.ideation) });
    enregistrerParticipants(tx, ctx, projet.id, input.participants ?? droits.membresDe(tx.draft, ctx).filter(estActif).map((m) => m.id));
    return { projetId: projet.id };
  }, { creation: true });

  const modifier = (ctx, projetId, input) => om.command('familleModifierProjet', ctx, { ...input, projetId }, (tx) => {
    droits.exiger(tx.draft, ctx, 'gerer');
    const projet = om.owned(tx.draft, 'projet', projetId, ctx.userId);
    om.checkRevision(projet, expectedRevisionOf(input));
    const lus = champsDuProjet(tx.draft, ctx, input, false);
    const parts = partsDonnees(input, false);
    const spread = lireEtalement(tx.draft, input);
    verifierDates({ ...projet, ...lus });
    const garde = liens.garde(tx.draft, projetId);
    om.update(tx, projet, lus);
    if (Object.keys(parts).length) financement.ajuster(tx, projet.envelopeId, parts);
    if (spread !== undefined) financement.etaler(tx, projet.envelopeId, spread);
    if (donne(input, 'participants')) enregistrerParticipants(tx, ctx, projetId, input.participants);
    garde(tx.draft);
    return { projetId, revision: projet.revision };
  });

  /** Fait avancer le projet. L'abandon garde ce qui est réglé, écarte ce qui était prévu et libère le reste de l'enveloppe. */
  const statuer = (ctx, projetId, input) => om.command('familleStatuerProjet', ctx, { ...input, projetId }, (tx) => {
    droits.exiger(tx.draft, ctx, 'gerer');
    const projet = om.owned(tx.draft, 'projet', projetId, ctx.userId);
    om.checkRevision(projet, expectedRevisionOf(input));
    const statut = oneOf('statut', input.statut, LISTES_ETATS.familleStatutProjet);
    om.update(tx, projet, { statut });
    financement.statuer(tx, projet.envelopeId, ENVELOPPE[statut] ?? ETATS.statutEnveloppe.active);
    if (statut === P.abandonne) partage.mouvements.ecarterDuProjet(tx, projetId, 'Projet abandonné');
    return { projetId, revision: projet.revision };
  });

  // ---------- lots ----------

  const creerLot = (ctx, projetId, input) => om.command('familleCreerLot', ctx, { ...input, projetId }, (tx) => {
    droits.exiger(tx.draft, ctx, 'gerer');
    om.owned(tx.draft, 'projet', projetId, ctx.userId);
    const garde = liens.garde(tx.draft, projetId);
    const lot = om.create(tx, 'lot', {
      projetId, nom: text('nom', input.nom, { required: true, max: 80 }), categorie: text('categorie', input.categorie, { max: 60 }),
      montantCents: money('montant', input.montant ?? 0), statut: ETATS.familleStatutLot.actif, ordre: om.by(tx.draft, 'lot', 'projetId', projetId).length + 1,
    });
    garde(tx.draft);
    return { lotId: lot.id };
  }, { creation: true });

  const modifierLot = (ctx, lotId, input) => om.command('familleModifierLot', ctx, { ...input, lotId }, (tx) => {
    droits.exiger(tx.draft, ctx, 'gerer');
    const lot = om.owned(tx.draft, 'lot', lotId, ctx.userId);
    om.checkRevision(lot, expectedRevisionOf(input));
    const lus = {};
    if (donne(input, 'nom')) lus.nom = text('nom', input.nom, { required: true, max: 80 });
    if (donne(input, 'categorie')) lus.categorie = text('categorie', input.categorie, { max: 60 });
    if (donne(input, 'montant')) lus.montantCents = money('montant', input.montant);
    if (donne(input, 'statut')) lus.statut = oneOf('statut', input.statut, LISTES_ETATS.familleStatutLot);
    const garde = liens.garde(tx.draft, lot.projetId);
    om.update(tx, lot, lus);
    garde(tx.draft);
    return { lotId, revision: lot.revision };
  });

  // ---------- étapes, activités et tâches ----------

  function champsDuJalon(etat, ctx, projetId, input, creation) {
    const lus = {};
    const veut = (champ) => creation || donne(input, champ);
    if (veut('titre')) lus.titre = text('titre', input.titre, { required: true, max: 160 });
    if (veut('type')) lus.type = oneOf('type', input.type, LISTES_ETATS.familleTypeJalon, ETATS.familleTypeJalon.tache);
    if (veut('jour')) lus.jour = date('jour', input.jour);
    if (veut('heure')) lus.heure = heure('heure', input.heure);
    // limite de structure : la durée tient dans un entier.
    if (veut('dureeMinutes')) lus.dureeMinutes = input.dureeMinutes == null ? null : integer('dureeMinutes', input.dureeMinutes, { min: 0, max: 100000 });
    if (veut('note')) lus.note = text('note', input.note, { max: 2000 });
    if (veut('responsableId')) lus.responsableId = reference(etat, ctx, 'responsableId', input.responsableId, 'budgetParticipant');
    if (veut('lotId')) {
      lus.lotId = reference(etat, ctx, 'lotId', input.lotId, 'lot');
      if (lus.lotId && om.get(etat, 'lot', lus.lotId).projetId !== projetId) fail('INCOMPATIBLE_REFERENCE', 'Ce lot appartient à un autre projet.', { field: 'lotId' });
    }
    return lus;
  }

  const creerJalon = (ctx, projetId, input) => om.command('familleCreerJalon', ctx, { ...input, projetId }, (tx) => {
    om.owned(tx.draft, 'projet', projetId, ctx.userId);
    droits.exigerParticipation(tx.draft, ctx, projetId, 'contribuer');
    // Ajoutée depuis une colonne du tableau, une tâche en prend le statut ; sinon elle est à faire.
    const statut = oneOf('statut', input.statut, LISTES_ETATS.familleStatutJalon, ETATS.familleStatutJalon.a_faire);
    const jalon = om.create(tx, 'jalon', { ...champsDuJalon(tx.draft, ctx, projetId, input, true), projetId, optionId: null, statut });
    return { jalonId: jalon.id };
  }, { creation: true });

  const modifierJalon = (ctx, jalonId, input) => om.command('familleModifierJalon', ctx, { ...input, jalonId }, (tx) => {
    const jalon = om.owned(tx.draft, 'jalon', jalonId, ctx.userId);
    const membre = droits.exigerParticipation(tx.draft, ctx, jalon.projetId, 'contribuer');
    if (!estParent(membre) && jalon.responsableId !== membre.id) fail('FORBIDDEN', 'Cette tâche est confiée à quelqu’un d’autre.', { jalonId });
    om.checkRevision(jalon, expectedRevisionOf(input));
    const lus = champsDuJalon(tx.draft, ctx, jalon.projetId, input, false);
    if (donne(input, 'statut')) lus.statut = oneOf('statut', input.statut, LISTES_ETATS.familleStatutJalon);
    om.update(tx, jalon, lus);
    return { jalonId, revision: jalon.revision };
  });

  // ---------- dépassements ----------

  const demanderDepassement = (ctx, projetId, input) => om.command('familleDemanderDepassement', ctx, { ...input, projetId }, (tx) => {
    const projet = om.owned(tx.draft, 'projet', projetId, ctx.userId);
    const membre = droits.exigerParticipation(tx.draft, ctx, projetId, 'contribuer');
    const sujetId = reference(tx.draft, ctx, 'sujetId', input.sujetId, 'sujet');
    const demande = financement.demander(tx, projet.envelopeId, {
      cents: money('montant', input.montant, { positive: true }), motif: text('motif', input.motif, { required: true, max: 1000 }), demandeurId: membre.id, ...pourLeSujet(sujetId),
    });
    return { depassementId: demande.id };
  }, { creation: true });

  const deciderDepassement = (ctx, depassementId, input) => om.command('familleDeciderDepassement', ctx, { ...input, depassementId }, (tx) => {
    const membre = droits.exiger(tx.draft, ctx, 'gerer');
    const demande = financement.depassement(tx.draft, ctx.userId, depassementId);
    om.checkRevision(demande, expectedRevisionOf(input));
    if (!financement.enAttente(demande)) fail('FORBIDDEN_BY_RULE', 'Cette demande a déjà reçu sa réponse.', { depassementId });
    const accorde = booleen('accorde', input.accorde, { fallback: undefined });
    if (accorde === undefined) fail('VALIDATION', 'Indique si tu accordes ce dépassement.', { field: 'accorde' });
    const { revision } = financement.decider(tx, depassementId, { accorder: accorde, decideurId: membre.id, reponse: text('reponse', input.reponse, { max: 1000 }) });
    return { depassementId, revision };
  }, { creation: true });

  return { creer, modifier, statuer, creerLot, modifierLot, creerJalon, modifierJalon, demanderDepassement, deciderDepassement };
}
