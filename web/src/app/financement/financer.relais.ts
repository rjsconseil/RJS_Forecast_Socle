import { Injectable, computed, inject, signal } from '@angular/core';
import { traduireErreurTampon } from '../platform/tampon';
import { type DescriptionDuMoteur, type DetailEnveloppe, type EnveloppeVue, FinancerAcces, type OrganeDuMoteur } from './financer-acces';

/**
 * Zone Tampon de l'application Financement : sépare la Présentation pure (`FinancerPage`) de l'accès CHUB (`FinancerAcces`).
 * Toute erreur serveur est traduite via `traduireErreurTampon`.
 */
@Injectable()
export class FinancerRelais {
  private readonly acces = inject(FinancerAcces);
  private readonly _moteur = signal<DescriptionDuMoteur | null>(null);
  private readonly _enveloppes = signal<EnveloppeVue[] | null>(null);
  private readonly _detail = signal<DetailEnveloppe | null>(null);
  private readonly _erreur = signal<string | null>(null);
  private readonly organes = computed(() => this._moteur()?.organs ?? []);

  readonly moteur = this._moteur.asReadonly();
  readonly enveloppes = this._enveloppes.asReadonly();
  readonly detail = this._detail.asReadonly();
  readonly erreur = this._erreur.asReadonly();

  organesDe(partie: string): OrganeDuMoteur[] {
    return this.organes().filter((o) => o.part === partie);
  }

  fermerDetail(): void {
    this._detail.set(null);
  }

  async lire(): Promise<void> {
    this._erreur.set(null);
    try {
      const [moteur, { enveloppes }] = await Promise.all([this.acces.moteur(), this.acces.enveloppes()]);
      this._moteur.set(moteur);
      this._enveloppes.set(enveloppes);
    } catch (err) {
      this._erreur.set(traduireErreurTampon(err).messageUtilisateur);
    }
  }

  async ouvrirDetail(id: string): Promise<void> {
    this._erreur.set(null);
    try {
      this._detail.set(await this.acces.enveloppe(id));
    } catch (err) {
      this._erreur.set(traduireErreurTampon(err).messageUtilisateur);
    }
  }
}
