import { TestBed } from '@angular/core/testing';
import { provideRouter } from '@angular/router';
import { RouterTestingHarness } from '@angular/router/testing';
import { Api } from '../../../core/api.service';
import { BpmApi } from '../../../bpm/data/bpm-api.service';
import { apiFixtures } from '../../../bpm/testing/api-fixtures';
import { MpvPatrimoinePage } from './mpv-patrimoine.page';

describe('Mon projet de vie · Patrimoine', () => {
  let harness: RouterTestingHarness;
  let lifeManagement: ReturnType<typeof vi.fn>;
  const dom = () => harness.routeNativeElement!;
  async function settle() { for (let i = 0; i < 3; i++) { harness.detectChanges(); await harness.fixture.whenStable(); } }
  async function open(life = apiFixtures().lifeManagement) {
    sessionStorage.clear();
    lifeManagement = vi.fn().mockResolvedValue(life);
    TestBed.configureTestingModule({ providers: [
      provideRouter([{ path: 'mon-projet-de-vie/patrimoine', component: MpvPatrimoinePage }]),
      { provide: Api, useValue: {} }, { provide: BpmApi, useValue: { lifeManagement } },
    ] });
    harness = await RouterTestingHarness.create();
    await harness.navigateByUrl('/mon-projet-de-vie/patrimoine');
    await settle();
  }

  it('montre le patrimoine à date, sa composition et les versements des cycles par ID', async () => {
    await open();
    expect(lifeManagement).toHaveBeenCalled();
    expect(dom().querySelector('.astra-wealth-now .astra-cap-figure')?.textContent).toMatch(/11\s?070/);
    expect(dom().querySelector('.astra-composition')).toBeTruthy();
    const ids = [...dom().querySelectorAll('.astra-closure-id')].map(x => x.textContent?.trim());
    expect(ids).toEqual(['AOU26_00001', 'SEP26_00002'].filter(id => ids.includes(id)));
    expect(ids.length).toBe(2);
    expect(dom().querySelector('.astra-wealth-after-block')?.textContent).toContain('Novembre 2026');
  });

  it('écrit tous ses liens dans le parcours, jamais vers BPM-Astra', async () => {
    await open();
    const liens = [...dom().querySelectorAll<HTMLAnchorElement>('a')].map(a => a.getAttribute('href') ?? '');
    for (const page of ['cloture', 'objectif', 'bilans', 'projets']) expect(liens.some(h => h.startsWith('/mon-projet-de-vie/' + page))).toBe(true);
    expect(liens.every(h => h.startsWith('/mon-projet-de-vie'))).toBe(true);
  });

  it('liste les projets payés par le patrimoine, sinon le dit', async () => {
    await open();
    expect(dom().querySelector('.astra-project-list')).toBeNull();
    TestBed.resetTestingModule();
    const life = apiFixtures().lifeManagement;
    life.projects.projects[0].fundingSource = 'patrimoine';
    await open(life);
    const lien = dom().querySelector<HTMLAnchorElement>('.astra-project-list a')!;
    expect(lien.textContent).toContain('Cuisine');
    expect(lien.getAttribute('href')).toMatch(/^\/mon-projet-de-vie\/projets\//);
  });
});
