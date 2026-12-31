import { TestBed } from '@angular/core/testing';
import { provideRouter } from '@angular/router';
import { vi } from 'vitest';
import { ChubClient } from '../chub/chub-client.service';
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
  envelope: { id: 'env_1', revision: 3, targetType: 'coreProject', status: 'active', fundingSource: 'cycle', amountCents: 300000 },
  target: { title: 'Cuisine' },
  figures: { statusLabel: 'Active', ceilingCents: 300000, sharesCents: 80000, engagedCents: 60000, paidCents: 60000, availableCents: 220000, remainingCents: 240000 },
  sources: [{ id: 'src_1', source: 'cycle', allocatedCents: 300000, paidCents: 60000, remainingCents: 240000 }],
  overruns: [
    { id: 'fno_1', status: 'pending', revision: 1, amountCents: 5000, statusLabel: 'En attente', reasonLabel: 'Règlement' },
    { id: 'fno_2', status: 'approved', revision: 2, amountCents: 3000, statusLabel: 'Autorisé', reasonLabel: 'Complément' },
  ],
  requests: [{ id: 'fnr_1', status: 'pending', revision: 1, requesterId: 'lot-1', amountCents: 2000, statusLabel: 'En attente' }],
  returns: [{ id: 'fnx_1', revision: 1, label: 'Revente', amountCents: 10000, active: true, triggered: false }],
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
  it('présente le moteur, les règles, les enveloppes, les sources, l’aperçu d’abandon et exécute tous les gestes opérationnels', async () => {
    const arbitrages: { id: string; decision: string; rev?: number }[] = [];
    const appels: string[] = [];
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
      facturerDepassements: (envId?: string) => {
        appels.push(`facturer:${envId}`);
        return Promise.resolve({ billedIds: [], envelopeIds: envId ? [envId] : [] });
      },
      arbitrerDemande: (id: string, decision: 'approve' | 'refuse', rev?: number, envRev?: number) => {
        appels.push(`demande:${id}:${decision}:${rev}:${envRev}`);
        return Promise.resolve({ request: { id, status: 'approved', statusLabel: 'Autorisée', revision: 2, amountCents: 2000 }, overrun: null });
      },
      declencherRetour: (id: string, rev?: number) => {
        appels.push(`retour:${id}:${rev}`);
        return Promise.resolve({ returnItem: { id, triggered: true, revision: 2 }, effects: [] });
      },
      libererEnveloppe: (id: string, rev?: number) => {
        appels.push(`liberer:${id}:${rev}`);
        return Promise.resolve({ envelope: { id, status: 'released', revision: 4 } });
      },
      reprendreEnveloppe: (id: string, rev?: number) => {
        appels.push(`reprendre:${id}:${rev}`);
        return Promise.resolve({ envelope: { id, status: 'active', revision: 5 } });
      },
      cloturerEnveloppe: (id: string, rev?: number) => {
        appels.push(`cloturer:${id}:${rev}`);
        return Promise.resolve({ envelope: { id, status: 'closed', revision: 6 } });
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

    html.querySelector<HTMLButtonElement>('[data-facturer-depassements]')?.click();
    await fixture.whenStable();
    html.querySelector<HTMLButtonElement>('[data-demande="fnr_1"] [data-arbitrer-demande="approve"]')?.click();
    await fixture.whenStable();
    html.querySelector<HTMLButtonElement>('[data-retour="fnx_1"] [data-declencher-retour]')?.click();
    await fixture.whenStable();
    html.querySelector<HTMLButtonElement>('[data-enveloppe-action="liberer"]')?.click();
    await fixture.whenStable();
    // Une clôture est définitive : le premier clic demande confirmation, le second clôture.
    html.querySelector<HTMLButtonElement>('[data-enveloppe-action="cloturer"]')?.click();
    await fixture.whenStable();
    fixture.detectChanges();
    expect(appels).not.toContain('cloturer:env_1:3');
    expect(html.querySelector('[data-enveloppe-action="cloturer"]')?.textContent).toContain('Confirmer');
    html.querySelector<HTMLButtonElement>('[data-enveloppe-action="cloturer"]')?.click();
    await fixture.whenStable();
    expect(appels).toEqual([
      'facturer:env_1',
      'demande:fnr_1:approve:1:3',
      'retour:fnx_1:1',
      'liberer:env_1:3',
      'cloturer:env_1:3',
    ]);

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

  it('reprend une enveloppe libérée et relaie toutes les demandes CHUB via FinancerAcces', async () => {
    const chub = {
      lireDonnees: vi.fn(async () => ({})),
      apercevoirDonnees: vi.fn(async () => ({})),
      executerDonnees: vi.fn(async () => ({})),
    };
    TestBed.configureTestingModule({
      providers: [{ provide: ChubClient, useValue: chub }],
    });
    const acces = TestBed.inject(FinancerAcces);
    await acces.moteur();
    await acces.regles();
    await acces.enveloppes();
    await acces.enveloppe('env_1');
    await acces.apercuAbandon('env_1');
    await acces.arbitrerDepassement('fno_1', 'approve', 1);
    await acces.facturerDepassements('env_1');
    await acces.arbitrerDemande('fnr_1', 'approve', 1, 3);
    await acces.declencherRetour('fnx_1', 1);
    await acces.libererEnveloppe('env_1', 3);
    await acces.reprendreEnveloppe('env_1', 4);
    await acces.cloturerEnveloppe('env_1', 5);
    expect(chub.lireDonnees).toHaveBeenCalledTimes(4);
    expect(chub.apercevoirDonnees).toHaveBeenCalledTimes(1);
    expect(chub.executerDonnees).toHaveBeenCalledTimes(7);

    TestBed.resetTestingModule();
    let reprise = 0;
    TestBed.configureTestingModule({
      imports: [FinancerPage],
      providers: [
        provideRouter([]),
        {
          provide: FinancerAcces,
          useValue: {
            moteur: () => Promise.resolve(MOTEUR),
            regles: () => Promise.resolve(REGLES),
            enveloppes: () => Promise.resolve({ enveloppes: ENVELOPPES }),
            enveloppe: () => Promise.resolve({ ...DETAIL, envelope: { ...DETAIL.envelope, status: 'released' } }),
            apercuAbandon: () => Promise.resolve(APERCU_ABANDON),
            reprendreEnveloppe: () => { reprise += 1; return Promise.resolve({ envelope: { id: 'env_1', status: 'active', revision: 4 } }); },
          },
        },
      ],
    });
    const fixture = TestBed.createComponent(FinancerPage);
    fixture.detectChanges();
    await fixture.whenStable();
    fixture.detectChanges();
    (fixture.nativeElement as HTMLElement).querySelector<HTMLButtonElement>('[data-enveloppe="env_1"] button')?.click();
    await fixture.whenStable();
    fixture.detectChanges();
    (fixture.nativeElement as HTMLElement).querySelector<HTMLButtonElement>('[data-enveloppe-action="reprendre"]')?.click();
    await fixture.whenStable();
    expect(reprise).toBe(1);
  });
});
