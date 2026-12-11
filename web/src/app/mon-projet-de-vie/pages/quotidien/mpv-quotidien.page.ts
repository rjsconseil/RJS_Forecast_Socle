import { ChangeDetectionStrategy, Component, computed, inject, linkedSignal } from '@angular/core';
import { Router, RouterLink } from '@angular/router';
import { CentsPipe, ShortDatePipe, SignedCentsPipe } from '../../../core/format';
import { BpmApi } from '../../../bpm/contrat-interface/ecrans';
import type { EtatDEtape, LifeEtape } from '../../../bpm/contrat-interface/ecrans';
import { BpmPageContext, BpmQuickSettle, BpmState, bpmLoader } from '../../../bpm/contrat-interface/ecrans';
import { BpmAmount } from '../../../bpm/contrat-interface/ecrans';
import { mpvEtape, mpvNomDEtape, mpvUrl } from '../../mpv-parcours';
import { PageToolbar, type PageFocus } from '../../../shared/page-toolbar.component';
import { FigureLabelPipe } from '../../../core/figure-labels';
import { TextePipe, texteDuSite } from '../../../core/textes';

/** Ton du bandeau « prochaine étape » selon l'état que le serveur donne à l'étape. */
const TON: Record<EtatDEtape, NonNullable<PageFocus['tone']>> = { 'a-faire': 'warning', 'a-surveiller': 'info', 'a-jour': 'success' };

/** Une étape du parcours telle que la page la montre : l'état du serveur, plus son nom, son rôle et son adresse. */
export interface EtapeAffichee extends LifeEtape {
  nom: string;
  role: string;
  icone: string;
  teinte: string;
  lien: string;
  prochaine: boolean;
}

/**
 * Mon quotidien : la page principale de Mon projet de vie. Tout le parcours en part et y revient.
 * 1. Où j'en suis : le cycle lu (ID, dates, jours restants) et son solde prévu.
 * 2. Mon parcours : les cinq étapes, leur état et la prochaine à faire (bloc `parcours` du serveur, aucun calcul ici).
 * 3. Les chiffres clés du registre : budget du cycle, patrimoine à date, reste vers le patrimoine visé.
 * 4. Les règlements à traiter, réglables sur place.
 */
@Component({
  selector: 'mpv-quotidien',
  changeDetection: ChangeDetectionStrategy.OnPush,
  imports: [TextePipe, FigureLabelPipe, RouterLink, PageToolbar, BpmState, BpmQuickSettle, BpmAmount, CentsPipe, SignedCentsPipe, ShortDatePipe],
  providers: [BpmPageContext],
  templateUrl: './mpv-quotidien.page.html',
  styleUrl: './mpv-quotidien.page.scss',
})
export class MpvQuotidienPage {
  /** Adresses de l'interface (`/mon-projet-de-vie/…`). */
  protected readonly url = mpvUrl;
  protected readonly ctx = inject(BpmPageContext);
  private readonly api = inject(BpmApi);
  private readonly router = inject(Router);
  protected readonly life = bpmLoader(this.ctx.period, period => this.api.lifeManagement(period));

  /** Les cinq étapes, dans l'ordre du parcours, avec ce que le serveur en dit. */
  protected readonly etapes = computed((): EtapeAffichee[] => {
    const p = this.life.data()?.parcours;
    if (!p) return [];
    return p.etapes.map(e => {
      const etape = mpvEtape(e.cle);
      return { ...e, nom: mpvNomDEtape(etape), role: etape.role, icone: etape.icone, teinte: etape.teinte, lien: mpvUrl(etape.pages[0].slug), prochaine: e.cle === p.prochaine };
    });
  });

  /** La prochaine étape à faire, choisie par le serveur. */
  protected readonly prochaine = computed(() => this.etapes().find(e => e.prochaine) ?? null);

  /** Le bandeau d'outils dit la prochaine étape et y mène. */
  protected readonly focus = computed((): PageFocus | null => {
    const e = this.prochaine();
    return e ? { title: texteDuSite('libelle.mpv.quotidien.prochaine-etape', { etape: e.nom }), detail: e.texte, tone: TON[e.etat] } : null;
  });

  protected readonly dueView = linkedSignal({
    source: () => [this.ctx.userId(), this.ctx.period()],
    computation: () => ({ lateOnly: false }),
  });

  /** Les règlements à traiter : tous, ou seulement ceux en retard. */
  protected readonly dues = computed(() => {
    const all = this.life.data()?.dueSoon.lines ?? [];
    return this.dueView().lateOnly ? all.filter(line => line.status === 'late') : all;
  });

  protected showLateOnly(lateOnly: boolean): void {
    this.dueView.set({ lateOnly });
  }

  protected openLine(id: string): void {
    void this.router.navigate([mpvUrl('mouvements')], { queryParams: { ligne: id } });
  }
}
