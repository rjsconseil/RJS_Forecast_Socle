// Décisions d'un projet : sujets, options en concurrence, avis et votes. La base compte les voix ; ce module ouvre, reçoit
// et ferme. Fermer un sujet retient des options, met leur coût dans un lot et leurs dates dans le programme, en une fois.
import { fail } from '../../../../m_moteur/api/m_errors.mjs';
import { today } from '../../../../m_moteur/api/m_clock.mjs';
import { booleen, date, expectedRevisionOf, integer, money, oneOf, text } from '../../../../m_moteur/api/m_validation.mjs';
import { ETATS, LISTES_ETATS, estDansGroupe } from '../../../../shared/produit/etats.mjs';
import { estParent } from './droits.mjs';
import { heure, pourLeSujet } from './projets.mjs';

const S = ETATS.familleStatutSujet;
const O = ETATS.familleStatutOption;
const donne = (input, champ) => Object.hasOwn(input ?? {}, champ);
const estOuvert = (sujet) => estDansGroupe('FB_sujets', 'statut', sujet.statut, 'ouvert');
const enLice = (option) => estDansGroupe('FB_options', 'statut', option.statut, 'en_lice');
const modeDans = (sujet, groupe) => estDansGroupe('FB_sujets', 'mode', sujet.mode, groupe);

export function createDecisions(socle, droits, liens, acces, financement) {
  const { om } = socle;
  const reference = (etat, ctx, field, id, kinds) => om.reference(etat, { field, id, kinds, userId: ctx.userId });
  const optionsDe = (etat, sujetId) => om.by(etat, 'option', 'sujetId', sujetId);
  const aDesVotes = (etat, sujetId) => om.by(etat, 'vote', 'sujetId', sujetId).some((v) => v.valeur > 0);

  function sujetOuvert(etat, ctx, sujetId) {
    const sujet = om.owned(etat, 'sujet', sujetId, ctx.userId);
    if (!estOuvert(sujet)) fail('FORBIDDEN_BY_RULE', 'La décision est prise : ce sujet n’accepte plus de changement.', { sujetId });
    return sujet;
  }

  function champsDuSujet(etat, ctx, projetId, input, creation) {
    const lus = {};
    const veut = (champ) => creation || donne(input, champ);
    if (veut('titre')) lus.titre = text('titre', input.titre, { required: true, max: 160 });
    if (veut('description')) lus.description = text('description', input.description, { max: 4000 });
    if (veut('mode')) lus.mode = oneOf('mode', input.mode, LISTES_ETATS.familleMode, ETATS.familleMode.unique);
    if (veut('dateLimite')) lus.dateLimite = date('dateLimite', input.dateLimite);
    // limite de structure : un foyer ne compte jamais autant de votants.
    if (veut('quorum')) lus.quorum = integer('quorum', input.quorum ?? 0, { min: 0, max: 50 });
    if (veut('secret')) lus.secret = booleen('secret', input.secret);
    if (veut('consultatif')) lus.consultatif = booleen('consultatif', input.consultatif);
    if (veut('lotId')) {
      lus.lotId = reference(etat, ctx, 'lotId', input.lotId, 'lot');
      if (lus.lotId && om.get(etat, 'lot', lus.lotId).projetId !== projetId) fail('INCOMPATIBLE_REFERENCE', 'Ce lot appartient à un autre projet.', { field: 'lotId' });
    }
    return lus;
  }

  const creerSujet = (ctx, projetId, input) => om.command('familleCreerSujet', ctx, { ...input, projetId }, (tx) => {
    om.owned(tx.draft, 'projet', projetId, ctx.userId);
    const membre = droits.exigerParticipation(tx.draft, ctx, projetId, 'contribuer');
    liens.garde(tx.draft, projetId);
    const sujet = om.create(tx, 'sujet', { ...champsDuSujet(tx.draft, ctx, projetId, input, true), projetId, statut: S.ouvert, relanceLe: null, closLe: null, conclusion: null, auteurId: membre.id });
    return { sujetId: sujet.id };
  }, { creation: true });

  const modifierSujet = (ctx, sujetId, input) => om.command('familleModifierSujet', ctx, { ...input, sujetId }, (tx) => {
    const sujet = sujetOuvert(tx.draft, ctx, sujetId);
    const membre = droits.exigerParticipation(tx.draft, ctx, sujet.projetId, 'contribuer');
    if (!estParent(membre) && sujet.auteurId !== membre.id) fail('FORBIDDEN', 'Seuls un parent et la personne qui a ouvert ce vote peuvent le modifier.', { sujetId });
    om.checkRevision(sujet, expectedRevisionOf(input));
    const lus = champsDuSujet(tx.draft, ctx, sujet.projetId, input, false);
    // Changer la façon de compter ou de montrer les voix après les premiers votes changerait leur sens.
    const fige = ['mode', 'secret', 'consultatif'].find((champ) => donne(lus, champ) && lus[champ] !== sujet[champ]);
    if (fige && aDesVotes(tx.draft, sujetId)) fail('FORBIDDEN_BY_RULE', 'Des votes sont déjà donnés : la façon de voter ne change plus.', { field: fige });
    if (donne(input, 'statut')) lus.statut = oneOf('statut', input.statut, [S.annule]);
    om.update(tx, sujet, lus);
    return { sujetId, revision: sujet.revision };
  });

  /** Relance : ceux qui n'ont pas voté le voient en tête de leur accueil. */
  const relancer = (ctx, sujetId, input) => om.command('familleRelancerSujet', ctx, { ...input, sujetId }, (tx) => {
    const sujet = sujetOuvert(tx.draft, ctx, sujetId);
    droits.exigerParticipation(tx.draft, ctx, sujet.projetId, 'contribuer');
    om.checkRevision(sujet, expectedRevisionOf(input));
    om.update(tx, sujet, { relanceLe: today() });
    return { sujetId, revision: sujet.revision };
  });

  // ---------- options et avis ----------

  function champsDeLOption(input, creation) {
    const lus = {};
    const veut = (champ) => creation || donne(input, champ);
    if (veut('titre')) lus.titre = text('titre', input.titre, { required: true, max: 160 });
    if (veut('cout')) lus.coutCents = money('cout', input.cout, { nullable: true });
    if (veut('jour')) lus.jour = date('jour', input.jour);
    if (veut('heure')) lus.heure = heure('heure', input.heure);
    // limite de structure : la durée tient dans un entier.
    if (veut('dureeMinutes')) lus.dureeMinutes = input.dureeMinutes == null ? null : integer('dureeMinutes', input.dureeMinutes, { min: 0, max: 100000 });
    for (const [champ, max] of [['description', 4000], ['etiquettes', 300], ['avantages', 1000], ['inconvenients', 1000]]) if (veut(champ)) lus[champ] = text(champ, input[champ], { max });
    if (veut('lien')) {
      lus.lien = text('lien', input.lien, { max: 1000 });
      if (lus.lien && !/^https?:\/\//i.test(lus.lien)) fail('VALIDATION', 'Un lien commence par http:// ou https://.', { field: 'lien' });
    }
    return lus;
  }

  const proposer = (ctx, sujetId, input) => om.command('familleProposerOption', ctx, { ...input, sujetId }, (tx) => {
    const sujet = sujetOuvert(tx.draft, ctx, sujetId);
    const membre = droits.exigerParticipation(tx.draft, ctx, sujet.projetId);
    const origine = reference(tx.draft, ctx, 'contrePropositionDeId', input.contrePropositionDeId, 'option');
    if (origine && om.get(tx.draft, 'option', origine).sujetId !== sujetId) fail('INCOMPATIBLE_REFERENCE', 'Cette option appartient à un autre sujet.', { field: 'contrePropositionDeId' });
    const option = om.create(tx, 'option', { ...champsDeLOption(input, true), sujetId, statut: O.proposee, contrePropositionDeId: origine, auteurId: membre.id });
    return { optionId: option.id };
  }, { creation: true });

  const modifierOption = (ctx, optionId, input) => om.command('familleModifierOption', ctx, { ...input, optionId }, (tx) => {
    const option = om.owned(tx.draft, 'option', optionId, ctx.userId);
    const sujet = sujetOuvert(tx.draft, ctx, option.sujetId);
    const membre = droits.exigerParticipation(tx.draft, ctx, sujet.projetId);
    if (!estParent(membre) && option.auteurId !== membre.id) fail('FORBIDDEN', 'Seuls un parent et la personne qui l’a proposée peuvent modifier cette option.', { optionId });
    om.checkRevision(option, expectedRevisionOf(input));
    const lus = champsDeLOption(input, false);
    if (donne(input, 'statut')) lus.statut = oneOf('statut', input.statut, [O.proposee, O.ecartee]);
    if (donne(lus, 'coutCents') && lus.coutCents !== option.coutCents && om.by(tx.draft, 'vote', 'optionId', optionId).some((v) => v.valeur > 0)) {
      fail('FORBIDDEN_BY_RULE', 'Des votes portent déjà sur ce prix : propose plutôt une nouvelle option.', { field: 'cout' });
    }
    om.update(tx, option, lus);
    return { optionId, revision: option.revision };
  });

  /** L'avis d'un membre sur une option : un seul par personne, modifiable tant que le sujet est ouvert. */
  const donnerAvis = (ctx, optionId, input) => om.command('familleDonnerAvis', ctx, { ...input, optionId }, (tx) => {
    const option = om.owned(tx.draft, 'option', optionId, ctx.userId);
    const sujet = sujetOuvert(tx.draft, ctx, option.sujetId);
    const membre = droits.exigerParticipation(tx.draft, ctx, sujet.projetId);
    const deja = om.by(tx.draft, 'avis', 'optionId', optionId).find((a) => a.membreId === membre.id);
    const lus = {
      position: donne(input, 'position') ? oneOf('position', input.position, LISTES_ETATS.famillePosition) : deja?.position ?? null,
      commentaire: donne(input, 'commentaire') ? text('commentaire', input.commentaire, { max: 2000 }) : deja?.commentaire ?? null,
      reaction: donne(input, 'reaction') ? text('reaction', input.reaction, { max: 16 }) : deja?.reaction ?? null,
    };
    if (!lus.position && !lus.reaction && !lus.commentaire) fail('VALIDATION', 'Donne une position, une réaction ou un commentaire.', { field: 'position' });
    if (estDansGroupe('FB_avis', 'position', lus.position, 'veto') && !lus.commentaire) fail('VALIDATION', 'Un veto s’explique : dis pourquoi.', { field: 'commentaire' });
    const avis = deja ? om.update(tx, deja, lus) : om.create(tx, 'avis', { ...lus, optionId, membreId: membre.id });
    return { avisId: avis.id };
  }, { creation: true });

  // ---------- votes ----------

  /** Les choix d'un bulletin, contrôlés selon la façon de voter du sujet. */
  function lireBulletin(etat, sujet, choix) {
    if (!Array.isArray(choix) || !choix.length) fail('VALIDATION', 'Choisis au moins une option.', { field: 'choix' });
    const valides = optionsDe(etat, sujet.id).filter(enLice);
    const max = modeDans(sujet, 'notes') ? 5 : modeDans(sujet, 'classement') ? valides.length : 1;
    const lus = choix.map((c, i) => {
      if (!valides.some((o) => o.id === c?.optionId)) fail('VALIDATION', 'Cette option n’est pas au vote.', { field: `choix[${i}].optionId` });
      return { optionId: c.optionId, valeur: integer(`choix[${i}].valeur`, c.valeur ?? 1, { min: 1, max }) };
    });
    if (new Set(lus.map((c) => c.optionId)).size !== lus.length) fail('VALIDATION', 'Une option ne se choisit qu’une fois.', { field: 'choix' });
    if (sujet.mode === ETATS.familleMode.unique && lus.length > 1) fail('VALIDATION', 'Ce vote n’accepte qu’un seul choix.', { field: 'choix' });
    if (modeDans(sujet, 'classement') && new Set(lus.map((c) => c.valeur)).size !== lus.length) fail('VALIDATION', 'Deux options ne peuvent pas avoir le même rang.', { field: 'choix' });
    return lus;
  }

  /** Le bulletin d'un membre remplace le précédent ; une option qu'il ne choisit plus vaut zéro. */
  const voter = (ctx, sujetId, input) => om.command('familleVoter', ctx, { ...input, sujetId }, (tx) => {
    const sujet = sujetOuvert(tx.draft, ctx, sujetId);
    const membre = droits.exiger(tx.draft, ctx, 'proposer');
    if (!droits.participe(tx.draft, membre, sujet.projetId)) fail('FORBIDDEN', 'Seuls les participants du projet votent.', { sujetId });
    if (sujet.dateLimite && sujet.dateLimite < today()) fail('FORBIDDEN_BY_RULE', 'La date limite de ce vote est passée.', { sujetId, dateLimite: sujet.dateLimite });
    const bulletin = lireBulletin(tx.draft, sujet, input.choix);
    const anciens = om.by(tx.draft, 'vote', 'sujetId', sujetId).filter((v) => v.membreId === membre.id);
    for (const { optionId, valeur } of bulletin) {
      const ancien = anciens.find((v) => v.optionId === optionId);
      if (ancien) om.update(tx, ancien, { valeur }); else om.create(tx, 'vote', { sujetId, optionId, membreId: membre.id, valeur });
    }
    for (const retire of anciens.filter((v) => v.valeur > 0 && !bulletin.some((b) => b.optionId === v.optionId))) om.update(tx, retire, { valeur: 0 });
    return { sujetId, choix: bulletin.length };
  }, { creation: true });

  // ---------- clôture d'un sujet ----------

  /** Les options retenues : celles que la personne choisit, sinon celle que le vote place en tête. */
  function retenues(etat, sujet, calcul, input) {
    const enCourse = optionsDe(etat, sujet.id).filter(enLice);
    const ids = Array.isArray(input.optionIds) && input.optionIds.length ? input.optionIds : [calcul.gagnantId].filter(Boolean);
    if (!ids.length) fail('VALIDATION', 'Personne n’a voté : choisis l’option à retenir.', { field: 'optionIds' });
    if (ids.some((id) => !enCourse.some((o) => o.id === id))) fail('VALIDATION', 'Cette option n’est pas au vote.', { field: 'optionIds' });
    return enCourse.map((option) => ({ option, retenue: ids.includes(option.id) }));
  }

  /** Le coût retenu devient le budget du lot du sujet, ou d'un nouveau lot à son nom. */
  function versLeLot(tx, sujet) {
    const montantCents = acces.ligne(tx.draft, 'familleSujets', sujet.id).coutRetenuCents;
    if (sujet.lotId) return om.update(tx, om.get(tx.draft, 'lot', sujet.lotId), { montantCents });
    if (!montantCents) return null;
    return om.create(tx, 'lot', { projetId: sujet.projetId, nom: sujet.titre, categorie: null, montantCents, statut: ETATS.familleStatutLot.actif, ordre: om.by(tx.draft, 'lot', 'projetId', sujet.projetId).length + 1 });
  }

  function fermer(tx, ctx, sujetId, input, { controler = true } = {}) {
    const sujet = sujetOuvert(tx.draft, ctx, sujetId);
    const parent = droits.exiger(tx.draft, ctx, 'gerer');
    om.checkRevision(sujet, expectedRevisionOf(input));
    const calcul = acces.ligne(tx.draft, 'familleSujets', sujetId);
    if (!calcul.quorumAtteint && !booleen('forcer', input.forcer)) {
      fail('FORBIDDEN_BY_RULE', 'Il manque des votes pour atteindre le quorum. Relance les membres, ou confirme que tu décides quand même.', { field: 'forcer', ontVote: calcul.ontVote, quorum: sujet.quorum });
    }
    const garde = liens.garde(tx.draft, sujet.projetId);
    // Un dépassement accordé dans le même geste entre d'abord dans l'enveloppe : le contrôle qui suit en tient compte.
    if (input.depassement != null) {
      financement.demander(tx, om.get(tx.draft, 'projet', sujet.projetId).envelopeId, {
        cents: money('depassement', input.depassement, { positive: true }), motif: sujet.titre, demandeurId: parent.id, accorder: true, ...pourLeSujet(sujetId),
      });
    }
    const resultat = retenues(tx.draft, sujet, calcul, input);
    for (const { option, retenue } of resultat) om.update(tx, option, { statut: retenue ? O.retenue : O.ecartee });
    const lot = versLeLot(tx, sujet);
    const jalons = resultat.filter((r) => r.retenue).map(({ option }) => om.create(tx, 'jalon', {
      projetId: sujet.projetId, lotId: lot?.id ?? null, optionId: option.id, titre: option.titre, jour: option.jour, heure: option.heure, dureeMinutes: option.dureeMinutes,
      type: option.jour ? ETATS.familleTypeJalon.activite : ETATS.familleTypeJalon.tache, responsableId: parent.id, statut: ETATS.familleStatutJalon.a_faire, note: null,
    }));
    om.update(tx, sujet, { statut: S.clos, closLe: today(), lotId: lot?.id ?? null, conclusion: text('conclusion', input.conclusion, { max: 2000 }) });
    if (controler) garde(tx.draft);
    return { sujetId, revision: sujet.revision, lotId: lot?.id ?? null, optionIds: resultat.filter((r) => r.retenue).map((r) => r.option.id), jalonIds: jalons.map((j) => j.id) };
  }

  const clore = (ctx, sujetId, input) => om.command('familleCloreSujet', ctx, { ...input, sujetId }, (tx) => fermer(tx, ctx, sujetId, input), { creation: true });

  /** Ce que donnerait la clôture : les options retenues, et le projet et son lot avant et après. Un dépassement s'y lit. */
  async function apercevoir(ctx, sujetId, input) {
    const avant = socle.stateOf(ctx);
    const present = om.owned(avant, 'sujet', sujetId, ctx.userId);
    const { base: avantSim, draft, result } = await om.simulate(
      'familleApercevoirCloture',
      ctx,
      { ...input, sujetId },
      (tx) => fermer(tx, ctx, sujetId, { ...input, expectedRevision: present.revision, forcer: true }, { controler: false }),
      { noms: ['familleProjets', 'familleLots', 'partageCycles'] },
    );
    const { projetId } = present;
    const vue = (etat) => ({ projet: acces.ligne(etat, 'familleProjets', projetId), lot: result.lotId ? acces.ligne(etat, 'familleLots', result.lotId) : null });
    return { sujetId, optionIds: result.optionIds, avant: vue(avantSim), apres: vue(draft) };
  }

  return { creerSujet, modifierSujet, relancer, proposer, modifierOption, donnerAvis, voter, clore, apercevoir };
}
