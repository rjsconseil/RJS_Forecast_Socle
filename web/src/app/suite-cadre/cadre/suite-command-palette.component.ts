import { ChangeDetectionStrategy, Component, DestroyRef, ElementRef, computed, inject, input, output, signal, viewChild } from '@angular/core';
import { TextePipe, texteDuSite } from '../../core/textes';
import { normalizeSearch } from '../../plan/quick-nav';
import { inputValue } from '../../shared/dom-events';
import { SuiteBadgeComponent } from '../blocs/suite-badge.component';
import { suiteModal } from '../blocs/suite-modal';
import type { SuiteSearchResult, SuiteText, SuiteTone, SuiteToolEntry } from '../contrat/suite-display';

/** Ce que le serveur sait trouver, dit en clair. Un type qu'il ajouterait s'affiche sous son propre nom. */
const KINDS: Readonly<Record<string, { readonly label: SuiteText; readonly icon: string; readonly tone: SuiteTone }>> = {
  project: { label: 'libelle.commun.projet', icon: 'projets', tone: 'info' },
  task: { label: 'libelle.suite.recherche.type-tache', icon: 'taches', tone: 'info' },
  deliverable: { label: 'libelle.suite.recherche.type-livrable', icon: 'bilans', tone: 'info' },
  risk: { label: 'libelle.suite.recherche.type-risque', icon: 'meteo', tone: 'warn' },
  ticket: { label: 'libelle.suite.recherche.type-ticket', icon: 'echeance', tone: 'danger' },
  incident: { label: 'libelle.suite.recherche.type-incident', icon: 'meteo', tone: 'danger' },
  instance: { label: 'libelle.suite.recherche.type-instance', icon: 'quotidien', tone: 'info' },
  kb: { label: 'libelle.admin.module.fiche', icon: 'historique', tone: 'ok' },
  tool: { label: 'libelle.suite.recherche.type-outil', icon: 'ouvrir', tone: 'accent' },
  tool_state: { label: 'libelle.suite.recherche.type-outil', icon: 'ouvrir', tone: 'accent' },
  tool_capability: { label: 'libelle.suite.recherche.type-capacite', icon: 'listes', tone: 'neutral' },
};
const TOOL_KINDS = new Set(['tool', 'tool_state']);

interface Row {
  readonly id: string;
  readonly order: number;
  readonly icon: string;
  readonly teinte: string | null;
  readonly code: string;
  readonly title: string;
  readonly hint: string;
  readonly mark: string;
  readonly tone: SuiteTone;
  readonly link: string;
}
interface Group { readonly id: string; readonly label: string; readonly rows: readonly Row[] }

/**
 * Poupée 2 · la recherche de la suite (⌘K ou Ctrl K) : d'abord les outils, trouvés par leur nom sans attendre le serveur,
 * puis les objets que la recherche commune rend (projets, tickets, incidents, fiches…). Elle n'appelle rien elle-même : le
 * cadre lui donne les outils et les résultats, et ouvre ce qu'elle rend.
 */
@Component({
  selector: 'rjs-suite-command-palette',
  changeDetection: ChangeDetectionStrategy.OnPush,
  imports: [TextePipe, SuiteBadgeComponent],
  styleUrl: './suite-command-palette.component.scss',
  template: `
    <!-- eslint-disable-next-line @angular-eslint/template/interactive-supports-focus -- clic à côté de la fenêtre ; au clavier, Échap la ferme -->
    <dialog #dialog class="suite-cmdk-dialog" [attr.aria-label]="'libelle.suite.recherche.titre' | texte" (cancel)="onCancel($event)" (click)="onAside($event)" (keydown)="onKey($event)">
      @if (open()) {
        <header class="suite-cmdk-head">
          <span data-astra-icon="recherche" aria-hidden="true"></span>
          <input
            type="text"
            class="suite-cmdk-input"
            role="combobox"
            aria-expanded="true"
            aria-controls="suite-cmdk-results"
            aria-autocomplete="list"
            autocomplete="off"
            spellcheck="false"
            [attr.aria-label]="'libelle.suite.recherche.titre' | texte"
            [attr.aria-activedescendant]="activeId()"
            [placeholder]="'libelle.suite.recherche.invite' | texte"
            [value]="query()"
            (input)="onQuery(inputValue($event))"
          />
          <button type="button" class="suite-cmdk-close" (click)="closed.emit()">{{ 'libelle.commun.fermer' | texte }}</button>
        </header>

        <div id="suite-cmdk-results" class="suite-cmdk-list" role="listbox" [attr.aria-label]="'libelle.suite.recherche.resultats' | texte" [attr.aria-busy]="loading()">
          @for (group of groups(); track group.id) {
            <section role="group" [attr.aria-label]="group.label">
              <h2 class="suite-cmdk-group">{{ group.label }}</h2>
              @for (row of group.rows; track row.id) {
                <button
                  type="button"
                  role="option"
                  tabindex="-1"
                  class="suite-cmdk-item"
                  [id]="'suite-cmdk-' + row.order"
                  [class.is-active]="row.order === active()"
                  [attr.aria-selected]="row.order === active()"
                  (mousemove)="active.set(row.order)"
                  (click)="picked.emit(row.link)"
                >
                  <span class="suite-cmdk-icon" [attr.data-teinte]="row.teinte" [attr.data-astra-icon]="row.icon" aria-hidden="true"></span>
                  <span class="suite-cmdk-text">
                    <strong>{{ row.title }}</strong>
                    <small>{{ row.hint }}</small>
                  </span>
                  @if (row.code) {
                    <span class="suite-cmdk-code">{{ row.code }}</span>
                  }
                  @if (row.mark) {
                    <rjs-suite-badge [label]="row.mark" [tone]="row.tone" />
                  }
                </button>
              }
            </section>
          } @empty {
            @if (!loading() && !error()) {
              <p class="suite-cmdk-note">{{ 'libelle.suite.recherche.aucun' | texte: { demande: query() } }}</p>
            }
          }
          @if (loading()) {
            <p class="suite-cmdk-note" role="status">{{ 'libelle.commun.chargement' | texte }}</p>
          }
          @if (error()) {
            <p class="suite-cmdk-note" role="alert">{{ error() }}</p>
          }
        </div>

        <footer class="suite-cmdk-foot">{{ 'libelle.suite.recherche.clavier' | texte }}</footer>
      }
    </dialog>
  `,
})
export class SuiteCommandPaletteComponent {
  protected readonly inputValue = inputValue;
  private readonly dialog = viewChild.required<ElementRef<HTMLDialogElement>>('dialog');

  readonly open = input(false);
  /** Les outils de toute la suite, dans l'ordre des fiches. */
  readonly tools = input<readonly SuiteToolEntry[]>([]);
  /** Les objets rendus par le serveur pour la demande en cours. */
  readonly results = input<readonly SuiteSearchResult[]>([]);
  readonly loading = input(false);
  readonly error = input<string | null>(null);

  readonly openRequested = output<void>();
  readonly closed = output<void>();
  readonly queryChange = output<string>();
  /** L'adresse choisie. */
  readonly picked = output<string>();

  protected readonly query = signal('');
  protected readonly active = signal(0);

  protected readonly groups = computed<Group[]>(() => {
    const words = normalizeSearch(this.query()).split(/\s+/).filter(Boolean);
    const tools = this.tools().filter((tool) => {
      const text = normalizeSearch(`${tool.label} ${tool.code} ${tool.place} ${tool.help}`);
      return words.every((word) => text.includes(word));
    });
    // Un outil déjà trouvé par son nom ne revient pas une seconde fois du serveur.
    const shown = new Set(tools.map((tool) => tool.link));
    const objects = this.results().filter((item) => item.route && !(TOOL_KINDS.has(item.entityType) && shown.has(item.route)));
    return [
      {
        id: 'outils', label: texteDuSite('libelle.navigation.cadre.outils'),
        rows: tools.map((tool, index): Row => ({
          id: `outil:${tool.id}`, order: index, icon: tool.icon, teinte: tool.teinte, code: tool.code, title: tool.label,
          hint: `${tool.place} · ${tool.help}`, mark: '', tone: 'neutral', link: tool.link,
        })),
      },
      {
        id: 'objets', label: texteDuSite('libelle.suite.recherche.groupe-objets'),
        rows: objects.map((item, index): Row => {
          const kind = KINDS[item.entityType];
          return {
            id: `${item.entityType}:${item.id}`, order: tools.length + index, icon: kind?.icon ?? 'recherche', teinte: null, code: item.code,
            title: item.title, hint: item.subtitle, mark: kind ? texteDuSite(kind.label) : item.entityType, tone: kind?.tone ?? 'neutral', link: item.route,
          };
        }),
      },
    ].filter((group) => group.rows.length > 0);
  });
  private readonly rows = computed(() => this.groups().flatMap((group) => group.rows));
  protected readonly activeId = computed(() => (this.rows().length > 0 ? `suite-cmdk-${this.active()}` : null));

  constructor() {
    suiteModal(this.dialog, this.open);
    // En phase de capture : dans la suite, ⌘K ouvre cette recherche et elle seule. Le site, qui ouvrait la sienne
    // par-dessus, laisse passer une touche déjà prise (`defaultPrevented`).
    const onShortcut = (event: KeyboardEvent) => this.onShortcut(event);
    window.addEventListener('keydown', onShortcut, true);
    inject(DestroyRef).onDestroy(() => window.removeEventListener('keydown', onShortcut, true));
  }

  private onShortcut(event: KeyboardEvent): void {
    if (!(event.metaKey || event.ctrlKey) || event.altKey || event.shiftKey || event.key?.toLowerCase() !== 'k') return;
    event.preventDefault();
    if (this.open()) return this.closed.emit();
    this.onQuery('');
    this.openRequested.emit();
  }

  protected onQuery(text: string): void {
    this.query.set(text);
    this.active.set(0);
    this.queryChange.emit(text);
  }

  protected onKey(event: KeyboardEvent): void {
    const count = this.rows().length;
    if (event.key === 'Enter' && event.target instanceof HTMLInputElement) {
      event.preventDefault();
      const row = this.rows()[this.active()];
      if (row) this.picked.emit(row.link);
      return;
    }
    const step = event.key === 'ArrowDown' ? 1 : event.key === 'ArrowUp' ? -1 : 0;
    if (!step || count === 0) return;
    event.preventDefault();
    this.active.update((at) => (at + step + count) % count);
    queueMicrotask(() => document.getElementById(`suite-cmdk-${this.active()}`)?.scrollIntoView?.({ block: 'nearest' }));
  }

  protected onCancel(event: Event): void {
    event.preventDefault();
    this.closed.emit();
  }

  protected onAside(event: MouseEvent): void {
    if (event.target === event.currentTarget) this.closed.emit();
  }
}
