/**
 * Reprise automatique sur erreur de chargement de chunk JS après un déploiement :
 * lorsqu'un onglet reste ouvert pendant une nouvelle livraison du site, un clic vers une route
 * paresseuse peut demander une ancienne empreinte de fichier (404). On recharge alors la page
 * une seule fois (garde anti-boucle via sessionStorage) pour charger le nouvel `index.html`.
 */
const RELOAD_KEY = 'rjs:chunk-reload-at';
const COOLDOWN_MS = 30_000;

const CHUNK_ERROR_PATTERNS = [
  /ChunkLoadError/i,
  /Failed to fetch dynamically imported module/i,
  /Importing a module script failed/i,
  /error loading dynamically imported module/i,
  /Loading chunk [\w-]+ failed/i,
];

export function isChunkLoadError(error: unknown): boolean {
  if (!error) return false;
  const text = typeof error === 'string'
    ? error
    : [
        error instanceof Error ? `${error.name}: ${error.message}` : '',
        typeof (error as { message?: unknown }).message === 'string' ? (error as { message: string }).message : '',
        typeof (error as { rejection?: { message?: unknown } }).rejection?.message === 'string'
          ? (error as { rejection: { message: string } }).rejection.message
          : '',
      ].join(' ');
  return CHUNK_ERROR_PATTERNS.some((re) => re.test(text));
}

export interface ChunkRecoveryDeps {
  storage?: Pick<Storage, 'getItem' | 'setItem'> | null;
  reload?: (targetUrl?: string) => void;
  now?: () => number;
}

export function recoverFromChunkError(error: unknown, targetUrl?: string, deps: ChunkRecoveryDeps = {}): boolean {
  if (!isChunkLoadError(error)) return false;
  const now = deps.now ? deps.now() : Date.now();
  const storage = deps.storage !== undefined
    ? deps.storage
    : (typeof sessionStorage !== 'undefined' ? sessionStorage : null);

  try {
    const last = Number(storage?.getItem(RELOAD_KEY) ?? 0);
    if (Number.isFinite(last) && last > 0 && now - last < COOLDOWN_MS) return false;
    storage?.setItem(RELOAD_KEY, String(now));
  } catch {
    // Stockage bloqué (navigation privée restrictive) : on tente tout de même la reprise si `reload` est fourni.
  }

  const reload = deps.reload ?? ((url?: string) => {
    if (typeof window === 'undefined') return;
    if (url && url.startsWith('/')) window.location.assign(url);
    else window.location.reload();
  });
  reload(targetUrl);
  return true;
}

const BUILD_RELOAD_KEY = 'rjs:build-reload';

/**
 * Rechargement contrôlé lorsqu'un nouvel identifiant de build serveur (`buildId`) est annoncé
 * via SSE (`event: ready`) : garantit qu'un onglet laissé ouvert pendant un déploiement charge
 * le bundle à jour sans jamais boucler (garde par `buildId` + fenêtre de 30 s dans sessionStorage).
 */
export function reloadForNewBuild(buildId: string, deps: ChunkRecoveryDeps = {}): boolean {
  if (!buildId) return false;
  const now = deps.now ? deps.now() : Date.now();
  const storage = deps.storage !== undefined
    ? deps.storage
    : (typeof sessionStorage !== 'undefined' ? sessionStorage : null);

  try {
    const raw = storage?.getItem(BUILD_RELOAD_KEY);
    if (raw) {
      const [prevId, prevAt] = raw.split('@');
      const last = Number(prevAt ?? 0);
      if (prevId === buildId || (Number.isFinite(last) && last > 0 && now - last < COOLDOWN_MS)) return false;
    }
    storage?.setItem(BUILD_RELOAD_KEY, `${buildId}@${now}`);
  } catch {
    // Stockage bloqué : on tente tout de même un rechargement si possible.
  }

  const reload = deps.reload ?? (() => {
    if (typeof window === 'undefined') return;
    window.location.reload();
  });
  reload();
  return true;
}
