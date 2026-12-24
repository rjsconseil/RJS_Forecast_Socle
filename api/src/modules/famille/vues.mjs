// Ce que chaque écran du foyer reçoit : les lignes de la base, avec les noms et selon les droits de la personne. Une dépense
// privée n'est rendue qu'à son propriétaire ; le revenu déclaré, qu'aux parents et à l'intéressé.
import { fail } from '../../moteur/m_erreurs.mjs';
import { entierBorne } from '../../moteur/m_validation.mjs';
import { ETATS, LISTES_ETATS, estDansGroupe, libellesDe } from '../../../../shared/produit/etats.mjs';
import { listePartage } from '../../../../shared/produit/etats-partage.mjs';
import { estActif, estParent, estPilote } from './droits.mjs';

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
  familleStatutMembre: listePartage('partageStatutParticipant').map(({ code, libelle }) => ({ code, libelle: MOTS_DU_FOYER[code] ?? libelle })),
});
const parDate = (champ) => (a, b) => String(a[champ] ?? '9999').localeCompare(String(b[champ] ?? '9999')) || String(a.id).localeCompare(String(b.id));

export function createVues(socle, droits, acces) {
  const { om } = socle;
  const nomDe = (etat, id) => (id ? acces.participant(etat, id)?.nom ?? null : null);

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
    if (!membre) return { foyer: null, moi: null, droits: null, membres: [], listes: LISTES };
    const f = droits.foyerDe(etat, ctx);
    return {
      foyer: { id: f.id, revision: f.revision, nom: f.nom, devise: f.devise, ancrage: f.ancrage, demarrage: f.demarrage, cle: f.cle, argentDePoche: f.argentDePoche },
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
    const tous = droits.membresDe(etat, ctx).filter((m) => estPilote(membre) || !estDansGroupe('MB_budget_participants', 'status', m.statut, 'retire'));
    return {
      cycle, membres: tous.map((m) => membreVu(m, membre)), comptes: comptesDesMembres(etat, cycle.cle, vue), equilibre: tout ? equilibre(etat, cycle.cle) : [],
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

  const visible = (vue, e) => (e.prive ? e.membreId === vue.membre.id : vue.tout || e.payeurId === vue.membre.id || e.membreId === vue.membre.id
    || (e.projetId && droits.participe(vue.etat, vue.membre, e.projetId)));
  /** Une échéance avec les noms qui l'accompagnent ; son projet et son lot sont ceux de l'application. */
  const echeanceVue = (etat, e) => ({ ...lier(etat, e), payeur: nomDe(etat, e.payeurId), beneficiaire: nomDe(etat, e.beneficiaireId), membre: nomDe(etat, e.membreId), revision: e.mouvementId ? acces.mouvement(etat, e.mouvementId).revision : null });
  /** Le titre du projet et le nom du lot d'une ligne du budget. */
  const lier = (etat, e) => ({ ...e, projetTitre: e.projetId ? om.get(etat, 'projet', e.projetId).titre : null, lotNom: e.lotId ? om.get(etat, 'lot', e.lotId).nom : null });
  /** Les échéances que la personne peut voir, éventuellement filtrées. */
  const echeances = (vue, garder = () => true) => acces.lignes(vue.etat, 'partageEcheances').filter((e) => visible(vue, e) && garder(e)).sort(parDate('datePrevue')).map((e) => echeanceVue(vue.etat, e));

  function mouvements(ctx, query) {
    const vue = ouvrir(ctx);
    const cycle = choisirCycle(vue.etat, query);
    const criteres = [['etat', 'etat'], ['nature', 'nature'], ['posteId', 'posteId'], ['membreId', 'payeurId'], ['projetId', 'projetId'], ['lotId', 'lotId']].filter(([nom]) => query.get(nom));
    const garder = (e) => criteres.every(([nom, champ]) => e[champ] === query.get(nom));
    const recherche = (query.get('texte') ?? '').trim().toLocaleLowerCase('fr');
    const lignes = echeances(vue, (e) => (query.get('projetId') && !query.get('cycle') ? true : e.cycle === cycle.cle) && garder(e) && (!recherche || e.libelle.toLocaleLowerCase('fr').includes(recherche)));
    const ecartes = acces.mouvements(vue.etat, ctx)
      .filter((m) => m.statut === ETATS.partageStatutMouvement.ecarte && visible(vue, m) && cycle.debut <= m.datePrevue && m.datePrevue <= cycle.fin)
      .map((m) => ({ id: m.id, revision: m.revision, libelle: m.libelle, montantCents: m.montantCents, datePrevue: m.datePrevue, motif: m.motif }));
    const taille = entierBorne(query.get('taille'), 200, 1, 500);
    return { cycle: vue.tout ? cycle : resume(cycle), cycles: cyclesProposes(vue.etat), mouvements: lignes.slice(0, taille), total: lignes.length, ecartes, ...choix(ctx, vue) };
  }

  /** De quoi remplir les listes d'une saisie. */
  function choix(ctx, { etat, membre, parent }) {
    const projets = om.by(etat, 'projet', 'userId', ctx.userId).filter((p) => !estDansGroupe('FB_projets', 'statut', p.statut, 'libere') && (parent || droits.participe(etat, membre, p.id)));
    return {
      postes: acces.postes(etat, ctx).filter((p) => !p.archive).sort((a, b) => a.ordre - b.ordre).map(({ id, nom, sens, groupe }) => ({ id, nom, sens, groupe })),
      projets: projets.map((p) => ({ id: p.id, titre: p.titre, lots: om.by(etat, 'lot', 'projetId', p.id).filter((l) => !estDansGroupe('FB_lots', 'statut', l.statut, 'clos')).map((l) => ({ id: l.id, nom: l.nom })) })),
    };
  }

  function fiche(ctx, id) {
    const vue = ouvrir(ctx);
    const [ligne] = echeances(vue, (e) => e.id === id);
    const mouvement = ligne?.mouvementId ? acces.mouvement(vue.etat, ligne.mouvementId) : null;
    if (!ligne) fail('NOT_FOUND', 'Ce mouvement n’existe pas ou plus.', { id });
    return {
      mouvement: { ...ligne, regle: mouvement?.regle ?? null, note: mouvement?.note ?? '', dateImputation: mouvement?.dateImputation ?? null, auteur: nomDe(vue.etat, mouvement?.auteurId) },
      pieces: mouvement ? acces.pieces(vue.etat, mouvement.id).map((p) => ({ id: p.id, type: p.type, libelle: p.libelle, contenu: p.contenu, auteur: nomDe(vue.etat, p.auteurId), creeLe: p.createdAt })) : [],
    };
  }

  // ---------- budget ----------

  /** Un cycle sans le détail des montants reçus et dépensés : la vue « synthèse ». */
  const resume = ({ id, cle, debut, fin, phase, clos, joursTotal, joursEcoules, joursRestants, soldeProjeteCents }) => ({ id, cle, debut, fin, phase, clos, joursTotal, joursEcoules, joursRestants, soldeProjeteCents });
  const postesDuCycle = (etat, cle) => acces.lignes(etat, 'partagePostes').filter((p) => p.cycle === cle).sort((a, b) => a.ordre - b.ordre);

  function budget(ctx, query) {
    const vue = ouvrir(ctx);
    const { etat, tout } = vue;
    const cycle = choisirCycle(etat, query);
    const chiffres = new Map(postesDuCycle(etat, cycle.cle).map((p) => [p.posteId, p]));
    const postes = acces.postes(etat, ctx).sort((a, b) => a.ordre - b.ordre).map((p) => ({
      id: p.id, revision: p.revision, nom: p.nom, sens: p.sens, groupe: p.groupe, standard: p.standard, archive: p.archive, regle: p.regle, plafondCents: tout ? p.plafondCents : null,
      niveau: chiffres.get(p.id)?.niveau ?? null, chiffres: tout ? chiffres.get(p.id) ?? null : null,
      suivi: tout ? acces.ligne(etat, 'famillePlafonds', `${cycle.cle}|${p.id}`) ?? null : null,
    }));
    const series = tout ? acces.series(etat, ctx).filter((s) => !s.arretee).sort(parDate('debut')).map((s) => ({
      id: s.id, revision: s.revision, libelle: s.libelle, sens: s.sens, montantCents: s.montantCents, cadence: s.cadence, debut: s.debut, fin: s.fin, posteId: s.posteId,
      poste: s.posteId ? acces.poste(etat, s.posteId).nom : null, payeurId: s.payeurId, payeur: nomDe(etat, s.payeurId), membreId: s.membreId, membre: nomDe(etat, s.membreId),
    })) : [];
    return { cycle: tout ? cycle : resume(cycle), cycles: cyclesProposes(etat), postes, sansPoste: tout ? chiffres.get(null) ?? null : null, series, detail: tout, plafonds: tout ? acces.ligne(etat, 'famillePlafonds', cycle.cle) : null };
  }

  /** Pourquoi un poste en est là : son plafond, le cycle d'avant, et ses mouvements du plus lourd au plus léger. */
  function expliquer(ctx, posteId, query) {
    const vue = ouvrir(ctx);
    if (!vue.tout) fail('FORBIDDEN', 'Le détail du budget est réservé aux parents.');
    const poste = acces.posteExige(vue.etat, ctx, posteId);
    const cycle = choisirCycle(vue.etat, query);
    const lignes = echeances(vue, (e) => e.cycle === cycle.cle && e.posteId === posteId && estDansGroupe('MQ_operations', 'fundingSource', e.source, 'cycle')).sort((a, b) => b.montantCents - a.montantCents);
    return { cycle, poste: { id: poste.id, nom: poste.nom, plafondCents: poste.plafondCents }, chiffres: acces.ligne(vue.etat, 'partagePostes', `${cycle.cle}|${posteId}`), causes: lignes };
  }

  return { ouvrir, foyer, membres, mouvements, fiche, budget, expliquer, echeances, choix, resume, choisirCycle, cyclesProposes, comptesDesMembres, equilibre, postesDuCycle, nomDe, lier, parDate };
}
