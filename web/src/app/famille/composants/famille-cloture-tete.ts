import { ChangeDetectionStrategy, Component, computed, input, output } from '@angular/core';
import { PercentPipe, dateEnClair, plageDeDates } from '../../core/format';
import { TextePipe } from '../../core/textes';
import { FamilleTextePipe, moisDuCycle, nomDeLEtape, phraseDuCycle, tonDeLEtape, type CyclePropose, type LectureCloture } from '../tampon';
import { FamilleVisage } from './famille-visage';

const CYCLES_MONTRES = 6;

/**
 * Le haut de la clôture : le cycle qu'on ferme, combien de points sont réglés, et les cinq étapes en un coup d'œil. Toucher
 * une étape l'ouvre ; toucher un mois change de cycle.
 */
@Component({
  selector: 'famille-cloture-tete',
  changeDetection: ChangeDetectionStrategy.OnPush,
  imports: [PercentPipe, TextePipe, FamilleTextePipe, FamilleVisage],
  template: `
    @let d = lecture();
    <section class="astra-card fam-cloture" aria-labelledby="fam-cloture-titre">
      <nav class="fam-maillons" [attr.aria-label]="'libelle.famille.cloture.cycles' | texte">
        @for (c of cycles(); track c.cle) {
          <button type="button" [attr.aria-pressed]="c.cle === d.cycle.cle" [attr.data-phase]="c.clos ? 'clos' : c.phase" (click)="choisir.emit(c.cle)">
            <span [attr.data-astra-icon]="c.clos ? 'cloture' : c.phase === 'passe' ? 'echeance' : 'cycle'" aria-hidden="true"></span>{{ mois(c) }}<span class="visually-hidden">{{ (c.clos ? 'clos' : c.phase) | familleTexte: 'phase' }}</span></button>
        }
      </nav>
      <div class="fam-cloture-ou">
        <div>
          <h2 id="fam-cloture-titre">{{ nom(d.cycle.cle) }}</h2><span class="fam-etat" [attr.data-ton]="d.cycle.clos || d.pret ? 'succes' : d.cycle.phase === 'passe' ? 'attente' : 'info'">{{ (d.cycle.clos ? 'clos' : d.cycle.phase) | familleTexte: 'phase' }}</span>
          <small>{{ dates() }}</small>
          <p>{{ phrase() }}</p>
          @if (d.photo; as p) { <p class="fam-cloture-par"><famille-visage [membre]="p.auteurId" [sinon]="p.auteur" />{{ 'libelle.famille.cloture.par' | texte: { jour: le(p.creeLe), nom: p.auteur ?? '' } }}</p> }
        </div>
        <div class="fam-cloture-avancee">
          <strong>{{ d.suivi.avancementCloture | pct }}</strong>
          <small>{{ 'libelle.famille.cloture.avancee' | texte: { faits: d.suivi.traites, total: d.suivi.points } }}</small>
          <progress class="fam-jauge" [value]="d.suivi.avancementCloture" max="100" [attr.data-ton]="d.suivi.restants ? null : 'succes'" [attr.aria-label]="'libelle.commun.avancement' | texte"></progress>
        </div>
      </div>
      <ol class="fam-pas-a-pas">
        @for (e of d.etapes; track e.cle; let rang = $index) {
          <li [attr.data-ton]="ton(e.etat)"><button type="button" (click)="ouvrir.emit(e.cle)">
            <span class="fam-numero" aria-hidden="true">@if (e.etat === 'a_jour') { <i data-astra-icon="cloture"></i> } @else { {{ rang + 1 }} }</span>
            <b>{{ titre(e.cle, d.cycle.cle) }}</b>@if (!d.cycle.clos) { <small>{{ e.etat | familleTexte: 'etatEtape' }}@if (e.nombre) { · {{ e.nombre }} }</small> }</button></li>
        }
      </ol>
    </section>
  `,
})
export class FamilleClotureTete {
  readonly lecture = input.required<LectureCloture>();
  readonly choisir = output<string>();
  readonly ouvrir = output<string>();
  /** Les derniers cycles, et celui qu'on regarde s'il est plus ancien. */
  protected readonly cycles = computed(() => {
    const { cycles, cycle } = this.lecture();
    const connus = cycles.filter((c) => c.phase !== 'futur').sort((a, b) => a.debut.localeCompare(b.debut));
    return connus.filter((c, rang) => c.cle === cycle.cle || rang >= connus.length - CYCLES_MONTRES);
  });
  protected readonly dates = computed(() => plageDeDates(this.lecture().cycle.debut, this.lecture().cycle.fin, 'jourMoisAnnee'));
  protected readonly phrase = computed(() => phraseDuCycle(this.lecture()));
  protected readonly mois = (c: CyclePropose) => dateEnClair(c.debut, 'moisCourt', { majuscule: true });
  protected readonly nom = moisDuCycle;
  protected readonly titre = nomDeLEtape;
  protected readonly ton = tonDeLEtape;
  protected readonly le = (iso: string) => dateEnClair(iso, 'jourMoisAnnee', { local: true });
}
