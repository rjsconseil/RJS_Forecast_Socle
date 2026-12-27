import { ChangeDetectionStrategy, Component, HostListener, input, output } from '@angular/core';

/** Tiroir latéral accessible (`slide-over`) du Cadre 1 (`suite-cadre`). */
@Component({
  selector: 'rjs-suite-drawer',
  changeDetection: ChangeDetectionStrategy.OnPush,
  template: `
    @if (open()) {
      <div class="suite-drawer-backdrop">
        <button
          type="button"
          class="suite-drawer-scrim"
          tabindex="-1"
          [attr.aria-label]="closeLabel()"
          (click)="closed.emit()"
        ></button>
        <aside
          class="suite-drawer-panel"
          role="dialog"
          aria-modal="true"
          [attr.aria-label]="title()"
        >
          <header class="suite-drawer-head">
            <div class="suite-drawer-titles">
              @if (subtitle()) {
                <span class="suite-drawer-sub">{{ subtitle() }}</span>
              }
              <h2 class="suite-drawer-title">{{ title() }}</h2>
            </div>
            <button
              type="button"
              class="suite-drawer-close"
              [attr.aria-label]="closeLabel()"
              (click)="closed.emit()"
            >
              <span aria-hidden="true">{{ closeGlyph }}</span>
            </button>
          </header>
          <div class="suite-drawer-body">
            <ng-content />
          </div>
        </aside>
      </div>
    }
  `,
  styles: [`
    .suite-drawer-backdrop {
      position: fixed;
      inset: 0;
      z-index: 90;
      display: flex;
      justify-content: flex-end;
    }
    .suite-drawer-scrim {
      position: fixed;
      inset: 0;
      border: 0;
      padding: 0;
      background: color-mix(in srgb, var(--slate-950) var(--part-42), transparent);
      backdrop-filter: blur(2px);
      cursor: default;
    }
    .suite-drawer-panel {
      position: relative;
      z-index: 1;
      width: min(640px, 100vw);
      height: 100%;
      display: flex;
      flex-direction: column;
      background: var(--raised-surface);
      color: var(--ink);
      border-left: var(--trait-1) solid var(--outline);
      box-shadow: var(--card-shadow);
    }
    .suite-drawer-head {
      display: flex;
      align-items: flex-start;
      justify-content: space-between;
      gap: var(--ecart-12);
      padding: var(--ecart-18) var(--ecart-20);
      border-bottom: var(--trait-1) solid var(--line);
      background: var(--soft);
    }
    .suite-drawer-titles {
      display: flex;
      flex-direction: column;
      gap: var(--ecart-2);
      min-width: 0;
    }
    .suite-drawer-sub {
      font-family: var(--font-mono);
      font-size: var(--fs-xs);
      color: var(--board-card-muted);
    }
    .suite-drawer-title {
      margin: 0;
      font-size: var(--fs-lg);
      font-weight: var(--fw-bold);
      color: var(--ink);
      line-height: var(--lh-snug);
    }
    .suite-drawer-close {
      flex: 0 0 auto;
      width: var(--control-compact-height);
      height: var(--control-compact-height);
      border-radius: var(--radius-md);
      border: var(--trait-1) solid var(--control-line);
      background: var(--raised-surface);
      color: var(--ink);
      font-size: var(--fs-xl);
      cursor: pointer;
    }
    .suite-drawer-close:hover {
      background: var(--hover-surface);
    }
    .suite-drawer-body {
      flex: 1 1 auto;
      overflow-y: auto;
      padding: var(--ecart-20);
      display: flex;
      flex-direction: column;
      gap: var(--ecart-16);
    }
  `],
})
export class SuiteDrawerComponent {
  protected readonly closeGlyph = '×';
  readonly open = input(false);
  readonly title = input('');
  readonly subtitle = input('');
  readonly closeLabel = input('×');
  readonly closed = output<void>();

  @HostListener('document:keydown.escape')
  onEscape(): void {
    if (this.open()) this.closed.emit();
  }
}
