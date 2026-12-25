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

  it('une application neuve sans copie de BPM ne note pas d’origine ; l’interface standard garde son origine historique', () => {
    for (const a of specifiques.filter((x) => !x.builtOn)) expect(a.origine, a.id).toBeUndefined();
    expect(standard[0].origine?.commit).toMatch(/^[0-9a-f]{7,40}$/);
  });
});
