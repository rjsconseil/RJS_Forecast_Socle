// Ce que chaque écran du foyer reçoit : les lignes de la base, avec les noms et selon les droits de la personne. Une dépense
// privée n'est rendue qu'à son propriétaire ; le revenu déclaré, qu'aux parents et à l'intéressé. Sans le budget complet, une
// personne ne reçoit que ses propres mouvements : participer à un projet n'ouvre pas ses montants.
import { fail } from '../../../../m_moteur/api/m_errors.mjs';
import { today } from '../../../../m_moteur/api/m_clock.mjs';
import { entierBorne } from '../../../../m_moteur/api/m_validation.mjs';
import { ETATS, LISTES_ETATS, estDansGroupe, libellesDe } from '../../../../shared/produit/etats.mjs';
import { listePartage } from '../../../../shared/produit/etats-partage.mjs';
import { estActif, estParent, estPilote, estPresent } from './droits.mjs';
import { STATUTS_DEPASSEMENT } from './financement.mjs';
import { axeDe, compter, createRegroupements, estFait, gardeLaVue, personneDe, vueDe } from './regroupements.mjs';
import { cadencesAutoriseesDe, clePourUnNouveauFoyer } from './parametres.mjs';

/** Listes du budget partagé, sous le nom que le contrat de l'application leur donne. */
const LISTES_DU_PARTAGE = Object.freeze({
  familleCle: 'partageCle', familleSens: 'partageSens', familleCadence: 'partageCadence', familleNature: 'partageNature', familleStatutMouvement: 'partageStatutMouvement',
  familleSource: 'partageSource', familleTypePiece: 'partageTypePiece', familleOrigine: 'partageOrigine', familleStatutObjectif: 'partageStatutObjectif',
});
/** Un participant au budget est ici un membre du foyer. */
const MOTS_DU_FOYER = Object.freeze({ actif: 'Membre du foyer', retire: 'A quitté le foyer' });
const LISTES = Object.freeze({
  ...Object.fromEntries(Object.keys(LISTES_ETATS).filter((cle) => /^famille[A-Z]/.test(cle)).map((cle) => [cle, LISTES_ETATS[cle].map((code) => ({ code, libelle: libellesDe(cle)[code] }))])),
  ...Object.fromEntries(Object.entries(LISTES_DU_PARTAGE).map(([cle, source]) => [cle, listePartage(source)])),
  familleStatutDepassement: STATUTS_DEPASSEMENT.map(({ code, libelle }) => ({ code, libelle })),
  familleStatutMembre: listePartage('partageStatutParticipant').map(({ code, libelle }) => ({ code, libelle: MOTS_DU_FOYER[code] ?? libelle })),
});
const parDate = (champ) => (a, b) => String(a[champ] ?? '9999').localeCompare(String(b[champ] ?? '9999')) || String(a.id).localeCompare(String(b.id));

export function createVues(socle, droits, acces) {
  const { om } = socle;
  const nomDe = (etat, id) => (id ? acces.participant(etat, id)?.nom ?? null : null);
  const regroupements = createRegroupements(acces, { membresDe: droits.membresDe, titreDe: (etat, id) => om.get(etat, 'projet', id)?.titre });

  /** Contexte de lecture : l'état, la personne et ce qu'elle a le droit de voir. */
  function ouvrir(ctx) {
    const etat = socle.stateOf(ctx);
    const membre = droits.acteur(etat, ctx);
    return { etat, membre, tout: droits.voitTout(membre), parent: estParent(membre) };
  }

  const droitsDe = (membre, tout) => ({
    configurer: estPilote(membre), gerer: estParent(membre), voirBudget: tout, contribuer: estDansGroupe('FB_membres', 'role', membre.role, 'participant'),
  });

  function membreVu(m, moi) {
    const personnel = estParent(moi) || moi.id === m.id;
    return {
      id: m.id, revision: m.revision, nom: m.nom, role: m.role, statut: m.statut, contribue: m.contribue, vueBudget: m.vueBudget, poidsVote: m.poidsVote, moi: moi.id === m.id, couleur: m.couleur, embleme: m.embleme,
      revenuMensuelCents: personnel ? m.revenuMensuelCents : null, contributionFixeCents: personnel ? m.contributionFixeCents : null,
      argentDePocheCents: personnel ? m.argentDePocheCents : null, codeInvitation: estPilote(moi) ? m.codeInvitation : null,
    };
  }

  /** Le foyer, ou `null` avec de quoi en créer un : c'est la première lecture de l'application. */
  function foyer(ctx) {
    const etat = socle.stateOf(ctx);
    const membre = droits.acteurOuNul(etat, ctx);
    const cadencesAutorisees = cadencesAutoriseesDe(socle, etat);
    if (!membre) return { foyer: null, moi: null, droits: null, membres: [], listes: LISTES, cleProposee: clePourUnNouveauFoyer(socle, etat), cadencesAutorisees };
    const f = droits.foyerDe(etat, ctx);
    return {
      foyer: {
        id: f.id, revision: f.revision, nom: f.nom, devise: f.devise, ancrage: f.ancrage, demarrage: f.demarrage,
        cadence: f.cadence ?? 'monthly', cadencesAutorisees, cyclesClos: acces.clotures(etat, ctx).length > 0,
        cle: f.cle, argentDePoche: f.argentDePoche,
      },
      moi: membreVu(membre, membre), droits: droitsDe(membre, droits.voitTout(membre)), membres: droits.membresDe(etat, ctx).filter(estActif).map((m) => ({ id: m.id, nom: m.nom, role: m.role, couleur: m.couleur, embleme: m.embleme })), listes: LISTES,
    };
  }

  // ---------- membres ----------

  function equilibre(etat, cle) {
    return acces.lignes(etat, 'partageEquilibre').filter((e) => e.cycle === cle).map((e) => ({ id: e.id, deId: e.deId, de: nomDe(etat, e.deId), versId: e.versId, vers: nomDe(etat, e.versId), montantCents: e.montantCents }));
  }
  /** Les comptes de chaque membre dans un cycle ; hors budget complet, chacun ne lit que les siens. */
  function comptesDesMembres(etat, cle, { membre, tout }) {
    return acces.lignes(etat, 'partageMembres').filter((l) => l.cycle === cle && (tout || l.membreId === membre.id))
      .map(({ pocheCents, pocheDepenseCents, pocheResteCents, ...l }) => ({ ...l, nom: nomDe(etat, l.membreId), ...(l.membreId === membre.id ? { pocheCents, pocheDepenseCents, pocheResteCents } : {}) }))
      .sort((a, b) => a.nom.localeCompare(b.nom));
  }

  function membres(ctx, query) {
    const vue = ouvrir(ctx);
    const { etat, membre, tout } = vue;
    const cycle = choisirCycle(etat, query);
    const tous = droits.membresDe(etat, ctx).filter((m) => estPilote(membre) || estPresent(m));
    return {
      cycle: tout ? cycle : resume(cycle), cycles: cyclesProposes(etat), membres: tous.map((m) => membreVu(m, membre)), comptes: comptesDesMembres(etat, cycle.cle, vue), equilibre: tout ? equilibre(etat, cycle.cle) : [],
      parts: tout ? acces.parts(etat, ctx).map((p) => ({ posteId: p.posteId, membreId: p.membreId, part: p.part })) : [],
    };
  }

  function choisirCycle(etat, query) {
    const cle = query?.get('cycle');
    const cycle = cle ? acces.ligne(etat, 'partageCycles', `${cle}|tout`) : acces.cycleCourant(etat);
    if (!cycle) fail('NOT_FOUND', 'Ce cycle n’existe pas.', { cycle: cle });
    return cycle;
  }
  /** Les cycles qu'on peut choisir : du premier au suivant du courant. */
  const cyclesProposes = (etat) => acces.cycles(etat).filter((c) => c.phase !== 'futur').sort(parDate('debut')).map(({ cle, debut, fin, phase, clos }) => ({ cle, debut, fin, phase, clos }));

  // ---------- mouvements ----------

  const visible = (vue, e) => (e.prive ? e.membreId === vue.membre.id : vue.tout || e.payeurId === vue.membre.id || e.membreId === vue.membre.id);
  /** Une échéance avec les noms qui l'accompagnent ; son projet et son lot sont ceux de l'application. */
  const echeanceVue = (etat, e) => ({ ...lier(etat, e), payeur: nomDe(etat, e.payeurId), beneficiaire: nomDe(etat, e.beneficiaireId), membre: nomDe(etat, e.membreId), revision: e.mouvementId ? acces.mouvement(etat, e.mouvementId).revision : null });
  /** Le titre du projet et le nom du lot d'une ligne du budget. */
  const lier = (etat, e) => ({ ...e, projetTitre: e.projetId ? om.get(etat, 'projet', e.projetId).titre : null, lotNom: e.lotId ? om.get(etat, 'lot', e.lotId).nom : null });
  /** Les échéances que la personne peut voir, éventuellement filtrées. */
  const echeances = (vue, garder = () => true) => acces.lignes(vue.etat, 'partageEcheances').filter((e) => visible(vue, e) && garder(e)).sort(parDate('datePrevue')).map((e) => echeanceVue(vue.etat, e));

  /** Ce que garde chaque critère d'une liste. */
  const CRITERES = Object.freeze({
    etat: (e, v) => e.etat === v, nature: (e, v) => e.nature === v, posteId: (e, v) => e.posteId === v, membreId: (e, v) => personneDe(e) === v, projetId: (e, v) => e.projetId === v, lotId: (e, v) => e.lotId === v,
    texte: (e, v) => e.libelle.toLocaleLowerCase('fr').includes(v.trim().toLocaleLowerCase('fr')),
  });

  /**
   * Les mouvements d'un cycle. Les critères (`posteId`, `membreId`, `projetId`, `texte`…) choisissent les lignes ; `vue` en montre une
   * sorte (`entrees`, `depenses`, `retards`, `a_payer`), avec le nombre de chacune ; `groupe` les réunit par jour, poste, personne
   * ou projet, avec les sous-totaux de la base. Sans `groupe` ni cycle, un projet donne ses lignes de tous les cycles.
   */
  function mouvements(ctx, query) {
    const vue = ouvrir(ctx);
    const { etat, membre, tout } = vue;
    const cycle = choisirCycle(etat, query);
    const [nom, axe] = [vueDe(query.get('vue')), axeDe(query.get('groupe'))];
    const criteres = Object.keys(CRITERES).filter((c) => query.get(c)?.trim()).map((c) => ({ nom: c, valeur: query.get(c) }));
    const duCycle = echeances(vue, (e) => e.cycle === cycle.cle);
    const choisies = (query.get('projetId') && !query.get('cycle') && !axe ? echeances(vue) : duCycle).filter((e) => criteres.every((c) => CRITERES[c.nom](e, c.valeur)));
    const lignes = choisies.filter(gardeLaVue(nom));
    const montrees = lignes.slice(0, entierBorne(query.get('taille'), 200, 1, 500));
    const ecartes = acces.mouvements(etat, ctx)
      .filter((m) => m.statut === ETATS.partageStatutMouvement.ecarte && visible(vue, m) && cycle.debut <= m.datePrevue && m.datePrevue <= cycle.fin)
      .map((m) => ({ id: m.id, revision: m.revision, libelle: m.libelle, montantCents: m.montantCents, datePrevue: m.datePrevue, motif: m.motif }));
    const { pocheCents, pocheDepenseCents, pocheResteCents } = acces.lignes(etat, 'partageMembres').find((l) => l.cycle === cycle.cle && l.membreId === membre.id) ?? {};
    return {
      cycle: tout ? cycle : resume(cycle), cycles: cyclesProposes(etat), mouvements: montrees, total: lignes.length, ecartes, ...choix(ctx, vue),
      vue: nom, compteurs: compter(choisies), groupes: axe ? regroupements.grouper(vue, ctx, { cycle: cycle.cle, axe, lignes: montrees, criteres, jour: today() }) : [],
      bilan: tout ? regroupements.mesure(etat, cycle.cle, 'cycle', null) : null, poche: pocheCents ? { pocheCents, pocheDepenseCents, pocheResteCents } : null, priorite: regroupements.priorite(vue, cycle.cle, duCycle, today()),
    };
  }

  /** De quoi remplir les listes d'une saisie. */
  function choix(ctx, { etat, membre, parent }) {
    const projets = om.by(etat, 'projet', 'userId', ctx.userId).filter((p) => !estDansGroupe('FB_projets', 'statut', p.statut, 'libere') && (parent || droits.participe(etat, membre, p.id)));
    return {
      postes: acces.postes(etat, ctx).filter((p) => !p.archive).sort((a, b) => a.ordre - b.ordre).map(({ id, nom, sens, groupe }) => ({ id, nom, sens, groupe })),
      projets: projets.map((p) => ({ id: p.id, titre: p.titre, gabarit: p.gabarit, lots: om.by(etat, 'lot', 'projetId', p.id).filter((l) => !estDansGroupe('FB_lots', 'statut', l.statut, 'clos')).map((l) => ({ id: l.id, nom: l.nom })) })),
    };
  }

  function fiche(ctx, id) {
    const vue = ouvrir(ctx);
    const [ligne] = echeances(vue, (e) => e.id === id);
    const mouvement = ligne?.mouvementId ? acces.mouvement(vue.etat, ligne.mouvementId) : null;
    if (!ligne) fail('NOT_FOUND', 'Ce mouvement n’existe pas ou plus.', { id });
    const serie = ligne.serieId ? acces.series(vue.etat, ctx).find((s) => s.id === ligne.serieId) : null;
    return {
      mouvement: { ...ligne, regle: mouvement?.regle ?? null, note: mouvement?.note ?? '', dateImputation: mouvement?.dateImputation ?? null, auteur: nomDe(vue.etat, mouvement?.auteurId) },
      pieces: mouvement ? acces.pieces(vue.etat, mouvement.id).map((p) => ({ id: p.id, type: p.type, libelle: p.libelle, contenu: p.contenu, auteur: nomDe(vue.etat, p.auteurId), creeLe: p.createdAt })) : [],
      // Le poste dans ce cycle, l'échéance régulière d'où il vient, et si son cycle peut encore changer.
      poste: vue.tout && ligne.posteId ? { id: ligne.posteId, nom: ligne.posteNom, suivi: acces.ligne(vue.etat, 'famillePlafonds', `${ligne.cycle}|${ligne.posteId}`) } : null,
      serie: serie ? { id: serie.id, cadence: serie.cadence, debut: serie.debut, fin: serie.fin, arreteeLe: serie.arreteeLe ?? null } : null, clos: acces.ligne(vue.etat, 'partageCycles', `${ligne.cycle}|tout`)?.clos ?? false,
    };
  }

  // ---------- budget ----------

  /** Un cycle pour la vue « synthèse » : ses dates et son solde prévu ; ce qui est reçu et dépensé reste vide. */
  const { cycleEnSynthese: resume } = acces;
  const postesDuCycle = (etat, cle) => acces.lignes(etat, 'partagePostes').filter((p) => p.cycle === cle).sort((a, b) => a.ordre - b.ordre);

  function budget(ctx, query) {
    const vue = ouvrir(ctx);
    const { etat, tout } = vue;
    const cycle = choisirCycle(etat, query);
    const chiffres = new Map(postesDuCycle(etat, cycle.cle).map((p) => [p.posteId, p]));
    const postes = acces.postes(etat, ctx).sort((a, b) => a.ordre - b.ordre).map((p) => ({
      id: p.id, revision: p.revision, nom: p.nom, sens: p.sens, groupe: p.groupe, standard: p.standard, archive: p.archive, regle: p.regle, plafondCents: tout ? p.plafondCents : null,
      niveau: chiffres.get(p.id)?.niveau ?? null, chiffres: tout ? chiffres.get(p.id) ?? null : null,
      suivi: tout ? acces.ligne(etat, 'famillePlafonds', `${cycle.cle}|${p.id}`) ?? null : null, payeurs: tout ? regroupements.payeursDe(etat, cycle.cle, p.id) : [],
    }));
    const series = tout ? acces.series(etat, ctx).sort(parDate('debut')).map((s) => serieVue(etat, s)) : [];
    return {
      cycle: tout ? cycle : resume(cycle), cycles: cyclesProposes(etat), postes, sansPoste: tout ? chiffres.get(null) ?? null : null, series: series.filter((s) => !s.arreteeLe), detail: tout,
      plafonds: tout ? acces.ligne(etat, 'famillePlafonds', cycle.cle) : null, seriesArretees: series.filter((s) => s.arreteeLe), regulier: tout ? acces.ligne(etat, 'familleRegulier', 'total') : null, comptes: comptesDesMembres(etat, cycle.cle, vue),
    };
  }

  /** Une échéance régulière : ce qu'elle pèse par mois et sa prochaine date, tant qu'elle court. */
  function serieVue(etat, s) {
    const prochaine = acces.lignes(etat, 'partageEcheances').filter((e) => e.serieId === s.id && !estFait(e)).sort(parDate('datePrevue'))[0];
    return {
      id: s.id, revision: s.revision, libelle: s.libelle, sens: s.sens, montantCents: s.montantCents, cadence: s.cadence, debut: s.debut, fin: s.fin, posteId: s.posteId, arreteeLe: s.arreteeLe ?? null,
      poste: s.posteId ? acces.poste(etat, s.posteId).nom : null, payeurId: s.payeurId, payeur: nomDe(etat, s.payeurId), membreId: s.membreId, membre: nomDe(etat, s.membreId),
      moyenneCents: acces.ligne(etat, 'familleRegulier', s.id)?.moyenneCents ?? null, prochaine: prochaine?.datePrevue ?? null,
    };
  }

  /** Pourquoi un poste en est là : son plafond, le cycle d'avant, et ses mouvements du plus lourd au plus léger. */
  function expliquer(ctx, posteId, query) {
    const vue = ouvrir(ctx);
    if (!vue.tout) fail('FORBIDDEN', 'Le détail du budget est réservé aux parents.');
    const poste = acces.posteExige(vue.etat, ctx, posteId);
    const cycle = choisirCycle(vue.etat, query);
    const lignes = echeances(vue, (e) => e.cycle === cycle.cle && e.posteId === posteId && estDansGroupe('MQ_operations', 'fundingSource', e.source, 'cycle')).sort((a, b) => b.montantCents - a.montantCents);
    return {
      cycle, poste: { id: poste.id, revision: poste.revision, nom: poste.nom, groupe: poste.groupe, plafondCents: poste.plafondCents }, chiffres: acces.ligne(vue.etat, 'partagePostes', `${cycle.cle}|${posteId}`), causes: lignes,
      suivi: acces.ligne(vue.etat, 'famillePlafonds', `${cycle.cle}|${posteId}`), total: regroupements.mesure(vue.etat, cycle.cle, 'poste', posteId) ?? null,
      payeurs: regroupements.payeursDe(vue.etat, cycle.cle, posteId),
    };
  }

  return { ouvrir, foyer, membres, mouvements, fiche, budget, expliquer, echeances, choix, resume, choisirCycle, cyclesProposes, comptesDesMembres, equilibre, postesDuCycle, visible, repartir: regroupements.repartir, nomDe, lier, parDate };
}
