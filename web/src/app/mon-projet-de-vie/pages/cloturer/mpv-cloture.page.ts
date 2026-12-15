import { ChangeDetectionStrategy, Component } from '@angular/core';
import { texteDuSite } from '../../../core/rjsf-texte/textes';
import { CentsPipe, SignedCentsPipe, signedCents, PercentPipe } from '../../../core/format';
import { TextePipe } from '../../../core/textes';
import {
  BpmAmount, BpmClosingBoxes, BpmClosingCap, BpmClosingController, BpmClosingDecision, BpmClosingResolution,
  BpmClosingTable, BpmEntryFlow, BpmLineDetail, BpmPageContext, BpmPageFrame, BpmRouterLink, BpmState,
  type ClosingGroup, type ClosingPoint,
} from '../../../bpm/contrat-interface/ecrans';
import { mpvUrl } from '../../mpv-parcours';
import { MpvClotureJournal } from './mpv-cloture-journal';

/** Clés des textes (fork de Mon projet de vie), écrites à l’affichage. */
const STEP_TEXT: Record<ClosingGroup, string> = {
  income: 'libelle.cycles.validation.chaque-entree-prevue-du-cycle-est',
  charges: 'libelle.cycles.validation.chaque-charge-prevue-du-cycle-est',
  projects: 'libelle.cycles.validation.les-depenses-et-les-gains-prevus',
  decisions: 'libelle.cycles.validation.les-parts-de-budget-demandees-et',
};

/**
 * Clôture du cycle (Mon projet de vie) : délègue toute la logique métier à `BpmClosingController`
 * (contrat d'interface) et ne porte que son gabarit, ses liens `/mon-projet-de-vie/…` et ses libellés forkés.
 */
@Component({
  selector: 'mpv-cloture',
  changeDetection: ChangeDetectionStrategy.OnPush,
  providers: [BpmPageContext],
  imports: [
    TextePipe, BpmPageFrame, BpmState, BpmRouterLink, BpmAmount, BpmLineDetail, BpmEntryFlow,
    BpmClosingBoxes, BpmClosingTable, BpmClosingResolution, MpvClotureJournal, BpmClosingDecision, BpmClosingCap,
    CentsPipe, SignedCentsPipe, PercentPipe,
  ],
  templateUrl: './mpv-cloture.page.html',
  styleUrls: ['./mpv-cloture.page.scss'],
})
export class MpvCloturePage extends BpmClosingController {
  protected readonly stepText = STEP_TEXT;
  /** Adresses de l'interface (`/mon-projet-de-vie/…`). */
  protected readonly url = mpvUrl;

  protected override whereTo(p: ClosingPoint): { path: string; query: Record<string, string | null>; label: string } | null {
    if (p.kind === 'decision') return { path: mpvUrl('reglements'), query: {}, label: texteDuSite('libelle.cycles.cloture.accorder-ou-refuser-dans-les-reglements') };
    if (p.group === 'projects' && p.project) return { path: `/mon-projet-de-vie/projets/${p.project.coreProjectId}`, query: { ligne: p.lineId }, label: texteDuSite('libelle.cycles.cloture.valider-dans-le-projet') };
    return { path: mpvUrl('mouvements'), query: { ligne: p.lineId }, label: p.direction === 'income' ? texteDuSite('libelle.cycles.cloture.recevoir-dans-les-echeances') : texteDuSite('libelle.cycles.cloture.regler-dans-les-echeances') };
  }

  protected override deferNotice(label: string, periodLabel: string, targetLabel: string | null): string {
    return targetLabel
      ? texteDuSite('libelle.mpv.cloturer.cloture.libelle-nest-pas-valide-dans-cycle', { libelle: label, cycle: periodLabel, cible: targetLabel })
      : texteDuSite('libelle.mpv.cloturer.cloture.libelle-reste-a-traiter-dans-cycle', { libelle: label, cycle: periodLabel });
  }

  protected override finalizeNotice(periodLabel: string, result: number, nextLabel: string, deferredCount: number): string {
    const deferred = deferredCount ? texteDuSite('libelle.mpv.cloturer.cloture.points-reportes', { nombre: deferredCount }) : '';
    return texteDuSite('libelle.mpv.cloturer.cloture.cycle-est-cloture-montant-capitalises', {
      cycle: periodLabel,
      montant: signedCents(Math.round(result * 100)),
      suivant: nextLabel,
      reports: deferred,
    });
  }

  protected override runningFocusTitle(periodLabel: string, openCount: number): string {
    return texteDuSite('libelle.mpv.cloturer.cloture.points-a-valider', { cycle: periodLabel, nombre: openCount });
  }
}
