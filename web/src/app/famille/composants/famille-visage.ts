import { ChangeDetectionStrategy, Component, computed, inject, input, output } from '@angular/core';
import { TextePipe, texteDuSite } from '../../core/textes';
import { FamilleFoyer, FamillePortraits, imageDuProjet } from '../tampon';

/** Le visage d'un membre : sa couleur, son emblème ou son initiale. Sans membre, c'est le pot commun du foyer. */
@Component({
  selector: 'famille-visage',
  changeDetection: ChangeDetectionStrategy.OnPush,
  imports: [TextePipe],
  host: { class: 'fam-visage', '[attr.data-taille]': 'taille()' },
  template: `
    @let p = portrait();
    @let affiche = p.nom || ('libelle.famille.vide.pot-commun' | texte);
    @if (p.id || p.nom) { <span class="fam-rond" [attr.data-couleur]="p.couleur" [attr.title]="affiche" aria-hidden="true">{{ p.signe }}</span> }
    @else { <span class="fam-rond" data-couleur="commun" data-astra-icon="maison" [attr.title]="affiche" aria-hidden="true"></span> }
    <span [class.visually-hidden]="!nom()">{{ affiche }}</span>
  `,
})
export class FamilleVisage {
  private readonly portraits = inject(FamillePortraits);
  readonly membre = input<string | null | undefined>(null);
  /** Le nom à montrer pour une personne qui a quitté le foyer. */
  readonly sinon = input<string | null | undefined>(null);
  readonly nom = input(false);
  readonly taille = input<'petit' | 'moyen' | 'grand'>('petit');
  protected readonly portrait = computed(() => this.portraits.de(this.membre(), this.sinon()));
}

/** Plusieurs visages qui se chevauchent : participants, votants, personnes attendues. Au-delà de `max`, on dit combien. */
@Component({
  selector: 'famille-visages',
  changeDetection: ChangeDetectionStrategy.OnPush,
  imports: [FamilleVisage, TextePipe],
  host: { class: 'fam-visages', '[attr.data-taille]': 'taille()' },
  template: `
    @for (id of montres(); track id) { <famille-visage [membre]="id" [taille]="taille()" /> }
    @if (caches().length) { <span class="fam-rond fam-visages-reste" [attr.title]="nomsCaches()"><span aria-hidden="true">+{{ caches().length }}</span><span class="visually-hidden">{{ 'libelle.famille.visages.et' | texte: { noms: nomsCaches() } }}</span></span> }
  `,
})
export class FamilleVisages {
  private readonly portraits = inject(FamillePortraits);
  readonly membres = input.required<readonly string[]>();
  readonly max = input(5);
  readonly taille = input<'petit' | 'moyen' | 'grand'>('petit');
  protected readonly montres = computed(() => this.membres().slice(0, this.max()));
  protected readonly caches = computed(() => this.membres().slice(this.max()));
  protected readonly nomsCaches = computed(() => this.caches().map((id) => this.portraits.de(id).nom).join(', '));
}

/** « Voir pour » : tout le monde, ou une personne. Le même filtre sur toutes les pages ; un second clic l'enlève. */
@Component({
  selector: 'famille-voir-pour',
  changeDetection: ChangeDetectionStrategy.OnPush,
  imports: [FamilleVisage, TextePipe],
  host: { class: 'fam-voir-pour', role: 'group', '[attr.aria-label]': 'legende' },
  template: `
    <button type="button" class="fam-puce" [attr.aria-pressed]="!choisi()" (click)="choisir.emit(null)">{{ 'libelle.famille.visages.tout-le-monde' | texte }}</button>
    @for (m of membres(); track m.id) {
      <button type="button" class="fam-puce" [attr.aria-pressed]="choisi() === m.id" (click)="choisir.emit(choisi() === m.id ? null : m.id)"><famille-visage [membre]="m.id" [nom]="true" /></button>
    }
  `,
})
export class FamilleVoirPour {
  private readonly foyer = inject(FamilleFoyer);
  readonly choisi = input<string | null | undefined>(null);
  /** Les personnes proposées ; par défaut, tous les membres du foyer. */
  readonly parmi = input<readonly string[] | null>(null);
  readonly choisir = output<string | null>();
  protected readonly membres = computed(() => this.foyer.membres().filter((m) => this.parmi()?.includes(m.id) ?? true));
  protected readonly legende = texteDuSite('libelle.famille.visages.voir-pour');
}

/** L'image d'un projet, d'après son type : un voyage, des travaux, une fête… */
@Component({
  selector: 'famille-embleme',
  changeDetection: ChangeDetectionStrategy.OnPush,
  host: { class: 'fam-embleme', 'aria-hidden': 'true', '[attr.data-taille]': 'taille()' },
  template: `{{ image() }}`,
})
export class FamilleEmbleme {
  readonly gabarit = input.required<string | null | undefined>();
  readonly taille = input<'petit' | 'moyen' | 'grand'>('moyen');
  protected readonly image = computed(() => imageDuProjet(this.gabarit()));
}
