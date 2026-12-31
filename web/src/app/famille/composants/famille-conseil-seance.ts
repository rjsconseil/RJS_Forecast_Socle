import { ChangeDetectionStrategy, Component, DestroyRef, ElementRef, computed, effect, inject, input, signal, untracked, viewChild } from '@angular/core';
import { TextePipe, texteDuSite } from '../../core/textes';
import { FamilleConseil, FamillePortraits, FamilleVoix, type TempsVu } from '../tampon';
import { FamilleConseilComptes } from './famille-conseil-comptes';
import { FamilleConseilDecisions } from './famille-conseil-decisions';
import { FamilleConseilMois } from './famille-conseil-mois';
import { FamilleConseilTrace } from './famille-conseil-trace';
import { FamilleDodos } from './famille-dodos';
import { FamilleEquipe } from './famille-equipe';
import { FamilleConseilRien } from './famille-conseil-rien';
import { FamilleVisage } from './famille-visage';

/** La réunion : une seule question à l'écran, qui la présente, de quoi en parler, puis la suivante. Peut se montrer en grand écran. */
@Component({
  selector: 'famille-conseil-seance',
  changeDetection: ChangeDetectionStrategy.OnPush,
  imports: [TextePipe, FamilleConseilComptes, FamilleConseilDecisions, FamilleConseilMois, FamilleConseilRien, FamilleConseilTrace, FamilleDodos, FamilleEquipe, FamilleVisage],
  templateUrl: './famille-conseil-seance.html',
  host: { class: 'fam-seance', '(document:fullscreenchange)': 'agrandi.set(estAgrandi())' },
})
export class FamilleConseilSeance {
  protected readonly c = inject(FamilleConseil);
  protected readonly voix = inject(FamilleVoix);
  private readonly portraits = inject(FamillePortraits);
  private readonly element = inject<ElementRef<HTMLElement>>(ElementRef);
  private readonly question = viewChild.required<ElementRef<HTMLElement>>('question');
  readonly temps = input.required<TempsVu>();

  /** « C'est Chloé qui présente » : la personne connectée se voit dire que c'est à elle. */
  protected readonly presente = computed(() => {
    const { qui } = this.temps();
    if (!qui) return texteDuSite('libelle.famille.conseil.ensemble');
    return qui === this.c.foyer.moi()?.id ? texteDuSite('libelle.famille.conseil.c-est-a-toi') : texteDuSite('libelle.famille.conseil.c-est', { nom: this.portraits.de(qui).nom });
  });
  protected readonly peutAgrandir = document.fullscreenEnabled;
  protected readonly estAgrandi = () => !!document.fullscreenElement;
  protected readonly agrandi = signal(this.estAgrandi());

  constructor() {
    // Une nouvelle question : on la montre du début, et un lecteur d'écran la lit.
    const question = computed(() => this.temps().id);
    effect(() => {
      if (!question()) return;
      untracked(() => {
        this.voix.taire();
        this.question().nativeElement.focus({ preventScroll: true });
        this.element.nativeElement.scrollIntoView?.({ block: 'start' });
      });
    });
    inject(DestroyRef).onDestroy(() => { this.voix.taire(); if (this.estAgrandi()) void document.exitFullscreen(); });
  }

  protected agrandir(): void {
    if (this.estAgrandi()) void document.exitFullscreen();
    else void this.element.nativeElement.closest('famille-cadre')?.requestFullscreen();
  }
  protected ecouter(): void {
    if (this.voix.parle()) { this.voix.taire(); return; }
    const { question, dit, pistes } = this.temps();
    this.voix.lire([texteDuSite(question), dit, ...pistes.map((p) => texteDuSite(p))].join(' '));
  }
}
