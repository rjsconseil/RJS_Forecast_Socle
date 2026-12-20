import { Injectable, inject, signal } from '@angular/core';
import { texteDuSite } from '../../../core/rjsf-texte/textes';
import { cents } from '../../../core/format';
import { BpmApi } from '../../../platform/connexion';
import { traduireErreurTampon } from '../../../platform/tampon';
import { capInput } from './caps';

/** Relais Zone Tampon de la fenêtre de plafond d'un poste (`bpm-cap-dialog`). */
@Injectable()
export class BpmCapDialogRelais {
  private readonly bpm = inject(BpmApi);
  readonly busy = signal(false);
  readonly error = signal<string | null>(null);

  async save(center: { ref: string; label: string } | null, revision: number, value: string | null, onSaved: (msg: string) => void): Promise<void> {
    if (!center || this.busy()) return;
    const cap = value === null ? null : capInput(value);
    if (cap === undefined) {
      this.error.set(texteDuSite('libelle.budget.plafond.montant-positif-attendu-ou-vide-pour'));
      return;
    }
    this.busy.set(true);
    this.error.set(null);
    try {
      await this.bpm.setCaps({ expectedRevision: revision, caps: { [center.ref]: cap }, merge: true });
      onSaved(
        cap === null
          ? texteDuSite('libelle.budget.plafond.plafond-du-poste-libelle-retire', { libelle: center.label })
          : texteDuSite('libelle.budget.plafond.plafond-du-poste-libelle-montant-par', { libelle: center.label, montant: cents(Math.round(cap * 100)) }),
      );
    } catch (e) {
      const err = traduireErreurTampon(e);
      this.error.set(err.conflitVersion ? texteDuSite('libelle.budget.plafond.les-plafonds-ont-change-entre-temps') : err.messageUtilisateur);
    } finally {
      this.busy.set(false);
    }
  }
}
