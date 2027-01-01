import { signal } from '@angular/core';
import { describe, expect, it } from 'vitest';
import { creerColonneTerminee } from './colonne-terminee';

type Carte = { nom: string; depasse?: boolean };
const colonne = (cartes: Carte[]) => creerColonneTerminee(signal(cartes), (carte) => !!carte.depasse);
const noms = (cartes: Carte[]) => cartes.map((carte) => carte.nom).join('');

describe('colonne « Terminé »', () => {
  it('montre trois cartes, puis toutes à la demande', () => {
    const c = colonne([{ nom: 'a' }, { nom: 'b' }, { nom: 'c' }, { nom: 'd' }]);
    expect(noms(c.cartes())).toBe('abc');
    expect(c.suite()).toBe(1);
    c.basculer();
    expect(noms(c.cartes())).toBe('abcd');
  });

  it('garde visible, en tête, chaque carte en dépassement', () => {
    const c = colonne([{ nom: 'a' }, { nom: 'b' }, { nom: 'c' }, { nom: 'd', depasse: true }]);
    expect(noms(c.cartes())).toBe('dab');
    const toutes = colonne([{ nom: 'a' }, ...['b', 'c', 'd', 'e'].map((nom) => ({ nom, depasse: true }))]);
    expect(noms(toutes.cartes())).toBe('bcde');
    expect(toutes.suite()).toBe(1);
  });
});
