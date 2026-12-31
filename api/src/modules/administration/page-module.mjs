// La page de configuration d'un module (`/admin/<Module>`) : ce qu'il est, ses paramètres, et, s'il sert des applications,
// ce que chacune attend de lui. Le module se demande par son identifiant, son nom ou l'un de ses alias. Les libellés, formules
// et listes, qui ont leur propre page dans Réglages, sont seulement comptés ici.
// Supporte nativement les modules hébergés sur un moteur secondaire (ex. Moteur 2 "Program" pour Pilotage Programme).
import { fail } from '../../../../m_moteur/api/m_errors.mjs';
import { FAMILLES_REGLAGES, familleDuParametre } from '../../../../m_moteur/api/m_settings/m_rights.mjs';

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
  /** Résout un module par nom/id/alias sur le moteur principal ou l'un des moteurs secondaires branchés. */
  function resoudreModule(nom) {
    const direct = socle.registry.moduleNomme(nom);
    if (direct) return { cible: socle, m: direct, moteurNom: 'principal' };
    for (const [moteurNom, autre] of Object.entries(socle.moteursSecondaires ?? {})) {
      const trouve = autre?.registry?.moduleNomme(nom);
      if (trouve) return { cible: autre, m: trouve, moteurNom };
    }
    fail('NOT_FOUND', 'Aucun module ne porte ce nom.', { module: nom });
  }

  /** Une application vue de sa propre page : sa signature, ses groupes, et les services qu'elle appelle. */
  function applicationDe(cible, m) {
    const app = cible.servicesApps.application(m.id);
    if (!app) return null;
    return {
      ...app,
      services: (m.servicesAppeles ?? []).map((id) => {
        const service = cible.registry.modules.get(id);
        return {
          id,
          label: service.label,
          reglages: [...cible.parameters.defs.values()].filter((d) => d.module === id && d.modulableParApplication).length,
        };
      }),
    };
  }

  function construireDetail(cible, m, moteurNom, state) {
    const parametres = [];
    const ailleurs = new Map();
    for (const d of cible.parameters.defs.values()) {
      if (d.module !== m.id) continue;
      const page = pageDeReglages(d);
      if (!page) parametres.push(cible.parameters.effective(state, d.key));
      else ailleurs.set(page.key, { page: page.page, label: page.label, nombre: (ailleurs.get(page.key)?.nombre ?? 0) + 1 });
    }
    const desc = cible.registry.describe().find((x) => x.id === m.id);
    return {
      module: moteurNom === 'principal' ? desc : { ...desc, moteur: moteurNom },
      parametres,
      ailleurs: [...ailleurs.values()],
      application: applicationDe(cible, m),
      applications: cible.servicesApps.applicationsDuService(state, m.id),
    };
  }

  function detail(ctx, nom) {
    const { cible, m, moteurNom } = resoudreModule(nom);
    if (cible === socle) {
      return construireDetail(socle, m, moteurNom, socle.stateOf(ctx));
    }
    return cible.store.withinSystem(() => construireDetail(cible, m, moteurNom, cible.stateOf(null)));
  }

  /**
   * Écrit le comportement qu'une application attend d'un module. Les profils sont relus avant (un autre serveur a pu les
   * changer) et après (cette réponse et la requête suivante suivent la nouvelle valeur).
   */
  async function ecrire(cible, ctx, commande, input, geste) {
    const by = auteur(ctx);
    const expectedRevision = revisionAttendue(input);
    const apps = cible.servicesApps;
    await apps.recharger();
    try {
      return await cible.om.command(commande, null, input, (tx) => ({ parameter: geste(tx, apps, { expectedRevision, by, note: input?.note ?? null }) }), { anonymous: true });
    } finally {
      await apps.recharger();
    }
  }

  return {
    moduleDetail: detail,
    setAppParameter: (ctx, nom, appId, key, input) => {
      const { cible, m } = resoudreModule(nom);
      return ecrire(cible, ctx, 'setAppParameter', input, (tx, apps, suite) => apps.ecrire(tx, { appId, moduleId: m.id, key, value: input?.value, ...suite }));
    },
    resetAppParameter: (ctx, nom, appId, key, input) => {
      const { cible, m } = resoudreModule(nom);
      return ecrire(cible, ctx, 'resetAppParameter', input, (tx, apps, suite) => apps.retablir(tx, { appId, moduleId: m.id, key, ...suite }));
    },
  };
}
