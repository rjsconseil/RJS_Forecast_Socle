// Outils de test : un socle complet (tous les modules) sur une base d'essai PostgreSQL (schéma jetable).
// La date du jour est fixée pour que les périodes du cycle soient déterministes
// (periods.mjs lit SOCLE_TODAY à chaque appel).
import { randomUUID } from 'node:crypto';
import { createSocle } from '../../m_moteur/api/m_index.mjs';
import { ouvrirBaseEssai } from '../../m_moteur/base-de-donnees/m_test_database.mjs';
import { SOCLE_MODULES } from '../src/modules/index.mjs';
import { createApplicationsModule } from '../src/modules/applications/index.mjs';

// Ferme proprement les socles et schémas d'essai ouverts par chaque test (pile beforeEach/afterEach + after),
// évitant 30 s d'attente `idleTimeoutMillis` et permettant la réutilisation immédiate des schémas du pool entre tests.
const OUVERTURES_FICHIER = new Set();
const PILE_OUVERTURES = [];
async function fermerCadre(cadre) {
  for (const entree of [...cadre]) {
    cadre.delete(entree);
    await entree.fermer().catch(() => {});
    await entree.essai?.supprimer().catch(() => {});
  }
}

const EST_CONTEXTE_TEST = Boolean(process.env.NODE_TEST_CONTEXT || process.argv.some((a) => a.endsWith('.test.mjs')));
if (EST_CONTEXTE_TEST) {
  const { beforeEach, afterEach, after } = await import('node:test');
  beforeEach(() => {
    PILE_OUVERTURES.push(new Set());
  });
  afterEach(async () => {
    const cadre = PILE_OUVERTURES.pop();
    if (cadre) await fermerCadre(cadre);
  });
  after(async () => {
    while (PILE_OUVERTURES.length) await fermerCadre(PILE_OUVERTURES.pop());
    await fermerCadre(OUVERTURES_FICHIER);
  });
}

function suivreSocle(socle, essai) {
  const cadre = PILE_OUVERTURES.at(-1) ?? OUVERTURES_FICHIER;
  const origClose = socle.close.bind(socle);
  let ferme = false;
  const entree = {
    essai,
    async fermer() {
      if (ferme) return;
      ferme = true;
      await origClose();
    },
  };
  socle.close = async () => {
    await entree.fermer();
  };
  cadre.add(entree);
  return entree;
}

export const TODAY = '2026-11-03';
// Connexion exigée (base partagée) : le secret commun des jetons est fixé pour les tests.
process.env.SOCLE_AUTH_SECRET ??= 'secret-des-tests-'.padEnd(48, 'x');
process.env.SOCLE_TODAY = TODAY;

/**
 * Socle neuf sur une base d'essai ; `reload()` rouvre la même base (redémarrage) : l'instance précédente est fermée
 * d'abord. `pgUrl` : l'adresse de cette base, pour ouvrir une seconde instance (C11).
 * `closingLock` : les tests historiques saisissent des cycles passés sans les clôturer ; le verrou du cycle suivant
 * (paramètre `bpm.verrouCycleSuivant`, actif par défaut dans l'application) n'y est donc actif que sur demande.
 */
/** Les modules du socle sans aucune application autonome inscrite (réponses de recette indépendantes des applications). */
export const SOCLE_SANS_APPLICATIONS = SOCLE_MODULES.map((m) => (m.id === 'applications' ? createApplicationsModule([]) : m));

export async function makeSocle({ faultInjection = true, closingLock = false, modules = SOCLE_MODULES } = {}) {
  const essai = await ouvrirBaseEssai(modules === SOCLE_MODULES ? {} : { modules });
  const pgUrl = essai.url;
  let current = await createSocle({ pgUrl, modules, faultInjection });
  suivreSocle(current, essai);
  await vue(current);
  if (!closingLock) await current.modules.administration.setParameter('bpm.verrouCycleSuivant', { value: false, expectedRevision: 0, note: 'Tests historiques' });
  const reload = async (opts = {}) => {
    await current.close();
    current = await createSocle({ pgUrl, modules, faultInjection, ...opts });
    suivreSocle(current, essai);
    await vue(current);
    return current;
  };
  return { socle: current, pgUrl, reload };
}

/** Une requête SQL sur une base d'essai (vérifications des tests) : renvoie ses lignes. */
export async function sqlEssai(pgUrl, text, params = []) {
  const pg = (await import('pg')).default;
  const client = new pg.Client({ connectionString: pgUrl });
  await client.connect();
  try {
    return (await client.query(text, params)).rows;
  } finally {
    await client.end();
  }
}

/** La vue complète (toutes les partitions), chargée depuis la base : hors requête, elle se lit par `within(null)`. */
export const vue = (socle) => socle.store.within(null, () => socle.stateOf(null));

/** Socle neuf sur une base d'essai, sans réglage de test (modules au choix). */
export async function socleEssai({ modules = SOCLE_MODULES, ...opts } = {}) {
  const essai = await ouvrirBaseEssai(modules === SOCLE_MODULES ? {} : { modules });
  const socle = await createSocle({ pgUrl: essai.url, modules, ...opts });
  suivreSocle(socle, essai);
  await vue(socle);
  return socle;
}

/** Exécute `fn` avec une autre date du jour (SOCLE_TODAY), puis rétablit la date de test. */
export async function at(day, fn) {
  process.env.SOCLE_TODAY = day;
  try {
    return await fn();
  } finally {
    process.env.SOCLE_TODAY = TODAY;
  }
}

export const key = (label = 'req') => `${label}-${randomUUID()}`;

/**
 * Crée un user et sa composition BPM complète (users.createUser → initialUserBundle).
 * Renvoie le contexte (`ctx`) et le résultat de composition (`bundle`).
 */
export async function makeUser(socle, input = {}) {
  // Le point de départ du patrimoine est obligatoire à la création : 0 par défaut dans les essais.
  const bundle = await socle.modules.users.createUser({ requestKey: key('user'), label: 'U1', userType: 'individuel', openingStock: 0, ...input });
  return { ctx: { userId: bundle.userId }, bundle };
}

/** User « Camille » de référence : cycle mensuel au 1er depuis août 2026, stock et objectif connus. */
export const camille = (socle, extra = {}) =>
  makeUser(socle, { label: 'Camille', userType: 'individuel', openingStock: 12000, objective: 50000, anchorDay: 1, cycleStartDate: '2026-08-01', ...extra });

/** Opération sur le Budget « Projet de vie » du user (budgetId par défaut). */
export const operation = (socle, ctx, input) =>
  socle.modules.budget.createOperation(ctx, { requestKey: key('op'), status: 'realized', costCenterRef: input.direction === 'income' ? 'std:salaires' : 'std:divers', label: 'Opération', ...input });

export const ctxOf = (userId) => ({ userId });

export async function rejects(promise, code) {
  try {
    await (typeof promise === 'function' ? promise() : promise);
  } catch (err) {
    if (err.code !== code) throw new Error(`Code attendu ${code}, obtenu ${err.code ?? '(aucun)'} : ${err.message}`);
    return err;
  }
  throw new Error(`Erreur ${code} attendue, aucune erreur levée`);
}

/** Variante synchrone (lectures, analyse de formule). */
export function throwsCode(fn, code) {
  try {
    fn();
  } catch (err) {
    if (err.code !== code) throw new Error(`Code attendu ${code}, obtenu ${err.code ?? '(aucun)'} : ${err.message}`);
    return err;
  }
  throw new Error(`Erreur ${code} attendue, aucune erreur levée`);
}

/** Espaces insécables du format fr-FR ramenées à des espaces simples. */
export const plain = (s) => s.replace(/\s+/g, ' ');

/** Première tâche du projet d'un Budget de projet de la vie : une dépense de projet se saisit sur une tâche. */
export const firstTaskOf = (socle, budgetId) => {
  const b = socle.state.budgets[budgetId];
  return Object.values(socle.state.tasks).filter((t) => t.projectId === b.coreProjectId).sort((x, y) => x.createdAt.localeCompare(y.createdAt))[0]?.id ?? null;
};

/**
 * Données d'avant la règle « point de départ obligatoire » (10/12/2026) : un user dont le point de départ est encore
 * inconnu. Le site ne permet plus de le créer ainsi ; l'essai remet le champ à vide pour lire ces anciens comptes.
 */
export async function sansPointDeDepart(socle, ctx) {
  await socle.om.command('essaiAncienCompte', ctx, {}, (tx) => {
    const [p] = socle.om.by(tx.draft, 'patrimoine', 'userId', tx.userId);
    socle.om.update(tx, p, { openingStockCents: null, openingDate: null });
    return {};
  });
}
