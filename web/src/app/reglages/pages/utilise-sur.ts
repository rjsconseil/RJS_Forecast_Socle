import { ChangeDetectionStrategy, Component, computed, inject, input, OnInit, signal } from '@angular/core';
import { RouterLink } from '@angular/router';
import { CarteDesReglagesService } from '../../core/carte-des-reglages';
import { TextePipe } from '../../core/textes';

/** Nombre de pages montrées avant « et N autres ». */
export const PAGES_MONTREES = 4;

/** Adresse où ouvrir une page du site : une page à identifiant (fiche d'un projet…) ne s'ouvre pas sans lui. */
export const adresseOuvrable = (url: string): string | null => (url.includes('/:') ? null : url);

/** « Utilisé sur » : les pages du site où agit un réglage, d'après la carte des réglages. */
@Component({
  selector: 'astra-utilise-sur',
  changeDetection: ChangeDetectionStrategy.OnPush,
  imports: [TextePipe, RouterLink],
  template: `
    @if (service.carte()) {
      @let liste = pages();
      <p class="astra-utilise-sur" [attr.data-utilise-sur]="cle()">
        @if (liste.length) {
          <span class="astra-utilise-sur-titre">{{ 'libelle.astra.utilise-sur.utilise-sur-pages' | texte: { nombre: liste.length } }}</span>
          @for (p of montrees(); track p.url) {
            <span class="astra-utilise-sur-page">@if (ouvrable(p.url); as u) {<a [routerLink]="u">{{ p.label }}</a>} @else {<span [title]="p.url">{{ p.label }}</span>}</span>
          }
          @if (reste() > 0) {
            <button type="button" class="astra-utilise-sur-plus" (click)="tout.set(true)">{{ 'libelle.astra.utilise-sur.et-autres' | texte: { nombre: reste() } }}</button>
          }
        } @else {
          <span class="muted">{{ 'libelle.astra.utilise-sur.aucune-page' | texte }}</span>
        }
      </p>
    }
  `,
})
export class UtiliseSur implements OnInit {
  protected readonly service = inject(CarteDesReglagesService);
  /** Clé du réglage (paramètre, calcul, texte, terme, format, liste ou seuil), ou plusieurs clés réunies. */
  readonly cle = input.required<string | readonly string[]>();
  protected readonly tout = signal(false);
  protected readonly ouvrable = adresseOuvrable;
  protected readonly pages = computed(() => {
    const cles = typeof this.cle() === 'string' ? [this.cle() as string] : (this.cle() as readonly string[]);
    const vues = new Map<string, ReturnType<CarteDesReglagesService['pagesDe']>[number]>();
    for (const c of cles) for (const p of this.service.pagesDe(c)) vues.set(p.url, p);
    return [...vues.values()];
  });
  protected readonly montrees = computed(() => (this.tout() ? this.pages() : this.pages().slice(0, PAGES_MONTREES)));
  protected readonly reste = computed(() => this.pages().length - this.montrees().length);

  ngOnInit(): void {
    void this.service.charger();
  }
}
