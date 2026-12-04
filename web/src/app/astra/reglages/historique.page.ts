import { ChangeDetectionStrategy, Component, computed, ElementRef, inject, OnInit, signal, TemplateRef, viewChild } from '@angular/core';
import { Api, ApiError, toApiError } from '../../core/api.service';
import { SettingsJournal, SettingsJournalEntry, SettingsSnapshot } from '../../core/models';

/** Nombre de changements lus d'abord ; « Afficher tout le journal » lit le reste. */
export const JOURNAL_PREMIERE_LECTURE = 300;

/** Nom du fichier d'export, daté du jour : « reglages-du-site-2026-12-03.json ». */
export const nomDuFichierExport = (iso: string) => `reglages-du-site-${iso.slice(0, 10)}.json`;
import { PARAMETRES_DU_SITE } from '../reglage-du-site/parametres-du-site';
import { confierRail } from './reglages-rail';
import { dateHeure } from '../../core/format';
import { TextePipe } from '../../core/textes';

/** Page de la section Réglages où se règle un paramètre, d'après sa clé. */
export type PageDuReglage = 'calculs' | 'formats' | 'listes' | 'parametres' | 'vocabulaire' | 'autres';
export const PAGES_DES_REGLAGES: { key: PageDuReglage; label: string }[] = [
  { key: 'calculs', label: 'Calculs de base' },
  { key: 'formats', label: 'Formats' },
  { key: 'listes', label: 'Listes du site' },
  { key: 'parametres', label: 'Paramètres du site' },
  { key: 'vocabulaire', label: 'Vocabulaire' },
  { key: 'autres', label: 'Autres réglages' },
];
const LISTES = new Set(['budget.centresStandards', 'bpm.chargesIndispensables']);
const PARAMETRES = new Set(PARAMETRES_DU_SITE.flatMap((f) => f.keys));

export function pageDuReglage(key: string): PageDuReglage {
  if (key.startsWith('metric.') || key.startsWith('metric-label.') || key.startsWith('calcul.') || key.startsWith('calcul-source.')) return 'calculs';
  if (key.startsWith('format.')) return 'formats';
  if (LISTES.has(key) || key.startsWith('liste.')) return 'listes';
  if (PARAMETRES.has(key) || key.startsWith('aa.')) return 'parametres';
  if (key.startsWith('vocabulaire.')) return 'vocabulaire';
  return 'autres';
}

/** Une valeur de réglage en clair, en une ligne : oui/non, nombre, texte ou formule, taille d'une liste. */
export function valeurLisible(v: unknown): string {
  if (v === null || v === undefined) return '—';
  if (typeof v === 'boolean') return v ? 'Oui' : 'Non';
  if (typeof v === 'number') return String(v).replace('.', ',');
  if (typeof v === 'string') return v.length > 80 ? v.slice(0, 79) + '…' : v;
  if (Array.isArray(v)) return `${v.length} élément${v.length > 1 ? 's' : ''}`;
  return 'Réglage composé';
}

export const dateLisible = (iso: string | null | undefined): string =>
  dateHeure(iso) || '—';

const sansAccents = (s: string) => s.normalize('NFD').replace(/[̀-ͯ]/g, '').toLowerCase();

/** Chiffres de la bande d'en-tête de l'historique. */
export function chiffresDeLHistorique(j: SettingsJournal | null, points: SettingsSnapshot[] | null) {
  const last = j?.entries[0] ?? null;
  const manuels = (points ?? []).filter((p) => !p.automatic);
  const dernier = (points ?? [])[0] ?? null;
  return {
    changements: j?.total ?? 0,
    reglages: j?.parameters ?? 0,
    points: points?.length ?? 0,
    manuels: manuels.length,
    dernierChangement: last ? dateLisible(last.at) : '—',
    dernierReglage: last?.label ?? null,
    dernierPoint: dernier,
  };
}

/**
 * Réglages › Historique : qui a changé quel réglage et quand (avant → après), et les points de restauration.
 * Restaurer prend d'abord un point « avant restauration » : une restauration se défait de la même façon.
 */
@Component({
  imports: [TextePipe],
  selector: 'astra-reglages-historique',
  changeDetection: ChangeDetectionStrategy.OnPush,
  template: `
    <div class="astra-page astra-reglages-page">
      @let k = chiffres();
      <section class="astra-kpis" aria-label="Chiffres de l’historique des réglages" [attr.aria-busy]="!journal()">
        <div class="astra-kpi-group">
          <div class="astra-kpi astra-kpi-main"><span>Changements</span><strong>{{ journal() ? k.changements : '—' }}</strong><small>sur {{ k.reglages }} réglage(s)</small></div>
        </div>
        <div class="astra-kpi-group">
          <div class="astra-kpi" [attr.data-state]="k.points ? 'set' : 'warning'"><span>Points de restauration</span><strong>{{ points() ? k.points : '—' }}</strong><small>dont {{ k.manuels }} pris à la main</small></div>
          <div class="astra-kpi"><span>Dernier changement</span><strong>{{ k.dernierChangement }}</strong><small>{{ k.dernierReglage ?? 'Aucun réglage changé' }}</small></div>
        </div>
      </section>

      @if (error()) { <p class="astra-calcul-error" role="alert">{{ error() }}</p> }
      @if (info()) { <p class="astra-historique-info" role="status">{{ info() }}</p> }

      <section class="astra-historique-points" aria-labelledby="points-titre">
        <h3 id="points-titre" class="astra-param-famille">{{ 'libelle.astra.historique.points-de-restauration' | texte }}</h3>
        <form class="astra-calcul astra-historique-new" (submit)="$event.preventDefault(); creer()">
          <div class="astra-param-line">
            <label for="point-nom">Nom du point</label>
            <input #nom id="point-nom" type="text" maxlength="120" placeholder="Ex. Réglages validés de décembre" [value]="nomPoint()" (input)="nomPoint.set($any($event.target).value)" />
          </div>
          <p class="astra-calcul-desc">Le point garde la valeur de chaque réglage du site, tel qu’il est maintenant. Tu pourras y revenir d’un clic.</p>
          <label class="astra-historique-prefs"><input type="checkbox" [checked]="avecPreferences()" (change)="avecPreferences.set($any($event.target).checked)" />
            Garder aussi mes préférences (formats, heures, style, page d’accueil) : moi seul les retrouverai en restaurant ce point.</label>
          <div><button type="submit" class="btn btn-primary" [disabled]="busy() || !nomPoint().trim()">{{ 'libelle.astra.historique.creer-le-point' | texte }}</button></div>
        </form>

        @if (points(); as list) {
          @if (!list.length) { <p class="muted">Aucun point de restauration pour l’instant.</p> }
          @for (p of list; track p.id) {
            <article class="astra-calcul astra-historique-point" [attr.aria-label]="p.label" [attr.data-auto]="p.automatic ? '' : null">
              <div class="astra-calcul-head">
                <div>
                  <h4 class="astra-param-title">{{ p.label }} @if (p.automatic) { <span class="astra-reglage-soon">automatique</span> } @if (p.imported) { <span class="astra-reglage-soon">importé</span> }</h4>
                  <p class="astra-calcul-tech">{{ date(p.at) }}@if (p.by) { · par {{ p.by.label ?? 'un utilisateur' }} } · {{ p.administered }} réglage(s) choisis ici sur {{ p.parameters }}</p>
                </div>
              </div>
              @if (p.note) { <p class="astra-calcul-desc">{{ p.note }}</p> }
              @if (p.changes.length) {
                <details class="astra-calcul-where">
                  <summary>{{ p.changes.length }} réglage(s) ont changé depuis ce point</summary>
                  <ul class="astra-historique-changes">
                    @for (c of p.changes; track c.key) {
                      <li><b>{{ c.label }}</b> : {{ valeur(c.from) }} → {{ c.toDefault ? 'valeur d’origine' : valeur(c.to) }}</li>
                    }
                  </ul>
                </details>
              } @else {
                <p class="astra-calcul-desc">Les réglages sont exactement ceux de ce point.</p>
              }
              @if (p.preferences; as pr) {
                @if (pr.autreProfil) {
                  <p class="astra-calcul-desc muted">Garde aussi les préférences de {{ pr.profil ?? 'un autre profil' }} : elles ne changent que pour ce profil, et sont laissées de côté pour toi.</p>
                } @else if (pr.changes.length) {
                  <details class="astra-calcul-where">
                    <summary>{{ pr.changes.length }} de tes préférences ont changé depuis ce point</summary>
                    <ul class="astra-historique-changes">
                      @for (c of pr.changes; track c.key) {
                        <li><b>{{ c.label }}</b> : {{ c.from === null ? 'valeur du site' : valeur(c.from) }} → {{ c.to === null ? 'valeur du site' : valeur(c.to) }}</li>
                      }
                    </ul>
                  </details>
                } @else {
                  <p class="astra-calcul-desc">Garde aussi tes préférences ({{ pr.propres }} choisie(s)) : elles sont celles de ce point.</p>
                }
              }
              <div class="astra-historique-actions">
                @if (confirmer() === 'restore:' + p.id) {
                  <button type="button" class="btn btn-primary" [disabled]="busy()" (click)="restaurer(p)">Confirmer : remettre {{ aRemettre(p) }} réglage(s)</button>
                  <button type="button" class="btn btn-secondary" [disabled]="busy()" (click)="confirmer.set(null)">{{ 'libelle.commun.annuler' | texte }}</button>
                } @else if (confirmer() === 'delete:' + p.id) {
                  <button type="button" class="btn btn-primary" [disabled]="busy()" (click)="supprimer(p)">{{ 'libelle.astra.historique.confirmer-la-suppression' | texte }}</button>
                  <button type="button" class="btn btn-secondary" [disabled]="busy()" (click)="confirmer.set(null)">{{ 'libelle.commun.annuler' | texte }}</button>
                } @else {
                  <button type="button" class="btn btn-secondary" [disabled]="busy() || !aRemettre(p)" (click)="confirmer.set('restore:' + p.id)">{{ 'libelle.astra.historique.restaurer-ce-point' | texte }}</button>
                  <button type="button" class="btn btn-secondary" [disabled]="busy()" (click)="confirmer.set('delete:' + p.id)">{{ 'libelle.astra.historique.supprimer' | texte }}</button>
                }
              </div>
            </article>
          }
        }
      </section>

      <section class="astra-historique-journal" aria-labelledby="journal-titre">
        <h3 id="journal-titre" class="astra-param-famille">{{ 'libelle.astra.historique.journal-des-reglages' | texte }}</h3>
        @if (journal()) {
          @if (!lignes().length) { <p class="muted">Aucun changement à montrer.</p> }
          @else {
            <div class="astra-historique-scroll">
              <table class="astra-historique-table">
                <caption class="visually-hidden">Changements des réglages, du plus récent au plus ancien</caption>
                <thead><tr><th scope="col">{{ 'libelle.astra.historique.quand' | texte }}</th><th scope="col">{{ 'libelle.astra.historique.reglage' | texte }}</th><th scope="col">{{ 'libelle.astra.historique.avant' | texte }}</th><th scope="col">{{ 'libelle.astra.historique.apres' | texte }}</th><th scope="col">{{ 'libelle.astra.historique.par' | texte }}</th><th scope="col">{{ 'libelle.astra.historique.note' | texte }}</th></tr></thead>
                <tbody>
                  @for (e of lignes(); track e.key + ':' + e.revision) {
                    <tr>
                      <td>{{ date(e.at) }}</td>
                      <td><b>{{ e.label }}</b><small>{{ pageLabel(e.key) }}</small></td>
                      <td>{{ valeur(e.previous) }}</td>
                      <td>{{ e.isDefault ? 'Valeur d’origine' : valeur(e.value) }}</td>
                      <td>{{ e.by?.label ?? '—' }}</td>
                      <td>{{ e.note ?? '' }}</td>
                    </tr>
                  }
                </tbody>
              </table>
            </div>
            @if (journal(); as j) {
              @if (j.total > j.entries.length) {
                <p class="astra-historique-plus">
                  <span class="muted">{{ j.entries.length }} changements lus sur {{ j.total }}.</span>
                  <button type="button" class="btn btn-secondary" [disabled]="busy()" (click)="toutLire()">{{ 'libelle.astra.historique.afficher-tout-le-journal' | texte }}</button>
                </p>
              }
            }
          }
        } @else if (!error()) {
          <p class="muted" role="status">Chargement de l’historique…</p>
        }
      </section>
    </div>

    <ng-template #rail>
      @let k = chiffres();
      <section class="astra-mod" data-mod="focus">
        <h2 class="astra-rail-title">{{ 'libelle.commun.priorite' | texte }}</h2>
        @if (!k.points) {
          <p><b>Aucun point de restauration.</b> Crée-en un avant de changer des réglages : tu pourras y revenir d’un clic.</p>
        } @else if (k.dernierPoint; as d) {
          <p>Dernier point : <b>{{ d.label }}</b> ({{ date(d.at) }}). {{ d.changes.length ? d.changes.length + ' réglage(s) ont changé depuis.' : 'Rien n’a changé depuis.' }}</p>
        }
      </section>
      <section class="astra-mod" data-mod="act">
        <h2 class="astra-rail-title">{{ 'libelle.commun.autres-actions' | texte }}</h2>
        <button type="button" class="btn btn-secondary" (click)="focusNom()">{{ 'libelle.astra.historique.creer-un-point-maintenant' | texte }}</button>
        <button type="button" class="btn btn-secondary" data-action="exporter" [disabled]="busy()" (click)="exporter()">{{ 'libelle.astra.historique.exporter-les-reglages' | texte }}</button>
        <label class="btn btn-secondary astra-historique-import" for="historique-import">Importer un fichier</label>
        <input id="historique-import" class="visually-hidden" type="file" accept="application/json,.json" (change)="importer($any($event.target))" />
        <small class="muted">Un fichier importé devient un point de restauration : tu vois ce qu’il change avant de le restaurer.</small>
      </section>
      <section class="astra-mod" data-mod="refine">
        <h2 class="astra-rail-title">{{ 'libelle.astra.historique.affiner-le-journal' | texte }}</h2>
        <label for="historique-page">Page</label>
        <select id="historique-page" (change)="page.set($any($event.target).value)">
          <option value="" [selected]="page() === ''">Toutes les pages</option>
          @for (p of pages; track p.key) { <option [value]="p.key" [selected]="page() === p.key">{{ p.label }}</option> }
        </select>
        <label for="historique-recherche">Chercher</label>
        <input id="historique-recherche" type="search" placeholder="Réglage, note ou auteur" [value]="recherche()" (input)="recherche.set($any($event.target).value)" />
        <small class="muted">{{ lignes().length }} sur {{ journal()?.entries?.length ?? 0 }} changements affichés</small>
      </section>
    </ng-template>
  `,
})
export class ReglagesHistoriquePage implements OnInit {
  private readonly api = inject(Api);
  protected readonly journal = signal<SettingsJournal | null>(null);
  protected readonly points = signal<SettingsSnapshot[] | null>(null);
  protected readonly error = signal<string | null>(null);
  protected readonly info = signal<string | null>(null);
  protected readonly busy = signal(false);
  protected readonly nomPoint = signal('');
  /** Le point garde aussi les préférences du profil qui le prend. */
  protected readonly avecPreferences = signal(false);
  /** Action en attente de confirmation : 'restore:<id>' ou 'delete:<id>'. */
  protected readonly confirmer = signal<string | null>(null);
  protected readonly page = signal<PageDuReglage | ''>('');
  protected readonly recherche = signal('');
  protected readonly pages = PAGES_DES_REGLAGES;
  protected readonly chiffres = computed(() => chiffresDeLHistorique(this.journal(), this.points()));
  protected readonly lignes = computed<SettingsJournalEntry[]>(() => {
    const page = this.page();
    const q = sansAccents(this.recherche().trim());
    return (this.journal()?.entries ?? []).filter((e) =>
      (!page || pageDuReglage(e.key) === page)
      && (!q || sansAccents([e.label, e.key, e.note ?? '', e.by?.label ?? ''].join(' ')).includes(q)));
  });

  private readonly railTpl = viewChild<TemplateRef<unknown>>('rail');
  private readonly nom = viewChild<ElementRef<HTMLInputElement>>('nom');

  constructor() {
    confierRail(this.railTpl);
  }

  ngOnInit() {
    void this.lire();
  }

  protected readonly date = dateLisible;
  protected readonly valeur = valeurLisible;
  protected pageLabel(key: string): string {
    return PAGES_DES_REGLAGES.find((p) => p.key === pageDuReglage(key))?.label ?? '';
  }

  protected focusNom() {
    this.nom()?.nativeElement.focus();
  }

  protected async lire() {
    try {
      const [journal, points] = await Promise.all([this.api.settingsJournal(this.toutLeJournal ? 5000 : JOURNAL_PREMIERE_LECTURE), this.api.settingsSnapshots()]);
      this.journal.set(journal);
      this.points.set(points.snapshots);
    } catch (e) {
      this.error.set('L’historique des réglages n’a pas pu être lu : ' + toApiError(e).message);
    }
  }

  private async agir(fn: () => Promise<string>) {
    this.busy.set(true);
    this.error.set(null);
    this.info.set(null);
    try {
      this.info.set(await fn());
      this.confirmer.set(null);
      await this.lire();
    } catch (e) {
      this.error.set(toApiError(e).message);
    } finally {
      this.busy.set(false);
    }
  }

  /** Ce qu'une restauration remettrait : les réglages du site, et les préférences du lecteur gardées par le point. */
  protected aRemettre(p: SettingsSnapshot): number {
    return p.changes.length + (p.preferences && !p.preferences.autreProfil ? p.preferences.changes.length : 0);
  }

  protected creer() {
    const label = this.nomPoint().trim();
    if (!label) return;
    void this.agir(async () => {
      await this.api.createSettingsSnapshot({ label, ...(this.avecPreferences() ? { avecPreferences: true } : {}) });
      this.nomPoint.set('');
      this.avecPreferences.set(false);
      return `Point « ${label} » créé.`;
    });
  }

  protected restaurer(p: SettingsSnapshot) {
    void this.agir(async () => {
      const r = await this.api.restoreSettingsSnapshot(p.id);
      const prefs = r.preferences?.length ? ` et ${r.preferences.length} de tes préférences` : '';
      return r.written
        ? `${r.restored.length} réglage(s)${prefs} remis comme au point « ${p.label} ». Un point « avant restauration » a été pris : il permet de revenir en arrière. Recharge la page pour que tout le site les prenne.`
        : 'Rien à restaurer : les réglages sont déjà ceux de ce point.';
    });
  }

  private toutLeJournal = false;

  protected toutLire() {
    this.toutLeJournal = true;
    void this.lire();
  }

  /** Télécharge les réglages du site dans un fichier JSON. */
  protected exporter() {
    void this.agir(async () => {
      const fichier = await this.api.exportSettings();
      const url = URL.createObjectURL(new Blob([JSON.stringify(fichier, null, 2)], { type: 'application/json' }));
      const a = document.createElement('a');
      a.href = url;
      a.download = nomDuFichierExport(fichier.exportedAt);
      a.click();
      URL.revokeObjectURL(url);
      return `${fichier.parameters} réglages exportés dans « ${a.download} ».`;
    });
  }

  /** Lit un fichier exporté et l'importe comme point de restauration. */
  protected importer(input: HTMLInputElement) {
    const file = input.files?.[0];
    input.value = '';
    if (!file) return;
    void this.agir(async () => {
      let fichier: unknown;
      try {
        fichier = JSON.parse(await file.text());
      } catch {
        throw new ApiError(0, { code: 'VALIDATION', action: null, message: 'Ce fichier n’est pas un fichier JSON lisible.' });
      }
      const r = await this.api.importSettings({ fichier, label: `Import de « ${file.name} »` });
      const ignores = r.ignored.length ? ` ${r.ignored.length} réglage(s) que le site ne connaît plus ont été ignorés.` : '';
      return `Fichier importé comme point de restauration (${r.parameters} réglages).${ignores} Restaure-le pour l’appliquer.`;
    });
  }

  protected supprimer(p: SettingsSnapshot) {
    void this.agir(async () => {
      await this.api.deleteSettingsSnapshot(p.id);
      return `Point « ${p.label} » supprimé.`;
    });
  }
}
