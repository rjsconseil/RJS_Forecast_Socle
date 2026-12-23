import { TestBed } from '@angular/core/testing';
import { convertToParamMap } from '@angular/router';
import { vi } from 'vitest';
import { Api } from '../../../core/api.service';
import { BpmApi } from '../../../platform/connexion';
import { BpmTaskEditor } from '../../bpm/projects/project-editors';
import { setup, task } from './mpv-project-cockpit.testing';

describe('Mon projet de vie · cockpit du projet', () => {
  it('fenêtre de la tâche : ses commandes gardent la tâche pour la planification, une dépense ou un gain', async () => {
    const { fixture, page, api, bpm } = await setup();
    fixture.detectChanges();
    await fixture.whenStable();
    const command = (label: string) => {
      page.taskWindow.id.set('tsk_2');
      fixture.detectChanges();
      const bar = fixture.nativeElement.querySelector('bpm-project-task-panel .task-panel-command-bar') as HTMLElement;
      [...bar.querySelectorAll<HTMLButtonElement>('button')].find((b) => b.textContent?.trim() === label)!.click();
      fixture.detectChanges();
    };
    command('Dates et temps');
    expect(page.windows.taskId()).toBe('tsk_2');
    page.windows.taskId.set('');
    command('＋ Dépense');
    expect(page.windows.expenseTaskId()).toBe('tsk_2');
    expect(page.windows.expenseDirection()).toBe('charge');
    page.windows.closeExpense();
    command('＋ Gain');
    expect(page.windows.expenseTaskId()).toBe('tsk_2');
    expect(page.windows.expenseDirection()).toBe('income');
    expect(page.windows.entryId()).toBe('new');
    expect(api.changeTaskStatus).not.toHaveBeenCalled();
    expect(bpm.allocate).not.toHaveBeenCalled();
  });

  it('change réellement le statut depuis la fenêtre de la tâche, avec la révision de cette tâche', async () => {
    const { fixture, page, api } = await setup();
    fixture.detectChanges();
    await fixture.whenStable();
    page.taskWindow.id.set('tsk_1');
    fixture.detectChanges();
    const status = fixture.nativeElement.querySelector('bpm-project-task-panel .task-status-buttons button[data-status="doing"]') as HTMLButtonElement;
    status.click();
    await fixture.whenStable();
    expect(api.changeTaskStatus).toHaveBeenCalledExactlyOnceWith('tsk_1', 'doing', 3);
  });

  it('fenêtre de la tâche (composant à part) : gabarits partagés de la page, sections et gestes de la page', async () => {
    const { fixture, page } = await setup();
    fixture.detectChanges();
    await fixture.whenStable();
    page.taskWindow.id.set('tsk_1');
    fixture.detectChanges();
    const dialog: HTMLElement = fixture.nativeElement.querySelector('bpm-project-task-panel dialog[aria-label="Choisir le plan"]');
    expect(dialog).toBeTruthy();
    // Gabarits de la page (statut, argent, temps) rendus dans la fenêtre.
    expect(dialog.querySelector('.task-status-buttons')).toBeTruthy();
    expect(dialog.querySelector('.task-money')).toBeTruthy();
    expect(dialog.querySelector('#task-panel-funding')).toBeTruthy();
    expect(dialog.querySelector('#task-panel-charges h3')?.textContent).toContain('Dépenses et gains de la tâche · 0');
    const button = [...dialog.querySelectorAll('button')].find((b) => b.textContent?.trim() === 'Dates et temps') as HTMLButtonElement;
    button.click();
    fixture.detectChanges();
    expect(fixture.nativeElement.querySelector('dialog[aria-label="Modifier la tâche"]')).toBeTruthy();
  });

  it('suspend le détail pendant la planification et retrouve ensuite la même tâche', async () => {
    const { fixture, page, state } = await setup();
    fixture.detectChanges();
    await fixture.whenStable();
    page.taskWindow.id.set('tsk_1');
    fixture.detectChanges();
    expect(fixture.nativeElement.querySelector('dialog[aria-label="Choisir le plan"]')).toBeTruthy();
    page.windows.editTask(state.tasks[0]);
    fixture.detectChanges();
    expect(fixture.nativeElement.querySelector('dialog[aria-label="Choisir le plan"]')).toBeNull();
    expect(fixture.nativeElement.querySelector('dialog[aria-label="Modifier la tâche"]')).toBeTruthy();
    page.windows.taskId.set('');
    fixture.detectChanges();
    expect(fixture.nativeElement.querySelector('dialog[aria-label="Choisir le plan"]')).toBeTruthy();
  });

  it('reprend la bonne tâche depuis un lien direct et suit les retours de l’historique', async () => {
    const { fixture, page, query } = await setup(undefined, { editTask: 'tsk_2' });
    fixture.detectChanges();
    expect(page.windows.task()?.task.title).toBe('Commander les matériaux');
    expect(fixture.nativeElement.querySelector('dialog[aria-label="Modifier la tâche"]')).toBeTruthy();
    query.next(convertToParamMap({ lifePeriod: '2026-09' })); fixture.detectChanges();
    expect(fixture.nativeElement.querySelector('bpm-task-editor')).toBeNull();
    query.next(convertToParamMap({ lifePeriod: '2026-09', editTask: 'new' })); fixture.detectChanges();
    expect(fixture.nativeElement.querySelector('dialog[aria-label="Créer une tâche"]')).toBeTruthy();
    expect(page.windows.task()).toBeNull();
  });

  it('reprend aussi la modification du projet après un rechargement', async () => {
    const { fixture } = await setup(undefined, { editProject: 'prj_1' });
    fixture.detectChanges();
    expect(fixture.nativeElement.querySelector('dialog[aria-label="Modifier le projet de la vie"]')).toBeTruthy();
    expect(fixture.nativeElement.querySelector('button[aria-label="Fermer la fenêtre"]')).toBeTruthy();
  });
  it('consacre la vue budget aux finances et la vue tâches au travail du même projet', async () => {
    const budget = await setup('project-budget');
    budget.fixture.detectChanges();
    expect(budget.fixture.nativeElement.querySelector('.project-cockpit')).toBeTruthy();
    expect(budget.fixture.nativeElement.querySelector('.project-task-board')).toBeNull();
    expect(budget.fixture.nativeElement.querySelector('section[aria-label="Parts des tâches à décider"]')).toBeTruthy();
    budget.fixture.destroy();
    TestBed.resetTestingModule();
    const tasks = await setup('project-tasks');
    tasks.fixture.detectChanges();
    expect(tasks.fixture.nativeElement.querySelector('.project-task-board')).toBeTruthy();
    expect(tasks.fixture.nativeElement.querySelector('.project-cockpit')).toBeNull();
  });

  it('annule les déplacements avec Échap et ignore les tâches étrangères au projet', async () => {
    const { page, api, state } = await setup();
    const drop = {
      previousContainer: {},
      container: { data: 'doing' },
      isPointerOverContainer: true,
      item: { data: state.tasks[0] },
    };
    page.commands.dragStarted();
    page.commands.cancelDrag();
    await page.commands.dropped(drop);
    expect(api.changeTaskStatus).not.toHaveBeenCalled();
    await page.commands.changeStatus(
      { ...state.tasks[0], task: { ...state.tasks[0].task, projectId: 'prj_other' } },
      'done',
    );
    expect(api.changeTaskStatus).not.toHaveBeenCalled();
    page.commands.dragStarted();
    await page.commands.dropped(drop);
    expect(api.changeTaskStatus).toHaveBeenCalledExactlyOnceWith('tsk_1', 'doing', 3);
  });

  it('rétablit le sélecteur après une erreur et relit le projet', async () => {
    const { page, api, state, bpm } = await setup();
    const select = document.createElement('select');
    select.innerHTML =
      '<option value="todo">À faire</option><option value="done">Terminée</option>';
    select.value = 'done';
    api.changeTaskStatus.mockRejectedValueOnce(new Error('Indisponible'));
    const reads = bpm.projectDetail.mock.calls.length;
    await page.commands.changeStatus(state.tasks[0], 'done', select);
    expect(select.value).toBe('todo');
    expect(bpm.projectDetail.mock.calls.length).toBeGreaterThan(reads);
    expect(page.notice().error).toBe(true);
  });

  it('affiche les quatre colonnes et retrouve une tâche sans modifier les totaux', async () => {
    const { fixture, page } = await setup();
    fixture.detectChanges();
    const root: HTMLElement = fixture.nativeElement;
    expect(root.querySelectorAll('.board-column').length).toBe(4);
    expect(root.querySelectorAll('.project-task-card').length).toBe(2);
    page.selection.query.set('MATÉRIAUX');
    fixture.detectChanges();
    expect(root.querySelectorAll('.project-task-card').length).toBe(1);
    expect(root.querySelector('.project-task-card')?.textContent).toContain(
      'Commander les matériaux',
    );
    expect(page.data().tasks.length).toBe(2);
  });

  it('isole les opérations par tâche et ne rattache que les tâches disponibles sans projet', async () => {
    const { page, state, api } = await setup();
    state.charges = [
      { id: 'op_1', taskId: 'tsk_1' },
      { id: 'op_2', taskId: 'tsk_2' },
      { id: 'op_3', taskId: null },
    ] as any;
    state.attachable = [
      task('taken', 'Déjà rattachée'),
      {
        ...task('free', 'Disponible'),
        task: { ...task('free', 'Disponible').task, projectId: null },
      },
      {
        ...task('locked', 'Indisponible'),
        task: { ...task('locked', 'Indisponible').task, projectId: null },
        pathways: { canChangeProject: false },
      },
    ];
    page.data.set({ ...state });
    expect(page.taskWindow.charges('tsk_1').map((c: any) => c.id)).toEqual(['op_1']);
    expect(page.selection.unassignedCharges().map((c: any) => c.id)).toEqual(['op_3']);
    await page.attach('taken');
    expect(api.attachTask).not.toHaveBeenCalled();
    await page.attach('free');
    expect(api.attachTask).toHaveBeenCalledExactlyOnceWith('free', 'prj_1', 3);
  });

  it('garde des cartes de taille fixe : les dépenses s’ouvrent dans la fenêtre de la tâche', async () => {
    const { fixture, page, state } = await setup();
    const charge = (i: number) => ({
      id: `op_${i}`,
      taskId: 'tsk_1',
      label: `Location ${i}`,
      plannedDate: '2026-11-06',
      plannedCents: 4000,
      realizedDate: null,
      realizedCents: null,
      settled: false,
      validated: false,
      cadenceLabel: 'Mensuelle',
    });
    page.data.set({ ...state, charges: Array.from({ length: 13 }, (_, i) => charge(i)) });
    fixture.detectChanges();
    const root: HTMLElement = fixture.nativeElement;
    const card = root.querySelector('.project-task-card') as HTMLElement;
    // La carte n'énumère pas les dépenses : elle en donne le nombre et ouvre la fenêtre.
    expect(card.querySelectorAll('.task-charge').length).toBe(0);
    const open = [...card.querySelectorAll('button')].find((b) =>
      b.textContent?.includes('Dépenses · 13'),
    );
    expect(open).toBeTruthy();
    open!.click();
    fixture.detectChanges();
    const dialog = root.querySelector('dialog') as HTMLElement;
    expect(dialog.querySelectorAll('.task-charge').length).toBe(13);
    expect(dialog.textContent).toContain('Dépenses et gains de la tâche · 13');
    // La tâche a déjà un accord : « Voir l’accord » ouvre la même fenêtre, sur l'accord et le geste pour le supprimer
    // (une tâche ne reçoit qu'un seul accord, pas de second formulaire de demande).
    page.taskWindow.close();
    fixture.detectChanges();
    expect(root.querySelector('dialog')).toBeNull();
    const ask = [...card.querySelectorAll('button')].find((b) =>
      b.textContent?.includes('Voir l’accord'),
    );
    ask!.click();
    fixture.detectChanges();
    expect(root.querySelector('dialog [data-accord]')?.textContent).toContain('Supprimer l’accord');
    expect(root.querySelector('dialog .task-funding-box input[name="amount"]')).toBeNull();
  });

  it('réinitialise les formulaires quand le projet affiché change', async () => {
    const { page, params } = await setup();
    page.envelope.edit();
    page.windows.editTask(task('tsk_1', 'Ancienne tâche'));
    page.selection.query.set('ancien');
    params.next(convertToParamMap({ id: 'prj_2' }));
    expect(page.envelope.editing()).toBe(false);
    expect(page.windows.taskOpen()).toBe(false);
    expect(page.windows.task()).toBeNull();
    expect(page.selection.query()).toBe('');
  });

  it.each([
    {
      label: 'avant l’enveloppe',
      regime: true,
      validated: false,
      beforeAllocation: true,
      expected: 'Sa date réelle précède l’attribution',
    },
    {
      label: 'sans enveloppe',
      regime: false,
      validated: false,
      beforeAllocation: false,
      expected: 'Ce projet n’a pas d’enveloppe',
    },
    {
      label: 'sur l’enveloppe',
      regime: true,
      validated: true,
      beforeAllocation: false,
      expected: 'remonté au budget du projet de vie à sa date réelle',
    },
  ])(
    'explique le règlement $label à partir de la lecture du middleware, sans changer la date prévue',
    async ({ regime, validated, beforeAllocation, expected }) => {
      const { page, bpm, state } = await setup();
      state.budget!.regime = regime;
      const charge = {
        id: 'op_date',
        operationId: 'op_date',
        kind: 'operation',
        taskId: 'tsk_1',
        label: 'Devis avancé',
        plannedDate: '2027-02-05',
        plannedCents: 4000,
        revision: 2,
        settled: false,
      } as any;
      state.charges = [charge];
      const realizeOperation = vi.fn(async () => {
        state.charges = [
          {
            ...charge,
            settled: true,
            realizedDate: '2026-11-05',
            realizedCents: 4500,
            validated,
            beforeAllocation,
          },
        ];
      });
      Object.assign(bpm, { realizeOperation });
      const form = document.createElement('form');
      form.innerHTML = '<input name="date" value="2026-11-05"><input name="amount" value="45">';
      await page.commands.settle(charge, form.elements);
      expect(realizeOperation).toHaveBeenCalledExactlyOnceWith('op_date', {
        expectedRevision: 2,
        realizedDate: '2026-11-05',
        realizedAmount: 45,
        fund: undefined,
      });
      expect(state.charges[0].plannedDate).toBe('2027-02-05');
      expect(page.notice().text).toContain(expected);
      if (!validated) expect(page.notice().text).not.toContain('Il est remonté');
    },
  );

  it('permet de retrouver et modifier une dépense depuis sa tâche tout en conservant la tâche ouverte', async () => {
    const { page, state, bpm } = await setup();
    const line = { id: 'op_1', taskId: 'tsk_1', plannedDate: '2027-02-05' } as any;
    page.showTask(state.tasks[0], 'charges');
    page.windows.openCharge(line);
    expect(page.windows.lineId()).toBe('op_1');
    page.windows.editCharge(line);
    expect(page.windows.lineId()).toBeNull();
    expect(page.windows.entryId()).toBe(line.id);
    expect(page.windows.entryOpen()).toBe(true);
    expect(page.taskWindow.id()).toBe('tsk_1');
    const reads = bpm.projectDetail.mock.calls.length;
    await page.onSaved('Date prévue modifiée.');
    expect(page.windows.entryOpen()).toBe(false);
    expect(page.windows.entryId()).toBe('');
    expect(page.taskWindow.id()).toBe('tsk_1');
    expect(bpm.projectDetail.mock.calls.length).toBeGreaterThan(reads);
  });

  it('conserve la période du projet de vie pour le retour sans présenter la fiche projet comme historique', async () => {
    const { fixture, page } = await setup();
    fixture.detectChanges();
    const root: HTMLElement = fixture.nativeElement;
    const back = [...root.querySelectorAll<HTMLAnchorElement>('a')].find((a) =>
      a.textContent?.includes('Échéances à régler dans le projet de vie'),
    )!;
    expect(back.getAttribute('href')).toBe('/mon-projet-de-vie?period=2026-09#life-due');
    expect(page.lifePeriod()).toBe('2026-09');
  });
});

describe('création depuis un projet', () => {
  it('impose le projet de la page dans la commande, même si le brouillon change', async () => {
    const createTask = vi.fn(async () => ({}));
    TestBed.configureTestingModule({
      providers: [
        { provide: Api, useValue: {} },
        { provide: BpmApi, useValue: { createTask } },
      ],
    });
    TestBed.overrideComponent(BpmTaskEditor, { set: { template: '' } });
    const fixture = TestBed.createComponent(BpmTaskEditor);
    fixture.componentRef.setInput('defaultProjectId', 'prj_1');
    fixture.detectChanges();
    const editor = fixture.componentInstance as any;
    editor.title = 'Nouvelle tâche';
    editor.projectId = 'prj_other';
    await editor.save();
    expect(createTask).toHaveBeenCalledWith(
      expect.objectContaining({ title: 'Nouvelle tâche', projectId: 'prj_1' }),
    );
  });
});
