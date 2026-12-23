import { ChangeDetectionStrategy, Component, computed, inject, input, output } from '@angular/core';
import { texteDuSite } from '../../../core/rjsf-texte/textes';
import { heure, SignedCentsPipe } from '../../../core/format';
import { TargetNavigation, type SemanticPage, type SemanticTarget } from '../../../platform/target';
import type { ClosingCheck, ClosingCheckTarget } from '../../../platform/connexion';
import { BpmRouterLink } from '../ui/bpm-router-link';
import { AlertTone } from './closing-kit';
import { TextePipe } from '../../../core/textes';

/** Une étape ou un élément d'un contrôle, à régler en fenêtre : le contrôle, la cible, l'élément s'il y en a un. */
export interface ClosingFix { check: ClosingCheck; target: ClosingCheckTarget; itemId?: string }

/** Ce qu'était chaque contrôle au dernier passage sur la page (pour dire ce que l'action a changé). */
export interface ChecksBaseline { at: string; checks: Record<string, { state: string; count: number; done: number | null }> }

/** Ton d'alerte d'un contrôle : vert s'il est bon, puis du bleu au rouge selon son niveau et son état. */
export function checkTone(c: Pick<ClosingCheck, 'level' | 'state'>): AlertTone {
  if (c.state === 'ok') return 'ok';
  if (c.state === 'later') return 'n1';
  if (c.state === 'fail') return 'n4';
  return c.level === 'blocking' ? 'n3' : c.level === 'warning' ? 'n2' : 'n1';
}

/**
 * Résolution des incohérences (section « Cohérence du cycle », dépliée) : pour chaque contrôle qui ne va pas, ce qui
 * ne va pas, pourquoi c'est important, les étapes pour le résoudre (avec l'endroit du site où agir), sa progression,
 * les éléments à corriger, et ce qui a changé depuis le dernier passage. Les contrôles bons se lisent à part.
 */
@Component({
  selector: 'bpm-closing-resolution',
  changeDetection: ChangeDetectionStrategy.OnPush,
  imports: [TextePipe, BpmRouterLink, SignedCentsPipe],
  template: `
    @if (problems().length) {
      <ol class="rs-list">
        @for (c of problems(); track c.key) {
          <li class="rs-card" [attr.data-tone]="tone(c)" [id]="'closing-check-' + c.key">
            <header class="rs-head">
              <span class="rs-icon" aria-hidden="true"></span>
              <div class="rs-title"><strong>{{ c.label }}</strong><small>{{ levelLabel[c.level] }} · {{ stateLabel[c.state] }}</small></div>
              <b class="rs-value">{{ c.value }}</b>
            </header>
            @if (c.resolution?.problem) { <p class="rs-problem">{{ c.resolution!.problem }}</p> }
            @if (c.resolution?.why) { <p class="rs-why"><b>{{ 'libelle.bpm.closing-resolution.pourquoi-cest-important' | texte }}</b>{{ c.resolution!.why }}</p> }
            @if (c.resolution?.progress; as pr) {
              @if (pr.total) {
                <div class="rs-progress">
                  <span class="rs-bar" aria-hidden="true"><i [style.width.%]="(pr.done * 100) / pr.total"></i></span>
                  <small>{{ pr.done }} / {{ pr.total }} · {{ pr.total - pr.done ? 'encore ' + (pr.total - pr.done) : 'terminé' }}</small>
                </div>
              }
            }
            @if (deltaOf(c); as d) { <p class="rs-delta">{{ d }}</p> }
            @if (c.resolution?.steps?.length) {
              <div class="rs-how">
                <span class="rs-sub">{{ 'libelle.bpm.closing-resolution.pour-resoudre' | texte }}</span>
                <ol class="rs-steps">
                  @for (st of c.resolution!.steps; track $index) {
                    <li>
                      <span class="rs-n" aria-hidden="true">{{ $index + 1 }}</span>
                      <span class="rs-text">{{ st.text }}</span>
                      <span class="rs-acts">
                        @if (fixOf(c, st.target); as f) { <button type="button" class="rs-fix" (click)="fix.emit(f)">{{ 'libelle.bpm.closing-resolution.regler-le-probleme' | texte }}</button> }
                        @if (st.target?.kind === 'section') {
                          <button type="button" class="rs-go" (click)="go.emit(sectionOf(st.target))">{{ 'libelle.bpm.closing-resolution.voir-sur-cette-page' | texte }}</button>
                        } @else if (link(st.target); as l) {
                          <a class="rs-go" [routerLink]="l.path" [queryParams]="l.query">{{ 'libelle.bpm.closing-resolution.y-aller' | texte }}</a>
                        }
                      </span>
                    </li>
                  }
                </ol>
              </div>
            }
            @if (c.items.length) {
              <details class="rs-items" [open]="c.level === 'blocking' && c.items.length <= 5">
                <summary>{{ plural(c.items.length + (c.more ?? 0), 'élément à corriger', 'éléments à corriger') }}</summary>
                <ul>
                  @for (it of c.items; track it.id) {
                    <li>
                      <span>{{ it.label }}@if (it.detail) { <small> · {{ it.detail }}</small> }</span>
                      @if (it.amountCents !== null) { <b>{{ it.amountCents | signedCents }}</b> }
                      <span class="rs-acts">
                        @if (fixOf(c, it.target, it.id); as f) { <button type="button" class="rs-fix" (click)="fix.emit(f)">{{ 'libelle.bpm.closing-resolution.regler-le-probleme' | texte }}</button> }
                        @if (link(it.target); as l) { <a [routerLink]="l.path" [queryParams]="l.query">{{ 'libelle.bpm.closing-resolution.corriger' | texte }}</a> }
                      </span>
                    </li>
                  }
                </ul>
                @if (c.more) { <p class="rs-more">{{ 'libelle.bpm.closing-resolution.et-autres' | texte: { autres: plural(c.more, 'autre', 'autres') } }}</p> }
              </details>
            }
          </li>
        }
      </ol>
    } @else {
      <p class="rs-all-ok">{{ 'libelle.bpm.closing-resolution.tout-se-tient-aucune-incoherence-a-resou' | texte }}</p>
    }
    @if (fine().length) {
      <details class="rs-ok">
        <summary>{{ plural(fine().length, 'contrôle bon', 'contrôles bons') }}</summary>
        <ul>
          @for (c of fine(); track c.key) {
            <li><strong>{{ c.label }}</strong><b>{{ c.value }}</b><small>{{ c.text }}</small>@if (resolvedSince(c); as r) { <span class="rs-fixed">{{ r }}</span> }</li>
          }
        </ul>
      </details>
    }
  `,
  styles: `
    :host {
      --al-ok: var(--status-success, #087657); --al-n1: #2463a4; --al-n2: #a67c00; --al-n3: #c25e0b; --al-n4: var(--status-danger, #b63248);
      --r-line: var(--bpm-line, #e0dfe8); --r-muted: var(--bpm-muted, #66667a); --r-soft: var(--bpm-soft, #f7f7fa); --r-surface: var(--bpm-surface, #fff);
      --r-accent: var(--astra-iris, var(--app-accent, #0d7a5f));
      display: grid; gap: 10px; min-width: 0;
    }
    [data-tone='ok'] { --tone: var(--al-ok); } [data-tone='n1'] { --tone: var(--al-n1); } [data-tone='n2'] { --tone: var(--al-n2); }
    [data-tone='n3'] { --tone: var(--al-n3); } [data-tone='n4'] { --tone: var(--al-n4); }
    .rs-list { display: grid; gap: 10px; margin: 0; padding: 0; list-style: none; }
    .rs-card {
      display: grid; gap: 8px; padding: 13px 16px; border: 1px solid var(--r-line); border-left: 3px solid var(--tone); border-radius: 10px;
      background: var(--r-surface); scroll-margin-top: 140px;
    }
    .rs-head { display: grid; grid-template-columns: auto minmax(0, 1fr) auto; align-items: center; gap: 10px; }
    .rs-icon { display: grid; place-items: center; width: 24px; height: 24px; border-radius: 50%; background: var(--tone); color: var(--white); font-size: 13px; font-weight: 800; }
    .rs-icon::before { content: '!'; }
    .rs-card[data-tone='n4'] .rs-icon::before { content: '×'; }
    .rs-card[data-tone='n1'] .rs-icon::before { content: 'i'; }
    .rs-title { display: grid; min-width: 0; }
    .rs-title strong { font-size: 14px; }
    .rs-title small { color: var(--r-muted); font-size: 11.5px; }
    .rs-value { color: var(--tone); font-size: 14px; font-weight: 800; white-space: nowrap; font-variant-numeric: tabular-nums; }
    .rs-problem { margin: 0; font-size: 13.5px; font-weight: 650; }
    .rs-why { margin: 0; color: var(--r-muted); font-size: 12.5px; line-height: 1.5; }
    .rs-why b { display: block; color: var(--ink, var(--palette-ardoise-17)); font-size: 11px; letter-spacing: .05em; text-transform: uppercase; }
    .rs-progress { display: flex; align-items: center; gap: 10px; }
    .rs-bar { flex: 1; height: 7px; overflow: hidden; border-radius: 999px; background: var(--r-soft); }
    .rs-bar i { display: block; height: 100%; border-radius: inherit; background: var(--al-ok); }
    .rs-progress small { color: var(--r-muted); font-size: 12px; white-space: nowrap; font-variant-numeric: tabular-nums; }
    .rs-delta { margin: 0; padding: 6px 10px; border-radius: 8px; background: color-mix(in srgb, var(--al-ok) 10%, var(--r-surface)); color: var(--al-ok); font-size: 12.5px; font-weight: 650; }
    .rs-how { display: grid; gap: 6px; }
    .rs-sub { color: var(--r-muted); font-size: 11px; font-weight: 700; letter-spacing: .05em; text-transform: uppercase; }
    .rs-steps { display: grid; gap: 5px; margin: 0; padding: 0; list-style: none; }
    .rs-steps li { display: grid; grid-template-columns: auto minmax(0, 1fr) auto; align-items: baseline; gap: 8px; font-size: 13px; line-height: 1.45; }
    .rs-n { display: grid; place-items: center; width: 20px; height: 20px; border-radius: 6px; background: var(--r-surface); border: 1px solid var(--r-line); color: var(--tone); font-size: 11.5px; font-weight: 800; }
    .rs-go, .rs-items a { padding: 0; border: 0; background: none; color: var(--r-accent); font: inherit; font-size: 12.5px; font-weight: 700; text-decoration: none; white-space: nowrap; cursor: pointer; }
    .rs-go:hover, .rs-items a:hover { text-decoration: underline; }
    .rs-acts { display: inline-flex; flex-wrap: wrap; align-items: center; justify-content: flex-end; gap: 4px 10px; }
    .rs-fix {
      padding: 2px 10px; border: 0; border-radius: 999px; background: color-mix(in srgb, var(--r-accent) 11%, transparent);
      color: var(--r-accent); font: inherit; font-size: 12px; font-weight: 700; white-space: nowrap; cursor: pointer;
    }
    .rs-fix:hover { background: color-mix(in srgb, var(--r-accent) 19%, transparent); }
    .rs-items summary, .rs-ok summary { cursor: pointer; color: var(--r-accent); font-size: 12.5px; font-weight: 700; }
    .rs-items ul, .rs-ok ul { display: grid; gap: 4px; margin: 6px 0 0; padding: 0; list-style: none; }
    .rs-items li { display: grid; grid-template-columns: minmax(0, 1fr) auto auto; align-items: baseline; gap: 10px; padding: 5px 10px; border-radius: 6px; background: var(--r-surface); font-size: 12.5px; }
    .rs-items small, .rs-ok small, .rs-more { color: var(--r-muted); font-size: 11.5px; }
    .rs-items b { font-variant-numeric: tabular-nums; white-space: nowrap; }
    .rs-more { margin: 6px 0 0; }
    .rs-all-ok { display: flex; align-items: center; gap: 10px; margin: 0; padding: 10px 14px; border-radius: 10px; background: color-mix(in srgb, var(--al-ok) 7%, var(--r-surface)); color: var(--al-ok); font-size: 13.5px; font-weight: 650; }
    .rs-all-ok::before { content: '✓'; display: grid; place-items: center; width: 22px; height: 22px; border-radius: 50%; background: var(--al-ok); color: var(--white); font-size: 12px; font-weight: 800; }
    .rs-ok li { display: grid; grid-template-columns: minmax(0, 1fr) auto; gap: 0 10px; padding: 7px 12px; border: 1px solid var(--r-line); border-left: 3px solid var(--al-ok); border-radius: 8px; background: var(--r-surface); font-size: 12.5px; }
    .rs-ok b { color: var(--al-ok); white-space: nowrap; }
    .rs-ok small { grid-column: 1 / -1; }
    .rs-fixed { grid-column: 1 / -1; justify-self: start; padding: 1px 8px; border-radius: 999px; background: var(--al-ok); color: var(--white); font-size: 11px; font-weight: 700; }
    @container closing (max-width: 680px) { .rs-steps li { grid-template-columns: auto minmax(0, 1fr); } .rs-steps .rs-acts { grid-column: 2; justify-self: start; } .rs-items li { grid-template-columns: minmax(0, 1fr) auto; padding-inline: 0; } .rs-items .rs-acts { grid-column: 1 / -1; justify-content: flex-start; } .rs-card { padding: 10px 12px; } }
  `,
})
export class BpmClosingResolution {
  readonly checks = input.required<ClosingCheck[]>();
  readonly periodKey = input<string | null>(null);
  /** État des contrôles au dernier passage sur la page. */
  readonly baseline = input<ChecksBaseline | null>(null);
  /** Aller à une section de la page (étape « voir sur cette page »). */
  readonly go = output<string>();
  /** La page sait-elle ouvrir en fenêtre, sur elle-même, le formulaire qui règle cette étape ou cet élément ? */
  readonly canFix = input<(fix: ClosingFix) => boolean>(() => false);
  /** « Régler le problème » : la page ouvre la fenêtre, sans qu'on la quitte. */
  readonly fix = output<ClosingFix>();

  protected fixOf(check: ClosingCheck, target: ClosingCheckTarget | null | undefined, itemId?: string): ClosingFix | null {
    if (!target) return null;
    const f: ClosingFix = { check, target, itemId };
    return this.canFix()(f) ? f : null;
  }

  protected readonly problems = computed(() => this.checks().filter((c) => c.state !== 'ok'));
  protected readonly fine = computed(() => this.checks().filter((c) => c.state === 'ok'));
  protected readonly levelLabel: Record<string, string> = { blocking: texteDuSite('libelle.bpm.closing-resolution.bloquant-pour-la-cloture'), warning: texteDuSite('libelle.bpm.closing-resolution.a-voir-garde-dans-la-cloture'), info: texteDuSite('libelle.bpm.closing-resolution.pour-information') };
  protected readonly stateLabel: Record<string, string> = { ok: 'bon', warn: 'à voir', fail: texteDuSite('libelle.bpm.closing-resolution.bloque-la-cloture'), later: texteDuSite('libelle.bpm.closing-resolution.apres-le-dernier-jour') };
  protected readonly tone = checkTone;

  protected plural(n: number, one: string, many = `${one}s`) { return `${n} ${n > 1 ? many : one}`; }
  private since() {
    const at = this.baseline()?.at;
    if (!at) return null;
    const d = new Date(at);
    return heure(d);
  }
  /** Ce que l'action a changé depuis le dernier passage : éléments résolus, progression, éléments nouveaux. */
  protected deltaOf(c: ClosingCheck): string | null {
    const was = this.baseline()?.checks[c.key];
    const time = this.since();
    if (!was || !time) return null;
    const count = c.items.length + (c.more ?? 0);
    const done = c.resolution?.progress?.done ?? null;
    if (count < was.count) return texteDuSite('libelle.bpm.closing-resolution.elements-resolus-depuis-votre-passage', { nombre: was.count - count, heure: time, reste: count });
    const total = c.resolution?.progress?.total ?? null;
    if (done !== null && was.done !== null && done > was.done) return total !== null && total > done ? texteDuSite('libelle.bpm.closing-resolution.avancee-depuis-votre-passage-encore', { heure: time, nombre: done - was.done, reste: total - done }) : texteDuSite('libelle.bpm.closing-resolution.avancee-depuis-votre-passage', { heure: time, nombre: done - was.done });
    if (count > was.count) return texteDuSite('libelle.bpm.closing-resolution.elements-nouveaux-depuis-votre-passage', { nombre: count - was.count, heure: time });
    return null;
  }
  protected resolvedSince(c: ClosingCheck): string | null {
    const was = this.baseline()?.checks[c.key];
    const time = this.since();
    return was && time && was.state !== 'ok' ? texteDuSite('libelle.bpm.closing-resolution.resolu-depuis-votre-passage-de-nombre', { nombre: time }) : null;
  }
  private readonly targets = inject(TargetNavigation);

  protected sectionOf(t: ClosingCheckTarget | null | undefined) { return t?.kind === 'section' ? t.id : ''; }
  /** Où agir sur le site pour une étape ou un élément (résolu via TargetNavigation sur l'interface active, REV-06). */
  protected link(t: ClosingCheckTarget | null | undefined): { path: string; query: Record<string, string | null> } | null {
    if (!t || t.kind === 'section') return null;
    const activeApp = this.targets.activeApplicationId();
    const semantic = activeApp ? toSemanticTarget(t) : null;
    if (semantic) {
      const resolved = this.targets.resolve(semantic, null, activeApp);
      if (resolved) {
        const query = Object.fromEntries(Object.entries(resolved.query ?? {}).map(([k, v]) => [k, v == null ? null : String(v)]));
        if (t.kind === 'center' && this.periodKey()) query['period'] = this.periodKey();
        return { path: resolved.link, query };
      }
    }
    switch (t.kind) {
      case 'line':
        if (t.coreProjectId) return { path: `/app/gestion-projet/${t.coreProjectId}`, query: { ligne: t.id } };
        return t.page === 'echeances' ? { path: '/projet-de-vie/echeances', query: { ligne: t.id } } : { path: '/tableau-de-bord/entrees', query: { ligne: t.id } };
      case 'decisions': return { path: '/projet-de-vie/projets-finances', query: {} };
      case 'center': return { path: `/argent/postes/${t.ref.replace(/^std:/, '')}`, query: { period: this.periodKey() } };
      case 'project': return t.coreProjectId ? { path: `/app/gestion-projet/${t.coreProjectId}`, query: {} } : null;
      case 'page': return { path: PAGES[t.path] ?? '/projet-de-vie/echeances', query: {} };
      default: return null;
    }
  }
}

const CLOSING_PAGE_MAP: Record<string, SemanticPage> = {
  echeances: 'mouvements',
  mouvements: 'mouvements',
  plafonds: 'plafonds',
  'budget-type': 'budget',
};

function toSemanticTarget(t: ClosingCheckTarget): SemanticTarget | null {
  switch (t.kind) {
    case 'line':
      return t.coreProjectId
        ? { kind: 'project', coreProjectId: t.coreProjectId, tab: 'budget', lineId: t.id }
        : { kind: 'line', id: t.id };
    case 'decisions':
      return { kind: 'decisions' };
    case 'center':
      return { kind: 'center', id: t.ref.replace(/^std:/, '') };
    case 'project':
      return t.coreProjectId ? { kind: 'project', coreProjectId: t.coreProjectId } : null;
    case 'page':
      return { kind: 'page', page: CLOSING_PAGE_MAP[t.path] ?? 'mouvements' };
    default:
      return null;
  }
}

const PAGES: Record<string, string> = {
  echeances: '/projet-de-vie/echeances',
  mouvements: '/tableau-de-bord/entrees',
  plafonds: '/plafonds',
  'budget-type': '/projet-de-vie/budget-type',
};
