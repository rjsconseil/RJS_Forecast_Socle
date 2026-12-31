// MOTEUR 2IAM (2M5) — Services runtime (Partie I · Général) : routeur neutre de leviers, introspection complète et traducteurs optionnels.
import { _2M_PARTS } from '../../shared/2m_manifest.mjs';
import { _2m_localized } from '../../shared/2m_messages.mjs';

const _2m_segments = (path) => String(path).split('/').filter(Boolean);
const _2m_shape = ({ method, path }) => `${method} /${_2m_segments(path).map((s) => (s.startsWith(':') ? ':' : s)).join('/')}`;

export function _2m_mount({ registry, storage, objects }, { assembly, parts }) {
  const { fail, locale } = registry;
  const { organs } = assembly.catalog;
  const words = (entry) => _2m_localized(entry, locale);
  const hostTranslator = assembly.plugs['2M_EXT_T_host'] ?? null;
  const textTranslator = assembly.plugs['2M_EXT_T_texts'] ?? null;
  const traceEmitter = assembly.plugs['2M_EXT_E_trace'] ?? null;

  function collectRoutes() {
    const own = organs.flatMap((organ) => Object.entries(organ.levers ?? {})
      .filter(([, lever]) => lever.path)
      .map(([name, lever]) => ({
        ...lever,
        name,
        organ: organ.code,
        run: parts[organ.id][name.slice('2M_EXT_L_'.length)],
      })));
    const plugged = assembly.levers.map(({ name, provider, value }) => ({
      ...(typeof value === 'function' ? value(parts) : value),
      name,
      provider,
    }));
    const seen = new Set();
    return [...own, ...plugged].filter(({ run }) => run !== null).map((route) => {
      const shape = _2m_shape(route);
      if (typeof route.run !== 'function' || seen.has(shape)) {
        throw new Error(`${route.name} : ${seen.has(shape) ? `l’adresse « ${shape} » est déjà prise` : 'fonction « run » attendue'}.`);
      }
      seen.add(shape);
      return Object.freeze({ ...route, label: words(route.label) });
    });
  }

  let cachedRoutes = null;
  const routes = () => (cachedRoutes ??= Object.freeze(collectRoutes()));

  function match(route, segments, path) {
    const expected = _2m_segments(route.path);
    if (expected.length !== segments.length || !expected.every((p, i) => p.startsWith(':') || p === segments[i])) return null;
    return segments.filter((_, i) => expected[i].startsWith(':')).map((segment) => {
      try {
        return decodeURIComponent(segment);
      } catch {
        fail('VALIDATION', 'field.choice', { field: 'path', path });
      }
    });
  }

  async function emitTrace(event) {
    if (typeof traceEmitter === 'function') await traceEmitter(event);
    for (const extra of assembly.emitters) {
      if (typeof extra.value === 'function') await extra.value(event);
    }
  }

  async function handle(ctx, { method, path, query = {}, body = {} }) {
    const segments = _2m_segments(path);
    for (const route of routes()) {
      const values = route.method === method ? match(route, segments, path) : null;
      if (values) {
        const result = await route.run(ctx, ...values, method === 'GET' ? query : body);
        await emitTrace({ at: registry.clock(), route: route.name, method, path });
        return result;
      }
    }
    return fail('NOT_FOUND', 'route.unknown', { method, path });
  }

  const described = (section) => Object.entries(section ?? {}).map(([name, meta]) => ({
    name,
    label: words(meta?.label ?? name),
    ...(meta?.purpose ? { purpose: words(meta.purpose) } : {}),
  }));

  /** 2M_EXT_L_describe — Décrit les deux parties, tous les organes, genres, filtres, formules, lectures, prises et pistons. */
  function describe() {
    const pistons = assembly.catalog.pistons ?? [];
    return {
      parts: Object.entries(_2M_PARTS)
        .filter(([id]) => organs.some((organ) => organ.part === id))
        .map(([id, meta]) => ({ id, label: words(meta.label), purpose: words(meta.purpose) })),
      organs: organs.map((organ) => ({
        code: organ.code,
        id: organ.id,
        part: organ.part,
        label: words(organ.label),
        purpose: words(organ.purpose),
        kinds: described(organ.kinds),
        lists: Object.keys(organ.lists ?? {}),
        filters: Object.keys(organ.filters ?? {}),
        settings: described(organ.settings),
        formulas: described(organ.formulas),
        readings: Object.keys(organ.readings ?? {}),
        buses: Object.keys(organ.buses ?? {}).map((name) => ({
          name,
          plugged: assembly.branches.some((b) => b.bus === name),
        })),
        pistons: pistons.filter((p) => p.organ === organ.code).map(({ name, stage }) => ({ name, stage })),
        sockets: Object.keys(organ.sockets ?? {}).map((name) => ({ name, plugged: Object.hasOwn(assembly.plugs, name) })),
        guards: described(organ.guards),
        hooks: described(organ.hooks),
        levers: routes().filter((r) => r.organ === organ.code).map(({ name, method, path, label }) => ({ name, method, path, label })),
      })),
      plugged: {
        branches: assembly.branches.map(({ bus, provider }) => ({ bus, provider })),
        stages: pistons.filter((p) => p.provider).map(({ name, stage, provider }) => ({ name, stage, provider })),
        guards: assembly.guards.map(({ name, provider }) => ({ name, provider })),
        hooks: assembly.hooks.map(({ name, provider }) => ({ name, provider })),
        levers: routes().filter((r) => r.provider).map(({ name, provider, method, path, label }) => ({ name, provider, method, path, label })),
      },
    };
  }

  const loadIntegrity = (scope) => async ({ client }) => {
    const clause = scope === 'all' ? '' : " WHERE i.scope = 'schema'";
    const { rows } = await storage.query(
      client,
      storage.names.sql(`SELECT i.problem, i.kind, i.signature, i.scope FROM "2M_VIEW_integrite" i${clause} ORDER BY i.problem, i.signature`),
    );
    return rows;
  };

  /**
   * 2M_EXT_L_inspect — Inspecte l'intégrité SQL du schéma (`2M_VIEW_integrite`) et les sondes synchrones `probe(view)`
   * de chaque organe, via `objects.read()` (compatible PG 17 ET hôte externe mémoire `2M_EXT_C_host`).
   */
  function inspect(ctx = {}, { scope = 'schema' } = {}) {
    const effectiveCtx = (ctx?.scopeId ?? ctx?.userId ?? ctx?.actorId) ? ctx : { scopeId: '__inspect__', ...ctx };
    return objects.read(effectiveCtx, (view) => {
      const integrityRows = objects.need ? objects.need(view, `integrity:${scope}`, loadIntegrity(scope)) : [];
      const checks = organs
        .filter((organ) => typeof parts[organ.id]?.probe === 'function')
        .map((organ) => ({ organ: organ.code, ...parts[organ.id].probe(view) }));
      return { schema: storage.names.schema, ok: integrityRows.length === 0, objects: integrityRows, checks };
    });
  }

  function translateText(key, fallback) {
    if (typeof textTranslator === 'function') return textTranslator(key, fallback, locale);
    return fallback ?? registry.text(key);
  }

  return {
    routes,
    handle,
    describe,
    inspect,
    hostTranslator,
    translateText,
    emitTrace,
  };
}
