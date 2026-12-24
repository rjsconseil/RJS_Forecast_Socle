// Écrans de suivi : récapitulatif à date, clôture guidée, bilans, photos, patrimoine et calendrier.
import { fail } from '../../moteur/m_erreurs.mjs';
import { today } from '../../moteur/m_horloge.mjs';
import { date } from '../../moteur/m_validation.mjs';
import { LISTES_ETATS, estDansGroupe } from '../../../../shared/produit/etats.mjs';

const RECAPITULATIF = ['partageCycles', 'partagePostes', 'partageMembres', 'partageEquilibre', 'familleProjets', 'famillePatrimoine', 'partageObjectifs', 'familleAlertes', 'partageEcheances', 'familleSujets'];

/** Dans un même jour : la fin du cycle, les étapes des projets, l'argent, les objectifs, puis les votes. */
const ORDRE_DU_JOUR = Object.freeze({ fin_cycle: 0, objectif: 3, vote: 4 });
const estUnFlux = (e) => LISTES_ETATS.partageNature.includes(e.type);
const ordreDansLeJour = (e) => ORDRE_DU_JOUR[e.type] ?? (estUnFlux(e) ? 2 : 1);

export function createVuesSuivi(socle, { acces, vues, projets, photos: photosTenues, clotures, epargne }) {
  const { om } = socle;
  const { nomDe, lier, parDate } = vues;

  function exigerDetail(vue) {
    if (!vue.tout) fail('FORBIDDEN', 'Les comptes détaillés du foyer ne te sont pas ouverts.');
  }

  // ---------- récapitulatif à date ----------

  /** Les lignes de chaque lecture au jour demandé : celles de la vue aujourd'hui, recalculées par la base à une autre date. */
  async function lignesAu(ctx, etat, jour) {
    if (jour === today()) return Object.fromEntries(RECAPITULATIF.map((nom) => [nom, acces.lignes(etat, nom)]));
    const lues = {};
    for (const nom of RECAPITULATIF) lues[nom] = [...(await socle.lectureAu(ctx, nom, jour)).toutes().values()];
    return lues;
  }

  /**
   * Où en est la famille à une date : le cycle, les postes, les membres, les projets, le patrimoine et ce qui presse.
   * `perimetre` : tout le foyer, `hors_projets`, ou `sans:<projet>`. `cycle` : un autre cycle que celui du jour.
   */
  async function recapitulatif(ctx, query) {
    const vue = vues.ouvrir(ctx);
    exigerDetail(vue);
    const { etat } = vue;
    const jour = date('jour', query.get('jour')) ?? today();
    const perimetre = query.get('perimetre') || 'tout';
    const l = await lignesAu(ctx, etat, jour);
    const base = query.get('cycle') ? l.partageCycles.find((c) => c.cle === query.get('cycle') && c.perimetre === 'tout') : l.partageCycles.find((c) => c.perimetre === 'tout' && c.debut <= jour && jour <= c.fin);
    if (!base) fail('VALIDATION', 'Cette date est hors de la période suivie par le foyer.', { field: 'jour' });
    const synthese = l.partageCycles.find((c) => c.cle === base.cle && c.perimetre === perimetre);
    if (!synthese) fail('VALIDATION', 'Ce périmètre n’existe pas.', { field: 'perimetre' });
    const dansLePerimetre = (e) => perimetre === 'tout' || (perimetre === 'hors_projets' ? !e.projetId : e.projetId !== synthese.projetId);
    const faits = l.partageEcheances.filter((e) => e.cycle === base.cle && !e.prive && dansLePerimetre(e));
    const nommer = (e) => ({ ...lier(etat, e), payeur: nomDe(etat, e.payeurId), membre: nomDe(etat, e.membreId) });
    const depenses = faits.filter((e) => estDansGroupe('MQ_operations', 'nature', e.nature, 'depense'));
    return {
      jour, fige: jour !== today(), perimetre, synthese, cycles: vues.cyclesProposes(etat), projetsProposes: l.familleProjets.map((p) => ({ id: p.id, titre: om.get(etat, 'projet', p.id)?.titre ?? null })),
      postes: l.partagePostes.filter((p) => p.cycle === base.cle).sort((a, b) => a.ordre - b.ordre),
      principales: [...depenses].sort((a, b) => b.montantCents - a.montantCents).slice(0, 8).map(nommer),
      membres: l.partageMembres.filter((m) => m.cycle === base.cle).map((m) => ({ ...m, nom: nomDe(etat, m.membreId), depenses: depenses.filter((e) => e.payeurId === m.membreId && e.etat === 'regle').sort((a, b) => b.montantCents - a.montantCents).slice(0, 5).map(nommer) })).sort((a, b) => a.nom.localeCompare(b.nom)),
      equilibre: l.partageEquilibre.filter((e) => e.cycle === base.cle).map((e) => ({ ...e, de: nomDe(etat, e.deId), vers: nomDe(etat, e.versId) })),
      projets: l.familleProjets.filter((p) => p.id !== synthese.projetId && perimetre !== 'hors_projets').map((p) => ({
        ...p, titre: om.get(etat, 'projet', p.id)?.titre ?? null, statut: om.get(etat, 'projet', p.id)?.statut ?? null,
        votes: l.familleSujets.filter((s) => om.get(etat, 'sujet', s.id)?.projetId === p.id && estDansGroupe('FB_sujets', 'statut', om.get(etat, 'sujet', s.id).statut, 'ouvert')).map((s) => ({ id: s.id, titre: om.get(etat, 'sujet', s.id).titre, votants: s.votants, ontVote: s.ontVote, joursRestants: s.joursRestants })),
      })),
      patrimoine: l.famillePatrimoine.find((p) => p.id === base.cle) ?? null,
      objectifs: l.partageObjectifs.map((o) => ({ ...o, nom: epargne.objectif(etat, o.id)?.nom ?? null, cibleCents: epargne.objectif(etat, o.id)?.cibleCents ?? null, echeance: epargne.objectif(etat, o.id)?.echeance ?? null })),
      alertes: [...l.familleAlertes].sort((a, b) => a.priorite - b.priorite || parDate('date')(a, b)), mouvements: [...faits].sort(parDate('datePrevue')).map(nommer),
    };
  }

  // ---------- photos et bilans ----------

  const photosDe = (etat, ctx) => om.by(etat, 'photo', 'userId', ctx.userId).sort((a, b) => b.jour.localeCompare(a.jour) || b.createdAt.localeCompare(a.createdAt));
  const photoVue = (etat, p) => ({ id: p.id, type: p.type, titre: p.titre, jour: p.jour, cycleCle: p.cycleCle, cycleDebut: p.cycleDebut, cycleFin: p.cycleFin, resultatCents: p.resultatCents, note: p.note, auteur: nomDe(etat, p.auteurId), creeLe: p.createdAt });

  function photos(ctx) {
    const vue = vues.ouvrir(ctx);
    exigerDetail(vue);
    return { photos: photosDe(vue.etat, ctx).map((p) => photoVue(vue.etat, p)) };
  }

  /** Deux photos côte à côte, ligne par ligne, avec le sens de l'évolution ; aucun montant n'est recalculé. */
  function comparer(ctx, query) {
    const vue = vues.ouvrir(ctx);
    exigerDetail(vue);
    const [a, b] = ['a', 'b'].map((cote) => om.owned(vue.etat, 'photo', query.get(cote), ctx.userId));
    const [la, lb] = [photosTenues.lignesDe(vue.etat, a.id), photosTenues.lignesDe(vue.etat, b.id)];
    const cles = [...new Set([...lb, ...la].map((l) => `${l.bloc}|${l.cle}`))];
    const trouver = (lignes, cle) => lignes.find((l) => `${l.bloc}|${l.cle}` === cle) ?? null;
    return { a: photoVue(vue.etat, a), b: photoVue(vue.etat, b), lignes: cles.map((cle) => comparaison(trouver(la, cle), trouver(lb, cle))) };
  }
  function comparaison(avant, apres) {
    const [x, y] = [avant?.regleCents ?? avant?.soldeCents ?? null, apres?.regleCents ?? apres?.soldeCents ?? null];
    const { bloc, cle, libelle } = apres ?? avant;
    return { bloc, cle, libelle, avantCents: x, apresCents: y, tendance: x === null || y === null || x === y ? 'stable' : y > x ? 'hausse' : 'baisse' };
  }

  /** Bilan de chaque cycle : ses lignes figées s'il est clos, celles de la base tant qu'il est ouvert. */
  function bilans(ctx) {
    const vue = vues.ouvrir(ctx);
    exigerDetail(vue);
    const { etat } = vue;
    const clotures = new Map(photosDe(etat, ctx).filter(photosTenues.estCloture).map((p) => [p.cycleCle, p]));
    const lus = acces.cycles(etat).filter((c) => c.phase !== 'futur').sort(parDate('debut')).reverse();
    return {
      cycles: lus.map((c) => {
        const photo = clotures.get(c.cle);
        const figees = photo ? photosTenues.lignesDe(etat, photo.id) : null;
        const fige = (bloc) => figees?.find((l) => l.bloc === bloc && l.cle === 'tout')?.regleCents;
        return {
          cle: c.cle, annee: c.debut.slice(0, 4), debut: c.debut, fin: c.fin, phase: c.phase, clos: c.clos, photoId: photo?.id ?? null, revenusCents: fige('revenus') ?? c.revenusRecusCents, depensesCents: fige('depenses') ?? c.depensesRegleesCents,
          projetsCents: fige('projets_cycle') ?? c.projetsReglesCents, soldeCents: photo?.resultatCents ?? c.soldeRealiseCents, note: photo?.note ?? null,
        };
      }),
      annees: acces.lignes(etat, 'partageAnnees').sort((a, b) => b.id.localeCompare(a.id)),
    };
  }

  // ---------- clôture ----------

  /** Le cycle à clôturer (le plus ancien encore ouvert et terminé) et ce qui reste à faire avant de valider. */
  function cloture(ctx, query) {
    const vue = vues.ouvrir(ctx);
    exigerDetail(vue);
    const { etat } = vue;
    const aFermer = acces.cycles(etat).filter((c) => c.phase === 'passe' && !c.clos).sort(parDate('debut'));
    const cycle = query.get('cycle') ? vues.choisirCycle(etat, query) : aFermer[0] ?? acces.cycleCourant(etat);
    const ouverts = clotures.resteOuvert(etat, cycle.cle).map((e) => e.id);
    return {
      cycle, aFermer: aFermer.map(({ cle, debut, fin }) => ({ cle, debut, fin })), points: vues.echeances(vue, (e) => ouverts.includes(e.id)), postes: vues.postesDuCycle(etat, cycle.cle).filter((p) => p.depassementCents > 0), membres: vues.comptesDesMembres(etat, cycle.cle, vue),
      equilibre: vues.equilibre(etat, cycle.cle), pret: cycle.phase === 'passe' && !cycle.clos && !ouverts.length && aFermer[0]?.cle === cycle.cle, resultatCents: cycle.soldeRealiseCents,
      patrimoine: acces.lignes(etat, 'famillePatrimoine').find((p) => p.courant) ?? null,
    };
  }

  // ---------- patrimoine et calendrier ----------

  function patrimoine(ctx) {
    const vue = vues.ouvrir(ctx);
    exigerDetail(vue);
    const { etat } = vue;
    const lignes = acces.lignes(etat, 'famillePatrimoine').sort((a, b) => a.id.localeCompare(b.id));
    return {
      courant: lignes.find((p) => p.courant) ?? null, historique: lignes,
      ecritures: epargne.ecritures(etat, ctx).sort((a, b) => b.jour.localeCompare(a.jour) || b.createdAt.localeCompare(a.createdAt)).slice(0, 100)
        .map((e) => ({ id: e.id, origine: e.origine, libelle: e.libelle, montantCents: e.montantCents, jour: e.jour, objectifId: e.objectifId, objectif: e.objectifId ? epargne.objectif(etat, e.objectifId).nom : null, auteur: nomDe(etat, e.auteurId) })),
      objectifs: epargne.objectifs(etat, ctx).sort(parDate('echeance')).map((o) => ({
        id: o.id, revision: o.revision, nom: o.nom, cibleCents: o.cibleCents, echeance: o.echeance, statut: o.statut, projetId: o.projetId, projet: o.projetId ? om.get(etat, 'projet', o.projetId).titre : null, chiffres: acces.ligne(etat, 'partageObjectifs', o.id),
      })),
      projets: projets.lister(ctx).projets.map((p) => ({ id: p.id, titre: p.titre, restePatrimoineCents: p.chiffres.restePatrimoineCents, reglePatrimoineCents: p.chiffres.reglePatrimoineCents })),
    };
  }

  /** Ce qu'on peut faire d'un événement depuis le calendrier : s'il est déjà fait, qui paie, et la version de l'objet qu'un geste modifierait. */
  function suiteDe(etat, e) {
    if (estUnFlux(e)) {
      const { mouvementId, payeurId } = acces.ligne(etat, 'partageEcheances', e.cibleId);
      return { fait: e.etat === 'regle', payeurId, revision: mouvementId ? acces.mouvement(etat, mouvementId).revision : null };
    }
    if (e.type === 'vote') return { fait: !estDansGroupe('FB_sujets', 'statut', e.etat, 'ouvert'), payeurId: null, revision: om.get(etat, 'sujet', e.cibleId).revision };
    if (LISTES_ETATS.familleTypeJalon.includes(e.type)) return { fait: estDansGroupe('FB_jalons', 'statut', e.etat, 'fait'), payeurId: null, revision: om.get(etat, 'jalon', e.cibleId).revision };
    return { fait: e.etat === 'clos', payeurId: null, revision: null };
  }

  function calendrier(ctx, query) {
    const vue = vues.ouvrir(ctx);
    const debut = date('debut', query.get('debut'), { required: true });
    const fin = date('fin', query.get('fin'), { required: true });
    const visible = (e) => (e.prive ? e.membreId === vue.membre.id : e.projetId ? projets.accessible(vue, e.projetId) : vue.tout || e.type === 'fin_cycle' || e.membreId === vue.membre.id);
    const evenements = acces.lignes(vue.etat, 'familleCalendrier').filter((e) => debut <= e.date && e.date <= fin && visible(e)).sort((a, b) => a.date.localeCompare(b.date) || ordreDansLeJour(a) - ordreDansLeJour(b) || a.id.localeCompare(b.id));
    // Un total recouvre la période lue dès qu'un de ses jours s'y trouve ; il se lit avec le budget complet.
    const periodes = vue.tout ? acces.lignes(vue.etat, 'famillePeriodes').filter((p) => p.debut <= fin && debut <= p.fin).sort(parDate('debut')) : [];
    return { debut, fin, aujourdhui: today(), periodes, evenements: evenements.map((e) => {
      const projet = e.projetId ? om.get(vue.etat, 'projet', e.projetId) : null;
      return { ...e, ...suiteDe(vue.etat, e), montantCents: e.type === 'fin_cycle' && !vue.tout ? null : e.montantCents, membre: nomDe(vue.etat, e.membreId), projet: projet?.titre ?? null, gabarit: projet?.gabarit ?? null };
    }) };
  }

  return { recapitulatif, photos, comparer, bilans, cloture, patrimoine, calendrier };
}
