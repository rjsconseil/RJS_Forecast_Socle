import { provideHttpClient } from '@angular/common/http';
import { HttpTestingController, provideHttpClientTesting } from '@angular/common/http/testing';
import { TestBed } from '@angular/core/testing';
import { expectChub, flushChub } from '../../../chub/chub-testing';
import { MpvAcces } from './mpv-acces';

describe('MpvAcces (Zone Tampon CHUB)', () => {
  let acces: MpvAcces;
  let http: HttpTestingController;

  beforeEach(() => {
    TestBed.configureTestingModule({
      providers: [provideHttpClient(), provideHttpClientTesting()],
    });
    acces = TestBed.inject(MpvAcces);
    http = TestBed.inject(HttpTestingController);
  });

  afterEach(() => {
    http.verify();
  });

  it('route toutes les lectures principales via les codes CHUB exacts', async () => {
    const appels: [Promise<unknown>, string][] = [
      [acces.summary('2026-12'), 'CHUB.PILOTAGE.SYNTHESE.LIRE'],
      [acces.register({ period: '2026-12' }), 'CHUB.MOUVEMENTS.REGISTRE.LIRE'],
      [acces.projectFlows({ source: 'cycle', period: '2026-12' }), 'CHUB.MOUVEMENTS.FLUX_PROJETS.LIRE'],
      [acces.reglementsParCycle(6), 'CHUB.MOUVEMENTS.REGLEMENTS_PAR_CYCLE.LIRE'],
      [acces.financialOutlook(3), 'CHUB.PILOTAGE.PERSPECTIVE_TRESORERIE.LIRE'],
      [acces.line('op_1', '2026-12'), 'CHUB.MOUVEMENTS.LIGNE.DETAIL'],
      [acces.centers({ period: '2026-12', all: true }), 'CHUB.POSTES.SYNTHESE.LIRE'],
      [acces.center('std:alimentation', '2026-12'), 'CHUB.POSTES.DETAIL.LIRE'],
      [acces.history({ limit: 12 }), 'CHUB.MOUVEMENTS.HISTORIQUE.LIRE'],
      [acces.impact('2026-12'), 'CHUB.PILOTAGE.IMPACT_BUDGETS.LIRE'],
      [acces.budgetType(), 'CHUB.BUDGET.TYPE.LIRE'],
      [acces.due(), 'CHUB.MOUVEMENTS.ECHEANCES_DUES.LIRE'],
      [acces.directives('2026-12'), 'CHUB.PILOTAGE.DIRECTIVES.LIRE'],
      [acces.lifeManagement('2026-12'), 'CHUB.PILOTAGE.GESTION_VIE.LIRE'],
      [acces.projection({ horizon: 10 }), 'CHUB.PROJECTION.CALCULER'],
      [acces.goals(), 'CHUB.OBJECTIFS.LISTER'],
      [acces.setupProfile(), 'CHUB.DEMARRAGE.PROFIL.LIRE'],
      [acces.costCenters(), 'CHUB.POSTES.CATALOGUE.LIRE'],
      [acces.previewCaps({ amount: 50 }), 'CHUB.PLAFONDS.APERCU.SIMULER'],
      [acces.previewEntry({ amount: 50 }), 'CHUB.MOUVEMENTS.APERCU.SIMULER'],
    ];

    for (const [, code] of appels) {
      flushChub(expectChub(http, code), {});
    }
    await Promise.all(appels.map(([p]) => p));
  });

  it('sépare entree et contexte sur les écritures idempotentes CHUB', async () => {
    const p = acces.createEntry({
      direction: 'charge',
      label: 'Test',
      amount: 42,
      date: '2026-12-10',
      costCenterRef: 'std:alimentation',
      cadence: 'once',
      requestKey: 'rk-mpv-acces-1',
    });
    const req = expectChub(http, 'CHUB.ENTREE.CREER');
    expect(req.request.body.contexte.requestKey).toBe('rk-mpv-acces-1');
    expect(req.request.body.entree.requestKey).toBeUndefined();
    flushChub(req, { replayed: false });
    await p;
  });
});
