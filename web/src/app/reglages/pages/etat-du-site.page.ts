import { ChangeDetectionStrategy, Component, computed, inject, OnInit, signal, TemplateRef, viewChild } from '@angular/core';
import { Api, toApiError } from '../../core/api.service';
import { ETATS_LISIBLES, type EtatDuSite, type NuitDuSite } from '../../core/etat-du-site';
import { dateHeure } from '../../core/format';
import { accord } from '../../core/rjsf-texte';
import { TextePipe } from '../../core/textes';
import { confierRail } from './reglages-rail';

const ISSUES: Readonly<Record<NuitDuSite['etat'], string>> = { ok: 'Réussie', anomalies: 'Anomalies', echec: 'Échec' };
const ETAPES: Readonly<Record<string, string>> = {
  sauvegarde: 'Sauvegarde et restauration d’essai', integrite: 'Contrôle des données',
  rotation: 'Rangement des sauvegardes', preparation: 'Préparation des calculs',
};

export const nombreDAnomalies = (n: NuitDuSite | null | undefined) => (n?.integrite?.anomalies ?? []).reduce((t, a) => t + a.nombre, 0);
export const dureeLisible = (ms: number) => (ms < 60_000 ? `${Math.max(1, Math.round(ms / 1000))} s` : `${Math.round(ms / 60_000)} min`);
export const tailleLisible = (octets: number) => (octets < 1e6 ? `${Math.max(1, Math.round(octets / 1e3))} Ko` : `${(octets / 1e6).toFixed(1).replace('.', ',')} Mo`);

/** Ce qu'il y a à regarder : le conseil de l'état, les étapes en échec, puis les anomalies de la dernière nuit. */
export function pointsARegarder(d: EtatDuSite | null): string[] {
  if (!d || d.etat === 'ok') return [];
  const n = d.nuits[0];
  return [
    ETATS_LISIBLES[d.etat].conseil,
    ...(n?.erreurs ?? []).map((e) => `${ETAPES[e.etape] ?? e.etape} : ${e.message}`),
    ...(n?.integrite?.anomalies ?? []).map((a) => `${a.message} (${a.nombre})`),
  ];
}

/**
 * Réglages › État du site (administration seule) : le travail de la nuit, qui sauvegarde les données, vérifie que la
 * sauvegarde se restaure et contrôle l'intégrité de tous les profils. La page lit son bilan, elle ne lance rien.
 */
@Component({
  selector: 'astra-reglages-etat-du-site',
  changeDetection: ChangeDetectionStrategy.OnPush,
  imports: [TextePipe],
  template: `
    <div class="astra-page astra-reglages-page">
      @let d = donnees();
      @let n = derniere();
      <section class="astra-kpis" [attr.aria-label]="'libelle.astra.etat-du-site.chiffres' | texte" [attr.aria-busy]="!d">
        <div class="astra-kpi-group">
          <div class="astra-kpi astra-kpi-main" [attr.data-state]="d ? (d.etat === 'ok' ? 'set' : 'warning') : null"><span>{{ 'libelle.astra.etat-du-site.protection-des-donnees' | texte }}</span><strong>{{ d ? etats[d.etat].nom : '—' }}</strong><small>{{ 'libelle.astra.etat-du-site.la-derniere-nuit' | texte }}</small></div>
        </div>
        <div class="astra-kpi-group">
          <div class="astra-kpi"><span>{{ 'libelle.astra.etat-du-site.derniere-sauvegarde-verifiee' | texte }}</span><strong>{{ d?.derniereSauvegardeLe ? jour(d!.derniereSauvegardeLe) : '—' }}</strong><small>{{ (d && !d.derniereSauvegardeLe ? 'libelle.astra.etat-du-site.aucune' : 'libelle.astra.etat-du-site.restauree-et-comparee') | texte }}</small></div>
          <div class="astra-kpi"><span>{{ 'libelle.astra.etat-du-site.controles-d-integrite' | texte }}</span><strong>{{ n?.integrite?.controles ?? '—' }}</strong><small>{{ 'libelle.astra.etat-du-site.la-derniere-nuit' | texte }}</small></div>
          <div class="astra-kpi" [attr.data-state]="anomalies(n) ? 'warning' : null"><span>{{ 'libelle.astra.etat-du-site.anomalies' | texte }}</span><strong>{{ n?.integrite ? anomalies(n) : '—' }}</strong><small>{{ 'libelle.astra.etat-du-site.dans-les-donnees' | texte }}</small></div>
        </div>
      </section>

      <p class="astra-controle-lead">{{ 'libelle.astra.etat-du-site.introduction' | texte }}</p>
      @if (erreur()) { <p class="astra-calcul-error" role="alert">{{ erreur() }}</p> }
      @if (d) {
        <section class="astra-nuits" aria-labelledby="etat-nuits">
          <h3 id="etat-nuits" class="astra-param-famille">{{ 'libelle.astra.etat-du-site.nuits' | texte }}</h3>
          @if (d.nuits.length) {
            <div class="astra-historique-scroll">
              <table class="astra-historique-table astra-nuits-table" aria-labelledby="etat-nuits">
                <thead><tr>
                  <th scope="col">{{ 'libelle.astra.etat-du-site.nuit' | texte }}</th>
                  <th scope="col">{{ 'libelle.astra.etat-du-site.resultat' | texte }}</th>
                  <th scope="col">{{ 'libelle.astra.etat-du-site.sauvegarde' | texte }}</th>
                  <th scope="col">{{ 'libelle.astra.etat-du-site.controles' | texte }}</th>
                  <th scope="col">{{ 'libelle.astra.etat-du-site.duree' | texte }}</th>
                </tr></thead>
                <tbody>
                  @for (x of d.nuits; track x.le) {
                    <tr [attr.data-etat]="x.etat">
                      <td>{{ date(x.le) }}</td>
                      <td>{{ issues[x.etat] }}@for (e of x.erreurs; track e.etape) { <small>{{ etapes[e.etape] ?? e.etape }}</small> }</td>
                      <td>{{ x.sauvegarde ? taille(x.sauvegarde.octets) : '—' }}@if (x.restauration) { <small>{{ tables(x.restauration.tables) }}</small> }</td>
                      <td>{{ x.integrite?.controles ?? '—' }}@if (anomalies(x)) { <small>{{ texteAnomalies(x) }}</small> }</td>
                      <td>{{ duree(x.dureeMs) }}</td>
                    </tr>
                  }
                </tbody>
              </table>
            </div>
          } @else { <p class="muted">{{ 'libelle.astra.etat-du-site.aucune-nuit' | texte }}</p> }
        </section>
      } @else if (!erreur()) {
        <p class="muted" role="status">{{ 'libelle.astra.etat-du-site.chargement' | texte }}</p>
      }
    </div>

    <ng-template #rail>
      <section class="astra-mod" data-mod="focus" [attr.data-empty]="points().length ? null : ''">
        <h2 class="astra-rail-title">{{ 'libelle.astra.etat-du-site.a-regarder' | texte }}</h2>
        @for (p of points(); track p) { <p>{{ p }}</p> } @empty { <p>{{ 'libelle.astra.etat-du-site.rien-a-regarder' | texte }}</p> }
      </section>
      <section class="astra-mod" data-mod="act">
        <h2 class="astra-rail-title">{{ 'libelle.astra.etat-du-site.sauvegarde' | texte }}</h2>
        @if (derniere()?.rotation; as r) { <p>{{ 'libelle.astra.etat-du-site.conservation' | texte: { nombre: r.gardees } }}</p> }
        <p>{{ 'libelle.astra.etat-du-site.meme-disque' | texte }}</p>
      </section>
    </ng-template>
  `,
})
export class ReglagesEtatDuSitePage implements OnInit {
  private readonly api = inject(Api);
  protected readonly etats = ETATS_LISIBLES;
  protected readonly issues = ISSUES;
  protected readonly etapes = ETAPES;
  protected readonly date = dateHeure;
  protected readonly jour = (iso: string) => dateHeure(iso).split(', ')[0];
  protected readonly duree = dureeLisible;
  protected readonly taille = tailleLisible;
  protected readonly anomalies = nombreDAnomalies;
  protected readonly donnees = signal<EtatDuSite | null>(null);
  protected readonly erreur = signal<string | null>(null);
  protected readonly derniere = computed(() => this.donnees()?.nuits[0] ?? null);
  protected readonly points = computed(() => pointsARegarder(this.donnees()));
  private readonly rail = viewChild<TemplateRef<unknown>>('rail');

  constructor() {
    confierRail(this.rail);
  }

  protected readonly tables = (n: number) => `${n} tables identiques`;
  protected readonly texteAnomalies = (n: NuitDuSite) => `${nombreDAnomalies(n)} ${accord(nombreDAnomalies(n), 'anomalie', 'anomalies')}`;

  async ngOnInit() {
    try {
      this.donnees.set(await this.api.etatDuSite());
    } catch (e) {
      this.erreur.set('L’état du site n’a pas pu être lu : ' + toApiError(e).message);
    }
  }
}
