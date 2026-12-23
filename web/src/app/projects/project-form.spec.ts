import { TestBed } from '@angular/core/testing';
import { provideRouter, Router } from '@angular/router';
import { Api, ApiError } from '../core/api.service';
import { ProjectForm } from './project-form';

const projet = (over: Record<string, unknown> = {}) => ({
  project: { id: 'prj_1', title: 'Installation', description: 'Emménager', priority: 'high', startDate: '2026-11-01', dueDate: null, revision: 5, ...over },
});

async function ouvrir(id?: string, api: Record<string, unknown> = {}) {
  const mock = {
    project: vi.fn(async () => projet()),
    createProject: vi.fn(async () => ({ project: { id: 'prj_neuf' } })),
    updateProject: vi.fn(async () => ({ project: { id: 'prj_1' } })),
    ...api,
  };
  TestBed.configureTestingModule({ imports: [ProjectForm], providers: [provideRouter([]), { provide: Api, useValue: mock }] });
  const navigate = vi.spyOn(TestBed.inject(Router), 'navigate').mockResolvedValue(true);
  const fixture = TestBed.createComponent(ProjectForm);
  if (id) fixture.componentRef.setInput('id', id);
  const relire = async () => {
    fixture.detectChanges();
    await fixture.whenStable();
    fixture.detectChanges();
  };
  await relire();
  return { form: fixture.componentInstance as any, root: fixture.nativeElement as HTMLElement, relire, navigate, api: mock };
}

describe('formulaire d’un projet', () => {
  it('refuse un nom vide sans rien envoyer', async () => {
    const p = await ouvrir();
    p.form.form.patchValue({ title: '   ' });
    await p.form.submit();
    expect(p.api.createProject).not.toHaveBeenCalled();
    expect(p.form.errorText()).toContain('Le nom est obligatoire.');
  });

  it('crée le projet, et garde la même clé si l’envoi est repris', async () => {
    const createProject = vi.fn()
      .mockRejectedValueOnce(new ApiError(503, { code: 'X', action: 'Créer un projet', message: 'Serveur arrêté.' }))
      .mockResolvedValue({ project: { id: 'prj_neuf' } });
    const p = await ouvrir(undefined, { createProject });
    p.form.form.patchValue({ title: 'Voyage', startDate: '2026-12-01' });
    await p.form.submit();
    expect(p.form.result()).toEqual({ message: 'Créer un projet refusée : Serveur arrêté.', tone: 'danger' });
    await p.form.submit();
    const [premier, second] = createProject.mock.calls.map(([corps]) => corps);
    expect(premier).toMatchObject({ title: 'Voyage', startDate: '2026-12-01', dueDate: null });
    expect(second.requestKey).toBe(premier.requestKey);
    expect(p.navigate).toHaveBeenCalledExactlyOnceWith(['/projects', 'prj_neuf'], { queryParams: {} });
  });

  it('un début après l’échéance se signale sans bloquer', async () => {
    const p = await ouvrir();
    p.form.form.patchValue({ title: 'Voyage', startDate: '2026-12-10', dueDate: '2026-12-01' });
    await p.relire();
    expect(p.root.querySelector('.editor-planning-hint')).not.toBeNull();
    await p.form.submit();
    expect(p.api.createProject).toHaveBeenCalledOnce();
  });

  it('un conflit garde la saisie, puis la réapplique sur la version relue', async () => {
    const updateProject = vi.fn()
      .mockRejectedValueOnce(new ApiError(409, { code: 'STALE_VERSION', action: null, message: 'Version dépassée.' }))
      .mockResolvedValue({ project: { id: 'prj_1' } });
    const project = vi.fn().mockResolvedValueOnce(projet()).mockResolvedValue(projet({ title: 'Titre venu d’ailleurs', revision: 9 }));
    const p = await ouvrir('prj_1', { updateProject, project });
    p.form.form.patchValue({ title: 'Mon titre' });
    await p.form.submit();
    await p.relire();
    const [relire, reappliquer] = [...p.root.querySelectorAll<HTMLButtonElement>('.editor-conflict button')];
    reappliquer.click();
    await p.relire();
    expect(p.form.form.value.title).toBe('Mon titre');
    await p.form.submit();
    expect(updateProject.mock.calls.map(([, corps]) => corps.expectedRevision)).toEqual([5, 9]);
    expect(relire).toBeTruthy();
    await p.form.reloadCurrent();
    expect(p.form.form.value.title).toBe('Titre venu d’ailleurs');
  });

  it('un projet illisible ne laisse rien enregistrer', async () => {
    const p = await ouvrir('prj_1', { project: vi.fn().mockRejectedValue(new ApiError(404, { code: 'NOT_FOUND', action: null, message: 'Projet inconnu.' })) });
    expect(p.root.querySelector('[role="alert"]')?.textContent).toContain('Projet inconnu.');
    await p.form.submit();
    expect(p.api.updateProject).not.toHaveBeenCalled();
  });
});
