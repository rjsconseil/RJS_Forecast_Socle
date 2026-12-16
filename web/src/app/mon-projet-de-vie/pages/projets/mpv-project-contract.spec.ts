import { TestBed } from '@angular/core/testing';
import { By } from '@angular/platform-browser';
import { ActivatedRoute, convertToParamMap, provideRouter } from '@angular/router';
import { BehaviorSubject, of } from 'rxjs';
import { Api } from '../../../core/api.service';
import { BpmApi } from '../../../bpm/data/bpm-api.service';
import { BpmProjectDetail } from '../../../bpm/data/bpm-projects.models';
import { apiFixtures } from '../../../bpm/testing/api-fixtures';
import { BpmProjectPage } from '../../../bpm/contrat-interface/ecrans';
import { MpvProjetPage } from './mpv-projet.page';
import { PageTabsNote } from '../../../plan/plan-context';
import { percentText } from '../../../core/format';

/**
 * Fiche d'un projet de la vie sur la réponse de la vraie API (profil de recette : « Cuisine », 1 200 € attribués,
 * une tâche « Plan de travail » et un règlement de 450 €). Complète project-cockpit.spec, qui teste les gestes.
 */
describe('Mon projet de vie · fiche du projet · contrat de l’API', () => {
  async function open(adjust?: (d: BpmProjectDetail) => void) {
    const f = apiFixtures();
    const detail = f.projectDetail as unknown as BpmProjectDetail;
    adjust?.(detail);
    const id = detail.project.project.id;
    const bpm = {
      projectDetail: vi.fn(async () => structuredClone(detail)),
      projectFlows: vi.fn(async () => null),
      financialOutlook: vi.fn(async () => null),
      bilans: vi.fn(async () => f.bilans),
    };
    TestBed.configureTestingModule({
      providers: [
        provideRouter([]),
        { provide: Api, useValue: {} },
        { provide: BpmApi, useValue: bpm },
        {
          provide: ActivatedRoute,
          useValue: {
            data: of({}), fragment: of(null), queryParams: of({}),
            paramMap: new BehaviorSubject(convertToParamMap({ id })), queryParamMap: new BehaviorSubject(convertToParamMap({})),
          },
        },
      ],
    });
    const fixture = TestBed.createComponent(MpvProjetPage);
    fixture.detectChanges();
    const inner = fixture.debugElement.query(By.directive(BpmProjectPage)).componentInstance as unknown as { load(): Promise<void>; notice: { set(v: { text: string; error: boolean } | null): void } };
    await inner.load();
    for (let i = 0; i < 3; i++) { fixture.detectChanges(); await fixture.whenStable(); }
    return { root: fixture.nativeElement as HTMLElement, detail, bpm, id, fixture, page: inner };
  }

  it('lit la fiche par l’identifiant du projet noyau et en affiche le titre, l’enveloppe et chaque tâche', async () => {
    const { root, detail, bpm, id } = await open();
    expect(bpm.projectDetail).toHaveBeenCalledWith(id);
    const text = root.textContent!.replace(/\s+/g, ' ');
    expect(text).toContain(detail.project.project.title);
    for (const t of detail.tasks) expect(text).toContain(t.task.title);
    // L'enveloppe attribuée par le budget de vie (1 200,00 €) et le règlement de la tâche (450,00 €).
    expect(detail.budget!.allocationCents).toBe(120000);
    expect(text).toMatch(/1\s?200,00\s?€/);
    expect(text).toMatch(/450,00\s?€/);
  });

  it('fiche allégée : ni contrôles de fin de cycle ni dépenses sans tâche ; l’avancement des tâches part dans la barre d’onglets', async () => {
    const { root, detail } = await open();
    const summaries = [...root.querySelectorAll('summary')].map((x) => x.textContent!.trim());
    expect(summaries.some((x) => x.startsWith('Contrôles et fin de cycle'))).toBe(false);
    expect(summaries.some((x) => x.startsWith('Dépenses sans tâche'))).toBe(false);
    expect(root.querySelector('.task-completion')).toBeNull();
    const done = detail.tasks.filter((t) => t.task.status === 'done').length;
    const pct = detail.tasks.length ? Math.round((100 * done) / detail.tasks.length) : 0;
    expect(TestBed.inject(PageTabsNote).note()).toBe(`${done} terminée(s) · ${percentText(pct)}`);
  });

  it('budget restant des tâches : la fiche n’a plus de choix du calcul (il est dans les fenêtres du projet), le libellé suit le mode', async () => {
    const { root, detail } = await open();
    expect(root.querySelector('.task-cost-choice, .project-tasks-heading')).toBeNull();
    expect(root.querySelectorAll('input[type=radio]').length).toBe(0);
    expect(root.textContent).not.toContain('Choix du calcul du budget restant');
    const rest = root.querySelector('.money-rest')!;
    expect(rest.querySelector('dt')!.textContent!.replace(/\s+/g, ' ').trim()).toBe('Budget restant');
    expect(detail.budget!.taskCost).toEqual({ mode: 'time-left', hourlyRateCents: null });
    expect(root.querySelectorAll('.money-rest button, .money-rest input').length).toBe(0);
  });

  it('temps consommé : aucun champ de taux horaire sur la fiche ni sur les tâches, le taux se fixe dans « Modifier le projet »', async () => {
    const { root } = await open((d) => {
      d.budget!.taskCost = { mode: 'time-spent', hourlyRateCents: null };
      for (const t of d.tasks) if (t.budget) t.budget.spentCostCents = null;
    });
    expect(root.querySelector('.money-rest dt')!.textContent!.trim()).toBe('Budget consommé');
    expect(root.textContent).not.toContain('Taux horaire (€/h)');
    expect(root.querySelectorAll('.money-rest input').length).toBe(0);
    const fix = root.querySelector<HTMLButtonElement>('.money-rest .money-rest-fix')!;
    expect(fix.textContent!.trim()).toBe('Taux horaire à fixer');
  });

  it('le résultat d’une action s’affiche seulement dans la note en haut à droite, sans bandeau pleine largeur', async () => {
    const { root, page, fixture } = await open();
    page.notice.set({ text: 'Budget restant des tâches calculé selon le temps restant.', error: false });
    fixture.detectChanges();
    await fixture.whenStable();
    expect(root.querySelector('.project-feedback')).toBeNull();
    const shown = [...root.querySelectorAll('*')].filter((e) => e.children.length === 0 && e.textContent?.includes('Budget restant des tâches calculé'));
    expect(shown.length).toBe(1);
    expect(shown[0].closest('rjs-page-banner')).not.toBeNull();
  });
});
