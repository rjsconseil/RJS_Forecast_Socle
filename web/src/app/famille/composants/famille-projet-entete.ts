import { ChangeDetectionStrategy, Component, input } from '@angular/core';
import { CentsPipe, PercentPipe, ShortDatePipe } from '../../core/format';
import { TextePipe } from '../../core/textes';
import { MetricTilesComponent } from '../../shared/metric-tiles.component';
import { FamilleCodePipe, tuilesDuProjet, type ProjetVue } from '../tampon';

/** L'état d'un projet, visible quel que soit l'onglet : statut, dates, équipe, avancement et quatre chiffres. */
@Component({
  selector: 'famille-projet-entete',
  changeDetection: ChangeDetectionStrategy.OnPush,
  imports: [TextePipe, CentsPipe, PercentPipe, ShortDatePipe, FamilleCodePipe, MetricTilesComponent],
  template: `
    @let p = vue().projet;
    @let c = p.chiffres;
    <section class="astra-card fam-entete" [attr.aria-label]="p.titre">
      <div class="fam-entete-ligne">
        <span class="fam-etat" [attr.data-ton]="p.statut === 'en_cours' ? 'succes' : p.statut === 'preparation' ? 'attente' : 'neutre'">{{ p.statut | familleCode: 'familleStatutProjet' }}</span>
        <span>{{ p.gabarit | familleCode: 'familleGabarit' }}</span>
        @if (p.debut) { <span>{{ p.debut | shortDate }}@if (p.fin) { – {{ p.fin | shortDate }} }</span> }
        @if (c.joursAvantDepart !== null && c.joursAvantDepart > 0) { <span>{{ 'libelle.famille.projet.dans-jours' | texte: { nombre: c.joursAvantDepart } }}</span> }
        @if (p.responsable) { <span>{{ 'libelle.famille.projet.mene-par' | texte: { nom: p.responsable } }}</span> }
      </div>
      @if (p.description) { <p>{{ p.description }}</p> }
      @if (c.avancement !== null) {
        <div class="fam-avancement"><span>{{ 'libelle.commun.avancement' | texte }}</span><progress class="fam-jauge" [value]="c.avancement" max="100" [attr.aria-label]="'libelle.commun.avancement' | texte"></progress><b>{{ c.avancement | pct }}</b><small>{{ 'libelle.famille.projet.etapes' | texte: { faites: c.etapesFaites, total: c.etapesTotal } }}</small></div>
      }
      <p class="fam-participants">@for (x of vue().participants; track x.membreId) { <span>{{ x.nom }}@if (x.cagnotteViseeCents) { · {{ x.cagnotteViseeCents | cents }} }</span> }</p>
    </section>
    @if (c.depassementCents > 0) { <p class="fam-message" data-ton="danger">{{ 'libelle.famille.effet.enveloppe-depassee' | texte: { montant: c.depassementCents } }}</p> }
    <rjs-metric-tiles [label]="'libelle.famille.projet.chiffres' | texte" [tiles]="tuiles(c)" />
  `,
})
export class FamilleProjetEntete { readonly vue = input.required<ProjetVue>(); protected readonly tuiles = tuilesDuProjet; }
