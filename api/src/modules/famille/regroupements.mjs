// Les mouvements d'un cycle réunis comme on veut les lire : par jour, poste, personne ou projet. Ici on choisit des lignes, on les
// range et on les compte ; leurs sous-totaux viennent toujours de la base (`familleRegroupements`). Une dépense privée est à part,
// dans un groupe que seul son propriétaire reçoit.
import { oneOf } from '../../../../m_moteur/api/m_validation.mjs';
import { ETATS, estDansGroupe } from '../../../../shared/produit/etats.mjs';

const estDeNature = (e, groupe) => estDansGroupe('MQ_operations', 'nature', e.nature, groupe);
/** Un mouvement payé, ou reçu. */
export const estFait = (e) => e.etat === ETATS.partageStatutMouvement.regle;
const parJour = (a, b) => a.dateCompte.localeCompare(b.dateCompte) || a.id.localeCompare(b.id);
const comparerBool = (a, b) => (a === b ? 0 : a ? 1 : -1);
/** Dans un groupe : ce qui reste à faire, du plus proche au plus lointain, puis ce qui est fait, du plus récent au plus ancien. */
const dansLeGroupe = (a, b) => comparerBool(estFait(a), estFait(b)) || (estFait(a) ? parJour(b, a) : parJour(a, b));
/** Les jours à venir d'abord, puis les jours passés en remontant. */
const parDate = (jour) => (a, b) => comparerBool(a.cle < jour, b.cle < jour) || (a.cle < jour ? b.cle.localeCompare(a.cle) : a.cle.localeCompare(b.cle));
/** Le plus lourd d'abord ; ce qui n'a ni poste, ni projet, ni personne à la fin. */
const parPoids = (rang) => (a, b) => comparerBool(a.cle === null, b.cle === null) || Math.abs(b.chiffres?.soldeProjeteCents ?? 0) - Math.abs(a.chiffres?.soldeProjeteCents ?? 0) || rang(a) - rang(b);
const rangDuMembre = (membres, id) => { const rang = membres.findIndex((m) => m.id === id); return rang < 0 ? membres.length : rang; };
const parMembre = (membres) => (a, b) => rangDuMembre(membres, a.cle) - rangDuMembre(membres, b.cle);

/** La personne d'un mouvement : celle qui reçoit un revenu, sinon celle qui paie (`null` : le pot commun). */
export const personneDe = (e) => (estDeNature(e, 'revenu') ? e.beneficiaireId : e.payeurId);

/** Les vues rapides d'une liste, et les lignes que chacune garde. */
const VUES = Object.freeze({
  tous: () => true,
  entrees: (e) => estDeNature(e, 'revenu'),
  depenses: (e) => estDeNature(e, 'depense'),
  retards: (e) => e.retard,
  a_payer: (e) => estDeNature(e, 'depense') && !estFait(e),
});
/** Ce qui réunit les lignes. */
const AXES = Object.freeze({ date: (e) => e.dateCompte, poste: (e) => e.posteId, personne: personneDe, projet: (e) => e.projetId });
/** L'axe qu'un critère fixe déjà : filtrer par poste, c'est lire le sous-total de ce poste. */
const AXE_DU_CRITERE = Object.freeze({ posteId: 'poste', membreId: 'personne', projetId: 'projet' });

export const vueDe = (valeur) => oneOf('vue', valeur || undefined, Object.keys(VUES), 'tous');
export const axeDe = (valeur) => (valeur ? oneOf('groupe', valeur, Object.keys(AXES)) : null);
export const gardeLaVue = (nom) => VUES[nom];
export const compter = (lignes) => ({
  tous: lignes.length, entrees: lignes.filter(VUES.entrees).length, depenses: lignes.filter(VUES.depenses).length, retards: lignes.filter(VUES.retards).length, aPayer: lignes.filter(VUES.a_payer).length,
});

/** `membresDe(etat, ctx)` : les membres dans l'ordre du foyer. `titreDe(etat, projetId)` : le titre d'un projet. */
export function createRegroupements(acces, { membresDe, titreDe }) {
  const mesure = (etat, cycle, axe, cle, personne = null) => acces.ligne(etat, 'familleRegroupements', [cycle, 'tout', axe, cle ?? '-', ...(personne ? [personne] : [])].join('|'));

  /** Le sous-total qui correspond exactement aux lignes d'un groupe, ou `null` : une recherche par mot, par exemple, n'en a pas. */
  function sousTotal(etat, cycle, axe, cle, criteres) {
    const [premier, ...autres] = criteres;
    if (!premier) return mesure(etat, cycle, axe, cle);
    const fixe = autres.length ? null : AXE_DU_CRITERE[premier.nom];
    if (fixe === axe) return mesure(etat, cycle, axe, cle);
    if (fixe === 'poste' && axe === 'personne') return mesure(etat, cycle, 'poste_personne', premier.valeur, cle);
    if (fixe === 'personne' && axe === 'poste') return mesure(etat, cycle, 'poste_personne', cle, premier.valeur);
    return null;
  }

  /** Les groupes d'une liste, dans l'ordre où on les lit. Sans budget complet, on ne reçoit que le nombre de lignes. */
  function grouper(vue, ctx, { cycle, axe, lignes, criteres, jour }) {
    const { etat } = vue;
    const reunis = new Map();
    for (const e of lignes.filter((l) => !l.prive)) reunis.set(AXES[axe](e), [...(reunis.get(AXES[axe](e)) ?? []), e]);
    const membres = membresDe(etat, ctx);
    const nommer = { date: () => null, poste: (cle) => acces.poste(etat, cle)?.nom, personne: (cle) => acces.participant(etat, cle)?.nom, projet: (cle) => titreDe(etat, cle) }[axe];
    const ordre = { date: parDate(jour), poste: parPoids((g) => acces.poste(etat, g.cle)?.ordre ?? 0), projet: parPoids(() => 0), personne: parMembre(membres) }[axe];
    const groupes = [...reunis].map(([cle, siennes]) => groupe(axe, cle, siennes, {
      libelle: cle ? nommer(cle) ?? null : null, chiffres: vue.tout ? sousTotal(etat, cycle, axe, cle, criteres) : null, plafond: vue.tout && axe === 'poste' ? acces.ligne(etat, 'famillePlafonds', `${cycle}|${cle}`) : null,
    })).sort(ordre);
    const privees = lignes.filter((e) => e.prive);
    return privees.length ? [...groupes, groupe('prive', vue.membre.id, privees, { libelle: null, chiffres: criteres.length ? null : mesure(etat, cycle, 'prive', vue.membre.id), plafond: null })] : groupes;
  }
  const groupe = (axe, cle, lignes, reste) => ({ id: `${axe}|${cle ?? '-'}`, axe, cle, nombre: lignes.length, lignes: [...lignes].sort(dansLeGroupe).map((e) => e.id), ...reste });

  /** Ce qui presse dans un cycle, quels que soient les filtres : le plus ancien retard, le plus gros dépassement, le prochain règlement. */
  function priorite(vue, cycle, lignes, jour) {
    const miennes = lignes.filter((e) => vue.tout || e.payeurId === vue.membre.id || e.membreId === vue.membre.id).sort(parJour);
    const retards = miennes.filter(VUES.retards);
    const plafonds = vue.tout ? acces.lignes(vue.etat, 'famillePlafonds').filter((p) => p.cycle === cycle && p.posteId && p.depassementCents > 0).sort((a, b) => b.depassementCents - a.depassementCents) : [];
    return {
      retards: retards.length, retard: retards[0] ?? null, prochain: miennes.find((e) => VUES.a_payer(e) && e.dateCompte >= jour) ?? null,
      depasses: plafonds.length, depasse: plafonds[0] ? { posteId: plafonds[0].posteId, nom: acces.poste(vue.etat, plafonds[0].posteId).nom, depassementCents: plafonds[0].depassementCents } : null,
    };
  }

  /** Qui a payé dans un poste, du plus gros montant au plus petit. */
  const payeursDe = (etat, cycle, posteId) => acces.lignes(etat, 'familleRegroupements').filter((r) => r.axe === 'poste_personne' && r.cycle === cycle && r.cle === posteId && r.depensesTotalCents > 0)
    .sort((a, b) => b.depensesTotalCents - a.depensesTotalCents).map((r) => ({ membreId: r.personneId, montantCents: r.depensesTotalCents, part: r.part }));

  /**
   * Où part l'argent d'un cycle : ses dépenses par poste, famille de postes, personne et projet, de la plus grosse à la plus petite, à
   * côté du cycle d'avant ; `total` les réunit. `lignes` : les regroupements lus à la date voulue. La base les donne pour tout le foyer
   * et hors projets.
   */
  function repartir(etat, lignes, cycle, perimetre) {
    const duCycle = lignes.filter((r) => r.cycle === cycle);
    const lu = perimetre === 'hors_projets' && !duCycle.some((r) => r.perimetre === perimetre) ? 'tout' : perimetre;
    const nommer = { poste: (cle) => acces.poste(etat, cle)?.nom, groupe: () => null, personne: (cle) => acces.participant(etat, cle)?.nom, projet: (cle) => titreDe(etat, cle) };
    const total = duCycle.find((r) => r.axe === 'cycle' && r.perimetre === lu);
    const parts = Object.fromEntries(Object.entries(nommer).map(([axe, nom]) => [axe, duCycle.filter((r) => r.axe === axe && r.perimetre === lu && (r.depensesTotalCents > 0 || r.precedentCents > 0))
      .sort((a, b) => b.depensesTotalCents - a.depensesTotalCents || (b.precedentCents ?? 0) - (a.precedentCents ?? 0))
      .map((r) => ({ cle: r.cle, libelle: r.cle ? nom(r.cle) ?? null : null, nombre: r.nombre, depensesTotalCents: r.depensesTotalCents, depensesRegleesCents: r.depensesRegleesCents, aReglerCents: r.aReglerCents, precedentCents: r.precedentCents, ecartCents: r.ecartCents, part: r.part }))]));
    return { ...parts, total: total ? { depensesTotalCents: total.depensesTotalCents, precedentCents: total.precedentCents, ecartCents: total.ecartCents } : null };
  }

  return { mesure, grouper, priorite, payeursDe, repartir };
}
