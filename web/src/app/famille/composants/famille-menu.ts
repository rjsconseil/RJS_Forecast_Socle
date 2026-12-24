import { ChangeDetectionStrategy, Component, ElementRef, input, viewChild } from '@angular/core';

let rang = 0;
const HAUTEUR_DU_MENU = 230;

/** « Autres actions » d'une ligne : un petit menu posé au-dessus de la page. Il se ferme après un choix, d'un clic ailleurs, avec Échap ou quand la page défile. */
@Component({
  selector: 'famille-menu',
  changeDetection: ChangeDetectionStrategy.OnPush,
  host: { class: 'fam-menu', '(click)': 'choisir($event)' },
  template: `
    <button #bouton type="button" class="fam-menu-bouton" [attr.popovertarget]="id" [attr.aria-label]="nom()" [attr.title]="nom()"><span aria-hidden="true">⋯</span></button>
    <div #liste class="fam-menu-liste" popover [id]="id" (beforetoggle)="placer($event)"><ng-content /></div>
  `,
})
export class FamilleMenu {
  /** Ce que le menu concerne, pour un lecteur d'écran. */
  readonly nom = input.required<string>();
  protected readonly id = `fam-menu-${rang++}`;
  private readonly bouton = viewChild.required<ElementRef<HTMLElement>>('bouton');
  private readonly liste = viewChild.required<ElementRef<HTMLElement>>('liste');

  /** Sous son bouton, ou au-dessus quand le bas de l'écran est trop près. */
  protected placer(evenement: Event): void {
    if ((evenement as ToggleEvent).newState !== 'open') return;
    const cadre = this.bouton().nativeElement.getBoundingClientRect(), { clientWidth, clientHeight } = document.documentElement;
    const auDessus = cadre.bottom + HAUTEUR_DU_MENU > clientHeight;
    Object.assign(this.liste().nativeElement.style, {
      right: `${clientWidth - cadre.right}px`, top: auDessus ? 'auto' : `${cadre.bottom + 4}px`, bottom: auDessus ? `${clientHeight - cadre.top + 4}px` : 'auto',
    });
    document.addEventListener('scroll', () => this.fermer(), { capture: true, once: true });
  }
  protected choisir(evenement: Event): void { if (this.liste().nativeElement.contains(evenement.target as Node)) this.fermer(); }
  private fermer(): void { this.liste().nativeElement.hidePopover?.(); }
}
