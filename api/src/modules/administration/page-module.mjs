// La page de configuration d'un module (`/admin/<Module>`) : ce qu'il est, ses paramètres, et, s'il sert des applications,
// ce que chacune attend de lui. Le module se demande par son identifiant, son nom ou l'un de ses alias. Les libellés, formules
// et listes, qui ont leur propre page dans Réglages, sont seulement comptés ici.
import { fail } from '../../moteur/m_erreurs.mjs';
import { FAMILLES_REGLAGES, familleDuParametre } from '../../moteur/m_reglages/m_droits.mjs';

const estUneListe = (key) => key.startsWith('liste.');
/** La page de Réglages qui édite déjà ce paramètre avec son propre écran, ou `null` : il se règle sur la page du module. */
const pageDeReglages = ({ key, type }) => {
  if (type === 'formula') return FAMILLES_REGLAGES.find((f) => f.key === 'calculs');
  const famille = estUneListe(key) ? 'formats' : familleDuParametre(key);
  return estUneListe(key) || ['calculs', 'vocabulaire'].includes(famille) ? FAMILLES_REGLAGES.find((f) => f.key === famille) : null;
};
/** Ce paramètre se règle-t-il sur la page de son module ? (Contrôle du pilotage : chaque paramètre a sa page.) */
export const seRegleSurSonModule = (def) => !pageDeReglages(def);

export function createPageModule(socle, { auteur, revisionAttendue }) {
  const { om, parameters, registry } = socle;
  const apps = () => socle.servicesApps;

  function moduleDe(nom) {
    const m = registry.moduleNomme(nom);
    if (!m) fail('NOT_FOUND', 'Aucun module ne porte ce nom.', { module: nom });
    return m;
  }

  /** Une application vue de sa propre page : sa signature, ses groupes, et les services qu'elle appelle. */
  function applicationDe(m) {
    const app = apps().application(m.id);
    if (!app) return null;
    return {
      ...app,
      services: (m.servicesAppeles ?? []).map((id) => {
        const service = registry.modules.get(id);
        return { id, label: service.label, reglages: [...parameters.defs.values()].filter((d) => d.module === id && d.modulableParApplication).length };
      }),
    };
  }

  function detail(ctx, nom) {
    const m = moduleDe(nom);
    const state = socle.stateOf(ctx);
    const parametres = [];
    const ailleurs = new Map();
    for (const d of parameters.defs.values()) {
      if (d.module !== m.id) continue;
      const page = pageDeReglages(d);
      if (!page) parametres.push(parameters.effective(state, d.key));
      else ailleurs.set(page.key, { page: page.page, label: page.label, nombre: (ailleurs.get(page.key)?.nombre ?? 0) + 1 });
    }
    return {
      module: registry.describe().find((x) => x.id === m.id),
      parametres,
      ailleurs: [...ailleurs.values()],
      application: applicationDe(m),
      applications: apps().applicationsDuService(state, m.id),
    };
  }

  /**
   * Écrit le comportement qu'une application attend d'un module. Les profils sont relus avant (un autre serveur a pu les
   * changer) et après (cette réponse et la requête suivante suivent la nouvelle valeur).
   */
  async function ecrire(ctx, commande, input, geste) {
    const by = auteur(ctx);
    const expectedRevision = revisionAttendue(input);
    await apps().recharger();
    try {
      return await om.command(commande, null, input, (tx) => ({ parameter: geste(tx, { expectedRevision, by, note: input?.note ?? null }) }), { anonymous: true });
    } finally {
      await apps().recharger();
    }
  }

  return {
    moduleDetail: detail,
    setAppParameter: (ctx, nom, appId, key, input) => {
      const moduleId = moduleDe(nom).id;
      return ecrire(ctx, 'setAppParameter', input, (tx, suite) => apps().ecrire(tx, { appId, moduleId, key, value: input?.value, ...suite }));
    },
    resetAppParameter: (ctx, nom, appId, key, input) => {
      const moduleId = moduleDe(nom).id;
      return ecrire(ctx, 'resetAppParameter', input, (tx, suite) => apps().retablir(tx, { appId, moduleId, key, ...suite }));
    },
  };
}
