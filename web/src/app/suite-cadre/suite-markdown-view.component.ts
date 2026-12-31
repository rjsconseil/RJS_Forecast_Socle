import { copierTexte } from '../shared/copier';
import { ChangeDetectionStrategy, Component, computed, input, signal } from '@angular/core';

interface InlineToken {
  readonly kind: 'text' | 'bold' | 'code';
  readonly value: string;
}

type MarkdownBlock =
  | { readonly kind: 'heading'; readonly level: 2 | 3; readonly text: string }
  | { readonly kind: 'paragraph'; readonly tokens: readonly InlineToken[] }
  | { readonly kind: 'list'; readonly ordered: boolean; readonly items: readonly (readonly InlineToken[])[] }
  | { readonly kind: 'quote'; readonly tokens: readonly InlineToken[] }
  | { readonly kind: 'code'; readonly lang: string; readonly content: string };

function tokenizeInline(raw: string): InlineToken[] {
  const out: InlineToken[] = [];
  const regex = /(\*\*[^*]+\*\*|`[^`]+`)/g;
  let last = 0;
  for (const match of raw.matchAll(regex)) {
    const idx = match.index ?? 0;
    if (idx > last) out.push({ kind: 'text', value: raw.slice(last, idx) });
    const part = match[0];
    if (part.startsWith('**')) out.push({ kind: 'bold', value: part.slice(2, -2) });
    else out.push({ kind: 'code', value: part.slice(1, -1) });
    last = idx + part.length;
  }
  if (last < raw.length) out.push({ kind: 'text', value: raw.slice(last) });
  return out;
}

function parseBlocks(source: string): MarkdownBlock[] {
  const lines = String(source ?? '').replace(/\r\n/g, '\n').split('\n');
  const blocks: MarkdownBlock[] = [];
  let i = 0;
  while (i < lines.length) {
    const line = lines[i];
    const trimmed = line.trim();
    if (!trimmed) {
      i += 1;
      continue;
    }
    if (trimmed.startsWith('```')) {
      const lang = trimmed.slice(3).trim();
      const body: string[] = [];
      i += 1;
      while (i < lines.length && !lines[i].trim().startsWith('```')) {
        body.push(lines[i]);
        i += 1;
      }
      if (i < lines.length) i += 1;
      blocks.push({ kind: 'code', lang, content: body.join('\n') });
      continue;
    }
    if (/^###\s+/.test(trimmed)) {
      blocks.push({ kind: 'heading', level: 3, text: trimmed.slice(3).trim() });
      i += 1;
      continue;
    }
    if (/^##?\s+/.test(trimmed)) {
      blocks.push({ kind: 'heading', level: 2, text: trimmed.replace(/^#+\s+/, '').trim() });
      i += 1;
      continue;
    }
    if (/^>\s+/.test(trimmed)) {
      const quoteLines: string[] = [];
      while (i < lines.length && /^>\s+/.test(lines[i].trim())) {
        quoteLines.push(lines[i].trim().slice(2));
        i += 1;
      }
      blocks.push({ kind: 'quote', tokens: tokenizeInline(quoteLines.join(' ')) });
      continue;
    }
    if (/^([-*]|\d+\.)\s+/.test(trimmed)) {
      const ordered = /^\d+\.\s+/.test(trimmed);
      const itemRe = ordered ? /^\d+\.\s+/ : /^[-*]\s+/;
      const items: InlineToken[][] = [];
      while (i < lines.length && itemRe.test(lines[i].trim())) {
        items.push(tokenizeInline(lines[i].trim().replace(itemRe, '')));
        i += 1;
      }
      blocks.push({ kind: 'list', ordered, items });
      continue;
    }
    const para: string[] = [];
    while (
      i < lines.length
      && lines[i].trim()
      && !/^(#{1,3}\s+|```|>\s+|[-*]\s+|\d+\.\s+)/.test(lines[i].trim())
    ) {
      para.push(lines[i].trim());
      i += 1;
    }
    // Garde-fou : une ligne qu'aucune règle ne reconnaît est écrite telle quelle, la lecture avance toujours.
    if (!para.length) {
      para.push(trimmed);
      i += 1;
    }
    blocks.push({ kind: 'paragraph', tokens: tokenizeInline(para.join(' ')) });
  }
  return blocks;
}

/**
 * Rendu éditorial structuré de contenu Markdown (Base de Connaissance, post-mortems, spécifications)
 * sans jamais injecter de HTML brut (`innerHTML` = 0, protection XSS par construction).
 */
@Component({
  selector: 'rjs-suite-markdown-view',
  changeDetection: ChangeDetectionStrategy.OnPush,
  template: `
    <article class="suite-md">
      @for (blk of blocks(); track $index) {
        @switch (blk.kind) {
          @case ('heading') {
            @if (blk.level === 2) {
              <h3 class="suite-md-h2">{{ blk.text }}</h3>
            } @else {
              <h4 class="suite-md-h3">{{ blk.text }}</h4>
            }
          }
          @case ('paragraph') {
            <p class="suite-md-p">
              @for (tok of blk.tokens; track $index) {
                @if (tok.kind === 'bold') {
                  <strong>{{ tok.value }}</strong>
                } @else if (tok.kind === 'code') {
                  <code class="suite-md-code">{{ tok.value }}</code>
                } @else {
                  {{ tok.value }}
                }
              }
            </p>
          }
          @case ('quote') {
            <blockquote class="suite-md-quote">
              @for (tok of blk.tokens; track $index) {
                @if (tok.kind === 'bold') {
                  <strong>{{ tok.value }}</strong>
                } @else if (tok.kind === 'code') {
                  <code class="suite-md-code">{{ tok.value }}</code>
                } @else {
                  {{ tok.value }}
                }
              }
            </blockquote>
          }
          @case ('list') {
            @if (blk.ordered) {
              <ol class="suite-md-list">
                @for (it of blk.items; track $index) {
                  <li>
                    @for (tok of it; track $index) {
                      @if (tok.kind === 'bold') {
                        <strong>{{ tok.value }}</strong>
                      } @else if (tok.kind === 'code') {
                        <code class="suite-md-code">{{ tok.value }}</code>
                      } @else {
                        {{ tok.value }}
                      }
                    }
                  </li>
                }
              </ol>
            } @else {
              <ul class="suite-md-list">
                @for (it of blk.items; track $index) {
                  <li>
                    @for (tok of it; track $index) {
                      @if (tok.kind === 'bold') {
                        <strong>{{ tok.value }}</strong>
                      } @else if (tok.kind === 'code') {
                        <code class="suite-md-code">{{ tok.value }}</code>
                      } @else {
                        {{ tok.value }}
                      }
                    }
                  </li>
                }
              </ul>
            }
          }
          @case ('code') {
            <div class="suite-md-pre-wrap">
              <div class="suite-md-pre-bar">
                <span class="suite-md-lang">{{ blk.lang || 'txt' }}</span>
                @if (copyLabel()) {
                  <button type="button" class="suite-md-copy" (click)="copier($index, blk.content)">
                    {{ copiedIdx() === $index ? copiedLabel() : copyLabel() }}
                  </button>
                }
              </div>
              <pre class="suite-md-pre">{{ blk.content }}</pre>
            </div>
          }
        }
      }
    </article>
  `,
  styles: [`
    .suite-md {
      display: flex;
      flex-direction: column;
      gap: var(--ecart-10);
      font-size: var(--fs-sm);
      line-height: 1.55;
      color: var(--bpm-text, var(--ink));
    }
    .suite-md-h2 {
      margin: var(--ecart-6) 0 0;
      padding-bottom: var(--ecart-4);
      border-bottom: var(--trait-1) solid var(--bpm-line, var(--line));
      font-size: var(--fs-md);
      font-weight: var(--fw-bold);
      color: var(--astra-link, var(--ink));
    }
    .suite-md-h3 {
      margin: var(--ecart-4) 0 0;
      font-size: var(--fs-sm);
      font-weight: var(--fw-bold);
    }
    .suite-md-p {
      margin: 0;
    }
    .suite-md-list {
      margin: 0;
      padding-left: var(--ecart-20);
      display: flex;
      flex-direction: column;
      gap: var(--ecart-4);
    }
    .suite-md-quote {
      margin: 0;
      padding: var(--ecart-8) var(--ecart-12);
      border-left: 3px solid var(--astra-iris, var(--identity-formation-site));
      background: var(--astra-wash, var(--soft));
      border-radius: 0 var(--radius-md) var(--radius-md) 0;
      color: var(--bpm-text, var(--ink));
    }
    .suite-md-code {
      font-family: var(--font-mono);
      font-size: 0.92em;
      padding: 1px 5px;
      border-radius: 4px;
      background: var(--bpm-soft, var(--soft));
      border: var(--trait-1) solid var(--bpm-line, var(--line));
    }
    .suite-md-pre-wrap {
      border: var(--trait-1) solid var(--bpm-line, var(--line));
      border-radius: var(--radius-md);
      overflow: hidden;
      background: var(--bpm-soft, var(--soft));
    }
    .suite-md-pre-bar {
      display: flex;
      align-items: center;
      justify-content: space-between;
      padding: var(--ecart-4) var(--ecart-10);
      border-bottom: var(--trait-1) solid var(--bpm-line, var(--line));
      background: var(--bpm-surface, var(--raised-surface));
    }
    .suite-md-lang {
      font-family: var(--font-mono);
      font-size: 11px;
      text-transform: uppercase;
      color: var(--bpm-muted, var(--board-card-muted));
    }
    .suite-md-copy {
      border: var(--trait-1) solid var(--control-line);
      border-radius: 6px;
      padding: 2px 8px;
      background: var(--bpm-surface, var(--raised-surface));
      color: var(--astra-link, var(--ink));
      font-size: 11px;
      font-weight: 600;
      cursor: pointer;
    }
    .suite-md-pre {
      margin: 0;
      padding: var(--ecart-10) var(--ecart-12);
      font-family: var(--font-mono);
      font-size: var(--fs-xs);
      white-space: pre-wrap;
      word-break: break-word;
    }
  `],
})
export class SuiteMarkdownViewComponent {
  readonly content = input('');
  readonly copyLabel = input('');
  readonly copiedLabel = input('OK');

  protected readonly blocks = computed(() => parseBlocks(this.content()));
  protected readonly copiedIdx = signal<number | null>(null);

  protected async copier(index: number, texte: string): Promise<void> {
    this.copiedIdx.set((await copierTexte(texte)) ? index : null);
  }
}
