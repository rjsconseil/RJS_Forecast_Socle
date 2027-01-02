import { vi } from 'vitest';
import { ApiError } from '../../../../core/api.service';
import { setup } from '../../testing/projet.testing';

describe('Mon projet de vie · financement et règlements du projet', () => {
  it('propose l’enveloppe avant la première dépense et ouvre sa saisie sans écriture', async () => {
    const { page, state, bpm } = await setup();
    page.data.set({ ...state, budget: { ...state.budget!, regime: false, allocationCents: null } });
    expect(page.pageFocus().title).toContain('reste à attribuer');
    expect(page.nextActionLabel()).toBe('Attribuer l’enveloppe');
    page.runNextAction();
    expect(page.envelope.editing()).toBe(true);
    expect(bpm.allocate).not.toHaveBeenCalled();
  });

  it('ouvre le règlement exigible le plus ancien dans la tâche concernée, sans le valider', async () => {
    const { page, state, api } = await setup();
    page.data.set({
      ...state,
      context: { ...state.context, calculationDate: '2026-11-07' },
      charges: [
        {
          id: 'later',
          taskId: 'tsk_2',
          label: 'Commande',
          plannedDate: '2026-11-06',
          plannedCents: 6000,
          settled: false,
        },
        {
          id: 'first',
          taskId: 'tsk_1',
          label: 'Acompte',
          plannedDate: '2026-11-02',
          plannedCents: 2000,
          settled: false,
        },
        {
          id: 'future',
          taskId: 'tsk_1',
          label: 'Livraison',
          plannedDate: '2026-12-01',
          plannedCents: 3000,
          settled: false,
        },
      ],
    });
    expect(page.pageFocus().title).toContain('Acompte');
    page.runNextAction();
    expect(page.taskWindow.id()).toBe('tsk_1');
    expect(page.windows.lineId()).toBe('first');
    expect(api.changeTaskStatus).not.toHaveBeenCalled();
  });

  it('privilégie les décisions de financement et conserve les filtres lors de leur ouverture', async () => {
    const { page, state } = await setup();
    state.tasks[0].task.status = 'blocked';
    page.data.set({ ...state, requests: [{ id: 'request', taskId: 'tsk_1', status: 'pending' }] });
    page.selection.query.set('Choisir');
    page.selection.attention.set('blocked');
    page.runNextAction();
    expect(page.windows.decisions()).toBe(true);
    expect(page.selection.query()).toBe('Choisir');
    expect(page.selection.attention()).toBe('blocked');
    expect(page.pageFocus().title).toContain('1 décision');
  });
  it('ne propose pas une décision ou un règlement d’une tâche masquée par la sélection', async () => {
    const { page, state } = await setup();
    page.data.set({ ...state, requests: [{ id: 'request', taskId: 'tsk_1', status: 'pending' }] });
    page.selection.query.set('aucune tâche');
    expect(page.selection.pendingRequests()).toEqual([]);
    expect(page.selection.nextTask()).toBeNull();
    expect(page.nextActionLabel()).toBe('Réinitialiser la sélection');
    page.runNextAction();
    expect(page.windows.decisions()).toBe(false);
    expect(page.selection.query()).toBe('');
  });

  it('suspend la fenêtre de la tâche pendant la saisie, puis la reprend à la fermeture', async () => {
    const { page, fixture, state } = await setup();
    fixture.detectChanges();
    await fixture.whenStable();
    page.taskWindow.id.set(state.tasks[0].task.id);
    fixture.detectChanges();
    const root: HTMLElement = fixture.nativeElement;
    expect(root.querySelector('dialog[aria-label="Choisir le plan"]')).not.toBeNull();
    page.addExpense(state.tasks[0].task.id);
    fixture.detectChanges();
    expect(root.querySelector('dialog[aria-label="Choisir le plan"]')).toBeNull();
    expect(page.taskWindow.id()).toBe(state.tasks[0].task.id);
    page.windows.entryId.set('');
    fixture.detectChanges();
    expect(root.querySelector('dialog[aria-label="Choisir le plan"]')).not.toBeNull();
  });

  it('exige une tâche pour ouvrir une dépense, et conserve son contexte pour les gains', async () => {
    const { page } = await setup();
    page.addExpense(null);
    expect(page.windows.entryOpen()).toBe(false);
    expect(page.notice().text).toContain('Choisissez une tâche');
    page.windows.openExpense('tsk_1', 'income');
    expect(page.windows.expenseTaskId()).toBe('tsk_1');
    expect(page.windows.expenseDirection()).toBe('income');
    expect(page.windows.entryId()).toBe('new');
  });

  it('enregistre uniquement l’enveloppe et ferme son formulaire après succès', async () => {
    const { page, bpm, api } = await setup();
    page.envelope.edit();
    page.envelope.amount.set('1250,50');
    await page.envelope.save('bud_1', page.envelope.revision());
    expect(bpm.allocate).toHaveBeenCalledExactlyOnceWith('bud_1', 1250.5, 7);
    expect(page.envelope.editing()).toBe(false);
    expect(page.notice().text).toBe('Enveloppe budgétaire enregistrée.');
    expect(bpm.createTask).not.toHaveBeenCalled();
    expect(api.changeTaskStatus).not.toHaveBeenCalled();
    expect(page.windows.entryOpen()).toBe(false);
  });

  it('masque l’étalement par défaut et transmet spread quand financement.etalementActif est actif', async () => {
    const { fixture, page, bpm, state } = await setup();
    page.envelope.edit();
    fixture.detectChanges();
    expect((fixture.nativeElement as HTMLElement).querySelector('#project-envelope-spread')).toBeNull();
    expect(page.budgetTiles().some((t: { id: string }) => t.id === 'spread')).toBe(false);

    Object.assign(state.budget!, {
      etalementActif: true,
      spread: {
        periods: 6,
        perPeriodCents: 20000,
        startKey: '2026-11',
        provisionedCents: 40000,
        earmarkedCents: 40000,
        periodProvisionCents: 20000,
      },
    });
    page.data.set({ ...state, budget: { ...state.budget! } });
    page.envelope.edit();
    fixture.detectChanges();
    const root: HTMLElement = fixture.nativeElement;
    expect(root.querySelector('#project-envelope-spread')).toBeTruthy();
    expect(page.budgetTiles().find((t: { id: string; value: string }) => t.id === 'spread')?.value).toMatch(/400,00/);

    page.envelope.amount.set('1200');
    page.envelope.spreadEnabled.set(true);
    page.envelope.spreadPeriods.set('6');
    page.envelope.spreadStartKey.set('2026-12');
    await page.envelope.save('bud_1', page.envelope.revision());
    expect(bpm.allocate).toHaveBeenCalledWith('bud_1', 1200, 7, undefined, { periods: 6, startKey: '2026-12' });

    // Retirer l'étalement envoie spread: null
    bpm.allocate.mockClear();
    page.envelope.edit();
    page.envelope.spreadEnabled.set(false);
    await page.envelope.save('bud_1', page.envelope.revision());
    expect(bpm.allocate).toHaveBeenCalledWith('bud_1', 1200, 7, undefined, null);
  });

  it('conserve la saisie et le formulaire en cas de conflit, avec la révision initiale', async () => {
    const { page, bpm, state } = await setup();
    page.envelope.edit();
    page.envelope.amount.set('950');
    state.budget!.revision = 8;
    bpm.allocate.mockRejectedValueOnce(
      new ApiError(409, { code: 'REVISION_CONFLICT', action: null, message: 'Conflit' }),
    );
    await page.envelope.save('bud_1', page.envelope.revision());
    expect(page.envelope.editing()).toBe(true);
    expect(page.envelope.amount()).toBe('950');
    expect(page.envelope.revision()).toBe(7);
    expect(page.envelope.error()).toBeTruthy();
  });

  it('refuse un montant invalide sans effectuer d’écriture', async () => {
    const { page, bpm } = await setup();
    page.envelope.edit();
    page.envelope.amount.set('-1');
    await page.envelope.save('bud_1', page.envelope.revision());
    expect(bpm.allocate).not.toHaveBeenCalled();
    expect(page.envelope.editing()).toBe(true);
  });

  it('affiche le refus budgétaire, demande une autorisation et rejoue la part après accord', async () => {
    const { fixture, page, bpm, state } = await setup();
    const setTaskShare = vi
      .fn()
      .mockRejectedValueOnce(
        new ApiError(409, {
          code: 'OVERRUN_AUTHORIZATION_REQUIRED',
          action: null,
          message: 'Il manque 100 €.',
          details: {
            budgetId: 'bud_1',
            taskId: 'tsk_1',
            overrunCents: 10000,
            ceilingCents: 50000,
            reason: 'ventilation',
          },
        }),
      )
      .mockResolvedValue({});
    Object.assign(bpm, {
      setTaskShare,
      requestOverrun: vi.fn(async () => ({
        overrun: {
          id: 'ovr_1',
          revision: 1,
          status: 'pending',
          amountCents: 10000,
          reasonLabel: 'Ventilation',
          requestedAt: '2026-11-05',
        },
      })),
      decideOverrun: vi.fn(async () => ({})),
    });
    await page.taskFunding.saveShare('bud_1', state.tasks[0], '600', 7);
    fixture.detectChanges();
    const root: HTMLElement = fixture.nativeElement;
    const flow = root.querySelector('[aria-label="Autorisation du budget du projet de vie"]');
    expect(flow?.textContent).toContain('Il manque 100 €');
    const buttons = flow?.querySelectorAll('button') ?? [];
    // Geste nominal en premier (vous pilotez aussi le projet de vie) ; la demande seule reste possible.
    expect(buttons[0]?.textContent).toMatch(/Autoriser 100,00\s€ de dépassement et enregistrer/);
    expect(buttons[1]?.textContent).toContain('Demander sans décider maintenant');
    (buttons[1] as HTMLButtonElement).click();
    await fixture.whenStable();
    fixture.detectChanges();
    expect(
      root.querySelector(
        '[aria-label="Autorisation du budget du projet de vie"] bpm-overrun-request',
      ),
    ).toBeTruthy();
    await page.writes.decideFlow('approve');
    // La demande déposée puis autorisée, la part est rejouée telle quelle (sans financement : elle tient désormais).
    expect(setTaskShare).toHaveBeenCalledTimes(2);
    expect(setTaskShare).toHaveBeenLastCalledWith('bud_1', 'tsk_1', 600, 7, {
      authorizeOverrun: undefined,
    });
    expect(page.writes.flow()).toBeNull();
  });

  it('autorise le dépassement et enregistre la part en une seule écriture du middleware', async () => {
    const { page, bpm, state } = await setup();
    const setTaskShare = vi
      .fn()
      .mockRejectedValueOnce(
        new ApiError(422, {
          code: 'OVERRUN_AUTHORIZATION_REQUIRED',
          action: null,
          message: 'Il manque 100 €.',
          details: {
            budgetId: 'bud_1',
            taskId: 'tsk_1',
            overrunCents: 10000,
            ceilingCents: 50000,
            reason: 'ventilation',
          },
        }),
      )
      .mockResolvedValue({});
    const requestOverrun = vi.fn(async () => ({
      overrunId: 'ovr_1',
      overrun: { id: 'ovr_1', revision: 1 },
    }));
    const decideOverrun = vi.fn(async () => ({ notice: null }));
    Object.assign(bpm, { setTaskShare, requestOverrun, decideOverrun });
    await page.taskFunding.saveShare('bud_1', state.tasks[0], '600', 7);
    await page.writes.authorizeFlow();
    // Plus d'enchaînement côté interface : la part est rejouée avec l'autorisation du dépassement dans la même écriture.
    expect(requestOverrun).not.toHaveBeenCalled();
    expect(decideOverrun).not.toHaveBeenCalled();
    expect(setTaskShare).toHaveBeenCalledTimes(2);
    expect(setTaskShare).toHaveBeenLastCalledWith('bud_1', 'tsk_1', 600, 7, {
      authorizeOverrun: true,
    });
    expect(page.writes.flow()).toBeNull();
  });
});

describe('abandon d’un projet de la vie', () => {
  it('montre ce qui revient au budget de vie, confirme l’abandon puis propose la reprise', async () => {
    const { fixture, page, bpm, state } = await setup();
    const preview = { paidCents: 2000, allocationBeforeCents: 50000, allocationAfterCents: 2000, releasedCents: 48000, cancelledEntries: 1, stoppedRecurrences: 0, cancelledRequests: 0, cancelledOverruns: 0, toPayCents: 2000 };
    (state as any).abandon = preview;
    page.data.set({ ...state });
    (bpm as any).abandonProject = vi.fn(async () => {
      Object.assign(state.budget!, { abandoned: { ...preview, at: '2026-11-13', reason: 'Déménagement' }, allocationCents: 2000 });
      (state as any).abandon = null;
      return { abandonment: preview, detail: state };
    });
    (bpm as any).resumeProject = vi.fn(async () => ({ detail: state }));
    fixture.detectChanges();
    const el: HTMLElement = fixture.nativeElement;
    const button = (label: string) => [...el.querySelectorAll('button')].find((b) => b.textContent?.trim() === label) as HTMLButtonElement | undefined;
    button('Abandonner le projet')!.click();
    fixture.detectChanges();
    expect(el.querySelector('#project-abandon')?.textContent).toContain('480,00');
    page.abandonReason.set('Déménagement');
    await page.abandonProject();
    fixture.detectChanges();
    expect((bpm as any).abandonProject).toHaveBeenCalledWith('bud_1', { expectedRevision: 7, reason: 'Déménagement' });
    expect(el.querySelector('#project-abandon')).toBeNull();
    expect(page.nextActionLabel()).toBe('Reprendre le projet');
    expect(page.pageFocus().title).toContain('Projet abandonné');
    expect(button('＋ Créer une tâche')).toBeUndefined();
    page.runNextAction();
    await fixture.whenStable();
    expect((bpm as any).resumeProject).toHaveBeenCalledWith('bud_1', 7);
  });
});
