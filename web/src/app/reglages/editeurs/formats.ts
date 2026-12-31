import { ChangeDetectionStrategy, Component, OnInit, computed, inject, input, signal } from '@angular/core';
import { Api, toApiError } from '../../core/api.service';
import { applyFormats, cents, currentFormats, eurosAbreges, FORMATS_ORIGINE, heure, NumberFormats, percentText, shortDate, signedCents } from '../../core/format';
import { FormatsResponse, NumberFormatsService } from '../../core/number-formats';
import { TextePipe } from '../../core/textes';
import { UtiliseSur } from '../pages/utilise-sur';
import { inputValue } from '../../shared/dom-events';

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
      { bloc: 'Date', texte: shortDate('2026-11-03') },
      { bloc: 'Axe d’un graphique', texte: eurosAbreges(12300) },
      { bloc: 'Heure', texte: heure(new Date(2026, 10, 3, 14, 5)) },
    ];
  } finally {
    applyFormats(before);
  }
}

type Row = FormatsResponse['parameters'][number];
type Choice = { value: NumberFormats[keyof NumberFormats]; label: string };

const DECIMALES: Choice[] = [0, 1, 2].map((n) => ({ value: n, label: String(n) }));

/** Les choix proposés pour chaque format (la valeur gardée garde son type : nombre, texte ou oui/non). */
export const CHOICES: Record<keyof NumberFormats, readonly Choice[]> = {
  tableauDecimales: DECIMALES,
  carteDecimales: DECIMALES,
  pourcentageDecimales: DECIMALES,
  separateurDecimal: [{ value: ',', label: 'Virgule (20,5)' }, { value: '.', label: 'Point (20.5)' }],
  separateurMilliers: [{ value: 'espace', label: 'Espace (10 266)' }, { value: 'aucun', label: 'Aucun (10266)' }, { value: 'point', label: 'Point (10.266)' }],
  espaceAvantPourcentage: [{ value: true, label: 'Oui (20,5 %)' }, { value: false, label: 'Non (20,5%)' }],
  dateStyle: [{ value: 'court', label: 'Court (3 nov. 2026)' }, { value: 'long', label: 'Long (3 novembre 2026)' }, { value: 'numerique', label: 'Numérique (03/11/2026)' }],
  abregerGrandsMontants: [{ value: true, label: 'Abrégés (12,3 k€)' }, { value: false, label: 'En entier (12 300 €)' }],
  heureStyle: [{ value: 'h', label: 'À la française (14 h 05)' }, { value: 'deux-points', label: 'Deux-points (14:05)' }],
};


/**
 * Onglet « Formats » du Réglage du site : les formats des montants et des pourcentages, réglés une fois pour tout le
 * site (paramètres `format.*` du grand noyau). Aperçu immédiat ; l'enregistrement recharge la page pour que tout le
 * site prenne les nouveaux formats.
 */
@Component({
  imports: [TextePipe, UtiliseSur],
  selector: 'astra-formats',
  changeDetection: ChangeDetectionStrategy.OnPush,
  template: `
    @if (intro()) {
    <section class="astra-reglage-intro" aria-labelledby="formats-role">
      <h2 id="formats-role">{{ 'libelle.astra.formats.formats-des-chiffres' | texte }}</h2>
      <p>{{ 'libelle.astra.formats.comment-tout-le-site-ecrit-ses-montants' | texte }}</p>
    </section>
    }

    @if (error()) { <p class="astra-calcul-error" role="alert">{{ error() }}</p> }
    @if (!rows().length && !error()) { <p class="muted" role="status">{{ 'libelle.astra.formats.chargement-des-formats' | texte }}</p> }
    @if (rows().length) {
      <form class="astra-calcul astra-formats" (submit)="save($event)">
        @for (r of rows(); track r.key) {
          <div class="astra-format-row" [attr.data-reglage]="r.key">
            <label [for]="'format-' + r.field">{{ r.label }}</label>
            <!-- Chaque choix porte [selected] : le select affiche toujours la valeur en place (un [value] posé sur le
                 select avant ses options montrait le premier choix, et le bouton d'enregistrement n'apparaissait pas). -->
            <select [id]="'format-' + r.field" (change)="choose(r.field, +inputValue($event))">
              @for (c of choices(r.field); track $index) {
                <option [value]="$index" [selected]="c.value === draft()[r.field]">{{ c.label }}</option>
              }
            </select>
            <small class="muted">{{ r.description }}@if (r.origin === 'administration') { {{ 'libelle.astra.formats.regle-dorigine' | texte: { origine: origine(r) } }} }</small>
            <astra-utilise-sur [cle]="r.key" />
          </div>
        }
        <div class="astra-formats-preview" role="status" [attr.aria-label]="'libelle.commun.apercu' | texte">
          <h4>{{ 'libelle.commun.apercu' | texte }}</h4>
          <ul>@for (e of apercu(); track e.bloc) { <li><span class="muted">{{ e.bloc }}</span> <strong>{{ e.texte }}</strong></li> }</ul>
        </div>
        <div class="astra-calcul-actions">
          <button type="submit" class="btn btn-primary" [disabled]="busy()">{{ 'libelle.commun.enregistrer-pour-tout-le-site' | texte }}</button>
          @if (info()) { <small class="muted" role="status">{{ info() }}</small> }
          @if (adjusted()) {
            <button type="button" class="btn btn-secondary" [disabled]="busy()" (click)="reset()">{{ 'libelle.astra.formats.reprendre-les-formats-dorigine' | texte }}</button>
          }
        </div>
      </form>
    }
  `,
})
export class FormatsSettings implements OnInit {
  protected readonly inputValue = inputValue;
  /** Faux dans la section Réglages : le titre et la phrase d'entrée sont portés par la barre de titre de la page. */
  readonly intro = input(true);
  private readonly api = inject(Api);
  private readonly service = inject(NumberFormatsService);
  protected readonly rows = signal<Row[]>([]);
  protected readonly saved = signal<NumberFormats>({ ...FORMATS_ORIGINE });
  protected readonly draft = signal<NumberFormats>({ ...FORMATS_ORIGINE });
  protected readonly busy = signal(false);
  protected readonly error = signal<string | null>(null);
  protected readonly info = signal<string | null>(null);
  protected readonly apercu = computed(() => exemples(this.draft()));
  protected readonly changed = computed(() => this.rows().some((r) => this.draft()[r.field] !== this.saved()[r.field]));
  protected readonly adjusted = computed(() => this.rows().some((r) => r.origin === 'administration'));

  async ngOnInit() {
    // Les valeurs du site (pas les préférences du profil de l'administrateur) : c'est elles que cette page règle.
    const r = await this.service.duSite();
    if (!r) { this.error.set('Les formats n’ont pas pu être lus.'); return; }
    this.rows.set(r.parameters);
    this.saved.set({ ...r.formats });
    this.draft.set({ ...r.formats });
  }

  protected choices(field: keyof NumberFormats): readonly Choice[] {
    return CHOICES[field];
  }

  protected choose(field: keyof NumberFormats, index: number) {
    const choice = CHOICES[field][index];
    if (choice) this.set(field, choice.value as never);
  }

  protected set<K extends keyof NumberFormats>(field: K, value: NumberFormats[K]) {
    this.info.set(null);
    this.draft.update((d) => ({ ...d, [field]: value }));
  }

  protected origine(r: Row): string {
    return String(r.defaultValue === true ? 'oui' : r.defaultValue === false ? 'non' : r.defaultValue);
  }

  /** Relit les valeurs et révisions du site sans toucher aux choix en cours (une partie a pu être écrite). */
  private async relire() {
    const r = await this.service.duSite();
    if (!r) return;
    this.rows.set(r.parameters);
    this.saved.set({ ...r.formats });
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
      await this.relire();
      this.busy.set(false);
    }
  }

  protected save(event: Event) {
    event.preventDefault();
    if (!this.changed()) { this.info.set('Aucun changement à enregistrer : choisis d’abord une autre valeur.'); return; }
    this.info.set(null);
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
