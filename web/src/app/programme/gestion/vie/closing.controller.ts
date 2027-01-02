import { computed, DestroyRef, Injectable, effect, inject, signal, untracked } from '@angular/core';
import { texteDuSite } from '../../../core/rjsf-texte/textes';
import { toApiError } from '../../../core/api.service';
import { DataChanges } from '../../../core/data-changes';
import { cents, signedCents, percentText, dateEnClair, heure } from '../../../core/format';
import { localToday } from '../../../calendar/calendar-dates';
import { ChubContextService } from '../../../chub/chub-context.service';
import type { ClosingGroup, ClosingJourney, ClosingPoint, Bilan, EntryInput, RegisterLine } from '../tampon';
import { etatRequeteUrl, MpvAcces, TamponContextePage, TamponRafraichissement, newRequestKey } from '../tampon';
import { creerLectureTampon } from '../../../platform/tampon';
import type { BpmPageFocus, BpmPageResult } from '../ui/page-focus';
import { type AlertTone } from './closing-kit';
import { whenOf } from './closing-journal';
import { type ChecksBaseline, type ClosingFix } from './closing-resolution';
import { type BlockingPoint, checkBoxes, checkColumns, closeBoxes, closeConditions, isUrgent, nextBoxes, pathBoxes, pathColumns, pct, plural, resultBoxes } from './closing-boxes';

/** Un point clos depuis moins de deux minutes est signalé « à l'instant ». */
const FRESH_MS = 120_000;

type SectionKey = 'path' | 'checks' | 'close';
const SECTIONS: SectionKey[] = ['path', 'checks', 'close'];
/** Nombre de points clos montrés avant « Afficher les … points clos ». */
const CLOS_D_ABORD = 5;
/** Points ouverts montrés d'abord dans chaque étape ; le suivant apparaît dès qu'un point est clos. */
const OUVERTS_D_ABORD = 5;
const allSections = (value: boolean) => Object.fromEntries(SECTIONS.map((k) => [k, value])) as Record<SectionKey, boolean>;

const dateText = (ymd: string) => dateEnClair(ymd, 'dateLongue');

/**
 * Contrôleur headless de la clôture du cycle (DEC-04) : partagé par l'interface standard (BPM-Astra)
 * et les interfaces spécifiques (Mon projet de vie), via `bpm/contrat-interface/`.
 */
@Injectable()
export class BpmClosingController {
  private readonly bpm = inject(MpvAcces);
  private readonly chub = inject(ChubContextService);
  readonly ctx = inject(TamponContextePage);
  private readonly refresh = inject(TamponRafraichissement);
  private readonly changes = inject(DataChanges);

  /** Relue à chaque écriture locale (immédiatement) et à chaque annonce SSE distante via TamponRafraichissement (débouncé + document.hidden). */
  readonly read = creerLectureTampon(() => this.changes.localVersion(), () => this.bpm.closingJourney());
  readonly j = computed<ClosingJourney | null>(() => this.read.data());
  /** Bilan du cycle concerné : provisoire tant qu'il n'est pas clos. */
  readonly bilanRead = creerLectureTampon(() => this.j()?.period?.key ?? null, (key) => (key ? this.bpm.bilan(key) : Promise.resolve(null)));
  readonly bilan = computed(() => this.bilanRead.data()?.bilan ?? null);

  /** Date du jour du serveur (celle qui fixe la phase), celle du navigateur en attendant la lecture. */
  readonly today = computed(() => this.j()?.context?.calculationDate ?? localToday());
  readonly phase = computed(() => this.j()?.phase ?? null);
  readonly closing = computed(() => this.phase() === 'to_close');
  readonly budgets = computed(() => this.j()?.context?.budgets ?? []);
  readonly criteria = computed(() => this.j()?.criteria ?? []);
  readonly preview = computed(() => this.j()?.closing?.preview ?? null);
  readonly firstTodo = computed(() => this.criteria().find((c) => c.state === 'todo')?.key ?? null);
  readonly actions = computed(() => this.j()?.actions ?? null);
  readonly checks = computed(() => this.j()?.checks ?? null);

  // ---------- points ----------
  pending(group: ClosingGroup) {
    return (this.j()?.points ?? []).filter((p) => p.group === group && p.state !== 'closed');
  }
  /** Étapes dont tous les points ouverts sont affichés. */
  readonly toutesLesEtapes = signal<ReadonlySet<ClosingGroup>>(new Set());
  ouvertsAffiches(group: ClosingGroup) {
    const ouverts = this.pending(group);
    // Un seul point caché ne gagne rien : il est montré.
    return this.toutesLesEtapes().has(group) || ouverts.length <= OUVERTS_D_ABORD + 1 ? ouverts : ouverts.slice(0, OUVERTS_D_ABORD);
  }
  afficherTout(group: ClosingGroup) { this.toutesLesEtapes.update((e) => new Set([...e, group])); }
  readonly openPoints = computed(() => (this.j()?.points ?? []).filter((p) => p.state === 'open'));
  readonly urgentCount = computed(() => this.openPoints().filter(isUrgent).length);
  readonly closedPoints = computed(() =>
    (this.j()?.points ?? [])
      .filter((p) => p.state === 'closed')
      .sort((a, b) => (b.closedAt ?? b.closedOn ?? '').localeCompare(a.closedAt ?? a.closedOn ?? '') || a.label.localeCompare(b.label, 'fr')),
  );
  /** Points clos montrés d'abord : les plus récents, et tous ceux clos depuis la dernière visite. */
  readonly tousLesClos = signal(false);
  readonly closAffiches = computed(() => {
    const clos = this.closedPoints();
    return this.tousLesClos() ? clos : clos.slice(0, Math.max(CLOS_D_ABORD, this.fresh().size));
  });
  readonly openTone = computed<AlertTone>(() => {
    const j = this.j();
    const open = this.openPoints().length;
    const urgent = this.urgentCount();
    if (!j?.counts) return 'neutral';
    if (!open) return 'ok';
    if (j.phase === 'to_close') return open > 2 ? 'n4' : 'n3';
    return urgent === 0 ? 'neutral' : urgent <= 2 ? 'n2' : urgent <= 5 ? 'n3' : 'n4';
  });
  readonly openVerdict = computed(() => {
    const t = this.openTone();
    const urgent = this.urgentCount();
    if (this.closing()) return texteDuSite('libelle.cycles.cloture.en-cloture-chacun-est-a-valider');
    if (t === 'ok') return texteDuSite('libelle.cycles.cloture.tout-est-valide');
    if (t === 'neutral') return texteDuSite('libelle.cycles.cloture.dans-la-normale-aucun-en-retard');
    const late = this.plural(urgent, texteDuSite('libelle.cycles.cloture.en-retard-ou-du-jour'), texteDuSite('libelle.cycles.cloture.en-retard-ou-du-jour'));
    return t === 'n2' ? `à surveiller : ${late}` : t === 'n3' ? `à traiter : ${late}` : `inquiétant : ${late}`;
  });
  readonly blockingPoints = computed(() => {
    const j = this.j();
    if (!j?.period) return [];
    const list: BlockingPoint[] = [];
    for (const c of j.checks?.items ?? []) {
      if (c.level === 'blocking' && c.state === 'fail' && c.key !== 'points') list.push({ label: c.label, detail: c.value, tone: 'n4' });
    }
    return list;
  });
  readonly fresh = signal<ReadonlySet<string>>(new Set());
  private seen: { period: string; open: Set<string> } | null = null;
  isFresh(p: ClosingPoint) {
    return this.fresh().has(p.id) || (!!p.closedAt && Date.now() - Date.parse(p.closedAt) < FRESH_MS);
  }
  timeOf(p: ClosingPoint) {
    if (!p.closedAt || !p.closedOn) return null;
    const at = new Date(p.closedAt);
    const day = `${at.getFullYear()}-${String(at.getMonth() + 1).padStart(2, '0')}-${String(at.getDate()).padStart(2, '0')}`;
    return day === p.closedOn ? heure(at) : null;
  }
  whereTo(p: ClosingPoint): { path: string; query: Record<string, string | null>; label: string } | null {
    if (p.kind === 'decision') return { path: '/projet-de-vie/projets-finances', query: {}, label: texteDuSite('libelle.cycles.cloture.accorder-ou-refuser-dans-les-reglements') };
    if (p.group === 'projects' && p.project) return { path: `/app/gestion-projet/${p.project.coreProjectId}`, query: { ligne: p.lineId }, label: texteDuSite('libelle.cycles.cloture.valider-dans-le-projet') };
    return { path: '/projet-de-vie/echeances', query: { ligne: p.lineId }, label: p.direction === 'income' ? texteDuSite('libelle.cycles.cloture.recevoir-dans-les-echeances') : texteDuSite('libelle.cycles.cloture.regler-dans-les-echeances') };
  }
  targetsOf(p: ClosingPoint) {
    const v = this.j();
    if (!v) return [];
    return p.kind === 'decision' ? v.targets.slice(0, 1) : v.targets;
  }

  // ---------- dernier passage ----------
  readonly baseline = signal<(ChecksBaseline & { open: string[] }) | null>(null);
  private baselineKey: string | null = null;
  private readonly visitKey = computed(() => {
    const key = this.j()?.period?.key;
    return key ? this.chub.storageKey(`bpm.closing.visit.${this.ctx.userId() ?? 'anonyme'}.${key}`) : null;
  });
  readonly baselineTime = computed(() => {
    const at = this.baseline()?.at;
    if (!at) return null;
    return heure(new Date(at));
  });
  readonly closedSinceVisit = computed(() => {
    const was = new Set(this.baseline()?.open ?? []);
    return was.size ? this.closedPoints().filter((p) => was.has(p.id)).length : 0;
  });
  private saveVisit() {
    const j = this.j();
    const key = this.visitKey();
    if (!j?.period || !key) return;
    const snapshot = {
      at: new Date().toISOString(),
      open: this.openPoints().map((p) => p.id),
      checks: Object.fromEntries((j.checks?.items ?? []).map((c) => [c.key, { state: c.state, count: c.items.length + (c.more ?? 0), done: c.resolution?.progress?.done ?? null }])),
    };
    try { sessionStorage.setItem(key, JSON.stringify(snapshot)); } catch { /* stockage indisponible */ }
  }

  // ---------- chiffres clés ----------
  readonly pathBoxes = computed(() => pathBoxes({
    j: this.j(), open: this.openPoints(), closed: this.closedPoints(), blocking: this.blockingPoints(), openTone: this.openTone(),
    openVerdict: this.openVerdict(), closing: this.closing(), since: this.closedSinceVisit(), baselineTime: this.baselineTime(),
  }));
  readonly pathColumns = computed(() => pathColumns(this.j(), this.openPoints(), this.closing()));
  readonly resultBoxes = computed(() => resultBoxes(this.bilan(), this.j()));
  readonly verdict = computed(() => this.bilan()?.highlights[0] ?? null);
  natureSummary(natures: Bilan['natures']): string {
    return texteDuSite('libelle.cycles.cloture.depenses-par-nature') + natures.map((n) => `${n.label} ${percentText(n.sharePct ?? 0)}`).join(', ');
  }
  readonly nextBoxes = computed(() => nextBoxes(this.j()));
  readonly checkBoxes = computed(() => checkBoxes(this.checks()));
  readonly checkColumns = computed(() => checkColumns(this.checks()));
  readonly conditions = computed(() => closeConditions(this.j(), this.openPoints().length, this.closing(), this.openTone(), this.blockingPoints()));
  readonly closeBoxes = computed(() => closeBoxes(this.j(), this.conditions()));

  goTo(id: string) {
    if (id.startsWith('closing-step') || id === 'closing-path-title') this.unfold('path');
    setTimeout(() => document.getElementById(id)?.scrollIntoView({ behavior: 'smooth', block: 'start' }));
  }

  // ---------- sections repliées ----------
  readonly folded = signal<Record<SectionKey, boolean>>(allSections(true));
  private readonly foldable = computed<SectionKey[]>(() => SECTIONS.filter((k) => k !== 'close' || !!this.j()?.canClose));
  readonly allOpen = computed(() => this.foldable().every((k) => !this.folded()[k]));
  readonly allFolded = computed(() => this.foldable().every((k) => this.folded()[k]));
  toggle(key: SectionKey) {
    if (key === 'close' && !this.j()?.canClose) return;
    this.folded.update((f) => ({ ...f, [key]: !f[key] }));
  }
  foldAll(value: boolean) { this.folded.update((f) => ({ ...f, ...Object.fromEntries(this.foldable().map((k) => [k, value])) })); }
  private unfold(key: SectionKey) { if (this.folded()[key]) this.folded.update((f) => ({ ...f, [key]: false })); }

  // ---------- actions ----------
  readonly busy = signal<string | null>(null);
  private readonly notice = signal<{ text: string; tone: 'success' | 'danger' | 'info' } | null>(null);
  private closeKey = newRequestKey('closing');
  readonly lineId = etatRequeteUrl<string | null>('ligne', null, { overlay: true });

  constructor() {
    effect(() => {
      const j = this.j();
      if (!j?.period) return;
      const key = this.visitKey();
      if (key !== this.baselineKey) {
        this.baselineKey = key;
        let parsed: (ChecksBaseline & { open: string[] }) | null = null;
        try { const raw = key ? sessionStorage.getItem(key) : null; if (raw) parsed = JSON.parse(raw); } catch { /* rien à comparer */ }
        untracked(() => this.baseline.set(parsed));
      }
      const seen = this.seen;
      const open = new Set(j.points.filter((p) => p.state !== 'closed').map((p) => p.id));
      this.seen = { period: j.period.key, open };
      if (!seen || seen.period !== j.period.key) return;
      const closed = j.points.filter((p) => p.state === 'closed' && seen.open.has(p.id));
      if (!closed.length) return;
      untracked(() => {
        this.fresh.update((s) => new Set([...s, ...closed.map((p) => p.id)]));
        if (!this.busy() && !this.notice()) {
          const what = closed.length === 1 ? texteDuSite('libelle.cycles.cloture.libelle-est-clos', { libelle: closed[0].label }) : texteDuSite('libelle.cycles.cloture.nombre-points-sont-clos', { nombre: closed.length });
          this.notice.set({ text: `${what} à l’instant · ${j.period!.label} complété à ${j.percent} %.`, tone: 'info' });
        }
      });
    });
    const leave = () => this.saveVisit();
    window.addEventListener('pagehide', leave);
    inject(DestroyRef).onDestroy(() => {
      leave();
      window.removeEventListener('pagehide', leave);
    });
  }

  private async act(id: string, run: () => Promise<unknown>, success: string | null) {
    if (this.busy()) return;
    this.busy.set(id);
    this.notice.set(null);
    try {
      await run();
      if (success) this.notice.set({ text: success, tone: 'success' });
    } catch (err) {
      this.notice.set({ text: toApiError(err).message, tone: 'danger' });
    } finally {
      this.busy.set(null);
      this.refresh.bump();
    }
  }

  settle(p: ClosingPoint) {
    if (!this.closing() || p.kind !== 'line' || !p.plannedDate) return;
    const done = `« ${p.label} » : ${p.direction === 'income' ? 'reçue' : 'payée'} le ${dateText(p.plannedDate)}.`;
    return this.act(p.id, () => p.lineKind === 'occurrence'
      ? this.bpm.settleOccurrence(p.recurrenceId!, { requestKey: newRequestKey('closing-settle'), occurrenceDate: p.occurrenceDate!, realizedDate: p.plannedDate! })
      : this.bpm.realizeOperation(p.operationId!, { expectedRevision: p.revision!, realizedDate: p.plannedDate! }), done);
  }

  deferNotice(label: string, periodLabel: string, targetLabel: string | null): string {
    return targetLabel
      ? texteDuSite('libelle.cycles.cloture.libelle-nest-pas-valide-dans-libelle2', { libelle: label, libelleB: periodLabel, libelleC: targetLabel })
      : texteDuSite('libelle.cycles.cloture.libelle-reste-a-traiter-dans-libelle2', { libelle: label, libelleB: periodLabel });
  }

  finalizeNotice(periodLabel: string, result: number, nextLabel: string, deferredCount: number): string {
    const deferred = deferredCount ? ' ' + texteDuSite('libelle.cycles.cloture.points-non-valides-se-reverront', { nombre: deferredCount }) : '';
    return texteDuSite('libelle.cycles.cloture.libelle-est-cloture-montant-capitalises-dans', {
      libelle: periodLabel,
      montant: signedCents(Math.round(result * 100)),
      libelleB: nextLabel,
      reports: deferred,
    });
  }

  runningFocusTitle(periodLabel: string, openCount: number): string {
    return texteDuSite('libelle.cycles.cloture.points-a-valider', { libelle: periodLabel, nombre: openCount });
  }

  defer(p: ClosingPoint, toPeriodKey: string | null) {
    const j = this.j()!;
    const target = j.targets.find((t) => t.key === toPeriodKey);
    return this.act(
      p.id,
      () => this.bpm.closingDecision({
        periodKey: j.period!.key,
        defer: { pointId: p.id, toPeriodKey },
        ...(j.cycleRevision != null ? { expectedRevision: j.cycleRevision } : {}),
      }),
      this.deferNotice(p.label, j.period!.label, target?.label ?? null),
    );
  }
  finalize() {
    const j = this.j();
    const pv = this.preview();
    if (!j?.canClose || !pv || !j.period) return;
    return this.act('finalize', async () => {
      const r = await this.bpm.finalizeClosing({ requestKey: this.closeKey, periodKey: j.period!.key, expectedResultCents: pv.resultCents });
      this.closeKey = newRequestKey('closing');
      this.notice.set({ text: this.finalizeNotice(r.closure.periodLabel, r.closure.result, j.next!.label, r.deferredCount), tone: 'success' });
    }, null);
  }
  runPrimary() {
    if (this.j()?.canClose) return void this.finalize();
    this.goTo(this.firstTodo() ? `closing-step-${this.firstTodo()}` : 'closing-path-title');
  }
  readonly primaryLabel = computed(() => {
    const j = this.j();
    if (!j?.period) return texteDuSite('libelle.cycles.cloture.regler-le-cycle-2');
    if (j.canClose) return `Clôturer ${j.period.label}`;
    return j.phase === 'to_close' ? texteDuSite('libelle.cycles.cloture.finaliser-les-points-pourcentage', { pourcentage: percentText(j.percent) }) : texteDuSite('libelle.cycles.cloture.suivre-les-points-pourcentage', { pourcentage: percentText(j.percent) });
  });

  openLine(id: string | null) { if (id) this.lineId.set(id); }

  readonly decisionPoint = signal<ClosingPoint | null>(null);
  fixable(p: ClosingPoint) {
    return p.kind === 'line' ? !!p.lineId : p.kind === 'decision' && !!p.project?.coreProjectId && !!p.decisionId;
  }
  fix(p: ClosingPoint) {
    if (!this.fixable(p)) return;
    if (p.kind === 'line') this.openLine(p.lineId);
    else this.decisionPoint.set(p);
  }
  decided(text: string) {
    this.decisionPoint.set(null);
    this.notice.set({ text, tone: 'success' });
    this.refresh.bump();
  }
  readonly capRefs = signal<string[] | null>(null);
  capSaved(text: string) {
    this.capRefs.set(null);
    this.saved(text);
  }
  readonly entryDefaults = computed<Partial<EntryInput>>(() => {
    const q = this.ctx.query();
    return { direction: q.get('entryDirection') === 'income' ? 'income' : 'charge', ...(q.get('entryPaid') === '1' ? { status: 'realized' as const } : {}) };
  });
  private pointOf(id: string | undefined) { return id ? this.j()?.points.find((p) => p.id === id) ?? null : null; }
  private firstOpen(kind: ClosingPoint['kind']) { return this.openPoints().find((p) => p.kind === kind && this.fixable(p)) ?? null; }
  private pointFor(f: ClosingFix) {
    const t = f.target;
    if (t.kind === 'decisions') return f.itemId ? this.pointOf(f.itemId) : this.firstOpen('decision');
    if (t.kind === 'page' && t.path === 'echeances' && f.check.key === 'points') return this.firstOpen('line');
    if (t.kind === 'page' && t.path === 'echeances' && f.check.key === 'caps') {
      const centers = new Set(f.check.items.map((i) => i.label));
      return this.openPoints().find((p) => p.kind === 'line' && p.status === 'pending' && !!p.costCenterLabel && centers.has(p.costCenterLabel) && this.fixable(p)) ?? null;
    }
    return null;
  }
  private capRefsOf(f: ClosingFix) {
    return f.target.kind === 'center' ? [f.target.ref] : f.check.items.flatMap((i) => (i.target?.kind === 'center' ? [i.target.ref] : []));
  }
  readonly canFixCheck = (f: ClosingFix): boolean => {
    const t = f.target;
    switch (t.kind) {
      case 'line': return !!t.id;
      case 'decisions': { const p = this.pointFor(f); return !!p && this.fixable(p); }
      case 'center': return !!t.ref;
      case 'page':
        return (t.path === 'plafonds' && this.capRefsOf(f).length > 0) || !!this.pointFor(f);
      default: return false;
    }
  };
  fixCheck(f: ClosingFix) {
    if (!this.canFixCheck(f)) return;
    const t = f.target;
    const p = this.pointFor(f);
    if (p) this.fix(p);
    else if (t.kind === 'line') this.openLine(t.id);
    else if (t.kind === 'center' || (t.kind === 'page' && t.path === 'plafonds')) this.capRefs.set(this.capRefsOf(f));
  }
  closeLine() { this.lineId.set(null); this.refresh.bump(); }
  editLine(line: RegisterLine) { this.lineId.set(null); void this.ctx.setQuery({ entry: line.id }); }
  saved(text: string) { this.notice.set({ text, tone: 'success' }); this.refresh.bump(); }

  readonly focus = computed<BpmPageFocus | null>(() => {
    const j = this.j();
    if (!j?.period) return null;
    const open = this.openPoints().length;
    if (j.phase === 'running') {
      return { title: this.runningFocusTitle(j.period.label, open), detail: texteDuSite('libelle.cycles.cloture.dont-urgents-clore-au-plus-tot', { nombre: this.urgentCount(), date: dateText(j.opensOn!) }), tone: 'info' };
    }
    if (j.canClose) return { title: texteDuSite('libelle.cycles.cloture.libelle-est-pret-a-cloturer', { libelle: j.period.label }), detail: texteDuSite('libelle.cycles.cloture.la-cloture-lance-libelle', { libelle: j.next!.label }), tone: 'success' };
    return { title: `${j.period.label} en clôture : ${percentText(j.percent)}`, detail: `Reste : ${(j.remaining ?? []).join(', ')}.`, tone: 'warning' };
  });
  readonly result = computed<BpmPageResult | null>(() => {
    const n = this.notice();
    if (n) return { message: n.text, tone: n.tone };
    if (this.busy() === 'finalize') return { message: texteDuSite('libelle.cycles.cloture.cloture-en-cours-bilan-fige-resultat'), tone: 'info' };
    return null;
  });

  readonly cents = cents;
  readonly dateText = dateText;
  readonly whenOf = whenOf;
  readonly pct = pct;
  readonly plural = plural;
}
