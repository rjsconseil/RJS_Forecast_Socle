import { ChangeDetectionStrategy, Component, computed, inject, OnInit, signal, TemplateRef, viewChild } from '@angular/core';
import { NgTemplateOutlet } from '@angular/common';
import { RouterLink } from '@angular/router';
import { CarteDesReglagesService } from '../../core/carte-des-reglages';
import { TextePipe, texteDuSite } from '../../core/rjsf-texte';
import { reglagesUrl } from '../../platform/reglage-du-site';
import { confierRail } from './reglages-rail';
import { NATURES_DE_ZONE, NatureDeZone, RjsfTexteDonnees, ZoneDeTexte, zonesDuSite } from './rjsf-donnees';
import { adresseOuvrable } from './utilise-sur';
import { inputValue } from '../../shared/dom-events';

/** Nom de chaque nature de zone (les mêmes clés sont écrites dans le gabarit). */
const NOMS_DES_NATURES: Record<NatureDeZone, string> = {
  ecran: 'libelle.astra.rjsf-tm.nature-ecran',
  aide: 'libelle.astra.rjsf-tm.nature-aide',
  meteo: 'libelle.astra.rjsf-tm.nature-meteo',
  message: 'libelle.astra.rjsf-tm.nature-message',
  autre: 'libelle.astra.rjsf-tm.nature-autre',
};

/** Chiffres de la bande d'en-tête des zones. */
export function chiffresDesZones(zones: readonly ZoneDeTexte[]) {
  return {
    zones: zones.length,
    textes: zones.reduce((n, z) => n + z.textes, 0),
    aTrous: zones.reduce((n, z) => n + z.aTrous, 0),
    modifies: zones.reduce((n, z) => n + z.modifies, 0),
    sansPage: zones.filter((z) => !z.pages.length).length,
  };
}

/** Les zones d'une nature et leurs textes, pour les cartes de présentation des natures. */
export function parNature(zones: readonly ZoneDeTexte[]) {
  return NATURES_DE_ZONE.map((nature) => ({ nature, zones: zones.filter((z) => z.nature === nature).length, textes: zones.filter((z) => z.nature === nature).reduce((n, z) => n + z.textes, 0) }))
    .filter((n) => n.zones);
}

/**
 * Réglages › RJSF TM › Textes et zones : les zones du site où RJSF TM écrit (une famille du catalogue chacune), leur
 * nature (écrans, aides, météo, messages du serveur), leurs textes et les pages où ils s'affichent.
 */
@Component({
  selector: 'astra-reglages-rjsf-zones',
  changeDetection: ChangeDetectionStrategy.OnPush,
  imports: [TextePipe, RouterLink, NgTemplateOutlet],
  template: `
    <div class="astra-page astra-reglages-page">
      @let k = chiffres();
      <section class="astra-kpis" [attr.aria-label]="'libelle.astra.rjsf-tm.chiffres-des-zones' | texte" [attr.aria-busy]="!donnees.donnees()">
        <div class="astra-kpi-group">
          <div class="astra-kpi astra-kpi-main"><span>{{ 'libelle.astra.rjsf-tm.zones' | texte }}</span><strong>{{ donnees.donnees() ? k.zones : '—' }}</strong><small>{{ 'libelle.astra.rjsf-tm.n-textes' | texte: { nombre: k.textes } }}</small></div>
        </div>
        <div class="astra-kpi-group">
          <div class="astra-kpi"><span>{{ 'libelle.astra.rjsf-texte.phrases-a-trous' | texte }}</span><strong>{{ donnees.donnees() ? k.aTrous : '—' }}</strong><small>{{ 'libelle.astra.rjsf-tm.completees-par-le-moteur' | texte }}</small></div>
          <div class="astra-kpi" [attr.data-state]="k.modifies ? 'set' : null"><span>{{ 'libelle.commun.regles-ici' | texte }}</span><strong>{{ donnees.donnees() ? k.modifies : '—' }}</strong><small>{{ 'libelle.astra.rjsf-tm.textes-changes' | texte }}</small></div>
          <div class="astra-kpi"><span>{{ 'libelle.astra.rjsf-tm.zones-sans-page' | texte }}</span><strong>{{ donnees.donnees() ? k.sansPage : '—' }}</strong><small>{{ 'libelle.astra.rjsf-tm.zones-sans-page-detail' | texte }}</small></div>
        </div>
      </section>

      @if (donnees.erreur(); as e) { <p class="astra-calcul-error" role="alert">{{ e }}</p> }
      @if (!donnees.donnees() && !donnees.erreur()) { <p class="muted" role="status">{{ 'libelle.astra.rjsf-texte.chargement' | texte }}</p> }

      @if (donnees.donnees()) {
        <section class="astra-rjsf-explication" aria-labelledby="zones-quoi">
          <h2 id="zones-quoi" class="astra-reglages-colonne-titre">{{ 'libelle.astra.rjsf-tm.quest-ce-quune-zone' | texte }}</h2>
          <p>{{ 'libelle.astra.rjsf-tm.zone-explication' | texte }}</p>
          <ul class="astra-rjsf-natures">
            @for (n of natures(); track n.nature) {
              <li [attr.data-nature]="n.nature">
                <ng-container [ngTemplateOutlet]="nomDeNatureTpl" [ngTemplateOutletContext]="{ $implicit: n.nature }" />
                <small class="muted">{{ 'libelle.astra.rjsf-tm.n-zones-n-textes' | texte: { zones: n.zones, nombre: n.textes } }}</small>
                <ng-container [ngTemplateOutlet]="roleDeNature" [ngTemplateOutletContext]="{ $implicit: n.nature }" />
              </li>
            }
          </ul>
        </section>

        <div class="astra-calculs-scroll" tabindex="0" role="region" [attr.aria-label]="'libelle.astra.rjsf-tm.zones-du-site' | texte">
          <table class="astra-table astra-calculs-table astra-rjsf-zones" [attr.aria-label]="'libelle.astra.rjsf-tm.zones-du-site' | texte">
            <thead><tr>
              <th scope="col">{{ 'libelle.astra.rjsf-tm.zone' | texte }}</th>
              <th scope="col">{{ 'libelle.astra.rjsf-tm.nature' | texte }}</th>
              <th scope="col" class="num">{{ 'libelle.astra.rjsf-tm.textes' | texte }}</th>
              <th scope="col" class="num">{{ 'libelle.astra.rjsf-tm.a-trous' | texte }}</th>
              <th scope="col" class="num">{{ 'libelle.astra.rjsf-tm.regles' | texte }}</th>
              <th scope="col" class="num">{{ 'libelle.astra.rjsf-tm.pages' | texte }}</th>
            </tr></thead>
            <tbody>
              @for (z of visibles(); track z.famille) {
                <tr [attr.data-zone]="z.famille" [class.is-open]="ouverte() === z.famille">
                  <th scope="row"><button type="button" class="astra-ensemble-toggle" [attr.aria-expanded]="ouverte() === z.famille" (click)="basculer(z.famille)">{{ z.famille }}</button></th>
                  <td><ng-container [ngTemplateOutlet]="nomDeNatureTpl" [ngTemplateOutletContext]="{ $implicit: z.nature }" /></td>
                  <td class="num">{{ z.textes }}</td>
                  <td class="num">{{ z.aTrous || '—' }}</td>
                  <td class="num">{{ z.modifies || '—' }}</td>
                  <td class="num">{{ z.pages.length || '—' }}</td>
                </tr>
                @if (ouverte() === z.famille) {
                  <tr class="astra-calculs-fiche"><td colspan="6">
                    @if (z.pages.length) {
                      <p><b>{{ 'libelle.astra.rjsf-tm.affichee-sur' | texte: { nombre: z.pages.length } }}</b></p>
                      <ul class="astra-rjsf-pages">
                        @for (p of z.pages; track p.url) {
                          <li>@if (ouvrable(p.url); as u) { <a [routerLink]="u">{{ p.label }}</a> } @else { <span [title]="p.url">{{ p.label }}</span> } <small class="muted">{{ 'libelle.astra.rjsf-tm.n-textes' | texte: { nombre: p.textes } }}</small></li>
                        }
                      </ul>
                    } @else {
                      <p class="muted">{{ 'libelle.astra.rjsf-tm.zone-sans-page' | texte }}</p>
                    }
                    <p><a [routerLink]="contenusUrl">{{ 'libelle.astra.rjsf-tm.modifier-dans-textes-des-pages' | texte }}</a></p>
                  </td></tr>
                }
              }
            </tbody>
          </table>
        </div>
      }
    </div>

    <ng-template #nomDeNatureTpl let-n>
      @switch (n) {
        @case ('ecran') { {{ 'libelle.astra.rjsf-tm.nature-ecran' | texte }} }
        @case ('aide') { {{ 'libelle.astra.rjsf-tm.nature-aide' | texte }} }
        @case ('meteo') { {{ 'libelle.astra.rjsf-tm.nature-meteo' | texte }} }
        @case ('message') { {{ 'libelle.astra.rjsf-tm.nature-message' | texte }} }
        @default { {{ 'libelle.astra.rjsf-tm.nature-autre' | texte }} }
      }
    </ng-template>
    <ng-template #roleDeNature let-n>
      @switch (n) {
        @case ('ecran') { <p>{{ 'libelle.astra.rjsf-tm.role-ecran' | texte }}</p> }
        @case ('aide') { <p>{{ 'libelle.astra.rjsf-tm.role-aide' | texte }}</p> }
        @case ('meteo') { <p>{{ 'libelle.astra.rjsf-tm.role-meteo' | texte }}</p> }
        @case ('message') { <p>{{ 'libelle.astra.rjsf-tm.role-message' | texte }}</p> }
        @default { <p>{{ 'libelle.astra.rjsf-tm.role-autre' | texte }}</p> }
      }
    </ng-template>

    <ng-template #rail>
      <section class="astra-mod" data-mod="refine">
        <h2 class="astra-rail-title">{{ 'libelle.astra.calculs.affiner' | texte }}</h2>
        <label for="zones-nature">{{ 'libelle.astra.rjsf-tm.nature' | texte }}</label>
        <select id="zones-nature" (change)="nature.set(inputValue($event))">
          <option value="" [selected]="!nature()">{{ 'libelle.astra.rjsf-tm.toutes-les-natures' | texte }}</option>
          @for (n of natures(); track n.nature) { <option [value]="n.nature" [selected]="nature() === n.nature">{{ nomDeNature(n.nature) }}</option> }
        </select>
        <label for="zones-recherche">{{ 'libelle.astra.rjsf-tm.chercher-une-zone' | texte }}</label>
        <input id="zones-recherche" type="search" [value]="recherche()" (input)="recherche.set(inputValue($event))" />
      </section>
      <section class="astra-mod" data-mod="act">
        <h2 class="astra-rail-title">{{ 'libelle.commun.autres-actions' | texte }}</h2>
        <p><a [routerLink]="contenusUrl">{{ 'libelle.astra.rjsf-tm.modifier-dans-textes-des-pages' | texte }}</a></p>
      </section>
    </ng-template>
  `,
})
export class ReglagesRjsfZonesPage implements OnInit {
  protected readonly inputValue = inputValue;
  protected readonly donnees = inject(RjsfTexteDonnees);
  private readonly carte = inject(CarteDesReglagesService);
  protected readonly contenusUrl = reglagesUrl('contenus');
  protected readonly ouvrable = adresseOuvrable;
  protected readonly recherche = signal('');
  protected readonly nature = signal<NatureDeZone | ''>('');
  protected readonly ouverte = signal<string | null>(null);
  protected readonly zones = computed(() => {
    const d = this.donnees.donnees()?.textesDeLInterface;
    return d ? zonesDuSite(d.familles, d.textes, this.carte.carte()) : [];
  });
  protected readonly visibles = computed(() => {
    const q = this.recherche().trim().toLowerCase();
    return this.zones().filter((z) => (!this.nature() || z.nature === this.nature()) && (!q || z.famille.toLowerCase().includes(q)));
  });
  protected readonly natures = computed(() => parNature(this.zones()));
  protected readonly chiffres = computed(() => chiffresDesZones(this.zones()));
  private readonly rail = viewChild<TemplateRef<unknown>>('rail');

  constructor() {
    confierRail(this.rail);
  }

  ngOnInit(): void {
    void this.donnees.charger();
    void this.carte.charger();
  }

  protected nomDeNature(n: NatureDeZone): string {
    return texteDuSite(NOMS_DES_NATURES[n]);
  }

  protected basculer(famille: string): void {
    this.ouverte.set(this.ouverte() === famille ? null : famille);
  }
}
