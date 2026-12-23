// Mouvements d'un budget partagé : saisie, règlement, mise à l'écart, et l'aperçu de leurs effets avant de valider.
// Un paiement est écrit une seule fois. Une occurrence attendue (`<série>@<date>`) devient un mouvement au premier geste.
import { fail } from '../../../moteur/m_erreurs.mjs';
import { today } from '../../../moteur/m_horloge.mjs';
import { booleen, date, money, oneOf, text } from '../../../moteur/m_validation.mjs';
import { verifierVersion } from '../../../produit/traduction.mjs';
import { ETATS, LISTES_ETATS } from '../../../../../shared/produit/etats.mjs';
import { m_estOccurrence, m_parserCleOccurrence } from '../../../../../shared/moteur/m_temps.mjs';
import { MOUVEMENT, PIECE, SERIE, statutDans } from './vocabulaire.mjs';

const M = ETATS.partageStatutMouvement;
const N = ETATS.partageNature;
const REGLES_D_UN_MOUVEMENT = [ETATS.partageCle.parts_egales, ETATS.partageCle.prorata, ETATS.partageCle.pourcentages, ETATS.partageCle.personnel];
const estRegle = (m) => statutDans(m, 'regle');
const donne = (input, champ) => Object.hasOwn(input ?? {}, champ);

export function createMouvements(socle, acces, { nom, droits, projets }) {
  const { om } = socle;
  const participant = (etat, ctx, field, id) => om.reference(etat, { field, id, kinds: 'budgetParticipant', userId: ctx.userId });
  /** Ce que désigne chaque lien d'un mouvement ; un projet et sa ligne appartiennent à l'application, qui les reconnaît. */
  const REFERENCES = {
    posteId: (etat, ctx, champ, id) => acces.posteDesigne(etat, ctx, id), payeurId: participant, beneficiaireId: participant, membreId: participant,
    projetId: projets.designer, lotId: projets.designer,
  };

  /** Un membre sans droit de gestion ne touche qu'à ses propres dépenses d'argent de poche. */
  function exigerSurMouvement(etat, ctx, mouvement) {
    const membre = droits.acteur(etat, ctx);
    if (mouvement.prive) {
      if (mouvement.membreId !== membre.id) fail('FORBIDDEN', 'Cette dépense est privée.');
      if (!acces.foyerDe(etat, ctx).argentDePoche) fail('FORBIDDEN_BY_RULE', 'L’argent de poche n’est pas activé dans ce foyer.');
      return membre;
    }
    return droits.exiger(etat, ctx, 'gerer');
  }

  /** Champs d'un mouvement lus dans une saisie. */
  function champs(etat, ctx, input, creation) {
    const lus = {};
    const veut = (champ) => creation || donne(input, champ);
    if (veut('libelle')) lus.libelle = text('libelle', input.libelle, { required: true, max: 160 });
    if (veut('montant')) lus.montantCents = money('montant', input.montant, { positive: true });
    if (veut('datePrevue')) lus.datePrevue = date('datePrevue', input.datePrevue ?? input.datePaiement, { required: true });
    for (const [champ, designe] of Object.entries(REFERENCES)) if (veut(champ)) lus[champ] = designe(etat, ctx, champ, input[champ]);
    if (veut('regle')) lus.regle = input.regle == null ? null : oneOf('regle', input.regle, REGLES_D_UN_MOUVEMENT);
    if (veut('source')) lus.source = oneOf('source', input.source, LISTES_ETATS.partageSource, ETATS.partageSource.cycle);
    if (veut('note')) lus.note = text('note', input.note, { max: 2000 });
    if (creation) {
      lus.nature = oneOf('nature', input.nature, LISTES_ETATS.partageNature, N.depense);
      lus.prive = booleen('prive', input.prive);
    }
    return lus;
  }

  /** Règles d'un mouvement complet, quelle que soit la façon dont il a été rempli. */
  function verifier(etat, m) {
    const absent = (champ, message) => { if (!m[champ]) fail('VALIDATION', message, { field: champ }); };
    if (m.nature === N.versement) absent('payeurId', 'Indique le membre qui verse.');
    if (m.nature === N.remboursement) {
      absent('payeurId', 'Indique le membre qui rembourse.');
      absent('beneficiaireId', 'Indique le membre remboursé.');
      if (m.payeurId === m.beneficiaireId) fail('VALIDATION', 'Un membre ne se rembourse pas lui-même.', { field: 'beneficiaireId' });
    }
    if (m.regle === ETATS.partageCle.personnel) absent('membreId', 'Indique le membre à qui revient cette dépense.');
    if (m.prive && m.nature !== N.depense) fail('VALIDATION', 'Seule une dépense peut être privée.', { field: 'prive' });
    if (m.prive && m.projetId) fail('VALIDATION', 'Une dépense privée ne se rattache pas à un projet.', { field: 'projetId' });
    if (m.source !== ETATS.partageSource.cycle && (m.nature !== N.depense || !m.projetId)) fail('VALIDATION', 'Seule une dépense de projet se paie par le patrimoine ou une cagnotte.', { field: 'source' });
    if (m.lotId) {
      absent('projetId', 'Un lot appartient à un projet.');
      if (projets.projetDuLot(etat, m.lotId) !== m.projetId) fail('INCOMPATIBLE_REFERENCE', 'Ce lot appartient à un autre projet.', { field: 'lotId' });
    }
    const poste = m.posteId ? acces.poste(etat, m.posteId) : null;
    const estRevenu = m.nature === N.recette;
    if (poste && (poste.sens === ETATS.partageSens.recette) !== estRevenu) fail('VALIDATION', 'Ce poste ne va pas avec ce type de mouvement.', { field: 'posteId' });
  }

  /** Les dates et le montant d'un règlement : jamais dans l'avenir, imputé dans un cycle ouvert. */
  function reglement(etat, input, prevuCents) {
    const datePaiement = date('datePaiement', input.datePaiement) ?? today();
    if (datePaiement > today()) fail('FUTURE_REALIZATION', 'Un règlement ne peut pas être daté dans l’avenir.', { field: 'datePaiement' });
    const dateImputation = date('dateImputation', input.dateImputation) ?? datePaiement;
    acces.cycleOuvert(etat, dateImputation, donne(input, 'dateImputation') ? 'dateImputation' : 'datePaiement');
    const montantRegleCents = input.montantRegle == null ? prevuCents : money('montantRegle', input.montantRegle, { positive: true });
    return { statut: M.regle, datePaiement, dateImputation, montantRegleCents };
  }

  /** Le mouvement désigné par son identifiant ; une occurrence attendue rend ses champs, sans être encore écrite. */
  function designer(etat, ctx, id) {
    const occurrence = m_parserCleOccurrence(id);
    if (!occurrence) return { mouvement: MOUVEMENT.lire(acces.exiger(etat, ctx, 'operation', id)), attendu: null };
    const serie = SERIE.lire(acces.exiger(etat, ctx, 'recurrence', occurrence.serieId));
    const deja = om.by(etat, 'operation', 'recurrenceId', serie.id).find((o) => o.occurrenceDate === occurrence.date);
    if (deja) return { mouvement: MOUVEMENT.lire(deja), attendu: null };
    if (serie.arretee || !m_estOccurrence({ first: serie.debut, last: serie.fin, cadence: serie.cadence }, occurrence.date)) fail('NOT_FOUND', 'Cette échéance n’existe pas.', { id });
    return {
      mouvement: null,
      attendu: {
        nature: serie.sens, libelle: serie.libelle, montantCents: serie.montantCents, montantRegleCents: null, statut: M.prevu, datePrevue: occurrence.date,
        datePaiement: null, dateImputation: null, posteId: serie.posteId, payeurId: serie.payeurId, membreId: serie.membreId,
        beneficiaireId: serie.sens === ETATS.partageSens.recette ? serie.membreId : null, regle: null, prive: false, serieId: serie.id, occurrence: occurrence.date,
        projetId: null, lotId: null, source: ETATS.partageSource.cycle, note: '', motif: null,
      },
    };
  }

  /** Écrit le geste sur un mouvement existant (version contrôlée) ou crée celui de l'occurrence. */
  function ecrire(tx, ctx, { mouvement, attendu }, patch, input, auteur) {
    if (!mouvement) return creerLigne(tx, ctx, { ...attendu, ...patch, auteurId: auteur.id });
    const ligne = acces.exiger(tx.draft, ctx, 'operation', mouvement.id);
    verifierVersion(om, MOUVEMENT, ligne, input);
    return MOUVEMENT.lire(om.update(tx, ligne, MOUVEMENT.ecrire(patch)));
  }
  const creerLigne = (tx, ctx, champsLus) => MOUVEMENT.lire(om.create(tx, 'operation', { shared: true, budgetId: acces.budgetDe(tx.draft, ctx).id, ...MOUVEMENT.ecrire(champsLus) }));
  const reponse = (m) => ({ mouvementId: m.id, revision: m.revision });

  function saisir(tx, ctx, input) {
    const lus = champs(tx.draft, ctx, input, true);
    if (lus.prive) lus.membreId = droits.acteur(tx.draft, ctx).id;
    const auteur = exigerSurMouvement(tx.draft, ctx, lus);
    if (lus.prive) lus.payeurId = auteur.id;
    verifier(tx.draft, lus);
    const immediat = oneOf('statut', input.statut, [M.prevu, M.regle], M.prevu) === M.regle;
    const regle = immediat ? reglement(tx.draft, input, lus.montantCents) : { statut: M.prevu, datePaiement: null, dateImputation: null, montantRegleCents: null };
    if (!immediat) acces.cycleOuvert(tx.draft, lus.datePrevue, 'datePrevue');
    const garde = projets.garde(tx.draft, lus.projetId);
    const cree = creerLigne(tx, ctx, { ...lus, ...regle, serieId: null, occurrence: null, motif: null, auteurId: auteur.id });
    garde(tx.draft);
    return cree;
  }

  function regler(tx, ctx, id, input) {
    const vise = designer(tx.draft, ctx, id);
    const m = vise.mouvement ?? vise.attendu;
    const auteur = exigerSurMouvement(tx.draft, ctx, m);
    if (estRegle(m)) fail('ALREADY_SETTLED', 'Ce mouvement est déjà réglé.', { id });
    if (!statutDans(m, 'ouvert')) fail('FORBIDDEN_BY_RULE', 'Rétablis ce mouvement avant de le régler.', { id });
    const patch = { ...reglement(tx.draft, input, m.montantCents), source: m.source };
    for (const champ of ['payeurId', 'source']) if (donne(input, champ)) patch[champ] = champs(tx.draft, ctx, { [champ]: input[champ] }, false)[champ];
    if (donne(input, 'note')) patch.note = text('note', input.note, { max: 2000 });
    verifier(tx.draft, { ...m, ...patch });
    const garde = projets.garde(tx.draft, m.projetId);
    const ecrit = ecrire(tx, ctx, vise, patch, input, auteur);
    garde(tx.draft);
    return ecrit;
  }

  const creer = (ctx, input) => om.command(`${nom}CreerMouvement`, ctx, input, (tx) => reponse(saisir(tx, ctx, input)), { creation: true });
  const reglerMouvement = (ctx, id, input) => om.command(`${nom}ReglerMouvement`, ctx, { ...input, id }, (tx) => reponse(regler(tx, ctx, id, input)), { creation: true });

  const modifier = (ctx, id, input) => om.command(`${nom}ModifierMouvement`, ctx, { ...input, id }, (tx) => {
    const vise = designer(tx.draft, ctx, id);
    const m = vise.mouvement ?? vise.attendu;
    const auteur = exigerSurMouvement(tx.draft, ctx, m);
    if (!statutDans(m, 'compte')) fail('FORBIDDEN_BY_RULE', 'Rétablis ce mouvement avant de le modifier.', { id });
    const patch = champs(tx.draft, ctx, input, false);
    if (estRegle(m)) {
      acces.cycleOuvert(tx.draft, m.dateImputation, 'dateImputation');
      if (patch.montantCents || patch.datePrevue || patch.source) fail('ALREADY_SETTLED', 'Annule le règlement pour changer son montant, sa date ou sa source.', { id });
    } else {
      acces.cycleOuvert(tx.draft, patch.datePrevue ?? m.datePrevue, 'datePrevue');
    }
    const suivant = { ...m, ...patch };
    verifier(tx.draft, suivant);
    const garde = projets.garde(tx.draft, suivant.projetId);
    const ecrit = ecrire(tx, ctx, vise, patch, input, auteur);
    garde(tx.draft);
    return reponse(ecrit);
  });

  const annulerReglement = (ctx, id, input) => om.command(`${nom}AnnulerReglement`, ctx, { ...input, id }, (tx) => {
    const vise = designer(tx.draft, ctx, id);
    if (!vise.mouvement || !estRegle(vise.mouvement)) fail('FORBIDDEN_BY_RULE', 'Ce mouvement n’est pas réglé.', { id });
    const auteur = exigerSurMouvement(tx.draft, ctx, vise.mouvement);
    acces.cycleOuvert(tx.draft, vise.mouvement.dateImputation, 'dateImputation');
    return reponse(ecrire(tx, ctx, vise, { statut: M.prevu, datePaiement: null, dateImputation: null, montantRegleCents: null }, input, auteur));
  });

  /** Écarte une échéance qui n'aura pas lieu, ou annule une saisie faite par erreur (`definitif`). */
  const ecarter = (ctx, id, input) => om.command(`${nom}EcarterMouvement`, ctx, { ...input, id }, (tx) => {
    const vise = designer(tx.draft, ctx, id);
    const m = vise.mouvement ?? vise.attendu;
    const auteur = exigerSurMouvement(tx.draft, ctx, m);
    if (!statutDans(m, 'ouvert')) fail('FORBIDDEN_BY_RULE', 'Seul un mouvement prévu s’écarte ; annule d’abord son règlement.', { id });
    acces.cycleOuvert(tx.draft, m.datePrevue, 'datePrevue');
    const definitif = booleen('definitif', input.definitif);
    if (definitif && m.serieId) fail('FORBIDDEN_BY_RULE', 'Une échéance régulière s’écarte ; elle ne se supprime pas.', { id });
    return reponse(ecrire(tx, ctx, vise, { statut: definitif ? M.annule : M.ecarte, motif: text('motif', input.motif, { max: 500 }) }, input, auteur));
  });

  const retablir = (ctx, id, input) => om.command(`${nom}RetablirMouvement`, ctx, { ...input, id }, (tx) => {
    const vise = designer(tx.draft, ctx, id);
    if (!vise.mouvement || !statutDans(vise.mouvement, 'ecarte')) fail('FORBIDDEN_BY_RULE', 'Seul un mouvement écarté se rétablit.', { id });
    const auteur = exigerSurMouvement(tx.draft, ctx, vise.mouvement);
    acces.cycleOuvert(tx.draft, vise.mouvement.datePrevue, 'datePrevue');
    const garde = projets.garde(tx.draft, vise.mouvement.projetId);
    const ecrit = ecrire(tx, ctx, vise, { statut: M.prevu, motif: null }, input, auteur);
    garde(tx.draft);
    return reponse(ecrit);
  });

  const joindre = (ctx, id, input) => om.command(`${nom}JoindrePiece`, ctx, { ...input, id }, (tx) => {
    const mouvement = MOUVEMENT.lire(acces.exiger(tx.draft, ctx, 'operation', id));
    const auteur = exigerSurMouvement(tx.draft, ctx, mouvement);
    const type = oneOf('type', input.type, LISTES_ETATS.partageTypePiece, ETATS.partageTypePiece.note);
    const contenu = text('contenu', input.contenu, { required: true, max: 4000 });
    if (type === ETATS.partageTypePiece.lien && !/^https?:\/\//i.test(contenu)) fail('VALIDATION', 'Un lien commence par http:// ou https://.', { field: 'contenu' });
    const piece = om.create(tx, 'operationAttachment', PIECE.ecrire({ mouvementId: id, type, libelle: text('libelle', input.libelle, { required: true, max: 120 }), contenu, auteurId: auteur.id }));
    return { pieceId: piece.id };
  }, { creation: true });

  // ---------- aperçu ----------

  /** Ce que la base calcule autour d'un mouvement : son cycle, son poste, la part de chacun, et ce que l'application y ajoute (projet, épargne). */
  function axes(etat, m, voitTout) {
    const cycle = acces.cycleDuJour(etat, m.dateImputation ?? m.datePrevue);
    return {
      cycle,
      poste: cycle && m.posteId ? acces.ligne(etat, 'partagePostes', `${cycle.cle}|${m.posteId}`) : null,
      membres: cycle && voitTout ? acces.lignes(etat, 'partageMembres').filter((l) => l.cycle === cycle.cle) : [],
      ...projets.effets(etat, m),
    };
  }

  /** Aperçu d'une saisie (`mouvementId` absent) ou d'un règlement : les mêmes règles que la commande, sans rien écrire. */
  async function apercevoir(ctx, input) {
    const avant = socle.stateOf(ctx);
    const membre = droits.acteur(avant, ctx);
    // Un aperçu porte toujours sur la version présente : il n'en demande pas à la personne.
    const present = input.mouvementId && !m_parserCleOccurrence(input.mouvementId) ? { expectedRevision: acces.exiger(avant, ctx, 'operation', input.mouvementId).revision } : {};
    let ecrit = null;
    const { draft } = await om.simulate(`${nom}ApercevoirMouvement`, ctx, input, (tx) => {
      ecrit = (input.mouvementId ? regler(tx, ctx, input.mouvementId, { ...input, ...present }) : saisir(tx, ctx, input));
      return {};
    });
    const tout = droits.voitTout(membre);
    const [a, b] = [axes(avant, ecrit, tout), axes(draft, ecrit, tout)];
    return {
      mouvement: { nature: ecrit.nature, libelle: ecrit.libelle, montantCents: ecrit.montantRegleCents ?? ecrit.montantCents, datePrevue: ecrit.datePrevue, datePaiement: ecrit.datePaiement, dateImputation: ecrit.dateImputation, payeurId: ecrit.payeurId, source: ecrit.source },
      decale: Boolean(ecrit.datePaiement && acces.cycleDuJour(avant, ecrit.datePaiement)?.cle !== b.cycle?.cle),
      avant: a, apres: b,
    };
  }

  /** Écarte tout ce qui restait prévu pour un projet que l'application abandonne ; ses règlements restent. */
  function ecarterDuProjet(tx, projetId, motif) {
    for (const o of om.by(tx.draft, 'operation', 'projectRef', projetId).filter((x) => statutDans(MOUVEMENT.lire(x), 'ouvert'))) om.update(tx, o, MOUVEMENT.ecrire({ statut: M.ecarte, motif }));
  }

  return { ecarterDuProjet, creer, regler: reglerMouvement, modifier, annulerReglement, ecarter, retablir, joindre, apercevoir };
}
