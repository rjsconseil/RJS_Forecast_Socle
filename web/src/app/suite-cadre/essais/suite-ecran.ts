import type { ComponentFixture } from '@angular/core/testing';
import { texteDuSite } from '../../core/textes';
import type { SuiteText } from '../contrat/suite-display';

/**
 * Essais de la suite · un écran tenu en main, comme une personne le tient : elle lit un mot et appuie dessus, remplit un champ
 * par son nom, ouvre un onglet. Un essai écrit avec lui survit à un changement de mise en page. Jamais chargé par le site.
 *
 *     const ecran = new SuiteEcran(TestBed.createComponent(MonOutilPage));
 *     await ecran.pret();
 *     await ecran.appuyer('libelle.programme.tickets.creer');
 *     await ecran.remplir('new-tck-title', 'Panne');
 *     await ecran.enregistrer();
 */
export class SuiteEcran<T> {
  readonly racine: HTMLElement;

  constructor(readonly fixture: ComponentFixture<T>) {
    this.racine = fixture.nativeElement as HTMLElement;
  }

  /** Attend les lectures en cours, puis redessine. */
  async pret(): Promise<void> {
    this.fixture.detectChanges();
    await this.fixture.whenStable();
    await new Promise((suite) => setTimeout(suite));
    this.fixture.detectChanges();
  }

  tous<E extends HTMLElement = HTMLElement>(selecteur: string, dans: HTMLElement = this.racine): E[] {
    return [...dans.querySelectorAll<E>(selecteur)];
  }

  un<E extends HTMLElement = HTMLElement>(selecteur: string, dans: HTMLElement = this.racine): E {
    const trouve = dans.querySelector<E>(selecteur);
    if (!trouve) throw new Error(`Rien ne répond à ${selecteur}`);
    return trouve;
  }

  textes(selecteur: string, dans: HTMLElement = this.racine): string[] {
    return this.tous(selecteur, dans).map((element) => element.textContent?.replace(/\s+/g, ' ').trim() ?? '');
  }

  /** Ce que la personne lit, espaces réduites. */
  get texte(): string {
    return this.racine.textContent?.replace(/\s+/g, ' ') ?? '';
  }

  /** Le tiroir ouvert, s'il y en a un. */
  get tiroir(): HTMLElement | null {
    return this.racine.querySelector<HTMLElement>('dialog[open]');
  }

  /** Le premier bouton ou lien qui porte ce texte ; le tiroir ouvert passe avant l'écran, qu'il rend inerte. */
  geste(cle: SuiteText, valeurs: Record<string, string | number> = {}, dans: HTMLElement = this.tiroir ?? this.racine): HTMLButtonElement {
    const mot = texteDuSite(cle, valeurs).replace(/\s+/g, ' ');
    const trouve = this.tous<HTMLButtonElement>('button, a', dans).find((element) => element.textContent?.replace(/\s+/g, ' ').trim() === mot);
    if (!trouve) throw new Error(`Aucun geste « ${mot} » parmi : ${this.textes('button, a', dans).join(' | ')}`);
    return trouve;
  }

  async appuyer(cle: SuiteText, valeurs: Record<string, string | number> = {}): Promise<void> {
    const geste = this.geste(cle, valeurs);
    if (geste.disabled) throw new Error(`« ${geste.textContent?.trim()} » est éteint`);
    geste.click();
    await this.pret();
  }

  /** Ouvre une ligne, une carte ou un onglet. */
  async ouvrir(selecteur: string, rang = 0): Promise<void> {
    const cible = this.tous(selecteur)[rang];
    if (!cible) throw new Error(`Rien ne répond à ${selecteur} (rang ${rang})`);
    cible.click();
    await this.pret();
  }

  async onglet(rang: number): Promise<void> {
    await this.ouvrir('[role="tab"]', rang);
  }

  /** Remplit un champ par son nom, ou choisit dans une liste. */
  async remplir(nom: string, valeur: string): Promise<void> {
    await this.ecrire(this.un<HTMLInputElement>(`[id="${nom}"]`), valeur);
  }

  /** Choisit dans le filtre de ce rang ; vide, il montre tout. */
  async filtrer(rang: number, valeur: string): Promise<void> {
    await this.ecrire(this.tous<HTMLSelectElement>('rjs-suite-filter select')[rang], valeur);
  }

  async chercher(texte: string): Promise<void> {
    await this.ecrire(this.un<HTMLInputElement>('rjs-suite-toolbar input'), texte);
  }

  private async ecrire(champ: HTMLInputElement | HTMLSelectElement, valeur: string): Promise<void> {
    champ.value = valeur;
    champ.dispatchEvent(new Event(champ.tagName === 'SELECT' ? 'change' : 'input'));
    await this.pret();
  }

  /** Le geste principal d'une saisie. */
  enregistrer(): Promise<void> {
    return this.appuyer('libelle.commun.enregistrer');
  }

  async fermer(): Promise<void> {
    this.un('.suite-drawer-close', this.tiroir ?? this.racine).click();
    await this.pret();
  }
}
