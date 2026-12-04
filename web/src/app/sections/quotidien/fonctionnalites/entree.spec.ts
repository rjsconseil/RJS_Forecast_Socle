import type { Operation } from '../../../platform/grand-noyau';
import { aVenir, entreeQuotidien, resteAVivre } from './entree';

const op = (o: Partial<Operation>): Operation => ({ id: 'op', label: 'Ligne', direction: 'charge', amountCents: 1000, date: '2026-11-05', status: 'planned', realizedAmountCents: null, realizedDate: null, costCenterRef: 'std:divers', costCenterLabel: 'Divers', ...o }) as Operation;

describe('Mon quotidien · entrée', () => {
  it('lit les mouvements du budget de vie de la période : réglés à leur date réelle, prévus à leur date prévue', () => {
    const e = entreeQuotidien([
      op({ id: 'a', label: 'Salaire', direction: 'income', amountCents: 200000, date: '2026-11-01', status: 'realized', realizedAmountCents: 200000, realizedDate: '2026-11-02' }),
      op({ id: 'b', label: 'Courses', amountCents: 8000, date: '2026-11-03', status: 'realized', realizedAmountCents: 9000, realizedDate: '2026-11-03' }),
      op({ id: 'c', label: 'Loyer', amountCents: 70000, date: '2026-11-25' }),
      op({ id: 'd', label: 'Hors période', amountCents: 500, date: '2026-12-02' }),
    ], '2026-11-01', '2026-11-30');
    expect(e.mouvements.map((m) => m.id)).toEqual(['a', 'b', 'c']);
    expect([e.recuCents, e.payeCents, e.aRecevoirCents, e.aPayerCents]).toEqual([200000, 9000, 0, 70000]);
    expect(e.agenda).toBeNull();
  });

  it('compte les mouvements à régler dans l’horizon réglé, aujourd’hui et dernier jour compris', () => {
    const e = entreeQuotidien([
      op({ id: 'a', label: 'Remboursement', direction: 'income', amountCents: 3000, date: '2026-11-10' }),
      op({ id: 'b', label: 'Assurance', amountCents: 5000, date: '2026-11-17' }),
      op({ id: 'c', label: 'Loyer', amountCents: 70000, date: '2026-11-18' }),
      op({ id: 'd', label: 'Passé', amountCents: 100, date: '2026-11-09' }),
      op({ id: 'e', label: 'Réglé', amountCents: 100, date: '2026-11-12', status: 'realized', realizedAmountCents: 100, realizedDate: '2026-11-12' }),
    ], '2026-11-01', '2026-11-30');
    expect(aVenir(e.mouvements, '2026-11-10', 7)).toEqual({ nombre: 2, aRecevoirCents: 3000, aPayerCents: 5000 });
    expect(aVenir(e.mouvements, '2026-11-10', 8).nombre).toBe(3);
  });

  it('fait évaluer le reste à vivre par la formule réglée, inconnu si le serveur ne répond pas', async () => {
    const e = { mouvements: [], recuCents: 200000, payeCents: 120000, aRecevoirCents: 30000, aPayerCents: 65000, agenda: null };
    const calculer = vi.fn(async () => [450]);
    expect(await resteAVivre(e, calculer)).toBe(45000);
    expect(calculer).toHaveBeenCalledWith('quotidien', [{ cle: 'resteAVivre', entrees: { recu: 2000, aRecevoir: 300, paye: 1200, aPayer: 650 } }]);
    expect(await resteAVivre(e, async () => { throw new Error('hors ligne'); })).toBeNull();
    expect(await resteAVivre(e, async () => [null])).toBeNull();
  });
});
