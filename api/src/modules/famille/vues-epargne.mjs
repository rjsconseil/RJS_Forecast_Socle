// L'épargne du foyer et ses objectifs, pour les pages Patrimoine et Objectifs ; et ce qu'un geste changerait, montré avant de
// l'écrire. Les chiffres viennent de la base : ici, on les réunit et on les nomme.
import { fail } from '../../../../m_moteur/api/m_errors.mjs';
import { anneeDe, moisDe, today } from '../../../../m_moteur/api/m_clock.mjs';
import { calcul } from '../../../../m_moteur/api/m_settings/m_calculations.mjs';
import { booleen, date, money, oneOf } from '../../../../m_moteur/api/m_validation.mjs';
import { ETATS, estDansGroupe } from '../../../../shared/produit/etats.mjs';
import { exigerDetail } from './vues-suivi.mjs';

const ORIGINE = ETATS.partageOrigine;
const oppose = (montantCents) => -montantCents;

/** Simulation pure d'un objectif d'épargne (formules administrées `famille.*`, sans accès aux données). */
function simulerObjectif({ cibleCents, placeCents, echeance, jour, effortPresentCents, effortExistantCents, habitudeCents }) {
  const resteCents = calcul('famille.manqueParCycle', { effort: cibleCents, rythme: placeCents });
  const cyclesAvantLaDate = echeance && echeance >= jour
    ? calcul('famille.cyclesAvantLaDate', { anneeVisee: anneeDe(echeance), moisVise: moisDe(echeance), annee: anneeDe(jour), mois: moisDe(jour) })
    : null;
  const parCycleCents = cyclesAvantLaDate ? calcul('famille.effortDuCycle', { reste: resteCents, cycles: cyclesAvantLaDate }) : null;
  return {
    cibleCents, placeCents, resteCents, cyclesAvantLaDate, parCycleCents, passee: !!echeance && echeance < jour,
    effortPresentCents,
    effortTotalCents: calcul('famille.effortTotal', { total: effortPresentCents, present: effortExistantCents, voulu: parCycleCents ?? 0 }),
    habitudeCents,
    cyclesAuRythme: calcul('famille.cyclesPourFinir', { reste: resteCents, rythme: habitudeCents ?? 0 }),
  };
}

export function createVuesEpargne(socle, { droits, acces, vues, projets, epargne, cycles }) {
  const { om } = socle;
  const { nomDe, parDate } = vues;
  const plusRecent = (a, b) => b.jour.localeCompare(a.jour) || b.creeLe.localeCompare(a.creeLe) || b.id.localeCompare(a.id);

  // ---------- les mouvements de l'épargne ----------

  /**
   * Placer une somme déjà dans l'épargne écrit une sortie et une entrée au même instant. Les deux n'en font qu'un à lire :
   * on rend la sortie jumelle de chaque placement, pour ne garder que lui.
   */
  function sortiesJumelles(ecritures) {
    const cle = (e, montantCents) => [e.createdAt, e.jour, e.auteurId, montantCents].join('|');
    const placements = new Set(ecritures.filter((e) => e.objectifId && e.montantCents > 0).map((e) => cle(e, oppose(e.montantCents))));
    return new Map(ecritures.filter((e) => !e.objectifId && e.origine === ORIGINE.retrait && placements.has(cle(e, e.montantCents))).map((e) => [cle(e, e.montantCents), e.id]));
  }

  /** Ce qui entre dans l'épargne, ce qui en sort, ce qui se place sur un objectif et ce que les projets y ont pris. */
  function mouvementsDeLEpargne(vue, ctx) {
    const { etat } = vue;
    const ecritures = epargne.ecritures(etat, ctx);
    const jumelles = sortiesJumelles(ecritures);
    const cachees = new Set(jumelles.values());
    const estPlace = (e) => e.objectifId && jumelles.has([e.createdAt, e.jour, e.auteurId, oppose(e.montantCents)].join('|'));
    const ecrites = ecritures.filter((e) => !cachees.has(e.id)).map((e) => {
      const place = estPlace(e);
      return {
        id: e.id, sorte: place ? 'place' : e.origine, sens: place ? 'interne' : e.montantCents < 0 ? 'sortie' : 'entree', libelle: e.libelle, montantCents: e.montantCents, jour: e.jour, creeLe: e.createdAt,
        objectifId: e.objectifId, objectif: e.objectifId ? epargne.objectif(etat, e.objectifId).nom : null, projetId: null, projet: null, membreId: e.auteurId, membre: nomDe(etat, e.auteurId),
      };
    });
    const payes = vues.echeances(vue, (e) => e.etat === 'regle' && !e.prive && estDansGroupe('MQ_operations', 'fundingSource', e.source, 'patrimoine') && estDansGroupe('MQ_operations', 'nature', e.nature, 'depense'))
      .map((e) => ({
        id: e.id, sorte: 'projet', sens: 'sortie', libelle: e.libelle, montantCents: oppose(e.montantCents), jour: e.datePaiement ?? e.datePrevue, creeLe: '', objectifId: null, objectif: null,
        projetId: e.projetId, projet: e.projetTitre, membreId: e.payeurId, membre: e.payeur,
      }));
    return [...ecrites, ...payes].sort(plusRecent).slice(0, 200).map(({ creeLe: _creeLe, ...m }) => m);
  }

  // ---------- les objectifs ----------

  /** Un objectif, où il en est, ce qu'il demande dans le cycle en cours, et ce que changeraient quelques euros de plus. */
  function objectifVu({ etat }, o, cycle) {
    const projet = o.projetId ? om.get(etat, 'projet', o.projetId) : null;
    return {
      id: o.id, revision: o.revision, nom: o.nom, cibleCents: o.cibleCents, echeance: o.echeance, statut: o.statut, projetId: o.projetId, projet: projet?.titre ?? null, gabarit: projet?.gabarit ?? null,
      chiffres: acces.ligne(etat, 'partageObjectifs', o.id), suivi: acces.ligne(etat, 'familleObjectifs', o.id), cyclePresent: acces.ligne(etat, 'familleEfforts', `${cycle.cle}|${o.id}`),
      essais: acces.lignes(etat, 'familleEssais').filter((e) => e.objectifId === o.id).sort((a, b) => a.plusCents - b.plusCents),
    };
  }

  // ---------- les pages Patrimoine et Objectifs ----------

  function patrimoine(ctx) {
    const vue = vues.ouvrir(ctx);
    exigerDetail(vue);
    const { etat } = vue;
    const cycle = acces.cycleCourant(etat);
    const parCycle = new Map(acces.cycles(etat).map((c) => [c.cle, c]));
    const lignes = acces.lignes(etat, 'famillePatrimoine').sort((a, b) => a.id.localeCompare(b.id));
    return {
      cycle, suivi: acces.ligne(etat, 'familleCycles', cycle.cle), aClore: cycles.aClore(etat), courant: lignes.find((p) => p.courant) ?? null,
      historique: lignes.map((l) => {
        const [c, suivi] = [parCycle.get(l.id), acces.ligne(etat, 'familleCycles', l.id)];
        return { ...l, debut: c?.debut ?? null, fin: c?.fin ?? null, clos: c?.clos ?? false, hauteur: suivi?.hauteur ?? 0, meilleur: suivi?.meilleur ?? false, miseDeCoteCents: suivi?.miseDeCoteCents ?? null };
      }),
      ecritures: epargne.ecritures(etat, ctx).sort((a, b) => b.jour.localeCompare(a.jour) || b.createdAt.localeCompare(a.createdAt)).slice(0, 100)
        .map((e) => ({ id: e.id, origine: e.origine, libelle: e.libelle, montantCents: e.montantCents, jour: e.jour, objectifId: e.objectifId, objectif: e.objectifId ? epargne.objectif(etat, e.objectifId).nom : null, auteur: nomDe(etat, e.auteurId) })),
      mouvements: mouvementsDeLEpargne(vue, ctx),
      visees: acces.ligne(etat, 'familleVisees', 'objectifs'), effort: acces.ligne(etat, 'familleEfforts', cycle.cle),
      objectifs: epargne.objectifs(etat, ctx).sort(parDate('echeance')).map((o) => objectifVu(vue, o, cycle)),
      projets: projets.lister(ctx).projets.map((p) => ({ id: p.id, titre: p.titre, gabarit: p.gabarit, statut: p.statut, restePatrimoineCents: p.chiffres.restePatrimoineCents, reglePatrimoineCents: p.chiffres.reglePatrimoineCents })),
      actifsActifs: epargne.actifsActifs(etat),
      detailActifs: epargne.detailActifs(etat, ctx),
    };
  }

  // ---------- avant de valider ----------

  /** L'objectif du foyer que désigne une saisie, ou `null` quand elle n'en donne pas. */
  function objectifChoisi(etat, ctx, id) {
    if (!id) return null;
    return epargne.objectifs(etat, ctx).find((o) => o.id === id) ?? fail('NOT_FOUND', 'Cet objectif n’existe pas ou plus.', { field: 'objectifId', id });
  }

  /** Les lignes qu'écrirait un mouvement d'épargne : une seule, ou deux quand la somme est prise sur l'épargne déjà là. */
  function lignesDuMouvement(etat, ctx, input, auteur) {
    const origine = oneOf('origine', input.origine, [ORIGINE.depart, ORIGINE.apport, ORIGINE.retrait], ORIGINE.apport);
    const montantCents = money('montant', input.montant, { positive: true });
    const jour = date('jour', input.jour) ?? today();
    acces.cycleOuvert(etat, jour, 'jour');
    const objectifId = objectifChoisi(etat, ctx, input.objectifId)?.id ?? null;
    const commun = { auteur, jour, libelle: 'Aperçu', objectifId };
    const ligne = { ...commun, origine, montantCents: origine === ORIGINE.retrait ? oppose(montantCents) : montantCents };
    return booleen('depuisLeStock', input.depuisLeStock) ? [{ ...commun, origine: ORIGINE.retrait, montantCents: oppose(montantCents), objectifId: null }, ligne] : [ligne];
  }

  /**
   * Ce que changerait un mouvement d'épargne : le total, la part libre et l'objectif, avant et après. Les lignes sont écrites
   * puis annulées, et la base calcule les deux états. `possible` : la même règle qu'à l'écriture.
   */
  async function apercevoirMouvement(ctx, input) {
    const avant = socle.stateOf(ctx);
    const auteur = droits.exiger(avant, ctx, 'gerer');
    const lignes = lignesDuMouvement(avant, ctx, input, auteur);
    const [{ objectifId }] = lignes.slice(-1);
    const { base: avantSim, draft } = await om.simulate(
      'familleApercevoirEpargne',
      ctx,
      input,
      (tx) => {
        for (const ligne of lignes) epargne.verser(tx, ctx, ligne);
        return {};
      },
      { noms: ['famillePatrimoine', 'partageObjectifs', 'familleObjectifs', 'familleEfforts', 'partageCycles'] },
    );
    const lire = (etat) => ({
      patrimoine: acces.lignes(etat, 'famillePatrimoine').find((p) => p.courant),
      objectif: objectifId ? { ...acces.ligne(etat, 'partageObjectifs', objectifId), suivi: acces.ligne(etat, 'familleObjectifs', objectifId), cyclePresent: acces.ligne(etat, 'familleEfforts', `${acces.cycleCourant(etat).cle}|${objectifId}`) } : null,
    });
    const apres = lire(draft);
    const refus = apres.patrimoine.stockCents < 0 ? 'epargne' : lignes.length > 1 && apres.patrimoine.libreCents < 0 ? 'libre' : apres.objectif?.placeCents < 0 ? 'objectif' : null;
    return { possible: !refus, refus, avant: lire(avantSim), apres };
  }

  /**
   * Le rythme que demanderait un objectif : ce qu'il reste à mettre, réparti sur les cycles d'ici sa date. On le montre à côté
   * de ce que les objectifs demandent déjà et de ce que la famille met de côté d'habitude.
   */
  function apercevoirObjectif(ctx, input) {
    const etat = socle.stateOf(ctx);
    droits.exiger(etat, ctx, 'gerer');
    const cibleCents = money('cible', input.cible, { positive: true });
    const echeance = date('echeance', input.echeance);
    const present = objectifChoisi(etat, ctx, input.objectifId);
    const chiffres = present ? acces.ligne(etat, 'partageObjectifs', present.id) : null;
    const visees = acces.ligne(etat, 'familleVisees', 'objectifs');
    const suivi = acces.ligne(etat, 'familleCycles', acces.cycleCourant(etat).cle);
    const placeCents = chiffres?.placeCents ?? 0;
    return simulerObjectif({
      cibleCents,
      placeCents,
      echeance,
      jour: today(),
      effortPresentCents: visees.effortMensuelCents,
      effortExistantCents: chiffres?.effortMensuelCents ?? 0,
      habitudeCents: suivi.epargneMoyenneCents,
    });
  }

  return { patrimoine, apercevoirMouvement, apercevoirObjectif };
}
