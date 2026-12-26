import { TestBed } from '@angular/core/testing';
import { provideRouter } from '@angular/router';
import {
  type ApercuAbandonEnveloppe,
  type DescriptionDuMoteur,
  type DetailEnveloppe,
  type EnveloppeVue,
  FinancerAcces,
  type ReglesFinancement,
} from './financer-acces';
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

const REGLES: ReglesFinancement = {
  cibles: [{ targetType: 'coreProject', label: 'Projet' }],
  parametres: [{
    key: 'financement.etalementActif',
    label: 'Étalement multi-cycles',
    description: 'Étalement',
    type: 'boolean',
    valeurDefaut: false,
    choiceLabels: null,
    parApplication: [{ appId: 'famille', libelle: 'Budget Famille', valeur: true, surcharge: true }],
  }],
};

const ENVELOPPES: EnveloppeVue[] = [{
  id: 'env_1', targetType: 'coreProject', cible: 'Cuisine', status: 'active', statusLabel: 'Active',
  shared: false, amountCents: 300000, ceilingCents: 300000, engagedCents: 60000, paidCents: 60000, availableCents: 240000, state: 'ok',
}];

const DETAIL: DetailEnveloppe = {
  envelope: { id: 'env_1', targetType: 'coreProject', status: 'active', fundingSource: 'cycle', amountCents: 300000 },
  target: { title: 'Cuisine' },
  figures: { statusLabel: 'Active', ceilingCents: 300000, sharesCents: 80000, engagedCents: 60000, paidCents: 60000, availableCents: 220000, remainingCents: 240000 },
  sources: [{ id: 'src_1', source: 'cycle', allocatedCents: 300000, paidCents: 60000, remainingCents: 240000 }],
  overruns: [{ id: 'fno_1', status: 'pending', revision: 1, amountCents: 5000, statusLabel: 'En attente', reasonLabel: 'Règlement' }],
  requests: [],
  returns: [{ id: 'fnx_1', label: 'Revente', amountCents: 10000, active: true, triggered: false }],
};

const APERCU_ABANDON: ApercuAbandonEnveloppe = {
  envelopeId: 'env_1',
  status: 'active',
  statusLabel: 'Active',
  target: { title: 'Cuisine' },
  abandonPreview: {
    allocationBeforeCents: 300000,
    allocationAfterCents: 60000,
    releasedCents: 240000,
    cancelledOverrunCount: 1,
    cancelledRequestCount: 0,
    refusedPendingOverrunCount: 0,
    cancelledReturnCount: 1,
  },
};

describe('FinancerPage', () => {
  it('présente le moteur, les règles, les enveloppes, les sources, l’aperçu d’abandon et arbitre un dépassement en attente', async () => {
    const arbitrages: { id: string; decision: string; rev?: number }[] = [];
    const acces = {
      moteur: () => Promise.resolve(MOTEUR),
      regles: () => Promise.resolve(REGLES),
      enveloppes: () => Promise.resolve({ enveloppes: ENVELOPPES }),
      enveloppe: () => Promise.resolve(DETAIL),
      apercuAbandon: () => Promise.resolve(APERCU_ABANDON),
      arbitrerDepassement: (id: string, decision: 'approve' | 'refuse', rev?: number) => {
        arbitrages.push({ id, decision, rev });
        return Promise.resolve({
          overrun: { id, status: 'approved', statusLabel: 'Autorisé', revision: 2, amountCents: 5000 },
          request: null,
          notice: null,
        });
      },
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
    expect(html.querySelector('[data-regles-financement]')?.textContent).toContain('Étalement multi-cycles');
    expect(html.textContent).toContain('F_EXT_4_envelopes');
    expect(html.querySelector('[data-enveloppe="env_1"]')?.textContent).toContain('Cuisine');

    html.querySelector<HTMLButtonElement>('[data-enveloppe="env_1"] button')?.click();
    await fixture.whenStable();
    fixture.detectChanges();
    expect(html.querySelector('[data-enveloppe-detail="env_1"]')?.textContent).toContain('Revente');
    expect(html.querySelector('[data-sources-enveloppe]')?.textContent).toContain('cycle');

    html.querySelector<HTMLButtonElement>('[data-depassement="fno_1"] [data-arbitrer="approve"]')?.click();
    await fixture.whenStable();
    fixture.detectChanges();
    expect(arbitrages).toEqual([{ id: 'fno_1', decision: 'approve', rev: 1 }]);

    html.querySelector<HTMLButtonElement>('[data-simuler-abandon]')?.click();
    await fixture.whenStable();
    fixture.detectChanges();
    expect(html.querySelector('[data-apercu-abandon]')?.textContent).toContain('2');
  });

  it('affiche le message d’absence lorsqu’aucune enveloppe n’est ouverte', async () => {
    TestBed.configureTestingModule({
      imports: [FinancerPage],
      providers: [
        provideRouter([]),
        {
          provide: FinancerAcces,
          useValue: {
            moteur: () => Promise.resolve(MOTEUR),
            regles: () => Promise.resolve(REGLES),
            enveloppes: () => Promise.resolve({ enveloppes: [] }),
            enveloppe: () => Promise.resolve(DETAIL),
            apercuAbandon: () => Promise.resolve(APERCU_ABANDON),
          },
        },
      ],
    });
    const fixture = TestBed.createComponent(FinancerPage);
    fixture.detectChanges();
    await fixture.whenStable();
    fixture.detectChanges();

    const html = fixture.nativeElement as HTMLElement;
    expect(html.querySelector('[data-enveloppe="env_1"]')).toBeNull();
  });

  it('traduit les erreurs de lecture via le relais tampon sans bloquer l’écran', async () => {
    TestBed.configureTestingModule({
      imports: [FinancerPage],
      providers: [
        provideRouter([]),
        {
          provide: FinancerAcces,
          useValue: {
            moteur: () => Promise.reject(new Error('Service indisponible')),
            regles: () => Promise.resolve(REGLES),
            enveloppes: () => Promise.resolve({ enveloppes: [] }),
            enveloppe: () => Promise.resolve(DETAIL),
            apercuAbandon: () => Promise.resolve(APERCU_ABANDON),
          },
        },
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
