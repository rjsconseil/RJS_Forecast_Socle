import { cleDuPoste, ecritures, INDISPENSABLES_PARAMETER, POSTES_PARAMETER, PosteStandard } from './listes-standard';

const logement: PosteStandard = { key: 'logement', label: 'Logement', direction: 'charge' };
const loisirs: PosteStandard = { key: 'loisirs', label: 'Loisirs', direction: 'charge' };

describe('Listes standard', () => {
  it('tire une clé unique du libellé', () => {
    expect(cleDuPoste('Frais de garde', [])).toBe('fraisDeGarde');
    expect(cleDuPoste('Énergie', ['energie'])).toBe('energie2');
    expect(cleDuPoste('2e voiture', [])).toBe('poste2eVoiture');
  });

  it('retire un poste des charges indispensables avant de le retirer de la liste', () => {
    const steps = ecritures({ postes: [logement, loisirs], indispensables: ['std:logement'] }, { postes: [loisirs], indispensables: [] });
    expect(steps).toEqual([
      { key: INDISPENSABLES_PARAMETER, value: [] },
      { key: POSTES_PARAMETER, value: [loisirs] },
    ]);
  });

  it('ajoute un poste avant de le déclarer indispensable', () => {
    const garde: PosteStandard = { key: 'garde', label: 'Garde', direction: 'charge' };
    const steps = ecritures({ postes: [logement], indispensables: ['std:logement'] }, { postes: [logement, garde], indispensables: ['std:logement', 'std:garde'] });
    expect(steps.map((s) => s.key)).toEqual([POSTES_PARAMETER, INDISPENSABLES_PARAMETER]);
  });

  it('n’écrit rien sans changement', () => {
    expect(ecritures({ postes: [logement], indispensables: ['std:logement'] }, { postes: [logement], indispensables: ['std:logement'] })).toEqual([]);
  });
});
