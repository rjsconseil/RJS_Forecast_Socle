import { TestBed } from '@angular/core/testing';
import { Api } from '../../core/api.service';
import { FORMATS_ORIGINE } from '../../core/format';
import { NumberFormatsService } from '../../core/number-formats';
import { exemples, FormatsSettings } from './formats';
import { REGLAGE_DU_SITE_ONGLETS } from '../../platform/reglage-du-site';

const rows = [
  { key: 'format.pourcentage.decimales', field: 'pourcentageDecimales', label: 'Pourcentages', description: 'd', value: 1, defaultValue: 1, revision: 0, origin: 'défaut du code' },
  { key: 'format.separateur.decimal', field: 'separateurDecimal', label: 'Séparateur', description: 'd', value: ',', defaultValue: ',', revision: 2, origin: 'administration' },
];

describe('onglet Formats', () => {
  it('rend l’aperçu avec les formats donnés sans toucher aux formats en place', () => {
    const e = exemples({ ...FORMATS_ORIGINE, pourcentageDecimales: 0, separateurDecimal: '.' });
    expect(e.find((x) => x.bloc === 'Pourcentage')?.texte).toBe('21 %');
    expect(exemples(FORMATS_ORIGINE).find((x) => x.bloc === 'Pourcentage')?.texte).toBe('20,5 %');
  });

  it('montre les réglages et repère un changement', async () => {
    TestBed.configureTestingModule({
      imports: [FormatsSettings],
      providers: [{ provide: Api, useValue: {} }, { provide: NumberFormatsService, useValue: { load: vi.fn(async () => ({ formats: FORMATS_ORIGINE, parameters: rows })) } }],
    });
    const fixture = TestBed.createComponent(FormatsSettings);
    fixture.detectChanges();
    await fixture.whenStable();
    fixture.detectChanges();
    const c = fixture.componentInstance as any;
    const root = fixture.nativeElement as HTMLElement;
    expect(root.querySelectorAll('select').length).toBe(2);
    expect(c.adjusted()).toBe(true);
    expect(c.changed()).toBe(false);
    // Chaque liste montre la valeur en place (et non son premier choix), et le bouton est là, grisé, avant tout changement.
    const [pct, sep] = Array.from(root.querySelectorAll('select'));
    expect(pct.selectedOptions[0].textContent).toBe('1');
    expect(sep.selectedOptions[0].textContent).toContain('Virgule');
    const bouton = () => root.querySelector<HTMLButtonElement>('button[type=submit]')!;
    expect(bouton().textContent).toContain('Enregistrer');
    expect(bouton().disabled).toBe(true);
    pct.value = '2';
    pct.dispatchEvent(new Event('change'));
    fixture.detectChanges();
    expect(c.draft().pourcentageDecimales).toBe(2);
    expect(c.changed()).toBe(true);
    expect(bouton().disabled).toBe(false);
    c.choose('espaceAvantPourcentage', 1);
    expect(c.draft().espaceAvantPourcentage).toBe(false);
    c.choose('pourcentageDecimales', 9);
    expect(c.draft().pourcentageDecimales).toBe(2);
    expect(c.origine(rows[0])).toBe('1');
    expect(c.origine({ defaultValue: true })).toBe('oui');
  });

  it('signale des formats illisibles', async () => {
    TestBed.configureTestingModule({
      imports: [FormatsSettings],
      providers: [{ provide: Api, useValue: {} }, { provide: NumberFormatsService, useValue: { load: vi.fn(async () => null) } }],
    });
    const fixture = TestBed.createComponent(FormatsSettings);
    fixture.detectChanges();
    await fixture.whenStable();
    expect((fixture.componentInstance as any).error()).toContain('pas pu être lus');
    expect(REGLAGE_DU_SITE_ONGLETS.find((o) => o.slug === 'listes')?.pret).toBe(true);
  });
});
