import { ChangeDetectionStrategy, Component, computed, input, linkedSignal, output, signal, untracked } from '@angular/core';
import { DatePipe } from '@angular/common';
import { RouterLink } from '@angular/router';
import { CalendarSettingsEditorComponent } from '../calendar/calendar-settings-editor.component';
import { ApiError } from '../core/api.service';
import { EffectiveParameter, ParameterHistoryEntry } from '../core/models';
import { TextePipe } from '../core/textes';
import { reglagesUrl } from '../platform/reglage-du-site';
import { inputChecked, inputValue } from '../shared/dom-events';

/** Ce que la carte montre d'un réglage, qu'il vienne du module ou d'une application. */
export type ReglageMontre = Pick<EffectiveParameter, 'key' | 'label' | 'description' | 'module' | 'type' | 'unit' | 'min' | 'max' | 'choices' | 'choiceLabels' | 'value' | 'defaultValue' | 'revision'>;
export interface SaisieDuReglage { value: unknown; note?: string }

/** Les réglages structurés qui ont déjà un écran à eux : la carte y renvoie, et garde l'édition directe pour les cas rares. */
const ECRANS: Record<string, string> = {
  'navigation.presentation': '/navigation',
  'budget.centresStandards': reglagesUrl('formats'),
  'bpm.chargesIndispensables': reglagesUrl('formats'),
};

const enNombre = (n: number, mot: string) => `${n} ${mot}${n > 1 ? 's' : ''}`;

/** Une valeur en clair : le libellé d'un choix, oui ou non, un nombre à la française, la taille d'une liste. */
export function valeurEnClair(r: Pick<ReglageMontre, 'choiceLabels' | 'unit'>, v: unknown): string {
  if (v === null || v === undefined) return '—';
  if (typeof v === 'boolean') return v ? 'Oui' : 'Non';
  if (Array.isArray(v)) return enNombre(v.length, 'élément');
  if (typeof v === 'object') return enNombre(Object.keys(v).length, 'réglage');
  const libelle = r.choiceLabels?.[String(v)] ?? (typeof v === 'number' ? String(v).replace('.', ',') : String(v));
  return r.unit ? `${libelle} ${r.unit}` : libelle;
}

const enSaisie = (r: ReglageMontre): string => {
  if (r.type === 'list' || r.type === 'object') return JSON.stringify(r.value, null, 2);
  return r.type === 'number' ? String(r.value).replace('.', ',') : String(r.value ?? '');
};
const MESSAGES = { nombre: 'Un nombre est attendu.', entier: 'Un entier est attendu.', vide: 'Un texte non vide est attendu.', liste: 'Une liste est attendue (commençant par « [ »).', objet: 'Un objet est attendu (commençant par « { »).' };

/** Lit la saisie selon le type du réglage. Le serveur revérifie toujours. */
export function lireSaisie(r: ReglageMontre, saisie: string): { value: unknown } | { erreur: string } {
  if (r.choices) return { value: r.choices.find((c) => String(c) === saisie) };
  switch (r.type) {
    case 'boolean': return { value: saisie === 'true' };
    case 'list': case 'object': {
      let value: unknown;
      try { value = JSON.parse(saisie); } catch (e) { return { erreur: `JSON invalide : ${(e as Error).message}` }; }
      if (r.type === 'list') return Array.isArray(value) ? { value } : { erreur: MESSAGES.liste };
      return value !== null && typeof value === 'object' && !Array.isArray(value) ? { value } : { erreur: MESSAGES.objet };
    }
    case 'integer': case 'number': {
      const n = Number(saisie.trim().replace(',', '.'));
      if (!saisie.trim() || !Number.isFinite(n)) return { erreur: MESSAGES.nombre };
      if (r.type === 'integer' && !Number.isInteger(n)) return { erreur: MESSAGES.entier };
      if ((r.min ?? n) > n || (r.max ?? n) < n) return { erreur: `Entre ${r.min ?? '…'} et ${r.max ?? '…'}.` };
      return { value: n };
    }
    default: return saisie.trim() ? { value: saisie } : { erreur: MESSAGES.vide };
  }
}

/**
 * La carte d'un réglage : son nom en clair, ce qu'il change, et l'éditeur qui convient à ses valeurs possibles. Les gestes
 * n'apparaissent que si la valeur a changé. La carte n'écrit rien : elle rend la saisie à la page, qui enregistre.
 */
@Component({
  selector: 'rjs-reglage-guide',
  changeDetection: ChangeDetectionStrategy.OnPush,
  imports: [TextePipe, DatePipe, RouterLink, CalendarSettingsEditorComponent],
  styleUrls: ['./configuration.page.scss', './admin-pages.scss', './reglage-guide.scss'],
  template: `
    @let r = reglage();
    <article class="cfg-setting" [class.changed]="modifie()" [attr.data-setting]="r.key">
      <div class="cfg-setting-head">
        <h3 class="adm-setting-title" [id]="champ()">{{ r.label }}</h3>
        <span class="cfg-setting-state" [class.est-regle]="administre()">{{ etat() }}</span>
      </div>
      @if (r.description) { <p class="cfg-setting-help">{{ r.description }}</p> }

      @if (r.choices && r.choices.length > CHOIX_VISIBLES) {
        <select class="guide-texte" [attr.aria-labelledby]="champ()" [disabled]="occupe()" (change)="saisie.set(inputValue($event))">
          @for (c of r.choices; track c) { <option [value]="'' + c" [selected]="saisie() === '' + c">{{ r.choiceLabels?.['' + c] ?? c }}</option> }
        </select>
      } @else if (r.choices; as choix) {
        <div class="guide-choix" role="radiogroup" [attr.aria-labelledby]="champ()">
          @for (c of choix; track c) {
            <label class="guide-option" [class.est-choisi]="saisie() === '' + c">
              <input type="radio" [name]="champ()" [value]="'' + c" [checked]="saisie() === '' + c" [disabled]="occupe()" (change)="saisie.set('' + c)" />
              <span>{{ r.choiceLabels?.['' + c] ?? c }}</span>
            </label>
          }
        </div>
      } @else if (r.type === 'boolean') {
        <label class="guide-bascule">
          <input type="checkbox" role="switch" [attr.aria-labelledby]="champ()" [checked]="saisie() === 'true'" [disabled]="occupe()" (change)="saisie.set('' + inputChecked($event))" />
          <span>{{ saisie() === 'true' ? 'Oui' : 'Non' }}</span>
        </label>
      } @else if (r.type === 'integer' || r.type === 'number') {
        <div class="guide-nombre">
          <input type="text" inputmode="decimal" [attr.aria-labelledby]="champ()" [value]="saisie()" [disabled]="occupe()" (input)="saisie.set(inputValue($event))" />
          @if (r.unit) { <span>{{ r.unit }}</span> }
          @if (r.min !== null && r.min !== undefined && r.max !== null && r.max !== undefined) { <small>{{ 'libelle.admin.module.entre-et' | texte: { min: r.min, max: r.max } }}</small> }
        </div>
      } @else if (r.type === 'text') {
        <input class="guide-texte" type="text" [attr.aria-labelledby]="champ()" [value]="saisie()" [disabled]="occupe()" (input)="saisie.set(inputValue($event))" />
      } @else {
        @if (r.module === 'calendar') {
          <details><summary>{{ 'libelle.admin.module.regler-ce-calendrier' | texte }}</summary>
            <rjs-calendar-settings-editor [value]="saisie()" (valueChange)="saisie.set($event)" />
          </details>
        } @else {
          <p class="guide-resume">{{ enClair(r.value) }} · <a [routerLink]="ecran()">{{ 'libelle.admin.module.ouvrir-son-ecran' | texte }}</a></p>
          <details><summary>{{ 'libelle.admin.module.modifier-la-valeur-brute' | texte }}</summary>
            <textarea class="guide-brut" [attr.aria-labelledby]="champ()" spellcheck="false" rows="10" [value]="saisie()" [disabled]="occupe()" (input)="saisie.set(inputValue($event))"></textarea>
          </details>
        }
      }

      @if (repere(); as texte) { <p class="cfg-setting-meta">{{ texte }}</p> }

      @if (modifie()) {
        <form class="adm-edit" (submit)="$event.preventDefault(); valider()">
          @if (probleme(); as p) { <p class="cfg-error" role="alert">{{ p }}</p> }
          <label>
            <span>{{ 'libelle.admin.admin.note-de-modification-facultative' | texte }}</span>
            <input [value]="note()" (input)="note.set(inputValue($event))" maxlength="300" />
          </label>
          <div class="cfg-actions">
            <button class="btn btn-primary" type="submit" [disabled]="occupe() || !!probleme()">{{ occupe() ? 'Enregistrement…' : 'Enregistrer' }}</button>
            <button class="btn btn-secondary" type="button" [disabled]="occupe()" (click)="annuler()">{{ 'libelle.commun.annuler' | texte }}</button>
          </div>
        </form>
      } @else if (administre()) {
        <button class="text-link" type="button" [disabled]="occupe()" (click)="retablir.emit()">{{ 'libelle.admin.module.retablir-la-valeur-livree' | texte: { valeur: enClair(r.defaultValue) } }}</button>
      }

      @if (erreur(); as e) {
        <div class="cfg-error" role="alert">
          {{ e.message }}
          @if (e.isConflict) { <button type="button" class="btn btn-secondary" (click)="relire.emit()">{{ 'libelle.commun.relire-la-version-actuelle' | texte }}</button> }
        </div>
      }

      @if (historique().length) {
        <details class="adm-history">
          <summary>{{ 'libelle.admin.admin.historique' | texte: { nombre: historique().length } }}</summary>
          <ol>
            @for (h of historique(); track h.revision) {
              <li><time [attr.datetime]="h.at">{{ h.at | date: 'dd/MM/yyyy HH:mm' }}</time> · {{ enClair(h.previous) }} → <strong>{{ enClair(h.value) }}</strong>{{ h.note ? ' · ' + h.note : '' }}</li>
            }
          </ol>
        </details>
      }
    </article>
  `,
})
export class ReglageGuideComponent {
  /** Au-delà, les choix se rangent dans une liste déroulante. */
  protected readonly CHOIX_VISIBLES = 4;
  protected readonly inputValue = inputValue;
  protected readonly inputChecked = inputChecked;

  readonly reglage = input.required<ReglageMontre>();
  /** D'où vient la valeur, en clair (« Valeur livrée », « Réglé »…). */
  readonly etat = input.required<string>();
  /** La valeur a été réglée à la main : elle peut être rendue à la valeur livrée. */
  readonly administre = input(false);
  /** Une ligne de repère sous l'éditeur (la valeur commune du module, par exemple). */
  readonly repere = input<string | null>(null);
  /** Les changements passés, du plus récent au plus ancien. */
  readonly historique = input<readonly ParameterHistoryEntry[]>([]);
  readonly occupe = input(false);
  readonly erreur = input<ApiError | null>(null);
  /** Distingue la même clé montrée deux fois sur la page (pour le module, puis pour chaque application). */
  readonly portee = input('module');

  readonly enregistrer = output<SaisieDuReglage>();
  readonly retablir = output<void>();
  readonly relire = output<void>();

  /** La saisie repart de la valeur en vigueur quand ce réglage change ; une simple relecture de la page la laisse en place. */
  private readonly version = computed(() => { const r = this.reglage(); return JSON.stringify([r.key, r.revision, r.value]); });
  protected readonly saisie = linkedSignal({ source: this.version, computation: () => untracked(() => enSaisie(this.reglage())) });
  protected readonly note = signal('');
  private readonly lue = computed(() => lireSaisie(this.reglage(), this.saisie()));
  protected readonly probleme = computed(() => { const l = this.lue(); return 'erreur' in l ? l.erreur : null; });
  protected readonly modifie = computed(() => {
    const l = this.lue();
    return 'erreur' in l || JSON.stringify(l.value) !== JSON.stringify(this.reglage().value);
  });
  protected readonly champ = computed(() => `reglage-${this.portee()}-${this.reglage().key}`.replace(/[^\w-]/g, '-'));
  protected readonly ecran = computed(() => ECRANS[this.reglage().key] ?? reglagesUrl('parametres'));
  protected enClair = (v: unknown) => valeurEnClair(this.reglage(), v);

  protected annuler() {
    this.saisie.set(enSaisie(this.reglage()));
    this.note.set('');
  }

  protected valider() {
    const l = this.lue();
    if ('erreur' in l) return;
    this.enregistrer.emit({ value: l.value, note: this.note().trim() || undefined });
    this.note.set('');
  }
}
