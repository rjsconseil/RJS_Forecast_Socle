import { afterEach, describe, expect, it } from 'vitest';
import { analyserFormule, appliquerCalculsDuSite, calcul, evaluer, reinitialiserCalculsDuSite } from './calculs-du-site';

describe('calculs du site (formules du registre évaluées par le site)', () => {
  afterEach(() => reinitialiserCalculsDuSite());

  it('évalue les formules d’origine avec l’arrondi du calcul', () => {
    expect(calcul('budget.provisionParPeriode', { objectif: 100000, periodes: 3 })).toBe(33334);
    expect(calcul('patrimoine.progression', { stock: 12250, objectif: 50000 })).toBe(24.5);
    expect(calcul('patrimoine.ecartAuPatrimoineVise', { objectif: 500, stock: 800 })).toBe(300);
    expect(calcul('financement.enveloppeAugmentee', { enveloppe: null, ajout: 5000 })).toBe(5000);
    expect(calcul('financement.depassementDeLaPart', { nouvelle: 70000, actuelle: 45000, disponible: -500 })).toBe(25000);
    expect(calcul('projets.partDesProjetsTermines', { termines: 1, projets: 3 })).toBe(33);
    expect(calcul('projets.partDesProjetsTermines', { termines: 0, projets: 0 })).toBe(0);
  });

  it('propage une valeur inconnue et refuse une division par zéro', () => {
    expect(calcul('patrimoine.progression', { stock: null, objectif: 50000 })).toBeNull();
    expect(calcul('patrimoine.progression', { stock: 100, objectif: 0 })).toBeNull();
  });

  it('suit la formule réglée, et garde celle d’origine si la formule lue est illisible', () => {
    appliquerCalculsDuSite([{ key: 'financement.enveloppeAugmentee', formule: 'siInconnu(enveloppe, 0) + ajout * 2', decimales: 0 }]);
    expect(calcul('financement.enveloppeAugmentee', { enveloppe: 100, ajout: 50 })).toBe(200);
    appliquerCalculsDuSite([{ key: 'financement.enveloppeAugmentee', formule: 'enveloppe +', decimales: 0 }]);
    expect(calcul('financement.enveloppeAugmentee', { enveloppe: 100, ajout: 50 })).toBe(150);
  });

  it('parle le même langage que le grand noyau', () => {
    const v = (f: string, x: Record<string, number | null> = {}) => evaluer(analyserFormule(f), (n) => x[n] ?? null);
    expect(v('si(a >= 2, max(1, a) * 3, inconnu())', { a: 2 })).toBe(6);
    expect(v('-arrondi(2.345, 2) + arrondiInf(1.9) + arrondiSup(1.1)')).toBeCloseTo(0.65, 6);
    expect(v('siInconnu(x, 4) / 2 - abs(-1) + puissance(2, 3)')).toBe(9);
    expect(() => analyserFormule('inconnue(1)')).toThrow();
    expect(() => calcul('pas.declare', {})).toThrow();
  });
});
