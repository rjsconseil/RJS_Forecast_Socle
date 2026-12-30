// Actifs patrimoniaux et valorisation signée par type (Évolution A — middleware Patrimoine N2).
// - Gouverné par `patrimoine.actifsActifs` (`modulableParApplication: true`, défaut `false` → comportement existant inchangé).
// - Taux annuel signé par type d'actif réglable dans `/admin/Patrimoine` (positif = appréciation, négatif = dépréciation),
//   surchargeable par actif, en méthode composée ('compound') ou linéaire ('linear'), avec réévaluations manuelles et cession.
// - Tous les calculs de valorisation et d'agrégation sont exécutés par PostgreSQL (`FUNC_PT_actifs` / `FUNC_PT_detail`,
//   primitive `M_FUNC_asset_value`) ; aucune règle métier ne se recalcule en JavaScript.
import { fail } from '../../../../m_moteur/api/m_errors.mjs';
import { date, money, oneOf, percent, text } from '../../../../m_moteur/api/m_validation.mjs';
import { expectedRevisionOf } from '../../../../m_moteur/api/m_validation.mjs';
import { seuilEnVigueur } from '../../../../m_moteur/api/m_settings/m_thresholds.mjs';
import { patrimoineDe } from './gestes.mjs';
import { codesDe, ETATS, libellesDe, PREDICATS_ETATS } from '../../../../shared/produit/etats.mjs';

export const ASSET_TYPES = codesDe('typeActif');
export const ASSET_TYPE_LABELS = libellesDe('typeActif');
export const VALUATION_METHODS = codesDe('methodeValorisationActif');

/** Taux annuels standard par défaut (en % signé : positif = appréciation, négatif = dépréciation). */
export const ASSET_TYPE_DEFAULT_RATES = Object.freeze({
  immobilier: 2,
  placement_financier: 4,
  objet_valeur: 1,
  autre: 0,
  equipement_maison: -10,
  vehicule: -15,
  materiel_informatique: -25,
});

const ASSET_RATE_DESCRIPTIONS = Object.freeze({
  immobilier: 'Taux annuel standard appliqué par défaut aux actifs immobiliers (+2 % / an par défaut ; valeur positive = appréciation, négative = dépréciation).',
  placement_financier: 'Taux annuel standard appliqué par défaut aux placements financiers (+4 % / an par défaut).',
  objet_valeur: 'Taux annuel standard appliqué par défaut aux objets de valeur (+1 % / an par défaut).',
  autre: 'Taux annuel standard appliqué par défaut aux autres actifs (0 % / an par défaut).',
  equipement_maison: 'Taux annuel standard appliqué par défaut aux équipements de maison (−10 % / an par défaut).',
  vehicule: 'Taux annuel standard appliqué par défaut aux véhicules (−15 % / an par défaut).',
  materiel_informatique: 'Taux annuel standard appliqué par défaut au matériel informatique (−25 % / an par défaut).',
});

export const ASSET_PARAMETERS = [
  {
    key: 'patrimoine.actifsActifs',
    group: 'Patrimoine Management',
    type: 'boolean',
    scope: 'global',
    modulableParApplication: true,
    default: false,
    label: 'Gestion des actifs patrimoniaux et valorisation par type',
    description: 'Oui : active la création, la réévaluation, la cession d’actifs au patrimoine (3 modes de financement : patrimoine seul, budget seul, ou mixte) et la séparation Liquidités / Valeur des actifs. Non : le patrimoine reste en mode liquidités seul.',
  },
  {
    key: 'patrimoine.methodeValorisationActifs',
    group: 'Patrimoine Management',
    type: 'text',
    scope: 'global',
    default: 'compound',
    choices: [...VALUATION_METHODS],
    choiceLabels: { compound: 'Composée (taux annuel composé)', linear: 'Linéaire (taux annuel linéaire)' },
    label: 'Méthode d’appréciation / dépréciation des actifs',
    description: 'Méthode appliquée par défaut aux actifs qui ne précisent pas leur propre méthode de valorisation.',
  },
  ...ASSET_TYPES.map((type) => ({
    key: `patrimoine.tauxActif.${type}`,
    group: 'Patrimoine Management',
    type: 'number',
    scope: 'global',
    min: -50,
    max: 50,
    unit: '%',
    default: ASSET_TYPE_DEFAULT_RATES[type],
    label: `Taux annuel standard · ${ASSET_TYPE_LABELS[type]}`,
    description: ASSET_RATE_DESCRIPTIONS[type],
  })),
];

// ---------- fonctions pures (sans accès aux données : zéro calcul métier JS au sens de controle-calculs-js) ----------

const pctEnBps = (pct) => (pct === null || pct === undefined ? null : Math.round(pct * 100));
const bpsEnPct = (bps) => (bps === null || bps === undefined ? null : Math.round(bps) / 100);
const oppose = (cents) => -cents;
const sommeContributions = (p, b) => p + b;

/** Résout et contrôle la répartition Patrimoine + Budget d'une acquisition (somme = valeur d'acquisition). */
function repartitionAcquisition(acquisitionCents, patCents, budCents) {
  let patrimoineContributionCents = patCents;
  let budgetContributionCents = budCents;
  if (patrimoineContributionCents === null && budgetContributionCents === null) {
    patrimoineContributionCents = acquisitionCents;
    budgetContributionCents = 0;
  } else if (patrimoineContributionCents === null) {
    patrimoineContributionCents = acquisitionCents - budgetContributionCents;
  } else if (budgetContributionCents === null) {
    budgetContributionCents = acquisitionCents - patrimoineContributionCents;
  }
  if (patrimoineContributionCents < 0 || budgetContributionCents < 0) {
    fail('VALIDATION', 'Les parts patrimoine et budget doivent être positives ou nulles et ne peuvent pas dépasser la valeur d’acquisition.', { field: 'patrimoineContribution' });
  }
  if (sommeContributions(patrimoineContributionCents, budgetContributionCents) !== acquisitionCents) {
    fail('VALIDATION', 'La somme des contributions (patrimoine + budget) doit être égale à la valeur d’acquisition de l’actif.', {
      field: 'acquisitionValue',
      acquisitionValueCents: acquisitionCents,
      patrimoineContributionCents,
      budgetContributionCents,
    });
  }
  const fundingMode = patrimoineContributionCents > 0 && budgetContributionCents > 0
    ? 'mixed'
    : budgetContributionCents > 0 ? 'budget' : 'patrimoine';
  return { patrimoineContributionCents, budgetContributionCents, fundingMode };
}

/** Contrôle cohérence des champs d'un actif (pour check PAT-ACTIF-01). */
export function contributionsCoherentes(asset) {
  return sommeContributions(asset.patrimoineContributionCents ?? 0, asset.budgetContributionCents ?? 0) === asset.acquisitionValueCents;
}

export function createAssets(socle, gestes) {
  const { om } = socle;

  const actifsActifs = (state) => socle.configService(state)['patrimoine.actifsActifs'] === true;

  function exigerActifsActifs(state) {
    if (!actifsActifs(state)) {
      fail('FORBIDDEN_BY_RULE', 'La gestion des actifs patrimoniaux n’est pas activée pour cette application (réglage patrimoine.actifsActifs dans /admin/Patrimoine).', {
        parameter: 'patrimoine.actifsActifs',
      });
    }
  }

  const patrimoineFor = (state, userId, shared = false) => {
    const p = patrimoineDe(om, state, userId, shared);
    if (!p) fail('NOT_FOUND', 'Préparez votre patrimoine avant de gérer des actifs.');
    return p;
  };

  const standardRatesOf = (state) => Object.fromEntries(ASSET_TYPES.map((type) => {
    const ratePct = socle.parameters.value(state, `patrimoine.tauxActif.${type}`);
    return [type, { type, label: ASSET_TYPE_LABELS[type], annualRatePct: ratePct, annualRateBps: pctEnBps(ratePct) }];
  }));

  const defaultMethodOf = (state) => socle.parameters.value(state, 'patrimoine.methodeValorisationActifs');

  function valuationsOf(state, assetId) {
    return om.by(state, 'assetValuation', 'assetId', assetId)
      .sort((a, b) => a.valuationDate.localeCompare(b.valuationDate) || a.createdAt.localeCompare(b.createdAt) || a.id.localeCompare(b.id))
      .map((v) => ({
        id: v.id,
        assetId: v.assetId,
        valuationDate: v.valuationDate,
        valueCents: v.valueCents,
        source: v.source ?? 'manual',
        note: v.note ?? null,
        createdAt: v.createdAt,
      }));
  }

  function assetView(state, asset, { withValuations = false } = {}) {
    const row = socle.lecture(state, 'assets').get(asset.id);
    if (!row) fail('LOTS_ABSENTS', `L'actif ${asset.id} n'a pas été calculé par la base pour cet état.`, { lecture: 'assets', assetId: asset.id });
    const fundingMode = asset.patrimoineContributionCents > 0 && asset.budgetContributionCents > 0
      ? 'mixed'
      : asset.budgetContributionCents > 0 ? 'budget' : 'patrimoine';
    return {
      id: asset.id,
      patrimoineId: asset.patrimoineId,
      revision: asset.revision,
      label: asset.label,
      assetType: asset.assetType,
      assetTypeLabel: ASSET_TYPE_LABELS[asset.assetType] ?? asset.assetType,
      status: asset.status,
      acquisitionDate: asset.acquisitionDate,
      acquisitionValueCents: asset.acquisitionValueCents,
      patrimoineContributionCents: asset.patrimoineContributionCents,
      budgetContributionCents: asset.budgetContributionCents,
      fundingMode,
      annualRateBps: asset.annualRateBps ?? null,
      annualRatePct: bpsEnPct(asset.annualRateBps),
      effectiveAnnualRateBps: row.effectiveAnnualRateBps,
      effectiveAnnualRatePct: bpsEnPct(row.effectiveAnnualRateBps),
      valuationMethod: asset.valuationMethod ?? null,
      effectiveValuationMethod: row.effectiveValuationMethod,
      residualValueCents: row.residualValueCents,
      currentValueCents: row.currentValueCents,
      valueDeltaCents: row.valueDeltaCents,
      lastValuationDate: row.lastValuationDate ?? null,
      lastValuationCents: row.lastValuationCents ?? null,
      valuationCount: row.valuationCount,
      disposalDate: asset.disposalDate ?? null,
      disposalValueCents: asset.disposalValueCents ?? null,
      coreProjectId: asset.coreProjectId ?? null,
      note: asset.note ?? null,
      ...(withValuations ? { valuations: valuationsOf(state, asset.id) } : {}),
    };
  }

  function listAssetsOf(state, userId, shared = false) {
    const p = patrimoineFor(state, userId, shared);
    return om.by(state, 'asset', 'patrimoineId', p.id)
      .sort((a, b) => a.acquisitionDate.localeCompare(b.acquisitionDate) || a.id.localeCompare(b.id))
      .map((a) => assetView(state, a));
  }

  /** Actifs actifs prêts pour la projection M10b (base = dernière réévaluation ou acquisition). */
  function assetsForProjection(state, userId) {
    if (!actifsActifs(state)) return [];
    const p = patrimoineDe(om, state, userId);
    if (!p) return [];
    return om.by(state, 'asset', 'patrimoineId', p.id)
      .filter((a) => PREDICATS_ETATS.estActifActif(a.status))
      .map((a) => {
        const row = socle.lecture(state, 'assets').get(a.id);
        return {
          id: a.id,
          label: a.label,
          assetType: a.assetType,
          baseValueCents: row?.lastValuationCents ?? a.acquisitionValueCents,
          baseDate: row?.lastValuationDate ?? a.acquisitionDate,
          annualRateBps: row?.effectiveAnnualRateBps ?? 0,
          valuationMethod: row?.effectiveValuationMethod ?? 'compound',
          residualValueCents: row?.residualValueCents ?? 0,
        };
      });
  }

  function readWealthDetailOf(state, userId, shared = false) {
    const p = patrimoineFor(state, userId, shared);
    const lecture = shared ? 'partageDetail' : 'wealthDetail';
    const d = socle.lecture(state, lecture).get(p.id);
    if (!d) fail('LOTS_ABSENTS', `Le détail du patrimoine ${p.id} n'a pas été calculé par la base.`, { lecture, patrimoineId: p.id });
    return {
      patrimoineId: p.id,
      actifsActifs: actifsActifs(state),
      liquiditesCents: d.liquiditesCents,
      activeAssetCount: d.activeAssetCount,
      disposedAssetCount: d.disposedAssetCount,
      actifsAcquisitionCents: d.actifsAcquisitionCents,
      actifsValeurActuelleCents: d.actifsValeurActuelleCents,
      actifsEcartValeurCents: d.actifsEcartValeurCents,
      actifsPartPatrimoineCents: d.actifsPartPatrimoineCents,
      actifsPartBudgetCents: d.actifsPartBudgetCents,
      patrimoineTotalCents: d.patrimoineTotalCents,
      valuationMethod: defaultMethodOf(state),
      standardRates: standardRatesOf(state),
      assets: listAssetsOf(state, userId, shared),
    };
  }

  /**
   * Crée un actif et inscrit l'éventuel prélèvement immédiat sur les liquidités du patrimoine (`patrimoineContributionCents`).
   * Utilisable seul (Patrimoine N2), partagé (`shared: true`), ou composé avec une dépense budgétaire `MQ_operations.assetId` (N3).
   */
  function buildAsset(tx, input = {}, { shared = false, authorId = null } = {}) {
    exigerActifsActifs(tx.draft);
    const p = patrimoineFor(tx.draft, tx.userId, shared);
    const label = text('label', input.label, { required: true, max: 200 });
    const assetType = oneOf('assetType', input.assetType, ASSET_TYPES);
    const acquisitionDate = date('acquisitionDate', input.acquisitionDate, { required: true });
    const acquisitionValueCents = money('acquisitionValue', input.acquisitionValue, { positive: true });
    const patIn = 'patrimoineContribution' in input && input.patrimoineContribution !== undefined && input.patrimoineContribution !== null && input.patrimoineContribution !== ''
      ? money('patrimoineContribution', input.patrimoineContribution)
      : null;
    const budIn = 'budgetContribution' in input && input.budgetContribution !== undefined && input.budgetContribution !== null && input.budgetContribution !== ''
      ? money('budgetContribution', input.budgetContribution)
      : null;
    const { patrimoineContributionCents, budgetContributionCents, fundingMode } = repartitionAcquisition(acquisitionValueCents, patIn, budIn);
    const annualRatePct = 'annualRatePct' in input && input.annualRatePct !== undefined && input.annualRatePct !== ''
      ? percent('annualRatePct', input.annualRatePct, { ...seuilEnVigueur('borneRendement'), nullable: true })
      : null;
    const valuationMethod = 'valuationMethod' in input && input.valuationMethod !== undefined && input.valuationMethod !== null && input.valuationMethod !== ''
      ? oneOf('valuationMethod', input.valuationMethod, VALUATION_METHODS)
      : null;
    const residualValueCents = 'residualValue' in input && input.residualValue !== undefined && input.residualValue !== null && input.residualValue !== ''
      ? money('residualValue', input.residualValue)
      : 0;
    const coreProjectId = input.coreProjectId ? om.owned(tx.draft, 'coreProject', input.coreProjectId, tx.userId).id : null;
    const note = text('note', input.note, { max: 1000 }) || null;

    const asset = om.create(tx, 'asset', {
      patrimoineId: p.id,
      label,
      assetType,
      status: ETATS.statutActif.active,
      acquisitionDate,
      acquisitionValueCents,
      patrimoineContributionCents,
      budgetContributionCents,
      annualRateBps: pctEnBps(annualRatePct),
      valuationMethod,
      residualValueCents,
      coreProjectId,
      disposalDate: null,
      disposalValueCents: null,
      note,
    });
    let capitalization = null;
    if (patrimoineContributionCents > 0) {
      capitalization = gestes.capitaliser(tx, p, {
        ...(shared ? { shared: true, origin: ETATS.partageOrigine.retrait, goalId: null, authorId } : {}),
        amountCents: oppose(patrimoineContributionCents),
        date: acquisitionDate,
        label: `Acquisition actif : ${label}`,
        sourceKind: 'asset',
        sourceId: asset.id,
      });
    }
    return { asset, capitalization, patrimoineContributionCents, budgetContributionCents, fundingMode };
  }

  return {
    actifsActifs,
    exigerActifsActifs,
    standardRatesOf,
    assetsForProjection,
    buildAsset,
    readWealthDetailOf,
    listAssetsOf,
    assetView,

    listAssets(ctx) {
      const state = socle.stateOf(ctx);
      const userId = om.requireUser(state, ctx);
      const actif = actifsActifs(state);
      return {
        actifsActifs: actif,
        assets: actif ? listAssetsOf(state, userId) : [],
        valuationMethod: defaultMethodOf(state),
        standardRates: standardRatesOf(state),
      };
    },

    readAsset(ctx, id) {
      const state = socle.stateOf(ctx);
      const userId = om.requireUser(state, ctx);
      exigerActifsActifs(state);
      const asset = om.owned(state, 'asset', id, userId);
      return { asset: assetView(state, asset, { withValuations: true }) };
    },

    readWealthDetail(ctx) {
      const state = socle.stateOf(ctx);
      const userId = om.requireUser(state, ctx);
      return readWealthDetailOf(state, userId);
    },

    async createAsset(ctx, input = {}) {
      const r = await om.command('createAsset', ctx, input, (tx) => {
        const built = buildAsset(tx, input);
        return { assetId: built.asset.id, capitalizationId: built.capitalization?.id ?? null };
      }, { creation: true });
      const state = socle.stateOf(ctx);
      return { replayed: r.replayed, asset: assetView(state, om.owned(state, 'asset', r.assetId, ctx.userId), { withValuations: true }) };
    },

    async updateAsset(ctx, id, input = {}) {
      await om.M_EXT_L_mutate('updateAsset', ctx, input, {
        kind: 'asset',
        id,
        expectedRevision: true,
        fields: (tx, a) => {
          exigerActifsActifs(tx.draft);
          const patch = {};
          if ('label' in input) patch.label = text('label', input.label, { required: true, max: 200 });
          if ('assetType' in input) patch.assetType = oneOf('assetType', input.assetType, ASSET_TYPES);
          if ('annualRatePct' in input) {
            const pct = input.annualRatePct === null || input.annualRatePct === ''
              ? null
              : percent('annualRatePct', input.annualRatePct, { ...seuilEnVigueur('borneRendement'), nullable: true });
            patch.annualRateBps = pctEnBps(pct);
          }
          if ('valuationMethod' in input) {
            patch.valuationMethod = input.valuationMethod === null || input.valuationMethod === ''
              ? null
              : oneOf('valuationMethod', input.valuationMethod, VALUATION_METHODS);
          }
          if ('residualValue' in input) {
            patch.residualValueCents = input.residualValue === null || input.residualValue === ''
              ? 0
              : money('residualValue', input.residualValue);
          }
          if ('note' in input) patch.note = text('note', input.note, { max: 1000 }) || null;
          if (!Object.keys(patch).length) return false;
          if (PREDICATS_ETATS.estActifCede(a.status) && ('annualRateBps' in patch || 'valuationMethod' in patch || 'residualValueCents' in patch)) {
            fail('FORBIDDEN_BY_RULE', 'Cet actif est cédé : ses règles de valorisation sont figées.', { assetId: a.id });
          }
          return patch;
        },
        apres: () => ({ assetId: id }),
      });
      const state = socle.stateOf(ctx);
      return { asset: assetView(state, om.owned(state, 'asset', id, ctx.userId), { withValuations: true }) };
    },

    /** Réévaluation manuelle d'un actif : nouvelle base de valorisation, jamais comptée comme revenu du cycle. */
    async revalueAsset(ctx, id, input = {}) {
      let valuationId = null;
      await om.command('revalueAsset', ctx, input, (tx) => {
        exigerActifsActifs(tx.draft);
        const a = om.owned(tx.draft, 'asset', id, tx.userId);
        om.checkRevision(a, expectedRevisionOf(input));
        if (PREDICATS_ETATS.estActifCede(a.status)) {
          fail('FORBIDDEN_BY_RULE', 'Impossible de réévaluer un actif déjà cédé.', { assetId: a.id });
        }
        const valuationDate = date('valuationDate', input.valuationDate, { required: true });
        if (valuationDate < a.acquisitionDate) {
          fail('VALIDATION', 'La date de réévaluation ne peut pas précéder la date d’acquisition de l’actif.', { field: 'valuationDate' });
        }
        const valueCents = money('value', input.value);
        const note = text('note', input.note, { max: 1000 }) || null;
        const val = om.create(tx, 'assetValuation', {
          assetId: a.id,
          valuationDate,
          valueCents,
          source: 'manual',
          note,
        });
        valuationId = val.id;
        om.update(tx, a, {});
        return { assetId: a.id, valuationId: val.id };
      });
      const state = socle.stateOf(ctx);
      return { valuationId, asset: assetView(state, om.owned(state, 'asset', id, ctx.userId), { withValuations: true }) };
    },

    /** Cession / revente d'un actif : statut 'disposed' et réintégration du produit dans les liquidités (jamais un revenu du cycle). */
    async disposeAsset(ctx, id, input = {}) {
      let capitalizationId = null;
      await om.command('disposeAsset', ctx, input, (tx) => {
        exigerActifsActifs(tx.draft);
        const a = om.owned(tx.draft, 'asset', id, tx.userId);
        om.checkRevision(a, expectedRevisionOf(input));
        if (PREDICATS_ETATS.estActifCede(a.status)) {
          fail('FORBIDDEN_BY_RULE', 'Cet actif est déjà cédé.', { assetId: a.id });
        }
        const disposalDate = date('disposalDate', input.disposalDate, { required: true });
        if (disposalDate < a.acquisitionDate) {
          fail('VALIDATION', 'La date de cession ne peut pas précéder la date d’acquisition de l’actif.', { field: 'disposalDate' });
        }
        const disposalValueCents = money('disposalValue', input.disposalValue);
        const note = 'note' in input ? (text('note', input.note, { max: 1000 }) || null) : a.note;
        om.update(tx, a, {
          status: ETATS.statutActif.disposed,
          disposalDate,
          disposalValueCents,
          note,
        });
        if (disposalValueCents > 0) {
          const p = om.owned(tx.draft, 'patrimoine', a.patrimoineId, tx.userId, input._shared ? { reserve: true } : {});
          const cap = gestes.capitaliser(tx, p, {
            ...(p.shared ? { shared: true, origin: ETATS.partageOrigine.apport, goalId: null, authorId: input._authorId ?? null } : {}),
            amountCents: disposalValueCents,
            date: disposalDate,
            label: `Cession actif : ${a.label}`,
            sourceKind: 'asset_disposal',
            sourceId: a.id,
          });
          capitalizationId = cap.id;
        }
        return { assetId: a.id, capitalizationId };
      });
      const state = socle.stateOf(ctx);
      return { capitalizationId, asset: assetView(state, om.owned(state, 'asset', id, ctx.userId), { withValuations: true }) };
    },
  };
}
