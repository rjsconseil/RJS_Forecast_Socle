import { TestBed } from '@angular/core/testing';
import { HttpTestingController, provideHttpClientTesting } from '@angular/common/http/testing';
import { provideHttpClient, HttpErrorResponse } from '@angular/common/http';
import { expectTypeOf } from 'vitest';
import { expectChub } from '../../chub/chub-testing';
import type { ApiErrorBody, ApiErrorEnvelope } from '../../../../../shared/api/contracts.mjs';
import { toApiError } from '../../core/api.service';
import { MpvAcces, TamponRafraichissement, TamponContextePage } from './index';
import * as cadre from '../../platform/cadre';

describe('Connecteur BPM · contrat partagé', () => {
  it('accepte les erreurs du serveur et conserve le détail de la révision', () => {
    type Corps = ReturnType<typeof toApiError>['body'];
    expectTypeOf<Corps>().toExtend<ApiErrorBody>();
    expectTypeOf<ApiErrorEnvelope['error']>().toExtend<Corps>();
    const payload: ApiErrorEnvelope = {
      error: { code: 'STALE_VERSION', action: null, message: 'Révision', details: { current: 4 } },
    };
    const error = toApiError(new HttpErrorResponse({ status: 409, error: payload }));
    expect(error.body).toEqual(payload.error);
    expect(error.isConflict).toBe(true);
  });

  it('transmet la période via CHUB et convertit une erreur HTTP reçue par le connecteur', async () => {
    TestBed.configureTestingModule({ providers: [provideHttpClient(), provideHttpClientTesting()] });
    const http = TestBed.inject(HttpTestingController);
    const lecture = TestBed.inject(MpvAcces).summary('2026-11');
    const req = expectChub(http, 'CHUB.PILOTAGE.SYNTHESE.LIRE');
    expect(req.request.body.entree).toEqual({ period: '2026-11' });
    const payload: ApiErrorEnvelope = {
      error: { code: 'INVALID_PERIOD', action: null, message: 'Période invalide' },
    };
    req.flush(payload, { status: 400, statusText: 'Bad Request' });
    await expect(lecture).rejects.toMatchObject({ status: 400, body: payload.error });
    http.verify();
  });

  it('partage le contexte et les notifications avec les applications autonomes', () => {
    expect(cadre.TamponContextePage).toBe(TamponContextePage);
    expect(cadre.TamponRafraichissement).toBe(TamponRafraichissement);
  });
});
