import { ChangeDetectionStrategy, Component, inject, OnInit, signal } from '@angular/core';
import { ChubClient } from '../chub/chub-client.service';
import { toApiError } from './api-error';
import { dateHeure } from './format';
import { NumberFormatsService } from './number-formats';
import { ApparenceService } from './apparence';
import { TextePipe } from './textes';
import { inputValue } from '../shared/dom-events';

type Valeur = string | number | boolean;

/** Une préférence du profil (GET /api/reglages/preferences) : un paramètre du site que chaque profil peut remplacer. */
export interface PreferenceDuProfil {
  key: string;
  label: string;
  description: string | null;
  group: string;
  type: string;
  choix: { value: Valeur; label: string }[] | null;
  value: Valeur;
  valeurDuSite: Valeur;
  propre: boolean;
  revision: number;
  updatedAt: string | null;
}

/** Un changement du journal des préférences du profil (GET /api/reglages/preferences/journal). */
export interface ChangementDePreference {
  key: string;
  label: string;
  revision: number;
  at: string;
  note: string | null;
  valueLabel: string;
  previousLabel: string;
}

/**
 * Mes préférences (Mon compte) : les paramètres de portée « profil » du grand noyau, aujourd'hui les formats des
 * chiffres, le style de l'interface et la page d'accueil. Chaque profil garde la valeur du site ou choisit la sienne ; « Valeur du site » la lui rend.
 * Le journal de ses préférences garde chaque changement ; « Revenir à cet état » remet toutes ses préférences
 * comme elles étaient juste après ce changement.
 */
@Component({
  changeDetection: ChangeDetectionStrategy.OnPush,
  imports: [TextePipe],
  selector: 'rjs-preferences-du-profil',
  template: `
    <section class="prefs" aria-labelledby="prefs-title">
      <h2 id="prefs-title">{{ 'libelle.site.preferences-du-profil.mes-preferences-daffichage' | texte }}</h2>
      <p class="prefs-lead">{{ 'libelle.site.preferences-du-profil.ces-reglages-ne-changent-que-votre-profi' | texte }}</p>
      @if (error()) { <p class="prefs-error" role="alert">{{ error() }}</p> }
      @if (message()) { <p class="prefs-ok" role="status">{{ message() }}</p> }
      @for (p of preferences(); track p.key) {
        <label class="prefs-row">
          <span>{{ p.label }}</span>
          <select [attr.aria-label]="p.label" [disabled]="busy()" (change)="choisir(p, inputValue($event))">
            <option value="" [selected]="!p.propre">{{ 'libelle.site.preferences-du-profil.valeur-du-site' | texte: { valeur: libelle(p, p.valeurDuSite) } }}</option>
            @for (c of p.choix ?? []; track c.label) {
              <option [value]="cle(c.value)" [selected]="p.propre && c.value === p.value">{{ c.label }}</option>
            }
          </select>
        </label>
      }
      @if (journal().length) {
        <details class="prefs-journal">
          <summary>{{ 'libelle.site.preferences-du-profil.journal-de-mes-preferences' | texte: { nombre: journal().length } }}</summary>
          <ol>
            @for (j of journal(); track j.key + j.revision) {
              <li>
                <span class="prefs-when">{{ quand(j.at) }}</span>
                <span><b>{{ j.label }}</b> : {{ j.previousLabel }} → {{ j.valueLabel }}@if (j.note) { <em> · {{ j.note }}</em> }</span>
                <button type="button" class="prefs-back" [disabled]="busy()" (click)="revenir(j)">{{ 'libelle.site.preferences-du-profil.revenir-a-cet-etat' | texte }}</button>
              </li>
            }
          </ol>
        </details>
      }
    </section>
  `,
  styles: `
    .prefs { display: grid; gap: 10px; }
    h2 { margin: 0; font-size: 17px; }
    .prefs-lead { margin: 0; color: var(--muted); font-size: 13px; }
    .prefs-row { display: grid; gap: 4px; font-weight: 600; font-size: 13px; }
    select { font: inherit; font-weight: 400; padding: 7px 9px; border: 1px solid var(--line); border-radius: 8px; }
    .prefs-ok { margin: 0; color: var(--status-success, var(--palette-vert-30)); }
    .prefs-error { margin: 0; color: var(--status-danger); }
    .prefs-journal summary { cursor: pointer; font-weight: 600; font-size: 13px; }
    .prefs-journal ol { list-style: none; margin: 8px 0 0; padding: 0; display: grid; gap: 6px; font-size: 13px; }
    .prefs-journal li { display: grid; grid-template-columns: auto 1fr auto; gap: 8px; align-items: center; }
    .prefs-when { color: var(--muted); white-space: nowrap; }
    .prefs-back { font: inherit; font-size: 12px; padding: 3px 8px; border: 1px solid var(--line); border-radius: 6px; background: transparent; cursor: pointer; }
  `,
})
export class PreferencesDuProfil implements OnInit {
  protected readonly inputValue = inputValue;
  private readonly chub = inject(ChubClient);
  private readonly formats = inject(NumberFormatsService);
  private readonly apparence = inject(ApparenceService);
  readonly preferences = signal<PreferenceDuProfil[]>([]);
  readonly journal = signal<ChangementDePreference[]>([]);
  readonly busy = signal(false);
  readonly error = signal<string | null>(null);
  readonly message = signal<string | null>(null);

  async ngOnInit() {
    try {
      await this.relire();
    } catch (e) {
      this.error.set(toApiError(e).message);
    }
  }

  private async relire() {
    const r = await this.chub.lire<{ preferences: PreferenceDuProfil[] }>('CHUB.REGLAGES.PREFERENCES.LIRE');
    this.preferences.set(r.preferences.filter((p) => p.choix?.length));
    await this.relireJournal();
  }

  private async relireJournal() {
    const j = await this.chub.lire<{ entries: ChangementDePreference[] }>('CHUB.REGLAGES.PREFERENCES.JOURNAL.LIRE');
    this.journal.set(j.entries);
  }

  protected quand(at: string): string {
    return dateHeure(at);
  }

  /** Remet toutes les préférences du profil comme juste après ce changement (le retour entre lui-même au journal). */
  async revenir(j: ChangementDePreference) {
    this.busy.set(true);
    this.error.set(null);
    this.message.set(null);
    try {
      const r = await this.chub.executerDonnees<{ restored: string[] }>('CHUB.REGLAGES.PREFERENCES.RESTAURER', { at: j.at }, undefined, { autoKey: false });
      await this.relire();
      await Promise.all([this.formats.load(), this.apparence.load()]);
      this.message.set(r.restored?.length ? `Préférences remises comme après « ${j.label} » (${r.restored.length} changée${r.restored.length > 1 ? 's' : ''}).` : 'Vos préférences étaient déjà dans cet état.');
    } catch (e) {
      this.error.set(toApiError(e).message);
    } finally {
      this.busy.set(false);
    }
  }

  protected cle(v: Valeur): string {
    return JSON.stringify(v);
  }

  protected libelle(p: PreferenceDuProfil, v: Valeur): string {
    return p.choix?.find((c) => c.value === v)?.label ?? String(v);
  }

  /** `cle` vide : revenir à la valeur du site ; sinon la valeur choisie, avec son type (nombre, texte, oui/non). */
  async choisir(p: PreferenceDuProfil, cle: string) {
    const value = cle === '' ? null : (JSON.parse(cle) as Valeur);
    this.busy.set(true);
    this.error.set(null);
    this.message.set(null);
    try {
      const r = await this.chub.executerDonnees<{ preference: PreferenceDuProfil }>('CHUB.REGLAGES.PREFERENCES.MODIFIER', { key: p.key, value }, { expectedRevision: p.revision }, { autoKey: false });
      this.preferences.update((list) => list.map((x) => (x.key === p.key ? { ...r.preference, choix: x.choix } : x)));
      // Les formats du site sont relus : les chiffres affichés ensuite suivent la préférence.
      await Promise.all([this.formats.load(), this.apparence.load()]);
      await this.relireJournal();
      this.message.set(value === null ? `« ${p.label} » suit de nouveau la valeur du site.` : `« ${p.label} » est réglé pour votre profil.`);
    } catch (e) {
      this.error.set(toApiError(e).message);
      // Après un refus, la valeur et la révision en place sont relues : le choix suivant repart d'elles.
      const avant = this.preferences();
      this.preferences.set([]); // les listes se redessinent : le choix refusé ne reste pas affiché
      await this.relire().catch(() => { if (!this.preferences().length) this.preferences.set(avant); });
    } finally {
      this.busy.set(false);
    }
  }
}
