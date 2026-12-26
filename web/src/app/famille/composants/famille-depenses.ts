import { ChangeDetectionStrategy, Component, computed, inject, input } from '@angular/core';
import { CentsPipe } from '../../core/format';
import { TextePipe } from '../../core/textes';
import { TamponContextePage } from '../../platform/tampon/tampon-contexte';
import { FamillePortraits, TEINTES, depensesPar, teinteDe, type AxeDesDepenses, type LectureRecapitulatif, type PartDepensee, type TonDeRepartition } from '../tampon';
import { FamilleDepensePart, nomDeLaPart } from './famille-depense-part';
import { FamilleEcart } from './famille-ecart';
import { FamilleRepartition, type PartDeRepartition } from './famille-repartition';
import { FamilleReplis, type Replis } from './famille-replis';
import { FamilleSection } from './famille-section';
import { FamilleVide } from './famille-vide';

const AXES: { cle: AxeDesDepenses; label: string }[] = [
  { cle: 'poste', label: 'libelle.famille.champ.poste' }, { cle: 'personne', label: 'libelle.famille.vide.personne' }, { cle: 'projet', label: 'libelle.commun.projet' }, { cle: 'groupe', label: 'libelle.quotidien.gestion.nature' },
];

/** « Où est parti l'argent » : les dépenses du cycle en une barre, puis part par part, à côté du cycle d'avant. L'axe choisi reste dans l'adresse. */
@Component({
  selector: 'famille-depenses',
  changeDetection: ChangeDetectionStrategy.OnPush,
  imports: [TextePipe, CentsPipe, FamilleDepensePart, FamilleEcart, FamilleRepartition, FamilleReplis, FamilleSection, FamilleVide],
  template: `
    <famille-section [titre]="'libelle.famille.recap.ou-est-parti'" icone="depense">
      <div actions>
        <div class="astra-due-filters" role="group" [attr.aria-label]="'libelle.famille.filtre.regrouper' | texte">@for (a of axes; track a.cle) { <button type="button" [attr.aria-pressed]="axe() === a.cle" (click)="choisir(a.cle)">{{ a.label | texte }}</button> }</div>
        @if (parts().length > 1) { <famille-replis [replis]="replis()" [cles]="cles()" /> }
      </div>
      @if (parts().length) {
        @if (lecture().repartitions.total; as t) { <p class="fam-depenses-total"><strong>{{ t.depensesTotalCents | cents }}</strong><span>{{ 'libelle.famille.recap.depenses-en-tout' | texte }}</span><famille-ecart [cents]="t.ecartCents" /></p> }
        <famille-repartition [parts]="barre()" [label]="'libelle.famille.recap.barre' | texte" [legende]="false" />
        <div class="fam-depenses">
          @for (p of parts(); track p.id) { <famille-depense-part [part]="p" [cycle]="lecture().synthese.cle" [ton]="ton(p, $index)" [ouvert]="replis().estOuvert(p.id)" (basculer)="replis().basculer(p.id)" /> }
        </div>
      } @else if (lecture().perimetre !== 'tout') {
        <p class="fam-vide">{{ 'libelle.famille.recap.repartition-complete' | texte }}</p>
      } @else { <famille-vide icone="depense" [titre]="'libelle.famille.vide.aucune-depense'" [texte]="'libelle.famille.recap.rien-depense'" /> }
    </famille-section>
  `,
})
export class FamilleDepenses {
  readonly lecture = input.required<LectureRecapitulatif>();
  /** Les parts ouvertes appartiennent à la page, qui peut en ouvrir une depuis la priorité. */
  readonly replis = input.required<Replis>();
  private readonly ctx = inject(TamponContextePage);
  private readonly portraits = inject(FamillePortraits);
  protected readonly axes = AXES;
  protected readonly axe = computed(() => AXES.find((a) => a.cle === this.ctx.query().get('par'))?.cle ?? 'poste');
  protected readonly parts = computed(() => depensesPar(this.lecture(), this.axe()));
  protected readonly cles = computed(() => this.parts().map((p) => p.id));
  protected readonly barre = computed<PartDeRepartition[]>(() => this.parts().map((p, i) => ({ cle: p.id, libelle: nomDeLaPart(p), montantCents: p.depensesTotalCents, ton: this.ton(p, i) })));
  /** Une personne garde sa couleur ; le pot commun n'est la couleur de personne. */
  protected ton(p: PartDepensee, rang: number): TonDeRepartition {
    if (p.axe !== 'personne') return TEINTES[rang % TEINTES.length];
    const { couleur } = this.portraits.de(p.cle);
    return couleur ? teinteDe(couleur) : 'libre';
  }
  protected choisir(axe: AxeDesDepenses): void { void this.ctx.setQuery({ par: axe === 'poste' ? null : axe }, { replace: true }); }
}
