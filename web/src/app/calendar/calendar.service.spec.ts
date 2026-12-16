import { TestBed } from '@angular/core/testing';
import { provideHttpClient } from '@angular/common/http';
import { HttpTestingController, provideHttpClientTesting } from '@angular/common/http/testing';
import { SILENT_WRITE } from '../core/data-changes';
import { CalendarService } from './calendar.service';
import type { CalendarEvent } from './calendar.models';

describe('CalendarService', () => {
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

  it('lit la liste, un calendrier avec offre et un aperçu de configuration', async () => {
    const pList = service.list();
    http.expectOne('/api/calendar').flush([]);
    expect(await pList).toEqual([]);

    const pRead = service.read('cal/1', '2026-11-01', '2026-11-30', ['a', 'b']);
    const rReq = http.expectOne('/api/calendar/cal%2F1?from=2026-11-01&to=2026-11-30&offre=a,b');
    expect(rReq.request.method).toBe('GET');
    rReq.flush({ id: 'cal/1', events: [] });
    expect(await pRead).toEqual({ id: 'cal/1', events: [] });

    const pPrev = service.preview({ sources: [] }, '2026-11-01', '2026-11-30');
    const prevReq = http.expectOne('/api/calendar/preview');
    expect(prevReq.request.method).toBe('POST');
    prevReq.flush({ events: [] });
    expect(await pPrev).toEqual({ events: [] });
  });

  it('enregistre les préférences et formats en écriture silencieuse', async () => {
    const pPref = service.savePreferences('cal/1', { plugged: ['src1'] });
    const prefReq = http.expectOne('/api/calendar/cal%2F1/preferences');
    expect(prefReq.request.method).toBe('PUT');
    expect(prefReq.request.context.get(SILENT_WRITE)).toBe(true);
    prefReq.flush({});
    await pPref;

    const pFmt = service.saveFormats([{ id: 'f1', label: 'Compact', layout: 'compact', fields: ['title'], perCell: 2 } as never]);
    const fmtReq = http.expectOne('/api/calendar/formats');
    expect(fmtReq.request.method).toBe('PUT');
    expect(fmtReq.request.context.get(SILENT_WRITE)).toBe(true);
    fmtReq.flush({});
    await pFmt;
  });

  it('replanifie un repère avec sa révision et refuse un repère non déplaçable', async () => {
    await expect(service.reschedule({ id: 'e0' } as unknown as CalendarEvent, '2026-11-15')).rejects.toThrow(/déplace pas/);

    const evt = {
      id: 'e1',
      revision: 4,
      reschedule: { method: 'PUT', url: '/api/tasks/t1', field: 'dueDate' },
    } as unknown as CalendarEvent;
    const pMove = service.reschedule(evt, '2026-11-15');
    const moveReq = http.expectOne('/api/tasks/t1');
    expect(moveReq.request.method).toBe('PUT');
    expect(moveReq.request.body).toEqual({ dueDate: '2026-11-15', expectedRevision: 4 });
    moveReq.flush({ ok: true });
    expect(await pMove).toEqual({ ok: true });
  });

  it('convertit une erreur HTTP en ApiError', async () => {
    const p = service.list();
    http.expectOne('/api/calendar').flush({ error: { code: 'CAL_ERR', message: 'Calendrier absent' } }, { status: 404, statusText: 'Not Found' });
    await expect(p).rejects.toMatchObject({ status: 404, body: { code: 'CAL_ERR', message: 'Calendrier absent' } });
  });
});
