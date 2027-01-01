import { Injectable, computed, effect, inject, linkedSignal, signal, untracked } from '@angular/core';
import { cents, eurosAbreges, parseAmount } from '../../../core/format';
import { MpvAcces, TamponRafraichissement } from '../tampon';
import type { SetupProfile } from '../tampon';
import { TamponContextePage } from '../../../platform/tampon/tampon-contexte';
import { creerEcriture, creerLectureTampon } from '../../../platform/tampon';
import { BPM_GOAL_CREATOR } from '../ui/bpm-page-path';
import type { PageFocus } from '../../../shared/page-toolbar.component';
import { seuils } from '../../../core/seuils';
import { texteDuSite } from '../../../core/textes';

export interface ObjectifDraft { savings: string; wealth: string; horizon: string; rate: string; inflation: string }

const text = (c: number | null | undefined) => (c === null || c === undefined ? '' : String(Math.round(c) / 100).replace('.', ','));
const pct = (value: number | null | undefined) => (value === null || value === undefined ? '' : String(value).replace('.', ','));
const num = (raw: string) => { const n = Number(raw.replace(',', '.').trim()); return raw.trim() === '' || !Number.isFinite(n) ? null : n; };

function draftOf(p: SetupProfile | null): ObjectifDraft {
  const v = p?.principal.vision;
  return {
    savings: text(v?.savingsTargetCents), wealth: text(p?.principal.patrimoine.objectiveCents),
    horizon: String(v?.horizonYears ?? 20), rate: pct(v?.annualReturnPct), inflation: pct(v?.inflationPct ?? 2),
  };
}

export const OBJECTIF_CHART_DIM = { W: 720, H: 250, L: 58, R: 18, T: 14, B: 30 } as const;
const compact = (c: number) => eurosAbreges(c / 100);

/** Relais Zone Tampon de la page « Objectif et projection ». */
@Injectable()
export class BpmObjectifRelais {
  readonly ctx = inject(TamponContextePage);
  private readonly api = inject(MpvAcces);
  private readonly refresh = inject(TamponRafraichissement);
  private readonly openGoalCreator = inject(BPM_GOAL_CREATOR, { optional: true });

  readonly profile = creerLectureTampon(() => 0, () => this.api.setupProfile());
  readonly life = creerLectureTampon(this.ctx.period, period => this.api.lifeManagement(period));
  private readonly saved = computed(() => draftOf(this.profile.data()));
  /** Une relecture ne remplace que les champs que la personne n'a pas touchés. */
  readonly draft = linkedSignal<ObjectifDraft, ObjectifDraft>({
    source: () => this.saved(),
    computation: (lu, avant) => {
      if (!avant) return lu;
      const touches = Object.entries(avant.value).filter(([champ, valeur]) => valeur !== avant.source[champ as keyof ObjectifDraft]);
      return { ...lu, ...Object.fromEntries(touches) };
    },
  });
  readonly dirty = computed(() => JSON.stringify(this.draft()) !== JSON.stringify(this.saved()));
  private readonly ecriture = creerEcriture('', (e) => e.messageUtilisateur);
  readonly busy = this.ecriture.enCours;
  readonly message = signal('');
  readonly error = this.ecriture.erreur;

  constructor() {
    effect(() => {
      if (this.ctx.query().get('goal') !== 'new' || !this.openGoalCreator) return;
      untracked(() => { this.openGoalCreator!(); void this.ctx.setQuery({ goal: null }, { replace: true }); });
    });
  }

  createGoal(): void {
    this.openGoalCreator?.();
  }

  readonly parsed = computed(() => {
    const d = this.draft(), s = this.saved();
    const money = (raw: string, fallback: string) => {
      const v = parseAmount(raw);
      return v === 'invalid' || (v !== null && v < 0) ? { value: parseAmount(fallback) as number | null, invalid: true } : { value: v, invalid: false };
    };
    const savings = money(d.savings, s.savings), wealth = money(d.wealth, s.wealth);
    const horizon = num(d.horizon), rate = num(d.rate), inflation = num(d.inflation);
    const b = seuils();
    const dans = (x: number | null, { min, max }: { min: number; max: number }): x is number => x !== null && x >= min && x <= max;
    return {
      savings, wealth,
      horizon: dans(horizon, b.borneHorizon) ? Math.round(horizon) : num(s.horizon) ?? b.defautHorizon,
      rate: d.rate.trim() === '' ? null : dans(rate, b.borneRendement) ? rate : num(s.rate),
      inflation: dans(inflation, b.borneInflation) ? inflation : num(s.inflation) ?? b.defautInflation,
      invalid: savings.invalid || wealth.invalid
        || (d.horizon !== s.horizon && (!dans(horizon, b.borneHorizon) || !Number.isInteger(horizon)))
        || (d.rate !== s.rate && d.rate.trim() !== '' && !dans(rate, b.borneRendement))
        || (d.inflation !== s.inflation && !dans(inflation, b.borneInflation)),
    };
  });

  private readonly query = computed(() => {
    const p = this.parsed(), saved = parseAmount(this.saved().savings);
    const base = typeof saved === 'number' ? saved : 0;
    const extra = p.savings.value === null ? 0 : p.savings.value - base;
    return { basis: 'savings-goal' as const, horizon: p.horizon, rate: p.rate ?? undefined, inflation: p.inflation, extra: extra ? Math.round(extra * 100) / 100 : undefined };
  });
  readonly projection = creerLectureTampon(this.query, q => this.api.projection(q));

  readonly wealthTargetCents = computed(() => {
    const v = this.parsed().wealth.value;
    return v === null ? null : Math.round(v * 100);
  });

  readonly arrivee = computed(() => {
    const p = this.life.data()?.patrimoine;
    if (!p || p.remainingCents === null || this.draft().wealth !== this.saved().wealth) return null;
    return { resteCents: p.remainingCents, partPct: p.progressPct ?? '' };
  });

  readonly reached = computed(() => {
    const target = this.wealthTargetCents(), rows = this.projection.data()?.rows ?? [];
    if (target === null || !rows.length) return null;
    const row = rows.find(r => r.realCents >= target);
    return row ? { year: row.year, n: row.n } : { year: null, n: null };
  });

  readonly year = linkedSignal(() => (this.projection.data()?.rows.length ? this.projection.data()!.rows.length - 1 : 0));
  readonly cursor = computed(() => this.projection.data()?.rows[this.year()] ?? null);

  readonly chart = computed(() => {
    const { W, H, L, R, T, B } = OBJECTIF_CHART_DIM;
    const rows = this.projection.data()?.rows ?? [];
    if (rows.length < 2) return null;
    const target = this.wealthTargetCents();
    const max = Math.max(...rows.map(r => r.nominalCents), target ?? 0, 1);
    const x = (i: number) => L + (i / (rows.length - 1)) * (W - L - R);
    const y = (v: number) => T + (1 - Math.max(0, v) / max) * (H - T - B);
    const line = (key: 'nominalCents' | 'realCents') => rows.map((r, i) => `${i ? 'L' : 'M'}${x(i).toFixed(1)},${y(r[key]).toFixed(1)}`).join(' ');
    const nominal = line('nominalCents');
    const ticks = [0, 0.25, 0.5, 0.75, 1].map(f => ({ y: y(max * f), label: compact(max * f) }));
    const every = Math.max(1, Math.ceil(rows.length / 7));
    const years = rows.map((r, i) => ({ x: x(i), label: String(r.year) })).filter((_, i) => i % every === 0 || i === rows.length - 1);
    const goals = (this.projection.data()?.goals ?? []).filter(g => g.year !== undefined).map(g => {
      const i = rows.findIndex(r => r.year >= (g.year ?? 0));
      return i < 0 ? null : { x: x(i), label: g.label, status: g.status };
    }).filter((g): g is NonNullable<typeof g> => !!g);
    const sel = this.year();
    return {
      area: `${nominal} L${x(rows.length - 1).toFixed(1)},${y(0).toFixed(1)} L${x(0).toFixed(1)},${y(0).toFixed(1)} Z`,
      nominal, real: line('realCents'), ticks, years, goals,
      target: target === null ? null : y(target),
      cursor: { x: x(sel), nominal: y(rows[sel]?.nominalCents ?? 0), real: y(rows[sel]?.realCents ?? 0) },
    };
  });

  readonly cycleCheck = computed(() => {
    const d = this.life.data(), target = this.parsed().savings.value;
    if (!d || target === null) return null;
    const expected = d.cycle.flows?.expectedCents ?? null;
    const targetCents = Math.round(target * 100);
    return { period: d.cycle.period?.label ?? texteDuSite('libelle.quotidien.vues.cycle-en-cours'), expected, targetCents, gap: expected === null ? null : expected - targetCents, daysLeft: d.cycle.days?.left ?? null };
  });

  readonly focus = computed((): PageFocus | null => {
    if (this.dirty()) return {
      title: texteDuSite('libelle.patrimoine.projection.essai-en-cours'),
      detail: texteDuSite('libelle.patrimoine.projection.essai-en-cours-detail'),
      tone: 'info',
    };
    const c = this.cycleCheck();
    if (!c || c.gap === null) return null;
    const euro = (v: number) => cents(v, 'carte');
    return c.gap >= 0
      ? {
        title: texteDuSite('libelle.patrimoine.projection.periode-objectif-tenu', { periode: c.period }),
        detail: texteDuSite('libelle.patrimoine.projection.solde-prevu-pour-vises', { prevu: euro(c.expected ?? 0), vise: euro(c.targetCents) }),
        tone: 'success',
      }
      : {
        title: texteDuSite('libelle.patrimoine.projection.periode-il-manque', { periode: c.period, manque: euro(-c.gap) }),
        detail: texteDuSite('libelle.patrimoine.projection.le-solde-prevu-ne-couvre-pas'),
        tone: 'warning',
      };
  });

  set(field: keyof ObjectifDraft, value: string): void {
    this.message.set('');
    this.draft.update(d => ({ ...d, [field]: value }));
  }

  pickYear(value: string): void {
    this.year.set(Number(value));
  }

  reset(): void {
    this.draft.set(this.saved());
    this.ecriture.signaler('');
  }

  async save(): Promise<void> {
    const p = this.profile.data();
    const v = this.parsed();
    if (!p || this.busy()) return;
    if (v.invalid) { this.ecriture.signaler(texteDuSite('libelle.patrimoine.projection.corrigez-les-montants-et-les-pourcentages')); return; }
    const d = this.draft(), s = this.saved();
    await this.ecriture.lancer(async () => {
      await this.api.saveCap(p.principal, {
        ...(d.savings !== s.savings && { savingsTarget: v.savings.value }),
        ...(d.wealth !== s.wealth && { objective: v.wealth.value }),
        ...(d.horizon !== s.horizon && { horizonYears: v.horizon }),
        ...(d.rate !== s.rate && { annualReturnPct: v.rate }),
        ...(d.inflation !== s.inflation && { inflationPct: v.inflation }),
      });
      this.message.set(texteDuSite('libelle.patrimoine.projection.votre-cap-est-enregistre-chaque-cycle'));
      this.refresh.bump();
    });
  }
}
