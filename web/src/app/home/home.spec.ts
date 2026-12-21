import { TestBed } from '@angular/core/testing';
import { provideRouter } from '@angular/router';
import { HomePage } from './home';

describe('Portail d’accueil (/modules) · entrée unique neutre RJS Forecast', () => {
  it('remplace les cartes d’interfaces individuelles de la bande phare par une unique porte d’entrée /forecast', () => {
    TestBed.configureTestingModule({
      imports: [HomePage],
      providers: [provideRouter([])],
    });
    const fixture = TestBed.createComponent(HomePage);
    fixture.detectChanges();
    const root = fixture.nativeElement as HTMLElement;

    const flagshipCards = root.querySelectorAll('section[data-band="flagship"] article.plan-zone-card');
    expect(flagshipCards.length).toBe(1);
    const link = flagshipCards[0].querySelector<HTMLAnchorElement>('a.plan-zone-title-link');
    expect(link?.getAttribute('href')).toBe('/forecast');
    expect(flagshipCards[0].textContent).not.toContain('BPM-Astra');
    expect(flagshipCards[0].textContent).not.toContain('Mon projet de vie');
  });
});
