import { describe, expect, it, vi } from 'vitest';
import { isChunkLoadError, recoverFromChunkError, reloadForNewBuild } from './chunk-recovery';

function memStorage() {
  const map = new Map<string, string>();
  return {
    getItem: (k: string) => map.get(k) ?? null,
    setItem: (k: string, v: string) => { map.set(k, v); },
  };
}

describe('reprise sur erreur de chargement de chunk (après déploiement)', () => {
  it('reconnaît les messages d’échec de module dynamique (Chromium, Safari, Firefox)', () => {
    expect(isChunkLoadError(new TypeError('Failed to fetch dynamically imported module: http://localhost:4300/chunk-ABC123.js'))).toBe(true);
    expect(isChunkLoadError(new Error('Importing a module script failed.'))).toBe(true);
    expect(isChunkLoadError(new Error('error loading dynamically imported module'))).toBe(true);
    expect(isChunkLoadError({ name: 'ChunkLoadError', message: 'Loading chunk 42 failed' })).toBe(true);
    expect(isChunkLoadError(new Error('Erreur métier ordinaire'))).toBe(false);
    expect(isChunkLoadError(null)).toBe(false);
  });

  it('recharge la route cible une seule fois et empêche toute boucle pendant 30 s', () => {
    const storage = memStorage();
    const reload = vi.fn();
    let clock = 100_000;
    const err = new TypeError('Failed to fetch dynamically imported module: http://localhost:4300/chunk-OLD.js');

    expect(recoverFromChunkError(err, '/mon-projet-de-vie/bilans', { storage, reload, now: () => clock })).toBe(true);
    expect(reload).toHaveBeenCalledTimes(1);
    expect(reload).toHaveBeenCalledWith('/mon-projet-de-vie/bilans');

    // Deuxième échec 5 s plus tard : bloqué par la garde anti-boucle.
    clock += 5_000;
    expect(recoverFromChunkError(err, '/mon-projet-de-vie/bilans', { storage, reload, now: () => clock })).toBe(false);
    expect(reload).toHaveBeenCalledTimes(1);

    // Après expiration de la fenêtre (35 s) : la reprise redevient active.
    clock += 35_000;
    expect(recoverFromChunkError(err, '/mon-projet-de-vie/bilans', { storage, reload, now: () => clock })).toBe(true);
    expect(reload).toHaveBeenCalledTimes(2);
  });

  it('ignore une erreur ordinaire sans recharger', () => {
    const storage = memStorage();
    const reload = vi.fn();
    expect(recoverFromChunkError(new Error('404 route'), '/inconnu', { storage, reload })).toBe(false);
    expect(reload).not.toHaveBeenCalled();
  });

  it('reloadForNewBuild recharge une seule fois par buildId et respecte le délai anti-boucle', () => {
    const storage = memStorage();
    const reload = vi.fn();
    let clock = 200_000;

    expect(reloadForNewBuild('build-v2', { storage, reload, now: () => clock })).toBe(true);
    expect(reload).toHaveBeenCalledTimes(1);

    // Même buildId (même 60 s plus tard) : bloqué pour éviter toute boucle.
    clock += 60_000;
    expect(reloadForNewBuild('build-v2', { storage, reload, now: () => clock })).toBe(false);
    expect(reload).toHaveBeenCalledTimes(1);

    // BuildId différent dans les 30 s : bloqué par le cooldown.
    expect(reloadForNewBuild('build-v3', { storage, reload, now: () => clock + 5_000 })).toBe(true);
    expect(reload).toHaveBeenCalledTimes(2);
    expect(reloadForNewBuild('build-v4', { storage, reload, now: () => clock + 10_000 })).toBe(false);
    expect(reload).toHaveBeenCalledTimes(2);
  });
});
