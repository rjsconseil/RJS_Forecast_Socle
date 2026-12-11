import { describe, expect, it } from 'vitest';
import { FORKS_D_ORIGINE } from '../core/rjsf-texte';
import { APPLICATIONS } from './applications';

describe('Interface standard et interfaces spécifiques', () => {
  const standard = APPLICATIONS.filter((a) => a.role === 'standard');
  const specifiques = APPLICATIONS.filter((a) => a.role === 'specifique');

  it('une seule interface standard, BPM-Astra ; chaque interface spécifique est bâtie sur les mêmes écrans qu’elle', () => {
    expect(standard.map((a) => a.id)).toEqual(['bpm-astra']);
    expect(specifiques.length).toBeGreaterThan(0);
    for (const a of specifiques) expect(a.builtOn, a.id).toBe(standard[0].builtOn);
  });

  it('chaque interface spécifique a son fork de contenu, et seulement elles', () => {
    expect(Object.keys(FORKS_D_ORIGINE).sort()).toEqual(specifiques.map((a) => a.id).sort());
  });

  it('chaque interface copiée note son origine : une interface du site et un commit', () => {
    for (const a of specifiques) {
      expect(a.origine, a.id).toBeTruthy();
      expect(APPLICATIONS.some((b) => b.id === a.origine!.interface), a.id).toBe(true);
      expect(a.origine!.commit, a.id).toMatch(/^[0-9a-f]{7,40}$/);
    }
  });
});
