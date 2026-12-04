import { describe, expect, it, vi } from 'vitest';
import type { PatrimoineRead } from '../../../platform/grand-noyau';
import { avecDisponible, entreeBudget, type Calculer } from './entree';

const lecture = (openingStockCents: number | null, capitalized: number[]): PatrimoineRead => ({
  patrimoine: { openingStockCents, openingDate: '2026-11-01', objectiveCents: null, coreProjectId: 'prj_vie' },
  capitalizations: capitalized.map((amountCents) => ({ amountCents })),
}) as unknown as PatrimoineRead;

describe('Mon budget · entrée', () => {
  it('le disponible est le constitué moins les engagements futurs ; inconnu tant que les engagements ne sont pas lus', () => {
    expect(entreeBudget(lecture(1000000, [50000, -20000]))).toEqual({ constitueCents: 1030000, engagesCents: null, disponibleCents: null, aInvestirCents: null, depuis: '2026-11-01' });
    expect(entreeBudget(lecture(null, [])).constitueCents).toBeNull();
  });

  it('le disponible vient du calcul aa.budget.disponible, évalué par le serveur (montants en euros)', async () => {
    const calculer = vi.fn<Calculer>(async () => [7500.004]);
    expect((await avecDisponible(entreeBudget(lecture(1000000, [50000]), 300000), calculer)).disponibleCents).toBe(750000);
    expect(calculer).toHaveBeenCalledWith('budget', [{ cle: 'disponible', entrees: { constitue: 10500, engages: 3000 } }]);
    // Puis ce qui est à investir, avec la réserve de sécurité et la part investie réglées (aa.budget.aInvestir).
    expect(calculer).toHaveBeenCalledWith('budget', [{ cle: 'aInvestir', entrees: { disponible: 7500, reserve: 0, part: 100 } }]);
    const reglee = vi.fn<Calculer>(async (_app, [c]) => [c.cle === 'disponible' ? 7500 : 3250]);
    const e = await avecDisponible(entreeBudget(lecture(1000000, [50000]), 300000), reglee, { reserveSecurite: 1000, partInvestie: 50 });
    expect(e.aInvestirCents).toBe(325000);
    expect(reglee).toHaveBeenLastCalledWith('budget', [{ cle: 'aInvestir', entrees: { disponible: 7500, reserve: 1000, part: 50 } }]);
    // Engagements inconnus : pas de demande, le disponible reste inconnu ; sans réponse du serveur aussi.
    const jamais = vi.fn<Calculer>();
    expect((await avecDisponible(entreeBudget(lecture(1000000, [])), jamais)).disponibleCents).toBeNull();
    expect(jamais).not.toHaveBeenCalled();
    expect((await avecDisponible(entreeBudget(lecture(1000000, []), 0), async () => { throw new Error('hors ligne'); })).disponibleCents).toBeNull();
  });
});
