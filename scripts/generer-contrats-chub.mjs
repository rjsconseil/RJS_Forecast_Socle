#!/usr/bin/env node
// Génère le contrat TypeScript strict côté navigateur (`web/src/app/chub/chub-contrats.gen.ts`)
// directement depuis la source de vérité serveur `CHUB_CATALOGUE` (`api/src/produit/chub-catalogue.mjs`).
// Garantit 0 divergence entre les 217 intentions serveur et le client Angular `ChubClient`.
//
// Usage :
//   node scripts/generer-contrats-chub.mjs            génère le fichier
//   node scripts/generer-contrats-chub.mjs --verifier vérifie sans écrire (code 1 si dérive)
import { readFileSync, writeFileSync, existsSync } from 'node:fs';
import { join, resolve } from 'node:path';
import { CHUB_CATALOGUE } from '../api/src/produit/chub-catalogue.mjs';
import { TOUS_LES_MODULES } from '../api/src/modules/index.mjs';
import { FICHES, lirePiece } from '../m_moteur/shared/m_registrations.mjs';

const ROOT = resolve(import.meta.dirname, '..');
const TARGET = join(ROOT, 'web/src/app/chub/chub-contrats.gen.ts');
const NATURES = join(ROOT, 'web/src/app/platform/natures.gen.ts');
const INTERFACES = join(ROOT, 'web/src/app/platform/interfaces.gen.ts');
const VERIFIER = process.argv.includes('--verifier');

/** Même règle que `api/test/anonymous-reads.test.mjs` : lectures GET qui exigent un utilisateur actif. */
const USER_BOUND_PREFIXES = [
  '/api/mon-projet-de-vie/',
  '/api/budget/',
  '/api/financement/envelopes',
  '/api/patrimoine',
  '/api/projects',
  '/api/tasks',
  '/api/admin/calculs-de-base',
];
const OPEN_CALENDAR_PATHS = new Set(['/api/calendar', '/api/calendar/catalog']);

function exigeUtilisateurLecture(methode, route) {
  if (methode !== 'GET') return false;
  if (route.startsWith('/api/calendar')) return !OPEN_CALENDAR_PATHS.has(route);
  return USER_BOUND_PREFIXES.some((prefix) => route === prefix || route.startsWith(prefix.endsWith('/') ? prefix : `${prefix}/`));
}

/** Ce que vaut un champ absent d'une ligne de la table générée. */
const VALEURS_COURANTES = {
  transport: 'json', publique: false, idempotence: false, idempotenceEtat: false, revision: false, exigeUtilisateur: false,
  paramsChemin: [], parametresFixes: null,
};

export function construireContratsTs() {
  const entries = CHUB_CATALOGUE.map((e) => ({
    demande: e.demande,
    domaine: e.domaine,
    acteur: e.acteur,
    effet: e.effet,
    transport: e.transport ?? 'json',
    publique: Boolean(e.publique),
    idempotence: Boolean(e.idempotence),
    idempotenceEtat: Boolean(e.idempotenceEtat),
    revision: Boolean(e.revision),
    exigeUtilisateur: Boolean(e.exigeUtilisateur) || exigeUtilisateurLecture(e.methode, e.route),
    methode: e.methode,
    route: e.route,
    paramsChemin: [...e.paramsChemin],
    parametresFixes: e.parametresFixes ? { ...e.parametresFixes } : null,
  }));

  const union = entries.map((e) => `  | '${e.demande}'`).join('\n');
  // Chargée à l'ouverture du site : une ligne n'écrit que ce qui s'écarte des valeurs courantes, dites une seule fois.
  const mapRows = entries
    .map(({ demande, ...e }) => `  '${demande}': ${JSON.stringify(Object.fromEntries(
      Object.entries(e).filter(([cle, valeur]) => JSON.stringify(valeur) !== JSON.stringify(VALEURS_COURANTES[cle])),
    ))},`)
    .join('\n');

  return `// Fichier généré automatiquement par \`scripts/generer-contrats-chub.mjs\` depuis \`api/src/produit/chub-catalogue.mjs\`.
// Ne pas éditer à la main : relancer \`npm run chub:contrats\`.
// Neutralité CHUB garantie : aucun code d'interface métier, uniquement des intentions canoniques \`CHUB.*\`.

export type ChubEffet = 'lecture' | 'apercu' | 'mutation' | 'flux' | 'telechargement';
export type ChubTransport = 'json' | 'flux' | 'telechargement';

export type ChubDemande =
${union};

export interface ChubContratMeta {
  readonly demande: ChubDemande;
  readonly domaine: string;
  readonly acteur: string;
  readonly effet: ChubEffet;
  readonly transport: ChubTransport;
  readonly publique: boolean;
  readonly idempotence: boolean;
  readonly idempotenceEtat: boolean;
  readonly revision: boolean;
  readonly exigeUtilisateur: boolean;
  readonly methode: string;
  readonly route: string;
  readonly paramsChemin: readonly string[];
  readonly parametresFixes: Readonly<Record<string, string>> | null;
}

/** Ce que vaut un champ absent de la table. */
const VALEURS_COURANTES = ${JSON.stringify(VALEURS_COURANTES)} as const;
type ValeursCourantes = keyof typeof VALEURS_COURANTES;
type Ecart = Omit<ChubContratMeta, 'demande' | ValeursCourantes> & Partial<Pick<ChubContratMeta, ValeursCourantes>>;

const ECARTS: Readonly<Record<ChubDemande, Ecart>> = {
${mapRows}
};

export const CHUB_CONTRATS = Object.freeze(Object.fromEntries(
  Object.entries(ECARTS).map(([demande, ecart]) => [demande, { demande, ...VALEURS_COURANTES, ...ecart }]),
)) as Readonly<Record<ChubDemande, ChubContratMeta>>;

/** Retourne vrai si la demande CHUB est une lecture qui exige un profil utilisateur actif. */
export function estDemandeLectureUtilisateur(demande: string | undefined | null): boolean {
  if (!demande) return false;
  const meta = (CHUB_CONTRATS as Record<string, ChubContratMeta | undefined>)[demande];
  return Boolean(meta?.exigeUtilisateur);
}

/** Retourne vrai si la demande CHUB est garantie sans écriture (lecture, aperçu, flux, téléchargement). */
export function estDemandeSansEcritureContrat(demande: string): boolean {
  const meta = (CHUB_CONTRATS as Record<string, ChubContratMeta | undefined>)[demande];
  if (meta) return meta.effet === 'lecture' || meta.effet === 'apercu' || meta.effet === 'flux' || meta.effet === 'telechargement';
  return /\\.(LIRE|LISTER|DETAIL|RESOUDRE|CALCULER|SIMULER)$/.test(demande.trim());
}

interface RouteCompilee {
  readonly demande: ChubDemande;
  readonly methode: string;
  readonly params: readonly string[];
  readonly regex: RegExp;
}

const ROUTES_RESOLUBLES: readonly RouteCompilee[] = Object.values(CHUB_CONTRATS)
  .filter((c) => !c.parametresFixes && c.transport === 'json')
  .map((c) => {
    const params: string[] = [];
    const motif = c.route.replace(/:([a-zA-Z0-9_]+)/g, (_m, nom: string) => {
      params.push(nom);
      return '([^/]+)';
    });
    return { demande: c.demande, methode: c.methode, params, regex: new RegExp(\`^\${motif}$\`) };
  });

/**
 * Traduit une cible dynamique \`{ method, url }\` (ex. replanification déclarative du Calendrier)
 * en demande CHUB canonique + paramètres de chemin/requête, afin que 100 % des appels passent par CHUB.
 */
export function resoudreDemandeDepuisRoute(
  methode: string,
  url: string,
): { demande: ChubDemande; entree: Record<string, string> } | null {
  const m = methode.toUpperCase();
  const [pathname, search = ''] = url.split('?');
  for (const r of ROUTES_RESOLUBLES) {
    if (r.methode !== m) continue;
    const match = r.regex.exec(pathname);
    if (!match) continue;
    const entree: Record<string, string> = {};
    r.params.forEach((nom, i) => {
      entree[nom] = decodeURIComponent(match[i + 1]);
    });
    if (search) {
      for (const [k, v] of new URLSearchParams(search).entries()) {
        if (!(k in entree)) entree[k] = v;
      }
    }
    return { demande: r.demande, entree };
  }
  return null;
}
`;
}

/** Natures d'objet par préfixe d'identifiant, telles que chaque module les déclare (sans celles des applications autonomes). */
export function construireNaturesTs() {
  const lignes = TOUS_LES_MODULES.filter((m) => m.id !== 'applications').flatMap((m) => Object.entries(m.kinds ?? {}))
    .filter(([, def]) => def.prefix)
    .map(([nature, def]) => `  ${def.prefix}: '${nature}',`);
  return `// Fichier généré automatiquement par \`scripts/generer-contrats-chub.mjs\` depuis les natures déclarées par les modules.
// Ne pas éditer à la main : relancer \`npm run chub:contrats\`.

/** Natures d'objet, par préfixe d'identifiant (les mêmes que le registre de l'API). */
export const KIND_OF_PREFIX: Readonly<Record<string, string>> = {
${lignes.join('\n')}
};
`;
}

/** Les interfaces de chaque application inscrite, dans l'ordre de leur numéro : la première s'ouvre par défaut. */
export function construireInterfacesTs() {
  const interfaces = FICHES.flatMap((f) => f.interfaces).sort((a, b) => a.id - b.id)
    .map(({ site }) => lirePiece(site))
    .map(({ chemin, nom }) => ({ nom, depuis: chemin.replace(/^web\/src\/app\//, '../').replace(/\.ts$/, '') }));
  return `// Fichier généré automatiquement par \`scripts/generer-contrats-chub.mjs\` depuis les fiches \`shared/applications/\`.
// Ne pas éditer à la main : relancer \`npm run chub:contrats\`.
import type { ApplicationDeclaration } from './application';
${interfaces.map((i) => `import { ${i.nom} } from '${i.depuis}';`).join('\n')}

/** Les interfaces inscrites, dans l'ordre de leur numéro. */
export const INTERFACES_INSCRITES: readonly ApplicationDeclaration[] = [${interfaces.map((i) => i.nom).join(', ')}];
`;
}

if (import.meta.url === `file://${process.argv[1]}`) {
  const contenu = construireContratsTs();
  const interfaces = construireInterfacesTs();
  const natures = construireNaturesTs();
  if (VERIFIER) {
    const actuel = existsSync(TARGET) ? readFileSync(TARGET, 'utf8') : '';
    if (actuel !== contenu) {
      console.error('✗ web/src/app/chub/chub-contrats.gen.ts est désynchronisé avec CHUB_CATALOGUE. Relancer : npm run chub:contrats');
      process.exit(1);
    }
    if (!existsSync(NATURES) || readFileSync(NATURES, 'utf8') !== natures) {
      console.error('✗ web/src/app/platform/natures.gen.ts est désynchronisé avec les modules. Relancer : npm run chub:contrats');
      process.exit(1);
    }
    if (!existsSync(INTERFACES) || readFileSync(INTERFACES, 'utf8') !== interfaces) {
      console.error('✗ web/src/app/platform/interfaces.gen.ts est désynchronisé avec les fiches des applications. Relancer : npm run chub:contrats');
      process.exit(1);
    }
    console.log(`✓ Contrats TypeScript CHUB synchronisés (${CHUB_CATALOGUE.length} demandes).`);
  } else {
    writeFileSync(TARGET, contenu, 'utf8');
    writeFileSync(NATURES, natures, 'utf8');
    writeFileSync(INTERFACES, interfaces, 'utf8');
    console.log(`✓ Contrats TypeScript CHUB écrits : ${TARGET} (${CHUB_CATALOGUE.length} demandes).`);
  }
}
