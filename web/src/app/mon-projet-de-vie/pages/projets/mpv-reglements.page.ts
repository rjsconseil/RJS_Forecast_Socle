import { ChangeDetectionStrategy, Component, computed, inject, signal } from '@angular/core';
import { RouterLink } from '@angular/router';
import { CentsPipe } from '../../../core/format';
import { TextePipe } from '../../../core/textes';
import { mpvUrl } from '../../mpv-parcours';
import { BpmApi } from '../../../bpm/contrat-interface/ecrans';
import type { ReglementsCycle } from '../../../bpm/contrat-interface/ecrans';
import { BpmPageContext, BpmState, bpmLoader } from '../../../bpm/contrat-interface/ecrans';
import { PageToolbar } from '../../../shared/page-toolbar.component';

/** Nombres de cycles proposés (le serveur borne de 1 à 12). */
const NOMBRES_DE_CYCLES = [3, 6, 12] as const;

/**
 * Règlements par cycle (Mes projets) : pour chaque projet de la vie, ce qui lui est attribué, ce qui a été réglé
 * à chacun des derniers cycles, ce qui est prévu au cycle suivant et ce qu'il reste, séparé selon la source de
 * financement (budget du cycle / patrimoine). Tous les montants viennent du serveur : aucun calcul à l'écran.
 */
@Component({
  selector: 'mpv-reglements',
  changeDetection: ChangeDetectionStrategy.OnPush,
  imports: [TextePipe, RouterLink, PageToolbar, BpmState, CentsPipe],
  providers: [BpmPageContext],
  templateUrl: './mpv-reglements.page.html',
  styleUrl: './mpv-reglements.page.scss',
})
export class MpvReglementsPage {
  /** Adresses de l'interface (`/mon-projet-de-vie/…`). */
  protected readonly url = mpvUrl;
  protected readonly ctx = inject(BpmPageContext);
  private readonly api = inject(BpmApi);
  protected readonly nombres = NOMBRES_DE_CYCLES;
  protected readonly nombre = signal<number>(NOMBRES_DE_CYCLES[0]);
  protected readonly lecture = bpmLoader(() => this.nombre(), n => this.api.reglementsParCycle(n));

  /** Colonnes des cycles : les cycles lus, puis le cycle suivant (prévu). */
  protected readonly colonnes = computed<ReglementsCycle[]>(() => {
    const d = this.lecture.data();
    return d ? [...d.cycles, ...(d.prochain ? [d.prochain] : [])] : [];
  });
  /** ID du cycle en cours, rappelé sous le réglé du cycle. */
  protected readonly enCours = computed(() => this.lecture.data()?.cycles.find(c => c.etat === 'en-cours') ?? null);

  protected choisir(valeur: string) {
    this.nombre.set(Number(valeur));
  }
}
