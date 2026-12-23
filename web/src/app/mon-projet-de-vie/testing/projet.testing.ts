import { TestBed } from '@angular/core/testing';
import { By } from '@angular/platform-browser';
import { ActivatedRoute, convertToParamMap, provideRouter } from '@angular/router';
import { BehaviorSubject, of } from 'rxjs';
import { vi } from 'vitest';
import { Api } from '../../core/api.service';
import { BpmApi, BpmProjectDetail, BpmTaskCard } from '../../platform/connexion';
import { BpmProjectPage } from '../bpm/contrat-interface/projet';
import { MpvProjetPage } from '../pages/projets/mpv-projet.page';

/** Une carte de tâche telle que la rend le serveur. */
export const task = (id: string, title: string, status = 'todo') =>
  ({
    task: {
      id,
      title,
      description: 'Travail à préparer',
      projectId: 'prj_1',
      status,
      revision: 3,
      spentHours: 2,
      plannedHours: 8,
      startDate: null,
      dueDate: null,
    },
    pathways: { canChangeProject: true },
    budget: {
      shareCents: 10000,
      remainingCents: 8000,
      paidCents: 2000,
      engagedCents: 4000,
      request: null,
      return: null,
      timeConsumptionPercent: 25,
      timeConsumedCents: 2500,
    },
  }) as BpmTaskCard;
/** La fiche du projet : une enveloppe, deux tâches. */
export const detail = () =>
  ({
    role: 'standard',
    project: {
      project: {
        id: 'prj_1',
        title: 'Rénover la cuisine',
        description: 'Un projet de test',
        revision: 1,
      },
      view: {
        status: 'ongoing',
        statusLabel: 'En cours',
        time: { spentHoursTotal: 2, plannedHoursKnown: 8, plannedIsPartial: false },
      },
    },
    budget: {
      budgetId: 'bud_1',
      revision: 7,
      allocationCents: 50000,
      regime: true,
      paidCents: 2000,
      remainingCents: 48000,
      toPayCents: 2000,
      sharesCents: 10000,
      availableCents: 40000,
      state: 'ok',
    },
    tasks: [task('tsk_1', 'Choisir le plan'), task('tsk_2', 'Commander les matériaux', 'doing')],
    attachable: [],
    requests: [],
    overruns: [],
    checks: [],
    charges: [],
    context: { period: null },
  }) as unknown as BpmProjectDetail;

/** Ouvre la fiche du projet, affichée, et rend ses commandes. */
export async function setup(workspaceKey?: string, initialQuery: Record<string, string> = {}) {
  const state = detail();
  const params = new BehaviorSubject(convertToParamMap({ id: 'prj_1' }));
  const query = new BehaviorSubject(convertToParamMap({ lifePeriod: '2026-09', ...initialQuery }));
  const bpm = { projectFlows: async () => null, financialOutlook: async () => null,
    projectDetail: vi.fn(async () => state),
    bilans: vi.fn(async () => ({ bilans: [], projects: [], totals: { closedCount: 0, capitalizedCents: 0, projectsClosedCents: 0 } })),
    allocate: vi.fn(async (_id: string, amount: number, _revision: number) => {
      state.budget!.allocationCents = Math.round(amount * 100);
    }),
    createTask: vi.fn(async (_input: unknown) => ({})),
  };
  const api = {
    changeTaskStatus: vi.fn(async () => ({ task: state.tasks[0].task })),
    attachTask: vi.fn(async () => ({})),
  };
  TestBed.configureTestingModule({
    providers: [
      provideRouter([]),
      { provide: Api, useValue: api },
      { provide: BpmApi, useValue: bpm },
      {
        provide: ActivatedRoute,
        useValue: {
          data: of(workspaceKey ? { workspace: { key: workspaceKey, title: 'Vue spécialisée', lead: '', parent: '/app/gestion-projet' } } : {}),
          paramMap: params,
          fragment: of(null),
          queryParams: of({ lifePeriod: '2026-09' }),
          queryParamMap: query,
        },
      },
    ],
  });
  const fixture = TestBed.createComponent(MpvProjetPage);
  fixture.detectChanges();
  const page = fixture.debugElement.query(By.directive(BpmProjectPage)).componentInstance.ctrl as any;
  await page.load();
  return { fixture, page, bpm, api, state, params, query };
}
