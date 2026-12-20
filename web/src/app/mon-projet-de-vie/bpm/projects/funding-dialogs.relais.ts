import { Injectable, computed, inject, signal } from '@angular/core';
import { texteDuSite } from '../../../core/rjsf-texte/textes';
import { BpmApi } from '../../../platform/connexion';
import type { BpmTaskCard, FundingSource, ProjectBudget } from '../../../platform/connexion';
import { creerRelaisAction } from '../../../platform/tampon';
import { cents } from '../../../core/format';

/** Les deux fenêtres modifient la même enveloppe et son numéro de version.
 * La page hôte relit le projet à réception de saved, sans deuxième rafraîchissement global. */
function commandeFinancement<T extends { revision: number }>(
  prefixeCle: string,
  conflit: () => string,
  executer: (commande: T, revision: number) => Promise<unknown>,
) {
  const validation = signal('');
  const action = creerRelaisAction({
    prefixeCle,
    revision: (commande: T) => commande.revision,
    rafraichirApresSucces: false,
    executer: async (commande, technique) => {
      await executer(commande, technique.expectedRevision!);
      return true;
    },
  });
  return {
    busy: action.enCours,
    error: computed(() => {
      if (validation()) return validation();
      return action.conflitVersion() ? conflit() : action.messageErreur() ?? '';
    }),
    refuser: (message: string) => {
      validation.set(message);
      return null;
    },
    enregistrer: (commande: T) => {
      validation.set('');
      return action.soumettre(commande);
    },
  };
}

/** Relais Zone Tampon de la fenêtre d'enveloppe (`bpm-envelope-dialog`). */
@Injectable()
export class BpmEnvelopeDialogRelais {
  private readonly bpm = inject(BpmApi);
  private readonly commande = commandeFinancement(
    'enveloppe',
    () => texteDuSite('libelle.bpm.funding-dialogs.le-projet-a-change-ailleurs-fermez'),
    (c: { budgetId: string; revision: number; total: number; source?: FundingSource }, revision) =>
      this.bpm.allocate(c.budgetId, c.total / 100, revision, c.source),
  );
  readonly busy = this.commande.busy;
  readonly error = this.commande.error;

  async save(b: ProjectBudget, total: number | null, source: FundingSource): Promise<string | null> {
    if (total === null || !Number.isFinite(total) || total < 0) {
      return this.commande.refuser(texteDuSite('libelle.bpm.funding-dialogs.indiquez-un-montant-positif-en-euros'));
    }
    const ok = await this.commande.enregistrer({
      budgetId: b.budgetId, revision: b.revision, total, source: source !== (b.fundingSource ?? 'cycle') ? source : undefined,
    });
    if (!ok) return null;
    return texteDuSite(
      source === 'patrimoine' ? 'libelle.bpm.funding-dialogs.enveloppe-financee-par-le-patrimoine' : 'libelle.bpm.funding-dialogs.enveloppe-financee-par-le-budget',
      { libelle: b.name, montant: cents(total) },
    );
  }
}

/** Relais Zone Tampon de la fenêtre de part de tâche (`bpm-task-share-dialog`). */
@Injectable()
export class BpmTaskShareDialogRelais {
  private readonly bpm = inject(BpmApi);
  private readonly commande = commandeFinancement(
    'part-tache',
    () => texteDuSite('libelle.bpm.funding-dialogs.le-projet-a-change-ailleurs-fermez-2'),
    (c: { budgetId: string; revision: number; taskId: string; value: number | null; overrun: number }, revision) =>
      this.bpm.setTaskShare(c.budgetId, c.taskId, c.value, revision, c.overrun > 0 ? { authorizeOverrun: true } : {}),
  );
  readonly busy = this.commande.busy;
  readonly error = this.commande.error;

  async save(b: ProjectBudget, t: BpmTaskCard, value: number | null | 'invalid', overrun: number): Promise<string | null> {
    if (value === 'invalid' || (typeof value === 'number' && (!Number.isFinite(value) || value < 0))) {
      return this.commande.refuser(texteDuSite('libelle.bpm.funding-dialogs.indiquez-une-part-positive-en-euros'));
    }
    const ok = await this.commande.enregistrer({ budgetId: b.budgetId, revision: b.revision, taskId: t.task.id, value, overrun });
    if (!ok) return null;
    return value === null
      ? texteDuSite('libelle.bpm.funding-dialogs.part-de-titre-retiree', { titre: t.task.title })
      : `Part de « ${t.task.title} » portée à ${cents(Math.round(value * 100))}${overrun ? `, dont ${cents(overrun)} autorisés en dépassement` : ''}.`;
  }
}
