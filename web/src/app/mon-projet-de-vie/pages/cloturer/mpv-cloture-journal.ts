import { ChangeDetectionStrategy, Component, input } from '@angular/core';
import { CentsPipe } from '../../../core/format';
import { ClosingAction, ClosingActions } from '../../../bpm/contrat-interface/ecrans';
import { BpmAmount } from '../../../bpm/contrat-interface/ecrans';
import { BpmRouterLink } from '../../../bpm/contrat-interface/ecrans';
import { TextePipe } from '../../../core/textes';
import { mpvUrl } from '../../mpv-parcours';
// « 22 nov. · 15 h 35 » (heure locale) : la même écriture que la clôture de BPM-Astra.
import { whenOf } from '../../../bpm/contrat-interface/ecrans';

/**
 * Mon projet de vie, copie du journal de la clôture de BPM (bpm/life/closing-journal.ts), phrases entières à trous et
 * liens vers les pages de l'interface. Actions du cycle (page « Clôture du cycle ») : tout ce qui a été enregistré et touche le cycle, par
 * catégorie, avec son contexte et le lien vers son objet. Consultatif : la page le range dans une ligne dépliable.
 */
@Component({
  selector: 'mpv-cloture-journal',
  changeDetection: ChangeDetectionStrategy.OnPush,
  imports: [TextePipe, BpmRouterLink, BpmAmount, CentsPipe],
  template: `
    @let ac = actions();
    @if (!ac.source.complete && ac.source.journalFrom) {
      <p class="jn-note">{{ 'libelle.mpv.cloturer.journal.avant-le' | texte: { quand: when(ac.source.journalFrom) } }}</p>
    }
    <div class="jn-categories">
      @for (cat of ac.categories; track cat.key) {
        <details class="jn-category" [attr.data-part]="cat.part">
          <summary>
            <span class="jn-title"><strong>{{ cat.label }}</strong><small>{{ cat.text }}</small></span>
            <span class="jn-meta"><b>{{ 'libelle.mpv.cloturer.journal.actions' | texte: { nombre: cat.count } }}</b>@if (cat.lastAt) { <small>{{ 'libelle.mpv.cloturer.journal.derniere-le' | texte: { quand: when(cat.lastAt) } }}</small> }</span>
          </summary>
          @if (cat.items.length) {
            <ol class="jn-list">
              @for (a of cat.items; track a.command + a.objectId + a.at) {
                <li class="jn-action" [attr.data-effect]="a.effect">
                  <time [attr.datetime]="a.at">{{ when(a.at) }}</time>
                  <div class="jn-main">
                    <span><strong>{{ a.verb }}</strong> · {{ a.label }}@if (a.count > 1) {&ngsp;<span class="jn-count">{{ 'libelle.mpv.cloturer.journal.fois' | texte: { nombre: a.count } }}</span>}</span>
                    @if (a.detail) { <small>{{ a.detail }}</small> }
                  </div>
                  @if (a.amountCents !== null) { <span class="jn-amount" [bpmAmount]="a.amountCents" [bpmFlow]="a.direction ?? 'charge'">{{ a.amountCents | cents }}</span> }
                  @if (link(a); as l) { <a class="jn-open" [routerLink]="l.path" [queryParams]="l.query" [attr.aria-label]="'libelle.mpv.cloturer.journal.ouvrir' | texte: { libelle: a.label }">{{ 'libelle.cycles.journal.ouvrir' | texte }}</a> }
                </li>
              }
            </ol>
          } @else {
            <p class="jn-empty">{{ 'libelle.cycles.journal.aucune-action-de-cette-categorie-ce-cycl' | texte }}</p>
          }
        </details>
      }
    </div>
  `,
  styles: `
    :host { --j-line: var(--bpm-line, var(--palette-ardoise-89)); --j-muted: var(--bpm-muted, var(--palette-gris-44)); --j-soft: var(--bpm-soft, var(--palette-ardoise-97)); --j-surface: var(--bpm-surface, var(--white)); display: grid; gap: 8px; min-width: 0; }
    .jn-note { margin: 0; padding: 8px 12px; border-radius: 8px; background: var(--j-soft); color: var(--j-muted); font-size: 12px; line-height: 1.5; }
    .jn-categories { display: grid; gap: 8px; }
    .jn-category { --part: var(--j-muted); border: 1px solid var(--j-line); border-radius: 10px; background: var(--j-surface); box-shadow: inset 3px 0 0 var(--part); }
    .jn-category[data-part='quotidien'] { --part: var(--teinte-quotidien); }
    .jn-category[data-part='projets'] { --part: var(--teinte-projets); }
    .jn-category[data-part='patrimoine'] { --part: var(--teinte-patrimoine); }
    .jn-category > summary { display: flex; align-items: center; justify-content: space-between; gap: 10px 16px; padding: 10px 14px; cursor: pointer; list-style: none; }
    .jn-category > summary::-webkit-details-marker { display: none; }
    .jn-category > summary::before { content: ''; flex: none; width: 7px; height: 7px; border: solid var(--j-muted); border-width: 0 2px 2px 0; transform: rotate(-45deg); }
    .jn-category[open] > summary::before { transform: rotate(45deg); }
    .jn-title { flex: 1; display: grid; gap: 1px; min-width: 0; }
    .jn-title strong { font-size: 14px; }
    .jn-title small, .jn-meta small, .jn-main small { color: var(--j-muted); font-size: 12px; line-height: 1.45; }
    .jn-meta { display: grid; justify-items: end; gap: 1px; text-align: right; white-space: nowrap; }
    .jn-meta b { color: var(--part); font-size: 13px; }
    .jn-empty { margin: 0; padding: 0 14px 12px; color: var(--j-muted); font-size: 12.5px; }
    .jn-list { display: grid; margin: 0; padding: 0 14px 10px; list-style: none; }
    .jn-action { display: grid; grid-template-columns: 118px minmax(0, 1fr) auto auto; align-items: baseline; gap: 2px 12px; padding: 7px 0; border-top: 1px solid var(--j-line); }
    .jn-action time { color: var(--j-muted); font-size: 11.5px; font-variant-numeric: tabular-nums; white-space: nowrap; }
    .jn-main { display: grid; gap: 1px; min-width: 0; }
    .jn-main > span { font-size: 13px; overflow-wrap: anywhere; }
    .jn-count { padding: 1px 7px; border-radius: 999px; background: var(--j-soft); border: 1px solid var(--j-line); color: var(--j-muted); font-size: 11px; font-weight: 600; }
    .jn-amount { font-size: 13px; font-weight: 650; font-variant-numeric: tabular-nums; white-space: nowrap; }
    .jn-action[data-effect='none'] .jn-amount { text-decoration: line-through; opacity: .6; }
    .jn-open { color: var(--astra-iris, var(--app-accent, var(--palette-cyan-26-b))); font-size: 12.5px; font-weight: 650; text-decoration: none; white-space: nowrap; }
    .jn-open:hover { text-decoration: underline; }
    @container closing (max-width: 680px) { .jn-action { grid-template-columns: minmax(0, 1fr) auto; } .jn-action time { grid-column: 1 / -1; } }
  `,
})
export class MpvClotureJournal {
  readonly actions = input.required<ClosingActions>();
  protected readonly when = whenOf;

  /** Où retrouver l'objet d'une action. */
  protected link(a: ClosingAction): { path: string; query: Record<string, string | null> } | null {
    const t = a.target;
    if (!t) return null;
    switch (t.kind) {
      case 'line': return t.coreProjectId ? { path: `/mon-projet-de-vie/projets/${t.coreProjectId}`, query: { ligne: t.id } } : { path: mpvUrl('mouvements'), query: { ligne: t.id } };
      case 'recurring': return t.coreProjectId ? { path: `/mon-projet-de-vie/projets/${t.coreProjectId}`, query: {} } : { path: mpvUrl('budget'), query: {} };
      case 'project': return t.coreProjectId ? { path: `/mon-projet-de-vie/projets/${t.coreProjectId}`, query: {} } : { path: mpvUrl('projets'), query: {} };
      case 'caps': return { path: mpvUrl('mouvements'), query: { volet: 'plafonds' } };
      case 'goals': return { path: mpvUrl('objectif'), query: {} };
      case 'patrimoine': return { path: mpvUrl('patrimoine'), query: {} };
      case 'cycle': return { path: mpvUrl('cloture/reglages'), query: {} };
      case 'bilan': return { path: mpvUrl('bilans'), query: { period: t.periodKey } };
    }
  }
}
