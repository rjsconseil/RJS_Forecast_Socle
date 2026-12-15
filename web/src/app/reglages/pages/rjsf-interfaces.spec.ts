import { describe, expect, it } from 'vitest';
import type { TermeEnVigueur, TexteDeLInterface } from '../../core/models';
import { avecMot, avecTexte, filtrer, motsDuFork, textesDuFork } from './rjsf-interfaces.page';

const standard: TexteDeLInterface[] = [
  { cle: 'a', famille: 'F', texte: 'Texte A', origine: 'Texte A', valeurs: [] },
  { cle: 'b', famille: 'F', texte: 'Texte B', origine: 'Texte B', valeurs: [] },
];
const terme: TermeEnVigueur = { cle: 'TS_Cycle', mot: 'Cycle', genre: 'm', formes: { le: 'le cycle', un: 'un cycle', pluriel: 'cycles' }, emplois: 3 };

describe('Contenus des interfaces : le fork d’une interface', () => {
  it('montre tout le standard, hérité ou réécrit, puis les textes propres', () => {
    const lignes = textesDuFork(standard, [{ cle: 'p', famille: 'G', texte: 'Propre' }], { b: 'Autre B', p: 'Propre réglé' });
    expect(lignes.map((l) => [l.cle, l.etat, l.texte])).toEqual([['p', 'propre', 'Propre réglé'], ['a', 'herite', 'Texte A'], ['b', 'reecrit', 'Autre B']]);
    expect(filtrer(lignes, (l) => l.texte, '', true).map((l) => l.cle)).toEqual(['p', 'b']);
    expect(filtrer(lignes, (l) => l.texte, 'texte a', false).map((l) => l.cle)).toEqual(['a']);
  });

  it('ne garde jamais une copie du standard', () => {
    expect(avecTexte({}, 'a', 'Texte A', 'Texte A')).toEqual({});
    expect(avecTexte({ a: 'X' }, 'a', 'Texte A', 'Texte A')).toEqual({});
    expect(avecTexte({}, 'a', 'Autre', 'Texte A')).toEqual({ a: 'Autre' });
    expect(avecTexte({}, 'p', 'Propre', null)).toEqual({ p: 'Propre' });
    expect(avecMot({}, terme, { mot: 'Cycle', genre: 'm' })).toEqual({});
    expect(avecMot({}, terme, { mot: 'Saison', genre: 'f' })).toEqual({ TS_Cycle: { mot: 'Saison', genre: 'f' } });
    expect(motsDuFork([terme], { TS_Cycle: { mot: 'Saison' } })[0].etat).toBe('reecrit');
    expect(motsDuFork([terme], {})[0]).toMatchObject({ etat: 'herite', mot: { mot: 'Cycle', genre: 'm' } });
  });
});
