import { ChangeDetectionStrategy, Component, computed, inject, OnInit, signal } from '@angular/core';
import { RouterLink } from '@angular/router';
import { Api, toApiError } from '../../core/api.service';
import { ChiffreCle, ChiffresCles, Period } from '../../core/models';
import { CalculDeBaseCard } from './calculs-de-base';

export type FiltreChiffres = 'tous' | 'donnees' | 'chiffres' | 'base';

export const FILTRES_CHIFFRES: { value: FiltreChiffres; label: string }[] = [
  { value: 'tous', label: 'Tous les chiffres' },
  { value: 'donnees', label: 'Calculés sur les données saisies' },
  { value: 'chiffres', label: 'Calculés à partir d’autres chiffres' },
  { value: 'base', label: 'Calculs de base seulement' },
];

/** Texte sans accents ni majuscules, pour chercher un chiffre par son nom, son nom technique ou sa famille. */
export function sansAccents(text: string): string {
  return text.normalize('NFD').replace(/[̀-ͯ]/g, '').toLowerCase();
}

/** Les chiffres retenus par la recherche et le filtre, rangés par famille (dans l'ordre du moteur). */
export function familles(chiffres: ChiffreCle[], recherche: string, filtre: FiltreChiffres): { famille: string; chiffres: ChiffreCle[] }[] {
  const q = sansAccents(recherche.trim());
  const out = new Map<string, ChiffreCle[]>();
  for (const c of chiffres) {
    if (filtre === 'base' && !c.calculDeBase) continue;
    if ((filtre === 'donnees' || filtre === 'chiffres') && c.source !== filtre) continue;
    const famille = c.group ?? 'Autres chiffres';
    if (q && !sansAccents(`${c.label} ${c.defaultLabel} ${c.key} ${famille}`).includes(q)) continue;
    out.set(famille, [...(out.get(famille) ?? []), c]);
  }
  return [...out].map(([famille, list]) => ({ famille, chiffres: list }));
}

/**
 * Onglet « Chiffres clés » du Réglage du site : chaque chiffre du site, rangé par famille. Pour chacun : son nom
 * (renommable), son nom technique, sa source (données saisies ou autres chiffres), sa formule avec les données sources,
 * sa valeur sur la période et les pages qui l'affichent. Les calculs de base (repris au moins deux fois) sont signalés.
 */
@Component({
  selector: 'astra-chiffres-cles',
  changeDetection: ChangeDetectionStrategy.OnPush,
  imports: [RouterLink, CalculDeBaseCard],
  template: `
    <section class="astra-reglage-intro" aria-labelledby="chiffres-role">
      <h2 id="chiffres-role">Chiffres clés</h2>
      <p>Tous les chiffres que le site calcule, rangés par famille. Chacun porte un nom technique fixe et un nom affiché que
        tu peux changer pour tout le site. Sa source dit s’il se calcule directement sur tes données saisies ou à partir
        d’autres chiffres ; sa formule et ses données sources sont montrées sur la période choisie.</p>
      <div class="astra-calculs-tools">
        <label for="chiffres-periode">Période</label>
        <select id="chiffres-periode" (change)="choosePeriod($any($event.target).value)">
          @if (!periods().length) { <option value="">{{ data()?.period?.label ?? 'Période en cours' }}</option> }
          @for (p of periods(); track p.key) { <option [value]="p.key" [selected]="p.key === periodKey()">{{ p.label }}</option> }
        </select>
        <label for="chiffres-filtre">Afficher</label>
        <select id="chiffres-filtre" (change)="filtre.set($any($event.target).value)">
          @for (f of filtres; track f.value) { <option [value]="f.value" [selected]="f.value === filtre()">{{ f.label }}</option> }
        </select>
        <label for="chiffres-recherche">Chercher</label>
        <input id="chiffres-recherche" type="search" placeholder="Nom ou famille" [value]="recherche()" (input)="recherche.set($any($event.target).value)" />
        @if (data(); as d) { <span class="muted" role="status">{{ compte() }} sur {{ d.chiffres.length }} chiffres</span> }
      </div>
    </section>

    @if (error()) {
      <p class="astra-calcul-error" role="alert">{{ error() }}</p>
    } @else if (!data()) {
      <p class="muted" role="status">Chargement des chiffres…</p>
    } @else if (!groupes().length) {
      <p class="muted">Aucun chiffre ne correspond à ta recherche.</p>
    } @else {
      <nav class="astra-calculs-index" aria-label="Familles de chiffres">
        @for (g of groupes(); track g.famille) { <a [href]="'#famille-' + $index" (click)="goTo($event, 'famille-' + $index)">{{ g.famille }} ({{ g.chiffres.length }})</a> }
      </nav>
      @for (g of groupes(); track g.famille) {
        <h3 class="astra-param-famille" [id]="'famille-' + $index">{{ g.famille }}</h3>
        <div class="astra-calculs-list">
          @for (c of g.chiffres; track c.key) {
            <div class="astra-chiffre">
              <p class="astra-chiffre-tags">
                <span class="astra-poste-tag">{{ c.source === 'donnees' ? 'Source : données saisies' : 'Source : autres chiffres' }}</span>
                @if (c.calculDeBase) { <a class="astra-poste-tag is-income" routerLink="/bpm-astra/reglage-du-site/calculs">Calcul de base</a> }
              </p>
              <astra-calcul-de-base [calcul]="c" [periodKey]="periodKey()" [changed]="reload" />
            </div>
          }
        </div>
      }
    }
  `,
})
export class ChiffresClesList implements OnInit {
  private readonly api = inject(Api);
  protected readonly filtres = FILTRES_CHIFFRES;
  protected readonly data = signal<ChiffresCles | null>(null);
  protected readonly periods = signal<Period[]>([]);
  protected readonly periodKey = signal<string | undefined>(undefined);
  protected readonly error = signal<string | null>(null);
  protected readonly recherche = signal('');
  protected readonly filtre = signal<FiltreChiffres>('tous');
  protected readonly groupes = computed(() => familles(this.data()?.chiffres ?? [], this.recherche(), this.filtre()));
  protected readonly compte = computed(() => this.groupes().reduce((n, g) => n + g.chiffres.length, 0));

  protected readonly reload = async () => {
    try {
      const d = await this.api.chiffresCles(this.periodKey());
      this.data.set(d);
      if (!this.periodKey() && d.period) this.periodKey.set(d.period.key);
      this.error.set(null);
    } catch (e) {
      this.error.set('Les chiffres n’ont pas pu être lus : ' + toApiError(e).message);
    }
  };

  async ngOnInit() {
    await this.reload();
    try {
      const { periods } = await this.api.metricPeriods();
      this.periods.set(periods);
    } catch {
      // Sans liste des périodes, les chiffres restent montrés sur la période en cours.
    }
  }

  protected choosePeriod(key: string) {
    this.periodKey.set(key || undefined);
    void this.reload();
  }

  protected goTo(event: Event, id: string) {
    const el = document.getElementById(id);
    if (!el) return;
    event.preventDefault();
    el.scrollIntoView({ behavior: 'smooth', block: 'start' });
  }
}
