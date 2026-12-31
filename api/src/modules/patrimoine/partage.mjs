// Épargne partagée d'un budget tenu à plusieurs : ses apports, ses retraits et ses objectifs. Même modèle que le patrimoine
// d'une personne, avec `shared` à vrai. Une dépense de projet payée par l'épargne n'est jamais réécrite ici : elle vit dans
// les mouvements du budget, et la base la déduit du stock.
//
// Une application l'ouvre avec : `nom` et `droits` (comme pour le budget partagé), `cycleOuvert(etat, jour, champ)` (refuse un
// cycle clos), `projets` (facultatif : designer, doter, ligne) et `disponible(etat)` (facultatif : le stock et le libre, une
// fois retiré ce que ses projets réservent).
import { fail } from '../../../../m_moteur/api/m_errors.mjs';
import { today } from '../../../../m_moteur/api/m_clock.mjs';
import { booleen, date, money, oneOf, text } from '../../../../m_moteur/api/m_validation.mjs';
import { traduire, verifierVersion } from '../../produit/traduction.mjs';
import { patrimoineDe as patrimoineDuCompte } from './gestes.mjs';
import { ETATS, LISTES_ETATS } from '../../../../shared/produit/etats.mjs';

const G = ETATS.partageOrigine;
const parmi = (cleListe) => `enum:${LISTES_ETATS[cleListe].join('|')}`;
const donne = (input, champ) => Object.hasOwn(input ?? {}, champ);
const sortie = (montant) => -montant;

const ECRITURE = traduire({ origine: 'origin', libelle: 'label', montantCents: 'amountCents', jour: 'date', objectifId: 'goalId', auteurId: 'authorId', clotureId: 'sourceId' }, {
  ecrire: (e) => ({ sourceKind: e.clotureId ? 'closure' : null }),
});
const OBJECTIF = traduire({ nom: 'label', cibleCents: 'targetTodayCents', echeance: 'date', projetId: 'projectRef', statut: 'status' });

/** Colonnes ajoutées aux tables du module (M_EXT_C_schema). */
export const partageSchema = {
  patrimoines: {
    champs: { shared: 'boolean' },
    checks: [{ name: 'g_PT_patrimoines_racine', condition: 'shared OR "coreProjectId" IS NOT NULL' }],
    businessIndexes: [{ name: 'PT_patrimoines_partage_uniq', columns: ['user_id'], unique: true, where: 'shared' }],
  },
  capitalizations: {
    champs: { shared: 'boolean', origin: parmi('partageOrigine'), goalId: 'text', authorId: 'text' },
    checks: [{ name: 'g_PT_capitalizations_partage', condition: 'shared IS NOT TRUE OR (origin IS NOT NULL AND "amountCents" IS NOT NULL AND date IS NOT NULL)' }],
  },
  lifeGoals: {
    champs: { shared: 'boolean', projectRef: 'text' },
    checks: [
      { name: 'g_PT_life_goals_racine', condition: 'shared OR "coreProjectId" IS NOT NULL' },
      { name: 'g_PT_life_goals_partage', condition: 'shared IS NOT TRUE OR (label IS NOT NULL AND status IS NOT NULL AND "targetTodayCents" > 0)' },
    ],
  },
};

const SANS_PROJETS = Object.freeze({
  designer: (_etat, _ctx, champ, id) => (id == null || id === '' ? null : fail('REFERENCE_NOT_FOUND', `L'objet référencé par ${champ} n'existe pas.`, { field: champ, id })),
  doter: () => null,
  ligne: () => null,
});

export const ouvrirEpargnePartagee = (socle, gestes, assets) => ({ nom, droits, cycleOuvert, projets = SANS_PROJETS, disponible = null, depenseActif = null }) => {
  const { om } = socle;
  const lignes = (etat, lecture) => [...socle.lecture(etat, lecture).toutes().values()];
  const ligneObjectif = (etat, id) => socle.lecture(etat, 'partageObjectifs').get(id) ?? null;
  const epargne = disponible ?? ((etat) => lignes(etat, 'partageEpargne').find((p) => p.courant) ?? null);

  const patrimoineDe = (etat, ctx) => patrimoineDuCompte(om, etat, ctx.userId, true);
  const partages = (etat, ctx, kind) => om.by(etat, kind, 'userId', ctx.userId).filter((o) => o.shared);
  const ecritures = (etat, ctx) => partages(etat, ctx, 'capitalization').map(ECRITURE.lire);
  const objectifs = (etat, ctx) => partages(etat, ctx, 'lifeGoal').map(OBJECTIF.lire);
  const objectif = (etat, id) => { const o = om.get(etat, 'lifeGoal', id); return o?.shared ? OBJECTIF.lire(o) : null; };

  /** Le patrimoine partagé d'un budget, ouvert avec lui. */
  const ouvrir = (tx, ctx, budgetId) => gestes.ouvrir(tx, { label: 'Épargne partagée', shared: true, principalBudgetId: budgetId, coreProjectId: null });

  const inscrire = (tx, ctx, champs) => gestes.capitaliser(tx, patrimoineDe(tx.draft, ctx), { shared: true, ...ECRITURE.ecrire({ objectifId: null, clotureId: null, ...champs }) });
  /** Le résultat d'un cycle clos rejoint l'épargne (branché par l'application sur la clôture du budget). */
  const verser = (tx, ctx, { auteur, ...cloture }) => inscrire(tx, ctx, { origine: G.cloture, auteurId: auteur.id, ...cloture });

  function objectifDesigne(etat, ctx, id) {
    const objectifId = om.reference(etat, { field: 'objectifId', id, kinds: 'lifeGoal', userId: ctx.userId });
    if (objectifId && !objectif(etat, objectifId)) fail('REFERENCE_NOT_FOUND', "L'objet référencé par objectifId n'existe pas.", { field: 'objectifId', id });
    return objectifId;
  }

  /**
   * Un apport, un retrait ou l'épargne de départ. Avec un objectif, la somme y est placée ; avec `depuisLeStock`, elle est
   * prise sur l'épargne déjà là : une sortie et une entrée du même montant, donc aucun effet sur le total.
   */
  function ecrire(tx, ctx, input, auteur) {
    const origine = oneOf('origine', input.origine, [G.depart, G.apport, G.retrait], G.apport);
    const montant = money('montant', input.montant, { positive: true });
    const jour = date('jour', input.jour) ?? today();
    if (jour > today()) fail('FUTURE_REALIZATION', 'Une écriture du patrimoine ne peut pas être datée dans l’avenir.', { field: 'jour' });
    cycleOuvert(tx.draft, jour, 'jour');
    const objectifId = objectifDesigne(tx.draft, ctx, input.objectifId);
    const libelle = text('libelle', input.libelle, { max: 160 }) || (objectifId ? objectif(tx.draft, objectifId).nom : 'Épargne du foyer');
    const ligne = (champs) => inscrire(tx, ctx, { origine, libelle, jour, objectifId, auteurId: auteur.id, ...champs });
    const depuisLeStock = booleen('depuisLeStock', input.depuisLeStock);
    if (depuisLeStock && !objectifId) fail('VALIDATION', 'Choisis l’objectif qui reçoit cette somme.', { field: 'objectifId' });
    if (depuisLeStock) ligne({ origine: G.retrait, montantCents: sortie(montant), objectifId: null });
    const ecrite = ligne({ montantCents: origine === G.retrait ? sortie(montant) : montant });
    const apres = epargne(tx.draft);
    if (apres.stockCents < 0 || (depuisLeStock && apres.libreCents < 0)) fail('FORBIDDEN_BY_RULE', 'Il n’y a pas assez d’épargne disponible pour cela.', { field: 'montant' });
    if (objectifId && ligneObjectif(tx.draft, objectifId).placeCents < 0) fail('FORBIDDEN_BY_RULE', 'Cet objectif ne contient pas autant.', { field: 'montant' });
    return ecrite;
  }

  const mouvementer = (ctx, input) => om.command(`${nom}MouvementerPatrimoine`, ctx, input, (tx) => {
    const auteur = droits.exiger(tx.draft, ctx, 'gerer');
    return { ecritureId: ecrire(tx, ctx, input, auteur).id };
  }, { creation: true });

  /** « Et si on ajoutait 1 500 € au voyage ? » : la somme va à un projet de l'application, ou sur un objectif, sans rien écrire. */
  async function simuler(ctx, input) {
    const avant = socle.stateOf(ctx);
    const auteur = droits.exiger(avant, ctx, 'gerer');
    const projetId = projets.designer(avant, ctx, 'projetId', input.projetId);
    if (!projetId && !input.objectifId) fail('VALIDATION', 'Choisis un projet ou un objectif.', { field: 'projetId' });
    const { base: avantSim, draft } = await om.simulate(`${nom}SimulerPatrimoine`, ctx, input, (tx) => {
      if (!projetId) return { id: ecrire(tx, ctx, input, auteur).id };
      projets.doter(tx, projetId, money('montant', input.montant, { positive: true }));
      return { id: projetId };
    });
    const vue = (etat) => ({ patrimoine: epargne(etat), projet: projetId ? projets.ligne(etat, projetId) : null, objectif: input.objectifId ? ligneObjectif(etat, input.objectifId) : null });
    const [a, b] = [vue(avantSim), vue(draft)];
    return { possible: b.patrimoine.libreCents >= 0, avant: a, apres: b };
  }

  /** Portée des gestes communs : un objectif du groupe peut rester sans date, et servir un projet de l'application. */
  const portee = (ctx) => ({
    patrimoine: (tx) => patrimoineDe(tx.draft, ctx),
    lire: {
      objectif(tx, g, input) {
        const lus = g ? {} : { statut: ETATS.partageStatutObjectif.actif };
        const veut = (champ) => !g || donne(input, champ);
        if (veut('nom')) lus.nom = text('nom', input.nom, { required: true, max: 120 });
        if (veut('cible')) lus.cibleCents = money('cible', input.cible, { positive: true });
        if (veut('echeance')) lus.echeance = date('echeance', input.echeance);
        if (veut('projetId')) lus.projetId = projets.designer(tx.draft, ctx, 'projetId', input.projetId);
        if (g && donne(input, 'statut')) lus.statut = oneOf('statut', input.statut, LISTES_ETATS.partageStatutObjectif);
        return { ...(g ? {} : { shared: true }), ...OBJECTIF.ecrire(lus) };
      },
    },
  });

  const creerObjectif = (ctx, input) => om.command(`${nom}CreerObjectif`, ctx, input, (tx) => {
    droits.exiger(tx.draft, ctx, 'gerer');
    return { objectifId: gestes.saisirObjectif(tx, portee(ctx), input).id };
  }, { creation: true });

  const modifierObjectif = (ctx, objectifId, input) => om.command(`${nom}ModifierObjectif`, ctx, { ...input, objectifId }, (tx) => {
    droits.exiger(tx.draft, ctx, 'gerer');
    const vise = om.owned(tx.draft, 'lifeGoal', objectifId, ctx.userId, { reserve: true });
    verifierVersion(om, OBJECTIF, vise, input);
    om.update(tx, vise, gestes.modifierObjectif(tx, portee(ctx), vise, input));
    return { objectifId, revision: vise.revision };
  });

  // ---------- actifs patrimoniaux partagés (Évolution A, conditionnel à patrimoine.actifsActifs) ----------

  const actifsActifs = (etat) => assets.actifsActifs(etat);
  const detailActifs = (etat, ctx) => (actifsActifs(etat) && patrimoineDe(etat, ctx) ? assets.readWealthDetailOf(etat, ctx.userId, true) : null);

  function actifPartage(etat, ctx, id) {
    const p = patrimoineDe(etat, ctx);
    const a = om.owned(etat, 'asset', id, ctx.userId);
    if (!p || a.patrimoineId !== p.id) fail('NOT_FOUND', 'Cet actif n’appartient pas au patrimoine du foyer.', { id });
    return a;
  }

  async function creerActif(ctx, input = {}) {
    const r = await om.command(`${nom}CreerActif`, ctx, input, (tx) => {
      const auteur = droits.exiger(tx.draft, ctx, 'gerer');
      const built = assets.buildAsset(tx, input, { shared: true, authorId: auteur.id });
      if (built.patrimoineContributionCents > 0) cycleOuvert(tx.draft, built.asset.acquisitionDate, 'acquisitionDate');
      let depenseId = null;
      if (built.budgetContributionCents > 0 && depenseActif) {
        depenseId = depenseActif(tx, ctx, { asset: built.asset, amountCents: built.budgetContributionCents, date: built.asset.acquisitionDate, auteur })?.id ?? null;
      }
      return { assetId: built.asset.id, capitalizationId: built.capitalization?.id ?? null, depenseId };
    }, { creation: true });
    const etat = socle.stateOf(ctx);
    return { replayed: r.replayed, asset: assets.assetView(etat, om.owned(etat, 'asset', r.assetId, ctx.userId), { withValuations: true }) };
  }

  async function modifierActif(ctx, id, input = {}) {
    const etat = socle.stateOf(ctx);
    droits.exiger(etat, ctx, 'gerer');
    actifPartage(etat, ctx, id);
    return assets.updateAsset(ctx, id, input);
  }

  async function reevaluerActif(ctx, id, input = {}) {
    const etat = socle.stateOf(ctx);
    droits.exiger(etat, ctx, 'gerer');
    actifPartage(etat, ctx, id);
    return assets.revalueAsset(ctx, id, input);
  }

  async function cederActif(ctx, id, input = {}) {
    const etat = socle.stateOf(ctx);
    const auteur = droits.exiger(etat, ctx, 'gerer');
    actifPartage(etat, ctx, id);
    const jour = date('disposalDate', input.disposalDate, { required: true });
    cycleOuvert(etat, jour, 'disposalDate');
    return assets.disposeAsset(ctx, id, { ...input, _shared: true, _authorId: auteur.id });
  }

  return {
    ouvrir, verser, mouvementer, simuler, creerObjectif, modifierObjectif, ecritures, objectifs, objectif, ligneObjectif,
    actifsActifs, detailActifs, creerActif, modifierActif, reevaluerActif, cederActif,
  };
};
