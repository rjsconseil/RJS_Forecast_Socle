import { ChangeDetectionStrategy, Component, OnInit, computed, inject, input, output, signal } from '@angular/core';
import { Api, toApiError } from '../../core/api.service';
import { CostCenter, EffectiveParameter } from '../../core/models';
import { TextePipe } from '../../core/textes';
import { inputValue, inputChecked } from '../../shared/dom-events';

/** Un poste standard tel que le grand noyau le garde (paramètre `budget.centresStandards`). */
export interface PosteStandard {
  key: string;
  label: string;
  direction: 'income' | 'charge';
  userTypes?: string[];
}

export const POSTES_PARAMETER = 'budget.centresStandards';
export const INDISPENSABLES_PARAMETER = 'bpm.chargesIndispensables';

/** Clé technique d'un nouveau poste, tirée de son libellé (« Frais de garde » → fraisDeGarde), unique dans la liste. */
export function cleDuPoste(label: string, taken: Iterable<string>): string {
  const words = label
    .normalize('NFD')
    .replace(/[̀-ͯ]/g, '')
    .replace(/[^a-zA-Z0-9]+/g, ' ')
    .trim()
    .split(' ')
    .filter(Boolean);
  let base = words.map((w, i) => (i === 0 ? w.toLowerCase() : w[0].toUpperCase() + w.slice(1).toLowerCase())).join('');
  if (!/^[a-zA-Z]/.test(base)) base = 'poste' + base;
  const used = new Set(taken);
  let key = base;
  for (let n = 2; used.has(key); n++) key = `${base}${n}`;
  return key;
}

/**
 * Écritures pour passer des listes enregistrées aux listes voulues, dans un ordre que le grand noyau accepte :
 * un poste retiré quitte d'abord les charges indispensables, puis la liste des postes change, puis les charges
 * indispensables prennent leur valeur finale (elles peuvent viser un poste qui vient d'être ajouté).
 */
export function ecritures(saved: { postes: PosteStandard[]; indispensables: string[] }, draft: { postes: PosteStandard[]; indispensables: string[] }) {
  const steps: { key: string; value: unknown }[] = [];
  const kept = new Set(draft.postes.map((p) => `std:${p.key}`));
  const removedStd = (ref: string) => ref.startsWith('std:') && !kept.has(ref);
  const interim = saved.indispensables.filter((r) => !removedStd(r));
  if (interim.length !== saved.indispensables.length) steps.push({ key: INDISPENSABLES_PARAMETER, value: interim });
  if (JSON.stringify(saved.postes) !== JSON.stringify(draft.postes)) steps.push({ key: POSTES_PARAMETER, value: draft.postes });
  const current = steps.some((s) => s.key === INDISPENSABLES_PARAMETER) ? interim : saved.indispensables;
  if (JSON.stringify(current) !== JSON.stringify(draft.indispensables)) steps.push({ key: INDISPENSABLES_PARAMETER, value: draft.indispensables });
  return steps;
}

const SENS: Record<PosteStandard['direction'], string> = { income: 'Entrée', charge: 'Dépense' };

/**
 * Onglet « Listes standard » du Réglage du site : les postes standard proposés à tout le site (libellé, sens,
 * profils concernés) et les postes dont les dépenses sont « indispensables ». Les postes personnalisés du profil
 * sont montrés à côté, pour régler aussi s'ils sont indispensables.
 */
@Component({
  imports: [TextePipe],
  selector: 'astra-listes-standard',
  changeDetection: ChangeDetectionStrategy.OnPush,
  template: `
    @if (intro()) {
    <section class="astra-reglage-intro" aria-labelledby="listes-role">
      <h2 id="listes-role">{{ 'libelle.astra.listes-standard.listes-standard' | texte }}</h2>
      <p>{{ 'libelle.astra.listes-standard.les-postes-proposes-a-tous-les-profils-p' | texte }}</p>
    </section>
    }

    @if (error()) { <p class="astra-calcul-error" role="alert">{{ error() }}</p> }
    @if (!loaded() && !error()) { <p class="muted" role="status">{{ 'libelle.astra.listes-standard.chargement-des-listes' | texte }}</p> }
    @if (loaded()) {
      <form class="astra-calcul astra-listes" (submit)="save($event)">
        <h3>{{ 'libelle.astra.listes-standard.postes-standard' | texte }} <span class="muted">· {{ postes().length }}</span></h3>
        <ul class="astra-postes" [attr.aria-label]="'libelle.astra.listes-standard.postes-standard' | texte">
          @for (p of postes(); track p.key; let i = $index) {
            <li class="astra-poste">
              <label class="visually-hidden" [for]="'poste-' + p.key">{{ 'libelle.astra.listes-standard.libelle-du-poste' | texte: { libelle: p.label } }}</label>
              <input [id]="'poste-' + p.key" type="text" maxlength="80" [value]="p.label" (input)="rename(i, inputValue($event))" />
              <span class="astra-poste-tag" [class.is-income]="p.direction === 'income'">{{ sens[p.direction] }}</span>
              <span class="muted">{{ p.userTypes?.length ? 'Profils ' + typesText(p.userTypes) : 'Tous les profils' }}</span>
              @if (p.direction === 'charge') {
                <label class="astra-poste-check"><input type="checkbox" [checked]="isEssential('std:' + p.key)" (change)="toggle('std:' + p.key, inputChecked($event))" /> {{ 'libelle.astra.listes-standard.indispensable' | texte }}</label>
              } @else { <span></span> }
              <button type="button" class="btn btn-secondary" [attr.aria-label]="'Retirer le poste ' + p.label" (click)="remove(i)">{{ 'libelle.commun.retirer' | texte }}</button>
            </li>
          }
        </ul>

        <div class="astra-poste-add">
          <label for="poste-nouveau">{{ 'libelle.astra.listes-standard.nouveau-poste' | texte }}</label>
          <input id="poste-nouveau" type="text" maxlength="80" [placeholder]="'libelle.astra.listes-standard.ex-frais-de-garde' | texte" [value]="newLabel()" (input)="newLabel.set(inputValue($event))" />
          <select [attr.aria-label]="'libelle.astra.listes-standard.sens-du-nouveau-poste' | texte" (change)="newDirection.set(inputValue($event))">
            <option value="charge" [selected]="newDirection() === 'charge'">{{ 'libelle.astra.listes-standard.depense' | texte }}</option><option value="income" [selected]="newDirection() === 'income'">{{ 'libelle.astra.listes-standard.entree' | texte }}</option>
          </select>
          <button type="button" class="btn btn-secondary" [disabled]="!newLabel().trim()" (click)="add()">{{ 'libelle.astra.listes-standard.ajouter' | texte }}</button>
        </div>
        @if (removedInUse().length) {
          <p class="muted" role="note">{{ 'libelle.astra.listes-standard.un-poste-retire-nest-plus-propose-les-li' | texte }}</p>
        }

        <h3>{{ 'libelle.astra.listes-standard.postes-personnalises-du-profil' | texte }} <span class="muted">· {{ personnels().length }}</span></h3>
        @if (personnels().length) {
          <ul class="astra-postes" [attr.aria-label]="'libelle.astra.listes-standard.postes-personnalises' | texte">
            @for (c of personnels(); track c.ref) {
              <li class="astra-poste">
                <span class="astra-poste-name">{{ c.label }}</span>
                <span class="astra-poste-tag" [class.is-income]="c.direction === 'income'">{{ sens[c.direction] }}</span>
                <span class="muted">{{ 'libelle.astra.listes-standard.ce-profil' | texte }}</span>
                @if (c.direction === 'charge') {
                  <label class="astra-poste-check"><input type="checkbox" [checked]="isEssential(c.ref)" (change)="toggle(c.ref, inputChecked($event))" /> {{ 'libelle.astra.listes-standard.indispensable' | texte }}</label>
                } @else { <span></span> }
                <span></span>
              </li>
            }
          </ul>
        } @else {
          <p class="muted">{{ 'libelle.astra.listes-standard.ce-profil-na-pas-de-poste-personnalise-i' | texte }}</p>
        }

        <div class="astra-calcul-actions">
          <button type="submit" class="btn btn-primary" [disabled]="busy()">{{ 'libelle.commun.enregistrer-pour-tout-le-site' | texte }}</button>
          @if (info()) { <small class="muted" role="status">{{ info() }}</small> }
          @if (adjusted()) {
            <button type="button" class="btn btn-secondary" [disabled]="busy()" (click)="reset()">{{ 'libelle.astra.listes-standard.reprendre-les-listes-dorigine' | texte }}</button>
          }
        </div>
      </form>
    }
  `,
})
export class ListesStandardSettings implements OnInit {
  protected readonly inputValue = inputValue;
  protected readonly inputChecked = inputChecked;
  /** Faux dans la section Réglages : le titre et la phrase d'entrée sont portés par la barre de titre de la page. */
  readonly intro = input(true);
  /** Émis après chaque enregistrement réussi (la page de la section relit sa bande de chiffres). */
  readonly saved = output<void>();
  private readonly api = inject(Api);
  protected readonly sens = SENS;
  protected readonly loaded = signal(false);
  protected readonly busy = signal(false);
  protected readonly error = signal<string | null>(null);
  protected readonly info = signal<string | null>(null);
  private readonly params = signal<Record<string, EffectiveParameter>>({});
  private readonly savedPostes = signal<PosteStandard[]>([]);
  private readonly savedEssentials = signal<string[]>([]);
  protected readonly postes = signal<PosteStandard[]>([]);
  protected readonly essentials = signal<string[]>([]);
  protected readonly personnels = signal<CostCenter[]>([]);
  protected readonly newLabel = signal('');
  protected readonly newDirection = signal<PosteStandard['direction']>('charge');

  protected readonly changed = computed(
    () => JSON.stringify(this.postes()) !== JSON.stringify(this.savedPostes()) || JSON.stringify(this.essentials()) !== JSON.stringify(this.savedEssentials()),
  );
  protected readonly adjusted = computed(() => Object.values(this.params()).some((p) => p.origin === 'administration'));
  protected readonly removedInUse = computed(() => {
    const kept = new Set(this.postes().map((p) => p.key));
    return this.savedPostes().filter((p) => !kept.has(p.key));
  });

  ngOnInit() {
    void this.load();
  }

  /** `garder` : relit ce qui est enregistré sans toucher à la saisie en cours. */
  private async load(garder = false) {
    try {
      const [postes, indispensables, centres] = await Promise.all([
        this.api.adminParameter(POSTES_PARAMETER),
        this.api.adminParameter(INDISPENSABLES_PARAMETER),
        this.api.budgetCostCenters().catch(() => [] as CostCenter[]),
      ]);
      this.params.set({ [POSTES_PARAMETER]: postes, [INDISPENSABLES_PARAMETER]: indispensables });
      this.savedPostes.set(structuredClone(postes.value as PosteStandard[]));
      this.savedEssentials.set([...(indispensables.value as string[])]);
      if (!garder) {
        this.postes.set(structuredClone(postes.value as PosteStandard[]));
        this.essentials.set([...(indispensables.value as string[])]);
      }
      this.personnels.set(centres.filter((c) => !c.standard));
      this.loaded.set(true);
    } catch (e) {
      this.error.set('Les listes standard n’ont pas pu être lues : ' + toApiError(e).message);
    }
  }

  protected typesText(types: string[]): string {
    return types.map((t) => (t === 'famille' ? 'Famille' : t === 'individuel' ? 'Individuel' : t)).join(', ');
  }

  protected isEssential(ref: string): boolean {
    return this.essentials().includes(ref);
  }

  protected toggle(ref: string, on: boolean) {
    this.essentials.update((list) => (on ? (list.includes(ref) ? list : [...list, ref]) : list.filter((r) => r !== ref)));
  }

  protected rename(i: number, label: string) {
    this.postes.update((list) => list.map((p, j) => (j === i ? { ...p, label } : p)));
  }

  protected remove(i: number) {
    const key = this.postes()[i]?.key;
    this.postes.update((list) => list.filter((_, j) => j !== i));
    if (key) this.toggle(`std:${key}`, false);
  }

  protected add() {
    const label = this.newLabel().trim();
    if (!label) return;
    const key = cleDuPoste(label, [...this.postes(), ...this.savedPostes()].map((p) => p.key));
    this.postes.update((list) => [...list, { key, label, direction: this.newDirection() }]);
    this.newLabel.set('');
  }

  private async run(work: () => Promise<unknown>) {
    this.busy.set(true);
    this.error.set(null);
    try {
      await work();
      await this.load();
      this.info.set('Enregistré pour tout le site.');
      this.saved.emit();
    } catch (e) {
      await this.load(true).catch(() => undefined);
      this.error.set(toApiError(e).message);
    } finally {
      this.busy.set(false);
    }
  }

  protected save(event: Event) {
    event.preventDefault();
    if (!this.changed()) { this.info.set('Aucun changement à enregistrer : modifie d’abord une liste.'); return; }
    this.info.set(null);
    if (this.postes().some((p) => !p.label.trim())) {
      this.error.set('Chaque poste a un libellé.');
      return;
    }
    const draft = { postes: this.postes().map((p) => ({ ...p, label: p.label.trim() })), indispensables: this.essentials() };
    const steps = ecritures({ postes: this.savedPostes(), indispensables: this.savedEssentials() }, draft);
    void this.run(async () => {
      const revisions: Record<string, number> = Object.fromEntries(Object.entries(this.params()).map(([k, p]) => [k, p.revision]));
      for (const s of steps) {
        const r = await this.api.setParameter(s.key, { value: s.value, expectedRevision: revisions[s.key] });
        revisions[s.key] = r.parameter.revision;
      }
    });
  }

  protected reset() {
    void this.run(async () => {
      // Les postes d'abord : les charges indispensables d'origine visent des postes d'origine.
      for (const key of [POSTES_PARAMETER, INDISPENSABLES_PARAMETER]) {
        const p = this.params()[key];
        if (p?.origin === 'administration') await this.api.resetParameter(key, p.revision);
      }
    });
  }
}
