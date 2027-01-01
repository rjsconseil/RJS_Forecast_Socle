// Photo exécutable des champs de toutes les demandes CHUB : pour chacune, les champs envoyés et les champs reçus, avec leur
// type. Elle prolonge le scénario des écritures (ecritures-contrat.mjs) jusqu'à appeler TOUTES les demandes du
// catalogue sur une base d'essai jetable, à une date fixe. Une demande que le scénario n'appelle pas est une erreur :
// ajouter une demande au catalogue oblige à l'exercer ici.
//
// Un champ d'entrée vient de deux sources : ce que le scénario envoie (type connu), et ce que le service lit en plus
// dans la demande (champ facultatif, noté « facultatif » : le scénario ne l'envoie pas).
import { mkdtempSync, rmSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { apiWriteContracts } from './ecritures-contrat.mjs';
import { CHUB_CATALOGUE } from '../src/produit/chub-catalogue.mjs';
import { occurrenceKey } from '../src/modules/budget/recurrence.mjs';
import { FICHES, chargerPiece } from '../../m_moteur/shared/m_registrations.mjs';
import { createChubClient } from '../../m_moteur/api/m_services/m_chub_client.mjs';
import { totpCode } from '../../m_moteur/api/m_services/m_totp.mjs';

/** Jour du scénario : fixe, pour que la photo ne dépende pas du jour où elle est prise. */
const JOUR = '2026-12-10';

/**
 * Fait tourner l'horloge du processus au jour du scénario, à l'heure réelle et en avançant normalement. `SOCLE_TODAY` ne fixe que
 * le jour lu par le socle : les heures d'écriture, elles, suivaient l'horloge réelle, et les actions du cycle de décembre
 * disparaissaient de la photo dès le 1er janvier. Rend la fonction qui remet l'horloge réelle.
 */
function mettreALHeureDuScenario() {
  const Reelle = globalThis.Date;
  const [annee, mois, jour] = JOUR.split('-').map(Number);
  const cible = new Reelle();
  cible.setFullYear(annee, mois - 1, jour);
  const ecart = cible.getTime() - Reelle.now();
  globalThis.Date = class Date extends Reelle {
    constructor(...args) { super(...(args.length ? args : [Reelle.now() + ecart])); }
    static now() { return Reelle.now() + ecart; }
  };
  return () => { globalThis.Date = Reelle; };
}
/** Les applications qui apportent leur propre scénario (`essais.champs` de leur fiche d'inscription). */
const AVEC_SCENARIO = FICHES.filter((f) => f.essais.champs);
const NUIT_D_EXEMPLE = {
  le: '2026-12-10T02:30:00.000Z', dureeMs: 4100, etat: 'anomalies', sauvegarde: { fichier: 'base-nuit-20261210_023000.dump', octets: 1432749 },
  restauration: { reussie: true, tables: 156 }, rotation: { gardees: 30, retirees: 1 }, preparation: { profils: 4 },
  integrite: { controles: 170, resultatsRecalcules: 108, anomalies: [{ regle: 'BASE-LIENS', nombre: 1, message: 'Liens vers une ligne absente' }] },
  erreurs: [{ etape: 'rotation', message: 'Dossier illisible' }],
};
export const FACULTATIF = 'facultatif';

const DATE = /^\d{4}-\d{2}-\d{2}$/;
const HORODATAGE = /^\d{4}-\d{2}-\d{2}T\d{2}:\d{2}/;
const UUID = /[0-9a-f]{8}-[0-9a-f]{4}-/i;

/** Une clé qui est une donnée (identifiant, date, cycle, clé de réglage…) et non un nom de champ. */
function cleGenerique(k) {
  if (DATE.test(k)) return '{date}';
  if (/^\d{4}-\d{2}$/.test(k)) return '{cycle}';
  if (UUID.test(k)) return '{id}';
  if (/^\d+$/.test(k)) return '{numero}';
  if (!/^[A-Za-z_$][\w$]*$/.test(k)) return '{cle}';
  return k;
}

function typeDe(v) {
  if (v === null || v === undefined) return 'vide';
  if (Array.isArray(v)) return 'liste';
  if (typeof v === 'number') return 'nombre';
  if (typeof v === 'boolean') return 'oui-non';
  if (typeof v === 'object') return 'objet';
  if (DATE.test(v)) return 'date';
  if (HORODATAGE.test(v)) return 'horodatage';
  return 'texte';
}

/** Relève `chemin → types` d'une valeur JSON ; les éléments d'une liste et les clés génériques sont fondus. */
export function releverChamps(valeur, vers = new Map(), prefixe = '') {
  const noter = (chemin, v) => {
    if (!vers.has(chemin)) vers.set(chemin, new Set());
    vers.get(chemin).add(typeDe(v));
  };
  if (Array.isArray(valeur)) {
    for (const v of valeur) {
      noter(`${prefixe}[]`, v);
      releverChamps(v, vers, `${prefixe}[]`);
    }
  } else if (valeur && typeof valeur === 'object') {
    for (const [k, v] of Object.entries(valeur)) {
      if (v === undefined) continue;
      const chemin = prefixe ? `${prefixe}.${cleGenerique(k)}` : cleGenerique(k);
      noter(chemin, v);
      releverChamps(v, vers, chemin);
    }
  }
  return vers;
}

/**
 * Passages automatiques de PostgreSQL : il les lance quand il veut, donc la date y est ou non selon le moment de la photo.
 * Leurs deux formes sont notées d'office, sinon le contrat change sans que le code ait bougé.
 */
const AU_GRE_DE_POSTGRESQL = /(^|\.)lastAuto(vacuum|analyze)$/;
const typesDuChamp = (chemin, types) => (AU_GRE_DE_POSTGRESQL.test(chemin) ? new Set([...types, 'horodatage', 'vide']) : types);

const enObjet = (champs) => Object.fromEntries(
  [...champs].sort(([a], [b]) => (a < b ? -1 : a > b ? 1 : 0)).map(([chemin, types]) => [chemin, [...typesDuChamp(chemin, types)].sort().join(' | ')]),
);

/** Clés lues par le langage (JSON, promesses), la portée des modules (`registry`) ou les pannes d'essai, pas par un service. */
const LECTURES_TECHNIQUES = new Set(['toJSON', 'then', 'registry', '_fault']);

/** Suit les champs qu'un service lit dans le corps d'une demande, sans rien changer à ce qu'il reçoit. */
function suivreLectures(corps, noter) {
  if (!corps || typeof corps !== 'object' || Array.isArray(corps)) return corps;
  const suivre = (k) => { if (typeof k === 'string' && !LECTURES_TECHNIQUES.has(k)) noter(k); };
  return new Proxy(corps, {
    get: (cible, k) => { suivre(k); return Reflect.get(cible, k); },
    has: (cible, k) => { suivre(k); return Reflect.has(cible, k); },
  });
}

/**
 * Appelle `faire` en suivant aussi les filtres d'adresse que la route recopie (`Object.fromEntries(query)`) avant de les
 * passer à son service : pendant l'appel (synchrone) seulement, la copie de CETTE adresse rend un objet suivi.
 */
function avecFiltresSuivis(query, noter, faire) {
  const copier = Object.fromEntries;
  Object.fromEntries = (entrees) => (entrees === query ? suivreLectures(copier(entrees), noter) : copier(entrees));
  try { return faire(); } finally { Object.fromEntries = copier; }
}

/**
 * Prend la photo : `{ ecritures, champs }`, les contrats d'écriture et les champs de toutes les demandes en un seul passage.
 * `essayer(méthode, adresse, corps, appeler)` (facultatif) passe avant chaque appel du scénario, pour essayer des variantes
 * de la même demande sans rien enregistrer (`_fault` interrompt l'écriture après les contrôles).
 */
export async function photoDesChampsChub({ essayer } = {}) {
  const client = createChubClient({ base: 'http://chub.local', catalogue: CHUB_CATALOGUE });
  const parRoute = new Map(CHUB_CATALOGUE.filter((e) => !e.parametresFixes).map((e) => [`${e.methode} ${e.route}`, e]));
  const parDemande = new Map(CHUB_CATALOGUE.map((e) => [e.demande, e]));
  const releves = new Map(CHUB_CATALOGUE.map((e) => [e.demande, { entree: new Map(), lus: new Set(), sortie: new Map(), appelee: false }]));

  const noter = (demande, entree, contexte, reponse) => {
    if (reponse.status >= 400) return;
    const r = releves.get(demande);
    r.appelee = true;
    releverChamps({ ...entree, ...contexte }, r.entree);
    if (parDemande.get(demande).transport === 'telechargement') r.sortie.set('(fichier)', new Set(['fichier']));
    else if (Array.isArray(reponse.body)) { r.sortie.set('(réponse)', new Set(['liste'])); releverChamps(reponse.body, r.sortie); }
    else releverChamps(reponse.body, r.sortie);
  };

  const crochets = {
    ...(essayer ? { avant: essayer } : {}),
    socle(socle) {
      socle.config = { ...socle.config, recetteReset: true };
      const routesOf = socle.routesOf;
      socle.routesOf = (m) => routesOf(m).map(([methode, route, handler, ...reste]) => {
        const demande = parRoute.get(`${methode} ${route}`)?.demande;
        if (!demande || typeof handler !== 'function') return [methode, route, handler, ...reste];
        const { lus } = releves.get(demande);
        return [methode, route, (req) => {
          const query = req.query && new Proxy(req.query, {
            get(cible, k) {
              const v = Reflect.get(cible, k);
              if (typeof v !== 'function') return v;
              return (...args) => { if ((k === 'get' || k === 'has') && typeof args[0] === 'string') lus.add(args[0]); return v.apply(cible, args); };
            },
          });
          const lire = (k) => lus.add(k);
          return avecFiltresSuivis(query, lire, () => handler({ ...req, query, body: suivreLectures(req.body, lire) }));
        }, ...reste];
      });
    },
    appel(methode, adresse, corps, reponse) {
      const { entry, entree, contexte } = client.resoudreRoute(methode, adresse, corps);
      noter(entry.demande, entree, contexte, reponse);
    },
    suite: (outils) => suiteDuScenario(outils, noter),
    fin: (outils) => finDuScenario(outils, noter),
  };

  // Le bilan de la nuit est un fichier du poste : la photo en lit un d'exemple, où chaque champ est rempli.
  const dossierNuit = mkdtempSync(join(tmpdir(), 'rjs-photo-nuit-'));
  const avantNuit = process.env.SOCLE_ETAT_NUIT;
  process.env.SOCLE_ETAT_NUIT = join(dossierNuit, 'nuit.json');
  writeFileSync(process.env.SOCLE_ETAT_NUIT, JSON.stringify({ version: 1, nuits: [NUIT_D_EXEMPLE] }));
  const avant = process.env.SOCLE_TODAY;
  process.env.SOCLE_TODAY = JOUR;
  const remettreLHeure = mettreALHeureDuScenario();
  let ecritures;
  try {
    ecritures = await apiWriteContracts(crochets);
  } finally {
    remettreLHeure();
    if (avant === undefined) delete process.env.SOCLE_TODAY;
    else process.env.SOCLE_TODAY = avant;
    if (avantNuit === undefined) delete process.env.SOCLE_ETAT_NUIT;
    else process.env.SOCLE_ETAT_NUIT = avantNuit;
    rmSync(dossierNuit, { recursive: true, force: true });
  }

  const absentes = [...releves].filter(([, r]) => !r.appelee).map(([demande]) => demande);
  if (absentes.length) throw new Error(`Photo des champs CHUB : ${absentes.length} demande(s) jamais appelée(s) avec succès par le scénario (api/scripts/champs-chub.mjs) :\n- ${absentes.join('\n- ')}`);
  const champs = Object.fromEntries([...releves].map(([demande, r]) => {
    for (const k of r.lus) if (!r.entree.has(k)) r.entree.set(k, new Set([FACULTATIF]));
    return [demande, { entree: enObjet(r.entree), sortie: enObjet(r.sortie) }];
  }));
  return { ecritures, champs };
}

/** Les demandes que le scénario des écritures ne couvre pas, puis toutes les lectures sur les données ainsi créées. */
async function suiteDuScenario({ socle, base, cookie, userId, memberId, projectId, taskId, fnEnvId, aaApp, call }, noter) {
  const appeler = async (methode, adresse, corps) => {
    const r = await call(base, methode, adresse, corps, cookie);
    if (r.status >= 400) throw new Error(`Photo des champs CHUB : ${methode} ${adresse} en échec (HTTP ${r.status}) : ${JSON.stringify(r.body)}`);
    return r.body;
  };
  const etat = (lire) => socle.store.within(userId, () => lire(socle.stateOf({ userId })));
  const revision = (collection, id) => etat((s) => s[collection][id].revision);
  let n = 0;
  const requestKey = () => `champs-${(n += 1)}`;
  const composition = await etat((s) => Object.values(s.bpmCompositions).find((c) => c.userId === userId));
  const budgetVie = composition.budgetId;
  const auJour = async (jour, faire) => {
    process.env.SOCLE_TODAY = jour;
    try { return await faire(); } finally { process.env.SOCLE_TODAY = JOUR; }
  };

  // --- Composition, démarrage, cycles ---
  await appeler('POST', '/api/mon-projet-de-vie/prepare', { requestKey: requestKey(), openingStock: 10000, openingDate: '2026-10-01', objective: 25000 });
  await appeler('POST', '/api/mon-projet-de-vie/setup', {
    requestKey: requestKey(), mode: 'principal',
    project: { name: 'Projet de vie', description: 'Foyer de la photo' },
    patrimoine: { objective: 26000 }, vision: { savingsTargetPerCycle: 450 }, caps: { 'std:alimentation': 650 },
    customCenters: [{ tempRef: 'velo', label: 'Vélo', direction: 'charge' }],
    entries: [
      { direction: 'income', cadence: 'monthly', label: 'Salaire', amount: 2600, firstDate: '2026-10-02', costCenterRef: 'std:salaires', note: 'Net' },
      { direction: 'charge', cadence: 'monthly', label: 'Loyer', amount: 800, firstDate: '2026-10-05', costCenterRef: 'std:logement' },
      { direction: 'charge', cadence: 'once', label: 'Révision du vélo', amount: 60, date: '2026-12-08', costCenterRef: 'new:velo' },
    ],
  });
  await appeler('POST', '/api/mon-projet-de-vie/cycle/open', {});

  // --- Mouvements et récurrences (projet de vie, puis middleware Budget) ---
  const mouvement = (label, date, plus = {}) => ({ requestKey: requestKey(), direction: 'charge', label, amount: 35, date, costCenterRef: 'std:alimentation', note: 'Photo', ...plus });
  const annule = (await appeler('POST', '/api/mon-projet-de-vie/operations', mouvement('À annuler', '2026-12-09'))).operation;
  await appeler('POST', `/api/mon-projet-de-vie/operations/${annule.id}/cancel`, { expectedRevision: annule.revision, reason: 'Doublon' });
  await appeler('POST', '/api/mon-projet-de-vie/operations', mouvement('Marché réglé', '2026-12-04', { settled: true, realizedDate: '2026-12-04', realizedAmount: 33 }));
  await appeler('POST', '/api/mon-projet-de-vie/operations', mouvement('Ancien point ouvert', '2026-11-20'));

  const recurrence = { direction: 'charge', cadence: 'monthly', label: 'Abonnement', amount: 20, firstDate: '2026-10-03', endDate: '2027-10-03', costCenterRef: 'std:loisirs', note: 'Photo' };
  const abonnement = (await appeler('POST', '/api/budget/recurrences', { requestKey: requestKey(), budgetId: budgetVie, ...recurrence })).recurrence;
  await appeler('POST', `/api/mon-projet-de-vie/recurrences/${abonnement.id}/settle`, { requestKey: requestKey(), occurrenceDate: '2026-11-03', realizedAmount: 21, realizedDate: '2026-11-03', note: 'Réglé' });
  await appeler('POST', `/api/budget/recurrences/${abonnement.id}/settle`, { requestKey: requestKey(), occurrenceDate: '2026-12-03', realizedAmount: 20, realizedDate: '2026-12-03', note: 'Réglé' });
  const ecartee = await appeler('POST', `/api/mon-projet-de-vie/recurrences/${abonnement.id}/skip`, { requestKey: requestKey(), occurrenceDate: '2027-01-03', reason: 'Pause' });
  await appeler('POST', `/api/mon-projet-de-vie/recurrences/${abonnement.id}/restore`, { occurrenceDate: '2027-01-03', operationId: ecartee.operation.id, expectedRevision: ecartee.operation.revision });
  await appeler('PUT', `/api/mon-projet-de-vie/recurrences/${abonnement.id}`, { expectedRevision: await revision('recurrences', abonnement.id), label: 'Abonnement musique', amount: 22, alsoSettled: { from: '2026-12-01', to: '2026-12-31' } });
  await appeler('PUT', `/api/budget/recurrences/${abonnement.id}`, { expectedRevision: await revision('recurrences', abonnement.id), endDate: '2027-12-03', note: 'Prolongé' });
  const arretee = (await appeler('POST', '/api/budget/recurrences', { requestKey: requestKey(), budgetId: budgetVie, ...recurrence, label: 'À arrêter' })).recurrence;
  await appeler('POST', `/api/mon-projet-de-vie/recurrences/${arretee.id}/cancel`, { expectedRevision: await revision('recurrences', arretee.id), reason: 'Arrêt' });

  await appeler('POST', '/api/budget/cost-centers', { requestKey: requestKey(), label: 'Jardin', direction: 'charge' });
  const op = (await appeler('POST', '/api/budget/operations', { ...mouvement('Terreau', '2026-12-06'), budgetId: budgetVie })).operation;
  let suivi = (await appeler('PUT', `/api/budget/operations/${op.id}`, { expectedRevision: op.revision, label: 'Terreau et graines', amount: 37 })).operation;
  suivi = (await appeler('POST', `/api/budget/operations/${op.id}/realize`, { expectedRevision: suivi.revision, realizedAmount: 37, realizedDate: '2026-12-06' })).operation;
  suivi = (await appeler('POST', `/api/budget/operations/${op.id}/cancel-realization`, { expectedRevision: suivi.revision })).operation;
  await appeler('POST', `/api/budget/operations/${op.id}/cancel`, { expectedRevision: suivi.revision, reason: 'Annulé' });
  await appeler('PUT', `/api/budget/budgets/${budgetVie}/caps`, { expectedRevision: await revision('budgets', budgetVie), caps: { 'std:alimentation': 640 } });
  const categorie = (await appeler('POST', '/api/budget/categories', { requestKey: requestKey(), costCenterRef: 'std:alimentation', label: 'Marché', cap: 200 })).category;
  await appeler('PUT', `/api/budget/categories/${categorie.id}`, { expectedRevision: await revision('chargeCategories', categorie.id), label: 'Marché bio', cap: 220, archived: false });
  await appeler('PUT', `/api/patrimoine/${composition.patrimoineId}`, { expectedRevision: await revision('patrimoines', composition.patrimoineId), objective: 27000 });

  // --- Projets de la vie : financement complet d'une tâche, dépassement, abandon et reprise ---
  const creerProjet = (titre, plus = {}) => appeler('POST', '/api/mon-projet-de-vie/projects', {
    requestKey: requestKey(), title: titre, description: 'Photo', priority: 'high', startDate: '2026-11-15', dueDate: '2027-03-31',
    amount: 2000, fundingSource: 'cycle', taskCostMode: 'time-left', hourlyRate: 15, essential: false, ...plus,
  });
  const projet = await creerProjet('Rénover la cuisine');
  const tacheDe = async (titre, budget = projet) => (await appeler('POST', '/api/mon-projet-de-vie/tasks', {
    requestKey: requestKey(), title: titre, description: 'Photo', projectId: (await etat((s) => s.budgets[budget.budgetId].coreProjectId)),
    status: 'todo', priority: 'medium', startDate: '2026-12-01', dueDate: '2027-01-31', plannedHours: 10, spentHours: 0,
  })).task;
  const pose = await tacheDe('Poser les meubles');
  const peinture = await tacheDe('Peindre');
  const libre = await tacheDe('Choisir les poignées');
  const b = projet.budgetId;
  const revisionDuBudget = () => revision('budgets', b);
  await appeler('PUT', `/api/mon-projet-de-vie/project-budgets/${b}/task-cost`, { expectedRevision: await revisionDuBudget(), taskCostMode: 'time-left', hourlyRate: 18, essential: true });
  await appeler('PUT', `/api/mon-projet-de-vie/project-budgets/${b}/shares/${pose.id}`, { expectedRevision: await revisionDuBudget(), amount: 900 });
  await appeler('PUT', `/api/mon-projet-de-vie/project-budgets/${b}/shares/${libre.id}`, { expectedRevision: await revisionDuBudget(), amount: 50 });
  await appeler('POST', `/api/tasks/${libre.id}/status`, { expectedRevision: await revision('tasks', libre.id), status: 'done' });
  await appeler('POST', `/api/mon-projet-de-vie/project-budgets/${b}/shares/${libre.id}/release`, { expectedRevision: await revisionDuBudget() });
  await appeler('PUT', `/api/mon-projet-de-vie/project-budgets/${b}/returns/${pose.id}`, { expectedRevision: await revisionDuBudget(), amount: 25, label: 'Revente des anciens meubles', cadence: 'once' });
  const demande = (await appeler('POST', `/api/mon-projet-de-vie/project-budgets/${b}/requests/${peinture.id}`, { requestKey: requestKey(), amount: 150, note: 'Deux couches' })).request;
  await appeler('POST', `/api/mon-projet-de-vie/task-budget-requests/${demande.id}/decision`, { expectedRevision: demande.revision, expectedBudgetRevision: await revisionDuBudget(), decision: 'approve', note: 'Accordé' });
  await appeler('POST', '/api/mon-projet-de-vie/operations', { requestKey: requestKey(), budgetId: b, taskId: pose.id, direction: 'charge', label: 'Meubles', amount: 400, date: '2026-12-05', settled: true, realizedDate: '2026-12-05', costCenterRef: 'std:logement' });
  await appeler('POST', '/api/mon-projet-de-vie/operations', { requestKey: requestKey(), budgetId: b, taskId: pose.id, direction: 'charge', label: 'Plan de travail', amount: 200, date: '2026-12-20', costCenterRef: 'std:logement' });
  const depassement = (await appeler('POST', `/api/mon-projet-de-vie/project-budgets/${b}/overruns`, { requestKey: requestKey(), reason: 'reglement', amount: 100, note: 'Photo' })).overrun;
  await appeler('POST', `/api/mon-projet-de-vie/overruns/${depassement.id}/decision`, { expectedRevision: depassement.revision, decision: 'approve' });
  await auJour('2027-02-02', () => appeler('POST', '/api/mon-projet-de-vie/overruns/bill', { requestKey: requestKey() }));
  await appeler('PUT', `/api/tasks/${pose.id}`, { expectedRevision: await revision('tasks', pose.id), status: 'done', spentHours: 9 });

  const essai = await creerProjet('Projet à abandonner', { amount: 500 });
  await appeler('POST', `/api/mon-projet-de-vie/project-budgets/${essai.budgetId}/abandon`, { expectedRevision: await revision('budgets', essai.budgetId), reason: 'Plus utile' });
  await appeler('POST', `/api/mon-projet-de-vie/project-budgets/${essai.budgetId}/resume`, { expectedRevision: await revision('budgets', essai.budgetId) });
  await appeler('POST', '/api/mon-projet-de-vie/projects/adopt', { requestKey: requestKey(), coreProjectId: projectId, name: 'Projet du noyau adopté' });
  const objectif = (await appeler('POST', '/api/mon-projet-de-vie/goals', { requestKey: requestKey(), label: 'À supprimer', type: 'achat', date: '2031-06-01', targetToday: 1000 })).goal;
  await appeler('POST', `/api/mon-projet-de-vie/goals/${objectif.id}/remove`, { expectedRevision: objectif.revision });

  // --- Clôture : un report décidé, puis la clôture directe du cycle de novembre ---
  const parcours = await appeler('GET', '/api/mon-projet-de-vie/closing');
  const point = parcours.points?.find((p) => !p.blocking && p.state !== 'closed');
  await appeler('POST', '/api/mon-projet-de-vie/closing/decisions', { expectedRevision: await etat((s) => Object.values(s.cycleLinks).find((c) => c.budgetId === budgetVie).revision), periodKey: parcours.period.key, defer: { pointId: point.id, toPeriodKey: parcours.targets[0].key } });
  const lectures = () => lireTout({ appeler, base, cookie, etat, noter, userId, projectId, taskId, fnEnvId, aaApp, budgetVie, projetId: b, abonnement });
  await lectures();
  const cle = parcours.period.key;
  const apercu = await appeler('GET', `/api/mon-projet-de-vie/closures/preview?period=${cle}`);
  await appeler('POST', '/api/mon-projet-de-vie/closures', { requestKey: requestKey(), periodKey: cle, expectedResultCents: apercu.resultCents });

  // --- Administration, calendrier, applications ---
  const reglage = await appeler('GET', '/api/admin/reglages/export');
  await appeler('POST', '/api/admin/reglages/import', { fichier: reglage });
  const points = (await appeler('GET', '/api/admin/reglages/points')).snapshots;
  await appeler('POST', `/api/admin/reglages/points/${points.at(-1).id}/restore`, {});
  await appeler('POST', `/api/admin/reglages/points/${points.at(-1).id}/delete`, {});
  const fige = (await appeler('GET', '/api/admin/champs-figes')).champs.find((c) => c.champ === 'openingStock').users.find((u) => u.userId === memberId);
  await appeler('POST', '/api/admin/champs-figes/openingStock/corriger', { userId: memberId, valeur: 150, motif: 'Erreur de saisie', expectedRevision: fige.revision });
  await appeler('POST', '/api/admin/metrics/bpm.resultatPeriode/preview', { formula: 'bpm.revenus - bpm.charges * 2', periodKey: '2026-12' });
  const { calendars } = await appeler('GET', '/api/calendar/catalog');
  const { value: configuration } = await appeler('GET', `/api/admin/parameters/${calendars[0].parameter}`);
  await appeler('POST', '/api/calendar/preview', { configuration, from: '2026-12-01', to: '2026-12-31' });

  const chub = createChubClient({ base, catalogue: CHUB_CATALOGUE });
  const demander = async (code, entree) => {
    const r = await chub.demande(code, { entree, cookie });
    if (r.status >= 400) throw new Error(`Photo des champs CHUB : ${code} en échec (HTTP ${r.status}) : ${JSON.stringify(r.body)}`);
    noter(code, entree, {}, r);
    return r.body;
  };
  const active = await appeler('GET', '/api/admin/parameters/chub.interfaceActive');
  const configuree = await demander('CHUB.INTERFACE.CONFIGURER', { expectedRevision: active.revision, value: active.value, note: 'Photo' });
  await demander('CHUB.INTERFACE.REINITIALISER', { expectedRevision: configuree.parameter.revision, note: 'Photo' });

  // Un comportement réglé pour une application, puis rendu à sa valeur livrée.
  const { applications: clientes } = await appeler('GET', '/api/admin/modules/financement');
  const [reglable] = clientes[0].parametres.filter((x) => x.type === 'boolean');
  const versComportement = `/api/admin/modules/financement/apps/${clientes[0].appId}/parameters/${reglable.key}`;
  const regle = await appeler('PUT', versComportement, { expectedRevision: reglable.revision, value: !reglable.value, note: 'Photo' });
  await appeler('POST', `${versComportement}/reset`, { expectedRevision: regle.parameter.revision, note: 'Photo' });

  // Actifs patrimoniaux (Évolution A) : activer le réglage pour bpm, exercer les 7 demandes, puis rétablir la valeur livrée.
  const { applications: appsPat } = await appeler('GET', '/api/admin/modules/patrimoine');
  const paramActifs = appsPat.find((a) => a.appId === 'mon-projet-de-vie').parametres.find((p) => p.key === 'patrimoine.actifsActifs');
  const versActifs = '/api/admin/modules/patrimoine/apps/mon-projet-de-vie/parameters/patrimoine.actifsActifs';
  const actifsOn = await appeler('PUT', versActifs, { expectedRevision: paramActifs.revision, value: true, note: 'Photo actifs' });
  const actifCree = await appeler('POST', '/api/mon-projet-de-vie/patrimoine/assets', {
    requestKey: requestKey(), label: 'Vélo électrique', assetType: 'vehicule', acquisitionDate: '2026-12-02',
    acquisitionValue: 1800, patrimoineContribution: 1200, budgetContribution: 600, residualValue: 200, note: 'Photo',
  });
  await appeler('GET', '/api/mon-projet-de-vie/patrimoine/detail');
  await appeler('GET', '/api/mon-projet-de-vie/patrimoine/assets');
  const actifLu = await appeler('GET', `/api/mon-projet-de-vie/patrimoine/assets/${actifCree.asset.id}`);
  const actifMod = await appeler('PUT', `/api/mon-projet-de-vie/patrimoine/assets/${actifCree.asset.id}`, {
    expectedRevision: actifLu.asset.revision, label: 'Vélo électrique urbain', annualRatePct: -12, valuationMethod: 'compound', note: 'Ajusté',
  });
  const actifReeval = await appeler('POST', `/api/mon-projet-de-vie/patrimoine/assets/${actifCree.asset.id}/revalue`, {
    expectedRevision: actifMod.asset.revision, valuationDate: '2026-12-06', value: 1750, note: 'Estimation',
  });
  await appeler('POST', `/api/mon-projet-de-vie/patrimoine/assets/${actifCree.asset.id}/dispose`, {
    expectedRevision: actifReeval.asset.revision, disposalDate: '2026-12-09', disposalValue: 1700, note: 'Revente',
  });
  await appeler('POST', `${versActifs}/reset`, { expectedRevision: actifsOn.parameter.revision, note: 'Retour défaut' });

  // Import bancaire CSV / OFX : aperçu sans écriture puis exécution atomique idempotente.
  const csvReleve = 'Date;Libellé;Montant\n2026-12-08;Boulangerie du coin;-14,50\n2026-12-09;Remboursement mutuelle;25,00\n';
  const apercuImport = await appeler('POST', '/api/mon-projet-de-vie/operations/import/preview', { contenu: csvReleve, format: 'csv' });
  await appeler('POST', '/api/mon-projet-de-vie/operations/import', {
    requestKey: requestKey(),
    ignorerDoublons: true,
    lignes: apercuImport.lignes.map(({ date, direction, label, amount, costCenterRef }) => ({ date, direction, label, amount, costCenterRef })),
  });

  await applicationAutonome({ appeler, requestKey, projectId, aaApp });

  // Le scénario de chaque application inscrite : le compte principal, et un second qui peut le rejoindre.
  const { cookie: cookieInvite } = await call(base, 'POST', '/api/auth/login', { email: 'membre@example.test', password: 'PasswordMembre123!' });
  const parler = (qui) => async (methode, adresse, corps) => {
    const r = await call(base, methode, adresse, corps, qui);
    if (r.status >= 400) throw new Error(`Photo des champs CHUB : ${methode} ${adresse} en échec (HTTP ${r.status}) : ${JSON.stringify(r.body)}`);
    return r.body;
  };
  for (const fiche of AVEC_SCENARIO) await (await chargerPiece(fiche.essais.champs))({ parler, cookie, cookieInvite, requestKey });
  await lectures();
}

/** Une application autonome : une ligne créée puis modifiée, un calcul déclaré, une règle d'instanciation. */
async function applicationAutonome({ appeler, requestKey, projectId, aaApp }) {
  const { applications } = await appeler('GET', '/api/reglages/applications');
  const { calculs } = applications.find((a) => a.application === aaApp);
  await appeler('POST', `/api/aa/${aaApp}/calculs`, { calculs: [{ cle: calculs[0].cle, entrees: Object.fromEntries(calculs[0].entrees.map((e) => [e, 10])) }] });
  const { item } = await appeler('POST', `/api/aa/${aaApp}/risques`, { requestKey: requestKey(), projectId, intitule: 'Retard de livraison', cause: 'Fournisseur', probabilite: 'faible', impact: 'moyen', statut: 'ouvert' });
  await appeler('PUT', `/api/aa/${aaApp}/risques/${item.id}`, { expectedRevision: item.revision, reponse: 'Second fournisseur', statut: 'clos' });
}

/**
 * Toutes les lectures du catalogue. Celles qui prennent un filtre ou un identifiant sont listées ici avec leurs valeurs ;
 * les autres s'appellent telles quelles. Appelée deux fois (avant et après la clôture), pour voir les deux états.
 */
async function lireTout({ appeler, base, cookie, etat, noter, userId, projectId, taskId, fnEnvId, aaApp, budgetVie, projetId, abonnement }) {
  const operation = await etat((s) => Object.values(s.operations).find((o) => o.userId === userId && o.status === 'realized').id);
  const racine = await etat((s) => s.budgets[projetId].coreProjectId);
  const [bilan] = (await etat((s) => Object.values(s.closures).filter((c) => c.userId === userId).map((c) => c.periodKey))).sort();
  const [calendrier] = (await appeler('GET', '/api/calendar/catalog')).calendars;
  const [fichier] = [await appeler('GET', '/api/om/csv')].flat();
  const aa = (await appeler('GET', `/api/aa/${aaApp}/refThemes`)).items[0];
  const avecFiltres = {
    '/api/chub/schemas': ['?demande=CHUB.SESSION.DECONNECTER'],
    '/api/chub/openapi': ['?demande=CHUB.SESSION.DECONNECTER'],
    '/api/cycle': ['?anchorDay=5&date=2026-12-10&amount=100'],
    '/api/mon-projet-de-vie/periods/by-date': ['?date=2026-12-10'],
    '/api/mon-projet-de-vie/periods': ['', '?before=2026-12&limit=3'],
    '/api/mon-projet-de-vie/dashboard': ['?period=2026-12', ''],
    '/api/mon-projet-de-vie/figures/:key': ['/api/mon-projet-de-vie/figures/bpm.resultatPeriode?period=2026-12'],
    '/api/mon-projet-de-vie/register': ['', '?period=2026-12&direction=charge&status=realized', '?period=2026-11'],
    '/api/mon-projet-de-vie/project-flows': ['', '?source=all&until=2027-03-31', '?period=2026-12'],
    '/api/mon-projet-de-vie/reglements-par-cycle': ['', '?period=2026-12'],
    '/api/mon-projet-de-vie/lines/:id': [`/api/mon-projet-de-vie/lines/${operation}`, `/api/mon-projet-de-vie/lines/${encodeURIComponent(occurrenceKey(abonnement.id, '2026-12-03'))}?period=2026-12`],
    '/api/mon-projet-de-vie/centers': ['', '?period=2026-12&direction=charge&all=true'],
    '/api/mon-projet-de-vie/centers/:ref': ['/api/mon-projet-de-vie/centers/std:alimentation?period=2026-12', '/api/mon-projet-de-vie/centers/std:logement'],
    '/api/mon-projet-de-vie/history': ['', '?limit=5'],
    '/api/mon-projet-de-vie/projection': ['', '?horizon=10&rate=2&inflation=2'],
    '/api/mon-projet-de-vie/recurrences': ['', `?budgetId=${budgetVie}`],
    '/api/mon-projet-de-vie/closures/preview': [], // lu par le scénario juste avant la clôture (refusé pour un cycle déjà clos)
    '/api/mon-projet-de-vie/bilans/:periodKey': [`/api/mon-projet-de-vie/bilans/${bilan}`],
    '/api/mon-projet-de-vie/projects/:id': [`/api/mon-projet-de-vie/projects/${racine}`],
    '/api/mon-projet-de-vie/patrimoine/assets/:id': [], // exercé dans le bloc actifs de suiteDuScenario (nécessite patrimoine.actifsActifs)
    '/api/users': ['', '?limit=10&offset=0'],
    '/api/admin/modules/:moduleId': ['financement', ...AVEC_SCENARIO.map((f) => f.id)].map((id) => `/api/admin/modules/${id}`),
    '/api/admin/parameters/:key': ['/api/admin/parameters/bpm.verrouCycleSuivant'],
    '/api/admin/reglages/journal': ['?limit=20&offset=0'],
    '/api/reglages/bootstrap': ['', '?interface=famille'],
    '/api/reglages/textes': ['', '?interface=famille&deja=mon-projet-de-vie'],
    '/api/admin/calculs-de-base': ['', '?period=2026-12'],
    '/api/admin/metrics/:key': ['/api/admin/metrics/bpm.resultatPeriode'],
    '/api/admin/journal': ['?limit=20'],
    '/api/om/objects': ['?q=contrat&kind=coreProject&scope=all', ''],
    '/api/om/objects/:id': [`/api/om/objects/${operation}`],
    '/api/om/csv/:file': [`/api/om/csv/${typeof fichier === 'string' ? fichier : fichier.file ?? fichier.files?.[0]}`],
    '/api/projects/:id': [`/api/projects/${projectId}`],
    '/api/tasks/:id': [`/api/tasks/${taskId}`],
    '/api/calendar/:id': [`/api/calendar/${calendrier.id}?from=2026-12-01&to=2026-12-31`],
    '/api/financement/envelopes': ['', '?targetType=generic'],
    '/api/financement/envelopes/:id': [`/api/financement/envelopes/${fnEnvId}`],
    '/api/budget/budgets/:id': [`/api/budget/budgets/${budgetVie}`],
    '/api/budget/recurrences': ['', `?budgetId=${budgetVie}`],
    '/api/budget/categories': ['?archived=true', ''],
    '/api/aa/:app/:collection': [`/api/aa/${aaApp}/risques?projectId=${projectId}`, `/api/aa/${aaApp}/refThemes`],
    '/api/aa/:app/:collection/:id': [`/api/aa/${aaApp}/refThemes/${aa.id}`],
  };
  for (const e of CHUB_CATALOGUE) {
    if (e.methode !== 'GET' || e.transport === 'flux' || e.route.startsWith('/api/ops/') || AVEC_SCENARIO.some((f) => f.id === e.acteur)) continue; // ces applications et middlewares N2 d'exploitation ont leur propre scénario
    for (const variante of avecFiltres[e.route] ?? ['']) await appeler('GET', variante.startsWith('/') ? variante : e.route + variante);
  }

  // Flux temps réel : la connexion s'ouvre, le premier évènement est lu, puis elle se ferme.
  const arret = new AbortController();
  const flux = await fetch(`${base}/api/chub/flux`, { headers: { cookie }, signal: arret.signal });
  const premier = new TextDecoder().decode((await flux.body.getReader().read()).value);
  arret.abort();
  const evenement = /^event: (\S+)\ndata: (.*)/.exec(premier);
  noter('CHUB.TEMPS_REEL.ABONNER', {}, {}, { status: flux.status, body: { [evenement[1]]: JSON.parse(evenement[2]) } });
}

/**
 * Après la fermeture de session : déconnexion partout, profil créé, puis outils de recette (qui vident la base).
 * Un profil ne se crée directement que sur un site sans connexion exigée : ce seul appel passe par la route du module,
 * sans le serveur HTTP (qui l'exige ici).
 */
async function finDuScenario({ socle, base, call, identifiants }, noter) {
  const appeler = async (methode, adresse, corps, cookie) => {
    const r = await call(base, methode, adresse, corps, cookie);
    if (r.status >= 400) throw new Error(`Photo des champs CHUB : ${methode} ${adresse} en échec (HTTP ${r.status}) : ${JSON.stringify(r.body)}`);
    return r;
  };
  await appeler('POST', '/api/auth/logout-all', {}, (await appeler('POST', '/api/auth/login', identifiants)).cookie);
  const { cookie } = await appeler('POST', '/api/auth/login', identifiants);
  const totpSetup = await appeler('POST', '/api/auth/totp/setup', {}, cookie);
  await appeler('POST', '/api/auth/totp/enable', { code: totpCode(totpSetup.body.secret) }, cookie);
  await appeler('POST', '/api/auth/totp/disable', { password: identifiants.password, code: totpCode(totpSetup.body.secret) }, cookie);
  const profil = { requestKey: 'champs-profil', label: 'Profil créé', userType: 'individuel', openingStock: 500, openingDate: '2026-12-01', anchorDay: 1, cycleStartDate: '2026-12-01' };
  const [, , creerProfil] = socle.routesOf(socle.registry.modules.get('users')).find(([methode, route]) => methode === 'POST' && route === '/api/users');
  noter('CHUB.PROFILS.CREER', profil, {}, { status: 201, body: await creerProfil({ body: profil }) });
  await appeler('PUT', '/api/_recette/today', { date: JOUR }, cookie);
  await appeler('POST', '/api/_recette/reset', {}, cookie);
}
