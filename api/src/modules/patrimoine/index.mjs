import { patrimoineLectures } from './lectures.mjs';
import { objectsWith, tous } from '../../../../m_moteur/api/m_storage/m_memory_index.mjs';
// Patrimoine Management (niveau 2, middleware). Un Patrimoine unique par user (PAT-01), relié au
// Budget « Projet de vie » et à la même racine noyau. Son stock évolue par capitalisations : le
// résultat signé d'une période close y est transféré une seule fois. Le stock peut être négatif.
// Ses interfaces sont des interfaces de test.
import { CALENDAR_PATRIMOINE } from './calendar-default.mjs';
import { ouvrirEpargnePartagee, partageSchema } from './partage.mjs';
import { gestesDuPatrimoine, patrimoineDe } from './gestes.mjs';
import { CADENCES, CADENCE_LABEL } from '../cycle/api.mjs';
import { CADENCE_APPORT_PARAMETER, createObjectives, objectiveCents } from './objectives.mjs';
import { ASSET_PARAMETERS, contributionsCoherentes, createAssets } from './assets.mjs';
import { fail } from '../../../../m_moteur/api/m_errors.mjs';
import { garderFige } from '../../../../m_moteur/api/m_settings/m_frozen_fields.mjs';
import { check } from '../../../../m_moteur/api/m_objects/m_inspector.mjs';
import { date, money } from '../../../../m_moteur/api/m_validation.mjs';

import { euros as toEuros } from '../../../../m_moteur/api/m_clock.mjs';

const patrimoineOfCtx = (ctx, socle) => (ctx.patrimoineId ? socle.om.get(ctx.state, 'patrimoine', ctx.patrimoineId) : null);

/** Capitalisations prises en compte : toutes celles datées au plus tard à la date d'arrêté du contexte. */
function capitalizationsOf(state, socle, patrimoineId, asOf) {
  return socle.om
    .list(state, 'capitalization', (c) => c.patrimoineId === patrimoineId && (!asOf || c.date <= asOf))
    .sort((a, b) => a.date.localeCompare(b.date));
}

export default {
  id: 'patrimoine',
  // Lectures nommées : chaque lot calculé par la base, déclaré ici (socle/data/lectures.mjs).
  lectures: patrimoineLectures,
  label: 'Patrimoine Management',
  level: 2,
  role: 'metier',
  dependsOn: ['users', 'core', 'cycle'],
  // Une épargne partagée s'ouvre au nom de l'application qui la demande : tous ses gestes gardent sa signature.
  facades: ['ouvrirPartage'],
  // P4 · Lecture déclarée.
  reads: ['user', 'coreProject'],
  parameters: [
    {
      // L'horizon et l'inflation proposés sont déjà des réglages du site (Réglages › Bornes de saisie).
      key: CADENCE_APPORT_PARAMETER, group: 'Patrimoine Management', type: 'text', scope: 'global', default: 'monthly',
      choices: [...CADENCES], choiceLabels: Object.fromEntries(CADENCES.map((c) => [c, CADENCE_LABEL[c]])),
      label: 'Rythme des versements proposé',
      description: 'Le rythme déjà choisi quand on simule des versements vers son patrimoine. Un rythme choisi par une personne reste le sien.',
    },
    ...ASSET_PARAMETERS,
  ],
  M_EXT_sql: [
    {
      bus: 'M_EXT_0_events',
      tablesRequises: ['PT_life_goals'],
      sql: `SELECT g.user_id, g.id, 'goal'::text AS sorte,
                   coalesce(g.date, g."targetDate") AS date_evt,
                   coalesce(g.label, g.title) AS libelle,
                   coalesce(g.type, g.status) AS statut,
                   NULL::text AS conteneur_id, NULL::text AS element_id,
                   coalesce(g."targetTodayCents", g."targetCents") AS montant
            FROM "PT_life_goals" g
            WHERE coalesce(g.date, g."targetDate") IS NOT NULL AND NOT coalesce(g.removed, false) AND g.shared IS NOT TRUE`,
    },
  ],
  M_EXT_G_FrozenStartPoint: {
    kind: 'patrimoine',
    mode: 'update',
    verifier(_tx, donnees, courant) {
      // Le point de départ est une fondation : posé une fois, seul l'administrateur le corrige (Réglages › Champs saisis).
      if ('openingStockCents' in donnees) garderFige(courant, 'openingStockCents', donnees.openingStockCents, 'openingStock');
      if ('openingDate' in donnees) garderFige(courant, 'openingDate', donnees.openingDate, 'openingDate');
    },
  },
  M_EXT_C_schema: partageSchema,
  // `coreProjectId` : toujours présent hors partage (contrôles g_PT_patrimoines_racine et g_PT_life_goals_racine).
  kinds: {
    lifeGoal: { collection: 'lifeGoals', prefix: 'obj', reserve: 'shared', label: 'Objectif de projection', references: { patrimoineId: { kind: 'patrimoine', required: true }, coreProjectId: { kind: 'coreProject' } } },
    patrimoine: {
      collection: 'patrimoines',
      prefix: 'pat',
      reserve: 'shared',
      label: 'Patrimoine',
      references: { principalBudgetId: { kind: 'budget', required: true }, coreProjectId: { kind: 'coreProject' } },
    },
    capitalization: {
      collection: 'capitalizations',
      prefix: 'cap',
      reserve: 'shared',
      label: 'Capitalisation',
      references: { patrimoineId: { kind: 'patrimoine', required: true }, goalId: { kind: 'lifeGoal' }, authorId: { kind: 'budgetParticipant' } },
    },
    asset: {
      collection: 'assets',
      prefix: 'ast',
      label: 'Actif patrimonial',
      references: { patrimoineId: { kind: 'patrimoine', required: true }, coreProjectId: { kind: 'coreProject' } },
    },
    assetValuation: {
      collection: 'assetValuations',
      prefix: 'val',
      label: 'Réévaluation d’actif',
      references: { assetId: { kind: 'asset', required: true } },
    },
  },

  variables: [
    {
      name: 'patrimoine.stockOuverture',
      label: "Stock d'ouverture",
      unit: 'EUR',
      description: "Stock du Patrimoine à la date d'ouverture, saisi à la création ou plus tard. Inconnu tant qu'il n'est pas renseigné.",
      resolve(ctx, socle) {
        const p = patrimoineOfCtx(ctx, socle);
        if (!p) return { value: null, note: 'Aucun Patrimoine dans le contexte' };
        return {
          value: toEuros(p.openingStockCents),
          sources: [{ id: p.id, kind: 'patrimoine', label: "Stock d'ouverture", amount: toEuros(p.openingStockCents), date: p.openingDate }],
          note: p.openingStockCents === null ? "Stock d'ouverture non renseigné" : null,
        };
      },
    },
    {
      name: 'patrimoine.resultatsCapitalises',
      label: 'Résultats capitalisés',
      unit: 'EUR',
      description: 'Somme des résultats de périodes closes transférés au Patrimoine (capitalisations), à la date du jour.',
      resolve(ctx, socle) {
        const p = patrimoineOfCtx(ctx, socle);
        if (!p) return { value: null, note: 'Aucun Patrimoine dans le contexte' };
        const caps = capitalizationsOf(ctx.state, socle, p.id, ctx.asOf);
        return {
          value: toEuros(socle.lecture(ctx.state, 'running').get(caps.at(-1)?.id)?.cumulativeCents ?? 0),
          sources: caps.map((c) => ({ id: c.id, kind: 'capitalization', label: c.label, amount: toEuros(c.amountCents), date: c.date })),
          note: caps.length ? null : 'Aucune période close',
        };
      },
    },
    {
      name: 'patrimoine.objectif',
      label: 'Objectif de patrimoine',
      unit: 'EUR',
      description: '[P] Montant visé (C10 : information seule, aucune règle ne s’y attache).',
      resolve(ctx, socle) {
        const p = patrimoineOfCtx(ctx, socle);
        if (!p) return { value: null, note: 'Aucun Patrimoine dans le contexte' };
        return {
          value: toEuros(p.objectiveCents),
          sources: [{ id: p.id, kind: 'patrimoine', label: 'Objectif', amount: toEuros(p.objectiveCents), date: null }],
          note: p.objectiveCents === null ? 'Objectif non renseigné' : null,
        };
      },
    },
  ],

  extensions: {
    calendarDefaults: () => ({ patrimoine: { ordre: 30, configuration: CALENDAR_PATRIMOINE } }),
    /** Champs figés (socle/champs-figes.mjs) : le point de départ du patrimoine, montant et date, posé une fois. */
    champsFiges: (socle) => [
      {
        champ: 'openingStock', kind: 'patrimoine', field: 'openingStockCents', type: 'money',
        enregistrementDe: (state, userId) => socle.om.list(state, 'patrimoine', (x) => x.userId === userId && !x.shared)[0] ?? null,
        valider: (v) => money('openingStock', v, { signed: true }),
        corriger: (tx, record, patch) => socle.modules.patrimoine.corrigerChampFige(tx, record, patch),
        lire: toEuros,
      },
      {
        champ: 'openingDate', kind: 'patrimoine', field: 'openingDate', type: 'date',
        enregistrementDe: (state, userId) => socle.om.list(state, 'patrimoine', (x) => x.userId === userId && !x.shared)[0] ?? null,
        valider: (v) => date('openingDate', v, { required: true }),
        corriger: (tx, record, patch) => socle.modules.patrimoine.corrigerChampFige(tx, record, patch),
      },
    ],
    /** Les objets de ce middleware qui tiennent ce projet noyau pour racine (consommé par Budget, BUD-BR-01). */
    rootHolders(state, projectId, socle) {
      return socle.om.list(state, 'patrimoine', (x) => x.coreProjectId === projectId).map((x) => x.id);
    },
    coreProjectContext(state, projectId, socle) {
      const p = socle.om.list(state, 'patrimoine', (x) => x.coreProjectId === projectId)[0];
      return p ? { enrichment: { patrimoineId: p.id } } : {};
    },
  },

  migrations: [
    {
      from: ['j1-store/0.2'],
      id: 'patrimoine-champs-stock',
      description: "Stock d'ouverture, date et objectif ajoutés comme inconnus (null) : aucune valeur n'est inventée.",
      apply(draft, tx) {
        return tous(draft.patrimoines)
          .filter((p) => !('openingStockCents' in p))
          .map((p) => {
            Object.assign(p, { label: p.label ?? 'Patrimoine', openingStockCents: null, openingDate: null, objectiveCents: null });
            tx.updated.push({ kind: 'patrimoine', id: p.id });
            return `${p.id} : stock d'ouverture et objectif à renseigner`;
          });
      },
    },
  ],

  setup(socle) {
    const { om } = socle;
    const patrimoineOf = (state, userId) => patrimoineDe(om, state, userId);
    const gestes = gestesDuPatrimoine(om);

    const objectives = createObjectives(socle, gestes);
    const assets = createAssets(socle, gestes);
    const view = (state, p) => {
      const caps = capitalizationsOf(state, socle, p.id);
      const capitalizedCents = socle.lecture(state, 'wealth').get(p.id)?.capitalizedCents ?? 0;
      return {
        patrimoine: {
          ...p,
          openingStock: toEuros(p.openingStockCents),
          objective: toEuros(p.objectiveCents),
          projectionSettings: objectives.projectionSettingsOf(state, p.id),
        },
        capitalizations: caps.map((c) => ({
          ...c,
          amount: toEuros(c.amountCents),
          source: c.sourceKind ? { kind: c.sourceKind, id: c.sourceId ?? null } : null,
        })),
        // Lecture brute de test ; les chiffres présentés à l'utilisateur passent par les métriques BPM.
        raw: { openingStock: toEuros(p.openingStockCents), capitalized: toEuros(capitalizedCents) },
      };
    };

    /** Point de départ et cible d'un patrimoine, tels qu'une saisie les donne. */
    const champsDuPatrimoine = (input) => ({
      ...('openingStock' in input ? { openingStockCents: money('openingStock', input.openingStock, { nullable: true, signed: true }) } : {}),
      ...('openingDate' in input ? { openingDate: date('openingDate', input.openingDate) } : {}),
      ...('objective' in input ? { objectiveCents: objectiveCents(input.objective) } : {}),
    });

    return {
      ...objectives,
      ...assets,
      patrimoineOf,
      /** Épargne d'un budget tenu à plusieurs, ouverte par une application (partage.mjs). */
      ouvrirPartage: ouvrirEpargnePartagee(socle, gestes, assets),

      /** Patrimoine unique du user (PAT-01) : même racine noyau que le Budget « Projet de vie ». */
      buildPatrimoine(tx, { coreProjectId, principalBudgetId, openingStock, openingDate, objective }) {
        if (patrimoineOf(tx.draft, tx.userId)) fail('UNIQUENESS_VIOLATION', 'Ce user possède déjà son Patrimoine.', { userId: tx.userId });
        // Indépendance des middlewares : l'ancre de vie est fournie par extension, Patrimoine ne lit pas Budget.
        const anchor = socle.registry.extensions('lifeAnchor').map((find) => find(tx.draft, tx.userId, socle)).find(Boolean);
        if (!anchor || anchor.id !== principalBudgetId || anchor.coreProjectId !== coreProjectId) {
          fail('INCOMPATIBLE_REFERENCE', 'Le Patrimoine partage la racine noyau du Budget « Projet de vie ».', { principalBudgetId });
        }
        return gestes.ouvrir(tx, { label: 'Patrimoine', coreProjectId, principalBudgetId, ...champsDuPatrimoine({ openingStock, openingDate, objective }) });
      },

      /** Capitalisation d'un résultat signé (peut être nul ou négatif) ; `source` désigne l'objet d'origine. */
      buildCapitalization(tx, { patrimoineId, source, ...ligne }) {
        return gestes.capitaliser(tx, om.owned(tx.draft, 'patrimoine', patrimoineId, tx.userId), { ...ligne, sourceKind: source?.kind ?? null, sourceId: source?.id ?? null });
      },

      /** Correction d'un champ figé par l'administration (socle/champs-figes.mjs) : l'écriture reste celle de Patrimoine. */
      corrigerChampFige(tx, record, patch) {
        return om.update(tx, om.owned(tx.draft, 'patrimoine', record.id, tx.userId), patch);
      },

      patchPatrimoine(tx, id, input = {}) {
        const p = om.owned(tx.draft, 'patrimoine', id, tx.userId);
        const patch = champsDuPatrimoine(input);
        for (const garde of socle.registry.m_guards('patrimoine', 'update')) garde(tx, patch, p, socle);
        om.update(tx, p, patch);
        return p;
      },

      async updatePatrimoine(ctx, id, input = {}) {
        await om.M_EXT_L_mutate('updatePatrimoine', ctx, input, {
          kind: 'patrimoine',
          mode: 'update',
          id,
          expectedRevision: true,
          fields: () => champsDuPatrimoine(input),
          apres: () => ({ patrimoineId: id }),
        });
        return view(socle.stateOf(ctx), om.get(socle.stateOf(ctx), 'patrimoine', id));
      },

      read(ctx) {
        const state = socle.stateOf(ctx);
        const p = patrimoineOf(state, om.requireUser(state, ctx));
        if (!p) fail('NOT_FOUND', 'Aucun Patrimoine pour ce user.');
        return view(state, p);
      },
    };
  },

  checks(state, socle) {
    const out = [];
    for (const u of tous(state.users)) {
      const pats = objectsWith(state.patrimoines, 'userId', u.id).filter((x) => !x.shared);
      const p = pats[0];
      const anchor = p ? socle.registry.extensions('lifeAnchor').map((find) => find(state, u.id, socle)).find(Boolean) : null;
      const shared = !p || (anchor?.id === p.principalBudgetId && anchor.coreProjectId === p.coreProjectId);
      out.push(check('PAT-01', 'integrity', 'patrimoine', `Patrimoine unique pour ${u.label}, racine partagée avec le Budget « Projet de vie »`, '≤ 1 Patrimoine ; racine commune', `${pats.length} Patrimoine ; racine ${p ? (shared ? 'commune' : 'différente') : 'sans objet'}`, pats.length <= 1 && shared ? 'passed' : 'failed', pats.map((x) => x.id)));
    }
    for (const g of tous(state.lifeGoals).filter((x) => !x.shared)) {
      const p = socle.om.get(state, 'patrimoine', g.patrimoineId);
      const linked = p && p.userId === g.userId && p.coreProjectId === g.coreProjectId;
      out.push(check('PAT-OBJ-01', 'integrity', 'patrimoine', `Objectif ${g.label} relié au patrimoine et à sa racine noyau`, 'même user et même racine', linked ? 'relié' : 'liaison incohérente', linked ? 'passed' : 'failed', [g.id, g.patrimoineId, g.coreProjectId].filter(Boolean)));
    }
    for (const a of tous(state.assets)) {
      const p = socle.om.get(state, 'patrimoine', a.patrimoineId);
      const ok = Boolean(p && p.userId === a.userId && contributionsCoherentes(a));
      out.push(check('PAT-ACTIF-01', 'integrity', 'patrimoine', `Actif ${a.label} relié au patrimoine et contributions cohérentes`, 'patrimoine + budget = acquisition', ok ? 'cohérent' : 'écart détecté', ok ? 'passed' : 'failed', [a.id, a.patrimoineId].filter(Boolean)));
    }
    return out;
  },

  debug: {
    views(state, scope) {
      const inScope = (o) => scope === 'all' || o.userId === scope;
      return {
        capitalisations: tous(state.capitalizations)
          .filter((c) => inScope(c) && !c.shared)
          .map((c) => ({ capitalizationId: c.id, userId: c.userId, patrimoineId: c.patrimoineId, amount: toEuros(c.amountCents), date: c.date, label: c.label, sourceId: c.sourceId ?? null })),
      };
    },
    csv: {
      'capitalisations.csv': { view: 'capitalisations', columns: ['capitalizationId', 'userId', 'patrimoineId', 'amount', 'date', 'label', 'sourceId'] },
    },
  },

  routes(socle) {
    const s = socle.modules.patrimoine;
    return [
      ['GET', '/api/patrimoine', ({ ctx }) => s.read(ctx)],
      ['PUT', '/api/patrimoine/:id', ({ ctx, params, body }) => s.updatePatrimoine(ctx, params.id, body), { lotsApres: ['wealth', 'running'] }],
    ];
  },
};
