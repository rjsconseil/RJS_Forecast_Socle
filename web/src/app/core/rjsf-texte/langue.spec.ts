import { ChangeDetectionStrategy, Component } from '@angular/core';
import { TestBed } from '@angular/core/testing';
import { choisirLangue, langueActive, TextePipe, texteDuSite } from './textes';

@Component({
  standalone: true,
  changeDetection: ChangeDetectionStrategy.OnPush,
  imports: [TextePipe],
  template: `<span data-label>{{ 'libelle.commun.enregistrer' | texte }}</span><span data-fallback>{{ 'aide.lectureEnCours' | texte }}</span>`,
})
class LangueHost {}

describe('RJSF TM · internationalisation opt-in (fr / en)', () => {
  afterEach(async () => {
    await choisirLangue('fr');
  });

  it('reste en français par défaut puis bascule en anglais avec repli vers le français et rafraîchissement du pipe', async () => {
    expect(langueActive()).toBe('fr');
    expect(texteDuSite('libelle.commun.enregistrer')).toBe('Enregistrer');

    const fixture = TestBed.createComponent(LangueHost);
    fixture.detectChanges();
    const html = fixture.nativeElement as HTMLElement;
    expect(html.querySelector('[data-label]')?.textContent).toBe('Enregistrer');

    await choisirLangue('en');
    fixture.detectChanges();
    expect(langueActive()).toBe('en');
    expect(texteDuSite('libelle.commun.enregistrer')).toBe('Save');
    expect(texteDuSite('libelle.financer.detail.autoriser')).toBe('Approve');
    // Repli propre sur le français pour toute clé non surchargée
    expect(texteDuSite('aide.lectureEnCours')).toBeTruthy();
    expect(html.querySelector('[data-label]')?.textContent).toBe('Save');

    await choisirLangue('fr');
    fixture.detectChanges();
    expect(html.querySelector('[data-label]')?.textContent).toBe('Enregistrer');
  });
});
