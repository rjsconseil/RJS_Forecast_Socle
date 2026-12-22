import { TestBed } from '@angular/core/testing';
import { provideHttpClient } from '@angular/common/http';
import { HttpTestingController, provideHttpClientTesting } from '@angular/common/http/testing';
import { expectChub, flushChub } from '../chub/chub-testing';
import { PreferenceDuProfil, PreferencesDuProfil } from './preferences-du-profil';
import { applyFormats, currentFormats, FORMATS_ORIGINE } from './format';

const pct = (over: Partial<PreferenceDuProfil> = {}): PreferenceDuProfil => ({
  key: 'format.pourcentage.decimales', label: 'Pourcentages : décimales au plus', description: null, group: 'Formats des chiffres', type: 'integer',
  choix: [0, 1, 2].map((n) => ({ value: n, label: String(n) })), value: 1, valeurDuSite: 1, propre: false, revision: 0, updatedAt: null, ...over,
});
const changement = (over = {}) => ({
  key: 'format.pourcentage.decimales', label: 'Pourcentages : décimales au plus', revision: 1, at: '2026-12-04T06:00:00.000Z', note: null, valueLabel: '2', previousLabel: 'Valeur du site', ...over,
});
const flush = () => new Promise((r) => setTimeout(r));

describe('Mes préférences (paramètres par profil)', () => {
  afterEach(() => applyFormats(null));

  it('propose la valeur du site ou un choix propre au profil, puis relit les formats du site', async () => {
    TestBed.configureTestingModule({ providers: [provideHttpClient(), provideHttpClientTesting()] });
    const http = TestBed.inject(HttpTestingController);
    const fixture = TestBed.createComponent(PreferencesDuProfil);
    fixture.detectChanges();
    flushChub(expectChub(http, 'CHUB.REGLAGES.PREFERENCES.LIRE'), { preferences: [pct(), { ...pct({ key: 'autre', choix: null }) }] });
    await flush();
    flushChub(expectChub(http, 'CHUB.REGLAGES.PREFERENCES.JOURNAL.LIRE'), { entries: [] });
    await flush();
    fixture.detectChanges();
    const select = fixture.nativeElement.querySelector('select') as HTMLSelectElement;
    expect(fixture.nativeElement.querySelectorAll('select').length).toBe(1);
    expect(select.options[0].textContent).toContain('Valeur du site · 1');

    select.value = '2';
    select.dispatchEvent(new Event('change'));
    const put = expectChub(http, 'CHUB.REGLAGES.PREFERENCES.MODIFIER');
    expect(put.request.body.entree).toEqual({ key: 'format.pourcentage.decimales', value: 2 });
    expect(put.request.body.contexte).toEqual({ expectedRevision: 0 });
    flushChub(put, { preference: pct({ value: 2, propre: true, revision: 1, choix: null }) });
    await flush();
    flushChub(expectChub(http, 'CHUB.REGLAGES.FORMATS.LIRE'), { formats: { ...FORMATS_ORIGINE, pourcentageDecimales: 2 }, parameters: [] });
    flushChub(expectChub(http, 'CHUB.REGLAGES.APPARENCE.LIRE'), { style: 'classic', accueil: 'accueil' });
    await flush();
    flushChub(expectChub(http, 'CHUB.REGLAGES.PREFERENCES.JOURNAL.LIRE'), { entries: [changement()] });
    await flush();
    fixture.detectChanges();
    expect(currentFormats().pourcentageDecimales).toBe(2);
    expect(fixture.nativeElement.textContent).toContain('réglé pour votre profil');

    select.value = '';
    select.dispatchEvent(new Event('change'));
    const reset = expectChub(http, 'CHUB.REGLAGES.PREFERENCES.MODIFIER');
    expect(reset.request.body.entree).toEqual({ key: 'format.pourcentage.decimales', value: null });
    expect(reset.request.body.contexte).toEqual({ expectedRevision: 1 });
    flushChub(reset, { preference: pct() });
    await flush();
    flushChub(expectChub(http, 'CHUB.REGLAGES.FORMATS.LIRE'), { formats: { ...FORMATS_ORIGINE, pourcentageDecimales: 1 }, parameters: [] });
    flushChub(expectChub(http, 'CHUB.REGLAGES.APPARENCE.LIRE'), { style: 'classic', accueil: 'accueil' });
    await flush();
    flushChub(expectChub(http, 'CHUB.REGLAGES.PREFERENCES.JOURNAL.LIRE'), { entries: [changement({ revision: 2, previousLabel: '2', valueLabel: 'Valeur du site' }), changement()] });
    await flush();
    fixture.detectChanges();
    expect(fixture.nativeElement.textContent).toContain('suit de nouveau la valeur du site');
    expect(fixture.nativeElement.textContent).toContain('Journal de mes préférences (2)');

    // Revenir à l'état juste après le premier changement.
    const retour = fixture.nativeElement.querySelectorAll('.prefs-back')[1] as HTMLButtonElement;
    retour.click();
    const post = expectChub(http, 'CHUB.REGLAGES.PREFERENCES.RESTAURER');
    expect(post.request.body.entree).toEqual({ at: '2026-12-04T06:00:00.000Z' });
    flushChub(post, { restored: ['format.pourcentage.decimales'] });
    await flush();
    flushChub(expectChub(http, 'CHUB.REGLAGES.PREFERENCES.LIRE'), { preferences: [pct({ value: 2, propre: true, revision: 3 })] });
    await flush();
    flushChub(expectChub(http, 'CHUB.REGLAGES.PREFERENCES.JOURNAL.LIRE'), { entries: [] });
    await flush();
    flushChub(expectChub(http, 'CHUB.REGLAGES.FORMATS.LIRE'), { formats: { ...FORMATS_ORIGINE, pourcentageDecimales: 2 }, parameters: [] });
    flushChub(expectChub(http, 'CHUB.REGLAGES.APPARENCE.LIRE'), { style: 'classic', accueil: 'accueil' });
    await flush();
    fixture.detectChanges();
    expect(fixture.nativeElement.textContent).toContain('Préférences remises comme après');
    http.verify();
  });
});
