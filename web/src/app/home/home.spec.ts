import { TestBed } from '@angular/core/testing';
import { provideRouter } from '@angular/router';
import { HomePage } from './home';

describe('Portail d’accueil (/modules) · entrée unique neutre RJS Forecast + bascule exploitation', () => {
  it('remplace les cartes d’interfaces individuelles de la bande phare par une porte d’entrée par jambe', () => {
    TestBed.configureTestingModule({
      imports: [HomePage],
      providers: [provideRouter([])],
    });
    const fixture = TestBed.createComponent(HomePage);
    fixture.detectChanges();
    const root = fixture.nativeElement as HTMLElement;

    const flagshipCards = root.querySelectorAll('section[data-band="flagship"] article.plan-zone-card');
    expect([...flagshipCards].map((c) => c.querySelector('a.plan-zone-title-link')?.getAttribute('href'))).toEqual(['/forecast', '/forecast-jambe-2']);
    expect(flagshipCards[1].querySelector('h3')?.textContent?.trim()).toBe('Forecast_Jambe_2');
    const link = flagshipCards[0].querySelector<HTMLAnchorElement>('a.plan-zone-title-link');
    expect(link?.getAttribute('href')).toBe('/forecast');
    expect(flagshipCards[0].textContent).not.toContain('BPM-Astra');
    expect(flagshipCards[0].textContent).not.toContain('Mon projet de vie');
  });

  it('propose un accès direct en 1 clic vers les suites de pilotage et d’exploitation (Moteur dédié)', () => {
    TestBed.configureTestingModule({
      imports: [HomePage],
      providers: [provideRouter([])],
    });
    const fixture = TestBed.createComponent(HomePage);
    fixture.detectChanges();
    const root = fixture.nativeElement as HTMLElement;

    const prgLink = root.querySelector<HTMLAnchorElement>('section[data-band="flagship"] a.plan-entry[href="/programme"]');
    expect(prgLink).not.toBeNull();
    expect([...root.querySelectorAll('[aria-labelledby="zone-forecast-jambe-2"] a.plan-entry')].map((a) => a.getAttribute('href')).slice(0, 3)).toEqual(['/programme', '/exploitation', '/forge']);
  });
});
