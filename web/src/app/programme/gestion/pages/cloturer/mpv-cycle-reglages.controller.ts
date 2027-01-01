import { computed, DestroyRef, inject, OnInit, signal, Directive } from '@angular/core';
import { ApiError, toApiError } from '../../../../core/api.service';
import { BpmDashboard, Closure, type CycleFrequency } from '../../../../core/models';
import { euros } from '../../../../core/format';
import { texteDuSite } from '../../../../core/textes';
import { PageResult } from '../../../../shared/page-toolbar.component';
import { MpvAcces, creerEcriture, creerLectureTampon, TamponBrouillons } from '../../contrats/connexion';
import { BpmPageFocus, BPM_CORE_LINKS } from '../../contrats/cycle-reglages';
import { localDay } from '../../ui/local-day';
import { inputValue } from '../../../../shared/dom-events';

/**
 * Mon projet de vie, étape 4 « Clôturer le cycle » › Réglages du cycle : copie de la vue « cycle » des réglages de BPM
 * (bpm/settings.*, vue `settings-cycle`), sans le patrimoine ni les postes, qui vivent dans leurs propres étapes. Le
 * cycle (jour d'ancrage, date de début, cadence quand plusieurs sont autorisées, figés dès la première clôture) et
 * l'historique des clôtures. Phrases entières à trous (RJSF TM, clés libelle.mpv.cloturer.reglages.…) ; les données et
 * leur enregistrement restent ceux de BPM-Astra.
 */
@Directive()
export abstract class MpvCycleReglagesController implements OnInit {
  protected readonly inputValue = inputValue;
  protected readonly jourLocal = localDay;
  protected readonly coreLinks = inject(BPM_CORE_LINKS);
  private readonly bpmApi = inject(MpvAcces);
  /** Contexte du bandeau commun (user, périmètre, période, date de calcul), en lecture seule. */
  protected readonly summary = creerLectureTampon(() => 0, () => this.bpmApi.summary());

  protected readonly dash = signal<BpmDashboard | null>(null);
  protected readonly closures = signal<Closure[]>([]);
  protected readonly loading = signal(true);
  protected readonly loadError = signal<string | null>(null);

  protected readonly cAnchor = signal('');
  protected readonly cStart = signal('');
  protected readonly cFrequency = signal<CycleFrequency>('monthly');
  private readonly enregistrement = creerEcriture<ApiError | null>(null, (_traduite, origine) => origine);
  protected readonly cycleSaving = this.enregistrement.enCours;
  protected readonly cycleSaved = signal(false);
  protected readonly cycleError = this.enregistrement.erreur;
  private restoredCycle = false;
  /** Version sur laquelle la saisie a commencé : c'est elle qui révèle un changement fait ailleurs. */
  private revisionDeSaisie: number | null = null;

  protected readonly multiFrequencies = computed(() => {
    const f = this.dash()?.cycle?.availableFrequencies;
    return f && f.length > 1 ? f : null;
  });

  protected readonly cycleDirty = computed(() => {
    const cycle = this.dash()?.cycle;
    return !!cycle && (
      this.cAnchor() !== (cycle.anchorDay == null ? '' : String(cycle.anchorDay))
      || this.cStart() !== (cycle.startDate ?? '')
      || (!!this.multiFrequencies() && this.cFrequency() !== (cycle.frequency ?? 'monthly'))
    );
  });

  constructor() {
    inject(TamponBrouillons).connect('mpv-cycle-reglages', () => ({
      cycle: this.cycleDirty() ? { anchor: this.cAnchor(), start: this.cStart(), frequency: this.cFrequency(), revision: this.revisionDeSaisie } : null,
    }), draft => {
      if (draft.cycle) {
        this.cAnchor.set(draft.cycle.anchor);
        this.cStart.set(draft.cycle.start);
        if (draft.cycle.frequency) this.cFrequency.set(draft.cycle.frequency as CycleFrequency);
        this.revisionDeSaisie = draft.cycle.revision ?? null;
        this.restoredCycle = true;
      }
    }, inject(DestroyRef));
  }

  protected frequencyLabel(freq: CycleFrequency): string {
    if (freq === 'quarterly') return texteDuSite('libelle.mpv.cloturer.reglages.cadence-quarterly');
    if (freq === 'weekly') return texteDuSite('libelle.mpv.cloturer.reglages.cadence-weekly');
    if (freq === 'biweekly') return texteDuSite('libelle.mpv.cloturer.reglages.cadence-biweekly');
    return texteDuSite('libelle.mpv.cloturer.reglages.cadence-monthly');
  }

  protected readonly result = computed<PageResult | null>(() => {
    const error = this.cycleError();
    if (error) return { message: texteDuSite('libelle.mpv.cloturer.reglages.saisie-conservee', { erreur: error.message }), tone: 'danger' };
    if (this.cycleSaving()) return { message: texteDuSite('libelle.site.workspace-parts.enregistrement-en-cours'), tone: 'info' };
    if (this.cycleDirty()) return null;
    return this.cycleSaved() ? { message: texteDuSite('libelle.budget.parametres.cycle-enregistre'), tone: 'success' } : null;
  });
  protected readonly focus = computed<BpmPageFocus | null>(() => {
    const d = this.dash();
    if (!d) return null;
    const error = this.cycleError();
    if (error) return { title: texteDuSite('libelle.budget.parametres.un-reglage-demande-votre-attention'), detail: texteDuSite('libelle.mpv.cloturer.reglages.saisie-conservee', { erreur: error.message }), tone: 'warning' };
    if (this.cycleDirty()) return { title: texteDuSite('libelle.mpv.cloturer.reglages.a-enregistrer'), detail: texteDuSite('libelle.mpv.cloturer.reglages.a-enregistrer.detail'), tone: 'warning' };
    if (d.cycle?.state !== 'active') return { title: texteDuSite('libelle.mpv.cloturer.reglages.a-configurer'), detail: texteDuSite('libelle.mpv.cloturer.reglages.a-configurer.detail'), tone: 'info' };
    const closed = this.closures().length;
    return { title: texteDuSite('libelle.budget.parametres.reglages-enregistres'), detail: texteDuSite(closed ? 'libelle.mpv.cloturer.reglages.fige' : 'libelle.mpv.cloturer.reglages.ajustable', { nombre: closed }), tone: 'success' };
  });

  protected resetCycle() {
    const d = this.dash();
    if (d) this.fillCycle(d);
    this.enregistrement.signaler(null);
  }

  async ngOnInit() {
    await this.load();
  }

  async load() {
    const keepCycle = this.cycleDirty() || this.restoredCycle;
    this.loading.set(true);
    this.loadError.set(null);
    try {
      const [d, closures] = await Promise.all([this.bpmApi.dashboard(), this.bpmApi.closures()]);
      this.dash.set(d);
      this.closures.set(closures.slice().sort((a, b) => b.periodStart.localeCompare(a.periodStart)));
      if (!keepCycle) this.fillCycle(d);
      this.restoredCycle = false;
    } catch (err) {
      this.loadError.set(toApiError(err).message);
    } finally {
      this.loading.set(false);
    }
  }

  private fillCycle(d: BpmDashboard) {
    this.revisionDeSaisie = d.cycle?.revision ?? null;
    this.cAnchor.set(d.cycle?.anchorDay != null ? String(d.cycle.anchorDay) : '');
    this.cStart.set(d.cycle?.startDate ?? '');
    this.cFrequency.set(d.cycle?.frequency ?? 'monthly');
  }

  protected sign(v: number | null | undefined) {
    return v === null || v === undefined ? 'unknown' : v > 0 ? 'positive' : v < 0 ? 'negative' : null;
  }

  protected signedEuros(v: number) {
    return (v > 0 ? '+ ' : '') + euros(v);
  }

  protected cycleMessage(e: ApiError) {
    if (e.body.code === 'FORBIDDEN_BY_RULE') return texteDuSite('libelle.mpv.cloturer.reglages.refuse', { motif: e.message });
    if (e.isConflict) return texteDuSite('libelle.mpv.cloturer.reglages.conflit');
    return e.message;
  }

  async saveCycle() {
    if (this.cycleSaving()) return;
    const d = this.dash();
    if (!d?.cycle) return;
    this.cycleSaved.set(false);
    const raw = this.cAnchor().trim();
    const anchorDay = Number(raw);
    if (!raw || !Number.isInteger(anchorDay) || anchorDay < 1 || anchorDay > 28) {
      this.enregistrement.signaler(new ApiError(400, { code: 'VALIDATION', action: null, message: texteDuSite('libelle.mpv.cloturer.reglages.jour-invalide'), details: { field: 'anchorDay' } }));
      return;
    }
    const freqPayload = this.multiFrequencies() ? { frequency: this.cFrequency() } : {};
    await this.enregistrement.lancer(async () => {
      const next = await this.bpmApi.configureCycle({ anchorDay, startDate: this.cStart() || null, ...freqPayload, expectedRevision: this.revisionDeSaisie ?? d.cycle!.revision });
      this.dash.set(next);
      this.fillCycle(next);
      this.cycleSaved.set(true);
      return next;
    });
  }

  async reloadCycle() {
    try {
      const d = await this.bpmApi.dashboard();
      this.dash.set(d);
      this.fillCycle(d);
      this.enregistrement.signaler(null);
    } catch (err) {
      this.enregistrement.signaler(toApiError(err));
    }
  }
}
