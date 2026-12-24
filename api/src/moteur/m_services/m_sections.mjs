// Catalogue unique des sections du site (« cinq sections autonomes, un seul site », vision du 27/11/2026).
// Le code reste un seul site ; la section est une notion commune à la base, à l'API et au site :
// - la base range chaque collection dans la table préfixée de sa section (`engines/tables.mjs`) ;
// - le registre en déduit la section propriétaire de chaque nature d'objet (un fait, une section propriétaire) ;
// - le site lit le même catalogue (copie typée vérifiée par `web/src/app/platform/sections.spec.ts`).
import { existsSync, readFileSync } from 'node:fs';
import { FICHES } from '../../../../shared/moteur/m_inscriptions.mjs';

/** Catalogue minimal intégré pour une exécution autonome du moteur extrait hors du dépôt RJS Forecast. */
const M_CATALOGUE_SECTIONS_AUTONOME = {
  sections: [
    {
      key: 'moteur', prefix: 'M', order: 70, label: 'Moteur', verb: 'exécuter', tone: null, technique: true,
      promise: 'Porter les organes techniques réutilisables du moteur en toute indépendance des domaines métier.',
      decides: 'Les tables techniques et génériques du moteur partagées par toutes les couches.',
      collections: ['calendarPreferences', 'envelopes', 'envelopeRequests', 'envelopeOverruns', 'envelopeReturns', 'cycleLinks', 'cycles', 'closures', 'closingDecisions', 'budgetCaps'],
    },
    {
      key: 'reglages', prefix: 'REG', order: 90, label: 'Réglages', verb: 'régler', tone: null, technique: true,
      promise: 'Paramètres, formats et réglages.',
      decides: 'Paramètres globaux et par profil.',
      collections: ['parameters', 'settingsSnapshots', 'settingsJournal', 'settingsRights', 'profileParameters'],
    },
    {
      key: 'systeme', prefix: 'SY', order: 99, label: 'Système', verb: null, tone: null,
      promise: 'Socle technique système.',
      decides: 'Reçus d’idempotence et collections système.',
      collections: ['creationRequests'],
    },
  ],
  flows: [],
};

const catalogUrl = new URL('../../../../shared/sections.json', import.meta.url);
const catalog = existsSync(catalogUrl) ? JSON.parse(readFileSync(catalogUrl, 'utf8')) : M_CATALOGUE_SECTIONS_AUTONOME;

/** Les sections du catalogue et celle de chaque application inscrite, dans l'ordre du site ; `systeme` (le socle commun) en dernier. */
export const SECTION_LIST = Object.freeze([...catalog.sections, ...FICHES.flatMap((f) => (f.section ? [f.section] : []))]
  .sort((a, b) => a.order - b.order)
  .map((s) => Object.freeze({ ...s, collections: Object.freeze([...s.collections]) })));
/** Les neuf flux entre sections (la boucle du projet de vie). */
export const SECTION_FLOWS = Object.freeze(catalog.flows.map((f) => Object.freeze({ ...f })));
export const SYSTEM_SECTION = 'systeme';

const byKey = new Map(SECTION_LIST.map((s) => [s.key, s]));
const byCollection = new Map(SECTION_LIST.flatMap((s) => s.collections.map((c) => [c, s.key])));

export const sectionByKey = (key) => byKey.get(key) ?? null;

// Collections des applications autonomes : déclarées par chaque application (donnees.json, voir applications.mjs),
// rangées dans leur section, en tables « AA_ » + préfixe de la section (engines/tables.mjs).
const byApplicationCollection = new Map();
/** Range une collection d'application autonome dans sa section ; refusé si elle recoupe une collection du socle. */
export function declareApplicationCollection(collection, sectionKey) {
  if (!byKey.has(sectionKey)) throw new Error(`Section inconnue pour la collection d'application ${collection} : ${sectionKey}`);
  if (byCollection.has(collection)) throw new Error(`La collection ${collection} appartient déjà au socle : une application autonome a ses propres collections.`);
  const known = byApplicationCollection.get(collection);
  if (known && known !== sectionKey) throw new Error(`La collection d'application ${collection} est déjà rangée dans ${known}.`);
  byApplicationCollection.set(collection, sectionKey);
}
/** Section d'une collection d'application autonome, sinon null. */
export const applicationSectionOf = (collection) => byApplicationCollection.get(collection) ?? null;
/** Section d'une collection ; une collection hors catalogue appartient au système. */
export const sectionOfCollection = (collection) => byCollection.get(collection) ?? byApplicationCollection.get(collection) ?? SYSTEM_SECTION;
/** Collection rangée explicitement dans une section (et pas seulement par défaut au système). */
export const isCataloguedCollection = (collection) => byCollection.has(collection);

/** Vérifications de cohérence du catalogue, rejouées au chargement : clés, préfixes et collections uniques, flux entre sections connues. */
function validate() {
  const seen = (list, what) => {
    const dup = list.filter((x, i) => list.indexOf(x) !== i);
    if (dup.length) throw new Error(`Catalogue des sections : ${what} en double (${[...new Set(dup)].join(', ')}).`);
  };
  seen(SECTION_LIST.map((s) => s.key), 'clé');
  seen(SECTION_LIST.map((s) => s.prefix), 'préfixe');
  seen(SECTION_LIST.flatMap((s) => s.collections), 'collection');
  if (!byKey.has(SYSTEM_SECTION)) throw new Error('Catalogue des sections : la section système manque.');
  for (const f of SECTION_FLOWS) {
    if (!byKey.has(f.from) || !byKey.has(f.to) || f.from === SYSTEM_SECTION || f.to === SYSTEM_SECTION) throw new Error(`Catalogue des sections : flux ${f.n} entre sections inconnues.`);
  }
}
validate();
