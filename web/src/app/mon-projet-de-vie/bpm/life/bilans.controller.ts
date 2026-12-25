import { Injectable, computed, inject } from '@angular/core';
import { accord } from '../../../core/rjsf-texte';
import { texteDuSite, textesALaLecture } from '../../../core/rjsf-texte/textes';
import { cents } from '../../../core/format';
import { epargneAtteinte } from '../../../core/seuils';
import { listeDuSite } from '../../../core/listes';
import { BpmApi } from '../../../platform/connexion';
import type { Bilan, BilanSource, BilanStatus } from '../../../platform/connexion';
import { BpmPageContext } from '../../../platform/connexion';
import { creerLectureTampon } from '../../../platform/tampon';

const STATUS_LABEL = listeDuSite<BilanStatus>('bilans.statut');
const DEFAULT_SOURCE_HINT: Record<BilanSource, string> = textesALaLecture({
  enregistré: 'libelle.cycles.lecture.bilan-fige-a-la-cloture',
  recalculé: 'libelle.cycles.lecture.clos-avant-les-bilans-recalcule-avec',
  provisoire: 'libelle.cycles.lecture.bilan-provisoire-fige-a-la-cloture',
});
const NOTE_KINDS = new Set(['record', 'milestone']);

function allocationNote(b: Bilan) {
  const { allocatedCount, allocatedNames, allocatedCents: total } = b;
  if (!allocatedCount) return [];
  const names = (allocatedNames ?? '') + (allocatedCount > 3 ? ' et ' + (allocatedCount - 3) + accord(allocatedCount - 3, ' autre', ' autres') : '');
  return [{ kind: 'allocation', tone: 'neutral' as const, title: allocatedCount > 1 ? texteDuSite('libelle.cycles.bilans.nombre-enveloppes-attribuees', { nombre: allocatedCount }) : texteDuSite('libelle.bpm.bilans.enveloppe-attribuee'), text: `${cents(total)} réservés : ${names}.` }];
}

const pct = (part: number | null | undefined, whole: number | null | undefined) =>
  part === null || part === undefined || !whole ? null : Math.round((part / whole) * 1000) / 10;

/**
 * Contrôleur injectable Zone Tampon des bilans des cycles (composition pure).
 */
@Injectable()
export class BpmBilansController {
  private readonly bpm = inject(BpmApi);
  readonly ctx = inject(BpmPageContext);
  readonly results = creerLectureTampon(this.ctx.period, period => this.bpm.lifeManagement(period));
  readonly closures = computed(() => new Map(this.results.data()?.results.rows.map(row => [row.periodKey, row])));
  readonly statusLabel = STATUS_LABEL;
  readonly sourceHint: Record<BilanSource, string> = DEFAULT_SOURCE_HINT;
  readonly list = creerLectureTampon(() => 0, () => this.bpm.bilans());

  readonly selectedKey = computed(() => {
    const asked = this.ctx.query().get('cycle') || this.ctx.period();
    const all = this.list.data()?.bilans ?? [];
    if (asked && all.some((b) => b.period.key === asked)) return asked;
    return (all.find((b) => b.status === 'closed') ?? all[0])?.period.key ?? null;
  });
  readonly current = computed(() => this.list.data()?.bilans.find((b) => b.status === 'current') ?? null);
  readonly detail = creerLectureTampon(() => this.selectedKey(), (k) => (k ? this.bpm.bilan(k) : Promise.resolve(null)));

  formatAnnouncementTrace(t: { label: string; plannedDate?: string | null; accountingDate?: string | null }): string {
    return texteDuSite('libelle.cycles.bilans.libelle-annonce-le-date-impute-le', { libelle: t.label, date: t.plannedDate, dateB: t.accountingDate });
  }
  formatPaymentTrace(t: { label: string; realizedDate?: string | null; accountingDate?: string | null }): string {
    return texteDuSite('libelle.cycles.bilans.libelle-paye-le-date-valide-le', { libelle: t.label, date: t.realizedDate, dateB: t.accountingDate });
  }

  readonly view = computed(() => {
    const b: Bilan | undefined = this.detail.data()?.bilan;
    if (!b) return null;
    const result = b.patrimoine.capitalizedCents ?? b.flows.resultCents;
    const savingsPct = pct(result, b.flows.savingsTargetCents);
    const p = b.patrimoine;
    const scale = p.objectiveCents ?? Math.max(p.stockAfterCents ?? 0, p.stockBeforeCents ?? 0);
    const wealthBefore = Math.max(0, Math.min(100, pct(Math.min(p.stockBeforeCents ?? 0, p.stockAfterCents ?? 0), scale) ?? 0));
    const wealthGain = Math.max(0, Math.min(100 - wealthBefore, pct(Math.abs((p.stockAfterCents ?? 0) - (p.stockBeforeCents ?? 0)), scale) ?? 0));
    const overByLabel = new Map(b.caps.over.map((o) => [o.label, o]));
    const centers = b.centers.map((c) => ({ ...c, over: overByLabel.get(c.label) ?? null }));
    const shown = new Set(b.centers.map((c) => c.label));
    const traces = [
      ...(b.announcementTrace ?? []).map((t) => ({ id: 'a' + t.id, cents: t.realizedCents, text: this.formatAnnouncementTrace(t) })),
      ...(b.paymentTrace ?? []).map((t) => ({ id: 'p' + t.id, cents: t.realizedCents, text: this.formatPaymentTrace(t) })),
    ];
    return {
      bilan: b,
      result,
      savingsPct,
      savingsReached: b.flows.savingsTargetCents ? epargneAtteinte(result ?? 0, b.flows.savingsTargetCents) : false,
      savingsBar: Math.max(0, Math.min(100, savingsPct ?? 0)),
      wealthBefore,
      wealthGain,
      centers,
      otherCaps: b.caps.over.filter((o) => !shown.has(o.label)),
      notes: [...b.highlights.filter((h) => NOTE_KINDS.has(h.kind)), ...allocationNote(b)],
      traces,
      paidProjects: b.projects.filter((p) => p.paidCents),
    };
  });

  readonly all = computed(() => {
    const rows = this.results.data()?.results.rows ?? [];
    const judged = rows.filter((r) => r.meetsTarget !== null);
    const projects = this.list.data()?.projects ?? [];
    const spending = projects.filter((p) => p.closedCents || p.provisionalCents || p.cycles.length);
    return {
      averageCents: this.results.data()?.results.averageCents ?? null,
      met: judged.filter((r) => r.meetsTarget).length,
      judged: judged.length,
      spending,
      idle: projects.length - spending.length,
    };
  });
}
