import { HttpClient } from '@angular/common/http';
import { Component, inject, OnInit, signal } from '@angular/core';
import { firstValueFrom } from 'rxjs';
import { toApiError } from './api.service';
import { NumberFormatsService } from './number-formats';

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

/**
 * Mes préférences (Mon compte) : les paramètres de portée « profil » du grand noyau, aujourd'hui les formats des
 * chiffres. Chaque profil garde la valeur du site ou choisit la sienne ; « Valeur du site » la lui rend.
 */
@Component({
  selector: 'rjs-preferences-du-profil',
  template: `
    <section class="prefs" aria-labelledby="prefs-title">
      <h2 id="prefs-title">Mes préférences d’affichage</h2>
      <p class="prefs-lead">Ces réglages ne changent que votre profil ; les autres gardent ceux du site.</p>
      @if (error()) { <p class="prefs-error" role="alert">{{ error() }}</p> }
      @if (message()) { <p class="prefs-ok" role="status">{{ message() }}</p> }
      @for (p of preferences(); track p.key) {
        <label class="prefs-row">
          <span>{{ p.label }}</span>
          <select [attr.aria-label]="p.label" [disabled]="busy()" (change)="choisir(p, $any($event.target).value)">
            <option value="" [selected]="!p.propre">Valeur du site · {{ libelle(p, p.valeurDuSite) }}</option>
            @for (c of p.choix ?? []; track c.label) {
              <option [value]="cle(c.value)" [selected]="p.propre && c.value === p.value">{{ c.label }}</option>
            }
          </select>
        </label>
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
  `,
})
export class PreferencesDuProfil implements OnInit {
  private readonly http = inject(HttpClient);
  private readonly formats = inject(NumberFormatsService);
  readonly preferences = signal<PreferenceDuProfil[]>([]);
  readonly busy = signal(false);
  readonly error = signal<string | null>(null);
  readonly message = signal<string | null>(null);

  async ngOnInit() {
    try {
      const r = await firstValueFrom(this.http.get<{ preferences: PreferenceDuProfil[] }>('/api/reglages/preferences'));
      this.preferences.set(r.preferences.filter((p) => p.choix?.length));
    } catch (e) {
      this.error.set(toApiError(e).message);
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
      const r = await firstValueFrom(this.http.put<{ preference: PreferenceDuProfil }>(`/api/reglages/preferences/${encodeURIComponent(p.key)}`, { value, expectedRevision: p.revision }));
      this.preferences.update((list) => list.map((x) => (x.key === p.key ? { ...r.preference, choix: x.choix } : x)));
      // Les formats du site sont relus : les chiffres affichés ensuite suivent la préférence.
      await this.formats.load();
      this.message.set(value === null ? `« ${p.label} » suit de nouveau la valeur du site.` : `« ${p.label} » est réglé pour votre profil.`);
    } catch (e) {
      this.error.set(toApiError(e).message);
    } finally {
      this.busy.set(false);
    }
  }
}
