import { describe, expect, it, vi } from 'vitest';
import type { PatrimoineRead, ProjectSummary } from '../../../platform/grand-noyau';
import { avecReste, entreePatrimoine, type Calculer } from './entree';

const lecture = { patrimoine: { openingStockCents: 1000000, objectiveCents: 5000000, coreProjectId: 'prj_vie' }, capitalizations: [{ amountCents: 200000 }] } as unknown as PatrimoineRead;
const projet = (id: string, title: string, dueDate: string | null) => ({ project: { id, title, dueDate } }) as unknown as ProjectSummary;

describe('Mon patrimoine · entrée', () => {
  it('le patrimoine constitué, le reste à constituer et les projets de la vie à planifier (sans le projet racine)', () => {
    const e = entreePatrimoine(lecture, [projet('prj_vie', 'Projet de vie', null), projet('p2', 'Retraite', '2045-01-01'), projet('p1', 'Apport immobilier', '2028-06-30')]);
    expect([e.constitueCents, e.objectifCents, e.resteCents]).toEqual([1200000, 5000000, null]);
    expect(e.projets.map((p) => p.titre)).toEqual(['Apport immobilier', 'Retraite']);
  });

  it('le reste à constituer vient du calcul aa.patrimoine.resteAConstituer, évalué par le serveur', async () => {
    const calculer = vi.fn<Calculer>(async () => [38000]);
    expect((await avecReste(entreePatrimoine(lecture, []), calculer)).resteCents).toBe(3800000);
    expect(calculer).toHaveBeenCalledWith('patrimoine', [{ cle: 'resteAConstituer', entrees: { objectif: 50000, constitue: 12000 } }]);
    expect((await avecReste(entreePatrimoine(lecture, []), async () => { throw new Error('hors ligne'); })).resteCents).toBeNull();
  });

  it('l’effort mensuel vient du calcul aa.patrimoine.effortMensuel, sur le délai réglé (60 mois à l’origine)', async () => {
    const calculer = vi.fn<Calculer>(async (_app, [c]) => [c.cle === 'resteAConstituer' ? 38000 : 633.33]);
    expect((await avecReste(entreePatrimoine(lecture, []), calculer)).effortMensuelCents).toBe(63333);
    expect(calculer).toHaveBeenLastCalledWith('patrimoine', [{ cle: 'effortMensuel', entrees: { reste: 38000, mois: 60 } }]);
    await avecReste(entreePatrimoine(lecture, []), calculer, 24);
    expect(calculer).toHaveBeenLastCalledWith('patrimoine', [{ cle: 'effortMensuel', entrees: { reste: 38000, mois: 24 } }]);
  });
});
