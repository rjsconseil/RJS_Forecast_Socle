/**
 * Poupées russes de l'exploitation · le contrat.
 *
 *   1 Plateforme    le site : connexion, thème, menu, page des modules (`platform/`, `plan/`)
 *   2 Suite         le cadre commun à toutes les applications d'exploitation (`suite-cadre/cadre/`)
 *   3 Application   Programme, Maintenance, Forge… : une fiche chacune, `<application>.application.ts`
 *   4 Famille       les outils qui servent le même geste : Maintenance, MCO, Supervision…
 *   5 Outil         un écran, avec son code officiel quand le manifeste des outils le documente
 *   6 Bloc          panneau, onglets, tableau, tiroir, chiffre clé (`suite-cadre/blocs/`)
 *
 * Chaque poupée ne connaît que celle qui la contient. Les niveaux 3, 4 et 5 se décrivent une seule fois, dans la fiche de
 * l'application ; le menu, les adresses, les titres, les étapes, les onglets, le fil d'Ariane, la recherche et le
 * signalement en sont tirés ici. Un outil ne déclare rien d'autre, et n'écrit jamais l'adresse d'un autre outil : il le
 * nomme (`cadre/suite-links.ts`).
 *
 * Ce fichier part dans le premier chargement du site avec les fiches : il n'importe que des types et les textes.
 * Notice : docs/socle/POUPEES-RUSSES.md. Garde-fou : `npm run controle:poupees -- --verifier`.
 */
import type { Type } from '@angular/core';
import type { Route } from '@angular/router';
import { texteDuSite, textesALaLecture } from '../../core/textes';
import type { ApplicationDeclaration } from '../../platform/application';
import type { PlanSection } from '../../plan/site-plan';
import type { SuitePartTone, SuiteText, SuiteToolBadge } from './suite-display';
import type { SuiteIcon } from './suite-icons';

/** Un écran, chargé à l'ouverture. Son chemin s'écrit en toutes lettres : l'index des textes le lit dans la fiche. */
export type SuiteScreen = () => Promise<Type<unknown>>;

/** Les grandes familles d'outils, telles que les événements signalés les nomment (`protocole-ops-event.mjs`). */
export type SuiteOpsFamily = 'pilotage' | 'maintenance' | 'mco' | 'supervision' | 'plateforme';

/** Une grande famille garde sa teinte dans toutes les applications : on la reconnaît avant de lire son nom. */
export const SUITE_HUES: Readonly<Record<SuiteOpsFamily, SuitePartTone>> = {
  pilotage: 'projets',
  maintenance: 'quotidien',
  mco: 'cycles',
  supervision: 'patrimoine',
  plateforme: 'budget',
};

/** Poupée 5, ouverte : l'objet d'un outil sur sa propre page (une fiche projet). Il garde l'onglet de son outil. */
export interface SuiteToolDetail {
  /** Adresse sous celle de l'application : `projets/:id`. */
  readonly path: string;
  /** Son nom tant que la page n'a pas publié celui de l'objet (`publishObjectLabel`). */
  readonly label: SuiteText;
  readonly load: SuiteScreen;
}

/** Poupée 5 · un outil : un écran. */
export interface SuiteTool {
  /** Nom stable, unique dans tout le site : c'est par lui qu'un autre écran l'ouvre. */
  readonly id: string;
  /** Adresse sous celle de l'application ; vide pour l'outil d'accueil. */
  readonly path: string;
  /** Code officiel du manifeste des outils (OUT-MNT-01…), pour un outil documenté. */
  readonly code?: `OUT-${string}`;
  readonly label: SuiteText;
  /** À quoi il sert, en une phrase : l'aide affichée à côté du titre et dans la recherche. */
  readonly help: SuiteText;
  readonly icon: SuiteIcon;
  readonly load: SuiteScreen;
  /** L'outil sous lequel il se range : en retrait dans le menu, et leurs onglets ensemble. Absent, il mène son groupe. */
  readonly under?: string;
  /** Ses pages d'objet ; la première est celle qu'on ouvre en nommant l'outil et un identifiant. */
  readonly details?: readonly SuiteToolDetail[];
  /** Ses anciennes adresses : elles mènent toujours à lui. Celle qui commence par `/` vient d'une autre application. */
  readonly aliases?: readonly string[];
}

/** Un outil de la famille rangé dans une autre application : il se montre ici et s'ouvre chez lui. */
export interface SuiteLinkedTool {
  /** Le nom de l'outil, ou de la page du site, à ouvrir. */
  readonly id: string;
  readonly code?: `OUT-${string}`;
  readonly label: SuiteText;
  readonly help: SuiteText;
}

/** Poupée 4 · une famille : les outils qui servent le même geste. Ses onglets sont ses outils, et eux seuls. */
export interface SuiteFamily {
  readonly id: string;
  readonly label: SuiteText;
  readonly help: SuiteText;
  /** La grande famille dont elle relève : elle donne sa teinte et classe ce qu'on signale depuis ses outils. */
  readonly ops: SuiteOpsFamily;
  /** Sa teinte, quand ce n'est pas celle de sa grande famille. */
  readonly hue?: SuitePartTone;
  readonly tools: readonly [SuiteTool, ...SuiteTool[]];
  readonly linked?: readonly SuiteLinkedTool[];
}

/** Poupée 3 · une application : sa fiche. Le premier outil de la première famille est son accueil. */
export interface SuiteApplication {
  readonly id: string;
  /** Le module qui la sert, tel que `shared/applications/<module>.json` le nomme. */
  readonly module: string;
  readonly basePath: `/${string}`;
  /** Qui signale, quand l'écran ouvert n'a pas de code officiel. */
  readonly source: string;
  /** Sa couleur sur la page des modules. */
  readonly tone: string;
  readonly icon: SuiteIcon;
  readonly texts: {
    readonly title: SuiteText;
    readonly shortTitle: SuiteText;
    readonly acronym: SuiteText;
    readonly eyebrow: SuiteText;
    readonly mission: SuiteText;
  };
  /** Le composant qui branche ses données sur le cadre commun. */
  readonly frame: SuiteScreen;
  readonly families: readonly [SuiteFamily, ...SuiteFamily[]];
}

export const suiteHue = (family: SuiteFamily): SuitePartTone => family.hue ?? SUITE_HUES[family.ops];

const suite = new Map<string, SuiteApplication>();

/**
 * Écrit une fiche et l'inscrit dans la suite : le bandeau et la recherche la montrent aussitôt dans toutes les autres
 * applications, sans liste à tenir. Les noms de ses outils restent connus du compilateur (`SuiteToolId`).
 */
export function defineSuiteApplication<const A extends SuiteApplication>(application: A): A {
  suite.set(application.id, application);
  return application;
}

/** Les outils rangés avec lui, celui qui mène le groupe d'abord. Une famille sans groupe montre tous ses outils. */
export function suiteGroup(family: SuiteFamily, tool: SuiteTool): readonly SuiteTool[] {
  if (!family.tools.some((entry) => entry.under)) return family.tools;
  const head = tool.under ?? tool.id;
  return family.tools.filter((entry) => entry.id === head || entry.under === head);
}

/** Les applications de la suite, dans l'ordre où la plateforme charge leurs fiches (`platform/interfaces.gen.ts`). */
export const suiteApplications = (): SuiteApplication[] => [...suite.values()];

/** Les noms des outils d'une fiche : une pastille ou un raccourci posé sur un outil absent ne compile pas. */
export type SuiteToolId<A extends SuiteApplication> = A['families'][number]['tools'][number]['id'];

/** Les pastilles de ses onglets, outil par outil. */
export type SuiteBadges<A extends SuiteApplication = SuiteApplication> = Partial<Record<SuiteToolId<A>, SuiteToolBadge>>;

// ---------- Ce qu'une application dit de ses outils : elle les nomme, le cadre en tire l'adresse, la teinte et l'icône ----------

/** « Nouveau » : un geste de création, rangé sous l'outil où l'objet se retrouvera. */
export interface SuiteCreation {
  readonly kind: string;
  readonly label: string;
  /** La touche qui le choisit une fois le menu ouvert. */
  readonly key: string;
  readonly tool: string;
  /** Par défaut, l'icône de l'outil. */
  readonly icon?: SuiteIcon;
}

/** « Aller vers » : un autre outil et, s'il est mesuré, son chiffre du moment. */
export interface SuiteBridge {
  readonly tool: string;
  /** Ce que le chiffre compte, ou ce qu'on trouve là-bas. */
  readonly label: string;
  readonly value?: string | number;
  readonly hint?: string;
  readonly state?: 'ok' | 'watch';
}

/** L'alerte du moment, et l'outil où la traiter. */
export interface SuiteAlert {
  readonly tool: string;
  readonly title: string;
  readonly text: string;
  readonly action: string;
}

// ---------- Ce qu'on tire d'une fiche : où l'on est, et où l'on peut aller ----------

/** Une position dans les poupées : la famille, l'outil et, s'il y en a un d'ouvert, le détail. */
export interface SuitePlace {
  readonly family: SuiteFamily;
  readonly tool: SuiteTool;
  readonly detail: SuiteToolDetail | null;
}

const cleanPath = (url: string): string => url.split(/[?#]/)[0].replace(/\/+$/, '');
const escaped = (text: string): string => text.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
/** `projets/:id` reconnaît une adresse de fiche, et elle seule. */
const patternOf = (path: string): RegExp =>
  new RegExp('^' + path.split('/').map((part) => (part.startsWith(':') ? '[^/]+' : escaped(part))).join('/') + '$');

export const suiteToolLink = (application: SuiteApplication, tool: SuiteTool): string =>
  tool.path ? `${application.basePath}/${tool.path}` : application.basePath;

/** Tous les outils de l'application, dans l'ordre de la fiche : c'est celui des flèches et de la recherche. */
export const suiteTools = (application: SuiteApplication): SuitePlace[] =>
  application.families.flatMap((family) => family.tools.map((tool) => ({ family, tool, detail: null })));

/**
 * L'adresse d'un outil de la suite, trouvé par son nom ; avec un identifiant, celle de l'objet sur sa propre page (le premier
 * `details` de l'outil). Null si aucune fiche ne déclare cet outil.
 */
export function suiteAddress(id: string, ...values: readonly string[]): string | null {
  for (const application of suite.values()) {
    const tool = suiteTools(application).find((place) => place.tool.id === id)?.tool;
    if (!tool) continue;
    const detail = values.length > 0 ? tool.details?.[0] : undefined;
    if (!detail) return suiteToolLink(application, tool);
    const rest = [...values];
    return [application.basePath, ...detail.path.split('/').map((part) => (part.startsWith(':') ? encodeURIComponent(rest.shift() ?? '') : part))].join('/');
  }
  return null;
}

/** Ce que le cadre montre d'un outil qu'on nomme : son nom, à quoi il sert, où il est rangé, sa teinte et son icône. */
export interface SuiteToolCard {
  readonly label: SuiteText;
  readonly help: SuiteText;
  readonly family: SuiteText;
  readonly hue: SuitePartTone;
  readonly icon: SuiteIcon;
}

/** Un outil par son nom, d'abord chez lui, sinon là où une famille le montre. Null s'il n'est pas de la suite. */
export function suiteToolCard(id: string): SuiteToolCard | null {
  const families = [...suite.values()].flatMap((application) => application.families);
  for (const family of families) {
    const tool = family.tools.find((entry) => entry.id === id);
    if (tool) return { label: tool.label, help: tool.help, family: family.label, hue: suiteHue(family), icon: tool.icon };
  }
  for (const family of families) {
    const shown = family.linked?.find((entry) => entry.id === id);
    if (shown) return { label: shown.label, help: shown.help, family: family.label, hue: suiteHue(family), icon: 'ouvrir' };
  }
  return null;
}

/** L'outil ouvert à cette adresse ; null hors de l'application. */
export function suitePlace(application: SuiteApplication, url: string): SuitePlace | null {
  const path = cleanPath(url);
  if (path !== application.basePath && !path.startsWith(application.basePath + '/')) return null;
  const rest = path.slice(application.basePath.length + 1);
  for (const place of suiteTools(application)) {
    const { tool } = place;
    if (tool.path === rest || tool.aliases?.includes(rest)) return place;
    const detail = tool.details?.find((entry) => patternOf(entry.path).test(rest));
    if (detail) return { ...place, detail };
  }
  return null;
}

/** Les outils d'avant et d'après, d'un bout à l'autre de l'application. */
export function suiteNeighbours(application: SuiteApplication, tool: SuiteTool): { previous: SuiteTool | null; next: SuiteTool | null } {
  const tools = suiteTools(application).map((place) => place.tool);
  const at = tools.indexOf(tool);
  return { previous: tools[at - 1] ?? null, next: at < 0 ? null : tools[at + 1] ?? null };
}

/** Ce qu'un événement signalé dit de son origine : l'outil officiel s'il en est un, sinon l'application. */
export const suiteReportOrigin = (application: SuiteApplication, place: SuitePlace | null) => ({
  sourceOutil: place?.tool.code ?? application.source,
  famille: (place?.family ?? application.families[0]).ops,
  composant: place?.tool.id ?? application.id,
});

// ---------- La déclaration de la plateforme (`platform/application.ts`), tirée de la fiche ----------

const sectionTone = (family: SuiteFamily): string => `astra-${suiteHue(family)}`;

function menuParentOf(application: SuiteApplication, family: SuiteFamily, tool: SuiteTool): { menuParent?: string } {
  const head = tool.under && family.tools.find((entry) => entry.id === tool.under);
  return head ? { menuParent: suiteToolLink(application, head) } : {};
}

function sectionOf(application: SuiteApplication, family: SuiteFamily, index: number): PlanSection {
  const tone = sectionTone(family);
  return {
    id: family.id, acronym: String(index + 1), label: family.label, intention: family.help, description: family.help,
    tone, space: 'bpm-parcours', home: 'direct',
    pages: family.tools.map((tool) => ({
      id: tool.id, label: tool.label, link: suiteToolLink(application, tool), symbol: '◫', icon: tool.icon, tone,
      description: tool.help, result: tool.label, exact: true, ...menuParentOf(application, family, tool),
    })),
  };
}

const ancienneAilleurs = (path: string): boolean => path.startsWith('/');

/** Les adresses qu'un outil avait dans une autre application. Le chemin d'arrivée reste relatif : la question posée (`?runbook=`) suit. */
const routesVenuesDAilleurs = (application: SuiteApplication, tool: SuiteTool): Route[] =>
  (tool.aliases ?? []).filter(ancienneAilleurs).map((path) => ({ path: path.slice(1), pathMatch: 'full', redirectTo: suiteToolLink(application, tool).slice(1) }));

/** L'outil, ses fiches, puis ses anciennes adresses. */
function routesOf(application: SuiteApplication, tool: SuiteTool): Route[] {
  return [
    { path: tool.path, pathMatch: 'full', title: texteDuSite(tool.label), loadComponent: tool.load },
    ...(tool.details ?? []).map((detail): Route => ({ path: detail.path, title: texteDuSite(detail.label), loadComponent: detail.load })),
    ...(tool.aliases ?? []).filter((path) => !ancienneAilleurs(path)).map((path): Route => ({ path, pathMatch: 'full', redirectTo: tool.path || application.basePath })),
  ];
}

/**
 * Ce que la plateforme attend d'une application, tiré de sa fiche : sa zone et ses sections (une par famille), ses
 * adresses, ses fiches et ses redirections. L'identité (`id`, `categorie`, `moteur`, `role`) reste écrite dans la
 * déclaration : l'index des textes et la page des modules la lisent là.
 */
export function suiteDeclaration(application: SuiteApplication): Pick<ApplicationDeclaration,
  'presentation' | 'menuReglages' | 'marque' | 'tones' | 'zone' | 'routes' | 'details' | 'aliases'> {
  const { basePath, texts, families } = application;
  const places = suiteTools(application);
  return {
    presentation: 'forecast',
    menuReglages: 'lien',
    marque: { cle: texts.shortTitle, aide: texts.mission },
    tones: [...new Set(families.map(sectionTone))],
    zone: textesALaLecture({
      id: application.id, kind: 'zone', numbered: true, label: texts.shortTitle, acronym: texts.acronym, eyebrow: texts.eyebrow,
      mission: texts.mission, home: basePath, band: 'flagship', size: 'feature', tone: application.tone, module: application.module,
      sections: families.map((family, index) => sectionOf(application, family, index)),
    }),
    routes: [{
      path: basePath.slice(1), title: texteDuSite(texts.title), loadComponent: application.frame,
      children: places.flatMap(({ tool }) => routesOf(application, tool)),
    }, ...places.flatMap(({ tool }) => routesVenuesDAilleurs(application, tool))],
    details: textesALaLecture(places.flatMap(({ family, tool }) => (tool.details ?? []).map((detail) => ({
      pattern: patternOf(`${basePath}/${detail.path}`), section: family.id, parent: suiteToolLink(application, tool), label: detail.label,
    })))),
    aliases: Object.fromEntries(places.flatMap(({ tool }) => (tool.aliases ?? []).map((path) => [ancienneAilleurs(path) ? path : `${basePath}/${path}`, suiteToolLink(application, tool)]))),
  };
}
