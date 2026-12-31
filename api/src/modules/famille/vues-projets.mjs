// Écrans des projets : la liste, puis une fiche avec ses finances, ses décisions et son programme.
import { ETATS, codesDe, estDansGroupe, transitionPermise } from '../../../../shared/produit/etats.mjs';
import { fail } from '../../../../m_moteur/api/m_errors.mjs';
import { today } from '../../../../m_moteur/api/m_clock.mjs';
import { masquer } from '../../../../m_moteur/api/m_validation.mjs';
import { estActif, estPresent } from './droits.mjs';
import { etapesDuMois, humeurDuMois, ordreDuJour, premiersPas } from './parcours.mjs';
import { alertesEnVigueur } from './parametres.mjs';
import { statutDuDepassement } from './financement.mjs';
import { PARTS } from './projets.mjs';

/** Ce qu'un projet et un lot disent d'eux à qui ne voit pas le budget complet : leur avancement et leurs dates, aucun montant. */
const PROJET_SANS_MONTANT = Object.freeze(['id', 'etapesTotal', 'etapesFaites', 'avancement', 'participants', 'sujetsOuverts', 'joursAvantDepart', 'joursTotal', 'joursEcoules', 'prochaineDate']);
const LOT_SANS_MONTANT = Object.freeze(['id', 'projetId', 'nom', 'categorie', 'ordre', 'clos']);

export function createVuesProjets(socle, droits, acces, vues, financement) {
  const { om } = socle;
  const { nomDe, parDate } = vues;
  const accessible = ({ etat, membre, parent }, projetId) => parent || droits.participe(etat, membre, projetId);

  /** Une ligne de sous-totaux, prête pour l'écran ; hors budget complet, elle perd ses montants. */
  const groupeVu = ({ tout }, { axe, cle, nombre, ouvertes, faites, enRetard, aReserver, avancement, coutCents, engageCents, regleCents }) => ({
    axe, cle, nombre, ouvertes, faites, enRetard, aReserver, avancement, ...(tout ? { coutCents, engageCents, regleCents } : {}),
  });
  /** Les sous-totaux d'un périmètre : un projet, ou tous les projets ouverts qu'un membre peut ouvrir. */
  const groupesDe = (vue, perimetre) => acces.lignes(vue.etat, 'familleGroupes').filter((g) => g.perimetre === perimetre)
    .sort((a, b) => (a.id < b.id ? -1 : 1)).map((g) => groupeVu(vue, g));
  /** Ce que la personne a de plus utile à faire dans un projet, du plus pressant au moins pressant. */
  const actionsDe = ({ etat, membre, tout }, projetId) => acces.lignes(etat, 'familleActions').filter((a) => a.projetId === projetId && a.membreId === membre.id)
    .sort((a, b) => a.rang - b.rang).map(({ action, nombre, cibleId, libelle, date, montantCents }) => ({ action, nombre, cibleId, libelle, date, montantCents: tout ? montantCents : null }));

  /** L'ensemble des tâches d'un projet, ou `null` tant qu'il n'y en a aucune. */
  function suiviDe(vue, projetId) {
    const ensemble = acces.ligne(vue.etat, 'familleGroupes', `${projetId}|ensemble|tout`);
    return ensemble && groupeVu(vue, ensemble);
  }
  const participantsDe = (etat, projetId) => om.by(etat, 'participant', 'projetId', projetId).filter((x) => x.actif);

  /** Ce que chaque source apporte à l'enveloppe du projet. */
  function partsDe({ etat, tout }, p) {
    const apports = financement.apports(etat, p.envelopeId);
    return Object.fromEntries(Object.entries(PARTS).map(([champ, source]) => [`${champ}Cents`, tout ? apports[source] ?? 0 : null]));
  }
  /** Une demande de dépassement du projet, dans les mots de l'écran ; hors budget complet, seul son auteur en relit le montant. */
  const depassementVu = ({ etat, membre, tout }, d) => ({
    id: d.id, revision: d.revision, montantCents: tout || d.requestedBy === membre.id ? d.amountCents : null, motif: d.note, statut: statutDuDepassement(d.status), demandeurId: d.requestedBy, sujetId: d.requesterId ?? null, demandeur: nomDe(etat, d.requestedBy),
    decideur: nomDe(etat, d.decidedBy), decideLe: d.decidedAt ?? null, reponse: d.decisionNote ?? null,
  });

  function enTete(vue, p) {
    const { etat, tout } = vue;
    const chiffres = acces.ligne(etat, 'familleProjets', p.id);
    const etalementActif = socle.modules.financement.etalementActif(etat);
    const etalement = tout && etalementActif && chiffres?.provisionPeriods != null ? {
      periodes: chiffres.provisionPeriods,
      parPeriodeCents: chiffres.provisionPerPeriodCents,
      debut: chiffres.provisionStartKey ?? null,
      provisionneCents: chiffres.provisionedCents ?? 0,
      epargneAffecteeCents: chiffres.earmarkedCents ?? 0,
      dotationPeriodeCents: chiffres.periodProvisionCents ?? 0,
    } : null;
    return {
      id: p.id, revision: p.revision, titre: p.titre, description: p.description, gabarit: p.gabarit, statut: p.statut, debut: p.debut, fin: p.fin, responsableId: p.responsableId, responsable: nomDe(etat, p.responsableId),
      ...partsDe(vue, p), chiffres: tout ? chiffres : masquer(chiffres, PROJET_SANS_MONTANT),
      etalementActif, etalement,
      statutsPossibles: codesDe('familleStatutProjet').filter((statut) => statut !== p.statut && transitionPermise('FB_projets', 'statut', p.statut, statut)),
      participantIds: participantsDe(etat, p.id).map((x) => x.membreId), suivi: suiviDe(vue, p.id), actions: actionsDe(vue, p.id),
    };
  }

  function lister(ctx) {
    const vue = vues.ouvrir(ctx);
    const projets = om.by(vue.etat, 'projet', 'userId', ctx.userId).filter((p) => accessible(vue, p.id)).sort(parDate('debut'));
    return { projets: projets.map((p) => enTete(vue, p)), groupes: groupesDe(vue, vue.membre.id), synthese: vue.parent ? acces.ligne(vue.etat, 'familleSynthese', 'projets') : null, membres: droits.membresDe(vue.etat, ctx).filter((m) => estDansGroupe('MB_budget_participants', 'status', m.statut, 'actif')).map((m) => ({ id: m.id, nom: m.nom })) };
  }

  /** Ce qu'une décision a produit : son lot, les tâches créées pour les propositions retenues, et leur coût. */
  function resultatDe({ etat, tout }, s, coutCents) {
    const retenues = om.by(etat, 'option', 'sujetId', s.id).filter((o) => estDansGroupe('FB_options', 'statut', o.statut, 'retenue')).map((o) => o.id);
    const taches = om.by(etat, 'jalon', 'projetId', s.projetId).filter((j) => retenues.includes(j.optionId));
    return { optionIds: retenues, taches: taches.map((j) => ({ id: j.id, titre: j.titre, statut: j.statut, jour: j.jour })), coutCents: tout ? coutCents : null };
  }

  /** Un vote secret ne montre, tant qu'il est ouvert, que la participation et le bulletin de la personne. */
  function sujetVu(vue, s) {
    const { etat, membre } = vue;
    const ouvert = estDansGroupe('FB_sujets', 'statut', s.statut, 'ouvert');
    const cache = s.secret && ouvert;
    const calcul = acces.ligne(etat, 'familleSujets', s.id);
    const votes = om.by(etat, 'vote', 'sujetId', s.id).filter((v) => v.valeur > 0);
    const options = om.by(etat, 'option', 'sujetId', s.id).map((o) => optionVue(vue, o, { cache, votes }))
      .sort((a, b) => (a.rang ?? 999) - (b.rang ?? 999) || a.titre.localeCompare(b.titre));
    return {
      id: s.id, revision: s.revision, projetId: s.projetId, lotId: s.lotId, lot: s.lotId ? om.get(etat, 'lot', s.lotId).nom : null, titre: s.titre, description: s.description, mode: s.mode, statut: s.statut, dateLimite: s.dateLimite,
      quorum: s.quorum, secret: s.secret, consultatif: s.consultatif, relanceLe: s.relanceLe, closLe: s.closLe, conclusion: s.conclusion, auteurId: s.auteurId, auteur: nomDe(etat, s.auteurId), cache,
      votants: calcul.votants, ontVote: calcul.ontVote, quorumAtteint: calcul.quorumAtteint, joursRestants: calcul.joursRestants, delaiPasse: calcul.delaiPasse,
      sansVote: calcul.sansVote.map((id) => ({ id, nom: nomDe(etat, id) })), gagnantId: cache ? null : calcul.gagnantId, exAequo: cache ? false : calcul.exAequo,
      monBulletin: votes.filter((v) => v.membreId === membre.id && estDansGroupe('FB_options', 'statut', om.get(etat, 'option', v.optionId)?.statut, 'en_lice')).map((v) => ({ optionId: v.optionId, valeur: v.valeur })), options,
      resultat: estDansGroupe('FB_sujets', 'statut', s.statut, 'clos') ? resultatDe(vue, s, calcul.coutRetenuCents) : null,
    };
  }

  /** Une proposition : son prix se lit pour voter ; ce qu'elle laisserait à l'enveloppe ou au lot, seulement avec le budget complet. */
  function optionVue({ etat, membre, tout }, o, { cache, votes }) {
    const calcul = acces.ligne(etat, 'familleOptions', o.id);
    const avis = om.by(etat, 'avis', 'optionId', o.id).map((a) => ({ id: a.id, membreId: a.membreId, membre: nomDe(etat, a.membreId), position: a.position, reaction: a.reaction, commentaire: a.commentaire, moi: a.membreId === membre.id }));
    return {
      id: o.id, revision: o.revision, titre: o.titre, description: o.description, coutCents: o.coutCents, parPersonneCents: calcul.parPersonneCents, lien: o.lien, jour: o.jour, heure: o.heure, dureeMinutes: o.dureeMinutes,
      etiquettes: o.etiquettes, avantages: o.avantages, inconvenients: o.inconvenients, statut: o.statut, auteurId: o.auteurId, auteur: nomDe(etat, o.auteurId), contrePropositionDeId: o.contrePropositionDeId,
      contrePropositionDe: o.contrePropositionDeId ? om.get(etat, 'option', o.contrePropositionDeId)?.titre ?? null : null, resteApresCents: tout ? calcul.resteApresCents : null, depassementLotCents: tout ? calcul.depassementLotCents : null,
      voix: cache ? null : calcul.voix, scoreCentiemes: cache ? null : calcul.scoreCentiemes, scoreConsulteCentiemes: cache ? null : calcul.scoreConsulteCentiemes, rang: cache ? null : calcul.rang,
      votes: cache ? [] : votes.filter((v) => v.optionId === o.id).map((v) => ({ membreId: v.membreId, membre: nomDe(etat, v.membreId), valeur: v.valeur })), avis,
      synthese: { coupsDeCoeur: calcul.coupsDeCoeur, pour: calcul.pour, neutres: calcul.neutres, reserves: calcul.reserves, vetos: calcul.vetos }, sansAvis: calcul.sansAvis.map((id) => ({ id, nom: nomDe(etat, id) })),
    };
  }

  /** Le prix et le lot d'une tâche, pour qui voit le budget complet. */
  const argentDuJalon = ({ etat, tout }, j, { coutCents, aReserver }) => {
    const lot = tout && j.lotId ? acces.ligne(etat, 'familleLots', j.lotId) : null;
    return { aReserver, coutCents: tout ? coutCents : null, lotChiffres: lot && { montantCents: lot.montantCents, engageCents: lot.engageCents, regleCents: lot.regleCents } };
  };
  /** Une tâche, une étape ou une activité ; seul un parent ou son responsable la fait avancer. */
  function jalonVu(vue, j) {
    const { etat, membre, parent } = vue;
    const calcul = acces.ligne(etat, 'familleTaches', j.id);
    return {
      id: j.id, revision: j.revision, type: j.type, titre: j.titre, jour: j.jour, heure: j.heure, dureeMinutes: j.dureeMinutes, responsableId: j.responsableId, responsable: nomDe(etat, j.responsableId), statut: j.statut,
      lotId: j.lotId, lot: j.lotId ? om.get(etat, 'lot', j.lotId).nom : null, optionId: j.optionId, note: j.note, modifiable: parent || j.responsableId === membre.id,
      echeance: calcul.echeance, joursRestants: calcul.joursRestants, ...argentDuJalon(vue, j, calcul),
    };
  }

  /** Les projets que la personne peut ouvrir, avec ce qu'il faut pour y ajouter une tâche ou un vote. */
  const projetsOuverts = (ctx, vue) => om.by(vue.etat, 'projet', 'userId', ctx.userId)
    .filter((p) => !estDansGroupe('FB_projets', 'statut', p.statut, 'libere') && accessible(vue, p.id)).sort(parDate('debut'))
    .map((p) => ({
      id: p.id, titre: p.titre, gabarit: p.gabarit, statut: p.statut, participantIds: participantsDe(vue.etat, p.id).map((x) => x.membreId), participe: droits.participe(vue.etat, vue.membre, p.id),
      lots: om.by(vue.etat, 'lot', 'projetId', p.id).filter((l) => !estDansGroupe('FB_lots', 'statut', l.statut, 'clos')).sort((a, b) => a.ordre - b.ordre).map((l) => ({ id: l.id, nom: l.nom })),
    }));
  /** Les objets d'une nature dans tous ces projets, chacun avec le titre du sien. */
  const dansLesProjets = (vue, projets, kind, voir) => projets.flatMap((p) => om.by(vue.etat, kind, 'projetId', p.id).map((objet) => ({ ...voir(vue, objet), projetId: p.id, projet: p.titre })));

  /** Toutes les tâches, étapes et activités des projets en cours. */
  function taches(ctx) {
    const vue = vues.ouvrir(ctx);
    const projets = projetsOuverts(ctx, vue);
    return { projets, taches: dansLesProjets(vue, projets, 'jalon', jalonVu).sort(parDate('jour')), groupes: groupesDe(vue, vue.membre.id) };
  }

  /** Tous les votes des projets en cours, les plus pressants d'abord. */
  function sujets(ctx) {
    const vue = vues.ouvrir(ctx);
    const projets = projetsOuverts(ctx, vue);
    return { projets, sujets: dansLesProjets(vue, projets, 'sujet', sujetVu).filter((s) => s.statut !== ETATS.familleStatutSujet.annule).sort(parDate('dateLimite')) };
  }

  function lire(ctx, projetId) {
    const vue = vues.ouvrir(ctx);
    const { etat, membre, tout } = vue;
    const p = om.owned(etat, 'projet', projetId, ctx.userId);
    if (!accessible(vue, p.id)) fail('FORBIDDEN', 'Tu ne participes pas à ce projet.', { projetId });
    const de = (kind) => om.by(etat, kind, 'projetId', projetId);
    const chiffresDuLot = (l) => { const chiffres = acces.ligne(etat, 'familleLots', l.id); return tout ? chiffres : masquer(chiffres, LOT_SANS_MONTANT); };
    return {
      projet: enTete(vue, p), groupes: groupesDe(vue, projetId), participe: droits.participe(etat, membre, projetId),
      participants: participantsDe(etat, projetId).map((x) => ({ membreId: x.membreId, nom: nomDe(etat, x.membreId), cagnotteViseeCents: tout || x.membreId === membre.id ? x.cagnotteViseeCents : null })),
      lots: de('lot').sort((a, b) => a.ordre - b.ordre).map((l) => ({ id: l.id, revision: l.revision, nom: l.nom, categorie: l.categorie, statut: l.statut, chiffres: chiffresDuLot(l) })),
      jalons: de('jalon').sort(parDate('jour')).map((j) => jalonVu(vue, j)),
      sujets: de('sujet').filter((s) => s.statut !== ETATS.familleStatutSujet.annule).map((s) => sujetVu(vue, s)),
      depassements: financement.depassements(etat, p.envelopeId).map((d) => depassementVu(vue, d)),
      mouvements: vues.echeances(vue, (e) => e.projetId === projetId),
    };
  }

  // ---------- accueil ----------

  const titre = (etat, kind, id, champ = 'titre') => (id ? om.get(etat, kind, id)?.[champ] ?? null : null);
  /** Les votes et les avis que la famille attend de la personne, les plus pressants d'abord. */
  const attentesDe = ({ etat, membre }) => acces.lignes(etat, 'familleAttentes').filter((a) => a.membreId === membre.id).sort((a, b) => (b.relance === a.relance ? 0 : b.relance ? 1 : -1) || parDate('dateLimite')(a, b))
    .map((a) => ({ ...a, sujet: titre(etat, 'sujet', a.sujetId), projet: titre(etat, 'projet', a.projetId) }));

  const tacheVue = (etat, j) => ({ id: j.id, revision: j.revision, titre: j.titre, jour: j.jour, statut: j.statut, projetId: j.projetId, projet: titre(etat, 'projet', j.projetId) });
  /** Les tâches que la personne doit encore faire dans les projets ouverts, la plus proche d'abord. */
  const tachesDe = ({ etat, membre }, ctx) => om.by(etat, 'jalon', 'userId', ctx.userId)
    .filter((j) => j.responsableId === membre.id && estDansGroupe('FB_jalons', 'statut', j.statut, 'ouvert') && !estDansGroupe('FB_projets', 'statut', om.get(etat, 'projet', j.projetId).statut, 'libere'))
    .sort(parDate('jour')).map((j) => tacheVue(etat, j));

  /** Ce que chacun porte en ce moment, avec sa première tâche : tout le foyer pour un parent, sinon la personne seule. */
  const chargesDe = ({ etat, membre, parent }) => acces.lignes(etat, 'familleCharge').filter((c) => c.membreId && (parent || c.membreId === membre.id))
    .map((c) => ({ ...c, nom: nomDe(etat, c.membreId), premiere: c.premiereTacheId ? tacheVue(etat, om.get(etat, 'jalon', c.premiereTacheId)) : null }))
    .sort((a, b) => a.nom.localeCompare(b.nom));

  /** Le conseil de famille : ce qu'on a retenu du dernier, puis qui présente chaque temps du prochain et ce qu'il y a à y voir. */
  function conseilDe(vue, ctx, cycle) {
    const { etat, membre, tout, parent } = vue;
    const ouverts = projetsOuverts(ctx, vue);
    const nombres = {
      comptes: tout ? vues.equilibre(etat, cycle.cle).length : null,
      decisions: ouverts.flatMap((x) => om.by(etat, 'sujet', 'projetId', x.id)).filter((s) => estDansGroupe('FB_sujets', 'statut', s.statut, 'ouvert')).length,
      projets: ouverts.length, taches: acces.ligne(etat, 'familleCharge', parent ? 'foyer' : membre.id).taches,
    };
    const [p] = om.by(etat, 'photo', 'userId', ctx.userId).filter((x) => estDansGroupe('FB_photos', 'type', x.type, 'conseil')).sort((a, b) => b.jour.localeCompare(a.jour) || b.createdAt.localeCompare(a.createdAt));
    return {
      dernier: p ? { id: p.id, titre: p.titre, jour: p.jour, note: p.note, auteurId: p.auteurId } : null,
      ordreDuJour: ordreDuJour(droits.membresDe(etat, ctx).filter(estActif), droits.voitTout, cycle.debut, nombres),
    };
  }

  /** Ce qui n'est pas encore payé ni reçu dans ce cycle, retards compris. */
  function reglementsDe(vue, cycle) {
    const lignes = vues.echeances(vue, (e) => e.etat !== 'regle' && (e.retard || e.datePrevue <= cycle.fin));
    const revenus = lignes.filter((e) => estDansGroupe('MQ_operations', 'nature', e.nature, 'revenu'));
    return { nombre: lignes.length, enRetard: lignes.filter((e) => e.retard).length, aRecevoir: revenus.length, lignes: lignes.slice(0, 20) };
  }

  /** L'accueil : où en est le cycle, ce que la famille attend de moi, et ce qui presse. */
  function cockpit(ctx) {
    const vue = vues.ouvrir(ctx);
    const { etat, membre, tout, parent } = vue;
    const cycle = acces.cycleCourant(etat);
    const plafonds = acces.ligne(etat, 'famillePlafonds', cycle.cle);
    const [moi, foyer] = [membre.id, 'foyer'].map((id) => acces.ligne(etat, 'familleCharge', id));
    const [attentes, taches, alertes, projets, conseil] = [attentesDe(vue), tachesDe(vue, ctx), alertesVues(vue), lister(ctx).projets, conseilDe(vue, ctx, cycle)];
    const patrimoine = parent ? acces.lignes(etat, 'famillePatrimoine').find((p) => p.courant) ?? null : null;
    const prochaines = vues.echeances(vue, (e) => e.etat !== 'regle' && e.datePrevue >= today());
    const prochaine = prochaines.find((e) => estDansGroupe('MQ_operations', 'nature', e.nature, 'depense'));
    return {
      aujourdhui: today(), cycle: tout ? cycle : vues.resume(cycle), detail: tout, attentes, taches: taches.slice(0, 8), alertes: alertes.slice(0, 6), nombreAlertes: alertes.length,
      projets: projets.filter((p) => !estDansGroupe('FB_projets', 'statut', p.statut, 'libere')), comptes: vues.comptesDesMembres(etat, cycle.cle, vue), equilibre: tout ? vues.equilibre(etat, cycle.cle) : [],
      patrimoine, prochaines: prochaines.slice(0, 6), humeur: humeurDuMois({ cycle, plafonds }), plafonds: tout ? plafonds : null,
      etapes: etapesDuMois({ tout, parent, cycle, plafonds, moi, foyer, attentes, alertes, prochaine, maTache: taches[0], conseil: conseil.dernier }), charges: chargesDe(vue), conseil, reglements: reglementsDe(vue, cycle),
      premiersPas: parent ? premiersPas({ cycle, plafonds, membres: droits.membresDe(etat, ctx).filter(estPresent).length, projets: projets.length, epargne: !!patrimoine?.stockCents }) : [],
    };
  }

  /** Les points d'attention que la personne peut voir : tous avec le budget complet, sinon ses mouvements et ses projets, sans leurs montants. */
  const alerteVisible = (vue, a) => {
    if (vue.tout) return !a.projetId || accessible(vue, a.projetId);
    return a.cibleType === 'mouvement' ? vues.visible(vue, acces.ligne(vue.etat, 'partageEcheances', a.cibleId)) : !!a.projetId && accessible(vue, a.projetId);
  };
  const alertesVues = (vue) => alertesEnVigueur(socle, vue.etat, acces.lignes(vue.etat, 'familleAlertes')).filter((a) => alerteVisible(vue, a))
    .map((a) => (vue.tout || a.cibleType === 'mouvement' ? a : { ...a, montantCents: null }))
    .sort((a, b) => a.priorite - b.priorite || parDate('date')(a, b));

  return { lister, lire, taches, sujets, cockpit, alertesVues, accessible };
}
