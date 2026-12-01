import { ChangeDetectionStrategy, Component, computed, inject, OnInit, signal } from '@angular/core';
import { Api, toApiError } from '../../core/api.service';
import { applyFormats, cents, currentFormats, FORMATS_ORIGINE, NumberFormats, percentText, signedCents } from '../../core/format';
import { FormatsResponse, NumberFormatsService } from '../../core/number-formats';

/** Exemples montrés dans l'aperçu, rendus avec des formats donnés (puis les formats en place sont rétablis). */
export function exemples(f: NumberFormats) {
  const before = currentFormats();
  applyFormats(f);
  try {
    return [
      { bloc: 'Tableau ou saisie', texte: cents(1026612) },
      { bloc: 'Tableau, montant signé', texte: signedCents(26600) },
      { bloc: 'Grande carte ou projection', texte: cents(1026612, 'carte') },
      { bloc: 'Grande carte, montant signé', texte: signedCents(-43550, 'carte') },
      { bloc: 'Pourcentage', texte: percentText(20.53) },
      { bloc: 'Pourcentage entier', texte: percentText(44) },
    ];
  } finally {
    applyFormats(before);
  }
}

type Row = FormatsResponse['parameters'][number];

/**
 * Onglet « Formats » du Réglage du site : les formats des montants et des pourcentages, réglés une fois pour tout le
 * site (paramètres `format.*` du grand noyau). Aperçu immédiat ; l'enregistrement recharge la page pour que tout le
 * site prenne les nouveaux formats.
 */
@Component({
  selector: 'astra-formats',
  changeDetection: ChangeDetectionStrategy.OnPush,
  template: `
    <section class="astra-reglage-intro" aria-labelledby="formats-role">
      <h2 id="formats-role">Formats des chiffres</h2>
      <p>Comment tout le site écrit ses montants et ses pourcentages. Deux styles de montant : les tableaux et les saisies
        (centimes à l’origine), et les grandes cartes et les projections (euro arrondi à l’origine). Un réglage vaut pour
        toutes les pages.</p>
    </section>

    @if (error()) { <p class="astra-calcul-error" role="alert">{{ error() }}</p> }
    @if (!rows().length && !error()) { <p class="muted" role="status">Chargement des formats…</p> }
    @if (rows().length) {
      <form class="astra-calcul astra-formats" (submit)="save($event)">
        @for (r of rows(); track r.key) {
          <div class="astra-format-row">
            <label [for]="'format-' + r.field">{{ r.label }}</label>
            @switch (r.field) {
              @case ('separateurDecimal') {
                <select [id]="'format-' + r.field" [value]="draft()[r.field]" (change)="set(r.field, $any($event.target).value)">
                  <option value=",">Virgule (20,5)</option><option value=".">Point (20.5)</option>
                </select>
              }
              @case ('separateurMilliers') {
                <select [id]="'format-' + r.field" [value]="draft()[r.field]" (change)="set(r.field, $any($event.target).value)">
                  <option value="espace">Espace (10 266)</option><option value="aucun">Aucun (10266)</option><option value="point">Point (10.266)</option>
                </select>
              }
              @case ('espaceAvantPourcentage') {
                <select [id]="'format-' + r.field" [value]="draft()[r.field] ? 'oui' : 'non'" (change)="set(r.field, $any($event.target).value === 'oui')">
                  <option value="oui">Oui (20,5 %)</option><option value="non">Non (20,5%)</option>
                </select>
              }
              @default {
                <select [id]="'format-' + r.field" [value]="'' + draft()[r.field]" (change)="set(r.field, +$any($event.target).value)">
                  <option value="0">0</option><option value="1">1</option><option value="2">2</option>
                </select>
              }
            }
            <small class="muted">{{ r.description }}@if (r.origin === 'administration') { · réglé (d’origine : {{ origine(r) }}) }</small>
          </div>
        }
        <div class="astra-formats-preview" role="status" aria-label="Aperçu">
          <h4>Aperçu</h4>
          <ul>@for (e of apercu(); track e.bloc) { <li><span class="muted">{{ e.bloc }}</span> <strong>{{ e.texte }}</strong></li> }</ul>
        </div>
        <div class="astra-calcul-actions">
          @if (changed()) {
            <button type="submit" class="btn btn-primary" [disabled]="busy()">Enregistrer pour tout le site</button>
          } @else {
            <small class="muted">Change un réglage pour l’enregistrer sur tout le site.</small>
          }
          @if (adjusted()) {
            <button type="button" class="btn btn-secondary" [disabled]="busy()" (click)="reset()">Reprendre les formats d’origine</button>
          }
        </div>
      </form>
    }
  `,
})
export class FormatsSettings implements OnInit {
  private readonly api = inject(Api);
  private readonly service = inject(NumberFormatsService);
  protected readonly rows = signal<Row[]>([]);
  protected readonly saved = signal<NumberFormats>({ ...FORMATS_ORIGINE });
  protected readonly draft = signal<NumberFormats>({ ...FORMATS_ORIGINE });
  protected readonly busy = signal(false);
  protected readonly error = signal<string | null>(null);
  protected readonly apercu = computed(() => exemples(this.draft()));
  protected readonly changed = computed(() => this.rows().some((r) => this.draft()[r.field] !== this.saved()[r.field]));
  protected readonly adjusted = computed(() => this.rows().some((r) => r.origin === 'administration'));

  async ngOnInit() {
    const r = await this.service.load();
    if (!r) { this.error.set('Les formats n’ont pas pu être lus.'); return; }
    this.rows.set(r.parameters);
    this.saved.set({ ...r.formats });
    this.draft.set({ ...r.formats });
  }

  protected set<K extends keyof NumberFormats>(field: K, value: NumberFormats[K]) {
    this.draft.update((d) => ({ ...d, [field]: value }));
  }

  protected origine(r: Row): string {
    return String(r.defaultValue === true ? 'oui' : r.defaultValue === false ? 'non' : r.defaultValue);
  }

  private async run(work: () => Promise<unknown>) {
    this.busy.set(true);
    this.error.set(null);
    try {
      await work();
      // Tout le site relit les formats : la page se recharge pour réafficher chaque chiffre.
      location.reload();
    } catch (e) {
      this.error.set(toApiError(e).message);
      this.busy.set(false);
    }
  }

  protected save(event: Event) {
    event.preventDefault();
    const d = this.draft();
    // Le séparateur décimal passe avant celui des milliers (le point ne peut pas servir aux deux).
    const order: (keyof NumberFormats)[] = ['separateurDecimal'];
    const rows = [...this.rows()].sort((a, b) => order.indexOf(b.field) - order.indexOf(a.field));
    void this.run(async () => {
      for (const r of rows) {
        if (d[r.field] === this.saved()[r.field]) continue;
        await this.api.setParameter(r.key, { value: d[r.field], expectedRevision: r.revision });
      }
    });
  }

  protected reset() {
    void this.run(async () => {
      for (const r of this.rows()) if (r.origin === 'administration') await this.api.resetParameter(r.key, r.revision);
    });
  }
}
