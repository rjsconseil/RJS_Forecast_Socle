import { ChangeDetectionStrategy, Component } from '@angular/core';
import { TestBed } from '@angular/core/testing';
import { applyFormats, cents, dateEnClair, euros, hours, localeFormatActive, moisAnnee, shortDate, signedCents } from '../format';
import { chargerPaquetLangueEn, choisirLangue, langueActive, TextePipe, texteDuSite } from './textes';

@Component({
  standalone: true,
  changeDetection: ChangeDetectionStrategy.OnPush,
  imports: [TextePipe],
  template: `<span data-label>{{ 'libelle.commun.enregistrer' | texte }}</span><span data-fallback>{{ 'aide.lectureEnCours' | texte }}</span>`,
})
class LangueHost {}

describe('RJSF TM · internationalisation opt-in (fr / en)', () => {
  afterEach(async () => {
    applyFormats(null);
    await choisirLangue('fr');
  });

  it('reste en français par défaut puis bascule en anglais avec paquets paresseux et formats localisés', async () => {
    expect(langueActive()).toBe('fr');
    expect(localeFormatActive()).toBe('fr-FR');
    expect(texteDuSite('libelle.commun.enregistrer')).toBe('Enregistrer');
    expect(shortDate('2026-11-03')).toBe('3 nov. 2026');
    expect(moisAnnee('2026-11-03')).toBe('novembre 2026');
    expect(cents(null)).toBe('Inconnu');
    expect(hours(null)).toBe('Non renseigné');

    const fixture = TestBed.createComponent(LangueHost);
    fixture.detectChanges();
    const html = fixture.nativeElement as HTMLElement;
    expect(html.querySelector('[data-label]')?.textContent).toBe('Enregistrer');

    await choisirLangue('en');
    await chargerPaquetLangueEn('mon-projet-de-vie');
    await chargerPaquetLangueEn('famille');
    fixture.detectChanges();
    expect(langueActive()).toBe('en');
    expect(localeFormatActive()).toBe('en-US');
    expect(texteDuSite('libelle.commun.enregistrer')).toBe('Save');
    expect(texteDuSite('libelle.financer.detail.autoriser')).toBe('Approve');
    expect(texteDuSite('libelle.mpv.quotidien')).toBe('My daily view');
    expect(texteDuSite('libelle.famille.action.payer')).toBe('Pay');
    expect(shortDate('2026-11-03')).toBe('Nov 3, 2026');
    expect(moisAnnee('2026-11-03', true)).toBe('November 2026');
    expect(moisAnnee('2026-11-03', false)).toBe('Nov 26');
    expect(dateEnClair('2026-11-03', 'dateLongue')).toContain('November');
    expect(cents(null)).toBe('Unknown');
    expect(euros(null)).toBe('Unknown');
    expect(signedCents(null)).toBe('Unknown');
    expect(hours(null)).toBe('Not set');
    applyFormats({ dateStyle: 'numerique' });
    expect(shortDate('2026-11-03')).toBe('11/03/2026');
    applyFormats({ dateStyle: 'long' });
    expect(shortDate('2026-11-03')).toBe('November 3, 2026');
    // Repli propre sur le français pour toute clé non surchargée
    expect(texteDuSite('aide.lectureEnCours')).toBeTruthy();
    expect(html.querySelector('[data-label]')?.textContent).toBe('Save');

    applyFormats(null);
    await choisirLangue('fr');
    fixture.detectChanges();
    expect(html.querySelector('[data-label]')?.textContent).toBe('Enregistrer');
    expect(shortDate('2026-11-03')).toBe('3 nov. 2026');
    expect(cents(null)).toBe('Inconnu');
  });
});
