import { TestBed } from '@angular/core/testing';
import { provideRouter } from '@angular/router';
import { RouterTestingHarness } from '@angular/router/testing';
import { Api, RecetteContext } from '../../../core/api.service';
import { BpmApi } from '../../../bpm/data/bpm-api.service';
import type { BpmLifeManagement } from '../../../bpm/data/bpm-life.models';
import { apiFixtures } from '../../../bpm/testing/api-fixtures';
import { MpvQuotidienPage } from './mpv-quotidien.page';

// Réponse réelle du serveur (profil de recette) : le parcours, les chiffres et les règlements tels qu'ils arrivent.
const lecture = (): BpmLifeManagement => apiFixtures().lifeManagement as unknown as BpmLifeManagement;

describe('Mon projet de vie · Mon quotidien', () => {
  let harness: RouterTestingHarness;
  let lifeManagement: ReturnType<typeof vi.fn>;
  const dom = () => harness.routeNativeElement!;
  async function settle() { harness.detectChanges(); await harness.fixture.whenStable(); harness.detectChanges(); }
  async function open(life: BpmLifeManagement) {
    lifeManagement = vi.fn(async () => life);
    TestBed.configureTestingModule({ providers: [
      provideRouter([{ path: 'mon-projet-de-vie', component: MpvQuotidienPage }, { path: '**', children: [] }]),
      { provide: Api, useValue: {} }, { provide: BpmApi, useValue: { lifeManagement } },
    ] });
    TestBed.inject(RecetteContext).select('quotidien-test', { remember: false });
    harness = await RouterTestingHarness.create();
    await harness.navigateByUrl('/mon-projet-de-vie');
    await settle();
  }
  beforeEach(() => sessionStorage.clear());

  it('montre les cinq étapes dans l’ordre, avec la phrase du serveur et un lien vers chacune', async () => {
    const life = lecture();
    await open(life);
    const etapes = [...dom().querySelectorAll<HTMLLIElement>('.mpv-etapes li')];
    expect(etapes.length).toBe(5);
    expect(etapes.map(li => li.querySelector('small')?.textContent?.trim())).toEqual(life.parcours.etapes.map(e => e.texte));
    expect(etapes.map(li => li.dataset['etat'])).toEqual(life.parcours.etapes.map(e => e.etat));
    expect(etapes.map(li => li.querySelector('a')?.getAttribute('href')?.split('?')[0])).toEqual([
      '/mon-projet-de-vie/budget', '/mon-projet-de-vie/mouvements', '/mon-projet-de-vie/projets', '/mon-projet-de-vie/cloture', '/mon-projet-de-vie/patrimoine',
    ]);
  });

  it('met en avant la prochaine étape choisie par le serveur et y mène depuis la barre d’outils', async () => {
    const life = lecture();
    life.parcours.prochaine = 'patrimoine';
    await open(life);
    const next = dom().querySelectorAll('.mpv-etapes li.is-next');
    expect(next.length).toBe(1);
    expect(next[0].querySelector('a')?.getAttribute('aria-current')).toBe('step');
    expect(next[0].querySelector('a')?.getAttribute('href')).toContain('/mon-projet-de-vie/patrimoine');
    const primary = dom().querySelector<HTMLAnchorElement>('[toolbarPrimary]');
    expect(primary?.getAttribute('href')).toContain('/mon-projet-de-vie/patrimoine');
  });

  it('dit où j’en suis : période, ID du cycle et dates ; puis les trois chiffres clés', async () => {
    const life = lecture();
    life.context.period = { ...life.context.period!, idCycle: 'NOV26_00001' };
    await open(life);
    const ou = dom().querySelector('.mpv-ou')!;
    expect(ou.textContent).toContain(life.cycle.period!.label);
    expect(ou.querySelector('.mpv-id')?.textContent?.trim()).toBe('NOV26_00001');
    expect(ou.querySelector('.mpv-dates')?.textContent?.trim()).toMatch(/^Du .+ au .+$/);
    const chiffres = [...dom().querySelectorAll('.mpv-chiffres-liste dt a')].map(a => a.getAttribute('href'));
    expect(chiffres).toEqual(['/mon-projet-de-vie/budget', '/mon-projet-de-vie/patrimoine', '/mon-projet-de-vie/objectif'].map(u => expect.stringContaining(u)));
  });

  it('liste les règlements à traiter et filtre ceux en retard', async () => {
    const life = lecture();
    await open(life);
    const lignes = () => dom().querySelectorAll('.astra-due-list li').length;
    expect(lignes()).toBe(life.dueSoon.lines.length);
    const filtres = dom().querySelectorAll<HTMLButtonElement>('.astra-due-filters button');
    if (filtres.length) {
      filtres[1].click();
      await settle();
      expect(lignes()).toBe(life.dueSoon.lines.filter(l => l.status === 'late').length);
    }
  });

  it('sans cycle configuré, invite à le configurer', async () => {
    const life = lecture();
    life.cycle = { ...life.cycle, period: null, days: null };
    await open(life);
    expect(dom().querySelector('.mpv-ou .astra-empty')).toBeTruthy();
    expect(dom().querySelector('.mpv-ou a[href*="cloture/reglages"]')).toBeTruthy();
  });
});
