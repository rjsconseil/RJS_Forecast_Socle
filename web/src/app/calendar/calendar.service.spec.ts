import { TestBed } from '@angular/core/testing';
import { provideHttpClient } from '@angular/common/http';
import { HttpTestingController, provideHttpClientTesting } from '@angular/common/http/testing';
import { expectChub, flushChub } from '../chub/chub-testing';
import { SILENT_WRITE } from '../core/data-changes';
import { CalendarService } from './calendar.service';
import type { CalendarEvent } from './calendar.models';

describe('CalendarService (100 % CHUB)', () => {
  let service: CalendarService;
  let http: HttpTestingController;

  beforeEach(() => {
    TestBed.configureTestingModule({
      providers: [provideHttpClient(), provideHttpClientTesting()],
    });
    service = TestBed.inject(CalendarService);
    http = TestBed.inject(HttpTestingController);
  });

  afterEach(() => {
    http.verify();
  });

  it('lit la liste, un calendrier avec offre et un aperçu de configuration via CHUB', async () => {
    const pList = service.list();
    flushChub(expectChub(http, 'CHUB.CALENDRIER.LISTER'), []);
    expect(await pList).toEqual([]);

    const pRead = service.read('cal/1', '2026-11-01', '2026-11-30', ['a', 'b']);
    const rReq = expectChub(http, 'CHUB.CALENDRIER.LIRE');
    expect(rReq.request.body.entree).toEqual({ id: 'cal/1', from: '2026-11-01', to: '2026-11-30', offre: 'a,b' });
    flushChub(rReq, { id: 'cal/1', events: [] });
    expect(await pRead).toEqual({ id: 'cal/1', events: [] });

    const pPrev = service.preview({ sources: [] }, '2026-11-01', '2026-11-30');
    const prevReq = expectChub(http, 'CHUB.CALENDRIER.APERCU.SIMULER');
    expect(prevReq.request.context.get(SILENT_WRITE)).toBe(true);
    flushChub(prevReq, { events: [] });
    expect(await pPrev).toEqual({ events: [] });
  });

  it('enregistre les préférences et formats en écriture silencieuse via CHUB', async () => {
    const pPref = service.savePreferences('cal/1', { plugged: ['src1'] });
    const prefReq = expectChub(http, 'CHUB.CALENDRIER.PREFERENCES.MODIFIER');
    expect(prefReq.request.body.entree).toEqual({ id: 'cal/1', plugged: ['src1'] });
    expect(prefReq.request.context.get(SILENT_WRITE)).toBe(true);
    flushChub(prefReq, {});
    await pPref;

    const pFmt = service.saveFormats([{ id: 'f1', label: 'Compact', layout: 'compact', fields: ['title'], perCell: 2 } as never]);
    const fmtReq = expectChub(http, 'CHUB.CALENDRIER.FORMATS.MODIFIER');
    expect(fmtReq.request.context.get(SILENT_WRITE)).toBe(true);
    flushChub(fmtReq, {});
    await pFmt;
  });

  it('replanifie un repère avec sa révision via la demande CHUB résolue et refuse un repère non déplaçable', async () => {
    await expect(service.reschedule({ id: 'e0' } as unknown as CalendarEvent, '2026-11-15')).rejects.toThrow(/déplace pas/);

    const evt = {
      id: 'e1',
      revision: 4,
      reschedule: { method: 'PUT', url: '/api/tasks/t1', field: 'dueDate' },
    } as unknown as CalendarEvent;
    const pMove = service.reschedule(evt, '2026-11-15');
    const moveReq = expectChub(http, 'CHUB.NOYAU.TACHES.MODIFIER');
    expect(moveReq.request.body.entree).toEqual({ id: 't1', dueDate: '2026-11-15' });
    expect(moveReq.request.body.contexte).toEqual({ expectedRevision: 4 });
    flushChub(moveReq, { ok: true });
    expect(await pMove).toEqual({ ok: true });
  });

  it('convertit une erreur HTTP en ApiError', async () => {
    const p = service.list();
    expectChub(http, 'CHUB.CALENDRIER.LISTER').flush({ error: { code: 'CAL_ERR', message: 'Calendrier absent' } }, { status: 404, statusText: 'Not Found' });
    await expect(p).rejects.toMatchObject({ status: 404, body: { code: 'CAL_ERR', message: 'Calendrier absent' } });
  });
});
