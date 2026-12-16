import { ChangeDetectionStrategy, Component, computed, DestroyRef, inject, OnInit, signal } from '@angular/core';
import { ApiError, toApiError } from '../../../core/api.service';
import { BpmDashboard, Closure } from '../../../core/models';
import { euros, ShortDatePipe } from '../../../core/format';
import { TextePipe, texteDuSite } from '../../../core/textes';
import { PageResult } from '../../../shared/page-toolbar.component';
import { BpmApi } from '../../../bpm/contrat-interface/ecrans';
import { BpmPageFocus, BpmPageFrame, bpmLoader } from '../../../bpm/contrat-interface/ecrans';
import { BpmAmount } from '../../../bpm/contrat-interface/ecrans';
import { BpmDrafts } from '../../../bpm/contrat-interface/ecrans';
import { BPM_CORE_LINKS } from '../../../bpm/contrat-interface/ecrans';
import { BpmRouterLink } from '../../../bpm/contrat-interface/ecrans';
import { inputValue } from '../../../shared/dom-events';

/**
 * Mon projet de vie, étape 4 « Clôturer le cycle » › Réglages du cycle : copie de la vue « cycle » des réglages de BPM
 * (bpm/settings.*, vue `settings-cycle`), sans le patrimoine ni les postes, qui vivent dans leurs propres étapes. Le
 * cycle (jour d'ancrage, date de début, figés dès la première clôture) et l'historique des clôtures. Phrases entières à
 * trous (RJSF TM, clés libelle.mpv.cloturer.reglages.…) ; les données et leur enregistrement restent ceux de BPM-Astra.
 */
@Component({
  changeDetection: ChangeDetectionStrategy.OnPush,
  selector: 'mpv-cycle-reglages',
  imports: [TextePipe, BpmAmount, BpmRouterLink, ShortDatePipe, BpmPageFrame],
  templateUrl: './mpv-cycle-reglages.page.html',
  styles: `
    /* Compléments absents de _budget-cycle.scss (jetons source uniquement), repris des réglages de BPM. */
    :host {
      display: block;
    }
    .bc-inline {
      display: flex;
      flex-wrap: wrap;
      align-items: center;
      gap: var(--ecart-8) var(--ecart-12);
    }
    .bc-inline > span {
      flex: 1 1 16rem;
      min-width: 0;
    }
    .bc-alert p {
      margin: 0 0 var(--ecart-6);
    }
    .bc-alert p:last-child {
      margin-bottom: 0;
    }
    .bc-hero > p {
      margin: 0;
    }
    .bc-form {
      display: grid;
      gap: var(--ecart-12);
      min-width: 0;
    }
    .bc-controls input {
      width: var(--part-100);
      min-width: 0;
      min-height: var(--dim-48);
    }
    .bc-controls em {
      color: var(--muted);
      font-style: normal;
      font-weight: var(--fw-regular, 400);
    }
    .bc-ok {
      font-weight: var(--fw-semibold);
    }
    .bc-formula {
      text-align: left;
      white-space: normal;
    }
    .bc-formula code {
      padding: var(--ecart-2) var(--ecart-8);
      border-radius: var(--rayon-6, 6px);
      background: var(--soft);
    }
    .bc-links-cell {
      text-align: left;
      white-space: normal;
    }
    .bc-links-cell a {
      display: block;
    }
    .bc-table th small {
      display: block;
      margin-top: var(--ecart-4);
      color: var(--muted);
      font-weight: var(--fw-regular, 400);
    }
  `,
})
export class MpvCycleReglagesPage implements OnInit {
  protected readonly inputValue = inputValue;
  protected readonly coreLinks = inject(BPM_CORE_LINKS);
  private readonly bpmApi = inject(BpmApi);
  /** Contexte du bandeau commun (user, périmètre, période, date de calcul), en lecture seule. */
  protected readonly summary = bpmLoader(() => 0, () => this.bpmApi.summary());

  protected readonly dash = signal<BpmDashboard | null>(null);
  protected readonly closures = signal<Closure[]>([]);
  protected readonly loading = signal(true);
  protected readonly loadError = signal<string | null>(null);

  protected readonly cAnchor = signal('');
  protected readonly cStart = signal('');
  protected readonly cycleSaving = signal(false);
  protected readonly cycleSaved = signal(false);
  protected readonly cycleError = signal<ApiError | null>(null);
  private restoredCycle = false;

  protected readonly cycleDirty = computed(() => {
    const cycle = this.dash()?.cycle;
    return !!cycle && (this.cAnchor() !== (cycle.anchorDay == null ? '' : String(cycle.anchorDay)) || this.cStart() !== (cycle.startDate ?? ''));
  });

  constructor() {
    inject(BpmDrafts).connect('mpv-cycle-reglages', () => ({
      cycle: this.cycleDirty() ? { anchor: this.cAnchor(), start: this.cStart() } : null,
    }), draft => {
      if (draft.cycle) { this.cAnchor.set(draft.cycle.anchor); this.cStart.set(draft.cycle.start); this.restoredCycle = true; }
    }, inject(DestroyRef));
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
    this.cycleError.set(null);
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
    this.cAnchor.set(d.cycle?.anchorDay != null ? String(d.cycle.anchorDay) : '');
    this.cStart.set(d.cycle?.startDate ?? '');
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
      this.cycleError.set(new ApiError(400, { code: 'VALIDATION', action: null, message: texteDuSite('libelle.mpv.cloturer.reglages.jour-invalide'), details: { field: 'anchorDay' } }));
      return;
    }
    this.cycleSaving.set(true);
    this.cycleError.set(null);
    try {
      const next = await this.bpmApi.configureCycle({ anchorDay, startDate: this.cStart() || null, expectedRevision: d.cycle.revision });
      this.dash.set(next);
      this.fillCycle(next);
      this.cycleSaved.set(true);
    } catch (err) {
      this.cycleError.set(toApiError(err));
    } finally {
      this.cycleSaving.set(false);
    }
  }

  async reloadCycle() {
    try {
      const d = await this.bpmApi.dashboard();
      this.dash.set(d);
      this.fillCycle(d);
      this.cycleError.set(null);
    } catch (err) {
      this.cycleError.set(toApiError(err));
    }
  }
}
