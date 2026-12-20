import { computed, Injectable, inject, linkedSignal, signal } from '@angular/core';
import { ActivatedRoute } from '@angular/router';
import { texteDuSite } from '../../../core/rjsf-texte/textes';
import { injectPageWorkspace } from '../../../plan/page-workspace';
import { Api } from '../../../core/api.service';
import { cents, shortDate, tone } from '../../../core/format';
import { listeDuSite } from '../../../core/listes';
import { BpmApi, BpmRegister, CHARGE_NATURE_LABEL, ChargeNature, Direction, EntryInput, LineStatus, RegisterLine, RegisterQuery, RegisterScope } from '../../../platform/connexion';
import { bpmLoader, BpmPageContext } from '../../../platform/connexion';
import type { BpmPageFocus } from '../ui/page-focus';
import { overCapsOf } from '../ui/caps';
import { nextOpenLine } from '../ui/line-priority';
import { settlementOutsideWindow } from './period-presentation';

const STATUS_LABEL = listeDuSite<LineStatus>('echeances.statut');
const GROUP_LABEL: Record<string, string> = listeDuSite('depenses.regroupement');
/** Filtres du panneau Affiner (la recherche et le sens restent à part). */
const REFINE_KEYS = ['status', 'nature', 'center', 'taskId', 'budgetId', 'scope', 'from', 'to'] as const;
const NATURES: ChargeNature[] = ['indispensable', 'courante', 'projet'];
type GroupFlowSummary = { plannedCents: number; settledCents: number | null; openCents: number };

/**
 * Contrôleur headless du registre des dépenses/mouvements (REV-10) : partagé par l'interface standard
 * (BPM-Astra) et les interfaces spécifiques (Mon projet de vie), via `bpm/contrat-interface/`.
 */
@Injectable()
export class BpmExpensesController {
  readonly flowSides = [{ key: 'income', label: 'Entrées' }, { key: 'charge', label: 'Sorties' }] as const;
  workspace = injectPageWorkspace();
  queryCarry = computed(() => Object.fromEntries(this.ctx.query().keys.map(key => [key, this.ctx.query().get(key)!])));
  bpm = inject(BpmApi);
  private api = inject(Api);
  ctx = inject(BpmPageContext);

  /** Reste à régler net (à recevoir − à payer) : la ligne du bas du cadre « Solde des flux réglés ». */
  openNetCents(totals: BpmRegister['totals']): number {
    return (totals.byDirection?.income?.openCents ?? 0) - (totals.byDirection?.charge?.openCents ?? 0);
  }
  readonly showsLifeProjects = inject(ActivatedRoute).snapshot?.data?.['registerScope'] === 'life-with-projects';
  readonly scope = computed<RegisterScope>(() => {
    const scope = this.ctx.q('scope')();
    if (scope === 'consolidated' || scope === 'life-with-projects' || scope === 'principal') return scope;
    return this.showsLifeProjects ? 'life-with-projects' : 'principal';
  });

  readonly statuses: LineStatus[] = ['late', 'due', 'pending', 'settled', 'unrealized'];
  readonly statusLabel = STATUS_LABEL;
  readonly groupKeys = ['center', 'nature', 'project', 'date'] as const;
  readonly natures = NATURES;
  readonly natureLabel = CHARGE_NATURE_LABEL;
  readonly groupLabel = GROUP_LABEL;
  date = shortDate;

  // ---------- paramètres d'URL ----------
  dateBasis = computed<'planned' | 'realized'>(() => this.ctx.q('dateBasis')() === 'realized' ? 'realized' : 'planned');
  setDateBasis(value: string) {
    this.ctx.setQuery({ dateBasis: value === 'realized' ? value : null, status: null });
  }

  /** Sens : absent = charges (défaut), `income`, `all`. */
  direction = computed<'charge' | 'income' | 'all'>(() => {
    const d = this.ctx.query().get('direction');
    return d === 'income' || d === 'charge' ? d : 'all';
  });
  groupBy = computed<'center' | 'nature' | 'famille' | 'project' | 'date'>(() => {
    const g = this.ctx.query().get('groupBy');
    return g === 'nature' || g === 'famille' || g === 'project' || g === 'date' ? g : 'center';
  });
  /** Nature de charge filtrée (indispensable, courante, projet) — lien direct depuis « Gestion du projet de vie ». */
  nature = computed<ChargeNature | null>(() => {
    const n = this.ctx.query().get('nature') as ChargeNature | null;
    return n && NATURES.includes(n) ? n : null;
  });
  customWindow = computed(() => !!(this.ctx.q('from')() && this.ctx.q('to')()));
  windowError = computed(() => {
    const from = this.ctx.q('from')();
    const to = this.ctx.q('to')();
    if ((from && !to) || (!from && to)) return texteDuSite('libelle.budget.mouvements.fenetre-incomplete-renseignez-les-deux-dates');
    if (from && to && to < from) return texteDuSite('libelle.budget.mouvements.la-fin-de-la-fenetre-precede');
    return null;
  });
  budgetSel = computed(() => this.ctx.q('budgetId')() || this.scope());
  selectedId = computed(() => this.ctx.q('occurrence')() || this.ctx.q('operation')() || this.ctx.q('ligne')() || null);

  private query = computed<RegisterQuery>(() => {
    const q = this.ctx.query();
    const get = (k: string) => q.get(k) || undefined;
    const dir = this.direction();
    const windowOk = this.customWindow() && !this.windowError();
    return {
      period: this.ctx.period(),
      dateBasis: this.dateBasis(),
      q: get('q'),
      direction: dir === 'all' ? '' : dir,
      status: get('status') as LineStatus | undefined,
      nature: this.nature() ?? undefined,
      center: get('center'),
      taskId: get('taskId'),
      budgetId: get('budgetId'),
      scope: this.scope() === 'principal' ? undefined : this.scope(),
      groupBy: this.groupBy(),
      ...(windowOk ? { from: get('from'), to: get('to') } : {}),
    };
  });

  // ---------- lectures ----------

  reg = bpmLoader(() => this.query(), (q) => this.bpm.register(q));
  private centersRead = bpmLoader(() => 0, () => this.bpm.costCenters());
  private tasksRead = bpmLoader(() => 0, () => this.api.tasks().catch(() => []));

  focusLineDetail(line: RegisterLine): string {
    return texteDuSite('libelle.budget.mouvements.libelle-libelle2-montant-ouvrez-la-fiche', { libelle: line.statusLabel, libelleB: line.label, montant: cents(line.plannedCents) });
  }

  nextLine = computed(() => nextOpenLine(this.reg.data()?.lines ?? []));
  pageFocus = computed<BpmPageFocus | null>(() => {
    const r = this.reg.data();
    if (!r) return null;
    if (this.reg.error()) return { title: texteDuSite('libelle.budget.mouvements.derniere-lecture-a-actualiser'), detail: texteDuSite('libelle.budget.mouvements.les-donnees-de-la-selection-peuvent'), tone: 'warning' };
    const line = this.nextLine();
    return { title: texteDuSite('libelle.budget.mouvements.nombre-accord-nombre-ligne-lignes-dans', { nombre: r.totals.lineCount }), detail: line ? this.focusLineDetail(line) : r.totals.lineCount ? texteDuSite('libelle.budget.mouvements.aucune-echeance-ouverte-dans-la-selection') : r.totals.unfilteredCount ? texteDuSite('libelle.budget.mouvements.des-lignes-existent-dans-la-periode') : texteDuSite('libelle.budget.mouvements.commencez-par-saisir-une-entree-ou'), tone: line?.status === 'late' ? 'warning' : 'info' };
  });
  reviewNext() {
    const line = this.nextLine();
    if (line) void this.ctx.setQuery(this.lineQuery(line));
  }

  budgets = computed(() => this.reg.data()?.context.budgets ?? []);
  readonly scopeLabel = computed(() => this.reg.data()?.context.scopeLabel ?? texteDuSite('libelle.budget.mouvements.quotidien-et-projets-de-la-vie-2'));
  byId = computed(() => new Map((this.reg.data()?.lines ?? []).map((l) => [l.id, l] as const)));
  expandedGroups = linkedSignal(() => {
    this.ctx.userId();
    this.ctx.period();
    this.groupBy();
    return new Set<string>();
  });
  openGroupCount = computed(() => this.reg.data()?.groups.filter(g => this.expandedGroups().has(g.key)).length ?? 0);
  setGroupExpanded(key: string, open: boolean) {
    if (!this.showsLifeProjects || this.expandedGroups().has(key) === open) return;
    const next = new Set(this.expandedGroups());
    if (open) next.add(key);
    else next.delete(key);
    this.expandedGroups.set(next);
  }
  expandAllGroups(open: boolean) {
    this.expandedGroups.set(new Set(open ? this.reg.data()?.groups.map(g => g.key) : []));
  }
  groupSummaries = computed(() => {
    const lines = this.byId();
    const realized = this.dateBasis() === 'realized';
    return new Map((this.reg.data()?.groups ?? []).map(group => {
      const totals: Record<Direction, GroupFlowSummary> = {
        income: { plannedCents: 0, settledCents: 0, openCents: 0 },
        charge: { plannedCents: 0, settledCents: 0, openCents: 0 },
      };
      for (const id of group.lineIds) {
        const line = lines.get(id);
        if (!line || line.special) continue;
        const flow = totals[line.direction];
        flow.plannedCents += line.plannedCents;
        if (line.settled) {
          flow.settledCents = flow.settledCents === null || line.realizedCents === null
            ? null : flow.settledCents + line.realizedCents;
        }
        if (line.status === 'late' || line.status === 'due' || line.status === 'pending') flow.openCents += line.plannedCents;
      }
      const balanceCents = realized
        ? totals.income.settledCents === null || totals.charge.settledCents === null
          ? null : totals.income.settledCents - totals.charge.settledCents
        : totals.income.plannedCents - totals.charge.plannedCents;
      return [group.key, { ...totals, balanceCents, tone: tone(balanceCents) }] as const;
    }));
  });
  centerOptions = computed(() => {
    const dir = this.direction();
    return (this.centersRead.data() ?? []).filter((c) => dir === 'all' || c.direction === dir);
  });
  /** Plafond d'un poste quand le registre lit une période du budget de vie, regroupé par poste. */
  groupCap(key: string) {
    const caps = this.reg.data()?.caps;
    if (!caps || this.direction() === 'income') return null;
    const m = this.groupBy() === 'center' ? caps.centers[key] : null;
    return m && m.capCents !== null ? m : null;
  }
  /** Postes dépassés de la période. */
  overCaps = computed(() =>
    this.direction() === 'income' ? [] : overCapsOf(this.reg.data()?.caps, (ref) => (this.centersRead.data() ?? []).find((c) => c.ref === ref)?.label),
  );
  taskOptions = computed(() => {
    const projects = new Set(this.budgets().filter((b) => b.role === 'standard').map((b) => b.coreProjectId));
    return (this.tasksRead.data() ?? []).filter((t) => t.task.projectId && projects.has(t.task.projectId)).map((t) => ({ id: t.task.id, title: t.task.title }));
  });

  labels = computed(() => {
    const d = this.direction();
    return d === 'income' ? { paid: 'Reçu', toPay: 'À recevoir' } : d === 'all' ? { paid: 'Réglé', toPay: 'À régler' } : { paid: 'Payé', toPay: 'À payer' };
  });
  outsideWindow = (line: RegisterLine) => settlementOutsideWindow(line, this.reg.data()?.window);

  /** Phrase du bandeau (source : « Vos charges, payées et à venir. »), selon le sens lu. */
  lead = computed(() => {
    const d = this.direction();
    if (this.dateBasis() === 'realized') return texteDuSite('libelle.budget.mouvements.vos-reglements-classes-selon-leur-date');
    return d === 'income' ? texteDuSite('libelle.budget.mouvements.vos-entrees-recues-et-a-venir') : d === 'all' ? texteDuSite('libelle.budget.mouvements.vos-entrees-et-charges-reglees-et') : texteDuSite('libelle.budget.mouvements.vos-charges-payees-et-a-venir');
  });
  notes = computed(() => {
    const d = this.direction();
    if (this.dateBasis() === 'realized') return { paid: texteDuSite('libelle.budget.mouvements.montants-reellement-regles-dans-la-fenetre'), toPay: '', unrealized: '' };
    if (d === 'income') return { paid: texteDuSite('libelle.budget.mouvements.montants-recus-des-entrees-prevues-sur'), toPay: texteDuSite('libelle.budget.mouvements.entrees-prevues-pas-encore-recues'), unrealized: texteDuSite('libelle.budget.mouvements.entrees-restees-sans-reception-a-la') };
    if (d === 'all') return { paid: texteDuSite('libelle.budget.mouvements.reglements-des-echeances-prevues-sur-cette'), toPay: texteDuSite('libelle.budget.mouvements.echeances-prevues-sans-reglement-enregistre'), unrealized: texteDuSite('libelle.budget.mouvements.echeances-restees-sans-reglement-a-la') };
    return { paid: texteDuSite('libelle.budget.mouvements.reglements-des-charges-prevues-sur-cette'), toPay: texteDuSite('libelle.budget.mouvements.charges-prevues-sans-paiement-enregistre'), unrealized: texteDuSite('libelle.budget.mouvements.charges-restees-sans-paiement-a-la') };
  });
  listTitle = computed(() => {
    const g = this.groupBy();
    if (g === 'project') return texteDuSite('libelle.budget.mouvements.par-projet');
    if (g === 'nature') return texteDuSite('libelle.budget.mouvements.par-nature-indispensables-courantes-et-projets');
    if (g === 'famille') return GROUP_LABEL['famille'];
    if (g === 'date') return this.dateBasis() === 'realized' ? texteDuSite('libelle.budget.mouvements.par-date-de-reglement') : texteDuSite('libelle.budget.mouvements.par-date-prevue');
    const d = this.direction();
    return d === 'income' ? texteDuSite('libelle.budget.mouvements.entrees-par-poste') : d === 'all' ? texteDuSite('libelle.budget.mouvements.echeances-par-poste') : texteDuSite('libelle.budget.mouvements.depenses-par-poste');
  });
  /** Compatibilité avec les interfaces qui héritent encore de ces deux méthodes. */
  amountOf(l: RegisterLine) {
    return l.displayAmountCents ?? (l.settled ? l.realizedCents ?? l.plannedCents : l.plannedCents);
  }
  groupUnrealized(ids: string[]) {
    const group = this.reg.data()?.groups.find(g => g.lineIds === ids);
    if (group) return group.unrealizedCents;
    const map = this.byId();
    return ids.reduce((sum, id) => {
      const line = map.get(id);
      return line?.status === 'unrealized' ? sum + line.plannedCents : sum;
    }, 0);
  }

  /** Filtres actifs du panneau Affiner, avec un libellé lisible. */
  activeRefine = computed(() => {
    const q = this.ctx.query();
    const out: { key: string; label: string }[] = [];
    const status = q.get('status') as LineStatus | null;
    if (status) out.push({ key: 'status', label: `État : ${STATUS_LABEL[status] ?? status}` });
    const nature = this.nature();
    if (nature) out.push({ key: 'nature', label: `Nature : ${CHARGE_NATURE_LABEL[nature]}` });
    const center = q.get('center');
    if (center) out.push({ key: 'center', label: center === '__none__' ? 'Poste à préciser' : `Poste : ${(this.centersRead.data() ?? []).find((c) => c.ref === center)?.label ?? center}` });
    const task = q.get('taskId');
    if (task) out.push({ key: 'taskId', label: `Tâche : ${this.taskOptions().find((t) => t.id === task)?.title ?? task}` });
    const budgetId = q.get('budgetId');
    if (budgetId) out.push({ key: 'budgetId', label: `Budget : ${this.budgets().find((b) => b.id === budgetId)?.name ?? budgetId}` });
    else if (q.get('scope')) out.push({ key: 'scope', label: this.scopeLabel() });
    if (q.get('from') || q.get('to')) out.push({ key: 'from', label: `Fenêtre ${shortDate(q.get('from'))} → ${shortDate(q.get('to'))}` });
    return out;
  });
  refineOpen = signal(REFINE_KEYS.some((k) => !!this.ctx.query().get(k)));

  emptyText = computed(() => {
    const r = this.reg.data();
    if (r && r.totals.unfilteredCount > 0) return texteDuSite('libelle.budget.mouvements.aucune-ligne-ne-correspond-aux-filtres', { nombre: r.totals.unfilteredCount });
    if (this.dateBasis() === 'realized') return texteDuSite('libelle.budget.mouvements.aucun-reglement-enregistre-a-une-date');
    return this.direction() === 'income' ? texteDuSite('libelle.budget.mouvements.aucune-entree-prevue-dans-cette-fenetre') : texteDuSite('libelle.budget.mouvements.aucune-charge-prevue-dans-cette-fenetre');
  });

  // ---------- lien profond vers une ligne ----------

  isSelected = (l: RegisterLine) => {
    const id = this.selectedId();
    return !!id && (l.id === id || l.occurrenceKey === id || l.operationId === id);
  };
  missing = computed(() => {
    const id = this.selectedId();
    const r = this.reg.data();
    if (!id || !r || this.reg.loading()) return false;
    return !r.lines.some((l) => this.isSelected(l));
  });
  missingLine = bpmLoader(
    () => (this.missing() ? { id: this.selectedId()!, period: this.ctx.period() } : null),
    (k) => (k ? this.bpm.line(k.id, k.period) : Promise.resolve(null)),
  );
  /** Raisons factuelles de l'absence, déduites des filtres actifs et de la ligne lue. */
  missingReasons = computed(() => {
    const d = this.missingLine.data();
    const r = this.reg.data();
    if (!d || !r) return [];
    const l = d.line;
    const q = this.query();
    const out: string[] = [];
    const selectedDate = this.dateBasis() === 'realized'
      ? (r.context.scope === 'principal' ? l.accountingDate ?? l.realizedDate : l.realizedDate)
      : l.plannedDate;
    if (!selectedDate) out.push('aucun règlement n’est enregistré : passez en lecture par dates prévues pour retrouver cette échéance ;');
    else if (selectedDate < r.window.from || selectedDate > r.window.to) out.push(`sa date ${this.dateBasis() === 'realized' ? 'réelle' : 'prévue'} est hors de la fenêtre lue (${shortDate(r.window.from)} – ${shortDate(r.window.to)}) ;`);
    if (q.direction && l.direction !== q.direction) out.push(`le sens affiché est « ${q.direction === 'income' ? 'Entrées' : 'Charges'} » ;`);
    if (q.status && l.status !== q.status) out.push(`le filtre d'état est « ${STATUS_LABEL[q.status as LineStatus]} » ;`);
    if (q.nature && l.nature !== q.nature) out.push(l.nature ? `sa nature est « ${CHARGE_NATURE_LABEL[l.nature]} », le filtre lit « ${CHARGE_NATURE_LABEL[q.nature]} » ;` : 'le filtre de nature ne retient que des charges ;');
    if (q.center && (q.center === '__none__' ? l.centerKnown : l.costCenterRef !== q.center)) out.push('le filtre de centre l’exclut ;');
    if (q.taskId && l.taskId !== q.taskId) out.push('le filtre de tâche l’exclut ;');
    if (q.budgetId && l.budgetId !== q.budgetId) out.push('elle appartient à un autre budget que celui sélectionné ;');
    else if (r.context.scope === 'principal' && l.budgetRole !== 'life' && (l.projectPosting !== 'validated' || l.fundingSource !== 'cycle')) out.push('l’imputation de ce mouvement ne figure pas dans le résultat du cycle ;');
    if (q.q) out.push(`la recherche « ${q.q} » est active ;`);
    return out;
  });

  lineQuery(l: RegisterLine) {
    return { operation: l.operationId ?? (l.occurrenceKey ? null : l.id), occurrence: l.occurrenceKey ?? null };
  }
  isNoneGroup(key: string) {
    const l = this.reg.data()?.lines.find((x) => x.costCenterRef === key);
    return !!l && !l.centerKnown;
  }

  // ---------- recherche (debounce, remplace l'entrée d'historique) ----------

  search = linkedSignal(() => this.ctx.q('q')());
  private searchTimer: ReturnType<typeof setTimeout> | undefined;
  onSearch(value: string) {
    this.search.set(value);
    clearTimeout(this.searchTimer);
    this.searchTimer = setTimeout(() => this.ctx.setQuery({ q: value.trim() ? value : null }, { replace: true }), 300);
  }

  // ---------- filtres ----------

  setDirection(d: 'charge' | 'income' | 'all') {
    // Le centre filtré dépend du sens : il est retiré s'il n'existe pas dans le nouveau sens.
    const center = this.ctx.q('center')();
    const keep = !center || center === '__none__' || d === 'all' || (this.centersRead.data() ?? []).some((c) => c.ref === center && c.direction === d);
    this.ctx.setQuery({ direction: d, ...(keep ? {} : { center: null }) });
  }
  /** Une nature ne classe que des charges : la choisir ramène le sens sur « Charges ». */
  setNature(n: string) {
    this.ctx.setQuery(n ? { nature: n, direction: 'charge' } : { nature: null });
  }
  setGroup(g: string) {
    this.ctx.setQuery({ groupBy: g === 'center' ? null : g });
  }
  /** Teinte du groupe : entrées en vert, charges en rouge, vue « Tout » neutre. */
  groupFlow = computed(() => (this.direction() === 'income' ? 'income' : this.direction() === 'charge' ? 'expense' : null));
  /** État source de la ligne : réglée = « recorded », ouverte = « pending », sinon non réalisée. */
  rowStatus(l: RegisterLine) {
    return l.status === 'settled' ? 'recorded' : l.status === 'unrealized' || l.status === 'project' ? 'unrealized' : 'pending';
  }
  setBudget(v: string) {
    const defaultScope = this.showsLifeProjects ? 'life-with-projects' : 'principal';
    if (v === 'life-with-projects' || v === 'principal' || v === 'consolidated') {
      this.ctx.setQuery({ budgetId: null, scope: v === defaultScope ? null : v, taskId: null });
    } else {
      this.ctx.setQuery({ budgetId: v, scope: null, taskId: null });
    }
  }
  setWindow(k: 'from' | 'to', v: string) {
    this.ctx.setQuery({ [k]: v || null });
  }
  clearOne(key: string) {
    return key === 'from' ? { from: null, to: null } : { [key]: null };
  }
  clearRefine() {
    this.ctx.setQuery(Object.fromEntries(REFINE_KEYS.map((k) => [k, null])));
  }
  clearAll() {
    clearTimeout(this.searchTimer);
    this.ctx.setQuery({ ...Object.fromEntries(REFINE_KEYS.map((k) => [k, null])), q: null, direction: 'all' });
  }
  /** Lecture libre centrée sur la date prévue de la ligne demandée (sans changer le cycle). */
  showDate(d: string) {
    this.ctx.setQuery({ ...Object.fromEntries(REFINE_KEYS.map((k) => [k, null])), q: null, direction: 'all', dateBasis: null, from: d, to: d });
  }

  // ---------- détail et éditeur ----------

  message = signal<string | null>(null);

  createDefaults = computed<Partial<EntryInput>>(() => {
    const center = this.ctx.q('center')();
    const budgetId = this.ctx.q('budgetId')();
    // Un lien de saisie dit son sens (« Saisir une entrée d’argent ») ; sinon, celui du filtre de la page.
    const asked = this.ctx.q('entryDirection')();
    const dir: Direction = (asked ?? this.direction()) === 'income' ? 'income' : 'charge';
    return {
      direction: dir,
      ...(center && center !== '__none__' ? { costCenterRef: center } : {}),
      ...(budgetId ? { budgetId } : {}),
    };
  });

  openCreate() {
    void this.ctx.setQuery({ entry: 'new' });
  }
  openEdit(l: RegisterLine) {
    void this.ctx.setQuery({ entry: l.id });
  }
  closeEditor() {
    void this.ctx.setQuery({ entry: null }, { replace: true });
  }
  onSaved(msg: string) {
    this.message.set(msg);
    this.closeEditor();
  }
  closeDetail() {
    this.ctx.setQuery({ operation: null, occurrence: null, ligne: null }, { replace: true });
  }

  /** Le registre expose des mesures abrégées. À l'ouverture seulement, lire les montants
   * du cycle entier et sa révision pour éviter de sauvegarder un montant filtré ou périmé. */
  readonly capRef = linkedSignal(() => {
    this.ctx.userId();
    this.ctx.period();
    return null as string | null;
  });
  readonly caps = bpmLoader(
    () => (this.capRef() ? { period: this.ctx.period() } : null),
    (key) => (key ? this.bpm.spendingCaps(key.period) : Promise.resolve(null)),
  );
  readonly capRow = computed(() => this.caps.data()?.centers.find((row) => row.ref === this.capRef()));
  openCap(event: Event, ref: string) {
    event.preventDefault();
    event.stopPropagation();
    this.message.set(null);
    this.capRef.set(ref);
  }
  capSaved(message: string) {
    this.capRef.set(null);
    this.message.set(message);
    this.ctx.refresh.bump();
  }

  readonly fmt = cents;
}
