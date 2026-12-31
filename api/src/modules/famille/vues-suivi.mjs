// Écrans de suivi : le récapitulatif à une date, et le calendrier du foyer. Les cycles vécus sont dans vues-cycles.mjs,
// l'épargne dans vues-epargne.mjs.
import { fail } from '../../../../m_moteur/api/m_errors.mjs';
import { today } from '../../../../m_moteur/api/m_clock.mjs';
import { date } from '../../../../m_moteur/api/m_validation.mjs';
import { LISTES_ETATS, estDansGroupe } from '../../../../shared/produit/etats.mjs';
import { alertesEnVigueur } from './parametres.mjs';

const RECAPITULATIF = ['partageCycles', 'partagePostes', 'partageMembres', 'partageEquilibre', 'familleProjets', 'famillePatrimoine', 'partageObjectifs', 'familleAlertes', 'partageEcheances', 'familleSujets', 'familleRegroupements'];

/** Dans un même jour : la fin du cycle, les étapes des projets, l'argent, les objectifs, puis les votes. */
const ORDRE_DU_JOUR = Object.freeze({ fin_cycle: 0, objectif: 3, vote: 4 });
const estUnFlux = (e) => LISTES_ETATS.partageNature.includes(e.type);
const ordreDansLeJour = (e) => ORDRE_DU_JOUR[e.type] ?? (estUnFlux(e) ? 2 : 1);

/** Le détail des comptes se lit avec le budget complet. */
export function exigerDetail(vue) {
  if (!vue.tout) fail('FORBIDDEN', 'Les comptes détaillés du foyer ne te sont pas ouverts.');
}

export function createVuesSuivi(socle, { acces, vues, projets, epargne }) {
  const { om } = socle;
  const { nomDe, lier, parDate } = vues;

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
      alertes: alertesEnVigueur(socle, etat, [...l.familleAlertes]).sort((a, b) => a.priorite - b.priorite || parDate('date')(a, b)), mouvements: [...faits].sort(parDate('datePrevue')).map(nommer), repartitions: vues.repartir(etat, l.familleRegroupements, base.cle, perimetre),
    };
  }

  // ---------- calendrier ----------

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

  /** Ce qui tient à un projet se lit par qui peut l'ouvrir ; un mouvement, en plus, par qui voit le budget complet ou l'a pour soi. */
  function dansLeCalendrier(vue, e) {
    if (estUnFlux(e) && !vue.tout) return vues.visible(vue, acces.ligne(vue.etat, 'partageEcheances', e.cibleId));
    if (e.prive) return e.membreId === vue.membre.id;
    return e.projetId ? projets.accessible(vue, e.projetId) : vue.tout || e.type === 'fin_cycle' || e.membreId === vue.membre.id;
  }

  function calendrier(ctx, query) {
    const vue = vues.ouvrir(ctx);
    const debut = date('debut', query.get('debut'), { required: true });
    const fin = date('fin', query.get('fin'), { required: true });
    const evenements = acces.lignes(vue.etat, 'familleCalendrier').filter((e) => debut <= e.date && e.date <= fin && dansLeCalendrier(vue, e)).sort((a, b) => a.date.localeCompare(b.date) || ordreDansLeJour(a) - ordreDansLeJour(b) || a.id.localeCompare(b.id));
    // Un total recouvre la période lue dès qu'un de ses jours s'y trouve ; il se lit avec le budget complet.
    const periodes = vue.tout ? acces.lignes(vue.etat, 'famillePeriodes').filter((p) => p.debut <= fin && debut <= p.fin).sort(parDate('debut')) : [];
    return { debut, fin, aujourdhui: today(), periodes, evenements: evenements.map((e) => {
      const projet = e.projetId ? om.get(vue.etat, 'projet', e.projetId) : null;
      return { ...e, ...suiteDe(vue.etat, e), montantCents: vue.tout || estUnFlux(e) ? e.montantCents : null, membre: nomDe(vue.etat, e.membreId), projet: projet?.titre ?? null, gabarit: projet?.gabarit ?? null };
    }) };
  }

  return { recapitulatif, calendrier };
}
