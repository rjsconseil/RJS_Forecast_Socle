// Compression des réponses JSON de l'API, négociée avec le client (en-tête accept-encoding). Le serveur du site transmet
// la réponse telle quelle : la compression se fait donc ici, une seule fois, sans bloquer les autres requêtes.
import { promisify } from 'node:util';
import { brotliCompress, constants, gzip } from 'node:zlib';

/** Taille (octets) à partir de laquelle compresser une réponse vaut son coût. */
export const SEUIL_COMPRESSION = 1024;

const enBrotli = promisify(brotliCompress);
const enGzip = promisify(gzip);
/** Niveaux rapides : le contenu change à chaque réponse, il n'est jamais compressé d'avance. */
const COMPRESSEURS = {
  br: (corps) => enBrotli(corps, { params: { [constants.BROTLI_PARAM_QUALITY]: 3, [constants.BROTLI_PARAM_SIZE_HINT]: corps.length } }),
  gzip: (corps) => enGzip(corps, { level: 3 }),
};

/**
 * Codage accepté par le client : brotli, sinon gzip, sinon aucun. Un codage à « q=0 » est refusé par le client.
 * @param {unknown} acceptEncoding
 * @returns {'br' | 'gzip' | null}
 */
export function codageAccepte(acceptEncoding) {
  const acceptes = new Set(String(acceptEncoding ?? '').toLowerCase().split(',')
    .map((x) => x.trim().split(/\s*;\s*/))
    .filter(([, q]) => !/^q=0(\.0*)?$/.test(q ?? ''))
    .map(([nom]) => nom));
  if (acceptes.has('br')) return 'br';
  return acceptes.has('gzip') ? 'gzip' : null;
}

/**
 * Écrit une réponse JSON, compressée quand elle est assez grande et que le client l'accepte.
 * @param {import('node:http').ServerResponse} res
 * @param {number} status
 * @param {string | undefined} json
 * @param {{ acceptEncoding?: unknown, headers?: Record<string, string> }} options
 */
export async function envoyerJson(res, status, json, { acceptEncoding, headers = {} } = {}) {
  const corps = Buffer.from(json ?? '');
  const entetes = { 'content-type': 'application/json; charset=utf-8', 'cache-control': 'no-store', vary: 'accept-encoding', ...headers };
  const codage = corps.length >= SEUIL_COMPRESSION ? codageAccepte(acceptEncoding) : null;
  // Une compression qui échoue ne doit pas perdre la réponse : elle part alors telle quelle.
  const compresse = codage ? await COMPRESSEURS[codage](corps).catch(() => null) : null;
  if (res.destroyed) return;
  if (compresse) entetes['content-encoding'] = codage;
  const envoi = compresse ?? corps;
  res.writeHead(status, { ...entetes, 'content-length': envoi.length });
  res.end(envoi);
}
