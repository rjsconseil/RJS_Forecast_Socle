import { Injectable, inject, signal } from '@angular/core';
import { texteDuSite } from '../../../core/rjsf-texte/textes';
import { BpmApi } from '../../../platform/connexion';
import type { BpmTaskCard, FundingSource, ProjectBudget } from '../../../platform/connexion';
import { traduireErreurTampon } from '../../../platform/tampon';
import { cents } from '../../../core/format';

/** Relais Zone Tampon de la fenêtre d'enveloppe (`bpm-envelope-dialog`). */
@Injectable()
export class BpmEnvelopeDialogRelais {
  private readonly bpm = inject(BpmApi);
  readonly busy = signal(false);
  readonly error = signal('');

  async save(b: ProjectBudget, total: number | null, source: FundingSource): Promise<string | null> {
    if (total === null || total < 0) {
      this.error.set(texteDuSite('libelle.bpm.funding-dialogs.indiquez-un-montant-positif-en-euros'));
      return null;
    }
    this.busy.set(true);
    this.error.set('');
    try {
      await this.bpm.allocate(b.budgetId, total / 100, b.revision, source !== (b.fundingSource ?? 'cycle') ? source : undefined);
      return texteDuSite(
        source === 'patrimoine' ? 'libelle.bpm.funding-dialogs.enveloppe-financee-par-le-patrimoine' : 'libelle.bpm.funding-dialogs.enveloppe-financee-par-le-budget',
        { libelle: b.name, montant: cents(total) },
      );
    } catch (e) {
      const err = traduireErreurTampon(e);
      this.error.set(err.conflitVersion ? texteDuSite('libelle.bpm.funding-dialogs.le-projet-a-change-ailleurs-fermez') : err.messageUtilisateur);
      return null;
    } finally {
      this.busy.set(false);
    }
  }
}

/** Relais Zone Tampon de la fenêtre de part de tâche (`bpm-task-share-dialog`). */
@Injectable()
export class BpmTaskShareDialogRelais {
  private readonly bpm = inject(BpmApi);
  readonly busy = signal(false);
  readonly error = signal('');

  async save(b: ProjectBudget, t: BpmTaskCard, value: number | null | 'invalid', overrun: number): Promise<string | null> {
    if (value === 'invalid' || (typeof value === 'number' && value < 0)) {
      this.error.set(texteDuSite('libelle.bpm.funding-dialogs.indiquez-une-part-positive-en-euros'));
      return null;
    }
    this.busy.set(true);
    this.error.set('');
    try {
      await this.bpm.setTaskShare(b.budgetId, t.task.id, value, b.revision, overrun > 0 ? { authorizeOverrun: true } : {});
      return value === null
        ? texteDuSite('libelle.bpm.funding-dialogs.part-de-titre-retiree', { titre: t.task.title })
        : `Part de « ${t.task.title} » portée à ${cents(Math.round(value * 100))}${overrun ? `, dont ${cents(overrun)} autorisés en dépassement` : ''}.`;
    } catch (e) {
      const err = traduireErreurTampon(e);
      this.error.set(err.conflitVersion ? texteDuSite('libelle.bpm.funding-dialogs.le-projet-a-change-ailleurs-fermez-2') : err.messageUtilisateur);
      return null;
    } finally {
      this.busy.set(false);
    }
  }
}
