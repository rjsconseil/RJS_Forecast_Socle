import { TestBed } from '@angular/core/testing';
import { provideRouter, Router } from '@angular/router';
import { RouterTestingHarness } from '@angular/router/testing';
import { Api } from '../../../core/api.service';
import { BpmApi } from '../../../bpm/data/bpm-api.service';
import { apiFixtures } from '../../../bpm/testing/api-fixtures';
import { MpvMouvementsPage } from './mpv-mouvements.page';

/** Écran Mouvements (registre de flux), sur les réponses de la vraie API (profil de recette, novembre 2026). */
describe('écran Mouvements (Mon projet de vie, étape Vivre le cycle)', () => {
  let harness: RouterTestingHarness;
  let bpm: Record<string, ReturnType<typeof vi.fn>>;
  const dom = () => harness.routeNativeElement!;
  const texts = (selector: string) => [...dom().querySelectorAll(selector)].map((e) => e.textContent!.replace(/\s+/g, ' ').trim());
  async function settle() {
    for (let i = 0; i < 3; i++) { harness.detectChanges(); await harness.fixture.whenStable(); }
    harness.detectChanges();
  }
  async function open(url = '/mouvements?period=2026-11', data: Record<string, string> = {}, f = apiFixtures()) {
    const caps = f.register.caps;
    const centers = Object.entries(caps.centers).map(([ref, c]) => ({
      ...f.costCenters.find(item => item.ref === ref), ...c,
      toPayCents: c.engagedCents - c.paidCents, lineCount: 1,
    }));
    bpm = {
      spendingCaps: vi.fn().mockResolvedValue({
        context: f.register.context, lifeBudget: { revision: 17 }, levels: caps.levels, centers,
      }),
      summary: vi.fn().mockResolvedValue({ context: f.register.context }),
      setCaps: vi.fn().mockResolvedValue({}),
      register: vi.fn().mockResolvedValue(f.register),
      costCenters: vi.fn().mockResolvedValue(f.costCenters),
      line: vi.fn().mockResolvedValue(f.line),
    };
    TestBed.configureTestingModule({
      providers: [
        provideRouter([{ path: 'mouvements', component: MpvMouvementsPage, data }]),
        { provide: BpmApi, useValue: bpm },
        { provide: Api, useValue: { tasks: vi.fn().mockResolvedValue(f.tasks) } },
      ],
    });
    harness = await RouterTestingHarness.create();
    await harness.navigateByUrl(url, MpvMouvementsPage);
    await settle();
    return f;
  }

  const click = async (selector: string) => {
    dom().querySelector<HTMLElement>(selector)!.click();
    await settle();
  };

  it('ouvre la jauge du registre sans déplier le groupe, enregistre sur le bon cycle puis relit les mouvements', async () => {
    await open('/mouvements?period=2026-11&direction=all', { registerScope: 'life-with-projects' });
    expect(bpm['spendingCaps']).not.toHaveBeenCalled();
    expect(dom().querySelector('.mpv-cap-trigger[data-poste="std:salaires"]')).toBeNull();
    const gauge = '.mpv-cap-trigger[data-poste="std:logement"]';
    const group = dom().querySelector(gauge)!.closest('details')!;
    const expanded = group.open;
    await click(gauge + ' bpm-cap-gauge');
    expect(group.open).toBe(expanded);
    expect(bpm['spendingCaps']).toHaveBeenCalledExactlyOnceWith('2026-11');
    const input = dom().querySelector<HTMLInputElement>('bpm-cap-dialog input[name="capAmount"]')!;
    expect(input.value).toBe('2600');
    input.value = '2400';
    input.dispatchEvent(new Event('input'));
    await settle();
    const save = [...dom().querySelectorAll<HTMLButtonElement>('bpm-cap-dialog button')].find(b => b.textContent?.trim() === 'Enregistrer le plafond')!;
    save.click();
    await settle();
    expect(bpm['setCaps']).toHaveBeenCalledExactlyOnceWith({ expectedRevision: 17, caps: { 'std:logement': 2400 }, merge: true });
    expect(dom().querySelector('bpm-cap-dialog')).toBeNull();
    expect(bpm['register']).toHaveBeenCalledTimes(2);
    await click('.mpv-cap-trigger[data-poste="std:alimentation"]');
    expect(dom().querySelector('bpm-cap-dialog')!.textContent).toContain('Alimentation');
  });

  it('ouvre les volets depuis les liens, garde période et filtres et ne charge que le volet actif', async () => {
    await open('/mouvements?period=2026-11&volet=plafonds&q=loyer&direction=all');
    expect(dom().querySelector('mpv-plafonds .caps-gauge')).not.toBeNull();
    expect(bpm['register']).not.toHaveBeenCalled();
    expect(bpm['costCenters']).not.toHaveBeenCalled();
    await click('[data-volet="postes"]');
    expect(dom().querySelector('#mpv-center-settings')).not.toBeNull();
    expect(dom().querySelector('mpv-plafonds')).toBeNull();
    expect(bpm['costCenters']).toHaveBeenCalledTimes(1);
    const detail = dom().querySelector<HTMLAnchorElement>('.bc-table th a')!;
    const url = TestBed.inject(Router).parseUrl(detail.getAttribute('href')!);
    expect(url.queryParams).toMatchObject({ period: '2026-11', volet: 'poste', poste: 'std:salaires', origine: 'postes', q: 'loyer' });
    await click('[data-volet="registre"]');
    expect(bpm['register']).toHaveBeenCalledWith(expect.objectContaining({ period: '2026-11', q: 'loyer' }));
    expect(dom().querySelector('mpv-postes')).toBeNull();
    expect(dom().querySelector('[aria-current="page"][data-volet="registre"]')).not.toBeNull();
  });

  it('lit le registre de la période demandée et range les lignes par poste, avec leurs montants', async () => {
    const f = await open();
    expect(bpm['register']).toHaveBeenCalledWith(expect.objectContaining({ period: '2026-11', groupBy: 'center' }));
    const groups = texts('.expense-group summary');
    expect(groups.length).toBe(f.register.groups.length);
    for (const g of f.register.groups) expect(groups.some((t) => t.includes(g.label))).toBe(true);
    // Chaque ligne du registre a sa rangée, avec son libellé.
    expect(dom().querySelectorAll('.expense-row').length).toBe(f.register.lines.length);
    for (const l of f.register.lines) expect(texts('.expense-row').some((t) => t.includes(l.label))).toBe(true);
  });

  it('un poste en dépassement de son plafond (dépenses payées) porte une note rouge à côté de son libellé', async () => {
    const f = apiFixtures();
    const g = f.register.groups.find((x) => x.key.startsWith('std:') && x.key !== 'std:salaires')!;
    const caps = { ...f.register.caps!, centers: { ...f.register.caps!.centers, [g.key]: { capCents: 10000, engagedCents: 15500, paidCents: 15500, paidOverCents: 5500, marginCents: -5500, usedPct: 155, over: true, near: false, level: 'over' as const } } };
    await open();
    bpm['register'].mockResolvedValue({ ...f.register, caps });
    // Relecture avec le plafond dépassé : la note suit le libellé du poste, les autres postes n'en ont pas.
    await harness.navigateByUrl('/mouvements?period=2026-11&q=', MpvMouvementsPage);
    await settle();
    const notes = [...dom().querySelectorAll('.expense-center-name h2 .expense-cap-over')];
    expect(notes.length).toBe(1);
    expect(notes[0].textContent!.replace(/\s+/g, ' ').trim()).toMatch(/^en dépassement de 55,00\s€$/);
    expect(notes[0].closest('h2')!.textContent).toContain(g.label);
  });

  it('vue de BPM-Astra (budget de vie avec les projets) : la note de dépassement suit aussi le libellé du poste', async () => {
    const f = apiFixtures();
    const g = f.register.groups.find((x) => x.key.startsWith('std:') && x.key !== 'std:salaires')!;
    f.register = { ...f.register, context: { ...f.register.context, scope: 'life-with-projects' }, caps: { ...f.register.caps!, centers: { ...f.register.caps!.centers, [g.key]: { capCents: 10000, engagedCents: 25000, paidCents: 25000, paidOverCents: 15000, marginCents: -15000, usedPct: 250, over: true, near: false, level: 'over' as const } } } } as typeof f.register;
    await open('/mouvements?period=2026-11', { registerScope: 'life-with-projects' }, f);
    expect(bpm['register']).toHaveBeenCalledWith(expect.objectContaining({ scope: 'life-with-projects', groupBy: 'center' }));
    const notes = [...dom().querySelectorAll('.expense-center-name h2 .expense-cap-over')];
    expect(notes.map((n) => n.textContent!.replace(/\s+/g, ' ').trim())).toEqual([expect.stringMatching(/^en dépassement de 150,00\s€$/)]);
    expect(notes[0].closest('h2')!.textContent).toContain(g.label);
  });

  it('les filtres passent par l’adresse et relisent le registre : sens, recherche, regroupement', async () => {
    await open();
    const buttonOf = (label: string) => [...dom().querySelectorAll<HTMLButtonElement>('.segmented button')].find((b) => b.textContent!.trim() === label)!;
    buttonOf('Entrées').click();
    await settle();
    expect(bpm['register']).toHaveBeenLastCalledWith(expect.objectContaining({ direction: 'income' }));
    const search = dom().querySelector<HTMLInputElement>('input[name="expense-search"]')!;
    search.value = 'Loyer';
    search.dispatchEvent(new Event('input'));
    await new Promise((r) => setTimeout(r, 400));
    await settle();
    expect(bpm['register']).toHaveBeenLastCalledWith(expect.objectContaining({ q: 'Loyer' }));
  });

  it('une ligne ouverte par l’adresse affiche sa fiche, lue par la même route que le serveur', async () => {
    const f = await apiFixtures();
    const id = f.line.line.id;
    const key = id.includes('@') ? 'occurrence' : 'operation';
    await open(`/mouvements?period=2026-11&${key}=${encodeURIComponent(id)}`);
    expect(bpm['line']).toHaveBeenCalledWith(id, '2026-11');
    expect(dom().querySelector('bpm-line-detail')).not.toBeNull();
    expect(dom().textContent).toContain(f.line.line.label);
  });

  it('un lien « Saisir une entrée d’argent » ouvre la saisie en entrée, même sur une page filtrée en dépenses', async () => {
    await open('/mouvements?period=2026-11&direction=charge&entry=new&entryDirection=income');
    const income = dom().querySelector<HTMLInputElement>('bpm-operation-editor input[name=direction][value=income]');
    expect(income?.checked).toBe(true);
  });

  it('les phrases réécrites en phrases à trous s’écrivent en entier : aucun trou laissé ouvert', async () => {
    const f = await open();
    const page = dom().textContent!.replace(/\s+/g, ' ');
    expect(page).not.toMatch(/\{(nombre|du|au|total|selection|montant|recherche|nom|libelle|date|etat|accord|terme)[^}]*\}/);
    const n = f.register.totals.lineCount;
    expect(page).toMatch(new RegExp(`${n} (échéance|règlement)s? affiché`));
  });

  it('en lecture par date de règlement, l’aide de la liste parle des dates réelles de règlement', async () => {
    await open('/mouvements?period=2026-11&dateBasis=realized');
    expect(texts('.expense-list-help')[0]).toContain('dates réelles de règlement');
  });
});
