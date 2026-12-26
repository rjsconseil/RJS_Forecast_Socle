import { Injectable, computed, inject, signal } from '@angular/core';
import { texteDuSite } from '../core/textes';
import { traduireErreurTampon } from '../platform/tampon';
import {
  type ApercuAbandonEnveloppe,
  type DescriptionDuMoteur,
  type DetailEnveloppe,
  type EnveloppeVue,
  FinancerAcces,
  type OrganeDuMoteur,
  type RegleFinancement,
  type ReglesFinancement,
} from './financer-acces';

/**
 * Zone Tampon de l'application Financement : sépare la Présentation pure (`FinancerPage`) de l'accès CHUB (`FinancerAcces`).
 * Toute erreur serveur est traduite via `traduireErreurTampon`.
 */
@Injectable()
export class FinancerRelais {
  private readonly acces = inject(FinancerAcces);
  private readonly _moteur = signal<DescriptionDuMoteur | null>(null);
  private readonly _regles = signal<ReglesFinancement | null>(null);
  private readonly _enveloppes = signal<EnveloppeVue[] | null>(null);
  private readonly _detail = signal<DetailEnveloppe | null>(null);
  private readonly _apercuAbandon = signal<ApercuAbandonEnveloppe | null>(null);
  private readonly _actionEnCours = signal<string | null>(null);
  private readonly _erreur = signal<string | null>(null);
  private readonly _recherche = signal('');
  private readonly _filtreStatut = signal('');
  private readonly organes = computed(() => this._moteur()?.organs ?? []);

  readonly moteur = this._moteur.asReadonly();
  readonly regles = this._regles.asReadonly();
  readonly enveloppes = this._enveloppes.asReadonly();
  readonly detail = this._detail.asReadonly();
  readonly apercuAbandon = this._apercuAbandon.asReadonly();
  readonly actionEnCours = this._actionEnCours.asReadonly();
  readonly erreur = this._erreur.asReadonly();
  readonly recherche = this._recherche.asReadonly();
  readonly filtreStatut = this._filtreStatut.asReadonly();

  readonly statutsDisponibles = computed(() => {
    const vus = new Map<string, string>();
    for (const e of this._enveloppes() ?? []) {
      if (!vus.has(e.status)) vus.set(e.status, e.statusLabel);
    }
    return [...vus.entries()].map(([code, libelle]) => ({ code, libelle }));
  });

  readonly enveloppesFiltrees = computed(() => {
    const liste = this._enveloppes();
    if (!liste) return null;
    const terme = this._recherche().trim().toLowerCase();
    const statut = this._filtreStatut();
    return liste.filter((e) => {
      if (statut && e.status !== statut) return false;
      if (!terme) return true;
      return `${e.cible ?? ''} ${e.targetType} ${e.fundingSource ?? ''} ${e.statusLabel}`.toLowerCase().includes(terme);
    });
  });

  organesDe(partie: string): OrganeDuMoteur[] {
    return this.organes().filter((o) => o.part === partie);
  }

  definirRecherche(valeur: string): void {
    this._recherche.set(valeur);
  }

  definirStatut(statut: string): void {
    this._filtreStatut.set(statut);
  }

  formaterLevier(regle: RegleFinancement, valeur: unknown): string {
    if (typeof valeur === 'boolean') return texteDuSite(valeur ? 'libelle.financer.oui' : 'libelle.financer.non');
    const cle = String(valeur ?? '');
    return regle.choiceLabels?.[cle] ?? cle;
  }

  fermerDetail(): void {
    this._detail.set(null);
    this._apercuAbandon.set(null);
  }

  async lire(): Promise<void> {
    this._erreur.set(null);
    try {
      const [moteur, { enveloppes }, regles] = await Promise.all([
        this.acces.moteur(),
        this.acces.enveloppes(),
        this.acces.regles ? this.acces.regles() : Promise.resolve(null),
      ]);
      this._moteur.set(moteur);
      this._enveloppes.set(enveloppes);
      this._regles.set(regles);
    } catch (err) {
      this._erreur.set(traduireErreurTampon(err).messageUtilisateur);
    }
  }

  async ouvrirDetail(id: string): Promise<void> {
    this._erreur.set(null);
    this._apercuAbandon.set(null);
    try {
      this._detail.set(await this.acces.enveloppe(id));
    } catch (err) {
      this._erreur.set(traduireErreurTampon(err).messageUtilisateur);
    }
  }

  async simulerAbandon(id: string): Promise<void> {
    this._erreur.set(null);
    try {
      this._apercuAbandon.set(await this.acces.apercuAbandon(id));
    } catch (err) {
      this._erreur.set(traduireErreurTampon(err).messageUtilisateur);
    }
  }

  async arbitrerDepassement(
    overrunId: string,
    decision: 'approve' | 'refuse',
  ): Promise<void> {
    const detail = this._detail();
    const enveloppeId = detail?.envelope.id;
    const expectedRevision = detail?.overruns.find((o) => o.id === overrunId)?.revision;
    this._erreur.set(null);
    this._actionEnCours.set(overrunId);
    try {
      await this.acces.arbitrerDepassement(overrunId, decision, expectedRevision);
      if (enveloppeId) await this.ouvrirDetail(enveloppeId);
      await this.lire();
    } catch (err) {
      this._erreur.set(traduireErreurTampon(err).messageUtilisateur);
    } finally {
      this._actionEnCours.set(null);
    }
  }
}
