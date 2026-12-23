import { ChangeDetectionStrategy, Component, input } from '@angular/core';
import { TextePipe } from '../../../core/textes';

/**
 * Code couleur d'alerte de la page « Clôture du cycle », le même partout :
 * vert (`ok`) : bon, validé ; puis, du moins au plus grave : bleu (`n1`, à savoir), jaune (`n2`, à surveiller),
 * orange (`n3`, à traiter), rouge (`n4`, urgent ou bloquant) ; `neutral` : sans objet.
 */
export type AlertTone = 'ok' | 'n1' | 'n2' | 'n3' | 'n4' | 'neutral';
export const ALERT_ORDER: AlertTone[] = ['neutral', 'ok', 'n1', 'n2', 'n3', 'n4'];
/** Le plus grave de plusieurs tons. */
export const worst = (...tones: AlertTone[]) => tones.reduce((w, t) => (ALERT_ORDER.indexOf(t) > ALERT_ORDER.indexOf(w) ? t : w), 'neutral' as AlertTone);

/** Encadré de chiffres clés : un libellé, une valeur mise en valeur, un « dont » coloré, des précisions, une jauge. */
export interface KeyBox {
  label: string;
  value: string;
  tone: AlertTone;
  part?: { value: string; label: string; tone: AlertTone } | null;
  lines?: string[];
  bar?: { pct: number; tone: AlertTone } | null;
}
/** Colonne d'un tableau sur deux lignes : libellé dessus, valeur dessous. */
export interface KeyColumn { label: string; value: string; tone: AlertTone; sub?: string | null }

const TONES = `
  :host {
    --al-ok: var(--status-success, #087657); --al-n1: #2463a4; --al-n2: #a67c00; --al-n3: #c25e0b; --al-n4: var(--status-danger, #b63248);
    --al-neutral: var(--bpm-muted, #66667a); --k-line: var(--bpm-line, #e0dfe8); --k-soft: var(--bpm-soft, #f7f7fa); --k-surface: var(--bpm-surface, #fff);
    display: block; min-width: 0;
  }
  [data-tone='ok'] { --tone: var(--al-ok); } [data-tone='n1'] { --tone: var(--al-n1); } [data-tone='n2'] { --tone: var(--al-n2); }
  [data-tone='n3'] { --tone: var(--al-n3); } [data-tone='n4'] { --tone: var(--al-n4); } [data-tone='neutral'] { --tone: var(--al-neutral); }
`;

/** Encadrés de chiffres clés, sur toute la largeur (un par colonne, ils passent à la ligne sur un écran étroit). */
@Component({
  imports: [TextePipe],
  selector: 'bpm-closing-boxes',
  changeDetection: ChangeDetectionStrategy.OnPush,
  template: `
    <ul class="kb" [style.--kb-min]="min() + 'px'">
      @for (b of boxes(); track b.label) {
        <li class="kb-box" [attr.data-tone]="b.tone">
          <span class="kb-label">{{ b.label }}</span>
          <strong class="kb-value">{{ b.value }}</strong>
          @if (b.part; as p) { <span class="kb-part" [attr.data-tone]="p.tone">{{ 'libelle.commun.dont' | texte }} <b>{{ p.value }}</b> {{ p.label }}</span> }
          @if (b.bar; as g) { <span class="kb-bar" aria-hidden="true"><i [attr.data-tone]="g.tone" [style.width.%]="g.pct"></i></span> }
          @for (l of b.lines ?? []; track $index) { <small>{{ l }}</small> }
        </li>
      }
    </ul>
  `,
  styles: TONES + `
    /* Cartes blanches, comme les chiffres clés de Mouvements et de Plafonds : le niveau se lit à la pastille du libellé ;
       seul ce qui demande de l'attention (jaune, orange, rouge) colore son filet du haut et sa valeur. */
    .kb { display: grid; grid-template-columns: repeat(auto-fit, minmax(var(--kb-min, 180px), 1fr)); gap: 12px; margin: 0; padding: 0; list-style: none; }
    .kb-box {
      --edge: var(--k-line);
      display: flex; flex-direction: column; gap: 4px; min-width: 0; container-type: inline-size; padding: 13px 16px 14px; border: 1px solid var(--k-line); border-top: 3px solid var(--edge);
      border-radius: 12px; background: var(--k-surface);
    }
    .kb-box:is([data-tone='n2'], [data-tone='n3'], [data-tone='n4']) { --edge: var(--tone); }
    .kb-label { display: flex; align-items: center; gap: 7px; color: var(--al-neutral); font-size: 10.5px; font-weight: 700; letter-spacing: .07em; text-transform: uppercase; }
    .kb-label::before { content: ''; flex: none; width: 7px; height: 7px; border-radius: 50%; background: var(--tone); }
    /* Un montant tient sur une ligne : la taille suit la largeur de la carte (24px au plus). */
    .kb-value { color: var(--ink, var(--palette-ardoise-17)); font-size: clamp(17px, 11.5cqi, 24px); white-space: nowrap; font-weight: 700; letter-spacing: -.02em; line-height: 1.2; font-variant-numeric: tabular-nums; overflow: hidden; text-overflow: ellipsis; }
    .kb-box:is([data-tone='n2'], [data-tone='n3'], [data-tone='n4']) .kb-value { color: var(--tone); }
    /* Montants (résultat, cycle suivant) : vert quand c'est bon, comme les montants du reste du site. */
    :host(.is-money) .kb-box[data-tone='ok'] .kb-value { color: var(--tone); }
    .kb-part {
      align-self: flex-start; display: inline-flex; align-items: baseline; gap: 4px; padding: 1px 9px; border-radius: 999px;
      background: color-mix(in srgb, var(--tone) 10%, var(--k-surface)); color: var(--tone); font-size: 12px; font-weight: 600;
    }
    .kb-part b { font-size: 13px; font-weight: 800; font-variant-numeric: tabular-nums; }
    .kb-bar { display: block; height: 4px; margin: 2px 0; overflow: hidden; border-radius: 999px; background: color-mix(in srgb, var(--k-line) 65%, var(--k-surface)); }
    .kb-bar i { display: block; height: 100%; border-radius: inherit; background: var(--tone); min-width: 2px; }
    small { color: var(--al-neutral); font-size: 12.5px; line-height: 1.45; }
    small:first-of-type { margin-top: auto; padding-top: 8px; border-top: 1px solid color-mix(in srgb, var(--k-line) 75%, transparent); }
    /* Téléphone : deux encadrés par ligne, le dernier d'un nombre impair sur toute la largeur. */
    @container closing (max-width: 680px) {
      .kb { grid-template-columns: repeat(2, minmax(0, 1fr)); gap: 8px; }
      .kb-box { padding: 10px 12px; }
      .kb-box:last-child:nth-child(odd) { grid-column: 1 / -1; }
      small { font-size: 12px; }
    }
  `,
})
export class BpmClosingBoxes {
  readonly boxes = input.required<KeyBox[]>();
  /** Largeur minimale d'un encadré. */
  readonly min = input(180);
}

/**
 * Tableau sur deux lignes : une colonne par élément, son libellé dessus, sa valeur dessous, colorée selon son niveau.
 * Toutes les colonnes tiennent sur une seule ligne, alignées et toujours visibles : un libellé ou un texte trop longs
 * finissent par « … » (texte complet au survol). Une valeur chiffrée (montant, « 9 / 19 ») n'est jamais coupée.
 * Chaque colonne prend d'abord la place de sa valeur, le reste est partagé.
 */
@Component({
  selector: 'bpm-closing-table',
  changeDetection: ChangeDetectionStrategy.OnPush,
  template: `
    <dl class="kt-grid" [class.is-long]="columns().length > 4" [attr.aria-label]="caption()" [style.--kt-n]="columns().length">
      @for (c of columns(); track c.label) {
        <div class="kt-col" [attr.data-tone]="c.tone" [class.kt-figure]="figure(c.value)">
          <dt class="kt-head" [attr.title]="c.label">{{ c.label }}</dt>
          <dd class="kt-cell" [attr.title]="c.sub ? c.value + ' · ' + c.sub : c.value"><b>{{ c.value }}</b>@if (c.sub) { <small>{{ c.sub }}</small> }</dd>
        </div>
      }
    </dl>
  `,
  styles: TONES + `
    :host { container-type: inline-size; }
    /* Un tableau sobre, comme Budget récurrent : en-têtes en petites capitales sur fond clair, valeurs sur fond blanc ;
       une pastille donne le niveau, la couleur du texte reste réservée à ce qui demande de l'attention. */
    .kt-grid {
      display: grid; grid-auto-flow: column; grid-auto-columns: auto; gap: 0; margin: 0; padding: 0;
      border: 1px solid var(--k-line); border-radius: 10px; overflow-x: auto; overflow-y: hidden; background: var(--k-surface);
    }
    .kt-col { display: grid; grid-template-rows: auto 1fr; min-width: 0; }
    .kt-col + .kt-col { border-left: 1px solid var(--k-line); }
    /* Une valeur chiffrée garde toute sa largeur. */
    .kt-col.kt-figure { min-width: max-content; }
    /* Tout tient sur une ligne, toutes les colonnes visibles : un texte trop long finit par « … ».
       La place va d'abord aux valeurs ; un libellé réclame au plus 6em (sans dépasser une part égale), une précision rien. */
    .kt-head, .kt-cell b, .kt-cell small { display: block; min-width: 0; overflow: hidden; white-space: nowrap; text-overflow: ellipsis; }
    .kt-head, .kt-cell small { contain: inline-size; }
    .kt-head { contain-intrinsic-inline-size: min(6em, calc(100cqi / var(--kt-n, 1) - 24px)); }
    .kt-head { padding: 8px 12px; background: var(--k-soft); color: var(--al-neutral); font-size: 11.5px; font-weight: 650; line-height: 1.3; border-bottom: 1px solid var(--k-line); }
    .kt-cell { display: grid; gap: 1px; min-width: 0; margin: 0; padding: 9px 12px 10px; }
    .kt-cell b { color: var(--ink, var(--palette-ardoise-17)); font-size: 14px; font-weight: 700; line-height: 1.35; font-variant-numeric: tabular-nums; }
    .kt-cell b::before { content: ''; display: inline-block; width: 7px; height: 7px; margin: 0 7px 1px 0; border-radius: 50%; background: var(--tone); vertical-align: middle; }
    .kt-col:is([data-tone='n2'], [data-tone='n3'], [data-tone='n4']) .kt-cell b { color: var(--tone); }
    .kt-col[data-tone='neutral'] .kt-cell b { color: var(--al-neutral); font-weight: 600; }
    .kt-col[data-tone='neutral'] .kt-cell b::before { background: color-mix(in srgb, var(--al-neutral) 40%, transparent); }
    .kt-cell small { padding-left: 14px; color: var(--al-neutral); font-size: 11.5px; line-height: 1.35; }
    /* Téléphone : au-delà de quatre colonnes, trois par ligne ; sur une seule, les dernières ne se liraient plus. */
    @container closing (max-width: 680px) {
      .kt-grid.is-long { grid-auto-flow: row; grid-template-columns: repeat(3, minmax(0, 1fr)); }
      .kt-grid.is-long .kt-col { min-width: 0; }
      .kt-grid.is-long .kt-col:nth-child(3n + 1) { border-left: 0; }
      .kt-grid.is-long .kt-col:nth-child(n + 4) { border-top: 1px solid var(--k-line); }
      .kt-head, .kt-cell { padding-inline: 8px; }
    }
  `,
})
export class BpmClosingTable {
  readonly columns = input.required<KeyColumn[]>();
  readonly caption = input('');
  /** Montant, compte « 9 / 19 », pourcentage : fait seulement de chiffres, séparateurs et unité. */
  protected figure(value: string) {
    return /^[+\-−]?[\d\s.,/%€]+$/u.test(value);
  }
}
