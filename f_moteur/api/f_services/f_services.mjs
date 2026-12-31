// MOTEUR DE FINANCEMENT F5 — Services : chaque levier a une adresse neutre (méthode, chemin), sans dépendre d'aucun serveur web. Un site
// Node, un autre langage derrière une passerelle ou une ligne de commande appellent les mêmes.
import { F_PARTS } from '../../shared/f_manifest.mjs';
import { f_localized } from '../../shared/f_messages.mjs';
import { f_query } from '../f_storage/f_database.mjs';

const f_segments = (path) => path.split('/').filter(Boolean);
const f_shape = ({ method, path }) => `${method} /${f_segments(path).map((segment) => (segment.startsWith(':') ? ':' : segment)).join('/')}`;

export function f_mount({ registry, storage, objects }, { assembly, parts }) {
  const { fail, locale } = registry;
  const { organs } = assembly.catalog;
  const words = (text) => f_localized(text, locale);

  // ---------- adresses ----------

  /** Les leviers à adresse, ceux des organes puis ceux des fournisseurs. `run(ctx, ...paramètres du chemin, input)`. */
  function collectRoutes() {
    const own = organs.flatMap((organ) => Object.entries(organ.levers ?? {}).filter(([, { path }]) => path).map(([name, lever]) => ({ ...lever, name, organ: organ.code, run: parts[organ.id][name.slice('F_EXT_L_'.length)] })));
    const plugged = assembly.levers.map(({ name, provider, value }) => ({ ...(typeof value === 'function' ? value(parts) : value), name, provider }));
    const seen = new Set();
    return [...own, ...plugged].filter(({ run }) => run !== null).map((route) => {
      const shape = f_shape(route);
      if (typeof route.run !== 'function' || seen.has(shape)) throw new Error(`${route.name} : ${seen.has(shape) ? `l’adresse « ${shape} » est déjà prise` : 'fonction « run » attendue'}.`);
      seen.add(shape);
      return Object.freeze({ ...route, label: words(route.label) });
    });
  }
  let collected = null;
  const routes = () => (collected ??= Object.freeze(collectRoutes()));

  /** Valeurs des paramètres d'un chemin, ou `null` s'il ne correspond pas. */
  function match(route, segments, path) {
    const expected = f_segments(route.path);
    if (expected.length !== segments.length || !expected.every((part, i) => part.startsWith(':') || part === segments[i])) return null;
    return segments.filter((_, i) => expected[i].startsWith(':')).map((segment) => {
      try {
        return decodeURIComponent(segment);
      } catch {
        fail('VALIDATION', 'field.choice', { field: 'path', path });
      }
    });
  }

  /**
   * Appelle un levier par son adresse.
   * @param {{ userId: string }} ctx
   * @param {{ method: string, path: string, query?: Record<string, any>, body?: Record<string, any> }} request
   */
  async function handle(ctx, { method, path, query = {}, body = {} }) {
    const segments = f_segments(path);
    for (const route of routes()) {
      const values = route.method === method ? match(route, segments, path) : null;
      if (values) return route.run(ctx, ...values, method === 'GET' ? query : body);
    }
    return fail('NOT_FOUND', 'route.unknown', { method, path });
  }

  // ---------- description et contrôle ----------

  const namesOf = (section) => Object.keys(section ?? {});
  const described = (section) => Object.entries(section ?? {}).map(([name, { label, purpose }]) => ({ name, label: words(label), ...(purpose ? { purpose: words(purpose) } : {}) }));

  /** F_EXT_L_describe — ce que ce moteur sait faire, tiré de ses fiches : ses parties, ses organes et leurs pistons. */
  function describe() {
    const pistons = assembly.catalog.pistons;
    return {
      parts: Object.entries(F_PARTS).filter(([id]) => organs.some((organ) => organ.part === id)).map(([id, { label, purpose }]) => ({ id, label: words(label), purpose: words(purpose) })),
      organs: organs.map((organ) => ({
        code: organ.code, id: organ.id, part: organ.part, label: words(organ.label), purpose: words(organ.purpose),
        kinds: described(organ.kinds), settings: described(organ.settings), formulas: described(organ.formulas),
        lists: namesOf(organ.lists), readings: namesOf(organ.readings),
        pistons: {
          stages: [...namesOf(organ.buses), ...pistons.filter((piston) => piston.organ === organ.code).map((piston) => piston.name)],
          sockets: namesOf(organ.sockets).map((name) => ({ name, plugged: Object.hasOwn(assembly.plugs, name) })),
          guards: described(organ.guards), hooks: described(organ.hooks),
          levers: routes().filter((route) => route.organ === organ.code).map(({ name, method, path, label }) => ({ name, method, path, label })),
        },
      })),
      plugged: {
        stages: pistons.filter((piston) => piston.provider).map(({ name, provider }) => ({ name, provider })),
        guards: assembly.guards.map(({ name, provider }) => ({ name, provider })),
        hooks: assembly.hooks.map(({ name, provider }) => ({ name, provider })),
        levers: routes().filter((route) => route.provider).map(({ name, provider, method, path, label }) => ({ name, provider, method, path, label })),
      },
    };
  }

  const loadIntegrity = async ({ client }) => (await f_query(client, storage.names.sql('SELECT i.problem, i.kind, i.signature FROM "F_VIEW_integrity" i ORDER BY i.problem, i.signature'))).rows;

  /**
   * F_EXT_L_inspect — contrôle : la base porte-t-elle tout le moteur et rien que lui (`objects`), et les données de chaque organe se
   * tiennent-elles (`checks`) ? Un organe a son contrôle quand il donne `probe(view)` → { label, seen, anomalies: [{ id, message }] }.
   */
  const inspect = (ctx) => objects.read(ctx, (view) => ({
    objects: objects.need ? objects.need(view, 'integrity', loadIntegrity) : [],
    checks: organs.filter((organ) => parts[organ.id].probe).map((organ) => ({ organ: organ.code, ...parts[organ.id].probe(view) })),
  }));

  return { routes, handle, describe, inspect };
}
