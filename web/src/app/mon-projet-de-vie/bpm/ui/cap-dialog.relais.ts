import { Injectable, inject } from '@angular/core';
import { texteDuSite } from '../../../core/rjsf-texte/textes';
import { cents } from '../../../core/format';
import { BpmApi } from '../../../platform/connexion';
import { creerEcriture } from '../../../platform/tampon';
import { capInput } from './caps';

/** Relais Zone Tampon de la fenêtre de plafond d'un poste (`bpm-cap-dialog`). */
@Injectable()
export class BpmCapDialogRelais {
  private readonly bpm = inject(BpmApi);
  private readonly ecriture = creerEcriture<string | null>(null, (e) =>
    e.conflitVersion ? texteDuSite('libelle.budget.plafond.les-plafonds-ont-change-entre-temps') : e.messageUtilisateur);
  readonly busy = this.ecriture.enCours;
  readonly error = this.ecriture.erreur;

  /** Nouvelle saisie : le refus précédent ne la concerne plus. */
  effacerErreur(): void {
    this.ecriture.signaler(null);
  }

  async save(center: { ref: string; label: string } | null, revision: number, value: string | null, onSaved: (msg: string) => void): Promise<void> {
    if (!center || this.busy()) return;
    const cap = value === null ? null : capInput(value);
    if (cap === undefined) {
      this.ecriture.signaler(texteDuSite('libelle.budget.plafond.montant-positif-attendu-ou-vide-pour'));
      return;
    }
    await this.ecriture.lancer(async () => {
      await this.bpm.setCaps({ expectedRevision: revision, caps: { [center.ref]: cap }, merge: true });
      onSaved(
        cap === null
          ? texteDuSite('libelle.budget.plafond.plafond-du-poste-libelle-retire', { libelle: center.label })
          : texteDuSite('libelle.budget.plafond.plafond-du-poste-libelle-montant-par', { libelle: center.label, montant: cents(Math.round(cap * 100)) }),
      );
    });
  }
}
