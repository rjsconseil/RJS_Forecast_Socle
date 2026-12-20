import { ChangeDetectionStrategy, Component, OnInit, computed, inject, output, signal } from '@angular/core';
import { Api, toApiError } from '../../core/api.service';
import { ListesSystemeResponse, ListesSystemeService, ValeurDeListe } from '../../core/listes';
import { TextePipe } from '../../core/textes';
import { UtiliseSur } from '../pages/utilise-sur';
import { inputValue } from '../../shared/dom-events';

type ListeLue = ListesSystemeResponse['listes'][number];

/** Une liste est réglée quand ses libellés ou son ordre diffèrent de l'origine. */
export function estReglee(l: Pick<ListeLue, 'valeurs' | 'origine'>): boolean {
  return JSON.stringify(l.valeurs) !== JSON.stringify(l.origine);
}

/** Déplace la valeur `i` d'un cran (`pas` = -1 vers le haut, +1 vers le bas) ; hors limites, la liste ne bouge pas. */
export function deplacer(valeurs: ValeurDeListe[], i: number, pas: -1 | 1): ValeurDeListe[] {
  const j = i + pas;
  if (i < 0 || j < 0 || i >= valeurs.length || j >= valeurs.length) return valeurs;
  const copie = [...valeurs];
  [copie[i], copie[j]] = [copie[j], copie[i]];
  return copie;
}

/** Les listes groupées par famille, dans l'ordre de la page. */
export function parFamille(listes: ListeLue[]): { famille: string; listes: ListeLue[] }[] {
  const groupes: { famille: string; listes: ListeLue[] }[] = [];
  for (const l of listes) {
    const g = groupes.find((x) => x.famille === l.famille);
    if (g) g.listes.push(l);
    else groupes.push({ famille: l.famille, listes: [l] });
  }
  return groupes;
}

/**
 * Listes système (Réglages › Formats et listes) : toutes les listes de valeurs dont le code dépend (statuts des tâches,
 * cadences, natures des charges…), par un seul mécanisme. Les valeurs sont fixes ; leur libellé et leur ordre se
 * règlent pour tout le site. Chaque liste se lit sur une ligne et s'ouvre en modification.
 */
@Component({
  imports: [TextePipe, UtiliseSur],
  selector: 'astra-listes-systeme',
  changeDetection: ChangeDetectionStrategy.OnPush,
  template: `
    @if (error()) { <p class="astra-calcul-error" role="alert">{{ error() }}</p> }
    @if (!listes() && !error()) { <p class="muted" role="status">{{ 'libelle.astra.listes-systeme.chargement-des-listes-systeme' | texte }}</p> }
    @if (listes(); as tout) {
      <div class="astra-listes-systeme">
        <h3>{{ 'libelle.astra.listes-systeme.listes-systeme' | texte }} <span class="muted">· {{ tout.length }}</span></h3>
        <p class="muted">{{ 'libelle.astra.listes-systeme.les-valeurs-que-le-site-emploie-partout' | texte }}</p>
        @for (g of familles(); track g.famille) {
          <h4 class="astra-param-famille">{{ g.famille }}</h4>
          <ul class="astra-vocabulaire" [attr.aria-label]="g.famille">
            @for (l of g.listes; track l.key) {
              <li class="astra-vocabulaire-mot astra-liste-systeme" [attr.data-liste]="l.key" [attr.data-reglage]="'liste.' + l.key">
                @if (edite() === l.key) {
                  <form (submit)="enregistrer($event, l)">
                    <strong>{{ l.label }}</strong>
                    <ol class="astra-liste-valeurs">
                      @for (x of brouillon(); track x.cle; let i = $index, first = $first, last = $last) {
                        <li class="astra-liste-valeur">
                          <label class="visually-hidden" [for]="'liste-' + l.key + '-' + x.cle">{{ 'libelle.astra.listes-systeme.libelle-de-la-valeur' | texte: { cle: x.cle } }}</label>
                          <input [id]="'liste-' + l.key + '-' + x.cle" type="text" maxlength="80" [value]="x.libelle" (input)="renommer(i, inputValue($event))" />
                          <code class="muted" [title]="'libelle.astra.listes-systeme.valeur-fixe-lue-par-le-code' | texte">{{ x.cle }}</code>
                          <button type="button" class="btn btn-secondary" [disabled]="first" [attr.aria-label]="'Monter ' + x.libelle" (click)="monter(i, -1)">↑</button>
                          <button type="button" class="btn btn-secondary" [disabled]="last" [attr.aria-label]="'Descendre ' + x.libelle" (click)="monter(i, 1)">↓</button>
                        </li>
                      }
                    </ol>
                    <div class="astra-calcul-actions">
                      <button type="submit" class="btn btn-primary" [disabled]="busy()">{{ 'libelle.commun.enregistrer-pour-tout-le-site' | texte }}</button>
                      <button type="button" class="btn btn-secondary" [disabled]="busy()" (click)="annuler()">{{ 'libelle.commun.annuler' | texte }}</button>
                      @if (estReglee(l)) {
                        <button type="button" class="btn btn-secondary" [disabled]="busy()" (click)="reprendre(l)">{{ 'libelle.astra.listes-systeme.reprendre-lorigine' | texte }}</button>
                      }
                    </div>
                  </form>
                } @else {
                  <span class="astra-liste-tete"><strong>{{ l.label }}</strong>
                    @if (estReglee(l)) { <span class="astra-reglage-soon">{{ 'libelle.astra.listes-systeme.reglee' | texte }}</span> }
                  </span>
                  <span class="astra-liste-lue">{{ libelles(l) }}</span>
                  <astra-utilise-sur [cle]="'liste.' + l.key" />
                  <button type="button" class="astra-vocabulaire-modifier" [attr.aria-label]="'Modifier la liste ' + l.label" (click)="ouvrir(l)">{{ 'libelle.commun.modifier' | texte }}</button>
                }
              </li>
            }
          </ul>
        }
        @if (info()) { <small class="muted" role="status">{{ info() }}</small> }
      </div>
    }
  `,
})
export class ListesSystemeSettings implements OnInit {
  protected readonly inputValue = inputValue;
  /** Émis après chaque enregistrement réussi (la page relit sa bande de chiffres). */
  readonly saved = output<void>();
  private readonly api = inject(Api);
  private readonly service = inject(ListesSystemeService);
  protected readonly estReglee = estReglee;
  protected readonly listes = signal<ListeLue[] | null>(null);
  protected readonly familles = computed(() => parFamille(this.listes() ?? []));
  protected readonly edite = signal<string | null>(null);
  protected readonly brouillon = signal<ValeurDeListe[]>([]);
  protected readonly busy = signal(false);
  protected readonly error = signal<string | null>(null);
  protected readonly info = signal<string | null>(null);

  ngOnInit() {
    void this.lire();
  }

  private async lire() {
    const r = await this.service.load();
    if (r) this.listes.set(r.listes);
    else this.error.set('Les listes système n’ont pas pu être lues.');
  }

  protected libelles(l: ListeLue): string {
    return l.valeurs.map((x) => x.libelle).join(' · ');
  }

  protected ouvrir(l: ListeLue) {
    this.info.set(null);
    this.error.set(null);
    this.brouillon.set(structuredClone(l.valeurs));
    this.edite.set(l.key);
  }

  protected annuler() {
    this.edite.set(null);
  }

  protected renommer(i: number, libelle: string) {
    this.brouillon.update((v) => v.map((x, j) => (j === i ? { ...x, libelle } : x)));
  }

  protected monter(i: number, pas: -1 | 1) {
    this.brouillon.update((v) => deplacer(v, i, pas));
  }

  private async run(work: () => Promise<unknown>) {
    this.busy.set(true);
    this.error.set(null);
    try {
      await work();
      this.edite.set(null);
      await this.lire();
      this.info.set('Enregistré pour tout le site.');
      this.saved.emit();
    } catch (e) {
      this.error.set(toApiError(e).message);
    } finally {
      this.busy.set(false);
    }
  }

  protected enregistrer(event: Event, l: ListeLue) {
    event.preventDefault();
    const valeurs = this.brouillon().map((x) => ({ cle: x.cle, libelle: x.libelle.trim() }));
    if (valeurs.some((x) => !x.libelle)) { this.error.set('Chaque valeur a un libellé.'); return; }
    if (JSON.stringify(valeurs) === JSON.stringify(l.valeurs)) { this.edite.set(null); return; }
    void this.run(() => this.api.setParameter(l.parameter.key, { value: valeurs, expectedRevision: l.parameter.revision }));
  }

  protected reprendre(l: ListeLue) {
    void this.run(() => this.api.resetParameter(l.parameter.key, l.parameter.revision));
  }
}
