import { computed, Directive, inject, signal } from '@angular/core';
import { BpmApi, BpmPageContext, creerLectureTampon } from '../../bpm/contrat-interface/connexion';
import type { MeteoSignal, SignalHealth } from '../../bpm/contrat-interface/connexion';
import { mpvUrl } from '../../mpv-parcours';
import { TargetNavigation, type ResolvedTarget } from '../../../platform/target';

/** Ordre de lecture des signaux : ce qui appelle un geste d'abord. */
const RANG: Record<SignalHealth, number> = { alert: 0, watch: 1, unknown: 2, ok: 3 };

/**
 * Météo et prévisions : ce qui demande attention aujourd'hui, ce que donneront les prochains cycles et ce que
 * l'épargne demande. Trois lectures du serveur, indépendantes : l'une peut échouer sans cacher les autres.
 */
@Directive()
export abstract class MpvPrevisionsController {
  protected readonly url = mpvUrl;
  protected readonly ctx = inject(BpmPageContext);
  private readonly api = inject(BpmApi);
  private readonly cibles = inject(TargetNavigation);

  protected readonly horizon = signal(3);
  protected readonly meteo = creerLectureTampon(() => 0, () => this.api.meteo());
  protected readonly tresorerie = creerLectureTampon(this.horizon, cycles => this.api.financialOutlook(cycles));
  protected readonly directives = creerLectureTampon(() => 0, () => this.api.directives());

  private readonly signaux = computed(() => (this.meteo.data()?.sections ?? []).flatMap(section => section.signals));
  protected readonly aTraiter = computed(() => this.signaux().filter(s => s.health !== 'ok').sort((a, b) => RANG[a.health] - RANG[b.health]));
  protected readonly enRegle = computed(() => this.signaux().filter(s => s.health === 'ok'));
  /** Dépenses de projets sans enveloppe : listées ailleurs, jamais comptées dans la prévision. */
  protected readonly sansEnveloppe = computed(() => (this.tresorerie.data()?.pending ?? []).filter(ligne => ligne.awaitingEnvelope).length);

  protected destination(signal: MeteoSignal): ResolvedTarget | null {
    return this.cibles.resolve(signal.target, signal.link);
  }
}
