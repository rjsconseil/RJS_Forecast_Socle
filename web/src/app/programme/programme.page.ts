import { ChangeDetectionStrategy, Component, OnInit, inject } from '@angular/core';
import { TextePipe } from '../core/textes';
import { AppHeroComponent } from '../shared/app-hero.component';
import { ProgrammeRelais } from './programme.relais';

/**
 * Coquille minimale de « Pilotage Programme & Exploitation » (Lot 0B + P0-Back).
 * Présentation pure (Frontière #1) ; sera enrichie par Cadre 1 `suite-cadre` + Cadre 2 vues 2.0–2.5 dans PR #2.
 */
@Component({
  selector: 'programme-page',
  changeDetection: ChangeDetectionStrategy.OnPush,
  providers: [ProgrammeRelais],
  imports: [TextePipe, AppHeroComponent],
  template: `
    <section class="page" data-ui-pattern="page" aria-labelledby="prg-titre">
      <rjs-app-hero
        tone="lagoon"
        headingId="prg-titre"
        [title]="'libelle.programme.titre' | texte"
        [kicker]="'libelle.programme.surtitre' | texte"
        [lead]="'libelle.programme.intro' | texte"
      >
        <button heroActions type="button" class="app-hero-action" (click)="relais.charger()">
          {{ 'libelle.commun.relire' | texte }}
        </button>
      </rjs-app-hero>

      @if (relais.erreur()) {
        <p role="alert">{{ relais.erreur() }}</p>
      }

      @if (relais.cockpit(); as c) {
        @if (!c.initialise) {
          <section class="prg-vide">
            <p>{{ 'libelle.programme.initialiser-intro' | texte }}</p>
            <button type="button" (click)="relais.initialiser()">{{ 'libelle.programme.initialiser' | texte }}</button>
          </section>
        } @else {
          <dl class="prg-apercu">
            <div><dt>{{ 'libelle.programme.kpi.livrables' | texte }}</dt><dd>{{ c.syntheseProgramme?.livrablesTotal ?? 0 }}</dd></div>
            <div><dt>{{ 'libelle.programme.kpi.tickets-ouverts' | texte }}</dt><dd>{{ c.statsExploitation?.ticketsOuverts ?? 0 }}</dd></div>
            <div><dt>{{ 'libelle.programme.kpi.kb-publies' | texte }}</dt><dd>{{ c.statsExploitation?.kbPublies ?? 0 }}</dd></div>
            <div><dt>{{ 'libelle.programme.kpi.outils' | texte }}</dt><dd>{{ c.statsExploitation?.outilsOperationnels ?? 0 }}</dd></div>
          </dl>
        }
      }
    </section>
  `,
})
export class ProgrammePage implements OnInit {
  protected readonly relais = inject(ProgrammeRelais);

  ngOnInit(): void {
    void this.relais.charger();
  }
}
