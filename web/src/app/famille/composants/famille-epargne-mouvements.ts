import { ChangeDetectionStrategy, Component, computed, inject, input, signal } from '@angular/core';
import { RouterLink } from '@angular/router';
import { ShortDatePipe, SignedCentsPipe } from '../../core/format';
import { TextePipe } from '../../core/textes';
import { TamponContextePage } from '../../platform/tampon/tampon-contexte';
import { familleProjetUrl, familleUrl } from '../famille-parcours';
import { FamilleTextePipe, codesDe, imageDeLObjectif, moisDuCycle, type MouvementEpargne, type Objectif } from '../tampon';
import { FamilleSection } from './famille-section';
import { FamilleVisage, FamilleVoirPour } from './famille-visage';

const MONTRES = 8;

/** Ce qui est entré dans l'épargne et ce qui en est sorti : qui, quand, pour quoi. Les filtres restent dans l'adresse. */
@Component({
  selector: 'famille-epargne-mouvements',
  changeDetection: ChangeDetectionStrategy.OnPush,
  imports: [RouterLink, ShortDatePipe, SignedCentsPipe, TextePipe, FamilleTextePipe, FamilleSection, FamilleVisage, FamilleVoirPour],
  template: `
    <famille-section [titre]="'libelle.famille.patrimoine.mouvements.titre'" icone="mouvements" [nombre]="mouvements().length">
      <ng-content select="[actions]" ngProjectAs="[actions]" />
      @if (sortes().length > 1) {
        <div class="fam-filtres">
          <div class="fam-puces" role="group" [attr.aria-label]="'libelle.famille.patrimoine.mouvements.filtrer' | texte">
            <button type="button" class="fam-puce" [attr.aria-pressed]="!sorte()" (click)="choisir({ sorte: null })">{{ 'libelle.budget.mouvements.tout' | texte }}<small>{{ mouvements().length }}</small></button>
            @for (s of sortes(); track s.code) { <button type="button" class="fam-puce" [attr.aria-pressed]="sorte() === s.code" (click)="choisir({ sorte: sorte() === s.code ? null : s.code })">{{ s.code | familleTexte: 'epargne' }}<small>{{ s.nombre }}</small></button> }
          </div>
          @if (objectif(); as o) { <button type="button" class="fam-puce" aria-pressed="true" (click)="choisir({ objectif: null })"><span aria-hidden="true">{{ image(o) }}</span>{{ o.nom }}<small aria-hidden="true">✕</small></button> }
          @if (auteurs().length > 1) { <famille-voir-pour [choisi]="qui() || null" [parmi]="auteurs()" (choisir)="choisir({ qui: $event })" /> }
          @if (sorte() || qui() || objectif()) { <button type="button" class="fam-lien" (click)="choisir({ sorte: null, qui: null, objectif: null })">{{ 'libelle.commun.effacer-les-filtres' | texte }}</button> }
        </div>
      }
      <ul class="fam-gestes-epargne">
        @for (m of montres(); track m.id) {
          <li [attr.data-sens]="m.sens">
            <famille-visage [membre]="m.membreId" [sinon]="m.membre" taille="moyen" />
            <div><b>{{ m.sorte === 'cloture' ? mois(m.libelle) : m.libelle }}</b>
              <small>{{ m.jour | shortDate }} · {{ m.sorte | familleTexte: 'epargne' }}@if (m.objectif && m.objectif !== m.libelle) { · <a [routerLink]="versObjectifs" [queryParams]="{ objectif: m.objectifId }">{{ m.objectif }}</a> }@if (m.projetId) { · <a [routerLink]="projet(m.projetId)">{{ m.projet }}</a> }</small></div>
            <strong>{{ m.montantCents | signedCents }}</strong>
          </li>
        } @empty { <li class="fam-vide">{{ 'libelle.famille.patrimoine.mouvements.aucun' | texte }}</li> }
      </ul>
      @if (choisis().length > montres().length) { <button type="button" class="fam-lien" (click)="tout.set(true)">{{ 'libelle.famille.patrimoine.mouvements.voir' | texte: { nombre: choisis().length - montres().length } }}</button> }
    </famille-section>
  `,
})
export class FamilleEpargneMouvements {
  readonly mouvements = input.required<readonly MouvementEpargne[]>();
  readonly objectifs = input.required<readonly Objectif[]>();
  private readonly ctx = inject(TamponContextePage);
  protected readonly sorte = this.ctx.q('sorte');
  protected readonly qui = this.ctx.q('qui');
  protected readonly tout = signal(false);
  protected readonly versObjectifs = familleUrl('objectifs');
  protected readonly image = imageDeLObjectif;
  /** Les mouvements d'un seul objectif, quand on vient de sa carte. */
  private readonly vise = this.ctx.q('objectif');
  protected readonly objectif = computed(() => this.objectifs().find((o) => o.id === this.vise()) ?? null);
  protected readonly projet = familleProjetUrl;
  protected readonly mois = moisDuCycle;
  /** Les sortes présentes, dans l'ordre où elles se racontent, avec leur nombre. */
  protected readonly sortes = computed(() => codesDe('epargne').map((code) => ({ code, nombre: this.mouvements().filter((m) => m.sorte === code).length })).filter((s) => s.nombre));
  protected readonly auteurs = computed(() => [...new Set(this.mouvements().flatMap((m) => m.membreId ?? []))]);
  protected readonly choisis = computed(() => this.mouvements().filter((m) => (!this.sorte() || m.sorte === this.sorte()) && (!this.qui() || m.membreId === this.qui()) && (!this.objectif() || m.objectifId === this.objectif()?.id)));
  protected readonly montres = computed(() => (this.tout() ? this.choisis() : this.choisis().slice(0, MONTRES)));
  protected choisir(filtres: Record<string, string | null>): void { void this.ctx.setQuery(filtres); }
}
