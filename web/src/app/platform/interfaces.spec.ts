import { describe, expect, it } from 'vitest';
import { FORKS_D_ORIGINE } from '../core/rjsf-texte';
import { APPLICATIONS } from './applications';

describe('Interface standard et interfaces spécifiques', () => {
  const standard = APPLICATIONS.filter((a) => a.role === 'standard');
  const specifiques = APPLICATIONS.filter((a) => a.role === 'specifique');

  it('une seule interface standard, Mon projet de vie', () => {
    expect(standard.map((a) => a.id)).toEqual(['mon-projet-de-vie']);
    expect(specifiques.length).toBeGreaterThan(0);
  });

  it('chaque interface active a son fork de contenu', () => {
    expect(Object.keys(FORKS_D_ORIGINE).sort()).toEqual(APPLICATIONS.map((a) => a.id).sort());
  });

  it('chaque application active est autonome (sans dépendance builtOn ni origine historique)', () => {
    for (const a of APPLICATIONS) {
      expect(a.builtOn, a.id).toBeUndefined();
      expect(a.origine, a.id).toBeUndefined();
    }
  });
});
