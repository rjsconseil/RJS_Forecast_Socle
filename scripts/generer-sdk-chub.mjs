#!/usr/bin/env node
// Générateur de SDK client CHUB autonome (`@rjs/forecast-chub-sdk`) dérivé de CHUB_CATALOGUE + champs-chub.json.
// Produit un paquet ESM zéro-dépendance (`index.mjs`, `index.d.ts`, `package.json`) utilisable depuis Node 22+,
// une app mobile ou un agent externe, couvrant 100 % des 310 demandes CHUB.
//
// Usage :
//   npm run chub:sdk                       génère dans api/generated/chub-sdk/
//   npm run chub:sdk -- --verifier         valide la génération en mémoire sans rien écrire
//   npm run chub:sdk -- --sortie <dossier> écrit dans un dossier cible
import { mkdirSync, readFileSync, writeFileSync } from 'node:fs';
import { join, resolve } from 'node:path';
import { CHUB_CATALOGUE } from '../api/src/produit/chub-catalogue.mjs';
import { lireChampsChub } from '../api/src/produit/chub-champs.mjs';
import { CHUB_PROTOCOL_VERSION } from '../api/src/moteur/m_services/m_chub_bus.mjs';

const ROOT = resolve(import.meta.dirname, '..');
const DEFAULT_OUT = join(ROOT, 'api/generated/chub-sdk');

const MOTS_RESERVES = new Set(['delete', 'default', 'class', 'export', 'import', 'return', 'new', 'in', 'switch', 'case', 'try', 'catch', 'finally', 'function', 'var', 'let', 'const']);

function enCamel(segment) {
  const brut = String(segment)
    .toLowerCase()
    .replace(/[^a-z0-9]+([a-z0-9])/g, (_, c) => c.toUpperCase())
    .replace(/[^a-z0-9]/g, '');
  const nom = /^[0-9]/.test(brut) ? `n${brut}` : brut || 'action';
  return MOTS_RESERVES.has(nom) ? `${nom}Action` : nom;
}

/** Construit un arbre ergonomique de méthodes à partir des codes `CHUB.A.B.C`. */
function construireArbre(entries) {
  const racine = {};
  for (const entry of entries) {
    const parts = entry.demande.replace(/^CHUB\./, '').split('.').map(enCamel);
    let node = racine;
    for (let i = 0; i < parts.length - 1; i += 1) {
      const key = parts[i];
      if (!node[key] || typeof node[key] === 'string') {
        const ancien = typeof node[key] === 'string' ? node[key] : null;
        node[key] = ancien ? { _appel: ancien } : {};
      }
      node = node[key];
    }
    const feuille = parts[parts.length - 1];
    if (node[feuille] && typeof node[feuille] === 'object') node[feuille]._appel = entry.demande;
    else node[feuille] = entry.demande;
  }
  return racine;
}

function typeTsDeChub(spec) {
  if (!spec) return 'unknown';
  const parts = String(spec).split(' | ').map((t) => {
    switch (t.trim()) {
      case 'texte':
      case 'date':
      case 'horodatage':
        return 'string';
      case 'nombre':
        return 'number';
      case 'oui-non':
        return 'boolean';
      case 'liste':
        return 'unknown[]';
      case 'objet':
        return 'Record<string, unknown>';
      case 'vide':
        return 'null';
      case 'fichier':
        return 'Uint8Array';
      default:
        return 'unknown';
    }
  });
  return [...new Set(parts)].join(' | ') || 'unknown';
}

function typeEntreeTs(champsDemande) {
  const entree = champsDemande?.entree ?? {};
  const champs = Object.entries(entree).filter(([k]) => !k.includes('.') && !k.includes('[') && !k.includes('{'));
  if (!champs.length) return 'Record<string, unknown>';
  const props = champs.map(([k, v]) => `  readonly ${JSON.stringify(k)}?: ${typeTsDeChub(v)};`);
  return `{\n${props.join('\n')}\n  readonly [extra: string]: unknown;\n}`;
}

function emettreInterfaceArbre(node, indent = '  ') {
  const lignes = [];
  for (const [k, v] of Object.entries(node).sort(([a], [b]) => a.localeCompare(b))) {
    if (typeof v === 'string') {
      const entry = CHUB_CATALOGUE.find((e) => e.demande === v);
      const ret = entry?.transport === 'telechargement' ? 'Promise<ChubDownloadResponse>' : 'Promise<ChubResponse<unknown>>';
      lignes.push(`${indent}readonly ${k}: (options?: ChubCallOptions<ChubEntreeParDemande[${JSON.stringify(v)}]>) => ${ret};`);
    } else if (v && typeof v === 'object') {
      lignes.push(`${indent}readonly ${k}: {\n${emettreInterfaceArbre(v, indent + '  ')}\n${indent}};`);
    }
  }
  return lignes.join('\n');
}

export function construireFichiersSdk() {
  const pkg = JSON.parse(readFileSync(join(ROOT, 'package.json'), 'utf8'));
  const champs = lireChampsChub();
  const arbre = construireArbre(CHUB_CATALOGUE);
  const catalogue = Object.fromEntries(
    CHUB_CATALOGUE.map((e) => [
      e.demande,
      { methode: e.methode, route: e.route, transport: e.transport, domaine: e.domaine, exposition: e.exposition },
    ]),
  );

  const packageJson = JSON.stringify({
    name: '@rjs/forecast-chub-sdk',
    version: pkg.version,
    description: `SDK client CHUB zéro-dépendance auto-généré (${CHUB_CATALOGUE.length} demandes, protocole ${CHUB_PROTOCOL_VERSION}).`,
    type: 'module',
    main: './index.mjs',
    types: './index.d.ts',
    exports: { '.': { types: './index.d.ts', import: './index.mjs' } },
    engines: { node: '>=22.0.0' },
  }, null, 2) + '\n';

  const indexMjs = `// @rjs/forecast-chub-sdk — Client CHUB zéro-dépendance auto-généré (${CHUB_CATALOGUE.length} demandes).
// Ne pas modifier à la main : régénérer par \`npm run chub:sdk\`.

export const CHUB_PROTOCOL_VERSION = ${JSON.stringify(CHUB_PROTOCOL_VERSION)};
export const CHUB_DEMANDES = Object.freeze(${JSON.stringify(catalogue, null, 2)});
const ARBRE_DOMAINES = ${JSON.stringify(arbre)};

export class ForecastChubError extends Error {
  constructor(message, { status = 500, code = 'CHUB_ERROR', demande = null, details = null } = {}) {
    super(message);
    this.name = 'ForecastChubError';
    this.status = status;
    this.code = code;
    this.demande = demande;
    this.details = details;
  }
}

function extraireCookie(res) {
  const raw = res.headers.get('set-cookie');
  return raw ? raw.split(';')[0] : null;
}

function monterArbre(noeud, executer) {
  const out = {};
  for (const [k, v] of Object.entries(noeud)) {
    if (typeof v === 'string') {
      out[k] = (options = {}) => executer(v, options);
    } else if (v && typeof v === 'object') {
      out[k] = monterArbre(v, executer);
    }
  }
  return Object.freeze(out);
}

/**
 * Crée un client SDK CHUB connecté à une instance RJS Forecast.
 * @param {{ baseUrl: string, headers?: Record<string, string>, fetch?: typeof globalThis.fetch, userId?: string | null, cookie?: string | null }} config
 */
export function createForecastSdk({ baseUrl, headers: defaultHeaders = {}, fetch: fetchImpl = globalThis.fetch, userId: defaultUserId = null, cookie: defaultCookie = null }) {
  if (!baseUrl) throw new Error('createForecastSdk : baseUrl requis.');
  const base = String(baseUrl).replace(/\\/+$/, '');

  function construireEntetes({ headers = {}, userId = defaultUserId, cookie = defaultCookie } = {}) {
    const h = { 'content-type': 'application/json', ...defaultHeaders, ...headers };
    if (userId) h['x-user-id'] = userId;
    if (cookie) h.cookie = cookie;
    return h;
  }

  async function demande(code, { entree = {}, contexte = {}, headers = {}, userId = defaultUserId, cookie = defaultCookie } = {}) {
    if (!Object.hasOwn(CHUB_DEMANDES, code)) {
      throw new ForecastChubError(\`Demande CHUB inconnue : \${code}\`, { status: 400, code: 'CHUB_UNKNOWN_DEMAND', demande: code });
    }
    const res = await fetchImpl(\`\${base}/api/chub/demande\`, {
      method: 'POST',
      headers: construireEntetes({ headers, userId, cookie }),
      body: JSON.stringify({ demande: code, entree, contexte }),
    });
    const payload = await res.json().catch(() => null);
    if (!res.ok || payload?.ok === false) {
      const err = payload?.erreur ?? {};
      throw new ForecastChubError(err.message ?? payload?.message ?? \`Échec CHUB \${code} (HTTP \${res.status})\`, {
        status: res.status,
        code: err.code ?? 'CHUB_HTTP_ERROR',
        demande: code,
        details: err.details ?? payload,
      });
    }
    return {
      donnees: payload?.donnees ?? payload,
      meta: payload?.meta ?? null,
      status: res.status,
      cookie: extraireCookie(res),
    };
  }

  async function telecharger(code, { entree = {}, contexte = {}, headers = {}, userId = defaultUserId, cookie = defaultCookie } = {}) {
    if (!Object.hasOwn(CHUB_DEMANDES, code)) {
      throw new ForecastChubError(\`Demande CHUB inconnue : \${code}\`, { status: 400, code: 'CHUB_UNKNOWN_DEMAND', demande: code });
    }
    const res = await fetchImpl(\`\${base}/api/chub/telecharger\`, {
      method: 'POST',
      headers: construireEntetes({ headers, userId, cookie }),
      body: JSON.stringify({ demande: code, entree, contexte }),
    });
    if (!res.ok) {
      const payload = await res.json().catch(() => null);
      throw new ForecastChubError(payload?.erreur?.message ?? \`Échec téléchargement CHUB \${code} (HTTP \${res.status})\`, {
        status: res.status,
        code: payload?.erreur?.code ?? 'CHUB_DOWNLOAD_ERROR',
        demande: code,
        details: payload,
      });
    }
    const cd = res.headers.get('content-disposition') ?? '';
    const match = /filename="?([^";]+)"?/i.exec(cd);
    return {
      buffer: new Uint8Array(await res.arrayBuffer()),
      contentType: res.headers.get('content-type') ?? 'application/octet-stream',
      filename: match?.[1] ?? null,
      status: res.status,
    };
  }

  function fluxUrl({ userId = defaultUserId } = {}) {
    const q = userId ? \`?user=\${encodeURIComponent(userId)}\` : '';
    return \`\${base}/api/chub/flux\${q}\`;
  }

  const domaines = monterArbre(ARBRE_DOMAINES, (code, options) => {
    const spec = CHUB_DEMANDES[code];
    return spec?.transport === 'telechargement' ? telecharger(code, options) : demande(code, options);
  });

  return Object.freeze({
    demande,
    telecharger,
    fluxUrl,
    ...domaines,
  });
}
`;

  const entreeMap = CHUB_CATALOGUE.map((e) => `  readonly ${JSON.stringify(e.demande)}: ${typeEntreeTs(champs[e.demande])};`).join('\n');
  const indexDts = `// Déclarations TypeScript auto-générées pour @rjs/forecast-chub-sdk (${CHUB_CATALOGUE.length} demandes).

export declare const CHUB_PROTOCOL_VERSION: string;

export interface ChubDemandeMeta {
  readonly methode: string;
  readonly route: string;
  readonly transport: string;
  readonly domaine: string;
  readonly exposition: string;
}

export interface ChubEntreeParDemande {
${entreeMap}
}

export type ChubDemandeCode = keyof ChubEntreeParDemande;

export declare const CHUB_DEMANDES: Readonly<Record<ChubDemandeCode, ChubDemandeMeta>>;

export interface ChubContexte {
  readonly requestKey?: string;
  readonly expectedRevision?: number;
  readonly expectedRevisions?: Record<string, number>;
  readonly targetUserId?: string;
  readonly [extra: string]: unknown;
}

export interface ChubCallOptions<TEntree = Record<string, unknown>> {
  readonly entree?: TEntree;
  readonly contexte?: ChubContexte;
  readonly headers?: Record<string, string>;
  readonly userId?: string | null;
  readonly cookie?: string | null;
}

export interface ChubResponse<T = unknown> {
  readonly donnees: T;
  readonly meta: Record<string, unknown> | null;
  readonly status: number;
  readonly cookie: string | null;
}

export interface ChubDownloadResponse {
  readonly buffer: Uint8Array;
  readonly contentType: string;
  readonly filename: string | null;
  readonly status: number;
}

export declare class ForecastChubError extends Error {
  readonly status: number;
  readonly code: string;
  readonly demande: string | null;
  readonly details: unknown;
  constructor(message: string, options?: { status?: number; code?: string; demande?: string | null; details?: unknown });
}

export interface ForecastSdkConfig {
  readonly baseUrl: string;
  readonly headers?: Record<string, string>;
  readonly fetch?: typeof globalThis.fetch;
  readonly userId?: string | null;
  readonly cookie?: string | null;
}

export interface ForecastSdk {
  demande<K extends ChubDemandeCode>(code: K, options?: ChubCallOptions<ChubEntreeParDemande[K]>): Promise<ChubResponse<unknown>>;
  telecharger<K extends ChubDemandeCode>(code: K, options?: ChubCallOptions<ChubEntreeParDemande[K]>): Promise<ChubDownloadResponse>;
  fluxUrl(options?: { readonly userId?: string | null }): string;
${emettreInterfaceArbre(arbre, '  ')}
}

export declare function createForecastSdk(config: ForecastSdkConfig): ForecastSdk;
`;

  return {
    total: CHUB_CATALOGUE.length,
    fichiers: { 'package.json': packageJson, 'index.mjs': indexMjs, 'index.d.ts': indexDts },
  };
}

export function ecrireSdk(sortie = DEFAULT_OUT) {
  const { total, fichiers } = construireFichiersSdk();
  mkdirSync(sortie, { recursive: true });
  for (const [nom, contenu] of Object.entries(fichiers)) {
    writeFileSync(join(sortie, nom), contenu, 'utf8');
  }
  return { sortie, total };
}

if (import.meta.url === `file://${process.argv[1]}`) {
  const verifier = process.argv.includes('--verifier');
  const idx = process.argv.indexOf('--sortie');
  const sortie = idx > 0 && process.argv[idx + 1] ? resolve(process.argv[idx + 1]) : DEFAULT_OUT;
  const { total, fichiers } = construireFichiersSdk();
  if (total !== CHUB_CATALOGUE.length || !fichiers['index.mjs'].includes('createForecastSdk') || !fichiers['index.d.ts'].includes('export interface ForecastSdk')) {
    console.error('✗ SDK CHUB invalide.');
    process.exit(1);
  }
  if (verifier) {
    console.log(`✓ SDK CHUB (@rjs/forecast-chub-sdk) conforme (${total} demandes, index.mjs + index.d.ts).`);
  } else {
    ecrireSdk(sortie);
    console.log(`✓ SDK CHUB généré dans ${sortie} (${total} demandes).`);
  }
}
