import { applyListes, listeDuSite } from './listes';
import { COLUMNS, TASK_STATUS_LABEL } from './models';

describe('Listes système du site', () => {
  it('les colonnes des tableaux de tâches prennent les libellés réglés des statuts, dans l’ordre du code', () => {
    const origine = { ...listeDuSite('taches.statut') };
    expect(COLUMNS.map((c) => c.label)).toEqual(['À faire', 'À prioriser', 'En cours', 'Terminée']);
    applyListes([{ key: 'taches.statut', valeurs: [
      { cle: 'done', libelle: 'Faite' }, { cle: 'todo', libelle: 'Backlog' }, { cle: 'blocked', libelle: 'À prioriser' }, { cle: 'doing', libelle: 'En cours' },
    ] }]);
    expect(TASK_STATUS_LABEL.todo).toBe('Backlog');
    expect(COLUMNS.map((c) => [c.id, c.label])).toEqual([['todo', 'Backlog'], ['blocked', 'À prioriser'], ['doing', 'En cours'], ['done', 'Faite']]);
    expect(() => listeDuSite('inconnue')).toThrow();
    applyListes([{ key: 'taches.statut', valeurs: Object.entries(origine).map(([cle, libelle]) => ({ cle, libelle })) }]);
    expect(COLUMNS[0].label).toBe('À faire');
  });
});
