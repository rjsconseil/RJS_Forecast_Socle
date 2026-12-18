import { computed, Directive, inject, signal, type Signal } from '@angular/core';
import { texteDuSite } from '../../../core/rjsf-texte/textes';
import { cents, percentText } from '../../../core/format';
import type { MetricTile } from '../../../shared/metric-tiles.component';
import { BpmApi } from '../../../platform/connexion';
import type { EntryInput, RegisterLine } from '../../../platform/connexion';
import { bpmLoader, BpmPageContext, type BpmPageFocus, type CapRow, nextOpenLine } from '../ui';

/**
 * Contrôleur headless du détail d'un poste / source d'entrées (REV-10) : partagé par l'interface standard
 * (BPM-Astra) et les interfaces spécifiques (Mon projet de vie), via `bpm/contrat-interface/composants.ts`.
 */
@Directive()
export abstract class BpmCenterController {
  private readonly bpm = inject(BpmApi);
  protected readonly ctx = inject(BpmPageContext);

  /** Référence du poste (paramètre de route dans BPM-Astra, query param `?poste=` dans Mon projet de vie). */
  protected abstract readonly ref: Signal<string>;
  /** Clés de texte par défaut tant que le poste est en cours de lecture. */
  protected defaultTitleKey(): string { return 'libelle.navigation.ecrans.detail-du-poste'; }
  protected defaultLeadKey(): string { return 'libelle.budget.poste.lecture-du-releve'; }

  protected read = bpmLoader(
    () => ({ ref: this.ref(), period: this.ctx.period() }),
    (k) => this.bpm.center(k.ref, k.period),
  );

  protected isIncome = computed(() => this.read.data()?.center.direction === 'income');
  /** Titre source « Le poste {name} » ; une source d'entrées garde son nom de source. */
  protected title = computed(() => {
    const c = this.read.data()?.center;
    if (!c) return texteDuSite(this.defaultTitleKey());
    return c.direction === 'income' ? `La source ${c.label}` : `Le poste ${c.label}`;
  });
  protected settled = computed(() => [...(this.read.data()?.settledLines ?? [])].sort((a, b) => (a.realizedDate ?? '').localeCompare(b.realizedDate ?? '') || a.label.localeCompare(b.label)));
  protected open = computed(() => this.read.data()?.pendingLines ?? []);
  protected unrealized = computed(() => this.read.data()?.unrealizedLines ?? []);
  /** Phrase du bandeau (source `lead-poste`) : le réglé et le nombre de montants réels. */
  protected lead = computed(() => {
    const c = this.read.data()?.center;
    if (!c) return texteDuSite(this.defaultLeadKey());
    return texteDuSite(this.isIncome() ? 'libelle.budget.poste.recus-sur-la-periode' : 'libelle.budget.poste.payes-sur-la-periode', { montant: cents(c.paidCents), nombre: this.settled().length });
  });
  protected nextLine = computed(() => nextOpenLine(this.open()));
  protected pageFocus = computed<BpmPageFocus | null>(() => {
    const d = this.read.data();
    if (!d) return null;
    if (d.cap?.over) return { title: texteDuSite('libelle.budget.poste.plafond-depasse-de', { montant: cents(-(d.cap.marginCents ?? 0)) }), detail: texteDuSite('libelle.budget.poste.relisez-les-echeances-de-ce-poste'), tone: 'danger' };
    const line = this.nextLine();
    return { title: line ? texteDuSite('libelle.budget.poste.nombre-accord-nombre-echeance-echeances-a', { nombre: this.open().length }) : texteDuSite('libelle.budget.poste.aucune-echeance-ouverte-sur-ce-poste'), detail: line ? `${line.label} · ${cents(line.plannedCents)} · ${line.statusLabel}.` : texteDuSite('libelle.budget.poste.ajoutez-un-flux-dans-ce-poste'), tone: line?.status === 'late' ? 'danger' : line?.status === 'due' ? 'warning' : 'info' };
  });
  protected reviewNext() {
    const line = this.nextLine();
    if (line) void this.ctx.setQuery(this.lineQuery(line));
  }

  protected shareTitle = computed(() => (this.read.data()?.basis.kind === 'received' ? texteDuSite('libelle.budget.poste.part-des-entrees') : texteDuSite('libelle.budget.poste.part-des-depenses')));
  protected capRows = computed<CapRow[]>(() => {
    const c = this.read.data()?.center;
    return c ? [{ key: c.ref, label: c.label, paidCents: c.paidCents, remainingCents: c.remainingCents, capCents: c.capCents }] : [];
  });

  // ---------- plafond du poste (jamais bloquant), réglé dans sa fenêtre ----------

  protected capOpen = signal(false);
  protected capNotice = signal<{ text: string; error: boolean } | null>(null);
  protected onCapSaved(text: string) {
    this.capOpen.set(false);
    this.capNotice.set({ text, error: false });
    this.ctx.refresh.bump();
  }

  /** Tuiles source : payé, encore prévu, montants, part, plafond du poste (marge en note). Inconnu n'est jamais zéro. */
  protected tiles = computed<MetricTile[]>(() => {
    const d = this.read.data();
    if (!d) return [];
    const c = d.center;
    const income = this.isIncome();
    const tiles: MetricTile[] = [
      { id: 'total', label: income ? 'Reçu' : 'Payé', value: cents(c.paidCents), amountCents: c.paidCents, symbol: income ? 'income' : 'expense', tone: income ? 'success' : 'danger', emphasis: true, note: texteDuSite('libelle.budget.poste.selon-la-date-reelle-de-reglement') },
      { id: 'planned', label: income ? texteDuSite('libelle.budget.poste.encore-attendu') : texteDuSite('libelle.budget.poste.encore-prevu'), value: cents(c.remainingCents), amountCents: c.remainingCents, symbol: income ? 'income' : 'expense', note: texteDuSite('libelle.budget.poste.echeances-de-la-periode-non-reglees') },
      { id: 'count', label: income ? 'Réceptions' : 'Paiements', value: String(this.settled().length), note: texteDuSite('libelle.budget.poste.reglements-dont-la-date-reelle-appartient') },
    ];
    const basisText = income ? texteDuSite('libelle.budget.poste.part-des-entrees-recues') : d.basis.kind === 'received' ? texteDuSite('libelle.budget.poste.sur-100-recus-dans-la-periode') : texteDuSite('libelle.budget.poste.sur-100-depenses-dans-la-periode');
    tiles.push({
      id: 'share',
      label: income ? texteDuSite('libelle.budget.poste.part-des-entrees') : this.shareTitle(),
      value: c.sharePct === null ? texteDuSite('libelle.parcours.aide.non-calculable') : percentText(c.sharePct),
      note:
        c.sharePct === null
          ? texteDuSite('libelle.budget.poste.base-nulle-aucune-part-nest-calculee')
          : `${basisText} (base ${cents(d.basis.baseCents)}). Les entrées servent de base lorsqu'elles sont positives et couvrent les dépenses ; sinon les dépenses.`,
    });
    if (!income) {
      const margin = c.marginCents;
      tiles.push({
        id: 'limit',
        label: texteDuSite('libelle.budget.poste.plafond-du-poste'),
        value: c.capCents === null ? texteDuSite('libelle.budget.poste.aucun-plafond') : cents(c.capCents),
        amountCents: c.capCents,
        tone: margin !== null && margin < 0 ? 'danger' : null,
        note:
          c.capCents === null
            ? texteDuSite('libelle.budget.poste.facultatif-fixer-un-plafond-dans-les')
            : margin === null
              ? texteDuSite('libelle.budget.poste.marge-non-calculable')
              : margin < 0
                ? texteDuSite('libelle.budget.poste.depasse-de-montant-avec-le-prevu', { montant: cents(-margin) })
                : texteDuSite('libelle.budget.poste.reste-montant-avec-le-prevu-plafond', { montant: cents(margin) }),
      });
    }
    return tiles;
  });

  protected registerQuery = computed(() => ({ ...this.ctx.carry(), center: this.read.data()?.center.ref ?? this.ref(), ...(this.isIncome() ? { direction: 'income' } : {}) }));
  protected noneQuery = computed(() => ({ ...this.ctx.carry(), center: '__none__', direction: 'all' }));

  // ---------- détail d'une ligne (même convention d'URL que le registre) ----------

  protected selectedId = computed(() => this.ctx.q('occurrence')() || this.ctx.q('operation')() || null);
  protected isSelected = (l: RegisterLine) => {
    const id = this.selectedId();
    return !!id && (l.id === id || l.occurrenceKey === id || l.operationId === id);
  };
  protected lineQuery(l: RegisterLine) {
    return { operation: l.operationId ?? (l.occurrenceKey ? null : l.id), occurrence: l.occurrenceKey ?? null };
  }
  protected closeDetail() {
    this.ctx.setQuery({ operation: null, occurrence: null }, { replace: true });
  }

  // ---------- éditeur partagé ----------

  protected message = signal<string | null>(null);
  protected defaults = computed<Partial<EntryInput>>(() => {
    const c = this.read.data()?.center;
    return c ? { costCenterRef: c.ref, direction: c.direction } : {};
  });
  protected openCreate() {
    void this.ctx.setQuery({ entry: 'new' });
  }
  protected openEdit(l: RegisterLine) {
    void this.ctx.setQuery({ entry: l.id });
  }
  protected closeEditor() {
    void this.ctx.setQuery({ entry: null }, { replace: true });
  }
  protected onSaved(msg: string) {
    this.message.set(msg);
    this.closeEditor();
  }
}
