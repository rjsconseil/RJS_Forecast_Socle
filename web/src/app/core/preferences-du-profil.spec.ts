import { TestBed } from '@angular/core/testing';
import { provideHttpClient } from '@angular/common/http';
import { HttpTestingController, provideHttpClientTesting } from '@angular/common/http/testing';
import { PreferenceDuProfil, PreferencesDuProfil } from './preferences-du-profil';
import { applyFormats, currentFormats, FORMATS_ORIGINE } from './format';

const pct = (over: Partial<PreferenceDuProfil> = {}): PreferenceDuProfil => ({
  key: 'format.pourcentage.decimales', label: 'Pourcentages : décimales au plus', description: null, group: 'Formats des chiffres', type: 'integer',
  choix: [0, 1, 2].map((n) => ({ value: n, label: String(n) })), value: 1, valeurDuSite: 1, propre: false, revision: 0, updatedAt: null, ...over,
});
const flush = () => new Promise((r) => setTimeout(r));

describe('Mes préférences (paramètres par profil)', () => {
  afterEach(() => applyFormats(null));

  it('propose la valeur du site ou un choix propre au profil, puis relit les formats du site', async () => {
    TestBed.configureTestingModule({ providers: [provideHttpClient(), provideHttpClientTesting()] });
    const http = TestBed.inject(HttpTestingController);
    const fixture = TestBed.createComponent(PreferencesDuProfil);
    fixture.detectChanges();
    http.expectOne('/api/reglages/preferences').flush({ preferences: [pct(), { ...pct({ key: 'autre', choix: null }) }] });
    await flush();
    fixture.detectChanges();
    const select = fixture.nativeElement.querySelector('select') as HTMLSelectElement;
    expect(fixture.nativeElement.querySelectorAll('select').length).toBe(1);
    expect(select.options[0].textContent).toContain('Valeur du site · 1');

    select.value = '2';
    select.dispatchEvent(new Event('change'));
    const put = http.expectOne('/api/reglages/preferences/format.pourcentage.decimales');
    expect(put.request.body).toEqual({ value: 2, expectedRevision: 0 });
    put.flush({ preference: pct({ value: 2, propre: true, revision: 1, choix: null }) });
    await flush();
    http.expectOne('/api/reglages/formats').flush({ formats: { ...FORMATS_ORIGINE, pourcentageDecimales: 2 }, parameters: [] });
    await flush();
    fixture.detectChanges();
    expect(currentFormats().pourcentageDecimales).toBe(2);
    expect(fixture.nativeElement.textContent).toContain('réglé pour votre profil');

    select.value = '';
    select.dispatchEvent(new Event('change'));
    const reset = http.expectOne('/api/reglages/preferences/format.pourcentage.decimales');
    expect(reset.request.body).toEqual({ value: null, expectedRevision: 1 });
    reset.flush({ preference: pct() });
    await flush();
    http.expectOne('/api/reglages/formats').flush({ formats: { ...FORMATS_ORIGINE, pourcentageDecimales: 1 }, parameters: [] });
    await flush();
    fixture.detectChanges();
    expect(fixture.nativeElement.textContent).toContain('suit de nouveau la valeur du site');
    http.verify();
  });
});
