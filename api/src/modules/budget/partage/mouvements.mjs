// Mouvements d'un budget partagé : ses commandes et l'aperçu de leurs effets avant de valider. Les gestes sont ceux de tous les
// budgets (../gestes.mjs), avec les règles du partage (portee.mjs). Un paiement est écrit une seule fois ; une occurrence attendue
// (`<série>@<date>`) devient un mouvement au premier geste.
import { fail } from '../../../../../m_moteur/api/m_errors.mjs';
import { booleen, masquer, oneOf, text } from '../../../../../m_moteur/api/m_validation.mjs';
import { verifierVersion } from '../../../produit/traduction.mjs';
import { ETATS, LISTES_ETATS } from '../../../../../shared/produit/etats.mjs';
import { m_parseOccurrenceKey } from '../../../../../m_moteur/shared/m_time.mjs';
import { etatDe, fermer, mettreDeCote } from '../gestes.mjs';
import { MOUVEMENT, PIECE, sensDe } from './vocabulaire.mjs';

export function createMouvements(socle, acces, { nom, droits, projets, gestes, portees: { portee, auteurDe } }) {
  const { om } = socle;

  /** Ce que le partage ajoute à une occurrence attendue : sa nature et les membres que désigne son échéance régulière. */
  const partageDe = (serie) => ({
    shared: true, nature: sensDe(serie.direction), payerId: serie.payerId ?? null, participantId: serie.participantId ?? null,
    beneficiaryId: serie.direction === ETATS.sens.income ? serie.participantId ?? null : null, sharingRule: null, private: false, projectRef: null, lineRef: null,
    plannedFundingSource: ETATS.partageSource.cycle, note: '',
  });
  /** Le mouvement désigné par son identifiant (`existant`), ou celui qu'une échéance régulière attend à cette date. */
  function designer(etat, ctx, id) {
    const cle = m_parseOccurrenceKey(id);
    if (!cle) { const existant = acces.exiger(etat, ctx, 'operation', id); return { existant, courant: existant }; }
    const serie = acces.exiger(etat, ctx, 'recurrence', cle.serieId);
    const { existant, courant } = gestes.occurrence(etat, serie, cle.date);
    if (existant) return { existant, courant };
    if (serie.cancelledAt || !gestes.attend(serie, cle.date)) fail('NOT_FOUND', 'Cette échéance n’existe pas.', { id });
    return { existant, courant: { ...courant, ...partageDe(serie) } };
  }

  /** Applique un geste au mouvement désigné, sur la version que la personne a lue. */
  function appliquer(tx, ctx, geste, id, input) {
    const vise = designer(tx.draft, ctx, id);
    const auteur = auteurDe(tx.draft, ctx, MOUVEMENT.lire(vise.courant));
    const { patch, conclure } = gestes[geste](tx, portee(ctx, id), vise.courant, input);
    if (vise.existant) verifierVersion(om, MOUVEMENT, vise.existant, input);
    const ecrit = gestes.ecrire(tx, vise, vise.existant ? patch : { ...patch, authorId: auteur.id });
    conclure(tx, ecrit);
    return MOUVEMENT.lire(ecrit);
  }
  const saisir = (tx, ctx, input) => MOUVEMENT.lire(gestes.saisir(tx, portee(ctx), input));
  const reponse = (m) => ({ mouvementId: m.id, revision: m.revision });
  const commande = (action, geste, options) => (ctx, id, input) => om.command(`${nom}${action}`, ctx, { ...input, id }, (tx) => reponse(appliquer(tx, ctx, geste, id, input)), options);

  const creer = (ctx, input) => om.command(`${nom}CreerMouvement`, ctx, input, (tx) => reponse(saisir(tx, ctx, input)), { creation: true });
  /** Écarte une échéance qui n'aura pas lieu, ou annule une saisie faite par erreur (`definitif`). */
  const ecarter = (ctx, id, input) => om.command(`${nom}EcarterMouvement`, ctx, { ...input, id }, (tx) => (
    reponse(appliquer(tx, ctx, booleen('definitif', input.definitif) ? 'annuler' : 'ecarter', id, input))
  ));

  const joindre = (ctx, id, input) => om.command(`${nom}JoindrePiece`, ctx, { ...input, id }, (tx) => {
    const auteur = auteurDe(tx.draft, ctx, MOUVEMENT.lire(acces.exiger(tx.draft, ctx, 'operation', id)));
    const type = oneOf('type', input.type, LISTES_ETATS.partageTypePiece, ETATS.partageTypePiece.note);
    const contenu = text('contenu', input.contenu, { required: true, max: 4000 });
    if (type === ETATS.partageTypePiece.lien && !/^https?:\/\//i.test(contenu)) fail('VALIDATION', 'Un lien commence par http:// ou https://.', { field: 'contenu' });
    const piece = om.create(tx, 'operationAttachment', PIECE.ecrire({ mouvementId: id, type, libelle: text('libelle', input.libelle, { required: true, max: 120 }), contenu, auteurId: auteur.id }));
    return { pieceId: piece.id };
  }, { creation: true });

  // ---------- aperçu ----------

  /** Ce que la base calcule autour d'un mouvement : son cycle, son poste, la part de chacun, et ce que l'application y ajoute (projet, épargne).
   *  Sans le budget complet, il n'en reste que le solde prévu du cycle. */
  function axes(etat, m, voitTout) {
    const cycle = acces.cycleDuJour(etat, m.dateImputation ?? m.datePrevue);
    if (!voitTout) return { cycle: acces.cycleEnSynthese(cycle), poste: null, membres: [], ...masquer(projets.effets(etat, m), []) };
    return {
      cycle,
      poste: cycle && m.posteId ? acces.ligne(etat, 'partagePostes', `${cycle.cle}|${m.posteId}`) : null,
      membres: cycle ? acces.lignes(etat, 'partageMembres').filter((l) => l.cycle === cycle.cle) : [],
      ...projets.effets(etat, m),
    };
  }

  /** Aperçu d'une saisie (`mouvementId` absent) ou d'un règlement : les mêmes règles que la commande, sans rien écrire. */
  async function apercevoir(ctx, input) {
    const avant = socle.stateOf(ctx);
    const membre = droits.acteur(avant, ctx);
    // Un aperçu porte toujours sur la version présente : il n'en demande pas à la personne.
    const present = input.mouvementId && !m_parseOccurrenceKey(input.mouvementId) ? { expectedRevision: acces.exiger(avant, ctx, 'operation', input.mouvementId).revision } : {};
    let ecrit = null;
    const { base: avantSim, draft } = await om.simulate(`${nom}ApercevoirMouvement`, ctx, input, (tx) => {
      ecrit = input.mouvementId ? appliquer(tx, ctx, 'regler', input.mouvementId, { ...input, ...present }) : saisir(tx, ctx, input);
      return {};
    });
    const tout = droits.voitTout(membre);
    const [a, b] = [axes(avantSim, ecrit, tout), axes(draft, ecrit, tout)];
    return {
      mouvement: { nature: ecrit.nature, libelle: ecrit.libelle, montantCents: ecrit.montantRegleCents ?? ecrit.montantCents, datePrevue: ecrit.datePrevue, datePaiement: ecrit.datePaiement, dateImputation: ecrit.dateImputation, payeurId: ecrit.payeurId, source: ecrit.source },
      decale: Boolean(ecrit.datePaiement && acces.cycleDuJour(avantSim, ecrit.datePaiement)?.cle !== b.cycle?.cle),
      avant: a, apres: b,
    };
  }

  /** Écarte tout ce qui restait prévu pour un projet que l'application abandonne ; ses règlements restent. */
  function ecarterDuProjet(tx, projetId, motif) {
    for (const o of om.by(tx.draft, 'operation', 'projectRef', projetId).filter((x) => etatDe(x) === 'prevu')) om.update(tx, o, { ...mettreDeCote(o, motif), skipped: true, ...fermer(tx) });
  }

  /** Inscrit la dépense budgétaire réglée correspondant à la contribution budget d'un actif patrimonial (mode budget ou mixte). */
  function inscrireDepenseActif(tx, ctx, { asset, amountCents, date, auteur }) {
    acces.cycleOuvert(tx.draft, date, 'acquisitionDate');
    return om.create(tx, 'operation', {
      shared: true,
      budgetId: acces.budgetDe(tx.draft, ctx).id,
      authorId: auteur.id,
      direction: ETATS.sens.charge,
      nature: ETATS.partageNature.depense,
      label: `Acquisition actif : ${asset.label}`,
      amountCents,
      realizedAmountCents: amountCents,
      date,
      realizedDate: date,
      accountingDate: date,
      status: ETATS.statutMouvement.realized,
      fundingSource: ETATS.partageSource.cycle,
      plannedFundingSource: ETATS.partageSource.cycle,
      assetId: asset.id,
      private: false,
      note: '',
    });
  }

  return {
    creer, ecarter, joindre, apercevoir, ecarterDuProjet, inscrireDepenseActif,
    regler: commande('ReglerMouvement', 'regler', { creation: true }), modifier: commande('ModifierMouvement', 'modifier'),
    annulerReglement: commande('AnnulerReglement', 'annulerReglement'), retablir: commande('RetablirMouvement', 'retablir'),
  };
}
