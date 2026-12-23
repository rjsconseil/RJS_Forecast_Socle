import { TestBed } from '@angular/core/testing';
import { ActivatedRoute, provideRouter, Router } from '@angular/router';
import { BehaviorSubject, of } from 'rxjs';
import { convertToParamMap } from '@angular/router';
import { Api, ApiError } from '../core/api.service';
import { TasksBoard } from './tasks-board';

const tache = (id: string, over: Record<string, unknown> = {}, projet: string | null = null) => ({
  task: { id, title: `Tâche ${id}`, description: '', projectId: projet, status: 'todo', plannedHours: 2, spentHours: 0, startDate: null, dueDate: null, revision: 3, ...over },
  projectTitle: projet ? 'Installation' : null,
  qualification: { code: projet ? 'budgetedProjectTask' : 'autonomousTask', label: projet ? 'Tâche de projet' : 'Tâche autonome', budgetIdDerived: null },
  pathways: { canChangeProject: true },
});

async function ouvrir({ query = {}, workspace = null, api = {} }: { query?: Record<string, string>; workspace?: unknown; api?: Record<string, unknown> } = {}) {
  const mock = {
    tasks: vi.fn(async () => [
      tache('a', { description: 'Trois devis à comparer' }, 'prj_1'),
      tache('b', { status: 'doing', title: 'Écrire au notaire' }),
      tache('c', { status: 'done', startDate: '2026-11-03', dueDate: '2026-11-04' }, 'prj_1'),
    ]),
    projects: vi.fn(async () => [{ project: { id: 'prj_1', title: 'Installation' } }, { project: { id: 'prj_vide', title: 'Projet vide' } }]),
    changeTaskStatus: vi.fn(async (_id: string, status: string) => ({ ...tache('a', { status, revision: 4 }, 'prj_1'), affectedProjects: [{ project: { title: 'Installation' }, view: { statusLabel: 'En cours' } }] })),
    ...api,
  };
  const params = new BehaviorSubject(convertToParamMap(query));
  TestBed.configureTestingModule({
    imports: [TasksBoard],
    providers: [
      provideRouter([]),
      { provide: Api, useValue: mock },
      { provide: ActivatedRoute, useValue: { queryParamMap: params, data: of({ workspace }), snapshot: { queryParamMap: params.value, data: { workspace } } } },
    ],
  });
  const navigate = vi.spyOn(TestBed.inject(Router), 'navigate').mockResolvedValue(true);
  const fixture = TestBed.createComponent(TasksBoard);
  const relire = async () => {
    fixture.detectChanges();
    await fixture.whenStable();
    fixture.detectChanges();
  };
  await relire();
  const root = fixture.nativeElement as HTMLElement;
  return {
    fixture, root, relire, navigate, params, api: mock,
    tableau: fixture.componentInstance as any,
    colonne: (id: string) => [...root.querySelectorAll(`[data-column="${id}"] .task-title-link`)].map((a) => a.textContent?.trim()),
    message: () => root.querySelector('.board-move-feedback')?.textContent?.trim() ?? '',
  };
}

describe('tableau des tâches', () => {
  it('range chaque tâche dans sa colonne et compte ce qui reste', async () => {
    const p = await ouvrir();
    expect(p.colonne('todo')).toEqual(['Tâche a']);
    expect(p.colonne('doing')).toEqual(['Écrire au notaire']);
    expect(p.colonne('done')).toEqual(['Tâche c']);
    expect(p.tableau.remaining()).toBe(2);
    expect(p.tableau.progress()).toBe(33);
    // Un projet sans tâche reste proposé dans le filtre.
    expect(p.tableau.filterOptions().map((o: { label: string }) => o.label)).toEqual([
      'Toutes les tâches (3)', 'Toutes les tâches sans projet (1)', 'Installation (2)', 'Projet vide (0)',
    ]);
  });

  it('cherche sans tenir compte des accents et garde les filtres dans l’adresse', async () => {
    const p = await ouvrir({ query: { q: 'ecrire' } });
    expect(p.colonne('doing')).toEqual(['Écrire au notaire']);
    expect(p.colonne('todo')).toEqual([]);
    p.tableau.setFilter({ project: 'prj_1' });
    expect(p.navigate).toHaveBeenCalledWith([], { queryParams: { project: 'prj_1' }, queryParamsHandling: 'merge', replaceUrl: true });
    p.params.next(convertToParamMap({ project: 'prj_1' }));
    await p.relire();
    expect(p.colonne('todo')).toEqual(['Tâche a']);
    expect(p.colonne('doing')).toEqual([]);
    expect(p.root.querySelector('.task-filter-context strong')?.textContent).toBe('Installation');
    p.params.next(convertToParamMap({ project: 'prj_disparu' }));
    await p.relire();
    expect(p.root.querySelector('.task-filter-context button')?.textContent?.trim()).toBe('Afficher toutes les tâches');
    p.params.next(convertToParamMap({ project: '__none' }));
    await p.relire();
    expect(p.tableau.toolbarScope()).toBe('Sélection · Tâches sans projet · 1 / 3 tâche(s)');
  });

  it('la vue « sans projet » ne compte que les tâches à rattacher', async () => {
    const p = await ouvrir({ workspace: { key: 'core-unassigned', title: 'Tâches sans projet', lead: 'À rattacher' } });
    expect(p.root.querySelector('h1')?.textContent).toBe('Tâches sans projet');
    expect(p.colonne('doing')).toEqual(['Écrire au notaire']);
    expect(p.tableau.remaining()).toBe(1);
  });

  it('change l’état avec la version lue et dit l’effet sur le projet', async () => {
    const p = await ouvrir();
    const choix = p.root.querySelector<HTMLSelectElement>('[data-column="todo"] select')!;
    choix.value = 'doing';
    choix.dispatchEvent(new Event('change'));
    await p.relire();
    expect(p.api.changeTaskStatus).toHaveBeenCalledExactlyOnceWith('a', 'doing', 3);
    expect(p.colonne('todo')).toEqual([]);
    expect(p.message()).toContain('Projet « Installation » : En cours.');
    // Choisir l'état déjà en place n'écrit rien.
    await p.tableau.changeStatus(p.tableau.tasks()[0], 'doing');
    expect(p.api.changeTaskStatus).toHaveBeenCalledTimes(1);
  });

  it('un conflit relit le tableau, un refus garde le message du serveur', async () => {
    const changeTaskStatus = vi.fn()
      .mockRejectedValueOnce(new ApiError(409, { code: 'STALE_VERSION', action: null, message: 'Version dépassée.' }))
      .mockRejectedValueOnce(new ApiError(400, { code: 'VALIDATION', action: null, message: 'État impossible.' }));
    const p = await ouvrir({ api: { changeTaskStatus } });
    await p.tableau.changeStatus(p.tableau.tasks()[0], 'done');
    await p.relire();
    expect(p.message()).toContain('Conflit');
    expect(p.root.querySelector('.board-move-feedback')?.getAttribute('role')).toBe('alert');
    expect(p.api.tasks).toHaveBeenCalledTimes(2);
    await p.tableau.changeStatus(p.tableau.tasks()[0], 'done');
    await p.relire();
    expect(p.message()).toBe("Changement d'état non enregistré : État impossible.");
    expect(p.tableau.pending().size).toBe(0);
  });

  it('un glissement n’écrit que déposé dans une autre colonne, sans Échap', async () => {
    const p = await ouvrir();
    const t = p.tableau.tasks()[0];
    const depot = (previous: string, vers: string, dedans = true) => {
      const contenants = { [previous]: { data: previous }, [vers]: { data: vers } } as Record<string, { data: string }>;
      p.tableau.dropped({ item: { data: t }, previousContainer: contenants[previous], container: contenants[vers], isPointerOverContainer: dedans });
    };
    p.tableau.cancelDrag();
    expect(p.message()).toBe('');
    p.tableau.started({});
    depot('todo', 'todo');
    p.tableau.started({});
    depot('todo', 'doing', false);
    p.tableau.started({});
    document.dispatchEvent(new KeyboardEvent('keydown', { key: 'Escape' }));
    depot('todo', 'doing');
    expect(p.api.changeTaskStatus).not.toHaveBeenCalled();
    p.tableau.started({});
    depot('todo', 'doing');
    await p.relire();
    expect(p.api.changeTaskStatus).toHaveBeenCalledExactlyOnceWith('a', 'doing', 3);
    expect(p.tableau.dragActive()).toBe(false);
  });

  it('une lecture en échec propose de réessayer', async () => {
    const tasks = vi.fn().mockRejectedValueOnce(new ApiError(500, { code: 'X', action: null, message: 'Serveur arrêté.' })).mockResolvedValue([tache('a')]);
    const p = await ouvrir({ api: { tasks, projects: vi.fn().mockRejectedValue(new Error('non lu')) } });
    expect(p.root.querySelector('[role="alert"]')?.textContent).toContain('Serveur arrêté.');
    p.root.querySelector<HTMLButtonElement>('.empty-state button')!.click();
    await p.relire();
    expect(p.colonne('todo')).toEqual(['Tâche a']);
  });
});
