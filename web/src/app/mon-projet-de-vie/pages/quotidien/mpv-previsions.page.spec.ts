import { TestBed } from '@angular/core/testing';
import { provideRouter } from '@angular/router';
import { RouterTestingHarness } from '@angular/router/testing';
import { Api, RecetteContext } from '../../../core/api.service';
import { BpmApi } from '../../../platform/connexion';
import { MpvPrevisionsPage } from './mpv-previsions.page';

const signalMeteo = (key: string, health: string, healthLabel: string) =>
  ({ key, label: key, figure: '1 retard', text: 'À régler.', action: 'Régler', target: 'payments', link: '/', health, healthLabel });
const meteo = {
  overall: { key: 'orage', symbol: '⛈', label: 'Orageux' },
  sections: [{ key: 'projet-de-vie', label: 'Mon projet de vie', weather: { key: 'nuages', symbol: '☁', label: 'Nuageux' }, signals: [
    signalMeteo('Cycle', 'watch', 'À surveiller'), signalMeteo('Plafonds', 'ok', 'En règle'), signalMeteo('Échéances', 'alert', 'En alerte'),
  ] }],
};
const cycle = {
  period: { key: '2026-12', label: 'Décembre 2026' }, expectedCents: 20500, stockAfterCents: 1557000, actualCents: 68500,
  lifeIncomeCents: 0, lifeChargeCents: 48000, projectIncomeCents: 0, projectChargeCents: 0, projects: [], wealthIncomeCents: 0, wealthChargeCents: 0,
};
const tresorerie = { reason: null, waiting: [], waitingCents: 0, cycles: [cycle], stockCents: 1536500, pending: [{ awaitingEnvelope: true }, { awaitingEnvelope: false }] };
const directives = { items: [
  { key: 'savings', label: 'Épargne nécessaire', valueCents: null, reason: 'Aucun objectif', assumptions: [] },
  { key: 'cap', label: 'Plafond de dépenses', valueCents: 840000, reason: null, assumptions: ['Somme des plafonds'] },
] };

describe('Mon projet de vie · Météo et prévisions', () => {
  let harness: RouterTestingHarness;
  const api = { meteo: vi.fn(), financialOutlook: vi.fn(), directives: vi.fn() };
  const dom = () => harness.routeNativeElement!;
  const texte = (sel: string) => dom().querySelector(sel)?.textContent?.replace(/\s+/g, ' ').trim() ?? '';
  async function settle() { harness.detectChanges(); await harness.fixture.whenStable(); harness.detectChanges(); }

  beforeEach(async () => {
    api.meteo.mockReset().mockResolvedValue(meteo);
    api.financialOutlook.mockReset().mockResolvedValue(tresorerie);
    api.directives.mockReset().mockResolvedValue(directives);
    TestBed.configureTestingModule({ providers: [
      provideRouter([{ path: 'mon-projet-de-vie/previsions', component: MpvPrevisionsPage }, { path: '**', children: [] }]),
      { provide: Api, useValue: {} }, { provide: BpmApi, useValue: api },
    ] });
    TestBed.inject(RecetteContext).select('previsions-test', { remember: false });
    harness = await RouterTestingHarness.create();
  });
  async function open() { await harness.navigateByUrl('/mon-projet-de-vie/previsions'); await settle(); }

  it('met les alertes en premier et replie ce qui est en règle', async () => {
    await open();
    expect([...dom().querySelectorAll('.mpv-signaux li strong')].map(e => e.textContent)).toEqual(['Échéances', 'Cycle']);
    expect(texte('.mpv-meteo')).toContain('2 signaux à regarder');
    expect(texte('.mpv-repli summary')).toBe('1 signal en règle');
  });

  it('montre le résultat et le patrimoine de chaque cycle, et relit la prévision à un autre horizon', async () => {
    await open();
    expect(texte('.mpv-cycles summary')).toMatch(/Décembre 2026.*205,00.*15.570,00/);
    expect(dom().textContent).toContain('1 dépense de projet attend son enveloppe');
    const horizon = dom().querySelector('select')!;
    horizon.value = '12';
    horizon.dispatchEvent(new Event('change'));
    await settle();
    expect(api.financialOutlook).toHaveBeenLastCalledWith(12);
  });

  it('dit pourquoi une directive n’a pas de montant', async () => {
    await open();
    expect([...dom().querySelectorAll('.mpv-directives li')].map(li => li.lastElementChild?.textContent?.trim().replace(/\s/g, ' '))).toEqual(['Aucun objectif', '8 400,00 €']);
  });

  it('garde les autres blocs quand une lecture échoue', async () => {
    api.meteo.mockRejectedValue(new Error('hors service'));
    await open();
    expect(dom().querySelector('.mpv-meteo')).toBeNull();
    expect(dom().querySelectorAll('.mpv-directives li').length).toBe(2);
  });
});
