import { computed, Directive, inject, signal } from '@angular/core';
import { texteDuSite } from '../../core/rjsf-texte/textes';
import { cents, percentText } from '../../core/format';
import type { MetricTile } from '../../shared/metric-tiles.component';
import { FigureLabels } from '../../core/figure-labels';
import { BpmApi } from '../data/bpm-api.service';
import type { CenterCapRow } from '../data/bpm-caps.models';
import { bpmLoader, BpmPageContext, type BpmPageFocus, type BpmPageResult, capLevelLegend } from '../ui';

/** Postes plafonnés : les dépassements d'abord (les plus lourds), puis les plus consommés. */
const byPressure = (a: CenterCapRow, b: CenterCapRow) =>
  Number(b.over) - Number(a.over) || (a.marginCents ?? 0) - (b.marginCents ?? 0) || (b.usedPct ?? 0) - (a.usedPct ?? 0) || a.label.localeCompare(b.label, 'fr');
/** Postes sans plafond : ceux où l'on dépense le plus d'abord — c'est là qu'un plafond sert. */
const bySpending = (a: CenterCapRow, b: CenterCapRow) => b.engagedCents - a.engagedCents || a.label.localeCompare(b.label, 'fr');

/**
 * Contrôleur headless des plafonds par poste (DEC-04) : partagé par l'interface standard (BPM-Astra) et
 * les interfaces spécifiques (Mon projet de vie), via `bpm/contrat-interface/ecrans.ts`.
 */
@Directive()
export abstract class BpmCapsController {
  private readonly bpm = inject(BpmApi);
  private readonly labels = inject(FigureLabels);
  protected readonly ctx = inject(BpmPageContext);

  protected readonly read = bpmLoader(() => this.ctx.period(), (period) => this.bpm.spendingCaps(period));
  protected readonly d = computed(() => this.read.data());
  protected readonly centers = computed(() => this.d()?.centers ?? []);
  protected readonly capped = computed(() => this.centers().filter((c) => c.capCents !== null).sort(byPressure));
  protected readonly uncapped = computed(() => this.centers().filter((c) => c.capCents === null).sort(bySpending));
  protected readonly over = computed(() => this.capped().filter((c) => c.over));
  /** Proches de leur plafond : la zone orange, selon le niveau rendu par Budget. */
  protected readonly near = computed(() => this.capped().filter((c) => c.level === 'near'));
  protected readonly periodLabel = computed(() => this.d()?.context.period?.label ?? 'ce cycle');

  /** Deux groupes : avec plafond, puis sans plafond (chacun annonce son vide). */
  protected readonly groups = computed(() => [
    { key: 'capped', title: texteDuSite('libelle.budget.plafonds.avec-plafond'), rows: this.capped(), empty: texteDuSite('libelle.budget.plafonds.aucun-plafond-fixe-pour-linstant-choisissez') },
    { key: 'free', title: texteDuSite('libelle.budget.plafond.sans-plafond-2'), rows: this.uncapped(), empty: texteDuSite('libelle.budget.plafonds.tous-vos-postes-de-depenses-ont') },
  ]);

  protected readonly tiles = computed<MetricTile[]>(() => {
    const capped = this.capped();
    const total = this.centers().length;
    const over = this.over();
    const fig = (k: string) => this.d()?.figures?.[k]?.value;
    const euros = (v: number | null | undefined, fallback: number) => (v === null || v === undefined ? fallback : Math.round(v * 100));
    const capCents = euros(fig('bpm.plafondsTotal'), capped.reduce((t, c) => t + (c.capCents ?? 0), 0));
    const engagedCents = euros(fig('bpm.plafondsEngage'), capped.reduce((t, c) => t + c.engagedCents, 0));
    return [
      { id: 'capped', label: texteDuSite('libelle.budget.plafonds.postes-avec-plafond'), value: `${capped.length} sur ${total}`, note: total - capped.length ? texteDuSite('libelle.budget.plafonds.nombre-accord-nombre-poste-postes-sans', { nombre: total - capped.length }) : texteDuSite('libelle.budget.plafonds.tous-vos-postes-sont-plafonnes') },
      {
        id: 'over', label: texteDuSite('libelle.budget.plafonds.plafonds-depasses'), value: over.length ? String(over.length) : 'Aucun', tone: over.length ? 'danger' : capped.length ? 'success' : null,
        note: over.length ? over.map((c) => c.label).join(', ') : capped.length ? texteDuSite('libelle.budget.plafonds.tous-les-postes-plafonnes-restent-dans') : texteDuSite('libelle.budget.plafonds.aucun-plafond-a-surveiller'),
      },
      {
        id: 'total', label: this.labels.of('bpm.plafondsTotal'), value: capped.length ? cents(capCents) : '—', amountCents: capped.length ? capCents : null,
        note: capped.length ? `${this.labels.of('bpm.plafondsEngage')} : ${cents(engagedCents)}` : texteDuSite('libelle.budget.plafonds.fixez-un-premier-plafond'),
      },
    ];
  });

  protected overFocusDetail(list: string): string {
    return texteDuSite('libelle.budget.plafonds.nombre-ouvrez-le-poste-pour-revoir', { nombre: list });
  }

  protected uncappedFocusDetail(count: number): string {
    return texteDuSite('libelle.budget.plafonds.nombre-accord-nombre-poste-postes-nont', { nombre: count });
  }

  protected readonly focus = computed<BpmPageFocus | null>(() => {
    if (!this.d() || !this.centers().length) return null;
    const over = this.over();
    if (over.length) {
      const list = over.map((c) => `${c.label} (+${cents(-(c.marginCents ?? 0))})`).join(', ');
      return { title: texteDuSite('libelle.budget.plafonds.nombre-accord-nombre-plafond-plafonds-accord', { nombre: over.length }), detail: this.overFocusDetail(list), tone: 'danger' };
    }
    if (!this.capped().length) return { title: texteDuSite('libelle.budget.plafonds.aucun-plafond-fixe'), detail: texteDuSite('libelle.budget.plafonds.commencez-par-les-postes-ou-vous'), tone: 'info' };
    const near = this.near();
    if (near.length) return { title: texteDuSite('libelle.budget.plafonds.nombre-accord-nombre-poste-postes-accord', { nombre: near.length }), detail: `${near.map((c) => `${c.label} (reste ${cents(c.marginCents ?? 0)})`).join(', ')}.`, tone: 'info' };
    return { title: texteDuSite('libelle.budget.plafonds.tous-les-postes-plafonnes-sont-dans'), detail: this.uncapped().length ? this.uncappedFocusDetail(this.uncapped().length) : texteDuSite('libelle.budget.plafonds.chaque-poste-de-depenses-a-son'), tone: 'success' };
  });

  protected readonly notice = signal<string | null>(null);
  protected readonly result = computed<BpmPageResult | null>(() => (this.notice() ? { message: this.notice()!, tone: 'success' } : null));

  /** Poste ouvert dans la fenêtre ; `choose` : ouverte depuis la barre, le poste se choisit dans la fenêtre. */
  protected readonly dialog = signal<{ ref: string | null; choose: boolean } | null>(null);
  /** Ordre du choix : les postes sans plafond d'abord, ceux où l'on dépense le plus en tête. */
  protected readonly chooserCenters = computed(() => [...this.uncapped(), ...this.capped()]);
  protected readonly primaryLabel = computed(() => (this.uncapped().length ? texteDuSite('libelle.budget.plafond.fixer-un-plafond') : texteDuSite('libelle.budget.plafonds.modifier-un-plafond')));

  protected open(ref: string) {
    this.notice.set(null);
    this.dialog.set({ ref, choose: false });
  }
  protected openChooser() {
    this.notice.set(null);
    this.dialog.set({ ref: this.chooserCenters()[0]?.ref ?? null, choose: true });
  }
  protected saved(message: string) {
    this.dialog.set(null);
    this.notice.set(message);
    this.ctx.refresh.bump();
  }

  /** Légende des niveaux de consommation, avec les seuils lus (Budget) : ils colorent jauge, filet et pastille. */
  protected readonly legend = computed(() => (this.d() ? capLevelLegend(this.d()!.levels) : []));
  protected stateText(c: CenterCapRow): string {
    switch (c.level) {
      case 'over': return texteDuSite('libelle.budget.plafonds.depasse-de', { montant: cents(-(c.marginCents ?? 0)) });
      case 'none': return texteDuSite('libelle.budget.plafond.sans-plafond-2');
      default: return `Reste ${cents(c.marginCents ?? 0)}`;
    }
  }
  /** Remplissage de la jauge : la part du plafond engagée (pleine au-delà). */
  protected fill(c: CenterCapRow) {
    return Math.min(100, Math.max(0, c.usedPct ?? 0));
  }
  protected usedText(c: CenterCapRow) {
    return c.usedPct === null ? '' : percentText(c.usedPct, 0) + ' du plafond';
  }
  protected spendText(c: CenterCapRow) {
    if (!c.engagedCents) return texteDuSite('libelle.budget.plafonds.aucune-depense-sur-le-cycle');
    return c.toPayCents ? `Payé ${cents(c.paidCents)} · à payer ${cents(c.toPayCents)}` : `Payé ${cents(c.paidCents)}`;
  }
}
