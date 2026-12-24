import { ChangeDetectionStrategy, Component, computed, inject, input, output } from '@angular/core';
import { RouterLink } from '@angular/router';
import { CentsPipe, PercentPipe, ShortDatePipe } from '../../core/format';
import { TextePipe } from '../../core/textes';
import { familleProjetUrl, familleUrl } from '../famille-parcours';
import { FamilleFoyer, FamilleTextePipe, imageDeLObjectif, raisonDeLObjectif, tonDeLObjectif, type MouvementEpargne, type Objectif } from '../tampon';
import { FamilleDelai } from './famille-delai';
import { FamilleObjectifEssais } from './famille-objectif-essais';
import { FamilleVisage } from './famille-visage';

/** Un objectif : son image, où il en est et pourquoi, le rythme qu'il faut à côté de celui qu'on tient, et le geste qui l'aide. */
@Component({
  selector: 'famille-objectif-carte',
  changeDetection: ChangeDetectionStrategy.OnPush,
  imports: [RouterLink, CentsPipe, PercentPipe, ShortDatePipe, TextePipe, FamilleTextePipe, FamilleDelai, FamilleObjectifEssais, FamilleVisage],
  host: { class: 'astra-card fam-objectif-carte', role: 'article', '[id]': "'objectif-' + objectif().id", '[attr.aria-label]': 'objectif().nom', '[attr.data-ton]': 'ton(objectif().suivi.etat)' },
  template: `
    @let o = objectif();
    @let s = o.suivi;
    <header>
      <span class="fam-embleme" data-taille="moyen" aria-hidden="true">{{ image(o) }}</span>
      <div><h3>{{ o.nom }}</h3>
        <small>@if (o.echeance) { {{ 'libelle.famille.objectif.pour-le' | texte: { jour: (o.echeance | shortDate) } }} } @else { {{ 'libelle.famille.objectif.sans-date' | texte }} }@if (o.projetId) { · <a [routerLink]="projet(o.projetId)">{{ 'libelle.famille.objectif.voir-le-projet' | texte }}</a> }</small></div>
      <p class="fam-ou-il-en-est"><span class="fam-etat" [attr.data-ton]="ton(s.etat)">{{ s.etat | familleTexte: 'etatObjectif' }}</span>@if (o.echeance && s.raison !== 'reuni') { <famille-delai [jours]="s.joursRestants" [proche]="31" /> }</p>
    </header>
    <p class="fam-objectif"><strong>{{ o.chiffres.placeCents | cents: 'carte' }}</strong><span>{{ 'libelle.famille.objectif.sur' | texte: { montant: o.cibleCents } }}</span><b>{{ o.chiffres.avancement | pct }}</b></p>
    <progress class="fam-jauge" [value]="o.chiffres.placeCents" [max]="o.cibleCents" [attr.data-ton]="ton(s.etat)" [attr.aria-label]="'libelle.commun.avancement' | texte"></progress>
    <p class="fam-raison">{{ raison(o) }}</p>
    @if (ouverte()) {
      @if (s.raison !== 'reuni') {
        <dl class="fam-rythme">
          @if (o.chiffres.effortMensuelCents) { <div><dt>{{ 'libelle.famille.objectif.il-faudrait' | texte }}</dt><dd>{{ o.chiffres.effortMensuelCents | cents: 'carte' }}<small>{{ 'libelle.famille.objectif.par-cycle' | texte }}</small></dd></div> }
          <div><dt>{{ 'libelle.famille.objectif.en-ce-moment' | texte }}</dt>
            <dd [attr.data-ton]="s.tenue !== null && s.tenue < 100 ? 'danger' : null">@if (s.rythmeCents !== null) { {{ s.rythmeCents | cents: 'carte' }}<small>{{ 'libelle.famille.objectif.par-cycle' | texte }}</small> } @else { —<small>{{ 'libelle.famille.objectif.pas-de-rythme' | texte }}</small> }</dd></div>
          @if (o.cyclePresent; as c) {
            @if (c.viseeCents) {
              <div><dt>{{ 'libelle.famille.objectif.ce-cycle' | texte }}</dt>
                <dd [attr.data-ton]="c.tenu ? 'succes' : null">@if (c.tenu) { {{ 'libelle.famille.action.fait' | texte }}<small>{{ 'libelle.famille.objectif.mis-de-cote' | texte: { montant: c.placeCents } }}</small> } @else { {{ c.manqueCents | cents: 'carte' }}<small>{{ 'libelle.famille.objectif.encore-a-mettre' | texte }}</small> }</dd></div>
            }
          }
        </dl>
        @if (coupDePouce()) { <p class="fam-coup-de-pouce"><span>{{ 'libelle.famille.objectif.coup-de-pouce' | texte }}</span><button type="button" class="btn btn-secondary fam-petit" (click)="completer.emit()">{{ 'libelle.famille.objectif.completer' | texte }}</button></p> }
        <famille-objectif-essais [objectif]="o" />
      }
      @if (dernier(); as m) { <a class="fam-dernier" [routerLink]="patrimoine" [queryParams]="{ objectif: o.id }"><famille-visage [membre]="m.membreId" [sinon]="m.membre" />{{ 'libelle.famille.objectif.dernier' | texte: { jour: (m.jour | shortDate) } }}</a> }
    }
    <footer>
      @if (droits().gerer) {
        @if (s.raison === 'reuni') { <button type="button" class="btn btn-primary fam-petit" (click)="atteindre.emit()">{{ 'libelle.famille.objectif.marquer-atteint' | texte }}</button> }
        @else { <button type="button" class="btn btn-secondary fam-petit" (click)="epargner.emit()">{{ (o.cyclePresent?.manqueCents ? 'libelle.famille.objectif.mettre-tant' : 'libelle.famille.action.mettre-de-cote') | texte: { montant: o.cyclePresent?.manqueCents ?? 0 } }}</button> }
        <button type="button" class="fam-lien" (click)="modifier.emit()">{{ 'libelle.commun.modifier' | texte }}</button>
      }
      @if (s.raison !== 'reuni') { <button type="button" class="fam-lien fam-bascule" [attr.aria-expanded]="ouverte()" (click)="basculer.emit()">{{ (ouverte() ? 'libelle.cycles.cloture.v2.replier' : 'libelle.budget.parametres.details') | texte }}</button> }
    </footer>
  `,
})
export class FamilleObjectifCarte {
  readonly objectif = input.required<Objectif>();
  /** Le dernier versement fait pour lui : le visage de la personne et le jour. */
  readonly dernier = input<MouvementEpargne | null>(null);
  readonly ouverte = input(true);
  /** Ce que l'épargne a de libre : un objectif dont la date approche ou est passée peut y prendre ce qui lui manque. */
  readonly libreCents = input<number | null>(null);
  readonly basculer = output<void>();
  readonly epargner = output<void>();
  readonly completer = output<void>();
  readonly modifier = output<void>();
  readonly atteindre = output<void>();
  protected readonly droits = inject(FamilleFoyer).droits;
  protected readonly coupDePouce = computed(() => this.droits().gerer && ['proche', 'date_passee'].includes(this.objectif().suivi.raison) && (this.libreCents() ?? 0) >= this.objectif().chiffres.resteCents);
  protected readonly image = imageDeLObjectif;
  protected readonly raison = raisonDeLObjectif;
  protected readonly ton = tonDeLObjectif;
  protected readonly projet = familleProjetUrl;
  protected readonly patrimoine = familleUrl('patrimoine');
}
