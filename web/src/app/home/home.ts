import { NavigationLabel, NavigationSurfaceDirective } from '../navigation/navigation-ui';
import { ChangeDetectionStrategy, Component, computed, inject } from '@angular/core';
import { RecetteContext } from '../core/api.service';
import { RouterLink } from '@angular/router';
import { JourneyResume } from '../plan/journey-resume';
import { PLAN_OVERVIEW_TONE, orderedZones, PlanSection, PlanZone, planZone, portalBands, sectionEntry, sectionMark, zoneHomeLink, zoneSections } from '../plan/site-plan';
import { TextePipe } from '../core/textes';
import { ChubInterfaceService } from '../core/chub-interface';
import { APPLICATIONS_JAMBE_2 } from '../platform/applications';

type PortalRow = ReturnType<typeof portalBands>[number];

/**
 * Le portail (gabarit `overview.page` de la référence) : les zones rangées en bandes — module phare,
 * les deux modules qu'il réunit, le socle commun, les modules techniques. La taille du bloc dit
 * l'importance de la zone ; chaque section ouvre son accueil ou sa page utile (`sectionEntry`).
 */
@Component({
  selector: 'app-home',
  imports: [TextePipe, NavigationLabel, NavigationSurfaceDirective, RouterLink, JourneyResume],
  changeDetection: ChangeDetectionStrategy.OnPush,
  template: `
    <div navigationSurface="portal" class="page plan-page plan-portal">
      <header class="plan-heading" data-ui-pattern="heading">
        <div class="page-hero-title">
          <h1 class="plan-portal-title" id="portal-title">{{ 'libelle.site.home.vos-zones-de-travail' | texte }}</h1>
          <p class="plan-kicker">{{ 'libelle.site.home.rjs-forecast-votre-espace-local' | texte }}</p>
        </div>
        <p>{{ 'libelle.site.home.votre-budget-au-quotidien-votre-patrimoi' | texte }}</p>
        <nav class="cockpit-navigation portal-jumps" [attr.aria-label]="'libelle.site.home.aller-directement-a-une-partie-de-laccue' | texte">
          @for (row of rows(); track row.band?.id ?? row.zones[0].id; let index = $index) {
            @if (row.band; as band) {
              <a data-navigation-level="detail" routerLink="/modules" [fragment]="'portal-' + band.id"><span aria-hidden="true">{{ bandIndex(index) }}</span>{{ band.label | navigationLabel:("anchor:portal:" + band.id) }}</a>
            }
          }
        </nav>
      </header>
      <!-- Le parcours unifié (tous modules) : revenir d'un clic à la dernière étape de la séance. -->
      @if (connected()) { <rjs-journey-resume /> }

      @for (group of groups(); track $index) {
        <div [class.portal-ecosystem]="group.ecosystem" [class.portal-technical]="!group.ecosystem">
          @for (item of group.items; track item.row.band?.id ?? item.row.zones[0].id) {
            @let row = item.row;
            <section
              class="portal-band"
              [id]="'portal-' + (row.band?.id ?? row.zones[0].id)"
              [attr.data-band]="row.band?.id ?? null"
              [attr.aria-labelledby]="row.band ? 'band-' + row.band.id : 'zone-' + row.zones[0].id"
            >
              @if (row.band; as band) {
                <header class="portal-band-head">
                  <h2 class="cockpit-heading" [id]="'band-' + band.id">
                    <span class="cockpit-index" aria-hidden="true">{{ bandIndex(item.index) }}</span><span class="cockpit-title">{{ band.label }}</span>
                  </h2>
                  <p class="cockpit-lead">{{ band.description }}</p>
                </header>
              }
              <div class="plan-portal-grid">
                @if (row.band?.id === 'flagship') {
                  <!-- Porte d'entrée neutre unique (coquille vide CHUB /forecast) : porte le nom du site, jamais le nom d'une interface. -->
                  <article class="plan-zone-card" data-ui-pattern="panel" data-size="feature" data-band="flagship" [attr.data-tone]="overviewTone" aria-labelledby="zone-forecast">
                    <header class="plan-zone-head">
                      <span class="plan-mark" aria-hidden="true">{{ forecastMark }}</span>
                      <div>
                        <p class="plan-zone-eyebrow">{{ 'libelle.site.home.rjs-forecast-votre-espace-local' | texte }}</p>
                        <h3 id="zone-forecast"><a data-navigation-level="section" class="plan-zone-title-link" routerLink="/forecast">{{ 'libelle.site.app.rjs-forecast' | texte }}</a></h3>
                        <p class="plan-mission">{{ 'libelle.site.home.votre-budget-au-quotidien-votre-patrimoi' | texte }}</p>
                      </div>
                    </header>
                  </article>
                  <!-- La porte d'entrée de la Jambe 2 : elle ouvre l'application choisie dans sa base, et montre les siennes. -->
                  <article class="plan-zone-card" data-ui-pattern="panel" data-size="feature" data-band="flagship" [attr.data-tone]="overviewTone" aria-labelledby="zone-forecast-jambe-2">
                    <header class="plan-zone-head">
                      <span class="plan-mark" aria-hidden="true">{{ jambe2Mark }}</span>
                      <div>
                        <p class="plan-zone-eyebrow">{{ 'libelle.site.home.moteur-dedie' | texte }}</p>
                        <h3 id="zone-forecast-jambe-2"><a data-navigation-level="section" class="plan-zone-title-link" routerLink="/forecast-jambe-2">{{ 'libelle.site.home.forecast-jambe-2' | texte }}</a></h3>
                        <p class="plan-mission">{{ 'libelle.site.home.forecast-jambe-2-mission' | texte }}</p>
                      </div>
                    </header>
                    <nav class="plan-entries" [attr.aria-label]="'libelle.site.home.acces-direct-exploitation' | texte">
                      @for (app of applicationsJambe2; track app.id) {
                        <a data-navigation-level="page" class="plan-entry" [attr.data-tone]="app.zone.tone" [routerLink]="app.zone.home">
                          <span class="plan-entry-mark" aria-hidden="true">{{ app.zone.acronym }}</span>
                          <span class="plan-entry-text">
                            <strong>{{ app.zone.label }}</strong>
                            <small>{{ app.zone.eyebrow }}</small>
                          </span>
                        </a>
                      }
                    </nav>
                  </article>
                } @else {
                @for (zone of row.zones; track zone.id) {
                  <article class="plan-zone-card" data-ui-pattern="panel" [attr.data-size]="zone.size" [attr.data-band]="zone.band" [attr.data-tone]="overviewTone" [attr.aria-labelledby]="'zone-' + zone.id">
                    <header class="plan-zone-head">
                      <span class="plan-mark" aria-hidden="true">{{ zone.acronym }}</span>
                      <div>
                        <p class="plan-zone-eyebrow">{{ zone.eyebrow }}</p>
                        <h3 [id]="'zone-' + zone.id"><a data-navigation-level="section" class="plan-zone-title-link" [routerLink]="zoneHome(zone)">{{ zone.label | navigationLabel:("zone:" + zone.id) }}</a></h3>
                        <p class="plan-mission">{{ zone.mission }}</p>
                      </div>
                    </header>
                    @if (assembled(zone); as parts) {
                      <p class="portal-assembles">
                        <span class="portal-assembles-label">{{ 'libelle.site.home.reunit' | texte }}</span>
                        @for (part of parts; track part.id; let last = $last) {
                          <span class="portal-assembles-part"><span class="plan-entry-mark" aria-hidden="true">{{ part.acronym }}</span>{{ part.label }}</span>
                          @if (!last) {
                            <span class="portal-assembles-and">{{ 'libelle.site.home.et' | texte }}</span>
                          }
                        }
                      </p>
                    }
                    <nav class="plan-entries" [attr.aria-label]="'Sections de ' + zone.label">
                      @let sectionList = visibleSections(zone);
                      @for (section of sectionList; track section.id) {
                        @let entry = entryOf(zone, section);
                        <a data-navigation-level="page" class="plan-entry" [attr.data-tone]="section.tone" [routerLink]="entry.link" [queryParams]="entry.query"
                          ><span class="plan-entry-mark" aria-hidden="true">{{ markOf(zone, section, sectionList) }}</span
                          ><span class="plan-entry-text"><strong>{{ section.label | navigationLabel:("section:" + zone.id + ":" + section.id) }}</strong><small>{{ section.intention }}</small></span></a
                        >
                      }
                    </nav>
                  </article>
                }
                }
              </div>
            </section>
          }
        </div>
      }
    </div>
  `,
})
export class HomePage {
  private readonly chub = inject(ChubInterfaceService);
  protected readonly forecastMark = 'RF';
  protected readonly overviewTone = PLAN_OVERVIEW_TONE;
  protected readonly jambe2Mark = 'J2';
  /** Les applications de la Jambe 2, ouvertes aussi en un clic sans changer celle qu'ouvre sa porte. */
  protected readonly applicationsJambe2 = APPLICATIONS_JAMBE_2;
  /** Une rangée par bande déclarée, dans l'ordre du plan (sans celles que l'administration a fermées). */
  protected readonly rows = computed<PortalRow[]>(() => {
    return portalBands(orderedZones()).filter((row) => this.chub.bandeOuverte(row.band?.id));
  });
  /** Les bandes de l'écosystème (phare, modules réunis, socle) d'un côté, les modules techniques de l'autre. */
  protected readonly groups = computed(() => this.rows().reduce<{ ecosystem: boolean; items: { row: PortalRow; index: number }[] }[]>((groups, row, index) => {
    const ecosystem = ['flagship', 'assembled', 'core'].includes(row.band?.id ?? '');
    if (!groups.length || groups[groups.length - 1].ecosystem !== ecosystem) groups.push({ ecosystem, items: [] });
    groups[groups.length - 1].items.push({ row, index });
    return groups;
  }, []));

  protected bandIndex(index: number) {
    return String(index + 1).padStart(2, '0');
  }
  protected assembled(zone: PlanZone) {
    const parts = (zone.assembles ?? []).map(planZone).filter((p): p is PlanZone => !!p);
    return parts.length ? parts : null;
  }
  private readonly ctx = inject(RecetteContext);
  protected readonly connected = this.ctx.connected;
  protected markOf = sectionMark;
  protected visibleSections(zone: PlanZone) {
    return zoneSections(zone, this.ctx.connected());
  }
  protected entryOf(zone: PlanZone, section: PlanSection) {
    return sectionEntry(zone, section);
  }
  protected zoneHome(zone: PlanZone) {
    return zoneHomeLink(zone);
  }
}
