import { afterEach, describe, expect, it, vi } from 'vitest';
import { copierTexte } from './copier';

describe('copie dans le presse-papiers', () => {
  afterEach(() => vi.unstubAllGlobals());

  it('ne dit « copié » que si le navigateur a copié', async () => {
    const writeText = vi.fn().mockResolvedValue(undefined);
    vi.stubGlobal('navigator', { clipboard: { writeText } });
    expect(await copierTexte('npm run nuit')).toBe(true);
    expect(writeText).toHaveBeenCalledWith('npm run nuit');
    writeText.mockRejectedValue(new Error('refusé'));
    expect(await copierTexte('x')).toBe(false);
    vi.stubGlobal('navigator', {});
    expect(await copierTexte('x')).toBe(false);
  });
});
