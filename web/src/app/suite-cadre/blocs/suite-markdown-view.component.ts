import { NgTemplateOutlet } from '@angular/common';
import { ChangeDetectionStrategy, Component, computed, input } from '@angular/core';
import { SuiteCommandComponent } from './suite-command.component';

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
 * Poupée 6 · un texte Markdown mis en page : fiche de la base de connaissance, bilan d'incident, modèle de ticket. Il est lu
 * bloc par bloc et écrit en texte : jamais de HTML venu d'ailleurs (`innerHTML`), donc rien à y glisser.
 */
@Component({
  selector: 'rjs-suite-markdown-view',
  changeDetection: ChangeDetectionStrategy.OnPush,
  imports: [NgTemplateOutlet, SuiteCommandComponent],
  template: `
    <ng-template #inline let-tokens>
      @for (token of tokens; track $index) {
        @switch (token.kind) {
          @case ('bold') { <strong>{{ token.value }}</strong> }
          @case ('code') { <code class="suite-md-code">{{ token.value }}</code> }
          @default { {{ token.value }} }
        }
      }
    </ng-template>

    <article class="suite-md">
      @for (block of blocks(); track $index) {
        @switch (block.kind) {
          @case ('heading') {
            @if (block.level === 2) {
              <h3 class="suite-md-h2">{{ block.text }}</h3>
            } @else {
              <h4 class="suite-md-h3">{{ block.text }}</h4>
            }
          }
          @case ('paragraph') {
            <p class="suite-md-p"><ng-container [ngTemplateOutlet]="inline" [ngTemplateOutletContext]="{ $implicit: block.tokens }" /></p>
          }
          @case ('quote') {
            <blockquote class="suite-md-quote"><ng-container [ngTemplateOutlet]="inline" [ngTemplateOutletContext]="{ $implicit: block.tokens }" /></blockquote>
          }
          @case ('list') {
            @if (block.ordered) {
              <ol class="suite-md-list">
                @for (item of block.items; track $index) {
                  <li><ng-container [ngTemplateOutlet]="inline" [ngTemplateOutletContext]="{ $implicit: item }" /></li>
                }
              </ol>
            } @else {
              <ul class="suite-md-list">
                @for (item of block.items; track $index) {
                  <li><ng-container [ngTemplateOutlet]="inline" [ngTemplateOutletContext]="{ $implicit: item }" /></li>
                }
              </ul>
            }
          }
          @case ('code') {
            <rjs-suite-command [label]="block.lang || 'txt'" [text]="block.content" />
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
  `],
})
export class SuiteMarkdownViewComponent {
  readonly content = input('');
  protected readonly blocks = computed(() => parseBlocks(this.content()));
}
