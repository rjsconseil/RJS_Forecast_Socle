// Clôture d'un cycle et photos à date. Une photo recopie les lignes que la base vient de calculer ; un cycle clos est une
// photo de type « clôture », qui verse son résultat au patrimoine familial.
import { fail } from '../../moteur/m_erreurs.mjs';
import { today } from '../../moteur/m_horloge.mjs';
import { date, text } from '../../moteur/m_validation.mjs';
import { ETATS, estDansGroupe } from '../../../../shared/produit/etats.mjs';

const VIDE = { ordre: null, prevuCents: null, engageCents: null, regleCents: null, plafondCents: null, soldeCents: null };

export function createCycles(socle, droits, acces) {
  const { om } = socle;
  /** Lignes d'une lecture : celles de l'état courant, ou celles de `lots` quand la photo porte sur une autre date. */
  const lire = (etat, lots, nom) => (lots ? lots[nom] : acces.lignes(etat, nom));

  /** Les lignes d'une photo : le cycle, ses postes, ses membres, l'équilibre, les projets et le patrimoine. */
  function lignesDePhoto(etat, ctx, cle, lots) {
    const lignes = [];
    const poser = (bloc, cleLigne, libelle, valeurs) => lignes.push({ ...VIDE, ordre: lignes.length, bloc, cle: cleLigne, libelle, ...valeurs });
    const nomDe = (id) => (id ? om.get(etat, 'membre', id)?.nom ?? null : null);
    for (const c of lire(etat, lots, 'familleCycles').filter((x) => x.cle === cle)) {
      poser('revenus', c.perimetre, null, { prevuCents: c.revenusAttendusCents, regleCents: c.revenusRecusCents });
      poser('depenses', c.perimetre, null, { prevuCents: c.depensesPrevuesCents, engageCents: c.depensesEngageesCents, regleCents: c.depensesRegleesCents });
      poser('solde', c.perimetre, null, { prevuCents: c.soldeProjeteCents, regleCents: c.soldeRealiseCents });
      poser('projets_cycle', c.perimetre, null, { regleCents: c.projetsReglesCents });
    }
    for (const p of lire(etat, lots, 'famillePostes').filter((x) => x.cycle === cle)) {
      poser('poste', p.posteId ?? 'sans-poste', p.nom, { prevuCents: p.prevuCents, engageCents: p.engageCents, regleCents: p.regleCents, plafondCents: p.plafondCents, soldeCents: p.margeCents });
    }
    // Pour un membre : attendu sur le cycle, attendu sur le réglé, apporté ; le solde est son cumul.
    for (const m of lire(etat, lots, 'familleMembres').filter((x) => x.cycle === cle)) {
      poser('membre', m.membreId, nomDe(m.membreId), { prevuCents: m.attenduCents, engageCents: m.attenduRegleCents, regleCents: m.apporteCents, soldeCents: m.cumulCents });
    }
    for (const e of lire(etat, lots, 'familleEquilibre').filter((x) => x.cycle === cle)) poser('equilibre', `${e.deId ?? 'pot'}>${e.versId ?? 'pot'}`, nomDe(e.deId), { soldeCents: e.montantCents });
    for (const p of lire(etat, lots, 'familleProjets')) {
      poser('projet', p.id, om.get(etat, 'projet', p.id)?.titre ?? null, { prevuCents: p.enveloppeCents, engageCents: p.engageCents, regleCents: p.regleCents, soldeCents: p.disponibleCents });
    }
    for (const p of lire(etat, lots, 'famillePatrimoine').filter((x) => x.id === cle)) poser('patrimoine', 'foyer', null, { engageCents: p.reserveCents, regleCents: p.stockCents, soldeCents: p.libreCents });
    return lignes;
  }

  function figer(tx, entete, lignes) {
    const photo = om.create(tx, 'photo', { cycleCle: null, cycleDebut: null, cycleFin: null, resultatCents: null, verseCents: null, note: null, ...entete });
    for (const ligne of lignes) om.create(tx, 'photoLigne', { ...ligne, photoId: photo.id });
    return photo;
  }

  const LECTURES = ['familleCycles', 'famillePostes', 'familleMembres', 'familleEquilibre', 'familleProjets', 'famillePatrimoine'];

  /** Photo à date : les comptes tels qu'ils se lisent au jour choisi (aujourd'hui par défaut). */
  async function prendre(ctx, input) {
    const jour = date('jour', input.jour) ?? today();
    if (jour > today()) fail('VALIDATION', 'Une photo se prend aujourd’hui ou à une date passée.', { field: 'jour' });
    const lots = {};
    if (jour !== today()) for (const nom of LECTURES) lots[nom] = [...(await socle.lectureAu(ctx, nom, jour)).toutes().values()];
    const choisis = jour === today() ? null : lots;
    return om.command('famillePrendrePhoto', ctx, input, (tx) => {
      const auteur = droits.exiger(tx.draft, ctx, 'gerer');
      const cycle = lire(tx.draft, choisis, 'familleCycles').find((c) => c.perimetre === 'tout' && c.debut <= jour && jour <= c.fin);
      if (!cycle) fail('VALIDATION', 'Cette date est hors de la période suivie par le foyer.', { field: 'jour' });
      const photo = figer(tx, {
        type: ETATS.familleTypePhoto.photo, titre: text('titre', input.titre, { required: true, max: 120 }), jour, cycleCle: cycle.cle, cycleDebut: cycle.debut, cycleFin: cycle.fin,
        resultatCents: cycle.soldeRealiseCents, note: text('note', input.note, { max: 2000 }), auteurId: auteur.id,
      }, lignesDePhoto(tx.draft, ctx, cycle.cle, choisis));
      return { photoId: photo.id };
    }, { creation: true });
  }

  /** Ce qui empêche de fermer un cycle : ses mouvements encore attendus. */
  const resteOuvert = (etat, cle) => acces.lignes(etat, 'familleEcheances').filter((e) => e.cycle === cle && !e.prive && e.etat !== 'regle');

  /** Ferme le plus ancien cycle ouvert, tel que la personne l'a relu (`expectedResultCents`), et verse son résultat. */
  const cloturer = (ctx, input) => om.command('familleCloturer', ctx, input, (tx) => {
    const auteur = droits.exiger(tx.draft, ctx, 'gerer');
    const cycles = acces.lignes(tx.draft, 'familleCycles').filter((c) => c.perimetre === 'tout');
    const cycle = cycles.find((c) => c.cle === input.cycle);
    if (!cycle) fail('NOT_FOUND', 'Ce cycle n’existe pas.', { cycle: input.cycle });
    if (cycle.clos) fail('PERIOD_CLOSED', 'Ce cycle est déjà clos.', { cycle: cycle.cle });
    if (cycle.phase !== 'passe') fail('FORBIDDEN_BY_RULE', 'Un cycle se clôture une fois terminé.', { cycle: cycle.cle, fin: cycle.fin });
    const avant = cycles.find((c) => c.debut < cycle.debut && !c.clos);
    if (avant) fail('FORBIDDEN_BY_RULE', 'Clôture d’abord le cycle précédent.', { cycle: avant.cle });
    const restants = resteOuvert(tx.draft, cycle.cle);
    if (restants.length) fail('CLOSING_INCOMPLETE', 'Des mouvements attendent encore : règle-les, reporte-les ou écarte-les.', { cycle: cycle.cle, nombre: restants.length });
    if (input.expectedResultCents !== cycle.soldeRealiseCents) {
      fail('CLOSING_PREVIEW_STALE', 'Le résultat du cycle a changé depuis ta relecture. Relis-le avant de valider.', { cycle: cycle.cle, resultatCents: cycle.soldeRealiseCents });
    }
    const photo = figer(tx, {
      type: ETATS.familleTypePhoto.cloture, titre: cycle.cle, jour: cycle.fin, cycleCle: cycle.cle, cycleDebut: cycle.debut, cycleFin: cycle.fin,
      resultatCents: cycle.soldeRealiseCents, verseCents: cycle.soldeRealiseCents, note: text('note', input.note, { max: 2000 }), auteurId: auteur.id,
    }, lignesDePhoto(tx.draft, ctx, cycle.cle, null));
    if (cycle.soldeRealiseCents !== 0) {
      om.create(tx, 'ecriturePatrimoine', { origine: ETATS.familleOrigine.cloture, libelle: cycle.cle, montantCents: cycle.soldeRealiseCents, jour: cycle.fin, objectifId: null, photoId: photo.id, auteurId: auteur.id });
    }
    return { photoId: photo.id, cycle: cycle.cle, resultatCents: cycle.soldeRealiseCents };
  }, { creation: true });

  const estCloture = (photo) => estDansGroupe('FB_photos', 'type', photo.type, 'cloture');
  const lignesDe = (etat, photoId) => om.by(etat, 'photoLigne', 'photoId', photoId).sort((a, b) => a.ordre - b.ordre)
    .map(({ bloc, cle, libelle, prevuCents, engageCents, regleCents, plafondCents, soldeCents }) => ({ bloc, cle, libelle, prevuCents, engageCents, regleCents, plafondCents, soldeCents }));

  return { prendre, cloturer, resteOuvert, estCloture, lignesDe };
}
