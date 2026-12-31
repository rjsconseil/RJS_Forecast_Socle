import { niveauRisque } from './niveau-risque';

describe('niveauRisque', () => {
  it('suit les seuils de la base : critique dès 15, majeur dès 8', () => {
    expect([niveauRisque(5, 3), niveauRisque(3, 5), niveauRisque(4, 4)]).toEqual(['high', 'high', 'high']);
    expect([niveauRisque(5, 2), niveauRisque(2, 4), niveauRisque(3, 4)]).toEqual(['med', 'med', 'med']);
    expect([niveauRisque(7, 1), niveauRisque(2, 3)]).toEqual(['low', 'low']);
  });
});
