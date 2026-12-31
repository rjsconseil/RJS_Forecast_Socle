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

  /** Rang de la fiche demandée : la réponse d'une fiche quittée n'écrase pas celle qu'on regarde. */
  private demandeDetail = 0;

  fermerDetail(): void {
    this.demandeDetail++;
    this._detail.set(null);
    this._apercuAbandon.set(null);
  }

  async lire(): Promise<void> {
    this._erreur.set(null);
    // Chaque lecture compte pour elle-même : une panne de la description du moteur ne cache pas les enveloppes.
    const [moteur, enveloppes, regles] = await Promise.allSettled([
      this.acces.moteur(),
      this.acces.enveloppes(),
      this.acces.regles ? this.acces.regles() : Promise.resolve(null),
    ]);
    if (moteur.status === 'fulfilled') this._moteur.set(moteur.value);
    if (enveloppes.status === 'fulfilled') this._enveloppes.set(enveloppes.value.enveloppes);
    if (regles.status === 'fulfilled') this._regles.set(regles.value);
    const panne = [enveloppes, moteur, regles].find((r) => r.status === 'rejected');
    if (panne) this._erreur.set(traduireErreurTampon(panne.reason).messageUtilisateur);
  }

  /** « Relire » : la liste, et la fiche ouverte. */
  async relire(): Promise<void> {
    const ouverte = this._detail()?.envelope.id;
    await this.lire();
    if (ouverte && this._detail()?.envelope.id === ouverte) await this.ouvrirDetail(ouverte);
  }

  async ouvrirDetail(id: string): Promise<void> {
    this._erreur.set(null);
    this._apercuAbandon.set(null);
    const demande = ++this.demandeDetail;
    try {
      const detail = await this.acces.enveloppe(id);
      if (demande === this.demandeDetail) this._detail.set(detail);
    } catch (err) {
      if (demande === this.demandeDetail) this._erreur.set(traduireErreurTampon(err).messageUtilisateur);
    }
  }

  async simulerAbandon(id: string): Promise<void> {
    this._erreur.set(null);
    const demande = this.demandeDetail;
    try {
      const apercu = await this.acces.apercuAbandon(id);
      if (demande === this.demandeDetail) this._apercuAbandon.set(apercu);
    } catch (err) {
      if (demande === this.demandeDetail) this._erreur.set(traduireErreurTampon(err).messageUtilisateur);
    }
  }

  readonly peutFacturerDepassements = computed(() =>
    (this._detail()?.overruns ?? []).some((o) => o.status === 'approved'),
  );

  private async executerSurDetail(cleAction: string, action: () => Promise<unknown>): Promise<void> {
    const enveloppeId = this._detail()?.envelope.id;
    this._erreur.set(null);
    this._actionEnCours.set(cleAction);
    try {
      await action();
      await this.lire();
      if (enveloppeId && this._detail()?.envelope.id === enveloppeId) await this.ouvrirDetail(enveloppeId);
    } catch (err) {
      this._erreur.set(traduireErreurTampon(err).messageUtilisateur);
    } finally {
      this._actionEnCours.set(null);
    }
  }

  async arbitrerDepassement(
    overrunId: string,
    decision: 'approve' | 'refuse',
  ): Promise<void> {
    const expectedRevision = this._detail()?.overruns.find((o) => o.id === overrunId)?.revision;
    await this.executerSurDetail(overrunId, () => this.acces.arbitrerDepassement(overrunId, decision, expectedRevision));
  }

  async facturerDepassements(): Promise<void> {
    const enveloppeId = this._detail()?.envelope.id;
    if (!enveloppeId) return;
    await this.executerSurDetail('facturer', () => this.acces.facturerDepassements(enveloppeId));
  }

  async arbitrerDemande(requestId: string, decision: 'approve' | 'refuse'): Promise<void> {
    const detail = this._detail();
    const expectedRevision = detail?.requests.find((r) => r.id === requestId)?.revision;
    const expectedEnvelopeRevision = detail?.envelope.revision;
    await this.executerSurDetail(requestId, () =>
      this.acces.arbitrerDemande(requestId, decision, expectedRevision, expectedEnvelopeRevision),
    );
  }

  async declencherRetour(returnId: string): Promise<void> {
    const expectedRevision = this._detail()?.returns.find((r) => r.id === returnId)?.revision;
    await this.executerSurDetail(returnId, () => this.acces.declencherRetour(returnId, expectedRevision));
  }

  async libererEnveloppe(): Promise<void> {
    const env = this._detail()?.envelope;
    if (!env) return;
    await this.executerSurDetail('liberer', () => this.acces.libererEnveloppe(env.id, env.revision));
  }

  async reprendreEnveloppe(): Promise<void> {
    const env = this._detail()?.envelope;
    if (!env) return;
    await this.executerSurDetail('reprendre', () => this.acces.reprendreEnveloppe(env.id, env.revision));
  }

  async cloturerEnveloppe(): Promise<void> {
    const env = this._detail()?.envelope;
    if (!env) return;
    await this.executerSurDetail('cloturer', () => this.acces.cloturerEnveloppe(env.id, env.revision));
  }
}
