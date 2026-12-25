import { TestBed } from '@angular/core/testing';
import { provideRouter } from '@angular/router';
import { type DescriptionDuMoteur, type DetailEnveloppe, type EnveloppeVue, FinancerAcces } from './financer-acces';
import { FinancerPage } from './financer.page';

const MOTEUR: DescriptionDuMoteur = {
  version: '1.0.0',
  parts: [
    { id: 'general', label: 'Moteur de Financement général', purpose: 'Fonctions de base, sans enveloppes.' },
    { id: 'forecast', label: 'Moteur de Financement orienté Forecast', purpose: 'Enveloppes et cycle de vie.' },
  ],
  organs: [
    {
      code: 'F1', id: 'registry', part: 'general', label: 'Registre', purpose: 'Assemble les organes.',
      pistons: { stages: [], sockets: [{ name: 'F_EXT_T_error', plugged: true }], guards: [], hooks: [], levers: [] },
    },
    {
      code: 'F7', id: 'envelopes', part: 'forecast', label: 'Enveloppes', purpose: 'Ouvre et mesure les enveloppes.',
      pistons: {
        stages: ['F_EXT_0_links', 'F_EXT_4_envelopes'],
        sockets: [{ name: 'F_EXT_C_targets', plugged: true }],
        guards: [], hooks: [],
        levers: [{ name: 'F_EXT_L_listEnvelopes', method: 'GET', path: '/envelopes', label: 'Lister les enveloppes' }],
      },
    },
  ],
};

const ENVELOPPES: EnveloppeVue[] = [{
  id: 'env_1', targetType: 'coreProject', cible: 'Cuisine', status: 'active', statusLabel: 'Active',
  shared: false, amountCents: 300000, ceilingCents: 300000, engagedCents: 60000, paidCents: 60000, availableCents: 240000, state: 'ok',
}];

const DETAIL: DetailEnveloppe = {
  envelope: { id: 'env_1', targetType: 'coreProject', status: 'active', fundingSource: 'cycle', amountCents: 300000 },
  target: { title: 'Cuisine' },
  figures: { statusLabel: 'Active', ceilingCents: 300000, sharesCents: 80000, engagedCents: 60000, paidCents: 60000, availableCents: 220000, remainingCents: 240000 },
  overruns: [{ id: 'fno_1', amountCents: 5000, statusLabel: 'Accordé', reasonLabel: 'Règlement' }],
  requests: [],
  returns: [{ id: 'fnx_1', label: 'Revente', amountCents: 10000, active: true, triggered: false }],
};

describe('FinancerPage', () => {
  it('présente les deux parties du moteur, ses organes, les enveloppes et le détail choisi', async () => {
    const acces = {
      moteur: () => Promise.resolve(MOTEUR),
      enveloppes: () => Promise.resolve({ enveloppes: ENVELOPPES }),
      enveloppe: () => Promise.resolve(DETAIL),
    };
    TestBed.configureTestingModule({
      imports: [FinancerPage],
      providers: [provideRouter([]), { provide: FinancerAcces, useValue: acces }],
    });
    const fixture = TestBed.createComponent(FinancerPage);
    fixture.detectChanges();
    await fixture.whenStable();
    fixture.detectChanges();

    const html = fixture.nativeElement as HTMLElement;
    expect(html.querySelector('[data-partie="general"]')?.textContent).toContain('F1 · Registre');
    expect(html.querySelector('[data-partie="forecast"]')?.textContent).toContain('F7 · Enveloppes');
    expect(html.textContent).toContain('F_EXT_4_envelopes');
    expect(html.textContent).toContain('GET /envelopes');
    expect(html.querySelector('[data-enveloppe="env_1"]')?.textContent).toContain('Cuisine');

    html.querySelector<HTMLButtonElement>('[data-enveloppe="env_1"] button')?.click();
    await fixture.whenStable();
    fixture.detectChanges();
    expect(html.querySelector('[data-enveloppe-detail="env_1"]')?.textContent).toContain('Revente');
  });

  it('affiche le message d’absence lorsqu’aucune enveloppe n’est ouverte', async () => {
    TestBed.configureTestingModule({
      imports: [FinancerPage],
      providers: [
        provideRouter([]),
        { provide: FinancerAcces, useValue: { moteur: () => Promise.resolve(MOTEUR), enveloppes: () => Promise.resolve({ enveloppes: [] }), enveloppe: () => Promise.resolve(DETAIL) } },
      ],
    });
    const fixture = TestBed.createComponent(FinancerPage);
    fixture.detectChanges();
    await fixture.whenStable();
    fixture.detectChanges();

    const html = fixture.nativeElement as HTMLElement;
    expect(html.querySelectorAll('tbody tr').length).toBe(0);
    expect(html.querySelector('[data-enveloppe="env_1"]')).toBeNull();
  });

  it('traduit les erreurs de lecture via le relais tampon sans bloquer l’écran', async () => {
    TestBed.configureTestingModule({
      imports: [FinancerPage],
      providers: [
        provideRouter([]),
        { provide: FinancerAcces, useValue: { moteur: () => Promise.reject(new Error('Service indisponible')), enveloppes: () => Promise.resolve({ enveloppes: [] }), enveloppe: () => Promise.resolve(DETAIL) } },
      ],
    });
    const fixture = TestBed.createComponent(FinancerPage);
    fixture.detectChanges();
    await fixture.whenStable();
    fixture.detectChanges();

    const html = fixture.nativeElement as HTMLElement;
    expect(html.querySelector('.fin-erreur')?.textContent).toBeTruthy();
  });
});
