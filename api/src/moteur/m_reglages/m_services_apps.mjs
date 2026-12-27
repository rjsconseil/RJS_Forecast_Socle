// Applications et services — qui appelle qui, et avec quels comportements (moteur pur, aucun nom d'application ici).
//
// Une application (module de niveau 3) appelle des services (modules de niveau 2). Chaque appel porte la signature de
// l'application ; le socle la reconnaît (`M_app_signatures`), vérifie HORS des modules que l'appel est permis, et donne au
// service les comportements que cette application attend de lui (`M_app_module_params`). Entre deux applications, l'appel
// n'est permis que si elles partagent un groupe actif (`M_app_groups`) : le module appelé, lui, n'a aucun verrou.
//
//   · une application déclare `signature`, `servicesAppeles` et `profilServices` (ses comportements livrés) ;
//   · un service déclare ses paramètres `modulableParApplication: true` et lit `socle.configService(etat, ctx)` ;
//   · sans signature (route de recette, administration, test d'un service seul), le service suit ses réglages communs.
//
// Les quatre tables sont lues à l'ouverture, puis chaque fois que la partition commune change de révision : tout le reste se
// lit en mémoire. Un profil ne porte que des comportements communs à TOUS les appels de l'application ; ce qui dépend d'un
// cas (un montant, le jour de départ d'un cycle) reste une donnée de l'application.
import { isDeepStrictEqual } from 'node:util';
import { appelSigne, runWithAppelSigne } from '../m_contexte.mjs';
import { fail } from '../m_erreurs.mjs';
import { logEvent } from '../m_services/m_journal_log.mjs';
import { middlewareRole } from '../m_registre.mjs';
import { objectsWith } from '../m_stockage/m_index_memoire.mjs';
import { familleDuParametre } from './m_droits.mjs';

/** Clé de journal d'un comportement d'application : `app:<application>/<service>/<paramètre>`. */
const RE_CLE_APPLICATION = /^app:([a-z][a-z0-9-]*)\/([a-z][a-z0-9-]*)\/(.+)$/;
export const cleDApplication = (appId, moduleId, paramKey) => `app:${appId}/${moduleId}/${paramKey}`;
export function lireCleDApplication(cle) {
  const m = RE_CLE_APPLICATION.exec(cle ?? '');
  return m ? { appId: m[1], moduleId: m[2], paramKey: m[3] } : null;
}

/** Les paramètres d'un service que chaque application peut régler pour elle, dans l'ordre de leur déclaration. */
export const parametresModulables = (parameters, moduleId) =>
  [...parameters.defs.values()].filter((d) => d.module === moduleId && d.modulableParApplication);

/**
 * Les applications déclarées par les modules, avec le profil complet livré pour chacun de leurs services : la valeur
 * qu'elles déclarent, sinon celle du service. Sert à l'installateur et de repli quand la base n'a pas encore de ligne.
 */
export function applicationsDeclarees(registry, parameters) {
  return [...registry.modules.values()].filter((m) => m.signature).map((m) => {
    const profil = m.profilServices ?? {};
    for (const [moduleId, valeurs] of Object.entries(profil)) {
      const connus = new Set(parametresModulables(parameters, moduleId).map((d) => d.key));
      for (const cle of Object.keys(valeurs)) {
        if (!m.servicesAppeles.includes(moduleId) || !connus.has(cle)) {
          throw new Error(`Profil de ${m.id} : « ${cle} » n'est pas un comportement réglable par application de ${moduleId}.`);
        }
      }
    }
    return {
      signature: m.signature,
      appId: m.id,
      libelle: m.label,
      niveau: m.level,
      parametres: (m.servicesAppeles ?? []).flatMap((moduleId) => parametresModulables(parameters, moduleId).map((d) => {
        const value = profil[moduleId]?.[d.key] ?? d.default;
        parameters.validate({ parameters: {} }, d.key, value);
        return { moduleId, paramKey: d.key, value };
      })),
    };
  });
}

/** Ce que la base sait des applications, complété par leurs déclarations, figé et indexé. */
function composer(declarees, base) {
  const parSignature = new Map();
  const parApplication = new Map();
  const profils = new Map();
  const groupes = new Map();
  const poser = (a) => {
    const app = Object.freeze({ signature: a.signature, appId: a.appId, libelle: a.libelle, niveau: a.niveau, actif: a.actif !== false });
    parSignature.set(app.signature, app);
    parApplication.set(app.appId, app);
  };
  const ligne = (r) => profils.set(cleDApplication(r.appId, r.moduleId, r.paramKey), Object.freeze({ isDefault: true, revision: 0, note: null, updatedAt: null, ...r }));
  for (const d of declarees) {
    poser(d);
    for (const p of d.parametres) ligne({ appId: d.appId, ...p });
  }
  for (const a of base?.signatures ?? []) {
    const ancienne = parApplication.get(a.appId);
    if (ancienne) parSignature.delete(ancienne.signature);
    poser(a);
  }
  for (const p of base?.parametres ?? []) ligne({ ...p, revision: Number(p.revision), updatedAt: new Date(p.updatedAt).toISOString() });
  for (const g of base?.groupes ?? []) groupes.set(g.id, { ...g, membres: [] });
  for (const m of base?.membres ?? []) groupes.get(m.groupId)?.membres.push(m.appId);
  for (const [id, g] of groupes) groupes.set(id, Object.freeze({ ...g, membres: Object.freeze(g.membres) }));
  return Object.freeze({ parSignature, parApplication, profils, groupes });
}

const CHAMPS_DU_CONTEXTE = new Set(['userId', 'acteurId']);
/** Le contexte d'une requête (`{ userId, acteurId? }`), et lui seul : jamais un objet du domaine ni une transaction. */
const estContexte = (x) => Boolean(x) && typeof x === 'object' && Object.getPrototypeOf(x) === Object.prototype
  && Object.hasOwn(x, 'userId') && Object.keys(x).every((k) => CHAMPS_DU_CONTEXTE.has(k));
const estServices = (x) => Boolean(x) && typeof x === 'object' && !Array.isArray(x) && Object.getPrototypeOf(x) === Object.prototype;

export function createServicesApps(socle) {
  const { registry, parameters } = socle;
  let base = null;
  let vue = null;
  const appels = new Map();
  const refusees = new Set();

  const enVigueur = () => (vue ??= composer(applicationsDeclarees(registry, parameters), base));
  const refuser = (message, details) => fail('FORBIDDEN_BY_RULE', message, details);
  const etatDuSite = () => socle.store.viewOf(null);

  /** Relit les quatre tables. Appelé à l'ouverture et quand la partition commune a changé. */
  async function recharger() {
    base = (await socle.store.engine.readApplications?.()) ?? null;
    vue = null;
    appels.clear();
  }

  /** L'application qui porte cette signature ; refus si elle est inconnue ou désactivée. */
  function resoudreAppelant(signature) {
    const app = enVigueur().parSignature.get(signature);
    if (!app) refuser('Signature d’application inconnue : l’appel est refusé.', { signature: typeof signature === 'string' ? signature : null });
    if (!app.actif) refuser(`L’application ${app.libelle} est désactivée : ses appels sont refusés.`, { appId: app.appId });
    return app;
  }

  const groupesDe = (appId) => [...enVigueur().groupes.values()].filter((g) => g.membres.includes(appId));

  /** L'appel de `callerAppId` vers `targetModuleId` est-il permis ? Contrôle externe : aucun module ne le refait. */
  function verifierHabilitation(callerAppId, targetModuleId) {
    const appelant = registry.modules.get(callerAppId);
    const cible = registry.modules.get(targetModuleId);
    if (!appelant || !cible) refuser('Appel refusé : module inconnu.', { callerAppId, targetModuleId });
    if (callerAppId === targetModuleId) return true;
    if (cible.level === 3) {
      const commun = groupesDe(callerAppId).some((g) => g.actif && g.membres.includes(targetModuleId));
      if (!commun) refuser(`Appel refusé : ${appelant.label} et ${cible.label} ne partagent aucun groupe d’applications actif.`, { callerAppId, targetModuleId });
      return true;
    }
    if (middlewareRole(cible) === 'technique') refuser(`Appel refusé : ${cible.label} sert les middlewares métier, pas les applications.`, { callerAppId, targetModuleId });
    const permis = cible.level === 2 ? appelant.servicesAppeles ?? [] : appelant.dependsOn ?? [];
    if (!permis.includes(targetModuleId)) refuser(`Appel refusé : ${appelant.label} ne déclare pas le service ${cible.label}.`, { callerAppId, targetModuleId });
    return true;
  }

  /** La valeur d'une ligne de profil, si le service l'accepte encore ; sinon son réglage commun, signalé une fois. */
  function valeurDe(state, def, ligne) {
    if (!ligne) return parameters.value(state, def.key);
    try {
      parameters.validate(state, def.key, ligne.value);
      return ligne.value;
    } catch (err) {
      const cle = cleDApplication(ligne.appId, ligne.moduleId, ligne.paramKey);
      if (!refusees.has(cle)) {
        refusees.add(cle);
        logEvent('warn', 'applications.profil_invalide', { cle, raison: err.message });
      }
      return parameters.value(state, def.key);
    }
  }

  /** Les comportements en vigueur d'un service pour une application (`appId` nul : ses réglages communs). */
  function comportements(state, appId, moduleId) {
    const { profils } = enVigueur();
    return Object.freeze(Object.fromEntries(parametresModulables(parameters, moduleId)
      .map((d) => [d.key, valeurDe(state, d, appId ? profils.get(cleDApplication(appId, moduleId, d.key)) : null)])));
  }

  /**
   * Le jeu de comportements d'un service pour celui qui l'appelle. L'appelant se reconnaît, dans l'ordre, à `appId`, à la
   * signature donnée (celle du contexte `ctx` d'un appel signé), ou à l'appel signé en cours. Sans appelant : réglages communs.
   */
  function configService(state, { signature = null, appId = null, moduleId }) {
    const portee = appId ?? (signature ? resoudreAppelant(signature).appId : appelSigne()?.appId ?? null);
    return comportements(state ?? etatDuSite(), portee, moduleId);
  }

  /** Tous les comportements qu'une application attend de ses services, lus en une fois : `{ [service]: { [paramètre]: valeur } }`. */
  function profilApplication(state, signature) {
    const { appId } = resoudreAppelant(signature);
    const etat = state ?? etatDuSite();
    return Object.freeze(Object.fromEntries((registry.modules.get(appId)?.servicesAppeles ?? []).map((m) => [m, comportements(etat, appId, m)])));
  }

  /** L'appel en cours d'une application vers un module : vérifié une fois, tant que les réglages n'ont pas changé. */
  function appelDe(signature, moduleId) {
    const cle = `${signature}>${moduleId}`;
    let appel = appels.get(cle);
    if (!appel) {
      const { appId } = resoudreAppelant(signature);
      verifierHabilitation(appId, moduleId);
      appel = Object.freeze({ signature, appId, moduleId });
      appels.set(cle, appel);
    }
    return appel;
  }

  /** Le contexte d'une requête, avec la signature de l'appelant et ses comportements (hors des champs parcourus ou recopiés). */
  const signerContexte = (ctx, { signature, appId, moduleId }) => Object.defineProperties({ ...ctx }, {
    callerSignature: { value: signature },
    callerAppId: { value: appId },
    serviceConfig: { get: () => comportements(etatDuSite(), appId, moduleId) },
  });

  /**
   * L'objet de services rendu par `lire`, dont chaque fonction s'exécute au nom de l'application. Les objets de services qu'il
   * contient le sont aussi, et une façade ouverte par un appel signé (`facades` du module) le reste.
   */
  function signer(lire, signature, moduleId, facades = []) {
    const vus = new Map();
    const signee = (prop, asynchrone) => {
      const appeler = (args) => {
        const appel = appelDe(signature, moduleId);
        const jouer = () => {
          const rendu = lire()[prop](...args.map((a) => (estContexte(a) ? signerContexte(a, appel) : a)));
          return facades.includes(prop) && estServices(rendu) ? signer(() => rendu, signature, moduleId) : rendu;
        };
        return appelSigne() === appel ? jouer() : runWithAppelSigne(appel, jouer);
      };
      // Une fonction asynchrone le reste : le socle s'y fie pour entrer dans la partition d'un user hors requête.
      return asynchrone ? async (...args) => appeler(args) : (...args) => appeler(args);
    };
    const voir = (prop) => {
      const valeur = lire()[prop];
      const services = estServices(valeur);
      if (typeof valeur !== 'function' && !services) return valeur;
      if (!vus.has(prop)) vus.set(prop, services ? signer(() => lire()[prop], signature, moduleId) : signee(prop, valeur.constructor?.name === 'AsyncFunction'));
      return vus.get(prop);
    };
    // Un mandataire vide : la forme (clés, présence) se lit sur les services eux-mêmes, au moment où on la demande.
    return new Proxy({}, {
      get: (_vide, prop) => (typeof prop === 'symbol' ? lire()[prop] : voir(prop)),
      has: (_vide, prop) => prop in lire(),
      ownKeys: () => Reflect.ownKeys(lire()),
      getOwnPropertyDescriptor: (_vide, prop) => {
        const d = Reflect.getOwnPropertyDescriptor(lire(), prop);
        return d && { ...d, configurable: true };
      },
      set: () => refuser('Les services d’un module ne se modifient pas.', { moduleId }),
    });
  }

  const services = new Map();
  /**
   * Le module `targetModuleId` tel que l'application le voit : mêmes fonctions, mais chaque appel est vérifié par le socle
   * et porte la signature de l'appelant. Le module n'est lu qu'à l'appel : il peut être assemblé après l'application.
   */
  function serviceSigne(signature, targetModuleId) {
    appelDe(signature, targetModuleId);
    const cle = `${signature}>${targetModuleId}`;
    if (!services.has(cle)) services.set(cle, signer(() => socle.modules[targetModuleId], signature, targetModuleId, registry.modules.get(targetModuleId).facades ?? []));
    return services.get(cle);
  }

  /** Les applications qui se servent d'un module, avec leur profil : ce que montre sa page d'administration. */
  function applicationsDuService(state, moduleId) {
    const { parApplication, profils } = enVigueur();
    const defs = parametresModulables(parameters, moduleId);
    return [...parApplication.values()]
      .filter((a) => registry.modules.get(a.appId)?.servicesAppeles?.includes(moduleId))
      .map((a) => ({ ...a, groupes: groupesDe(a.appId).map((g) => ({ id: g.id, libelle: g.libelle, actif: g.actif })),
        parametres: defs.map((d) => vueDuParametre(state, a, d, profils.get(cleDApplication(a.appId, moduleId, d.key)))) }));
  }

  const livreePour = (appId, moduleId, key) => applicationsDeclarees(registry, parameters)
    .find((a) => a.appId === appId)?.parametres.find((p) => p.moduleId === moduleId && p.paramKey === key)?.value;

  /** Un comportement vu depuis son application : sa valeur, celle du service, d'où elle vient, et ses changements. */
  function vueDuParametre(state, app, def, ligne) {
    const { history: _commun, ...commun } = parameters.effective(state, def.key);
    const historique = [...objectsWith(state.settingsJournal, 'key', cleDApplication(app.appId, def.module, def.key))].sort((a, b) => b.revision - a.revision)
      .map(({ revision, value, previous, at, note, by, isDefault }) => ({ revision, value, previous, at, note: note ?? null, by: by ?? null, isDefault: Boolean(isDefault) }));
    return {
      ...commun, value: valeurDe(state, def, ligne), defaultValue: livreePour(app.appId, def.module, def.key) ?? commun.value,
      valeurDuModule: commun.value, origin: !ligne ? 'module' : ligne.isDefault ? 'profil livré' : 'application',
      revision: ligne?.revision ?? 0, updatedAt: ligne?.updatedAt ?? null, note: ligne?.note ?? null, historique,
    };
  }

  /** Vérifie qu'une application peut régler ce paramètre de ce service, et rend de quoi l'écrire. */
  function parametreDe(appId, moduleId, key) {
    const app = enVigueur().parApplication.get(appId);
    const def = parametresModulables(parameters, moduleId).find((d) => d.key === key);
    if (!app || !def || !registry.modules.get(appId)?.servicesAppeles?.includes(moduleId)) {
      fail('NOT_FOUND', 'Cette application n’a pas ce réglage sur ce module.', { appId, moduleId, key });
    }
    return { app, def, ligne: enVigueur().profils.get(cleDApplication(appId, moduleId, key)) ?? null };
  }

  /**
   * Écrit un comportement d'application dans la transaction d'une commande : une ligne au journal des réglages, d'où la base
   * tire l'écriture de `M_app_module_params` dans la même transaction (`requetesSyncProfils`).
   */
  function ecrire(tx, { appId, moduleId, key, value, expectedRevision, note = null, by = null, isDefault = false }) {
    const { app, def, ligne } = parametreDe(appId, moduleId, key);
    const actuelle = ligne?.revision ?? 0;
    if (actuelle !== expectedRevision) {
      fail('STALE_VERSION', 'Ce réglage a été modifié entre-temps.', { key, appId, expectedRevision, currentRevision: actuelle });
    }
    parameters.validate(tx.draft, key, value);
    const previous = ligne ? ligne.value : parameters.value(tx.draft, key);
    if (ligne && ligne.isDefault === isDefault && isDeepStrictEqual(previous, value)) {
      tx.unchanged = true;
      return vueDuParametre(tx.draft, app, def, ligne);
    }
    const revision = actuelle + 1;
    const cle = cleDApplication(appId, moduleId, key);
    const id = `${cle}#${revision}`;
    tx.draft.settingsJournal[id] = { id, key: cle, famille: familleDuParametre(key), revision, value, previous, at: tx.now, note, ...(by ? { by } : {}), isDefault };
    tx.updated.push({ kind: 'parameter', id: cle });
    return vueDuParametre(tx.draft, app, def, { appId, moduleId, paramKey: key, value, isDefault, revision, note, updatedAt: tx.now });
  }

  return Object.freeze({
    recharger, resoudreAppelant, verifierHabilitation, configService, profilApplication, serviceSigne,
    applicationsDuService, parametreDe, ecrire,
    /** Retour à la valeur livrée avec l'application (révision et journal gardés). */
    retablir: (tx, demande) => ecrire(tx, { ...demande, value: livreePour(demande.appId, demande.moduleId, demande.key) ?? parameters.value(tx.draft, demande.key), isDefault: true }),
    /** Une application telle que la base la connaît : signature, groupes, services et modules qu'elle appelle. */
    application: (appId) => {
      const app = enVigueur().parApplication.get(appId);
      return app ? { ...app, groupes: groupesDe(appId).map((g) => ({ id: g.id, libelle: g.libelle, actif: g.actif, membres: g.membres })) } : null;
    },
    applications: () => [...enVigueur().parApplication.values()],
    groupes: () => [...enVigueur().groupes.values()],
  });
}

/** Écriture dérivée (`sgbd.ecrituresDerivees`) : le journal d'un comportement d'application met à jour son profil, tout ou rien. */
export function requetesSyncProfils(change) {
  const requetes = [];
  for (const [collection, , objet] of change.upserts ?? []) {
    const cible = collection === 'settingsJournal' ? lireCleDApplication(objet?.key) : null;
    if (!cible) continue;
    requetes.push({
      text: 'CALL "M_PROC_regler_profil_application"($1::text, $2::text, $3::text, $4::jsonb, $5::boolean, $6::bigint, $7::text)',
      values: [cible.appId, cible.moduleId, cible.paramKey, JSON.stringify(objet.value), Boolean(objet.isDefault), objet.revision, objet.note ?? null],
    });
  }
  return requetes;
}
