// Les cycles du foyer une fois vécus : la clôture guidée, le bilan de chaque cycle et de chaque année, les photos et leur
// comparaison. Un cycle clos se lit dans la photo de sa clôture ; les autres, dans les lignes que la base vient de calculer.
import { fail } from '../../../../m_moteur/api/m_errors.mjs';
import { calcul } from '../../../../m_moteur/api/m_settings/m_calculations.mjs';
import { estDansGroupe } from '../../../../shared/produit/etats.mjs';
import { exigerDetail } from './vues-suivi.mjs';
import { cloturesActives } from './parametres.mjs';

const MIEUX = 'mieux';
const MOINS_BIEN = 'moins_bien';
/** Ce que vaut une hausse selon ce qu'on compare. Ce qui n'est pas ici (un membre, un projet) n'est ni mieux ni moins bien. */
const HAUSSE = Object.freeze({ revenus: MIEUX, solde: MIEUX, patrimoine: MIEUX, epargne: MIEUX, objectif: MIEUX, depenses: MOINS_BIEN, equilibre: MOINS_BIEN });

const estDepense = (e) => estDansGroupe('MQ_operations', 'nature', e.nature, 'depense');
const parMontant = (a, b) => b.montantCents - a.montantCents;

/** Écart pur entre deux lignes de photos déjà extraites (formule administrée `famille.ecart`). */
function comparerValeursPhoto(avant, apres) {
  const [x, y] = [avant, apres].map((l) => l?.regleCents ?? l?.soldeCents ?? null);
  const tendance = x === null || y === null || x === y ? 'stable' : y > x ? 'hausse' : 'baisse';
  const ecartCents = x === null || y === null ? null : calcul('famille.ecart', { avant: x, apres: y });
  return { x, y, tendance, ecartCents };
}

export function createVuesCycles(socle, { acces, vues, photos: photosTenues, clotures, epargne }) {
  const { om } = socle;
  const { nomDe, parDate } = vues;

  // ---------- photos ----------

  const photosDe = (etat, ctx) => om.by(etat, 'photo', 'userId', ctx.userId).sort((a, b) => b.jour.localeCompare(a.jour) || b.createdAt.localeCompare(a.createdAt));
  const photoVue = (etat, p) => ({
    id: p.id, type: p.type, titre: p.titre, jour: p.jour, cycleCle: p.cycleCle, cycleDebut: p.cycleDebut, cycleFin: p.cycleFin, resultatCents: p.resultatCents, note: p.note, auteurId: p.auteurId, auteur: nomDe(etat, p.auteurId), creeLe: p.createdAt,
  });
  /** La photo que chaque cycle clos a laissée, par cycle. */
  const photosDeCloture = (etat, ctx) => new Map(photosDe(etat, ctx).filter(photosTenues.estCloture).map((p) => [p.cycleCle, p]));

  function photos(ctx) {
    const vue = vues.ouvrir(ctx);
    exigerDetail(vue);
    return { photos: photosDe(vue.etat, ctx).map((p) => photoVue(vue.etat, p)) };
  }

  /** Deux photos côte à côte, ligne par ligne : l'écart, et s'il va dans le bon sens. */
  function comparer(ctx, query) {
    const vue = vues.ouvrir(ctx);
    exigerDetail(vue);
    const { etat } = vue;
    const [a, b] = ['a', 'b'].map((cote) => om.owned(etat, 'photo', query.get(cote), ctx.userId));
    const [la, lb] = [photosTenues.lignesDe(etat, a.id), photosTenues.lignesDe(etat, b.id)];
    const cles = [...new Set([...lb, ...la].filter((l) => l.bloc !== 'objectif_cycle').map((l) => `${l.bloc}|${l.cle}`))];
    const trouver = (lignes, cle) => lignes.find((l) => `${l.bloc}|${l.cle}` === cle) ?? null;
    return { a: photoVue(etat, a), b: photoVue(etat, b), lignes: cles.map((cle) => comparaison(etat, trouver(la, cle), trouver(lb, cle))) };
  }
  function comparaison(etat, avant, apres) {
    const { x, y, tendance, ecartCents } = comparerValeursPhoto(avant, apres);
    const { bloc, cle, libelle } = apres ?? avant;
    return { bloc, cle, libelle, avantCents: x, apresCents: y, tendance, ecartCents, sens: sensDe(etat, bloc, cle, tendance) };
  }
  /** Une évolution est-elle bonne pour la famille ? Pour un poste, dépenser moins est mieux, gagner plus aussi. */
  function sensDe(etat, bloc, cle, tendance) {
    if (tendance === 'stable') return 'egal';
    const poste = bloc === 'poste' ? acces.poste(etat, cle) : null;
    const hausse = bloc === 'poste' ? (poste?.sens === 'recette' ? MIEUX : MOINS_BIEN) : HAUSSE[bloc];
    if (!hausse) return 'neutre';
    return tendance === 'hausse' ? hausse : hausse === MIEUX ? MOINS_BIEN : MIEUX;
  }

  // ---------- ce qu'un cycle a mis de côté ----------

  /** L'épargne visée d'un cycle et ce qu'il a mis de côté : figées à sa clôture, celles de la base tant qu'il est ouvert. */
  function viseeDuCycle(etat, cle, figees) {
    const effort = figees ? null : acces.ligne(etat, 'familleEfforts', cle);
    if (effort) return { viseeCents: effort.viseeCents, placeCents: effort.placeCents, manqueCents: effort.manqueCents, miseDeCoteCents: acces.ligne(etat, 'familleCycles', cle).miseDeCoteCents, tenu: effort.tenu };
    const l = figees?.find((x) => x.bloc === 'epargne');
    return l ? { viseeCents: l.prevuCents, placeCents: l.engageCents, manqueCents: l.soldeCents, miseDeCoteCents: l.regleCents, tenu: l.soldeCents === 0 } : null;
  }
  /** Ce que chaque objectif demandait dans un cycle, et ce qui y a été placé. */
  function objectifsDuCycle(etat, cle, figees) {
    const nommer = (id, libelle) => {
      const o = epargne.objectif(etat, id);
      return { id, nom: o?.nom ?? libelle, echeance: o?.echeance ?? null, gabarit: o?.projetId ? om.get(etat, 'projet', o.projetId)?.gabarit ?? null : null };
    };
    if (figees) return figees.filter((l) => l.bloc === 'objectif_cycle').map((l) => ({ ...nommer(l.cle, l.libelle), viseeCents: l.prevuCents, placeCents: l.regleCents, manqueCents: l.soldeCents, tenu: l.soldeCents === 0 }));
    return acces.lignes(etat, 'familleEfforts').filter((e) => e.cycle === cle && e.objectifId)
      .map((e) => ({ ...nommer(e.objectifId, null), viseeCents: e.viseeCents, placeCents: e.placeCents, manqueCents: e.manqueCents, tenu: e.tenu })).sort(parDate('echeance'));
  }

  /** Les cycles terminés qui attendent leur clôture, le plus ancien d'abord ; aucun si l'application n'en tient pas. */
  const cyclesAFermer = (etat) => (cloturesActives(socle, etat) ? acces.cycles(etat).filter((c) => c.phase === 'passe' && !c.clos).sort(parDate('debut')) : []);
  /** Le prochain cycle à clore, avec les points qu'il lui reste à régler. */
  function aClore(etat) {
    const [c] = cyclesAFermer(etat);
    return c ? { cle: c.cle, debut: c.debut, fin: c.fin, soldeRealiseCents: c.soldeRealiseCents, restants: acces.ligne(etat, 'familleCycles', c.cle).restants } : null;
  }

  // ---------- bilans ----------

  /** Bilan de chaque cycle : ses lignes figées s'il est clos, celles de la base tant qu'il est ouvert. */
  function bilanDuCycle(etat, c, photo, figees) {
    const fige = (bloc) => figees?.find((l) => l.bloc === bloc && l.cle === 'tout')?.regleCents;
    return {
      cle: c.cle, annee: c.debut.slice(0, 4), debut: c.debut, fin: c.fin, phase: c.phase, clos: c.clos, photoId: photo?.id ?? null, revenusCents: fige('revenus') ?? c.revenusRecusCents, depensesCents: fige('depenses') ?? c.depensesRegleesCents,
      projetsCents: fige('projets_cycle') ?? c.projetsReglesCents, soldeCents: photo?.resultatCents ?? c.soldeRealiseCents, note: photo?.note ?? null,
      auteurId: photo?.auteurId ?? null, auteur: photo ? nomDe(etat, photo.auteurId) : null, closLe: photo?.createdAt ?? null, suivi: acces.ligne(etat, 'familleCycles', c.cle), visee: viseeDuCycle(etat, c.cle, figees),
    };
  }

  /** Un poste du cycle : ce que la photo a figé s'il est clos. */
  function postesDuBilan(etat, c, figees) {
    const lus = figees ? figees.filter((l) => l.bloc === 'poste').map((l) => ({ posteId: l.cle === 'sans-poste' ? null : l.cle, nom: l.libelle, regleCents: l.regleCents, plafondCents: l.plafondCents, margeCents: l.soldeCents }))
      : vues.postesDuCycle(etat, c.cle).map(({ posteId, nom, regleCents, plafondCents, margeCents }) => ({ posteId, nom, regleCents, plafondCents, margeCents }));
    return lus.filter((p) => p.regleCents).map((p) => ({ ...p, sens: (p.posteId && acces.poste(etat, p.posteId)?.sens) || 'depense' })).sort((a, b) => b.regleCents - a.regleCents);
  }

  /** Le cycle ouvert à droite de la liste : de quoi il est fait, et ce que la famille y a fait ensemble. */
  function detailDuCycle(etat, ctx, c, figees) {
    const lignes = acces.lignes(etat, 'familleRepartition').filter((r) => r.cycle === c.cle).sort(parMontant);
    const dedans = (jour) => !!jour && c.debut <= jour && jour <= c.fin;
    const projetDe = (id) => { const p = id ? om.get(etat, 'projet', id) : null; return { projetId: p?.id ?? null, projet: p?.titre ?? null, gabarit: p?.gabarit ?? null }; };
    return {
      cle: c.cle,
      natures: lignes.filter((r) => r.sorte === 'nature').map(({ cle, montantCents, partDesDepenses, precedentCents, ecartCents }) => ({ cle, montantCents, partDesDepenses, precedentCents, ecartCents })),
      postes: postesDuBilan(etat, c, figees),
      projets: lignes.filter((r) => r.sorte === 'projet').map((r) => ({ ...projetDe(r.cle), montantCents: r.montantCents, regleCycleCents: r.regleCycleCents, reglePatrimoineCents: r.reglePatrimoineCents, regleCagnotteCents: r.regleCagnotteCents })),
      objectifs: objectifsDuCycle(etat, c.cle, figees),
      taches: om.by(etat, 'jalon', 'userId', ctx.userId).filter((j) => estDansGroupe('FB_jalons', 'statut', j.statut, 'fait') && dedans(j.jour)).sort(parDate('jour')).map((j) => ({ id: j.id, titre: j.titre, jour: j.jour, membreId: j.responsableId, membre: nomDe(etat, j.responsableId), ...projetDe(j.projetId) })),
      votes: om.by(etat, 'sujet', 'userId', ctx.userId).filter((s) => dedans(s.closLe)).sort(parDate('closLe')).map((s) => ({ id: s.id, titre: s.titre, conclusion: s.conclusion, closLe: s.closLe, statut: s.statut, ...projetDe(s.projetId) })),
    };
  }

  /** Tous les bilans, et le détail d'un cycle : celui qu'on demande, sinon le dernier terminé. */
  function bilans(ctx, query) {
    const vue = vues.ouvrir(ctx);
    exigerDetail(vue);
    const { etat } = vue;
    const closes = photosDeCloture(etat, ctx);
    const figeesDe = (c) => (closes.has(c.cle) ? photosTenues.lignesDe(etat, closes.get(c.cle).id) : null);
    const lus = acces.cycles(etat).filter((c) => c.phase !== 'futur').sort(parDate('debut')).reverse();
    const demande = query?.get('cycle');
    const choisi = demande ? lus.find((c) => c.cle === demande) : lus.find((c) => c.phase === 'passe') ?? lus[0];
    if (!choisi) fail('NOT_FOUND', 'Ce cycle n’existe pas.', { cycle: demande });
    return {
      cycles: lus.map((c) => bilanDuCycle(etat, c, closes.get(c.cle), figeesDe(c))),
      annees: acces.lignes(etat, 'partageAnnees').sort((a, b) => b.id.localeCompare(a.id)).map((a) => ({ ...a, ...acces.ligne(etat, 'familleAnnees', a.id) })),
      detail: detailDuCycle(etat, ctx, choisi, figeesDe(choisi)), aClore: aClore(etat),
    };
  }

  // ---------- clôture ----------

  /** Ce qu'il vaut mieux relire avant de clore : les dépenses sans poste, les plafonds dépassés, les saisies en double. */
  function verificationsDe(vue, cycle, depasses) {
    if (cycle.clos) return [];
    const depenses = vues.echeances(vue, (e) => e.cycle === cycle.cle && !e.prive && estDepense(e));
    const signature = (e) => [e.libelle.trim().toLocaleLowerCase('fr'), e.montantCents, e.datePrevue].join('|');
    const premieres = new Map([...depenses].reverse().map((e) => [signature(e), e.id]));
    const doubles = new Map(depenses.filter((e) => premieres.get(signature(e)) !== e.id).map((e) => [signature(e), e]));
    return [
      { cle: 'sans_poste', lignes: depenses.filter((e) => !e.posteId && !e.projetId).map((e) => ({ id: e.id, libelle: e.libelle, montantCents: e.montantCents, date: e.datePrevue })) },
      { cle: 'plafond', lignes: depasses.map((p) => ({ id: p.posteId, libelle: p.nom, montantCents: p.depassementCents, date: null })) },
      { cle: 'doublon', lignes: [...doubles.values()].map((e) => ({ id: e.id, libelle: e.libelle, montantCents: e.montantCents, date: e.datePrevue })) },
    ].filter((v) => v.lignes.length);
  }

  /**
   * Les cinq étapes, dans l'ordre. « À faire » empêche de clore ; « à surveiller » est un conseil : ce qui n'est pas rendu ni mis
   * de côté se retrouve au cycle suivant. Un cycle clos n'a plus rien à faire.
   */
  function etapesDe({ cycle, pret, verifications, restants, equilibre, objectifs }) {
    const etape = (cle, nombre, etat) => (cycle.clos || !nombre ? { cle, etat: 'a_jour', nombre: 0 } : { cle, etat, nombre });
    return [
      etape('verifier', verifications.flatMap((v) => v.lignes).length, 'a_surveiller'),
      etape('regler', restants, 'a_faire'),
      etape('partager', equilibre.length, 'a_surveiller'),
      etape('epargner', objectifs.filter((o) => !o.tenu).length, 'a_surveiller'),
      { cle: 'clore', etat: cycle.clos ? 'a_jour' : pret ? 'a_faire' : cycle.phase === 'passe' ? 'en_attente' : 'a_venir', nombre: 0 },
    ];
  }

  /** Le cycle à clôturer (le plus ancien encore ouvert et terminé) et ce qui reste à faire avant de valider. */
  function cloture(ctx, query) {
    const vue = vues.ouvrir(ctx);
    exigerDetail(vue);
    const { etat } = vue;
    const aFermer = cyclesAFermer(etat);
    const cycle = query.get('cycle') ? vues.choisirCycle(etat, query) : aFermer[0] ?? acces.cycleCourant(etat);
    const ouverts = new Set(clotures.resteOuvert(etat, cycle.cle).map((e) => e.id));
    const pret = cycle.phase === 'passe' && !cycle.clos && !ouverts.size && aFermer[0]?.cle === cycle.cle;
    const photo = photosDeCloture(etat, ctx).get(cycle.cle);
    const figees = photo ? photosTenues.lignesDe(etat, photo.id) : null;
    const postes = vues.postesDuCycle(etat, cycle.cle).filter((p) => p.depassementCents > 0);
    const [equilibre, objectifs, verifications] = [vues.equilibre(etat, cycle.cle), objectifsDuCycle(etat, cycle.cle, figees), verificationsDe(vue, cycle, postes)];
    const suivant = acces.cycles(etat).filter((c) => c.debut > cycle.debut).sort(parDate('debut'))[0] ?? null;
    return {
      cycle, aFermer: aFermer.map(({ cle, debut, fin }) => ({ cle, debut, fin })), points: vues.echeances(vue, (e) => ouverts.has(e.id)), postes, membres: vues.comptesDesMembres(etat, cycle.cle, vue),
      equilibre, pret, resultatCents: cycle.soldeRealiseCents, patrimoine: acces.lignes(etat, 'famillePatrimoine').find((p) => p.courant) ?? null,
      cycles: vues.cyclesProposes(etat), suivi: acces.ligne(etat, 'familleCycles', cycle.cle), visee: viseeDuCycle(etat, cycle.cle, figees), objectifs, verifications,
      etapes: etapesDe({ cycle, pret, verifications, restants: ouverts.size, equilibre, objectifs }), horsProjets: acces.ligne(etat, 'partageCycles', `${cycle.cle}|hors_projets`), suivant, photo: photo ? photoVue(etat, photo) : null,
    };
  }

  return { aClore, photos, comparer, bilans, cloture };
}
